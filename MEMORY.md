# Hamsy-Foxy Compact Project Memory

> Hard-capped rolling index (`<= 80` lines / `~1,500` tokens). Read this first in fresh sessions, then read domain files in `design/notes/*.md` on demand (zero need to replay old transcripts).

## Architecture & Cost-Guard Decisions
- **Runtime**: Unified TypeScript on Node 24 (`node:sqlite` built-in; Windows PowerShell 5.1 — always use `npm.cmd`/`npx.cmd` and `; if ($LASTEXITCODE -eq 0) { ... }`).
- **Verification Gate**: `npm.cmd run verify` runs root `tsc`, `game` `tsc`, worker `tsc`, `vitest run`, and `vite build`, followed by `npm.cmd run handoff:check` & `npm.cmd run cost:trace`.
- **Orchestration & Context Guard (`.agents/skills/planner/SKILL.md`, `.agents/hooks.json`, `.agents/hooks/context-guard.mjs`)**:
  - **Carbon (`"gemini-4-carbon-medium"`) = Planner & Reviewer ONLY**: Never orchestrate implementation loops or pass `Model: "inherit"` from Carbon.
  - **Separate-Session Orchestration**: Delegate execution via `ConversationService/CreateConversation` matched to complexity (**Simple/Ops**: `"flash"` Low/Medium + `"flash_lite"` workers; **Moderate**: `"flash"` Medium; **Complex/Cross-cutting**: `"gemini-4-neon-medium"` Structured effort delegating slices to `"flash"` & `"flash_lite"` with `Workspace: "share"`).
  - **Lossless 2-Tier Rolling Notes**: Keep `MEMORY.md` `<= 80` lines (`<= 85` hard cap) and persist domain details in `design/notes/*.md` (`<= 350` lines each). Validate with `npm.cmd run handoff:check`.
- **Hosting & Multiplayer**: Cloudflare Workers Free Tier (`game/wrangler.jsonc`, `game/worker/index.ts` Static Assets + SQLite `GameRoom` Durable Object with Hibernatable WebSockets) + `15Hz` `SnapshotDelta` sync (`net.ts`, auto-syncing `state.pluginState`). Zero login (`localStorage` `SaveStore` only).

## Core Game, Kinetic Density & Boss Rules (`.agent/rules/hamsy-foxy-workflow.md`)
- **Strict 1-Solution Exclusivity**: Both Foxy (`30×52`) and Hamsy (`22×22`, `HAMSY_ROLL_H=16` in `26px` tunnels) required with zero cross-role bypasses. See `design/notes/physics_and_solver.md`.
- **Bird Anchor & Acorn Jetpack**: Bird carries NO ring and NO idle rope (fixed-radius pendulum on `[E]`); Acorn Jetpack starts at `0` fuel and regrows Fuel Acorn Nuts on empty landing.
- **Kinetic Density & Split-Lanes (`1-4`+)**: Require live kinetic props (`dynamic_kinetics.plugin.ts`) AND `>= 1` `850–1,350px` Split-Lane Separation Gauntlet.
- **Scalable Boss Standard (`X-7`, `game/src/boss/`)**: Declarative `BossBlueprint` + `state.pluginState.boss`, 4-Beat Co-op Formula, `arena_hearts`, spring steering, `0.28–0.40s` `stagger_fall`, 4-pose sprites, `80ms` hitstop, `boss_verifier.ts` V2. See `design/notes/boss_and_combat.md`.

## Verified State (2026-12-06)
- `npm.cmd run verify` + `npm.cmd run handoff:check`: **PASS** (`0` tsc errors across all 6 workspace packages + root via `tsc -b`, **69/69** tests across 12 suites [54 `verifier` + 6 `client-web` + 4 `server-edge` + 5 `context_guard_and_trace`], clean `vite build`).
- **Completed**:
  - **Milestones A–D**: Modular Registry & `SaveStore`, iOS Landscape Safe-Area + Slide D-Pad + PWA, Room-Only Chat + `15Hz` delta netcode, Core Plugin Seams, `dynamic_kinetics.plugin.ts`, and Act 1 `1-4`–`1-6` kinetic gauntlets.
  - **Milestones F1, E & F2**: Solver/engine 60Hz parity (`plugin.getStaticSolids()`, `airControl: 4.5`), universal `playtestLevelClosedLoop` (`1-1`..`1-6` zero teleports), Boss Engine V2 & Stage `1-7` overhaul, and `boss_verifier.ts` V2.
  - **Milestone I0**: `scripts/cost-trace.mjs`, `.agents/hooks.json` + `.agents/hooks/context-guard.mjs`, `design/notes/*.md`, `scripts/handoff-check.mjs`, skill updates, and `tests/context_guard_and_trace.test.ts`.
  - **Milestones H1 → H2 → H3**: 6-package `npm workspaces` monorepo (`@hamsy/{protocol,engine,content,verifier,client-web,server-edge}`) with `tsc -b`, deleted legacy `agent/*` + `@langchain/*` while preserving hooks/scripts/`context_guard_and_trace.test.ts`, split `engine.ts` (`<=256` LOC/file) & `solver.ts` (`<=321` LOC/file), wired `partyserver` (`hibernate: true`) + `@hamsy/protocol` + auto-reconnect (`worker_room.test.ts`), and built 2-component Split Room Chat UI (`#room-chat-root` top feed + `#room-chat-dock` bottom input, `0px` mobile overlap across `568×320`/`667×375`/`852×393`, `chat_layout.test.ts`).

## Active Next Milestones (Execute Strictly in Order)
1. **Milestones G1 → G2 — Act 2: Grand Gearworks `2-1`–`2-7` (`design/playtester_v2_boss_v2_and_act2_plan.md`)**:
   - Author `gearworks.theme.ts`, `polarity_gearworks.plugin.ts` (Magnet-Collar `-` + Repulsor Nozzle `+`), stages `2-1`–`2-6` (`playtestLevelClosedLoop`), and Boss `2-7` (*Dynamo Leviathan*) inside `packages/content` (`@hamsy/content`) and verify in `packages/verifier` (`@hamsy/verifier`).
   - Reviewer session: `conversation://7c31723b-71af-4c55-897f-3dcc92a957b6`.

## Key Files & Domain Notes Index
- **Plans**: `design/context_guard_and_cost_traces_plan.md`, `design/monorepo_and_realtime_plan.md`, `design/playtester_v2_boss_v2_and_act2_plan.md`
- **Domain Rolling Notes (`design/notes/`)**: `design/notes/physics_and_solver.md`, `design/notes/boss_and_combat.md`, `design/notes/architecture_and_multiplayer.md`
- **Ops & Hooks**: `.agents/hooks.json`, `.agents/hooks/context-guard.mjs`, `scripts/cost-trace.mjs`, `scripts/handoff-check.mjs`, `tests/context_guard_and_trace.test.ts`
- **Packages**: `packages/{protocol,engine,content,verifier,client-web,server-edge}`
