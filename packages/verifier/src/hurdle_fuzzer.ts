import {
  FIXED_DT,
  FOXY_H,
  FOXY_W,
  HAMSY_H,
  HAMSY_ROLL_H,
  HAMSY_ROLL_W,
  HAMSY_W,
  type CharacterId,
  type GameState,
  type LevelDef,
  type PlayerInput,
  type Rect,
  createLevelStateFromDef,
  emptyInput,
  getActiveSolids,
  resolveStageLevel,
  stepGame,
} from "@hamsy/engine";

export type HurdleKind =
  | "wall"
  | "platform_edge"
  | "brass_gate"
  | "tunnel_roof"
  | "sentry";

export interface HurdleFuzzSentry {
  id: string;
  x: number;
  y: number;
  minX: number;
  maxX: number;
  visionRange: number;
  visionHeight?: number;
}

export interface HurdleDescriptor {
  id: string;
  kind: HurdleKind;
  rect?: Rect;
  clearance?: number;
  sentry?: HurdleFuzzSentry;
}

export type HurdleFuzzViolationType = "barrier_crossed" | "solid_overlap";

export interface HurdleFuzzViolation {
  stageId: string;
  hurdleId: string;
  hurdleKind: HurdleKind;
  side: "left" | "right" | "under" | "sentry";
  actor: CharacterId;
  scenario: string;
  type: HurdleFuzzViolationType;
  frame: number;
  hero: Rect;
  solid: Rect;
  overlapX?: number;
  overlapY?: number;
  detail: string;
}

export interface HurdleFuzzResult {
  stageId: string;
  levelIndex: number;
  hurdles: HurdleDescriptor[];
  scenariosRun: number;
  scenariosSkipped: number;
  framesSimulated: number;
  violations: HurdleFuzzViolation[];
}

type Side = "left" | "right";
type HurdleSide = Side | "under" | "sentry";

interface BarrierRef {
  descriptor: HurdleDescriptor;
  rect: Rect;
  gateId?: string;
}

interface Placement {
  x: number;
  y: number;
  grounded: boolean;
}

interface InputFrame {
  foxy: PlayerInput;
  hamsy: PlayerInput;
}

interface ScenarioSpec {
  barrier: BarrierRef;
  side: HurdleSide;
  actor: CharacterId;
  scenario: string;
  frames: number;
  placement: Placement;
  isolateHazards: boolean;
  requiresOpenSpaceForHamsy?: boolean;
  prepare?: (state: GameState) => boolean;
  inputs: (frame: number) => InputFrame;
}

interface Recorder {
  stageId: string;
  violations: HurdleFuzzViolation[];
  seen: Set<string>;
}

const OVERLAP_EPSILON = 0.5;
const BARRIER_CROSS_EPSILON = 0.01;
const TELEPORT_DISTANCE = 20;

function input(partial: Partial<PlayerInput> = {}): PlayerInput {
  return { ...emptyInput(), ...partial };
}

function rectEqual(a: Rect, b: Rect): boolean {
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
}

function overlapX(a: Rect, b: Rect): number {
  return Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
}

function overlapY(a: Rect, b: Rect): number {
  return Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
}

function solidOverlap(
  hero: Rect,
  solids: Rect[],
): { solid: Rect; ox: number; oy: number } | null {
  for (const solid of solids) {
    const ox = overlapX(hero, solid);
    const oy = overlapY(hero, solid);
    if (ox > OVERLAP_EPSILON && oy > OVERLAP_EPSILON) {
      return { solid, ox, oy };
    }
  }
  return null;
}

function snapshotHero(hero: Rect): Rect {
  return { x: hero.x, y: hero.y, w: hero.w, h: hero.h };
}

function heroDims(actor: CharacterId): { w: number; h: number } {
  return actor === "foxy"
    ? { w: FOXY_W, h: FOXY_H }
    : { w: HAMSY_W, h: HAMSY_H };
}

