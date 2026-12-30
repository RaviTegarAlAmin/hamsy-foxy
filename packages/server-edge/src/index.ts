import {
  type Connection,
  type ConnectionContext,
  Server,
  type WSMessage,
  routePartykitRequest,
} from "partyserver";
import {
  type CharacterId,
  type ChatMessage,
  type ClientPacket,
  type CutsceneVoteAction,
  type RoomCutsceneRecord,
  type ServerPacket,
  applyRoomCutsceneVote,
  isCoopPingKind,
  reconcileRoomCutscenePlayers,
  sanitizeChatText,
  startRoomCutscene,
  toPublicCutsceneState,
} from "@hamsy/protocol";
import {
  CHAT_HISTORY_LIMIT,
  ROOM_ALARM_TTL_MS,
  evaluateChatRateLimit,
  rewriteRoomRequest,
} from "./room_utils.js";

export interface Env {
  ASSETS: Fetcher;
  GAME_ROOMS: DurableObjectNamespace<GameRoom>;
}

export type ChatRecord = ChatMessage;

export type RoomClientPacket<TState = unknown, TDelta = unknown> =
  | ClientPacket<TState, TDelta>
  | { type: "input"; payload: unknown }
  | { type: "snapshot"; payload: TState }
  | { type: "snapshot_delta"; payload: TDelta };

export type RoomServerPacket<TState = unknown, TDelta = unknown> =
  | ServerPacket<TState, TDelta>
  | {
      type: "welcome";
      role: CharacterId;
      players: number;
      character: CharacterId;
      roomId: string;
    }
  | { type: "peer_joined"; role: CharacterId; character: CharacterId }
  | { type: "peer_left"; role: CharacterId; character: CharacterId }
  | { type: "chat_rate_limited"; retryAfterMs: number; message: string };

interface ConnectionMeta {
  role: CharacterId;
}

/**
 * Free-tier SQLite-backed PartyServer Durable Object using Cloudflare Hibernatable WebSockets.
 * Idle rooms hibernate with 0 compute duration billing; incoming WS messages count at 20:1.
 * First player in a room code becomes "foxy" (authoritative host), second becomes "hamsy" (guest).
 */
export class GameRoom extends Server<Env> {
  static options = {
    hibernate: true,
  };

  private readonly chatRateLog = new WeakMap<WebSocket, number[]>();
  private readonly disconnected = new WeakSet<WebSocket>();
  private schemaReady = false;

