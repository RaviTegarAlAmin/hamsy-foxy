import {
  FOXY_H,
  HAMSY_H,
  type BanterLine,
  type BirdRope,
  type BrassGate,
  type BrassValve,
  type CheckpointFlag,
  type FuelAcornNut,
  type GearBridge,
  type Hazard,
  type LevelDef,
  type Platform,
  type PressurePlate,
  type PuzzleBlockSpec,
  type SignHint,
  type Sunseed,
} from "../types.js";
import {
  DEFAULT_SAFETY_MARGIN,
  checkRhythmConstraints,
  computeFoxyEnvelope,
  computeHamsyEnvelope,
} from "./kinematics.js";
import type {
  KinematicEnvelope,
  LevelConstraintSpec,
  PcgGenerationResult,
  PuzzleBlockKind,
  SolverReport,
} from "./types.js";

const WORLD_HEIGHT = 580;
const GROUND_Y = 480;
const GROUND_H = WORLD_HEIGHT - GROUND_Y;
const HAZARD_Y = WORLD_HEIGHT - 30;
const HAZARD_H = 30;
const TUNNEL_CLEARANCE = 26;

const HIGH_STRESS_BLOCKS: ReadonlySet<PuzzleBlockKind> = new Set([
  "bird_rope_chasm",
  "acorn_jetpack_vault",
  "dash_plate_bridge",
]);

/**
 * Deterministic 32-bit seeded PRNG (Mulberry32).
 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  const lo = Math.ceil(min);
  const hi = Math.floor(max);
  if (hi <= lo) return lo;
  return lo + Math.floor(rng() * (hi - lo + 1));
}

function deriveAttemptSeed(baseSeed: number, attempt: number): number {
  return (baseSeed + Math.imul(attempt, 7919)) >>> 0;
}

interface BuilderContext {
  spec: LevelConstraintSpec;
  attempt: number;
  rng: () => number;
  foxyEnv: KinematicEnvelope;
  hamsyEnv: KinematicEnvelope;
  platforms: Platform[];
  gearBridges: Omit<GearBridge, "extended" | "progress">[];
  brassGates: Omit<BrassGate, "open" | "openProgress">[];
  valves: Omit<BrassValve, "progress" | "activated" | "roleOnly">[];
  plates: Omit<PressurePlate, "pressed">[];
  birdRopes: Omit<BirdRope, "unlocked" | "angle" | "angularVel" | "swingCount">[];
  hazards: Hazard[];
  sunseeds: Omit<Sunseed, "collected">[];
  fuelNuts: Omit<FuelAcornNut, "available" | "regrowTimer">[];
  checkpoints: Omit<CheckpointFlag, "reached">[];
  hints: SignHint[];
  banter: BanterLine[];
  puzzleFlow: PuzzleBlockSpec[];
}

function addGround(ctx: BuilderContext, x: number, w: number): void {
  if (w <= 0) return;
  ctx.platforms.push({
    x,
    y: GROUND_Y,
    w,
    h: GROUND_H,
    kind: "mossy",
  });
}

/**
 * Merges horizontally flush mossy ground slabs at GROUND_Y into continuous clean floors.
 */
function mergeContiguousGround(platforms: Platform[]): Platform[] {
  const grounds: Platform[] = [];
  const others: Platform[] = [];

  for (const p of platforms) {
    if (p.kind === "mossy" && p.y === GROUND_Y && p.h === GROUND_H) {
      grounds.push({ ...p });
    } else {
      others.push(p);
    }
  }

  grounds.sort((a, b) => a.x - b.x);
  const merged: Platform[] = [];
  for (const g of grounds) {
    const prev = merged[merged.length - 1];
    if (prev && g.x <= prev.x + prev.w) {
      prev.w = Math.max(prev.x + prev.w, g.x + g.w) - prev.x;
    } else {
      merged.push(g);
    }
  }

  return [...others, ...merged];
}

/**
 * Block 1: `wheel_bridge`
 * Hamsy rolls through a 26px riveted tunnel to run a Brass Hamster Wheel,
 * extending Foxy's high Gear Bridge (climbed via 2 Foxy-height steps <= safeJumpHeight)
 * and raising the upper lock & alcove shutter.
 */
