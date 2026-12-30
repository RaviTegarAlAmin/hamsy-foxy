import type { Canvas2DLike, GameState } from "@hamsy/engine";
import { computePadActive } from "./runtime.js";
import type {
  BeamSegment,
  BotanicalRuntimeState,
  CardinalDir,
} from "./types.js";

const DIR_ARROW: Record<CardinalDir, [number, number]> = {
  right: [1, 0],
  left: [-1, 0],
  down: [0, 1],
  up: [0, -1],
};

function strokeBox(
  ctx: Canvas2DLike,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke: string,
  lw = 2,
): void {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.strokeRect(x, y, w, h);
}

function drawBeam(
  ctx: Canvas2DLike,
  beam: BeamSegment,
  index: number,
  t: number,
): void {
  const layers: Array<[string, number]> = [
    ["rgba(255, 214, 102, 0.16)", 12],
    ["rgba(255, 224, 130, 0.34)", 5],
    ["#fff0a6", 2],
  ];
  for (const [color, lw] of layers) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(beam.x1, beam.y1);
    ctx.lineTo(beam.x2, beam.y2);
    ctx.stroke();
  }
  const phase = (t * 0.55 + index * 0.31) % 1;
  const mx = beam.x1 + (beam.x2 - beam.x1) * phase;
  const my = beam.y1 + (beam.y2 - beam.y1) * phase;
  ctx.fillStyle = "rgba(255, 247, 196, 0.85)";
  ctx.beginPath();
  ctx.arc(mx, my, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawEmitter(
  ctx: Canvas2DLike,
  x: number,
  y: number,
  dir: CardinalDir,
): void {
  strokeBox(ctx, x - 12, y - 12, 24, 24, "#6f5229", "#d8aa54", 2);
  ctx.fillStyle = "rgba(255, 220, 120, 0.25)";
  ctx.beginPath();
  ctx.arc(x, y, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff2a8";
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#f0c05a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.stroke();
  const [dx, dy] = DIR_ARROW[dir];
  ctx.fillStyle = "#ffe27a";
  ctx.beginPath();
  ctx.moveTo(x + dx * 17, y + dy * 17);
  ctx.lineTo(x + dx * 11 - dy * 5, y + dy * 11 + dx * 5);
  ctx.lineTo(x + dx * 11 + dy * 5, y + dy * 11 - dx * 5);
  ctx.closePath();
  ctx.fill();
}

function drawPrism(
  ctx: Canvas2DLike,
  x: number,
  y: number,
  w: number,
  h: number,
  dir: CardinalDir,
  t: number,
): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const pulse = 0.75 + 0.25 * Math.sin(t * 4);
  strokeBox(ctx, cx - w * 0.35, cy + h * 0.35, w * 0.7, 4, "#765a36", "#c9963c");
  ctx.fillStyle = `rgba(126, 232, 224, ${0.28 * pulse})`;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(w, h) * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(118, 224, 224, 0.82)";
  ctx.strokeStyle = "#e4ffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(x + w, cy);
  ctx.lineTo(cx, y + h);
  ctx.lineTo(x, cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(cx, y + h);
  ctx.moveTo(x, cy);
  ctx.lineTo(x + w, cy);
  ctx.stroke();
  const [dx, dy] = DIR_ARROW[dir];
  ctx.strokeStyle = "#ffd95e";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + dx * (w * 0.5 + 9), cy + dy * (h * 0.5 + 9));
  ctx.stroke();
  ctx.fillStyle = "#ffe88a";
  ctx.beginPath();
  ctx.arc(cx + dx * (w * 0.5 + 10), cy + dy * (h * 0.5 + 10), 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawBloom(
  ctx: Canvas2DLike,
  x: number,
  y: number,
  w: number,
  h: number,
  lit: boolean,
  t: number,
): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.max(4, Math.min(w, h) / 2);
  ctx.strokeStyle = lit ? "#4f9d56" : "#3f6b58";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.4);
  ctx.lineTo(cx, y + h);
  ctx.stroke();
  if (lit) {
    ctx.fillStyle = "rgba(255, 214, 92, 0.22)";
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.9 + Math.sin(t * 5) * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  const petalColor = lit ? "#ffcf4a" : "#416f65";
  const petalEdge = lit ? "#fff2a6" : "#6b9a88";
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + (lit ? t * 0.25 : 0);
    const px = cx + Math.cos(a) * r * 0.72;
    const py = cy + Math.sin(a) * r * 0.72;
    ctx.fillStyle = petalColor;
    ctx.strokeStyle = petalEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = lit ? "#ffe98a" : "#274c47";
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = petalEdge;
  ctx.stroke();
}

function drawSapPad(
  ctx: Canvas2DLike,
  x: number,
  y: number,
  w: number,
  h: number,
  active: boolean,
  t: number,
): void {
  strokeBox(ctx, x, y + h - 5, w, 5, "#5c4a2c", "#a88443", 1);
  if (!active) {
    ctx.fillStyle = "rgba(132, 146, 148, 0.78)";
    ctx.strokeStyle = "#9cb0af";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 3, y + h - 5);
    ctx.lineTo(x + w - 3, y + h - 5);
    ctx.lineTo(x + w - 8, y + h - 12);
    ctx.lineTo(x + 8, y + h - 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(77, 94, 96, 0.8)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 10, y + h - 8);
    ctx.lineTo(x + w - 12, y + h - 9);
    ctx.stroke();
    return;
  }
  ctx.fillStyle = "rgba(255, 179, 64, 0.22)";
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h - 8, Math.max(w * 0.55, 22), 0, Math.PI * 2);
  ctx.fill();
  strokeBox(ctx, x + 2, y + 2, w - 4, h - 7, "#e8962e", "#ffe08a", 2);
  ctx.fillStyle = "rgba(255, 238, 170, 0.72)";
  for (let i = 0; i < 3; i += 1) {
    const bx = x + 8 + ((i * 0.31 + t * 0.12) % 1) * (w - 16);
    const by = y + h - 10 - ((t * 0.5 + i * 0.33) % 1) * Math.max(6, h - 14);
    ctx.beginPath();
    ctx.arc(bx, by, 2.5 + (i % 2), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNozzle(
  ctx: Canvas2DLike,
  x: number,
  y: number,
  w: number,
  h: number,
  activated: boolean,
): void {
  strokeBox(ctx, x, y, w, h, "#8a682f", "#e0b55a", 2);
  ctx.fillStyle = activated ? "#ffc857" : "#6f532b";
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = activated ? "#fff0a8" : "#caa04e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.45, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 5, y + h / 2);
  ctx.lineTo(x + w / 2 + 5, y + h / 2);
  ctx.moveTo(x + w / 2, y + h / 2 - 5);
  ctx.lineTo(x + w / 2, y + h / 2 + 5);
  ctx.stroke();
  ctx.strokeStyle = "#4c9a5b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 2, y + h - 2);
  ctx.lineTo(x + 9, y + h + 5);
  ctx.stroke();
  ctx.fillStyle = "#67b874";
  ctx.beginPath();
  ctx.arc(x + 11, y + h + 6, 3, 0, Math.PI * 2);
  ctx.fill();
}

function renderSapConduits(
  ctx: Canvas2DLike,
  rt: BotanicalRuntimeState,
): void {
  ctx.setLineDash([4, 4]);
  for (const nozzle of rt.sapNozzles) {
    for (const pad of rt.sapPads) {
      if (!pad.controlledBy?.includes(nozzle.targetId)) continue;
      ctx.strokeStyle = "rgba(184, 115, 51, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(nozzle.x + nozzle.w / 2, nozzle.y + nozzle.h / 2);
      ctx.lineTo(pad.x + pad.w / 2, pad.y + pad.h / 2);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
}

export function drawBotanicalWorld(
  ctx: Canvas2DLike,
  state: GameState,
  rt: BotanicalRuntimeState,
  t: number,
): void {
  ctx.save();
  rt.beams.forEach((beam, i) => drawBeam(ctx, beam, i, t));
  renderSapConduits(ctx, rt);
  for (const emitter of rt.sunEmitters) {
    drawEmitter(ctx, emitter.x, emitter.y, emitter.dir);
  }
  for (const pad of rt.sapPads) {
    drawSapPad(
      ctx,
      pad.x,
      pad.y,
      pad.w,
      pad.h,
      computePadActive(state, rt, pad),
      t,
    );
  }
  for (let i = 0; i < rt.sapNozzles.length; i += 1) {
    const n = rt.sapNozzles[i];
    drawNozzle(ctx, n.x, n.y, n.w, n.h, Boolean(rt.nozzles[i]?.activated));
  }
  for (const prism of rt.sunPrisms) {
    drawPrism(
      ctx,
      prism.x,
      prism.y,
      prism.w,
      prism.h,
      rt.prismDirs[prism.id] ?? prism.dir,
      t,
    );
  }
  for (const bloom of rt.solarBlooms) {
    const rb = rt.blooms.find((b) => b.id === bloom.id);
    drawBloom(ctx, bloom.x, bloom.y, bloom.w, bloom.h, Boolean(rb?.lit), t);
  }
  ctx.restore();
}
