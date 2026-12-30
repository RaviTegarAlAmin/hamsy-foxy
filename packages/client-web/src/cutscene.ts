import type {
  CharacterId,
  CutsceneSyncState,
  CutsceneVoteAction,
} from "@hamsy/protocol";

export type CutsceneSpeaker = "foxy" | "hamsy" | "jiji" | "corvus" | "narrator";

export type CutsceneExpression =
  | "smirk"
  | "annoyed"
  | "excited"
  | "indignant"
  | "proud"
  | "shocked"
  | "determined"
  | "menacing";

export type CutsceneFxOverlay = "lantern_motes" | "sparks_feathers" | "moon_mist";

export type ComicActionLinesKind =
  | "radial_burst"
  | "flight_blur"
  | "tension_vertical"
  | "bonk_stars";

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

/**
 * Non-repeating (one-shot) frame animation sequence — plays frames 0..N-1 once
 * and holds on the final frame while continuous blur/speed-line FX keep looping.
 */
export interface OneShotFrameSequence {
  imageUrls: string[];
  /** Milliseconds to hold each intermediate frame before advancing. */
  frameMs: number;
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
  /** Brief comic impact flash alpha (0..1, decays over ~280ms). */
  flash?: number;
  /** Multi-line comic-book action effect (loops continuously during this turn). */
  comicLines?: ComicActionLinesKind;
  /** Optional Ben-Day halftone comic border tint when zooming tightly onto a character. */
  halftoneTint?: string;
  /**
   * Triggers a single non-repeating wing-downstroke gust + backward-flight lift recoil
   * when this turn begins, while `flight_blur` / `radial_burst` lines keep repeating.
   */
  oneShotWingFlap?: boolean;
  /** Optional comic book sound-effect stamp ("CRASH!!", "FWOOOM!!", "BONK!!"). */
  sfxStamp?: ComicSfxStamp;
}

