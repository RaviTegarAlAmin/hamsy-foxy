import type { StageModule } from "../../../schema.js";
import type { KineticsPluginProps } from "../../../../props/dynamic_kinetics.plugin.js";
import type { LevelDef } from "../../../../types.js";
import { COURTYARD_THEME_ID } from "../courtyard.theme.js";

const STAGE_5_KINETICS: KineticsPluginProps = {
  rollingLogs: [
    {
      id: "log-foundry-1",
      spawnX: 560,
      despawnX: 190,
      deckY: 1176,
      vx: -170,
      diameter: 36,
      intervalSec: 3.0,
      phaseSec: 0.4,
      shelters: [
        { x: 300, w: 64, floorY: 1202 },
        { x: 440, w: 64, floorY: 1202 },
      ],
    },
  ],
  verticalBirds: [
    {
      id: "bird-flue-1",
      kind: "hazard",
      x: 1212,
      baseY: 916,
      amp: 44,
      freq: 2.0,
      phase: 0,
    },
    {
      id: "bird-bob-1",
      kind: "anchor_bob",
      x: 1454,
      baseY: 1056,
      amp: 20,
      freq: 1.8,
      phase: 0,
      ropeId: "rope-belfry-1",
    },
    {
      id: "bird-switch-1",
      kind: "hazard",
      x: 2530,
      baseY: 660,
      amp: 55,
      freq: 1.9,
      phase: 0,
    },
    {
      id: "bird-switch-2",
      kind: "hazard",
      x: 2530,
      baseY: 492,
      amp: 44,
      freq: 2.1,
      phase: 1.5,
    },
  ],
  fallingBlocks: [
    // Zone 1 Kinetic Riser
    { id: "fall-riser-1", x: 632, y: 1132, w: 52, h: 14, shakeSec: 0.65, fallSec: 0.45, respawnSec: 1.8 },
    { id: "fall-riser-3", x: 760, y: 1044, w: 50, h: 14, shakeSec: 0.65, fallSec: 0.45, respawnSec: 1.8 },
    // Zone 2 Inner Gear-Flue Bridge
    { id: "fall-flue-1", x: 1444, y: 822, w: 54, h: 14, shakeSec: 0.65, fallSec: 0.45, respawnSec: 1.8 },
    { id: "fall-flue-3", x: 1588, y: 760, w: 54, h: 14, shakeSec: 0.65, fallSec: 0.45, respawnSec: 1.8 },
    // Zone 2 Outer Buttress Ascent
    { id: "fall-buttress-1", x: 1698, y: 1168, w: 50, h: 14, shakeSec: 0.65, fallSec: 0.45, respawnSec: 1.8 },
    { id: "fall-buttress-3", x: 1826, y: 1084, w: 50, h: 14, shakeSec: 0.65, fallSec: 0.45, respawnSec: 1.8 },
    { id: "fall-buttress-4", x: 2034, y: 996, w: 50, h: 14, shakeSec: 0.65, fallSec: 0.45, respawnSec: 1.8 },
    { id: "fall-buttress-6", x: 2154, y: 908, w: 52, h: 14, shakeSec: 0.65, fallSec: 0.45, respawnSec: 1.8 },
    // Zone 3 Living Belfry Switchback (even steps, 176px vertical clearance above same-takeoff)
    { id: "fall-switch-2", x: 2524, y: 776, w: 52, h: 14, shakeSec: 0.7, fallSec: 0.45, respawnSec: 1.7 },
    { id: "fall-switch-4", x: 2484, y: 688, w: 52, h: 14, shakeSec: 0.7, fallSec: 0.45, respawnSec: 1.7 },
    { id: "fall-switch-6", x: 2524, y: 600, w: 52, h: 14, shakeSec: 0.7, fallSec: 0.45, respawnSec: 1.7 },
    { id: "fall-switch-8", x: 2484, y: 512, w: 52, h: 14, shakeSec: 0.7, fallSec: 0.45, respawnSec: 1.7 },
  ],
  trapPlatforms: [
    // Split-Column Heavy Drop Trapdoor (Hamsy crosses safely; heavy Foxy drops to Lower Buttress)
    { id: "trap-split-1", kind: "heavy_drop", x: 900, y: 1000, w: 60, h: 16, openDelaySec: 0.18, resetSec: 2.2 },
    // Zone 1 Kinetic Riser
    { id: "flip-riser-2", kind: "timed_flip", x: 700, y: 1088, w: 52, h: 14, solidSec: 2.8, openSec: 0.9, phaseSec: 0 },
    // Zone 2 Inner Gear-Flue Bridge
    { id: "flip-flue-2", kind: "timed_flip", x: 1516, y: 786, w: 54, h: 14, solidSec: 2.8, openSec: 0.9, phaseSec: 0.6 },
    // Zone 2 Outer Buttress Ascent
    { id: "flip-buttress-2", kind: "timed_flip", x: 1762, y: 1126, w: 50, h: 14, solidSec: 2.8, openSec: 0.9, phaseSec: 0.3 },
    { id: "flip-buttress-5", kind: "timed_flip", x: 2098, y: 952, w: 50, h: 14, solidSec: 2.8, openSec: 0.9, phaseSec: 1.1 },
    // Zone 3 Living Belfry Switchback (odd steps, 176px vertical clearance above same-takeoff)
    { id: "flip-switch-1", kind: "timed_flip", x: 2586, y: 820, w: 52, h: 14, solidSec: 2.8, openSec: 0.9, phaseSec: 0.2 },
    { id: "flip-switch-3", kind: "timed_flip", x: 2420, y: 732, w: 52, h: 14, solidSec: 2.8, openSec: 0.9, phaseSec: 0.9 },
    { id: "flip-switch-5", kind: "timed_flip", x: 2586, y: 644, w: 52, h: 14, solidSec: 2.8, openSec: 0.9, phaseSec: 0.4 },
    { id: "flip-switch-7", kind: "timed_flip", x: 2420, y: 556, w: 52, h: 14, solidSec: 2.8, openSec: 0.9, phaseSec: 1.2 },
    { id: "flip-switch-9", kind: "timed_flip", x: 2580, y: 468, w: 52, h: 14, solidSec: 2.8, openSec: 0.9, phaseSec: 0.7 },
  ],
};

