import {
  FOXY_H,
  FOXY_W,
  HAMSY_H,
  HAMSY_ROLL_H,
  HAMSY_W,
  type CharacterId,
  type CoopRole,
  type KinematicEnvelope,
  type LevelDef,
  type NavEdge,
  type NavSurface,
  type Rect,
} from "@hamsy/engine";
import {
  ENGINE_PHYSICS,
  computeMaxTakeoffVx,
  getLevelStaticSolids,
  simulateBodyTrajectory,
} from "./kinematics.js";
import { computeSpanHeadroom, rectsOverlap } from "./surfaces.js";

export interface SurfaceMeta {
  surface: NavSurface;
  headroom: number;
  isTunnel: boolean;
  foxyStandable: boolean;
  hamsyStandable: boolean;
  hamsyRollable: boolean;
}

export function analyzeSurfaceMeta(
  level: LevelDef,
  surfaces: NavSurface[],
): Map<string, SurfaceMeta> {
  const metaMap = new Map<string, SurfaceMeta>();
  for (const s of surfaces) {
    const { headroom, hasTunnelRoofOverhead } = computeSpanHeadroom(
      level,
      s.x,
      s.x + s.w,
      s.topY,
    );
    const isTunnel =
      hasTunnelRoofOverhead ||
      (headroom >= HAMSY_ROLL_H && headroom < HAMSY_H);
    metaMap.set(s.id, {
      surface: s,
      headroom,
      isTunnel,
      foxyStandable: headroom >= FOXY_H && s.w >= FOXY_W,
      hamsyStandable: headroom >= HAMSY_H && s.w >= HAMSY_W,
      hamsyRollable: headroom >= HAMSY_ROLL_H && s.w >= HAMSY_W,
    });
  }
  return metaMap;
}

export type RunwayMap = Map<string, { minX: number; maxX: number }>;

export function getBlockingGates(level: LevelDef, rect: Rect): string[] {
  const ids: string[] = [];
  for (const g of level.brassGates) {
    if (rectsOverlap(rect, g)) {
      ids.push(g.id);
    }
  }
  return ids;
}

export function hitsStaticPlatform(
  level: LevelDef,
  rect: Rect,
  who?: CharacterId,
): boolean {
  for (const s of getLevelStaticSolids(level, who)) {
    if (rectsOverlap(rect, s)) return true;
  }
  return false;
}

export function hitsHazard(level: LevelDef, rect: Rect): boolean {
  for (const h of level.hazards) {
    if (rectsOverlap(rect, h)) return true;
  }
  return false;
}

export function horizontalGap(a: NavSurface, b: NavSurface): number {
  if (b.x > a.x + a.w) return b.x - (a.x + a.w);
  if (a.x > b.x + b.w) return a.x - (b.x + b.w);
  return 0;
}

export function getRunwayMaxTakeoffVx(
  sa: NavSurface,
  startX: number,
  bodyW: number,
  dir: 1 | -1,
  role: CoopRole,
  env: KinematicEnvelope,
  runwayMap: RunwayMap,
): number {
  const bounds = runwayMap.get(sa.id) ?? { minX: sa.x, maxX: sa.x + sa.w };
  const runwayPx =
    dir === 1
      ? Math.max(0, startX - bounds.minX)
      : Math.max(0, bounds.maxX - (startX + bodyW));
  const groundAccel =
    role === "foxy"
      ? ENGINE_PHYSICS.foxyGroundAccel
      : ENGINE_PHYSICS.hamsyGroundAccel;
  return computeMaxTakeoffVx(env.runSpeed, groundAccel, runwayPx);
}

/**
 * Evaluates whether `role` can walk or roll between adjacent surfaces `a` -> `b`
 * at flush or small step (`<= 14px`), respecting headroom and brass gates.
 */
