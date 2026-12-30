import type { LevelDef, StageModule } from "@hamsy/engine";
import type { KineticsPluginProps } from "../../../props/dynamic_kinetics.plugin.js";
import type { BotanicalConservatoryProps } from "../../../props/botanical_conservatory/types.js";
import { BOTANICAL_THEME_ID } from "../botanical.theme.js";

const BOTANICAL_3_4: BotanicalConservatoryProps = {
  sunEmitters: [
    { id: "em-3-4-a", x: 1478, y: 340, dir: "right", maxRange: 600 },
  ],
  sunPrisms: [
    {
      id: "prism-3-4-a",
      x: 1540,
      y: 310,
      w: 32,
      h: 60,
      dir: "down",
      allowedDirs: ["down", "up"],
      role: "foxy",
    },
  ],
  solarBlooms: [
    {
      id: "bloom-3-4-a",
      x: 1542,
      y: 230,
      w: 28,
      h: 30,
      targetId: "sig-3-4-sun-a",
      latch: true,
    },
  ],
  sapNozzles: [
    {
      id: "nozzle-3-4-b",
      x: 1360,
      y: 590,
      w: 34,
      h: 22,
      targetId: "sig-3-4-latch",
      latch: true,
    },
  ],
  sapPads: [
    {
      id: "pad-3-4-split",
      x: 840,
      y: 610,
      w: 48,
      h: 10,
      bounceVy: -700,
      boostVx: 190,
      controlledBy: ["sig-3-4-sun-a"],
      defaultActive: false,
    },
    {
      id: "pad-3-4-cross",
      x: 1750,
      y: 610,
      w: 46,
      h: 10,
      bounceVy: -700,
      boostVx: 190,
      controlledBy: ["sig-3-4-latch"],
      defaultActive: false,
    },
  ],
};

const KINETICS_3_4: KineticsPluginProps = {
  trapPlatforms: [
    {
      id: "flip-3-4-latch",
      kind: "timed_flip",
      x: 2500,
      y: 620,
      w: 84,
      h: 14,
      solidSec: 2.8,
      openSec: 1.0,
      phaseSec: 0.3,
    },
  ],
};

