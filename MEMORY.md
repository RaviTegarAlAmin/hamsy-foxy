# Hamsy-Foxy Compact Project Memory

> Hard-capped rolling summary (~1,500 tokens max). Read this first in fresh handoff sessions instead of replaying old transcripts.

## Architecture Decisions
- **Runtime**: Unified TypeScript on Node 24 (`node:sqlite` built-in; Windows PowerShell 5.1 — always use `npm.cmd`/`npx.cmd` and `; if ($LASTEXITCODE -eq 0) { ... }`).
- **Verification Gate**: `npm.cmd run verify` runs root `tsc`, `game` `tsc`, worker `tsc`, `vitest run`, and `vite build`. Every registered stage must pass `validateLevelDesign`, `solveCoopLevel`, and headless verification (`verifyGeneratedLevelHeadless` / `verifyBossEncounterHeadless`).
- **Orchestration Discipline**:
  - **Neon = Coordinator/Architect**: Delegate heavy multi-file or per-stage implementation to fresh `"flash"` subagents (`invoke_subagent` with `TypeName: "self"`, `Model: "flash"`) or `run_workflow` (`workflows/pev_milestone.py`) so coordinator context never bloats.
  - `.agents/skills/milestone-handoff/SKILL.md`: Persist specs in `design/` + `MEMORY.md` before handoffs so old sessions can be safely archived/deleted.
- **Hosting & Multiplayer**: Cloudflare Workers Free Tier (`game/wrangler.jsonc`, `game/worker/index.ts` Static Assets + SQLite `GameRoom` Durable Object with Hibernatable WebSockets) + `15Hz` `SnapshotDelta` sync (`net.ts`, which auto-syncs `state.pluginState`!). Zero login (`localStorage` `SaveStore` only).

## Core Game, Kinetic Density & Boss Rules (see `.agent/rules/hamsy-foxy-workflow.md`)
- **Strict 1-Solution Exclusivity**: Every puzzle block and boss phase requires BOTH Foxy (`FOXY_H=52`) and Hamsy (`HAMSY_H=22`, `HAMSY_ROLL_H=16` in `26px` tunnels) with zero cross-role bypasses.
- **Bird Anchor (`bird_rope.ts`) & Fuel Acorn Nut-Jetpack (`fuel_nut.ts`)**: Small bird carries NO ring and NO idle dangling rope (fixed-radius pendulum when grabbed with `[E]`); Acorn Jetpack starts at `0` fuel and uses regrowing Fuel Acorn Nuts.
- **Stage Kinetic Density & Split-Lane Standard (`1-4`–`1-6`+)**: Never ship bare static floors or empty ladder shafts. Stages `1-4`+ must include live kinetic props (`rollingLogs`, `verticalBirds`, `fallingBlocks`, `trapPlatforms` via `dynamic_kinetics.plugin.ts`) AND at least one **`850–1,350px` Split-Lane Separation Gauntlet** dividing Foxy and Hamsy across upper/lower decks with cross-lane switches.
- **Scalable Boss Standard (`X-7`, `game/src/boss/`)**: Author bosses via declarative `BossBlueprint` + `state.pluginState.boss` following the **4-Beat Co-op Boss Formula** (Telegraph & Evade -> Role A Expose -> Role B Contraption Strike -> Armor Shed & `banterQueue`), with `arena_hearts` (`3 ♥` + `1.5s` i-frames + `8s` Winded Bubble Partner Tag-Revive, resetting to current phase start on normal wipe) and Solo `Tab`-Swap Decoy plate support.

## Verified State (2026-11-29)
- `npm.cmd run verify`: **PASS** (`0` typecheck errors across root/game/worker, **51/51** tests passing across 10 suites, clean `vite build` transforming 40 modules into `dist/`).
- **Completed**:
  - **Milestones A–D**: Modular Registry & `SaveStore`, iOS Landscape Gate + Safe-Area HUD + Slide D-Pad + PWA, Room-Only Draggable Transparent Live Chat + `15Hz` delta netcode.
  - **Core Plugin Seams**: `MechanicPlugin` extended with `getSolids`, `onPlayerHazardHit`, `renderHud`, plus `hurtPlayer` & `enqueueBanter` on `MechanicPluginStepContext`, `stageKind` on `StageModule`/`LevelDef`/`GameState`, and sequential `state.banterQueue` playback + 2-line wrapped banter bubble (`plugin_seams.test.ts` 6/6).
  - **Milestone D2 (`dynamic_kinetics.plugin.ts` & `1-4`–`1-6` Overhaul)**: Built `dynamic_kinetics.plugin.ts` (`rollingLogs` with `26px` Hamsy shelters, `verticalBirds` `hazard` + `anchor_bob`, `fallingBlocks`, `trapPlatforms` `heavy_drop`/`timed_flip`, solver edges) and overhauled `1-4` (`4000×760`, `1,180px` split aqueduct), `1-5` (`3120×1360`, `1,328px` split belfry column + kinetic switchbacks), and `1-6` (`3920×1320`, `1,200px+` split sky-dock finale) (`dynamic_kinetics.test.ts` 6/6, `solveCoopLevel` + `verifyGeneratedLevelHeadless` passing).
  - **Milestone E (Scalable Boss Engine & Stage `1-7`)**: Built `game/src/boss/{types,registry,contraptions,fsm,plugin,boss_verifier}.ts`, `corvus_doppelganger.boss.ts`, and `1-7.stage.ts` (`1440×760`, 3 co-op phases, `arena_hearts` + `8.0s` Winded Bubble revive, Solo `Tab`-Swap Decoy Phase 3, HUD glitch reveal, progressive sprite damage, post-defeat Real Baron Corvus gramophone twist, `+5` Sunseeds, `boss-exit-seal` unlock), plus `world_2_gearworks` manifest & locked **Act 2: Grand Gearworks** home screen teaser card (`boss_engine.test.ts` 6/6, `boss_act1.test.ts` 4/4, `content_registry.test.ts` 4/4).

## Active Next Milestones
- **Playtest & Cloudflare Deploy Verification**: Deploy updated `dist/` + `game/worker/` (`wrangler deploy` / `wrangler dev`) for live desktop + mobile 2P co-op verification of `1-4`–`1-7`.
- **Act 2: Grand Gearworks**: Implement Act 2 ThemePack, new Act 2 `MechanicPlugin` tools (e.g., Magnet-Collar, Repulsor, Bounce-Sap), `2-1`–`2-7` stages, and Act 2 `BossBlueprint` using `game/src/boss/`.

## Key Files
- `design/act1_kinetics_and_boss_plan.md`, `.agent/rules/hamsy-foxy-workflow.md`, `.agents/skills/milestone-handoff/SKILL.md`
- `game/src/content/`: `schema.ts`, `registry.ts`, `worlds/act1_courtyard/{world.manifest,courtyard.theme}.ts`, `worlds/act1_courtyard/stages/1-{1..7}.stage.ts`, `worlds/act1_courtyard/bosses/corvus_doppelganger.boss.ts`, `worlds/act2_gearworks/world.manifest.ts`
- `game/src/boss/`: `types.ts`, `registry.ts`, `contraptions.ts`, `fsm.ts`, `plugin.ts`, `boss_verifier.ts`
- `game/src/props/`: `plugin.ts`, `dynamic_kinetics.plugin.ts`, `bird_rope.ts`, `fuel_nut.ts`, `mechanisms.ts`, `wheel_lock.ts`
- `game/src/`: `types.ts`, `engine.ts`, `assets.ts`, `renderer.ts`, `audio.ts`, `net.ts`, `main.ts`, `pcg/{types,kinematics,generator,solver}.ts`