function compileWheelBridge(
  ctx: BuilderContext,
  index: number,
  x0: number,
): number {
  const prefix = `${ctx.spec.id}-b${index + 1}`;
  // Step rise strictly > Hamsy max jump (~59px) and <= Foxy safeJumpHeight (~69px)
  const maxStepRise = Math.min(68, Math.floor(ctx.foxyEnv.safeJumpHeight));
  const minStepRise = Math.min(
    maxStepRise,
    Math.max(64, Math.ceil(ctx.hamsyEnv.maxJumpHeight + 4)),
  );
  const relax = Math.min(ctx.attempt, 3);
  const stepRise = Math.max(
    minStepRise,
    randInt(ctx.rng, minStepRise, maxStepRise) - (relax > 0 ? 1 : 0),
  );
  // Ensure clean >= 56px headroom under step 1
  const stepH = Math.max(8, Math.min(12, stepRise - 56));
  const stepGap = randInt(ctx.rng, 10, 14);
  const stepW = 72;

  const step1X = x0 + 48;
  const step1Y = GROUND_Y - stepRise;
  const step2X = step1X + stepW + stepGap;
  const step2Y = GROUND_Y - stepRise * 2;
  const parapetX = step2X + stepW + stepGap;
  const parapetW = 148;
  const parapetY = GROUND_Y - stepRise * 3;
  const parapetH = GROUND_Y - TUNNEL_CLEARANCE - parapetY;

  const bridgeX = parapetX + parapetW;
  const bridgeW = randInt(ctx.rng, 224, 248);
  const rightParapetX = bridgeX + bridgeW;
  const rightParapetW = 116;
  const endX = rightParapetX + rightParapetW + 24;

  // Alcove ceiling sits 70px above ground (<= 74px exit tunnel roof) and leaves >= 86px below the bridge
  const alcoveInteriorTop = GROUND_Y - 70;
  const ceilingH = 18;
  const ceilingY = alcoveInteriorTop - ceilingH;
  const returnStepY = ceilingY - 66;

  const valveId = `${prefix}-wheel`;
  const bridgeId = `${prefix}-bridge`;
  const shutterId = `${prefix}-shutter`;
  const upperLockId = `${prefix}-upper-lock`;

  addGround(ctx, x0, endX - x0);

  // Two staggered timber steps (zero overlap, >= 56px headroom under both)
  ctx.platforms.push(
    { x: step1X, y: step1Y, w: stepW, h: stepH, kind: "timber" },
    { x: step2X, y: step2Y, w: stepW, h: stepH, kind: "timber" },
    // 26px riveted tunnel roof & Foxy parapet
    { x: parapetX, y: parapetY, w: parapetW, h: parapetH, kind: "tunnel_roof" },
    // Sealed wheel alcove ceiling
    { x: bridgeX, y: ceilingY, w: bridgeW, h: ceilingH, kind: "stone" },
    // Anti-softlock return step on sealed alcove ceiling (>= 56px below, <= safeJumpHeight up)
    { x: bridgeX + 6, y: returnStepY, w: 60, h: 10, kind: "timber" },
    // Right alcove exit 26px riveted tunnel (70px roof height, flush under stone ceiling)
    {
      x: rightParapetX - 50,
      y: alcoveInteriorTop,
      w: 50,
      h: GROUND_Y - TUNNEL_CLEARANCE - alcoveInteriorTop,
      kind: "tunnel_roof",
    },
    // Right upper blocker wall between bridge end and alcove ceiling
    {
      x: rightParapetX - 16,
      y: parapetY + 18,
      w: 16,
      h: ceilingY - (parapetY + 18),
      kind: "stone",
    },
    // Upper right landing parapet
    { x: rightParapetX, y: parapetY, w: rightParapetW, h: 20, kind: "mossy" },
    // Stone archway lintel above upper gate so Foxy cannot bypass via dash-jump
    {
      x: rightParapetX + 8,
      y: 20,
      w: 16,
      h: parapetY - 72 - 20,
      kind: "stone",
    },
  );

  ctx.gearBridges.push({
    id: bridgeId,
    x: bridgeX,
    y: parapetY,
    w: bridgeW,
    h: 18,
    controlledBy: [valveId],
    defaultExtended: false,
  });

  ctx.brassGates.push(
    {
      id: shutterId,
      x: rightParapetX,
      y: alcoveInteriorTop,
      w: 16,
      h: GROUND_Y - alcoveInteriorTop,
      controlledBy: [valveId],
    },
    {
      id: upperLockId,
      x: rightParapetX + 8,
      y: parapetY - 72,
      w: 16,
      h: 72,
      controlledBy: [valveId],
    },
  );

  ctx.valves.push({
    id: valveId,
    x: bridgeX + Math.round((bridgeW - 50) / 2),
    y: GROUND_Y,
    kind: "valve",
    label: `BRIDGE ${index + 1}`,
  });

  ctx.sunseeds.push(
    { id: `${prefix}-s1`, x: step2X + stepW / 2, y: step2Y - 26 },
    { id: `${prefix}-s2`, x: bridgeX + bridgeW / 2, y: parapetY - 30 },
  );

  ctx.hints.push({
    x: parapetX + parapetW / 2,
    y: parapetY - 24,
    text: "HAMSY: ↓ Roll 26px tunnel -> Wheel! · FOXY: climb steps",
  });

  ctx.banter.push({
    id: `${prefix}-banter`,
    speaker: "hamsy",
    text: "Too tall for my riveted pipe? Stand back—mechanic at work!",
    triggerX: x0 + 60,
  });

  ctx.puzzleFlow.push({
    id: prefix,
    name: `Riveted Tunnel & Hamster Wheel #${index + 1}`,
    zoneX: [x0, endX],
    foxyExclusiveRole: `Climb 2 Foxy-height timber steps (${stepRise}px rise <= safe jump) and cross High Gear Bridge`,
    hamsyExclusiveRole: "Roll through 26px riveted tunnel and sprint inside Brass Hamster Wheel to extend bridge & raise locks",
    exactSolution: "Hamsy rolls into alcove -> runs Wheel -> High Bridge & gates open -> Foxy crosses parapet & both regroup",
    softlockGuard: "Sealed alcove ceiling prevents Foxy falling inside; >= 56px headroom on every standing plane",
  });

  return endX;
}

