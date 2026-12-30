import {
  getMechanicPlugins,
  type LevelDef,
  type NavEdge,
  type NavSurface,
} from "@hamsy/engine";
import {
  computeFoxyEnvelope,
  computeHamsyEnvelope,
  computeSurfaceRunwayBounds,
  type RunwaySurfaceCandidate,
} from "./kinematics.js";
import {
  analyzeSurfaceMeta,
  buildBirdRopeEdges,
  checkAcornJetpackEdge,
  checkFallEdge,
  checkFoxTossEdge,
  checkJumpEdge,
  checkShadowDashEdge,
  checkWalkOrRollEdge,
  type RunwayMap,
} from "./trajectories.js";

/**
 * Projects physics-accurate directed edges between surfaces for both `"foxy"` and `"hamsy"`,
 * covering `walk`, `roll_tunnel`, `fall`, `jump`, `shadow_dash`, `fox_toss`, `bird_rope`,
 * and `acorn_jetpack`.
 */
export function buildTraversalGraph(
  level: LevelDef,
  surfaces: NavSurface[],
): NavEdge[] {
  const foxyEnv = computeFoxyEnvelope();
  const hamsyEnv = computeHamsyEnvelope();
  const metaMap = analyzeSurfaceMeta(level, surfaces);

  const runwayCandidates: Array<RunwaySurfaceCandidate & { id: string }> =
    surfaces.map((s) => {
      const m = metaMap.get(s.id)!;
      return {
        id: s.id,
        x: s.x,
        w: s.w,
        topY: s.topY,
        isTunnel: m.isTunnel,
        headroom: m.headroom,
      };
    });
  const foxyRunwayMap: RunwayMap = new Map();
  const hamsyRunwayMap: RunwayMap = new Map();
  for (const cand of runwayCandidates) {
    foxyRunwayMap.set(
      cand.id,
      computeSurfaceRunwayBounds(cand, runwayCandidates, level, "foxy"),
    );
    hamsyRunwayMap.set(
      cand.id,
      computeSurfaceRunwayBounds(cand, runwayCandidates, level, "hamsy"),
    );
  }

  const edges: NavEdge[] = [];

  for (let i = 0; i < surfaces.length; i += 1) {
    const a = metaMap.get(surfaces[i].id)!;
    for (let j = 0; j < surfaces.length; j += 1) {
      if (i === j) continue;
      const b = metaMap.get(surfaces[j].id)!;

      // 1. Walk & Roll Tunnel edges
      const foxyWalk = checkWalkOrRollEdge(level, a, b, "foxy");
      if (foxyWalk) edges.push(foxyWalk);

      const hamsyWalkOrRoll = checkWalkOrRollEdge(level, a, b, "hamsy");
      if (hamsyWalkOrRoll) edges.push(hamsyWalkOrRoll);

      // 2. Fall edges
      const foxyFall = checkFallEdge(level, a, b, "foxy", foxyEnv, foxyRunwayMap);
      if (foxyFall) edges.push(foxyFall);

      const hamsyFall = checkFallEdge(level, a, b, "hamsy", hamsyEnv, hamsyRunwayMap);
      if (hamsyFall) edges.push(hamsyFall);

      // 3. Jump edges (skip redundant jump if already flush-walkable without a gate)
      let foxyJumped = false;
      if (!foxyWalk || foxyWalk.requiresMechanismId) {
        const foxyJump = checkJumpEdge(level, a, b, "foxy", foxyEnv, foxyRunwayMap);
        if (foxyJump) {
          edges.push(foxyJump);
          foxyJumped = true;
        }
      }

      if (!hamsyWalkOrRoll || hamsyWalkOrRoll.requiresMechanismId) {
        const hamsyJump = checkJumpEdge(level, a, b, "hamsy", hamsyEnv, hamsyRunwayMap);
        if (hamsyJump) {
          edges.push(hamsyJump);
        }
      }

      // 4. Foxy Shadow Dash (only for horizontal chasms not already crossed by walk/jump)
      if (!foxyWalk && !foxyJumped) {
        const dashEdge = checkShadowDashEdge(level, a, b, foxyEnv, foxyRunwayMap);
        if (dashEdge) edges.push(dashEdge);
      }

      // 5. Hamsy Fox Toss (requires Foxy standing on the same surface)
      const tossEdge = checkFoxTossEdge(level, a, b, foxyEnv);
      if (tossEdge) edges.push(tossEdge);

      // 6. Hamsy Acorn Nut-Jetpack (requires Fuel Acorn Nut charge)
      const jetpackEdge = checkAcornJetpackEdge(level, a, b, hamsyEnv);
      if (jetpackEdge) edges.push(jetpackEdge);
    }
  }

  // 7. Foxy Bird-Rope pendulum swings
  edges.push(...buildBirdRopeEdges(level, surfaces, metaMap, foxyEnv, foxyRunwayMap));

  // 8. Registered Act 2+ MechanicPlugin traversal edges
  for (const plugin of getMechanicPlugins()) {
    if (plugin.buildSolverEdges) {
      edges.push(...plugin.buildSolverEdges(level, surfaces, foxyEnv, hamsyEnv));
    }
  }

  return edges;
}

export interface SearchNode {
  cost: number;
  fIdx: number;
  hIdx: number;
  vMask: number;
  sMask: number;
  fuel: 0 | 1;
  key: string;
}

