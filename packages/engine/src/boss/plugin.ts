import {
  type MechanicPlugin,
  type OffscreenFactory,
  registerMechanicPlugin,
} from "../props/plugin.js";
import type { Canvas2DLike, OffscreenCanvasLike } from "../props/plugin.js";
import { VIEW_W } from "../types.js";
import {
  ensureBossRuntime,
  getArenaDeckY,
  handleBossArenaHazardHit,
  stepBossEncounter,
} from "./fsm.js";
import { getBossBlueprint } from "./registry.js";
import {
  BOSS_PLUGIN_ID,
  type BossContraptionSpec,
  type BossRuntimeState,
  type BossSpriteVariant,
  type BossStagePropConfig,
} from "./types.js";

type CorvusPose = "hover_1" | "hover_2" | "dive_attack" | "staggered";

const CORVUS_VARIANTS: readonly BossSpriteVariant[] = [
  "aristocrat",
  "cracked_porcelain",
  "brass_skeleton",
];

const FOUNDRY_VARIANTS: readonly BossSpriteVariant[] = [
  "foundry_tread_crusher",
  "foundry_ceiling_crawler",
  "foundry_twin_pincer",
];

function isFoundryVariant(variant: BossSpriteVariant): boolean {
  return (
    variant === "foundry_tread_crusher" ||
    variant === "foundry_ceiling_crawler" ||
    variant === "foundry_twin_pincer"
  );
}

