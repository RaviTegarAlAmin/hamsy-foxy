import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateHandoffReadiness } from "../../scripts/handoff-check.mjs";

const BINARY_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".pdf", ".mp3", ".wav", ".ogg"]);
const ALLOW_ALWAYS_TOOLS = new Set(["ask_question", "manage_subagents", "manage_task", "update_focus", "update_steps", "send_message"]);

function countLines(text) {
  if (!text) return 0;
  return text.split(/\r?\n/).length;
}

function unquote(val) {
  let s = String(val || "").trim();
  if (s.startsWith('"') && s.endsWith('"')) {
    try {
      const p = JSON.parse(s);
      if (typeof p === "string") s = p;
    } catch {
      s = s.slice(1, -1);
    }
  }
  return s;
}

function readTelemetry(transcriptPath, fallbackModel = "") {
  let latestModel = String(fallbackModel || "");
  let latestContext = 0;
  const models = [];

  if (transcriptPath && fs.existsSync(transcriptPath)) {
    const raw = fs.readFileSync(transcriptPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const t = line.trim();
      if (!t) continue;
      try {
        const entry = JSON.parse(t);
        if (entry.type === "PLANNER_RESPONSE") {
          const m = String(entry.model || latestModel || "");
          latestModel = m;
          latestContext = (Number(entry.input_tokens) || 0) + (Number(entry.cache_read_tokens) || 0);
          models.push(m);
        }
      } catch {
        // Ignore partial/malformed lines
      }
    }
  }

  let segmentTurns = 0;
  for (let i = models.length - 1; i >= 0; i -= 1) {
    if (models[i] === latestModel) segmentTurns += 1;
    else break;
  }

  return { latestModel, latestContext, segmentTurns };
}

function getTierThresholds(latestModel, artifactDir) {
  const m = String(latestModel || "").toLowerCase();
  let tier = "flash";
  let softCtx = 110_000;
  let softTurns = 40;
  let hardCtx = 175_000;
  let hardTurns = 75;

  if (m.includes("carbon")) {
    tier = "carbon";
    softCtx = 55_000;
    softTurns = 12;
    hardCtx = 85_000;
    hardTurns = 20;
  } else if (m.includes("neon") || m.includes("xhigh") || m === "pro") {
    tier = "neon_or_pro";
    softCtx = 85_000;
    softTurns = 30;
    hardCtx = 140_000;
    hardTurns = 55;
  }

  if (artifactDir) {
    const overridePath = path.join(artifactDir, "scratch", "context_guard_override.json");
    if (fs.existsSync(overridePath)) {
      try {
        const ov = JSON.parse(fs.readFileSync(overridePath, "utf8"));
        const extraCtx = Number(ov.extraContextTokens) || 0;
        const extraTurns = Number(ov.extraTurns) || 0;
        softCtx += extraCtx;
        hardCtx += extraCtx;
        softTurns += extraTurns;
        hardTurns += extraTurns;
      } catch {
        // Ignore malformed override
      }
    }
  }

  return { tier, softCtx, softTurns, hardCtx, hardTurns };
}

