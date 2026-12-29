import type { LevelDef, StageModule } from "@hamsy/engine";
import type { PolarityGearworksProps } from "../../../props/polarity_gearworks/types.js";
import { GEARWORKS_THEME_ID } from "../gearworks.theme.js";

const POLARITY_2_2: PolarityGearworksProps = {
  conveyors: [
    {
      id: "conv-2-2-a",
      x: 1360,
      y: 560,
      w: 260,
      h: 16,
      speed: 235,
      dir: -1,
      reversedBy: ["rel-2-2-conv"],
    },
  ],
  steamPistons: [
    {
      id: "sp-2-2-hub",
      x: 452,
      y: 546,
      w: 44,
      h: 14,
      jetHeight: 150,
      activeSec: 1.5,
      restSec: 1.0,
      phaseSec: 0,
      mode: "lift",
      boostVy: -365,
    },
  ],
  magnetBlocks: [
    {
      id: "mb-2-2-west",
      x: 180,
      y: 274,
      w: 44,
      h: 44,
      minX: 180,
      maxX: 330,
      minY: 274,
      maxY: 274,
      axis: "x",
      speed: 185,
      activatesId: "mb-2-2-west",
    },
  ],
  magnetRails: [
    { id: "mr-2-2-a", x: 1340, y: 432, w: 300, h: 14 },
  ],
  polarityRelays: [
    {
      id: "rel-2-2-east",
      x: 1012,
      y: 326,
      w: 32,
      h: 32,
      polarity: "plus",
      targetId: "rel-2-2-east",
      latch: true,
      kind: "pinwheel",
    },
    {
      id: "rel-2-2-conv",
      x: 1710,
      y: 496,
      w: 32,
      h: 32,
      polarity: "minus",
      targetId: "rel-2-2-conv",
      latch: true,
      kind: "conduit_relay",
    },
  ],
};

