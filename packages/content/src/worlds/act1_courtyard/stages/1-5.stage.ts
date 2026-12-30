import type { StageModule } from "@hamsy/engine";
import type { KineticsPluginProps } from "../../../props/dynamic_kinetics.plugin.js";
import type { LevelDef } from "@hamsy/engine";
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
      baseY: 940,
      amp: 36,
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
      x: 2618,
      baseY: 644,
      amp: 32,
      freq: 1.9,
      phase: 0,
    },
    {
      id: "bird-switch-2",
      kind: "hazard",
      x: 2476,
      baseY: 484,
      amp: 30,
      freq: 2.1,
      phase: 1.5,
    },
  ],
  fallingBlocks: [
    // Zone 1 Kinetic Riser (separated by permanent static stone rest plate at y=1088)
    { id: "fall-riser-1", x: 622, y: 1132, w: 56, h: 14, shakeSec: 0.95, fallSec: 0.45, respawnSec: 1.8 },
    { id: "fall-riser-3", x: 762, y: 1044, w: 56, h: 14, shakeSec: 0.95, fallSec: 0.45, respawnSec: 1.8 },
    // Zone 2 Inner Gear-Flue Bridge (separated by permanent static stone rest plate at y=786)
    { id: "fall-flue-1", x: 1440, y: 822, w: 56, h: 14, shakeSec: 0.95, fallSec: 0.45, respawnSec: 1.8 },
    { id: "fall-flue-3", x: 1588, y: 760, w: 56, h: 14, shakeSec: 0.95, fallSec: 0.45, respawnSec: 1.8 },
    // Zone 2 Outer Buttress Ascent (separated by permanent static stone rest plates at y=1125 & y=952)
    { id: "fall-buttress-1", x: 1702, y: 1168, w: 56, h: 14, shakeSec: 0.95, fallSec: 0.45, respawnSec: 1.8 },
    { id: "fall-buttress-3", x: 1830, y: 1082, w: 56, h: 14, shakeSec: 0.95, fallSec: 0.45, respawnSec: 1.8 },
    { id: "fall-buttress-4", x: 2020, y: 996, w: 56, h: 14, shakeSec: 0.95, fallSec: 0.45, respawnSec: 1.8 },
    { id: "fall-buttress-6", x: 2158, y: 908, w: 56, h: 14, shakeSec: 0.95, fallSec: 0.45, respawnSec: 1.8 },
    // Zone 3 Living Belfry Switchback (each kinetic rung sits between non-overlapping permanent static stone rest plates)
    { id: "fall-switch-2", x: 2512, y: 784, w: 70, h: 14, shakeSec: 0.95, fallSec: 0.45, respawnSec: 1.8 },
    { id: "fall-switch-6", x: 2734, y: 618, w: 70, h: 14, shakeSec: 0.95, fallSec: 0.45, respawnSec: 1.8 },
    { id: "fall-switch-10", x: 2512, y: 450, w: 70, h: 14, shakeSec: 0.95, fallSec: 0.45, respawnSec: 1.8 },
  ],
  trapPlatforms: [
    // Split-Column Heavy Drop Trapdoor (Hamsy crosses safely; heavy Foxy drops to Lower Buttress)
    { id: "trap-split-1", kind: "heavy_drop", x: 900, y: 1000, w: 54, h: 16, openDelaySec: 0.18, resetSec: 2.2 },
    // Zone 3 Living Belfry Switchback timed flips (each sits between non-overlapping permanent static stone rest plates)
    { id: "flip-switch-4", kind: "timed_flip", x: 2796, y: 702, w: 70, h: 14, solidSec: 2.8, openSec: 1.0, phaseSec: 1.4 },
    { id: "flip-switch-8", kind: "timed_flip", x: 2450, y: 534, w: 70, h: 14, solidSec: 2.8, openSec: 1.0, phaseSec: 0.4 },
  ],
};

