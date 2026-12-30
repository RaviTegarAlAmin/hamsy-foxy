import {
  type CharacterId,
  type PlayerInput,
  type ToolLoadout,
  emptyInput,
} from "@hamsy/engine";

export type TouchAction =
  | "left"
  | "right"
  | "jump"
  | "ability1"
  | "ability2"
  | "ability3";

const DEFAULT_TOOLS: ToolLoadout = {
  foxy: ["dash", "toss", "wire", "decoy"],
  hamsy: ["roll", "wrench", "jetpack", "repulsor"],
};

export interface TouchRoleLabels {
  ability1: string | null;
  ability2: string | null;
  ability3: string | null;
}

export function getTouchLabels(
  role: CharacterId,
  tools: ToolLoadout,
): TouchRoleLabels {
  if (role === "foxy") {
    const ability2: string[] = [];
    if (tools.foxy.includes("toss")) ability2.push("TOSS");
    if (tools.foxy.includes("wire")) ability2.push("ROPE");
    const ability3: string[] = [];
    if (tools.foxy.includes("decoy")) ability3.push("DECOY");
    if (tools.foxy.includes("magnet")) ability3.push("MAGNET");
    return {
      ability1: tools.foxy.includes("dash") ? "DASH" : null,
      ability2: ability2.length > 0 ? ability2.join(" / ") : null,
      ability3: ability3.length > 0 ? ability3.join(" / ") : null,
    };
  }
  const ability2: string[] = [];
  if (tools.hamsy.includes("wrench")) ability2.push("WRENCH");
  if (tools.hamsy.includes("jetpack")) ability2.push("JET");
  return {
    ability1: tools.hamsy.includes("roll") ? "ROLL" : null,
    ability2: ability2.length > 0 ? ability2.join(" / ") : null,
    ability3: tools.hamsy.includes("repulsor") ? "REPULSOR +" : null,
  };
}

/** Clamp a raw thumbstick drag offset to a circular travel radius. */
export function clampStickOffset(
  dx: number,
  dy: number,
  maxRadius: number,
): { x: number; y: number; distance: number } {
  const distance = Math.hypot(dx, dy);
  if (distance === 0 || distance <= maxRadius) {
    return { x: dx, y: dy, distance };
  }
  const scale = maxRadius / distance;
  return { x: dx * scale, y: dy * scale, distance: maxRadius };
}

/** Resolve horizontal stick intent outside a deadzone; vertical drag is cosmetic. */
export function resolveStickDirection(
  offsetX: number,
  deadzone: number,
): "left" | "right" | null {
  if (offsetX < -deadzone) return "left";
  if (offsetX > deadzone) return "right";
  return null;
}

export function mergePlayerInput(a: PlayerInput, b: PlayerInput): PlayerInput {
  return {
    left: a.left || b.left,
    right: a.right || b.right,
    jump: a.jump || b.jump,
    ability1: a.ability1 || b.ability1,
    ability2: a.ability2 || b.ability2,
    ability3: a.ability3 || b.ability3,
  };
}

/**
 * Multi-touch pointer controller for mobile / tablet play.
 * Left thumb drives a clamped virtual joystick; right thumb presses radial
 * action buttons. Tracks active pointer IDs per action so simultaneous thumb
 * presses (e.g., Right + Jump + Dash/Jetpack) never stick or cancel each other.
 */
export class TouchGamepad {
  private readonly pointers = new Map<number, TouchAction>();
  private stickPointerId: number | null = null;
  private stickDir: "left" | "right" | null = null;
  private readonly actionCounts: Record<TouchAction, number> = {
    left: 0,
    right: 0,
    jump: 0,
    ability1: 0,
    ability2: 0,
    ability3: 0,
  };
  private readonly root: HTMLElement;
  private readonly roleToggleBtn: HTMLButtonElement | null;
  private readonly onReset: () => void;
  private localRole: CharacterId = "foxy";
  private lockedRole: CharacterId | null = null;
  private activeTools: ToolLoadout = {
    foxy: [...DEFAULT_TOOLS.foxy],
    hamsy: [...DEFAULT_TOOLS.hamsy],
  };
  private readonly cleanups: Array<() => void> = [];

  constructor(root: HTMLElement, onReset: () => void) {
    this.root = root;
    this.onReset = onReset;
    this.roleToggleBtn = root.querySelector<HTMLButtonElement>("#touch-role-toggle");
    this.bindEvents();
    this.syncLabels();
  }

  get activeRole(): CharacterId {
    return this.lockedRole ?? this.localRole;
  }

  setOnlineRole(role: CharacterId | null): void {
    this.lockedRole = role;
    this.clearAll();
    this.syncLabels();
  }

