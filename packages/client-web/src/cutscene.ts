export type CutsceneSpeaker = "foxy" | "hamsy" | "jiji" | "corvus" | "narrator";

export type CutsceneExpression =
  | "smirk"
  | "excited"
  | "proud"
  | "shocked"
  | "determined"
  | "menacing";

export type CutsceneFxOverlay = "lantern_motes" | "sparks_feathers" | "moon_mist";

export interface CameraKeyframe {
  /** Normalized horizontal focus target inside the keyframe image (0 = left, 1 = right). */
  focusX: number;
  /** Normalized vertical focus target inside the keyframe image (0 = top, 1 = bottom). */
  focusY: number;
  /** Zoom multiplier (>= 1.0). */
  zoom: number;
  /** Optional subtle comic camera tilt in degrees. */
  tiltDeg?: number;
  /** Gentle continuous pan drift while reading this turn (normalized units / sec). */
  driftX?: number;
  driftY?: number;
  /** Gentle continuous zoom drift while reading this turn (zoom / sec). */
  driftZoom?: number;
}

export interface ComicSfxStamp {
  text: string;
  /** Normalized position in the viewport (0..1). */
  x: number;
  y: number;
  color: string;
  strokeColor?: string;
  rotateDeg: number;
  scale?: number;
}

export interface CutsceneTurn {
  speaker: CutsceneSpeaker;
  expression?: CutsceneExpression;
  text: string;
  camera: CameraKeyframe;
  /** Camera transition duration in milliseconds (default 650ms). */
  easeMs?: number;
  /** Impact camera shake intensity in px (decays over ~420ms). */
  shake?: number;
  /** Brief comic impact flash alpha (0..1, decays over ~260ms). */
  flash?: number;
  /** Draw radial comic speed-lines around viewport edges. */
  speedLines?: boolean;
  /** Optional comic book sound-effect stamp ("CRASH!!", "SNATCH!", etc.). */
  sfxStamp?: ComicSfxStamp;
}

export interface CutsceneScene {
  id: string;
  imageUrl: string;
  caption?: string;
  fxOverlay?: CutsceneFxOverlay;
  turns: CutsceneTurn[];
}

export interface CutsceneDef {
  id: string;
  shortTabLabel: string;
  title: string;
  scenes: CutsceneScene[];
}

export interface InGameCutsceneTrigger {
  id: string;
  stageId: string;
  cutsceneId: string;
  kind: "stage_start" | "trigger_x" | "boss_defeat";
  triggerX?: number;
}

export interface CutscenePlayOptions {
  /** Preview mode exposes tabs to jump between showcase cutscenes anytime. */
  preview?: boolean;
  onComplete?: () => void;
}

// ---------------- Keyframe image paths ----------------

const IMG_FESTIVAL = "/cutscenes/act1_01_festival.jpg";
const IMG_AMBUSH = "/cutscenes/act1_02_ambush.jpg";
const IMG_PURSUIT = "/cutscenes/act1_03_pursuit.jpg";

// ---------------- Showcase Motion-Comic Cutscenes ----------------

export const ACT1_INTRO_CUTSCENE: CutsceneDef = {
  id: "act1-opening",
  shortTabLabel: "1-1 Opening",
  title: "ACT 1 · THE SUNSEED FESTIVAL HEIST",
  scenes: [
    {
      id: "scene-festival",
      imageUrl: IMG_FESTIVAL,
      caption: "CLOCKWORK SQUARE · THE SUNSEED FESTIVAL",
      fxOverlay: "lantern_motes",
      turns: [
        {
          speaker: "narrator",
          text: "Warm lantern light fills Clockwork Square. Mayor Jiji hosts the annual Sunseed Festival beneath the chiming belfry.",
          camera: { focusX: 0.5, focusY: 0.52, zoom: 1.04, driftX: 0.008, driftZoom: 0.012 },
          easeMs: 900,
        },
        {
          speaker: "foxy",
          expression: "smirk",
          text: "Free chestnut tarts, polished brass, and zero crow traps? Feels suspiciously peaceful, Hamsy.",
          camera: { focusX: 0.25, focusY: 0.48, zoom: 1.56, tiltDeg: -0.8, driftX: 0.005, driftZoom: 0.01 },
          easeMs: 680,
        },
        {
          speaker: "hamsy",
          expression: "excited",
          text: "Relax, Foxy! Even my wrench gets a night off—did you see how bright Mayor Jiji's Sunseed Relic is?!",
          camera: { focusX: 0.43, focusY: 0.62, zoom: 1.62, tiltDeg: 0.8, driftX: 0.004, driftZoom: 0.01 },
          easeMs: 620,
        },
        {
          speaker: "jiji",
          expression: "proud",
          text: "Ho-ho! Welcome, my friends! As long as this Sunseed glows, our clocktowers chime and every gear in town turns!",
          camera: { focusX: 0.74, focusY: 0.54, zoom: 1.48, driftX: 0.006, driftZoom: 0.01 },
          easeMs: 700,
        },
      ],
    },
    {
      id: "scene-ambush",
      imageUrl: IMG_AMBUSH,
      caption: "SUDDENLY · ABOVE THE LANTERN ARCH!",
      fxOverlay: "sparks_feathers",
      turns: [
        {
          speaker: "corvus",
          expression: "menacing",
          text: "CAW-HA-HA! Charming little party, Mayor—I'll be taking that Sunseed for my Grand Belfry!",
          camera: { focusX: 0.52, focusY: 0.28, zoom: 1.52, tiltDeg: -1.4, driftY: -0.004, driftZoom: 0.014 },
          easeMs: 420,
          shake: 11,
          flash: 0.72,
          speedLines: true,
          sfxStamp: {
            text: "CRASH!!",
            x: 0.74,
            y: 0.22,
            color: "#ffd452",
            strokeColor: "#1a080c",
            rotateDeg: 9,
            scale: 1.05,
          },
        },
        {
          speaker: "jiji",
          expression: "shocked",
          text: "Gasp—the Sunseed Relic! Baron Corvus! Without its light, the whole town will freeze by sunrise!",
          camera: { focusX: 0.79, focusY: 0.65, zoom: 1.58, tiltDeg: 1.2, driftX: -0.004 },
          easeMs: 520,
          shake: 5,
          sfxStamp: {
            text: "SNATCH!",
            x: 0.26,
            y: 0.24,
            color: "#ff6b8b",
            strokeColor: "#140910",
            rotateDeg: -8,
            scale: 0.92,
          },
        },
        {
          speaker: "foxy",
          expression: "determined",
          text: "Missed his cloak by an inch! Back to work, Hamsy—nobody ruins free tarts on my watch!",
          camera: { focusX: 0.36, focusY: 0.64, zoom: 1.46, tiltDeg: -0.6, driftX: 0.008 },
          easeMs: 560,
          speedLines: true,
        },
      ],
    },
    {
      id: "scene-pursuit",
      imageUrl: IMG_PURSUIT,
      caption: "COURTYARD PARAPET · THE CHASE BEGINS",
      fxOverlay: "moon_mist",
      turns: [
        {
          speaker: "hamsy",
          expression: "determined",
          text: "Goggles down, wrench tightened, acorn thrusters primed! Ready to crash his belfry?",
          camera: { focusX: 0.54, focusY: 0.65, zoom: 1.62, tiltDeg: 0.7, driftX: -0.004, driftZoom: 0.01 },
          easeMs: 620,
        },
        {
          speaker: "foxy",
          expression: "smirk",
          text: "You handle the gears and tight vents. I'll handle the heights—and the style.",
          camera: { focusX: 0.34, focusY: 0.5, zoom: 1.56, tiltDeg: -0.7, driftX: 0.005, driftZoom: 0.01 },
          easeMs: 600,
        },
        {
          speaker: "narrator",
          text: "High ahead, Baron Corvus's Clocktower Belfry tolls into the fog. Into the Riveted Courtyard!",
          camera: { focusX: 0.54, focusY: 0.5, zoom: 1.03, driftX: 0.006, driftZoom: 0.01 },
          easeMs: 880,
        },
      ],
    },
  ],
};

