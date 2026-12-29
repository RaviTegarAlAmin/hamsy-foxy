import "@hamsy/content";
import { describe, expect, it } from "vitest";
import { getAllStageModules, getStageIndex } from "@hamsy/engine";
import { fuzzStageHurdles } from "../src/index.js";

const STAGE_IDS = [
  "act1-1",
  "act1-2",
  "act1-3",
  "act1-4",
  "act1-5",
  "act1-6",
  "act2-1",
  "act2-2",
  "act2-3",
  "act2-4",
  "act2-5",
  "act2-6",
];

describe("T012 — Adversarial Button-Fuzz Playtester V4", () => {
  it("registers every Act 1 (1-1..1-6) and Act 2 (2-1..2-6) stage", () => {
    const registeredIds = new Set(getAllStageModules().map((stage) => stage.id));
    for (const stageId of STAGE_IDS) {
      expect(registeredIds.has(stageId), `missing registered stage ${stageId}`).toBe(true);
    }
  });

  for (const stageId of STAGE_IDS) {
    it(`${stageId} has zero hurdle clips or solid overlaps`, { timeout: 60000 }, () => {
      const levelIndex = getStageIndex(stageId);
      expect(levelIndex).toBeGreaterThanOrEqual(0);

      const report = fuzzStageHurdles(levelIndex);
      expect(report.stageId).toBe(stageId);
      expect(report.hurdles.length).toBeGreaterThan(0);
      expect(report.scenariosRun).toBeGreaterThan(0);
      expect(
        report.violations,
        `${stageId} hurdle violations: ${JSON.stringify(report.violations.slice(0, 8))}`,
      ).toEqual([]);
    });
  }
});