  private ensureChatSchema(): void {
    if (this.schemaReady) return;
    this.ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS chat_log (id INTEGER PRIMARY KEY AUTOINCREMENT, sender TEXT NOT NULL, text TEXT NOT NULL, ts INTEGER NOT NULL)",
    );
    this.ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS cutscene_state (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL)",
    );
    this.schemaReady = true;
  }

  private getConnectedRoles(excludeId?: string): CharacterId[] {
    const roles: CharacterId[] = [];
    for (const c of this.getConnections()) {
      if (excludeId && c.id === excludeId) continue;
      const role = this.resolveRole(c as Connection<ConnectionMeta>);
      if (!roles.includes(role)) roles.push(role);
    }
    return roles;
  }

  private loadCutsceneRecord(): RoomCutsceneRecord | null {
    this.ensureChatSchema();
    const rows = this.ctx.storage.sql
      .exec<{ json: string }>("SELECT json FROM cutscene_state WHERE id = 1")
      .toArray();
    if (rows.length === 0) return null;
    try {
      const parsed = JSON.parse(rows[0].json) as RoomCutsceneRecord;
      return parsed && parsed.active ? parsed : null;
    } catch {
      return null;
    }
  }

  private saveCutsceneRecord(record: RoomCutsceneRecord | null): void {
    this.ensureChatSchema();
    if (!record || !record.active) {
      this.ctx.storage.sql.exec("DELETE FROM cutscene_state WHERE id = 1");
      return;
    }
    this.ctx.storage.sql.exec(
      "INSERT OR REPLACE INTO cutscene_state (id, json) VALUES (1, ?)",
      JSON.stringify(record),
    );
  }

  private broadcastCutsceneState(record: RoomCutsceneRecord, excludeIds?: string[]): void {
    this.broadcast(
      JSON.stringify({
        type: "cutscene_state",
        state: toPublicCutsceneState(record),
      } satisfies RoomServerPacket),
      excludeIds,
    );
  }

  private async refreshAlarm(): Promise<void> {
    await this.ctx.storage.setAlarm(Date.now() + ROOM_ALARM_TTL_MS);
  }

  private resolveRole(connection: Connection<ConnectionMeta>): CharacterId {
    const stateRole = connection.state?.role;
    if (stateRole === "foxy" || stateRole === "hamsy") return stateRole;
    if (typeof this.ctx.getTags === "function") {
      const tags = this.ctx.getTags(connection);
      if (tags.includes("foxy")) return "foxy";
      if (tags.includes("hamsy")) return "hamsy";
    }
    for (const c of this.getConnections("foxy")) {
      if (c.id === connection.id) return "foxy";
    }
    return "hamsy";
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      const active = [...this.getConnections()];
      if (active.length >= 2) {
        return new Response("Room full (max 2 players)", { status: 409 });
      }
    }
    return super.fetch(request);
  }

  override onRequest(_request: Request): Response {
    return new Response("Expected WebSocket upgrade", { status: 426 });
  }

  override getConnectionTags(
    _connection: Connection,
    _ctx: ConnectionContext,
  ): string[] {
    const hasFoxy = [...this.getConnections("foxy")].length > 0;
    return [hasFoxy ? "hamsy" : "foxy"];
  }

  override async onConnect(
    connection: Connection<ConnectionMeta>,
    _ctx: ConnectionContext,
  ): Promise<void> {
    const role = this.resolveRole(connection);
    connection.setState({ role });

    this.ensureChatSchema();
    await this.refreshAlarm();

    const players = [...this.getConnections()].length;
    connection.send(
      JSON.stringify({
        type: "welcome",
        role,
        players,
        character: role,
        roomId: this.name,
      } satisfies RoomServerPacket),
    );

    const history: ChatMessage[] = this.ctx.storage.sql
      .exec<{ id: number; sender: "foxy" | "hamsy"; text: string; ts: number }>(
        `SELECT id, sender, text, ts FROM chat_log ORDER BY id DESC LIMIT ${CHAT_HISTORY_LIMIT}`,
      )
      .toArray()
      .reverse();
    if (history.length > 0) {
      connection.send(
        JSON.stringify({
          type: "chat_history",
          messages: history,
        } satisfies RoomServerPacket),
      );
    }

    this.broadcast(
      JSON.stringify({
        type: "peer_joined",
        role,
        character: role,
      } satisfies RoomServerPacket),
      [connection.id],
    );

    const activeCutscene = this.loadCutsceneRecord();
    if (activeCutscene) {
      const reconciled = reconcileRoomCutscenePlayers(
        activeCutscene,
        this.getConnectedRoles(),
      );
      this.saveCutsceneRecord(reconciled.record);
      this.broadcastCutsceneState(reconciled.record);
    }
  }

  override async onMessage(
    connection: Connection<ConnectionMeta>,
    message: WSMessage,
  ): Promise<void> {
    if (typeof message !== "string") return;

    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = JSON.parse(message) as Record<string, unknown>;
    } catch {
      return;
    }
    if (!parsed || typeof parsed !== "object") return;

    if (parsed.type === "chat") {
      await this.handleChatMessage(connection, parsed.text);
      return;
    }

    if (parsed.type === "cutscene_start") {
      await this.handleCutsceneStart(connection, parsed);
      return;
    }

    if (parsed.type === "cutscene_vote") {
      await this.handleCutsceneVote(connection, parsed);
      return;
    }

    if (
      (parsed.type === "rtc_offer" || parsed.type === "rtc_answer") &&
      typeof parsed.sdp === "string"
    ) {
      this.broadcast(message, [connection.id]);
      return;
    }

    if (
      parsed.type === "rtc_ice" &&
      parsed.candidate &&
      typeof parsed.candidate === "object"
    ) {
      this.broadcast(message, [connection.id]);
      return;
    }

    if (
      parsed.type === "voice_state" &&
      typeof parsed.enabled === "boolean" &&
      typeof parsed.muted === "boolean" &&
      typeof parsed.speaking === "boolean"
    ) {
      this.broadcast(message, [connection.id]);
      return;
    }

    if (parsed.type === "coop_ping") {
      if (!isCoopPingKind(parsed.kind)) return;
      const sender = this.resolveRole(connection);
      const x =
        typeof parsed.x === "number" && Number.isFinite(parsed.x)
          ? Math.round(parsed.x)
          : 0;
      const y =
        typeof parsed.y === "number" && Number.isFinite(parsed.y)
          ? Math.round(parsed.y)
          : 0;
      const packet = JSON.stringify({
        type: "coop_ping",
        sender,
        kind: parsed.kind,
        x,
        y,
        ts: Date.now(),
      } satisfies RoomServerPacket);
      this.broadcast(packet);
      return;
    }

    if (
      parsed.type === "input" ||
      parsed.type === "snapshot" ||
      parsed.type === "snapshot_delta" ||
      parsed.type === "sync_req"
    ) {
      this.broadcast(message, [connection.id]);
      if (parsed.type === "sync_req") {
        const activeCutscene = this.loadCutsceneRecord();
        if (activeCutscene) {
          connection.send(
            JSON.stringify({
              type: "cutscene_state",
              state: toPublicCutsceneState(activeCutscene),
            } satisfies RoomServerPacket),
          );
        }
      }
    }
  }

  private async handleCutsceneStart(
    connection: Connection<ConnectionMeta>,
    parsed: Record<string, unknown>,
  ): Promise<void> {
    const sender = this.resolveRole(connection);
    if (sender !== "foxy") return;
    await this.refreshAlarm();
    const requiredVotes = Math.max(1, this.getConnectedRoles().length);
    const record = startRoomCutscene(
      typeof parsed.cutsceneId === "string" ? parsed.cutsceneId : "",
      parsed.totalTurnsByScene,
      requiredVotes,
      typeof parsed.sceneIndex === "number" ? parsed.sceneIndex : 0,
      typeof parsed.turnIndex === "number" ? parsed.turnIndex : 0,
    );
    if (!record) return;
    this.saveCutsceneRecord(record);
    this.broadcastCutsceneState(record);
  }

  private async handleCutsceneVote(
    connection: Connection<ConnectionMeta>,
    parsed: Record<string, unknown>,
  ): Promise<void> {
    const action = parsed.action;
    if (action !== "next" && action !== "skip") return;
    const active = this.loadCutsceneRecord();
    if (!active) return;

    await this.refreshAlarm();
    const voter = this.resolveRole(connection);
    const result = applyRoomCutsceneVote(
      active,
      voter,
      action as CutsceneVoteAction,
      typeof parsed.sceneIndex === "number" ? parsed.sceneIndex : undefined,
      typeof parsed.turnIndex === "number" ? parsed.turnIndex : undefined,
    );
    if (!result.changed) return;
    this.saveCutsceneRecord(result.record);
    this.broadcastCutsceneState(result.record);
  }

  private async handleChatMessage(
    connection: Connection<ConnectionMeta>,
    rawText: unknown,
  ): Promise<void> {
    const sender = this.resolveRole(connection);
    const now = Date.now();
    const rate = evaluateChatRateLimit(this.chatRateLog.get(connection) ?? [], now);
    this.chatRateLog.set(connection, rate.updated);

    if (!rate.allowed) {
      const waitSec = Math.max(1, Math.ceil(rate.retryAfterMs / 1000));
      connection.send(
        JSON.stringify({
          type: "chat_rate_limited",
          retryAfterMs: rate.retryAfterMs,
          message: `Slow down — wait ${waitSec}s`,
        } satisfies RoomServerPacket),
      );
      return;
    }

    const cleanText = sanitizeChatText(rawText);
    if (!cleanText) return;

    this.ensureChatSchema();
    await this.refreshAlarm();
    this.ctx.storage.sql.exec(
      "INSERT INTO chat_log (sender, text, ts) VALUES (?, ?, ?)",
      sender,
      cleanText,
      now,
    );
    const row = this.ctx.storage.sql
      .exec<{ id: number }>("SELECT last_insert_rowid() AS id")
      .one();
    this.ctx.storage.sql.exec(
      `DELETE FROM chat_log WHERE id NOT IN (SELECT id FROM chat_log ORDER BY id DESC LIMIT ${CHAT_HISTORY_LIMIT})`,
    );

    const packet = JSON.stringify({
      type: "chat",
      id: row.id,
      sender,
      text: cleanText,
      ts: now,
    } satisfies RoomServerPacket);
    this.broadcast(packet);
  }

  private async handleDisconnect(
    connection: Connection<ConnectionMeta>,
  ): Promise<void> {
    if (this.disconnected.has(connection)) return;
    this.disconnected.add(connection);

    const role = this.resolveRole(connection);
    this.broadcast(
      JSON.stringify({
        type: "peer_left",
        role,
        character: role,
      } satisfies RoomServerPacket),
      [connection.id],
    );

    const remaining = [...this.getConnections()].filter(
      (peer) => peer.id !== connection.id,
    );
    if (remaining.length === 0) {
      this.schemaReady = false;
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
      return;
    }

    const activeCutscene = this.loadCutsceneRecord();
    if (activeCutscene) {
      const remainingRoles = this.getConnectedRoles(connection.id);
      const reconciled = reconcileRoomCutscenePlayers(activeCutscene, remainingRoles);
      if (reconciled.changed) {
        this.saveCutsceneRecord(reconciled.record);
        this.broadcastCutsceneState(reconciled.record, [connection.id]);
      }
    }
  }

  override async onClose(connection: Connection<ConnectionMeta>): Promise<void> {
    await this.handleDisconnect(connection);
  }

  override async onError(connection: Connection<ConnectionMeta>): Promise<void> {
    await this.handleDisconnect(connection);
  }

  override async alarm(): Promise<void> {
    if ([...this.getConnections()].length === 0) {
      this.schemaReady = false;
      await this.ctx.storage.deleteAll();
    } else {
      await this.refreshAlarm();
    }
  }
}

export default {
  async fetch(
    request: Request,
    env: Env,
    _ctx?: ExecutionContext,
  ): Promise<Response> {
    const rewritten = rewriteRoomRequest(request);
    if (rewritten) {
      const partyResponse = await routePartykitRequest(
        rewritten,
        env as unknown as Record<string, unknown>,
      );
      if (partyResponse) return partyResponse;
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
