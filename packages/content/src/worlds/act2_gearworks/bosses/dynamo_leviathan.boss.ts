import { registerBossBlueprint } from "@hamsy/engine";
import type { BossBlueprint } from "@hamsy/engine";

export const DYNAMO_LEVIATHAN_BOSS_ID = "dynamo_leviathan";

export const DYNAMO_LEVIATHAN_BLUEPRINT: BossBlueprint = {
  id: DYNAMO_LEVIATHAN_BOSS_ID,
  displayName: "BARON CORVUS — DYNAMO LEVIATHAN",
  maxHp: 3,
  hitboxSize: { w: 72, h: 76 },
  hoverY: 310,
  hoverBobAmp: 7,
  hoverBobFreq: 2.8,
  springStiffness: 44,
  springDamping: 8.8,
  diveLockSec: 0.25,
  diveSpeed: 540,
  maxTiltRad: 0.22,
  introBanter: [
    {
      speaker: "foxy",
      text: "Found you, Baron Corvus! Shut down that brass dynamo and hand back our Sunseed Core!",
      duration: 3.2,
    },
    {
      speaker: "hamsy",
      text: "Whoa—the whole turbine hall is crackling with copper coils and polarity rails!",
      duration: 3.2,
    },
    {
      speaker: "corvus",
      text: "CAW-HA-HA! Behold my Dynamo Leviathan—forged from a thousand foundry volts!",
      duration: 3.4,
    },
  ],
  phases: [
    {
      phase: 1,
      title: "Copper Dynamo Shell",
      hudName: "DYNAMO LEVIATHAN — COPPER DYNAMO SHELL",
      spriteVariant: "aristocrat",
      exposeMode: "decoy_anvil",
      strikeMode: "steam_overload_wheel",
      staggerDurationSec: 5.5,
      attacks: [
        {
          id: "p1-radial-volley",
          kind: "radial_volley",
          telegraphSec: 0.85,
          activeSec: 0.9,
          cooldownSec: 0.65,
        },
        {
          id: "p1-searchlight-dive",
          kind: "searchlight_dive",
          telegraphSec: 0.78,
          activeSec: 1.35,
          cooldownSec: 0.7,
        },
      ],
      onHitBanter: [
        {
          speaker: "hamsy",
          text: "ZAP-CRACK! The steam overload ruptured its copper plating—the turbine is exposed!",
          duration: 3.4,
        },
      ],
    },
    {
      phase: 2,
      title: "Overvolted Turbine",
      hudName: "DYNAMO LEVIATHAN — OVERVOLTED TURBINE",
      hudGlitch: true,
      spriteVariant: "cracked_porcelain",
      exposeMode: "bird_counterweight",
      strikeMode: "jetpack_bell_lever",
      staggerDurationSec: 6.0,
      dropHeartAcorn: true,
      wakesBirdRopes: ["rope-dynamo-left", "rope-dynamo-right"],
      attacks: [
        {
          id: "p2-saw-gear-wave",
          kind: "saw_gear_wave",
          telegraphSec: 0.85,
          activeSec: 0.95,
          cooldownSec: 0.65,
        },
        {
          id: "p2-radial-volley",
          kind: "radial_volley",
          telegraphSec: 0.75,
          activeSec: 0.9,
          cooldownSec: 0.6,
        },
        {
          id: "p2-searchlight-dive",
          kind: "searchlight_dive",
          telegraphSec: 0.78,
          activeSec: 1.25,
          cooldownSec: 0.65,
        },
      ],
      onEnterBanter: [
        {
          speaker: "foxy",
          text: "Its porcelain faceplate cracked! Look at the overvolted turbine spinning inside!",
          duration: 3.2,
        },
        {
          speaker: "hamsy",
          text: "I'll duck saw-gears in the 26px conduit—you swing the Rafter Bird to trip its counterweight!",
          duration: 3.6,
        },
      ],
      onHitBanter: [
        {
          speaker: "foxy",
          text: "Direct trip! That breaker blew the turbine casing right down to its polarity skeleton!",
          duration: 3.4,
        },
      ],
    },
    {
      phase: 3,
      title: "Polarity Core Meltdown",
      hudName: "DYNAMO LEVIATHAN — POLARITY CORE MELTDOWN",
      hudGlitch: true,
      spriteVariant: "brass_skeleton",
      exposeMode: "condenser_grounding",
      strikeMode: "condenser_clamp",
      staggerDurationSec: 5.8,
      dropHeartAcorn: true,
      attacks: [
        {
          id: "p3-dual-shockwave",
          kind: "dual_shockwave",
          telegraphSec: 0.75,
          activeSec: 1.0,
          cooldownSec: 0.6,
          speedScale: 1.35,
        },
        {
          id: "p3-drone-summon",
          kind: "drone_summon",
          telegraphSec: 0.8,
          activeSec: 0.85,
          cooldownSec: 0.65,
          speedScale: 1.35,
        },
        {
          id: "p3-saw-gear-wave",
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
          text: "Core meltdown! Ground it on the Condenser Plate with Decoy [F] so I can clamp the top valve!",
          duration: 3.6,
        },
      ],
    },
  ],
  defeatBanter: [
    {
      speaker: "hamsy",
      text: "KABOOM-CLANG! The Dynamo Leviathan shorted out—look, the top hatch is blowing open!",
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
      text: "He escaped toward The Clockwork Spire! Let's head through the Dynamo Gate and chase him up the Summit!",
      duration: 3.8,
    },
  ],
};

export function registerDynamoLeviathanBoss(): void {
  registerBossBlueprint(DYNAMO_LEVIATHAN_BLUEPRINT);
}

registerDynamoLeviathanBoss();