export interface CutsceneScene {
  id: string;
  imageUrl: string;
  /** Optional non-repeating multi-frame sequence (plays once, holds final frame). */
  oneShotFrames?: OneShotFrameSequence;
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

export interface CutsceneProgressSnapshot {
  cutsceneId: string;
  sceneIndex: number;
  turnIndex: number;
  totalTurnsByScene: number[];
  preview: boolean;
}

interface CutsceneOnlineSync {
  localRole: CharacterId;
  state: CutsceneSyncState;
  onVote: (
    action: CutsceneVoteAction,
    sceneIndex: number,
    turnIndex: number,
  ) => void;
}

// ---------------- Keyframe image paths ----------------

const IMG_FESTIVAL = "/cutscenes/act1_01_festival.jpg";
const IMG_FOXY_CUTIN = "/cutscenes/act1_02_foxy_cutin.jpg";
const IMG_HAMSY_CUTIN = "/cutscenes/act1_03_hamsy_cutin.jpg";
const IMG_BARON_OMEN = "/cutscenes/act1_04_baron_omen.jpg";
const IMG_HEIST_CHAOS = "/cutscenes/act1_05_heist_chaos.jpg";
const IMG_BARON_FLEE_UP = "/cutscenes/act1_06a_baron_flee_up.jpg";
const IMG_BARON_FLEE_DOWN = "/cutscenes/act1_06b_baron_flee_down.jpg";
const IMG_TRUCE_BONK = "/cutscenes/act1_07_truce_bonk.jpg";
const IMG_AMBUSH = "/cutscenes/act1_02_ambush.jpg";
const IMG_PURSUIT = "/cutscenes/act1_03_pursuit.jpg";
const IMG_ACT1_BOSS_INTRO = "/cutscenes/act1_boss_intro.jpg";
const IMG_ACT1_BOSS_DEFEAT = "/cutscenes/act1_boss_defeat.jpg";
const IMG_ACT2_BOSS_INTRO = "/cutscenes/act2_boss_intro.jpg";
const IMG_ACT2_BOSS_DEFEAT = "/cutscenes/act2_boss_defeat.jpg";

// ---------------- Motion-Comic Storyboard Cutscenes ----------------

export const ACT1_INTRO_CUTSCENE: CutsceneDef = {
  id: "act1-opening",
  shortTabLabel: "1-1 Opening",
  title: "ACT 1 · THE SUNSEED FESTIVAL HEIST",
  scenes: [
    // SHOT 1: Wide Clockwork Square w/ NPC crowd, Mayor Jiji, tall Foxy & tiny knee-high Hamsy
    {
      id: "scene-festival-wide",
      imageUrl: IMG_FESTIVAL,
      caption: "CLOCKWORK SQUARE · THE SUNSEED FESTIVAL",
      fxOverlay: "lantern_motes",
      turns: [
        {
          speaker: "narrator",
          text: "Warm lantern light spills across Clockwork Square. Rabbits, badgers, owls, and mice gather as Mayor Jiji unveils the town's Sunseed Relic.",
          camera: { focusX: 0.5, focusY: 0.66, zoom: 1.0, driftX: 0.005, driftZoom: 0.008 },
          easeMs: 900,
        },
        {
          speaker: "jiji",
          expression: "proud",
          text: "Ho-ho! Welcome, citizens of Clockwork Town! As long as this Sunseed glows, every gear turns and every hearth stays warm!",
          camera: { focusX: 0.69, focusY: 0.56, zoom: 1.48, driftX: 0.005, driftZoom: 0.01 },
          easeMs: 700,
        },
        {
          speaker: "foxy",
          expression: "annoyed",
          text: "A whole square of cheering townsfolk... and somehow the noisiest tinker-hamster in the guild parks himself right on my boots.",
          camera: { focusX: 0.36, focusY: 0.68, zoom: 1.38, tiltDeg: -0.5, driftX: -0.004 },
          easeMs: 650,
          halftoneTint: "#3cc7b2",
        },
      ],
    },

    // SHOT 2: Foxy Dramatic Comic Close-Up (Teal Halftone Background Shift!)
    {
      id: "scene-banter-foxy",
      imageUrl: IMG_FOXY_CUTIN,
      caption: "FOXY · SOLO ROOFTOP ROGUE",
      turns: [
        {
          speaker: "foxy",
          expression: "smirk",
          text: "Listen, fuzzball—foxes work sleek, solo, and silent. Hamsters clank around like runaway teakettles!",
          camera: { focusX: 0.52, focusY: 0.45, zoom: 1.08, tiltDeg: -1.4, driftX: -0.006, driftZoom: 0.018 },
          easeMs: 420,
          comicLines: "radial_burst",
          halftoneTint: "#3cc7b2",
        },
        {
          speaker: "foxy",
          expression: "smirk",
          text: "Foxes and Guild hamsters haven't agreed since the Great Clocktower Dispute. I'm only here for the free chestnut tarts—keep your oily wrench off my scarf.",
          camera: { focusX: 0.56, focusY: 0.42, zoom: 1.24, tiltDeg: -1.8, driftZoom: 0.012 },
          easeMs: 480,
          halftoneTint: "#3cc7b2",
        },
      ],
    },

    // SHOT 3: Hamsy Dramatic Comic Close-Up (Amber Starburst + Gears Background Shift!)
    {
      id: "scene-banter-hamsy",
      imageUrl: IMG_HAMSY_CUTIN,
      caption: "HAMSY · CLOCKWORK GUILD TINKER",
      turns: [
        {
          speaker: "hamsy",
          expression: "indignant",
          text: "RUNAWAY TEAKETTLE?! Without Hamster Guild gears, your precious rooftops wouldn't even have chimneys to skulk behind!",
          camera: { focusX: 0.48, focusY: 0.48, zoom: 1.1, tiltDeg: 1.6, driftX: 0.006, driftZoom: 0.02 },
          easeMs: 360,
          shake: 6,
          comicLines: "radial_burst",
          halftoneTint: "#ffd452",
          sfxStamp: {
            text: "CLANG!",
            x: 0.24,
            y: 0.22,
            color: "#ffd452",
            strokeColor: "#1d1004",
            rotateDeg: -11,
            scale: 0.94,
          },
        },
        {
          speaker: "hamsy",
          expression: "indignant",
          text: "And for the record, my Acorn Jetpack is a precision marvel—unlike SOME folks' glorified laundry rope!",
          camera: { focusX: 0.45, focusY: 0.45, zoom: 1.26, tiltDeg: 2.0, driftZoom: 0.012 },
          easeMs: 440,
          comicLines: "radial_burst",
          halftoneTint: "#ffd452",
        },
      ],
    },

    // SHOT 4: Dramatic Baron Corvus Entrance (Low on Talons & Cape -> Pan Up Back/Monocle -> Swooping Crows!)
    {
      id: "scene-baron-omen",
      imageUrl: IMG_BARON_OMEN,
      caption: "HIGH ABOVE THE SQUARE · UNINVITED GUESTS",
      fxOverlay: "moon_mist",
      turns: [
        {
          speaker: "corvus",
          expression: "menacing",
          text: "Heh... look at them bickering and feasting down there, oblivious beneath the moonlight.",
          camera: { focusX: 0.34, focusY: 0.74, zoom: 1.92, tiltDeg: -1.0, driftY: -0.018 },
          easeMs: 900,
          comicLines: "tension_vertical",
        },
        {
          speaker: "corvus",
          expression: "menacing",
          text: "Shall we have a party tonight as well, my birdies?",
          camera: { focusX: 0.38, focusY: 0.26, zoom: 1.66, tiltDeg: -1.5, driftX: 0.008, driftZoom: 0.014 },
          easeMs: 740,
          shake: 4,
          comicLines: "tension_vertical",
          halftoneTint: "#ff5c7c",
        },
        {
          speaker: "narrator",
          text: "Four brass-winged crows peel off the gargoyle ledge and dive straight across the moonlit sky toward the Sunseed!",
          camera: { focusX: 0.68, focusY: 0.48, zoom: 1.18, tiltDeg: 0.8, driftX: 0.006, driftY: 0.01 },
          easeMs: 560,
          comicLines: "flight_blur",
          sfxStamp: {
            text: "SWOOP!!",
            x: 0.78,
            y: 0.24,
            color: "#ff6b8b",
            strokeColor: "#14070c",
            rotateDeg: 8,
            scale: 0.96,
          },
        },
      ],
    },

    // SHOT 5: Crow Underlings Ruckus & Failed Solo Grabs (Zero Coordination!)
    {
      id: "scene-heist-chaos",
      imageUrl: IMG_HEIST_CHAOS,
      caption: "CLOCKWORK SQUARE · TOTAL RUCKUS!",
      fxOverlay: "sparks_feathers",
      turns: [
        {
          speaker: "jiji",
          expression: "shocked",
          text: "Gasp—clockwork crows! They're smashing the lanterns and grabbing the Sunseed Relic! Somebody stop them!",
          camera: { focusX: 0.76, focusY: 0.56, zoom: 1.46, tiltDeg: 1.2, driftX: -0.006 },
          easeMs: 420,
          shake: 10,
          flash: 0.68,
          comicLines: "radial_burst",
          sfxStamp: {
            text: "CRASH!!",
            x: 0.26,
            y: 0.22,
            color: "#ffd452",
            strokeColor: "#1a080c",
            rotateDeg: -8,
            scale: 1.05,
          },
        },
        {
          speaker: "foxy",
          expression: "determined",
          text: "Back off, short-stack—I'll hook the bird myself! Watch how a real rogue works!",
          camera: { focusX: 0.32, focusY: 0.56, zoom: 1.46, tiltDeg: -1.4, driftX: 0.01 },
          easeMs: 420,
          comicLines: "radial_burst",
          halftoneTint: "#3cc7b2",
          sfxStamp: {
            text: "WHIP!",
            x: 0.44,
            y: 0.3,
            color: "#7ee7d8",
            strokeColor: "#0c1b1d",
            rotateDeg: -12,
            scale: 0.88,
          },
        },
        {
          speaker: "hamsy",
          expression: "shocked",
          text: "HEY! Your anchor-rope just clipped my jetpack—you're tangling both of us! I had a clear wrench shot!",
          camera: { focusX: 0.54, focusY: 0.58, zoom: 1.5, tiltDeg: 1.5, driftX: -0.008 },
          easeMs: 420,
          shake: 7,
          comicLines: "radial_burst",
          halftoneTint: "#ffd452",
          sfxStamp: {
            text: "TANGLE!",
            x: 0.72,
            y: 0.26,
            color: "#ffd452",
            strokeColor: "#1a1006",
            rotateDeg: 9,
            scale: 0.9,
          },
        },
      ],
    },

    // SHOT 6: Baron Corvus Cool Backward-Flight Escape — 3-FLAP ONE-SHOT WINGBEAT + CONTINUOUS BLUR/LINES!
    {
      id: "scene-baron-flee",
      imageUrl: IMG_BARON_FLEE_DOWN,
      oneShotFrames: {
        imageUrls: [
          IMG_BARON_FLEE_UP,
          IMG_BARON_FLEE_DOWN,
          IMG_BARON_FLEE_UP,
          IMG_BARON_FLEE_DOWN,
          IMG_BARON_FLEE_UP,
          IMG_BARON_FLEE_DOWN,
        ],
        frameMs: 210,
      },
      caption: "THE ESCAPE · THREE MIGHTY WINGBEATS",
      fxOverlay: "sparks_feathers",
      turns: [
        {
          speaker: "corvus",
          expression: "menacing",
          text: "CAW-HA-HA! A proud fox and a stubborn hamster tripping over each other? How delightfully pathetic!",
          camera: { focusX: 0.5, focusY: 0.48, zoom: 1.06, tiltDeg: -1.8, driftX: 0.008, driftY: -0.006, driftZoom: 0.014 },
          easeMs: 380,
          shake: 10,
          flash: 0.45,
          comicLines: "flight_blur",
          oneShotWingFlap: true,
          sfxStamp: {
            text: "FWOOOM!!",
            x: 0.76,
            y: 0.22,
            color: "#ff5c7c",
            strokeColor: "#14050a",
            rotateDeg: 10,
            scale: 1.06,
          },
        },
        {
          speaker: "corvus",
          expression: "menacing",
          text: "The Sunseed is mine! Chase me to my Clocktower Belfry—if you don't throttle each other first!",
          camera: { focusX: 0.5, focusY: 0.44, zoom: 1.24, tiltDeg: -1.2, driftX: 0.008, driftY: -0.008 },
          easeMs: 520,
          comicLines: "flight_blur",
        },
      ],
    },

    // SHOT 7: Crow-Toss Crash-Landing Onto Foxy -> Reluctant Truce & Cooperation Reason!
    {
      id: "scene-crash-truce",
      imageUrl: IMG_TRUCE_BONK,
      caption: "COURTYARD PARAPET · AN UNLIKELY TRUCE",
      fxOverlay: "moon_mist",
      turns: [
        {
          speaker: "hamsy",
          expression: "shocked",
          text: "WHOA—OOF!! Those tin crows chucked me straight out of the sky—uh, sorry for crash-landing on your snout, Foxy!",
          camera: { focusX: 0.36, focusY: 0.42, zoom: 1.48, tiltDeg: 2.0, driftX: -0.005 },
          easeMs: 340,
          shake: 14,
          flash: 0.52,
          comicLines: "bonk_stars",
          sfxStamp: {
            text: "BONK!!",
            x: 0.32,
            y: 0.22,
            color: "#ffd452",
            strokeColor: "#1b0d06",
            rotateDeg: -12,
            scale: 1.12,
          },
        },
        {
          speaker: "foxy",
          expression: "annoyed",
          text: "Get your acorn pack off my face... Ugh. Look at Corvus's fortress ahead: wide roof chasms, sealed brass gates, and tiny hamster-sized vents.",
          camera: { focusX: 0.72, focusY: 0.42, zoom: 1.46, tiltDeg: -0.8, driftX: -0.006, driftZoom: 0.01 },
          easeMs: 640,
        },
        {
          speaker: "hamsy",
          expression: "determined",
          text: "Without my wrench and roll-vents, you're locked out—and without your rope and Fox Toss, I can't clear a single chasm. Neither of us can save the town alone!",
          camera: { focusX: 0.38, focusY: 0.52, zoom: 1.32, tiltDeg: 0.8, driftX: -0.004 },
          easeMs: 560,
          halftoneTint: "#ffd452",
        },
        {
          speaker: "foxy",
          expression: "smirk",
          text: "Tch. Fine—temporary truce, fuzzball. Your gears, my heights. Let's go crash the Baron's party and get that Sunseed back!",
          camera: { focusX: 0.5, focusY: 0.54, zoom: 1.0, driftX: 0.006, driftZoom: 0.01 },
          easeMs: 820,
          comicLines: "radial_burst",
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
          text: "Not bad for a teakettle—we actually made it past his first gates without tripping over each other!",
          camera: { focusX: 0.72, focusY: 0.42, zoom: 1.52, driftX: -0.006, driftZoom: 0.01 },
          easeMs: 600,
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
          expression: "determined",
          text: "Don't celebrate yet—that final brass gate is bolted tight! Toss me up to the high vent [E] and I'll crack it wide open!",
          camera: { focusX: 0.52, focusY: 0.64, zoom: 1.58, driftX: -0.005 },
          easeMs: 540,
          halftoneTint: "#ffd452",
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
      imageUrl: IMG_ACT1_BOSS_INTRO,
      caption: "THE BELFRY SUMMIT · SHOWDOWN",
      fxOverlay: "sparks_feathers",
      turns: [
        {
          speaker: "corvus",
          expression: "menacing",
          text: "CAW-AAWK! The fox and hamster actually learned to cooperate?! No matter—witness the Sunseed-powered glory of my Belfry!",
          camera: { focusX: 0.63, focusY: 0.3, zoom: 1.48, tiltDeg: -1.2, driftZoom: 0.014 },
          easeMs: 420,
          shake: 10,
          flash: 0.55,
          comicLines: "flight_blur",
          oneShotWingFlap: true,
          sfxStamp: {
            text: "CAW-AAWK!!",
            x: 0.24,
            y: 0.22,
            color: "#ff5c7c",
            strokeColor: "#12060a",
            rotateDeg: -7,
            scale: 0.98,
          },
        },
        {
          speaker: "foxy",
          expression: "determined",
          text: "Wait a second... hear that metallic clicking? That's not flesh and feathers—he's clockwork!",
          camera: { focusX: 0.33, focusY: 0.62, zoom: 1.5, driftX: 0.006 },
          easeMs: 520,
          halftoneTint: "#3cc7b2",
        },
        {
          speaker: "hamsy",
          expression: "determined",
          text: "Then he's got rivets I can rattle! Bait him with your Decoy [F] and I'll jam his Strike Valves!",
          camera: { focusX: 0.5, focusY: 0.68, zoom: 1.56, driftX: -0.005 },
          easeMs: 500,
          comicLines: "radial_burst",
          halftoneTint: "#ffd452",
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
      imageUrl: IMG_ACT1_BOSS_DEFEAT,
      caption: "THE BELFRY FLOOR · A HOLLOW DECOY",
      fxOverlay: "lantern_motes",
      turns: [
        {
          speaker: "hamsy",
          expression: "shocked",
          text: "Whoa—the whole bird was a wind-up gramophone decoy! The real Baron already hauled Mayor Jiji's Sunseed underground!",
          camera: { focusX: 0.36, focusY: 0.56, zoom: 1.52, driftX: -0.004 },
          easeMs: 600,
          shake: 5,
        },
        {
          speaker: "foxy",
          expression: "smirk",
          text: "A brass trapdoor beneath the belfry... straight into his Grand Gearworks. Guess our truce isn't over yet, partner.",
          camera: { focusX: 0.72, focusY: 0.5, zoom: 1.42, driftX: 0.006, driftZoom: 0.01 },
          easeMs: 740,
          comicLines: "radial_burst",
        },
      ],
    },
  ],
};

/** Boss intro in-game cutscene triggered upon entering Stage 2-7. */
export const ACT2_BOSS_INTRO_CUTSCENE: CutsceneDef = {
  id: "act2-7-boss-intro",
  shortTabLabel: "2-7 Boss Intro",
  title: "ACT 2 FINALE · THE FOUNDRY COLOSSUS",
  scenes: [
    {
      id: "scene-foundry-confront",
      imageUrl: IMG_ACT2_BOSS_INTRO,
      caption: "THE FOUNDRY ARENA · COLOSSUS ONLINE",
      fxOverlay: "sparks_feathers",
      turns: [
        {
          speaker: "corvus",
          expression: "menacing",
          text: "KRA-KAW! BEHOLD THE FOUNDRY COLOSSUS—a treaded brass dreadnought built to crush foxes, hamsters, and hopes alike! Let the embers sing!",
          camera: { focusX: 0.62, focusY: 0.36, zoom: 1.46, tiltDeg: 1.4, driftZoom: 0.014 },
          easeMs: 420,
          shake: 10,
          flash: 0.58,
          comicLines: "radial_burst",
          sfxStamp: {
            text: "BWAAAM!!",
            x: 0.27,
            y: 0.19,
            color: "#ff8b6a",
            strokeColor: "#140806",
            rotateDeg: -6,
            scale: 1.0,
          },
        },
        {
          speaker: "foxy",
          expression: "determined",
          text: "A rolling brass dreadnought with crane pincers?! Of course the Baron bolted a loudspeaker to a walking furnace!",
          camera: { focusX: 0.28, focusY: 0.52, zoom: 1.48, driftX: 0.006 },
          easeMs: 520,
          halftoneTint: "#3cc7b2",
        },
        {
          speaker: "hamsy",
          expression: "determined",
          text: "Look at those treads and furnace grates! Bait it with your Decoy [F] onto an anvil pad and I'll crack its steam valves!",
          camera: { focusX: 0.48, focusY: 0.62, zoom: 1.5, driftX: -0.005 },
          easeMs: 500,
          comicLines: "radial_burst",
          halftoneTint: "#ffd452",
        },
      ],
    },
  ],
};

/** Boss defeat in-game cutscene triggered right when the Foundry Colossus falls. */
export const ACT2_BOSS_OUTRO_CUTSCENE: CutsceneDef = {
  id: "act2-7-boss-outro",
  shortTabLabel: "2-7 Clear",
  title: "ACT 2 CLEAR · INTO THE SUNKEN CONSERVATORY",
  scenes: [
    {
      id: "scene-foundry-collapse",
      imageUrl: IMG_ACT2_BOSS_DEFEAT,
      caption: "THE FOUNDRY BULKHEAD · A HIDDEN WORLD BEYOND",
      fxOverlay: "lantern_motes",
      turns: [
        {
          speaker: "hamsy",
          expression: "excited",
          text: "Hooray!! The Foundry Colossus is down and its steam's hissing out! We actually cracked the whole Foundry wide open!",
          camera: { focusX: 0.5, focusY: 0.54, zoom: 1.36, driftX: -0.004 },
          easeMs: 600,
          shake: 6,
          sfxStamp: {
            text: "HOO-RAY!!",
            x: 0.27,
            y: 0.2,
            color: "#ffd452",
            strokeColor: "#140c06",
            rotateDeg: -7,
            scale: 0.96,
          },
        },
        {
          speaker: "foxy",
          expression: "smirk",
          text: "A sunlit emerald glasshouse... waterfalls, hanging gardens! That's the Sunken Botanical Conservatory—the Baron's got a whole hidden world past that bulkhead!",
          camera: { focusX: 0.67, focusY: 0.52, zoom: 1.34, driftX: 0.006, driftZoom: 0.01 },
          easeMs: 740,
          comicLines: "radial_burst",
          halftoneTint: "#7ee7d8",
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
  ACT2_BOSS_INTRO_CUTSCENE,
  ACT2_BOSS_OUTRO_CUTSCENE,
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
  {
    id: "trig-act2-7-boss-intro",
    stageId: "act2-7",
    cutsceneId: ACT2_BOSS_INTRO_CUTSCENE.id,
    kind: "stage_start",
  },
  {
    id: "trig-act2-7-boss-outro",
    stageId: "act2-7",
    cutsceneId: ACT2_BOSS_OUTRO_CUTSCENE.id,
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

// ---------------- On-Model Hi-Bit Expression Portrait Crops ----------------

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
      imageUrl: IMG_FOXY_CUTIN,
      x: 0.39,
      y: 0.08,
      w: 0.34,
      h: 0.56,
      badgeIcon: "✦",
      moodLabel: "SMIRK",
    },
    smirk: {
      imageUrl: IMG_FOXY_CUTIN,
      x: 0.39,
      y: 0.08,
      w: 0.34,
      h: 0.56,
      badgeIcon: "✦",
      moodLabel: "SMIRK",
    },
    annoyed: {
      imageUrl: IMG_FESTIVAL,
      x: 0.255,
      y: 0.355,
      w: 0.13,
      h: 0.22,
      badgeIcon: "💢",
      moodLabel: "ANNOYED",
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
      imageUrl: IMG_HAMSY_CUTIN,
      x: 0.31,
      y: 0.14,
      w: 0.32,
      h: 0.54,
      badgeIcon: "💢",
      moodLabel: "FIRED UP",
    },
    indignant: {
      imageUrl: IMG_HAMSY_CUTIN,
      x: 0.31,
      y: 0.14,
      w: 0.32,
      h: 0.54,
      badgeIcon: "💢",
      moodLabel: "INDIGNANT",
    },
    excited: {
      imageUrl: IMG_FESTIVAL,
      x: 0.385,
      y: 0.71,
      w: 0.105,
      h: 0.18,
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
      x: 0.585,
      y: 0.37,
      w: 0.145,
      h: 0.24,
      badgeIcon: "♪",
      moodLabel: "PROUD",
    },
    proud: {
      imageUrl: IMG_FESTIVAL,
      x: 0.585,
      y: 0.37,
      w: 0.145,
      h: 0.24,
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
      imageUrl: IMG_BARON_OMEN,
      x: 0.37,
      y: 0.12,
      w: 0.18,
      h: 0.3,
      badgeIcon: "☠",
      moodLabel: "MENACING",
    },
    menacing: {
      imageUrl: IMG_BARON_OMEN,
      x: 0.37,
      y: 0.12,
      w: 0.18,
      h: 0.3,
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
  loadKeyframeImage(IMG_FOXY_CUTIN);
  loadKeyframeImage(IMG_HAMSY_CUTIN);
  loadKeyframeImage(IMG_BARON_OMEN);
  loadKeyframeImage(IMG_HEIST_CHAOS);
  loadKeyframeImage(IMG_BARON_FLEE_UP);
  loadKeyframeImage(IMG_BARON_FLEE_DOWN);
  loadKeyframeImage(IMG_TRUCE_BONK);
  loadKeyframeImage(IMG_AMBUSH);
  loadKeyframeImage(IMG_PURSUIT);
  loadKeyframeImage(IMG_ACT1_BOSS_INTRO);
  loadKeyframeImage(IMG_ACT1_BOSS_DEFEAT);
  loadKeyframeImage(IMG_ACT2_BOSS_INTRO);
  loadKeyframeImage(IMG_ACT2_BOSS_DEFEAT);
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
  private onlineSync: CutsceneOnlineSync | null = null;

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

  private readonly motes = createAmbientMotes(30);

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

  getProgress(): CutsceneProgressSnapshot | null {
    if (!this.running || !this.def) return null;
    return {
      cutsceneId: this.def.id,
      sceneIndex: this.sceneIndex,
      turnIndex: this.turnIndex,
      totalTurnsByScene: this.def.scenes.map((s) => s.turns.length),
      preview: this.preview,
    };
  }

  clearOnlineSync(): void {
    this.onlineSync = null;
  }

  applyOnlineSync(
    localRole: CharacterId,
    syncState: CutsceneSyncState,
    onVote: (
      action: CutsceneVoteAction,
      sceneIndex: number,
      turnIndex: number,
    ) => void,
  ): void {
    if (!syncState.active || !syncState.cutsceneId) {
      this.onlineSync = null;
      if (this.running && !this.preview) {
        this.close(true);
      }
      return;
    }

    const def = getCutscene(syncState.cutsceneId);
    if (!def || def.scenes.length === 0) return;

    const targetScene = Math.max(
      0,
      Math.min(def.scenes.length - 1, syncState.sceneIndex),
    );
    const maxTurn = Math.max(0, (def.scenes[targetScene]?.turns.length ?? 1) - 1);
    const targetTurn = Math.max(0, Math.min(maxTurn, syncState.turnIndex));

    if (!this.running || this.preview || this.def?.id !== def.id) {
      this.ensureDom();
      if (this.running) this.close(false);
      this.preview = false;
      this.onComplete = null;
      this.onlineSync = { localRole, state: syncState, onVote };
      this.startDef(def);
      if (targetScene !== 0 || targetTurn !== 0) {
        const now = performance.now();
        this.sceneIndex = targetScene;
        this.turnIndex = targetTurn;
        this.sceneEnteredAt = now;
        this.applyCurrentTurn(now, false);
      }
      return;
    }

    this.onlineSync = { localRole, state: syncState, onVote };

    if (this.sceneIndex !== targetScene || this.turnIndex !== targetTurn) {
      const now = performance.now();
      const prevScene = this.def.scenes[this.sceneIndex];
      const movedScene = this.sceneIndex !== targetScene;
      if (movedScene && prevScene) {
        this.prevSceneImageUrl = this.resolveSceneImageUrl(prevScene, now);
        this.prevSceneCam = { ...this.curCam };
        this.sceneEnteredAt = now;
      }
      this.sceneIndex = targetScene;
      this.turnIndex = targetTurn;
      this.applyCurrentTurn(now, !movedScene);
    }
  }

  play(cutsceneId: string, opts?: CutscenePlayOptions): boolean {
    const def = getCutscene(cutsceneId);
    if (!def || def.scenes.length === 0) return false;
    this.ensureDom();
    if (this.running) this.close(false);
    this.preview = Boolean(opts?.preview);
    this.onComplete = opts?.onComplete ?? null;
    if (this.preview) this.onlineSync = null;
    this.startDef(def);
    return true;
  }

  skip(): void {
    if (!this.running) return;
    if (this.onlineSync && !this.preview) {
      this.onlineSync.onVote("skip", this.sceneIndex, this.turnIndex);
      return;
    }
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
    for (const s of def.scenes) {
      loadKeyframeImage(s.imageUrl);
      for (const u of s.oneShotFrames?.imageUrls ?? []) {
        loadKeyframeImage(u);
      }
    }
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

  private resolveSceneImageUrl(scene: CutsceneScene, now: number): string {
    const seq = scene.oneShotFrames;
    if (!seq || seq.imageUrls.length === 0) return scene.imageUrl;
    const elapsed = Math.max(0, now - this.sceneEnteredAt);
    // Non-repeating: advances 0 -> 1 -> ... -> last, then stays on last frame permanently.
    const idx = Math.min(
      seq.imageUrls.length - 1,
      Math.floor(elapsed / Math.max(40, seq.frameMs)),
    );
    return seq.imageUrls[idx] ?? scene.imageUrl;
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
      this.fromCam = {
        focusX: clamp(turn.camera.focusX * 0.65 + 0.175, 0.1, 0.9),
        focusY: clamp(turn.camera.focusY * 0.65 + 0.175, 0.1, 0.9),
        zoom: Math.max(1.0, turn.camera.zoom - 0.12),
        tiltDeg: 0,
      };
      this.curCam = { ...this.fromCam };
    }
    this.toCam = { ...turn.camera };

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
    this.onlineSync = null;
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
    if (this.onlineSync && !this.preview) {
      this.onlineSync.onVote("next", this.sceneIndex, this.turnIndex);
      return;
    }
    const scene = def.scenes[this.sceneIndex];
    if (!scene) return;
    const now = performance.now();
    if (this.turnIndex + 1 < scene.turns.length) {
      this.turnIndex += 1;
      this.applyCurrentTurn(now, true);
    } else if (this.sceneIndex + 1 < def.scenes.length) {
      this.prevSceneImageUrl = this.resolveSceneImageUrl(scene, now);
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
      width: "min(96vw, 1344px)",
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

  private syncBackingStore(): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.min(W * 2, Math.max(W, Math.round(rect.width * dpr)));
    const targetH = Math.round((targetW * H) / W);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
  }

  private render(now: number): void {
    const ctx = this.ctx;
    const canvas = this.canvas;
    const def = this.def;
    if (!ctx || !canvas || !def) return;
    const scene = def.scenes[this.sceneIndex];
    const turn = scene?.turns[this.turnIndex];
    if (!scene || !turn) return;

    this.syncBackingStore();
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);

    // 1. Dark comic-page matte backdrop
    ctx.fillStyle = "#080e14";
    ctx.fillRect(0, 0, W, H);

    // 2. Top Header Bar
    this.drawHeader(ctx, def);

    // 3. Full-bleed Motion-Comic Frame
    const turnAgeMs = Math.max(0, now - this.turnEnteredAt);
    const shakeDecay = turn.shake
      ? Math.max(0, 1 - turnAgeMs / 440) * turn.shake
      : 0;
    const shakeX = shakeDecay > 0.1 ? Math.sin(now * 0.088) * shakeDecay : 0;
    const shakeY = shakeDecay > 0.1 ? Math.cos(now * 0.115) * shakeDecay * 0.72 : 0;

    // One-shot wing-flap pulses:
    // - Multi-frame flap sequences fire a gust + recoil pulse on EVERY downstroke
    //   (each entry into a DOWN frame), independent of which turn is showing.
    // - Plain turns with oneShotWingFlap fire a single pulse at turn start.
    const FLAP_PULSE_MS = 560;
    let flapT: number | null = null;
    const flapSeq = scene.oneShotFrames;
    if (flapSeq && scene.turns.some((t) => t.oneShotWingFlap)) {
      const elapsed = Math.max(0, now - this.sceneEnteredAt);
      const frameMs = Math.max(40, flapSeq.frameMs);
      for (let i = 0; i < flapSeq.imageUrls.length; i += 1) {
        if (flapSeq.imageUrls[i] !== IMG_BARON_FLEE_DOWN) continue;
        if (i > 0 && flapSeq.imageUrls[i - 1] === IMG_BARON_FLEE_DOWN) continue;
        const startMs = i * frameMs;
        if (elapsed >= startMs && elapsed < startMs + FLAP_PULSE_MS) {
          flapT = (elapsed - startMs) / FLAP_PULSE_MS;
          break;
        }
      }
    } else if (turn.oneShotWingFlap && turnAgeMs < FLAP_PULSE_MS) {
      flapT = turnAgeMs / FLAP_PULSE_MS;
    }
    let flapOffsetY = 0;
    let flapZoomBoost = 0;
    if (flapT !== null) {
      // Sharp downstroke dip followed by upward backward-flight surge, settling to 0
      const pulse = Math.sin(flapT * Math.PI);
      flapOffsetY = flapT < 0.32 ? pulse * 12 : -pulse * 16;
      flapZoomBoost = pulse * 0.08;
    }

    // Parchment/brass comic frame mat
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

    const activeImageUrl = this.resolveSceneImageUrl(scene, now);
    const effectiveCam: CameraKeyframe = {
      ...this.curCam,
      zoom: this.curCam.zoom + flapZoomBoost,
    };

    const sceneAgeMs = Math.max(0, now - this.sceneEnteredAt);
    const fadeT = clamp01(sceneAgeMs / 260);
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
        activeImageUrl,
        effectiveCam,
        shakeX,
        shakeY + flapOffsetY,
        fadeT,
      );
    } else {
      this.drawKeyframeWithCamera(
        ctx,
        activeImageUrl,
        effectiveCam,
        shakeX,
        shakeY + flapOffsetY,
        1,
      );
    }

    // One-shot wing-downstroke wind-arc gust (fires on every downstroke, never loops)
    if (flapT !== null) {
      this.drawOneShotWingBeatArc(ctx, flapT);
    }

    // Ambient live particles over artwork
    if (scene.fxOverlay) {
      this.drawAmbientOverlay(ctx, scene.fxOverlay);
    }

    // Comic Ben-Day halftone vignette tint on dramatic character zoom-ins
    if (turn.halftoneTint) {
      this.drawHalftoneEdgeFraming(ctx, turn.halftoneTint);
    }

    // Continuous multi-line comic-book action FX (keeps repeating smoothly!)
    if (turn.comicLines) {
      this.drawComicActionLines(ctx, turn.comicLines, now);
    }

    // Subtle bottom readability gradient
    const vig = ctx.createLinearGradient(
      0,
      FRAME_RECT.y + FRAME_RECT.h * 0.48,
      0,
      FRAME_RECT.y + FRAME_RECT.h,
    );
    vig.addColorStop(0, "rgba(7, 11, 16, 0)");
    vig.addColorStop(0.62, "rgba(7, 11, 16, 0.34)");
    vig.addColorStop(1, "rgba(7, 11, 16, 0.86)");
    ctx.fillStyle = vig;
    ctx.fillRect(FRAME_RECT.x, FRAME_RECT.y, FRAME_RECT.w, FRAME_RECT.h);

    // Impact flash
    if (turn.flash && turnAgeMs < 280) {
      const a = turn.flash * (1 - turnAgeMs / 280);
      ctx.fillStyle = `rgba(255, 245, 214, ${a.toFixed(3)})`;
      ctx.fillRect(FRAME_RECT.x, FRAME_RECT.y, FRAME_RECT.w, FRAME_RECT.h);
    }

    // Scene location caption
    if (scene.caption) {
      this.drawCaption(ctx, scene.caption);
    }

    // Scene progress badge
    this.drawSceneBadge(ctx, def);

    // Pop-in Comic SFX Stamp
    if (turn.sfxStamp) {
      this.drawSfxStamp(ctx, turn.sfxStamp, turnAgeMs);
    }

    // Dialogue strip + on-model expression portrait
    this.drawDialogueStrip(ctx, turn, now);

    ctx.restore();

    // Crisp outer ink outline
    ctx.strokeStyle = "#090c10";
    ctx.lineWidth = 3;
    ctx.strokeRect(FRAME_RECT.x, FRAME_RECT.y, FRAME_RECT.w, FRAME_RECT.h);

    this.drawFooter(ctx, scene);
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

    const baseScale = Math.max(FRAME_RECT.w / iw, FRAME_RECT.h / ih);
    const drawW = iw * baseScale * zoom;
    const drawH = ih * baseScale * zoom;

    // Reserve bottom ~94px for the dialogue strip so lower-frame characters (like knee-high Hamsy)
    // can be framed cleanly above the dialogue box without any letterboxing.
    const DIALOGUE_SAFE_LIFT = 94;
    const visibleH = FRAME_RECT.h - DIALOGUE_SAFE_LIFT;
    const targetOffsetX = FRAME_RECT.w * 0.5 - cam.focusX * drawW;
    const targetOffsetY = visibleH * 0.5 - cam.focusY * drawH;

    const clampedX = clamp(targetOffsetX, FRAME_RECT.w - drawW, 0);
    const minOffsetY = Math.min(0, visibleH - drawH);
    const clampedY = clamp(targetOffsetY, minOffsetY, 0);

    const cx = FRAME_RECT.x + FRAME_RECT.w * 0.5;
    const cy = FRAME_RECT.y + FRAME_RECT.h * 0.5;
    if (cam.tiltDeg && Math.abs(cam.tiltDeg) > 0.05) {
      ctx.translate(cx, cy);
      ctx.rotate((cam.tiltDeg * Math.PI) / 180);
      ctx.scale(1.04, 1.04);
      ctx.translate(-cx, -cy);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      entry.img,
      FRAME_RECT.x + clampedX + shakeX,
      FRAME_RECT.y + clampedY + shakeY,
      drawW,
      drawH,
    );
    ctx.restore();
  }

  /**
   * Renders a single non-repeating comic wing-downstroke sweep & gust arcs
   * (`progress` goes 0 -> 1 once on turn start, then never repeats).
   */
  private drawOneShotWingBeatArc(
    ctx: CanvasRenderingContext2D,
    progress: number,
  ): void {
    const t = clamp01(progress);
    const cx = FRAME_RECT.x + FRAME_RECT.w * 0.5;
    const cy = FRAME_RECT.y + FRAME_RECT.h * 0.34;
    const alpha = Math.sin(t * Math.PI) * 0.82;
    const sweepY = -70 + easeOutCubic(t) * 165;

    ctx.save();
    ctx.strokeStyle = `rgba(255, 224, 150, ${alpha.toFixed(3)})`;
    ctx.lineCap = "round";

    // Left & right twin brass-wing wind-sweep arcs moving downward ONCE
    for (const side of [-1, 1] as const) {
      for (let band = 0; band < 3; band += 1) {
        const radiusX = 155 + band * 48 + t * 55;
        const radiusY = 58 + band * 24;
        ctx.lineWidth = 6 - band * 1.6;
        ctx.beginPath();
        ctx.moveTo(cx + side * 42, cy + sweepY - 30 - band * 10);
        ctx.quadraticCurveTo(
          cx + side * (radiusX * 0.65),
          cy + sweepY - radiusY * 0.45,
          cx + side * radiusX,
          cy + sweepY + 34 + band * 12,
        );
        ctx.stroke();
      }
    }

    // Downward wind shockwave ring expanding once beneath wings
    ctx.strokeStyle = `rgba(255, 122, 150, ${(alpha * 0.55).toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy + 75 + t * 48,
      90 + t * 210,
      16 + t * 28,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    ctx.restore();
  }

  private drawHalftoneEdgeFraming(
    ctx: CanvasRenderingContext2D,
    tint: string,
  ): void {
    ctx.save();
    // Subtle corner comic halftone dot clusters framing the dramatic zoom-in
    ctx.fillStyle = tint;
    const step = 12;
    for (let y = FRAME_RECT.y + 8; y < FRAME_RECT.y + FRAME_RECT.h - 110; y += step) {
      for (const side of [0, 1] as const) {
        for (let col = 0; col < 5; col += 1) {
          const x =
            side === 0
              ? FRAME_RECT.x + 8 + col * step
              : FRAME_RECT.x + FRAME_RECT.w - 8 - col * step;
          const r = Math.max(0.7, 3.1 - col * 0.58);
          ctx.globalAlpha = Math.max(0.04, 0.24 - col * 0.045);
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  /**
   * Continuous multi-line comic book action FX (radial speed bursts, diagonal
   * flight motion-blur streaks, dramatic tension lines, or crash-landing stars).
   */
  private drawComicActionLines(
    ctx: CanvasRenderingContext2D,
    kind: ComicActionLinesKind,
    now: number,
  ): void {
    ctx.save();
    const t = now * 0.001;

    if (kind === "radial_burst") {
      const cx = FRAME_RECT.x + FRAME_RECT.w * 0.5;
      const cy = FRAME_RECT.y + FRAME_RECT.h * 0.43;
      const outerR = Math.hypot(FRAME_RECT.w, FRAME_RECT.h) * 0.65;
      const rays = 48;
      for (let i = 0; i < rays; i += 1) {
        const jitter = Math.sin(t * 14 + i * 7.3) * 0.012;
        const a = (i / rays) * Math.PI * 2 + jitter;
        const pulse = 0.5 + 0.5 * Math.sin(t * 10 + i * 2.1);
        const innerR = outerR * (0.52 + ((i * 29) % 10) * 0.024 - pulse * 0.04);
        ctx.strokeStyle =
          i % 4 === 0
            ? `rgba(12, 16, 22, ${(0.42 + pulse * 0.18).toFixed(3)})`
            : `rgba(255, 244, 214, ${(0.22 + pulse * 0.22).toFixed(3)})`;
        ctx.lineWidth = i % 3 === 0 ? 3.2 : 1.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
        ctx.lineTo(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
        ctx.stroke();
      }
    } else if (kind === "flight_blur") {
      // Continuously streaming diagonal motion-blur & wind-speed lines (Baron flying backward!)
      const angle = -0.34; // streaking upward-right -> downward-left
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const streakCount = 42;
      for (let i = 0; i < streakCount; i += 1) {
        const seed = (i * 197 + 41) % 100;
        const speed = 1.6 + (seed % 5) * 0.45;
        const travel = (((t * speed + seed * 0.037) % 1) + 1) % 1;
        const startX =
          FRAME_RECT.x + FRAME_RECT.w * (1.15 - travel * 1.35);
        const startY =
          FRAME_RECT.y + ((i * 29.7) % (FRAME_RECT.h - 40)) + 10;
        const len = 85 + (seed % 4) * 58;
        const isCrimson = i % 7 === 0;
        const isDark = i % 5 === 0;
        ctx.strokeStyle = isCrimson
          ? "rgba(255, 92, 124, 0.45)"
          : isDark
            ? "rgba(8, 12, 18, 0.42)"
            : "rgba(255, 242, 205, 0.34)";
        ctx.lineWidth = isDark ? 3.2 : 1.8 + (seed % 3) * 0.7;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(startX - cos * len, startY - sin * len);
        ctx.stroke();
      }
    } else if (kind === "tension_vertical") {
      // Dramatic vertical manga dread lines descending from the top edge
      const cols = 38;
      for (let i = 0; i < cols; i += 1) {
        const x = FRAME_RECT.x + (i / (cols - 1)) * FRAME_RECT.w;
        const sway = Math.sin(t * 3.5 + i * 1.9) * 14;
        const h = 72 + ((i * 53) % 85) + sway;
        ctx.strokeStyle =
          i % 3 === 0 ? "rgba(255, 92, 124, 0.24)" : "rgba(6, 10, 15, 0.56)";
        ctx.lineWidth = i % 4 === 0 ? 3 : 1.5;
        ctx.beginPath();
        ctx.moveTo(x, FRAME_RECT.y);
        ctx.lineTo(x, FRAME_RECT.y + h);
        ctx.stroke();
      }
    } else if (kind === "bonk_stars") {
      // Impact radial burst + continuously orbiting cartoon dizzy stars!
      const cx = FRAME_RECT.x + FRAME_RECT.w * 0.46;
      const cy = FRAME_RECT.y + FRAME_RECT.h * 0.36;
      const outerR = Math.hypot(FRAME_RECT.w, FRAME_RECT.h) * 0.6;
      for (let i = 0; i < 32; i += 1) {
        const a = (i / 32) * Math.PI * 2;
        const innerR = outerR * (0.48 + (i % 3) * 0.06);
        ctx.strokeStyle = "rgba(255, 224, 120, 0.36)";
        ctx.lineWidth = i % 2 === 0 ? 3 : 1.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
        ctx.lineTo(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
        ctx.stroke();
      }
      for (let s = 0; s < 5; s += 1) {
        const a = t * 2.8 + (s / 5) * Math.PI * 2;
        const sx = cx + Math.cos(a) * 115;
        const sy = cy - 28 + Math.sin(a) * 32;
        drawComicStar(ctx, sx, sy, 11, s % 2 === 0 ? "#ffd452" : "#ff8b6a");
      }
    }

    ctx.restore();
  }

  private drawAmbientOverlay(
    ctx: CanvasRenderingContext2D,
    kind: CutsceneFxOverlay,
  ): void {
    ctx.save();
    for (const m of this.motes) {
      const t = this.animTime;
      const speedMult =
        kind === "sparks_feathers" ? 2.4 : kind === "moon_mist" ? 0.65 : 1.0;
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
    const text = `SHOT ${this.sceneIndex + 1}/${def.scenes.length}`;
    ctx.save();
    ctx.font = font(800, 10);
    const w = ctx.measureText(text).width + 18;
    const h = 22;
    const x = FRAME_RECT.x + FRAME_RECT.w - w - 12;
    const y = FRAME_RECT.y + 12;
    ctx.fillStyle = "rgba(10, 16, 22, 0.84)";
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

    let bubbleX = bx;
    let bubbleW = boxW;
    if (portrait) {
      const pSize = 96;
      const px = bx;
      const py = by + boxH - pSize;
      const talkingBob =
        this.revealChars < this.totalChars ? Math.sin(now * 0.032) * 2.2 : 0;

      ctx.fillStyle = "rgba(5, 8, 12, 0.55)";
      pathRoundRect(ctx, px + 3, py + 3 + talkingBob, pSize, pSize, 10);
      ctx.fill();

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

      ctx.strokeStyle = style.accent;
      ctx.lineWidth = 3;
      pathRoundRect(ctx, px, py + talkingBob, pSize, pSize, 10);
      ctx.stroke();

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

    if (this.revealChars >= this.totalChars) {
      const bob = Math.sin(now / 150) * 1.8;
      const baseLabel = this.isLastTurn() ? "PLAY ▶" : "NEXT ▼";
      let label = baseLabel;
      let labelColor = turn.speaker === "narrator" ? "#7a4e16" : "#241910";
      const sync = this.onlineSync && !this.preview ? this.onlineSync : null;
      if (sync && sync.state.requiredVotes > 1) {
        const count = sync.state.nextVotes.length;
        const req = sync.state.requiredVotes;
        const selfVoted = sync.state.nextVotes.includes(sync.localRole);
        if (selfVoted) {
          label = `READY (${count}/${req}) · WAITING...`;
          labelColor = "#1f6f5b";
        } else if (count > 0) {
          label = `PARTNER READY (${count}/${req}) · ${baseLabel}`;
          labelColor = "#8a3d0f";
        } else {
          label = `${baseLabel} (0/${req})`;
        }
      }
      ctx.font = font(900, 11);
      ctx.fillStyle = labelColor;
      ctx.textAlign = "right";
      ctx.fillText(label, bubbleX + bubbleW - 14, by + boxH - 11 + bob);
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

    const sync = this.onlineSync && !this.preview ? this.onlineSync : null;
    const onlineMulti = Boolean(sync && sync.state.requiredVotes > 1);
    const skipCount = sync?.state.skipVotes.length ?? 0;
    const skipReq = sync?.state.requiredVotes ?? 1;
    const selfSkip = Boolean(sync && sync.state.skipVotes.includes(sync.localRole));

    ctx.fillStyle = selfSkip ? "#203b35" : skipCount > 0 ? "#3d2918" : "#18242e";
    pathRoundRect(ctx, SKIP_RECT.x, SKIP_RECT.y, SKIP_RECT.w, SKIP_RECT.h, 5);
    ctx.fill();
    ctx.strokeStyle = selfSkip ? "#7be3c3" : skipCount > 0 ? AMBER : BRASS;
    ctx.lineWidth = skipCount > 0 ? 2 : 1.5;
    ctx.stroke();
    ctx.font = font(800, 11);
    ctx.fillStyle = selfSkip ? "#aef5de" : skipCount > 0 ? "#ffe59e" : PARCHMENT;
    ctx.textAlign = "center";
    ctx.fillText(
      onlineMulti && skipCount > 0 ? `SKIP ${skipCount}/${skipReq}` : "SKIP [ESC]",
      SKIP_RECT.x + SKIP_RECT.w / 2,
      SKIP_RECT.y + SKIP_RECT.h / 2 + 0.5,
    );
    ctx.restore();
  }

  private drawFooter(
    ctx: CanvasRenderingContext2D,
    scene: CutsceneScene,
  ): void {
    const y = H - 15;
    ctx.save();
    ctx.font = font(700, 11);
    ctx.fillStyle = MUTED;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const sync = this.onlineSync && !this.preview ? this.onlineSync : null;
    const footerText =
      sync && sync.state.requiredVotes > 1
        ? "ONLINE 2P · CLICK / SPACE TO READY · ESC TO VOTE SKIP (BOTH MUST AGREE)"
        : "CLICK / SPACE / ENTER TO ADVANCE · ESC TO SKIP";
    ctx.fillText(footerText, 20, y);

    const dotSpacing = 12;
    const totalW = (scene.turns.length - 1) * dotSpacing;
    const startX = W - 24 - totalW;
    for (let i = 0; i < scene.turns.length; i += 1) {
      ctx.beginPath();
      ctx.arc(startX + i * dotSpacing, y, i === this.turnIndex ? 4 : 2.6, 0, Math.PI * 2);
      ctx.fillStyle =
        i === this.turnIndex ? AMBER : i < this.turnIndex ? BRASS : "#334756";
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawComicStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.44;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = "#160d06";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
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
