import type { GameState, PlayerInput } from "@hamsy/engine";
import {
  type CharacterId,
  type ChatMessage,
  type CoopPingKind,
  type CoopPingMessage,
  type CutsceneSyncState,
  type CutsceneVoteAction,
  type SnapshotDelta as ProtocolSnapshotDelta,
  applySnapshotDelta,
  extractSnapshotDelta,
  inputsEqual,
  isCoopPingKind,
  normalizeRoomCode,
} from "@hamsy/protocol";

export {
  type ChatMessage,
  type CoopPingKind,
  type CoopPingMessage,
  type CutsceneSyncState,
  type CutsceneVoteAction,
  applySnapshotDelta,
  extractSnapshotDelta,
  inputsEqual,
  isCoopPingKind,
  normalizeRoomCode,
};

export type SnapshotDelta<
  TState extends { platforms: unknown; hints: unknown; banter: unknown } = GameState,
> = ProtocolSnapshotDelta<TState>;

export type NetStatus = "offline" | "connecting" | "connected" | "error";

export interface NetCallbacks {
  onStatus: (status: NetStatus, detail: string) => void;
  onRoleAssigned: (role: CharacterId, players: number) => void;
  onPeerJoined?: (role: CharacterId) => void;
  onPeerLeft?: (role: CharacterId) => void;
  onRemoteInput: (input: PlayerInput) => void;
  onHostSnapshot: (state: GameState) => void;
  onHostSnapshotDelta?: (delta: SnapshotDelta) => void;
  onChatMessage?: (msg: ChatMessage) => void;
  onChatHistory?: (messages: ChatMessage[]) => void;
  onChatRateLimited?: (retryAfterMs: number) => void;
  onCutsceneState?: (state: CutsceneSyncState) => void;
  onRtcOffer?: (sdp: string) => void;
  onRtcAnswer?: (sdp: string) => void;
  onRtcIce?: (candidate: Record<string, unknown>) => void;
  onVoiceState?: (state: { enabled: boolean; muted: boolean; speaking: boolean }) => void;
  onCoopPing?: (ping: CoopPingMessage) => void;
}

export interface RoomClientOptions {
  createSocket?: (url: string) => WebSocket;
  baseReconnectMs?: number;
  maxReconnectAttempts?: number;
}

const DEFAULT_RECONNECT_BASE_MS = 500;
const DEFAULT_MAX_RECONNECT_ATTEMPTS = 5;
const WS_OPEN_STATE = 1;

function resolveWsUrl(roomCode: string): string {
  const loc =
    typeof window !== "undefined"
      ? window.location
      : (globalThis as { location?: { protocol?: string; host?: string } }).location;
  const proto = loc?.protocol === "https:" ? "wss:" : "ws:";
  const host = loc?.host || "localhost";
  return `${proto}//${host}/api/room/${roomCode}/ws`;
}

function isSocketOpen(ws: WebSocket | null): ws is WebSocket {
  if (!ws) return false;
  const openVal = typeof WebSocket !== "undefined" ? WebSocket.OPEN : WS_OPEN_STATE;
  return ws.readyState === openVal;
}

/**
 * Lightweight Cloudflare Durable Object / PartyServer WebSocket Room Client.
 * - Host (foxy) runs authoritative physics & broadcasts 15Hz delta snapshots
 * - Guest (hamsy) sends input only on button change + 2Hz heartbeat
 * - Auto-reconnects with exponential backoff on unexpected disconnect and requests `sync_req`
 */
export class RoomClient {
  private ws: WebSocket | null = null;
  role: CharacterId | null = null;
  roomCode = "";
  private readonly cb: NetCallbacks;
  private readonly createSocket: (url: string) => WebSocket;
  private readonly baseReconnectMs: number;
  private readonly maxReconnectAttempts: number;
  private lastSentInput: PlayerInput | null = null;
  private lastInputSentAtMs = 0;
  private lastSentLevelId: string | null = null;
  private pendingFullSnapshot = true;
  private manualDisconnect = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(cb: NetCallbacks, options: RoomClientOptions = {}) {
    this.cb = cb;
    this.createSocket = options.createSocket ?? ((url) => new WebSocket(url));
    this.baseReconnectMs = options.baseReconnectMs ?? DEFAULT_RECONNECT_BASE_MS;
    this.maxReconnectAttempts =
      options.maxReconnectAttempts ?? DEFAULT_MAX_RECONNECT_ATTEMPTS;
  }

