import { FUEL_NUT_CONFIG } from "./props/fuel_nut.js";
import { getMechanicPlugins } from "./props/plugin.js";
import {
  FIXED_DT,
  FOXY_H,
  FOXY_W,
  HAMSY_H,
  HAMSY_ROLL_H,
  HAMSY_W,
  type CharacterId,
  type GameState,
  type LevelDef,
  type Platform,
  type Rect,
} from "./types.js";
import type {
  ClearanceViolation,
  DependencyNode,
  KinematicEnvelope,
  LockAndKeyReport,
  PuzzleBlockKind,
  RhythmViolation,
  TrajectoryPoint,
  TrajectoryResult,
} from "./pcg_types.js";

/** 82% comfortable jump envelope so players never need frame-perfect inputs. */
export const DEFAULT_SAFETY_MARGIN = 0.82;

/** Exact 60Hz engine physics constants matching `game/src/engine.ts`. */
export const ENGINE_PHYSICS = {
  fixedDt: FIXED_DT,
  gravity: 960,
  maxFall: 560,
  foxyRunSpeed: 218,
  foxyJumpVy: -410,
  foxyGroundAccel: 16,
  foxyAirControl: 4.5,
  shadowDashSpeed: 355,
  shadowDashDurationSec: 0.14,
  hamsyRunSpeed: 184,
  hamsyRollSpeed: 260,
  hamsyJumpVy: -345,
  hamsyGroundAccel: 16,
  hamsyAirControl: 16,
  hamsyRollAccel: 10,
  foxTossVx: 205,
  foxTossVy: -480,
  /** Hamsy launches from `f.y - h.h - 2`, i.e. FOXY_H + 2 px above Foxy's floor. */
  foxTossLaunchOffsetY: FOXY_H + 2,
  minNormalHeadroom: 56,
  minTunnelClearance: HAMSY_ROLL_H + 6,
  maxTunnelClearance: 34,
  minJetpackChuteWidth: 44,
  minJetpackChuteHeight: 140,
  minRecoveryFlatWidth: 120,
} as const;

const HIGH_STRESS_BLOCKS: ReadonlySet<PuzzleBlockKind> = new Set([
  "bird_rope_chasm",
  "acorn_jetpack_vault",
  "dash_plate_bridge",
  "vertical_descent_shaft",
]);

function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function sameRect(a: Rect, b: Rect): boolean {
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
}

/**
 * Deterministic 60Hz ground acceleration integration matching `engine.ts`:
 *   vx += (runSpeed - vx) * Math.min(1, dt * groundAccel);
 *   x += vx * dt;
 * Returns the maximum achievable horizontal takeoff velocity `vx` after traversing `runwayPx`.
 */
export function computeMaxTakeoffVx(
  runSpeed: number,
  groundAccel: number,
  runwayPx: number,
): number {
  if (runwayPx <= 0 || runSpeed <= 0 || groundAccel <= 0) return 0;
  let vx = 0;
  let x = 0;
  const alpha = Math.min(1, FIXED_DT * groundAccel);
  for (let frame = 0; frame < 600; frame += 1) {
    vx += (runSpeed - vx) * alpha;
    x += vx * FIXED_DT;
    if (x >= runwayPx) {
      return vx;
    }
  }
  return vx;
}

/**
 * Collects initial/static solid colliders from all registered MechanicPlugins for a `LevelDef`.
 * Prefers `plugin.getStaticSolids(level, who)` and falls back to `plugin.getSolids(initialState, who)`
 * for plugins that only implement the runtime hook.
 */
export function getPluginSolidsForLevel(
  level: LevelDef,
  who?: CharacterId,
): Rect[] {
  const solids: Rect[] = [];
  for (const plugin of getMechanicPlugins()) {
    if (plugin.getStaticSolids) {
      solids.push(...plugin.getStaticSolids(level, who));
    } else if (plugin.getSolids) {
      const stubState = {
        levelIndex: -1,
        levelId: level.id,
        levelTitle: level.title,
        themeId: level.themeId,
        stageKind: level.stageKind,
        worldWidth: level.worldWidth,
        worldHeight: level.worldHeight,
        elapsedSec: 0,
        platforms: level.platforms,
        gearBridges: level.gearBridges.map((b) => ({
          ...b,
          extended: b.defaultExtended,
          progress: b.defaultExtended ? 1 : 0,
        })),
        brassGates: level.brassGates,
        valves: level.valves,
        plates: level.plates,
        birdRopes: level.birdRopes,
        hazards: level.hazards,
        sentries: level.sentries,
        sunseeds: level.sunseeds,
        fuelNuts: level.fuelNuts,
        checkpoints: level.checkpoints,
        exitGate: level.exitGate,
        pluginState: level.pluginProps
          ? structuredClone(level.pluginProps)
          : undefined,
      } as unknown as GameState;
      solids.push(...plugin.getSolids(stubState, who));
    }
  }
  return solids;
}

/**
 * Returns all initial solid colliders for a `LevelDef` (`platforms`, `defaultExtended` `gearBridges`,
 * and active plugin solids), optionally excluding a specific dynamic solid ID or rect list.
 */
export function getLevelStaticSolids(
  level: LevelDef,
  who?: CharacterId,
  options?: { ignoreDynamicId?: string; ignoreRects?: Rect[] },
): Rect[] {
  const solids: Rect[] = [...level.platforms];
  for (const b of level.gearBridges) {
    if (b.defaultExtended) {
      solids.push({ x: b.x, y: b.y, w: b.w, h: b.h });
    }
  }
  const ignoreId = options?.ignoreDynamicId;
  const ignoreRects = options?.ignoreRects;
  for (const s of getPluginSolidsForLevel(level, who)) {
    const dynId = (s as Rect & { id?: string }).id;
    if (ignoreId !== undefined && dynId === ignoreId) continue;
    if (ignoreRects && ignoreRects.some((ir) => sameRect(ir, s))) continue;
    solids.push(s);
  }
  return solids;
}

export interface RunwaySurfaceCandidate {
  x: number;
  w: number;
  topY: number;
  isTunnel?: boolean;
  headroom?: number;
}

/**
 * Computes contiguous unobstructed flat runway `[minX, maxX]` around `surface`
 * by walking flush abutting surfaces at the same elevation (`|dy| <= 2px`).
 */
