import {
  FOXY_H,
  FOXY_W,
  HAMSY_H,
  HAMSY_ROLL_H,
  HAMSY_W,
  type LevelDef,
  type Rect,
} from "./types.js";
import { getMechanicPlugins } from "./props/plugin.js";

export interface LevelValidationReport {
  levelId: string;
  ok: boolean;
  errors: string[];
  warnings: string[];
}

function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

/**
 * Tier 0 ($0 LLM) Deterministic Level Validator:
 * 1. Flow-First Spec: Requires explicit `puzzleFlow` blocks naming BOTH exclusive roles & single exact solution.
 * 2. Moment-Specific Jetpack Rule: Any jetpack-enabled stage MUST place Fuel Acorn Nuts (no free infinite flight!).
 * 3. Unobstructed spawns, wired mechanisms, and strict 26-28px riveted tunnel scale exclusivity.
 * 4. Anti-Softlock Trap Check: Verifies no open-top subterranean valve pits can trap tall Foxy.
 */
export function validateLevelDesign(level: LevelDef): LevelValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. Flow-First Puzzle Specification check
  if (!level.puzzleFlow || level.puzzleFlow.length === 0) {
    errors.push("Missing flow-first puzzleFlow spec (every stage must define exclusive puzzle blocks first)");
  } else {
    for (const blk of level.puzzleFlow) {
      if (!blk.foxyExclusiveRole.trim() || !blk.hamsyExclusiveRole.trim()) {
        errors.push(`Puzzle block "${blk.id}" must specify BOTH foxyExclusiveRole and hamsyExclusiveRole`);
      }
      if (!blk.exactSolution.trim() || !blk.softlockGuard.trim()) {
        errors.push(`Puzzle block "${blk.id}" must declare exactSolution and softlockGuard`);
      }
    }
  }

  // 2. Moment-specific Jetpack Fuel Nut rule
  if (level.jetpackUnlocked && level.fuelNuts.length === 0) {
    errors.push("Jetpack-enabled stage must include Fuel Acorn Nuts (jetpack is moment-specific, never infinite)");
  }

  // 3. Bounds & unobstructed spawn checks
  const foxySpawn: Rect = {
    x: level.spawnFoxy.x,
    y: level.spawnFoxy.y,
    w: FOXY_W,
    h: FOXY_H,
  };
  const hamsySpawn: Rect = {
    x: level.spawnHamsy.x,
    y: level.spawnHamsy.y,
    w: HAMSY_W,
    h: HAMSY_H,
  };
  for (const p of level.platforms) {
    if (overlaps(foxySpawn, p)) {
      errors.push(`Foxy spawn overlaps platform at (${p.x},${p.y})`);
    }
    if (overlaps(hamsySpawn, p)) {
      errors.push(`Hamsy spawn overlaps platform at (${p.x},${p.y})`);
    }
  }
  if (
    level.exitGate.x < 0 ||
    level.exitGate.x + level.exitGate.w > level.worldWidth ||
    level.exitGate.y < 0 ||
    level.exitGate.y + level.exitGate.h > level.worldHeight
  ) {
    errors.push("Exit gate is outside level world bounds");
  }

  // 4. Mechanism wiring integrity
  const validMechIds = new Set<string>([
    ...level.valves.map((v) => v.id),
    ...level.plates.map((p) => p.id),
  ]);
  for (const plugin of getMechanicPlugins()) {
    for (const key of plugin.getMechanismKeys?.(level) ?? []) {
      validMechIds.add(key.id);
    }
    for (const id of plugin.getSignalIds?.(level) ?? []) validMechIds.add(id);
  }
  for (const b of level.gearBridges) {
    for (const id of b.controlledBy) {
      if (!validMechIds.has(id)) {
        errors.push(`GearBridge "${b.id}" references missing mechanism "${id}"`);
      }
    }
  }
  for (const g of level.brassGates) {
    for (const id of g.controlledBy) {
      if (!validMechIds.has(id)) {
        errors.push(`BrassGate "${g.id}" references missing mechanism "${id}"`);
      }
    }
  }
  for (const r of level.birdRopes) {
    for (const id of r.unlockedBy ?? []) {
      if (!validMechIds.has(id)) {
        errors.push(`BirdRope "${r.id}" references missing mechanism "${id}"`);
      }
    }
    if (r.ropeLength < 60 || r.ropeLength > 240) {
      errors.push(`BirdRope "${r.id}" ropeLength (${r.ropeLength}) out of valid range [60..240]`);
    }
  }

  // 5. Riveted Tunnel strict clearance check
  const tunnels = level.platforms.filter((p) => p.kind === "tunnel_roof");
  for (const roof of tunnels) {
    const roofBottom = roof.y + roof.h;
    const floorBelow = level.platforms
      .filter(
        (p) =>
          p !== roof &&
          p.y >= roofBottom &&
          p.x < roof.x + roof.w &&
          p.x + p.w > roof.x,
      )
      .sort((a, b) => a.y - b.y)[0];

    if (!floorBelow) {
      errors.push(`Tunnel roof at (${roof.x},${roof.y}) has no floor below it`);
      continue;
    }
    const clearance = floorBelow.y - roofBottom;
    if (clearance < HAMSY_ROLL_H + 6) {
      errors.push(
        `Tunnel at x=${roof.x} too tight for Hamsy Roll (${clearance}px < ${HAMSY_ROLL_H + 6}px)`,
      );
    }
    if (clearance >= FOXY_H - 12) {
      errors.push(
        `Tunnel at x=${roof.x} leaks role exclusivity — Foxy could fit (${clearance}px >= ${FOXY_H - 12}px)`,
      );
    }

    // If a standalone tunnel block sits in an open corridor (not tall parapet > 110px with climb steps),
    // ensure tall Foxy can comfortably jump OVER its roof (<= 72px above floor vs Foxy's ~84px max jump)!
    const stepOverHeight = floorBelow.y - roof.y;
    const hasLeftClimbStep = level.platforms.some(
      (p) =>
        p.kind === "timber" &&
        p.x + p.w <= roof.x + 20 &&
        p.x + p.w >= roof.x - 160 &&
        p.y > roof.y &&
        p.y < floorBelow.y,
    );
    if (stepOverHeight > 74 && stepOverHeight <= 115 && !hasLeftClimbStep) {
      errors.push(
        `Foxy jump-over softlock at tunnel x=${roof.x}: roof is ${stepOverHeight}px above floor (> 74px safe jump) with no climb step!`,
      );
    }
  }

  // 6. Anti-Softlock Trap Check for subterranean valve chambers
  for (const v of level.valves) {
    const floor = level.platforms
      .filter((p) => p.y >= v.y - 4 && p.x <= v.x && p.x + p.w >= v.x)
      .sort((a, b) => a.y - b.y)[0];
    if (!floor) {
      errors.push(`Valve "${v.id}" has no supporting floor beneath it`);
      continue;
    }

    const leftBlock = level.platforms.find(
      (p) =>
        p !== floor &&
        Math.abs(p.x + p.w - floor.x) <= 4 &&
        p.y + p.h > floor.y - FOXY_H &&
        p.y < floor.y,
    );
    const rightBlock = level.platforms.find(
      (p) =>
        p !== floor &&
        Math.abs(p.x - (floor.x + floor.w)) <= 4 &&
        p.y + p.h > floor.y - FOXY_H &&
        p.y < floor.y,
    );
    const sealedCeiling = level.platforms.find(
      (p) =>
        p !== floor &&
        ((p.x <= floor.x + 8 && p.x + p.w >= floor.x + floor.w - 8) ||
          (p.x <= v.x - 16 && p.x + p.w >= v.x + 16)) &&
        p.y + p.h < floor.y &&
        p.y + p.h >= floor.y - 120,
    );
    if (leftBlock && rightBlock && !sealedCeiling) {
      const leftDrop = floor.y - leftBlock.y;
      const rightDrop = floor.y - rightBlock.y;
      if (leftDrop > 90 && rightDrop > 90) {
        errors.push(
          `Potential Foxy softlock pit at valve "${v.id}": open top with walls > 90px high on both sides`,
        );
      }
    }
  }

  if (level.worldWidth < 1200) {
    warnings.push(`Level "${level.id}" is shorter than multi-screen target (1200px+)`);
  }

  for (const plugin of getMechanicPlugins()) {
    if (!plugin.validate) continue;
    const res = plugin.validate(level);
    errors.push(...res.errors);
    warnings.push(...res.warnings);
  }

  return {
    levelId: level.id,
    ok: errors.length === 0,
    errors,
    warnings,
  };
}
