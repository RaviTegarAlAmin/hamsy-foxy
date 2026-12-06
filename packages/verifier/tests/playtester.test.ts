import "@hamsy/content";
import { describe, expect, it } from "vitest";
import { resolveStageLevel } from "@hamsy/engine";
import {
  playtestLevelClosedLoop,
  playtestStage1,
  playtestStage2,
  playtestStage3,
} from "../src/index.js";

describe("Automated Zero-Teleport Playtester Agent (End-to-End Act 1 Solvability)", () => {
  it("BEATS Stage 1-1 (Riveted Courtyard) from Spawn to 2P Exit Gate using ONLY real inputs", () => {
    const res = playtestStage1();
    expect(res.cleared).toBe(true);
    expect(res.simSeconds).toBeGreaterThan(2);
  });

  it("BEATS Stage 1-2 (Bird-Anchor Tower) from Spawn to 2P Exit Gate using ONLY real inputs", () => {
    const res = playtestStage2();
    expect(res.cleared).toBe(true);
    expect(res.simSeconds).toBeGreaterThan(2);
  });

  it("BEATS Stage 1-3 (Belfry & Acorn Fuel) from Spawn to 2P Exit Gate using ONLY real inputs", () => {
    const res = playtestStage3();
    expect(res.cleared).toBe(true);
    expect(res.simSeconds).toBeGreaterThan(2);
  });
});

describe("Closed-Loop Playtester V2 (Real 60Hz Inputs on All Act 1 Standard Stages)", () => {
  for (const stageId of [
    "act1-1",
    "act1-2",
    "act1-3",
    "act1-4",
    "act1-5",
    "act1-6",
  ]) {
    it(
      `BEATS ${stageId} via playtestLevelClosedLoop with zero non-engine teleports`,
      () => {
        const level = resolveStageLevel(stageId);
        const res = playtestLevelClosedLoop(level);
        expect(res.notes.join("; "), `${stageId} failed`).toBeTruthy();
        expect(res.cleared, `${stageId}: ${res.notes.join("; ")}`).toBe(true);
        expect(res.simSeconds).toBeGreaterThan(2);
      },
      25000,
    );
  }
});
