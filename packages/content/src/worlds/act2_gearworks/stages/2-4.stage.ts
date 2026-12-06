import type { LevelDef, StageModule } from "@hamsy/engine";
import type { PolarityGearworksProps } from "../../../props/polarity_gearworks/types.js";
import { GEARWORKS_THEME_ID } from "../gearworks.theme.js";

const POLARITY_2_4: PolarityGearworksProps = {
  conveyors: [
    { id: "conv-2-4-a", x: 240, y: 620, w: 180, h: 16, speed: 60, dir: -1, reversedBy: ["plate-2-4-conv", "rel-2-4-a"] },
    { id: "conv-2-4-b", x: 1260, y: 620, w: 140, h: 16, speed: 55, dir: -1, reversedBy: ["valve-2-4-up1"] },
    { id: "conv-2-4-c", x: 3120, y: 620, w: 120, h: 16, speed: 55, dir: 1, reversedBy: ["plate-2-4-conv2"] },
  ],
  cogPlatforms: [
    { id: "cog-2-4-a", cx: 330, cy: 420, orbitR: 42, w: 56, h: 14, speedRad: 1.3, phaseRad: 0, count: 1 },
    { id: "cog-2-4-b", cx: 2600, cy: 360, orbitR: 44, w: 58, h: 14, speedRad: -1.35, phaseRad: 0.6, count: 2 },
  ],
  steamPistons: [
    { id: "sp-2-4-a", x: 2260, y: 606, w: 38, h: 14, jetHeight: 75, activeSec: 1.4, restSec: 1.6, phaseSec: 0.2, mode: "lift", boostVy: -330 },
  ],
  magnetBlocks: [
    { id: "mb-2-4-a", x: 280, y: 494, w: 46, h: 46, minX: 220, maxX: 400, minY: 494, maxY: 494, axis: "x", speed: 160, activatesId: "aux-viaduct-a" },
  ],
  magnetRails: [
    { id: "mr-2-4-a", x: 1700, y: 470, w: 180, h: 14 },
  ],
  polarityRelays: [
    { id: "rel-2-4-a", x: 314, y: 554, w: 32, h: 32, polarity: "plus", targetId: "conv-2-4-a", kind: "pinwheel", holdSec: 3.0 },
    { id: "rel-2-4-b", x: 3340, y: 392, w: 32, h: 32, polarity: "plus", targetId: "aux-viaduct-b", kind: "pinwheel", holdSec: 3.0 },
  ],
};