/** Mid-stage in-game cutscene triggered inside Stage 1-1 at the final Block C Courtyard Gatehouse. */
export const ACT1_MIDSTAGE_BEAT_CUTSCENE: CutsceneDef = {
  id: "act1-1-gatehouse",
  shortTabLabel: "1-1 Mid-Stage",
  title: "IN-GAME BEAT · THE BELFRY GATEHOUSE",
  scenes: [
    {
      id: "scene-gatehouse-lookout",
      imageUrl: IMG_PURSUIT,
      caption: "COURTYARD BLOCK C · BELFRY SPOTTED",
      fxOverlay: "moon_mist",
      turns: [
        {
          speaker: "foxy",
          expression: "smirk",
          text: "Look up past the parapet—Baron Corvus's belfry bell is already ringing. We're right on his tail!",
          camera: { focusX: 0.72, focusY: 0.42, zoom: 1.52, driftX: -0.006, driftZoom: 0.01 },
          easeMs: 620,
          sfxStamp: {
            text: "DONG!!",
            x: 0.78,
            y: 0.2,
            color: "#ffd452",
            strokeColor: "#141016",
            rotateDeg: 7,
            scale: 0.94,
          },
        },
        {
          speaker: "hamsy",
          expression: "excited",
          text: "That final brass gate is bolted tight—give me a Fox Toss [E] up to that high vent ledge and I'll pop the lock!",
          camera: { focusX: 0.48, focusY: 0.64, zoom: 1.58, driftX: -0.005 },
          easeMs: 560,
        },
      ],
    },
  ],
};

/** Boss intro in-game cutscene triggered upon entering Stage 1-7. */
export const ACT1_BOSS_INTRO_CUTSCENE: CutsceneDef = {
  id: "act1-7-boss-intro",
  shortTabLabel: "1-7 Boss Intro",
  title: "ACT 1 FINALE · AUTOMATON CORVUS MK. I",
  scenes: [
    {
      id: "scene-boss-confront",
      imageUrl: IMG_AMBUSH,
      caption: "THE BELFRY SUMMIT · SHOWDOWN",
      fxOverlay: "sparks_feathers",
      turns: [
        {
          speaker: "corvus",
          expression: "menacing",
          text: "CAW-AAWK! You crawled all the way up my tower?! Then witness the Sunseed-powered glory of my Belfry!",
          camera: { focusX: 0.52, focusY: 0.28, zoom: 1.62, tiltDeg: -1.2, driftZoom: 0.015 },
          easeMs: 460,
          shake: 9,
          flash: 0.55,
          speedLines: true,
          sfxStamp: {
            text: "CAW-AAWK!!",
            x: 0.24,
            y: 0.22,
            color: "#ff5c7c",
            strokeColor: "#12060a",
            rotateDeg: -7,
            scale: 0.96,
          },
        },
        {
          speaker: "foxy",
          expression: "determined",
          text: "Wait a second... hear that metallic clicking? That's not flesh and feathers—he's clockwork!",
          camera: { focusX: 0.28, focusY: 0.64, zoom: 1.56, driftX: 0.006 },
          easeMs: 560,
        },
        {
          speaker: "hamsy",
          expression: "determined",
          text: "Then he's got rivets I can rattle! Bait him with your Decoy [F] and I'll jam his Strike Valves!",
          camera: { focusX: 0.57, focusY: 0.7, zoom: 1.6, driftX: -0.005 },
          easeMs: 540,
          speedLines: true,
        },
      ],
    },
  ],
};

/** Boss defeat in-game cutscene triggered right when Automaton Corvus Mk. I falls. */
export const ACT1_BOSS_OUTRO_CUTSCENE: CutsceneDef = {
  id: "act1-7-boss-outro",
  shortTabLabel: "1-7 Twist",
  title: "ACT 1 CLEAR · THE GRAMOPHONE TWIST",
  scenes: [
    {
      id: "scene-twist-outro",
      imageUrl: IMG_PURSUIT,
      caption: "THE BELFRY FLOOR · A HOLLOW DECOY",
      fxOverlay: "lantern_motes",
      turns: [
        {
          speaker: "hamsy",
          expression: "shocked",
          text: "Whoa—the whole bird was a wind-up gramophone decoy! The real Baron already hauled the Sunseed underground!",
          camera: { focusX: 0.54, focusY: 0.65, zoom: 1.56, driftX: -0.004 },
          easeMs: 620,
          shake: 4,
        },
        {
          speaker: "foxy",
          expression: "determined",
          text: "A brass trapdoor beneath the belfry... straight into his Grand Gearworks. Ready for Act 2, partner?",
          camera: { focusX: 0.44, focusY: 0.54, zoom: 1.18, driftX: 0.006, driftZoom: 0.01 },
          easeMs: 750,
        },
      ],
    },
  ],
};

export const CUTSCENES: readonly CutsceneDef[] = [
  ACT1_INTRO_CUTSCENE,
  ACT1_MIDSTAGE_BEAT_CUTSCENE,
  ACT1_BOSS_INTRO_CUTSCENE,
  ACT1_BOSS_OUTRO_CUTSCENE,
];

