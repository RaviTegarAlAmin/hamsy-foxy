---
name: milestone-handoff
description: >-
  Close out a medium milestone cleanly and hand off to a fresh, low-context
  conversation (Flash by default) using MEMORY.md and Antigravity's local
  ConversationService API. Trigger whenever the user says "handoff",
  "fresh session", or finishes a medium goal to prevent context bloat.
---

# Milestone Handoff Procedure

Use this runbook whenever a medium milestone finishes or conversation context grows past ~80k–120k tokens.

## Steps

1. **Update Lossless 2-Tier Rolling Notes (`design/notes/*.md` + `MEMORY.md`)**:
   - Ensure all technical decisions, physics invariants, boss rules, and multiplayer specs are fully captured in `design/notes/*.md` (`<= 350` lines each).
   - Update `MEMORY.md` (`<= 85` lines) as the active compact index.
   - Run `npm.cmd run handoff:check` and `npm.cmd run cost:trace` to verify 100% readiness and token health.

2. **Run Tier 0 Verification (if code changed)**:
   - Run deterministic checks (`npm.cmd --prefix game run typecheck`, `npm.cmd --prefix game test`, `npm.cmd test` on Windows; `npm` on Linux/macOS).
   - Record exact pass/fail counts—never claim passing if any test is red.

3. **Update `MEMORY.md` (Hard Cap: ~1,500 tokens)**:
   - Keep `MEMORY.md` concise and rolling (do NOT append raw logs or diffs).
   - Include ONLY:
     - **Architecture Decisions** (stable invariants)
     - **Verified State** (what works + exact test counts)
     - **Open / Next Milestone** (the single crisp next goal + any 1–2 exact failing tests or file paths)
     - **Key Interfaces / File Map**

4. **Spawn a Fresh Separate Orchestrator Conversation via `ConversationService/CreateConversation`**:
   - **NEVER use Carbon as an Orchestrator** (Carbon is strictly Planner & Reviewer; see `.agents/skills/planner/SKILL.md`).
   - Match the new session's `"model"` and prompt-stated effort level to task complexity:
     - **Simple / Routine**: `"model": "flash"` (Low effort, direct execution + `npm.cmd run verify`).
     - **Moderate**: `"model": "flash"` (Medium effort, delegates slices to fresh `"flash"` subagents).
     - **Complex / Cross-Cutting**: `"model": "pro"` (Structured effort, thin orchestrator delegating coding slices to fresh `"flash"` subagents / `workflows/pev_milestone.py`).
   - Include `"projectId"` from `$env:ANTIGRAVITY_PROJECT_ID` (PowerShell) or `$ANTIGRAVITY_PROJECT_ID` (bash) when set.
   - Pass a concise initial prompt instructing the new session to read `MEMORY.md` + the `design/*.md` spec, follow its effort tier, and execute ONLY the target milestone.

### PowerShell Command (Windows)
```powershell
$body = @{
  title  = "<Next Milestone Title>"
  model  = "flash"
  tags   = @("handoff", "hamsy-foxy")
  prompt = @(@{ text = "Read MEMORY.md first. Continue with the next milestone: <single crisp goal>." })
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

### Bash Command (Linux / macOS)
```bash
curl -sS -X POST \
  "http://$ANTIGRAVITY_LS_ADDRESS/product.v1.ConversationService/CreateConversation" \
  -H "Content-Type: application/json" \
  -H "Connect-Protocol-Version: 1" \
  -H "x-antigravity-csrf-token: $ANTIGRAVITY_CSRF_TOKEN" \
  -d '{
    "projectId": "'"$ANTIGRAVITY_PROJECT_ID"'",
    "title": "<Next Milestone Title>",
    "model": "flash",
    "tags": ["handoff", "hamsy-foxy"],
    "prompt": [{"text": "Read MEMORY.md first. Continue with the next milestone: <single crisp goal>."}]
  }'
```

4. **Report the Handoff Link**:
   - Extract `conversation.id` from the JSON response and give the user a clickable link `[<Title>](conversation://<id>)` plus a 3-bullet summary of what is saved in `MEMORY.md`.
