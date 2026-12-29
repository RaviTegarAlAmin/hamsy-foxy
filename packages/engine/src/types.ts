import type { CharacterId, PlayerInput } from "@hamsy/protocol";
export type { CharacterId, PlayerInput };

export const VIEW_W = 960;
export const VIEW_H = 540;
export const WORLD_W = VIEW_W;
export const WORLD_H = VIEW_H;
export const FIXED_DT = 1 / 60;

// True Fox vs Hamster canonical scale (~42% height ratio!)
export const FOXY_W = 30;
export const FOXY_H = 52;
export const HAMSY_W = 22;
export const HAMSY_H = 22;
export const HAMSY_ROLL_W = 18;
export const HAMSY_ROLL_H = 16;

export const HERO_KINEMATICS = {
  foxy: { w: FOXY_W, h: FOXY_H, speed: 225, jump: 490, airControl: 4.5, dashSpeed: 500, dashDuration: 0.16 },
  hamsy: { w: HAMSY_W, h: HAMSY_H, rollW: HAMSY_ROLL_W, rollH: HAMSY_ROLL_H, speed: 205, jump: 455, airControl: 4.5 },
} as const;

export type StageKind = "standard" | "boss" | "miniboss";

export type FoxyToolId = "dash" | "toss" | "wire" | "decoy" | "magnet";
export type HamsyToolId = "roll" | "wrench" | "jetpack" | "repulsor";

export interface ToolLoadout {
  foxy: FoxyToolId[];
  hamsy: HamsyToolId[];
}

export interface ActiveTools {
  foxy: FoxyToolId[];
  hamsy: HamsyToolId[];
}

export interface BanterQueueItem {
  speaker: "foxy" | "hamsy" | "corvus";
  text: string;
  duration?: number;
  priority?: "normal" | "boss";
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

export function emptyInput(): PlayerInput {
  return {
    left: false,
    right: false,
    jump: false,
    ability1: false,
    ability2: false,
    ability3: false,
  };
}



export interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  alpha: number;
}

export interface FoxyState extends Rect {
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpRising: boolean;
  hearts: number;
  invulnTimer: number;
  animTime: number;
  dashTimer: number;
  dashCooldown: number;
  hasAirDashed: boolean;
  /** Active Bird-Rope pendulum swing state (null when not swinging) */
  swingRopeId: string | null;
  swingRadius: number;
  swingCooldown: number;
  /** Brief visual tether-snap timer after newly tying onto a bird anchor */
  swingCastTimer: number;
  tossCooldown: number;
  decoyCooldown: number;
  checkpointX: number;
  checkpointY: number;
  afterimages: Afterimage[];
}

export interface HamsyState extends Rect {
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpRising: boolean;
  hearts: number;
  invulnTimer: number;
  animTime: number;
  rolling: boolean;
  rollAngle: number;
  wrenching: boolean;
  inWheelId: string | null;
  onFoxyHead: boolean;
  jetpackUnlocked: boolean;
  jetpackActive: boolean;
  jetpackFuel: number;
  acornChargesHeld: number;
  checkpointX: number;
  checkpointY: number;
}

export interface Platform extends Rect {
  kind: "mossy" | "stone" | "timber" | "tunnel_roof";
}

export interface GearBridge extends Rect {
  id: string;
  controlledBy: string[];
  defaultExtended: boolean;
  extended: boolean;
  progress: number;
}

export interface BrassGate extends Rect {
  id: string;
  controlledBy: string[];
  requireAll?: boolean;
  open: boolean;
  openProgress: number;
}

export interface BrassValve {
  id: string;
  x: number;
  y: number;
  kind: "valve" | "lever";
  label?: string;
  roleOnly: "hamsy";
  progress: number;
  activated: boolean;
}

export interface PressurePlate extends Rect {
  id: string;
  weightRule?: "any" | "foxy" | "hamsy";
  pressed: boolean;
}

/**
 * Dangling Rope tied directly to a small woodland bird (NO ring!).
 * Fixed ropeLength never stretches; supports real pendulum momentum & multi-swing pumping.
 */
export interface BirdRope {
  id: string;
  /** Small bird anchor point overhead */
  x: number;
  y: number;
  /** Fixed rope length in pixels (never grows/stretches!) */
  ropeLength: number;
  unlockedBy?: string[];
  unlocked: boolean;
  /** Current pendulum angle in radians (0 = straight down, + = right, - = left) */
  angle: number;
  /** Current angular velocity in rad/s */
  angularVel: number;
  /** Counts completed swing reversals while held (for momentum feel/telemetry) */
  swingCount: number;
}

