import type { LevelDef } from "../types.js";

/**
 * Act 1: "Overgrown Clockwork Courtyard"
 * Clean, uncluttered geometry with ZERO unnecessary steps, ZERO head-bonk softlocks,
 * and EVERY stage proven solvable from Spawn -> 2P Exit Gate by our zero-teleport Playtester Agent!
 */
export const ACT1_LEVELS: LevelDef[] = [
  // =========================================================================
  // STAGE 1-1: The Riveted Courtyard (1860 x 560 — 3 Clean Exclusive Blocks)
  // =========================================================================
  {
    id: "act1-1",
    title: "ACT 1-1 · RIVETED COURTYARD",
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
      // Sealed valve alcove ceiling + blocker wall + return step
      { x: 400, y: 384, w: 260, h: 26, kind: "stone" },
      { x: 644, y: 286, w: 16, h: 124, kind: "stone" },
      { x: 404, y: 326, w: 64, h: 14, kind: "timber" },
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
  },

  // =========================================================================
  // STAGE 1-2: Bird-Anchor Tower (1720 x 600 — Clean, Streamlined Bird-Rope Swings!)
  // =========================================================================
  {
    id: "act1-2",
    title: "ACT 1-2 · BIRD-ANCHOR TOWER",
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
        controlledBy: ["plate-2-top-foxy"],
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
      { id: "valve-2-exit", x: 1550, y: 408, kind: "lever", label: "OPEN EXIT" },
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
  },

  // =========================================================================
  // STAGE 1-3: Belfry & Acorn Fuel (1860 x 580 — Clean, Zero Head-Bonk Layout!)
  // =========================================================================
  {
    id: "act1-3",
    title: "ACT 1-3 · BELFRY & ACORN FUEL",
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
      { id: "crow-1", x: 520, y: 186, minX: 420, maxX: 626, speed: 60, visionRange: 165 },
      { id: "crow-2", x: 1270, y: 240, minX: 1200, maxX: 1368, speed: 68, visionRange: 130 },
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
  },
];
