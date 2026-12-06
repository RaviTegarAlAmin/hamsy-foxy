import {
  DOCK_DEFAULT_BAR_HEIGHT, DOCK_DEFAULT_PILL_HEIGHT, type MobileDockLayout,
  computeFeedPosition, computeMobileDockLayout, computeSafeBounds, nextChatOpacity,
  normalizeChatOpacity, readRectLike, readViewportMetrics,
} from "./chat_layout.js";
import type { ChatMessage } from "./net.js";
import type { SaveStore } from "./save.js";

export interface RoomChatOptions {
  root: HTMLElement;
  dock: HTMLElement;
  touchControls?: HTMLElement | null;
  touchDpad?: HTMLElement | null;
  touchActions?: HTMLElement | null;
  saveStore: SaveStore;
  onSend: (text: string) => void;
  onInputFocusChange?: (focused: boolean) => void;
}

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K, className: string, text?: string, props?: Partial<HTMLElementTagNameMap[K]>,
): HTMLElementTagNameMap[K] =>
  Object.assign(document.createElement(tag), { className, ...(text !== undefined ? { textContent: text } : {}), ...props });

/**
 * Room-only 2-component Split Chat UI:
 * 1) `#room-chat-root` — draggable, opacity-adjustable top message feed window (no form).
 * 2) `#room-chat-dock` — bottom input dock (desktop: above footer-bar; mobile: clamped between
 *    `.touch-dpad` and `.touch-actions` with narrow-corridor pill + keyboard expansion).
 */
export class RoomChatWidget {
  private readonly opts: RoomChatOptions;
  private readonly pillBtn: HTMLButtonElement;
  private readonly pillUnreadEl: HTMLSpanElement;
  private readonly panelEl: HTMLElement;
  private readonly headerEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly alphaBtn: HTMLButtonElement;
  private readonly collapseBtn: HTMLButtonElement;
  private readonly logEl: HTMLElement;
  private readonly dockPillBtn: HTMLButtonElement;
  private readonly formEl: HTMLFormElement;
  private readonly inputEl: HTMLInputElement;
  private readonly sendBtn: HTMLButtonElement;
  private active = false;
  private collapsed = false;
  private opacity = 0.9;
  private posX = -1;
  private posY = -1;
  private unreadCount = 0;
  private inputFocused = false;
  private dockExpanded = false;
  private lastMobileLayout: MobileDockLayout | null = null;
  private readonly seenIds = new Set<number>();
  private readonly cleanups: Array<() => void> = [];

  constructor(opts: RoomChatOptions) {
    this.opts = opts;
    const prefs = opts.saveStore.getChatBubblePrefs();
    this.posX = prefs.x;
    this.posY = prefs.y;
    this.opacity = normalizeChatOpacity(prefs.opacity);
    this.collapsed = prefs.collapsed;
    opts.root.classList.add("room-chat-root", "hidden");
    opts.dock.classList.add("room-chat-dock", "hidden");

    // Component 1: Top message feed window (header + log only, never contains <form>)
    this.pillUnreadEl = el("span", "room-chat-unread hidden", "0");
    this.pillBtn = el("button", "room-chat-pill hidden", undefined, { type: "button", title: "Open room chat (drag to move)" });
    this.pillBtn.append(el("span", "", "💬"), this.pillUnreadEl);
    this.panelEl = el("div", "room-chat-panel");
    this.headerEl = el("div", "room-chat-header");
    this.titleEl = el("span", "room-chat-title", "ROOM CHAT");
    this.alphaBtn = el("button", "room-chat-icon-btn", undefined, { type: "button", title: "Cycle chat transparency (90% / 55% / 25%)" });
    this.collapseBtn = el("button", "room-chat-icon-btn", "—", { type: "button", title: "Collapse chat to pill" });
    const actionsWrap = el("div", "room-chat-header-actions");
    actionsWrap.append(this.alphaBtn, this.collapseBtn);
    this.headerEl.append(this.titleEl, actionsWrap);
    this.logEl = el("div", "room-chat-log");
    this.logEl.setAttribute("aria-live", "polite");
    this.panelEl.append(this.headerEl, this.logEl);
    opts.root.append(this.pillBtn, this.panelEl);

    // Component 2: Bottom chat input dock (pill fallback + form)
    this.dockPillBtn = el("button", "room-chat-dock-pill hidden", "💬 Chat", { type: "button" });
    this.formEl = el("form", "room-chat-form");
    this.inputEl = el("input", "room-chat-input", undefined, {
      type: "text", maxLength: 140, autocomplete: "off", spellcheck: false, placeholder: "Chat (140 chars)...",
    });
    this.inputEl.setAttribute("enterkeyhint", "send");
    this.sendBtn = el("button", "room-chat-send", "Send", { type: "submit" });
    this.formEl.append(this.inputEl, this.sendBtn);
    opts.dock.append(this.dockPillBtn, this.formEl);
    this.bindEvents();
    this.syncUi();
  }