export function computeSurfaceRunwayBounds(
  surface: RunwaySurfaceCandidate,
  allSurfaces: ReadonlyArray<RunwaySurfaceCandidate>,
  level: LevelDef,
  role: CharacterId,
): { minX: number; maxX: number } {
  let minX = surface.x;
  let maxX = surface.x + surface.w;
  const bodyH = role === "foxy" ? FOXY_H : HAMSY_ROLL_H;
  const solids = [...getLevelStaticSolids(level, role), ...level.brassGates];

  const corridorClear = (xLeft: number, xRight: number): boolean => {
    const corr: Rect = {
      x: Math.min(xLeft, xRight) - 2,
      y: surface.topY - bodyH + 2,
      w: Math.max(4, Math.abs(xRight - xLeft) + 4),
      h: Math.max(4, bodyH - 4),
    };
    if (solids.some((s) => rectsOverlap(corr, s))) return false;
    if (level.hazards.some((h) => rectsOverlap(corr, h))) return false;
    return true;
  };

  const canUse = (cand: RunwaySurfaceCandidate): boolean => {
    if (Math.abs(cand.topY - surface.topY) > 2) return false;
    if (role === "foxy") {
      if (cand.isTunnel) return false;
      if (cand.headroom !== undefined && cand.headroom < FOXY_H) return false;
    } else if (cand.headroom !== undefined && cand.headroom < HAMSY_ROLL_H) {
      return false;
    }
    return true;
  };

  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const cand of allSurfaces) {
      if (!canUse(cand)) continue;
      if (
        cand.x < minX &&
        cand.x + cand.w >= minX - 4 &&
        corridorClear(cand.x + cand.w, minX)
      ) {
        minX = cand.x;
        expanded = true;
      }
      if (
        cand.x + cand.w > maxX &&
        cand.x <= maxX + 4 &&
        corridorClear(maxX, cand.x)
      ) {
        maxX = cand.x + cand.w;
        expanded = true;
      }
    }
  }

  return { minX, maxX };
}

/**
 * Exact 60Hz discrete Euler integration for a flat jump matching `engine.ts` step order:
 *   vy = min(MAX_FALL, vy + g * dt); x += vx * dt; y += vy * dt;
 */
function simulateFlatJump60Hz(
  vx: number,
  jumpVy: number,
  gravity = ENGINE_PHYSICS.gravity,
): { maxHeight: number; maxDistance: number } {
  let x = 0;
  let y = 0;
  let vy = jumpVy;
  let minY = 0;

  for (let frame = 0; frame < 240; frame += 1) {
    const prevX = x;
    const prevY = y;
    vy = Math.min(ENGINE_PHYSICS.maxFall, vy + gravity * FIXED_DT);
    x += vx * FIXED_DT;
    y += vy * FIXED_DT;
    if (y < minY) minY = y;

    if (vy > 0 && y >= 0) {
      const span = y - prevY;
      const frac = span > 0 ? Math.max(0, Math.min(1, -prevY / span)) : 1;
      const landX = prevX + (x - prevX) * frac;
      return { maxHeight: -minY, maxDistance: landX };
    }
  }

  return { maxHeight: -minY, maxDistance: x };
}

/**
 * Exact 60Hz discrete Euler integration for Foxy's jump + single mid-air Shadow Dash at apex.
 */
function simulateFoxyJumpDash60Hz(): number {
  let x = 0;
  let y = 0;
  let vx: number = ENGINE_PHYSICS.foxyRunSpeed;
  let vy: number = ENGINE_PHYSICS.foxyJumpVy;
  let dashTimer = 0;
  let hasDashed = false;

  for (let frame = 0; frame < 300; frame += 1) {
    const prevX = x;
    const prevY = y;

    // Trigger single air-dash right at jump apex for maximum horizontal span
    if (!hasDashed && vy + ENGINE_PHYSICS.gravity * FIXED_DT >= 0) {
      hasDashed = true;
      dashTimer = ENGINE_PHYSICS.shadowDashDurationSec;
      vx = ENGINE_PHYSICS.shadowDashSpeed;
      vy = 0;
    }

    if (dashTimer > 0) {
      dashTimer = Math.max(0, dashTimer - FIXED_DT);
      vx = ENGINE_PHYSICS.shadowDashSpeed;
      vy = 0;
    } else {
      vx +=
        (ENGINE_PHYSICS.foxyRunSpeed - vx) *
        Math.min(1, FIXED_DT * ENGINE_PHYSICS.foxyAirControl);
      vy = Math.min(
        ENGINE_PHYSICS.maxFall,
        vy + ENGINE_PHYSICS.gravity * FIXED_DT,
      );
    }

    x += vx * FIXED_DT;
    y += vy * FIXED_DT;

    if (hasDashed && dashTimer <= 0 && vy > 0 && y >= 0) {
      const span = y - prevY;
      const frac = span > 0 ? Math.max(0, Math.min(1, -prevY / span)) : 1;
      return prevX + (x - prevX) * frac;
    }
  }

  return x;
}

/**
 * Exact 60Hz discrete Euler integration for Hamsy's single Fuel Acorn Nut-Jetpack burst
 * matching `stepAcornJetpackThrust` in `game/src/props/fuel_nut.ts`.
 */
function simulateHamsyJetpack60Hz(): number {
  let y = 0;
  let vy = 0;
  let fuel = 1;
  let minY = 0;

  for (let frame = 0; frame < 240; frame += 1) {
    if (fuel > 0.01) {
      vy = Math.max(
        FUEL_NUT_CONFIG.jetpackMaxRiseSpeed,
        vy - FUEL_NUT_CONFIG.jetpackThrust * FIXED_DT,
      );
      fuel = Math.max(0, fuel - FIXED_DT * FUEL_NUT_CONFIG.jetpackBurnRate);
      if (fuel <= 0.01) fuel = 0;
    } else {
      vy = Math.min(
        ENGINE_PHYSICS.maxFall,
        vy + ENGINE_PHYSICS.gravity * FIXED_DT,
      );
    }

    y += vy * FIXED_DT;
    if (y < minY) minY = y;
    if (fuel <= 0 && vy >= 0) break;
  }

  return -minY;
}

/**
 * Exact 60Hz discrete Euler integration for Foxy's Fox Toss vertical reach launching Hamsy.
 */
function simulateFoxTossHeight60Hz(): number {
  const tossArc = simulateFlatJump60Hz(
    ENGINE_PHYSICS.foxTossVx,
    ENGINE_PHYSICS.foxTossVy,
  );
  return ENGINE_PHYSICS.foxTossLaunchOffsetY + tossArc.maxHeight;
}

export function computeFoxyEnvelope(
  safetyMargin = DEFAULT_SAFETY_MARGIN,
): KinematicEnvelope {
  const jump = simulateFlatJump60Hz(
    ENGINE_PHYSICS.foxyRunSpeed,
    ENGINE_PHYSICS.foxyJumpVy,
  );
  const maxDashDistance = simulateFoxyJumpDash60Hz();
  const foxTossHeight = simulateFoxTossHeight60Hz();

  return {
    role: "foxy",
    width: FOXY_W,
    height: FOXY_H,
    runSpeed: ENGINE_PHYSICS.foxyRunSpeed,
    jumpVy: ENGINE_PHYSICS.foxyJumpVy,
    gravity: ENGINE_PHYSICS.gravity,
    maxJumpHeight: jump.maxHeight,
    safeJumpHeight: jump.maxHeight * safetyMargin,
    maxJumpDistance: jump.maxDistance,
    safeJumpDistance: jump.maxDistance * safetyMargin,
    maxDashDistance,
    safeDashDistance: maxDashDistance * safetyMargin,
    foxTossHeight,
    safeFoxTossHeight: foxTossHeight * safetyMargin,
  };
}

