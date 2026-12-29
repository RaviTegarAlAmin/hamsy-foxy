import "@hamsy/content";
import { describe, expect, it } from "vitest";
import {
  computeBossCoopInputs,
  moveTowardInput,
  verifyBossEncounterHeadless,
} from "../src/boss_verifier.js";
import {
  type BossStagePropConfig,
  FIXED_DT,
  type GameState,
  type PlayerInput,
  type Rect,
  VIEW_H,
  VIEW_W,
  computeCameraTarget,
  createLevelStateFromDef,
  emptyInput,
  ensureBossRuntime,
  getBossBlueprint,
  getWorlds,
  handleBossArenaHazardHit,
  isUnlockRuleSatisfied,
  resolveStageLevel,
  stepGame,
} from "@hamsy/engine";
import { CORVUS_DOPPELGANGER_BOSS_ID } from "@hamsy/content";
import { SaveStore } from "../../client-web/src/save.js";

function stepTicks(
  state: GameState,
  count: number,
  foxyIn: Partial<PlayerInput> = {},
  hamsyIn: Partial<PlayerInput> = {},
): GameState {
  const f = { ...emptyInput(), ...foxyIn };
  const h = { ...emptyInput(), ...hamsyIn };
  let cur = state;
  for (let i = 0; i < count; i += 1) {
    cur = stepGame(cur, f, h, FIXED_DT);
  }
  return cur;
}

