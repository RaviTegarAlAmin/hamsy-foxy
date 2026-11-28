import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { RunnableConfig } from "@langchain/core/runnables";
import {
  BaseCheckpointSaver,
  type Checkpoint,
  type CheckpointListOptions,
  type CheckpointMetadata,
  type CheckpointPendingWrite,
  type CheckpointTuple,
  type PendingWrite,
  WRITES_IDX_MAP,
  copyCheckpoint,
  getCheckpointId,
} from "@langchain/langgraph-checkpoint";
import type { AgentConfig, ModelTier, RoleName } from "./config.js";

const TASKS_CHANNEL = "__pregel_tasks";

export interface CachedLlmEntry {
  text: string;
  inputTokens: number;
  cachedTokens: number;
  outputTokens: number;
  createdAt: string;
}

/**
 * Layer 1: Exact-match SQLite LLM Response Cache.
 * Keyed by SHA-256(provider + model + staticPrefix + dynamicPrompt).
 * Identical or retried calls cost $0.
 */
export class NodeSqliteCache {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS llm_cache (
        cache_key TEXT PRIMARY KEY,
        model TEXT NOT NULL,
        response_text TEXT NOT NULL,
        input_tokens INTEGER NOT NULL,
        cached_tokens INTEGER NOT NULL,
        output_tokens INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
  }

  static makeKey(
    provider: string,
    model: string,
    staticPrefix: string,
    dynamicPrompt: string,
  ): string {
    return crypto
      .createHash("sha256")
      .update(
        JSON.stringify([provider, model, staticPrefix, dynamicPrompt]),
      )
      .digest("hex");
  }

  get(cacheKey: string): CachedLlmEntry | null {
    const row = this.db
      .prepare(
        `SELECT response_text, input_tokens, cached_tokens, output_tokens, created_at
         FROM llm_cache WHERE cache_key = ?`,
      )
      .get(cacheKey) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      text: String(row.response_text),
      inputTokens: Number(row.input_tokens),
      cachedTokens: Number(row.cached_tokens),
      outputTokens: Number(row.output_tokens),
      createdAt: String(row.created_at),
    };
  }

  set(cacheKey: string, model: string, entry: Omit<CachedLlmEntry, "createdAt">): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO llm_cache
         (cache_key, model, response_text, input_tokens, cached_tokens, output_tokens, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        cacheKey,
        model,
        entry.text,
        entry.inputTokens,
        entry.cachedTokens,
        entry.outputTokens,
        new Date().toISOString(),
      );
  }

  count(): number {
    const row = this.db
      .prepare(`SELECT COUNT(*) AS cnt FROM llm_cache`)
      .get() as Record<string, unknown>;
    return Number(row.cnt ?? 0);
  }

  close(): void {
    this.db.close();
  }
}

/**
 * Layer 3: File-hash verification cache.
 * Skips redundant verification when watched files have not changed.
 */
export class FileHashCache {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS file_verify_cache (
        check_name TEXT PRIMARY KEY,
        files_hash TEXT NOT NULL,
        passed INTEGER NOT NULL,
        summary TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
  }

  static computeFilesHash(filePaths: string[]): string {
    const hash = crypto.createHash("sha256");
    const sorted = [...filePaths].sort();
    for (const filePath of sorted) {
      hash.update(filePath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        hash.update(fs.readFileSync(filePath));
      } else {
        hash.update("<MISSING>");
      }
    }
    return hash.digest("hex");
  }

  getIfFresh(
    checkName: string,
    currentHash: string,
  ): { passed: boolean; summary: string } | null {
    const row = this.db
      .prepare(
        `SELECT files_hash, passed, summary FROM file_verify_cache WHERE check_name = ?`,
      )
      .get(checkName) as Record<string, unknown> | undefined;
    if (!row || String(row.files_hash) !== currentHash) return null;
    return {
      passed: Number(row.passed) === 1,
      summary: String(row.summary),
    };
  }

  record(
    checkName: string,
    filesHash: string,
    passed: boolean,
    summary: string,
  ): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO file_verify_cache
         (check_name, files_hash, passed, summary, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        checkName,
        filesHash,
        passed ? 1 : 0,
        summary,
        new Date().toISOString(),
      );
  }

  close(): void {
    this.db.close();
  }
}

