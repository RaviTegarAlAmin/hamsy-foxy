# Milestone J1 + G1/G2 — Playtester V3 (Fairness & Difficulty Judge), Co-op Vertical Camera/HUD Fix, Stage 1-5/1-6/1-7 Overhaul & Act 2 Plan

> **Approved Blueprint** from Planner session `conversation://7c31723b-71af-4c55-897f-3dcc92a957b6`.
> **Constraint**: Every file strictly **`<= 350` lines** inside the 6-package monorepo (`packages/*`).

---

## 1. Two Critical Live-Playtest Root Causes (Verified from User Screenshots)

### Issue 1 — `1-5` (*Grand Belfry Ascent*) Unfair Vertical Switchback
- Zone 3 chained alternating **`trapPlatform` (periodic blue 4-rivet flip-plate)** ↔ **`fallingBlock` (`0.50s` shake wood plank)** with **ZERO permanent static stone rest platforms**.
- Landing on a `0.50s` crumbling plank while the flip-trap above is open (`1.0–1.5s`) creates a **Temporal Deadlock** (`collapseDelay < trapOffDuration + humanTurnaround`). Playtester V2 missed this because `getStaticSolids()` treated dynamic plates as static and ran a `0ms`-reaction bot from `t = 0` only.

### Issue 2 — `1-6` (*Corvus Sky-Dock Escape*) Broken Vertical Split-Lane View & Top-HUD Occlusion
- Canvas is `960 × 540`, with the top `~86px` covered by `P1 FOXY`, `ACT 1-6` banner, and `P2 HAMSY` HUD cards—leaving only **`~396px` of HUD-free vertical view** (`y = 92..488`) at fixed `1.0x` zoom!
- In `1-6`, Hamsy's upper Crow's-Nest (`y ≈ 220`) and Foxy's lower deck (`y ≈ 780`) sit **`~560px` apart vertically**, with `computeCameraTarget` averaging `(foxy.y + hamsy.y) / 2` at fixed `1.0x` zoom:
  1. **Hamsy on top is clipped off the top of the screen / buried directly behind the Top HUD cards**, making Hamsy nearly impossible to see and control!
  2. **Foxy on bottom is pinned to `y = 539`** (`0px` visibility of chasms/hazards below his feet), while `350px` of empty dead wallpaper sits between the two decks!
  3. **Solo `Tab`-Swap & Online Room Modes** foolishly pull the camera `50/50` toward an **idle parked partner** (`solo`) or a **remote player who has their own screen** (`online`), dragging the active player out of view!

---

## 2. Execution Order (Zero Interruption While User Tests!)

### Phase 0 — Hook Fix, Stage Unlock & Root Dev/Staging Scripts (`< 3 mins`)
1. **Fix `.agents/hooks/context-guard.mjs:245` & `scripts/cost-trace.mjs` FIRST**:
   - In `context-guard.mjs` line 245: hooks execute with `process.cwd() = .agents/` and receive `payload.cwd` / `payload.workspacePaths` (NEVER `payload.workspaceRoot`). Change `rootDir` resolution to:
     `const rootDir = options.rootDir || payload.cwd || payload.workspacePaths?.[0] || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");`
     Also add `git\s+push` to the Hard Gate closeout allow-regex on line 252 alongside `status|diff|log|add|commit`, and add regression tests in `tests/context_guard_and_trace.test.ts`.
   - In `scripts/cost-trace.mjs`: keep `CreateConversation` handoff sessions visible as root rows in `scanRecentConversations` (only exclude inline `invoke_subagent` children).
2. **Unlock ALL Registered Worlds & Stages by Default (`Act 1` `1-1`–`1-7` & `Act 2` `2-1`–`2-7`)**:
   - Update `@hamsy/content` / `@hamsy/engine` / `@hamsy/client-web` (`SaveStore` & Stage Select UI) so **every world and every stage (`1-1`–`1-7`, `2-1`–`2-7`) is unlocked and clickable immediately** on an empty `SaveStore` without needing to beat Boss `1-7` first. Add a unit test verifying fresh-save full unlock.
3. **Add Root Dev, Dry-Run & Staging Preview Scripts (`package.json` + `packages/server-edge/wrangler.jsonc`)**:
   - Add `"env": { "staging": { "name": "hamsy-foxy-staging", "assets": { "directory": "../client-web/dist", "binding": "ASSETS" }, "durable_objects": { "bindings": [{ "name": "GAME_ROOMS", "class_name": "GameRoom" }] } } }` to `packages/server-edge/wrangler.jsonc`.
   - Add root `package.json` scripts: `"dev"`, `"dev:client"` (with Vite `/api` & `/parties` proxy), `"cf:dry-run"`, `"deploy:staging"`, and wire `"cf:dry-run"` into root `"verify"`.

---

