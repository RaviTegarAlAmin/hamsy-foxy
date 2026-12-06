import type { CharacterId, GameState, PlayerInput } from "@hamsy/engine";

export type NetStatus = "offline" | "connecting" | "connected" | "error";

export interface ChatMessage {
  id: number;
  sender: CharacterId;
  text: string;
  ts: number;
}

export type SnapshotDelta = Omit<GameState, "platforms" | "hints" | "banter">;

export interface NetCallbacks {
  onStatus: (status: NetStatus, detail: string) => void;
  onRoleAssigned: (role: CharacterId, players: number) => void;
  onPeerJoined?: (role: CharacterId) => void;
  onRemoteInput: (input: PlayerInput) => void;
  onHostSnapshot: (state: GameState) => void;
  onHostSnapshotDelta?: (delta: SnapshotDelta) => void;
  onChatMessage?: (msg: ChatMessage) => void;
  onChatHistory?: (messages: ChatMessage[]) => void;
  onChatRateLimited?: (retryAfterMs: number) => void;
}

export function inputsEqual(a: PlayerInput, b: PlayerInput): boolean {
  return (
    a.left === b.left &&
    a.right === b.right &&
    a.jump === b.jump &&
    a.ability1 === b.ability1 &&
    a.ability2 === b.ability2 &&
    a.ability3 === b.ability3
  );
}

export function extractSnapshotDelta(state: GameState): SnapshotDelta {
  const { platforms: _p, hints: _h, banter: _b, ...delta } = state;
  return delta;
}

export function applySnapshotDelta(
  current: GameState,
  delta: SnapshotDelta,
): GameState {
  return {
    ...delta,
    platforms: current.platforms,
    hints: current.hints,
    banter: current.banter,
  };
}

/**
 * Lightweight Cloudflare Durable Object WebSocket Room Client.
 * - Host (foxy) runs authoritative physics & broadcasts 15Hz delta snapshots (omitting static stage arrays)
 * - Guest (hamsy) sends input only on button change + 2Hz heartbeat
 * - Both players share ephemeral room-only live chat
 */
export class RoomClient {
  private ws: WebSocket | null = null;
  role: CharacterId | null = null;
  roomCode = "";
  private readonly cb: NetCallbacks;
  private lastSentInput: PlayerInput | null = null;
  private lastInputSentAtMs = 0;
  private lastSentLevelId: string | null = null;
  private pendingFullSnapshot = true;

  constructor(cb: NetCallbacks) {
    this.cb = cb;
  }

  private resetSyncState(): void {
    this.lastSentInput = null;
    this.lastInputSentAtMs = 0;
    this.lastSentLevelId = null;
    this.pendingFullSnapshot = true;
  }

  connect(roomCode: string): void {
    this.disconnect();
    this.roomCode = roomCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 8);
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
        this.resetSyncState();
        this.cb.onStatus("connected", `Connected to room ${this.roomCode}`);
      });

      ws.addEventListener("message", (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
          if (msg.type === "welcome") {
            this.role = msg.role as CharacterId;
            this.pendingFullSnapshot = true;
            this.cb.onRoleAssigned(this.role, Number(msg.players ?? 1));
          } else if (msg.type === "peer_joined") {
            this.pendingFullSnapshot = true;
            this.cb.onPeerJoined?.(msg.role as CharacterId);
            this.cb.onStatus(
              "connected",
              `Room ${this.roomCode} (${this.role?.toUpperCase()} · Partner joined!)`,
            );
          } else if (msg.type === "peer_left") {
            this.cb.onStatus(
              "connected",
              `Room ${this.roomCode} (${this.role?.toUpperCase()} · Waiting for partner)`,
            );
          } else if (msg.type === "sync_req") {
            this.pendingFullSnapshot = true;
          } else if (msg.type === "input" && msg.payload) {
            this.cb.onRemoteInput(msg.payload as PlayerInput);
          } else if (msg.type === "snapshot" && msg.payload) {
            this.cb.onHostSnapshot(msg.payload as GameState);
          } else if (msg.type === "snapshot_delta" && msg.payload) {
            this.cb.onHostSnapshotDelta?.(msg.payload as SnapshotDelta);
          } else if (msg.type === "chat" && typeof msg.text === "string") {
            this.cb.onChatMessage?.({
              id: Number(msg.id ?? 0),
              sender: msg.sender === "hamsy" ? "hamsy" : "foxy",
              text: msg.text,
              ts: Number(msg.ts ?? Date.now()),
            });
          } else if (msg.type === "chat_history" && Array.isArray(msg.messages)) {
            const cleaned: ChatMessage[] = [];
            for (const row of msg.messages) {
              if (
                row &&
                typeof row === "object" &&
                typeof (row as Record<string, unknown>).text === "string"
              ) {
                const r = row as Record<string, unknown>;
                cleaned.push({
                  id: Number(r.id ?? 0),
                  sender: r.sender === "hamsy" ? "hamsy" : "foxy",
                  text: String(r.text),
                  ts: Number(r.ts ?? Date.now()),
                });
              }
            }
            this.cb.onChatHistory?.(cleaned);
          } else if (msg.type === "chat_rate_limited") {
            this.cb.onChatRateLimited?.(Number(msg.retryAfterMs ?? 2000));
          }
        } catch {
          // ignore malformed packet
        }
      });

      ws.addEventListener("close", () => {
        this.resetSyncState();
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

  /**
   * Sends Guest input immediately on button change, or as a 2Hz (500ms) heartbeat.
   * Returns true if a packet was actually sent.
   */
  syncGuestInput(input: PlayerInput, nowMs = performance.now()): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    const changed = !this.lastSentInput || !inputsEqual(input, this.lastSentInput);
    const heartbeatDue = nowMs - this.lastInputSentAtMs >= 500;
    if (!changed && !heartbeatDue) return false;

    this.lastSentInput = { ...input };
    this.lastInputSentAtMs = nowMs;
    this.ws.send(JSON.stringify({ type: "input", payload: input }));
    return true;
  }

  sendInput(input: PlayerInput): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.lastSentInput = { ...input };
      this.ws.send(JSON.stringify({ type: "input", payload: input }));
    }
  }

  /**
   * Sends full snapshot when stage changes or a peer joins; otherwise sends compact delta
   * omitting static platforms[], hints[], and banter[].
   */
  sendSnapshot(state: GameState): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    if (this.pendingFullSnapshot || this.lastSentLevelId !== state.levelId) {
      this.pendingFullSnapshot = false;
      this.lastSentLevelId = state.levelId;
      this.ws.send(JSON.stringify({ type: "snapshot", payload: state }));
    } else {
      this.ws.send(
        JSON.stringify({
          type: "snapshot_delta",
          payload: extractSnapshotDelta(state),
        }),
      );
    }
  }

  requestFullSync(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "sync_req" }));
    }
  }

  sendChat(text: string): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "chat", text }));
    }
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.role = null;
    this.resetSyncState();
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
