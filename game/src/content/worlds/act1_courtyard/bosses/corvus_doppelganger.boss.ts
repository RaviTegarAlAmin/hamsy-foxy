import { registerBossBlueprint } from "../../../../boss/registry.js";
import type { BossBlueprint } from "../../../../boss/types.js";

export const CORVUS_DOPPELGANGER_BOSS_ID = "corvus_doppelganger";

export const CORVUS_DOPPELGANGER_BLUEPRINT: BossBlueprint = {
  id: CORVUS_DOPPELGANGER_BOSS_ID,
  displayName: "BARON CORVUS — LORD OF THE ESTATE",
  maxHp: 3,
  hitboxSize: { w: 68, h: 74 },
  hoverY: 310,
  hoverBobAmp: 7,
  hoverBobFreq: 2.8,
  springStiffness: 42,
  springDamping: 8.5,
  diveLockSec: 0.25,
  diveSpeed: 520,
  maxTiltRad: 0.22,
  introBanter: [
    {
      speaker: "foxy",
      text: "End of the line, Baron Corvus! Hand back our Sunseed Core and Tail-Locket!",
      duration: 3.2,
    },
    {
      speaker: "hamsy",
      text: "Wait a whisker—do you hear metallic clicking and smell burnt axle grease?",
      duration: 3.2,
    },
    {
      speaker: "corvus",
      text: "CAW-HA-HA! Step into my Belfry Gatehouse, vermin, and face the Lord of the Estate!",
      duration: 3.4,
    },
  ],
  phases: [
    {
      phase: 1,
      title: "Aristocratic Façade",
      hudName: "BARON CORVUS — LORD OF THE ESTATE",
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
          text: "BOOM! Steam overload blew his monocle off—look, his beak is cracked porcelain!",
          duration: 3.4,
        },
      ],
    },
    {
      phase: 2,
      title: "Cracked Porcelain",
      hudName: "AUTOMATON CORVUS MK. I — BRASS DOPPELGÄNGER",
      hudGlitch: true,
      spriteVariant: "cracked_porcelain",
      exposeMode: "bird_counterweight",
      strikeMode: "jetpack_bell_lever",
      staggerDurationSec: 6.0,
      dropHeartAcorn: true,
      wakesBirdRopes: ["rope-boss-left", "rope-boss-right"],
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
          text: "A clockwork doppelganger?! Look at those brass gears under the porcelain mask!",
          duration: 3.2,
        },
        {
          speaker: "hamsy",
          text: "Duck saw-gears in the 26px underpass and swing the Rafter Bird to snap its shield, Foxy!",
          duration: 3.6,
        },
      ],
      onHitBanter: [
        {
          speaker: "foxy",
          text: "Direct ring! The Belfry Bell fried its velvet cloak right down to the brass skeleton!",
          duration: 3.4,
        },
      ],
    },
    {
      phase: 3,
      title: "Overclocked Mainspring",
      hudName: "AUTOMATON CORVUS MK. I — OVERCLOCKED MAINSPRING",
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
          text: "That chest core is just a fake filament bulb! Hold or Decoy [F] the Grounding Plate, Foxy!",
          duration: 3.6,
        },
      ],
    },
  ],
  defeatBanter: [
    {
      speaker: "hamsy",
      text: "BOING-CLANG! Its mainspring popped out—wait, there's a brass gramophone inside!",
      duration: 3.4,
    },
    {
      speaker: "corvus",
      text: "[GRAMOPHONE] Ha-ha! You bested my gatehouse scarecrow—built from spare toaster gears!",
      duration: 3.6,
    },
    {
      speaker: "corvus",
      text: "[GRAMOPHONE] Try climbing the Grand Gearworks mountain if you ever want the real Sunseed Core!",
      duration: 3.6,
    },
    {
      speaker: "foxy",
      text: "A decoy Baron?! Then the real Baron Corvus is still miles ahead in the Grand Gearworks...",
      duration: 3.8,
    },
  ],
};

export function registerCorvusDoppelgangerBoss(): void {
  registerBossBlueprint(CORVUS_DOPPELGANGER_BLUEPRINT);
}

registerCorvusDoppelgangerBoss();
