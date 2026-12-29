import { stepAcornJetpackThrust, stepFuelAcornNuts } from "../props/fuel_nut.js";
import { stepWheelAndLeverLocks } from "../props/wheel_lock.js";
import {
  type GameState,
  HAMSY_H,
  HAMSY_ROLL_H,
  HAMSY_ROLL_W,
  HAMSY_W,
  type PlayerInput,
  type Rect,
} from "../types.js";
import { emitParticles, setPropBanter } from "./effects.js";
import {
  GRAVITY,
  MAX_FALL,
  getActiveSolids,
  moveAndCollide,
  rectsOverlap,
  sweepRectAgainstSolids,
} from "./solids.js";

/**
 * Steps Hamsy (P2: Compact Sturdy Mechanic Hamster): head-stand carry,
 * compact ball roll, jump, wheel/wrench locks, acorn jetpack, fuel nuts, and collision.
 */
export function stepHamsy(
  state: GameState,
  hamsyIn: PlayerInput,
  foxyDx: number,
  foxyDy: number,
  dt: number,
): void {
  const f = state.foxy;
  const h = state.hamsy;

  h.invulnTimer = Math.max(0, h.invulnTimer - dt);

  const hamsySolids = getActiveSolids(state, "hamsy");

  if (h.onFoxyHead && f.dashTimer <= 0 && !f.swingRopeId) {
    sweepRectAgainstSolids(h, foxyDx, foxyDy, hamsySolids);
  }
  h.onFoxyHead = false;

  const hMove = (hamsyIn.right ? 1 : 0) - (hamsyIn.left ? 1 : 0);
  if (hMove !== 0) {
    h.facing = hMove > 0 ? 1 : -1;
    h.animTime += dt * 12;
  }

  // Compact Ball Roll
  if (hamsyIn.ability1) {
    if (!h.rolling) {
      h.y += h.h - HAMSY_ROLL_H;
      h.w = HAMSY_ROLL_W;
      h.h = HAMSY_ROLL_H;
      h.rolling = true;
    }
    h.rollAngle += h.vx * dt * 0.08;
  } else if (h.rolling) {
    const standY = h.y + h.h - HAMSY_H;
    const standCandidates: Rect[] = [
      // Centered, left-aligned, then right-aligned against the rolled footprint.
      { x: h.x - (HAMSY_W - h.w) / 2, y: standY, w: HAMSY_W, h: HAMSY_H },
      { x: h.x, y: standY, w: HAMSY_W, h: HAMSY_H },
      { x: h.x - (HAMSY_W - h.w), y: standY, w: HAMSY_W, h: HAMSY_H },
    ];
    const standRect = standCandidates.find(
      (candidate) => !hamsySolids.some((s) => rectsOverlap(candidate, s)),
    );
    if (standRect) {
      h.x = standRect.x;
      h.y = standRect.y;
      h.w = standRect.w;
      h.h = standRect.h;
      h.rolling = false;
    }
  }

  const hSpeed = h.rolling ? 260 : 184;
  const targetHvx = hMove * hSpeed;
  h.vx += (targetHvx - h.vx) * Math.min(1, dt * (h.rolling ? 10 : 16));

  h.coyoteTimer = h.onGround ? 0.1 : Math.max(0, h.coyoteTimer - dt);
  h.jumpBufferTimer = hamsyIn.jump ? 0.1 : Math.max(0, h.jumpBufferTimer - dt);
  if (h.jumpBufferTimer > 0 && h.coyoteTimer > 0) {
    h.vy = -345;
    h.onGround = false;
    h.coyoteTimer = 0;
    h.jumpBufferTimer = 0;
    h.jumpRising = true;
  }
  if (h.jumpRising && !hamsyIn.jump && !h.jetpackActive && h.vy < -120) {
    h.vy *= 0.55;
    h.jumpRising = false;
  }
  if (h.vy >= 0 || h.jetpackActive) h.jumpRising = false;

  // Delegate Wheel & Lever Locks to wheel_lock prop component
  const busyWithWheel = stepWheelAndLeverLocks(
    h,
    hamsyIn,
    state.valves,
    state.elapsedSec,
    dt,
    {
      onSpark: (x, y, count, color) => emitParticles(state, x, y, count, color, 80, -60),
      onActivated: (v) => {
        setPropBanter(
          state,
          "hamsy",
          v.kind === "valve"
            ? "Wheel's up to speed! Bridge locked & powered!"
            : "Tightened & powered up! All yours, fox!",
          2.0,
        );
      },
    },
  );

  // Delegate Moment-Specific Acorn Nut-Jetpack to fuel_nut prop component
  stepAcornJetpackThrust(
    h,
    hamsyIn,
    busyWithWheel,
    state.elapsedSec,
    dt,
    GRAVITY,
    MAX_FALL,
    (x, y, color) => emitParticles(state, x, y, 2, color, 30, 90),
  );

  const prevHBottom = h.y + h.h;
  if (!h.inWheelId) {
    moveAndCollide(h, hamsySolids, dt);
  }

  // Hamster Tower: solid head-stand on top of Foxy!
  const overlapX = h.x + h.w > f.x + 2 && h.x < f.x + f.w - 2;
  if (
    !h.onGround &&
    !h.inWheelId &&
    f.dashTimer <= 0 &&
    !f.swingRopeId &&
    h.vy >= 0 &&
    overlapX &&
    prevHBottom <= f.y + 12 &&
    h.y + h.h >= f.y - 2 &&
    h.y + h.h <= f.y + 18
  ) {
    h.y = f.y - h.h;
    h.vy = 0;
    h.onGround = true;
    h.onFoxyHead = true;
  }

  // Delegate Fuel Acorn Nuts pickup & anti-softlock regrow to fuel_nut prop component
  stepFuelAcornNuts(
    h,
    state.fuelNuts,
    dt,
    (nut) => {
      emitParticles(state, nut.x, nut.y, 12, "#ff9933", 90, -60);
      setPropBanter(
        state,
        "hamsy",
        "Fuel Acorn loaded! 1 Nut-Jetpack burst ready!",
        2.0,
      );
    },
    (nut) => emitParticles(state, nut.x, nut.y, 6, "#ffe45c", 50, -30),
  );
}
