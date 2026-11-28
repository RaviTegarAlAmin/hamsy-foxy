import type { CharacterId, GameState, PlayerInput } from "./types.js";

export type NetStatus = "offline" | "connecting" | "connected" | "error";

export interface NetCallbacks {
  onStatus: (status: NetStatus, detail: string) => void;
  onRoleAssigned: (role: CharacterId, players: number) => void;
  onRemoteInput: (input: PlayerInput) => void;
  onHostSnapshot: (state: GameState) => void;
}

/**
 * Lightweight Cloudflare Durable Object WebSocket Room Client.
 * - Host (foxy) runs authoritative physics & broadcasts 20Hz state snapshots
 * - Guest (hamsy) sends compact input diffs to host
 */
export class RoomClient {
  private ws: WebSocket | null = null;
  role: CharacterId | null = null;
  roomCode = "";
  private readonly cb: NetCallbacks;

  constructor(cb: NetCallbacks) {
    this.cb = cb;
  }

  connect(roomCode: string): void {
    this.disconnect();
    this.roomCode = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
    if (this.roomCode.length < 4) {
      this.cb.onStatus("error", "Room code must be 4-8 alphanumeric chars.");
      return;
    }

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const url = `${proto}//${window.location.host}/api/room/${this.roomCode}/ws`;
    this.cb.onStatus("connecting", `Joining room ${this.roomCode}...`);

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.addEventListener("open", () => {
        this.cb.onStatus("connected", `Connected to room ${this.roomCode}`);
      });

      ws.addEventListener("message", (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
          if (msg.type === "welcome") {
            this.role = msg.role as CharacterId;
            this.cb.onRoleAssigned(this.role, Number(msg.players ?? 1));
          } else if (msg.type === "peer_joined") {
            this.cb.onStatus(
              "connected",
              `Room ${this.roomCode} (${this.role?.toUpperCase()} · Partner joined!)`,
            );
          } else if (msg.type === "peer_left") {
            this.cb.onStatus(
              "connected",
              `Room ${this.roomCode} (${this.role?.toUpperCase()} · Waiting for partner)`,
            );
          } else if (msg.type === "input" && msg.payload) {
            this.cb.onRemoteInput(msg.payload as PlayerInput);
          } else if (msg.type === "snapshot" && msg.payload) {
            this.cb.onHostSnapshot(msg.payload as GameState);
          }
        } catch {
          // ignore malformed packet
        }
      });

      ws.addEventListener("close", () => {
        this.cb.onStatus("offline", "Local 2P mode (disconnected)");
        this.ws = null;
        this.role = null;
      });

      ws.addEventListener("error", () => {
        this.cb.onStatus(
          "error",
          "Online room requires Cloudflare Worker (`wrangler dev` or deployed URL). Playing Local 2P.",
        );
      });
    } catch {
      this.cb.onStatus("error", "WebSocket unavailable — playing Local 2P.");
    }
  }

  sendInput(input: PlayerInput): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "input", payload: input }));
    }
  }

  sendSnapshot(state: GameState): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "snapshot", payload: state }));
    }
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.role = null;
  }
}

export function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 4; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}