/**
 * Block 2: `dash_plate_bridge`
 * Chasm strictly within (maxJump(Foxy)+15, safeDash(Foxy)] (Dash-only, 0 bird ropes!)
 * + Foxy-only Plate extending Hamsy's bridge + 26px Latch Vent & Lever.
 */
function compileDashPlateBridge(
  ctx: BuilderContext,
  index: number,
  x0: number,
): number {
  const prefix = `${ctx.spec.id}-b${index + 1}`;
  const minChasm = Math.ceil(ctx.foxyEnv.maxJumpDistance + 16);
  const rawMaxChasm = Math.floor(
    ctx.foxyEnv.safeDashDistance ?? ctx.foxyEnv.maxJumpDistance + 28,
  );
  const maxChasm = Math.max(minChasm + 2, rawMaxChasm);

  // On retry attempts, bias toward the comfortable lower end of the Dash-only band
  const upperPick =
    ctx.attempt > 0
      ? Math.max(minChasm, Math.min(maxChasm, minChasm + 6))
      : maxChasm;
  const chasmW = randInt(ctx.rng, minChasm, upperPick);

  const approachW = 104;
  const gapStart = x0 + approachW;
  const gapEnd = gapStart + chasmW;
  const landingW = 340;
  const endX = gapEnd + landingW;

  const bridgeId = `${prefix}-bridge`;
  const plateId = `${prefix}-plate-foxy`;
  const latchId = `${prefix}-latch`;

  addGround(ctx, x0, approachW);
  addGround(ctx, gapEnd, landingW);

  // 26px riveted Latch Vent (62px roof easily jumped over by Foxy, open sky over lever = 0 head-bonk)
  const ventX = gapEnd + 156;
  const ventW = 70;
  const ventRoofY = GROUND_Y - 62;
  const ventRoofH = GROUND_Y - TUNNEL_CLEARANCE - ventRoofY;
  ctx.platforms.push({
    x: ventX,
    y: ventRoofY,
    w: ventW,
    h: ventRoofH,
    kind: "tunnel_roof",
  });

  ctx.gearBridges.push({
    id: bridgeId,
    x: gapStart,
    y: GROUND_Y,
    w: chasmW,
    h: 18,
    controlledBy: [plateId, latchId],
    defaultExtended: false,
  });

  ctx.plates.push({
    id: plateId,
    x: gapEnd + 54,
    y: GROUND_Y - 8,
    w: 48,
    h: 8,
    weightRule: "foxy",
  });

  ctx.valves.push({
    id: latchId,
    x: ventX + ventW + 48,
    y: GROUND_Y,
    kind: "lever",
    label: `LOCK BRIDGE ${index + 1}`,
  });

  ctx.hazards.push({
    id: `${prefix}-thorns`,
    x: gapStart + 4,
    y: HAZARD_Y,
    w: chasmW - 8,
    h: HAZARD_H,
    kind: "thorns",
  });

  ctx.sunseeds.push(
    { id: `${prefix}-s1`, x: gapStart + Math.round(chasmW / 2), y: GROUND_Y - 62 },
  );

  ctx.hints.push({
    x: gapStart + Math.round(chasmW / 2),
    y: GROUND_Y - 108,
    text: `FOXY: [Shift] Shadow Dash ${chasmW}px chasm -> P1 Plate!`,
  });

  ctx.banter.push({
    id: `${prefix}-banter`,
    speaker: "foxy",
    text: "Hold tight—Shadow Dashing across to press the heavy plate!",
    triggerX: x0 + 24,
  });

  ctx.puzzleFlow.push({
    id: prefix,
    name: `${chasmW}px Shadow Dash Chasm & Latch Vent`,
    zoneX: [x0, endX],
    foxyExclusiveRole: `Shadow Dash across ${chasmW}px thorn chasm (no rope!) and hold Foxy-only P1 Plate`,
    hamsyExclusiveRole: "Cross Gear Bridge, roll through 26px Latch Vent & flip Latch Lever to lock bridge open",
    exactSolution: "Foxy Shadow Dashes chasm & holds P1 Plate -> Hamsy crosses & latches bridge -> Foxy hops 62px vent roof",
    softlockGuard: "Flat recovery pad & checkpoint precede chasm; 62px vent roof is comfortably below Foxy's safe jump",
  });

  return endX;
}

