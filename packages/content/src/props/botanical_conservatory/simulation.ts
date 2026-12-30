import type {
  CharacterId,
  GameState,
  MechanicPluginStepContext,
  Rect,
} from "@hamsy/engine";
import { traceSunBeams } from "./optics.js";
import {
  collectStateOpticalSolids,
  computePadActive,
  controlActive,
  ensureBotanicalRuntime,
  heroTouchesProp,
  NOZZLE_INTERACT_MARGIN,
  PRISM_INTERACT_MARGIN,
  SAP_BOUNCE_COOLDOWN_SEC,
} from "./runtime.js";
import type {
  BotanicalRuntimeState,
  CardinalDir,
  SunPrismSpec,
} from "./types.js";

const PRISM_ROTATE_COOLDOWN_SEC = 0.18;
const DEFAULT_PRISM_CYCLE: CardinalDir[] = ["up", "right", "down", "left"];

function cyclePrismDir(spec: SunPrismSpec, current: CardinalDir): CardinalDir {
  const choices =
    spec.allowedDirs && spec.allowedDirs.length > 0
      ? spec.allowedDirs
      : DEFAULT_PRISM_CYCLE;
  const idx = choices.indexOf(current);
  if (idx < 0) return choices[0];
  return choices[(idx + 1) % choices.length];
}

function tryRotatePrism(
  rt: BotanicalRuntimeState,
  hero: Rect,
  who: CharacterId,
  ctx: MechanicPluginStepContext,
): boolean {
  let best: SunPrismSpec | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const prism of rt.sunPrisms) {
    if (who === "hamsy" && prism.role !== "both") continue;
    if (!heroTouchesProp(hero, prism, PRISM_INTERACT_MARGIN)) continue;
    const dx = hero.x + hero.w / 2 - (prism.x + prism.w / 2);
    const dy = hero.y + hero.h / 2 - (prism.y + prism.h / 2);
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) {
      best = prism;
      bestDist = dist;
    }
  }
  if (!best) return false;
  const current = rt.prismDirs[best.id] ?? best.dir;
  rt.prismDirs[best.id] = cyclePrismDir(best, current);
  rt.prismCooldown = PRISM_ROTATE_COOLDOWN_SEC;
  ctx.emitParticles(
    best.x + best.w / 2,
    best.y + best.h / 2,
    6,
    "#ffe27a",
    65,
    -35,
  );
  return true;
}

function updateSignalDrivenMechanisms(
  state: GameState,
  rt: BotanicalRuntimeState,
  dt: number,
): void {
  const owned = new Set<string>();
  for (const bloom of rt.solarBlooms) owned.add(bloom.targetId);
  for (const nozzle of rt.sapNozzles) owned.add(nozzle.targetId);
  const anim = Math.min(1, dt * 7);

  for (const g of state.brassGates) {
    if (!g.controlledBy.some((id) => owned.has(id))) continue;
    const open = g.requireAll
      ? g.controlledBy.every((id) => controlActive(state, rt, id))
      : g.controlledBy.some((id) => controlActive(state, rt, id));
    g.open = open;
    g.openProgress += ((open ? 1 : 0) - g.openProgress) * anim;
  }
  for (const b of state.gearBridges) {
    if (!b.controlledBy.some((id) => owned.has(id))) continue;
    const extended =
      b.defaultExtended ||
      b.controlledBy.some((id) => controlActive(state, rt, id));
    b.extended = extended;
    b.progress += ((extended ? 1 : 0) - b.progress) * anim;
  }
  for (const r of state.birdRopes) {
    if (!r.unlockedBy?.some((id) => owned.has(id))) continue;
    r.unlocked = r.unlockedBy.some((id) => controlActive(state, rt, id));
  }
}

