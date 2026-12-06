import { getBossBlueprint } from "../boss/registry.js";
import { type GameState, type Rect, VIEW_H, VIEW_W } from "../types.js";

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/** Returns the active boss bounding box for boss-stage camera framing, if any. */
export function getBossCameraRect(
  stageKind: GameState["stageKind"],
  pluginState: GameState["pluginState"],
): Rect | null {
  if (stageKind !== "boss") return null;
  const raw = pluginState?.boss;
  if (!raw || typeof raw !== "object") return null;
  const b = raw as {
    bossId?: string;
    x?: number;
    y?: number;
    spawnPos?: { x: number; y: number };
    behavior?: string;
  };
  if (b.behavior === "defeated") return null;
  const x = typeof b.x === "number" ? b.x : b.spawnPos?.x;
  const y = typeof b.y === "number" ? b.y : b.spawnPos?.y;
  if (typeof x !== "number" || typeof y !== "number") return null;
  const bp = typeof b.bossId === "string" ? getBossBlueprint(b.bossId) : undefined;
  return {
    x,
    y,
    w: bp?.hitboxSize.w ?? 68,
    h: bp?.hitboxSize.h ?? 74,
  };
}

/** Computes target camera viewport position and zoom to keep both heroes (and boss) framed. */
export function computeCameraTarget(
  foxy: Rect,
  hamsy: Rect,
  worldW: number,
  worldH: number,
  bossRect?: Rect | null,
): { x: number; y: number; zoom: number } {
  const fx = foxy.x + foxy.w / 2;
  const fy = foxy.y + foxy.h / 2;
  const hx = hamsy.x + hamsy.w / 2;
  const hy = hamsy.y + hamsy.h / 2;

  if (bossRect) {
    const playersMidX = (fx + hx) / 2;
    const playersMidY = (fy + hy) / 2;
    const bx = bossRect.x + bossRect.w / 2;
    const by = bossRect.y + bossRect.h / 2;
    const midX = 0.65 * playersMidX + 0.35 * bx;
    const midY = 0.65 * playersMidY + 0.35 * by;

    const minX = Math.min(fx, hx, bx);
    const maxX = Math.max(fx, hx, bx);
    const minY = Math.min(fy, hy, bossRect.y - 72);
    const maxY = Math.max(fy, hy, bossRect.y + bossRect.h);

    const spanX = Math.max(
      maxX - minX + 280,
      Math.abs(midX - minX) * 2 + 160,
      Math.abs(maxX - midX) * 2 + 160,
    );
    const spanY = Math.max(
      maxY - minY + 180,
      Math.abs(midY - minY) * 2 + 110,
      Math.abs(maxY - midY) * 2 + 110,
    );
    const zoom = clamp(
      Math.min(VIEW_W / spanX, VIEW_H / spanY, 1.0),
      0.66,
      1.0,
    );

    const visibleW = VIEW_W / zoom;
    const visibleH = VIEW_H / zoom;
    return {
      x: clamp(midX - visibleW / 2, 0, Math.max(0, worldW - visibleW)),
      y: clamp(midY - visibleH / 2, 0, Math.max(0, worldH - visibleH)),
      zoom,
    };
  }

  const spanX = Math.abs(fx - hx) + 280;
  const spanY = Math.abs(fy - hy) + 210;
  const zoom = clamp(
    Math.min(VIEW_W / spanX, VIEW_H / spanY, 1.0),
    0.76,
    1.0,
  );

  const visibleW = VIEW_W / zoom;
  const visibleH = VIEW_H / zoom;
  const midX = (fx + hx) / 2;
  const midY = (fy + hy) / 2;

  return {
    x: clamp(midX - visibleW / 2, 0, Math.max(0, worldW - visibleW)),
    y: clamp(midY - visibleH / 2, 0, Math.max(0, worldH - visibleH)),
    zoom,
  };
}
