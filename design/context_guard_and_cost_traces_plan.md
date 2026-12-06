# Milestone I0 — Context Guard Hook, Token Cost Trace CLI & Lossless Compaction Spec

> **Approved Execution Spec** (Reviewer session: `conversation://7c31723b-71af-4c55-897f-3dcc92a957b6`).
> **Constraint**: Every new/modified script and note file MUST stay **`<= 350` lines** and use **zero external npm runtime dependencies** (Node 24 built-ins only) so Milestone H1 (`npm workspaces` monorepo conversion + deletion of `agent/`) never breaks it.

---

## 1. Deliverable A — Token & Cache Cost Trace CLI (`scripts/cost-trace.mjs`)

Add `"cost:trace": "node scripts/cost-trace.mjs"` and `"handoff:check": "node scripts/handoff-check.mjs"` to root `package.json` (and preserve both scripts at the workspace root during Milestone H1).

### Exact `transcript.jsonl` Schema & Subagent Rules
- Default brain path: `path.join(os.homedir(), ".gemini", "antigravity", "brain")` (overridable via `--brain-dir <dir>` for unit tests).
- Per conversation `<id>`, read `<brainDir>/<id>/.system_generated/logs/transcript.jsonl`.
- Each `"type": "PLANNER_RESPONSE"` line provides:
  - `step_index` (number), `model` (string), `input_tokens` (number, uncached new/cache-write tokens), `cache_read_tokens` (number, cached prefix read tokens), `output_tokens` (number, output + thinking tokens).
  - Step context size = `input_tokens + cache_read_tokens`.
- **CRITICAL Distinction — Inline Subagents vs Separate Peer Sessions**:
  - **Inline `invoke_subagent` children** (INCLUDE in subagent rollup): extract UUIDs ONLY from `content` matching `Created the following subagent:\s*\{\s*"conversationId":\s*"([0-9a-f-]{36})"` OR `<SYSTEM_MESSAGE>[\s\S]*?\bsender=([0-9a-f-]{36})\b`. Traverse recursively with a `visited` set.
  - **Separate `CreateConversation` handoff sessions** (DO NOT merge into subagent token totals unless `--include-handoffs` is passed; list separately under `handoffIds`): match `"conversation"\s*:\s*\{\s*"id"\s*:\s*"([0-9a-f-]{36})"` or `conversation://([0-9a-f-]{36})`.
- **CLI Modes & Exports**:
  - Export pure functions (`parseTranscriptFile`, `analyzeConversation`, `scanRecentConversations`) so Vitest imports and tests them directly!
  - `node scripts/cost-trace.mjs [--limit 10] [--brain-dir <dir>] [--json]`: prints a clean Markdown/ASCII summary table of recent root conversations (excluding child subagent dirs from top-level rows), showing `convId` (short + full), `turns`, `models` (mapped to human labels: `Carbon`, `Neon`, `Pro/H2-xhigh`, `Flash/H2-high`, `H2-lite`), `input_tokens`, `cache_read_tokens`, `output_tokens`, `peak_ctx`, `cache_hit_%`, and `subagents`.
  - `node scripts/cost-trace.mjs --conv <id> [--brain-dir <dir>] [--json]`: prints root vs subagent per-model breakdown, per-subagent table, and **Top 5 `input_tokens` Spikes** (`step_index`, `input_tokens`, and the preceding/current `tool_calls` names + target paths).

---

## 2. Deliverable B — Antigravity Lifecycle Context Guard (`.agents/hooks.json` & `.agents/hooks/context-guard.mjs`)

### `.agents/hooks.json` Configuration
Place ONLY in `.agents/hooks.json` (do NOT duplicate in `.agent/`):
```json
{
  "context-guard": {
    "enabled": true,
    "PreInvocation": [
      {
        "type": "command",
        "command": "node ./hooks/context-guard.mjs",
        "timeout": 5
      }
    ],
    "PreToolUse": [
      {
        "matcher": "*",
        "hooks": [
          {
            "type": "command",
            "command": "node ./hooks/context-guard.mjs",
            "timeout": 5
          }
        ]
      }
    ]
  }
}
```

### `.agents/hooks/context-guard.mjs` Behavior (Reads JSON from `stdin`, writes JSON to `stdout`, exits `0`)
Export `evaluateHookPayload(payload, options)` so Vitest can test every branch deterministically without spawning processes, and run CLI stdin->stdout when invoked directly (`import.meta.url`). Always wrap top-level CLI execution in `try/catch` that fails open (`{}` for `PreInvocation`, `{"decision":"allow"}` for `PreToolUse`) on unexpected I/O errors.

