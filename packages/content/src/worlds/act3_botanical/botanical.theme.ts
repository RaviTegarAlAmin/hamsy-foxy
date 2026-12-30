import { type Canvas2DLike, type ThemePack, VIEW_H, VIEW_W } from "@hamsy/engine";

export const BOTANICAL_THEME_ID = "act3_botanical";

function drawDomeArches(ctx: Canvas2DLike, shift: number): void {
  // Main glasshouse dome silhouette: layered emerald/teal arches + iron ribs
  ctx.fillStyle = "rgba(8, 42, 44, 0.72)";
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  ctx.lineTo(0, 300);
  ctx.quadraticCurveTo(VIEW_W * 0.22, 58, VIEW_W * 0.5, 48);
  ctx.quadraticCurveTo(VIEW_W * 0.78, 58, VIEW_W, 300);
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(54, 126, 118, 0.65)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 302);
  ctx.quadraticCurveTo(VIEW_W * 0.22, 58, VIEW_W * 0.5, 48);
  ctx.quadraticCurveTo(VIEW_W * 0.78, 58, VIEW_W, 302);
  ctx.stroke();

  ctx.strokeStyle = "rgba(96, 173, 158, 0.38)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i += 1) {
    const t = (i + 0.5) / 9;
    const topX = VIEW_W * 0.5 + (t - 0.5) * 150 + (shift % 14);
    const baseX = VIEW_W * t;
    ctx.beginPath();
    ctx.moveTo(topX, 56);
    ctx.quadraticCurveTo(
      topX + (baseX - topX) * 0.28,
      130,
      baseX,
      316,
    );
    ctx.stroke();
  }
  // Horizontal dome transoms
  for (const y of [118, 190, 258]) {
    ctx.strokeStyle = "rgba(86, 158, 146, 0.32)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.quadraticCurveTo(VIEW_W * 0.5, y - 26, VIEW_W - 20, y);
    ctx.stroke();
  }

  // Cracked glass panes near the upper dome (pale cyan fractures)
  ctx.strokeStyle = "rgba(190, 243, 229, 0.6)";
  ctx.lineWidth = 1.4;
  const cracks: Array<Array<[number, number]>> = [
    [[612, 92], [632, 122], [618, 146], [642, 168]],
    [[640, 86], [632, 122]],
    [[350, 108], [372, 136], [356, 162]],
    [[372, 136], [398, 142]],
    [[806, 168], [788, 194], [810, 220]],
  ];
  for (const crack of cracks) {
    ctx.beginPath();
    crack.forEach(([x, y], idx) => {
      if (idx === 0) ctx.moveTo(x + (shift % 16), y);
      else ctx.lineTo(x + (shift % 16), y);
    });
    ctx.stroke();
  }
}

