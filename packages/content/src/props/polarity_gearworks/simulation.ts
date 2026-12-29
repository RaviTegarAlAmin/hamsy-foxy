import {
  ENGINE_PHYSICS,
  type CharacterId,
  type GameState,
  type LevelDef,
  type MechanicPluginStepContext,
  type Rect,
} from "@hamsy/engine";
import type {
  CogPlatformRuntime,
  CogPlatformSpec,
  MagnetBlockRuntime,
  PolarityGearworksProps,
  PolarityRuntimeState,
  SteamPistonRuntime,
  SteamPistonSpec,
} from "./types.js";

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const rectsOverlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const isStandingOnTop = (hero: { x: number; y: number; w: number; h: number; onGround: boolean }, r: Rect): boolean =>
  hero.onGround && hero.x + hero.w > r.x && hero.x < r.x + r.w && Math.abs(hero.y + hero.h - r.y) <= 4;

export function computeCogCoords(spec: CogPlatformSpec, index: number, elapsedSec: number): { x: number; y: number } {
  const count = Math.max(1, Math.floor(spec.count ?? 1));
  const angle = elapsedSec * spec.speedRad + spec.phaseRad + (index * Math.PI * 2) / count;
  return {
    x: spec.cx + Math.cos(angle) * spec.orbitR - spec.w * 0.5,
    y: spec.cy + Math.sin(angle) * spec.orbitR - spec.h * 0.5,
  };
}

export function computePistonState(spec: SteamPistonSpec, elapsedSec: number): SteamPistonRuntime {
  const restSec = Math.max(0.1, spec.restSec);
  const activeSec = Math.max(0.1, spec.activeSec);
  const period = restSec + activeSec;
  const raw = (elapsedSec + spec.phaseSec) % period;
  const cycleT = raw < 0 ? raw + period : raw;
  const telegraphStart = Math.max(0, restSec - 0.55);
  if (cycleT < telegraphStart) return { id: spec.id, phase: "rest", timer: telegraphStart - cycleT };
  if (cycleT < restSec) return { id: spec.id, phase: "telegraph", timer: restSec - cycleT };
  return { id: spec.id, phase: "active", timer: period - cycleT };
}

export function getRawPolarityProps(source: Record<string, unknown> | undefined): PolarityGearworksProps | null {
  if (!source || typeof source !== "object") return null;
  const raw = source.polarity;
  return raw && typeof raw === "object" ? (raw as PolarityGearworksProps) : null;
}

export function ensurePolarityRuntime(state: GameState): PolarityRuntimeState | null {
  const raw = getRawPolarityProps(state.pluginState);
  if (!raw) return null;
  const c = raw as Partial<PolarityRuntimeState>;
  if (
    typeof c.foxyMagnetActive === "boolean" &&
    c.conveyorDirs && typeof c.conveyorDirs === "object" &&
    Array.isArray(c.cogPositions) && Array.isArray(c.pistonStates) &&
    Array.isArray(c.magnetBlocks) && Array.isArray(c.relays) && Array.isArray(c.activeTargetIds)
  ) {
    return c as PolarityRuntimeState;
  }
  const conveyorDirs: Record<string, 1 | -1> = {};
  for (const conv of raw.conveyors ?? []) conveyorDirs[conv.id] = conv.dir;
  const cogPositions: CogPlatformRuntime[] = [];
  for (const spec of raw.cogPlatforms ?? []) {
    const count = Math.max(1, Math.floor(spec.count ?? 1));
    for (let i = 0; i < count; i += 1) {
      const pos = computeCogCoords(spec, i, state.elapsedSec);
      cogPositions.push({ id: `${spec.id}#${i}`, specId: spec.id, index: i, x: pos.x, y: pos.y, w: spec.w, h: spec.h, dx: 0, dy: 0 });
    }
  }
  const runtime: PolarityRuntimeState = {
    conveyors: raw.conveyors ? structuredClone(raw.conveyors) : [],
    cogPlatforms: raw.cogPlatforms ? structuredClone(raw.cogPlatforms) : [],
    steamPistons: raw.steamPistons ? structuredClone(raw.steamPistons) : [],
    magnetRails: raw.magnetRails ? structuredClone(raw.magnetRails) : [],
    polarityRelays: raw.polarityRelays ? structuredClone(raw.polarityRelays) : [],
    foxyMagnetActive: false,
    hamsyRepulsorTimer: 0,
    hamsyRepulsorCooldown: 0,
    conveyorDirs,
    cogPositions,
    pistonStates: (raw.steamPistons ?? []).map((p) => computePistonState(p, state.elapsedSec)),
    magnetBlocks: (raw.magnetBlocks ?? []).map((b) => ({ ...b, startX: b.x, startY: b.y, speed: b.speed ?? 140, atTarget: false })),
    relays: (raw.polarityRelays ?? []).map((r) => ({ id: r.id, active: false, timer: 0 })),
    activeTargetIds: [],
  };
  state.pluginState = { ...(state.pluginState ?? {}), polarity: runtime };
  return runtime;
}

