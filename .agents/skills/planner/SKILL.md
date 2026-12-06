---
name: planner
description: >-
  Strict Planner & Reviewer protocol for high-cost frontier models (especially
  Carbon). Enforces that Carbon ONLY plans and reviews, never acts as an active
  multi-step orchestrator, and delegates execution to a separate Orchestrator
  conversation session via ConversationService/CreateConversation with model
  and effort matched to task complexity. Activate whenever planning a milestone,
  reviewing a completed milestone, or running on Carbon.
---

# Planner & Reviewer Protocol (Zero Carbon Orchestration)

High-reasoning frontier models — especially **Carbon** — consume heavy context tokens on every wakeup turn. **Carbon MUST ONLY act as Planner and Reviewer, NEVER as an active Orchestrator.**

## Non-Negotiable Role Boundaries

1. **Carbon = Planner & Reviewer ONLY**:
   - **As Planner**: Diagnose root causes concisely (avoid multi-wave subagent orchestration loops), write the durable technical specification to `design/<milestone>.md`, update `MEMORY.md` (`<1,500` tokens), and present the plan for approval.
   - **As Reviewer**: Inspect git diffs, architecture invariants, and deterministic `npm.cmd run verify` outputs after an Orchestrator finishes, then approve or write a crisp punch-list.
   - **NEVER Orchestrate in Carbon**: Once planning is approved, **do NOT** stay in the Carbon session spawning implementation subagents or running multi-step PEV loops. Always hand off execution to a **separate Orchestrator conversation session**.

2. **UI Model Tier (Carbon / Neon / Hydrogen) → Tool/API Alias & Complexity Matrix**:
   Antigravity's UI displays element names (**Carbon**, **Neon**, **Hydrogen**). In `ConversationService/CreateConversation`, pass exact model IDs (`"gemini-4-carbon-medium"` ONLY for Carbon Planner self-handoff, `"gemini-4-neon-medium"` for Neon Orchestrator) or tier aliases (`"pro"` = `gemini-4-hydrogen-tiered-xhigh`, `"flash"` = `gemini-4-hydrogen-tiered-high`, `"flash_lite"` = Hydrogen lite). Inside `invoke_subagent` and `run_workflow`, pass `"pro"`, `"flash"`, or `"flash_lite"`. **NEVER use Carbon as an Orchestrator or pass `"inherit"` from Carbon**:

   | Task Complexity | Examples | Orchestrator `CreateConversation` `model` | Orchestrator Effort Directive | Leaf Subagents (`invoke_subagent`) |
   | :--- | :--- | :--- | :--- | :--- |
   | **Planner / Reviewer Handoff** | Context-bloat reset for Carbon Planner/Reviewer ONLY | **`"gemini-4-carbon-medium"`** | **Planner/Reviewer ONLY** — read `MEMORY.md` + handoff doc, plan/review in 1–2 turns, delegate execution | Read-only `"flash_lite"` if needed |
   | **Mechanical / Boilerplate** | File moves, import rewrites, barrel exports, config scaffolding | `"flash"` | **Low Effort** — batch mechanical work via `"flash_lite"` + single `npm.cmd run verify` gate | **`"flash_lite"` (Hydrogen)** |
   | **Simple / Routine** | 1–2 file bugfix, single stage geometry tweak, hook/CLI script | `"flash"` | **Low Effort** — direct execution, minimal ceremony, single `npm.cmd run verify` gate | `"flash_lite"` (Hydrogen) or none |
   | **Moderate** | 2–4 stage batch, new `MechanicPlugin`, `partyserver` + Split Chat UI | `"flash"` | **Medium Effort** — parallel `"flash"` subagents (`Workspace: "share"`) per slice + Tier 0 gate | **`"flash"`** + **`"flash_lite"`** |
   | **Complex / Cross-Cutting** | Monorepo split (`H1`), engine/solver overhaul, Boss Engine V2 | **`"gemini-4-neon-medium"`** (or `"pro"`) | **Structured Effort** — thin coordinator delegating every code slice to fresh `"flash"` / `"flash_lite"` subagents (`Workspace: "share"`) | **`"flash"`** (logic) + **`"flash_lite"`** (moves/configs) |

## Delegation Procedure (Spawn Separate Orchestrator Session)

Once the user approves the plan (or asks to delegate):

1. **Persist Durable Context & Lossless Rolling Notes First**:
   - Write full task specs, file paths, coordinate/physics constraints, and acceptance tests to `design/<plan_name>.md`.
   - Update `design/notes/*.md` and `MEMORY.md` (`<1,500` tokens) with the exact active milestone and pointer to `design/<plan_name>.md`.
   - Run `npm.cmd run handoff:check` and `npm.cmd run cost:trace` to validate lossless readiness.

2. **Spawn the Separate Orchestrator Conversation (`ConversationService/CreateConversation`)**:
   - Choose `model` (`"flash"` or `"pro"`, **never Carbon**) and embed the **Effort Directive** + **Planner Session Return Link** (`conversation://$ANTIGRAVITY_CONVERSATION_ID`) in the initial prompt.

### PowerShell Command (Windows)
```powershell
$orchModel  = "flash" # Use "flash" (Low/Medium complexity) or "pro" (High complexity) — NEVER Carbon
$effortTier = "Medium Effort: act as a lean Orchestrator, delegate each implementation slice to fresh Model='flash' subagents, and run npm.cmd run verify after each slice."
$planPath   = "design/<plan_name>.md"
$goalTitle  = "Orchestrator: <Milestone Title>"

$promptText = @"
Read MEMORY.md and $planPath first.
Role: Dedicated Milestone Orchestrator ($effortTier). Do NOT switch to Carbon.
Execute ONLY the approved scope in $planPath.
Mandatory Gate before finishing:
1. Run npm.cmd run verify (0 tsc errors across root/game/worker, 100% vitest pass, clean vite build).
2. Update MEMORY.md (<1,500 tokens) with verified test counts and status.
3. Stop and summarize results concisely for Reviewer session conversation://$($env:ANTIGRAVITY_CONVERSATION_ID).
"@

$body = @{
  title  = $goalTitle
  model  = $orchModel
  tags   = @("orchestrator", "delegated", "hamsy-foxy")
  prompt = @(@{ text = $promptText })
}
if ($env:ANTIGRAVITY_PROJECT_ID) { $body.projectId = $env:ANTIGRAVITY_PROJECT_ID }

$headers = @{
  "Content-Type"             = "application/json"
  "Connect-Protocol-Version" = "1"
  "x-antigravity-csrf-token" = $env:ANTIGRAVITY_CSRF_TOKEN
}

Invoke-RestMethod -Method Post `
  -Uri "http://$($env:ANTIGRAVITY_LS_ADDRESS)/product.v1.ConversationService/CreateConversation" `
  -Headers $headers `
  -Body ($body | ConvertTo-Json -Depth 6) | ConvertTo-Json -Depth 6
```

3. **Report & Stop Immediately**:
   - Output the clickable link `[<Milestone Title>](conversation://<new-id>)`, state the chosen `model` + effort level and why it fits the complexity, and **end your turn immediately**. Do not poll the spawned conversation unless the user asks you to review it later.