function getBarrierSolidRect(
  state: GameState,
  barrier: BarrierRef,
): Rect | null {
  if (!barrier.gateId) return barrier.rect;
  const gate = state.brassGates.find((g) => g.id === barrier.gateId);
  if (!gate || gate.openProgress >= 0.7) return null;
  return {
    x: gate.x,
    y: gate.y,
    w: gate.w,
    h: gate.h * (1 - gate.openProgress),
  };
}

function recordViolation(recorder: Recorder, violation: HurdleFuzzViolation): void {
  const solidKey = `${Math.round(violation.solid.x)},${Math.round(violation.solid.y)},${Math.round(violation.solid.w)},${Math.round(violation.solid.h)}`;
  const key = [
    violation.hurdleId,
    violation.side,
    violation.actor,
    violation.scenario,
    violation.type,
    solidKey,
  ].join("|");
  if (recorder.seen.has(key)) return;
  recorder.seen.add(key);
  recorder.violations.push(violation);
}

function createScenarioState(
  level: LevelDef,
  isolateHazards: boolean,
): GameState {
  const state = createLevelStateFromDef(level, -1);
  // Keep closed gates deterministic and isolate collision physics from
  // mechanism openings / ground hazards that are verified elsewhere.
  state.valves = [];
  state.plates = [];
  if (isolateHazards) {
    state.hazards = [];
    state.sentries = [];
  } else {
    state.hazards = [];
  }
  state.decoy = null;
  return state;
}

function placeHero(
  state: GameState,
  actor: CharacterId,
  placement: Placement,
  side: HurdleSide,
): void {
  if (actor === "foxy") {
    const f = state.foxy;
    f.x = placement.x;
    f.y = placement.y;
    f.w = FOXY_W;
    f.h = FOXY_H;
    f.vx = 0;
    f.vy = 0;
    f.onGround = placement.grounded;
    f.coyoteTimer = placement.grounded ? 0.1 : 0;
    f.jumpBufferTimer = 0;
    f.jumpRising = false;
    f.dashTimer = 0;
    f.dashCooldown = 0;
    f.hasAirDashed = false;
    f.swingRopeId = null;
    f.swingRadius = 0;
    f.swingCooldown = 0;
    f.tossCooldown = 0;
    f.decoyCooldown = 0;
    f.facing = side === "left" ? 1 : -1;
  } else {
    const h = state.hamsy;
    h.x = placement.x;
    h.y = placement.y;
    h.w = HAMSY_W;
    h.h = HAMSY_H;
    h.vx = 0;
    h.vy = 0;
    h.onGround = placement.grounded;
    h.coyoteTimer = placement.grounded ? 0.1 : 0;
    h.jumpBufferTimer = 0;
    h.jumpRising = false;
    h.rolling = false;
    h.rollAngle = 0;
    h.wrenching = false;
    h.inWheelId = null;
    h.onFoxyHead = false;
    h.jetpackActive = false;
    h.facing = side === "left" ? 1 : -1;
  }
}

function standingRectAt(
  level: LevelDef,
  barrier: BarrierRef,
  actor: CharacterId,
  side: Side,
  y: number,
): { rect: Rect; x: number } {
  const dims = heroDims(actor);
  const x =
    side === "left"
      ? barrier.rect.x - dims.w
      : barrier.rect.x + barrier.rect.w;
  return {
    x,
    rect: { x, y, w: dims.w, h: dims.h },
  };
}

