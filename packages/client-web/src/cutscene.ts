export type CutsceneSpeaker = "foxy" | "hamsy" | "corvus" | "narrator";

export type CutsceneSceneKind =
  | "moonlit_courtyard"
  | "heirloom_reliquary"
  | "corvus_belfry"
  | "gearworks_descent"
  | "gearworks_core";

export interface CutsceneDialogueLine {
  speaker: CutsceneSpeaker;
  text: string;
}

export interface CutscenePanel {
  id: string;
  sceneKind: CutsceneSceneKind;
  caption?: string;
  dialogue: CutsceneDialogueLine[];
}

export interface CutsceneDef {
  id: string;
  title: string;
  panels: CutscenePanel[];
}

export interface CutscenePlayOptions {
  /** Preview mode exposes Act 1 / Act 2 tabs so both intros can be browsed anytime. */
  preview?: boolean;
  onComplete?: () => void;
}

export const ACT1_INTRO_CUTSCENE: CutsceneDef = {
  id: "act1-intro",
  title: "ACT 1 · THE MIDNIGHT HEIST",
  panels: [
    {
      id: "act1-panel-courtyard",
      sceneKind: "moonlit_courtyard",
      caption: "MIDNIGHT · CLOCKWORK COURTYARD",
      dialogue: [
        {
          speaker: "narrator",
          text: "Midnight settles over the overgrown courtyard. Brass gears tick beneath the moss.",
        },
        {
          speaker: "foxy",
          text: "Hush, Hamsy! The Baron's courier crows just swept past the moonlit wall.",
        },
        {
          speaker: "hamsy",
          text: "Rivets and acorns... I still say we should have packed a bigger wrench.",
        },
      ],
    },
    {
      id: "act1-panel-reliquary",
      sceneKind: "heirloom_reliquary",
      caption: "THE STOLEN HEIRLOOM",
      dialogue: [
        {
          speaker: "narrator",
          text: "Behind an iron-latticed window, a golden locket gleams on a velvet cushion.",
        },
        {
          speaker: "foxy",
          text: "There it is — my family's heirloom! Baron Corvus snatched it right out of the clocktower vault.",
        },
        {
          speaker: "hamsy",
          text: "Guarded by crows, thorns, and far too many gears. So... the usual.",
        },
        {
          speaker: "foxy",
          text: "We slip inside, spring every trap, and take it back before sunrise.",
        },
      ],
    },
    {
      id: "act1-panel-belfry",
      sceneKind: "corvus_belfry",
      caption: "THE BARON'S BELFRY",
      dialogue: [
        {
          speaker: "narrator",
          text: "High in the belfry, a scarlet eye opens beneath a porcelain smile.",
        },
        {
          speaker: "corvus",
          text: "CAW-HA-HA! Come and fetch it, little thieves! My clockwork courtyard is waiting.",
        },
        {
          speaker: "foxy",
          text: "You heard the bird, Hamsy. Into the courtyard — and stay sharp.",
        },
      ],
    },
  ],
};

export const ACT2_INTRO_CUTSCENE: CutsceneDef = {
  id: "act2-intro",
  title: "ACT 2 · INTO THE GEARWORKS",
  panels: [
    {
      id: "act2-panel-descent",
      sceneKind: "gearworks_descent",
      caption: "BENEATH THE ESTATE",
      dialogue: [
        {
          speaker: "narrator",
          text: "Beyond the Belfry Gatehouse, warm brass stairs coil down into the dark.",
        },
        {
          speaker: "hamsy",
          text: "Smell that? Burnt axle grease and hot steam — we're right under the estate.",
        },
        {
          speaker: "foxy",
          text: "Keep your ears sharp. The whole place is ticking.",
        },
      ],
    },
    {
      id: "act2-panel-core",
      sceneKind: "gearworks_core",
      caption: "THE CLOCKWORK HEART",
      dialogue: [
        {
          speaker: "narrator",
          text: "Cogs the size of oak trees grind around a glowing Sunseed Core.",
        },
        {
          speaker: "foxy",
          text: "Whoa... this is where every one of his clockwork dreams gets forged.",
        },
        {
          speaker: "hamsy",
          text: "Then let's jam the works and grab that Sunseed Core before the Baron notices!",
        },
        {
          speaker: "corvus",
          text: "Deeper, vermin... my Grand Gearworks has teeth.",
        },
      ],
    },
  ],
};

const CUTSCENES: readonly CutsceneDef[] = [ACT1_INTRO_CUTSCENE, ACT2_INTRO_CUTSCENE];

const STAGE_CUTSCENE_IDS: Record<string, string> = {
  "act1-1": ACT1_INTRO_CUTSCENE.id,
  "act2-1": ACT2_INTRO_CUTSCENE.id,
};

export function getCutscene(id: string): CutsceneDef | undefined {
  return CUTSCENES.find((def) => def.id === id);
}

/** Returns the intro cutscene id for stages 1-1 / 2-1 (`act1-1` / `act2-1`). */
export function cutsceneForStage(stageId: string): string | null {
  return STAGE_CUTSCENE_IDS[stageId] ?? STAGE_CUTSCENE_IDS[`act${stageId}`] ?? null;
}

// ---------------- Canvas constants & palette ----------------

const W = 960;
const H = 540;

const FONT_STACK = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const font = (weight: number | string, size: number): string =>
  `${weight} ${size}px ${FONT_STACK}`;

const INK = "#0b0f13";
const BRASS = "#c99238";
const AMBER = "#ffd452";
const PARCHMENT = "#f3e4bf";
const MUTED = "#9eb0bc";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const BUBBLE_FONT = font(700, 13);
const BUBBLE_LINE_H = 17;
const BUBBLE_PAD_X = 10;
const BUBBLE_PAD_TOP = 9;
const BUBBLE_BADGE_H = 15;
const BUBBLE_BADGE_GAP = 5;
const BUBBLE_PAD_BOTTOM = 8;
const TYPEWRITER_CPS = 56;

const SPEAKER_STYLE: Record<
  CutsceneSpeaker,
  { label: string; accent: string; badgeText: string }
> = {
  foxy: { label: "FOXY", accent: "#3cc7b2", badgeText: "#0c1a1b" },
  hamsy: { label: "HAMSY", accent: "#ffd452", badgeText: "#1a1406" },
  corvus: { label: "BARON CORVUS", accent: "#ff5c7c", badgeText: "#1a060b" },
  narrator: { label: "NARRATOR", accent: "#2a2118", badgeText: "#f3e4bf" },
};

const SKIP_RECT: Rect = { x: W - 18 - 96, y: 14, w: 96, h: 28 };
const TAB_W = 68;
const TAB_H = 28;

function previewTabRects(): Rect[] {
  const x2 = SKIP_RECT.x - 10 - TAB_W;
  const x1 = x2 - 6 - TAB_W;
  return [
    { x: x1, y: 14, w: TAB_W, h: TAB_H },
    { x: x2, y: 14, w: TAB_W, h: TAB_H },
  ];
}

