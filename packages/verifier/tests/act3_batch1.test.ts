import { describe, expect, it } from "vitest";
import { validateLevelDesign } from "@hamsy/engine";
import {
  registerBotanicalConservatoryPlugin,
  registerDynamicKineticsPlugin,
} from "@hamsy/content";
import { ACT3_STAGE_1_LEVEL } from "../../content/src/worlds/act3_botanical/stages/3-1.stage.js";
import { ACT3_STAGE_2_LEVEL } from "../../content/src/worlds/act3_botanical/stages/3-2.stage.js";
import { ACT3_STAGE_3_LEVEL } from "../../content/src/worlds/act3_botanical/stages/3-3.stage.js";
import {
  evaluateCameraVisibility,
  evaluateStageFairness,
  playtestLevelClosedLoop,
  playtestWithHumanJitter,
  solveCoopLevel,
  verifyGeneratedLevelHeadless,
} from "../src/index.js";

registerBotanicalConservatoryPlugin();
registerDynamicKineticsPlugin();

const LEVELS = [ACT3_STAGE_1_LEVEL, ACT3_STAGE_2_LEVEL, ACT3_STAGE_3_LEVEL];

describe("Act 3 Batch 1 (3-1, 3-2, 3-3) Verification", () => {
  for (const level of LEVELS) {
    it(
      `${level.id} passes validateLevelDesign, headless, solver, closed-loop, fairness, camera, and jitter`,
      { timeout: 45000 },
      () => {
        const design = validateLevelDesign(level);
        expect(design.errors, `${level.id} design errors`).toEqual([]);
        expect(design.ok).toBe(true);

        const headless = verifyGeneratedLevelHeadless(level);
        expect(headless.ok, `${level.id} headless: ${JSON.stringify(headless)}`).toBe(true);

        const solved = solveCoopLevel(level);
        expect(solved.errors, `${level.id} solver errors`).toEqual([]);
        expect(solved.solvable).toBe(true);
        expect(solved.clearanceViolations).toEqual([]);
        expect(solved.dependencyReport.valid, `${level.id} dependencyReport: ${solved.dependencyReport.errors.join("; ")}`).toBe(true);
        expect(
          solved.antiBypassChecks.every((c) => c.passed),
          `${level.id} antiBypass: ${JSON.stringify(solved.antiBypassChecks)}`,
        ).toBe(true);

        const closedLoop = playtestLevelClosedLoop(level);
        expect(closedLoop.cleared, `${level.id} closedLoop: ${(closedLoop.notes ?? []).join("; ")}`).toBe(true);

        const fairness = evaluateStageFairness(level);
        expect(fairness.maxUnstableVerticalChain).toBeLessThanOrEqual(1);
        expect(fairness.impossibleCount).toBe(0);
        expect(fairness.brutalCount).toBe(0);
        expect(fairness.ok).toBe(true);

        const camera = evaluateCameraVisibility(level, ["solo", "local2p", "online"]);
        expect(camera.ok, `${level.id} camera: ${JSON.stringify(camera.modes)}`).toBe(true);

        const jitter = playtestWithHumanJitter(level, [0, 0.7, 1.4], 200);
        expect(jitter.ok, `${level.id} jitter: ${JSON.stringify(jitter.runs)}`).toBe(true);
      },
    );
  }
});
