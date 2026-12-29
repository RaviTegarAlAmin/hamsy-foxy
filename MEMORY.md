# Hamsy-Foxy Compact Project Memory

> Hard-capped rolling index (`<= 80` lines / `~1,500` tokens). Read this first in fresh sessions, then read domain files in `design/notes/*.md` on demand (zero need to replay old transcripts).

## Active Milestone Handoff (`2026-12-30` — `mechanics-and-act2-overhaul` COMPLETE)
- **Worktree**: `D:\Agentic Workspace\.worktrees\hamsy-foxy\mechanics-and-act2-overhaul` (`agent/mechanics-and-act2-overhaul`, spec `.agentic/state/specs/mechanics-and-act2-overhaul.md`). Ready for owner playtest & merge into `main`.
- **Agentic Routing (`.agentic.json`)**: OMP DeepSeek (`orvix-coding/deepseek-v4.1-flash`, **max 3 parallel** in visible Orca TUI tabs), **Gemini Neon (High)** as `puzzle-maker`, **Claude Opus (High)** *(fallback: Gemini Neon Medium)* strictly for final/critical review.
- **Completed Tasks (`19/19` suites, `133/133` tests PASS, `tsc`/`vite build`/`wrangler --dry-run` PASS)**:
  - `T010` (`be059a5`): Hamsy roll/unroll wall-clip fix, head-carry swept collision, substepped AABB.
  - `T011` + `T012` + `T014` (`4a6f04f`): `LevelDef.tools` loadouts, Decoy `3.8s`/`8.5s` + HUD bar, Crow `1.1s` blink telegraph, curved Bézier wire, consecutive Jetpack/Wire chaining, Adversarial Hurdle Fuzzer V4 (`13/13` PASS), Comic-Panel Cutscene prototype (`cutscene.ts`), and `act1-6` `vb-descent-2` choke fix.
  - `T013` (committed on branch): Gemini Neon (High) redesigned Act 2 `2-1`–`2-6` with non-linear branching hubs (`D -> E & J` -> `A -> B -> F -> G`), per-category polarity ablation tests, consecutive Jetpack/Wire chaining, zero spoiler hints on `2-2`–`2-6`, and visual copper-pipe conduit lines in `renderer.ts`.
- **Next**: Owner playtest & merge `agent/mechanics-and-act2-overhaul` -> `main`, then remove worktree and pick next milestone (Act 2 Boss *Foundry Colossus*, Act 3 *Botanical Conservatory*).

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
- **Milestones G1 & G2 (COMPLETE — Local commits unpushed)**:
  - **Foundation (`90abfbd`)**: `gearworks.theme.ts`, Hamsy `ability3` (`REPULSOR +`), generalized Act 2 Complete banner, and `polarity_gearworks` plugin (`7/7` tests PASS).
  - **Act 2 Stages `2-1`–`2-6` & Boss `2-7` (*Dynamo Leviathan*)**: All 7 stages + `DYNAMO_LEVIATHAN_BLUEPRINT` wired into `world.manifest.ts` (`unlockRule: { type: "free" }`) & `register_all.ts`. Every stage passes `validateLevelDesign`, `solveCoopLevel`, `playtestLevelClosedLoop`, `evaluateStageFairness` (`maxUnstableVerticalChain <= 1`), `evaluateCameraVisibility` (`solo`/`local2p`/`online`, `0` HUD/bottom clips), `playtestWithHumanJitter`, and `verifyBossEncounterHeadless` V2 (`116/116` tests across `17` suites).

## Active Next Milestones
- Ready for user review / `git push origin main` when approved (Playtester V3 + Act 1 `1-1`–`1-7` + Act 2 `2-1`–`2-7` all unlocked & verified).

## Key Files & Domain Notes Index
- **Plans**: `design/playtester_v3_fairness_and_act2_plan.md`, `design/playtester_v2_boss_v2_and_act2_plan.md`, `design/monorepo_and_realtime_plan.md`
- **Domain Rolling Notes (`design/notes/`)**: `design/notes/physics_and_solver.md`, `design/notes/boss_and_combat.md`, `design/notes/architecture_and_multiplayer.md`, `design/notes/2026-12-30-handoff.md`
- **Ops & Packages**: `.agents/hooks/context-guard.mjs`, `scripts/{cost-trace,handoff-check}.mjs`, `packages/{protocol,engine,content,verifier,client-web,server-edge}`
