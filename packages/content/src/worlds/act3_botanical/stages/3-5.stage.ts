import type { LevelDef, StageModule } from "@hamsy/engine";
import type { KineticsPluginProps } from "../../../props/dynamic_kinetics.plugin.js";
import type { BotanicalConservatoryProps } from "../../../props/botanical_conservatory/types.js";
import { BOTANICAL_THEME_ID } from "../botanical.theme.js";

const BOTANICAL_3_5: BotanicalConservatoryProps = {
  sunEmitters: [
    { id: "em-3-5-a", x: 784, y: 770, dir: "right", maxRange: 500 },
    { id: "em-3-5-b", x: 1044, y: 590, dir: "right", maxRange: 300 },
  ],
  sunPrisms: [
    {
      id: "prism-3-5-a",
      x: 805,
      y: 740,
      w: 30,
      h: 60,
      dir: "right",
      allowedDirs: ["right"],
      role: "both",
    },
    {
      id: "prism-3-5-b",
      x: 865,
      y: 740,
      w: 30,
      h: 60,
      dir: "right",
      allowedDirs: ["right", "up"],
      role: "foxy",
    },
    {
      id: "prism-3-5-c",
      x: 1095,
      y: 560,
      w: 30,
      h: 60,
      dir: "right",
      allowedDirs: ["right", "up"],
      role: "foxy",
    },
  ],
  solarBlooms: [
    {
      id: "bloom-3-5-a",
      x: 866,
      y: 660,
      w: 28,
      h: 30,
      targetId: "sig-3-5-sun-a",
      latch: true,
    },
    {
      id: "bloom-3-5-b",
      x: 1097,
      y: 470,
      w: 28,
      h: 30,
      targetId: "sig-3-5-sun-b",
      latch: true,
    },
  ],
  sapNozzles: [
    {
      id: "nozzle-3-5-a",
      x: 540,
      y: 890,
      w: 34,
      h: 22,
      targetId: "sig-3-5-sap-a",
      latch: true,
    },
  ],
  sapPads: [
    {
      id: "pad-3-5-floor",
      x: 640,
      y: 1090,
      w: 44,
      h: 10,
      bounceVy: -760,
      boostVx: 60,
      controlledBy: ["sig-3-5-sap-a"],
      defaultActive: false,
    },
    {
      id: "pad-3-5-balcony",
      x: 596,
      y: 910,
      w: 44,
      h: 10,
      bounceVy: -700,
      boostVx: 60,
      controlledBy: ["sig-3-5-sap-a"],
      defaultActive: false,
    },
    {
      id: "pad-3-5-sun",
      x: 896,
      y: 850,
      w: 44,
      h: 10,
      bounceVy: -760,
      boostVx: 60,
      controlledBy: ["sig-3-5-sun-a"],
      defaultActive: false,
    },
    {
      id: "pad-3-5-upper",
      x: 1146,
      y: 610,
      w: 44,
      h: 10,
      bounceVy: -760,
      boostVx: 60,
      controlledBy: ["sig-3-5-sun-b"],
      defaultActive: false,
    },
  ],
};

const KINETICS_3_5: KineticsPluginProps = {
  fallingBlocks: [
    {
      id: "fall-3-5-a",
      x: 1780,
      y: 260,
      w: 84,
      h: 14,
      shakeSec: 0.95,
      fallSec: 0.45,
      respawnSec: 1.8,
    },
  ],
  trapPlatforms: [
    {
      id: "flip-3-5-a",
      kind: "timed_flip",
      x: 1466,
      y: 340,
      w: 84,
      h: 14,
      solidSec: 2.8,
      openSec: 1.0,
      phaseSec: 0.4,
    },
  ],
};

