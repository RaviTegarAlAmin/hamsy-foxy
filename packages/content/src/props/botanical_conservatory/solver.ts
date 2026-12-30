import {
  FOXY_H,
  FOXY_W,
  HAMSY_H,
  HAMSY_W,
  simulateBodyTrajectory,
  type KinematicEnvelope,
  type LevelDef,
  type NavEdge,
  type NavSurface,
  type Rect,
} from "@hamsy/engine";
import {
  getBotanicalTargetSignalIds,
  isCardinalDir,
  traceSunBeams,
} from "./optics.js";
import {
  collectLevelOpticalSolids,
  getRawBotanicalProps,
  NOZZLE_INTERACT_MARGIN,
  PRISM_INTERACT_MARGIN,
} from "./runtime.js";
import type {
  BotanicalConservatoryProps,
  CardinalDir,
  SunPrismSpec,
} from "./types.js";

const ALL_DIRS: CardinalDir[] = ["up", "right", "down", "left"];

function initialPrismDirs(
  props: BotanicalConservatoryProps,
): Record<string, CardinalDir> {
  const dirs: Record<string, CardinalDir> = {};
  for (const prism of props.sunPrisms ?? []) {
    if (isCardinalDir(prism.dir)) dirs[prism.id] = prism.dir;
  }
  return dirs;
}

export function getInitialBotanicalSignalIds(level: LevelDef): string[] {
  const props = getRawBotanicalProps(level.pluginProps);
  if (!props) return [];
  const optics = traceSunBeams(
    props,
    initialPrismDirs(props),
    collectLevelOpticalSolids(level),
  );
  const lit = new Set(optics.litBloomIds);
  const targets = new Set<string>();
  for (const bloom of props.solarBlooms ?? []) {
    if (lit.has(bloom.id) && bloom.targetId) targets.add(bloom.targetId);
  }
  return [...targets];
}

export function getBotanicalSignalIds(level: LevelDef): string[] {
  const props = getRawBotanicalProps(level.pluginProps);
  if (!props) return [];
  return getBotanicalTargetSignalIds(props);
}

function heroCanUseProp(
  surface: NavSurface,
  prop: Rect,
  bodyW: number,
  bodyH: number,
  margin: number,
): boolean {
  if (surface.w < bodyW - 0.5) return false;
  const heroTop = surface.topY - bodyH;
  const heroBottom = surface.topY;
  const vertOk =
    heroTop - margin < prop.y + prop.h && heroBottom + margin > prop.y;
  if (!vertOk) return false;
  const minX = surface.x;
  const maxX = surface.x + surface.w - bodyW;
  const touchMin = prop.x - bodyW - margin;
  const touchMax = prop.x + prop.w + margin;
  return Math.max(minX, touchMin) < Math.min(maxX, touchMax);
}

function prismLightingTargets(
  props: BotanicalConservatoryProps,
  prism: SunPrismSpec,
  initialDirs: Record<string, CardinalDir>,
  solids: Rect[],
  initialTargets: Set<string>,
): string[] {
  const bloomById = new Map((props.solarBlooms ?? []).map((b) => [b.id, b]));
  const allowed = (
    prism.allowedDirs && prism.allowedDirs.length > 0
      ? prism.allowedDirs
      : ALL_DIRS
  ).filter(isCardinalDir);
  const targets = new Set<string>();
  for (const dir of allowed) {
    const dirs = { ...initialDirs, [prism.id]: dir };
    const optics = traceSunBeams(props, dirs, solids);
    for (const bloomId of optics.litBloomIds) {
      const targetId = bloomById.get(bloomId)?.targetId;
      if (targetId && !initialTargets.has(targetId)) targets.add(targetId);
    }
  }
  return [...targets];
}

function buildSwitchEdges(
  props: BotanicalConservatoryProps,
  level: LevelDef,
  surfaces: NavSurface[],
  edges: NavEdge[],
  seen: Set<string>,
): void {
  const solids = collectLevelOpticalSolids(level);
  const initialDirs = initialPrismDirs(props);
  const initialOptics = traceSunBeams(props, initialDirs, solids);
  const initialLit = new Set(initialOptics.litBloomIds);
  const initialTargets = new Set<string>();
  for (const bloom of props.solarBlooms ?? []) {
    if (initialLit.has(bloom.id) && bloom.targetId) initialTargets.add(bloom.targetId);
  }

  const push = (edge: NavEdge): void => {
    const key = `${edge.role}|${edge.kind}|${edge.fromId}|${edge.toId}|${edge.detail}|${edge.unlocksSignalId ?? edge.requiresMechanismId ?? ""}`;
    if (seen.has(key)) return;
    seen.add(key);
    edges.push(edge);
  };

  // 1. Foxy rotates a sunPrism to illuminate a solarBloom -> sets targetId signal.
  for (const prism of props.sunPrisms ?? []) {
    const targets = prismLightingTargets(
      props,
      prism,
      initialDirs,
      solids,
      initialTargets,
    );
    if (targets.length === 0) continue;
    for (const surf of surfaces) {
      if (!heroCanUseProp(surf, prism, FOXY_W, FOXY_H, PRISM_INTERACT_MARGIN)) {
        continue;
      }
      for (const targetId of targets) {
        push({
          fromId: surf.id,
          toId: surf.id,
          role: "foxy",
          kind: "rotate_prism",
          detail: prism.id,
          unlocksSignalId: targetId,
          cost: 0.45,
        });
      }
    }
  }

  // 2. Hamsy activates a sapNozzle -> pressurizes linked signal (sapPads/gates/bridges).
  for (const nozzle of props.sapNozzles ?? []) {
    if (!nozzle.targetId) continue;
    for (const surf of surfaces) {
      if (!heroCanUseProp(surf, nozzle, HAMSY_W, HAMSY_H, NOZZLE_INTERACT_MARGIN)) {
        continue;
      }
      push({
        fromId: surf.id,
        toId: surf.id,
        role: "hamsy",
        kind: "activate_sap_nozzle",
        detail: nozzle.id,
        unlocksSignalId: nozzle.targetId,
        cost: 0.45,
      });
    }
  }
}