function findSidePlacement(
  level: LevelDef,
  barrier: BarrierRef,
  actor: CharacterId,
  side: Side,
): Placement | null {
  const dims = heroDims(actor);
  const probe = createScenarioState(level, true);
  const solids = getActiveSolids(probe, actor);
  const dimsW = dims.w;
  const dimsH = dims.h;
  const x =
    side === "left"
      ? barrier.rect.x - dimsW
      : barrier.rect.x + barrier.rect.w;
  if (x < 0 || x + dimsW > level.worldWidth) return null;

  const candidates: Array<{ y: number; grounded: boolean }> = [];
  const pushCandidate = (y: number, grounded: boolean) => {
    if (!Number.isFinite(y)) return;
    if (candidates.some((c) => Math.abs(c.y - y) < 0.001 && c.grounded === grounded)) return;
    candidates.push({ y, grounded });
  };

  // Prefer floor-supported placements flush to the barrier's vertical face.
  for (const solid of solids) {
    if (x + dimsW <= solid.x || x >= solid.x + solid.w) continue;
    pushCandidate(solid.y - dimsH, true);
  }
  // Free-air alignments cover elevated/free-floating platform and lintel faces.
  pushCandidate(barrier.rect.y + barrier.rect.h - dimsH, false);
  pushCandidate(barrier.rect.y + barrier.rect.h * 0.5 - dimsH * 0.5, false);
  pushCandidate(barrier.rect.y, false);

  const valid: Array<{ placement: Placement; overlap: number; rank: number }> = [];
  for (const candidate of candidates) {
    if (candidate.y < 0 || candidate.y + dimsH > level.worldHeight) continue;
    const rect: Rect = { x, y: candidate.y, w: dimsW, h: dimsH };
    const oy = overlapY(rect, barrier.rect);
    if (oy <= BARRIER_CROSS_EPSILON) continue;
    // Flush placement must not already be embedded in another solid.
    const blocked = solids.some(
      (solid) =>
        !rectEqual(solid, barrier.rect) &&
        overlapX(rect, solid) > OVERLAP_EPSILON &&
        overlapY(rect, solid) > OVERLAP_EPSILON,
    );
    if (blocked) continue;
    const rank = candidate.grounded ? 0 : 1;
    valid.push({
      placement: { x, y: candidate.y, grounded: candidate.grounded },
      overlap: oy,
      rank,
    });
  }
  if (valid.length === 0) return null;
  valid.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    if (Math.abs(b.overlap - a.overlap) > 0.001) return b.overlap - a.overlap;
    return a.placement.y - b.placement.y;
  });
  return valid[0].placement;
}

function floorBelowRoof(
  level: LevelDef,
  roof: Rect,
): { floor: PlatformLike; clearance: number } | null {
  const roofBottom = roof.y + roof.h;
  const floors = level.platforms
    .filter(
      (p) =>
        !rectEqual(p, roof) &&
        p.y >= roofBottom &&
        p.x < roof.x + roof.w &&
        p.x + p.w > roof.x,
    )
    .sort((a, b) => a.y - b.y);
  const floor = floors[0];
  if (!floor) return null;
  return { floor, clearance: floor.y - roofBottom };
}

interface PlatformLike extends Rect {
  kind?: string;
}

function buildBarriers(level: LevelDef): BarrierRef[] {
  const barriers: BarrierRef[] = [];
  level.platforms.forEach((platform, index) => {
    const isTunnel = platform.kind === "tunnel_roof";
    const kind: HurdleKind = isTunnel
      ? "tunnel_roof"
      : platform.h >= 60 && platform.w <= 80
        ? "wall"
        : "platform_edge";
    const id = isTunnel ? `tunnel_roof_${index}` : `${kind}_${index}`;
    const rect = { x: platform.x, y: platform.y, w: platform.w, h: platform.h };
    const tunnelInfo = isTunnel ? floorBelowRoof(level, rect) : null;
    barriers.push({
      descriptor: {
        id,
        kind,
        rect,
        ...(tunnelInfo ? { clearance: tunnelInfo.clearance } : {}),
      },
      rect,
    });
  });
  level.brassGates.forEach((gate, index) => {
    const rect = { x: gate.x, y: gate.y, w: gate.w, h: gate.h };
    barriers.push({
      descriptor: {
        id: `brass_gate_${gate.id ?? index}`,
        kind: "brass_gate",
        rect,
      },
      rect,
      gateId: gate.id,
    });
  });
  return barriers;
}

function buildSentryDescriptors(level: LevelDef): HurdleDescriptor[] {
  return level.sentries.map((sentry, index) => ({
    id: `sentry_${sentry.id ?? index}`,
    kind: "sentry" as const,
    sentry: {
      id: sentry.id,
      x: sentry.x,
      y: sentry.y,
      minX: sentry.minX,
      maxX: sentry.maxX,
      visionRange: sentry.visionRange,
      ...(sentry.visionHeight !== undefined
        ? { visionHeight: sentry.visionHeight }
        : {}),
    },
  }));
}