### Milestone J1 — Co-op Vertical Camera/HUD Overhaul + Playtester V3 (`fairness_judge.ts`) + `1-5`/`1-6`/`1-7` Fix + **Immediate Push**
> **CRITICAL**: Commit and **`git push origin main`** immediately once Milestone J1 passes `npm.cmd run verify`! GitHub Actions deploys the fixed `1-1`–`1-7` + unlocked Stage Select + fixed Co-op Camera to Cloudflare (`0` local CPU/RAM, zero file-watch reloads!) so the user can test peacefully while Milestones G1–G2 run in the background!

#### Part A — Co-op Camera, Dynamic Zoom & HUD-Safe Framing (`packages/client-web/src/renderer.ts`, `main.ts`, `index.html`, `<= 350` LOC/file)
1. **HUD-Safe Margins**: Reserve `TOP_HUD_SAFE_PX = 92` (below top HUD cards), `BOTTOM_SAFE_PX = 56` (so chasms/ground below feet are always visible!), and `SIDE_SAFE_PX = 96` inside the `960 × 540` canvas (`768 × 392` HUD-free safe box at `1.0x`).
2. **Mode-Aware Camera Tracking (`computeCameraView`)**:
   - **Solo `Tab`-Swap (`solo`)**: Weight the **active controlled hero at `0.85`** (`0.15` partner context), clamping camera so the active hero is **100% guaranteed inside `[x: 180..780, y: 108..460]`**! Smoothly spring-pan (`k = 10`) on `[Tab]` swap, and render a crisp edge pill (`[TAB] FOXY ↓` / `[TAB] HAMSY ↑`) when the idle partner is outside the frame.
   - **Online 2P Room (`online` — Separate Screens)**: Weight **this device's `localRole` hero at `0.85`** (`0.15` remote partner) clamped so `localRole` never leaves `[y: 108..460]`, plus an edge arrow pill when the remote partner is offscreen!
   - **Local Shared-Screen 2P (`local2p`)**: Frame the bounding box of **both live heroes** `[minX, minY .. maxX, maxY]` inside the `768 × 392` HUD-safe box using **Smooth Dynamic Co-op Zoom**:
     - `targetZoom = clamp(min(1.0, 768 / requiredSpanW, 392 / requiredSpanH), 0.68, 1.0)` with exponential smoothing (`1 - exp(-7 * dt)`).
     - Normal single-deck co-op (`spanH <= 392px`, `spanW <= 768px`) stays at crisp **`1.00x`** zoom; split-lane vertical/horizontal separation smoothly zooms out (`0.70x–0.92x`) so **Hamsy on top is completely below the Top HUD cards (`screenY >= 92px`) AND Foxy on bottom has `>= 56px` ground/pit view below his feet (`screenY + 52 <= 484px`)**!
3. **Top HUD Auto-Fade**: Whenever any hero's projected `screenY < 104px`, automatically set `.hud-top` / top cards to `opacity: 0.30` (`transition: opacity 150ms`) so HUD boxes **never** obscure gameplay!

#### Part B — Playtester V3 (`TemporalPlayabilityJudge`, Difficulty Grader & Camera Visibility Gate in `@hamsy/verifier`)
Create `packages/verifier/src/fairness_judge.ts` (`<= 350` LOC) + `camera_fairness.test.ts` enforcing across ALL stages (`1-1`–`1-7` & `2-1`–`2-7`):
1. **100% Arrival-Phase Survival (`24` clock phases `φ_k ∈ [0, Period)`)**:
   - Model real human timing (`240ms` landing settle, `320ms` switchback turnaround, `400ms` post-landing solid margin). Flag any transition where `maxStandTime(A, φ_k) < waitUntilSolid(B, φ_k) + humanReaction + flightMs` as **`IMPOSSIBLE`** (`fallingBlock -> trapPlatform` is automatically caught and rejected!).
2. **Mandatory Stable Rest Platforms ("Stable Plate Rule")**:
   - Vertical climbs (`Δy < -80px`) MUST place **permanent static stone/brass rest ledges (`w >= 96–120px`) every `1–2` jumps** (`maxUnstableVerticalChain <= 1`).
   - Upgrade `dynamic_kinetics.plugin.ts`: `fallingBlock` `shaking` `0.50s` → **`0.95s`** (`respawn = 1.80s`); `trapPlatform` `onDuration >= 2.40s`, `offDuration <= 1.00s` + **`0.45s` amber warning blink** before opening.
