import { createLevelStateFromDef, stepGame } from "../engine.js";
import { findReachableBirdAnchor } from "../props/bird_rope.js";
import {
  FIXED_DT,
  type GameState,
  type LevelDef,
  type PlayerInput,
  emptyInput,
} from "../types.js";
import { ensureBossRuntime, getArenaDeckY } from "./fsm.js";
import { getBossBlueprint } from "./registry.js";
import type {
  BossBlueprint,
  BossPhaseBlueprint,
  BossRuntimeState,
  BossStagePropConfig,
  BossVerifierReport,
} from "./types.js";

function stepTicks(
  state: GameState,
  count: number,
  foxyIn: Partial<PlayerInput> = {},
  hamsyIn: Partial<PlayerInput> = {},
): GameState {
  const f = { ...emptyInput(), ...foxyIn };
  const h = { ...emptyInput(), ...hamsyIn };
  let cur = state;
  for (let i = 0; i < count; i += 1) {
    cur = stepGame(cur, f, h, FIXED_DT);
  }
  return cur;
}

function configurePhaseForSoloCheck(
  state: GameState,
  runtime: BossRuntimeState,
  bp: BossBlueprint,
  phaseIndex: number,
): BossPhaseBlueprint {
  const phaseSpec = bp.phases[phaseIndex];
  runtime.phase = phaseSpec.phase;
  runtime.hudName = phaseSpec.hudName;
  runtime.spriteVariant = phaseSpec.spriteVariant;
  runtime.maxStaggerTimer = phaseSpec.staggerDurationSec;
  runtime.resonanceShieldActive = phaseSpec.exposeMode === "bird_counterweight";
  runtime.behavior = "telegraph";
  runtime.attackIndex = 0;
  runtime.activeAttackKind = phaseSpec.attacks[0]?.kind ?? null;
  runtime.behaviorTimer = Math.max(0.7, phaseSpec.attacks[0]?.telegraphSec ?? 0.9);
  runtime.staggerTimer = 0;
  runtime.projectiles = [];
  runtime.drones = [];

  for (let i = 0; i <= phaseIndex; i += 1) {
    for (const rId of bp.phases[i].wakesBirdRopes ?? []) {
      const rope = state.birdRopes.find((r) => r.id === rId);
      if (rope) rope.unlocked = true;
    }
  }
  return phaseSpec;
}

function isUnderTunnelRoof(
  x: number,
  y: number,
  w: number,
  h: number,
  state: GameState,
): boolean {
  for (const p of state.platforms) {
    if (p.kind !== "tunnel_roof") continue;
    const roofBot = p.y + p.h;
    if (x + w > p.x && x < p.x + p.w && roofBot <= y + 10 && roofBot >= y - 28) {
      return true;
    }
  }
  return false;
}

function hasStepWallAhead(
  x: number,
  y: number,
  w: number,
  h: number,
  dir: 1 | -1,
  state: GameState,
  ignoreTunnelRoof = false,
): boolean {
  const probeX = dir === 1 ? x + w + 2 : x - 10;
  const probe = { x: probeX, y: y + 2, w: 8, h: Math.max(4, h - 4) };
  for (const p of state.platforms) {
    if (ignoreTunnelRoof && p.kind === "tunnel_roof") continue;
    if (
      probe.x < p.x + p.w &&
      probe.x + probe.w > p.x &&
      probe.y < p.y + p.h &&
      probe.y + probe.h > p.y
    ) {
      return true;
    }
  }
  return false;
}

function hasGroundAhead(
  x: number,
  y: number,
  w: number,
  h: number,
  dir: 1 | -1,
  state: GameState,
): boolean {
  const bottom = y + h;
  const probeX = dir === 1 ? x + w : x - 4;
  const probe = { x: probeX, y: bottom - 2, w: 4, h: 10 };
  for (const p of state.platforms) {
    if (
      probe.x < p.x + p.w &&
      probe.x + probe.w > p.x &&
      probe.y < p.y + p.h &&
      probe.y + probe.h > p.y
    ) {
      return true;
    }
  }
  return false;
}