export function computeHamsyEnvelope(
  safetyMargin = DEFAULT_SAFETY_MARGIN,
): KinematicEnvelope {
  const jump = simulateFlatJump60Hz(
    ENGINE_PHYSICS.hamsyRunSpeed,
    ENGINE_PHYSICS.hamsyJumpVy,
  );
  const maxJetpackHeight = simulateHamsyJetpack60Hz();
  const foxTossHeight = simulateFoxTossHeight60Hz();

  return {
    role: "hamsy",
    width: HAMSY_W,
    height: HAMSY_H,
    rollHeight: HAMSY_ROLL_H,
    runSpeed: ENGINE_PHYSICS.hamsyRunSpeed,
    rollSpeed: ENGINE_PHYSICS.hamsyRollSpeed,
    jumpVy: ENGINE_PHYSICS.hamsyJumpVy,
    gravity: ENGINE_PHYSICS.gravity,
    maxJumpHeight: jump.maxHeight,
    safeJumpHeight: jump.maxHeight * safetyMargin,
    maxJumpDistance: jump.maxDistance,
    safeJumpDistance: jump.maxDistance * safetyMargin,
    maxJetpackHeight,
    safeJetpackHeight: maxJetpackHeight * safetyMargin,
    foxTossHeight,
    safeFoxTossHeight: foxTossHeight * safetyMargin,
  };
}

export interface ParabolicArcParams {
  startX: number;
  startY: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  targetRect: Rect;
  solids: Rect[];
  hazards?: Rect[];
  gravity?: number;
  maxFrames?: number;
  airAccelX?: number;
  targetVx?: number;
}

/**
 * Projects a discrete 60Hz Euler parabolic trajectory matching `engine.ts`
 * (`moveAndCollide` X-then-Y resolution) while checking solid ceiling/wall/hazard collisions
 * and landing cleanly on top of `targetRect`.
 */
export function simulateParabolicArc(
  params: ParabolicArcParams,
): TrajectoryResult {
  const {
    startX,
    startY,
    w,
    h,
    targetRect,
    solids,
    hazards = [],
    gravity = ENGINE_PHYSICS.gravity,
    maxFrames = 180,
    airAccelX,
    targetVx,
  } = params;

  let x = startX;
  let y = startY;
  let vx = params.vx;
  let vy = params.vy;
  let peakY = startY;
  const points: TrajectoryPoint[] = [{ x, y, frame: 0 }];

  const failY = Math.max(
    targetRect.y + targetRect.h + 260,
    startY + h + 320,
  );

  for (let frame = 1; frame <= maxFrames; frame += 1) {
    if (airAccelX !== undefined && targetVx !== undefined) {
      vx += (targetVx - vx) * Math.min(1, FIXED_DT * airAccelX);
    }

    vy = Math.min(ENGINE_PHYSICS.maxFall, vy + gravity * FIXED_DT);

    // Step X and check horizontal wall collisions
    x += vx * FIXED_DT;
    const bodyX: Rect = { x, y, w, h };

    for (const haz of hazards) {
      if (rectsOverlap(bodyX, haz)) {
        points.push({ x, y, frame });
        return { reached: false, blockedBy: "hazard", points, peakY };
      }
    }

    for (const s of solids) {
      if (rectsOverlap(bodyX, s)) {
        points.push({ x, y, frame });
        return { reached: false, blockedBy: s, points, peakY };
      }
    }

    // Step Y and check target landing, hazards, and ceiling/floor collisions
    const prevBottom = y + h;
    y += vy * FIXED_DT;
    if (y < peakY) peakY = y;

    const bodyXY: Rect = { x, y, w, h };

    const overTargetX =
      x < targetRect.x + targetRect.w && x + w > targetRect.x;
    if (
      vy >= 0 &&
      overTargetX &&
      prevBottom <= targetRect.y + 6 &&
      y + h >= targetRect.y
    ) {
      const landY = targetRect.y - h;
      const landedRect: Rect = { x, y: landY, w, h };
      const blockedAtLand =
        hazards.some((haz) => rectsOverlap(landedRect, haz)) ||
        solids.some((s) => !sameRect(s, targetRect) && rectsOverlap(landedRect, s));
      if (!blockedAtLand) {
        points.push({ x, y: landY, frame });
        return { reached: true, points, peakY };
      }
    }

    for (const haz of hazards) {
      if (rectsOverlap(bodyXY, haz)) {
        points.push({ x, y, frame });
        return { reached: false, blockedBy: "hazard", points, peakY };
      }
    }

    for (const s of solids) {
      if (rectsOverlap(bodyXY, s)) {
        if (
          sameRect(s, targetRect) &&
          vy >= 0 &&
          prevBottom <= s.y + 6
        ) {
          const landY = s.y - h;
          const landedRect: Rect = { x, y: landY, w, h };
          const blockedAtLand =
            hazards.some((haz) => rectsOverlap(landedRect, haz)) ||
            solids.some((other) => !sameRect(other, s) && rectsOverlap(landedRect, other));
          if (!blockedAtLand) {
            points.push({ x, y: landY, frame });
            return { reached: true, points, peakY };
          }
        }
        points.push({ x, y, frame });
        return { reached: false, blockedBy: s, points, peakY };
      }
    }

    points.push({ x, y, frame });

    if (y > failY || y < -500 || x < -200 || x > 12000) {
      return { reached: false, blockedBy: "out_of_bounds", points, peakY };
    }
  }

  return { reached: false, blockedBy: "out_of_bounds", points, peakY };
}

export interface BodyTrajectoryTarget {
  x: number;
  w: number;
  topY: number;
}

export interface BodyTrajectoryOptions {
  startX: number;
  startY: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  target: BodyTrajectoryTarget;
  who?: CharacterId;
  maxFrames?: number;
  /** Optional horizontal steering profile once airborne */
  steerVx?: number;
  airControl?: number;
  /** If set, hold vx=0 until feet rise above target.topY - 2, then steer toward steerVx */
  delayedSteer?: boolean;
  /** Optional Foxy single air-dash at jump apex */
  airDashDir?: 1 | -1;
  /** Optional Hamsy Acorn Nut-Jetpack burn */
  jetpackSteerDir?: 1 | -1;
  /** Minimum horizontal overlap required on landing surface */
  minLandingOverlap?: number;
  /** Optional frame index to release jump button for a short-hop (`vy *= 0.55` once while `vy < -120`) */
  releaseJumpFrame?: number;
  /** Optional explicit dynamic solid ID (e.g. heavy_drop trapPlatform) excluded from collisions */
  ignoreDynamicId?: string;
  /** Optional explicit solid rects excluded from collisions */
  ignoreRects?: Rect[];
  /** If true, treat BrassGates as hard blocking solids instead of trackable unlockable gates */
  treatGatesAsSolids?: boolean;
}

export interface BodyTrajectoryOutcome {
  reached: boolean;
  gateId?: string;
  landX?: number;
}

/**
 * Simulates a discrete 60Hz Euler trajectory matching `engine.ts` `moveAndCollide`
 * (X-then-Y axis resolution) against static platforms, `defaultExtended` `gearBridges`,
 * active plugin solids (`fallingBlocks`, `trapPlatforms`), hazards, and brass gates.
 */
