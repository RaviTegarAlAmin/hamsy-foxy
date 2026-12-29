import "../boss/plugin.js";
import {
  getAllStageModules,
  getStageIndex,
  resolveStageLevel,
} from "../content/registry.js";
import { getMechanicPlugins } from "../props/plugin.js";
import {
  type CharacterId,
  FOXY_H,
  FOXY_W,
  type FoxyToolId,
  type GameState,
  HAMSY_H,
  HAMSY_W,
  type HamsyToolId,
  type LevelDef,
  type Rect,
} from "../types.js";
import { computeCameraTarget, getBossCameraRect } from "./camera.js";
import { emitParticles, enqueueBanter, setPropBanter } from "./effects.js";

export { computeCameraTarget, emitParticles, enqueueBanter };

/**
 * Resolves the level-specific tool loadout: explicit `level.tools` wins;
 * otherwise Gearworks / polarity stages equip the Magnet Collar + Repulsor,
 * while Act 1 stages keep the classic Decoy loadout.
 */
export function resolveActiveTools(def: LevelDef): {
  foxy: FoxyToolId[];
  hamsy: HamsyToolId[];
} {
  const hasPolarity = Boolean(
    def.pluginProps &&
      typeof def.pluginProps === "object" &&
      def.pluginProps.polarity,
  );
  const isGearworks =
    def.themeId === "gearworks" ||
    def.themeId === "act2_gearworks" ||
    hasPolarity;

  const defaultFoxy: FoxyToolId[] = isGearworks
    ? ["dash", "toss", "wire", "magnet"]
    : ["dash", "toss", "wire", "decoy"];
  if (
    isGearworks &&
    (def.sentries.length > 0 || def.stageKind === "boss")
  ) {
    defaultFoxy.push("decoy");
  }

  const defaultHamsy: HamsyToolId[] = ["roll", "wrench"];
  if (isGearworks) defaultHamsy.push("repulsor");
  if (def.jetpackUnlocked) defaultHamsy.push("jetpack");

  return {
    foxy: def.tools?.foxy ? [...def.tools.foxy] : defaultFoxy,
    hamsy: def.tools?.hamsy ? [...def.tools.hamsy] : defaultHamsy,
  };
}

/** Instantiates a fresh simulation state from a compiled LevelDef. */
export function createLevelStateFromDef(
  def: LevelDef,
  levelIndex = -1,
  carrySunseeds = 0,
): GameState {
  const foxyRect: Rect = {
    x: def.spawnFoxy.x,
    y: def.spawnFoxy.y,
    w: FOXY_W,
    h: FOXY_H,
  };
  const hamsyRect: Rect = {
    x: def.spawnHamsy.x,
    y: def.spawnHamsy.y,
    w: HAMSY_W,
    h: HAMSY_H,
  };
  const initialPluginState = def.pluginProps
    ? structuredClone(def.pluginProps)
    : undefined;

  return {
    levelIndex,
    levelId: def.id,
    levelTitle: def.title,
    themeId: def.themeId,
    stageKind: def.stageKind,
    worldWidth: def.worldWidth,
    worldHeight: def.worldHeight,
    activeTools: resolveActiveTools(def),
    camera: computeCameraTarget(
      foxyRect,
      hamsyRect,
      def.worldWidth,
      def.worldHeight,
      getBossCameraRect(def.stageKind, initialPluginState),
    ),
    elapsedSec: 0,
    totalSunseeds: carrySunseeds,
    foxy: {
      ...foxyRect,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      jumpRising: false,
      hearts: 3,
      invulnTimer: 0,
      animTime: 0,
      dashTimer: 0,
      dashCooldown: 0,
      hasAirDashed: false,
      swingRopeId: null,
      swingRadius: 0,
      swingCooldown: 0,
      swingCastTimer: 0,
      tossCooldown: 0,
      decoyCooldown: 0,
      checkpointX: def.spawnFoxy.x,
      checkpointY: def.spawnFoxy.y,
      afterimages: [],
    },
    hamsy: {
      ...hamsyRect,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      jumpRising: false,
      hearts: 3,
      invulnTimer: 0,
      animTime: 0,
      rolling: false,
      rollAngle: 0,
      wrenching: false,
      inWheelId: null,
      onFoxyHead: false,
      jetpackUnlocked: def.jetpackUnlocked,
      jetpackActive: false,
      jetpackFuel: 0,
      acornChargesHeld: 0,
      checkpointX: def.spawnHamsy.x,
      checkpointY: def.spawnHamsy.y,
    },
    platforms: def.platforms.map((p) => ({ ...p })),
    gearBridges: def.gearBridges.map((b) => ({
      ...b,
      extended: b.defaultExtended,
      progress: b.defaultExtended ? 1 : 0,
    })),
    brassGates: def.brassGates.map((g) => ({
      ...g,
      open: false,
      openProgress: 0,
    })),
    valves: def.valves.map((v) => ({
      ...v,
      roleOnly: "hamsy",
      progress: 0,
      activated: false,
    })),
    plates: def.plates.map((p) => ({
      ...p,
      pressed: false,
    })),
    birdRopes: def.birdRopes.map((r) => ({
      ...r,
      unlocked: !r.unlockedBy || r.unlockedBy.length === 0,
      angle: 0,
      angularVel: 0,
      swingCount: 0,
    })),
    hazards: def.hazards.map((h) => ({ ...h })),
    sentries: def.sentries.map((s) => ({
      ...s,
      dir: 1,
      distractedTimer: 0,
      wakeBlinkTimer: 0,
    })),
    sunseeds: def.sunseeds.map((s) => ({ ...s, collected: false })),
    fuelNuts: def.fuelNuts.map((n) => ({
      ...n,
      available: true,
      regrowTimer: 0,
    })),
    checkpoints: def.checkpoints.map((c) => ({ ...c, reached: false })),
    decoy: null,
    exitGate: { ...def.exitGate, foxyReady: false, hamsyReady: false },
    hints: def.hints.map((h) => ({ ...h })),
    banter: def.banter.map((b) => ({ ...b })),
    particles: [],
    triggeredBanter: {},
    activeBanter: null,
    banterQueue: [],
    hitstopTimer: 0,
    roomCompleteTimer: 0,
    actComplete: false,
    isCustomLevel: levelIndex < 0,
    pluginState: initialPluginState,
  };
}

