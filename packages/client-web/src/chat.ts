import type { ChatMessage } from "./net.js";
import type { SaveStore } from "./save.js";

const OPACITY_STEPS = [0.9, 0.45, 0.2] as const;

export interface RoomChatOptions {
  root: HTMLElement;
  inputSlot?: HTMLElement | null;
  saveStore: SaveStore;
  onSend: (text: string) => void;
  onInputFocusChange?: (focused: boolean) => void;
}

/**
 * Room-only, draggable, transparency-adjustable floating live chat widget.
 * Strictly hidden and cleared unless connected to an active online room.
 * Renders all user messages strictly via `textContent` (XSS-safe) and adapts to
 * mobile virtual keyboards via `window.visualViewport`.
 */
export class RoomChatWidget {
  private readonly root: HTMLElement;
  private readonly inputSlot: HTMLElement | null;
  private readonly saveStore: SaveStore;
  private readonly onSend: (text: string) => void;
  private readonly onInputFocusChange?: (focused: boolean) => void;

  private readonly pillBtn: HTMLButtonElement;
  private readonly pillUnreadEl: HTMLSpanElement;
  private readonly panelEl: HTMLElement;
  private readonly headerEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly alphaBtn: HTMLButtonElement;
  private readonly collapseBtn: HTMLButtonElement;
  private readonly logEl: HTMLElement;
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
  private seenIds = new Set<number>();
  private readonly cleanups: Array<() => void> = [];

  constructor(opts: RoomChatOptions) {
    this.root = opts.root;
    this.inputSlot = opts.inputSlot ?? null;
    this.saveStore = opts.saveStore;
    this.onSend = opts.onSend;
    this.onInputFocusChange = opts.onInputFocusChange;

    const prefs = this.saveStore.getChatBubblePrefs();
    this.posX = prefs.x;
    this.posY = prefs.y;
    this.opacity = OPACITY_STEPS.includes(prefs.opacity as 0.9 | 0.45 | 0.2)
      ? prefs.opacity
      : 0.9;
    this.collapsed = prefs.collapsed;

    this.root.classList.add("room-chat-root", "hidden");

    // Collapsed pill
    this.pillBtn = document.createElement("button");
    this.pillBtn.type = "button";
    this.pillBtn.className = "room-chat-pill hidden";
    this.pillBtn.title = "Open room chat (drag to move)";
    const iconSpan = document.createElement("span");
    iconSpan.textContent = "💬";
    this.pillUnreadEl = document.createElement("span");
    this.pillUnreadEl.className = "room-chat-unread hidden";
    this.pillUnreadEl.textContent = "0";
    this.pillBtn.append(iconSpan, this.pillUnreadEl);

    // Expanded panel
    this.panelEl = document.createElement("div");
    this.panelEl.className = "room-chat-panel";

    this.headerEl = document.createElement("div");
    this.headerEl.className = "room-chat-header";
    this.titleEl = document.createElement("span");
    this.titleEl.className = "room-chat-title";
    this.titleEl.textContent = "ROOM CHAT";

    const actionsWrap = document.createElement("div");
    actionsWrap.className = "room-chat-header-actions";

    this.alphaBtn = document.createElement("button");
    this.alphaBtn.type = "button";
    this.alphaBtn.className = "room-chat-icon-btn";
    this.alphaBtn.title = "Cycle chat transparency (90% / 45% / 20%)";

    this.collapseBtn = document.createElement("button");
    this.collapseBtn.type = "button";
    this.collapseBtn.className = "room-chat-icon-btn";
    this.collapseBtn.title = "Collapse chat to pill";
    this.collapseBtn.textContent = "—";

    actionsWrap.append(this.alphaBtn, this.collapseBtn);
    this.headerEl.append(this.titleEl, actionsWrap);

    this.logEl = document.createElement("div");
    this.logEl.className = "room-chat-log";
    this.logEl.setAttribute("aria-live", "polite");

    this.formEl = document.createElement("form");
    this.formEl.className = "room-chat-form";
    this.inputEl = document.createElement("input");
    this.inputEl.type = "text";
    this.inputEl.className = "room-chat-input";
    this.inputEl.maxLength = 140;
    this.inputEl.autocomplete = "off";
    this.inputEl.spellcheck = false;
    this.inputEl.placeholder = "Chat (140 chars)...";
    this.inputEl.setAttribute("enterkeyhint", "send");

    this.sendBtn = document.createElement("button");
    this.sendBtn.type = "submit";
    this.sendBtn.className = "room-chat-send";
    this.sendBtn.textContent = "Send";

    this.formEl.append(this.inputEl, this.sendBtn);
    this.panelEl.append(this.headerEl, this.logEl, this.formEl);
    this.root.append(this.pillBtn, this.panelEl);

    this.bindEvents();
    this.syncUi();
  }

  isTyping(): boolean {
    return this.active && this.inputFocused;
  }