export function simulateBodyTrajectory(
  level: LevelDef,
  opts: BodyTrajectoryOptions,
): BodyTrajectoryOutcome {
  const inferredWho: CharacterId =
    opts.who ?? (opts.w === FOXY_W ? "foxy" : "hamsy");
  const defaultAirControl =
    inferredWho === "foxy"
      ? ENGINE_PHYSICS.foxyAirControl
      : ENGINE_PHYSICS.hamsyAirControl;
  const {
    w,
    h,
    target,
    maxFrames = 170,
    steerVx,
    airControl = defaultAirControl,
    delayedSteer = false,
    airDashDir,
    jetpackSteerDir,
    minLandingOverlap = 6,
    releaseJumpFrame,
    ignoreDynamicId,
    ignoreRects,
    treatGatesAsSolids = false,
  } = opts;

  const baseSolids = getLevelStaticSolids(level, inferredWho, {
    ignoreDynamicId,
    ignoreRects,
  });
  const solids = treatGatesAsSolids
    ? [...baseSolids, ...level.brassGates]
    : baseSolids;

  const hitsSolid = (rect: Rect): boolean =>
    solids.some((s) => rectsOverlap(rect, s));
  const hitsHazard = (rect: Rect): boolean =>
    level.hazards.some((hz) => rectsOverlap(rect, hz));
  const getBlockingGates = (rect: Rect): string[] => {
    if (treatGatesAsSolids) return [];
    const ids: string[] = [];
    for (const g of level.brassGates) {
      if (rectsOverlap(rect, g)) ids.push(g.id);
    }
    return ids;
  };

  let x = opts.startX;
  let y = opts.startY;
  let vx = opts.vx;
  let vy = opts.vy;

  const startRect: Rect = { x, y, w, h };
  if (hitsSolid(startRect) || hitsHazard(startRect)) {
    return { reached: false };
  }

  let dashUsed = false;
  let dashTimer = 0;
  let jumpReleased = false;
  let jetpackFuel = jetpackSteerDir !== undefined ? 1 : 0;
  const crossedGates = new Set<string>();
  const targetMinX = target.x;
  const targetMaxX = target.x + target.w;

  for (let frame = 0; frame < maxFrames; frame += 1) {
    if (jetpackSteerDir !== undefined) {
      const feetAboveTarget = y + h <= target.topY - 4;
      if (jetpackFuel > 0.01 && !feetAboveTarget) {
        vy = Math.max(
          FUEL_NUT_CONFIG.jetpackMaxRiseSpeed,
          vy - FUEL_NUT_CONFIG.jetpackThrust * FIXED_DT,
        );
        jetpackFuel = Math.max(
          0,
          jetpackFuel - FIXED_DT * FUEL_NUT_CONFIG.jetpackBurnRate,
        );
        if (jetpackFuel <= 0.01) jetpackFuel = 0;
        const targetVx =
          y + h <= target.topY + 26
            ? jetpackSteerDir * ENGINE_PHYSICS.hamsyRunSpeed
            : 0;
        vx +=
          (targetVx - vx) *
          Math.min(1, FIXED_DT * ENGINE_PHYSICS.hamsyAirControl);
      } else {
        const targetVx = jetpackSteerDir * ENGINE_PHYSICS.hamsyRunSpeed;
        vx +=
          (targetVx - vx) *
          Math.min(1, FIXED_DT * ENGINE_PHYSICS.hamsyAirControl);
        vy = Math.min(
          ENGINE_PHYSICS.maxFall,
          vy + ENGINE_PHYSICS.gravity * FIXED_DT,
        );
      }
    } else if (airDashDir !== undefined) {
      if (!dashUsed && vy + ENGINE_PHYSICS.gravity * FIXED_DT >= 0) {
        dashUsed = true;
        dashTimer = ENGINE_PHYSICS.shadowDashDurationSec;
        vx = airDashDir * ENGINE_PHYSICS.shadowDashSpeed;
        vy = 0;
      }
      if (dashTimer > 0) {
        dashTimer = Math.max(0, dashTimer - FIXED_DT);
        vx = airDashDir * ENGINE_PHYSICS.shadowDashSpeed;
        vy = 0;
      } else {
        const desiredVx = airDashDir * ENGINE_PHYSICS.foxyRunSpeed;
        vx +=
          (desiredVx - vx) *
          Math.min(1, FIXED_DT * ENGINE_PHYSICS.foxyAirControl);
        vy = Math.min(
          ENGINE_PHYSICS.maxFall,
          vy + ENGINE_PHYSICS.gravity * FIXED_DT,
        );
      }
    } else {
      if (delayedSteer && steerVx !== undefined) {
        const desiredVx = y + h <= target.topY - 2 ? steerVx : 0;
        vx += (desiredVx - vx) * Math.min(1, FIXED_DT * airControl);
      } else if (steerVx !== undefined) {
        vx += (steerVx - vx) * Math.min(1, FIXED_DT * airControl);
      }
      if (
        releaseJumpFrame !== undefined &&
        !jumpReleased &&
        frame >= releaseJumpFrame &&
        vy < -120
      ) {
        vy *= 0.55;
        jumpReleased = true;
      }
      vy = Math.min(
        ENGINE_PHYSICS.maxFall,
        vy + ENGINE_PHYSICS.gravity * FIXED_DT,
      );
    }

    // Move X + resolve solid walls
    x += vx * FIXED_DT;
    const bodyX: Rect = { x, y, w, h };
    if (hitsHazard(bodyX)) return { reached: false };
    for (const gId of getBlockingGates(bodyX)) {
      crossedGates.add(gId);
      if (crossedGates.size > 1) return { reached: false };
    }
    for (const s of solids) {
      if (rectsOverlap(bodyX, s)) {
        if (vx > 0) x = s.x - w;
        else if (vx < 0) x = s.x + s.w;
        vx = 0;
        bodyX.x = x;
      }
    }

    // Move Y + check target landing + resolve solid ceilings/floors
    const prevBottom = y + h;
    y += vy * FIXED_DT;
    const bodyY: Rect = { x, y, w, h };

    if (hitsHazard(bodyY)) return { reached: false };
    for (const gId of getBlockingGates(bodyY)) {
      crossedGates.add(gId);
      if (crossedGates.size > 1) return { reached: false };
    }

    const overlapW = Math.min(x + w, targetMaxX) - Math.max(x, targetMinX);
    if (
      vy >= 0 &&
      overlapW >= Math.min(minLandingOverlap, target.w * 0.5) &&
      prevBottom <= target.topY + 6 &&
      y + h >= target.topY
    ) {
      const landedRect: Rect = { x, y: target.topY - h, w, h };
      if (!hitsSolid(landedRect) && !hitsHazard(landedRect)) {
        const gateId =
          crossedGates.size === 1 ? [...crossedGates][0] : undefined;
        return { reached: true, gateId, landX: x };
      }
    }

    let hitFloor = false;
    for (const s of solids) {
      if (rectsOverlap(bodyY, s)) {
        if (vy > 0) {
          y = s.y - h;
          vy = 0;
          hitFloor = true;
        } else if (vy < 0) {
          y = s.y + s.h;
          vy = 0;
        }
        bodyY.y = y;
      }
    }

    if (hitFloor) {
      return { reached: false };
    }

    if (y > level.worldHeight + 40 || x < -50 || x > level.worldWidth + 50) {
      return { reached: false };
    }
  }

  return { reached: false };
}

function isBoundaryPlatform(p: Platform, level: LevelDef): boolean {
  if (p.y <= 0 && p.h <= 24 && p.w >= level.worldWidth - 40) return true;
  if (p.y <= 0 && p.w <= 24 && p.h >= level.worldHeight - 40) return true;
  return false;
}