function computePanelRects(count: number): Rect[] {
  const areaX = 16;
  const areaY = 64;
  const areaW = W - areaX * 2;
  const areaH = 426;
  const gap = 14;
  const cols = Math.max(1, count);
  const panelW = (areaW - gap * (cols - 1)) / cols;
  const rects: Rect[] = [];
  for (let i = 0; i < cols; i += 1) {
    rects.push({ x: areaX + i * (panelW + gap), y: areaY, w: panelW, h: areaH });
  }
  return rects;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function pointInRect(x: number, y: number, r: Rect): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function hexAlpha(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function pathRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [""];
}

// ---------------- Cutscene stage player ----------------

export class CutscenePlayer {
  private overlay: HTMLDivElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private pageBg: HTMLCanvasElement | null = null;

  private def: CutsceneDef | null = null;
  private preview = false;
  private onComplete: (() => void) | null = null;
  private running = false;

  private panelIndex = 0;
  private lineIndex = 0;
  private revealChars = 0;
  private totalChars = 0;
  private currentLines: string[] = [];
  private bubbleH = 0;

  private panelEnteredAt = 0;
  private lineEnteredAt = 0;
  private animTime = 0;
  private lastFrameAt = 0;
  private rafId = 0;

  constructor() {
    window.addEventListener("keydown", this.handleKeyDown, true);
  }

  isActive(): boolean {
    return this.running;
  }

  getCurrentCutsceneId(): string | null {
    return this.running ? (this.def?.id ?? null) : null;
  }

  play(cutsceneId: string, opts?: CutscenePlayOptions): boolean {
    const def = getCutscene(cutsceneId);
    if (!def) return false;
    this.ensureDom();
    if (this.running) this.close(false);
    this.preview = Boolean(opts?.preview);
    this.onComplete = opts?.onComplete ?? null;
    this.startDef(def);
    return true;
  }

  skip(): void {
    if (!this.running) return;
    this.close(false);
  }

  dispose(): void {
    window.removeEventListener("keydown", this.handleKeyDown, true);
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    this.running = false;
    this.overlay?.remove();
    this.overlay = null;
    this.canvas = null;
    this.ctx = null;
    this.pageBg = null;
  }

  private startDef(def: CutsceneDef): void {
    this.def = def;
    this.panelIndex = 0;
    this.lineIndex = 0;
    this.revealChars = 0;
    this.animTime = 0;
    const now = performance.now();
    this.panelEnteredAt = now;
    this.lineEnteredAt = now;
    this.lastFrameAt = now;
    this.layoutCurrentLine();
    this.running = true;
    if (this.overlay) {
      this.overlay.style.display = "flex";
      this.overlay.setAttribute("aria-hidden", "false");
    }
    if (!this.rafId) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private close(completed: boolean): void {
    const cb = this.onComplete;
    this.onComplete = null;
    this.running = false;
    this.def = null;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.overlay) {
      this.overlay.style.display = "none";
      this.overlay.setAttribute("aria-hidden", "true");
    }
    if (completed && cb) cb();
  }

  private switchTo(def: CutsceneDef): void {
    this.onComplete = null;
    this.startDef(def);
  }

  private panelRects(): Rect[] {
    return computePanelRects(this.def?.panels.length ?? 1);
  }

  private layoutCurrentLine(): void {
    const def = this.def;
    const ctx = this.ctx;
    if (!def || !ctx) return;
    const panel = def.panels[this.panelIndex];
    const line = panel?.dialogue[this.lineIndex];
    if (!panel || !line) return;
    const rects = this.panelRects();
    const rect = rects[this.panelIndex];
    const sceneW = rect.w - 16;
    const boxW = sceneW - 20;
    ctx.font = BUBBLE_FONT;
    const lines = wrapText(ctx, line.text, boxW - BUBBLE_PAD_X * 2 - 12);
    this.currentLines = lines;
    this.totalChars = lines.reduce((sum, l) => sum + l.length, 0);
    this.bubbleH =
      BUBBLE_PAD_TOP +
      BUBBLE_BADGE_H +
      BUBBLE_BADGE_GAP +
      lines.length * BUBBLE_LINE_H +
      BUBBLE_PAD_BOTTOM;
  }

  private advance(): void {
    const def = this.def;
    if (!def || !this.running) return;
    if (this.revealChars < this.totalChars) {
      this.revealChars = this.totalChars;
      return;
    }
    const panel = def.panels[this.panelIndex];
    if (!panel) return;
    if (this.lineIndex + 1 < panel.dialogue.length) {
      this.lineIndex += 1;
    } else if (this.panelIndex + 1 < def.panels.length) {
      this.panelIndex += 1;
      this.lineIndex = 0;
      this.panelEnteredAt = performance.now();
    } else {
      this.close(true);
      return;
    }
    this.revealChars = 0;
    this.lineEnteredAt = performance.now();
    this.layoutCurrentLine();
  }

  private isLastTurn(): boolean {
    const def = this.def;
    if (!def) return false;
    const panel = def.panels[this.panelIndex];
    if (!panel) return false;
    return (
      this.panelIndex === def.panels.length - 1 &&
      this.lineIndex === panel.dialogue.length - 1
    );
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (!this.running) return;
    if (e.code === "Space" || e.code === "Enter" || e.code === "NumpadEnter") {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) this.advance();
      return;
    }
    if (e.code === "Escape") {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) this.skip();
      return;
    }
    if (this.preview && (e.code === "Digit1" || e.code === "Digit2")) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) {
        const target = CUTSCENES[e.code === "Digit1" ? 0 : 1];
        if (target) this.switchTo(target);
      }
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (!this.running || !this.canvas || !this.overlay) return;
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      this.advance();
      return;
    }
    const x = ((e.clientX - rect.left) * W) / rect.width;
    const y = ((e.clientY - rect.top) * H) / rect.height;
    const insideCanvas =
      x >= 0 && x <= W && y >= 0 && y <= H && e.target === this.canvas;

    if (insideCanvas && pointInRect(x, y, SKIP_RECT)) {
      this.skip();
      return;
    }
    if (this.preview && insideCanvas) {
      const tabs = previewTabRects();
      for (let i = 0; i < tabs.length; i += 1) {
        if (pointInRect(x, y, tabs[i])) {
          const target = CUTSCENES[i];
          if (target) this.switchTo(target);
          return;
        }
      }
    }
    this.advance();
  };

  private ensureDom(): void {
    if (this.overlay) return;
    const overlay = document.createElement("div");
    overlay.id = "cutscene-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Comic cutscene");
    overlay.setAttribute("aria-hidden", "true");
    overlay.style.position = "fixed";
    overlay.style.inset = "0";
    overlay.style.zIndex = "120";
    overlay.style.display = "none";
    overlay.style.alignItems = "center";
    overlay.style.justifyContent = "center";
    overlay.style.background =
      "radial-gradient(circle at 50% 40%, #13202a 0%, #070b0f 72%)";
    overlay.style.touchAction = "none";
    overlay.style.userSelect = "none";

    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = "min(100vw, calc(100dvh * 16 / 9))";
    canvas.style.maxWidth = "960px";
    canvas.style.height = "auto";
    canvas.style.aspectRatio = "16 / 9";
    canvas.style.maxHeight = "100dvh";
    canvas.style.display = "block";
    canvas.style.imageRendering = "pixelated";
    canvas.style.boxShadow = "0 24px 80px rgba(0, 0, 0, 0.85)";
    canvas.style.cursor = "pointer";
    canvas.style.touchAction = "none";

    overlay.appendChild(canvas);
    document.body.appendChild(overlay);
    overlay.addEventListener("pointerdown", this.handlePointerDown);

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas unavailable for cutscene overlay");
    ctx.imageSmoothingEnabled = false;

    this.overlay = overlay;
    this.canvas = canvas;
    this.ctx = ctx;
    this.pageBg = buildPageBackground();
  }

  private tick = (now: number): void => {
    this.rafId = 0;
    if (!this.running) return;
    const dt = Math.min(0.05, Math.max(0, (now - this.lastFrameAt) / 1000));
    this.lastFrameAt = now;
    this.animTime += dt;
    if (this.revealChars < this.totalChars) {
      this.revealChars = Math.min(this.totalChars, this.revealChars + dt * TYPEWRITER_CPS);
    }
    this.draw(now);
    if (this.running) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  };

  private draw(now: number): void {
    const ctx = this.ctx;
    const def = this.def;
    if (!ctx || !def) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (this.pageBg) {
      ctx.drawImage(this.pageBg, 0, 0);
    } else {
      ctx.fillStyle = "#080d12";
      ctx.fillRect(0, 0, W, H);
    }

    this.drawHeader(ctx, def);
    const rects = computePanelRects(def.panels.length);
    for (let i = 0; i < def.panels.length; i += 1) {
      if (i === this.panelIndex) continue;
      this.drawPanel(ctx, def.panels[i], rects[i], i, false, now);
    }
    const activePanel = def.panels[this.panelIndex];
    const activeRect = rects[this.panelIndex];
    if (activePanel && activeRect) {
      this.drawPanel(ctx, activePanel, activeRect, this.panelIndex, true, now);
    }
    this.drawFooter(ctx, def);
  }

  private drawHeader(ctx: CanvasRenderingContext2D, def: CutsceneDef): void {
    // Small rotating brass gear emblem
    drawGear(ctx, 27, 30, 10, 8, this.animTime * 0.5, "#b57d2c", "#ffd452", 1.5, "#1a120a");

    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.font = font(700, 9);
    ctx.fillStyle = MUTED;
    ctx.fillText("HAMSY & FOXY · COMIC CUTSCENE", 44, 16);

    ctx.font = font(800, 21);
    ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
    ctx.fillText(def.title, 46, 42);
    ctx.fillStyle = AMBER;
    ctx.fillText(def.title, 44, 40);

    // Divider under header
    ctx.strokeStyle = "rgba(201, 146, 56, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(16, 54.5);
    ctx.lineTo(W - 16, 54.5);
    ctx.stroke();

    if (this.preview) {
      const tabs = previewTabRects();
      const labels = ["ACT 1", "ACT 2"];
      for (let i = 0; i < tabs.length; i += 1) {
        const tab = tabs[i];
        const active = CUTSCENES[i]?.id === def.id;
        ctx.fillStyle = active ? "#2a2f35" : "#141a20";
        pathRoundRect(ctx, tab.x, tab.y, tab.w, tab.h, 6);
        ctx.fill();
        ctx.strokeStyle = active ? AMBER : "#4a5a66";
        ctx.lineWidth = active ? 2 : 1.5;
        ctx.stroke();
        ctx.font = font(700, 11);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = active ? AMBER : MUTED;
        ctx.fillText(labels[i] ?? "", tab.x + tab.w / 2, tab.y + tab.h / 2 + 0.5);
      }
    }

    // Skip button
    ctx.fillStyle = "#201419";
    pathRoundRect(ctx, SKIP_RECT.x, SKIP_RECT.y, SKIP_RECT.w, SKIP_RECT.h, 6);
    ctx.fill();
    ctx.strokeStyle = "#ff7b54";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = font(700, 11);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffe6d6";
    ctx.fillText("Skip [Esc]", SKIP_RECT.x + SKIP_RECT.w / 2, SKIP_RECT.y + SKIP_RECT.h / 2 + 0.5);

    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  private drawFooter(ctx: CanvasRenderingContext2D, def: CutsceneDef): void {
    ctx.strokeStyle = "rgba(201, 146, 56, 0.32)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(16, 494.5);
    ctx.lineTo(W - 16, 494.5);
    ctx.stroke();

    const panel = def.panels[this.panelIndex];
    const turns = panel?.dialogue.length ?? 1;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.font = font(700, 12);
    ctx.fillStyle = "#e8dcc0";
    const progress = `PANEL ${this.panelIndex + 1}/${def.panels.length}  ·  TURN ${this.lineIndex + 1}/${turns}`;
    ctx.fillText(progress, 18, 519);

    ctx.textAlign = "right";
    ctx.font = font(700, 11);
    const actionLabel = this.isLastTurn() ? "Finish" : "Next";
    ctx.fillStyle = MUTED;
    const hint = `[Space / Enter / Click / Tap] ${actionLabel}   ·   [Esc] Skip`;
    ctx.fillText(hint, W - 18, 519);
    ctx.textAlign = "left";
  }

  private drawPanel(
    ctx: CanvasRenderingContext2D,
    panel: CutscenePanel,
    rect: Rect,
    index: number,
    active: boolean,
    now: number,
  ): void {
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    let scale = active ? 1.014 + Math.sin(this.animTime * 2.6) * 0.003 : 0.992;
    if (active) {
      const enter = clamp01((now - this.panelEnteredAt) / 380);
      const ease = 1 - Math.pow(1 - enter, 3);
      scale += (1 - ease) * 0.02;
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);

    if (active) {
      ctx.save();
      ctx.shadowColor = "rgba(255, 200, 90, 0.6)";
      ctx.shadowBlur = 18;
      ctx.fillStyle = BRASS;
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      ctx.restore();
    }

    // Outer dark ink frame + brass border
    ctx.fillStyle = "#0d0a09";
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = active ? AMBER : "#8a6a3a";
    ctx.lineWidth = 3;
    ctx.strokeRect(rect.x + 1.5, rect.y + 1.5, rect.w - 3, rect.h - 3);

    // Warm parchment mat
    ctx.fillStyle = active ? "#ecd8ab" : "#b7a075";
    ctx.fillRect(rect.x + 4, rect.y + 4, rect.w - 8, rect.h - 8);

    const scene: Rect = {
      x: rect.x + 8,
      y: rect.y + 8,
      w: rect.w - 16,
      h: rect.h - 16,
    };

    // Procedural scene, clipped to the panel interior
    ctx.save();
    ctx.beginPath();
    ctx.rect(scene.x, scene.y, scene.w, scene.h);
    ctx.clip();
    ctx.save();
    ctx.translate(scene.x, scene.y);
    drawScene(ctx, panel.sceneKind, scene.w, scene.h, this.animTime + index * 1.7);
    ctx.restore();
    if (!active) {
      ctx.fillStyle =
        index < this.panelIndex ? "rgba(7, 11, 15, 0.4)" : "rgba(7, 11, 15, 0.52)";
      ctx.fillRect(scene.x, scene.y, scene.w, scene.h);
    }
    ctx.restore();

    // Inner ink line around scene
    ctx.strokeStyle = "#141016";
    ctx.lineWidth = 2;
    ctx.strokeRect(scene.x + 1, scene.y + 1, scene.w - 2, scene.h - 2);

    // Parchment mat corner rivets
    ctx.fillStyle = active ? BRASS : "#7a6238";
    const rivet = 1.6;
    for (const [rx, ry] of [
      [rect.x + 6, rect.y + 6],
      [rect.x + rect.w - 6, rect.y + 6],
      [rect.x + 6, rect.y + rect.h - 6],
      [rect.x + rect.w - 6, rect.y + rect.h - 6],
    ] as const) {
      ctx.beginPath();
      ctx.arc(rx, ry, rivet, 0, Math.PI * 2);
      ctx.fill();
    }

    if (panel.caption) {
      this.drawCaption(ctx, panel.caption, scene, active);
    }
    this.drawPanelNumber(ctx, index + 1, scene, active);

    if (active) {
      this.drawSpeechBubble(ctx, panel, scene, now);
    }
    ctx.restore();
  }

  private drawCaption(
    ctx: CanvasRenderingContext2D,
    caption: string,
    scene: Rect,
    active: boolean,
  ): void {
    ctx.font = font(700, 9);
    const maxW = scene.w - 14 - 26;
    const lines = wrapText(ctx, caption, maxW);
    let maxLine = 0;
    for (const l of lines) maxLine = Math.max(maxLine, ctx.measureText(l).width);
    const w = Math.min(maxW, maxLine) + 14;
    const h = lines.length * 11 + 8;
    const x = scene.x + 7;
    const y = scene.y + 7;

    ctx.fillStyle = "rgba(8, 10, 12, 0.45)";
    ctx.fillRect(x + 2, y + 2, w, h);
    ctx.fillStyle = active ? "#f0dfb6" : "#c9b78e";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = active ? BRASS : "#806432";
    ctx.fillRect(x, y, 3, h);
    ctx.strokeStyle = "#141016";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);

    ctx.fillStyle = "#1c1712";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    for (let i = 0; i < lines.length; i += 1) {
      ctx.fillText(lines[i] ?? "", x + 8, y + 13 + i * 11);
    }
  }

  private drawPanelNumber(
    ctx: CanvasRenderingContext2D,
    n: number,
    scene: Rect,
    active: boolean,
  ): void {
    const cx = scene.x + scene.w - 17;
    const cy = scene.y + 17;
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fillStyle = active ? AMBER : "#1a2229";
    ctx.fill();
    ctx.strokeStyle = active ? "#141016" : BRASS;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = font(800, 11);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = active ? "#141016" : "#e8d8b6";
    ctx.fillText(String(n), cx, cy + 0.5);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  private drawSpeechBubble(
    ctx: CanvasRenderingContext2D,
    panel: CutscenePanel,
    scene: Rect,
    now: number,
  ): void {
    const line = panel.dialogue[this.lineIndex];
    if (!line) return;
    const style = SPEAKER_STYLE[line.speaker];
    const lines = this.currentLines;
    const bubbleH = this.bubbleH;
    const bx = scene.x + 10;
    const bw = scene.w - 20;
    const by = scene.y + scene.h - 14 - bubbleH;

    const age = clamp01((now - this.lineEnteredAt) / 140);
    const popScale = 0.94 + 0.06 * (1 - Math.pow(1 - age, 3));

    ctx.save();
    ctx.translate(bx + bw / 2, by + bubbleH);
    ctx.scale(popScale, popScale);
    ctx.translate(-(bx + bw / 2), -(by + bubbleH));

    const bottom = by + bubbleH;
    // Tail (drawn before the body so its base seam is hidden)
    if (line.speaker === "foxy" || line.speaker === "hamsy") {
      const tailLeft = line.speaker === "foxy";
      const t1 = tailLeft ? bx + bw * 0.18 : bx + bw * 0.68;
      const t2 = tailLeft ? bx + bw * 0.3 : bx + bw * 0.8;
      const tipX = tailLeft ? bx + bw * 0.12 : bx + bw * 0.86;
      ctx.fillStyle = "#f6e9c8";
      ctx.beginPath();
      ctx.moveTo(t1, bottom - 2);
      ctx.lineTo(t2, bottom - 2);
      ctx.lineTo(tipX, bottom + 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#141016";
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "round";
      ctx.stroke();
    } else if (line.speaker === "corvus") {
      const tx = bx + bw * 0.62;
      ctx.fillStyle = "#ffe8d8";
      ctx.beginPath();
      ctx.moveTo(tx, bottom - 2);
      ctx.lineTo(tx + 14, bottom - 2);
      ctx.lineTo(tx - 2, bottom + 10);
      ctx.lineTo(tx - 10, bottom + 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#141016";
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "round";
      ctx.stroke();
    }

    // Bubble shadow
    ctx.fillStyle = "rgba(7, 9, 12, 0.35)";
    if (line.speaker === "corvus") {
      traceShoutBubble(ctx, bx + 2.5, by + 2.5, bw, bubbleH);
      ctx.fill();
    } else {
      pathRoundRect(ctx, bx + 2.5, by + 2.5, bw, bubbleH, line.speaker === "narrator" ? 2 : 10);
      ctx.fill();
    }

    // Bubble body
    if (line.speaker === "narrator") {
      ctx.fillStyle = "#f0e0ba";
      pathRoundRect(ctx, bx, by, bw, bubbleH, 2);
      ctx.fill();
      ctx.strokeStyle = "#3a2c1a";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = "rgba(58, 44, 26, 0.45)";
      ctx.lineWidth = 1;
      pathRoundRect(ctx, bx + 3, by + 3, bw - 6, bubbleH - 6, 1);
      ctx.stroke();
    } else if (line.speaker === "corvus") {
      ctx.fillStyle = "#ffe8d8";
      traceShoutBubble(ctx, bx, by, bw, bubbleH);
      ctx.fill();
      ctx.strokeStyle = "#141016";
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "round";
      ctx.stroke();
    } else {
      ctx.fillStyle = "#f6e9c8";
      pathRoundRect(ctx, bx, by, bw, bubbleH, 10);
      ctx.fill();
      ctx.strokeStyle = "#141016";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Speaker badge
    ctx.font = font(800, 10);
    const badgeW = ctx.measureText(style.label).width + 16;
    const badgeX = bx + BUBBLE_PAD_X;
    const badgeY = by + BUBBLE_PAD_TOP;
    ctx.fillStyle = style.accent;
    pathRoundRect(ctx, badgeX, badgeY, badgeW, BUBBLE_BADGE_H, 4);
    ctx.fill();
    ctx.strokeStyle = "#141016";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = style.badgeText;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(style.label, badgeX + 8, badgeY + BUBBLE_BADGE_H / 2 + 0.5);

    // Revealed dialogue text
    ctx.font = BUBBLE_FONT;
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = line.speaker === "corvus" ? "#2b1016" : "#221a12";
    const textX = bx + BUBBLE_PAD_X;
    const firstBaseline = by + BUBBLE_PAD_TOP + BUBBLE_BADGE_H + BUBBLE_BADGE_GAP + 12;
    let remaining = Math.floor(this.revealChars);
    for (let i = 0; i < lines.length; i += 1) {
      const full = lines[i] ?? "";
      if (remaining <= 0) break;
      const shown = full.slice(0, Math.min(full.length, remaining));
      remaining -= full.length;
      if (shown) {
        ctx.fillText(shown, textX, firstBaseline + i * BUBBLE_LINE_H);
      }
    }

    // Continue indicator once the line is fully revealed
    if (this.revealChars >= this.totalChars) {
      const bob = Math.sin(now / 150) * 1.4;
      const ix = bx + bw - 15;
      const iy = by + bubbleH - 11 + bob;
      ctx.fillStyle = style.accent;
      ctx.beginPath();
      if (line.speaker === "narrator") {
        // Narrator accent is dark ink; use brass for contrast on parchment.
        ctx.fillStyle = "#8a5a1c";
      }
      if (this.isLastTurn()) {
        ctx.moveTo(ix - 3, iy - 3);
        ctx.lineTo(ix + 4, iy);
        ctx.lineTo(ix - 3, iy + 3);
      } else {
        ctx.moveTo(ix - 4, iy - 3);
        ctx.lineTo(ix + 4, iy - 3);
        ctx.lineTo(ix, iy + 4);
      }
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }
}

function traceShoutBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const n = Math.max(3, Math.round(w / 46));
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 0; i < n; i += 1) {
    const x0 = x + (w * i) / n;
    const x1 = x + (w * (i + 1)) / n;
    ctx.lineTo((x0 + x1) / 2, y - 4);
    ctx.lineTo(x1, y);
  }
  const ym = y + h / 2;
  ctx.lineTo(x + w + 4, ym);
  ctx.lineTo(x + w, y + h);
  for (let i = 0; i < n; i += 1) {
    const x0 = x + w - (w * i) / n;
    const x1 = x + w - (w * (i + 1)) / n;
    ctx.lineTo((x0 + x1) / 2, y + h + 4);
    ctx.lineTo(x1, y + h);
  }
  ctx.lineTo(x - 4, ym);
  ctx.closePath();
}

// ---------------- Page backdrop ----------------

function buildPageBackground(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  const g = ctx.createRadialGradient(W / 2, H * 0.44, 80, W / 2, H * 0.44, 620);
  g.addColorStop(0, "#15232c");
  g.addColorStop(0.55, "#0c141b");
  g.addColorStop(1, "#070b0f");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Subtle woodcut hatch lines
  ctx.strokeStyle = "rgba(201, 146, 56, 0.035)";
  ctx.lineWidth = 1;
  for (let i = -H; i < W; i += 12) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + H, H);
    ctx.stroke();
  }
  // Deterministic paper specks
  let seed = 1337;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < 320; i += 1) {
    const px = rand() * W;
    const py = rand() * H;
    ctx.fillStyle = `rgba(243, 228, 191, ${0.02 + rand() * 0.035})`;
    ctx.fillRect(px, py, 1, 1);
  }
  // Vignette
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.85);
  v.addColorStop(0, "rgba(0, 0, 0, 0)");
  v.addColorStop(1, "rgba(0, 0, 0, 0.55)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  return c;
}

