# Dev Startup Fix, Cloudflare Push Gate & Act 2 (Unlocked Test Mode) Plan

> **Lossless Handoff Spec** from retired Planner session `conversation://7c31723b-71af-4c55-897f-3dcc92a957b6` (retired cleanly at Context Guard Hard Gate `124k` tokens).

---

## 1. Current Status & Answers to User Questions

1. **Why `dev` Run Had a Problem**:
   - Milestone `H1` moved `game/` into `packages/client-web` and `packages/server-edge`, leaving root `package.json` without a `"dev"` or `"cf:dev"` script (`npm run dev` at root fails with `Missing script: "dev"`, and `game/` no longer exists).
   - Additionally, `wrangler dev` / `wrangler deploy --dry-run` inside `packages/server-edge` + Vite workspace resolution inside `packages/client-web` must be smoke-tested end-to-end so local dev and Cloudflare CI (`deploy.yml`) are 100% verified before `git push`.
2. **How Far Is Act 2 (`world_2_gearworks`) Right Now?**:
   - **0 / 7 Act 2 stages authored yet** — Neon Orchestrator (`25c801c4...`) finished Milestones `H1 → H2 → H3` (`69/69` tests green, commit `3d07580`) and paused cleanly before starting Milestones `G1 & G2`. Currently `packages/content/src/worlds/act2_gearworks/world.manifest.ts` is still the empty placeholder manifest locked behind `1-7`.
3. **User Requirement — Unlock Act 2 & All Stages Without Beating Boss First**:
   - During testing, **Act 2 (`world_2_gearworks`, stages `2-1`–`2-7`) and all Act 1 stages (`1-1`–`1-7`) MUST be unlocked and selectable immediately** on the Home / Stage Select UI without requiring the player to beat Boss `1-7` or prior stages first (while still tracking completion stars/Sunseeds in `SaveStore`).

---

## 2. Execution Scope for `"flash"` Orchestrator (Execute Phase 1 First, Commit, Then Phase 2)

### Phase 1 — Immediate Dev Run Fix, Wrangler Dry-Run & Test-Mode Stage Unlock (Fast Commit!)
1. **Diagnose & Fix Local `dev` + Cloudflare Bundle**:
   - Inspect `packages/client-web/vite.config.ts` (or create/update if needed so workspace packages `@hamsy/{protocol,engine,content}` resolve cleanly in Vite dev server AND proxy `/api` + `/parties` to `http://127.0.0.1:8787` when running alongside Wrangler).
   - Inspect `packages/server-edge/wrangler.jsonc` & `packages/server-edge/src/index.ts` and run `npx.cmd --workspace @hamsy/server-edge wrangler deploy --dry-run` to confirm Cloudflare esbuild bundles `partyserver` + `@hamsy/*` + `../client-web/dist` with **zero errors** (matching `.github/workflows/deploy.yml`). Fix any `compatibility_flags` / `main` / import issue if Wrangler reports one.
   - Smoke-test both `vite` dev server startup and `wrangler dev` startup (start briefly or verify port bind, then stop cleanly) so `npm.cmd run dev` from repo root works out of the box!
   - Add root `package.json` scripts:
     - `"dev": "npm run build && npm --workspace @hamsy/server-edge run cf:dev"` (full local Cloudflare Worker + Durable Object + Room Chat + Assets at `http://localhost:8787`)
     - `"dev:client": "npm --workspace @hamsy/client-web run dev"` (instant Vite HMR client dev)
     - `"cf:dry-run": "npx --workspace @hamsy/server-edge wrangler deploy --dry-run"`
     - Wire `"cf:dry-run"` into root `"verify"` (`npm run typecheck && npm test && npm run build && npm run cf:dry-run`).
2. **Unlock All Registered Worlds & Stages for Testing (Zero Boss Prerequisite)**:
   - Update stage/world unlock checks across `@hamsy/content` (`world.manifest.ts` / `registry.ts`) and `@hamsy/client-web` (`SaveStore` / stage selector UI in `main.ts`) so **every registered world (Act 1 & Act 2) and every registered stage (`1-1`–`1-7`, `2-1`–`2-7`) is unlocked and playable immediately** without needing to clear `1-7` or earlier stages first. Add a unit test asserting all registered stages & Act 2 are unlocked on a fresh empty `SaveStore`.
