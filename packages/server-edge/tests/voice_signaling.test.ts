import { register } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import "@hamsy/content";
import {
  COOP_PING_LABELS,
  type ClientPacket,
  type ServerPacket,
  isCoopPingKind,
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

const { GameRoom } = await import("../src/index.js");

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
  let attachment: unknown = { __pk: { id, server: "VOIC" }, __user: null };
  const conn = {
    id,
    server: "VOIC",
    readyState: 1,
    sent,
    get state() { return state; },
    setState(next: { role: "foxy" | "hamsy" } | null) {
      state = next;
      attachment = { __pk: { id, server: "VOIC" }, __user: state };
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
  return {
    sql,
    tagsMap,
    blockConcurrencyWhile: async (fn: () => Promise<void>) => fn(),
    getWebSockets: (tag?: string) =>
      sockets.filter((s) => s.readyState === 1 && (!tag || (tagsMap.get(s) ?? []).includes(tag) || s.id === tag)),
    getTags: (ws: unknown) => tagsMap.get(ws) ?? [],
    storage: {
      sql,
      setAlarm: async () => {},
      deleteAlarm: async () => {},
      deleteAll: async () => {},
    },
  };
}

describe("Batch A (T009) — WebRTC Voice Signaling & Co-op Ping Relay", () => {
  it("defines valid coop ping kinds and protocol packet types", () => {
    expect(isCoopPingKind("here")).toBe(true);
    expect(isCoopPingKind("jump")).toBe(true);
    expect(isCoopPingKind("wait")).toBe(true);
    expect(isCoopPingKind("ready")).toBe(true);
    expect(isCoopPingKind("nope")).toBe(false);
    expect(COOP_PING_LABELS.jump).toBe("JUMP ON ME!");

    const clientPackets: ClientPacket[] = [
      { type: "rtc_offer", sdp: "v=0 offer" },
      { type: "rtc_answer", sdp: "v=0 answer" },
      { type: "rtc_ice", candidate: { candidate: "candidate:1 1 udp ..." } },
      { type: "voice_state", enabled: true, muted: false, speaking: true },
      { type: "coop_ping", sender: "foxy", kind: "here", x: 100, y: 200, ts: 1234 },
    ];
    const serverPackets: ServerPacket[] = clientPackets;
    expect(JSON.parse(JSON.stringify(serverPackets))).toEqual(clientPackets);
  });

  it("relays rtc_offer/answer/ice/voice_state to peer only while keeping hibernate=true", async () => {
    expect(GameRoom.options.hibernate).toBe(true);
    const sockets: ReturnType<typeof createMockConn>[] = [];
    const doState = createMockDoState(sockets);
    const room = new GameRoom(doState as unknown as DurableObjectState, {} as never);
    await room.setName("VOICE1");

    const foxy = createMockConn("foxy-conn");
    doState.tagsMap.set(foxy, ["foxy"]);
    sockets.push(foxy);
    await room.onConnect(foxy as never, {} as never);

    const hamsy = createMockConn("hamsy-conn");
    doState.tagsMap.set(hamsy, ["hamsy"]);
    sockets.push(hamsy);
    await room.onConnect(hamsy as never, {} as never);

    foxy.sent.length = 0;
    hamsy.sent.length = 0;

    const offer = JSON.stringify({ type: "rtc_offer", sdp: "v=0 offer-sdp" });
    await room.onMessage(foxy as never, offer);
    expect(hamsy.sent).toEqual([offer]);
    expect(foxy.sent).toEqual([]);

    const answer = JSON.stringify({ type: "rtc_answer", sdp: "v=0 answer-sdp" });
    await room.onMessage(hamsy as never, answer);
    expect(foxy.sent).toEqual([answer]);
    expect(hamsy.sent).toHaveLength(1);

    const ice = JSON.stringify({ type: "rtc_ice", candidate: { candidate: "cand-1", sdpMid: "0" } });
    await room.onMessage(foxy as never, ice);
    expect(hamsy.sent.at(-1)).toBe(ice);

    const vstate = JSON.stringify({ type: "voice_state", enabled: true, muted: false, speaking: true });
    await room.onMessage(hamsy as never, vstate);
    expect(foxy.sent.at(-1)).toBe(vstate);

    // Malformed payloads are ignored
    const foxyCount = foxy.sent.length;
    const hamsyCount = hamsy.sent.length;
    await room.onMessage(foxy as never, JSON.stringify({ type: "rtc_offer", sdp: 123 }));
    await room.onMessage(foxy as never, JSON.stringify({ type: "rtc_ice", candidate: null }));
    await room.onMessage(foxy as never, JSON.stringify({ type: "voice_state", enabled: "yes" }));
    expect(foxy.sent).toHaveLength(foxyCount);
    expect(hamsy.sent).toHaveLength(hamsyCount);
  });

  it("stamps authoritative sender on coop_ping and broadcasts to ALL players in the room", async () => {
    const sockets: ReturnType<typeof createMockConn>[] = [];
    const doState = createMockDoState(sockets);
    const room = new GameRoom(doState as unknown as DurableObjectState, {} as never);
    await room.setName("PING1");

    const foxy = createMockConn("foxy-conn");
    doState.tagsMap.set(foxy, ["foxy"]);
    sockets.push(foxy);
    await room.onConnect(foxy as never, {} as never);

    const hamsy = createMockConn("hamsy-conn");
    doState.tagsMap.set(hamsy, ["hamsy"]);
    sockets.push(hamsy);
    await room.onConnect(hamsy as never, {} as never);

    foxy.sent.length = 0;
    hamsy.sent.length = 0;

    // Hamsy attempts to spoof sender: "foxy" — server must stamp "hamsy"
    await room.onMessage(
      hamsy as never,
      JSON.stringify({ type: "coop_ping", sender: "foxy", kind: "jump", x: 312.6, y: 180.2, ts: 1 }),
    );

    expect(foxy.sent).toHaveLength(1);
    expect(hamsy.sent).toHaveLength(1);
    const p1 = JSON.parse(foxy.sent[0]);
    const p2 = JSON.parse(hamsy.sent[0]);
    expect(p1).toEqual(p2);
    expect(p1).toMatchObject({
      type: "coop_ping",
      sender: "hamsy",
      kind: "jump",
      x: 313,
      y: 180,
      ts: expect.any(Number),
    });

    // Invalid kind is ignored
    await room.onMessage(foxy as never, JSON.stringify({ type: "coop_ping", kind: "invalid", x: 0, y: 0 }));
    expect(foxy.sent).toHaveLength(1);
    expect(hamsy.sent).toHaveLength(1);
  });
});