  /** Updates button labels and visibility from the current level's resolved active tools. */
  setActiveTools(tools: ToolLoadout): void {
    this.activeTools = {
      foxy: [...tools.foxy],
      hamsy: [...tools.hamsy],
    };
    this.syncLabels();
  }

  setVisible(visible: boolean): void {
    this.root.classList.toggle("force-show", visible);
    this.root.classList.toggle("force-hide", !visible);
  }

  isVisible(): boolean {
    if (this.root.classList.contains("force-show")) return true;
    if (this.root.classList.contains("force-hide")) return false;
    return window.matchMedia("(pointer: coarse), (max-width: 900px)").matches;
  }

  readInputFor(role: CharacterId): PlayerInput {
    if (this.activeRole !== role) return emptyInput();
    return {
      left: this.actionCounts.left > 0,
      right: this.actionCounts.right > 0,
      jump: this.actionCounts.jump > 0,
      ability1: this.actionCounts.ability1 > 0,
      ability2: this.actionCounts.ability2 > 0,
      ability3: this.actionCounts.ability3 > 0,
    };
  }

  clearAll(): void {
    this.pointers.clear();
    this.resetStick();
    (Object.keys(this.actionCounts) as TouchAction[]).forEach((k) => {
      this.actionCounts[k] = 0;
    });
    this.root
      .querySelectorAll<HTMLElement>("[data-touch-action].active")
      .forEach((el) => el.classList.remove("active"));
  }

  dispose(): void {
    this.clearAll();
    for (const fn of this.cleanups) fn();
    this.cleanups.length = 0;
  }

  private resetStick(knobEl?: HTMLElement | null, baseEl?: HTMLElement | null): void {
    this.stickPointerId = null;
    if (this.stickDir) {
      this.actionCounts[this.stickDir] = Math.max(0, this.actionCounts[this.stickDir] - 1);
      this.stickDir = null;
    }
    const knob =
      knobEl ?? this.root.querySelector<HTMLElement>(".touch-stick-knob");
    const base = baseEl ?? this.root.querySelector<HTMLElement>(".touch-dpad");
    if (knob) knob.style.transform = "translate3d(0px, 0px, 0)";
    base?.classList.remove("is-dragging", "steer-left", "steer-right");
  }

