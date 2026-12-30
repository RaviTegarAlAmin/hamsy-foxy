import type { BanterQueueItem, Rect } from "../types.js";

export const BOSS_PLUGIN_ID = "boss_engine";

export type BossBehaviorState =
  | "intro"
  | "telegraph"
  | "attack"
  | "stagger_fall"
  | "vulnerable"
  | "recovering"
  | "phase_transition"
  | "defeated";

export type BossSpriteVariant =
  | "aristocrat"
  | "cracked_porcelain"
  | "brass_skeleton"
  | "foundry_tread_crusher"
  | "foundry_ceiling_crawler"
  | "foundry_twin_pincer";

export type BossMovementMode =
  | "hover"
  | "ground_tread"
  | "ceiling_rail"
  | "twin_pincer";

export type BossAttackKind =
  | "radial_volley"
  | "searchlight_dive"
  | "saw_gear_wave"
  | "dual_shockwave"
  | "drone_summon";

export type BossExposeMode =
  | "decoy_anvil"
  | "bird_counterweight"
  | "condenser_grounding";

export type BossStrikeMode =
  | "steam_overload_wheel"
  | "jetpack_bell_lever"
  | "condenser_clamp";

export interface BossAttackSpec {
  id: string;
  kind: BossAttackKind;
  telegraphSec: number;
  activeSec: number;
  cooldownSec: number;
  speedScale?: number;
}

export interface BossPhaseBlueprint {
  phase: number;
  title: string;
  hudName: string;
  hudGlitch?: boolean;
  spriteVariant: BossSpriteVariant;
  movementMode?: BossMovementMode;
  ceilingRailY?: number;
  exposeMode: BossExposeMode;
  strikeMode: BossStrikeMode;
  staggerDurationSec: number;
  attacks: BossAttackSpec[];
  dropHeartAcorn?: boolean;
  wakesBirdRopes?: string[];
  onEnterBanter?: BanterQueueItem[];
  onExposeBanter?: BanterQueueItem[];
  onHitBanter?: BanterQueueItem[];
}

export interface BossBlueprint {
  id: string;
  displayName: string;
  maxHp: number;
  hitboxSize: { w: number; h: number };
  hoverY: number;
  hoverBobAmp?: number;
  hoverBobFreq?: number;
  springStiffness?: number;
  springDamping?: number;
  diveLockSec?: number;
  diveSpeed?: number;
  maxTiltRad?: number;
  introBanter: BanterQueueItem[];
  defeatBanter: BanterQueueItem[];
  phases: BossPhaseBlueprint[];
}

export type BossContraptionSpec =
  | {
      id: string;
      kind: "anvil_pad";
      x: number;
      y: number;
      w: number;
      h: number;
    }
  | {
      id: string;
      kind: "counterweight_latch";
      x: number;
      y: number;
      w: number;
      h: number;
      ropeIds?: string[];
    }
  | {
      id: string;
      kind: "condenser_pad";
      x: number;
      y: number;
      w: number;
      h: number;
      plateId: string;
    }
  | {
      id: string;
      kind: "strike_trigger";
      x: number;
      y: number;
      w: number;
      h: number;
      strikeMode: BossStrikeMode;
      valveId: string;
    }
  | {
      id: string;
      kind: "gramophone";
      x: number;
      y: number;
    };

export interface BossStagePropConfig {
  bossId: string;
  arenaBounds: Rect;
  spawnPos: { x: number; y: number };
  difficulty?: "normal" | "hard";
  exitSealGateId?: string;
  bonusSunseeds?: number;
  contraptions: BossContraptionSpec[];
}

export interface BossProjectile {
  id: string;
  kind: "feather" | "saw_gear" | "shockwave";
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
}

export interface BossDrone {
  id: string;
  x: number;
  y: number;
  vx: number;
  targetX: number;
  life: number;
  distractedTimer: number;
}

export interface BossHeartAcorn {
  id: string;
  x: number;
  y: number;
  collected: boolean;
}

/**
 * 100% JSON-serializable runtime state stored inside `state.pluginState.boss`
 * for 15Hz SnapshotDelta synchronization across Host & Guest.
 */
export interface BossRuntimeState extends BossStagePropConfig {
  bossId: string;
  hp: number;
  maxHp: number;
  phase: number;
  behavior: BossBehaviorState;
  behaviorTimer: number;
  attackIndex: number;
  activeAttackKind: BossAttackKind | null;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  targetX: number;
  targetY: number;
  staggerTimer: number;
  maxStaggerTimer: number;
  hudName: string;
  hudGlitchTimer: number;
  spriteVariant: BossSpriteVariant;
  resonanceShieldActive: boolean;
  projectiles: BossProjectile[];
  drones: BossDrone[];
  heartAcorns: BossHeartAcorn[];
  winded: { foxy: number; hamsy: number };
  windedAnchors?: {
    foxy?: { x: number; y: number; vy?: number; grounded?: boolean };
    hamsy?: { x: number; y: number; vy?: number; grounded?: boolean };
  };
  tiltRad: number;
  hoverPhase: number;
  staggerStartX: number;
  staggerStartY: number;
  staggerTargetX: number;
  staggerTargetY: number;
  staggerFallTimer: number;
  staggerFallDuration: number;
  diveLocked: boolean;
  hitFlashTimer: number;
  armorBurstTimer: number;
  hitCount: number;
  gramophoneActive: boolean;
  gramophoneTimer: number;
  sealOpenProgress: number;
  bonusAwarded: boolean;
  triggeredFlags: Record<string, boolean>;
  seq: number;
}

export interface BossVerifierReport {
  levelId: string;
  bossId: string;
  ok: boolean;
  errors: string[];
  maxBossFrameDelta?: number;
  maxPlayerFrameDelta?: number;
  solidOverlapCount?: number;
  offscreenFrames?: number;
  minPlayerHearts?: number;
  phaseReports: Array<{
    phase: number;
    foxySoloDamage: number;
    hamsySoloExpose: boolean;
    passed: boolean;
  }>;
}
