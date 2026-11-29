import type { StageModule } from "../../../schema.js";
import type { LevelDef } from "../../../../types.js";
import { COURTYARD_THEME_ID } from "../courtyard.theme.js";

export const ACT1_STAGE_3_LEVEL: LevelDef = {
  id: "act1-3",
  title: "ACT 1-3 · BELFRY & ACORN FUEL",
  themeId: COURTYARD_THEME_ID,
  worldWidth: 1860,
  worldHeight: 580,
  jetpackUnlocked: true,
  puzzleFlow: [
    {
      id: "1-3-block-a",
      name: "Crow Balcony & Sub-Tunnel Fuel Acorn",
      zoneX: [20, 960],
      foxyExclusiveRole: "Deploy Clockwork Decoy [F] to distract Crow Sentry #1 above the launch deck",
      hamsyExclusiveRole: "Roll 26px tunnel for Fuel Acorn Nut #1, then fire 1 Nut-Jetpack burst to Belfry Lever 1",
      exactSolution: "Hamsy grabs Fuel Nut #1 in tunnel -> Foxy drops Decoy for Crow #1 -> Hamsy Nut-Jetpacks to Lever 1 -> Span 2 Bridge extends",
      softlockGuard: "Tunnel exits cleanly via 32px step even at 0 fuel; Fuel Nut #1 regrows if wasted",
    },
    {
      id: "1-3-block-b",
      name: "Caged Fuel Acorn #2 & Balcony-to-Terrace Finale",
      zoneX: [960, 1860],
      foxyExclusiveRole: "Tie rope onto Bird Anchor [E] to swing up to Crow #2 Balcony, Decoy Crow #2, press P1 Plate to free Nut #2, then drop onto Finale Bridge!",
      hamsyExclusiveRole: "Collect released Fuel Nut #2, Nut-Jetpack up to Vault Terrace, roll vent & run Finale Wheel to extend Finale Bridge & open Exit Gate",
      exactSolution: "Foxy swings onto Crow #2 Balcony & holds P1 Plate -> Cage opens -> Hamsy grabs Nut #2, Nut-Jetpacks to Vault & runs Finale Wheel -> Foxy crosses flush Finale Bridge from balcony!",
      softlockGuard: "Zero head-bonk: Finale Bridge sits flush between Crow #2 Balcony (y=224 -> drops cleanly to y=294) and Finale Terrace (y=294), completely clear of Cage Roof (x=1320..1384)!",
    },
  ],
  spawnFoxy: { x: 52, y: 372 },
  spawnHamsy: { x: 108, y: 402 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 580, kind: "stone" },
    { x: 1840, y: 0, w: 20, h: 580, kind: "stone" },
    { x: 0, y: 0, w: 1860, h: 20, kind: "stone" },

    // --- BLOCK A (x=20..960) ---
    { x: 20, y: 432, w: 212, h: 148, kind: "mossy" },
    // Riveted tunnel below center pier; open 60px drop-in mouth on right (x=692..752) with clean step at y=466!
    { x: 408, y: 432, w: 284, h: 40, kind: "tunnel_roof" },
    { x: 408, y: 498, w: 344, h: 82, kind: "stone" },
    { x: 716, y: 466, w: 36, h: 12, kind: "timber" },
    { x: 752, y: 432, w: 216, h: 148, kind: "mossy" },
    { x: 396, y: 224, w: 264, h: 24, kind: "mossy" },
    // Timber Scaffold offset right to x=786 so x=692..786 is a wide, head-bonk-free Nut-Jetpack launch chute!
    { x: 786, y: 294, w: 182, h: 22, kind: "timber" },

    // --- BLOCK B (x=960..1840): Clean Balcony -> Flush Finale Bridge -> Vault Terrace! ---
    { x: 1088, y: 432, w: 404, h: 148, kind: "mossy" },
    // Crow #2 Upper Balcony (y=278: 154px above ground so ONLY Bird Anchor swing reaches it, clean 16px drop onto Finale Bridge!)
    { x: 1200, y: 278, w: 196, h: 24, kind: "mossy" },
    // Small Brass Nut Cage Roof (y=366, x=1320..1396 -> COMPLETELY CLEAR of Finale Bridge at x=1396..1492, y=294!)
    { x: 1320, y: 366, w: 76, h: 16, kind: "stone" },
    // Finale Vault Terrace (y=294)
    { x: 1492, y: 294, w: 348, h: 286, kind: "mossy" },
    { x: 1554, y: 224, w: 72, h: 44, kind: "tunnel_roof" },
    // Stone archway lintel above Finale Portcullis so nobody can jump over the locked gate!
    { x: 1730, y: 20, w: 18, h: 202, kind: "stone" },
  ],
  gearBridges: [
    {
      id: "bridge-3-main",
      x: 232,
      y: 432,
      w: 176,
      h: 18,
      controlledBy: [],
      defaultExtended: true,
    },
    {
      id: "bridge-3-span2",
      x: 968,
      y: 432,
      w: 120,
      h: 18,
      controlledBy: ["lever-3-belfry1"],
      defaultExtended: false,
    },
    // Cleanly connects right edge of Crow #2 Balcony drop (x=1396) to Finale Terrace (x=1492) — ZERO head-bonk!
    {
      id: "bridge-3-finale",
      x: 1396,
      y: 294,
      w: 96,
      h: 18,
      controlledBy: ["lever-3-vault"],
      defaultExtended: false,
    },
  ],
  brassGates: [
    {
      id: "gate-3-nut-cage",
      x: 1320,
      y: 382,
      w: 16,
      h: 50,
      controlledBy: ["plate-3-foxy-cage"],
    },
    {
      id: "gate-3-finale",
      x: 1730,
      y: 222,
      w: 18,
      h: 72,
      controlledBy: ["lever-3-vault"],
    },
  ],
  valves: [
    { id: "lever-3-belfry1", x: 840, y: 294, kind: "lever", label: "SPAN 2 BRIDGE" },
    { id: "lever-3-vault", x: 1666, y: 294, kind: "valve", label: "FINALE GATE & BRIDGE" },
  ],
  plates: [
    { id: "plate-3-foxy-cage", x: 1266, y: 270, w: 48, h: 8, weightRule: "foxy" },
  ],
  birdRopes: [
    { id: "rope-3-crow2", x: 1054, y: 162, ropeLength: 165 },
  ],
  hazards: [
    { id: "pit-3-a", x: 234, y: 552, w: 172, h: 28, kind: "gears" },
    { id: "pit-3-b", x: 970, y: 552, w: 116, h: 28, kind: "gears" },
  ],
  sentries: [
    {
      id: "crow-1",
      x: 520,
      y: 256,
      minX: 412,
      maxX: 640,
      speed: 68,
      visionRange: 270,
      visionHeight: 155,
    },
    {
      id: "crow-2",
      x: 1270,
      y: 240,
      minX: 1200,
      maxX: 1378,
      speed: 74,
      visionRange: 225,
      visionHeight: 150,
    },
  ],
  sunseeds: [
    { id: "1-3-a", x: 320, y: 392 },
    { id: "1-3-b", x: 694, y: 356 },
    { id: "1-3-c", x: 524, y: 168 },
    { id: "1-3-d", x: 1210, y: 392 },
    { id: "1-3-e", x: 1590, y: 276 },
  ],
  fuelNuts: [
    { id: "nut-3-1", x: 548, y: 482 },
    { id: "nut-3-2", x: 1372, y: 416 },
  ],
  checkpoints: [
    { id: "cp-3-mid", x: 1118, y: 432 },
  ],
  exitGate: { x: 1770, y: 226, w: 56, h: 68 },
  hints: [
    { x: 548, y: 410, text: "HAMSY: Roll tunnel for FUEL NUT! · FOXY: [F] Decoy Crow!" },
    { x: 794, y: 382, text: "HAMSY: Hold [Enter] -> 1x NUT-JETPACK BURST!" },
    { x: 1254, y: 174, text: "FOXY: [F] Decoy Crow -> [E] Rope Bird -> P1 Plate frees Nut #2!" },
  ],
  banter: [
    { id: "b3-1", speaker: "hamsy", text: "Acorn Jetpack's dry! I need a Fuel Nut from that riveted tunnel!", triggerX: 80 },
    { id: "b3-2", speaker: "foxy", text: "Got a Decoy for the crow—grab the nut and blast up to that lever!", triggerX: 350 },
    { id: "b3-3", speaker: "corvus", text: "CAW! Locked the last Fuel Acorn in my brass cage! Good luck, pests!", triggerX: 1110 },
  ],
};

export const ACT1_STAGE_3_MODULE: StageModule = {
  id: "act1-3",
  worldId: "act1_courtyard",
  title: "1-3 Belfry Fuel",
  shortLabel: "1-3",
  difficulty: "normal",
  source: {
    kind: "handcrafted",
    level: ACT1_STAGE_3_LEVEL,
  },
};
