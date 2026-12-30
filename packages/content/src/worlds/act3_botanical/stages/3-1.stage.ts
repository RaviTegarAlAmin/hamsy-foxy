import type { LevelDef, StageModule } from "@hamsy/engine";
import type { BotanicalConservatoryProps } from "../../../props/botanical_conservatory/types.js";
import { BOTANICAL_THEME_ID } from "../botanical.theme.js";

const BOTANICAL_3_1: BotanicalConservatoryProps = {
  sunEmitters: [
    { id: "sun-3-1-ground", x: 120, y: 506, dir: "right", maxRange: 1200 },
    { id: "sun-3-1-terrace", x: 1460, y: 250, dir: "right", maxRange: 1200 },
  ],
  sunPrisms: [
    {
      id: "prism-3-1-ground",
      x: 260,
      y: 490,
      w: 32,
      h: 32,
      dir: "up",
      allowedDirs: ["up", "right"],
      role: "foxy",
    },
    {
      id: "prism-3-1-terrace",
      x: 1520,
      y: 234,
      w: 32,
      h: 32,
      dir: "down",
      allowedDirs: ["down", "right"],
      role: "foxy",
    },
  ],
  solarBlooms: [
    { id: "bloom-3-1-ground", x: 360, y: 490, w: 32, h: 32, targetId: "sig-3-1-bloom-a", latch: true },
    { id: "bloom-3-1-terrace", x: 1620, y: 234, w: 32, h: 32, targetId: "sig-3-1-bloom-b", latch: true },
  ],
  sapNozzles: [
    { id: "nozzle-3-1-ground", x: 180, y: 532, w: 40, h: 28, targetId: "sig-3-1-sap-a", latch: true },
    { id: "nozzle-3-1-terrace", x: 1120, y: 412, w: 40, h: 28, targetId: "sig-3-1-sap-b", latch: true },
  ],
  sapPads: [
    { id: "pad-3-1-ground", x: 930, y: 548, w: 64, h: 12, bounceVy: -540, controlledBy: ["sig-3-1-sap-a"] },
    { id: "pad-3-1-terrace", x: 1260, y: 428, w: 64, h: 12, bounceVy: -540, controlledBy: ["sig-3-1-sap-b"] },
  ],
};

