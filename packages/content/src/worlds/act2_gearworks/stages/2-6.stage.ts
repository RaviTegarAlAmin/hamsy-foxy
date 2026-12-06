import type { LevelDef, StageModule } from "@hamsy/engine";
import type { PolarityGearworksProps } from "../../../props/polarity_gearworks/types.js";
import { GEARWORKS_THEME_ID } from "../gearworks.theme.js";

const POLARITY_2_6: PolarityGearworksProps = {
  conveyors: [
    { id: "conv-2-6-a", x: 220, y: 1000, w: 160, h: 16, speed: 60, dir: -1, reversedBy: ["plate-2-6-conv", "rel-2-6-a"] },
    { id: "conv-2-6-b", x: 1250, y: 1000, w: 140, h: 16, speed: 55, dir: -1, reversedBy: ["valve-2-6-up1"] },
    { id: "conv-2-6-c", x: 3040, y: 1000, w: 120, h: 16, speed: 55, dir: 1, reversedBy: ["plate-2-6-conv2"] },
  ],
  cogPlatforms: [
    { id: "cog-2-6-a", cx: 300, cy: 800, orbitR: 42, w: 56, h: 14, speedRad: 1.35, phaseRad: 0, count: 1 },
    { id: "cog-2-6-b", cx: 2520, cy: 730, orbitR: 44, w: 58, h: 14, speedRad: -1.4, phaseRad: 0.7, count: 2 },
  ],
  steamPistons: [
    { id: "sp-2-6-a", x: 2200, y: 986, w: 38, h: 14, jetHeight: 75, activeSec: 1.4, restSec: 1.6, phaseSec: 0.2, mode: "lift", boostVy: -330 },
  ],
  magnetBlocks: [
    { id: "mb-2-6-a", x: 280, y: 874, w: 46, h: 46, minX: 220, maxX: 390, minY: 874, maxY: 874, axis: "x", speed: 165, activatesId: "aux-crown-a" },
  ],
  magnetRails: [
    { id: "mr-2-6-a", x: 1640, y: 840, w: 180, h: 14 },
  ],
  polarityRelays: [
    { id: "rel-2-6-a", x: 288, y: 934, w: 32, h: 32, polarity: "plus", targetId: "conv-2-6-a", kind: "pinwheel", holdSec: 3.0 },
    { id: "rel-2-6-b", x: 3280, y: 772, w: 32, h: 32, polarity: "plus", targetId: "aux-crown-b", kind: "pinwheel", holdSec: 3.0 },
  ],
};

