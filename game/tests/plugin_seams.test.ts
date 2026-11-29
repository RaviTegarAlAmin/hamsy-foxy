import { afterEach, describe, expect, it, vi } from "vitest";
import type { AssetManager, SpriteAtlas } from "../src/assets.js";
import {
  registerPcgStageCompiler,
  registerStage,
  resolveStageLevel,
  unregisterStage,
} from "../src/content/registry.js";
import type { StageModule } from "../src/content/schema.js";
import {
  createLevelStateFromDef,
  enqueueBanter,
  handlePlayerHazardHit,
  stepGame,
} from "../src/engine.js";
import { ACT1_STAGE_1_LEVEL } from "../src/content/worlds/act1_courtyard/stages/1-1.stage.js";
import { generateValidatedCoopLevel } from "../src/pcg/generator.js";
import { solveCoopLevel } from "../src/pcg/solver.js";
import {
  type MechanicPlugin,
  registerMechanicPlugin,
  unregisterMechanicPlugin,
} from "../src/props/plugin.js";
import { renderGame } from "../src/renderer.js";
import {
  FIXED_DT,
  FOXY_H,
  HAMSY_H,
  type LevelDef,
  emptyInput,
} from "../src/types.js";

function makeMinimalLevel(overrides: Partial<LevelDef> = {}): LevelDef {
  return {
    id: "test-seam-level",
    title: "TEST SEAM LEVEL",
    worldWidth: 960,
    worldHeight: 540,
    jetpackUnlocked: false,
    puzzleFlow: [],
    spawnFoxy: { x: 100, y: 300 },
    spawnHamsy: { x: 160, y: 300 },
    platforms: [{ x: 0, y: 400, w: 960, h: 140, kind: "stone" }],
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
    exitGate: { x: 860, y: 320, w: 48, h: 80 },
    hints: [],
    banter: [],
    ...overrides,
  };
}

function createMockCanvasContext(): CanvasRenderingContext2D {
  const noop = () => {};
  const ctx = {
    imageSmoothingEnabled: true,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "left",
    globalAlpha: 1,
    save: noop,
    restore: noop,
    scale: noop,
    translate: noop,
    rotate: noop,
    drawImage: noop,
    fillRect: noop,
    strokeRect: noop,
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    closePath: noop,
    arc: noop,
    fill: noop,
    stroke: noop,
    setLineDash: noop,
    fillText: vi.fn(),
    measureText: () => ({ width: 48 }),
  };
  return ctx as unknown as CanvasRenderingContext2D;
}

function createMockAssets(
  pluginSprites: Record<string, Record<string, HTMLCanvasElement>> = {},
): AssetManager {
  const dummyCanvas = { width: 32, height: 32 } as unknown as HTMLCanvasElement;
  const atlas: SpriteAtlas = {
    foxyIdle: dummyCanvas,
    foxyRunA: dummyCanvas,
    foxyRunB: dummyCanvas,
    foxyGhost: dummyCanvas,
    hamsyIdle: dummyCanvas,
    hamsyRunA: dummyCanvas,
    hamsyRunB: dummyCanvas,
    hamsyWrench: dummyCanvas,
    hamsyJetpack: dummyCanvas,
    hamsyRoll: dummyCanvas,
    hamsterWheel: dummyCanvas,
    birdAwakeA: dummyCanvas,
    birdAwakeB: dummyCanvas,
    birdSleep: dummyCanvas,
    crowSentry: dummyCanvas,
    crowDistracted: dummyCanvas,
    decoyWatch: dummyCanvas,
    fuelAcornNut: dummyCanvas,
    sunseedOrb: dummyCanvas,
    lanternGlow: dummyCanvas,
    lanternBody: dummyCanvas,
    gearSmall: dummyCanvas,
    gearLarge: dummyCanvas,
    foxyPortrait: dummyCanvas,
    hamsyPortrait: dummyCanvas,
    stonePattern: null,
    timberPattern: null,
    pluginSprites,
  };
  return {
    getAtlas: () => atlas,
    getBackdrop: () => dummyCanvas,
  } as unknown as AssetManager;
}

const registeredPluginIds: string[] = [];
const registeredStageIds: string[] = [];

function addTestPlugin(plugin: MechanicPlugin): void {
  registeredPluginIds.push(plugin.id);
  registerMechanicPlugin(plugin);
}

afterEach(() => {
  while (registeredPluginIds.length > 0) {
    const id = registeredPluginIds.pop()!;
    unregisterMechanicPlugin(id);
  }
  while (registeredStageIds.length > 0) {
    const id = registeredStageIds.pop()!;
    unregisterStage(id);
  }
  registerPcgStageCompiler(null);
});