  setRoomActive(active: boolean, roomCode?: string): void {
    this.active = active;
    if (!active) {
      this.inputEl.blur();
      this.inputEl.value = "";
      this.clearMessages();
      this.root.classList.add("hidden");
      this.inputSlot?.classList.add("hidden");
      return;
    }

    this.titleEl.textContent = roomCode ? `ROOM ${roomCode}` : "ROOM CHAT";
    this.root.classList.remove("hidden");
    if (this.inputSlot && this.inputSlot.parentElement?.offsetParent !== null) {
      this.inputSlot.classList.remove("hidden");
      this.inputSlot.appendChild(this.formEl);
    } else {
      this.inputSlot?.classList.add("hidden");
      this.panelEl.appendChild(this.formEl);
    }
    this.syncUi();
    requestAnimationFrame(() => this.applyClampedPosition());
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
    for (const msg of messages) {
      this.appendMessage(msg, false);
    }
  }

  appendMessage(msg: ChatMessage, countUnreadIfCollapsed = true): void {
    if (!this.active) return;
    if (msg.id > 0 && this.seenIds.has(msg.id)) return;
    if (msg.id > 0) this.seenIds.add(msg.id);

    const row = document.createElement("div");
    row.className = `room-chat-msg sender-${msg.sender}`;

    const badge = document.createElement("span");
    badge.className = "room-chat-sender";
    badge.textContent = msg.sender === "foxy" ? "FOXY:" : "HAMSY:";

    const body = document.createElement("span");
    body.className = "room-chat-text";
    body.textContent = ` ${msg.text}`;

    row.append(badge, body);
    this.logEl.appendChild(row);

    while (this.logEl.childElementCount > 3) {
      this.logEl.firstElementChild?.remove();
    }
    this.logEl.scrollTop = this.logEl.scrollHeight;

    if (this.collapsed && countUnreadIfCollapsed) {
      this.unreadCount += 1;
      this.syncUnreadBadge();
    }
  }

  showSystemNotice(text: string): void {
    if (!this.active) return;
    const row = document.createElement("div");
    row.className = "room-chat-msg sender-system";
    row.textContent = text;
    this.logEl.appendChild(row);
    while (this.logEl.childElementCount > 3) {
      this.logEl.firstElementChild?.remove();
    }
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }

  dispose(): void {
    for (const fn of this.cleanups) fn();
    this.cleanups.length = 0;
  }

  private syncUnreadBadge(): void {
    if (this.unreadCount > 0) {
      this.pillUnreadEl.textContent =
        this.unreadCount > 9 ? "9+" : String(this.unreadCount);
      this.pillUnreadEl.classList.remove("hidden");
    } else {
      this.pillUnreadEl.classList.add("hidden");
    }
  }

  private syncUi(): void {
    this.pillBtn.classList.toggle("hidden", !this.collapsed);
    this.panelEl.classList.toggle("hidden", this.collapsed);

    const pct = Math.round(this.opacity * 100);
    this.alphaBtn.textContent = `◐ ${pct}%`;
    const effectiveOpacity = this.inputFocused ? 0.96 : this.opacity;
    this.panelEl.style.opacity = String(effectiveOpacity);
    this.pillBtn.style.opacity = String(Math.max(0.35, this.opacity));
    this.syncUnreadBadge();
  }

  private getSafeBounds(): {
    left: number;
    top: number;
    right: number;
    bottom: number;
  } {
    const vv = window.visualViewport;
    const vw = vv ? vv.width : window.innerWidth;
    const vh = vv ? vv.height : window.innerHeight;
    const offsetTop = vv ? vv.offsetTop : 0;
    const offsetLeft = vv ? vv.offsetLeft : 0;

    const cs = getComputedStyle(document.documentElement);
    const sat = parseFloat(cs.getPropertyValue("--sat")) || 0;
    const sar = parseFloat(cs.getPropertyValue("--sar")) || 0;
    const sab = parseFloat(cs.getPropertyValue("--sab")) || 0;
    const sal = parseFloat(cs.getPropertyValue("--sal")) || 0;

    return {
      left: offsetLeft + Math.max(8, sal),
      top: offsetTop + Math.max(8, sat),
      right: offsetLeft + vw - Math.max(8, sar),
      bottom: offsetTop + vh - Math.max(8, sab),
    };
  }

  private applyClampedPosition(): void {
    if (!this.active) return;
    const bounds = this.getSafeBounds();
    const rect = this.root.getBoundingClientRect();
    const w = Math.max(48, rect.width || (this.collapsed ? 64 : 250));
    const h = Math.max(36, rect.height || (this.collapsed ? 40 : 170));

    if (this.posX < 0 || this.posY < 0) {
      this.posX = bounds.left + (bounds.right - bounds.left - w) / 2;
      this.posY = bounds.top + 8;
    }

    const maxX = Math.max(bounds.left, bounds.right - w);
    const maxY = Math.max(bounds.top, bounds.bottom - h);
    const clampedX = Math.max(bounds.left, Math.min(maxX, this.posX));
    const clampedY = Math.max(bounds.top, Math.min(maxY, this.posY));

    this.root.style.left = `${Math.round(clampedX)}px`;
    this.root.style.top = `${Math.round(clampedY)}px`;
  }

