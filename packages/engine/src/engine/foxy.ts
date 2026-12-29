import { stepBirdRopes, tryGrabBirdRope } from "../props/bird_rope.js";
import type { GameState, PlayerInput } from "../types.js";
import { emitParticles, setPropBanter } from "./effects.js";
import { GRAVITY, MAX_FALL, getActiveSolids, moveAndCollide } from "./solids.js";

/** Seconds a deployed Clockwork Decoy stays active. */
export const DECOY_DURATION_SEC = 3.8;
/** Seconds before Foxy can deploy another Clockwork Decoy. */
export const DECOY_COOLDOWN_SEC = 8.5;

/**
 * Steps Foxy (P1: Sly Bipedal Rogue): decoy deployment, Fox Toss,
 * bird-rope pendulum grab/swing, shadow dash, jump, and solid collision.
 * Returns Foxy's frame displacement `(dx, dy)` for Hamsy head-stand carry.
 */
export function stepFoxy(
  state: GameState,
  foxyIn: PlayerInput,
  dt: number,
): { dx: number; dy: number } {
  const f = state.foxy;
  const h = state.hamsy;
  const prevFoxyX = f.x;
  const prevFoxyY = f.y;

  f.invulnTimer = Math.max(0, f.invulnTimer - dt);
  f.dashCooldown = Math.max(0, f.dashCooldown - dt);
  f.tossCooldown = Math.max(0, f.tossCooldown - dt);
  f.decoyCooldown = Math.max(0, f.decoyCooldown - dt);

  f.afterimages = f.afterimages
    .map((img) => ({ ...img, alpha: img.alpha - dt * 4.0 }))
    .filter((img) => img.alpha > 0.05);

  if (
    foxyIn.ability3 &&
    state.activeTools.foxy.includes("decoy") &&
    f.decoyCooldown <= 0 &&
    !f.swingRopeId
  ) {
    state.decoy = {
      x: f.x + f.w / 2 - 8,
      y: f.y + f.h - 18,
      timer: DECOY_DURATION_SEC,
    };
    f.decoyCooldown = DECOY_COOLDOWN_SEC;
    emitParticles(state, f.x + f.w / 2, f.y + f.h - 10, 8, "#ffd452");
    setPropBanter(
      state,
      "foxy",
      "Tick-tock! Hey birdbrain—look over here!",
      2.0,
    );
  }

  // Action [E]: 1) Fox Toss Hamsy if close/on head, OR 2) Grab Dangling Bird-Rope
  if (foxyIn.ability2 && !f.swingRopeId && f.tossCooldown <= 0) {
    const dist = Math.hypot(
      f.x + f.w / 2 - (h.x + h.w / 2),
      f.y + f.h / 2 - (h.y + h.h / 2),
    );
    if (h.onFoxyHead || dist < 64) {
      h.onFoxyHead = false;
      h.onGround = false;
      h.jumpRising = false;
      h.vx = f.facing * 205;
      h.vy = -480;
      h.y = Math.min(h.y, f.y - h.h - 2);
      f.tossCooldown = 0.5;
      emitParticles(state, h.x + h.w / 2, h.y + h.h, 10, "#3cc7b2", 80, -80);
      setPropBanter(state, "hamsy", "WOOAAH—watch the goggles!", 1.8);
    } else {
      const grabbed = tryGrabBirdRope(f, state.birdRopes);
      if (grabbed) {
        emitParticles(state, grabbed.x, grabbed.y, 6, "#4fb8c9", 60, -20);
      }
    }
  }

  // Delegate Bird-Rope fixed-length pendulum physics to BirdRope prop component
  const foxySwinging = stepBirdRopes(
    f,
    foxyIn,
    state.birdRopes,
    dt,
    (x, y, count, color) => emitParticles(state, x, y, count, color, 60, -20),
  );

  if (!foxySwinging) {
    const fMove = (foxyIn.right ? 1 : 0) - (foxyIn.left ? 1 : 0);
    if (fMove !== 0 && f.dashTimer <= 0) {
      f.facing = fMove > 0 ? 1 : -1;
      f.animTime += dt * 11;
    }

    if (
      foxyIn.ability1 &&
      f.dashCooldown <= 0 &&
      f.dashTimer <= 0 &&
      (f.onGround || !f.hasAirDashed)
    ) {
      f.dashTimer = 0.14;
      f.dashCooldown = 0.62;
      if (!f.onGround) f.hasAirDashed = true;
      f.vx = f.facing * 355;
      f.vy = 0;
      emitParticles(state, f.x + f.w / 2, f.y + f.h / 2, 8, "#3cc7b2", 60, 0);
    }

    if (f.dashTimer > 0) {
      f.dashTimer = Math.max(0, f.dashTimer - dt);
      f.vx = f.facing * 355;
      f.vy = 0;
      if (Math.floor(state.elapsedSec * 60) % 2 === 0) {
        f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.85 });
      }
    } else {
      const targetVx = fMove * 218;
      // Preserve higher pendulum launch momentum in mid-air while allowing steering!
      const airControl = f.onGround ? 16 : 4.5;
      f.vx += (targetVx - f.vx) * Math.min(1, dt * airControl);
      f.coyoteTimer = f.onGround ? 0.1 : Math.max(0, f.coyoteTimer - dt);
      f.jumpBufferTimer = foxyIn.jump ? 0.1 : Math.max(0, f.jumpBufferTimer - dt);
      if (f.jumpBufferTimer > 0 && f.coyoteTimer > 0) {
        f.vy = -410;
        f.onGround = false;
        f.coyoteTimer = 0;
        f.jumpBufferTimer = 0;
        f.jumpRising = true;
      }
      if (f.jumpRising && !foxyIn.jump && f.vy < -120) {
        f.vy *= 0.55;
        f.jumpRising = false;
      }
      f.vy = Math.min(MAX_FALL, f.vy + GRAVITY * dt);
      if (f.vy >= 0) f.jumpRising = false;
    }

    moveAndCollide(f, getActiveSolids(state, "foxy"), dt);
    if (f.onGround) {
      f.hasAirDashed = false;
      f.jumpRising = false;
    }
  }

  return { dx: f.x - prevFoxyX, dy: f.y - prevFoxyY };
}