/**
 * Block 3: `fox_toss_vent`
 * High shelf 130..144px above ground (> maxJump(Foxy)+35, <= safeFoxTossHeight),
 * 26px Hamsy vent + Lever opening a sealed Brass Gate with stone archway lintel.
 */
function compileFoxTossVent(
  ctx: BuilderContext,
  index: number,
  x0: number,
): number {
  const prefix = `${ctx.spec.id}-b${index + 1}`;
  const minRise = Math.max(130, Math.ceil(ctx.foxyEnv.maxJumpHeight + 36));
  const maxRise = Math.min(
    144,
    Math.floor(ctx.foxyEnv.safeFoxTossHeight ?? 139),
  );
  const safeHigh = Math.max(minRise, maxRise);
  const shelfRise =
    ctx.attempt > 0
      ? randInt(ctx.rng, minRise, Math.min(safeHigh, minRise + 5))
      : randInt(ctx.rng, minRise, safeHigh);

  const shelfY = GROUND_Y - shelfRise;
  const shelfX = x0 + 112;
  const shelfW = 196;
  const ventX = shelfX + 48;
  const ventW = 72;
  const ventY = shelfY - 68;
  const ventH = shelfY - TUNNEL_CLEARANCE - ventY;
  const leverX = ventX + ventW + 38;

  const gateX = shelfX + shelfW + 64;
  const gateW = 18;
  const gateH = 72;
  const endX = gateX + gateW + 70;

  const leverId = `${prefix}-lever`;
  const gateId = `${prefix}-gate`;

  addGround(ctx, x0, endX - x0);

  ctx.platforms.push(
    // High Fox-Toss shelf
    { x: shelfX, y: shelfY, w: shelfW, h: 20, kind: "mossy" },
    // 26px Hamsy vent atop the high shelf
    { x: ventX, y: ventY, w: ventW, h: ventH, kind: "tunnel_roof" },
    // Stone archway lintel above Brass Gate so nobody can jump over it
    {
      x: gateX,
      y: 20,
      w: gateW,
      h: GROUND_Y - gateH - 20,
      kind: "stone",
    },
  );

  ctx.brassGates.push({
    id: gateId,
    x: gateX,
    y: GROUND_Y - gateH,
    w: gateW,
    h: gateH,
    controlledBy: [leverId],
  });

  ctx.valves.push({
    id: leverId,
    x: leverX,
    y: shelfY,
    kind: "lever",
    label: `OPEN GATE ${index + 1}`,
  });

  ctx.sunseeds.push({
    id: `${prefix}-s1`,
    x: ventX + ventW / 2,
    y: shelfY - 18,
  });

  ctx.hints.push({
    x: shelfX + 20,
    y: shelfY - 96,
    text: "HAMSTER TOWER -> FOXY [E] TOSS HAMSY UP -> 26px Vent!",
  });

  ctx.banter.push({
    id: `${prefix}-banter`,
    speaker: "foxy",
    text: "Way too high to jump—hop up and let me Fox-Toss you to that vent!",
    triggerX: x0 + 28,
  });

  ctx.puzzleFlow.push({
    id: prefix,
    name: `Fox-Toss High Vent (${shelfRise}px) & Sealed Gate`,
    zoneX: [x0, endX],
    foxyExclusiveRole: `Fox-Toss [E] Hamsy onto the ${shelfRise}px high shelf (unreachable by normal jump)`,
    hamsyExclusiveRole: "Roll through 26px high vent & pull Lever to raise the lintel-sealed Brass Gate",
    exactSolution: "Foxy tosses Hamsy onto shelf -> Hamsy rolls vent & pulls Lever -> Brass Gate opens -> both pass through",
    softlockGuard: "Open flat courtyard below shelf; stone lintel prevents gate bypass; Hamsy drops cleanly off shelf",
  });

  return endX;
}