export const IN_GAME_CUTSCENE_TRIGGERS: readonly InGameCutsceneTrigger[] = [
  {
    id: "trig-act1-1-start",
    stageId: "act1-1",
    cutsceneId: ACT1_INTRO_CUTSCENE.id,
    kind: "stage_start",
  },
  {
    id: "trig-act1-1-gatehouse",
    stageId: "act1-1",
    cutsceneId: ACT1_MIDSTAGE_BEAT_CUTSCENE.id,
    kind: "trigger_x",
    triggerX: 1380,
  },
  {
    id: "trig-act1-7-boss-intro",
    stageId: "act1-7",
    cutsceneId: ACT1_BOSS_INTRO_CUTSCENE.id,
    kind: "stage_start",
  },
  {
    id: "trig-act1-7-boss-outro",
    stageId: "act1-7",
    cutsceneId: ACT1_BOSS_OUTRO_CUTSCENE.id,
    kind: "boss_defeat",
  },
];

export function getCutscene(id: string): CutsceneDef | undefined {
  return CUTSCENES.find((def) => def.id === id);
}

/** Returns the stage-start cutscene id for a stage if one is configured. */
export function cutsceneForStage(stageId: string): string | null {
  const normalized = stageId.startsWith("act") ? stageId : `act${stageId}`;
  const trig = IN_GAME_CUTSCENE_TRIGGERS.find(
    (t) =>
      t.kind === "stage_start" &&
      (t.stageId === stageId || t.stageId === normalized),
  );
  return trig?.cutsceneId ?? null;
}

/** Returns matching in-game mid-stage (`trigger_x`) or `boss_defeat` triggers for a stage. */
export function getInGameTriggersForStage(
  stageId: string,
  kind: "trigger_x" | "boss_defeat",
): InGameCutsceneTrigger[] {
  const normalized = stageId.startsWith("act") ? stageId : `act${stageId}`;
  return IN_GAME_CUTSCENE_TRIGGERS.filter(
    (t) => t.kind === kind && (t.stageId === stageId || t.stageId === normalized),
  );
}

// ---------------- On-Model Hi-Bit Portrait Crops ----------------

interface PortraitCrop {
  imageUrl: string;
  /** Normalized source rectangle inside the Hi-Bit keyframe image. */
  x: number;
  y: number;
  w: number;
  h: number;
  badgeIcon: string;
  moodLabel: string;
}

const EXPRESSION_PORTRAITS: Record<
  Exclude<CutsceneSpeaker, "narrator">,
  Partial<Record<CutsceneExpression, PortraitCrop>> & { default: PortraitCrop }
> = {
  foxy: {
    default: {
      imageUrl: IMG_FESTIVAL,
      x: 0.2,
      y: 0.3,
      w: 0.145,
      h: 0.24,
      badgeIcon: "✦",
      moodLabel: "SLY",
    },
    smirk: {
      imageUrl: IMG_FESTIVAL,
      x: 0.2,
      y: 0.3,
      w: 0.145,
      h: 0.24,
      badgeIcon: "✦",
      moodLabel: "SMIRK",
    },
    determined: {
      imageUrl: IMG_AMBUSH,
      x: 0.22,
      y: 0.46,
      w: 0.14,
      h: 0.23,
      badgeIcon: "⚡",
      moodLabel: "FIERCE",
    },
  },
  hamsy: {
    default: {
      imageUrl: IMG_FESTIVAL,
      x: 0.365,
      y: 0.51,
      w: 0.14,
      h: 0.23,
      badgeIcon: "★",
      moodLabel: "EXCITED",
    },
    excited: {
      imageUrl: IMG_FESTIVAL,
      x: 0.365,
      y: 0.51,
      w: 0.14,
      h: 0.23,
      badgeIcon: "★",
      moodLabel: "EXCITED",
    },
    shocked: {
      imageUrl: IMG_AMBUSH,
      x: 0.515,
      y: 0.59,
      w: 0.13,
      h: 0.22,
      badgeIcon: "!",
      moodLabel: "SHOCKED",
    },
    determined: {
      imageUrl: IMG_PURSUIT,
      x: 0.475,
      y: 0.52,
      w: 0.135,
      h: 0.225,
      badgeIcon: "⚙",
      moodLabel: "READY",
    },
  },
  jiji: {
    default: {
      imageUrl: IMG_FESTIVAL,
      x: 0.605,
      y: 0.29,
      w: 0.19,
      h: 0.31,
      badgeIcon: "♪",
      moodLabel: "PROUD",
    },
    proud: {
      imageUrl: IMG_FESTIVAL,
      x: 0.605,
      y: 0.29,
      w: 0.19,
      h: 0.31,
      badgeIcon: "♪",
      moodLabel: "PROUD",
    },
    shocked: {
      imageUrl: IMG_AMBUSH,
      x: 0.735,
      y: 0.47,
      w: 0.16,
      h: 0.265,
      badgeIcon: "!!",
      moodLabel: "PANIC",
    },
  },
  corvus: {
    default: {
      imageUrl: IMG_AMBUSH,
      x: 0.445,
      y: 0.04,
      w: 0.15,
      h: 0.245,
      badgeIcon: "☠",
      moodLabel: "MENACING",
    },
    menacing: {
      imageUrl: IMG_AMBUSH,
      x: 0.445,
      y: 0.04,
      w: 0.15,
      h: 0.245,
      badgeIcon: "☠",
      moodLabel: "MENACING",
    },
  },
};

function getPortraitForTurn(
  speaker: CutsceneSpeaker,
  expression?: CutsceneExpression,
): PortraitCrop | null {
  if (speaker === "narrator") return null;
  const table = EXPRESSION_PORTRAITS[speaker];
  return (expression && table[expression]) || table.default;
}

// ---------------- Canvas constants & palette ----------------

const W = 960;
const H = 540;

const FRAME_RECT = { x: 18, y: 50, w: W - 36, h: H - 84 };
const SKIP_RECT = { x: W - 18 - 96, y: 12, w: 96, h: 28 };

const FONT_STACK = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const font = (weight: number | string, size: number): string =>
  `${weight} ${size}px ${FONT_STACK}`;

const BRASS = "#c99238";
const AMBER = "#ffd452";
const PARCHMENT = "#f5e7c4";
const MUTED = "#9eb0bc";
const TYPEWRITER_CPS = 54;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const SPEAKER_STYLE: Record<
  CutsceneSpeaker,
  { label: string; accent: string; badgeText: string; bubbleBg: string }
> = {
  foxy: {
    label: "FOXY",
    accent: "#3cc7b2",
    badgeText: "#0a1c1d",
    bubbleBg: "#f6ebd0",
  },
  hamsy: {
    label: "HAMSY",
    accent: "#ffd452",
    badgeText: "#1f1504",
    bubbleBg: "#fbf0d4",
  },
  jiji: {
    label: "MAYOR JIJI",
    accent: "#c985e8",
    badgeText: "#1c0c24",
    bubbleBg: "#f7ecfa",
  },
  corvus: {
    label: "BARON CORVUS",
    accent: "#ff5c7c",
    badgeText: "#1b050a",
    bubbleBg: "#ffe6dc",
  },
  narrator: {
    label: "STORY",
    accent: "#2d2218",
    badgeText: "#f3e4bf",
    bubbleBg: "#efe0ba",
  },
};

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 3);
}

