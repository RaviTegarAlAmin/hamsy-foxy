<div align="center">

<img src="game/public/home-poster.jpg" alt="Hamsy & Foxy — Hero Poster featuring Foxy, Hamsy, and Baron Corvus" width="100%" />

# Hamsy & Foxy

**A 2-Player Asymmetric Co-op 2D Puzzle-Platformer in Hi-Bit Woodland Clockwork Pixel Art**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](game/tsconfig.json)
[![Engine](https://img.shields.io/badge/Canvas_2D-60Hz_Fixed_Timestep-E67E22)](#technical-architecture)
[![Multiplayer](https://img.shields.io/badge/Cloudflare_Workers-Durable_Objects_WebSockets-F38020?logo=cloudflare&logoColor=white)](#online-2-player-co-op--live-room-chat)
[![PCG](https://img.shields.io/badge/Level_Design-Solver--Verified_2P_PCG-2ECC71)](#constructive-pcg--coupled-2-player-solver)

</div>

---

## Story & Premise

High atop his **Overgrown Brass Clockwork Estate**, the monocled **Baron Corvus** and his mechanical **Crow Sentries** have seized the **Golden Sunseed Core**. Neither hero can infiltrate the clocktower alone—only by pairing nimble rooftop acrobatics with compact brass engineering can **Foxy** and **Hamsy** crack every lock-and-key courtyard, outsmart the sentries, and reclaim the Sunseed Core.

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

## Meet the Asymmetric Duo

Every stage is built around strict **two-player interdependence**—each hero brings exclusive traversal physics, clearances, and clockwork tools.

<p align="center">
  <img src="design/concepts/canonical_pixel/character_sheet_v2.jpg" alt="Foxy (P1) & Hamsy (P2) Canonical Character & Ability Sheet" width="100%" />
</p>

| Hero | Archetype | Exclusive Abilities & Co-op Role |
| :--- | :--- | :--- |
| **Foxy (P1)** | *Sly Bipedal Woodland Rogue* | **Shadow Dash** across wide chasms · **Bird-Anchor Rope Swing** (ties his woven rope onto awake woodland birds at fixed pendulum length and pumps momentum) · **Fox Toss & Hamster Tower** (carries or launches Hamsy onto high ledges) · **Clockwork Decoy** (distracts Crow Sentries & holds heavy P1 plates) |
| **Hamsy (P2)** | *Sturdy Brass-Goggled Mechanic* | **Compact Ball Roll** through `26px` riveted copper maintenance tunnels · **Brass Hamster Wheels & Wrench Levers** (powers gear bridges, elevators & gates for Foxy) · **Acorn Nut-Jetpack** (puzzle-gated vertical burst fueled by regrowing **Fuel Acorn Nuts**—never free-flight, never softlocked) |

<p align="center">
  <img src="design/pixel/canonical_sprites_strip.png" alt="Canonical In-Game Sprite Poses for Foxy & Hamsy" width="90%" />
  <br/>
  <em>Canonical Hi-Bit sprite strip for Foxy (P1) and Hamsy (P2)</em>
</p>

### Signature Co-op Synergies
- **Tunnel-to-Bridge Bypass:** Hamsy rolls through a `26px` copper pipe underneath a sealed gate and sprints inside a **Brass Hamster Wheel** to crank extend a **Gear Bridge** for Foxy.
- **Bird-Anchor Pendulum & High Lever:** Foxy swings from an awake woodland bird perch to distract a **Mechanical Crow Sentry** with his **Clockwork Decoy**, clearing Hamsy's path to grab a **Fuel Acorn Nut** and jetpack up to a wrench lever.
- **Fox Toss & Dual Exit:** Foxy boosts Hamsy up sheer stonework via **Fox Toss**, and both heroes must reach the exit arch together to clear the stage.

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
| **Clockwork Decoy (`P1`)** | `F` or `Q` | — | — |
| **Swap Hero (Solo Mode)** | — | — | `Tab` |
| **Mute / Unmute Synth Audio** | — | — | `M` |

---

## Technical Architecture

### Online 2-Player Co-op & Live Room Chat
- **Cloudflare Workers + SQLite Durable Objects:** Each room code maps deterministically (`idFromName`) to a dedicated `CoopRoom` Durable Object using **Hibernatable WebSockets** for ultra-low-latency relay and idle hibernation.
- **15Hz Delta-Compressed Sync:** Host-authoritative entity synchronization with client-side interpolation for P2 and automatic disconnect/reconnect handling.
- **Room-Isolated Floating Live Chat:** Lightweight in-room chat strictly scoped to the **2 active players** inside a running room (zero external accounts or persistent chat logs), rendered as a **draggable, transparency-adjustable floating bubble** that stays out of the action.

### Constructive PCG & Coupled 2-Player Solver
- **Modular Content Standard:** Worlds, stages, and interactive puzzle mechanics register cleanly through typed `WorldManifest`, `StageModule`, and `MechanicPlugin` contracts (`game/src/content/`).
- **Deterministic Verification Pipeline (`game/src/pcg/`):**
  1. **Kinematic Envelope Validator:** Exact `60Hz` integration of jump heights, dash arcs, `26px` tunnel clearances, and `18px` step-up tolerances.
  2. **Coupled 2-Player Jump-Arc Dijkstra Solver (`solveCoopLevel`):** Proves every authored and procedurally assembled stage is solvable from spawn to dual-exit without teleports or impossible jumps, including regrowing **Fuel Acorn Nut** state transitions.
  3. **Zero-Teleport Headless Playtester (`game/src/playtester.ts`):** Executes full frame-by-frame physics simulations in Vitest to verify 100% completion before build/deploy.

### Zero-Dependency Engine & Audio
- Pure **TypeScript + HTML5 Canvas2D** running on a deterministic `60Hz` fixed timestep.
- Offscreen pixel-art `SpriteAtlas` baking + custom WebAudio `ProceduralAudio` synthesizer for crisp retro sound effects with zero external audio bloat.

---

## Quick Start & Development

### Prerequisites
- **Node.js 22+** (Node 24 recommended) & `npm`

### 1. Install Dependencies
```bash
npm --prefix game install
```

### 2. Run Local Vite Dev Server (Offline / Local 2P / Solo Swap)
```bash
npm --prefix game run dev
```
Open `http://localhost:5173` in your browser.

### 3. Run Local Cloudflare Multiplayer Server (WebSockets + Durable Objects)
```bash
npm --prefix game run build
npm --prefix game run cf:dev
```
Open two browser tabs at `http://localhost:8787`, click **Create Room** in Tab 1, and join with the `?room=CODE` invite URL or Room Code in Tab 2.

### 4. Typecheck, Solver Suite & Production Build
```bash
npm --prefix game run typecheck
npm --prefix game test
npm --prefix game run build
```

### 5. Deploy to Cloudflare Workers
```bash
npm --prefix game run cf:deploy
```
*(Production pushes to `main` also deploy automatically via [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).)*

---

## Repository Layout

```text
hamsy-foxy/
├── game/
│   ├── public/                 # Static assets & Hero Poster (home-poster.jpg)
│   ├── src/
│   │   ├── content/            # Modular WorldManifest, StageModules & MechanicPlugins
│   │   ├── pcg/                # Constructive PCG chunks, compiler & 2P Dijkstra solver
│   │   ├── engine.ts           # 60Hz fixed-timestep co-op physics & puzzle loop
│   │   ├── sprites.ts          # Offscreen Hi-Bit pixel SpriteAtlas renderer
│   │   ├── audio.ts            # WebAudio procedural retro SFX synthesizer
│   │   ├── net.ts              # Hibernatable WebSocket room client & 15Hz sync
│   │   └── playtester.ts       # Zero-teleport headless physics verifier
│   ├── worker/                 # Cloudflare Worker entry & CoopRoom Durable Object
│   └── tests/                  # Vitest physics, PCG solver & headless playtester suites
└── design/                     # Canonical Hi-Bit pixel art sheets, mockups & GDD specs
```
