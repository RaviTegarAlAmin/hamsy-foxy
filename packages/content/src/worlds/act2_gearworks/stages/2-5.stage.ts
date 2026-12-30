import type { LevelDef, StageModule } from "@hamsy/engine";
import type { KineticsPluginProps } from "../../../props/dynamic_kinetics.plugin.js";
import type { PolarityGearworksProps } from "../../../props/polarity_gearworks/types.js";
import { GEARWORKS_THEME_ID } from "../gearworks.theme.js";

const KINETICS_2_5: KineticsPluginProps = {
  rollingLogs: [
    {
      id: "log-2-5-a",
      spawnX: 540,
      despawnX: 180,
      deckY: 940,
      vx: -155,
      diameter: 34,
      intervalSec: 3.1,
      phaseSec: 0.5,
      shelters: [
        { x: 260, w: 60, floorY: 966 },
        { x: 400, w: 60, floorY: 966 },
      ],
    },
  ],
  fallingBlocks: [
    { id: "fall-2-5-1", x: 1006, y: 898, w: 68, h: 14, shakeSec: 0.95, fallSec: 0.45, respawnSec: 1.8 },
    { id: "fall-2-5-2", x: 1524, y: 726, w: 68, h: 14, shakeSec: 0.95, fallSec: 0.45, respawnSec: 1.8 },
  ],
  trapPlatforms: [
    { id: "flip-2-5-1", kind: "timed_flip", x: 1260, y: 814, w: 72, h: 14, solidSec: 2.8, openSec: 1.0, phaseSec: 0.4 },
  ],
};

const POLARITY_2_5: PolarityGearworksProps = {
  conveyors: [
    { id: "conv-2-5-a", x: 1822, y: 680, w: 180, h: 16, speed: 75, dir: 1 },
  ],
  steamPistons: [
    {
      id: "sp-2-5-a",
      x: 716,
      y: 926,
      w: 44,
      h: 14,
      jetHeight: 155,
      activeSec: 1.5,
      restSec: 1.0,
      phaseSec: 0.1,
      mode: "lift",
      boostVy: -365,
    },
  ],
  magnetBlocks: [
    {
      id: "mb-2-5-a",
      x: 500,
      y: 689,
      w: 44,
      h: 44,
      minX: 500,
      maxX: 604,
      minY: 689,
      maxY: 689,
      axis: "x",
      speed: 185,
      activatesId: "mb-2-5-a",
    },
  ],
  polarityRelays: [
    {
      id: "rel-2-5-plus",
      x: 376,
      y: 741,
      w: 32,
      h: 32,
      polarity: "plus",
      targetId: "rel-2-5-plus",
      latch: true,
      kind: "pinwheel",
    },
    {
      id: "rel-2-5-bridge",
      x: 2744,
      y: 616,
      w: 32,
      h: 32,
      polarity: "minus",
      targetId: "rel-2-5-bridge",
      latch: true,
      kind: "conduit_relay",
    },
    {
      id: "rel-2-5-crown",
      x: 2840,
      y: 436,
      w: 32,
      h: 32,
      polarity: "plus",
      targetId: "rel-2-5-crown",
      latch: true,
      kind: "pinwheel",
    },
  ],
};

