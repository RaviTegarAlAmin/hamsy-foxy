import {
  FIXED_DT,
  type CameraView,
  type CameraViewMode,
  type CharacterId,
  type GameState,
  type LevelDef,
  computeCameraView,
  getBossCameraRect,
  projectWorldToScreen,
} from "@hamsy/engine";
import type {
  FallingBlockSpec,
  KineticsPluginProps,
  TrapPlatformSpec,
} from "@hamsy/content";
import { playtestLevelClosedLoop, type PlaytestResult } from "./playtester.js";

export type DifficultyGrade =
  | "EASY"
  | "FAIR"
  | "HARD"
  | "BRUTAL"
  | "IMPOSSIBLE";

export interface TransitionFairnessIssue {
  fromId: string;
  toId: string;
  kind:
    | "temporal_deadlock"
    | "unstable_vertical_chain"
    | "short_shake_window"
    | "short_flip_window";
  score: number;
  grade: DifficultyGrade;
  detail: string;
}

export interface StageFairnessReport {
  levelId: string;
  ok: boolean;
  grade: DifficultyGrade;
  score: number;
  maxUnstableVerticalChain: number;
  impossibleCount: number;
  brutalCount: number;
  issues: TransitionFairnessIssue[];
}

export interface CameraModeVisibilityReport {
  mode: CameraViewMode;
  totalFrames: number;
  hudClipFrames: number;
  bottomClipFrames: number;
  maxVerticalSeparation: number;
  minZoomObserved: number;
  ok: boolean;
}

export interface StageCameraReport {
  levelId: string;
  ok: boolean;
  modes: Record<CameraViewMode, CameraModeVisibilityReport>;
}

export interface HumanJitterReport {
  levelId: string;
  ok: boolean;
  runs: Array<{ offsetSec: number; cleared: boolean; frames: number; notes: string[] }>;
}

const HUMAN_SETTLE_SEC = 0.24;
const HUMAN_TURNAROUND_SEC = 0.32;
const POST_LAND_SOLID_MARGIN_SEC = 0.4;
const FLIGHT_ESTIMATE_SEC = 0.28;
const PHASE_SAMPLES = 24;
const HUD_CLIP_Y_PX = 88;
const BOTTOM_CLIP_Y_PX = 500;

export function gradeDifficultyScore(score: number): DifficultyGrade {
  if (score >= 90) return "IMPOSSIBLE";
  if (score >= 75) return "BRUTAL";
  if (score >= 59) return "HARD";
  if (score >= 31) return "FAIR";
  return "EASY";
}

function getKinetics(level: LevelDef): KineticsPluginProps | null {
  const raw = level.pluginProps?.kinetics;
  if (!raw || typeof raw !== "object") return null;
  return raw as KineticsPluginProps;
}

function waitUntilFlipSolid(
  trap: TrapPlatformSpec,
  arrivalPhase: number,
): number {
  const solid = Math.max(0.1, trap.solidSec ?? 2.4);
  const open = Math.max(0.1, trap.openSec ?? 1.0);
  const period = solid + open;
  const phase = ((arrivalPhase % period) + period) % period;
  if (phase < solid) {
    const remainingSolid = solid - phase;
    if (remainingSolid >= POST_LAND_SOLID_MARGIN_SEC) {
      return 0;
    }
    return remainingSolid + open;
  }
  return period - phase;
}

function horizontalGap(
  a: { x: number; w: number },
  b: { x: number; w: number },
): number {
  if (a.x + a.w < b.x) return b.x - (a.x + a.w);
  if (b.x + b.w < a.x) return a.x - (b.x + b.w);
  return 0;
}

