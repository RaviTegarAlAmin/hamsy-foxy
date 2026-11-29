import { ENGINE_PHYSICS, simulateParabolicArc } from "../pcg/kinematics.js";
import type { KinematicEnvelope, NavEdge, NavSurface } from "../pcg/types.js";
import {
  FOXY_H,
  FOXY_W,
  HAMSY_H,
  HAMSY_ROLL_H,
  HAMSY_W,
  type CharacterId,
  type GameState,
  type LevelDef,
  type Rect,
} from "../types.js";
import {
  type MechanicPlugin,
  type MechanicPluginStepContext,
  type OffscreenFactory,
  registerMechanicPlugin,
} from "./plugin.js";

export const DYNAMIC_KINETICS_PLUGIN_ID = "dynamic_kinetics";

export interface RollingLogShelterNotch {
  x: number;
  w: number;
  floorY?: number;
}

export interface RollingLogSpawner {
  id: string;
  spawnX: number;
  despawnX: number;
  deckY: number;
  vx: number;
  diameter?: number;
  intervalSec?: number;
  phaseSec?: number;
  shelters?: RollingLogShelterNotch[];
}

export interface ActiveRollingLog {
  id: string;
  spawnerId: string;
  x: number;
  y: number;
  vx: number;
  diameter: number;
  angle: number;
  despawnX: number;
  deckY: number;
}

export interface VerticalBirdSpec {
  id: string;
  kind: "hazard" | "anchor_bob";
  x: number;
  baseY: number;
  amp: number;
  freq?: number;
  phase?: number;
  ropeId?: string;
}

export interface VerticalBirdRuntime {
  id: string;
  y: number;
  distractedTimer: number;
}

export interface FallingBlockSpec {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  shakeSec?: number;
  fallSec?: number;
  respawnSec?: number;
}

export interface FallingBlockRuntime {
  id: string;
  phase: "idle" | "shaking" | "falling" | "respawning";
  timer: number;
  offsetY: number;
}

export interface TrapPlatformSpec {
  id: string;
  kind: "heavy_drop" | "timed_flip";
  x: number;
  y: number;
  w: number;
  h: number;
  openDelaySec?: number;
  resetSec?: number;
  solidSec?: number;
  openSec?: number;
  phaseSec?: number;
}

export interface TrapPlatformRuntime {
  id: string;
  phase: "closed" | "clanking" | "open";
  timer: number;
}

export interface KineticsPluginProps {
  rollingLogs?: RollingLogSpawner[];
  verticalBirds?: VerticalBirdSpec[];
  fallingBlocks?: FallingBlockSpec[];
  trapPlatforms?: TrapPlatformSpec[];
}

export interface KineticsRuntimeState extends KineticsPluginProps {
  activeLogs: ActiveRollingLog[];
  spawnerTimers: Record<string, number>;
  logSeq: number;
  birdStates: VerticalBirdRuntime[];
  fallingStates: FallingBlockRuntime[];
  trapStates: TrapPlatformRuntime[];
}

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

function isStandingOnTop(
  player: { x: number; y: number; w: number; h: number; onGround: boolean },
  block: Rect,
): boolean {
  if (!player.onGround) return false;
  if (player.x + player.w <= block.x || player.x >= block.x + block.w) {
    return false;
  }
  return Math.abs(player.y + player.h - block.y) <= 4;
}

function computeTimedFlipState(
  spec: TrapPlatformSpec,
  elapsedSec: number,
): TrapPlatformRuntime {
  const solidSec = Math.max(0.1, spec.solidSec ?? 2.4);
  const openSec = Math.max(0.1, spec.openSec ?? 1.2);
  const period = solidSec + openSec;
  const raw = (elapsedSec + (spec.phaseSec ?? 0)) % period;
  const cycleT = raw < 0 ? raw + period : raw;
  const telegraphStart = Math.max(0, solidSec - 0.5);

  if (cycleT < telegraphStart) {
    return { id: spec.id, phase: "closed", timer: telegraphStart - cycleT };
  }
  if (cycleT < solidSec) {
    return { id: spec.id, phase: "clanking", timer: solidSec - cycleT };
  }
  return { id: spec.id, phase: "open", timer: period - cycleT };
}

function getRawKineticsProps(
  source: Record<string, unknown> | undefined,
): KineticsPluginProps | null {
  if (!source || typeof source !== "object") return null;
  const raw = source.kinetics;
  if (!raw || typeof raw !== "object") return null;
  return raw as KineticsPluginProps;
}

function ensureKineticsRuntime(state: GameState): KineticsRuntimeState | null {
  const raw = getRawKineticsProps(state.pluginState);
  if (!raw) return null;

  const candidate = raw as Partial<KineticsRuntimeState>;
  if (
    Array.isArray(candidate.activeLogs) &&
    candidate.spawnerTimers &&
    typeof candidate.spawnerTimers === "object" &&
    Array.isArray(candidate.birdStates) &&
    Array.isArray(candidate.fallingStates) &&
    Array.isArray(candidate.trapStates)
  ) {
    return candidate as KineticsRuntimeState;
  }

  const spawnerTimers: Record<string, number> = {};
  for (const spawner of raw.rollingLogs ?? []) {
    const interval = Math.max(0.1, spawner.intervalSec ?? 2.6);
    const phase = spawner.phaseSec ?? 0;
    spawnerTimers[spawner.id] =
      phase >= interval ? interval : ((phase % interval) + interval) % interval;
  }

  const runtime: KineticsRuntimeState = {
    rollingLogs: raw.rollingLogs ? structuredClone(raw.rollingLogs) : undefined,
    verticalBirds: raw.verticalBirds ? structuredClone(raw.verticalBirds) : undefined,
    fallingBlocks: raw.fallingBlocks ? structuredClone(raw.fallingBlocks) : undefined,
    trapPlatforms: raw.trapPlatforms ? structuredClone(raw.trapPlatforms) : undefined,
    activeLogs: [],
    spawnerTimers,
    logSeq: 0,
    birdStates: (raw.verticalBirds ?? []).map((b) => ({
      id: b.id,
      y: b.baseY,
      distractedTimer: 0,
    })),
    fallingStates: (raw.fallingBlocks ?? []).map((b) => ({
      id: b.id,
      phase: "idle",
      timer: 0,
      offsetY: 0,
    })),
    trapStates: (raw.trapPlatforms ?? []).map((t) =>
      t.kind === "timed_flip"
        ? computeTimedFlipState(t, state.elapsedSec)
        : { id: t.id, phase: "closed", timer: 0 },
    ),
  };

  state.pluginState = {
    ...(state.pluginState ?? {}),
    kinetics: runtime,
  };
  return runtime;
}

