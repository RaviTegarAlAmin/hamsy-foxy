import {
  FOXY_H,
  FOXY_W,
  HAMSY_H,
  HAMSY_W,
  getMechanicPlugins,
  type LevelDef,
  type NavEdge,
  type PluginMechanismKey,
  type SolverReport,
  type SolverStepTrace,
} from "@hamsy/engine";
import {
  checkHeadroomClearance,
  validateLockAndKeyGraph,
} from "./kinematics.js";
import {
  buildTraversalGraph,
  createMechanismEvaluator,
  findSpawnSurfaceIndex,
  getPluginInitialSignalIds,
  getPluginSignalIds,
  MinHeap,
} from "./graph.js";
import { assembleSolverReport, runAntiBypassChecks } from "./solver_verify.js";
import { discretizeLevelSurfaces, rectsOverlap } from "./surfaces.js";

const MAX_SOLVER_STATES = 150_000;

/**
 * Runs a coupled 2-player Lock-and-Key Dijkstra search over
 * `(foxySurfIdx, hamsySurfIdx, unlockedValveMask, hasFuelNut)` from spawn to the 2P Exit Gate,
 * alongside Headroom Clearance, Lock-and-Key Dependency validation, and Anti-Bypass Negative Proofs.
 */
export function solveCoopLevel(level: LevelDef): SolverReport {
  const surfaces = discretizeLevelSurfaces(level);
  const edges = buildTraversalGraph(level, surfaces);
  const clearanceViolations = checkHeadroomClearance(level);
  const dependencyReport = validateLockAndKeyGraph(level);
  const errors: string[] = [];

  const surfaceIdxById = new Map<string, number>();
  for (let i = 0; i < surfaces.length; i += 1) {
    surfaceIdxById.set(surfaces[i].id, i);
  }

  const foxyAdj: NavEdge[][] = surfaces.map(() => []);
  const hamsyAdj: NavEdge[][] = surfaces.map(() => []);
  for (const e of edges) {
    const fromIdx = surfaceIdxById.get(e.fromId);
    if (fromIdx === undefined) continue;
    if (e.role === "foxy") foxyAdj[fromIdx].push(e);
    else hamsyAdj[fromIdx].push(e);
  }

  const valveIndexById = new Map<string, number>();
  for (let i = 0; i < level.valves.length; i += 1) {
    valveIndexById.set(level.valves[i].id, i);
  }
  const pluginKeys: PluginMechanismKey[] = getMechanicPlugins().flatMap(
    (plugin) => plugin.getMechanismKeys?.(level) ?? [],
  );
  const pluginKeyById = new Map<string, { bit: number; key: PluginMechanismKey }>();
  const extraKeyIds: string[] = [];
  for (const pk of pluginKeys) {
    if (valveIndexById.has(pk.id) || pluginKeyById.has(pk.id)) continue;
    const bit = level.valves.length + extraKeyIds.length;
    extraKeyIds.push(pk.id);
    pluginKeyById.set(pk.id, { bit, key: pk });
  }
  const signalIds = getPluginSignalIds(level);
  const initialSignalIds = getPluginInitialSignalIds(level);
  const signalIndexById = new Map<string, number>();
  for (let i = 0; i < signalIds.length; i += 1) {
    signalIndexById.set(signalIds[i], i);
  }
  const { computeActiveKeys, isConditionSatisfied } = createMechanismEvaluator(
    level,
    surfaces,
    extraKeyIds,
    signalIds,
    initialSignalIds,
  );

  const exitBlockingGates = level.brassGates.filter((g) =>
    rectsOverlap(g, level.exitGate),
  );

  const foxyStartIdx = findSpawnSurfaceIndex(
    surfaces,
    level.spawnFoxy.x,
    level.spawnFoxy.y,
    FOXY_W,
    FOXY_H,
  );
  const hamsyStartIdx = findSpawnSurfaceIndex(
    surfaces,
    level.spawnHamsy.x,
    level.spawnHamsy.y,
    HAMSY_W,
    HAMSY_H,
  );

  const antiBypassChecks = runAntiBypassChecks(
    level,
    surfaces,
    edges,
    foxyAdj,
    surfaceIdxById,
    foxyStartIdx,
  );

  if (foxyStartIdx < 0) {
    errors.push("Could not locate walkable spawn surface beneath Foxy");
  }
  if (hamsyStartIdx < 0) {
    errors.push("Could not locate walkable spawn surface beneath Hamsy");
  }
  if (level.valves.length + extraKeyIds.length > 30) {
    errors.push("Level exceeds solver bitmask limit of 30 keys");
  }
  if (signalIds.length > 30) {
    errors.push("Level exceeds solver bitmask limit of 30 plugin signals");
  }

  if (errors.length > 0) {
    return {
      levelId: level.id,
      solvable: false,
      surfacesCount: surfaces.length,
      edgesCount: edges.length,
      exploredStates: 0,
      path: [],
      clearanceViolations,
      dependencyReport,
      antiBypassChecks,
      errors,
    };
  }

  // Coupled 2P Dijkstra Search
  const makeKey = (
    fIdx: number,
    hIdx: number,
    vMask: number,
    sMask: number,
    fuel: 0 | 1,
  ): string => `${fIdx}|${hIdx}|${vMask}|${sMask}|${fuel}`;

  const startKey = makeKey(foxyStartIdx, hamsyStartIdx, 0, 0, 0);
  const dist = new Map<string, number>([[startKey, 0]]);
  const parent = new Map<string, { prevKey: string; step: SolverStepTrace }>();
  const heap = new MinHeap();
  heap.push({
    cost: 0,
    fIdx: foxyStartIdx,
    hIdx: hamsyStartIdx,
    vMask: 0,
    sMask: 0,
    fuel: 0,
    key: startKey,
  });

  let exploredStates = 0;
  let goalKey: string | null = null;

  const tryRelax = (
    fromKey: string,
    newCost: number,
    nfIdx: number,
    nhIdx: number,
    nvMask: number,
    nsMask: number,
    nfuel: 0 | 1,
    step: SolverStepTrace,
  ): void => {
    const nextKey = makeKey(nfIdx, nhIdx, nvMask, nsMask, nfuel);
    const prevBest = dist.get(nextKey);
    if (prevBest === undefined || newCost < prevBest) {
      dist.set(nextKey, newCost);
      parent.set(nextKey, { prevKey: fromKey, step });
      heap.push({
        cost: newCost,
        fIdx: nfIdx,
        hIdx: nhIdx,
        vMask: nvMask,
        sMask: nsMask,
        fuel: nfuel,
        key: nextKey,
      });
    }
  };

  while (heap.size > 0 && exploredStates < MAX_SOLVER_STATES) {
    const cur = heap.pop()!;
    const bestKnown = dist.get(cur.key);
    if (bestKnown !== undefined && cur.cost > bestKnown) continue;
    exploredStates += 1;

    const activeKeys = computeActiveKeys(cur.fIdx, cur.hIdx, cur.vMask, cur.sMask);

    const fSurf = surfaces[cur.fIdx];
    const hSurf = surfaces[cur.hIdx];
    if (
      fSurf.hasExitGate &&
      hSurf.hasExitGate &&
      exitBlockingGates.every((g) => isConditionSatisfied(g.id, activeKeys))
    ) {
      goalKey = cur.key;
      break;
    }

    // 1. Hamsy activates any valve/lever on `hSurf`
    for (const vId of hSurf.valveIds) {
      const bit = valveIndexById.get(vId);
      if (bit === undefined) continue;
      if ((cur.vMask & (1 << bit)) === 0) {
        tryRelax(
          cur.key,
          cur.cost + 0.5,
          cur.fIdx,
          cur.hIdx,
          cur.vMask | (1 << bit),
          cur.sMask,
          cur.fuel,
          {
            role: "hamsy",
            action: "activate_valve",
            fromSurface: hSurf.id,
            toSurface: hSurf.id,
            detail: vId,
          },
        );
      }
    }

    // 1b. Foxy or Hamsy activates reachable plugin mechanism keys (polarity relays / magnet blocks)
    for (const pkId of fSurf.pluginKeyIds ?? []) {
      const entry = pluginKeyById.get(pkId);
      if (!entry) continue;
      if (entry.key.role !== "foxy" && entry.key.role !== "both") continue;
      if ((cur.vMask & (1 << entry.bit)) === 0) {
        tryRelax(
          cur.key,
          cur.cost + 0.7,
          cur.fIdx,
          cur.hIdx,
          cur.vMask | (1 << entry.bit),
          cur.sMask,
          cur.fuel,
          {
            role: "foxy",
            action: "activate_polarity_key",
            fromSurface: fSurf.id,
            toSurface: fSurf.id,
            detail: pkId,
          },
        );
      }
    }
    for (const pkId of hSurf.pluginKeyIds ?? []) {
      const entry = pluginKeyById.get(pkId);
      if (!entry) continue;
      if (entry.key.role !== "hamsy" && entry.key.role !== "both") continue;
      if ((cur.vMask & (1 << entry.bit)) === 0) {
        tryRelax(
          cur.key,
          cur.cost + 0.7,
          cur.fIdx,
          cur.hIdx,
          cur.vMask | (1 << entry.bit),
          cur.sMask,
          cur.fuel,
          {
            role: "hamsy",
            action: "activate_polarity_key",
            fromSurface: hSurf.id,
            toSurface: hSurf.id,
            detail: pkId,
          },
        );
      }
    }

    // 2. Hamsy collects a Fuel Acorn Nut on `hSurf` (only when jetpackUnlocked & fuel === 0)
    if (level.jetpackUnlocked && cur.fuel === 0 && hSurf.fuelNutIds.length > 0) {
      tryRelax(cur.key, cur.cost + 0.5, cur.fIdx, cur.hIdx, cur.vMask, cur.sMask, 1, {
        role: "hamsy",
        action: "collect_fuel_nut",
        fromSurface: hSurf.id,
        toSurface: hSurf.id,
        detail: hSurf.fuelNutIds[0],
      });
    }

    // 3. Foxy moves along outgoing Foxy edges (or performs plugin switch actions)
    for (const e of foxyAdj[cur.fIdx]) {
      if (!isConditionSatisfied(e.requiresMechanismId, activeKeys)) continue;
      if (e.unlocksSignalId) {
        const bit = signalIndexById.get(e.unlocksSignalId);
        if (bit === undefined || (cur.sMask & (1 << bit)) !== 0) continue;
        tryRelax(
          cur.key,
          cur.cost + e.cost,
          cur.fIdx,
          cur.hIdx,
          cur.vMask,
          cur.sMask | (1 << bit),
          cur.fuel,
          {
            role: "foxy",
            action: e.kind,
            fromSurface: e.fromId,
            toSurface: e.toId,
            detail: e.detail ?? e.requiresMechanismId,
            signalId: e.unlocksSignalId,
          },
        );
        continue;
      }
      const toIdx = surfaceIdxById.get(e.toId);
      if (toIdx === undefined) continue;
      const toSurf = surfaces[toIdx];
      if (!isConditionSatisfied(toSurf.requiresControlId, activeKeys)) continue;

      const nextKeys = computeActiveKeys(toIdx, cur.hIdx, cur.vMask, cur.sMask);
      if (!isConditionSatisfied(hSurf.requiresControlId, nextKeys)) continue;
      if (!isConditionSatisfied(toSurf.requiresControlId, nextKeys)) continue;

      tryRelax(cur.key, cur.cost + e.cost, toIdx, cur.hIdx, cur.vMask, cur.sMask, cur.fuel, {
        role: "foxy",
        action: e.kind,
        fromSurface: e.fromId,
        toSurface: e.toId,
        detail: e.kind === "sap_bounce" ? (e.detail ?? e.requiresMechanismId) : e.requiresMechanismId,
      });
    }

    // 4. Hamsy moves along outgoing Hamsy edges (or performs plugin switch actions)
    for (const e of hamsyAdj[cur.hIdx]) {
      if (e.requiresPartnerOnSurface && cur.fIdx !== cur.hIdx) continue;
      if (e.requiresFuelNut && cur.fuel !== 1) continue;
      if (!isConditionSatisfied(e.requiresMechanismId, activeKeys)) continue;
      if (e.unlocksSignalId) {
        const bit = signalIndexById.get(e.unlocksSignalId);
        if (bit === undefined || (cur.sMask & (1 << bit)) !== 0) continue;
        tryRelax(
          cur.key,
          cur.cost + e.cost,
          cur.fIdx,
          cur.hIdx,
          cur.vMask,
          cur.sMask | (1 << bit),
          cur.fuel,
          {
            role: "hamsy",
            action: e.kind,
            fromSurface: e.fromId,
            toSurface: e.toId,
            detail: e.detail ?? e.requiresMechanismId,
            signalId: e.unlocksSignalId,
          },
        );
        continue;
      }

      const toIdx = surfaceIdxById.get(e.toId);
      if (toIdx === undefined) continue;
      const toSurf = surfaces[toIdx];
      if (!isConditionSatisfied(toSurf.requiresControlId, activeKeys)) continue;

      const nextKeys = computeActiveKeys(cur.fIdx, toIdx, cur.vMask, cur.sMask);
      if (!isConditionSatisfied(fSurf.requiresControlId, nextKeys)) continue;
      if (!isConditionSatisfied(toSurf.requiresControlId, nextKeys)) continue;

      const nextFuel: 0 | 1 = e.requiresFuelNut ? 0 : cur.fuel;
      tryRelax(cur.key, cur.cost + e.cost, cur.fIdx, toIdx, cur.vMask, cur.sMask, nextFuel, {
        role: "hamsy",
        action: e.kind,
        fromSurface: e.fromId,
        toSurface: e.toId,
        detail: e.requiresFuelNut
          ? "consume_fuel_nut"
          : e.requiresPartnerOnSurface
            ? "partner_fox_toss"
            : e.kind === "sap_bounce"
              ? (e.detail ?? e.requiresMechanismId)
              : e.requiresMechanismId,
      });
    }
  }

  const path: SolverStepTrace[] = [];
  if (goalKey !== null) {
    let walkKey: string | undefined = goalKey;
    while (walkKey && walkKey !== startKey) {
      const rec = parent.get(walkKey);
      if (!rec) break;
      path.push(rec.step);
      walkKey = rec.prevKey;
    }
    path.reverse();
    const exitSurfId =
      path.length > 0 ? path[path.length - 1].toSurface : surfaces[foxyStartIdx].id;
    path.push({
      role: "both",
      action: "reach_2p_exit_gate",
      fromSurface: exitSurfId,
      toSurface: exitSurfId,
    });
  } else {
    errors.push(
      exploredStates >= MAX_SOLVER_STATES
        ? `Solver hit state limit (${MAX_SOLVER_STATES}) without finding a 2P path to Exit Gate`
        : "No valid 2P cooperative path exists from Spawn to 2P Exit Gate",
    );
  }

  return assembleSolverReport({
    levelId: level.id,
    solvable: goalKey !== null,
    surfacesCount: surfaces.length,
    edgesCount: edges.length,
    exploredStates,
    path,
    clearanceViolations,
    dependencyReport,
    antiBypassChecks,
    errors,
  });
}