function isBlockAtTarget(b: MagnetBlockRuntime): boolean {
  const [cur, min, max, start] = b.axis === "x" ? [b.x, b.minX, b.maxX, b.startX] : [b.y, b.minY, b.maxY, b.startY];
  const mid = (min + max) * 0.5;
  if (Math.abs(start - mid) < 1) return Math.abs(cur - min) <= 10 || Math.abs(cur - max) <= 10;
  return Math.abs(cur - (start <= mid ? max : min)) <= 10;
}

function carryStandingHeroes(state: GameState, rect: Rect, dx: number, dy: number): void {
  for (const hero of [state.foxy, state.hamsy]) {
    if (isStandingOnTop(hero, rect)) {
      hero.x = clamp(hero.x + dx, 0, state.worldWidth - hero.w);
      hero.y += dy;
    }
  }
}

export function stepPolarityGearworks(ctx: MechanicPluginStepContext): void {
  const { state, foxyIn, hamsyIn, dt } = ctx;
  const runtime = ensurePolarityRuntime(state);
  if (!runtime) return;

  const { foxy: f, hamsy: h } = state;
  const fx = f.x + f.w * 0.5;
  const fy = f.y + f.h * 0.5;

  const relaySpecById = new Map((runtime.polarityRelays ?? []).map((r) => [r.id, r]));
  for (const rt of runtime.relays) {
    const spec = relaySpecById.get(rt.id);
    if (spec?.latch && rt.active) continue;
    if (rt.timer > 0) {
      rt.timer = Math.max(0, rt.timer - dt);
      rt.active = rt.timer > 0;
    }
  }
  runtime.hamsyRepulsorTimer = Math.max(0, runtime.hamsyRepulsorTimer - dt);
  runtime.hamsyRepulsorCooldown = Math.max(0, runtime.hamsyRepulsorCooldown - dt);

  // 1. Foxy Copper Magnet-Collar ("-", foxyIn.ability3)
  runtime.foxyMagnetActive = Boolean(
    state.activeTools?.foxy?.includes("magnet") && foxyIn.ability3,
  );
  if (runtime.foxyMagnetActive) {
    const underRail = (runtime.magnetRails ?? []).some(
      (r) => f.x + f.w > r.x && f.x < r.x + r.w && f.y + f.h >= r.y && f.y - (r.y + r.h) <= 180,
    );
    if (underRail) {
      if (f.vy > 0) f.vy = Math.min(85, Math.max(0, f.vy - ENGINE_PHYSICS.gravity * 0.78 * dt));
      const fMove = (foxyIn.right ? 1 : 0) - (foxyIn.left ? 1 : 0);
      if (fMove !== 0) f.vx = fMove * Math.max(Math.abs(f.vx), 310);
    }
    for (const b of runtime.magnetBlocks) {
      if (Math.hypot(fx - (b.x + b.w * 0.5), fy - (b.y + b.h * 0.5)) > 240) continue;
      const step = b.speed * dt;
      const prevRect: Rect = { x: b.x, y: b.y, w: b.w, h: b.h };
      if (b.axis === "x") {
        const dx = clamp(clamp(fx - b.w * 0.5, b.minX, b.maxX) - b.x, -step, step);
        b.x = clamp(b.x + dx, b.minX, b.maxX);
        carryStandingHeroes(state, prevRect, b.x - prevRect.x, 0);
      } else {
        const dy = clamp(clamp(fy - b.h * 0.5, b.minY, b.maxY) - b.y, -step, step);
        b.y = clamp(b.y + dy, b.minY, b.maxY);
        carryStandingHeroes(state, prevRect, 0, b.y - prevRect.y);
      }
    }
  }

  // 2. Hamsy Brass Repulsor Nozzle ("+", hamsyIn.ability3)
  if (
    hamsyIn.ability3 &&
    state.activeTools?.hamsy?.includes("repulsor") &&
    runtime.hamsyRepulsorCooldown <= 0
  ) {
    runtime.hamsyRepulsorTimer = 0.28;
    runtime.hamsyRepulsorCooldown = 0.45;
    h.vy = Math.min(h.vy, -240);
    h.onGround = false;
    h.jumpRising = false;
    ctx.emitParticles(h.x + h.w * 0.5, h.y + h.h * 0.5, 10, "#46e0ff", 110, -40);
  }

  // 2b. Polarity Push-Pull: Hamsy "+" Repulsor repels nearby magnetBlocks away along their axis
  const hx = h.x + h.w * 0.5;
  const hy = h.y + h.h * 0.5;
  if (runtime.hamsyRepulsorTimer > 0) {
    for (const b of runtime.magnetBlocks) {
      const bx = b.x + b.w * 0.5;
      const by = b.y + b.h * 0.5;
      if (Math.hypot(hx - bx, hy - by) > 210) continue;
      const prevRect: Rect = { x: b.x, y: b.y, w: b.w, h: b.h };
      if (b.axis === "x" && isStandingOnTop(h, prevRect)) continue;
      const step = b.speed * 1.15 * dt;
      if (b.axis === "x") {
        const pushDir = bx >= hx ? 1 : -1;
        b.x = clamp(b.x + pushDir * step, b.minX, b.maxX);
        carryStandingHeroes(state, prevRect, b.x - prevRect.x, 0);
      } else {
        const pushDir = by >= hy ? 1 : -1;
        b.y = clamp(b.y + pushDir * step, b.minY, b.maxY);
        carryStandingHeroes(state, prevRect, 0, b.y - prevRect.y);
      }
    }
  }

  // 3. Polarity Relay energizing & target sync
  const activeTargets = new Set<string>();
  const relayRtById = new Map(runtime.relays.map((r) => [r.id, r]));
  for (const spec of runtime.polarityRelays ?? []) {
    const rt = relayRtById.get(spec.id);
    if (!rt) continue;
    const rx = spec.x + spec.w * 0.5;
    const ry = spec.y + spec.h * 0.5;
    if (spec.polarity === "minus" && runtime.foxyMagnetActive && Math.hypot(fx - rx, fy - ry) <= 110) {
      rt.timer = spec.latch ? 9999 : (spec.holdSec ?? 2.5);
      rt.active = true;
    } else if (spec.polarity === "plus" && runtime.hamsyRepulsorTimer > 0 && Math.hypot(hx - rx, hy - ry) <= 105) {
      rt.timer = spec.latch ? 9999 : (spec.holdSec ?? 2.5);
      rt.active = true;
    }
    if (rt.active && spec.targetId) activeTargets.add(spec.targetId);
  }
  for (const b of runtime.magnetBlocks) {
    b.atTarget = isBlockAtTarget(b);
    if (b.atTarget && b.activatesId) activeTargets.add(b.activatesId);
  }
  runtime.activeTargetIds = [...activeTargets];
  const isActivatedId = (id: string): boolean =>
    activeTargets.has(id) ||
    state.valves.some((v) => v.id === id && v.activated) ||
    state.plates.some((p) => p.id === id && p.pressed);

  const stepAlpha = Math.min(1, dt * 7);
  for (const b of state.gearBridges) {
    if (b.controlledBy.some((id) => activeTargets.has(id))) {
      b.extended = true;
      b.progress = Math.min(1, b.progress + Math.max(dt * 8, (1 - b.progress) * stepAlpha * 2));
    }
  }
  for (const g of state.brassGates) {
    const polarityTouched = g.controlledBy.some((id) => activeTargets.has(id));
    if (!polarityTouched) continue;
    const shouldOpen = g.requireAll
      ? g.controlledBy.every(isActivatedId)
      : g.controlledBy.some(isActivatedId);
    if (shouldOpen) {
      g.open = true;
      g.openProgress = Math.min(1, g.openProgress + Math.max(dt * 8, (1 - g.openProgress) * stepAlpha * 2));
    }
  }
  for (const r of state.birdRopes) {
    if (r.unlockedBy?.some((id) => activeTargets.has(id))) {
      r.unlocked = true;
    }
  }

  // 4. Conveyors
  for (const c of runtime.conveyors ?? []) {
    const dir: 1 | -1 = (c.reversedBy ?? []).some(isActivatedId) ? (c.dir === 1 ? -1 : 1) : c.dir;
    runtime.conveyorDirs[c.id] = dir;
    for (const hero of [f, h]) {
      if (isStandingOnTop(hero, c)) hero.x = clamp(hero.x + dir * c.speed * dt, 0, state.worldWidth - hero.w);
    }
  }

  // 5. Cog-Platforms
  let cogIdx = 0;
  for (const spec of runtime.cogPlatforms ?? []) {
    const count = Math.max(1, Math.floor(spec.count ?? 1));
    for (let i = 0; i < count; i += 1) {
      const rt = runtime.cogPositions[cogIdx++];
      if (!rt) continue;
      const next = computeCogCoords(spec, i, state.elapsedSec);
      const dx = next.x - rt.x;
      const dy = next.y - rt.y;
      carryStandingHeroes(state, { x: rt.x, y: rt.y, w: rt.w, h: rt.h }, dx, dy);
      rt.x = next.x;
      rt.y = next.y;
      rt.dx = dx;
      rt.dy = dy;
    }
  }

  // 6. Steam-Pistons
  runtime.pistonStates = (runtime.steamPistons ?? []).map((spec) => {
    const pState = computePistonState(spec, state.elapsedSec);
    if (pState.phase === "active") {
      const col: Rect = { x: spec.x, y: spec.y - spec.jetHeight, w: spec.w, h: spec.jetHeight };
      for (const [who, hero] of [["foxy", f], ["hamsy", h]] as const) {
        if (!rectsOverlap(hero, col)) continue;
        if (spec.mode !== "hazard") {
          hero.vy = Math.min(hero.vy, spec.boostVy ?? -470);
          hero.onGround = false;
          hero.jumpRising = false;
        } else if (hero.invulnTimer <= 0) {
          ctx.hurtPlayer(who, "steam_piston", "Scalding steam! Time the amber telegraph!");
        }
      }
    }
    return pState;
  });
}

export function getPolaritySolids(state: GameState, _who?: CharacterId): Rect[] {
  const rt = ensurePolarityRuntime(state);
  if (!rt) return [];
  return [
    ...(rt.conveyors ?? []).map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h })),
    ...rt.cogPositions.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h })),
    ...rt.magnetBlocks.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h })),
  ];
}

export function getPolarityStaticSolids(level: LevelDef, _who?: CharacterId): Rect[] {
  const raw = getRawPolarityProps(level.pluginProps);
  if (!raw) return [];
  const solids: Rect[] = (raw.conveyors ?? []).map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h }));
  for (const spec of raw.cogPlatforms ?? []) {
    const count = Math.max(1, Math.floor(spec.count ?? 1));
    for (let i = 0; i < count; i += 1) {
      const pos = computeCogCoords(spec, i, 0);
      solids.push({ x: pos.x, y: pos.y, w: spec.w, h: spec.h });
    }
  }
  for (const b of raw.magnetBlocks ?? []) solids.push({ x: b.x, y: b.y, w: b.w, h: b.h });
  return solids;
}
