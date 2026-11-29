import { getTheme } from "./content/registry.js";
import { getMechanicPlugins } from "./props/plugin.js";
import { VIEW_H, VIEW_W } from "./types.js";

/**
 * Reusable Offscreen Sprite Atlas & Backdrop AssetManager.
 * Bakes ALL character frames, props, gears, tiles, portraits, Fuel Acorn Nuts,
 * and static stage backdrops ONCE at startup — keeping renderer.ts ultra-slim
 * with zero per-frame gradient or geometry churn.
 */
export interface SpriteAtlas {
  // Reusable Character Frames (facing right; renderer flips via ctx.scale)
  foxyIdle: HTMLCanvasElement;
  foxyRunA: HTMLCanvasElement;
  foxyRunB: HTMLCanvasElement;
  foxyGhost: HTMLCanvasElement;
  hamsyIdle: HTMLCanvasElement;
  hamsyRunA: HTMLCanvasElement;
  hamsyRunB: HTMLCanvasElement;
  hamsyWrench: HTMLCanvasElement;
  hamsyJetpack: HTMLCanvasElement;
  hamsyRoll: HTMLCanvasElement;
  // Reusable World Entities & Props
  hamsterWheel: HTMLCanvasElement;
  birdAwakeA: HTMLCanvasElement;
  birdAwakeB: HTMLCanvasElement;
  birdSleep: HTMLCanvasElement;
  crowSentry: HTMLCanvasElement;
  crowDistracted: HTMLCanvasElement;
  decoyWatch: HTMLCanvasElement;
  fuelAcornNut: HTMLCanvasElement;
  sunseedOrb: HTMLCanvasElement;
  lanternGlow: HTMLCanvasElement;
  lanternBody: HTMLCanvasElement;
  gearSmall: HTMLCanvasElement;
  gearLarge: HTMLCanvasElement;
  // HUD Portraits & Tile Patterns
  foxyPortrait: HTMLCanvasElement;
  hamsyPortrait: HTMLCanvasElement;
  stonePattern: CanvasPattern | null;
  timberPattern: CanvasPattern | null;
  /** Offscreen sprites baked once by registered MechanicPlugins */
  pluginSprites: Record<string, Record<string, HTMLCanvasElement>>;
}

