import { afterEach, describe, expect, it, vi } from "vitest";
import type { AssetManager, SpriteAtlas } from "../src/assets.js";
import { verifyBossEncounterHeadless } from "../src/boss/boss_verifier.js";
import { getArenaFloorY } from "../src/boss/contraptions.js";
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
import { resolveStageLevel } from "../src/content/registry.js";
import {
  computeCameraTarget,
  createLevelStateFromDef,
  enqueueBanter,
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
  FOXY_W,
  HAMSY_H,
  HAMSY_W,
  type LevelDef,
  type Rect,
  VIEW_H,
  VIEW_W,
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

  it("executes smooth stagger_fall trajectory (0 teleports) and clears projectiles/drones on expose", () => {
    const bp = makeCorvusTestBlueprint();
    registerTestBoss(bp);
    const level = makeTestBossLevel(bp.id);
    let state = createLevelStateFromDef(level, -1, 0);
    const rt = ensureBossRuntime(state)!;

    rt.phase = 3;
    rt.hp = 1;
    rt.behavior = "telegraph";
    rt.behaviorTimer = 1.0;
    rt.x = 500;
    rt.y = bp.hoverY;
    rt.projectiles.push({
      id: "stale-feather",
      kind: "feather",
      x: 400,
      y: 260,
      vx: 60,
      vy: 60,
      r: 7,
      life: 2.0,
    });
    rt.drones.push({
      id: "stale-drone",
      x: 420,
      y: 350,
      vx: 0,
      targetX: 420,
      life: 4.0,
      distractedTimer: 0,
    });

    // Foxy steps onto condenser-plate-1 (x=510..554, y=412) -> exposes boss into stagger_fall
    state.foxy.x = 515;
    state.foxy.y = 412 - FOXY_H;
    state.foxy.onGround = true;

    state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    expect(rt.behavior).toBe("stagger_fall");
    expect(rt.projectiles).toEqual([]);
    expect(rt.drones).toEqual([]);

    let maxDelta = 0;
    for (let i = 0; i < 45 && ensureBossRuntime(state)!.behavior === "stagger_fall"; i += 1) {
      const prevX = rt.x;
      const prevY = rt.y;
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
      maxDelta = Math.max(maxDelta, Math.hypot(rt.x - prevX, rt.y - prevY));
    }

    expect(maxDelta).toBeLessThanOrEqual(28);
    expect(rt.behavior).toBe("vulnerable");
  });

  it("locks searchlight_dive reticle at 0.25s and requires spatial overlap on decoy_anvil", () => {
    const bp = makeCorvusTestBlueprint();
    registerTestBoss(bp);
    const level = makeTestBossLevel(bp.id);
    let state = createLevelStateFromDef(level, -1, 0);
    const rt = ensureBossRuntime(state)!;

    // 1. Reticle lock at 0.25s freezes targetX/targetY even if Foxy moves away
    rt.behavior = "telegraph";
    rt.activeAttackKind = "searchlight_dive";
    rt.behaviorTimer = 0.55;
    rt.diveLocked = false;
    rt.x = 600;
    rt.y = bp.hoverY;
    state.foxy.x = 180;
    state.foxy.y = 420 - FOXY_H;

    state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    expect(rt.diveLocked).toBe(false);
    expect(rt.targetX).toBeLessThan(220);

    for (let i = 0; i < 25 && !rt.diveLocked; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    }
    expect(rt.diveLocked).toBe(true);
    const lockedX = rt.targetX;
    const lockedY = rt.targetY;

    // Move Foxy far across the arena -> locked reticle must stay frozen
    state.foxy.x = 760;
    for (let i = 0; i < 12 && rt.behavior === "telegraph"; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
      expect(rt.targetX).toBe(lockedX);
      expect(rt.targetY).toBe(lockedY);
    }

    // 2. Strict spatial overlap on decoy_anvil: decoy off anvil does not expose
    let farState = createLevelStateFromDef(level, -1, 0);
    const farRt = ensureBossRuntime(farState)!;
    farRt.behavior = "telegraph";
    farRt.activeAttackKind = "searchlight_dive";
    farRt.behaviorTimer = 0.4;
    farRt.x = 520;
    farRt.y = bp.hoverY;
    farState.decoy = { x: 520, y: 402, timer: 5.0 };
    farState.foxy.x = 760;
    for (let i = 0; i < 90; i += 1) {
      farState = stepGame(farState, emptyInput(), emptyInput(), FIXED_DT);
    }
    expect(farRt.behavior).not.toBe("stagger_fall");
    expect(farRt.behavior).not.toBe("vulnerable");

    // 3. Decoy on anvil-1 baits dive, and only exposes upon overlapping anvilZone (not mid-air)
    let baitState = createLevelStateFromDef(level, -1, 0);
    const baitRt = ensureBossRuntime(baitState)!;
    baitRt.behavior = "telegraph";
    baitRt.activeAttackKind = "searchlight_dive";
    baitRt.behaviorTimer = 0.35;
    baitRt.x = 300;
    baitRt.y = 160;
    baitState.decoy = { x: 326, y: 402, timer: 5.0 };

    baitState = stepGame(baitState, emptyInput(), emptyInput(), FIXED_DT);
    expect(baitRt.behavior).toBe("telegraph");

    let sawAttackBeforeStagger = false;
    for (let i = 0; i < 90 && ensureBossRuntime(baitState)!.behavior !== "vulnerable"; i += 1) {
      baitState = stepGame(baitState, emptyInput(), emptyInput(), FIXED_DT);
      const curRt = ensureBossRuntime(baitState)!;
      if (curRt.behavior === "attack" && curRt.y + bp.hitboxSize.h < 388) {
        sawAttackBeforeStagger = true;
      }
    }
    expect(sawAttackBeforeStagger).toBe(true);
    expect(baitRt.behavior).toBe("vulnerable");
  });

  it("includes tunnel_roof tops in getArenaFloorY (y=660 in act1-7, zero burial)", () => {
    const level = resolveStageLevel("act1-7");
    const state = createLevelStateFromDef(level, -1, 0);
    const rt = ensureBossRuntime(state)!;
    const bp = getBossBlueprint(rt.bossId)!;

    // Central wheel alcove tunnel_roof (x=684..756, y=660) and left tunnel_roof (x=448..684, y=660)
    expect(getArenaFloorY(state, rt, 720, 310, bp.hitboxSize.w)).toBe(660);
    expect(getArenaFloorY(state, rt, 510, 310, bp.hitboxSize.w)).toBe(660);
    expect(getArenaFloorY(state, rt, 566, 510, bp.hitboxSize.w)).toBe(660);

    // Settled boss on tunnel_roof sits cleanly at y = 660 - hitboxSize.h with zero platform overlap
    const settledY = 660 - bp.hitboxSize.h;
    const bossBox: Rect = {
      x: 720 - bp.hitboxSize.w / 2 + 2,
      y: settledY + 2,
      w: bp.hitboxSize.w - 4,
      h: bp.hitboxSize.h - 4,
    };
    for (const p of state.platforms) {
      const ox = Math.min(bossBox.x + bossBox.w, p.x + p.w) - Math.max(bossBox.x, p.x);
      const oy = Math.min(bossBox.y + bossBox.h, p.y + p.h) - Math.max(bossBox.y, p.y);
      expect(ox > 2 && oy > 2).toBe(false);
    }
  });

  it("settles mid-air Winded Bubble smoothly down onto solid platform top", () => {
    const bp = makeCorvusTestBlueprint();
    registerTestBoss(bp);
    const level = makeTestBossLevel(bp.id);
    let state = createLevelStateFromDef(level, -1, 0);
    const rt = ensureBossRuntime(state)!;

    // Knock Foxy down while airborne above y=420 stone deck
    state.foxy.x = 200;
    state.foxy.y = 220;
    state.foxy.hearts = 1;
    state.foxy.invulnTimer = 0;

    expect(handleBossArenaHazardHit(state, "foxy", "boss_attack")).toBe(true);
    expect(rt.winded.foxy).toBeGreaterThan(0);
    expect(rt.windedAnchors?.foxy?.grounded).toBe(false);

    for (let i = 0; i < 75 && !rt.windedAnchors?.foxy?.grounded; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    }

    expect(rt.windedAnchors?.foxy?.grounded).toBe(true);
    expect(state.foxy.y + FOXY_H).toBe(420);
  });

  it("triggers 80ms hitstopTimer on boss strike and protects boss banter from prop banter overwrites", () => {
    const bp = makeCorvusTestBlueprint();
    registerTestBoss(bp);
    const level = makeTestBossLevel(bp.id);
    let state = createLevelStateFromDef(level, -1, 0);
    const rt = ensureBossRuntime(state)!;

    // Verify 80ms hitstopTimer on strike
    rt.behavior = "vulnerable";
    rt.staggerTimer = 3.0;
    rt.maxStaggerTimer = 5.8;
    const wheel = state.valves.find((v) => v.id === "wheel-p1")!;
    wheel.activated = true;
    wheel.progress = 1;

    state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    expect(rt.hp).toBe(2);
    expect(state.hitstopTimer).toBeCloseTo(0.08, 3);

    const frozenElapsed = state.elapsedSec;
    state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    expect(state.elapsedSec).toBe(frozenElapsed);

    // Wait out hitstop & verify protected boss banter cannot be overwritten by Decoy/Fuel Nut prop banter
    for (let i = 0; i < 6; i += 1) {
      state = stepGame(state, emptyInput(), emptyInput(), FIXED_DT);
    }
    expect(state.elapsedSec).toBeGreaterThan(frozenElapsed);

    enqueueBanter(
      state,
      {
        speaker: "corvus",
        text: "BOSS_PRIORITY_BANTER",
        duration: 3.0,
        priority: "boss",
      },
      true,
    );
    state.foxy.decoyCooldown = 0;
    state.hamsy.x = 640;
    state.hamsy.y = 396;
    state = stepGame(
      state,
      { ...emptyInput(), ability3: true },
      emptyInput(),
      FIXED_DT,
    );
    expect(state.decoy).not.toBeNull();
    expect(state.activeBanter?.text).toBe("BOSS_PRIORITY_BANTER");
    expect(state.activeBanter?.priority).toBe("boss");
  });

  it("frames boss with 0.35 weight in computeCameraTarget and keeps boss + players in view", () => {
    const foxy: Rect = { x: 400, y: 400, w: FOXY_W, h: FOXY_H };
    const hamsy: Rect = { x: 400, y: 400, w: HAMSY_W, h: HAMSY_H };
    const boss: Rect = { x: 600, y: 260, w: 68, h: 74 };

    const cam = computeCameraTarget(foxy, hamsy, 2000, 1000, boss);
    const playersMidX = (foxy.x + foxy.w / 2 + hamsy.x + hamsy.w / 2) / 2;
    const playersMidY = (foxy.y + foxy.h / 2 + hamsy.y + hamsy.h / 2) / 2;
    const expectedMidX = 0.65 * playersMidX + 0.35 * (boss.x + boss.w / 2);
    const expectedMidY = 0.65 * playersMidY + 0.35 * (boss.y + boss.h / 2);

    expect(cam.zoom).toBe(1);
    expect(cam.x + VIEW_W / 2).toBeCloseTo(expectedMidX, 2);
    expect(cam.y + VIEW_H / 2).toBeCloseTo(expectedMidY, 2);

    // Wide arena spread zooms out cleanly to keep Foxy, Hamsy, and Boss inside view
    const wideFoxy: Rect = { x: 150, y: 608, w: FOXY_W, h: FOXY_H };
    const wideHamsy: Rect = { x: 1180, y: 638, w: HAMSY_W, h: HAMSY_H };
    const wideBoss: Rect = { x: 680, y: 180, w: 68, h: 74 };
    const wideCam = computeCameraTarget(wideFoxy, wideHamsy, 1440, 760, wideBoss);
    const visW = VIEW_W / wideCam.zoom;
    const visH = VIEW_H / wideCam.zoom;

    expect(wideCam.zoom).toBeGreaterThanOrEqual(0.66);
    expect(wideCam.zoom).toBeLessThan(1.0);
    for (const r of [wideFoxy, wideHamsy, wideBoss]) {
      const cx = r.x + r.w / 2;
      const cy = r.y + r.h / 2;
      expect(cx).toBeGreaterThanOrEqual(wideCam.x);
      expect(cx).toBeLessThanOrEqual(wideCam.x + visW);
      expect(cy).toBeGreaterThanOrEqual(wideCam.y);
      expect(cy).toBeLessThanOrEqual(wideCam.y + visH);
    }
  });
});
