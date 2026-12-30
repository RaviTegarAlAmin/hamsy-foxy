import {
  BIRD_ROPE_CONFIG,
  FIXED_DT,
  FOXY_H,
  FOXY_W,
  HAMSY_H,
  HAMSY_ROLL_H,
  HAMSY_W,
  type CharacterId,
  type GameState,
  type KinematicEnvelope,
  type LevelDef,
  type NavEdge,
  type NavSurface,
  type PlayerInput,
  type Rect,
  type SolverStepTrace,
  createLevelState,
  createLevelStateFromDef,
  emptyInput,
  findReachableBirdAnchor,
  getMechanicPlugins,
  getRopeTip,
  rectTouchesCrowCone,
  stepGame,
} from "@hamsy/engine";
import {
  findDynamicStoneChain,
  getRawBotanicalProps,
  getTimedFlipRemainingSolidSec,
  isBotanicalPadActive,
  isBotanicalSignalActive,
  isBotanicalSignalId,
  type DynamicNavNode,
  type KineticsRuntimeState,
  type PolarityRuntimeState,
} from "@hamsy/content";
import {
  ENGINE_PHYSICS,
  computeFoxyEnvelope,
  computeHamsyEnvelope,
  computeMaxTakeoffVx,
  computeSurfaceRunwayBounds,
  getLevelStaticSolids,
  simulateBodyTrajectory,
  type RunwaySurfaceCandidate,
} from "./pcg/kinematics.js";
import {
  buildTraversalGraph,
  discretizeLevelSurfaces,
  solveCoopLevel,
} from "./pcg/solver.js";

export interface PlaytestResult {
  levelId: string;
  cleared: boolean;
  totalFrames: number;
  simSeconds: number;
  stepsCompleted?: number;
  totalSteps?: number;
  deaths?: number;
  notes: string[];
}

class PlaytestRunner {
  state: GameState;
  initialLevelId: string;
  stageCleared = false;
  frames = 0;
  notes: string[] = [];

  constructor(levelIndex: number) {
    this.state = createLevelState(levelIndex);
    this.initialLevelId = this.state.levelId;
    this.tick(18);
  }

  tick(
    count: number,
    foxyIn: Partial<PlayerInput> = {},
    hamsyIn: Partial<PlayerInput> = {},
  ): void {
    const f = { ...emptyInput(), ...foxyIn };
    const h = { ...emptyInput(), ...hamsyIn };
    for (let i = 0; i < count; i += 1) {
      this.state = stepGame(this.state, f, h, FIXED_DT);
      this.frames += 1;
      if (
        this.state.roomCompleteTimer > 0 ||
        this.state.levelId !== this.initialLevelId
      ) {
        this.stageCleared = true;
      }
    }
  }

  walkTo(
    who: "foxy" | "hamsy",
    targetX: number,
    opts: { roll?: boolean; maxFrames?: number; tol?: number } = {},
  ): void {
    const maxFrames = opts.maxFrames ?? 320;
    const tol = opts.tol ?? 10;
    for (let i = 0; i < maxFrames; i += 1) {
      if (this.stageCleared) return;
      const p = who === "foxy" ? this.state.foxy : this.state.hamsy;
      const cx = p.x + p.w / 2;
      if (Math.abs(cx - targetX) <= tol) {
        this.tick(4);
        return;
      }
      const dir = cx < targetX ? { right: true } : { left: true };
      if (who === "foxy") {
        this.tick(1, dir, {});
      } else {
        this.tick(1, {}, { ...dir, ability1: Boolean(opts.roll) });
      }
    }
    if (this.stageCleared) return;
    const p = who === "foxy" ? this.state.foxy : this.state.hamsy;
    throw new Error(
      `[Playtester:${this.state.levelId}] ${who} failed to walk to x=${targetX} (stuck at x=${Math.round(p.x)}, y=${Math.round(p.y)})`,
    );
  }

  /** Walk & jump onto a higher ledge strictly via real Jump + Move inputs (ZERO teleports!) */
  jumpOnto(
    who: "foxy" | "hamsy",
    targetX: number,
    maxBottomY: number,
    maxFrames = 140,
  ): void {
    for (let i = 0; i < maxFrames; i += 1) {
      const p = who === "foxy" ? this.state.foxy : this.state.hamsy;
      const cx = p.x + p.w / 2;
      const bottom = p.y + p.h;
      if (p.onGround && bottom <= maxBottomY && Math.abs(cx - targetX) <= 36) {
        return;
      }
      const dir = cx < targetX ? { right: true } : { left: true };
      const shouldJump =
        (p.onGround && bottom > maxBottomY) || (!p.onGround && p.vy < -120);
      if (who === "foxy") {
        this.tick(1, { ...dir, jump: shouldJump }, {});
      } else {
        this.tick(1, {}, { ...dir, jump: shouldJump });
      }
    }
    const p = who === "foxy" ? this.state.foxy : this.state.hamsy;
    throw new Error(
      `[Playtester:${this.state.levelId}] ${who} could NOT jump onto (x=${targetX}, bottom<=${maxBottomY}); ended at (${Math.round(p.x)}, bottom=${Math.round(p.y + p.h)})`,
    );
  }

  /** Foxy Shadow Dash across a gap via real Jump + Shift inputs */
  foxyDashRightAcross(minTargetX: number): void {
    // Jump right for 12 frames, then fire Shadow Dash!
    this.tick(12, { right: true, jump: true });
    this.tick(14, { right: true, ability1: true });
    for (let i = 0; i < 65; i += 1) {
      if (this.state.foxy.onGround && this.state.foxy.x >= minTargetX) {
        return;
      }
      this.tick(1, { right: true });
    }
    throw new Error(
      `[Playtester:${this.state.levelId}] Foxy Shadow Dash failed to reach x>=${minTargetX} (ended at x=${Math.round(this.state.foxy.x)})`,
    );
  }

  /** Hamsy operates a Wheel Lock or Wrench Lever strictly via ability2 input */
  hamsyActivate(valveId: string, maxFrames = 90): void {
    const v = this.state.valves.find((x) => x.id === valveId);
    if (!v) throw new Error(`Missing valve ${valveId}`);
    this.walkTo("hamsy", v.x, { tol: 22 });
    for (let i = 0; i < maxFrames; i += 1) {
      const curr = this.state.valves.find((x) => x.id === valveId)!;
      if (curr.activated) {
        this.tick(20); // let bridge/gate finish opening
        return;
      }
      this.tick(1, {}, { ability2: true });
    }
    throw new Error(
      `[Playtester:${this.state.levelId}] Hamsy failed to activate ${valveId}`,
    );
  }

  /** Foxy Fox-Tosses Hamsy up onto a high ledge via real [E] input */
  foxTossHamsyOnto(
    launchX: number,
    landingX: number,
    maxBottomY: number,
  ): void {
    this.walkTo("foxy", launchX, { tol: 10 });
    this.walkTo("hamsy", launchX + 12, { tol: 14 });
    // Ensure Foxy faces toward landingX
    this.tick(2, landingX > launchX ? { right: true } : { left: true });
    // Foxy presses [E] to Toss Hamsy!
    this.tick(1, { ability2: true });
    for (let i = 0; i < 95; i += 1) {
      const h = this.state.hamsy;
      const cx = h.x + h.w / 2;
      if (h.onGround && h.y + h.h <= maxBottomY && Math.abs(cx - landingX) <= 55) {
        return;
      }
      this.tick(1, {}, cx < landingX ? { right: true } : { left: true });
    }
    throw new Error(
      `[Playtester:${this.state.levelId}] Fox Toss failed to land Hamsy at (x=${landingX}, bottom<=${maxBottomY}); ended at (${Math.round(this.state.hamsy.x)}, ${Math.round(this.state.hamsy.y + this.state.hamsy.h)})`,
    );
  }

  /** Foxy jumps, casts his rope onto a small Bird Anchor, pumps swings, and launches onto target platform! */
  foxySwingBirdAcross(
    ropeId: string,
    targetMinX: number,
    targetMaxBottomY: number,
    pumpsNeeded = 1,
  ): void {
    const rope = this.state.birdRopes.find((r) => r.id === ropeId);
    if (!rope || !rope.unlocked) {
      throw new Error(`Bird anchor ${ropeId} not unlocked!`);
    }

    // Approach launch edge & jump toward the bird until within rope throw range, then press [E]!
    let tied = false;
    for (let i = 0; i < 60; i += 1) {
      const reachable = findReachableBirdAnchor(
        this.state.foxy,
        this.state.birdRopes,
      );
      if (reachable?.id === ropeId) {
        this.tick(1, { right: true, ability2: true });
        if (this.state.foxy.swingRopeId === ropeId) {
          tied = true;
          break;
        }
      }
      const needJump = this.state.foxy.onGround || this.state.foxy.vy < -120;
      this.tick(1, { right: true, jump: needJump });
    }
    if (!tied) {
      throw new Error(
        `[Playtester:${this.state.levelId}] Foxy could not tie rope onto ${ropeId} from (${Math.round(this.state.foxy.x)}, ${Math.round(this.state.foxy.y)})`,
      );
    }

    // Pump pendulum momentum in sync with swing direction!
    const startBottomY = this.state.foxy.y + this.state.foxy.h;
    const isHighClimb = targetMaxBottomY < startBottomY - 60;
    const minAngle = isHighClimb ? 0.56 : 0.45;
    const minOmega = isHighClimb ? 1.8 : 1.4;

    let swingsDone = 0;
    let prevSign = 0;
    let launched = false;
    let launchInfo = "";
    for (let i = 0; i < 260; i += 1) {
      const r = this.state.birdRopes.find((x) => x.id === ropeId)!;
      const sign = r.angularVel >= 0 ? 1 : -1;
      if (prevSign !== 0 && sign !== prevSign) swingsDone += 1;
      prevSign = sign;

      // Release at strong forward-upward swing arc once enough momentum built!
      const readyToLaunch =
        swingsDone >= pumpsNeeded &&
        r.angle > minAngle &&
        r.angularVel > minOmega;
      if (readyToLaunch) {
        this.tick(1, { right: true, jump: true });
        launched = true;
        launchInfo = `r=${Math.round(this.state.foxy.swingRadius)} x=${Math.round(this.state.foxy.x)} bot=${Math.round(this.state.foxy.y + this.state.foxy.h)} vx=${Math.round(this.state.foxy.vx)} vy=${Math.round(this.state.foxy.vy)}`;
        break;
      }

      // Pump right when moving right, pump left when moving left!
      this.tick(1, sign > 0 ? { right: true } : { left: true });
    }

    // Steer right through mid-air until over target platform, then settle cleanly without overshooting
    let minBottomSeen = 9999;
    for (let i = 0; i < 95; i += 1) {
      const f = this.state.foxy;
      minBottomSeen = Math.min(minBottomSeen, f.y + f.h);
      if (
        f.onGround &&
        f.x >= targetMinX &&
        f.y + f.h <= targetMaxBottomY
      ) {
        return;
      }
      const steer =
        f.x < targetMinX + 12
          ? { right: true }
          : f.x > targetMinX + 48
            ? { left: true }
            : {};
      this.tick(1, steer);
    }
    throw new Error(
      `[Playtester:${this.state.levelId}] Foxy bird-rope swing on ${ropeId} failed to land on (x>=${targetMinX}, bottom<=${targetMaxBottomY}); launched=${launched} (${launchInfo}) minBot=${Math.round(minBottomSeen)} ended=(${Math.round(this.state.foxy.x)}, ${Math.round(this.state.foxy.y + this.state.foxy.h)})`,
    );
  }

  /** Hamsy uses loaded Fuel Acorn Nut to Acorn Nut-Jetpack straight up clear of overhangs, then drifts onto target ledge! */
  hamsyJetpackOnto(targetX: number, maxBottomY: number): void {
    if (this.state.hamsy.jetpackFuel <= 0.1) {
      throw new Error(`[Playtester:${this.state.levelId}] Hamsy has no Fuel Acorn Nut loaded!`);
    }
    for (let i = 0; i < 120; i += 1) {
      const h = this.state.hamsy;
      const cx = h.x + h.w / 2;
      const bottom = h.y + h.h;
      if (h.onGround && bottom <= maxBottomY && Math.abs(cx - targetX) <= 50) {
        return;
      }
      const needThrust = bottom > maxBottomY - 12 && h.jetpackFuel > 0.02;
      // Rise cleanly past the ledge lip BEFORE steering horizontally onto the target platform!
      const canSteer = bottom <= maxBottomY + 12 || !needThrust;
      const dir = canSteer
        ? cx < targetX
          ? { right: true }
          : { left: true }
        : {};
      this.tick(1, {}, { ...dir, ability2: needThrust });
    }
    const h = this.state.hamsy;
    throw new Error(
      `[Playtester:${this.state.levelId}] Hamsy Nut-Jetpack failed to reach (x=${targetX}, bottom<=${maxBottomY}); ended at (${Math.round(h.x)}, ${Math.round(h.y + h.h)})`,
    );
  }
}

/**
 * End-to-End Zero-Teleport Playtest of Stage 1-1 ("Riveted Courtyard")
 */
export function playtestStage1(): PlaytestResult {
  const bot = new PlaytestRunner(0);

  // Block A: Hamsy rolls through 26px sealed tunnel & runs Brass Hamster Wheel 1
  bot.walkTo("hamsy", 495, { roll: true, maxFrames: 260 });
  bot.hamsyActivate("valve-1-bridge");
  bot.walkTo("hamsy", 740, { roll: true, maxFrames: 200 });

  // Foxy climbs 2 timber steps -> parapet -> crosses Gear Bridge 1 -> drops to Checkpoint 1
  bot.jumpOnto("foxy", 136, 408);
  bot.jumpOnto("foxy", 188, 338);
  bot.jumpOnto("foxy", 280, 268);
  bot.walkTo("foxy", 810, { maxFrames: 280 });
  bot.notes.push("Block A cleared (Wheel + Bridge 1)");

  // Block B: Foxy Shadow Dashes 144px thorn chasm & stands on P1 Plate
  bot.walkTo("foxy", 842);
  bot.foxyDashRightAcross(1008);
  bot.walkTo("foxy", 1090); // holds P1 Plate -> extends Bridge 2!
  bot.tick(24);

  // Hamsy crosses Bridge 2, rolls 26px Latch Vent & flips Latch Lever
  bot.walkTo("hamsy", 1290, { roll: true, maxFrames: 320 });
  bot.hamsyActivate("valve-1-latch");
  bot.walkTo("hamsy", 1410, { roll: true });

  // Foxy hops cleanly over the 62px Latch Tunnel roof into Block C!
  bot.jumpOnto("foxy", 1205, 416);
  bot.walkTo("foxy", 1400);
  bot.notes.push("Block B cleared (Dash + Latch + Jump-Over)");

  // Block C: Fox Toss Hamsy onto high vent ledge -> Hamsy opens Exit Gate -> both enter 2P Exit!
  bot.foxTossHamsyOnto(1415, 1480, 336);
  bot.walkTo("hamsy", 1606, { roll: true });
  bot.hamsyActivate("valve-1-exit");
  bot.walkTo("hamsy", 1784, { maxFrames: 220 });
  bot.walkTo("foxy", 1784, { maxFrames: 220 });
  bot.tick(10);

  return {
    levelId: bot.initialLevelId,
    cleared: bot.stageCleared,
    totalFrames: bot.frames,
    simSeconds: Number((bot.frames / 60).toFixed(2)),
    notes: bot.notes,
  };
}

/**
 * End-to-End Zero-Teleport Playtest of Stage 1-2 ("Bird-Anchor Tower")
 */
export function playtestStage2(): PlaytestResult {
  const bot = new PlaytestRunner(1);

  // Block A: Fox Toss Hamsy onto Power Shelf -> Hamsy rolls vent & runs Wheel 1 -> wakes Bird 1!
  bot.foxTossHamsyOnto(195, 255, 374);
  bot.walkTo("hamsy", 398, { roll: true });
  bot.hamsyActivate("valve-2-ring");
  // Hamsy drops down left onto starting plaza to wait for Lower Bridge
  bot.walkTo("hamsy", 425);
  bot.walkTo("hamsy", 180);

  // Foxy ties rope onto Bird 1, pumps pendulum swing across 270px chasm -> holds P1 Plate!
  bot.walkTo("foxy", 435);
  bot.foxySwingBirdAcross("rope-2-1", 720, 512, 1);
  bot.walkTo("foxy", 766); // holds P1 Plate -> extends Bridge 1!
  bot.tick(24);
  bot.walkTo("hamsy", 820, { maxFrames: 360 });
  bot.notes.push("Block A cleared (Fox Toss + Wheel + Bird 1 Swing)");

  // Block B: Foxy climbs 2 clean steps -> pumps 2 swings on Bird 2 across 280px gap -> holds Top P1 Plate!
  bot.jumpOnto("foxy", 910, 460);
  bot.jumpOnto("foxy", 1030, 408);
  bot.walkTo("foxy", 1085);
  bot.foxySwingBirdAcross("rope-2-2", 1380, 408, 2);
  bot.walkTo("foxy", 1418); // holds Top P1 Plate -> extends Flush Upper Bridge!
  bot.tick(26);

  // Hamsy climbs the exact same 2 clean 52px steps, crosses flush Upper Bridge, vents & opens Exit Gate!
  bot.jumpOnto("hamsy", 910, 460);
  bot.jumpOnto("hamsy", 1030, 408);
  bot.walkTo("hamsy", 1550, { roll: true, maxFrames: 320 });
  bot.hamsyActivate("valve-2-exit");

  // Both enter 2P Exit Gate (Foxy hops cleanly over the 66px Terrace Vent roof)!
  bot.walkTo("hamsy", 1650);
  bot.jumpOnto("foxy", 1490, 342);
  bot.walkTo("foxy", 1650);
  bot.tick(10);

  return {
    levelId: bot.initialLevelId,
    cleared: bot.stageCleared,
    totalFrames: bot.frames,
    simSeconds: Number((bot.frames / 60).toFixed(2)),
    notes: bot.notes,
  };
}

/**
 * End-to-End Zero-Teleport Playtest of Stage 1-3 ("Belfry & Acorn Fuel")
 */
