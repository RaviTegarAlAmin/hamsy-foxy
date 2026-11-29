import type { MechanicPluginStepContext } from "../props/plugin.js";
import type { CharacterId, GameState, Rect } from "../types.js";
import { evaluateBossExpose, evaluateBossStrike } from "./contraptions.js";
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

function distToRect(px: number, py: number, r: Rect): number {
  const dx = Math.max(r.x - px, 0, px - (r.x + r.w));
  const dy = Math.max(r.y - py, 0, py - (r.y + r.h));
  return Math.hypot(dx, dy);
}

function getPhaseBlueprint(
  bp: BossBlueprint,
  phaseNum: number,
): BossPhaseBlueprint {
  return bp.phases.find((p) => p.phase === phaseNum) ?? bp.phases[0];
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
        [who]: { x: p.x, y: p.y },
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

function moveBossToward(
  runtime: BossRuntimeState,
  tx: number,
  ty: number,
  speed: number,
  dt: number,
): void {
  const dx = tx - runtime.x;
  const dy = ty - runtime.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= 1) {
    runtime.x = tx;
    runtime.y = ty;
    runtime.vx = 0;
    runtime.vy = 0;
    return;
  }
  const step = Math.min(dist, speed * dt);
  runtime.vx = (dx / dist) * speed;
  runtime.vy = (dy / dist) * speed;
  runtime.x += (dx / dist) * step;
  runtime.y += (dy / dist) * step;
  if (Math.abs(dx) > 4) {
    runtime.facing = dx >= 0 ? 1 : -1;
  }
}

