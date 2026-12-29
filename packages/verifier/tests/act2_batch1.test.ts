import { describe, expect, it } from "vitest";
import { validateLevelDesign } from "@hamsy/engine";
import { registerPolarityGearworksPlugin } from "@hamsy/content";
import { ACT2_STAGE_1_LEVEL } from "../../content/src/worlds/act2_gearworks/stages/2-1.stage.js";
import { ACT2_STAGE_2_LEVEL } from "../../content/src/worlds/act2_gearworks/stages/2-2.stage.js";
import { ACT2_STAGE_3_LEVEL } from "../../content/src/worlds/act2_gearworks/stages/2-3.stage.js";
import {
  evaluateCameraVisibility,
  evaluateStageFairness,
  playtestLevelClosedLoop,
  playtestWithHumanJitter,
  solveCoopLevel,
  verifyGeneratedLevelHeadless,
} from "../src/index.js";

registerPolarityGearworksPlugin();

const LEVELS = [ACT2_STAGE_1_LEVEL, ACT2_STAGE_2_LEVEL, ACT2_STAGE_3_LEVEL];

describe("Act 2 Batch 1 (2-1, 2-2, 2-3) Verification", () => {
  for (const level of LEVELS) {
    it(`${level.id} passes validateLevelDesign, headless, solver, closed-loop, fairness, camera, and jitter`, { timeout: 30000 }, () => {
      const design = validateLevelDesign(level);
      expect(design.errors, `${level.id} design errors`).toEqual([]);
      expect(design.ok).toBe(true);

      const headless = verifyGeneratedLevelHeadless(level);
      expect(headless.errors, `${level.id} headless errors`).toEqual([]);
      expect(headless.ok).toBe(true);

      const solver = solveCoopLevel(level);
      expect(solver.errors, `${level.id} solver errors`).toEqual([]);
      expect(solver.solvable).toBe(true);
      expect(solver.clearanceViolations).toEqual([]);
      expect(solver.antiBypassChecks.every((c) => c.passed)).toBe(true);

      const closedLoop = playtestLevelClosedLoop(level);
      expect(closedLoop.notes, `${level.id} closedLoop notes`).toBeDefined();
      expect(closedLoop.cleared, `${level.id} closedLoop: ${closedLoop.notes.join("; ")}`).toBe(true);

      const fairness = evaluateStageFairness(level);
      expect(fairness.maxUnstableVerticalChain).toBeLessThanOrEqual(1);
      expect(fairness.impossibleCount).toBe(0);
      expect(fairness.brutalCount).toBe(0);
      expect(fairness.ok).toBe(true);

      const camera = evaluateCameraVisibility(level, ["solo", "local2p", "online"]);
      expect(camera.ok, `${level.id} camera: ${JSON.stringify(camera.modes)}`).toBe(true);

      const jitter = playtestWithHumanJitter(level, [0, 0.7, 1.4], 200);
      expect(jitter.ok, `${level.id} jitter: ${JSON.stringify(jitter.runs)}`).toBe(true);

      // Explicit tool loadout (no decoy collision on magnet-equipped stages without sentries)
      expect(level.tools?.foxy).toEqual(["dash", "toss", "wire", "magnet"]);
      expect(level.tools?.hamsy).toEqual(["roll", "wrench", "repulsor", "jetpack"]);
      if (level.id !== "act2-1") {
        expect(level.hints, `${level.id} must have no spoiler walkthrough hints`).toEqual([]);
      }

      // Load-bearing ablation proof: stripping ANY present polarity_gearworks category MUST break solvability
      const pol = level.pluginProps?.polarity as Record<string, unknown[] | undefined> | undefined;
      expect(pol).toBeDefined();
      for (const propKey of ["conveyors", "steamPistons", "magnetBlocks", "magnetRails", "polarityRelays"] as const) {
        if (!pol?.[propKey] || pol[propKey]!.length === 0) continue;
        const ablated = {
          ...level,
          pluginProps: {
            ...level.pluginProps,
            polarity: { ...pol, [propKey]: [] },
          },
        };
        const ablatedSolver = solveCoopLevel(ablated);
        expect(
          ablatedSolver.solvable,
          `${level.id} remained solvable after ablating polarity.${propKey}!`,
        ).toBe(false);
      }
    });
  }
});
