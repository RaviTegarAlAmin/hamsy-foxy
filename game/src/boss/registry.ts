import type { BossBlueprint } from "./types.js";

const bossBlueprints = new Map<string, BossBlueprint>();

export function registerBossBlueprint(blueprint: BossBlueprint): void {
  bossBlueprints.set(blueprint.id, blueprint);
}

export function getBossBlueprint(bossId: string): BossBlueprint | undefined {
  return bossBlueprints.get(bossId);
}

export function getAllBossBlueprints(): BossBlueprint[] {
  return [...bossBlueprints.values()];
}

export function unregisterBossBlueprint(bossId: string): void {
  bossBlueprints.delete(bossId);
}