3. **Fix `scripts/cost-trace.mjs` Root Filter & `.agents/hooks/context-guard.mjs:245` `rootDir` Resolution**:
   - In `scripts/cost-trace.mjs`: ensure `CreateConversation` peer handoff sessions (`fb474284`, `25c801c4`, etc.) are NOT excluded as child subagents in `scanRecentConversations` (only exclude inline `invoke_subagent` child IDs from top-level rows).
   - In `.agents/hooks/context-guard.mjs` line 245: hooks execute with `process.cwd()` = `.agents/` and receive `payload.cwd` / `payload.workspacePaths` (not `payload.workspaceRoot`). Change `rootDir` resolution to `options.rootDir || payload.cwd || payload.workspacePaths?.[0] || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")` so `hasRecentNotesUpdate(rootDir)` and `validateHandoffReadiness(rootDir)` find root `MEMORY.md` during Hard Gate `CreateConversation` handoffs! Add a regression test in `tests/context_guard_and_trace.test.ts`.
4. **Verify & Commit Phase 1 Immediately**:
   - Run `npm.cmd run verify ; if ($LASTEXITCODE -eq 0) { npm.cmd run handoff:check }` and commit Phase 1 (`fix(dev): add root dev/cf:dry-run scripts, unlock all acts/stages for testing, and fix cost:trace root filter`) so the repo is **100% push-safe and local-dev-ready right away**!

### Phase 2 — Milestones G1 & G2: Act 2 *Grand Gearworks* (`2-1`–`2-7`, Unlocked Immediately)
Follow `design/playtester_v2_boss_v2_and_act2_plan.md`, `design/notes/physics_and_solver.md`, and `design/notes/boss_and_combat.md` strictly inside the monorepo (`<= 350` LOC per file!):
1. **Milestone G1 (`@hamsy/content` + `@hamsy/engine` + `@hamsy/client-web` + `@hamsy/verifier`)**:
   - `gearworks.theme.ts` (`P2` brass foundry + `P7` indigo polarity), Hamsy `ability3` key/HUD/touch wiring (`Repulsor`), and `world_2_gearworks` registered & **unlocked immediately** (`unlockedByDefault: true` / zero boss gate).
   - `polarity_gearworks.plugin.ts` (split into `<= 350`-LOC modules if needed): Foxy **Copper Magnet-Collar (`-`)** + Hamsy **Brass Repulsor Nozzle (`+`)** + Reversible Brass Conveyors, Rotating Cog-Platforms, Timed Steam-Piston Jets (`getStaticSolids`, `validate`, `buildSolverEdges`, 100% JSON-serializable `pluginState` for `15Hz` `SnapshotDelta`).
   - Stages `2-1`–`2-6` (`2-1`..`2-3` foundry mechanics ramp; `2-4`–`2-6` full-scale kinetic gauntlets with `850–1,350px` Split-Lane Separation Gauntlets, `>=80px` vertical channels, `>=115px` headroom), every stage passing `validateLevelDesign`, `solveCoopLevel`, and `playtestLevelClosedLoop` (zero non-engine teleports).
2. **Milestone G2 (Act 2 Boss `2-7`: *Dynamo Leviathan*)**:
   - `dynamo_leviathan.boss.ts` + `2-7.stage.ts` (`1520×800` 3-phase 4-Beat Co-op Boss using Magnet-Collar + Repulsor + Decoy, Boss Engine V2 spring steering, `stagger_fall`, 4-pose sprites, visible contraption links, WebAudio SFX, `80ms` hitstop, protected `"boss"` banter).
   - Add `boss_act2.test.ts` in `@hamsy/verifier` enforcing all Boss Verifier V2 invariants (`<=28px` player/boss frame delta, `0` solid overlap, camera visibility, `>=1` heart clear, strict 2P exclusivity).
   - Run `npm.cmd run verify` + `npm.cmd run handoff:check`, update `MEMORY.md` + `design/notes/*.md`, and commit cleanly!