export const ACT1_STAGE_5_LEVEL: LevelDef = {
  id: "act1-5",
  title: "ACT 1-5 · GRAND BELFRY ASCENT",
  themeId: COURTYARD_THEME_ID,
  worldWidth: 3120,
  worldHeight: 1360,
  jetpackUnlocked: true,
  puzzleFlow: [
    {
      id: "1-5-block-1-foundry",
      name: "Bell-Foundry Rolling Logs & Kinetic Riser",
      zoneX: [20, 900],
      foxyExclusiveRole: "Shadow Dash [Shift] or leap over rolling timber logs and ascend the falling-rung & flip-trap riser",
      hamsyExclusiveRole: "Duck into 26px floor trenches to let timber logs roll overhead and climb the riser to Checkpoint 2",
      exactSolution: "Cross rolling foundry floor using trenches/jumps -> reach Checkpoint 1 -> climb alternating falling/flip rungs to Split Threshold",
      softlockGuard: "Rolling logs despawn at x=190 clear of spawn slab; Checkpoint 1 sits safely past spawner",
    },
    {
      id: "1-5-block-2-heavy-split",
      name: "Heavy-Drop Split & Lower Gear-Flue Gate",
      zoneX: [900, 1320],
      foxyExclusiveRole: "Trigger heavy_drop trapdoor onto Lower Buttress, step on P1 Plate 1 to open Gate 1, then Shadow Dash 140px chasm",
      hamsyExclusiveRole: "Cross heavy_drop safely, roll 26px Vent 1, pass Gate 1, Nut-Jetpack past Swoop-Bird 1, and crank Valve 1 for Bird-Anchor 1",
      exactSolution: "Foxy drops via heavy_drop and holds Plate 1 -> Hamsy passes Gate 1, grabs Fuel Nut 1, boosts to Tier 2, and turns Valve 1",
      softlockGuard: "Sealed stone column above Vent 1 keeps Foxy on Lower Buttress; Checkpoint 2 sits right before split trapdoor",
    },
    {
      id: "1-5-block-3-buttress-bird",
      name: "Bobbing Bird-Anchor & Upper Gear-Flue",
      zoneX: [1320, 1740],
      foxyExclusiveRole: "Swing across the 260px thorn chasm using the Bobbing Bird-Anchor unlocked by Hamsy",
      hamsyExclusiveRole: "Roll 26px Vent 2 and cross the falling/timed-flip flue bridge onto Tier 3",
      exactSolution: "Hamsy vents and crosses flue rungs to Tier 3 -> Foxy swings across 260px chasm via Bobbing Bird-Anchor",
      softlockGuard: "260px chasm cannot be bypassed by Shadow Dash; thorn hazards respawn heroes cleanly at Checkpoint 2",
    },
    {
      id: "1-5-block-4-reunion",
      name: "Crow Sentry Plate, Flue Gate 2 & Reunion Ascent",
      zoneX: [1740, 2280],
      foxyExclusiveRole: "Climb falling/flip rungs to Mid-Buttress, distract Crow Sentry 1 with Decoy [F], hold P1 Plate 2, then climb to Reunion Terrace",
      hamsyExclusiveRole: "Roll 26px Vent 3, cross Gate 2, crank Lever 2 to extend Reunion Gear Bridge, and drop onto Checkpoint 3 Terrace",
      exactSolution: "Foxy decoys Crow Sentry 1 and holds Plate 2 -> Hamsy passes Gate 2 and extends Reunion Bridge -> Foxy climbs to Checkpoint 3",
      softlockGuard: "Reunion Gear Bridge spans clear overhead of Foxy's final climb with >=128px vertical clearance",
    },
    {
      id: "1-5-block-5-switchback",
      name: "Living Belfry Switchback Climb",
      zoneX: [2280, 2660],
      foxyExclusiveRole: "Drop Clockwork Decoys [F] to pause Vertical Swoop-Birds guarding the 9-rung switchback shaft",
      hamsyExclusiveRole: "Ascend the 44px-step staggered falling/flip timber switchback to Summit Landing",
      exactSolution: "Decoy vertical swoop-birds and ascend staggered 4-step-cycle switchback rungs to Checkpoint 4 Summit",
      softlockGuard: "176px vertical clearance between same-takeoff rungs prevents head-bonks; shaft floor catches missed jumps",
    },
    {
      id: "1-5-block-6-summit",
      name: "Nut-Jetpack Summit Lock & Bird-Anchor Vault",
      zoneX: [2660, 3120],
      foxyExclusiveRole: "Swing across the 208px uphill Bird-Anchor chasm, decoy Crow Sentry 2, and hold Summit P1 Plate to extend Summit Bridge",
      hamsyExclusiveRole: "Grab Fuel Acorn Nut 2, Nut-Jetpack to the high Summit Lock to wake Bird-Anchor 2, then cross Summit Bridge to Exit",
      exactSolution: "Hamsy Nut-Jetpacks to Summit Lever -> wakes Bird-Anchor 2 -> Foxy swings 208px chasm and holds Summit Plate -> Hamsy crosses to Twin-Key Exit",
      softlockGuard: "208px uphill chasm blocks Shadow Dash bypass; Fuel Nut regrows after Hamsy lands empty",
    },
  ],
  spawnFoxy: { x: 44, y: 1120 },
  spawnHamsy: { x: 94, y: 1150 },
  platforms: [
    // World boundary walls & ceiling
    { x: 0, y: 0, w: 20, h: 1360, kind: "stone" },
    { x: 3100, y: 0, w: 20, h: 1360, kind: "stone" },
    { x: 0, y: 0, w: 3120, h: 20, kind: "stone" },

    // --- ZONE 1 (x=20..900): Bell-Foundry Courtyard with 26px Rolling Log Trenches ---
    { x: 20, y: 1176, w: 280, h: 184, kind: "mossy" },
    { x: 300, y: 1202, w: 64, h: 158, kind: "mossy" },
    { x: 364, y: 1176, w: 76, h: 184, kind: "mossy" },
    { x: 440, y: 1202, w: 64, h: 158, kind: "mossy" },
    { x: 504, y: 1176, w: 112, h: 184, kind: "mossy" },
    // Split Threshold Deck (after Zone 1 kinetic riser)
    { x: 832, y: 1000, w: 68, h: 24, kind: "mossy" },
    { x: 860, y: 1024, w: 40, h: 336, kind: "mossy" },

    // --- ZONE 2 UPPER TRACK (Hamsy's Inner Gear-Flue, x=960..2180) ---
    // Tier 1 (y=1000): Entry + 26px Vent 1 + Gate 1 + Fuel Nut 1 Launch Deck
    { x: 960, y: 1000, w: 260, h: 24, kind: "mossy" },
    { x: 980, y: 850, w: 72, h: 124, kind: "tunnel_roof" },
    { x: 980, y: 20, w: 72, h: 830, kind: "stone" },
    { x: 1120, y: 20, w: 16, h: 908, kind: "stone" },

    // Tier 2 (y=860): Valve 1 + 26px Vent 2
    { x: 1228, y: 860, w: 200, h: 22, kind: "mossy" },
    { x: 1328, y: 710, w: 72, h: 124, kind: "tunnel_roof" },
    { x: 1328, y: 20, w: 72, h: 690, kind: "stone" },

    // Tier 3 (y=760): 26px Vent 3 + Gate 2 + Valve 2 + Exit Gate + Bridge Landing
    { x: 1662, y: 760, w: 406, h: 22, kind: "mossy" },
    { x: 1830, y: 610, w: 54, h: 124, kind: "tunnel_roof" },
    { x: 1830, y: 20, w: 54, h: 590, kind: "stone" },
    { x: 1968, y: 20, w: 16, h: 668, kind: "stone" },
    { x: 2036, y: 20, w: 16, h: 668, kind: "stone" },
    // Hanging belfry arch pillar over Buttress Ledge 3 (guides Bird-Rope 1 cleanly onto Ledge 3)
    { x: 1664, y: 782, w: 20, h: 308, kind: "stone" },

    // --- ZONE 2 LOWER TRACK (Foxy's Outer Belfry Buttress, x=900..2228) ---
    { x: 900, y: 1240, w: 164, h: 120, kind: "mossy" },
    { x: 1204, y: 1230, w: 120, h: 130, kind: "mossy" },
    { x: 1584, y: 1210, w: 100, h: 150, kind: "mossy" },
    { x: 1890, y: 1040, w: 130, h: 20, kind: "mossy" },

    // --- ZONE 3 (x=2228..3100): Reunion Terrace, Switchback Shaft & Summit Vault ---
    { x: 2228, y: 864, w: 336, h: 24, kind: "mossy" },
    { x: 2260, y: 888, w: 304, h: 472, kind: "mossy" },
    { x: 2564, y: 908, w: 88, h: 452, kind: "mossy" },
    // Summit Landing + Nut-Jetpack High Lock Alcove
    { x: 2652, y: 424, w: 120, h: 22, kind: "mossy" },
    { x: 2684, y: 446, w: 88, h: 914, kind: "mossy" },
    { x: 2560, y: 248, w: 108, h: 20, kind: "mossy" },
    // Summit Exit Vault (208px uphill chasm across x=2772..2980)
    { x: 2980, y: 392, w: 120, h: 968, kind: "mossy" },
  ],
  gearBridges: [
    {
      id: "bridge-reunite",
      x: 2068,
      y: 760,
      w: 132,
      h: 18,
      controlledBy: ["valve-belfry-2"],
      defaultExtended: false,
    },
    {
      id: "bridge-summit-1",
      x: 2772,
      y: 416,
      w: 208,
      h: 18,
      controlledBy: ["plate-foxy-summit"],
      defaultExtended: false,
    },
  ],
  brassGates: [
    {
      id: "gate-belfry-1",
      x: 1120,
      y: 928,
      w: 16,
      h: 72,
      controlledBy: ["plate-foxy-1"],
    },
    {
      id: "gate-belfry-2",
      x: 1968,
      y: 688,
      w: 16,
      h: 72,
      controlledBy: ["plate-foxy-2"],
    },
    {
      id: "gate-reunite-exit",
      x: 2036,
      y: 688,
      w: 16,
      h: 72,
      controlledBy: ["valve-belfry-2"],
    },
  ],
  valves: [
    { id: "valve-belfry-1", x: 1284, y: 860, kind: "valve", label: "BIRD ANCHOR 1" },
    { id: "valve-belfry-2", x: 2012, y: 760, kind: "lever", label: "REUNION BRIDGE" },
    { id: "valve-summit-1", x: 2596, y: 248, kind: "lever", label: "SUMMIT BIRD" },
  ],
  plates: [
    { id: "plate-foxy-1", x: 996, y: 1232, w: 48, h: 8, weightRule: "foxy" },
    { id: "plate-foxy-2", x: 1912, y: 1032, w: 48, h: 8, weightRule: "foxy" },
    { id: "plate-foxy-summit", x: 2992, y: 384, w: 40, h: 8, weightRule: "foxy" },
  ],
  birdRopes: [
    {
      id: "rope-belfry-1",
      x: 1454,
      y: 1056,
      ropeLength: 158,
      unlockedBy: ["valve-belfry-1"],
    },
    {
      id: "rope-summit-2",
      x: 2876,
      y: 246,
      ropeLength: 158,
      unlockedBy: ["valve-summit-1"],
    },
  ],
  hazards: [
    { id: "thorns-buttress-1", x: 1064, y: 1330, w: 140, h: 30, kind: "thorns" },
    { id: "thorns-buttress-2", x: 1324, y: 1330, w: 260, h: 30, kind: "thorns" },
  ],
  sentries: [
    {
      id: "crow-belfry-1",
      x: 1955,
      y: 908,
      minX: 1898,
      maxX: 2012,
      speed: 64,
      visionRange: 200,
      visionHeight: 140,
    },
    {
      id: "crow-summit-2",
      x: 3035,
      y: 258,
      minX: 2988,
      maxX: 3082,
      speed: 62,
      visionRange: 190,
      visionHeight: 145,
    },
  ],
  sunseeds: [
    { id: "1-5-a", x: 472, y: 1184 },
    { id: "1-5-b", x: 1264, y: 1172 },
    { id: "1-5-c", x: 1454, y: 1146 },
    { id: "1-5-d", x: 1543, y: 744 },
    { id: "1-5-e", x: 2446, y: 696 },
    { id: "1-5-f", x: 2628, y: 212 },
  ],
  fuelNuts: [
    { id: "nut-flue-1", x: 1176, y: 984 },
    { id: "nut-summit-1", x: 2720, y: 408 },
  ],
  checkpoints: [
    { id: "cp-1-5-foundry", x: 594, y: 1176 },
    { id: "cp-1-5-split", x: 866, y: 1000 },
    { id: "cp-1-5-reunion", x: 2280, y: 864 },
    { id: "cp-1-5-summit", x: 2678, y: 424 },
  ],
  exitGate: { x: 3040, y: 324, w: 56, h: 68 },
  hints: [
    { x: 332, y: 1126, text: "HAMSY: Drop into 26px floor trenches! · FOXY: [Shift] Dash logs!" },
    { x: 928, y: 952, text: "HEAVY DROP TRAPDOOR -> Foxy drops below; Hamsy vents above!" },
    { x: 1955, y: 986, text: "CROW WATCHER! Foxy: Drop Decoy [F] -> Hold P1 Plate for Hamsy!" },
    { x: 2530, y: 804, text: "LIVING SWITCHBACK -> Decoy Swoop-Birds [F] & time flip-traps!" },
    { x: 2714, y: 374, text: "HAMSY: Nut-Jetpack to Summit Lever! · FOXY: Swing Bird-Anchor!" },
  ],
  banter: [
    {
      id: "b5-1",
      speaker: "foxy",
      text: "Timber logs rolling down the foundry deck! Duck into those floor trenches, Hamsy!",
      triggerX: 110,
    },
    {
      id: "b5-2",
      speaker: "hamsy",
      text: "Whoa—this heavy brass grate buckled under your paws! Hold the lower plates while I climb the gear-flue!",
      triggerX: 930,
    },
    {
      id: "b5-3",
      speaker: "corvus",
      text: "CAW! Split up inside my Grand Belfry? My Crow Sentries will spot you on the buttress!",
      triggerX: 1760,
    },
    {
      id: "b5-4",
      speaker: "foxy",
      text: "Reunited at the belfry terrace! Time these flip-traps and falling rungs straight up the spire!",
      triggerX: 2280,
    },
    {
      id: "b5-5",
      speaker: "hamsy",
      text: "One last Nut-Jetpack burst to wake the summit bird—then swing over and extend the bridge!",
      triggerX: 2660,
    },
  ],
  pluginProps: {
    kinetics: STAGE_5_KINETICS,
  },
};

export const ACT1_STAGE_5_MODULE: StageModule = {
  id: "act1-5",
  worldId: "act1_courtyard",
  title: "1-5 Belfry Ascent",
  shortLabel: "1-5",
  difficulty: "hard",
  source: {
    kind: "handcrafted",
    level: ACT1_STAGE_5_LEVEL,
  },
};