/**
 * Checks if a stone ceiling sits in a deliberate sealed Hamsy-only pocket
 * (directly abutting a tunnel_roof at the same ceiling line, or roofing a gated nut cage).
 */
function isSealedHamsyPocketCeiling(
  over: Platform,
  surfaceY: number,
  level: LevelDef,
): boolean {
  if (over.kind !== "stone") return false;
  const gap = surfaceY - (over.y + over.h);
  if (gap < ENGINE_PHYSICS.minTunnelClearance || gap >= ENGINE_PHYSICS.minNormalHeadroom) {
    return false;
  }

  // Directly abuts a tunnel_roof horizontally at the same roof plane (e.g. Latch lever alcove)
  const abutsTunnelRoof = level.platforms.some(
    (p) =>
      p.kind === "tunnel_roof" &&
      Math.abs(p.y - over.y) <= 10 &&
      (Math.abs(p.x + p.w - over.x) <= 8 || Math.abs(over.x + over.w - p.x) <= 8),
  );
  if (abutsTunnelRoof) return true;

  // Directly roofs a BrassGate + FuelAcornNut cage (e.g. caged nut alcove)
  const roofsCagedNut =
    level.brassGates.some(
      (g) =>
        Math.abs(g.y - (over.y + over.h)) <= 6 &&
        g.x >= over.x - 4 &&
        g.x + g.w <= over.x + over.w + 4,
    ) &&
    level.fuelNuts.some(
      (n) =>
        n.x >= over.x &&
        n.x <= over.x + over.w &&
        n.y > over.y + over.h &&
        n.y <= surfaceY,
    );
  return roofsCagedNut;
}

/**
 * Checks if a narrow timber platform is a low climb riser (step-up) rather than an overhead trap.
 */
function isLowClimbStep(over: Platform, surfaceY: number, level: LevelDef): boolean {
  if (over.kind !== "timber") return false;
  const stepRise = surfaceY - over.y;
  if (over.w <= 88 && stepRise > 0 && stepRise <= 58) return true;

  // Also allow a narrow return step inside a sealed alcove pocket below a retracted gear bridge
  if (over.w <= 72 && stepRise > 0 && stepRise <= 64) {
    const insidePocket = level.gearBridges.some(
      (b) =>
        !b.defaultExtended &&
        b.y + b.h < over.y &&
        over.x >= b.x - 8 &&
        over.x + over.w <= b.x + b.w + 8,
    );
    if (insidePocket) return true;
  }
  return false;
}

/**
 * Checks every walkable platform/bridge surface for head-bonk violations:
 * - Explicit `tunnel_roof` Hamsy vents must stay within `22..34px` clearance.
 * - Normal standing surfaces (excluding tunnel vents and sealed Hamsy ceiling pockets)
 *   must maintain `>= 56px` headroom above them so Foxy (52px) never gets trapped.
 * - Stages with `jetpackUnlocked` must provide an unobstructed vertical launch chute
 *   within walking reach of every Fuel Acorn Nut.
 */