export interface Hazard extends Rect {
  id: string;
  kind: "thorns" | "gears";
}

export interface CrowSentry {
  id: string;
  x: number;
  y: number;
  minX: number;
  maxX: number;
  speed: number;
  dir: 1 | -1;
  visionRange: number;
  /** Vertical downward sweep depth of the searchlight cone (default 130px) */
  visionHeight?: number;
  distractedTimer: number;
  /** Post-stun wake-up telegraph timer (paused + non-lethal while > 0) */
  wakeBlinkTimer?: number;
}

export interface Sunseed {
  id: string;
  x: number;
  y: number;
  collected: boolean;
}

export interface FuelAcornNut {
  id: string;
  x: number;
  y: number;
  available: boolean;
  regrowTimer: number;
}

export interface CheckpointFlag {
  id: string;
  x: number;
  y: number;
  reached: boolean;
}

export interface ClockworkDecoy {
  x: number;
  y: number;
  timer: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface SignHint {
  x: number;
  y: number;
  text: string;
}

export interface BanterLine {
  id: string;
  speaker: "foxy" | "hamsy" | "corvus";
  text: string;
  triggerX: number;
  duration?: number;
}

export interface ExitGate extends Rect {
  foxyReady: boolean;
  hamsyReady: boolean;
}

export interface PuzzleBlockSpec {
  id: string;
  name: string;
  zoneX: [number, number];
  foxyExclusiveRole: string;
  hamsyExclusiveRole: string;
  exactSolution: string;
  softlockGuard: string;
}

export interface LevelDef {
  id: string;
  title: string;
  themeId?: string;
  stageKind?: StageKind;
  worldWidth: number;
  worldHeight: number;
  jetpackUnlocked: boolean;
  /** Optional per-level tool loadout override; omitted -> resolved defaults by theme/plugin */
  tools?: { foxy: FoxyToolId[]; hamsy: HamsyToolId[] };
  puzzleFlow: PuzzleBlockSpec[];
  spawnFoxy: { x: number; y: number };
  spawnHamsy: { x: number; y: number };
  platforms: Platform[];
  gearBridges: Omit<GearBridge, "extended" | "progress">[];
  brassGates: Omit<BrassGate, "open" | "openProgress">[];
  valves: Omit<BrassValve, "progress" | "activated" | "roleOnly">[];
  plates: Omit<PressurePlate, "pressed">[];
  birdRopes: Omit<BirdRope, "unlocked" | "angle" | "angularVel" | "swingCount">[];
  hazards: Hazard[];
  sentries: Omit<CrowSentry, "dir" | "distractedTimer" | "wakeBlinkTimer">[];
  sunseeds: Omit<Sunseed, "collected">[];
  fuelNuts: Omit<FuelAcornNut, "available" | "regrowTimer">[];
  checkpoints: Omit<CheckpointFlag, "reached">[];
  exitGate: Omit<ExitGate, "foxyReady" | "hamsyReady">;
  hints: SignHint[];
  banter: BanterLine[];
  pluginProps?: Record<string, unknown>;
}

export interface GameState {
  levelIndex: number;
  levelId: string;
  levelTitle: string;
  themeId?: string;
  stageKind?: StageKind;
  worldWidth: number;
  worldHeight: number;
  activeTools: { foxy: FoxyToolId[]; hamsy: HamsyToolId[] };
  camera: CameraState;
  elapsedSec: number;
  totalSunseeds: number;
  foxy: FoxyState;
  hamsy: HamsyState;
  platforms: Platform[];
  gearBridges: GearBridge[];
  brassGates: BrassGate[];
  valves: BrassValve[];
  plates: PressurePlate[];
  birdRopes: BirdRope[];
  hazards: Hazard[];
  sentries: CrowSentry[];
  sunseeds: Sunseed[];
  fuelNuts: FuelAcornNut[];
  checkpoints: CheckpointFlag[];
  decoy: ClockworkDecoy | null;
  exitGate: ExitGate;
  hints: SignHint[];
  banter: BanterLine[];
  particles: Particle[];
  triggeredBanter: Record<string, boolean>;
  activeBanter: {
    speaker: "foxy" | "hamsy" | "corvus";
    text: string;
    timer: number;
    priority?: "normal" | "boss";
  } | null;
  banterQueue: BanterQueueItem[];
  hitstopTimer: number;
  roomCompleteTimer: number;
  actComplete: boolean;
  isCustomLevel?: boolean;
  pluginState?: Record<string, unknown>;
}
