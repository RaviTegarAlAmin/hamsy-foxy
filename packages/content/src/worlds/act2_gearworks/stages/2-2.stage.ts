import type { LevelDef, StageModule } from "@hamsy/engine";
import type { PolarityGearworksProps } from "../../../props/polarity_gearworks/types.js";
import { GEARWORKS_THEME_ID } from "../gearworks.theme.js";

const POLARITY_2_2: PolarityGearworksProps = {
  conveyors: [
    { id: "conv-2-2-a", x: 840, y: 472, w: 120, h: 16, speed: 60, dir: 1, reversedBy: ["plate-2-2-foxy"] },
  ],
  cogPlatforms: [
    { id: "cog-2-2-a", cx: 900, cy: 300, orbitR: 42, w: 58, h: 14, speedRad: 1.3, phaseRad: 0, count: 2 },
    { id: "cog-2-2-b", cx: 1560, cy: 250, orbitR: 38, w: 58, h: 14, speedRad: -1.4, phaseRad: 0.7, count: 1 },
  ],
  steamPistons: [
    { id: "sp-2-2-a", x: 160, y: 546, w: 38, h: 14, jetHeight: 110, activeSec: 1.4, restSec: 1.6, phaseSec: 0.2, mode: "lift", boostVy: -360 },
    { id: "sp-2-2-b", x: 2300, y: 526, w: 38, h: 14, jetHeight: 110, activeSec: 1.5, restSec: 1.6, phaseSec: 0.4, mode: "lift", boostVy: -360 },
  ],
  polarityRelays: [
    { id: "rel-2-2-a", x: 690, y: 416, w: 32, h: 32, polarity: "plus", targetId: "conv-2-2-a", kind: "pinwheel", holdSec: 3.0 },
    { id: "rel-2-2-b", x: 2150, y: 304, w: 32, h: 32, polarity: "plus", targetId: "aux-pinwheel-2-2", kind: "pinwheel", holdSec: 3.0 },
  ],
};

