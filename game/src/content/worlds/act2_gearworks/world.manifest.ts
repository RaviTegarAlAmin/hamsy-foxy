import type { WorldManifest } from "../../schema.js";
import { COURTYARD_THEME_ID } from "../act1_courtyard/courtyard.theme.js";

export const ACT2_WORLD_ID = "world_2_gearworks";

export const ACT2_WORLD_MANIFEST: WorldManifest = {
  id: ACT2_WORLD_ID,
  title: "ACT 2 · GRAND GEARWORKS",
  order: 2,
  themeId: COURTYARD_THEME_ID,
  stageIds: [],
  unlockRule: { type: "stage_clear", stageId: "act1-7" },
};