export function checkHeadroomClearance(level: LevelDef): ClearanceViolation[] {
  const violations: ClearanceViolation[] = [];

  // 1. Validate explicit tunnel_roof clearance strictly within [22..34px]
  for (let i = 0; i < level.platforms.length; i += 1) {
    const roof = level.platforms[i];
    if (roof.kind !== "tunnel_roof") continue;
    const roofBottom = roof.y + roof.h;

    const floorBelow = level.platforms
      .filter(
        (p) =>
          p !== roof &&
          !isBoundaryPlatform(p, level) &&
          p.y >= roofBottom &&
          p.x < roof.x + roof.w &&
          p.x + p.w > roof.x,
      )
      .sort((a, b) => a.y - b.y)[0];

    if (!floorBelow) {
      violations.push({
        surfaceId: `tunnel_roof-${i}`,
        x: roof.x + roof.w / 2,
        y: roofBottom,
        availableHeadroom: 0,
        requiredHeadroom: ENGINE_PHYSICS.minTunnelClearance,
        reason: `Tunnel roof at x=${roof.x} has no supporting floor beneath it`,
      });
      continue;
    }

    const clearance = floorBelow.y - roofBottom;
    if (
      clearance < ENGINE_PHYSICS.minTunnelClearance ||
      clearance > ENGINE_PHYSICS.maxTunnelClearance
    ) {
      violations.push({
        surfaceId: `tunnel_roof-${i}`,
        x: roof.x + roof.w / 2,
        y: floorBelow.y,
        availableHeadroom: clearance,
        requiredHeadroom: ENGINE_PHYSICS.minTunnelClearance,
        reason: `Tunnel roof at x=${roof.x} clearance ${clearance}px outside valid Hamsy vent band [${ENGINE_PHYSICS.minTunnelClearance}..${ENGINE_PHYSICS.maxTunnelClearance}px]`,
      });
    }
  }

  // 2. Collect all walkable surfaces (non-boundary platforms + gear bridges + walkable plugin solids)
  interface WalkSurface {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
  }

  const pluginSolids = getPluginSolidsForLevel(level);
  const surfaces: WalkSurface[] = [];
  for (let i = 0; i < level.platforms.length; i += 1) {
    const p = level.platforms[i];
    if (isBoundaryPlatform(p, level)) continue;
    // Skip thin vertical walls/lintels that are not walkable surfaces
    if (p.w <= 22 && p.h > 48) continue;
    surfaces.push({ id: `platform-${i}`, x: p.x, y: p.y, w: p.w, h: p.h });
  }
  for (const b of level.gearBridges) {
    surfaces.push({ id: `bridge-${b.id}`, x: b.x, y: b.y, w: b.w, h: b.h });
  }
  for (let i = 0; i < pluginSolids.length; i += 1) {
    const ps = pluginSolids[i];
    if (ps.w <= 22 && ps.h > 48) continue;
    surfaces.push({
      id: `plugin-${i}`,
      x: ps.x,
      y: ps.y,
      w: ps.w,
      h: ps.h,
    });
  }

  // Overhead blockers: non-boundary platforms + default-extended bridges + active plugin solids
  interface Blocker {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    platform?: Platform;
  }

  const blockers: Blocker[] = [];
  for (let i = 0; i < level.platforms.length; i += 1) {
    const p = level.platforms[i];
    if (isBoundaryPlatform(p, level)) continue;
    blockers.push({ id: `platform-${i}`, x: p.x, y: p.y, w: p.w, h: p.h, platform: p });
  }
  for (const b of level.gearBridges) {
    if (b.defaultExtended) {
      blockers.push({ id: `bridge-${b.id}`, x: b.x, y: b.y, w: b.w, h: b.h });
    }
  }
  for (let i = 0; i < pluginSolids.length; i += 1) {
    const ps = pluginSolids[i];
    blockers.push({
      id: `plugin-${i}`,
      x: ps.x,
      y: ps.y,
      w: ps.w,
      h: ps.h,
    });
  }

  for (const surf of surfaces) {
    // Skip surfaces whose entire top is flush-capped by a solid ceiling directly on top of them
    const fullyCapped = blockers.some(
      (b) =>
        b.id !== surf.id &&
        b.y + b.h === surf.y &&
        b.x <= surf.x &&
        b.x + b.w >= surf.x + surf.w,
    );
    if (fullyCapped) continue;

    for (const over of blockers) {
      if (over.id === surf.id) continue;
      const overlapLeft = Math.max(surf.x, over.x);
      const overlapRight = Math.min(surf.x + surf.w, over.x + over.w);
      const overlapW = overlapRight - overlapLeft;
      if (overlapW < 8) continue;

      const overBottom = over.y + over.h;
      const gap = surf.y - overBottom;
      if (gap <= 0 || gap >= ENGINE_PHYSICS.minNormalHeadroom) continue;

      // Skip valid explicit tunnel_roof vents
      if (
        over.platform?.kind === "tunnel_roof" &&
        gap >= ENGINE_PHYSICS.minTunnelClearance &&
        gap <= ENGINE_PHYSICS.maxTunnelClearance
      ) {
        continue;
      }

      // Skip sealed Hamsy ceiling pockets (latch alcoves, nut cages)
      if (over.platform && isSealedHamsyPocketCeiling(over.platform, surf.y, level)) {
        continue;
      }

      // Skip narrow low climb risers
      if (over.platform && isLowClimbStep(over.platform, surf.y, level)) {
        continue;
      }

      violations.push({
        surfaceId: surf.id,
        x: (overlapLeft + overlapRight) / 2,
        y: surf.y,
        availableHeadroom: gap,
        requiredHeadroom: ENGINE_PHYSICS.minNormalHeadroom,
        reason: `Head-bonk/crush gap of ${gap}px on ${surf.id} under ${over.id} (requires >= ${ENGINE_PHYSICS.minNormalHeadroom}px)`,
      });
    }
  }

  // 3. Fuel Acorn Nut-Jetpack vertical launch window clearance check
  if (level.jetpackUnlocked && level.fuelNuts.length > 0) {
    const staticOverhead: Rect[] = [
      ...level.platforms.filter((p) => !isBoundaryPlatform(p, level)),
      ...level.gearBridges.filter((b) => b.defaultExtended),
      ...pluginSolids,
    ];
    for (const nut of level.fuelNuts) {
      const floor = level.platforms
        .filter(
          (p) =>
            !isBoundaryPlatform(p, level) &&
            p.y >= nut.y &&
            p.x <= nut.x &&
            p.x + p.w >= nut.x,
        )
        .sort((a, b) => a.y - b.y)[0];

      if (!floor) {
        violations.push({
          surfaceId: `fuel-nut-${nut.id}`,
          x: nut.x,
          y: nut.y,
          availableHeadroom: 0,
          requiredHeadroom: ENGINE_PHYSICS.minJetpackChuteHeight,
          reason: `Fuel Acorn Nut "${nut.id}" has no supporting floor beneath it`,
        });
        continue;
      }

      // Scan reachable launch decks within [-240..+260px] of the nut for an unobstructed sky chute
      const candidateDecks = level.platforms.filter(
        (p) =>
          !isBoundaryPlatform(p, level) &&
          p.kind !== "tunnel_roof" &&
          p.w >= ENGINE_PHYSICS.minJetpackChuteWidth &&
          Math.abs(p.y - floor.y) <= 72 &&
          p.x + p.w >= nut.x - 240 &&
          p.x <= nut.x + 260,
      );

      let foundClearChute = false;
      const sampleStep = 8;
      const chuteW = ENGINE_PHYSICS.minJetpackChuteWidth;
      const chuteH = ENGINE_PHYSICS.minJetpackChuteHeight;

      for (const deck of candidateDecks) {
        const minX = Math.max(deck.x - HAMSY_W, nut.x - 240);
        const maxX = Math.min(deck.x + deck.w - HAMSY_W, nut.x + 260);
        for (let sx = minX; sx <= maxX; sx += sampleStep) {
          const chuteBox: Rect = {
            x: sx,
            y: deck.y - chuteH,
            w: chuteW,
            h: chuteH - 2,
          };
          const blocked = staticOverhead.some(
            (obs) => obs !== deck && rectsOverlap(chuteBox, obs),
          );
          if (!blocked) {
            foundClearChute = true;
            break;
          }
        }
        if (foundClearChute) break;
      }

      if (!foundClearChute) {
        violations.push({
          surfaceId: `fuel-nut-${nut.id}`,
          x: nut.x,
          y: floor.y,
          availableHeadroom: 0,
          requiredHeadroom: chuteH,
          reason: `Fuel Acorn Nut "${nut.id}" lacks an unobstructed >=${chuteW}x${chuteH}px vertical Nut-Jetpack launch chute`,
        });
      }
    }
  }

  return violations;
}

/**
 * Extracts a Lock-and-Key DependencyNode graph (`Start -> Valves/Plates/FuelNuts -> Bridges/Gates/BirdRopes -> ExitGate`)
 * and verifies wiring integrity, absence of lock-and-key paradoxes, exit gate presence, and co-op dependencies.
 */