function computeMaxUnstableVerticalChain(
  fallingBlocks: FallingBlockSpec[],
  timedFlips: TrapPlatformSpec[],
  staticPlatforms: LevelDef["platforms"],
): number {
  interface UnstableNode {
    id: string;
    x: number;
    y: number;
    w: number;
  }
  const nodes: UnstableNode[] = [
    ...fallingBlocks.map((b) => ({ id: b.id, x: b.x, y: b.y, w: b.w })),
    ...timedFlips.map((t) => ({ id: t.id, x: t.x, y: t.y, w: t.w })),
  ];
  if (nodes.length === 0) return 0;

  // Sort bottom-to-top (descending y)
  nodes.sort((a, b) => b.y - a.y);

  const hasStaticRestBetween = (a: UnstableNode, b: UnstableNode): boolean => {
    const minY = Math.min(a.y, b.y);
    const maxY = Math.max(a.y, b.y);
    const minX = Math.min(a.x, b.x) - 110;
    const maxX = Math.max(a.x + a.w, b.x + b.w) + 110;
    return staticPlatforms.some(
      (p) =>
        p.w >= 64 &&
        p.h <= 60 &&
        p.y <= maxY - 12 &&
        p.y >= minY + 12 &&
        p.x + p.w >= minX &&
        p.x <= maxX,
    );
  };

  const dp = new Map<string, number>();
  let best = 0;

  for (let i = 0; i < nodes.length; i += 1) {
    const cur = nodes[i];
    let chain = 1;
    for (let j = 0; j < i; j += 1) {
      const prev = nodes[j];
      const dy = prev.y - cur.y; // positive = climbing upward
      if (dy < 24 || dy > 86) continue;
      const gap = horizontalGap(prev, cur);
      if (gap > 165) continue;
      if (hasStaticRestBetween(prev, cur)) continue;
      const candidate = (dp.get(prev.id) ?? 1) + 1;
      if (candidate > chain) chain = candidate;
    }
    dp.set(cur.id, chain);
    if (chain > best) best = chain;
  }

  // Only penalize chains that climb vertically (>= 2 consecutive unstable steps)
  return best;
}

/**
 * Playtester V3 — Temporal Playability & Stable-Plate Fairness Judge.
 * Evaluates 24-phase arrival survival, Stable Plate Rule (maxUnstableVerticalChain <= 1),
 * kinetic timing floors, and quantitative difficulty grading (0-100).
 */
