import { register } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import "@hamsy/content";
import { createLevelState, emptyInput } from "@hamsy/engine";
import {
  type ClientPacket,
  type ServerPacket,
  normalizeRoomCode,
  sanitizeChatText,
} from "@hamsy/protocol";

const cfMockHook = `export function resolve(s, c, n) {
  return s === "cloudflare:workers"
    ? { shortCircuit: true, url: "data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }" }
    : n(s, c);
}`;
register(`data:text/javascript,${encodeURIComponent(cfMockHook)}`);

const wsAttachments = new WeakMap<object, unknown>();
const WsCtor = globalThis.WebSocket as unknown as Record<string, unknown>;
const WsProto = globalThis.WebSocket.prototype as unknown as Record<string, unknown>;
WsCtor.READY_STATE_OPEN ??= 1;
WsProto.serializeAttachment ??= function (this: object, val: unknown) { wsAttachments.set(this, val); };
WsProto.deserializeAttachment ??= function (this: object) { return wsAttachments.get(this); };

const { GameRoom, default: worker } = await import("../src/index.js");
const {
  CHAT_HISTORY_LIMIT,
  ROOM_ALARM_TTL_MS,
  evaluateChatRateLimit,
  rewriteRoomRequest,
} = await import("../src/room_utils.js");

const { RoomClient, applySnapshotDelta } = await import("../../client-web/src/net.js");

function createMockSqlStorage() {
  const db = new DatabaseSync(":memory:");
  return {
    db,
    exec<T = Record<string, unknown>>(query: string, ...bindings: unknown[]) {
      const stmt = db.prepare(query);
      if (/^\s*select\b/i.test(query)) {
        const rows = stmt.all(...(bindings as never[])) as T[];
        return { toArray: () => rows, one: () => rows[0] as T };
      }
      stmt.run(...(bindings as never[]));
      return { toArray: () => [] as T[], one: () => undefined as T };
    },
  };
}

function createMockConn(id: string) {
  const sent: string[] = [];
  let state: { role: "foxy" | "hamsy" } | null = null;
  let attachment: unknown = { __pk: { id, server: "ABCD" }, __user: null };
  const conn = {
    id,
    server: "ABCD",
    readyState: 1,
    sent,
    get state() { return state; },
    setState(next: { role: "foxy" | "hamsy" } | null) {
      state = next;
      attachment = { __pk: { id, server: "ABCD" }, __user: state };
      return state;
    },
    send(msg: string) { sent.push(msg); },
    close() { conn.readyState = 3; },
    serializeAttachment(val: unknown) { attachment = val; },
    deserializeAttachment() { return attachment; },
  };
  wsAttachments.set(conn, attachment);
  return conn;
}

function createMockDoState(sockets: ReturnType<typeof createMockConn>[]) {
  const sql = createMockSqlStorage();
  const tagsMap = new Map<unknown, string[]>();
  let alarmAt: number | null = null;
  let deletedAll = false;
  return {
    sql,
    tagsMap,
    getAlarmAt: () => alarmAt,
    wasDeletedAll: () => deletedAll,
    blockConcurrencyWhile: async (fn: () => Promise<void>) => fn(),
    getWebSockets: (tag?: string) =>
      sockets.filter((s) => s.readyState === 1 && (!tag || (tagsMap.get(s) ?? []).includes(tag) || s.id === tag)),
    getTags: (ws: unknown) => tagsMap.get(ws) ?? [],
    storage: {
      sql,
      setAlarm: async (ts: number) => { alarmAt = ts; },
      deleteAlarm: async () => { alarmAt = null; },
      deleteAll: async () => {
        deletedAll = true;
        sql.db.exec("DROP TABLE IF EXISTS chat_log");
      },
    },
  };
}

class MockClientSocket {
  static OPEN = 1;
  readyState = 0;
  sent: string[] = [];
  closed = false;
  private listeners = new Map<string, Array<(ev: unknown) => void>>();

  constructor(public readonly url: string) {}
  addEventListener(type: string, fn: (ev: unknown) => void) {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }
  send(data: string) { this.sent.push(data); }
  close() { this.closed = true; this.readyState = 3; }
  emitOpen() { this.readyState = 1; for (const fn of this.listeners.get("open") ?? []) fn({}); }
  emitMessage(payload: unknown) {
    const data = typeof payload === "string" ? payload : JSON.stringify(payload);
    for (const fn of this.listeners.get("message") ?? []) fn({ data });
  }
  emitClose() { this.readyState = 3; for (const fn of this.listeners.get("close") ?? []) fn({}); }
}

