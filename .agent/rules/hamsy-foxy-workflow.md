# Hamsy & Foxy — Non-Negotiable Workflow & Architecture Rules

## Core Game Invariants
- **Strict 1-Solution Exclusivity**: Every puzzle block must require BOTH Foxy and Hamsy with zero cross-role bypasses.
- **Canonical Scale**: `FOXY_H = 52`, `HAMSY_H = 22`, `HAMSY_ROLL_H = 16`. Riveted tunnels must maintain `22–34px` (`26px` nominal) clearance so only rolling Hamsy enters.
- **Bird-Rope Anchor (`game/src/props/bird_rope.ts`)**: Small woodland bird carries NO idle dangling rope and NO ring. Foxy carries the rope and ties `[E]` onto the bird at strictly fixed radius `r` with pendulum pumping. Never let Shadow Dash skip Bird-Anchor chasms.
- **Moment-Specific Acorn Nut-Jetpack (`game/src/props/fuel_nut.ts`)**: Starts at `0` fuel, never auto-recharges; fueled strictly by Fuel Acorn Nuts that regrow on empty landing to prevent softlocks.
- **Zero Per-Frame Asset Churn**: Bake all sprites/tiles once in `AssetManager` (`SpriteAtlas` in `game/src/assets.ts`); keep `game/src/renderer.ts` slim and declarative.

## Scalable Architecture & Stage Dimension Rules
- **1-File Mechanic Plugins (`game/src/props/plugin.ts`)**: Author Act 2+ tools (Magnet-Collar, Repulsor, Bounce-Sap, etc.) as a single `MechanicPlugin` implementing `bakeSprites`, `step`, `render`, `validate`, `buildSolverEdges`, and `compilePcgBlock`.
- **Modular Stage Registry (`game/src/content/`)**: One file per stage (`*.stage.ts`, either `handcrafted` or `pcg_baked` with optional `patch`) registered in its `world.manifest.ts`. Never hardcode stage buttons in `index.html` or `engine.ts`.
- **Stage Scale, Liveliness & Co-op Separation Standard (Post-Tutorial Stages `1-4`+)**:
  - *Tutorial (`1-1`–`1-3`)*: `~1,800 × 580` (`2–3` blocks).
  - *Horizontal Gauntlet Stages (e.g. `1-4`)*: **`3,200–4,200px` wide** (`3.5–4.5` screens, `5–6` chained co-op blocks, `3+` checkpoints).
  - *Vertical / Multi-Story Tower Stages (e.g. `1-5`, `1-6`)*: **`2,400–4,200px` wide × `1,100–1,500px` tall** (`2–3` vertical stories using ascending/descending shafts, Bird-Ropes, Fox-Tosses, and Acorn Jetpack chutes).
  - *Mandatory Kinetic Density & Extended Split-Lanes (`1-4`–`1-6`+)*: Never ship bare static floors or empty ladder shafts—include kinetic hazards (`rollingLogs`, `verticalBirds`, `fallingBlocks`, `trapPlatforms` via `dynamic_kinetics.plugin.ts`) AND at least one **`850–1,350px` Split-Lane Separation Gauntlet** where Foxy and Hamsy traverse separate upper/lower decks while operating cross-lane mechanisms for each other.
  - *Act Boss Stages (`X-7`, `stageKind: "boss"`)*: Author via reusable `BossBlueprint` (`game/src/boss/`) following the **4-Beat Co-op Boss Formula** (Telegraph & Evade -> Role A Expose -> Role B Arena Contraption Strike -> Armor Shed & Story `banterQueue`), using `arena_hearts` (`3 ♥` + `1.5s` i-frames + `8s` Winded Bubble Partner Revive) and serializing all runtime state inside `state.pluginState.boss` for automatic `15Hz` WebSocket sync.
- **Neon Orchestrator Discipline**: When running on Neon, keep coordinator context lean—delegate per-stage / multi-file implementation work to fresh `"flash"` subagents (`invoke_subagent` with `TypeName: "self"`, `Model: "flash"`) or `run_workflow` (`workflows/pev_milestone.py`), and verify diffs with `npm.cmd run verify`.
- **60Hz Solver Parity**: Any movement/jump change in `game/src/engine.ts` must preserve exact held-jump 60Hz kinematics in `game/src/pcg/kinematics.ts` and `game/src/pcg/solver.ts`.

## Mandatory Verification Gate
Before finishing ANY level, mechanic, or engine change:
1. Confirm `solveCoopLevel(level)` reports `solvable: true`, `clearanceViolations: []`, `dependencyReport.valid: true`, and all `antiBypassChecks` passing.
2. Run `npm run verify` (Windows PowerShell: `npm.cmd run verify`) and confirm 0 typecheck errors, 100% tests passing, and clean `vite build`.
