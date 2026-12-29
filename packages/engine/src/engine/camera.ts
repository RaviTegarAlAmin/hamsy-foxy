import { getBossBlueprint } from "../boss/registry.js";
import {
  type CharacterId,
  type GameState,
  type Rect,
  VIEW_H,
  VIEW_W,
} from "../types.js";

export const TOP_HUD_SAFE_PX = 92;
export const BOTTOM_SAFE_PX = 56;
export const SIDE_SAFE_PX = 96;
export const SAFE_BOX_W = VIEW_W - SIDE_SAFE_PX * 2; // 768
export const SAFE_BOX_H = VIEW_H - TOP_HUD_SAFE_PX - BOTTOM_SAFE_PX; // 392
export const MIN_COOP_ZOOM = 0.68;
export const HUD_AUTOFADE_Y_PX = 104;

export type CameraViewMode = "solo" | "local2p" | "online";

export interface CameraViewOptions {
  mode: CameraViewMode;
  activeRole?: CharacterId;
  bossRect?: Rect | null;
}

export interface CameraView {
  x: number;
  y: number;
  zoom: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/** Projects a world-space point into 960x540 screen-space coordinates. */
export function projectWorldToScreen(
  wx: number,
  wy: number,
  cam: CameraView,
): { x: number; y: number } {
  return {
    x: (wx - cam.x) * cam.zoom,
    y: (wy - cam.y) * cam.zoom,
  };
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

function clampCamY(
  rawY: number,
  worldH: number,
  zoom: number,
  topMostHeroY: number,
): number {
  const visibleH = VIEW_H / zoom;
  const maxCamY = Math.max(0, worldH - visibleH);
  // Allow slight negative camY only if needed so high-elevation heroes never clip under Top HUD
  const neededMinCamY = topMostHeroY - TOP_HUD_SAFE_PX / zoom;
  const minCamY = neededMinCamY < 0 ? Math.max(-TOP_HUD_SAFE_PX / zoom, neededMinCamY) : 0;
  return clamp(rawY, minCamY, maxCamY);
}

/**
 * Mode-Smart Co-op Camera with Smooth Dynamic Zoom & HUD-Safe Framing.
 * - `solo` / `online`: weights active/local hero at 0.85 (0.15 partner) and guarantees active hero
 *   stays inside [x: 180..780, y: 108..460] so an idle/remote partner never drags them behind HUD.
 * - `local2p`: frames both live heroes (and boss if present) inside the 768x392 HUD-safe box
 *   using smooth dynamic zoom [0.68x..1.00x].
 */
export function computeCameraView(
  foxy: Rect,
  hamsy: Rect,
  worldW: number,
  worldH: number,
  options: CameraViewOptions = { mode: "local2p" },
): CameraView {
  const fx = foxy.x + foxy.w / 2;
  const fy = foxy.y + foxy.h / 2;
  const hx = hamsy.x + hamsy.w / 2;
  const hy = hamsy.y + hamsy.h / 2;
  const safeCenterX = VIEW_W / 2; // 480
  const safeCenterY = (TOP_HUD_SAFE_PX + (VIEW_H - BOTTOM_SAFE_PX)) / 2; // 288
  const bossRect = options.bossRect ?? null;

  if (options.mode === "solo" || options.mode === "online") {
    const active = options.activeRole === "hamsy" ? hamsy : foxy;
    const partner = options.activeRole === "hamsy" ? foxy : hamsy;
    const ax = active.x + active.w / 2;
    const ay = active.y + active.h / 2;
    const px = partner.x + partner.w / 2;
    const py = partner.y + partner.h / 2;

    let focusX = 0.85 * ax + 0.15 * px;
    let focusY = 0.85 * ay + 0.15 * py;
    let zoom = 1.0;

    if (bossRect) {
      const bx = bossRect.x + bossRect.w / 2;
      const by = bossRect.y + bossRect.h / 2;
      focusX = 0.72 * ax + 0.08 * px + 0.2 * bx;
      focusY = 0.72 * ay + 0.08 * py + 0.2 * by;
      const minX = Math.min(active.x, bossRect.x);
      const maxX = Math.max(active.x + active.w, bossRect.x + bossRect.w);
      const minY = Math.min(active.y, bossRect.y);
      const maxY = Math.max(active.y + active.h, bossRect.y + bossRect.h);
      const reqW = Math.max(1, maxX - minX + 96);
      const reqH = Math.max(1, maxY - minY + 72);
      zoom = clamp(Math.min(1.0, SAFE_BOX_W / reqW, SAFE_BOX_H / reqH), 0.74, 1.0);
    }

    const visibleW = VIEW_W / zoom;
    const maxCamX = Math.max(0, worldW - visibleW);
    let camX = clamp(focusX - safeCenterX / zoom, 0, maxCamX);
    let camY = clampCamY(focusY - safeCenterY / zoom, worldH, zoom, active.y);

    // Hard-clamp so active hero is 100% guaranteed inside [x: 180..780, y: 108..460]
    const minHeroCamX = (active.x + active.w) - 780 / zoom;
    const maxHeroCamX = active.x - 180 / zoom;
    if (minHeroCamX <= maxHeroCamX) {
      camX = clamp(camX, Math.max(0, minHeroCamX), Math.min(maxCamX, maxHeroCamX));
    }

    const minHeroCamY = (active.y + active.h) - 460 / zoom;
    const maxHeroCamY = active.y - 108 / zoom;
    if (minHeroCamY <= maxHeroCamY) {
      const visibleH = VIEW_H / zoom;
      const worldMaxCamY = Math.max(0, worldH - visibleH);
      const allowedMinCamY = Math.min(0, active.y - TOP_HUD_SAFE_PX / zoom);
      camY = clamp(camY, Math.max(allowedMinCamY, minHeroCamY), Math.min(worldMaxCamY, maxHeroCamY));
    }

    return { x: camX, y: camY, zoom };
  }

  // Shared-screen local2p (and default simulation camera)
  const heroMinX = Math.min(foxy.x, hamsy.x);
  const heroMaxX = Math.max(foxy.x + foxy.w, hamsy.x + hamsy.w);
  const heroMinY = Math.min(foxy.y, hamsy.y);
  const heroMaxY = Math.max(foxy.y + foxy.h, hamsy.y + hamsy.h);

  if (bossRect) {
    const playersMidX = (fx + hx) / 2;
    const playersMidY = (fy + hy) / 2;
    const bx = bossRect.x + bossRect.w / 2;
    const by = bossRect.y + bossRect.h / 2;
    const midX = 0.65 * playersMidX + 0.35 * bx;
    const midY = 0.65 * playersMidY + 0.35 * by;

    const minX = Math.min(heroMinX, bossRect.x);
    const maxX = Math.max(heroMaxX, bossRect.x + bossRect.w);
    const minY = Math.min(heroMinY, bossRect.y - 24);
    const maxY = Math.max(heroMaxY, bossRect.y + bossRect.h);

    const reqW = Math.max(
      maxX - minX + 120,
      Math.abs(midX - minX) * 2 + 64,
      Math.abs(maxX - midX) * 2 + 64,
    );
    const reqH = Math.max(
      maxY - minY + 64,
      Math.abs(midY - minY) * 2 + 48,
      Math.abs(maxY - midY) * 2 + 48,
    );
    const zoom = clamp(
      Math.min(1.0, SAFE_BOX_W / Math.max(1, reqW), SAFE_BOX_H / Math.max(1, reqH)),
      MIN_COOP_ZOOM,
      1.0,
    );
    const visibleW = VIEW_W / zoom;
    const visibleH = VIEW_H / zoom;
    let camX = clamp(midX - safeCenterX / zoom, 0, Math.max(0, worldW - visibleW));
    let camY = clampCamY(midY - safeCenterY / zoom, worldH, zoom, heroMinY);

    // Ensure neither hero clips Top HUD or bottom edge whenever their vertical span fits
    const minCamYForBottom = heroMaxY - (VIEW_H - BOTTOM_SAFE_PX) / zoom;
    const maxCamYForTop = heroMinY - TOP_HUD_SAFE_PX / zoom;
    const worldMaxCamY = Math.max(0, worldH - visibleH);
    if (minCamYForBottom <= maxCamYForTop) {
      const allowedMinCamY = Math.min(0, maxCamYForTop);
      camY = clamp(camY, Math.max(allowedMinCamY, minCamYForBottom), Math.min(worldMaxCamY, maxCamYForTop));
    } else {
      const hardBot = heroMaxY - 500 / zoom;
      const hardTop = heroMinY - 88 / zoom;
      if (hardBot <= hardTop) {
        const allowedMinCamY = Math.min(0, hardTop);
        camY = clamp(camY, Math.max(allowedMinCamY, hardBot), Math.min(worldMaxCamY, hardTop));
      }
    }

    return { x: camX, y: camY, zoom };
  }

  const reqW = Math.max(1, heroMaxX - heroMinX + 96);
  const reqH = Math.max(1, heroMaxY - heroMinY + 48);
  const zoom = clamp(
    Math.min(1.0, SAFE_BOX_W / reqW, SAFE_BOX_H / reqH),
    MIN_COOP_ZOOM,
    1.0,
  );

  const visibleW = VIEW_W / zoom;
  const visibleH = VIEW_H / zoom;
  const midX = (heroMinX + heroMaxX) / 2;
  const midY = (heroMinY + heroMaxY) / 2;

  const camX = clamp(midX - safeCenterX / zoom, 0, Math.max(0, worldW - visibleW));
  let camY = clampCamY(midY - safeCenterY / zoom, worldH, zoom, heroMinY);

  if ((heroMaxY - heroMinY) * zoom <= SAFE_BOX_H) {
    const minCamYForBottom = heroMaxY - (VIEW_H - BOTTOM_SAFE_PX) / zoom;
    const maxCamYForTop = heroMinY - TOP_HUD_SAFE_PX / zoom;
    if (minCamYForBottom <= maxCamYForTop) {
      const worldMaxCamY = Math.max(0, worldH - visibleH);
      const allowedMinCamY = Math.min(0, maxCamYForTop);
      camY = clamp(camY, Math.max(allowedMinCamY, minCamYForBottom), Math.min(worldMaxCamY, maxCamYForTop));
    }
  }

  return { x: camX, y: camY, zoom };
}

/** Smoothly advances current camera toward target using exponential damping. */
export function stepCameraView(
  current: CameraView,
  target: CameraView,
  dt: number,
  stiffness = 7,
): CameraView {
  const alpha = 1 - Math.exp(-stiffness * Math.max(0, dt));
  return {
    x: current.x + (target.x - current.x) * alpha,
    y: current.y + (target.y - current.y) * alpha,
    zoom: current.zoom + (target.zoom - current.zoom) * alpha,
  };
}

/** Backwards-compatible helper defaulting to shared-screen local2p camera framing. */
export function computeCameraTarget(
  foxy: Rect,
  hamsy: Rect,
  worldW: number,
  worldH: number,
  bossRect?: Rect | null,
): CameraView {
  return computeCameraView(foxy, hamsy, worldW, worldH, {
    mode: "local2p",
    bossRect,
  });
}
