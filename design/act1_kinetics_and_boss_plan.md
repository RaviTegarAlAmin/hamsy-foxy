# Milestone D2 & Milestone E Specification
## Act 1 Kinetic Stage Overhaul (`1-4`–`1-6`) + Scalable Boss Engine & Stage `1-7`

---

## Part 1 — Milestone D2: Review & Overhaul of Stages `1-4`, `1-5`, and `1-6`

### Playtest Review Diagnosis (Why Current `1-4`–`1-6` Feel Too Empty & Boring)
1. **Static Geometry Only:** Current `1-4`, `1-5`, and `1-6` stitch together static PCG blocks (`fox_toss_vent`, `dash_plate_bridge`, `bird_rope_chasm`, `acorn_jetpack_vault`) plus bare timber ladder rungs in `1-5`/`1-6`. Nothing rolls, crumbles, flips, or swoops vertically.
2. **Brief, Shallow Co-op Separation:** Foxy and Hamsy stand side-by-side 90% of the time and only split for `~180px` (`2–3s`) inside short copper vents instead of navigating sustained parallel upper/lower gauntlets.

### 1.1 Scalable Kinetic Props & Hazards Plugin (`game/src/props/dynamic_kinetics.plugin.ts`)
Implement a single modular `MechanicPlugin` (`id: "dynamic_kinetics"`) reading `LevelDef.pluginProps.kinetics` $\rightarrow$ `state.pluginState.kinetics` (auto-cloned by `createLevelStateFromDef` and **auto-synced at `15Hz` over Cloudflare WebSockets** via `SnapshotDelta` with zero custom packet code):

1. **Rolling / Running Logs (`rollingLogs: RollingLogSpawner[]`):**
   - Heavy woodland timber logs banded in riveted brass rolling briskly along decks/aqueducts (`vx = -135..-175 px/s`, `diameter = 30–36px`, deterministic spawn interval `2.6–3.4s` over `[spawnX -> despawnX]`).
   - **Asymmetric Counterplay:** Foxy leaps or **Shadow-Dashes (`dashTimer > 0`)** cleanly past them; Hamsy ducks/rolls (`HAMSY_ROLL_H = 16`) into **recessed `26px` floor trenches/notches** as the log thunders harmlessly overhead!
2. **Vertically Moving Birds (`verticalBirds: VerticalBirdSpec[]`):**
   - **Clockwork Swoop-Birds (`kind: "hazard"`):** Patrol vertically on deterministic sine waves (`y = baseY + Math.sin(t * freq + phase) * amp`, `amp = 55–110px`) inside chasm gaps and vertical tower shafts—turning empty jumps and switchback climbs into active timing puzzles. Distractible briefly (`2.5s` hover pause) if Foxy drops a **Clockwork Decoy** nearby.
   - **Bobbing Woodland Bird-Anchors (`kind: "anchor_bob"`):** Gently oscillates an unlocked `BirdRope` perch vertically (`±28px`) *only while `swingRopeId !== rope.id`* (locks anchor `(x, y)` the instant Foxy grabs `[E]` so fixed-radius pendulum physics remain 100% invariant!).
3. **Falling / Crumbling Blocks (`fallingBlocks: FallingBlockSpec[]`):**
   - Cracked mossy-stone / rotten-timber ledges (`w = 48–84px, h = 16px`) wired into `engine.ts` active solids (via a clean `getPluginSolids?(state): Rect[]` hook on `MechanicPlugin`!).
   - **Deterministic Cycle:** `"idle"` (solid) $\rightarrow$ player lands on top $\rightarrow$ `"shaking"` (`0.50s` warning jitter + dust particles, still solid so running/jumping across never snags!) $\rightarrow$ `"falling"` (`0.45s` drop + non-solid) $\rightarrow$ `"respawning"` (`2.20s` cooldown, then pops back `"idle"` so **zero permanent softlocks**!).
