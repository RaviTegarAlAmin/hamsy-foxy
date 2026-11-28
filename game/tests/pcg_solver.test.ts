import { describe, expect, it } from "vitest";
import { validateLevelDesign } from "../src/level_validator.js";
import { ACT1_LEVELS } from "../src/levels/act1.js";
import { generateValidatedCoopLevel } from "../src/pcg/generator.js";
import {
  solveCoopLevel,
  verifyGeneratedLevelHeadless,
} from "../src/pcg/solver.js";
import type { LevelConstraintSpec } from "../src/pcg/types.js";
import type { LevelDef } from "../src/types.js";

function makeImpossibleChasmLevel(): LevelDef {
  return {
    id: "neg-impossible-260px-gap",
    title: "NEGATIVE TEST · IMPOSSIBLE 260PX GAP",
    worldWidth: 1400,
    worldHeight: 560,
    jetpackUnlocked: false,
    puzzleFlow: [
      {
        id: "neg-block-1",
        name: "Impossible 260px Chasm",
        zoneX: [20, 1380],
        foxyExclusiveRole: "Try to jump 260px gap with no bird rope and no bridge",
        hamsyExclusiveRole: "Wait on start ledge",
        exactSolution: "None (intentionally unsolvable)",
        softlockGuard: "Negative proof fixture",
      },
    ],
    spawnFoxy: { x: 60, y: 422 },
    spawnHamsy: { x: 110, y: 452 },
    platforms: [
      { x: 0, y: 0, w: 20, h: 560, kind: "stone" },
      { x: 1380, y: 0, w: 20, h: 560, kind: "stone" },
      { x: 0, y: 0, w: 1400, h: 20, kind: "stone" },
      // Left deck x=20..440
      { x: 20, y: 478, w: 420, h: 82, kind: "mossy" },
      // 260px wide chasm (x=440..700) with NO bird rope and NO bridge!
      // Right deck x=700..1380
      { x: 700, y: 478, w: 680, h: 82, kind: "mossy" },
    ],
    gearBridges: [],
    brassGates: [],
    valves: [],
    plates: [],
    birdRopes: [],
    hazards: [
      { id: "neg-thorns", x: 444, y: 530, w: 252, h: 30, kind: "thorns" },
    ],
    sentries: [],
    sunseeds: [],
    fuelNuts: [],
    checkpoints: [],
    exitGate: { x: 1260, y: 410, w: 56, h: 68 },
    hints: [],
    banter: [],
  };
}

function makeLockAndKeyParadoxLevel(): LevelDef {
  return {
    id: "neg-lock-key-paradox",
    title: "NEGATIVE TEST · LOCK AND KEY PARADOX",
    worldWidth: 1400,
    worldHeight: 560,
    jetpackUnlocked: false,
    puzzleFlow: [
      {
        id: "neg-paradox-1",
        name: "Valve Locked Behind Its Own Gate",
        zoneX: [20, 1380],
        foxyExclusiveRole: "Stuck in front of sealed gate",
        hamsyExclusiveRole: "Cannot reach valve locked behind the gate it opens",
        exactSolution: "None (intentional Lock-and-Key paradox)",
        softlockGuard: "Negative proof fixture",
      },
    ],
    spawnFoxy: { x: 60, y: 422 },
    spawnHamsy: { x: 110, y: 452 },
    platforms: [
      { x: 0, y: 0, w: 20, h: 560, kind: "stone" },
      { x: 1380, y: 0, w: 20, h: 560, kind: "stone" },
      { x: 0, y: 0, w: 1400, h: 20, kind: "stone" },
      { x: 20, y: 478, w: 1360, h: 82, kind: "mossy" },
      // Full-height stone lintel sealing the corridor above the BrassGate
      { x: 700, y: 20, w: 18, h: 386, kind: "stone" },
    ],
    gearBridges: [],
    brassGates: [
      {
        id: "gate-paradox",
        x: 700,
        y: 406,
        w: 18,
        h: 72,
        controlledBy: ["valve-paradox"],
      },
    ],
    valves: [
      // Valve placed strictly BEHIND the very gate it unlocks!
      { id: "valve-paradox", x: 960, y: 478, kind: "valve", label: "PARADOX" },
    ],
    plates: [],
    birdRopes: [],
    hazards: [],
    sentries: [],
    sunseeds: [],
    fuelNuts: [],
    checkpoints: [],
    exitGate: { x: 1260, y: 410, w: 56, h: 68 },
    hints: [],
    banter: [],
  };
}