export const ACT2_STAGE_2_LEVEL: LevelDef = {
  id: "act2-2",
  title: "2-2 · Twin-Wing Relay Hub",
  themeId: GEARWORKS_THEME_ID,
  worldWidth: 2520,
  worldHeight: 740,
  jetpackUnlocked: true,
  tools: {
    foxy: ["dash", "toss", "wire", "magnet"],
    hamsy: ["roll", "wrench", "repulsor", "jetpack"],
  },
  puzzleFlow: [
    {
      id: "2-2-hub-d-e",
      name: "Central Hub A -> Backtracking West Loft D -> East Spire E",
      zoneX: [20, 1140],
      foxyExclusiveRole: "Ride Hub Steam Lift, backtrack left to West Loft to pull (-) Counterweight Lock #1, then return through Hub Gate A",
      hamsyExclusiveRole: "Roll 26px West Loft duct to extend East Spire Bridge, cross East Spire, and pulse (+) Pinwheel Lock #2",
      exactSolution: "Ride sp-2-2-hub -> backtrack left to West Loft D -> Hamsy turns valve-2-2-west & Push-Pulls mb-2-2-west -> Hamsy crosses bridge-2-2-spire & pulses rel-2-2-east -> return to Hub A -> gate-2-2-hub opens",
      softlockGuard: "Both Hub locks latch permanently; open chute beside Lift Gallery prevents vertical traps",
    },
    {
      id: "2-2-wing-b",
      name: "Opposing Conveyor & Magnet-Rail Reversal Relay",
      zoneX: [1140, 1820],
      foxyExclusiveRole: "Magnet-glide under 250px overhead rail over the opposing conveyor pit and energize (-) Reversal Relay",
      hamsyExclusiveRole: "Wait clear of the high-speed opposing belt until Foxy reverses it, then ride safely across",
      exactSolution: "Foxy magnet-glides under mr-2-2-a -> activates rel-2-2-conv -> conv-2-2-a reverses to +235px/s boost -> Hamsy crosses to Checkpoint 2",
      softlockGuard: "235px/s opposing belt blocks solo walk; rel-2-2-conv latches permanently",
    },
    {
      id: "2-2-wing-f-g",
      name: "East Gatehouse Jetpack Crown & Exit",
      zoneX: [1820, 2460],
      foxyExclusiveRole: "Hold at Gatehouse approach and step into 2P Exit once raised",
      hamsyExclusiveRole: "Collect Fuel Nut, Nut-Jetpack 170px to Gatehouse Balcony, roll 26px duct, and pull Exit Lever",
      exactSolution: "Hamsy grabs nut-2-2-exit -> Nut-Jetpacks to y=390 balcony -> rolls duct & pulls valve-2-2-exit -> both exit",
      softlockGuard: "170px balcony requires Fuel Nut; regrowing Fuel Nut guarantees retries",
    },
  ],
  spawnFoxy: { x: 48, y: 508 },
  spawnHamsy: { x: 100, y: 538 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 740, kind: "stone" },
    { x: 2500, y: 0, w: 20, h: 740, kind: "stone" },
    { x: 0, y: 0, w: 2520, h: 20, kind: "stone" },

    // --- HUB A + BRANCH D (WEST LOFT BACKTRACK) + BRANCH E (EAST SPIRE) ---
    { x: 20, y: 560, w: 1340, h: 180, kind: "stone" },
    { x: 510, y: 420, w: 180, h: 20, kind: "stone" },
    { x: 100, y: 380, w: 340, h: 20, kind: "mossy" },
    { x: 240, y: 314, w: 72, h: 40, kind: "tunnel_roof" },
    { x: 810, y: 380, w: 290, h: 20, kind: "mossy" },
    { x: 870, y: 314, w: 72, h: 40, kind: "tunnel_roof" },
    { x: 1120, y: 20, w: 18, h: 468, kind: "stone" },

    // --- WING B (CONVEYOR PIT + MAGNET RAIL) & FINALE F -> G ---
    { x: 1620, y: 560, w: 880, h: 180, kind: "stone" },
    { x: 2010, y: 390, w: 240, h: 20, kind: "mossy" },
    { x: 2050, y: 324, w: 72, h: 40, kind: "tunnel_roof" },
    { x: 2310, y: 20, w: 18, h: 468, kind: "stone" },
  ],
  gearBridges: [
    {
      id: "bridge-2-2-spire",
      x: 690,
      y: 380,
      w: 120,
      h: 18,
      controlledBy: ["valve-2-2-west"],
      defaultExtended: false,
    },
  ],
  brassGates: [
    {
      id: "gate-2-2-hub",
      x: 1120,
      y: 488,
      w: 18,
      h: 72,
      controlledBy: ["mb-2-2-west", "rel-2-2-east"],
      requireAll: true,
    },
    {
      id: "gate-2-2-exit",
      x: 2310,
      y: 488,
      w: 18,
      h: 72,
      controlledBy: ["valve-2-2-exit"],
    },
  ],
  valves: [
    { id: "valve-2-2-west", x: 164, y: 380, kind: "valve", label: "EAST SPIRE" },
    { id: "valve-2-2-exit", x: 2190, y: 390, kind: "lever", label: "EXIT GATE" },
  ],
  plates: [],
  birdRopes: [],
  hazards: [
    { id: "gears-2-2-pit", x: 1364, y: 696, w: 252, h: 44, kind: "gears" },
  ],
  sentries: [],
  sunseeds: [
    { id: "2-2-a", x: 276, y: 360 },
    { id: "2-2-b", x: 600, y: 380 },
    { id: "2-2-c", x: 906, y: 360 },
    { id: "2-2-d", x: 1490, y: 492 },
    { id: "2-2-e", x: 2086, y: 370 },
  ],
  fuelNuts: [
    { id: "nut-2-2-exit", x: 1940, y: 532 },
  ],
  checkpoints: [
    { id: "cp-2-2-b", x: 1180, y: 560 },
    { id: "cp-2-2-c", x: 1810, y: 560 },
  ],
  exitGate: { x: 2390, y: 492, w: 56, h: 68 },
  hints: [],
  banter: [
    { id: "b22-1", speaker: "foxy", text: "Twin conduits branching off the hub gate—looks like we climb and backtrack west first.", triggerX: 120 },
    { id: "b22-2", speaker: "hamsy", text: "That high-speed belt is pushing the wrong way! Cut across on the overhead rail!", triggerX: 1190 },
    { id: "b22-3", speaker: "hamsy", text: "Conveyor reversed and humming—time to crack the East Gatehouse!", triggerX: 1760 },
  ],
  pluginProps: { polarity: POLARITY_2_2 },
};

export const ACT2_STAGE_2_MODULE: StageModule = {
  id: "act2-2",
  worldId: "world_2_gearworks",
  title: "2-2 · Twin-Wing Relay Hub",
  shortLabel: "2-2",
  difficulty: "normal",
  source: {
    kind: "handcrafted",
    level: ACT2_STAGE_2_LEVEL,
  },
};
