import {
  FOXY_H,
  FOXY_W,
  HAMSY_H,
  HAMSY_W,
  type CoopRole,
  type KinematicEnvelope,
  type LevelDef,
  type NavEdge,
  type Rect,
} from "@hamsy/engine";
import {
  ENGINE_PHYSICS,
  getLevelStaticSolids,
  simulateBodyTrajectory,
  simulateParabolicArc,
} from "./kinematics.js";
import { clamp } from "./surfaces.js";
import {
  getRunwayMaxTakeoffVx,
  horizontalGap,
  type RunwayMap,
  type SurfaceMeta,
} from "./trajectories.js";

/**
 * Evaluates physics-verified parabolic jump arcs (`jump`) from surface `a` to surface `b`
 * using `simulateParabolicArc` and discrete 60Hz `moveAndCollide` trajectories.
 */
export function checkJumpEdge(
  level: LevelDef,
  a: SurfaceMeta,
  b: SurfaceMeta,
  role: CoopRole,
  env: KinematicEnvelope,
  runwayMap: RunwayMap,
): NavEdge | null {
  const sa = a.surface;
  const sb = b.surface;

  if (role === "foxy") {
    if (!a.foxyStandable || !b.foxyStandable) return null;
  } else {
    if (!a.hamsyStandable || !b.hamsyStandable) return null;
  }

  const rise = sa.topY - sb.topY;
  if (rise > env.maxJumpHeight + 1.5) return null;

  const gap = horizontalGap(sa, sb);
  const dropBonus =
    rise < 0 ? Math.sqrt((-2 * rise) / ENGINE_PHYSICS.gravity) * env.runSpeed : 0;
  if (gap > env.maxJumpDistance + dropBonus + 24) return null;

  const w = role === "foxy" ? FOXY_W : HAMSY_W;
  const h = role === "foxy" ? FOXY_H : HAMSY_H;
  const airControl =
    role === "foxy"
      ? ENGINE_PHYSICS.foxyAirControl
      : ENGINE_PHYSICS.hamsyAirControl;

  const staticSolids = getLevelStaticSolids(level, role);
  const targetRect: Rect = { x: sb.x, y: sb.topY, w: sb.w, h: 16 };

  const minTakeoffX = sa.x;
  const maxTakeoffX = Math.max(sa.x, sa.x + sa.w - w);

  const takeoffPairs: Array<{ startX: number; dir: 1 | -1 }> = [];
  const pushTakeoff = (rawX: number, dir: 1 | -1): void => {
    const sx = clamp(rawX, minTakeoffX, maxTakeoffX);
    if (!takeoffPairs.some((t) => Math.abs(t.startX - sx) < 3 && t.dir === dir)) {
      takeoffPairs.push({ startX: sx, dir });
    }
  };

  if (sb.x + sb.w > sa.x) {
    pushTakeoff(maxTakeoffX, 1);
    if (sb.x - w - 4 >= minTakeoffX && sb.x - w - 4 <= maxTakeoffX) {
      pushTakeoff(sb.x - w - 4, 1);
    }
    if (sb.x - w * 0.5 >= minTakeoffX && sb.x - w * 0.5 <= maxTakeoffX) {
      pushTakeoff(sb.x - w * 0.5, 1);
    }
  }
  if (sb.x < sa.x + sa.w) {
    pushTakeoff(minTakeoffX, -1);
    if (sb.x + sb.w + 4 >= minTakeoffX && sb.x + sb.w + 4 <= maxTakeoffX) {
      pushTakeoff(sb.x + sb.w + 4, -1);
    }
    if (sb.x + sb.w - w * 0.5 >= minTakeoffX && sb.x + sb.w - w * 0.5 <= maxTakeoffX) {
      pushTakeoff(sb.x + sb.w - w * 0.5, -1);
    }
  }

  const speedFractions = [1.0, 0.72, 0.45];
  for (const { startX, dir } of takeoffPairs) {
    const maxTakeoffVx = getRunwayMaxTakeoffVx(
      sa,
      startX,
      w,
      dir,
      role,
      env,
      runwayMap,
    );
    for (const frac of speedFractions) {
      const targetVx = dir * env.runSpeed * frac;
      const vx = dir * Math.min(env.runSpeed * frac, maxTakeoffVx);
      const quick = simulateParabolicArc({
        startX,
        startY: sa.topY - h,
        w,
        h,
        vx,
        vy: env.jumpVy,
        targetRect,
        solids: [...staticSolids, ...level.brassGates],
        hazards: level.hazards,
        gravity: env.gravity,
        maxFrames: 140,
        airAccelX: airControl,
        targetVx,
      });
      if (quick.reached) {
        const lastPt = quick.points[quick.points.length - 1];
        const overlap =
          Math.min(lastPt.x + w, sb.x + sb.w) - Math.max(lastPt.x, sb.x);
        if (overlap >= Math.min(8, sb.w * 0.45)) {
          return {
            fromId: sa.id,
            toId: sb.id,
            role,
            kind: "jump",
            cost: 2 + Math.max(0, rise) * 0.015 + gap * 0.01,
          };
        }
      }
    }
  }

  // Fallback to full 60Hz `moveAndCollide` simulation (handles delayed-steer vertical step climbs & gated jumps)
  const takeoffRunways = takeoffPairs.map(({ startX, dir }) => ({
    startX,
    dir,
    maxTakeoffVx: getRunwayMaxTakeoffVx(sa, startX, w, dir, role, env, runwayMap),
  }));

  const runJumpSim = (
    startX: number,
    vx: number,
    steerVx: number,
    delayedSteer: boolean,
    releaseJumpFrame?: number,
  ): NavEdge | null => {
    const res = simulateBodyTrajectory(level, {
      startX,
      startY: sa.topY - h,
      w,
      h,
      vx,
      vy: env.jumpVy,
      target: sb,
      who: role,
      steerVx,
      airControl,
      delayedSteer,
      releaseJumpFrame,
      maxFrames: 140,
      minLandingOverlap: 8,
    });
    if (!res.reached) return null;
    return {
      fromId: sa.id,
      toId: sb.id,
      role,
      kind: "jump",
      requiresMechanismId: res.gateId,
      cost: 2 + Math.max(0, rise) * 0.015 + gap * 0.01,
    };
  };

  for (const { startX, dir, maxTakeoffVx } of takeoffRunways) {
    const configs: Array<{ vx: number; steerVx: number; delayed: boolean }> = [
      {
        vx: dir * Math.min(env.runSpeed, maxTakeoffVx),
        steerVx: dir * env.runSpeed,
        delayed: false,
      },
      {
        vx: dir * Math.min(env.runSpeed * 0.6, maxTakeoffVx),
        steerVx: dir * env.runSpeed * 0.6,
        delayed: false,
      },
    ];
    if (rise > 14) {
      configs.push({
        vx: 0,
        steerVx: dir * env.runSpeed * 0.85,
        delayed: true,
      });
    }

    for (const cfg of configs) {
      const edge = runJumpSim(startX, cfg.vx, cfg.steerVx, cfg.delayed);
      if (edge) return edge;
    }
  }

  // Short-hop (`releaseJumpFrame`) fallback matching `engine.ts` jump-release cut under low ceilings
  if (rise >= -10 && rise <= 52) {
    for (const { startX, dir, maxTakeoffVx } of takeoffRunways) {
      for (const releaseJumpFrame of [7, 8, 10, 14]) {
        for (const frac of [1.0, 0.72]) {
          const edge = runJumpSim(
            startX,
            dir * Math.min(env.runSpeed * frac, maxTakeoffVx),
            dir * env.runSpeed * frac,
            false,
            releaseJumpFrame,
          );
          if (edge) return edge;
        }
      }
    }
  }

  return null;
}

