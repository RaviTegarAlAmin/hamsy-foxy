import type { GameState, Rect } from "../types.js";
import { getBossBlueprint } from "./registry.js";
import type {
  BossPhaseBlueprint,
  BossRuntimeState,
  BossStagePropConfig,
} from "./types.js";

export interface BossExposeResult {
  exposed: boolean;
  lockX?: number;
  lockY?: number;
  padId?: string;
}

export interface BossStrikeResult {
  struck: boolean;
  x?: number;
  y?: number;
  valveId?: string;
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function getArenaFloorY(
  state: GameState,
  config: BossStagePropConfig,
  cx: number,
  minTopY: number,
  bossW = 56,
): number {
  let bestY = config.arenaBounds.y + config.arenaBounds.h;
  const left = cx - bossW / 2;
  const right = cx + bossW / 2;
  for (const p of state.platforms) {
    if (p.y >= minTopY && p.x + p.w > left && p.x < right) {
      if (p.y < bestY) bestY = p.y;
    }
  }
  return bestY;
}

export function evaluateBossExpose(
  state: GameState,
  runtime: BossRuntimeState,
  config: BossStagePropConfig,
  phaseSpec: BossPhaseBlueprint,
): BossExposeResult {
  if (
    runtime.behavior === "stagger_fall" ||
    runtime.behavior === "vulnerable" ||
    runtime.behavior === "defeated" ||
    runtime.behavior === "phase_transition" ||
    runtime.behavior === "intro"
  ) {
    return { exposed: false };
  }

  const bp = getBossBlueprint(runtime.bossId);
  const hitbox = bp?.hitboxSize ?? { w: 68, h: 74 };
  const bossCx = runtime.x + hitbox.w / 2;
  const bossBox: Rect = {
    x: runtime.x,
    y: runtime.y,
    w: hitbox.w,
    h: hitbox.h,
  };

  if (phaseSpec.exposeMode === "decoy_anvil") {
    if (!state.decoy) return { exposed: false };
    const decoyCx = state.decoy.x + 8;
    const decoyCy = state.decoy.y + 9;

    for (const c of config.contraptions) {
      if (c.kind !== "anvil_pad") continue;
      const padCx = c.x + c.w / 2;
      if (
        Math.abs(decoyCx - padCx) > c.w / 2 + 28 ||
        Math.abs(decoyCy - c.y) > 44
      ) {
        continue;
      }

      const anvilZone: Rect = {
        x: c.x - 8,
        y: c.y - 16,
        w: c.w + 16,
        h: c.h + 24,
      };
      const divingIntoPad =
        runtime.behavior === "attack" && rectsOverlap(bossBox, anvilZone);

      if (divingIntoPad) {
        return {
          exposed: true,
          lockX: padCx - hitbox.w / 2,
          lockY: c.y,
          padId: c.id,
        };
      }
    }
    return { exposed: false };
  }

  if (phaseSpec.exposeMode === "bird_counterweight") {
    const f = state.foxy;
    const foxyFromSwing =
      f.swingRopeId !== null || (!f.onGround && f.swingCooldown > 0);
    if (!foxyFromSwing) return { exposed: false };

    const activeRope = f.swingRopeId
      ? state.birdRopes.find((r) => r.id === f.swingRopeId)
      : undefined;

    for (const c of config.contraptions) {
      if (c.kind !== "counterweight_latch") continue;
      if (
        c.ropeIds &&
        c.ropeIds.length > 0 &&
        f.swingRopeId !== null &&
        !c.ropeIds.includes(f.swingRopeId)
      ) {
        continue;
      }

      let hitLatch = rectsOverlap(f, c);
      if (!hitLatch && activeRope) {
        const handX = f.x + f.w / 2;
        const handY = f.y + 16;
        for (const frac of [0.25, 0.5, 0.75, 1]) {
          const sx = activeRope.x + (handX - activeRope.x) * frac;
          const sy = activeRope.y + (handY - activeRope.y) * frac;
          if (rectsOverlap({ x: sx - 8, y: sy - 8, w: 16, h: 16 }, c)) {
            hitLatch = true;
            break;
          }
        }
      }

      if (hitLatch) {
        const rawLockX = c.x + c.w / 2 - hitbox.w / 2;
        const lockX = Math.max(
          config.arenaBounds.x + 16,
          Math.min(
            config.arenaBounds.x + config.arenaBounds.w - hitbox.w - 16,
            rawLockX,
          ),
        );
        const lockY = getArenaFloorY(
          state,
          config,
          lockX + hitbox.w / 2,
          c.y + c.h,
          hitbox.w,
        );
        return {
          exposed: true,
          lockX,
          lockY,
          padId: c.id,
        };
      }
    }
    return { exposed: false };
  }

  if (phaseSpec.exposeMode === "condenser_grounding") {
    for (const c of config.contraptions) {
      if (c.kind !== "condenser_pad") continue;
      const plate = state.plates.find((p) => p.id === c.plateId);
      if (!plate || !plate.pressed) continue;

      const padCx = c.x + c.w / 2;
      if (Math.abs(bossCx - padCx) <= 210) {
        return {
          exposed: true,
          lockX: padCx - hitbox.w / 2,
          lockY: c.y,
          padId: c.id,
        };
      }
    }
    return { exposed: false };
  }

  return { exposed: false };
}

export function evaluateBossStrike(
  state: GameState,
  runtime: BossRuntimeState,
  config: BossStagePropConfig,
  phaseSpec: BossPhaseBlueprint,
  _dt: number,
): BossStrikeResult {
  const strikeTriggers = config.contraptions.filter(
    (c): c is Extract<BossContraptionSpecType, { kind: "strike_trigger" }> =>
      c.kind === "strike_trigger",
  );

  if (runtime.behavior !== "vulnerable") {
    for (const st of strikeTriggers) {
      const v = state.valves.find((x) => x.id === st.valveId);
      if (v) {
        v.activated = false;
        v.progress = 0;
      }
    }
    return { struck: false };
  }

  for (const st of strikeTriggers) {
    const v = state.valves.find((x) => x.id === st.valveId);
    if (!v) continue;

    if (st.strikeMode !== phaseSpec.strikeMode) {
      v.activated = false;
      v.progress = 0;
      continue;
    }

    if (!v.activated) continue;

    if (phaseSpec.strikeMode === "condenser_clamp") {
      const condenserPads = config.contraptions.filter(
        (c): c is Extract<BossContraptionSpecType, { kind: "condenser_pad" }> =>
          c.kind === "condenser_pad",
      );
      const anyPlatePressed =
        condenserPads.length === 0 ||
        condenserPads.some((pad) =>
          Boolean(state.plates.find((p) => p.id === pad.plateId)?.pressed),
        );
      if (!anyPlatePressed) {
        v.activated = false;
        v.progress = 0;
        return { struck: false };
      }
    }

    v.activated = false;
    v.progress = 0;
    return {
      struck: true,
      x: v.x,
      y: v.y,
      valveId: v.id,
    };
  }

  return { struck: false };
}

type BossContraptionSpecType = BossStagePropConfig["contraptions"][number];
