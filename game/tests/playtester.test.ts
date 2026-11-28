import { describe, expect, it } from "vitest";
import {
  playtestStage1,
  playtestStage2,
  playtestStage3,
} from "../src/playtester.js";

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
