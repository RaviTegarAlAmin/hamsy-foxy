import type { FuelAcornNut, HamsyState, PlayerInput, Rect } from "../types.js";

/**
 * Self-contained configuration & activation component for Hamsy's
 * moment-specific Fuel Acorn Nuts & Acorn Nut-Jetpack burst!
 */
export const FUEL_NUT_CONFIG = {
  pickupHalfSize: 16,
  /** Seconds before a consumed nut pedestal regrows AFTER Hamsy lands empty */
  regrowDelaySec: 2.6,
  /** Upward thrust acceleration (px/s^2) while burning fuel */
  jetpackThrust: 1700,
  /** Peak upward rise velocity (px/s) */
  jetpackMaxRiseSpeed: -255,
  /** Fuel consumed per second (1.15 -> ~0.87s crisp single burst per nut!) */
  jetpackBurnRate: 1.15,
} as const;

function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function stepAcornJetpackThrust(
  hamsy: HamsyState,
  hamsyIn: PlayerInput,
  busyWithMechanism: boolean,
  elapsedSec: number,
  dt: number,
  gravity: number,
  maxFall: number,
  onFlame: (x: number, y: number, color: string) => void,
): void {
  if (
    hamsy.jetpackUnlocked &&
    hamsyIn.ability2 &&
    !busyWithMechanism &&
    !hamsy.rolling &&
    hamsy.jetpackFuel > 0.01
  ) {
    hamsy.jetpackActive = true;
    hamsy.onGround = false;
    hamsy.vy = Math.max(
      FUEL_NUT_CONFIG.jetpackMaxRiseSpeed,
      hamsy.vy - FUEL_NUT_CONFIG.jetpackThrust * dt,
    );
    hamsy.jetpackFuel = Math.max(
      0,
      hamsy.jetpackFuel - dt * FUEL_NUT_CONFIG.jetpackBurnRate,
    );
    if (hamsy.jetpackFuel <= 0.01) {
      hamsy.jetpackFuel = 0;
      hamsy.acornChargesHeld = 0;
    }
    if (Math.floor(elapsedSec * 60) % 2 === 0) {
      onFlame(
        hamsy.x + hamsy.w / 2 - hamsy.facing * 7,
        hamsy.y + hamsy.h,
        Math.floor(elapsedSec * 60) % 4 === 0 ? "#ffe45c" : "#ff6624",
      );
    }
  } else {
    hamsy.jetpackActive = false;
    hamsy.vy = Math.min(maxFall, hamsy.vy + gravity * dt);
  }
}

export function stepFuelAcornNuts(
  hamsy: HamsyState,
  fuelNuts: FuelAcornNut[],
  dt: number,
  onConsumed: (nut: FuelAcornNut) => void,
  onRegrown: (nut: FuelAcornNut) => void,
): void {
  const r = FUEL_NUT_CONFIG.pickupHalfSize;
  for (const nut of fuelNuts) {
    if (nut.available) {
      const nr: Rect = { x: nut.x - r, y: nut.y - r, w: r * 2, h: r * 2 };
      if (hamsy.jetpackFuel < 0.95 && overlaps(hamsy, nr)) {
        nut.available = false;
        nut.regrowTimer = FUEL_NUT_CONFIG.regrowDelaySec;
        // Mid-air consecutive Nut-Jetpack chaining: clean full refill on pickup.
        hamsy.jetpackFuel = 1;
        hamsy.acornChargesHeld = 1;
        onConsumed(nut);
      }
    } else if (hamsy.jetpackFuel <= 0.01 && hamsy.onGround) {
      nut.regrowTimer = Math.max(0, nut.regrowTimer - dt);
      if (nut.regrowTimer === 0) {
        nut.available = true;
        onRegrown(nut);
      }
    }
  }
}
