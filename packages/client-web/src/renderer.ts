import type { AssetManager, SpriteAtlas } from "./assets.js";
import {
  BIRD_ROPE_CONFIG,
  type CameraView,
  type CameraViewMode,
  type CharacterId,
  DECOY_COOLDOWN_SEC,
  HUD_AUTOFADE_Y_PX,
  TOP_HUD_SAFE_PX,
  findReachableBirdAnchor,
  getMechanicPlugins,
  projectWorldToScreen,
  type GameState,
  VIEW_H,
  VIEW_W,
} from "@hamsy/engine";
import { COOP_PING_LABELS, type CoopPingKind } from "@hamsy/protocol";

export interface ActiveCoopPing {
  sender: CharacterId;
  kind: CoopPingKind;
  x: number;
  y: number;
  ageSec: number;
  durationSec: number;
}

export interface RenderViewOptions {
  camera?: CameraView;
  mode?: CameraViewMode;
  activeRole?: CharacterId;
  hudAlpha?: number;
  activePings?: ActiveCoopPing[];
  speaking?: { foxy?: boolean; hamsy?: boolean };
}

/**
 * Slim Declarative Renderer powered by AssetManager's reusable SpriteAtlas.
 * Blits cached offscreen sprites & tile patterns with Co-op Camera2D — zero per-frame allocations.
 */
export function renderGame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  assets: AssetManager,
  viewOpts?: RenderViewOptions,
): void {
  const t = state.elapsedSec;
  const atlas = assets.getAtlas(ctx);
  const cam = viewOpts?.camera ?? state.camera;
  const mode: CameraViewMode = viewOpts?.mode ?? "local2p";
  const activeRole: CharacterId = viewOpts?.activeRole ?? "foxy";
  ctx.imageSmoothingEnabled = false;

  // 1. Pre-baked parallax backdrop + live accents
  ctx.drawImage(assets.getBackdrop(state.levelId, state.levelIndex, state.themeId), 0, 0);
  drawParallaxAccents(ctx, state, atlas, t, cam);

  // 2. World-space pass with smooth Co-op Camera2D
  ctx.save();
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));

  drawPlatformsAndBridges(ctx, state, atlas, t);
  drawConduitLines(ctx, state, t);
  drawMechanismsAndProps(ctx, state, atlas, t);
  for (const plugin of getMechanicPlugins()) {
    if (plugin.render) {
      plugin.render(ctx, state, atlas.pluginSprites[plugin.id] ?? {}, t);
    }
  }
  drawFoundryColossusDetails(ctx, state, t);
  drawEntities(ctx, state, atlas, t);
  drawHints(ctx, state);
  if (viewOpts?.speaking?.foxy) {
    drawSpeakingHalo(ctx, state.foxy.x + state.foxy.w / 2, state.foxy.y - 10, "#3cc7b2", t);
  }
  if (viewOpts?.speaking?.hamsy) {
    drawSpeakingHalo(ctx, state.hamsy.x + state.hamsy.w / 2, state.hamsy.y - 10, "#ffd452", t);
  }
  if (viewOpts?.activePings && viewOpts.activePings.length > 0) {
    drawCoopPings(ctx, state, viewOpts.activePings);
  }
  ctx.restore();

  // 3. Off-screen partner pill in solo / online modes
  if (mode === "solo" || mode === "online") {
    drawOffscreenPartnerPill(ctx, state, cam, mode, activeRole);
  }

  // 4. Pinned screen-space HUD & Banter (with Top HUD auto-fade when hero nears top!)
  if (state.activeBanter) drawBanterBubble(ctx, state);
  const foxyScreenY = projectWorldToScreen(state.foxy.x, state.foxy.y, cam).y;
  const hamsyScreenY = projectWorldToScreen(state.hamsy.x, state.hamsy.y, cam).y;
  const nearTopHud = foxyScreenY < HUD_AUTOFADE_Y_PX || hamsyScreenY < HUD_AUTOFADE_Y_PX;
  const hudAlpha = viewOpts?.hudAlpha ?? (nearTopHud ? 0.3 : 1.0);
  ctx.save();
  ctx.globalAlpha = hudAlpha;
  drawHud(ctx, state, atlas, viewOpts?.speaking);
  for (const plugin of getMechanicPlugins()) {
    plugin.renderHud?.(ctx, state, atlas.pluginSprites[plugin.id] ?? {}, t);
  }
  ctx.restore();

  if (state.roomCompleteTimer > 0 && !state.actComplete) {
    drawBanner(ctx, "GATE UNLOCKED!", "Advancing deeper into Baron Corvus's Estate...");
  } else if (state.actComplete) {
    const actBanner = state.levelId.startsWith("act2-")
      ? "ACT 2 COMPLETE · GRAND GEARWORKS CLEARED!"
      : "ACT 1 COMPLETE · COURTYARD CLEARED!";
    drawBanner(
      ctx,
      actBanner,
      `Sunseeds: ${state.totalSunseeds} · Press R to Replay or Pick Another Stage`,
    );
  }
}

