import { stepGame, createLevelState } from "../engine.js";
import { ACT1_LEVELS } from "../levels/act1.js";
import { BIRD_ROPE_CONFIG } from "../props/bird_rope.js";
import { FUEL_NUT_CONFIG } from "../props/fuel_nut.js";
import {
  FIXED_DT,
  FOXY_H,
  FOXY_W,
  HAMSY_H,
  HAMSY_ROLL_H,
  HAMSY_W,
  VIEW_H,
  VIEW_W,
  emptyInput,
  type GameState,
  type LevelDef,
  type Platform,
  type Rect,
} from "../types.js";
import {
  ENGINE_PHYSICS,
  checkHeadroomClearance,
  computeFoxyEnvelope,
  computeHamsyEnvelope,
  simulateParabolicArc,
  validateLockAndKeyGraph,
} from "./kinematics.js";
import type {
  CoopRole,
  KinematicEnvelope,
  NavEdge,
  NavSurface,
  SolverReport,
  SolverStepTrace,
} from "./types.js";

const MIN_SURFACE_SEGMENT_W = 12;
const PROP_ATTACH_MAX_DY = 28;
const MAX_SOLVER_STATES = 150_000;

function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function isExcludedBoundaryOrLintel(p: Platform, level: LevelDef): boolean {
  // Left boundary wall
  if (p.x === 0 && p.w <= 24) return true;
  // Right boundary wall
  if (p.x >= level.worldWidth - 24) return true;
  // World ceiling
  if (p.y === 0) return true;
  // Archway lintels hanging from top ceiling
  if (p.y <= 24) return true;
  // Thin vertical blocker walls (non-walkable divider walls)
  if (p.w <= 20 && p.h >= 48) return true;
  return false;
}

interface Interval {
  x0: number;
  x1: number;
}

/**
 * Computes minimum vertical headroom (px) directly above horizontal span `[x0, x1]` at `topY`
 * against all solid platforms in `level.platforms`.
 */
function computeSpanHeadroom(
  level: LevelDef,
  x0: number,
  x1: number,
  topY: number,
  ignorePlatform?: Platform,
): { headroom: number; hasTunnelRoofOverhead: boolean } {
  let minGap = topY;
  let hasTunnelRoofOverhead = false;
  const insetLeft = x0 + 1;
  const insetRight = x1 - 1;
  if (insetRight <= insetLeft) {
    return { headroom: topY, hasTunnelRoofOverhead: false };
  }

  for (const p of level.platforms) {
    if (p === ignorePlatform) continue;
    const pBottom = p.y + p.h;
    if (pBottom > topY - 1) continue;
    if (p.x < insetRight && p.x + p.w > insetLeft) {
      const gap = topY - pBottom;
      if (gap < minGap) {
        minGap = gap;
      }
      if (
        p.kind === "tunnel_roof" &&
        gap >= HAMSY_ROLL_H &&
        gap <= 38
      ) {
        hasTunnelRoofOverhead = true;
      }
    }
  }

  return { headroom: minGap, hasTunnelRoofOverhead };
}

/**
 * Splits a horizontal platform segment `[x0, x1]` at `topY` around:
 * - Solid walls resting on/blocking the surface (carved out)
 * - Brass gates standing on the surface (carved out so edges crossing them carry `requiresMechanismId`)
 * - Overhead low clearances `< FOXY_H` (split into distinct open vs tunnel/low-ceiling segments)
 */
function splitSurfaceSegments(
  level: LevelDef,
  x0: number,
  x1: number,
  topY: number,
  sourcePlatform?: Platform,
): Interval[] {
  const carved: Interval[] = [];
  const splits = new Set<number>([x0, x1]);

  for (const other of level.platforms) {
    if (other === sourcePlatform) continue;
    if (other.x >= x1 || other.x + other.w <= x0) continue;

    const otherBottom = other.y + other.h;
    // Solid block physically sitting on or intersecting the walkable plane (clearance < HAMSY_ROLL_H)
    if (other.y < topY && otherBottom > topY - HAMSY_ROLL_H) {
      const cx0 = clamp(other.x, x0, x1);
      const cx1 = clamp(other.x + other.w, x0, x1);
      if (cx1 > cx0) {
        carved.push({ x0: cx0, x1: cx1 });
      }
      continue;
    }

    // Overhead clearance transition (< FOXY_H): tunnel_roof (22..34px), low stone ceilings, low steps
    if (otherBottom <= topY - HAMSY_ROLL_H && topY - otherBottom < FOXY_H) {
      splits.add(clamp(other.x, x0, x1));
      splits.add(clamp(other.x + other.w, x0, x1));
    }
  }

  // Carve out BrassGate footprints standing directly on this surface
  for (const gate of level.brassGates) {
    if (gate.x >= x1 || gate.x + gate.w <= x0) continue;
    const gateBottom = gate.y + gate.h;
    if (gate.y < topY && gateBottom >= topY - 4) {
      const gx0 = clamp(gate.x, x0, x1);
      const gx1 = clamp(gate.x + gate.w, x0, x1);
      if (gx1 > gx0) {
        carved.push({ x0: gx0, x1: gx1 });
      }
    }
  }

  // Merge carved intervals
  carved.sort((a, b) => a.x0 - b.x0);
  const mergedCarved: Interval[] = [];
  for (const c of carved) {
    const prev = mergedCarved[mergedCarved.length - 1];
    if (prev && c.x0 <= prev.x1) {
      prev.x1 = Math.max(prev.x1, c.x1);
    } else {
      mergedCarved.push({ ...c });
    }
  }

  // Subtract carved intervals from [x0, x1]
  const openIntervals: Interval[] = [];
  let cursor = x0;
  for (const c of mergedCarved) {
    if (c.x0 > cursor) {
      openIntervals.push({ x0: cursor, x1: c.x0 });
    }
    cursor = Math.max(cursor, c.x1);
  }
  if (cursor < x1) {
    openIntervals.push({ x0: cursor, x1 });
  }

  // Subdivide each open interval by overhead clearance split points
  const sortedSplits = [...splits].sort((a, b) => a - b);
  const result: Interval[] = [];
  for (const iv of openIntervals) {
    const pts: number[] = [iv.x0];
    for (const sp of sortedSplits) {
      if (sp > iv.x0 && sp < iv.x1) pts.push(sp);
    }
    pts.push(iv.x1);

    for (let i = 0; i + 1 < pts.length; i += 1) {
      const segX0 = pts[i];
      const segX1 = pts[i + 1];
      if (segX1 - segX0 < MIN_SURFACE_SEGMENT_W) continue;
      const { headroom } = computeSpanHeadroom(
        level,
        segX0,
        segX1,
        topY,
        sourcePlatform,
      );
      if (headroom < HAMSY_ROLL_H) continue;
      result.push({ x0: segX0, x1: segX1 });
    }
  }

  return result;
}

/**
 * Extracts every walkable top surface from `level.platforms` and `level.gearBridges`,
 * splits tunnel/low-ceiling and gate-divided segments cleanly, and attaches valves,
 * plates, fuel nuts, and exit gate flags to the surface directly beneath each prop.
 */
