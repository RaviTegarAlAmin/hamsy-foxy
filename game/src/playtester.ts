import { createLevelState, stepGame } from "./engine.js";
import { findReachableBirdAnchor } from "./props/bird_rope.js";
import {
  FIXED_DT,
  type GameState,
  type PlayerInput,
  emptyInput,
} from "./types.js";

export interface PlaytestResult {
  levelId: string;
  cleared: boolean;
  totalFrames: number;
  simSeconds: number;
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
  bot.tick(2, { ability3: true }); // Refresh Decoy closer to Crow #1!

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

  // Refresh Foxy's Decoy if needed & Hamsy launches from open sky chute (x=764) up onto Timber Scaffold (x=835)!
  bot.tick(2, { ability3: true });
  bot.hamsyJetpackOnto(835, 294);
  bot.hamsyActivate("lever-3-belfry1");
  bot.notes.push("Block A cleared (Fuel Nut #1 + Decoy + Jetpack Lever)");

  // Refresh Foxy's Decoy so Crow #1 stays distracted while Hamsy rolls safely across Span 2 Bridge to Block B!
  bot.tick(2, { ability3: true });
  bot.walkTo("hamsy", 1140, { roll: true, maxFrames: 320 });
  bot.walkTo("foxy", 672, { maxFrames: 240 });
  bot.jumpOnto("foxy", 772, 432);
  // Foxy drops Clockwork Decoy [F] right beneath Crow #2 Balcony (x=1110), then steps back to x=1005 to tie onto Bird Anchor!
  bot.walkTo("foxy", 1110, { maxFrames: 320 });
  bot.tick(2, { ability3: true });
  bot.walkTo("foxy", 1005, { maxFrames: 120 });

  // Block B: Foxy ties rope to Bird Anchor -> pumps 2 swings onto Balcony -> refreshes Decoy -> holds P1 Cage Plate!
  bot.foxySwingBirdAcross("rope-3-crow2", 1200, 278, 2);
  bot.tick(2, { ability3: true }); // Refresh Decoy on balcony!
  bot.walkTo("foxy", 1288); // holds P1 Cage Plate -> opens Brass Nut Cage!
  bot.tick(24);

  // Hamsy grabs released Fuel Nut #2, steps clear, Nut-Jetpacks up to Vault Terrace, vents & runs Finale Wheel!
  bot.walkTo("hamsy", 1372, { maxFrames: 220 });
  if (bot.state.hamsy.jetpackFuel < 0.9) {
    throw new Error("Hamsy did not pick up caged Fuel Acorn Nut #2!");
  }
  bot.walkTo("hamsy", 1452);
  bot.hamsyJetpackOnto(1524, 294);
  bot.walkTo("hamsy", 1666, { roll: true, maxFrames: 240 });
  bot.hamsyActivate("lever-3-vault");
  bot.notes.push("Block B cleared (Bird Swing + Cage Nut #2 + Finale Wheel)");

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