4. **Trap Platforms & Long Co-op Divider Decks (`trapPlatforms: TrapPlatformSpec[]`):**
   - **Weight-Triggered Diverter Trapdoor (`kind: "heavy_drop"`):** Supports lightweight Hamsy (`HAMSY_H = 22`) cleanly so Hamsy runs straight across onto the **Upper Catwalk**, **but** snaps open (`0.18s` clank!) under heavier Foxy (`FOXY_H = 52`), dropping Foxy safely into a **Lower Sluiceway / Under-Deck** and **physically dividing Hamsy and Foxy for `850–1,350px` (`25–45 seconds`)**!
   - **Timed Hinged Flip-Trap (`kind: "timed_flip"`):** Rhythmic `2.4s` solid / `1.2s` open brass grate over hazards (`0.5s` amber telegraph blink before flipping).

### 1.2 Per-Stage Overhaul Targets (`1-4`, `1-5`, `1-6`)
Every revamped stage must retain `solveCoopLevel` + headless verification while adding dense kinetic action and **at least one sustained `850–1,350px` Long Split-Lane Separation Gauntlet**:

| Stage | Dimensions | Required Kinetic Hazards & Long Split-Lane Upgrade |
| :--- | :--- | :--- |
| **`1-4` Clockwork Aqueduct** | `3,800–4,200 × 760` | • **950px Dual-Deck Split Aqueduct:** A `heavy_drop` **Trap Platform** drops **Foxy** into the Lower Flooded Sluiceway (dodging **Rolling Timber Logs** and Crow spotlights) while **Hamsy** stays high on the Upper Pipe Catwalk crossing **Falling Blocks**.<br/>• **Cross-Lane Interdependence:** Hamsy cranks 2 overhead Sluice Valves to raise blast-shields / bridges for Foxy below; Foxy hits a lower P1 Plate to open Hamsy's upper Brass Gate before they reunite at Checkpoint 3.<br/>• **Vertical Swoop-Birds** + **Bobbing Bird-Anchor** over the aqueduct chasm. |
| **`1-5` Grand Belfry Ascent** | `3,000–3,400 × 1,360` | • **Living Vertical Belfry Shafts:** Replace bare static ladder rungs with alternating **Falling Timber Rungs**, **Timed Flip-Traps**, and **Vertically Patrolling Swoop-Birds** guarding the ascent lanes.<br/>• **850px Vertical Split-Column Climb:** Left Outer Buttress (Foxy climbing via Bird-Anchors + Dash ledges) vs. Right Inner Gear-Flue (Hamsy climbing via `26px` zig-zag vents + **Fuel Acorn Nut-Jetpack** shafts + Falling Blocks), trading cross-wall gate unlocks on each floor! |
| **`1-6` Corvus Sky-Dock Escape** | `3,800–4,200 × 1,320` | • **Rolling Cargo Logs** barreling down the Sky-Dock loading deck (with `26px` Hamsy floor notches).<br/>• **1,200px Split Sky-Dock Finale:** Trapdoor separates Foxy onto the Lower Hull Gantry (Crow Sentries + Rolling Logs + Bird-Rope chasm) and Hamsy onto the Upper Rigging Catwalk (Falling Mooring Planks + Vertical Swoop-Birds + Acorn Jetpack Vault) before converging at the Belfry Gatehouse arch leading directly into **`1-7`**! |

---

## Part 2 — Milestone E: Scalable Co-op Boss Engine (`game/src/boss/`) & Stage `1-7`

### 2.1 The 4-Beat 2D Co-op Platformer Boss Formula
Every boss in *Hamsy & Foxy* (`1-7`, `2-7`, `3-7`, `4-7`, `5-7`) uses **the Arena & Co-op Synergy as the Weapon** so **neither player can damage the boss alone**:
1. **Beat 1 — Telegraph & Evade:** Readable `>= 0.70s` visual + WebAudio wind-up before active hitboxes; tests asymmetric dodging (Foxy Jump / `Shadow Dash` i-frames vs. Hamsy `26px` Sub-Floor Copper Underpass Roll).
2. **Beat 2 — Expose / Bait (Role A):** Boss carapace/shield is immune until Role A uses a tool + Arena Contraption to stagger/anchor the boss (`5.5–6.0s` stagger gauge).
3. **Beat 3 — Mechanical Strike (Role B):** While staggered, Role B triggers an exclusive mechanical payload (`Steam Overload Wheel`, `Jetpack Bell Clapper`, `Dual-Lock Condenser`) for `-1 Boss HP`.
4. **Beat 4 — Escalate & Story Reveal:** Armor sheds (progressive sprite swap), arena mutates (waking Bird-Anchors, dropping `1` Golden Heart-Acorn heal pickup, summoning drones), and sequential `banterQueue` story dialogue plays.