function prepareHamsyRolledFlush(
  state: GameState,
  barrier: BarrierRef,
  side: Side,
): boolean {
  const h = state.hamsy;
  const x =
    side === "left"
      ? barrier.rect.x - HAMSY_ROLL_W
      : barrier.rect.x + barrier.rect.w;
  const yBottom = h.y + HAMSY_H;
  h.x = x;
  h.y = yBottom - HAMSY_ROLL_H;
  h.w = HAMSY_ROLL_W;
  h.h = HAMSY_ROLL_H;
  h.rolling = true;
  h.vx = 0;
  h.vy = 0;
  return true;
}

function prepareHamsyJetpack(state: GameState): boolean {
  const h = state.hamsy;
  h.jetpackUnlocked = true;
  h.jetpackFuel = 1;
  h.acornChargesHeld = 1;
  h.jetpackActive = false;
  return true;
}

function prepareHeadCarry(state: GameState): boolean {
  const h = state.hamsy;
  const f = state.foxy;
  h.x = f.x + (f.w - HAMSY_W) / 2;
  h.y = f.y - HAMSY_H;
  h.w = HAMSY_W;
  h.h = HAMSY_H;
  h.vx = 0;
  h.vy = 0;
  h.rolling = false;
  h.onGround = true;
  h.onFoxyHead = true;
  h.coyoteTimer = 0.1;
  h.jumpBufferTimer = 0;
  return true;
}

function prepareTunnelRollUnder(
  level: LevelDef,
  roof: Rect,
  floorTop: number,
): Placement | null {
  const probe = createScenarioState(level, true);
  const solids = getActiveSolids(probe, "hamsy");
  const candidates = [
    roof.x + 4,
    roof.x - HAMSY_ROLL_W - 2,
    roof.x + Math.max(4, (roof.w - HAMSY_ROLL_W) / 2),
  ];
  for (const x of candidates) {
    if (x < 0 || x + HAMSY_ROLL_W > level.worldWidth) continue;
    const y = floorTop - HAMSY_ROLL_H;
    if (y < 0 || y + HAMSY_ROLL_H > level.worldHeight) continue;
    const rect: Rect = { x, y, w: HAMSY_ROLL_W, h: HAMSY_ROLL_H };
    const blocked = solids.some(
      (solid) =>
        overlapX(rect, solid) > OVERLAP_EPSILON &&
        overlapY(rect, solid) > OVERLAP_EPSILON,
    );
    if (!blocked) return { x, y, grounded: true };
  }
  return null;
}

function prepareTunnelToggleUnder(
  level: LevelDef,
  roof: Rect,
  floorTop: number,
): Placement | null {
  const probe = createScenarioState(level, true);
  const solids = getActiveSolids(probe, "hamsy");
  const x = roof.x + Math.max(2, (roof.w - HAMSY_W) / 2);
  const y = floorTop - HAMSY_H;
  if (x < 0 || x + HAMSY_W > level.worldWidth) return null;
  if (y < 0 || y + HAMSY_H > level.worldHeight) return null;
  const rect: Rect = { x, y, w: HAMSY_W, h: HAMSY_H };
  const blocked = solids.some(
    (solid) =>
      !rectEqual(solid, roof) &&
      overlapX(rect, solid) > OVERLAP_EPSILON &&
      overlapY(rect, solid) > OVERLAP_EPSILON,
  );
  return blocked ? null : { x, y, grounded: true };
}

