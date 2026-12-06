# Carbon Planner Session Handoff — Context Guard Hook, Token/Cache Cost Traces & Pipeline Gate

> **Lossless Handoff Brief** from prior Carbon Planner session (`conversation://c4fff9cd-5c81-495c-9964-12c07239a343`, archived/retired due to context size). Read this file + `MEMORY.md` first so 100% of prior context is retained without re-reading old transcripts.

---

## 1. Retained Project & Pipeline State (Zero Information Lost)

1. **Completed & Verified (`63/63` tests green across 10 suites)**:
   - **Milestone F1 (`88834747-fcda-44e9-bba3-b23d447cffe0`, now `RUN_STATE_IDLE`)**: Engine-solver physics parity (`plugin.getStaticSolids()`, Foxy `airControl: 4.5`, hero width standability, runway takeoff `vx`, short-hop parity), universal closed-loop `playtestLevelClosedLoop(level)` (zero coordinate teleports across `1-1`..`1-6`), and Stage `1-5` Zone 3 switchback + `1-6` geometry fixes.
   - **Milestone F2 (`88834747...`)**: Natural Boss Engine V2 & Stage `1-7` overhaul (spring-damped steering, hover bob, velocity tilt, `0.28–0.40s` `stagger_fall` arc eliminating 1-frame teleports & Phase 2 `tunnel_roof` burial, 4-pose sprites + hit-flash + collapsed defeat sprite, `0.35` boss-weighted camera + non-overlapping HUD, visible physical contraption links, floor-settled Winded Bubbles, `80ms` hitstop, protected `"boss"` banter, WebAudio boss SFX, and non-teleporting `boss_verifier.ts` V2).
2. **Active Pipeline Gate (Poked `conversation://13c73b9b-c8e0-42f0-85d9-e77baae651c7`)**:
   - `88834747...` had auto-spawned `13c73b9b-c8e0-42f0-85d9-e77baae651c7` for Act 2 (`G1 & G2`). We caught `13c73b9b...` at `step_index: 5` (before any Act 2 files were created) and sent an urgent `send_message` gate override instructing it to:
     1. Stop Act 2 immediately, commit the verified `63/63` F1+F2 baseline cleanly,
     2. Queue **Milestones H1 → H2 → H3 (`design/monorepo_and_realtime_plan.md`) BEFORE Act 2 (`G1 & G2` in `design/playtester_v2_boss_v2_and_act2_plan.md`)**, and
     3. Spawn a **Neon (`"model": "gemini-4-neon-medium"`)** Orchestrator for:
        - **H1**: Convert repo to `npm workspaces` (`@hamsy/protocol`, `@hamsy/engine` DOM-free, `@hamsy/content`, `@hamsy/verifier` splitting `2,080`-LOC `solver.ts` into `<=350`-LOC modules, `@hamsy/client-web`, `@hamsy/server-edge`), delete dead API-key-dependent `agent/` (`@langchain/*`), add `@biomejs/biome` + `<=350` LOC gate, using `"flash_lite"` (Hydrogen) for mechanical moves/imports and `"flash"` for module splits (`Workspace: "share"`).
        - **H2**: Add Cloudflare `partyserver` + shared `@hamsy/protocol` over existing Free-Tier Durable Object Hibernatable WebSockets (WebRTC parked unless connectivity issues arise later).
        - **H3**: Fix Room Chat UI (`chat.ts` + `index.html`) — keep `#room-chat-root` at **top-center** (draggable, editable opacity `90%/55%/25%`, messages only) and move input to a dedicated **Bottom Input Dock (`#room-chat-dock`)** (between `#game-canvas` and `.footer-bar` on desktop; inside `[dpad.right + 10px, actions.left - 10px]` safe corridor with `pointer-events: auto` + narrow-screen keyboard-lifting `[💬 Chat]` pill on mobile/iOS landscape, verified by `0px`-overlap viewport tests).
        - **Then G1 & G2**: Act 2 *Grand Gearworks* (`2-1`–`2-7`, Foxy Magnet-Collar `-` + Hamsy Repulsor Nozzle `+`, Boss `2-7` *Dynamo Leviathan*) authored cleanly inside `@hamsy/content`.

