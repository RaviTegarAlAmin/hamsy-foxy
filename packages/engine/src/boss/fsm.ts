import type { MechanicPluginStepContext } from "../props/plugin.js";
import type { CharacterId, GameState, Rect } from "../types.js";
import {
  evaluateBossExpose,
  evaluateBossStrike,
  getArenaFloorY,
} from "./contraptions.js";
import { getBossBlueprint } from "./registry.js";
import type {
  BossAttackSpec,
  BossBlueprint,
  BossPhaseBlueprint,
  BossRuntimeState,
  BossStagePropConfig,
} from "./types.js";

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function circleOverlapsRect(
  cx: number,
  cy: number,
  r: number,
  rect: Rect,
): boolean {
  const closestX = clamp(cx, rect.x, rect.x + rect.w);
  const closestY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

function getPhaseBlueprint(
  bp: BossBlueprint,
  phaseNum: number,
): BossPhaseBlueprint {
  return bp.phases.find((p) => p.phase === phaseNum) ?? bp.phases[0];
}

function getPhaseBaseY(
  phaseSpec: BossPhaseBlueprint,
  bp: BossBlueprint,
  deckY: number,
): number {
  const mode = phaseSpec.movementMode ?? "hover";
  if (mode === "ground_tread") {
    return deckY - bp.hitboxSize.h;
  }
  if (mode === "ceiling_rail") {
    return phaseSpec.ceilingRailY ?? Math.max(200, bp.hoverY - 80);
  }
  if (mode === "twin_pincer") {
    return bp.hoverY + 36;
  }
  return bp.hoverY;
}

function phaseUsesHoverBob(phaseSpec: BossPhaseBlueprint): boolean {
  const mode = phaseSpec.movementMode ?? "hover";
  return mode === "hover" || mode === "twin_pincer";
}

function getAttackSpec(
  phaseSpec: BossPhaseBlueprint,
  attackIndex: number,
): BossAttackSpec {
  if (phaseSpec.attacks.length === 0) {
    return {
      id: "fallback",
      kind: "radial_volley",
      telegraphSec: 0.85,
      activeSec: 1.0,
      cooldownSec: 0.7,
    };
  }
  const idx = ((attackIndex % phaseSpec.attacks.length) + phaseSpec.attacks.length) % phaseSpec.attacks.length;
  return phaseSpec.attacks[idx];
}

export function getArenaDeckY(
  state: GameState,
  config: BossStagePropConfig,
): number {
  for (const c of config.contraptions) {
    if (c.kind === "anvil_pad" || c.kind === "condenser_pad") {
      return c.y;
    }
  }
  const midY = config.arenaBounds.y + config.arenaBounds.h * 0.45;
  let bestY = config.arenaBounds.y + config.arenaBounds.h;
  for (const p of state.platforms) {
    if (p.kind === "tunnel_roof") continue;
    if (
      p.w >= 120 &&
      p.y >= midY &&
      p.y <= config.arenaBounds.y + config.arenaBounds.h - 4 &&
      p.x < config.arenaBounds.x + config.arenaBounds.w &&
      p.x + p.w > config.arenaBounds.x
    ) {
      if (p.y < bestY) bestY = p.y;
    }
  }
  return bestY;
}

export function ensureBossRuntime(state: GameState): BossRuntimeState | null {
  const raw = state.pluginState?.boss;
  if (!raw || typeof raw !== "object") return null;

  const candidate = raw as Partial<BossRuntimeState>;
  if (
    typeof candidate.bossId === "string" &&
    typeof candidate.hp === "number" &&
    typeof candidate.behavior === "string" &&
    typeof candidate.seq === "number" &&
    Array.isArray(candidate.contraptions)
  ) {
    return candidate as BossRuntimeState;
  }

  const cfg = raw as BossStagePropConfig;
  if (!cfg.bossId || !cfg.arenaBounds || !cfg.spawnPos) return null;

  const bp = getBossBlueprint(cfg.bossId);
  if (!bp) return null;

  const p1 = bp.phases[0];
  const firstAttack = p1 ? getAttackSpec(p1, 0) : null;

  const runtime: BossRuntimeState = {
    bossId: cfg.bossId,
    arenaBounds: { ...cfg.arenaBounds },
    spawnPos: { ...cfg.spawnPos },
    difficulty: cfg.difficulty ?? "normal",
    exitSealGateId: cfg.exitSealGateId,
    bonusSunseeds: cfg.bonusSunseeds ?? 5,
    contraptions: (cfg.contraptions ?? []).map((c) => ({ ...c })),
    hp: bp.maxHp,
    maxHp: bp.maxHp,
    phase: p1?.phase ?? 1,
    behavior: "intro",
    behaviorTimer: 1.2,
    attackIndex: 0,
    activeAttackKind: firstAttack?.kind ?? null,
    x: cfg.spawnPos.x,
    y: cfg.spawnPos.y,
    vx: 0,
    vy: 0,
    facing: -1,
    targetX: cfg.spawnPos.x,
    targetY: bp.hoverY,
    staggerTimer: 0,
    maxStaggerTimer: p1?.staggerDurationSec ?? 5.5,
    hudName: p1?.hudName ?? bp.displayName,
    hudGlitchTimer: 0,
    spriteVariant: p1?.spriteVariant ?? "aristocrat",
    resonanceShieldActive: p1?.exposeMode === "bird_counterweight",
    projectiles: [],
    drones: [],
    heartAcorns: [],
    winded: { foxy: 0, hamsy: 0 },
    tiltRad: 0,
    hoverPhase: 0,
    staggerStartX: cfg.spawnPos.x,
    staggerStartY: cfg.spawnPos.y,
    staggerTargetX: cfg.spawnPos.x,
    staggerTargetY: cfg.spawnPos.y,
    staggerFallTimer: 0,
    staggerFallDuration: 0.3,
    diveLocked: false,
    hitFlashTimer: 0,
    armorBurstTimer: 0,
    hitCount: 0,
    gramophoneActive: false,
    gramophoneTimer: 0,
    sealOpenProgress: 0,
    bonusAwarded: false,
    triggeredFlags: {},
    seq: 0,
  };

  state.pluginState = {
    ...(state.pluginState ?? {}),
    boss: runtime,
  };

  for (const ph of bp.phases) {
    if (ph.phase > runtime.phase) {
      for (const rId of ph.wakesBirdRopes ?? []) {
        const rope = state.birdRopes.find((r) => r.id === rId);
        if (rope) rope.unlocked = false;
      }
    }
  }

  return runtime;
}

function resetStrikeValves(
  state: GameState,
  runtime: BossRuntimeState,
): void {
  for (const c of runtime.contraptions) {
    if (c.kind !== "strike_trigger") continue;
    const v = state.valves.find((x) => x.id === c.valveId);
    if (v) {
      v.activated = false;
      v.progress = 0;
    }
  }
}

function resetBossPhaseOrFight(
  state: GameState,
  runtime: BossRuntimeState,
  bp: BossBlueprint,
): void {
  const hardMode = runtime.difficulty === "hard";
  if (hardMode) {
    const p1 = bp.phases[0];
    runtime.phase = p1?.phase ?? 1;
    runtime.hp = runtime.maxHp;
  }

  const targetPhase = getPhaseBlueprint(bp, runtime.phase);
  const firstAttack = getAttackSpec(targetPhase, 0);

  runtime.hudName = targetPhase.hudName;
  runtime.spriteVariant = targetPhase.spriteVariant;
  runtime.maxStaggerTimer = targetPhase.staggerDurationSec;
  runtime.resonanceShieldActive = targetPhase.exposeMode === "bird_counterweight";
  runtime.behavior = "telegraph";
  runtime.attackIndex = 0;
  runtime.activeAttackKind = firstAttack.kind;
  runtime.behaviorTimer = Math.max(0.7, firstAttack.telegraphSec);
  runtime.staggerTimer = 0;
  runtime.x = runtime.spawnPos.x;
  runtime.y = runtime.spawnPos.y;
  runtime.vx = 0;
  runtime.vy = 0;
  runtime.targetX = runtime.spawnPos.x;
  runtime.targetY = bp.hoverY;
  runtime.projectiles = [];
  runtime.drones = [];
  runtime.winded = { foxy: 0, hamsy: 0 };
  runtime.windedAnchors = undefined;
  runtime.tiltRad = 0;
  runtime.hoverPhase = 0;
  runtime.staggerStartX = runtime.spawnPos.x;
  runtime.staggerStartY = runtime.spawnPos.y;
  runtime.staggerTargetX = runtime.spawnPos.x;
  runtime.staggerTargetY = runtime.spawnPos.y;
  runtime.staggerFallTimer = 0;
  runtime.staggerFallDuration = 0.3;
  runtime.diveLocked = false;
  runtime.hitFlashTimer = 0;
  runtime.armorBurstTimer = 0;
  if (hardMode) {
    runtime.hitCount = 0;
  }
  runtime.triggeredFlags = {
    ...runtime.triggeredFlags,
    attackFired: false,
  };

  state.decoy = null;
  resetStrikeValves(state, runtime);

  for (const ph of bp.phases) {
    for (const rId of ph.wakesBirdRopes ?? []) {
      const rope = state.birdRopes.find((r) => r.id === rId);
      if (rope) rope.unlocked = ph.phase <= runtime.phase;
    }
  }

  const f = state.foxy;
  f.hearts = 3;
  f.invulnTimer = 1.5;
  f.x = f.checkpointX;
  f.y = f.checkpointY;
  f.vx = 0;
  f.vy = 0;
  f.dashTimer = 0;
  f.swingRopeId = null;
  f.swingRadius = 0;

  const h = state.hamsy;
  h.hearts = 3;
  h.invulnTimer = 1.5;
  h.x = h.checkpointX;
  h.y = h.checkpointY;
  h.vx = 0;
  h.vy = 0;
  h.jetpackActive = false;
  h.inWheelId = null;
}

export function handleBossArenaHazardHit(
  state: GameState,
  who: CharacterId,
  reason: string,
): boolean {
  if (state.stageKind !== "boss") return false;
  const runtime = ensureBossRuntime(state);
  if (!runtime) return false;
  const bp = getBossBlueprint(runtime.bossId);
  if (!bp) return false;

  const p = who === "foxy" ? state.foxy : state.hamsy;
  const otherId: CharacterId = who === "foxy" ? "hamsy" : "foxy";
  const other = otherId === "foxy" ? state.foxy : state.hamsy;

  if (runtime.behavior === "defeated") {
    if (reason === "pit_fall") {
      p.x = p.checkpointX;
      p.y = p.checkpointY;
      p.vx = 0;
      p.vy = 0;
    }
    return true;
  }

  if (runtime.winded[who] > 0 || p.invulnTimer > 0) {
    if (reason === "pit_fall") {
      p.x = p.checkpointX;
      p.y = p.checkpointY;
      p.vx = 0;
      p.vy = 0;
    }
    return true;
  }

  p.hearts = Math.max(0, p.hearts - 1);
  p.invulnTimer = 1.5;
  if (who === "foxy") {
    state.foxy.dashTimer = 0;
    state.foxy.swingRopeId = null;
    state.foxy.swingRadius = 0;
  } else {
    state.hamsy.jetpackActive = false;
    state.hamsy.inWheelId = null;
  }

  if (reason === "pit_fall") {
    p.x = p.checkpointX;
    p.y = p.checkpointY;
    p.vx = 0;
    p.vy = 0;
  } else {
    const bossCx = runtime.x + bp.hitboxSize.w / 2;
    const pCx = p.x + p.w / 2;
    const dir = pCx >= bossCx ? 1 : -1;
    p.vx = dir * 190;
    p.vy = -210;
  }

  if (p.hearts <= 0) {
    const partnerAlive = other.hearts > 0 && runtime.winded[otherId] <= 0;
    if (partnerAlive) {
      runtime.winded[who] = 8.0;
      p.vx = 0;
      p.vy = 0;
      runtime.windedAnchors = {
        ...(runtime.windedAnchors ?? {}),
        [who]: { x: p.x, y: p.y, vy: 0, grounded: false },
      };
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI) / 4;
        state.particles.push({
          x: p.x + p.w / 2,
          y: p.y + p.h / 2,
          vx: Math.cos(a) * 65,
          vy: Math.sin(a) * 65 - 30,
          life: 0.45,
          maxLife: 0.45,
          color: "#4fb8c9",
          size: 3,
        });
      }
    } else {
      resetBossPhaseOrFight(state, runtime, bp);
    }
  }

  return true;
}

