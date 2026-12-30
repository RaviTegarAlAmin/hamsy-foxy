import type { LevelDef, StageModule } from "@hamsy/engine";
import type { KineticsPluginProps } from "../../../props/dynamic_kinetics.plugin.js";
import type { BotanicalConservatoryProps } from "../../../props/botanical_conservatory/types.js";
import { BOTANICAL_THEME_ID } from "../botanical.theme.js";

const BOTANICAL_3_4: BotanicalConservatoryProps = {
  sunEmitters: [
    { id: "em-3-4-a", x: 1480, y: 340, dir: "right", maxRange: 600 },
    { id: "em-3-4-b", x: 2140, y: 340, dir: "right", maxRange: 600 },
  ],
  sunPrisms: [
    // Upper-left deck 3-prism routing chain (A2 rotates down -> right to route beam up to bloom A)
    {
      id: "prism-3-4-a1",
      x: 1520,
      y: 310,
      w: 32,
      h: 60,
      dir: "right",
      allowedDirs: ["right"],
      role: "foxy",
    },
    {
      id: "prism-3-4-a2",
      x: 1610,
      y: 310,
      w: 32,
      h: 60,
      dir: "down",
      allowedDirs: ["down", "right"],
      role: "foxy",
    },
    {
      id: "prism-3-4-a3",
      x: 1740,
      y: 310,
      w: 32,
      h: 60,
      dir: "up",
      allowedDirs: ["up"],
      role: "foxy",
    },
    // Upper-right deck 3-prism routing chain (B2 rotates down -> right to route beam up to bloom B)
    {
      id: "prism-3-4-b1",
      x: 2180,
      y: 310,
      w: 32,
      h: 60,
      dir: "right",
      allowedDirs: ["right"],
      role: "foxy",
    },
    {
      id: "prism-3-4-b2",
      x: 2270,
      y: 310,
      w: 32,
      h: 60,
      dir: "down",
      allowedDirs: ["down", "right"],
      role: "foxy",
    },
    {
      id: "prism-3-4-b3",
      x: 2400,
      y: 310,
      w: 32,
      h: 60,
      dir: "up",
      allowedDirs: ["up"],
      role: "foxy",
    },
  ],
  solarBlooms: [
    {
      id: "bloom-3-4-a",
      x: 1742,
      y: 250,
      w: 28,
      h: 30,
      targetId: "sig-3-4-sun-a",
      latch: true,
    },
    {
      id: "bloom-3-4-b",
      x: 2402,
      y: 250,
      w: 28,
      h: 30,
      targetId: "sig-3-4-sun-b",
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
      targetId: "sig-3-4-sap-b",
      latch: true,
    },
  ],
  sapPads: [
    // Split-lane launch: intake floor -> lower aqueduct deck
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
    // Sap chain 1: lower deck -> mid landing deck
    {
      id: "pad-3-4-cross",
      x: 1745,
      y: 610,
      w: 48,
      h: 10,
      bounceVy: -700,
      boostVx: 190,
      controlledBy: ["sig-3-4-sap-b"],
      defaultActive: false,
    },
    // Sap chain 2: mid deck -> upper-right gallery (pressurized by prism B)
    {
      id: "pad-3-4-rise",
      x: 2030,
      y: 610,
      w: 48,
      h: 10,
      bounceVy: -760,
      boostVx: 160,
      controlledBy: ["sig-3-4-sun-b"],
      defaultActive: false,
    },
    // Sap chain 3: upper-right gallery -> final high deck
    {
      id: "pad-3-4-chimney",
      x: 2380,
      y: 370,
      w: 48,
      h: 10,
      bounceVy: -760,
      boostVx: 160,
      controlledBy: ["sig-3-4-sun-b"],
      defaultActive: false,
    },
  ],
};