export function checkWalkOrRollEdge(
  level: LevelDef,
  a: SurfaceMeta,
  b: SurfaceMeta,
  role: CoopRole,
): NavEdge | null {
  const sa = a.surface;
  const sb = b.surface;
  const dy = Math.abs(sa.topY - sb.topY);
  if (dy > 14) return null;

  const gap = horizontalGap(sa, sb);
  // Allow flush (<= 6px) OR bridging across a carved brassGate (up to 28px)
  if (gap > 28) return null;

  if (role === "foxy") {
    if (!a.foxyStandable || !b.foxyStandable) return null;
  } else {
    if (!a.hamsyRollable || !b.hamsyRollable) return null;
  }

  const isRoll =
    role === "hamsy" && (a.isTunnel || b.isTunnel || !a.hamsyStandable || !b.hamsyStandable);
  const bodyH =
    role === "foxy" ? FOXY_H : isRoll ? HAMSY_ROLL_H : HAMSY_H;

  let corrLeft: number;
  let corrRight: number;
  if (sa.x + sa.w <= sb.x) {
    corrLeft = sa.x + sa.w - 2;
    corrRight = sb.x + 2;
  } else if (sb.x + sb.w <= sa.x) {
    corrLeft = sb.x + sb.w - 2;
    corrRight = sa.x + 2;
  } else {
    corrLeft = Math.max(sa.x, sb.x);
    corrRight = Math.min(sa.x + sa.w, sb.x + sb.w);
  }

  const floorY = Math.min(sa.topY, sb.topY);
  const corridorRect: Rect = {
    x: corrLeft,
    y: floorY - bodyH + 2,
    w: Math.max(4, corrRight - corrLeft),
    h: Math.max(4, bodyH - 4),
  };

  if (hitsStaticPlatform(level, corridorRect, role) || hitsHazard(level, corridorRect)) {
    return null;
  }

  const blockingGates = getBlockingGates(level, corridorRect);
  if (blockingGates.length > 1) return null;

  // If there is a gap > 6px with NO gate filling it, it's a pit/chasm — not a walk!
  if (gap > 6 && blockingGates.length === 0) {
    return null;
  }

  return {
    fromId: sa.id,
    toId: sb.id,
    role,
    kind: isRoll ? "roll_tunnel" : "walk",
    requiresMechanismId: blockingGates[0],
    cost: 1 + gap * 0.02 + dy * 0.05,
  };
}

/**
 * Evaluates clean edge drops (`fall`) from higher surface `a` onto lower surface `b`.
 */
export function checkFallEdge(
  level: LevelDef,
  a: SurfaceMeta,
  b: SurfaceMeta,
  role: CoopRole,
  env: KinematicEnvelope,
  runwayMap: RunwayMap,
): NavEdge | null {
  const sa = a.surface;
  const sb = b.surface;
  if (sb.topY <= sa.topY + 4) return null;

  if (role === "foxy") {
    if (!a.foxyStandable || !b.foxyStandable) return null;
  } else {
    if (!a.hamsyRollable || !b.hamsyRollable) return null;
  }

  const dropH = sb.topY - sa.topY;
  const maxHorizontalReach =
    Math.sqrt((2 * dropH) / ENGINE_PHYSICS.gravity) * env.runSpeed + 48;
  if (horizontalGap(sa, sb) > maxHorizontalReach) return null;

  const w = role === "foxy" ? FOXY_W : HAMSY_W;
  const h = role === "foxy" ? FOXY_H : HAMSY_H;
  const airControl =
    role === "foxy"
      ? ENGINE_PHYSICS.foxyAirControl
      : ENGINE_PHYSICS.hamsyAirControl;

  const candidates: Array<{ startX: number; edgeTakeoffX: number; dir: 1 | -1 }> = [];
  if (sb.x + sb.w > sa.x + sa.w - w) {
    candidates.push({
      startX: sa.x + sa.w,
      edgeTakeoffX: Math.max(sa.x, sa.x + sa.w - w),
      dir: 1,
    });
  }
  if (sb.x < sa.x + w) {
    candidates.push({
      startX: sa.x - w,
      edgeTakeoffX: sa.x,
      dir: -1,
    });
  }

  const speedScales = [0.15, 0.45, 0.8, 1.0];
  for (const cand of candidates) {
    const maxTakeoffVx = getRunwayMaxTakeoffVx(
      sa,
      cand.edgeTakeoffX,
      w,
      cand.dir,
      role,
      env,
      runwayMap,
    );
    for (const scale of speedScales) {
      const targetVx = cand.dir * env.runSpeed * scale;
      const vx = cand.dir * Math.min(env.runSpeed * scale, maxTakeoffVx);
      const res = simulateBodyTrajectory(level, {
        startX: cand.startX,
        startY: sa.topY - h,
        w,
        h,
        vx,
        vy: 0,
        target: sb,
        who: role,
        steerVx: targetVx,
        airControl,
        maxFrames: 160,
        minLandingOverlap: 6,
      });
      if (res.reached) {
        return {
          fromId: sa.id,
          toId: sb.id,
          role,
          kind: "fall",
          requiresMechanismId: res.gateId,
          cost: 1.5 + dropH * 0.005,
        };
      }
    }
  }

  return null;
}

export { checkJumpEdge, checkShadowDashEdge } from "./trajectories_jump.js";
export { checkFoxTossEdge, checkAcornJetpackEdge } from "./trajectories_coop.js";
export { buildBirdRopeEdges } from "./trajectories_rope.js";
