import type { WorldManifest } from "../../schema.js";
import { COURTYARD_THEME_ID } from "./courtyard.theme.js";

export const ACT1_WORLD_ID = "act1_courtyard";

export const ACT1_WORLD_MANIFEST: WorldManifest = {
  id: ACT1_WORLD_ID,
  title: "ACT 1 · OVERGROWN CLOCKWORK COURTYARD",
  order: 1,
  themeId: COURTYARD_THEME_ID,
  stageIds: ["act1-1", "act1-2", "act1-3", "act1-4", "act1-5", "act1-6", "act1-7"],
  unlockRule: { type: "free" },
};
