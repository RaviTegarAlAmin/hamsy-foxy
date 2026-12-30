import type { WorldManifest } from "@hamsy/engine";
import { BOTANICAL_THEME_ID } from "./botanical.theme.js";

export const ACT3_WORLD_ID = "world_3_botanical";

export const ACT3_WORLD_MANIFEST: WorldManifest = {
  id: ACT3_WORLD_ID,
  title: "ACT 3 · SUNKEN BOTANICAL CONSERVATORY",
  order: 3,
  themeId: BOTANICAL_THEME_ID,
  stageIds: ["act3-1", "act3-2", "act3-3", "act3-4", "act3-5", "act3-6", "act3-7"],
  unlockRule: { type: "free" },
};