function offscreen(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function bakeGear(size: number, teeth: number, fill: string, stroke: string): HTMLCanvasElement {
  const [c, ctx] = offscreen(size, size);
  const cx = size / 2;
  const r = size * 0.45;
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i += 1) {
    const a = (i * Math.PI) / teeth;
    const rad = i % 2 === 0 ? r : r * 0.78;
    const x = cx + Math.cos(a) * rad;
    const y = cx + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#192d38";
  ctx.beginPath();
  ctx.arc(cx, cx, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  return c;
}

function bakeStoneTile(): HTMLCanvasElement {
  const [c, ctx] = offscreen(64, 36);
  ctx.fillStyle = "#3c4d4f";
  ctx.fillRect(0, 0, 64, 36);
  ctx.strokeStyle = "#263336";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(0, 0, 32, 18);
  ctx.strokeRect(32, 0, 32, 18);
  ctx.strokeRect(-16, 18, 32, 18);
  ctx.strokeRect(16, 18, 32, 18);
  ctx.strokeRect(48, 18, 32, 18);
  ctx.fillStyle = "#4d6163";
  ctx.fillRect(4, 3, 8, 2);
  ctx.fillRect(38, 4, 6, 2);
  ctx.fillRect(22, 21, 9, 2);
  return c;
}

function bakeTimberTile(): HTMLCanvasElement {
  const [c, ctx] = offscreen(48, 16);
  ctx.fillStyle = "#6e472b";
  ctx.fillRect(0, 0, 48, 16);
  ctx.fillStyle = "#8c5c38";
  ctx.fillRect(0, 1, 48, 5);
  ctx.fillStyle = "#4d2f1a";
  ctx.fillRect(0, 11, 48, 3);
  ctx.fillStyle = "#d99e32";
  ctx.fillRect(4, 6, 3, 3);
  ctx.fillRect(41, 6, 3, 3);
  return c;
}

function bakeFoxySprite(stride: number, ghost: boolean): HTMLCanvasElement {
  // 64x66 canvas; anchor at (34, 62) -> bottom-center of 30x52 hitbox
  const [c, ctx] = offscreen(64, 66);
  ctx.translate(34, 62);
  const orange = ghost ? "#3cc7b2" : "#e86f2c";
  const cream = ghost ? "#b8f7ed" : "#fff4e0";
  const vest = ghost ? "#1e9a8a" : "#4f4736";
  const pants = ghost ? "#156e63" : "#5e573f";
  const boots = ghost ? "#114d46" : "#3a231c";
  const ink = "#221518";
  const bob = Math.abs(stride) > 0 ? 1.5 : 0;

  // Bushy white-tipped tail
  ctx.fillStyle = orange;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-9, -14 - bob);
  ctx.quadraticCurveTo(-27, -16 - bob, -26, -32 - bob);
  ctx.quadraticCurveTo(-18, -40 - bob, -13, -24 - bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = cream;
  ctx.beginPath();
  ctx.arc(-22, -31 - bob, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Agile bipedal legs & dark boots
  ctx.fillStyle = pants;
  ctx.fillRect(-6 - stride, -17, 5, 11);
  ctx.fillStyle = boots;
  ctx.fillRect(-7 - stride, -7, 7, 7);
  ctx.strokeRect(-7 - stride, -7, 7, 7);
  ctx.fillStyle = pants;
  ctx.fillRect(1 + stride, -17, 5, 11);
  ctx.fillStyle = boots;
  ctx.fillRect(1 + stride, -7, 8, 7);
  ctx.strokeRect(1 + stride, -7, 8, 7);

  // Olive rogue vest + brass belt
  ctx.fillStyle = vest;
  ctx.fillRect(-8, -34 - bob, 16, 17);
  ctx.strokeRect(-8, -34 - bob, 16, 17);
  ctx.fillStyle = boots;
  ctx.fillRect(-8, -21 - bob, 16, 4);
  ctx.fillStyle = "#f2c14e";
  ctx.fillRect(-1, -21 - bob, 5, 4);

  // Front arm & dark glove
  ctx.fillStyle = orange;
  ctx.fillRect(5, -31 - bob, 5, 11);
  ctx.fillStyle = boots;
  ctx.fillRect(5, -22 - bob, 5, 4);
  ctx.strokeRect(5, -22 - bob, 5, 4);

  // Flowing teal neckerchief
  ctx.fillStyle = "#26a69a";
  ctx.beginPath();
  ctx.moveTo(-6, -34 - bob);
  ctx.lineTo(-22 - Math.abs(stride), -37 - bob);
  ctx.lineTo(-18, -30 - bob);
  ctx.lineTo(-4, -30 - bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-7, -36 - bob, 15, 5);
  ctx.strokeRect(-7, -36 - bob, 15, 5);

  // Head + pointed ears + sly muzzle & smirk
  const hy = -44 - bob;
  ctx.fillStyle = orange;
  ctx.beginPath();
  ctx.moveTo(-7, hy - 2); ctx.lineTo(-6, hy - 13); ctx.lineTo(-1, hy - 5);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1, hy - 5); ctx.lineTo(6, hy - 13); ctx.lineTo(8, hy - 2);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(1, hy, 9.5, 7.5, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = cream;
  ctx.beginPath();
  ctx.moveTo(4, hy - 2); ctx.lineTo(15, hy + 2); ctx.lineTo(3, hy + 6);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.fillStyle = ink;
  ctx.fillRect(13, hy + 1, 3, 2);
  ctx.fillStyle = "#ffcf4a";
  ctx.fillRect(2, hy - 2, 4, 3);
  ctx.fillStyle = ink;
  ctx.fillRect(1, hy - 3, 6, 2); // sly half-lid
  ctx.fillRect(4, hy - 1, 2, 2);
  ctx.beginPath();
  ctx.moveTo(6, hy + 4); ctx.lineTo(11, hy + 3); ctx.stroke();
  return c;
}

function bakeHamsySprite(
  mode: "idle" | "runA" | "runB" | "wrench" | "jetpack" | "roll",
): HTMLCanvasElement {
  // 40x40 canvas; anchor at (20, 32) -> bottom-center of 22x22 hitbox
  const [c, ctx] = offscreen(40, 40);
  const ink = "#221518";

  if (mode === "roll") {
    ctx.translate(20, 20);
    ctx.fillStyle = "#f0be67";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff6e4";
    ctx.beginPath();
    ctx.arc(3, 1, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d99e32";
    ctx.fillRect(-5, -2, 3, 3);
    return c;
  }

  const runStride = mode === "runA" ? 3.5 : mode === "runB" ? -3.5 : 0;
  const runBob = mode === "runA" || mode === "runB" ? 1.2 : 0;
  ctx.translate(20, 30 - runBob);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;

  // Acorn Pack / Nut-Jetpack
  ctx.fillStyle = "#a36535";
  ctx.beginPath();
  ctx.ellipse(-9, -11, 4.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#5c361c";
  ctx.fillRect(-13, -17, 8, 4);
  ctx.strokeRect(-13, -17, 8, 4);

  if (mode === "jetpack") {
    ctx.fillStyle = "#ff6624";
    ctx.beginPath();
    ctx.moveTo(-12, -5); ctx.lineTo(-5, -5); ctx.lineTo(-8.5, 7);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffe45c";
    ctx.beginPath();
    ctx.moveTo(-10.5, -5); ctx.lineTo(-6.5, -5); ctx.lineTo(-8.5, 3);
    ctx.closePath(); ctx.fill();
  }

  // Animated sturdy feet (pumping rapidly in runA / runB!)
  ctx.fillStyle = "#f298a8";
  ctx.fillRect(-6 - runStride, -3 + (mode === "runA" ? -1 : 0), 4, 3);
  ctx.fillRect(2 + runStride, -3 + (mode === "runB" ? -1 : 0), 4, 3);

  ctx.fillStyle = "#f0be67";
  ctx.beginPath();
  ctx.ellipse(0, -11, 9.5, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fff6e4";
  ctx.beginPath();
  ctx.ellipse(2, -10, 6, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Round ears
  ctx.fillStyle = "#f0be67";
  ctx.beginPath();
  ctx.arc(-5, -19, 3, 0, Math.PI * 2);
  ctx.arc(5, -19, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Leather tool belt + brass buckle
  ctx.fillStyle = "#6e4023";
  ctx.fillRect(-9, -8, 18, 3.5);
  ctx.fillStyle = "#f2c14e";
  ctx.fillRect(0, -8.5, 4, 4);

  // Brass Wrench (raised in wrench pose!)
  ctx.save();
  ctx.translate(8, -10);
  ctx.rotate(mode === "wrench" ? 0.65 : -0.35);
  ctx.fillStyle = "#d99e32";
  ctx.lineWidth = 1.5;
  ctx.fillRect(-1, -9, 3, 10);
  ctx.strokeRect(-1, -9, 3, 10);
  ctx.beginPath();
  ctx.arc(0.5, -10, 3.5, 0.3, Math.PI * 2 - 0.3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Cute sturdy face
  ctx.fillStyle = ink;
  ctx.fillRect(-2, -15, 2.5, 3);
  ctx.fillRect(4, -15, 2.5, 3);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-2, -15, 1, 1);
  ctx.fillRect(4, -15, 1, 1);
  ctx.fillStyle = "#f298a8";
  ctx.fillRect(-5, -12, 2.5, 1.5);
  ctx.fillRect(6, -12, 2.5, 1.5);
  ctx.fillStyle = ink;
  ctx.fillRect(1, -12, 3, 1.2);

  // Signature Brass Mechanic Goggles
  ctx.fillStyle = "#5c361c";
  ctx.fillRect(-7, -20, 14, 2.5);
  for (const gx of [-2.5, 3.5]) {
    ctx.fillStyle = "#d99e32";
    ctx.beginPath(); ctx.arc(gx, -19.5, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#6ce3d2";
    ctx.beginPath(); ctx.arc(gx, -19.5, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  return c;
}

function bakeHamsterWheel(): HTMLCanvasElement {
  // 56x56 brass spoked hamster wheel cage
  const [c, ctx] = offscreen(56, 56);
  const cx = 28;
  const r = 23;
  // Back rim shadow
  ctx.strokeStyle = "#3a2514";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cx, r, 0, Math.PI * 2);
  ctx.stroke();
  // Brass spokes & rungs
  ctx.strokeStyle = "#b8822c";
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx, cx);
    ctx.lineTo(cx + Math.cos(a) * r, cx + Math.sin(a) * r);
    ctx.stroke();
  }
  // Golden outer wheel rim + rivets
  ctx.strokeStyle = "#e3b254";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cx, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#26181c";
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    ctx.fillRect(cx + Math.cos(a) * r - 1.5, cx + Math.sin(a) * r - 1.5, 3, 3);
  }
  // Center hub
  ctx.fillStyle = "#d99e32";
  ctx.beginPath();
  ctx.arc(cx, cx, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#26181c";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  return c;
}

function bakeSmallBird(state: "awakeA" | "awakeB" | "sleep"): HTMLCanvasElement {
  // 34x28 canvas: cute small woodland bird hovering/carrying the dangling rope tied directly to its claws (NO ring!)
  const [c, ctx] = offscreen(34, 28);
  const ink = "#221518";
  const unlocked = state !== "sleep";

  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;

  // Tail feathers pointing left
  ctx.fillStyle = unlocked ? "#4fb8c9" : "#6a7b85";
  ctx.beginPath();
  ctx.moveTo(10, 15);
  ctx.lineTo(3, 10);
  ctx.lineTo(5, 17);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Plump small woodland bird body
  ctx.beginPath();
  ctx.ellipse(17, 14, 7.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm cream belly
  ctx.fillStyle = unlocked ? "#fff2d6" : "#a8b4bc";
  ctx.beginPath();
  ctx.ellipse(18, 16, 4.8, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wing (flutters to hold the rope steady when awake!)
  ctx.fillStyle = unlocked ? "#2f8fa3" : "#54636d";
  ctx.beginPath();
  if (state === "awakeB") {
    ctx.ellipse(14, 7.5, 5.8, 2.8, -0.58, 0, Math.PI * 2);
  } else {
    ctx.ellipse(15, 13.5, 4.8, 2.6, 0.25, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();

  // Golden beak facing right
  ctx.fillStyle = "#ffbe33";
  ctx.beginPath();
  ctx.moveTo(23.5, 12);
  ctx.lineTo(29.5, 13.5);
  ctx.lineTo(23.5, 15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Eye (open shiny dot when awake, closed tucked line when asleep)
  ctx.fillStyle = ink;
  if (unlocked) {
    ctx.fillRect(20.5, 11, 2.2, 2.2);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(20.5, 11, 1, 1);
  } else {
    ctx.fillRect(19.5, 12.2, 3.2, 1.3);
  }

  // Little bird claws (no dangling rope carried — Foxy carries his own rope!)
  ctx.fillStyle = "#d99e32";
  ctx.fillRect(15, 19.5, 1.8, 3);
  ctx.fillRect(19, 19.5, 1.8, 3);

  return c;
}

function bakeCrowSprite(distracted: boolean): HTMLCanvasElement {
  const [c, ctx] = offscreen(48, 48);
  ctx.translate(20, 10);
  ctx.fillStyle = "#263147";
  ctx.strokeStyle = "#161a24";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 18, 13, 15, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#d99e32";
  ctx.fillRect(-10, 12, 18, 8);
  ctx.strokeRect(-10, 12, 18, 8);
  ctx.fillStyle = "#263147";
  ctx.beginPath(); ctx.arc(4, 4, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#e0a94c";
  ctx.beginPath(); ctx.moveTo(11, 2); ctx.lineTo(23, 6); ctx.lineTo(11, 9); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = distracted ? "#ffe45c" : "#ff4d6a";
  ctx.beginPath(); ctx.arc(7, 3, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#c98f32";
  ctx.fillRect(-5, 31, 4, 6);
  ctx.fillRect(3, 31, 4, 6);
  return c;
}

function bakeFuelAcornNut(): HTMLCanvasElement {
  const [c, ctx] = offscreen(30, 32);
  // Warm amber jet-fuel aura
  ctx.fillStyle = "rgba(255, 136, 40, 0.28)";
  ctx.beginPath(); ctx.arc(15, 17, 13, 0, Math.PI * 2); ctx.fill();
  // Acorn body
  ctx.fillStyle = "#d98236";
  ctx.strokeStyle = "#221518";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(15, 19, 7, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Cross-hatched dark cap + stem
  ctx.fillStyle = "#6e3d1d";
  ctx.beginPath(); ctx.ellipse(15, 12, 8.5, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillRect(14, 5, 2.5, 5);
  // Glowing fuel core shine
  ctx.fillStyle = "#ffe45c";
  ctx.fillRect(12, 17, 3, 4);
  return c;
}

function bakeSunseedOrb(): HTMLCanvasElement {
  const [c, ctx] = offscreen(28, 28);
  ctx.fillStyle = "rgba(255, 224, 92, 0.28)";
  ctx.beginPath(); ctx.arc(14, 14, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffca3a";
  ctx.beginPath(); ctx.arc(14, 14, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#26181c";
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = "#fff8d6";
  ctx.fillRect(11, 11, 3, 3);
  return c;
}

function bakeDecoyWatch(): HTMLCanvasElement {
  const [c, ctx] = offscreen(28, 28);
  ctx.fillStyle = "rgba(255, 210, 80, 0.3)";
  ctx.beginPath(); ctx.arc(14, 14, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e8a838";
  ctx.strokeStyle = "#26181c";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(14, 14, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#fff4d2";
  ctx.beginPath(); ctx.arc(14, 14, 5, 0, Math.PI * 2); ctx.fill();
  return c;
}

function bakeLanternGlow(): HTMLCanvasElement {
  const [c, ctx] = offscreen(96, 96);
  const g = ctx.createRadialGradient(48, 48, 2, 48, 48, 46);
  g.addColorStop(0, "rgba(255, 214, 102, 0.45)");
  g.addColorStop(0.5, "rgba(255, 174, 58, 0.16)");
  g.addColorStop(1, "rgba(255, 160, 48, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 96, 96);
  return c;
}

function bakeLanternBody(): HTMLCanvasElement {
  const [c, ctx] = offscreen(16, 20);
  ctx.fillStyle = "#523b28";
  ctx.fillRect(1, 1, 14, 18);
  ctx.fillStyle = "#ffd76a";
  ctx.fillRect(4, 5, 8, 10);
  ctx.fillStyle = "#fff6cc";
  ctx.fillRect(6, 7, 4, 6);
  return c;
}

function bakePortrait(who: "foxy" | "hamsy"): HTMLCanvasElement {
  const [c, ctx] = offscreen(38, 40);
  ctx.fillStyle = "#2c2026";
  ctx.fillRect(0, 0, 38, 40);
  if (who === "foxy") {
    const spr = bakeFoxySprite(0, false);
    ctx.drawImage(spr, 18, 2, 34, 34, 2, 4, 34, 34);
  } else {
    const spr = bakeHamsySprite("idle");
    ctx.drawImage(spr, 6, 4, 28, 28, 4, 5, 30, 30);
  }
  return c;
}

export class AssetManager {
  private atlas: SpriteAtlas | null = null;
  private backdropCache = new Map<string, HTMLCanvasElement>();

  getAtlas(targetCtx: CanvasRenderingContext2D): SpriteAtlas {
    if (this.atlas) return this.atlas;
    this.atlas = {
      foxyIdle: bakeFoxySprite(0, false),
      foxyRunA: bakeFoxySprite(5, false),
      foxyRunB: bakeFoxySprite(-5, false),
      foxyGhost: bakeFoxySprite(4, true),
      hamsyIdle: bakeHamsySprite("idle"),
      hamsyRunA: bakeHamsySprite("runA"),
      hamsyRunB: bakeHamsySprite("runB"),
      hamsyWrench: bakeHamsySprite("wrench"),
      hamsyJetpack: bakeHamsySprite("jetpack"),
      hamsyRoll: bakeHamsySprite("roll"),
      hamsterWheel: bakeHamsterWheel(),
      birdAwakeA: bakeSmallBird("awakeA"),
      birdAwakeB: bakeSmallBird("awakeB"),
      birdSleep: bakeSmallBird("sleep"),
      crowSentry: bakeCrowSprite(false),
      crowDistracted: bakeCrowSprite(true),
      decoyWatch: bakeDecoyWatch(),
      fuelAcornNut: bakeFuelAcornNut(),
      sunseedOrb: bakeSunseedOrb(),
      lanternGlow: bakeLanternGlow(),
      lanternBody: bakeLanternBody(),
      gearSmall: bakeGear(44, 10, "#c98f32", "#3a2614"),
      gearLarge: bakeGear(80, 12, "#6b4d2b", "#4a331d"),
      foxyPortrait: bakePortrait("foxy"),
      hamsyPortrait: bakePortrait("hamsy"),
      stonePattern: targetCtx.createPattern(bakeStoneTile(), "repeat"),
      timberPattern: targetCtx.createPattern(bakeTimberTile(), "repeat"),
      pluginSprites: Object.fromEntries(
        getMechanicPlugins()
          .filter((p) => p.bakeSprites)
          .map((p) => [p.id, p.bakeSprites!(offscreen)]),
      ),
    };
    return this.atlas;
  }

  getBackdrop(levelId: string, levelIndex: number, themeId?: string): HTMLCanvasElement {
    const cacheKey = `${themeId ?? "default"}:${levelId}`;
    const existing = this.backdropCache.get(cacheKey);
    if (existing) return existing;

    const theme = themeId ? getTheme(themeId) : undefined;
    let c: HTMLCanvasElement;
    if (theme?.mode === "procedural" && theme.bakeBackdrop) {
      c = theme.bakeBackdrop(offscreen, levelId, levelIndex);
    } else {
      const [canvas, ctx] = offscreen(VIEW_W, VIEW_H);
      c = canvas;
      const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      sky.addColorStop(0, theme?.palette.skyTop ?? "#0e1e2a");
      sky.addColorStop(0.55, theme?.palette.skyMid ?? "#193947");
      sky.addColorStop(1, theme?.palette.skyBottom ?? "#11242a");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      ctx.fillStyle = theme?.palette.silhouette ?? "#142c36";
      for (let i = 0; i < 14; i += 1) {
        const tx = i * 78 + ((levelIndex * 31) % 40) - 20;
        ctx.fillRect(tx, 100 + (i % 3) * 28, 22, 440);
        ctx.beginPath();
        ctx.arc(tx + 11, 108 + (i % 3) * 24, 36, 0, Math.PI * 2);
        ctx.fill();
      }

      const towerX = 240 + levelIndex * 36;
      ctx.fillStyle = theme?.palette.towerWall ?? "#26333d";
      ctx.fillRect(towerX, 178, 72, 290);
      ctx.fillStyle = theme?.palette.towerRoof ?? "#3a3432";
      ctx.beginPath();
      ctx.moveTo(towerX - 8, 178);
      ctx.lineTo(towerX + 36, 110);
      ctx.lineTo(towerX + 80, 178);
      ctx.closePath();
      ctx.fill();
    }

    if (this.backdropCache.size >= 6) {
      const oldestKey = this.backdropCache.keys().next().value;
      if (oldestKey) this.backdropCache.delete(oldestKey);
    }
    this.backdropCache.set(cacheKey, c);
    return c;
  }

  dispose(): void {
    this.backdropCache.clear();
    this.atlas = null;
  }
}
