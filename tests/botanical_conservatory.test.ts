import { describe, expect, it } from "vitest";
import {
  FIXED_DT,
  FOXY_H,
  HAMSY_H,
  createLevelStateFromDef,
  emptyInput,
  getMechanicPlugins,
  stepGame,
  validateLevelDesign,
  type GameState,
  type LevelDef,
  type PlayerInput,
} from "@hamsy/engine";
import { applySnapshotDelta, extractSnapshotDelta } from "@hamsy/protocol";
import {
  BOTANICAL_CONSERVATORY_PLUGIN_ID,
  ensureBotanicalRuntime,
  registerBotanicalConservatoryPlugin,
  validateBotanicalConservatory,
  type BotanicalConservatoryProps,
  type BotanicalRuntimeState,
} from "@hamsy/content";
import { playtestLevelClosedLoop, solveCoopLevel } from "@hamsy/verifier";

registerBotanicalConservatoryPlugin();

function makeLevel(
  botanical: BotanicalConservatoryProps,
  overrides: Partial<LevelDef> = {},
): LevelDef {
  return {
    id: "test-botanical",
    title: "TEST BOTANICAL",
    worldWidth: 1280,
    worldHeight: 720,
    jetpackUnlocked: false,
    puzzleFlow: [
      {
        id: "blk-1",
        name: "Botanical Optics & Sap",
        zoneX: [40, 1200],
        foxyExclusiveRole: "Rotate sun prisms to light solar blooms",
        hamsyExclusiveRole: "Activate sap nozzles to pressurize sap pads",
        exactSolution: "Foxy rotates prism -> Hamsy activates nozzle -> bounce to exit",
        softlockGuard: "Prisms cycle and nozzle latches; sap pads re-trigger",
      },
    ],
    spawnFoxy: { x: 100, y: 400 - FOXY_H },
    spawnHamsy: { x: 160, y: 400 - HAMSY_H },
    platforms: [{ x: 0, y: 400, w: 1280, h: 120, kind: "stone" }],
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
    exitGate: { x: 1180, y: 320, w: 48, h: 80 },
    hints: [],
    banter: [],
    pluginProps: { botanical },
    ...overrides,
  };
}

const getRt = (state: GameState): BotanicalRuntimeState => {
  const rt = ensureBotanicalRuntime(state);
  if (!rt) throw new Error("missing botanical runtime");
  return rt;
};

function step(
  state: GameState,
  foxy: Partial<PlayerInput> = {},
  hamsy: Partial<PlayerInput> = {},
): GameState {
  return stepGame(
    state,
    { ...emptyInput(), ...foxy },
    { ...emptyInput(), ...hamsy },
    FIXED_DT,
  );
}

