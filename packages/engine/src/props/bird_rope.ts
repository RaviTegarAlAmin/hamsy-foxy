import type { BirdRope, FoxyState, PlayerInput } from "../types.js";

/**
 * Self-contained configuration & fixed-length pendulum physics component
 * for Bird Anchor Points (Foxy carries the rope; the small bird serves strictly as the overhead tie point!).
 *
 * Physics Guarantees:
 * - Bird hovers freely with NO dangling rope when idle.
 * - When Foxy presses [E] within `ropeLength` of an awake bird, Foxy casts his rope
 *   to tie onto the bird at exact FIXED radius `r` (never stretches or grows longer!).
 * - True pendulum momentum: pumping A/D gradually builds swing velocity so medium gaps
 *   take 1 swing and large gaps require 2-3 swings before launching with Jump!
 */
export const BIRD_ROPE_CONFIG = {
  gravity: 960,
  pumpTorque: 7.2,
  activeDamping: 0.2,
  maxAngularVel: 4.6,
  maxAngleRad: 1.34,
  minGrabRadius: 46,
  /** Upward hop boost on Jump release */
  releaseJumpLift: 145,
  regrabCooldownSec: 0.16,
  /** Brief tether-snap visual timer after newly tying onto a bird */
  castSnapSec: 0.22,
} as const;

export function getRopeTip(
  rope: BirdRope,
  radius = rope.ropeLength,
): { x: number; y: number } {
  return {
    x: rope.x + Math.sin(rope.angle) * radius,
    y: rope.y + Math.cos(rope.angle) * radius,
  };
}

/**
 * Finds the nearest awake bird anchor within Foxy's rope reach (<= rope.ropeLength)
 * where Foxy is below or slightly beside the bird.
 */
export function findReachableBirdAnchor(
  foxy: FoxyState,
  ropes: BirdRope[],
): BirdRope | null {
  const handX = foxy.x + foxy.w / 2;
  const handY = foxy.y + 16;

  let best: { rope: BirdRope; dist: number } | null = null;
  for (const rope of ropes) {
    if (!rope.unlocked) continue;
    const dx = handX - rope.x;
    const dy = handY - rope.y;
    const dist = Math.hypot(dx, dy);
    // Must be within the bird anchor's max rope length and below the bird
    if (dist <= rope.ropeLength && dy >= 10) {
      if (!best || dist < best.dist) {
        best = { rope, dist };
      }
    }
  }
  return best ? best.rope : null;
}

/**
 * Foxy casts his rope up to tie onto an awake small bird at exact fixed radius `r`.
 * Rope NEVER stretches beyond `r`!
 */
export function tryGrabBirdRope(
  foxy: FoxyState,
  ropes: BirdRope[],
): BirdRope | null {
  if (foxy.swingRopeId || foxy.swingCooldown > 0) return null;

  const rope = findReachableBirdAnchor(foxy, ropes);
  if (!rope) return null;

  const handX = foxy.x + foxy.w / 2;
  const handY = foxy.y + 16;
  const dx = handX - rope.x;
  const dy = Math.max(10, handY - rope.y);
  const grabR = Math.max(
    BIRD_ROPE_CONFIG.minGrabRadius,
    Math.min(rope.ropeLength, Math.hypot(dx, dy)),
  );
  const angle = Math.max(
    -BIRD_ROPE_CONFIG.maxAngleRad,
    Math.min(BIRD_ROPE_CONFIG.maxAngleRad, Math.atan2(dx, dy)),
  );

  // Project Foxy's exact linear entry velocity onto the pendulum tangent
  const vTan = foxy.vx * Math.cos(angle) - foxy.vy * Math.sin(angle);
  const entryOmega = Math.max(
    -BIRD_ROPE_CONFIG.maxAngularVel * 0.78,
    Math.min(BIRD_ROPE_CONFIG.maxAngularVel * 0.78, vTan / grabR),
  );

  rope.angle = angle;
  rope.angularVel = entryOmega;
  rope.swingCount = 0;

  foxy.swingRopeId = rope.id;
  foxy.swingRadius = grabR;
  foxy.swingCastTimer = BIRD_ROPE_CONFIG.castSnapSec;
  foxy.dashTimer = 0;
  foxy.onGround = false;
  foxy.hasAirDashed = false;
  return rope;
}

