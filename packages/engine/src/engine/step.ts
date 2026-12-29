import {
  getNextStageModule,
  getStageIndex,
  resolveStageLevel,
} from "../content/registry.js";
import { stepMechanisms } from "../props/mechanisms.js";
import { getMechanicPlugins } from "../props/plugin.js";
import {
  FIXED_DT,
  FOXY_H,
  type GameState,
  HAMSY_H,
  type PlayerInput,
  type Rect,
} from "../types.js";
import { computeCameraTarget, getBossCameraRect, stepCameraView } from "./camera.js";
import {
  emitParticles,
  enqueueBanter,
  stepBanterQueue,
  stepParticles,
} from "./effects.js";
import { stepFoxy } from "./foxy.js";
import { stepHamsy } from "./hamsy.js";
import { rectTouchesCrowCone, rectsOverlap } from "./solids.js";
import {
  createLevelStateFromDef,
  handlePlayerHazardHit,
  snapPlayerToCheckpoint,
} from "./state.js";

function stepCheckpoints(state: GameState): void {
  const { foxy: f, hamsy: h } = state;
  for (const cp of state.checkpoints) {
    if (cp.reached) continue;
    const cpBox: Rect = { x: cp.x - 24, y: cp.y - 68, w: 48, h: 68 };
    if (rectsOverlap(f, cpBox) || rectsOverlap(h, cpBox)) {
      cp.reached = true;
      f.checkpointX = cp.x - 16;
      f.checkpointY = cp.y - FOXY_H - 4;
      h.checkpointX = cp.x + 16;
      h.checkpointY = cp.y - HAMSY_H - 4;
      emitParticles(state, cp.x, cp.y - 30, 14, "#3cc7b2", 100, -70);
    }
  }
}

const CROW_WAKE_BLINK_SEC = 1.1;

function stepSentries(state: GameState, dt: number): void {
  const { foxy: f, hamsy: h } = state;
  for (const s of state.sentries) {
    if (state.decoy) {
      const distToDecoy = Math.hypot(state.decoy.x - s.x, state.decoy.y - s.y);
      if (distToDecoy < 440) {
        s.distractedTimer = Math.max(s.distractedTimer, 0.5);
        s.dir = state.decoy.x >= s.x ? 1 : -1;
      }
    }
    if (s.distractedTimer > 0) {
      const prevDistracted = s.distractedTimer;
      s.distractedTimer = Math.max(0, prevDistracted - dt);
      s.wakeBlinkTimer = 0;
      if (prevDistracted > 0 && s.distractedTimer === 0) {
        // Decoy just wore off: telegraph re-arm before the cone turns lethal again.
        s.wakeBlinkTimer = CROW_WAKE_BLINK_SEC;
      }
      continue;
    }
    if ((s.wakeBlinkTimer ?? 0) > 0) {
      s.wakeBlinkTimer = Math.max(0, (s.wakeBlinkTimer ?? 0) - dt);
      continue;
    } else {
      s.x += s.dir * s.speed * dt;
      if (s.x <= s.minX) {
        s.x = s.minX;
        s.dir = 1;
      } else if (s.x >= s.maxX) {
        s.x = s.maxX;
        s.dir = -1;
      }

      if (rectTouchesCrowCone(f, s) && f.dashTimer <= 0) {
        handlePlayerHazardHit(
          state,
          "foxy",
          "crow_sentry",
          "CAW! Spotted by Corvus's crow—drop a Decoy [F]!",
        );
      }
      if (rectTouchesCrowCone(h, s) && !h.rolling) {
        handlePlayerHazardHit(
          state,
          "hamsy",
          "crow_sentry",
          "Yikes! Crow spotlight—ask Foxy for a Decoy!",
        );
      }
    }
  }
}

