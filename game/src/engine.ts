import { getBossBlueprint } from "./boss/registry.js";
import {
  getAllStageModules,
  getNextStageModule,
  getStageIndex,
  resolveStageLevel,
} from "./content/registry.js";
import { stepBirdRopes, tryGrabBirdRope } from "./props/bird_rope.js";
import { stepAcornJetpackThrust, stepFuelAcornNuts } from "./props/fuel_nut.js";
import { stepMechanisms } from "./props/mechanisms.js";
import { getMechanicPlugins } from "./props/plugin.js";
import "./props/dynamic_kinetics.plugin.js";
import "./boss/plugin.js";
import { stepWheelAndLeverLocks } from "./props/wheel_lock.js";
import {
  type BanterQueueItem,
  type CharacterId,
  FIXED_DT,
  FOXY_H,
  FOXY_W,
  type GameState,
  HAMSY_H,
  HAMSY_ROLL_H,
  HAMSY_ROLL_W,
  HAMSY_W,
  type LevelDef,
  type PlayerInput,
  type Rect,
  VIEW_H,
  VIEW_W,
} from "./types.js";

const GRAVITY = 960;
const MAX_FALL = 560;

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

/**
 * Exact AABB-vs-triangle intersection matching the rendered Crow Sentry light cone
 * `(s.x, s.y + 10) -> (farX, s.y - 14) -> (farX, s.y - 14 + coneH)` pixel-for-pixel.
 */