export const ACT3_STAGE_4_LEVEL: LevelDef = {
  id: "act3-4",
  title: "3-4 · Overgrown Split-Lane Aqueduct",
  themeId: BOTANICAL_THEME_ID,
  worldWidth: 3600,
  worldHeight: 800,
  jetpackUnlocked: false,
  puzzleFlow: [
    {
      id: "3-4-block-a",
      name: "Mossy Intake Valve & Foxy-Only Aqueduct Arch Ascent",
      zoneX: [20, 900],
      foxyExclusiveRole: "Pass the opened Root Intake and leap the 66px Foxy-only aqueduct arches toward the upper Sun-Prism deck",
      hamsyExclusiveRole: "Roll to valve-3-4-intake on the lower deck and pull it so gate-3-4-intake opens for both heroes",
      exactSolution: "Hamsy pulls valve-3-4-intake -> gate-3-4-intake opens -> both pass; Foxy climbs arches while Hamsy waits at pad-3-4-split until its Sun-Prism signal latches",
      softlockGuard: "The intake valve latches open permanently; pad-3-4-split stays dormant until Foxy lights bloom-3-4-a, so Hamsy cannot solo bounce past the root pit",
    },
    {
      id: "3-4-block-b",
      name: "950px Split-Lane Aqueduct (240px Separation): Prism, Duct & Latch Bounce",
      zoneX: [900, 1800],
      foxyExclusiveRole: "Climb the arches to prism-3-4-a, rotate it up to light bloom-3-4-a (locks in sig-3-4-sun-a), and prepare for the Bird-Rope",
      hamsyExclusiveRole: "Bounce off pad-3-4-split over the 170px root pit, roll the 26px Overgrown Duct, activates nozzle-3-4-b to latch pad-3-4-cross, and pull valve-3-4-low to open gate-3-4-low",
      exactSolution: "Foxy rotates prism-3-4-a up -> sig-3-4-sun-a lights bloom and unlocks rope-3-4-a plus pad-3-4-split -> Hamsy bounces pad-3-4-split to lower deck y=620 -> rolls duct at x=1240 -> activates nozzle-3-4-b at x=1360 -> pulls valve-3-4-low -> passes lower gate",
      softlockGuard: "Upper arches rise 64-66px (> Hamsy jump 62px); lower duct clearance is 26px (Hamsy only); the 280px upper chasm exceeds Foxy Shadow Dash and rope-3-4-a requires the prism signal",
    },
    {
      id: "3-4-block-c",
      name: "280px Bird-Rope Chasm & Pressurized Lower Root-Pit Crossing",
      zoneX: [1800, 2450],
      foxyExclusiveRole: "Swing rope-3-4-a across the 280px chasm, land on the upper-right mossy deck, then drop safely to the far aqueduct deck",
      hamsyExclusiveRole: "Bounce off pad-3-4-cross over the 170px lower gap onto the far aqueduct deck after nozzle-3-4-b latched it",
      exactSolution: "Foxy swings rope-3-4-a from upper-left y=380 to upper-right y=380 -> drops 240px to far deck y=620; Hamsy launches pad-3-4-cross x=1750 -> lands far deck y=620",
      softlockGuard: "rope-3-4-a is unlocked only by sig-3-4-sun-a from Foxy's prism and spans 280px (> Shadow Dash); pad-3-4-cross is pressurized only by Hamsy's latch nozzle and clears the 170px pit",
    },
    {
      id: "3-4-block-d",
      name: "Aqueduct Reunion & Timed Root-Latch Traverse",
      zoneX: [2450, 3580],
      foxyExclusiveRole: "Cross flip-3-4-latch between the two static stone decks and reach the exit gate",
      hamsyExclusiveRole: "Cross flip-3-4-latch (2.8s solid) between the static stone decks and reach the exit gate with Foxy",
      exactSolution: "Both cross flip-3-4-latch (solidSeс 2.8s, openSec 1.0s) from static deck x1970..2450 to static deck x2610..3580 -> enter exitGate together",
      softlockGuard: "Static decks >=480px flank the single timed flip platform; checkpoints cp-3-4-a..e mark intake, both lower landings, upper deck, and far deck",
    },
  ],
  spawnFoxy: { x: 48, y: 568 },
  spawnHamsy: { x: 100, y: 598 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 800, kind: "stone" },
    { x: 3580, y: 0, w: 20, h: 800, kind: "stone" },
    { x: 0, y: 0, w: 3600, h: 20, kind: "stone" },

    // Block A: Mossy intake floor + root pit + intake gate wall
    { x: 20, y: 620, w: 880, h: 180, kind: "stone" },
    { x: 600, y: 20, w: 18, h: 528, kind: "stone" },

    // Block B: Foxy-only aqueduct arches (64-66px rises) + upper Bird-Rope decks
    { x: 960, y: 554, w: 110, h: 10, kind: "stone" },
    { x: 1130, y: 490, w: 110, h: 10, kind: "stone" },
    { x: 1300, y: 426, w: 110, h: 10, kind: "stone" },
    { x: 1470, y: 380, w: 330, h: 24, kind: "mossy" },
    { x: 1620, y: 20, w: 18, h: 288, kind: "stone" },
    { x: 2080, y: 380, w: 340, h: 24, kind: "mossy" },

    // Lower Hamsy deck with 26px Overgrown Duct + far lower decks
    { x: 1070, y: 620, w: 730, h: 180, kind: "stone" },
    { x: 1240, y: 554, w: 80, h: 40, kind: "tunnel_roof" },
    { x: 1600, y: 404, w: 18, h: 144, kind: "stone" },
    { x: 1970, y: 620, w: 480, h: 180, kind: "stone" },
    { x: 2610, y: 620, w: 970, h: 180, kind: "stone" },
  ],
  gearBridges: [],
  brassGates: [
    {
      id: "gate-3-4-intake",
      x: 600,
      y: 548,
      w: 18,
      h: 72,
      controlledBy: ["valve-3-4-intake"],
    },
    {
      id: "gate-3-4-low",
      x: 1600,
      y: 548,
      w: 18,
      h: 72,
      controlledBy: ["valve-3-4-low"],
    },
  ],
  valves: [
    { id: "valve-3-4-intake", x: 540, y: 620, kind: "lever", label: "AQUEDUCT INTAKE" },
    { id: "valve-3-4-low", x: 1540, y: 620, kind: "lever", label: "LOWER ROOT GATE" },
  ],
  plates: [],
  birdRopes: [
    {
      id: "rope-3-4-a",
      x: 1940,
      y: 180,
      ropeLength: 185,
      unlockedBy: ["sig-3-4-sun-a"],
    },
  ],
  hazards: [
    { id: "gears-3-4-pit", x: 904, y: 760, w: 162, h: 40, kind: "gears" },
    { id: "gears-3-4-lower", x: 1804, y: 760, w: 162, h: 40, kind: "gears" },
    { id: "gears-3-4-latch", x: 2454, y: 760, w: 152, h: 40, kind: "gears" },
  ],
  sentries: [],
  sunseeds: [
    { id: "3-4-a", x: 330, y: 614 },
    { id: "3-4-b", x: 720, y: 614 },
    { id: "3-4-c", x: 1480, y: 374 },
    { id: "3-4-d", x: 2200, y: 374 },
    { id: "3-4-e", x: 2700, y: 614 },
  ],
  fuelNuts: [],
  checkpoints: [
    { id: "cp-3-4-a", x: 150, y: 620 },
    { id: "cp-3-4-b", x: 1110, y: 620 },
    { id: "cp-3-4-c", x: 2000, y: 620 },
    { id: "cp-3-4-d", x: 2110, y: 380 },
    { id: "cp-3-4-e", x: 2640, y: 620 },
  ],
  exitGate: { x: 3500, y: 552, w: 56, h: 68 },
  hints: [
    { x: 420, y: 540, text: "HAMSY: Pull the Intake Valve! FOXY: Climb the arches to the Sun-Prism!" },
    { x: 1200, y: 500, text: "FOXY: Rotate the prism to pressurize the split pad & unlock the Bird-Rope!" },
    { x: 1700, y: 330, text: "FOXY: [E] Bird-Rope 280px! HAMSY: Pressurize & bounce the lower root gap!" },
  ],
  banter: [
    { id: "b34-1", speaker: "hamsy", text: "Overgrown Split-Lane Aqueduct! Something is still trickling under the roots.", triggerX: 70 },
    { id: "b34-2", speaker: "foxy", text: "I'll take the sunlit arches and align the prism—meet you past the lower duct!", triggerX: 620 },
    { id: "b34-3", speaker: "hamsy", text: "Duct cleared! Pressurizing the bounce-sap pad—watch your landing!", triggerX: 1250 },
    { id: "b34-4", speaker: "foxy", text: "Prism beam lit! The Bird-Rope is unlocked—swinging across the broken span!", triggerX: 1700 },
    { id: "b34-5", speaker: "hamsy", text: "Both lanes rejoined at the root-latch—the Conservatory Dome is just ahead!", triggerX: 2620 },
  ],
  pluginProps: {
    botanical: BOTANICAL_3_4,
    kinetics: KINETICS_3_4,
  },
};

export const ACT3_STAGE_4_MODULE: StageModule = {
  id: "act3-4",
  worldId: "world_3_botanical",
  title: "3-4 · Overgrown Split-Lane Aqueduct",
  shortLabel: "3-4",
  difficulty: "normal",
  source: {
    kind: "handcrafted",
    level: ACT3_STAGE_4_LEVEL,
  },
};