export interface UsageRecord {
  threadId: string;
  role: RoleName;
  tier: ModelTier;
  model: string;
  inputTokens: number;
  cachedTokens: number;
  outputTokens: number;
  estCostUsd: number;
  cacheHit: boolean;
}

export interface UsageSummary {
  totalCalls: number;
  cacheHits: number;
  totalInputTokens: number;
  totalCachedTokens: number;
  totalOutputTokens: number;
  totalCostUsd: number;
  byTier: Record<string, { calls: number; costUsd: number }>;
}

/**
 * Persistent SQLite usage & cost telemetry.
 */
export class UsageTelemetry {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS usage_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ts TEXT NOT NULL,
        thread_id TEXT NOT NULL,
        role TEXT NOT NULL,
        tier TEXT NOT NULL,
        model TEXT NOT NULL,
        input_tokens INTEGER NOT NULL,
        cached_tokens INTEGER NOT NULL,
        output_tokens INTEGER NOT NULL,
        est_cost_usd REAL NOT NULL,
        cache_hit INTEGER NOT NULL
      );
    `);
  }

  record(rec: UsageRecord): void {
    this.db
      .prepare(
        `INSERT INTO usage_log
         (ts, thread_id, role, tier, model, input_tokens, cached_tokens, output_tokens, est_cost_usd, cache_hit)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        new Date().toISOString(),
        rec.threadId,
        rec.role,
        rec.tier,
        rec.model,
        rec.inputTokens,
        rec.cachedTokens,
        rec.outputTokens,
        rec.estCostUsd,
        rec.cacheHit ? 1 : 0,
      );
  }

  getTotalSpendUsd(threadId?: string): number {
    const row = threadId
      ? (this.db
          .prepare(
            `SELECT COALESCE(SUM(est_cost_usd), 0) AS total FROM usage_log WHERE thread_id = ?`,
          )
          .get(threadId) as Record<string, unknown>)
      : (this.db
          .prepare(`SELECT COALESCE(SUM(est_cost_usd), 0) AS total FROM usage_log`)
          .get() as Record<string, unknown>);
    return Number(row.total ?? 0);
  }

  getSummary(threadId?: string): UsageSummary {
    const where = threadId ? "WHERE thread_id = ?" : "";
    const params = threadId ? [threadId] : [];
    const totals = this.db
      .prepare(
        `SELECT
           COUNT(*) AS total_calls,
           COALESCE(SUM(cache_hit), 0) AS cache_hits,
           COALESCE(SUM(input_tokens), 0) AS input_tokens,
           COALESCE(SUM(cached_tokens), 0) AS cached_tokens,
           COALESCE(SUM(output_tokens), 0) AS output_tokens,
           COALESCE(SUM(est_cost_usd), 0) AS cost_usd
         FROM usage_log ${where}`,
      )
      .get(...params) as Record<string, unknown>;

    const tierRows = this.db
      .prepare(
        `SELECT tier, COUNT(*) AS calls, COALESCE(SUM(est_cost_usd), 0) AS cost_usd
         FROM usage_log ${where} GROUP BY tier`,
      )
      .all(...params) as Array<Record<string, unknown>>;

    const byTier: Record<string, { calls: number; costUsd: number }> = {};
    for (const r of tierRows) {
      byTier[String(r.tier)] = {
        calls: Number(r.calls ?? 0),
        costUsd: Number(Number(r.cost_usd ?? 0).toFixed(6)),
      };
    }

    return {
      totalCalls: Number(totals.total_calls ?? 0),
      cacheHits: Number(totals.cache_hits ?? 0),
      totalInputTokens: Number(totals.input_tokens ?? 0),
      totalCachedTokens: Number(totals.cached_tokens ?? 0),
      totalOutputTokens: Number(totals.output_tokens ?? 0),
      totalCostUsd: Number(Number(totals.cost_usd ?? 0).toFixed(6)),
      byTier,
    };
  }

  close(): void {
    this.db.close();
  }
}

/**
 * Bounded compact rolling project memory (`MEMORY.md` + `.agent_state/memory.json`).
 * Hard-capped so prompts never bloat with raw transcript history.
 */
