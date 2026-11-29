import type { StageModule } from "../../../schema.js";
import type { LevelDef } from "../../../../types.js";
import { COURTYARD_THEME_ID } from "../courtyard.theme.js";

export const ACT1_STAGE_2_LEVEL: LevelDef = {
  id: "act1-2",
  title: "ACT 1-2 · BIRD-ANCHOR TOWER",
  themeId: COURTYARD_THEME_ID,
  worldWidth: 1720,
  worldHeight: 600,
  jetpackUnlocked: false,
  puzzleFlow: [
    {
      id: "1-2-block-a",
      name: "Fox-Toss Wheel & 270px Bird-Anchor Chasm",
      zoneX: [20, 880],
      foxyExclusiveRole: "Toss Hamsy [E] onto 138px shelf, cast rope onto Bird 1 [E], pump swing across 270px chasm (un-dashable!) to P1 Plate",
      hamsyExclusiveRole: "Roll 26px pipe and sprint inside Hamster Wheel 1 to wake Bird 1",
      exactSolution: "Fox Toss Hamsy -> Hamsy runs Wheel 1 -> Foxy ties rope to Bird 1 & swings across chasm to P1 Plate -> Hamsy crosses Lower Bridge 1",
      softlockGuard: "Chasm fall respawns at start; Hamsy safely drops from shelf to ground",
    },
    {
      id: "1-2-block-b",
      name: "280px Multi-Swing Bird 2 & Flush Exit Terrace",
      zoneX: [880, 1720],
      foxyExclusiveRole: "Step onto mid tower (clean 2 steps), cast rope onto Bird 2 [E], pump 2-3 swings across 280px gap to Top P1 Plate",
      hamsyExclusiveRole: "Walk across flush Upper Bridge, roll 26px Terrace Vent & wrench Exit Lever",
      exactSolution: "Foxy pumps Bird 2 rope across 280px gap -> holds Top P1 Plate -> Hamsy crosses flush Upper Bridge & opens Exit Portcullis",
      softlockGuard: "Checkpoint 1 at x=820; clean 2-step climb (52px/52px) works effortlessly for BOTH characters with zero clutter",
    },
  ],
  spawnFoxy: { x: 46, y: 454 },
  spawnHamsy: { x: 102, y: 484 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 600, kind: "stone" },
    { x: 1700, y: 0, w: 20, h: 600, kind: "stone" },
    { x: 0, y: 0, w: 1720, h: 20, kind: "stone" },

    // --- BLOCK A (x=20..880) ---
    { x: 20, y: 512, w: 430, h: 88, kind: "mossy" },
    { x: 230, y: 374, w: 210, h: 20, kind: "mossy" },
    { x: 274, y: 304, w: 72, h: 44, kind: "tunnel_roof" },
    // 270px Chasm (x=450..720) — IMPOSSIBLE to Dash across!
    { x: 720, y: 512, w: 380, h: 88, kind: "mossy" },

    // --- BLOCK B (x=880..1700): Only 2 clean 52px steps up to Mid Platform! ---
    { x: 870, y: 460, w: 80, h: 14, kind: "timber" },
    { x: 966, y: 408, w: 134, h: 20, kind: "mossy" },
    // 280px LARGE Multi-Swing Gap (x=1100..1380) -> Flush Exit Terrace at y=408 (ZERO lip!)
    { x: 1380, y: 408, w: 320, h: 192, kind: "mossy" },
    { x: 1456, y: 342, w: 66, h: 40, kind: "tunnel_roof" },
    // Stone archway lintel above Exit Portcullis so Foxy can never overshoot-fly past the locked gate!
    { x: 1584, y: 20, w: 18, h: 316, kind: "stone" },
  ],
  gearBridges: [
    {
      id: "bridge-2-chasm",
      x: 450,
      y: 512,
      w: 270,
      h: 18,
      controlledBy: ["plate-2-low-foxy"],
      defaultExtended: false,
    },
    {
      id: "bridge-2-upper",
      x: 1100,
      y: 408,
      w: 280,
      h: 18,
      controlledBy: ["plate-2-top-foxy", "valve-2-exit"],
      defaultExtended: false,
    },
  ],
  brassGates: [
    {
      id: "gate-2-exit",
      x: 1584,
      y: 336,
      w: 18,
      h: 72,
      controlledBy: ["valve-2-exit"],
    },
  ],
  valves: [
    { id: "valve-2-ring", x: 398, y: 374, kind: "valve", label: "WAKE BIRD 1" },
    { id: "valve-2-exit", x: 1550, y: 408, kind: "lever", label: "LOCK BRIDGE & EXIT" },
  ],
  plates: [
    { id: "plate-2-low-foxy", x: 744, y: 504, w: 48, h: 8, weightRule: "foxy" },
    { id: "plate-2-top-foxy", x: 1396, y: 400, w: 44, h: 8, weightRule: "foxy" },
  ],
  birdRopes: [
    { id: "rope-2-1", x: 585, y: 324, ropeLength: 185, unlockedBy: ["valve-2-ring"] },
    { id: "rope-2-2", x: 1240, y: 210, ropeLength: 185 },
  ],
  hazards: [
    { id: "gears-2-1", x: 454, y: 570, w: 262, h: 30, kind: "gears" },
    { id: "gears-2-2", x: 1104, y: 570, w: 272, h: 30, kind: "gears" },
  ],
  sentries: [],
  sunseeds: [
    { id: "1-2-a", x: 310, y: 356 },
    { id: "1-2-b", x: 585, y: 448 },
    { id: "1-2-c", x: 1030, y: 372 },
    { id: "1-2-d", x: 1240, y: 318 },
    { id: "1-2-e", x: 1490, y: 390 },
  ],
  fuelNuts: [],
  checkpoints: [
    { id: "cp-2-mid", x: 820, y: 512 },
  ],
  exitGate: { x: 1624, y: 340, w: 56, h: 68 },
  hints: [
    { x: 184, y: 426, text: "1) FOXY [E] TOSS HAMSY -> Wheel wakes Bird 1!" },
    { x: 585, y: 282, text: "2) FOXY [E] TIE ROPE TO BIRD · A/D Pump · Space Launch!" },
    { x: 1240, y: 170, text: "3) LARGE GAP: Pump A/D 2-3 swings -> Top P1 Plate!" },
  ],
  banter: [
    { id: "b2-1", speaker: "hamsy", text: "That little bird's asleep! Toss me up to the wheel to wake it!", triggerX: 90 },
    { id: "b2-2", speaker: "foxy", text: "Bird's awake! Tying my rope on—pumping momentum across!", triggerX: 520 },
  ],
};

export const ACT1_STAGE_2_MODULE: StageModule = {
  id: "act1-2",
  worldId: "act1_courtyard",
  title: "1-2 Bird Tower",
  shortLabel: "1-2",
  difficulty: "normal",
  source: {
    kind: "handcrafted",
    level: ACT1_STAGE_2_LEVEL,
  },
};
