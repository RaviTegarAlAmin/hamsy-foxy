export const POLARITY_GEARWORKS_PLUGIN_ID = "polarity_gearworks";

export interface ConveyorBeltSpec {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  dir: 1 | -1;
  reversedBy?: string[];
}

export interface CogPlatformSpec {
  id: string;
  cx: number;
  cy: number;
  orbitR: number;
  w: number;
  h: number;
  speedRad: number;
  phaseRad: number;
  count?: number;
}

export interface SteamPistonSpec {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  jetHeight: number;
  activeSec: number;
  restSec: number;
  phaseSec: number;
  mode?: "lift" | "hazard";
  boostVy?: number;
}

export interface MagnetBlockSpec {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  axis: "x" | "y";
  speed?: number;
  activatesId?: string;
}

export interface MagnetRailSpec {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PolarityRelaySpec {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  polarity: "plus" | "minus";
  targetId: string;
  holdSec?: number;
  /** When true, once triggered the relay stays permanently latched */
  latch?: boolean;
  kind?: "pinwheel" | "conduit_relay";
}

export interface PolarityGearworksProps {
  conveyors?: ConveyorBeltSpec[];
  cogPlatforms?: CogPlatformSpec[];
  steamPistons?: SteamPistonSpec[];
  magnetBlocks?: MagnetBlockSpec[];
  magnetRails?: MagnetRailSpec[];
  polarityRelays?: PolarityRelaySpec[];
}

export interface CogPlatformRuntime {
  id: string;
  specId: string;
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
  dx: number;
  dy: number;
}

export interface SteamPistonRuntime {
  id: string;
  phase: "rest" | "telegraph" | "active";
  timer: number;
}

export interface MagnetBlockRuntime {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  startX: number;
  startY: number;
  axis: "x" | "y";
  speed: number;
  activatesId?: string;
  atTarget: boolean;
}

export interface PolarityRelayRuntime {
  id: string;
  active: boolean;
  timer: number;
}

export interface PolarityRuntimeState {
  conveyors?: ConveyorBeltSpec[];
  cogPlatforms?: CogPlatformSpec[];
  steamPistons?: SteamPistonSpec[];
  magnetRails?: MagnetRailSpec[];
  polarityRelays?: PolarityRelaySpec[];
  foxyMagnetActive: boolean;
  hamsyRepulsorTimer: number;
  hamsyRepulsorCooldown: number;
  conveyorDirs: Record<string, 1 | -1>;
  cogPositions: CogPlatformRuntime[];
  pistonStates: SteamPistonRuntime[];
  magnetBlocks: MagnetBlockRuntime[];
  relays: PolarityRelayRuntime[];
  activeTargetIds: string[];
}
