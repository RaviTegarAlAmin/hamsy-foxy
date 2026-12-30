import type { BossStagePropConfig, LevelDef, StageModule } from "@hamsy/engine";
import type { BotanicalConservatoryProps } from "../../../props/botanical_conservatory/types.js";
import { BOTANICAL_THEME_ID } from "../botanical.theme.js";
import { BRAMBLE_SOVEREIGN_BOSS_ID } from "../bosses/bramble_sovereign.boss.js";

const ACT3_STAGE_7_BOSS_CONFIG: BossStagePropConfig = {
  bossId: BRAMBLE_SOVEREIGN_BOSS_ID,
  arenaBounds: { x: 20, y: 20, w: 1380, h: 640 },
  spawnPos: { x: 960, y: 380 },
  exitSealGateId: "boss-exit-seal",
  bonusSunseeds: 5,
  contraptions: [
    { id: "anvil-left", kind: "anvil_pad", x: 260, y: 646, w: 72, h: 14 },
    { id: "anvil-right", kind: "anvil_pad", x: 1160, y: 646, w: 72, h: 14 },
    {
      id: "counterweight-bramble",
      kind: "counterweight_latch",
      x: 680,
      y: 360,
      w: 160,
      h: 140,
      ropeIds: ["rope-bramble-left", "rope-bramble-right"],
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
      valveId: "lever-bramble-bell",
    },
    {
      id: "strike-p3",
      kind: "strike_trigger",
      x: 841,
      y: 468,
      w: 48,
      h: 36,
      strikeMode: "condenser_clamp",
      valveId: "valve-root-clamp",
    },
    { id: "gramophone-bramble", kind: "gramophone", x: 760, y: 660 },
  ],
};

const ACT3_STAGE_7_BOTANICAL: BotanicalConservatoryProps = {
  // Seasonal Bounce-Sap pads rest dormant until the conservatory's irrigation wakes them.
  sapPads: [
    {
      id: "sap-pad-bramble-l",
      x: 64,
      y: 644,
      w: 56,
      h: 12,
      bounceVy: -430,
      defaultActive: false,
    },
    {
      id: "sap-pad-bramble-r",
      x: 1280,
      y: 644,
      w: 56,
      h: 12,
      bounceVy: -430,
      defaultActive: false,
    },
  ],
};

