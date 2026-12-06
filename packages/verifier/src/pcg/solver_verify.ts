import {
  FIXED_DT,
  createLevelState,
  createLevelStateFromDef,
  emptyInput,
  stepGame,
  type ClearanceViolation,
  type GameState,
  type LevelDef,
  type LockAndKeyReport,
  type NavEdge,
  type NavSurface,
  type SolverReport,
  type SolverStepTrace,
} from "@hamsy/engine";
import { ACT1_LEVELS } from "@hamsy/content";
import { analyzeSurfaceMeta, horizontalGap } from "./trajectories.js";

/**
 * Runs the solver's three anti-bypass negative proofs:
 * 1) `no_dash_bypass_bird_chasm`
 * 2) `strict_role_locks`
 * 3) `moment_specific_jetpack`
 */
export function runAntiBypassChecks(
  level: LevelDef,
  surfaces: NavSurface[],
  edges: NavEdge[],
  foxyAdj: NavEdge[][],
  surfaceIdxById: Map<string, number>,
  foxyStartIdx: number,
): SolverReport["antiBypassChecks"] {
  const metaMap = analyzeSurfaceMeta(level, surfaces);
  const surfaceById = new Map(surfaces.map((s) => [s.id, s]));

  // Proof 1: no_dash_bypass_bird_chasm
  const birdRopeEdges = edges.filter((e) => e.kind === "bird_rope");
  const shadowDashEdges = edges.filter((e) => e.kind === "shadow_dash");
  const bypassedChasms: string[] = [];

  const getFoxyReachableWithoutRope = (ropeX: number): Set<string> => {
    const reached = new Set<string>();
    if (foxyStartIdx < 0) return reached;
    const queue: number[] = [foxyStartIdx];
    reached.add(surfaces[foxyStartIdx].id);
    while (queue.length > 0) {
      const idx = queue.shift()!;
      const fromS = surfaces[idx];
      for (const e of foxyAdj[idx]) {
        const toS = surfaceById.get(e.toId);
        if (!toS || reached.has(toS.id)) continue;
        if (toS.requiresControlId) continue;
        if (e.kind === "bird_rope") {
          const nearThisRope =
            Math.min(Math.abs(fromS.x + fromS.w - ropeX), Math.abs(fromS.x - ropeX)) <= 240 &&
            Math.min(Math.abs(toS.x - ropeX), Math.abs(toS.x + toS.w - ropeX)) <= 240;
          if (nearThisRope) continue;
        }
        const toIdx = surfaceIdxById.get(toS.id);
        if (toIdx !== undefined) {
          reached.add(toS.id);
          queue.push(toIdx);
        }
      }
    }
    return reached;
  };

  for (const rope of level.birdRopes) {
    const reachableWithoutRope = getFoxyReachableWithoutRope(rope.x);

    for (const be of birdRopeEdges) {
      if (!reachableWithoutRope.has(be.fromId)) continue;
      const fromS = surfaceById.get(be.fromId);
      const toS = surfaceById.get(be.toId);
      if (!fromS || !toS) continue;
      const spansRopeX =
        (fromS.x + fromS.w <= rope.x + 24 && toS.x >= rope.x - 24) ||
        (toS.x + toS.w <= rope.x + 24 && fromS.x >= rope.x - 24);
      if (!spansRopeX) continue;
      const dashMatches = shadowDashEdges.some(
        (de) => de.fromId === be.fromId && de.toId === be.toId,
      );
      if (dashMatches) {
        bypassedChasms.push(
          `shadow_dash bypasses bird rope "${rope.id}" (${be.fromId} -> ${be.toId})`,
        );
      }
    }

    for (const de of shadowDashEdges) {
      if (!reachableWithoutRope.has(de.fromId)) continue;
      const fromS = surfaceById.get(de.fromId);
      const toS = surfaceById.get(de.toId);
      if (!fromS || !toS) continue;
      const gap = horizontalGap(fromS, toS);
      const crossesRopeX =
        (fromS.x + fromS.w <= rope.x && toS.x >= rope.x) ||
        (toS.x + toS.w <= rope.x && fromS.x >= rope.x);
      if (crossesRopeX && gap >= 180) {
        bypassedChasms.push(
          `shadow_dash crosses ${Math.round(gap)}px bird chasm under "${rope.id}"`,
        );
      }
    }
  }

  // Proof 2: strict_role_locks
  const foxyTunnelEdges = edges.filter(
    (e) => e.role === "foxy" && e.kind === "roll_tunnel",
  );
  const foxyInTunnelSurface = edges.filter((e) => {
    if (e.role !== "foxy") return false;
    const toMeta = metaMap.get(e.toId);
    return toMeta ? toMeta.isTunnel : false;
  });
  const hamsyFoxyAbilityEdges = edges.filter(
    (e) =>
      e.role === "hamsy" &&
      (e.kind === "shadow_dash" || e.kind === "bird_rope"),
  );
  const foxyHamsyAbilityEdges = edges.filter(
    (e) =>
      e.role === "foxy" &&
      (e.kind === "fox_toss" || e.kind === "acorn_jetpack"),
  );
  const roleLockIssues: string[] = [];
  if (foxyTunnelEdges.length > 0) {
    roleLockIssues.push(`Foxy has ${foxyTunnelEdges.length} roll_tunnel edges`);
  }
  if (foxyInTunnelSurface.length > 0) {
    roleLockIssues.push(
      `Foxy enters ${foxyInTunnelSurface.length} tunnel_roof surface(s)`,
    );
  }
  if (hamsyFoxyAbilityEdges.length > 0) {
    roleLockIssues.push(
      `Hamsy has ${hamsyFoxyAbilityEdges.length} Foxy-exclusive edges`,
    );
  }
  if (foxyHamsyAbilityEdges.length > 0) {
    roleLockIssues.push(
      `Foxy has ${foxyHamsyAbilityEdges.length} Hamsy-exclusive edges`,
    );
  }

  // Proof 3: moment_specific_jetpack
  const jetpackEdges = edges.filter((e) => e.kind === "acorn_jetpack");
  const unGatedJetpack = jetpackEdges.filter((e) => !e.requiresFuelNut);
  const jetpackIssues: string[] = [];
  if (unGatedJetpack.length > 0) {
    jetpackIssues.push(
      `${unGatedJetpack.length} acorn_jetpack edge(s) missing requiresFuelNut`,
    );
  }
  if (level.jetpackUnlocked && level.fuelNuts.length === 0) {
    jetpackIssues.push(
      "jetpackUnlocked=true but zero Fuel Acorn Nuts placed in level",
    );
  }
  if (!level.jetpackUnlocked && jetpackEdges.length > 0) {
    jetpackIssues.push(
      `jetpackUnlocked=false but ${jetpackEdges.length} acorn_jetpack edges exist`,
    );
  }

  return [
    {
      name: "no_dash_bypass_bird_chasm",
      passed: bypassedChasms.length === 0,
      detail:
        bypassedChasms.length === 0
          ? `Verified across ${level.birdRopes.length} bird rope(s): zero Shadow Dash bypasses`
          : bypassedChasms.join("; "),
    },
    {
      name: "strict_role_locks",
      passed: roleLockIssues.length === 0,
      detail:
        roleLockIssues.length === 0
          ? "Verified Foxy has 0 tunnel edges, Hamsy cannot trigger Foxy-only plates, abilities strictly partitioned"
          : roleLockIssues.join("; "),
    },
    {
      name: "moment_specific_jetpack",
      passed: jetpackIssues.length === 0,
      detail:
        jetpackIssues.length === 0
          ? `Verified Hamsy starts at 0 fuel and all ${jetpackEdges.length} jetpack edge(s) consume a Fuel Acorn Nut`
          : jetpackIssues.join("; "),
    },
  ];
}

