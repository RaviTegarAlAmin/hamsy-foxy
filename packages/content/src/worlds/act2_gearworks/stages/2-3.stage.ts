import type { LevelDef, StageModule } from "@hamsy/engine";
import type { PolarityGearworksProps } from "../../../props/polarity_gearworks/types.js";
import { GEARWORKS_THEME_ID } from "../gearworks.theme.js";

const POLARITY_2_3: PolarityGearworksProps = {
  conveyors: [
    { id: "conv-2-3-a", x: 300, y: 560, w: 140, h: 16, speed: 60, dir: -1, reversedBy: ["plate-2-3-conv"] },
    { id: "conv-2-3-b", x: 1880, y: 560, w: 140, h: 16, speed: 60, dir: 1, reversedBy: ["valve-2-3-exit"] },
  ],
  steamPistons: [
    { id: "sp-2-3-a", x: 2500, y: 546, w: 40, h: 14, jetHeight: 165, activeSec: 1.4, restSec: 0.9, phaseSec: 0.1, mode: "lift", boostVy: -485 },
  ],
  magnetBlocks: [
    { id: "mb-2-3-a", x: 350, y: 430, w: 46, h: 46, minX: 250, maxX: 430, minY: 430, maxY: 430, axis: "x", speed: 170, activatesId: "conv-2-3-a" },
    { id: "mb-2-3-b", x: 2070, y: 420, w: 46, h: 46, minX: 2070, maxX: 2070, minY: 360, maxY: 460, axis: "y", speed: 160, activatesId: "aux-counterweight-2-3" },
  ],
  magnetRails: [
    { id: "mr-2-3-a", x: 260, y: 360, w: 220, h: 14 },
    { id: "mr-2-3-b", x: 1960, y: 380, w: 220, h: 14 },
  ],
  polarityRelays: [
    { id: "rel-2-3-a", x: 350, y: 496, w: 32, h: 32, polarity: "minus", targetId: "conv-2-3-a", kind: "pinwheel", holdSec: 3.0 },
    { id: "rel-2-3-b", x: 2370, y: 326, w: 28, h: 28, polarity: "plus", targetId: "conv-2-3-b", kind: "conduit_relay", holdSec: 3.0 },
  ],
};