function sentryPlacement(
  level: LevelDef,
  sentry: HurdleFuzzSentry,
  actor: CharacterId,
): Placement | null {
  const dims = heroDims(actor);
  const probe = createScenarioState(level, false);
  const solids = getActiveSolids(probe, actor);
  const center = Math.max(sentry.minX, Math.min(sentry.maxX, sentry.x));
  const floors = level.platforms
    .filter(
      (p) =>
        p.y > sentry.y &&
        p.x + p.w > sentry.minX &&
        p.x < sentry.maxX,
    )
    .sort((a, b) => a.y - b.y);
  for (const floor of floors) {
    const lo = Math.max(floor.x, floor.x + 2, sentry.minX - 40);
    const hi = Math.min(
      floor.x + floor.w - dims.w,
      floor.x + floor.w - 2,
      sentry.maxX + 40 - dims.w,
    );
    if (hi < lo) continue;
    const x = Math.max(lo, Math.min(hi, center - dims.w / 2));
    const y = floor.y - dims.h;
    if (x < 0 || y < 0 || x + dims.w > level.worldWidth || y + dims.h > level.worldHeight) {
      continue;
    }
    const rect: Rect = { x, y, w: dims.w, h: dims.h };
    const blocked = solids.some(
      (solid) =>
        overlapX(rect, solid) > OVERLAP_EPSILON &&
        overlapY(rect, solid) > OVERLAP_EPSILON,
    );
    if (!blocked) return { x, y, grounded: true };
  }
  return null;
}

function runScenario(
  level: LevelDef,
  spec: ScenarioSpec,
  recorder: Recorder,
  counters: { scenariosRun: number; scenariosSkipped: number; framesSimulated: number },
  barriers: BarrierRef[],
): void {
  const state = createScenarioState(level, spec.isolateHazards);
  placeHero(state, spec.actor, spec.placement, spec.side);
  if (spec.prepare && !spec.prepare(state)) {
    counters.scenariosSkipped += 1;
    return;
  }

  // Guard against an invalid probe placement before running real ticks.
  for (const who of ["foxy", "hamsy"] as const) {
    const hero = who === "foxy" ? state.foxy : state.hamsy;
    if (solidOverlap(hero, getActiveSolids(state, who))) {
      counters.scenariosSkipped += 1;
      return;
    }
  }

  counters.scenariosRun += 1;
  let prevFoxy = snapshotHero(state.foxy);
  let prevHamsy = snapshotHero(state.hamsy);
  let prevFoxyHearts = state.foxy.hearts;
  let prevHamsyHearts = state.hamsy.hearts;
  let prevFoxyInvuln = state.foxy.invulnTimer;
  let prevHamsyInvuln = state.hamsy.invulnTimer;

  for (let frame = 0; frame < spec.frames; frame += 1) {
    const frameInput = spec.inputs(frame);
    stepGame(state, frameInput.foxy, frameInput.hamsy, FIXED_DT);
    counters.framesSimulated += 1;

    const curFoxy = snapshotHero(state.foxy);
    const curHamsy = snapshotHero(state.hamsy);
    const nextFoxyHearts = state.foxy.hearts;
    const nextHamsyHearts = state.hamsy.hearts;
    const nextFoxyInvuln = state.foxy.invulnTimer;
    const nextHamsyInvuln = state.hamsy.invulnTimer;

    for (const who of ["foxy", "hamsy"] as const) {
      const hero = who === "foxy" ? state.foxy : state.hamsy;
      const prev = who === "foxy" ? prevFoxy : prevHamsy;
      const cur = who === "foxy" ? curFoxy : curHamsy;
      const prevHearts = who === "foxy" ? prevFoxyHearts : prevHamsyHearts;
      const prevInvuln = who === "foxy" ? prevFoxyInvuln : prevHamsyInvuln;
      const nextHearts = who === "foxy" ? nextFoxyHearts : nextHamsyHearts;
      const nextInvuln = who === "foxy" ? nextFoxyInvuln : nextHamsyInvuln;
      const heroRect = snapshotHero(hero);

      // 1. End-of-frame solid overlap (> 0.5px on both axes).
      const solids = getActiveSolids(state, who);
      for (const solid of solids) {
        const ox = overlapX(heroRect, solid);
        const oy = overlapY(heroRect, solid);
        if (ox > OVERLAP_EPSILON && oy > OVERLAP_EPSILON) {
          recordViolation(recorder, {
            stageId: recorder.stageId,
            hurdleId: spec.barrier.descriptor.id,
            hurdleKind: spec.barrier.descriptor.kind,
            side: spec.side,
            actor: who,
            scenario: spec.scenario,
            type: "solid_overlap",
            frame,
            hero: heroRect,
            solid: { ...solid },
            overlapX: ox,
            overlapY: oy,
            detail: `${who} overlaps solid by ${ox.toFixed(2)}x${oy.toFixed(2)}px`,
          });
        }
      }

      // 2. Barrier-center crossing while that barrier is solid/closed.
      const hitCheckpoint =
        Math.abs(cur.x - hero.checkpointX) < 0.01 &&
        Math.abs(cur.y - hero.checkpointY) < 0.01 &&
        (Math.abs(prev.x - hero.checkpointX) > TELEPORT_DISTANCE ||
          Math.abs(prev.y - hero.checkpointY) > TELEPORT_DISTANCE);
      const respawned =
        nextHearts < prevHearts ||
        nextInvuln > prevInvuln + 0.1 ||
        prev.y > state.worldHeight + 30 ||
        hitCheckpoint;
      if (respawned) continue;

      const prevCx = prev.x + prev.w * 0.5;
      const curCx = cur.x + cur.w * 0.5;
      for (const barrier of barriers) {
        const solidRect = getBarrierSolidRect(state, barrier);
        if (!solidRect) continue;
        const barrierCx = solidRect.x + solidRect.w * 0.5;
        const crossed =
          (prevCx < barrierCx && curCx > barrierCx) ||
          (prevCx > barrierCx && curCx < barrierCx);
        if (!crossed) continue;
        const overlapsVertically =
          overlapY(prev, solidRect) > BARRIER_CROSS_EPSILON &&
          overlapY(cur, solidRect) > BARRIER_CROSS_EPSILON;
        if (!overlapsVertically) continue;
        recordViolation(recorder, {
          stageId: recorder.stageId,
          hurdleId: barrier.descriptor.id,
          hurdleKind: barrier.descriptor.kind,
          side: spec.side,
          actor: who,
          scenario: spec.scenario,
          type: "barrier_crossed",
          frame,
          hero: heroRect,
          solid: solidRect,
          detail: `${who} center crossed solid barrier center at x=${barrierCx.toFixed(1)}`,
        });
      }
    }

    prevFoxy = curFoxy;
    prevHamsy = curHamsy;
    prevFoxyHearts = nextFoxyHearts;
    prevHamsyHearts = nextHamsyHearts;
    prevFoxyInvuln = nextFoxyInvuln;
    prevHamsyInvuln = nextHamsyInvuln;
  }
}

