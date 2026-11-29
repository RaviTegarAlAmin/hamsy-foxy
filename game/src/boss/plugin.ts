import {
  type MechanicPlugin,
  type OffscreenFactory,
  registerMechanicPlugin,
} from "../props/plugin.js";
import { VIEW_W } from "../types.js";
import {
  ensureBossRuntime,
  handleBossArenaHazardHit,
  stepBossEncounter,
} from "./fsm.js";
import { getBossBlueprint } from "./registry.js";
import {
  BOSS_PLUGIN_ID,
  type BossSpriteVariant,
  type BossStagePropConfig,
} from "./types.js";

function bakeCorvusVariant(
  offscreen: OffscreenFactory,
  variant: BossSpriteVariant,
): HTMLCanvasElement {
  const [c, ctx] = offscreen(72, 80);
  const ink = "#1e1620";

  // Cloak / chassis body
  ctx.fillStyle =
    variant === "aristocrat"
      ? "#38223d"
      : variant === "cracked_porcelain"
        ? "#4a3347"
        : "#7a5328";
  ctx.beginPath();
  ctx.moveTo(36, 18);
  ctx.lineTo(14, 70);
  ctx.lineTo(58, 70);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Brass chest core / ribs
  ctx.fillStyle =
    variant === "brass_skeleton" ? "#ffbe33" : "#d99e32";
  ctx.fillRect(28, 32, 16, 22);
  ctx.strokeRect(28, 32, 16, 22);

  if (variant === "brass_skeleton") {
    ctx.fillStyle = "#ff4d6a";
    ctx.beginPath();
    ctx.arc(36, 42, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Head / Mask
  ctx.fillStyle =
    variant === "aristocrat"
      ? "#2b2533"
      : variant === "cracked_porcelain"
        ? "#f0e6d2"
        : "#d99e32";
  ctx.beginPath();
  ctx.arc(36, 20, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cracks on porcelain
  if (variant === "cracked_porcelain") {
    ctx.strokeStyle = "#8a293c";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(30, 12);
    ctx.lineTo(35, 20);
    ctx.lineTo(31, 28);
    ctx.moveTo(43, 14);
    ctx.lineTo(39, 22);
    ctx.stroke();
  }

  // Sharp beak
  ctx.fillStyle = "#ffcf4a";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(46, 17);
  ctx.lineTo(62, 22);
  ctx.lineTo(46, 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Monocle / glowing eye
  ctx.fillStyle = variant === "brass_skeleton" ? "#ff4d6a" : "#ffbe33";
  ctx.beginPath();
  ctx.arc(41, 18, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Brass Staff
  ctx.strokeStyle = "#e3b254";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(56, 10);
  ctx.lineTo(56, 76);
  ctx.stroke();
  ctx.fillStyle = "#4fb8c9";
  ctx.beginPath();
  ctx.arc(56, 10, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  return c;
}

function bakeFeatherSprite(offscreen: OffscreenFactory): HTMLCanvasElement {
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

function bakeSawGearSprite(offscreen: OffscreenFactory): HTMLCanvasElement {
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

function bakeCrowDroneSprite(offscreen: OffscreenFactory): HTMLCanvasElement {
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

function bakeHeartAcornSprite(offscreen: OffscreenFactory): HTMLCanvasElement {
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

function bakeGramophoneSprite(offscreen: OffscreenFactory): HTMLCanvasElement {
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

function bakeAnvilPadSprite(offscreen: OffscreenFactory): HTMLCanvasElement {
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

export const BOSS_PLUGIN: MechanicPlugin = {
  id: BOSS_PLUGIN_ID,

  bakeSprites(offscreen) {
    return {
      aristocrat: bakeCorvusVariant(offscreen, "aristocrat"),
      cracked_porcelain: bakeCorvusVariant(offscreen, "cracked_porcelain"),
      brass_skeleton: bakeCorvusVariant(offscreen, "brass_skeleton"),
      feather: bakeFeatherSprite(offscreen),
      sawGear: bakeSawGearSprite(offscreen),
      crowDrone: bakeCrowDroneSprite(offscreen),
      heartAcorn: bakeHeartAcornSprite(offscreen),
      gramophone: bakeGramophoneSprite(offscreen),
      anvilPad: bakeAnvilPadSprite(offscreen),
    };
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

    // 1. Arena contraptions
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

    // 2. Telegraph warning indicator
    if (runtime.behavior === "telegraph") {
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = "rgba(255, 92, 108, 0.8)";
      ctx.lineWidth = 2;
      if (runtime.activeAttackKind === "searchlight_dive") {
        ctx.beginPath();
        ctx.moveTo(runtime.x + hitbox.w / 2, runtime.y + hitbox.h / 2);
        ctx.lineTo(runtime.targetX + hitbox.w / 2, runtime.targetY + hitbox.h / 2);
        ctx.stroke();
        ctx.strokeRect(runtime.targetX, runtime.targetY, hitbox.w, hitbox.h);
      } else {
        ctx.beginPath();
        ctx.arc(
          runtime.x + hitbox.w / 2,
          runtime.y + hitbox.h / 2,
          hitbox.w * 0.68,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Boss sprite + Resonance Shield + Stagger stars
    const bossCx = runtime.x + hitbox.w / 2;
    const bossCy = runtime.y + hitbox.h / 2;
    const bossSprite = sprites[runtime.spriteVariant] ?? sprites.aristocrat;

    ctx.save();
    if (runtime.behavior === "defeated") {
      ctx.globalAlpha = 0.65;
    }
    ctx.translate(Math.round(bossCx), Math.round(bossCy));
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
    ctx.restore();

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

    const bannerW = 390;
    const bannerH = 42;
    const bx = (VIEW_W - bannerW) / 2;
    const by = 66;
    const glitching = runtime.hudGlitchTimer > 0;
    const jitterX = glitching ? Math.sin(t * 70) * 3 : 0;

    ctx.fillStyle = "rgba(24, 16, 28, 0.9)";
    ctx.fillRect(bx + jitterX, by, bannerW, bannerH);
    ctx.strokeStyle = glitching
      ? Math.floor(t * 20) % 2 === 0
        ? "#ff4d6a"
        : "#4fb8c9"
      : "#d99e32";
    ctx.lineWidth = 2;
    ctx.strokeRect(bx + jitterX, by, bannerW, bannerH);

    const diamonds: string[] = [];
    for (let i = 0; i < runtime.maxHp; i += 1) {
      diamonds.push(i < runtime.hp ? "♦" : "◇");
    }

    ctx.fillStyle = glitching ? "#ff5c7c" : "#ffe48a";
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "center";
    ctx.fillText(
      `${runtime.hudName}  [${diamonds.join(" ")}]`,
      VIEW_W / 2 + jitterX,
      by + 18,
    );

    if (runtime.behavior === "vulnerable" && runtime.maxStaggerTimer > 0) {
      const frac = Math.max(
        0,
        Math.min(1, runtime.staggerTimer / runtime.maxStaggerTimer),
      );
      const barW = 240;
      const barX = (VIEW_W - barW) / 2;
      ctx.fillStyle = "#2b2226";
      ctx.fillRect(barX, by + 26, barW, 8);
      ctx.fillStyle = "#52e3a8";
      ctx.fillRect(barX + 1, by + 27, Math.round((barW - 2) * frac), 6);
    } else if (runtime.winded.foxy > 0 || runtime.winded.hamsy > 0) {
      const who = runtime.winded.foxy > 0 ? "FOXY" : "HAMSY";
      const rem = Math.max(runtime.winded.foxy, runtime.winded.hamsy);
      ctx.fillStyle = "#4fb8c9";
      ctx.font = "bold 10px monospace";
      ctx.fillText(
        `${who} WINDED! TOUCH BUBBLE TO REVIVE (${rem.toFixed(1)}s)`,
        VIEW_W / 2,
        by + 34,
      );
    } else {
      ctx.fillStyle = "#d9c6a3";
      ctx.font = "9px monospace";
      ctx.fillText(
        runtime.behavior === "defeated"
          ? "DEFEATED · EXIT SEAL OPEN!"
          : `PHASE ${runtime.phase} · CO-OP STRIKE REQUIRED`,
        VIEW_W / 2,
        by + 34,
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
