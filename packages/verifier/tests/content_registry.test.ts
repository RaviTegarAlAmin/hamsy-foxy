import "@hamsy/content";
import { describe, expect, it } from "vitest";
import {
  FIXED_DT,
  createLevelState,
  createLevelStateFromDef,
  emptyInput,
  getAllStageModules,
  getNextStageModule,
  getStagesForWorld,
  getTheme,
  getWorlds,
  isUnlockRuleSatisfied,
  registerPcgStageCompiler,
  registerStage,
  resolveStageLevel,
  stepGame,
  unregisterStage,
  validateLevelDesign,
} from "@hamsy/engine";
import { ACT1_LEVELS } from "@hamsy/content";
import {
  generateValidatedCoopLevel,
  playtestLevelClosedLoop,
  solveCoopLevel,
  verifyBossEncounterHeadless,
  verifyGeneratedLevelHeadless,
} from "../src/index.js";
import { SaveStore, type StorageLike } from "../../client-web/src/save.js";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe("Milestone A — Modular Content Registry & SaveStore", () => {
  it(
    "validates, solves, and headlessly verifies EVERY registered world and stage",
    () => {
      registerPcgStageCompiler((spec) => generateValidatedCoopLevel(spec, solveCoopLevel).level);
      const worlds = getWorlds();
      expect(worlds.length).toBeGreaterThanOrEqual(1);

      for (const world of worlds) {
        expect(getTheme(world.themeId)).toBeDefined();
        const worldStages = getStagesForWorld(world.id);
        expect(worldStages.length).toBe(world.stageIds.length);

        for (const stage of worldStages) {
          const level = resolveStageLevel(stage.id);
          const validation = validateLevelDesign(level);
          expect(validation.errors, `${stage.id}: ${validation.errors.join("; ")}`).toEqual([]);
          expect(validation.ok).toBe(true);

          const headless = verifyGeneratedLevelHeadless(level);
          expect(headless.errors, `${stage.id}: ${headless.errors.join("; ")}`).toEqual([]);
          expect(headless.ok).toBe(true);

          if (stage.stageKind === "boss") {
            const bossReport = verifyBossEncounterHeadless(level);
            expect(bossReport.errors, `${stage.id}: ${bossReport.errors.join("; ")}`).toEqual([]);
            expect(bossReport.ok).toBe(true);
          } else {
            const solver = solveCoopLevel(level);
            expect(solver.errors, `${stage.id}: ${solver.errors.join("; ")}`).toEqual([]);
            expect(solver.clearanceViolations).toEqual([]);
            expect(solver.dependencyReport.valid).toBe(true);
            expect(solver.antiBypassChecks.every((c) => c.passed)).toBe(true);
            expect(solver.solvable).toBe(true);

            const playtest = playtestLevelClosedLoop(level);
            expect(playtest.cleared, `${stage.id}: ${playtest.notes.join("; ")}`).toBe(true);
          }
        }
      }

      // Verify Milestone D full-scale horizontal & vertical targets for 1-4..1-6
      const s4 = resolveStageLevel("act1-4");
      expect(s4.worldWidth).toBeGreaterThanOrEqual(3400);
      expect(s4.worldWidth).toBeLessThanOrEqual(4200);
      expect(s4.checkpoints.length).toBeGreaterThanOrEqual(3);
      expect(s4.sentries.length).toBeGreaterThanOrEqual(1);

      const s5 = resolveStageLevel("act1-5");
      expect(s5.worldWidth).toBeGreaterThanOrEqual(2400);
      expect(s5.worldWidth).toBeLessThanOrEqual(3200);
      expect(s5.worldHeight).toBeGreaterThanOrEqual(1100);
      expect(s5.worldHeight).toBeLessThanOrEqual(1500);

      const s6 = resolveStageLevel("act1-6");
      expect(s6.worldWidth).toBeGreaterThanOrEqual(3200);
      expect(s6.worldWidth).toBeLessThanOrEqual(4000);
      expect(s6.worldHeight).toBeGreaterThanOrEqual(1100);
      expect(s6.worldHeight).toBeLessThanOrEqual(1450);
      expect(s6.sentries.length).toBeGreaterThanOrEqual(2);
    },
    60000,
  );

  it("keeps ACT1_LEVELS backwards-compatible and auto-advances via registry", () => {
    registerPcgStageCompiler((spec) => generateValidatedCoopLevel(spec, solveCoopLevel).level);
    const allModules = getAllStageModules();
    expect(allModules.slice(0, 3).map((m) => m.id)).toEqual(ACT1_LEVELS.map((l) => l.id));
    expect(getNextStageModule("act1-1")?.id).toBe("act1-2");
    expect(getNextStageModule("act1-2")?.id).toBe("act1-3");
    expect(getNextStageModule("act1-3")?.id).toBe("act1-4");
    expect(getNextStageModule("act1-4")?.id).toBe("act1-5");
    expect(getNextStageModule("act1-5")?.id).toBe("act1-6");
    expect(getNextStageModule("act1-6")?.id).toBe("act1-7");
    expect(getNextStageModule("act1-7")?.id).toBe("act2-1");
    expect(getNextStageModule("act2-1")?.id).toBe("act2-2");
    expect(getNextStageModule("act2-2")?.id).toBe("act2-3");
    expect(getNextStageModule("act2-3")?.id).toBe("act2-4");
    expect(getNextStageModule("act2-4")?.id).toBe("act2-5");
    expect(getNextStageModule("act2-5")?.id).toBe("act2-6");
    expect(getNextStageModule("act2-6")?.id).toBe("act2-7");
    expect(getNextStageModule("act2-7")?.id).toBe("act3-1");
    expect(getNextStageModule("act3-1")?.id).toBe("act3-2");
    expect(getNextStageModule("act3-2")?.id).toBe("act3-3");
    expect(getNextStageModule("act3-3")?.id).toBe("act3-4");
    expect(getNextStageModule("act3-4")?.id).toBe("act3-5");
    expect(getNextStageModule("act3-5")?.id).toBe("act3-6");
    expect(getNextStageModule("act3-6")?.id).toBe("act3-7");
    expect(getNextStageModule("act3-7")).toBeNull();

    const worlds = getWorlds();
    const act2 = worlds.find((w) => w.id === "world_2_gearworks");
    expect(act2).toBeDefined();
    expect(act2?.unlockRule).toEqual({ type: "free" });
    const act3 = worlds.find((w) => w.id === "world_3_botanical");
    expect(act3).toBeDefined();
    expect(act3?.unlockRule).toEqual({ type: "free" });

    // Fresh SaveStore must unlock EVERY registered world & stage by default (no Boss 1-7 gate)
    const freshStore = new SaveStore(null);
    for (const world of worlds) {
      expect(
        isUnlockRuleSatisfied(world.unlockRule, freshStore),
        `world ${world.id} should be unlocked on fresh SaveStore`,
      ).toBe(true);
    }
    for (const stage of allModules) {
      const world = worlds.find((w) => w.id === stage.worldId);
      expect(
        !world || isUnlockRuleSatisfied(world.unlockRule, freshStore),
        `stage ${stage.id} should be unlocked on fresh SaveStore`,
      ).toBe(true);
    }

    let state = createLevelState(0, 3);
    expect(state.levelId).toBe("act1-1");
    expect(state.themeId).toBe("act1_courtyard");
    state.roomCompleteTimer = 1.59;
    state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    expect(state.levelId).toBe("act1-2");
    expect(state.totalSunseeds).toBe(3);
  });

  it(
    "supports pcg_baked StageModules and LevelDef.pluginProps -> GameState.pluginState",
    () => {
      registerPcgStageCompiler((spec) => generateValidatedCoopLevel(spec, solveCoopLevel).level);
      const tempId = "test-pcg-baked-stage";
      registerStage({
        id: tempId,
        worldId: "act1_courtyard",
        title: "PCG Baked Test",
        shortLabel: "PCG",
        difficulty: "bonus",
        source: {
          kind: "pcg_baked",
          spec: {
            id: tempId,
            title: "PCG BAKED TEST",
            seed: 777,
            blocks: ["wheel_bridge", "fox_toss_vent"],
          },
          patch: (lvl) => ({
            ...lvl,
            pluginProps: { magnetEnabled: true, bounceCount: 2 },
          }),
        },
      });

      try {
        const level = resolveStageLevel(tempId);
        expect(level.id).toBe(tempId);
        expect(level.themeId).toBe("act1_courtyard");
        expect(validateLevelDesign(level).ok).toBe(true);
        expect(solveCoopLevel(level).solvable).toBe(true);
        expect(verifyGeneratedLevelHeadless(level).ok).toBe(true);

        const state = createLevelStateFromDef(level, -1, 0);
        expect(state.pluginState).toEqual({ magnetEnabled: true, bounceCount: 2 });
      } finally {
        unregisterStage(tempId);
        registerPcgStageCompiler(null);
      }
    },
    20000,
  );

  it("SaveStore works safely headless without localStorage and persists when storage is present", () => {
    const headlessStore = new SaveStore(null);
    headlessStore.markStageCleared("act1-1", 4, 42.5);
    expect(headlessStore.isStageCleared("act1-1")).toBe(true);
    expect(headlessStore.getBestSunseeds("act1-1")).toBe(4);

    const mem = createMemoryStorage();
    const storeA = new SaveStore(mem, "test_save_key");
    storeA.markStageCleared("act1-1", 3, 55);
    storeA.markStageCleared("act1-1", 2, 48); // keeps higher bestSunseeds (3) and faster time (48)
    storeA.setChatBubblePrefs({ x: 120, y: 48, opacity: 0.45, collapsed: true });

    const storeB = new SaveStore(mem, "test_save_key");
    expect(storeB.isStageCleared("act1-1")).toBe(true);
    expect(storeB.getBestSunseeds("act1-1")).toBe(3);
    expect(storeB.getData().clearedStages["act1-1"].bestTimeSec).toBe(48);
    expect(storeB.getChatBubblePrefs()).toEqual({
      x: 120,
      y: 48,
      opacity: 0.45,
      collapsed: true,
    });

    expect(isUnlockRuleSatisfied({ type: "free" }, storeB)).toBe(true);
    expect(isUnlockRuleSatisfied({ type: "stage_clear", stageId: "act1-1" }, storeB)).toBe(true);
    expect(isUnlockRuleSatisfied({ type: "stage_clear", stageId: "act1-2" }, storeB)).toBe(false);
    expect(isUnlockRuleSatisfied({ type: "sunseeds", count: 3 }, storeB)).toBe(true);
    expect(isUnlockRuleSatisfied({ type: "sunseeds", count: 5 }, storeB)).toBe(false);
    expect(isUnlockRuleSatisfied({ type: "entitlement", sku: "act2" }, storeB)).toBe(false);
  });
});
