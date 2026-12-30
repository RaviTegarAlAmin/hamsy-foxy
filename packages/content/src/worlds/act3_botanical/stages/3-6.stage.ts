import type { LevelDef, StageModule } from "@hamsy/engine";
import type { KineticsPluginProps } from "../../../props/dynamic_kinetics.plugin.js";
import type { BotanicalConservatoryProps } from "../../../props/botanical_conservatory/types.js";
import { BOTANICAL_THEME_ID } from "../botanical.theme.js";

const BOTANICAL_3_6: BotanicalConservatoryProps = {
  sunEmitters: [
    { id: "em-3-6-a", x: 320, y: 670, dir: "right", maxRange: 360 },
  ],
  sunPrisms: [
    {
      id: "prism-3-6-a",
      x: 360,
      y: 640,
      w: 32,
      h: 60,
      dir: "down",
      allowedDirs: ["down", "up"],
      role: "foxy",
    },
  ],
  solarBlooms: [
    {
      id: "bloom-3-6-a",
      x: 362,
      y: 585,
      w: 28,
      h: 30,
      targetId: "sig-3-6-sun-a",
      latch: true,
    },
  ],
  sapNozzles: [
    {
      id: "nozzle-3-6-b",
      x: 1950,
      y: 670,
      w: 34,
      h: 22,
      targetId: "sig-3-6-sap-b",
      latch: true,
    },
  ],
  sapPads: [
    {
      id: "pad-3-6-vault",
      x: 2110,
      y: 690,
      w: 46,
      h: 10,
      bounceVy: -700,
      boostVx: 60,
      controlledBy: ["sig-3-6-sap-b"],
      defaultActive: false,
    },
  ],
};

const KINETICS_3_6: KineticsPluginProps = {
  trapPlatforms: [
    {
      id: "flip-3-6-traverse",
      kind: "timed_flip",
      x: 1740,
      y: 700,
      w: 84,
      h: 14,
      solidSec: 2.8,
      openSec: 1.0,
      phaseSec: 0.3,
    },
  ],
};