describe("Botanical Conservatory MechanicPlugin", () => {
  it("registers the botanical_conservatory plugin", () => {
    expect(getMechanicPlugins().map((p) => p.id)).toContain(
      BOTANICAL_CONSERVATORY_PLUGIN_ID,
    );
  });

  it("propagates sun beams, rotates a prism with Foxy ability2, and lights a solar bloom", () => {
    const level = makeLevel(
      {
        sunEmitters: [{ id: "sun-1", x: 100, y: 316, dir: "right" }],
        sunPrisms: [
          {
            id: "prism-1",
            x: 220,
            y: 300,
            w: 32,
            h: 32,
            dir: "down",
            allowedDirs: ["down", "right"],
          },
        ],
        solarBlooms: [
          {
            id: "bloom-1",
            x: 320,
            y: 300,
            w: 32,
            h: 32,
            targetId: "sun-sig",
            latch: false,
          },
        ],
      },
      {
        spawnFoxy: { x: 210, y: 400 - FOXY_H },
        spawnHamsy: { x: 640, y: 400 - HAMSY_H },
      },
    );
    let state = createLevelStateFromDef(level);

    // Initial prism points down, away from the bloom.
    state = step(state);
    let rt = getRt(state);
    expect(rt.prismDirs["prism-1"]).toBe("down");
    expect(rt.signals["sun-sig"]).toBeUndefined();
    expect(rt.beams.length).toBeGreaterThanOrEqual(2);
    expect(rt.beams.some((b) => b.x1 === 100 && b.y1 === 316 && b.x2 === 236 && b.y2 === 316)).toBe(true);

    // Foxy ability2 rotates prism down -> right; beam now illuminates bloom.
    state = step(state, { ability2: true });
    state = step(state);
    rt = getRt(state);
    expect(rt.prismDirs["prism-1"]).toBe("right");
    expect(rt.blooms[0].lit).toBe(true);
    expect(rt.signals["sun-sig"]).toBe(true);

    // Edge-triggered: holding ability2 does not immediately rotate again.
    state = step(state, { ability2: true });
    expect(getRt(state).prismDirs["prism-1"]).toBe("right");
    state = step(state, { ability2: false });
    for (let i = 0; i < 12; i += 1) state = step(state);
    state = step(state, { ability2: true });
    expect(getRt(state).prismDirs["prism-1"]).toBe("down");
    expect(getRt(state).signals["sun-sig"]).not.toBe(true);
  });

  it("occludes a sun beam behind a solid platform wall and closed brass gate", () => {
    const base = {
      sunEmitters: [{ id: "sun-1", x: 100, y: 316, dir: "right" as const }],
      sunPrisms: [
        {
          id: "prism-1",
          x: 220,
          y: 300,
          w: 32,
          h: 32,
          dir: "right" as const,
        },
      ],
      solarBlooms: [
        {
          id: "bloom-1",
          x: 420,
          y: 300,
          w: 32,
          h: 32,
          targetId: "sun-sig",
        },
      ],
    };
    const level = makeLevel(base, {
      platforms: [
        { x: 0, y: 400, w: 1280, h: 120, kind: "stone" },
        { x: 360, y: 250, w: 20, h: 120, kind: "stone" },
      ],
    });
    let state = createLevelStateFromDef(level);
    state = step(state);
    let rt = getRt(state);
    expect(rt.blooms[0].lit).toBe(false);
    expect(rt.signals["sun-sig"]).toBeUndefined();
    expect(rt.beams.some((b) => b.x2 > 380)).toBe(false);

    // Replace the wall with a closed brass gate: still blocks the beam.
    const gated = makeLevel(base, {
      brassGates: [
        {
          id: "gate-1",
          x: 360,
          y: 280,
          w: 20,
          h: 120,
          controlledBy: ["never"],
        },
      ],
    });
    state = createLevelStateFromDef(gated);
    state = step(state);
    rt = getRt(state);
    expect(rt.blooms[0].lit).toBe(false);
    expect(rt.beams.some((b) => b.x2 >= 360)).toBe(true);
    expect(rt.beams.some((b) => b.x2 > 380)).toBe(false);
  });

  it("ignores Foxy at a sap nozzle, lets Hamsy pressurize it, and holds a pad inactive until powered", () => {
    const pad = {
      id: "pad-1",
      x: 700,
      y: 386,
      w: 64,
      h: 14,
      bounceVy: -500,
      controlledBy: ["sap-sig"],
    };
    const level = makeLevel(
      {
        sapNozzles: [
          {
            id: "nozzle-1",
            x: 200,
            y: 372,
            w: 28,
            h: 28,
            targetId: "sap-sig",
          },
        ],
        sapPads: [pad],
      },
      {
        spawnFoxy: { x: 203, y: 400 - FOXY_H },
        spawnHamsy: { x: 203, y: 400 - HAMSY_H },
      },
    );
    let state = createLevelStateFromDef(level);
    state.foxy.x = 700;
    state.foxy.y = 400 - FOXY_H;
    state.hamsy.x = 203;

    // Foxy presses ability2 while touching the nozzle: nozzle must stay off.
    state = step(state, { ability2: true });
    let rt = getRt(state);
    expect(rt.nozzles[0].activated).toBe(false);
    expect(rt.signals["sap-sig"]).toBeUndefined();

    // Foxy sits on the inactive pad for 20 frames without bouncing.
    const yBefore = state.foxy.y;
    for (let i = 0; i < 20; i += 1) {
      state = step(state);
    }
    expect(state.foxy.y).toBe(yBefore);
    expect(state.foxy.onGround).toBe(true);

    // Hamsy ability2 activates the nozzle and pressurizes the pad.
    state = step(state, {}, { ability2: true });
    rt = getRt(state);
    expect(rt.nozzles[0].activated).toBe(true);
    expect(rt.signals["sap-sig"]).toBe(true);
    expect(state.foxy.vy).toBe(-500);
    expect(state.foxy.onGround).toBe(false);
    state = step(state);
    expect(state.foxy.y).toBeLessThan(yBefore - 4);
  });

  it("launches deterministically from active sap pads with cooldown and JSON-serializable runtime", () => {
    const botanical: BotanicalConservatoryProps = {
      sapNozzles: [
        {
          id: "nozzle-1",
          x: 200,
          y: 372,
          w: 28,
          h: 28,
          targetId: "sap-sig",
        },
      ],
      sapPads: [
        {
          id: "pad-1",
          x: 700,
          y: 386,
          w: 64,
          h: 14,
          bounceVy: -520,
          boostVx: 60,
          controlledBy: ["sap-sig"],
        },
      ],
    };
    const level = makeLevel(botanical, {
      spawnHamsy: { x: 203, y: 400 - HAMSY_H },
    });
    const run = () => {
      let state = createLevelStateFromDef(level);
      state.foxy.x = 700;
      state.foxy.y = 400 - FOXY_H;
      state = step(state, {}, { ability2: true });
      const launch = {
        vx: state.foxy.vx,
        vy: state.foxy.vy,
        y: state.foxy.y,
      };
      const ys: number[] = [];
      for (let i = 0; i < 12; i += 1) {
        state = step(state);
        ys.push(state.foxy.y);
      }
      return { state, launch, ys };
    };
    const a = run();
    const b = run();
    expect(a.launch).toEqual(b.launch);
    expect(a.ys).toEqual(b.ys);
    expect(a.launch.vx).toBe(60);
    expect(a.launch.vy).toBe(-520);
    expect(a.ys[0]).toBeLessThan(a.launch.y);
    // Cooldown prevents re-trigger on the very next frame.
    expect(a.state.foxy.vy).toBeGreaterThan(-520);

    // Default-active pad (empty controlledBy) works without any nozzle.
    const defState = createLevelStateFromDef(
      makeLevel(
        {
          sapPads: [
            {
              id: "pad-default",
              x: 700,
              y: 386,
              w: 64,
              h: 14,
              bounceVy: -480,
            },
          ],
        },
        { spawnFoxy: { x: 700, y: 400 - FOXY_H } },
      ),
    );
    const bounced = step(defState);
    expect(bounced.foxy.vy).toBeLessThan(-400);

    // Runtime state is plain JSON and survives SnapshotDelta round-trip.
    const delta = JSON.parse(JSON.stringify(extractSnapshotDelta(a.state)));
    const synced = applySnapshotDelta(
      createLevelStateFromDef(level),
      delta,
    );
    expect(synced.pluginState?.botanical).toEqual(
      a.state.pluginState?.botanical,
    );
    expect(() => JSON.stringify(getRt(a.state))).not.toThrow();
  });

  it("validates malformed botanical specs and unknown signal references", () => {
    const badLevel = makeLevel({
      sunEmitters: [
        { id: "dup", x: 10, y: 10, dir: "right" },
        { id: "dup", x: 10, y: 10, dir: "north" as never },
      ],
      sunPrisms: [
        {
          id: "prism-bad",
          x: 10,
          y: 10,
          w: 0,
          h: 20,
          dir: "down",
          allowedDirs: ["up"],
        },
      ],
      solarBlooms: [
        { id: "bloom-bad", x: 10, y: 10, w: 20, h: 20, targetId: "" },
      ],
      sapNozzles: [
        { id: "nozzle-bad", x: 10, y: 10, w: -4, h: 10, targetId: "ok-sig" },
      ],
      sapPads: [
        {
          id: "pad-bad",
          x: 10,
          y: 10,
          w: 20,
          h: 10,
          bounceVy: 200,
          controlledBy: ["ghost-signal"],
        },
      ],
    });
    const res = validateBotanicalConservatory(badLevel);
    expect(res.errors.length).toBeGreaterThanOrEqual(6);
  });

  it("solves and closed-loop playtests a co-op level where both heroes are strictly required", { timeout: 30000 }, () => {
    const level = makeLevel(
      {
        sunEmitters: [{ id: "sun-1", x: 60, y: 486, dir: "right" }],
        sunPrisms: [
          {
            id: "prism-1",
            x: 280,
            y: 470,
            w: 32,
            h: 32,
            dir: "up",
            allowedDirs: ["up", "down"],
          },
        ],
        solarBlooms: [
          {
            id: "bloom-1",
            x: 284,
            y: 510,
            w: 24,
            h: 24,
            targetId: "sun-sig",
            latch: true,
          },
        ],
        sapNozzles: [
          {
            id: "nozzle-1",
            x: 500,
            y: 532,
            w: 28,
            h: 28,
            targetId: "sap-sig",
          },
        ],
        sapPads: [
          {
            id: "pad-1",
            x: 620,
            y: 546,
            w: 80,
            h: 14,
            bounceVy: -820,
            controlledBy: ["sap-sig"],
          },
        ],
      },
      {
        worldWidth: 1360,
        worldHeight: 720,
        spawnFoxy: { x: 100, y: 560 - FOXY_H },
        spawnHamsy: { x: 160, y: 560 - HAMSY_H },
        platforms: [
          { x: 0, y: 560, w: 860, h: 160, kind: "stone" },
          { x: 760, y: 260, w: 420, h: 30, kind: "mossy" },
        ],
        brassGates: [
          {
            id: "gate-sun",
            x: 420,
            y: 420,
            w: 20,
            h: 140,
            controlledBy: ["sun-sig"],
          },
        ],
        exitGate: { x: 1080, y: 180, w: 48, h: 80 },
        puzzleFlow: [
          {
            id: "coop-1",
            name: "Sun-Prism Gate & Bounce-Sap Balcony",
            zoneX: [0, 1280],
            foxyExclusiveRole: "Rotate the Sun-Prism to light the Solar Bloom and open the gate",
            hamsyExclusiveRole: "Activate the Sap Nozzle to pressurize the Bounce-Sap pad",
            exactSolution:
              "Foxy rotates prism -> gate opens -> Hamsy activates nozzle -> both bounce to high exit",
            softlockGuard: "Prism cycles and nozzle latches; pad bounces are repeatable",
          },
        ],
      },
    );

    const design = validateLevelDesign(level);
    expect(design.errors, "design errors").toEqual([]);
    expect(design.ok).toBe(true);
    const bot = validateBotanicalConservatory(level);
    expect(bot.errors).toEqual([]);

    const solver = solveCoopLevel(level);
    expect(solver.errors, "solver errors").toEqual([]);
    expect(solver.solvable).toBe(true);
    const actions = solver.path.map((s) => s.action);
    expect(actions).toContain("rotate_prism");
    expect(actions).toContain("activate_sap_nozzle");
    expect(actions).toContain("sap_bounce");

    // Removing either hero's unique mechanic makes the level unsolvable.
    const withoutPrism: LevelDef = {
      ...level,
      pluginProps: {
        botanical: {
          ...(level.pluginProps?.botanical as BotanicalConservatoryProps),
          sunPrisms: [],
        },
      },
    };
    const dbg = solveCoopLevel(withoutPrism);
    expect(dbg.solvable, `without prism path: ${JSON.stringify(dbg.path)}`).toBe(false);
    const withoutNozzle: LevelDef = {
      ...level,
      pluginProps: {
        botanical: {
          ...(level.pluginProps?.botanical as BotanicalConservatoryProps),
          sapNozzles: [],
        },
      },
    };
    expect(solveCoopLevel(withoutNozzle).solvable).toBe(false);

    const playtest = playtestLevelClosedLoop(level);
    expect(
      playtest.cleared,
      `closed-loop notes: ${playtest.notes.join("; ")}`,
    ).toBe(true);
  });
});