export const ACT2_STAGE_2_LEVEL: LevelDef = {
  id: "act2-2",
  title: "2-2 · Pinwheel Causeway",
  themeId: GEARWORKS_THEME_ID,
  worldWidth: 2600,
  worldHeight: 700,
  jetpackUnlocked: true,
  puzzleFlow: [
    {
      id: "2-2-block-a",
      name: "Steam Piston Steps & Split Causeway Duct",
      zoneX: [20, 840],
      foxyExclusiveRole: "Climb 54px timber step over the 26px duct roof and drop to Lower Causeway Gate",
      hamsyExclusiveRole: "Climb 44px steps (or ride Steam Piston), roll 26px duct, and turn Causeway Valve to open both gates",
      exactSolution: "Hamsy rolls 26px duct & turns valve-2-2-gate -> Foxy clears upper gate -> both meet past Lower Causeway Gate",
      softlockGuard: "54px upper step locks Hamsy below while 26px duct locks Foxy out; valve opens both lane gates",
    },
    {
      id: "2-2-block-b",
      name: "280px Bird-Rope Causeway Chasm & Latch Duct",
      zoneX: [840, 1760],
      foxyExclusiveRole: "Swing Bird-Rope across 280px gear chasm (un-dashable!) and hold Heavy P1 Plate to extend Chasm Bridge",
      hamsyExclusiveRole: "Cross Chasm Bridge, roll 26px Latch Duct, and pull Latch Lever to open the Mid Gate",
      exactSolution: "Foxy swings rope-2-2-a across 280px chasm & holds plate-2-2-foxy -> Hamsy crosses & pulls valve-2-2-latch",
      softlockGuard: "Checkpoint 1 precedes chasm; 280px chasm exceeds Foxy Shadow Dash range",
    },
    {
      id: "2-2-block-c",
      name: "Acorn Jetpack Vault & Pinwheel Finale",
      zoneX: [1760, 2580],
      foxyExclusiveRole: "Wait safely on Vault Approach floor and enter Exit Gate when raised",
      hamsyExclusiveRole: "Grab Fuel Nut, Nut-Jetpack 180px to Vault Balcony, roll 26px duct, pulse Pinwheel Relay, and pull Exit Lever",
      exactSolution: "Hamsy grabs nut-2-2 -> Nut-Jetpacks to y=360 Vault Balcony -> rolls duct & pulls valve-2-2-exit -> both exit",
      softlockGuard: "180px Vault Balcony exceeds Fox Toss; regrowing Fuel Nut prevents softlocks",
    },
  ],
  spawnFoxy: { x: 48, y: 508 },
  spawnHamsy: { x: 100, y: 538 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 700, kind: "stone" },
    { x: 2580, y: 0, w: 20, h: 700, kind: "stone" },
    { x: 0, y: 0, w: 2600, h: 20, kind: "stone" },

    // --- BLOCK A (x=20..840): Steam Lift Entry + Split 26px Duct ---
    { x: 20, y: 560, w: 220, h: 140, kind: "stone" },
    { x: 240, y: 516, w: 70, h: 184, kind: "stone" },
    { x: 310, y: 472, w: 790, h: 228, kind: "stone" },
    { x: 384, y: 404, w: 58, h: 12, kind: "timber" },
    { x: 450, y: 364, w: 120, h: 82, kind: "tunnel_roof" },
    { x: 570, y: 364, w: 120, h: 22, kind: "mossy" },
    { x: 640, y: 20, w: 18, h: 272, kind: "stone" },
    { x: 740, y: 20, w: 18, h: 380, kind: "stone" },

    // --- BLOCK B (x=840..1760): Conveyor + 280px Bird-Rope Chasm + Latch Duct ---
    { x: 1380, y: 472, w: 380, h: 228, kind: "stone" },
    { x: 1520, y: 410, w: 80, h: 36, kind: "tunnel_roof" },
    { x: 1700, y: 20, w: 18, h: 380, kind: "stone" },

    // --- BLOCK C (x=1760..2580): Acorn Jetpack Vault + Pinwheel Finale ---
    { x: 1760, y: 540, w: 820, h: 160, kind: "stone" },
    { x: 1980, y: 360, w: 280, h: 22, kind: "mossy" },
    { x: 2040, y: 294, w: 80, h: 40, kind: "tunnel_roof" },
    { x: 2380, y: 20, w: 18, h: 448, kind: "stone" },
  ],
  gearBridges: [
    { id: "bridge-2-2-chasm", x: 1100, y: 472, w: 280, h: 18, controlledBy: ["plate-2-2-foxy", "valve-2-2-latch"], defaultExtended: false },
  ],
  brassGates: [
    { id: "gate-2-2-up", x: 640, y: 292, w: 18, h: 72, controlledBy: ["valve-2-2-gate"] },
    { id: "gate-2-2-low", x: 740, y: 400, w: 18, h: 72, controlledBy: ["valve-2-2-gate"] },
    { id: "gate-2-2-mid", x: 1700, y: 400, w: 18, h: 72, controlledBy: ["valve-2-2-latch"] },
    { id: "gate-2-2-exit", x: 2380, y: 468, w: 18, h: 72, controlledBy: ["valve-2-2-exit"] },
  ],
  valves: [
    { id: "valve-2-2-gate", x: 604, y: 472, kind: "valve", label: "CAUSEWAY GATE" },
    { id: "valve-2-2-latch", x: 1640, y: 472, kind: "lever", label: "LOCK CAUSEWAY" },
    { id: "valve-2-2-exit", x: 2210, y: 360, kind: "lever", label: "EXIT GATE" },
  ],
  plates: [
    { id: "plate-2-2-foxy", x: 1420, y: 464, w: 48, h: 8, weightRule: "foxy" },
  ],
  birdRopes: [
    { id: "rope-2-2-a", x: 1240, y: 272, ropeLength: 185 },
  ],
  hazards: [
    { id: "gears-2-2-chasm", x: 1104, y: 660, w: 272, h: 40, kind: "gears" },
  ],
  sentries: [],
  sunseeds: [
    { id: "2-2-a", x: 230, y: 410 },
    { id: "2-2-b", x: 900, y: 290 },
    { id: "2-2-c", x: 1240, y: 380 },
    { id: "2-2-d", x: 1560, y: 256 },
    { id: "2-2-e", x: 2080, y: 340 },
  ],
  fuelNuts: [
    { id: "nut-2-2", x: 1890, y: 512 },
  ],
  checkpoints: [
    { id: "cp-2-2-b", x: 800, y: 472 },
    { id: "cp-2-2-c", x: 1810, y: 540 },
  ],
  exitGate: { x: 2470, y: 472, w: 56, h: 68 },
  hints: [
    { x: 520, y: 332, text: "FOXY: Climb top · HAMSY: Roll 26px Duct -> Valve!" },
    { x: 1240, y: 224, text: "FOXY: [E] Bird-Rope 280px -> Hold Heavy P1 Plate!" },
    { x: 1890, y: 452, text: "HAMSY: Fuel Nut -> [Enter] Jetpack 180px to Vault!" },
  ],
  banter: [
    { id: "b22-1", speaker: "foxy", text: "Spinning cogs and steam vents—watch your footing on the causeway!", triggerX: 80 },
    { id: "b22-2", speaker: "hamsy", text: "I can bounce off the steam lift, but that 280px chasm needs your Bird-Rope!", triggerX: 980 },
    { id: "b22-3", speaker: "hamsy", text: "One more Jetpack vault to the Pinwheel Vault lever—hold tight!", triggerX: 1820 },
  ],
  pluginProps: { polarity: POLARITY_2_2 },
};

export const ACT2_STAGE_2_MODULE: StageModule = {
  id: "act2-2",
  worldId: "world_2_gearworks",
  title: "2-2 · Pinwheel Causeway",
  shortLabel: "2-2",
  difficulty: "normal",
  source: {
    kind: "handcrafted",
    level: ACT2_STAGE_2_LEVEL,
  },
};
