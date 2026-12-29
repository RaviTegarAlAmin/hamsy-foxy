import { describe, expect, it } from "vitest";
import {
  FIXED_DT,
  FOXY_H,
  HAMSY_H,
  type LevelDef,
  createLevelStateFromDef,
  emptyInput,
  getMechanicPlugins,
  stepGame,
} from "@hamsy/engine";
import { applySnapshotDelta, extractSnapshotDelta } from "@hamsy/protocol";
import {
  POLARITY_GEARWORKS_PLUGIN_ID,
  type PolarityGearworksProps,
  type PolarityRuntimeState,
  ensurePolarityRuntime,
  registerPolarityGearworksPlugin,
  validatePolarityGearworks,
} from "@hamsy/content";

registerPolarityGearworksPlugin();

function makeLevel(polarity: PolarityGearworksProps, overrides: Partial<LevelDef> = {}): LevelDef {
  return {
    id: "test-polarity", title: "TEST POLARITY", worldWidth: 1280, worldHeight: 540, jetpackUnlocked: false,
    puzzleFlow: [{
      id: "blk-1", name: "Polarity Block", zoneX: [40, 1200],
      foxyExclusiveRole: "Pull magnet blocks & glide under magnet rails",
      hamsyExclusiveRole: "Pulse brass repulsor to energize + relays",
      exactSolution: "Combine - magnet collar and + repulsor relays",
      softlockGuard: "Magnet blocks clamp inside bounds; relays re-triggerable",
    }],
    spawnFoxy: { x: 100, y: 400 - FOXY_H }, spawnHamsy: { x: 160, y: 400 - HAMSY_H },
    platforms: [{ x: 0, y: 400, w: 1280, h: 140, kind: "stone" }],
    gearBridges: [], brassGates: [], valves: [], plates: [], birdRopes: [],
    hazards: [], sentries: [], sunseeds: [], fuelNuts: [], checkpoints: [],
    exitGate: { x: 1180, y: 320, w: 48, h: 80 }, hints: [], banter: [],
    pluginProps: { polarity }, ...overrides,
  };
}

const getRt = (s: ReturnType<typeof createLevelStateFromDef>): PolarityRuntimeState =>
  s.pluginState!.polarity as PolarityRuntimeState;