/**
 * Foxy unties/reels back his rope and launches with exact tangential pendulum momentum!
 */
export function releaseBirdRope(
  foxy: FoxyState,
  rope: BirdRope,
  withJumpBoost: boolean,
): void {
  const r = foxy.swingRadius;
  const vTan = rope.angularVel * r;
  foxy.vx = vTan * Math.cos(rope.angle);
  foxy.vy =
    -vTan * Math.sin(rope.angle) -
    (withJumpBoost ? BIRD_ROPE_CONFIG.releaseJumpLift : 35);
  foxy.swingRopeId = null;
  foxy.swingRadius = 0;
  foxy.swingCooldown = BIRD_ROPE_CONFIG.regrabCooldownSec;
  foxy.onGround = false;
  rope.angle = 0;
  rope.angularVel = 0;
  if (Math.abs(foxy.vx) > 20) {
    foxy.facing = foxy.vx > 0 ? 1 : -1;
  }
}

/**
 * Advances active pendulum swing when Foxy has tied his rope onto a bird anchor.
 */
export function stepBirdRopes(
  foxy: FoxyState,
  foxyIn: PlayerInput,
  ropes: BirdRope[],
  dt: number,
  onEmitParticles: (x: number, y: number, count: number, color: string) => void,
): boolean {
  foxy.swingCooldown = Math.max(0, foxy.swingCooldown - dt);
  foxy.swingCastTimer = Math.max(0, (foxy.swingCastTimer ?? 0) - dt);

  let foxySwinging = false;

  for (const rope of ropes) {
    const isHeld = foxy.swingRopeId === rope.id;
    if (!isHeld) {
      rope.angle = 0;
      rope.angularVel = 0;
      continue;
    }

    foxySwinging = true;
    const r = Math.min(rope.ropeLength, foxy.swingRadius);
    const prevVel = rope.angularVel;

    const pumpDir = (foxyIn.right ? 1 : 0) - (foxyIn.left ? 1 : 0);
    if (pumpDir !== 0) foxy.facing = pumpDir > 0 ? 1 : -1;

    const bottomFactor = Math.max(0.38, Math.cos(rope.angle));
    const pumpAcc = pumpDir * BIRD_ROPE_CONFIG.pumpTorque * bottomFactor;
    const gravAcc = -(BIRD_ROPE_CONFIG.gravity / r) * Math.sin(rope.angle);

    rope.angularVel += (gravAcc + pumpAcc) * dt;
    rope.angularVel *= Math.max(0, 1 - BIRD_ROPE_CONFIG.activeDamping * dt);
    rope.angularVel = Math.max(
      -BIRD_ROPE_CONFIG.maxAngularVel,
      Math.min(BIRD_ROPE_CONFIG.maxAngularVel, rope.angularVel),
    );

    rope.angle += rope.angularVel * dt;
    if (rope.angle > BIRD_ROPE_CONFIG.maxAngleRad) {
      rope.angle = BIRD_ROPE_CONFIG.maxAngleRad;
      rope.angularVel = Math.min(0, rope.angularVel);
    } else if (rope.angle < -BIRD_ROPE_CONFIG.maxAngleRad) {
      rope.angle = -BIRD_ROPE_CONFIG.maxAngleRad;
      rope.angularVel = Math.max(0, rope.angularVel);
    }

    if (
      (prevVel > 0.15 && rope.angularVel <= 0) ||
      (prevVel < -0.15 && rope.angularVel >= 0)
    ) {
      rope.swingCount += 1;
    }

    // Strictly enforce fixed pendulum radius `r` (rope NEVER adds length!)
    const tip = getRopeTip(rope, r);
    foxy.x = tip.x - foxy.w / 2;
    foxy.y = tip.y - 16;
    const vTan = rope.angularVel * r;
    foxy.vx = vTan * Math.cos(rope.angle);
    foxy.vy = -vTan * Math.sin(rope.angle);

    if (foxyIn.jump) {
      releaseBirdRope(foxy, rope, true);
      onEmitParticles(rope.x, rope.y, 6, "#4fb8c9");
      foxySwinging = false;
    }
  }

  return foxySwinging;
}