function clampBossToArenaAndFloor(
  state: GameState,
  runtime: BossRuntimeState,
  bp: BossBlueprint,
): void {
  const minX = runtime.arenaBounds.x;
  const maxX = Math.max(
    minX,
    runtime.arenaBounds.x + runtime.arenaBounds.w - bp.hitboxSize.w,
  );
  if (runtime.x < minX) {
    runtime.x = minX;
    if (runtime.vx < 0) runtime.vx = 0;
  } else if (runtime.x > maxX) {
    runtime.x = maxX;
    if (runtime.vx > 0) runtime.vx = 0;
  }

  const minY = runtime.arenaBounds.y;
  const floorY = getArenaFloorY(
    state,
    runtime,
    runtime.x + bp.hitboxSize.w / 2,
    runtime.y + bp.hitboxSize.h - 10,
    bp.hitboxSize.w,
  );
  const maxY = Math.max(minY, floorY - bp.hitboxSize.h);
  if (runtime.y > maxY) {
    runtime.y = maxY;
    if (runtime.vy > 0) runtime.vy = 0;
  } else if (runtime.y < minY) {
    runtime.y = minY;
    if (runtime.vy < 0) runtime.vy = 0;
  }
}

function updateBossTilt(
  runtime: BossRuntimeState,
  bp: BossBlueprint,
  dt: number,
): void {
  const maxTilt = bp.maxTiltRad ?? 0.22;
  const targetTilt = clamp((runtime.vx / 320) * maxTilt, -maxTilt, maxTilt);
  runtime.tiltRad = clamp(
    (runtime.tiltRad ?? 0) +
      (targetTilt - (runtime.tiltRad ?? 0)) * Math.min(1, dt * 10),
    -maxTilt,
    maxTilt,
  );
}

