import { describe, expect, it } from "vitest";
import { createLevelState, rectTouchesCrowCone, stepGame } from "../src/engine.js";
import { validateLevelDesign } from "../src/level_validator.js";
import { ACT1_LEVELS } from "../src/levels/act1.js";
import { getRopeTip } from "../src/props/bird_rope.js";
import {
  FIXED_DT,
  FOXY_H,
  HAMSY_H,
  HAMSY_ROLL_H,
  emptyInput,
} from "../src/types.js";

function tickMany(
  state: ReturnType<typeof createLevelState>,
  frames: number,
  foxyIn = emptyInput(),
  hamsyIn = emptyInput(),
) {
  let s = state;
  for (let i = 0; i < frames; i += 1) {
    s = stepGame(s, foxyIn, hamsyIn, FIXED_DT);
  }
  return s;
}

describe("Act 1 — Single-Solution, Fixed-Length Pendulum & Prop Components (Tier 0)", () => {
  it("validates flow-first puzzleFlow, zero softlocks, tunnel scale, and fuel-nut rules on ALL Act 1 stages", () => {
    for (const lvl of ACT1_LEVELS) {
      const report = validateLevelDesign(lvl);
      expect(report.errors, `${lvl.id} errors: ${report.errors.join("; ")}`).toEqual([]);
      expect(report.ok).toBe(true);
      expect(lvl.puzzleFlow.length).toBeGreaterThanOrEqual(2);
    }
    // Stage 1-1 Block B is strictly a Shadow Dash puzzle (NO bird-ropes -> single solution!)
    expect(ACT1_LEVELS[0].birdRopes.length).toBe(0);
  });

  it("enforces true Fox-vs-Hamster scale contrast (~42% height ratio)", () => {
    expect(HAMSY_H / FOXY_H).toBeLessThanOrEqual(0.45);
    expect(HAMSY_ROLL_H).toBeLessThan(20);
  });

  it("1-1 Courtyard: blocks Foxy from dash-bypassing Bridge 1a while Hamsy runs INSIDE Brass Hamster Wheel", () => {
    let state = createLevelState(0);
    state = tickMany(state, 20);

    // Tall Foxy blocked at 26px riveted tunnel
    state = tickMany(state, 80, { ...emptyInput(), right: true }, emptyInput());
    expect(state.foxy.x + state.foxy.w).toBeLessThanOrEqual(242);

    // Anti-Dash-Bypass Physics Test on Block A
    state.foxy.x = 340;
    state.foxy.y = 268 - FOXY_H;
    state.foxy.vx = 218;
    state.foxy.onGround = true;
    state.foxy.hasAirDashed = false;
    state = tickMany(state, 18, { ...emptyInput(), right: true, jump: true }, emptyInput());
    state = tickMany(state, 12, { ...emptyInput(), right: true, ability1: true }, emptyInput());
    state = tickMany(state, 35, { ...emptyInput(), right: true }, emptyInput());
    expect(state.foxy.x).toBeLessThan(662);

    // Hamsy rolls into sealed alcove & sprints INSIDE the Brass Hamster Wheel
    state = tickMany(state, 115, emptyInput(), { ...emptyInput(), right: true, ability1: true });
    expect(state.hamsy.x).toBeGreaterThan(400);

    state.hamsy.rolling = false;
    state.hamsy.h = HAMSY_H;
    state.hamsy.x = 490;
    state.hamsy.y = 456;
    state = tickMany(state, 10, emptyInput(), { ...emptyInput(), ability2: true });
    expect(state.hamsy.inWheelId).toBe("valve-1-bridge");
    state = tickMany(state, 40, emptyInput(), { ...emptyInput(), ability2: true });
    expect(state.valves[0].activated).toBe(true);
    expect(state.gearBridges[0].extended).toBe(true);
    expect(state.brassGates[0].open).toBe(true);
    expect(state.brassGates[1].open).toBe(true);

    // Live jump-over check: Foxy MUST easily clear the Block B Latch Tunnel roof (y=416, 62px step) into Block C!
    state.foxy.x = 1120;
    state.foxy.y = 478 - FOXY_H;
    state.foxy.vx = 0;
    state.foxy.vy = 0;
    state.foxy.onGround = true;
    state = tickMany(state, 28, { ...emptyInput(), right: true, jump: true }, emptyInput());
    state = tickMany(state, 60, { ...emptyInput(), right: true }, emptyInput());
    expect(state.foxy.x).toBeGreaterThan(1340); // Cleanly jumped over Latch Tunnel into Block C!
  });

  it("1-2 Bird-Rope Tower: chasm CANNOT be dash-skipped; rope keeps strictly FIXED length & builds momentum across pumps!", () => {
    let state = createLevelState(1);
    state = tickMany(state, 20);
    expect(state.birdRopes[0].unlocked).toBe(false);

    // Prove Foxy CANNOT bypass 270px Bird-Rope Chasm (x=450..720) with Jump + Shadow Dash!
    state.foxy.x = 415;
    state.foxy.y = 526 - FOXY_H;
    state.foxy.vx = 218;
    state.foxy.onGround = true;
    state.foxy.hasAirDashed = false;
    state = tickMany(state, 16, { ...emptyInput(), right: true, jump: true }, emptyInput());
    state = tickMany(state, 12, { ...emptyInput(), right: true, ability1: true }, emptyInput());
    state = tickMany(state, 45, { ...emptyInput(), right: true }, emptyInput());
    // Either fell & respawned at x=46, or never reached far ledge x=720!
    expect(state.foxy.x).toBeLessThan(715);

    // Hamsy runs Wheel 1 -> wakes Bird-Rope 1!
    state.hamsy.x = 390;
    state.hamsy.y = 366;
    state = tickMany(state, 45, emptyInput(), { ...emptyInput(), ability2: true });
    expect(state.birdRopes[0].unlocked).toBe(true);

    // Foxy catches Bird-Rope 1 near its tip with gentle entry velocity
    const rope = state.birdRopes[0];
    const tip = getRopeTip(rope, rope.ropeLength);
    state.foxy.x = tip.x - 15;
    state.foxy.y = tip.y - 16;
    state.foxy.vx = 90;
    state.foxy.vy = 0;
    state.foxy.onGround = false;
    state = stepGame(state, { ...emptyInput(), ability2: true }, emptyInput(), FIXED_DT);
    expect(state.foxy.swingRopeId).toBe(rope.id);

    const lockedRadius = state.foxy.swingRadius;
    expect(lockedRadius).toBeLessThanOrEqual(rope.ropeLength);

    // Pump right, then left, then right across multiple swings -> verify FIXED rope length & growing momentum!
    let maxPeakSpeedEarly = 0;
    for (let i = 0; i < 35; i += 1) {
      state = stepGame(state, { ...emptyInput(), right: true }, emptyInput(), FIXED_DT);
      const dist = Math.hypot(
        state.foxy.x + state.foxy.w / 2 - rope.x,
        state.foxy.y + 16 - rope.y,
      );
      // Fixed-length rope guarantee: NEVER stretches beyond lockedRadius!
      expect(Math.abs(dist - lockedRadius)).toBeLessThan(1.5);
      maxPeakSpeedEarly = Math.max(maxPeakSpeedEarly, Math.abs(state.birdRopes[0].angularVel));
    }

    // Pump back left and then pump right again (2nd swing builds stronger momentum!)
    let maxPeakSpeedLater = 0;
    for (let i = 0; i < 45; i += 1) {
      state = stepGame(state, { ...emptyInput(), left: true }, emptyInput(), FIXED_DT);
    }
    for (let i = 0; i < 45; i += 1) {
      state = stepGame(state, { ...emptyInput(), right: true }, emptyInput(), FIXED_DT);
      maxPeakSpeedLater = Math.max(maxPeakSpeedLater, Math.abs(state.birdRopes[0].angularVel));
    }
    expect(maxPeakSpeedLater).toBeGreaterThan(maxPeakSpeedEarly);

    // Jump releases cleanly with real tangential launch velocity!
    state = stepGame(state, { ...emptyInput(), jump: true }, emptyInput(), FIXED_DT);
    expect(state.foxy.swingRopeId).toBeNull();
    expect(state.foxy.vx).toBeGreaterThan(150);
  });

  it("1-3 Acorn Fuel Jetpack: starts EMPTY, loads 1 burst ONLY from Fuel Acorn Nut, and regrows cleanly when dry", () => {
    let state = createLevelState(2);
    state = tickMany(state, 20);
    expect(state.hamsy.jetpackUnlocked).toBe(true);
    expect(state.hamsy.jetpackFuel).toBe(0);

    const groundedY = state.hamsy.y;
    state = tickMany(state, 15, emptyInput(), { ...emptyInput(), ability2: true });
    expect(state.hamsy.y).toBeGreaterThanOrEqual(groundedY - 1);
    expect(state.hamsy.jetpackActive).toBe(false);

    const nut1 = state.fuelNuts[0];
    state.hamsy.x = nut1.x - 8;
    state.hamsy.y = nut1.y - 8;
    state = tickMany(state, 2);
    expect(state.fuelNuts[0].available).toBe(false);
    expect(state.hamsy.jetpackFuel).toBe(1);

    state.hamsy.x = 680;
    state.hamsy.y = 410;
    const launchY = state.hamsy.y;
    state = tickMany(state, 25, emptyInput(), { ...emptyInput(), ability2: true });
    expect(state.hamsy.y).toBeLessThan(launchY - 45);
    expect(state.hamsy.jetpackFuel).toBeLessThan(0.6);

    state = tickMany(state, 50, emptyInput(), { ...emptyInput(), ability2: true });
    expect(state.hamsy.jetpackFuel).toBe(0);
    state = tickMany(state, 210);
    expect(state.hamsy.jetpackFuel).toBe(0);
    expect(state.fuelNuts[0].available).toBe(true);
  });

  it("Crow Sentry hitbox follows the exact triangular light cone (no phantom hits below the narrow beam)", () => {
    const crow = { x: 520, y: 256, dir: 1 as const, visionRange: 270, visionHeight: 155 };
    // Jumping right under the narrow apex area (x=540..562, y=340..362) is visually outside the red triangle!
    expect(rectTouchesCrowCone({ x: 540, y: 340, w: 22, h: 22 }, crow)).toBe(false);
    // Jumping into the wide far end of the red triangle (x=740..762, y=340..362) IS inside the light!
    expect(rectTouchesCrowCone({ x: 740, y: 340, w: 22, h: 22 }, crow)).toBe(true);
  });
});