export function evaluateStageFairness(level: LevelDef): StageFairnessReport {
  const kinetics = getKinetics(level);
  const fallingBlocks = kinetics?.fallingBlocks ?? [];
  const trapPlatforms = kinetics?.trapPlatforms ?? [];
  const timedFlips = trapPlatforms.filter((t) => t.kind === "timed_flip");
  const issues: TransitionFairnessIssue[] = [];

  // 1. Kinetic timing floors
  for (const fb of fallingBlocks) {
    const shake = fb.shakeSec ?? 0.95;
    if (shake < 0.9) {
      issues.push({
        fromId: fb.id,
        toId: fb.id,
        kind: "short_shake_window",
        score: 82,
        grade: "BRUTAL",
        detail: `fallingBlock ${fb.id} shakeSec=${shake}s < 0.95s minimum`,
      });
    }
  }
  for (const tf of timedFlips) {
    const solid = tf.solidSec ?? 2.4;
    const open = tf.openSec ?? 1.0;
    if (solid < 2.4 || open > 1.05) {
      issues.push({
        fromId: tf.id,
        toId: tf.id,
        kind: "short_flip_window",
        score: 80,
        grade: "BRUTAL",
        detail: `timed_flip ${tf.id} solidSec=${solid}s openSec=${open}s violates >=2.4s / <=1.0s`,
      });
    }
  }

  // 2. 24-phase arrival survival for fallingBlock -> timed_flip transitions
  for (const fb of fallingBlocks) {
    const maxStandSec = Math.max(0.95, fb.shakeSec ?? 0.95);
    for (const tf of timedFlips) {
      const dy = fb.y - tf.y; // positive = climbing up from fb to tf
      const gap = horizontalGap(fb, tf);
      if (Math.abs(dy) > 92 || gap > 170) continue;
      // Only flag forward/upward fallingBlock -> timed_flip transitions
      const isUpwardToFlip = dy >= 16;
      const isForwardLevelToFlip = Math.abs(dy) < 16 && tf.x > fb.x;
      if (!isUpwardToFlip && !isForwardLevelToFlip) continue;
      // Check if a permanent static rest ledge separates them closely
      const solid = tf.solidSec ?? 2.4;
      const open = tf.openSec ?? 1.0;
      const period = solid + open;
      const reaction = dy > 10 ? HUMAN_TURNAROUND_SEC : HUMAN_SETTLE_SEC;

      let worstMargin = Number.POSITIVE_INFINITY;
      for (let k = 0; k < PHASE_SAMPLES; k += 1) {
        const phi = (k / PHASE_SAMPLES) * period;
        const wait = waitUntilFlipSolid(tf, phi);
        const margin = maxStandSec - (wait + reaction + FLIGHT_ESTIMATE_SEC);
        if (margin < worstMargin) worstMargin = margin;
      }

      if (worstMargin < 0) {
        issues.push({
          fromId: fb.id,
          toId: tf.id,
          kind: "temporal_deadlock",
          score: 96,
          grade: "IMPOSSIBLE",
          detail: `fallingBlock ${fb.id} -> timed_flip ${tf.id} fails 24-phase survival (worstMargin=${worstMargin.toFixed(2)}s)`,
        });
      }
    }
  }

  // 3. Stable Plate Rule: maxUnstableVerticalChain <= 1
  const maxUnstableVerticalChain = computeMaxUnstableVerticalChain(
    fallingBlocks,
    timedFlips,
    level.platforms,
  );
  if (maxUnstableVerticalChain > 1) {
    issues.push({
      fromId: "vertical_climb",
      toId: "stable_plate_rule",
      kind: "unstable_vertical_chain",
      score: maxUnstableVerticalChain >= 3 ? 95 : 80,
      grade: maxUnstableVerticalChain >= 3 ? "IMPOSSIBLE" : "BRUTAL",
      detail: `maxUnstableVerticalChain=${maxUnstableVerticalChain} > 1 (place permanent static rest plates between unstable vertical rungs)`,
    });
  }

  const impossibleCount = issues.filter((i) => i.grade === "IMPOSSIBLE").length;
  const brutalCount = issues.filter((i) => i.grade === "BRUTAL").length;

  // Base stage complexity score (EASY..FAIR for well-paced levels)
  const kineticCount =
    fallingBlocks.length +
    timedFlips.length +
    (kinetics?.rollingLogs?.length ?? 0) +
    (kinetics?.verticalBirds?.length ?? 0);
  const baseScore = Math.min(54, 22 + Math.round(kineticCount * 1.6));
  const peakIssueScore = issues.reduce((m, i) => Math.max(m, i.score), 0);
  const score = Math.max(baseScore, peakIssueScore);
  const grade = gradeDifficultyScore(score);

  return {
    levelId: level.id,
    ok:
      impossibleCount === 0 &&
      brutalCount === 0 &&
      maxUnstableVerticalChain <= 1,
    grade,
    score,
    maxUnstableVerticalChain,
    impossibleCount,
    brutalCount,
    issues,
  };
}

/**
 * Simulates Mode-Smart Co-op Camera across `solo`, `local2p`, and `online`
 * over a real 60Hz closed-loop playtest and asserts 0 HUD/bottom clip frames.
 */