### 2.2 Special Boss Arena Combat Rules (`stageKind: "boss"`)
- **3-Heart Hit-Point Combat (`arena_hearts`):** Boss hits deal `-1 ♥`, apply knockback, and grant `1.5s` flashing invulnerability (`invulnTimer`)—**no jarring mid-fight checkpoint teleports**.
- **Co-op Partner Rescue ("Winded Gear-Bubble"):** Hitting `0 ♥` while the partner lives puts the downed hero in an **`8.0s` Winded Bubble**; partner touch/dash/roll revives them at `1 ♥`. If *both* go down (or `8.0s` expires), reset cleanly to the **start of the current Boss Phase** (`normal` difficulty) or **Phase 1** (`hard`).
- **Solo `Tab`-Swap Compatibility:** Foxy's **Clockwork Decoy (`[F]`)** holds P1 plates (`4.5s`) so offline `Tab`-swap players and headless verifiers can clear Phase 3 without needing 4 hands.

### 2.3 Stage `1-7`: *The Courtyard Belfry* — **"Automaton Corvus Mk. I (The Brass Doppelgänger)"**
- **Arena (`1,440 × 760px` Courtyard Gatehouse Theatre):**
  - Main Floor (`y = 660`) with Left/Right **Anvil Bait-Pads** + Central **Sunseed Condenser Clamp**.
  - Sub-Floor **`26px` Riveted Copper Underpass** (`y = 688–714`, Hamsy-only shelter + recessed **Steam Overload Wheel**).
  - Left/Right Mid-Tier Balconies (`y = 500`) with regrowing **Fuel Acorn Nuts**.
  - Upper Belfry Rafters (`y = 330`) with **Woodland Bird Perches** + Central **Belfry Resonance Bell & Wrench Lever**.
  - Sealed right-side **Grand Gearworks Portcullis (`boss-exit-seal`)** guarding the Twin-Key Exit Arch.
