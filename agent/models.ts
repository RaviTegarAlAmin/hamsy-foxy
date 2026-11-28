import {
  type AgentConfig,
  type ModelTier,
  type RoleName,
  estimateCostUsd,
} from "./config.js";
import type { BruteStopGuard, CircuitBreaker } from "./guardrails.js";
import {
  NodeSqliteCache,
  type UsageTelemetry,
} from "./sqlite_store.js";

export interface LlmCallRequest {
  threadId: string;
  role: RoleName;
  tier: Exclude<ModelTier, "tier0">;
  /** Immutable prefix placed first to maximize provider prompt/prefix caching (75-90% discount). */
  staticPrefix: string;
  /** Small, step-scoped dynamic prompt (never raw transcript dump). */
  dynamicPrompt: string;
  /** Optional deterministic mock responder used when provider === "mock". */
  mockResponse?: string;
}

export interface LlmCallResponse {
  text: string;
  model: string;
  tier: Exclude<ModelTier, "tier0">;
  inputTokens: number;
  cachedTokens: number;
  outputTokens: number;
  estCostUsd: number;
  cacheHit: boolean;
}

function approxTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

/**
 * 4-Tier Model Router with:
 * - Pre-call Brute Stop + Circuit Breaker checks
 * - Layer 1 exact SQLite response cache ($0 on hit)
 * - Layer 2 immutable static prefix separation for provider prompt caching
 * - Post-call token-spike + budget checks + SQLite telemetry logging
 */
export class TieredModelRouter {
  private readonly config: AgentConfig;
  private readonly cache: NodeSqliteCache;
  private readonly telemetry: UsageTelemetry;
  private readonly breaker: CircuitBreaker;
  private readonly stopGuard: BruteStopGuard;

  constructor(deps: {
    config: AgentConfig;
    cache: NodeSqliteCache;
    telemetry: UsageTelemetry;
    breaker: CircuitBreaker;
    stopGuard: BruteStopGuard;
  }) {
    this.config = deps.config;
    this.cache = deps.cache;
    this.telemetry = deps.telemetry;
    this.breaker = deps.breaker;
    this.stopGuard = deps.stopGuard;
  }

  async invoke(req: LlmCallRequest): Promise<LlmCallResponse> {
    // 1. Brute Stop check before ANY call
    this.stopGuard.assertNotStopped(`llm:${req.role}:${req.tier}`);

    // 2. Circuit Breaker & budget check before ANY call
    const currentSpend = this.telemetry.getTotalSpendUsd(req.threadId);
    this.breaker.assertAllowed(currentSpend);

    const model = this.config.models[req.tier];
    const cacheKey = NodeSqliteCache.makeKey(
      this.config.provider,
      model,
      req.staticPrefix,
      req.dynamicPrompt,
    );

    // 3. Layer 1 exact SQLite LLM cache hit -> $0
    const cached = this.cache.get(cacheKey);
    if (cached) {
      this.telemetry.record({
        threadId: req.threadId,
        role: req.role,
        tier: req.tier,
        model,
        inputTokens: 0,
        cachedTokens: cached.inputTokens,
        outputTokens: 0,
        estCostUsd: 0,
        cacheHit: true,
      });
      return {
        text: cached.text,
        model,
        tier: req.tier,
        inputTokens: 0,
        cachedTokens: cached.inputTokens,
        outputTokens: 0,
        estCostUsd: 0,
        cacheHit: true,
      };
    }

    // 4. Execute provider call (prefix-cache friendly ordering)
    let raw: {
      text: string;
      inputTokens: number;
      cachedTokens: number;
      outputTokens: number;
    };

    if (this.config.provider === "mock") {
      raw = this.callMock(req);
    } else if (this.config.provider === "gemini") {
      raw = await this.callGemini(model, req.staticPrefix, req.dynamicPrompt);
    } else {
      raw = await this.callOpenAiCompatible(
        model,
        req.staticPrefix,
        req.dynamicPrompt,
      );
    }

    const estCostUsd = estimateCostUsd(
      this.config.pricing[req.tier],
      raw.inputTokens,
      raw.cachedTokens,
      raw.outputTokens,
    );

    // 5. Persist response in Layer 1 cache & log telemetry
    this.cache.set(cacheKey, model, raw);
    this.telemetry.record({
      threadId: req.threadId,
      role: req.role,
      tier: req.tier,
      model,
      inputTokens: raw.inputTokens,
      cachedTokens: raw.cachedTokens,
      outputTokens: raw.outputTokens,
      estCostUsd,
      cacheHit: false,
    });

    // 6. Post-call Circuit Breaker token-spike & budget guard
    const updatedSpend = this.telemetry.getTotalSpendUsd(req.threadId);
    this.breaker.recordTokenUsage(
      raw.inputTokens,
      raw.outputTokens,
      updatedSpend,
    );

    return {
      text: raw.text,
      model,
      tier: req.tier,
      inputTokens: raw.inputTokens,
      cachedTokens: raw.cachedTokens,
      outputTokens: raw.outputTokens,
      estCostUsd,
      cacheHit: false,
    };
  }

