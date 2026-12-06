import { CHAT_OPACITY_STEPS } from "./save.js";

export type ChatOpacityStep = (typeof CHAT_OPACITY_STEPS)[number];

export const DOCK_CONTROL_GAP = 10;
export const DOCK_NARROW_THRESHOLD = 150;
export const DOCK_MAX_BAR_WIDTH = 320;
export const DOCK_PILL_MAX_WIDTH = 104;
export const DOCK_DEFAULT_BAR_HEIGHT = 38;
export const DOCK_DEFAULT_PILL_HEIGHT = 34;

export interface RectLike {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface ViewportMetrics {
  width: number;
  height: number;
  offsetLeft: number;
  offsetTop: number;
  safeTop: number;
  safeRight: number;
  safeBottom: number;
  safeLeft: number;
}

export interface SafeBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface FeedPosition {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type MobileDockMode = "bar" | "pill" | "expanded";

export interface MobileDockLayoutParams {
  viewport: ViewportMetrics;
  layoutHeight?: number;
  dpadRect: RectLike | null;
  actionsRect: RectLike | null;
  dockHeight: number;
  inputFocused: boolean;
  expanded: boolean;
  gap?: number;
  narrowThreshold?: number;
  maxBarWidth?: number;
  pillMaxWidth?: number;
}

export interface MobileDockLayout {
  mode: MobileDockMode;
  narrow: boolean;
  availableWidth: number;
  corridorLeft: number;
  corridorRight: number;
  left: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
  useTopPosition: boolean;
  rect: RectLike;
}

/** Normalize persisted or legacy chat opacity to one of `[0.9, 0.55, 0.25]`. */
export function normalizeChatOpacity(value: unknown): ChatOpacityStep {
  if (value === 0.9 || value === 0.55 || value === 0.25) return value;
  if (value === 0.45) return 0.55;
  if (value === 0.2) return 0.25;
  return 0.9;
}

/** Advance to the next opacity step in `[0.9, 0.55, 0.25]`. */
export function nextChatOpacity(current: number): ChatOpacityStep {
  const normalized = normalizeChatOpacity(current);
  const idx = CHAT_OPACITY_STEPS.indexOf(normalized);
  return CHAT_OPACITY_STEPS[(idx + 1) % CHAT_OPACITY_STEPS.length];
}

/** Read current viewport and CSS safe-area inset metrics from the browser globals. */
export function readViewportMetrics(): ViewportMetrics {
  const vv = typeof window !== "undefined" ? window.visualViewport : null;
  const width = vv ? vv.width : typeof window !== "undefined" ? window.innerWidth : 1280;
  const height = vv ? vv.height : typeof window !== "undefined" ? window.innerHeight : 720;
  const offsetLeft = vv ? vv.offsetLeft : 0;
  const offsetTop = vv ? vv.offsetTop : 0;

  let safeTop = 0;
  let safeRight = 0;
  let safeBottom = 0;
  let safeLeft = 0;
  if (typeof getComputedStyle === "function" && typeof document !== "undefined") {
    const cs = getComputedStyle(document.documentElement);
    safeTop = parseFloat(cs.getPropertyValue("--sat")) || 0;
    safeRight = parseFloat(cs.getPropertyValue("--sar")) || 0;
    safeBottom = parseFloat(cs.getPropertyValue("--sab")) || 0;
    safeLeft = parseFloat(cs.getPropertyValue("--sal")) || 0;
  }

  return { width, height, offsetLeft, offsetTop, safeTop, safeRight, safeBottom, safeLeft };
}

/** Compute drag/clamp safe bounds within `visualViewport` and `env(safe-area-inset-*)`. */
export function computeSafeBounds(vp: ViewportMetrics, margin = 8): SafeBounds {
  return {
    left: vp.offsetLeft + Math.max(margin, vp.safeLeft),
    top: vp.offsetTop + Math.max(margin, vp.safeTop),
    right: vp.offsetLeft + vp.width - Math.max(margin, vp.safeRight),
    bottom: vp.offsetTop + vp.height - Math.max(margin, vp.safeBottom),
  };
}

/**
 * Compute clamped coordinates for the top message feed window (`#room-chat-root`).
 * When `savedX < 0 || savedY < 0`, defaults to top-center (`bounds.top + 8`).
 */
export function computeFeedPosition(
  bounds: SafeBounds,
  panelWidth: number,
  panelHeight: number,
  savedX: number,
  savedY: number,
): FeedPosition {
  const rawX =
    savedX < 0 || savedY < 0
      ? bounds.left + (bounds.right - bounds.left - panelWidth) / 2
      : savedX;
  const rawY = savedX < 0 || savedY < 0 ? bounds.top + 8 : savedY;

  const maxX = Math.max(bounds.left, bounds.right - panelWidth);
  const maxY = Math.max(bounds.top, bounds.bottom - panelHeight);
  const x = Math.round(Math.max(bounds.left, Math.min(maxX, rawX)));
  const y = Math.round(Math.max(bounds.top, Math.min(maxY, rawY)));
  return { x, y, width: panelWidth, height: panelHeight };
}

/** Compute axis-aligned intersection area in px^2 between two layout rects. */
export function computeRectIntersectionArea(a: RectLike, b: RectLike): number {
  const overlapX = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const overlapY = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return overlapX * overlapY;
}

/** Read a plain `RectLike` from any element-like object with `getBoundingClientRect`. */
export function readRectLike(node: { getBoundingClientRect(): RectLike } | null | undefined): RectLike | null {
  if (!node) return null;
  const { left, top, right, bottom, width, height } = node.getBoundingClientRect();
  return { left, top, right, bottom, width, height };
}

/** Return true when two rects have strictly positive overlapping area. */
export function rectsIntersect(a: RectLike, b: RectLike): boolean {
  return computeRectIntersectionArea(a, b) > 0;
}

function clampCenteredInCorridor(
  corridorLeft: number,
  corridorRight: number,
  availableWidth: number,
  targetWidth: number,
): { left: number; width: number } {
  const width = Math.max(0, Math.floor(Math.min(targetWidth, availableWidth)));
  const maxLeft = Math.max(corridorLeft, corridorRight - width);
  const centered = Math.round(corridorLeft + (availableWidth - width) / 2);
  const left = Math.max(corridorLeft, Math.min(maxLeft, centered));
  return { left, width };
}

/**
 * Compute zero-overlap mobile landscape layout for `#room-chat-dock` between
 * `.touch-dpad` and `.touch-actions`, with narrow-corridor pill fallback
 * (`availableWidth < 150px`) and keyboard-aware expansion above `visualViewport`.
 */
export function computeMobileDockLayout(params: MobileDockLayoutParams): MobileDockLayout {
  const vp = params.viewport;
  const gap = params.gap ?? DOCK_CONTROL_GAP;
  const narrowThreshold = params.narrowThreshold ?? DOCK_NARROW_THRESHOLD;
  const maxBarWidth = params.maxBarWidth ?? DOCK_MAX_BAR_WIDTH;
  const pillMaxWidth = params.pillMaxWidth ?? DOCK_PILL_MAX_WIDTH;
  const h = Math.max(28, params.dockHeight);

  const corridorLeft =
    params.dpadRect && params.dpadRect.width > 0
      ? params.dpadRect.right + gap
      : vp.offsetLeft + Math.max(12, vp.safeLeft);
  const corridorRight =
    params.actionsRect && params.actionsRect.width > 0
      ? params.actionsRect.left - gap
      : vp.offsetLeft + vp.width - Math.max(12, vp.safeRight);

  const availableWidth = Math.max(0, corridorRight - corridorLeft);
  const narrow = availableWidth < narrowThreshold;
  const bottom = Math.max(10, vp.safeBottom);
  const layoutHeight = params.layoutHeight ?? vp.height;
  const keyboardOpen = vp.height < layoutHeight - 40 || vp.offsetTop > 0;

  let mode: MobileDockMode;
  let left: number;
  let width: number;
  let top: number;
  let useTopPosition = false;

  if (narrow && (params.expanded || params.inputFocused)) {
    mode = "expanded";
    const safeL = Math.max(8, vp.safeLeft);
    const safeR = Math.max(8, vp.safeRight);
    const maxW = Math.max(0, vp.width - safeL - safeR);
    width = Math.round(Math.min(420, maxW));
    left = Math.round(vp.offsetLeft + safeL + Math.max(0, maxW - width) / 2);
    top = Math.round(Math.max(vp.offsetTop + 4, vp.offsetTop + vp.height - h));
    useTopPosition = true;
  } else if (narrow) {
    mode = "pill";
    ({ left, width } = clampCenteredInCorridor(
      corridorLeft,
      corridorRight,
      availableWidth,
      pillMaxWidth,
    ));
    top = Math.round(vp.offsetTop + vp.height - bottom - h);
  } else {
    mode = "bar";
    ({ left, width } = clampCenteredInCorridor(
      corridorLeft,
      corridorRight,
      availableWidth,
      maxBarWidth,
    ));
    if (params.inputFocused && keyboardOpen) {
      top = Math.round(Math.max(vp.offsetTop + 4, vp.offsetTop + vp.height - h));
      useTopPosition = true;
    } else {
      top = Math.round(vp.offsetTop + vp.height - bottom - h);
    }
  }

  return {
    mode,
    narrow,
    availableWidth,
    corridorLeft,
    corridorRight,
    left,
    top,
    bottom,
    width,
    height: h,
    useTopPosition,
    rect: {
      left,
      top,
      right: left + width,
      bottom: top + h,
      width,
      height: h,
    },
  };
}