function drawFoundryColossusDetails(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  t: number,
): void {
  const boss = state.pluginState?.boss as
    | {
        bossId?: string;
        spriteVariant?: string;
        behavior?: string;
        phase?: number;
        x?: number;
        y?: number;
        vx?: number;
        facing?: number;
        arenaBounds?: { x: number; y: number; w: number; h: number };
      }
    | undefined;
  if (!boss) return;
  const variant = boss.spriteVariant ?? "";
  const isFoundry =
    boss.bossId === "foundry_colossus" || variant.startsWith("foundry_");
  if (!isFoundry) return;

  const bx = boss.x ?? 0;
  const by = boss.y ?? 0;
  const bw = 80;
  const bh = 76;
  const cx = bx + bw / 2;
  const cy = by + bh / 2;
  const bounds = boss.arenaBounds ?? { x: 20, y: 20, w: 1380, h: 640 };

  ctx.save();

  // 1. Upper Foundry Ceiling Gantry Rail (Phase 2 crawler track)
  const railY = 222;
  ctx.fillStyle = "#2d353b";
  ctx.strokeStyle = "#1a141c";
  ctx.lineWidth = 2;
  ctx.fillRect(bounds.x + 8, railY, bounds.w - 16, 12);
  ctx.strokeRect(bounds.x + 8, railY, bounds.w - 16, 12);
  ctx.fillStyle = boss.phase === 2 ? "#ff9b30" : "#8a6230";
  for (let rx = bounds.x + 28; rx < bounds.x + bounds.w - 28; rx += 48) {
    ctx.fillRect(rx, railY + 4, 16, 4);
  }

  if (boss.behavior === "defeated") {
    // Rising defeat steam plumes from blown top boiler hatch
    for (let i = 0; i < 4; i += 1) {
      const rise = (t * 60 + i * 18) % 54;
      ctx.fillStyle = `rgba(218, 240, 248, ${(0.65 * (1 - rise / 54)).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(cx + Math.sin(t * 5 + i) * 7, by + 18 - rise, 5 + rise * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // 2. Phase-specific live industrial articulation & furnace core glow
  const corePulse = 0.72 + Math.sin(t * 11) * 0.24;
  if (variant === "foundry_tread_crusher") {
    // Animated caterpillar tread teeth along bottom chassis
    const treadShift = ((t * (Math.abs(boss.vx ?? 0) > 10 ? 90 : 28)) % 12);
    ctx.fillStyle = "#e3b254";
    for (let tx = bx + 10 + treadShift; tx < bx + bw - 10; tx += 12) {
      ctx.fillRect(Math.round(tx), Math.round(by + bh - 4), 5, 3);
    }
    // Pulsing furnace core grille glow
    ctx.fillStyle = `rgba(255, 148, 46, ${(corePulse * 0.45).toFixed(2)})`;
    ctx.fillRect(Math.round(bx + 22), Math.round(by + 23), 36, 26);
    // Twin smokestack steam-vent jets during telegraph / attack
    if (boss.behavior === "telegraph" || boss.behavior === "attack") {
      for (const sx of [bx + 19, bx + 61]) {
        for (let i = 0; i < 3; i += 1) {
          const rise = (t * 110 + i * 16) % 44;
          ctx.fillStyle = `rgba(235, 248, 255, ${(0.75 * (1 - rise / 44)).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(sx + Math.sin(t * 14 + i) * 4, by + 2 - rise, 4 + rise * 0.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (variant === "foundry_ceiling_crawler") {
    // Articulated overhead rail clamp arms gripping the ceiling gantry beam
    ctx.strokeStyle = "#d99e32";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx + 18, by + 6);
    ctx.lineTo(bx + 18, railY + 6);
    ctx.moveTo(bx + bw - 18, by + 6);
    ctx.lineTo(bx + bw - 18, railY + 6);
    ctx.stroke();
    // Glowing slag dropper belly aura
    ctx.fillStyle = `rgba(255, 120, 42, ${(corePulse * 0.5).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(cx, by + 56, 13, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === "foundry_twin_pincer") {
    // Articulated oscillating twin hydraulic pincers flanking the boiler core
    const pinch = Math.sin(t * 10) * 5;
    ctx.strokeStyle = "#ffcf4a";
    ctx.lineWidth = 2.5;
    for (const side of [-1, 1] as const) {
      const armX = cx + side * (bw * 0.52);
      ctx.beginPath();
      ctx.moveTo(cx + side * 24, cy);
      ctx.lineTo(armX + side * 8, cy - 12 - pinch);
      ctx.moveTo(cx + side * 24, cy);
      ctx.lineTo(armX + side * 8, cy + 12 + pinch);
      ctx.stroke();
    }
    // Overloaded crimson-amber boiler core aura
    ctx.strokeStyle = `rgba(255, 76, 58, ${(corePulse * 0.85).toFixed(2)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 18 + Math.sin(t * 14) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawOffscreenPartnerPill(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  cam: CameraView,
  mode: CameraViewMode,
  activeRole: CharacterId,
): void {
  const partnerRole: CharacterId = activeRole === "foxy" ? "hamsy" : "foxy";
  const partner = partnerRole === "foxy" ? state.foxy : state.hamsy;
  const pt = projectWorldToScreen(partner.x + partner.w / 2, partner.y + partner.h / 2, cam);
  const inBounds =
    pt.x >= 24 && pt.x <= VIEW_W - 24 && pt.y >= TOP_HUD_SAFE_PX && pt.y <= VIEW_H - 24;
  if (inBounds) return;

  const arrow =
    pt.y < TOP_HUD_SAFE_PX
      ? "↑"
      : pt.y > VIEW_H - 24
        ? "↓"
        : pt.x < 24
          ? "←"
          : "→";
  const label =
    mode === "solo"
      ? `[TAB] ${partnerRole.toUpperCase()} ${arrow}`
      : `${partnerRole.toUpperCase()} ${arrow}`;
  const pillW = mode === "solo" ? 124 : 88;
  const pillH = 22;
  const px = Math.max(14, Math.min(VIEW_W - pillW - 14, pt.x - pillW / 2));
  const py = Math.max(TOP_HUD_SAFE_PX + 4, Math.min(VIEW_H - pillH - 14, pt.y - pillH / 2));
  const accent = partnerRole === "foxy" ? "#3cc7b2" : "#ffd452";

  ctx.save();
  ctx.fillStyle = "rgba(18, 24, 30, 0.9)";
  ctx.fillRect(px, py, pillW, pillH);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, pillW, pillH);
  ctx.fillStyle = accent;
  ctx.font = "bold 10px monospace";
  ctx.textAlign = "center";
  ctx.fillText(label, px + pillW / 2, py + 14);
  ctx.restore();
}

function blitCentered(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  cx: number,
  cy: number,
  angle = 0,
  scaleX = 1,
  scaleY = 1,
): void {
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  if (angle !== 0) ctx.rotate(angle);
  if (scaleX !== 1 || scaleY !== 1) ctx.scale(scaleX, scaleY);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  ctx.restore();
}

function drawParallaxAccents(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  atlas: SpriteAtlas,
  t: number,
  cam: CameraView,
): void {
  const px = -(cam.x * 0.12);
  const towerX = 240 + state.levelIndex * 36;

  // Live clock face hands on baked clocktower
  ctx.fillStyle = "#d9c9a3";
  ctx.beginPath();
  ctx.arc(towerX + 36, 222, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#8a6230";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = "#26181c";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(towerX + 36, 222);
  ctx.lineTo(towerX + 36 + Math.cos(t * 0.4) * 12, 222 + Math.sin(t * 0.4) * 12);
  ctx.moveTo(towerX + 36, 222);
  ctx.lineTo(towerX + 36 + Math.cos(t * 0.08 - 1.2) * 8, 222 + Math.sin(t * 0.08 - 1.2) * 8);
  ctx.stroke();

  blitCentered(ctx, atlas.gearLarge, 132 + (px % 240), 134, t * 0.45);
  blitCentered(ctx, atlas.gearLarge, 842 + (px % 240), 368, -t * 0.55);

  for (const [bx, by, len] of [[162, 175, 52], [472, 268, 42], [784, 162, 56]]) {
    const lx = bx + Math.sin(t * 1.6 + bx) * 3;
    ctx.strokeStyle = "#3a2e2a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx, by - len);
    ctx.lineTo(lx, by);
    ctx.stroke();
    ctx.drawImage(atlas.lanternGlow, lx - 48, by - 40);
    ctx.drawImage(atlas.lanternBody, lx - 8, by - 1);
  }
}

function drawPlatformsAndBridges(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  atlas: SpriteAtlas,
  t: number,
): void {
  ctx.lineWidth = 2;
  for (const p of state.platforms) {
    if (p.kind === "timber") {
      ctx.fillStyle = atlas.timberPattern ?? "#6e472b";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.strokeStyle = "#26181c";
      ctx.strokeRect(p.x, p.y, p.w, p.h);
      continue;
    }

    ctx.fillStyle = atlas.stonePattern ?? "#3c4d4f";
    const bodyH = p.kind === "tunnel_roof" ? p.h - 10 : p.h;
    ctx.fillRect(p.x, p.y, p.w, bodyH);
    ctx.strokeStyle = "#1b2426";
    ctx.strokeRect(p.x, p.y, p.w, bodyH);

    if (p.kind === "mossy" || (p.kind === "tunnel_roof" && p.h >= 80)) {
      ctx.fillStyle = "#4d8c46";
      ctx.fillRect(p.x, p.y, p.w, 6);
      ctx.fillStyle = "#76b856";
      ctx.fillRect(p.x + 2, p.y + 1, p.w - 4, 3);
    }

    if (p.kind === "tunnel_roof") {
      // Riveted copper hamster tunnel casing
      ctx.fillStyle = "#915532";
      ctx.fillRect(p.x - 4, p.y + p.h - 12, p.w + 8, 12);
      ctx.strokeStyle = "#26181c";
      ctx.strokeRect(p.x - 4, p.y + p.h - 12, p.w + 8, 12);
      ctx.fillStyle = "#e0a94c";
      for (let rx = p.x + 4; rx < p.x + p.w; rx += 18) {
        ctx.fillRect(rx, p.y + p.h - 8, 4, 4);
      }
    }
  }

  for (const b of state.gearBridges) {
    blitCentered(ctx, atlas.gearSmall, b.x + b.w / 2, b.y + b.h / 2, b.extended ? t * 2.2 : 0);
    if (b.progress > 0.05) {
      const w = Math.max(12, b.w * b.progress);
      ctx.fillStyle = "#9c6d2c";
      ctx.fillRect(b.x, b.y, w, b.h);
      ctx.fillStyle = "#e3b254";
      ctx.fillRect(b.x, b.y, w, 5);
      ctx.strokeStyle = "#26181c";
      ctx.strokeRect(b.x, b.y, w, b.h);
    } else {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = "rgba(227, 178, 84, 0.35)";
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.restore();
    }
  }

  for (const g of state.brassGates) {
    const remH = g.h * (1 - g.openProgress);
    if (remH > 4) {
      ctx.fillStyle = "#7a5328";
      ctx.fillRect(g.x, g.y, g.w, remH);
      ctx.fillStyle = "#d99e32";
      ctx.fillRect(g.x + 4, g.y, 4, remH);
      ctx.fillRect(g.x + g.w - 8, g.y, 4, remH);
      ctx.strokeStyle = "#26181c";
      ctx.strokeRect(g.x, g.y, g.w, remH);
    }
  }
}

interface ConduitSource {
  x: number;
  y: number;
  active: boolean;
  color: string;
}

/**
 * Renders subtle, readable orthogonal conduit wiring connecting valves, pressure plates,
 * polarity relays, and magnet counterweights to the brassGates, gearBridges, birdRopes,
 * and reversible conveyors they control — glowing brightly when energized.
 */
function drawConduitLines(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  t: number,
): void {
  const sources = new Map<string, ConduitSource>();
  for (const v of state.valves) {
    sources.set(v.id, {
      x: v.x,
      y: v.kind === "valve" ? v.y - 24 : v.y - 14,
      active: v.activated,
      color: v.activated ? "#52e3a8" : "#e3a64b",
    });
  }
  for (const p of state.plates) {
    sources.set(p.id, {
      x: p.x + p.w * 0.5,
      y: p.y + p.h * 0.5,
      active: p.pressed,
      color: p.weightRule === "foxy" ? "#3cc7b2" : "#e3a64b",
    });
  }

  const polarityRaw = state.pluginState?.polarity as
    | {
        polarityRelays?: Array<{
          id: string;
          x: number;
          y: number;
          w: number;
          h: number;
          polarity: "plus" | "minus";
          targetId: string;
        }>;
        relays?: Array<{ id: string; active: boolean }>;
        magnetBlocks?: Array<{
          id: string;
          x: number;
          y: number;
          w: number;
          h: number;
          minX: number;
          maxX: number;
          minY: number;
          maxY: number;
          startX: number;
          startY: number;
          axis: "x" | "y";
          activatesId?: string;
          atTarget: boolean;
        }>;
        conveyors?: Array<{
          id: string;
          x: number;
          y: number;
          w: number;
          h: number;
          reversedBy?: string[];
        }>;
      }
    | undefined;

  if (polarityRaw) {
    const relayActiveById = new Map(
      (polarityRaw.relays ?? []).map((r) => [r.id, r.active]),
    );
    for (const r of polarityRaw.polarityRelays ?? []) {
      const src: ConduitSource = {
        x: r.x + r.w * 0.5,
        y: r.y + r.h * 0.5,
        active: relayActiveById.get(r.id) ?? false,
        color: r.polarity === "plus" ? "#46e0ff" : "#e08742",
      };
      sources.set(r.id, src);
      if (r.targetId) sources.set(r.targetId, src);
    }
    for (const b of polarityRaw.magnetBlocks ?? []) {
      if (!b.activatesId) continue;
      const mid =
        b.axis === "x" ? (b.minX + b.maxX) * 0.5 : (b.minY + b.maxY) * 0.5;
      const dockX = b.axis === "x" ? (b.startX <= mid ? b.maxX : b.minX) : b.x;
      const dockY = b.axis === "y" ? (b.startY <= mid ? b.maxY : b.minY) : b.y;
      sources.set(b.activatesId, {
        x: dockX + b.w * 0.5,
        y: dockY + b.h * 0.5,
        active: b.atTarget,
        color: "#e08742",
      });
    }
  }

  const drawTrace = (
    src: ConduitSource,
    tx: number,
    ty: number,
    laneOffset: number,
  ): void => {
    const elbowY = Math.min(src.y, ty) - 14 - laneOffset * 7;
    const pts: Array<[number, number]> = [
      [src.x, src.y],
      [src.x, elbowY],
      [tx, elbowY],
      [tx, ty],
    ];

    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // Dark recessed copper-pipe casing
    ctx.strokeStyle = src.active
      ? "rgba(24, 18, 22, 0.72)"
      : "rgba(24, 18, 22, 0.42)";
    ctx.lineWidth = src.active ? 5 : 4;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();

    // Inner colored signal conduit
    ctx.strokeStyle = src.color;
    ctx.globalAlpha = src.active ? 0.92 : 0.34;
    ctx.lineWidth = src.active ? 2.4 : 1.6;
    if (!src.active) ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Junction rivets at orthogonal bends
    ctx.fillStyle = src.color;
    for (const [jx, jy] of [pts[1], pts[2]]) {
      ctx.beginPath();
      ctx.arc(jx, jy, src.active ? 3 : 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Traveling energy pulse along active conduits
    if (src.active) {
      let totalLen = 0;
      const segLens: number[] = [];
      for (let i = 0; i + 1 < pts.length; i += 1) {
        const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
        segLens.push(d);
        totalLen += d;
      }
      if (totalLen > 12) {
        let rem = ((t * 140) % totalLen);
        for (let i = 0; i < segLens.length; i += 1) {
          if (rem <= segLens[i] && segLens[i] > 0) {
            const frac = rem / segLens[i];
            const px = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * frac;
            const py = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * frac;
            ctx.globalAlpha = 1;
            ctx.fillStyle = "#fff6cf";
            ctx.beginPath();
            ctx.arc(px, py, 3.2, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
          rem -= segLens[i];
        }
      }
    }

    ctx.restore();
  };

  for (const g of state.brassGates) {
    const gx = g.x + g.w * 0.5;
    const gy = g.y + 8;
    g.controlledBy.forEach((ctrlId, idx) => {
      const src = sources.get(ctrlId);
      if (src) drawTrace(src, gx, gy, idx);
    });
    // Multi-lock indicator pips on dual-key (requireAll) hub gates
    if (g.requireAll && g.controlledBy.length > 1) {
      const startX = gx - ((g.controlledBy.length - 1) * 10) * 0.5;
      g.controlledBy.forEach((ctrlId, idx) => {
        const src = sources.get(ctrlId);
        ctx.save();
        ctx.fillStyle = src?.active ? src.color : "#2d262b";
        ctx.strokeStyle = src?.color ?? "#d99e32";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(startX + idx * 10, g.y - 6, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
    }
  }

  for (const b of state.gearBridges) {
    const bx = b.x + b.w * 0.5;
    const by = b.y + b.h * 0.5;
    b.controlledBy.forEach((ctrlId, idx) => {
      const src = sources.get(ctrlId);
      if (src) drawTrace(src, bx, by, idx);
    });
  }

  for (const r of state.birdRopes) {
    (r.unlockedBy ?? []).forEach((ctrlId, idx) => {
      const src = sources.get(ctrlId);
      if (src) drawTrace(src, r.x, r.y, idx);
    });
  }

  for (const c of polarityRaw?.conveyors ?? []) {
    (c.reversedBy ?? []).forEach((ctrlId, idx) => {
      const src = sources.get(ctrlId);
      if (src) drawTrace(src, c.x + c.w * 0.5, c.y + c.h * 0.5, idx);
    });
  }
}

function drawMechanismsAndProps(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  atlas: SpriteAtlas,
  t: number,
): void {
  // Role-Locked Copper Plates
  for (const p of state.plates) {
    const yOff = p.pressed ? 5 : 0;
    ctx.fillStyle =
      p.weightRule === "foxy"
        ? p.pressed ? "#3cc7b2" : "#1f7d73"
        : p.pressed ? "#52e3a8" : "#c97a38";
    ctx.fillRect(p.x, p.y + yOff, p.w, p.h - yOff + 2);
    ctx.strokeStyle = "#26181c";
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x, p.y + yOff, p.w, p.h - yOff + 2);
    if (p.weightRule === "foxy" || p.weightRule === "hamsy") {
      ctx.fillStyle = p.weightRule === "foxy" ? "#8bf2e2" : "#ffe48a";
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.fillText(p.weightRule === "foxy" ? "P1 FOXY" : "P2 HAMSY", p.x + p.w / 2, p.y - 4);
    }
  }

  // Hamsy-only Hamster Wheel Locks ("valve") & Wrench Levers ("lever")
  for (const v of state.valves) {
    if (v.kind === "lever") {
      ctx.fillStyle = "#5c3d24";
      ctx.fillRect(v.x - 10, v.y - 8, 20, 8);
      ctx.strokeStyle = "#26181c";
      ctx.strokeRect(v.x - 10, v.y - 8, 20, 8);
      ctx.save();
      ctx.translate(v.x, v.y - 8);
      ctx.rotate(v.activated ? 0.55 : -0.55);
      ctx.strokeStyle = "#d99e32";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(0, -24); ctx.stroke();
      ctx.fillStyle = v.activated ? "#52e3a8" : "#ffcf4a";
      ctx.beginPath(); ctx.arc(0, -26, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#26181c"; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    } else {
      // Brass Hamster Wheel A-frame stand + spinning spoked wheel!
      ctx.strokeStyle = "#5c3d24";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(v.x - 18, v.y); ctx.lineTo(v.x, v.y - 26); ctx.lineTo(v.x + 18, v.y);
      ctx.stroke();
      const spinning = state.hamsy.inWheelId === v.id;
      const wheelAngle = spinning
        ? t * 11
        : v.activated
          ? t * 2.4
          : v.progress * 6;
      blitCentered(ctx, atlas.hamsterWheel, v.x, v.y - 26, wheelAngle);
    }

    if (v.progress > 0 && !v.activated) {
      const cy = v.kind === "valve" ? v.y - 26 : v.y - 18;
      const rad = v.kind === "valve" ? 29 : 18;
      ctx.strokeStyle = "#ffe45c";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(v.x, cy, rad, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * v.progress);
      ctx.stroke();
    }
    if (v.label) {
      ctx.fillStyle = v.activated ? "#7cf5c4" : "#ffe48a";
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.fillText(
        v.kind === "valve" ? `WHEEL · ${v.label}` : `WRENCH · ${v.label}`,
        v.x,
        v.kind === "valve" ? v.y - 58 : v.y - 38,
      );
    }
  }

  // Small Woodland Bird Anchor Points (Foxy carries the rope — bird ONLY serves as the tie point!)
  const foxyHandX = state.foxy.x + state.foxy.w / 2;
  const foxyHandY = state.foxy.y + 16;
  const reachableBird = !state.foxy.swingRopeId
    ? findReachableBirdAnchor(state.foxy, state.birdRopes)
    : null;

  for (const r of state.birdRopes) {
    const birdBob = r.unlocked ? Math.sin(t * 7 + r.x * 0.05) * 2.5 : 0;
    const isTied = state.foxy.swingRopeId === r.id;
    const inRange = reachableBird?.id === r.id;

    ctx.save();
    // Subtle target ring ONLY when Foxy is within rope-throw range so player knows [E] will tie!
    if (inRange) {
      ctx.strokeStyle = "rgba(60, 199, 178, 0.75)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(r.x, r.y - 6 + birdBob, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#8bf2e2";
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.fillText("[E] ROPE", r.x, r.y - 28 + birdBob);
    }

    // Draw Foxy's fixed-length woven rope ONLY while Foxy has tied it to this bird!
    if (isTied) {
      const ax = r.x;
      const ay = r.y + birdBob;
      const bx = foxyHandX;
      const by = foxyHandY;
      const speed = Math.abs(r.angularVel);
      // Catenary gravity sag at low angular speed, whipping opposite momentum at high speed.
      const sag = 8 + 14 * Math.max(0, 1 - speed / 3.2);
      const whip = Math.max(-26, Math.min(26, -r.angularVel * 16));
      const castTimer = state.foxy.swingCastTimer ?? 0;
      const castPhase =
        castTimer > 0 ? 1 - castTimer / BIRD_ROPE_CONFIG.castSnapSec : 0;
      // Brief outward tether snap when the rope first ties onto the bird anchor.
      const snap = castTimer > 0 ? Math.sin(castPhase * Math.PI) * 22 : 0;
      const cosA = Math.cos(r.angle);
      const sinA = Math.sin(r.angle);
      const midX = (ax + bx) * 0.5;
      const midY = (ay + by) * 0.5;
      const ctrlX = midX + cosA * (whip * 2 + snap);
      const ctrlY =
        midY - sinA * (whip * 2 + snap) + sag * 2;

      ctx.strokeStyle = "#221518";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(ctrlX, ctrlY, bx, by);
      ctx.stroke();

      ctx.strokeStyle = "#c88d4b";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(ctrlX, ctrlY, bx, by);
      ctx.stroke();

      ctx.save();
      ctx.strokeStyle = "#f2c37e";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(ctrlX, ctrlY, bx, by);
      ctx.stroke();
      ctx.restore();

      if (castTimer > 0) {
        ctx.fillStyle = "#fff4d0";
        ctx.beginPath();
        ctx.arc(ax, ay, 3 + castPhase * 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Small woodland bird hovering overhead as tie point
    const birdSpr = !r.unlocked
      ? atlas.birdSleep
      : Math.floor(t * 6 + r.x) % 2 === 0
        ? atlas.birdAwakeA
        : atlas.birdAwakeB;
    blitCentered(ctx, birdSpr, r.x, r.y - 8 + birdBob);
    ctx.restore();
  }

  // Checkpoints
  for (const cp of state.checkpoints) {
    ctx.fillStyle = "#5c3d24";
    ctx.fillRect(cp.x - 3, cp.y - 44, 6, 44);
    ctx.fillStyle = cp.reached ? "#3cc7b2" : "#6c7a82";
    ctx.fillRect(cp.x - 7, cp.y - 52, 14, 14);
    ctx.strokeStyle = "#26181c";
    ctx.lineWidth = 2;
    ctx.strokeRect(cp.x - 7, cp.y - 52, 14, 14);
    if (cp.reached) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.drawImage(atlas.lanternGlow, cp.x - 48, cp.y - 92);
      ctx.restore();
    }
  }

  // Hazards
  for (const h of state.hazards) {
    ctx.fillStyle = h.kind === "thorns" ? "#8a2835" : "#9c5228";
    const spikes = Math.max(2, Math.floor(h.w / 14));
    const sw = h.w / spikes;
    for (let i = 0; i < spikes; i += 1) {
      ctx.beginPath();
      ctx.moveTo(h.x + i * sw, h.y + h.h);
      ctx.lineTo(h.x + i * sw + sw / 2, h.y);
      ctx.lineTo(h.x + (i + 1) * sw, h.y + h.h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#26181c";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // Fuel Acorn Nuts (Moment-Specific Jetpack Fuel!)
  for (const nut of state.fuelNuts) {
    // Pedestal base
    ctx.fillStyle = "#4d3524";
    ctx.fillRect(nut.x - 10, nut.y + 8, 20, 6);
    if (nut.available) {
      const bob = Math.sin(t * 5 + nut.x) * 3;
      blitCentered(ctx, atlas.fuelAcornNut, nut.x, nut.y - 2 + bob);
      ctx.fillStyle = "#ffb84d";
      ctx.font = "bold 8px monospace";
      ctx.textAlign = "center";
      ctx.fillText("FUEL NUT", nut.x, nut.y - 20);
    } else {
      ctx.fillStyle = "rgba(255, 184, 77, 0.45)";
      ctx.font = "8px monospace";
      ctx.textAlign = "center";
      ctx.fillText("regrowing...", nut.x, nut.y - 4);
    }
  }

  // Sunseeds
  for (const s of state.sunseeds) {
    if (!s.collected) {
      blitCentered(ctx, atlas.sunseedOrb, s.x, s.y + Math.sin(t * 4 + s.x) * 3);
    }
  }

  // Twin-Key Exit Gate
  const ex = state.exitGate;
  ctx.fillStyle = ex.foxyReady && ex.hamsyReady ? "rgba(255, 224, 102, 0.45)" : "#2b2126";
  ctx.fillRect(ex.x, ex.y, ex.w, ex.h);
  ctx.strokeStyle = "#d99e32";
  ctx.lineWidth = 4;
  ctx.strokeRect(ex.x, ex.y, ex.w, ex.h);
  for (const [lx, on, col] of [
    [ex.x + 18, ex.foxyReady, "#3cc7b2"],
    [ex.x + ex.w - 18, ex.hamsyReady, "#ffd452"],
  ] as const) {
    ctx.fillStyle = on ? col : "#3a4045";
    ctx.beginPath();
    ctx.arc(lx, ex.y - 10, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#26181c";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = "#f5deb3";
  ctx.font = "bold 9px monospace";
  ctx.textAlign = "center";
  ctx.fillText(ex.foxyReady && ex.hamsyReady ? "OPEN!" : "2P EXIT", ex.x + ex.w / 2, ex.y - 20);
}

function drawEntities(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  atlas: SpriteAtlas,
  t: number,
): void {
  // Clockwork Decoy
  if (state.decoy) {
    blitCentered(ctx, atlas.decoyWatch, state.decoy.x + 8, state.decoy.y + 9);
  }

  // Mechanical Crow Sentries (far-reaching spotlight cone matching engine.ts hitbox 1:1)
  for (const s of state.sentries) {
    const coneH = s.visionHeight ?? 130;
    const coneTop = s.y - 14;
    const coneBot = coneTop + coneH;
    const farX = s.x + s.dir * s.visionRange;
    const distracted = s.distractedTimer > 0;
    const wakeBlink = (s.wakeBlinkTimer ?? 0) > 0;
    // ~10Hz amber <-> warning-red blink telegraph before the crow re-arms.
    const wakeFlash =
      wakeBlink ? Math.floor((s.wakeBlinkTimer ?? 0) * 10) % 2 === 0 : false;

    let coneFill: string;
    let coneStroke: string;
    let sprite: HTMLCanvasElement;
    if (wakeBlink) {
      coneFill = wakeFlash
        ? "rgba(255, 190, 60, 0.28)"
        : "rgba(255, 48, 48, 0.34)";
      coneStroke = wakeFlash
        ? "rgba(255, 214, 92, 0.85)"
        : "rgba(255, 72, 72, 0.9)";
      sprite = wakeFlash ? atlas.crowDistracted : atlas.crowSentry;
    } else if (distracted) {
      coneFill = "rgba(255, 214, 92, 0.16)";
      coneStroke = "rgba(255, 214, 92, 0.35)";
      sprite = atlas.crowDistracted;
    } else {
      coneFill = "rgba(255, 72, 72, 0.24)";
      coneStroke = "rgba(255, 96, 96, 0.45)";
      sprite = atlas.crowSentry;
    }

    ctx.fillStyle = coneFill;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y + 10);
    ctx.lineTo(farX, coneTop);
    ctx.lineTo(farX, coneBot);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = coneStroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    blitCentered(
      ctx,
      sprite,
      s.x + s.dir * 4,
      s.y + 14,
      0,
      s.dir,
      1,
    );
    if (wakeBlink) {
      // Rapidly blinking crow eyes matching the telegraph cone.
      const eyeX = s.x + s.dir * 4;
      const eyeY = s.y + 9;
      ctx.fillStyle = wakeFlash ? "#ffe45c" : "#ff3b3b";
      ctx.fillRect(eyeX - 5, eyeY, 3, 3);
      ctx.fillRect(eyeX + 2, eyeY, 3, 3);
    }
  }

  // Foxy Dash Afterimages
  for (const img of state.foxy.afterimages) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, img.alpha * 0.6);
    blitCentered(ctx, atlas.foxyGhost, img.x + 15, img.y + 23, 0, img.facing, 1);
    ctx.restore();
  }

  // Foxy (reusable cached animation frames — tilts slightly along rope angle while swinging!)
  const f = state.foxy;
  const activeRope = f.swingRopeId
    ? state.birdRopes.find((r) => r.id === f.swingRopeId)
    : null;
  const fRunning = Math.abs(f.vx) > 15 && f.onGround;
  const fSprite = !fRunning
    ? atlas.foxyIdle
    : Math.floor(f.animTime) % 2 === 0
      ? atlas.foxyRunA
      : atlas.foxyRunB;
  ctx.save();
  if (f.invulnTimer > 0) {
    ctx.globalAlpha = Math.floor(state.elapsedSec * 18) % 2 === 0 ? 0.35 : 1.0;
  }
  blitCentered(
    ctx,
    fSprite,
    f.x + f.w / 2 - f.facing * 2,
    f.y + f.h - 29,
    activeRope ? -activeRope.angle * 0.45 : 0,
    f.facing,
    1,
  );
  ctx.restore();

  // Hamsy (reusable cached animation frames — runs briskly inside Brass Hamster Wheel!)
  const h = state.hamsy;
  ctx.save();
  if (h.invulnTimer > 0) {
    ctx.globalAlpha = Math.floor(state.elapsedSec * 18) % 2 === 0 ? 0.35 : 1.0;
  }
  if (h.rolling) {
    blitCentered(ctx, atlas.hamsyRoll, h.x + h.w / 2, h.y + h.h / 2, h.rollAngle);
  } else {
    const hRunning = h.inWheelId !== null || (Math.abs(h.vx) > 12 && h.onGround);
    const hSprite = h.jetpackActive
      ? atlas.hamsyJetpack
      : h.inWheelId !== null
        ? Math.floor(h.animTime) % 2 === 0
          ? atlas.hamsyRunA
          : atlas.hamsyRunB
        : h.wrenching && Math.floor(t * 14) % 2 === 0
          ? atlas.hamsyWrench
          : hRunning
            ? Math.floor(h.animTime) % 2 === 0
              ? atlas.hamsyRunA
              : atlas.hamsyRunB
            : atlas.hamsyIdle;
    blitCentered(ctx, hSprite, h.x + h.w / 2, h.y + h.h - 10, 0, h.facing, 1);

    // Front brass rim highlight overlay when Hamsy is inside a Hamster Wheel!
    if (h.inWheelId !== null) {
      const wheel = state.valves.find((v) => v.id === h.inWheelId);
      if (wheel) {
        ctx.save();
        ctx.strokeStyle = "rgba(242, 193, 78, 0.72)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(wheel.x, wheel.y - 26, 23, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  ctx.restore();

  // Particles
  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), Math.round(p.size), Math.round(p.size));
    ctx.restore();
  }
}

function drawHints(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.font = "bold 11px monospace";
  ctx.textAlign = "center";
  for (const hint of state.hints) {
    const tw = ctx.measureText(hint.text).width + 16;
    ctx.fillStyle = "rgba(22, 18, 24, 0.84)";
    ctx.fillRect(hint.x - tw / 2, hint.y - 12, tw, 18);
    ctx.strokeStyle = "rgba(217, 158, 50, 0.55)";
    ctx.lineWidth = 1;
    ctx.strokeRect(hint.x - tw / 2, hint.y - 12, tw, 18);
    ctx.fillStyle = "#f5e6c8";
    ctx.fillText(hint.text, hint.x, hint.y + 1);
  }
}

function wrapBanterLines(text: string, maxChars = 64): string[] {
  if (text.length <= maxChars) return [text];
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      lines.push(words.slice(i).join(" "));
      return lines;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawBanterBubble(ctx: CanvasRenderingContext2D, state: GameState): void {
  const b = state.activeBanter;
  if (!b) return;
  const accent = b.speaker === "foxy" ? "#3cc7b2" : b.speaker === "hamsy" ? "#ffd452" : "#ff5c7c";
  const label = b.speaker === "foxy" ? "FOXY" : b.speaker === "hamsy" ? "HAMSY" : "BARON CORVUS";
  const lines = wrapBanterLines(b.text, 64);
  const boxW = 560;
  const boxH = lines.length > 1 ? 54 : 42;
  const bx = (VIEW_W - boxW) / 2;
  const by = VIEW_H - boxH - 12;
  ctx.fillStyle = "rgba(20, 16, 24, 0.92)";
  ctx.fillRect(bx, by, boxW, boxH);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, boxW, boxH);
  ctx.fillStyle = accent;
  ctx.font = "bold 11px monospace";
  ctx.textAlign = "left";
  ctx.fillText(label, bx + 12, by + 15);
  ctx.fillStyle = "#fff4e0";
  ctx.font = "12px monospace";
  ctx.fillText(lines[0], bx + 12, by + 31, boxW - 24);
  if (lines[1]) {
    ctx.fillText(lines[1], bx + 12, by + 46, boxW - 24);
  }
}

function formatFoxyToolHint(tools: GameState["activeTools"]["foxy"]): string {
  const parts: string[] = [];
  if (tools.includes("dash")) parts.push("Shift:Dash");
  const eParts: string[] = [];
  if (tools.includes("toss")) eParts.push("Toss");
  if (tools.includes("wire")) eParts.push("Rope");
  if (eParts.length > 0) parts.push(`E:${eParts.join("/")}`);
  const ability3Parts: string[] = [];
  if (tools.includes("decoy")) ability3Parts.push("F:Decoy");
  if (tools.includes("magnet")) ability3Parts.push("Q:Magnet");
  if (ability3Parts.length > 0) parts.push(ability3Parts.join(" "));
  return parts.join(" · ");
}

function formatHamsyToolHint(tools: GameState["activeTools"]["hamsy"]): string {
  const parts: string[] = [];
  if (tools.includes("roll")) parts.push("↓:Roll");
  if (tools.includes("wrench")) parts.push("/:Wrench");
  if (tools.includes("jetpack")) parts.push("Enter:Jet");
  if (tools.includes("repulsor")) parts.push("[O] Repulsor+");
  return parts.join(" · ");
}

function drawSpeakingHalo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string,
  t: number,
): void {
  const pulse = 1 + Math.sin(t * 14) * 0.22;
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = color;
  for (let i = -1; i <= 1; i += 1) {
    const h = (i === 0 ? 7 : 4) * pulse;
    ctx.fillRect(Math.round(cx + i * 4 - 1), Math.round(cy - h / 2), 2, Math.round(h));
  }
  ctx.restore();
}

function drawCoopPings(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  pings: ActiveCoopPing[],
): void {
  ctx.save();
  ctx.font = "bold 11px monospace";
  ctx.textAlign = "center";
  for (const ping of pings) {
    const progress = Math.max(0, Math.min(1, ping.ageSec / Math.max(0.1, ping.durationSec)));
    if (progress >= 1) continue;
    const alpha = progress < 0.72 ? 1 : (1 - progress) / 0.28;
    const bob = Math.sin(ping.ageSec * 10) * 3.5;
    const actor = ping.sender === "hamsy" ? state.hamsy : state.foxy;
    const cx = Math.round(actor.x + actor.w / 2);
    const baseY = Math.round(actor.y - 26 + bob);
    const accent = ping.sender === "hamsy" ? "#ffd452" : "#3cc7b2";
    const label = COOP_PING_LABELS[ping.kind] ?? "HERE!";
    const tw = Math.ceil(ctx.measureText(label).width) + 16;
    const th = 20;
    const bx = Math.round(cx - tw / 2);
    const by = Math.round(baseY - th);

    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(16, 22, 30, 0.94)";
    ctx.fillRect(bx, by, tw, th);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, tw, th);
    ctx.beginPath();
    ctx.moveTo(cx - 5, by + th);
    ctx.lineTo(cx + 5, by + th);
    ctx.lineTo(cx, by + th + 6);
    ctx.closePath();
    ctx.fillStyle = accent;
    ctx.fill();

    ctx.fillStyle = "#fff8e8";
    ctx.fillText(label, cx, by + 14);
  }
  ctx.restore();
}

function drawHud(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  atlas: SpriteAtlas,
  speaking?: { foxy?: boolean; hamsy?: boolean },
): void {
  // Top-left P1 Foxy HUD
  ctx.fillStyle = "rgba(24, 19, 26, 0.88)";
  ctx.fillRect(14, 12, 248, 52);
  ctx.strokeStyle = "#3cc7b2";
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 12, 248, 52);
  ctx.drawImage(atlas.foxyPortrait, 20, 18);
  ctx.fillStyle = "#3cc7b2";
  ctx.font = "bold 11px monospace";
  ctx.textAlign = "left";
  ctx.fillText(
    speaking?.foxy ? "P1 FOXY · SLY ROGUE 🎙" : "P1 FOXY · SLY ROGUE",
    66,
    28,
  );
  ctx.fillStyle = "#ff5c6c";
  ctx.fillText("♥ ".repeat(state.foxy.hearts), 66, 43);
  ctx.fillStyle = "#d9c6a3";
  ctx.font = "9px monospace";
  ctx.fillText(formatFoxyToolHint(state.activeTools.foxy), 66, 57);

  // Crisp Clockwork Decoy cooldown bar/badge when recharging.
  if (
    state.activeTools.foxy.includes("decoy") &&
    state.foxy.decoyCooldown > 0
  ) {
    const ratio = Math.max(
      0,
      Math.min(1, 1 - state.foxy.decoyCooldown / DECOY_COOLDOWN_SEC),
    );
    ctx.fillStyle = "rgba(18, 14, 20, 0.9)";
    ctx.fillRect(14, 66, 248, 11);
    ctx.strokeStyle = "#ffd452";
    ctx.lineWidth = 1;
    ctx.strokeRect(14, 66, 248, 11);
    ctx.fillStyle = "rgba(255, 212, 82, 0.85)";
    ctx.fillRect(15, 67, Math.round(246 * ratio), 9);
    ctx.fillStyle = "#fff4e0";
    ctx.font = "bold 8px monospace";
    ctx.textAlign = "center";
    ctx.fillText(
      `DECOY COOLDOWN ${state.foxy.decoyCooldown.toFixed(1)}s`,
      138,
      74,
    );
  }

  // Top-center Sunseed & Stage Badge
  ctx.fillStyle = "rgba(24, 19, 26, 0.88)";
  ctx.fillRect((VIEW_W - 250) / 2, 12, 250, 46);
  ctx.strokeStyle = "#d99e32";
  ctx.strokeRect((VIEW_W - 250) / 2, 12, 250, 46);
  ctx.fillStyle = "#ffcf4a";
  ctx.font = "bold 14px monospace";
  ctx.textAlign = "center";
  ctx.fillText(`☀ x${state.totalSunseeds}`, VIEW_W / 2, 31);
  ctx.fillStyle = "#e6d8bd";
  ctx.font = "bold 10px monospace";
  ctx.fillText(state.levelTitle, VIEW_W / 2, 48);

  // Top-right P2 Hamsy HUD
  ctx.fillStyle = "rgba(24, 19, 26, 0.88)";
  ctx.fillRect(VIEW_W - 262, 12, 248, 52);
  ctx.strokeStyle = "#ffd452";
  ctx.strokeRect(VIEW_W - 262, 12, 248, 52);
  ctx.drawImage(atlas.hamsyPortrait, VIEW_W - 58, 18);
  ctx.fillStyle = "#ffd452";
  ctx.font = "bold 11px monospace";
  ctx.textAlign = "right";
  ctx.fillText(
    speaking?.hamsy ? "🎙 P2 HAMSY · MECHANIC" : "P2 HAMSY · MECHANIC",
    VIEW_W - 66,
    28,
  );
  ctx.fillStyle = "#ff5c6c";
  ctx.fillText("♥ ".repeat(state.hamsy.hearts), VIEW_W - 66, 42);

  if (state.activeTools.hamsy.includes("jetpack")) {
    const gx = VIEW_W - 250;
    ctx.fillStyle = "#2b2226";
    ctx.fillRect(gx, 48, 178, 9);
    ctx.fillStyle = state.hamsy.jetpackFuel > 0 ? "#ff8533" : "#4a3e44";
    ctx.fillRect(gx + 1, 49, Math.round(176 * state.hamsy.jetpackFuel), 7);
    ctx.fillStyle = "#fff4e0";
    ctx.font = "bold 8px monospace";
    ctx.textAlign = "left";
    ctx.fillText(
      state.hamsy.jetpackFuel > 0 ? "ACORN FUEL READY!" : "FIND FUEL NUT!",
      gx + 4,
      56,
    );
  } else {
    ctx.fillStyle = "#d9c6a3";
    ctx.font = "9px monospace";
    ctx.fillText(formatHamsyToolHint(state.activeTools.hamsy), VIEW_W - 66, 56);
  }
}

function drawBanner(ctx: CanvasRenderingContext2D, title: string, sub: string): void {
  const boxW = Math.min(VIEW_W - 120, Math.max(VIEW_W - 340, title.length * 16 + 60));
  const boxX = (VIEW_W - boxW) / 2;
  ctx.fillStyle = "rgba(15, 12, 20, 0.88)";
  ctx.fillRect(boxX, 205, boxW, 118);
  ctx.strokeStyle = "#ffd452";
  ctx.lineWidth = 3;
  ctx.strokeRect(boxX, 205, boxW, 118);
  ctx.fillStyle = "#ffd452";
  ctx.font = "bold 24px monospace";
  ctx.textAlign = "center";
  ctx.fillText(title, VIEW_W / 2, 255, boxW - 28);
  ctx.fillStyle = "#fff4e0";
  ctx.font = "13px monospace";
  ctx.fillText(sub, VIEW_W / 2, 288, boxW - 28);
}
