import type { BrassValve, HamsyState, PlayerInput } from "../types.js";

/**
 * Self-contained configuration & activation component for
 * Hamsy-only Brass Hamster Wheel Locks ("valve") and Wrench Levers ("lever").
 */
export const WHEEL_LOCK_CONFIG = {
  interactRadius: 52,
  wheelChargeRatePerSec: 2.1,
  leverChargeRatePerSec: 2.4,
  wheelSprintAnimRate: 26,
} as const;

export interface WheelStepCallbacks {
  onSpark: (x: number, y: number, count: number, color: string) => void;
  onActivated: (valve: BrassValve) => void;
}

/**
 * Updates Hamsy's interaction with Hamster Wheel locks and Wrench levers.
 * Returns true if Hamsy is actively operating a wheel/lever this frame.
 */
export function stepWheelAndLeverLocks(
  hamsy: HamsyState,
  hamsyIn: PlayerInput,
  valves: BrassValve[],
  elapsedSec: number,
  dt: number,
  cb: WheelStepCallbacks,
): boolean {
  hamsy.wrenching = false;
  hamsy.inWheelId = null;

  if (!hamsyIn.ability2 || hamsy.rolling) return false;

  for (const v of valves) {
    const d = Math.hypot(
      v.x - (hamsy.x + hamsy.w / 2),
      v.y - (hamsy.y + hamsy.h),
    );
    if (d <= WHEEL_LOCK_CONFIG.interactRadius) {
      hamsy.wrenching = true;
      if (v.kind === "valve") {
        // Snap Hamsy cleanly INSIDE the Brass Hamster Wheel rim and sprint!
        hamsy.inWheelId = v.id;
        hamsy.x = v.x - hamsy.w / 2;
        hamsy.y = v.y - hamsy.h - 4;
        hamsy.vx = 0;
        hamsy.vy = 0;
        hamsy.facing = 1;
        hamsy.animTime += dt * WHEEL_LOCK_CONFIG.wheelSprintAnimRate;
      }

      if (!v.activated) {
        const rate =
          v.kind === "valve"
            ? WHEEL_LOCK_CONFIG.wheelChargeRatePerSec
            : WHEEL_LOCK_CONFIG.leverChargeRatePerSec;
        v.progress = Math.min(1, v.progress + dt * rate);
        if (Math.floor(elapsedSec * 60) % 4 === 0) {
          cb.onSpark(v.x, v.y - 16, 2, "#ffe45c");
        }
        if (v.progress >= 1) {
          v.activated = true;
          cb.onSpark(v.x, v.y - 18, 14, "#52e3a8");
          cb.onActivated(v);
        }
      }
      return true;
    }
  }
  return false;
}