function pointInRect(x: number, y: number, r: Rect): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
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

// ---------------- Image Cache ----------------

interface LoadedImageEntry {
  img: HTMLImageElement;
  loaded: boolean;
  failed: boolean;
}

const imageCache = new Map<string, LoadedImageEntry>();

function loadKeyframeImage(url: string): LoadedImageEntry {
  const existing = imageCache.get(url);
  if (existing) return existing;
  const img = new Image();
  const entry: LoadedImageEntry = { img, loaded: false, failed: false };
  img.onload = () => {
    entry.loaded = true;
  };
  img.onerror = () => {
    entry.failed = true;
  };
  img.src = url;
  imageCache.set(url, entry);
  return entry;
}

function preloadCutsceneImages(): void {
  if (typeof Image === "undefined") return;
  loadKeyframeImage(IMG_FESTIVAL);
  loadKeyframeImage(IMG_AMBUSH);
  loadKeyframeImage(IMG_PURSUIT);
}

// ---------------- Ambient Motion Particles ----------------

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  tint: string;
}

function createAmbientMotes(count: number): AmbientMote[] {
  const out: AmbientMote[] = [];
  for (let i = 0; i < count; i += 1) {
    const seed = (i * 9301 + 49297) % 233280;
    const r1 = seed / 233280;
    const r2 = ((seed * 7) % 233280) / 233280;
    const r3 = ((seed * 13) % 233280) / 233280;
    out.push({
      x: r1,
      y: r2,
      vx: (r3 - 0.5) * 0.035,
      vy: -0.015 - r2 * 0.025,
      size: 1.5 + r3 * 2.8,
      phase: r1 * Math.PI * 2,
      tint: i % 3 === 0 ? "#ffd452" : i % 3 === 1 ? "#ff8b6a" : "#7ee7d8",
    });
  }
  return out;
}

// ---------------- Motion-Comic Cutscene Player ----------------

export class CutscenePlayer {
  private overlay: HTMLDivElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;

  private def: CutsceneDef | null = null;
  private preview = false;
  private onComplete: (() => void) | null = null;
  private running = false;

  private sceneIndex = 0;
  private turnIndex = 0;
  private revealChars = 0;
  private totalChars = 0;
  private wrappedLines: string[] = [];

  // Camera choreography state
  private fromCam: CameraKeyframe = { focusX: 0.5, focusY: 0.5, zoom: 1.04, tiltDeg: 0 };
  private toCam: CameraKeyframe = { focusX: 0.5, focusY: 0.5, zoom: 1.04, tiltDeg: 0 };
  private curCam: CameraKeyframe = { focusX: 0.5, focusY: 0.5, zoom: 1.04, tiltDeg: 0 };
  private camEaseMs = 650;

  // Scene cross-fade transition state
  private prevSceneImageUrl: string | null = null;
  private prevSceneCam: CameraKeyframe | null = null;
  private sceneEnteredAt = 0;
  private turnEnteredAt = 0;
  private animTime = 0;
  private lastFrameAt = 0;
  private rafId = 0;

  private readonly motes = createAmbientMotes(28);

  constructor() {
    window.addEventListener("keydown", this.handleKeyDown, true);
    preloadCutsceneImages();
  }

  isActive(): boolean {
    return this.running;
  }

  getCurrentCutsceneId(): string | null {
    return this.running ? (this.def?.id ?? null) : null;
  }

  play(cutsceneId: string, opts?: CutscenePlayOptions): boolean {
    const def = getCutscene(cutsceneId);
    if (!def || def.scenes.length === 0) return false;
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
  }