function isPathAllowedInHardGate(filePath, artifactDir, allowAgentsDir) {
  if (!filePath) return false;
  const norm = unquote(filePath).replace(/\\/g, "/");
  const base = path.basename(norm);
  if (base === "MEMORY.md" || norm.endsWith("/MEMORY.md")) return true;
  if (/(^|\/)design\//i.test(norm)) return true;
  if (allowAgentsDir && /(^|\/)\.agents\//i.test(norm)) return true;
  if (artifactDir) {
    const normArt = path.resolve(artifactDir).replace(/\\/g, "/").toLowerCase();
    const normFile = path.resolve(unquote(filePath)).replace(/\\/g, "/").toLowerCase();
    if (normFile === normArt || normFile.startsWith(`${normArt}/`)) return true;
  }
  return false;
}

function hasRecentNotesUpdate(rootDir, nowMs) {
  const twentyMinMs = 20 * 60 * 1000;
  const checkFile = (p) => {
    if (!fs.existsSync(p)) return false;
    return nowMs - fs.statSync(p).mtimeMs <= twentyMinMs;
  };
  if (checkFile(path.join(rootDir, "MEMORY.md"))) return true;
  const designDir = path.join(rootDir, "design");
  if (fs.existsSync(designDir)) {
    const stack = [designDir];
    while (stack.length > 0) {
      const cur = stack.pop();
      for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
        const full = path.join(cur, entry.name);
        if (entry.isDirectory()) stack.push(full);
        else if (entry.isFile() && entry.name.endsWith(".md") && checkFile(full)) return true;
      }
    }
  }
  return validateHandoffReadiness(rootDir).ok;
}

function handlePreInvocation(payload, telemetry, thresholds, artifactDir) {
  const softHit = telemetry.latestContext >= thresholds.softCtx || telemetry.segmentTurns >= thresholds.softTurns;
  if (!softHit) return {};

  const tierKey = `${thresholds.tier}:soft`;
  let state = { softWarnedTiers: [] };
  const statePath = artifactDir ? path.join(artifactDir, "scratch", "context_guard_state.json") : "";

  if (statePath && fs.existsSync(statePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(statePath, "utf8"));
      if (Array.isArray(parsed.softWarnedTiers)) state = parsed;
    } catch {
      state = { softWarnedTiers: [] };
    }
  }

  if (state.softWarnedTiers.includes(tierKey)) return {};

  state.softWarnedTiers.push(tierKey);
  if (statePath) {
    fs.mkdirSync(path.dirname(statePath), { recursive: true });
    fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
  }

  const ctxK = Math.round(telemetry.latestContext / 1000);
  const modelLabel = telemetry.latestModel || thresholds.tier;
  return {
    injectSteps: [
      {
        systemMessage: {
          systemMessage: `[Context Guard Soft Limit] Context reached ${ctxK}k tokens (${telemetry.segmentTurns} turns on ${modelLabel}). Finish your current atomic step, update lossless rolling notes in MEMORY.md + design/notes/*.md, run npm.cmd run handoff:check, and hand off via CreateConversation before hitting the Hard Gate.`,
        },
      },
    ],
  };
}

