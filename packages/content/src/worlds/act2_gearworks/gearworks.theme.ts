import { type Canvas2DLike, type ThemePack, VIEW_H, VIEW_W } from "@hamsy/engine";

export const GEARWORKS_THEME_ID = "act2_gearworks";

function drawCog(
  ctx: Canvas2DLike,
  cx: number,
  cy: number,
  outerR: number,
  teeth: number,
  rot: number,
  fill: string,
  rim: string,
): void {
  const innerR = outerR * 0.82;
  const step = (Math.PI * 2) / teeth;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = fill;
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < teeth; i += 1) {
    const a0 = i * step;
    ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    ctx.lineTo(Math.cos(a0 + step * 0.22) * outerR, Math.sin(a0 + step * 0.22) * outerR);
    ctx.lineTo(Math.cos(a0 + step * 0.56) * outerR, Math.sin(a0 + step * 0.56) * outerR);
    ctx.lineTo(Math.cos(a0 + step * 0.78) * innerR, Math.sin(a0 + step * 0.78) * innerR);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, outerR * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPolarityCoil(
  ctx: Canvas2DLike,
  cx: number,
  topY: number,
  height: number,
  glowColor: string,
  coreColor: string,
): void {
  const glow = ctx.createRadialGradient(cx, topY + 26, 4, cx, topY + 26, 68);
  glow.addColorStop(0, glowColor);
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, topY + 26, 68, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#2d2333";
  ctx.fillRect(cx - 10, topY, 20, height);
  ctx.fillStyle = coreColor;
  for (let y = topY + 12; y < topY + height - 24; y += 18) {
    ctx.fillRect(cx - 14, y, 28, 7);
  }
  ctx.beginPath();
  ctx.arc(cx, topY + 6, 11, 0, Math.PI * 2);
  ctx.fill();
}

export const GEARWORKS_THEME: ThemePack = {
  id: GEARWORKS_THEME_ID,
  title: "Grand Gearworks",
  mode: "procedural",
  palette: {
    skyTop: "#120f24",
    skyMid: "#221b3f",
    skyBottom: "#1b1428",
    silhouette: "#241d38",
    towerWall: "#3c2d36",
    towerRoof: "#5e3d28",
    accent: "#e59c3c",
  },
  bakeBackdrop(offscreen, _levelId, levelIndex) {
    const [c, ctx] = offscreen(VIEW_W, VIEW_H);

    // Indigo-to-foundry-ember sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, this.palette.skyTop);
    sky.addColorStop(0.55, this.palette.skyMid);
    sky.addColorStop(0.84, this.palette.skyBottom);
    sky.addColorStop(1, "#321a1e");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Warm furnace underglow along lower foundry horizon
    const ember = ctx.createLinearGradient(0, VIEW_H - 180, 0, VIEW_H);
    ember.addColorStop(0, "rgba(229, 156, 60, 0)");
    ember.addColorStop(0.6, "rgba(229, 120, 44, 0.16)");
    ember.addColorStop(1, "rgba(255, 110, 42, 0.28)");
    ctx.fillStyle = ember;
    ctx.fillRect(0, VIEW_H - 180, VIEW_W, 180);

    // Distant foundry silhouettes & towering brass chimneys/conduits
    const shift = (levelIndex * 43) % 90;
    ctx.fillStyle = this.palette.silhouette;
    for (let i = 0; i < 8; i += 1) {
      const sx = i * 135 - 24 + (shift % 36);
      const topY = 95 + (i % 3) * 38;
      ctx.fillRect(sx, topY, 44, VIEW_H - topY);
      ctx.fillRect(sx - 10, topY + 26, 64, 14);
    }

    // Interlocking procedural background cogs with teeth
    const rotBase = levelIndex * 0.22;
    drawCog(ctx, 180 + shift * 0.4, 290, 92, 14, rotBase, "#2b2038", "#4d3632");
    drawCog(ctx, 318 + shift * 0.4, 344, 64, 10, -rotBase * 1.4 + 0.16, "#32243a", "#66432e");
    drawCog(ctx, 680 - shift * 0.3, 250, 108, 16, -rotBase, "#291f36", "#543a2e");
    drawCog(ctx, 818 - shift * 0.3, 336, 68, 11, rotBase * 1.45 + 0.14, "#352639", "#784d2c");

    // Midground brass conduits and smokestacks
    const stackX = 430 + (levelIndex % 4) * 32;
    ctx.fillStyle = this.palette.towerWall;
    ctx.fillRect(stackX, 130, 56, VIEW_H - 130);
    ctx.fillRect(0, 405, VIEW_W, 14);
    ctx.fillStyle = this.palette.towerRoof;
    ctx.fillRect(stackX - 6, 122, 68, 14);
    ctx.fillRect(stackX + 10, 200, 36, 6);
    ctx.fillStyle = "rgba(229, 156, 60, 0.35)";
    ctx.fillRect(0, 407, VIEW_W, 3);

    // Glowing cobalt & copper polarity coils
    drawPolarityCoil(ctx, 110 + (shift % 30), 210, 330, "rgba(74, 168, 255, 0.32)", "#4aa8ff");
    drawPolarityCoil(ctx, 855 - (shift % 30), 195, 345, "rgba(229, 156, 60, 0.34)", this.palette.accent);

    return c;
  },
};
