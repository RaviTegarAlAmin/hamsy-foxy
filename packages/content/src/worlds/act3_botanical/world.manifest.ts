import type { WorldManifest } from "@hamsy/engine";
import { BOTANICAL_THEME_ID } from "./botanical.theme.js";

export const ACT3_WORLD_ID = "world_3_botanical";

export const ACT3_WORLD_MANIFEST: WorldManifest = {
  id: ACT3_WORLD_ID,
  title: "ACT 3 · SUNKEN BOTANICAL CONSERVATORY",
  order: 3,
  themeId: BOTANICAL_THEME_ID,
  stageIds: [],
  unlockRule: { type: "free" },
};
