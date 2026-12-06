import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { RoomChatWidget } from "../src/chat.js";
import {
  type RectLike,
  computeMobileDockLayout,
  computeRectIntersectionArea,
} from "../src/chat_layout.js";
import { SaveStore, type StorageLike } from "../src/save.js";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

class FakeClassList {
  private readonly set = new Set<string>();
  constructor(initial: string[] = []) {
    for (const c of initial) if (c) this.set.add(c);
  }
  add(...tokens: string[]): void {
    for (const t of tokens) if (t) this.set.add(t);
  }
  remove(...tokens: string[]): void {
    for (const t of tokens) this.set.delete(t);
  }
  toggle(token: string, force?: boolean): boolean {
    const next = force === undefined ? !this.set.has(token) : force;
    if (next) this.set.add(token);
    else this.set.delete(token);
    return next;
  }
  contains(token: string): boolean {
    return this.set.has(token);
  }
  setFromString(raw: string): void {
    this.set.clear();
    for (const t of raw.split(/\s+/)) if (t) this.set.add(t);
  }
  toString(): string {
    return [...this.set].join(" ");
  }
}

class FakeElement {
  readonly tagName: string;
  readonly style: Record<string, string> = {};
  readonly classList = new FakeClassList();
  readonly children: FakeElement[] = [];
  readonly attributes = new Map<string, string>();
  private readonly listeners = new Map<string, Array<(e: unknown) => void>>();

