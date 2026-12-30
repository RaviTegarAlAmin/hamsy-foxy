import { register } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import {
  type CutsceneSyncState,
  applyRoomCutsceneVote,
  reconcileRoomCutscenePlayers,
  startRoomCutscene,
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
const { RoomClient } = await import("../../client-web/src/net.js");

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
  let attachment: unknown = { __pk: { id, server: "SYNC" }, __user: null };
  const conn = {
    id,
    server: "SYNC",
    readyState: 1,
    sent,
    get state() { return state; },
    setState(next: { role: "foxy" | "hamsy" } | null) {
      state = next;
      attachment = { __pk: { id, server: "SYNC" }, __user: state };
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
      deleteAll: async () => {
        sql.db.exec("DROP TABLE IF EXISTS chat_log");
        sql.db.exec("DROP TABLE IF EXISTS cutscene_state");
      },
    },
  };
}

class MockClientSocket {
  static OPEN = 1;
  readyState = 0;
  sent: string[] = [];
  private listeners = new Map<string, Array<(ev: unknown) => void>>();

  constructor(public readonly url: string) {}
  addEventListener(type: string, fn: (ev: unknown) => void) {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }
  send(data: string) { this.sent.push(data); }
  close() { this.readyState = 3; }
  emitOpen() { this.readyState = 1; for (const fn of this.listeners.get("open") ?? []) fn({}); }
  emitMessage(payload: unknown) {
    const data = typeof payload === "string" ? payload : JSON.stringify(payload);
    for (const fn of this.listeners.get("message") ?? []) fn({ data });
  }
}

