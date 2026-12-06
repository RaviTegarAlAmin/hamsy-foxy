import {
  FOXY_H,
  FOXY_W,
  HAMSY_H,
  HAMSY_W,
  type KinematicEnvelope,
  type LevelDef,
  type NavEdge,
  type Rect,
} from "@hamsy/engine";
import { ENGINE_PHYSICS, simulateBodyTrajectory } from "./kinematics.js";
import { clamp } from "./surfaces.js";
import {
  hitsStaticPlatform,
  horizontalGap,
  type SurfaceMeta,
} from "./trajectories.js";

/**
 * Evaluates Hamsy-only Fox Toss (`fox_toss`, `requiresPartnerOnSurface: true`),
 * matching `engine.ts` (`h.y = f.y - h.h - 2`, `vx = facing * 205`, `vy = -480`).
 */
export function checkFoxTossEdge(
  level: LevelDef,
  a: SurfaceMeta,
  b: SurfaceMeta,
  foxyEnv: KinematicEnvelope,
): NavEdge | null {
  if (!a.foxyStandable || !a.hamsyStandable || !b.hamsyStandable) return null;

  const sa = a.surface;
  const sb = b.surface;
  const rise = sa.topY - sb.topY;
  // Fox Toss is for high ledges above normal Hamsy jump and within Fox Toss envelope (~174px max)
  if (rise < 40 || rise > Math.min(foxyEnv.foxTossHeight ?? 174, 174)) {
    return null;
  }

  if (horizontalGap(sa, sb) > 190) return null;

  const launchY = sa.topY - FOXY_H - HAMSY_H - 2;
  const minFoxyX = sa.x;
  const maxFoxyX = sa.x + sa.w - FOXY_W;
  if (maxFoxyX < minFoxyX) return null;

  const tossOffsets = [105, 78, 52, 28, 8];
  const candidates: Array<{ foxyX: number; dir: 1 | -1 }> = [];
  for (const off of tossOffsets) {
    const leftSideX = clamp(sb.x - off, minFoxyX, maxFoxyX);
    candidates.push({ foxyX: leftSideX, dir: 1 });
    const rightSideX = clamp(sb.x + sb.w + off - FOXY_W, minFoxyX, maxFoxyX);
    candidates.push({ foxyX: rightSideX, dir: -1 });
  }

  const steerScales = [1.0, 0.7, 0.4];
  for (const cand of candidates) {
    const foxyRect: Rect = {
      x: cand.foxyX,
      y: sa.topY - FOXY_H,
      w: FOXY_W,
      h: FOXY_H,
    };
    if (hitsStaticPlatform(level, foxyRect, "foxy")) continue;

    const startX = cand.foxyX + (FOXY_W - HAMSY_W) / 2;
    for (const scale of steerScales) {
      const res = simulateBodyTrajectory(level, {
        startX,
        startY: launchY,
        w: HAMSY_W,
        h: HAMSY_H,
        vx: cand.dir * ENGINE_PHYSICS.foxTossVx,
        vy: ENGINE_PHYSICS.foxTossVy,
        target: sb,
        who: "hamsy",
        steerVx: cand.dir * ENGINE_PHYSICS.hamsyRunSpeed * scale,
        airControl: ENGINE_PHYSICS.hamsyAirControl,
        maxFrames: 150,
        minLandingOverlap: 8,
      });
      if (res.reached) {
        return {
          fromId: sa.id,
          toId: sb.id,
          role: "hamsy",
          kind: "fox_toss",
          requiresPartnerOnSurface: true,
          requiresMechanismId: res.gateId,
          cost: 3.5 + rise * 0.01,
        };
      }
    }
  }

  return null;
}

/**
 * Evaluates Hamsy-only Acorn Nut-Jetpack climbs (`acorn_jetpack`, `requiresFuelNut: true`),
 * matching `stepAcornJetpackThrust` in `game/src/props/fuel_nut.ts`.
 */
export function checkAcornJetpackEdge(
  level: LevelDef,
  a: SurfaceMeta,
  b: SurfaceMeta,
  hamsyEnv: KinematicEnvelope,
): NavEdge | null {
  if (!level.jetpackUnlocked) return null;
  // Hamsy cannot fire jetpack while rolling (`!hamsy.rolling`), so both surfaces must be standable
  if (!a.hamsyStandable || !b.hamsyStandable) return null;

  const sa = a.surface;
  const sb = b.surface;
  const rise = sa.topY - sb.topY;
  const maxRise = hamsyEnv.maxJetpackHeight ?? 230;
  if (rise < 45 || rise > maxRise) return null;
  if (horizontalGap(sa, sb) > 180) return null;

  const minLaunchX = sa.x;
  const maxLaunchX = sa.x + sa.w - HAMSY_W;
  if (maxLaunchX < minLaunchX) return null;

  const launchCandidates: Array<{ x: number; dir: 1 | -1 }> = [];
  const addCandidate = (rawX: number, dir: 1 | -1): void => {
    const lx = clamp(rawX, minLaunchX, maxLaunchX);
    if (!launchCandidates.some((c) => Math.abs(c.x - lx) < 6 && c.dir === dir)) {
      launchCandidates.push({ x: lx, dir });
    }
  };

  addCandidate(sb.x - HAMSY_W - 14, 1);
  addCandidate(sb.x - HAMSY_W - 36, 1);
  addCandidate(maxLaunchX, 1);
  addCandidate(minLaunchX + (maxLaunchX - minLaunchX) * 0.5, 1);

  addCandidate(sb.x + sb.w + 14, -1);
  addCandidate(sb.x + sb.w + 36, -1);
  addCandidate(minLaunchX, -1);

  for (const cand of launchCandidates) {
    const res = simulateBodyTrajectory(level, {
      startX: cand.x,
      startY: sa.topY - HAMSY_H,
      w: HAMSY_W,
      h: HAMSY_H,
      vx: 0,
      vy: 0,
      target: sb,
      jetpackSteerDir: cand.dir,
      maxFrames: 160,
      minLandingOverlap: 8,
    });
    if (res.reached) {
      return {
        fromId: sa.id,
        toId: sb.id,
        role: "hamsy",
        kind: "acorn_jetpack",
        requiresFuelNut: true,
        requiresMechanismId: res.gateId,
        cost: 4 + rise * 0.01,
      };
    }
  }

  return null;
}