  private bindEvents(): void {
    const stickEl = this.root.querySelector<HTMLElement>(".touch-dpad");
    const knobEl = this.root.querySelector<HTMLElement>(".touch-stick-knob");

    if (stickEl) {
      const updateStick = (clientX: number, clientY: number): void => {
        const rect = stickEl.getBoundingClientRect();
        const radius = Math.max(1, Math.min(rect.width, rect.height) / 2);
        const knobRect = knobEl?.getBoundingClientRect();
        const knobHalf = Math.max(8, (knobRect?.width ?? radius * 0.9) / 2);
        const maxTravel = Math.max(6, radius - knobHalf);
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const clamped = clampStickOffset(clientX - centerX, clientY - centerY, maxTravel);
        if (knobEl) {
          knobEl.style.transform = `translate3d(${clamped.x.toFixed(1)}px, ${clamped.y.toFixed(1)}px, 0)`;
        }
        const deadzone = Math.max(6, radius * 0.2);
        const next = resolveStickDirection(clamped.x, deadzone);
        if (next === this.stickDir) return;
        if (this.stickDir) {
          this.actionCounts[this.stickDir] = Math.max(0, this.actionCounts[this.stickDir] - 1);
        }
        this.stickDir = next;
        if (next) this.actionCounts[next] += 1;
        stickEl.classList.toggle("steer-left", next === "left");
        stickEl.classList.toggle("steer-right", next === "right");
      };

      const onStickDown = (e: PointerEvent) => {
        e.preventDefault();
        if (this.stickPointerId !== null) return;
        this.stickPointerId = e.pointerId;
        try {
          stickEl.setPointerCapture(e.pointerId);
        } catch {
          // ignore if capture unsupported
        }
        stickEl.classList.add("is-dragging");
        updateStick(e.clientX, e.clientY);
      };

      const onStickMove = (e: PointerEvent) => {
        if (e.pointerId !== this.stickPointerId) return;
        e.preventDefault();
        updateStick(e.clientX, e.clientY);
      };

      const onStickRelease = (e: PointerEvent) => {
        if (e.pointerId !== this.stickPointerId) return;
        this.resetStick(knobEl, stickEl);
      };

      const onContext = (e: Event) => e.preventDefault();

      stickEl.addEventListener("pointerdown", onStickDown);
      stickEl.addEventListener("pointermove", onStickMove);
      stickEl.addEventListener("pointerup", onStickRelease);
      stickEl.addEventListener("pointercancel", onStickRelease);
      stickEl.addEventListener("lostpointercapture", onStickRelease);
      stickEl.addEventListener("contextmenu", onContext);

      this.cleanups.push(() => {
        stickEl.removeEventListener("pointerdown", onStickDown);
        stickEl.removeEventListener("pointermove", onStickMove);
        stickEl.removeEventListener("pointerup", onStickRelease);
        stickEl.removeEventListener("pointercancel", onStickRelease);
        stickEl.removeEventListener("lostpointercapture", onStickRelease);
        stickEl.removeEventListener("contextmenu", onContext);
      });
    }

    const actionBtns = this.root.querySelectorAll<HTMLButtonElement>("[data-touch-action]");

    actionBtns.forEach((btn) => {
      const action = btn.dataset.touchAction as TouchAction | undefined;
      if (!action || (stickEl && (action === "left" || action === "right"))) return;

      const onDown = (e: PointerEvent) => {
        e.preventDefault();
        if (this.pointers.has(e.pointerId)) return;
        try {
          btn.setPointerCapture(e.pointerId);
        } catch {
          // ignore if capture unsupported
        }
        this.pointers.set(e.pointerId, action);
        this.actionCounts[action] += 1;
        btn.classList.add("active");
      };

      const onRelease = (e: PointerEvent) => {
        const held = this.pointers.get(e.pointerId);
        if (!held) return;
        this.pointers.delete(e.pointerId);
        this.actionCounts[held] = Math.max(0, this.actionCounts[held] - 1);
        if (this.actionCounts[held] === 0) {
          btn.classList.remove("active");
        }
      };

      const onContext = (e: Event) => e.preventDefault();

      btn.addEventListener("pointerdown", onDown);
      btn.addEventListener("pointerup", onRelease);
      btn.addEventListener("pointercancel", onRelease);
      btn.addEventListener("lostpointercapture", onRelease);
      btn.addEventListener("contextmenu", onContext);

      this.cleanups.push(() => {
        btn.removeEventListener("pointerdown", onDown);
        btn.removeEventListener("pointerup", onRelease);
        btn.removeEventListener("pointercancel", onRelease);
        btn.removeEventListener("lostpointercapture", onRelease);
        btn.removeEventListener("contextmenu", onContext);
      });
    });

    const resetBtn = this.root.querySelector<HTMLButtonElement>("#touch-reset");
    if (resetBtn) {
      const handleReset = (e: Event) => {
        e.preventDefault();
        this.clearAll();
        this.onReset();
      };
      resetBtn.addEventListener("pointerdown", handleReset);
      this.cleanups.push(() => resetBtn.removeEventListener("pointerdown", handleReset));
    }

    if (this.roleToggleBtn) {
      const handleToggle = (e: Event) => {
        e.preventDefault();
        if (this.lockedRole) return;
        this.localRole = this.localRole === "foxy" ? "hamsy" : "foxy";
        this.clearAll();
        this.syncLabels();
      };
      this.roleToggleBtn.addEventListener("click", handleToggle);
      this.cleanups.push(() =>
        this.roleToggleBtn?.removeEventListener("click", handleToggle),
      );
    }

    const onBlur = () => this.clearAll();
    window.addEventListener("blur", onBlur);
    this.cleanups.push(() => window.removeEventListener("blur", onBlur));
  }

  private syncLabels(): void {
    const role = this.activeRole;
    const labels = getTouchLabels(role, this.activeTools);
    this.root.dataset.role = role;

    const btn1 = this.root.querySelector<HTMLButtonElement>('[data-touch-action="ability1"]');
    const btn2 = this.root.querySelector<HTMLButtonElement>('[data-touch-action="ability2"]');
    const btn3 = this.root.querySelector<HTMLButtonElement>('[data-touch-action="ability3"]');

    const applyLabel = (btn: HTMLButtonElement | null, text: string | null): void => {
      if (!btn) return;
      if (text) {
        btn.textContent = text;
        btn.style.display = "";
        btn.disabled = false;
        btn.removeAttribute("aria-hidden");
      } else {
        btn.style.display = "none";
        btn.disabled = true;
        btn.setAttribute("aria-hidden", "true");
      }
    };
    applyLabel(btn1, labels.ability1);
    applyLabel(btn2, labels.ability2);
    applyLabel(btn3, labels.ability3);

    if (this.roleToggleBtn) {
      if (this.lockedRole) {
        this.roleToggleBtn.textContent =
          role === "foxy" ? "P1 FOXY (ONLINE)" : "P2 HAMSY (ONLINE)";
        this.roleToggleBtn.disabled = true;
      } else {
        this.roleToggleBtn.textContent =
          role === "foxy" ? "CONTROLLING: FOXY ⇄" : "CONTROLLING: HAMSY ⇄";
        this.roleToggleBtn.disabled = false;
      }
    }
  }
}
