import type { LevelDef, StageModule } from "@hamsy/engine";
import type { PolarityGearworksProps } from "../../../props/polarity_gearworks/types.js";
import { GEARWORKS_THEME_ID } from "../gearworks.theme.js";

const POLARITY_2_1: PolarityGearworksProps = {
  conveyors: [
    { id: "conv-2-1-a", x: 240, y: 520, w: 160, h: 16, speed: 60, dir: -1, reversedBy: ["plate-2-1-conv"] },
    { id: "conv-2-1-b", x: 1620, y: 520, w: 140, h: 16, speed: 60, dir: 1, reversedBy: ["plate-2-1-conv2"] },
  ],
  cogPlatforms: [
    { id: "cog-2-1-a", cx: 320, cy: 360, orbitR: 44, w: 56, h: 14, speedRad: 1.4, phaseRad: 0, count: 1 },
  ],
  steamPistons: [
    { id: "sp-2-1-a", x: 180, y: 506, w: 38, h: 14, jetHeight: 90, activeSec: 1.4, restSec: 1.8, phaseSec: 0, mode: "lift", boostVy: -340 },
  ],
  magnetRails: [
    { id: "mr-2-1-a", x: 1020, y: 330, w: 200, h: 14 },
  ],
  polarityRelays: [
    { id: "rel-2-1-a", x: 304, y: 454, w: 32, h: 32, polarity: "plus", targetId: "conv-2-1-a", kind: "pinwheel", holdSec: 3.0 },
    { id: "rel-2-1-b", x: 1674, y: 454, w: 32, h: 32, polarity: "minus", targetId: "conv-2-1-b", kind: "pinwheel", holdSec: 3.0 },
  ],
};

