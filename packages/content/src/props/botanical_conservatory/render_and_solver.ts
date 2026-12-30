import type {
  Canvas2DLike,
  GameState,
  LevelDef,
  OffscreenCanvasLike,
} from "@hamsy/engine";
import { isCardinalDir } from "./optics.js";
import { drawBotanicalWorld } from "./render_draw.js";
import { ensureBotanicalRuntime, getRawBotanicalProps } from "./runtime.js";
import type { BotanicalConservatoryProps } from "./types.js";

export { buildBotanicalSolverEdges } from "./solver.js";

export function renderBotanicalConservatory(
  ctx: Canvas2DLike,
  state: GameState,
  _sprites: Record<string, OffscreenCanvasLike>,
  t: number,
): void {
  const rt = ensureBotanicalRuntime(state);
  if (!rt) return;
  drawBotanicalWorld(ctx, state, rt, t);
}

function checkDims(
  errors: string[],
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
): void {
  const finite = (v: number): boolean => typeof v === "number" && Number.isFinite(v);
  if (!finite(x) || !finite(y)) errors.push(`${label} must have finite x/y`);
  if (!finite(w) || w <= 0 || !finite(h) || h <= 0) {
    errors.push(`${label} must have positive finite w/h dimensions`);
  }
}

export function validateBotanicalConservatory(level: LevelDef): {
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  const props: BotanicalConservatoryProps | null = getRawBotanicalProps(
    level.pluginProps,
  );
  if (!props) return { errors, warnings };
  const seen = new Set<string>();
  const claim = (id: string, label: string): void => {
    if (typeof id !== "string" || id.trim().length === 0) {
      errors.push(`${label} has an empty id`);
      return;
    }
    if (seen.has(id)) errors.push(`Botanical duplicate id "${id}" (${label})`);
    else seen.add(id);
  };

  for (const e of props.sunEmitters ?? []) {
    claim(e.id, "SunEmitter");
    if (!Number.isFinite(e.x) || !Number.isFinite(e.y)) {
      errors.push(`SunEmitter "${e.id}" must have finite x/y`);
    }
    if (!isCardinalDir(e.dir)) {
      errors.push(`SunEmitter "${e.id}" has invalid direction "${String(e.dir)}"`);
    }
    if (e.maxRange !== undefined && (!Number.isFinite(e.maxRange) || e.maxRange <= 0)) {
      errors.push(`SunEmitter "${e.id}" maxRange must be positive`);
    }
  }
  for (const p of props.sunPrisms ?? []) {
    claim(p.id, "SunPrism");
    checkDims(errors, p.x, p.y, p.w, p.h, `SunPrism "${p.id}"`);
    if (!isCardinalDir(p.dir)) {
      errors.push(`SunPrism "${p.id}" has invalid direction "${String(p.dir)}"`);
    }
    if (p.allowedDirs !== undefined) {
      if (!Array.isArray(p.allowedDirs) || p.allowedDirs.length === 0) {
        errors.push(`SunPrism "${p.id}" allowedDirs must be a non-empty array`);
      } else {
        for (const d of p.allowedDirs) {
          if (!isCardinalDir(d)) {
            errors.push(`SunPrism "${p.id}" invalid allowedDirs entry "${String(d)}"`);
          }
        }
        if (isCardinalDir(p.dir) && !p.allowedDirs.includes(p.dir)) {
          errors.push(`SunPrism "${p.id}" initial dir must be in allowedDirs`);
        }
      }
    }
    if (p.role !== undefined && p.role !== "foxy" && p.role !== "both") {
      errors.push(`SunPrism "${p.id}" has invalid role "${String(p.role)}"`);
    }
  }

  const producedSignals = new Set<string>();
  for (const b of props.solarBlooms ?? []) {
    claim(b.id, "SolarBloom");
    checkDims(errors, b.x, b.y, b.w, b.h, `SolarBloom "${b.id}"`);
    if (typeof b.targetId !== "string" || b.targetId.trim().length === 0) {
      errors.push(`SolarBloom "${b.id}" requires a non-empty targetId`);
    } else producedSignals.add(b.targetId);
  }
  for (const n of props.sapNozzles ?? []) {
    claim(n.id, "SapNozzle");
    checkDims(errors, n.x, n.y, n.w, n.h, `SapNozzle "${n.id}"`);
    if (typeof n.targetId !== "string" || n.targetId.trim().length === 0) {
      errors.push(`SapNozzle "${n.id}" requires a non-empty targetId`);
    } else producedSignals.add(n.targetId);
  }

  const consumable = new Set<string>([
    ...producedSignals,
    ...level.valves.map((v) => v.id),
    ...level.plates.map((p) => p.id),
  ]);
  for (const pad of props.sapPads ?? []) {
    claim(pad.id, "SapPad");
    checkDims(errors, pad.x, pad.y, pad.w, pad.h, `SapPad "${pad.id}"`);
    if (!Number.isFinite(pad.bounceVy) || pad.bounceVy >= 0) {
      errors.push(`SapPad "${pad.id}" bounceVy must be a negative finite number`);
    }
    if (pad.boostVx !== undefined && !Number.isFinite(pad.boostVx)) {
      errors.push(`SapPad "${pad.id}" boostVx must be finite`);
    }
    for (const ctrl of pad.controlledBy ?? []) {
      if (!consumable.has(ctrl)) {
        errors.push(
          `SapPad "${pad.id}" controlledBy references unknown signal/mechanism "${ctrl}"`,
        );
      }
    }
  }

  const consumed = new Set<string>();
  const scan = (ids: string[] | undefined): void => {
    for (const id of ids ?? []) if (producedSignals.has(id)) consumed.add(id);
  };
  for (const g of level.brassGates) scan(g.controlledBy);
  for (const b of level.gearBridges) scan(b.controlledBy);
  for (const r of level.birdRopes) scan(r.unlockedBy);
  for (const pad of props.sapPads ?? []) scan(pad.controlledBy);
  for (const id of producedSignals) {
    if (!consumed.has(id)) {
      warnings.push(`Botanical signal "${id}" is not referenced by any gate/bridge/rope/sapPad`);
    }
  }
  return { errors, warnings };
}