function spawnRollingLog(
  runtime: KineticsRuntimeState,
  spawner: RollingLogSpawner,
): void {
  const diameter = Math.max(8, spawner.diameter ?? 36);
  runtime.logSeq += 1;
  runtime.activeLogs.push({
    id: `${spawner.id}#${runtime.logSeq}`,
    spawnerId: spawner.id,
    x: spawner.spawnX,
    y: spawner.deckY - diameter,
    vx: spawner.vx,
    diameter,
    angle: 0,
    despawnX: spawner.despawnX,
    deckY: spawner.deckY,
  });
}

function stepRollingLogs(
  ctx: MechanicPluginStepContext,
  runtime: KineticsRuntimeState,
): void {
  const { state, dt } = ctx;
  const f = state.foxy;
  const h = state.hamsy;

  for (const spawner of runtime.rollingLogs ?? []) {
    const interval = Math.max(0.1, spawner.intervalSec ?? 2.6);
    let timer = (runtime.spawnerTimers[spawner.id] ?? 0) + dt;
    while (timer >= interval) {
      timer -= interval;
      spawnRollingLog(runtime, spawner);
    }
    runtime.spawnerTimers[spawner.id] = timer;
  }

  const remaining: ActiveRollingLog[] = [];
  for (const log of runtime.activeLogs) {
    const radius = Math.max(4, log.diameter * 0.5);
    log.x += log.vx * dt;
    log.angle += (log.vx / radius) * dt;

    const pastDespawn =
      log.vx < 0
        ? log.x <= log.despawnX
        : log.vx > 0
          ? log.x >= log.despawnX
          : false;
    if (pastDespawn) continue;

    const cx = log.x + radius;
    const cy = log.y + radius;
    const forgivingRadius = Math.max(2, radius - 3);

    if (f.dashTimer <= 0 && circleOverlapsRect(cx, cy, forgivingRadius, f)) {
      ctx.hurtPlayer(
        "foxy",
        "rolling_log",
        "Timber! Shadow-Dash [Shift] through or leap over rolling logs!",
      );
    }
    if (circleOverlapsRect(cx, cy, forgivingRadius, h)) {
      ctx.hurtPlayer(
        "hamsy",
        "rolling_log",
        "Whoa! Duck into a floor trench to let logs roll overhead!",
      );
    }

    remaining.push(log);
  }
  runtime.activeLogs = remaining;
}

function stepVerticalBirds(
  ctx: MechanicPluginStepContext,
  runtime: KineticsRuntimeState,
): void {
  const { state, dt } = ctx;
  const f = state.foxy;
  const h = state.hamsy;
  const t = state.elapsedSec;

  const byId = new Map(runtime.birdStates.map((b) => [b.id, b]));
  for (const spec of runtime.verticalBirds ?? []) {
    let rt = byId.get(spec.id);
    if (!rt) {
      rt = { id: spec.id, y: spec.baseY, distractedTimer: 0 };
      runtime.birdStates.push(rt);
      byId.set(spec.id, rt);
    }

    if (spec.kind === "hazard") {
      if (state.decoy) {
        const dist = Math.hypot(state.decoy.x - spec.x, state.decoy.y - rt.y);
        if (dist <= 240) {
          rt.distractedTimer = 2.5;
        }
      }

      if (rt.distractedTimer > 0) {
        rt.distractedTimer = Math.max(0, rt.distractedTimer - dt);
        continue;
      }

      const freq = spec.freq ?? 2.2;
      const phase = spec.phase ?? 0;
      rt.y = spec.baseY + Math.sin(t * freq + phase) * spec.amp;

      const hitbox: Rect = {
        x: spec.x - 13,
        y: rt.y - 10,
        w: 26,
        h: 20,
      };
      if (f.dashTimer <= 0 && rectsOverlap(f, hitbox)) {
        ctx.hurtPlayer(
          "foxy",
          "swoop_bird",
          "Swooped by a clockwork sentinel! Drop a Decoy [F] to pause it.",
        );
      }
      if (rectsOverlap(h, hitbox)) {
        ctx.hurtPlayer(
          "hamsy",
          "swoop_bird",
          "Swooped! Have Foxy drop a Decoy [F] to distract the bird!",
        );
      }
    } else if (spec.kind === "anchor_bob" && spec.ropeId) {
      const rope = state.birdRopes.find((r) => r.id === spec.ropeId);
      if (rope && rope.unlocked && state.foxy.swingRopeId !== rope.id) {
        const freq = spec.freq ?? 1.8;
        const phase = spec.phase ?? 0;
        const nextY = spec.baseY + Math.sin(t * freq + phase) * spec.amp;
        rope.y = nextY;
        rt.y = nextY;
      } else if (rope) {
        rt.y = rope.y;
      }
    }
  }
}

