import type { LevelDef, StageModule } from "@hamsy/engine";
import type { PolarityGearworksProps } from "../../../props/polarity_gearworks/types.js";
import { GEARWORKS_THEME_ID } from "../gearworks.theme.js";

const POLARITY_2_3: PolarityGearworksProps = {
  conveyors: [
    { id: "conv-2-3-a", x: 1080, y: 640, w: 190, h: 16, speed: 75, dir: 1 },
  ],
  steamPistons: [
    {
      id: "sp-2-3-a",
      x: 356,
      y: 626,
      w: 44,
      h: 14,
      jetHeight: 150,
      activeSec: 1.5,
      restSec: 1.0,
      phaseSec: 0,
      mode: "lift",
      boostVy: -365,
    },
    {
      id: "sp-2-3-b",
      x: 1930,
      y: 626,
      w: 44,
      h: 14,
      jetHeight: 150,
      activeSec: 1.5,
      restSec: 1.0,
      phaseSec: 0.2,
      mode: "lift",
      boostVy: -365,
    },
  ],
  magnetBlocks: [
    {
      id: "mb-2-3-shaft",
      x: 460,
      y: 254,
      w: 44,
      h: 44,
      minX: 460,
      maxX: 580,
      minY: 254,
      maxY: 254,
      axis: "x",
      speed: 185,
      activatesId: "mb-2-3-shaft",
    },
  ],
  magnetRails: [
    { id: "mr-2-3-top", x: 165, y: 246, w: 295, h: 14 },
  ],
  polarityRelays: [
    {
      id: "rel-2-3-shaft",
      x: 580,
      y: 306,
      w: 32,
      h: 32,
      polarity: "plus",
      targetId: "rel-2-3-shaft",
      latch: true,
      kind: "pinwheel",
    },
    {
      id: "rel-2-3-bridge",
      x: 1760,
      y: 576,
      w: 32,
      h: 32,
      polarity: "minus",
      targetId: "rel-2-3-bridge",
      latch: true,
      kind: "conduit_relay",
    },
  ],
};