export const ACT1_STAGE_5_LEVEL: LevelDef = {
  id: "act1-5",
  title: "ACT 1-5 · GRAND BELFRY ASCENT",
  themeId: COURTYARD_THEME_ID,
  worldWidth: 3200,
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
      zoneX: [2280, 2736],
      foxyExclusiveRole: "Drop Clockwork Decoys [F] to pause Vertical Swoop-Birds guarding the 11-rung switchback shaft",
      hamsyExclusiveRole: "Ascend the 40px-step staggered falling/flip timber switchback to Summit Landing",
      exactSolution: "Decoy vertical swoop-birds and ascend staggered 4-column switchback rungs to Checkpoint 4 Summit",
      softlockGuard: "146px vertical headroom above every rung prevents head-bonks; 904px shaft floor catches missed jumps cleanly",
    },
    {
      id: "1-5-block-6-summit",
      name: "Chained Bird-Wire + Head-Stand Nut-Jetpack Summit Vault",
      zoneX: [2420, 3200],
      foxyExclusiveRole:
        "Swing Bird-Wire #1 [E] from Summit Landing up 92px onto Mid-Perch, Fox Toss / head-stand Hamsy onto the Launch Lip, then after the Summit Lever wakes Bird-Wire #2, chain-swing Bird-Wire #2 across the 328px chasm to Exit Vault and hold Summit P1 Plate",
      hamsyExclusiveRole:
        "Grab Fuel Acorn Nut #1, Nut-Jetpack 92px to Mid-Perch, mount Foxy's head (+52px head-stand boost) / Fox Toss onto the 72px Launch Lip, grab Fuel Acorn Nut #2, chain-fire a second Nut-Jetpack 172px to the Summit Lock Vault (244px above Mid-Perch floor — unreachable from the floor alone), crank the Summit Lever to wake Bird-Wire #2, drop back to Mid-Perch, and cross the Summit Bridge to Exit",
      exactSolution:
        "Hamsy Nut-Jetpacks to Mid-Perch -> Foxy swings Bird-Wire #1 to Mid-Perch and Fox Tosses Hamsy up to the Launch Lip -> Hamsy collects Nut #2 and fires Nut-Jetpack #2 to Summit Lock Vault -> cranks Summit Lever (wakes Bird-Wire #2) -> drops to Mid-Perch -> Foxy chain-swings Bird-Wire #2 to Exit Vault, holds Summit Plate -> Hamsy crosses Summit Bridge -> both reach Twin-Key Exit",
      softlockGuard:
        "328px chasm exceeds Shadow Dash reach; Mid-Perch sits 92px above Summit Landing (beyond Foxy jump) so Bird-Wire #1 is mandatory and wakes Bird-Wire #2; Launch Lip sits 72px above Mid-Perch (beyond Hamsy jump) while Summit Lock Vault is 244px above Mid-Perch floor (beyond the 235.75px solo Jetpack cap); Fuel Nuts regrow cleanly",
    },
  ],
  spawnFoxy: { x: 44, y: 1120 },
  spawnHamsy: { x: 94, y: 1150 },
  platforms: [
    // World boundary walls & ceiling
    { x: 0, y: 0, w: 20, h: 1360, kind: "stone" },
    { x: 3180, y: 0, w: 20, h: 1360, kind: "stone" },
    { x: 0, y: 0, w: 3200, h: 20, kind: "stone" },

    // --- ZONE 1 (x=20..900): Bell-Foundry Courtyard with 26px Rolling Log Trenches ---
    { x: 20, y: 1176, w: 280, h: 184, kind: "mossy" },
    { x: 300, y: 1202, w: 64, h: 158, kind: "mossy" },
    { x: 364, y: 1176, w: 76, h: 184, kind: "mossy" },
    { x: 440, y: 1202, w: 64, h: 158, kind: "mossy" },
    { x: 504, y: 1176, w: 112, h: 184, kind: "mossy" },
    // Permanent static stone rest plate in Zone 1 Riser
    { x: 688, y: 1088, w: 68, h: 16, kind: "stone" },
    // Split Threshold Deck (after Zone 1 kinetic riser)
    { x: 832, y: 1000, w: 68, h: 24, kind: "mossy" },
    { x: 860, y: 1024, w: 40, h: 336, kind: "mossy" },

    // --- ZONE 2 UPPER TRACK (Hamsy's Inner Gear-Flue, x=954..2180) ---
    // Tier 1 (y=1000): Entry + 26px Vent 1 + Gate 1 + Fuel Nut 1 Launch Deck
    { x: 954, y: 1000, w: 266, h: 24, kind: "mossy" },
    { x: 980, y: 850, w: 72, h: 124, kind: "tunnel_roof" },
    { x: 980, y: 20, w: 72, h: 830, kind: "stone" },
    { x: 1120, y: 20, w: 16, h: 908, kind: "stone" },

    // Tier 2 (y=860): Valve 1 + 26px Vent 2 + permanent static flue rest plate
    { x: 1228, y: 860, w: 200, h: 22, kind: "mossy" },
    { x: 1506, y: 786, w: 72, h: 16, kind: "stone" },
    { x: 1328, y: 710, w: 72, h: 124, kind: "tunnel_roof" },
    { x: 1328, y: 20, w: 72, h: 690, kind: "stone" },

    // Tier 3 (y=760): 26px Vent 3 + Gate 2 + Valve 2 + Exit Gate + Bridge Landing
    { x: 1662, y: 760, w: 406, h: 22, kind: "mossy" },
    { x: 1830, y: 610, w: 54, h: 124, kind: "tunnel_roof" },
    { x: 1830, y: 20, w: 54, h: 590, kind: "stone" },
    { x: 1968, y: 20, w: 16, h: 668, kind: "stone" },
    { x: 2036, y: 20, w: 16, h: 668, kind: "stone" },
    // Hanging belfry arch pillar over Buttress Ledge 3 (flush with Tier 3 left edge x=1662, 142px vertical clearance)
    { x: 1662, y: 782, w: 20, h: 286, kind: "stone" },

    // --- ZONE 2 LOWER TRACK (Foxy's Outer Belfry Buttress, x=900..2220) ---
    { x: 900, y: 1240, w: 164, h: 120, kind: "mossy" },
    // Ledge 2 tiered terrace + decoy perch within <=240px of bird-flue-1 (1212, 940)
    { x: 1184, y: 1220, w: 66, h: 140, kind: "mossy" },
    { x: 1250, y: 1156, w: 74, h: 204, kind: "mossy" },
    { x: 1584, y: 1210, w: 98, h: 150, kind: "mossy" },
    // Permanent static stone rest plates on Outer Buttress climbs
    { x: 1762, y: 1125, w: 64, h: 16, kind: "stone" },
    { x: 1890, y: 1040, w: 130, h: 20, kind: "mossy" },
    { x: 2084, y: 952, w: 68, h: 16, kind: "stone" },

    // --- ZONE 3 (x=2220..3180): Reunion Terrace, Stable-Plate Switchback Shaft & Summit Vault ---
    { x: 2220, y: 864, w: 118, h: 24, kind: "mossy" },
    { x: 2250, y: 888, w: 88, h: 472, kind: "mossy" },
    { x: 2338, y: 904, w: 600, h: 456, kind: "mossy" },
    // Permanent static stone rest plates at every switchback turn (non-overlapping columns, maxUnstableVerticalChain <= 1)
    { x: 2354, y: 824, w: 84, h: 16, kind: "stone" },
    { x: 2642, y: 744, w: 84, h: 16, kind: "stone" },
    { x: 2874, y: 660, w: 86, h: 16, kind: "stone" },
    { x: 2576, y: 576, w: 84, h: 16, kind: "stone" },
    { x: 2354, y: 492, w: 84, h: 16, kind: "stone" },
    { x: 2648, y: 412, w: 84, h: 16, kind: "stone" },
    // Summit Landing (84px wide deck 92px BELOW the switchback rest at y=412; 184px below Mid-Perch -> beyond Fox Toss 174px cap, so Hamsy must Nut-Jetpack #1 while Foxy uses Bird-Wire #1)
    { x: 2804, y: 504, w: 84, h: 22, kind: "mossy" },
    // Mid-Perch floor (108px above plat-40, right edge 2696 clears plat-40 takeoff edge 2702..2732)
    { x: 2540, y: 304, w: 156, h: 16, kind: "stone" },
    // 56px Launch Lip above Mid-Perch floor (beyond Hamsy jump; reached via Foxy head-stand +52px / Fox Toss)
    { x: 2556, y: 248, w: 80, h: 56, kind: "stone" },
    // Summit Lock Vault (172px above Launch Lip; 228px above Mid-Perch floor; 32px clean ascent gap)
    { x: 2380, y: 76, w: 144, h: 20, kind: "stone" },
    // Summit Exit Vault (328px chasm across x=2752..3080, crossed via chained Bird-Wire #2 + Summit Bridge)
    { x: 3080, y: 392, w: 100, h: 968, kind: "mossy" },
  ],
  gearBridges: [
    {
      id: "bridge-reunite",
      x: 2068,
      y: 760,
      w: 152,
      h: 18,
      controlledBy: ["valve-belfry-2"],
      defaultExtended: false,
    },
    {
      id: "bridge-summit-1",
      x: 2760,
      y: 404,
      w: 320,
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
    { id: "valve-summit-1", x: 2456, y: 76, kind: "lever", label: "SUMMIT BIRD 2" },
  ],
  plates: [
    { id: "plate-foxy-1", x: 996, y: 1232, w: 48, h: 8, weightRule: "foxy" },
    { id: "plate-foxy-2", x: 1912, y: 1032, w: 48, h: 8, weightRule: "foxy" },
    { id: "plate-foxy-summit", x: 3090, y: 384, w: 40, h: 8, weightRule: "foxy" },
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
      x: 2792,
      y: 228,
      ropeLength: 145,
      unlockedBy: ["valve-summit-1"],
    },
    {
      id: "rope-summit-3",
      x: 2926,
      y: 252,
      ropeLength: 180,
      unlockedBy: ["valve-summit-1"],
    },
  ],
  hazards: [
    { id: "thorns-buttress-1", x: 1064, y: 1330, w: 120, h: 30, kind: "thorns" },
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
      x: 3125,
      y: 258,
      minX: 3086,
      maxX: 3168,
      speed: 62,
      visionRange: 190,
      visionHeight: 145,
    },
  ],
  sunseeds: [
    { id: "1-5-a", x: 472, y: 1184 },
    { id: "1-5-b", x: 1280, y: 1124 },
    { id: "1-5-c", x: 1454, y: 1146 },
    { id: "1-5-d", x: 1543, y: 744 },
    { id: "1-5-e", x: 2460, y: 676 },
    { id: "1-5-f", x: 2712, y: 212 },
  ],
  fuelNuts: [
    { id: "nut-flue-1", x: 1176, y: 984 },
    { id: "nut-summit-1", x: 2846, y: 486 },
    { id: "nut-summit-2", x: 2596, y: 230 },
  ],
  checkpoints: [
    { id: "cp-1-5-foundry", x: 594, y: 1176 },
    { id: "cp-1-5-split", x: 866, y: 1000 },
    { id: "cp-1-5-reunion", x: 2280, y: 864 },
    { id: "cp-1-5-summit", x: 2690, y: 412 },
  ],
  exitGate: { x: 3132, y: 324, w: 40, h: 68 },
  hints: [
    { x: 332, y: 1126, text: "HAMSY: Drop into 26px floor trenches! · FOXY: [Shift] Dash logs!" },
    { x: 928, y: 952, text: "HEAVY DROP TRAPDOOR -> Foxy drops below; Hamsy vents above!" },
    { x: 1955, y: 986, text: "CROW WATCHER! Foxy: Drop Decoy [F] -> Hold P1 Plate for Hamsy!" },
    { x: 2460, y: 804, text: "LIVING SWITCHBACK -> Decoy Swoop-Birds [F] & time flip-traps!" },
    { x: 2740, y: 478, text: "HAMSY: Drop to lower Summit Landing -> grab Nut #1 -> Jetpack 184px to Mid-Perch! · FOXY: Swing Bird-Wire #1 from the switchback rest to Mid-Perch, then Fox Toss / Head-Stand Hamsy onto the Launch Lip!" },
    { x: 2588, y: 304, text: "CHAIN COMBO: Head-Stand / Fox Toss to Lip -> Nut #2 -> Jetpack to Summit Lever (unreachable from floor alone)!" },
    { x: 3000, y: 350, text: "FOXY: Chain-swing Bird-Wire #2 to Exit Vault & hold P1 Plate so Hamsy can cross the Summit Bridge!" },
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
      triggerX: 2744,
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