export function validateLockAndKeyGraph(level: LevelDef): LockAndKeyReport {
  const nodes: DependencyNode[] = [];
  const errors: string[] = [];

  const spawnMinX = Math.min(level.spawnFoxy.x, level.spawnHamsy.x);
  const spawnMaxX = Math.max(
    level.spawnFoxy.x + FOXY_W,
    level.spawnHamsy.x + HAMSY_W,
  );

  nodes.push({
    id: "start",
    kind: "start",
    roleRequired: "both",
    requires: [],
    zoneX: [spawnMinX, spawnMaxX],
  });

  // Track unlocks per key ID
  const unlocksByKey = new Map<string, string[]>();
  const registerUnlock = (keyId: string, lockId: string): void => {
    const list = unlocksByKey.get(keyId);
    if (list) list.push(lockId);
    else unlocksByKey.set(keyId, [lockId]);
  };

  const validKeyIds = new Set<string>();
  const keyCoords = new Map<string, { x: number; y: number; role: "foxy" | "hamsy" | "both" }>();

  for (const v of level.valves) {
    if (validKeyIds.has(v.id)) {
      errors.push(`Duplicate key ID "${v.id}"`);
    }
    validKeyIds.add(v.id);
    keyCoords.set(v.id, { x: v.x, y: v.y, role: "hamsy" });
  }
  for (const p of level.plates) {
    if (validKeyIds.has(p.id)) {
      errors.push(`Duplicate key ID "${p.id}"`);
    }
    validKeyIds.add(p.id);
    const role =
      p.weightRule === "foxy"
        ? "foxy"
        : p.weightRule === "hamsy"
          ? "hamsy"
          : "both";
    keyCoords.set(p.id, { x: p.x + p.w / 2, y: p.y + p.h, role });
  }
  const pluginKeys = getMechanicPlugins().flatMap(
    (plugin) => plugin.getMechanismKeys?.(level) ?? [],
  );
  for (const pk of pluginKeys) {
    if (!validKeyIds.has(pk.id)) {
      validKeyIds.add(pk.id);
      keyCoords.set(pk.id, { x: pk.x, y: pk.y, role: pk.role });
    }
  }

  // Plugin-produced lock-and-key signals (e.g. Sun-Prism blooms, Bounce-Sap nozzles)
  const pluginSignalIds: string[] = [];
  for (const plugin of getMechanicPlugins()) {
    for (const id of plugin.getSignalIds?.(level) ?? []) {
      if (!id) continue;
      if (validKeyIds.has(id)) {
        errors.push(`Duplicate key ID "${id}"`);
        continue;
      }
      validKeyIds.add(id);
      pluginSignalIds.push(id);
    }
  }

  let coopDependencyEdges = 0;

  // Validate all bridge, gate, and bird rope key references
  for (const b of level.gearBridges) {
    for (const keyId of b.controlledBy) {
      if (!validKeyIds.has(keyId)) {
        errors.push(`GearBridge "${b.id}" references unknown key "${keyId}"`);
      } else {
        registerUnlock(keyId, b.id);
        coopDependencyEdges += 1;
      }
    }
  }

  for (const g of level.brassGates) {
    if (g.controlledBy.length === 0) {
      errors.push(`BrassGate "${g.id}" has no controlling keys`);
    }
    for (const keyId of g.controlledBy) {
      if (!validKeyIds.has(keyId)) {
        errors.push(`BrassGate "${g.id}" references unknown key "${keyId}"`);
      } else {
        registerUnlock(keyId, g.id);
        coopDependencyEdges += 1;
      }
    }
  }

  for (const r of level.birdRopes) {
    for (const keyId of r.unlockedBy ?? []) {
      if (!validKeyIds.has(keyId)) {
        errors.push(`BirdRope "${r.id}" references unknown key "${keyId}"`);
      } else {
        registerUnlock(keyId, r.id);
        coopDependencyEdges += 1;
      }
    }
  }

  // Emit key nodes
  for (const v of level.valves) {
    nodes.push({
      id: v.id,
      kind: "key_valve",
      roleRequired: "hamsy",
      requires: ["start"],
      unlocks: unlocksByKey.get(v.id) ?? [],
      zoneX: [v.x - 24, v.x + 24],
    });
  }

  for (const p of level.plates) {
    const roleRequired =
      p.weightRule === "foxy"
        ? "foxy"
        : p.weightRule === "hamsy"
          ? "hamsy"
          : "both";
    nodes.push({
      id: p.id,
      kind: "key_plate",
      roleRequired,
      requires: ["start"],
      unlocks: unlocksByKey.get(p.id) ?? [],
      zoneX: [p.x, p.x + p.w],
    });
  }

  for (const n of level.fuelNuts) {
    nodes.push({
      id: n.id,
      kind: "key_fuel_nut",
      roleRequired: "hamsy",
      requires: ["start"],
      unlocks: [],
      zoneX: [n.x - 12, n.x + 12],
    });
  }

  for (const pk of pluginKeys) {
    nodes.push({
      id: pk.id,
      kind: "key_valve",
      roleRequired: pk.role,
      requires: ["start"],
      unlocks: unlocksByKey.get(pk.id) ?? [],
      zoneX: [pk.x - 24, pk.x + 24],
    });
  }
  for (const id of pluginSignalIds) {
    nodes.push({
      id,
      kind: "key_plugin",
      roleRequired: "both",
      requires: ["start"],
      unlocks: unlocksByKey.get(id) ?? [],
      zoneX: [spawnMinX, spawnMaxX],
    });
  }

  // Emit lock nodes
  const lockIds: string[] = [];

  for (const b of level.gearBridges) {
    lockIds.push(b.id);
    nodes.push({
      id: b.id,
      kind: "lock_bridge",
      roleRequired: "both",
      requires:
        b.defaultExtended || b.controlledBy.length === 0
          ? ["start"]
          : [...b.controlledBy],
      zoneX: [b.x, b.x + b.w],
    });
  }

  for (const g of level.brassGates) {
    lockIds.push(g.id);
    nodes.push({
      id: g.id,
      kind: "lock_gate",
      roleRequired: "both",
      requires: g.controlledBy.length > 0 ? [...g.controlledBy] : ["start"],
      zoneX: [g.x, g.x + g.w],
    });
  }

  for (const r of level.birdRopes) {
    lockIds.push(r.id);
    nodes.push({
      id: r.id,
      kind: "lock_bird",
      roleRequired: "foxy",
      requires:
        r.unlockedBy && r.unlockedBy.length > 0 ? [...r.unlockedBy] : ["start"],
      zoneX: [r.x - r.ropeLength * 0.6, r.x + r.ropeLength * 0.6],
    });
  }

  // Exit gate check & goal node
  const eg = level.exitGate;
  if (
    !eg ||
    eg.w <= 0 ||
    eg.h <= 0 ||
    eg.x < 0 ||
    eg.x + eg.w > level.worldWidth ||
    eg.y < 0 ||
    eg.y + eg.h > level.worldHeight
  ) {
    errors.push("Stage is missing a valid in-bounds exitGate");
  } else {
    nodes.push({
      id: "exitGate",
      kind: "goal",
      roleRequired: "both",
      requires: lockIds.length > 0 ? lockIds : ["start"],
      zoneX: [eg.x, eg.x + eg.w],
    });
  }

  if (coopDependencyEdges === 0) {
    errors.push(
      "Stage must contain at least one co-op lock-and-key dependency edge",
    );
  }

  // Lock-and-key paradox detection for BrassGates:
  // A key must not be strictly behind the only gate it opens (on the far side from spawn).
  for (const g of level.brassGates) {
    const validKeys = g.controlledBy.filter((id) => keyCoords.has(id));
    if (validKeys.length === 0) continue;

    const spawnIsLeft = spawnMinX < g.x;
    const hasOverheadLintel = level.platforms.some(
      (p) =>
        p.x < g.x + g.w + 4 &&
        p.x + p.w > g.x - 4 &&
        p.y + p.h <= g.y + 6 &&
        p.y + p.h >= g.y - 24 &&
        p.y <= 24,
    );

    const behindKeys = validKeys.filter((kid) => {
      const kc = keyCoords.get(kid)!;
      const isBehind = spawnIsLeft ? kc.x > g.x + g.w : kc.x < g.x;
      if (!isBehind) return false;
      // If a full-height lintel seals the corridor above this gate, ANY key behind it is unreachable!
      if (hasOverheadLintel) return true;
      // Otherwise check same horizontal corridor elevation slice
      return kc.y >= g.y - 24 && kc.y <= g.y + g.h + 24;
    });

    if (
      (g.requireAll && behindKeys.length > 0) ||
      (!g.requireAll && behindKeys.length === validKeys.length)
    ) {
      errors.push(
        `Lock-and-key paradox: BrassGate "${g.id}" at x=${g.x} is strictly gated by key(s) [${behindKeys.join(", ")}] placed behind it`,
      );
    }
  }

  // Lock-and-key paradox detection for GearBridges:
  // If a retracted chasm bridge has ONLY Hamsy-only keys placed past an un-jumpable gap
  // with no BirdRope or Foxy Plate available to cross, Hamsy can never reach its own key.
  const hamsyMaxRollJump = simulateFlatJump60Hz(
    ENGINE_PHYSICS.hamsyRollSpeed,
    ENGINE_PHYSICS.hamsyJumpVy,
  ).maxDistance;

  for (const b of level.gearBridges) {
    if (b.defaultExtended || b.controlledBy.length === 0) continue;
    const validKeys = b.controlledBy.filter((id) => keyCoords.has(id));
    if (validKeys.length === 0) continue;

    const spawnIsLeft = spawnMinX < b.x;
    const allBehindHamsyOnly = validKeys.every((kid) => {
      const kc = keyCoords.get(kid)!;
      const isBehind = spawnIsLeft ? kc.x > b.x + b.w : kc.x < b.x;
      return isBehind && kc.role === "hamsy";
    });

    const hasLocalBird = level.birdRopes.some(
      (r) => r.x >= b.x - 40 && r.x <= b.x + b.w + 40,
    );

    if (allBehindHamsyOnly && b.w > hamsyMaxRollJump + 15 && !hasLocalBird) {
      errors.push(
        `Lock-and-key paradox: GearBridge "${b.id}" (w=${b.w}px) is controlled solely by Hamsy key(s) [${validKeys.join(", ")}] across an un-jumpable chasm`,
      );
    }
  }

  // Cycle check on the DependencyNode graph
  const nodeMap = new Map<string, DependencyNode>(nodes.map((n) => [n.id, n]));
  const visiting = new Set<string>();
  const visited = new Set<string>();

  const hasCycle = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    const node = nodeMap.get(id);
    if (node) {
      for (const dep of node.requires) {
        if (hasCycle(dep)) return true;
      }
    }
    visiting.delete(id);
    visited.add(id);
    return false;
  };

  for (const n of nodes) {
    if (hasCycle(n.id)) {
      errors.push(`Cyclic dependency detected involving node "${n.id}"`);
      break;
    }
  }

  return {
    valid: errors.length === 0,
    nodes,
    errors,
  };
}