export class MinHeap {
  private readonly data: SearchNode[] = [];

  get size(): number {
    return this.data.length;
  }

  push(item: SearchNode): void {
    this.data.push(item);
    let idx = this.data.length - 1;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (this.data[parent].cost <= this.data[idx].cost) break;
      const tmp = this.data[parent];
      this.data[parent] = this.data[idx];
      this.data[idx] = tmp;
      idx = parent;
    }
  }

  pop(): SearchNode | undefined {
    if (this.data.length === 0) return undefined;
    const top = this.data[0];
    const last = this.data.pop()!;
    if (this.data.length > 0) {
      this.data[0] = last;
      let idx = 0;
      const len = this.data.length;
      while (true) {
        const left = idx * 2 + 1;
        const right = idx * 2 + 2;
        let smallest = idx;
        if (left < len && this.data[left].cost < this.data[smallest].cost) {
          smallest = left;
        }
        if (right < len && this.data[right].cost < this.data[smallest].cost) {
          smallest = right;
        }
        if (smallest === idx) break;
        const tmp = this.data[idx];
        this.data[idx] = this.data[smallest];
        this.data[smallest] = tmp;
        idx = smallest;
      }
    }
    return top;
  }
}

export function findSpawnSurfaceIndex(
  surfaces: NavSurface[],
  spawnX: number,
  spawnY: number,
  bodyW: number,
  bodyH: number,
): number {
  const feetY = spawnY + bodyH;
  const centerX = spawnX + bodyW / 2;
  let bestIdx = -1;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let i = 0; i < surfaces.length; i += 1) {
    const s = surfaces[i];
    if (spawnX + bodyW <= s.x || spawnX >= s.x + s.w) continue;
    const dy = s.topY - feetY;
    if (dy < -12 || dy > 64) continue;
    const centerInside = centerX >= s.x && centerX <= s.x + s.w;
    const score = Math.abs(dy) + (centerInside ? 0 : 25);
    if (score < bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function getPluginSignalIds(level: LevelDef): string[] {
  const ids = new Set<string>();
  for (const plugin of getMechanicPlugins()) {
    for (const id of plugin.getSignalIds?.(level) ?? []) {
      if (id) ids.add(id);
    }
  }
  return [...ids];
}

export function getPluginInitialSignalIds(level: LevelDef): string[] {
  const ids = new Set<string>();
  for (const plugin of getMechanicPlugins()) {
    for (const id of plugin.getInitialSignalIds?.(level) ?? []) {
      if (id) ids.add(id);
    }
  }
  return [...ids];
}

export function createMechanismEvaluator(
  level: LevelDef,
  surfaces: NavSurface[],
  extraKeyIds: string[] = [],
  signalIds: string[] = [],
  initialSignalIds: string[] = [],
): {
  computeActiveKeys: (
    fIdx: number,
    hIdx: number,
    vMask: number,
    sMask?: number,
  ) => Set<string>;
  isConditionSatisfied: (id: string | undefined, activeKeys: Set<string>) => boolean;
} {
  const plateById = new Map(level.plates.map((p) => [p.id, p]));
  const bridgeById = new Map(level.gearBridges.map((b) => [b.id, b]));
  const gateById = new Map(level.brassGates.map((g) => [g.id, g]));
  const ropeById = new Map(level.birdRopes.map((r) => [r.id, r]));
  const latchKeyIds = [...level.valves.map((v) => v.id), ...extraKeyIds];

  const computeActiveKeys = (
    fIdx: number,
    hIdx: number,
    vMask: number,
    sMask = 0,
  ): Set<string> => {
    const keys = new Set<string>(initialSignalIds);
    for (let i = 0; i < latchKeyIds.length; i += 1) {
      if ((vMask & (1 << i)) !== 0) {
        keys.add(latchKeyIds[i]);
      }
    }
    for (let i = 0; i < signalIds.length; i += 1) {
      if ((sMask & (1 << i)) !== 0) {
        keys.add(signalIds[i]);
      }
    }
    for (const pId of surfaces[fIdx].plateIds) {
      const p = plateById.get(pId);
      if (p && p.weightRule !== "hamsy") keys.add(pId);
    }
    for (const pId of surfaces[hIdx].plateIds) {
      const p = plateById.get(pId);
      if (p && p.weightRule !== "foxy") keys.add(pId);
    }
    return keys;
  };

  const isConditionSatisfied = (
    id: string | undefined,
    activeKeys: Set<string>,
  ): boolean => {
    if (!id) return true;
    if (activeKeys.has(id)) return true;

    const bridge = bridgeById.get(id);
    if (bridge) {
      return (
        bridge.defaultExtended ||
        bridge.controlledBy.some((ctrl) => activeKeys.has(ctrl))
      );
    }

    const gate = gateById.get(id);
    if (gate) {
      if (gate.controlledBy.length === 0) return false;
      return gate.requireAll
        ? gate.controlledBy.every((ctrl) => activeKeys.has(ctrl))
        : gate.controlledBy.some((ctrl) => activeKeys.has(ctrl));
    }

    const rope = ropeById.get(id);
    if (rope) {
      if (!rope.unlockedBy || rope.unlockedBy.length === 0) return true;
      return rope.unlockedBy.some((ctrl) => activeKeys.has(ctrl));
    }

    return false;
  };

  return { computeActiveKeys, isConditionSatisfied };
}