/** Deterministic 60Hz simulation for Sun-Prism optics and Bounce-Sap mechanics. */
export function stepBotanicalConservatory(
  ctx: MechanicPluginStepContext,
): void {
  const { state, foxyIn, hamsyIn, dt } = ctx;
  const rt = ensureBotanicalRuntime(state);
  if (!rt) return;

  rt.prismCooldown = Math.max(0, rt.prismCooldown - dt);
  rt.sapCooldowns.foxy = Math.max(0, rt.sapCooldowns.foxy - dt);
  rt.sapCooldowns.hamsy = Math.max(0, rt.sapCooldowns.hamsy - dt);

  const foxyPressed =
    Boolean(foxyIn.ability2) &&
    !rt.foxyAbility2Held &&
    rt.prismCooldown <= 0;
  const hamsyPressed =
    Boolean(hamsyIn.ability2) &&
    !rt.hamsyAbility2Held &&
    rt.prismCooldown <= 0;
  if (foxyPressed) tryRotatePrism(rt, state.foxy, "foxy", ctx);
  if (hamsyPressed && rt.prismCooldown <= 0) {
    tryRotatePrism(rt, state.hamsy, "hamsy", ctx);
  }
  rt.foxyAbility2Held = Boolean(foxyIn.ability2);
  rt.hamsyAbility2Held = Boolean(hamsyIn.ability2);

  // Sun-Prism optics: cast beams, update bloom latches and signals.
  const optics = traceSunBeams(
    rt,
    rt.prismDirs,
    collectStateOpticalSolids(state),
  );
  rt.beams = optics.beams;
  const litIds = new Set(optics.litBloomIds);
  for (const rb of rt.blooms) {
    const spec = rt.solarBlooms.find((b) => b.id === rb.id);
    if (!spec) continue;
    const litNow = litIds.has(spec.id);
    if (litNow && spec.latch) rb.latched = true;
    rb.lit = litNow || rb.latched;
  }

  // Bounce-Sap nozzles: Hamsy-exclusive (ability2 / wrench or rolling over valve).
  for (let i = 0; i < rt.sapNozzles.length; i += 1) {
    const spec = rt.sapNozzles[i];
    const rn = rt.nozzles[i];
    if (!rn) continue;
    const touching = heroTouchesProp(
      state.hamsy,
      spec,
      NOZZLE_INTERACT_MARGIN,
    );
    const interacting =
      touching &&
      (Boolean(hamsyIn.ability2) || state.hamsy.rolling || state.hamsy.wrenching);
    if (spec.latch === false) {
      rn.activated = interacting;
    } else if (interacting && !rn.activated) {
      rn.activated = true;
      ctx.emitParticles(
        spec.x + spec.w / 2,
        spec.y + spec.h / 2,
        8,
        "#f2b84b",
        70,
        -45,
      );
    }
  }

  // Consolidate all plugin-driven signals.
  const signals: Record<string, boolean> = {};
  for (const rb of rt.blooms) {
    const spec = rt.solarBlooms.find((b) => b.id === rb.id);
    if (spec && rb.lit) signals[spec.targetId] = true;
  }
  for (let i = 0; i < rt.nozzles.length; i += 1) {
    const spec = rt.sapNozzles[i];
    if (spec && rt.nozzles[i]?.activated) signals[spec.targetId] = true;
  }
  rt.signals = signals;

  updateSignalDrivenMechanisms(state, rt, dt);

  // Elastic amber sap pads: deterministic vy/vx launch with per-hero cooldown.
  for (const pad of rt.sapPads) {
    if (!computePadActive(state, rt, pad)) continue;
    const heroes: Array<
      [
        CharacterId,
        Rect & {
          vx: number;
          vy: number;
          onGround: boolean;
          jumpRising: boolean;
        },
      ]
    > = [
      ["foxy", state.foxy],
      ["hamsy", state.hamsy],
    ];
    for (const [who, hero] of heroes) {
      if (rt.sapCooldowns[who] > 0) continue;
      const cx = hero.x + hero.w / 2;
      if (cx < pad.x || cx > pad.x + pad.w) continue;
      const bottom = hero.y + hero.h;
      const padBottom = pad.y + pad.h;
      if (bottom < padBottom - 10 || bottom > padBottom + 12) {
        continue;
      }
      if (hero.vy < -10) continue;
      hero.vy = pad.bounceVy;
      hero.vx = pad.boostVx ?? 0;
      hero.onGround = false;
      hero.jumpRising = false;
      rt.sapCooldowns[who] = SAP_BOUNCE_COOLDOWN_SEC;
      ctx.emitParticles(cx, pad.y, 10, "#ffb84d", 110, -90);
    }
  }
}
