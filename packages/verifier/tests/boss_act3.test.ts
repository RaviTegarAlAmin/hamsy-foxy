import { describe, expect, it } from "vitest";
import {
  type BossStagePropConfig,
  type CameraViewMode,
  FIXED_DT,
  computeCameraView,
  createLevelStateFromDef,
  emptyInput,
  ensureBossRuntime,
  getBossBlueprint,
  getBossCameraRect,
  projectWorldToScreen,
  stepGame,
  validateLevelDesign,
} from "@hamsy/engine";
import { registerBotanicalConservatoryPlugin } from "../../content/src/props/botanical_conservatory.plugin.js";
import {
  BRAMBLE_SOVEREIGN_BLUEPRINT,
  BRAMBLE_SOVEREIGN_BOSS_ID,
  registerBrambleSovereignBoss,
} from "../../content/src/worlds/act3_botanical/bosses/bramble_sovereign.boss.js";
import { ACT3_STAGE_7_MODULE } from "../../content/src/worlds/act3_botanical/stages/3-7.stage.js";
import {
  computeBossCoopInputs,
  evaluateCameraVisibility,
  verifyBossEncounterHeadless,
  verifyGeneratedLevelHeadless,
} from "../src/index.js";

registerBrambleSovereignBoss();
registerBotanicalConservatoryPlugin();

const getAct3BossLevel = () => {
  if (ACT3_STAGE_7_MODULE.source.kind !== "handcrafted") {
    throw new Error("Expected ACT3_STAGE_7_MODULE to be handcrafted");
  }
  return ACT3_STAGE_7_MODULE.source.level;
};