  isTyping(): boolean { return this.active && this.inputFocused; }
  getLastMobileLayout(): MobileDockLayout | null { return this.lastMobileLayout; }

  setRoomActive(active: boolean, roomCode?: string): void {
    this.active = active;
    if (!active) {
      this.inputEl.blur();
      this.inputEl.value = "";
      this.dockExpanded = false;
      this.lastMobileLayout = null;
      this.clearMessages();
      this.opts.root.classList.add("hidden");
      this.opts.dock.classList.add("hidden");
      this.clearDockInlinePosition();
      return;
    }
    this.titleEl.textContent = roomCode ? `ROOM ${roomCode}` : "ROOM CHAT";
    this.opts.root.classList.remove("hidden");
    this.opts.dock.classList.remove("hidden");
    this.syncUi();
    this.scheduleLayout();
  }

  clearMessages(): void {
    this.seenIds.clear();
    this.unreadCount = 0;
    this.logEl.replaceChildren();
    this.syncUnreadBadge();
  }

  setHistory(messages: ChatMessage[]): void {
    if (!this.active) return;
    this.clearMessages();
    for (const msg of messages) this.appendMessage(msg, false);
  }

  appendMessage(msg: ChatMessage, countUnreadIfCollapsed = true): void {
    if (!this.active || (msg.id > 0 && this.seenIds.has(msg.id))) return;
    if (msg.id > 0) this.seenIds.add(msg.id);
    const row = el("div", `room-chat-msg sender-${msg.sender}`);
    row.append(el("span", "room-chat-sender", msg.sender === "foxy" ? "FOXY:" : "HAMSY:"), el("span", "room-chat-text", ` ${msg.text}`));
    this.pushLogRow(row);
    if (this.collapsed && countUnreadIfCollapsed) { this.unreadCount += 1; this.syncUnreadBadge(); }
  }

  showSystemNotice(text: string): void {
    if (this.active) this.pushLogRow(el("div", "room-chat-msg sender-system", text));
  }

  dispose(): void {
    for (const fn of this.cleanups) fn();
    this.cleanups.length = 0;
  }

  private pushLogRow(row: HTMLElement): void {
    this.logEl.appendChild(row);
    while (this.logEl.childElementCount > 3) this.logEl.firstElementChild?.remove();
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }

  private isMobileDockMode(): boolean {
    const tc = this.opts.touchControls;
    if (!tc || typeof getComputedStyle !== "function") return false;
    const cs = getComputedStyle(tc);
    return cs?.display !== "none" && cs?.position === "fixed";
  }

  private clearDockInlinePosition(): void {
    const { dock } = this.opts;
    dock.classList.remove("is-mobile-dock", "is-pill", "is-expanded");
    this.dockPillBtn.classList.add("hidden");
    this.formEl.classList.remove("hidden");
    dock.style.left = dock.style.top = dock.style.bottom = dock.style.width = "";
  }

