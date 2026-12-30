import type {
  BanterLine,
  BanterQueueItem,
  BirdRope,
  BrassGate,
  BrassValve,
  CharacterId,
  CheckpointFlag,
  FuelAcornNut,
  GameState,
  GearBridge,
  Hazard,
  LevelDef,
  Platform,
  PlayerInput,
  PressurePlate,
  PuzzleBlockSpec,
  Rect,
  SignHint,
  Sunseed,
} from "../types.js";
import type {
  KinematicEnvelope,
  LevelConstraintSpec,
  NavEdge,
  NavSurface,
} from "../pcg_types.js";

export type Canvas2DLike = Record<string, any>;
export type OffscreenCanvasLike = { width: number; height: number; getContext(id: "2d"): Canvas2DLike | null };
export type OffscreenFactory = (w: number, h: number) => [OffscreenCanvasLike, Canvas2DLike];

export interface MechanicPluginStepContext {
  state: GameState;
  foxyIn: PlayerInput;
  hamsyIn: PlayerInput;
  dt: number;
  emitParticles: (
    x: number,
    y: number,
    count: number,
    color: string,
    spread?: number,
    vyBias?: number,
  ) => void;
  hurtPlayer: (who: CharacterId, reason: string, message?: string) => void;
  enqueueBanter: (item: BanterQueueItem, interrupt?: boolean) => void;
}

export interface RoomChunkResult {
  endX: number;
  exitY: number;
  minY?: number;
  maxY?: number;
}

export interface MechanicPcgContext {
  spec: LevelConstraintSpec;
  index: number;
  x0: number;
  entryY: number;
  attempt: number;
  rng: () => number;
  foxyEnv: KinematicEnvelope;
  hamsyEnv: KinematicEnvelope;
  platforms: Platform[];
  gearBridges: Omit<GearBridge, "extended" | "progress">[];
  brassGates: Omit<BrassGate, "open" | "openProgress">[];
  valves: Omit<BrassValve, "progress" | "activated" | "roleOnly">[];
  plates: Omit<PressurePlate, "pressed">[];
  birdRopes: Omit<BirdRope, "unlocked" | "angle" | "angularVel" | "swingCount">[];
  hazards: Hazard[];
  sunseeds: Omit<Sunseed, "collected">[];
  fuelNuts: Omit<FuelAcornNut, "available" | "regrowTimer">[];
  checkpoints: Omit<CheckpointFlag, "reached">[];
  hints: SignHint[];
  banter: BanterLine[];
  puzzleFlow: PuzzleBlockSpec[];
  addGround: (x: number, w: number, y?: number) => void;
}

export interface PluginMechanismKey {
  id: string;
  x: number;
  y: number;
  role: "foxy" | "hamsy" | "both";
  kind: "polarity_relay" | "magnet_block";
  rangeX: number;
  rangeY: number;
}

/**
 * Modular MechanicPlugin contract.
 * Any Act 2+ tool (Magnet-Collar, Repulsor, Bounce-Sap, etc.) implements this interface
 * in ONE self-contained file and plugs into assets, engine, renderer, validator, solver, and PCG.
 */
export interface MechanicPlugin {
  id: string;
  /** Optional offscreen sprite baking executed once inside AssetManager */
  bakeSprites?: (offscreen: OffscreenFactory) => Record<string, OffscreenCanvasLike>;
  /** Optional 60Hz deterministic simulation step inside engine.ts */
  step?: (ctx: MechanicPluginStepContext) => void;
  /** Optional dynamic solid colliders contributed by this plugin (optionally filtered by character) */
  getSolids?: (state: GameState, who?: CharacterId) => Rect[];
  /** Optional initial/static solid colliders contributed by this plugin from a LevelDef */
  getStaticSolids?: (level: LevelDef, who?: CharacterId) => Rect[];
  /** Optional mechanism keys (e.g. polarity relays, docked magnet blocks) that can control gates/bridges/ropes */
  getMechanismKeys?: (level: LevelDef) => PluginMechanismKey[];
  /** Optional hazard-hit hook; returning true consumes damage and suppresses default checkpoint respawn */
  onPlayerHazardHit?: (state: GameState, who: CharacterId, reason: string) => boolean;
  /** Optional world-space render pass inside renderer.ts */
  render?: (
    ctx: Canvas2DLike,
    state: GameState,
    sprites: Record<string, OffscreenCanvasLike>,
    t: number,
  ) => void;
  /** Optional screen-space HUD render pass inside renderer.ts */
  renderHud?: (
    ctx: Canvas2DLike,
    state: GameState,
    sprites: Record<string, OffscreenCanvasLike>,
    t: number,
  ) => void;
  /** Optional Tier-0 level validation hook inside level_validator.ts */
  validate?: (level: LevelDef) => { errors: string[]; warnings: string[] };
  /** Optional 2P Jump-Arc Solver traversal edge hook inside pcg/solver.ts */
  buildSolverEdges?: (
    level: LevelDef,
    surfaces: NavSurface[],
    foxyEnv: KinematicEnvelope,
    hamsyEnv: KinematicEnvelope,
  ) => NavEdge[];
  /** Optional signal IDs whose gates/bridges/surfaces this plugin may drive (validator + solver keys) */
  getSignalIds?: (level: LevelDef) => string[];
  /** Optional signal IDs automatically active at level start (e.g. sunbeam already hitting a bloom) */
  getInitialSignalIds?: (level: LevelDef) => string[];
  /** Optional PCG block kind handled by this plugin */
  pcgBlockKind?: string;
  /** Optional port-connected PCG room chunk compiler `(x0, entryY) -> { endX, exitY }` */
  compilePcgBlock?: (ctx: MechanicPcgContext) => RoomChunkResult;
}

const pluginRegistry = new Map<string, MechanicPlugin>();

export function registerMechanicPlugin(plugin: MechanicPlugin): void {
  pluginRegistry.set(plugin.id, plugin);
}

export function unregisterMechanicPlugin(id: string): void {
  pluginRegistry.delete(id);
}

export function getMechanicPlugins(): MechanicPlugin[] {
  return [...pluginRegistry.values()];
}

export function getMechanicPluginByBlockKind(
  kind: string,
): MechanicPlugin | undefined {
  for (const plugin of pluginRegistry.values()) {
    if (plugin.pcgBlockKind === kind && plugin.compilePcgBlock) {
      return plugin;
    }
  }
  return undefined;
}