export const ACT3_STAGE_5_LEVEL: LevelDef = {
  id: "act3-5",
  title: "3-5 · Prismatic Conservatory Spire",
  themeId: BOTANICAL_THEME_ID,
  worldWidth: 2600,
  worldHeight: 1200,
  jetpackUnlocked: true,
  puzzleFlow: [
    {
      id: "3-5-block-a",
      name: "Fuel-Acorn Balcony & Pressurized Bounce-Sap Split",
      zoneX: [20, 700],
      foxyExclusiveRole: "Wait on the floor deck for Hamsy to pressurize pad-3-5-floor, then bounce up to Spire Ledge 1",
      hamsyExclusiveRole: "Collect the Fuel Acorn Nut, Nut-Jetpack 180px up to the balcony, press Sap Nozzle A, and bounce to Spire Ledge 1",
      exactSolution: "Hamsy grabs nut-3-5-a -> Nut-Jetpacks to balcony y=920 -> activates nozzle-3-5-a -> pad-3-5-floor + pad-3-5-balcony pressurize -> both Bounce-Sap to static ledge y=860",
      softlockGuard: "Balcony and floor give separate bounce pads; the 180px Nut-Jetpack shaft is unobstructed and Hamsy remains the only nozzle user",
    },
    {
      id: "3-5-block-b",
      name: "Two-Bounce Sun-Prism Gallery & Bounce-Sap Chain",
      zoneX: [700, 1250],
      foxyExclusiveRole: "Rotate prism-3-5-b for the two-crystal beam into bloom-3-5-a, bounce pad-3-5-sun to Ledge 2, then rotate prism-3-5-c up to light bloom-3-5-b",
      hamsyExclusiveRole: "Bounce off pad-3-5-sun to Ledge 2, wait for Foxy to pressurize pad-3-5-upper, then bounce to Ledge 3",
      exactSolution: "Foxy rotates prism-3-5-b up -> 2-bounce Sun-Prism lights bloom-3-5-a -> pad-3-5-sun opens -> both bounce to Ledge 2 y=620 -> Foxy rotates prism-3-5-c up -> bloom-3-5-b opens pad-3-5-upper -> both bounce to Ledge 3 y=380",
      softlockGuard: "Static stone rest ledges at y=860 and y=620 reset every kinetic and pad chain; prism-3-5-a filters Foxy interaction to prism-3-5-b",
    },
    {
      id: "3-5-block-c",
      name: "Stable-Plate Kinetic Glasshouse Ladder",
      zoneX: [1250, 1900],
      foxyExclusiveRole: "Cross the timed flip platform and crumbling block, using each static rest ledge to reset pacing",
      hamsyExclusiveRole: "Cross the same timed flip platform and crumbling block, using each static rest ledge to reset pacing",
      exactSolution: "Ledge 3 y=380 -> flip-3-5-a (2.8s solid) -> Static Ledge 4 y=300 -> fall-3-5-a (0.95s shake) -> Static Ledge 5 y=220",
      softlockGuard: "Static stone ledges w=140px separate every unstable surface so maxUnstableVerticalChain <= 1; flip solid >= 2.4s and fall shake >= 0.95s",
    },
    {
      id: "3-5-block-d",
      name: "Conservatory Spire Crown & Exit",
      zoneX: [1900, 2600],
      foxyExclusiveRole: "Reach Static Ledge 5 and join Hamsy at the Spire Crown gate after Hamsy opens it",
      hamsyExclusiveRole: "Climb Static Ledge 5, pull valve-3-5-crown to open gate-3-5-crown, and enter the exit gate with Foxy",
      exactSolution: "Both reach Static Ledge 5 y=220 -> Hamsy pulls valve-3-5-crown -> gate-3-5-crown opens -> both enter exitGate together",
      softlockGuard: "Checkpoint cp-3-5-e sits on the static crown ledge; no unstable platform touches the exit gate",
    },
  ],
  spawnFoxy: { x: 48, y: 1048 },
  spawnHamsy: { x: 100, y: 1078 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 1200, kind: "stone" },
    { x: 2580, y: 0, w: 20, h: 1200, kind: "stone" },
    { x: 0, y: 0, w: 2600, h: 20, kind: "stone" },

    // Block A: floor, Hamsy Nut-Jetpack balcony, and Spire Ledge 1
    { x: 20, y: 1100, w: 680, h: 100, kind: "stone" },
    { x: 500, y: 920, w: 140, h: 20, kind: "stone" },
    { x: 780, y: 860, w: 160, h: 20, kind: "stone" },

    // Block B: static glasshouse ledges between Bounce-Sap chains
    { x: 1040, y: 620, w: 150, h: 20, kind: "stone" },
    { x: 1280, y: 380, w: 150, h: 20, kind: "stone" },

    // Block C: Stable-Plate Kinetic ladder (static stone rest ledges w>=140)
    { x: 1600, y: 300, w: 140, h: 20, kind: "stone" },
    { x: 1900, y: 220, w: 140, h: 20, kind: "stone" },
    { x: 1960, y: 20, w: 18, h: 132, kind: "stone" },
  ],
  gearBridges: [],
  brassGates: [
    { id: "gate-3-5-crown", x: 1960, y: 152, w: 18, h: 68, controlledBy: ["valve-3-5-crown"] },
  ],
  valves: [
    { id: "valve-3-5-crown", x: 1930, y: 220, kind: "lever", label: "SPIRE CROWN" },
  ],
  plates: [],
  birdRopes: [],
  hazards: [],
  sentries: [],
  sunseeds: [
    { id: "3-5-a", x: 260, y: 1094 },
    { id: "3-5-b", x: 560, y: 914 },
    { id: "3-5-c", x: 900, y: 854 },
    { id: "3-5-d", x: 1110, y: 614 },
    { id: "3-5-e", x: 1950, y: 214 },
  ],
  fuelNuts: [
    { id: "nut-3-5-a", x: 400, y: 1072 },
  ],
  checkpoints: [
    { id: "cp-3-5-a", x: 140, y: 1100 },
    { id: "cp-3-5-b", x: 810, y: 860 },
    { id: "cp-3-5-c", x: 1070, y: 620 },
    { id: "cp-3-5-d", x: 1310, y: 380 },
    { id: "cp-3-5-e", x: 1910, y: 220 },
  ],
  exitGate: { x: 1980, y: 152, w: 56, h: 68 },
  hints: [
    { x: 360, y: 1010, text: "HAMSY: Grab the Fuel Acorn -> Nut-Jetpack to the balcony & pressurize Bounce-Sap!" },
    { x: 800, y: 790, text: "FOXY: Rotate Sun-Prism B for a two-crystal chain beam!" },
    { x: 1310, y: 330, text: "Static stone rest ledges separate every kinetic plate!" },
  ],
  banter: [
    { id: "b35-1", speaker: "foxy", text: "The Prismatic Conservatory Spire! Those glass arches are taller than the whole courtyard.", triggerX: 70 },
    { id: "b35-2", speaker: "hamsy", text: "Fuel Acorn's right here—one Nut-Jetpack hop and I'll pressurize the bounce-sap pads!", triggerX: 320 },
    { id: "b35-3", speaker: "foxy", text: "Two crystals in the beam path—align the upper prism and watch it bloom!", triggerX: 820 },
    { id: "b35-4", speaker: "hamsy", text: "Solid stone ledges between every timed flip and crumbling block—steady pace!", triggerX: 1310 },
    { id: "b35-5", speaker: "foxy", text: "Spire Crown! One more breath and the Conservatory Dome will be in sight.", triggerX: 1900 },
  ],
  pluginProps: {
    botanical: BOTANICAL_3_5,
    kinetics: KINETICS_3_5,
  },
};

export const ACT3_STAGE_5_MODULE: StageModule = {
  id: "act3-5",
  worldId: "world_3_botanical",
  title: "3-5 · Prismatic Conservatory Spire",
  shortLabel: "3-5",
  difficulty: "normal",
  source: {
    kind: "handcrafted",
    level: ACT3_STAGE_5_LEVEL,
  },
};
