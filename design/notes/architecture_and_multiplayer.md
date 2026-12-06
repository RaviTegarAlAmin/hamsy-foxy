# Architecture & Multiplayer

> Lossless domain notes for monorepo layout, Cloudflare Workers Free-Tier Durable Objects, iOS Landscape & Room Chat UI, and Model Routing rules.

## 1. Monorepo `packages/*` Layout (Verified H1 — 2026-12-06)
- Converted via `npm workspaces` with TypeScript composite project references (`tsc -b && tsc --noEmit`).
- **Packages**:
  - `@hamsy/protocol` (`packages/protocol`): Zero-dep ES2023 WebSocket packet & `SnapshotDelta` schemas, `ChatMessage`, `sanitizeChatText`, `normalizeRoomCode`, `inputsEqual`, `extractSnapshotDelta`, `applySnapshotDelta`.
  - `@hamsy/engine` (`packages/engine`): Pure ES2023 (`lib: ["ES2023"]`, **NO DOM**). Exports canonical `HERO_KINEMATICS` (`FOXY: 30x52`, `HAMSY: 22x22`, `airControl: 4.5`), `getActiveSolids(state, who)`, `kinematics.ts`, `stepGame` (split into 8 `engine/*.ts` modules all `<= 256` LOC), `MechanicPlugin` (with pure structural `Canvas2DLike`/`OffscreenCanvasLike`), pure `content/registry.ts`, and `boss/` runtime.
  - `@hamsy/content` (`packages/content`): Imports `@hamsy/engine` only. Houses `worlds/act1_courtyard`, `worlds/act2_gearworks`, `props/dynamic_kinetics.plugin.ts`, and `register_all.ts`.
  - `@hamsy/verifier` (`packages/verifier`): Imports `@hamsy/engine` + `@hamsy/content`. Modularized `solver.ts` into 9 `<= 321` LOC modules (`surfaces.ts`, `trajectories.ts`, `trajectories_jump.ts`, `trajectories_coop.ts`, `trajectories_rope.ts`, `graph.ts`, `graph_search.ts`, `solver_verify.ts`, `solver.ts`) plus `playtester.ts`, `boss_verifier.ts`, and 8 test suites (54 tests).
  - `@hamsy/client-web` (`packages/client-web`): Browser Vite PWA (`DOM`, `Canvas2D`, `WebAudio`, `touch.ts`, `chat.ts` 332 LOC, `chat_layout.ts` 270 LOC, `net.ts` 330 LOC) + `net_chat.test.ts` & `chat_layout.test.ts` (6 tests).
  - `@hamsy/server-edge` (`packages/server-edge`): Isolated Cloudflare Worker (`wrangler.jsonc` pointing to `../client-web/dist`, `src/index.ts` 344 LOC) + `worker_room.test.ts` (4 tests).
- **Preserved Ops & Scaffolding**: `.agents/hooks*`, `scripts/{cost-trace,handoff-check}.mjs`, and `tests/context_guard_and_trace.test.ts` (5 tests) are fully retained and wired into root `npm.cmd run verify` (`12` suites / `69` tests PASS).

## 2. Cloudflare Workers & `partyserver` Realtime (Verified H2 — 2026-12-06)
- **Runtime**: Cloudflare Workers Free Tier (`packages/server-edge/wrangler.jsonc`, `packages/server-edge/src/index.ts`) with `GameRoom extends Server<Env>` (`partyserver`, `static options = { hibernate: true }`) and SQLite-backed Hibernatable WebSockets.
- **Protocol**: `@hamsy/protocol` + dual Worker routing (`/api/room/:code/ws` and `/parties/game-rooms/:code` via `routePartykitRequest`, falling back to `env.ASSETS`). Zero-idle billing (`0` active RAM when idle), `20:1` message discounting, SQLite 20-message `chat_log`, 4 msgs / 5s rate limit, 30-min alarm TTL + empty-room cleanup, `15Hz` `SnapshotDelta` sync (`state.pluginState`), and client auto-reconnect with exponential backoff + `sync_req`.
- **Storage & Test-Mode Unlock**: Zero-login (`localStorage` `SaveStore` only). During active development/testing, all registered Worlds (Act 1 & Act 2) and all Stages (`1-1`–`1-7`, `2-1`–`2-7`) are unlocked by default without requiring Boss `1-7` completion first, while root `package.json` exposes `"dev"`, `"dev:client"`, and `"cf:dry-run"` (`wrangler deploy --dry-run`).

