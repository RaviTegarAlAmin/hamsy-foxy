import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_BRAIN_DIR = path.join(os.homedir(), ".gemini", "antigravity", "brain");

const SUBAGENT_CREATE_RE = /Created the following subagent:\s*\{\s*"conversationId":\s*"([0-9a-f-]{36})"/gi;
const SUBAGENT_MSG_RE = /<SYSTEM_MESSAGE>[\s\S]*?\bsender=([0-9a-f-]{36})\b/gi;
const HANDOFF_CONV_RE = /"conversation"\s*:\s*\{\s*"id"\s*:\s*"([0-9a-f-]{36})"/gi;
const HANDOFF_URI_RE = /conversation:\/\/([0-9a-f-]{36})/gi;

export function mapModelLabel(model) {
  if (!model) return "Unknown";
  const m = String(model).toLowerCase();
  if (m.includes("carbon")) return "Carbon";
  if (m.includes("neon")) return "Neon";
  if (m.includes("xhigh") || m === "pro") return "Pro/H2-xhigh";
  if (m.includes("lite")) return "H2-lite";
  if (m.includes("high") || m.includes("flash") || m.includes("hydrogen")) return "Flash/H2-high";
  return String(model);
}

function unquoteArg(val) {
  if (typeof val !== "string") return "";
  let s = val.trim();
  if (s.startsWith('"') && s.endsWith('"')) {
    try {
      const parsed = JSON.parse(s);
      if (typeof parsed === "string") s = parsed;
    } catch {
      s = s.slice(1, -1);
    }
  }
  return s;
}

function formatToolCalls(toolCalls) {
  if (!Array.isArray(toolCalls) || toolCalls.length === 0) return [];
  return toolCalls.map((tc) => {
    const name = tc?.name || "unknown";
    const args = tc?.args || {};
    const rawTarget = args.Path || args.AbsolutePath || args.path || args.CommandLine || args.TypeName || "";
    const target = unquoteArg(String(rawTarget));
    const shortTarget = target ? path.basename(target).slice(0, 40) : "";
    return shortTarget ? `${name}(${shortTarget})` : name;
  });
}

function extractMatches(text, regex, outSet) {
  regex.lastIndex = 0;
  let m;
  while ((m = regex.exec(text)) !== null) {
    if (m[1]) outSet.add(m[1].toLowerCase());
  }
}

export function parseTranscriptFile(filePath, selfConvId = "") {
  const selfLower = selfConvId.toLowerCase();
  const steps = [];
  const subagentIds = new Set();
  const handoffIds = new Set();

  if (!filePath || !fs.existsSync(filePath)) {
    return {
      steps,
      subagentIds: [],
      handoffIds: [],
      models: [],
      totals: { turns: 0, input_tokens: 0, cache_read_tokens: 0, output_tokens: 0, peak_ctx: 0, cache_hit_pct: 0 },
      spikes: [],
    };
  }

  const raw = fs.readFileSync(filePath, "utf8");
  const lines = raw.split(/\r?\n/);
  let prevTools = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let entry;
    try {
      entry = JSON.parse(trimmed);
    } catch {
      continue;
    }

    if (typeof entry.content === "string") {
      extractMatches(entry.content, SUBAGENT_CREATE_RE, subagentIds);
      extractMatches(entry.content, SUBAGENT_MSG_RE, subagentIds);
      extractMatches(entry.content, HANDOFF_CONV_RE, handoffIds);
      extractMatches(entry.content, HANDOFF_URI_RE, handoffIds);
    }

    if (entry.type === "PLANNER_RESPONSE") {
      const inputTokens = Number(entry.input_tokens) || 0;
      const cacheReadTokens = Number(entry.cache_read_tokens) || 0;
      const outputTokens = Number(entry.output_tokens) || 0;
      const ctx = inputTokens + cacheReadTokens;
      const currentTools = formatToolCalls(entry.tool_calls);
      steps.push({
        step_index: Number(entry.step_index) || 0,
        model: entry.model || "unknown",
        modelLabel: mapModelLabel(entry.model),
        input_tokens: inputTokens,
        cache_read_tokens: cacheReadTokens,
        output_tokens: outputTokens,
        context_tokens: ctx,
        tools: currentTools,
        prevTools,
        created_at: entry.created_at || "",
      });
      prevTools = currentTools;
    }
  }

  if (selfLower) {
    subagentIds.delete(selfLower);
    handoffIds.delete(selfLower);
  }
  for (const id of subagentIds) handoffIds.delete(id);

  let inputTotal = 0;
  let cacheTotal = 0;
  let outputTotal = 0;
  let peakCtx = 0;
  const modelSet = new Set();

  for (const s of steps) {
    inputTotal += s.input_tokens;
    cacheTotal += s.cache_read_tokens;
    outputTotal += s.output_tokens;
    if (s.context_tokens > peakCtx) peakCtx = s.context_tokens;
    modelSet.add(s.modelLabel);
  }

  const totalCtx = inputTotal + cacheTotal;
  const cacheHitPct = totalCtx > 0 ? Math.round((cacheTotal / totalCtx) * 1000) / 10 : 0;
  const spikes = [...steps]
    .sort((a, b) => b.input_tokens - a.input_tokens)
    .slice(0, 5)
    .map((s) => ({
      step_index: s.step_index,
      model: s.modelLabel,
      input_tokens: s.input_tokens,
      cache_read_tokens: s.cache_read_tokens,
      tools: s.tools,
      prevTools: s.prevTools,
    }));

  return {
    steps,
    subagentIds: [...subagentIds],
    handoffIds: [...handoffIds],
    models: [...modelSet],
    totals: {
      turns: steps.length,
      input_tokens: inputTotal,
      cache_read_tokens: cacheTotal,
      output_tokens: outputTotal,
      peak_ctx: peakCtx,
      cache_hit_pct: cacheHitPct,
    },
    spikes,
  };
}

function addModelStats(bucket, step) {
  const label = step.modelLabel;
  if (!bucket[label]) {
    bucket[label] = { turns: 0, input_tokens: 0, cache_read_tokens: 0, output_tokens: 0, peak_ctx: 0 };
  }
  const b = bucket[label];
  b.turns += 1;
  b.input_tokens += step.input_tokens;
  b.cache_read_tokens += step.cache_read_tokens;
  b.output_tokens += step.output_tokens;
  if (step.context_tokens > b.peak_ctx) b.peak_ctx = step.context_tokens;
}

export function analyzeConversation(convId, options = {}) {
  const brainDir = options.brainDir || DEFAULT_BRAIN_DIR;
  const includeHandoffs = Boolean(options.includeHandoffs);
  const visited = options.visited || new Set();
  const rootId = String(convId).toLowerCase();

  const rootPath = path.join(brainDir, convId, ".system_generated", "logs", "transcript.jsonl");
  const rootParsed = parseTranscriptFile(rootPath, rootId);
  visited.add(rootId);

  const subagents = [];
  const allHandoffs = new Set(rootParsed.handoffIds);
  const byModel = { root: {}, subagents: {} };
  for (const s of rootParsed.steps) addModelStats(byModel.root, s);

  const queue = [...rootParsed.subagentIds];
  if (includeHandoffs) queue.push(...rootParsed.handoffIds);

  while (queue.length > 0) {
    const childId = queue.shift();
    if (!childId || visited.has(childId)) continue;
    visited.add(childId);

    const childPath = path.join(brainDir, childId, ".system_generated", "logs", "transcript.jsonl");
    const childParsed = parseTranscriptFile(childPath, childId);
    for (const h of childParsed.handoffIds) allHandoffs.add(h);
    for (const s of childParsed.steps) addModelStats(byModel.subagents, s);

    subagents.push({ convId: childId, models: childParsed.models, ...childParsed.totals });
    for (const nested of childParsed.subagentIds) if (!visited.has(nested)) queue.push(nested);
    if (includeHandoffs) for (const h of childParsed.handoffIds) if (!visited.has(h)) queue.push(h);
  }
  for (const id of visited) allHandoffs.delete(id);

  let { turns, input_tokens: inputTokens, cache_read_tokens: cacheReadTokens, output_tokens: outputTokens, peak_ctx: peakCtx } = rootParsed.totals;
  const allModels = new Set(rootParsed.models);
  for (const sub of subagents) {
    turns += sub.turns;
    inputTokens += sub.input_tokens;
    cacheReadTokens += sub.cache_read_tokens;
    outputTokens += sub.output_tokens;
    if (sub.peak_ctx > peakCtx) peakCtx = sub.peak_ctx;
    for (const m of sub.models) allModels.add(m);
  }
  const totalCtx = inputTokens + cacheReadTokens;
  const cacheHitPct = totalCtx > 0 ? Math.round((cacheReadTokens / totalCtx) * 1000) / 10 : 0;

  return {
    convId: rootId,
    models: [...allModels],
    root: rootParsed.totals,
    subagents,
    handoffIds: [...allHandoffs],
    byModel,
    spikes: rootParsed.spikes,
    totals: { turns, input_tokens: inputTokens, cache_read_tokens: cacheReadTokens, output_tokens: outputTokens, peak_ctx: peakCtx, cache_hit_pct: cacheHitPct, subagent_count: subagents.length },
  };
}

export function scanRecentConversations(options = {}) {
  const brainDir = options.brainDir || DEFAULT_BRAIN_DIR;
  const limit = Number(options.limit) > 0 ? Number(options.limit) : 10;
  const includeHandoffs = Boolean(options.includeHandoffs);

  if (!fs.existsSync(brainDir)) return [];

  const dirs = fs.readdirSync(brainDir, { withFileTypes: true }).filter((d) => d.isDirectory());
  const candidates = [];
  const allSubagents = new Set();
  const allHandoffs = new Set();

  for (const dir of dirs) {
    const transcriptPath = path.join(brainDir, dir.name, ".system_generated", "logs", "transcript.jsonl");
    if (!fs.existsSync(transcriptPath)) continue;
    const stat = fs.statSync(transcriptPath);
    const parsed = parseTranscriptFile(transcriptPath, dir.name);
    for (const subId of parsed.subagentIds) allSubagents.add(subId);
    for (const handoffId of parsed.handoffIds) allHandoffs.add(handoffId);
    candidates.push({ convId: dir.name, mtimeMs: stat.mtimeMs, turns: parsed.totals.turns });
  }

  for (const hId of allHandoffs) allSubagents.delete(hId);

  const roots = candidates
    .filter((c) => !allSubagents.has(c.convId.toLowerCase()) && c.turns > 0)
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
    .slice(0, limit);

  return roots.map((r) => analyzeConversation(r.convId, { brainDir, includeHandoffs }));
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString("en-US");
}

function printSummaryTable(rows) {
  if (rows.length === 0) return console.log("No conversations found.");
  console.log("| Conv (short / full) | Turns | Models | Input | Cache Read | Output | Peak Ctx | Hit % | Subs |");
  console.log("| :--- | ---: | :--- | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const r of rows) {
    const models = r.models.join(", ") || "Unknown";
    console.log(`| ${r.convId.slice(0, 8)} (${r.convId}) | ${r.totals.turns} | ${models} | ${fmtNum(r.totals.input_tokens)} | ${fmtNum(r.totals.cache_read_tokens)} | ${fmtNum(r.totals.output_tokens)} | ${fmtNum(r.totals.peak_ctx)} | ${r.totals.cache_hit_pct}% | ${r.totals.subagent_count} |`);
  }
}

function printConvDeepDive(report) {
  const t = report.totals;
  console.log(`Conversation: ${report.convId} | Models: ${report.models.join(", ") || "Unknown"}`);
  console.log(`Totals: turns=${t.turns}, input=${fmtNum(t.input_tokens)}, cache_read=${fmtNum(t.cache_read_tokens)}, output=${fmtNum(t.output_tokens)}, peak_ctx=${fmtNum(t.peak_ctx)}, hit=${t.cache_hit_pct}%, subagents=${t.subagent_count}`);
  console.log("\n### Root vs Subagents by Model");
  for (const scope of ["root", "subagents"]) {
    for (const [m, st] of Object.entries(report.byModel[scope])) {
      console.log(`- [${scope}] ${m}: turns=${st.turns}, input=${fmtNum(st.input_tokens)}, cache_read=${fmtNum(st.cache_read_tokens)}, output=${fmtNum(st.output_tokens)}, peak_ctx=${fmtNum(st.peak_ctx)}`);
    }
  }
  if (report.subagents.length > 0) {
    console.log("\n### Subagents");
    for (const s of report.subagents) console.log(`- ${s.convId} (${s.models.join(", ")}): turns=${s.turns}, input=${fmtNum(s.input_tokens)}, cache_read=${fmtNum(s.cache_read_tokens)}, peak_ctx=${fmtNum(s.peak_ctx)}`);
  }
  if (report.handoffIds.length > 0) console.log(`\n### Handoff Sessions (excluded): ${report.handoffIds.join(", ")}`);
  console.log("\n### Top 5 input_tokens Spikes (Root)");
  for (const sp of report.spikes) {
    console.log(`- step ${sp.step_index} [${sp.model}]: input=${fmtNum(sp.input_tokens)}, cache_read=${fmtNum(sp.cache_read_tokens)} | prev=[${sp.prevTools.join(", ") || "(none)"}] -> next=[${sp.tools.join(", ") || "(none)"}]`);
  }
}

function parseCliArgs(argv) {
  const opts = { limit: 10, brainDir: DEFAULT_BRAIN_DIR, json: false, conv: "", includeHandoffs: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--limit" && argv[i + 1]) opts.limit = Number(argv[++i]) || 10;
    else if (a === "--brain-dir" && argv[i + 1]) opts.brainDir = argv[++i];
    else if (a === "--conv" && argv[i + 1]) opts.conv = argv[++i];
    else if (a === "--json") opts.json = true;
    else if (a === "--include-handoffs") opts.includeHandoffs = true;
  }
  return opts;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.conv) {
    const report = analyzeConversation(opts.conv, opts);
    if (opts.json) console.log(JSON.stringify(report, null, 2));
    else printConvDeepDive(report);
  } else {
    const rows = scanRecentConversations(opts);
    if (opts.json) console.log(JSON.stringify(rows, null, 2));
    else printSummaryTable(rows);
  }
}