function sideScenarios(
  level: LevelDef,
  barrier: BarrierRef,
  side: Side,
  placement: Placement,
): ScenarioSpec[] {
  const toward = side === "left" ? "right" : "left";
  const hamsyOnly = (frameInput: Partial<PlayerInput>): InputFrame => ({
    foxy: input(),
    hamsy: input({ [toward]: true, ...frameInput }),
  });
  const foxyOnly = (frameInput: Partial<PlayerInput>): InputFrame => ({
    foxy: input({ [toward]: true, ...frameInput }),
    hamsy: input(),
  });
  const scenarios: ScenarioSpec[] = [];

  // Hamsy button-abuse matrix.
  scenarios.push({
    barrier,
    side,
    actor: "hamsy",
    scenario: "hamsy_roll_into",
    frames: 24,
    placement,
    isolateHazards: true,
    inputs: () => hamsyOnly({ ability1: true }),
  });
  scenarios.push({
    barrier,
    side,
    actor: "hamsy",
    scenario: "hamsy_unroll_flush",
    frames: 24,
    placement,
    isolateHazards: true,
    prepare: (state) => prepareHamsyRolledFlush(state, barrier, side),
    inputs: () => hamsyOnly({ ability1: false }),
  });
  scenarios.push({
    barrier,
    side,
    actor: "hamsy",
    scenario: "hamsy_roll_toggle_spam",
    frames: 20,
    placement,
    isolateHazards: true,
    inputs: (frame) => hamsyOnly({ ability1: frame % 2 === 0 }),
  });
  scenarios.push({
    barrier,
    side,
    actor: "hamsy",
    scenario: "hamsy_roll_jump",
    frames: 26,
    placement,
    isolateHazards: true,
    inputs: () => hamsyOnly({ ability1: true, jump: true }),
  });
  scenarios.push({
    barrier,
    side,
    actor: "hamsy",
    scenario: "hamsy_repulsor",
    frames: 24,
    placement,
    isolateHazards: true,
    inputs: () => hamsyOnly({ ability3: true }),
  });
  scenarios.push({
    barrier,
    side,
    actor: "hamsy",
    scenario: "hamsy_jetpack",
    frames: 26,
    placement,
    isolateHazards: true,
    prepare: prepareHamsyJetpack,
    inputs: () => hamsyOnly({ ability2: true }),
  });

  // Foxy button-abuse matrix.
  scenarios.push({
    barrier,
    side,
    actor: "foxy",
    scenario: "foxy_dash_into",
    frames: 24,
    placement,
    isolateHazards: true,
    inputs: () => foxyOnly({ ability1: true }),
  });
  scenarios.push({
    barrier,
    side,
    actor: "foxy",
    scenario: "foxy_jump_dash_into",
    frames: 28,
    placement,
    isolateHazards: true,
    inputs: (frame) =>
      foxyOnly({
        jump: frame < 12,
        ability1: frame >= 6 && frame < 18,
      }),
  });
  scenarios.push({
    barrier,
    side,
    actor: "foxy",
    scenario: "foxy_head_carry_walk",
    frames: 24,
    placement,
    isolateHazards: true,
    prepare: prepareHeadCarry,
    inputs: () => ({ foxy: input({ [toward]: true }), hamsy: input() }),
  });
  scenarios.push({
    barrier,
    side,
    actor: "foxy",
    scenario: "foxy_head_carry_dash",
    frames: 24,
    placement,
    isolateHazards: true,
    prepare: prepareHeadCarry,
    inputs: (frame) => ({
      foxy: input({
        [toward]: true,
        ability1: frame >= 4 && frame < 16,
      }),
      hamsy: input(),
    }),
  });

  return scenarios;
}

