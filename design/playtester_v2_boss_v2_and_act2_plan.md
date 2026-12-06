# Playtester V2, Stage 1-5 & 1-7 Overhaul, and Act 2 (Grand Gearworks) Plan

## Root-Cause Summary (Lessons Learned)
1. **Stage `1-5` Unsolvable Zone 3 Switchback (`x = 2420..2684, y = 864 -> 424` in `1-5.stage.ts`)**:
   - Even `fallingBlocks` (`fall-switch-4`, `fall-switch-6`, `fall-switch-8`) sit `30px` above (`< FOXY_H = 52px`) and `10–12px` horizontally beside (`< FOXY_W = 30px`) target `flip-switch` rungs while requiring an `88px` over-jump (`> 84.17px` Foxy max jump) — 100% hard-locking Foxy.
   - Hamsy (`22x22`, max jump `59.15px`) faces a `50–52px` gap + `44px` rise under a `74px` ceiling (`< 81.15px` apex) from a `52px` shaking rung (`30px` runway, `0.7s` collapse), bonking his head at frame 14.
   - Secondary: `1-5` `bird-flue-1` (`baseY = 916`) is `324px` above Foxy at `y = 1240` (`> 240px` Decoy lure range); `1-6` (`L319-321`) has two `50px` steps (`> 48.5px` Hamsy safe jump).
2. **Why Playtester & Solver Gave False Positives**:
   - `DYNAMIC_KINETICS_PLUGIN.buildSolverEdges`, `checkHeadroomClearance` (`kinematics.ts`), and `simulateBodyTrajectory` (`solver.ts`) omitted `plugin.getSolids()` (`fallingBlocks`, `trapPlatforms`, `gearBridges`).
   - `solver.ts` used `airControl = 9` for Foxy (real `engine.ts` = `4.5`), allowed `surface.w < hero.w`, and assumed instant max `runSpeed` on narrow `52px` rungs without runway acceleration.
   - `verifyGeneratedLevelHeadless` only idled 90 frames at spawn; `playtester.ts` only tested `1-1`–`1-3`.
3. **Why Stage `1-7` Boss Fight Feels Unnatural**:
   - `enterVulnerable` teleports Corvus in 1 frame (warping across `1,440px` in Phase 1; burying him at `y = 640` inside `y = 660..682` `tunnel_roof` in Phase 2 because `getArenaFloorY` skipped `tunnel_roof`).
   - Flat linear motion, single static sprite per phase, backwards facing on `saw_gear_wave`, zero boss SFX, no player i-frame blink/hitstop.
   - `computeCameraTarget` ignores the boss (off-screen on sides, or hidden behind the top Boss HUD bar at `y = 310`).
   - Disconnected contraptions (no visible clamp-anvil, steam pipe blast, bell clapper, or condenser arc hitting the boss), Phase 2 `y = 490` catwalk clipping Bird-Rope & blocking Jetpack, mid-air Winded Bubbles, and prop banter overwriting boss dialogue.

---

## Milestone F1 — Solver Parity, Closed-Loop Playtester V2 & Stage `1-5`/`1-6` Fix
- **`kinematics.ts`, `solver.ts`, `dynamic_kinetics.plugin.ts`**:
  - Feed `plugin.getSolids()` (`fallingBlocks`, `trapPlatforms`, closed `gearBridges`) into `checkHeadroomClearance`, `simulateBodyTrajectory`, and `buildSolverEdges` (only clear a fallingBlock after a hero legally lands on it).
  - Match `engine.ts` `airControl` (`4.5` Foxy, `16` Hamsy), enforce `surface.w >= hero.w` (`30` / `22`), and compute achievable takeoff `vx` from actual runway `(surface.w - hero.w)`.
- **`game/src/playtester.ts` & `tests/playtester.test.ts` & `content_registry.test.ts`**:
  - Build `playtestLevelClosedLoop(level)` driving `solveCoopLevel(level).path` strictly via `PlayerInput` into real `stepGame()` from spawn to `roomCompleteTimer > 0` with **zero teleports** and local hazard/timer awareness. Enforce on all standard stages (`1-1`–`1-6`, `2-1`–`2-6`).