export const ACT3_STAGE_1_LEVEL: LevelDef = {
  id: "act3-1",
  title: "3-1 · Sunlit Atrium",
  themeId: BOTANICAL_THEME_ID,
  worldWidth: 2140,
  worldHeight: 680,
  jetpackUnlocked: false,
  puzzleFlow: [
    {
      id: "blk-3-1-a",
      name: "Sunlit Threshold",
      zoneX: [20, 438],
      foxyExclusiveRole: "Rotate the Sun-Prism to redirect the beam into the Solar Bloom",
      hamsyExclusiveRole: "Wrench the Sap Nozzle to pressurize the terrace Sap Pad",
      exactSolution: "Hamsy pressurizes nozzle A; Foxy aims prism A right into bloom A; both pass gate A and bounce on pad A",
      softlockGuard: "Prism and nozzle are repeatable within the ground surface; bloom and nozzle latch their signals",
    },
    {
      id: "blk-3-1-b",
      name: "Amber Terrace Lift",
      zoneX: [1040, 1400],
      foxyExclusiveRole: "Rotate ground prism for Hamsy's gate access and ride the second Sap Pad",
      hamsyExclusiveRole: "Pressurize nozzle B to extend gate B and energize pad B",
      exactSolution: "Hamsy activates nozzle B on terrace 1; Foxy rides pad B after the gate opens",
      softlockGuard: "Nozzle B sits before gate B; both pad and gate stay reachable from terrace 1",
    },
    {
      id: "blk-3-1-c",
      name: "Glasshouse Landing",
      zoneX: [1360, 2120],
      foxyExclusiveRole: "Reflect the high beam into bloom B to unlatch the final gate",
      hamsyExclusiveRole: "Maintain nozzle B pressure and cross the opened terrace gate",
      exactSolution: "Both bounce to terrace 2; Foxy rotates prism B right; both enter the exit gate",
      softlockGuard: "Terrace 2 prism stays reachable; latched signals prevent re-lock",
    },
  ],
  spawnFoxy: { x: 48, y: 508 },
  spawnHamsy: { x: 100, y: 538 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 680, kind: "stone" },
    { x: 2120, y: 0, w: 20, h: 680, kind: "stone" },
    { x: 0, y: 0, w: 2140, h: 20, kind: "stone" },
    { x: 20, y: 560, w: 1020, h: 120, kind: "stone" },
    { x: 440, y: 20, w: 18, h: 400, kind: "stone" },
    { x: 1040, y: 440, w: 360, h: 22, kind: "mossy" },
    { x: 1360, y: 320, w: 760, h: 22, kind: "mossy" },
    { x: 1760, y: 20, w: 18, h: 160, kind: "stone" },
  ],
  gearBridges: [],
  brassGates: [
    {
      id: "gate-3-1-a",
      x: 440,
      y: 420,
      w: 18,
      h: 140,
      controlledBy: ["sig-3-1-bloom-a", "sig-3-1-sap-a"],
      requireAll: true,
    },
    {
      id: "gate-3-1-b",
      x: 1760,
      y: 180,
      w: 18,
      h: 140,
      controlledBy: ["sig-3-1-bloom-b", "sig-3-1-sap-b"],
      requireAll: true,
    },
  ],
  valves: [],
  plates: [],
  birdRopes: [],
  hazards: [{ id: "thorns-3-1-void", x: 1044, y: 640, w: 1072, h: 40, kind: "thorns" }],
  sentries: [],
  sunseeds: [
    { id: "seed-3-1-a", x: 320, y: 540 },
    { id: "seed-3-1-b", x: 760, y: 540 },
    { id: "seed-3-1-c", x: 1180, y: 420 },
    { id: "seed-3-1-d", x: 1500, y: 300 },
    { id: "seed-3-1-e", x: 1850, y: 300 },
  ],
  fuelNuts: [],
  checkpoints: [
    { id: "cp-3-1-a", x: 540, y: 560 },
    { id: "cp-3-1-b", x: 1090, y: 440 },
    { id: "cp-3-1-c", x: 1410, y: 320 },
  ],
  exitGate: { x: 1960, y: 252, w: 56, h: 68 },
  hints: [
    { x: 140, y: 470, text: "HAMSY: Wrench the Amber Nozzle [S] to feed the Sap Pad" },
    { x: 300, y: 450, text: "FOXY: Tap [S] beside a Sun-Prism to redirect the Sun Beam" },
    { x: 1010, y: 360, text: "CO-OP: Both latches-green gates need Sun Bloom AND Sap Nozzle" },
  ],
  banter: [
    { id: "b31-1", speaker: "foxy", text: "Sunlit Atrium! Pretty glass-and-lots of polished prisms.", triggerX: 70 },
    { id: "b31-2", speaker: "hamsy", text: "I'll crank the sap nozzle; you tilt that sun-prism so the bloom wakes up!", triggerX: 170 },
    { id: "b31-3", speaker: "foxy", text: "Gate A's open! Step on the glowing sap pad and bounce to the terrace!", triggerX: 470 },
    { id: "b31-4", speaker: "hamsy", text: "Hip-hip-hooray! One more nozzle up top and we reach the conservatory exit!", triggerX: 1080 },
  ],
  pluginProps: { botanical: BOTANICAL_3_1 },
};

export const ACT3_STAGE_1_MODULE: StageModule = {
  id: "act3-1",
  worldId: "world_3_botanical",
  title: "3-1 · Sunlit Atrium",
  shortLabel: "3-1",
  difficulty: "normal",
  source: { kind: "handcrafted", level: ACT3_STAGE_1_LEVEL },
};
