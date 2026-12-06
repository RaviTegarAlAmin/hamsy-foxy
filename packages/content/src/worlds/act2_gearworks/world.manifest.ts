import type { WorldManifest } from "@hamsy/engine";
import { GEARWORKS_THEME_ID } from "./gearworks.theme.js";

export const ACT2_WORLD_ID = "world_2_gearworks";

export const ACT2_WORLD_MANIFEST: WorldManifest = {
  id: ACT2_WORLD_ID,
  title: "ACT 2 · GRAND GEARWORKS",
  order: 2,
  themeId: GEARWORKS_THEME_ID,
  stageIds: ["act2-1", "act2-2", "act2-3", "act2-4", "act2-5", "act2-6", "act2-7"],
  unlockRule: { type: "free" },
};
