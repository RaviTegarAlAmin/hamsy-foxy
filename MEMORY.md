# Hamsy-Foxy Compact Project Memory

> Hard-capped rolling index (`<= 80` lines / `~1,500` tokens). Read this first in fresh sessions, then read domain files in `design/notes/*.md` on demand (zero need to replay old transcripts).

## Architecture & Cost-Guard Decisions
- **Runtime**: Unified TypeScript on Node 24 (`node:sqlite` built-in; Windows PowerShell 5.1 — always use `npm.cmd`/`npx.cmd` and `; if ($LASTEXITCODE -eq 0) { ... }`).
- **Verification Gate**: `npm.cmd run verify` runs `tsc -b && tsc --noEmit`, `vitest run`, `vite build`, and `wrangler deploy --dry-run`, followed by `npm.cmd run handoff:check` & `npm.cmd run cost:trace`.
- **Orchestration & Context Guard (`.agents/skills/planner/SKILL.md`, `.agents/hooks.json`, `.agents/hooks/context-guard.mjs`)**:
  - **Carbon (`"gemini-4-carbon-medium"`) = Planner & Reviewer ONLY**: Never orchestrate implementation loops or pass `Model: "inherit"` from Carbon.
  - **Separate-Session Orchestration**: Delegate execution via `ConversationService/CreateConversation` matched to complexity (**Moderate**: `"flash"` Medium; **Complex/Cross-cutting**: `"gemini-4-neon-medium"` Structured effort delegating slices to `"flash"` & `"flash_lite"` with `Workspace: "share"`).
  - **Lossless 2-Tier Rolling Notes**: Keep `MEMORY.md` `<= 80` lines and persist domain details in `design/notes/*.md` (`<= 350` lines each). Validate with `npm.cmd run handoff:check`.
- **Hosting, Staging & Test-Mode Unlock**:
  - Cloudflare Workers Free Tier (`packages/server-edge/wrangler.jsonc`, `partyserver` SQLite `GameRoom` DO + `staging` env `hamsy-foxy-staging`) + `15Hz` `SnapshotDelta` sync (`net.ts`).
  - **Test-Mode Unlock**: ALL registered Worlds (Act 1 & Act 2) and ALL Stages (`1-1`–`1-7`, `2-1`–`2-7`) MUST be **unlocked by default** on fresh `SaveStore` without requiring beating Boss `1-7` first.

## Core Game, Camera Visibility & Playtester V3 Fairness Rules
- **Strict 1-Solution Exclusivity**: Both Foxy (`30×52`) and Hamsy (`22×22`, `HAMSY_ROLL_H=16` in `26px` tunnels) required with zero cross-role bypasses. See `design/notes/physics_and_solver.md`.
- **Mode-Smart Co-op Camera & Vertical Split-Lane Cap (`design/notes/architecture_and_multiplayer.md`)**:
  - Reserve `TOP_HUD_SAFE_PX = 92` and `BOTTOM_SAFE_PX = 56` (`768×392` HUD-free safe box in `960×540`).
  - `solo` (`Tab`-swap) & `online` (separate screens) weight the **active/local hero at `0.85`** so an idle/remote partner NEVER drags the controlled hero behind the Top HUD! `local2p` (shared screen) uses **smooth dynamic zoom (`0.68x–1.00x`)** + `.hud-top` auto-fade (`opacity: 0.30` if `screenY < 104px`), and simultaneous split-lane vertical separation is capped at **`<= 320px`**.
- **Playtester V3 — Stable-Plate & Temporal Fairness (`packages/verifier/src/fairness_judge.ts`)**:
  - **Stable Plate Rule**: Vertical climbs (`Δy < -80px`) MUST place permanent static stone/brass rest ledges (`w >= 96–120px`) every `1–2` jumps (`maxUnstableVerticalChain <= 1`). NEVER chain `fallingBlock -> trapPlatform`!
  - **100% Phase Survival, Camera Gate & Difficulty Grading**: `24`-phase survival with human reaction (`240–320ms`), `fallingBlock` shake `>= 0.95s`, `trapPlatform` `>= 2.4s` solid + `0.45s` blink, `0` HUD/bottom camera clip frames, `0` `IMPOSSIBLE`/`BRUTAL` jumps, and `playtestWithHumanJitter` (`0s / 0.7s / 1.4s`).
