import {
  BIRD_ROPE_CONFIG,
  FIXED_DT,
  FOXY_H,
  FOXY_W,
  type KinematicEnvelope,
  type LevelDef,
  type NavEdge,
  type NavSurface,
  type Rect,
} from "@hamsy/engine";
import {
  ENGINE_PHYSICS,
  simulateBodyTrajectory,
  type BodyTrajectoryOutcome,
} from "./kinematics.js";
import { clamp } from "./surfaces.js";
import {
  getRunwayMaxTakeoffVx,
  hitsHazard,
  hitsStaticPlatform,
  type RunwayMap,
  type SurfaceMeta,
} from "./trajectories.js";

/**
 * Evaluates Foxy-only Bird-Rope pendulum swings (`bird_rope`) from every reachable launch surface
 * to every valid landing surface using exact `BIRD_ROPE_CONFIG` tangential launch physics.
 */
export function buildBirdRopeEdges(
  level: LevelDef,
  surfaces: NavSurface[],
  metaMap: Map<string, SurfaceMeta>,
  foxyEnv: KinematicEnvelope,
  foxyRunwayMap: RunwayMap,
): NavEdge[] {
  const edges: NavEdge[] = [];

  for (const rope of level.birdRopes) {
    const ropeReqId =
      rope.unlockedBy && rope.unlockedBy.length > 0 ? rope.id : undefined;

    const grabSurfaces: NavSurface[] = [];
    for (const sa of surfaces) {
      const meta = metaMap.get(sa.id);
      if (!meta || !meta.foxyStandable) continue;

      let canGrab = false;

      // 1a. Fast vertical-jump reach check above/near `sa`
      const minHandX = sa.x - 16;
      const maxHandX = sa.x + sa.w + 16;
      const standHandY = sa.topY - FOXY_H + 16;
      const jumpPeakHandY = standHandY - foxyEnv.maxJumpHeight;

      const hx = clamp(rope.x, minHandX, maxHandX);
      const hy = clamp(rope.y + 10, jumpPeakHandY, standHandY);
      if (hy >= rope.y + 10 && Math.hypot(hx - rope.x, hy - rope.y) <= rope.ropeLength) {
        const grabBody: Rect = {
          x: hx - FOXY_W / 2,
          y: hy - 16,
          w: FOXY_W,
          h: FOXY_H,
        };
        if (!hitsStaticPlatform(level, grabBody, "foxy")) {
          canGrab = true;
        }
      }

      // 1b. Forward jump arc off `sa`'s near edge toward `rope.x` (matches real gameplay)
      if (!canGrab) {
        const dir: 1 | -1 = rope.x >= sa.x + sa.w / 2 ? 1 : -1;
        const edgeDist = dir === 1 ? rope.x - (sa.x + sa.w) : sa.x - rope.x;
        if (edgeDist >= -24 && edgeDist <= rope.ropeLength + foxyEnv.maxJumpDistance) {
          let fx = dir === 1 ? sa.x + sa.w - FOXY_W : sa.x;
          let fy = sa.topY - FOXY_H;
          let vx =
            dir *
            getRunwayMaxTakeoffVx(
              sa,
              fx,
              FOXY_W,
              dir,
              "foxy",
              foxyEnv,
              foxyRunwayMap,
            );
          let vy = foxyEnv.jumpVy;
          const desiredVx = dir * foxyEnv.runSpeed;
          for (let frame = 0; frame < 34; frame += 1) {
            vx +=
              (desiredVx - vx) *
              Math.min(1, FIXED_DT * ENGINE_PHYSICS.foxyAirControl);
            vy = Math.min(ENGINE_PHYSICS.maxFall, vy + ENGINE_PHYSICS.gravity * FIXED_DT);
            fx += vx * FIXED_DT;
            fy += vy * FIXED_DT;
            const body: Rect = { x: fx, y: fy, w: FOXY_W, h: FOXY_H };
            if (hitsStaticPlatform(level, body, "foxy") || hitsHazard(level, body)) {
              break;
            }
            const handX = fx + FOXY_W / 2;
            const handY = fy + 16;
            if (
              handY >= rope.y + 10 &&
              Math.hypot(handX - rope.x, handY - rope.y) <= rope.ropeLength
            ) {
              canGrab = true;
              break;
            }
          }
        }
      }

      if (canGrab) {
        grabSurfaces.push(sa);
      }
    }

    if (grabSurfaces.length === 0) continue;

    const releaseAngles = [0.35, 0.65, 0.95, 1.22];
    const releaseRadii = [
      rope.ropeLength,
      Math.max(BIRD_ROPE_CONFIG.minGrabRadius, rope.ropeLength * 0.8),
    ];
    const releaseOmegas = [0.9, 1.5, 2.2, 3.1, 4.0];
    const reachableTargets = new Map<string, { gateId?: string }>();

    for (const sb of surfaces) {
      const metaB = metaMap.get(sb.id);
      if (!metaB || !metaB.foxyStandable) continue;

      const maxSwingSpanX = rope.ropeLength * 2.1 + 220;
      if (sb.x > rope.x + maxSwingSpanX || sb.x + sb.w < rope.x - maxSwingSpanX) {
        continue;
      }

      let found: BodyTrajectoryOutcome | null = null;
      const dirs: Array<1 | -1> = [1, -1];
      for (const dir of dirs) {
        if (found) break;
        for (const r of releaseRadii) {
          if (found) break;
          for (const absAngle of releaseAngles) {
            if (found) break;
            const angle = dir * absAngle;
            const tipX = rope.x + Math.sin(angle) * r;
            const tipY = rope.y + Math.cos(angle) * r;
            const startX = tipX - FOXY_W / 2;
            const startY = tipY - 16;

            for (const absOmega of releaseOmegas) {
              if (found) break;
              const omega = dir * absOmega;
              const vTan = omega * r;
              const vx = vTan * Math.cos(angle);
              const vy = -vTan * Math.sin(angle) - BIRD_ROPE_CONFIG.releaseJumpLift;

              for (const steerScale of [1, 0]) {
                const res = simulateBodyTrajectory(level, {
                  startX,
                  startY,
                  w: FOXY_W,
                  h: FOXY_H,
                  vx,
                  vy,
                  target: sb,
                  steerVx: dir * foxyEnv.runSpeed * steerScale,
                  airControl: ENGINE_PHYSICS.foxyAirControl,
                  maxFrames: 170,
                  minLandingOverlap: 8,
                });
                if (res.reached) {
                  found = res;
                  break;
                }
              }
            }
          }
        }
      }

      if (found) {
        reachableTargets.set(sb.id, { gateId: found.gateId });
      }
    }

    for (const sa of grabSurfaces) {
      for (const [toId, info] of reachableTargets.entries()) {
        if (toId === sa.id) continue;
        // Prefer rope unlock lock; if a gate was also crossed and rope is unlocked, require the gate
        if (ropeReqId && info.gateId) continue;
        edges.push({
          fromId: sa.id,
          toId,
          role: "foxy",
          kind: "bird_rope",
          requiresMechanismId: ropeReqId ?? info.gateId,
          cost: 3.2,
        });
      }
    }
  }

  return edges;
}
