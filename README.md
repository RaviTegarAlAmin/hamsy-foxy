<div align="center">

<img src="packages/client-web/public/home-poster.jpg" alt="Hamsy & Foxy — Hero Poster featuring Foxy, Hamsy, and Baron Corvus" width="100%" />

# Hamsy & Foxy

**A 2-Player Asymmetric Co-op 2D Puzzle-Platformer in Hi-Bit Woodland Clockwork Pixel Art**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](tsconfig.json)
[![Engine](https://img.shields.io/badge/Canvas_2D-60Hz_Fixed_Timestep-E67E22)](#technical-architecture)
[![Multiplayer](https://img.shields.io/badge/Cloudflare_Workers-Durable_Objects_WebSockets-F38020?logo=cloudflare&logoColor=white)](#online-2-player-co-op--live-room-chat)
[![PCG](https://img.shields.io/badge/Level_Design-Solver--Verified_2P_PCG-2ECC71)](#verification--coupled-2-player-solver)

</div>

---

## Story & Premise

High atop his **Overgrown Brass Clockwork Estate**, the monocled **Baron Corvus** and his mechanical **Crow Sentries** have seized the **Golden Sunseed Core**. Neither hero can infiltrate the estate alone—only by pairing nimble rooftop acrobatics with compact brass engineering can **Foxy** and **Hamsy** crack every lock-and-key courtyard, master the Polarity Gearworks, outsmart the sentries, and reclaim the Sunseed Core.

<table>
  <tr>
    <td width="72%" valign="middle">
      <img src="design/concepts/canonical_pixel/world_mockup_v3.jpg" alt="In-game Hi-Bit Pixel Art Mockup — Overgrown Clockwork Courtyard" width="100%" />
      <p align="center"><em>Overgrown Clockwork Courtyard — Brass Gear Bridges, 26px Riveted Tunnels, Crow Sentries &amp; Acorn Nut-Jetpack verticality</em></p>
    </td>
    <td width="28%" valign="middle" align="center">
      <img src="design/pixel/villain_baron_corvus.png" alt="Baron Corvus Pixel Portrait" width="85%" />
      <p align="center"><strong>Baron Corvus</strong><br/><em>Lord of the Clockwork Roost</em></p>
    </td>
  </tr>
</table>

---

## Campaign Summary (Act 1 – Act 2)

- **Act 1 — Overgrown Clockwork Courtyard (`1-1` to `1-7`):**
  - Introduces the asymmetric co-op toolset across 6 handcrafted & solver-verified stages: `26px` riveted copper tunnels, Brass Hamster Wheels & Gear Bridges, Bird-Anchor Rope Swings, Fox Toss, Clockwork Decoys, Mechanical Crow Sentries, and Fuel Acorn Nut-Jetpack verticality.
  - **Act 1-7 Boss — Baron Corvus:** 3-phase co-op boss fight (Gilded Aristocrat → Cracked Porcelain → Exposed Brass Skeleton) enforcing strict 2-player Expose + Strike contraptions.
- **Act 2 — The Grand Gearworks (`2-1` to `2-7`):**
  - Introduces **Polarity Gearworks** mechanics: Foxy's **Magnet Tether (`Q`)**, Hamsy's **Repulsor Pulse (`O`)**, **Reversible Conveyor Belts**, **Overhead Magnet Rails**, **Polarity Relays & Pinwheels**, and **Magnet Counterweights** across 6 escalating co-op stages.
  - **Act 2-7 Boss — The Foundry Colossus:** 3-phase industrial dreadnought boss with bespoke visual & movement modes:
    1. *Phase 1 — Tread-Crusher Furnace:* Grounded brass chassis sweeping the foundry floor with steam-vent telegraphs & decoy-baited Anvil Pad exposure.
    2. *Phase 2 — Ceiling-Rail Slag Crawler:* Inverted crawler clamped onto the upper foundry gantry rail, raining slag/sparks while Foxy swings the Rafter Bird Counterweight and Hamsy Jetpacks to the Foundry Breaker.
    3. *Phase 3 — Twin-Pincer Boiler Siege:* Split twin-pincer boiler core with accelerated telegraphs, Condenser Plate grounding, and final boiler overload.

---

## Meet the Asymmetric Duo

Every stage is built around strict **two-player interdependence**—each hero brings exclusive traversal physics, clearances, and clockwork tools.

<p align="center">
  <img src="design/concepts/canonical_pixel/character_sheet_v2.jpg" alt="Foxy (P1) & Hamsy (P2) Canonical Character & Ability Sheet" width="100%" />
</p>

| Hero | Archetype | Exclusive Abilities & Co-op Role |
| :--- | :--- | :--- |
| **Foxy (P1)** | *Sly Bipedal Woodland Rogue* | **Shadow Dash** across wide chasms · **Bird-Anchor Rope Swing** (ties his woven rope onto awake woodland birds at fixed pendulum length and pumps momentum) · **Fox Toss & Hamster Tower** · **Clockwork Decoy (`F`)** · **Magnet Tether (`Q`, Act 2)** for polarity relays & overhead magnet rails |
| **Hamsy (P2)** | *Sturdy Brass-Goggled Mechanic* | **Compact Ball Roll** through `26px` riveted copper maintenance tunnels · **Brass Hamster Wheels & Wrench Levers** · **Acorn Nut-Jetpack** (puzzle-gated vertical burst fueled by regrowing **Fuel Acorn Nuts**) · **Repulsor Pulse (`O`, Act 2)** for `+` polarity relays & magnet blocks |

<p align="center">
  <img src="design/pixel/canonical_sprites_strip.png" alt="Canonical In-Game Sprite Poses for Foxy & Hamsy" width="90%" />
  <br/>
  <em>Canonical Hi-Bit sprite strip for Foxy (P1) and Hamsy (P2)</em>
</p>

---

## Play Modes & Controls

- **Online 2-Player Co-op:** Instant `4–8` character Room Codes & shareable `?room=CODE` invite links—zero login required.
- **Local 2-Player Co-op:** Shared keyboard on a single screen (`P1` + `P2`).
- **Solo Swap Mode:** Press `Tab` at any time offline to swap active control between Foxy and Hamsy for solo puzzle solving.
- **Mobile & iOS Landscape Touch Controls:** Strict landscape viewport lock on phones/tablets with a responsive **thumb slide-over D-Pad**, dedicated action buttons, and PWA fullscreen support.

### Desktop Keyboard Controls

| Action | Foxy (`P1`) | Hamsy (`P2`) | Solo / Global |
| :--- | :---: | :---: | :---: |
| **Move / Swing Pump** | `A` / `D` | `←` / `→` (or `J` / `L`) | Active hero keys |
| **Jump** | `W` or `Space` | `↑` or `I` | — |
| **Crouch / Ball Roll (`26px` Tunnels)** | `S` | `↓` or `K` | — |
| **Primary Ability** *(Dash / Nut-Jetpack)* | `Left Shift` | `Enter` | — |
| **Interact / Co-op Tool** *(Bird Rope, Toss, Wheel, Lever)* | `E` | `/` or `Enter` | — |
| **Clockwork Decoy / Polarity Tool** | `F` (Decoy) / `Q` (Magnet) | `O` (Repulsor+) | — |
| **Swap Hero (Solo Mode)** | — | — | `Tab` |
| **Mute / Unmute Synth Audio** | — | — | `M` |

---

## Technical Architecture

### npm Workspaces Monorepo (`packages/*`)
- **`packages/protocol` (`@hamsy/protocol`):** Typed WebSocket message schemas and `15Hz` delta-compressed snapshot sync (`extractSnapshotDelta` / `applySnapshotDelta`).
- **`packages/engine` (`@hamsy/engine`):** Zero-dependency `60Hz` fixed-timestep physics engine, Co-op Camera2D, `MechanicPlugin` registry, and Boss Engine V2 FSM (`state.pluginState.boss`).
- **`packages/content` (`@hamsy/content`):** World manifests, stage modules (`1-1`..`1-7`, `2-1`..`2-7`), boss blueprints (*Baron Corvus*, *The Foundry Colossus*), and Polarity Gearworks plugin.
- **`packages/verifier` (`@hamsy/verifier`):** Constructive PCG compiler, coupled 2-player Dijkstra solver (`solveCoopLevel`), zero-teleport headless playtester, boss verifier, hurdle fuzzing, and camera/fairness gates.
- **`packages/client-web` (`@hamsy/client-web`):** Vite + TypeScript Canvas2D renderer, offscreen Hi-Bit `SpriteAtlas`, WebAudio procedural synth, touch controls, and room-isolated floating live chat.
- **`packages/server-edge` (`@hamsy/server-edge`):** Cloudflare Workers + SQLite Durable Objects (`CoopRoom`) with Hibernatable WebSockets.

### Online 2-Player Co-op & Live Room Chat
- **Cloudflare Workers + SQLite Durable Objects:** Each room code maps deterministically (`idFromName`) to a dedicated `CoopRoom` Durable Object using **Hibernatable WebSockets** for low-latency relay and idle hibernation.
- **15Hz Delta-Compressed Sync:** Host-authoritative entity synchronization with client-side interpolation for P2 and automatic disconnect/reconnect handling.
- **Room-Isolated Floating Live Chat:** Scoped strictly to the 2 active players inside a running room, rendered as a draggable, transparency-adjustable floating bubble.

### Verification & Coupled 2-Player Solver
1. **Kinematic Envelope Validator:** Exact `60Hz` integration of jump heights, dash arcs, `26px` tunnel clearances, and `18px` step-up tolerances.
2. **Coupled 2-Player Jump-Arc Dijkstra Solver (`solveCoopLevel`):** Proves every authored and procedurally assembled stage is solvable from spawn to dual-exit without teleports or softlocks.
3. **Zero-Teleport Headless Playtester & Boss Verifier (`packages/verifier`):** Executes full frame-by-frame physics simulations, solo-gate checks, camera/HUD safety gates, and hurdle fuzzing in Vitest.

---

## Quick Start & Development

### Prerequisites
- **Node.js 22+** (Node 24 recommended) & `npm`

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Local Vite Client Dev Server (Offline / Local 2P / Solo Swap)
```bash
npm run dev:client
```
Open `http://localhost:5173` in your browser.

### 3. Run Local Cloudflare Multiplayer Server (WebSockets + Durable Objects)
```bash
npm run build
npm run dev
```
Open two browser tabs at `http://localhost:8787`, click **Create Room** in Tab 1, and join with the `?room=CODE` invite URL or Room Code in Tab 2.

### 4. Full Verification Gate (Typecheck + Tests + Build + Wrangler Dry-Run)
```bash
npm run verify
```
Or run individual scripts:
```bash
npm run typecheck    # TypeScript project references & strict check
npm test             # Full Vitest suite (solver, playtester, boss verifier, fuzz & camera gates)
npm run build        # Production client bundle (@hamsy/client-web)
npm run cf:dry-run   # Cloudflare Worker dry-run bundle check (@hamsy/server-edge)
```

### 5. Deploy to Staging / Production
```bash
npm run deploy:staging
```
*(Production pushes to `main` deploy via [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).)*

---

## Repository Layout

```text
hamsy-foxy/
├── packages/
│   ├── protocol/               # @hamsy/protocol — WebSocket protocol & 15Hz delta sync
│   ├── engine/                 # @hamsy/engine — 60Hz co-op physics, Camera2D & Boss Engine V2
│   ├── content/                # @hamsy/content — Act 1 & Act 2 worlds, stages, bosses & plugins
│   ├── verifier/               # @hamsy/verifier — PCG solver, headless playtester, boss & fairness suites
│   ├── client-web/             # @hamsy/client-web — Vite app, Canvas2D renderer, SpriteAtlas, synth audio
│   └── server-edge/            # @hamsy/server-edge — Cloudflare Worker & CoopRoom Durable Object
├── scripts/                    # Cost trace & handoff verification helpers
└── design/                     # Canonical Hi-Bit pixel art sheets, mockups & GDD specs
```
