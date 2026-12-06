# Physics, Geometry, Solver, and Closed-Loop Playtester Invariants

> **Lossless Domain Notes Author Extract** (Source-of-truth extracted from active plans, codebase, and verified regression test suites).
> **Rule**: Strictly `<= 250` lines. Do NOT call `run_command`.

---

## 1. Canonical Hero Physics & Dimensions
- **FOXY (`"foxy"` / `FOXY_TYPE`)**:
  - AABB Size: Width = `30px`, Height = `52px` (`FOXY_H = 52`).
  - Jump Apex: Max jump apex = `84.17px` (`gravity = 1400`, initial jump velocity `jumpspeed = -520`).
  - Air Control: `airControl = 4.5` (stiff aerial steering vs Hamsy).
  - Coyote time (`0.12s`) and jump buffer (`0.10s`). Runway velocity cap based on runway width (`surface.w - hero.w`), `releaseJumpFrame` variable jump height cut (`0.45` multiplier when jump key released early).
- **HAMSY (`"hamsy"` / `HAMSY_TYPE`)**:
  - AABB Size (Standing): Width = `22px`, Height = `22px` (`HAMSY_H = 22`).
  - AABB Size (Rolling / Ducking): Width = `22px`, Height = `16px` (`HAMSY_ROLL_H = 16`).
  - Tunnels: Fits strictly in nominal `26px` tunnels (`22–34px` tolerance).
  - Jump Apex: Standard safe jump apex = `59.15px` (`48.5px` strict safe jump on `50px` steps). Air Control = `16.0`.

---

## 2. Bird Anchor & Acorn Jetpack Invariants
- **Bird Anchor**:
  - No ring, no idle rope. Fixed-radius pendulum anchored at `(x, y)` when grabbed via `[E]`. Oscillating bobbing bird-anchors (`±28px`) freeze their position the exact frame Foxy grabs the perch so fixed-radius pendulum mathematics remain 100% deterministic.
- **Acorn Jetpack**:
  - Starts at `0` fuel (`acornFuel = 0`). Regrows Fuel Acorn Nuts instantly upon landing on solid ground or specialized recharge platforms. Consumed during flight (`[Enter]`), providing vertical thrust in chasm vaults and vertical shafts.

---

## 3. Solver & 60Hz Engine Parity
- **Static Solids**:
  - `plugin.getStaticSolids?(state)` (and dynamic equivalents) must be queried by `engine.ts`, `solver.ts`, `kinematics.ts`, and `boss_verifier.ts` so falling blocks, trap platforms, closed gear bridges, and polarity obstacles participate in collision and pathfinding.
- **Hero Standability & Switchbacks**:
  - Hero standability widths require `surface.w >= hero.w` (`30px` for Foxy, `22px` for Hamsy).
  - Switchback channel rules (e.g. Stage 1-5 / 1-6 fixes): Minimum channel width `>= 72px`, minimum headroom above rungs `>= 110px`, max step rise `<= 42px`, rung width `68–80px`.
- **Runway & Acceleration**:
  - Takeoff velocity `vx` is computed dynamically from actual runway clearance (`surface.w - hero.w`).

---

## 4. Kinetic Density & Split-Lane Rules (`1-4`+)
- **Dynamic Kinetics & Humane Stable-Plate Fairness Rules (`dynamic_kinetics.plugin.ts` + `fairness_judge.ts`)**:
  - Required in Act 1 (`1-4`, `1-5`, `1-6`) and Act 2 stages via live kinetic props, governed by **Playtester V3 (`TemporalPlayabilityJudge`)**:
    - **Mandatory Stable Rest Platforms ("Stable Plate Rule")**: Vertical climbs (`Δy < -80px`) MUST place permanent static stone/brass rest ledges (`w >= 96–120px`) every `1–2` jumps (`maxUnstableVerticalChain <= 1`). NEVER chain `fallingBlock -> trapPlatform` directly!
    - **100% Arrival-Phase Survival**: Every transition must be survivable from all `24` clock phases `φ ∈ [0, Period)` with real human reaction (`240ms` settle, `320ms` switchback turnaround, `400ms` post-landing solid buffer) and `0` `IMPOSSIBLE`/`BRUTAL` difficulty scores (`playtestWithHumanJitter` across `0s / 0.7s / 1.4s` offsets).
    - **Falling / Crumbling Blocks**: `idle` (solid) $\rightarrow$ `shaking` (`>= 0.95s` warning jitter) $\rightarrow$ `falling` (`0.45s` drop) $\rightarrow$ `respawning` (`1.80s` cooldown). Zero permanent softlocks.
    - **Trap Platforms**: Weight-diverter `heavy_drop` trapdoor & timed flip-traps (`onDuration >= 2.40s`, `offDuration <= 1.00s`, with `0.45s` pre-open blink telegraph).
    - **Rolling / Running Logs**: Brassy timber logs (`vx = -135..-175 px/s`, diameter `30–36px`); Hamsy `26px` floor trenches.
    - **Vertical Birds**: Hazard swoop-birds & bobbing anchor-birds.

---

## 5. Strict 1-Solution Exclusivity & Closed-Loop Zero-Teleport Verification
- **Exclusivity**:
  - Every puzzle block and boss phase requires both Foxy and Hamsy with zero cross-role bypasses (Foxy cannot fit in `26px` hamsy tunnels; Hamsy cannot trigger heavy drop weight-plates or swing heavy pendulums without anchors).
- **Universal `playtestLevelClosedLoop`**:
  - Verifies levels by driving real `PlayerInput` into `stepGame()` from spawn to `roomCompleteTimer > 0` with **zero teleports** and strict local hazard/timer awareness across all standard and Act 2 stages.
- **Act 2 Gearworks Polarity Mechanics (`polarity_gearworks.plugin.ts`)**:
  - **Foxy Magnet-Collar (`-`)**: Interacts with iron counterweights, magnetic bridges, and overhead magnet rails.
  - **Hamsy Repulsor Nozzle (`+`)**: Interacts with copper pinwheels, `26px` conduit polarity relays, and recoil hops.