  private bindEvents(): void {
    const onAlphaClick = (e: Event) => {
      e.stopPropagation();
      const idx = OPACITY_STEPS.indexOf(this.opacity as 0.9 | 0.45 | 0.2);
      this.opacity = OPACITY_STEPS[(idx + 1) % OPACITY_STEPS.length];
      this.saveStore.setChatBubblePrefs({ opacity: this.opacity });
      this.syncUi();
    };
    this.alphaBtn.addEventListener("click", onAlphaClick);
    this.cleanups.push(() =>
      this.alphaBtn.removeEventListener("click", onAlphaClick),
    );

    const onCollapseClick = (e: Event) => {
      e.stopPropagation();
      this.collapsed = true;
      this.inputEl.blur();
      this.saveStore.setChatBubblePrefs({ collapsed: true });
      this.syncUi();
      requestAnimationFrame(() => this.applyClampedPosition());
    };
    this.collapseBtn.addEventListener("click", onCollapseClick);
    this.cleanups.push(() =>
      this.collapseBtn.removeEventListener("click", onCollapseClick),
    );

    const onFormSubmit = (e: Event) => {
      e.preventDefault();
      const text = this.inputEl.value.trim();
      if (!text) return;
      this.onSend(text.slice(0, 140));
      this.inputEl.value = "";
    };
    this.formEl.addEventListener("submit", onFormSubmit);
    this.cleanups.push(() =>
      this.formEl.removeEventListener("submit", onFormSubmit),
    );

    const onInputFocus = () => {
      this.inputFocused = true;
      this.onInputFocusChange?.(true);
      this.syncUi();
      requestAnimationFrame(() => this.applyClampedPosition());
    };
    const onInputBlur = () => {
      this.inputFocused = false;
      this.onInputFocusChange?.(false);
      this.syncUi();
      requestAnimationFrame(() => this.applyClampedPosition());
    };
    this.inputEl.addEventListener("focus", onInputFocus);
    this.inputEl.addEventListener("blur", onInputBlur);
    this.cleanups.push(() => {
      this.inputEl.removeEventListener("focus", onInputFocus);
      this.inputEl.removeEventListener("blur", onInputBlur);
    });

    // Pointer drag on header bar & collapsed pill (tap opens pill if not dragged)
    const bindDrag = (handle: HTMLElement, isPill: boolean) => {
      let dragPointerId: number | null = null;
      let startX = 0;
      let startY = 0;
      let origX = 0;
      let origY = 0;
      let moved = false;

      const onDown = (e: PointerEvent) => {
        if ((e.target as HTMLElement)?.closest(".room-chat-icon-btn")) return;
        e.preventDefault();
        dragPointerId = e.pointerId;
        moved = false;
        startX = e.clientX;
        startY = e.clientY;
        const rect = this.root.getBoundingClientRect();
        origX = rect.left;
        origY = rect.top;
        try {
          handle.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      };

      const onMove = (e: PointerEvent) => {
        if (dragPointerId !== e.pointerId) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (Math.hypot(dx, dy) > 4) moved = true;
        if (!moved) return;
        this.posX = origX + dx;
        this.posY = origY + dy;
        this.applyClampedPosition();
      };

      const onUp = (e: PointerEvent) => {
        if (dragPointerId !== e.pointerId) return;
        dragPointerId = null;
        if (moved) {
          const rect = this.root.getBoundingClientRect();
          this.posX = rect.left;
          this.posY = rect.top;
          this.saveStore.setChatBubblePrefs({ x: this.posX, y: this.posY });
        } else if (isPill) {
          this.collapsed = false;
          this.unreadCount = 0;
          this.saveStore.setChatBubblePrefs({ collapsed: false });
          this.syncUi();
          this.logEl.scrollTop = this.logEl.scrollHeight;
          requestAnimationFrame(() => this.applyClampedPosition());
        }
      };

      handle.addEventListener("pointerdown", onDown);
      handle.addEventListener("pointermove", onMove);
      handle.addEventListener("pointerup", onUp);
      handle.addEventListener("pointercancel", onUp);
      this.cleanups.push(() => {
        handle.removeEventListener("pointerdown", onDown);
        handle.removeEventListener("pointermove", onMove);
        handle.removeEventListener("pointerup", onUp);
        handle.removeEventListener("pointercancel", onUp);
      });
    };

    bindDrag(this.headerEl, false);
    bindDrag(this.pillBtn, true);

    const onViewportChange = () => this.applyClampedPosition();
    window.addEventListener("resize", onViewportChange);
    window.visualViewport?.addEventListener("resize", onViewportChange);
    window.visualViewport?.addEventListener("scroll", onViewportChange);
    this.cleanups.push(() => {
      window.removeEventListener("resize", onViewportChange);
      window.visualViewport?.removeEventListener("resize", onViewportChange);
      window.visualViewport?.removeEventListener("scroll", onViewportChange);
    });
  }
}
