import type { GameState, LevelDef, Rect } from "@hamsy/engine";
import { isCardinalDir } from "./optics.js";
import type {
  BotanicalConservatoryProps,
  BotanicalRuntimeState,
  CardinalDir,
  SapPadSpec,
} from "./types.js";

export const PRISM_INTERACT_MARGIN = 22;
export const NOZZLE_INTERACT_MARGIN = 14;
export const SAP_BOUNCE_COOLDOWN_SEC = 0.2;

export function getRawBotanicalProps(
  source: Record<string, unknown> | undefined,
): BotanicalConservatoryProps | null {
  if (!source) return null;
  const raw = source.botanical;
  if (!raw || typeof raw !== "object") return null;
  return raw as BotanicalConservatoryProps;
}

export function heroTouchesProp(
  hero: Rect,
  prop: Rect,
  margin: number,
): boolean {
  return (
    hero.x + hero.w + margin > prop.x &&
    hero.x - margin < prop.x + prop.w &&
    hero.y + hero.h + margin > prop.y &&
    hero.y - margin < prop.y + prop.h
  );
}

export function ensureBotanicalRuntime(
  state: GameState,
): BotanicalRuntimeState | null {
  const raw = getRawBotanicalProps(state.pluginState);
  if (!raw) return null;
  const candidate = raw as unknown as Partial<BotanicalRuntimeState>;
  if (
    Array.isArray(candidate.beams) &&
    Array.isArray(candidate.blooms) &&
    Array.isArray(candidate.nozzles) &&
    candidate.prismDirs &&
    candidate.signals &&
    candidate.sapCooldowns
  ) {
    return raw as unknown as BotanicalRuntimeState;
  }
  const sunEmitters = raw.sunEmitters ?? [];
  const sunPrisms = raw.sunPrisms ?? [];
  const solarBlooms = raw.solarBlooms ?? [];
  const sapNozzles = raw.sapNozzles ?? [];
  const sapPads = raw.sapPads ?? [];
  const prismDirs: Record<string, CardinalDir> = {};
  for (const prism of sunPrisms) {
    prismDirs[prism.id] = isCardinalDir(prism.dir) ? prism.dir : "right";
  }
  const runtime: BotanicalRuntimeState = {
    sunEmitters,
    sunPrisms,
    solarBlooms,
    sapNozzles,
    sapPads,
    prismDirs,
    beams: [],
    blooms: solarBlooms.map((b) => ({
      id: b.id,
      targetId: b.targetId,
      lit: false,
      latched: false,
    })),
    nozzles: sapNozzles.map((n) => ({
      id: n.id,
      targetId: n.targetId,
      activated: false,
    })),
    signals: {},
    foxyAbility2Held: false,
    hamsyAbility2Held: false,
    prismCooldown: 0,
    sapCooldowns: { foxy: 0, hamsy: 0 },
  };
  state.pluginState = { ...(state.pluginState ?? {}), botanical: runtime };
  return runtime;
}

export function isBotanicalSignalId(state: GameState, id: string): boolean {
  const rt = ensureBotanicalRuntime(state);
  if (!rt) return false;
  return (
    rt.blooms.some((b) => b.targetId === id) ||
    rt.nozzles.some((n) => n.targetId === id)
  );
}

export function isBotanicalSignalActive(
  state: GameState,
  id: string,
): boolean {
  const rt = ensureBotanicalRuntime(state);
  if (!rt) return false;
  return rt.signals[id] === true;
}

export function collectLevelOpticalSolids(level: LevelDef): Rect[] {
  const solids: Rect[] = level.platforms.map((p) => ({
    x: p.x,
    y: p.y,
    w: p.w,
    h: p.h,
  }));
  for (const g of level.brassGates) {
    solids.push({ x: g.x, y: g.y, w: g.w, h: g.h });
  }
  for (const b of level.gearBridges) {
    if (b.defaultExtended) solids.push({ x: b.x, y: b.y, w: b.w, h: b.h });
  }
  return solids;
}

export function collectStateOpticalSolids(state: GameState): Rect[] {
  const solids: Rect[] = state.platforms.map((p) => ({
    x: p.x,
    y: p.y,
    w: p.w,
    h: p.h,
  }));
  for (const g of state.brassGates) {
    if (g.openProgress < 0.7) {
      const h = g.h * Math.max(0, 1 - g.openProgress);
      if (h > 1) solids.push({ x: g.x, y: g.y, w: g.w, h });
    }
  }
  for (const b of state.gearBridges) {
    if (b.progress > 0.55) {
      solids.push({ x: b.x, y: b.y, w: b.w, h: b.h });
    }
  }
  return solids;
}

export function controlActive(
  state: GameState,
  rt: BotanicalRuntimeState,
  id: string,
): boolean {
  if (rt.signals[id] === true) return true;
  const v = state.valves.find((valve) => valve.id === id);
  if (v?.activated) return true;
  const p = state.plates.find((plate) => plate.id === id);
  return Boolean(p?.pressed);
}

export function computePadActive(
  state: GameState,
  rt: BotanicalRuntimeState,
  pad: SapPadSpec,
): boolean {
  const ctrls = pad.controlledBy ?? [];
  if (ctrls.length === 0) return pad.defaultActive !== false;
  return ctrls.some((id) => controlActive(state, rt, id));
}

export function isBotanicalPadActive(state: GameState, padId: string): boolean {
  const rt = ensureBotanicalRuntime(state);
  if (!rt) return false;
  const pad = rt.sapPads.find((p) => p.id === padId);
  if (!pad) return false;
  return computePadActive(state, rt, pad);
}
