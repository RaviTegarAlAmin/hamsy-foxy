import { DurableObject } from "cloudflare:workers";

export interface Env {
  ASSETS: Fetcher;
  GAME_ROOMS: DurableObjectNamespace<GameRoom>;
}

/**
 * Free-tier SQLite-backed Durable Object using Cloudflare Hibernatable WebSockets.
 * Idle rooms hibernate with 0 compute duration billing; incoming WS messages count at 20:1.
 * First player in a room code becomes "foxy" (authoritative host), second becomes "hamsy" (guest).
 */
export class GameRoom extends DurableObject<Env> {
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

    server.send(
      JSON.stringify({
        type: "welcome",
        role,
        players: active.length + 1,
      }),
    );

    for (const peer of active) {
      peer.send(JSON.stringify({ type: "peer_joined", role }));
    }

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== "string") return;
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
