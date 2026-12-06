import type { CharacterId } from "@hamsy/engine";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface StageSaveRecord {
  bestSunseeds: number;
  bestTimeSec?: number;
  clearedAt: number;
}

export const CHAT_OPACITY_STEPS = [0.9, 0.55, 0.25] as const;

export interface ChatBubblePrefs {
  /** Normalized or pixel viewport X (-1 means auto-anchor to safe top/bottom corner) */
  x: number;
  /** Viewport Y (-1 means auto-anchor) */
  y: number;
  /** One of 0.9, 0.55, 0.25 */
  opacity: number;
  collapsed: boolean;
}

export interface SaveData {
  version: 1;
  clearedStages: Record<string, StageSaveRecord>;
  entitlements: string[];
  selectedSkins: Partial<Record<CharacterId, string>>;
  chatBubble: ChatBubblePrefs;
}

const DEFAULT_STORAGE_KEY = "hamsy_foxy_save_v1";

function createDefaultSaveData(): SaveData {
  return {
    version: 1,
    clearedStages: {},
    entitlements: [],
    selectedSkins: {},
    chatBubble: {
      x: -1,
      y: -1,
      opacity: 0.9,
      collapsed: false,
    },
  };
}

function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof globalThis !== "undefined" && "localStorage" in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore storage access errors (e.g. sandboxed iframe / private mode)
  }
  return null;
}

/**
 * Zero-login localStorage SaveStore with safe headless Node & private-browsing fallback.
 */
export class SaveStore {
  private readonly storage: StorageLike | null;
  private readonly key: string;
  private data: SaveData;

  constructor(storage: StorageLike | null = getBrowserStorage(), key = DEFAULT_STORAGE_KEY) {
    this.storage = storage;
    this.key = key;
    this.data = this.load();
  }

  load(): SaveData {
    const fallback = createDefaultSaveData();
    if (!this.storage) return fallback;
    try {
      const raw = this.storage.getItem(this.key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      if (!parsed || parsed.version !== 1) return fallback;
      return {
        version: 1,
        clearedStages:
          parsed.clearedStages && typeof parsed.clearedStages === "object"
            ? parsed.clearedStages
            : {},
        entitlements: Array.isArray(parsed.entitlements)
          ? parsed.entitlements.filter((v): v is string => typeof v === "string")
          : [],
        selectedSkins:
          parsed.selectedSkins && typeof parsed.selectedSkins === "object"
            ? parsed.selectedSkins
            : {},
        chatBubble: {
          x:
            typeof parsed.chatBubble?.x === "number" && Number.isFinite(parsed.chatBubble.x)
              ? parsed.chatBubble.x
              : -1,
          y:
            typeof parsed.chatBubble?.y === "number" && Number.isFinite(parsed.chatBubble.y)
              ? parsed.chatBubble.y
              : -1,
          opacity:
            typeof parsed.chatBubble?.opacity === "number" &&
            ((CHAT_OPACITY_STEPS as readonly number[]).includes(parsed.chatBubble.opacity) ||
              [0.45, 0.2].includes(parsed.chatBubble.opacity))
              ? parsed.chatBubble.opacity
              : 0.9,
          collapsed: Boolean(parsed.chatBubble?.collapsed),
        },
      };
    } catch {
      return fallback;
    }
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(this.key, JSON.stringify(this.data));
    } catch {
      // Ignore quota / private mode failures
    }
  }

  getData(): SaveData {
    return this.data;
  }

  isStageCleared(stageId: string): boolean {
    return Boolean(this.data.clearedStages[stageId]);
  }

  getBestSunseeds(stageId: string): number {
    return this.data.clearedStages[stageId]?.bestSunseeds ?? 0;
  }

  getTotalBestSunseeds(): number {
    return Object.values(this.data.clearedStages).reduce(
      (sum, rec) => sum + (rec.bestSunseeds ?? 0),
      0,
    );
  }

  hasEntitlement(sku: string): boolean {
    return this.data.entitlements.includes(sku);
  }

  markStageCleared(stageId: string, sunseeds: number, timeSec?: number): void {
    const prev = this.data.clearedStages[stageId];
    const cleanSeeds = Math.max(0, Math.floor(sunseeds));
    const bestSunseeds = Math.max(prev?.bestSunseeds ?? 0, cleanSeeds);
    const bestTimeSec =
      typeof timeSec === "number" && Number.isFinite(timeSec)
        ? prev?.bestTimeSec !== undefined
          ? Math.min(prev.bestTimeSec, timeSec)
          : timeSec
        : prev?.bestTimeSec;

    this.data.clearedStages[stageId] = {
      bestSunseeds,
      bestTimeSec,
      clearedAt: Date.now(),
    };
    this.persist();
  }

  getChatBubblePrefs(): ChatBubblePrefs {
    return { ...this.data.chatBubble };
  }

  setChatBubblePrefs(patch: Partial<ChatBubblePrefs>): ChatBubblePrefs {
    this.data.chatBubble = {
      ...this.data.chatBubble,
      ...patch,
    };
    this.persist();
    return { ...this.data.chatBubble };
  }

  reset(): void {
    this.data = createDefaultSaveData();
    if (!this.storage) return;
    try {
      this.storage.removeItem(this.key);
    } catch {
      // Ignore
    }
  }
}

export const defaultSaveStore = new SaveStore();
