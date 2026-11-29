import { DurableObject } from "cloudflare:workers";
import { sanitizeChatText } from "./chat_utils.js";

export interface Env {
  ASSETS: Fetcher;
  GAME_ROOMS: DurableObjectNamespace<GameRoom>;
}

export interface ChatRecord {
  id: number;
  sender: "foxy" | "hamsy";
  text: string;
  ts: number;
}

const CHAT_HISTORY_LIMIT = 20;
const RATE_WINDOW_MS = 5000;
const RATE_MAX_MSGS = 4;
const ROOM_ALARM_TTL_MS = 30 * 60 * 1000;

/**
 * Free-tier SQLite-backed Durable Object using Cloudflare Hibernatable WebSockets.
 * Idle rooms hibernate with 0 compute duration billing; incoming WS messages count at 20:1.
 * First player in a room code becomes "foxy" (authoritative host), second becomes "hamsy" (guest).
 */
export class GameRoom extends DurableObject<Env> {
  private readonly chatRateLog = new WeakMap<WebSocket, number[]>();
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

  private async cleanupIfRoomEmpty(closingWs?: WebSocket): Promise<void> {
    const remaining = this.ctx
      .getWebSockets()
      .filter((peer) => peer !== closingWs);
    if (remaining.length === 0) {
      this.schemaReady = false;
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
    }
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected WebSocket upgrade", { status: 426 });
    }

    const active = this.ctx.getWebSockets();
    if (active.length >= 2) {
      return new Response("Room full (max 2 players)", { status: 409 });
    }

    const hasFoxy = active.some((ws) =>
      this.ctx.getTags(ws).includes("foxy"),
    );
    const role = hasFoxy ? "hamsy" : "foxy";

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server, [role]);

    this.ensureChatSchema();
    await this.refreshAlarm();

    server.send(
      JSON.stringify({
        type: "welcome",
        role,
        players: active.length + 1,
      }),
    );

    const history = this.ctx.storage.sql
      .exec<{ id: number; sender: "foxy" | "hamsy"; text: string; ts: number }>(
        `SELECT id, sender, text, ts FROM chat_log ORDER BY id DESC LIMIT ${CHAT_HISTORY_LIMIT}`,
      )
      .toArray()
      .reverse();
    if (history.length > 0) {
      server.send(JSON.stringify({ type: "chat_history", messages: history }));
    }

    for (const peer of active) {
      peer.send(JSON.stringify({ type: "peer_joined", role }));
    }

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== "string") return;

    if (message.includes('"chat"')) {
      try {
        const parsed = JSON.parse(message) as { type?: unknown; text?: unknown };
        if (parsed && parsed.type === "chat") {
          const tags = this.ctx.getTags(ws);
          const sender = tags[0] === "foxy" || tags[0] === "hamsy" ? tags[0] : null;
          if (!sender) return;

          const now = Date.now();
          const prevHits = (this.chatRateLog.get(ws) ?? []).filter(
            (t) => now - t < RATE_WINDOW_MS,
          );
          if (prevHits.length >= RATE_MAX_MSGS) {
            const oldest = prevHits[0] ?? now;
            const retryAfterMs = Math.max(250, RATE_WINDOW_MS - (now - oldest));
            this.chatRateLog.set(ws, prevHits);
            ws.send(JSON.stringify({ type: "chat_rate_limited", retryAfterMs }));
            return;
          }

          const cleanText = sanitizeChatText(parsed.text);
          if (!cleanText) return;

          prevHits.push(now);
          this.chatRateLog.set(ws, prevHits);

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
          });
          for (const socket of this.ctx.getWebSockets()) {
            socket.send(packet);
          }
          return;
        }
      } catch {
        // ignore malformed chat JSON
        return;
      }
    }

    // Relay input/snapshot packets directly to the other player in the room
    for (const peer of this.ctx.getWebSockets()) {
      if (peer !== ws) {
        peer.send(message);
      }
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const tags = this.ctx.getTags(ws);
    for (const peer of this.ctx.getWebSockets()) {
      if (peer !== ws) {
        peer.send(JSON.stringify({ type: "peer_left", role: tags[0] ?? "peer" }));
      }
    }
    await this.cleanupIfRoomEmpty(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    const tags = this.ctx.getTags(ws);
    for (const peer of this.ctx.getWebSockets()) {
      if (peer !== ws) {
        peer.send(JSON.stringify({ type: "peer_left", role: tags[0] ?? "peer" }));
      }
    }
    await this.cleanupIfRoomEmpty(ws);
  }

  async alarm(): Promise<void> {
    if (this.ctx.getWebSockets().length === 0) {
      this.schemaReady = false;
      await this.ctx.storage.deleteAll();
    } else {
      await this.refreshAlarm();
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/api\/room\/([A-Za-z0-9]{4,8})\/ws$/);
    if (match) {
      const roomCode = match[1].toUpperCase();
      const id = env.GAME_ROOMS.idFromName(roomCode);
      const stub = env.GAME_ROOMS.get(id);
      return stub.fetch(request);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
