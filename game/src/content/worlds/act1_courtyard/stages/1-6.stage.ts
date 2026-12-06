import type { StageModule } from "../../../schema.js";
import type { KineticsPluginProps } from "../../../../props/dynamic_kinetics.plugin.js";
import type { LevelDef } from "../../../../types.js";
import { COURTYARD_THEME_ID } from "../courtyard.theme.js";

const ACT1_STAGE_6_KINETICS: KineticsPluginProps = {
  rollingLogs: [
    {
      id: "logs-cargo-deck",
      spawnX: 684,
      despawnX: 200,
      deckY: 1160,
      vx: -145,
      diameter: 36,
      intervalSec: 3.3,
      phaseSec: 1.5,
      shelters: [
        { x: 300, w: 56, floorY: 1186 },
        { x: 490, w: 56, floorY: 1186 },
      ],
    },
    {
      id: "logs-lower-gantry",
      spawnX: 1810,
      despawnX: 1580,
      deckY: 1040,
      vx: -145,
      diameter: 36,
      intervalSec: 3.1,
      phaseSec: 1.0,
    },
  ],
  verticalBirds: [
    {
      id: "vb-tower-1",
      kind: "hazard",
      x: 1216,
      baseY: 896,
      amp: 20,
      freq: 1.9,
      phase: 0,
    },
    {
      id: "vb-tower-anchor",
      kind: "anchor_bob",
      x: 1275,
      baseY: 470,
      amp: 18,
      freq: 1.5,
      phase: 0.4,
      ropeId: "rope-tower",
    },
    {
      id: "vb-rigging-1",
      kind: "hazard",
      x: 2107,
      baseY: 482,
      amp: 34,
      freq: 2.0,
      phase: 0.8,
    },
    {
      id: "vb-skydock-chasm",
      kind: "anchor_bob",
      x: 2340,
      baseY: 850,
      amp: 20,
      freq: 1.5,
      phase: 0,
      ropeId: "rope-skydock-chasm",
    },
    {
      id: "vb-descent-1",
      kind: "hazard",
      x: 3372,
      baseY: 850,
      amp: 45,
      freq: 1.9,
      phase: 0.5,
    },
    {
      id: "vb-descent-2",
      kind: "hazard",
      x: 3705,
      baseY: 1110,
      amp: 42,
      freq: 2.1,
      phase: 1.2,
    },
  ],
  fallingBlocks: [
    {
      id: "fb-tower-1",
      x: 1182,
      y: 1116,
      w: 68,
      h: 18,
      shakeSec: 0.5,
      fallSec: 0.45,
      respawnSec: 2.0,
    },
    {
      id: "fb-tower-2",
      x: 1256,
      y: 984,
      w: 68,
      h: 18,
      shakeSec: 0.5,
      fallSec: 0.45,
      respawnSec: 2.0,
    },
    {
      id: "fb-tower-3",
      x: 1182,
      y: 844,
      w: 68,
      h: 18,
      shakeSec: 0.5,
      fallSec: 0.45,
      respawnSec: 2.0,
    },
    {
      id: "fb-rigging-1",
      x: 1785,
      y: 520,
      w: 64,
      h: 18,
      shakeSec: 0.55,
      fallSec: 0.45,
      respawnSec: 2.0,
    },
    {
      id: "fb-rigging-2",
      x: 2075,
      y: 520,
      w: 64,
      h: 18,
      shakeSec: 0.55,
      fallSec: 0.45,
      respawnSec: 2.0,
    },
  ],
  trapPlatforms: [
    {
      id: "tf-tower-1",
      kind: "timed_flip",
      x: 1286,
      y: 1072,
      w: 68,
      h: 16,
      solidSec: 2.8,
      openSec: 1.0,
      phaseSec: 0,
    },
    {
      id: "tf-tower-2",
      kind: "timed_flip",
      x: 1168,
      y: 940,
      w: 68,
      h: 16,
      solidSec: 2.8,
      openSec: 1.0,
      phaseSec: 1.4,
    },
    {
      id: "tf-tower-3",
      kind: "timed_flip",
      x: 1276,
      y: 796,
      w: 68,
      h: 16,
      solidSec: 2.8,
      openSec: 1.0,
      phaseSec: 0.7,
    },
    {
      id: "trap-split-drop",
      kind: "heavy_drop",
      x: 1500,
      y: 520,
      w: 100,
      h: 16,
      openDelaySec: 0.16,
      resetSec: 2.0,
    },
    {
      id: "tf-descent-1",
      kind: "timed_flip",
      x: 3170,
      y: 868,
      w: 68,
      h: 16,
      solidSec: 2.6,
      openSec: 1.1,
      phaseSec: 0,
    },
    {
      id: "tf-descent-2",
      kind: "timed_flip",
      x: 3390,
      y: 930,
      w: 72,
      h: 16,
      solidSec: 2.6,
      openSec: 1.1,
      phaseSec: 1.2,
    },
    {
      id: "tf-descent-3",
      kind: "timed_flip",
      x: 3405,
      y: 1110,
      w: 72,
      h: 16,
      solidSec: 2.6,
      openSec: 1.1,
      phaseSec: 0.6,
    },
  ],
};