1. **Live Telemetry & Model Detection**:
   - Read `payload.transcriptPath` (if file exists). Scan `PLANNER_RESPONSE` lines:
     - Determine active `latestModel` (last `PLANNER_RESPONSE.model` or fallback `payload.modelName || ""`).
     - Count `segmentTurns` = consecutive trailing `PLANNER_RESPONSE` turns on `latestModel` (or total `turns` if single-model), and `latestContext = last.input_tokens + last.cache_read_tokens`.
   - Tier classification from `latestModel` (lowercased):
     - `carbon` (`includes("carbon")`): Soft = `55_000` ctx OR `12` turns | Hard = `85_000` ctx OR `20` turns.
     - `neon_or_pro` (`includes("neon") || includes("xhigh") || latestModel === "pro"`): Soft = `85_000` ctx OR `30` turns | Hard = `140_000` ctx OR `55` turns.
     - `flash` (default / `includes("high")` / `includes("lite")`): Soft = `110_000` ctx OR `40` turns | Hard = `175_000` ctx OR `75` turns.
   - **Escape Hatch**:
     - If `process.env.HAMSY_GUARD_BYPASS === "1"`, return `{}` (`PreInvocation`) or `{"decision":"allow"}` (`PreToolUse`).
     - If `<artifactDirectoryPath>/scratch/context_guard_override.json` exists with `{"extraContextTokens": N, "extraTurns": M}`, add `N` and `M` to Soft/Hard thresholds.

2. **`hookEventName === "PreInvocation"` (Zero Prefix Churn)**:
   - State file: `<artifactDirectoryPath>/scratch/context_guard_state.json` (`{ softWarnedTiers: string[] }`).
   - If below Soft threshold OR already warned for current tier (`tierKey = "${tier}:${Math.floor(latestContext / 55000)}"` or `"${tier}:soft"`): output `{}` (**zero injected tokens -> 100% prefix cache hit**).
   - On **first crossing** of Soft threshold: record `softWarned = true` in `context_guard_state.json` and output:
     ```json
     {
       "injectSteps": [
         {
           "systemMessage": {
             "systemMessage": "[Context Guard Soft Limit] Context reached <X>k tokens (<T> turns on <model>). Finish your current atomic step, update lossless rolling notes in MEMORY.md + design/notes/*.md, run npm.cmd run handoff:check, and hand off via CreateConversation before hitting the Hard Gate."
           }
         }
       ]
     }
     ```