describe("Act 1-7 Boss: Automaton Corvus Mk. I", () => {
  it("enforces strict 2P exclusivity across all 3 phases (Foxy solo 0 dmg, Hamsy solo 0 exposes)", () => {
    const level = resolveStageLevel("act1-7");
    const report = verifyBossEncounterHeadless(level);

    expect(report.bossId).toBe(CORVUS_DOPPELGANGER_BOSS_ID);
    expect(report.errors).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.phaseReports).toHaveLength(3);

    for (const p of report.phaseReports) {
      expect(p.foxySoloDamage).toBe(0);
      expect(p.hamsySoloExpose).toBe(false);
      expect(p.passed).toBe(true);
    }

    expect(report.maxBossFrameDelta).toBeLessThanOrEqual(28);
    expect(report.maxPlayerFrameDelta).toBeLessThanOrEqual(28);
    expect(report.solidOverlapCount).toBe(0);
    expect(report.offscreenFrames).toBeLessThanOrEqual(15);
    expect(report.minPlayerHearts).toBeGreaterThanOrEqual(1);
  });

  it("supports 3-heart arena i-frames, 8.0s Winded Bubble partner tag-revive (1 heart), and normal phase wipe reset", () => {
    const level = resolveStageLevel("act1-7");
    let state = createLevelStateFromDef(level, -1, 0);
    state = stepTicks(state, 5);
    const runtime = ensureBossRuntime(state)!;
    expect(runtime).toBeDefined();
    expect(state.foxy.hearts).toBe(3);
    expect(state.hamsy.hearts).toBe(3);

    // Hit 1: drops Foxy to 2 hearts and grants 1.5s i-frames
    expect(handleBossArenaHazardHit(state, "foxy", "boss_attack")).toBe(true);
    expect(state.foxy.hearts).toBe(2);
    expect(state.foxy.invulnTimer).toBeCloseTo(1.5, 2);

    // Immediate hit during i-frames is ignored
    expect(handleBossArenaHazardHit(state, "foxy", "boss_attack")).toBe(true);
    expect(state.foxy.hearts).toBe(2);

    // Advance 1.6s (96 ticks) so i-frames expire, then hit twice more to trigger 8.0s Winded Bubble
    state = stepTicks(state, 96);
    expect(handleBossArenaHazardHit(state, "foxy", "boss_attack")).toBe(true);
    expect(state.foxy.hearts).toBe(1);
    state = stepTicks(state, 96);
    expect(handleBossArenaHazardHit(state, "foxy", "boss_attack")).toBe(true);
    expect(state.foxy.hearts).toBe(0);
    expect(runtime.winded.foxy).toBeCloseTo(8.0, 2);

    // Move Hamsy next to winded Foxy (<= 38px) to pop the bubble and revive with 1 heart
    state.hamsy.x = state.foxy.x + 8;
    state.hamsy.y = state.foxy.y + 10;
    state = stepTicks(state, 2);
    expect(runtime.winded.foxy).toBe(0);
    expect(state.foxy.hearts).toBe(1);
    expect(state.foxy.invulnTimer).toBeGreaterThan(1.4);

    // Advance boss into Phase 2 to verify normal-difficulty phase wipe reset keeps Phase 2
    const bp = getBossBlueprint(CORVUS_DOPPELGANGER_BOSS_ID)!;
    runtime.phase = 2;
    runtime.hp = 2;
    runtime.hudName = bp.phases[1].hudName;
    runtime.spriteVariant = bp.phases[1].spriteVariant;
    runtime.resonanceShieldActive = true;
    runtime.behavior = "telegraph";
    runtime.behaviorTimer = 1.0;

    // Knock Foxy into winded, then knock Hamsy down too -> both down triggers phase wipe reset
    state.foxy.hearts = 1;
    state.foxy.invulnTimer = 0;
    state.hamsy.hearts = 1;
    state.hamsy.invulnTimer = 0;
    handleBossArenaHazardHit(state, "foxy", "boss_attack");
    expect(runtime.winded.foxy).toBeCloseTo(8.0, 2);
    handleBossArenaHazardHit(state, "hamsy", "boss_attack");
    state = stepTicks(state, 2);

    expect(runtime.phase).toBe(2);
    expect(runtime.hp).toBe(2);
    expect(runtime.winded).toEqual({ foxy: 0, hamsy: 0 });
    expect(state.foxy.hearts).toBe(3);
    expect(state.hamsy.hearts).toBe(3);
    expect(state.foxy.x).toBe(state.foxy.checkpointX);
    expect(state.hamsy.x).toBe(state.hamsy.checkpointX);
  });

  it("supports solo Tab-Swap Decoy compatibility in Phase 3 (Decoy holds Grounding Plate while Hamsy Jetpacks to Condenser Clamp)", () => {
    const level = resolveStageLevel("act1-7");
    let state = createLevelStateFromDef(level, -1, 0);
    state = stepTicks(state, 5);
    const runtime = ensureBossRuntime(state)!;
    const bp = getBossBlueprint(CORVUS_DOPPELGANGER_BOSS_ID)!;

    // Set encounter to Phase 3 (Overclocked Mainspring)
    runtime.phase = 3;
    runtime.hp = 1;
    runtime.hudName = bp.phases[2].hudName;
    runtime.spriteVariant = bp.phases[2].spriteVariant;
    runtime.resonanceShieldActive = false;
    runtime.behavior = "telegraph";
    runtime.behaviorTimer = 0.85;
    runtime.x = 640;
    runtime.y = bp.hoverY;

    // Step 0 (Tab to Hamsy, pure PlayerInput): grab Nut-l and stage near the central shaft
    // before swapping to Foxy so the 3.8s Decoy window easily covers the Jetpack ascent + clamp turn.
    for (let i = 0; i < 240 && (state.hamsy.jetpackFuel < 0.9 || Math.abs(state.hamsy.x + state.hamsy.w / 2 - 720) > 24); i += 1) {
      const h = state.hamsy;
      const hIn =
        h.jetpackFuel < 0.9
          ? moveTowardInput(h.x, h.y, h.w, h.h, h.onGround, 340, 646, 8, state, true)
          : moveTowardInput(h.x, h.y, h.w, h.h, h.onGround, 720, h.y + h.h, 8, state, true);
      state = stepGame(state, emptyInput(), { ...emptyInput(), ...hIn }, FIXED_DT);
    }

    // Step 1 (Tab to Foxy, pure PlayerInput): run to plate-condenser-ground (x=540..592, y=652), drop Decoy [F]
    for (let i = 0; i < 240 && !state.decoy; i += 1) {
      const f = state.foxy;
      const fIn = moveTowardInput(f.x, f.y, f.w, f.h, f.onGround, 566, 652, 10, state);
      if (Math.abs(f.x + f.w / 2 - 566) <= 18 && f.onGround && f.decoyCooldown <= 0) {
        fIn.ability3 = true;
      }
      state = stepGame(state, { ...emptyInput(), ...fIn }, emptyInput(), FIXED_DT);
    }
    expect(state.decoy).not.toBeNull();

    // Foxy moves off the plate; Decoy alone keeps plate-condenser-ground pressed & exposes Corvus
    for (
      let i = 0;
      i < 90 && (ensureBossRuntime(state)!.behavior !== "vulnerable" || state.foxy.x + state.foxy.w > 530);
      i += 1
    ) {
      const fIn: Partial<PlayerInput> = state.foxy.x + state.foxy.w > 510 ? { left: true } : {};
      state = stepTicks(state, 1, fIn);
    }
    expect(state.plates.find((p) => p.id === "plate-condenser-ground")?.pressed).toBe(true);
    expect(runtime.behavior).toBe("vulnerable");

    // Step 2 (Tab to Hamsy, pure PlayerInput): Foxy is idle away from plate while Hamsy grabs Nut-l,
    // walks to the open central shaft (x=700..750), Jetpacks straight up, lands on Right Balcony (x=760..880, y=490),
    // and turns valve-condenser-clamp (x=820, y=490)
    for (let frame = 0; frame < 420 && runtime.hp > 0; frame += 1) {
      const h = state.hamsy;
      const hCx = h.x + h.w / 2;
      const hBot = h.y + h.h;
      let hIn: Partial<PlayerInput> = {};

      if (Math.abs(820 - hCx) <= 14 && Math.abs(490 - hBot) <= 14) {
        hIn = { ability2: true };
      } else if (h.onGround && hBot <= 496 && hCx >= 758 && hCx <= 882) {
        // On Right Balcony: walk directly to valve-condenser-clamp (x=820)
        hIn = moveTowardInput(h.x, h.y, h.w, h.h, h.onGround, 820, 490, 6, state);
      } else if (h.jetpackFuel <= 0.05 && !(hBot <= 490 && hCx >= 758)) {
        // Grab nut-boss-floor-l (340, 638) from spawn
        hIn = moveTowardInput(h.x, h.y, h.w, h.h, h.onGround, 340, 646, 8, state, true);
      } else if (hBot <= 484) {
        // Above Right Balcony lip (y=490): steer right onto Right Balcony (760..880)
        if (hCx < 818) hIn.right = true;
        if (hBot > 482 && h.jetpackFuel > 0.02) {
          hIn.ability2 = true;
        }
      } else if (hCx >= 700 && hCx <= 750) {
        // Inside open central shaft (680..760): Jetpack straight up
        hIn.ability2 = h.jetpackFuel > 0.02;
        if (hCx < 714) hIn.right = true;
        else if (hCx > 736) hIn.left = true;
      } else {
        // Walk along y=660 deck/tunnel-roof (hopping over 380..448 mouth) to central shaft x=720
        hIn = moveTowardInput(h.x, h.y, h.w, h.h, h.onGround, 720, hBot, 8, state, true);
      }
      state = stepGame(state, emptyInput(), { ...emptyInput(), ...hIn }, FIXED_DT);
    }

    expect(runtime.hp).toBe(0);
    expect(runtime.behavior).toBe("defeated");
    expect(runtime.gramophoneActive).toBe(true);
  });

  it("completes full 3-phase victory with pure PlayerInputs, smooth stagger_fall, zero burial, protected boss banter, camera tracking, HUD glitch, progressive sprites, gramophone twist, +5 Sunseeds, exit seal open, and Act 2 unlock", () => {
    const level = resolveStageLevel("act1-7");
    const cfg = level.pluginProps!.boss as BossStagePropConfig;
    let state = createLevelStateFromDef(level, -1, 0);
    const initialSunseeds = state.totalSunseeds;
    const runtime = ensureBossRuntime(state)!;
    const bp = getBossBlueprint(CORVUS_DOPPELGANGER_BOSS_ID)!;

    const observedHudNames: string[] = [];
    const observedVariants: string[] = [];
    const observedBanterTexts: string[] = [];
    const staggerFallPhases = new Set<number>();
    let sawHudGlitch = false;
    let maxBossDelta = 0;
    let maxPlayerDelta = 0;
    let solidOverlapCount = 0;
    let offscreenFrames = 0;
    let phase2VulnerableBottom: number | null = null;
    let bossBanterOverwritten = false;
    let vulnerableWithoutStagger = false;

    const recordState = (s: GameState) => {
      const rt = ensureBossRuntime(s);
      if (rt) {
        if (observedHudNames[observedHudNames.length - 1] !== rt.hudName) {
          observedHudNames.push(rt.hudName);
        }
        if (observedVariants[observedVariants.length - 1] !== rt.spriteVariant) {
          observedVariants.push(rt.spriteVariant);
        }
        if (rt.hudGlitchTimer > 0) {
          sawHudGlitch = true;
        }
      }
      if (s.activeBanter && !observedBanterTexts.includes(s.activeBanter.text)) {
        observedBanterTexts.push(s.activeBanter.text);
      }
    };

    // Drive full 3-phase fight purely with PlayerInputs (zero coordinate teleports!)
    let postDefeatTicks = 0;
    for (let tick = 0; tick < 5400; tick += 1) {
      if (
        runtime.behavior === "defeated" &&
        state.banterQueue.length === 0 &&
        state.activeBanter === null &&
        postDefeatTicks >= 120
      ) {
        break;
      }

      const prevBossX = runtime.x;
      const prevBossY = runtime.y;
      const prevFoxyX = state.foxy.x;
      const prevFoxyY = state.foxy.y;
      const prevHamsyX = state.hamsy.x;
      const prevHamsyY = state.hamsy.y;
      const prevFoxySwingRopeId = state.foxy.swingRopeId;
      const prevHamsyInWheelId = state.hamsy.inWheelId;
      const prevBanter = state.activeBanter ? { ...state.activeBanter } : null;

      const inputs =
        runtime.behavior === "defeated"
          ? { foxyIn: emptyInput(), hamsyIn: emptyInput() }
          : computeBossCoopInputs(state, cfg, bp, tick);
      state = stepGame(state, inputs.foxyIn, inputs.hamsyIn, FIXED_DT);
      recordState(state);

      if (runtime.behavior === "defeated") {
        postDefeatTicks += 1;
      }

      maxBossDelta = Math.max(
        maxBossDelta,
        Math.hypot(runtime.x - prevBossX, runtime.y - prevBossY),
      );
      if (prevFoxySwingRopeId === state.foxy.swingRopeId) {
        maxPlayerDelta = Math.max(
          maxPlayerDelta,
          Math.hypot(state.foxy.x - prevFoxyX, state.foxy.y - prevFoxyY),
        );
      }
      if (prevHamsyInWheelId === state.hamsy.inWheelId) {
        maxPlayerDelta = Math.max(
          maxPlayerDelta,
          Math.hypot(state.hamsy.x - prevHamsyX, state.hamsy.y - prevHamsyY),
        );
      }

      if (runtime.behavior === "stagger_fall") {
        staggerFallPhases.add(runtime.phase);
      }
      if (runtime.behavior === "vulnerable") {
        if (!staggerFallPhases.has(runtime.phase)) {
          vulnerableWithoutStagger = true;
        }
        if (runtime.phase === 2) {
          const bot = runtime.y + bp.hitboxSize.h;
          phase2VulnerableBottom =
            phase2VulnerableBottom === null ? bot : Math.max(phase2VulnerableBottom, bot);
        }
      }

      if (runtime.behavior === "vulnerable" || runtime.behavior === "defeated") {
        const bossBox: Rect = {
          x: runtime.x + 2,
          y: runtime.y + 2,
          w: bp.hitboxSize.w - 4,
          h: bp.hitboxSize.h - 4,
        };
        for (const plat of state.platforms) {
          const ox =
            Math.min(bossBox.x + bossBox.w, plat.x + plat.w) -
            Math.max(bossBox.x, plat.x);
          const oy =
            Math.min(bossBox.y + bossBox.h, plat.y + plat.h) -
            Math.max(bossBox.y, plat.y);
          if (ox > 2 && oy > 2) {
            solidOverlapCount += 1;
          }
        }
      }

      if (
        prevBanter &&
        (prevBanter.priority === "boss" || prevBanter.speaker === "corvus") &&
        prevBanter.timer > FIXED_DT + 1e-6 &&
        state.activeBanter &&
        state.activeBanter.text !== prevBanter.text &&
        state.activeBanter.priority !== "boss" &&
        state.activeBanter.speaker !== "corvus"
      ) {
        bossBanterOverwritten = true;
      }

      if (runtime.behavior !== "intro" && runtime.behavior !== "defeated") {
        const cam = state.camera;
        const viewW = VIEW_W / Math.max(0.1, cam.zoom);
        const viewH = VIEW_H / Math.max(0.1, cam.zoom);
        const bossCx = runtime.x + bp.hitboxSize.w / 2;
        const bossCy = runtime.y + bp.hitboxSize.h / 2;
        if (
          bossCx < cam.x - 24 ||
          bossCx > cam.x + viewW + 24 ||
          bossCy < cam.y - 24 ||
          bossCy > cam.y + viewH + 24
        ) {
          offscreenFrames += 1;
        }
      }
    }

    expect(maxBossDelta).toBeLessThanOrEqual(28);
    expect(maxPlayerDelta).toBeLessThanOrEqual(28);
    expect(vulnerableWithoutStagger).toBe(false);
    expect(Array.from(staggerFallPhases).sort()).toEqual([1, 2, 3]);
    expect(solidOverlapCount).toBe(0);
    expect(phase2VulnerableBottom).not.toBeNull();
    expect(phase2VulnerableBottom!).toBeLessThanOrEqual(662);
    expect(bossBanterOverwritten).toBe(false);
    expect(offscreenFrames).toBeLessThanOrEqual(15);
    expect(state.foxy.hearts).toBeGreaterThanOrEqual(1);
    expect(state.hamsy.hearts).toBeGreaterThanOrEqual(1);

    // Verify computeCameraTarget boss weight (0.35) keeps boss & players framed
    const camCheck = computeCameraTarget(
      state.foxy,
      state.hamsy,
      state.worldWidth,
      state.worldHeight,
      { x: runtime.x, y: runtime.y, w: bp.hitboxSize.w, h: bp.hitboxSize.h },
    );
    expect(camCheck.zoom).toBeGreaterThanOrEqual(0.66);
    expect(camCheck.zoom).toBeLessThanOrEqual(1.0);

    expect(sawHudGlitch).toBe(true);
    expect(runtime.hp).toBe(0);
    expect(runtime.behavior).toBe("defeated");
    expect(runtime.gramophoneActive).toBe(true);
    expect(state.totalSunseeds).toBe(initialSunseeds + 5);
    expect(state.brassGates.find((g) => g.id === "boss-exit-seal")?.open).toBe(true);
    expect(state.brassGates.find((g) => g.id === "boss-exit-seal")?.openProgress).toBeGreaterThan(0.9);

    expect(observedHudNames).toEqual([
      "BARON CORVUS — LORD OF THE ESTATE",
      "AUTOMATON CORVUS MK. I — BRASS DOPPELGÄNGER",
      "AUTOMATON CORVUS MK. I — OVERCLOCKED MAINSPRING",
    ]);
    expect(observedVariants).toEqual([
      "aristocrat",
      "cracked_porcelain",
      "brass_skeleton",
    ]);

    for (const line of bp.defeatBanter) {
      expect(observedBanterTexts).toContain(line.text);
    }

    // Verify Foxy & Hamsy can walk straight along y=660 through boss-exit-seal into exitGate
    state.foxy.x = 1040;
    state.foxy.y = 660 - state.foxy.h;
    state.foxy.vx = 0;
    state.foxy.vy = 0;
    state.hamsy.x = 1044;
    state.hamsy.y = 660 - state.hamsy.h;
    state.hamsy.vx = 0;
    state.hamsy.vy = 0;
    for (let t = 0; t < 240 && state.roomCompleteTimer <= 0; t += 1) {
      state = stepGame(
        state,
        { ...emptyInput(), right: true },
        { ...emptyInput(), right: true },
        FIXED_DT,
      );
    }
    expect(state.brassGates.find((g) => g.id === "boss-exit-seal")?.open).toBe(true);
    expect(state.foxy.x).toBeGreaterThanOrEqual(1335);
    expect(state.hamsy.x).toBeGreaterThanOrEqual(1335);
    expect(state.roomCompleteTimer).toBeGreaterThan(0);

    // Verify Act 2 world is unlocked immediately by default (Test-Mode Unlock)
    const act2 = getWorlds().find((w) => w.id === "world_2_gearworks");
    expect(act2).toBeDefined();
    const save = new SaveStore(null);
    expect(isUnlockRuleSatisfied(act2!.unlockRule, save)).toBe(true);
    save.markStageCleared("act1-7", 5, 110);
    expect(isUnlockRuleSatisfied(act2!.unlockRule, save)).toBe(true);
  });
});