3. **Split-Lane Vertical Separation Cap (`<= 320px`) & Zero HUD/Bottom Clipping Gate**:
   - Assert simultaneous co-op upper/lower split-lane decks have **`|upperDeckY - lowerDeckY| <= 320px`** (eliminating `560px` dead-air stretches while keeping upper decks `> 3×` above Foxy's `84.17px` max jump so anti-bypass stays 100% intact!).
   - Simulate `computeCameraView` across `solo`, `local2p`, and `online` along the closed-loop playtest path and assert **`0` frames where the active hero (`solo`/`online`) or either hero (`local2p`) has `screenY < 88px` (HUD occlusion) or `screenY + heroH > 500px` (bottom border clip)**!
4. **Quantitative Jump & Stage Difficulty Score (`EASY` `0–30` | `FAIR` `31–58` | `HARD` `59–74` | `BRUTAL` `75–89` | `IMPOSSIBLE` `90–100`) + `playtestWithHumanJitter`**:
   - Reject any stage with `IMPOSSIBLE` or `BRUTAL` transitions, and verify `playtestWithHumanJitter` (`+200ms` post-landing human pause across `0s / 0.7s / 1.4s` clock start offsets) clears `100%` of stages!

#### Part C — Redesign `1-5`, `1-6`, and Audit `1-7`
1. **Stage `1-5` (*Grand Belfry Ascent*)**:
   - Rebuild Zone 3 Switchback with **wide permanent static stone ledges (`w = 120–150px`, `Δy = 36–40px`)** at every turn, at most **1** kinetic plate between two permanent stone ledges (`maxUnstableVerticalChain <= 1`), and split-lane vertical separation `<= 300px`.
2. **Stage `1-6` (*Corvus Sky-Dock Escape*)**:
   - Lower the upper Crow's-Nest / sky-dock split-lane catwalk height from `~560px` separation down to **`260–310px` separation above Foxy's deck** so both Foxy and Hamsy stay clearly visible together with zero dead background gap and zero Top-HUD clipping!
   - Ensure every vertical tower/stair climb in `1-6` has permanent `>= 110px` static stone rest ledges every `1–2` steps (`maxUnstableVerticalChain <= 1`) and passes `evaluateStageFairness` (`FAIR`).
3. **Stage `1-7` (*Automaton Corvus Mk. I* Boss — Post-Boss Exit Gate Fix + Camera Audit)**:
   - **USER LIVE-TEST BUG (FIXED IN J1)**: Foxy (`52px` tall) could not pass through to `boss-exit-seal` / `exitGate` after defeating Boss 1-7 due to TWO bugs:
     1. `packages/engine/src/props/mechanisms.ts:81-89`: `stepMechanisms` overwrites `g.open = false` every frame when `g.controlledBy.length === 0`, fighting `boss/fsm.ts`! Fix: skip overwriting `g.open` when `g.controlledBy.length === 0`.
     2. `packages/content/src/worlds/act1_courtyard/stages/1-7.stage.ts:169`: Right-deck timber stair `{ x: 1072, y: 616, w: 44, h: 14 }` leaves only `30px` clearance above `y = 660` (blocking `52px` Foxy while `22px` Hamsy passes under). Fix: raise right-deck stairs to `y = 588, h = 12` (`60px` headroom > Foxy `52px`) + `y = 524, h = 12` so Foxy walks cleanly along `y = 660` straight through `boss-exit-seal` (`x = 1320`) into `exitGate` (`x = 1360`), and add a post-boss exit walk regression test in `boss_act1.test.ts`!
   - Verify Phase 2 split belfry balconies (`560..680` / `760..880`) + rafter Bird-Anchors + Boss `0.35` camera view never clip Hamsy behind the Top Boss HUD (`screenY >= 92px`) and keep Foxy's ground visible in both `solo`, `online`, and `local2p`!
4. **Verify, Commit & Push J1 Immediately**:
   - Run `npm.cmd run verify ; if ($LASTEXITCODE -eq 0) { npm.cmd run handoff:check }`, commit J1, and run **`git push origin main`** immediately so Cloudflare deploys the playable, fair, camera-fixed `1-1`–`1-7` build!

---

### Milestones G1 → G2 — Act 2 *Grand Gearworks* (`2-1`–`2-7`, Unlocked Immediately & Enforced by Playtester V3 + Camera Gate)
Continue in the workspace **without pushing mid-build** (hand off cleanly via `CreateConversation` if orchestrator context crosses `90k` tokens—which now works automatically since Phase 0 fixed `context-guard.mjs:245`!):
1. **G1**: `gearworks.theme.ts`, Hamsy `ability3` (Repulsor `+`), `polarity_gearworks` plugin (`<= 350` LOC/file: Magnet-Collar `-` + Repulsor `+`, conveyors, cog-platforms, steam-pistons), and stages `2-1`–`2-6` (**unlocked by default**, split-lane vertical separation `<= 320px`, permanent static rest plates on every vertical climb, passing `evaluateStageFairness`, `camera_visibility`, and `playtestWithHumanJitter`!).
2. **G2**: Act 2 Boss `2-7` (*Dynamo Leviathan*, unlocked by default, passing `verifyBossEncounterHeadless` V2 + HUD-safe camera visibility). Run `npm.cmd run verify` + `npm.cmd run handoff:check`, update `MEMORY.md` + `design/notes/*.md`, and commit cleanly!