  private syncUnreadBadge(): void {
    const hasUnread = this.unreadCount > 0;
    this.pillUnreadEl.classList.toggle("hidden", !hasUnread);
    if (hasUnread) this.pillUnreadEl.textContent = this.unreadCount > 9 ? "9+" : String(this.unreadCount);
  }

  private syncUi(): void {
    this.pillBtn.classList.toggle("hidden", !this.collapsed);
    this.panelEl.classList.toggle("hidden", this.collapsed);
    this.alphaBtn.textContent = `◐ ${Math.round(this.opacity * 100)}%`;
    this.panelEl.style.opacity = String(this.opacity);
    this.pillBtn.style.opacity = String(Math.max(0.35, this.opacity));
    this.syncUnreadBadge();
  }

  private applyClampedPosition(): void {
    if (!this.active) return;
    const bounds = computeSafeBounds(readViewportMetrics());
    const rect = this.opts.root.getBoundingClientRect();
    const w = Math.max(48, rect.width || (this.collapsed ? 64 : 250));
    const h = Math.max(36, rect.height || (this.collapsed ? 40 : 120));
    const pos = computeFeedPosition(bounds, w, h, this.posX, this.posY);
    if (this.posX < 0 || this.posY < 0) { this.posX = pos.x; this.posY = pos.y; }
    this.opts.root.style.left = `${pos.x}px`;
    this.opts.root.style.top = `${pos.y}px`;
  }

  private applyDockLayout(): void {
    if (!this.active) return;
    if (!this.isMobileDockMode()) { this.lastMobileLayout = null; this.clearDockInlinePosition(); return; }
    const { dock, touchControls, touchDpad, touchActions } = this.opts;
    const vp = readViewportMetrics();
    const fallbackH = this.dockExpanded || this.inputFocused ? DOCK_DEFAULT_BAR_HEIGHT : DOCK_DEFAULT_PILL_HEIGHT;
    const layout = computeMobileDockLayout({
      viewport: vp,
      layoutHeight: typeof window !== "undefined" ? window.innerHeight : vp.height,
      dpadRect: readRectLike(touchDpad ?? touchControls?.querySelector<HTMLElement>(".touch-dpad")),
      actionsRect: readRectLike(touchActions ?? touchControls?.querySelector<HTMLElement>(".touch-actions")),
      dockHeight: Math.max(28, dock.getBoundingClientRect().height || fallbackH),
      inputFocused: this.inputFocused,
      expanded: this.dockExpanded,
    });
    this.lastMobileLayout = layout;
    dock.classList.add("is-mobile-dock");
    dock.classList.toggle("is-pill", layout.mode === "pill");
    dock.classList.toggle("is-expanded", layout.mode === "expanded");
    this.dockPillBtn.classList.toggle("hidden", layout.mode !== "pill");
    this.formEl.classList.toggle("hidden", layout.mode === "pill");
    dock.style.left = `${layout.left}px`;
    dock.style.width = `${layout.width}px`;
    dock.style.top = layout.useTopPosition ? `${layout.top}px` : "auto";
    dock.style.bottom = layout.useTopPosition ? "auto" : `${layout.bottom}px`;
  }

