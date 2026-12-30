import type { LevelDef, Rect } from "./types.js";

/**
 * Shared contracts for Hamsy & Foxy's Constraint-Based PCG + 2P Jump-Arc Solver Bot pipeline.
 * Designed for Tier 0 ($0 LLM tokens) deterministic generation and reachability verification.
 */

export type CoopRole = "foxy" | "hamsy";

export interface KinematicEnvelope {
  role: CoopRole;
  width: number;
  height: number;
  rollHeight?: number;
  runSpeed: number;
  rollSpeed?: number;
  jumpVy: number;
  gravity: number;
  /** Exact 60Hz discrete max jump height (px) */
  maxJumpHeight: number;
  /** 82% comfortable player safety envelope for vertical climb (px) */
  safeJumpHeight: number;
  /** Exact 60Hz discrete flat horizontal jump distance (px) */
  maxJumpDistance: number;
  /** 82% comfortable horizontal jump distance (px) */
  safeJumpDistance: number;
  /** Max jump + Shadow Dash reach (Foxy only) */
  maxDashDistance?: number;
  safeDashDistance?: number;
  /** Max single Fuel Acorn Nut-Jetpack vertical climb (Hamsy only) */
  maxJetpackHeight?: number;
  safeJetpackHeight?: number;
  /** Max Fox Toss vertical reach launching Hamsy (px) */
  foxTossHeight?: number;
  safeFoxTossHeight?: number;
}

export interface ClearanceViolation {
  surfaceId: string;
  x: number;
  y: number;
  availableHeadroom: number;
  requiredHeadroom: number;
  reason: string;
}

export interface RhythmViolation {
  blockIndex: number;
  reason: string;
}

export interface DependencyNode {
  id: string;
  kind: "start" | "key_valve" | "key_plate" | "key_fuel_nut" | "key_plugin" | "lock_bridge" | "lock_gate" | "lock_bird" | "goal";
  roleRequired: CoopRole | "both";
  requires: string[];
  unlocks?: string[];
  zoneX: [number, number];
}

export interface LockAndKeyReport {
  valid: boolean;
  nodes: DependencyNode[];
  errors: string[];
}

export type TraversalEdgeKind =
  | "walk"
  | "fall"
  | "jump"
  | "roll_tunnel"
  | "shadow_dash"
  | "fox_toss"
  | "bird_rope"
  | "acorn_jetpack"
  | "magnet_glide"
  | "steam_lift"
  | "rotate_prism"
  | "activate_sap_nozzle"
  | "sap_bounce";

export interface NavSurface {
  id: string;
  x: number;
  y: number;
  w: number;
  /** Walkable top Y coordinate */
  topY: number;
  sourceKind: "platform" | "bridge";
  /** If this surface only exists once a bridge is extended */
  requiresControlId?: string;
  /** Interactables located directly on this surface */
  valveIds: string[];
  plateIds: string[];
  fuelNutIds: string[];
  /** Optional plugin mechanism keys (polarity relays / magnet blocks) reachable from this surface */
  pluginKeyIds?: string[];
  hasExitGate: boolean;
}

export interface NavEdge {
  fromId: string;
  toId: string;
  role: CoopRole;
  kind: TraversalEdgeKind;
  /** Optional mechanism/bird/nut ID required to traverse this edge */
  requiresMechanismId?: string;
  /** Requires Hamsy to currently hold a Fuel Acorn Nut charge */
  requiresFuelNut?: boolean;
  /** Requires Foxy standing on the same surface to Fox-Toss Hamsy */
  requiresPartnerOnSurface?: boolean;
  /** Approximate traversal cost for A-star / Dijkstra ranking */
  cost: number;
  /** Optional prop id passed to Playtester V3 (e.g. prism/nozzle/sapPad id) */
  detail?: string;
  /** For switch edges (rotate_prism / activate_sap_nozzle): signal key unlocked by this action */
  unlocksSignalId?: string;
}

export interface SolverStepTrace {
  role: CoopRole | "both";
  action: string;
  fromSurface: string;
  toSurface: string;
  detail?: string;
  /** Optional signal key unlocked by a plugin switch action */
  signalId?: string;
}

export interface SolverReport {
  levelId: string;
  solvable: boolean;
  surfacesCount: number;
  edgesCount: number;
  exploredStates: number;
  path: SolverStepTrace[];
  clearanceViolations: ClearanceViolation[];
  dependencyReport: LockAndKeyReport;
  antiBypassChecks: Array<{
    name: string;
    passed: boolean;
    detail: string;
  }>;
  errors: string[];
}

export type PuzzleBlockKind =
  | "wheel_bridge"
  | "dash_plate_bridge"
  | "fox_toss_vent"
  | "bird_rope_chasm"
  | "acorn_jetpack_vault"
  | "vertical_clocktower_shaft"
  | "vertical_descent_shaft"
  | (string & {});

export interface LevelConstraintSpec {
  id: string;
  title: string;
  seed: number;
  /** Ordered puzzle grammar blocks (rhythm engine inserts recovery pads automatically) */
  blocks: PuzzleBlockKind[];
  /** Safety margin cap on jump envelope (default 0.82 = 82%) */
  safetyMargin?: number;
  /** Max generate-and-test mutation retries before aborting */
  maxRetries?: number;
}

export interface PcgGenerationResult {
  level: LevelDef;
  attempts: number;
  seedUsed: number;
  rhythmViolations: RhythmViolation[];
  solverReport: SolverReport;
}

export interface TrajectoryPoint {
  x: number;
  y: number;
  frame: number;
}

export interface TrajectoryResult {
  reached: boolean;
  blockedBy?: Rect | "hazard" | "out_of_bounds";
  points: TrajectoryPoint[];
  peakY: number;
}