describe("Core MechanicPlugin Seams", () => {
  it("plugin.getSolids affects movement and grounding per character (foxy vs hamsy)", () => {
    addTestPlugin({
      id: "test-per-character-solids",
      getSolids: (_state, who) => {
        if (who === "foxy") {
          return [{ x: 80, y: 260, w: 80, h: 16 }];
        }
        return [];
      },
    });

    let state = createLevelStateFromDef(
      makeMinimalLevel({
        spawnFoxy: { x: 100, y: 260 - FOXY_H },
        spawnHamsy: { x: 100, y: 260 - HAMSY_H },
      }),
    );

    for (let i = 0; i < 15; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    }

    // Foxy stays grounded on the foxy-only plugin solid at y=260
    expect(state.foxy.onGround).toBe(true);
    expect(state.foxy.y + state.foxy.h).toBe(260);

    // Hamsy passes through the foxy-only solid and drops below y=260 toward the stone floor
    expect(state.hamsy.y).toBeGreaterThan(260);
  });

  it("plugin.onPlayerHazardHit intercepts damage when returning true and falls back to respawn when returning false", () => {
    const hits: Array<{ who: string; reason: string }> = [];
    let consumeHit = true;

    addTestPlugin({
      id: "test-hazard-intercept",
      onPlayerHazardHit: (state, who, reason) => {
        hits.push({ who, reason });
        if (consumeHit) {
          state.pluginState = { ...(state.pluginState ?? {}), absorbed: (Number(state.pluginState?.absorbed ?? 0) + 1) };
          return true;
        }
        return false;
      },
    });

    const state = createLevelStateFromDef(
      makeMinimalLevel({
        spawnFoxy: { x: 100, y: 400 - FOXY_H },
        hazards: [{ id: "thorns-1", x: 240, y: 384, w: 32, h: 16, kind: "thorns" }],
      }),
    );

    // Move Foxy onto the hazard while consumeHit = true
    state.foxy.x = 244;
    state.foxy.y = 400 - FOXY_H;
    stepGame(state, emptyInput(), emptyInput(), FIXED_DT);

    expect(hits).toEqual([{ who: "foxy", reason: "hazard" }]);
    expect(state.pluginState?.absorbed).toBe(1);
    // Consumed by plugin: no checkpoint respawn, no default heart loss
    expect(state.foxy.x).toBeGreaterThan(200);
    expect(state.foxy.hearts).toBe(3);

    // Pit fall intercepted by plugin still brings player back inside arena bounds
    state.foxy.x = 320;
    state.foxy.y = state.worldHeight + 60;
    stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    expect(hits).toContainEqual({ who: "foxy", reason: "pit_fall" });
    expect(state.foxy.x).toBe(state.foxy.checkpointX);
    expect(state.foxy.y).toBe(state.foxy.checkpointY);
    expect(state.foxy.hearts).toBe(3);

    // When plugin returns false, default checkpoint respawn runs
    consumeHit = false;
    state.foxy.x = 244;
    state.foxy.y = 400 - FOXY_H;
    handlePlayerHazardHit(state, "foxy", "hazard", "Fallback ouch!");
    expect(state.foxy.x).toBe(state.foxy.checkpointX);
    expect(state.foxy.hearts).toBe(2);
    expect(state.activeBanter?.text).toBe("Fallback ouch!");
  });

  it("plugin.step supplies hurtPlayer and enqueueBanter", () => {
    const seenReasons: string[] = [];
    addTestPlugin({
      id: "test-step-context",
      step: ({ state, hurtPlayer, enqueueBanter: queue }) => {
        if (!state.pluginState?.triggered) {
          state.pluginState = { triggered: true };
          queue({ speaker: "corvus", text: "First taunt", duration: 1.0 });
          queue({ speaker: "foxy", text: "Second reply", duration: 1.0 });
          hurtPlayer("hamsy", "boss_beam", "Beam hit!");
        }
      },
      onPlayerHazardHit: (_state, _who, reason) => {
        seenReasons.push(reason);
        return true;
      },
    });

    const state = createLevelStateFromDef(makeMinimalLevel());
    stepGame(state, emptyInput(), emptyInput(), FIXED_DT);

    expect(seenReasons).toEqual(["boss_beam"]);
    expect(state.activeBanter?.text).toBe("First taunt");
    expect(state.banterQueue.map((b) => b.text)).toEqual(["Second reply"]);
  });

  it("plugin.renderHud is invoked by renderGame with plugin sprites and wraps long banter", () => {
    const hudCalls: Array<{
      levelId: string;
      spriteKeys: string[];
      t: number;
    }> = [];
    const fakeHudSprite = { width: 16, height: 16 } as unknown as HTMLCanvasElement;

    addTestPlugin({
      id: "test-hud-plugin",
      renderHud: (_ctx, state, sprites, t) => {
        hudCalls.push({
          levelId: state.levelId,
          spriteKeys: Object.keys(sprites),
          t,
        });
      },
    });

    const state = createLevelStateFromDef(makeMinimalLevel());
    state.elapsedSec = 2.5;
    state.activeBanter = {
      speaker: "corvus",
      text: "This is a deliberately long Baron Corvus monologue line that exceeds sixty-four characters for clean two-line wrapping.",
      timer: 3.0,
    };

    const ctx = createMockCanvasContext();
    const assets = createMockAssets({
      "test-hud-plugin": { bossHeart: fakeHudSprite },
    });

    renderGame(ctx, state, assets);

    expect(hudCalls).toEqual([
      {
        levelId: "test-seam-level",
        spriteKeys: ["bossHeart"],
        t: 2.5,
      },
    ]);

    const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
    const drawnTexts = fillTextCalls.map((call) => call[0]);
    expect(drawnTexts).toContain("BARON CORVUS");
    // Wrapped into two lines instead of one unsplit >110-char line
    expect(drawnTexts).not.toContain(state.activeBanter.text);
  });

  it("propagates stageKind through StageModule -> LevelDef -> GameState for handcrafted and pcg_baked stages", () => {
    const handcraftedId = "test-handcrafted-boss";
    const pcgId = "test-pcg-miniboss";
    registeredStageIds.push(handcraftedId, pcgId);

    const originalLevel: LevelDef = {
      ...ACT1_STAGE_1_LEVEL,
      id: handcraftedId,
    };
    const handcraftedMod: StageModule = {
      id: handcraftedId,
      worldId: "act1_courtyard",
      title: "Boss Test",
      shortLabel: "BOSS",
      difficulty: "hard",
      stageKind: "boss",
      source: { kind: "handcrafted", level: originalLevel },
    };
    registerStage(handcraftedMod);

    const resolvedHandcrafted = resolveStageLevel(handcraftedId);
    expect(resolvedHandcrafted.stageKind).toBe("boss");
    // Must not mutate the original module level object
    expect(originalLevel.stageKind).toBeUndefined();
    const handcraftedState = createLevelStateFromDef(resolvedHandcrafted, -1, 0);
    expect(handcraftedState.stageKind).toBe("boss");

    registerPcgStageCompiler((spec) => generateValidatedCoopLevel(spec, solveCoopLevel).level);
    registerStage({
      id: pcgId,
      worldId: "act1_courtyard",
      title: "Miniboss Test",
      shortLabel: "MINI",
      difficulty: "normal",
      stageKind: "miniboss",
      source: {
        kind: "pcg_baked",
        spec: {
          id: pcgId,
          title: "MINIBOSS TEST",
          seed: 101,
          blocks: ["wheel_bridge"],
        },
      },
    });

    const resolvedPcg = resolveStageLevel(pcgId);
    expect(resolvedPcg.stageKind).toBe("miniboss");
    const pcgState = createLevelStateFromDef(resolvedPcg, -1, 0);
    expect(pcgState.stageKind).toBe("miniboss");
    expect(pcgState.banterQueue).toEqual([]);
  });

  it("enqueueBanter and state.banterQueue advance sequentially without clobbering active dialogue", () => {
    let state = createLevelStateFromDef(
      makeMinimalLevel({
        banter: [
          { id: "b1", speaker: "foxy", text: "Line one", triggerX: 50, duration: 0.1 },
          { id: "b2", speaker: "hamsy", text: "Line two", triggerX: 60, duration: 0.1 },
        ],
      }),
    );

    // Step once: both triggerX <= 100 fire; Line one becomes active and Line two queues
    state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    expect(state.activeBanter?.text).toBe("Line one");
    expect(state.banterQueue).toHaveLength(1);
    expect(state.banterQueue[0].text).toBe("Line two");

    // Duplicate spam matching last queued or active is ignored
    enqueueBanter(state, { speaker: "hamsy", text: "Line two", duration: 0.1 });
    expect(state.banterQueue).toHaveLength(1);

    // Queue a third line explicitly
    enqueueBanter(state, { speaker: "corvus", text: "Line three", duration: 0.2 });
    expect(state.banterQueue.map((b) => b.text)).toEqual(["Line two", "Line three"]);

    // Advance enough ticks for Line one (0.1s) to expire and pop Line two
    for (let i = 0; i < 7; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    }
    expect(state.activeBanter?.text).toBe("Line two");
    expect(state.banterQueue.map((b) => b.text)).toEqual(["Line three"]);

    // Advance enough ticks for Line two (0.1s) to expire and pop Line three
    for (let i = 0; i < 7; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    }
    expect(state.activeBanter?.text).toBe("Line three");
    expect(state.banterQueue).toEqual([]);

    // Interrupt flag replaces active banter immediately
    enqueueBanter(state, { speaker: "foxy", text: "Urgent!", duration: 1.5 }, true);
    expect(state.activeBanter?.text).toBe("Urgent!");
  });
});