function stepFallingBlocks(
  ctx: MechanicPluginStepContext,
  runtime: KineticsRuntimeState,
): void {
  const { state, dt } = ctx;
  const f = state.foxy;
  const h = state.hamsy;
  const byId = new Map(runtime.fallingStates.map((b) => [b.id, b]));

  for (const spec of runtime.fallingBlocks ?? []) {
    let rt = byId.get(spec.id);
    if (!rt) {
      rt = { id: spec.id, phase: "idle", timer: 0, offsetY: 0 };
      runtime.fallingStates.push(rt);
      byId.set(spec.id, rt);
    }

    if (rt.phase === "idle") {
      if (isStandingOnTop(f, spec) || isStandingOnTop(h, spec)) {
        rt.phase = "shaking";
        rt.timer = Math.max(0.05, spec.shakeSec ?? 0.5);
        ctx.emitParticles(spec.x + spec.w / 2, spec.y + spec.h, 4, "#b89f6d", 60, -20);
      }
    } else if (rt.phase === "shaking") {
      const prevBucket = Math.floor(rt.timer * 12);
      rt.timer -= dt;
      const nextBucket = Math.floor(rt.timer * 12);
      if (nextBucket !== prevBucket) {
        ctx.emitParticles(
          spec.x + spec.w * 0.5,
          spec.y + spec.h,
          2,
          "#9c8256",
          40,
          10,
        );
      }
      if (rt.timer <= 0) {
        rt.phase = "falling";
        rt.timer = Math.max(0.05, spec.fallSec ?? 0.45);
      }
    } else if (rt.phase === "falling") {
      rt.offsetY += 240 * dt;
      rt.timer -= dt;
      if (rt.timer <= 0) {
        rt.phase = "respawning";
        rt.timer = Math.max(0.1, spec.respawnSec ?? 2.2);
      }
    } else if (rt.phase === "respawning") {
      rt.timer -= dt;
      if (rt.timer <= 0) {
        rt.phase = "idle";
        rt.timer = 0;
        rt.offsetY = 0;
      }
    }
  }
}

function stepTrapPlatforms(
  ctx: MechanicPluginStepContext,
  runtime: KineticsRuntimeState,
): void {
  const { state, dt } = ctx;
  const f = state.foxy;
  const byId = new Map(runtime.trapStates.map((t) => [t.id, t]));

  for (const spec of runtime.trapPlatforms ?? []) {
    let rt = byId.get(spec.id);
    if (!rt) {
      rt = { id: spec.id, phase: "closed", timer: 0 };
      runtime.trapStates.push(rt);
      byId.set(spec.id, rt);
    }

    if (spec.kind === "timed_flip") {
      const next = computeTimedFlipState(spec, state.elapsedSec);
      rt.phase = next.phase;
      rt.timer = next.timer;
      continue;
    }

    if (rt.phase === "closed") {
      // Only heavy Foxy triggers heavy_drop; lightweight Hamsy crosses safely!
      if (isStandingOnTop(f, spec)) {
        rt.phase = "clanking";
        rt.timer = Math.max(0.02, spec.openDelaySec ?? 0.18);
        ctx.emitParticles(
          spec.x + spec.w * 0.5,
          spec.y + spec.h * 0.5,
          6,
          "#ffbe33",
          80,
          -40,
        );
      }
    } else if (rt.phase === "clanking") {
      rt.timer -= dt;
      if (rt.timer <= 0) {
        rt.phase = "open";
        rt.timer = Math.max(0.1, spec.resetSec ?? 2.2);
      }
    } else if (rt.phase === "open") {
      rt.timer -= dt;
      if (rt.timer <= 0) {
        rt.phase = "closed";
        rt.timer = 0;
      }
    }
  }
}

function bakeLogSprite(offscreen: OffscreenFactory): HTMLCanvasElement {
  const [c, ctx] = offscreen(36, 36);
  const cx = 18;
  const cy = 18;
  const r = 16;

  ctx.fillStyle = "#6e4223";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Concentric wood grain rings
  ctx.strokeStyle = "#915b33";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 11.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
  ctx.stroke();

  // Brass iron spokes & outer band
  ctx.strokeStyle = "#d99e32";
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
    ctx.lineTo(cx - Math.cos(a) * 14, cy - Math.sin(a) * 14);
    ctx.stroke();
  }

  ctx.strokeStyle = "#e3b254";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "#26181c";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Brass rivets + center bolt
  ctx.fillStyle = "#26181c";
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    ctx.fillRect(
      Math.round(cx + Math.cos(a) * 13 - 1),
      Math.round(cy + Math.sin(a) * 13 - 1),
      2,
      2,
    );
  }
  ctx.fillStyle = "#ffe48a";
  ctx.beginPath();
  ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  return c;
}