export const ACT2_STAGE_3_LEVEL: LevelDef = {
  id: "act2-3",
  title: "2-3 · Counterweight Ferry Shaft",
  themeId: GEARWORKS_THEME_ID,
  worldWidth: 2620,
  worldHeight: 820,
  jetpackUnlocked: true,
  tools: {
    foxy: ["dash", "toss", "wire", "magnet"],
    hamsy: ["roll", "wrench", "repulsor", "jetpack"],
  },
  puzzleFlow: [
    {
      id: "2-3-shaft-hub",
      name: "Vertical Smeltery Shaft -> Split Wings E & J -> Push-Pull Upper Deck",
      zoneX: [20, 920],
      foxyExclusiveRole: "Ascend shaft to West Wing E to weight P1 Plate, then climb and Magnet-Glide across the upper shaft to pull (-) Counterweight Lock #2",
      hamsyExclusiveRole: "Cross Foxy-held East Bridge, Nut-Jetpack to Upper Conduit Deck, pulse (+) Pinwheel Lock #1, latch bridge, and assist Counterweight Push-Pull",
      exactSolution: "Ride sp-2-3-a to Mid Gallery D -> Foxy holds plate-2-3-west -> Hamsy crosses bridge-2-3-e, grabs nut-2-3-shaft, boosts to y=360, pulses rel-2-3-shaft & pulls valve-2-3-latch -> Foxy climbs & glides under mr-2-3-top to dock mb-2-3-shaft -> drop to Hub A -> gate-2-3-hub opens",
      softlockGuard: "Vertical shaft separation stays <= 280px; valve-2-3-latch permanently locks bridge-2-3-e; both hub locks latch permanently",
    },
    {
      id: "2-3-smeltery-span",
      name: "Conveyor Trench & 260px Bird-Rope Relay Chasm",
      zoneX: [920, 1860],
      foxyExclusiveRole: "Cross conveyor trench, swing curved Bird-Wire across 260px chasm, and trigger (-) Bridge Relay",
      hamsyExclusiveRole: "Cross conveyor trench and traverse the polarity-extended Smeltery Bridge to Checkpoint 2",
      exactSolution: "Both cross conv-2-3-a -> Foxy swings rope-2-3-a across 260px chasm -> activates rel-2-3-bridge -> Hamsy crosses bridge-2-3-chasm",
      softlockGuard: "260px chasm exceeds Shadow Dash; rel-2-3-bridge latches bridge-2-3-chasm permanently",
    },
    {
      id: "2-3-cross-room-exit",
      name: "Cross-Room Steam Lift & Upper Gatehouse Handoff",
      zoneX: [1860, 2600],
      foxyExclusiveRole: "Hold Lower Gatehouse P1 Plate so Hamsy can pass the sealed Upper Balcony Gate",
      hamsyExclusiveRole: "Ride Steam Piston 140px to Upper Gatehouse Balcony, pass Foxy-held gate, roll 26px duct, and pull Exit Lever",
      exactSolution: "Hamsy rides sp-2-3-b to y=500 -> Foxy holds plate-2-3-f2 -> Hamsy passes gate-2-3-up, rolls duct, flips valve-2-3-exit -> both exit",
      softlockGuard: "Vertical separation is 140px; plate-2-3-f2 stays freely reachable on lower floor",
    },
  ],
  spawnFoxy: { x: 48, y: 588 },
  spawnHamsy: { x: 100, y: 618 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 820, kind: "stone" },
    { x: 2600, y: 0, w: 20, h: 820, kind: "stone" },
    { x: 0, y: 0, w: 2620, h: 20, kind: "stone" },

    // --- LOWER SMELTERY HUB A + VERTICAL SHAFT D -> E & J ---
    { x: 20, y: 640, w: 1060, h: 180, kind: "stone" },
    { x: 420, y: 500, w: 200, h: 20, kind: "stone" },
    { x: 80, y: 464, w: 266, h: 20, kind: "mossy" },
    { x: 200, y: 392, w: 56, h: 14, kind: "timber" },
    { x: 60, y: 360, w: 120, h: 20, kind: "stone" },
    { x: 740, y: 500, w: 124, h: 20, kind: "stone" },
    // Starts at x=457 (12px right of the old 445) so the raised timber step cannot
    // Shadow-Dash straight onto this deck, keeping the magnet rail load-bearing.
    { x: 457, y: 360, w: 323, h: 20, kind: "mossy" },
    { x: 640, y: 294, w: 72, h: 40, kind: "tunnel_roof" },
    { x: 880, y: 20, w: 18, h: 548, kind: "stone" },

    // --- CONVEYOR TRENCH + 260px BIRD-ROPE CHASM ---
    { x: 1270, y: 640, w: 150, h: 180, kind: "stone" },
    { x: 1680, y: 640, w: 920, h: 180, kind: "stone" },

    // --- CROSS-ROOM STEAM LIFT FINALE ---
    { x: 2000, y: 500, w: 420, h: 20, kind: "mossy" },
    { x: 2140, y: 20, w: 18, h: 408, kind: "stone" },
    { x: 2190, y: 434, w: 72, h: 40, kind: "tunnel_roof" },
    { x: 2420, y: 20, w: 18, h: 548, kind: "stone" },
  ],
  gearBridges: [
    {
      id: "bridge-2-3-e",
      x: 620,
      y: 500,
      w: 120,
      h: 18,
      controlledBy: ["plate-2-3-west", "valve-2-3-latch"],
      defaultExtended: false,
    },
    {
      id: "bridge-2-3-chasm",
      x: 1420,
      y: 640,
      w: 260,
      h: 18,
      controlledBy: ["rel-2-3-bridge"],
      defaultExtended: false,
    },
  ],
  brassGates: [
    {
      id: "gate-2-3-hub",
      x: 880,
      y: 568,
      w: 18,
      h: 72,
      controlledBy: ["rel-2-3-shaft", "mb-2-3-shaft"],
      requireAll: true,
    },
    {
      id: "gate-2-3-up",
      x: 2140,
      y: 428,
      w: 18,
      h: 72,
      controlledBy: ["plate-2-3-f2"],
    },
    {
      id: "gate-2-3-exit",
      x: 2420,
      y: 568,
      w: 18,
      h: 72,
      controlledBy: ["valve-2-3-exit"],
    },
  ],
  valves: [
    { id: "valve-2-3-latch", x: 490, y: 360, kind: "lever", label: "LATCH SPAN" },
    { id: "valve-2-3-exit", x: 2310, y: 500, kind: "lever", label: "EXIT GATE" },
  ],
  plates: [
    { id: "plate-2-3-west", x: 140, y: 456, w: 48, h: 8, weightRule: "foxy" },
    { id: "plate-2-3-f2", x: 2060, y: 632, w: 48, h: 8, weightRule: "foxy" },
  ],
  birdRopes: [
    { id: "rope-2-3-a", x: 1550, y: 440, ropeLength: 185 },
  ],
  hazards: [
    { id: "gears-2-3-pit1", x: 1084, y: 776, w: 182, h: 44, kind: "gears" },
    { id: "gears-2-3-chasm", x: 1424, y: 776, w: 252, h: 44, kind: "gears" },
  ],
  sentries: [],
  sunseeds: [
    { id: "2-3-a", x: 164, y: 324 },
    { id: "2-3-b", x: 676, y: 340 },
    { id: "2-3-c", x: 1175, y: 600 },
    { id: "2-3-d", x: 1550, y: 550 },
    { id: "2-3-e", x: 2226, y: 480 },
  ],
  fuelNuts: [
    { id: "nut-2-3-shaft", x: 820, y: 472 },
  ],
  checkpoints: [
    { id: "cp-2-3-b", x: 940, y: 640 },
    { id: "cp-2-3-c", x: 1840, y: 640 },
  ],
  exitGate: { x: 2500, y: 572, w: 56, h: 68 },
  hints: [],
  banter: [
    { id: "b23-1", speaker: "foxy", text: "Smeltery Shaft's stacked three stories tall—follow those copper conduits up!", triggerX: 80 },
    { id: "b23-2", speaker: "hamsy", text: "Hold the west counterweight plate while I loop around the east duct!", triggerX: 430 },
    { id: "b23-3", speaker: "foxy", text: "Smeltery bridge locked in—one last split handoff to open the exit!", triggerX: 1840 },
  ],
  pluginProps: { polarity: POLARITY_2_3 },
};

export const ACT2_STAGE_3_MODULE: StageModule = {
  id: "act2-3",
  worldId: "world_2_gearworks",
  title: "2-3 · Counterweight Ferry Shaft",
  shortLabel: "2-3",
  difficulty: "normal",
  source: {
    kind: "handcrafted",
    level: ACT2_STAGE_3_LEVEL,
  },
};
