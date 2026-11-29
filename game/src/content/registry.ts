import type { LevelConstraintSpec } from "../pcg/types.js";
import type { SaveStore } from "../save.js";
import type { LevelDef } from "../types.js";
import type {
  SkinPack,
  StageModule,
  ThemePack,
  UnlockRule,
  WorldManifest,
} from "./schema.js";
import { COURTYARD_THEME } from "./worlds/act1_courtyard/courtyard.theme.js";
import "./worlds/act1_courtyard/bosses/corvus_doppelganger.boss.js";
import { ACT1_STAGE_1_MODULE } from "./worlds/act1_courtyard/stages/1-1.stage.js";
import { ACT1_STAGE_2_MODULE } from "./worlds/act1_courtyard/stages/1-2.stage.js";
import { ACT1_STAGE_3_MODULE } from "./worlds/act1_courtyard/stages/1-3.stage.js";
import { ACT1_STAGE_4_MODULE } from "./worlds/act1_courtyard/stages/1-4.stage.js";
import { ACT1_STAGE_5_MODULE } from "./worlds/act1_courtyard/stages/1-5.stage.js";
import { ACT1_STAGE_6_MODULE } from "./worlds/act1_courtyard/stages/1-6.stage.js";
import { ACT1_STAGE_7_MODULE } from "./worlds/act1_courtyard/stages/1-7.stage.js";
import { ACT1_WORLD_MANIFEST } from "./worlds/act1_courtyard/world.manifest.js";
import { ACT2_WORLD_MANIFEST } from "./worlds/act2_gearworks/world.manifest.js";
import "../props/dynamic_kinetics.plugin.js";
import "../boss/plugin.js";

export type PcgStageCompiler = (spec: LevelConstraintSpec) => LevelDef;

const worlds = new Map<string, WorldManifest>();
const stages = new Map<string, StageModule>();
const themes = new Map<string, ThemePack>();
const skins = new Map<string, SkinPack>();
const bakedLevelCache = new Map<string, LevelDef>();

let defaultPcgCompiler: PcgStageCompiler | null = null;

export function registerPcgStageCompiler(compiler: PcgStageCompiler | null): void {
  defaultPcgCompiler = compiler;
}

export function registerWorld(manifest: WorldManifest): void {
  worlds.set(manifest.id, manifest);
}

export function registerStage(stage: StageModule): void {
  stages.set(stage.id, stage);
  bakedLevelCache.delete(stage.id);
}

export function unregisterStage(stageId: string): void {
  stages.delete(stageId);
  bakedLevelCache.delete(stageId);
}

export function registerTheme(theme: ThemePack): void {
  themes.set(theme.id, theme);
}

export function registerSkin(skin: SkinPack): void {
  skins.set(skin.id, skin);
}

export function getWorlds(): WorldManifest[] {
  return [...worlds.values()].sort((a, b) => a.order - b.order);
}

export function getWorld(worldId: string): WorldManifest | undefined {
  return worlds.get(worldId);
}

export function getTheme(themeId: string): ThemePack | undefined {
  return themes.get(themeId);
}

export function getSkins(): SkinPack[] {
  return [...skins.values()];
}

export function getSkin(skinId: string): SkinPack | undefined {
  return skins.get(skinId);
}

export function getStageModule(stageId: string): StageModule | undefined {
  return stages.get(stageId);
}

export function getStagesForWorld(worldId: string): StageModule[] {
  const manifest = worlds.get(worldId);
  if (!manifest) return [];
  return manifest.stageIds
    .map((id) => stages.get(id))
    .filter((s): s is StageModule => Boolean(s));
}

export function getAllStageModules(): StageModule[] {
  const ordered: StageModule[] = [];
  const seen = new Set<string>();
  for (const world of getWorlds()) {
    for (const id of world.stageIds) {
      const mod = stages.get(id);
      if (mod && !seen.has(mod.id)) {
        seen.add(mod.id);
        ordered.push(mod);
      }
    }
  }
  for (const mod of stages.values()) {
    if (!seen.has(mod.id)) {
      ordered.push(mod);
    }
  }
  return ordered;
}

export function getStageIndex(stageId: string): number {
  return getAllStageModules().findIndex((s) => s.id === stageId);
}

export function getNextStageModule(currentStageId: string): StageModule | null {
  const all = getAllStageModules();
  const idx = all.findIndex((s) => s.id === currentStageId);
  if (idx < 0 || idx + 1 >= all.length) return null;
  return all[idx + 1];
}

export function resolveStageLevel(
  stageIdOrIndex: string | number,
  pcgCompiler: PcgStageCompiler | null = defaultPcgCompiler,
): LevelDef {
  const all = getAllStageModules();
  const mod =
    typeof stageIdOrIndex === "number"
      ? all[Math.max(0, Math.min(stageIdOrIndex, all.length - 1))]
      : stages.get(stageIdOrIndex);

  if (!mod) {
    throw new Error(`Unknown stage module: ${String(stageIdOrIndex)}`);
  }

  if (mod.source.kind === "handcrafted") {
    const world = worlds.get(mod.worldId);
    const level = mod.source.level;
    const themeId = level.themeId ?? world?.themeId;
    const stageKind = level.stageKind ?? mod.stageKind;
    if (
      level.id === mod.id &&
      level.themeId === themeId &&
      level.stageKind === stageKind
    ) {
      return level;
    }
    return {
      ...level,
      id: mod.id,
      themeId,
      stageKind,
    };
  }

  const cached = bakedLevelCache.get(mod.id);
  if (cached) return cached;

  if (!pcgCompiler) {
    throw new Error(
      `Stage "${mod.id}" uses pcg_baked source, but no PCG compiler was provided or registered.`,
    );
  }

  let compiled = pcgCompiler(mod.source.spec);
  if (mod.source.patch) {
    compiled = mod.source.patch(compiled);
  }
  const world = worlds.get(mod.worldId);
  const finalized: LevelDef = {
    ...compiled,
    id: mod.id,
    themeId: compiled.themeId ?? world?.themeId,
    stageKind: compiled.stageKind ?? mod.stageKind,
  };
  bakedLevelCache.set(mod.id, finalized);
  return finalized;
}

export function isUnlockRuleSatisfied(
  rule: UnlockRule,
  saveStore: SaveStore,
): boolean {
  switch (rule.type) {
    case "free":
      return true;
    case "stage_clear":
      return saveStore.isStageCleared(rule.stageId);
    case "sunseeds":
      return saveStore.getTotalBestSunseeds() >= rule.count;
    case "entitlement":
      return saveStore.hasEntitlement(rule.sku);
  }
}

// ---------------- DEFAULT BUILT-IN CONTENT REGISTRATION ----------------
registerTheme(COURTYARD_THEME);
registerWorld(ACT1_WORLD_MANIFEST);
registerWorld(ACT2_WORLD_MANIFEST);
registerStage(ACT1_STAGE_1_MODULE);
registerStage(ACT1_STAGE_2_MODULE);
registerStage(ACT1_STAGE_3_MODULE);
registerStage(ACT1_STAGE_4_MODULE);
registerStage(ACT1_STAGE_5_MODULE);
registerStage(ACT1_STAGE_6_MODULE);
registerStage(ACT1_STAGE_7_MODULE);

registerSkin({
  id: "foxy-rogue-default",
  title: "Clockwork Rogue",
  character: "foxy",
  mode: "procedural",
  unlockRule: { type: "free" },
});
registerSkin({
  id: "hamsy-mechanic-default",
  title: "Brass Mechanic",
  character: "hamsy",
  mode: "procedural",
  unlockRule: { type: "free" },
});