describe("Polarity Gearworks MechanicPlugin", () => {
  it("registers polarity_gearworks plugin", () => {
    expect(getMechanicPlugins().map((p) => p.id)).toContain(POLARITY_GEARWORKS_PLUGIN_ID);
  });

  it("Foxy ability3 pulls a magnetBlock along X and glides under a magnetRail", () => {
    const level = makeLevel(
      {
        magnetBlocks: [{ id: "mb-1", x: 260, y: 360, w: 40, h: 40, minX: 160, maxX: 260, minY: 360, maxY: 360, axis: "x", speed: 180, activatesId: "mb-1" }],
        magnetRails: [{ id: "mr-1", x: 100, y: 120, w: 300, h: 14 }],
      },
      { spawnFoxy: { x: 140, y: 400 - FOXY_H } },
    );
    let state = createLevelStateFromDef(level);
    const pullIn = { ...emptyInput(), ability3: true };
    for (let i = 0; i < 40; i += 1) {
      state = stepGame(state, pullIn, emptyInput(), FIXED_DT);
    }
    const rt = getRt(state);
    expect(rt.foxyMagnetActive).toBe(true);
    expect(rt.magnetBlocks[0].x).toBeLessThan(200);
    expect(rt.magnetBlocks[0].atTarget).toBe(true);
    expect(rt.activeTargetIds).toContain("mb-1");

    // Glide test under magnetRail
    let normal = createLevelStateFromDef(level);
    let glide = createLevelStateFromDef(level);
    normal.foxy.x = 140; normal.foxy.y = 180;
    glide.foxy.x = 140; glide.foxy.y = 180;
    for (let i = 0; i < 12; i += 1) {
      normal = stepGame(normal, { ...emptyInput(), right: true }, emptyInput(), FIXED_DT);
      glide = stepGame(glide, { ...emptyInput(), right: true, ability3: true }, emptyInput(), FIXED_DT);
    }
    expect(glide.foxy.y).toBeLessThan(normal.foxy.y);
    expect(glide.foxy.x).toBeGreaterThan(normal.foxy.x);
  });

  it("Hamsy ability3 energizes plus polarityRelay, opens linked brassGate, and grants recoil hop", () => {
    const level = makeLevel(
      { polarityRelays: [{ id: "rel-1", x: 240, y: 360, w: 26, h: 26, polarity: "plus", targetId: "rel-1", kind: "conduit_relay", holdSec: 2.0 }] },
      {
        spawnHamsy: { x: 200, y: 400 - HAMSY_H },
        brassGates: [{ id: "gate-1", x: 420, y: 320, w: 20, h: 80, controlledBy: ["rel-1"] }],
      },
    );
    let state = createLevelStateFromDef(level);
    state = stepGame(state, emptyInput(), { ...emptyInput(), ability3: true }, FIXED_DT);
    expect(state.hamsy.vy).toBeLessThan(-200);
    expect(getRt(state).relays[0].active).toBe(true);
    expect(getRt(state).activeTargetIds).toContain("rel-1");
    for (let i = 0; i < 15; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    }
    expect(state.brassGates[0].open).toBe(true);
    expect(state.brassGates[0].openProgress).toBeGreaterThan(0.7);
  });

  it("conveyors push standing hero and reverse when linked plate is pressed", () => {
    const level = makeLevel(
      { conveyors: [{ id: "conv-1", x: 200, y: 380, w: 220, h: 20, speed: 120, dir: 1, reversedBy: ["pl-1"] }] },
      {
        spawnFoxy: { x: 260, y: 380 - FOXY_H },
        plates: [{ id: "pl-1", x: 500, y: 392, w: 40, h: 8 }],
      },
    );
    let state = createLevelStateFromDef(level);
    const x0 = state.foxy.x;
    for (let i = 0; i < 12; i += 1) state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    expect(state.foxy.x).toBeGreaterThan(x0 + 10);
    expect(getRt(state).conveyorDirs["conv-1"]).toBe(1);

    // Hamsy steps onto pl-1 -> conveyor reverses
    state.hamsy.x = 510;
    state.hamsy.y = 392 - HAMSY_H;
    const xMid = state.foxy.x;
    for (let i = 0; i < 12; i += 1) state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    expect(getRt(state).conveyorDirs["conv-1"]).toBe(-1);
    expect(state.foxy.x).toBeLessThan(xMid - 10);
  });

  it("cogPlatforms orbit smoothly and carry standing hero", () => {
    const level = makeLevel(
      { cogPlatforms: [{ id: "cog-1", cx: 300, cy: 300, orbitR: 60, w: 64, h: 16, speedRad: 1.8, phaseRad: 0, count: 1 }] },
      { spawnFoxy: { x: 344, y: 292 - FOXY_H } },
    );
    let state = createLevelStateFromDef(level);
    const startCogX = ensurePolarityRuntime(state)!.cogPositions[0].x;
    const startFoxyY = state.foxy.y;
    for (let i = 0; i < 18; i += 1) state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    const endCog = getRt(state).cogPositions[0];
    expect(endCog.x).not.toBeCloseTo(startCogX, 1);
    expect(state.foxy.y).not.toBeCloseTo(startFoxyY, 1);
    expect(Math.abs(state.foxy.y + state.foxy.h - endCog.y)).toBeLessThanOrEqual(4);
  });

  it("steamPistons lift hero upward during active window", () => {
    const level = makeLevel(
      { steamPistons: [{ id: "sp-1", x: 240, y: 384, w: 40, h: 16, jetHeight: 160, activeSec: 1.2, restSec: 0.2, phaseSec: 0.3, mode: "lift", boostVy: -480 }] },
      { spawnHamsy: { x: 250, y: 384 - HAMSY_H } },
    );
    let state = createLevelStateFromDef(level);
    const y0 = state.hamsy.y;
    for (let i = 0; i < 10; i += 1) state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    expect(getRt(state).pistonStates[0].phase).toBe("active");
    expect(state.hamsy.vy).toBeLessThan(-250);
    expect(state.hamsy.y).toBeLessThan(y0 - 30);
  });

  it("supports Polarity Push-Pull (Hamsy + repels magnetBlock) and latching polarityRelays", () => {
    const level = makeLevel(
      {
        magnetBlocks: [
          { id: "mb-push", x: 240, y: 360, w: 40, h: 40, minX: 240, maxX: 340, minY: 360, maxY: 360, axis: "x", speed: 180, activatesId: "mb-push" },
        ],
        polarityRelays: [
          { id: "rel-latch", x: 190, y: 360, w: 28, h: 28, polarity: "plus", targetId: "rel-latch", latch: true, kind: "pinwheel" },
        ],
      },
      {
        spawnHamsy: { x: 180, y: 400 - HAMSY_H },
        brassGates: [
          { id: "gate-dual", x: 460, y: 320, w: 20, h: 80, controlledBy: ["mb-push", "rel-latch"], requireAll: true },
        ],
      },
    );
    let state = createLevelStateFromDef(level);
    const startX = getRt(state).magnetBlocks[0].x;
    for (let i = 0; i < 60; i += 1) {
      const pulse = i % 30 === 0 ? { ...emptyInput(), ability3: true } : emptyInput();
      state = stepGame(state, emptyInput(), pulse, FIXED_DT);
    }
    const rt = getRt(state);
    expect(rt.magnetBlocks[0].x).toBeGreaterThan(startX + 20);
    expect(rt.relays[0].active).toBe(true);
    // Latching relay stays active well past 2.5s holdSec
    for (let i = 0; i < 200; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    }
    expect(getRt(state).relays[0].active).toBe(true);
  });

  it("validates invalid specs and preserves 100% JSON-serializable SnapshotDelta state", () => {
    const badLevel = makeLevel({
      conveyors: [{ id: "c-bad", x: 100, y: 380, w: 20, h: 12, speed: 80, dir: 1 }],
      steamPistons: [{ id: "p-bad", x: 200, y: 380, w: 32, h: 16, jetHeight: 120, activeSec: 1, restSec: 0.8, phaseSec: 0, mode: "hazard" }],
      magnetBlocks: [{ id: "m-bad", x: 300, y: 360, w: 36, h: 36, minX: 400, maxX: 200, minY: 360, maxY: 360, axis: "x" }],
    });
    const res = validatePolarityGearworks(badLevel);
    expect(res.errors.length).toBeGreaterThanOrEqual(3);

    const goodLevel = makeLevel({ conveyors: [{ id: "c-ok", x: 100, y: 380, w: 80, h: 16, speed: 90, dir: 1 }] });
    let state = createLevelStateFromDef(goodLevel);
    state = stepGame(state, { ...emptyInput(), ability3: true }, { ...emptyInput(), ability3: true }, FIXED_DT);
    const delta = JSON.parse(JSON.stringify(extractSnapshotDelta(state)));
    const synced = applySnapshotDelta(createLevelStateFromDef(goodLevel), delta);
    expect(synced.pluginState?.polarity).toEqual(state.pluginState?.polarity);
  });
});
