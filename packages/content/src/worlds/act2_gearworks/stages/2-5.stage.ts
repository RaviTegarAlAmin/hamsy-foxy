import type { LevelDef, StageModule } from "@hamsy/engine";
import type { KineticsPluginProps } from "../../../props/dynamic_kinetics.plugin.js";
import type { PolarityGearworksProps } from "../../../props/polarity_gearworks/types.js";
import { GEARWORKS_THEME_ID } from "../gearworks.theme.js";

const KINETICS_2_5: KineticsPluginProps = {
  rollingLogs: [
    {
      id: "log-2-5-a",
      spawnX: 560,
      despawnX: 190,
      deckY: 1060,
      vx: -155,
      diameter: 34,
      intervalSec: 3.1,
      phaseSec: 0.5,
      shelters: [
        { x: 290, w: 60, floorY: 1086 },
        { x: 430, w: 60, floorY: 1086 },
      ],
    },
  ],
  fallingBlocks: [
    { id: "fall-2-5-1", x: 670, y: 1018, w: 68, h: 14, shakeSec: 0.95, fallSec: 0.45, respawnSec: 1.8 },
    { id: "fall-2-5-2", x: 1188, y: 848, w: 68, h: 14, shakeSec: 0.95, fallSec: 0.45, respawnSec: 1.8 },
  ],
  trapPlatforms: [
    { id: "flip-2-5-1", kind: "timed_flip", x: 924, y: 934, w: 72, h: 14, solidSec: 2.8, openSec: 1.0, phaseSec: 0.4 },
    { id: "flip-2-5-2", kind: "timed_flip", x: 1436, y: 760, w: 72, h: 14, solidSec: 2.8, openSec: 1.0, phaseSec: 1.4 },
  ],
};

const POLARITY_2_5: PolarityGearworksProps = {
  conveyors: [
    { id: "conv-2-5-a", x: 1640, y: 716, w: 140, h: 16, speed: 60, dir: -1, reversedBy: ["plate-2-5-conv", "rel-2-5-a"] },
  ],
  cogPlatforms: [
    { id: "cog-2-5-a", cx: 1080, cy: 740, orbitR: 42, w: 56, h: 14, speedRad: 1.35, phaseRad: 0.2, count: 1 },
    { id: "cog-2-5-b", cx: 2020, cy: 440, orbitR: 44, w: 58, h: 14, speedRad: -1.3, phaseRad: 0.8, count: 2 },
  ],
  steamPistons: [
    { id: "sp-2-5-a", x: 2480, y: 702, w: 38, h: 14, jetHeight: 75, activeSec: 1.4, restSec: 1.6, phaseSec: 0.3, mode: "lift", boostVy: -330 },
  ],
  magnetBlocks: [
    { id: "mb-2-5-a", x: 1700, y: 588, w: 46, h: 46, minX: 1640, maxX: 1800, minY: 588, maxY: 588, axis: "x", speed: 160, activatesId: "aux-clock-a" },
  ],
  magnetRails: [
    { id: "mr-2-5-a", x: 1640, y: 510, w: 180, h: 14 },
  ],
  polarityRelays: [
    { id: "rel-2-5-a", x: 1710, y: 650, w: 32, h: 32, polarity: "plus", targetId: "conv-2-5-a", kind: "pinwheel", holdSec: 3.0 },
    { id: "rel-2-5-b", x: 2690, y: 488, w: 32, h: 32, polarity: "plus", targetId: "aux-clock-b", kind: "pinwheel", holdSec: 3.0 },
  ],
};