export const ACT3_STAGE_6_LEVEL: LevelDef = {
  id: "act3-6",
  title: "3-6 · Sunken Root Vaults",
  themeId: BOTANICAL_THEME_ID,
  worldWidth: 3600,
  worldHeight: 880,
  jetpackUnlocked: false,
  puzzleFlow: [
    {
      id: "3-6-block-a",
      name: "Sunken Root Intake Valve & Prism-Unlocked Bird-Rope",
      zoneX: [20, 780],
      foxyExclusiveRole: "Rotate prism-3-6-a up so the emitter beam hits bloom-3-6-a and latches sig-3-6-sun-a, unlocking rope-3-6-a over the chasm",
      hamsyExclusiveRole: "Pull valve-3-6-intake on the vault floor so gate-3-6-intake opens for both heroes",
      exactSolution: "Hamsy pulls valve-3-6-intake -> gate-3-6-intake opens; Foxy rotates prism-3-6-a up -> bloom-3-6-a lights sig-3-6-sun-a -> rope-3-6-a unlocks -> both pass into the Root Vaults",
      softlockGuard: "Both keys sit before the gate/chasm; the rope cannot be used until the Sun-Prism signal latches and the intake gate only opens from Hamsy's latch valve",
    },
    {
      id: "3-6-block-b",
      name: "280px Bird-Rope Chasm, Crow Sentry & Foxy Plate Bridge",
      zoneX: [780, 1360],
      foxyExclusiveRole: "Swing unlocked rope-3-6-a across the 280px root chasm, land on the right deck, hold plate-3-6-foxy to extend bridge-3-6-chasm, and decoy Crow 1 with a Clockwork Decoy",
      hamsyExclusiveRole: "Cross bridge-3-6-chasm while Foxy weights the foxy-only plate, then advance past the distracted Crow Sentry",
      exactSolution: "Foxy swings rope-3-6-a -> lands right deck -> stands on plate-3-6-foxy and drops Clockwork Decoy -> bridge-3-6-chasm extends -> Hamsy crosses chasm -> both reach the root trench",
      softlockGuard: "280px chasm exceeds Foxy Shadow Dash; Foxy's decoy range covers Crow 1; bridge control is locked to a foxy-only plate while the chasm is un-jumpable for Hamsy",
    },
    {
      id: "3-6-block-c",
      name: "26px Root Duct, Mid-Gate Valve & Timed Flip Trench",
      zoneX: [1360, 2160],
      foxyExclusiveRole: "Shadow-dash across the root trench and over the 66px-high duct roof, then drop cleanly to the far duct deck",
      hamsyExclusiveRole: "Jump the root trench, roll the 26px Root Duct at x=1420, pull valve-3-6-mid to open gate-3-6-mid, and cross flip-3-6-traverse",
      exactSolution: "Hamsy jumps trench and rolls under duct at x=1420..1510 -> pulls valve-3-6-mid -> gate-3-6-mid opens; Foxy shadow-dashes across the gap and over the duct roof y=634 -> both cross flip-3-6-traverse (2.8s solid) to static vault deck y=700",
      softlockGuard: "Duct clearance is 26px (Hamsy-only) and roof is 66px above floor (Foxy clears); static decks flank the single timed flip; valve latches gate open",
    },
    {
      id: "3-6-block-d",
      name: "Pressurized Bounce-Sap Vault & Upper Gallery",
      zoneX: [2160, 2600],
      foxyExclusiveRole: "Stand on pad-3-6-vault and bounce 220px to the upper gallery y=480 after Hamsy pressurizes it",
      hamsyExclusiveRole: "Activate nozzle-3-6-b on the lower vault deck to pressurize pad-3-6-vault, then bounce both heroes to the upper gallery",
      exactSolution: "Hamsy activates nozzle-3-6-b -> sig-3-6-sap-b latches -> pad-3-6-vault pressurizes -> both bounce from x=2110 deck y=700 to gallery x=2250..2550 y=480 -> drop to dome approach floor y=700",
      softlockGuard: "Pad pressurization is gated behind Hamsy's latch nozzle; the upper gallery is a 300px static mossy deck and the drop lands on the wide far floor x=2500..3580",
    },
    {
      id: "3-6-block-e",
      name: "Conservatory Dome Approach, Crow Lookout & Exit",
      zoneX: [2600, 3580],
      foxyExclusiveRole: "Decoy the far Crow 2 sentry and escort the pair through gate-3-6-dome",
      hamsyExclusiveRole: "Cross the dome approach, pull valve-3-6-dome to open gate-3-6-dome, and enter the Conservatory Dome exit with Foxy",
      exactSolution: "Both land on far deck y=700 -> Foxy decoys Crow 2 -> Hamsy pulls valve-3-6-dome -> gate-3-6-dome opens -> both enter exitGate together",
      softlockGuard: "Checkpoint cp-3-6-e precedes Crow 2; gate-3-6-dome opens only from Hamsy's latched dome valve; no unstable surface touches the dome exit",
    },
  ],
  spawnFoxy: { x: 48, y: 648 },
  spawnHamsy: { x: 100, y: 678 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 880, kind: "stone" },
    { x: 3580, y: 0, w: 20, h: 880, kind: "stone" },
    { x: 0, y: 0, w: 3600, h: 20, kind: "stone" },

    // Block A: Root Intake floor + lintel wall
    { x: 20, y: 700, w: 760, h: 180, kind: "stone" },
    { x: 560, y: 20, w: 18, h: 608, kind: "stone" },

    // Block B/C: Right root deck, root trench, 26px Hamsy duct, and mid gate wall
    { x: 1060, y: 700, w: 260, h: 180, kind: "stone" },
    { x: 1200, y: 634, w: 120, h: 10, kind: "mossy" },
    { x: 1320, y: 726, w: 60, h: 154, kind: "stone" },
    { x: 1380, y: 700, w: 320, h: 180, kind: "stone" },
    { x: 1420, y: 634, w: 90, h: 40, kind: "tunnel_roof" },
    { x: 1600, y: 20, w: 18, h: 608, kind: "stone" },

    // Block D/E: Lower vault deck, upper gallery, far dome deck, and dome gate wall
    { x: 1870, y: 700, w: 290, h: 180, kind: "stone" },
    { x: 2250, y: 480, w: 300, h: 24, kind: "mossy" },
    { x: 2500, y: 700, w: 1080, h: 180, kind: "stone" },
    { x: 3000, y: 20, w: 18, h: 608, kind: "stone" },
  ],
  gearBridges: [
    {
      id: "bridge-3-6-chasm",
      x: 780,
      y: 700,
      w: 280,
      h: 18,
      controlledBy: ["plate-3-6-foxy"],
      defaultExtended: false,
    },
  ],
  brassGates: [
    {
      id: "gate-3-6-intake",
      x: 560,
      y: 628,
      w: 18,
      h: 72,
      controlledBy: ["valve-3-6-intake"],
    },
    {
      id: "gate-3-6-mid",
      x: 1600,
      y: 628,
      w: 18,
      h: 72,
      controlledBy: ["valve-3-6-mid"],
    },
    {
      id: "gate-3-6-dome",
      x: 3000,
      y: 628,
      w: 18,
      h: 72,
      controlledBy: ["valve-3-6-dome"],
    },
  ],
  valves: [
    { id: "valve-3-6-intake", x: 500, y: 700, kind: "lever", label: "ROOT INTAKE" },
    { id: "valve-3-6-mid", x: 1550, y: 700, kind: "lever", label: "ROOT MID GATE" },
    { id: "valve-3-6-dome", x: 2940, y: 700, kind: "lever", label: "DOME GATE" },
  ],
  plates: [
    {
      id: "plate-3-6-foxy",
      x: 1160,
      y: 692,
      w: 48,
      h: 8,
      weightRule: "foxy",
    },
  ],
  birdRopes: [
    {
      id: "rope-3-6-a",
      x: 920,
      y: 500,
      ropeLength: 125,
      unlockedBy: ["sig-3-6-sun-a"],
    },
  ],
  hazards: [
    { id: "gears-3-6-chasm", x: 784, y: 840, w: 272, h: 40, kind: "gears" },
    { id: "gears-3-6-trench", x: 1704, y: 840, w: 166, h: 40, kind: "gears" },
  ],
  sentries: [
    {
      id: "crow-3-6-1",
      x: 1400,
      y: 552,
      minX: 1400,
      maxX: 1500,
      speed: 60,
      visionRange: 190,
      visionHeight: 150,
    },
    {
      id: "crow-3-6-2",
      x: 3200,
      y: 552,
      minX: 3200,
      maxX: 3320,
      speed: 60,
      visionRange: 190,
      visionHeight: 150,
    },
  ],
  sunseeds: [
    { id: "3-6-a", x: 430, y: 694 },
    { id: "3-6-b", x: 690, y: 694 },
    { id: "3-6-c", x: 980, y: 630 },
    { id: "3-6-d", x: 1650, y: 694 },
    { id: "3-6-e", x: 2760, y: 694 },
  ],
  fuelNuts: [],
  checkpoints: [
    { id: "cp-3-6-a", x: 180, y: 700 },
    { id: "cp-3-6-b", x: 620, y: 700 },
    { id: "cp-3-6-c", x: 1880, y: 700 },
    { id: "cp-3-6-d", x: 2280, y: 480 },
    { id: "cp-3-6-e", x: 2560, y: 700 },
  ],
  exitGate: { x: 3500, y: 632, w: 56, h: 68 },
  hints: [
    { x: 330, y: 550, text: "FOXY: Rotate Sun-Prism A to unlock the Bird-Rope! HAMSY: Pull the Intake Valve!" },
    { x: 880, y: 460, text: "FOXY: [E] Bird-Rope 280px -> Decoy Crow & hold the Foxy Plate!" },
    { x: 1400, y: 560, text: "HAMSY: Roll the 26px Root Duct -> Pull Mid Valve! FOXY: Shadow-Dash over the roof!" },
  ],
  banter: [
    { id: "b36-1", speaker: "hamsy", text: "Sunken Root Vaults! Corvus's sentries have been nesting down here for ages.", triggerX: 70 },
    { id: "b36-2", speaker: "foxy", text: "I'll rotate the prism to unlock the Bird-Rope—you pull the Intake Valve so we both get through!", triggerX: 320 },
    { id: "b36-3", speaker: "foxy", text: "Crow sentry ahead! Dropping a Clockwork Decoy—cross while it's watching the decoy!", triggerX: 760 },
    { id: "b36-4", speaker: "hamsy", text: "Duct clear and latch set! Mind the timed flip—stone rest deck waits on the far side!", triggerX: 1400 },
    { id: "b36-5", speaker: "foxy", text: "Upper gallery crossed! Hamsy's dome valve opens the way—Corvus is just beyond those roots!", triggerX: 2250 },
  ],
  pluginProps: {
    botanical: BOTANICAL_3_6,
    kinetics: KINETICS_3_6,
  },
};

export const ACT3_STAGE_6_MODULE: StageModule = {
  id: "act3-6",
  worldId: "world_3_botanical",
  title: "3-6 · Sunken Root Vaults",
  shortLabel: "3-6",
  difficulty: "hard",
  source: {
    kind: "handcrafted",
    level: ACT3_STAGE_6_LEVEL,
  },
};
