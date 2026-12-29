import "@hamsy/content";
import { describe, expect, it } from "vitest";
import {
  FIXED_DT,
  FOXY_H,
  HAMSY_H,
  HAMSY_W,
  type GameState,
  type LevelDef,
  createLevelStateFromDef,
  emptyInput,
  getActiveSolids,
  moveAndCollide,
  rectsOverlap,
  stepGame,
} from "@hamsy/engine";

function makeLevel(overrides: Partial<LevelDef> = {}): LevelDef {
  return {
    id: "test-hamsy-collision",
    title: "TEST HAMSY COLLISION",
    worldWidth: 800,
    worldHeight: 540,
    jetpackUnlocked: false,
    puzzleFlow: [
      {
        id: "block-1",
        name: "Collision Test Block",
        zoneX: [0, 800],
        foxyExclusiveRole: "Carry",
        hamsyExclusiveRole: "Roll",
        exactSolution: "None",
        softlockGuard: "None",
      },
    ],
    spawnFoxy: { x: 60, y: 400 - FOXY_H },
    spawnHamsy: { x: 200, y: 400 - HAMSY_H },
    platforms: [{ x: 0, y: 400, w: 800, h: 140, kind: "stone" }],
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
    exitGate: { x: 760, y: 320, w: 40, h: 80 },
    hints: [],
    banter: [],
    ...overrides,
  };
}

function solidOverlaps(
  state: GameState,
  rect: { x: number; y: number; w: number; h: number },
): boolean {
  return getActiveSolids(state, "hamsy").some((s) => rectsOverlap(rect, s));
}

describe("T010 — Hamsy roll/unroll, head-carry, and substepped AABB collision", () => {
  it("never clips walls or closed gates under 1-frame roll-toggle spam", () => {
    // Wall/gate on the right and a wall on the left.
    for (const side of ["right", "left"] as const) {
      const blocker =
        side === "right"
          ? [{ x: 300, y: 300, w: 18, h: 100, kind: "stone" as const }]
          : [{ x: 200, y: 300, w: 18, h: 100, kind: "stone" as const }];
      const level = makeLevel({
        spawnHamsy: { x: side === "right" ? 292 : 224, y: 400 - HAMSY_H },
        platforms: [{ x: 0, y: 400, w: 800, h: 140, kind: "stone" }, ...blocker],
      });
      let state = createLevelStateFromDef(level);
      const toward = side === "right" ? { right: true } : { left: true };
      for (let frame = 0; frame < 180; frame += 1) {
        const hamsyIn = {
          ...emptyInput(),
          ...toward,
          ability1: frame % 2 === 0,
        };
        state = stepGame(state, emptyInput(), hamsyIn, FIXED_DT);
        expect(solidOverlaps(state, state.hamsy)).toBe(false);
      }
    }

    // Closed 18px brass gate on the right: roll into it then spray roll toggles.
    const gateLevel = makeLevel({
      spawnHamsy: { x: 240, y: 400 - HAMSY_H },
      brassGates: [
        {
          id: "gate-1",
          x: 300,
          y: 300,
          w: 18,
          h: 100,
          controlledBy: ["valve-1"],
        },
      ],
    });
    let state = createLevelStateFromDef(gateLevel);
    for (let frame = 0; frame < 180; frame += 1) {
      const hamsyIn = {
        ...emptyInput(),
        right: true,
        ability1: frame % 2 === 0,
      };
      state = stepGame(state, emptyInput(), hamsyIn, FIXED_DT);
      expect(solidOverlaps(state, state.hamsy)).toBe(false);
    }
    // It must actually have reached and be stopped flush against the gate.
    expect(state.hamsy.x + state.hamsy.w).toBeLessThanOrEqual(300);
    expect(state.hamsy.x).toBeGreaterThan(260);
  });

  it("resolves Hamsy head-carry through solid collision when Foxy walks under a ledge", () => {
    const level = makeLevel({
      spawnFoxy: { x: 240, y: 400 - FOXY_H },
      spawnHamsy: { x: 244, y: 400 - FOXY_H - HAMSY_H },
      platforms: [
        { x: 0, y: 400, w: 800, h: 140, kind: "stone" },
        // Low overhang that only Hamsy's carried body intersects (Foxy walks under it).
        { x: 300, y: 310, w: 90, h: 30, kind: "stone" },
      ],
    });
    let state = createLevelStateFromDef(level);
    let sawCarry = false;
    const foxyIn = { ...emptyInput(), right: true };

    for (let frame = 0; frame < 60; frame += 1) {
      state = stepGame(state, foxyIn, emptyInput(), FIXED_DT);
      expect(solidOverlaps(state, state.hamsy)).toBe(false);
      expect(solidOverlaps(state, state.foxy)).toBe(false);
      if (state.hamsy.onFoxyHead) sawCarry = true;
    }

    expect(sawCarry).toBe(true);
    expect(state.foxy.x + state.foxy.w).toBeGreaterThan(320);
    expect(state.hamsy.x + state.hamsy.w).toBeLessThanOrEqual(300);
  });

  it("substeps fast movement and rejects cross-barrier snapping through an 18px gate", () => {
    const gate = { x: 300, y: 300, w: 18, h: 100 };
    // 40px step would jump from flush-left (278..300) to flush-right (318..340).
    const body = { x: 278, y: 350, w: HAMSY_W, h: HAMSY_H, vx: 2400, vy: 0, onGround: false };
    moveAndCollide(body, [gate], FIXED_DT);
    expect(rectsOverlap(body, gate)).toBe(false);
    expect(body.x).toBe(278);
    expect(body.vx).toBe(0);

    // Very fast fall cannot tunnel a thin 4px platform.
    const thinFloor = { x: 200, y: 300, w: 100, h: 4 };
    const faller = { x: 220, y: 250, w: HAMSY_W, h: HAMSY_H, vx: 0, vy: 6000, onGround: false };
    moveAndCollide(faller, [thinFloor], FIXED_DT);
    expect(rectsOverlap(faller, thinFloor)).toBe(false);
    expect(faller.y + faller.h).toBe(300);
    expect(faller.onGround).toBe(true);
    expect(faller.vy).toBe(0);
  });
});