export const ACT1_STAGE_6_LEVEL: LevelDef = {
  id: "act1-6",
  title: "ACT 1-6 · CORVUS SKY-DOCK ESCAPE",
  themeId: COURTYARD_THEME_ID,
  worldWidth: 3920,
  worldHeight: 1320,
  jetpackUnlocked: true,
  puzzleFlow: [
    {
      id: "cargo-deck-toss",
      name: "Sky-Dock Cargo Loading Deck",
      zoneX: [20, 980],
      foxyExclusiveRole:
        "Leap and Shadow-Dash over rolling cargo logs along the lower loading deck, then Fox Toss Hamsy up onto the overhead Crane Loft.",
      hamsyExclusiveRole:
        "Duck into 26px recessed floor trenches as logs roll overhead, ride Foxy's Fox Toss to the Crane Loft, and crank v-deck-gate to extend the Cargo Gear Bridge.",
      exactSolution:
        "Hamsy shelters in the two 26px floor trenches while Foxy leaps rolling logs; Foxy Fox-Tosses Hamsy onto the Crane Loft (y=1030) to crank v-deck-gate, extending b-deck-gap across the 260px Cargo Bay pit.",
      softlockGuard:
        "Rolling logs despawn well right of spawn (x=200); Hamsy drops cleanly from the Crane Loft and v-deck-gate permanently locks b-deck-gap extended.",
    },
    {
      id: "living-ascent-tower",
      name: "Living Ascent Tower",
      zoneX: [980, 1480],
      foxyExclusiveRole:
        "Drop a Clockwork Decoy [F] to pause the Tower Swoop-Bird and swing across the unlocked Bird-Anchor to reach the Upper Sky-Dock.",
      hamsyExclusiveRole:
        "Climb alternating falling planks and timed flip-traps, collect the Fuel Acorn Nut to Nut-Jetpack up to the Mid-Tower Ledge, and crank v-tower-bird to wake Foxy's Bird-Anchor.",
      exactSolution:
        "Both heroes climb the alternating falling/timed-flip tower past decoyed vb-tower-1 to y=764; Hamsy grabs fn-tower-1 and Nut-Jetpacks to y=600 to crank v-tower-bird, waking rope-tower so Foxy swings up and both ascend to Checkpoint 2.",
      softlockGuard:
        "Falling planks and regrowing Fuel Acorn Nuts respawn automatically; timed flip-traps cycle reliably and v-tower-bird stays permanently active.",
    },
    {
      id: "skydock-heavy-split",
      name: "Heavy-Drop Split & First Hull Lock",
      zoneX: [1480, 2180],
      foxyExclusiveRole:
        "Trigger trap-split-drop to fall onto the Lower Hull Gantry, leap rolling hull logs, and stand on Lower P1 Plate #1 to open Hamsy's Upper Brass Gate #1.",
      hamsyExclusiveRole:
        "Cross trap-split-drop lightly, roll through the 26px upper rigging vent, pass Upper Brass Gate #1, and crank Upper Valve #1 to open Foxy's Lower Brass Gate #1.",
      exactSolution:
        "Hamsy crosses trap-split-drop into the 26px vent while Foxy drops through it to y=1040; Foxy stands on plate-lower-1 to open gate-upper-1 so Hamsy passes and cranks v-upper-bridge-1, unlocking g-lower-1.",
      softlockGuard:
        "trap-split-drop resets after 2.0s; v-upper-bridge-1 permanently opens g-lower-1 once cranked.",
    },
    {
      id: "split-chasm-crowsnest",
      name: "1,200px Split Rigging Crow's-Nest & Bird Chasm",
      zoneX: [2180, 2920],
      foxyExclusiveRole:
        "Distract Crow Sentry #1 with Decoy [F], swing across the 280px Bobbing Bird-Anchor Chasm, and hold Lower P1 Plate #2 to open Hamsy's Upper Brass Gate #2.",
      hamsyExclusiveRole:
        "Cross falling mooring planks past vb-rigging-1, Nut-Jetpack to the High Rigging Crow's-Nest to wake Foxy's Bird-Anchor, roll through the second vent, and crank v-upper-converge.",
      exactSolution:
        "Hamsy Nut-Jetpacks via fn-rigging-1 to y=390 and cranks v-upper-wake-bird, enabling rope-skydock-chasm for Foxy to swing the 280px chasm onto plate-lower-2; Hamsy passes gate-upper-2 and cranks v-upper-converge to open g-lower-2.",
      softlockGuard:
        "280px chasm blocks Shadow Dash bypass; regrowing fn-rigging-1 and permanent valves prevent any softlock across the 1,200px split.",
    },
    {
      id: "belfry-gatehouse-descent",
      name: "Belfry Gatehouse Convergence",
      zoneX: [2920, 3920],
      foxyExclusiveRole:
        "Reunite at Checkpoint 3, decoy Crow Sentry #2 and Swoop-Birds, and escort Hamsy down the timed-flip descent shaft to the Belfry Gatehouse Arch.",
      hamsyExclusiveRole:
        "Descend the timed-flip shaft with Foxy, roll into the 26px Belfry Latch Alcove, and crank v-belfry-arch to unlock the Belfry Gatehouse Arch into Stage 1-7.",
      exactSolution:
        "Both heroes descend tf-descent-1..3 past decoyed Crow Sentry #2 to y=1200; Hamsy rolls under the 26px alcove to crank v-belfry-arch, opening gate-belfry-arch so both reach exitGate.",
      softlockGuard:
        "Timed flip-traps cycle continuously and v-belfry-arch permanently opens gate-belfry-arch.",
    },
  ],
  spawnFoxy: { x: 48, y: 1108 },
  spawnHamsy: { x: 96, y: 1138 },
  platforms: [
    // World boundary walls & ceiling
    { x: 0, y: 0, w: 3920, h: 20, kind: "stone" },
    { x: 0, y: 0, w: 20, h: 1320, kind: "stone" },
    { x: 3900, y: 0, w: 20, h: 1320, kind: "stone" },

    // Section 1: Sky-Dock Cargo Loading Deck (x = 20..980) with two 26px trenches
    { x: 20, y: 1160, w: 280, h: 160, kind: "mossy" },
    { x: 300, y: 1186, w: 56, h: 134, kind: "stone" },
    { x: 356, y: 1160, w: 134, h: 160, kind: "mossy" },
    { x: 490, y: 1186, w: 56, h: 134, kind: "stone" },
    { x: 546, y: 1160, w: 174, h: 160, kind: "mossy" },
    { x: 610, y: 1030, w: 110, h: 18, kind: "timber" },
    { x: 720, y: 1296, w: 260, h: 24, kind: "stone" },

    // Section 2: Living Ascent Tower (x = 980..1480)
    { x: 980, y: 1160, w: 170, h: 22, kind: "stone" },
    { x: 1396, y: 1028, w: 84, h: 20, kind: "stone" },
    { x: 1000, y: 896, w: 140, h: 18, kind: "stone" },
    { x: 1384, y: 748, w: 96, h: 22, kind: "stone" },
    { x: 1060, y: 604, w: 235, h: 20, kind: "stone" },
    { x: 1315, y: 562, w: 68, h: 16, kind: "timber" },
    { x: 1405, y: 520, w: 95, h: 22, kind: "stone" },
    { x: 1480, y: 542, w: 20, h: 778, kind: "stone" },

    // Section 3A: Hamsy Upper Rigging Catwalk (x = 1600..2860, y = 520 / 390)
    { x: 1600, y: 520, w: 160, h: 22, kind: "timber" },
    { x: 1600, y: 460, w: 80, h: 34, kind: "tunnel_roof" },
    { x: 1600, y: 20, w: 80, h: 440, kind: "stone" },

    { x: 1875, y: 520, w: 175, h: 22, kind: "timber" },
    { x: 1918, y: 20, w: 20, h: 420, kind: "stone" },

    { x: 2165, y: 520, w: 185, h: 22, kind: "timber" },
    { x: 2375, y: 390, w: 165, h: 20, kind: "timber" },

    { x: 2540, y: 520, w: 320, h: 22, kind: "timber" },
    { x: 2600, y: 460, w: 72, h: 34, kind: "tunnel_roof" },
    { x: 2600, y: 20, w: 72, h: 440, kind: "stone" },
    { x: 2718, y: 20, w: 20, h: 420, kind: "stone" },
    { x: 2868, y: 580, w: 54, h: 16, kind: "timber" },

    // Section 3B: Foxy Lower Hull Gantry (x = 1500..2900, y = 1040 -> 690)
    { x: 1500, y: 1040, w: 700, h: 280, kind: "mossy" },
    { x: 1858, y: 800, w: 20, h: 160, kind: "stone" },

    { x: 2200, y: 1300, w: 280, h: 20, kind: "stone" },

    { x: 2480, y: 1040, w: 320, h: 280, kind: "mossy" },
    { x: 2718, y: 542, w: 20, h: 418, kind: "stone" },

    // Foxy Lower Gantry climb back to Checkpoint 3
    { x: 2806, y: 996, w: 60, h: 16, kind: "timber" },
    { x: 2872, y: 952, w: 60, h: 16, kind: "timber" },
    { x: 2938, y: 908, w: 60, h: 16, kind: "timber" },
    { x: 3004, y: 864, w: 60, h: 16, kind: "timber" },
    { x: 3080, y: 820, w: 60, h: 16, kind: "timber" },
    { x: 3146, y: 776, w: 60, h: 16, kind: "timber" },
    { x: 3014, y: 732, w: 60, h: 16, kind: "timber" },

    // Section 4: Belfry Gatehouse Convergence & Descent (x = 2900..3900)
    { x: 2900, y: 690, w: 108, h: 20, kind: "stone" },
    { x: 3260, y: 850, w: 96, h: 18, kind: "timber" },
    { x: 3485, y: 1020, w: 215, h: 22, kind: "stone" },

    // Belfry Gatehouse Archway Floor + 26px Hamsy Latch Alcove
    { x: 3460, y: 1200, w: 440, h: 120, kind: "mossy" },
    { x: 3550, y: 1158, w: 60, h: 16, kind: "tunnel_roof" },
    { x: 3610, y: 1158, w: 50, h: 16, kind: "stone" },
    { x: 3660, y: 1158, w: 20, h: 42, kind: "stone" },
    { x: 3728, y: 20, w: 20, h: 1100, kind: "stone" },
  ],
  gearBridges: [
    {
      id: "b-deck-gap",
      x: 720,
      y: 1160,
      w: 260,
      h: 16,
      controlledBy: ["v-deck-gate"],
      defaultExtended: false,
    },
  ],
  brassGates: [
    {
      id: "gate-upper-1",
      x: 1920,
      y: 440,
      w: 16,
      h: 80,
      controlledBy: ["plate-lower-1"],
    },
    {
      id: "g-lower-1",
      x: 1860,
      y: 960,
      w: 16,
      h: 80,
      controlledBy: ["v-upper-bridge-1"],
    },
    {
      id: "gate-upper-2",
      x: 2720,
      y: 440,
      w: 16,
      h: 80,
      controlledBy: ["plate-lower-2"],
    },
    {
      id: "g-lower-2",
      x: 2720,
      y: 960,
      w: 16,
      h: 80,
      controlledBy: ["v-upper-converge"],
    },
    {
      id: "gate-belfry-arch",
      x: 3730,
      y: 1120,
      w: 16,
      h: 80,
      controlledBy: ["v-belfry-arch"],
    },
  ],
  valves: [
    {
      id: "v-deck-gate",
      x: 665,
      y: 1030,
      kind: "valve",
      label: "Cargo Bridge",
    },
    {
      id: "v-tower-bird",
      x: 1120,
      y: 604,
      kind: "valve",
      label: "Wake Bird",
    },
    {
      id: "v-upper-bridge-1",
      x: 1990,
      y: 520,
      kind: "valve",
      label: "Lower Gate 1",
    },
    {
      id: "v-upper-wake-bird",
      x: 2455,
      y: 390,
      kind: "valve",
      label: "Chasm Bird",
    },
    {
      id: "v-upper-converge",
      x: 2800,
      y: 520,
      kind: "valve",
      label: "Lower Gate 2",
    },
    {
      id: "v-belfry-arch",
      x: 3635,
      y: 1200,
      kind: "lever",
      label: "Belfry Arch",
    },
  ],
  plates: [
    {
      id: "plate-lower-1",
      x: 1795,
      y: 1032,
      w: 44,
      h: 8,
      weightRule: "foxy",
    },
    {
      id: "plate-lower-2",
      x: 2640,
      y: 1032,
      w: 44,
      h: 8,
      weightRule: "foxy",
    },
  ],
  birdRopes: [
    {
      id: "rope-tower",
      x: 1275,
      y: 470,
      ropeLength: 190,
      unlockedBy: ["v-tower-bird"],
    },
    {
      id: "rope-skydock-chasm",
      x: 2340,
      y: 850,
      ropeLength: 175,
      unlockedBy: ["v-upper-wake-bird"],
    },
  ],
  hazards: [
    {
      id: "haz-cargo-pit",
      x: 720,
      y: 1272,
      w: 260,
      h: 24,
      kind: "gears",
    },
    {
      id: "haz-chasm-gears",
      x: 2200,
      y: 1276,
      w: 280,
      h: 24,
      kind: "gears",
    },
  ],
  sentries: [
    {
      id: "crow-skydock-1",
      x: 2040,
      y: 868,
      minX: 1920,
      maxX: 2160,
      speed: 68,
      visionRange: 210,
      visionHeight: 155,
    },
    {
      id: "crow-skydock-2",
      x: 3590,
      y: 848,
      minX: 3495,
      maxX: 3690,
      speed: 72,
      visionRange: 210,
      visionHeight: 155,
    },
  ],
  sunseeds: [
    { id: "act1-6-s1", x: 665, y: 1004 },
    { id: "act1-6-s2", x: 1170, y: 578 },
    { id: "act1-6-s3", x: 2455, y: 364 },
    { id: "act1-6-s4", x: 2340, y: 970 },
    { id: "act1-6-s5", x: 3590, y: 990 },
  ],
  fuelNuts: [
    { id: "fn-tower-1", x: 1425, y: 730 },
    { id: "fn-rigging-1", x: 2245, y: 502 },
  ],
  checkpoints: [
    { id: "act1-6-cp1", x: 1005, y: 1160 },
    { id: "act1-6-cp2", x: 1435, y: 520 },
    { id: "act1-6-cp3", x: 2960, y: 690 },
  ],
  exitGate: { x: 3785, y: 1120, w: 52, h: 80 },
  hints: [
    {
      x: 328,
      y: 1122,
      text: "ROLLING CARGO -> Hamsy ducks into 26px trenches; Foxy leaps or Shadow-Dashes!",
    },
    {
      x: 665,
      y: 1122,
      text: "CRANE LOFT -> Foxy Fox-Toss [E] Hamsy up to crank the Cargo Gear Bridge!",
    },
    {
      x: 1390,
      y: 724,
      text: "FUEL ACORN -> Hamsy Nut-Jetpacks up to wake Foxy's Tower Bird-Anchor!",
    },
    {
      x: 1530,
      y: 484,
      text: "HEAVY-DROP GRATE -> Foxy drops to Lower Hull; lightweight Hamsy crosses above!",
    },
    {
      x: 2340,
      y: 998,
      text: "280px CHASM -> Wait for Hamsy on the Crow's-Nest to wake the Bobbing Bird-Anchor!",
    },
    {
      x: 3575,
      y: 1110,
      text: "BELFRY ARCH -> Hamsy rolls into the 26px latch alcove to unbar Stage 1-7!",
    },
  ],
  banter: [
    {
      id: "b6-corvus-intro",
      speaker: "corvus",
      text: "CAW! You scaled my courtyard?! Too late—my Sky-Dock airship launches NOW!",
      triggerX: 110,
    },
    {
      id: "b6-hamsy-trenches",
      speaker: "hamsy",
      text: "Watch those rolling cargo logs! I'll duck into the floor trenches—toss me up to the Crane Loft!",
      triggerX: 310,
    },
    {
      id: "b6-foxy-tower",
      speaker: "foxy",
      text: "Living Sky-Dock tower ahead! Watch the crumbling planks and decoy that Swoop-Bird [F]!",
      triggerX: 1030,
    },
    {
      id: "b6-split-drop",
      speaker: "foxy",
      text: "Whoa—heavy trapdoor! I'm dropping to the Lower Hull Gantry; keep rolling the Upper Rigging, Hamsy!",
      triggerX: 1470,
    },
    {
      id: "b6-hamsy-crowsnest",
      speaker: "hamsy",
      text: "Acorn Nut-Jetpack to the Crow's-Nest! Hang tight, Foxy—I'll wake your Bird-Anchor across the chasm!",
      triggerX: 2220,
    },
    {
      id: "b6-corvus-gatehouse",
      speaker: "corvus",
      text: "CAW-AAWK! My Sky-Dock riggings are busted! Retreat into the Courtyard Belfry Gatehouse—you'll NEVER take my tower in Stage 1-7!",
      triggerX: 3480,
    },
  ],
  pluginProps: {
    kinetics: ACT1_STAGE_6_KINETICS,
  },
};

export const ACT1_STAGE_6_MODULE: StageModule = {
  id: "act1-6",
  worldId: "act1_courtyard",
  title: "1-6 Sky-Dock",
  shortLabel: "1-6",
  difficulty: "hard",
  source: {
    kind: "handcrafted",
    level: ACT1_STAGE_6_LEVEL,
  },
};
