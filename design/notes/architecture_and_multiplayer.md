# Architecture & Multiplayer

> Lossless domain notes for monorepo layout, Cloudflare Workers Free-Tier Durable Objects, iOS Landscape & Room Chat UI, and Model Routing rules.

## 1. Monorepo `packages/*` Layout
- Converted via `npm workspaces` with TypeScript composite project references (`tsc -b`).
- **Packages** (every file strictly `<= 350` LOC):
  - `@hamsy/protocol`: Zero-dep ES2023 WebSocket packet & `SnapshotDelta` schemas shared 1:1 by client & worker.
  - `@hamsy/engine`: Pure ES2023 (`lib: ["ES2023"]`, **NO DOM**). Exports canonical `HERO_KINEMATICS` (`FOXY: 30x52`, `HAMSY: 22x22`, `airControl: 4.5`), `getActiveSolids(state)`, `stepGame`, `MechanicPlugin`, and `boss/` runtime.
  - `@hamsy/content`: Imports `@hamsy/engine` types only. Houses worlds (`act1_courtyard`, `act2_gearworks`) and `props/*.plugin.ts`.
  - `@hamsy/verifier`: Imports `@hamsy/engine` + `@hamsy/content`. Modularized solver into `surfaces.ts`, `trajectories.ts`, `graph.ts`, `playtester.ts`, and `boss_verifier.ts`.
  - `@hamsy/client-web`: Browser Vite PWA (`DOM`, `Canvas2D`, `WebAudio`, `touch.ts`, `chat.ts`, `net.ts`).
  - `@hamsy/server-edge`: Isolated Cloudflare Worker package (`wrangler.jsonc`, worker tests).
- **Preserved Ops & Scaffolding**: `.agents/hooks*`, `scripts/{cost-trace,handoff-check}.mjs`, and `tests/context_guard_and_trace.test.ts` are fully retained and wired into root `npm.cmd run verify` when deleting legacy `agent/` + `@langchain/*`.

## 2. Cloudflare Workers & `partyserver` Realtime
- **Runtime**: Cloudflare Workers Free Tier (`game/wrangler.jsonc`, `game/worker/index.ts`) with SQLite `GameRoom` Durable Object and Hibernatable WebSockets.
- **Protocol**: `partyserver` + `@hamsy/protocol` providing zero-idle billing (`0` active RAM when idle), `20:1` message discounting, SQLite 20-message room chat history, and `15Hz` `SnapshotDelta` synchronization (including `state.pluginState`).
- **Storage**: Zero-login (`localStorage` `SaveStore` only).

## 3. iOS Landscape Safe-Area & Split Room Chat UI
- **PWA & Touch**: iOS landscape safe-area inset clamping with Slide D-Pad (`touch.ts`) and zero mobile control overlap.
- **Split Room Chat UI (`chat.ts`)**:
  - `#room-chat-root`: Top message feed window with header (`ROOM XXXX`, opacity control `90%/55%/25%` in `SaveStore`, collapse pill). Draggable, independent of input.
  - `#room-chat-dock`: Bottom chat input dock. Placed between `#game-canvas` and `.footer-bar` on desktop. On mobile/iOS landscape, bounded strictly via `ResizeObserver` + `visualViewport` inside `[dpad.right + 10px, actions.left - 10px]` with `0px` mobile control overlap.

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
