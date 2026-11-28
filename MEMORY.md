# Hamsy-Foxy Compact Project Memory

> Hard-capped rolling summary (~1,500 tokens max). Read this first in fresh handoff sessions instead of replaying old transcripts.

## Architecture Decisions
- **Runtime**: Unified TypeScript on Node 24 (`node:sqlite` built-in; Windows PowerShell 5.1 — use `npm.cmd`/`npx.cmd` and `; if ($LASTEXITCODE -eq 0) { ... }`).
- **PEV Orchestrator (`agent/`)**: Single LangGraph.js `Plan -> Execute -> Verify` graph with permission-sandboxed nodes (`researcher`, `coder`, `content_maker`, `verifier_reviewer`, read-only `planner`), SQLite checkpoints/cache, Circuit Breaker, and `.agent_state/STOP` kill switch.
- **Session Cost Control**:
  - Workspace skill `.agents/skills/milestone-handoff/SKILL.md` handles clean `MEMORY.md` updates + fresh Flash conversation handoffs via `ConversationService/CreateConversation`.
  - Reusable `run_workflow` script `workflows/pev_milestone.py` runs Pro for planning and fresh Flash sessions per execution step (requires `python3` on PATH).
- **Hosting**: Cloudflare Workers Free Tier (`game/wrangler.jsonc`, `game/worker/index.ts` Static Assets + SQLite `GameRoom` Durable Object with Hibernatable WebSockets) + Local 2P fallback (`game/src/net.ts`).

## Core Game Rules (Non-Negotiable)
- **Strict 1-Solution Exclusivity**: Every puzzle block has ONE exact role-exclusive co-op solution. Never let Foxy's Shadow Dash skip Bird-Anchor chasms; never let Foxy enter Hamsy's 26px tunnels/valves; never let Hamsy trigger Foxy-only plates.
- **Bird Anchor (`game/src/props/bird_rope.ts`)**: Small woodland bird carries NO idle dangling rope—**Foxy** carries the rope and ties `[E]` onto the bird purely as an overhead anchor at strictly fixed radius `r` with real pendulum momentum pumping.
- **Moment-Specific Acorn Nut-Jetpack (`game/src/props/fuel_nut.ts`)**: Starts at `0` fuel, never auto-recharges; fueled strictly by puzzle Fuel Acorn Nuts (regrow on empty landing to prevent softlocks).
- **Reusable Assets (`game/src/assets.ts`)**: Pre-baked `SpriteAtlas` + slim `game/src/renderer.ts` + self-contained prop components in `game/src/props/`.

## Verified State (2026-11-28)
- **Act 1 (`game/src/levels/act1.ts`) — 3 Stages (`1-1`, `1-2`, `1-3`)**:
  - `npm.cmd --prefix game run typecheck` (client), `npx.cmd --prefix game tsc -p game/tsconfig.worker.json --noEmit` (worker), & `npm.cmd run typecheck` (root): **PASS (0 errors)**.
  - `npm.cmd --prefix game run build` (`vite build`): **PASS**.
  - `game/tests/act1.test.ts`: **5/5 PASS** (level invariants, jump-over-tunnel checks, Dash cannot clear Bird-Rope chasms, Nut-Jetpack fuel exclusivity).
  - `game/tests/playtester.test.ts`: **3/3 PASS** — Automated Zero-Teleport Playtester beats Stages `1-1`, `1-2`, and `1-3` end-to-end using ONLY real `PlayerInput`s.
- **Constraint-Based PCG + 2P Jump-Arc Solver Bot (`game/src/pcg/`)**:
  - Built: `types.ts`, `kinematics.ts` (82% 60Hz jump envelopes, `simulateParabolicArc`, headroom clearance, Lock-and-Key graph, rhythm rules), `generator.ts` (seeded Constructive PCG + Generate-and-Test mutation loop), `solver.ts` (surface discretization, 60Hz trajectory edges, coupled 2P Lock-and-Key BFS/Dijkstra, anti-bypass proofs including `getFoxyReachableWithoutRope` & `uphillPenalty`, headless check).
  - `game/tests/pcg_solver.test.ts`: **3/3 PASS** (Test 1 solves all 3 Act 1 stages with valid Lock-and-Key, Anti-Bypass, zero clearance violations, and clean headless sim; Test 2 negative proofs PASS; Test 3 multi-seed 5-block PCG loop PASS).
  - Full `npm.cmd --prefix game test`: **11/11 PASS**.
- **Orchestrator (`tests/orchestrator.test.ts`)**: **6/6 PASS** (`npm.cmd test`: **17/17 PASS** across 4 test files); `agent/nodes.ts` and `agent/run.ts` wired to run full Tier 0 (`typecheck` + PCG Solver + Zero-Teleport Playtester).

## Next Milestone (Start Here in Fresh Session)
1. **Choose next track with user**:
   - **Cloudflare Workers Free Deploy**: `npm.cmd --prefix game run cf:deploy` (`game/wrangler.jsonc`, `game/worker/index.ts`).
   - **Act 2 (Grand Gearworks)**: Generate and verify Act 2 stages using the PCG + 2P Jump-Arc Solver pipeline (`game/src/pcg/`).

## Key Files
- `game/src/pcg/`: `types.ts`, `kinematics.ts`, `generator.ts`, `solver.ts`
- `game/src/props/`: `bird_rope.ts`, `wheel_lock.ts`, `fuel_nut.ts`, `mechanisms.ts`
- `game/src/`: `engine.ts`, `levels/act1.ts`, `playtester.ts`, `level_validator.ts`, `assets.ts`, `renderer.ts`
- `game/tests/`: `act1.test.ts`, `playtester.test.ts`, `pcg_solver.test.ts`
- `agent/`: `config.ts`, `guardrails.ts`, `sqlite_store.ts`, `models.ts`, `nodes.ts`, `graph.ts`, `run.ts`
- `.agents/skills/milestone-handoff/SKILL.md`, `workflows/pev_milestone.py`
