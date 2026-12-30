import { COURTYARD_THEME, COURTYARD_THEME_ID } from "./worlds/act1_courtyard/courtyard.theme.js";
import { GEARWORKS_THEME } from "./worlds/act2_gearworks/gearworks.theme.js";
import { BOTANICAL_THEME } from "./worlds/act3_botanical/botanical.theme.js";
import { ACT1_WORLD_MANIFEST, ACT1_WORLD_ID } from "./worlds/act1_courtyard/world.manifest.js";
import { ACT2_WORLD_MANIFEST, ACT2_WORLD_ID } from "./worlds/act2_gearworks/world.manifest.js";
import { ACT3_WORLD_MANIFEST, ACT3_WORLD_ID } from "./worlds/act3_botanical/world.manifest.js";
import { ACT1_STAGE_1_MODULE } from "./worlds/act1_courtyard/stages/1-1.stage.js";
import { ACT1_STAGE_2_MODULE } from "./worlds/act1_courtyard/stages/1-2.stage.js";
import { ACT1_STAGE_3_MODULE } from "./worlds/act1_courtyard/stages/1-3.stage.js";
import { ACT1_STAGE_4_MODULE } from "./worlds/act1_courtyard/stages/1-4.stage.js";
import { ACT1_STAGE_5_MODULE } from "./worlds/act1_courtyard/stages/1-5.stage.js";
import { ACT1_STAGE_6_MODULE } from "./worlds/act1_courtyard/stages/1-6.stage.js";
import { ACT1_STAGE_7_MODULE } from "./worlds/act1_courtyard/stages/1-7.stage.js";
import { ACT2_STAGE_1_MODULE } from "./worlds/act2_gearworks/stages/2-1.stage.js";
import { ACT2_STAGE_2_MODULE } from "./worlds/act2_gearworks/stages/2-2.stage.js";
import { ACT2_STAGE_3_MODULE } from "./worlds/act2_gearworks/stages/2-3.stage.js";
import { ACT2_STAGE_4_MODULE } from "./worlds/act2_gearworks/stages/2-4.stage.js";
import { ACT2_STAGE_5_MODULE } from "./worlds/act2_gearworks/stages/2-5.stage.js";
import { ACT2_STAGE_6_MODULE } from "./worlds/act2_gearworks/stages/2-6.stage.js";
import { ACT2_STAGE_7_MODULE } from "./worlds/act2_gearworks/stages/2-7.stage.js";
import { ACT3_STAGE_1_MODULE } from "./worlds/act3_botanical/stages/3-1.stage.js";
import { ACT3_STAGE_2_MODULE } from "./worlds/act3_botanical/stages/3-2.stage.js";
import { ACT3_STAGE_3_MODULE } from "./worlds/act3_botanical/stages/3-3.stage.js";
import { ACT3_STAGE_4_MODULE } from "./worlds/act3_botanical/stages/3-4.stage.js";
import { ACT3_STAGE_5_MODULE } from "./worlds/act3_botanical/stages/3-5.stage.js";
import { ACT3_STAGE_6_MODULE } from "./worlds/act3_botanical/stages/3-6.stage.js";
import { ACT3_STAGE_7_MODULE } from "./worlds/act3_botanical/stages/3-7.stage.js";
import { DYNAMIC_KINETICS_PLUGIN_ID, registerDynamicKineticsPlugin } from "./props/dynamic_kinetics.plugin.js";
import { registerPolarityGearworksPlugin } from "./props/polarity_gearworks.plugin.js";
import { registerBotanicalConservatoryPlugin } from "./props/botanical_conservatory.plugin.js";
import { CORVUS_DOPPELGANGER_BLUEPRINT, CORVUS_DOPPELGANGER_BOSS_ID } from "./worlds/act1_courtyard/bosses/corvus_doppelganger.boss.js";
import { DYNAMO_LEVIATHAN_BLUEPRINT } from "./worlds/act2_gearworks/bosses/dynamo_leviathan.boss.js";
import { BRAMBLE_SOVEREIGN_BLUEPRINT } from "./worlds/act3_botanical/bosses/bramble_sovereign.boss.js";

import {
  registerTheme,
  registerWorld,
  registerStage,
  registerBossBlueprint,
  registerMechanicPlugin,
} from "@hamsy/engine";

export function registerAllContent(): void {
  registerTheme(COURTYARD_THEME);
  registerTheme(GEARWORKS_THEME);
  registerTheme(BOTANICAL_THEME);
  registerWorld(ACT1_WORLD_MANIFEST);
  registerWorld(ACT2_WORLD_MANIFEST);
  registerWorld(ACT3_WORLD_MANIFEST);

  registerStage(ACT1_STAGE_1_MODULE);
  registerStage(ACT1_STAGE_2_MODULE);
  registerStage(ACT1_STAGE_3_MODULE);
  registerStage(ACT1_STAGE_4_MODULE);
  registerStage(ACT1_STAGE_5_MODULE);
  registerStage(ACT1_STAGE_6_MODULE);
  registerStage(ACT1_STAGE_7_MODULE);

  registerStage(ACT2_STAGE_1_MODULE);
  registerStage(ACT2_STAGE_2_MODULE);
  registerStage(ACT2_STAGE_3_MODULE);
  registerStage(ACT2_STAGE_4_MODULE);
  registerStage(ACT2_STAGE_5_MODULE);
  registerStage(ACT2_STAGE_6_MODULE);
  registerStage(ACT2_STAGE_7_MODULE);

  registerStage(ACT3_STAGE_1_MODULE);
  registerStage(ACT3_STAGE_2_MODULE);
  registerStage(ACT3_STAGE_3_MODULE);
  registerStage(ACT3_STAGE_4_MODULE);
  registerStage(ACT3_STAGE_5_MODULE);
  registerStage(ACT3_STAGE_6_MODULE);
  registerStage(ACT3_STAGE_7_MODULE);

  registerBossBlueprint(CORVUS_DOPPELGANGER_BLUEPRINT);
  registerBossBlueprint(DYNAMO_LEVIATHAN_BLUEPRINT);
  registerBossBlueprint(BRAMBLE_SOVEREIGN_BLUEPRINT);
  registerDynamicKineticsPlugin();
  registerPolarityGearworksPlugin();
  registerBotanicalConservatoryPlugin();
}

// Auto-register at module load
registerAllContent();
