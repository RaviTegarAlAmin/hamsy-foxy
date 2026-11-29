import type { ThemePack } from "../../schema.js";
import { VIEW_H, VIEW_W } from "../../../types.js";

export const COURTYARD_THEME_ID = "act1_courtyard";

export const COURTYARD_THEME: ThemePack = {
  id: COURTYARD_THEME_ID,
  title: "Overgrown Clockwork Courtyard",
  mode: "procedural",
  palette: {
    skyTop: "#0e1e2a",
    skyMid: "#193947",
    skyBottom: "#11242a",
    silhouette: "#142c36",
    towerWall: "#26333d",
    towerRoof: "#3a3432",
    accent: "#c99238",
  },
  bakeBackdrop(offscreen, _levelId, levelIndex) {
    const [c, ctx] = offscreen(VIEW_W, VIEW_H);
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, this.palette.skyTop);
    sky.addColorStop(0.55, this.palette.skyMid);
    sky.addColorStop(1, this.palette.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.fillStyle = this.palette.silhouette;
    for (let i = 0; i < 14; i += 1) {
      const tx = i * 78 + ((levelIndex * 31) % 40) - 20;
      ctx.fillRect(tx, 100 + (i % 3) * 28, 22, 440);
      ctx.beginPath();
      ctx.arc(tx + 11, 108 + (i % 3) * 24, 36, 0, Math.PI * 2);
      ctx.fill();
    }

    const towerX = 240 + levelIndex * 36;
    ctx.fillStyle = this.palette.towerWall;
    ctx.fillRect(towerX, 178, 72, 290);
    ctx.fillStyle = this.palette.towerRoof;
    ctx.beginPath();
    ctx.moveTo(towerX - 8, 178);
    ctx.lineTo(towerX + 36, 110);
    ctx.lineTo(towerX + 80, 178);
    ctx.closePath();
    ctx.fill();
    return c;
  },
};