export function playtestStage3(): PlaytestResult {
  const bot = new PlaytestRunner(2);

  // Block A: Foxy drops Clockwork Decoy from safe cover (x=210) to distract far-seeing Crow #1, then crosses!
  bot.walkTo("foxy", 210, { maxFrames: 140 });
  bot.tick(2, { ability3: true }); // Clockwork Decoy!
  bot.walkTo("foxy", 460, { maxFrames: 240 });

  // Hamsy crosses Gear Bridge, drops into tunnel mouth (x=700), rolls left for Fuel Nut #1, climbs out!
  bot.walkTo("hamsy", 704, { maxFrames: 360 });
  bot.tick(16); // drop into tunnel floor y=498
  bot.walkTo("hamsy", 548, { roll: true, maxFrames: 220 });
  if (bot.state.hamsy.jetpackFuel < 0.9) {
    throw new Error("Hamsy did not pick up Fuel Acorn Nut #1!");
  }
  bot.walkTo("hamsy", 708, { roll: true, maxFrames: 220 });
  bot.jumpOnto("hamsy", 734, 466);
  bot.jumpOnto("hamsy", 764, 432);

  // Hamsy launches from open sky chute (x=764) up onto Timber Scaffold (x=835)!
  bot.hamsyJetpackOnto(835, 294);
  bot.hamsyActivate("lever-3-belfry1");
  bot.notes.push("Block A cleared (Fuel Nut #1 + Decoy + Jetpack Lever)");

  // Hamsy rolls safely across Span 2 Bridge to Block B (rolling avoids Crow #1 while Decoy is on cooldown).
  bot.walkTo("hamsy", 1140, { roll: true, maxFrames: 320 });
  bot.walkTo("foxy", 672, { maxFrames: 240 });
  bot.jumpOnto("foxy", 772, 432);
  // Foxy walks to x=1110 while Hamsy rolls up to (but not through) the closed Brass Nut Cage gate at x=1320.
  // Running them together preserves the Decoy timing relative to Crow #1's patrol.
  for (let i = 0; i < 260; i += 1) {
    const fCx = bot.state.foxy.x + bot.state.foxy.w / 2;
    const hCx = bot.state.hamsy.x + bot.state.hamsy.w / 2;
    const fDone = Math.abs(fCx - 1110) <= 10;
    const hDone = Math.abs(hCx - 1300) <= 10;
    if (fDone && hDone) break;
    bot.tick(
      1,
      fDone ? {} : fCx < 1110 ? { right: true } : { left: true },
      hDone
        ? {}
        : { ...(hCx < 1300 ? { right: true } : { left: true }), ability1: true },
    );
  }
  // Foxy drops Clockwork Decoy [F] under Crow #2 Balcony (x=1110), then steps back to x=1005 to tie onto Bird Anchor!
  bot.tick(2, { ability3: true });
  bot.walkTo("foxy", 1005, { maxFrames: 120 });

  // Block B: Foxy ties rope to Bird Anchor -> pumps 2 swings onto Balcony -> holds P1 Cage Plate!
  bot.foxySwingBirdAcross("rope-3-crow2", 1200, 278, 2);
  bot.walkTo("foxy", 1288); // holds P1 Cage Plate -> opens Brass Nut Cage!

  // Hamsy grabs released Fuel Nut #2, steps clear, Nut-Jetpacks up to Vault Terrace, vents & runs Finale Wheel!
  bot.walkTo("hamsy", 1372, { maxFrames: 220 });
  if (bot.state.hamsy.jetpackFuel < 0.9) {
    throw new Error("Hamsy did not pick up caged Fuel Acorn Nut #2!");
  }
  // Decoy only lasts 3.8s and is on an 8.5s cooldown: Foxy drops to the safe
  // lower deck while Hamsy finishes the Finale, so Crow #2 cannot respawn him.
  bot.walkTo("foxy", 1120, { maxFrames: 180 });
  for (let i = 0; i < 60 && !bot.state.foxy.onGround; i += 1) bot.tick(1);
  bot.walkTo("hamsy", 1452);
  bot.hamsyJetpackOnto(1524, 294);
  bot.walkTo("hamsy", 1666, { roll: true, maxFrames: 240 });
  bot.hamsyActivate("lever-3-vault");
  bot.notes.push("Block B cleared (Bird Swing + Cage Nut #2 + Finale Wheel)");

  // Wait out the 8.5s Decoy cooldown, drop a fresh Decoy below Crow #2, re-swing onto the Balcony, then cross the extended Finale Bridge.
  for (let i = 0; i < 420 && bot.state.foxy.decoyCooldown > 0; i += 1) {
    bot.tick(1);
  }
  bot.walkTo("foxy", 1110, { maxFrames: 160 });
  bot.tick(2, { ability3: true });
  bot.walkTo("foxy", 1005, { maxFrames: 120 });
  bot.foxySwingBirdAcross("rope-3-crow2", 1200, 278, 2);

  // Foxy walks straight off Crow #2 Balcony across the flush Finale Bridge (ZERO head-bonk!), hops 70px Vault Vent, enters 2P Exit!
  bot.walkTo("foxy", 1524, { maxFrames: 240 });
  bot.jumpOnto("foxy", 1590, 224);
  bot.walkTo("foxy", 1796, { maxFrames: 220 });
  bot.walkTo("hamsy", 1796, { maxFrames: 200 });
  bot.tick(10);

  return {
    levelId: bot.initialLevelId,
    cleared: bot.stageCleared,
    totalFrames: bot.frames,
    simSeconds: Number((bot.frames / 60).toFixed(2)),
    notes: bot.notes,
  };
}

// ---------------- CLOSED-LOOP PLAYTESTER V2 ----------------

interface NavTargetNode {
  id?: string;
  x: number;
  w: number;
  topY: number;
  stoneKind?: DynamicNavNode["stoneKind"];
  isTunnel?: boolean;
  requiresControlId?: string;
}

type HopPlan =
  | { kind: "heavy_drop_fall" }
  | {
      kind: "drop";
      takeoffX: number;
      dir: 1 | -1;
      speedFrac: number;
      steerVx: number;
      flushBridge?: boolean;
    }
  | {
      kind: "jump";
      takeoffX: number;
      dir: 1 | -1;
      speedFrac: number;
      steerVx: number;
      delayedSteer: boolean;
      releaseJumpFrame?: number;
    };

type RunwayMap = Map<string, { minX: number; maxX: number }>;

class ClosedLoopAbortError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ClosedLoopAbortError";
  }
}

