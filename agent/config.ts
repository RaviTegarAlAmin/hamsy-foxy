import fs from "node:fs";
import path from "node:path";

export type ModelTier = "tier0" | "tier1a" | "tier1b" | "tier2";
export type ProviderKind = "mock" | "gemini" | "openai-compatible";
export type RoleName =
  | "planner"
  | "researcher"
  | "coder"
  | "content_maker"
  | "verifier_reviewer";

export interface ModelPricing {
  inputPerMillionUsd: number;
  cachedInputPerMillionUsd: number;
  outputPerMillionUsd: number;
}

export interface AgentConfig {
  workspaceRoot: string;
  stateDir: string;
  provider: ProviderKind;
  geminiApiKey: string;
  openaiApiKey: string;
  openaiBaseUrl: string;
  models: Record<Exclude<ModelTier, "tier0">, string>;
  pricing: Record<Exclude<ModelTier, "tier0">, ModelPricing>;
  maxRunBudgetUsd: number;
  maxInputTokensPerStep: number;
  maxOutputTokensPerStep: number;
  maxConsecutiveFailures: number;
  maxEscalationsPerMilestone: number;
  maxMemoryChars: number;
  maxScratchpadBytes: number;
}

export const ROLE_DEFAULT_TIER: Record<RoleName, ModelTier> = {
  planner: "tier2",
  researcher: "tier1a",
  coder: "tier1b",
  content_maker: "tier1a",
  verifier_reviewer: "tier0",
};

/**
 * Hard-enforced relative write boundaries per specialist role.
 * Empty array = strictly read-only.
 */
export const ROLE_WRITE_SANDBOXES: Record<RoleName, readonly string[]> = {
  planner: [],
  researcher: [".agent_state/scratchpad/"],
  coder: ["game/src/", "game/worker/", "game/tests/"],
  content_maker: ["game/public/assets/", "game/src/levels/"],
  verifier_reviewer: [],
};

/** Only the quarantined researcher can touch external web URLs. */
export const ROLE_NETWORK_ALLOWED: Record<RoleName, boolean> = {
  planner: false,
  researcher: true,
  coder: false,
  content_maker: false,
  verifier_reviewer: false,
};

/** Default conservative USD pricing per 1M tokens (overridable in config). */
export const DEFAULT_TIER_PRICING: Record<
  Exclude<ModelTier, "tier0">,
  ModelPricing
> = {
  tier1a: {
    inputPerMillionUsd: 0.1,
    cachedInputPerMillionUsd: 0.025,
    outputPerMillionUsd: 0.4,
  },
  tier1b: {
    inputPerMillionUsd: 0.3,
    cachedInputPerMillionUsd: 0.075,
    outputPerMillionUsd: 2.5,
  },
  tier2: {
    inputPerMillionUsd: 1.25,
    cachedInputPerMillionUsd: 0.31,
    outputPerMillionUsd: 10.0,
  },
};

function parseDotEnv(envPath: string): Record<string, string> {
  if (!fs.existsSync(envPath)) return {};
  const result: Record<string, string> = {};
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

export function loadConfig(
  workspaceRoot = process.cwd(),
  overrides: Partial<AgentConfig> = {},
): AgentConfig {
  const absRoot = path.resolve(workspaceRoot);
  const dotEnv = parseDotEnv(path.join(absRoot, ".env"));
  const env = (key: string, fallback: string): string =>
    process.env[key] ?? dotEnv[key] ?? fallback;

  const providerRaw = env("LLM_PROVIDER", "mock");
  const provider: ProviderKind =
    providerRaw === "gemini" || providerRaw === "openai-compatible"
      ? providerRaw
      : "mock";

  const base: AgentConfig = {
    workspaceRoot: absRoot,
    stateDir: path.join(absRoot, ".agent_state"),
    provider,
    geminiApiKey: env("GEMINI_API_KEY", ""),
    openaiApiKey: env("OPENAI_API_KEY", ""),
    openaiBaseUrl: env("OPENAI_BASE_URL", "https://api.openai.com/v1"),
    models: {
      tier1a: env("MODEL_TIER_1A", "gemini-2.5-flash-lite"),
      tier1b: env("MODEL_TIER_1B", "gemini-2.5-flash"),
      tier2: env("MODEL_TIER_2", "gemini-2.5-pro"),
    },
    pricing: DEFAULT_TIER_PRICING,
    maxRunBudgetUsd: Number(env("MAX_RUN_BUDGET_USD", "1.00")),
    maxInputTokensPerStep: Number(env("MAX_INPUT_TOKENS_PER_STEP", "25000")),
    maxOutputTokensPerStep: Number(env("MAX_OUTPUT_TOKENS_PER_STEP", "6000")),
    maxConsecutiveFailures: Number(env("MAX_CONSECUTIVE_FAILURES", "3")),
    maxEscalationsPerMilestone: Number(
      env("MAX_ESCALATIONS_PER_MILESTONE", "2"),
    ),
    maxMemoryChars: 6000, // ~1,500 tokens hard ceiling
    maxScratchpadBytes: 16 * 1024, // 16 KB max per untrusted scratchpad write
  };

  return {
    ...base,
    ...overrides,
    models: { ...base.models, ...(overrides.models ?? {}) },
    pricing: { ...base.pricing, ...(overrides.pricing ?? {}) },
  };
}

export function estimateCostUsd(
  pricing: ModelPricing,
  inputTokens: number,
  cachedTokens: number,
  outputTokens: number,
): number {
  const uncachedInput = Math.max(0, inputTokens - cachedTokens);
  const cost =
    (uncachedInput / 1_000_000) * pricing.inputPerMillionUsd +
    (cachedTokens / 1_000_000) * pricing.cachedInputPerMillionUsd +
    (outputTokens / 1_000_000) * pricing.outputPerMillionUsd;
  return Number(cost.toFixed(6));
}
