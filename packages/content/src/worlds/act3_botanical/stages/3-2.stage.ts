import type { LevelDef, StageModule } from "@hamsy/engine";
import type { BotanicalConservatoryProps } from "../../../props/botanical_conservatory/types.js";
import { BOTANICAL_THEME_ID } from "../botanical.theme.js";

const BOTANICAL_3_2: BotanicalConservatoryProps = {
  sunEmitters: [{ id: "sun-3-2-terrace", x: 960, y: 360, dir: "right", maxRange: 1200 }],
  sunPrisms: [
    {
      id: "prism-3-2-a",
      x: 1000,
      y: 344,
      w: 32,
      h: 32,
      dir: "right",
      allowedDirs: ["right"],
      role: "foxy",
    },
    {
      id: "prism-3-2-b",
      x: 1110,
      y: 344,
      w: 32,
      h: 32,
      dir: "down",
      allowedDirs: ["down", "right"],
      role: "foxy",
    },
    {
      id: "prism-3-2-c",
      x: 1220,
      y: 344,
      w: 32,
      h: 32,
      dir: "down",
      allowedDirs: ["down"],
      role: "foxy",
    },
  ],
  solarBlooms: [
    { id: "bloom-3-2-relay", x: 1220, y: 400, w: 32, h: 32, targetId: "sig-3-2-beam", latch: true },
  ],
  sapNozzles: [
    { id: "nozzle-3-2-a", x: 600, y: 532, w: 40, h: 28, targetId: "sig-3-2-sap-a", latch: true },
    { id: "nozzle-3-2-b", x: 980, y: 412, w: 40, h: 28, targetId: "sig-3-2-sap-b", latch: true },
  ],
  sapPads: [
    { id: "pad-3-2-a", x: 820, y: 548, w: 64, h: 12, bounceVy: -540, controlledBy: ["sig-3-2-sap-a"] },
    { id: "pad-3-2-b", x: 1420, y: 428, w: 64, h: 12, bounceVy: -540, controlledBy: ["sig-3-2-sap-b"] },
  ],
};