- **`1-5.stage.ts` & `1-6.stage.ts`**:
  - Rebuild `1-5` Zone 3 switchback with `>= 72px` horizontal column channel, `>= 110px` headroom above every rung, `38–42px` step rises, and `68–80px` rung widths. Fix `bird-flue-1` lure range and `x=1664` pillar lip; lower `1-6` `50px` steps (`L319-321`) to `42px`.

## Milestone F2 — Natural Boss Engine V2, Stage `1-7` Overhaul & Boss Verifier V2
- **`game/src/boss/{types,fsm,contraptions,plugin,boss_verifier}.ts` + `1-7.stage.ts` + `engine.ts` + `renderer.ts` + `audio.ts`**:
  - Spring-damped steering, sinusoidal hover bob, velocity tilt, player-tracking facing, and `0.28–0.40s` `stagger_fall` arc onto contraption pads (zero 1-frame teleports; fix `getArenaFloorY` to respect `tunnel_roof` top `y = 660`).
  - Lock `searchlight_dive` reticle `0.25s` pre-dive (`diveSpeed = 520 px/s`) and require real spatial overlap with decoy/anvil.
  - Bake 4 pose frames per armor state (`hover_1`, `hover_2`, `dive_attack`, `staggered`) + hit flash + armor-shard burst + collapsed defeat sprite; generalize `BossBlueprint` hooks for Act 2.
  - Distinct per-attack telegraphs; launch saws/drones from Corvus's position; clear projectiles on stagger; weight boss (`0.35`) in `computeCameraTarget` and prevent Boss HUD overlap.
  - Render physical contraption links (overhead clamp-anvil + steam pipe jet, split Phase 2 belfry balconies + swinging bronze bell clapper, Phase 3 Tesla cable + arc beam); settle Winded Bubbles onto floor; protect boss banter priority; add WebAudio boss SFX + player i-frame blink & `80ms` hitstop.
  - Upgrade `boss_verifier.ts` & `boss_act1.test.ts`: zero player teleports, assert zero boss frame teleports, zero solid AABB burial, camera visibility, and `>= 1` heart clear.

## Milestone G1 & G2 — Act 2: Grand Gearworks (`world_2_gearworks`, Stages `2-1`–`2-7`)
- **G1 (`gearworks.theme.ts`, `polarity_gearworks.plugin.ts`, `2-1`–`2-3`)**:
  - Brass foundry + indigo polarity theme (`P2` + `P7` palettes), generalized act-complete banner, Hamsy `ability3` key/HUD/touch wiring.
  - `polarity_gearworks.plugin.ts`: Foxy **Copper Magnet-Collar (`-`)** (iron counterweights, magnetic bridges, overhead magnet rails) + Hamsy **Brass Repulsor Nozzle (`+`)** (copper pinwheels, `26px` conduit polarity relays, recoil hop) + Rotating Cog-Platforms, Reversible Conveyors, Timed Steam-Piston Jets (`validate` + `buildSolverEdges` + `getSolids`).
  - Stages `2-1` (*Foundry Intake*), `2-2` (*Pinwheel Causeway*), `2-3` (*Counterweight Smeltery*) verified by `playtestLevelClosedLoop`.
- **G2 (`2-4`–`2-6` & Boss `2-7`)**:
  - `2-4` (*The Great Conveyor Viaduct*, `~3800x800`, `1,150px` split-lane), `2-5` (*Pendulum Clock-Shaft*, `~3100x1380`, `>= 80px` channels & `>= 115px` headroom), `2-6` (*Dynamo Crown Finale*, `~4000x1340`, `1,300px` split sky-foundry).
  - `2-7` (*Dynamo Leviathan*, `1520x800` Boss Engine V2 encounter: Magnet + Repulsor + Decoy 3-phase 4-Beat fight, `+5` Sunseeds, Baron Corvus cockpit escape to Act 3).

## Separate-Session Delegation Plan (Per `.agents/skills/planner/SKILL.md`)
- **Milestones F1 + F2 (Engine Physics + Playtester V2 + Boss Engine V2)**: High cross-cutting complexity → Spawn separate Orchestrator session on `model: "pro"` (Structured Effort, delegating code slices to fresh `Model: "flash"` subagents).
- **Milestones G1 + G2 (Act 2 Content & Plugin)**: Moderate/structured content complexity → Spawn separate Orchestrator session on `model: "flash"` (Medium Effort) or `"pro"` per batch after F1+F2 passes review.
