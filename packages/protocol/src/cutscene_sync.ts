export type CutsceneRole = "foxy" | "hamsy";

export type CutsceneVoteAction = "next" | "skip";

export interface CutsceneSyncState {
  active: boolean;
  cutsceneId: string | null;
  sceneIndex: number;
  turnIndex: number;
  nextVotes: CutsceneRole[];
  skipVotes: CutsceneRole[];
  requiredVotes: number;
}

export interface RoomCutsceneRecord extends CutsceneSyncState {
  totalTurnsByScene: number[];
}

export function createInactiveCutsceneState(requiredVotes = 1): CutsceneSyncState {
  return {
    active: false,
    cutsceneId: null,
    sceneIndex: 0,
    turnIndex: 0,
    nextVotes: [],
    skipVotes: [],
    requiredVotes: Math.max(1, requiredVotes),
  };
}

export function createInactiveRoomCutscene(requiredVotes = 1): RoomCutsceneRecord {
  return {
    ...createInactiveCutsceneState(requiredVotes),
    totalTurnsByScene: [],
  };
}

export function toPublicCutsceneState(record: RoomCutsceneRecord): CutsceneSyncState {
  return {
    active: record.active,
    cutsceneId: record.cutsceneId,
    sceneIndex: record.sceneIndex,
    turnIndex: record.turnIndex,
    nextVotes: [...record.nextVotes],
    skipVotes: [...record.skipVotes],
    requiredVotes: record.requiredVotes,
  };
}

function sanitizeTurnCounts(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  for (const v of raw) {
    const n = typeof v === "number" ? Math.floor(v) : 0;
    if (n > 0) out.push(n);
  }
  return out;
}

export function startRoomCutscene(
  cutsceneId: string,
  totalTurnsByScene: unknown,
  requiredVotes: number,
  sceneIndex = 0,
  turnIndex = 0,
): RoomCutsceneRecord | null {
  const id = typeof cutsceneId === "string" ? cutsceneId.trim() : "";
  const counts = sanitizeTurnCounts(totalTurnsByScene);
  if (!id || counts.length === 0) return null;

  const clampedScene = Math.max(0, Math.min(counts.length - 1, Math.floor(sceneIndex) || 0));
  const maxTurn = Math.max(0, (counts[clampedScene] ?? 1) - 1);
  const clampedTurn = Math.max(0, Math.min(maxTurn, Math.floor(turnIndex) || 0));

  return {
    active: true,
    cutsceneId: id,
    sceneIndex: clampedScene,
    turnIndex: clampedTurn,
    nextVotes: [],
    skipVotes: [],
    requiredVotes: Math.max(1, Math.floor(requiredVotes) || 1),
    totalTurnsByScene: counts,
  };
}

function resolveCutsceneVotes(record: RoomCutsceneRecord): RoomCutsceneRecord {
  if (!record.active) return record;
  const req = Math.max(1, record.requiredVotes);

  if (record.skipVotes.length >= req) {
    return createInactiveRoomCutscene(req);
  }

  if (record.nextVotes.length >= req) {
    const curSceneTurns = record.totalTurnsByScene[record.sceneIndex] ?? 1;
    if (record.turnIndex + 1 < curSceneTurns) {
      return {
        ...record,
        turnIndex: record.turnIndex + 1,
        nextVotes: [],
        skipVotes: [],
      };
    }
    if (record.sceneIndex + 1 < record.totalTurnsByScene.length) {
      return {
        ...record,
        sceneIndex: record.sceneIndex + 1,
        turnIndex: 0,
        nextVotes: [],
        skipVotes: [],
      };
    }
    return createInactiveRoomCutscene(req);
  }

  return record;
}

function sameRoleList(a: readonly CutsceneRole[], b: readonly CutsceneRole[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function statesEqual(a: RoomCutsceneRecord, b: RoomCutsceneRecord): boolean {
  return (
    a.active === b.active &&
    a.cutsceneId === b.cutsceneId &&
    a.sceneIndex === b.sceneIndex &&
    a.turnIndex === b.turnIndex &&
    a.requiredVotes === b.requiredVotes &&
    sameRoleList(a.nextVotes, b.nextVotes) &&
    sameRoleList(a.skipVotes, b.skipVotes)
  );
}

export function applyRoomCutsceneVote(
  record: RoomCutsceneRecord,
  voter: CutsceneRole,
  action: CutsceneVoteAction,
  sceneIndex?: number,
  turnIndex?: number,
): { record: RoomCutsceneRecord; changed: boolean } {
  if (!record.active) return { record, changed: false };

  if (action === "next") {
    if (
      (typeof sceneIndex === "number" && sceneIndex !== record.sceneIndex) ||
      (typeof turnIndex === "number" && turnIndex !== record.turnIndex)
    ) {
      return { record, changed: false };
    }
  }

  const nextVotes =
    action === "next" && !record.nextVotes.includes(voter)
      ? [...record.nextVotes, voter]
      : record.nextVotes;
  const skipVotes =
    action === "skip" && !record.skipVotes.includes(voter)
      ? [...record.skipVotes, voter]
      : record.skipVotes;

  const updated = resolveCutsceneVotes({
    ...record,
    nextVotes,
    skipVotes,
  });

  return { record: updated, changed: !statesEqual(record, updated) };
}

export function reconcileRoomCutscenePlayers(
  record: RoomCutsceneRecord,
  connectedRoles: readonly CutsceneRole[],
): { record: RoomCutsceneRecord; changed: boolean } {
  if (!record.active) return { record, changed: false };

  const uniqueConnected: CutsceneRole[] = [];
  for (const r of connectedRoles) {
    if (!uniqueConnected.includes(r)) uniqueConnected.push(r);
  }
  const requiredVotes = Math.max(1, uniqueConnected.length);
  const nextVotes = record.nextVotes.filter((r) => uniqueConnected.includes(r));
  const skipVotes = record.skipVotes.filter((r) => uniqueConnected.includes(r));

  const updated = resolveCutsceneVotes({
    ...record,
    requiredVotes,
    nextVotes,
    skipVotes,
  });

  return { record: updated, changed: !statesEqual(record, updated) };
}