/**
 * Block 4: `bird_rope_chasm`
 * Wide chasm >= maxDash(Foxy) + 45 (provably un-dashable!) with an overhead Small Woodland Bird Anchor
 * unlocked by a Hamster Wheel + Foxy-only Plate extending the flush bridge for Hamsy.
 */
function compileBirdRopeChasm(
  ctx: BuilderContext,
  index: number,
  x0: number,
): number {
  const prefix = `${ctx.spec.id}-b${index + 1}`;
  const minWideChasm = Math.ceil((ctx.foxyEnv.maxDashDistance ?? 263) + 46);
  const chasmW =
    ctx.attempt > 0
      ? randInt(ctx.rng, minWideChasm, minWideChasm + 8)
      : randInt(ctx.rng, minWideChasm, minWideChasm + 16);

  const leftDeckW = 240;
  const gapStart = x0 + leftDeckW;
  const gapEnd = gapStart + chasmW;
  const rightDeckW = 192;
  const endX = gapEnd + rightDeckW;

  const wakeWheelId = `${prefix}-wake-wheel`;
  const ropeId = `${prefix}-bird-rope`;
  const plateId = `${prefix}-plate-foxy`;
  const bridgeId = `${prefix}-bridge`;

  addGround(ctx, x0, leftDeckW);
  addGround(ctx, gapEnd, rightDeckW);

  // Small 26px riveted vent before the Bird-Wake Hamster Wheel (62px high -> Foxy hops cleanly over)
  const ventX = x0 + 44;
  const ventW = 66;
  const ventY = GROUND_Y - 62;
  const ventH = GROUND_Y - TUNNEL_CLEARANCE - ventY;
  ctx.platforms.push({
    x: ventX,
    y: ventY,
    w: ventW,
    h: ventH,
    kind: "tunnel_roof",
  });

  ctx.valves.push({
    id: wakeWheelId,
    x: ventX + ventW + 52,
    y: GROUND_Y,
    kind: "valve",
    label: `WAKE BIRD ${index + 1}`,
  });

  // Overhead Small Woodland Bird Anchor sized comfortably within valid [60..240] range
  const anchorLift = 194 + ((ctx.attempt % 3) - 1) * 6;
  const ropeLength = Math.max(
    188,
    Math.min(232, Math.round(chasmW * 0.68)),
  );
  const birdX = gapStart + Math.round(chasmW / 2);
  const birdY = GROUND_Y - anchorLift;

  ctx.birdRopes.push({
    id: ropeId,
    x: birdX,
    y: birdY,
    ropeLength,
    unlockedBy: [wakeWheelId],
  });

  ctx.gearBridges.push({
    id: bridgeId,
    x: gapStart,
    y: GROUND_Y,
    w: chasmW,
    h: 18,
    controlledBy: [plateId],
    defaultExtended: false,
  });

  ctx.plates.push({
    id: plateId,
    x: gapEnd + 54,
    y: GROUND_Y - 8,
    w: 48,
    h: 8,
    weightRule: "foxy",
  });

  ctx.hazards.push({
    id: `${prefix}-gears`,
    x: gapStart + 4,
    y: HAZARD_Y,
    w: chasmW - 8,
    h: HAZARD_H,
    kind: "gears",
  });

  ctx.sunseeds.push({
    id: `${prefix}-s1`,
    x: birdX,
    y: GROUND_Y - 72,
  });

  ctx.hints.push({
    x: birdX,
    y: birdY - 34,
    text: `HAMSY: Wake Bird -> FOXY: [E] Bird-Rope Swing (${chasmW}px) -> P1 Plate!`,
  });

  ctx.banter.push({
    id: `${prefix}-banter`,
    speaker: "hamsy",
    text: "Too wide even for your Shadow Dash! Let me spin this wheel to wake the bird!",
    triggerX: x0 + 24,
  });

  ctx.puzzleFlow.push({
    id: prefix,
    name: `${chasmW}px Bird-Anchor Chasm & Flush Bridge`,
    zoneX: [x0, endX],
    foxyExclusiveRole: `Cast rope onto awakened Bird Anchor [E], pump pendulum across ${chasmW}px un-dashable chasm, hold P1 Plate`,
    hamsyExclusiveRole: "Roll 26px vent & run Hamster Wheel to wake Bird Anchor, then cross flush Gear Bridge",
    exactSolution: "Hamsy runs Wake Wheel -> Foxy swings Bird Anchor across chasm & holds P1 Plate -> Hamsy crosses flush bridge",
    softlockGuard: "Chasm respawn returns to preceding checkpoint; bridge sits flush at GROUND_Y with zero lip",
  });

  return endX;
}

