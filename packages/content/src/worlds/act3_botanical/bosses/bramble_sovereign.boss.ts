import { registerBossBlueprint } from "@hamsy/engine";
import type { BossBlueprint } from "@hamsy/engine";

export const BRAMBLE_SOVEREIGN_BOSS_ID = "bramble_sovereign";

export const BRAMBLE_SOVEREIGN_BLUEPRINT: BossBlueprint = {
  id: BRAMBLE_SOVEREIGN_BOSS_ID,
  displayName: "BARON CORVUS — THE BRAMBLE SOVEREIGN",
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
      text: "The glasshouse dome is cracking—and those vines are moving like they're alive! That's The Bramble Sovereign!",
      duration: 3.4,
    },
    {
      speaker: "hamsy",
      text: "Baron Corvus grafted the Sunseed Core into the conservatory root-heart! Watch those thorn whips!",
      duration: 3.4,
    },
    {
      speaker: "corvus",
      text: "CAW-HA-HA! Behold my Bramble Sovereign—botanical armor grown from a thousand stolen sunbeams!",
      duration: 3.6,
    },
  ],
  phases: [
    {
      phase: 1,
      title: "Thorn-Canopy Guardian",
      hudName: "BRAMBLE SOVEREIGN — THORN-CANOPY GUARDIAN",
      spriteVariant: "aristocrat",
      exposeMode: "decoy_anvil",
      strikeMode: "steam_overload_wheel",
      staggerDurationSec: 5.5,
      attacks: [
        {
          id: "p1-thorn-radial-volley",
          kind: "radial_volley",
          telegraphSec: 0.85,
          activeSec: 0.9,
          cooldownSec: 0.65,
        },
        {
          id: "p1-thorn-searchlight-dive",
          kind: "searchlight_dive",
          telegraphSec: 0.78,
          activeSec: 1.35,
          cooldownSec: 0.7,
        },
      ],
      onHitBanter: [
        {
          speaker: "hamsy",
          text: "PSSSH-CRACK! The steam rupture scorched its thorn canopy—the wooden root-chest is wide open!",
          duration: 3.4,
        },
      ],
    },
    {
      phase: 2,
      title: "Sun-Cracked Glasshouse",
      hudName: "BRAMBLE SOVEREIGN — SUN-CRACKED GLASSHOUSE",
      hudGlitch: true,
      spriteVariant: "cracked_porcelain",
      exposeMode: "bird_counterweight",
      strikeMode: "jetpack_bell_lever",
      staggerDurationSec: 6.0,
      dropHeartAcorn: true,
      wakesBirdRopes: ["rope-bramble-left", "rope-bramble-right"],
      attacks: [
        {
          id: "p2-vine-saw-wave",
          kind: "saw_gear_wave",
          telegraphSec: 0.85,
          activeSec: 0.95,
          cooldownSec: 0.65,
        },
        {
          id: "p2-thorn-radial-volley",
          kind: "radial_volley",
          telegraphSec: 0.75,
          activeSec: 0.9,
          cooldownSec: 0.6,
        },
        {
          id: "p2-thorn-searchlight-dive",
          kind: "searchlight_dive",
          telegraphSec: 0.78,
          activeSec: 1.25,
          cooldownSec: 0.65,
        },
      ],
      onEnterBanter: [
        {
          speaker: "foxy",
          text: "Sunlight is pouring through the cracked glass dome! Its outer bark is peeling apart!",
          duration: 3.2,
        },
        {
          speaker: "hamsy",
          text: "I'll roll through the 26px conservatory root-underpass—Foxy, swing a Rafter Bird through its counterweight!",
          duration: 3.6,
        },
      ],
      onHitBanter: [
        {
          speaker: "foxy",
          text: "Bell lever trip! That vine brake snapped its glass armor right down to the overgrown core!",
          duration: 3.4,
        },
      ],
    },
    {
      phase: 3,
      title: "Overgrown Core Overload",
      hudName: "BRAMBLE SOVEREIGN — OVERGROWN CORE OVERLOAD",
      hudGlitch: true,
      spriteVariant: "brass_skeleton",
      exposeMode: "condenser_grounding",
      strikeMode: "condenser_clamp",
      staggerDurationSec: 5.8,
      dropHeartAcorn: true,
      attacks: [
        {
          id: "p3-root-dual-shockwave",
          kind: "dual_shockwave",
          telegraphSec: 0.75,
          activeSec: 1.0,
          cooldownSec: 0.6,
          speedScale: 1.35,
        },
        {
          id: "p3-seed-drone-summon",
          kind: "drone_summon",
          telegraphSec: 0.8,
          activeSec: 0.85,
          cooldownSec: 0.65,
          speedScale: 1.35,
        },
        {
          id: "p3-vine-saw-wave",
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
          text: "Core overload—the whole root-heart is splintering! Hold the grounding plate with Decoy [F] while I clamp the top valve!",
          duration: 3.6,
        },
      ],
    },
  ],
  defeatBanter: [
    {
      speaker: "hamsy",
      text: "SNAP-CRACK! The Bramble Sovereign's root-heart just splintered—its vines are unwinding!",
      duration: 3.4,
    },
    {
      speaker: "corvus",
      text: "[VINE GLIDER] Curse your pruning paws! I'm cutting loose and climbing to my Sky-Galleon above the clouds!",
      duration: 3.6,
    },
    {
      speaker: "corvus",
      text: "[VINE GLIDER] The open sky is my fortress—follow me into Act 4 and try to catch the wind!",
      duration: 3.6,
    },
    {
      speaker: "foxy",
      text: "He's riding a giant beanstalk toward the Sky-Galleon! Let's head through the bramble gate and ascend into Act 4!",
      duration: 3.8,
    },
  ],
};

export function registerBrambleSovereignBoss(): void {
  registerBossBlueprint(BRAMBLE_SOVEREIGN_BLUEPRINT);
}

registerBrambleSovereignBoss();
