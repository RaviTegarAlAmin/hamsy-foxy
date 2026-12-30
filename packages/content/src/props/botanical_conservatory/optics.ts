import type { Rect } from "@hamsy/engine";
import type {
  BeamSegment,
  CardinalDir,
  SolarBloomSpec,
  BotanicalConservatoryProps,
} from "./types.js";

const DIR_VECS: Record<CardinalDir, { dx: number; dy: number }> = {
  right: { dx: 1, dy: 0 },
  left: { dx: -1, dy: 0 },
  down: { dx: 0, dy: 1 },
  up: { dx: 0, dy: -1 },
};

export const MAX_PRISM_REFLECTIONS = 6;

export function isCardinalDir(value: unknown): value is CardinalDir {
  return value === "right" || value === "left" || value === "down" || value === "up";
}

/** Distance from a ray origin along an axis direction to a rect (null if behind / not on line). */
function rayRectDistance(
  ox: number,
  oy: number,
  dir: CardinalDir,
  r: Rect,
): number | null {
  if (dir === "right") {
    if (oy < r.y || oy > r.y + r.h) return null;
    if (ox > r.x + r.w) return null;
    return ox < r.x ? r.x - ox : 0;
  }
  if (dir === "left") {
    if (oy < r.y || oy > r.y + r.h) return null;
    if (ox < r.x) return null;
    return ox > r.x + r.w ? ox - (r.x + r.w) : 0;
  }
  if (dir === "down") {
    if (ox < r.x || ox > r.x + r.w) return null;
    if (oy > r.y + r.h) return null;
    return oy < r.y ? r.y - oy : 0;
  }
  if (ox < r.x || ox > r.x + r.w) return null;
  if (oy < r.y) return null;
  return oy > r.y + r.h ? oy - (r.y + r.h) : 0;
}

function segmentHitsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r: Rect,
): boolean {
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);
  return (
    maxX >= r.x &&
    minX <= r.x + r.w &&
    maxY >= r.y &&
    minY <= r.y + r.h
  );
}

export interface BotanicalOpticsResult {
  beams: BeamSegment[];
  litBloomIds: string[];
}

/**
 * Deterministic cardinal raycast for all sun emitters with up to 6 crystal prism reflections.
 * Beams stop at `solids` (platforms, closed gates, extended bridges) or `maxRange`.
 */
export function traceSunBeams(
  props: Pick<BotanicalConservatoryProps, "sunEmitters" | "sunPrisms" | "solarBlooms">,
  prismDirs: Record<string, CardinalDir>,
  solids: Rect[],
): BotanicalOpticsResult {
  const beams: BeamSegment[] = [];
  const prisms = props.sunPrisms ?? [];
  const blooms: SolarBloomSpec[] = props.solarBlooms ?? [];

  for (const emitter of props.sunEmitters ?? []) {
    if (!isCardinalDir(emitter.dir)) continue;
    let ox = emitter.x;
    let oy = emitter.y;
    let dir: CardinalDir = emitter.dir;
    let remaining = emitter.maxRange ?? 2400;
    let reflections = 0;
    let lastPrismId: string | null = null;

    while (remaining > 0.5) {
      const vec = DIR_VECS[dir];

      let wallDist = remaining;
      for (const s of solids) {
        const d = rayRectDistance(ox, oy, dir, s);
        if (d !== null && d < wallDist) wallDist = d;
      }

      let hitPrism: { prism: (typeof prisms)[number]; dist: number } | null = null;
      if (reflections < MAX_PRISM_REFLECTIONS) {
        let best = remaining + 1;
        for (const prism of prisms) {
          if (prism.id === lastPrismId) continue;
          const d = rayRectDistance(ox, oy, dir, prism);
          if (d === null || d > remaining) continue;
          if (d < best) {
            best = d;
            hitPrism = { prism, dist: d };
          }
        }
      }

      if (hitPrism && hitPrism.dist <= wallDist) {
        const cx = hitPrism.prism.x + hitPrism.prism.w / 2;
        const cy = hitPrism.prism.y + hitPrism.prism.h / 2;
        const toCenter = Math.abs(cx - ox) + Math.abs(cy - oy);
        if (toCenter > remaining) {
          const ex = ox + vec.dx * remaining;
          const ey = oy + vec.dy * remaining;
          if (toCenter > 0.01) beams.push({ x1: ox, y1: oy, x2: ex, y2: ey });
          break;
        }
        if (toCenter > 0.01) beams.push({ x1: ox, y1: oy, x2: cx, y2: cy });
        remaining -= toCenter;
        ox = cx;
        oy = cy;
        dir = prismDirs[hitPrism.prism.id] ?? hitPrism.prism.dir;
        lastPrismId = hitPrism.prism.id;
        reflections += 1;
        continue;
      }

      const stop = Math.min(wallDist, remaining);
      if (stop > 0.01) {
        beams.push({
          x1: ox,
          y1: oy,
          x2: ox + vec.dx * stop,
          y2: oy + vec.dy * stop,
        });
      }
      break;
    }
  }

  const litBloomIds: string[] = [];
  for (const bloom of blooms) {
    const hit = beams.some((b) =>
      segmentHitsRect(b.x1, b.y1, b.x2, b.y2, bloom),
    );
    if (hit) litBloomIds.push(bloom.id);
  }
  return { beams, litBloomIds };
}

export function getBotanicalTargetSignalIds(
  props: BotanicalConservatoryProps,
): string[] {
  const ids = new Set<string>();
  for (const bloom of props.solarBlooms ?? []) {
    if (typeof bloom.targetId === "string" && bloom.targetId.length > 0) {
      ids.add(bloom.targetId);
    }
  }
  for (const nozzle of props.sapNozzles ?? []) {
    if (typeof nozzle.targetId === "string" && nozzle.targetId.length > 0) {
      ids.add(nozzle.targetId);
    }
  }
  return [...ids];
}