const KINETICS_3_4: KineticsPluginProps = {
  trapPlatforms: [
    {
      id: "flip-3-4-latch",
      kind: "timed_flip",
      x: 2900,
      y: 160,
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
      name: "Mossy Intake & Foxy-Only Aqueduct Arch Climb to 3-Prism Chain A",
      zoneX: [20, 960],
      foxyExclusiveRole: "Climb the 64-66px Foxy-only aqueduct arches to the upper-left prism deck, then route the 3-prism beam to light bloom-3-4-a (sig-3-4-sun-a)",
      hamsyExclusiveRole: "Roll to valve-3-4-intake on the lower deck and pull it so gate-3-4-intake opens for both heroes",
      exactSolution: "Hamsy pulls valve-3-4-intake -> gate-3-4-intake opens -> Foxy climbs the three arches to upper-left deck and rotates prism-3-4-a2 (down -> right) so the beam hits A3 and routes up to bloom-3-4-a",
      softlockGuard: "Arches rise 64-66px (> Hamsy jump 62px); sig-3-4-sun-a latches pad-3-4-split pressurized and rope-3-4-a awake",
    },
    {
      id: "3-4-block-b",
      name: "Split-Lane Prism A Chain, Duct, Sap Nozzle Latch & First Bounce",
      zoneX: [960, 1900],
      foxyExclusiveRole: "Light bloom-3-4-a to pressurize pad-3-4-split and unlock rope-3-4-a, then swing the 320px chasm to the upper-right gallery",
      hamsyExclusiveRole: "Bounce pad-3-4-split over the 170px root pit, roll the 26px Overgrown Duct, activate nozzle-3-4-b (sig-3-4-sap-b), and pull valve-3-4-low to open gate-3-4-low",
      exactSolution: "Foxy routes prism A beam -> sig-3-4-sun-a activates pad-3-4-split and rope-3-4-a -> Foxy swings to upper-right gallery; Hamsy bounces pad-3-4-split to lower deck, rolls the duct, activates nozzle-3-4-b and pulls valve-3-4-low",
      softlockGuard: "Upper arches and 26px duct enforce Foxy climb / Hamsy roll; the 320px rope chasm exceeds Shadow Dash and rope-3-4-a requires sig-3-4-sun-a",
    },
    {
      id: "3-4-block-c",
      name: "Signature Co-op Combo: Prism B Routing + 3-Pad Bounce-Sap Crane",
      zoneX: [1900, 2650],
      foxyExclusiveRole: "Rotate prism-3-4-b2 on the upper-right gallery (down -> right) so B3 routes the beam up to bloom-3-4-b (sig-3-4-sun-b), then chain pad-3-4-chimney onto the final high deck",
      hamsyExclusiveRole: "Use the latched sap signal to bounce pad-3-4-cross onto the mid deck, then climb pad-3-4-rise once Foxy's prism B beam pressurizes it",
      exactSolution: "Foxy lands upper-right via rope, routes prism B beam -> sig-3-4-sun-b pressurizes pad-3-4-rise and pad-3-4-chimney; Hamsy crosses pad-3-4-cross (sig-3-4-sap-b) to mid deck and bounces pad-3-4-rise to join Foxy; both ride pad-3-4-chimney onto the high deck",
      softlockGuard: "pad-3-4-rise stays dormant until Foxy's prism B chain latches, so neither hero can skip the rope + prism route; pad-3-4-cross is gated by Hamsy's nozzle latch",
    },
    {
      id: "3-4-block-d",
      name: "High-Deck Aqueduct Exit & Timed Root-Latch Flip",
      zoneX: [2650, 3580],
      foxyExclusiveRole: "Cross flip-3-4-latch (2.8s solid) between the two static high decks and reach the exit gate",
      hamsyExclusiveRole: "Cross flip-3-4-latch (2.8s solid) between the two static high decks and reach the exit gate with Foxy",
      exactSolution: "Both cross flip-3-4-latch (solidSec 2.8s, openSec 1.0s) from high-left deck x2520..2860 to high-right deck x3010..3560 -> enter exitGate together",
      softlockGuard: "Static high decks w=340px and w=550px flank the single timed flip; checkpoints mark intake, lower deck, mid deck, upper gallery, and high deck",
    },
  ],
  spawnFoxy: { x: 48, y: 568 },
  spawnHamsy: { x: 100, y: 598 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 800, kind: "stone" },
    { x: 3580, y: 0, w: 20, h: 800, kind: "stone" },
    { x: 0, y: 0, w: 3600, h: 20, kind: "stone" },

    // Block A: Mossy intake floor + intake gate wall
    { x: 20, y: 620, w: 880, h: 180, kind: "stone" },
    { x: 600, y: 20, w: 18, h: 528, kind: "stone" },

    // Block B: Foxy-only aqueduct arches (64-66px rises) + upper-left prism deck
    { x: 960, y: 554, w: 110, h: 10, kind: "stone" },
    { x: 1130, y: 490, w: 110, h: 10, kind: "stone" },
    { x: 1300, y: 426, w: 110, h: 10, kind: "stone" },
    { x: 1470, y: 380, w: 330, h: 24, kind: "mossy" },

    // Lower Hamsy deck with 26px Overgrown Duct
    { x: 1070, y: 620, w: 730, h: 180, kind: "stone" },
    { x: 1240, y: 554, w: 80, h: 40, kind: "tunnel_roof" },
    { x: 1600, y: 404, w: 18, h: 144, kind: "stone" },

    // Mid landing deck for the 3-pad Bounce-Sap crane
    { x: 1970, y: 620, w: 290, h: 180, kind: "stone" },

    // Upper-right gallery reached by Bird-Rope and pad-rise
    { x: 2120, y: 380, w: 360, h: 24, kind: "mossy" },

    // Final high decks flanking the single timed flip
    { x: 2520, y: 160, w: 340, h: 20, kind: "stone" },
    { x: 3010, y: 160, w: 550, h: 20, kind: "stone" },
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
      x: 1980,
      y: 180,
      ropeLength: 185,
      unlockedBy: ["sig-3-4-sun-a"],
    },
  ],
  hazards: [
    { id: "gears-3-4-pit", x: 904, y: 760, w: 162, h: 40, kind: "gears" },
    { id: "gears-3-4-lower", x: 1804, y: 760, w: 162, h: 40, kind: "gears" },
    { id: "gears-3-4-mid", x: 2264, y: 760, w: 252, h: 40, kind: "gears" },
    { id: "gears-3-4-latch", x: 2864, y: 760, w: 120, h: 40, kind: "gears" },
  ],
  sentries: [],
  sunseeds: [
    { id: "3-4-a", x: 330, y: 614 },
    { id: "3-4-b", x: 1130, y: 614 },
    { id: "3-4-c", x: 1560, y: 374 },
    { id: "3-4-d", x: 2080, y: 614 },
    { id: "3-4-e", x: 2300, y: 374 },
    { id: "3-4-f", x: 2650, y: 154 },
  ],
  fuelNuts: [],
  checkpoints: [
    { id: "cp-3-4-a", x: 150, y: 620 },
    { id: "cp-3-4-b", x: 1110, y: 620 },
    { id: "cp-3-4-c", x: 2050, y: 620 },
    { id: "cp-3-4-d", x: 2200, y: 380 },
    { id: "cp-3-4-e", x: 3100, y: 160 },
  ],
  exitGate: { x: 3480, y: 92, w: 56, h: 68 },
  hints: [
    { x: 420, y: 540, text: "HAMSY: Pull the Intake Valve! FOXY: Climb the arches and route the 3-prism Sun beam!" },
    { x: 1180, y: 500, text: "HAMSY: Roll the duct, pressurize the Sap Nozzle & pull the lower gate! FOXY: Align the prism beam to unlock the Bird-Rope!" },
    { x: 1660, y: 330, text: "FOXY: [E] Bird-Rope over the 320px chasm! HAMSY: Bounce the first pad across the 170px root pit!" },
    { x: 2060, y: 520, text: "Chain the Sap Pads! FOXY: Rotate the upper prism down -> right to pressurize the crane pads!" },
  ],
  banter: [
    { id: "b34-1", speaker: "hamsy", text: "Overgrown Split-Lane Aqueduct! Something is still trickling under the roots.", triggerX: 70 },
    { id: "b34-2", speaker: "foxy", text: "I'll climb the arches and route the three-crystal Sun beam—meet you past the lower duct!", triggerX: 620 },
    { id: "b34-3", speaker: "hamsy", text: "Duct cleared! Sap nozzle latched—pressurizing the first bounce-sap pad!", triggerX: 1250 },
    { id: "b34-4", speaker: "foxy", text: "Prism chain A bloomed! The Bird-Rope is awake—swinging to the upper gallery!", triggerX: 1700 },
    { id: "b34-5", speaker: "hamsy", text: "Two pads down—now let's ride that crane up to the high deck!", triggerX: 1980 },
    { id: "b34-6", speaker: "foxy", text: "Prism B routed! The riser pads are live—come up and join me!", triggerX: 2320 },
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