function moveTowardInput(
  px: number,
  py: number,
  pw: number,
  ph: number,
  onGround: boolean,
  targetX: number,
  targetY: number,
  tol = 16,
  state?: GameState,
  allowRollUnderTunnel = false,
): Partial<PlayerInput> {
  const cx = px + pw / 2;
  const bottom = py + ph;
  const dx = targetX - cx;
  const input: Partial<PlayerInput> = {};
  if (Math.abs(dx) > tol) {
    if (dx > 0) input.right = true;
    else input.left = true;
  }
  const underRoof = state ? isUnderTunnelRoof(px, py, pw, ph, state) : false;
  if (underRoof && allowRollUnderTunnel) {
    input.ability1 = true;
  }
  const dir: 1 | -1 = dx > 0 ? 1 : -1;
  const blockedAhead =
    state && Math.abs(dx) > tol
      ? hasStepWallAhead(px, py, pw, ph, dir, state, allowRollUnderTunnel)
      : false;
  const gapAhead =
    state &&
    onGround &&
    !underRoof &&
    Math.abs(dx) > tol &&
    targetY <= bottom + 4 &&
    !hasGroundAhead(px, py, pw, ph, dir, state);
  const bodyVy = state ? (pw === 30 ? state.foxy.vy : state.hamsy.vy) : 0;
  if (
    (onGround &&
      !underRoof &&
      (blockedAhead || gapAhead || (targetY <= bottom - 12 && Math.abs(dx) < 160))) ||
    (!onGround && !underRoof && bodyVy < -40 && targetY <= bottom - 8)
  ) {
    input.jump = true;
  }
  return input;
}

function checkFoxySoloPhase(
  level: LevelDef,
  cfg: BossStagePropConfig,
  bp: BossBlueprint,
  phaseIndex: number,
): number {
  let state = createLevelStateFromDef(level, -1, 0);
  const runtime = ensureBossRuntime(state);
  if (!runtime) return 0;

  const phaseSpec = configurePhaseForSoloCheck(state, runtime, bp, phaseIndex);
  const startHp = runtime.hp;

  const strikeSpec = cfg.contraptions.find(
    (c): c is Extract<BossStagePropConfig["contraptions"][number], { kind: "strike_trigger" }> =>
      c.kind === "strike_trigger" && c.strikeMode === phaseSpec.strikeMode,
  );
  const strikeValve = strikeSpec
    ? state.valves.find((v) => v.id === strikeSpec.valveId)
    : undefined;

  const exposeTarget = (() => {
    if (phaseSpec.exposeMode === "decoy_anvil") {
      const pad = cfg.contraptions.find((c) => c.kind === "anvil_pad");
      return pad ? { x: pad.x + pad.w / 2, y: pad.y } : { x: state.foxy.x, y: state.foxy.y };
    }
    if (phaseSpec.exposeMode === "bird_counterweight") {
      const latch = cfg.contraptions.find((c) => c.kind === "counterweight_latch");
      return latch ? { x: latch.x + latch.w / 2, y: latch.y + latch.h } : { x: state.foxy.x, y: state.foxy.y };
    }
    const pad = cfg.contraptions.find((c) => c.kind === "condenser_pad");
    const plate = pad ? state.plates.find((p) => p.id === pad.plateId) : undefined;
    return plate
      ? { x: plate.x + plate.w / 2, y: plate.y }
      : { x: state.foxy.x, y: state.foxy.y };
  })();

  // First 300 ticks: Foxy tries to expose using his solo abilities;
  // Next 240 ticks: Foxy runs to the strike valve and mashes ability2/ability3/jump.
  for (let frame = 0; frame < 540; frame += 1) {
    const f = state.foxy;
    const goal =
      frame < 300 || !strikeValve
        ? exposeTarget
        : { x: strikeValve.x, y: strikeValve.y };
    const fIn = moveTowardInput(f.x, f.y, f.w, f.h, f.onGround, goal.x, goal.y, 12, state);

    if (frame < 300) {
      if (phaseSpec.exposeMode === "decoy_anvil" && !state.decoy && f.decoyCooldown <= 0) {
        fIn.ability3 = true;
      } else if (phaseSpec.exposeMode === "bird_counterweight") {
        if (!f.swingRopeId && findReachableBirdAnchor(f, state.birdRopes)) {
          fIn.ability2 = true;
        } else if (f.swingRopeId) {
          fIn.left = Math.floor(frame / 25) % 2 === 0;
          fIn.right = !fIn.left;
        } else if (f.onGround && frame % 35 === 0) {
          fIn.jump = true;
        }
      } else if (phaseSpec.exposeMode === "condenser_grounding" && !state.decoy && f.decoyCooldown <= 0) {
        fIn.ability3 = true;
      }
    } else {
      fIn.ability2 = frame % 2 === 0;
      fIn.ability3 = frame % 15 === 0;
      if (frame % 30 === 0 && f.onGround) fIn.jump = true;
    }

    state = stepGame(state, { ...emptyInput(), ...fIn }, emptyInput(), FIXED_DT);
  }

  return Math.max(0, startHp - runtime.hp);
}

