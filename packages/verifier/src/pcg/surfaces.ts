import {
  FOXY_H,
  HAMSY_ROLL_H,
  getMechanicPlugins,
  type LevelDef,
  type NavSurface,
  type Platform,
  type Rect,
} from "@hamsy/engine";
import { getPluginSolidsForLevel } from "./kinematics.js";

const MIN_SURFACE_SEGMENT_W = 12;
const PROP_ATTACH_MAX_DY = 28;

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function isExcludedBoundaryOrLintel(p: Platform, level: LevelDef): boolean {
  if (p.x === 0 && p.w <= 24) return true;
  if (p.x >= level.worldWidth - 24) return true;
  if (p.y === 0) return true;
  if (p.y <= 24) return true;
  if (p.w <= 20 && p.h >= 48) return true;
  return false;
}

interface Interval {
  x0: number;
  x1: number;
}

/**
 * Computes minimum vertical headroom (px) directly above horizontal span `[x0, x1]` at `topY`
 * against all solid platforms, `defaultExtended` `gearBridges`, and active plugin solids.
 */
export function computeSpanHeadroom(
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

  const checkOverheadRect = (r: Rect, isTunnelRoof = false): void => {
    const rBottom = r.y + r.h;
    if (rBottom > topY - 1) return;
    if (r.x < insetRight && r.x + r.w > insetLeft) {
      const gap = topY - rBottom;
      if (gap < minGap) {
        minGap = gap;
      }
      if (isTunnelRoof && gap >= HAMSY_ROLL_H && gap <= 38) {
        hasTunnelRoofOverhead = true;
      }
    }
  };

  for (const p of level.platforms) {
    if (p === ignorePlatform) continue;
    checkOverheadRect(p, p.kind === "tunnel_roof");
  }
  for (const b of level.gearBridges) {
    if (b.defaultExtended) {
      checkOverheadRect(b);
    }
  }
  for (const ps of getPluginSolidsForLevel(level)) {
    checkOverheadRect(ps);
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

  const processBlocker = (other: Rect): void => {
    if (other.x >= x1 || other.x + other.w <= x0) return;

    const otherBottom = other.y + other.h;
    // Solid block physically sitting on or intersecting the walkable plane (clearance < HAMSY_ROLL_H)
    if (other.y < topY && otherBottom > topY - HAMSY_ROLL_H) {
      const cx0 = clamp(other.x, x0, x1);
      const cx1 = clamp(other.x + other.w, x0, x1);
      if (cx1 > cx0) {
        carved.push({ x0: cx0, x1: cx1 });
      }
      return;
    }

    // Overhead clearance transition (< FOXY_H): tunnel_roof (22..34px), low stone ceilings, low steps
    if (otherBottom <= topY - HAMSY_ROLL_H && topY - otherBottom < FOXY_H) {
      splits.add(clamp(other.x, x0, x1));
      splits.add(clamp(other.x + other.w, x0, x1));
    }
  };

  for (const other of level.platforms) {
    if (other === sourcePlatform) continue;
    processBlocker(other);
  }
  for (const b of level.gearBridges) {
    if (b.defaultExtended) processBlocker(b);
  }
  for (const ps of getPluginSolidsForLevel(level)) {
    processBlocker(ps);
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
      const { headroom } = computeSpanHeadroom(level, segX0, segX1, topY, sourcePlatform);
      if (headroom < HAMSY_ROLL_H) continue;
      result.push({ x0: segX0, x1: segX1 });
    }
  }

  return result;
}

function findBestSurfaceForPoint(
  surfaces: NavSurface[],
  x: number,
  y: number,
  minDy: number,
  maxDy: number,
): NavSurface | null {
  let best: NavSurface | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const s of surfaces) {
    const dy = s.topY - y;
    if (dy < minDy || dy > maxDy) continue;
    if (x < s.x - 8 || x > s.x + s.w + 8) continue;
    const dxPenalty =
      x >= s.x && x <= s.x + s.w
        ? 0
        : Math.min(Math.abs(x - s.x), Math.abs(x - (s.x + s.w))) + 20;
    const score = Math.abs(dy) + dxPenalty;
    if (score < bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best;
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
      surfaces.push({
        id: segments.length === 1 ? `plat-${i}` : `plat-${i}-s${sIdx}`,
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

  for (const v of level.valves) {
    const best = findBestSurfaceForPoint(
      surfaces,
      v.x,
      v.y,
      -PROP_ATTACH_MAX_DY,
      PROP_ATTACH_MAX_DY,
    );
    if (best) best.valveIds.push(v.id);
  }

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
    if (best) best.plateIds.push(plate.id);
  }

  for (const nut of level.fuelNuts) {
    const best = findBestSurfaceForPoint(surfaces, nut.x, nut.y, -8, PROP_ATTACH_MAX_DY);
    if (best) best.fuelNutIds.push(nut.id);
  }

  // Attach plugin mechanism keys (e.g. polarity relays & magnet blocks) to reachable surfaces
  const pluginKeys = getMechanicPlugins().flatMap(
    (plugin) => plugin.getMechanismKeys?.(level) ?? [],
  );
  if (pluginKeys.length > 0) {
    const isLineBlocked = (x0: number, y0: number, x1: number, y1: number): boolean => {
      const minX = Math.min(x0, x1);
      const maxX = Math.max(x0, x1);
      const minY = Math.min(y0, y1);
      const maxY = Math.max(y0, y1);
      for (const p of level.platforms) {
        // Horizontal wall strictly between x0 and x1 covering the y band
        if (
          p.x > minX + 2 &&
          p.x + p.w < maxX - 2 &&
          p.y < maxY &&
          p.y + p.h > minY
        ) {
          return true;
        }
        // Horizontal floor/ceiling strictly between y0 and y1 covering the x band
        if (
          p.y > minY + 2 &&
          p.y + p.h < maxY - 2 &&
          p.x < maxX &&
          p.x + p.w > minX
        ) {
          return true;
        }
      }
      for (const g of level.brassGates) {
        if (
          g.x > minX + 2 &&
          g.x + g.w < maxX - 2 &&
          g.y < maxY &&
          g.y + g.h > minY
        ) {
          return true;
        }
      }
      return false;
    };

    for (const pk of pluginKeys) {
      for (const s of surfaces) {
        const cx = clamp(pk.x, s.x + 8, s.x + s.w - 8);
        const heroCenterY = s.topY - (pk.role === "hamsy" ? 11 : 26);
        const dx = Math.abs(cx - pk.x);
        const dy = Math.abs(heroCenterY - pk.y);
        if (dx > pk.rangeX - 20 || dy > pk.rangeY - 18) continue;
        if (pk.y > s.topY + 14) continue;
        if (isLineBlocked(cx, heroCenterY, pk.x, pk.y)) continue;
        if (!s.pluginKeyIds) s.pluginKeyIds = [];
        if (!s.pluginKeyIds.includes(pk.id)) s.pluginKeyIds.push(pk.id);
      }
    }
  }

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
