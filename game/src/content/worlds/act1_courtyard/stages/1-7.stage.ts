import type { BossStagePropConfig } from "../../../../boss/types.js";
import type { LevelDef } from "../../../../types.js";
import type { StageModule } from "../../../schema.js";
import {
  CORVUS_DOPPELGANGER_BOSS_ID,
} from "../bosses/corvus_doppelganger.boss.js";
import { COURTYARD_THEME_ID } from "../courtyard.theme.js";

const ACT1_STAGE_7_BOSS_CONFIG: BossStagePropConfig = {
  bossId: CORVUS_DOPPELGANGER_BOSS_ID,
  arenaBounds: { x: 20, y: 20, w: 1300, h: 640 },
  spawnPos: { x: 900, y: 380 },
  exitSealGateId: "boss-exit-seal",
  bonusSunseeds: 5,
  contraptions: [
    {
      id: "anvil-left",
      kind: "anvil_pad",
      x: 260,
      y: 646,
      w: 72,
      h: 14,
    },
    {
      id: "anvil-right",
      kind: "anvil_pad",
      x: 1080,
      y: 646,
      w: 72,
      h: 14,
    },
    {
      id: "counterweight-belfry",
      kind: "counterweight_latch",
      x: 640,
      y: 360,
      w: 160,
      h: 140,
      ropeIds: ["rope-boss-left", "rope-boss-right"],
    },
    {
      id: "condenser-center",
      kind: "condenser_pad",
      x: 536,
      y: 650,
      w: 60,
      h: 10,
      plateId: "plate-condenser-ground",
    },
    {
      id: "strike-p1",
      kind: "strike_trigger",
      x: 696,
      y: 682,
      w: 48,
      h: 32,
      strikeMode: "steam_overload_wheel",
      valveId: "valve-steam-overload",
    },
    {
      id: "strike-p2",
      kind: "strike_trigger",
      x: 596,
      y: 454,
      w: 48,
      h: 36,
      strikeMode: "jetpack_bell_lever",
      valveId: "lever-belfry-clapper",
    },
    {
      id: "strike-p3",
      kind: "strike_trigger",
      x: 796,
      y: 454,
      w: 48,
      h: 36,
      strikeMode: "condenser_clamp",
      valveId: "valve-condenser-clamp",
    },
    {
      id: "gramophone-corvus",
      kind: "gramophone",
      x: 720,
      y: 660,
    },
  ],
};