function handlePreToolUse(payload, telemetry, thresholds, artifactDir, options) {
  const deny = (reason) => ({ decision: "deny", reason });
  const toolName = String(payload.toolCall?.name || "").toLowerCase();
  const args = payload.toolCall?.args || {};

  // Guard 3a: Windowed File & Transcript Read
  if (toolName === "read_file" || toolName === "view_file") {
    const filePath = unquote(args.Path || args.AbsolutePath || args.path || "");
    const ext = path.extname(filePath).toLowerCase();
    if (filePath && !BINARY_EXTS.has(ext)) {
      const start = Number(args.StartLine);
      const end = Number(args.EndLine);
      const hasWindow = Number.isInteger(start) && Number.isInteger(end) && start >= 1 && end >= start;
      const windowSpan = hasWindow ? end - start + 1 : Infinity;
      const norm = filePath.replace(/\\/g, "/").toLowerCase();

      if (norm.endsWith("/transcript_full.jsonl") || norm === "transcript_full.jsonl") {
        if (windowSpan > 80) {
          return deny("Blocked un-windowed read of transcript_full.jsonl. Pass StartLine & EndLine (<= 80 lines) or run npm.cmd run cost:trace.");
        }
      }
      if ((norm.endsWith("/transcript.jsonl") || norm === "transcript.jsonl") && fs.existsSync(filePath)) {
        const lines = countLines(fs.readFileSync(filePath, "utf8"));
        if (lines > 200 && windowSpan > 200) {
          return deny(`Blocked large read of transcript.jsonl (${lines} lines). Run npm.cmd run cost:trace -- --conv <id> or pass StartLine & EndLine (<= 200 lines).`);
        }
      }
      if (fs.existsSync(filePath)) {
        const totalLines = countLines(fs.readFileSync(filePath, "utf8"));
        if (totalLines > 375 && windowSpan > 375) {
          return deny(`Context Guard: ${path.basename(filePath)} has ${totalLines} lines (> 375-line un-windowed limit). Re-call read_file with StartLine & EndLine (<= 375 lines) or grep_search first to prevent uncached input_tokens bloat.`);
        }
      }
    }
  }

  // Guard 3b: Shell Transcript Dump Bypass
  if (toolName === "run_command") {
    const cmd = String(args.CommandLine || "");
    if (/transcript(_full)?\.jsonl/i.test(cmd) && /\b(Get-Content|gc|cat|type)\b/i.test(cmd) && !/(-Tail|-TotalCount|-First|head|tail)\s+\d+/i.test(cmd)) {
      return deny("Context Guard: Do not dump raw transcript*.jsonl via shell. Use npm.cmd run cost:trace or Get-Content -Tail 20.");
    }
  }

  // Guard 3c: Zero-Carbon-Subagent Inheritance
  if (toolName === "invoke_subagent" && thresholds.tier === "carbon") {
    const modelArg = String(args.Model || "inherit").toLowerCase();
    if (!args.Model || modelArg === "inherit") {
      return deny("Context Guard: Carbon sessions must NEVER spawn Model='inherit' subagents. Pass Model='flash_lite' or Model='flash', and delegate multi-step execution to a separate CreateConversation Orchestrator.");
    }
  }

  // Guard 3d: Hard Context Gate with Lossless Handoff Whitelist
  const hardHit = telemetry.latestContext >= thresholds.hardCtx || telemetry.segmentTurns >= thresholds.hardTurns;
  if (!hardHit) return { decision: "allow" };

  if (ALLOW_ALWAYS_TOOLS.has(toolName)) return { decision: "allow" };
  if (toolName === "write_file" || toolName === "edit_file") {
    const targetPath = args.Path || args.AbsolutePath || args.path || "";
    if (isPathAllowedInHardGate(targetPath, artifactDir, false)) return { decision: "allow" };
  }
  if (toolName === "read_file" || toolName === "view_file") {
    const targetPath = args.Path || args.AbsolutePath || args.path || "";
    if (isPathAllowedInHardGate(targetPath, artifactDir, true)) return { decision: "allow" };
  }
  if (toolName === "run_command") {
    const cmd = String(args.CommandLine || "");
    if (/ConversationService\/CreateConversation/i.test(cmd)) {
      const rootDir =
        options.rootDir ||
        payload.cwd ||
        payload.workspacePaths?.[0] ||
        payload.workspaceRoot ||
        path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
      const nowMs = options.nowMs ?? Date.now();
      if (!hasRecentNotesUpdate(rootDir, nowMs)) {
        return deny("Context Guard Hard Gate: Update MEMORY.md + design/notes/*.md and run npm.cmd run handoff:check before calling CreateConversation so zero context is lost.");
      }
      return { decision: "allow" };
    }
    if (/\bgit\s+(status|diff|log|add|commit|push)\b/i.test(cmd) || /cost:trace|handoff:check/i.test(cmd) || /npm(\.cmd)?\s+run\s+verify/i.test(cmd)) {
      return { decision: "allow" };
    }
  }

  return deny(`Context Guard Hard Gate (${telemetry.latestContext} tokens / ${telemetry.segmentTurns} turns). Do not start new implementation slices in this bloated session. 1) Persist lossless state in design/notes/*.md + MEMORY.md, 2) Run npm.cmd run handoff:check, 3) Spawn a fresh Orchestrator via ConversationService/CreateConversation.`);
}

export function evaluateHookPayload(payload = {}, options = {}) {
  const hookEventName = payload.hookEventName || "";
  const env = options.env || process.env;
  if (env.HAMSY_GUARD_BYPASS === "1") {
    return hookEventName === "PreToolUse" ? { decision: "allow" } : {};
  }

  const artifactDir = payload.artifactDirectoryPath || options.artifactDirectoryPath || "";
  const telemetry = readTelemetry(payload.transcriptPath, payload.modelName);
  const thresholds = getTierThresholds(telemetry.latestModel, artifactDir);

  if (hookEventName === "PreInvocation") {
    return handlePreInvocation(payload, telemetry, thresholds, artifactDir);
  }
  if (hookEventName === "PreToolUse") {
    return handlePreToolUse(payload, telemetry, thresholds, artifactDir, options);
  }
  return {};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let raw = "";
  let parsed = {};
  try {
    raw = fs.readFileSync(0, "utf8");
    if (raw.trim()) parsed = JSON.parse(raw);
    const result = evaluateHookPayload(parsed);
    process.stdout.write(JSON.stringify(result));
  } catch {
    const fallback = parsed?.hookEventName === "PreToolUse" ? { decision: "allow" } : {};
    process.stdout.write(JSON.stringify(fallback));
  }
  process.exit(0);
}