// ---------------- Procedural Hi-Bit scenes ----------------

function drawScene(
  ctx: CanvasRenderingContext2D,
  kind: CutsceneSceneKind,
  w: number,
  h: number,
  t: number,
): void {
  switch (kind) {
    case "moonlit_courtyard":
      drawMoonlitCourtyard(ctx, w, h, t);
      break;
    case "heirloom_reliquary":
      drawHeirloomReliquary(ctx, w, h, t);
      break;
    case "corvus_belfry":
      drawCorvusBelfry(ctx, w, h, t);
      break;
    case "gearworks_descent":
      drawGearworksDescent(ctx, w, h, t);
      break;
    case "gearworks_core":
      drawGearworksCore(ctx, w, h, t);
      break;
  }
}

function drawGear(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  teeth: number,
  rotation: number,
  fill: string,
  rim: string,
  lineWidth: number,
  hubFill: string,
): void {
  if (radius <= 0) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  const innerR = radius * 0.82;
  const step = (Math.PI * 2) / teeth;
  ctx.beginPath();
  for (let i = 0; i < teeth; i += 1) {
    const a0 = i * step;
    ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    ctx.lineTo(Math.cos(a0 + step * 0.22) * radius, Math.sin(a0 + step * 0.22) * radius);
    ctx.lineTo(Math.cos(a0 + step * 0.56) * radius, Math.sin(a0 + step * 0.56) * radius);
    ctx.lineTo(Math.cos(a0 + step * 0.78) * innerR, Math.sin(a0 + step * 0.78) * innerR);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = lineWidth;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.36, 0, Math.PI * 2);
  ctx.fillStyle = hubFill;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPolarityPillar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  height: number,
  color: string,
  t: number,
): void {
  const pulse = 0.7 + 0.3 * Math.sin(t * 2 + x * 0.02);
  const cy = y + height * 0.3;
  const glow = ctx.createRadialGradient(x, cy, 2, x, cy, 52);
  glow.addColorStop(0, hexAlpha(color, 0.34 * pulse));
  glow.addColorStop(1, hexAlpha(color, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, cy, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#2d2333";
  ctx.fillRect(x - 5, y, 10, height);
  ctx.fillStyle = color;
  for (let yy = y + 8; yy < y + height - 8; yy += 14) {
    ctx.globalAlpha = 0.55 + 0.35 * pulse;
    ctx.fillRect(x - 5, yy, 10, 4);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y + 4, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y + height - 4, 4, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------- Character silhouettes ----------------

function drawFoxySilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  h: number,
  facing: 1 | -1 = 1,
): void {
  const S = "#0b141a";
  const ORANGE = "#e86f2c";
  const EYE = "#3cc7b2";
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(facing, 1);

  // Bushy tail
  ctx.fillStyle = S;
  ctx.beginPath();
  ctx.moveTo(-h * 0.12, -h * 0.34);
  ctx.quadraticCurveTo(-h * 0.72, -h * 0.72, -h * 0.86, -h * 0.34);
  ctx.quadraticCurveTo(-h * 0.95, -h * 0.12, -h * 0.58, -h * 0.1);
  ctx.quadraticCurveTo(-h * 0.32, -h * 0.08, -h * 0.16, -h * 0.14);
  ctx.closePath();
  ctx.fill();
  // Tail tip
  ctx.fillStyle = ORANGE;
  ctx.beginPath();
  ctx.moveTo(-h * 0.78, -h * 0.5);
  ctx.quadraticCurveTo(-h * 0.96, -h * 0.36, -h * 0.84, -h * 0.24);
  ctx.quadraticCurveTo(-h * 0.72, -h * 0.28, -h * 0.66, -h * 0.42);
  ctx.closePath();
  ctx.fill();

  // Legs
  ctx.fillStyle = S;
  ctx.fillRect(-h * 0.2, -h * 0.2, h * 0.14, h * 0.2);
  ctx.fillRect(h * 0.05, -h * 0.2, h * 0.14, h * 0.2);

  // Body
  ctx.beginPath();
  ctx.ellipse(h * 0.02, -h * 0.4, h * 0.21, h * 0.27, 0, 0, Math.PI * 2);
  ctx.fill();

  // Scarf
  ctx.fillStyle = ORANGE;
  ctx.fillRect(-h * 0.15, -h * 0.59, h * 0.38, h * 0.08);
  ctx.fillRect(-h * 0.22, -h * 0.54, h * 0.12, h * 0.2);

  // Head
  ctx.fillStyle = S;
  ctx.beginPath();
  ctx.arc(h * 0.08, -h * 0.76, h * 0.19, 0, Math.PI * 2);
  ctx.fill();

  // Ears
  ctx.beginPath();
  ctx.moveTo(-h * 0.06, -h * 0.88);
  ctx.lineTo(-h * 0.08, -h * 1.08);
  ctx.lineTo(h * 0.08, -h * 0.94);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(h * 0.1, -h * 0.92);
  ctx.lineTo(h * 0.2, -h * 1.1);
  ctx.lineTo(h * 0.26, -h * 0.88);
  ctx.closePath();
  ctx.fill();

  // Snout
  ctx.beginPath();
  ctx.moveTo(h * 0.2, -h * 0.8);
  ctx.lineTo(h * 0.48, -h * 0.72);
  ctx.lineTo(h * 0.2, -h * 0.65);
  ctx.closePath();
  ctx.fill();

  // Eye glint & nose
  ctx.fillStyle = EYE;
  ctx.fillRect(h * 0.15, -h * 0.82, h * 0.07, h * 0.06);
  ctx.fillStyle = ORANGE;
  ctx.fillRect(h * 0.43, -h * 0.75, h * 0.06, h * 0.05);
  ctx.restore();
}

function drawHamsySilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  h: number,
  facing: 1 | -1 = 1,
): void {
  const S = "#101a20";
  const AMBER = "#ffd452";
  const LEATHER = "#3a2a1e";
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(facing, 1);

  // Wrench strapped on back
  ctx.fillStyle = "#6e5a44";
  ctx.fillRect(-h * 0.46, -h * 0.72, h * 0.09, h * 0.42);
  ctx.beginPath();
  ctx.arc(-h * 0.415, -h * 0.78, h * 0.13, 0, Math.PI * 2);
  ctx.fill();

  // Ears
  ctx.fillStyle = S;
  ctx.beginPath();
  ctx.arc(-h * 0.26, -h * 0.76, h * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(h * 0.2, -h * 0.78, h * 0.13, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.fillRect(-h * 0.26, -h * 0.16, h * 0.16, h * 0.16);
  ctx.fillRect(h * 0.08, -h * 0.16, h * 0.16, h * 0.16);

  // Round body
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.4, h * 0.4, h * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Belt + buckle
  ctx.fillStyle = "#6b4f2a";
  ctx.fillRect(-h * 0.36, -h * 0.28, h * 0.72, h * 0.09);
  ctx.fillStyle = AMBER;
  ctx.fillRect(h * 0.04, -h * 0.29, h * 0.12, h * 0.11);

  // Aviator cap dome + brim
  ctx.fillStyle = LEATHER;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.68, h * 0.32, h * 0.14, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-h * 0.32, -h * 0.68, h * 0.64, h * 0.07);
  ctx.fillRect(h * 0.1, -h * 0.68, h * 0.28, h * 0.06);

  // Eye glint & nose
  ctx.fillStyle = AMBER;
  ctx.fillRect(h * 0.14, -h * 0.55, h * 0.07, h * 0.06);
  ctx.fillStyle = "#2a2018";
  ctx.fillRect(h * 0.36, -h * 0.44, h * 0.06, h * 0.05);
  ctx.restore();
}

function drawCorvusSilhouette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  s: number,
  t: number,
): void {
  const S = "#060a0f";
  const RIM = "#c99238";
  ctx.save();
  ctx.translate(cx, baseY);

  // Cloak + spread wings with jagged feather tips
  ctx.fillStyle = S;
  ctx.beginPath();
  ctx.moveTo(-s * 0.2, -s * 0.72);
  ctx.lineTo(-s * 0.95, -s * 0.58);
  ctx.lineTo(-s * 0.8, -s * 0.44);
  ctx.lineTo(-s * 0.96, -s * 0.34);
  ctx.lineTo(-s * 0.72, -s * 0.28);
  ctx.lineTo(-s * 0.84, -s * 0.14);
  ctx.lineTo(-s * 0.46, -s * 0.1);
  ctx.lineTo(-s * 0.36, 0);
  ctx.lineTo(s * 0.38, 0);
  ctx.lineTo(s * 0.78, -s * 0.16);
  ctx.lineTo(s * 0.68, -s * 0.3);
  ctx.lineTo(s * 0.98, -s * 0.36);
  ctx.lineTo(s * 0.82, -s * 0.5);
  ctx.lineTo(s * 0.96, -s * 0.62);
  ctx.lineTo(s * 0.22, -s * 0.74);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(126, 166, 190, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.lineJoin = "round";
  ctx.stroke();

  // Ruff / collar spikes
  ctx.beginPath();
  ctx.moveTo(-s * 0.34, -s * 0.74);
  ctx.lineTo(-s * 0.36, -s * 0.56);
  ctx.lineTo(-s * 0.22, -s * 0.66);
  ctx.lineTo(-s * 0.14, -s * 0.54);
  ctx.lineTo(0, -s * 0.64);
  ctx.lineTo(s * 0.14, -s * 0.54);
  ctx.lineTo(s * 0.24, -s * 0.66);
  ctx.lineTo(s * 0.4, -s * 0.56);
  ctx.lineTo(s * 0.34, -s * 0.74);
  ctx.closePath();
  ctx.fill();

  // Head
  ctx.beginPath();
  ctx.arc(s * 0.04, -s * 0.84, s * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(126, 166, 190, 0.32)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Crest feathers
  ctx.beginPath();
  ctx.moveTo(-s * 0.04, -s * 0.95);
  ctx.lineTo(-s * 0.16, -s * 1.1);
  ctx.lineTo(0, -s * 0.98);
  ctx.lineTo(-s * 0.02, -s * 1.12);
  ctx.lineTo(s * 0.1, -s * 0.96);
  ctx.closePath();
  ctx.fill();

  // Beak
  ctx.beginPath();
  ctx.moveTo(s * 0.12, -s * 0.9);
  ctx.lineTo(s * 0.55, -s * 0.81);
  ctx.lineTo(s * 0.14, -s * 0.74);
  ctx.closePath();
  ctx.fill();

  // Beak ridge highlight
  ctx.strokeStyle = "rgba(201, 146, 56, 0.6)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(s * 0.16, -s * 0.86);
  ctx.lineTo(s * 0.46, -s * 0.81);
  ctx.stroke();

  // Brass gear epaulettes
  drawGear(ctx, -s * 0.3, -s * 0.68, s * 0.06, 7, t * 0.2, "#7a5a2a", RIM, 1, "#1a120c");
  drawGear(ctx, s * 0.3, -s * 0.68, s * 0.06, 7, -t * 0.2, "#7a5a2a", RIM, 1, "#1a120c");

  // Glowing scarlet eye + brass monocle
  const pulse = 0.75 + 0.25 * Math.sin(t * 5);
  const ex = s * 0.1;
  const ey = -s * 0.86;
  const g = ctx.createRadialGradient(ex, ey, 1, ex, ey, s * 0.18);
  g.addColorStop(0, `rgba(255, 92, 124, ${0.85 * pulse})`);
  g.addColorStop(1, "rgba(255, 92, 124, 0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(ex, ey, s * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ff5c7c";
  ctx.beginPath();
  ctx.arc(ex, ey, s * 0.035, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffe0e6";
  ctx.beginPath();
  ctx.arc(ex, ey, s * 0.015, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = RIM;
  ctx.lineWidth = Math.max(1.5, s * 0.012);
  ctx.beginPath();
  ctx.arc(ex, ey, s * 0.07, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ex - s * 0.05, ey + s * 0.05);
  ctx.quadraticCurveTo(s * 0.02, -s * 0.62, s * 0.24, -s * 0.62);
  ctx.stroke();

  // Wing rim light
  ctx.strokeStyle = "rgba(201, 146, 56, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-s * 0.2, -s * 0.72);
  ctx.lineTo(-s * 0.95, -s * 0.58);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s * 0.22, -s * 0.74);
  ctx.lineTo(s * 0.96, -s * 0.62);
  ctx.stroke();
  ctx.restore();
}

function drawGuardCrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  t: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#080b0f";
  // Body
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.35, s * 0.5, s * 0.36, -0.2, 0, Math.PI * 2);
  ctx.fill();
  // Head
  ctx.beginPath();
  ctx.arc(s * 0.34, -s * 0.72, s * 0.26, 0, Math.PI * 2);
  ctx.fill();
  // Beak
  ctx.beginPath();
  ctx.moveTo(s * 0.52, -s * 0.78);
  ctx.lineTo(s * 0.95, -s * 0.68);
  ctx.lineTo(s * 0.5, -s * 0.6);
  ctx.closePath();
  ctx.fill();
  // Tail
  ctx.beginPath();
  ctx.moveTo(-s * 0.3, -s * 0.3);
  ctx.lineTo(-s * 0.85, -s * 0.12);
  ctx.lineTo(-s * 0.55, -s * 0.02);
  ctx.lineTo(-s * 0.25, -s * 0.12);
  ctx.closePath();
  ctx.fill();
  // Legs
  ctx.fillRect(-s * 0.1, -s * 0.05, s * 0.08, s * 0.12);
  ctx.fillRect(s * 0.1, -s * 0.05, s * 0.08, s * 0.12);
  // Scarlet eye glint
  const blink = 0.65 + 0.35 * Math.sin(t * 1.8);
  ctx.fillStyle = `rgba(255, 92, 124, ${blink})`;
  ctx.fillRect(s * 0.34, -s * 0.78, s * 0.12, s * 0.1);
  ctx.restore();
}

// ---------------- Scene 1: Moonlit Courtyard ----------------

function drawMoonlitCourtyard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#0e1e2a");
  sky.addColorStop(0.55, "#193947");
  sky.addColorStop(1, "#11242a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Stars
  for (let i = 0; i < 28; i += 1) {
    const sx = (i * 71 + 13) % Math.floor(w);
    const sy = (i * 47 + 11) % Math.floor(h * 0.5);
    const tw = 0.5 + 0.5 * Math.sin(t * 2 + i * 1.3);
    ctx.globalAlpha = 0.3 + 0.6 * tw;
    ctx.fillStyle = i % 4 === 0 ? "#bfe8e2" : "#f3e6c4";
    const sz = i % 6 === 0 ? 2 : 1;
    ctx.fillRect(sx, sy, sz, sz);
  }
  ctx.globalAlpha = 1;

  // Moon with halo & craters
  const mx = w * 0.72;
  const my = h * 0.17;
  const mr = Math.max(20, Math.min(w, h) * 0.09);
  const halo = ctx.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 3);
  halo.addColorStop(0, "rgba(244, 230, 190, 0.3)");
  halo.addColorStop(1, "rgba(244, 230, 190, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(mx, my, mr * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f2e4bf";
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d8c69c";
  ctx.beginPath();
  ctx.arc(mx - mr * 0.3, my - mr * 0.15, mr * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mx + mr * 0.25, my + mr * 0.28, mr * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mx + mr * 0.12, my - mr * 0.4, mr * 0.11, 0, Math.PI * 2);
  ctx.fill();

  const groundY = h * 0.6;

  // Distant clocktower
  const tx = w * 0.2;
  const tw = w * 0.16;
  const tt = h * 0.18;
  ctx.fillStyle = "#142c36";
  ctx.fillRect(tx, tt, tw, groundY - tt);
  ctx.beginPath();
  ctx.moveTo(tx - 6, tt);
  ctx.lineTo(tx + tw / 2, tt - h * 0.11);
  ctx.lineTo(tx + tw + 6, tt);
  ctx.closePath();
  ctx.fill();

  const ccx = tx + tw / 2;
  const ccy = tt + (groundY - tt) * 0.32;
  const cr = Math.min(tw * 0.34, h * 0.055);
  ctx.fillStyle = BRASS;
  ctx.beginPath();
  ctx.arc(ccx, ccy, cr, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#152630";
  ctx.beginPath();
  ctx.arc(ccx, ccy, cr * 0.76, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ccx, ccy);
  ctx.lineTo(ccx + Math.cos(t * 0.3) * cr * 0.55, ccy + Math.sin(t * 0.3) * cr * 0.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ccx, ccy);
  ctx.lineTo(
    ccx + Math.cos(t * 0.08 + 1.2) * cr * 0.4,
    ccy + Math.sin(t * 0.08 + 1.2) * cr * 0.4,
  );
  ctx.stroke();

  // Lit tower windows
  ctx.fillStyle = "rgba(255, 212, 82, 0.5)";
  for (let i = 0; i < 3; i += 1) {
    ctx.fillRect(tx + tw * 0.28, tt + (groundY - tt) * (0.55 + i * 0.12), tw * 0.2, h * 0.025);
  }

  // Distant canopy silhouettes
  ctx.fillStyle = "#142c36";
  for (let i = 0; i < 5; i += 1) {
    const bx = w * 0.05 + i * w * 0.23;
    const by = groundY - h * (0.06 + (i % 2) * 0.04);
    const br = Math.min(w, h) * 0.1;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx + br * 0.7, by + 6, br * 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(bx - 2, by, 5, groundY - by);
  }

  // Midground courtyard wall with moss
  ctx.fillStyle = "#26333d";
  ctx.fillRect(0, groundY, w, h - groundY);
  ctx.fillStyle = "#3a4a52";
  ctx.fillRect(0, groundY, w, 5);
  ctx.fillStyle = "#2e5a45";
  for (let i = 0; i < 6; i += 1) {
    ctx.fillRect((i * w) / 6 + 4, groundY - 2, (w / 6) * 0.45, 4);
  }

  // Stone block lines
  ctx.strokeStyle = "#1c2830";
  ctx.lineWidth = 1.5;
  for (let row = 0; row < 4; row += 1) {
    const ly = groundY + 16 + row * 26;
    if (ly >= h) break;
    ctx.beginPath();
    ctx.moveTo(0, ly);
    ctx.lineTo(w, ly);
    ctx.stroke();
    for (let col = 0; col < 5; col += 1) {
      const lx = ((col + (row % 2 ? 0.5 : 0)) * w) / 4.5 % w;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx, Math.min(ly + 26, h));
      ctx.stroke();
    }
  }

  // Hanging vines from the top edge
  ctx.fillStyle = "#17343b";
  for (let i = 0; i < 4; i += 1) {
    const vx = w * (0.06 + i * 0.29);
    const vh = h * (0.12 + (i % 2) * 0.07);
    ctx.fillRect(vx, 0, 3, vh);
    for (let k = 0; k < 4; k += 1) {
      ctx.fillRect(vx - 4 + (k % 2) * 6, vh * 0.2 + k * vh * 0.2, 8, 4);
    }
  }

  // Lantern on the wall
  const lx = w * 0.8;
  const ly = groundY - 16;
  const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 44);
  lg.addColorStop(0, "rgba(255, 212, 82, 0.5)");
  lg.addColorStop(1, "rgba(255, 212, 82, 0)");
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(lx, ly, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = BRASS;
  ctx.fillRect(lx - 4, ly - 8, 8, 12);
  ctx.fillStyle = "#ffe7a6";
  ctx.fillRect(lx - 2, ly - 6, 4, 8);

  // Heroes on the wall top
  drawHamsySilhouette(ctx, w * 0.58, groundY + 2, 30, -1);
  drawFoxySilhouette(ctx, w * 0.36, groundY + 2, 40, 1);

  // Foreground foliage corners
  ctx.fillStyle = "#0b1a20";
  ctx.beginPath();
  ctx.arc(0, h, w * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w, h, w * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------- Scene 2: Heirloom Reliquary ----------------

function drawHeirloomReliquary(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
): void {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#191420");
  bg.addColorStop(0.55, "#2a1d24");
  bg.addColorStop(1, "#171219");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Back columns
  ctx.fillStyle = "#2f2320";
  ctx.fillRect(w * 0.08, 0, w * 0.1, h);
  ctx.fillRect(w * 0.82, 0, w * 0.1, h);
  ctx.fillStyle = BRASS;
  ctx.fillRect(w * 0.07, h * 0.16, w * 0.12, 5);
  ctx.fillRect(w * 0.81, h * 0.16, w * 0.12, 5);
  ctx.fillRect(w * 0.07, h * 0.58, w * 0.12, 5);
  ctx.fillRect(w * 0.81, h * 0.58, w * 0.12, 5);

  // Wall gears
  drawGear(ctx, w * 0.2, h * 0.26, Math.min(w * 0.1, 30), 10, t * 0.2, "#33262a", "#5e3d28", 2, "#1a1216");
  drawGear(ctx, w * 0.8, h * 0.32, Math.min(w * 0.085, 26), 9, -t * 0.24, "#33262a", "#5e3d28", 2, "#1a1216");

  // Arched night window
  const wx = w * 0.34;
  const ww = w * 0.32;
  const wy = h * 0.12;
  const wh = h * 0.42;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(wx, wy + wh);
  ctx.lineTo(wx, wy + ww * 0.5);
  ctx.arc(wx + ww / 2, wy + ww * 0.5, ww / 2, Math.PI, 0);
  ctx.lineTo(wx + ww, wy + wh);
  ctx.closePath();
  ctx.clip();
  const night = ctx.createLinearGradient(0, wy, 0, wy + wh);
  night.addColorStop(0, "#0e1e2a");
  night.addColorStop(1, "#193947");
  ctx.fillStyle = night;
  ctx.fillRect(wx, wy, ww, wh);
  ctx.fillStyle = "#f2e4bf";
  ctx.beginPath();
  ctx.arc(wx + ww * 0.7, wy + wh * 0.28, ww * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(243, 230, 196, 0.75)";
  for (let i = 0; i < 5; i += 1) {
    ctx.fillRect(wx + (i * ww) / 5 + 6, wy + wh * (0.15 + (i % 3) * 0.12), 2, 2);
  }
  ctx.restore();

  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(wx, wy + wh);
  ctx.lineTo(wx, wy + ww * 0.5);
  ctx.arc(wx + ww / 2, wy + ww * 0.5, ww / 2, Math.PI, 0);
  ctx.lineTo(wx + ww, wy + wh);
  ctx.stroke();

  // Window bars
  ctx.strokeStyle = "#0d0f14";
  ctx.lineWidth = 3;
  for (let i = 1; i < 3; i += 1) {
    const lx = wx + (ww * i) / 3;
    ctx.beginPath();
    ctx.moveTo(lx, wy + 4);
    ctx.lineTo(lx, wy + wh);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(wx, wy + wh * 0.55);
  ctx.lineTo(wx + ww, wy + wh * 0.55);
  ctx.stroke();

  // Spotlight cone from above
  ctx.fillStyle = "rgba(255, 212, 82, 0.09)";
  ctx.beginPath();
  ctx.moveTo(w * 0.44, 0);
  ctx.lineTo(w * 0.56, 0);
  ctx.lineTo(w * 0.66, h * 0.62);
  ctx.lineTo(w * 0.34, h * 0.62);
  ctx.closePath();
  ctx.fill();

  // Pedestal + velvet cushion
  const pedY = h * 0.62;
  ctx.fillStyle = "#3a2c28";
  ctx.fillRect(w * 0.34, pedY, w * 0.32, h * 0.14);
  ctx.fillStyle = BRASS;
  ctx.fillRect(w * 0.32, pedY, w * 0.36, 6);
  ctx.fillStyle = "#7a2030";
  ctx.beginPath();
  ctx.ellipse(w * 0.5, pedY - 2, w * 0.11, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glowing golden gear locket
  const lx = w * 0.5;
  const ly = pedY - h * 0.11;
  const pulse = 0.75 + 0.25 * Math.sin(t * 2.4);
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, w * 0.19);
  glow.addColorStop(0, `rgba(255, 212, 82, ${0.55 * pulse})`);
  glow.addColorStop(0.5, `rgba(255, 180, 70, ${0.18 * pulse})`);
  glow.addColorStop(1, "rgba(255, 180, 70, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(lx, ly, w * 0.19, 0, Math.PI * 2);
  ctx.fill();

  drawGear(
    ctx,
    lx,
    ly,
    Math.min(w * 0.075, 22),
    10,
    Math.sin(t * 0.6) * 0.08,
    AMBER,
    "#8a5a1c",
    2,
    "#2a1a10",
  );
  ctx.fillStyle = "#3cc7b2";
  ctx.beginPath();
  ctx.arc(lx, ly, Math.min(w * 0.024, 7), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d9fff9";
  ctx.beginPath();
  ctx.arc(lx - 2, ly - 2, Math.min(w * 0.01, 3), 0, Math.PI * 2);
  ctx.fill();

  // Sparkles orbiting the locket
  for (let i = 0; i < 4; i += 1) {
    const ang = t * 0.8 + (i * Math.PI) / 2;
    const sx = lx + Math.cos(ang) * w * 0.13;
    const sy = ly + Math.sin(ang) * h * 0.1;
    const a = 0.35 + 0.55 * Math.abs(Math.sin(t * 2 + i));
    ctx.fillStyle = `rgba(255, 232, 160, ${a})`;
    ctx.fillRect(sx - 1, sy - 4, 2, 8);
    ctx.fillRect(sx - 4, sy - 1, 8, 2);
  }

  // Guard crow on right column
  drawGuardCrow(ctx, w * 0.87, h * 0.2, 22, t);

  // Peeking heroes behind a low parapet on the left
  drawFoxySilhouette(ctx, w * 0.25, h * 0.68, 40, 1);
  drawHamsySilhouette(ctx, w * 0.14, h * 0.68, 32, 1);
  ctx.fillStyle = "#1d1518";
  ctx.fillRect(0, h * 0.64, w * 0.34, h * 0.1);
  ctx.fillStyle = "#3a2c28";
  ctx.fillRect(0, h * 0.64, w * 0.34, 4);

  // Floor tiles + shadowed foreground
  ctx.strokeStyle = "#120e14";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i += 1) {
    const ly2 = h * 0.78 + i * 14;
    if (ly2 < h) {
      ctx.beginPath();
      ctx.moveTo(0, ly2);
      ctx.lineTo(w, ly2);
      ctx.stroke();
    }
  }
  ctx.fillStyle = "rgba(7, 9, 12, 0.55)";
  ctx.fillRect(0, h * 0.74, w, h * 0.26);
}

// ---------------- Scene 3: Corvus Belfry ----------------

function drawCorvusBelfry(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#0b1620");
  sky.addColorStop(0.6, "#162233");
  sky.addColorStop(1, "#0c1018");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Drifting cloud bands
  ctx.fillStyle = "#0a121b";
  for (let i = 0; i < 4; i += 1) {
    const span = w + w * 0.5;
    const cx = (((i * w * 0.38 + t * 6 * (i % 2 ? 1 : -1)) % span) + span) % span - w * 0.25;
    ctx.beginPath();
    ctx.ellipse(cx, h * (0.14 + i * 0.09), w * 0.28, h * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#1b2a3a";
  for (let i = 0; i < 3; i += 1) {
    const span = w + w * 0.4;
    const cx = (((i * w * 0.5 - t * 4 + w * 2) % span) + span) % span - w * 0.2;
    ctx.beginPath();
    ctx.ellipse(cx, h * (0.22 + i * 0.1), w * 0.22, h * 0.035, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Belfry moon-clock window behind Corvus (pale face keeps the dark silhouette readable)
  const cx = w * 0.5;
  const cy = h * 0.32;
  const cr = Math.min(w * 0.31, h * 0.25);
  const halo = ctx.createRadialGradient(cx, cy, cr * 0.2, cx, cy, cr * 1.9);
  halo.addColorStop(0, "rgba(255, 92, 124, 0.16)");
  halo.addColorStop(1, "rgba(255, 92, 124, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, cr * 1.9, 0, Math.PI * 2);
  ctx.fill();

  const face = ctx.createRadialGradient(
    cx - cr * 0.25,
    cy - cr * 0.25,
    cr * 0.1,
    cx,
    cy,
    cr * 0.9,
  );
  face.addColorStop(0, "#e2d5b0");
  face.addColorStop(0.65, "#b8a985");
  face.addColorStop(1, "#7d725a");
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(cx, cy, cr * 0.9, 0, Math.PI * 2);
  ctx.fill();

  // Crater marks for a moon-like clock dial
  ctx.fillStyle = "rgba(90, 80, 60, 0.35)";
  ctx.beginPath();
  ctx.arc(cx - cr * 0.35, cy - cr * 0.18, cr * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + cr * 0.4, cy + cr * 0.3, cr * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + cr * 0.2, cy - cr * 0.42, cr * 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Brass clock ring
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, cr * 0.95, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(201, 146, 56, 0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, cr * 0.8, 0, Math.PI * 2);
  ctx.stroke();

  // Clock ticks + hands
  ctx.strokeStyle = "#5a4420";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * cr * 0.7, cy + Math.sin(a) * cr * 0.7);
    ctx.lineTo(cx + Math.cos(a) * cr * 0.84, cy + Math.sin(a) * cr * 0.84);
    ctx.stroke();
  }
  ctx.strokeStyle = "#3a2c18";
  ctx.lineWidth = 2.5;
  const ha = t * 0.25;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(ha) * cr * 0.46, cy + Math.sin(ha) * cr * 0.46);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(
    cx + Math.cos(ha * 0.55 + 1.1) * cr * 0.34,
    cy + Math.sin(ha * 0.55 + 1.1) * cr * 0.34,
  );
  ctx.stroke();

  // Side belfry pillars
  ctx.fillStyle = "#101a24";
  ctx.fillRect(0, 0, w * 0.13, h);
  ctx.fillRect(w * 0.87, 0, w * 0.13, h);
  ctx.fillStyle = "rgba(201, 146, 56, 0.4)";
  ctx.fillRect(w * 0.12, 0, 2, h);
  ctx.fillRect(w * 0.88, 0, 2, h);

  // Giant Baron Corvus silhouette
  const perchY = h * 0.63;
  drawCorvusSilhouette(ctx, w * 0.5, perchY, Math.min(h * 0.48, w * 0.47), t);

  // Belfry ledge
  ctx.fillStyle = "#0d1218";
  ctx.fillRect(0, perchY, w, h - perchY);
  ctx.fillStyle = BRASS;
  ctx.fillRect(0, perchY, w, 4);
  ctx.fillStyle = "#070a0d";
  for (let i = 0; i < 6; i += 1) {
    ctx.fillRect((i * w) / 6, perchY + 10, w / 6 - 2, h * 0.06);
  }

  // Tiny heroes looking up
  drawFoxySilhouette(ctx, w * 0.16, perchY + 2, 30, 1);
  drawHamsySilhouette(ctx, w * 0.28, perchY + 2, 23, 1);

  // Hanging bell on the right
  const bx = w * 0.86;
  const by = h * 0.14;
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx, 0);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.fillStyle = "#3a2a1c";
  ctx.beginPath();
  ctx.moveTo(bx - 9, by + 14);
  ctx.quadraticCurveTo(bx - 10, by, bx, by);
  ctx.quadraticCurveTo(bx + 10, by, bx + 9, by + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(bx - 11, by + 13, 22, 4);

  // Drifting feathers
  ctx.fillStyle = "rgba(6, 10, 15, 0.85)";
  for (let i = 0; i < 3; i += 1) {
    const fx = w * (0.18 + i * 0.28) + Math.sin(t * 1.2 + i * 2) * 10;
    const fy = h * (0.3 + i * 0.12) + Math.sin(t * 1.6 + i) * 6;
    ctx.beginPath();
    ctx.ellipse(fx, fy, 5, 2, t * 0.6 + i, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------- Scene 4: Gearworks Descent ----------------

function drawGearworksDescent(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#120f24");
  sky.addColorStop(0.55, "#221b3f");
  sky.addColorStop(0.85, "#1b1428");
  sky.addColorStop(1, "#321a1e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Ember underglow
  const ember = ctx.createLinearGradient(0, h * 0.55, 0, h);
  ember.addColorStop(0, "rgba(229, 120, 44, 0)");
  ember.addColorStop(1, "rgba(255, 110, 42, 0.26)");
  ctx.fillStyle = ember;
  ctx.fillRect(0, h * 0.55, w, h * 0.45);

  // Distant foundry silhouettes
  ctx.fillStyle = "#241d38";
  for (let i = 0; i < 5; i += 1) {
    const sx = w * (0.02 + i * 0.22);
    const topY = h * (0.18 + (i % 3) * 0.08);
    ctx.fillRect(sx, topY, w * 0.12, h - topY);
    ctx.fillRect(sx - w * 0.02, topY + h * 0.06, w * 0.16, h * 0.03);
  }

  // Large background cogs
  drawGear(ctx, w * 0.2, h * 0.36, Math.min(w * 0.17, 64), 14, t * 0.16, "#2b2038", "#4d3632", 2, "#171322");
  drawGear(ctx, w * 0.82, h * 0.42, Math.min(w * 0.15, 56), 12, -t * 0.2 + 0.2, "#32243a", "#66432e", 2, "#171322");
  drawGear(ctx, w * 0.5, h * 0.53, Math.min(w * 0.12, 46), 10, t * 0.12 + 0.5, "#291f36", "#543a2e", 2, "#171322");

  // Vertical brass conduits
  ctx.fillStyle = "#3c2d36";
  ctx.fillRect(w * 0.06, 0, w * 0.05, h);
  ctx.fillRect(w * 0.89, 0, w * 0.05, h);
  ctx.fillStyle = "#5e3d28";
  for (let y = 10; y < h; y += 46) {
    ctx.fillRect(w * 0.05, y, w * 0.07, 6);
    ctx.fillRect(w * 0.88, y + 20, w * 0.07, 6);
  }
  ctx.fillStyle = "rgba(229, 156, 60, 0.5)";
  ctx.fillRect(w * 0.06, 0, 2, h);
  ctx.fillRect(w * 0.93, 0, 2, h);

  // Polarity coils
  drawPolarityPillar(ctx, w * 0.16, h * 0.28, h * 0.36, "#4aa8ff", t);
  drawPolarityPillar(ctx, w * 0.84, h * 0.24, h * 0.4, "#e59c3c", t);

  // Descending stair silhouette (upper-left down to platform)
  ctx.fillStyle = "#1b1526";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.42);
  for (let i = 0; i < 4; i += 1) {
    const sx = i * w * 0.12;
    const sy = h * (0.42 + i * 0.055);
    ctx.lineTo(sx + w * 0.1, sy);
    ctx.lineTo(sx + w * 0.1, sy + h * 0.03);
    ctx.lineTo(sx + w * 0.12, sy + h * 0.03);
  }
  ctx.lineTo(w * 0.5, h * 0.64);
  ctx.lineTo(w * 0.5, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Landing / catwalk where the heroes descend
  const catY = h * 0.62;
  ctx.fillStyle = "#241b30";
  ctx.fillRect(w * 0.22, catY, w * 0.5, h * 0.05);
  ctx.fillStyle = BRASS;
  ctx.fillRect(w * 0.22, catY, w * 0.5, 3);

  // Heroes descending
  drawFoxySilhouette(ctx, w * 0.34, catY + 2, 40, 1);
  drawHamsySilhouette(ctx, w * 0.48, catY + 2, 32, 1);

  // Hand lantern glow
  const lx = w * 0.52;
  const ly = catY - h * 0.08;
  const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 54);
  lg.addColorStop(0, "rgba(255, 212, 82, 0.42)");
  lg.addColorStop(1, "rgba(255, 212, 82, 0)");
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(lx, ly, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.fillRect(lx - 3, ly - 4, 6, 8);

  // Steam puffs
  for (let i = 0; i < 4; i += 1) {
    const px = w * (0.24 + i * 0.17) + Math.sin(t * 0.7 + i) * 8;
    const py = h * (0.52 - ((t * 0.05 + i * 0.21) % 0.3) + i * 0.03);
    ctx.fillStyle = `rgba(207, 216, 224, ${0.1 + (i % 2) * 0.05})`;
    ctx.beginPath();
    ctx.arc(px, py, 12 + (i % 3) * 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Foreground machinery beams
  ctx.fillStyle = "#140f1c";
  ctx.fillRect(0, h * 0.74, w, h * 0.26);
  ctx.fillStyle = "#2a2033";
  for (let i = 0; i < 4; i += 1) {
    ctx.fillRect(w * (0.08 + i * 0.24), h * 0.74, w * 0.04, h * 0.26);
  }
}

// ---------------- Scene 5: Gearworks Core ----------------

function drawGearworksCore(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#120f24");
  sky.addColorStop(0.55, "#221b3f");
  sky.addColorStop(0.86, "#1b1428");
  sky.addColorStop(1, "#321a1e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.35;
  const coreR = Math.min(w * 0.25, h * 0.2);

  // Warm radial furnace glow
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, coreR * 2.4);
  glow.addColorStop(0, "rgba(255, 212, 82, 0.42)");
  glow.addColorStop(0.45, "rgba(255, 150, 60, 0.16)");
  glow.addColorStop(1, "rgba(255, 150, 60, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Radial conduits behind the heart
  ctx.strokeStyle = "#33262f";
  ctx.lineWidth = Math.max(4, w * 0.018);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * coreR * 0.8, cy + Math.sin(a) * coreR * 0.8);
    ctx.lineTo(cx + Math.cos(a) * w * 0.75, cy + Math.sin(a) * h * 0.75);
    ctx.stroke();
  }

  // Interlocking gear cluster
  drawGear(ctx, cx, cy, coreR * 1.55, 18, t * 0.18, "#241d38", "#5e3d28", 3, "#151020");
  drawGear(ctx, cx - coreR * 1.25, cy + coreR * 0.25, coreR * 0.72, 12, -t * 0.3, "#2b2038", "#4d3632", 2, "#151020");
  drawGear(ctx, cx + coreR * 1.25, cy - coreR * 0.15, coreR * 0.64, 11, t * 0.34, "#32243a", "#66432e", 2, "#151020");
  drawGear(ctx, cx - coreR * 1.05, cy - coreR * 0.85, coreR * 0.5, 10, t * 0.26 + 0.4, "#291f36", "#543a2e", 2, "#151020");
  drawGear(ctx, cx + coreR * 1.05, cy + coreR * 0.8, coreR * 0.55, 10, -t * 0.24 + 0.2, "#352639", "#784d2c", 2, "#151020");

  // Inner brass ring + glowing Sunseed Core
  drawGear(ctx, cx, cy, coreR * 0.95, 14, -t * 0.5, "#3a2a24", BRASS, 2, "#1a1210");
  const pulse = 0.82 + 0.18 * Math.sin(t * 3);
  const orbR = coreR * 0.58 * pulse;
  const cg = ctx.createRadialGradient(
    cx - coreR * 0.15,
    cy - coreR * 0.15,
    coreR * 0.05,
    cx,
    cy,
    Math.max(1, orbR),
  );
  cg.addColorStop(0, "#fff6d0");
  cg.addColorStop(0.45, "#ffd452");
  cg.addColorStop(1, "#c9862a");
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(cx, cy, orbR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(60, 199, 178, 0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, coreR * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  // Orbiting sunseed motes
  ctx.fillStyle = "rgba(255, 232, 160, 0.7)";
  for (let i = 0; i < 8; i += 1) {
    const a = t * 0.4 + (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * coreR * 0.82, cy + Math.sin(a) * coreR * 0.82, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Polarity coils left/right
  drawPolarityPillar(ctx, w * 0.1, h * 0.2, h * 0.42, "#4aa8ff", t);
  drawPolarityPillar(ctx, w * 0.9, h * 0.2, h * 0.42, "#e59c3c", t);

  // Steam puffs
  for (let i = 0; i < 3; i += 1) {
    const px = w * (0.3 + i * 0.2) + Math.sin(t * 0.8 + i) * 8;
    const py = h * (0.48 - ((t * 0.04 + i * 0.18) % 0.24));
    ctx.fillStyle = `rgba(207, 216, 224, ${0.08 + (i % 2) * 0.04})`;
    ctx.beginPath();
    ctx.arc(px, py, 14 + i * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Foreground catwalk
  const catY = h * 0.63;
  ctx.fillStyle = "#120e1a";
  ctx.fillRect(0, catY, w, h - catY);
  ctx.fillStyle = BRASS;
  ctx.fillRect(0, catY, w, 4);
  ctx.fillStyle = "#241b30";
  for (let i = 0; i < 6; i += 1) {
    ctx.fillRect(w * (0.05 + i * 0.17), catY + 14, 5, h * 0.12);
  }
  ctx.fillRect(0, catY + 14, w, 3);

  // Tiny heroes on catwalk
  drawFoxySilhouette(ctx, w * 0.26, catY + 2, 42, 1);
  drawHamsySilhouette(ctx, w * 0.4, catY + 2, 34, 1);

  // Foreground pipe edges
  ctx.fillStyle = "#1a1424";
  ctx.fillRect(0, h * 0.8, w, h * 0.2);
}