export class CompactMemoryStore {
  private readonly mdPath: string;
  private readonly jsonPath: string;
  private readonly maxChars: number;

  constructor(config: AgentConfig) {
    this.mdPath = path.join(config.workspaceRoot, "MEMORY.md");
    this.jsonPath = path.join(config.stateDir, "memory.json");
    this.maxChars = config.maxMemoryChars;
  }

  readCompactSummary(): string {
    let md = "";
    if (fs.existsSync(this.mdPath)) {
      md = fs.readFileSync(this.mdPath, "utf8");
    }
    let notes: string[] = [];
    if (fs.existsSync(this.jsonPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.jsonPath, "utf8")) as {
          recentCompletedSteps?: string[];
        };
        notes = parsed.recentCompletedSteps ?? [];
      } catch {
        notes = [];
      }
    }
    const combined =
      notes.length > 0
        ? `${md.trim()}\n\n## Recent Completed Steps\n${notes.map((n) => `- ${n}`).join("\n")}`
        : md.trim();
    if (combined.length <= this.maxChars) return combined;
    return `${combined.slice(0, this.maxChars - 32)}\n...[truncated to budget cap]`;
  }

  appendCompletedStep(stepSummary: string): void {
    fs.mkdirSync(path.dirname(this.jsonPath), { recursive: true });
    let data: { recentCompletedSteps: string[] } = { recentCompletedSteps: [] };
    if (fs.existsSync(this.jsonPath)) {
      try {
        data = JSON.parse(fs.readFileSync(this.jsonPath, "utf8")) as {
          recentCompletedSteps: string[];
        };
      } catch {
        data = { recentCompletedSteps: [] };
      }
    }
    data.recentCompletedSteps.push(
      `${new Date().toISOString().slice(0, 19)}Z: ${stepSummary.slice(0, 180)}`,
    );
    // Keep only the most recent 12 compact step entries
    data.recentCompletedSteps = data.recentCompletedSteps.slice(-12);
    fs.writeFileSync(this.jsonPath, JSON.stringify(data, null, 2), "utf8");
  }
}

/**
 * LangGraph BaseCheckpointSaver implemented directly over Node 24's built-in `node:sqlite`.
 * Zero native C++ build dependencies on Windows.
 */