export const ACT2_STAGE_5_LEVEL: LevelDef = {
  id: "act2-5",
  title: "2-5 · Pendulum Clock-Shaft",
  themeId: GEARWORKS_THEME_ID,
  worldWidth: 2900,
  worldHeight: 1200,
  jetpackUnlocked: true,
  puzzleFlow: [
    {
      id: "2-5-block-a",
      name: "Clock-Foundry Rolling Logs & Trenches",
      zoneX: [20, 640],
      foxyExclusiveRole: "Leap or Shadow Dash over rolling brass logs to reach the Clock-Shaft Base",
      hamsyExclusiveRole: "Duck into 26px floor trenches beneath rolling logs and advance to the Clock-Shaft Base",
      exactSolution: "Hamsy shelters in 26px trenches while Foxy leaps logs -> both meet at x=600 before vertical climb",
      softlockGuard: "Rolling logs despawn at x=190 clear of spawn slab",
    },
    {
      id: "2-5-block-b",
      name: "Stable-Plate Kinetic Clock-Shaft Ascent",
      zoneX: [640, 1560],
      foxyExclusiveRole: "Climb alternating kinetic rungs separated by permanent static stone rest plates",
      hamsyExclusiveRole: "Climb the same Stable-Plate Clock-Shaft steps alongside Foxy to Checkpoint 2",
      exactSolution: "Climb fall-2-5-1 -> Static Ledge 1 -> flip-2-5-1 -> Static Ledge 2 -> fall-2-5-2 -> Static Ledge 3 -> flip-2-5-2 -> Upper Deck",
      softlockGuard: "Permanent static rest ledges between every unstable rung guarantee maxUnstableVerticalChain <= 1",
    },
    {
      id: "2-5-block-c",
      name: "Clock-Shaft Conveyor & 280px Pendulum Chasm",
      zoneX: [1560, 2460],
      foxyExclusiveRole: "Swing Bird-Rope across 280px Clock-Chasm and hold Heavy P1 Plate to extend Chasm Bridge",
      hamsyExclusiveRole: "Pulse Pinwheel Relay, cross Chasm Bridge, roll 26px Clock Conduit, and pull Latch Lever",
      exactSolution: "Cross conv-2-5-a -> Foxy swings rope-2-5-a & holds plate-2-5-foxy -> Hamsy crosses & pulls valve-2-5-latch",
      softlockGuard: "Checkpoint 2 precedes chasm; 280px chasm exceeds Foxy Shadow Dash range",
    },
    {
      id: "2-5-block-d",
      name: "Acorn Jetpack Clock-Crown & Exit",
      zoneX: [2460, 2880],
      foxyExclusiveRole: "Wait safely at Exit Gate floor while Hamsy scales the Clock-Crown Balcony",
      hamsyExclusiveRole: "Grab Fuel Nut, Nut-Jetpack 180px to Clock-Crown Balcony, roll 26px duct, and pull Exit Lever",
      exactSolution: "Hamsy grabs nut-2-5-exit -> Nut-Jetpacks to y=536 balcony -> rolls duct & pulls valve-2-5-exit -> both exit",
      softlockGuard: "180px balcony exceeds Fox Toss; regrowing Fuel Nut prevents softlocks",
    },
  ],
  spawnFoxy: { x: 48, y: 1008 },
  spawnHamsy: { x: 100, y: 1038 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 1200, kind: "stone" },
    { x: 2880, y: 0, w: 20, h: 1200, kind: "stone" },
    { x: 0, y: 0, w: 2900, h: 20, kind: "stone" },

    // --- BLOCK A (x=20..640): Rolling Logs + 26px Trenches ---
    { x: 20, y: 1060, w: 270, h: 140, kind: "stone" },
    { x: 290, y: 1086, w: 60, h: 114, kind: "stone" },
    { x: 350, y: 1060, w: 80, h: 140, kind: "stone" },
    { x: 430, y: 1086, w: 60, h: 114, kind: "stone" },
    { x: 490, y: 1060, w: 150, h: 140, kind: "stone" },

    // --- BLOCK B (x=640..1560): Stable-Plate Kinetic Clock-Shaft Ascent ---
    { x: 768, y: 976, w: 126, h: 20, kind: "stone" },
    { x: 1026, y: 892, w: 132, h: 20, kind: "stone" },
    { x: 1286, y: 804, w: 120, h: 20, kind: "stone" },

    // --- BLOCK C (x=1540..2460): Upper Clock-Deck + Conveyor + 280px Pendulum Chasm ---
    { x: 1538, y: 716, w: 342, h: 484, kind: "stone" },
    { x: 2160, y: 716, w: 720, h: 484, kind: "stone" },
    { x: 2290, y: 650, w: 72, h: 40, kind: "tunnel_roof" },
    { x: 2440, y: 20, w: 18, h: 624, kind: "stone" },

    // --- BLOCK D (x=2460..2880): Jetpack Clock-Crown Balcony + Exit ---
    { x: 2560, y: 536, w: 210, h: 20, kind: "mossy" },
    { x: 2600, y: 470, w: 68, h: 40, kind: "tunnel_roof" },
    { x: 2770, y: 20, w: 18, h: 624, kind: "stone" },
  ],
  gearBridges: [
    { id: "bridge-2-5-chasm", x: 1880, y: 716, w: 280, h: 18, controlledBy: ["plate-2-5-foxy", "valve-2-5-latch"], defaultExtended: false },
  ],
  brassGates: [
    { id: "gate-2-5-mid", x: 2440, y: 644, w: 18, h: 72, controlledBy: ["valve-2-5-latch"] },
    { id: "gate-2-5-exit", x: 2770, y: 644, w: 18, h: 72, controlledBy: ["valve-2-5-exit"] },
  ],
  valves: [
    { id: "valve-2-5-latch", x: 2390, y: 716, kind: "lever", label: "LOCK CLOCK SPAN" },
    { id: "valve-2-5-exit", x: 2736, y: 536, kind: "lever", label: "EXIT GATE" },
  ],
  plates: [
    { id: "plate-2-5-conv", x: 1800, y: 708, w: 40, h: 8, weightRule: "any" },
    { id: "plate-2-5-foxy", x: 2200, y: 708, w: 48, h: 8, weightRule: "foxy" },
  ],
  birdRopes: [
    { id: "rope-2-5-a", x: 2020, y: 516, ropeLength: 185 },
  ],
  hazards: [
    { id: "gears-2-5-chasm", x: 1884, y: 1160, w: 272, h: 40, kind: "gears" },
  ],
  sentries: [],
  sunseeds: [
    { id: "2-5-a", x: 320, y: 1054 },
    { id: "2-5-b", x: 1090, y: 850 },
    { id: "2-5-c", x: 2020, y: 606 },
    { id: "2-5-d", x: 2634, y: 514 },
  ],
  fuelNuts: [
    { id: "nut-2-5-exit", x: 2536, y: 688 },
  ],
  checkpoints: [
    { id: "cp-2-5-b", x: 1080, y: 892 },
    { id: "cp-2-5-c", x: 1580, y: 716 },
    { id: "cp-2-5-d", x: 2496, y: 716 },
  ],
  exitGate: { x: 2810, y: 648, w: 56, h: 68 },
  hints: [
    { x: 360, y: 980, text: "HAMSY: Duck 26px Trenches · FOXY: Leap Rolling Logs!" },
    { x: 1080, y: 830, text: "Stable Stone Rest Plates sit between every kinetic rung!" },
    { x: 2020, y: 468, text: "FOXY: [E] Bird-Rope 280px -> Hold Heavy P1 Plate!" },
  ],
  banter: [
    { id: "b25-1", speaker: "foxy", text: "Pendulum Clock-Shaft! Watch the brass rollers and climb steady.", triggerX: 70 },
    { id: "b25-2", speaker: "hamsy", text: "Solid rest ledges after every crumbling rung—much safer climb!", triggerX: 1040 },
    { id: "b25-3", speaker: "hamsy", text: "One final Nut-Jetpack boost to the Clock-Crown lever!", triggerX: 2490 },
  ],
  pluginProps: {
    kinetics: KINETICS_2_5,
    polarity: POLARITY_2_5,
  },
};

export const ACT2_STAGE_5_MODULE: StageModule = {
  id: "act2-5",
  worldId: "world_2_gearworks",
  title: "2-5 · Pendulum Clock-Shaft",
  shortLabel: "2-5",
  difficulty: "normal",
  source: {
    kind: "handcrafted",
    level: ACT2_STAGE_5_LEVEL,
  },
};
