import { type CharacterId, type PlayerInput, emptyInput } from "./types.js";

export type TouchAction =
  | "left"
  | "right"
  | "jump"
  | "ability1"
  | "ability2"
  | "ability3";

const ROLE_LABELS: Record<
  CharacterId,
  { ability1: string; ability2: string; ability3: string | null }
> = {
  foxy: {
    ability1: "DASH",
    ability2: "TOSS / ROPE",
    ability3: "DECOY",
  },
  hamsy: {
    ability1: "ROLL",
    ability2: "WRENCH / JET",
    ability3: null,
  },
};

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
 * Tracks active pointer IDs per action so simultaneous thumb presses
 * (e.g., Right + Jump + Dash/Jetpack) never stick or cancel each other.
 */
export class TouchGamepad {
  private readonly pointers = new Map<number, TouchAction>();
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

  private bindEvents(): void {
    const actionBtns = this.root.querySelectorAll<HTMLButtonElement>("[data-touch-action]");

    actionBtns.forEach((btn) => {
      const action = btn.dataset.touchAction as TouchAction | undefined;
      if (!action) return;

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
    const labels = ROLE_LABELS[role];
    this.root.dataset.role = role;

    const btn1 = this.root.querySelector<HTMLButtonElement>('[data-touch-action="ability1"]');
    const btn2 = this.root.querySelector<HTMLButtonElement>('[data-touch-action="ability2"]');
    const btn3 = this.root.querySelector<HTMLButtonElement>('[data-touch-action="ability3"]');

    if (btn1) btn1.textContent = labels.ability1;
    if (btn2) btn2.textContent = labels.ability2;
    if (btn3) {
      if (labels.ability3) {
        btn3.textContent = labels.ability3;
        btn3.style.display = "";
      } else {
        btn3.style.display = "none";
      }
    }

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