describe("T005 — Online 2P Cutscene Sync & Mutual Next/Skip Agreement", () => {
  it("enforces mutual Next/Skip voting, ignores stale turn votes, and resolves on disconnect", () => {
    const started = startRoomCutscene("act1-boss-intro", [2, 1], 2);
    expect(started).not.toBeNull();
    if (!started) return;

    // 1/2 next vote waits
    const v1 = applyRoomCutsceneVote(started, "foxy", "next", 0, 0);
    expect(v1.changed).toBe(true);
    expect(v1.record.turnIndex).toBe(0);
    expect(v1.record.nextVotes).toEqual(["foxy"]);

    // Duplicate vote from same player is ignored
    const dup = applyRoomCutsceneVote(v1.record, "foxy", "next", 0, 0);
    expect(dup.changed).toBe(false);

    // Stale turn vote is ignored
    const stale = applyRoomCutsceneVote(v1.record, "hamsy", "next", 0, 1);
    expect(stale.changed).toBe(false);

    // 2/2 next vote advances to turn 1 and clears votes
    const v2 = applyRoomCutsceneVote(v1.record, "hamsy", "next", 0, 0);
    expect(v2.changed).toBe(true);
    expect(v2.record.sceneIndex).toBe(0);
    expect(v2.record.turnIndex).toBe(1);
    expect(v2.record.nextVotes).toEqual([]);

    // Next vote advances across scene boundary (scene 0 turn 1 -> scene 1 turn 0)
    const v3 = applyRoomCutsceneVote(v2.record, "foxy", "next", 0, 1);
    const v4 = applyRoomCutsceneVote(v3.record, "hamsy", "next", 0, 1);
    expect(v4.record.sceneIndex).toBe(1);
    expect(v4.record.turnIndex).toBe(0);

    // Partner disconnects after foxy already voted skip -> immediately closes cutscene
    const skip1 = applyRoomCutsceneVote(v4.record, "foxy", "skip", 1, 0);
    expect(skip1.record.active).toBe(true);
    expect(skip1.record.skipVotes).toEqual(["foxy"]);
    const afterDc = reconcileRoomCutscenePlayers(skip1.record, ["foxy"]);
    expect(afterDc.changed).toBe(true);
    expect(afterDc.record.active).toBe(false);
  });

  it("broadcasts cutscene_start to both players, enforces 2/2 Next & Skip, and handles join/disconnect in GameRoom", async () => {
    const sockets: ReturnType<typeof createMockConn>[] = [];
    const doState = createMockDoState(sockets);
    const room = new GameRoom(doState as unknown as DurableObjectState, {} as never);
    await room.setName("SYNC");

    const foxy = createMockConn("c1");
    doState.tagsMap.set(foxy, ["foxy"]);
    sockets.push(foxy);
    await room.onConnect(foxy as never, {} as never);

    const hamsy = createMockConn("c2");
    doState.tagsMap.set(hamsy, ["hamsy"]);
    sockets.push(hamsy);
    await room.onConnect(hamsy as never, {} as never);

    // Guest cannot start cutscenes
    await room.onMessage(
      hamsy as never,
      JSON.stringify({ type: "cutscene_start", cutsceneId: "act1-opening", totalTurnsByScene: [2] }),
    );
    expect(foxy.sent.some((m) => JSON.parse(m).type === "cutscene_state")).toBe(false);

    // Host starts cutscene -> both receive active cutscene_state (requiredVotes: 2)
    await room.onMessage(
      foxy as never,
      JSON.stringify({ type: "cutscene_start", cutsceneId: "act1-boss-intro", totalTurnsByScene: [2, 1] }),
    );
    expect(JSON.parse(foxy.sent.at(-1)!)).toEqual({
      type: "cutscene_state",
      state: {
        active: true,
        cutsceneId: "act1-boss-intro",
        sceneIndex: 0,
        turnIndex: 0,
        nextVotes: [],
        skipVotes: [],
        requiredVotes: 2,
      },
    });
    expect(JSON.parse(hamsy.sent.at(-1)!)).toEqual(JSON.parse(foxy.sent.at(-1)!));

    // Foxy votes next (1/2) -> waits for Hamsy
    await room.onMessage(
      foxy as never,
      JSON.stringify({ type: "cutscene_vote", action: "next", sceneIndex: 0, turnIndex: 0 }),
    );
    expect(JSON.parse(hamsy.sent.at(-1)!).state).toMatchObject({
      active: true,
      turnIndex: 0,
      nextVotes: ["foxy"],
      requiredVotes: 2,
    });

    // Hamsy votes next (2/2) -> both advance to turn 1
    await room.onMessage(
      hamsy as never,
      JSON.stringify({ type: "cutscene_vote", action: "next", sceneIndex: 0, turnIndex: 0 }),
    );
    expect(JSON.parse(foxy.sent.at(-1)!).state).toMatchObject({
      active: true,
      sceneIndex: 0,
      turnIndex: 1,
      nextVotes: [],
    });

    // Mutual skip: Hamsy votes skip (1/2) -> still active; Foxy votes skip (2/2) -> closes for both
    await room.onMessage(
      hamsy as never,
      JSON.stringify({ type: "cutscene_vote", action: "skip", sceneIndex: 0, turnIndex: 1 }),
    );
    expect(JSON.parse(foxy.sent.at(-1)!).state).toMatchObject({
      active: true,
      skipVotes: ["hamsy"],
    });
    await room.onMessage(
      foxy as never,
      JSON.stringify({ type: "cutscene_vote", action: "skip", sceneIndex: 0, turnIndex: 1 }),
    );
    expect(JSON.parse(foxy.sent.at(-1)!).state.active).toBe(false);
    expect(JSON.parse(hamsy.sent.at(-1)!).state.active).toBe(false);

    // Disconnect fallback: start boss_defeat cutscene, foxy votes next (1/2), hamsy disconnects -> advances immediately
    await room.onMessage(
      foxy as never,
      JSON.stringify({ type: "cutscene_start", cutsceneId: "act1-boss-outro", totalTurnsByScene: [2] }),
    );
    await room.onMessage(
      foxy as never,
      JSON.stringify({ type: "cutscene_vote", action: "next", sceneIndex: 0, turnIndex: 0 }),
    );
    hamsy.readyState = 3;
    await room.onClose(hamsy as never);
    expect(JSON.parse(foxy.sent.at(-1)!).state).toMatchObject({
      active: true,
      turnIndex: 1,
      requiredVotes: 1,
      nextVotes: [],
    });

    // Mid-cutscene rejoin: new hamsy connects -> both receive current turn with requiredVotes: 2
    const hamsy2 = createMockConn("c3");
    doState.tagsMap.set(hamsy2, ["hamsy"]);
    sockets.push(hamsy2);
    await room.onConnect(hamsy2 as never, {} as never);
    expect(JSON.parse(hamsy2.sent.at(-1)!)).toEqual({
      type: "cutscene_state",
      state: {
        active: true,
        cutsceneId: "act1-boss-outro",
        sceneIndex: 0,
        turnIndex: 1,
        nextVotes: [],
        skipVotes: [],
        requiredVotes: 2,
      },
    });
  });

  it("wires RoomClient sendCutsceneStart, sendCutsceneVote, and onCutsceneState", () => {
    const received: CutsceneSyncState[] = [];
    let sock: MockClientSocket | null = null;
    const client = new RoomClient(
      {
        onStatus: () => {},
        onRoleAssigned: () => {},
        onRemoteInput: () => {},
        onHostSnapshot: () => {},
        onCutsceneState: (s) => received.push(s),
      },
      {
        createSocket: (url) => {
          sock = new MockClientSocket(url);
          return sock as unknown as WebSocket;
        },
      },
    );

    client.connect("SYNC");
    sock!.emitOpen();
    client.sendCutsceneStart("act2-boss-intro", [2, 2], 0, 0);
    client.sendCutsceneVote("next", 0, 0);
    client.sendCutsceneVote("skip", 0, 0);

    expect(JSON.parse(sock!.sent[0])).toEqual({
      type: "cutscene_start",
      cutsceneId: "act2-boss-intro",
      totalTurnsByScene: [2, 2],
      sceneIndex: 0,
      turnIndex: 0,
    });
    expect(JSON.parse(sock!.sent[1])).toEqual({
      type: "cutscene_vote",
      action: "next",
      sceneIndex: 0,
      turnIndex: 0,
    });
    expect(JSON.parse(sock!.sent[2])).toEqual({
      type: "cutscene_vote",
      action: "skip",
      sceneIndex: 0,
      turnIndex: 0,
    });

    sock!.emitMessage({
      type: "cutscene_state",
      state: {
        active: true,
        cutsceneId: "act2-boss-intro",
        sceneIndex: 0,
        turnIndex: 0,
        nextVotes: ["foxy"],
        skipVotes: [],
        requiredVotes: 2,
      },
    });
    expect(received).toHaveLength(1);
    expect(received[0]).toEqual({
      active: true,
      cutsceneId: "act2-boss-intro",
      sceneIndex: 0,
      turnIndex: 0,
      nextVotes: ["foxy"],
      skipVotes: [],
      requiredVotes: 2,
    });
  });
});
