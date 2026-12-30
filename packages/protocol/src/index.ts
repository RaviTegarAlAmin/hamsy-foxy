export { MAX_CHAT_LEN, sanitizeChatText } from "./chat_utils.js";
export {
  type CutsceneRole,
  type CutsceneSyncState,
  type CutsceneVoteAction,
  type RoomCutsceneRecord,
  applyRoomCutsceneVote,
  createInactiveCutsceneState,
  createInactiveRoomCutscene,
  reconcileRoomCutscenePlayers,
  startRoomCutscene,
  toPublicCutsceneState,
} from "./cutscene_sync.js";
import type { CutsceneSyncState, CutsceneVoteAction } from "./cutscene_sync.js";

export type CharacterId = "foxy" | "hamsy";

export type CoopPingKind = "here" | "jump" | "wait" | "ready";

export const COOP_PING_LABELS: Record<CoopPingKind, string> = {
  here: "HERE!",
  jump: "JUMP ON ME!",
  wait: "WAIT!",
  ready: "READY!",
};

export function isCoopPingKind(value: unknown): value is CoopPingKind {
  return value === "here" || value === "jump" || value === "wait" || value === "ready";
}

export interface CoopPingMessage {
  sender: CharacterId;
  kind: CoopPingKind;
  x: number;
  y: number;
  ts: number;
}

export interface PlayerInput {
  left: boolean;
  right: boolean;
  jump: boolean;
  ability1: boolean;
  ability2: boolean;
  ability3: boolean;
}

export interface ChatMessage {
  id: number;
  sender: CharacterId;
  text: string;
  ts: number;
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

export type SnapshotDelta<TState extends { platforms: unknown; hints: unknown; banter: unknown }> = Omit<TState, "platforms" | "hints" | "banter">;

export function extractSnapshotDelta<TState extends { platforms: unknown; hints: unknown; banter: unknown }>(state: TState): SnapshotDelta<TState> {
  const { platforms: _p, hints: _h, banter: _b, ...rest } = state;
  return rest;
}

export function applySnapshotDelta<TState extends { platforms: unknown; hints: unknown; banter: unknown }>(current: TState, delta: SnapshotDelta<TState>): TState {
  return {
    ...current,
    ...delta,
  };
}

export type ClientPacket<TState = unknown, TDelta = unknown> =
  | { type: "sync_req" }
  | { type: "input"; seq: number; input: PlayerInput }
  | { type: "chat"; text: string }
  | {
      type: "cutscene_start";
      cutsceneId: string;
      totalTurnsByScene: number[];
      sceneIndex?: number;
      turnIndex?: number;
    }
  | {
      type: "cutscene_vote";
      action: CutsceneVoteAction;
      sceneIndex?: number;
      turnIndex?: number;
    }
  | { type: "rtc_offer"; sdp: string }
  | { type: "rtc_answer"; sdp: string }
  | { type: "rtc_ice"; candidate: Record<string, unknown> }
  | { type: "voice_state"; enabled: boolean; muted: boolean; speaking: boolean }
  | {
      type: "coop_ping";
      sender: CharacterId;
      kind: CoopPingKind;
      x: number;
      y: number;
      ts: number;
    };

export type ServerPacket<TState = unknown, TDelta = unknown> =
  | { type: "welcome"; character: CharacterId; roomId: string }
  | { type: "peer_joined"; character: CharacterId }
  | { type: "peer_left"; character: CharacterId }
  | { type: "input"; character: CharacterId; seq: number; input: PlayerInput }
  | { type: "snapshot"; seq: number; state: TState }
  | { type: "snapshot_delta"; seq: number; delta: TDelta }
  | { type: "chat"; id: number; sender: CharacterId; text: string; ts: number }
  | { type: "chat_history"; messages: ChatMessage[] }
  | { type: "chat_rate_limited"; message: string }
  | { type: "cutscene_state"; state: CutsceneSyncState }
  | { type: "rtc_offer"; sdp: string }
  | { type: "rtc_answer"; sdp: string }
  | { type: "rtc_ice"; candidate: Record<string, unknown> }
  | { type: "voice_state"; enabled: boolean; muted: boolean; speaking: boolean }
  | {
      type: "coop_ping";
      sender: CharacterId;
      kind: CoopPingKind;
      x: number;
      y: number;
      ts: number;
    };

export function normalizeRoomCode(raw: string): string {
  if (typeof raw !== "string") return "";
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
}