  private scheduleLayout(): void {
    this.applyClampedPosition();
    this.applyDockLayout();
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => { this.applyClampedPosition(); this.applyDockLayout(); });
    }
  }

  private listen(target: EventTarget, type: string, fn: EventListener): void {
    target.addEventListener(type, fn);
    this.cleanups.push(() => target.removeEventListener(type, fn));
  }

  private bindEvents(): void {
    this.listen(this.alphaBtn, "click", (e) => {
      e.stopPropagation();
      this.opacity = nextChatOpacity(this.opacity);
      this.opts.saveStore.setChatBubblePrefs({ opacity: this.opacity });
      this.syncUi();
    });
    this.listen(this.collapseBtn, "click", (e) => {
      e.stopPropagation();
      this.collapsed = true;
      this.opts.saveStore.setChatBubblePrefs({ collapsed: true });
      this.syncUi();
      this.scheduleLayout();
    });
    this.listen(this.dockPillBtn, "click", (e) => {
      e.stopPropagation();
      this.dockExpanded = true;
      this.applyDockLayout();
      this.inputEl.focus();
    });
    this.listen(this.sendBtn, "mousedown", (e) => e.preventDefault());
    this.listen(this.formEl, "submit", (e) => {
      e.preventDefault();
      const text = this.inputEl.value.trim();
      if (text) { this.opts.onSend(text.slice(0, 140)); this.inputEl.value = ""; }
      if (this.dockExpanded) { this.dockExpanded = false; this.inputEl.blur(); this.applyDockLayout(); }
    });
    const setFocus = (focused: boolean) => {
      this.inputFocused = focused;
      if (!focused) this.dockExpanded = false;
      this.opts.onInputFocusChange?.(focused);
      this.scheduleLayout();
    };
    this.listen(this.inputEl, "focus", () => setFocus(true));
    this.listen(this.inputEl, "blur", () => setFocus(false));
    this.bindDrag(this.headerEl, false);
    this.bindDrag(this.pillBtn, true);

    const onVp = () => { this.applyClampedPosition(); this.applyDockLayout(); };
    if (typeof window !== "undefined") {
      this.listen(window, "resize", onVp);
      if (window.visualViewport) {
        this.listen(window.visualViewport, "resize", onVp);
        this.listen(window.visualViewport, "scroll", onVp);
      }
    }
    if (typeof ResizeObserver === "function") {
      const ro = new ResizeObserver(() => this.applyDockLayout());
      const { touchControls, touchDpad, touchActions, dock } = this.opts;
      for (const n of [touchControls, touchDpad ?? touchControls?.querySelector<HTMLElement>(".touch-dpad"), touchActions ?? touchControls?.querySelector<HTMLElement>(".touch-actions"), dock]) {
        if (n) ro.observe(n);
      }
      this.cleanups.push(() => ro.disconnect());
    }
  }

  private bindDrag(handle: HTMLElement, isPill: boolean): void {
    let dragId: number | null = null, sx = 0, sy = 0, ox = 0, oy = 0, moved = false;
    this.listen(handle, "pointerdown", (ev) => {
      const e = ev as PointerEvent;
      if ((e.target as HTMLElement)?.closest(".room-chat-icon-btn")) return;
      e.preventDefault();
      dragId = e.pointerId; moved = false; sx = e.clientX; sy = e.clientY;
      const r = this.opts.root.getBoundingClientRect();
      ox = r.left; oy = r.top;
      try { handle.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
    });
    this.listen(handle, "pointermove", (ev) => {
      const e = ev as PointerEvent;
      if (dragId !== e.pointerId) return;
      if (Math.hypot(e.clientX - sx, e.clientY - sy) > 4) moved = true;
      if (!moved) return;
      this.posX = ox + (e.clientX - sx); this.posY = oy + (e.clientY - sy);
      this.applyClampedPosition();
    });
    const onUp = (ev: Event) => {
      const e = ev as PointerEvent;
      if (dragId !== e.pointerId) return;
      dragId = null;
      if (moved) {
        const r = this.opts.root.getBoundingClientRect();
        this.posX = r.left; this.posY = r.top;
        this.opts.saveStore.setChatBubblePrefs({ x: this.posX, y: this.posY });
      } else if (isPill) {
        this.collapsed = false; this.unreadCount = 0;
        this.opts.saveStore.setChatBubblePrefs({ collapsed: false });
        this.syncUi(); this.logEl.scrollTop = this.logEl.scrollHeight; this.scheduleLayout();
      }
    };
    this.listen(handle, "pointerup", onUp);
    this.listen(handle, "pointercancel", onUp);
  }
}