export const ACT2_STAGE_1_LEVEL: LevelDef = {
  id: "act2-1",
  title: "2-1 · Foundry Intake",
  themeId: GEARWORKS_THEME_ID,
  worldWidth: 2400,
  worldHeight: 640,
  jetpackUnlocked: true,
  puzzleFlow: [
    {
      id: "2-1-block-a",
      name: "Intake Conveyor & 26px Conduit Chamber",
      zoneX: [20, 840],
      foxyExclusiveRole: "Cross intake conveyor, climb two Foxy-height timber steps, and cross High Intake Bridge",
      hamsyExclusiveRole: "Pulse pinwheel relay, roll 26px brass conduit into sealed valve chamber, and turn Intake Valve",
      exactSolution: "Both cross conv-2-1-a -> Hamsy rolls 26px conduit & turns valve-2-1-intake -> Foxy crosses High Bridge -> both meet at Checkpoint 1",
      softlockGuard: "26px conduit roof + upper gate seal out Foxy; chamber gate opens on valve turn so Hamsy walks out cleanly",
    },
    {
      id: "2-1-block-b",
      name: "148px Shadow Dash Chasm & Latch Conduit",
      zoneX: [840, 1620],
      foxyExclusiveRole: "Shadow Dash across 148px gear chasm and hold Foxy-only Plate to extend Chasm Bridge",
      hamsyExclusiveRole: "Cross extended bridge, roll 26px Latch Conduit, and pull Latch Lever to lock bridge & open mid gate",
      exactSolution: "Foxy Shadow Dashes chasm & holds plate-2-1-foxy -> Hamsy crosses & pulls valve-2-1-latch -> both enter Block C",
      softlockGuard: "Checkpoint 1 precedes chasm; Foxy jumps cleanly over 62px Latch Conduit roof",
    },
    {
      id: "2-1-block-c",
      name: "Acorn Jetpack Foundry Balcony & Exit",
      zoneX: [1620, 2380],
      foxyExclusiveRole: "Ride exit conveyor & wait at Exit Gate",
      hamsyExclusiveRole: "Grab Fuel Acorn Nut, Nut-Jetpack 180px to High Balcony, roll 26px duct, and pull Exit Lever",
      exactSolution: "Hamsy grabs nut-2-1 -> Nut-Jetpacks to y=340 balcony -> rolls duct & pulls valve-2-1-exit -> both exit",
      softlockGuard: "180px balcony exceeds Fox Toss (174px); Fuel Nut regrows automatically if spent early",
    },
  ],
  spawnFoxy: { x: 48, y: 468 },
  spawnHamsy: { x: 100, y: 498 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 640, kind: "stone" },
    { x: 2380, y: 0, w: 20, h: 640, kind: "stone" },
    { x: 0, y: 0, w: 2400, h: 20, kind: "stone" },

    // --- BLOCK A (x=20..800): Intake Conveyor + Sealed 26px Conduit Chamber ---
    { x: 20, y: 520, w: 780, h: 120, kind: "stone" },
    { x: 420, y: 450, w: 60, h: 14, kind: "timber" },
    { x: 488, y: 388, w: 62, h: 14, kind: "timber" },
    { x: 560, y: 326, w: 110, h: 168, kind: "tunnel_roof" },
    { x: 670, y: 426, w: 130, h: 26, kind: "stone" },
    { x: 784, y: 352, w: 16, h: 74, kind: "stone" },
    { x: 800, y: 326, w: 140, h: 22, kind: "mossy" },
    { x: 800, y: 20, w: 16, h: 234, kind: "stone" },

    // --- BLOCK B (x=800..1620): 144px Shadow Dash Chasm + 62px Latch Conduit ---
    { x: 800, y: 520, w: 244, h: 120, kind: "stone" },
    { x: 1188, y: 520, w: 1192, h: 120, kind: "stone" },
    { x: 1350, y: 458, w: 80, h: 36, kind: "tunnel_roof" },
    { x: 1550, y: 20, w: 18, h: 428, kind: "stone" },

    // --- BLOCK C (x=1620..2380): Conveyor + Acorn Jetpack High Balcony + Exit ---
    { x: 1940, y: 340, w: 220, h: 20, kind: "mossy" },
    { x: 1980, y: 274, w: 72, h: 40, kind: "tunnel_roof" },
    { x: 2220, y: 20, w: 18, h: 428, kind: "stone" },
  ],
  gearBridges: [
    { id: "bridge-2-1-a", x: 670, y: 326, w: 130, h: 18, controlledBy: ["valve-2-1-intake"], defaultExtended: false },
    { id: "bridge-2-1-chasm", x: 1044, y: 520, w: 144, h: 18, controlledBy: ["plate-2-1-foxy", "valve-2-1-latch"], defaultExtended: false },
  ],
  brassGates: [
    { id: "gate-2-1-chamber", x: 784, y: 452, w: 16, h: 68, controlledBy: ["valve-2-1-intake"] },
    { id: "gate-2-1-upper", x: 800, y: 254, w: 16, h: 72, controlledBy: ["valve-2-1-intake"] },
    { id: "gate-2-1-mid", x: 1550, y: 448, w: 18, h: 72, controlledBy: ["valve-2-1-latch"] },
    { id: "gate-2-1-exit", x: 2220, y: 448, w: 18, h: 72, controlledBy: ["valve-2-1-exit"] },
  ],
  valves: [
    { id: "valve-2-1-intake", x: 724, y: 520, kind: "valve", label: "INTAKE BRIDGE" },
    { id: "valve-2-1-latch", x: 1480, y: 520, kind: "lever", label: "LOCK CONDUIT" },
    { id: "valve-2-1-exit", x: 2100, y: 340, kind: "lever", label: "EXIT GATE" },
  ],
  plates: [
    { id: "plate-2-1-conv", x: 420, y: 512, w: 36, h: 8, weightRule: "any" },
    { id: "plate-2-1-foxy", x: 1236, y: 512, w: 48, h: 8, weightRule: "foxy" },
    { id: "plate-2-1-conv2", x: 1780, y: 512, w: 36, h: 8, weightRule: "any" },
  ],
  birdRopes: [],
  hazards: [
    { id: "gears-2-1-chasm", x: 1044, y: 610, w: 140, h: 30, kind: "gears" },
  ],
  sentries: [],
  sunseeds: [
    { id: "2-1-a", x: 320, y: 316 },
    { id: "2-1-b", x: 735, y: 294 },
    { id: "2-1-c", x: 1114, y: 454 },
    { id: "2-1-d", x: 1810, y: 380 },
    { id: "2-1-e", x: 2016, y: 320 },
  ],
  fuelNuts: [
    { id: "nut-2-1", x: 1860, y: 492 },
  ],
  checkpoints: [
    { id: "cp-2-1-b", x: 870, y: 520 },
    { id: "cp-2-1-c", x: 1820, y: 520 },
  ],
  exitGate: { x: 2290, y: 452, w: 56, h: 68 },
  hints: [
    { x: 310, y: 416, text: "HAMSY: [Q/C] Repulsor + Pinwheel · Roll 26px Conduit!" },
    { x: 1114, y: 416, text: "FOXY: [Shift] Shadow Dash -> Hold P1 Plate!" },
    { x: 1860, y: 432, text: "HAMSY: Fuel Nut -> [Enter] Jetpack 180px to Balcony!" },
  ],
  banter: [
    { id: "b21-1", speaker: "hamsy", text: "Grand Gearworks! My Repulsor Nozzle (+) will spin those copper pinwheels!", triggerX: 70 },
    { id: "b21-2", speaker: "foxy", text: "And my Magnet-Collar (-) pulls brass rails and counterweights. Stay sharp!", triggerX: 430 },
    { id: "b21-3", speaker: "hamsy", text: "Found a Fuel Acorn by the steam lift—boosting up to unlock the exit!", triggerX: 1810 },
  ],
  pluginProps: { polarity: POLARITY_2_1 },
};

export const ACT2_STAGE_1_MODULE: StageModule = {
  id: "act2-1",
  worldId: "world_2_gearworks",
  title: "2-1 · Foundry Intake",
  shortLabel: "2-1",
  difficulty: "normal",
  source: {
    kind: "handcrafted",
    level: ACT2_STAGE_1_LEVEL,
  },
};
