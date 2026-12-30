import type { BossStagePropConfig, LevelDef, StageModule } from "@hamsy/engine";
import type { PolarityGearworksProps } from "../../../props/polarity_gearworks/types.js";
import { FOUNDRY_COLOSSUS_BOSS_ID } from "../bosses/dynamo_leviathan.boss.js";
import { GEARWORKS_THEME_ID } from "../gearworks.theme.js";

const ACT2_STAGE_7_BOSS_CONFIG: BossStagePropConfig = {
  bossId: FOUNDRY_COLOSSUS_BOSS_ID,
  arenaBounds: { x: 20, y: 20, w: 1380, h: 640 },
  spawnPos: { x: 960, y: 584 },
  exitSealGateId: "boss-exit-seal",
  bonusSunseeds: 5,
  contraptions: [
    { id: "anvil-left", kind: "anvil_pad", x: 260, y: 646, w: 72, h: 14 },
    { id: "anvil-right", kind: "anvil_pad", x: 1160, y: 646, w: 72, h: 14 },
    {
      id: "counterweight-dynamo",
      kind: "counterweight_latch",
      x: 680,
      y: 360,
      w: 160,
      h: 140,
      ropeIds: ["rope-dynamo-left", "rope-dynamo-right"],
    },
    {
      id: "condenser-center",
      kind: "condenser_pad",
      x: 546,
      y: 650,
      w: 60,
      h: 10,
      plateId: "plate-condenser-ground",
    },
    {
      id: "strike-p1",
      kind: "strike_trigger",
      x: 736,
      y: 676,
      w: 48,
      h: 32,
      strikeMode: "steam_overload_wheel",
      valveId: "valve-steam-overload",
    },
    {
      id: "strike-p2",
      kind: "strike_trigger",
      x: 631,
      y: 468,
      w: 48,
      h: 36,
      strikeMode: "jetpack_bell_lever",
      valveId: "lever-dynamo-breaker",
    },
    {
      id: "strike-p3",
      kind: "strike_trigger",
      x: 841,
      y: 468,
      w: 48,
      h: 36,
      strikeMode: "condenser_clamp",
      valveId: "valve-condenser-clamp",
    },
    { id: "gramophone-dynamo", kind: "gramophone", x: 760, y: 660 },
  ],
};

const ACT2_STAGE_7_POLARITY: PolarityGearworksProps = {
  conveyors: [
    { id: "conv-dynamo-l", x: 120, y: 500, w: 90, h: 18, speed: 55, dir: 1, reversedBy: ["conduit-coil-left"] },
    { id: "conv-dynamo-r", x: 1290, y: 500, w: 90, h: 18, speed: 55, dir: -1, reversedBy: ["conduit-coil-right"] },
  ],
  magnetRails: [
    { id: "rail-dynamo-left", x: 340, y: 390, w: 180, h: 14 },
    { id: "rail-dynamo-right", x: 1000, y: 390, w: 180, h: 14 },
  ],
  polarityRelays: [
    { id: "relay-dynamo-minus", x: 470, y: 590, w: 28, h: 28, polarity: "minus", targetId: "conduit-coil-left", holdSec: 3.0, kind: "conduit_relay" },
    { id: "relay-dynamo-plus", x: 1022, y: 590, w: 28, h: 28, polarity: "plus", targetId: "conduit-coil-right", holdSec: 3.0, kind: "conduit_relay" },
    { id: "pinwheel-dynamo-top", x: 746, y: 318, w: 28, h: 28, polarity: "plus", targetId: "turbine-exhaust", holdSec: 3.0, kind: "pinwheel" },
  ],
};