function updateBossFacingTowardPlayer(
  state: GameState,
  runtime: BossRuntimeState,
  bp: BossBlueprint,
): void {
  const bossCx = runtime.x + bp.hitboxSize.w / 2;
  const f = state.foxy;
  const h = state.hamsy;
  const fActive = f.hearts > 0 && runtime.winded.foxy <= 0;
  const hActive = h.hearts > 0 && runtime.winded.hamsy <= 0;
  const fCx = f.x + f.w / 2;
  const hCx = h.x + h.w / 2;
  let playerCx: number;
  if (fActive && !hActive) playerCx = fCx;
  else if (hActive && !fActive) playerCx = hCx;
  else playerCx = Math.abs(fCx - bossCx) <= Math.abs(hCx - bossCx) ? fCx : hCx;
  runtime.facing = playerCx >= bossCx ? 1 : -1;
}

function steerBossSpring(
  state: GameState,
  runtime: BossRuntimeState,
  bp: BossBlueprint,
  tx: number,
  ty: number,
  maxSpeed: number,
  dt: number,
  applyBob = true,
): void {
  const stiffness = bp.springStiffness ?? 42;
  const damping = bp.springDamping ?? 8.5;
  const bobAmp = bp.hoverBobAmp ?? 7;
  const goalY = applyBob ? ty + Math.sin(runtime.hoverPhase) * bobAmp : ty;

  const ax = (tx - runtime.x) * stiffness - runtime.vx * damping;
  const ay = (goalY - runtime.y) * stiffness - runtime.vy * damping;
  runtime.vx += ax * dt;
  runtime.vy += ay * dt;

  const speed = Math.hypot(runtime.vx, runtime.vy);
  if (speed > maxSpeed && speed > 0) {
    const scale = maxSpeed / speed;
    runtime.vx *= scale;
    runtime.vy *= scale;
  }

  runtime.x += runtime.vx * dt;
  runtime.y += runtime.vy * dt;

  updateBossTilt(runtime, bp, dt);
  clampBossToArenaAndFloor(state, runtime, bp);
}

function diveBossStraight(
  state: GameState,
  runtime: BossRuntimeState,
  bp: BossBlueprint,
  tx: number,
  ty: number,
  diveSpeed: number,
  dt: number,
): void {
  const dx = tx - runtime.x;
  const dy = ty - runtime.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= 2) {
    runtime.x = tx;
    runtime.y = ty;
    runtime.vx = 0;
    runtime.vy = 0;
  } else {
    const step = Math.min(dist, diveSpeed * dt);
    runtime.vx = (dx / dist) * diveSpeed;
    runtime.vy = (dy / dist) * diveSpeed;
    runtime.x += (dx / dist) * step;
    runtime.y += (dy / dist) * step;
  }
  if (Math.abs(dx) > 4) {
    runtime.facing = dx >= 0 ? 1 : -1;
  }
  updateBossTilt(runtime, bp, dt);
  clampBossToArenaAndFloor(state, runtime, bp);
}

function enterStaggerFall(
  ctx: MechanicPluginStepContext,
  runtime: BossRuntimeState,
  bp: BossBlueprint,
  lockX: number | undefined,
  lockY: number | undefined,
): void {
  const { state } = ctx;
  runtime.projectiles = [];
  runtime.drones = [];
  runtime.behavior = "stagger_fall";
  runtime.vx = 0;
  runtime.vy = 0;
  runtime.diveLocked = false;
  runtime.resonanceShieldActive = false;
  runtime.triggeredFlags.attackFired = false;

  const targetX = clamp(
    lockX ?? runtime.x,
    runtime.arenaBounds.x,
    Math.max(
      runtime.arenaBounds.x,
      runtime.arenaBounds.x + runtime.arenaBounds.w - bp.hitboxSize.w,
    ),
  );
  const floorY =
    lockY ??
    getArenaFloorY(
      state,
      runtime,
      targetX + bp.hitboxSize.w / 2,
      runtime.y,
      bp.hitboxSize.w,
    );
  const targetY = floorY - bp.hitboxSize.h;

  runtime.staggerStartX = runtime.x;
  runtime.staggerStartY = runtime.y;
  runtime.staggerTargetX = targetX;
  runtime.staggerTargetY = targetY;
  runtime.staggerFallTimer = 0;
  runtime.staggerFallDuration = clamp(
    Math.hypot(targetX - runtime.x, targetY - runtime.y) / 900,
    0.28,
    0.40,
  );
  runtime.behaviorTimer = runtime.staggerFallDuration;
}