/**
 * Block 5: `acorn_jetpack_vault`
 * Fuel Acorn Nut tucked inside a 26px Hamsy tunnel + wide head-bonk-free vertical launch chute (>= 72px clear sky)
 * + high vault ledge 126..142px above deck (> maxJump(Foxy)+35, <= safeJetpackHeight(Hamsy))
 * with Lever opening a lintel-sealed Brass Gate.
 */
function compileAcornJetpackVault(
  ctx: BuilderContext,
  index: number,
  x0: number,
): number {
  const prefix = `${ctx.spec.id}-b${index + 1}`;
  const minVaultRise = Math.max(126, Math.ceil(ctx.foxyEnv.maxJumpHeight + 36));
  const maxVaultRise = Math.min(
    142,
    Math.floor(ctx.hamsyEnv.safeJetpackHeight ?? 193),
  );
  const safeMaxVault = Math.max(minVaultRise, maxVaultRise);
  const vaultRise =
    ctx.attempt > 0
      ? randInt(ctx.rng, minVaultRise, Math.min(safeMaxVault, minVaultRise + 8))
      : randInt(ctx.rng, minVaultRise, safeMaxVault);

  const tunnelX = x0 + 44;
  const tunnelW = 132;
  const tunnelY = GROUND_Y - 62;
  const tunnelH = GROUND_Y - TUNNEL_CLEARANCE - tunnelY;

  // Wide head-bonk-free vertical launch chute (>= 72px clear sky)
  const chuteW = randInt(ctx.rng, 88 + Math.min(ctx.attempt, 3) * 4, 106);
  const vaultX = tunnelX + tunnelW + chuteW;
  const vaultY = GROUND_Y - vaultRise;
  const vaultW = 180;

  const gateX = vaultX + vaultW + 36;
  const gateW = 18;
  const gateH = 72;
  const endX = gateX + gateW + 70;

  const nutId = `${prefix}-nut`;
  const leverId = `${prefix}-vault-lever`;
  const gateId = `${prefix}-vault-gate`;

  addGround(ctx, x0, endX - x0);

  ctx.platforms.push(
    // 26px Hamsy tunnel sheltering the Fuel Acorn Nut (62px high -> Foxy hops cleanly over)
    { x: tunnelX, y: tunnelY, w: tunnelW, h: tunnelH, kind: "tunnel_roof" },
    // High Vault Ledge offset cleanly right of the vertical launch chute
    { x: vaultX, y: vaultY, w: vaultW, h: 20, kind: "timber" },
    // Stone archway lintel above Brass Gate so nobody can jump/fly over it
    {
      x: gateX,
      y: 20,
      w: gateW,
      h: GROUND_Y - gateH - 20,
      kind: "stone",
    },
  );

  ctx.fuelNuts.push({
    id: nutId,
    x: tunnelX + Math.round(tunnelW / 2),
    y: GROUND_Y - 14,
  });

  ctx.valves.push({
    id: leverId,
    x: vaultX + 110,
    y: vaultY,
    kind: "lever",
    label: `VAULT GATE ${index + 1}`,
  });

  ctx.brassGates.push({
    id: gateId,
    x: gateX,
    y: GROUND_Y - gateH,
    w: gateW,
    h: gateH,
    controlledBy: [leverId],
  });

  ctx.sunseeds.push(
    { id: `${prefix}-s1`, x: tunnelX + tunnelW + Math.round(chuteW / 2), y: vaultY - 16 },
  );

  ctx.hints.push({
    x: tunnelX + tunnelW + Math.round(chuteW / 2),
    y: vaultY - 56,
    text: "HAMSY: Roll tunnel for FUEL NUT -> Hold [Enter] Nut-Jetpack up!",
  });

  ctx.banter.push({
    id: `${prefix}-banter`,
    speaker: "hamsy",
    text: "Fuel Acorn tucked in that 26px tunnel—one Nut-Jetpack burst to the vault lever!",
    triggerX: x0 + 24,
  });

  ctx.puzzleFlow.push({
    id: prefix,
    name: `Fuel Acorn Tunnel & ${vaultRise}px Nut-Jetpack Vault`,
    zoneX: [x0, endX],
    foxyExclusiveRole: "Clear the lower courtyard deck and regroup at the lintel-sealed Vault Gate",
    hamsyExclusiveRole: `Roll 26px tunnel for Fuel Acorn Nut, launch up ${chuteW}px clear sky chute onto ${vaultRise}px Vault Ledge, pull Lever`,
    exactSolution: "Hamsy grabs Fuel Nut in 26px tunnel -> Nut-Jetpacks up clear chute to Vault Lever -> Gate opens -> both advance",
    softlockGuard: `Unobstructed ${chuteW}px sky chute guarantees zero head-bonk; Fuel Nut regrows automatically if burned early`,
  });

  return endX;
}

