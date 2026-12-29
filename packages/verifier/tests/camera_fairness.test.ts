import "@hamsy/content";
import { describe, expect, it } from "vitest";
import {
  FIXED_DT,
  type BossStagePropConfig,
  type CameraViewMode,
  type LevelDef,
  computeCameraView,
  createLevelStateFromDef,
  ensureBossRuntime,
  getBossBlueprint,
  getBossCameraRect,
  projectWorldToScreen,
  resolveStageLevel,
  stepGame,
} from "@hamsy/engine";
import {
  computeBossCoopInputs,
  evaluateCameraVisibility,
  evaluateStageFairness,
  playtestWithHumanJitter,
} from "../src/index.js";

const STANDARD_STAGES = [
  "act1-1",
  "act1-2",
  "act1-3",
  "act1-4",
  "act1-5",
  "act1-6",
  "act2-1",
  "act2-2",
  "act2-3",
  "act2-4",
  "act2-5",
  "act2-6",
];

describe("Playtester V3 — Temporal Fairness Judge & Camera Visibility Gate", () => {
  it("flags synthetic fallingBlock -> timed_flip vertical chain as IMPOSSIBLE", () => {
    const unfairLevel: LevelDef = {
      ...resolveStageLevel("act1-1"),
      id: "synthetic-unfair",
      platforms: [{ x: 0, y: 500, w: 800, h: 40, kind: "stone" }],
      pluginProps: {
        kinetics: {
          fallingBlocks: [
            { id: "fb-1", x: 300, y: 400, w: 70, h: 14, shakeSec: 0.5, fallSec: 0.45, respawnSec: 1.8 },
          ],
          trapPlatforms: [
            { id: "tf-1", kind: "timed_flip", x: 360, y: 360, w: 70, h: 14, solidSec: 2.4, openSec: 1.0, phaseSec: 0 },
          ],
        },
      },
    };
    const report = evaluateStageFairness(unfairLevel);
    expect(report.ok).toBe(false);
    expect(report.grade).toBe("IMPOSSIBLE");
    expect(report.impossibleCount).toBeGreaterThanOrEqual(1);
    expect(report.maxUnstableVerticalChain).toBeGreaterThan(1);
  });

  for (const stageId of STANDARD_STAGES) {
    it(`${stageId} passes Playtester V3 Stable-Plate & Temporal Fairness (0 IMPOSSIBLE/BRUTAL, maxUnstableVerticalChain <= 1)`, () => {
      const level = resolveStageLevel(stageId);
      const report = evaluateStageFairness(level);
      expect(report.issues).toEqual([]);
      expect(report.maxUnstableVerticalChain).toBeLessThanOrEqual(1);
      expect(report.impossibleCount).toBe(0);
      expect(report.brutalCount).toBe(0);
      expect(["EASY", "FAIR", "HARD"]).toContain(report.grade);
      expect(report.ok).toBe(true);
    });
  }

  for (const stageId of STANDARD_STAGES) {
    it(
      `${stageId} passes Mode-Smart Co-op Camera Visibility Gate (0 HUD/bottom clip frames across solo, local2p, online)`,
      { timeout: 15000 },
      () => {
        const level = resolveStageLevel(stageId);
        const camReport = evaluateCameraVisibility(level, [
          "solo",
          "local2p",
          "online",
        ]);
        for (const mode of ["solo", "local2p", "online"] as CameraViewMode[]) {
          expect(camReport.modes[mode].hudClipFrames).toBe(0);
          expect(camReport.modes[mode].bottomClipFrames).toBe(0);
          expect(camReport.modes[mode].ok).toBe(true);
        }
        expect(camReport.ok).toBe(true);
      },
    );
  }

  it("act1-6 Crow's-Nest split-lane vertical separation is <= 310px", () => {
    const level = resolveStageLevel("act1-6");
    // Upper rigging main deck vs Lower hull gantry deck
    const upperDecks = level.platforms.filter(
      (p) => p.x >= 1580 && p.x <= 2860 && p.h <= 24 && p.w >= 140,
    );
    const lowerDecks = level.platforms.filter(
      (p) => p.x >= 1480 && p.x <= 2800 && p.h >= 100 && p.w >= 280,
    );
    expect(upperDecks.length).toBeGreaterThan(0);
    expect(lowerDecks.length).toBeGreaterThan(0);
    const minUpperY = Math.min(...upperDecks.map((p) => p.y));
    const maxLowerY = Math.max(...lowerDecks.map((p) => p.y));
    expect(maxLowerY - minUpperY).toBeLessThanOrEqual(310);
  });

  it("act1-7 Boss Arena keeps both heroes HUD-safe & ground-visible across solo, local2p, and online", () => {
    const level = resolveStageLevel("act1-7");
    let state = createLevelStateFromDef(level, -1, 0);
    const modes: CameraViewMode[] = ["solo", "local2p", "online"];
    const clipCounts: Record<CameraViewMode, { hud: number; bot: number }> = {
      solo: { hud: 0, bot: 0 },
      local2p: { hud: 0, bot: 0 },
      online: { hud: 0, bot: 0 },
    };

    const cfg = level.pluginProps?.boss as BossStagePropConfig;
    const bp = getBossBlueprint(cfg.bossId)!;
    for (let tick = 0; tick < 2400; tick += 1) {
      const rt = ensureBossRuntime(state);
      if (!rt || rt.behavior === "defeated") break;
      const { foxyIn, hamsyIn } = computeBossCoopInputs(state, cfg, bp, tick);
      state = stepGame(state, foxyIn, hamsyIn, FIXED_DT);
      if (tick < 20) continue;

      const bossRect = getBossCameraRect(state.stageKind, state.pluginState);
      for (const mode of modes) {
        const cam = computeCameraView(
          state.foxy,
          state.hamsy,
          state.worldWidth,
          state.worldHeight,
          { mode, activeRole: tick % 2 === 0 ? "foxy" : "hamsy", bossRect },
        );
        const heroes =
          mode === "local2p"
            ? [state.foxy, state.hamsy]
            : [tick % 2 === 0 ? state.foxy : state.hamsy];
        for (const h of heroes) {
          const top = projectWorldToScreen(h.x, h.y, cam);
          const bot = projectWorldToScreen(h.x, h.y + h.h, cam);
          if (top.y < 88) clipCounts[mode].hud += 1;
          if (bot.y > 500) clipCounts[mode].bot += 1;
        }
      }
    }

    for (const mode of modes) {
      expect(clipCounts[mode].hud).toBe(0);
      expect(clipCounts[mode].bot).toBe(0);
    }
  });

  for (const stageId of ["act1-4", "act1-5", "act1-6"]) {
    it(
      `${stageId} clears playtestWithHumanJitter (0s / 0.7s / 1.4s offsets + 200ms post-landing pause)`,
      { timeout: 25000 },
      () => {
        const level = resolveStageLevel(stageId);
        const jitter = playtestWithHumanJitter(level, [0, 0.7, 1.4], 200);
        expect(
          jitter.ok,
          `${stageId} jitter failed: ${JSON.stringify(
            jitter.runs.map((r) => ({
              offsetSec: r.offsetSec,
              cleared: r.cleared,
              frames: r.frames,
              tail: r.notes.slice(-4),
            })),
          )}`,
        ).toBe(true);
        for (const run of jitter.runs) {
          expect(run.cleared).toBe(true);
        }
      },
    );
  }
});
