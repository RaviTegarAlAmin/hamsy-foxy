import { afterEach, describe, expect, it, vi } from "vitest";
import type { AssetManager, SpriteAtlas } from "../src/assets.js";
import { verifyBossEncounterHeadless } from "../src/boss/boss_verifier.js";
import {
  ensureBossRuntime,
  handleBossArenaHazardHit,
} from "../src/boss/fsm.js";
import {
  getAllBossBlueprints,
  getBossBlueprint,
  registerBossBlueprint,
  unregisterBossBlueprint,
} from "../src/boss/registry.js";
import {
  BOSS_PLUGIN_ID,
  type BossBlueprint,
  type BossStagePropConfig,
} from "../src/boss/types.js";
import {
  createLevelStateFromDef,
  handlePlayerHazardHit,
  stepGame,
} from "../src/engine.js";
import { validateLevelDesign } from "../src/level_validator.js";
import { applySnapshotDelta, extractSnapshotDelta } from "../src/net.js";
import { getMechanicPlugins } from "../src/props/plugin.js";
import { renderGame } from "../src/renderer.js";
import {
  FIXED_DT,
  FOXY_H,
  HAMSY_H,
  type LevelDef,
  emptyInput,
} from "../src/types.js";

const registeredBossIds: string[] = [];

function registerTestBoss(bp: BossBlueprint): void {
  registeredBossIds.push(bp.id);
  registerBossBlueprint(bp);
}

afterEach(() => {
  while (registeredBossIds.length > 0) {
    const id = registeredBossIds.pop()!;
    unregisterBossBlueprint(id);
  }
});

function makeCorvusTestBlueprint(id = "test-corvus"): BossBlueprint {
  return {
    id,
    displayName: "BARON CORVUS",
    maxHp: 3,
    hitboxSize: { w: 68, h: 74 },
    hoverY: 160,
    introBanter: [
      { speaker: "corvus", text: "Welcome to my clockwork aviary!", duration: 1.5 },
      { speaker: "foxy", text: "Let's clip his brass wings, Hamsy!", duration: 1.5 },
    ],
    defeatBanter: [
      { speaker: "corvus", text: "My... brass... monologue...", duration: 2.0 },
      { speaker: "hamsy", text: "Cue the gramophone!", duration: 1.5 },
    ],
    phases: [
      {
        phase: 1,
        title: "The Gilded Aristocrat",
        hudName: "BARON CORVUS · GILDED ARISTOCRAT",
        spriteVariant: "aristocrat",
        exposeMode: "decoy_anvil",
        strikeMode: "steam_overload_wheel",
        staggerDurationSec: 5.8,
        dropHeartAcorn: true,
        attacks: [
          {
            id: "p1-dive",
            kind: "searchlight_dive",
            telegraphSec: 0.75,
            activeSec: 1.1,
            cooldownSec: 0.6,
          },
          {
            id: "p1-saw",
            kind: "saw_gear_wave",
            telegraphSec: 0.75,
            activeSec: 0.9,
            cooldownSec: 0.6,
          },
        ],
        onExposeBanter: [
          { speaker: "foxy", text: "Staff wedged! Spin the steam wheel!", duration: 1.6 },
        ],
        onHitBanter: [
          { speaker: "hamsy", text: "Direct steam overload!", duration: 1.4 },
        ],
      },
      {
        phase: 2,
        title: "Cracked Porcelain",
        hudName: "BARON CORVUS · CRACKED PORCELAIN",
        hudGlitch: true,
        spriteVariant: "cracked_porcelain",
        exposeMode: "bird_counterweight",
        strikeMode: "jetpack_bell_lever",
        staggerDurationSec: 5.8,
        wakesBirdRopes: ["boss-rope-1"],
        attacks: [
          {
            id: "p2-volley",
            kind: "radial_volley",
            telegraphSec: 0.75,
            activeSec: 0.9,
            cooldownSec: 0.6,
          },
        ],
        onEnterBanter: [
          { speaker: "corvus", text: "Resonance Shield—engaged!", duration: 1.5 },
        ],
      },
      {
        phase: 3,
        title: "Exposed Brass Skeleton",
        hudName: "BARON CORVUS · BRASS SKELETON",
        hudGlitch: true,
        spriteVariant: "brass_skeleton",
        exposeMode: "condenser_grounding",
        strikeMode: "condenser_clamp",
        staggerDurationSec: 5.8,
        attacks: [
          {
            id: "p3-shock",
            kind: "dual_shockwave",
            telegraphSec: 0.75,
            activeSec: 1.0,
            cooldownSec: 0.6,
          },
        ],
      },
    ],
  };
}

