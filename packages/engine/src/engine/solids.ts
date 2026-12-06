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

/** Resolves horizontal then vertical AABB movement against solid colliders. */
export function moveAndCollide(
  body: Rect & { vx: number; vy: number; onGround: boolean },
  solids: Rect[],
  dt: number,
): void {
  body.x += body.vx * dt;
  for (const s of solids) {
    if (rectsOverlap(body, s)) {
      if (body.vx > 0) body.x = s.x - body.w;
      else if (body.vx < 0) body.x = s.x + s.w;
      body.vx = 0;
    }
  }

  body.y += body.vy * dt;
  body.onGround = false;
  for (const s of solids) {
    if (rectsOverlap(body, s)) {
      if (body.vy > 0) {
        body.y = s.y - body.h;
        body.vy = 0;
        body.onGround = true;
      } else if (body.vy < 0) {
        body.y = s.y + s.h;
        body.vy = 0;
      }
    }
  }
}
