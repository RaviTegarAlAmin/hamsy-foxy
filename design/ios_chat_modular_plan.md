# Hamsy & Foxy — Approved Spec: Modular Content, iOS Landscape & Room Live Chat

## Locked Product Decisions
1. **iOS / Mobile Portrait Gate**: Strictly show a full-screen **"↻ Rotate Your Device to Landscape to Play"** overlay when `pointer: coarse` and `orientation: portrait` in `#game-shell` (pausing local input). Gameplay runs exclusively in fullscreen `100dvw × 100dvh` safe-area landscape.
2. **Zero Login / Room-Isolated Data**: No user accounts or D1 binding needed now. Use `localStorage` (`game/src/save.ts`) for local stage/Sunseed progression and UI preferences. Online chat is strictly isolated to the **2 active players** inside a running `GameRoom` Durable Object and wiped (`deleteAll()`) when the room empties.
3. **Draggable, Transparency-Adjustable Room Chat Bubble**: Free-text room chat rendered as a movable floating bubble/card (`game/src/chat.ts`) that players can drag within safe-area bounds and cycle/set transparency (`90%` / `45%` / `20%`, plus collapsible `💬` unread pill). **Strictly visible ONLY while connected to an active online room**—completely hidden on Home Screen, Local 2P, and Solo PCG.

---

## Milestone A — Modular Content Registry & Local SaveStore (`game/src/content/` + `game/src/save.ts`)
- Create `game/src/content/schema.ts` & `game/src/content/registry.ts`:
  - `StageModule`: `{ id, worldId, title, difficulty, source: { kind: "handcrafted", level } | { kind: "pcg_baked", spec, patch? } }`.
  - `WorldManifest`: `{ id, title, order, themeId, stageIds, unlockRule: { type: "free" | "stage_clear" | "sunseeds" | "entitlement", ... } }`.
  - `ThemePack` & `SkinPack`: Dual-mode sprite/backdrop contract (`procedural` Canvas2D baker today, `sheet` URL seam for future PNG/WebP packs) + `unlockRule` seam for future cosmetics/worlds.
- Add `themeId?: string`, `pluginProps?: Record<string, unknown>` to `LevelDef` and `pluginState?: Record<string, unknown>` to `GameState` in `game/src/types.ts`.
- Split `game/src/levels/act1.ts` into `game/src/content/worlds/act1_courtyard/stages/1-1.stage.ts`, `1-2.stage.ts`, `1-3.stage.ts` + `world.manifest.ts` + `courtyard.theme.ts` (keep `ACT1_LEVELS` re-exported from `levels/act1.ts` so existing tests stay 100% backwards-compatible).
- Render Home Screen & In-Game stage buttons dynamically from `content/registry.ts` (zero hardcoded stage buttons in `index.html`) and auto-advance via `registry.ts` in `engine.ts`.
- Add `game/src/save.ts` (`localStorage` `SaveStore` with safe headless fallback) tracking cleared stages, best Sunseeds, and chat bubble `{ x, y, opacity }`.
- Add `game/tests/content_registry.test.ts` verifying every registered world/stage passes `validateLevelDesign`, `solveCoopLevel`, and `verifyGeneratedLevelHeadless`.

## Milestone B — iOS Fullscreen Landscape, Safe-Area HUD & Slide D-Pad (`index.html`, `touch.ts`, `audio.ts`)
- Add mobile portrait **"↻ Rotate to Landscape to Play"** overlay inside `#game-shell` (`@media (pointer: coarse) and (orientation: portrait)`).
- In mobile landscape (`@media (pointer: coarse) and (orientation: landscape)`), pin `#game-shell` to `position: fixed; inset: 0; width: 100dvw; height: 100dvh; overflow: hidden; overscroll-behavior: none; -webkit-touch-callout: none;`, fit `#game-canvas` cleanly with zero scroll, collapse `.top-bar` into a compact floating pill + menu drawer, and pad floating corner touch clusters with `env(safe-area-inset-top/right/bottom/left)`.
- Upgrade `game/src/touch.ts` with smooth horizontal **thumb slide-over** between `◀` and `▶` on `pointermove` + ergonomic `JUMP` / ability arc.
- Set `font-size: 16px` on all `<input>` elements (prevents iOS Safari auto-zoom), add `game/public/manifest.webmanifest` + Apple mobile web-app meta tags, and unlock `ProceduralAudio` on first `touchend`/`click`.