function enterVulnerable(
  ctx: MechanicPluginStepContext,
  runtime: BossRuntimeState,
  bp: BossBlueprint,
  phaseSpec: BossPhaseBlueprint,
): void {
  runtime.behavior = "vulnerable";
  runtime.x = runtime.staggerTargetX;
  runtime.y = runtime.staggerTargetY;
  runtime.vx = 0;
  runtime.vy = 0;
  runtime.tiltRad = 0;
  runtime.staggerTimer = phaseSpec.staggerDurationSec;
  runtime.maxStaggerTimer = phaseSpec.staggerDurationSec;
  runtime.behaviorTimer = phaseSpec.staggerDurationSec;
  runtime.resonanceShieldActive = false;
  runtime.triggeredFlags.attackFired = false;

  const flagKey = `expose_banter_${phaseSpec.phase}`;
  if (phaseSpec.onExposeBanter && !runtime.triggeredFlags[flagKey]) {
    runtime.triggeredFlags[flagKey] = true;
    for (const item of phaseSpec.onExposeBanter) {
      ctx.enqueueBanter({ ...item, priority: "boss" });
    }
  }

  ctx.emitParticles(
    runtime.x + bp.hitboxSize.w / 2,
    runtime.y + bp.hitboxSize.h / 2,
    14,
    "#ffe45c",
    120,
    -80,
  );
}

function stepWindedAndHearts(
  ctx: MechanicPluginStepContext,
  runtime: BossRuntimeState,
  bp: BossBlueprint,
): boolean {
  const { state, dt } = ctx;
  const f = state.foxy;
  const h = state.hamsy;

  const players: Array<{
    id: CharacterId;
    otherId: CharacterId;
    p: typeof f | typeof h;
    other: typeof f | typeof h;
  }> = [
    { id: "foxy", otherId: "hamsy", p: f, other: h },
    { id: "hamsy", otherId: "foxy", p: h, other: f },
  ];

  // 1. Floor-settle winded heroes and check partner bubble revival
  for (const { id, otherId, p, other } of players) {
    if (runtime.winded[id] <= 0) continue;

    const anchor = runtime.windedAnchors?.[id];
    if (anchor) {
      if (!anchor.grounded) {
        const nextVy = Math.min(560, (anchor.vy ?? 0) + 960 * dt);
        const prevBottom = anchor.y + p.h;
        let nextY = anchor.y + nextVy * dt;
        let floorY = runtime.arenaBounds.y + runtime.arenaBounds.h;

        const pLeft = anchor.x;
        const pRight = anchor.x + p.w;
        for (const plat of state.platforms) {
          if (
            plat.x + plat.w > pLeft &&
            plat.x < pRight &&
            plat.y >= prevBottom - 4
          ) {
            if (plat.y < floorY) floorY = plat.y;
          }
        }
        for (const b of state.gearBridges) {
          if (b.progress > 0.55) {
            const bw = b.w * b.progress;
            if (b.x + bw > pLeft && b.x < pRight && b.y >= prevBottom - 4) {
              if (b.y < floorY) floorY = b.y;
            }
          }
        }

        if (nextY + p.h >= floorY) {
          nextY = floorY - p.h;
          anchor.vy = 0;
          anchor.grounded = true;
        } else {
          anchor.vy = nextVy;
        }
        anchor.y = nextY;
      }
      p.x = anchor.x;
      p.y = anchor.y;
    }
    p.vx = 0;
    p.vy = 0;
    if (id === "foxy") {
      f.dashTimer = 0;
      f.swingRopeId = null;
      f.swingRadius = 0;
    } else {
      h.jetpackActive = false;
      h.inWheelId = null;
    }

    const partnerAlive = other.hearts > 0 && runtime.winded[otherId] <= 0;
    if (partnerAlive) {
      const dist = Math.hypot(
        p.x + p.w / 2 - (other.x + other.w / 2),
        p.y + p.h / 2 - (other.y + other.h / 2),
      );
      if (dist <= 38) {
        p.hearts = 1;
        p.invulnTimer = 1.5;
        runtime.winded[id] = 0;
        if (runtime.windedAnchors) {
          delete runtime.windedAnchors[id];
        }
        ctx.emitParticles(
          p.x + p.w / 2,
          p.y + p.h / 2,
          16,
          "#52e3a8",
          110,
          -70,
        );
      }
    }
  }

  // 2. Decrement active winded timers and check timeout / both-down reset
  let resetNeeded = false;
  for (const { id } of players) {
    if (runtime.winded[id] > 0) {
      runtime.winded[id] = Math.max(0, runtime.winded[id] - dt);
      if (runtime.winded[id] <= 0) {
        resetNeeded = true;
      }
    }
  }

  const foxyDown = f.hearts <= 0 || runtime.winded.foxy > 0;
  const hamsyDown = h.hearts <= 0 || runtime.winded.hamsy > 0;
  if (foxyDown && hamsyDown) {
    resetNeeded = true;
  }

  if (resetNeeded) {
    resetBossPhaseOrFight(state, runtime, bp);
    return true;
  }

  // 3. Heart-Acorn pickups
  for (const acorn of runtime.heartAcorns) {
    if (acorn.collected) continue;
    const box: Rect = { x: acorn.x - 12, y: acorn.y - 12, w: 24, h: 24 };
    if (rectsOverlap(f, box) && f.hearts < 3) {
      f.hearts = Math.min(3, f.hearts + 1);
      acorn.collected = true;
      ctx.emitParticles(acorn.x, acorn.y, 12, "#ffe45c", 90, -60);
    } else if (rectsOverlap(h, box) && h.hearts < 3) {
      h.hearts = Math.min(3, h.hearts + 1);
      acorn.collected = true;
      ctx.emitParticles(acorn.x, acorn.y, 12, "#ffe45c", 90, -60);
    }
  }

  return false;
}