- **3 Phases & Storyline Progression:**
  1. **Intro Lock-In:** HUD shows **`BARON CORVUS — LORD OF THE ESTATE [♦ ♦ ♦]`**. Foxy demands the Sunseed Core & Tail-Locket; Hamsy notices Corvus *clicks* and smells like axle grease.
  2. **Phase 1 (`3 -> 2 HP`, *Aristocratic Façade*):** Attacks with *Tin-Feather Radial Volley* + *Monocle Searchlight Dive*. **Combo:** Foxy drops **Clockwork Decoy `[F]`** on an **Anvil Bait-Pad** $\rightarrow$ boss dive-slams & wedges its Brass Staff (`5.5s` stagger) $\rightarrow$ Hamsy rolls through `26px` Copper Underpass & cranks **Sub-Floor Steam Overload Wheel** (`-1 HP`).
  3. **Phase 2 (`2 -> 1 HP`, *Cracked Porcelain*):** Monocle & beak crack open revealing brass gears! HUD glitches & rewrites to **`AUTOMATON CORVUS MK. I — BRASS DOPPELGÄNGER [♦ ♦ ◇]`**. Adds *Rolling Saw-Gear Floor Waves* (Foxy dashes / Hamsy ducks in `26px` underpass) while hovering in a resonance shield. **Combo:** Foxy leaps & swings on **Rafter Bird-Anchor `[E]`** through the **Bell Counterweight Latch** (`6.0s` stagger) $\rightarrow$ Hamsy grabs **Fuel Acorn Nut** & **Jetpacks `[Enter]`** to the **Belfry Clapper Lever**, ringing the giant bell (`CLANG! -1 HP`).
  4. **Phase 3 (`1 -> 0 HP`, *Overclocked Mainspring*):** Cloak burns off exposing full brass skeleton + fake filament-bulb chest core (`1.35×` speed + Wind-Up Crow Drone + Dual Shockwaves). **Combo:** Foxy lures boss onto **Central Condenser Pad** & holds **P1 Grounding Plate** (or plants Decoy `[F]`) clamping its iron boots $\rightarrow$ Hamsy grabs **Fuel Acorn Nut**, **Jetpacks** to **Upper Condenser Wheel**, and fires the **Twin-Key Brass Clamp** (`FINAL BLOW!`).
  5. **Defeat & Act 2 Cliffhanger Twist:** Mainspring pops out (`BOING-CLANG!`), fake glass Sunseed bulb dies, and a hidden chest **Gramophone** broadcasts the **REAL Baron Corvus** laughing from high inside the mountain **Grand Gearworks** (*"You bested my gatehouse scarecrow—built from spare toaster gears!"*). Both heroes realize they are still miles away from the real Corvus. `boss-exit-seal` opens (`+5` Bonus Sunseeds), and Stage Select reveals a locked **Act 2: Grand Gearworks (Coming Soon)** world teaser card (`unlockRule: { type: "stage_clear", stageId: "act1-7" }`).

---

## Part 3 — Scalable Module Map & Mandatory Verification (`npm.cmd run verify`)

### New / Updated Files
- **Core Seams (Surgical):**
  - `game/src/props/plugin.ts`: Add optional `getSolids?(state: GameState): Rect[]`, `renderHud?(ctx, state, sprites, t)`, and `onPlayerHazardHit?(state, who, reason): boolean` to `MechanicPlugin`.
  - `game/src/content/schema.ts`: Add `stageKind?: "standard" | "boss" | "miniboss"` on `StageModule`.
  - `game/src/engine.ts` & `game/src/renderer.ts`: Wire `plugin.getSolids`, `plugin.onPlayerHazardHit`, `plugin.renderHud`, and sequential `state.banterQueue` playback.
- **Kinetic Stage Props (`Milestone D2`):**
  - `game/src/props/dynamic_kinetics.plugin.ts` (Rolling Logs, Vertical Birds, Falling Blocks, Trap Platforms) + solver edge support for falling/timed platforms.
  - Revamped `game/src/content/worlds/act1_courtyard/stages/1-{4,5,6}.stage.ts`.
- **Scalable Boss Engine & Act 1 Boss (`Milestone E`):**
  - `game/src/boss/{types,contraptions,fsm,plugin,registry,boss_verifier}.ts`
  - `game/src/content/worlds/act1_courtyard/bosses/corvus_doppelganger.boss.ts`
  - `game/src/content/worlds/act1_courtyard/stages/1-7.stage.ts` + register `"act1-7"` in `world.manifest.ts` & `registry.ts` + add locked `world_2_gearworks` teaser manifest.
- **Automated Tests (`0` LLM Tokens):**
  - `game/tests/dynamic_kinetics.test.ts`: Verifies Rolling Log `26px` Hamsy shelter, Falling Block `idle -> shake -> fall -> respawn` cycle, `heavy_drop` Foxy-only trapdoor separation, Vertical Bird sine motion, and `SnapshotDelta` sync.
  - `game/tests/boss_act1.test.ts`: Proves strict 2P boss exclusivity (Foxy solo = `0` damage, Hamsy solo = `0` expose), Winded Bubble partner tag-revive, Solo `Tab`-Swap Decoy Phase 3 completion, and full 3-phase `verifyBossEncounterHeadless` victory + `boss-exit-seal` unlock.
  - `game/tests/content_registry.test.ts`: Verifies all **7** Act 1 stages (`act1-1`..`act1-7`) pass validation & solver gates.