  private callMock(req: LlmCallRequest): {
    text: string;
    inputTokens: number;
    cachedTokens: number;
    outputTokens: number;
  } {
    const text =
      req.mockResponse ??
      JSON.stringify({
        mock: true,
        role: req.role,
        tier: req.tier,
        note: "Dry-run response from mock provider",
      });
    const prefixTokens = approxTokens(req.staticPrefix);
    const dynamicTokens = approxTokens(req.dynamicPrompt);
    return {
      text,
      inputTokens: prefixTokens + dynamicTokens,
      cachedTokens: Math.floor(prefixTokens * 0.8),
      outputTokens: approxTokens(text),
    };
  }

  private async callGemini(
    model: string,
    staticPrefix: string,
    dynamicPrompt: string,
  ): Promise<{
    text: string;
    inputTokens: number;
    cachedTokens: number;
    outputTokens: number;
  }> {
    if (!this.config.geminiApiKey) {
      throw new Error("GEMINI_API_KEY is required when LLM_PROVIDER=gemini");
    }
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(this.config.geminiApiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: staticPrefix }] },
        contents: [{ role: "user", parts: [{ text: dynamicPrompt }] }],
        generationConfig: { temperature: 0.2 },
      }),
    });
    if (!res.ok) {
      throw new Error(`Gemini API error (${res.status}): ${await res.text()}`);
    }
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
      usageMetadata?: {
        promptTokenCount?: number;
        cachedContentTokenCount?: number;
        candidatesTokenCount?: number;
      };
    };
    const text =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join("") ?? "";
    return {
      text,
      inputTokens:
        data.usageMetadata?.promptTokenCount ??
        approxTokens(staticPrefix + dynamicPrompt),
      cachedTokens: data.usageMetadata?.cachedContentTokenCount ?? 0,
      outputTokens:
        data.usageMetadata?.candidatesTokenCount ?? approxTokens(text),
    };
  }

  private async callOpenAiCompatible(
    model: string,
    staticPrefix: string,
    dynamicPrompt: string,
  ): Promise<{
    text: string;
    inputTokens: number;
    cachedTokens: number;
    outputTokens: number;
  }> {
    if (!this.config.openaiApiKey) {
      throw new Error(
        "OPENAI_API_KEY is required when LLM_PROVIDER=openai-compatible",
      );
    }
    const base = this.config.openaiBaseUrl.replace(/\/+$/, "");
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.openaiApiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          { role: "system", content: staticPrefix },
          { role: "user", content: dynamicPrompt },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(
        `OpenAI-compatible API error (${res.status}): ${await res.text()}`,
      );
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: {
        prompt_tokens?: number;
        completion_tokens?: number;
        prompt_tokens_details?: { cached_tokens?: number };
      };
    };
    const text = data.choices?.[0]?.message?.content ?? "";
    return {
      text,
      inputTokens:
        data.usage?.prompt_tokens ?? approxTokens(staticPrefix + dynamicPrompt),
      cachedTokens: data.usage?.prompt_tokens_details?.cached_tokens ?? 0,
      outputTokens: data.usage?.completion_tokens ?? approxTokens(text),
    };
  }
}