function stepProjectilesAndDrones(
  ctx: MechanicPluginStepContext,
  runtime: BossRuntimeState,
  bp: BossBlueprint,
  deckY: number,
): void {
  const { state, dt } = ctx;
  const f = state.foxy;
  const h = state.hamsy;
  const bounds = runtime.arenaBounds;

  const remainingProj = [];
  for (const proj of runtime.projectiles) {
    proj.x += proj.vx * dt;
    if (proj.kind === "saw_gear") {
      const floorSawY = deckY - 22;
      if (proj.y < floorSawY) {
        proj.vy = Math.min(480, Math.max(220, proj.vy) + 360 * dt);
        proj.y = Math.min(floorSawY, proj.y + proj.vy * dt);
        if (proj.y >= floorSawY) {
          proj.vy = 0;
        }
      } else {
        proj.y += proj.vy * dt;
      }
    } else {
      proj.y += proj.vy * dt;
    }
    proj.life -= dt;
    if (
      proj.life <= 0 ||
      proj.x < bounds.x - 40 ||
      proj.x > bounds.x + bounds.w + 40 ||
      proj.y > bounds.y + bounds.h + 40
    ) {
      continue;
    }

    if (
      f.dashTimer <= 0 &&
      runtime.winded.foxy <= 0 &&
      circleOverlapsRect(proj.x, proj.y, proj.r, f)
    ) {
      ctx.hurtPlayer("foxy", "boss_attack");
    }

    const hamsyInUnderpass = proj.kind === "saw_gear" && h.y >= deckY - 4;
    if (
      !hamsyInUnderpass &&
      runtime.winded.hamsy <= 0 &&
      circleOverlapsRect(proj.x, proj.y, proj.r, h)
    ) {
      ctx.hurtPlayer("hamsy", "boss_attack");
    }

    remainingProj.push(proj);
  }
  runtime.projectiles = remainingProj;

  const remainingDrones = [];
  for (const d of runtime.drones) {
    d.life -= dt;
    if (d.life <= 0) continue;

    const targetDroneY = deckY - 34;
    if (d.y < targetDroneY) {
      d.y = Math.min(targetDroneY, d.y + 220 * dt);
    } else if (d.y > targetDroneY) {
      d.y = Math.max(targetDroneY, d.y - 220 * dt);
    }

    if (state.decoy) {
      const distToDecoy = Math.hypot(state.decoy.x - d.x, state.decoy.y - d.y);
      if (distToDecoy <= 260) {
        d.distractedTimer = 1.5;
        d.targetX = state.decoy.x + 8;
      }
    }

    if (d.distractedTimer > 0) {
      d.distractedTimer = Math.max(0, d.distractedTimer - dt);
      const dx = d.targetX - d.x;
      if (Math.abs(dx) > 6) {
        d.vx = Math.sign(dx) * 75;
        d.x += d.vx * dt;
      } else {
        d.vx = 0;
      }
    } else {
      const fDist = Math.abs(f.x + f.w / 2 - d.x);
      const hDist = Math.abs(h.x + h.w / 2 - d.x);
      const targetHero = fDist <= hDist ? f : h;
      const targetCx = targetHero.x + targetHero.w / 2;
      const dx = targetCx - d.x;
      d.vx = Math.abs(dx) > 4 ? Math.sign(dx) * 110 : 0;
      d.x = clamp(d.x + d.vx * dt, bounds.x + 16, bounds.x + bounds.w - 16);

      const droneBox: Rect = { x: d.x - 12, y: d.y - 10, w: 24, h: 20 };
      if (
        f.dashTimer <= 0 &&
        runtime.winded.foxy <= 0 &&
        rectsOverlap(f, droneBox)
      ) {
        ctx.hurtPlayer("foxy", "boss_attack");
      }
      if (runtime.winded.hamsy <= 0 && rectsOverlap(h, droneBox)) {
        ctx.hurtPlayer("hamsy", "boss_attack");
      }
    }

    remainingDrones.push(d);
  }
  runtime.drones = remainingDrones;

  // Active boss body contact hazard during attack
  if (runtime.behavior === "attack") {
    const bossRect: Rect = {
      x: runtime.x + 6,
      y: runtime.y + 6,
      w: Math.max(16, bp.hitboxSize.w - 12),
      h: Math.max(16, bp.hitboxSize.h - 12),
    };
    if (
      f.dashTimer <= 0 &&
      runtime.winded.foxy <= 0 &&
      rectsOverlap(f, bossRect)
    ) {
      ctx.hurtPlayer("foxy", "boss_attack");
    }
    if (runtime.winded.hamsy <= 0 && rectsOverlap(h, bossRect)) {
      ctx.hurtPlayer("hamsy", "boss_attack");
    }
  }
}

function fireAttack(
  runtime: BossRuntimeState,
  bp: BossBlueprint,
  phaseSpec: BossPhaseBlueprint,
  attack: BossAttackSpec,
  deckY: number,
): void {
  const speedScale = attack.speedScale ?? 1;
  const bossCx = runtime.x + bp.hitboxSize.w / 2;
  const bossCy = runtime.y + bp.hitboxSize.h / 2;
  const arenaCx = runtime.arenaBounds.x + runtime.arenaBounds.w / 2;
  const mode = phaseSpec.movementMode ?? "hover";

  if (attack.kind === "radial_volley") {
    const count = 5;
    for (let i = 0; i < count; i += 1) {
      // Grounded tread-crusher vents a rising slag fan from its furnace stacks;
      // ceiling-rail crawler & hovering bosses rain downward volleys.
      const angle =
        mode === "ground_tread"
          ? -Math.PI * (0.18 + (i / (count - 1)) * 0.64)
          : Math.PI * (0.2 + (i / (count - 1)) * 0.6);
      const speed = (mode === "ground_tread" ? 195 : 210) * speedScale;
      runtime.seq += 1;
      runtime.projectiles.push({
        id: `feather-${runtime.seq}`,
        kind: "feather",
        x: bossCx,
        y: mode === "ground_tread" ? runtime.y + 10 : bossCy + 8,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 7,
        life: 3.2,
      });
    }
  } else if (attack.kind === "saw_gear_wave") {
    const dir = bossCx <= arenaCx ? 1 : -1;
    runtime.facing = dir;
    runtime.seq += 1;
    const spawnY = Math.min(bossCy + 10, deckY - 22);
    runtime.projectiles.push({
      id: `saw-${runtime.seq}`,
      kind: "saw_gear",
      x: bossCx + dir * 20,
      y: spawnY,
      vx: dir * 235 * speedScale,
      vy: spawnY < deckY - 22 ? 220 * speedScale : 0,
      r: 12,
      life: 4.5,
    });
  } else if (attack.kind === "dual_shockwave") {
    for (const dir of [-1, 1] as const) {
      runtime.seq += 1;
      runtime.projectiles.push({
        id: `shock-${runtime.seq}`,
        kind: "shockwave",
        x: bossCx + dir * 20,
        y: deckY - 14,
        vx: dir * 250 * speedScale,
        vy: 0,
        r: 11,
        life: 3.2,
      });
    }
  } else if (attack.kind === "drone_summon") {
    if (runtime.drones.length < 2) {
      runtime.seq += 1;
      runtime.drones.push({
        id: `drone-${runtime.seq}`,
        x: clamp(
          bossCx,
          runtime.arenaBounds.x + 36,
          runtime.arenaBounds.x + runtime.arenaBounds.w - 36,
        ),
        y: bossCy,
        vx: 0,
        targetX: bossCx,
        life: 7.0,
        distractedTimer: 0,
      });
    }
  }
}

