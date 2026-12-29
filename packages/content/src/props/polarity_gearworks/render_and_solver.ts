import {
  FOXY_W,
  HAMSY_W,
  type Canvas2DLike,
  type GameState,
  type KinematicEnvelope,
  type LevelDef,
  type NavEdge,
  type NavSurface,
  type OffscreenCanvasLike,
  type PluginMechanismKey,
} from "@hamsy/engine";
import { ensurePolarityRuntime, getRawPolarityProps } from "./simulation.js";

function drawRing(ctx: Canvas2DLike, cx: number, cy: number, r: number, color: string, sym: "+" | "-"): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = color;
  ctx.font = "bold 12px monospace";
  ctx.textAlign = "center";
  ctx.fillText(sym, cx, cy - r - 4);
  ctx.restore();
}

function strokeBox(ctx: Canvas2DLike, x: number, y: number, w: number, h: number, fill: string, stroke: string, lw = 2): void {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.strokeRect(x, y, w, h);
}

export function renderPolarityGearworks(
  ctx: Canvas2DLike,
  state: GameState,
  _sprites: Record<string, OffscreenCanvasLike>,
  t: number,
): void {
  const rt = ensurePolarityRuntime(state);
  if (!rt) return;

  // 1. Conveyors (brass treads + animated direction chevrons)
  for (const c of rt.conveyors ?? []) {
    const dir = rt.conveyorDirs[c.id] ?? c.dir;
    ctx.save();
    strokeBox(ctx, c.x, c.y, c.w, c.h, "#4d3826", "#d9a243");
    const step = 18;
    const offset = (((t * c.speed * dir) % step) + step) % step;
    ctx.strokeStyle = "#ffd452";
    ctx.lineWidth = 1.5;
    for (let x = c.x + offset; x < c.x + c.w - 6; x += step) {
      const cy = c.y + c.h * 0.5;
      ctx.beginPath();
      ctx.moveTo(x - dir * 4, cy - 3);
      ctx.lineTo(x + dir * 4, cy);
      ctx.lineTo(x - dir * 4, cy + 3);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Cog-platforms (toothed brass wheel hub + deck)
  const cogSpecById = new Map((rt.cogPlatforms ?? []).map((s) => [s.id, s]));
  for (const spec of rt.cogPlatforms ?? []) {
    ctx.save();
    ctx.strokeStyle = "rgba(217, 162, 67, 0.25)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(spec.cx, spec.cy, spec.orbitR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.translate(spec.cx, spec.cy);
    ctx.rotate(t * spec.speedRad);
    ctx.fillStyle = "#8c5f2b";
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e3b254";
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
      ctx.lineTo(Math.cos(a) * 19, Math.sin(a) * 19);
      ctx.stroke();
    }
    ctx.restore();
  }
  for (const pos of rt.cogPositions) {
    const spec = cogSpecById.get(pos.specId);
    ctx.save();
    if (spec) {
      ctx.strokeStyle = "#a67537";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(spec.cx, spec.cy);
      ctx.lineTo(pos.x + pos.w * 0.5, pos.y + pos.h * 0.5);
      ctx.stroke();
    }
    strokeBox(ctx, pos.x, pos.y, pos.w, pos.h, "#b57c38", "#ffd452", 1.5);
    ctx.restore();
  }

  // 3. Steam-pistons (brass nozzle + amber telegraph + steam column)
  const pistonRtById = new Map(rt.pistonStates.map((p) => [p.id, p]));
  for (const p of rt.steamPistons ?? []) {
    const phase = pistonRtById.get(p.id)?.phase ?? "rest";
    ctx.save();
    if (phase === "active") {
      ctx.fillStyle = p.mode === "hazard" ? "rgba(255, 118, 56, 0.45)" : "rgba(180, 240, 255, 0.42)";
      ctx.fillRect(p.x + 2, p.y - p.jetHeight, Math.max(4, p.w - 4), p.jetHeight);
      for (let i = 0; i < 4; i += 1) {
        const py = p.y - ((t * 140 + i * (p.jetHeight * 0.25)) % p.jetHeight);
        ctx.fillStyle = p.mode === "hazard" ? "rgba(255, 184, 92, 0.65)" : "rgba(235, 252, 255, 0.7)";
        ctx.beginPath();
        ctx.arc(p.x + p.w * (0.3 + 0.4 * (i % 2)), py, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (phase === "telegraph") {
      ctx.fillStyle = "rgba(255, 184, 51, 0.55)";
      ctx.fillRect(p.x, p.y - 10, p.w, 10);
    }
    strokeBox(ctx, p.x, p.y, p.w, p.h, p.mode === "hazard" ? "#8c3c27" : "#6c7a89", phase === "telegraph" ? "#ffbe33" : "#d9a243");
    ctx.restore();
  }

  // 4. Magnet rails & Magnet blocks
  for (const r of rt.magnetRails ?? []) {
    ctx.save();
    strokeBox(ctx, r.x, r.y, r.w, r.h, "#b86b35", "#46e0ff", 1.5);
    ctx.restore();
  }
  for (const b of rt.magnetBlocks) {
    ctx.save();
    // Draw slide track and dock socket so puzzle causality is visually self-evident
    const trackMinX = Math.min(b.minX, b.maxX);
    const trackMaxX = Math.max(b.minX, b.maxX) + b.w;
    const trackMinY = Math.min(b.minY, b.maxY);
    const trackMaxY = Math.max(b.minY, b.maxY) + b.h;
    ctx.strokeStyle = "rgba(224, 135, 66, 0.35)";
    ctx.lineWidth = 3;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    if (b.axis === "x") {
      const cy = b.y + b.h * 0.5;
      ctx.moveTo(trackMinX, cy);
      ctx.lineTo(trackMaxX, cy);
    } else {
      const cx = b.x + b.w * 0.5;
      ctx.moveTo(cx, trackMinY);
      ctx.lineTo(cx, trackMaxY);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    const mid = b.axis === "x" ? (b.minX + b.maxX) * 0.5 : (b.minY + b.maxY) * 0.5;
    const dockX = b.axis === "x" ? (b.startX <= mid ? b.maxX : b.minX) : b.x;
    const dockY = b.axis === "y" ? (b.startY <= mid ? b.maxY : b.minY) : b.y;
    ctx.strokeStyle = b.atTarget ? "#46e0ff" : "rgba(227, 178, 84, 0.65)";
    ctx.lineWidth = 2;
    ctx.strokeRect(dockX + 2, dockY + 2, b.w - 4, b.h - 4);

    strokeBox(ctx, b.x, b.y, b.w, b.h, "#3c4652", b.atTarget ? "#46e0ff" : "#e3b254");
    ctx.fillStyle = "#c87538";
    ctx.fillRect(b.x + 2, b.y + b.h * 0.3, b.w - 4, b.h * 0.4);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 12px monospace";
    ctx.textAlign = "center";
    ctx.fillText("-", b.x + b.w * 0.5, b.y + b.h * 0.62);
    ctx.restore();
  }

  // 5. Polarity relays
  const relayRtById = new Map(rt.relays.map((r) => [r.id, r]));
  for (const r of rt.polarityRelays ?? []) {
    const active = relayRtById.get(r.id)?.active ?? false;
    const cx = r.x + r.w * 0.5;
    const cy = r.y + r.h * 0.5;
    ctx.save();
    if (r.kind === "pinwheel") {
      ctx.translate(cx, cy);
      ctx.rotate(active ? t * 8 : t * 0.4);
      ctx.fillStyle = active ? "#46e0ff" : "#c87538";
      for (let i = 0; i < 4; i += 1) {
        ctx.rotate(Math.PI * 0.5);
        ctx.fillRect(-3, -r.h * 0.45, 6, r.h * 0.45);
      }
    } else {
      strokeBox(ctx, r.x, r.y, r.w, r.h, active ? "#2a6e7d" : "#40373e", active ? "#46e0ff" : "#d9a243");
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 13px monospace";
      ctx.textAlign = "center";
      ctx.fillText(r.polarity === "plus" ? "+" : "-", cx, cy + 4);
    }
    ctx.restore();
  }

  // 6. Active polarity field rings around Foxy (-) & Hamsy (+)
  if (rt.foxyMagnetActive) {
    drawRing(ctx, state.foxy.x + state.foxy.w * 0.5, state.foxy.y + state.foxy.h * 0.5, 34 + Math.sin(t * 10) * 3, "#e08742", "-");
  }
  if (rt.hamsyRepulsorTimer > 0) {
    const pulse = (0.28 - rt.hamsyRepulsorTimer) / 0.28;
    drawRing(ctx, state.hamsy.x + state.hamsy.w * 0.5, state.hamsy.y + state.hamsy.h * 0.5, 22 + pulse * 48, "#46e0ff", "+");
  }
}

export function validatePolarityGearworks(level: LevelDef): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const props = getRawPolarityProps(level.pluginProps);
  if (!props) return { errors, warnings };

  const checkDim = (kind: string, id: string, w: number, h: number, minW = 1): void => {
    if (!Number.isFinite(w) || w <= 0 || !Number.isFinite(h) || h <= 0) {
      errors.push(`${kind} "${id}" must have positive width and height`);
    } else if (w < minW) {
      errors.push(`${kind} "${id}" must have w >= ${minW} (got ${w})`);
    }
  };
  for (const c of props.conveyors ?? []) checkDim("conveyors", c.id, c.w, c.h, 30);
  for (const c of props.cogPlatforms ?? []) checkDim("cogPlatforms", c.id, c.w, c.h, 30);
  for (const r of props.magnetRails ?? []) checkDim("magnetRails", r.id, r.w, r.h);
  for (const r of props.polarityRelays ?? []) checkDim("polarityRelays", r.id, r.w, r.h);
  for (const b of props.magnetBlocks ?? []) {
    checkDim("magnetBlocks", b.id, b.w, b.h, 30);
    if (b.minX > b.maxX || b.minY > b.maxY) errors.push(`magnetBlocks "${b.id}" has invalid min/max bounds`);
  }
  for (const p of props.steamPistons ?? []) {
    checkDim("steamPistons", p.id, p.w, p.h);
    if (!Number.isFinite(p.jetHeight) || p.jetHeight <= 0) errors.push(`steamPistons "${p.id}" must have positive jetHeight`);
    if (!Number.isFinite(p.activeSec) || p.activeSec <= 0 || !Number.isFinite(p.restSec) || p.restSec <= 0) {
      errors.push(`steamPistons "${p.id}" must have positive activeSec and restSec`);
    }
    if (p.mode === "hazard" && p.restSec < 1.5) errors.push(`hazard steamPistons "${p.id}" must have restSec >= 1.5s`);
  }
  return { errors, warnings };
}

export function getPolarityMechanismKeys(level: LevelDef): PluginMechanismKey[] {
  const props = getRawPolarityProps(level.pluginProps);
  if (!props) return [];
  const keys: PluginMechanismKey[] = [];
  const seen = new Set<string>();

  for (const r of props.polarityRelays ?? []) {
    if (!r.targetId || seen.has(r.targetId)) continue;
    seen.add(r.targetId);
    keys.push({
      id: r.targetId,
      x: r.x + r.w * 0.5,
      y: r.y + r.h * 0.5,
      role: r.polarity === "minus" ? "foxy" : "hamsy",
      kind: "polarity_relay",
      rangeX: 105,
      rangeY: 115,
    });
  }

  for (const b of props.magnetBlocks ?? []) {
    if (!b.activatesId || seen.has(b.activatesId)) continue;
    seen.add(b.activatesId);
    const mid = b.axis === "x" ? (b.minX + b.maxX) * 0.5 : (b.minY + b.maxY) * 0.5;
    const dockX = b.axis === "x" ? (b.x <= mid ? b.maxX : b.minX) : b.x;
    const dockY = b.axis === "y" ? (b.y <= mid ? b.maxY : b.minY) : b.y;
    const travelX = Math.abs(dockX - b.x);
    const travelY = Math.abs(dockY - b.y);
    keys.push({
      id: b.activatesId,
      x: (b.x + dockX) * 0.5 + b.w * 0.5,
      y: (b.y + dockY) * 0.5 + b.h * 0.5,
      role: "foxy",
      kind: "magnet_block",
      rangeX: Math.max(68, 195 - travelX * 0.5),
      rangeY: Math.max(68, 175 - travelY * 0.5),
    });
  }

  return keys;
}

export function buildPolaritySolverEdges(
  level: LevelDef,
  surfaces: NavSurface[],
  _foxyEnv: KinematicEnvelope,
  _hamsyEnv: KinematicEnvelope,
): NavEdge[] {
  const props = getRawPolarityProps(level.pluginProps);
  if (!props) return [];
  const edges: NavEdge[] = [];
  const seen = new Set<string>();
  const pushEdge = (edge: NavEdge): void => {
    const key = `${edge.role}:${edge.fromId}->${edge.toId}:${edge.kind}:${edge.requiresMechanismId ?? ""}`;
    if (!seen.has(key)) {
      seen.add(key);
      edges.push(edge);
    }
  };

  // 1. Steam-Pistons (lift mode): vertical boost edges
  for (const p of props.steamPistons ?? []) {
    if (p.mode === "hazard") continue;
    const pCx = p.x + p.w * 0.5;
    for (const role of ["foxy", "hamsy"] as const) {
      const minW = role === "foxy" ? FOXY_W : HAMSY_W;
      const fromSurfs = surfaces.filter(
        (s) =>
          s.w >= minW &&
          s.x < p.x + p.w + 20 &&
          s.x + s.w > p.x - 20 &&
          s.topY >= p.y - 20 &&
          s.topY <= p.y + 32,
      );
      const toSurfs = surfaces.filter((s) => {
        if (s.w < 80) return false;
        const dxToSurf =
          pCx < s.x ? s.x - pCx : pCx > s.x + s.w ? pCx - (s.x + s.w) : 0;
        return (
          dxToSurf <= 82 &&
          s.topY >= p.y - p.jetHeight + 4 &&
          s.topY < p.y - 55
        );
      });
      for (const a of fromSurfs) {
        for (const b of toSurfs) {
          if (a.id !== b.id && b.topY < a.topY - 55) {
            pushEdge({ fromId: a.id, toId: b.id, role, kind: "steam_lift", cost: 2.0 });
          }
        }
      }
    }
  }

  // 2. Magnet-Rails: Foxy "-" aerial glide across wide chasms underneath rail
  for (const r of props.magnetRails ?? []) {
    const railBottom = r.y + r.h;
    const leftSurfs = surfaces.filter(
      (s) =>
        s.w >= FOXY_W &&
        s.x + s.w >= r.x - 64 &&
        s.x + s.w <= r.x + 80 &&
        s.topY >= railBottom + 44 &&
        s.topY <= railBottom + 185,
    );
    const rightSurfs = surfaces.filter(
      (s) =>
        s.w >= FOXY_W &&
        s.x >= r.x + r.w - 80 &&
        s.x <= r.x + r.w + 64 &&
        s.topY >= railBottom + 44 &&
        s.topY <= railBottom + 210,
    );
    for (const a of leftSurfs) {
      for (const b of rightSurfs) {
        if (a.id === b.id) continue;
        const gap = b.x - (a.x + a.w);
        if (gap >= 90 && gap <= r.w + 80) {
          if (b.topY >= a.topY - 70 && b.topY <= a.topY + 120) {
            pushEdge({ fromId: a.id, toId: b.id, role: "foxy", kind: "magnet_glide", cost: 2.1 });
          }
          if (a.topY >= b.topY - 70 && a.topY <= b.topY + 120) {
            pushEdge({ fromId: b.id, toId: a.id, role: "foxy", kind: "magnet_glide", cost: 2.1 });
          }
        }
      }
    }
  }

  // 3. Conveyors: solid moving walkways (high-speed opposing belts require reversal switch!)
  for (const c of props.conveyors ?? []) {
    const opposesRight = c.dir === -1 && c.speed >= 210;
    const opposesLeft = c.dir === 1 && c.speed >= 210;
    const revKey = c.reversedBy && c.reversedBy.length > 0 ? c.reversedBy[0] : undefined;
    for (const role of ["foxy", "hamsy"] as const) {
      const minW = role === "foxy" ? FOXY_W : HAMSY_W;
      const touching = surfaces.filter(
        (s) =>
          s.w >= minW &&
          s.x <= c.x + c.w + 48 &&
          s.x + s.w >= c.x - 48 &&
          Math.abs(s.topY - c.y) <= 28,
      );
      for (const a of touching) {
        for (const b of touching) {
          if (a.id === b.id) continue;
          const goingRight = b.x + b.w * 0.5 > a.x + a.w * 0.5;
          const blockedByBelt = goingRight ? opposesRight : opposesLeft;
          if (blockedByBelt && !revKey) continue;
          pushEdge({
            fromId: a.id,
            toId: b.id,
            role,
            kind: "walk",
            requiresMechanismId: blockedByBelt ? revKey : undefined,
            cost: 1.4,
          });
        }
      }
    }
  }
  return edges;
}