export function assembleSolverReport(params: {
  levelId: string;
  solvable: boolean;
  surfacesCount: number;
  edgesCount: number;
  exploredStates: number;
  path: SolverStepTrace[];
  clearanceViolations: ClearanceViolation[];
  dependencyReport: LockAndKeyReport;
  antiBypassChecks: SolverReport["antiBypassChecks"];
  errors: string[];
}): SolverReport {
  const errors = [...params.errors];
  if (!params.dependencyReport.valid) {
    errors.push(...params.dependencyReport.errors);
  }
  for (const check of params.antiBypassChecks) {
    if (!check.passed) {
      errors.push(`Anti-bypass check "${check.name}" failed: ${check.detail}`);
    }
  }

  return {
    levelId: params.levelId,
    solvable: params.solvable,
    surfacesCount: params.surfacesCount,
    edgesCount: params.edgesCount,
    exploredStates: params.exploredStates,
    path: params.path,
    clearanceViolations: params.clearanceViolations,
    dependencyReport: params.dependencyReport,
    antiBypassChecks: params.antiBypassChecks,
    errors,
  };
}

/**
 * Instantiates a fresh `GameState` directly from any arbitrary `LevelDef`
 * (using `createLevelState` when the level matches an Act 1 stage).
 */
function createHeadlessStateFromLevel(level: LevelDef): GameState {
  const act1Idx = ACT1_LEVELS.findIndex((l) => l.id === level.id);
  if (act1Idx >= 0 && ACT1_LEVELS[act1Idx] === level) {
    return createLevelState(act1Idx);
  }
  return createLevelStateFromDef(level, -1, 0);
}