export const ACT2_STAGE_6_LEVEL: LevelDef = {
  id: "act2-6",
  title: "2-6 · Dynamo Crown Finale",
  themeId: GEARWORKS_THEME_ID,
  worldWidth: 3600,
  worldHeight: 1200,
  jetpackUnlocked: true,
  puzzleFlow: [
    {
      id: "2-6-block-a",
      name: "Crown Intake Conveyor & 26px Conduit",
      zoneX: [20, 860],
      foxyExclusiveRole: "Cross intake conveyor and wait cleanly outside the 26px Conduit",
      hamsyExclusiveRole: "Pulse Pinwheel Relay, roll 26px Conduit, and turn Intake Valve to open Intake Gate",
      exactSolution: "Cross conv-2-6-a -> Hamsy rolls 26px conduit & turns valve-2-6-intake -> both enter Split Crown",
      softlockGuard: "26px conduit seals out Foxy; Intake Gate opens full corridor",
    },
    {
      id: "2-6-block-b",
      name: "1,000px Split-Lane Dynamo Crown (270px Separation)",
      zoneX: [860, 2120],
      foxyExclusiveRole: "Decoy Crow Sentry, hold Lower P1 Plates #1/#2 (y=1000), and Shadow Dash 148px chasm",
      hamsyExclusiveRole: "Nut-Jetpack to Upper Crown Catwalk (y=730), roll 26px ducts, and open Lower Gates #1/#2",
      exactSolution: "Hamsy boosts to y=730 -> Foxy holds plate-2-6-f1 -> Hamsy pulls valve-2-6-up1 -> Foxy dashes chasm & holds plate-2-6-f2 -> Hamsy turns valve-2-6-up2 & drops",
      softlockGuard: "270px split-lane keeps both heroes HUD-safe; regrowing Fuel Nut & mutual valves prevent softlocks",
    },
    {
      id: "2-6-block-c",
      name: "280px Bird-Rope Dynamo Chasm & Latch Conduit",
      zoneX: [2120, 2960],
      foxyExclusiveRole: "Swing Bird-Rope across 280px chasm and hold Heavy P1 Plate to extend Chasm Bridge",
      hamsyExclusiveRole: "Cross Chasm Bridge, roll 26px Latch Conduit, and pull Latch Lever to lock bridge & open Mid Gate",
      exactSolution: "Foxy swings rope-2-6-a & holds plate-2-6-foxy -> Hamsy crosses & pulls valve-2-6-latch -> both enter Block D",
      softlockGuard: "Checkpoint 2 precedes chasm; 280px chasm exceeds Foxy Shadow Dash range",
    },
    {
      id: "2-6-block-d",
      name: "Dynamo Crown Balcony & Gatehouse Exit",
      zoneX: [2960, 3580],
      foxyExclusiveRole: "Cross exit conveyor and wait at Exit Gate",
      hamsyExclusiveRole: "Grab Fuel Nut, Nut-Jetpack 180px to Crown Balcony, roll 26px duct, pulse relay, and pull Exit Lever",
      exactSolution: "Hamsy grabs nut-2-6-exit -> Nut-Jetpacks to y=820 balcony -> pulls valve-2-6-exit -> both exit to Boss 2-7",
      softlockGuard: "180px balcony exceeds Fox Toss; regrowing Fuel Nut prevents softlocks",
    },
  ],
  spawnFoxy: { x: 48, y: 948 },
  spawnHamsy: { x: 100, y: 978 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 1200, kind: "stone" },
    { x: 3580, y: 0, w: 20, h: 1200, kind: "stone" },
    { x: 0, y: 0, w: 3600, h: 20, kind: "stone" },

    // --- BLOCK A (x=20..860): Intake Conveyor + 26px Conduit ---
    { x: 20, y: 1000, w: 460, h: 200, kind: "stone" },
    { x: 480, y: 1026, w: 60, h: 174, kind: "stone" },
    { x: 540, y: 1000, w: 1100, h: 200, kind: "stone" },
    { x: 590, y: 934, w: 80, h: 40, kind: "tunnel_roof" },
    { x: 800, y: 20, w: 18, h: 908, kind: "stone" },

    // --- BLOCK B (x=860..2120): Split-Lane (Lower y=1000, Upper y=730 -> 270px diff) ---
    { x: 980, y: 820, w: 96, h: 18, kind: "mossy" },
    { x: 1054, y: 775, w: 64, h: 16, kind: "timber" },
    { x: 1120, y: 730, w: 940, h: 24, kind: "mossy" },
    { x: 1160, y: 664, w: 80, h: 40, kind: "tunnel_roof" },
    { x: 1160, y: 20, w: 80, h: 644, kind: "stone" },
    { x: 1400, y: 20, w: 18, h: 638, kind: "stone" },
    { x: 1480, y: 664, w: 72, h: 40, kind: "tunnel_roof" },
    { x: 1860, y: 20, w: 18, h: 638, kind: "stone" },

    { x: 1520, y: 754, w: 18, h: 174, kind: "stone" },
    { x: 1788, y: 1000, w: 592, h: 200, kind: "stone" },
    { x: 2020, y: 754, w: 18, h: 174, kind: "stone" },

    // --- BLOCK C (x=2120..2960): 280px Bird-Rope Chasm + Latch Conduit ---
    { x: 2660, y: 1000, w: 920, h: 200, kind: "stone" },
    { x: 2780, y: 934, w: 72, h: 40, kind: "tunnel_roof" },
    { x: 2940, y: 20, w: 18, h: 908, kind: "stone" },

    // --- BLOCK D (x=2960..3580): Acorn Jetpack Crown Balcony + Exit ---
    { x: 3140, y: 820, w: 230, h: 20, kind: "mossy" },
    { x: 3180, y: 754, w: 72, h: 40, kind: "tunnel_roof" },
    { x: 3420, y: 20, w: 18, h: 908, kind: "stone" },
  ],
  gearBridges: [
    { id: "bridge-2-6-chasm", x: 2380, y: 1000, w: 280, h: 18, controlledBy: ["plate-2-6-foxy", "valve-2-6-latch"], defaultExtended: false },
  ],
  brassGates: [
    { id: "gate-2-6-intake", x: 800, y: 928, w: 18, h: 72, controlledBy: ["valve-2-6-intake"] },
    { id: "gate-2-6-up1", x: 1400, y: 658, w: 18, h: 72, controlledBy: ["plate-2-6-f1"] },
    { id: "gate-2-6-low1", x: 1520, y: 928, w: 18, h: 72, controlledBy: ["valve-2-6-up1"] },
    { id: "gate-2-6-up2", x: 1860, y: 658, w: 18, h: 72, controlledBy: ["plate-2-6-f2"] },
    { id: "gate-2-6-low2", x: 2020, y: 928, w: 18, h: 72, controlledBy: ["valve-2-6-up2"] },
    { id: "gate-2-6-mid", x: 2940, y: 928, w: 18, h: 72, controlledBy: ["valve-2-6-latch"] },
    { id: "gate-2-6-exit", x: 3420, y: 928, w: 18, h: 72, controlledBy: ["valve-2-6-exit"] },
  ],
  valves: [
    { id: "valve-2-6-intake", x: 720, y: 1000, kind: "valve", label: "CROWN INTAKE" },
    { id: "valve-2-6-up1", x: 1580, y: 730, kind: "lever", label: "LOWER GATE 1" },
    { id: "valve-2-6-up2", x: 1960, y: 730, kind: "valve", label: "LOWER GATE 2" },
    { id: "valve-2-6-latch", x: 2880, y: 1000, kind: "lever", label: "LOCK CROWN SPAN" },
    { id: "valve-2-6-exit", x: 3330, y: 820, kind: "lever", label: "TO LEVIATHAN" },
  ],
  plates: [
    { id: "plate-2-6-conv", x: 410, y: 992, w: 40, h: 8, weightRule: "any" },
    { id: "plate-2-6-f1", x: 1350, y: 992, w: 48, h: 8, weightRule: "foxy" },
    { id: "plate-2-6-f2", x: 1810, y: 992, w: 48, h: 8, weightRule: "foxy" },
    { id: "plate-2-6-foxy", x: 2700, y: 992, w: 48, h: 8, weightRule: "foxy" },
    { id: "plate-2-6-conv2", x: 3200, y: 992, w: 40, h: 8, weightRule: "any" },
  ],
  birdRopes: [
    { id: "rope-2-6-a", x: 2520, y: 800, ropeLength: 185 },
  ],
  hazards: [
    { id: "gears-2-6-dash", x: 1644, y: 1160, w: 140, h: 40, kind: "gears" },
    { id: "gears-2-6-chasm", x: 2384, y: 1160, w: 272, h: 40, kind: "gears" },
  ],
  sentries: [
    { id: "crow-2-6-1", x: 1230, y: 850, minX: 1160, maxX: 1320, speed: 62, visionRange: 190, visionHeight: 140 },
  ],
  sunseeds: [
    { id: "2-6-a", x: 510, y: 994 },
    { id: "2-6-b", x: 1516, y: 706 },
    { id: "2-6-c", x: 1714, y: 900 },
    { id: "2-6-d", x: 2520, y: 890 },
    { id: "2-6-e", x: 3216, y: 798 },
  ],
  fuelNuts: [
    { id: "nut-2-6-split", x: 920, y: 972 },
    { id: "nut-2-6-exit", x: 3020, y: 972 },
  ],
  checkpoints: [
    { id: "cp-2-6-b", x: 880, y: 1000 },
    { id: "cp-2-6-c", x: 2140, y: 1000 },
    { id: "cp-2-6-d", x: 2980, y: 1000 },
  ],
  exitGate: { x: 3490, y: 932, w: 56, h: 68 },
  hints: [
    { x: 290, y: 900, text: "HAMSY: [Q/C] Repulsor + Pinwheel · Roll 26px Conduit!" },
    { x: 940, y: 920, text: "HAMSY: Jetpack to Crown Catwalk · FOXY: Hold Lower Plates!" },
    { x: 2520, y: 750, text: "FOXY: [E] Bird-Rope 280px -> Hold Heavy P1 Plate!" },
  ],
  banter: [
    { id: "b26-1", speaker: "foxy", text: "Dynamo Crown ahead—Corvus's Leviathan waits past this gatehouse.", triggerX: 70 },
    { id: "b26-2", speaker: "hamsy", text: "Split lanes again! Keep the lower plates weighted while I open the valves!", triggerX: 890 },
    { id: "b26-3", speaker: "foxy", text: "Reunited at the bridge! Next stop: the Leviathan Turbine Hall.", triggerX: 2970 },
  ],
  pluginProps: { polarity: POLARITY_2_6 },
};

export const ACT2_STAGE_6_MODULE: StageModule = {
  id: "act2-6",
  worldId: "world_2_gearworks",
  title: "2-6 · Dynamo Crown Finale",
  shortLabel: "2-6",
  difficulty: "hard",
  source: {
    kind: "handcrafted",
    level: ACT2_STAGE_6_LEVEL,
  },
};
