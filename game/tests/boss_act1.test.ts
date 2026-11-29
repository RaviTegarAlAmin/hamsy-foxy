import { describe, expect, it } from "vitest";
import { verifyBossEncounterHeadless } from "../src/boss/boss_verifier.js";
import { ensureBossRuntime, handleBossArenaHazardHit } from "../src/boss/fsm.js";
import { getBossBlueprint } from "../src/boss/registry.js";
import type { BossBehaviorState, BossRuntimeState } from "../src/boss/types.js";
import { getWorlds, isUnlockRuleSatisfied, resolveStageLevel } from "../src/content/registry.js";
import { CORVUS_DOPPELGANGER_BOSS_ID } from "../src/content/worlds/act1_courtyard/bosses/corvus_doppelganger.boss.js";
import { createLevelStateFromDef, stepGame } from "../src/engine.js";
import { SaveStore } from "../src/save.js";
import { FIXED_DT, type GameState, type PlayerInput, emptyInput } from "../src/types.js";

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

    // Step 1 (Tab to Foxy): step onto plate-condenser-ground (x=540..592, y=652), drop Decoy [F], then walk away
    state.foxy.x = 550;
    state.foxy.y = 608;
    state.foxy.onGround = true;
    state = stepTicks(state, 1, { ability3: true });
    expect(state.decoy).not.toBeNull();

    // Foxy moves off the plate; Decoy alone keeps plate-condenser-ground pressed & exposes Corvus
    const isBehavior = (rt: BossRuntimeState, b: BossBehaviorState) =>
      rt.behavior === b;
    for (let i = 0; i < 60 && !isBehavior(runtime, "vulnerable"); i += 1) {
      state = stepTicks(state, 1, { left: true });
    }
    expect(state.plates.find((p) => p.id === "plate-condenser-ground")?.pressed).toBe(true);
    expect(runtime.behavior).toBe("vulnerable");

    // Step 2 (Tab to Hamsy): Foxy is idle away from plate while Hamsy grabs Nut & Jetpacks to Condenser Clamp (x=780, y=490)
    state.hamsy.x = 340;
    state.hamsy.y = 638;
    state = stepTicks(state, 2); // Pick up nut-boss-floor-l
    expect(state.hamsy.jetpackFuel).toBeGreaterThan(0.5);

    // Walk horizontally to x>=560 (just left of the x=610 catwalk) BEFORE firing Jetpack, then fly to valve-condenser-clamp (x=780, y=490)
    for (let frame = 0; frame < 300 && runtime.hp > 0; frame += 1) {
      const h = state.hamsy;
      const hCx = h.x + h.w / 2;
      const hBot = h.y + h.h;
      const hIn: Partial<PlayerInput> = {};

      if (Math.hypot(780 - hCx, 490 - hBot) <= 44) {
        hIn.ability2 = true;
      } else if (hBot > 490 && hCx < 560) {
        // Walk along y=660 deck/tunnel-roof before thrusting upward (hop over underpass mouth)
        hIn.right = true;
        if (h.onGround && h.x + h.w >= 376 && h.x <= 448) {
          hIn.jump = true;
        }
      } else if (hBot > 490 && h.x + h.w > 604 && h.x < 836) {
        // Clear under-catwalk overhang to left side before thrusting upward
        hIn.left = true;
      } else {
        if (hCx < 774) hIn.right = true;
        else if (hCx > 786) hIn.left = true;
        if (
          hBot > 476 &&
          h.jetpackFuel > 0.02 &&
          hCx >= 555 &&
          hCx <= 865
        ) {
          hIn.ability2 = true;
        }
      }
      state = stepGame(state, emptyInput(), { ...emptyInput(), ...hIn }, FIXED_DT);
    }

    expect(runtime.hp).toBe(0);
    expect(runtime.behavior).toBe("defeated");
    expect(runtime.gramophoneActive).toBe(true);
  });

  it("completes full 3-phase victory with HUD glitch, progressive sprites, gramophone twist banter, +5 Sunseeds, exit seal open, and Act 2 unlock", () => {
    const level = resolveStageLevel("act1-7");
    let state = createLevelStateFromDef(level, -1, 0);
    const initialSunseeds = state.totalSunseeds;
    const runtime = ensureBossRuntime(state)!;
    const bp = getBossBlueprint(CORVUS_DOPPELGANGER_BOSS_ID)!;

    const observedHudNames: string[] = [];
    const observedVariants: string[] = [];
    const observedBanterTexts: string[] = [];
    let sawHudGlitch = false;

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

    // Wait out intro
    for (let i = 0; i < 120 && runtime.behavior === "intro"; i += 1) {
      state = stepTicks(state, 1);
      recordState(state);
    }

    // Drive all 3 phases cleanly through FSM & contraptions
    // Phase 1: Decoy on anvil-left -> Steam Overload Wheel
    state.foxy.x = 285;
    state.foxy.y = 608;
    state = stepTicks(state, 1, { ability3: true });
    for (let i = 0; i < 180 && runtime.behavior !== "vulnerable"; i += 1) {
      state = stepTicks(state, 1);
      recordState(state);
    }
    expect(runtime.behavior).toBe("vulnerable");

    state.hamsy.x = 710;
    state.hamsy.y = 692;
    for (let i = 0; i < 120 && runtime.hp === 3; i += 1) {
      state = stepTicks(state, 1, {}, { ability2: true });
      recordState(state);
    }
    expect(runtime.hp).toBe(2);
    expect(runtime.phase).toBe(2);
    expect(sawHudGlitch).toBe(true);

    // Wait out phase 1->2 transition
    for (let i = 0; i < 90 && runtime.behavior === "phase_transition"; i += 1) {
      state = stepTicks(state, 1);
      recordState(state);
    }

    // Phase 2: Rafter Bird swing through counterweight-belfry -> Belfry Clapper Lever
    state.foxy.x = 485;
    state.foxy.y = 525;
    state.foxy.onGround = false;
    state = stepTicks(state, 1, { ability2: true });
    for (let i = 0; i < 120 && runtime.behavior !== "vulnerable"; i += 1) {
      state = stepTicks(state, 1, { right: true });
      recordState(state);
    }
    expect(runtime.behavior).toBe("vulnerable");

    // Release Bird-Rope cleanly before stepping onto Phase 3 plate
    state = stepTicks(state, 1, { jump: true });
    state.foxy.swingRopeId = null;
    state.foxy.swingRadius = 0;
    state.foxy.x = 200;
    state.foxy.y = 608;
    state.hamsy.x = 650;
    state.hamsy.y = 468;
    for (let i = 0; i < 120 && runtime.hp === 2; i += 1) {
      state = stepTicks(state, 1, {}, { ability2: true });
      recordState(state);
    }
    expect(runtime.hp).toBe(1);
    expect(runtime.phase).toBe(3);

    // Wait out phase 2->3 transition
    for (let i = 0; i < 90 && runtime.behavior === "phase_transition"; i += 1) {
      state = stepTicks(state, 1);
      recordState(state);
    }

    // Phase 3: Grounding Plate -> Condenser Clamp
    state.foxy.x = 550;
    state.foxy.y = 608;
    for (let i = 0; i < 180 && runtime.behavior !== "vulnerable"; i += 1) {
      state = stepTicks(state, 1);
      recordState(state);
    }
    expect(runtime.behavior).toBe("vulnerable");

    state.hamsy.x = 770;
    state.hamsy.y = 468;
    for (let i = 0; i < 120 && runtime.hp === 1; i += 1) {
      state = stepTicks(state, 1, {}, { ability2: true });
      recordState(state);
    }

    // Step through defeat & full sequential banterQueue playback
    for (
      let i = 0;
      i < 3600 && (state.banterQueue.length > 0 || state.activeBanter !== null || i < 120);
      i += 1
    ) {
      state = stepTicks(state, 1);
      recordState(state);
    }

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

    // Verify Act 2 world unlock progression on clearing act1-7
    const act2 = getWorlds().find((w) => w.id === "world_2_gearworks");
    expect(act2).toBeDefined();
    const save = new SaveStore(null);
    expect(isUnlockRuleSatisfied(act2!.unlockRule, save)).toBe(false);
    save.markStageCleared("act1-7", 5, 110);
    expect(isUnlockRuleSatisfied(act2!.unlockRule, save)).toBe(true);
  });
});
