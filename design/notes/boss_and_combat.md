# Boss & Combat Domain Notes

> Comprehensive lossless extraction of boss architecture, combat invariants, audio/visual juice, and verification protocols in *Hamsy & Foxy*.

---

## 1. Scalable Boss Standard (`X-7`, `game/src/boss/`)
- **Declarative Architecture**: Every boss encounter (`1-7`, `2-7`, etc.) is driven by a declarative `BossBlueprint` combined with reactive state in `state.pluginState.boss`.
- **Modular Directory (`game/src/boss/`)**:
  - `types.ts`: Core interfaces (`BossBlueprint`, `BossState`, `BossPhaseConfig`, `CombatAction`).
  - `fsm.ts`: Finite state machine governing phases, telegraphs, staggers, and attack cycles.
  - `contraptions.ts`: Arena-specific interactive mechanical payloads (anvils, steam wheels, belfry bells, condenser clamps).
  - `plugin.ts`: `MechanicPlugin` integration managing boss logic ticks, collision resolution, and HUD rendering.
  - `boss_verifier.ts`: Automated headless verification loop (`verifyBossEncounterHeadless`) proving boss defeat without cheats.

---

## 2. The 4-Beat Co-op Boss Formula
Neither player can damage the boss alone; the arena and co-op synergy serve as the exclusive weapon across 4 distinct beats:
1. **Beat 1 — Telegraph & Evade**: Readable `>= 0.70s` visual + WebAudio wind-up before active hitboxes. Tests asymmetric dodging (Foxy Jump / Shadow Dash i-frames vs. Hamsy `26px` sub-floor copper underpass roll).
2. **Beat 2 — Expose / Bait (Role A)**: Boss carapace/shield is immune until Role A uses a tool and arena contraption to stagger/anchor the boss (`5.5–6.0s` stagger gauge).
3. **Beat 3 — Mechanical Strike (Role B)**: While staggered, Role B triggers an exclusive mechanical payload (`Steam Overload Wheel`, `Jetpack Bell Clapper`, `Dual-Lock Condenser`) for `-1 Boss HP`.
4. **Beat 4 — Escalate & Story Reveal**: Armor sheds (progressive sprite swap), arena mutates (waking Bird-Anchors, spawning Golden Heart-Acorn pickups, summoning drones), and sequential `banterQueue` story dialogue plays.

---

## 3. Arena Combat & Health Rules (`arena_hearts`)
- **3-Heart Hit-Point System**: Boss hits deal `-1 ♥`, apply knockback, and grant `1.5s` flashing invulnerability (`invulnTimer`) with **zero jarring mid-fight checkpoint teleports**.
- **Co-op Partner Rescue ("Winded Gear-Bubble")**: Hitting `0 ♥` while the partner lives puts the downed hero in an **`8.0s` Winded Bubble**; partner touch/dash/roll revives them at `1 ♥`. If both go down or `8.0s` expires, reset cleanly to the start of the current Boss Phase (`normal`) or Phase 1 (`hard`).
- **Solo `Tab`-Swap Compatibility**: Foxy's Clockwork Decoy (`[F]`) holds P1 plates (`4.5s`) so offline `Tab`-swap players and headless verifiers can clear Phase 3 without 4 hands.

---

## 4. Physics, Steering & Trajectory Invariants
- **Spring-Damped Steering**: Boss movement utilizes smooth spring-damping and sinusoidal hover bobs to eliminate jittery movement.
- **`stagger_fall` Parabolic Arc (`0.28–0.40s`)**: Staggered bosses fall via a smooth parabolic arc onto contraption pads—completely eliminating teleports and Phase 2 `tunnel_roof` burial.
- **`getArenaFloorY` Invariant**: Floor detection correctly includes `tunnel_roof` (e.g. top `y = 660` for Act 1 Courtyard sub-floors) so bosses never sink below valid decks.
- **Reticle & Spatial Lock**: `0.25s` reticle pre-dive lock (`diveSpeed = 520 px/s`) requiring real spatial overlap with decoys/anvils.

---

## 5. Audio-Visual Juice & UI
- **Sprite & Animation Pipeline**: 4 pose frames per armor state (`hover_1`, `hover_2`, `dive_attack`, `staggered`) + hit flash + armor-shard burst + collapsed defeat sprite.
- **Camera Weighting**: Boss contributes `0.35` weight to `computeCameraTarget`, ensuring both players and the boss remain in frame without Boss HUD overlap (`y = 310`).
- **Hitstop & Feedback**: `80ms` hitstop on weapon strikes, player i-frame visual blinking, and distinct WebAudio boss sound effects.
- **Physical Contraption Links**: Visually rendered overhead clamp-anvils, steam pipes, split belfry balconies with swinging bronze bell clappers, and Tesla cable arcs.
- **Protected Banter Channel**: Dedicated `"boss"` banter queue priority that prevents general prop banter from interrupting critical story beats.

---

## 6. Boss Verifier V2 Invariants (`boss_verifier.ts`)
- **Strict Verification Rules**:
  - `<= 28px` frame-to-frame position delta.
  - `0` solid AABB overlaps / wall/floor burials.
  - `<= 15` offscreen frames allowed.
  - `verifyBossEncounterHeadless` must complete the encounter from start to defeat with non-teleporting movement and `>= 1` heart clear.

---

## 7. Planned Boss Specifications (`1-7` & `2-7`)
- **Stage `1-7` (*The Courtyard Belfry* — *Automaton Corvus Mk. I*)**:
  - 3 Phases: *Aristocratic Façade* (`3 -> 2 HP`), *Cracked Porcelain* (`2 -> 1 HP`), *Overclocked Mainspring* (`1 -> 0 HP`).
  - Mechanics: Anvil bait-pads, steam override wheels, rafter bird anchors, belfry resonance bell clappers, condenser clamps.
  - Cliffhanger: Fake glass Sunseed bulb, gramophone broadcast revealing the REAL Baron Corvus in Grand Gearworks.
- **Stage `2-7` (*Grand Gearworks* — *Dynamo Leviathan*)**:
  - 3 Phases leveraging Act 2 Polarities (Magnet-Collar `-` & Repulsor Nozzle `+`), rotating gear decks, and steam-piston counterweight traps.
