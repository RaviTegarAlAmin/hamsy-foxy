import type { LevelConstraintSpec } from "../pcg_types.js";
import type { OffscreenFactory, OffscreenCanvasLike } from "../props/plugin.js";
import type { CharacterId, LevelDef, StageKind } from "../types.js";

export type { StageKind };

export type UnlockRule =
  | { type: "free" }
  | { type: "stage_clear"; stageId: string }
  | { type: "sunseeds"; count: number }
  | { type: "entitlement"; sku: string };

export type StageDifficulty = "normal" | "hard" | "bonus";

export type StageSource =
  | { kind: "handcrafted"; level: LevelDef }
  | {
      kind: "pcg_baked";
      spec: LevelConstraintSpec;
      patch?: (level: LevelDef) => LevelDef;
    };

export interface StageModule {
  id: string;
  worldId: string;
  title: string;
  shortLabel: string;
  difficulty: StageDifficulty;
  stageKind?: StageKind;
  source: StageSource;
}

export interface WorldManifest {
  id: string;
  title: string;
  order: number;
  themeId: string;
  stageIds: string[];
  unlockRule: UnlockRule;
}

export interface ThemePalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  silhouette: string;
  towerWall: string;
  towerRoof: string;
  accent: string;
}

export interface ThemePack {
  id: string;
  title: string;
  mode: "procedural" | "sheet";
  palette: ThemePalette;
  /** Future sprite-sheet / backdrop atlas URL seam (PNG/WebP) */
  sheetUrl?: string;
  bakeBackdrop?: (
    offscreen: OffscreenFactory,
    levelId: string,
    levelIndex: number,
  ) => OffscreenCanvasLike;
}

export interface SkinPack {
  id: string;
  title: string;
  character: CharacterId;
  mode: "procedural" | "sheet";
  palette?: Record<string, string>;
  /** Future character sprite-sheet URL seam (PNG/WebP) */
  sheetUrl?: string;
  unlockRule: UnlockRule;
}