export function discretizeLevelSurfaces(level: LevelDef): NavSurface[] {
  const surfaces: NavSurface[] = [];

  for (let i = 0; i < level.platforms.length; i += 1) {
    const p = level.platforms[i];
    if (isExcludedBoundaryOrLintel(p, level)) continue;

    const segments = splitSurfaceSegments(level, p.x, p.x + p.w, p.y, p);
    for (let sIdx = 0; sIdx < segments.length; sIdx += 1) {
      const seg = segments[sIdx];
      const id =
        segments.length === 1 ? `plat-${i}` : `plat-${i}-s${sIdx}`;
      surfaces.push({
        id,
        x: seg.x0,
        y: p.y,
        w: seg.x1 - seg.x0,
        topY: p.y,
        sourceKind: "platform",
        valveIds: [],
        plateIds: [],
        fuelNutIds: [],
        hasExitGate: false,
      });
    }
  }

  for (const bridge of level.gearBridges) {
    const requiresControlId =
      !bridge.defaultExtended && bridge.controlledBy.length > 0
        ? bridge.id
        : undefined;
    surfaces.push({
      id: `bridge-${bridge.id}`,
      x: bridge.x,
      y: bridge.y,
      w: bridge.w,
      topY: bridge.y,
      sourceKind: "bridge",
      requiresControlId,
      valveIds: [],
      plateIds: [],
      fuelNutIds: [],
      hasExitGate: false,
    });
  }

  // Attach valves/levers to the surface directly beneath them
  for (const v of level.valves) {
    let best: NavSurface | null = null;
    let bestScore = Number.POSITIVE_INFINITY;
    for (const s of surfaces) {
      const dy = Math.abs(s.topY - v.y);
      if (dy > PROP_ATTACH_MAX_DY) continue;
      if (v.x < s.x - 8 || v.x > s.x + s.w + 8) continue;
      const dxPenalty =
        v.x >= s.x && v.x <= s.x + s.w
          ? 0
          : Math.min(Math.abs(v.x - s.x), Math.abs(v.x - (s.x + s.w))) + 20;
      const score = dy + dxPenalty;
      if (score < bestScore) {
        bestScore = score;
        best = s;
      }
    }
    if (best) {
      best.valveIds.push(v.id);
    }
  }

  // Attach pressure plates to the surface directly beneath them
  for (const plate of level.plates) {
    const plateBottom = plate.y + plate.h;
    const plateCenter = plate.x + plate.w / 2;
    let best: NavSurface | null = null;
    let bestScore = Number.POSITIVE_INFINITY;
    for (const s of surfaces) {
      const dy = Math.abs(s.topY - plateBottom);
      if (dy > PROP_ATTACH_MAX_DY) continue;
      if (plate.x + plate.w <= s.x || plate.x >= s.x + s.w) continue;
      const containsCenter = plateCenter >= s.x && plateCenter <= s.x + s.w;
      const score = dy + (containsCenter ? 0 : 15);
      if (score < bestScore) {
        bestScore = score;
        best = s;
      }
    }
    if (best) {
      best.plateIds.push(plate.id);
    }
  }

  // Attach Fuel Acorn Nuts to the surface directly beneath them
  for (const nut of level.fuelNuts) {
    let best: NavSurface | null = null;
    let bestScore = Number.POSITIVE_INFINITY;
    for (const s of surfaces) {
      // Floor must be at or below the nut (within <= 28px)
      const dy = s.topY - nut.y;
      if (dy < -8 || dy > PROP_ATTACH_MAX_DY) continue;
      if (nut.x < s.x - 8 || nut.x > s.x + s.w + 8) continue;
      const dxPenalty =
        nut.x >= s.x && nut.x <= s.x + s.w
          ? 0
          : Math.min(Math.abs(nut.x - s.x), Math.abs(nut.x - (s.x + s.w))) + 20;
      const score = Math.abs(dy) + dxPenalty;
      if (score < bestScore) {
        bestScore = score;
        best = s;
      }
    }
    if (best) {
      best.fuelNutIds.push(nut.id);
    }
  }

  // Attach exitGate flag to walkable surface directly beneath the 2P exit archway
  const eg = level.exitGate;
  const egBottom = eg.y + eg.h;
  for (const s of surfaces) {
    if (eg.x + eg.w <= s.x || eg.x >= s.x + s.w) continue;
    if (Math.abs(s.topY - egBottom) <= PROP_ATTACH_MAX_DY) {
      const { headroom } = computeSpanHeadroom(level, s.x, s.x + s.w, s.topY);
      if (headroom >= FOXY_H) {
        s.hasExitGate = true;
      }
    }
  }

  return surfaces;
}

interface SurfaceMeta {
  surface: NavSurface;
  headroom: number;
  isTunnel: boolean;
  foxyStandable: boolean;
  hamsyStandable: boolean;
  hamsyRollable: boolean;
}

function analyzeSurfaceMeta(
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
      foxyStandable: headroom >= FOXY_H && s.w >= 16,
      hamsyStandable: headroom >= HAMSY_H && s.w >= MIN_SURFACE_SEGMENT_W,
      hamsyRollable: headroom >= HAMSY_ROLL_H && s.w >= MIN_SURFACE_SEGMENT_W,
    });
  }
  return metaMap;
}

function getBlockingGates(level: LevelDef, rect: Rect): string[] {
  const ids: string[] = [];
  for (const g of level.brassGates) {
    if (rectsOverlap(rect, g)) {
      ids.push(g.id);
    }
  }
  return ids;
}

function hitsStaticPlatform(level: LevelDef, rect: Rect): boolean {
  for (const p of level.platforms) {
    if (rectsOverlap(rect, p)) return true;
  }
  return false;
}

function hitsHazard(level: LevelDef, rect: Rect): boolean {
  for (const h of level.hazards) {
    if (rectsOverlap(rect, h)) return true;
  }
  return false;
}

interface SimOutcome {
  reached: boolean;
  gateId?: string;
}

/**
 * Simulates a discrete 60Hz Euler trajectory matching `engine.ts` `moveAndCollide`
 * (X-then-Y axis resolution) against static platforms, hazards, and brass gates,
 * supporting regular jumps, delayed-steer vertical step climbs, falls, air-dashes,
 * Fox Toss arcs, Bird-Rope pendulum releases, and Acorn Nut-Jetpack climbs.
 */
function simulateBodyTrajectory(
  level: LevelDef,
  opts: {
    startX: number;
    startY: number;
    w: number;
    h: number;
    vx: number;
    vy: number;
    target: NavSurface;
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
  },
): SimOutcome {
  const {
    w,
    h,
    target,
    maxFrames = 170,
    steerVx,
    airControl = 12,
    delayedSteer = false,
    airDashDir,
    jetpackSteerDir,
    minLandingOverlap = 6,
  } = opts;

  let x = opts.startX;
  let y = opts.startY;
  let vx = opts.vx;
  let vy = opts.vy;

  // Reject starting inside solid geometry or hazards
  const startRect: Rect = { x, y, w, h };
  if (hitsStaticPlatform(level, startRect) || hitsHazard(level, startRect)) {
    return { reached: false };
  }

  let dashUsed = false;
  let dashTimer = 0;
  let jetpackFuel = jetpackSteerDir !== undefined ? 1 : 0;
  const crossedGates = new Set<string>();
  const targetMinX = target.x;
  const targetMaxX = target.x + target.w;

  for (let frame = 0; frame < maxFrames; frame += 1) {
    // Update velocity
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
        // Gently hold X clear of overhang while ascending, steer once close to height
        const targetVx =
          y + h <= target.topY + 26
            ? jetpackSteerDir * ENGINE_PHYSICS.hamsyRunSpeed
            : 0;
        vx += (targetVx - vx) * Math.min(1, FIXED_DT * 14);
      } else {
        const targetVx = jetpackSteerDir * ENGINE_PHYSICS.hamsyRunSpeed;
        vx += (targetVx - vx) * Math.min(1, FIXED_DT * 14);
        vy = Math.min(
          ENGINE_PHYSICS.maxFall,
          vy + ENGINE_PHYSICS.gravity * FIXED_DT,
        );
      }
    } else if (airDashDir !== undefined) {
      // Trigger Foxy's single mid-air Shadow Dash right at jump apex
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
      vy = Math.min(
        ENGINE_PHYSICS.maxFall,
        vy + ENGINE_PHYSICS.gravity * FIXED_DT,
      );
    }

    // Move X + resolve solid platform walls
    x += vx * FIXED_DT;
    const bodyX: Rect = { x, y, w, h };
    if (hitsHazard(level, bodyX)) return { reached: false };
    for (const gId of getBlockingGates(level, bodyX)) {
      crossedGates.add(gId);
      if (crossedGates.size > 1) return { reached: false };
    }
    for (const p of level.platforms) {
      if (rectsOverlap(bodyX, p)) {
        if (vx > 0) x = p.x - w;
        else if (vx < 0) x = p.x + p.w;
        vx = 0;
        bodyX.x = x;
      }
    }

    // Move Y + check target landing + resolve solid ceilings/floors
    const prevBottom = y + h;
    y += vy * FIXED_DT;
    const bodyY: Rect = { x, y, w, h };

    if (hitsHazard(level, bodyY)) return { reached: false };
    for (const gId of getBlockingGates(level, bodyY)) {
      crossedGates.add(gId);
      if (crossedGates.size > 1) return { reached: false };
    }

    // Check clean landing on target surface (handles both platforms and retractable bridges!)
    const overlapW = Math.min(x + w, targetMaxX) - Math.max(x, targetMinX);
    if (
      vy >= 0 &&
      overlapW >= Math.min(minLandingOverlap, target.w * 0.5) &&
      prevBottom <= target.topY + 6 &&
      y + h >= target.topY
    ) {
      const landedRect: Rect = { x, y: target.topY - h, w, h };
      if (
        !hitsStaticPlatform(level, landedRect) &&
        !hitsHazard(level, landedRect)
      ) {
        const gateId =
          crossedGates.size === 1 ? [...crossedGates][0] : undefined;
        return { reached: true, gateId };
      }
    }

    let hitFloor = false;
    for (const p of level.platforms) {
      if (rectsOverlap(bodyY, p)) {
        if (vy > 0) {
          y = p.y - h;
          vy = 0;
          hitFloor = true;
        } else if (vy < 0) {
          y = p.y + p.h;
          vy = 0;
        }
        bodyY.y = y;
      }
    }

    if (hitFloor) {
      // Landed on some other floor without reaching target
      return { reached: false };
    }

    if (y > level.worldHeight + 40 || x < -50 || x > level.worldWidth + 50) {
      return { reached: false };
    }
  }

  return { reached: false };
}

