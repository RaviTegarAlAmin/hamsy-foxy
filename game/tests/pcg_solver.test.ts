import { describe, expect, it } from "vitest";
import { createLevelStateFromDef, stepGame } from "../src/engine.js";
import { validateLevelDesign } from "../src/level_validator.js";
import { ACT1_LEVELS } from "../src/levels/act1.js";
import { generateValidatedCoopLevel } from "../src/pcg/generator.js";
import { computeFoxyEnvelope } from "../src/pcg/kinematics.js";
import {
  solveCoopLevel,
  verifyGeneratedLevelHeadless,
} from "../src/pcg/solver.js";
import type { LevelConstraintSpec } from "../src/pcg/types.js";
import {
  registerMechanicPlugin,
  unregisterMechanicPlugin,
} from "../src/props/plugin.js";
import { FIXED_DT, emptyInput, type LevelDef } from "../src/types.js";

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

  it("Test 4: Port-Connected Vertical Clocktower Chunks (entryY -> exitY) generate valid, solvable multi-story PCG levels", () => {
    const spec: LevelConstraintSpec = {
      id: "pcg-vertical-clocktower",
      title: "PCG CLOCKTOWER · MULTI-STORY ASCENT",
      seed: 777,
      blocks: ["wheel_bridge", "vertical_clocktower_shaft", "acorn_jetpack_vault"],
    };
    const result = generateValidatedCoopLevel(spec, solveCoopLevel);
    expect(result.solverReport.solvable).toBe(true);
    expect(result.solverReport.clearanceViolations).toEqual([]);
    expect(result.solverReport.dependencyReport.valid).toBe(true);
    // Exit gate sits higher (smaller Y) than spawn due to ascending clocktower shaft
    expect(result.level.exitGate.y).toBeLessThan(result.level.spawnFoxy.y - 80);
    const designRep = validateLevelDesign(result.level);
    expect(designRep.errors, `design errors: ${designRep.errors.join("; ")}`).toEqual([]);
    expect(designRep.ok).toBe(true);
    expect(verifyGeneratedLevelHeadless(result.level).ok).toBe(true);
  });

  it("Test 5: MechanicPlugin hooks plug cleanly into validator, solver, and PCG generator from 1 self-contained module", () => {
    let validateCalled = false;
    let solverEdgesCalled = false;
    let pcgBlockCalled = false;

    registerMechanicPlugin({
      id: "test-dummy-plugin",
      pcgBlockKind: "test_flat_courtyard",
      validate: () => {
        validateCalled = true;
        return { errors: [], warnings: [] };
      },
      buildSolverEdges: () => {
        solverEdgesCalled = true;
        return [];
      },
      compilePcgBlock: (ctx) => {
        pcgBlockCalled = true;
        ctx.addGround(ctx.x0, 180, ctx.entryY);
        ctx.puzzleFlow.push({
          id: `${ctx.spec.id}-plugin-b${ctx.index + 1}`,
          name: "Plugin Courtyard",
          zoneX: [ctx.x0, ctx.x0 + 180],
          foxyExclusiveRole: "Lead across plugin deck",
          hamsyExclusiveRole: "Follow across plugin deck",
          exactSolution: "Both cross plugin deck",
          softlockGuard: "Flat ground",
        });
        return { endX: ctx.x0 + 180, exitY: ctx.entryY };
      },
    });

    try {
      const res = generateValidatedCoopLevel(
        {
          id: "pcg-plugin-test",
          title: "PLUGIN TEST",
          seed: 42,
          blocks: ["test_flat_courtyard", "fox_toss_vent"],
        },
        solveCoopLevel,
      );
      expect(pcgBlockCalled).toBe(true);
      expect(solverEdgesCalled).toBe(true);
      expect(res.solverReport.solvable).toBe(true);
      expect(validateLevelDesign(res.level).ok).toBe(true);
      expect(validateCalled).toBe(true);
    } finally {
      unregisterMechanicPlugin("test-dummy-plugin");
    }
  });

  it("Test 6: Jump Buffering (0.1s) + Variable Jump Height preserve exact 60Hz held-jump solver parity", () => {
    const level = ACT1_LEVELS[0];
    const foxyEnv = computeFoxyEnvelope();

    // 1. Held jump reaches exact 60Hz maxJumpHeight
    let sHeld = createLevelStateFromDef(level, -1, 0);
    for (let i = 0; i < 20; i += 1) sHeld = stepGame(sHeld, emptyInput(), emptyInput(), FIXED_DT);
    const groundY = sHeld.foxy.y;
    let minHeldY = groundY;
    for (let i = 0; i < 45; i += 1) {
      sHeld = stepGame(sHeld, { ...emptyInput(), jump: true }, emptyInput(), FIXED_DT);
      minHeldY = Math.min(minHeldY, sHeld.foxy.y);
    }
    const heldHeight = groundY - minHeldY;
    expect(Math.abs(heldHeight - foxyEnv.maxJumpHeight)).toBeLessThan(2);

    // 2. Early-release jump produces a crisp short hop (< 65% of full jump height)
    let sShort = createLevelStateFromDef(level, -1, 0);
    for (let i = 0; i < 20; i += 1) sShort = stepGame(sShort, emptyInput(), emptyInput(), FIXED_DT);
    let minShortY = sShort.foxy.y;
    for (let i = 0; i < 45; i += 1) {
      sShort = stepGame(sShort, { ...emptyInput(), jump: i < 2 }, emptyInput(), FIXED_DT);
      minShortY = Math.min(minShortY, sShort.foxy.y);
    }
    const shortHeight = groundY - minShortY;
    expect(shortHeight).toBeLessThan(heldHeight * 0.65);

    // 3. Jump Buffer: pressing jump 4 frames before touchdown triggers jump cleanly on landing
    let sBuf = createLevelStateFromDef(level, -1, 0);
    for (let i = 0; i < 20; i += 1) sBuf = stepGame(sBuf, emptyInput(), emptyInput(), FIXED_DT);
    sBuf.foxy.y -= 10;
    sBuf.foxy.vy = 180;
    sBuf.foxy.onGround = false;
    // Tap jump while airborne 3 frames before landing, then release before touchdown
    sBuf = stepGame(sBuf, { ...emptyInput(), jump: true }, emptyInput(), FIXED_DT);
    let jumpedOnLanding = false;
    for (let i = 0; i < 10; i += 1) {
      sBuf = stepGame(sBuf, emptyInput(), emptyInput(), FIXED_DT);
      if (sBuf.foxy.vy < -200) {
        jumpedOnLanding = true;
        break;
      }
    }
    expect(jumpedOnLanding).toBe(true);
  });

  it("Test 7: Multi-story tower chaining vertical_clocktower_shaft and vertical_descent_shaft expands worldHeight cleanly with zero negative Y and passes all validators", () => {
    const specs: LevelConstraintSpec[] = [
      {
        id: "pcg-tower-switchback",
        title: "PCG TOWER · ASCENT + SWITCHBACK DESCENT",
        seed: 2026,
        blocks: [
          "vertical_clocktower_shaft",
          "vertical_clocktower_shaft",
          "vertical_clocktower_shaft",
          "vertical_descent_shaft",
          "vertical_descent_shaft",
        ],
      },
      {
        id: "pcg-tall-multi-story-descent",
        title: "PCG MULTI-STORY · 1,100-1,500PX TALL SHAFT",
        seed: 3030,
        blocks: [
          "vertical_clocktower_shaft",
          "vertical_descent_shaft",
          "vertical_descent_shaft",
          "vertical_descent_shaft",
          "vertical_descent_shaft",
          "vertical_descent_shaft",
          "vertical_descent_shaft",
        ],
      },
    ];

    for (let idx = 0; idx < specs.length; idx += 1) {
      const spec = specs[idx];
      const result = generateValidatedCoopLevel(spec, solveCoopLevel);
      const { level, solverReport } = result;

      expect(solverReport.solvable).toBe(true);
      expect(solverReport.clearanceViolations).toEqual([]);
      expect(solverReport.dependencyReport.valid).toBe(true);
      for (const check of solverReport.antiBypassChecks) {
        expect(
          check.passed,
          `${spec.id} anti-bypass "${check.name}" failed: ${check.detail}`,
        ).toBe(true);
      }

      const designReport = validateLevelDesign(level);
      expect(
        designReport.errors,
        `${spec.id} design errors: ${designReport.errors.join("; ")}`,
      ).toEqual([]);
      expect(designReport.ok).toBe(true);

      const headless = verifyGeneratedLevelHeadless(level);
      expect(
        headless.ok,
        `${spec.id} headless errors: ${headless.errors.join("; ")}`,
      ).toBe(true);

      // Verify zero negative Y coordinates anywhere in the generated LevelDef
      expect(level.spawnFoxy.y).toBeGreaterThanOrEqual(0);
      expect(level.spawnHamsy.y).toBeGreaterThanOrEqual(0);
      expect(level.exitGate.y).toBeGreaterThanOrEqual(0);
      for (const p of level.platforms) expect(p.y).toBeGreaterThanOrEqual(0);
      for (const b of level.gearBridges) expect(b.y).toBeGreaterThanOrEqual(0);
      for (const g of level.brassGates) expect(g.y).toBeGreaterThanOrEqual(0);
      for (const v of level.valves) expect(v.y).toBeGreaterThanOrEqual(0);
      for (const pl of level.plates) expect(pl.y).toBeGreaterThanOrEqual(0);
      for (const h of level.hazards) expect(h.y).toBeGreaterThanOrEqual(0);
      for (const s of level.sunseeds) expect(s.y).toBeGreaterThanOrEqual(0);
      for (const cp of level.checkpoints) expect(cp.y).toBeGreaterThanOrEqual(0);
      for (const hint of level.hints) expect(hint.y).toBeGreaterThanOrEqual(0);

      // Verify world boundary walls & ceiling span the full worldHeight / worldWidth
      expect(
        level.platforms.some(
          (p) => p.x === 0 && p.y === 0 && p.w === 20 && p.h === level.worldHeight,
        ),
      ).toBe(true);
      expect(
        level.platforms.some(
          (p) =>
            p.x === level.worldWidth - 20 &&
            p.y === 0 &&
            p.w === 20 &&
            p.h === level.worldHeight,
        ),
      ).toBe(true);
      expect(
        level.platforms.some(
          (p) => p.x === 0 && p.y === 0 && p.w === level.worldWidth && p.h === 20,
        ),
      ).toBe(true);

      if (idx === 1) {
        expect(level.worldHeight).toBeGreaterThanOrEqual(1100);
        expect(level.worldHeight).toBeLessThanOrEqual(1500);
      }
    }
  });
});
