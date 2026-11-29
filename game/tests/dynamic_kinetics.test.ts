import { describe, expect, it } from "vitest";
import { createLevelStateFromDef, stepGame } from "../src/engine.js";
import { validateLevelDesign } from "../src/level_validator.js";
import { applySnapshotDelta, extractSnapshotDelta } from "../src/net.js";
import {
  computeFoxyEnvelope,
  computeHamsyEnvelope,
} from "../src/pcg/kinematics.js";
import { discretizeLevelSurfaces, solveCoopLevel } from "../src/pcg/solver.js";
import {
  DYNAMIC_KINETICS_PLUGIN,
  DYNAMIC_KINETICS_PLUGIN_ID,
  type KineticsPluginProps,
  type KineticsRuntimeState,
} from "../src/props/dynamic_kinetics.plugin.js";
import { getMechanicPlugins } from "../src/props/plugin.js";
import {
  FIXED_DT,
  FOXY_H,
  HAMSY_H,
  type LevelDef,
  emptyInput,
} from "../src/types.js";

function makeBaseLevel(
  kinetics: KineticsPluginProps,
  overrides: Partial<LevelDef> = {},
): LevelDef {
  return {
    id: "test-dynamic-kinetics",
    title: "TEST DYNAMIC KINETICS",
    worldWidth: 1280,
    worldHeight: 540,
    jetpackUnlocked: false,
    puzzleFlow: [
      {
        id: "block-1",
        name: "Kinetics Test Block",
        zoneX: [60, 1180],
        foxyExclusiveRole: "Shadow-Dash logs and drop through heavy trapdoors",
        hamsyExclusiveRole: "Shelter in trenches and cross lightweight grates",
        exactSolution: "Split lanes and reunite across falling stepping stones",
        softlockGuard: "Falling blocks respawn automatically",
      },
    ],
    spawnFoxy: { x: 80, y: 400 - FOXY_H },
    spawnHamsy: { x: 120, y: 400 - HAMSY_H },
    platforms: [{ x: 0, y: 400, w: 1280, h: 140, kind: "stone" }],
    gearBridges: [],
    brassGates: [],
    valves: [],
    plates: [],
    birdRopes: [],
    hazards: [],
    sentries: [],
    sunseeds: [],
    fuelNuts: [],
    checkpoints: [],
    exitGate: { x: 1160, y: 320, w: 48, h: 80 },
    hints: [],
    banter: [],
    pluginProps: { kinetics },
    ...overrides,
  };
}

function getKineticsState(
  state: ReturnType<typeof createLevelStateFromDef>,
): KineticsRuntimeState {
  return state.pluginState!.kinetics as KineticsRuntimeState;
}