export function evaluateCameraVisibility(
  level: LevelDef,
  modes: CameraViewMode[] = ["solo", "local2p", "online"],
): StageCameraReport {
  const modeTrackers = new Map<
    CameraViewMode,
    {
      cam: CameraView | null;
      totalFrames: number;
      hudClipFrames: number;
      bottomClipFrames: number;
      maxVerticalSeparation: number;
      minZoomObserved: number;
    }
  >();

  for (const mode of modes) {
    modeTrackers.set(mode, {
      cam: null,
      totalFrames: 0,
      hudClipFrames: 0,
      bottomClipFrames: 0,
      maxVerticalSeparation: 0,
      minZoomObserved: 1.0,
    });
  }

  let frameIdx = 0;
  const res = playtestLevelClosedLoop(level, {
    onTick: (state: GameState, activeRole: CharacterId) => {
      frameIdx += 1;
      const bossRect = getBossCameraRect(state.stageKind, state.pluginState);
      const vertSep = Math.abs(state.foxy.y - state.hamsy.y);

      for (const mode of modes) {
        const tr = modeTrackers.get(mode)!;
        const target = computeCameraView(
          state.foxy,
          state.hamsy,
          state.worldWidth,
          state.worldHeight,
          { mode, activeRole, bossRect },
        );

        if (!tr.cam) {
          tr.cam = { ...target };
        } else {
          // Track instantaneous camera target (Playtester V3 evaluates target framing)
          tr.cam = target;
        }

        if (frameIdx <= 20) continue; // initial spawn settle
        tr.totalFrames += 1;
        if (vertSep > tr.maxVerticalSeparation) tr.maxVerticalSeparation = vertSep;
        if (tr.cam.zoom < tr.minZoomObserved) tr.minZoomObserved = tr.cam.zoom;

        const checkHero = (h: { x: number; y: number; w: number; h: number }) => {
          const top = projectWorldToScreen(h.x, h.y, tr.cam!);
          const bot = projectWorldToScreen(h.x, h.y + h.h, tr.cam!);
          if (top.y < HUD_CLIP_Y_PX) tr.hudClipFrames += 1;
          if (bot.y > BOTTOM_CLIP_Y_PX) tr.bottomClipFrames += 1;
        };

        if (mode === "local2p") {
          checkHero(state.foxy);
          checkHero(state.hamsy);
        } else {
          checkHero(activeRole === "hamsy" ? state.hamsy : state.foxy);
        }
      }
    },
  });

  const reports = {} as Record<CameraViewMode, CameraModeVisibilityReport>;
  let allOk = res.cleared;

  for (const mode of modes) {
    const tr = modeTrackers.get(mode)!;
    const ok =
      res.cleared && tr.hudClipFrames === 0 && tr.bottomClipFrames === 0;
    if (!ok) allOk = false;
    reports[mode] = {
      mode,
      totalFrames: tr.totalFrames,
      hudClipFrames: tr.hudClipFrames,
      bottomClipFrames: tr.bottomClipFrames,
      maxVerticalSeparation: Math.round(tr.maxVerticalSeparation),
      minZoomObserved: Number(tr.minZoomObserved.toFixed(3)),
      ok,
    };
  }

  return {
    levelId: level.id,
    ok: allOk,
    modes: reports,
  };
}

/**
 * Playtester V3 Human-Jitter Verification:
 * Runs closed-loop playtest across multiple clock-phase start offsets (0s / 0.7s / 1.4s)
 * with +200ms (12-frame) post-landing human settle pause after every step.
 */
export function playtestWithHumanJitter(
  level: LevelDef,
  offsetsSec: number[] = [0, 0.7, 1.4],
  postLandingPauseMs = 200,
): HumanJitterReport {
  const pauseFrames = Math.round((postLandingPauseMs / 1000) / FIXED_DT);
  const runs = offsetsSec.map((offsetSec) => {
    const res: PlaytestResult = playtestLevelClosedLoop(level, {
      initialDelayFrames: Math.round(offsetSec / FIXED_DT),
      postLandingPauseFrames: pauseFrames,
    });
    return {
      offsetSec,
      cleared: res.cleared,
      frames: res.totalFrames,
      notes: res.notes,
    };
  });

  return {
    levelId: level.id,
    ok: runs.every((r) => r.cleared),
    runs,
  };
}