/**
 * Evaluates Foxy-only Jump + Mid-Air Shadow Dash (`shadow_dash`) across horizontal chasms
 * up to Foxy's realistic Jump+Dash reach (strictly incapable of crossing wider Bird-Rope chasms!).
 */
export function checkShadowDashEdge(
  level: LevelDef,
  a: SurfaceMeta,
  b: SurfaceMeta,
  foxyEnv: KinematicEnvelope,
  runwayMap: RunwayMap,
): NavEdge | null {
  if (!a.foxyStandable || !b.foxyStandable) return null;

  const sa = a.surface;
  const sb = b.surface;
  const gap = horizontalGap(sa, sb);
  if (gap < 40) return null;

  const rise = sa.topY - sb.topY;
  if (rise > foxyEnv.maxJumpHeight) return null;

  // Realistic flat jump+dash ceiling (strictly below 260px impossible chasms & 270-325px bird-rope chasms)
  const dropExtra = rise < 0 ? Math.min(28, Math.abs(rise) * 0.15) : 0;
  const uphillPenalty = rise > 0 ? rise * 1.4 : 0;
  const maxAllowedDashGap =
    Math.min((foxyEnv.maxDashDistance ?? 263) - 18, 245) +
    dropExtra -
    uphillPenalty;
  if (gap > maxAllowedDashGap) return null;

  const dir: 1 | -1 = sb.x >= sa.x + sa.w ? 1 : -1;
  // Launch with Foxy's full body grounded on the takeoff ledge (no artificial coyote cheat)
  const startX = dir === 1 ? sa.x + sa.w - FOXY_W : sa.x;
  if (startX < sa.x || startX + FOXY_W > sa.x + sa.w) return null;

  const maxTakeoffVx = getRunwayMaxTakeoffVx(
    sa,
    startX,
    FOXY_W,
    dir,
    "foxy",
    foxyEnv,
    runwayMap,
  );

  const res = simulateBodyTrajectory(level, {
    startX,
    startY: sa.topY - FOXY_H,
    w: FOXY_W,
    h: FOXY_H,
    vx: dir * Math.min(foxyEnv.runSpeed, maxTakeoffVx),
    vy: foxyEnv.jumpVy,
    target: sb,
    who: "foxy",
    airDashDir: dir,
    maxFrames: 160,
    minLandingOverlap: 10,
  });

  if (!res.reached) return null;

  return {
    fromId: sa.id,
    toId: sb.id,
    role: "foxy",
    kind: "shadow_dash",
    requiresMechanismId: res.gateId,
    cost: 3 + gap * 0.01,
  };
}
