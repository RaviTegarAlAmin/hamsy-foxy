import type { BanterQueueItem, GameState } from "../types.js";

/** Enqueues a banter line, optionally interrupting the currently active banter. */
export function enqueueBanter(
  state: GameState,
  item: BanterQueueItem,
  interrupt = false,
): void {
  const priority = item.priority ?? "normal";
  if (interrupt || !state.activeBanter) {
    state.activeBanter = {
      speaker: item.speaker,
      text: item.text,
      timer: item.duration ?? 3.6,
      priority,
    };
    return;
  }
  const lastQueued = state.banterQueue[state.banterQueue.length - 1];
  if (lastQueued) {
    if (lastQueued.speaker === item.speaker && lastQueued.text === item.text) {
      return;
    }
  } else if (
    state.activeBanter.speaker === item.speaker &&
    state.activeBanter.text === item.text
  ) {
    return;
  }
  state.banterQueue.push({ ...item, priority });
}

/** Shows a quick prop/reaction banter line unless suppressed by boss dialogue. */
export function setPropBanter(
  state: GameState,
  speaker: "foxy" | "hamsy",
  text: string,
  duration = 2.0,
): void {
  if (state.stageKind === "boss") {
    const activeIsBoss =
      state.activeBanter !== null &&
      (state.activeBanter.priority === "boss" ||
        state.activeBanter.speaker === "corvus");
    const queueHasBoss = state.banterQueue.some(
      (b) => b.priority === "boss" || b.speaker === "corvus",
    );
    if (activeIsBoss || queueHasBoss) {
      return;
    }
  }
  state.activeBanter = {
    speaker,
    text,
    timer: duration,
    priority: "normal",
  };
}

/** Advances the active banter timer and promotes the next queued line on expiry. */
export function stepBanterQueue(state: GameState, dt: number): void {
  if (state.activeBanter) {
    state.activeBanter.timer -= dt;
    if (state.activeBanter.timer <= 0) state.activeBanter = null;
  }
  if (!state.activeBanter && state.banterQueue.length > 0) {
    const nextBanter = state.banterQueue.shift()!;
    state.activeBanter = {
      speaker: nextBanter.speaker,
      text: nextBanter.text,
      timer: nextBanter.duration ?? 3.6,
      priority: nextBanter.priority ?? "normal",
    };
  }
}

/** Emits deterministic burst particles and caps the active particle pool. */
export function emitParticles(
  state: GameState,
  x: number,
  y: number,
  count: number,
  color: string,
  spread = 90,
  vyBias = -60,
): void {
  const seedBase = Math.floor(state.elapsedSec * 60);
  for (let i = 0; i < count; i += 1) {
    const angle = (((seedBase * 23 + i * 79) % 360) * Math.PI) / 180;
    const speed = 28 + ((seedBase * 11 + i * 37) % spread);
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed + vyBias,
      life: 0.35 + (i % 3) * 0.08,
      maxLife: 0.55,
      color,
      size: 2.5 + (i % 2),
    });
  }
  if (state.particles.length > 140) {
    state.particles.splice(0, state.particles.length - 140);
  }
}

/** Integrates particle motion and removes expired particles. */
export function stepParticles(state: GameState, dt: number): void {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 180 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}
