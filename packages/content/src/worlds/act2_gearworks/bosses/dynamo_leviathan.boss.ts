import { registerBossBlueprint } from "@hamsy/engine";
import type { BossBlueprint } from "@hamsy/engine";

export const FOUNDRY_COLOSSUS_BOSS_ID = "foundry_colossus";
export const DYNAMO_LEVIATHAN_BOSS_ID = FOUNDRY_COLOSSUS_BOSS_ID;

export const FOUNDRY_COLOSSUS_BLUEPRINT: BossBlueprint = {
  id: FOUNDRY_COLOSSUS_BOSS_ID,
  displayName: "THE FOUNDRY COLOSSUS",
  maxHp: 3,
  hitboxSize: { w: 80, h: 76 },
  hoverY: 310,
  hoverBobAmp: 6,
  hoverBobFreq: 2.6,
  springStiffness: 44,
  springDamping: 8.8,
  diveLockSec: 0.25,
  diveSpeed: 540,
  maxTiltRad: 0.14,
  introBanter: [
    {
      speaker: "foxy",
      text: "Whoa—that's no bird! Baron Corvus bolted his furnace foundry into a rolling brass dreadnought!",
      duration: 3.3,
    },
    {
      speaker: "hamsy",
      text: "The Foundry Colossus! Look at those caterpillar treads and steam vents—bait it onto an Anvil Pad!",
      duration: 3.4,
    },
    {
      speaker: "corvus",
      text: "[SPEAKER] CAW-HA-HA! Crush them, Foundry Colossus! Full furnace pressure!",
      duration: 3.2,
    },
  ],
  phases: [
    {
      phase: 1,
      title: "Tread-Crusher Furnace",
      hudName: "FOUNDRY COLOSSUS — TREAD-CRUSHER FURNACE",
      spriteVariant: "foundry_tread_crusher",
      movementMode: "ground_tread",
      exposeMode: "decoy_anvil",
      strikeMode: "steam_overload_wheel",
      staggerDurationSec: 5.6,
      attacks: [
        {
          id: "p1-steam-slag-volley",
          kind: "radial_volley",
          telegraphSec: 0.85,
          activeSec: 0.9,
          cooldownSec: 0.65,
        },
        {
          id: "p1-tread-crusher-charge",
          kind: "searchlight_dive",
          telegraphSec: 0.8,
          activeSec: 1.35,
          cooldownSec: 0.7,
        },
      ],
      onHitBanter: [
        {
          speaker: "hamsy",
          text: "CLANG-HISS! The Steam Overload blew its treads—it's clamping onto the upper foundry ceiling rail!",
          duration: 3.4,
        },
      ],
    },
    {
      phase: 2,
      title: "Ceiling-Rail Slag Crawler",
      hudName: "FOUNDRY COLOSSUS — CEILING-RAIL CRAWLER",
      hudGlitch: true,
      spriteVariant: "foundry_ceiling_crawler",
      movementMode: "ceiling_rail",
      ceilingRailY: 230,
      exposeMode: "bird_counterweight",
      strikeMode: "jetpack_bell_lever",
      staggerDurationSec: 6.0,
      dropHeartAcorn: true,
      wakesBirdRopes: ["rope-dynamo-left", "rope-dynamo-right"],
      attacks: [
        {
          id: "p2-slag-gear-drop",
          kind: "saw_gear_wave",
          telegraphSec: 0.85,
          activeSec: 0.95,
          cooldownSec: 0.65,
        },
        {
          id: "p2-ceiling-spark-rain",
          kind: "radial_volley",
          telegraphSec: 0.75,
          activeSec: 0.9,
          cooldownSec: 0.6,
        },
        {
          id: "p2-rail-slam-drop",
          kind: "searchlight_dive",
          telegraphSec: 0.78,
          activeSec: 1.25,
          cooldownSec: 0.65,
        },
      ],
      onEnterBanter: [
        {
          speaker: "foxy",
          text: "It inverted onto the ceiling gantry! Watch the molten slag and sparks raining down!",
          duration: 3.2,
        },
        {
          speaker: "hamsy",
          text: "Swing the Rafter Bird to trip the Counterweight Latch—I'll Jetpack up to pull the Foundry Breaker!",
          duration: 3.6,
        },
      ],
      onHitBanter: [
        {
          speaker: "foxy",
          text: "Direct trip! Its outer hull split apart into twin hydraulic pincers around the boiler core!",
          duration: 3.4,
        },
      ],
    },
    {
      phase: 3,
      title: "Twin-Pincer Boiler Siege",
      hudName: "FOUNDRY COLOSSUS — TWIN-PINCER BOILER SIEGE",
      hudGlitch: true,
      spriteVariant: "foundry_twin_pincer",
      movementMode: "twin_pincer",
      exposeMode: "condenser_grounding",
      strikeMode: "condenser_clamp",
      staggerDurationSec: 5.8,
      dropHeartAcorn: true,
      attacks: [
        {
          id: "p3-boiler-shockwave",
          kind: "dual_shockwave",
          telegraphSec: 0.75,
          activeSec: 1.0,
          cooldownSec: 0.6,
          speedScale: 1.35,
        },
        {
          id: "p3-foundry-drones",
          kind: "drone_summon",
          telegraphSec: 0.8,
          activeSec: 0.85,
          cooldownSec: 0.65,
          speedScale: 1.35,
        },
        {
          id: "p3-pincer-saw-sweep",
          kind: "saw_gear_wave",
          telegraphSec: 0.72,
          activeSec: 0.95,
          cooldownSec: 0.6,
          speedScale: 1.35,
        },
      ],
      onEnterBanter: [
        {
          speaker: "hamsy",
          text: "Boiler siege! Ground its twin pincers on the Condenser Plate with Decoy [F] so I can overload the top clamp!",
          duration: 3.6,
        },
      ],
    },
  ],
  defeatBanter: [
    {
      speaker: "hamsy",
      text: "KABOOM-CLANG! The Foundry Colossus's boiler overloaded—look, the top escape hatch is blowing open!",
      duration: 3.4,
    },
    {
      speaker: "corvus",
      text: "[ESCAPE POD] Curse you meddling fuzzballs! My brass cockpit pod is ejecting at full steam!",
      duration: 3.6,
    },
    {
      speaker: "corvus",
      text: "[ESCAPE POD] Meet me atop The Clockwork Spire Summit in Act 3—if you dare climb that high!",
      duration: 3.6,
    },
    {
      speaker: "foxy",
      text: "He escaped toward The Clockwork Spire! Let's head through the Foundry Gate and chase him up the Summit!",
      duration: 3.8,
    },
  ],
};

export const DYNAMO_LEVIATHAN_BLUEPRINT = FOUNDRY_COLOSSUS_BLUEPRINT;

export function registerFoundryColossusBoss(): void {
  registerBossBlueprint(FOUNDRY_COLOSSUS_BLUEPRINT);
}

export const registerDynamoLeviathanBoss = registerFoundryColossusBoss;

registerFoundryColossusBoss();
