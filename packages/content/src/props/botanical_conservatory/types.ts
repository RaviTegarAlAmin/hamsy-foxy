export const BOTANICAL_CONSERVATORY_PLUGIN_ID = "botanical";

export type CardinalDir = "right" | "left" | "down" | "up";

export interface SunEmitterSpec {
  id: string;
  x: number;
  y: number;
  dir: CardinalDir;
  maxRange?: number;
}

export interface SunPrismSpec {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  dir: CardinalDir;
  allowedDirs?: CardinalDir[];
  role?: "foxy" | "both";
}

export interface SolarBloomSpec {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  targetId: string;
  latch?: boolean;
}

export interface SapNozzleSpec {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  targetId: string;
  latch?: boolean;
}

export interface SapPadSpec {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  bounceVy: number;
  boostVx?: number;
  controlledBy?: string[];
  defaultActive?: boolean;
}

export interface BotanicalConservatoryProps {
  sunEmitters?: SunEmitterSpec[];
  sunPrisms?: SunPrismSpec[];
  solarBlooms?: SolarBloomSpec[];
  sapNozzles?: SapNozzleSpec[];
  sapPads?: SapPadSpec[];
}

export interface BeamSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface SolarBloomRuntime {
  id: string;
  targetId: string;
  lit: boolean;
  latched: boolean;
}

export interface SapNozzleRuntime {
  id: string;
  targetId: string;
  activated: boolean;
}

export interface BotanicalRuntimeState {
  sunEmitters: SunEmitterSpec[];
  sunPrisms: SunPrismSpec[];
  solarBlooms: SolarBloomSpec[];
  sapNozzles: SapNozzleSpec[];
  sapPads: SapPadSpec[];
  prismDirs: Record<string, CardinalDir>;
  beams: BeamSegment[];
  blooms: SolarBloomRuntime[];
  nozzles: SapNozzleRuntime[];
  signals: Record<string, boolean>;
  foxyAbility2Held: boolean;
  hamsyAbility2Held: boolean;
  prismCooldown: number;
  sapCooldowns: { foxy: number; hamsy: number };
}