## Milestone C — Room-Only Draggable Transparent Live Chat + Netcode Delta Trim (`worker/index.ts`, `net.ts`, `chat.ts`)
- **Worker (`game/worker/index.ts`)**:
  - Handle `{ type: "chat", text }` strictly for the 2 room sockets (`foxy` / `hamsy`), sanitize (`<= 140` chars, strip control chars), rate-limit (`max 4 msgs / 5s` per socket), store last `20` rows in `this.ctx.storage.sql` (`chat_log`) for reconnects during an active match, and wipe `this.ctx.storage.deleteAll()` when all players disconnect (plus a 30-min DO `alarm()` safety net).
- **Client (`game/src/chat.ts` + `net.ts` + `main.ts`)**:
  - Floating widget visible **strictly when `inGame && roomClient.role !== null`** (hidden & cleared on Home, Local 2P, Solo PCG, or disconnect).
  - Supports **pointer drag** clamped to viewport `safe-area-inset`, **collapsible `💬` pill with unread count**, and **transparency toggle (`◐`: `90%` / `45%` / `20%` opacity)**.
  - Render strictly via `textContent` (XSS-safe), adapt position above iOS virtual keyboard via `window.visualViewport`, `font-size: 16px`, `enterkeyhint="send"`, and clear held movement keys/touches on focus.
- **Netcode Delta Trim (`net.ts` + `main.ts`)**:
  - Send Guest input only on button change (+ 2Hz heartbeat) and send compact dynamic Host state deltas (`15Hz`, omitting static `platforms[]`/`hints[]`/`banter[]`) so Cloudflare Free handles ~3× more daily room-hours smoothly.


---

## Milestone D — Act 1 Full-Scale Horizontal & Vertical Expansion (`1-4` to `1-6`)
- **Stage Scale & Verticality Requirements (Beyond Short `1-1..1-3` Tutorials)**:
  - **Horizontal Gauntlets**: **`3,200–4,200px` wide** (`3.5–4.5` screens, `5–6` chained co-op puzzle blocks with `3+` checkpoints and flat recovery pads).
  - **Vertical / Multi-Story Stages**: **`2,400–3,400px` wide × `1,100–1,500px` tall** (`2–3` vertical stories of true 2D scrolling ascent/descent).
- **Deliverables**:
  1. Add a descending/multi-tier vertical chunk (e.g. `vertical_descent_shaft`, `entryY -> exitY + 132`) in `game/src/pcg/` alongside `vertical_clocktower_shaft` so multi-story stages can both climb and descend cleanly.
  2. Author 3 full-scale `StageModule` files under `game/src/content/worlds/act1_courtyard/stages/` and register them in `world.manifest.ts`:
     - `1-4.stage.ts` (`ACT 1-4 · CLOCKWORK AQUEDUCT` — Long Horizontal Gauntlet, `3,400–4,200px` wide, `5–6` blocks + Crow Watchers + `3+` checkpoints).
     - `1-5.stage.ts` (`ACT 1-5 · GRAND BELFRY ASCENT` — Tall Multi-Story Vertical Tower, `2,400–3,200px` wide × `1,100–1,500px` tall, `2–3` stories climbing via Clocktower shafts, Bird-Ropes, Fox-Tosses, and Acorn Jetpack chutes).
     - `1-6.stage.ts` (`ACT 1-6 · CORVUS SKY-DOCK ESCAPE` — Hybrid Horizontal + Vertical Act 1 Climax, `3,200–4,000px` wide × `1,100–1,450px` tall combining all Act 1 co-op tools + Dual Crow Sentries + Baron Corvus climax banter).
  3. Confirm all 6 Act 1 stages pass `validateLevelDesign`, `solveCoopLevel`, and `verifyGeneratedLevelHeadless` via `npm.cmd run verify` (`content_registry.test.ts`).