export function rectTouchesCrowCone(
  body: Rect,
  s: { x: number; y: number; dir: 1 | -1; visionRange: number; visionHeight?: number },
): boolean {
  const coneH = s.visionHeight ?? 130;
  const apexY = s.y + 10;
  const coneTop = s.y - 14;
  const coneBot = coneTop + coneH;
  const farX = s.x + s.dir * s.visionRange;
  const coneMinX = Math.min(s.x, farX);
  const coneMaxX = Math.max(s.x, farX);

  const overlapMinX = Math.max(body.x, coneMinX);
  const overlapMaxX = Math.min(body.x + body.w, coneMaxX);
  if (overlapMaxX <= overlapMinX) return false;

  // Because topY(t) decreases and botY(t) increases with t in [0,1],
  // the widest vertical slice of the triangle overlapping `body` is at `tMax`.
  const farthestX = s.dir === 1 ? overlapMaxX : overlapMinX;
  const tMax = Math.max(0, Math.min(1, Math.abs(farthestX - s.x) / s.visionRange));
  const sliceTop = apexY + tMax * (coneTop - apexY);
  const sliceBot = apexY + tMax * (coneBot - apexY);

  return body.y < sliceBot && body.y + body.h > sliceTop;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function getBossCameraRect(
  stageKind: GameState["stageKind"],
  pluginState: GameState["pluginState"],
): Rect | null {
  if (stageKind !== "boss") return null;
  const raw = pluginState?.boss;
  if (!raw || typeof raw !== "object") return null;
  const b = raw as {
    bossId?: string;
    x?: number;
    y?: number;
    spawnPos?: { x: number; y: number };
    behavior?: string;
  };
  if (b.behavior === "defeated") return null;
  const x = typeof b.x === "number" ? b.x : b.spawnPos?.x;
  const y = typeof b.y === "number" ? b.y : b.spawnPos?.y;
  if (typeof x !== "number" || typeof y !== "number") return null;
  const bp = typeof b.bossId === "string" ? getBossBlueprint(b.bossId) : undefined;
  return {
    x,
    y,
    w: bp?.hitboxSize.w ?? 68,
    h: bp?.hitboxSize.h ?? 74,
  };
}

export function computeCameraTarget(
  foxy: Rect,
  hamsy: Rect,
  worldW: number,
  worldH: number,
  bossRect?: Rect | null,
): { x: number; y: number; zoom: number } {
  const fx = foxy.x + foxy.w / 2;
  const fy = foxy.y + foxy.h / 2;
  const hx = hamsy.x + hamsy.w / 2;
  const hy = hamsy.y + hamsy.h / 2;

  if (bossRect) {
    const playersMidX = (fx + hx) / 2;
    const playersMidY = (fy + hy) / 2;
    const bx = bossRect.x + bossRect.w / 2;
    const by = bossRect.y + bossRect.h / 2;
    const midX = 0.65 * playersMidX + 0.35 * bx;
    const midY = 0.65 * playersMidY + 0.35 * by;

    const minX = Math.min(fx, hx, bx);
    const maxX = Math.max(fx, hx, bx);
    const minY = Math.min(fy, hy, bossRect.y - 72);
    const maxY = Math.max(fy, hy, bossRect.y + bossRect.h);

    const spanX = Math.max(
      maxX - minX + 280,
      Math.abs(midX - minX) * 2 + 160,
      Math.abs(maxX - midX) * 2 + 160,
    );
    const spanY = Math.max(
      maxY - minY + 180,
      Math.abs(midY - minY) * 2 + 110,
      Math.abs(maxY - midY) * 2 + 110,
    );
    const zoom = clamp(
      Math.min(VIEW_W / spanX, VIEW_H / spanY, 1.0),
      0.66,
      1.0,
    );

    const visibleW = VIEW_W / zoom;
    const visibleH = VIEW_H / zoom;
    return {
      x: clamp(midX - visibleW / 2, 0, Math.max(0, worldW - visibleW)),
      y: clamp(midY - visibleH / 2, 0, Math.max(0, worldH - visibleH)),
      zoom,
    };
  }

  const spanX = Math.abs(fx - hx) + 280;
  const spanY = Math.abs(fy - hy) + 210;
  const zoom = clamp(
    Math.min(VIEW_W / spanX, VIEW_H / spanY, 1.0),
    0.76,
    1.0,
  );

  const visibleW = VIEW_W / zoom;
  const visibleH = VIEW_H / zoom;
  const midX = (fx + hx) / 2;
  const midY = (fy + hy) / 2;

  return {
    x: clamp(midX - visibleW / 2, 0, Math.max(0, worldW - visibleW)),
    y: clamp(midY - visibleH / 2, 0, Math.max(0, worldH - visibleH)),
    zoom,
  };
}

export function createLevelStateFromDef(
  def: LevelDef,
  levelIndex = -1,
  carrySunseeds = 0,
): GameState {
  const foxyRect: Rect = {
    x: def.spawnFoxy.x,
    y: def.spawnFoxy.y,
    w: FOXY_W,
    h: FOXY_H,
  };
  const hamsyRect: Rect = {
    x: def.spawnHamsy.x,
    y: def.spawnHamsy.y,
    w: HAMSY_W,
    h: HAMSY_H,
  };
  const initialPluginState = def.pluginProps
    ? structuredClone(def.pluginProps)
    : undefined;

  return {
    levelIndex,
    levelId: def.id,
    levelTitle: def.title,
    themeId: def.themeId,
    stageKind: def.stageKind,
    worldWidth: def.worldWidth,
    worldHeight: def.worldHeight,
    camera: computeCameraTarget(
      foxyRect,
      hamsyRect,
      def.worldWidth,
      def.worldHeight,
      getBossCameraRect(def.stageKind, initialPluginState),
    ),
    elapsedSec: 0,
    totalSunseeds: carrySunseeds,
    foxy: {
      ...foxyRect,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      jumpRising: false,
      hearts: 3,
      invulnTimer: 0,
      animTime: 0,
      dashTimer: 0,
      dashCooldown: 0,
      hasAirDashed: false,
      swingRopeId: null,
      swingRadius: 0,
      swingCooldown: 0,
      tossCooldown: 0,
      decoyCooldown: 0,
      checkpointX: def.spawnFoxy.x,
      checkpointY: def.spawnFoxy.y,
      afterimages: [],
    },
    hamsy: {
      ...hamsyRect,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      jumpRising: false,
      hearts: 3,
      invulnTimer: 0,
      animTime: 0,
      rolling: false,
      rollAngle: 0,
      wrenching: false,
      inWheelId: null,
      onFoxyHead: false,
      jetpackUnlocked: def.jetpackUnlocked,
      jetpackActive: false,
      jetpackFuel: 0,
      acornChargesHeld: 0,
      checkpointX: def.spawnHamsy.x,
      checkpointY: def.spawnHamsy.y,
    },
    platforms: def.platforms.map((p) => ({ ...p })),
    gearBridges: def.gearBridges.map((b) => ({
      ...b,
      extended: b.defaultExtended,
      progress: b.defaultExtended ? 1 : 0,
    })),
    brassGates: def.brassGates.map((g) => ({
      ...g,
      open: false,
      openProgress: 0,
    })),
    valves: def.valves.map((v) => ({
      ...v,
      roleOnly: "hamsy",
      progress: 0,
      activated: false,
    })),
    plates: def.plates.map((p) => ({
      ...p,
      pressed: false,
    })),
    birdRopes: def.birdRopes.map((r) => ({
      ...r,
      unlocked: !r.unlockedBy || r.unlockedBy.length === 0,
      angle: 0,
      angularVel: 0,
      swingCount: 0,
    })),
    hazards: def.hazards.map((h) => ({ ...h })),
    sentries: def.sentries.map((s) => ({
      ...s,
      dir: 1,
      distractedTimer: 0,
    })),
    sunseeds: def.sunseeds.map((s) => ({ ...s, collected: false })),
    fuelNuts: def.fuelNuts.map((n) => ({
      ...n,
      available: true,
      regrowTimer: 0,
    })),
    checkpoints: def.checkpoints.map((c) => ({ ...c, reached: false })),
    decoy: null,
    exitGate: { ...def.exitGate, foxyReady: false, hamsyReady: false },
    hints: def.hints.map((h) => ({ ...h })),
    banter: def.banter.map((b) => ({ ...b })),
    particles: [],
    triggeredBanter: {},
    activeBanter: null,
    banterQueue: [],
    hitstopTimer: 0,
    roomCompleteTimer: 0,
    actComplete: false,
    isCustomLevel: levelIndex < 0,
    pluginState: initialPluginState,
  };
}

export function createLevelState(
  levelIndex = 0,
  carrySunseeds = 0,
): GameState {
  const allStages = getAllStageModules();
  const idx = Math.max(0, Math.min(levelIndex, allStages.length - 1));
  return createLevelStateFromDef(resolveStageLevel(idx), idx, carrySunseeds);
}

export function createLevelStateByStageId(
  stageId: string,
  carrySunseeds = 0,
): GameState {
  const idx = getStageIndex(stageId);
  return createLevelStateFromDef(resolveStageLevel(stageId), idx, carrySunseeds);
}

function getActiveSolids(state: GameState, who?: CharacterId): Rect[] {
  const solids: Rect[] = [...state.platforms];
  for (const b of state.gearBridges) {
    if (b.progress > 0.55) {
      solids.push({ x: b.x, y: b.y, w: b.w * b.progress, h: b.h });
    }
  }
  for (const g of state.brassGates) {
    if (g.openProgress < 0.7) {
      solids.push({
        x: g.x,
        y: g.y,
        w: g.w,
        h: g.h * (1 - g.openProgress),
      });
    }
  }
  for (const plugin of getMechanicPlugins()) {
    const extra = plugin.getSolids?.(state, who);
    if (extra && extra.length > 0) {
      solids.push(...extra);
    }
  }
  return solids;
}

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

function setPropBanter(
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

function emitParticles(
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

function moveAndCollide(
  body: Rect & { vx: number; vy: number; onGround: boolean },
  solids: Rect[],
  dt: number,
): void {
  body.x += body.vx * dt;
  for (const s of solids) {
    if (rectsOverlap(body, s)) {
      if (body.vx > 0) body.x = s.x - body.w;
      else if (body.vx < 0) body.x = s.x + s.w;
      body.vx = 0;
    }
  }

  body.y += body.vy * dt;
  body.onGround = false;
  for (const s of solids) {
    if (rectsOverlap(body, s)) {
      if (body.vy > 0) {
        body.y = s.y - body.h;
        body.vy = 0;
        body.onGround = true;
      } else if (body.vy < 0) {
        body.y = s.y + s.h;
        body.vy = 0;
      }
    }
  }
}

function respawnPlayer(
  state: GameState,
  who: "foxy" | "hamsy",
  message: string,
): void {
  const p = who === "foxy" ? state.foxy : state.hamsy;
  if (p.invulnTimer > 0) return;
  p.hearts = Math.max(1, p.hearts - 1);
  p.invulnTimer = 1.3;
  p.x = p.checkpointX;
  p.y = p.checkpointY;
  p.vx = 0;
  p.vy = 0;
  p.jumpBufferTimer = 0;
  p.jumpRising = false;
  if (who === "hamsy") {
    state.hamsy.jetpackActive = false;
  } else {
    state.foxy.dashTimer = 0;
    state.foxy.swingRopeId = null;
    state.foxy.swingRadius = 0;
  }
  setPropBanter(state, who, message, 2.2);
  emitParticles(state, p.x + p.w / 2, p.y + p.h / 2, 10, "#ff6624");
}

export function handlePlayerHazardHit(
  state: GameState,
  who: CharacterId,
  reason: string,
  fallbackMessage: string,
): void {
  for (const plugin of getMechanicPlugins()) {
    if (plugin.onPlayerHazardHit?.(state, who, reason)) {
      return;
    }
  }
  respawnPlayer(state, who, fallbackMessage);
}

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

  const f = state.foxy;
  const h = state.hamsy;
  const prevFoxyX = f.x;
  const prevFoxyY = f.y;

  f.invulnTimer = Math.max(0, f.invulnTimer - dt);
  h.invulnTimer = Math.max(0, h.invulnTimer - dt);
  f.dashCooldown = Math.max(0, f.dashCooldown - dt);
  f.tossCooldown = Math.max(0, f.tossCooldown - dt);
  f.decoyCooldown = Math.max(0, f.decoyCooldown - dt);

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

  f.afterimages = f.afterimages
    .map((img) => ({ ...img, alpha: img.alpha - dt * 4.0 }))
    .filter((img) => img.alpha > 0.05);

  // ---------------- FOXY (P1: Sly Bipedal Rogue + Pendulum Bird-Rope) ----------------
  if (foxyIn.ability3 && f.decoyCooldown <= 0 && !f.swingRopeId) {
    state.decoy = {
      x: f.x + f.w / 2 - 8,
      y: f.y + f.h - 18,
      timer: 5.5,
    };
    f.decoyCooldown = 1.2;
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

  const foxyDx = f.x - prevFoxyX;
  const foxyDy = f.y - prevFoxyY;

  // ---------------- HAMSY (P2: Compact Sturdy Mechanic Hamster) ----------------
  if (h.onFoxyHead && f.dashTimer <= 0 && !f.swingRopeId) {
    h.x += foxyDx;
    h.y += foxyDy;
  }
  h.onFoxyHead = false;

  const hMove = (hamsyIn.right ? 1 : 0) - (hamsyIn.left ? 1 : 0);
  if (hMove !== 0) {
    h.facing = hMove > 0 ? 1 : -1;
    h.animTime += dt * 12;
  }

  const hamsySolids = getActiveSolids(state, "hamsy");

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
    const standRect: Rect = {
      x: h.x - (HAMSY_W - h.w) / 2,
      y: h.y + h.h - HAMSY_H,
      w: HAMSY_W,
      h: HAMSY_H,
    };
    if (!hamsySolids.some((s) => rectsOverlap(standRect, s))) {
      h.y -= HAMSY_H - h.h;
      h.w = HAMSY_W;
      h.h = HAMSY_H;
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

  // ---------------- CHECKPOINTS & MECHANISMS ----------------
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

  if (state.decoy) {
    state.decoy.timer -= dt;
    if (state.decoy.timer <= 0) state.decoy = null;
  }

  // Delegate Plates, Gear Bridges, Brass Gates & Bird-Rope unlocks to mechanisms prop component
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

  // Run any registered Act 2+ MechanicPlugin simulation hooks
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

  // ---------------- MECHANICAL CROW SENTRIES ----------------
  for (const s of state.sentries) {
    if (state.decoy) {
      const distToDecoy = Math.hypot(state.decoy.x - s.x, state.decoy.y - s.y);
      if (distToDecoy < 440) {
        s.distractedTimer = Math.max(s.distractedTimer, 0.5);
        s.dir = state.decoy.x >= s.x ? 1 : -1;
      }
    }
    if (s.distractedTimer > 0) {
      s.distractedTimer = Math.max(0, s.distractedTimer - dt);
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

  // ---------------- HAZARDS, FALLS & SUNSEEDS ----------------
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
      f.x = f.checkpointX;
      f.y = f.checkpointY;
      f.vx = 0;
      f.vy = 0;
      f.jumpBufferTimer = 0;
      f.jumpRising = false;
      f.dashTimer = 0;
      f.swingRopeId = null;
      f.swingRadius = 0;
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
      h.x = h.checkpointX;
      h.y = h.checkpointY;
      h.vx = 0;
      h.vy = 0;
      h.jumpBufferTimer = 0;
      h.jumpRising = false;
      h.jetpackActive = false;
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

  // ---------------- BANTER TRIGGERS ----------------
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

  // ---------------- PARTICLES & CAMERA ----------------
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 180 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  const camTarget = computeCameraTarget(
    f,
    h,
    state.worldWidth,
    state.worldHeight,
    getBossCameraRect(state.stageKind, state.pluginState),
  );
  const lerp = Math.min(1, dt * 6.5);
  state.camera.x += (camTarget.x - state.camera.x) * lerp;
  state.camera.y += (camTarget.y - state.camera.y) * lerp;
  state.camera.zoom += (camTarget.zoom - state.camera.zoom) * lerp;

  // ---------------- TWIN-KEY EXIT GATE ----------------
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
