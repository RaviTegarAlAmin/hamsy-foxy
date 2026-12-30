import { describe, expect, it } from "vitest";
import { validateLevelDesign } from "@hamsy/engine";
import {
  registerBotanicalConservatoryPlugin,
  registerDynamicKineticsPlugin,
} from "@hamsy/content";
import {
  ACT3_STAGE_4_LEVEL,
  ACT3_STAGE_4_MODULE,
} from "../../content/src/worlds/act3_botanical/stages/3-4.stage.js";
import {
  ACT3_STAGE_5_LEVEL,
  ACT3_STAGE_5_MODULE,
} from "../../content/src/worlds/act3_botanical/stages/3-5.stage.js";
import {
  ACT3_STAGE_6_LEVEL,
  ACT3_STAGE_6_MODULE,
} from "../../content/src/worlds/act3_botanical/stages/3-6.stage.js";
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

const LEVELS = [ACT3_STAGE_4_LEVEL, ACT3_STAGE_5_LEVEL, ACT3_STAGE_6_LEVEL];
const MODULES = [ACT3_STAGE_4_MODULE, ACT3_STAGE_5_MODULE, ACT3_STAGE_6_MODULE];

describe("Act 3 Batch 2 (3-4, 3-5, 3-6) Verification", () => {
  for (const level of LEVELS) {
    it(`${level.id} passes validateLevelDesign, headless, solver, closed-loop, fairness, camera, and jitter`, { timeout: 45000 }, () => {
      const design = validateLevelDesign(level);
      expect(design.errors, `${level.id} design errors`).toEqual([]);
      expect(design.ok).toBe(true);

      const headless = verifyGeneratedLevelHeadless(level);
      expect(headless.errors, `${level.id} headless errors`).toEqual([]);
      expect(headless.ok).toBe(true);

      const solver = solveCoopLevel(level);
      expect(solver.errors, `${level.id} solver errors`).toEqual([]);
      expect(solver.solvable).toBe(true);
      expect(solver.dependencyReport.valid).toBe(true);
      expect(solver.clearanceViolations).toEqual([]);
      expect(solver.antiBypassChecks.every((c) => c.passed)).toBe(true);

      const closedLoop = playtestLevelClosedLoop(level);
      expect(
        closedLoop.cleared,
        `${level.id} closedLoop: ${closedLoop.notes.join("; ")}`,
      ).toBe(true);

      const fairness = evaluateStageFairness(level);
      expect(fairness.maxUnstableVerticalChain).toBeLessThanOrEqual(1);
      expect(fairness.impossibleCount).toBe(0);
      expect(fairness.brutalCount).toBe(0);
      expect(fairness.ok).toBe(true);

      const camera = evaluateCameraVisibility(level, ["solo", "local2p", "online"]);
      expect(camera.ok, `${level.id} camera: ${JSON.stringify(camera.modes)}`).toBe(true);
      for (const mode of ["solo", "local2p", "online"] as const) {
        expect(camera.modes[mode].ok, `${level.id} camera ${mode}`).toBe(true);
        expect(camera.modes[mode].hudClipFrames).toBe(0);
        expect(camera.modes[mode].bottomClipFrames).toBe(0);
      }

      const jitter = playtestWithHumanJitter(level, [0, 0.7, 1.4], 200);
      expect(jitter.ok, `${level.id} jitter: ${JSON.stringify(jitter.runs)}`).toBe(true);
    });
  }

  it("exports the expected Act 3 module contracts", () => {
    expect(MODULES.map((m) => [m.id, m.worldId, m.shortLabel])).toEqual([
      ["act3-4", "world_3_botanical", "3-4"],
      ["act3-5", "world_3_botanical", "3-5"],
      ["act3-6", "world_3_botanical", "3-6"],
    ]);
  });
});
