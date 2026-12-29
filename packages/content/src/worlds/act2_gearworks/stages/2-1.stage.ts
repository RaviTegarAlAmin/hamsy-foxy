import type { LevelDef, StageModule } from "@hamsy/engine";
import type { PolarityGearworksProps } from "../../../props/polarity_gearworks/types.js";
import { GEARWORKS_THEME_ID } from "../gearworks.theme.js";

const POLARITY_2_1: PolarityGearworksProps = {
  conveyors: [
    { id: "conv-2-1-a", x: 220, y: 520, w: 180, h: 16, speed: 70, dir: 1 },
  ],
  steamPistons: [
    {
      id: "sp-2-1-a",
      x: 1736,
      y: 506,
      w: 44,
      h: 14,
      jetHeight: 175,
      activeSec: 1.5,
      restSec: 1.0,
      phaseSec: 0,
      mode: "lift",
      boostVy: -395,
    },
  ],
  magnetBlocks: [
    {
      id: "mb-2-1-a",
      x: 1500,
      y: 410,
      w: 44,
      h: 44,
      minX: 1380,
      maxX: 1500,
      minY: 410,
      maxY: 410,
      axis: "x",
      speed: 185,
      activatesId: "mb-2-1-lock",
    },
  ],
  magnetRails: [
    { id: "mr-2-1-a", x: 1020, y: 392, w: 300, h: 14 },
  ],
  polarityRelays: [
    {
      id: "rel-2-1-plus",
      x: 744,
      y: 468,
      w: 32,
      h: 32,
      polarity: "plus",
      targetId: "rel-2-1-plus",
      latch: true,
      kind: "pinwheel",
    },
    {
      id: "rel-2-1-minus",
      x: 684,
      y: 294,
      w: 32,
      h: 32,
      polarity: "minus",
      targetId: "rel-2-1-minus",
      latch: true,
      kind: "conduit_relay",
    },
  ],
};