function tunnelScenarios(
  level: LevelDef,
  barrier: BarrierRef,
): ScenarioSpec[] {
  const roof = barrier.descriptor.rect;
  if (!roof) return [];
  const info = floorBelowRoof(level, roof);
  if (!info) return [];
  const scenarios: ScenarioSpec[] = [];
  const rollPlacement = prepareTunnelRollUnder(level, roof, info.floor.y);
  if (rollPlacement) {
    const frames = Math.min(
      140,
      Math.ceil((roof.w + 80) / (260 / 60)) + 20,
    );
    scenarios.push({
      barrier,
      side: "under",
      actor: "hamsy",
      scenario: "hamsy_roll_under_tunnel",
      frames,
      placement: rollPlacement,
      isolateHazards: true,
      prepare: (state) => {
        const h = state.hamsy;
        h.x = rollPlacement.x;
        h.y = rollPlacement.y;
        h.w = HAMSY_ROLL_W;
        h.h = HAMSY_ROLL_H;
        h.rolling = true;
        h.onGround = true;
        h.coyoteTimer = 0.1;
        return true;
      },
      inputs: () => ({
        foxy: input(),
        hamsy: input({ right: true, ability1: true }),
      }),
    });
  }
  const togglePlacement = prepareTunnelToggleUnder(level, roof, info.floor.y);
  if (togglePlacement) {
    scenarios.push({
      barrier,
      side: "under",
      actor: "hamsy",
      scenario: "hamsy_toggle_under_tunnel",
      frames: 20,
      placement: togglePlacement,
      isolateHazards: true,
      inputs: (frame) => ({
        foxy: input(),
        hamsy: input({ right: true, ability1: frame % 2 === 0 }),
      }),
    });
  }
  return scenarios;
}