---

## 2. Exact Antigravity Model IDs & Built-in Token Trace Discovery

### A. Verified Model IDs in `CreateConversation` vs Subagent Tiers
- `"gemini-4-carbon-medium"` → **Carbon (Medium)** — Strictly **Planner & Final Reviewer ONLY** (`.agents/skills/planner/SKILL.md`). Never orchestrates.
- `"gemini-4-neon-medium"` → **Neon (Medium)** — Thin Separate-Session Orchestrator for complex cross-cutting milestones (`CreateConversation`).
- `"pro"` → Maps to `gemini-4-hydrogen-tiered-xhigh` inside `invoke_subagent` / `run_workflow` / `CreateConversation`.
- `"flash"` → Maps to `gemini-4-hydrogen-tiered-high` (fast coding workhorse).
- `"flash_lite"` → Maps to Hydrogen low/lite tier (ultra-cheap mechanical file moves, import rewrites, scaffolding, telemetry scripts).

### B. Built-in Token & Cache Telemetry Traces Already Exist!
Every Antigravity conversation and subagent automatically writes per-step token telemetry in:
`C:\Users\ThinkPad\.gemini\antigravity\brain\<conversation-id>\.system_generated\logs\transcript.jsonl`

Each `"type": "PLANNER_RESPONSE"` JSON line contains exact fields:
- `"model"` (e.g., `"gemini-4-carbon-medium"`, `"gemini-4-neon-medium"`, `"gemini-4-hydrogen-tiered-high"`)
- `"input_tokens"` (**uncached new input / cache-write tokens** on that step!)
- `"cache_read_tokens"` (**cached prefix tokens read** on that step!)
- `"output_tokens"` (**completion + thinking tokens** generated on that step!)

---

## 3. Immediate Task for This Fresh Carbon Planner Session

1. **Read Hook & Customization Docs**:
   - Read `C:\Users\ThinkPad\.gemini\antigravity\builtin\skills\agy-customizations\docs\hooks.md` (and `SKILL.md` if needed) to inspect Antigravity's exact `hooks.json` lifecycle events, stdin/stdout payloads, block/warn actions, and prompt/tool interception capabilities.
2. **Audit Real Token & Cache Burn Across Recent Sessions (`$0` Deterministic Script)**:
   - Run a small read-only Node/PowerShell one-liner (or delegate to `"flash_lite"`) to aggregate `input_tokens`, `cache_read_tokens`, and `output_tokens` by `model` across `c4fff9cd-5c81-495c-9964-12c07239a343` (Carbon), `88834747-fcda-44e9-bba3-b23d447cffe0` (`pro` Orchestrator + its subagents), and `13c73b9b-c8e0-42f0-85d9-e77baae651c7` (also checking status of the H1–H3 gate poke!).
3. **Design the Context Guard Hook & Lossless Rolling-Notes Cost Optimization Plan**:
   - Plan a concrete **Context Guard Hook (`hooks.json` + lightweight Node script)** and **Token Trace CLI (`npm run cost:trace`)** that:
     - Tracks live cumulative `input_tokens` (cache writes), `cache_read_tokens` (quadratic turn-by-turn cache reads), and `output_tokens` per conversation from `transcript.jsonl`.
     - Reduces cache invalidation / huge cache writes (e.g., blocking raw reads of `>400`-line files or `transcript_full.jsonl` dumps without `StartLine`/`EndLine`, enforcing compact tool outputs, keeping static instructions stable for prefix cache hits).
     - Enforces hard **Turn / Token Soft & Hard Guardrails** (e.g., warning at `~45k` context / `10` turns and blocking further execution tools until the agent writes lossless structured rolling notes to `MEMORY.md` + `design/notes/<topic>.md` and triggers a clean `CreateConversation` handoff so **zero prior information is ever lost**!).
   - Present the concise plan artifact for user approval and delegate implementation to a separate `"flash"` / `"flash_lite"` session per `.agents/skills/planner/SKILL.md`.