function stepHazardsAndCollectibles(state: GameState): void {
  const { foxy: f, hamsy: h } = state;
  for (const haz of state.hazards) {
    if (rectsOverlap(f, haz) && f.dashTimer <= 0) {
      handlePlayerHazardHit(
        state,
        "foxy",
        "hazard",
        "Ouch! Watch those brass thorns!",
      );
    }
    if (rectsOverlap(h, haz)) {
      handlePlayerHazardHit(
        state,
        "hamsy",
        "hazard",
        "Whoa! Nearly dropped my wrench!",
      );
    }
  }
  if (f.y > state.worldHeight + 40) {
    handlePlayerHazardHit(state, "foxy", "pit_fall", "Whoa—deep drop!");
    if (f.y > state.worldHeight + 40) {
      snapPlayerToCheckpoint(state, "foxy");
    }
  }
  if (h.y > state.worldHeight + 40) {
    handlePlayerHazardHit(
      state,
      "hamsy",
      "pit_fall",
      "Oof—good thing I wear goggles!",
    );
    if (h.y > state.worldHeight + 40) {
      snapPlayerToCheckpoint(state, "hamsy");
    }
  }

  for (const seed of state.sunseeds) {
    if (seed.collected) continue;
    const sr: Rect = { x: seed.x - 10, y: seed.y - 10, w: 20, h: 20 };
    if (rectsOverlap(f, sr) || rectsOverlap(h, sr)) {
      seed.collected = true;
      state.totalSunseeds += 1;
      emitParticles(state, seed.x, seed.y, 10, "#ffe45c", 85, -50);
    }
  }
}

/** Deterministic 60Hz simulation step orchestrating both heroes, props, plugins, and stage transitions. */
export function stepGame(
  state: GameState,
  foxyIn: PlayerInput,
  hamsyIn: PlayerInput,
  dt = FIXED_DT,
): GameState {
  if ((state.hitstopTimer ?? 0) > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return state;
  }

  state.elapsedSec += dt;

  if (state.roomCompleteTimer > 0) {
    state.roomCompleteTimer += dt;
    if (state.roomCompleteTimer >= 1.6 && !state.actComplete) {
      if (!state.isCustomLevel && state.levelIndex >= 0) {
        const nextStage = getNextStageModule(state.levelId);
        if (nextStage) {
          const nextIdx = getStageIndex(nextStage.id);
          return createLevelStateFromDef(
            resolveStageLevel(nextStage.id),
            nextIdx,
            state.totalSunseeds,
          );
        }
      }
      state.actComplete = true;
    }
    return state;
  }

  stepBanterQueue(state, dt);

  const { dx: foxyDx, dy: foxyDy } = stepFoxy(state, foxyIn, dt);
  stepHamsy(state, hamsyIn, foxyDx, foxyDy, dt);

  stepCheckpoints(state);

  if (state.decoy) {
    state.decoy.timer -= dt;
    if (state.decoy.timer <= 0) state.decoy = null;
  }

  const { foxy: f, hamsy: h } = state;
  stepMechanisms(
    f,
    h,
    state.decoy,
    state.valves,
    state.plates,
    state.gearBridges,
    state.brassGates,
    state.birdRopes,
    dt,
  );

  for (const plugin of getMechanicPlugins()) {
    plugin.step?.({
      state,
      foxyIn,
      hamsyIn,
      dt,
      emitParticles: (x, y, count, color, spread, vyBias) =>
        emitParticles(state, x, y, count, color, spread, vyBias),
      hurtPlayer: (who, reason, message) =>
        handlePlayerHazardHit(state, who, reason, message ?? "Ouch!"),
      enqueueBanter: (item, interrupt) => enqueueBanter(state, item, interrupt),
    });
  }

  stepSentries(state, dt);
  stepHazardsAndCollectibles(state);

  for (const b of state.banter) {
    if (state.triggeredBanter[b.id]) continue;
    if (Math.max(f.x, h.x) >= b.triggerX) {
      state.triggeredBanter[b.id] = true;
      enqueueBanter(state, {
        speaker: b.speaker,
        text: b.text,
        duration: b.duration,
      });
    }
  }

  stepParticles(state, dt);

  const camTarget = computeCameraTarget(
    f,
    h,
    state.worldWidth,
    state.worldHeight,
    getBossCameraRect(state.stageKind, state.pluginState),
  );
  const smoothed = stepCameraView(state.camera, camTarget, dt, 7);
  state.camera.x = smoothed.x;
  state.camera.y = smoothed.y;
  state.camera.zoom = smoothed.zoom;

  state.exitGate.foxyReady = rectsOverlap(f, state.exitGate);
  state.exitGate.hamsyReady = rectsOverlap(h, state.exitGate);
  if (state.exitGate.foxyReady && state.exitGate.hamsyReady) {
    state.roomCompleteTimer = 0.01;
    emitParticles(
      state,
      state.exitGate.x + state.exitGate.w / 2,
      state.exitGate.y + 20,
      24,
      "#ffd452",
      140,
      -120,
    );
  }

  return state;
}
