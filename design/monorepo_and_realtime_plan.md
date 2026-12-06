# Milestone H1 & H2 — Standardized Monorepo, Zero-API-Key Automation & PartyServer Plan

## Verified Decisions
1. **Zero-API-Key Native Automation Only**:
   - **Do NOT install `google-antigravity` Python SDK**. Stay 100% on Antigravity's built-in `run_workflow` (`workflows/*.py`) + `ConversationService`, which run on the logged-in Antigravity account with zero API keys.
   - **Remove Legacy `agent/` Folder**: Delete `agent/*.ts`, `tests/orchestrator.test.ts`, `.env.example`, and `@langchain/*` root dependencies (which required paid `GEMINI_API_KEY`).
2. **Cloudflare Free-Tier Realtime (Option 1 Locked In)**:
   - Keep native Cloudflare Free-Tier Durable Objects (`Hibernatable WebSockets` + `SQLite`) and add **`partyserver`** + shared **`@hamsy/protocol`** across client and worker. Park WebRTC unless real connectivity issues arise later.
3. **UI Element Tier ↔ Tool/API Alias Routing**:
   - **Carbon** (UI only) = **Planner & Final Reviewer ONLY** (never orchestrator, never `"inherit"`).
   - **Neon** (`model: "pro"`) = **Thin Separate-Session Orchestrator** for cross-cutting architectural milestones.
   - **Flash** (`model: "flash"`) = **Moderate Orchestrator** + **Primary Coding Subagent** (module splits, plugins, tests).
   - **Hydrogen** (`model: "flash_lite"`) = **Mechanical / High-Volume Subagent** (file moves, barrel exports, import path rewrites, `package.json`/`tsconfig.json` scaffolding).

---

## Milestone H1 — `npm workspaces` Monorepo & `<= 350` LOC Guardrails
Convert the flat repo into isolated npm workspaces with `tsc -b` composite project references and `@biomejs/biome` + max-lines (`<= 350` LOC/file) + import-boundary checks:

- `packages/protocol` (`@hamsy/protocol`): Zero-dep ES2023 WebSocket packet & `SnapshotDelta` schemas shared 1:1 by client & worker.
- `packages/engine` (`@hamsy/engine`): Pure ES2023 (`lib: ["ES2023"]`, **NO `"DOM"`**). Exports single canonical `HERO_KINEMATICS` (`FOXY_H`, `airControl: 4.5`), `getActiveSolids(state)`, `stepGame`, `MechanicPlugin`, and `boss/` runtime (`<= 350` LOC per file).
- `packages/content` (`@hamsy/content`): Imports `@hamsy/engine` types only. Houses `worlds/act1_courtyard`, `worlds/act2_gearworks`, and `props/*.plugin.ts`.
- `packages/verifier` (`@hamsy/verifier`): Imports `@hamsy/engine` + `@hamsy/content` (consuming the exact `HERO_KINEMATICS` & `getActiveSolids` from `@hamsy/engine`). Splits `solver.ts` (`2,080+` LOC) into `< 350` LOC modules: `surfaces.ts`, `trajectories.ts`, `graph.ts`, `playtester.ts`, and `boss_verifier.ts`.
- `packages/client-web` (`@hamsy/client-web`): Browser Vite PWA (`DOM`, `Canvas2D`, `WebAudio`, `touch.ts`, `chat.ts`, `net.ts`).
- `packages/server-edge` (`@hamsy/server-edge`): Isolated Cloudflare Worker package (`package.json`, `tsconfig.json`, `wrangler.jsonc`, worker tests).

**Subagent Routing for H1**:
- Orchestrator: Separate **Neon** (`model: "pro"`) session.
- Scaffolding workspaces, moving files, rewriting imports, deleting `agent/`: **Hydrogen** (`model: "flash_lite"`, `Workspace: "share"`).
- Splitting `solver.ts`/`engine.ts` (`<= 350` LOC) & adding `Biome` + boundary gate in `npm.cmd run verify`: **Flash** (`model: "flash"`, `Workspace: "share"`).

---

## Milestone H2 — `partyserver` + `@hamsy/protocol` Integration
- Orchestrator: Separate **Flash** (`model: "flash"`, Medium Effort) session.
- Wire `@hamsy/protocol` + `partyserver` auto-reconnect room wrapper across `@hamsy/server-edge` and `@hamsy/client-web` while preserving Hibernatable WebSocket `0`-idle billing, `20:1` message discounting, SQLite 20-message room chat history, and `15Hz` `SnapshotDelta` sync.
- Gate: `npm.cmd run verify` (`0` errors across all 6 workspace packages, 100% tests green, clean Vite + Wrangler dry-run build).

---

## Milestone H3 — Split Room Chat UI (`chat.ts` + `index.html` in `@hamsy/client-web`)
- **Current Bugs Identified**:
  1. Desktop hides `#touch-controls`, causing `chat.ts:150` to fall back to putting `<form class="room-chat-form">` inside the top floating panel instead of at the bottom above `.footer-bar`.
  2. Mobile landscape places `#room-chat-input-slot` inside `.touch-meta` (`pointer-events: none` at `index.html:664`) without `pointer-events: auto` on the slot, and puts it at the top instead of the bottom.
- **Required 2-Component Split (Room-Only; hidden in Local/Solo)**:
  1. **Top Message Feed Window (`#room-chat-root`)**:
     - Contains **only** header (`ROOM XXXX`, editable opacity control `90% / 55% / 25%` persisted in `SaveStore`, collapse-to-pill `—`) + message feed (`.room-chat-log`). Never contains the input form.
     - Default position: **top-center** (`bounds.top + 8px`), freely draggable anywhere within `visualViewport` + `env(safe-area-inset-*)`.
  2. **Bottom Chat Input Dock (`#room-chat-dock`)**:
     - **Desktop**: Placed directly between `#game-canvas` bottom border and `.footer-bar` (`P1 FOXY` / `P2 HAMSY` cards).
     - **Mobile & iOS Landscape (Strict Zero-Overlap with Controls)**:
       - Positioned at `bottom: max(10px, env(safe-area-inset-bottom))` with `pointer-events: auto`.
       - Uses `ResizeObserver` + `visualViewport` to measure `.touch-dpad` right edge and `.touch-actions` left edge, clamping `#room-chat-dock` strictly inside `[dpad.right + 10px, actions.left - 10px]` so it **never** overlaps `◀ ▶` or `DASH / TOSS / DECOY / JUMP`.
       - Narrow-corridor fallback (`availableWidth < 150px`, e.g. small iPhone landscape): shows a compact `[💬 Chat]` pill centered between `.touch-dpad` and `.touch-actions` that expands above the iOS virtual keyboard (`visualViewport.offsetTop + visualViewport.height - h`) on focus and collapses back on send/blur.
- **Verification**: Add deterministic layout/DOM tests (`chat_layout.test.ts`) asserting: (a) message feed defaults to top & drags/persists opacity independently of input dock, (b) desktop input sits between `#game-canvas` and `.footer-bar`, and (c) mobile/iOS landscape input bounding box has `0px` intersection with `.touch-dpad` and `.touch-actions` across `568×320`, `667×375`, and `852×393` viewports.
