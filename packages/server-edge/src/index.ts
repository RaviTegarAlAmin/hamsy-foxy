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
  type ServerPacket,
  normalizeRoomCode,
  sanitizeChatText,
} from "@hamsy/protocol";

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

export const CHAT_HISTORY_LIMIT = 20;
export const RATE_WINDOW_MS = 5000;
export const RATE_MAX_MSGS = 4;
export const ROOM_ALARM_TTL_MS = 30 * 60 * 1000;

/**
 * Checks per-socket chat sliding window (4 msgs / 5s).
 * Returns retryAfterMs if rate-limited, or null and records hit if allowed.
 */
export function evaluateChatRateLimit(
  history: number[],
  nowMs: number,
  windowMs = RATE_WINDOW_MS,
  maxMsgs = RATE_MAX_MSGS,
): { allowed: true; updated: number[] } | { allowed: false; updated: number[]; retryAfterMs: number } {
  const active = history.filter((ts) => nowMs - ts < windowMs);
  if (active.length >= maxMsgs) {
    const oldest = active[0] ?? nowMs;
    const retryAfterMs = Math.max(250, windowMs - (nowMs - oldest));
    return { allowed: false, updated: active, retryAfterMs };
  }
  return { allowed: true, updated: [...active, nowMs] };
}

/**
 * Rewrites `/api/room/:code/ws` and `/parties/game-rooms/:code` routes to
 * PartyServer's canonical `/parties/game_rooms/:CODE` path matching `env.GAME_ROOMS`.
 */
export function rewriteRoomRequest(request: Request): Request | null {
  const url = new URL(request.url);
  const apiMatch = url.pathname.match(/^\/api\/room\/([A-Za-z0-9]{4,8})\/ws$/);
  const partyMatch = url.pathname.match(
    /^\/parties\/game[-_]rooms\/([A-Za-z0-9]{4,8})(\/.*)?$/i,
  );
  const rawCode = apiMatch?.[1] ?? partyMatch?.[1];
  if (!rawCode) return null;

  const code = normalizeRoomCode(rawCode);
  if (code.length < 4) return null;

  const suffix = partyMatch?.[2] ?? "";
  const rewrittenUrl = new URL(url.toString());
  rewrittenUrl.pathname = `/parties/game_rooms/${code}${suffix}`;

  return new Request(rewrittenUrl.toString(), {
    method: request.method,
    headers: request.headers,
  });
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
    this.schemaReady = true;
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
  }

  override async onMessage(
    connection: Connection<ConnectionMeta>,
    message: WSMessage,
  ): Promise<void> {
    if (typeof message !== "string") return;

    let parsed: { type?: unknown; text?: unknown } | null = null;
    try {
      parsed = JSON.parse(message) as { type?: unknown; text?: unknown };
    } catch {
      return;
    }
    if (!parsed || typeof parsed !== "object") return;

    if (parsed.type === "chat") {
      await this.handleChatMessage(connection, parsed.text);
      return;
    }

    if (
      parsed.type === "input" ||
      parsed.type === "snapshot" ||
      parsed.type === "snapshot_delta" ||
      parsed.type === "sync_req"
    ) {
      this.broadcast(message, [connection.id]);
    }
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