function enterVulnerable(
  ctx: MechanicPluginStepContext,
  runtime: BossRuntimeState,
  bp: BossBlueprint,
  phaseSpec: BossPhaseBlueprint,
  lockX: number | undefined,
  lockY: number | undefined,
): void {
  runtime.behavior = "vulnerable";
  runtime.x = lockX ?? runtime.x;
  runtime.y = (lockY ?? runtime.y + bp.hitboxSize.h) - bp.hitboxSize.h;
  runtime.vx = 0;
  runtime.vy = 0;
  runtime.staggerTimer = phaseSpec.staggerDurationSec;
  runtime.maxStaggerTimer = phaseSpec.staggerDurationSec;
  runtime.behaviorTimer = phaseSpec.staggerDurationSec;
  runtime.resonanceShieldActive = false;
  runtime.triggeredFlags.attackFired = false;

  const flagKey = `expose_banter_${phaseSpec.phase}`;
  if (phaseSpec.onExposeBanter && !runtime.triggeredFlags[flagKey]) {
    runtime.triggeredFlags[flagKey] = true;
    for (const item of phaseSpec.onExposeBanter) {
      ctx.enqueueBanter(item);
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

  // 1. Freeze winded heroes and check partner bubble revival
  for (const { id, otherId, p, other } of players) {
    if (runtime.winded[id] <= 0) continue;

    const anchor = runtime.windedAnchors?.[id];
    if (anchor) {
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
    proj.y += proj.vy * dt;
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
  attack: BossAttackSpec,
  deckY: number,
): void {
  const speedScale = attack.speedScale ?? 1;
  const bossCx = runtime.x + bp.hitboxSize.w / 2;
  const bossCy = runtime.y + bp.hitboxSize.h / 2;
  const arenaCx = runtime.arenaBounds.x + runtime.arenaBounds.w / 2;

  if (attack.kind === "radial_volley") {
    const count = 5;
    for (let i = 0; i < count; i += 1) {
      const angle = Math.PI * (0.2 + (i / (count - 1)) * 0.6);
      const speed = 210 * speedScale;
      runtime.seq += 1;
      runtime.projectiles.push({
        id: `feather-${runtime.seq}`,
        kind: "feather",
        x: bossCx,
        y: bossCy + 8,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 7,
        life: 3.2,
      });
    }
  } else if (attack.kind === "saw_gear_wave") {
    const dir = bossCx <= arenaCx ? 1 : -1;
    runtime.seq += 1;
    runtime.projectiles.push({
      id: `saw-${runtime.seq}`,
      kind: "saw_gear",
      x: bossCx,
      y: deckY - 22,
      vx: dir * 235 * speedScale,
      vy: 0,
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
        y: deckY - 34,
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

  const didReset = stepWindedAndHearts(ctx, runtime, bp);
  if (didReset) {
    runtime.seq += 1;
    return;
  }

  const phaseSpec = getPhaseBlueprint(bp, runtime.phase);
  const deckY = getArenaDeckY(state, runtime);
  const arenaCx = runtime.arenaBounds.x + runtime.arenaBounds.w / 2;
  const hitbox = bp.hitboxSize;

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
        ctx.enqueueBanter(item);
      }
    }
    moveBossToward(runtime, runtime.spawnPos.x, bp.hoverY, 120, dt);
    runtime.behaviorTimer -= dt;
    evaluateBossStrike(state, runtime, runtime, phaseSpec, dt);
    if (runtime.behaviorTimer <= 0) {
      const firstAttack = getAttackSpec(phaseSpec, 0);
      runtime.attackIndex = 0;
      runtime.activeAttackKind = firstAttack.kind;
      runtime.behavior = "telegraph";
      runtime.behaviorTimer = Math.max(0.7, firstAttack.telegraphSec);
    }
  } else if (runtime.behavior === "telegraph") {
    let attack = getAttackSpec(phaseSpec, runtime.attackIndex);

    // Decoy lure locks searchlight_dive onto baited anvil_pad!
    if (phaseSpec.exposeMode === "decoy_anvil" && state.decoy) {
      const decoyCx = state.decoy.x + 8;
      const decoyCy = state.decoy.y + 9;
      for (const c of runtime.contraptions) {
        if (c.kind === "anvil_pad" && distToRect(decoyCx, decoyCy, c) <= 56) {
          runtime.activeAttackKind = "searchlight_dive";
          runtime.targetX = c.x + c.w / 2 - hitbox.w / 2;
          runtime.targetY = c.y - hitbox.h;
          break;
        }
      }
    }

    const kind = runtime.activeAttackKind ?? attack.kind;
    if (kind !== "searchlight_dive" || !state.decoy) {
      if (kind === "searchlight_dive") {
        const fCx = state.foxy.x + state.foxy.w / 2;
        runtime.targetX = clamp(
          fCx - hitbox.w / 2,
          runtime.arenaBounds.x + 24,
          runtime.arenaBounds.x + runtime.arenaBounds.w - hitbox.w - 24,
        );
        runtime.targetY = deckY - hitbox.h;
      } else if (kind === "saw_gear_wave") {
        const sideX =
          runtime.x + hitbox.w / 2 <= arenaCx
            ? runtime.arenaBounds.x + 48
            : runtime.arenaBounds.x + runtime.arenaBounds.w - hitbox.w - 48;
        runtime.targetX = sideX;
        runtime.targetY = bp.hoverY + 18;
      } else {
        runtime.targetX = arenaCx - hitbox.w / 2;
        runtime.targetY = bp.hoverY;
      }
    }

    const hoverTargetY = kind === "searchlight_dive" ? bp.hoverY : runtime.targetY;
    moveBossToward(runtime, runtime.targetX, hoverTargetY, 190, dt);
    pullTowardCondenser();
    evaluateBossStrike(state, runtime, runtime, phaseSpec, dt);

    const exposeRes = evaluateBossExpose(state, runtime, runtime, phaseSpec);
    if (exposeRes.exposed) {
      enterVulnerable(ctx, runtime, bp, phaseSpec, exposeRes.lockX, exposeRes.lockY);
    } else {
      runtime.behaviorTimer -= dt;
      if (runtime.behaviorTimer <= 0) {
        runtime.behavior = "attack";
        runtime.behaviorTimer = Math.max(0.4, attack.activeSec);
        runtime.triggeredFlags.attackFired = false;
      }
    }
  } else if (runtime.behavior === "attack") {
    const attack = getAttackSpec(phaseSpec, runtime.attackIndex);
    const kind = runtime.activeAttackKind ?? attack.kind;
    const speedScale = attack.speedScale ?? 1;

    if (kind === "searchlight_dive") {
      if (phaseSpec.exposeMode === "decoy_anvil" && state.decoy) {
        const decoyCx = state.decoy.x + 8;
        const decoyCy = state.decoy.y + 9;
        for (const c of runtime.contraptions) {
          if (c.kind === "anvil_pad" && distToRect(decoyCx, decoyCy, c) <= 56) {
            runtime.targetX = c.x + c.w / 2 - hitbox.w / 2;
            runtime.targetY = c.y - hitbox.h;
            break;
          }
        }
      }
      moveBossToward(runtime, runtime.targetX, runtime.targetY, 340 * speedScale, dt);
    } else if (kind === "dual_shockwave") {
      moveBossToward(runtime, runtime.targetX, deckY - hitbox.h, 300 * speedScale, dt);
      if (
        !runtime.triggeredFlags.attackFired &&
        Math.abs(runtime.y - (deckY - hitbox.h)) <= 12
      ) {
        runtime.triggeredFlags.attackFired = true;
        fireAttack(runtime, bp, { ...attack, kind }, deckY);
      }
    } else if (!runtime.triggeredFlags.attackFired) {
      runtime.triggeredFlags.attackFired = true;
      fireAttack(runtime, bp, { ...attack, kind }, deckY);
    }

    pullTowardCondenser();
    evaluateBossStrike(state, runtime, runtime, phaseSpec, dt);

    const exposeRes = evaluateBossExpose(state, runtime, runtime, phaseSpec);
    if (exposeRes.exposed) {
      enterVulnerable(ctx, runtime, bp, phaseSpec, exposeRes.lockX, exposeRes.lockY);
    } else {
      runtime.behaviorTimer -= dt;
      if (runtime.behaviorTimer <= 0) {
        if (kind === "dual_shockwave" && !runtime.triggeredFlags.attackFired) {
          runtime.triggeredFlags.attackFired = true;
          fireAttack(runtime, bp, { ...attack, kind }, deckY);
        }
        runtime.behavior = "recovering";
        runtime.behaviorTimer = Math.max(0.3, attack.cooldownSec);
        runtime.triggeredFlags.attackFired = false;
      }
    }
  } else if (runtime.behavior === "recovering") {
    moveBossToward(runtime, arenaCx - hitbox.w / 2, bp.hoverY, 175, dt);
    pullTowardCondenser();
    evaluateBossStrike(state, runtime, runtime, phaseSpec, dt);

    const exposeRes = evaluateBossExpose(state, runtime, runtime, phaseSpec);
    if (exposeRes.exposed) {
      enterVulnerable(ctx, runtime, bp, phaseSpec, exposeRes.lockX, exposeRes.lockY);
    } else {
      runtime.behaviorTimer -= dt;
      if (runtime.behaviorTimer <= 0) {
        runtime.attackIndex =
          (runtime.attackIndex + 1) % Math.max(1, phaseSpec.attacks.length);
        const nextAttack = getAttackSpec(phaseSpec, runtime.attackIndex);
        runtime.activeAttackKind = nextAttack.kind;
        runtime.behavior = "telegraph";
        runtime.behaviorTimer = Math.max(0.7, nextAttack.telegraphSec);
      }
    }
  } else if (runtime.behavior === "vulnerable") {
    runtime.vx = 0;
    runtime.vy = 0;
    runtime.staggerTimer = Math.max(0, runtime.staggerTimer - dt);
    runtime.behaviorTimer = runtime.staggerTimer;

    const strikeRes = evaluateBossStrike(state, runtime, runtime, phaseSpec, dt);
    if (strikeRes.struck) {
      runtime.hp = Math.max(0, runtime.hp - 1);
      runtime.projectiles = [];
      runtime.drones = [];
      ctx.emitParticles(
        runtime.x + hitbox.w / 2,
        runtime.y + hitbox.h / 2,
        22,
        "#ff6624",
        150,
        -100,
      );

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
          ctx.enqueueBanter(item);
        }
        for (const item of nextPhase.onEnterBanter ?? []) {
          ctx.enqueueBanter(item);
        }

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
          ctx.enqueueBanter(item);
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
      runtime.behavior = "telegraph";
      runtime.behaviorTimer = Math.max(0.7, nextAttack.telegraphSec);
    }
  } else if (runtime.behavior === "phase_transition") {
    moveBossToward(runtime, arenaCx - hitbox.w / 2, bp.hoverY, 220, dt);
    evaluateBossStrike(state, runtime, runtime, phaseSpec, dt);
    runtime.behaviorTimer -= dt;
    if (runtime.behaviorTimer <= 0) {
      const nextAttack = getAttackSpec(phaseSpec, 0);
      runtime.attackIndex = 0;
      runtime.activeAttackKind = nextAttack.kind;
      runtime.behavior = "telegraph";
      runtime.behaviorTimer = Math.max(0.7, nextAttack.telegraphSec);
    }
  }

  runtime.seq += 1;
}