  private startDef(def: CutsceneDef): void {
    this.def = def;
    for (const s of def.scenes) loadKeyframeImage(s.imageUrl);
    this.sceneIndex = 0;
    this.turnIndex = 0;
    this.prevSceneImageUrl = null;
    this.prevSceneCam = null;
    this.animTime = 0;
    const now = performance.now();
    this.sceneEnteredAt = now;
    this.turnEnteredAt = now;
    this.lastFrameAt = now;

    const firstTurn = def.scenes[0]?.turns[0];
    const startCam = firstTurn
      ? {
          focusX: firstTurn.camera.focusX,
          focusY: firstTurn.camera.focusY,
          zoom: Math.max(1.0, firstTurn.camera.zoom - 0.08),
          tiltDeg: 0,
        }
      : { focusX: 0.5, focusY: 0.5, zoom: 1.0, tiltDeg: 0 };
    this.fromCam = { ...startCam };
    this.curCam = { ...startCam };
    this.applyCurrentTurn(now, false);

    this.running = true;
    if (this.overlay) {
      this.overlay.style.display = "flex";
      this.overlay.setAttribute("aria-hidden", "false");
    }
    if (!this.rafId) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private applyCurrentTurn(now: number, keepPrevCam: boolean): void {
    const scene = this.def?.scenes[this.sceneIndex];
    const turn = scene?.turns[this.turnIndex];
    if (!scene || !turn) return;

    this.turnEnteredAt = now;
    this.revealChars = 0;
    this.camEaseMs = turn.easeMs ?? 650;
    if (keepPrevCam) {
      this.fromCam = { ...this.curCam };
    } else {
      // Opening of a new scene: start slightly wider for a crisp comic punch-in.
      this.fromCam = {
        focusX: clamp(turn.camera.focusX * 0.5 + 0.25, 0.1, 0.9),
        focusY: clamp(turn.camera.focusY * 0.5 + 0.25, 0.1, 0.9),
        zoom: Math.max(1.0, turn.camera.zoom - 0.12),
        tiltDeg: 0,
      };
      this.curCam = { ...this.fromCam };
    }
    this.toCam = { ...turn.camera };

    // Layout wrapped dialogue text
    const ctx = this.ctx;
    if (ctx) {
      const hasPortrait = turn.speaker !== "narrator";
      const textMaxW = FRAME_RECT.w - 36 - (hasPortrait ? 108 : 24) - 44;
      ctx.font = font(700, 14);
      this.wrappedLines = wrapText(ctx, turn.text, textMaxW);
      this.totalChars = this.wrappedLines.reduce((acc, l) => acc + l.length, 0);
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

  private advance(): void {
    const def = this.def;
    if (!def || !this.running) return;
    if (this.revealChars < this.totalChars) {
      this.revealChars = this.totalChars;
      return;
    }
    const scene = def.scenes[this.sceneIndex];
    if (!scene) return;
    const now = performance.now();
    if (this.turnIndex + 1 < scene.turns.length) {
      this.turnIndex += 1;
      this.applyCurrentTurn(now, true);
    } else if (this.sceneIndex + 1 < def.scenes.length) {
      this.prevSceneImageUrl = scene.imageUrl;
      this.prevSceneCam = { ...this.curCam };
      this.sceneIndex += 1;
      this.turnIndex = 0;
      this.sceneEnteredAt = now;
      this.applyCurrentTurn(now, false);
    } else {
      this.close(true);
    }
  }

  private isLastTurn(): boolean {
    const def = this.def;
    if (!def) return true;
    const scene = def.scenes[this.sceneIndex];
    return (
      this.sceneIndex === def.scenes.length - 1 &&
      Boolean(scene) &&
      this.turnIndex === scene.turns.length - 1
    );
  }

  private previewTabs(): Array<{ def: CutsceneDef; rect: Rect }> {
    if (!this.preview) return [];
    const tabW = 96;
    const tabH = 26;
    const gap = 6;
    const list = CUTSCENES;
    let rightEdge = SKIP_RECT.x - 10;
    const out: Array<{ def: CutsceneDef; rect: Rect }> = [];
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const x = rightEdge - tabW;
      out.unshift({ def: list[i], rect: { x, y: 13, w: tabW, h: tabH } });
      rightEdge = x - gap;
    }
    return out;
  }

  private ensureDom(): void {
    if (this.overlay && this.canvas && this.ctx) return;

    const overlay = document.createElement("div");
    overlay.id = "cutscene-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Motion-comic story cutscene");
    overlay.setAttribute("aria-hidden", "true");
    Object.assign(overlay.style, {
      position: "fixed",
      inset: "0",
      zIndex: "60",
      display: "none",
      alignItems: "center",
      justifyContent: "center",
      padding: "12px",
      background: "rgba(5, 9, 13, 0.94)",
      backdropFilter: "blur(6px)",
      userSelect: "none",
      touchAction: "manipulation",
      cursor: "pointer",
    });

    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    Object.assign(canvas.style, {
      width: "min(96vw, 1080px)",
      maxHeight: "92vh",
      aspectRatio: "16 / 9",
      display: "block",
      borderRadius: "10px",
      boxShadow: "0 20px 60px rgba(0, 0, 0, 0.85)",
    });

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.addEventListener("pointerdown", this.handlePointerDown);
    overlay.addEventListener("pointerdown", (e) => {
      if (e.target === overlay && this.running) {
        e.preventDefault();
        this.advance();
      }
    });

    overlay.appendChild(canvas);
    document.body.appendChild(overlay);
    this.overlay = overlay;
    this.canvas = canvas;
    this.ctx = ctx;
  }

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (!this.running) return;
    if (e.code === "Escape") {
      e.preventDefault();
      e.stopImmediatePropagation();
      this.skip();
      return;
    }
    if (
      e.code === "Space" ||
      e.code === "Enter" ||
      e.code === "ArrowRight" ||
      e.code === "KeyE" ||
      e.code === "KeyF"
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) this.advance();
    }
  };

  private readonly handlePointerDown = (e: PointerEvent): void => {
    if (!this.running || !this.canvas) return;
    e.preventDefault();
    e.stopPropagation();
    const bounds = this.canvas.getBoundingClientRect();
    const cx = ((e.clientX - bounds.left) / bounds.width) * W;
    const cy = ((e.clientY - bounds.top) / bounds.height) * H;

    if (pointInRect(cx, cy, SKIP_RECT)) {
      this.skip();
      return;
    }
    for (const tab of this.previewTabs()) {
      if (pointInRect(cx, cy, tab.rect)) {
        if (this.def?.id !== tab.def.id) {
          this.onComplete = null;
          this.startDef(tab.def);
        }
        return;
      }
    }
    this.advance();
  };

  private readonly tick = (now: number): void => {
    if (!this.running) {
      this.rafId = 0;
      return;
    }
    const dt = Math.min(0.05, Math.max(0, (now - this.lastFrameAt) / 1000));
    this.lastFrameAt = now;
    this.animTime += dt;

    if (this.revealChars < this.totalChars) {
      this.revealChars = Math.min(
        this.totalChars,
        this.revealChars + TYPEWRITER_CPS * dt,
      );
    }

    // Update smooth pan/zoom camera + subtle living drift
    const turnAgeMs = Math.max(0, now - this.turnEnteredAt);
    const turnAgeSec = turnAgeMs / 1000;
    const p = easeOutCubic(turnAgeMs / Math.max(1, this.camEaseMs));
    const driftX = (this.toCam.driftX ?? 0) * Math.min(turnAgeSec, 4.5);
    const driftY = (this.toCam.driftY ?? 0) * Math.min(turnAgeSec, 4.5);
    const driftZoom = (this.toCam.driftZoom ?? 0) * Math.min(turnAgeSec, 4.5);

    this.curCam = {
      focusX:
        this.fromCam.focusX + (this.toCam.focusX - this.fromCam.focusX) * p + driftX,
      focusY:
        this.fromCam.focusY + (this.toCam.focusY - this.fromCam.focusY) * p + driftY,
      zoom:
        this.fromCam.zoom + (this.toCam.zoom - this.fromCam.zoom) * p + driftZoom,
      tiltDeg:
        (this.fromCam.tiltDeg ?? 0) +
        ((this.toCam.tiltDeg ?? 0) - (this.fromCam.tiltDeg ?? 0)) * p,
    };

    this.render(now);
    this.rafId = requestAnimationFrame(this.tick);
  };

  private render(now: number): void {
    const ctx = this.ctx;
    const def = this.def;
    if (!ctx || !def) return;
    const scene = def.scenes[this.sceneIndex];
    const turn = scene?.turns[this.turnIndex];
    if (!scene || !turn) return;

    // 1. Dark comic-page matte backdrop
    ctx.fillStyle = "#080e14";
    ctx.fillRect(0, 0, W, H);

    // 2. Top Header Bar (Title, preview tabs, SKIP)
    this.drawHeader(ctx, def);

    // 3. Full-bleed Motion-Comic Frame with smooth pan/zoom, shake, flash, speed-lines
    const turnAgeMs = Math.max(0, now - this.turnEnteredAt);
    const shakeDecay = turn.shake
      ? Math.max(0, 1 - turnAgeMs / 420) * turn.shake
      : 0;
    const shakeX = shakeDecay > 0.1 ? Math.sin(now * 0.085) * shakeDecay : 0;
    const shakeY = shakeDecay > 0.1 ? Math.cos(now * 0.11) * shakeDecay * 0.7 : 0;

    // Parchment comic frame mat
    ctx.save();
    ctx.fillStyle = "#141d24";
    ctx.fillRect(FRAME_RECT.x - 4, FRAME_RECT.y - 4, FRAME_RECT.w + 8, FRAME_RECT.h + 8);
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(FRAME_RECT.x - 4, FRAME_RECT.y - 4, FRAME_RECT.w + 8, FRAME_RECT.h + 8);

    // Clip to inner comic frame
    ctx.beginPath();
    ctx.rect(FRAME_RECT.x, FRAME_RECT.y, FRAME_RECT.w, FRAME_RECT.h);
    ctx.clip();

    // Draw outgoing scene during 320ms cross-fade
    const sceneAgeMs = Math.max(0, now - this.sceneEnteredAt);
    const fadeT = clamp01(sceneAgeMs / 320);
    if (this.prevSceneImageUrl && this.prevSceneCam && fadeT < 1) {
      this.drawKeyframeWithCamera(
        ctx,
        this.prevSceneImageUrl,
        this.prevSceneCam,
        0,
        0,
        1,
      );
      this.drawKeyframeWithCamera(
        ctx,
        scene.imageUrl,
        this.curCam,
        shakeX,
        shakeY,
        fadeT,
      );
    } else {
      this.drawKeyframeWithCamera(
        ctx,
        scene.imageUrl,
        this.curCam,
        shakeX,
        shakeY,
        1,
      );
    }

    // Ambient live particles over artwork (lantern motes, sparks/feathers, night mist)
    if (scene.fxOverlay) {
      this.drawAmbientOverlay(ctx, scene.fxOverlay);
    }

    // Comic radial action speed-lines on dramatic beats
    if (turn.speedLines) {
      this.drawSpeedLines(ctx, now);
    }

    // Subtle cinematic vignette (keeps bottom dialogue readable)
    const vig = ctx.createLinearGradient(
      0,
      FRAME_RECT.y + FRAME_RECT.h * 0.45,
      0,
      FRAME_RECT.y + FRAME_RECT.h,
    );
    vig.addColorStop(0, "rgba(7, 11, 16, 0)");
    vig.addColorStop(0.62, "rgba(7, 11, 16, 0.35)");
    vig.addColorStop(1, "rgba(7, 11, 16, 0.86)");
    ctx.fillStyle = vig;
    ctx.fillRect(FRAME_RECT.x, FRAME_RECT.y, FRAME_RECT.w, FRAME_RECT.h);

    // Impact flash
    if (turn.flash && turnAgeMs < 280) {
      const a = turn.flash * (1 - turnAgeMs / 280);
      ctx.fillStyle = `rgba(255, 245, 214, ${a.toFixed(3)})`;
      ctx.fillRect(FRAME_RECT.x, FRAME_RECT.y, FRAME_RECT.w, FRAME_RECT.h);
    }

    // Scene location caption (top-left parchment box)
    if (scene.caption) {
      this.drawCaption(ctx, scene.caption);
    }

    // Scene progress badge (top-right inside frame)
    this.drawSceneBadge(ctx, def);

    // Pop-in Comic SFX Stamp ("CRASH!!", "SNATCH!", "DONG!!")
    if (turn.sfxStamp) {
      this.drawSfxStamp(ctx, turn.sfxStamp, turnAgeMs);
    }

    // Dialogue strip + on-model expression portrait
    this.drawDialogueStrip(ctx, turn, now);

    ctx.restore();

    // Inner ink outline around comic panel
    ctx.strokeStyle = "#090c10";
    ctx.lineWidth = 3;
    ctx.strokeRect(FRAME_RECT.x, FRAME_RECT.y, FRAME_RECT.w, FRAME_RECT.h);

    // Footer controls hint + turn dots
    this.drawFooter(ctx, def, scene);
  }

  private drawKeyframeWithCamera(
    ctx: CanvasRenderingContext2D,
    imageUrl: string,
    cam: CameraKeyframe,
    shakeX: number,
    shakeY: number,
    alpha: number,
  ): void {
    const entry = loadKeyframeImage(imageUrl);
    ctx.save();
    ctx.globalAlpha = alpha;

    if (!entry.loaded || entry.img.naturalWidth === 0) {
      const g = ctx.createLinearGradient(0, FRAME_RECT.y, 0, FRAME_RECT.y + FRAME_RECT.h);
      g.addColorStop(0, "#122430");
      g.addColorStop(1, "#0a131a");
      ctx.fillStyle = g;
      ctx.fillRect(FRAME_RECT.x, FRAME_RECT.y, FRAME_RECT.w, FRAME_RECT.h);
      ctx.restore();
      return;
    }

    const iw = entry.img.naturalWidth;
    const ih = entry.img.naturalHeight;
    const zoom = Math.max(1.0, cam.zoom);

    // Compute cover dimensions so image always fills FRAME_RECT with zero black bars
    const baseScale = Math.max(FRAME_RECT.w / iw, FRAME_RECT.h / ih);
    const drawW = iw * baseScale * zoom;
    const drawH = ih * baseScale * zoom;

    const targetOffsetX = FRAME_RECT.w * 0.5 - cam.focusX * drawW;
    const targetOffsetY = FRAME_RECT.h * 0.48 - cam.focusY * drawH;

    // Clamp inside image bounds so we never expose blank edges while panning
    const clampedX = clamp(targetOffsetX, FRAME_RECT.w - drawW, 0);
    const clampedY = clamp(targetOffsetY, FRAME_RECT.h - drawH, 0);

    const cx = FRAME_RECT.x + FRAME_RECT.w * 0.5;
    const cy = FRAME_RECT.y + FRAME_RECT.h * 0.5;
    if (cam.tiltDeg && Math.abs(cam.tiltDeg) > 0.05) {
      ctx.translate(cx, cy);
      ctx.rotate((cam.tiltDeg * Math.PI) / 180);
      // Slight 1.03 safety scale so tilt never exposes corners
      ctx.scale(1.03, 1.03);
      ctx.translate(-cx, -cy);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(
      entry.img,
      FRAME_RECT.x + clampedX + shakeX,
      FRAME_RECT.y + clampedY + shakeY,
      drawW,
      drawH,
    );
    ctx.restore();
  }

  private drawAmbientOverlay(
    ctx: CanvasRenderingContext2D,
    kind: CutsceneFxOverlay,
  ): void {
    ctx.save();
    for (const m of this.motes) {
      const t = this.animTime;
      const speedMult = kind === "sparks_feathers" ? 2.4 : kind === "moon_mist" ? 0.65 : 1.0;
      const px =
        FRAME_RECT.x +
        ((((m.x + m.vx * t * speedMult) % 1) + 1) % 1) * FRAME_RECT.w;
      const py =
        FRAME_RECT.y +
        ((((m.y + m.vy * t * speedMult) % 1) + 1) % 1) * FRAME_RECT.h;
      const twinkle = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.8 + m.phase));

      if (kind === "sparks_feathers") {
        ctx.fillStyle = m.phase > 3.2 ? "#ff5c7c" : "#ffd452";
        ctx.globalAlpha = twinkle * 0.78;
        ctx.beginPath();
        ctx.ellipse(px, py, m.size * 1.4, m.size * 0.6, t * 2 + m.phase, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === "moon_mist") {
        ctx.fillStyle = "#8fd4dc";
        ctx.globalAlpha = twinkle * 0.16;
        ctx.beginPath();
        ctx.arc(px, py, m.size * 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = m.tint;
        ctx.globalAlpha = twinkle * 0.62;
        ctx.beginPath();
        ctx.arc(px, py, m.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawSpeedLines(ctx: CanvasRenderingContext2D, now: number): void {
    const cx = FRAME_RECT.x + FRAME_RECT.w * 0.5;
    const cy = FRAME_RECT.y + FRAME_RECT.h * 0.42;
    const outerR = Math.hypot(FRAME_RECT.w, FRAME_RECT.h) * 0.62;
    const pulse = 0.5 + 0.5 * Math.sin(now * 0.02);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 240, 200, ${(0.22 + pulse * 0.14).toFixed(3)})`;
    ctx.lineWidth = 2;
    const rays = 34;
    for (let i = 0; i < rays; i += 1) {
      const a = (i / rays) * Math.PI * 2 + Math.sin(i * 19.3) * 0.04;
      const innerR = outerR * (0.56 + ((i * 37) % 10) * 0.022);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
      ctx.lineTo(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawCaption(ctx: CanvasRenderingContext2D, caption: string): void {
    ctx.save();
    ctx.font = font(800, 11);
    const w = ctx.measureText(caption).width + 22;
    const h = 24;
    const x = FRAME_RECT.x + 12;
    const y = FRAME_RECT.y + 12;

    ctx.fillStyle = "rgba(8, 10, 14, 0.58)";
    ctx.fillRect(x + 3, y + 3, w, h);
    ctx.fillStyle = PARCHMENT;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = BRASS;
    ctx.fillRect(x, y, 4, h);
    ctx.strokeStyle = "#120e0b";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = "#1c150e";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(caption, x + 12, y + h / 2 + 0.5);
    ctx.restore();
  }

  private drawSceneBadge(ctx: CanvasRenderingContext2D, def: CutsceneDef): void {
    const text = `SCENE ${this.sceneIndex + 1}/${def.scenes.length}`;
    ctx.save();
    ctx.font = font(800, 10);
    const w = ctx.measureText(text).width + 18;
    const h = 22;
    const x = FRAME_RECT.x + FRAME_RECT.w - w - 12;
    const y = FRAME_RECT.y + 12;
    ctx.fillStyle = "rgba(10, 16, 22, 0.82)";
    pathRoundRect(ctx, x, y, w, h, 4);
    ctx.fill();
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = AMBER;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
    ctx.restore();
  }

  private drawSfxStamp(
    ctx: CanvasRenderingContext2D,
    stamp: ComicSfxStamp,
    turnAgeMs: number,
  ): void {
    const pop = clamp01(turnAgeMs / 170);
    // Slight comic overshoot spring
    const spring = pop < 1 ? 0.4 + 0.72 * Math.sin(pop * Math.PI * 0.72) : 1.0;
    const x = FRAME_RECT.x + FRAME_RECT.w * stamp.x;
    const y = FRAME_RECT.y + FRAME_RECT.h * stamp.y;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((stamp.rotateDeg * Math.PI) / 180);
    const s = (stamp.scale ?? 1) * spring;
    ctx.scale(s, s);

    ctx.font = font(900, 32);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 7;
    ctx.strokeStyle = stamp.strokeColor ?? "#120a0d";
    ctx.strokeText(stamp.text, 0, 0);
    ctx.fillStyle = stamp.color;
    ctx.fillText(stamp.text, 0, 0);
    ctx.restore();
  }

  private drawDialogueStrip(
    ctx: CanvasRenderingContext2D,
    turn: CutsceneTurn,
    now: number,
  ): void {
    const style = SPEAKER_STYLE[turn.speaker];
    const portrait = getPortraitForTurn(turn.speaker, turn.expression);
    const pad = 14;
    const boxH = 104;
    const boxW = FRAME_RECT.w - pad * 2;
    const bx = FRAME_RECT.x + pad;
    const by = FRAME_RECT.y + FRAME_RECT.h - boxH - 12;

    const age = clamp01((now - this.turnEnteredAt) / 160);
    const popScale = 0.96 + 0.04 * easeOutCubic(age);

    ctx.save();
    ctx.translate(bx + boxW / 2, by + boxH);
    ctx.scale(popScale, popScale);
    ctx.translate(-(bx + boxW / 2), -(by + boxH));

    // Portrait card on left for speaking characters (cropped live from our on-model Hi-Bit art!)
    let bubbleX = bx;
    let bubbleW = boxW;
    if (portrait) {
      const pSize = 96;
      const px = bx;
      const py = by + boxH - pSize;
      const talkingBob =
        this.revealChars < this.totalChars ? Math.sin(now * 0.032) * 2.2 : 0;

      // Shadow
      ctx.fillStyle = "rgba(5, 8, 12, 0.55)";
      pathRoundRect(ctx, px + 3, py + 3 + talkingBob, pSize, pSize, 10);
      ctx.fill();

      // Portrait frame
      ctx.save();
      pathRoundRect(ctx, px, py + talkingBob, pSize, pSize, 10);
      ctx.clip();
      const entry = loadKeyframeImage(portrait.imageUrl);
      if (entry.loaded && entry.img.naturalWidth > 0) {
        const sx = portrait.x * entry.img.naturalWidth;
        const sy = portrait.y * entry.img.naturalHeight;
        const sw = portrait.w * entry.img.naturalWidth;
        const sh = portrait.h * entry.img.naturalHeight;
        ctx.drawImage(entry.img, sx, sy, sw, sh, px, py + talkingBob, pSize, pSize);
      } else {
        ctx.fillStyle = "#182630";
        ctx.fillRect(px, py + talkingBob, pSize, pSize);
      }
      ctx.restore();

      // Crisp colored comic border around portrait
      ctx.strokeStyle = style.accent;
      ctx.lineWidth = 3;
      pathRoundRect(ctx, px, py + talkingBob, pSize, pSize, 10);
      ctx.stroke();

      // Expression emoticon pill top-right of portrait
      const iconW = 24;
      const iconH = 22;
      const ix = px + pSize - iconW + 4;
      const iy = py - 5 + talkingBob;
      ctx.fillStyle = style.accent;
      pathRoundRect(ctx, ix, iy, iconW, iconH, 6);
      ctx.fill();
      ctx.strokeStyle = "#120f12";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = font(900, 12);
      ctx.fillStyle = style.badgeText;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(portrait.badgeIcon, ix + iconW / 2, iy + iconH / 2 + 0.5);

      bubbleX = bx + pSize + 12;
      bubbleW = boxW - pSize - 12;
    }

    // Bubble drop shadow
    ctx.fillStyle = "rgba(6, 9, 13, 0.5)";
    if (turn.speaker === "corvus") {
      traceShoutBubble(ctx, bubbleX + 3, by + 3, bubbleW, boxH);
      ctx.fill();
    } else {
      pathRoundRect(
        ctx,
        bubbleX + 3,
        by + 3,
        bubbleW,
        boxH,
        turn.speaker === "narrator" ? 4 : 12,
      );
      ctx.fill();
    }

    // Speech tail pointing toward portrait
    if (portrait) {
      ctx.fillStyle = style.bubbleBg;
      ctx.beginPath();
      ctx.moveTo(bubbleX + 2, by + 36);
      ctx.lineTo(bubbleX - 11, by + 46);
      ctx.lineTo(bubbleX + 2, by + 56);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#141016";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Bubble fill + border
    ctx.fillStyle = style.bubbleBg;
    if (turn.speaker === "corvus") {
      traceShoutBubble(ctx, bubbleX, by, bubbleW, boxH);
      ctx.fill();
      ctx.strokeStyle = "#141016";
      ctx.lineWidth = 2.8;
      ctx.lineJoin = "round";
      ctx.stroke();
    } else {
      pathRoundRect(
        ctx,
        bubbleX,
        by,
        bubbleW,
        boxH,
        turn.speaker === "narrator" ? 4 : 12,
      );
      ctx.fill();
      ctx.strokeStyle = turn.speaker === "narrator" ? "#4a361f" : "#141016";
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }

    // Speaker badge + mood tag
    ctx.font = font(900, 11);
    const labelText = portrait
      ? `${style.label} · ${portrait.moodLabel}`
      : style.label;
    const badgeW = ctx.measureText(labelText).width + 18;
    const badgeX = bubbleX + 14;
    const badgeY = by + 11;
    ctx.fillStyle = style.accent;
    pathRoundRect(ctx, badgeX, badgeY, badgeW, 19, 4);
    ctx.fill();
    ctx.strokeStyle = "#141016";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = style.badgeText;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(labelText, badgeX + 9, badgeY + 10);

    // Typewriter text
    ctx.font = font(700, 14);
    ctx.fillStyle = turn.speaker === "corvus" ? "#2e0d14" : "#1d150e";
    ctx.textBaseline = "alphabetic";
    let remaining = Math.floor(this.revealChars);
    const textX = bubbleX + 15;
    const firstBaseline = by + 51;
    for (let i = 0; i < this.wrappedLines.length; i += 1) {
      const full = this.wrappedLines[i] ?? "";
      if (remaining <= 0) break;
      const shown = full.slice(0, Math.min(full.length, remaining));
      remaining -= full.length;
      ctx.fillText(shown, textX, firstBaseline + i * 20);
    }

    // Next / Finish indicator
    if (this.revealChars >= this.totalChars) {
      const bob = Math.sin(now / 150) * 1.8;
      const label = this.isLastTurn() ? "PLAY ▶" : "NEXT ▼";
      ctx.font = font(900, 11);
      const lw = ctx.measureText(label).width;
      ctx.fillStyle = turn.speaker === "narrator" ? "#7a4e16" : "#241910";
      ctx.textAlign = "right";
      ctx.fillText(label, bubbleX + bubbleW - 14, by + boxH - 11 + bob);
      void lw;
    }

    ctx.restore();
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  private drawHeader(ctx: CanvasRenderingContext2D, def: CutsceneDef): void {
    ctx.save();
    ctx.font = font(800, 14);
    ctx.fillStyle = AMBER;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(def.title, 20, 26);

    // Preview tabs
    for (const tab of this.previewTabs()) {
      const active = this.def?.id === tab.def.id;
      ctx.fillStyle = active ? AMBER : "#16222b";
      pathRoundRect(ctx, tab.rect.x, tab.rect.y, tab.rect.w, tab.rect.h, 5);
      ctx.fill();
      ctx.strokeStyle = active ? "#141016" : BRASS;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.font = font(800, 10);
      ctx.fillStyle = active ? "#141016" : PARCHMENT;
      ctx.textAlign = "center";
      ctx.fillText(
        tab.def.shortTabLabel,
        tab.rect.x + tab.rect.w / 2,
        tab.rect.y + tab.rect.h / 2 + 0.5,
      );
    }

    // SKIP button
    ctx.fillStyle = "#18242e";
    pathRoundRect(ctx, SKIP_RECT.x, SKIP_RECT.y, SKIP_RECT.w, SKIP_RECT.h, 5);
    ctx.fill();
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = font(800, 11);
    ctx.fillStyle = PARCHMENT;
    ctx.textAlign = "center";
    ctx.fillText("SKIP [ESC]", SKIP_RECT.x + SKIP_RECT.w / 2, SKIP_RECT.y + SKIP_RECT.h / 2 + 0.5);
    ctx.restore();
  }

  private drawFooter(
    ctx: CanvasRenderingContext2D,
    def: CutsceneDef,
    scene: CutsceneScene,
  ): void {
    const y = H - 15;
    ctx.save();
    ctx.font = font(700, 11);
    ctx.fillStyle = MUTED;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("CLICK / SPACE / ENTER TO ADVANCE · ESC TO SKIP", 20, y);

    // Turn progress dots for the current scene
    const dotSpacing = 12;
    const totalW = (scene.turns.length - 1) * dotSpacing;
    const startX = W - 24 - totalW;
    for (let i = 0; i < scene.turns.length; i += 1) {
      ctx.beginPath();
      ctx.arc(startX + i * dotSpacing, y, i === this.turnIndex ? 4 : 2.6, 0, Math.PI * 2);
      ctx.fillStyle = i === this.turnIndex ? AMBER : i < this.turnIndex ? BRASS : "#334756";
      ctx.fill();
    }
    void def;
    ctx.restore();
  }
}

function traceShoutBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const n = Math.max(6, Math.round(w / 62));
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 0; i < n; i += 1) {
    const x0 = x + (w * i) / n;
    const x1 = x + (w * (i + 1)) / n;
    ctx.lineTo((x0 + x1) / 2, y - 5);
    ctx.lineTo(x1, y);
  }
  const ym = y + h / 2;
  ctx.lineTo(x + w + 5, ym);
  ctx.lineTo(x + w, y + h);
  for (let i = 0; i < n; i += 1) {
    const x0 = x + w - (w * i) / n;
    const x1 = x + w - (w * (i + 1)) / n;
    ctx.lineTo((x0 + x1) / 2, y + h + 5);
    ctx.lineTo(x1, y + h);
  }
  ctx.lineTo(x - 5, ym);
  ctx.closePath();
}