describe("Act 3-7 Boss: The Bramble Sovereign", () => {
  it("passes deterministic level validation and 90-frame headless smoke verification", () => {
    const level = getAct3BossLevel();
    const val = validateLevelDesign(level);
    expect(val.errors).toEqual([]);
    expect(val.ok).toBe(true);

    const smoke = verifyGeneratedLevelHeadless(level);
    expect(smoke.errors).toEqual([]);
    expect(smoke.ok).toBe(true);
  });

  it("passes Boss Engine V2 exclusivity, smooth kinematics, zero burial, and 3-phase co-op victory", () => {
    const level = getAct3BossLevel();
    const report = verifyBossEncounterHeadless(level);

    expect(report.bossId).toBe(BRAMBLE_SOVEREIGN_BOSS_ID);
    expect(report.errors).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.phaseReports).toHaveLength(3);

    for (const p of report.phaseReports) {
      expect(p.foxySoloDamage).toBe(0);
      expect(p.hamsySoloExpose).toBe(false);
      expect(p.passed).toBe(true);
    }

    expect(report.maxBossFrameDelta).toBeLessThanOrEqual(28);
    expect(report.maxPlayerFrameDelta).toBeLessThanOrEqual(28);
    expect(report.solidOverlapCount).toBe(0);
    expect(report.offscreenFrames).toBeLessThanOrEqual(15);
    expect(report.minPlayerHearts).toBeGreaterThanOrEqual(1);
  });

  it("completes defeat banter (vine glider to Sky-Galleon), opens boss-exit-seal, and lets Foxy & Hamsy walk into exitGate", () => {
    const level = getAct3BossLevel();
    const cfg = level.pluginProps!.boss as BossStagePropConfig;
    const bp = getBossBlueprint(BRAMBLE_SOVEREIGN_BOSS_ID) ?? BRAMBLE_SOVEREIGN_BLUEPRINT;
    let state = createLevelStateFromDef(level, -1, 0);
    const runtime = ensureBossRuntime(state)!;
    const observedBanterTexts: string[] = [];

    let postDefeatTicks = 0;
    for (let tick = 0; tick < 5400; tick += 1) {
      if (
        runtime.behavior === "defeated" &&
        state.banterQueue.length === 0 &&
        state.activeBanter === null &&
        postDefeatTicks >= 120
      ) {
        break;
      }
      const inputs =
        runtime.behavior === "defeated"
          ? { foxyIn: emptyInput(), hamsyIn: emptyInput() }
          : computeBossCoopInputs(state, cfg, bp, tick);
      state = stepGame(state, inputs.foxyIn, inputs.hamsyIn, FIXED_DT);
      if (state.activeBanter && !observedBanterTexts.includes(state.activeBanter.text)) {
        observedBanterTexts.push(state.activeBanter.text);
      }
      if (runtime.behavior === "defeated") {
        postDefeatTicks += 1;
      }
    }

    expect(runtime.hp).toBe(0);
    expect(runtime.behavior).toBe("defeated");
    expect(runtime.gramophoneActive).toBe(true);
    for (const line of BRAMBLE_SOVEREIGN_BLUEPRINT.defeatBanter) {
      expect(observedBanterTexts).toContain(line.text);
    }
    expect(BRAMBLE_SOVEREIGN_BLUEPRINT.defeatBanter.some((line) => line.text.includes("Sky-Galleon"))).toBe(true);
    expect(state.brassGates.find((g) => g.id === "boss-exit-seal")?.open).toBe(true);

    // Walk straight along y=660 right deck through boss-exit-seal (x=1400) into exitGate (x=1440)
    state.foxy.x = 1120;
    state.foxy.y = 660 - state.foxy.h;
    state.foxy.vx = 0;
    state.foxy.vy = 0;
    state.hamsy.x = 1128;
    state.hamsy.y = 660 - state.hamsy.h;
    state.hamsy.vx = 0;
    state.hamsy.vy = 0;
    for (let t = 0; t < 240 && state.roomCompleteTimer <= 0; t += 1) {
      state = stepGame(
        state,
        { ...emptyInput(), right: true },
        { ...emptyInput(), right: true },
        FIXED_DT,
      );
    }
    expect(state.foxy.x).toBeGreaterThanOrEqual(1415);
    expect(state.hamsy.x).toBeGreaterThanOrEqual(1415);
    expect(state.roomCompleteTimer).toBeGreaterThan(0);
  });

  it("keeps both heroes HUD-safe & ground-visible across solo, local2p, and online during the fight", () => {
    const level = getAct3BossLevel();
    let state = createLevelStateFromDef(level, -1, 0);
    const modes: CameraViewMode[] = ["solo", "local2p", "online"];
    const clipCounts: Record<CameraViewMode, { hud: number; bot: number }> = {
      solo: { hud: 0, bot: 0 },
      local2p: { hud: 0, bot: 0 },
      online: { hud: 0, bot: 0 },
    };

    const cfg = level.pluginProps?.boss as BossStagePropConfig;
    const bp = getBossBlueprint(cfg.bossId) ?? BRAMBLE_SOVEREIGN_BLUEPRINT;
    for (let tick = 0; tick < 2400; tick += 1) {
      const rt = ensureBossRuntime(state);
      if (!rt || rt.behavior === "defeated") break;
      const { foxyIn, hamsyIn } = computeBossCoopInputs(state, cfg, bp, tick);
      state = stepGame(state, foxyIn, hamsyIn, FIXED_DT);
      if (tick < 20) continue;

      const bossRect = getBossCameraRect(state.stageKind, state.pluginState);
      for (const mode of modes) {
        const cam = computeCameraView(
          state.foxy,
          state.hamsy,
          state.worldWidth,
          state.worldHeight,
          { mode, activeRole: tick % 2 === 0 ? "foxy" : "hamsy", bossRect },
        );
        const heroes =
          mode === "local2p"
            ? [state.foxy, state.hamsy]
            : [tick % 2 === 0 ? state.foxy : state.hamsy];
        for (const h of heroes) {
          const top = projectWorldToScreen(h.x, h.y, cam);
          const bot = projectWorldToScreen(h.x, h.y + h.h, cam);
          if (top.y < 88) clipCounts[mode].hud += 1;
          if (bot.y > 500) clipCounts[mode].bot += 1;
        }
      }
    }

    for (const mode of modes) {
      expect(clipCounts[mode].hud).toBe(0);
      expect(clipCounts[mode].bot).toBe(0);
    }
  });

  it("passes evaluateCameraVisibility with zero clips across solo, local2p, and online", () => {
    const level = getAct3BossLevel();
    const report = evaluateCameraVisibility(level);
    expect(report.ok).toBe(true);
    for (const mode of ["solo", "local2p", "online"] as const) {
      expect(report.modes[mode].hudClipFrames).toBe(0);
      expect(report.modes[mode].bottomClipFrames).toBe(0);
      expect(report.modes[mode].ok).toBe(true);
    }
  });
});