const CORVUS_POSES: readonly CorvusPose[] = [
  "hover_1",
  "hover_2",
  "dive_attack",
  "staggered",
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function getVariantPalette(variant: BossSpriteVariant): {
  cloak: string;
  core: string;
  head: string;
  eye: string;
} {
  if (variant === "aristocrat") {
    return {
      cloak: "#38223d",
      core: "#d99e32",
      head: "#2b2533",
      eye: "#ffbe33",
    };
  }
  if (variant === "cracked_porcelain") {
    return {
      cloak: "#4a3347",
      core: "#d99e32",
      head: "#f0e6d2",
      eye: "#ffbe33",
    };
  }
  return {
    cloak: "#7a5328",
    core: "#ffbe33",
    head: "#d99e32",
    eye: "#ff4d6a",
  };
}

function bakeCorvusPose(
  offscreen: OffscreenFactory,
  variant: BossSpriteVariant,
  pose: CorvusPose,
): OffscreenCanvasLike {
  const [c, ctx] = offscreen(72, 80);
  const ink = "#1e1620";
  const pal = getVariantPalette(variant);

  const isHover1 = pose === "hover_1";
  const isHover2 = pose === "hover_2";
  const isDive = pose === "dive_attack";
  const isStaggered = pose === "staggered";

  const bodyDrop = isStaggered ? 12 : isDive ? 4 : isHover2 ? 2 : 0;
  const headX = isDive ? 42 : isStaggered ? 33 : 36;
  const headY = (isDive ? 25 : isStaggered ? 30 : 20) + (isHover2 ? 2 : 0);

  // Wing / cloak flare silhouette behind torso
  ctx.fillStyle = variant === "brass_skeleton" ? "#5c3d1e" : "#27172b";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  if (isHover1) {
    // Wide flared wings
    ctx.moveTo(36, 22);
    ctx.lineTo(4, 34);
    ctx.lineTo(14, 54);
    ctx.lineTo(58, 54);
    ctx.lineTo(68, 34);
  } else if (isHover2) {
    // Swept-in wings
    ctx.moveTo(36, 24);
    ctx.lineTo(10, 46);
    ctx.lineTo(18, 62);
    ctx.lineTo(54, 62);
    ctx.lineTo(62, 46);
  } else if (isDive) {
    // Tucked aerodynamic swept wings
    ctx.moveTo(40, 26);
    ctx.lineTo(6, 20);
    ctx.lineTo(16, 42);
    ctx.lineTo(48, 48);
  } else {
    // Drooping staggered wings
    ctx.moveTo(34, 34);
    ctx.lineTo(8, 58);
    ctx.lineTo(18, 72);
    ctx.lineTo(54, 72);
    ctx.lineTo(62, 58);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Main cloak / chassis body
  ctx.fillStyle = pal.cloak;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (isDive) {
    ctx.moveTo(42, 22);
    ctx.lineTo(14, 52);
    ctx.lineTo(48, 60);
    ctx.lineTo(56, 38);
  } else if (isStaggered) {
    ctx.moveTo(34, 30);
    ctx.lineTo(13, 74);
    ctx.lineTo(57, 74);
  } else {
    const flare = isHover1 ? 4 : -1;
    ctx.moveTo(36, 18 + bodyDrop);
    ctx.lineTo(14 - flare, 70 + bodyDrop);
    ctx.lineTo(58 + flare, 70 + bodyDrop);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brass chest core / ribs
  ctx.fillStyle = pal.core;
  if (isDive) {
    ctx.fillRect(28, 34, 18, 16);
    ctx.strokeRect(28, 34, 18, 16);
  } else {
    ctx.fillRect(28, 32 + bodyDrop, 16, 22);
    ctx.strokeRect(28, 32 + bodyDrop, 16, 22);
  }

  if (variant === "brass_skeleton") {
    ctx.fillStyle = "#ff4d6a";
    ctx.beginPath();
    ctx.arc(36, isDive ? 42 : 42 + bodyDrop, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Head / Mask
  ctx.fillStyle = pal.head;
  ctx.beginPath();
  ctx.arc(headX, headY, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Aristocratic crest / feather plume (tilts on stagger)
  ctx.fillStyle = variant === "brass_skeleton" ? "#d99e32" : "#8a293c";
  ctx.beginPath();
  if (isStaggered) {
    ctx.moveTo(headX - 8, headY - 10);
    ctx.lineTo(headX - 18, headY - 16);
    ctx.lineTo(headX - 2, headY - 12);
  } else {
    ctx.moveTo(headX - 4, headY - 11);
    ctx.lineTo(headX - 12, headY - 20);
    ctx.lineTo(headX + 3, headY - 12);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cracks on porcelain (plus extra stagger cracks)
  if (variant === "cracked_porcelain" || isStaggered) {
    ctx.strokeStyle = isStaggered ? "#ffe45c" : "#8a293c";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(headX - 6, headY - 8);
    ctx.lineTo(headX - 1, headY);
    ctx.lineTo(headX - 5, headY + 8);
    ctx.moveTo(headX + 7, headY - 6);
    ctx.lineTo(headX + 3, headY + 2);
    ctx.stroke();
  }

  // Sharp beak
  ctx.fillStyle = "#ffcf4a";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  if (isDive) {
    ctx.moveTo(headX + 9, headY - 4);
    ctx.lineTo(headX + 27, headY + 2);
    ctx.lineTo(headX + 9, headY + 6);
  } else if (isStaggered) {
    ctx.moveTo(headX + 10, headY);
    ctx.lineTo(headX + 23, headY + 8);
    ctx.lineTo(headX + 9, headY + 8);
  } else {
    ctx.moveTo(headX + 10, headY - 3);
    ctx.lineTo(headX + 26, headY + 2);
    ctx.lineTo(headX + 10, headY + 6);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Monocle / glowing visor eye
  if (isDive) {
    ctx.fillStyle = "#ff4d6a";
    ctx.fillRect(headX + 1, headY - 4, 10, 5);
    ctx.fillStyle = "#ffe45c";
    ctx.fillRect(headX + 4, headY - 3, 5, 3);
  } else {
    ctx.fillStyle = isStaggered ? "#7f8c96" : pal.eye;
    ctx.beginPath();
    ctx.arc(headX + 5, headY - 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Brass Staff (bobbing on hover, swept back on dive, tilted/drooping on stagger)
  ctx.strokeStyle = "#e3b254";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  if (isDive) {
    ctx.moveTo(14, 16);
    ctx.lineTo(54, 62);
    ctx.stroke();
    ctx.fillStyle = "#ff5c6c";
    ctx.beginPath();
    ctx.arc(14, 16, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (isStaggered) {
    ctx.moveTo(62, 34);
    ctx.lineTo(48, 76);
    ctx.stroke();
    ctx.fillStyle = "#4fb8c9";
    ctx.beginPath();
    ctx.arc(62, 34, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Stagger spark lines
    ctx.strokeStyle = "#ffe45c";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(16, 38);
    ctx.lineTo(9, 32);
    ctx.moveTo(20, 48);
    ctx.lineTo(10, 50);
    ctx.stroke();
  } else {
    const staffBob = isHover1 ? -3 : 3;
    ctx.moveTo(56, 10 + staffBob);
    ctx.lineTo(56, 74 + staffBob);
    ctx.stroke();
    ctx.fillStyle = "#4fb8c9";
    ctx.beginPath();
    ctx.arc(56, 10 + staffBob, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  return c;
}

function bakeCorvusFlash(
  offscreen: OffscreenFactory,
  variant: BossSpriteVariant,
): OffscreenCanvasLike {
  const [c, ctx] = offscreen(72, 80);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(36, 16);
  ctx.lineTo(10, 72);
  ctx.lineTo(62, 72);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(36, 20, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(46, 16);
  ctx.lineTo(64, 22);
  ctx.lineTo(46, 27);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(54, 8, 5, 68);
  if (variant === "brass_skeleton") {
    ctx.fillStyle = "#fff4d6";
    ctx.beginPath();
    ctx.arc(36, 42, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

function bakeCorvusDefeated(offscreen: OffscreenFactory): OffscreenCanvasLike {
  const [c, ctx] = offscreen(72, 80);
  const ink = "#1e1620";

  // Popped mainspring coil springing out the top
  ctx.strokeStyle = "#ffcf4a";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i <= 18; i += 1) {
    const t = i / 18;
    const x = 34 + Math.sin(t * Math.PI * 5) * (6 - t * 2);
    const y = 46 - t * 24;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = "#e3b254";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(34, 21, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Collapsed brass chassis lying flat
  ctx.fillStyle = "#7a5328";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.fillRect(10, 52, 46, 22);
  ctx.strokeRect(10, 52, 46, 22);

  // Exposed rib plates
  ctx.fillStyle = "#d99e32";
  ctx.fillRect(18, 56, 24, 14);
  ctx.strokeRect(18, 56, 24, 14);

  // Fallen head / cracked mask tilted sideways
  ctx.fillStyle = "#d99e32";
  ctx.beginPath();
  ctx.arc(54, 62, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tilted beak & extinguished eye
  ctx.fillStyle = "#ffcf4a";
  ctx.beginPath();
  ctx.moveTo(62, 60);
  ctx.lineTo(70, 66);
  ctx.lineTo(60, 68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "#2b2533";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(52, 58);
  ctx.lineTo(56, 62);
  ctx.moveTo(56, 58);
  ctx.lineTo(52, 62);
  ctx.stroke();

  // Fallen brass staff lying along ground
  ctx.strokeStyle = "#e3b254";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(6, 75);
  ctx.lineTo(66, 76);
  ctx.stroke();

  return c;
}

function bakeFoundryColossusPose(
  offscreen: OffscreenFactory,
  variant: BossSpriteVariant,
  pose: CorvusPose,
): OffscreenCanvasLike {
  const [c, ctx] = offscreen(80, 76);
  const ink = "#1e1620";
  const isHover2 = pose === "hover_2";
  const isAttack = pose === "dive_attack";
  const isStaggered = pose === "staggered";

  const shiftY = isStaggered ? 4 : isHover2 ? 1 : 0;

  if (variant === "foundry_tread_crusher") {
    // Twin brass steam exhaust stacks on top
    ctx.fillStyle = "#5c3d22";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.fillRect(14, 4 + shiftY, 10, 16);
    ctx.strokeRect(14, 4 + shiftY, 10, 16);
    ctx.fillRect(56, 4 + shiftY, 10, 16);
    ctx.strokeRect(56, 4 + shiftY, 10, 16);
    ctx.fillStyle = isAttack ? "#ff7b3a" : "#d99e32";
    ctx.fillRect(12, 2 + shiftY, 14, 4);
    ctx.fillRect(54, 2 + shiftY, 14, 4);

    // Armored riveted brass hull
    ctx.fillStyle = "#8a5a2b";
    ctx.fillRect(8, 18 + shiftY, 64, 36);
    ctx.strokeRect(8, 18 + shiftY, 64, 36);

    // Heavy front crusher plow
    ctx.fillStyle = "#4c5a63";
    ctx.beginPath();
    ctx.moveTo(72, 24 + shiftY);
    ctx.lineTo(79, 52 + shiftY);
    ctx.lineTo(72, 54 + shiftY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing furnace core grille
    ctx.fillStyle = isStaggered ? "#ffe45c" : isAttack ? "#ff4d3a" : "#ff8c2b";
    ctx.fillRect(24, 25 + shiftY, 32, 22);
    ctx.strokeRect(24, 25 + shiftY, 32, 22);
    ctx.fillStyle = "#2b1d1c";
    for (let gx = 30; gx <= 50; gx += 6) {
      ctx.fillRect(gx, 26 + shiftY, 2, 20);
    }

    // Caterpillar tread housing & bogie wheels
    ctx.fillStyle = "#333c42";
    ctx.fillRect(6, 54, 68, 20);
    ctx.strokeRect(6, 54, 68, 20);
    ctx.fillStyle = "#d99e32";
    for (const wx of [16, 32, 48, 64]) {
      ctx.beginPath();
      ctx.arc(wx, 64, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (variant === "foundry_ceiling_crawler") {
    // Upper ceiling-rail clamp jaws
    ctx.fillStyle = "#4c5a63";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.fillRect(10, 2, 16, 16);
    ctx.strokeRect(10, 2, 16, 16);
    ctx.fillRect(54, 2, 16, 16);
    ctx.strokeRect(54, 2, 16, 16);
    ctx.fillStyle = "#e3b254";
    ctx.fillRect(14, 6, 8, 8);
    ctx.fillRect(58, 6, 8, 8);

    // Inverted armored brass chassis
    ctx.fillStyle = "#7a4e26";
    ctx.fillRect(8, 16 + shiftY, 64, 34);
    ctx.strokeRect(8, 16 + shiftY, 64, 34);

    // Downward-facing molten slag chute & furnace belly
    ctx.fillStyle = isAttack ? "#ff4d3a" : "#ff9b30";
    ctx.beginPath();
    ctx.moveTo(22, 50 + shiftY);
    ctx.lineTo(58, 50 + shiftY);
    ctx.lineTo(50, 68 + shiftY);
    ctx.lineTo(30, 68 + shiftY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Copper polarity coils on flanks
    ctx.fillStyle = "#4fb8c9";
    ctx.fillRect(12, 24 + shiftY, 10, 18);
    ctx.strokeRect(12, 24 + shiftY, 10, 18);
    ctx.fillRect(58, 24 + shiftY, 10, 18);
    ctx.strokeRect(58, 24 + shiftY, 10, 18);

    // Central industrial optic lens
    ctx.fillStyle = isStaggered ? "#7f8c96" : "#ffe45c";
    ctx.beginPath();
    ctx.arc(40, 34 + shiftY, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // foundry_twin_pincer: split boiler core flanked by twin brass pincer arms
    ctx.fillStyle = "#5c341d";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    // Left & right armored boiler halves
    ctx.fillRect(18, 12 + shiftY, 44, 46);
    ctx.strokeRect(18, 12 + shiftY, 44, 46);

    // Exposed overloaded furnace boiler core
    ctx.fillStyle = isStaggered ? "#ffe45c" : "#ff4438";
    ctx.beginPath();
    ctx.arc(40, 35 + shiftY, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff1a8";
    ctx.beginPath();
    ctx.arc(40, 35 + shiftY, 6, 0, Math.PI * 2);
    ctx.fill();

    // Left hydraulic pincer claw
    const clawOpen = isAttack ? 6 : 2;
    ctx.fillStyle = "#d99e32";
    ctx.beginPath();
    ctx.moveTo(18, 26 + shiftY);
    ctx.lineTo(3, 18 - clawOpen + shiftY);
    ctx.lineTo(6, 36 + shiftY);
    ctx.lineTo(3, 54 + clawOpen + shiftY);
    ctx.lineTo(18, 44 + shiftY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right hydraulic pincer claw
    ctx.beginPath();
    ctx.moveTo(62, 26 + shiftY);
    ctx.lineTo(77, 18 - clawOpen + shiftY);
    ctx.lineTo(74, 36 + shiftY);
    ctx.lineTo(77, 54 + clawOpen + shiftY);
    ctx.lineTo(62, 44 + shiftY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  return c;
}

function bakeFoundryFlash(offscreen: OffscreenFactory): OffscreenCanvasLike {
  const [c, ctx] = offscreen(80, 76);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(6, 8, 68, 62);
  return c;
}

function bakeFoundryDefeated(offscreen: OffscreenFactory): OffscreenCanvasLike {
  const [c, ctx] = offscreen(80, 76);
  const ink = "#1e1620";
  // Broken caterpillar treads
  ctx.fillStyle = "#333c42";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.fillRect(6, 54, 68, 18);
  ctx.strokeRect(6, 54, 68, 18);
  // Cracked, tilted boiler chassis with blown top escape hatch
  ctx.fillStyle = "#6e472b";
  ctx.fillRect(14, 28, 52, 28);
  ctx.strokeRect(14, 28, 52, 28);
  // Blown open top cockpit hatch
  ctx.fillStyle = "#d99e32";
  ctx.beginPath();
  ctx.moveTo(26, 28);
  ctx.lineTo(14, 14);
  ctx.lineTo(32, 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Darkened cracked furnace core
  ctx.fillStyle = "#2b2533";
  ctx.beginPath();
  ctx.arc(40, 42, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  return c;
}

function bakeFeatherSprite(offscreen: OffscreenFactory): OffscreenCanvasLike {
  const [c, ctx] = offscreen(18, 10);
  ctx.fillStyle = "#95a7b8";
  ctx.strokeStyle = "#1e1620";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(1, 5);
  ctx.lineTo(14, 1);
  ctx.lineTo(17, 5);
  ctx.lineTo(14, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffcf4a";
  ctx.fillRect(11, 4, 4, 2);
  return c;
}

function bakeSawGearSprite(offscreen: OffscreenFactory): OffscreenCanvasLike {
  const [c, ctx] = offscreen(28, 28);
  const cx = 14;
  const cy = 14;
  ctx.fillStyle = "#d99e32";
  ctx.strokeStyle = "#1e1620";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 0; i < 16; i += 1) {
    const a = (i * Math.PI) / 8;
    const r = i % 2 === 0 ? 12.5 : 8.5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ff5c6c";
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  return c;
}

function bakeCrowDroneSprite(offscreen: OffscreenFactory): OffscreenCanvasLike {
  const [c, ctx] = offscreen(30, 24);
  ctx.fillStyle = "#485978";
  ctx.strokeStyle = "#1e1620";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(14, 14, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Wind-up key
  ctx.strokeStyle = "#ffcf4a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(12, 6);
  ctx.lineTo(12, 2);
  ctx.stroke();
  ctx.strokeRect(8, 1, 8, 3);
  // Beak + Eye
  ctx.fillStyle = "#ffbe33";
  ctx.beginPath();
  ctx.moveTo(21, 11);
  ctx.lineTo(28, 14);
  ctx.lineTo(21, 17);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ff4d6a";
  ctx.fillRect(17, 11, 3, 3);
  return c;
}

function bakeHeartAcornSprite(offscreen: OffscreenFactory): OffscreenCanvasLike {
  const [c, ctx] = offscreen(22, 24);
  ctx.fillStyle = "#ffcf4a";
  ctx.strokeStyle = "#1e1620";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(11, 14, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#9c622b";
  ctx.fillRect(4, 5, 14, 6);
  ctx.strokeRect(4, 5, 14, 6);
  ctx.fillStyle = "#ff5c6c";
  ctx.fillRect(9, 12, 4, 4);
  return c;
}

function bakeGramophoneSprite(offscreen: OffscreenFactory): OffscreenCanvasLike {
  const [c, ctx] = offscreen(32, 34);
  ctx.fillStyle = "#6e472b";
  ctx.strokeStyle = "#1e1620";
  ctx.lineWidth = 1.8;
  ctx.fillRect(4, 22, 24, 10);
  ctx.strokeRect(4, 22, 24, 10);
  ctx.fillStyle = "#e3b254";
  ctx.beginPath();
  ctx.moveTo(14, 22);
  ctx.lineTo(14, 12);
  ctx.lineTo(28, 4);
  ctx.lineTo(28, 16);
  ctx.lineTo(16, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  return c;
}

function bakeAnvilPadSprite(offscreen: OffscreenFactory): OffscreenCanvasLike {
  const [c, ctx] = offscreen(64, 18);
  ctx.fillStyle = "#4c5a63";
  ctx.strokeStyle = "#1e1620";
  ctx.lineWidth = 1.8;
  ctx.fillRect(2, 4, 60, 12);
  ctx.strokeRect(2, 4, 60, 12);
  ctx.fillStyle = "#d99e32";
  ctx.fillRect(0, 1, 64, 5);
  ctx.strokeRect(0, 1, 64, 5);
  return c;
}

function renderContraptionLinks(
  ctx: Canvas2DLike,
  state: Parameters<NonNullable<MechanicPlugin["render"]>>[1],
  runtime: BossRuntimeState,
  sprites: Record<string, OffscreenCanvasLike>,
  hitbox: { w: number; h: number },
  t: number,
): void {
  const bossCx = runtime.x + hitbox.w / 2;
  const bossCy = runtime.y + hitbox.h / 2;
  const deckY = getArenaDeckY(state, runtime);

  const steamTrigger = runtime.contraptions.find(
    (c) => c.kind === "strike_trigger" && c.strikeMode === "steam_overload_wheel",
  );
  const steamValve =
    steamTrigger?.kind === "strike_trigger"
      ? state.valves.find((v) => v.id === steamTrigger.valveId)
      : undefined;
  const steamActive =
    Boolean(steamValve && steamValve.progress > 0) ||
    (runtime.phase === 1 && runtime.behavior === "vulnerable") ||
    (runtime.hitCount === 1 && (runtime.armorBurstTimer ?? 0) > 0);

  // Phase 1 riveted copper steam pipe linking valve-steam-overload -> under-anvil & center jets
  const anvilPads = runtime.contraptions.filter(
    (c): c is Extract<BossContraptionSpec, { kind: "anvil_pad" }> =>
      c.kind === "anvil_pad",
  );
  if (steamValve || anvilPads.length > 0) {
    const svx = steamValve?.x ?? 720;
    const svy = steamValve?.y ?? 714;
    const pipeY = deckY + 10;
    const leftPipeX = anvilPads[0] ? anvilPads[0].x + anvilPads[0].w / 2 : svx - 120;
    const rightPipeX =
      anvilPads[1]
        ? anvilPads[1].x + anvilPads[1].w / 2
        : anvilPads[0]
          ? anvilPads[0].x + anvilPads[0].w / 2
          : svx + 120;
    const minPipeX = Math.min(svx, leftPipeX, rightPipeX);
    const maxPipeX = Math.max(svx, leftPipeX, rightPipeX);

    ctx.save();
    ctx.strokeStyle = "#1e1620";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(svx, svy - 16);
    ctx.lineTo(svx, pipeY);
    ctx.moveTo(minPipeX, pipeY);
    ctx.lineTo(maxPipeX, pipeY);
    for (const pad of anvilPads) {
      const px = pad.x + pad.w / 2;
      ctx.moveTo(px, pipeY);
      ctx.lineTo(px, pad.y + pad.h);
    }
    ctx.stroke();

    ctx.strokeStyle = steamActive ? "#d97a41" : "#915532";
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Copper rivets along horizontal manifold
    ctx.fillStyle = "#e0a94c";
    for (let rx = minPipeX + 12; rx < maxPipeX; rx += 36) {
      ctx.fillRect(rx - 1.5, pipeY - 1.5, 3, 3);
    }

    // Center & anvil steam jet plumes when active or struck
    if (steamActive) {
      const nozzles: Array<{ x: number; y: number }> = [
        { x: svx, y: deckY },
        ...anvilPads.map((p) => ({ x: p.x + p.w / 2, y: p.y })),
      ];
      for (const n of nozzles) {
        for (let i = 0; i < 4; i += 1) {
          const rise = ((t * 140 + i * 24) % 96);
          const alpha = 1 - rise / 96;
          ctx.fillStyle = `rgba(218, 248, 255, ${(alpha * 0.72).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(
            n.x + Math.sin(t * 14 + i + n.x) * 6,
            n.y - 6 - rise,
            4 + (rise / 96) * 8,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  // Phase 1 overhead chained clamp-anvils above each anvil_pad
  for (const c of anvilPads) {
    const padCx = c.x + c.w / 2;
    const pinnedHere =
      runtime.phase === 1 &&
      (runtime.behavior === "stagger_fall" || runtime.behavior === "vulnerable") &&
      Math.abs(runtime.staggerTargetX + hitbox.w / 2 - padCx) < c.w;
    const slamFrac =
      runtime.behavior === "vulnerable"
        ? 1
        : clamp01((runtime.staggerFallTimer ?? 0) / Math.max(0.01, runtime.staggerFallDuration || 0.3));
    const idleY = c.y - 138 + Math.sin(t * 2 + c.x * 0.02) * 2.5;
    const anvilY = pinnedHere ? idleY + slamFrac * (c.y - 24 - idleY) : idleY;
    const topAnchorY = runtime.arenaBounds.y;

    ctx.save();
    ctx.strokeStyle = "#596873";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.moveTo(padCx - 16, topAnchorY);
    ctx.lineTo(padCx - 16, anvilY);
    ctx.moveTo(padCx + 16, topAnchorY);
    ctx.lineTo(padCx + 16, anvilY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Clamp-Anvil block
    ctx.fillStyle = "#3a454d";
    ctx.strokeStyle = "#1e1620";
    ctx.lineWidth = 2;
    ctx.fillRect(padCx - 28, anvilY, 56, 20);
    ctx.strokeRect(padCx - 28, anvilY, 56, 20);
    ctx.fillStyle = "#d99e32";
    ctx.fillRect(padCx - 22, anvilY + 14, 44, 6);
    ctx.strokeRect(padCx - 22, anvilY + 14, 44, 6);
    ctx.restore();
  }

  // Phase 2 overhead bronze belfry bell + clapper wired to lever-belfry-clapper
  const latch = runtime.contraptions.find(
    (c): c is Extract<BossContraptionSpec, { kind: "counterweight_latch" }> =>
      c.kind === "counterweight_latch",
  );
  const bellTrigger = runtime.contraptions.find(
    (c) => c.kind === "strike_trigger" && c.strikeMode === "jetpack_bell_lever",
  );
  const bellValve =
    bellTrigger?.kind === "strike_trigger"
      ? state.valves.find((v) => v.id === bellTrigger.valveId)
      : undefined;
  if (latch) {
    const lx = latch.x + latch.w / 2;
    const pivotY = latch.y - 26;
    const bellRinging =
      Boolean(bellValve && bellValve.progress > 0) ||
      (runtime.phase === 2 && runtime.behavior === "vulnerable") ||
      (runtime.hitCount === 2 && (runtime.armorBurstTimer ?? 0) > 0);
    const bellAngle = bellRinging
      ? Math.sin(t * 18) * 0.28
      : Math.sin(t * 2.2) * 0.04;

    ctx.save();
    // Belfry frame struts
    ctx.strokeStyle = "#4d3524";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(lx - 34, runtime.arenaBounds.y);
    ctx.lineTo(lx - 34, pivotY);
    ctx.moveTo(lx + 34, runtime.arenaBounds.y);
    ctx.lineTo(lx + 34, pivotY);
    ctx.stroke();

    ctx.fillStyle = "#6e472b";
    ctx.strokeStyle = "#1e1620";
    ctx.lineWidth = 2;
    ctx.fillRect(lx - 44, pivotY - 10, 88, 12);
    ctx.strokeRect(lx - 44, pivotY - 10, 88, 12);

    // Pull-wire from bell clapper to lever-belfry-clapper
    if (bellValve) {
      ctx.strokeStyle = bellRinging ? "#ffe45c" : "#c88d4b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx - 10, pivotY + 34);
      ctx.lineTo(bellValve.x, bellValve.y - 14);
      ctx.stroke();
    }

    // Swinging bronze bell
    ctx.translate(Math.round(lx), Math.round(pivotY + 2));
    ctx.rotate(bellAngle);
    ctx.fillStyle = "#d99e32";
    ctx.strokeStyle = "#1e1620";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(14, 0);
    ctx.lineTo(22, 30);
    ctx.lineTo(-22, 30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffcf4a";
    ctx.fillRect(-10, 6, 6, 18);
    // Clapper ball
    ctx.fillStyle = "#4fb8c9";
    ctx.beginPath();
    ctx.arc(0, 34, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Expanding acoustic shockwave rings when rung
    if (bellRinging) {
      ctx.save();
      for (let i = 0; i < 3; i += 1) {
        const wave = ((t * 2.2 + i * 0.33) % 1);
        const rad = 22 + wave * 135;
        ctx.strokeStyle =
          i % 2 === 0
            ? `rgba(255, 228, 92, ${(1 - wave).toFixed(2)})`
            : `rgba(79, 184, 201, ${(1 - wave).toFixed(2)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(lx, pivotY + 24, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Phase 3 insulated copper Tesla cable from plate-condenser-ground -> Condenser Clamp balcony
  const condenser = runtime.contraptions.find((c) => c.kind === "condenser_pad");
  const clampTrigger = runtime.contraptions.find(
    (c) => c.kind === "strike_trigger" && c.strikeMode === "condenser_clamp",
  );
  const clampValve =
    clampTrigger?.kind === "strike_trigger"
      ? state.valves.find((v) => v.id === clampTrigger.valveId)
      : undefined;
  if (condenser && clampValve && condenser.kind === "condenser_pad") {
    const plate = state.plates.find((p) => p.id === condenser.plateId);
    const grounded = Boolean(plate?.pressed);
    const clamped =
      Boolean(clampValve.progress > 0) ||
      (runtime.phase === 3 &&
        (runtime.behavior === "stagger_fall" || runtime.behavior === "vulnerable")) ||
      (runtime.hitCount === 3 && (runtime.armorBurstTimer ?? 0) > 0);
    const padCx = condenser.x + condenser.w / 2;
    const padY = condenser.y + 4;
    const elbowX = condenser.x + condenser.w + 18;
    const topY = clampValve.y + 8;

    ctx.save();
    ctx.strokeStyle = "#1e1620";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(padCx, padY);
    ctx.lineTo(elbowX, padY);
    ctx.lineTo(elbowX, topY);
    ctx.lineTo(clampValve.x, topY);
    ctx.lineTo(clampValve.x, clampValve.y - 12);
    ctx.stroke();

    ctx.strokeStyle = grounded || clamped ? "#3cc7b2" : "#8f5732";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Insulator nodes
    ctx.fillStyle = grounded || clamped ? "#b8f7ed" : "#d99e32";
    ctx.fillRect(elbowX - 3, padY - 3, 6, 6);
    ctx.fillRect(elbowX - 3, topY - 3, 6, 6);

    // Crackling cyan arc beam snapping to Corvus when grounded / clamped
    if (
      (grounded || clamped) &&
      (runtime.phase >= 3 || (runtime.hitCount === 3 && (runtime.armorBurstTimer ?? 0) > 0))
    ) {
      const drawArc = (sx: number, sy: number, ex: number, ey: number, seed: number) => {
        ctx.strokeStyle = "#b8f7ed";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        const segs = 5;
        for (let i = 1; i < segs; i += 1) {
          const frac = i / segs;
          const jx = Math.sin(t * 42 + i * 3.1 + seed) * 10;
          const jy = Math.cos(t * 37 + i * 2.7 + seed) * 10;
          ctx.lineTo(sx + (ex - sx) * frac + jx, sy + (ey - sy) * frac + jy);
        }
        ctx.lineTo(ex, ey);
        ctx.stroke();
      };
      drawArc(padCx, condenser.y, bossCx, bossCy, 1);
      drawArc(clampValve.x, clampValve.y - 16, bossCx, bossCy, 7);
    }
    ctx.restore();
  }

  // Standard contraption sprites & outlines
  for (const c of runtime.contraptions) {
    if (c.kind === "anvil_pad") {
      if (sprites.anvilPad) {
        ctx.drawImage(sprites.anvilPad, c.x, c.y, c.w, c.h);
      } else {
        ctx.fillStyle = "#4c5a63";
        ctx.fillRect(c.x, c.y, c.w, c.h);
      }
      ctx.strokeStyle = state.decoy ? "#ffe45c" : "#d99e32";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(c.x, c.y, c.w, c.h);
    } else if (c.kind === "counterweight_latch") {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle =
        runtime.resonanceShieldActive ? "#4fb8c9" : "rgba(217, 158, 50, 0.45)";
      ctx.lineWidth = 2;
      ctx.strokeRect(c.x, c.y, c.w, c.h);
      ctx.restore();
      ctx.fillStyle = "#d99e32";
      ctx.fillRect(c.x + c.w / 2 - 5, c.y + c.h / 2 - 5, 10, 10);
    } else if (c.kind === "condenser_pad") {
      const plate = state.plates.find((p) => p.id === c.plateId);
      const active = Boolean(plate?.pressed);
      ctx.fillStyle = active ? "#3cc7b2" : "#2e4b52";
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeStyle = active ? "#b8f7ed" : "#1e1620";
      ctx.lineWidth = 2;
      ctx.strokeRect(c.x, c.y, c.w, c.h);
      if (active) {
        ctx.strokeStyle = "rgba(184, 247, 237, 0.75)";
        ctx.beginPath();
        ctx.moveTo(c.x + c.w / 2, c.y);
        ctx.lineTo(c.x + c.w / 2 + Math.sin(t * 24) * 6, c.y - 38);
        ctx.stroke();
      }
    } else if (c.kind === "strike_trigger") {
      if (runtime.behavior === "vulnerable") {
        ctx.save();
        ctx.strokeStyle = Math.floor(t * 8) % 2 === 0 ? "#ffe45c" : "#ff6624";
        ctx.lineWidth = 2;
        ctx.strokeRect(c.x, c.y, c.w, c.h);
        ctx.restore();
      }
    } else if (c.kind === "gramophone") {
      if (sprites.gramophone) {
        ctx.drawImage(sprites.gramophone, c.x - 16, c.y - 34, 32, 34);
      } else {
        ctx.fillStyle = "#e3b254";
        ctx.fillRect(c.x - 12, c.y - 24, 24, 24);
      }
      if (runtime.gramophoneActive) {
        ctx.fillStyle = "#ffe45c";
        ctx.font = "bold 12px monospace";
        ctx.textAlign = "center";
        const bob = Math.sin(t * 5) * 4;
        ctx.fillText("♪ ♫", c.x + 6, c.y - 40 + bob);
      }
    }
  }
}

function renderAttackTelegraph(
  ctx: Canvas2DLike,
  runtime: BossRuntimeState,
  sprites: Record<string, OffscreenCanvasLike>,
  hitbox: { w: number; h: number },
  deckY: number,
  t: number,
): void {
  const bossCx = runtime.x + hitbox.w / 2;
  const bossCy = runtime.y + hitbox.h / 2;
  const kind = runtime.activeAttackKind ?? "radial_volley";

  ctx.save();
  if (kind === "searchlight_dive") {
    const tx = runtime.targetX + hitbox.w / 2;
    const ty = runtime.targetY + hitbox.h;
    const locked = Boolean(runtime.diveLocked);
    const flashWhite = locked && Math.floor(t * 24) % 2 === 0;
    const spread = locked ? 26 : 42;

    // Sweeping amber/red searchlight cone
    ctx.fillStyle = locked
      ? flashWhite
        ? "rgba(255, 255, 255, 0.28)"
        : "rgba(255, 64, 88, 0.28)"
      : "rgba(255, 190, 51, 0.17)";
    ctx.beginPath();
    ctx.moveTo(bossCx, bossCy - 8);
    ctx.lineTo(tx - spread, ty);
    ctx.lineTo(tx + spread, ty);
    ctx.closePath();
    ctx.fill();

    // Sightline & ground reticle
    ctx.strokeStyle = locked
      ? flashWhite
        ? "#ffffff"
        : "#ff3b5c"
      : "rgba(255, 190, 51, 0.85)";
    ctx.lineWidth = locked ? 2.5 : 1.8;
    if (!locked) ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(bossCx, bossCy - 8);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    // Ground reticle
    ctx.beginPath();
    ctx.ellipse(tx, ty - 3, locked ? 28 : 34, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tx - 16, ty - 3);
    ctx.lineTo(tx + 16, ty - 3);
    ctx.moveTo(tx, ty - 14);
    ctx.lineTo(tx, ty + 4);
    ctx.stroke();
  } else if (kind === "radial_volley") {
    // 5 radial feather trajectory lines fanning downward
    ctx.strokeStyle = "rgba(255, 190, 51, 0.82)";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    for (let i = 0; i < 5; i += 1) {
      const angle = Math.PI * (0.2 + (i / 4) * 0.6);
      const ex = bossCx + Math.cos(angle) * 125;
      const ey = bossCy + 8 + Math.sin(angle) * 125;
      ctx.beginPath();
      ctx.moveTo(bossCx, bossCy + 8);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.fillStyle = "#ff5c6c";
      ctx.beginPath();
      ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === "saw_gear_wave") {
    // Horizontal ground-sweep warning arrow + spinning gear silhouette along deckY - 22
    const dir = runtime.facing;
    const trackY = deckY - 22;
    const startX = bossCx + dir * 24;
    const endX = startX + dir * 230;
    ctx.strokeStyle = Math.floor(t * 14) % 2 === 0 ? "#ff5c6c" : "#ffcf4a";
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    ctx.moveTo(startX, trackY);
    ctx.lineTo(endX, trackY);
    ctx.stroke();
    ctx.setLineDash([]);
    // Warning arrowhead
    ctx.fillStyle = "#ff5c6c";
    ctx.beginPath();
    ctx.moveTo(endX, trackY);
    ctx.lineTo(endX - dir * 12, trackY - 7);
    ctx.lineTo(endX - dir * 12, trackY + 7);
    ctx.closePath();
    ctx.fill();
    // Spinning gear silhouette
    ctx.translate(Math.round(startX), Math.round(trackY));
    ctx.rotate(t * 10 * dir);
    ctx.globalAlpha = 0.72;
    if (sprites.sawGear) {
      ctx.drawImage(sprites.sawGear, -14, -14, 28, 28);
    } else {
      ctx.strokeRect(-10, -10, 20, 20);
    }
  } else if (kind === "dual_shockwave") {
    // Twin outward ground-wave chevrons flanking boss at deckY - 14
    const waveY = deckY - 14;
    const pulse = (t * 40) % 22;
    ctx.strokeStyle = "#ff5c6c";
    ctx.lineWidth = 2.6;
    for (const dir of [-1, 1] as const) {
      for (let k = 0; k < 2; k += 1) {
        const cx = bossCx + dir * (34 + k * 20 + pulse);
        ctx.beginPath();
        ctx.moveTo(cx - dir * 8, waveY - 10);
        ctx.lineTo(cx, waveY);
        ctx.lineTo(cx - dir * 8, waveY + 10);
        ctx.stroke();
      }
    }
  } else if (kind === "drone_summon") {
    // Pulsing cyan/amber summon ring + wind-up key glyph around boss
    const rad = hitbox.w * (0.68 + Math.sin(t * 10) * 0.06);
    ctx.strokeStyle = Math.floor(t * 10) % 2 === 0 ? "#4fb8c9" : "#ffcf4a";
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 4]);
    ctx.beginPath();
    ctx.arc(bossCx, bossCy, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Wind-up key glyph above boss
    const ky = runtime.y - 18;
    ctx.strokeStyle = "#ffcf4a";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(bossCx, ky + 10);
    ctx.lineTo(bossCx, ky);
    ctx.stroke();
    ctx.strokeRect(bossCx - 8, ky - 6, 16, 6);
  }
  ctx.restore();
}

export const BOSS_PLUGIN: MechanicPlugin = {
  id: BOSS_PLUGIN_ID,

  bakeSprites(offscreen) {
    const sprites: Record<string, OffscreenCanvasLike> = {
      corvus_defeated: bakeCorvusDefeated(offscreen),
      foundry_defeated: bakeFoundryDefeated(offscreen),
      feather: bakeFeatherSprite(offscreen),
      sawGear: bakeSawGearSprite(offscreen),
      crowDrone: bakeCrowDroneSprite(offscreen),
      heartAcorn: bakeHeartAcornSprite(offscreen),
      gramophone: bakeGramophoneSprite(offscreen),
      anvilPad: bakeAnvilPadSprite(offscreen),
    };

    for (const variant of CORVUS_VARIANTS) {
      for (const pose of CORVUS_POSES) {
        sprites[`${variant}_${pose}`] = bakeCorvusPose(offscreen, variant, pose);
      }
      sprites[`${variant}_flash`] = bakeCorvusFlash(offscreen, variant);
      // Backward-compat keys
      sprites[variant] = sprites[`${variant}_hover_1`];
    }

    for (const variant of FOUNDRY_VARIANTS) {
      for (const pose of CORVUS_POSES) {
        sprites[`${variant}_${pose}`] = bakeFoundryColossusPose(
          offscreen,
          variant,
          pose,
        );
      }
      sprites[`${variant}_flash`] = bakeFoundryFlash(offscreen);
      sprites[variant] = sprites[`${variant}_hover_1`];
    }

    return sprites;
  },

  step(ctx) {
    stepBossEncounter(ctx);
  },

  onPlayerHazardHit(state, who, reason) {
    if (state.stageKind !== "boss") return false;
    return handleBossArenaHazardHit(state, who, reason);
  },

  render(ctx, state, sprites, t) {
    const runtime = ensureBossRuntime(state);
    if (!runtime) return;
    const bp = getBossBlueprint(runtime.bossId);
    const hitbox = bp?.hitboxSize ?? { w: 68, h: 74 };
    const deckY = getArenaDeckY(state, runtime);

    // 1. Arena contraptions & visible physical links
    renderContraptionLinks(ctx, state, runtime, sprites, hitbox, t);

    // 2. Distinct per-attack telegraph warning indicator
    if (runtime.behavior === "telegraph") {
      renderAttackTelegraph(ctx, runtime, sprites, hitbox, deckY, t);
    }

    // 3. Boss pose sprite + hit-flash + armor-shard burst + shield + stagger stars
    const bossCx = runtime.x + hitbox.w / 2;
    const bossCy = runtime.y + hitbox.h / 2;
    const pose: CorvusPose =
      runtime.behavior === "attack"
        ? "dive_attack"
        : runtime.behavior === "stagger_fall" || runtime.behavior === "vulnerable"
          ? "staggered"
          : Math.floor(t * 4) % 2 === 0
            ? "hover_1"
            : "hover_2";
    const spriteKey =
      runtime.behavior === "defeated"
        ? isFoundryVariant(runtime.spriteVariant)
          ? "foundry_defeated"
          : "corvus_defeated"
        : `${runtime.spriteVariant}_${pose}`;
    const bossSprite =
      sprites[spriteKey] ?? sprites[runtime.spriteVariant] ?? sprites.aristocrat;

    ctx.save();
    ctx.translate(Math.round(bossCx), Math.round(bossCy));
    if (runtime.tiltRad) {
      ctx.rotate(runtime.tiltRad);
    }
    ctx.scale(runtime.facing, 1);
    if (bossSprite) {
      ctx.drawImage(
        bossSprite,
        -hitbox.w / 2,
        -hitbox.h / 2,
        hitbox.w,
        hitbox.h,
      );
    } else {
      ctx.fillStyle = "#38223d";
      ctx.fillRect(-hitbox.w / 2, -hitbox.h / 2, hitbox.w, hitbox.h);
    }

    if ((runtime.hitFlashTimer ?? 0) > 0) {
      const flashSprite =
        sprites[`${runtime.spriteVariant}_flash`] ?? sprites.aristocrat_flash;
      if (flashSprite) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.85, runtime.hitFlashTimer * 3.5);
        ctx.drawImage(
          flashSprite,
          -hitbox.w / 2,
          -hitbox.h / 2,
          hitbox.w,
          hitbox.h,
        );
        ctx.restore();
      }
    }
    ctx.restore();

    // Expanding porcelain/brass armor-shard burst
    if ((runtime.armorBurstTimer ?? 0) > 0) {
      const prog = 1 - clamp01(runtime.armorBurstTimer / 0.55);
      const alpha = clamp01(1 - prog);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#ffe45c";
      ctx.lineWidth = 3 * (1 - prog * 0.5);
      ctx.beginPath();
      ctx.arc(bossCx, bossCy, 18 + prog * 74, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 10; i += 1) {
        const a = (i * Math.PI * 2) / 10 + prog * 0.9;
        const dist = 14 + prog * 82;
        const sx = bossCx + Math.cos(a) * dist;
        const sy = bossCy + Math.sin(a) * dist;
        ctx.save();
        ctx.translate(Math.round(sx), Math.round(sy));
        ctx.rotate(a + prog * 4);
        ctx.fillStyle = i % 2 === 0 ? "#f0e6d2" : "#e3b254";
        ctx.strokeStyle = "#1e1620";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(5, 4);
        ctx.lineTo(-4, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    if (runtime.resonanceShieldActive && runtime.behavior !== "defeated") {
      ctx.save();
      ctx.strokeStyle = "rgba(79, 184, 201, 0.85)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bossCx, bossCy, hitbox.w * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (runtime.behavior === "vulnerable") {
      ctx.fillStyle = "#ffe45c";
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "center";
      for (let i = 0; i < 3; i += 1) {
        const a = t * 5 + (i * Math.PI * 2) / 3;
        ctx.fillText(
          "★",
          bossCx + Math.cos(a) * 26,
          runtime.y - 6 + Math.sin(a) * 6,
        );
      }
    }

    // 4. Projectiles
    for (const proj of runtime.projectiles) {
      if (proj.kind === "feather" && sprites.feather) {
        ctx.save();
        ctx.translate(Math.round(proj.x), Math.round(proj.y));
        ctx.rotate(Math.atan2(proj.vy, proj.vx));
        ctx.drawImage(sprites.feather, -9, -5, 18, 10);
        ctx.restore();
      } else if (proj.kind === "saw_gear" && sprites.sawGear) {
        ctx.save();
        ctx.translate(Math.round(proj.x), Math.round(proj.y));
        ctx.rotate(t * 12);
        ctx.drawImage(sprites.sawGear, -14, -14, 28, 28);
        ctx.restore();
      } else {
        ctx.fillStyle = "#ff5c6c";
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, proj.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Drones
    for (const d of runtime.drones) {
      if (sprites.crowDrone) {
        ctx.drawImage(sprites.crowDrone, d.x - 15, d.y - 12, 30, 24);
      } else {
        ctx.fillStyle = "#485978";
        ctx.fillRect(d.x - 12, d.y - 10, 24, 20);
      }
      if (d.distractedTimer > 0) {
        ctx.fillStyle = "#ffe45c";
        ctx.font = "bold 10px monospace";
        ctx.textAlign = "center";
        ctx.fillText("zZz", d.x, d.y - 16);
      }
    }

    // 6. Heart-Acorns
    for (const acorn of runtime.heartAcorns) {
      if (acorn.collected) continue;
      const bob = Math.sin(t * 4) * 3;
      if (sprites.heartAcorn) {
        ctx.drawImage(sprites.heartAcorn, acorn.x - 11, acorn.y - 12 + bob, 22, 24);
      } else {
        ctx.fillStyle = "#ffcf4a";
        ctx.fillRect(acorn.x - 9, acorn.y - 9 + bob, 18, 18);
      }
    }

    // 7. Winded Gear-Bubbles
    const bubbles: Array<{ who: "foxy" | "hamsy"; timer: number }> = [
      { who: "foxy", timer: runtime.winded.foxy },
      { who: "hamsy", timer: runtime.winded.hamsy },
    ];
    for (const b of bubbles) {
      if (b.timer <= 0) continue;
      const p = b.who === "foxy" ? state.foxy : state.hamsy;
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      ctx.save();
      ctx.strokeStyle = "#4fb8c9";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#ffe45c";
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.fillText(`REVIVE ${b.timer.toFixed(1)}s`, cx, p.y - 12);
      ctx.restore();
    }
  },

  renderHud(ctx, state, _sprites, t) {
    const runtime = ensureBossRuntime(state);
    if (!runtime) return;

    const bannerW = 340;
    const bannerH = 34;
    const bx = (VIEW_W - bannerW) / 2;
    const by = 62;
    const glitchActive =
      runtime.hudGlitchTimer > 0 ||
      ((runtime.phase >= 3 || runtime.behavior === "defeated") &&
        Math.floor(t * 10) % 6 === 0);
    const jitterX = glitchActive ? Math.sin(t * 70) * 2.5 : 0;

    ctx.fillStyle = "rgba(24, 16, 28, 0.9)";
    ctx.fillRect(bx + jitterX, by, bannerW, bannerH);
    ctx.strokeStyle = glitchActive
      ? Math.floor(t * 20) % 2 === 0
        ? "#ff4d6a"
        : "#4fb8c9"
      : "#d99e32";
    ctx.lineWidth = 2;
    ctx.strokeRect(bx + jitterX, by, bannerW, bannerH);

    // Phase label + boss name + crisp armor-pip segments
    const phaseTag = runtime.behavior === "defeated" ? "KO" : `P${runtime.phase}`;
    const pipsTotal = Math.max(1, runtime.maxHp);
    const pipW = 14;
    const pipGap = 4;
    const pipsWidth = pipsTotal * pipW + (pipsTotal - 1) * pipGap;
    const pipsStartX = bx + bannerW - 10 - pipsWidth + jitterX;

    ctx.fillStyle = glitchActive ? "#ff5c7c" : "#ffe48a";
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "left";
    ctx.fillText(
      `${phaseTag} · ${runtime.hudName}`,
      bx + 10 + jitterX,
      by + 14,
      bannerW - pipsWidth - 28,
    );

    for (let i = 0; i < pipsTotal; i += 1) {
      const px = pipsStartX + i * (pipW + pipGap);
      const py = by + 7;
      const intact = i < runtime.hp;
      ctx.fillStyle = intact
        ? runtime.phase === 3
          ? "#ff5c6c"
          : "#e3b254"
        : "#2a202c";
      ctx.fillRect(px, py, pipW, 8);
      ctx.strokeStyle = intact ? "#fff4d6" : "#5a495e";
      ctx.lineWidth = 1;
      ctx.strokeRect(px, py, pipW, 8);
    }

    if (runtime.behavior === "vulnerable" && runtime.maxStaggerTimer > 0) {
      const frac = clamp01(runtime.staggerTimer / runtime.maxStaggerTimer);
      const barW = bannerW - 24;
      const barX = bx + 12 + jitterX;
      ctx.fillStyle = "#2b2226";
      ctx.fillRect(barX, by + 22, barW, 6);
      ctx.fillStyle = "#52e3a8";
      ctx.fillRect(barX + 1, by + 23, Math.round((barW - 2) * frac), 4);
    } else if (runtime.winded.foxy > 0 || runtime.winded.hamsy > 0) {
      const who = runtime.winded.foxy > 0 ? "FOXY" : "HAMSY";
      const rem = Math.max(runtime.winded.foxy, runtime.winded.hamsy);
      ctx.fillStyle = "#4fb8c9";
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.fillText(
        `${who} WINDED! TOUCH TO REVIVE (${rem.toFixed(1)}s)`,
        VIEW_W / 2 + jitterX,
        by + 28,
      );
    } else {
      ctx.fillStyle = glitchActive ? "#4fb8c9" : "#d9c6a3";
      ctx.font = "9px monospace";
      ctx.textAlign = "center";
      ctx.fillText(
        runtime.behavior === "defeated"
          ? "DEFEATED · EXIT SEAL OPEN!"
          : `PHASE ${runtime.phase} · CO-OP STRIKE REQUIRED`,
        VIEW_W / 2 + jitterX,
        by + 28,
      );
    }
  },

  validate(level) {
    const errors: string[] = [];
    const warnings: string[] = [];
    const raw = level.pluginProps?.boss as BossStagePropConfig | undefined;

    if (level.stageKind === "boss" && !raw) {
      errors.push('Boss stage is missing "pluginProps.boss" configuration');
      return { errors, warnings };
    }
    if (!raw) return { errors, warnings };

    if (!raw.bossId || !getBossBlueprint(raw.bossId)) {
      errors.push(
        `Boss config references unregistered bossId "${raw.bossId ?? ""}"`,
      );
    }

    if (
      !raw.arenaBounds ||
      raw.arenaBounds.w <= 0 ||
      raw.arenaBounds.h <= 0
    ) {
      errors.push("Boss arenaBounds must have positive width and height");
    }

    const gateIds = new Set(level.brassGates.map((g) => g.id));
    if (raw.exitSealGateId && !gateIds.has(raw.exitSealGateId)) {
      errors.push(
        `Boss exitSealGateId "${raw.exitSealGateId}" does not match any BrassGate`,
      );
    }

    const plateIds = new Set(level.plates.map((p) => p.id));
    const valveIds = new Set(level.valves.map((v) => v.id));
    const ropeIds = new Set(level.birdRopes.map((r) => r.id));

    for (const c of raw.contraptions ?? []) {
      if (c.kind === "condenser_pad" && !plateIds.has(c.plateId)) {
        errors.push(
          `Boss condenser_pad "${c.id}" references missing plateId "${c.plateId}"`,
        );
      } else if (c.kind === "strike_trigger" && !valveIds.has(c.valveId)) {
        errors.push(
          `Boss strike_trigger "${c.id}" references missing valveId "${c.valveId}"`,
        );
      } else if (c.kind === "counterweight_latch") {
        for (const rId of c.ropeIds ?? []) {
          if (!ropeIds.has(rId)) {
            errors.push(
              `Boss counterweight_latch "${c.id}" references missing BirdRope "${rId}"`,
            );
          }
        }
      }
    }

    return { errors, warnings };
  },
};

export function registerBossPlugin(): void {
  registerMechanicPlugin(BOSS_PLUGIN);
}

registerBossPlugin();