  private resetSyncState(): void {
    this.lastSentInput = null;
    this.lastInputSentAtMs = 0;
    this.lastSentLevelId = null;
    this.pendingFullSnapshot = true;
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  connect(roomCode: string): void {
    this.disconnect();
    this.roomCode = normalizeRoomCode(roomCode);
    if (this.roomCode.length < 4) {
      this.cb.onStatus("error", "Room code must be 4-8 alphanumeric chars.");
      return;
    }

    this.manualDisconnect = false;
    this.reconnectAttempts = 0;
    this.cb.onStatus("connecting", `Joining room ${this.roomCode}...`);
    this.openSocket(false);
  }

  private openSocket(isReconnect: boolean): void {
    const url = resolveWsUrl(this.roomCode);
    try {
      const ws = this.createSocket(url);
      this.ws = ws;

      ws.addEventListener("open", () => {
        if (this.ws !== ws) return;
        this.reconnectAttempts = 0;
        this.resetSyncState();
        this.cb.onStatus("connected", `Connected to room ${this.roomCode}`);
        if (isReconnect) {
          this.requestFullSync();
        }
      });

      ws.addEventListener("message", (ev) => {
        if (this.ws !== ws) return;
        this.handleMessage(String((ev as MessageEvent).data));
      });

      ws.addEventListener("close", () => {
        if (this.ws !== ws) return;
        this.ws = null;
        this.role = null;
        this.resetSyncState();
        if (this.manualDisconnect) {
          this.cb.onStatus("offline", "Local 2P mode (disconnected)");
          return;
        }
        this.scheduleReconnect();
      });

      ws.addEventListener("error", () => {
        if (this.ws !== ws) return;
        this.cb.onStatus(
          "error",
          "Online room requires Cloudflare Worker (`wrangler dev` or deployed URL). Playing Local 2P.",
        );
      });
    } catch {
      this.ws = null;
      if (!this.manualDisconnect && isReconnect) {
        this.scheduleReconnect();
      } else {
        this.cb.onStatus("error", "WebSocket unavailable — playing Local 2P.");
      }
    }
  }

  private scheduleReconnect(): void {
    if (this.manualDisconnect || this.roomCode.length < 4) return;
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.cb.onStatus("offline", "Local 2P mode (disconnected)");
      return;
    }

    this.reconnectAttempts += 1;
    const delayMs = this.baseReconnectMs * 2 ** (this.reconnectAttempts - 1);
    this.cb.onStatus(
      "connecting",
      `Reconnecting to room ${this.roomCode} (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`,
    );
    this.clearReconnectTimer();
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.manualDisconnect && this.roomCode.length >= 4) {
        this.openSocket(true);
      }
    }, delayMs);
  }

  private handleMessage(raw: string): void {
    try {
      const msg = JSON.parse(raw) as Record<string, unknown>;
      if (msg.type === "welcome") {
        this.role = (msg.role ?? msg.character) as CharacterId;
        this.pendingFullSnapshot = true;
        this.cb.onRoleAssigned(this.role, Number(msg.players ?? 1));
      } else if (msg.type === "peer_joined") {
        this.pendingFullSnapshot = true;
        this.cb.onPeerJoined?.((msg.role ?? msg.character) as CharacterId);
        this.cb.onStatus(
          "connected",
          `Room ${this.roomCode} (${this.role?.toUpperCase()} · Partner joined!)`,
        );
      } else if (msg.type === "peer_left") {
        this.cb.onPeerLeft?.((msg.role ?? msg.character) as CharacterId);
        this.cb.onStatus(
          "connected",
          `Room ${this.roomCode} (${this.role?.toUpperCase()} · Waiting for partner)`,
        );
      } else if (msg.type === "sync_req") {
        this.pendingFullSnapshot = true;
      } else if (msg.type === "input" && (msg.payload || msg.input)) {
        this.cb.onRemoteInput((msg.payload ?? msg.input) as PlayerInput);
      } else if (msg.type === "snapshot" && (msg.payload || msg.state)) {
        this.cb.onHostSnapshot((msg.payload ?? msg.state) as GameState);
      } else if (msg.type === "snapshot_delta" && (msg.payload || msg.delta)) {
        this.cb.onHostSnapshotDelta?.((msg.payload ?? msg.delta) as SnapshotDelta);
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
      } else if (msg.type === "rtc_offer" && typeof msg.sdp === "string") {
        this.cb.onRtcOffer?.(msg.sdp);
      } else if (msg.type === "rtc_answer" && typeof msg.sdp === "string") {
        this.cb.onRtcAnswer?.(msg.sdp);
      } else if (
        msg.type === "rtc_ice" &&
        msg.candidate &&
        typeof msg.candidate === "object"
      ) {
        this.cb.onRtcIce?.(msg.candidate as Record<string, unknown>);
      } else if (
        msg.type === "voice_state" &&
        typeof msg.enabled === "boolean" &&
        typeof msg.muted === "boolean" &&
        typeof msg.speaking === "boolean"
      ) {
        this.cb.onVoiceState?.({
          enabled: msg.enabled,
          muted: msg.muted,
          speaking: msg.speaking,
        });
      } else if (msg.type === "coop_ping" && isCoopPingKind(msg.kind)) {
        this.cb.onCoopPing?.({
          sender: msg.sender === "hamsy" ? "hamsy" : "foxy",
          kind: msg.kind,
          x: Number(msg.x ?? 0),
          y: Number(msg.y ?? 0),
          ts: Number(msg.ts ?? Date.now()),
        });
      } else if (
        msg.type === "cutscene_state" &&
        msg.state &&
        typeof msg.state === "object"
      ) {
        const s = msg.state as Record<string, unknown>;
        const toRoles = (raw: unknown): CharacterId[] =>
          Array.isArray(raw)
            ? raw.filter((r): r is CharacterId => r === "foxy" || r === "hamsy")
            : [];
        this.cb.onCutsceneState?.({
          active: Boolean(s.active),
          cutsceneId: typeof s.cutsceneId === "string" ? s.cutsceneId : null,
          sceneIndex: Number(s.sceneIndex ?? 0),
          turnIndex: Number(s.turnIndex ?? 0),
          nextVotes: toRoles(s.nextVotes),
          skipVotes: toRoles(s.skipVotes),
          requiredVotes: Math.max(1, Number(s.requiredVotes ?? 1)),
        });
      }
    } catch {
      // ignore malformed packet
    }
  }

  /**
   * Sends Guest input immediately on button change, or as a 2Hz (500ms) heartbeat.
   * Returns true if a packet was actually sent.
   */
  syncGuestInput(input: PlayerInput, nowMs = performance.now()): boolean {
    if (!isSocketOpen(this.ws)) return false;
    const changed = !this.lastSentInput || !inputsEqual(input, this.lastSentInput);
    const heartbeatDue = nowMs - this.lastInputSentAtMs >= 500;
    if (!changed && !heartbeatDue) return false;

    this.lastSentInput = { ...input };
    this.lastInputSentAtMs = nowMs;
    this.ws.send(JSON.stringify({ type: "input", payload: input }));
    return true;
  }

  sendInput(input: PlayerInput): void {
    if (isSocketOpen(this.ws)) {
      this.lastSentInput = { ...input };
      this.ws.send(JSON.stringify({ type: "input", payload: input }));
    }
  }

  /**
   * Sends full snapshot when stage changes or a peer joins; otherwise sends compact delta
   * omitting static platforms[], hints[], and banter[].
   */
  sendSnapshot(state: GameState): void {
    if (!isSocketOpen(this.ws)) return;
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
    if (isSocketOpen(this.ws)) {
      this.ws.send(JSON.stringify({ type: "sync_req" }));
    }
  }

  sendChat(text: string): void {
    if (isSocketOpen(this.ws)) {
      this.ws.send(JSON.stringify({ type: "chat", text }));
    }
  }

  sendCutsceneStart(
    cutsceneId: string,
    totalTurnsByScene: number[],
    sceneIndex = 0,
    turnIndex = 0,
  ): void {
    if (isSocketOpen(this.ws)) {
      this.ws.send(
        JSON.stringify({
          type: "cutscene_start",
          cutsceneId,
          totalTurnsByScene,
          sceneIndex,
          turnIndex,
        }),
      );
    }
  }

  sendCutsceneVote(
    action: CutsceneVoteAction,
    sceneIndex?: number,
    turnIndex?: number,
  ): void {
    if (isSocketOpen(this.ws)) {
      this.ws.send(
        JSON.stringify({
          type: "cutscene_vote",
          action,
          sceneIndex,
          turnIndex,
        }),
      );
    }
  }

  sendRtcOffer(sdp: string): void {
    if (isSocketOpen(this.ws)) {
      this.ws.send(JSON.stringify({ type: "rtc_offer", sdp }));
    }
  }

  sendRtcAnswer(sdp: string): void {
    if (isSocketOpen(this.ws)) {
      this.ws.send(JSON.stringify({ type: "rtc_answer", sdp }));
    }
  }

  sendRtcIce(candidate: Record<string, unknown>): void {
    if (isSocketOpen(this.ws)) {
      this.ws.send(JSON.stringify({ type: "rtc_ice", candidate }));
    }
  }

  sendVoiceState(enabled: boolean, muted: boolean, speaking: boolean): void {
    if (isSocketOpen(this.ws)) {
      this.ws.send(
        JSON.stringify({
          type: "voice_state",
          enabled,
          muted,
          speaking,
        }),
      );
    }
  }

  sendCoopPing(kind: CoopPingKind, x: number, y: number): void {
    if (isSocketOpen(this.ws)) {
      this.ws.send(
        JSON.stringify({
          type: "coop_ping",
          sender: this.role ?? "foxy",
          kind,
          x: Math.round(x),
          y: Math.round(y),
          ts: Date.now(),
        }),
      );
    }
  }

  disconnect(): void {
    this.manualDisconnect = true;
    this.clearReconnectTimer();
    this.reconnectAttempts = 0;
    const active = this.ws;
    this.ws = null;
    if (active) {
      active.close();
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