describe("2P Jump-Arc Solver Bot & Constructive PCG Generate-and-Test Pipeline", () => {
  it("Test 1: proves ALL 3 handcrafted Act 1 stages (act1-1, act1-2, act1-3) are solvable with valid Lock-and-Key, Anti-Bypass, zero clearance violations, and clean headless simulation", () => {
    expect(ACT1_LEVELS.length).toBe(3);

    for (const level of ACT1_LEVELS) {
      const report = solveCoopLevel(level);
      expect(
        report.solvable,
        `${level.id} should be solvable; errors: ${report.errors.join("; ")}`,
      ).toBe(true);
      expect(report.path.length).toBeGreaterThan(3);
      expect(report.surfacesCount).toBeGreaterThan(4);
      expect(report.edgesCount).toBeGreaterThan(6);

      expect(
        report.dependencyReport.valid,
        `${level.id} dependency errors: ${report.dependencyReport.errors.join("; ")}`,
      ).toBe(true);

      expect(
        report.clearanceViolations,
        `${level.id} clearance violations: ${report.clearanceViolations.map((v) => v.reason).join("; ")}`,
      ).toEqual([]);

      for (const check of report.antiBypassChecks) {
        expect(
          check.passed,
          `${level.id} anti-bypass "${check.name}" failed: ${check.detail}`,
        ).toBe(true);
      }

      const headless = verifyGeneratedLevelHeadless(level);
      expect(
        headless.ok,
        `${level.id} headless check failed: ${headless.errors.join("; ")}`,
      ).toBe(true);
    }
  });

  it("Test 2: Negative Proofs — REJECTS an impossible 260px chasm and a Lock-and-Key paradox", () => {
    // 2a. Impossible 260px gap (no bird rope, no bridge)
    const chasmReport = solveCoopLevel(makeImpossibleChasmLevel());
    expect(chasmReport.solvable).toBe(false);
    expect(chasmReport.path).toEqual([]);
    expect(chasmReport.errors.length).toBeGreaterThan(0);

    // 2b. Lock-and-Key paradox (valve locked behind the very gate it opens)
    const paradoxReport = solveCoopLevel(makeLockAndKeyParadoxLevel());
    expect(paradoxReport.solvable).toBe(false);
    expect(paradoxReport.dependencyReport.valid).toBe(false);
    expect(
      paradoxReport.dependencyReport.errors.some((e) =>
        e.toLowerCase().includes("paradox"),
      ),
    ).toBe(true);
  });

  it("Test 3: Full Constructive PCG Generate-and-Test Loop produces valid, solvable multi-block 2P levels across multiple seeds covering ALL 5 block types", () => {
    const specs: LevelConstraintSpec[] = [
      {
        id: "pcg-stage-alpha",
        title: "PCG ALPHA · WHEEL + DASH + FOX TOSS",
        seed: 101,
        blocks: ["wheel_bridge", "dash_plate_bridge", "fox_toss_vent"],
      },
      {
        id: "pcg-stage-beta",
        title: "PCG BETA · BIRD ROPE + JETPACK VAULT",
        seed: 404,
        blocks: ["bird_rope_chasm", "acorn_jetpack_vault"],
      },
      {
        id: "pcg-stage-gamma",
        title: "PCG GAMMA · ALL 5 CO-OP BLOCKS GAUNTLET",
        seed: 9001,
        blocks: [
          "wheel_bridge",
          "dash_plate_bridge",
          "fox_toss_vent",
          "bird_rope_chasm",
          "acorn_jetpack_vault",
        ],
      },
    ];

    for (const spec of specs) {
      const result = generateValidatedCoopLevel(spec, solveCoopLevel);

      expect(result.attempts).toBeGreaterThanOrEqual(1);
      expect(result.rhythmViolations).toEqual([]);

      // Verify full SolverReport passes
      expect(result.solverReport.solvable).toBe(true);
      expect(result.solverReport.clearanceViolations).toEqual([]);
      expect(result.solverReport.dependencyReport.valid).toBe(true);
      expect(result.solverReport.path.length).toBeGreaterThan(4);
      for (const check of result.solverReport.antiBypassChecks) {
        expect(
          check.passed,
          `${spec.id} anti-bypass "${check.name}" failed: ${check.detail}`,
        ).toBe(true);
      }

      // Verify Tier 0 Level Design Validator (`validateLevelDesign`) passes
      const designReport = validateLevelDesign(result.level);
      expect(
        designReport.errors,
        `${spec.id} validateLevelDesign errors: ${designReport.errors.join("; ")}`,
      ).toEqual([]);
      expect(designReport.ok).toBe(true);

      // Verify 90-frame headless engine simulation passes cleanly
      const headless = verifyGeneratedLevelHeadless(result.level);
      expect(
        headless.ok,
        `${spec.id} headless check failed: ${headless.errors.join("; ")}`,
      ).toBe(true);
    }
  });
});