function checkHamsySoloPhase(
  level: LevelDef,
  cfg: BossStagePropConfig,
  bp: BossBlueprint,
  phaseIndex: number,
): boolean {
  let state = createLevelStateFromDef(level, -1, 0);
  const runtime = ensureBossRuntime(state);
  if (!runtime) return false;

  const phaseSpec = configurePhaseForSoloCheck(state, runtime, bp, phaseIndex);
  const startHp = runtime.hp;

  const exposeTarget = (() => {
    if (phaseSpec.exposeMode === "decoy_anvil") {
      const pad = cfg.contraptions.find((c) => c.kind === "anvil_pad");
      return pad ? { x: pad.x + pad.w / 2, y: pad.y } : { x: state.hamsy.x, y: state.hamsy.y };
    }
    if (phaseSpec.exposeMode === "bird_counterweight") {
      const latch = cfg.contraptions.find((c) => c.kind === "counterweight_latch");
      return latch ? { x: latch.x + latch.w / 2, y: latch.y + latch.h } : { x: state.hamsy.x, y: state.hamsy.y };
    }
    const pad = cfg.contraptions.find((c) => c.kind === "condenser_pad");
    const plate = pad ? state.plates.find((p) => p.id === pad.plateId) : undefined;
    return plate
      ? { x: plate.x + plate.w / 2, y: plate.y }
      : { x: state.hamsy.x, y: state.hamsy.y };
  })();

  const strikeSpec = cfg.contraptions.find(
    (c): c is Extract<BossStagePropConfig["contraptions"][number], { kind: "strike_trigger" }> =>
      c.kind === "strike_trigger" && c.strikeMode === phaseSpec.strikeMode,
  );
  const strikeValve = strikeSpec
    ? state.valves.find((v) => v.id === strikeSpec.valveId)
    : undefined;

  for (let frame = 0; frame < 480; frame += 1) {
    const h = state.hamsy;
    const goal =
      frame < 240 || !strikeValve
        ? exposeTarget
        : { x: strikeValve.x, y: strikeValve.y };
    const hIn = moveTowardInput(h.x, h.y, h.w, h.h, h.onGround, goal.x, goal.y, 10, state, true);
    if (frame % 30 === 0 && h.onGround) hIn.jump = true;
    hIn.ability2 = frame >= 240;

    state = stepGame(state, emptyInput(), { ...emptyInput(), ...hIn }, FIXED_DT);
    if (runtime.behavior === "vulnerable" || runtime.hp < startHp) {
      return true;
    }
  }

  return false;
}

function getDodgeInputForHero(
  state: GameState,
  runtime: BossRuntimeState,
  who: "foxy" | "hamsy",
  deckY: number,
): Partial<PlayerInput> {
  const p = who === "foxy" ? state.foxy : state.hamsy;
  const cx = p.x + p.w / 2;
  for (const proj of runtime.projectiles) {
    if (Math.abs(proj.x - cx) < 95 && Math.abs(proj.y - (p.y + p.h / 2)) < 48) {
      if (who === "foxy" && p.onGround && state.foxy.dashCooldown <= 0) {
        return { ability1: true };
      }
      if (who === "hamsy" && proj.kind === "saw_gear" && p.y < deckY - 4) {
        return { ability1: true };
      }
    }
  }
  return {};
}

