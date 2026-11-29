import type { StageModule } from "../../../schema.js";
import type { LevelDef } from "../../../../types.js";
import { COURTYARD_THEME_ID } from "../courtyard.theme.js";

export const ACT1_STAGE_1_LEVEL: LevelDef = {
  id: "act1-1",
  title: "ACT 1-1 · RIVETED COURTYARD",
  themeId: COURTYARD_THEME_ID,
  worldWidth: 1860,
  worldHeight: 560,
  jetpackUnlocked: false,
  puzzleFlow: [
    {
      id: "1-1-block-a",
      name: "Sealed Tunnel & Brass Hamster Wheel",
      zoneX: [20, 720],
      foxyExclusiveRole: "Climb 2 Foxy-height timber steps (70px rise) and cross High Gear Bridge 1",
      hamsyExclusiveRole: "Roll through 26px sealed riveted tunnel and run inside Brass Hamster Wheel 1 to extend Bridge 1 & unlock gates",
      exactSolution: "Hamsy rolls into alcove -> runs Wheel 1 -> Bridge 1 & upper lock open -> Foxy crosses -> both meet at Checkpoint 1",
      softlockGuard: "Sealed stone ceiling prevents Foxy dropping into tunnel; return step on ceiling prevents early-drop softlock",
    },
    {
      id: "1-1-block-b",
      name: "144px Shadow Dash Chasm & Latch Vent",
      zoneX: [720, 1340],
      foxyExclusiveRole: "Shadow Dash across 144px thorn chasm (NO rope — pure Dash!) and hold P1-only Plate",
      hamsyExclusiveRole: "Cross Bridge 2, roll 26px Latch Vent & flip Latch Lever so Bridge 2 locks open permanently",
      exactSolution: "Foxy Shadow Dashes chasm & holds P1 Plate -> Hamsy crosses & locks Bridge 2 -> Foxy hops over 62px Latch roof into Block C",
      softlockGuard: "Checkpoint 1 precedes chasm; 62px Latch roof is easily cleared by Foxy's 84px jump",
    },
    {
      id: "1-1-block-c",
      name: "Hamster Tower & Courtyard Exit",
      zoneX: [1340, 1860],
      foxyExclusiveRole: "Carry Hamsy on head & Fox-Toss [E] Hamsy up onto the high vent ledge",
      hamsyExclusiveRole: "Roll 26px vent & wrench Exit Lever to raise the Exit Gate",
      exactSolution: "Fox Toss Hamsy onto high ledge -> Hamsy vents & opens Exit Gate -> both enter 2P Exit",
      softlockGuard: "Open flat courtyard floor; zero traps",
    },
  ],
  spawnFoxy: { x: 40, y: 422 },
  spawnHamsy: { x: 88, y: 452 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 560, kind: "stone" },
    { x: 1840, y: 0, w: 20, h: 560, kind: "stone" },
    { x: 0, y: 0, w: 1860, h: 20, kind: "stone" },

    // --- BLOCK A (x=20..720): Minimal 2-step climb for Foxy, sealed 26px tunnel for Hamsy ---
    { x: 20, y: 478, w: 660, h: 82, kind: "mossy" },
    { x: 100, y: 408, w: 72, h: 14, kind: "timber" },
    { x: 152, y: 338, w: 72, h: 14, kind: "timber" },
    { x: 240, y: 268, w: 160, h: 184, kind: "tunnel_roof" },
    // Sealed valve alcove ceiling + escape-gated blocker wall + head-bonk-free return step
    { x: 400, y: 384, w: 260, h: 26, kind: "stone" },
    { x: 644, y: 286, w: 16, h: 26, kind: "stone" },
    { x: 408, y: 318, w: 64, h: 10, kind: "timber" },
    { x: 594, y: 410, w: 50, h: 42, kind: "tunnel_roof" },
    // Upper right landing parapet (Foxy simply drops down cleanly to Section B!)
    { x: 660, y: 268, w: 130, h: 22, kind: "mossy" },

    // --- BLOCK B (x=680..1344): Pure 144px Shadow Dash Chasm + 62px Latch Vent ---
    { x: 680, y: 478, w: 180, h: 82, kind: "mossy" },
    { x: 1004, y: 478, w: 340, h: 82, kind: "mossy" },
    { x: 1170, y: 416, w: 70, h: 36, kind: "tunnel_roof" },
    { x: 1240, y: 416, w: 104, h: 16, kind: "stone" },

    // --- BLOCK C (x=1344..1840): Fox Toss High Ledge + Exit ---
    { x: 1344, y: 478, w: 496, h: 82, kind: "mossy" },
    { x: 1456, y: 336, w: 180, h: 20, kind: "mossy" },
    { x: 1496, y: 266, w: 80, h: 44, kind: "tunnel_roof" },
    // Stone archway lintel above Exit Portcullis so nobody can jump over the locked gate!
    { x: 1690, y: 20, w: 18, h: 386, kind: "stone" },
  ],
  gearBridges: [
    {
      id: "bridge-1a",
      x: 400,
      y: 268,
      w: 260,
      h: 18,
      controlledBy: ["valve-1-bridge"],
      defaultExtended: false,
    },
    {
      id: "bridge-1b",
      x: 860,
      y: 478,
      w: 144,
      h: 18,
      controlledBy: ["plate-1-foxy", "valve-1-latch"],
      defaultExtended: false,
    },
  ],
  brassGates: [
    {
      id: "gate-1-shutter",
      x: 660,
      y: 410,
      w: 16,
      h: 68,
      controlledBy: ["valve-1-bridge"],
    },
    {
      id: "gate-1-alcove-escape",
      x: 644,
      y: 312,
      w: 16,
      h: 72,
      controlledBy: ["valve-1-bridge"],
    },
    {
      id: "gate-1-upper-lock",
      x: 662,
      y: 196,
      w: 16,
      h: 72,
      controlledBy: ["valve-1-bridge"],
    },
    {
      id: "gate-1-exit",
      x: 1690,
      y: 406,
      w: 18,
      h: 72,
      controlledBy: ["valve-1-exit"],
    },
  ],
  valves: [
    { id: "valve-1-bridge", x: 500, y: 478, kind: "valve", label: "BRIDGE 1" },
    { id: "valve-1-latch", x: 1290, y: 478, kind: "lever", label: "LOCK BRIDGE 2" },
    { id: "valve-1-exit", x: 1606, y: 336, kind: "lever", label: "EXIT GATE" },
  ],
  plates: [
    { id: "plate-1-foxy", x: 1068, y: 470, w: 48, h: 8, weightRule: "foxy" },
  ],
  birdRopes: [],
  hazards: [
    { id: "thorns-1", x: 864, y: 530, w: 136, h: 30, kind: "thorns" },
  ],
  sentries: [],
  sunseeds: [
    { id: "1-1-a", x: 188, y: 298 },
    { id: "1-1-b", x: 528, y: 234 },
    { id: "1-1-c", x: 560, y: 458 },
    { id: "1-1-d", x: 932, y: 414 },
    { id: "1-1-e", x: 1536, y: 318 },
  ],
  fuelNuts: [],
  checkpoints: [
    { id: "cp-1-b", x: 760, y: 478 },
    { id: "cp-1-c", x: 1370, y: 478 },
  ],
  exitGate: { x: 1756, y: 410, w: 56, h: 68 },
  hints: [
    { x: 316, y: 244, text: "HAMSY: ↓ Roll tunnel -> Wheel! · FOXY: climb top" },
    { x: 932, y: 368, text: "FOXY: [Shift] Shadow Dash -> P1 Plate!" },
    { x: 1472, y: 224, text: "HAMSTER TOWER -> FOXY [E] TOSS HAMSY UP!" },
  ],
  banter: [
    { id: "b1-1", speaker: "foxy", text: "Corvus took my heirloom! Stay out of my way, furball.", triggerX: 65 },
    { id: "b1-2", speaker: "hamsy", text: "Too tall for my riveted pipe? Stand back—mechanic at work!", triggerX: 280 },
    { id: "b1-3", speaker: "foxy", text: "Holding the plate—cross over and lock that latch!", triggerX: 1030 },
  ],
};

export const ACT1_STAGE_1_MODULE: StageModule = {
  id: "act1-1",
  worldId: "act1_courtyard",
  title: "1-1 Courtyard",
  shortLabel: "1-1",
  difficulty: "normal",
  source: {
    kind: "handcrafted",
    level: ACT1_STAGE_1_LEVEL,
  },
};
