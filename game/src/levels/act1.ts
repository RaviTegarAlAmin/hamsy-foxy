import { ACT1_STAGE_1_LEVEL } from "../content/worlds/act1_courtyard/stages/1-1.stage.js";
import { ACT1_STAGE_2_LEVEL } from "../content/worlds/act1_courtyard/stages/1-2.stage.js";
import { ACT1_STAGE_3_LEVEL } from "../content/worlds/act1_courtyard/stages/1-3.stage.js";
import type { LevelDef } from "../types.js";

/**
 * Backwards-compatible Act 1 level array re-exported from modular stage files.
 */
export const ACT1_LEVELS: LevelDef[] = [
  ACT1_STAGE_1_LEVEL,
  ACT1_STAGE_2_LEVEL,
  ACT1_STAGE_3_LEVEL,
];