3. **`hookEventName === "PreToolUse"` Guards**:
   Normalize `toolName = (payload.toolCall?.name || "").toLowerCase()` and `args = payload.toolCall?.args || {}` (note: handle stringified numbers if present).
   - **Guard 3a — Windowed File & Transcript Read (`toolName === "read_file" || toolName === "view_file"`)**:
     - Target path `filePath = args.Path || args.AbsolutePath || ""`. Skip non-text extensions (`.png`, `.jpg`, `.webp`, `.pdf`, `.mp3`, `.wav`, `.ogg`).
     - Compute `hasWindow = Number.isInteger(Number(args.StartLine)) && Number.isInteger(Number(args.EndLine)) && Number(args.StartLine) >= 1 && Number(args.EndLine) >= Number(args.StartLine)`.
     - `windowSpan = hasWindow ? Number(args.EndLine) - Number(args.StartLine) + 1 : Infinity`.
     - If `filePath` ends with `transcript_full.jsonl` and `windowSpan > 80`: **DENY** (`"Blocked un-windowed read of transcript_full.jsonl. Pass StartLine & EndLine (<= 80 lines) or run npm.cmd run cost:trace."`).
     - If `filePath` ends with `transcript.jsonl` and `fs.existsSync(filePath)` with line count `> 200` and `windowSpan > 200`: **DENY** (`"Blocked large read of transcript.jsonl (<N> lines). Run npm.cmd run cost:trace -- --conv <id> or pass StartLine & EndLine (<= 200 lines)."`).
     - For any existing text file: count lines (`\n`). If `totalLines > 375` and `windowSpan > 375`: **DENY** (`"Context Guard: <basename> has <totalLines> lines (> 375-line un-windowed limit). Re-call read_file with StartLine & EndLine (<= 375 lines) or grep_search first to prevent uncached input_tokens bloat."`).
   - **Guard 3b — Shell Transcript Dump Bypass (`toolName === "run_command"`)**:
     - Let `cmd = String(args.CommandLine || "")`.
     - If `/transcript(_full)?\.jsonl/i.test(cmd)` AND `/\b(Get-Content|gc|cat|type)\b/i.test(cmd)` AND NOT `/(-Tail|-TotalCount|-First|head|tail)\s+\d+/i.test(cmd)`: **DENY** (`"Context Guard: Do not dump raw transcript*.jsonl via shell. Use npm.cmd run cost:trace or Get-Content -Tail 20."`).
   - **Guard 3c — Zero-Carbon-Subagent Inheritance (`toolName === "invoke_subagent"`)**:
     - If `tier === "carbon"` and (`!args.Model` || `String(args.Model).toLowerCase() === "inherit"`): **DENY** (`"Context Guard: Carbon sessions must NEVER spawn Model='inherit' subagents. Pass Model='flash_lite' or Model='flash', and delegate multi-step execution to a separate CreateConversation Orchestrator."`).
   - **Guard 3d — Hard Context Gate with Lossless Handoff Whitelist (`latestContext >= hardCtx || segmentTurns >= hardTurns`)**:
     - Always **ALLOW**:
       - `ask_question`, `manage_subagents`, `manage_task`, `update_focus`, `update_steps`, `send_message`
       - `write_file` / `edit_file` targeting `MEMORY.md`, `design/**`, or inside `artifactDirectoryPath`
       - `read_file` / `view_file` (subject to Guard 3a) on `MEMORY.md`, `design/**`, `.agents/**`, or inside `artifactDirectoryPath`
       - `run_command` matching `git\s+(status|diff|log|add|commit)`, `cost:trace`, `handoff:check`, `npm(\.cmd)?\s+run\s+verify`, or `ConversationService\/CreateConversation` (**Note**: if calling `CreateConversation`, verify `MEMORY.md` or a file in `design/` was modified within the last `20` minutes OR `handoff-check` passes, else **DENY** asking the agent to update `MEMORY.md` + `design/notes/*.md` first so zero context is lost!).
     - **DENY** all other implementation actions (`invoke_subagent`, `run_workflow`, `write_file`/`edit_file` on `game/**` or `packages/**`) with a clear step-by-step message: `"Context Guard Hard Gate (<latestContext> tokens / <segmentTurns> turns). Do not start new implementation slices in this bloated session. 1) Persist lossless state in design/notes/*.md + MEMORY.md, 2) Run npm.cmd run handoff:check, 3) Spawn a fresh Orchestrator via ConversationService/CreateConversation."`

---

## 3. Deliverable C — Lossless 2-Tier Rolling Notes (`design/notes/*` + `scripts/handoff-check.mjs`)

1. **Create Structured Domain Notes (`<= 250` lines each, preserving 100% of historical specs & root-cause lessons)**:
   - `design/notes/physics_and_solver.md`: Canonical hero sizes (`FOXY: 30x52`, `HAMSY: 22x22`, `HAMSY_ROLL_H: 16` in `22–34px` / `26px` nominal tunnels), jump apexes (`84.17px` Foxy, `59.15px` / `48.5px` safe Hamsy), Foxy `airControl: 4.5`, runway `vx` cap, `releaseJumpFrame`, `plugin.getStaticSolids()`, Stage `1-5`/`1-6` switchback channel (`>=72px`) & headroom (`>=110px`) rules, and `playtestLevelClosedLoop` zero-teleport rules.
   - `design/notes/boss_and_combat.md`: 4-Beat Co-op Boss Formula, `arena_hearts` (`3 ♥` + `1.5s` i-frames + `8s` floor-settled Winded Bubble), spring-damped steering, `0.28–0.40s` `stagger_fall` parabolic arc, `getArenaFloorY` including `tunnel_roof`, `0.25s` reticle lock, 4-pose sprites, `0.35` camera weight, `80ms` hitstop, protected `"boss"` banter, and `boss_verifier.ts` V2 invariants (`<=28px` frame delta, `0` solid overlap, `<=15` offscreen frames).
   - `design/notes/architecture_and_multiplayer.md`: Monorepo `packages/*` layout (`@hamsy/protocol`, `@hamsy/engine`, `@hamsy/content`, `@hamsy/verifier`, `@hamsy/client-web`, `@hamsy/server-edge`, `<=350` LOC/file), Cloudflare Free-Tier Durable Object Hibernatable WebSockets + `partyserver` (`15Hz` `SnapshotDelta` including `state.pluginState`), iOS Landscape Safe-Area + Split Room Chat UI (`#room-chat-root` top feed + `#room-chat-dock` bottom input with `0px` control overlap), and Model ID routing table (`gemini-4-carbon-medium`, `gemini-4-neon-medium`, `pro`, `flash`, `flash_lite`).