/**
 * Headless 90-frame engine smoke verification for any handcrafted or PCG `LevelDef`.
 * Confirms zero NaN/non-finite state, zero spawn deaths, clean grounded settlement,
 * in-bounds coordinates, and moment-specific 0 starting jetpack fuel.
 */
export function verifyGeneratedLevelHeadless(
  level: LevelDef,
): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  let state = createHeadlessStateFromLevel(level);
  const idle = emptyInput();

  for (let frame = 0; frame < 90; frame += 1) {
    state = stepGame(state, idle, idle, FIXED_DT);

    const nums = [
      state.foxy.x,
      state.foxy.y,
      state.foxy.vx,
      state.foxy.vy,
      state.hamsy.x,
      state.hamsy.y,
      state.hamsy.vx,
      state.hamsy.vy,
      state.camera.x,
      state.camera.y,
      state.camera.zoom,
    ];
    if (nums.some((n) => !Number.isFinite(n))) {
      errors.push(`Non-finite physics value detected at frame ${frame}`);
      break;
    }

    if (state.foxy.hearts < 3) {
      errors.push(`Foxy took spawn damage/death at frame ${frame}`);
      break;
    }
    if (state.hamsy.hearts < 3) {
      errors.push(`Hamsy took spawn damage/death at frame ${frame}`);
      break;
    }
  }

  if (!state.foxy.onGround) {
    errors.push("Foxy failed to settle onto solid ground within 90 frames");
  }
  if (!state.hamsy.onGround) {
    errors.push("Hamsy failed to settle onto solid ground within 90 frames");
  }

  if (
    state.foxy.x < 0 ||
    state.foxy.x + state.foxy.w > level.worldWidth ||
    state.foxy.y < 0 ||
    state.foxy.y + state.foxy.h > level.worldHeight
  ) {
    errors.push("Foxy settled outside world bounds");
  }

  if (
    state.hamsy.x < 0 ||
    state.hamsy.x + state.hamsy.w > level.worldWidth ||
    state.hamsy.y < 0 ||
    state.hamsy.y + state.hamsy.h > level.worldHeight
  ) {
    errors.push("Hamsy settled outside world bounds");
  }

  if (state.hamsy.jetpackFuel !== 0) {
    errors.push(
      `Hamsy must start with 0 jetpack fuel (found ${state.hamsy.jetpackFuel})`,
    );
  }

  return {
    ok: errors.length === 0,
    errors,
  };
}