export function verifyBossEncounterHeadless(level: LevelDef): BossVerifierReport {
  const errors: string[] = [];
  const phaseReports: BossVerifierReport["phaseReports"] = [];
  const cfg = level.pluginProps?.boss as BossStagePropConfig | undefined;

  if (level.stageKind !== "boss") {
    errors.push(`Level "${level.id}" has stageKind="${level.stageKind ?? "standard"}", expected "boss"`);
  }
  if (!cfg) {
    errors.push(`Level "${level.id}" is missing pluginProps.boss`);
    return {
      levelId: level.id,
      bossId: "",
      ok: false,
      errors,
      phaseReports,
    };
  }

  const bp = getBossBlueprint(cfg.bossId);
  if (!bp) {
    errors.push(`Unregistered BossBlueprint "${cfg.bossId}"`);
    return {
      levelId: level.id,
      bossId: cfg.bossId,
      ok: false,
      errors,
      phaseReports,
    };
  }

  // 1. Per-phase solo gate checks (Foxy solo 0 dmg & Hamsy solo no expose)
  for (let i = 0; i < bp.phases.length; i += 1) {
    const phaseSpec = bp.phases[i];
    const foxySoloDamage = checkFoxySoloPhase(level, cfg, bp, i);
    const hamsySoloExpose = checkHamsySoloPhase(level, cfg, bp, i);
    const passed = foxySoloDamage === 0 && !hamsySoloExpose;
    if (foxySoloDamage !== 0) {
      errors.push(
        `Phase ${phaseSpec.phase} failed solo gate: Foxy dealt ${foxySoloDamage} damage without Hamsy`,
      );
    }
    if (hamsySoloExpose) {
      errors.push(
        `Phase ${phaseSpec.phase} failed solo gate: Hamsy exposed boss without Foxy`,
      );
    }
    phaseReports.push({
      phase: phaseSpec.phase,
      foxySoloDamage,
      hamsySoloExpose,
      passed,
    });
  }

  // 2. Full scripted 2-player co-op playthrough across ALL phases
  let state = createLevelStateFromDef(level, -1, 0);
  const initialSunseeds = state.totalSunseeds;
  const runtime = ensureBossRuntime(state);
  if (!runtime) {
    errors.push("Failed to initialize BossRuntimeState");
    return { levelId: level.id, bossId: cfg.bossId, ok: false, errors, phaseReports };
  }

  // Wait out intro
  for (let i = 0; i < 180 && runtime.behavior === "intro"; i += 1) {
    state = stepTicks(state, 1);
  }
  if (runtime.behavior === "intro") {
    errors.push("Boss stuck in intro state");
  }

  const deckY = getArenaDeckY(state, runtime);

  for (let pIdx = 0; pIdx < bp.phases.length; pIdx += 1) {
    const phaseSpec = bp.phases[pIdx];
    const startHp = runtime.hp;

    // Wait out any phase_transition first
    for (let i = 0; i < 120 && runtime.behavior === "phase_transition"; i += 1) {
      state = stepTicks(state, 1);
    }

    // Step A: Co-op Expose
    let exposed = runtime.behavior === "vulnerable";
    for (let frame = 0; frame < 900 && !exposed; frame += 1) {
      const f = state.foxy;
      let fIn: Partial<PlayerInput> = {};

      if (phaseSpec.exposeMode === "decoy_anvil") {
        const pad = cfg.contraptions.find((c) => c.kind === "anvil_pad");
        if (pad) {
          const padCx = pad.x + pad.w / 2;
          fIn = moveTowardInput(f.x, f.y, f.w, f.h, f.onGround, padCx, pad.y, 18, state);
          if (
            Math.abs(f.x + f.w / 2 - padCx) <= 44 &&
            !state.decoy &&
            f.decoyCooldown <= 0
          ) {
            fIn.ability3 = true;
          }
        }
      } else if (phaseSpec.exposeMode === "bird_counterweight") {
        const latch = cfg.contraptions.find(
          (c): c is Extract<BossStagePropConfig["contraptions"][number], { kind: "counterweight_latch" }> =>
            c.kind === "counterweight_latch",
        );
        const rope =
          (latch?.ropeIds && latch.ropeIds.length > 0
            ? state.birdRopes.find((r) => latch.ropeIds!.includes(r.id) && r.unlocked)
            : undefined) ?? state.birdRopes.find((r) => r.unlocked);

        if (rope) {
          if (f.swingRopeId) {
            const targetX = latch ? latch.x + latch.w / 2 : rope.x;
            const tipX = rope.x + Math.sin(rope.angle) * f.swingRadius;
            if (Math.abs(tipX - targetX) > 10) {
              fIn = tipX < targetX ? { right: true } : { left: true };
            } else {
              fIn = Math.floor(frame / 22) % 2 === 0 ? { right: true } : { left: true };
            }
          } else {
            fIn = moveTowardInput(
              f.x,
              f.y,
              f.w,
              f.h,
              f.onGround,
              rope.x,
              rope.y + rope.ropeLength - 16,
              14,
              state,
            );
            if (findReachableBirdAnchor(f, state.birdRopes)) {
              fIn.ability2 = true;
            } else if (!f.onGround && f.vy < -40) {
              fIn.jump = true;
            } else if (
              f.onGround &&
              Math.abs(f.x + f.w / 2 - rope.x) <= rope.ropeLength * 0.85
            ) {
              fIn.jump = true;
            }
          }
        }
      } else if (phaseSpec.exposeMode === "condenser_grounding") {
        const pad = cfg.contraptions.find(
          (c): c is Extract<BossStagePropConfig["contraptions"][number], { kind: "condenser_pad" }> =>
            c.kind === "condenser_pad",
        );
        const plate = pad
          ? state.plates.find((p) => p.id === pad.plateId)
          : undefined;
        if (plate) {
          const plateCx = plate.x + plate.w / 2;
          fIn = moveTowardInput(f.x, f.y, f.w, f.h, f.onGround, plateCx, plate.y, 10, state);
          if (
            Math.abs(f.x + f.w / 2 - plateCx) <= 22 &&
            !state.decoy &&
            f.decoyCooldown <= 0
          ) {
            fIn.ability3 = true;
          }
        }
      }

      const hDodge = getDodgeInputForHero(state, runtime, "hamsy", deckY);
      state = stepGame(
        state,
        { ...emptyInput(), ...fIn },
        { ...emptyInput(), ...hDodge },
        FIXED_DT,
      );
      if (runtime.behavior === "vulnerable") {
        exposed = true;
      }
    }

    if (!exposed) {
      errors.push(
        `Phase ${phaseSpec.phase} (${phaseSpec.exposeMode}) did not reach vulnerable state in 2P simulation`,
      );
      break;
    }

    // Step B: Co-op Strike while vulnerable
    const strikeSpec = cfg.contraptions.find(
      (c): c is Extract<BossStagePropConfig["contraptions"][number], { kind: "strike_trigger" }> =>
        c.kind === "strike_trigger" && c.strikeMode === phaseSpec.strikeMode,
    );
    const strikeValve = strikeSpec
      ? state.valves.find((v) => v.id === strikeSpec.valveId)
      : undefined;

    if (!strikeValve) {
      errors.push(
        `Phase ${phaseSpec.phase} (${phaseSpec.strikeMode}) is missing matching strike_trigger valve`,
      );
      break;
    }

    let hitLanded = false;
    for (let frame = 0; frame < 360 && !hitLanded; frame += 1) {
      const f = state.foxy;
      const h = state.hamsy;
      let fIn: Partial<PlayerInput> = {};
      let hIn: Partial<PlayerInput> = {};

      // Release rope if Foxy was swinging
      if (f.swingRopeId) {
        fIn.jump = true;
      }

      // Phase 3 clamp requires condenser plate pressed during strike
      if (phaseSpec.strikeMode === "condenser_clamp") {
        const pad = cfg.contraptions.find(
          (c): c is Extract<BossStagePropConfig["contraptions"][number], { kind: "condenser_pad" }> =>
            c.kind === "condenser_pad",
        );
        const plate = pad
          ? state.plates.find((p) => p.id === pad.plateId)
          : undefined;
        if (plate) {
          const plateCx = plate.x + plate.w / 2;
          fIn = moveTowardInput(f.x, f.y, f.w, f.h, f.onGround, plateCx, plate.y, 8, state);
          if (!state.decoy && f.decoyCooldown <= 0 && Math.abs(f.x + f.w / 2 - plateCx) <= 24) {
            fIn.ability3 = true;
          }
        }
      }

      const hCx = h.x + h.w / 2;
      const hBot = h.y + h.h;
      const distToValve = Math.hypot(strikeValve.x - hCx, strikeValve.y - hBot);
      const needsJetpackStrike =
        h.jetpackUnlocked &&
        strikeValve.y < deckY - 70 &&
        !(h.onGround && hBot <= strikeValve.y + 10);

      if (distToValve <= 48) {
        hIn = { ability2: true };
      } else if (needsJetpackStrike) {
        if (h.jetpackFuel <= 0.05) {
          const availableNuts = state.fuelNuts.filter((n) => n.available);
          availableNuts.sort(
            (a, b) =>
              Math.abs(a.x - hCx) +
              Math.abs(a.y - (hBot - 12)) * 3 -
              (Math.abs(b.x - hCx) + Math.abs(b.y - (hBot - 12)) * 3),
          );
          const nut = availableNuts[0];
          if (nut) {
            hIn = moveTowardInput(
              h.x,
              h.y,
              h.w,
              h.h,
              h.onGround,
              nut.x,
              nut.y + 8,
              8,
              state,
              true,
            );
          }
        } else if (
          isUnderTunnelRoof(h.x, h.y, h.w, h.h, state) ||
          (() => {
            const roofs = state.platforms.filter((p) => p.kind === "tunnel_roof");
            if (roofs.length === 0) return false;
            const mainFloorY = state.foxy.checkpointY + state.foxy.h;
            const minRoofX = Math.min(...roofs.map((p) => p.x));
            const maxRoofX = Math.max(...roofs.map((p) => p.x + p.w));
            const nearMouth = hCx >= minRoofX - 90 && hCx <= maxRoofX + 90;
            const jumpingOutLeft = !h.onGround && h.vx < -10 && h.x > minRoofX - 115 && h.x < minRoofX - 40;
            const jumpingOutRight = !h.onGround && h.vx > 10 && h.x + h.w > maxRoofX + 40 && h.x + h.w < maxRoofX + 115;
            return nearMouth && (hBot > mainFloorY + 4 || jumpingOutLeft || jumpingOutRight);
          })()
        ) {
          const roofs = state.platforms.filter((p) => p.kind === "tunnel_roof");
          const minRoofX =
            roofs.length > 0 ? Math.min(...roofs.map((p) => p.x)) : strikeValve.x;
          const maxRoofX =
            roofs.length > 0
              ? Math.max(...roofs.map((p) => p.x + p.w))
              : strikeValve.x;
          const leftExitX = minRoofX - 110;
          const rightExitX = maxRoofX + 110;
          const exitTargetX =
            Math.abs(hCx - leftExitX) <= Math.abs(hCx - rightExitX)
              ? leftExitX
              : rightExitX;
          hIn = moveTowardInput(
            h.x,
            h.y,
            h.w,
            h.h,
            h.onGround,
            exitTargetX,
            deckY,
            8,
            state,
            true,
          );
        } else {
          const nearbyOtherValve = state.valves.find(
            (v) =>
              v.id !== strikeValve.id &&
              Math.hypot(v.x - hCx, v.y - hBot) <= 58,
          );
          const overhead = state.platforms.find(
            (p) =>
              p.y < hBot &&
              p.y >= strikeValve.y - 12 &&
              h.x + h.w > p.x - 2 &&
              h.x < p.x + p.w + 2,
          );
          if (nearbyOtherValve && h.onGround) {
            const leftClear = nearbyOtherValve.x - 68;
            const rightClear = nearbyOtherValve.x + 68;
            const clearX =
              Math.abs(strikeValve.x - leftClear) <=
              Math.abs(strikeValve.x - rightClear)
                ? leftClear
                : rightClear;
            hIn = moveTowardInput(
              h.x,
              h.y,
              h.w,
              h.h,
              h.onGround,
              clearX,
              hBot,
              6,
              state,
              true,
            );
          } else if (overhead && hBot > overhead.y + 4) {
            const leftExit = overhead.x - h.w - 4;
            const rightExit = overhead.x + overhead.w + 4;
            const exitClearOfValves = (ex: number) =>
              !state.valves.some(
                (v) =>
                  v.id !== strikeValve.id &&
                  Math.abs(v.x - ex) <= 60 &&
                  Math.abs(v.y - hBot) <= 60,
              );
            const leftOk = exitClearOfValves(leftExit);
            const rightOk = exitClearOfValves(rightExit);
            const exitX =
              leftOk && !rightOk
                ? leftExit
                : !leftOk && rightOk
                  ? rightExit
                  : Math.abs(hCx - leftExit) <= Math.abs(hCx - rightExit)
                    ? leftExit
                    : rightExit;
            hIn = moveTowardInput(
              h.x,
              h.y,
              h.w,
              h.h,
              h.onGround,
              exitX,
              hBot,
              4,
              state,
              true,
            );
          } else {
            const dx = strikeValve.x - hCx;
            if (Math.abs(dx) > 110) {
              hIn = moveTowardInput(
                h.x,
                h.y,
                h.w,
                h.h,
                h.onGround,
                strikeValve.x,
                hBot,
                10,
                state,
                true,
              );
            } else {
              const needThrust =
                hBot > strikeValve.y - 16 && h.jetpackFuel > 0.02;
              const canSteer = hBot <= strikeValve.y + 20 || !needThrust;
              if (canSteer && Math.abs(dx) > 8) {
                if (dx > 0) hIn.right = true;
                else hIn.left = true;
              }
              hIn.ability2 = needThrust;
            }
          }
        }
      } else {
        const subfloorCoveringRoofs = state.platforms.filter(
          (p) =>
            p.kind === "tunnel_roof" &&
            p.y + p.h < strikeValve.y &&
            p.y + p.h >= deckY - 12,
        );
        const spanningRoofs = subfloorCoveringRoofs.filter(
          (p) => strikeValve.x >= p.x - 16 && strikeValve.x <= p.x + p.w + 16,
        );
        if (
          strikeValve.y > deckY + 12 &&
          hBot <= deckY + 6 &&
          spanningRoofs.length > 0
        ) {
          const minRoofX = Math.min(...subfloorCoveringRoofs.map((p) => p.x));
          const maxRoofX = Math.max(
            ...subfloorCoveringRoofs.map((p) => p.x + p.w),
          );
          const leftGapX = minRoofX - 14;
          const rightGapX = maxRoofX + 14;
          const entranceX =
            Math.abs(hCx - leftGapX) <= Math.abs(hCx - rightGapX)
              ? leftGapX
              : rightGapX;
          hIn = moveTowardInput(
            h.x,
            h.y,
            h.w,
            h.h,
            h.onGround,
            entranceX,
            strikeValve.y,
            4,
            state,
            true,
          );
        } else {
          const inWheelAlcove =
            strikeValve.y > deckY + 12 &&
            hBot > deckY + 12 &&
            Math.abs(hCx - strikeValve.x) <= 36;
          hIn = moveTowardInput(
            h.x,
            h.y,
            h.w,
            h.h,
            h.onGround,
            strikeValve.x,
            strikeValve.y,
            10,
            state,
            !inWheelAlcove,
          );
        }
      }

      state = stepGame(
        state,
        { ...emptyInput(), ...fIn },
        { ...emptyInput(), ...hIn },
        FIXED_DT,
      );

      if (runtime.hp < startHp) {
        hitLanded = true;
      }
    }

    if (!hitLanded) {
      errors.push(
        `Phase ${phaseSpec.phase} (${phaseSpec.strikeMode}) failed to land strike before stagger expired`,
      );
      break;
    }
  }

  // Step a few frames after final hit so exit seal opens smoothly
  state = stepTicks(state, 60);

  if (runtime.hp !== 0) {
    errors.push(`Expected boss hp=0 after playthrough, got ${runtime.hp}`);
  }
  if (runtime.behavior !== "defeated") {
    errors.push(`Expected behavior="defeated", got "${runtime.behavior}"`);
  }
  if (!runtime.gramophoneActive) {
    errors.push("Expected gramophoneActive=true after defeat");
  }
  const expectedBonus = cfg.bonusSunseeds ?? 5;
  if (state.totalSunseeds < initialSunseeds + expectedBonus) {
    errors.push(
      `Expected totalSunseeds >= ${initialSunseeds + expectedBonus}, got ${state.totalSunseeds}`,
    );
  }
  const gateId = cfg.exitSealGateId ?? "boss-exit-seal";
  const exitSealGate = state.brassGates.find((g) => g.id === gateId);
  if (exitSealGate && !exitSealGate.open) {
    errors.push(`Expected exit seal gate "${gateId}" to be open after defeat`);
  }

  return {
    levelId: level.id,
    bossId: cfg.bossId,
    ok: errors.length === 0,
    errors,
    phaseReports,
  };
}