/**
 * Compiles a `LevelConstraintSpec` into a complete, strictly typed, uncluttered `LevelDef`
 * using kinematic envelopes and automatic flat recovery pads + checkpoints between blocks.
 */
export function buildProceduralCoopLevel(
  spec: LevelConstraintSpec,
  attempt = 0,
): LevelDef {
  const safetyMargin = spec.safetyMargin ?? DEFAULT_SAFETY_MARGIN;
  const seedUsed = deriveAttemptSeed(spec.seed, attempt);
  const rng = mulberry32(seedUsed);

  const foxyEnv = computeFoxyEnvelope(safetyMargin);
  const hamsyEnv = computeHamsyEnvelope(safetyMargin);

  const ctx: BuilderContext = {
    spec,
    attempt,
    rng,
    foxyEnv,
    hamsyEnv,
    platforms: [],
    gearBridges: [],
    brassGates: [],
    valves: [],
    plates: [],
    birdRopes: [],
    hazards: [],
    sunseeds: [],
    fuelNuts: [],
    checkpoints: [],
    hints: [],
    banter: [],
    puzzleFlow: [],
  };

  // Starting spawn plaza (x = 20..180)
  const startEnd = 180;
  addGround(ctx, 20, startEnd - 20);
  let cursorX = startEnd;

  const blocks = spec.blocks.length > 0 ? spec.blocks : (["wheel_bridge"] as PuzzleBlockKind[]);

  for (let i = 0; i < blocks.length; i += 1) {
    const kind = blocks[i];
    if (kind === "wheel_bridge") {
      cursorX = compileWheelBridge(ctx, i, cursorX);
    } else if (kind === "dash_plate_bridge") {
      cursorX = compileDashPlateBridge(ctx, i, cursorX);
    } else if (kind === "fox_toss_vent") {
      cursorX = compileFoxTossVent(ctx, i, cursorX);
    } else if (kind === "bird_rope_chasm") {
      cursorX = compileBirdRopeChasm(ctx, i, cursorX);
    } else {
      cursorX = compileAcornJetpackVault(ctx, i, cursorX);
    }

    // Insert a flat recovery pad (>= 144px) + checkpoint between blocks (and always between high-stress blocks)
    if (i + 1 < blocks.length) {
      const nextKind = blocks[i + 1];
      const bothHighStress =
        HIGH_STRESS_BLOCKS.has(kind) && HIGH_STRESS_BLOCKS.has(nextKind);
      const padW = bothHighStress ? 180 : 148;
      addGround(ctx, cursorX, padW);
      ctx.checkpoints.push({
        id: `${spec.id}-cp-${i + 1}`,
        x: cursorX + Math.round(padW / 2),
        y: GROUND_Y,
      });
      cursorX += padW;
    }
  }

  // Exit courtyard (x = cursorX .. cursorX + 220) + 20px right boundary wall
  const exitCourtyardW = 220;
  addGround(ctx, cursorX, exitCourtyardW);
  const exitGate = {
    x: cursorX + 104,
    y: GROUND_Y - 68,
    w: 56,
    h: 68,
  };
  const worldWidth = cursorX + exitCourtyardW + 20;

  // World enclosure walls & ceiling
  const boundaryPlatforms: Platform[] = [
    { x: 0, y: 0, w: 20, h: WORLD_HEIGHT, kind: "stone" },
    { x: worldWidth - 20, y: 0, w: 20, h: WORLD_HEIGHT, kind: "stone" },
    { x: 0, y: 0, w: worldWidth, h: 20, kind: "stone" },
  ];

  const platforms = [
    ...boundaryPlatforms,
    ...mergeContiguousGround(ctx.platforms),
  ];

  return {
    id: spec.id,
    title: spec.title,
    worldWidth,
    worldHeight: WORLD_HEIGHT,
    jetpackUnlocked: blocks.includes("acorn_jetpack_vault"),
    puzzleFlow: ctx.puzzleFlow,
    spawnFoxy: { x: 46, y: GROUND_Y - FOXY_H - 4 },
    spawnHamsy: { x: 100, y: GROUND_Y - HAMSY_H - 4 },
    platforms,
    gearBridges: ctx.gearBridges,
    brassGates: ctx.brassGates,
    valves: ctx.valves,
    plates: ctx.plates,
    birdRopes: ctx.birdRopes,
    hazards: ctx.hazards,
    sentries: [],
    sunseeds: ctx.sunseeds,
    fuelNuts: ctx.fuelNuts,
    checkpoints: ctx.checkpoints,
    exitGate,
    hints: ctx.hints,
    banter: ctx.banter,
  };
}