- **Scalable Boss Standard (`X-7`)**: Declarative `BossBlueprint` + `state.pluginState.boss`, 4-Beat Formula, `boss_verifier.ts` V2 (`design/notes/boss_and_combat.md`).

## Verified State (2026-12-06)
- **Milestone J1 (COMPLETE & PUSHED to `origin/main`)**: 87/87 tests across 13 suites, Playtester V3 + Mode-Smart Co-op Camera + `1-4`–`1-7` fixed.
- **Milestones G1 & G2 (IN PROGRESS — Local commits unpushed)**:
  - **Foundation (`90abfbd`)**: `gearworks.theme.ts` (`GEARWORKS_THEME_ID = "act2_gearworks"`, registered), Hamsy `ability3` (`REPULSOR +` in `touch.ts`, `KeyO`/`Period` in `main.ts`, generalized Act 2 Complete banner in `renderer.ts` + `index.html`), and modular `polarity_gearworks` plugin (`packages/content/src/props/polarity_gearworks/{types,simulation,render_and_solver}.ts`, all `<= 277` LOC, **7/7** `polarity_gearworks.test.ts` PASS).
  - **Stages `2-1`–`2-3` (in workspace, uncommitted)**: `act2-1` & `act2-3` **PASS 100%** (validate, headless, solver, closed-loop, fairness, camera `solo`/`local2p`/`online`, human jitter). `act2-2` needs 1-line fix: move `sp-2-2-b` `jetHeight: 110` → `80` (`x: 2430`) so `buildPolaritySolverEdges` doesn't emit a fake 180px `"jump"` edge to `plat-15`.
  - **Boss `2-7` (*Dynamo Leviathan*, in workspace, uncommitted)**: `dynamo_leviathan.boss.ts` (196 LOC) + `2-7.stage.ts` (234 LOC) + `boss_act2.test.ts` (179 LOC) — **4/4 PASS** (`verifyBossEncounterHeadless` V2, post-boss exit walk, `0` HUD/bottom camera clips).

## Active Next Milestones (`design/playtester_v3_fairness_and_act2_plan.md`)
1. **Finish Milestones G1 & G2 (Act 2 *Grand Gearworks*, NO push mid-build)**:
   - Apply 1-line `sp-2-2-b` fix in `2-2.stage.ts` and confirm `act2_batch1.test.ts` **3/3 PASS**.
   - Build & verify Stages `2-4`, `2-5`, `2-6` (`<= 340` LOC/file, flush conveyors `speed <= 65`, `cogPlatforms`/`magnetBlocks` `>= 60px` clear, `steamPistons` `jetHeight <= 80` away from high balconies, split-lane `<= 300px`, permanent static rest plates, passing Playtester V3 fairness + camera + closed-loop + human jitter).
   - Wire all 7 Act 2 stages (`act2-1`–`act2-7`) + `DYNAMO_LEVIATHAN_BLUEPRINT` into `world.manifest.ts` (`unlockRule: { type: "free" }`) & `register_all.ts`; update `content_registry.test.ts` (`getNextStageModule("act1-7") === "act2-1"`, `getNextStageModule("act2-7") === null`) & extend `camera_fairness.test.ts` to cover `act2-1`–`act2-6`.
   - Run `npm.cmd run verify` & `npm.cmd run handoff:check`, update `MEMORY.md`, and commit cleanly WITHOUT pushing.

## Key Files & Domain Notes Index
- **Plans**: `design/playtester_v3_fairness_and_act2_plan.md`, `design/playtester_v2_boss_v2_and_act2_plan.md`, `design/monorepo_and_realtime_plan.md`
- **Domain Rolling Notes (`design/notes/`)**: `design/notes/physics_and_solver.md`, `design/notes/boss_and_combat.md`, `design/notes/architecture_and_multiplayer.md`
- **Ops & Packages**: `.agents/hooks/context-guard.mjs`, `scripts/{cost-trace,handoff-check}.mjs`, `packages/{protocol,engine,content,verifier,client-web,server-edge}`