/**
 * Enforces rhythm/pacing constraints:
 * - High-stress blocks (`bird_rope_chasm`, `acorn_jetpack_vault`, `dash_plate_bridge`)
 *   must have flat recovery pads (`>= 120px`) and checkpoints separating them.
 * - Never allow two chasms/hazards touching back-to-back with `< 120px` flat recovery.
 */
export function checkRhythmConstraints(
  blocks: PuzzleBlockKind[],
  level: LevelDef,
): RhythmViolation[] {
  const violations: RhythmViolation[] = [];

  // 1. Merge overlapping hazard & retracted-bridge chasm intervals into sorted stress spans
  const rawSpans: Array<{ startX: number; endX: number; label: string }> = [];
  for (const h of level.hazards) {
    rawSpans.push({ startX: h.x, endX: h.x + h.w, label: `hazard:${h.id}` });
  }
  for (const b of level.gearBridges) {
    if (!b.defaultExtended) {
      // Only treat ground-level chasms (not elevated walkways over solid floor) as chasm spans
      const hasSolidFloorBelow = level.platforms.some(
        (p) =>
          !isBoundaryPlatform(p, level) &&
          p.y > b.y + b.h &&
          p.x <= b.x + 8 &&
          p.x + p.w >= b.x + b.w - 8,
      );
      if (!hasSolidFloorBelow) {
        rawSpans.push({
          startX: b.x,
          endX: b.x + b.w,
          label: `chasm:${b.id}`,
        });
      }
    }
  }

  rawSpans.sort((a, b) => a.startX - b.startX);
  const mergedSpans: Array<{ startX: number; endX: number; label: string }> = [];
  for (const span of rawSpans) {
    const prev = mergedSpans[mergedSpans.length - 1];
    if (prev && span.startX <= prev.endX + 16) {
      prev.endX = Math.max(prev.endX, span.endX);
      prev.label = `${prev.label}+${span.label}`;
    } else {
      mergedSpans.push({ ...span });
    }
  }

  for (let i = 0; i + 1 < mergedSpans.length; i += 1) {
    const a = mergedSpans[i];
    const b = mergedSpans[i + 1];
    const recoveryGap = b.startX - a.endX;
    if (recoveryGap < ENGINE_PHYSICS.minRecoveryFlatWidth) {
      violations.push({
        blockIndex: i + 1,
        reason: `Back-to-back hazards/chasms (${a.label} -> ${b.label}) have only ${Math.round(recoveryGap)}px gap (< ${ENGINE_PHYSICS.minRecoveryFlatWidth}px flat recovery required)`,
      });
      continue;
    }

    // Confirm a flat walkable recovery pad spans >= 120px inside the gap
    const hasFlatPad = level.platforms.some((p) => {
      if (isBoundaryPlatform(p, level) || p.kind === "tunnel_roof") return false;
      const left = Math.max(p.x, a.endX);
      const right = Math.min(p.x + p.w, b.startX);
      return right - left >= ENGINE_PHYSICS.minRecoveryFlatWidth;
    });
    if (!hasFlatPad) {
      violations.push({
        blockIndex: i + 1,
        reason: `Gap between ${a.label} and ${b.label} lacks a >=${ENGINE_PHYSICS.minRecoveryFlatWidth}px flat recovery platform`,
      });
    }
  }

  // 2. Check checkpoint + flat pad pacing between consecutive high-stress puzzle blocks
  for (let i = 0; i + 1 < blocks.length; i += 1) {
    if (!HIGH_STRESS_BLOCKS.has(blocks[i]) || !HIGH_STRESS_BLOCKS.has(blocks[i + 1])) {
      continue;
    }

    const flowA = level.puzzleFlow[i];
    const flowB = level.puzzleFlow[i + 1];
    if (!flowA || !flowB) {
      if (level.checkpoints.length === 0) {
        violations.push({
          blockIndex: i + 1,
          reason: `Consecutive high-stress blocks (${blocks[i]} -> ${blocks[i + 1]}) require a checkpoint between them`,
        });
      }
      continue;
    }

    const transitionLeft = flowA.zoneX[1] - 120;
    const transitionRight = flowB.zoneX[0] + 120;
    const hasCheckpointBetween = level.checkpoints.some(
      (cp) => cp.x >= transitionLeft && cp.x <= transitionRight,
    );
    if (!hasCheckpointBetween) {
      violations.push({
        blockIndex: i + 1,
        reason: `Consecutive high-stress blocks (${blocks[i]} -> ${blocks[i + 1]}) missing checkpoint in recovery zone [${transitionLeft}..${transitionRight}]`,
      });
    }

    const padSpan = flowB.zoneX[0] - flowA.zoneX[1];
    if (padSpan < ENGINE_PHYSICS.minRecoveryFlatWidth) {
      const hasSharedFlatPad = level.platforms.some((p) => {
        if (isBoundaryPlatform(p, level) || p.kind === "tunnel_roof") return false;
        const left = Math.max(p.x, flowA.zoneX[1] - 40);
        const right = Math.min(p.x + p.w, flowB.zoneX[0] + 120);
        return right - left >= ENGINE_PHYSICS.minRecoveryFlatWidth;
      });
      if (!hasSharedFlatPad) {
        violations.push({
          blockIndex: i + 1,
          reason: `Consecutive high-stress blocks (${blocks[i]} -> ${blocks[i + 1]}) lack >=${ENGINE_PHYSICS.minRecoveryFlatWidth}px flat recovery pad`,
        });
      }
    }
  }

  return violations;
}