/** Instantiates a registered stage by numeric index (clamped to valid range). */
export function createLevelState(
  levelIndex = 0,
  carrySunseeds = 0,
): GameState {
  const allStages = getAllStageModules();
  const idx = Math.max(0, Math.min(levelIndex, allStages.length - 1));
  return createLevelStateFromDef(resolveStageLevel(idx), idx, carrySunseeds);
}

/** Instantiates a registered stage by its string stage ID. */
export function createLevelStateByStageId(
  stageId: string,
  carrySunseeds = 0,
): GameState {
  const idx = getStageIndex(stageId);
  return createLevelStateFromDef(resolveStageLevel(stageId), idx, carrySunseeds);
}

/** Resets a player's position, velocity, and transient movement flags to their checkpoint. */
export function snapPlayerToCheckpoint(state: GameState, who: CharacterId): void {
  const p = who === "foxy" ? state.foxy : state.hamsy;
  p.x = p.checkpointX;
  p.y = p.checkpointY;
  p.vx = 0;
  p.vy = 0;
  p.jumpBufferTimer = 0;
  p.jumpRising = false;
  if (who === "hamsy") {
    state.hamsy.jetpackActive = false;
  } else {
    state.foxy.dashTimer = 0;
    state.foxy.swingRopeId = null;
    state.foxy.swingRadius = 0;
  }
}

/** Applies hazard damage (respecting invulnerability) and respawns the player at their checkpoint. */
export function respawnAtCheckpoint(
  state: GameState,
  who: CharacterId,
  message = "Ouch!",
): void {
  const p = who === "foxy" ? state.foxy : state.hamsy;
  if (p.invulnTimer > 0) return;
  p.hearts = Math.max(1, p.hearts - 1);
  p.invulnTimer = 1.3;
  snapPlayerToCheckpoint(state, who);
  setPropBanter(state, who, message, 2.2);
  emitParticles(state, p.x + p.w / 2, p.y + p.h / 2, 10, "#ff6624");
}

/** Dispatches a hazard hit to registered plugins first, falling back to checkpoint respawn. */
export function handlePlayerHazardHit(
  state: GameState,
  who: CharacterId,
  reason: string,
  fallbackMessage: string,
): void {
  for (const plugin of getMechanicPlugins()) {
    if (plugin.onPlayerHazardHit?.(state, who, reason)) {
      return;
    }
  }
  respawnAtCheckpoint(state, who, fallbackMessage);
}