describe("Milestone H2 — PartyServer + @hamsy/protocol Integration", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("validates normalizeRoomCode, sanitizeChatText, and ClientPacket/ServerPacket serialization", () => {
    expect(normalizeRoomCode(" a-b_12!cd99 ")).toBe("AB12CD99");
    expect(normalizeRoomCode("xy9")).toBe("XY9");
    expect(sanitizeChatText("  hi\u0007\nthere  ")).toBe("hi there");
    expect(sanitizeChatText("   ")).toBeNull();

    const clientPkts: ClientPacket[] = [
      { type: "sync_req" },
      { type: "input", seq: 1, input: emptyInput() },
      { type: "chat", text: "gg" },
    ];
    const serverPkts: ServerPacket[] = [
      { type: "welcome", character: "foxy", roomId: "ABCD" },
      { type: "peer_joined", character: "hamsy" },
      { type: "peer_left", character: "hamsy" },
      { type: "chat", id: 1, sender: "foxy", text: "gg", ts: 1000 },
      { type: "chat_history", messages: [{ id: 1, sender: "foxy", text: "gg", ts: 1000 }] },
      { type: "chat_rate_limited", message: "Slow down" },
    ];
    expect(JSON.parse(JSON.stringify(clientPkts))).toEqual(clientPkts);
    expect(JSON.parse(JSON.stringify(serverPkts))).toEqual(serverPkts);
  });

  it("routes both /api/room/:code/ws and /parties/game-rooms/:code and falls back to ASSETS", async () => {
    const stubFetch = vi.fn(async (req: Request) =>
      new Response(JSON.stringify({
        url: req.url,
        room: req.headers.get("x-partykit-room"),
        ns: req.headers.get("x-partykit-namespace"),
      }), { status: 200 }),
    );
    const env = {
      ASSETS: { fetch: vi.fn(async () => new Response("asset-ok", { status: 200 })) },
      GAME_ROOMS: {
        idFromName: vi.fn((name: string) => ({ name })),
        get: vi.fn(() => ({ fetch: stubFetch })),
      },
    };

    const r1 = await worker.fetch(new Request("https://hamsy.test/api/room/ab12/ws"), env as never);
    expect(await r1.json()).toEqual({
      url: "https://hamsy.test/parties/game_rooms/AB12",
      room: "AB12",
      ns: "game_rooms",
    });

    const r2 = await worker.fetch(new Request("https://hamsy.test/parties/game-rooms/xy99"), env as never);
    expect(await r2.json()).toEqual({
      url: "https://hamsy.test/parties/game_rooms/XY99",
      room: "XY99",
      ns: "game_rooms",
    });

    const r3 = await worker.fetch(new Request("https://hamsy.test/index.html"), env as never);
    expect(await r3.text()).toBe("asset-ok");
    expect(rewriteRoomRequest(new Request("https://hamsy.test/api/room/ab/ws"))).toBeNull();
  });

  it("enforces PartyServer hibernate=true, 2-player cap, roles, SQLite 20-msg trim, rate limit, relay & cleanup", async () => {
    expect(GameRoom.options.hibernate).toBe(true);
    const sockets: ReturnType<typeof createMockConn>[] = [];
    const doState = createMockDoState(sockets);
    const room = new GameRoom(doState as unknown as DurableObjectState, {} as never);
    await room.setName("ROOM1");

    const nonWs = await room.onRequest(new Request("https://hamsy.test/parties/game_rooms/ROOM1"));
    expect(nonWs.status).toBe(426);

    const c1 = createMockConn("c1");
    expect(room.getConnectionTags(c1 as never, {} as never)).toEqual(["foxy"]);
    doState.tagsMap.set(c1, ["foxy"]);
    sockets.push(c1);
    await room.onConnect(c1 as never, {} as never);
    expect(JSON.parse(c1.sent[0])).toMatchObject({ type: "welcome", role: "foxy", players: 1 });
    expect(doState.getAlarmAt()).toBeGreaterThan(Date.now() + ROOM_ALARM_TTL_MS - 5000);

    const c2 = createMockConn("c2");
    expect(room.getConnectionTags(c2 as never, {} as never)).toEqual(["hamsy"]);
    doState.tagsMap.set(c2, ["hamsy"]);
    sockets.push(c2);
    await room.onConnect(c2 as never, {} as never);
    expect(JSON.parse(c2.sent[0])).toMatchObject({ type: "welcome", role: "hamsy", players: 2 });
    expect(JSON.parse(c1.sent[1])).toMatchObject({ type: "peer_joined", role: "hamsy" });

    const fullResp = await room.fetch(
      new Request("https://hamsy.test/parties/game_rooms/ROOM1", {
        headers: { Upgrade: "websocket", "x-partykit-room": "ROOM1", "x-partykit-namespace": "game_rooms" },
      }),
    );
    expect(fullResp.status).toBe(409);

    for (const [sender, peer, pkt] of [
      [c2, c1, JSON.stringify({ type: "input", payload: emptyInput() })],
      [c1, c2, JSON.stringify({ type: "snapshot", payload: { levelId: "act1-1" } })],
      [c1, c2, JSON.stringify({ type: "snapshot_delta", payload: { elapsedSec: 1 } })],
      [c2, c1, JSON.stringify({ type: "sync_req" })],
    ] as const) {
      await room.onMessage(sender as never, pkt);
      expect(peer.sent.at(-1)).toBe(pkt);
    }

    let windowHits: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      const r = evaluateChatRateLimit(windowHits, 1000 + i * 100);
      expect(r.allowed).toBe(true);
      windowHits = r.updated;
    }
    const blocked = evaluateChatRateLimit(windowHits, 1500);
    expect(blocked.allowed).toBe(false);
    if (!blocked.allowed) expect(blocked.retryAfterMs).toBeGreaterThanOrEqual(250);

    vi.useFakeTimers();
    vi.setSystemTime(10_000);
    for (let i = 1; i <= 25; i += 1) {
      if (i === 5 || i === 9 || i === 13 || i === 17 || i === 21 || i === 22) {
        vi.advanceTimersByTime(5100);
      }
      await room.onMessage(c1 as never, JSON.stringify({ type: "chat", text: `msg ${i}` }));
    }
    await room.onMessage(c1 as never, JSON.stringify({ type: "chat", text: "too fast" }));
    expect(JSON.parse(c1.sent.at(-1)!)).toMatchObject({
      type: "chat_rate_limited",
      retryAfterMs: expect.any(Number),
    });

    c2.readyState = 3;
    await room.onClose(c2 as never);
    expect(JSON.parse(c1.sent.at(-1)!)).toMatchObject({ type: "peer_left", role: "hamsy" });

    const c3 = createMockConn("c3");
    doState.tagsMap.set(c3, ["hamsy"]);
    sockets.push(c3);
    await room.onConnect(c3 as never, {} as never);
    const histPkt = JSON.parse(c3.sent[1]) as { type: string; messages: Array<{ text: string }> };
    expect(histPkt.type).toBe("chat_history");
    expect(histPkt.messages).toHaveLength(CHAT_HISTORY_LIMIT);
    expect(histPkt.messages[0].text).toBe("msg 6");
    expect(histPkt.messages.at(-1)?.text).toBe("msg 25");

    c1.readyState = 3;
    c3.readyState = 3;
    await room.onClose(c1 as never);
    await room.onClose(c3 as never);
    expect(doState.getAlarmAt()).toBeNull();
    expect(doState.wasDeletedAll()).toBe(true);
    await room.alarm();
  });

  it("handles RoomClient delta sync, exponential backoff reconnect + sync_req, and cancel on disconnect", () => {
    vi.useFakeTimers();
    const created: MockClientSocket[] = [];
    const statuses: Array<{ status: string; detail: string }> = [];
    const client = new RoomClient(
      {
        onStatus: (status, detail) => statuses.push({ status, detail }),
        onRoleAssigned: () => {},
        onRemoteInput: () => {},
        onHostSnapshot: () => {},
      },
      {
        createSocket: (url) => {
          const s = new MockClientSocket(url);
          created.push(s);
          return s as unknown as WebSocket;
        },
      },
    );

    client.connect("ab-12");
    expect(client.roomCode).toBe("AB12");
    created[0].emitOpen();
    created[0].emitMessage({ type: "welcome", role: "foxy", players: 1 });

    const state = createLevelState(0);
    client.sendSnapshot(state);
    client.sendSnapshot({ ...state, elapsedSec: 2.5 });
    expect(JSON.parse(created[0].sent[0]).type).toBe("snapshot");
    const deltaPkt = JSON.parse(created[0].sent[1]);
    expect(deltaPkt.type).toBe("snapshot_delta");
    expect("platforms" in deltaPkt.payload).toBe(false);
    expect(applySnapshotDelta(state, deltaPkt.payload).elapsedSec).toBe(2.5);

    created[0].emitClose();
    vi.advanceTimersByTime(499);
    expect(created).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(created).toHaveLength(2);
    created[1].emitOpen();
    expect(created[1].sent.map((m) => JSON.parse(m).type)).toContain("sync_req");

    for (const delay of [500, 1000, 2000, 4000, 8000]) {
      created.at(-1)!.emitClose();
      vi.advanceTimersByTime(delay);
    }
    const countAtMax = created.length;
    created.at(-1)!.emitClose();
    vi.advanceTimersByTime(20_000);
    expect(created.length).toBe(countAtMax);
    expect(statuses.at(-1)?.status).toBe("offline");

    client.connect("ROOM");
    created.at(-1)!.emitOpen();
    created.at(-1)!.emitClose();
    const beforeDisconnect = created.length;
    client.disconnect();
    vi.advanceTimersByTime(10_000);
    expect(created.length).toBe(beforeDisconnect);
    expect(client.role).toBeNull();
  });
});