function clampVal(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function rectsOverlapLocal(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function horizontalGapNodes(
  a: { x: number; w: number },
  b: { x: number; w: number },
): number {
  if (b.x > a.x + a.w) return b.x - (a.x + a.w);
  if (a.x > b.x + b.w) return a.x - (b.x + b.w);
  return 0;
}

function computeNodeHeadroom(
  level: LevelDef,
  s: { x: number; w: number; topY: number },
): { headroom: number; isTunnel: boolean } {
  let minGap = s.topY;
  let hasTunnelRoof = false;
  const insetLeft = s.x + 1;
  const insetRight = s.x + s.w - 1;
  if (insetRight <= insetLeft) return { headroom: s.topY, isTunnel: false };

  const checkOverhead = (r: Rect, isTunnelRoof = false): void => {
    const rBottom = r.y + r.h;
    if (rBottom > s.topY - 1) return;
    if (r.x < insetRight && r.x + r.w > insetLeft) {
      const gap = s.topY - rBottom;
      if (gap < minGap) minGap = gap;
      if (isTunnelRoof && gap >= HAMSY_ROLL_H && gap <= 38) {
        hasTunnelRoof = true;
      }
    }
  };

  for (const p of level.platforms) {
    checkOverhead(p, p.kind === "tunnel_roof");
  }
  for (const b of level.gearBridges) {
    if (b.defaultExtended) checkOverhead(b);
  }

  const isTunnel =
    hasTunnelRoof || (minGap >= HAMSY_ROLL_H && minGap < HAMSY_H);
  return { headroom: minGap, isTunnel };
}

function hasGateBetweenNodes(
  level: LevelDef,
  a: NavTargetNode,
  b: NavTargetNode,
): boolean {
  const minX = Math.min(a.x + a.w, b.x + b.w) - 4;
  const maxX = Math.max(a.x, b.x) + 4;
  const floorY = Math.min(a.topY, b.topY);
  const probe: Rect = {
    x: minX,
    y: floorY - HAMSY_H,
    w: Math.max(4, maxX - minX),
    h: HAMSY_H,
  };
  return level.brassGates.some((g) => rectsOverlapLocal(probe, g));
}

function computeRunwayRequiredPx(
  runSpeed: number,
  groundAccel: number,
  targetVx: number,
): number {
  if (targetVx <= 10) return 0;
  let vx = 0;
  let x = 0;
  const alpha = Math.min(1, FIXED_DT * groundAccel);
  for (let frame = 0; frame < 180; frame += 1) {
    vx += (runSpeed - vx) * alpha;
    x += vx * FIXED_DT;
    if (vx >= targetVx * 0.97) return x;
  }
  return x;
}

class ClosedLoopRunner {
  readonly level: LevelDef;
  state: GameState;
  readonly surfaces: NavSurface[];
  readonly surfaceById: Map<string, NavSurface>;
  readonly tunnelSurfaceIds = new Set<string>();
  readonly foxyEnv: KinematicEnvelope;
  readonly hamsyEnv: KinematicEnvelope;
  readonly foxyRunwayMap: RunwayMap = new Map();
  readonly hamsyRunwayMap: RunwayMap = new Map();
  readonly maxFrames: number;
  cachedGraphEdges: NavEdge[] | null = null;
  private planSteps: SolverStepTrace[] = [];
  private currentStepIdx = 0;
  private currentActiveRole: CharacterId = "foxy";
  private lastFailReason = "";
  private inMechanismRecover = false;
  private readonly postLandingPauseFrames: number;
  private readonly onTick?: (state: GameState, activeRole: CharacterId) => void;
  frames = 0;
  deaths = 0;
  stageCleared = false;
  notes: string[] = [];

  constructor(
    level: LevelDef,
    maxFrames: number,
    opts?: {
      initialDelayFrames?: number;
      postLandingPauseFrames?: number;
      onTick?: (state: GameState, activeRole: CharacterId) => void;
    },
  ) {
    this.level = level;
    this.maxFrames = maxFrames;
    this.postLandingPauseFrames = opts?.postLandingPauseFrames ?? 0;
    this.onTick = opts?.onTick;
    this.state = createLevelStateFromDef(level, 0);
    this.surfaces = discretizeLevelSurfaces(level);
    this.surfaceById = new Map(this.surfaces.map((s) => [s.id, s]));
    this.foxyEnv = computeFoxyEnvelope();
    this.hamsyEnv = computeHamsyEnvelope();

    const runwayCandidates: Array<RunwaySurfaceCandidate & { id: string }> =
      this.surfaces.map((s) => {
        const info = computeNodeHeadroom(level, s);
        if (info.isTunnel) this.tunnelSurfaceIds.add(s.id);
        return {
          id: s.id,
          x: s.x,
          w: s.w,
          topY: s.topY,
          isTunnel: info.isTunnel,
          headroom: info.headroom,
        };
      });

    const kinetics = this.getKineticsRuntime();
    if (kinetics) {
      for (const b of kinetics.fallingBlocks ?? []) {
        runwayCandidates.push({ id: b.id, x: b.x, w: b.w, topY: b.y });
      }
      for (const t of kinetics.trapPlatforms ?? []) {
        runwayCandidates.push({ id: t.id, x: t.x, w: t.w, topY: t.y });
      }
    }

    for (const cand of runwayCandidates) {
      this.foxyRunwayMap.set(
        cand.id,
        computeSurfaceRunwayBounds(cand, runwayCandidates, level, "foxy"),
      );
      this.hamsyRunwayMap.set(
        cand.id,
        computeSurfaceRunwayBounds(cand, runwayCandidates, level, "hamsy"),
      );
    }

    // Settle onto spawn platforms using real idle frames (+ optional clock-phase offset)
    this.tickIdle(12 + (opts?.initialDelayFrames ?? 0));
  }

  private getKineticsRuntime(): KineticsRuntimeState | null {
    const raw = this.state.pluginState?.kinetics;
    if (!raw || typeof raw !== "object") return null;
    return raw as KineticsRuntimeState;
  }

  private getPolarityRuntime(): PolarityRuntimeState | null {
    const raw = this.state.pluginState?.polarity;
    if (!raw || typeof raw !== "object") return null;
    return raw as PolarityRuntimeState;
  }

  private isNodeFallingBlock(node: NavTargetNode): boolean {
    return node.stoneKind === "falling";
  }

  private isHeroOnNode(
    hero: { x: number; y: number; w: number; h: number; onGround: boolean },
    node: NavTargetNode,
    minOverlap = 4,
  ): boolean {
    if (!hero.onGround) return false;
    if (Math.abs(hero.y + hero.h - node.topY) > 6) return false;
    const overlap =
      Math.min(hero.x + hero.w, node.x + node.w) - Math.max(hero.x, node.x);
    return overlap >= Math.min(minOverlap, node.w * 0.45);
  }

  private findLiveSurface(who: CharacterId): NavSurface | null {
    const hero = who === "foxy" ? this.state.foxy : this.state.hamsy;
    if (!hero.onGround) return null;
    const cx = hero.x + hero.w / 2;
    let best: NavSurface | null = null;
    let bestScore = Number.POSITIVE_INFINITY;
    for (const s of this.surfaces) {
      const dy = Math.abs(hero.y + hero.h - s.topY);
      if (dy > 6) continue;
      if (hero.x + hero.w <= s.x - 2 || hero.x >= s.x + s.w + 2) continue;
      const centerInside = cx >= s.x && cx <= s.x + s.w;
      const score = dy + (centerInside ? 0 : 20);
      if (score < bestScore) {
        bestScore = score;
        best = s;
      }
    }
    return best;
  }

  private waitForGroundSurface(who: CharacterId, maxWait = 45): NavSurface | null {
    for (let i = 0; i < maxWait; i += 1) {
      if (this.stageCleared) return null;
      const surf = this.findLiveSurface(who);
      if (surf) return surf;
      this.tickIdle(1);
    }
    return this.findLiveSurface(who);
  }

  private getRoleHero(who: CharacterId) {
    return who === "foxy" ? this.state.foxy : this.state.hamsy;
  }

  private getSafeTargetX(
    node: NavTargetNode,
    preferredX: number,
    bodyW: number,
  ): number {
    const margin = Math.min(bodyW * 0.5 + 4, Math.max(2, node.w * 0.25));
    const minX = node.x + margin;
    const maxX = node.x + node.w - margin;
    if (maxX <= minX) return node.x + node.w / 2;
    const tx = clampVal(preferredX, minX, maxX);
    const probe: Rect = {
      x: tx - bodyW / 2,
      y: node.topY - 24,
      w: bodyW,
      h: 22,
    };
    if (this.level.hazards.some((hz) => rectsOverlapLocal(probe, hz))) {
      for (let offset = 16; offset <= node.w; offset += 16) {
        for (const cand of [tx + offset, tx - offset]) {
          if (cand < minX || cand > maxX) continue;
          const cp: Rect = {
            x: cand - bodyW / 2,
            y: node.topY - 24,
            w: bodyW,
            h: 22,
          };
          if (!this.level.hazards.some((hz) => rectsOverlapLocal(cp, hz))) {
            return cand;
          }
        }
      }
    }
    return tx;
  }

  private getSafePlateHoldX(plate: GameState["plates"][number]): number {
    let holdX = plate.x + plate.w / 2;
    const kinetics = this.getKineticsRuntime();
    if (kinetics) {
      for (const sp of kinetics.rollingLogs ?? []) {
        if (Math.abs(sp.deckY - (plate.y + plate.h)) < 16) {
          const diam = sp.diameter ?? 36;
          if (sp.spawnX + diam >= plate.x && sp.spawnX <= plate.x + plate.w) {
            holdX = sp.vx < 0 ? plate.x + 4 : plate.x + plate.w - 4;
          }
        }
      }
    }
    return holdX;
  }

  private getIdlePlateHoldInput(idleRole: CharacterId): Partial<PlayerInput> {
    const hero = this.getRoleHero(idleRole);
    const surf = this.findLiveSurface(idleRole);
    if (!surf || surf.plateIds.length === 0) {
      return {};
    }

    const partnerRole: CharacterId = idleRole === "foxy" ? "hamsy" : "foxy";
    const matchingPlates = surf.plateIds.filter((pid) => {
      const p = this.state.plates.find((pl) => pl.id === pid);
      return p && p.weightRule !== partnerRole;
    });
    if (matchingPlates.length === 0) return {};

    let plateId = matchingPlates[0];
    if (matchingPlates.length > 1 && this.planSteps.length > 0) {
      const upcoming = this.planSteps.slice(
        this.currentStepIdx,
        this.currentStepIdx + 8,
      );
      let matchedId: string | undefined;
      for (const st of upcoming) {
        const mechIds = [
          st.detail,
          this.surfaceById.get(st.toSurface)?.requiresControlId,
        ].filter((x): x is string => Boolean(x));
        for (const mId of mechIds) {
          const gate = this.state.brassGates.find((g) => g.id === mId);
          const bridge = this.state.gearBridges.find((b) => b.id === mId);
          const rope = this.state.birdRopes.find((r) => r.id === mId);
          const controllers =
            gate?.controlledBy ?? bridge?.controlledBy ?? rope?.unlockedBy ?? [mId];
          const found = matchingPlates.find((pid) => controllers.includes(pid));
          if (found) {
            matchedId = found;
            break;
          }
        }
        if (matchedId) break;
      }
      if (matchedId) plateId = matchedId;
    }

    const plate = this.state.plates.find((pl) => pl.id === plateId);
    if (!plate) return {};

    // If a rolling-log spawner spawns inside this plate, stand on the far safe edge of the plate
    const holdX = this.getSafePlateHoldX(plate);

    const cx = hero.x + hero.w / 2;
    if (Math.abs(cx - holdX) <= 6 && plate.pressed) {
      return {};
    }
    return cx < holdX ? { right: true } : { left: true };
  }

  private findThreateningLog(
    hero: { x: number; y: number; w: number; h: number },
    kinetics: KineticsRuntimeState,
  ): {
    deckY: number;
    logCx: number;
    vx: number;
    dxAlongApproach: number;
    shelters: { x: number; w: number; floorY?: number }[];
  } | null {
    const heroBottom = hero.y + hero.h;
    const heroCx = hero.x + hero.w / 2;

    for (const log of kinetics.activeLogs ?? []) {
      if (Math.abs(log.deckY - heroBottom) >= 42) continue;
      const radius = log.diameter * 0.5;
      const logCx = log.x + radius;
      const dxAlongApproach =
        log.vx < 0 ? logCx - heroCx : log.vx > 0 ? heroCx - logCx : -999;
      if (dxAlongApproach >= -14 && dxAlongApproach <= 200) {
        const sp = (kinetics.rollingLogs ?? []).find(
          (s) => s.id === log.spawnerId,
        );
        return {
          deckY: log.deckY,
          logCx,
          vx: log.vx,
          dxAlongApproach,
          shelters: sp?.shelters ?? [],
        };
      }
    }

    for (const sp of kinetics.rollingLogs ?? []) {
      if (Math.abs(sp.deckY - heroBottom) >= 42) continue;
      const interval = Math.max(0.1, sp.intervalSec ?? 2.6);
      const timer = kinetics.spawnerTimers?.[sp.id] ?? 0;
      const timeToSpawn = Math.max(0, interval - timer);
      if (timeToSpawn > 0.42) continue;
      const diam = Math.max(8, sp.diameter ?? 36);
      const spawnCx = sp.spawnX + diam * 0.5;
      const dxAlongSpawn =
        sp.vx < 0 ? spawnCx - heroCx : sp.vx > 0 ? heroCx - spawnCx : -999;
      if (dxAlongSpawn < -14 || dxAlongSpawn > 130) continue;
      const virtualDist = dxAlongSpawn + timeToSpawn * Math.abs(sp.vx);
      if (virtualDist <= 165) {
        return {
          deckY: sp.deckY,
          logCx: spawnCx,
          vx: sp.vx,
          dxAlongApproach: virtualDist,
          shelters: sp.shelters ?? [],
        };
      }
    }

    return null;
  }

  private isSentryCovering(s: GameState["sentries"][number]): boolean {
    if (!this.state.decoy || this.state.decoy.timer < 0.7) return false;
    return Math.hypot(this.state.decoy.x - s.x, this.state.decoy.y - s.y) < 430;
  }

  private shouldDecoyForPlateHold(): boolean {
    const f = this.state.foxy;
    const h = this.state.hamsy;
    const fcx = f.x + f.w / 2;
    const decoyDropX = fcx - 8;
    const decoyDropY = f.y + f.h - 18;
    for (const s of this.state.sentries) {
      if (s.distractedTimer >= 0.7) continue;
      if (
        this.isSentryCovering(s) &&
        Math.hypot(decoyDropX - s.x, decoyDropY - s.y) <= 430
      ) {
        return true;
      }
      let nextX = s.x + s.dir * s.speed * FIXED_DT;
      let nextDir = s.dir;
      if (nextX <= s.minX) {
        nextX = s.minX;
        nextDir = 1;
      } else if (nextX >= s.maxX) {
        nextX = s.maxX;
        nextDir = -1;
      }
      const coneAhead = { ...s, x: nextX, dir: nextDir };
      if (
        rectTouchesCrowCone(f, coneAhead) ||
        rectTouchesCrowCone(h, coneAhead)
      ) {
        return true;
      }
    }
    const kinetics = this.getKineticsRuntime();
    if (kinetics) {
      for (const spec of kinetics.verticalBirds ?? []) {
        if (spec.kind !== "hazard") continue;
        const rt = (kinetics.birdStates ?? []).find((b) => b.id === spec.id);
        if ((rt?.distractedTimer ?? 0) >= 0.7) continue;
        const birdY = rt?.y ?? spec.baseY;
        if (Math.hypot(decoyDropX - spec.x, decoyDropY - birdY) > 235) continue;
        const birdBox = { x: spec.x - 13, y: birdY - 10, w: 26, h: 20 };
        if (rectsOverlapLocal(f, birdBox) || rectsOverlapLocal(h, birdBox)) {
          return true;
        }
      }
    }
    return false;
  }

  private isBirdRopeHazardClear(fromSurf: NavSurface, ropeX: number): boolean {
    const kinetics = this.getKineticsRuntime();
    if (!kinetics) return true;
    const crossingWindow = [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];
    // Foxy's body top while swinging past the far hazard bird sits roughly one
    // body height below the launch deck; keep the bird hitbox above that band.
    const maxBirdY = fromSurf.topY - FOXY_H - 11;
    for (const spec of kinetics.verticalBirds ?? []) {
      if (spec.kind !== "hazard") continue;
      if (Math.abs(spec.x - ropeX) > 160) continue;
      const rt = (kinetics.birdStates ?? []).find((b) => b.id === spec.id);
      if ((rt?.distractedTimer ?? 0) > 0.7) continue;
      const freq = spec.freq ?? 2.2;
      const phase = spec.phase ?? 0;
      for (const dt of crossingWindow) {
        const y =
          spec.baseY +
          Math.sin((this.state.elapsedSec + dt) * freq + phase) * spec.amp;
        if (y >= maxBirdY) return false;
      }
    }
    return true;
  }

  private applyProactiveSafety(
    foxyIn: PlayerInput,
    hamsyIn: PlayerInput,
    opts?: { suppressLogJumpFor?: CharacterId },
  ): void {
    const f = this.state.foxy;
    const h = this.state.hamsy;
    const kinetics = this.getKineticsRuntime();

    // 1. Foxy Clockwork Decoy: react only when a hero is actually inside (or
    // one step away from) a lethal cone / swoop-bird corridor so the 8.5s cooldown
    // is not burned on distant sentries.
    if (
      this.state.activeTools.foxy.includes("decoy") &&
      !f.swingRopeId &&
      f.dashTimer <= 0 &&
      f.decoyCooldown <= 0
    ) {
      const fCx = f.x + f.w / 2;
      const decoyDropX = fCx - 8;
      const decoyDropY = f.y + f.h - 18;
      const margin = 26;
      const coneMargin = 6;
      const overlapsExpanded = (
        hero: { x: number; y: number; w: number; h: number },
        r: { x: number; y: number; w: number; h: number },
      ): boolean =>
        hero.x - margin < r.x + r.w &&
        hero.x + hero.w + margin > r.x &&
        hero.y - margin < r.y + r.h &&
        hero.y + hero.h + margin > r.y;

      const step = this.planSteps[this.currentStepIdx];
      const preparingBirdRope = step?.action === "bird_rope";
      const stepToSurf = step?.toSurface
        ? this.surfaceById.get(step.toSurface)
        : undefined;
      // Once Foxy has already landed on the bird-rope destination, the step is
      // finished; dropping a decoy here would burn the 8.5s cooldown before the
      // next crow crossing.
      const birdRopeLanded = Boolean(
        stepToSurf && this.isHeroOnNode(f, stepToSurf),
      );
      let needDecoy = false;
      for (const s of this.state.sentries) {
        if (
          s.distractedTimer >= 0.7 ||
          (s.wakeBlinkTimer ?? 0) >= 0.25 ||
          this.isSentryCovering(s)
        )
          continue;
        const nearDrop = Math.hypot(decoyDropX - s.x, decoyDropY - s.y) <= 430;
        if (!nearDrop) continue;
        // Predict one step of patrol motion, including a min/max bounce, so a
        // sentry that turns this frame cannot catch Foxy from behind.
        let nextX = s.x + s.dir * s.speed * FIXED_DT;
        let nextDir = s.dir;
        if (nextX <= s.minX) {
          nextX = s.minX;
          nextDir = 1;
        } else if (nextX >= s.maxX) {
          nextX = s.maxX;
          nextDir = -1;
        }
        const coneAhead = { ...s, x: nextX, dir: nextDir };
        const fExpanded = {
          x: f.x - coneMargin,
          y: f.y - coneMargin,
          w: f.w + coneMargin * 2,
          h: f.h + coneMargin * 2,
        };
        const hExpanded = {
          x: h.x - coneMargin,
          y: h.y - coneMargin,
          w: h.w + coneMargin * 2,
          h: h.h + coneMargin * 2,
        };
        if (
          (preparingBirdRope && f.onGround && !birdRopeLanded) ||
          rectTouchesCrowCone(fExpanded, coneAhead) ||
          rectTouchesCrowCone(hExpanded, coneAhead)
        ) {
          needDecoy = true;
          break;
        }
      }

      if (!needDecoy && kinetics) {
        for (const spec of kinetics.verticalBirds ?? []) {
          if (spec.kind !== "hazard") continue;
          const rt = (kinetics.birdStates ?? []).find((b) => b.id === spec.id);
          if ((rt?.distractedTimer ?? 0) >= 0.7) continue;
          const birdY = rt?.y ?? spec.baseY;
          if (Math.hypot(decoyDropX - spec.x, decoyDropY - birdY) > 235) continue;
          const birdBox = { x: spec.x - 90, y: birdY - 90, w: 180, h: 180 };
          if (overlapsExpanded(f, birdBox) || overlapsExpanded(h, birdBox)) {
            needDecoy = true;
            break;
          }
        }
      }

      if (needDecoy) {
        foxyIn.ability3 = true;
      }
    }

    // 1b. Crow Sentry: an idle Hamsy holds his compact Roll (immune to crow
    // spotlights) whenever an active cone reaches him, so Foxy can finish a
    // crossing on the 8.5s decoy cooldown without Hamsy being respawned.
    if (this.currentActiveRole !== "hamsy" && h.onGround) {
      for (const s of this.state.sentries) {
        if (s.distractedTimer > 0 || (s.wakeBlinkTimer ?? 0) > 0) continue;
        if (rectTouchesCrowCone(h, s)) {
          hamsyIn.ability1 = true;
          break;
        }
      }
    }

    // 2. Rolling Log Reactions
    if (kinetics) {
      const hasOverheadLogHold = (
        hero: {
          x: number;
          y: number;
          w: number;
          h: number;
          onGround: boolean;
          vy: number;
        },
      ): boolean => {
        if (hero.onGround || hero.vy >= 0) return false;
        const heroCx = hero.x + hero.w / 2;
        const heroBottom = hero.y + hero.h;
        return (kinetics.activeLogs ?? []).some((log) => {
          const logCx = log.x + log.diameter * 0.5;
          return (
            log.deckY >= heroBottom - 20 &&
            log.deckY <= heroBottom + 110 &&
            Math.abs(logCx - heroCx) <= 95
          );
        });
      };

      if (
        opts?.suppressLogJumpFor !== "foxy" &&
        !f.swingRopeId &&
        f.dashTimer <= 0
      ) {
        if (hasOverheadLogHold(f)) {
          foxyIn.jump = true;
        } else {
          const threat = this.findThreateningLog(f, kinetics);
          if (threat) {
            const fCx = f.x + f.w / 2;
            const distToLog = Math.abs(threat.logCx - fCx);
            const fClosing = Math.max(
              40,
              threat.vx < 0 ? f.vx - threat.vx : threat.vx - f.vx,
            );
            const foxyJumpLead = Math.max(58, fClosing * 0.41);
            const shouldFoxyJump =
              (fClosing > 40 &&
                threat.dxAlongApproach <= foxyJumpLead &&
                (f.onGround || (!f.onGround && f.vy < 0))) ||
              (distToLog < 42 && (f.onGround || (!f.onGround && f.vy < 0)));
            if (shouldFoxyJump) {
              foxyIn.jump = true;
            }
          }
        }
      }

      if (
        opts?.suppressLogJumpFor !== "hamsy" &&
        !h.inWheelId &&
        !h.jetpackActive
      ) {
        const threat = this.findThreateningLog(h, kinetics);
        const hBottom = h.y + h.h;
        const hCx = h.x + h.w / 2;
        const insideShelter = Boolean(
          threat?.shelters.some(
            (sh) =>
              hBottom >= (sh.floorY ?? threat.deckY + 20) - 4 &&
              hCx >= sh.x + 4 &&
              hCx <= sh.x + sh.w - 4,
          ),
        );
        if (insideShelter && threat) {
          const logOverhead = Math.abs(threat.logCx - hCx) < 42;
          const mustShelterNow = hamsyIn.jump
            ? logOverhead || threat.dxAlongApproach <= 36
            : logOverhead || threat.dxAlongApproach <= 66;
          if (mustShelterNow) {
            hamsyIn.ability1 = true;
            hamsyIn.left = false;
            hamsyIn.right = false;
            hamsyIn.jump = false;
          }
        } else if (hasOverheadLogHold(h)) {
          hamsyIn.jump = true;
        } else if (threat) {
          const distToLog = Math.abs(threat.logCx - hCx);
          const hClosing = Math.max(
            40,
            threat.vx < 0 ? h.vx - threat.vx : threat.vx - h.vx,
          );
          const hamsyJumpLead = Math.max(50, hClosing * 0.36);
          const shouldHamsyJump =
            (hClosing > 40 &&
              threat.dxAlongApproach <= hamsyJumpLead &&
              (h.onGround || (!h.onGround && h.vy < 0))) ||
            (distToLog < 42 && (h.onGround || (!h.onGround && h.vy < 0)));
          if (shouldHamsyJump) {
            hamsyIn.jump = true;
          }
        }
      }
    }

    // 3. Crow Sentry Vision Cone Movement Guard
    const guardAgainstSentries = (
      who: CharacterId,
      hero: { x: number; y: number; w: number; h: number; onGround: boolean },
      input: PlayerInput,
    ): void => {
      if (!hero.onGround) return;
      if (who === "foxy" && (f.swingRopeId || f.dashTimer > 0)) return;
      if (who === "hamsy" && input.ability1) return;
      const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (moveDir === 0) return;
      const probe: Rect = {
        x: hero.x + moveDir * 22,
        y: hero.y,
        w: hero.w,
        h: hero.h,
      };
      for (const s of this.state.sentries) {
        if (s.distractedTimer > 0 || (s.wakeBlinkTimer ?? 0) > 0) continue;
        if (rectTouchesCrowCone(probe, s) && !rectTouchesCrowCone(hero, s)) {
          input.left = false;
          input.right = false;
          return;
        }
      }
    };

    guardAgainstSentries("foxy", f, foxyIn);
    guardAgainstSentries("hamsy", h, hamsyIn);
  }

  private wasEjectedByDynamicSolid(
    prevX: number,
    prevY: number,
    w: number,
    h: number,
    who: CharacterId,
  ): boolean {
    const prevRect: Rect = { x: prevX, y: prevY, w, h };
    for (const b of this.state.gearBridges) {
      if (b.progress > 0.55) {
        const br: Rect = { x: b.x, y: b.y, w: b.w * b.progress, h: b.h };
        if (rectsOverlapLocal(prevRect, br)) return true;
      }
    }
    for (const g of this.state.brassGates) {
      if (g.openProgress < 0.7) {
        const gr: Rect = {
          x: g.x,
          y: g.y,
          w: g.w,
          h: g.h * (1 - g.openProgress),
        };
        if (rectsOverlapLocal(prevRect, gr)) return true;
      }
    }
    for (const plugin of getMechanicPlugins()) {
      const extra = plugin.getSolids?.(this.state, who);
      if (extra && extra.some((s) => rectsOverlapLocal(prevRect, s))) {
        return true;
      }
    }
    return false;
  }

  private tickRaw(
    foxyIn: Partial<PlayerInput>,
    hamsyIn: Partial<PlayerInput>,
    opts?: { suppressLogJumpFor?: CharacterId },
  ): { foxyRespawned: boolean; hamsyRespawned: boolean } {
    if (this.frames >= this.maxFrames) {
      throw new ClosedLoopAbortError(
        `Exceeded maxFrames=${this.maxFrames} on ${this.level.id}`,
      );
    }

    const fIn: PlayerInput = { ...emptyInput(), ...foxyIn };
    const hIn: PlayerInput = { ...emptyInput(), ...hamsyIn };
    this.applyProactiveSafety(fIn, hIn, opts);

    const prevFx = this.state.foxy.x;
    const prevFy = this.state.foxy.y;
    const prevFHearts = this.state.foxy.hearts;
    const prevFInvuln = this.state.foxy.invulnTimer;
    const prevFTossCooldown = this.state.foxy.tossCooldown;
    const prevFSwingRopeId = this.state.foxy.swingRopeId;

    const prevHx = this.state.hamsy.x;
    const prevHy = this.state.hamsy.y;
    const prevHHearts = this.state.hamsy.hearts;
    const prevHInvuln = this.state.hamsy.invulnTimer;

    this.state = stepGame(this.state, fIn, hIn, FIXED_DT);
    this.frames += 1;
    this.onTick?.(this.state, this.currentActiveRole);

    const f = this.state.foxy;
    const h = this.state.hamsy;

    const foxyRespawned =
      f.hearts < prevFHearts ||
      f.invulnTimer > prevFInvuln + 0.3 ||
      (Math.hypot(f.x - f.checkpointX, f.y - f.checkpointY) < 12 &&
        Math.hypot(prevFx - f.checkpointX, prevFy - f.checkpointY) > 25);
    const hamsyRespawned =
      h.hearts < prevHHearts ||
      h.invulnTimer > prevHInvuln + 0.3 ||
      (Math.hypot(h.x - h.checkpointX, h.y - h.checkpointY) < 12 &&
        Math.hypot(prevHx - h.checkpointX, prevHy - h.checkpointY) > 25);
    if (foxyRespawned) this.deaths += 1;
    if (hamsyRespawned) this.deaths += 1;

    if (this.state.levelId === this.level.id) {
      const foxySnappedByEngine =
        foxyRespawned ||
        (f.swingRopeId !== null && prevFSwingRopeId === null) ||
        ((f.vx === 0 || f.vy === 0) &&
          this.wasEjectedByDynamicSolid(prevFx, prevFy, f.w, f.h, "foxy"));
      if (!foxySnappedByEngine) {
        const fDist = Math.hypot(f.x - prevFx, f.y - prevFy);
        if (fDist > 30) {
          throw new Error(
            `[PlaytesterV2:${this.level.id}] Non-engine Foxy jump detected (${fDist.toFixed(1)}px in 1 frame): prev=(${prevFx.toFixed(1)},${prevFy.toFixed(1)}) cur=(${f.x.toFixed(1)},${f.y.toFixed(1)}) cp=(${f.checkpointX.toFixed(1)},${f.checkpointY.toFixed(1)}) inv=(${prevFInvuln.toFixed(2)}->${f.invulnTimer.toFixed(2)}) hearts=(${prevFHearts}->${f.hearts}) v=(${f.vx.toFixed(1)},${f.vy.toFixed(1)})`,
          );
        }
      }
      const hamsySnappedByEngine =
        hamsyRespawned ||
        f.tossCooldown > prevFTossCooldown + 0.1 ||
        h.inWheelId !== null ||
        ((h.vx === 0 || h.vy === 0) &&
          this.wasEjectedByDynamicSolid(prevHx, prevHy, h.w, h.h, "hamsy"));
      if (!hamsySnappedByEngine) {
        const hDist = Math.hypot(h.x - prevHx, h.y - prevHy);
        if (hDist > 30) {
          throw new Error(
            `[PlaytesterV2:${this.level.id}] Non-engine Hamsy jump detected (${hDist.toFixed(1)}px in 1 frame): prev=(${prevHx.toFixed(1)},${prevHy.toFixed(1)}) cur=(${h.x.toFixed(1)},${h.y.toFixed(1)}) cp=(${h.checkpointX.toFixed(1)},${h.checkpointY.toFixed(1)}) inv=(${prevHInvuln.toFixed(2)}->${h.invulnTimer.toFixed(2)}) hearts=(${prevHHearts}->${h.hearts}) v=(${h.vx.toFixed(1)},${h.vy.toFixed(1)})`,
          );
        }
      }
    }

    if (
      this.state.roomCompleteTimer > 0 ||
      this.state.levelId !== this.level.id
    ) {
      this.stageCleared = true;
    }

    return { foxyRespawned, hamsyRespawned };
  }

  private tickWithIdle(
    activeRole: CharacterId,
    activeIn: Partial<PlayerInput>,
    opts?: { suppressLogJumpFor?: CharacterId },
  ): { foxyRespawned: boolean; hamsyRespawned: boolean } {
    if (activeRole === "foxy") {
      return this.tickRaw(activeIn, this.getIdlePlateHoldInput("hamsy"), opts);
    }
    return this.tickRaw(this.getIdlePlateHoldInput("foxy"), activeIn, opts);
  }

  private tickIdle(count: number): void {
    for (let i = 0; i < count; i += 1) {
      if (this.stageCleared) return;
      this.tickRaw(
        this.getIdlePlateHoldInput("foxy"),
        this.getIdlePlateHoldInput("hamsy"),
      );
    }
  }

  private waitForMechanismReady(
    activeRole: CharacterId,
    detail?: string,
    requiresControlId?: string,
  ): void {
    const ids = [detail, requiresControlId].filter((x): x is string => Boolean(x));
    if (ids.length === 0) return;

    const partnerRole: CharacterId = activeRole === "foxy" ? "hamsy" : "foxy";
    let triedPartnerRecover = false;

    const findPendingPlate = (): {
      plate: GameState["plates"][number];
      plateSurf?: NavSurface;
    } | null => {
      for (const id of ids) {
        const gate = this.state.brassGates.find((g) => g.id === id);
        const bridge = this.state.gearBridges.find((b) => b.id === id);
        const rope = this.state.birdRopes.find((r) => r.id === id);
        const isPending =
          (gate && gate.openProgress < 0.72) ||
          (bridge && bridge.progress < 0.72) ||
          (rope && !rope.unlocked);
        if (!isPending) continue;
        const controllers =
          gate?.controlledBy ?? bridge?.controlledBy ?? rope?.unlockedBy ?? [];
        for (const pid of controllers) {
          const plate = this.state.plates.find((pl) => pl.id === pid);
          if (plate && plate.weightRule !== activeRole) {
            const plateSurf = this.surfaces.find((s) =>
              s.plateIds.includes(plate.id),
            );
            return { plate, plateSurf };
          }
        }
      }
      return null;
    };

    for (let i = 0; i < 420; i += 1) {
      if (this.stageCleared) return;
      let allReady = true;
      for (const id of ids) {
        const gate = this.state.brassGates.find((g) => g.id === id);
        if (gate && gate.openProgress < 0.72) {
          allReady = false;
          break;
        }
        const bridge = this.state.gearBridges.find((b) => b.id === id);
        if (bridge && bridge.progress < 0.72) {
          allReady = false;
          break;
        }
        const rope = this.state.birdRopes.find((r) => r.id === id);
        if (rope && !rope.unlocked) {
          allReady = false;
          break;
        }
        if (
          !gate &&
          !bridge &&
          !rope &&
          isBotanicalSignalId(this.state, id) &&
          !isBotanicalSignalActive(this.state, id)
        ) {
          allReady = false;
          break;
        }
      }
      if (allReady) return;

      const pending = findPendingPlate();
      if (pending) {
        const { plate, plateSurf } = pending;
        const partnerHero = this.getRoleHero(partnerRole);
        const partnerSurf = this.findLiveSurface(partnerRole);
        if (
          plateSurf &&
          partnerSurf &&
          partnerSurf.id !== plateSurf.id &&
          !triedPartnerRecover &&
          !this.inMechanismRecover
        ) {
          triedPartnerRecover = true;
          this.inMechanismRecover = true;
          try {
            this.recoverHeroToSurface(partnerRole, partnerSurf, plateSurf);
          } finally {
            this.inMechanismRecover = false;
          }
          continue;
        }

        const holdX = this.getSafePlateHoldX(plate);
        const pCx = partnerHero.x + partnerHero.w / 2;
        const partnerIn: Partial<PlayerInput> =
          Math.abs(pCx - holdX) <= 6 && plate.pressed
            ? {}
            : pCx < holdX
              ? { right: true }
              : { left: true };
        if (
          partnerRole === "foxy" &&
          this.state.activeTools.foxy.includes("decoy") &&
          this.state.foxy.onGround &&
          this.state.foxy.decoyCooldown <= 0 &&
          Math.abs(pCx - holdX) <= 10 &&
          !this.state.decoy &&
          this.shouldDecoyForPlateHold()
        ) {
          partnerIn.ability3 = true;
        }
        if (activeRole === "foxy") {
          this.tickRaw({}, partnerIn);
        } else {
          this.tickRaw(partnerIn, {});
        }
        continue;
      }

      this.tickWithIdle(activeRole, {});
    }
  }

  private getHazardBirdsInSpan(
    fromNode: NavTargetNode,
    toNode: NavTargetNode,
  ) {
    const kinetics = this.getKineticsRuntime();
    if (!kinetics) return [];
    const minBandX = Math.min(fromNode.x, toNode.x) - 18;
    const maxBandX =
      Math.max(fromNode.x + fromNode.w, toNode.x + toNode.w) + 18;
    return (kinetics.verticalBirds ?? []).filter(
      (b) => b.kind === "hazard" && b.x >= minBandX && b.x <= maxBandX,
    );
  }

  private hasOverheadHazardBird(
    fromNode: NavTargetNode,
    toNode: NavTargetNode,
    bodyH: number,
  ): boolean {
    const rise = fromNode.topY - toNode.topY;
    const gap = horizontalGapNodes(fromNode, toNode);
    if (rise > 12 || gap > 55) return false;
    const minTopY = Math.min(fromNode.topY, toNode.topY);
    return this.getHazardBirdsInSpan(fromNode, toNode).some(
      (b) => b.baseY < minTopY - bodyH,
    );
  }

  private waitForDynamicAndBirdSafety(
    activeRole: CharacterId,
    fromNode: NavTargetNode,
    toNode: NavTargetNode,
    nextNodeHint?: NavTargetNode,
    planKind?: HopPlan["kind"] | "walk",
  ): void {
    if (this.isNodeFallingBlock(fromNode)) {
      return;
    }
    const kinetics = this.getKineticsRuntime();
    if (!kinetics) return;

    const fromTrapSpec =
      fromNode.stoneKind === "timed_flip" && fromNode.id
        ? (kinetics.trapPlatforms ?? []).find((t) => t.id === fromNode.id)
        : undefined;
    const fromStatic = fromNode.stoneKind !== "timed_flip";

    const bodyH = activeRole === "foxy" ? FOXY_H : HAMSY_H;
    const spanHazardBirds = this.getHazardBirdsInSpan(fromNode, toNode);
    const shortHopUnderBird = this.hasOverheadHazardBird(fromNode, toNode, bodyH);
    const gap = horizontalGapNodes(fromNode, toNode);
    const isDropHop = toNode.topY > fromNode.topY + 20;
    const actualArcLift =
      planKind === "drop" || planKind === "walk"
        ? 0
        : shortHopUnderBird
          ? 24
          : isDropHop && planKind === "jump"
            ? 48
            : Math.min(54, Math.max(0, gap - 20) * 0.45);
    const sweepTop = Math.min(fromNode.topY, toNode.topY) - bodyH - actualArcLift;
    const sweepBot = Math.max(fromNode.topY, toNode.topY);

    for (let i = 0; i < 240; i += 1) {
      if (this.stageCleared) return;
      if (
        fromTrapSpec &&
        getTimedFlipRemainingSolidSec(fromTrapSpec, this.state.elapsedSec) <= 0.75
      ) {
        return;
      }
      let waitReason = false;

      if (toNode.stoneKind === "timed_flip" && toNode.id) {
        const spec = (kinetics.trapPlatforms ?? []).find((t) => t.id === toNode.id);
        const rt = kinetics.trapStates.find((t) => t.id === toNode.id);
        const minSolidNeed = spec
          ? fromStatic
            ? Math.min(1.7, (spec.solidSec ?? 2.4) * 0.68)
            : 1.35
          : 1.35;
        if (
          spec &&
          (!rt ||
            rt.phase !== "closed" ||
            getTimedFlipRemainingSolidSec(spec, this.state.elapsedSec) <
              minSolidNeed)
        ) {
          waitReason = true;
        }
      } else if (toNode.stoneKind === "falling" && toNode.id) {
        const rt = kinetics.fallingStates.find((b) => b.id === toNode.id);
        if (
          rt &&
          (rt.phase === "falling" ||
            rt.phase === "respawning" ||
            (rt.phase === "shaking" && rt.timer < 0.4))
        ) {
          waitReason = true;
        }
      }

      // Lookahead: before stepping onto a fallingBlock, ensure a following timed_flip will stay solid
      const canWaitHint =
        !fromTrapSpec ||
        getTimedFlipRemainingSolidSec(fromTrapSpec, this.state.elapsedSec) > 1.1;
      if (
        canWaitHint &&
        !waitReason &&
        toNode.stoneKind === "falling" &&
        nextNodeHint?.stoneKind === "timed_flip" &&
        nextNodeHint.id
      ) {
        const nextSpec = (kinetics.trapPlatforms ?? []).find(
          (t) => t.id === nextNodeHint.id,
        );
        const hintOffsetSec = fromStatic ? 0.75 : 1.25;
        const hintMinSolid = fromStatic ? 1.35 : 0.7;
        if (
          nextSpec &&
          getTimedFlipRemainingSolidSec(
            nextSpec,
            this.state.elapsedSec + hintOffsetSec,
          ) < hintMinSolid
        ) {
          waitReason = true;
        }
      }

      // Vertical swoop bird clearance check
      const birdWaitCap = fromTrapSpec ? 110 : 195;
      if (!waitReason && i < birdWaitCap) {
        const hero = this.getRoleHero(activeRole);
        const heroCx = hero.x + hero.w / 2;
        const moveSpeed = isDropHop
          ? activeRole === "foxy"
            ? 205
            : 175
          : activeRole === "foxy"
            ? 210
            : 185;
        const dtCap = isDropHop ? 0.95 : 0.55;
        const endX = toNode.x + toNode.w * 0.5;
        const hopDir: 1 | -1 = endX >= fromNode.x + fromNode.w * 0.5 ? 1 : -1;
        const startEdgeX = hopDir > 0 ? fromNode.x + fromNode.w : fromNode.x;

        for (const spec of spanHazardBirds) {
          const rt = kinetics.birdStates.find((b) => b.id === spec.id);
          const distracted = rt?.distractedTimer ?? 0;
          if (distracted > 0.7) continue;

          let birdSweepTop = sweepTop - 12;
          let birdSweepBot = sweepBot + 6;
          let dtOffsets: readonly number[] = [0, 0.25];
          const dtCross = Math.min(dtCap, Math.abs(spec.x - heroCx) / moveSpeed);
          if (isDropHop) {
            const dxSpan = endX - startEdgeX;
            const rawU =
              Math.abs(dxSpan) < 1
                ? 0.5
                : clampVal((spec.x - startEdgeX) / dxSpan, 0, 1);
            const effectiveU = Math.min(0.75, rawU);
            const lineY =
              fromNode.topY +
              (toNode.topY - fromNode.topY) * (effectiveU * effectiveU);
            const heroFootAtBird =
              lineY - 4 * effectiveU * (1 - effectiveU) * actualArcLift;
            birdSweepTop = heroFootAtBird - bodyH - 12;
            birdSweepBot =
              planKind === "jump"
                ? Math.max(heroFootAtBird + 14, fromNode.topY + 12)
                : heroFootAtBird + 14;
            dtOffsets = [dtCross, dtCross + 0.16];
          } else {
            dtOffsets = [dtCross, dtCross + 0.25];
          }

          const canSwingClear =
            spec.baseY - Math.abs(spec.amp) < birdSweepTop ||
            spec.baseY + Math.abs(spec.amp) > birdSweepBot;
          if (!canSwingClear) continue;
          const freq = spec.freq ?? 1.8;
          const phase = spec.phase ?? 0;
          let unsafe = false;
          for (const dtOff of dtOffsets) {
            if (distracted > dtOff + 0.1) continue;
            const projY =
              spec.baseY +
              Math.sin((this.state.elapsedSec + dtOff) * freq + phase) *
                spec.amp;
            if (projY >= birdSweepTop && projY <= birdSweepBot) {
              unsafe = true;
              break;
            }
          }
          if (unsafe) {
            waitReason = true;
            break;
          }
        }
      }

      if (!waitReason) return;
      this.tickWithIdle(activeRole, {});
    }
  }

  private walkOnSurface(
    role: CharacterId,
    targetX: number,
    opts: {
      roll?: boolean;
      tol?: number;
      maxFrames?: number;
      allowSmallStepJump?: boolean;
      targetNode?: NavTargetNode;
    } = {},
  ): boolean {
    const tol = opts.tol ?? 8;
    const maxFrames = opts.maxFrames ?? 320;
    let stuckCount = 0;

    for (let i = 0; i < maxFrames; i += 1) {
      if (this.stageCleared) return true;
      const hero = this.getRoleHero(role);
      const cx = hero.x + hero.w / 2;

      if (
        opts.targetNode &&
        this.isNodeFallingBlock(opts.targetNode) &&
        this.isHeroOnNode(hero, opts.targetNode, 6)
      ) {
        return true;
      }

      if (Math.abs(cx - targetX) <= tol) {
        if (!opts.targetNode || this.isHeroOnNode(hero, opts.targetNode, 4)) {
          return true;
        }
      }

      const dirKey = cx < targetX ? { right: true } : { left: true };
      const wantsClimb =
        Boolean(opts.allowSmallStepJump) ||
        (opts.targetNode !== undefined &&
          opts.targetNode.topY < hero.y + hero.h - 2 &&
          !opts.roll);
      const kinetics = this.getKineticsRuntime();
      const logOverhead =
        kinetics?.activeLogs?.some((log) => {
          const r = log.diameter * 0.5;
          const logCx = log.x + r;
          return (
            Math.abs(log.deckY - (hero.y + hero.h)) < 42 &&
            Math.abs(logCx - cx) < 42
          );
        }) ?? false;
      const shouldJump =
        wantsClimb &&
        !logOverhead &&
        opts.targetNode !== undefined &&
        ((hero.onGround &&
          Math.abs(hero.vx) < 20 &&
          stuckCount >= 2 &&
          opts.targetNode.topY < hero.y + hero.h - 1) ||
          (!hero.onGround &&
            hero.vy < -120 &&
            hero.y + hero.h > opts.targetNode.topY));

      if (Math.abs(hero.vx) < 20 && hero.onGround) {
        stuckCount += 1;
      } else {
        stuckCount = 0;
      }

      const activeIn: Partial<PlayerInput> =
        role === "hamsy"
          ? {
              ...dirKey,
              ability1: Boolean(opts.roll),
              jump: shouldJump,
            }
          : { ...dirKey, jump: shouldJump };

      const needsClimbOntoTarget =
        opts.targetNode !== undefined &&
        opts.targetNode.topY < hero.y + hero.h - 4 &&
        !(
          hero.x >= opts.targetNode.x &&
          hero.x + hero.w <= opts.targetNode.x + opts.targetNode.w
        );
      if (
        !hero.onGround &&
        !needsClimbOntoTarget &&
        Math.abs(cx - targetX) <= 36
      ) {
        activeIn.left = false;
        activeIn.right = false;
      }

      const res = this.tickWithIdle(role, activeIn);
      if (
        (role === "foxy" && res.foxyRespawned) ||
        (role === "hamsy" && res.hamsyRespawned)
      ) {
        return false;
      }
    }

    return false;
  }

  private findFlushBridgeDropEdge(
    fromNode: NavTargetNode,
    toNode: NavTargetNode,
    dir: 1 | -1,
    role: CharacterId,
    w: number,
    h: number,
    allowGates: boolean,
  ): number | null {
    const solids = getLevelStaticSolids(this.level, role);
    const gates = allowGates ? [] : this.level.brassGates;
    const hazards = this.level.hazards;
    let edgeX = dir === 1 ? fromNode.x + fromNode.w : fromNode.x;
    const initEdgeX = edgeX;

    for (let step = 0; step < 12; step += 1) {
      let advanced = false;
      for (const s of solids) {
        if (Math.abs(s.y - fromNode.topY) > 2) continue;
        const connects =
          dir === 1
            ? s.x <= edgeX + 2 &&
              s.x + s.w > edgeX + 1 &&
              s.x + s.w <= toNode.x + toNode.w + 4
            : s.x + s.w >= edgeX - 2 &&
              s.x < edgeX - 1 &&
              s.x >= toNode.x - 4;
        if (!connects) continue;

        const nextEdgeX = dir === 1 ? s.x + s.w : s.x;
        const bandMinX = Math.min(edgeX, nextEdgeX) - 2;
        const bandMaxX = Math.max(edgeX, nextEdgeX) + 2;
        const blocksHeadroom = (r: Rect): boolean =>
          r.y < fromNode.topY - 2 &&
          r.y + r.h > fromNode.topY - h + 2 &&
          r.x + r.w > bandMinX &&
          r.x < bandMaxX;
        if (
          solids.some(blocksHeadroom) ||
          gates.some(blocksHeadroom) ||
          hazards.some(
            (hz) =>
              hz.y < fromNode.topY + 2 &&
              hz.y + hz.h > fromNode.topY - h + 2 &&
              hz.x + hz.w > bandMinX &&
              hz.x < bandMaxX,
          )
        ) {
          continue;
        }

        edgeX = nextEdgeX;
        advanced = true;
        break;
      }
      if (!advanced) break;
    }

    if (Math.abs(edgeX - initEdgeX) <= 2) return null;
    if (dir === 1 && toNode.x + toNode.w <= edgeX - w) return null;
    if (dir === -1 && toNode.x >= edgeX + w) return null;
    return edgeX;
  }

  private solveHopPlan(
    fromNode: NavTargetNode,
    toNode: NavTargetNode,
    role: CharacterId,
    action: string,
    allowGates: boolean,
  ): HopPlan | null {
    if (
      fromNode.stoneKind === "heavy_drop" &&
      role === "foxy" &&
      toNode.topY > fromNode.topY + 16
    ) {
      return { kind: "heavy_drop_fall" };
    }

    const w = role === "foxy" ? FOXY_W : HAMSY_W;
    const h = role === "foxy" ? FOXY_H : HAMSY_H;
    const env = role === "foxy" ? this.foxyEnv : this.hamsyEnv;
    const airControl =
      role === "foxy"
        ? ENGINE_PHYSICS.foxyAirControl
        : ENGINE_PHYSICS.hamsyAirControl;
    const groundAccel =
      role === "foxy"
        ? ENGINE_PHYSICS.foxyGroundAccel
        : ENGINE_PHYSICS.hamsyGroundAccel;
    const runwayMap =
      role === "foxy" ? this.foxyRunwayMap : this.hamsyRunwayMap;
    const bounds = (fromNode.id ? runwayMap.get(fromNode.id) : undefined) ?? {
      minX: fromNode.x,
      maxX: fromNode.x + fromNode.w,
    };

    const getMaxTakeoffVx = (startX: number, dir: 1 | -1): number => {
      const runwayPx =
        dir === 1
          ? Math.max(0, startX - bounds.minX)
          : Math.max(0, bounds.maxX - (startX + w));
      return computeMaxTakeoffVx(env.runSpeed, groundAccel, runwayPx);
    };

    const minOverlap = Math.min(8, toNode.w * 0.45);

    // 1. Check drops when target is below (including across flush flat roofs)
    if (toNode.topY > fromNode.topY + 4) {
      const dropCandidates: Array<{
        startX: number;
        edgeTakeoffX: number;
        dir: 1 | -1;
        runwayBonusPx?: number;
      }> = [];
      if (toNode.x + toNode.w > fromNode.x + fromNode.w - w) {
        dropCandidates.push({
          startX: fromNode.x + fromNode.w,
          edgeTakeoffX: Math.max(fromNode.x, fromNode.x + fromNode.w - w),
          dir: 1,
        });
      }
      if (toNode.x < fromNode.x + w) {
        dropCandidates.push({
          startX: fromNode.x - w,
          edgeTakeoffX: fromNode.x,
          dir: -1,
        });
      }
      if (horizontalGapNodes(fromNode, toNode) > 10) {
        for (const dir of [1, -1] as const) {
          const bridgeEdgeX = this.findFlushBridgeDropEdge(
            fromNode,
            toNode,
            dir,
            role,
            w,
            h,
            allowGates,
          );
          if (bridgeEdgeX !== null) {
            dropCandidates.push({
              startX: dir === 1 ? bridgeEdgeX : bridgeEdgeX - w,
              edgeTakeoffX:
                dir === 1
                  ? Math.max(fromNode.x, fromNode.x + fromNode.w - w)
                  : fromNode.x,
              dir,
              runwayBonusPx:
                dir === 1
                  ? bridgeEdgeX - (fromNode.x + fromNode.w)
                  : fromNode.x - bridgeEdgeX,
            });
          }
        }
      }
      for (const cand of dropCandidates) {
        const baseRunway =
          cand.dir === 1
            ? Math.max(0, cand.edgeTakeoffX - bounds.minX)
            : Math.max(0, bounds.maxX - (cand.edgeTakeoffX + w));
        const maxVx = computeMaxTakeoffVx(
          env.runSpeed,
          groundAccel,
          baseRunway + (cand.runwayBonusPx ?? 0),
        );
        const scales = cand.runwayBonusPx ? [1.0, 0.8] : [0.15, 0.45, 0.8, 1.0];
        for (const scale of scales) {
          const steerVx = cand.dir * env.runSpeed * scale;
          const vx = cand.dir * Math.min(env.runSpeed * scale, maxVx);
          const res = simulateBodyTrajectory(this.level, {
            startX: cand.startX,
            startY: fromNode.topY - h,
            w,
            h,
            vx,
            vy: 0,
            target: toNode,
            who: role,
            steerVx,
            airControl,
            treatGatesAsSolids: !allowGates,
            maxFrames: 160,
            minLandingOverlap: Math.min(6, minOverlap),
          });
          if (res.reached) {
            return {
              kind: "drop",
              takeoffX: cand.edgeTakeoffX,
              dir: cand.dir,
              speedFrac: scale,
              steerVx,
              flushBridge: Boolean(cand.runwayBonusPx),
            };
          }
        }
      }
      if (action === "fall") {
        // Jump trajectory fallback allowed below if edge drop did not reach
      }
    }

    // 2. Check jump arcs
    const rise = fromNode.topY - toNode.topY;
    if (rise > env.maxJumpHeight + 1.5) return null;

    let minTakeoffX = fromNode.x;
    let maxTakeoffX = Math.max(fromNode.x, fromNode.x + fromNode.w - w);
    for (const wall of getLevelStaticSolids(this.level, role)) {
      if (
        wall.y + wall.h <= fromNode.topY - h + 2 ||
        wall.y >= fromNode.topY - 2
      ) {
        continue;
      }
      if (
        wall.x + wall.w >= fromNode.x - 4 &&
        wall.x + wall.w <= fromNode.x + w + 4
      ) {
        minTakeoffX = Math.max(minTakeoffX, wall.x + wall.w + 1);
      }
      if (
        wall.x >= fromNode.x + fromNode.w - w - 4 &&
        wall.x <= fromNode.x + fromNode.w + 4
      ) {
        maxTakeoffX = Math.min(maxTakeoffX, wall.x - w - 1);
      }
    }
    if (maxTakeoffX < minTakeoffX) {
      const clampedMid = clampVal(
        (minTakeoffX + maxTakeoffX) * 0.5,
        fromNode.x,
        Math.max(fromNode.x, fromNode.x + fromNode.w - w),
      );
      minTakeoffX = clampedMid;
      maxTakeoffX = clampedMid;
    }

    const takeoffPairs: Array<{ startX: number; dir: 1 | -1 }> = [];
    const pushTakeoff = (rawX: number, dir: 1 | -1): void => {
      const sx = clampVal(rawX, minTakeoffX, maxTakeoffX);
      if (!takeoffPairs.some((t) => Math.abs(t.startX - sx) < 3 && t.dir === dir)) {
        takeoffPairs.push({ startX: sx, dir });
      }
    };

    if (toNode.x + toNode.w > fromNode.x) {
      if (rise > 8) {
        pushTakeoff(toNode.x - w - 8, 1);
      }
      pushTakeoff(maxTakeoffX, 1);
      if (rise > 8) {
        if (fromNode.w >= 48) pushTakeoff(maxTakeoffX - 12, 1);
        pushTakeoff(maxTakeoffX - 24, 1);
      }
      pushTakeoff(toNode.x - w - 4, 1);
      pushTakeoff(toNode.x - w * 0.5, 1);
    }
    if (toNode.x < fromNode.x + fromNode.w) {
      if (rise > 8) {
        pushTakeoff(toNode.x + toNode.w + 8, -1);
      }
      pushTakeoff(minTakeoffX, -1);
      if (rise > 8) {
        if (fromNode.w >= 48) pushTakeoff(minTakeoffX + 12, -1);
        pushTakeoff(minTakeoffX + 24, -1);
      }
      pushTakeoff(toNode.x + toNode.w + 4, -1);
      pushTakeoff(toNode.x + toNode.w - w * 0.5, -1);
    }

    const inTargetShadow = (sx: number): boolean =>
      rise > h * 0.7 && sx + w > toNode.x + 2 && sx < toNode.x + toNode.w - 2;
    if (rise > h * 0.7) {
      const clearPairs = takeoffPairs.filter((t) => !inTargetShadow(t.startX));
      const shadowPairs = takeoffPairs.filter((t) => inTargetShadow(t.startX));
      takeoffPairs.length = 0;
      takeoffPairs.push(...clearPairs, ...shadowPairs);
    }

    const tryJump = (
      startX: number,
      dir: 1 | -1,
      frac: number,
      delayedSteer: boolean,
      releaseJumpFrame?: number,
    ): HopPlan | null => {
      const maxVx = getMaxTakeoffVx(startX, dir);
      const steerVx = dir * env.runSpeed * frac;
      const vx = delayedSteer ? 0 : dir * Math.min(env.runSpeed * frac, maxVx);
      const res = simulateBodyTrajectory(this.level, {
        startX,
        startY: fromNode.topY - h,
        w,
        h,
        vx,
        vy: env.jumpVy,
        target: toNode,
        who: role,
        steerVx,
        airControl,
        delayedSteer,
        releaseJumpFrame,
        treatGatesAsSolids: !allowGates,
        maxFrames: 150,
        minLandingOverlap: minOverlap,
      });
      if (!res.reached) return null;
      return {
        kind: "jump",
        takeoffX: startX,
        dir,
        speedFrac: delayedSteer ? 0 : frac,
        steerVx,
        delayedSteer,
        releaseJumpFrame,
      };
    };

    if (this.hasOverheadHazardBird(fromNode, toNode, h)) {
      for (const releaseJumpFrame of [2, 3, 4, 5, 7]) {
        for (const frac of [1.0, 0.72, 0.45]) {
          for (const { startX, dir } of takeoffPairs) {
            const plan = tryJump(startX, dir, frac, false, releaseJumpFrame);
            if (plan) return plan;
          }
        }
      }
    }

    for (const frac of [1.0, 0.72, 0.45, 0.2]) {
      for (const { startX, dir } of takeoffPairs) {
        const plan = tryJump(startX, dir, frac, false);
        if (plan) return plan;
      }
    }
    if (rise > 14) {
      for (const { startX, dir } of takeoffPairs) {
        const plan = tryJump(startX, dir, 0.85, true);
        if (plan) return plan;
      }
    }

    if (rise >= -10 && rise <= 52) {
      for (const { startX, dir } of takeoffPairs) {
        for (const releaseJumpFrame of [7, 8, 10, 14]) {
          for (const frac of [1.0, 0.72]) {
            const plan = tryJump(startX, dir, frac, false, releaseJumpFrame);
            if (plan) return plan;
          }
        }
      }
    }

    return null;
  }

  private steerAirborneToNode(
    role: CharacterId,
    toNode: NavTargetNode,
    _preferredDir: 1 | -1,
    opts: {
      holdJumpFrames?: number;
      delayedSteer?: boolean;
      targetSteerVx?: number;
      maxFrames?: number;
    } = {},
  ): boolean {
    const maxFrames = opts.maxFrames ?? 160;
    const pad = Math.min(8, Math.max(2, toNode.w * 0.18));
    const safeMinX = toNode.x + pad;
    const safeMaxX = toNode.x + toNode.w - pad;
    const targetMidX = toNode.x + toNode.w * 0.5;
    const isDynamicTarget =
      toNode.stoneKind === "falling" || toNode.stoneKind === "timed_flip";
    const landOverlap = isDynamicTarget ? Math.min(12, toNode.w * 0.35) : 4;

    for (let fIdx = 0; fIdx < maxFrames; fIdx += 1) {
      if (this.stageCleared) return true;
      const hero = this.getRoleHero(role);
      if (this.isHeroOnNode(hero, toNode, landOverlap)) {
        return true;
      }
      if (hero.onGround && fIdx > 6 && hero.y + hero.h > toNode.topY + 12) {
        return false;
      }

      const cx = hero.x + hero.w / 2;
      const bottom = hero.y + hero.h;
      const keepJump =
        opts.holdJumpFrames !== undefined
          ? fIdx < opts.holdJumpFrames
          : hero.vy < -100;

      let horiz: Partial<PlayerInput> = {};
      if (opts.delayedSteer && bottom > toNode.topY - 2) {
        horiz = {};
      } else if (cx < safeMinX) {
        horiz = { right: true };
      } else if (cx > safeMaxX) {
        horiz = { left: true };
      } else if (bottom <= toNode.topY + 4) {
        if (Math.abs(cx - targetMidX) > toNode.w * 0.25 && Math.abs(hero.vx) < 35) {
          horiz = cx < targetMidX ? { right: true } : { left: true };
        }
      } else {
        horiz =
          cx < targetMidX - 4
            ? { right: true }
            : cx > targetMidX + 4
              ? { left: true }
              : {};
      }

      if (
        opts.targetSteerVx !== undefined &&
        bottom > toNode.topY - 2 &&
        (horiz.right || horiz.left)
      ) {
        const desiredSign = Math.sign(opts.targetSteerVx);
        const steerSign = horiz.right ? 1 : -1;
        if (
          steerSign === desiredSign &&
          hero.vx * desiredSign >= Math.abs(opts.targetSteerVx)
        ) {
          horiz = {};
        }
      }

      const res = this.tickWithIdle(role, { ...horiz, jump: keepJump });
      if (
        (role === "foxy" && res.foxyRespawned) ||
        (role === "hamsy" && res.hamsyRespawned)
      ) {
        return false;
      }
    }

    const hero = this.getRoleHero(role);
    return this.isHeroOnNode(hero, toNode, landOverlap);
  }

  private execHop(
    role: CharacterId,
    fromNode: NavTargetNode,
    toNode: NavTargetNode,
    action: string,
    detail?: string,
    nextNodeHint?: NavTargetNode,
  ): boolean {
    this.waitForMechanismReady(role, detail, toNode.requiresControlId);

    if (role === "hamsy" && this.state.hamsy.rolling && !fromNode.isTunnel) {
      this.tickWithIdle("hamsy", {});
    }

    const plan = this.solveHopPlan(
      fromNode,
      toNode,
      role,
      action,
      Boolean(detail),
    );
    if (!plan) return false;

    if (plan.kind === "heavy_drop_fall") {
      const center = fromNode.x + fromNode.w / 2;
      this.walkOnSurface("foxy", center, {
        tol: 8,
        maxFrames: 90,
        targetNode: fromNode,
      });
      for (let i = 0; i < 65; i += 1) {
        if (this.stageCleared) return true;
        const f = this.state.foxy;
        if (this.isHeroOnNode(f, toNode, 6)) return true;
        const cx = f.x + f.w / 2;
        const steer =
          !f.onGround && f.y + f.h > fromNode.topY + 18
            ? cx < toNode.x + 12
              ? { right: true }
              : cx > toNode.x + toNode.w - 12
                ? { left: true }
                : {}
            : {};
        const res = this.tickWithIdle("foxy", steer);
        if (res.foxyRespawned) return false;
      }
      return this.isHeroOnNode(this.state.foxy, toNode, 4);
    }

    const hero = this.getRoleHero(role);
    const bodyW = hero.w;
    const env = role === "foxy" ? this.foxyEnv : this.hamsyEnv;
    const groundAccel =
      role === "foxy"
        ? ENGINE_PHYSICS.foxyGroundAccel
        : ENGINE_PHYSICS.hamsyGroundAccel;
    const runwayMap =
      role === "foxy" ? this.foxyRunwayMap : this.hamsyRunwayMap;
    const bounds = (fromNode.id ? runwayMap.get(fromNode.id) : undefined) ?? {
      minX: fromNode.x,
      maxX: fromNode.x + fromNode.w,
    };

    const takeoffCenterX = plan.takeoffX + bodyW / 2;

    const waitHopRollingLogsClear = (): void => {
      if (
        this.isNodeFallingBlock(fromNode) ||
        fromNode.stoneKind === "timed_flip"
      ) {
        return;
      }
      const kinetics = this.getKineticsRuntime();
      if (!kinetics) return;
      const hasRollingLogDeck = (kinetics.rollingLogs ?? []).some(
        (sp) =>
          Math.abs(sp.deckY - fromNode.topY) < 42 ||
          Math.abs(sp.deckY - toNode.topY) < 42,
      );
      if (!hasRollingLogDeck) return;
      const targetAnchorX =
        plan.dir > 0
          ? toNode.x + Math.min(toNode.w * 0.5, 90)
          : toNode.x + toNode.w - Math.min(toNode.w * 0.5, 90);
      const spanMinX = Math.min(takeoffCenterX, targetAnchorX);
      const spanMaxX = Math.max(takeoffCenterX, targetAnchorX);
      for (let i = 0; i < 200; i += 1) {
        const logNear = (kinetics.activeLogs ?? []).some((log) => {
          if (
            Math.abs(log.deckY - fromNode.topY) >= 42 &&
            Math.abs(log.deckY - toNode.topY) >= 42
          ) {
            return false;
          }
          const logCx = log.x + log.diameter * 0.5;
          const lookahead = Math.abs(log.vx) * 1.25;
          if (log.vx < 0) {
            return logCx >= spanMinX - 30 && logCx <= spanMaxX + lookahead;
          }
          if (log.vx > 0) {
            return logCx >= spanMinX - lookahead && logCx <= spanMaxX + 30;
          }
          return false;
        });
        const spawnerNear = (kinetics.rollingLogs ?? []).some((sp) => {
          if (
            Math.abs(sp.deckY - fromNode.topY) >= 42 &&
            Math.abs(sp.deckY - toNode.topY) >= 42
          ) {
            return false;
          }
          const interval = Math.max(0.1, sp.intervalSec ?? 2.6);
          const timer = kinetics.spawnerTimers?.[sp.id] ?? 0;
          if (interval - timer > 0.95) return false;
          const diam = Math.max(8, sp.diameter ?? 36);
          const spawnCx = sp.spawnX + diam * 0.5;
          const projCx = spawnCx + sp.vx * 1.1;
          const segMin = Math.min(spawnCx, projCx);
          const segMax = Math.max(spawnCx, projCx);
          if (sp.vx < 0) {
            return segMax >= spanMinX - 30 && segMin <= spanMaxX + Math.abs(sp.vx) * 0.5;
          }
          if (sp.vx > 0) {
            return segMax >= spanMinX - Math.abs(sp.vx) * 0.5 && segMin <= spanMaxX + 30;
          }
          return false;
        });
        if (!logNear && !spawnerNear && this.getRoleHero(role).onGround) break;
        this.tickWithIdle(role, {});
      }
    };

    const isDynamicFrom =
      this.isNodeFallingBlock(fromNode) ||
      fromNode.stoneKind === "timed_flip";

    if (plan.speedFrac > 0.3 && !(plan.kind === "jump" && plan.delayedSteer)) {
      const desiredVx = plan.speedFrac * env.runSpeed;
      const neededRunway = computeRunwayRequiredPx(
        env.runSpeed,
        groundAccel,
        desiredVx,
      );
      const runStartX =
        plan.dir === 1
          ? Math.max(bounds.minX + bodyW / 2 + 2, takeoffCenterX - neededRunway - 8)
          : Math.min(bounds.maxX - bodyW / 2 - 2, takeoffCenterX + neededRunway + 8);

      const curCx = hero.x + hero.w / 2;
      const isFallingFrom = this.isNodeFallingBlock(fromNode);
      const hopGap = horizontalGapNodes(fromNode, toNode);
      const wideFallingGap = isFallingFrom && hopGap >= 60;
      const runwayRatio = wideFallingGap ? 0.85 : 0.6;
      const needsPositioning = isFallingFrom
        ? plan.speedFrac > 0.35 &&
          (plan.dir === 1
            ? curCx > takeoffCenterX - neededRunway * runwayRatio
            : curCx < takeoffCenterX + neededRunway * runwayRatio)
        : isDynamicFrom
          ? (plan.speedFrac > 0.35 &&
              (plan.dir === 1 ? curCx > runStartX + 4 : curCx < runStartX - 4)) ||
            Math.abs(curCx - runStartX) > 14
          : Math.abs(curCx - runStartX) > 10;
      let canReposition = true;
      let repositionMaxFrames = 180;
      if (isFallingFrom) {
        const rt = this.getKineticsRuntime()?.fallingStates.find(
          (b) => b.id === fromNode.id,
        );
        canReposition =
          !rt ||
          rt.phase === "idle" ||
          (rt.phase === "shaking" && rt.timer >= (wideFallingGap ? 0.42 : 0.48));
        repositionMaxFrames = wideFallingGap ? 14 : 10;
      } else if (fromNode.stoneKind === "timed_flip" && fromNode.id) {
        const spec = (this.getKineticsRuntime()?.trapPlatforms ?? []).find(
          (t) => t.id === fromNode.id,
        );
        canReposition = spec
          ? getTimedFlipRemainingSolidSec(spec, this.state.elapsedSec) >= 0.85
          : false;
        repositionMaxFrames = 24;
      }
      if (needsPositioning && canReposition) {
        this.walkOnSurface(role, runStartX, {
          tol: isDynamicFrom ? 6 : 8,
          maxFrames: repositionMaxFrames,
          targetNode: fromNode,
        });
      }

      // Wait for timed_flip / fallingBlock / swoop bird right before the takeoff sprint
      this.waitForDynamicAndBirdSafety(
        role,
        fromNode,
        toNode,
        nextNodeHint,
        plan.kind,
      );
      waitHopRollingLogsClear();

      const takeoffSlop = wideFallingGap ? 1 : 3;
      let prevSprintX = this.getRoleHero(role).x;
      let wallStuckFrames = 0;
      for (let i = 0; i < 180; i += 1) {
        if (this.stageCleared) return true;
        const cur = this.getRoleHero(role);
        const cx = cur.x + cur.w / 2;
        const reachedTakeoff =
          plan.dir === 1
            ? cur.x >= plan.takeoffX - takeoffSlop
            : cur.x <= plan.takeoffX + takeoffSlop;
        if (
          reachedTakeoff ||
          (!cur.onGround && Math.abs(cur.x - plan.takeoffX) <= 14)
        ) {
          break;
        }
        const dirInput = !cur.onGround
          ? {}
          : cx < takeoffCenterX
            ? { right: true }
            : { left: true };
        const res = this.tickWithIdle(role, dirInput, {
          suppressLogJumpFor: role,
        });
        if (
          (role === "foxy" && res.foxyRespawned) ||
          (role === "hamsy" && res.hamsyRespawned)
        ) {
          return false;
        }
        const nextSprintX = this.getRoleHero(role).x;
        if (
          (dirInput.left || dirInput.right) &&
          Math.abs(nextSprintX - prevSprintX) < 0.1
        ) {
          wallStuckFrames += 1;
          if (wallStuckFrames >= 5) break;
        } else {
          wallStuckFrames = 0;
        }
        prevSprintX = nextSprintX;
      }
    } else {
      this.walkOnSurface(role, takeoffCenterX, {
        tol: isDynamicFrom ? 6 : 4,
        maxFrames: this.isNodeFallingBlock(fromNode)
          ? 18
          : fromNode.stoneKind === "timed_flip"
            ? 28
            : 180,
        targetNode: fromNode,
      });
      if (!this.isNodeFallingBlock(fromNode)) {
        for (let i = 0; i < 10; i += 1) {
          if (Math.abs(this.getRoleHero(role).vx) < 18) break;
          this.tickWithIdle(role, {});
        }
      }
      this.waitForDynamicAndBirdSafety(
        role,
        fromNode,
        toNode,
        nextNodeHint,
        plan.kind,
      );
      waitHopRollingLogsClear();
    }

    if (plan.kind === "drop") {
      const dropWalkMaxFrames = plan.flushBridge ? 75 : 36;
      for (let i = 0; i < dropWalkMaxFrames; i += 1) {
        if (this.stageCleared) return true;
        const cur = this.getRoleHero(role);
        if (this.isHeroOnNode(cur, toNode, 4)) return true;
        if (
          !cur.onGround ||
          (plan.flushBridge && Math.abs(cur.y + cur.h - fromNode.topY) > 6)
        ) {
          break;
        }
        const res = this.tickWithIdle(
          role,
          plan.dir > 0 ? { right: true } : { left: true },
        );
        if (
          (role === "foxy" && res.foxyRespawned) ||
          (role === "hamsy" && res.hamsyRespawned)
        ) {
          return false;
        }
      }
      return this.steerAirborneToNode(role, toNode, plan.dir);
    }

    if (role === "hamsy") {
      const kinetics = this.getKineticsRuntime();
      if (kinetics) {
        for (let i = 0; i < 70; i += 1) {
          const h = this.state.hamsy;
          const threat = this.findThreateningLog(h, kinetics);
          if (!threat) break;
          const hBottom = h.y + h.h;
          const hCx = h.x + h.w / 2;
          const inShelter = threat.shelters.some(
            (sh) =>
              hBottom >= (sh.floorY ?? threat.deckY + 20) - 4 &&
              hCx >= sh.x + 4 &&
              hCx <= sh.x + sh.w - 4,
          );
          if (!inShelter || threat.dxAlongApproach > 85) break;
          this.tickWithIdle("hamsy", { ability1: true });
        }
      }
    }

    const firstHoriz = plan.delayedSteer
      ? {}
      : plan.dir > 0
        ? { right: true }
        : { left: true };
    this.tickWithIdle(role, { ...firstHoriz, jump: true });

    return this.steerAirborneToNode(role, toNode, plan.dir, {
      holdJumpFrames:
        plan.releaseJumpFrame !== undefined
          ? Math.max(0, plan.releaseJumpFrame - 1)
          : undefined,
      delayedSteer: plan.delayedSteer,
      targetSteerVx:
        !plan.delayedSteer && Math.abs(plan.steerVx) < env.runSpeed * 0.95
          ? plan.steerVx
          : undefined,
    });
  }

  private execDynamicChain(
    role: CharacterId,
    fromSurf: NavSurface,
    toSurf: NavSurface,
    chain: DynamicNavNode[],
    action: string,
    detail?: string,
    depth = 0,
  ): boolean {
    const nodes: NavTargetNode[] = [
      { ...fromSurf, isTunnel: this.tunnelSurfaceIds.has(fromSurf.id) },
      ...chain.map((st) => ({
        id: st.id,
        x: st.x,
        w: st.w,
        topY: st.topY,
        stoneKind: st.stoneKind,
      })),
      { ...toSurf, isTunnel: this.tunnelSurfaceIds.has(toSurf.id) },
    ];

    const findCurrentNodeIdx = (): number => {
      const hero = this.getRoleHero(role);
      for (let j = nodes.length - 1; j >= 0; j -= 1) {
        if (this.isHeroOnNode(hero, nodes[j], 1)) {
          return j;
        }
      }
      return -1;
    };

    const startIdx = findCurrentNodeIdx();
    if (startIdx === nodes.length - 1) return true;

    let idx = Math.max(0, startIdx);
    let chainRetries = 0;

    while (idx + 1 < nodes.length) {
      if (this.stageCleared) return true;
      const curNode = nodes[idx];
      const nextNode = nodes[idx + 1];
      const hintNode = idx + 2 < nodes.length ? nodes[idx + 2] : undefined;

      const gap = horizontalGapNodes(curNode, nextNode);
      const dy = Math.abs(curNode.topY - nextNode.topY);
      let curTrapHasFlushWindow = true;
      if (curNode.stoneKind === "timed_flip" && curNode.id) {
        const spec = (this.getKineticsRuntime()?.trapPlatforms ?? []).find(
          (t) => t.id === curNode.id,
        );
        if (
          spec &&
          getTimedFlipRemainingSolidSec(spec, this.state.elapsedSec) < 0.45
        ) {
          curTrapHasFlushWindow = false;
        }
      }
      const canFlushWalk =
        gap <= 14 &&
        dy <= 14 &&
        curTrapHasFlushWindow &&
        !(
          curNode.stoneKind === "heavy_drop" &&
          role === "foxy" &&
          nextNode.topY > curNode.topY + 16
        );

      let stepOk = false;
      if (canFlushWalk) {
        this.waitForDynamicAndBirdSafety(
          role,
          curNode,
          nextNode,
          hintNode,
          "walk",
        );
        const bodyW = role === "foxy" ? FOXY_W : HAMSY_W;
        const tx = this.getSafeTargetX(
          nextNode,
          nextNode.x + nextNode.w / 2,
          bodyW,
        );
        const isRoll =
          role === "hamsy" &&
          (Boolean(curNode.isTunnel) || Boolean(nextNode.isTunnel));
        const ok = this.walkOnSurface(role, tx, {
          roll: isRoll,
          tol: 6,
          maxFrames: 240,
          allowSmallStepJump: true,
          targetNode: nextNode,
        });
        stepOk =
          ok ||
          this.execHop(
            role,
            curNode,
            nextNode,
            action,
            idx === 0 ? detail : undefined,
            hintNode,
          );
      } else {
        stepOk = this.execHop(
          role,
          curNode,
          nextNode,
          action,
          idx === 0 ? detail : undefined,
          hintNode,
        );
      }

      if (!stepOk) {
        for (let w = 0; w < 35; w += 1) {
          if (this.stageCleared) return true;
          if (this.getRoleHero(role).onGround) break;
          this.tickWithIdle(role, {});
        }
        const maxChainRetries = depth === 0 ? 3 : 1;
        const landedIdx = findCurrentNodeIdx();
        if (landedIdx === nodes.length - 1) return true;
        if (landedIdx >= 0 && chainRetries < maxChainRetries) {
          idx = landedIdx;
          chainRetries += 1;
          continue;
        }
        if (depth === 0) {
          const liveSurf = this.findLiveSurface(role);
          if (liveSurf) {
            if (liveSurf.id === toSurf.id) return true;
            if (liveSurf.id !== fromSurf.id) {
              if (
                this.solveHopPlan(
                  liveSurf,
                  toSurf,
                  role,
                  action,
                  Boolean(detail),
                )
              ) {
                if (this.execHop(role, liveSurf, toSurf, action, detail)) {
                  return true;
                }
              }
              const subChain = findDynamicStoneChain(
                this.level,
                liveSurf,
                toSurf,
                role,
                this.surfaces,
              );
              if (subChain && subChain.length > 0) {
                if (
                  this.execDynamicChain(
                    role,
                    liveSurf,
                    toSurf,
                    subChain,
                    action,
                    detail,
                    depth + 1,
                  )
                ) {
                  return true;
                }
              }
              if (
                !this.inMechanismRecover &&
                this.recoverHeroToSurface(role, liveSurf, fromSurf)
              ) {
                return this.execDynamicChain(
                  role,
                  fromSurf,
                  toSurf,
                  chain,
                  action,
                  detail,
                  depth + 1,
                );
              }
            }
          }
        }
        const fromLabel = curNode.id ?? `n${idx}`;
        const toLabel = nextNode.id ?? `n${idx + 1}`;
        const prev = this.lastFailReason ? `:${this.lastFailReason}` : "";
        this.lastFailReason = `chain(${fromLabel}->${toLabel}${prev})`;
        return false;
      }

      idx += 1;
    }

    return true;
  }

  private execWalkOrRoll(
    role: CharacterId,
    fromSurf: NavSurface,
    toSurf: NavSurface,
    isRoll: boolean,
    detail?: string,
  ): boolean {
    const gap = horizontalGapNodes(fromSurf, toSurf);
    if (gap > 6 && !hasGateBetweenNodes(this.level, fromSurf, toSurf)) {
      const chain = findDynamicStoneChain(
        this.level,
        fromSurf,
        toSurf,
        role,
        this.surfaces,
      );
      if (chain && chain.length > 0) {
        return this.execDynamicChain(role, fromSurf, toSurf, chain, "walk", detail);
      }
    }

    this.waitForMechanismReady(role, detail, toSurf.requiresControlId);

    const bodyW = role === "foxy" ? FOXY_W : HAMSY_W;
    const hero = this.getRoleHero(role);
    const preferredX =
      hero.x + hero.w / 2 < toSurf.x
        ? toSurf.x + Math.min(toSurf.w * 0.5, bodyW + 18)
        : hero.x + hero.w / 2 > toSurf.x + toSurf.w
          ? toSurf.x + toSurf.w - Math.min(toSurf.w * 0.5, bodyW + 18)
          : toSurf.x + toSurf.w / 2;
    const targetX = this.getSafeTargetX(toSurf, preferredX, bodyW);

    let ok = this.walkOnSurface(role, targetX, {
      roll: isRoll,
      tol: 8,
      maxFrames: 360,
      allowSmallStepJump: true,
      targetNode: { ...toSurf, isTunnel: this.tunnelSurfaceIds.has(toSurf.id) },
    });

    if (!ok && (detail || toSurf.requiresControlId)) {
      this.waitForMechanismReady(role, detail, toSurf.requiresControlId);
      ok = this.walkOnSurface(role, targetX, {
        roll: isRoll,
        tol: 8,
        maxFrames: 240,
        allowSmallStepJump: true,
        targetNode: { ...toSurf, isTunnel: this.tunnelSurfaceIds.has(toSurf.id) },
      });
    }

    if (ok && role === "hamsy" && !this.tunnelSurfaceIds.has(toSurf.id)) {
      for (let i = 0; i < 8; i += 1) {
        if (!this.state.hamsy.rolling) break;
        this.tickWithIdle("hamsy", {});
      }
    }
    return ok;
  }

  private execJumpOrFall(
    role: CharacterId,
    fromSurf: NavSurface,
    toSurf: NavSurface,
    action: string,
    detail?: string,
  ): boolean {
    if (role === "hamsy" && this.state.hamsy.onFoxyHead) {
      const stepIn =
        toSurf.x + toSurf.w * 0.5 >= this.state.hamsy.x + this.state.hamsy.w * 0.5
          ? { right: true }
          : { left: true };
      for (let k = 0; k < 20 && this.state.hamsy.onFoxyHead; k += 1) {
        this.tickWithIdle("hamsy", stepIn);
      }
      if (this.isHeroOnNode(this.state.hamsy, toSurf)) return true;
    }

    // If dropping down near an active lift Steam Piston, pause briefly until it rests
    // so the jet doesn't bounce the hero back up mid-drop.
    if (toSurf.topY > fromSurf.topY + 24) {
      const rt = this.getPolarityRuntime();
      if (rt?.steamPistons?.length) {
        const dropEdgeX =
          toSurf.x + toSurf.w * 0.5 >= fromSurf.x + fromSurf.w * 0.5
            ? fromSurf.x + fromSurf.w
            : fromSurf.x;
        const nearPiston = rt.steamPistons.find(
          (p) =>
            p.mode !== "hazard" &&
            p.y > fromSurf.topY &&
            Math.abs(p.x + p.w * 0.5 - dropEdgeX) <= 95,
        );
        if (nearPiston) {
          for (let w = 0; w < 110; w += 1) {
            const curRt = this.getPolarityRuntime();
            const ps = curRt?.pistonStates.find((s) => s.id === nearPiston.id);
            if (ps && ps.phase === "rest" && ps.timer >= 0.35) break;
            this.tickWithIdle(role, {});
          }
        }
      }
    }

    const fromNode: NavTargetNode = {
      ...fromSurf,
      isTunnel: this.tunnelSurfaceIds.has(fromSurf.id),
    };
    const toNode: NavTargetNode = {
      ...toSurf,
      isTunnel: this.tunnelSurfaceIds.has(toSurf.id),
    };

    const chain = findDynamicStoneChain(
      this.level,
      fromSurf,
      toSurf,
      role,
      this.surfaces,
    );
    if (horizontalGapNodes(fromSurf, toSurf) > 90 && chain && chain.length > 0) {
      return this.execDynamicChain(role, fromSurf, toSurf, chain, action, detail);
    }

    const directPlan = this.solveHopPlan(
      fromNode,
      toNode,
      role,
      action,
      Boolean(detail),
    );
    if (directPlan) {
      return this.execHop(role, fromNode, toNode, action, detail);
    }

    if (chain && chain.length > 0) {
      return this.execDynamicChain(role, fromSurf, toSurf, chain, action, detail);
    }

    return false;
  }

  private execShadowDash(
    fromSurf: NavSurface,
    toSurf: NavSurface,
    detail?: string,
  ): boolean {
    this.waitForMechanismReady("foxy", detail, toSurf.requiresControlId);

    const dir: 1 | -1 = toSurf.x >= fromSurf.x + fromSurf.w ? 1 : -1;
    const minTakeoffX = fromSurf.x;
    const maxTakeoffX = Math.max(fromSurf.x, fromSurf.x + fromSurf.w - FOXY_W);
    const bounds = this.foxyRunwayMap.get(fromSurf.id) ?? {
      minX: fromSurf.x,
      maxX: fromSurf.x + fromSurf.w,
    };

    const candidates =
      dir === 1
        ? [maxTakeoffX, clampVal(maxTakeoffX - 14, minTakeoffX, maxTakeoffX)]
        : [minTakeoffX, clampVal(minTakeoffX + 14, minTakeoffX, maxTakeoffX)];

    let chosenStartX = dir === 1 ? maxTakeoffX : minTakeoffX;
    for (const sx of candidates) {
      const runwayPx =
        dir === 1
          ? Math.max(0, sx - bounds.minX)
          : Math.max(0, bounds.maxX - (sx + FOXY_W));
      const maxVx = computeMaxTakeoffVx(
        this.foxyEnv.runSpeed,
        ENGINE_PHYSICS.foxyGroundAccel,
        runwayPx,
      );
      const res = simulateBodyTrajectory(this.level, {
        startX: sx,
        startY: fromSurf.topY - FOXY_H,
        w: FOXY_W,
        h: FOXY_H,
        vx: dir * Math.min(this.foxyEnv.runSpeed, maxVx),
        vy: this.foxyEnv.jumpVy,
        target: toSurf,
        who: "foxy",
        airDashDir: dir,
        treatGatesAsSolids: !detail,
        maxFrames: 160,
        minLandingOverlap: 8,
      });
      if (res.reached) {
        chosenStartX = sx;
        break;
      }
    }

    for (let i = 0; i < 45; i += 1) {
      if (this.state.foxy.dashCooldown <= 0) break;
      this.tickWithIdle("foxy", {});
    }

    // Ensure Foxy is grounded on fromSurf (climbing out of 26px shelters if needed) and clear of imminent rolling logs
    if (!this.isHeroOnNode(this.state.foxy, fromSurf, 4)) {
      const targetOnSurf = clampVal(
        this.state.foxy.x + FOXY_W / 2,
        fromSurf.x + FOXY_W / 2,
        fromSurf.x + fromSurf.w - FOXY_W / 2,
      );
      this.walkOnSurface("foxy", targetOnSurf, {
        tol: 10,
        maxFrames: 160,
        allowSmallStepJump: true,
        targetNode: fromSurf,
      });
    }
    const kinetics = this.getKineticsRuntime();
    if (kinetics) {
      for (let i = 0; i < 65; i += 1) {
        if (!this.findThreateningLog(this.state.foxy, kinetics)) break;
        this.tickWithIdle("foxy", {});
      }
    }

    const runwayStart =
      dir === 1
        ? Math.max(bounds.minX + FOXY_W / 2 + 2, chosenStartX + FOXY_W / 2 - 48)
        : Math.min(bounds.maxX - FOXY_W / 2 - 2, chosenStartX + FOXY_W / 2 + 48);
    const curCx = this.state.foxy.x + FOXY_W / 2;
    if (
      (dir === 1 && curCx > runwayStart + 10) ||
      (dir === -1 && curCx < runwayStart - 10)
    ) {
      this.walkOnSurface("foxy", runwayStart, {
        tol: 8,
        maxFrames: 160,
        allowSmallStepJump: true,
        targetNode: fromSurf,
      });
    }

    const takeoffCx = chosenStartX + FOXY_W / 2;
    for (let i = 0; i < 180; i += 1) {
      const f = this.state.foxy;
      const atStart = dir === 1 ? f.x >= chosenStartX - 3 : f.x <= chosenStartX + 3;
      const nearEdge =
        dir === 1
          ? f.x + FOXY_W >= fromSurf.x + fromSurf.w - 8
          : f.x <= fromSurf.x + 8;
      if ((f.onGround || f.coyoteTimer > 0) && (atStart || nearEdge)) {
        break;
      }
      const res = this.tickWithIdle(
        "foxy",
        f.x + f.w / 2 < takeoffCx ? { right: true } : { left: true },
      );
      if (res.foxyRespawned) return false;
    }

    const dirInput = dir > 0 ? { right: true } : { left: true };
    // Jump toward chasm until apex (vy + g*dt >= 0), matching kinematics.ts Shadow Dash apex timing!
    for (let i = 0; i < 32; i += 1) {
      const res = this.tickWithIdle("foxy", { ...dirInput, jump: true });
      if (res.foxyRespawned) return false;
      if (
        !this.state.foxy.onGround &&
        this.state.foxy.vy + ENGINE_PHYSICS.gravity * FIXED_DT >= 0
      ) {
        break;
      }
    }
    for (let i = 0; i < 2; i += 1) {
      const res = this.tickWithIdle("foxy", { ...dirInput, ability1: true });
      if (res.foxyRespawned) return false;
    }

    return this.steerAirborneToNode("foxy", toSurf, dir);
  }

  private execFoxToss(fromSurf: NavSurface, toSurf: NavSurface): boolean {
    const minFoxyX = fromSurf.x;
    const maxFoxyX = Math.max(fromSurf.x, fromSurf.x + fromSurf.w - FOXY_W);
    const launchY = fromSurf.topY - FOXY_H - HAMSY_H - 2;
    const staticSolids = getLevelStaticSolids(this.level, "foxy");

    const canStandAndTossAt = (fx: number, dir: 1 | -1, scale: number): boolean => {
      if (fx < minFoxyX || fx > maxFoxyX) return false;
      const fRect: Rect = {
        x: fx,
        y: fromSurf.topY - FOXY_H,
        w: FOXY_W,
        h: FOXY_H,
      };
      if (staticSolids.some((s) => rectsOverlapLocal(fRect, s))) return false;
      const startX = fx + (FOXY_W - HAMSY_W) / 2;
      return simulateBodyTrajectory(this.level, {
        startX,
        startY: launchY,
        w: HAMSY_W,
        h: HAMSY_H,
        vx: dir * ENGINE_PHYSICS.foxTossVx,
        vy: ENGINE_PHYSICS.foxTossVy,
        target: toSurf,
        who: "hamsy",
        steerVx: dir * ENGINE_PHYSICS.hamsyRunSpeed * scale,
        airControl: ENGINE_PHYSICS.hamsyAirControl,
        maxFrames: 150,
        minLandingOverlap: 8,
      }).reached;
    };

    let chosen: { foxyX: number; dir: 1 | -1 } | null = null;
    let fallbackChosen: { foxyX: number; dir: 1 | -1 } | null = null;
    for (const off of [78, 52, 28, 105, 8]) {
      const candidates: Array<{ foxyX: number; dir: 1 | -1 }> = [
        { foxyX: clampVal(toSurf.x - off, minFoxyX, maxFoxyX), dir: 1 },
        {
          foxyX: clampVal(toSurf.x + toSurf.w + off - FOXY_W, minFoxyX, maxFoxyX),
          dir: -1,
        },
      ];
      for (const cand of candidates) {
        for (const scale of [1.0, 0.7, 0.4]) {
          if (canStandAndTossAt(cand.foxyX, cand.dir, scale)) {
            if (!fallbackChosen) fallbackChosen = cand;
            if (canStandAndTossAt(cand.foxyX + cand.dir * 4, cand.dir, scale)) {
              chosen = cand;
              break;
            }
          }
        }
        if (chosen) break;
      }
      if (chosen) break;
    }
    chosen ??= fallbackChosen;

    if (!chosen) {
      this.lastFailReason = "execFoxToss:no_chosen";
      return false;
    }

    const ensureHeroOnFromSurf = (who: CharacterId): boolean => {
      if (this.isHeroOnNode(this.getRoleHero(who), fromSurf, 4)) return true;
      const liveSurf = this.waitForGroundSurface(who, 12);
      if (!liveSurf) {
        this.lastFailReason = `execFoxToss:${who}_airborne`;
        return false;
      }
      if (liveSurf.id === fromSurf.id) return true;
      if (!this.recoverHeroToSurface(who, liveSurf, fromSurf)) {
        this.lastFailReason = `execFoxToss:${who}_recover(${liveSurf.id}->${fromSurf.id})_fail(${this.lastFailReason})`;
        return false;
      }
      return true;
    };

    if (!ensureHeroOnFromSurf("foxy") || !ensureHeroOnFromSurf("hamsy")) {
      return false;
    }

    const launchCenterX = chosen.foxyX + FOXY_W / 2;
    const kinetics = this.getKineticsRuntime();
    const waitLogsClear = (maxDx: number, maxFrames: number): void => {
      if (!kinetics) return;
      for (let i = 0; i < maxFrames; i += 1) {
        const fCx = this.state.foxy.x + FOXY_W / 2;
        const hCx = this.state.hamsy.x + HAMSY_W / 2;
        const minHeroX = Math.min(fCx, hCx, launchCenterX);
        const maxHeroX = Math.max(fCx, hCx, launchCenterX);
        const logNear = (kinetics.activeLogs ?? []).some((log) => {
          if (Math.abs(log.deckY - fromSurf.topY) >= 42) return false;
          const logCx = log.x + log.diameter * 0.5;
          if (log.vx < 0) {
            return logCx >= minHeroX - 16 && logCx <= launchCenterX + maxDx;
          }
          if (log.vx > 0) {
            return logCx >= launchCenterX - maxDx && logCx <= maxHeroX + 16;
          }
          return false;
        });
        if (!logNear) break;
        this.tickRaw({}, {});
      }
    };

    waitLogsClear(175, 220);
    if (
      !this.isHeroOnNode(this.state.foxy, fromSurf, 4) ||
      !this.isHeroOnNode(this.state.hamsy, fromSurf, 4)
    ) {
      const fSurf = this.findLiveSurface("foxy")?.id ?? "air";
      const hSurf = this.findLiveSurface("hamsy")?.id ?? "air";
      this.lastFailReason = `execFoxToss:postWait1(f=${fSurf},h=${hSurf})`;
      return false;
    }

    if (
      !this.walkOnSurface("foxy", launchCenterX, {
        tol: 3,
        maxFrames: 240,
        allowSmallStepJump: true,
        targetNode: fromSurf,
      })
    ) {
      const f = this.state.foxy;
      this.lastFailReason = `execFoxToss:foxyWalk(x=${Math.round(f.x)},y=${Math.round(f.y)})`;
      return false;
    }

    waitLogsClear(165, 180);
    if (!this.isHeroOnNode(this.state.foxy, fromSurf, 4)) {
      const fSurf = this.findLiveSurface("foxy")?.id ?? "air";
      this.lastFailReason = `execFoxToss:postWait2Foxy(f=${fSurf})`;
      return false;
    }
    if (!ensureHeroOnFromSurf("hamsy")) {
      return false;
    }

    const minHamsyCenterX = Math.max(
      fromSurf.x + HAMSY_W / 2 + 4,
      launchCenterX - 22,
    );
    const maxHamsyCenterX = Math.min(
      Math.max(
        fromSurf.x + HAMSY_W / 2 + 4,
        fromSurf.x + fromSurf.w - HAMSY_W / 2 - 4,
      ),
      launchCenterX + 22,
    );
    const hamsyLaunchCenterX = clampVal(
      launchCenterX + chosen.dir * 6,
      minHamsyCenterX,
      Math.max(minHamsyCenterX, maxHamsyCenterX),
    );
    if (
      !this.walkOnSurface("hamsy", hamsyLaunchCenterX, {
        tol: 3,
        maxFrames: 240,
        allowSmallStepJump: true,
        targetNode: fromSurf,
      })
    ) {
      const h = this.state.hamsy;
      this.lastFailReason = `execFoxToss:hamsyWalk(x=${Math.round(h.x)},y=${Math.round(h.y)})`;
      return false;
    }

    // Wait for both heroes to settle cleanly, grounded & within Toss distance (< 56px)
    for (let i = 0; i < 40; i += 1) {
      const f = this.state.foxy;
      const h = this.state.hamsy;
      const dist = Math.hypot(
        f.x + f.w / 2 - (h.x + h.w / 2),
        f.y + f.h / 2 - (h.y + h.h / 2),
      );
      if (
        f.onGround &&
        h.onGround &&
        f.tossCooldown <= 0 &&
        dist < 56 &&
        Math.abs(f.vx) < 20 &&
        Math.abs(h.vx) < 20
      ) {
        break;
      }
      const hMove =
        dist >= 56
          ? h.x + h.w / 2 < f.x + f.w / 2
            ? { right: true }
            : { left: true }
          : {};
      this.tickRaw({}, hMove);
    }

    if (this.state.foxy.facing !== chosen.dir) {
      this.tickRaw(chosen.dir > 0 ? { right: true } : { left: true }, {});
    }
    this.tickRaw({ ability2: true }, {});

    const airOk = this.steerAirborneToNode("hamsy", toSurf, chosen.dir, {
      holdJumpFrames: 0,
      maxFrames: 120,
    });
    if (!airOk) {
      const f = this.state.foxy;
      const h = this.state.hamsy;
      const dist = Math.round(
        Math.hypot(
          f.x + f.w / 2 - (h.x + h.w / 2),
          f.y + f.h / 2 - (h.y + h.h / 2),
        ),
      );
      this.lastFailReason = `execFoxToss:tossAir(hx=${Math.round(h.x)},hy=${Math.round(h.y)},dist=${dist})`;
    }
    return airOk;
  }

  private execBirdRope(
    fromSurf: NavSurface,
    toSurf: NavSurface,
    detail?: string,
  ): boolean {
    const gapMidX =
      fromSurf.x + fromSurf.w <= toSurf.x
        ? (fromSurf.x + fromSurf.w + toSurf.x) * 0.5
        : toSurf.x + toSurf.w <= fromSurf.x
          ? (toSurf.x + toSurf.w + fromSurf.x) * 0.5
          : (fromSurf.x + fromSurf.w / 2 + toSurf.x + toSurf.w / 2) * 0.5;
    let rope = detail
      ? this.state.birdRopes.find((r) => r.id === detail)
      : undefined;
    if (!rope) {
      let bestDist = Number.POSITIVE_INFINITY;
      for (const r of this.state.birdRopes) {
        const d = Math.abs(r.x - gapMidX);
        if (d < bestDist) {
          bestDist = d;
          rope = r;
        }
      }
    }
    if (!rope) return false;

    this.waitForMechanismReady("foxy", detail, rope.id);
    for (let i = 0; i < 30; i += 1) {
      if (this.state.foxy.swingCooldown <= 0 && rope.unlocked) break;
      this.tickWithIdle("foxy", {});
    }
    if (!rope.unlocked) return false;

    const dir: 1 | -1 =
      toSurf.x + toSurf.w / 2 >= fromSurf.x + fromSurf.w / 2 ? 1 : -1;
    const grabDir: 1 | -1 =
      rope.x < fromSurf.x ? -1 : rope.x > fromSurf.x + fromSurf.w ? 1 : dir;
    const ropeOverPlatform =
      rope.x >= fromSurf.x + 16 && rope.x <= fromSurf.x + fromSurf.w - 16;
    const approachTargetX = ropeOverPlatform
      ? clampVal(
          rope.x - grabDir * 36,
          fromSurf.x + FOXY_W / 2,
          fromSurf.x + fromSurf.w - FOXY_W / 2,
        )
      : clampVal(
          grabDir === 1
            ? fromSurf.x + fromSurf.w - FOXY_W / 2 - 48
            : fromSurf.x + FOXY_W / 2 + 48,
          fromSurf.x + FOXY_W / 2,
          fromSurf.x + fromSurf.w - FOXY_W / 2,
        );

    const edgeProbe: Rect = {
      x: grabDir === 1 ? fromSurf.x + fromSurf.w - FOXY_W : fromSurf.x,
      y: fromSurf.topY - 140,
      w: FOXY_W,
      h: 86,
    };
    const hasEdgeCeiling = getLevelStaticSolids(this.level, "foxy").some((s) =>
      rectsOverlapLocal(edgeProbe, s),
    );

    this.walkOnSurface("foxy", approachTargetX, {
      tol: 10,
      maxFrames: 260,
      targetNode: fromSurf,
    });

    let tied = false;
    const dirIn = dir > 0 ? { right: true } : { left: true };
    const dirInGrab = grabDir > 0 ? { right: true } : { left: true };
    for (let i = 0; i < 150; i += 1) {
      if (this.stageCleared) return true;
      const reachable = findReachableBirdAnchor(
        this.state.foxy,
        this.state.birdRopes,
      );
      if (reachable?.id === rope.id) {
        this.tickWithIdle("foxy", { ...dirInGrab, ability2: true });
        if (this.state.foxy.swingRopeId === rope.id) {
          tied = true;
          break;
        }
      }
      const f = this.state.foxy;
      const nearEdgeOrRope = ropeOverPlatform
        ? Math.abs(f.x + f.w / 2 - rope.x) <= rope.ropeLength - 8
        : hasEdgeCeiling
          ? grabDir === 1
            ? f.x >= fromSurf.x + fromSurf.w - 10
            : f.x + f.w <= fromSurf.x + 10
          : grabDir === 1
            ? f.x + f.w >= fromSurf.x + fromSurf.w - 22
            : f.x <= fromSurf.x + 22;
      const needJump =
        nearEdgeOrRope &&
        (f.onGround || f.coyoteTimer > 0 || f.vy < -120);
      if (
        needJump &&
        f.onGround &&
        !this.isBirdRopeHazardClear(fromSurf, rope.x)
      ) {
        const res = this.tickWithIdle("foxy", {});
        if (res.foxyRespawned) return false;
        continue;
      }
      const moveTowardRope =
        f.x + f.w / 2 < rope.x - 10
          ? { right: true }
          : f.x + f.w / 2 > rope.x + 10
            ? { left: true }
            : dirInGrab;
      const res = this.tickWithIdle("foxy", { ...moveTowardRope, jump: needJump });
      if (res.foxyRespawned) return false;
    }

    if (!tied) return false;

    let swingsDone = 0;
    let prevSign = 0;
    for (let i = 0; i < 320; i += 1) {
      if (this.stageCleared) return true;
      const r = this.state.birdRopes.find((x) => x.id === rope.id)!;
      if (this.state.foxy.swingRopeId !== rope.id) break;

      const sign = r.angularVel >= 0 ? 1 : -1;
      if (prevSign !== 0 && sign !== prevSign) swingsDone += 1;
      prevSign = sign;

      if (dir * r.angle > 0.2 && dir * r.angularVel > 0.7) {
        const radius = this.state.foxy.swingRadius;
        const tip = getRopeTip(r, radius);
        const vTan = r.angularVel * radius;
        const relVx = vTan * Math.cos(r.angle);
        const relVy =
          -vTan * Math.sin(r.angle) - BIRD_ROPE_CONFIG.releaseJumpLift;

        let canLand = false;
        for (const steerScale of [1, 0]) {
          const sim = simulateBodyTrajectory(this.level, {
            startX: tip.x - FOXY_W / 2,
            startY: tip.y - 16,
            w: FOXY_W,
            h: FOXY_H,
            vx: relVx,
            vy: relVy,
            target: toSurf,
            who: "foxy",
            steerVx: dir * this.foxyEnv.runSpeed * steerScale,
            airControl: ENGINE_PHYSICS.foxyAirControl,
            maxFrames: 170,
            minLandingOverlap: 8,
          });
          if (sim.reached) {
            canLand = true;
            break;
          }
        }
        if (
          canLand ||
          (swingsDone >= 4 && dir * r.angle > 0.52 && dir * r.angularVel > 1.6)
        ) {
          this.tickWithIdle("foxy", { ...dirIn, jump: true });
          break;
        }
      }

      const pumpDir = Math.abs(r.angularVel) < 0.08 ? dir : sign;
      this.tickWithIdle(
        "foxy",
        pumpDir > 0 ? { right: true } : { left: true },
      );
    }

    return this.steerAirborneToNode("foxy", toSurf, dir, { maxFrames: 140 });
  }

  private execAcornJetpack(
    fromSurf: NavSurface,
    toSurf: NavSurface,
    detail?: string,
  ): boolean {
    this.waitForMechanismReady("hamsy", detail, toSurf.requiresControlId);

    if (this.state.hamsy.jetpackFuel <= 0.2) {
      if (fromSurf.fuelNutIds.length > 0) {
        this.execCollectFuelNut(fromSurf.fuelNutIds[0], fromSurf);
      }
      if (this.state.hamsy.jetpackFuel <= 0.2) return false;
    }

    const minLaunchX = fromSurf.x;
    const maxLaunchX = Math.max(fromSurf.x, fromSurf.x + fromSurf.w - HAMSY_W);
    const candidates: Array<{ x: number; dir: 1 | -1 }> = [];
    const addCand = (rawX: number, dir: 1 | -1): void => {
      const lx = clampVal(rawX, minLaunchX, maxLaunchX);
      if (!candidates.some((c) => Math.abs(c.x - lx) < 4 && c.dir === dir)) {
        candidates.push({ x: lx, dir });
      }
    };

    addCand(toSurf.x - HAMSY_W - 36, 1);
    addCand(toSurf.x - HAMSY_W - 14, 1);
    addCand(minLaunchX + (maxLaunchX - minLaunchX) * 0.5, 1);
    addCand(maxLaunchX, 1);
    addCand(toSurf.x + toSurf.w + 36, -1);
    addCand(toSurf.x + toSurf.w + 14, -1);
    addCand(minLaunchX, -1);

    const kinetics = this.getKineticsRuntime();
    const validCandidates: Array<{
      x: number;
      dir: 1 | -1;
      birdMargin: number;
    }> = [];

    for (const cand of candidates) {
      const res = simulateBodyTrajectory(this.level, {
        startX: cand.x,
        startY: fromSurf.topY - HAMSY_H,
        w: HAMSY_W,
        h: HAMSY_H,
        vx: 0,
        vy: 0,
        target: toSurf,
        who: "hamsy",
        jetpackSteerDir: cand.dir,
        maxFrames: 160,
        minLandingOverlap: 8,
      });
      if (!res.reached) continue;

      let birdMargin = 999;
      if (kinetics) {
        const cx = cand.x + HAMSY_W / 2;
        for (const b of kinetics.verticalBirds ?? []) {
          if (b.kind !== "hazard") continue;
          const rt = kinetics.birdStates.find((bs) => bs.id === b.id);
          if ((rt?.distractedTimer ?? 0) > 0.3) continue;
          birdMargin = Math.min(birdMargin, Math.abs(cx - b.x));
        }
      }
      validCandidates.push({ ...cand, birdMargin });
    }

    if (validCandidates.length === 0) return false;
    validCandidates.sort((a, b) => b.birdMargin - a.birdMargin);
    const chosen = validCandidates[0];

    this.walkOnSurface("hamsy", chosen.x + HAMSY_W / 2, {
      roll: false,
      tol: 6,
      maxFrames: 240,
      targetNode: fromSurf,
    });
    for (let i = 0; i < 8; i += 1) {
      if (!this.state.hamsy.rolling) break;
      this.tickWithIdle("hamsy", {});
    }

    for (let i = 0; i < 150; i += 1) {
      if (this.stageCleared) return true;
      const h = this.state.hamsy;
      if (this.isHeroOnNode(h, toSurf, 4)) return true;

      const bottom = h.y + h.h;
      const cx = h.x + h.w / 2;
      const overTargetX = cx >= toSurf.x + 6 && cx <= toSurf.x + toSurf.w - 6;
      const needThrust =
        bottom > toSurf.topY - 8 &&
        h.jetpackFuel > 0.02 &&
        !(overTargetX && bottom <= toSurf.topY);
      const canSteer = bottom <= toSurf.topY + 22 || !needThrust;
      let horiz: Partial<PlayerInput> = {};
      if (canSteer) {
        if (cx < toSurf.x + 10) horiz = { right: true };
        else if (cx > toSurf.x + toSurf.w - 10) horiz = { left: true };
      }

      const res = this.tickWithIdle("hamsy", { ...horiz, ability2: needThrust });
      if (res.hamsyRespawned) return false;
    }

    return this.isHeroOnNode(this.state.hamsy, toSurf, 4);
  }

  private execActivateValve(valveId: string, surf: NavSurface): boolean {
    const valve = this.state.valves.find((v) => v.id === valveId);
    if (!valve) return false;
    if (!valve.activated) {
      const targetX = clampVal(
        valve.x,
        surf.x + HAMSY_W / 2,
        Math.max(surf.x + HAMSY_W / 2, surf.x + surf.w - HAMSY_W / 2),
      );
      this.walkOnSurface("hamsy", targetX, {
        roll: false,
        tol: 16,
        maxFrames: 220,
        targetNode: surf,
      });
      for (let i = 0; i < 8; i += 1) {
        if (!this.state.hamsy.rolling) break;
        this.tickWithIdle("hamsy", {});
      }

      for (let i = 0; i < 95; i += 1) {
        if (this.stageCleared) return true;
        const cur = this.state.valves.find((v) => v.id === valveId)!;
        if (cur.activated) break;
        const res = this.tickWithIdle("hamsy", { ability2: true });
        if (res.hamsyRespawned) return false;
      }
    }

    for (let i = 0; i < 40; i += 1) {
      let pending = false;
      for (const b of this.state.gearBridges) {
        if (b.controlledBy.includes(valveId) && b.progress < 0.75) pending = true;
      }
      for (const g of this.state.brassGates) {
        if (g.controlledBy.includes(valveId) && g.openProgress < 0.75) {
          pending = true;
        }
      }
      if (!pending) break;
      this.tickWithIdle("hamsy", {});
    }
    return this.state.valves.find((v) => v.id === valveId)?.activated ?? false;
  }

  private execCollectFuelNut(nutId: string, surf: NavSurface): boolean {
    const nut = this.state.fuelNuts.find((n) => n.id === nutId);
    if (!nut) return false;
    if (this.state.hamsy.jetpackFuel >= 0.8) return true;

    for (let i = 0; i < 200; i += 1) {
      if (nut.available) break;
      const res = this.tickWithIdle("hamsy", {});
      if (res.hamsyRespawned) return false;
    }
    if (!nut.available) return false;

    const targetX = clampVal(
      nut.x,
      surf.x + HAMSY_W / 2,
      Math.max(surf.x + HAMSY_W / 2, surf.x + surf.w - HAMSY_W / 2),
    );
    const isRoll = this.tunnelSurfaceIds.has(surf.id);
    this.walkOnSurface("hamsy", targetX, {
      roll: isRoll,
      tol: 8,
      maxFrames: 200,
      targetNode: surf,
    });
    if (this.state.hamsy.jetpackFuel < 0.8 && surf.topY - nut.y > 22) {
      this.tickWithIdle("hamsy", { jump: true });
      this.tickWithIdle("hamsy", { jump: true });
      this.tickIdle(12);
    }
    return this.state.hamsy.jetpackFuel >= 0.8;
  }

  private execActivatePolarityKey(
    role: CharacterId,
    surf: NavSurface,
    keyId: string,
  ): boolean {
    const rt = this.getPolarityRuntime();
    if (!rt) return false;
    if (rt.activeTargetIds.includes(keyId)) return true;

    const bodyW = role === "foxy" ? FOXY_W : HAMSY_W;
    const relay = (rt.polarityRelays ?? []).find((r) => r.targetId === keyId);
    if (relay) {
      const rx = relay.x + relay.w * 0.5;
      const ry = relay.y + relay.h * 0.5;
      const standX = this.getSafeTargetX(surf, rx, bodyW);
      this.walkOnSurface(role, standX, { tol: 12, maxFrames: 260, targetNode: surf });
      for (let i = 0; i < 120; i += 1) {
        const curRt = this.getPolarityRuntime();
        if (curRt?.activeTargetIds.includes(keyId)) {
          this.tickIdle(14);
          return true;
        }
        const hero = this.getRoleHero(role);
        const hcx = hero.x + hero.w * 0.5;
        const hcy = hero.y + hero.h * 0.5;
        const moveIn: Partial<PlayerInput> =
          Math.abs(hcx - standX) > 10
            ? hcx < standX
              ? { right: true }
              : { left: true }
            : {};
        const needJump = ry < hcy - 45 && hero.onGround && i % 16 === 0;
        const fire = role === "foxy" ? true : i % 6 < 3;
        this.tickWithIdle(role, { ...moveIn, jump: needJump, ability3: fire });
      }
      return Boolean(this.getPolarityRuntime()?.activeTargetIds.includes(keyId));
    }

    const block = rt.magnetBlocks.find((b) => b.activatesId === keyId);
    if (block) {
      const mid =
        block.axis === "x"
          ? (block.minX + block.maxX) * 0.5
          : (block.minY + block.maxY) * 0.5;
      const dockX =
        block.axis === "x"
          ? block.startX <= mid
            ? block.maxX
            : block.minX
          : block.x;
      const targetPullX =
        block.axis === "x"
          ? dockX + block.w * 0.5 + (dockX >= block.startX ? 18 : -18)
          : block.x + block.w * 0.5;
      const standX = this.getSafeTargetX(surf, targetPullX, bodyW);
      this.walkOnSurface(role, standX, { tol: 14, maxFrames: 260, targetNode: surf });
      for (let i = 0; i < 160; i += 1) {
        const curRt = this.getPolarityRuntime();
        if (curRt?.activeTargetIds.includes(keyId)) {
          this.tickIdle(14);
          return true;
        }
        this.tickWithIdle(role, { ability3: true });
      }
      return Boolean(this.getPolarityRuntime()?.activeTargetIds.includes(keyId));
    }

    return false;
  }

  private execSteamLift(
    role: CharacterId,
    fromSurf: NavSurface,
    toSurf: NavSurface,
  ): boolean {
    const rt = this.getPolarityRuntime();
    if (!rt) return false;
    const piston = (rt.steamPistons ?? []).find(
      (p) =>
        p.mode !== "hazard" &&
        p.x < fromSurf.x + fromSurf.w + 24 &&
        p.x + p.w > fromSurf.x - 24 &&
        fromSurf.topY >= p.y - 20 &&
        fromSurf.topY <= p.y + 32,
    );
    if (!piston) return false;

    const bodyW = role === "foxy" ? FOXY_W : HAMSY_W;
    const pistonCx = clampVal(
      piston.x + piston.w * 0.5,
      fromSurf.x + bodyW * 0.5,
      fromSurf.x + fromSurf.w - bodyW * 0.5,
    );
    this.walkOnSurface(role, pistonCx, {
      tol: 8,
      maxFrames: 240,
      targetNode: fromSurf,
    });

    const dir: 1 | -1 =
      toSurf.x + toSurf.w * 0.5 >= pistonCx ? 1 : -1;

    for (let i = 0; i < 260; i += 1) {
      if (this.stageCleared) return true;
      const hero = this.getRoleHero(role);
      const hcx = hero.x + hero.w * 0.5;
      if (this.isHeroOnNode(hero, toSurf)) return true;
      if (!hero.onGround && hero.y + hero.h <= toSurf.topY + 14) {
        const landed = this.steerAirborneToNode(role, toSurf, dir, {
          holdJumpFrames: 0,
          maxFrames: 140,
        });
        if (landed) return true;
        // If Hamsy landed on Foxy's head directly over toSurf, step off onto toSurf!
        if (role === "hamsy" && this.state.hamsy.onFoxyHead) {
          const stepDir =
            this.state.hamsy.x + this.state.hamsy.w * 0.5 <
            toSurf.x + toSurf.w * 0.5
              ? { right: true }
              : { left: true };
          for (let k = 0; k < 24; k += 1) {
            if (this.isHeroOnNode(this.state.hamsy, toSurf)) return true;
            this.tickWithIdle("hamsy", stepDir);
          }
          if (this.isHeroOnNode(this.state.hamsy, toSurf)) return true;
        }
        continue;
      }
      const align =
        Math.abs(hcx - pistonCx) > 6
          ? hcx < pistonCx
            ? { right: true }
            : { left: true }
          : {};
      this.tickWithIdle(role, align);
    }

    return this.isHeroOnNode(this.getRoleHero(role), toSurf);
  }

  private execMagnetGlide(
    fromSurf: NavSurface,
    toSurf: NavSurface,
  ): boolean {
    const rt = this.getPolarityRuntime();
    if (!rt) return false;
    const dir: 1 | -1 =
      toSurf.x + toSurf.w * 0.5 >= fromSurf.x + fromSurf.w * 0.5 ? 1 : -1;
    const takeoffX =
      dir === 1
        ? clampVal(fromSurf.x + fromSurf.w - FOXY_W * 0.5 - 12, fromSurf.x + FOXY_W * 0.5, fromSurf.x + fromSurf.w - FOXY_W * 0.5)
        : clampVal(fromSurf.x + FOXY_W * 0.5 + 12, fromSurf.x + FOXY_W * 0.5, fromSurf.x + fromSurf.w - FOXY_W * 0.5);
    this.walkOnSurface("foxy", takeoffX, {
      tol: 10,
      maxFrames: 240,
      targetNode: fromSurf,
    });

    const dirIn = dir > 0 ? { right: true } : { left: true };
    // Jump off edge toward overhead Magnet Rail, then hold ability3 + dir to glide across
    for (let i = 0; i < 16; i += 1) {
      this.tickWithIdle("foxy", { ...dirIn, jump: i < 12, ability3: true });
    }
    for (let i = 0; i < 140; i += 1) {
      if (this.stageCleared) return true;
      const f = this.state.foxy;
      if (this.isHeroOnNode(f, toSurf)) return true;
      const overTarget =
        f.x + f.w * 0.5 >= toSurf.x + 12 &&
        f.x + f.w * 0.5 <= toSurf.x + toSurf.w - 12;
      const holdMag = !overTarget || f.y + f.h > toSurf.topY + 6;
      const steer = overTarget
        ? {}
        : f.x + f.w * 0.5 < toSurf.x + toSurf.w * 0.5
          ? { right: true }
          : { left: true };
      const res = this.tickWithIdle("foxy", { ...steer, ability3: holdMag });
      if (res.foxyRespawned) return false;
    }
    return this.isHeroOnNode(this.state.foxy, toSurf);
  }

  private execReachExitGate(): boolean {
    const eg = this.state.exitGate;
    const targetX = eg.x + eg.w / 2;

    for (let i = 0; i < 360; i += 1) {
      if (this.stageCleared) return true;

      const f = this.state.foxy;
      const h = this.state.hamsy;
      const fCx = f.x + f.w / 2;
      const hCx = h.x + h.w / 2;

      const fDone = rectsOverlapLocal(f, eg);
      const hDone = rectsOverlapLocal(h, eg);
      if (fDone && hDone) {
        this.tickIdle(2);
        return this.stageCleared;
      }

      const fIn: Partial<PlayerInput> = fDone
        ? {}
        : fCx < targetX - 6
          ? { right: true }
          : fCx > targetX + 6
            ? { left: true }
            : {};
      const hIn: Partial<PlayerInput> = hDone
        ? {}
        : hCx < targetX - 6
          ? { right: true }
          : hCx > targetX + 6
            ? { left: true }
            : {};

      if (!fDone && f.onGround && Math.abs(f.vx) < 15 && i % 24 === 12) {
        fIn.jump = true;
      }
      if (!hDone && h.onGround && Math.abs(h.vx) < 15 && i % 24 === 12) {
        hIn.jump = true;
      }

      this.tickRaw(fIn, hIn);
    }

    return this.stageCleared;
  }

  private execRotatePrism(
    prismId: string,
    signalId: string,
    surf: NavSurface,
  ): boolean {
    const props = getRawBotanicalProps(this.level.pluginProps);
    const prism = props?.sunPrisms?.find((p) => p.id === prismId);
    if (!prism) return false;
    if (signalId && isBotanicalSignalActive(this.state, signalId)) return true;

    const targetX = clampVal(
      prism.x + prism.w / 2,
      surf.x + FOXY_W / 2,
      Math.max(surf.x + FOXY_W / 2, surf.x + surf.w - FOXY_W / 2),
    );
    this.walkOnSurface("foxy", targetX, {
      tol: 10,
      maxFrames: 260,
      targetNode: surf,
    });
    for (let i = 0; i < 12 && !this.state.foxy.onGround; i += 1) {
      this.tickWithIdle("foxy", {});
    }
    const maxCycles = Math.max(4, (prism.allowedDirs?.length ?? 4) * 2);
    for (let i = 0; i < maxCycles; i += 1) {
      if (signalId && isBotanicalSignalActive(this.state, signalId)) return true;
      const res = this.tickWithIdle("foxy", { ability2: true });
      if (res.foxyRespawned) return false;
      this.tickWithIdle("foxy", {});
      if (signalId && isBotanicalSignalActive(this.state, signalId)) return true;
      this.tickIdle(11);
    }
    return signalId ? isBotanicalSignalActive(this.state, signalId) : true;
  }

  private execActivateSapNozzle(
    nozzleId: string,
    signalId: string,
    surf: NavSurface,
  ): boolean {
    const props = getRawBotanicalProps(this.level.pluginProps);
    const nozzle = props?.sapNozzles?.find((n) => n.id === nozzleId);
    if (!nozzle) return false;
    if (signalId && isBotanicalSignalActive(this.state, signalId)) return true;

    const targetX = clampVal(
      nozzle.x + nozzle.w / 2,
      surf.x + HAMSY_W / 2,
      Math.max(surf.x + HAMSY_W / 2, surf.x + surf.w - HAMSY_W / 2),
    );
    this.walkOnSurface("hamsy", targetX, {
      roll: false,
      tol: 10,
      maxFrames: 220,
      targetNode: surf,
    });
    for (let i = 0; i < 8 && this.state.hamsy.rolling; i += 1) {
      this.tickWithIdle("hamsy", {});
    }
    for (let i = 0; i < 30; i += 1) {
      if (signalId && isBotanicalSignalActive(this.state, signalId)) return true;
      const res = this.tickWithIdle("hamsy", { ability2: true });
      if (res.hamsyRespawned) return false;
    }
    return signalId ? isBotanicalSignalActive(this.state, signalId) : true;
  }

  private approachPadSide(
    role: CharacterId,
    side: -1 | 1,
    pad: { x: number; y: number; w: number; h: number },
    fromSurf: NavSurface,
    bodyW: number,
  ): boolean {
    const minCenter = fromSurf.x + bodyW / 2;
    const maxCenter = fromSurf.x + fromSurf.w - bodyW / 2;
    const prepCenter =
      side === -1
        ? Math.max(minCenter, pad.x - 16)
        : Math.min(maxCenter, pad.x + pad.w + 16);
    if (side === -1 ? prepCenter >= pad.x - 0.5 : prepCenter <= pad.x + pad.w + 0.5) {
      return false;
    }
    const isOnSide = (cx: number): boolean =>
      side === -1 ? cx < pad.x - 1 : cx > pad.x + pad.w + 1;
    const isOnSurface = (
      hero: { x: number; y: number; w: number; h: number; onGround: boolean },
      surf: NavSurface,
    ): boolean =>
      hero.onGround && Math.abs(hero.y + hero.h - surf.topY) <= 6;

    const hero = this.getRoleHero(role);
    const cx = hero.x + hero.w / 2;
    if (isOnSurface(hero, fromSurf) && isOnSide(cx)) {
      return this.walkOnSurface(role, prepCenter, {
        tol: 7,
        maxFrames: 240,
        targetNode: fromSurf,
      });
    }
    const dirKey = side === -1 ? "left" : "right";
    for (let i = 0; i < 220; i += 1) {
      if (this.stageCleared) return true;
      const h = this.getRoleHero(role);
      const hcx = h.x + h.w / 2;
      if (isOnSurface(h, fromSurf) && isOnSide(hcx)) {
        return this.walkOnSurface(role, prepCenter, {
          tol: 8,
          maxFrames: 240,
          targetNode: fromSurf,
        });
      }
      const res = this.tickWithIdle(role, { [dirKey]: true, jump: true });
      if (res.foxyRespawned || res.hamsyRespawned) return false;
    }
    return false;
  }

  private execSapBounce(
    role: CharacterId,
    padId: string,
    fromSurf: NavSurface,
    toSurf: NavSurface,
  ): boolean {
    const props = getRawBotanicalProps(this.level.pluginProps);
    const pad = props?.sapPads?.find((p) => p.id === padId);
    if (!pad) return false;
    for (let i = 0; i < 90; i += 1) {
      if (isBotanicalPadActive(this.state, padId)) break;
      const res = this.tickWithIdle(role, {});
      if (res.foxyRespawned || res.hamsyRespawned) return false;
    }
    if (!isBotanicalPadActive(this.state, padId)) return false;

    const w = role === "foxy" ? FOXY_W : HAMSY_W;
    const h = role === "foxy" ? FOXY_H : HAMSY_H;
    const env = role === "foxy" ? computeFoxyEnvelope() : computeHamsyEnvelope();
    const inset = 2;
    const candidates = [
      {
        side: -1 as const,
        centerX: pad.x + inset,
        startX: pad.x + inset - w / 2,
      },
      {
        side: 1 as const,
        centerX: pad.x + pad.w - inset,
        startX: pad.x + pad.w - inset - w / 2,
      },
    ];
    const simReaches = (c: (typeof candidates)[number]): boolean => {
      if (
        c.centerX < fromSurf.x - 0.5 ||
        c.centerX > fromSurf.x + fromSurf.w + 0.5
      ) {
        return false;
      }
      const dir = toSurf.x + toSurf.w / 2 >= c.centerX ? 1 : -1;
      const res = simulateBodyTrajectory(this.level, {
        startX: c.startX,
        startY: pad.y + pad.h - h,
        w,
        h,
        vx: pad.boostVx ?? 0,
        vy: pad.bounceVy,
        target: { x: toSurf.x, w: toSurf.w, topY: toSurf.topY },
        who: role,
        steerVx: dir * env.runSpeed,
        maxFrames: 240,
        minLandingOverlap: Math.min(8, Math.max(2, toSurf.w * 0.4)),
      });
      return res.reached;
    };
    const heroCx = this.getRoleHero(role).x + w / 2;
    const padMid = pad.x + pad.w / 2;
    const ordered = heroCx < padMid ? [candidates[0], candidates[1]] : [candidates[1], candidates[0]];
    const viable = ordered.filter((c) => simReaches(c));
    if (viable.length === 0) return false;

    for (const c of viable) {
      if (!this.approachPadSide(role, c.side, pad, fromSurf, w)) continue;
      if (!isBotanicalPadActive(this.state, padId)) return false;
      const dirKey = c.side === -1 ? "right" : "left";
      let launched = false;
      for (let i = 0; i < 180; i += 1) {
        if (this.stageCleared) return true;
        const res = this.tickWithIdle(role, {
          [dirKey]: true,
        });
        if (res.foxyRespawned || res.hamsyRespawned) return false;
        const after = this.getRoleHero(role);
        if (after.vy < -60 && !after.onGround) {
          launched = true;
          break;
        }
        if (after.onGround && Math.abs(after.y + after.h - fromSurf.topY) > 8) {
          break;
        }
      }
      if (!launched) continue;

      const steerDir = toSurf.x + toSurf.w / 2 >= c.centerX ? "right" : "left";
      for (let f = 0; f < 260; f += 1) {
        if (this.stageCleared) return true;
        const hero = this.getRoleHero(role);
        if (this.isHeroOnNode(hero, toSurf, 4)) return true;
        const res = this.tickWithIdle(role, {
          [steerDir]: true,
        });
        if (res.foxyRespawned || res.hamsyRespawned) return false;
      }
      if (this.isHeroOnNode(this.getRoleHero(role), toSurf, 4)) return true;
    }
    return false;
  }

  private isMechanismSatisfiedLive(id: string | undefined): boolean {
    if (!id) return true;
    const rt = this.getPolarityRuntime();
    if (rt?.activeTargetIds.includes(id)) return true;
    const v = this.state.valves.find((x) => x.id === id);
    if (v) return v.activated;
    const p = this.state.plates.find((x) => x.id === id);
    if (p) return p.pressed;
    const g = this.state.brassGates.find((x) => x.id === id);
    if (g) return g.open;
    const b = this.state.gearBridges.find((x) => x.id === id);
    if (b) return b.defaultExtended || b.extended;
    const r = this.state.birdRopes.find((x) => x.id === id);
    if (r) return r.unlocked;
    if (isBotanicalSignalActive(this.state, id)) return true;
    return false;
  }

  private canTraverseMechanismInRecovery(
    role: CharacterId,
    id: string | undefined,
  ): boolean {
    if (this.isMechanismSatisfiedLive(id)) return true;
    if (!id) return true;
    const gate = this.state.brassGates.find((g) => g.id === id);
    const bridge = this.state.gearBridges.find((b) => b.id === id);
    const rope = this.state.birdRopes.find((r) => r.id === id);
    const controllers =
      gate?.controlledBy ?? bridge?.controlledBy ?? rope?.unlockedBy ?? [];
    return controllers.some((pid) => {
      if (isBotanicalSignalActive(this.state, pid)) return true;
      const plate = this.state.plates.find((pl) => pl.id === pid);
      return Boolean(
        plate &&
          plate.weightRule !== role &&
          this.surfaces.some((s) => s.plateIds.includes(plate.id)),
      );
    });
  }

  private recoverHeroToSurface(
    role: CharacterId,
    startSurf: NavSurface,
    goalSurf: NavSurface,
  ): boolean {
    if (startSurf.id === goalSurf.id) return true;
    this.cachedGraphEdges ??= buildTraversalGraph(this.level, this.surfaces);

    const prevEdge = new Map<string, NavEdge>();
    const visited = new Set<string>([startSurf.id]);
    const queue: string[] = [startSurf.id];

    while (queue.length > 0) {
      const curId = queue.shift()!;
      if (curId === goalSurf.id) break;

      for (const e of this.cachedGraphEdges) {
        if (e.role !== role || e.fromId !== curId) continue;
        if (visited.has(e.toId)) continue;
        if (e.requiresPartnerOnSurface) {
          const partnerSurf = this.findLiveSurface(
            role === "foxy" ? "hamsy" : "foxy",
          );
          if (partnerSurf?.id !== curId) continue;
        }
        if (e.requiresFuelNut && this.state.hamsy.jetpackFuel < 0.2) continue;
        if (!this.canTraverseMechanismInRecovery(role, e.requiresMechanismId)) {
          continue;
        }
        const toSurf = this.surfaceById.get(e.toId);
        if (
          !toSurf ||
          !this.canTraverseMechanismInRecovery(role, toSurf.requiresControlId)
        ) {
          continue;
        }
        visited.add(e.toId);
        prevEdge.set(e.toId, e);
        queue.push(e.toId);
      }
    }

    if (!prevEdge.has(goalSurf.id)) {
      this.lastFailReason = `recover_no_path(${role}:${startSurf.id}->${goalSurf.id})`;
      return false;
    }

    const recoveryChain: NavEdge[] = [];
    let walkId = goalSurf.id;
    while (walkId !== startSurf.id) {
      const edge = prevEdge.get(walkId)!;
      recoveryChain.push(edge);
      walkId = edge.fromId;
    }
    recoveryChain.reverse();

    for (const edge of recoveryChain) {
      if (this.stageCleared) return true;
      const fromS = this.surfaceById.get(edge.fromId)!;
      const toS = this.surfaceById.get(edge.toId)!;
      const ok = this.executeSingleStep({
        role: edge.role,
        action: edge.kind,
        fromSurface: fromS.id,
        toSurface: toS.id,
        detail:
          edge.kind === "sap_bounce"
            ? (edge.detail ?? edge.requiresMechanismId)
            : edge.requiresMechanismId,
        signalId: edge.unlocksSignalId,
      });
      if (!ok) {
        this.lastFailReason = `recover_edge(${edge.role}:${edge.kind}:${fromS.id}->${toS.id})`;
        return false;
      }
    }

    return true;
  }

  private executeSingleStep(step: SolverStepTrace): boolean {
    if (step.action === "reach_2p_exit_gate") {
      return this.execReachExitGate();
    }

    const role: CharacterId = step.role === "foxy" ? "foxy" : "hamsy";
    const fromSurf = this.surfaceById.get(step.fromSurface);
    const toSurf = this.surfaceById.get(step.toSurface);
    if (!fromSurf || !toSurf) return false;

    if (step.action === "activate_valve") {
      return step.detail ? this.execActivateValve(step.detail, fromSurf) : false;
    }
    if (step.action === "activate_polarity_key") {
      return step.detail
        ? this.execActivatePolarityKey(role, fromSurf, step.detail)
        : false;
    }
    if (step.action === "collect_fuel_nut") {
      return step.detail ? this.execCollectFuelNut(step.detail, fromSurf) : false;
    }
    if (step.action === "walk" || step.action === "roll_tunnel") {
      return this.execWalkOrRoll(
        role,
        fromSurf,
        toSurf,
        step.action === "roll_tunnel",
        step.detail,
      );
    }
    if (step.action === "jump" || step.action === "fall") {
      return this.execJumpOrFall(role, fromSurf, toSurf, step.action, step.detail);
    }
    if (step.action === "steam_lift") {
      return this.execSteamLift(role, fromSurf, toSurf);
    }
    if (step.action === "magnet_glide") {
      return this.execMagnetGlide(fromSurf, toSurf);
    }
    if (step.action === "shadow_dash") {
      return this.execShadowDash(fromSurf, toSurf, step.detail);
    }
    if (step.action === "fox_toss") {
      return this.execFoxToss(fromSurf, toSurf);
    }
    if (step.action === "bird_rope") {
      return this.execBirdRope(fromSurf, toSurf, step.detail);
    }
    if (step.action === "acorn_jetpack") {
      return this.execAcornJetpack(fromSurf, toSurf, step.detail);
    }
    if (step.action === "rotate_prism") {
      return step.detail
        ? this.execRotatePrism(step.detail, step.signalId ?? "", fromSurf)
        : false;
    }
    if (step.action === "activate_sap_nozzle") {
      return step.detail
        ? this.execActivateSapNozzle(step.detail, step.signalId ?? "", fromSurf)
        : false;
    }
    if (step.action === "sap_bounce") {
      return step.detail
        ? this.execSapBounce(role, step.detail, fromSurf, toSurf)
        : false;
    }
    return false;
  }

  runPath(path: SolverStepTrace[]): { stepsCompleted: number } {
    this.planSteps = path;
    let stepsCompleted = 0;

    for (let idx = 0; idx < path.length; idx += 1) {
      this.currentStepIdx = idx;
      if (this.stageCleared) {
        stepsCompleted = path.length;
        break;
      }

      const step = path[idx];

      if (step.action === "reach_2p_exit_gate") {
        const ok = this.execReachExitGate();
        if (ok) stepsCompleted += 1;
        break;
      }

      const role: CharacterId = step.role === "foxy" ? "foxy" : "hamsy";
      this.currentActiveRole = role;
      const expectedFrom = this.surfaceById.get(step.fromSurface);
      const expectedTo = this.surfaceById.get(step.toSurface);
      if (!expectedFrom || !expectedTo) {
        throw new ClosedLoopAbortError(
          `Unknown surface in step ${idx}: ${step.fromSurface} -> ${step.toSurface}`,
        );
      }

      let stepSucceeded = false;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        this.lastFailReason = "";
        if (this.stageCleared) {
          stepSucceeded = true;
          break;
        }

        const liveSurf = this.waitForGroundSurface(role);
        if (
          liveSurf &&
          step.fromSurface !== step.toSurface &&
          liveSurf.id === expectedTo.id
        ) {
          stepSucceeded = true;
          break;
        }

        if (liveSurf && liveSurf.id !== expectedFrom.id) {
          const recoveredToStart = this.recoverHeroToSurface(
            role,
            liveSurf,
            expectedFrom,
          );
          if (!recoveredToStart) {
            const firstRecoverFail =
              this.lastFailReason ||
              `recover=${liveSurf.id}->${expectedFrom.id}`;
            const retryLive = this.waitForGroundSurface(role, 8) ?? liveSurf;
            if (
              retryLive.id === expectedTo.id ||
              this.recoverHeroToSurface(role, retryLive, expectedTo)
            ) {
              stepSucceeded = true;
              break;
            }
            this.lastFailReason = firstRecoverFail;
            continue;
          }
        }

        if (step.action === "fox_toss") {
          const fLive = this.waitForGroundSurface("foxy");
          if (fLive && fLive.id !== expectedFrom.id) {
            if (!this.recoverHeroToSurface("foxy", fLive, expectedFrom)) {
              if (!this.lastFailReason) {
                this.lastFailReason = `recover_foxy=${fLive.id}->${expectedFrom.id}`;
              }
              continue;
            }
            const hLiveAfter = this.waitForGroundSurface("hamsy");
            if (hLiveAfter && hLiveAfter.id === expectedTo.id) {
              stepSucceeded = true;
              break;
            }
            if (hLiveAfter && hLiveAfter.id !== expectedFrom.id) {
              if (
                !this.recoverHeroToSurface("hamsy", hLiveAfter, expectedFrom)
              ) {
                if (!this.lastFailReason) {
                  this.lastFailReason = `recover_hamsy=${hLiveAfter.id}->${expectedFrom.id}`;
                }
                continue;
              }
            }
          }
        }

        if (this.executeSingleStep(step)) {
          const landedSurf = this.waitForGroundSurface(role, 20);
          if (
            step.fromSurface === step.toSurface ||
            landedSurf?.id === expectedTo.id ||
            this.stageCleared
          ) {
            stepSucceeded = true;
            break;
          }
          if (!this.lastFailReason) {
            this.lastFailReason = `landed=${landedSurf?.id ?? "air"}`;
          }
        } else if (!this.lastFailReason) {
          this.lastFailReason = `exec_${step.action}_false`;
        }
      }

      if (!stepSucceeded && !this.stageCleared) {
        const hero = this.getRoleHero(role);
        const detailSuffix = this.lastFailReason
          ? ` [${this.lastFailReason}]`
          : "";
        throw new ClosedLoopAbortError(
          `Step ${idx + 1}/${path.length} (${step.role}:${step.action} ${step.fromSurface}->${step.toSurface}) stalled at (${Math.round(hero.x)}, ${Math.round(hero.y)})${detailSuffix}`,
        );
      }

      stepsCompleted += 1;
      if (this.postLandingPauseFrames > 0 && !this.stageCleared) {
        this.tickIdle(this.postLandingPauseFrames);
      }
    }

    return { stepsCompleted };
  }
}

export interface ClosedLoopPlaytestOptions {
  maxFrames?: number;
  initialDelayFrames?: number;
  postLandingPauseFrames?: number;
  onTick?: (state: GameState, activeRole: CharacterId) => void;
}

/**
 * General-purpose Closed-Loop Playtester V2: solves any LevelDef via `solveCoopLevel`
 * and drives Foxy & Hamsy from Spawn to 2P Exit Gate strictly via 60Hz `PlayerInput`s.
 */
export function playtestLevelClosedLoop(
  level: LevelDef,
  opts?: ClosedLoopPlaytestOptions,
): PlaytestResult {
  const report = solveCoopLevel(level);
  if (!report.solvable) {
    return {
      levelId: level.id,
      cleared: false,
      totalFrames: 0,
      simSeconds: 0,
      stepsCompleted: 0,
      totalSteps: report.path.length,
      deaths: 0,
      notes: [...report.errors, `Solver reported ${level.id} unsolvable`],
    };
  }

  const maxFrames = opts?.maxFrames ?? 18000;
  const runner = new ClosedLoopRunner(level, maxFrames, opts);
  let stepsCompleted = 0;

  try {
    const outcome = runner.runPath(report.path);
    stepsCompleted = outcome.stepsCompleted;
    if (runner.stageCleared) {
      runner.notes.push(
        `Closed-loop cleared ${level.id} in ${stepsCompleted}/${report.path.length} steps (${runner.deaths} respawn(s))`,
      );
    }
  } catch (err) {
    if (err instanceof ClosedLoopAbortError) {
      runner.notes.push(err.message);
      return {
        levelId: level.id,
        cleared: false,
        totalFrames: runner.frames,
        simSeconds: Number((runner.frames / 60).toFixed(2)),
        stepsCompleted,
        totalSteps: report.path.length,
        deaths: runner.deaths,
        notes: runner.notes,
      };
    }
    throw err;
  }

  return {
    levelId: level.id,
    cleared: runner.stageCleared,
    totalFrames: runner.frames,
    simSeconds: Number((runner.frames / 60).toFixed(2)),
    stepsCompleted,
    totalSteps: report.path.length,
    deaths: runner.deaths,
    notes: runner.notes,
  };
}
