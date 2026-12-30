import type { StageModule } from "@hamsy/engine";
import type { LevelDef } from "@hamsy/engine";
import { COURTYARD_THEME_ID } from "../courtyard.theme.js";

export const ACT1_STAGE_4_LEVEL: LevelDef = {
  id: "act1-4",
  title: "ACT 1-4 · CLOCKWORK AQUEDUCT",
  themeId: COURTYARD_THEME_ID,
  worldWidth: 4000,
  worldHeight: 760,
  jetpackUnlocked: true,
  puzzleFlow: [
    {
      id: "1-4-block-1",
      name: "Timber Roll Deck & Aqueduct Crossing",
      zoneX: [20, 980],
      foxyExclusiveRole:
        "Leap or Shadow-Dash [Shift] over rolling timber logs and drop Clockwork Decoy [F] to freeze Crow Sentry #1 above the falling-block aqueduct span",
      hamsyExclusiveRole:
        "Duck into the recessed 26px floor trenches beneath rolling logs, then time the timed-flip grate and crumbling stone blocks with Foxy",
      exactSolution:
        "Hamsy shelters in 26px trenches as logs roll overhead while Foxy jumps/dashes -> Foxy Decoys Crow #1 -> both cross timed-flip grate & falling blocks to Split Entry Deck",
      softlockGuard:
        "Safe 240px spawn deck keeps logs clear of spawns; trenches have 26px step-out height and falling blocks respawn after 2.0s",
    },
    {
      id: "1-4-block-2",
      name: "Heavy-Drop Split Threshold & Upper Valve #1",
      zoneX: [980, 1660],
      foxyExclusiveRole:
        "Trigger the heavy-drop grate to fall into the Lower Flooded Sluiceway (y=600) and leap/Shadow-Dash past the lower rolling timber logs",
      hamsyExclusiveRole:
        "Cross the heavy-drop grate safely, roll through the 26px steam pipe vent onto the Upper Pipe Catwalk (y=368), hop falling blocks, and turn Valve #1 to unlock Sluice Bridge #1",
      exactSolution:
        "Foxy falls through heavy-drop grate to Lower Sluiceway while Hamsy crosses intact into 26px upper vent -> Hamsy crosses falling blocks -> turns Valve #1 -> extends Lower Bridge #1 & opens Lower Gate #1",
      softlockGuard:
        "26px steam vent + stone bulkhead prevent Foxy from entering Upper Catwalk; Lower Gate #1 bulkhead prevents Foxy from bypassing Valve #1; Checkpoint 2 sits right before split",
    },
    {
      id: "1-4-block-3",
      name: "Dual-Deck Sluiceway Lock & Lower P1 Plate",
      zoneX: [1660, 2260],
      foxyExclusiveRole:
        "Cross Sluice Bridge #1, Decoy [F] or Dash past Crow Sentry #2, and hold the Lower P1 Plate to open Hamsy's Upper Brass Gate",
      hamsyExclusiveRole:
        "Roll the second steam vent, pass the opened Upper Brass Gate, turn Upper Valve #2 to extend Lower Bridge #2 & open Lower Gate #2, then drop to Reunion Checkpoint #3",
      exactSolution:
        "Foxy crosses Bridge #1, bypasses Crow #2, stands on Lower P1 Plate -> Hamsy passes Upper Gate -> activates Valve #2 -> Foxy crosses Bridge #2 and both reunite at Checkpoint #3",
      softlockGuard:
        "Valve #2 sits past Upper Gate within Bridge #2 span so neither hero can bypass the mutual lock; Foxy can step off P1 Plate once Hamsy clears the gate",
    },
    {
      id: "1-4-block-4",
      name: "Bobbing Bird-Anchor Chasm & Swoop-Birds",
      zoneX: [2260, 3140],
      foxyExclusiveRole:
        "Drop Decoy [F] to pause the Vertical Swoop-Birds, grab the bobbing Bird-Anchor [E] across the 290px chasm, and stand on the far P1 Plate to extend the chasm bridge",
      hamsyExclusiveRole:
        "Wait safely on the launch pier until Foxy swings across the chasm and holds the far P1 Plate, then sprint across the extended Gear Bridge to Checkpoint #4",
      exactSolution:
        "Foxy Decoys Swoop-Bird #1 -> pendulum-swings Bird-Anchor across 290px chasm -> holds far P1 Plate -> Hamsy crosses extended bridge -> Foxy Decoys Swoop-Bird #2 to Checkpoint #4",
      softlockGuard:
        "290px chasm exceeds Foxy's 245px Shadow-Dash cap (zero dash bypass); Foxy stays on P1 Plate until Hamsy reaches solid Landing Pier",
    },
    {
      id: "1-4-block-5",
      name: "Chained Nut-Jetpack Sluice Spire, Finale Lever & Bird-Wire #2 Chasm",
      zoneX: [3140, 3980],
      foxyExclusiveRole:
        "Hold the Chasm P1 Plate for Hamsy, then once Hamsy pulls the High Valve Lever, pendulum-swing Bird-Wire #2 [E] across the 260px Finale Chasm to the Exit Plaza and hold the Exit P1 Plate to extend the Finale Bridge",
      hamsyExclusiveRole:
        "Cross the extended chasm bridge, chain two Fuel Acorn Nut-Jetpacks [Enter] (180px Landing Pier -> Mid-Balcony, then 180px Mid-Balcony -> High Valve Balcony), pull the Finale Lever to wake Bird-Wire #2 / open Exit Gate, then cross the Foxy-held Finale Bridge to Exit Plaza",
      exactSolution:
        "Foxy swings Bird-Wire #1 -> holds Chasm P1 Plate -> Hamsy crosses bridge -> Fuel Nut #1 -> Nut-Jetpack to Mid-Balcony -> Fuel Nut #2 -> Nut-Jetpack to High Valve Balcony -> pulls Finale Lever -> drops and waits -> Foxy swings Bird-Wire #2 across 260px Finale Chasm -> holds Exit P1 Plate -> Hamsy crosses Finale Bridge -> both pass Exit Gate",
      softlockGuard:
        "Both 180px climbs stay under the 235.75px Nut-Jetpack cap; both chasms (290px & 260px) exceed the 245px Shadow-Dash cap (zero bypass); Fuel Nuts regrow automatically",
    },
  ],
  spawnFoxy: { x: 48, y: 344 },
  spawnHamsy: { x: 100, y: 374 },
  platforms: [
    // World boundary walls & ceiling
    { x: 0, y: 0, w: 20, h: 760, kind: "stone" },
    { x: 3980, y: 0, w: 20, h: 760, kind: "stone" },
    { x: 0, y: 0, w: 4000, h: 20, kind: "stone" },

    // --- ZONE 1: OPENING ROLLING-LOG DECK & TIMED AQUEDUCT CROSSING (x=20..1000) ---
    { x: 20, y: 400, w: 240, h: 360, kind: "mossy" },
    // Recessed 26px Hamsy trench #1
    { x: 260, y: 426, w: 64, h: 334, kind: "stone" },
    { x: 324, y: 400, w: 112, h: 360, kind: "mossy" },
    // Recessed 26px Hamsy trench #2
    { x: 436, y: 426, w: 64, h: 334, kind: "stone" },
    { x: 500, y: 400, w: 120, h: 360, kind: "mossy" },
    // Split Entry Deck (after timed_flip + falling blocks across pit-4-open)
    { x: 880, y: 368, w: 120, h: 392, kind: "mossy" },

    // --- ZONE 2: 1180px DUAL-DECK SPLIT GAUNTLET (x=1000..2180) ---
    // Upper Pipe Catwalk (y=368, Hamsy lane)
    { x: 1100, y: 368, w: 320, h: 24, kind: "stone" },
    // Steam pipe vent #1 (26px clearance: 368 - 342 = 26px) + stone bulkhead sealing Foxy out!
    { x: 1100, y: 298, w: 120, h: 44, kind: "tunnel_roof" },
    { x: 1100, y: 20, w: 120, h: 278, kind: "stone" },

    // Upper Catwalk #2..#3 (carved at x=1990..2008 by gate-4-up)
    { x: 1620, y: 368, w: 560, h: 24, kind: "mossy" },
    // Steam pipe vent #2 (26px clearance) + bulkhead
    { x: 1780, y: 298, w: 80, h: 44, kind: "tunnel_roof" },
    { x: 1780, y: 20, w: 80, h: 278, kind: "stone" },
    // Lintel above Upper Brass Gate (gate-4-up at x=1990, y=296..368)
    { x: 1990, y: 20, w: 18, h: 276, kind: "stone" },

    // Lower Flooded Sluiceway (y=600, Foxy lane — 232px below Upper Catwalk!)
    { x: 1000, y: 600, w: 420, h: 160, kind: "stone" },
    { x: 1720, y: 600, w: 288, h: 160, kind: "stone" },
    // Bulkheads sealing Lower Brass Gates #1 (x=1720) & #2 (x=1990) up to Upper Catwalk bottom (y=392)
    { x: 1720, y: 392, w: 18, h: 136, kind: "stone" },
    { x: 1990, y: 392, w: 18, h: 136, kind: "stone" },

    // --- ZONE 3: REUNION, BOBBING BIRD-ANCHOR CHASM & NUT-JETPACK TOWER (x=2180..3980) ---
    { x: 2180, y: 600, w: 180, h: 160, kind: "mossy" },
    { x: 2360, y: 556, w: 180, h: 204, kind: "mossy" },
    // Landing Pier & Sluice Tower Approach Floor (after 290px Bird-Anchor Chasm)
    { x: 2830, y: 556, w: 690, h: 204, kind: "mossy" },
    // Tower Mid-Balcony (y=376 -> 180px above y=556, Nut-Jetpack #1 target & #2 launch)
    { x: 3370, y: 376, w: 150, h: 20, kind: "stone" },
    // High Valve Balcony (y=196 -> 180px above Mid-Balcony, chained Nut-Jetpack #2 target; 400px short of Exit Plaza = beyond drop-jump reach)
    { x: 3260, y: 196, w: 140, h: 20, kind: "stone" },

    // Twin-Lock Exit Plaza (after 280px Finale Chasm & Foxy-held Finale Bridge)
    { x: 3800, y: 556, w: 180, h: 204, kind: "mossy" },
    // Full-height archway lintel above Exit Brass Gate (gate-4-exit at x=3880, y=484..556)
    { x: 3880, y: 20, w: 18, h: 464, kind: "stone" },
  ],
  gearBridges: [
    {
      id: "bridge-4-low-1",
      x: 1420,
      y: 600,
      w: 300,
      h: 18,
      controlledBy: ["valve-4-up-1"],
      defaultExtended: false,
    },
    {
      id: "bridge-4-low-2",
      x: 2008,
      y: 600,
      w: 172,
      h: 18,
      controlledBy: ["valve-4-up-2"],
      defaultExtended: false,
    },
    {
      id: "bridge-4-chasm",
      x: 2540,
      y: 556,
      w: 290,
      h: 18,
      controlledBy: ["plate-4-chasm-foxy"],
      defaultExtended: false,
    },
    {
      id: "bridge-4-finale",
      x: 3520,
      y: 556,
      w: 280,
      h: 18,
      controlledBy: ["plate-4-exit-foxy"],
      defaultExtended: false,
    },
  ],
  brassGates: [
    {
      id: "gate-4-low-1",
      x: 1720,
      y: 528,
      w: 18,
      h: 72,
      controlledBy: ["valve-4-up-1"],
    },
    {
      id: "gate-4-up",
      x: 1990,
      y: 296,
      w: 18,
      h: 72,
      controlledBy: ["plate-4-low-foxy"],
    },
    {
      id: "gate-4-low-2",
      x: 1990,
      y: 528,
      w: 18,
      h: 72,
      controlledBy: ["valve-4-up-2"],
    },
    {
      id: "gate-4-exit",
      x: 3880,
      y: 484,
      w: 18,
      h: 72,
      controlledBy: ["valve-4-fin-hamsy"],
    },
  ],
  valves: [
    {
      id: "valve-4-up-1",
      x: 1660,
      y: 368,
      kind: "valve",
      label: "SLUICE BRIDGE 1",
    },
    {
      id: "valve-4-up-2",
      x: 2090,
      y: 368,
      kind: "valve",
      label: "SLUICE BRIDGE 2",
    },
    {
      id: "valve-4-fin-hamsy",
      x: 3330,
      y: 196,
      kind: "lever",
      label: "FINALE LEVER",
    },
  ],
  plates: [
    {
      id: "plate-4-low-foxy",
      x: 1890,
      y: 592,
      w: 52,
      h: 8,
      weightRule: "foxy",
    },
    {
      id: "plate-4-chasm-foxy",
      x: 2920,
      y: 548,
      w: 52,
      h: 8,
      weightRule: "foxy",
    },
    {
      id: "plate-4-exit-foxy",
      x: 3824,
      y: 548,
      w: 52,
      h: 8,
      weightRule: "foxy",
    },
  ],
  birdRopes: [
    { id: "rope-4-chasm", x: 2685, y: 390, ropeLength: 145 },
    {
      id: "rope-4-exit",
      x: 3665,
      y: 392,
      ropeLength: 150,
      unlockedBy: ["valve-4-fin-hamsy"],
    },
  ],
  hazards: [
    { id: "pit-4-open", x: 624, y: 732, w: 252, h: 28, kind: "gears" },
    { id: "pit-4-low-1", x: 1422, y: 732, w: 296, h: 28, kind: "gears" },
    { id: "pit-4-low-2", x: 2010, y: 732, w: 168, h: 28, kind: "gears" },
    { id: "pit-4-chasm", x: 2542, y: 732, w: 286, h: 28, kind: "gears" },
    { id: "pit-4-fin", x: 3522, y: 732, w: 256, h: 28, kind: "gears" },
  ],
  sentries: [
    {
      id: "crow-4-1",
      x: 700,
      y: 230,
      minX: 620,
      maxX: 850,
      speed: 68,
      visionRange: 210,
      visionHeight: 155,
    },
    {
      id: "crow-4-2",
      x: 1840,
      y: 445,
      minX: 1755,
      maxX: 1950,
      speed: 74,
      visionRange: 210,
      visionHeight: 155,
    },
  ],
  sunseeds: [
    { id: "1-4-a", x: 380, y: 344 },
    { id: "1-4-b", x: 750, y: 332 },
    { id: "1-4-c", x: 1160, y: 352 },
    { id: "1-4-d", x: 1468, y: 316 },
    { id: "1-4-e", x: 1240, y: 536 },
    { id: "1-4-f", x: 1800, y: 548 },
    { id: "1-4-g", x: 2685, y: 460 },
    { id: "1-4-h", x: 3330, y: 170 },
  ],
  fuelNuts: [
    { id: "nut-4-1", x: 3250, y: 536 },
    { id: "nut-4-2", x: 3440, y: 356 },
  ],
  checkpoints: [
    { id: "cp-4-1", x: 560, y: 400 },
    { id: "cp-4-2", x: 920, y: 368 },
    { id: "cp-4-3", x: 2240, y: 600 },
    { id: "cp-4-4", x: 3110, y: 556 },
  ],
  exitGate: { x: 3914, y: 488, w: 56, h: 68 },
  hints: [
    {
      x: 292,
      y: 350,
      text: "HAMSY: Duck [Down] in trenches! · FOXY: Jump or [Shift] Dash over logs!",
    },
    {
      x: 1030,
      y: 320,
      text: "SPLIT! Heavy Foxy drops through grate · Light Hamsy crosses Upper Catwalk!",
    },
    {
      x: 1890,
      y: 520,
      text: "FOXY: Hold P1 Plate for Upper Gate · HAMSY: Turn Valve #2 for Lower Bridge!",
    },
    {
      x: 2560,
      y: 490,
      text: "FOXY: [F] Decoy Swoop-Bird -> [E] Bobbing Bird-Anchor across 290px chasm!",
    },
    {
      x: 3200,
      y: 470,
      text: "HAMSY: Grab Fuel Nut #1 -> [Enter] Jetpack 180px up! Grab Nut #2 -> Jetpack again to High Lever!",
    },
    {
      x: 3500,
      y: 500,
      text: "FOXY: [E] Bird-Wire #2 swings across 260px Finale Chasm once Hamsy pulls the High Lever!",
    },
  ],
  banter: [
    {
      id: "b4-intro",
      speaker: "foxy",
      text: "Clockwork Aqueduct ahead—watch those rolling timber drums, Hamsy!",
      triggerX: 70,
    },
    {
      id: "b4-trench",
      speaker: "hamsy",
      text: "Floor trenches look 26 pixels deep—I can duck right under the timber!",
      triggerX: 240,
    },
    {
      id: "b4-crow1",
      speaker: "corvus",
      text: "CAW! My Clockwork Crows sweep every aqueduct span—no sneaking past!",
      triggerX: 540,
    },
    {
      id: "b4-split",
      speaker: "hamsy",
      text: "That copper grate snapped right under you, fox! I'll work the upper valves!",
      triggerX: 1040,
    },
    {
      id: "b4-reunion",
      speaker: "foxy",
      text: "Back together! Now let's swing past those swoop-birds over the chasm.",
      triggerX: 2210,
    },
    {
      id: "b4-finale",
      speaker: "hamsy",
      text: "Two Fuel Acorns, two Nut-Jetpacks—hold steady, Foxy, I'll pull the High Lever and wake your second Bird-Wire!",
      triggerX: 3180,
    },
  ],
  pluginProps: {
    kinetics: {
      rollingLogs: [
        {
          id: "log-4-open",
          spawnX: 590,
          despawnX: 256,
          deckY: 400,
          vx: -135,
          diameter: 36,
          intervalSec: 3.1,
          phaseSec: 0,
          shelters: [
            { x: 260, w: 64, floorY: 426 },
            { x: 436, w: 64, floorY: 426 },
          ],
        },
        {
          id: "log-4-lower",
          spawnX: 1380,
          despawnX: 1020,
          deckY: 600,
          vx: -150,
          diameter: 36,
          intervalSec: 2.7,
          phaseSec: 0.4,
        },
      ],
      fallingBlocks: [
        {
          id: "fall-4-open-1",
          x: 726,
          y: 392,
          w: 48,
          h: 20,
          shakeSec: 0.95,
          fallSec: 0.45,
          respawnSec: 1.8,
        },
        {
          id: "fall-4-open-2",
          x: 800,
          y: 382,
          w: 48,
          h: 20,
          shakeSec: 0.95,
          fallSec: 0.45,
          respawnSec: 1.8,
        },
        {
          id: "fall-4-up-1",
          x: 1444,
          y: 368,
          w: 48,
          h: 20,
          shakeSec: 0.95,
          fallSec: 0.45,
          respawnSec: 1.8,
        },
        {
          id: "fall-4-up-2",
          x: 1524,
          y: 368,
          w: 48,
          h: 20,
          shakeSec: 0.95,
          fallSec: 0.45,
          respawnSec: 1.8,
        },

      ],
      trapPlatforms: [
        {
          id: "trap-4-open-flip",
          kind: "timed_flip",
          x: 644,
          y: 400,
          w: 56,
          h: 16,
          solidSec: 2.6,
          openSec: 1.0,
          phaseSec: 0,
        },
        {
          id: "trap-4-split",
          kind: "heavy_drop",
          x: 1000,
          y: 368,
          w: 100,
          h: 16,
          openDelaySec: 0.16,
          resetSec: 2.2,
        },
      ],
      verticalBirds: [
        {
          id: "vbird-4-anchor",
          kind: "anchor_bob",
          x: 2685,
          baseY: 390,
          amp: 24,
          freq: 1.7,
          ropeId: "rope-4-chasm",
        },
        {
          id: "vbird-4-haz-1",
          kind: "hazard",
          x: 2740,
          baseY: 455,
          amp: 55,
          freq: 2.1,
          phase: 0,
        },
        {
          id: "vbird-4-haz-2",
          kind: "hazard",
          x: 3040,
          baseY: 465,
          amp: 55,
          freq: 2.3,
          phase: 1.5,
        },
      ],
    },
  },
};

export const ACT1_STAGE_4_MODULE: StageModule = {
  id: "act1-4",
  worldId: "act1_courtyard",
  title: "1-4 Aqueduct",
  shortLabel: "1-4",
  difficulty: "normal",
  source: {
    kind: "handcrafted",
    level: ACT1_STAGE_4_LEVEL,
  },
};