describe("Dynamic Kinetics MechanicPlugin", () => {
  it("auto-registers dynamic_kinetics plugin in runtime and registry", () => {
    const ids = getMechanicPlugins().map((p) => p.id);
    expect(ids).toContain(DYNAMIC_KINETICS_PLUGIN_ID);
  });

  it("Test 1: Rolling Log hits standing Foxy, spares dashing Foxy, and passes overhead of Hamsy in a 26px trench", () => {
    const deckY = 400;
    const trenchFloorY = deckY + 26;
    const kinetics: KineticsPluginProps = {
      rollingLogs: [
        {
          id: "log-1",
          spawnX: 520,
          despawnX: 140,
          deckY,
          vx: -240,
          diameter: 36,
          intervalSec: 2.0,
          phaseSec: 2.0,
          shelters: [{ x: 280, w: 80, floorY: trenchFloorY }],
        },
      ],
    };

    const level = makeBaseLevel(kinetics, {
      spawnFoxy: { x: 420, y: deckY - FOXY_H },
      spawnHamsy: { x: 310, y: trenchFloorY - HAMSY_H },
      platforms: [
        { x: 0, y: deckY, w: 280, h: 140, kind: "stone" },
        { x: 280, y: trenchFloorY, w: 80, h: 114, kind: "stone" },
        { x: 360, y: deckY, w: 920, h: 140, kind: "stone" },
      ],
    });

    // Subcase A: Standing Foxy gets hit by the rolling log
    let state = createLevelStateFromDef(level);
    for (let i = 0; i < 60; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
      if (state.foxy.hearts < 3) break;
    }
    expect(state.foxy.hearts).toBe(2);
    // Original LevelDef must remain unmutated
    expect(
      (level.pluginProps!.kinetics as Partial<KineticsRuntimeState>).activeLogs,
    ).toBeUndefined();

    // Subcase B: Foxy with dashTimer > 0 passes harmlessly through the rolling log,
    // and Hamsy rolling inside the 26px trench takes 0 damage as the log rolls overhead
    state = createLevelStateFromDef(level);
    let sawLogPassTrench = false;
    const hamsyRollIn = { ...emptyInput(), ability1: true };

    for (let i = 0; i < 110; i += 1) {
      const foxyIn = emptyInput();
      const rt = getKineticsState(state);
      const nearestLog = rt.activeLogs?.[0];
      if (
        nearestLog &&
        nearestLog.x <= state.foxy.x + state.foxy.w + 18 &&
        nearestLog.x + nearestLog.diameter >= state.foxy.x - 12 &&
        state.foxy.dashCooldown <= 0
      ) {
        foxyIn.ability1 = true;
      }
      state = stepGame(state, foxyIn, hamsyRollIn, FIXED_DT);
      if (
        getKineticsState(state).activeLogs.some(
          (l) => l.x + l.diameter / 2 < 290,
        )
      ) {
        sawLogPassTrench = true;
      }
    }

    expect(sawLogPassTrench).toBe(true);
    expect(state.foxy.hearts).toBe(3);
    expect(state.hamsy.hearts).toBe(3);
    expect(state.hamsy.y).toBeGreaterThanOrEqual(deckY);
  });

  it("Test 2: Falling Block cycles idle -> shaking (solid) -> falling (non-solid) -> respawning -> idle", () => {
    const level = makeBaseLevel(
      {
        fallingBlocks: [
          {
            id: "fb-1",
            x: 240,
            y: 320,
            w: 72,
            h: 20,
            shakeSec: 0.25,
            fallSec: 0.2,
            respawnSec: 0.3,
          },
        ],
      },
      {
        spawnFoxy: { x: 256, y: 320 - FOXY_H },
        spawnHamsy: { x: 80, y: 400 - HAMSY_H },
      },
    );

    let state = createLevelStateFromDef(level);
    expect(
      DYNAMIC_KINETICS_PLUGIN.getSolids!(state, "foxy"),
    ).toHaveLength(1);
    expect(getKineticsState(state).fallingStates[0].phase).toBe("idle");

    // Step 2 frames: Foxy grounds on block -> transitions to "shaking" while remaining solid
    for (let i = 0; i < 2; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    }
    expect(getKineticsState(state).fallingStates[0].phase).toBe("shaking");
    expect(DYNAMIC_KINETICS_PLUGIN.getSolids!(state, "foxy")).toHaveLength(1);
    expect(state.foxy.onGround).toBe(true);
    expect(state.foxy.y + state.foxy.h).toBe(320);

    // Step through shaking (~0.25s = 15 frames) -> enters "falling", becomes non-solid
    for (let i = 0; i < 18; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    }
    expect(getKineticsState(state).fallingStates[0].phase).toBe("falling");
    expect(getKineticsState(state).fallingStates[0].offsetY).toBeGreaterThan(0);
    expect(DYNAMIC_KINETICS_PLUGIN.getSolids!(state, "foxy")).toHaveLength(0);

    // Step through falling (~0.2s) -> enters "respawning", Foxy drops to lower deck
    for (let i = 0; i < 14; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    }
    expect(getKineticsState(state).fallingStates[0].phase).toBe("respawning");
    expect(state.foxy.y).toBeGreaterThan(320 - FOXY_H);

    // Step through respawning (~0.3s) -> resets cleanly to "idle" and becomes solid again
    for (let i = 0; i < 22; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    }
    expect(getKineticsState(state).fallingStates[0].phase).toBe("idle");
    expect(getKineticsState(state).fallingStates[0].offsetY).toBe(0);
    expect(DYNAMIC_KINETICS_PLUGIN.getSolids!(state, "foxy")).toHaveLength(1);
  });

  it("Test 3: heavy_drop Trap Platform supports lightweight Hamsy while dropping heavy Foxy", () => {
    const level = makeBaseLevel(
      {
        trapPlatforms: [
          {
            id: "trap-heavy-1",
            kind: "heavy_drop",
            x: 240,
            y: 300,
            w: 100,
            h: 16,
            openDelaySec: 0.18,
            resetSec: 1.0,
          },
        ],
      },
      {
        spawnFoxy: { x: 80, y: 400 - FOXY_H },
        spawnHamsy: { x: 245, y: 300 - HAMSY_H },
        platforms: [
          { x: 0, y: 400, w: 1280, h: 140, kind: "stone" },
          { x: 140, y: 300, w: 100, h: 20, kind: "timber" },
          { x: 340, y: 300, w: 140, h: 20, kind: "timber" },
        ],
      },
    );

    let state = createLevelStateFromDef(level);

    // Hamsy walks right across heavy_drop without triggering it
    const walkRight = { ...emptyInput(), right: true };
    for (let i = 0; i < 36; i += 1) {
      state = stepGame(state, emptyInput(), walkRight, FIXED_DT);
    }
    expect(getKineticsState(state).trapStates[0].phase).toBe("closed");
    expect(state.hamsy.x).toBeGreaterThan(335);
    expect(state.hamsy.y + state.hamsy.h).toBe(300);

    // Move Foxy onto heavy_drop -> triggers clanking -> open (0.18s)
    state.foxy.x = 270;
    state.foxy.y = 300 - FOXY_H;
    state.foxy.vy = 0;
    state.foxy.onGround = true;

    state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    expect(getKineticsState(state).trapStates[0].phase).toBe("clanking");
    expect(DYNAMIC_KINETICS_PLUGIN.getSolids!(state, "foxy")).toHaveLength(1);
    expect(DYNAMIC_KINETICS_PLUGIN.getSolids!(state, "hamsy")).toHaveLength(1);

    // Step past 0.18s -> opens for Foxy, but Hamsy's solids remain intact
    for (let i = 0; i < 14; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    }
    expect(getKineticsState(state).trapStates[0].phase).toBe("open");
    expect(DYNAMIC_KINETICS_PLUGIN.getSolids!(state, "foxy")).toHaveLength(0);
    expect(DYNAMIC_KINETICS_PLUGIN.getSolids!(state, "hamsy")).toHaveLength(1);

    // Foxy falls down to lower stone deck at y=400
    for (let i = 0; i < 30; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    }
    expect(state.foxy.y + state.foxy.h).toBe(400);
  });

  it("Test 4: Vertical hazard bird decoy pause, bobbing bird-anchor lock on grab, and SnapshotDelta sync", () => {
    const level = makeBaseLevel(
      {
        verticalBirds: [
          {
            id: "vb-haz",
            kind: "hazard",
            x: 360,
            baseY: 320,
            amp: 48,
            freq: 3.0,
          },
          {
            id: "vb-bob",
            kind: "anchor_bob",
            x: 620,
            baseY: 200,
            amp: 36,
            freq: 2.4,
            ropeId: "rope-bob",
          },
        ],
      },
      {
        spawnFoxy: { x: 80, y: 400 - FOXY_H },
        spawnHamsy: { x: 120, y: 400 - HAMSY_H },
        birdRopes: [{ id: "rope-bob", x: 620, y: 200, ropeLength: 90 }],
      },
    );

    let state = createLevelStateFromDef(level);
    const ySamples: number[] = [];
    const ropeSamples: number[] = [];
    for (let i = 0; i < 15; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
      ySamples.push(getKineticsState(state).birdStates[0].y);
      ropeSamples.push(state.birdRopes[0].y);
    }
    expect(Math.max(...ySamples) - Math.min(...ySamples)).toBeGreaterThan(2);
    expect(Math.max(...ropeSamples) - Math.min(...ropeSamples)).toBeGreaterThan(2);

    // While Foxy is holding the BirdRope, anchor_bob locks cleanly
    state.foxy.swingRopeId = "rope-bob";
    const lockedRopeY = state.birdRopes[0].y;
    for (let i = 0; i < 12; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
      expect(state.birdRopes[0].y).toBe(lockedRopeY);
    }
    state.foxy.swingRopeId = null;

    // Place decoy within 240px of hazard bird -> pauses for 2.5s and becomes non-harmful
    const pausedBirdY = getKineticsState(state).birdStates[0].y;
    state.decoy = { x: 340, y: 382, timer: FIXED_DT * 2 }; // active on this step, expires next step
    state.foxy.x = 345;
    state.foxy.y = pausedBirdY - 12;

    state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    const hazRt = getKineticsState(state).birdStates[0];
    expect(hazRt.distractedTimer).toBeGreaterThan(2.4);
    expect(hazRt.y).toBe(pausedBirdY);
    expect(state.foxy.hearts).toBe(3);

    // Remains paused for ~2.4s even after decoy vanishes
    for (let i = 0; i < 60; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    }
    expect(getKineticsState(state).birdStates[0].y).toBe(pausedBirdY);
    expect(getKineticsState(state).birdStates[0].distractedTimer).toBeGreaterThan(1.2);

    // Advance past remaining ~1.5s -> resumes oscillating
    for (let i = 0; i < 100; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    }
    expect(getKineticsState(state).birdStates[0].distractedTimer).toBe(0);
    expect(getKineticsState(state).birdStates[0].y).not.toBe(pausedBirdY);

    // SnapshotDelta JSON round-trip preserves pluginState.kinetics
    const delta = JSON.parse(JSON.stringify(extractSnapshotDelta(state)));
    const guestState = applySnapshotDelta(createLevelStateFromDef(level), delta);
    expect(guestState.pluginState?.kinetics).toEqual(state.pluginState?.kinetics);
  });

  it("Test 5: buildSolverEdges + solveCoopLevel solves heavy_drop split-lane + fallingBlocks stepping stones", () => {
    const level: LevelDef = {
      id: "test-kinetics-solver",
      title: "TEST KINETICS SOLVER",
      worldWidth: 1280,
      worldHeight: 540,
      jetpackUnlocked: false,
      puzzleFlow: [
        {
          id: "split-trapdoor",
          name: "Heavy-Drop Split + Falling Stepping Stones",
          zoneX: [40, 1200],
          foxyExclusiveRole:
            "Drop through heavy_drop trapdoor onto lower deck and jump fallingBlocks",
          hamsyExclusiveRole:
            "Cross heavy_drop grate and tunnel_roof to pull v-exit lever",
          exactSolution:
            "Hamsy crosses heavy_drop -> tunnel -> v-exit; Foxy drops via heavy_drop; both cross fallingBlocks to exitGate",
          softlockGuard:
            "Falling blocks respawn after 1.8s; Foxy cannot enter tunnel_roof",
        },
      ],
      spawnFoxy: { x: 60, y: 300 - FOXY_H },
      spawnHamsy: { x: 120, y: 300 - HAMSY_H },
      platforms: [
        // Outer bounds
        { x: 0, y: 0, w: 20, h: 540, kind: "stone" },
        { x: 1260, y: 0, w: 20, h: 540, kind: "stone" },
        { x: 0, y: 0, w: 1280, h: 20, kind: "stone" },
        // Upper approach deck (both spawn here)
        { x: 20, y: 300, w: 260, h: 20, kind: "timber" },
        // Upper right Hamsy-only tunnel lane after heavy_drop [280..376]
        { x: 376, y: 300, w: 260, h: 20, kind: "timber" },
        { x: 376, y: 112, w: 200, h: 160, kind: "tunnel_roof" },
        // Lower deck beneath heavy_drop trapdoor for Foxy & reunited Hamsy
        { x: 220, y: 440, w: 450, h: 100, kind: "stone" },
        // Exit deck across chasm [670..920] bridged by fallingBlocks
        { x: 920, y: 440, w: 340, h: 100, kind: "stone" },
      ],
      gearBridges: [],
      brassGates: [
        {
          id: "gate-exit",
          x: 1040,
          y: 360,
          w: 20,
          h: 80,
          controlledBy: ["v-exit"],
        },
      ],
      valves: [{ id: "v-exit", x: 605, y: 300, kind: "lever", label: "EXIT" }],
      plates: [],
      birdRopes: [],
      hazards: [],
      sentries: [],
      sunseeds: [],
      fuelNuts: [],
      checkpoints: [],
      exitGate: { x: 1140, y: 360, w: 48, h: 80 },
      hints: [],
      banter: [],
      pluginProps: {
        kinetics: {
          trapPlatforms: [
            {
              id: "trap-split",
              kind: "heavy_drop",
              x: 280,
              y: 300,
              w: 96,
              h: 16,
              openDelaySec: 0.18,
              resetSec: 2.2,
            },
          ],
          fallingBlocks: [
            { id: "fb-step-1", x: 715, y: 440, w: 64, h: 20 },
            { id: "fb-step-2", x: 815, y: 440, w: 64, h: 20 },
          ],
        } satisfies KineticsPluginProps,
      },
    };

    const validation = validateLevelDesign(level);
    expect(validation.errors).toEqual([]);
    expect(validation.ok).toBe(true);

    const surfaces = discretizeLevelSurfaces(level);
    const pluginEdges = DYNAMIC_KINETICS_PLUGIN.buildSolverEdges!(
      level,
      surfaces,
      computeFoxyEnvelope(),
      computeHamsyEnvelope(),
    );
    const upperLeft = surfaces.find((s) => s.x === 20 && s.topY === 300)!;
    const upperTunnel = surfaces.find((s) => s.x === 376 && s.topY === 300)!;
    const lowerDeck = surfaces.find((s) => s.x === 220 && s.topY === 440)!;
    const exitDeck = surfaces.find((s) => s.x === 920 && s.topY === 440)!;

    // Hamsy crosses heavy_drop into upper tunnel; Foxy cannot, and instead gets a trapdoor fall edge
    expect(
      pluginEdges.some(
        (e) =>
          e.role === "hamsy" &&
          e.fromId === upperLeft.id &&
          e.toId === upperTunnel.id,
      ),
    ).toBe(true);
    expect(
      pluginEdges.some(
        (e) => e.role === "foxy" && e.toId === upperTunnel.id,
      ),
    ).toBe(false);
    expect(
      pluginEdges.some(
        (e) =>
          e.role === "foxy" &&
          e.kind === "fall" &&
          e.fromId === upperLeft.id &&
          e.toId === lowerDeck.id,
      ),
    ).toBe(true);
    // Both Foxy and Hamsy bridge the fallingBlocks chasm to exitDeck
    expect(
      pluginEdges.some(
        (e) =>
          e.role === "foxy" &&
          e.fromId === lowerDeck.id &&
          e.toId === exitDeck.id,
      ),
    ).toBe(true);
    expect(
      pluginEdges.some(
        (e) =>
          e.role === "hamsy" &&
          e.fromId === lowerDeck.id &&
          e.toId === exitDeck.id,
      ),
    ).toBe(true);

    const report = solveCoopLevel(level);
    expect(report.errors).toEqual([]);
    expect(report.solvable).toBe(true);
    expect(report.antiBypassChecks.every((c) => c.passed)).toBe(true);

    // Foxy takes the heavy_drop fall to the lower deck; Hamsy takes the upper lane and pulls v-exit
    expect(
      report.path.some((s) => s.role === "foxy" && s.action === "fall"),
    ).toBe(true);
    expect(
      report.path.some(
        (s) =>
          s.role === "hamsy" &&
          s.action === "activate_valve" &&
          s.detail === "v-exit",
      ),
    ).toBe(true);

    // Validate catches bad kinetics specs
    const badLevel = makeBaseLevel({
      rollingLogs: [
        {
          id: "bad-log",
          spawnX: 500,
          despawnX: 100,
          deckY: 400,
          vx: -180,
          intervalSec: 0,
        },
      ],
      verticalBirds: [
        {
          id: "bad-bob",
          kind: "anchor_bob",
          x: 400,
          baseY: 200,
          amp: 30,
          ropeId: "non-existent",
        },
      ],
      fallingBlocks: [{ id: "bad-fb", x: 300, y: 300, w: 0, h: 16 }],
      trapPlatforms: [
        { id: "bad-trap", kind: "heavy_drop", x: 400, y: 300, w: 40, h: -5 },
      ],
    });
    const badValidation = validateLevelDesign(badLevel);
    expect(badValidation.ok).toBe(false);
    expect(badValidation.errors.length).toBeGreaterThanOrEqual(4);
  });
});