export const ACT2_STAGE_7_LEVEL: LevelDef = {
  id: "act2-7",
  title: "ACT 2-7 · THE FOUNDRY COLOSSUS",
  themeId: GEARWORKS_THEME_ID,
  stageKind: "boss",
  worldWidth: 1520,
  worldHeight: 800,
  jetpackUnlocked: true,
  tools: {
    foxy: ["dash", "toss", "wire", "decoy"],
    hamsy: ["roll", "wrench", "jetpack"],
  },
  puzzleFlow: [
    {
      id: "2-7-phase-1",
      name: "Phase 1: Tread-Crusher Furnace (Decoy Anvil & Steam Overload)",
      zoneX: [20, 1400],
      foxyExclusiveRole:
        "Bait The Foundry Colossus's grounded tread-crusher charge onto an Anvil Pad with Decoy [F]",
      hamsyExclusiveRole:
        "Roll through the 26px copper conduit underpass to the 32px central alcove and crank the Steam Overload Wheel",
      exactSolution:
        "Foxy plants Decoy [F] on anvil-left/anvil-right -> Colossus tread-charges & exposes furnace core -> Hamsy rolls underpass & turns valve-steam-overload",
      softlockGuard:
        "Sub-floor steps (y=684) and 32px wheel alcove let Hamsy exit freely; tall Foxy cannot enter 26-32px underpass",
    },
    {
      id: "2-7-phase-2",
      name: "Phase 2: Ceiling-Rail Slag Crawler (Rafter Bird & Foundry Breaker)",
      zoneX: [20, 1400],
      foxyExclusiveRole:
        "Grab a newly woken Rafter Bird-Anchor [E] and swing through the Counterweight Latch to yank the Colossus off the ceiling rail",
      hamsyExclusiveRole:
        "Dodge falling slag & saw-gears in the 26px conduit, grab a Fuel Acorn Nut, and Jetpack up the central shaft to pull the Foundry Breaker",
      exactSolution:
        "Foxy swings rope-dynamo-left/right through counterweight-dynamo -> Hamsy Nut-Jetpacks to y=504 foundry balcony & pulls lever-dynamo-breaker",
      softlockGuard:
        "Both Rafter Birds wake automatically on Phase 2 and regrowing Fuel Nuts guarantee infinite retry paths",
    },
    {
      id: "2-7-phase-3",
      name: "Phase 3: Twin-Pincer Boiler Siege (Condenser Grounding & Boiler Clamp)",
      zoneX: [20, 1400],
      foxyExclusiveRole:
        "Hold or place Clockwork Decoy [F] on the P1 Grounding Plate to ground the twin-pincer boiler chassis",
      hamsyExclusiveRole:
        "Nut-Jetpack up the central shaft to the right foundry balcony to spin the Boiler Overload Clamp while the plate stays held",
      exactSolution:
        "Foxy stands/decoys on plate-condenser-ground -> Colossus grounds & staggers -> Hamsy Nut-Jetpacks to y=504 and activates valve-condenser-clamp",
      softlockGuard:
        "Decoy [F] lasts 5.5s on plate-condenser-ground for both 2P co-op and solo Tab-swap clears; right-deck steps keep >=60px headroom above y=660",
    },
  ],
  spawnFoxy: { x: 150, y: 608 },
  spawnHamsy: { x: 190, y: 638 },
  platforms: [
    // Arena boundaries (20px stone walls & ceiling)
    { x: 0, y: 0, w: 20, h: 800, kind: "stone" },
    { x: 1500, y: 0, w: 20, h: 800, kind: "stone" },
    { x: 0, y: 0, w: 1520, h: 20, kind: "stone" },

    // Main Floor Left (y=660)
    { x: 20, y: 660, w: 380, h: 140, kind: "mossy" },

    // Sub-floor entry steps (y=684, 44px drop-in mouths) & 26px Copper Conduit floor (y=708)
    { x: 400, y: 684, w: 24, h: 24, kind: "stone" },
    { x: 1096, y: 684, w: 24, h: 24, kind: "stone" },
    { x: 400, y: 708, w: 720, h: 92, kind: "stone" },

    // Sub-floor tunnel_roof sections (26px outer pass, 32px center wheel alcove)
    { x: 468, y: 660, w: 256, h: 22, kind: "tunnel_roof" },
    { x: 724, y: 660, w: 72, h: 16, kind: "tunnel_roof" },
    { x: 796, y: 660, w: 256, h: 22, kind: "tunnel_roof" },

    // Right Deck (y=660)
    { x: 1120, y: 660, w: 380, h: 140, kind: "mossy" },

    // Mid-Tier Balconies (y=500) & >=60px-headroom timber steps
    { x: 210, y: 500, w: 110, h: 18, kind: "timber" },
    { x: 24, y: 588, w: 44, h: 12, kind: "timber" },
    { x: 76, y: 536, w: 44, h: 12, kind: "timber" },

    { x: 1200, y: 500, w: 90, h: 18, kind: "timber" },
    { x: 1132, y: 588, w: 44, h: 12, kind: "timber" },
    { x: 1176, y: 544, w: 44, h: 12, kind: "timber" },

    // Split Phase 2 & 3 Turbine Balconies (open central shaft x=720..800, y=504)
    { x: 590, y: 504, w: 130, h: 18, kind: "stone" },
    { x: 800, y: 504, w: 130, h: 18, kind: "stone" },

    // Portcullis stone lintel
    { x: 1400, y: 20, w: 18, h: 520, kind: "stone" },
  ],
  gearBridges: [],
  brassGates: [
    { id: "boss-exit-seal", x: 1400, y: 540, w: 18, h: 120, controlledBy: [] },
  ],
  valves: [
    { id: "valve-steam-overload", x: 760, y: 708, kind: "valve", label: "STEAM OVERLOAD" },
    { id: "lever-dynamo-breaker", x: 655, y: 504, kind: "lever", label: "DYNAMO BREAKER" },
    { id: "valve-condenser-clamp", x: 865, y: 504, kind: "valve", label: "CONDENSER CLAMP" },
  ],
  plates: [
    { id: "plate-condenser-ground", x: 550, y: 652, w: 52, h: 8, weightRule: "foxy" },
  ],
  birdRopes: [
    { id: "rope-dynamo-left", x: 540, y: 380, ropeLength: 225 },
    { id: "rope-dynamo-right", x: 980, y: 380, ropeLength: 225 },
  ],
  hazards: [],
  sentries: [],
  sunseeds: [],
  fuelNuts: [
    { id: "nut-dynamo-floor-l", x: 350, y: 638 },
    { id: "nut-dynamo-floor-r", x: 1220, y: 638 },
    { id: "nut-dynamo-balc-l", x: 260, y: 478 },
    { id: "nut-dynamo-balc-r", x: 1245, y: 478 },
  ],
  checkpoints: [{ id: "cp-2-7-start", x: 150, y: 660 }],
  exitGate: { x: 1440, y: 580, w: 48, h: 80 },
  hints: [
    {
      x: 260,
      y: 640,
      text: "P1: Bait The Foundry Colossus onto an Anvil Pad with Decoy [F] -> P2 rolls 26px conduit to Steam Wheel!",
    },
    {
      x: 760,
      y: 472,
      text: "Foundry Balconies: Fuel Nut-Jetpack up the center shaft for Foundry Breaker (P2) & Boiler Clamp (P3)!",
    },
    {
      x: 576,
      y: 640,
      text: "Phase 3: Hold or Decoy [F] the Grounding Plate while Hamsy clamps the Twin-Pincer Boiler!",
    },
  ],
  banter: [],
  pluginProps: {
    boss: ACT2_STAGE_7_BOSS_CONFIG,
    polarity: ACT2_STAGE_7_POLARITY,
  },
};

export const ACT2_STAGE_7_MODULE: StageModule = {
  id: "act2-7",
  worldId: "world_2_gearworks",
  title: "2-7 · The Foundry Colossus",
  shortLabel: "2-7",
  difficulty: "hard",
  stageKind: "boss",
  source: {
    kind: "handcrafted",
    level: ACT2_STAGE_7_LEVEL,
  },
};