/**
 * Generate-and-Test Loop: iteratively compiles and mutates up to `spec.maxRetries ?? 8` seeds,
 * returning the first level that passes the 2P Jump-Arc Solver, Headroom Clearance,
 * Lock-and-Key Dependency Graph, and Rhythm Pacing checks.
 */
export function generateValidatedCoopLevel(
  spec: LevelConstraintSpec,
  solverFn: (level: LevelDef) => SolverReport,
): PcgGenerationResult {
  const maxRetries = Math.max(1, spec.maxRetries ?? 8);
  const diagnostics: string[] = [];

  for (let attempt = 0; attempt < maxRetries; attempt += 1) {
    const seedUsed = deriveAttemptSeed(spec.seed, attempt);
    const level = buildProceduralCoopLevel(spec, attempt);
    const solverReport = solverFn(level);
    const rhythmViolations = checkRhythmConstraints(spec.blocks, level);

    if (
      solverReport.solvable &&
      solverReport.clearanceViolations.length === 0 &&
      solverReport.dependencyReport.valid &&
      rhythmViolations.length === 0
    ) {
      return {
        level,
        attempts: attempt + 1,
        seedUsed,
        rhythmViolations,
        solverReport,
      };
    }

    const reasons: string[] = [];
    if (!solverReport.solvable) {
      reasons.push(`unsolvable(${solverReport.errors.join("; ") || "no path"})`);
    }
    if (solverReport.clearanceViolations.length > 0) {
      reasons.push(
        `clearance(${solverReport.clearanceViolations.map((v) => v.reason).join("; ")})`,
      );
    }
    if (!solverReport.dependencyReport.valid) {
      reasons.push(
        `dependency(${solverReport.dependencyReport.errors.join("; ")})`,
      );
    }
    if (rhythmViolations.length > 0) {
      reasons.push(
        `rhythm(${rhythmViolations.map((v) => v.reason).join("; ")})`,
      );
    }

    diagnostics.push(
      `Attempt ${attempt + 1} (seed=${seedUsed}): ${reasons.join(" | ")}`,
    );
  }

  throw new Error(
    `[PCG] Failed to generate valid co-op level "${spec.id}" after ${maxRetries} attempts:\n${diagnostics.join("\n")}`,
  );
}