export function stepBossEncounter(ctx: MechanicPluginStepContext): void {
  const { state, dt } = ctx;
  const runtime = ensureBossRuntime(state);
  if (!runtime) return;

  const bp = getBossBlueprint(runtime.bossId);
  if (!bp) return;

  if (runtime.hudGlitchTimer > 0) {
    runtime.hudGlitchTimer = Math.max(0, runtime.hudGlitchTimer - dt);
  }
  if ((runtime.hitFlashTimer ?? 0) > 0) {
    runtime.hitFlashTimer = Math.max(0, runtime.hitFlashTimer - dt);
  }
  if ((runtime.armorBurstTimer ?? 0) > 0) {
    runtime.armorBurstTimer = Math.max(0, runtime.armorBurstTimer - dt);
  }
  runtime.hoverPhase =
    (runtime.hoverPhase ?? 0) + dt * (bp.hoverBobFreq ?? 2.8);

  const didReset = stepWindedAndHearts(ctx, runtime, bp);
  if (didReset) {
    runtime.seq += 1;
    return;
  }

  const phaseSpec = getPhaseBlueprint(bp, runtime.phase);
  const deckY = getArenaDeckY(state, runtime);
  const arenaCx = runtime.arenaBounds.x + runtime.arenaBounds.w / 2;
  const hitbox = bp.hitboxSize;
  const movementMode = phaseSpec.movementMode ?? "hover";
  const baseY = getPhaseBaseY(phaseSpec, bp, deckY);
  const useBob = phaseUsesHoverBob(phaseSpec);

  if (runtime.behavior === "defeated") {
    runtime.gramophoneTimer += dt;
    runtime.sealOpenProgress = Math.min(1, runtime.sealOpenProgress + dt * 1.4);
    const gateId = runtime.exitSealGateId ?? "boss-exit-seal";
    const gate = state.brassGates.find((g) => g.id === gateId);
    if (gate) {
      gate.open = true;
      gate.openProgress = runtime.sealOpenProgress;
    }
    runtime.seq += 1;
    return;
  }

  stepProjectilesAndDrones(ctx, runtime, bp, deckY);

  // Pull boss gently toward active condenser pad when plate is pressed
  const pullTowardCondenser = (): void => {
    if (phaseSpec.exposeMode !== "condenser_grounding") return;
    for (const c of runtime.contraptions) {
      if (c.kind !== "condenser_pad") continue;
      const plate = state.plates.find((p) => p.id === c.plateId);
      if (plate?.pressed) {
        const tx = c.x + c.w / 2 - hitbox.w / 2;
        const dx = tx - runtime.x;
        if (Math.abs(dx) > 4) {
          runtime.x += Math.sign(dx) * Math.min(Math.abs(dx), 180 * dt);
        }
        break;
      }
    }
  };

  if (runtime.behavior === "intro") {
    if (!runtime.triggeredFlags.introQueued) {
      runtime.triggeredFlags.introQueued = true;
      for (const item of bp.introBanter) {
        ctx.enqueueBanter({ ...item, priority: "boss" });
      }
    }
    steerBossSpring(state, runtime, bp, runtime.spawnPos.x, baseY, 150, dt, useBob);
    updateBossFacingTowardPlayer(state, runtime, bp);
    runtime.behaviorTimer -= dt;
    evaluateBossStrike(state, runtime, runtime, phaseSpec, dt);
    if (runtime.behaviorTimer <= 0) {
      const firstAttack = getAttackSpec(phaseSpec, 0);
      runtime.attackIndex = 0;
      runtime.activeAttackKind = firstAttack.kind;
      runtime.diveLocked = false;
      runtime.behavior = "telegraph";
      runtime.behaviorTimer = Math.max(0.7, firstAttack.telegraphSec);
    }
  } else if (runtime.behavior === "telegraph") {
    const attack = getAttackSpec(phaseSpec, runtime.attackIndex);
    const diveLockSec = bp.diveLockSec ?? 0.25;

    if (!runtime.diveLocked) {
      // Decoy lure locks searchlight_dive onto baited anvil_pad!
      let decoyBaited = false;
      if (phaseSpec.exposeMode === "decoy_anvil" && state.decoy) {
        const decoyCx = state.decoy.x + 8;
        const decoyCy = state.decoy.y + 9;
        for (const c of runtime.contraptions) {
          if (c.kind !== "anvil_pad") continue;
          const padCx = c.x + c.w / 2;
          if (
            Math.abs(decoyCx - padCx) <= c.w / 2 + 28 &&
            Math.abs(decoyCy - c.y) <= 44
          ) {
            runtime.activeAttackKind = "searchlight_dive";
            runtime.targetX = padCx - hitbox.w / 2;
            runtime.targetY = c.y - hitbox.h;
            decoyBaited = true;
            break;
          }
        }
      }

      const preKind = runtime.activeAttackKind ?? attack.kind;
      if (!decoyBaited) {
        if (preKind === "searchlight_dive") {
          const fCx = state.foxy.x + state.foxy.w / 2;
          runtime.targetX = clamp(
            fCx - hitbox.w / 2,
            runtime.arenaBounds.x + 24,
            runtime.arenaBounds.x + runtime.arenaBounds.w - hitbox.w - 24,
          );
          runtime.targetY = deckY - hitbox.h;
        } else if (preKind === "saw_gear_wave") {
          const sideX =
            runtime.x + hitbox.w / 2 <= arenaCx
              ? runtime.arenaBounds.x + 48
              : runtime.arenaBounds.x + runtime.arenaBounds.w - hitbox.w - 48;
          runtime.targetX = sideX;
          runtime.targetY = movementMode === "ceiling_rail" ? baseY : baseY + 18;
        } else {
          runtime.targetX = arenaCx - hitbox.w / 2;
          runtime.targetY = baseY;
        }
      }

      if (preKind === "searchlight_dive" && runtime.behaviorTimer <= diveLockSec) {
        runtime.diveLocked = true;
      }
    }

    const kind = runtime.activeAttackKind ?? attack.kind;
    let telegraphTargetX = runtime.targetX;
    let telegraphTargetY = kind === "searchlight_dive" ? baseY : runtime.targetY;
    if (movementMode === "ground_tread" && kind === "searchlight_dive") {
      // Hold a visible steam-vent wind-up standoff before tread-charging across the floor
      const standoffDir = runtime.targetX + hitbox.w / 2 < arenaCx ? 1 : -1;
      telegraphTargetX = clamp(
        runtime.targetX + standoffDir * 150,
        runtime.arenaBounds.x + 24,
        runtime.arenaBounds.x + runtime.arenaBounds.w - hitbox.w - 24,
      );
      telegraphTargetY = deckY - hitbox.h;
    } else if (movementMode === "ceiling_rail") {
      telegraphTargetY = baseY;
    }
    steerBossSpring(
      state,
      runtime,
      bp,
      telegraphTargetX,
      telegraphTargetY,
      210,
      dt,
      useBob,
    );
    pullTowardCondenser();
    clampBossToArenaAndFloor(state, runtime, bp);
    if (kind === "saw_gear_wave") {
      const bossCx = runtime.x + hitbox.w / 2;
      runtime.facing = bossCx <= arenaCx ? 1 : -1;
    } else {
      updateBossFacingTowardPlayer(state, runtime, bp);
    }
    evaluateBossStrike(state, runtime, runtime, phaseSpec, dt);

    const exposeRes = evaluateBossExpose(state, runtime, runtime, phaseSpec);
    if (exposeRes.exposed) {
      enterStaggerFall(ctx, runtime, bp, exposeRes.lockX, exposeRes.lockY);
    } else {
      runtime.behaviorTimer -= dt;
      if (runtime.behaviorTimer <= 0) {
        const resolvedAttack =
          runtime.activeAttackKind && runtime.activeAttackKind !== attack.kind
            ? (phaseSpec.attacks.find(
                (a) => a.kind === runtime.activeAttackKind,
              ) ?? attack)
            : attack;
        runtime.behavior = "attack";
        runtime.behaviorTimer = Math.max(
          0.4,
          resolvedAttack.kind === "searchlight_dive"
            ? Math.max(1.25, resolvedAttack.activeSec)
            : resolvedAttack.activeSec,
        );
        runtime.triggeredFlags.attackFired = false;
      }
    }
  } else if (runtime.behavior === "attack") {
    const attack = getAttackSpec(phaseSpec, runtime.attackIndex);
    const kind = runtime.activeAttackKind ?? attack.kind;
    const speedScale = attack.speedScale ?? 1;

    if (kind === "searchlight_dive") {
      const diveSpeed = (bp.diveSpeed ?? 520) * speedScale;
      diveBossStraight(
        state,
        runtime,
        bp,
        runtime.targetX,
        runtime.targetY,
        diveSpeed,
        dt,
      );
    } else if (kind === "dual_shockwave") {
      steerBossSpring(
        state,
        runtime,
        bp,
        runtime.targetX,
        deckY - hitbox.h,
        300 * speedScale,
        dt,
        false,
      );
      if (
        !runtime.triggeredFlags.attackFired &&
        Math.abs(runtime.y - (deckY - hitbox.h)) <= 12
      ) {
        runtime.triggeredFlags.attackFired = true;
        fireAttack(runtime, bp, phaseSpec, { ...attack, kind }, deckY);
      }
    } else {
      if (!runtime.triggeredFlags.attackFired) {
        runtime.triggeredFlags.attackFired = true;
        fireAttack(runtime, bp, phaseSpec, { ...attack, kind }, deckY);
      }
      steerBossSpring(
        state,
        runtime,
        bp,
        runtime.targetX,
        movementMode === "ceiling_rail" ? baseY : runtime.targetY,
        180,
        dt,
        useBob,
      );
    }

    pullTowardCondenser();
    clampBossToArenaAndFloor(state, runtime, bp);
    evaluateBossStrike(state, runtime, runtime, phaseSpec, dt);

    const exposeRes = evaluateBossExpose(state, runtime, runtime, phaseSpec);
    if (exposeRes.exposed) {
      enterStaggerFall(ctx, runtime, bp, exposeRes.lockX, exposeRes.lockY);
    } else {
      runtime.behaviorTimer -= dt;
      if (runtime.behaviorTimer <= 0) {
        if (kind === "dual_shockwave" && !runtime.triggeredFlags.attackFired) {
          runtime.triggeredFlags.attackFired = true;
          fireAttack(runtime, bp, phaseSpec, { ...attack, kind }, deckY);
        }
        runtime.diveLocked = false;
        runtime.behavior = "recovering";
        runtime.behaviorTimer = Math.max(0.3, attack.cooldownSec);
        runtime.triggeredFlags.attackFired = false;
      }
    }
  } else if (runtime.behavior === "stagger_fall") {
    runtime.staggerFallTimer += dt;
    const dur = Math.max(0.01, runtime.staggerFallDuration || 0.3);
    const t = clamp(runtime.staggerFallTimer / dur, 0, 1);
    const prevX = runtime.x;
    const prevY = runtime.y;
    runtime.x =
      runtime.staggerStartX + (runtime.staggerTargetX - runtime.staggerStartX) * t;
    const baseY =
      runtime.staggerStartY + (runtime.staggerTargetY - runtime.staggerStartY) * t;
    runtime.y = baseY - Math.sin(t * Math.PI) * 28;
    runtime.vx = dt > 0 ? (runtime.x - prevX) / dt : 0;
    runtime.vy = dt > 0 ? (runtime.y - prevY) / dt : 0;
    const maxTilt = bp.maxTiltRad ?? 0.22;
    const targetTilt = clamp((runtime.vx / 320) * maxTilt, -maxTilt, maxTilt);
    runtime.tiltRad = clamp(
      (runtime.tiltRad ?? 0) +
        (targetTilt - (runtime.tiltRad ?? 0)) * Math.min(1, dt * 12),
      -maxTilt,
      maxTilt,
    );
    runtime.behaviorTimer = Math.max(0, dur - runtime.staggerFallTimer);

    evaluateBossStrike(state, runtime, runtime, phaseSpec, dt);

    if (t >= 1) {
      enterVulnerable(ctx, runtime, bp, phaseSpec);
    }
  } else if (runtime.behavior === "recovering") {
    steerBossSpring(state, runtime, bp, arenaCx - hitbox.w / 2, baseY, 195, dt, useBob);
    pullTowardCondenser();
    clampBossToArenaAndFloor(state, runtime, bp);
    updateBossFacingTowardPlayer(state, runtime, bp);
    evaluateBossStrike(state, runtime, runtime, phaseSpec, dt);

    const exposeRes = evaluateBossExpose(state, runtime, runtime, phaseSpec);
    if (exposeRes.exposed) {
      enterStaggerFall(ctx, runtime, bp, exposeRes.lockX, exposeRes.lockY);
    } else {
      runtime.behaviorTimer -= dt;
      if (runtime.behaviorTimer <= 0) {
        runtime.attackIndex =
          (runtime.attackIndex + 1) % Math.max(1, phaseSpec.attacks.length);
        const nextAttack = getAttackSpec(phaseSpec, runtime.attackIndex);
        runtime.activeAttackKind = nextAttack.kind;
        runtime.diveLocked = false;
        runtime.behavior = "telegraph";
        runtime.behaviorTimer = Math.max(0.7, nextAttack.telegraphSec);
      }
    }
  } else if (runtime.behavior === "vulnerable") {
    runtime.vx = 0;
    runtime.vy = 0;
    runtime.tiltRad = 0;
    runtime.staggerTimer = Math.max(0, runtime.staggerTimer - dt);
    runtime.behaviorTimer = runtime.staggerTimer;

    const strikeRes = evaluateBossStrike(state, runtime, runtime, phaseSpec, dt);
    if (strikeRes.struck) {
      runtime.hp = Math.max(0, runtime.hp - 1);
      runtime.hitFlashTimer = 0.24;
      runtime.armorBurstTimer = 0.55;
      runtime.hitCount = (runtime.hitCount ?? 0) + 1;
      runtime.projectiles = [];
      runtime.drones = [];
      state.hitstopTimer = 0.08;

      const burstX = runtime.x + hitbox.w / 2;
      const burstY = runtime.y + hitbox.h / 2;
      ctx.emitParticles(burstX, burstY, 22, "#ff6624", 150, -100);
      ctx.emitParticles(burstX, burstY, 14, "#e3b254", 180, -120);
      ctx.emitParticles(burstX, burstY, 12, "#f0e6d2", 160, -90);

      if (runtime.hp > 0) {
        runtime.phase = Math.min(bp.phases.length, runtime.phase + 1);
        const nextPhase = getPhaseBlueprint(bp, runtime.phase);
        runtime.hudName = nextPhase.hudName;
        if (nextPhase.hudGlitch) {
          runtime.hudGlitchTimer = 1.6;
        }
        runtime.spriteVariant = nextPhase.spriteVariant;
        runtime.maxStaggerTimer = nextPhase.staggerDurationSec;
        runtime.resonanceShieldActive =
          nextPhase.exposeMode === "bird_counterweight";

        if (nextPhase.dropHeartAcorn || phaseSpec.dropHeartAcorn) {
          runtime.seq += 1;
          runtime.heartAcorns.push({
            id: `heart-acorn-${runtime.seq}`,
            x: arenaCx,
            y: deckY - 22,
            collected: false,
          });
        }

        for (const ropeId of nextPhase.wakesBirdRopes ?? []) {
          const rope = state.birdRopes.find((r) => r.id === ropeId);
          if (rope) rope.unlocked = true;
        }

        for (const item of phaseSpec.onHitBanter ?? []) {
          ctx.enqueueBanter({ ...item, priority: "boss" });
        }
        for (const item of nextPhase.onEnterBanter ?? []) {
          ctx.enqueueBanter({ ...item, priority: "boss" });
        }

        runtime.diveLocked = false;
        runtime.behavior = "phase_transition";
        runtime.behaviorTimer = 0.9;
        runtime.attackIndex = 0;
        runtime.activeAttackKind = getAttackSpec(nextPhase, 0).kind;
      } else {
        runtime.behavior = "defeated";
        runtime.behaviorTimer = 0;
        runtime.staggerTimer = 0;
        runtime.gramophoneActive = true;
        runtime.gramophoneTimer = 0;

        for (const item of bp.defeatBanter) {
          ctx.enqueueBanter({ ...item, priority: "boss" });
        }

        if (!runtime.bonusAwarded) {
          runtime.bonusAwarded = true;
          state.totalSunseeds += runtime.bonusSunseeds ?? 5;
        }

        const gateId = runtime.exitSealGateId ?? "boss-exit-seal";
        const gate = state.brassGates.find((g) => g.id === gateId);
        if (gate) {
          gate.open = true;
        }
      }
    } else if (runtime.staggerTimer <= 0) {
      runtime.resonanceShieldActive =
        phaseSpec.exposeMode === "bird_counterweight";
      runtime.attackIndex =
        (runtime.attackIndex + 1) % Math.max(1, phaseSpec.attacks.length);
      const nextAttack = getAttackSpec(phaseSpec, runtime.attackIndex);
      runtime.activeAttackKind = nextAttack.kind;
      runtime.diveLocked = false;
      runtime.behavior = "telegraph";
      runtime.behaviorTimer = Math.max(0.7, nextAttack.telegraphSec);
    }
  } else if (runtime.behavior === "phase_transition") {
    steerBossSpring(state, runtime, bp, arenaCx - hitbox.w / 2, baseY, 220, dt, useBob);
    updateBossFacingTowardPlayer(state, runtime, bp);
    evaluateBossStrike(state, runtime, runtime, phaseSpec, dt);
    runtime.behaviorTimer -= dt;
    if (runtime.behaviorTimer <= 0) {
      const nextAttack = getAttackSpec(phaseSpec, 0);
      runtime.attackIndex = 0;
      runtime.activeAttackKind = nextAttack.kind;
      runtime.diveLocked = false;
      runtime.behavior = "telegraph";
      runtime.behaviorTimer = Math.max(0.7, nextAttack.telegraphSec);
    }
  }

  runtime.seq += 1;
}