function horizontalGap(a: NavSurface, b: NavSurface): number {
  if (b.x > a.x + a.w) return b.x - (a.x + a.w);
  if (a.x > b.x + b.w) return a.x - (b.x + b.w);
  return 0;
}

/**
 * Evaluates whether `role` can walk or roll between adjacent surfaces `a` -> `b`
 * at flush or small step (`<= 14px`), respecting headroom and brass gates.
 */
function checkWalkOrRollEdge(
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

  // Compute transition corridor rectangle between `sa` and `sb`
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

  if (hitsStaticPlatform(level, corridorRect) || hitsHazard(level, corridorRect)) {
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
function checkFallEdge(
  level: LevelDef,
  a: SurfaceMeta,
  b: SurfaceMeta,
  role: CoopRole,
  env: KinematicEnvelope,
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

  // Candidate edge drops: off right edge (moving right) and off left edge (moving left)
  const candidates: Array<{ startX: number; dir: 1 | -1 }> = [];
  if (sb.x + sb.w > sa.x + sa.w - w) {
    candidates.push({ startX: sa.x + sa.w - w * 0.45, dir: 1 });
  }
  if (sb.x < sa.x + w) {
    candidates.push({ startX: sa.x - w * 0.55, dir: -1 });
  }

  const speedScales = [0.15, 0.45, 0.8, 1.0];
  for (const cand of candidates) {
    for (const scale of speedScales) {
      const vx = cand.dir * env.runSpeed * scale;
      const res = simulateBodyTrajectory(level, {
        startX: cand.startX,
        startY: sa.topY - h,
        w,
        h,
        vx,
        vy: 0,
        target: sb,
        steerVx: vx,
        airControl: 8,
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

/**
 * Evaluates physics-verified parabolic jump arcs (`jump`) from surface `a` to surface `b`
 * using `simulateParabolicArc` and discrete 60Hz `moveAndCollide` trajectories.
 */
function checkJumpEdge(
  level: LevelDef,
  a: SurfaceMeta,
  b: SurfaceMeta,
  role: CoopRole,
  env: KinematicEnvelope,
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
  const dropBonus = rise < 0 ? Math.sqrt((-2 * rise) / ENGINE_PHYSICS.gravity) * env.runSpeed : 0;
  if (gap > env.maxJumpDistance + dropBonus + 24) return null;

  const w = role === "foxy" ? FOXY_W : HAMSY_W;
  const h = role === "foxy" ? FOXY_H : HAMSY_H;

  // Quick unobstructed parabolic check via `simulateParabolicArc` for direct flat/rising jumps
  const solidsNoGates: Rect[] = level.platforms;
  const targetRect: Rect = { x: sb.x, y: sb.topY, w: sb.w, h: 16 };

  // Build candidate takeoff X positions on `sa`
  const minTakeoffX = sa.x;
  const maxTakeoffX = Math.max(sa.x, sa.x + sa.w - w);

  const takeoffPairs: Array<{ startX: number; dir: 1 | -1 }> = [];
  const pushTakeoff = (rawX: number, dir: 1 | -1): void => {
    const sx = clamp(rawX, minTakeoffX, maxTakeoffX);
    if (!takeoffPairs.some((t) => Math.abs(t.startX - sx) < 3 && t.dir === dir)) {
      takeoffPairs.push({ startX: sx, dir });
    }
  };

  // Approach from left toward `sb`
  if (sb.x + sb.w > sa.x) {
    pushTakeoff(maxTakeoffX, 1);
    if (sb.x - w - 4 >= minTakeoffX && sb.x - w - 4 <= maxTakeoffX) {
      pushTakeoff(sb.x - w - 4, 1);
    }
    if (sb.x - w * 0.5 >= minTakeoffX && sb.x - w * 0.5 <= maxTakeoffX) {
      pushTakeoff(sb.x - w * 0.5, 1);
    }
  }
  // Approach from right toward `sb`
  if (sb.x < sa.x + sa.w) {
    pushTakeoff(minTakeoffX, -1);
    if (sb.x + sb.w + 4 >= minTakeoffX && sb.x + sb.w + 4 <= maxTakeoffX) {
      pushTakeoff(sb.x + sb.w + 4, -1);
    }
    if (sb.x + sb.w - w * 0.5 >= minTakeoffX && sb.x + sb.w - w * 0.5 <= maxTakeoffX) {
      pushTakeoff(sb.x + sb.w - w * 0.5, -1);
    }
  }

  // First try direct `simulateParabolicArc` (from kinematics.ts) when no gates are nearby
  const speedFractions = [1.0, 0.72, 0.45];
  for (const { startX, dir } of takeoffPairs) {
    for (const frac of speedFractions) {
      const vx = dir * env.runSpeed * frac;
      const quick = simulateParabolicArc({
        startX,
        startY: sa.topY - h,
        w,
        h,
        vx,
        vy: env.jumpVy,
        targetRect,
        solids: [...solidsNoGates, ...level.brassGates],
        hazards: level.hazards,
        gravity: env.gravity,
        maxFrames: 140,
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
  for (const { startX, dir } of takeoffPairs) {
    const configs: Array<{ vx: number; steerVx: number; delayed: boolean }> = [
      { vx: dir * env.runSpeed, steerVx: dir * env.runSpeed, delayed: false },
      { vx: dir * env.runSpeed * 0.6, steerVx: dir * env.runSpeed * 0.6, delayed: false },
    ];
    if (rise > 14) {
      configs.push({
        vx: 0,
        steerVx: dir * env.runSpeed * 0.85,
        delayed: true,
      });
    }

    for (const cfg of configs) {
      const res = simulateBodyTrajectory(level, {
        startX,
        startY: sa.topY - h,
        w,
        h,
        vx: cfg.vx,
        vy: env.jumpVy,
        target: sb,
        steerVx: cfg.steerVx,
        airControl: role === "foxy" ? 9 : 14,
        delayedSteer: cfg.delayed,
        maxFrames: 140,
        minLandingOverlap: 8,
      });
      if (res.reached) {
        return {
          fromId: sa.id,
          toId: sb.id,
          role,
          kind: "jump",
          requiresMechanismId: res.gateId,
          cost: 2 + Math.max(0, rise) * 0.015 + gap * 0.01,
        };
      }
    }
  }

  return null;
}

/**
 * Evaluates Foxy-only Jump + Mid-Air Shadow Dash (`shadow_dash`) across horizontal chasms
 * up to Foxy's realistic Jump+Dash reach (strictly incapable of crossing wider Bird-Rope chasms!).
 */
function checkShadowDashEdge(
  level: LevelDef,
  a: SurfaceMeta,
  b: SurfaceMeta,
  foxyEnv: KinematicEnvelope,
): NavEdge | null {
  if (!a.foxyStandable || !b.foxyStandable) return null;

  const sa = a.surface;
  const sb = b.surface;
  const gap = horizontalGap(sa, sb);
  // Only consider genuine horizontal gaps where Shadow Dash is meaningful
  if (gap < 40) return null;

  const rise = sa.topY - sb.topY;
  if (rise > foxyEnv.maxJumpHeight) return null;

  // Realistic flat jump+dash ceiling (strictly below 260px impossible chasms & 270-325px bird-rope chasms)
  const dropExtra =
    rise < 0 ? Math.min(28, Math.abs(rise) * 0.15) : 0;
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

  const res = simulateBodyTrajectory(level, {
    startX,
    startY: sa.topY - FOXY_H,
    w: FOXY_W,
    h: FOXY_H,
    vx: dir * foxyEnv.runSpeed,
    vy: foxyEnv.jumpVy,
    target: sb,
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

/**
 * Evaluates Hamsy-only Fox Toss (`fox_toss`, `requiresPartnerOnSurface: true`),
 * matching `engine.ts` (`h.y = f.y - h.h - 2`, `vx = facing * 205`, `vy = -480`).
 */
function checkFoxTossEdge(
  level: LevelDef,
  a: SurfaceMeta,
  b: SurfaceMeta,
  foxyEnv: KinematicEnvelope,
): NavEdge | null {
  // Foxy must be able to stand on `a`, and Hamsy must be able to stand on `a` and `b`
  if (!a.foxyStandable || !a.hamsyStandable || !b.hamsyStandable) return null;

  const sa = a.surface;
  const sb = b.surface;
  const rise = sa.topY - sb.topY;
  // Fox Toss is for high ledges above normal Hamsy jump and within Fox Toss envelope (~174px max)
  if (rise < 40 || rise > Math.min(foxyEnv.foxTossHeight ?? 174, 174)) {
    return null;
  }

  if (horizontalGap(sa, sb) > 190) return null;

  const launchY = sa.topY - FOXY_H - HAMSY_H - 2;
  const minFoxyX = sa.x;
  const maxFoxyX = sa.x + sa.w - FOXY_W;
  if (maxFoxyX < minFoxyX) return null;

  // Sample Foxy standing positions on `a` to toss Hamsy right or left onto `b`
  const tossOffsets = [105, 78, 52, 28, 8];
  const candidates: Array<{ foxyX: number; dir: 1 | -1 }> = [];
  for (const off of tossOffsets) {
    const leftSideX = clamp(sb.x - off, minFoxyX, maxFoxyX);
    candidates.push({ foxyX: leftSideX, dir: 1 });
    const rightSideX = clamp(sb.x + sb.w + off - FOXY_W, minFoxyX, maxFoxyX);
    candidates.push({ foxyX: rightSideX, dir: -1 });
  }

  const steerScales = [1.0, 0.7, 0.4];
  for (const cand of candidates) {
    // Confirm Foxy's standing box is unobstructed
    const foxyRect: Rect = {
      x: cand.foxyX,
      y: sa.topY - FOXY_H,
      w: FOXY_W,
      h: FOXY_H,
    };
    if (hitsStaticPlatform(level, foxyRect)) continue;

    const startX = cand.foxyX + (FOXY_W - HAMSY_W) / 2;
    for (const scale of steerScales) {
      const res = simulateBodyTrajectory(level, {
        startX,
        startY: launchY,
        w: HAMSY_W,
        h: HAMSY_H,
        vx: cand.dir * ENGINE_PHYSICS.foxTossVx,
        vy: ENGINE_PHYSICS.foxTossVy,
        target: sb,
        steerVx: cand.dir * ENGINE_PHYSICS.hamsyRunSpeed * scale,
        airControl: 10,
        maxFrames: 150,
        minLandingOverlap: 8,
      });
      if (res.reached) {
        return {
          fromId: sa.id,
          toId: sb.id,
          role: "hamsy",
          kind: "fox_toss",
          requiresPartnerOnSurface: true,
          requiresMechanismId: res.gateId,
          cost: 3.5 + rise * 0.01,
        };
      }
    }
  }

  return null;
}

/**
 * Evaluates Hamsy-only Acorn Nut-Jetpack climbs (`acorn_jetpack`, `requiresFuelNut: true`),
 * matching `stepAcornJetpackThrust` in `game/src/props/fuel_nut.ts`.
 */
function checkAcornJetpackEdge(
  level: LevelDef,
  a: SurfaceMeta,
  b: SurfaceMeta,
  hamsyEnv: KinematicEnvelope,
): NavEdge | null {
  if (!level.jetpackUnlocked) return null;
  // Hamsy cannot fire jetpack while rolling (`!hamsy.rolling`), so both surfaces must be standable
  if (!a.hamsyStandable || !b.hamsyStandable) return null;

  const sa = a.surface;
  const sb = b.surface;
  const rise = sa.topY - sb.topY;
  const maxRise = hamsyEnv.maxJetpackHeight ?? 230;
  if (rise < 45 || rise > maxRise) return null;
  if (horizontalGap(sa, sb) > 180) return null;

  const minLaunchX = sa.x;
  const maxLaunchX = sa.x + sa.w - HAMSY_W;
  if (maxLaunchX < minLaunchX) return null;

  // Candidate clear-sky launch spots near `sb`'s left or right edge
  const launchCandidates: Array<{ x: number; dir: 1 | -1 }> = [];
  const addCandidate = (rawX: number, dir: 1 | -1): void => {
    const lx = clamp(rawX, minLaunchX, maxLaunchX);
    if (!launchCandidates.some((c) => Math.abs(c.x - lx) < 6 && c.dir === dir)) {
      launchCandidates.push({ x: lx, dir });
    }
  };

  // Launching to climb rightward onto `sb`
  addCandidate(sb.x - HAMSY_W - 14, 1);
  addCandidate(sb.x - HAMSY_W - 36, 1);
  addCandidate(maxLaunchX, 1);
  addCandidate(minLaunchX + (maxLaunchX - minLaunchX) * 0.5, 1);

  // Launching to climb leftward onto `sb`
  addCandidate(sb.x + sb.w + 14, -1);
  addCandidate(sb.x + sb.w + 36, -1);
  addCandidate(minLaunchX, -1);

  for (const cand of launchCandidates) {
    const res = simulateBodyTrajectory(level, {
      startX: cand.x,
      startY: sa.topY - HAMSY_H,
      w: HAMSY_W,
      h: HAMSY_H,
      vx: 0,
      vy: 0,
      target: sb,
      jetpackSteerDir: cand.dir,
      maxFrames: 160,
      minLandingOverlap: 8,
    });
    if (res.reached) {
      return {
        fromId: sa.id,
        toId: sb.id,
        role: "hamsy",
        kind: "acorn_jetpack",
        requiresFuelNut: true,
        requiresMechanismId: res.gateId,
        cost: 4 + rise * 0.01,
      };
    }
  }

  return null;
}

/**
 * Evaluates Foxy-only Bird-Rope pendulum swings (`bird_rope`) from every reachable launch surface
 * to every valid landing surface using exact `BIRD_ROPE_CONFIG` tangential launch physics.
 */
function buildBirdRopeEdges(
  level: LevelDef,
  surfaces: NavSurface[],
  metaMap: Map<string, SurfaceMeta>,
  foxyEnv: KinematicEnvelope,
): NavEdge[] {
  const edges: NavEdge[] = [];

  for (const rope of level.birdRopes) {
    const ropeReqId =
      rope.unlockedBy && rope.unlockedBy.length > 0 ? rope.id : undefined;

    // 1. Find all surfaces from which Foxy can jump and grab `rope` (within `rope.ropeLength` and `handY >= rope.y + 10`)
    const grabSurfaces: NavSurface[] = [];
    for (const sa of surfaces) {
      const meta = metaMap.get(sa.id);
      if (!meta || !meta.foxyStandable) continue;

      const minHandX = sa.x - 16;
      const maxHandX = sa.x + sa.w + 16;
      const standHandY = sa.topY - FOXY_H + 16;
      const jumpPeakHandY = standHandY - foxyEnv.maxJumpHeight;

      const hx = clamp(rope.x, minHandX, maxHandX);
      const hy = clamp(rope.y + 10, jumpPeakHandY, standHandY);
      if (hy < rope.y + 10) continue;

      const dist = Math.hypot(hx - rope.x, hy - rope.y);
      if (dist > rope.ropeLength) continue;

      // Verify Foxy's body is unobstructed at the grab point (hx, hy)
      const grabBody: Rect = {
        x: hx - FOXY_W / 2,
        y: hy - 16,
        w: FOXY_W,
        h: FOXY_H,
      };
      if (hitsStaticPlatform(level, grabBody)) continue;

      grabSurfaces.push(sa);
    }

    if (grabSurfaces.length === 0) continue;

    // 2. Determine all landing surfaces reachable via real pendulum release from `rope`
    const releaseAngles = [0.35, 0.65, 0.95, 1.22];
    const releaseRadii = [
      rope.ropeLength,
      Math.max(BIRD_ROPE_CONFIG.minGrabRadius, rope.ropeLength * 0.8),
    ];
    const releaseOmegas = [0.9, 1.5, 2.2, 3.1, 4.0];

    const reachableTargets = new Map<string, { gateId?: string }>();

    for (const sb of surfaces) {
      const metaB = metaMap.get(sb.id);
      if (!metaB || !metaB.foxyStandable) continue;

      // Bounding check before simulating
      const maxSwingSpanX = rope.ropeLength * 2.1 + 220;
      if (sb.x > rope.x + maxSwingSpanX || sb.x + sb.w < rope.x - maxSwingSpanX) {
        continue;
      }

      let found: SimOutcome | null = null;
      const dirs: Array<1 | -1> = [1, -1];
      for (const dir of dirs) {
        if (found) break;
        for (const r of releaseRadii) {
          if (found) break;
          for (const absAngle of releaseAngles) {
            if (found) break;
            const angle = dir * absAngle;
            const tipX = rope.x + Math.sin(angle) * r;
            const tipY = rope.y + Math.cos(angle) * r;
            const startX = tipX - FOXY_W / 2;
            const startY = tipY - 16;

            for (const absOmega of releaseOmegas) {
              if (found) break;
              const omega = dir * absOmega;
              const vTan = omega * r;
              const vx = vTan * Math.cos(angle);
              const vy =
                -vTan * Math.sin(angle) - BIRD_ROPE_CONFIG.releaseJumpLift;

              for (const steerScale of [1, 0]) {
                const res = simulateBodyTrajectory(level, {
                  startX,
                  startY,
                  w: FOXY_W,
                  h: FOXY_H,
                  vx,
                  vy,
                  target: sb,
                  steerVx: dir * foxyEnv.runSpeed * steerScale,
                  airControl: ENGINE_PHYSICS.foxyAirControl,
                  maxFrames: 170,
                  minLandingOverlap: 8,
                });
                if (res.reached) {
                  found = res;
                  break;
                }
              }
            }
          }
        }
      }

      if (found) {
        reachableTargets.set(sb.id, { gateId: found.gateId });
      }
    }

    // 3. Emit directed `bird_rope` edges from each grab surface to each distinct landing surface
    for (const sa of grabSurfaces) {
      for (const [toId, info] of reachableTargets.entries()) {
        if (toId === sa.id) continue;
        // Prefer rope unlock lock; if a gate was also crossed and rope is unlocked, require the gate
        if (ropeReqId && info.gateId) continue;
        edges.push({
          fromId: sa.id,
          toId,
          role: "foxy",
          kind: "bird_rope",
          requiresMechanismId: ropeReqId ?? info.gateId,
          cost: 3.2,
        });
      }
    }
  }

  return edges;
}

/**
 * Projects physics-accurate directed edges between surfaces for both `"foxy"` and `"hamsy"`,
 * covering `walk`, `roll_tunnel`, `fall`, `jump`, `shadow_dash`, `fox_toss`, `bird_rope`,
 * and `acorn_jetpack`.
 */
export function buildTraversalGraph(
  level: LevelDef,
  surfaces: NavSurface[],
): NavEdge[] {
  const foxyEnv = computeFoxyEnvelope();
  const hamsyEnv = computeHamsyEnvelope();
  const metaMap = analyzeSurfaceMeta(level, surfaces);
  const edges: NavEdge[] = [];

  for (let i = 0; i < surfaces.length; i += 1) {
    const a = metaMap.get(surfaces[i].id)!;
    for (let j = 0; j < surfaces.length; j += 1) {
      if (i === j) continue;
      const b = metaMap.get(surfaces[j].id)!;

      // 1. Walk & Roll Tunnel edges
      const foxyWalk = checkWalkOrRollEdge(level, a, b, "foxy");
      if (foxyWalk) edges.push(foxyWalk);

      const hamsyWalkOrRoll = checkWalkOrRollEdge(level, a, b, "hamsy");
      if (hamsyWalkOrRoll) edges.push(hamsyWalkOrRoll);

      // 2. Fall edges
      const foxyFall = checkFallEdge(level, a, b, "foxy", foxyEnv);
      if (foxyFall) edges.push(foxyFall);

      const hamsyFall = checkFallEdge(level, a, b, "hamsy", hamsyEnv);
      if (hamsyFall) edges.push(hamsyFall);

      // 3. Jump edges (skip redundant jump if already flush-walkable without a gate)
      let foxyJumped = false;
      if (!foxyWalk || foxyWalk.requiresMechanismId) {
        const foxyJump = checkJumpEdge(level, a, b, "foxy", foxyEnv);
        if (foxyJump) {
          edges.push(foxyJump);
          foxyJumped = true;
        }
      }

      if (!hamsyWalkOrRoll || hamsyWalkOrRoll.requiresMechanismId) {
        const hamsyJump = checkJumpEdge(level, a, b, "hamsy", hamsyEnv);
        if (hamsyJump) {
          edges.push(hamsyJump);
        }
      }

      // 4. Foxy Shadow Dash (only for horizontal chasms not already crossed by walk/jump)
      if (!foxyWalk && !foxyJumped) {
        const dashEdge = checkShadowDashEdge(level, a, b, foxyEnv);
        if (dashEdge) edges.push(dashEdge);
      }

      // 5. Hamsy Fox Toss (requires Foxy standing on the same surface)
      const tossEdge = checkFoxTossEdge(level, a, b, foxyEnv);
      if (tossEdge) edges.push(tossEdge);

      // 6. Hamsy Acorn Nut-Jetpack (requires Fuel Acorn Nut charge)
      const jetpackEdge = checkAcornJetpackEdge(level, a, b, hamsyEnv);
      if (jetpackEdge) edges.push(jetpackEdge);
    }
  }

  // 7. Foxy Bird-Rope pendulum swings
  const birdEdges = buildBirdRopeEdges(level, surfaces, metaMap, foxyEnv);
  edges.push(...birdEdges);

  return edges;
}

interface SearchNode {
  cost: number;
  fIdx: number;
  hIdx: number;
  vMask: number;
  fuel: 0 | 1;
  key: string;
}

class MinHeap {
  private readonly data: SearchNode[] = [];

  get size(): number {
    return this.data.length;
  }

  push(item: SearchNode): void {
    this.data.push(item);
    let idx = this.data.length - 1;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (this.data[parent].cost <= this.data[idx].cost) break;
      const tmp = this.data[parent];
      this.data[parent] = this.data[idx];
      this.data[idx] = tmp;
      idx = parent;
    }
  }

  pop(): SearchNode | undefined {
    if (this.data.length === 0) return undefined;
    const top = this.data[0];
    const last = this.data.pop()!;
    if (this.data.length > 0) {
      this.data[0] = last;
      let idx = 0;
      const len = this.data.length;
      while (true) {
        const left = idx * 2 + 1;
        const right = idx * 2 + 2;
        let smallest = idx;
        if (left < len && this.data[left].cost < this.data[smallest].cost) {
          smallest = left;
        }
        if (right < len && this.data[right].cost < this.data[smallest].cost) {
          smallest = right;
        }
        if (smallest === idx) break;
        const tmp = this.data[idx];
        this.data[idx] = this.data[smallest];
        this.data[smallest] = tmp;
        idx = smallest;
      }
    }
    return top;
  }
}

function findSpawnSurfaceIndex(
  surfaces: NavSurface[],
  spawnX: number,
  spawnY: number,
  bodyW: number,
  bodyH: number,
): number {
  const feetY = spawnY + bodyH;
  const centerX = spawnX + bodyW / 2;
  let bestIdx = -1;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let i = 0; i < surfaces.length; i += 1) {
    const s = surfaces[i];
    if (spawnX + bodyW <= s.x || spawnX >= s.x + s.w) continue;
    const dy = s.topY - feetY;
    if (dy < -12 || dy > 64) continue;
    const centerInside = centerX >= s.x && centerX <= s.x + s.w;
    const score = Math.abs(dy) + (centerInside ? 0 : 25);
    if (score < bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/**
 * Runs a coupled 2-player Lock-and-Key Dijkstra search over
 * `(foxySurfIdx, hamsySurfIdx, unlockedValveMask, hasFuelNut)` from spawn to the 2P Exit Gate,
 * alongside Headroom Clearance, Lock-and-Key Dependency validation, and Anti-Bypass Negative Proofs.
 */
export function solveCoopLevel(level: LevelDef): SolverReport {
  const surfaces = discretizeLevelSurfaces(level);
  const edges = buildTraversalGraph(level, surfaces);
  const clearanceViolations = checkHeadroomClearance(level);
  const dependencyReport = validateLockAndKeyGraph(level);
  const errors: string[] = [];

  const surfaceIdxById = new Map<string, number>();
  for (let i = 0; i < surfaces.length; i += 1) {
    surfaceIdxById.set(surfaces[i].id, i);
  }

  const foxyAdj: NavEdge[][] = surfaces.map(() => []);
  const hamsyAdj: NavEdge[][] = surfaces.map(() => []);
  for (const e of edges) {
    const fromIdx = surfaceIdxById.get(e.fromId);
    if (fromIdx === undefined) continue;
    if (e.role === "foxy") foxyAdj[fromIdx].push(e);
    else hamsyAdj[fromIdx].push(e);
  }

  const valveIndexById = new Map<string, number>();
  for (let i = 0; i < level.valves.length; i += 1) {
    valveIndexById.set(level.valves[i].id, i);
  }
  const plateById = new Map(level.plates.map((p) => [p.id, p]));
  const bridgeById = new Map(level.gearBridges.map((b) => [b.id, b]));
  const gateById = new Map(level.brassGates.map((g) => [g.id, g]));
  const ropeById = new Map(level.birdRopes.map((r) => [r.id, r]));

  const computeActiveKeys = (
    fIdx: number,
    hIdx: number,
    vMask: number,
  ): Set<string> => {
    const keys = new Set<string>();
    for (let i = 0; i < level.valves.length; i += 1) {
      if ((vMask & (1 << i)) !== 0) {
        keys.add(level.valves[i].id);
      }
    }
    for (const pId of surfaces[fIdx].plateIds) {
      const p = plateById.get(pId);
      if (p && p.weightRule !== "hamsy") {
        keys.add(pId);
      }
    }
    for (const pId of surfaces[hIdx].plateIds) {
      const p = plateById.get(pId);
      if (p && p.weightRule !== "foxy") {
        keys.add(pId);
      }
    }
    return keys;
  };

  const isConditionSatisfied = (
    id: string | undefined,
    activeKeys: Set<string>,
  ): boolean => {
    if (!id) return true;
    if (activeKeys.has(id)) return true;

    const bridge = bridgeById.get(id);
    if (bridge) {
      return (
        bridge.defaultExtended ||
        bridge.controlledBy.some((ctrl) => activeKeys.has(ctrl))
      );
    }

    const gate = gateById.get(id);
    if (gate) {
      if (gate.controlledBy.length === 0) return false;
      return gate.requireAll
        ? gate.controlledBy.every((ctrl) => activeKeys.has(ctrl))
        : gate.controlledBy.some((ctrl) => activeKeys.has(ctrl));
    }

    const rope = ropeById.get(id);
    if (rope) {
      if (!rope.unlockedBy || rope.unlockedBy.length === 0) return true;
      return rope.unlockedBy.some((ctrl) => activeKeys.has(ctrl));
    }

    return false;
  };

  // Identify any BrassGate physically overlapping the ExitGate rect itself
  const exitBlockingGates = level.brassGates.filter((g) =>
    rectsOverlap(g, level.exitGate),
  );

  // Locate spawn surfaces first so reachability-based anti-bypass proofs can start from Foxy's spawn
  const foxyStartIdx = findSpawnSurfaceIndex(
    surfaces,
    level.spawnFoxy.x,
    level.spawnFoxy.y,
    FOXY_W,
    FOXY_H,
  );
  const hamsyStartIdx = findSpawnSurfaceIndex(
    surfaces,
    level.spawnHamsy.x,
    level.spawnHamsy.y,
    HAMSY_W,
    HAMSY_H,
  );

  // Run Anti-Bypass Negative Proofs
  const metaMap = analyzeSurfaceMeta(level, surfaces);
  const surfaceById = new Map(surfaces.map((s) => [s.id, s]));

  // Proof 1: no_dash_bypass_bird_chasm
  const birdRopeEdges = edges.filter((e) => e.kind === "bird_rope");
  const shadowDashEdges = edges.filter((e) => e.kind === "shadow_dash");
  const bypassedChasms: string[] = [];

  // Helper: computes all surface IDs Foxy can reach (optimistically assuming mechanisms open)
  // WITHOUT using bird_rope edges crossing a specific bird anchor `rope.x`.
  const getFoxyReachableWithoutRope = (ropeX: number): Set<string> => {
    const reached = new Set<string>();
    if (foxyStartIdx < 0) return reached;
    const queue: number[] = [foxyStartIdx];
    reached.add(surfaces[foxyStartIdx].id);
    while (queue.length > 0) {
      const idx = queue.shift()!;
      const fromS = surfaces[idx];
      for (const e of foxyAdj[idx]) {
        const toS = surfaceById.get(e.toId);
        if (!toS || reached.has(toS.id)) continue;
        if (toS.requiresControlId) continue;
        if (e.kind === "bird_rope") {
          const nearThisRope =
            Math.min(Math.abs(fromS.x + fromS.w - ropeX), Math.abs(fromS.x - ropeX)) <= 240 &&
            Math.min(Math.abs(toS.x - ropeX), Math.abs(toS.x + toS.w - ropeX)) <= 240;
          if (nearThisRope) continue;
        }
        const toIdx = surfaceIdxById.get(toS.id);
        if (toIdx !== undefined) {
          reached.add(toS.id);
          queue.push(toIdx);
        }
      }
    }
    return reached;
  };

  for (const rope of level.birdRopes) {
    const reachableWithoutRope = getFoxyReachableWithoutRope(rope.x);

    // Check if any shadow_dash from a Foxy-reachable surface directly matches a bird_rope transition
    for (const be of birdRopeEdges) {
      if (!reachableWithoutRope.has(be.fromId)) continue;
      const fromS = surfaceById.get(be.fromId);
      const toS = surfaceById.get(be.toId);
      if (!fromS || !toS) continue;
      const spansRopeX =
        (fromS.x + fromS.w <= rope.x + 24 && toS.x >= rope.x - 24) ||
        (toS.x + toS.w <= rope.x + 24 && fromS.x >= rope.x - 24);
      if (!spansRopeX) continue;
      const dashMatches = shadowDashEdges.some(
        (de) => de.fromId === be.fromId && de.toId === be.toId,
      );
      if (dashMatches) {
        bypassedChasms.push(
          `shadow_dash bypasses bird rope "${rope.id}" (${be.fromId} -> ${be.toId})`,
        );
      }
    }

    // Also check if any shadow_dash from a Foxy-reachable surface crosses a wide chasm (>= 180px) under this bird rope
    for (const de of shadowDashEdges) {
      if (!reachableWithoutRope.has(de.fromId)) continue;
      const fromS = surfaceById.get(de.fromId);
      const toS = surfaceById.get(de.toId);
      if (!fromS || !toS) continue;
      const gap = horizontalGap(fromS, toS);
      const crossesRopeX =
        (fromS.x + fromS.w <= rope.x && toS.x >= rope.x) ||
        (toS.x + toS.w <= rope.x && fromS.x >= rope.x);
      if (crossesRopeX && gap >= 180) {
        bypassedChasms.push(
          `shadow_dash crosses ${Math.round(gap)}px bird chasm under "${rope.id}"`,
        );
      }
    }
  }

  // Proof 2: strict_role_locks
  const foxyTunnelEdges = edges.filter(
    (e) => e.role === "foxy" && e.kind === "roll_tunnel",
  );
  const foxyInTunnelSurface = edges.filter((e) => {
    if (e.role !== "foxy") return false;
    const toMeta = metaMap.get(e.toId);
    return toMeta ? toMeta.isTunnel : false;
  });
  const hamsyFoxyAbilityEdges = edges.filter(
    (e) =>
      e.role === "hamsy" &&
      (e.kind === "shadow_dash" || e.kind === "bird_rope"),
  );
  const foxyHamsyAbilityEdges = edges.filter(
    (e) =>
      e.role === "foxy" &&
      (e.kind === "fox_toss" || e.kind === "acorn_jetpack"),
  );
  const roleLockIssues: string[] = [];
  if (foxyTunnelEdges.length > 0) {
    roleLockIssues.push(`Foxy has ${foxyTunnelEdges.length} roll_tunnel edges`);
  }
  if (foxyInTunnelSurface.length > 0) {
    roleLockIssues.push(
      `Foxy enters ${foxyInTunnelSurface.length} tunnel_roof surface(s)`,
    );
  }
  if (hamsyFoxyAbilityEdges.length > 0) {
    roleLockIssues.push(
      `Hamsy has ${hamsyFoxyAbilityEdges.length} Foxy-exclusive edges`,
    );
  }
  if (foxyHamsyAbilityEdges.length > 0) {
    roleLockIssues.push(
      `Foxy has ${foxyHamsyAbilityEdges.length} Hamsy-exclusive edges`,
    );
  }

  // Proof 3: moment_specific_jetpack
  const jetpackEdges = edges.filter((e) => e.kind === "acorn_jetpack");
  const unGatedJetpack = jetpackEdges.filter((e) => !e.requiresFuelNut);
  const jetpackIssues: string[] = [];
  if (unGatedJetpack.length > 0) {
    jetpackIssues.push(
      `${unGatedJetpack.length} acorn_jetpack edge(s) missing requiresFuelNut`,
    );
  }
  if (level.jetpackUnlocked && level.fuelNuts.length === 0) {
    jetpackIssues.push(
      "jetpackUnlocked=true but zero Fuel Acorn Nuts placed in level",
    );
  }
  if (!level.jetpackUnlocked && jetpackEdges.length > 0) {
    jetpackIssues.push(
      `jetpackUnlocked=false but ${jetpackEdges.length} acorn_jetpack edges exist`,
    );
  }

  const antiBypassChecks = [
    {
      name: "no_dash_bypass_bird_chasm",
      passed: bypassedChasms.length === 0,
      detail:
        bypassedChasms.length === 0
          ? `Verified across ${level.birdRopes.length} bird rope(s): zero Shadow Dash bypasses`
          : bypassedChasms.join("; "),
    },
    {
      name: "strict_role_locks",
      passed: roleLockIssues.length === 0,
      detail:
        roleLockIssues.length === 0
          ? "Verified Foxy has 0 tunnel edges, Hamsy cannot trigger Foxy-only plates, abilities strictly partitioned"
          : roleLockIssues.join("; "),
    },
    {
      name: "moment_specific_jetpack",
      passed: jetpackIssues.length === 0,
      detail:
        jetpackIssues.length === 0
          ? `Verified Hamsy starts at 0 fuel and all ${jetpackEdges.length} jetpack edge(s) consume a Fuel Acorn Nut`
          : jetpackIssues.join("; "),
    },
  ];

  // Validate spawn surfaces & valve mask limits
  if (foxyStartIdx < 0) {
    errors.push("Could not locate walkable spawn surface beneath Foxy");
  }
  if (hamsyStartIdx < 0) {
    errors.push("Could not locate walkable spawn surface beneath Hamsy");
  }
  if (level.valves.length > 30) {
    errors.push("Level exceeds solver bitmask limit of 30 valves");
  }

  if (errors.length > 0) {
    return {
      levelId: level.id,
      solvable: false,
      surfacesCount: surfaces.length,
      edgesCount: edges.length,
      exploredStates: 0,
      path: [],
      clearanceViolations,
      dependencyReport,
      antiBypassChecks,
      errors,
    };
  }

  // Coupled 2P Dijkstra Search
  const makeKey = (
    fIdx: number,
    hIdx: number,
    vMask: number,
    fuel: 0 | 1,
  ): string => `${fIdx}|${hIdx}|${vMask}|${fuel}`;

  const startKey = makeKey(foxyStartIdx, hamsyStartIdx, 0, 0);
  const dist = new Map<string, number>([[startKey, 0]]);
  const parent = new Map<string, { prevKey: string; step: SolverStepTrace }>();
  const heap = new MinHeap();
  heap.push({
    cost: 0,
    fIdx: foxyStartIdx,
    hIdx: hamsyStartIdx,
    vMask: 0,
    fuel: 0,
    key: startKey,
  });

  let exploredStates = 0;
  let goalKey: string | null = null;

  const tryRelax = (
    fromKey: string,
    newCost: number,
    nfIdx: number,
    nhIdx: number,
    nvMask: number,
    nfuel: 0 | 1,
    step: SolverStepTrace,
  ): void => {
    const nextKey = makeKey(nfIdx, nhIdx, nvMask, nfuel);
    const prevBest = dist.get(nextKey);
    if (prevBest === undefined || newCost < prevBest) {
      dist.set(nextKey, newCost);
      parent.set(nextKey, { prevKey: fromKey, step });
      heap.push({
        cost: newCost,
        fIdx: nfIdx,
        hIdx: nhIdx,
        vMask: nvMask,
        fuel: nfuel,
        key: nextKey,
      });
    }
  };

  while (heap.size > 0 && exploredStates < MAX_SOLVER_STATES) {
    const cur = heap.pop()!;
    const bestKnown = dist.get(cur.key);
    if (bestKnown !== undefined && cur.cost > bestKnown) continue;
    exploredStates += 1;

    const activeKeys = computeActiveKeys(cur.fIdx, cur.hIdx, cur.vMask);

    // Goal check: BOTH Foxy and Hamsy on Exit Gate surface and any exit gate open
    const fSurf = surfaces[cur.fIdx];
    const hSurf = surfaces[cur.hIdx];
    if (
      fSurf.hasExitGate &&
      hSurf.hasExitGate &&
      exitBlockingGates.every((g) => isConditionSatisfied(g.id, activeKeys))
    ) {
      goalKey = cur.key;
      break;
    }

    // 1. Hamsy activates any valve/lever on `hSurf`
    for (const vId of hSurf.valveIds) {
      const bit = valveIndexById.get(vId);
      if (bit === undefined) continue;
      if ((cur.vMask & (1 << bit)) === 0) {
        const nextMask = cur.vMask | (1 << bit);
        tryRelax(
          cur.key,
          cur.cost + 0.5,
          cur.fIdx,
          cur.hIdx,
          nextMask,
          cur.fuel,
          {
            role: "hamsy",
            action: "activate_valve",
            fromSurface: hSurf.id,
            toSurface: hSurf.id,
            detail: vId,
          },
        );
      }
    }

    // 2. Hamsy collects a Fuel Acorn Nut on `hSurf` (only when jetpackUnlocked & fuel === 0)
    if (level.jetpackUnlocked && cur.fuel === 0 && hSurf.fuelNutIds.length > 0) {
      tryRelax(cur.key, cur.cost + 0.5, cur.fIdx, cur.hIdx, cur.vMask, 1, {
        role: "hamsy",
        action: "collect_fuel_nut",
        fromSurface: hSurf.id,
        toSurface: hSurf.id,
        detail: hSurf.fuelNutIds[0],
      });
    }

    // 3. Foxy moves along outgoing Foxy edges
    for (const e of foxyAdj[cur.fIdx]) {
      if (!isConditionSatisfied(e.requiresMechanismId, activeKeys)) continue;
      const toIdx = surfaceIdxById.get(e.toId);
      if (toIdx === undefined) continue;
      const toSurf = surfaces[toIdx];
      if (!isConditionSatisfied(toSurf.requiresControlId, activeKeys)) continue;

      // Ensure Foxy leaving current plate does not collapse a bridge Hamsy is standing on
      const nextKeys = computeActiveKeys(toIdx, cur.hIdx, cur.vMask);
      if (!isConditionSatisfied(hSurf.requiresControlId, nextKeys)) continue;
      if (!isConditionSatisfied(toSurf.requiresControlId, nextKeys)) continue;

      tryRelax(cur.key, cur.cost + e.cost, toIdx, cur.hIdx, cur.vMask, cur.fuel, {
        role: "foxy",
        action: e.kind,
        fromSurface: e.fromId,
        toSurface: e.toId,
        detail: e.requiresMechanismId,
      });
    }

    // 4. Hamsy moves along outgoing Hamsy edges
    for (const e of hamsyAdj[cur.hIdx]) {
      if (e.requiresPartnerOnSurface && cur.fIdx !== cur.hIdx) continue;
      if (e.requiresFuelNut && cur.fuel !== 1) continue;
      if (!isConditionSatisfied(e.requiresMechanismId, activeKeys)) continue;

      const toIdx = surfaceIdxById.get(e.toId);
      if (toIdx === undefined) continue;
      const toSurf = surfaces[toIdx];
      if (!isConditionSatisfied(toSurf.requiresControlId, activeKeys)) continue;

      // Ensure Hamsy leaving current plate does not collapse a bridge Foxy is standing on
      const nextKeys = computeActiveKeys(cur.fIdx, toIdx, cur.vMask);
      if (!isConditionSatisfied(fSurf.requiresControlId, nextKeys)) continue;
      if (!isConditionSatisfied(toSurf.requiresControlId, nextKeys)) continue;

      const nextFuel: 0 | 1 = e.requiresFuelNut ? 0 : cur.fuel;
      tryRelax(cur.key, cur.cost + e.cost, cur.fIdx, toIdx, cur.vMask, nextFuel, {
        role: "hamsy",
        action: e.kind,
        fromSurface: e.fromId,
        toSurface: e.toId,
        detail: e.requiresFuelNut
          ? "consume_fuel_nut"
          : e.requiresPartnerOnSurface
            ? "partner_fox_toss"
            : e.requiresMechanismId,
      });
    }
  }

  const path: SolverStepTrace[] = [];
  if (goalKey !== null) {
    let walkKey: string | undefined = goalKey;
    while (walkKey && walkKey !== startKey) {
      const rec = parent.get(walkKey);
      if (!rec) break;
      path.push(rec.step);
      walkKey = rec.prevKey;
    }
    path.reverse();
    const exitSurfId =
      path.length > 0 ? path[path.length - 1].toSurface : surfaces[foxyStartIdx].id;
    path.push({
      role: "both",
      action: "reach_2p_exit_gate",
      fromSurface: exitSurfId,
      toSurface: exitSurfId,
    });
  } else {
    errors.push(
      exploredStates >= MAX_SOLVER_STATES
        ? `Solver hit state limit (${MAX_SOLVER_STATES}) without finding a 2P path to Exit Gate`
        : "No valid 2P cooperative path exists from Spawn to 2P Exit Gate",
    );
  }

  if (!dependencyReport.valid) {
    errors.push(...dependencyReport.errors);
  }
  for (const check of antiBypassChecks) {
    if (!check.passed) {
      errors.push(`Anti-bypass check "${check.name}" failed: ${check.detail}`);
    }
  }

  return {
    levelId: level.id,
    solvable: goalKey !== null,
    surfacesCount: surfaces.length,
    edgesCount: edges.length,
    exploredStates,
    path,
    clearanceViolations,
    dependencyReport,
    antiBypassChecks,
    errors,
  };
}

/**
 * Instantiates a fresh `GameState` directly from any arbitrary `LevelDef`
 * (using `createLevelState` when the level matches an Act 1 stage).
 */
function createHeadlessStateFromLevel(level: LevelDef): GameState {
  const act1Idx = ACT1_LEVELS.findIndex((l) => l.id === level.id);
  if (act1Idx >= 0 && ACT1_LEVELS[act1Idx] === level) {
    return createLevelState(act1Idx);
  }

  const foxyRect: Rect = {
    x: level.spawnFoxy.x,
    y: level.spawnFoxy.y,
    w: FOXY_W,
    h: FOXY_H,
  };
  const hamsyRect: Rect = {
    x: level.spawnHamsy.x,
    y: level.spawnHamsy.y,
    w: HAMSY_W,
    h: HAMSY_H,
  };

  const fx = foxyRect.x + foxyRect.w / 2;
  const fy = foxyRect.y + foxyRect.h / 2;
  const hx = hamsyRect.x + hamsyRect.w / 2;
  const hy = hamsyRect.y + hamsyRect.h / 2;
  const zoom = clamp(
    Math.min(
      VIEW_W / (Math.abs(fx - hx) + 280),
      VIEW_H / (Math.abs(fy - hy) + 210),
      1.0,
    ),
    0.76,
    1.0,
  );
  const visibleW = VIEW_W / zoom;
  const visibleH = VIEW_H / zoom;

  return {
    levelIndex: 0,
    levelId: level.id,
    levelTitle: level.title,
    worldWidth: level.worldWidth,
    worldHeight: level.worldHeight,
    camera: {
      x: clamp((fx + hx) / 2 - visibleW / 2, 0, Math.max(0, level.worldWidth - visibleW)),
      y: clamp((fy + hy) / 2 - visibleH / 2, 0, Math.max(0, level.worldHeight - visibleH)),
      zoom,
    },
    elapsedSec: 0,
    totalSunseeds: 0,
    foxy: {
      ...foxyRect,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      coyoteTimer: 0,
      hearts: 3,
      invulnTimer: 0,
      animTime: 0,
      dashTimer: 0,
      dashCooldown: 0,
      hasAirDashed: false,
      swingRopeId: null,
      swingRadius: 0,
      swingCooldown: 0,
      tossCooldown: 0,
      decoyCooldown: 0,
      checkpointX: level.spawnFoxy.x,
      checkpointY: level.spawnFoxy.y,
      afterimages: [],
    },
    hamsy: {
      ...hamsyRect,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      coyoteTimer: 0,
      hearts: 3,
      invulnTimer: 0,
      animTime: 0,
      rolling: false,
      rollAngle: 0,
      wrenching: false,
      inWheelId: null,
      onFoxyHead: false,
      jetpackUnlocked: level.jetpackUnlocked,
      jetpackActive: false,
      jetpackFuel: 0,
      acornChargesHeld: 0,
      checkpointX: level.spawnHamsy.x,
      checkpointY: level.spawnHamsy.y,
    },
    platforms: level.platforms.map((p) => ({ ...p })),
    gearBridges: level.gearBridges.map((b) => ({
      ...b,
      extended: b.defaultExtended,
      progress: b.defaultExtended ? 1 : 0,
    })),
    brassGates: level.brassGates.map((g) => ({
      ...g,
      open: false,
      openProgress: 0,
    })),
    valves: level.valves.map((v) => ({
      ...v,
      roleOnly: "hamsy",
      progress: 0,
      activated: false,
    })),
    plates: level.plates.map((p) => ({
      ...p,
      pressed: false,
    })),
    birdRopes: level.birdRopes.map((r) => ({
      ...r,
      unlocked: !r.unlockedBy || r.unlockedBy.length === 0,
      angle: 0,
      angularVel: 0,
      swingCount: 0,
    })),
    hazards: level.hazards.map((h) => ({ ...h })),
    sentries: level.sentries.map((s) => ({
      ...s,
      dir: 1,
      distractedTimer: 0,
    })),
    sunseeds: level.sunseeds.map((s) => ({ ...s, collected: false })),
    fuelNuts: level.fuelNuts.map((n) => ({
      ...n,
      available: true,
      regrowTimer: 0,
    })),
    checkpoints: level.checkpoints.map((c) => ({ ...c, reached: false })),
    decoy: null,
    exitGate: { ...level.exitGate, foxyReady: false, hamsyReady: false },
    hints: level.hints.map((h) => ({ ...h })),
    particles: [],
    triggeredBanter: {},
    activeBanter: null,
    roomCompleteTimer: 0,
    actComplete: false,
  };
}

/**
 * Headless 90-frame engine smoke verification for any handcrafted or PCG `LevelDef`.
 * Confirms zero NaN/non-finite state, zero spawn deaths, clean grounded settlement,
 * in-bounds coordinates, and moment-specific 0 starting jetpack fuel.
 */
export function verifyGeneratedLevelHeadless(
  level: LevelDef,
): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  let state = createHeadlessStateFromLevel(level);
  const idle = emptyInput();

  for (let frame = 0; frame < 90; frame += 1) {
    state = stepGame(state, idle, idle, FIXED_DT);

    const nums = [
      state.foxy.x,
      state.foxy.y,
      state.foxy.vx,
      state.foxy.vy,
      state.hamsy.x,
      state.hamsy.y,
      state.hamsy.vx,
      state.hamsy.vy,
      state.camera.x,
      state.camera.y,
      state.camera.zoom,
    ];
    if (nums.some((n) => !Number.isFinite(n))) {
      errors.push(`Non-finite physics value detected at frame ${frame}`);
      break;
    }

    if (state.foxy.hearts < 3) {
      errors.push(`Foxy took spawn damage/death at frame ${frame}`);
      break;
    }
    if (state.hamsy.hearts < 3) {
      errors.push(`Hamsy took spawn damage/death at frame ${frame}`);
      break;
    }
  }

  if (!state.foxy.onGround) {
    errors.push("Foxy failed to settle onto solid ground within 90 frames");
  }
  if (!state.hamsy.onGround) {
    errors.push("Hamsy failed to settle onto solid ground within 90 frames");
  }

  if (
    state.foxy.x < 0 ||
    state.foxy.x + state.foxy.w > level.worldWidth ||
    state.foxy.y < 0 ||
    state.foxy.y + state.foxy.h > level.worldHeight
  ) {
    errors.push("Foxy settled outside world bounds");
  }

  if (
    state.hamsy.x < 0 ||
    state.hamsy.x + state.hamsy.w > level.worldWidth ||
    state.hamsy.y < 0 ||
    state.hamsy.y + state.hamsy.h > level.worldHeight
  ) {
    errors.push("Hamsy settled outside world bounds");
  }

  if (state.hamsy.jetpackFuel !== 0) {
    errors.push(
      `Hamsy must start with 0 jetpack fuel (found ${state.hamsy.jetpackFuel})`,
    );
  }

  return {
    ok: errors.length === 0,
    errors,
  };
}