2. **`scripts/handoff-check.mjs` (`npm.cmd run handoff:check`)**:
   - Export `validateHandoffReadiness(rootDir)` and run as CLI (exits `0` if valid, `1` with actionable errors if invalid):
     - Asserts `MEMORY.md` exists, has `<= 85` lines (`<= 7,500` chars / `~1,500` tokens), and links every `.md` file in `design/notes/`.
     - Asserts `design/notes/` contains at least `physics_and_solver.md`, `boss_and_combat.md`, and `architecture_and_multiplayer.md`, and every file in `design/notes/*.md` is non-empty and `<= 350` lines.
3. **Update `.agents/skills/milestone-handoff/SKILL.md` and `.agents/skills/planner/SKILL.md`**:
   - Add the mandatory 2-Tier Rolling-Notes step (`design/notes/*.md` + `MEMORY.md`) and `npm.cmd run handoff:check` + `npm.cmd run cost:trace` before `CreateConversation`.
4. **Unit Tests (`tests/context_guard_and_trace.test.ts` — keep in root `tests/` so root `vitest run` executes it)**:
   - Test `cost-trace.mjs` (inline subagent rollup vs `CreateConversation` handoff non-double-counting, per-model aggregation, top `input_tokens` spike attribution).
   - Test `context-guard.mjs` (`PreInvocation` silent normal turn + one-shot soft warning, `PreToolUse` `>375`-line `read_file` deny + windowed allow + `<=375`-line allow, `transcript_full.jsonl` deny, shell `Get-Content transcript.jsonl` deny, Carbon `Model: "inherit"` deny, Hard Gate implementation deny + handoff/notes/verify/CreateConversation allow).
   - Test `handoff-check.mjs` (`validateHandoffReadiness` pass & line-cap failure cases).

---

## 4. Mandatory Pipeline Closeout & Neon H1→H2→H3 Handoff

Once `I0` implementation passes:
1. Run `npm.cmd run verify`, `npm.cmd run handoff:check`, and `npm.cmd run cost:trace -- --limit 5` — confirm **100% green** (`0` tsc errors across root/game/worker, all root + game tests green, clean Vite build).
2. Update `MEMORY.md` (`<= 80` lines) linking `design/notes/*.md`, recording `I0` verified test counts, and setting `Active Next Milestones` strictly to:
   - **First**: **Milestones H1 → H2 → H3** (`design/monorepo_and_realtime_plan.md` — Note: keep `.agents/hooks.json`, `.agents/hooks/context-guard.mjs`, `scripts/cost-trace.mjs`, `scripts/handoff-check.mjs`, and `tests/context_guard_and_trace.test.ts` wired into root `npm.cmd run verify` when deleting legacy `agent/` in H1!).
   - **Second**: **Milestones G1 → G2** (`design/playtester_v2_boss_v2_and_act2_plan.md` — Act 2 *Grand Gearworks* `2-1`–`2-7` inside `@hamsy/content`).
3. Create a clean git commit locking in **F1 + F2 + I0 (`Context Guard Hook + Cost Trace CLI + Lossless Rolling Notes`)**:
   `git add -A; git commit -m "feat(ops): add Context Guard hook, cost:trace CLI, lossless rolling notes, and Playtester/Boss V2 (F1+F2)"`
4. Spawn the **Neon (`"model": "gemini-4-neon-medium"`)** Orchestrator via `ConversationService/CreateConversation` to execute **Milestones H1 → H2 → H3 (`design/monorepo_and_realtime_plan.md`)** (using `"flash_lite"` for moves/imports and `"flash"` for `<=350`-LOC module splits & Split Room Chat UI, preserving `scripts/cost-trace.mjs`, `scripts/handoff-check.mjs`, `.agents/hooks*`, and `tests/context_guard_and_trace.test.ts`), and then auto-handoff to `"flash"` for Act 2 (`G1 & G2`). Report back with the Neon conversation link!