export const ACT1_STAGE_7_LEVEL: LevelDef = {
  id: "act1-7",
  title: "ACT 1-7 · COURTYARD BELFRY GATEHOUSE",
  themeId: COURTYARD_THEME_ID,
  stageKind: "boss",
  worldWidth: 1440,
  worldHeight: 760,
  jetpackUnlocked: true,
  puzzleFlow: [
    {
      id: "1-7-phase-1",
      name: "Phase 1: Aristocratic Façade (Decoy Anvil & Steam Wheel)",
      zoneX: [20, 1320],
      foxyExclusiveRole:
        "Bait Corvus's searchlight dive onto an Anvil Pad using Clockwork Decoy [F] to pin him down",
      hamsyExclusiveRole:
        "Roll through the 26px copper underpass to the 32px central alcove and crank the Steam Overload Wheel",
      exactSolution:
        "Foxy plants Decoy [F] on anvil-left/anvil-right -> Corvus dives & staggers -> Hamsy rolls underpass & runs valve-steam-overload",
      softlockGuard:
        "Sub-floor steps (y=688) and 32px wheel alcove let Hamsy exit freely; tall Foxy cannot enter 26-32px underpass",
    },
    {
      id: "1-7-phase-2",
      name: "Phase 2: Cracked Porcelain (Rafter Bird & Belfry Bell)",
      zoneX: [20, 1320],
      foxyExclusiveRole:
        "Grab a newly woken Rafter Bird-Anchor [E] and pendulum-swing through the Belfry Counterweight Latch",
      hamsyExclusiveRole:
        "Duck Saw-Gear waves in the 26px underpass, grab a Fuel Acorn Nut, and Jetpack to pull the Belfry Clapper Lever",
      exactSolution:
        "Foxy swings rope-boss-left/right through counterweight-belfry -> Hamsy grabs Fuel Nut, Nut-Jetpacks to y=490 catwalk & pulls lever-belfry-clapper",
      softlockGuard:
        "Both Rafter Birds wake automatically on Phase 2 and regrowing Fuel Nuts on floor & balconies guarantee infinite retry paths",
    },
    {
      id: "1-7-phase-3",
      name: "Phase 3: Overclocked Mainspring (Grounding Plate & Condenser Clamp)",
      zoneX: [20, 1320],
      foxyExclusiveRole:
        "Hold or place Clockwork Decoy [F] on the P1 Grounding Plate to magnetize and clamp the brass skeleton",
      hamsyExclusiveRole:
        "Grab a Fuel Acorn Nut and Jetpack to the central Belfry Catwalk to spin the Condenser Clamp while Grounding Plate stays pressed",
      exactSolution:
        "Foxy stands/decoys on plate-condenser-ground -> Corvus grounds & staggers -> Hamsy Nut-Jetpacks to y=490 and activates valve-condenser-clamp while plate stays held",
      softlockGuard:
        "Decoy [F] lasts 5.5s on plate-condenser-ground so both 2P co-op and solo Tab-swap can trigger the final Condenser Clamp blow",
    },
  ],
  spawnFoxy: { x: 150, y: 608 },
  spawnHamsy: { x: 190, y: 638 },
  platforms: [
    // Arena boundaries (20px stone walls & ceiling)
    { x: 0, y: 0, w: 20, h: 760, kind: "stone" },
    { x: 1420, y: 0, w: 20, h: 760, kind: "stone" },
    { x: 0, y: 0, w: 1440, h: 20, kind: "stone" },

    // Main Floor Left (y=660)
    { x: 20, y: 660, w: 360, h: 100, kind: "mossy" },

    // Sub-floor entry steps (y=688, leaving 44px drop-in mouths at x=404..448 & x=992..1036) & Copper Underpass floor (y=714)
    { x: 380, y: 688, w: 24, h: 26, kind: "stone" },
    { x: 1036, y: 688, w: 24, h: 26, kind: "stone" },
    { x: 380, y: 714, w: 680, h: 46, kind: "stone" },

    // Sub-floor tunnel_roof sections (26px outer pass, 32px center wheel alcove)
    { x: 448, y: 660, w: 236, h: 28, kind: "tunnel_roof" },
    { x: 684, y: 660, w: 72, h: 22, kind: "tunnel_roof" },
    { x: 756, y: 660, w: 236, h: 28, kind: "tunnel_roof" },

    // Right Deck (y=660)
    { x: 1060, y: 660, w: 360, h: 100, kind: "mossy" },

    // Mid-Tier Balconies (y=500) & 44px-step non-overhanging timber stairs
    { x: 110, y: 500, w: 200, h: 18, kind: "timber" },
    { x: 24, y: 616, w: 44, h: 14, kind: "timber" },
    { x: 68, y: 572, w: 44, h: 14, kind: "timber" },
    { x: 24, y: 528, w: 44, h: 14, kind: "timber" },

    { x: 1140, y: 500, w: 180, h: 18, kind: "timber" },
    { x: 1072, y: 616, w: 44, h: 14, kind: "timber" },
    { x: 1116, y: 572, w: 44, h: 14, kind: "timber" },
    { x: 1072, y: 528, w: 44, h: 14, kind: "timber" },

    // Split Phase 2 & 3 Belfry Balconies (open central bell-shaft x=680..760, 170px above Main Floor)
    { x: 560, y: 490, w: 120, h: 18, kind: "stone" },
    { x: 760, y: 490, w: 120, h: 18, kind: "stone" },

    // Portcullis stone lintel
    { x: 1320, y: 20, w: 18, h: 520, kind: "stone" },
  ],
  gearBridges: [],
  brassGates: [
    {
      id: "boss-exit-seal",
      x: 1320,
      y: 540,
      w: 18,
      h: 120,
      controlledBy: [],
    },
  ],
  valves: [
    {
      id: "valve-steam-overload",
      x: 720,
      y: 714,
      kind: "valve",
      label: "STEAM OVERLOAD",
    },
    {
      id: "lever-belfry-clapper",
      x: 620,
      y: 490,
      kind: "lever",
      label: "BELFRY CLAPPER",
    },
    {
      id: "valve-condenser-clamp",
      x: 820,
      y: 490,
      kind: "valve",
      label: "CONDENSER CLAMP",
    },
  ],
  plates: [
    {
      id: "plate-condenser-ground",
      x: 540,
      y: 652,
      w: 52,
      h: 8,
      weightRule: "foxy",
    },
  ],
  birdRopes: [
    {
      id: "rope-boss-left",
      x: 500,
      y: 380,
      ropeLength: 225,
    },
    {
      id: "rope-boss-right",
      x: 940,
      y: 380,
      ropeLength: 225,
    },
  ],
  hazards: [],
  sentries: [],
  sunseeds: [],
  fuelNuts: [
    { id: "nut-boss-floor-l", x: 340, y: 638 },
    { id: "nut-boss-floor-r", x: 1190, y: 638 },
    { id: "nut-boss-balc-l", x: 210, y: 478 },
    { id: "nut-boss-balc-r", x: 1210, y: 478 },
  ],
  checkpoints: [{ id: "cp-1-7-start", x: 150, y: 660 }],
  exitGate: { x: 1360, y: 580, w: 48, h: 80 },
  hints: [
    {
      x: 260,
      y: 640,
      text: "P1: Bait Baron Corvus onto an Anvil Pad with Decoy [F] -> P2 rolls underpass to Steam Wheel!",
    },
    {
      x: 720,
      y: 458,
      text: "Belfry Balconies: Fuel Nut-Jetpack up the bell shaft to hit Clapper Lever (P2) & Condenser Clamp (P3)!",
    },
    {
      x: 566,
      y: 640,
      text: "Phase 3: Hold or Decoy [F] the Grounding Plate while Hamsy clamps the Condenser!",
    },
  ],
  banter: [],
  pluginProps: {
    boss: ACT1_STAGE_7_BOSS_CONFIG,
  },
};

export const ACT1_STAGE_7_MODULE: StageModule = {
  id: "act1-7",
  worldId: "act1_courtyard",
  title: "1-7 Boss: Corvus Mk. I",
  shortLabel: "1-7",
  difficulty: "hard",
  stageKind: "boss",
  source: {
    kind: "handcrafted",
    level: ACT1_STAGE_7_LEVEL,
  },
};