function drawSunbeams(ctx: Canvas2DLike, shift: number): void {
  // Warm golden diagonal shafts piercing the cracked dome glass
  ctx.save();
  ctx.fillStyle = "rgba(255, 208, 96, 0.11)";
  ctx.beginPath();
  ctx.moveTo(560 + (shift % 20), 24);
  ctx.lineTo(720 + (shift % 20), 24);
  ctx.lineTo(510 + (shift % 20), VIEW_H);
  ctx.lineTo(260 + (shift % 20), VIEW_H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(255, 224, 128, 0.1)";
  ctx.beginPath();
  ctx.moveTo(660 + (shift % 20), 50);
  ctx.lineTo(780 + (shift % 20), 50);
  ctx.lineTo(700 + (shift % 20), VIEW_H);
  ctx.lineTo(540 + (shift % 20), VIEW_H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(255, 228, 132, 0.07)";
  ctx.beginPath();
  ctx.moveTo(330, 70);
  ctx.lineTo(430, 70);
  ctx.lineTo(260, VIEW_H);
  ctx.lineTo(110, VIEW_H);
  ctx.closePath();
  ctx.fill();

  // Glowing sun bloom & floating golden dust motes
  ctx.fillStyle = "rgba(255, 220, 120, 0.16)";
  ctx.beginPath();
  ctx.arc(690 + (shift % 24), 44, 86, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 242, 184, 0.28)";
  ctx.beginPath();
  ctx.arc(690 + (shift % 24), 44, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 238, 160, 0.45)";
  for (let i = 0; i < 13; i += 1) {
    const x = 180 + ((i * 131 + shift * 2) % (VIEW_W - 220));
    const y = 110 + ((i * 79) % 280);
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + (i % 3) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawVinesAndFerns(ctx: Canvas2DLike, shift: number): void {
  const vines = [90, 210, 355, 520, 690, 815, 905];
  for (let i = 0; i < vines.length; i += 1) {
    const x = vines[i] + ((shift + i * 17) % 30) - 15;
    const length = 110 + ((i * 53) % 120);
    ctx.strokeStyle = "rgba(54, 126, 78, 0.78)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + 18, length * 0.5, x - 10, length);
    ctx.stroke();
    // Hanging fern leaves
    for (let k = 0; k < 6; k += 1) {
      const ly = 18 + (k / 6) * length;
      const lx = x + Math.sin((k / 6) * Math.PI) * 10;
      ctx.fillStyle = k % 2 === 0 ? "rgba(78, 158, 88, 0.72)" : "rgba(48, 118, 82, 0.75)";
      ctx.beginPath();
      ctx.arc(lx - 9, ly, 4.5, 0, Math.PI * 2);
      ctx.arc(lx + 9, ly + 5, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Trailing fern frond tip
    ctx.fillStyle = "rgba(120, 186, 98, 0.72)";
    ctx.beginPath();
    ctx.arc(x - 10, length + 4, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMossyPillars(ctx: Canvas2DLike, shift: number): void {
  const pillarXs = [40, 356 + (shift % 18), 760 - (shift % 18), 944];
  for (let i = 0; i < pillarXs.length; i += 1) {
    const x = pillarXs[i];
    const topY = 150 + (i % 2) * 44;
    const w = 54;
    ctx.fillStyle = "#17423f";
    ctx.fillRect(x, topY, w, VIEW_H - topY);
    ctx.fillStyle = "#215a51";
    ctx.fillRect(x + 6, topY, 10, VIEW_H - topY);
    ctx.fillStyle = "#2a6a5c";
    ctx.fillRect(x - 8, topY - 12, w + 16, 16);
    ctx.fillRect(x - 6, topY + 96, w + 12, 10);
    // Masonry block seams
    ctx.strokeStyle = "rgba(9, 38, 38, 0.75)";
    ctx.lineWidth = 2;
    for (let y = topY + 22; y < VIEW_H; y += 34) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.stroke();
    }
    // Hanging moss patches
    ctx.fillStyle = "rgba(82, 152, 82, 0.65)";
    ctx.beginPath();
    ctx.arc(x + 10, topY + 18, 10, 0, Math.PI * 2);
    ctx.arc(x + w - 12, topY + 52, 9, 0, Math.PI * 2);
    ctx.arc(x + 22, topY + 140, 12, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawIrrigationConduits(ctx: Canvas2DLike, shift: number): void {
  ctx.strokeStyle = "#b0813d";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, 398);
  ctx.lineTo(VIEW_W, 398);
  ctx.stroke();
  ctx.strokeStyle = "rgba(246, 206, 122, 0.62)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 395);
  ctx.lineTo(VIEW_W, 395);
  ctx.stroke();

  for (let i = 0; i < 5; i += 1) {
    const cx = 150 + i * 205 + ((shift + i * 11) % 24);
    ctx.fillStyle = "#8a612b";
    ctx.fillRect(cx - 9, 388, 18, 20);
    ctx.fillStyle = "#d2a450";
    ctx.fillRect(cx - 12, 390, 24, 5);
    ctx.fillStyle = "#a87533";
    ctx.fillRect(cx - 3, 408, 6, 34 + (i % 2) * 16);
    ctx.fillStyle = "rgba(112, 196, 170, 0.35)";
    ctx.beginPath();
    ctx.arc(cx, 450 + (i % 2) * 16, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Vertical brass risers with valve wheels
  for (const [vx, vy] of [[278, 214], [706, 244]] as const) {
    ctx.fillStyle = "#93692f";
    ctx.fillRect(vx, vy, 8, 398 - vy);
    ctx.strokeStyle = "#e2b25a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(vx + 4, vy + 28, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#d3a34e";
    ctx.fillRect(vx - 2, vy + 25, 12, 5);
  }

  // Low misty conservatory floor glow
  ctx.fillStyle = "rgba(10, 52, 50, 0.5)";
  ctx.fillRect(0, VIEW_H - 80, VIEW_W, 80);
  ctx.fillStyle = "rgba(98, 176, 148, 0.18)";
  ctx.fillRect(0, VIEW_H - 82, VIEW_W, 3);
}

export const BOTANICAL_THEME: ThemePack = {
  id: BOTANICAL_THEME_ID,
  title: "Sunken Botanical Conservatory",
  mode: "procedural",
  palette: {
    skyTop: "#041c22",
    skyMid: "#0a3940",
    skyBottom: "#082d30",
    silhouette: "#0d3538",
    towerWall: "#184542",
    towerRoof: "#28655a",
    accent: "#e8b95a",
  },
  bakeBackdrop(offscreen, _levelId, levelIndex) {
    const [c, ctx] = offscreen(VIEW_W, VIEW_H);
    const shift = (levelIndex * 37) % 60;

    // Deep emerald-to-teal glasshouse atmosphere
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, this.palette.skyTop);
    sky.addColorStop(0.52, this.palette.skyMid);
    sky.addColorStop(1, this.palette.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Warm golden greenhouse halo on the glass dome
    const halo = ctx.createRadialGradient(690 + (shift % 24), 48, 12, 690 + (shift % 24), 48, 250);
    halo.addColorStop(0, "rgba(255, 214, 110, 0.34)");
    halo.addColorStop(0.5, "rgba(232, 170, 72, 0.12)");
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    drawDomeArches(ctx, shift);
    drawSunbeams(ctx, shift);
    drawVinesAndFerns(ctx, shift);
    drawMossyPillars(ctx, shift);
    drawIrrigationConduits(ctx, shift);
    return c;
  },
};