export class NodeSqliteSaver extends BaseCheckpointSaver {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    super();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS checkpoints (
        thread_id TEXT NOT NULL,
        checkpoint_ns TEXT NOT NULL DEFAULT '',
        checkpoint_id TEXT NOT NULL,
        parent_checkpoint_id TEXT,
        type TEXT NOT NULL,
        checkpoint BLOB NOT NULL,
        metadata BLOB NOT NULL,
        PRIMARY KEY (thread_id, checkpoint_ns, checkpoint_id)
      );
      CREATE TABLE IF NOT EXISTS checkpoint_writes (
        thread_id TEXT NOT NULL,
        checkpoint_ns TEXT NOT NULL DEFAULT '',
        checkpoint_id TEXT NOT NULL,
        task_id TEXT NOT NULL,
        idx INTEGER NOT NULL,
        channel TEXT NOT NULL,
        type TEXT NOT NULL,
        value BLOB NOT NULL,
        PRIMARY KEY (thread_id, checkpoint_ns, checkpoint_id, task_id, idx)
      );
    `);
  }

  private async loadPendingSends(
    threadId: string,
    checkpointNs: string,
    parentCheckpointId?: string | null,
  ): Promise<unknown[]> {
    if (!parentCheckpointId) return [];
    const rows = this.db
      .prepare(
        `SELECT type, value FROM checkpoint_writes
         WHERE thread_id = ? AND checkpoint_ns = ? AND checkpoint_id = ? AND channel = ?
         ORDER BY task_id, idx`,
      )
      .all(threadId, checkpointNs, parentCheckpointId, TASKS_CHANNEL) as Array<{
      type: string;
      value: Uint8Array;
    }>;
    return Promise.all(
      rows.map((r) => this.serde.loadsTyped(r.type, new Uint8Array(r.value))),
    );
  }

  private async loadPendingWrites(
    threadId: string,
    checkpointNs: string,
    checkpointId: string,
  ): Promise<CheckpointPendingWrite[]> {
    const rows = this.db
      .prepare(
        `SELECT task_id, channel, type, value FROM checkpoint_writes
         WHERE thread_id = ? AND checkpoint_ns = ? AND checkpoint_id = ?
         ORDER BY task_id, idx`,
      )
      .all(threadId, checkpointNs, checkpointId) as Array<{
      task_id: string;
      channel: string;
      type: string;
      value: Uint8Array;
    }>;
    return Promise.all(
      rows.map(async (r): Promise<CheckpointPendingWrite> => [
        r.task_id,
        r.channel,
        await this.serde.loadsTyped(r.type, new Uint8Array(r.value)),
      ]),
    );
  }

  async getTuple(config: RunnableConfig): Promise<CheckpointTuple | undefined> {
    const threadId = String(config.configurable?.thread_id ?? "");
    const checkpointNs = String(config.configurable?.checkpoint_ns ?? "");
    const requestedId = getCheckpointId(config);
    if (!threadId) return undefined;

    const row = requestedId
      ? (this.db
          .prepare(
            `SELECT checkpoint_id, parent_checkpoint_id, type, checkpoint, metadata
             FROM checkpoints
             WHERE thread_id = ? AND checkpoint_ns = ? AND checkpoint_id = ?`,
          )
          .get(threadId, checkpointNs, requestedId) as
          | Record<string, unknown>
          | undefined)
      : (this.db
          .prepare(
            `SELECT checkpoint_id, parent_checkpoint_id, type, checkpoint, metadata
             FROM checkpoints
             WHERE thread_id = ? AND checkpoint_ns = ?
             ORDER BY checkpoint_id DESC LIMIT 1`,
          )
          .get(threadId, checkpointNs) as Record<string, unknown> | undefined);

    if (!row) return undefined;

    const checkpointId = String(row.checkpoint_id);
    const parentCheckpointId = row.parent_checkpoint_id
      ? String(row.parent_checkpoint_id)
      : undefined;
    const type = String(row.type);
    const checkpointBytes = new Uint8Array(row.checkpoint as Uint8Array);
    const metadataBytes = new Uint8Array(row.metadata as Uint8Array);

    const pendingSends = await this.loadPendingSends(
      threadId,
      checkpointNs,
      parentCheckpointId,
    );
    const pendingWrites = await this.loadPendingWrites(
      threadId,
      checkpointNs,
      checkpointId,
    );

    const deserialized = (await this.serde.loadsTyped(
      type,
      checkpointBytes,
    )) as Checkpoint;
    const checkpoint: Checkpoint = {
      ...deserialized,
      pending_sends: pendingSends as Checkpoint["pending_sends"],
    };
    const metadata = (await this.serde.loadsTyped(
      type,
      metadataBytes,
    )) as CheckpointMetadata;

    const tuple: CheckpointTuple = {
      config: {
        configurable: {
          thread_id: threadId,
          checkpoint_ns: checkpointNs,
          checkpoint_id: checkpointId,
        },
      },
      checkpoint,
      metadata,
      pendingWrites,
    };
    if (parentCheckpointId) {
      tuple.parentConfig = {
        configurable: {
          thread_id: threadId,
          checkpoint_ns: checkpointNs,
          checkpoint_id: parentCheckpointId,
        },
      };
    }
    return tuple;
  }

  async *list(
    config: RunnableConfig,
    options?: CheckpointListOptions,
  ): AsyncGenerator<CheckpointTuple> {
    const threadId = config.configurable?.thread_id as string | undefined;
    const checkpointNs = config.configurable?.checkpoint_ns as
      | string
      | undefined;
    const beforeId = options?.before?.configurable?.checkpoint_id as
      | string
      | undefined;
    const limit = options?.limit;

    const clauses: string[] = [];
    const params: Array<string | number> = [];
    if (threadId) {
      clauses.push("thread_id = ?");
      params.push(threadId);
    }
    if (checkpointNs !== undefined) {
      clauses.push("checkpoint_ns = ?");
      params.push(checkpointNs);
    }
    if (beforeId) {
      clauses.push("checkpoint_id < ?");
      params.push(beforeId);
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const limitSql = limit !== undefined ? `LIMIT ${Number(limit)}` : "";

    const rows = this.db
      .prepare(
        `SELECT thread_id, checkpoint_ns, checkpoint_id, parent_checkpoint_id, type, checkpoint, metadata
         FROM checkpoints ${where} ORDER BY checkpoint_id DESC ${limitSql}`,
      )
      .all(...params) as Array<Record<string, unknown>>;

    for (const row of rows) {
      const tId = String(row.thread_id);
      const ns = String(row.checkpoint_ns);
      const cId = String(row.checkpoint_id);
      const pId = row.parent_checkpoint_id
        ? String(row.parent_checkpoint_id)
        : undefined;
      const type = String(row.type);
      const metadata = (await this.serde.loadsTyped(
        type,
        new Uint8Array(row.metadata as Uint8Array),
      )) as CheckpointMetadata;

      if (
        options?.filter &&
        !Object.entries(options.filter).every(
          ([k, v]) => (metadata as unknown as Record<string, unknown>)[k] === v,
        )
      ) {
        continue;
      }

      const pendingSends = await this.loadPendingSends(tId, ns, pId);
      const pendingWrites = await this.loadPendingWrites(tId, ns, cId);
      const deserialized = (await this.serde.loadsTyped(
        type,
        new Uint8Array(row.checkpoint as Uint8Array),
      )) as Checkpoint;

      const tuple: CheckpointTuple = {
        config: {
          configurable: {
            thread_id: tId,
            checkpoint_ns: ns,
            checkpoint_id: cId,
          },
        },
        checkpoint: {
          ...deserialized,
          pending_sends: pendingSends as Checkpoint["pending_sends"],
        },
        metadata,
        pendingWrites,
      };
      if (pId) {
        tuple.parentConfig = {
          configurable: {
            thread_id: tId,
            checkpoint_ns: ns,
            checkpoint_id: pId,
          },
        };
      }
      yield tuple;
    }
  }

  async put(
    config: RunnableConfig,
    checkpoint: Checkpoint,
    metadata: CheckpointMetadata,
  ): Promise<RunnableConfig> {
    const threadId = String(config.configurable?.thread_id ?? "");
    const checkpointNs = String(config.configurable?.checkpoint_ns ?? "");
    const parentCheckpointId = config.configurable?.checkpoint_id
      ? String(config.configurable.checkpoint_id)
      : null;
    if (!threadId) {
      throw new Error("NodeSqliteSaver.put requires configurable.thread_id");
    }

    const prepared = copyCheckpoint(checkpoint);
    const [type, serializedCheckpoint] = this.serde.dumpsTyped(prepared);
    const [, serializedMetadata] = this.serde.dumpsTyped(metadata);

    this.db
      .prepare(
        `INSERT OR REPLACE INTO checkpoints
         (thread_id, checkpoint_ns, checkpoint_id, parent_checkpoint_id, type, checkpoint, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        threadId,
        checkpointNs,
        prepared.id,
        parentCheckpointId,
        type,
        serializedCheckpoint,
        serializedMetadata,
      );

    return {
      configurable: {
        thread_id: threadId,
        checkpoint_ns: checkpointNs,
        checkpoint_id: prepared.id,
      },
    };
  }

  async putWrites(
    config: RunnableConfig,
    writes: PendingWrite[],
    taskId: string,
  ): Promise<void> {
    const threadId = String(config.configurable?.thread_id ?? "");
    const checkpointNs = String(config.configurable?.checkpoint_ns ?? "");
    const checkpointId = String(config.configurable?.checkpoint_id ?? "");
    if (!threadId || !checkpointId) return;

    const stmt = this.db.prepare(
      `INSERT OR REPLACE INTO checkpoint_writes
       (thread_id, checkpoint_ns, checkpoint_id, task_id, idx, channel, type, value)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    writes.forEach(([channel, value], index) => {
      const idx =
        WRITES_IDX_MAP[channel] !== undefined ? WRITES_IDX_MAP[channel] : index;
      const [type, serializedValue] = this.serde.dumpsTyped(value);
      stmt.run(
        threadId,
        checkpointNs,
        checkpointId,
        taskId,
        idx,
        channel,
        type,
        serializedValue,
      );
    });
  }

  close(): void {
    this.db.close();
  }
}