export const ACT2_STAGE_5_LEVEL: LevelDef = {
  id: "act2-5",
  title: "2-5 · Pendulum Aerial Spire",
  themeId: GEARWORKS_THEME_ID,
  worldWidth: 3160,
  worldHeight: 1120,
  jetpackUnlocked: true,
  tools: {
    foxy: ["dash", "toss", "wire", "magnet"],
    hamsy: ["roll", "wrench", "repulsor", "jetpack"],
  },
  puzzleFlow: [
    {
      id: "2-5-hub-a",
      name: "Rolling Brass Rollers & Backtracking Clock-Balcony Hub",
      zoneX: [20, 880],
      foxyExclusiveRole: "Leap rolling brass logs, ride Steam Lift, backtrack left to pull (-) Counterweight into dock",
      hamsyExclusiveRole: "Shelter in 26px trenches, ride Steam Lift, roll 26px balcony duct, and pulse (+) Pinwheel Relay",
      exactSolution: "Clear rolling logs -> ride sp-2-5-a to West Clock-Balcony (y=795) -> Foxy docks mb-2-5-a & Hamsy pulses rel-2-5-plus -> drop to Hub -> gate-2-5-hub opens",
      softlockGuard: "Logs despawn at x=180 clear of spawn; both hub locks latch permanently",
    },
    {
      id: "2-5-clock-shaft",
      name: "Stable-Plate Kinetic Clock-Shaft Ascent",
      zoneX: [880, 1822],
      foxyExclusiveRole: "Ascend alternating kinetic rungs separated by permanent static stone rest plates to Upper Clock-Deck",
      hamsyExclusiveRole: "Ascend the same Stable-Plate Clock-Shaft beside Foxy to Checkpoint 3",
      exactSolution: "Climb fall-2-5-1 -> Static Plate 1 -> flip-2-5-1 -> Static Plate 2 -> fall-2-5-2 -> Upper Clock-Deck",
      softlockGuard: "Permanent static rest ledges strictly separate every unstable rung (maxUnstableVerticalChain <= 1)",
    },
    {
      id: "2-5-aerial-gauntlet",
      name: "Consecutive Curved Bird-Wire Chain & Gate-Locked Twin Nut-Jetpack Spire",
      zoneX: [1822, 3100],
      foxyExclusiveRole: "Cross conveyor bridge, chain two consecutive curved Bird-Wires across twin 240px chasms, and energize (-) Bridge Relay",
      hamsyExclusiveRole: "Cross twin latched bridges, Nut-Jetpack to mid landing (y=500), pulse (+) Crown Relay to open the upper brass gate, collect the second nut and Nut-Jetpack again to crown (y=320), roll duct and pull Exit Lever",
      exactSolution: "Cross conv-2-5-a -> Foxy chains rope-2-5-a & rope-2-5-b -> activates rel-2-5-bridge -> Hamsy crosses -> collects nut-2-5-1 & Nut-Jetpacks to mid landing (y=500) -> pulses rel-2-5-crown opening gate-2-5-crown -> crosses into annex, collects nut-2-5-2, returns & Nut-Jetpacks to crown (y=320) -> rolls duct & pulls valve-2-5-exit -> both exit",
      softlockGuard: "Twin 240px chasms exceed Shadow Dash; mid gate blocks the second fuel nut until the latched plus relay opens it; both Fuel Nuts regrow cleanly",
    },
  ],
  spawnFoxy: { x: 48, y: 888 },
  spawnHamsy: { x: 100, y: 918 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 1120, kind: "stone" },
    { x: 3140, y: 0, w: 20, h: 1120, kind: "stone" },
    { x: 0, y: 0, w: 3160, h: 20, kind: "stone" },

    // --- ZONE A: Rolling Logs + 26px Trenches + Backtracking West Clock-Balcony ---
    { x: 20, y: 940, w: 240, h: 180, kind: "stone" },
    { x: 260, y: 966, w: 60, h: 154, kind: "stone" },
    { x: 320, y: 940, w: 80, h: 180, kind: "stone" },
    { x: 400, y: 966, w: 60, h: 154, kind: "stone" },
    { x: 460, y: 940, w: 520, h: 180, kind: "stone" },
    { x: 340, y: 795, w: 320, h: 20, kind: "mossy" },
    { x: 440, y: 729, w: 72, h: 40, kind: "tunnel_roof" },
    { x: 840, y: 20, w: 18, h: 848, kind: "stone" },

    // --- ZONE B: Stable-Plate Kinetic Clock-Shaft Ascent ---
    { x: 1104, y: 856, w: 126, h: 20, kind: "stone" },
    { x: 1362, y: 770, w: 132, h: 20, kind: "stone" },
    { x: 1622, y: 680, w: 200, h: 440, kind: "stone" },

    // --- ZONE C: Conveyor Pit + Twin Bird-Wire Chasms ---
    { x: 2002, y: 680, w: 120, h: 440, kind: "stone" },
    { x: 2362, y: 680, w: 100, h: 440, kind: "stone" },
    { x: 2702, y: 680, w: 438, h: 440, kind: "stone" },

    // --- ZONE D: Consecutive 2-Stage Nut-Jetpack Spire ---
    { x: 2800, y: 500, w: 200, h: 20, kind: "mossy" },
    { x: 2710, y: 320, w: 186, h: 20, kind: "mossy" },
    { x: 2776, y: 254, w: 68, h: 40, kind: "tunnel_roof" },
    { x: 3020, y: 20, w: 18, h: 588, kind: "stone" },
  ],
  gearBridges: [
    {
      id: "bridge-2-5-span1",
      x: 2122,
      y: 680,
      w: 240,
      h: 18,
      controlledBy: ["rel-2-5-bridge"],
      defaultExtended: false,
    },
    {
      id: "bridge-2-5-span2",
      x: 2462,
      y: 680,
      w: 240,
      h: 18,
      controlledBy: ["rel-2-5-bridge"],
      defaultExtended: false,
    },
  ],
  brassGates: [
    {
      id: "gate-2-5-hub",
      x: 840,
      y: 868,
      w: 18,
      h: 72,
      controlledBy: ["rel-2-5-plus", "mb-2-5-a"],
      requireAll: true,
    },
    {
      id: "gate-2-5-crown",
      x: 2940,
      y: 428,
      w: 18,
      h: 72,
      controlledBy: ["rel-2-5-crown"],
    },
    {
      id: "gate-2-5-exit",
      x: 3020,
      y: 608,
      w: 18,
      h: 72,
      controlledBy: ["valve-2-5-exit"],
    },
  ],
  valves: [
    { id: "valve-2-5-exit", x: 2736, y: 320, kind: "lever", label: "EXIT GATE" },
  ],
  plates: [],
  birdRopes: [
    { id: "rope-2-5-a", x: 2242, y: 482, ropeLength: 185 },
    { id: "rope-2-5-b", x: 2582, y: 482, ropeLength: 185 },
  ],
  hazards: [
    { id: "gears-2-5-pit1", x: 1826, y: 1076, w: 172, h: 44, kind: "gears" },
    { id: "gears-2-5-chasm1", x: 2126, y: 1076, w: 232, h: 44, kind: "gears" },
    { id: "gears-2-5-chasm2", x: 2466, y: 1076, w: 232, h: 44, kind: "gears" },
  ],
  sentries: [],
  sunseeds: [
    { id: "2-5-a", x: 290, y: 934 },
    { id: "2-5-b", x: 476, y: 775 },
    { id: "2-5-c", x: 1428, y: 728 },
    { id: "2-5-d", x: 2242, y: 572 },
    { id: "2-5-e", x: 2582, y: 572 },
    { id: "2-5-f", x: 2884, y: 280 },
  ],
  fuelNuts: [
    { id: "nut-2-5-1", x: 2800, y: 652 },
    { id: "nut-2-5-2", x: 2979, y: 472 },
  ],
  checkpoints: [
    { id: "cp-2-5-b", x: 900, y: 940 },
    { id: "cp-2-5-c", x: 1420, y: 770 },
    { id: "cp-2-5-d", x: 1680, y: 680 },
  ],
  exitGate: { x: 3060, y: 612, w: 56, h: 68 },
  hints: [],
  banter: [
    { id: "b25-1", speaker: "foxy", text: "Pendulum Aerial Spire! Duck the brass rollers and ride the steam lift back west.", triggerX: 70 },
    { id: "b25-2", speaker: "hamsy", text: "Solid stone perches between every shaking rung—steady climb up the clock-shaft!", triggerX: 1110 },
    { id: "b25-3", speaker: "foxy", text: "Double bird-wire span ahead! I'll chain both swings and unlock your bridges!", triggerX: 1700 },
  ],
  pluginProps: {
    kinetics: KINETICS_2_5,
    polarity: POLARITY_2_5,
  },
};

export const ACT2_STAGE_5_MODULE: StageModule = {
  id: "act2-5",
  worldId: "world_2_gearworks",
  title: "2-5 · Pendulum Aerial Spire",
  shortLabel: "2-5",
  difficulty: "normal",
  source: {
    kind: "handcrafted",
    level: ACT2_STAGE_5_LEVEL,
  },
};