## 3. iOS Landscape Safe-Area & Split Room Chat UI (Verified H3 — 2026-12-06)
- **PWA, Touch & Mode-Smart Co-op Camera (`renderer.ts` + `touch.ts`)**:
  - iOS landscape safe-area inset clamping with Slide D-Pad (`touch.ts`) and zero mobile control overlap.
  - **HUD-Safe Camera & Dynamic Zoom (`960×540` canvas, `TOP_HUD_SAFE_PX = 92`, `BOTTOM_SAFE_PX = 56`, `SIDE_SAFE_PX = 96`)**:
    - `solo` (`Tab`-swap): tracks active hero at `0.85` weight (guaranteed inside `[y: 108..460]`) + offscreen partner badge (`[TAB] FOXY/HAMSY`).
    - `online` (separate screens): tracks `localRole` hero at `0.85` weight + offscreen partner badge.
    - `local2p` (shared screen): frames both live heroes inside `768×392` HUD-safe box via smooth dynamic zoom (`zoom ∈ [0.68, 1.00]`), auto-fading `.hud-top` (`opacity: 0.30`) if any hero reaches `screenY < 104px`, paired with `<= 320px` vertical split-lane deck separation in stages.
- **Split Room Chat UI (`chat.ts` + `chat_layout.ts` + `index.html`)**:
  - `#room-chat-root`: Top message feed window with header (`ROOM XXXX`, opacity cycle `90% / 55% / 25%` persisted in `SaveStore`, collapse pill `—`) + `.room-chat-log`. Never contains `<form>`. Defaults to top-center (`bounds.top + 8px`), freely draggable.
  - `#room-chat-dock`: Bottom chat input dock. Placed directly between `#game-canvas` and `.footer-bar` on desktop. On mobile/iOS landscape (`pointer-events: auto`, `bottom: max(10px, env(safe-area-inset-bottom))`), clamped strictly via `ResizeObserver` + `visualViewport` inside `[dpad.right + 10px, actions.left - 10px]` with `0px` overlap across `568×320`, `667×375`, and `852×393` viewports, plus compact `[💬 Chat]` pill fallback (`availableWidth < 150px`) expanding above iOS virtual keyboard on focus.

## 4. Model ID Routing Table & Context Guard / Cost Trace / Handoff
- **Routing Table**:
  - `"gemini-4-carbon-medium"` / `carbon`: Planner & Reviewer ONLY. Never orchestrates or passes `Model: "inherit"`.
  - `"gemini-4-neon-medium"` / `neon`: Structured-effort Orchestrator for complex/cross-cutting milestones (e.g., Monorepo H1).
  - `pro` (`gemini-4-hydrogen-tiered-xhigh`): High-complexity reasoning.
  - `flash` (`gemini-4-hydrogen-tiered-high`): Moderate/Simple orchestrator + primary coding agent.
  - `flash_lite`: Mechanical subagents (file moves, barrel exports, import path rewrites).
- **Context Guard (`.agents/hooks.json` + `context-guard.mjs`)**: Enforces soft warnings, read windowing (`<= 375` lines for source files, `<= 80` lines for `transcript_full.jsonl`), blocks raw transcript shell dumps, forbids carbon `Model: "inherit"`, and gates implementation once hard token/turn limits are reached unless lossless notes (`design/notes/*.md` + `MEMORY.md`) and `handoff-check` are clean.
- **Cost Trace (`scripts/cost-trace.mjs`)**: Scans root conversations and inline subagent token/cache metrics without double-counting handoffs.
- **Handoff Check (`scripts/handoff-check.mjs`)**: Verifies `MEMORY.md` (`<= 85` lines) and `design/notes/*.md` (`<= 350` lines each) before `CreateConversation`.