function makeTestBossLevel(
  bossId = "test-corvus",
  difficulty: "normal" | "hard" = "normal",
): LevelDef {
  const bossConfig: BossStagePropConfig = {
    bossId,
    arenaBounds: { x: 40, y: 60, w: 880, h: 360 },
    spawnPos: { x: 446, y: 160 },
    difficulty,
    exitSealGateId: "boss-exit-seal",
    bonusSunseeds: 5,
    contraptions: [
      { id: "anvil-1", kind: "anvil_pad", x: 300, y: 404, w: 68, h: 16 },
      {
        id: "latch-1",
        kind: "counterweight_latch",
        x: 240,
        y: 230,
        w: 64,
        h: 72,
        ropeIds: ["boss-rope-1"],
      },
      {
        id: "condenser-1",
        kind: "condenser_pad",
        x: 490,
        y: 404,
        w: 84,
        h: 16,
        plateId: "condenser-plate-1",
      },
      {
        id: "strike-p1",
        kind: "strike_trigger",
        x: 580,
        y: 380,
        w: 44,
        h: 40,
        strikeMode: "steam_overload_wheel",
        valveId: "wheel-p1",
      },
      {
        id: "strike-p2",
        kind: "strike_trigger",
        x: 740,
        y: 230,
        w: 44,
        h: 40,
        strikeMode: "jetpack_bell_lever",
        valveId: "lever-p2",
      },
      {
        id: "strike-p3",
        kind: "strike_trigger",
        x: 820,
        y: 380,
        w: 44,
        h: 40,
        strikeMode: "condenser_clamp",
        valveId: "lever-p3",
      },
      { id: "gramo-1", kind: "gramophone", x: 120, y: 420 },
    ],
  };

  return {
    id: "test-boss-arena",
    title: "CORVUS AVIARY",
    stageKind: "boss",
    worldWidth: 1080,
    worldHeight: 540,
    jetpackUnlocked: true,
    puzzleFlow: [
      {
        id: "boss-p1",
        name: "Three-Phase Boss",
        zoneX: [40, 920],
        foxyExclusiveRole: "Lure, swing counterweight, ground condenser plate",
        hamsyExclusiveRole: "Overload wheel, jetpack bell lever, condenser clamp",
        exactSolution: "Co-op expose + strike across all 3 phases",
        softlockGuard: "Winded bubbles and phase reset",
      },
    ],
    spawnFoxy: { x: 140, y: 420 - FOXY_H },
    spawnHamsy: { x: 640, y: 420 - HAMSY_H },
    platforms: [
      { x: 0, y: 420, w: 390, h: 120, kind: "stone" },
      // Copper Underpass trench (26px clearance under roof at y=394..420, trench floor at y=446)
      { x: 390, y: 446, w: 90, h: 94, kind: "stone" },
      { x: 390, y: 394, w: 90, h: 26, kind: "tunnel_roof" },
      { x: 480, y: 420, w: 600, h: 120, kind: "stone" },
      // Raised bell platform for Phase 2 jetpack strike
      { x: 710, y: 270, w: 100, h: 16, kind: "timber" },
    ],
    gearBridges: [],
    brassGates: [
      {
        id: "boss-exit-seal",
        x: 920,
        y: 320,
        w: 24,
        h: 100,
        controlledBy: [],
      },
    ],
    valves: [
      { id: "wheel-p1", x: 600, y: 420, kind: "valve" },
      { id: "lever-p2", x: 760, y: 270, kind: "lever" },
      { id: "lever-p3", x: 840, y: 420, kind: "lever" },
    ],
    plates: [
      {
        id: "condenser-plate-1",
        x: 510,
        y: 412,
        w: 44,
        h: 8,
        weightRule: "foxy",
      },
    ],
    birdRopes: [
      {
        id: "boss-rope-1",
        x: 220,
        y: 185,
        ropeLength: 155,
      },
    ],
    hazards: [],
    sentries: [],
    sunseeds: [],
    fuelNuts: [{ id: "nut-p2", x: 640, y: 396 }],
    checkpoints: [],
    exitGate: { x: 990, y: 340, w: 48, h: 80 },
    hints: [],
    banter: [],
    pluginProps: {
      boss: bossConfig,
    },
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

function createMockAssets(): AssetManager {
  const dummyCanvas = { width: 32, height: 32 } as unknown as HTMLCanvasElement;
  const bossSprites = {
    aristocrat: dummyCanvas,
    cracked_porcelain: dummyCanvas,
    brass_skeleton: dummyCanvas,
    feather: dummyCanvas,
    sawGear: dummyCanvas,
    crowDrone: dummyCanvas,
    heartAcorn: dummyCanvas,
    gramophone: dummyCanvas,
    anvilPad: dummyCanvas,
  };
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
    pluginSprites: { [BOSS_PLUGIN_ID]: bossSprites },
  };
  return {
    getAtlas: () => atlas,
    getBackdrop: () => dummyCanvas,
  } as unknown as AssetManager;
}

describe("Co-op Boss Engine (Step 3A)", () => {
  it("registers BOSS_PLUGIN and BossBlueprint registry + Tier-0 validation", () => {
    expect(getMechanicPlugins().some((p) => p.id === BOSS_PLUGIN_ID)).toBe(true);

    const bp = makeCorvusTestBlueprint();
    registerTestBoss(bp);
    expect(getBossBlueprint(bp.id)).toEqual(bp);
    expect(getAllBossBlueprints().some((b) => b.id === bp.id)).toBe(true);

    const level = makeTestBossLevel(bp.id);
    const report = validateLevelDesign(level);
    expect(report.ok).toBe(true);
    expect(report.errors).toEqual([]);

    // Unregistered bossId fails validation cleanly
    const badLevel = makeTestBossLevel("non-existent-boss");
    const badReport = validateLevelDesign(badLevel);
    expect(badReport.ok).toBe(false);
    expect(badReport.errors.some((e) => e.includes("non-existent-boss"))).toBe(true);
  });

  it("keeps state.pluginState.boss 100% JSON-serializable for 15Hz SnapshotDelta sync", () => {
    const bp = makeCorvusTestBlueprint();
    registerTestBoss(bp);
    const level = makeTestBossLevel(bp.id);

    let state = createLevelStateFromDef(level, -1, 0);
    state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);

    const delta = extractSnapshotDelta(state);
    const roundTripped = JSON.parse(JSON.stringify(delta));
    const rehydrated = applySnapshotDelta(state, roundTripped);

    const bossRt = ensureBossRuntime(rehydrated);
    expect(bossRt).not.toBeNull();
    expect(bossRt?.bossId).toBe(bp.id);
    expect(bossRt?.hp).toBe(3);
    expect(bossRt?.behavior).toBe("intro");
  });

  it("applies Arena Hearts, Winded Bubble freeze/revival, and normal vs hard reset", () => {
    const bp = makeCorvusTestBlueprint();
    registerTestBoss(bp);
    const level = makeTestBossLevel(bp.id, "normal");

    let state = createLevelStateFromDef(level, -1, 0);
    const rt = ensureBossRuntime(state)!;
    rt.phase = 2;
    rt.hp = 2;

    // 3 hits down Foxy into 8.0s Winded Bubble while Hamsy lives
    for (let i = 0; i < 3; i += 1) {
      state.foxy.invulnTimer = 0;
      handlePlayerHazardHit(state, "foxy", "boss_attack", "Ouch!");
    }
    expect(state.foxy.hearts).toBe(0);
    expect(rt.winded.foxy).toBeCloseTo(8.0, 2);

    // Move Hamsy far away and try moving Foxy while winded -> Foxy stays frozen
    state.hamsy.x = 760;
    const frozenX = state.foxy.x;
    state = stepGame(state, { ...emptyInput(), right: true }, emptyInput(), FIXED_DT);
    expect(state.foxy.x).toBe(frozenX);
    expect(state.foxy.vx).toBe(0);

    // Move Hamsy within 38px of Foxy's bubble -> Foxy revives to 1 heart + 1.5s invuln
    state.hamsy.x = state.foxy.x + 8;
    state.hamsy.y = state.foxy.y + FOXY_H - HAMSY_H;
    state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    expect(rt.winded.foxy).toBe(0);
    expect(state.foxy.hearts).toBe(1);
    expect(state.foxy.invulnTimer).toBeGreaterThan(1.4);

    // Both down on normal resets to start of Phase 2 (hp stays 2, hearts restored to 3)
    state.foxy.invulnTimer = 0;
    state.hamsy.invulnTimer = 0;
    state.foxy.hearts = 1;
    state.hamsy.hearts = 1;
    handleBossArenaHazardHit(state, "foxy", "boss_attack");
    handleBossArenaHazardHit(state, "hamsy", "boss_attack");
    expect(rt.phase).toBe(2);
    expect(rt.hp).toBe(2);
    expect(state.foxy.hearts).toBe(3);
    expect(state.hamsy.hearts).toBe(3);

    // Hard mode resets back to Phase 1 & full maxHp
    const hardState = createLevelStateFromDef(makeTestBossLevel(bp.id, "hard"), -1, 0);
    const hardRt = ensureBossRuntime(hardState)!;
    hardRt.phase = 3;
    hardRt.hp = 1;
    hardState.foxy.hearts = 1;
    hardState.hamsy.hearts = 1;
    handleBossArenaHazardHit(hardState, "foxy", "boss_attack");
    handleBossArenaHazardHit(hardState, "hamsy", "boss_attack");
    expect(hardRt.phase).toBe(1);
    expect(hardRt.hp).toBe(3);
  });

  it("lets Hamsy duck under saw_gear in Copper Underpass and Foxy dodge with Shadow Dash", () => {
    const bp = makeCorvusTestBlueprint();
    registerTestBoss(bp);
    const level = makeTestBossLevel(bp.id);
    let state = createLevelStateFromDef(level, -1, 0);
    const rt = ensureBossRuntime(state)!;
    rt.behavior = "attack";

    // Hamsy inside Copper Underpass trench (floor y=446, roof bottom=420, deckY=420 -> h.y = 424 >= 416)
    state.hamsy.x = 420;
    state.hamsy.y = 446 - HAMSY_H;
    // Foxy dashing through saw gear
    state.foxy.x = 420;
    state.foxy.y = 420 - FOXY_H;
    state.foxy.dashTimer = 0.12;

    rt.projectiles.push({
      id: "test-saw",
      kind: "saw_gear",
      x: 425,
      y: 420 - 22,
      vx: 0,
      vy: 0,
      r: 12,
      life: 2.0,
    });

    state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    expect(state.hamsy.hearts).toBe(3);
    expect(state.foxy.hearts).toBe(3);

    // Standing Hamsy on main deck DOES get hit by saw_gear
    state.hamsy.x = 560;
    state.hamsy.y = 420 - HAMSY_H;
    rt.projectiles.push({
      id: "test-saw-hit",
      kind: "saw_gear",
      x: 565,
      y: 420 - 22,
      vx: 0,
      vy: 0,
      r: 12,
      life: 2.0,
    });
    state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    expect(state.hamsy.hearts).toBe(2);
  });

  it("prevents premature strike valve activation and verifies full 3-phase co-op encounter headless", () => {
    const bp = makeCorvusTestBlueprint();
    registerTestBoss(bp);
    const level = makeTestBossLevel(bp.id);

    // Premature valve activation while boss is not vulnerable resets immediately
    let preState = createLevelStateFromDef(level, -1, 0);
    const preRt = ensureBossRuntime(preState)!;
    preRt.behavior = "telegraph";
    const wheel = preState.valves.find((v) => v.id === "wheel-p1")!;
    wheel.activated = true;
    wheel.progress = 1;
    preState = stepGame(preState, emptyInput(), emptyInput(), FIXED_DT);
    expect(preRt.hp).toBe(3);
    expect(wheel.activated).toBe(false);
    expect(wheel.progress).toBe(0);

    // Full headless verifier across Phases 1 -> 2 -> 3 -> defeated
    const report = verifyBossEncounterHeadless(level);
    expect(report.errors).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.phaseReports).toHaveLength(3);
    for (const pr of report.phaseReports) {
      expect(pr.foxySoloDamage).toBe(0);
      expect(pr.hamsySoloExpose).toBe(false);
      expect(pr.passed).toBe(true);
    }
  });

  it("renders boss world contraptions, stagger bar, HUD glitch, and gramophone cleanly", () => {
    const bp = makeCorvusTestBlueprint();
    registerTestBoss(bp);
    const level = makeTestBossLevel(bp.id);
    const state = createLevelStateFromDef(level, -1, 0);
    const rt = ensureBossRuntime(state)!;
    rt.behavior = "vulnerable";
    rt.staggerTimer = 3.2;
    rt.maxStaggerTimer = 5.8;
    rt.hudGlitchTimer = 1.0;
    rt.resonanceShieldActive = true;
    rt.winded.hamsy = 4.5;
    rt.heartAcorns.push({ id: "ha-1", x: 300, y: 396, collected: false });

    const ctx = createMockCanvasContext();
    const assets = createMockAssets();
    renderGame(ctx, state, assets);

    const texts = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls.map(
      (c) => String(c[0]),
    );
    expect(texts.some((t) => t.includes("BARON CORVUS"))).toBe(true);
    expect(texts.some((t) => t.includes("REVIVE"))).toBe(true);
  });
});