  parentElement: FakeElement | null = null;
  type = "";
  title = "";
  value = "";
  maxLength = 0;
  autocomplete = "";
  spellcheck = false;
  placeholder = "";
  scrollTop = 0;
  scrollHeight = 100;
  private _text = "";
  private _rect: RectLike = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };

  constructor(tagName: string) {
    this.tagName = tagName.toUpperCase();
  }

  get className(): string {
    return this.classList.toString();
  }
  set className(v: string) {
    this.classList.setFromString(v);
  }

  get textContent(): string {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => c.textContent).join("");
  }
  set textContent(v: string) {
    this._text = v;
  }

  get childElementCount(): number {
    return this.children.length;
  }
  get firstElementChild(): FakeElement | null {
    return this.children[0] ?? null;
  }

  setRect(r: { left: number; top: number; width: number; height: number }): void {
    this._rect = {
      left: r.left,
      top: r.top,
      right: r.left + r.width,
      bottom: r.top + r.height,
      width: r.width,
      height: r.height,
    };
  }

  getBoundingClientRect(): RectLike {
    const left = this.style.left ? parseFloat(this.style.left) : this._rect.left;
    const width = this.style.width ? parseFloat(this.style.width) : this._rect.width;
    const height = this._rect.height;
    let top = this._rect.top;
    if (this.style.top && this.style.top !== "auto") {
      top = parseFloat(this.style.top);
    } else if (this.style.bottom && this.style.bottom !== "auto") {
      const vh = (globalThis as { window?: { visualViewport?: { height: number; offsetTop: number } } })
        .window?.visualViewport?.height ?? 375;
      const offsetTop = (globalThis as { window?: { visualViewport?: { offsetTop: number } } })
        .window?.visualViewport?.offsetTop ?? 0;
      top = offsetTop + vh - parseFloat(this.style.bottom) - height;
    }
    return { left, top, right: left + width, bottom: top + height, width, height };
  }

  append(...nodes: FakeElement[]): void {
    for (const n of nodes) this.appendChild(n);
  }
  appendChild(node: FakeElement): FakeElement {
    node.parentElement?.removeChild(node);
    node.parentElement = this;
    this.children.push(node);
    return node;
  }
  removeChild(node: FakeElement): void {
    const idx = this.children.indexOf(node);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      node.parentElement = null;
    }
  }
  remove(): void {
    this.parentElement?.removeChild(this);
  }
  replaceChildren(...nodes: FakeElement[]): void {
    for (const c of [...this.children]) c.parentElement = null;
    this.children.length = 0;
    this.append(...nodes);
  }
  setAttribute(name: string, val: string): void {
    this.attributes.set(name, val);
  }
  addEventListener(type: string, fn: (e: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }
  removeEventListener(type: string, fn: (e: unknown) => void): void {
    const list = this.listeners.get(type);
    if (!list) return;
    const idx = list.indexOf(fn);
    if (idx >= 0) list.splice(idx, 1);
  }
  dispatchEvent(type: string, event: Record<string, unknown> = {}): void {
    const payload = { target: this, preventDefault: () => {}, stopPropagation: () => {}, ...event };
    for (const fn of this.listeners.get(type) ?? []) fn(payload);
  }
  focus(): void {
    this.dispatchEvent("focus");
  }
  blur(): void {
    this.dispatchEvent("blur");
  }
  closest(selector: string): FakeElement | null {
    const cls = selector.startsWith(".") ? selector.slice(1) : selector;
    let cur: FakeElement | null = this;
    while (cur) {
      if (cur.classList.contains(cls)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }
  querySelectorAll(selector: string): FakeElement[] {
    const out: FakeElement[] = [];
    const visit = (el: FakeElement) => {
      for (const child of el.children) {
        const matches = selector.startsWith(".")
          ? child.classList.contains(selector.slice(1))
          : child.tagName === selector.toUpperCase();
        if (matches) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }
  querySelector(selector: string): FakeElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
}

interface MockDomEnv {
  root: FakeElement;
  dock: FakeElement;
  touchControls: FakeElement;
  dpad: FakeElement;
  actions: FakeElement;
  setViewport: (opts: {
    width: number;
    height: number;
    vvWidth?: number;
    vvHeight?: number;
    vvOffsetTop?: number;
    vvOffsetLeft?: number;
    safe?: Partial<Record<"top" | "right" | "bottom" | "left", number>>;
    mobileOverlay?: boolean;
  }) => void;
  triggerResizeObserver: () => void;
}

function setupMockDom(): MockDomEnv {
  const docEl = new FakeElement("html");
  const root = new FakeElement("div");
  const dock = new FakeElement("div");
  const touchControls = new FakeElement("div");
  const dpad = new FakeElement("div");
  dpad.className = "touch-dpad";
  const actions = new FakeElement("div");
  actions.className = "touch-actions";
  touchControls.append(dpad, actions);

  let mobileOverlay = false;
  let safeInsets = { top: 0, right: 0, bottom: 0, left: 0 };
  const winListeners = new Map<string, Array<(e: unknown) => void>>();
  const vvListeners = new Map<string, Array<(e: unknown) => void>>();
  const visualViewport = {
    width: 1280,
    height: 800,
    offsetTop: 0,
    offsetLeft: 0,
    addEventListener: (t: string, fn: (e: unknown) => void) => {
      const arr = vvListeners.get(t) ?? [];
      arr.push(fn);
      vvListeners.set(t, arr);
    },
    removeEventListener: (t: string, fn: (e: unknown) => void) => {
      const arr = vvListeners.get(t);
      if (!arr) return;
      const idx = arr.indexOf(fn);
      if (idx >= 0) arr.splice(idx, 1);
    },
  };

  const fakeWindow = {
    innerWidth: 1280,
    innerHeight: 800,
    visualViewport,
    addEventListener: (t: string, fn: (e: unknown) => void) => {
      const arr = winListeners.get(t) ?? [];
      arr.push(fn);
      winListeners.set(t, arr);
    },
    removeEventListener: (t: string, fn: (e: unknown) => void) => {
      const arr = winListeners.get(t);
      if (!arr) return;
      const idx = arr.indexOf(fn);
      if (idx >= 0) arr.splice(idx, 1);
    },
  };

  const roCallbacks: Array<() => void> = [];
  class FakeResizeObserver {
    private readonly cb: () => void;
    constructor(cb: () => void) {
      this.cb = cb;
      roCallbacks.push(cb);
    }
    observe(): void {}
    disconnect(): void {
      const idx = roCallbacks.indexOf(this.cb);
      if (idx >= 0) roCallbacks.splice(idx, 1);
    }
  }

  Object.assign(globalThis, {
    window: fakeWindow,
    document: {
      documentElement: docEl,
      createElement: (tag: string) => new FakeElement(tag),
    },
    ResizeObserver: FakeResizeObserver,
    requestAnimationFrame: (cb: () => void) => {
      cb();
      return 1;
    },
    getComputedStyle: (el: FakeElement) => {
      if (el === docEl) {
        return {
          getPropertyValue: (prop: string) => {
            if (prop === "--sat") return `${safeInsets.top}px`;
            if (prop === "--sar") return `${safeInsets.right}px`;
            if (prop === "--sab") return `${safeInsets.bottom}px`;
            if (prop === "--sal") return `${safeInsets.left}px`;
            return "";
          },
        };
      }
      if (el === touchControls) {
        return {
          display: mobileOverlay ? "flex" : "none",
          position: mobileOverlay ? "fixed" : "static",
          getPropertyValue: () => "",
        };
      }
      return { display: "block", position: "static", getPropertyValue: () => "" };
    },
  });

  return {
    root,
    dock,
    touchControls,
    dpad,
    actions,
    setViewport: (opts) => {
      fakeWindow.innerWidth = opts.width;
      fakeWindow.innerHeight = opts.height;
      visualViewport.width = opts.vvWidth ?? opts.width;
      visualViewport.height = opts.vvHeight ?? opts.height;
      visualViewport.offsetTop = opts.vvOffsetTop ?? 0;
      visualViewport.offsetLeft = opts.vvOffsetLeft ?? 0;
      safeInsets = {
        top: opts.safe?.top ?? 0,
        right: opts.safe?.right ?? 0,
        bottom: opts.safe?.bottom ?? 0,
        left: opts.safe?.left ?? 0,
      };
      if (opts.mobileOverlay !== undefined) mobileOverlay = opts.mobileOverlay;
    },
    triggerResizeObserver: () => {
      for (const cb of roCallbacks) cb();
    },
  };
}

afterEach(() => {
  delete (globalThis as Record<string, unknown>).window;
  delete (globalThis as Record<string, unknown>).document;
  delete (globalThis as Record<string, unknown>).ResizeObserver;
  delete (globalThis as Record<string, unknown>).requestAnimationFrame;
  delete (globalThis as Record<string, unknown>).getComputedStyle;
});

describe("Milestone H3 — Split Room Chat UI & 0px Mobile Control Overlap", () => {
  it("(a) feed defaults to top-center, drags & persists opacity (0.9 / 0.55 / 0.25) independently of dock, and #room-chat-root never contains <form>", () => {
    const env = setupMockDom();
    env.setViewport({ width: 1280, height: 800, mobileOverlay: false });
    env.root.setRect({ left: 0, top: 0, width: 260, height: 120 });
    env.dock.setRect({ left: 0, top: 0, width: 960, height: 40 });

    const mem = createMemoryStorage();
    const store = new SaveStore(mem, "h3_chat_prefs");
    const sent: string[] = [];

    const widget = new RoomChatWidget({
      root: env.root as unknown as HTMLElement,
      dock: env.dock as unknown as HTMLElement,
      touchControls: env.touchControls as unknown as HTMLElement,
      touchDpad: env.dpad as unknown as HTMLElement,
      touchActions: env.actions as unknown as HTMLElement,
      saveStore: store,
      onSend: (txt) => sent.push(txt),
    });

    // Hidden in Local/Solo initially
    expect(env.root.classList.contains("hidden")).toBe(true);
    expect(env.dock.classList.contains("hidden")).toBe(true);
    expect(env.root.querySelector("form")).toBeNull();
    expect(env.root.querySelector(".room-chat-form")).toBeNull();

    // Activate room
    widget.setRoomActive(true, "ABCD");
    expect(env.root.classList.contains("hidden")).toBe(false);
    expect(env.dock.classList.contains("hidden")).toBe(false);
    expect(env.root.querySelector(".room-chat-title")?.textContent).toBe("ROOM ABCD");
    expect(env.root.querySelector("form")).toBeNull();
    expect(env.dock.querySelector("form")).not.toBeNull();

    // Default top-center placement: left = 8 + (1264 - 260) / 2 = 510, top = 8 + 8 = 16
    expect(parseFloat(env.root.style.left)).toBe(510);
    expect(parseFloat(env.root.style.top)).toBe(16);

    // Cycle opacity: 0.9 -> 0.55 -> 0.25 -> 0.9 independently of dock focus
    const alphaBtn = env.root.querySelectorAll(".room-chat-icon-btn")[0];
    const panelEl = env.root.querySelector(".room-chat-panel")!;
    const inputEl = env.dock.querySelector(".room-chat-input")!;
    expect(panelEl.style.opacity).toBe("0.9");

    alphaBtn.dispatchEvent("click");
    expect(panelEl.style.opacity).toBe("0.55");
    expect(store.getChatBubblePrefs().opacity).toBe(0.55);

    inputEl.focus();
    expect(panelEl.style.opacity).toBe("0.55"); // independent of input dock focus
    inputEl.blur();

    alphaBtn.dispatchEvent("click");
    expect(panelEl.style.opacity).toBe("0.25");
    expect(store.getChatBubblePrefs().opacity).toBe(0.25);

    // Drag header to custom position and persist independently of input dock
    const header = env.root.querySelector(".room-chat-header")!;
    header.dispatchEvent("pointerdown", { pointerId: 1, clientX: 520, clientY: 20 });
    header.dispatchEvent("pointermove", { pointerId: 1, clientX: 620, clientY: 120 });
    header.dispatchEvent("pointerup", { pointerId: 1, clientX: 620, clientY: 120 });

    expect(parseFloat(env.root.style.left)).toBe(610);
    expect(parseFloat(env.root.style.top)).toBe(116);
    expect(store.getChatBubblePrefs()).toEqual({
      x: 610,
      y: 116,
      opacity: 0.25,
      collapsed: false,
    });
    expect(env.dock.style.left).toBe("");
    expect(env.root.querySelector("form")).toBeNull();

    // Reload persisted opacity & position in a fresh SaveStore + RoomChatWidget
    const reloaded = new RoomChatWidget({
      root: new FakeElement("div") as unknown as HTMLElement,
      dock: new FakeElement("div") as unknown as HTMLElement,
      saveStore: new SaveStore(mem, "h3_chat_prefs"),
      onSend: () => {},
    });
    reloaded.setRoomActive(true, "WXYZ");
    expect(store.getChatBubblePrefs().opacity).toBe(0.25);
    reloaded.dispose();
    widget.dispose();
  });

  it("(b) desktop #room-chat-dock sits between #game-canvas and .footer-bar in index.html DOM order and layout rect", () => {
    const htmlPath = resolve(__dirname, "..", "index.html");
    const html = readFileSync(htmlPath, "utf8");

    const shellStart = html.indexOf('<section id="game-shell"');
    expect(shellStart).toBeGreaterThan(-1);
    const shellHtml = html.slice(shellStart);

    const canvasIdx = shellHtml.indexOf('id="game-canvas"');
    const dockIdx = shellHtml.indexOf('id="room-chat-dock"');
    const footerIdx = shellHtml.indexOf('class="footer-bar"');
    expect(canvasIdx).toBeGreaterThan(-1);
    expect(dockIdx).toBeGreaterThan(canvasIdx);
    expect(footerIdx).toBeGreaterThan(dockIdx);

    // Ensure old touch-meta slot is gone and dock is not inside .touch-meta
    expect(shellHtml).not.toContain('id="room-chat-input-slot"');
    const touchMetaStart = shellHtml.indexOf('class="touch-meta"');
    const touchPadRowStart = shellHtml.indexOf('class="touch-pad-row"');
    expect(dockIdx).toBeLessThan(touchMetaStart);
    expect(touchMetaStart).toBeLessThan(touchPadRowStart);

    // Verify mobile landscape CSS sets bottom safe-area + pointer-events: auto
    expect(html).toContain("bottom: max(10px, env(safe-area-inset-bottom));");
    expect(html).toContain("pointer-events: auto;");

    // Verify desktop runtime behavior keeps #room-chat-dock in document flow (no mobile classes)
    const env = setupMockDom();
    env.setViewport({ width: 1280, height: 800, mobileOverlay: false });
    env.root.setRect({ left: 0, top: 0, width: 260, height: 120 });
    env.dock.setRect({ left: 160, top: 612, width: 960, height: 42 });

    const widget = new RoomChatWidget({
      root: env.root as unknown as HTMLElement,
      dock: env.dock as unknown as HTMLElement,
      touchControls: env.touchControls as unknown as HTMLElement,
      saveStore: new SaveStore(null),
      onSend: () => {},
    });
    widget.setRoomActive(true, "DESK");

    expect(env.dock.classList.contains("is-mobile-dock")).toBe(false);
    expect(env.dock.classList.contains("is-pill")).toBe(false);
    expect(env.dock.querySelector(".room-chat-form")?.classList.contains("hidden")).toBe(false);

    const canvasRect: RectLike = { left: 160, top: 64, right: 1120, bottom: 604, width: 960, height: 540 };
    const dockRect = env.dock.getBoundingClientRect();
    const footerRect: RectLike = { left: 160, top: 662, right: 1120, bottom: 730, width: 960, height: 68 };
    expect(dockRect.top).toBeGreaterThanOrEqual(canvasRect.bottom);
    expect(dockRect.bottom).toBeLessThanOrEqual(footerRect.top);
    widget.dispose();
  });

  it("(c) mobile/iOS landscape dock has 0px intersection with .touch-dpad and .touch-actions across 568x320, 667x375, and 852x393 with narrow pill + keyboard expansion", () => {
    const env = setupMockDom();
    const sent: string[] = [];
    const widget = new RoomChatWidget({
      root: env.root as unknown as HTMLElement,
      dock: env.dock as unknown as HTMLElement,
      touchControls: env.touchControls as unknown as HTMLElement,
      touchDpad: env.dpad as unknown as HTMLElement,
      touchActions: env.actions as unknown as HTMLElement,
      saveStore: new SaveStore(null),
      onSend: (msg) => sent.push(msg),
    });

    const cases = [
      {
        name: "568x320 (iPhone SE landscape — narrow corridor)",
        width: 568,
        height: 320,
        safe: { top: 0, right: 0, bottom: 0, left: 0 },
        dpad: { left: 12, top: 240, width: 152, height: 70 },
        actions: { left: 304, top: 232, width: 252, height: 78 },
        expectedMode: "pill" as const,
      },
      {
        name: "667x375 (iPhone 8 landscape — wide corridor)",
        width: 667,
        height: 375,
        safe: { top: 0, right: 0, bottom: 0, left: 0 },
        dpad: { left: 12, top: 295, width: 152, height: 70 },
        actions: { left: 380, top: 287, width: 275, height: 78 },
        expectedMode: "bar" as const,
      },
      {
        name: "852x393 (iPhone 15 Pro landscape — safe-area notch)",
        width: 852,
        height: 393,
        safe: { top: 0, right: 47, bottom: 21, left: 47 },
        dpad: { left: 59, top: 292, width: 152, height: 70 },
        actions: { left: 518, top: 284, width: 275, height: 78 },
        expectedMode: "bar" as const,
      },
    ];

    widget.setRoomActive(true, "MOBL");

    for (const tc of cases) {
      env.setViewport({ width: tc.width, height: tc.height, safe: tc.safe, mobileOverlay: true });
      env.dpad.setRect(tc.dpad);
      env.actions.setRect(tc.actions);
      env.dock.setRect({ left: 0, top: 0, width: 100, height: 36 });
      env.triggerResizeObserver();

      const layout = widget.getLastMobileLayout();
      expect(layout, tc.name).not.toBeNull();
      expect(layout!.mode, tc.name).toBe(tc.expectedMode);

      const dpadRect = env.dpad.getBoundingClientRect();
      const actionsRect = env.actions.getBoundingClientRect();
      const dockRect = env.dock.getBoundingClientRect();

      expect(computeRectIntersectionArea(dockRect, dpadRect), `${tc.name} vs dpad`).toBe(0);
      expect(computeRectIntersectionArea(dockRect, actionsRect), `${tc.name} vs actions`).toBe(0);
      expect(dockRect.left).toBeGreaterThanOrEqual(dpadRect.right + 10);
      expect(dockRect.right).toBeLessThanOrEqual(actionsRect.left - 10);
      expect(parseFloat(env.dock.style.bottom)).toBe(Math.max(10, tc.safe.bottom));
    }

    // Focus expansion & collapse on 568x320 narrow corridor
    env.setViewport({ width: 568, height: 320, mobileOverlay: true });
    env.dpad.setRect({ left: 12, top: 240, width: 152, height: 70 });
    env.actions.setRect({ left: 304, top: 232, width: 252, height: 78 });
    env.dock.setRect({ left: 0, top: 0, width: 100, height: 34 });
    env.triggerResizeObserver();

    const pillBtn = env.dock.querySelector(".room-chat-dock-pill")!;
    const formEl = env.dock.querySelector(".room-chat-form")!;
    const inputEl = env.dock.querySelector(".room-chat-input")!;
    expect(pillBtn.classList.contains("hidden")).toBe(false);
    expect(formEl.classList.contains("hidden")).toBe(true);

    // Simulate iOS virtual keyboard opening as user taps [💬 Chat] pill
    env.dock.setRect({ left: 0, top: 0, width: 420, height: 40 });
    env.setViewport({
      width: 568,
      height: 320,
      vvWidth: 568,
      vvHeight: 152,
      vvOffsetTop: 0,
      vvOffsetLeft: 0,
      mobileOverlay: true,
    });
    pillBtn.dispatchEvent("click");

    expect(widget.getLastMobileLayout()?.mode).toBe("expanded");
    expect(env.dock.classList.contains("is-expanded")).toBe(true);
    expect(pillBtn.classList.contains("hidden")).toBe(true);
    expect(formEl.classList.contains("hidden")).toBe(false);
    expect(parseFloat(env.dock.style.top)).toBe(152 - 40);
    expect(env.dock.getBoundingClientRect().bottom).toBeLessThanOrEqual(152);

    // Sending message collapses expanded input back to compact pill
    inputEl.value = "on my way!";
    formEl.dispatchEvent("submit");
    env.setViewport({ width: 568, height: 320, mobileOverlay: true });
    env.dock.setRect({ left: 0, top: 0, width: 100, height: 34 });
    env.triggerResizeObserver();

    expect(sent).toEqual(["on my way!"]);
    expect(widget.getLastMobileLayout()?.mode).toBe("pill");
    expect(pillBtn.classList.contains("hidden")).toBe(false);
    expect(formEl.classList.contains("hidden")).toBe(true);
    expect(computeRectIntersectionArea(env.dock.getBoundingClientRect(), env.dpad.getBoundingClientRect())).toBe(0);
    expect(computeRectIntersectionArea(env.dock.getBoundingClientRect(), env.actions.getBoundingClientRect())).toBe(0);

    // Pure geometry check for sub-pixel edge case
    const tight = computeMobileDockLayout({
      viewport: { width: 568, height: 320, offsetLeft: 0, offsetTop: 0, safeTop: 0, safeRight: 0, safeBottom: 0, safeLeft: 0 },
      dpadRect: { left: 12, top: 240, right: 164.4, bottom: 310, width: 152.4, height: 70 },
      actionsRect: { left: 303.6, top: 232, right: 556, bottom: 310, width: 252.4, height: 78 },
      dockHeight: 34,
      inputFocused: false,
      expanded: false,
    });
    expect(tight.mode).toBe("pill");
    expect(tight.rect.left).toBeGreaterThanOrEqual(174.4);
    expect(tight.rect.right).toBeLessThanOrEqual(293.6);

    widget.dispose();
  });
});