function bakeSwoopBirdSprite(
  offscreen: OffscreenFactory,
  wingUp: boolean,
): HTMLCanvasElement {
  const [c, ctx] = offscreen(36, 28);
  const ink = "#1e1620";

  // Tail fins
  ctx.fillStyle = "#485978";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(10, 14);
  ctx.lineTo(2, 9);
  ctx.lineTo(4, 17);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Clockwork brass torso
  ctx.fillStyle = "#c98532";
  ctx.beginPath();
  ctx.ellipse(18, 15, 9, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Wing
  ctx.fillStyle = "#62769c";
  ctx.beginPath();
  if (wingUp) {
    ctx.ellipse(15, 7, 7, 3.4, -0.5, 0, Math.PI * 2);
  } else {
    ctx.ellipse(15, 16, 6.5, 3, 0.4, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();

  // Sharp beak
  ctx.fillStyle = "#ffbe33";
  ctx.beginPath();
  ctx.moveTo(26, 12);
  ctx.lineTo(34, 14.5);
  ctx.lineTo(26, 17);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing red clockwork eye
  ctx.fillStyle = "#ff4d6a";
  ctx.fillRect(22, 12, 3, 3);

  return c;
}

function bakeFallingBlockSprite(offscreen: OffscreenFactory): HTMLCanvasElement {
  const [c, ctx] = offscreen(32, 24);
  ctx.fillStyle = "#6b4728";
  ctx.fillRect(0, 0, 32, 24);
  ctx.fillStyle = "#4d7840";
  ctx.fillRect(0, 0, 32, 6);
  ctx.fillStyle = "#6ea34e";
  ctx.fillRect(2, 1, 10, 3);
  ctx.fillRect(18, 1, 11, 3);

  // Cracks
  ctx.strokeStyle = "#26181c";
  ctx.lineWidth = 1.8;
  ctx.strokeRect(1, 1, 30, 22);
  ctx.beginPath();
  ctx.moveTo(10, 6);
  ctx.lineTo(14, 13);
  ctx.lineTo(11, 20);
  ctx.moveTo(23, 7);
  ctx.lineTo(20, 15);
  ctx.stroke();
  return c;
}

function bakeTrapGrateSprite(
  offscreen: OffscreenFactory,
  heavy: boolean,
): HTMLCanvasElement {
  const [c, ctx] = offscreen(32, 16);
  ctx.fillStyle = heavy ? "#8f5429" : "#4b6b7a";
  ctx.fillRect(0, 0, 32, 16);
  ctx.fillStyle = heavy ? "#e3b254" : "#8bc7d9";
  ctx.fillRect(0, 0, 32, 4);
  ctx.fillStyle = "#26181c";
  for (let x = 5; x < 28; x += 6) {
    ctx.fillRect(x, 6, 3, 7);
  }
  ctx.strokeStyle = "#26181c";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(0.75, 0.75, 30.5, 14.5);
  return c;
}

// ---------------- SOLVER GRAPH HELPERS ----------------

interface NavNode {
  kind: "surface" | "stone";
  id?: string;
  x: number;
  topY: number;
  w: number;
  isHeavyTrap?: boolean;
}

function horizontalNodeGap(a: NavNode, b: NavNode): number {
  if (b.x > a.x + a.w) return b.x - (a.x + a.w);
  if (a.x > b.x + b.w) return a.x - (b.x + b.w);
  return 0;
}

function getSurfaceHeadroomInfo(
  level: LevelDef,
  s: NavSurface,
): { headroom: number; isTunnel: boolean } {
  let minGap = s.topY;
  let hasTunnelRoof = false;
  const insetLeft = s.x + 1;
  const insetRight = s.x + s.w - 1;
  if (insetRight <= insetLeft) return { headroom: s.topY, isTunnel: false };

  for (const p of level.platforms) {
    const pBottom = p.y + p.h;
    if (pBottom > s.topY - 1) continue;
    if (p.x < insetRight && p.x + p.w > insetLeft) {
      const gap = s.topY - pBottom;
      if (gap < minGap) minGap = gap;
      if (p.kind === "tunnel_roof" && gap >= HAMSY_ROLL_H && gap <= 38) {
        hasTunnelRoof = true;
      }
    }
  }
  const isTunnel =
    hasTunnelRoof || (minGap >= HAMSY_ROLL_H && minGap < HAMSY_H);
  return { headroom: minGap, isTunnel };
}

function hitsStaticOrHazard(level: LevelDef, rect: Rect): boolean {
  for (const p of level.platforms) {
    if (rectsOverlap(rect, p)) return true;
  }
  for (const h of level.hazards) {
    if (rectsOverlap(rect, h)) return true;
  }
  return false;
}

function canMoveBetweenNodes(
  level: LevelDef,
  a: NavNode,
  b: NavNode,
  role: CharacterId,
  env: KinematicEnvelope,
  allowTunnelForHamsy: boolean,
): "walk" | "jump" | null {
  const gap = horizontalNodeGap(a, b);
  const dy = Math.abs(a.topY - b.topY);
  const bodyW = role === "foxy" ? FOXY_W : HAMSY_W;
  const bodyH =
    role === "foxy"
      ? FOXY_H
      : allowTunnelForHamsy
        ? HAMSY_ROLL_H
        : HAMSY_H;

  // Flush or small step walk transition
  if (gap <= 14 && dy <= 14) {
    const corrLeft =
      a.x + a.w <= b.x
        ? a.x + a.w - 2
        : b.x + b.w <= a.x
          ? b.x + b.w - 2
          : Math.max(a.x, b.x);
    const corrRight =
      a.x + a.w <= b.x
        ? b.x + 2
        : b.x + b.w <= a.x
          ? a.x + 2
          : Math.min(a.x + a.w, b.x + b.w);
    const floorY = Math.min(a.topY, b.topY);
    const corridor: Rect = {
      x: corrLeft,
      y: floorY - bodyH + 2,
      w: Math.max(4, corrRight - corrLeft),
      h: Math.max(4, bodyH - 4),
    };
    if (!hitsStaticOrHazard(level, corridor)) {
      return "walk";
    }
  }

  // Parabolic jump or drop onto target node
  const rise = a.topY - b.topY;
  if (rise > env.maxJumpHeight + 1.5) return null;
  const dropBonus =
    rise < 0
      ? Math.sqrt((-2 * rise) / ENGINE_PHYSICS.gravity) * env.runSpeed
      : 0;
  if (gap > env.maxJumpDistance + dropBonus + 24) return null;

  const minX = a.x;
  const maxX = Math.max(a.x, a.x + a.w - bodyW);
  const takeoffs: Array<{ startX: number; dir: 1 | -1 }> = [];
  if (b.x + b.w > a.x) takeoffs.push({ startX: maxX, dir: 1 });
  if (b.x < a.x + a.w) takeoffs.push({ startX: minX, dir: -1 });

  const solids = [...level.platforms, ...level.brassGates];
  const targetRect: Rect = { x: b.x, y: b.topY, w: b.w, h: 16 };
  const jumpH = role === "foxy" ? FOXY_H : HAMSY_H;

  for (const { startX, dir } of takeoffs) {
    for (const frac of [1.0, 0.72, 0.45, 0.2]) {
      const res = simulateParabolicArc({
        startX,
        startY: a.topY - jumpH,
        w: bodyW,
        h: jumpH,
        vx: dir * env.runSpeed * frac,
        vy: env.jumpVy,
        targetRect,
        solids,
        hazards: level.hazards,
        gravity: env.gravity,
        maxFrames: 140,
      });
      if (res.reached) {
        const last = res.points[res.points.length - 1];
        const overlap =
          Math.min(last.x + bodyW, b.x + b.w) - Math.max(last.x, b.x);
        if (overlap >= Math.min(8, b.w * 0.45)) {
          return "jump";
        }
      }
    }
    if (b.topY > a.topY + 4) {
      for (const frac of [0.8, 0.35]) {
        const res = simulateParabolicArc({
          startX: dir > 0 ? a.x + a.w - bodyW * 0.45 : a.x - bodyW * 0.55,
          startY: a.topY - jumpH,
          w: bodyW,
          h: jumpH,
          vx: dir * env.runSpeed * frac,
          vy: 0,
          targetRect,
          solids,
          hazards: level.hazards,
          gravity: env.gravity,
          maxFrames: 160,
        });
        if (res.reached) {
          return "jump";
        }
      }
    }
  }

  return null;
}

function buildRoleBridgeEdges(
  level: LevelDef,
  surfaces: NavSurface[],
  surfaceInfo: Map<string, { headroom: number; isTunnel: boolean }>,
  stones: NavNode[],
  role: CharacterId,
  env: KinematicEnvelope,
): NavEdge[] {
  if (stones.length === 0) return [];

  const validSurfaces: NavNode[] = [];
  for (const s of surfaces) {
    const info = surfaceInfo.get(s.id)!;
    if (role === "foxy") {
      if (!info.isTunnel && info.headroom >= FOXY_H && s.w >= 16) {
        validSurfaces.push({ kind: "surface", id: s.id, x: s.x, topY: s.topY, w: s.w });
      }
    } else if (info.headroom >= HAMSY_ROLL_H && s.w >= 12) {
      validSurfaces.push({ kind: "surface", id: s.id, x: s.x, topY: s.topY, w: s.w });
    }
  }

  const bodyH = role === "foxy" ? FOXY_H : HAMSY_H;
  const validStones = stones.filter((st) => {
    const clearanceH = st.isHeavyTrap && role === "hamsy" ? HAMSY_ROLL_H : bodyH;
    const probe: Rect = {
      x: st.x + 2,
      y: st.topY - clearanceH + 2,
      w: Math.max(4, st.w - 4),
      h: Math.max(4, clearanceH - 4),
    };
    return !hitsStaticOrHazard(level, probe);
  });
  if (validStones.length === 0) return [];

  // Precompute stone -> stone and stone -> surface transitions
  const stoneToStone: number[][] = validStones.map(() => []);
  for (let i = 0; i < validStones.length; i += 1) {
    for (let j = 0; j < validStones.length; j += 1) {
      if (i === j) continue;
      const allowRoll =
        role === "hamsy" &&
        (Boolean(validStones[i].isHeavyTrap) || Boolean(validStones[j].isHeavyTrap));
      if (
        canMoveBetweenNodes(
          level,
          validStones[i],
          validStones[j],
          role,
          env,
          allowRoll,
        )
      ) {
        stoneToStone[i].push(j);
      }
    }
  }

  const edges: NavEdge[] = [];
  for (const startSurf of validSurfaces) {
    const startInfo = surfaceInfo.get(startSurf.id!)!;
    if (role === "hamsy" && startInfo.isTunnel) {
      // Hamsy can only leave a tunnel flush across a heavy_drop/timed_flip
    }

    // BFS over stone indices reached from startSurf
    const distByStone = new Map<number, { hops: number; firstMode: "walk" | "jump" }>();
    const queue: number[] = [];
    for (let si = 0; si < validStones.length; si += 1) {
      const stone = validStones[si];
      const allowRoll = role === "hamsy" && (startInfo.isTunnel || Boolean(stone.isHeavyTrap));
      const mode = canMoveBetweenNodes(level, startSurf, stone, role, env, allowRoll);
      if (!mode) continue;
      if (role === "hamsy" && !startInfo.isTunnel && startInfo.headroom < HAMSY_H && mode === "jump") {
        continue;
      }
      distByStone.set(si, { hops: 1, firstMode: mode });
      queue.push(si);
    }

    while (queue.length > 0) {
      const cur = queue.shift()!;
      const curRec = distByStone.get(cur)!;
      for (const nxt of stoneToStone[cur]) {
        if (!distByStone.has(nxt)) {
          distByStone.set(nxt, {
            hops: curRec.hops + 1,
            firstMode: curRec.firstMode,
          });
          queue.push(nxt);
        }
      }
    }

    if (distByStone.size === 0) continue;

    for (const targetSurf of validSurfaces) {
      if (targetSurf.id === startSurf.id) continue;
      const targetInfo = surfaceInfo.get(targetSurf.id!)!;
      let best: { hops: number; kind: "walk" | "jump" } | null = null;

      for (const [si, rec] of distByStone.entries()) {
        const stone = validStones[si];
        const allowRoll =
          role === "hamsy" && (targetInfo.isTunnel || Boolean(stone.isHeavyTrap));
        const exitMode = canMoveBetweenNodes(
          level,
          stone,
          targetSurf,
          role,
          env,
          allowRoll,
        );
        if (!exitMode) continue;
        if (role === "hamsy" && targetInfo.isTunnel && exitMode !== "walk") {
          continue;
        }
        const kind: "walk" | "jump" =
          rec.hops === 1 && rec.firstMode === "walk" && exitMode === "walk"
            ? "walk"
            : "jump";
        if (!best || rec.hops < best.hops) {
          best = { hops: rec.hops, kind };
        }
      }

      if (best) {
        edges.push({
          fromId: startSurf.id!,
          toId: targetSurf.id!,
          role,
          kind: best.kind,
          cost: best.kind === "walk" ? 1.4 : 2.2 + best.hops * 0.45,
        });
      }
    }
  }

  return edges;
}

function buildHeavyDropFoxyFallEdges(
  level: LevelDef,
  surfaces: NavSurface[],
  surfaceInfo: Map<string, { headroom: number; isTunnel: boolean }>,
  heavyTraps: TrapPlatformSpec[],
  foxyEnv: KinematicEnvelope,
): NavEdge[] {
  if (heavyTraps.length === 0) return [];

  const foxySurfaces = surfaces.filter((s) => {
    const info = surfaceInfo.get(s.id)!;
    return !info.isTunnel && info.headroom >= FOXY_H && s.w >= 16;
  });

  const edges: NavEdge[] = [];
  const seen = new Set<string>();

  for (const trap of heavyTraps) {
    const trapNode: NavNode = {
      kind: "stone",
      x: trap.x,
      topY: trap.y,
      w: trap.w,
    };
    const trapBodyProbe: Rect = {
      x: trap.x + 2,
      y: trap.y - FOXY_H + 2,
      w: Math.max(4, trap.w - 4),
      h: FOXY_H - 4,
    };
    if (hitsStaticOrHazard(level, trapBodyProbe)) continue;

    // 1. Approach surfaces from which Foxy can step or jump onto `trap`
    const approachSurfaces = foxySurfaces.filter(
      (sa) =>
        canMoveBetweenNodes(
          level,
          { kind: "surface", id: sa.id, x: sa.x, topY: sa.topY, w: sa.w },
          trapNode,
          "foxy",
          foxyEnv,
          false,
        ) !== null,
    );
    if (approachSurfaces.length === 0) continue;

    // 2. Lower-deck surfaces beneath `trap` reachable when the trapdoor opens
    const dropStartX = clamp(
      trap.x + trap.w / 2 - FOXY_W / 2,
      trap.x,
      Math.max(trap.x, trap.x + trap.w - FOXY_W),
    );
    const dropStartY = trap.y - FOXY_H;
    const solids = [...level.platforms, ...level.brassGates];

    for (const sb of foxySurfaces) {
      if (sb.topY <= trap.y + trap.h) continue;
      if (sb.x + sb.w <= trap.x - 48 || sb.x >= trap.x + trap.w + 48) continue;

      let landsOnLowerDeck = false;
      for (const vx of [0, 60, -60]) {
        const res = simulateParabolicArc({
          startX: dropStartX,
          startY: dropStartY,
          w: FOXY_W,
          h: FOXY_H,
          vx,
          vy: 0,
          targetRect: { x: sb.x, y: sb.topY, w: sb.w, h: 16 },
          solids,
          hazards: level.hazards,
          gravity: foxyEnv.gravity,
          maxFrames: 180,
        });
        if (res.reached) {
          landsOnLowerDeck = true;
          break;
        }
      }
      if (!landsOnLowerDeck) continue;

      for (const sa of approachSurfaces) {
        if (sa.id === sb.id) continue;
        const key = `${sa.id}->${sb.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        edges.push({
          fromId: sa.id,
          toId: sb.id,
          role: "foxy",
          kind: "fall",
          cost: 1.3 + (sb.topY - trap.y) * 0.002,
        });
      }
    }
  }

  return edges;
}

export const DYNAMIC_KINETICS_PLUGIN: MechanicPlugin = {
  id: DYNAMIC_KINETICS_PLUGIN_ID,

  bakeSprites(offscreen) {
    return {
      logBand: bakeLogSprite(offscreen),
      swoopBirdA: bakeSwoopBirdSprite(offscreen, true),
      swoopBirdB: bakeSwoopBirdSprite(offscreen, false),
      fallingBlock: bakeFallingBlockSprite(offscreen),
      trapHeavy: bakeTrapGrateSprite(offscreen, true),
      trapFlip: bakeTrapGrateSprite(offscreen, false),
    };
  },

  getSolids(state, who) {
    const runtime = ensureKineticsRuntime(state);
    if (!runtime) return [];

    const solids: Rect[] = [];
    const fallingById = new Map(runtime.fallingStates.map((b) => [b.id, b]));
    for (const spec of runtime.fallingBlocks ?? []) {
      const rt = fallingById.get(spec.id);
      const phase = rt?.phase ?? "idle";
      if (phase === "idle" || phase === "shaking") {
        solids.push({ x: spec.x, y: spec.y, w: spec.w, h: spec.h });
      }
    }

    const trapById = new Map(runtime.trapStates.map((t) => [t.id, t]));
    for (const spec of runtime.trapPlatforms ?? []) {
      const rt = trapById.get(spec.id);
      const phase = rt?.phase ?? "closed";
      if (spec.kind === "heavy_drop") {
        if (who === "hamsy" || phase !== "open") {
          solids.push({ x: spec.x, y: spec.y, w: spec.w, h: spec.h });
        }
      } else if (phase !== "open") {
        solids.push({ x: spec.x, y: spec.y, w: spec.w, h: spec.h });
      }
    }

    return solids;
  },

  step(ctx) {
    const runtime = ensureKineticsRuntime(ctx.state);
    if (!runtime) return;

    stepRollingLogs(ctx, runtime);
    stepVerticalBirds(ctx, runtime);
    stepFallingBlocks(ctx, runtime);
    stepTrapPlatforms(ctx, runtime);
  },

  render(ctx, state, sprites, t) {
    const runtime = ensureKineticsRuntime(state);
    if (!runtime) return;

    // 1. Rolling log shelter trench guide rails + active rolling logs
    for (const spawner of runtime.rollingLogs ?? []) {
      for (const notch of spawner.shelters ?? []) {
        ctx.save();
        ctx.fillStyle = "rgba(217, 158, 50, 0.25)";
        ctx.fillRect(notch.x, spawner.deckY - 2, notch.w, 4);
        ctx.strokeStyle = "#e3b254";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(notch.x, spawner.deckY);
        ctx.lineTo(notch.x + notch.w, spawner.deckY);
        ctx.stroke();
        ctx.restore();
      }
    }

    const logSprite = sprites.logBand;
    for (const log of runtime.activeLogs) {
      const r = log.diameter * 0.5;
      const cx = log.x + r;
      const cy = log.y + r;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(log.angle);
      if (logSprite) {
        ctx.drawImage(logSprite, -r, -r, log.diameter, log.diameter);
      } else {
        ctx.fillStyle = "#6e4223";
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#e3b254";
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Vertical hazard birds & anchor_bob range markers
    const birdRtById = new Map(runtime.birdStates.map((b) => [b.id, b]));
    for (const spec of runtime.verticalBirds ?? []) {
      const rt = birdRtById.get(spec.id);
      const y = rt?.y ?? spec.baseY;

      ctx.save();
      ctx.strokeStyle = "rgba(227, 178, 84, 0.28)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(spec.x, spec.baseY - Math.abs(spec.amp));
      ctx.lineTo(spec.x, spec.baseY + Math.abs(spec.amp));
      ctx.stroke();
      ctx.restore();

      if (spec.kind === "hazard") {
        const distracted = (rt?.distractedTimer ?? 0) > 0;
        const wingFrame = !distracted && Math.floor(t * 8) % 2 === 1;
        const birdImg = wingFrame ? sprites.swoopBirdB : sprites.swoopBirdA;
        if (birdImg) {
          ctx.drawImage(birdImg, spec.x - 18, y - 14, 36, 28);
        } else {
          ctx.fillStyle = distracted ? "#7c8899" : "#c98532";
          ctx.fillRect(spec.x - 14, y - 10, 28, 20);
        }
        if (distracted) {
          ctx.fillStyle = "#ffe45c";
          ctx.font = "bold 10px monospace";
          ctx.textAlign = "center";
          ctx.fillText("zZz", spec.x, y - 18);
        }
      }
    }

    // 3. Falling blocks
    const fallingRtById = new Map(runtime.fallingStates.map((b) => [b.id, b]));
    const blockSprite = sprites.fallingBlock;
    for (const spec of runtime.fallingBlocks ?? []) {
      const rt = fallingRtById.get(spec.id);
      const phase = rt?.phase ?? "idle";
      if (phase === "respawning") {
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = "rgba(184, 159, 109, 0.55)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(spec.x, spec.y, spec.w, spec.h);
        ctx.restore();
        continue;
      }

      const jitterX = phase === "shaking" ? Math.sin(t * 58) * 2.5 : 0;
      const drawY = spec.y + (rt?.offsetY ?? 0);
      ctx.save();
      if (phase === "falling") {
        const fallTotal = Math.max(0.05, spec.fallSec ?? 0.45);
        ctx.globalAlpha = Math.max(0.15, (rt?.timer ?? 0) / fallTotal);
      }
      if (blockSprite) {
        ctx.drawImage(blockSprite, spec.x + jitterX, drawY, spec.w, spec.h);
      } else {
        ctx.fillStyle = "#6b4728";
        ctx.fillRect(spec.x + jitterX, drawY, spec.w, spec.h);
        ctx.strokeStyle = "#26181c";
        ctx.strokeRect(spec.x + jitterX, drawY, spec.w, spec.h);
      }
      if (phase === "shaking") {
        ctx.strokeStyle = "#ffbe33";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(spec.x + jitterX, drawY, spec.w, spec.h);
      }
      ctx.restore();
    }

    // 4. Trap platforms
    const trapRtById = new Map(runtime.trapStates.map((tr) => [tr.id, tr]));
    for (const spec of runtime.trapPlatforms ?? []) {
      const rt = trapRtById.get(spec.id);
      const phase = rt?.phase ?? "closed";
      const sprite = spec.kind === "heavy_drop" ? sprites.trapHeavy : sprites.trapFlip;

      if (phase === "open") {
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle =
          spec.kind === "heavy_drop"
            ? "rgba(227, 178, 84, 0.4)"
            : "rgba(139, 199, 217, 0.4)";
        ctx.strokeRect(spec.x, spec.y, spec.w, spec.h);
        ctx.restore();

        ctx.save();
        if (spec.kind === "heavy_drop") {
          ctx.translate(spec.x + 2, spec.y + spec.h * 0.5);
          ctx.rotate(1.25);
          if (sprite) {
            ctx.drawImage(sprite, 0, -spec.h * 0.5, spec.w, spec.h);
          } else {
            ctx.fillStyle = "#8f5429";
            ctx.fillRect(0, -spec.h * 0.5, spec.w, spec.h);
          }
        } else {
          ctx.translate(spec.x + spec.w * 0.5, spec.y + spec.h * 0.5);
          ctx.rotate(1.38);
          if (sprite) {
            ctx.drawImage(sprite, -spec.w * 0.5, -spec.h * 0.5, spec.w, spec.h);
          } else {
            ctx.fillStyle = "#4b6b7a";
            ctx.fillRect(-spec.w * 0.5, -spec.h * 0.5, spec.w, spec.h);
          }
        }
        ctx.restore();
        continue;
      }

      const jitterX =
        spec.kind === "heavy_drop" && phase === "clanking"
          ? Math.sin(t * 64) * 2
          : 0;
      ctx.save();
      if (sprite) {
        ctx.drawImage(sprite, spec.x + jitterX, spec.y, spec.w, spec.h);
      } else {
        ctx.fillStyle = spec.kind === "heavy_drop" ? "#8f5429" : "#4b6b7a";
        ctx.fillRect(spec.x + jitterX, spec.y, spec.w, spec.h);
      }
      if (phase === "clanking" && Math.floor(t * 14) % 2 === 0) {
        ctx.fillStyle = "rgba(255, 190, 51, 0.45)";
        ctx.fillRect(spec.x + jitterX, spec.y, spec.w, spec.h);
      }
      ctx.restore();
    }
  },

  validate(level) {
    const errors: string[] = [];
    const warnings: string[] = [];
    const props = getRawKineticsProps(level.pluginProps);
    if (!props) return { errors, warnings };

    for (const spawner of props.rollingLogs ?? []) {
      if (
        spawner.intervalSec !== undefined &&
        (!Number.isFinite(spawner.intervalSec) || spawner.intervalSec <= 0)
      ) {
        errors.push(
          `rollingLogs "${spawner.id}" must have positive intervalSec (got ${spawner.intervalSec})`,
        );
      }
      if (
        spawner.diameter !== undefined &&
        (!Number.isFinite(spawner.diameter) || spawner.diameter <= 0)
      ) {
        errors.push(
          `rollingLogs "${spawner.id}" must have positive diameter`,
        );
      }
      if (!Number.isFinite(spawner.vx)) {
        errors.push(`rollingLogs "${spawner.id}" has non-finite vx`);
      } else if (spawner.vx === 0) {
        warnings.push(`rollingLogs "${spawner.id}" has vx=0 and will never despawn`);
      }
    }

    const ropeIds = new Set(level.birdRopes.map((r) => r.id));
    for (const bird of props.verticalBirds ?? []) {
      if (bird.kind === "anchor_bob") {
        if (!bird.ropeId || !ropeIds.has(bird.ropeId)) {
          errors.push(
            `verticalBirds "${bird.id}" (anchor_bob) references missing BirdRope "${bird.ropeId ?? ""}"`,
          );
        }
      }
    }

    for (const block of props.fallingBlocks ?? []) {
      if (!Number.isFinite(block.w) || block.w <= 0 || !Number.isFinite(block.h) || block.h <= 0) {
        errors.push(
          `fallingBlocks "${block.id}" must have positive width and height`,
        );
      }
      if (block.shakeSec !== undefined && block.shakeSec <= 0) {
        errors.push(`fallingBlocks "${block.id}" must have positive shakeSec`);
      }
      if (block.fallSec !== undefined && block.fallSec <= 0) {
        errors.push(`fallingBlocks "${block.id}" must have positive fallSec`);
      }
      if (block.respawnSec !== undefined && block.respawnSec <= 0) {
        errors.push(`fallingBlocks "${block.id}" must have positive respawnSec`);
      }
    }

    for (const trap of props.trapPlatforms ?? []) {
      if (!Number.isFinite(trap.w) || trap.w <= 0 || !Number.isFinite(trap.h) || trap.h <= 0) {
        errors.push(
          `trapPlatforms "${trap.id}" must have positive width and height`,
        );
      }
      if (trap.kind === "timed_flip") {
        if (trap.solidSec !== undefined && trap.solidSec <= 0) {
          errors.push(`trapPlatforms "${trap.id}" must have positive solidSec`);
        }
        if (trap.openSec !== undefined && trap.openSec <= 0) {
          errors.push(`trapPlatforms "${trap.id}" must have positive openSec`);
        }
      }
    }

    return { errors, warnings };
  },

  buildSolverEdges(level, surfaces, foxyEnv, hamsyEnv) {
    const props = getRawKineticsProps(level.pluginProps);
    if (!props) return [];

    const surfaceInfo = new Map<string, { headroom: number; isTunnel: boolean }>();
    for (const s of surfaces) {
      surfaceInfo.set(s.id, getSurfaceHeadroomInfo(level, s));
    }

    const fallingStones: NavNode[] = (props.fallingBlocks ?? []).map((b) => ({
      kind: "stone",
      x: b.x,
      topY: b.y,
      w: b.w,
    }));
    const timedFlipStones: NavNode[] = (props.trapPlatforms ?? [])
      .filter((t) => t.kind === "timed_flip")
      .map((t) => ({
        kind: "stone",
        x: t.x,
        topY: t.y,
        w: t.w,
      }));
    const heavyTrapSpecs = (props.trapPlatforms ?? []).filter(
      (t) => t.kind === "heavy_drop",
    );
    const heavyTrapStones: NavNode[] = heavyTrapSpecs.map((t) => ({
      kind: "stone",
      x: t.x,
      topY: t.y,
      w: t.w,
      isHeavyTrap: true,
    }));

    const edges: NavEdge[] = [];

    // 1. Falling blocks + timed_flip chains for BOTH Foxy (no tunnel_roof!) and Hamsy
    const sharedStones = [...fallingStones, ...timedFlipStones];
    edges.push(
      ...buildRoleBridgeEdges(level, surfaces, surfaceInfo, sharedStones, "foxy", foxyEnv),
    );
    edges.push(
      ...buildRoleBridgeEdges(
        level,
        surfaces,
        surfaceInfo,
        [...sharedStones, ...heavyTrapStones],
        "hamsy",
        hamsyEnv,
      ),
    );

    // 2. Heavy-drop trapdoor split: Foxy falls down to lower-deck surface beneath trapdoor
    edges.push(
      ...buildHeavyDropFoxyFallEdges(
        level,
        surfaces,
        surfaceInfo,
        heavyTrapSpecs,
        foxyEnv,
      ),
    );

    return edges;
  },
};

export function registerDynamicKineticsPlugin(): void {
  registerMechanicPlugin(DYNAMIC_KINETICS_PLUGIN);
}

registerDynamicKineticsPlugin();
