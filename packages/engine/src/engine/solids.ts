import { getMechanicPlugins } from "../props/plugin.js";
import type { CharacterId, GameState, Rect } from "../types.js";

export const GRAVITY = 960;
export const MAX_FALL = 560;

/** Returns true when two axis-aligned bounding boxes strictly overlap. */
export function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

/**
 * Exact AABB-vs-triangle intersection matching the rendered Crow Sentry light cone
 * `(s.x, s.y + 10) -> (farX, s.y - 14) -> (farX, s.y - 14 + coneH)` pixel-for-pixel.
 */
export function rectTouchesCrowCone(
  body: Rect,
  s: { x: number; y: number; dir: 1 | -1; visionRange: number; visionHeight?: number },
): boolean {
  const coneH = s.visionHeight ?? 130;
  const apexY = s.y + 10;
  const coneTop = s.y - 14;
  const coneBot = coneTop + coneH;
  const farX = s.x + s.dir * s.visionRange;
  const coneMinX = Math.min(s.x, farX);
  const coneMaxX = Math.max(s.x, farX);

  const overlapMinX = Math.max(body.x, coneMinX);
  const overlapMaxX = Math.min(body.x + body.w, coneMaxX);
  if (overlapMaxX <= overlapMinX) return false;

  // Because topY(t) decreases and botY(t) increases with t in [0,1],
  // the widest vertical slice of the triangle overlapping `body` is at `tMax`.
  const farthestX = s.dir === 1 ? overlapMaxX : overlapMinX;
  const tMax = Math.max(0, Math.min(1, Math.abs(farthestX - s.x) / s.visionRange));
  const sliceTop = apexY + tMax * (coneTop - apexY);
  const sliceBot = apexY + tMax * (coneBot - apexY);

  return body.y < sliceBot && body.y + body.h > sliceTop;
}

/**
 * Canonical active solid list including static platforms, extended gear bridges,
 * closed brass gates, and dynamic plugin solids for the given character.
 */
export function getActiveSolids(state: GameState, who?: CharacterId): Rect[] {
  const solids: Rect[] = [...state.platforms];
  for (const b of state.gearBridges) {
    if (b.progress > 0.55) {
      solids.push({ x: b.x, y: b.y, w: b.w * b.progress, h: b.h });
    }
  }
  for (const g of state.brassGates) {
    if (g.openProgress < 0.7) {
      solids.push({
        x: g.x,
        y: g.y,
        w: g.w,
        h: g.h * (1 - g.openProgress),
      });
    }
  }
  for (const plugin of getMechanicPlugins()) {
    const extra = plugin.getSolids?.(state, who);
    if (extra && extra.length > 0) {
      solids.push(...extra);
    }
  }
  return solids;
}

/** Maximum displacement per collision substep (px) so fast bodies cannot tunnel thin solids. */
export const MAX_COLLISION_SUBSTEP = 6;

export interface SweepCollisionResult {
  hitX: boolean;
  hitY: boolean;
  onGround: boolean;
}

function sweepAxis(
  body: Rect,
  step: number,
  solids: Rect[],
  axis: "x" | "y",
): { hit: boolean; onGround: boolean } {
  if (step === 0) return { hit: false, onGround: false };

  const prev = axis === "x" ? body.x : body.y;
  const size = axis === "x" ? body.w : body.h;
  const next = prev + step;
  const sweep: Rect =
    axis === "x"
      ? {
          x: Math.min(prev, next),
          y: body.y,
          w: size + Math.abs(step),
          h: body.h,
        }
      : {
          x: body.x,
          y: Math.min(prev, next),
          w: body.w,
          h: size + Math.abs(step),
        };
  const prevRect: Rect =
    axis === "x"
      ? { x: prev, y: body.y, w: body.w, h: body.h }
      : { x: body.x, y: prev, w: body.w, h: body.h };

  if (axis === "x") body.x = next;
  else body.y = next;

  let hit = false;
  let onGround = false;
  for (const s of solids) {
    if (!rectsOverlap(sweep, s)) continue;
    hit = true;
    if (rectsOverlap(prevRect, s)) {
      // Already embedded: eject to the nearest face, never snap across the solid.
      if (axis === "x") {
        const center = body.x + body.w / 2;
        body.x = center <= s.x + s.w / 2 ? s.x - body.w : s.x + s.w;
      } else {
        const center = body.y + body.h / 2;
        if (center <= s.y + s.h / 2) {
          body.y = s.y - body.h;
          onGround = true;
        } else {
          body.y = s.y + s.h;
        }
      }
    } else if (axis === "x") {
      if (step > 0) body.x = Math.min(body.x, s.x - body.w);
      else body.x = Math.max(body.x, s.x + s.w);
    } else if (step > 0) {
      body.y = Math.min(body.y, s.y - body.h);
      onGround = true;
    } else {
      body.y = Math.max(body.y, s.y + s.h);
    }
  }
  return { hit, onGround };
}

/**
 * Sweeps a rect by `(dx, dy)` in substeps of at most `MAX_COLLISION_SUBSTEP` px,
 * resolving X then Y against solids and rejecting cross-barrier snaps.
 */
export function sweepRectAgainstSolids(
  body: Rect,
  dx: number,
  dy: number,
  solids: Rect[],
): SweepCollisionResult {
  let hitX = false;
  let hitY = false;
  let onGround = false;
  const steps = Math.max(
    1,
    Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / MAX_COLLISION_SUBSTEP),
  );
  const stepDx = dx / steps;
  const stepDy = dy / steps;

  for (let i = 0; i < steps; i += 1) {
    const xr = sweepAxis(body, stepDx, solids, "x");
    if (xr.hit) hitX = true;
    const yr = sweepAxis(body, stepDy, solids, "y");
    if (yr.hit) hitY = true;
    if (yr.onGround) onGround = true;
  }
  return { hitX, hitY, onGround };
}

/** Resolves horizontal then vertical AABB movement against solid colliders. */
export function moveAndCollide(
  body: Rect & { vx: number; vy: number; onGround: boolean },
  solids: Rect[],
  dt: number,
): void {
  const result = sweepRectAgainstSolids(
    body,
    body.vx * dt,
    body.vy * dt,
    solids,
  );
  if (result.hitX) body.vx = 0;
  if (result.hitY) body.vy = 0;
  body.onGround = result.onGround;
}