export const ACT2_STAGE_4_LEVEL: LevelDef = {
  id: "act2-4",
  title: "2-4 · Great Conveyor Viaduct",
  themeId: GEARWORKS_THEME_ID,
  worldWidth: 3600,
  worldHeight: 800,
  jetpackUnlocked: true,
  puzzleFlow: [
    {
      id: "2-4-block-a",
      name: "Viaduct Intake Conveyor & 26px Conduit Chamber",
      zoneX: [20, 900],
      foxyExclusiveRole: "Cross intake conveyor and wait cleanly outside the 26px Conduit Chamber",
      hamsyExclusiveRole: "Pulse pinwheel relay, roll 26px conduit, and turn Intake Valve to open Intake Gate",
      exactSolution: "Cross conv-2-4-a -> Hamsy rolls 26px conduit & turns valve-2-4-intake -> both enter Split Viaduct",
      softlockGuard: "26px conduit seals Foxy out; Intake Gate opens full height so both pass cleanly",
    },
    {
      id: "2-4-block-b",
      name: "1,000px Split-Lane Conveyor Viaduct (240px Separation)",
      zoneX: [900, 2180],
      foxyExclusiveRole: "Decoy Crow Sentry, hold P1 Plates #1/#2 on Lower Viaduct (y=620), and Shadow Dash 144px chasm",
      hamsyExclusiveRole: "Nut-Jetpack to Upper Catwalk (y=380), pass Foxy-held gates, roll 26px vents, and open Lower Gates #1/#2",
      exactSolution: "Hamsy boosts to y=380 -> Foxy holds plate-2-4-f1 -> Hamsy pulls valve-2-4-up1 -> Foxy dashes chasm & holds plate-2-4-f2 -> Hamsy turns valve-2-4-up2 & drops",
      softlockGuard: "240px split-lane keeps both heroes HUD-safe; regrowing Fuel Nut & mutual valves prevent softlocks",
    },
    {
      id: "2-4-block-c",
      name: "280px Bird-Rope Viaduct Chasm & Latch Conduit",
      zoneX: [2180, 3040],
      foxyExclusiveRole: "Swing Bird-Rope across 280px chasm (un-dashable!) and hold Heavy P1 Plate to extend Chasm Bridge",
      hamsyExclusiveRole: "Cross Chasm Bridge, roll 26px Latch Conduit, and pull Latch Lever to lock bridge & open Mid Gate",
      exactSolution: "Foxy swings rope-2-4-a & holds plate-2-4-foxy -> Hamsy crosses & pulls valve-2-4-latch -> both enter Block D",
      softlockGuard: "Checkpoint precedes chasm; 280px chasm exceeds Foxy Shadow Dash range",
    },
    {
      id: "2-4-block-d",
      name: "Acorn Jetpack Viaduct Crown & Exit",
      zoneX: [3040, 3580],
      foxyExclusiveRole: "Cross exit conveyor and wait at Exit Gate",
      hamsyExclusiveRole: "Collect Fuel Nut, Nut-Jetpack 180px to Viaduct Balcony, roll 26px duct, pulse relay, and pull Exit Lever",
      exactSolution: "Hamsy grabs nut-2-4-exit -> Nut-Jetpacks to y=440 balcony -> pulls valve-2-4-exit -> both exit",
      softlockGuard: "180px balcony exceeds Fox Toss; regrowing Fuel Nut guarantees retry",
    },
  ],
  spawnFoxy: { x: 48, y: 568 },
  spawnHamsy: { x: 100, y: 598 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 800, kind: "stone" },
    { x: 3580, y: 0, w: 20, h: 800, kind: "stone" },
    { x: 0, y: 0, w: 3600, h: 20, kind: "stone" },

    // --- BLOCK A (x=20..900): Intake Conveyor + 26px Conduit ---
    { x: 20, y: 620, w: 500, h: 180, kind: "stone" },
    { x: 520, y: 646, w: 60, h: 154, kind: "stone" },
    { x: 580, y: 620, w: 1140, h: 180, kind: "stone" },
    { x: 640, y: 554, w: 84, h: 40, kind: "tunnel_roof" },
    { x: 860, y: 20, w: 18, h: 528, kind: "stone" },

    // --- BLOCK B (x=900..2180): Split-Lane (Lower y=620, Upper y=380 -> 240px diff) ---
    { x: 1030, y: 440, w: 96, h: 18, kind: "mossy" },
    { x: 1134, y: 406, w: 64, h: 16, kind: "timber" },
    { x: 1200, y: 380, w: 940, h: 24, kind: "mossy" },
    { x: 1240, y: 314, w: 80, h: 40, kind: "tunnel_roof" },
    { x: 1240, y: 20, w: 80, h: 294, kind: "stone" },
    { x: 1480, y: 20, w: 18, h: 288, kind: "stone" },
    { x: 1560, y: 314, w: 72, h: 40, kind: "tunnel_roof" },
    { x: 1940, y: 20, w: 18, h: 288, kind: "stone" },

    { x: 1600, y: 404, w: 18, h: 144, kind: "stone" },
    { x: 1864, y: 620, w: 596, h: 180, kind: "stone" },
    { x: 2100, y: 404, w: 18, h: 144, kind: "stone" },

    // --- BLOCK C (x=2180..3040): 280px Bird-Rope Chasm + Latch Conduit ---
    { x: 2740, y: 620, w: 840, h: 180, kind: "stone" },
    { x: 2860, y: 554, w: 72, h: 40, kind: "tunnel_roof" },
    { x: 3020, y: 20, w: 18, h: 528, kind: "stone" },

    // --- BLOCK D (x=3040..3580): Acorn Jetpack Viaduct Balcony + Exit ---
    { x: 3200, y: 440, w: 230, h: 20, kind: "mossy" },
    { x: 3240, y: 374, w: 72, h: 40, kind: "tunnel_roof" },
    { x: 3440, y: 20, w: 18, h: 528, kind: "stone" },
  ],
  gearBridges: [
    { id: "bridge-2-4-chasm", x: 2460, y: 620, w: 280, h: 18, controlledBy: ["plate-2-4-foxy", "valve-2-4-latch"], defaultExtended: false },
  ],
  brassGates: [
    { id: "gate-2-4-intake", x: 860, y: 548, w: 18, h: 72, controlledBy: ["valve-2-4-intake"] },
    { id: "gate-2-4-up1", x: 1480, y: 308, w: 18, h: 72, controlledBy: ["plate-2-4-f1"] },
    { id: "gate-2-4-low1", x: 1600, y: 548, w: 18, h: 72, controlledBy: ["valve-2-4-up1"] },
    { id: "gate-2-4-up2", x: 1940, y: 308, w: 18, h: 72, controlledBy: ["plate-2-4-f2"] },
    { id: "gate-2-4-low2", x: 2100, y: 548, w: 18, h: 72, controlledBy: ["valve-2-4-up2"] },
    { id: "gate-2-4-mid", x: 3020, y: 548, w: 18, h: 72, controlledBy: ["valve-2-4-latch"] },
    { id: "gate-2-4-exit", x: 3440, y: 548, w: 18, h: 72, controlledBy: ["valve-2-4-exit"] },
  ],
  valves: [
    { id: "valve-2-4-intake", x: 780, y: 620, kind: "valve", label: "VIADUCT INTAKE" },
    { id: "valve-2-4-up1", x: 1660, y: 380, kind: "lever", label: "LOWER GATE 1" },
    { id: "valve-2-4-up2", x: 2040, y: 380, kind: "valve", label: "LOWER GATE 2" },
    { id: "valve-2-4-latch", x: 2960, y: 620, kind: "lever", label: "LOCK VIADUCT" },
    { id: "valve-2-4-exit", x: 3390, y: 440, kind: "lever", label: "EXIT GATE" },
  ],
  plates: [
    { id: "plate-2-4-conv", x: 454, y: 612, w: 40, h: 8, weightRule: "any" },
    { id: "plate-2-4-f1", x: 1430, y: 612, w: 48, h: 8, weightRule: "foxy" },
    { id: "plate-2-4-f2", x: 1890, y: 612, w: 48, h: 8, weightRule: "foxy" },
    { id: "plate-2-4-foxy", x: 2780, y: 612, w: 48, h: 8, weightRule: "foxy" },
    { id: "plate-2-4-conv2", x: 3270, y: 612, w: 40, h: 8, weightRule: "any" },
  ],
  birdRopes: [
    { id: "rope-2-4-a", x: 2600, y: 420, ropeLength: 185 },
  ],
  hazards: [
    { id: "gears-2-4-dash", x: 1724, y: 760, w: 136, h: 40, kind: "gears" },
    { id: "gears-2-4-chasm", x: 2464, y: 760, w: 272, h: 40, kind: "gears" },
  ],
  sentries: [
    { id: "crow-2-4-1", x: 1310, y: 470, minX: 1240, maxX: 1400, speed: 60, visionRange: 190, visionHeight: 140 },
  ],
  sunseeds: [
    { id: "2-4-a", x: 550, y: 614 },
    { id: "2-4-b", x: 1600, y: 356 },
    { id: "2-4-c", x: 1790, y: 520 },
    { id: "2-4-d", x: 2600, y: 510 },
    { id: "2-4-e", x: 3276, y: 418 },
  ],
  fuelNuts: [
    { id: "nut-2-4-split", x: 1000, y: 592 },
    { id: "nut-2-4-exit", x: 3100, y: 592 },
  ],
  checkpoints: [
    { id: "cp-2-4-b", x: 920, y: 620 },
    { id: "cp-2-4-c", x: 2210, y: 620 },
    { id: "cp-2-4-d", x: 3060, y: 620 },
  ],
  exitGate: { x: 3500, y: 552, w: 56, h: 68 },
  hints: [
    { x: 320, y: 520, text: "HAMSY: [Q/C] Repulsor + Pinwheel · Roll 26px Conduit!" },
    { x: 1020, y: 540, text: "HAMSY: Jetpack to Upper Catwalk · FOXY: Hold Lower P1 Plates!" },
    { x: 2600, y: 370, text: "FOXY: [E] Bird-Rope 280px -> Hold Heavy P1 Plate!" },
  ],
  banter: [
    { id: "b24-1", speaker: "hamsy", text: "Great Conveyor Viaduct! Let's split lanes once we clear the intake gate.", triggerX: 70 },
    { id: "b24-2", speaker: "foxy", text: "Stay right above me on the upper catwalk—I'll hold the plates below!", triggerX: 950 },
    { id: "b24-3", speaker: "hamsy", text: "Back together! One last Jetpack climb to unlock the Viaduct Exit.", triggerX: 3050 },
  ],
  pluginProps: { polarity: POLARITY_2_4 },
};

export const ACT2_STAGE_4_MODULE: StageModule = {
  id: "act2-4",
  worldId: "world_2_gearworks",
  title: "2-4 · Great Conveyor Viaduct",
  shortLabel: "2-4",
  difficulty: "normal",
  source: {
    kind: "handcrafted",
    level: ACT2_STAGE_4_LEVEL,
  },
};