export const ACT3_STAGE_7_LEVEL: LevelDef = {
  id: "act3-7",
  title: "3-7 · The Bramble Sovereign",
  themeId: BOTANICAL_THEME_ID,
  stageKind: "boss",
  worldWidth: 1520,
  worldHeight: 800,
  jetpackUnlocked: true,
  puzzleFlow: [
    {
      id: "3-7-phase-1",
      name: "Phase 1: Thorn-Canopy Guardian (Decoy Anvil & Steam Overload Wheel)",
      zoneX: [20, 1400],
      foxyExclusiveRole:
        "Bait the Bramble Sovereign's searchlight dive onto an Anvil Pad with Decoy [F]",
      hamsyExclusiveRole:
        "Roll through the 26px conservatory root-underpass to the 32px central alcove and crank the Steam Overload Wheel",
      exactSolution:
        "Foxy plants Decoy [F] on anvil-left/anvil-right -> Sovereign dives & staggers -> Hamsy rolls underpass & turns valve-steam-overload",
      softlockGuard:
        "Sub-floor steps (y=684) and the 32px wheel alcove let Hamsy exit freely; tall Foxy cannot enter the 26-32px underpass",
    },
    {
      id: "3-7-phase-2",
      name: "Phase 2: Sun-Cracked Glasshouse (Rafter Bird & Bell Striker)",
      zoneX: [20, 1400],
      foxyExclusiveRole:
        "Grab a newly woken Rafter Bird-Anchor [E] and swing through the Bramble Counterweight Latch",
      hamsyExclusiveRole:
        "Duck Vine-Saw waves in the 26px root-underpass, grab a Fuel Acorn Nut, and Jetpack up the central shaft to strike the Bell Lever",
      exactSolution:
        "Foxy swings rope-bramble-left/right through counterweight-bramble -> Hamsy Nut-Jetpacks to y=504 glasshouse balcony & pulls lever-bramble-bell",
      softlockGuard:
        "Both Rafter Birds wake automatically on Phase 2 and regrowing Fuel Nuts guarantee infinite retry paths",
    },
    {
      id: "3-7-phase-3",
      name: "Phase 3: Overgrown Core Overload (Grounding Plate & Root Clamp)",
      zoneX: [20, 1400],
      foxyExclusiveRole:
        "Hold or place Clockwork Decoy [F] on the Grounding Plate to pin the overgrown root-heart to the condenser",
      hamsyExclusiveRole:
        "Nut-Jetpack up the central shaft to the right glasshouse balcony to spin the Root Clamp while the plate stays held",
      exactSolution:
        "Foxy stands/decoys on plate-condenser-ground -> Sovereign grounds & staggers -> Hamsy Nut-Jetpacks to y=504 and activates valve-root-clamp",
      softlockGuard:
        "Decoy [F] lasts 5.5s on plate-condenser-ground for both 2P co-op and solo Tab-swap clears; right deck approach stays clear of overhead steps for Foxy's roof jump",
    },
  ],
  spawnFoxy: { x: 150, y: 608 },
  spawnHamsy: { x: 190, y: 638 },
  platforms: [
    // Arena boundaries (20px mossy stone walls & glasshouse ceiling)
    { x: 0, y: 0, w: 20, h: 800, kind: "stone" },
    { x: 1500, y: 0, w: 20, h: 800, kind: "stone" },
    { x: 0, y: 0, w: 1520, h: 20, kind: "stone" },

    // Main Floor Left (y=660)
    { x: 20, y: 660, w: 380, h: 140, kind: "mossy" },

    // Sub-floor entry steps (y=684, 44px drop-in mouths) & 26px Root-Underpass floor (y=708)
    { x: 400, y: 684, w: 24, h: 24, kind: "stone" },
    { x: 1096, y: 684, w: 24, h: 24, kind: "stone" },
    { x: 400, y: 708, w: 720, h: 92, kind: "stone" },

    // Sub-floor tunnel_roof sections (26px outer pass, 32px center wheel alcove)
    { x: 468, y: 660, w: 256, h: 22, kind: "tunnel_roof" },
    { x: 724, y: 660, w: 72, h: 16, kind: "tunnel_roof" },
    { x: 796, y: 660, w: 256, h: 22, kind: "tunnel_roof" },

    // Right Deck (y=660)
    { x: 1120, y: 660, w: 380, h: 140, kind: "mossy" },

    // Mid-Tier Balconies (y=500) & left >=60px-headroom timber steps
    { x: 210, y: 500, w: 110, h: 18, kind: "timber" },
    { x: 24, y: 588, w: 44, h: 12, kind: "timber" },
    { x: 76, y: 536, w: 44, h: 12, kind: "timber" },

    { x: 1200, y: 500, w: 90, h: 18, kind: "timber" },

    // Split Phase 2 & 3 Glasshouse Balconies (open central shaft x=720..800, y=504)
    { x: 590, y: 504, w: 130, h: 18, kind: "stone" },
    { x: 800, y: 504, w: 130, h: 18, kind: "stone" },

    // Portcullis stone lintel
    { x: 1400, y: 20, w: 18, h: 520, kind: "stone" },
  ],
  gearBridges: [],
  brassGates: [
    {
      id: "boss-exit-seal",
      x: 1400,
      y: 540,
      w: 18,
      h: 120,
      controlledBy: ["plate-seal-foxy", "plate-seal-hamsy"],
    },
  ],
  valves: [
    { id: "valve-steam-overload", x: 760, y: 708, kind: "valve", label: "STEAM OVERLOAD" },
    { id: "lever-bramble-bell", x: 655, y: 504, kind: "lever", label: "BELL STRIKER" },
    { id: "valve-root-clamp", x: 865, y: 504, kind: "valve", label: "ROOT CLAMP" },
  ],
  plates: [
    { id: "plate-condenser-ground", x: 550, y: 652, w: 52, h: 8, weightRule: "foxy" },
    { id: "plate-seal-foxy", x: 1340, y: 652, w: 40, h: 8, weightRule: "foxy" },
    { id: "plate-seal-hamsy", x: 1424, y: 652, w: 24, h: 8, weightRule: "hamsy" },
  ],
  birdRopes: [
    { id: "rope-bramble-left", x: 520, y: 360, ropeLength: 180 },
    { id: "rope-bramble-right", x: 1000, y: 360, ropeLength: 180 },
  ],
  hazards: [],
  sentries: [],
  sunseeds: [],
  fuelNuts: [
    { id: "nut-bramble-floor-l", x: 350, y: 638 },
    { id: "nut-bramble-floor-r", x: 1220, y: 638 },
    { id: "nut-bramble-balc-l", x: 260, y: 478 },
    { id: "nut-bramble-balc-r", x: 1245, y: 478 },
  ],
  checkpoints: [{ id: "cp-3-7-start", x: 150, y: 660 }],
  exitGate: { x: 1440, y: 580, w: 48, h: 80 },
  hints: [
    {
      x: 260,
      y: 640,
      text: "P1: Bait the Bramble Sovereign onto an Anvil Pad with Decoy [F] -> P2 rolls the 26px root-underpass to the Steam Wheel!",
    },
    {
      x: 760,
      y: 472,
      text: "Glasshouse Balconies: Fuel Nut-Jetpack up the center shaft for the Bell Striker (P2) & Root Clamp (P3)!",
    },
    {
      x: 576,
      y: 640,
      text: "Phase 3: Hold or Decoy [F] the Grounding Plate while Hamsy clamps the root-heart!",
    },
  ],
  banter: [],
  pluginProps: {
    boss: ACT3_STAGE_7_BOSS_CONFIG,
    botanical: ACT3_STAGE_7_BOTANICAL,
  },
};

export const ACT3_STAGE_7_MODULE: StageModule = {
  id: "act3-7",
  worldId: "world_3_botanical",
  title: "3-7 · The Bramble Sovereign",
  shortLabel: "3-7",
  difficulty: "hard",
  stageKind: "boss",
  source: {
    kind: "handcrafted",
    level: ACT3_STAGE_7_LEVEL,
  },
};