export const ACT2_STAGE_1_LEVEL: LevelDef = {
  id: "act2-1",
  title: "2-1 · Polarity Foundry",
  themeId: GEARWORKS_THEME_ID,
  worldWidth: 2360,
  worldHeight: 680,
  jetpackUnlocked: true,
  tools: {
    foxy: ["dash", "toss", "wire", "magnet"],
    hamsy: ["roll", "wrench", "repulsor", "jetpack"],
  },
  puzzleFlow: [
    {
      id: "2-1-block-a",
      name: "Conveyor Pit & Twin-Polarity Gatehouse",
      zoneX: [20, 840],
      foxyExclusiveRole: "Cross pit conveyor, climb to upper copper catwalk, and energize the (-) Magnet Relay",
      hamsyExclusiveRole: "Roll through 26px brass conduit and pulse the (+) Repulsor Pinwheel to satisfy the dual-lock hub gate",
      exactSolution: "Cross conv-2-1-a -> Foxy triggers rel-2-1-minus upstairs while Hamsy triggers rel-2-1-plus below -> dual-lock gate-2-1-hub opens",
      softlockGuard: "Both polarity relays latch permanently once triggered; 66px tunnel roof lets Foxy hop over cleanly to rejoin",
    },
    {
      id: "2-1-block-b",
      name: "230px Magnet-Rail Glide & Counterweight Push-Pull",
      zoneX: [840, 1620],
      foxyExclusiveRole: "Hold Magnet-Collar (-) to glide under the 270px Magnet-Rail, weight P1 Plate, then pull Counterweight Block into dock",
      hamsyExclusiveRole: "Cross extended bridge and assist with (+) Repulsor Push-Pull to dock the Counterweight Block",
      exactSolution: "Foxy magnet-glides under mr-2-1-a & holds plate-2-1-foxy -> Hamsy crosses -> pull/push mb-2-1-a to dock -> gate-2-1-mid opens",
      softlockGuard: "230px gear chasm exceeds Shadow Dash; docking mb-2-1-a permanently latches both bridge and mid gate",
    },
    {
      id: "2-1-block-c",
      name: "Steam Piston Lift & Acorn Jetpack Crown",
      zoneX: [1620, 2340],
      foxyExclusiveRole: "Wait safely at Exit Gate approach while Hamsy ascends the Foundry Crown",
      hamsyExclusiveRole: "Ride Steam Piston 130px up to Fuel Nut deck, Nut-Jetpack 150px to Crown Balcony, roll 26px duct, and flip Exit Lever",
      exactSolution: "Hamsy rides sp-2-1-a to y=390 -> grabs nut-2-1 -> Nut-Jetpacks to y=240 balcony -> pulls valve-2-1-exit -> both exit",
      softlockGuard: "130px deck exceeds normal jump (requires Steam Piston); regrowing Fuel Nut guarantees retries",
    },
  ],
  spawnFoxy: { x: 48, y: 468 },
  spawnHamsy: { x: 100, y: 498 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 680, kind: "stone" },
    { x: 2340, y: 0, w: 20, h: 680, kind: "stone" },
    { x: 0, y: 0, w: 2360, h: 20, kind: "stone" },

    // --- ZONE A: Entry + 180px Conveyor Pit + Twin-Polarity Gatehouse ---
    { x: 20, y: 520, w: 200, h: 160, kind: "stone" },
    { x: 400, y: 520, w: 640, h: 160, kind: "stone" },
    { x: 474, y: 452, w: 54, h: 10, kind: "timber" },
    { x: 538, y: 396, w: 54, h: 10, kind: "timber" },
    { x: 602, y: 350, w: 146, h: 18, kind: "mossy" },
    { x: 638, y: 454, w: 72, h: 40, kind: "tunnel_roof" },
    { x: 800, y: 20, w: 18, h: 428, kind: "stone" },

    // --- ZONE B: 260px Magnet-Rail Chasm + Counterweight Dock ---
    { x: 1300, y: 520, w: 1040, h: 160, kind: "stone" },
    { x: 1600, y: 20, w: 18, h: 428, kind: "stone" },

    // --- ZONE C: Steam Piston Lift -> Fuel Nut Deck -> Exit Crown ---
    { x: 1810, y: 344, w: 170, h: 20, kind: "mossy" },
    { x: 1950, y: 224, w: 194, h: 20, kind: "mossy" },
    { x: 2004, y: 158, w: 68, h: 40, kind: "tunnel_roof" },
    { x: 2190, y: 20, w: 18, h: 428, kind: "stone" },
  ],
  gearBridges: [
    {
      id: "bridge-2-1-chasm",
      x: 1040,
      y: 520,
      w: 260,
      h: 18,
      controlledBy: ["plate-2-1-foxy", "mb-2-1-lock"],
      defaultExtended: false,
    },
  ],
  brassGates: [
    {
      id: "gate-2-1-hub",
      x: 800,
      y: 448,
      w: 18,
      h: 72,
      controlledBy: ["rel-2-1-plus", "rel-2-1-minus"],
      requireAll: true,
    },
    {
      id: "gate-2-1-mid",
      x: 1600,
      y: 448,
      w: 18,
      h: 72,
      controlledBy: ["mb-2-1-lock"],
    },
    {
      id: "gate-2-1-exit",
      x: 2190,
      y: 448,
      w: 18,
      h: 72,
      controlledBy: ["valve-2-1-exit"],
    },
  ],
  valves: [
    { id: "valve-2-1-exit", x: 2110, y: 224, kind: "lever", label: "EXIT GATE" },
  ],
  plates: [
    { id: "plate-2-1-foxy", x: 1336, y: 512, w: 48, h: 8, weightRule: "foxy" },
  ],
  birdRopes: [],
  hazards: [
    { id: "gears-2-1-pit1", x: 224, y: 640, w: 172, h: 40, kind: "gears" },
    { id: "gears-2-1-chasm", x: 1044, y: 640, w: 252, h: 40, kind: "gears" },
  ],
  sentries: [],
  sunseeds: [
    { id: "2-1-a", x: 340, y: 480 },
    { id: "2-1-b", x: 660, y: 326 },
    { id: "2-1-c", x: 1155, y: 452 },
    { id: "2-1-d", x: 1890, y: 288 },
    { id: "2-1-e", x: 2034, y: 204 },
  ],
  fuelNuts: [
    { id: "nut-2-1", x: 1890, y: 316 },
  ],
  checkpoints: [
    { id: "cp-2-1-b", x: 870, y: 520 },
    { id: "cp-2-1-c", x: 1660, y: 520 },
  ],
  exitGate: { x: 2254, y: 452, w: 56, h: 68 },
  hints: [
    { x: 690, y: 266, text: "FOXY (-): Hold [Q/C] Magnet-Collar · HAMSY (+): Pulse [Q/C] Repulsor" },
    { x: 1155, y: 362, text: "FOXY (-): Jump & Hold [Q/C] under Brass Rail to Glide!" },
    { x: 1450, y: 378, text: "PUSH-PULL: Foxy (-) Pulls & Hamsy (+) Pushes Counterweight into Dock" },
  ],
  banter: [
    { id: "b21-1", speaker: "hamsy", text: "Grand Gearworks! My (+) Repulsor Nozzle and your (-) Magnet-Collar power these copper conduits!", triggerX: 70 },
    { id: "b21-2", speaker: "foxy", text: "Follow the conduit lines—both polarity relays feed that brass hub gate.", triggerX: 460 },
    { id: "b21-3", speaker: "hamsy", text: "Steam lift straight up to a Fuel Acorn—I'll crack the exit gate from the crown!", triggerX: 1660 },
  ],
  pluginProps: { polarity: POLARITY_2_1 },
};

export const ACT2_STAGE_1_MODULE: StageModule = {
  id: "act2-1",
  worldId: "world_2_gearworks",
  title: "2-1 · Polarity Foundry",
  shortLabel: "2-1",
  difficulty: "normal",
  source: {
    kind: "handcrafted",
    level: ACT2_STAGE_1_LEVEL,
  },
};