function buildSapPadEdges(
  props: BotanicalConservatoryProps,
  level: LevelDef,
  surfaces: NavSurface[],
  foxyEnv: KinematicEnvelope,
  hamsyEnv: KinematicEnvelope,
  edges: NavEdge[],
  seen: Set<string>,
): void {
  for (const pad of props.sapPads ?? []) {
    const ctrls = pad.controlledBy ?? [];
    let reqs: Array<string | undefined>;
    if (ctrls.length === 0) {
      if (pad.defaultActive === false) continue;
      reqs = [undefined];
    } else {
      reqs = ctrls.filter((c) => typeof c === "string" && c.length > 0);
    }
    if (reqs.length === 0) continue;
    if (typeof pad.bounceVy !== "number" || pad.bounceVy >= 0) continue;

    const padBottomY = pad.y + pad.h;
    const fromSurfs = surfaces.filter(
      (s) =>
        s.x < pad.x + pad.w &&
        s.x + s.w > pad.x &&
        Math.abs(s.topY - padBottomY) <= 18,
    );
    if (fromSurfs.length === 0) continue;

    for (const fromSurf of fromSurfs) {
      for (const role of ["foxy", "hamsy"] as const) {
        const w = role === "foxy" ? FOXY_W : HAMSY_W;
        const h = role === "foxy" ? FOXY_H : HAMSY_H;
        const env = role === "foxy" ? foxyEnv : hamsyEnv;
        const inset = 2;
        const candidateXs = [
          pad.x + inset - w / 2,
          pad.x + pad.w - inset - w / 2,
        ];
        for (const startX of candidateXs) {
          const centerX = startX + w / 2;
          if (
            centerX < fromSurf.x - 0.5 ||
            centerX > fromSurf.x + fromSurf.w + 0.5
          ) {
            continue;
          }
          for (const targetSurf of surfaces) {
            if (targetSurf.id === fromSurf.id) continue;
            const isHigher = targetSurf.topY < fromSurf.topY - 8;
            const gap = Math.max(
              0,
              Math.max(fromSurf.x, targetSurf.x) -
                Math.min(fromSurf.x + fromSurf.w, targetSurf.x + targetSurf.w),
            );
            if (!isHigher && gap < 24) continue;
            const dir =
              targetSurf.x + targetSurf.w / 2 >= centerX ? 1 : -1;
            const res = simulateBodyTrajectory(level, {
              startX,
              startY: padBottomY - h,
              w,
              h,
              vx: pad.boostVx ?? 0,
              vy: pad.bounceVy,
              target: {
                x: targetSurf.x,
                w: targetSurf.w,
                topY: targetSurf.topY,
              },
              who: role,
              steerVx: dir * env.runSpeed,
              maxFrames: 240,
              minLandingOverlap: Math.min(8, Math.max(2, targetSurf.w * 0.4)),
            });
            if (!res.reached) continue;
            for (const reqId of reqs) {
              let requiresMechanismId = reqId;
              if (res.gateId) {
                if (reqId && reqId !== res.gateId) continue;
                requiresMechanismId = res.gateId;
              }
              const key = `${role}|sap_bounce|${fromSurf.id}|${targetSurf.id}|${pad.id}|${requiresMechanismId ?? ""}`;
              if (seen.has(key)) continue;
              seen.add(key);
              edges.push({
                fromId: fromSurf.id,
                toId: targetSurf.id,
                role,
                kind: "sap_bounce",
                requiresMechanismId,
                detail: pad.id,
                cost: 1.6,
              });
            }
          }
        }
      }
    }
  }
}

export function buildBotanicalSolverEdges(
  level: LevelDef,
  surfaces: NavSurface[],
  foxyEnv: KinematicEnvelope,
  hamsyEnv: KinematicEnvelope,
): NavEdge[] {
  const props = getRawBotanicalProps(level.pluginProps);
  if (!props) return [];
  const edges: NavEdge[] = [];
  const seen = new Set<string>();
  buildSwitchEdges(props, level, surfaces, edges, seen);
  buildSapPadEdges(props, level, surfaces, foxyEnv, hamsyEnv, edges, seen);
  return edges;
}