function sentryScenarios(
  level: LevelDef,
  sentry: HurdleFuzzSentry,
): ScenarioSpec[] {
  const barrier: BarrierRef = {
    descriptor: {
      id: `sentry_${sentry.id}`,
      kind: "sentry",
      sentry,
    },
    rect: {
      x: sentry.minX,
      y: sentry.y,
      w: Math.max(1, sentry.maxX - sentry.minX),
      h: Math.max(1, sentry.visionHeight ?? 130),
    },
  };
  const scenarios: ScenarioSpec[] = [];
  const foxyPlacement = sentryPlacement(level, sentry, "foxy");
  if (foxyPlacement) {
    const toward = sentry.x >= foxyPlacement.x ? "right" : "left";
    scenarios.push({
      barrier,
      side: "sentry",
      actor: "foxy",
      scenario: "foxy_sentry_button_abuse",
      frames: 30,
      placement: foxyPlacement,
      isolateHazards: false,
      inputs: (frame) => ({
        foxy: input({
          [toward]: true,
          jump: frame < 8,
          ability1: frame >= 8 && frame < 18,
          ability3: frame < 20,
        }),
        hamsy: input(),
      }),
    });
  }
  const hamsyPlacement = sentryPlacement(level, sentry, "hamsy");
  if (hamsyPlacement) {
    const toward = sentry.x >= hamsyPlacement.x ? "right" : "left";
    scenarios.push({
      barrier,
      side: "sentry",
      actor: "hamsy",
      scenario: "hamsy_sentry_button_abuse",
      frames: 30,
      placement: hamsyPlacement,
      isolateHazards: false,
      prepare: prepareHamsyJetpack,
      inputs: (frame) => ({
        foxy: input(),
        hamsy: input({
          [toward]: true,
          ability1: frame < 8 || (frame >= 16 && frame < 22),
          ability2: frame >= 22,
          ability3: frame >= 8 && frame < 16,
          jump: frame >= 12 && frame < 18,
        }),
      }),
    });
  }
  return scenarios;
}

/**
 * Adversarial Button-Fuzz Playtester V4.
 *
 * Enumerates every platform/wall edge, closed brass gate, tunnel_roof clearance,
 * and sentry in a LevelDef, places both heroes flush against barrier sides, and
 * exercises an adversarial button-abuse matrix with real 60Hz `stepGame` ticks.
 */
export function fuzzLevelDefHurdles(
  level: LevelDef,
  levelIndex = -1,
): HurdleFuzzResult {
  const barriers = buildBarriers(level);
  const sentries = buildSentryDescriptors(level);
  const hurdles: HurdleDescriptor[] = [
    ...barriers.map((b) => b.descriptor),
    ...sentries,
  ];
  const recorder: Recorder = { stageId: level.id, violations: [], seen: new Set<string>() };
  const counters = {
    scenariosRun: 0,
    scenariosSkipped: 0,
    framesSimulated: 0,
  };

  for (const barrier of barriers) {
    for (const side of ["left", "right"] as const) {
      for (const actor of ["foxy", "hamsy"] as const) {
        const placement = findSidePlacement(level, barrier, actor, side);
        if (!placement) {
          counters.scenariosSkipped += 1;
          continue;
        }
        for (const scenario of sideScenarios(level, barrier, side, placement)) {
          if (scenario.actor !== actor) continue;
          runScenario(level, scenario, recorder, counters, barriers);
        }
      }
    }
    if (barrier.descriptor.kind === "tunnel_roof") {
      for (const scenario of tunnelScenarios(level, barrier)) {
        runScenario(level, scenario, recorder, counters, barriers);
      }
    }
  }

  for (const descriptor of sentries) {
    if (!descriptor.sentry) continue;
    for (const scenario of sentryScenarios(level, descriptor.sentry)) {
      runScenario(level, scenario, recorder, counters, barriers);
    }
  }

  return {
    stageId: level.id,
    levelIndex,
    hurdles,
    scenariosRun: counters.scenariosRun,
    scenariosSkipped: counters.scenariosSkipped,
    framesSimulated: counters.framesSimulated,
    violations: recorder.violations,
  };
}

/**
 * Fuzzes one registered stage by numeric registry index (see `getAllStageModules`).
 */
export function fuzzStageHurdles(levelIndex: number): HurdleFuzzResult {
  const level = resolveStageLevel(levelIndex);
  return fuzzLevelDefHurdles(level, levelIndex);
}