export const ACT2_STAGE_3_LEVEL: LevelDef = {
  id: "act2-3",
  title: "2-3 · Counterweight Smeltery",
  themeId: GEARWORKS_THEME_ID,
  worldWidth: 2800,
  worldHeight: 740,
  jetpackUnlocked: true,
  puzzleFlow: [
    {
      id: "2-3-block-a",
      name: "Magnet Counterweight, 26px Trench & Intake Conduit",
      zoneX: [20, 920],
      foxyExclusiveRole: "Pull overhead Magnet Block/Rail (-), cross recessed 26px floor trench, and leap over Smeltery Conduit",
      hamsyExclusiveRole: "Cross intake conveyor, navigate 26px floor trench & 26px conduit, and turn Smeltery Intake Valve",
      exactSolution: "Cross conv-2-3-a & 26px trench -> Hamsy rolls 26px conduit & turns valve-2-3-intake -> both enter Block B",
      softlockGuard: "26px floor trench step is easily climbed by both; Smeltery Gate opens full corridor once valve turns",
    },
    {
      id: "2-3-block-b",
      name: "Crow Sentry Patrol & 280px Bird-Rope Chasm",
      zoneX: [920, 1880],
      foxyExclusiveRole: "Drop Clockwork Decoy [F] to freeze Crow Sentry, swing Bird-Rope across 280px chasm, and hold P1 Plate",
      hamsyExclusiveRole: "Cross under distracted Crow, walk across Chasm Bridge, roll 26px Latch Conduit, and pull Latch Lever",
      exactSolution: "Foxy Decoys Crow -> swings rope-2-3-a & holds plate-2-3-foxy -> Hamsy crosses & pulls valve-2-3-latch",
      softlockGuard: "Checkpoint 1 precedes Crow & chasm; 280px chasm exceeds Foxy Shadow Dash range",
    },
    {
      id: "2-3-block-c",
      name: "Steam Piston Counterweight Tower & Exit",
      zoneX: [1880, 2780],
      foxyExclusiveRole: "Glide under Magnet Rail (-), tug Counterweight Block, and hold at Smeltery Exit Gate",
      hamsyExclusiveRole: "Grab Fuel Nut, Nut-Jetpack 180px to Upper Smeltery Deck, roll 26px duct, and pull Exit Lever",
      exactSolution: "Hamsy grabs nut-2-3 -> Nut-Jetpacks to y=380 deck -> rolls duct & pulls valve-2-3-exit -> both exit",
      softlockGuard: "180px deck exceeds Fox Toss; regrowing Fuel Nut prevents early-use softlock",
    },
  ],
  spawnFoxy: { x: 48, y: 508 },
  spawnHamsy: { x: 100, y: 538 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 740, kind: "stone" },
    { x: 2780, y: 0, w: 20, h: 740, kind: "stone" },
    { x: 0, y: 0, w: 2800, h: 20, kind: "stone" },

    // --- BLOCK A (x=20..920): Conveyor + 26px Floor Trench + 26px Smeltery Conduit ---
    { x: 20, y: 560, w: 480, h: 180, kind: "stone" },
    { x: 500, y: 586, w: 70, h: 154, kind: "stone" },
    { x: 570, y: 560, w: 350, h: 180, kind: "stone" },
    { x: 700, y: 490, w: 80, h: 44, kind: "tunnel_roof" },
    { x: 880, y: 20, w: 18, h: 468, kind: "stone" },

    // --- BLOCK B (x=920..1880): Crow Sentry + 280px Bird-Rope Chasm + Latch Conduit ---
    { x: 920, y: 560, w: 380, h: 180, kind: "stone" },
    { x: 1580, y: 560, w: 1200, h: 180, kind: "stone" },
    { x: 1700, y: 498, w: 72, h: 36, kind: "tunnel_roof" },
    { x: 1844, y: 20, w: 18, h: 468, kind: "stone" },

    // --- BLOCK C (x=1880..2780): Conveyor + Counterweight + Jetpack Smeltery Deck ---
    { x: 2160, y: 380, w: 240, h: 22, kind: "mossy" },
    { x: 2200, y: 314, w: 72, h: 40, kind: "tunnel_roof" },
    { x: 2560, y: 20, w: 18, h: 468, kind: "stone" },
  ],
  gearBridges: [
    { id: "bridge-2-3-chasm", x: 1300, y: 560, w: 280, h: 18, controlledBy: ["plate-2-3-foxy", "valve-2-3-latch"], defaultExtended: false },
  ],
  brassGates: [
    { id: "gate-2-3-intake", x: 880, y: 488, w: 18, h: 72, controlledBy: ["valve-2-3-intake"] },
    { id: "gate-2-3-mid", x: 1844, y: 488, w: 18, h: 72, controlledBy: ["valve-2-3-latch"] },
    { id: "gate-2-3-exit", x: 2560, y: 488, w: 18, h: 72, controlledBy: ["valve-2-3-exit"] },
  ],
  valves: [
    { id: "valve-2-3-intake", x: 830, y: 560, kind: "valve", label: "SMELTERY GATE" },
    { id: "valve-2-3-latch", x: 1800, y: 560, kind: "lever", label: "LOCK SMELTERY SPAN" },
    { id: "valve-2-3-exit", x: 2340, y: 380, kind: "lever", label: "EXIT GATE" },
  ],
  plates: [
    { id: "plate-2-3-conv", x: 454, y: 552, w: 40, h: 8, weightRule: "any" },
    { id: "plate-2-3-foxy", x: 1620, y: 552, w: 48, h: 8, weightRule: "foxy" },
  ],
  birdRopes: [
    { id: "rope-2-3-a", x: 1440, y: 360, ropeLength: 185 },
  ],
  hazards: [
    { id: "gears-2-3-1", x: 1304, y: 700, w: 272, h: 40, kind: "gears" },
  ],
  sentries: [
    { id: "crow-2-3-1", x: 1120, y: 410, minX: 1050, maxX: 1220, speed: 62, visionRange: 210, visionHeight: 140 },
  ],
  sunseeds: [
    { id: "2-3-a", x: 372, y: 396 },
    { id: "2-3-b", x: 535, y: 556 },
    { id: "2-3-c", x: 1440, y: 470 },
    { id: "2-3-d", x: 2520, y: 410 },
    { id: "2-3-e", x: 2236, y: 358 },
  ],
  fuelNuts: [
    { id: "nut-2-3", x: 2110, y: 532 },
  ],
  checkpoints: [
    { id: "cp-2-3-b", x: 960, y: 560 },
    { id: "cp-2-3-c", x: 2050, y: 560 },
  ],
  exitGate: { x: 2660, y: 492, w: 56, h: 68 },
  hints: [
    { x: 370, y: 332, text: "FOXY: Hold [Q/C] Magnet-Collar (-) under Rail & Block!" },
    { x: 1080, y: 368, text: "FOXY: [F] Decoy Crow -> [E] Bird-Rope 280px -> P1 Plate!" },
    { x: 2180, y: 470, text: "HAMSY: Fuel Nut -> [Enter] Jetpack 180px to Exit Lever!" },
  ],
  banter: [
    { id: "b23-1", speaker: "foxy", text: "Smeltery heat's rising—hold on while I tug that Magnet Counterweight!", triggerX: 75 },
    { id: "b23-2", speaker: "foxy", text: "Crow Sentry up ahead! Dropping a Clockwork Decoy before I swing across.", triggerX: 950 },
    { id: "b23-3", speaker: "hamsy", text: "Last Fuel Nut by the counterweight—boosting up to crack the Exit Gate!", triggerX: 2050 },
  ],
  pluginProps: { polarity: POLARITY_2_3 },
};

export const ACT2_STAGE_3_MODULE: StageModule = {
  id: "act2-3",
  worldId: "world_2_gearworks",
  title: "2-3 · Counterweight Smeltery",
  shortLabel: "2-3",
  difficulty: "normal",
  source: {
    kind: "handcrafted",
    level: ACT2_STAGE_3_LEVEL,
  },
};