export const ACT3_STAGE_2_LEVEL: LevelDef = {
  id: "act3-2",
  title: "3-2 · Amber Sap Terraces",
  themeId: BOTANICAL_THEME_ID,
  worldWidth: 2700,
  worldHeight: 760,
  jetpackUnlocked: false,
  puzzleFlow: [
    {
      id: "blk-3-2-a",
      name: "Riveted Irrigation Tunnel",
      zoneX: [20, 900],
      foxyExclusiveRole: "Climb the 3-2 terraced timber steps over the 26px irrigation tunnel",
      hamsyExclusiveRole: "Roll beneath the riveted tunnel roof to reach the first amber nozzle",
      exactSolution: "Foxy climbs steps and roof; Hamsy rolls under tunnel; Hamsy pressurizes nozzle A to launch pad A",
      softlockGuard: "Tunnel interior is 26px tall for Hamsy only; steps and roof are always climbable without consumables",
    },
    {
      id: "blk-3-2-b",
      name: "Amber Sap Terrace",
      zoneX: [930, 1510],
      foxyExclusiveRole: "Reflect the three-prism beam relay into the terrace Solar Bloom",
      hamsyExclusiveRole: "Wrench nozzle B to unlock gate B and energize bounce pad B",
      exactSolution: "Hamsy presses nozzle B; Foxy rotates relay prism B right to light bloom; both ride pad B",
      softlockGuard: "All three prisms are repeatable; bloom latch keeps gate B open once lit",
    },
    {
      id: "blk-3-2-c",
      name: "Crow Watch & Bird-Rope Chasm",
      zoneX: [1520, 2680],
      foxyExclusiveRole: "Drop a Clockwork Decoy, swing the Bird-Rope across the chasm, and weigh the plate",
      hamsyExclusiveRole: "Time the lever pull to extend the chasm bridge while avoiding the crow patrol",
      exactSolution: "Foxy decoys the crow, rope-swings to right terrace, holds weight plate; Hamsy crosses bridge and pulls exit lever with Foxy",
      softlockGuard: "Bridge latch lever sits beside the plate on right terrace; no one-way drops exist",
    },
  ],
  spawnFoxy: { x: 48, y: 508 },
  spawnHamsy: { x: 100, y: 538 },
  platforms: [
    { x: 0, y: 0, w: 20, h: 760, kind: "stone" },
    { x: 2680, y: 0, w: 20, h: 760, kind: "stone" },
    { x: 0, y: 0, w: 2700, h: 20, kind: "stone" },
    { x: 20, y: 560, w: 880, h: 200, kind: "stone" },
    { x: 200, y: 488, w: 70, h: 14, kind: "timber" },
    { x: 270, y: 424, w: 70, h: 14, kind: "timber" },
    { x: 340, y: 380, w: 130, h: 154, kind: "tunnel_roof" },
    { x: 930, y: 440, w: 580, h: 22, kind: "mossy" },
    { x: 1360, y: 20, w: 18, h: 280, kind: "stone" },
    { x: 1520, y: 320, w: 440, h: 22, kind: "mossy" },
    { x: 2240, y: 320, w: 440, h: 22, kind: "mossy" },
    { x: 2520, y: 20, w: 18, h: 160, kind: "stone" },
  ],
  gearBridges: [
    {
      id: "bridge-3-2-chasm",
      x: 1960,
      y: 320,
      w: 280,
      h: 18,
      controlledBy: ["plate-3-2-foxy", "valve-3-2-latch"],
      defaultExtended: false,
    },
  ],
  brassGates: [
    {
      id: "gate-3-2-amber",
      x: 1360,
      y: 300,
      w: 18,
      h: 140,
      controlledBy: ["sig-3-2-beam", "sig-3-2-sap-b"],
      requireAll: true,
    },
    {
      id: "gate-3-2-exit",
      x: 2520,
      y: 180,
      w: 18,
      h: 140,
      controlledBy: ["sig-3-2-sap-b", "valve-3-2-latch"],
      requireAll: true,
    },
  ],
  valves: [{ id: "valve-3-2-latch", x: 2460, y: 320, kind: "lever", label: "LOCK AMBER SPAN" }],
  plates: [{ id: "plate-3-2-foxy", x: 2280, y: 312, w: 48, h: 8, weightRule: "foxy" }],
  birdRopes: [{ id: "rope-3-2-a", x: 2100, y: 120, ropeLength: 185 }],
  hazards: [
    { id: "thorns-3-2-chasm", x: 1964, y: 460, w: 272, h: 40, kind: "thorns" },
    { id: "thorns-3-2-void", x: 904, y: 720, w: 1332, h: 40, kind: "thorns" },
  ],
  sentries: [
    { id: "crow-3-2-a", x: 1780, y: 170, minX: 1710, maxX: 1880, speed: 62, visionRange: 210, visionHeight: 140 },
  ],
  sunseeds: [
    { id: "seed-3-2-a", x: 405, y: 340 },
    { id: "seed-3-2-b", x: 560, y: 540 },
    { id: "seed-3-2-c", x: 1300, y: 420 },
    { id: "seed-3-2-d", x: 1600, y: 300 },
    { id: "seed-3-2-e", x: 2380, y: 300 },
  ],
  fuelNuts: [],
  checkpoints: [
    { id: "cp-3-2-a", x: 560, y: 560 },
    { id: "cp-3-2-b", x: 1580, y: 320 },
  ],
  exitGate: { x: 2600, y: 252, w: 56, h: 68 },
  hints: [
    { x: 120, y: 470, text: "HAMSY: Roll [Ctrl/S] under the 26px irrigation tunnel!" },
    { x: 600, y: 500, text: "HAMSY: Wrench the Amber Nozzle [S] to charge the bounce sap pad" },
    { x: 1840, y: 250, text: "FOXY: Drop a Clockwork Decoy [Q], then swing the Bird-Rope [Space]" },
  ],
  banter: [
    { id: "b32-1", speaker: "hamsy", text: "Amber Sap Terraces! Those irrigation pipes are sized just for my roll!", triggerX: 70 },
    { id: "b32-2", speaker: "foxy", text: "I'll hop the stepped timbers and roof over the tunnel; meet you at the nozzle.", triggerX: 210 },
    { id: "b32-3", speaker: "foxy", text: "Three prism relay! One twist of the middle prism aims the beam down at the bloom.", triggerX: 1000 },
    { id: "b32-4", speaker: "hamsy", text: "Crow ahead! Drop a decoy, swing the rope, and I'll hold the lever for the bridge!", triggerX: 1620 },
  ],
  pluginProps: { botanical: BOTANICAL_3_2 },
};

export const ACT3_STAGE_2_MODULE: StageModule = {
  id: "act3-2",
  worldId: "world_3_botanical",
  title: "3-2 · Amber Sap Terraces",
  shortLabel: "3-2",
  difficulty: "normal",
  source: { kind: "handcrafted", level: ACT3_STAGE_2_LEVEL },
};
