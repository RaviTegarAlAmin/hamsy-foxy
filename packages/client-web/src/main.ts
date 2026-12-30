import "@hamsy/content";
import {
  type BossBehaviorState,
  type BossRuntimeState,
  type CameraView,
  type CameraViewMode,
  type CharacterId,
  FIXED_DT,
  type GameState,
  HUD_AUTOFADE_Y_PX,
  type LevelConstraintSpec,
  type LevelDef,
  type PlayerInput,
  VIEW_H,
  VIEW_W,
  computeCameraView,
  createLevelState,
  createLevelStateByStageId,
  createLevelStateFromDef,
  emptyInput,
  getAllStageModules,
  getBossCameraRect,
  getStageIndex,
  getWorld,
  getWorlds,
  isUnlockRuleSatisfied,
  projectWorldToScreen,
  registerPcgStageCompiler,
  stepCameraView,
  stepGame,
} from "@hamsy/engine";
import { generateValidatedCoopLevel, solveCoopLevel } from "@hamsy/verifier";
import { AssetManager } from "./assets.js";
import { ProceduralAudio } from "./audio.js";
import { RoomChatWidget } from "./chat.js";
import {
  ACT1_INTRO_CUTSCENE,
  CutscenePlayer,
  cutsceneForStage,
  getInGameTriggersForStage,
} from "./cutscene.js";
import {
  RoomClient,
  applySnapshotDelta,
  generateRoomCode,
  type CoopPingKind,
} from "./net.js";
import { type ActiveCoopPing, renderGame } from "./renderer.js";
import { defaultSaveStore } from "./save.js";
import { TouchGamepad, mergePlayerInput } from "./touch.js";
import {
  VoiceChatClient,
  type VoiceSnapshot,
  resolveFullscreenStrategy,
} from "./voice.js";

registerPcgStageCompiler(
  (spec) => generateValidatedCoopLevel(spec, solveCoopLevel).level,
);

const homeScreen = document.getElementById("home-screen") as HTMLElement;
const gameShell = document.getElementById("game-shell") as HTMLElement;
const homeCodeInput = document.getElementById("home-room-code") as HTMLInputElement;
const homeErrorEl = document.getElementById("home-error") as HTMLElement;
const homeBtnHost = document.getElementById("home-btn-host") as HTMLButtonElement;
const homeBtnJoin = document.getElementById("home-btn-join") as HTMLButtonElement;
const homeBtnLocal = document.getElementById("home-btn-local") as HTMLButtonElement;
const homeBtnPcg = document.getElementById("home-btn-pcg") as HTMLButtonElement;
const homeStagePillsEl = document.getElementById("home-stage-pills") as HTMLElement;
const homeWorldTeasersEl = document.getElementById("home-world-teasers") as HTMLElement | null;

const canvas = document.getElementById("game-canvas") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
canvas.width = VIEW_W;
canvas.height = VIEW_H;

function syncGameCanvasBackingStore(): void {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const targetW = Math.min(VIEW_W * 2, Math.max(VIEW_W, Math.round(rect.width * dpr)));
  const targetH = Math.round((targetW * VIEW_H) / VIEW_W);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
}

const assets = new AssetManager();
const audio = new ProceduralAudio();
const statusEl = document.getElementById("net-status") as HTMLElement;
const roomBadgeBtn = document.getElementById("room-badge") as HTMLButtonElement;
const btnHome = document.getElementById("btn-home") as HTMLButtonElement;
const btnLocal = document.getElementById("btn-local") as HTMLButtonElement;
const btnPcg = document.getElementById("btn-pcg") as HTMLButtonElement;
const btnSoloSwap = document.getElementById("btn-solo-swap") as HTMLButtonElement;
const btnMute = document.getElementById("btn-mute") as HTMLButtonElement;
const btnTouchToggle = document.getElementById("btn-touch-toggle") as HTMLButtonElement;
const touchRoot = document.getElementById("touch-controls") as HTMLElement;
const roomChatRoot = document.getElementById("room-chat-root") as HTMLElement;
const roomChatDock = document.getElementById("room-chat-dock") as HTMLElement;
const levelPickerBtn = document.getElementById("btn-level-picker") as HTMLButtonElement;
const levelPickerPopover = document.getElementById("level-picker-popover") as HTMLElement;
const levelPickerListEl = document.getElementById("level-picker-list") as HTMLElement;
const controlsPickerBtn = document.getElementById("btn-controls-picker") as HTMLButtonElement;
const controlsPopover = document.getElementById("controls-popover") as HTMLElement;
const topBarEl = document.getElementById("top-bar") as HTMLElement;
const btnMobileMenu = document.getElementById("btn-mobile-menu") as HTMLButtonElement;
const btnFullscreen = document.getElementById("btn-fullscreen") as HTMLButtonElement;
const iosFullscreenTip = document.getElementById("ios-fullscreen-tip") as HTMLElement;
const btnDismissIosTip = document.getElementById("btn-dismiss-ios-tip") as HTMLButtonElement;
const btnVoice = document.getElementById("btn-voice") as HTMLButtonElement;
const btnVoiceMute = document.getElementById("btn-voice-mute") as HTMLButtonElement;
const btnVoicePttMode = document.getElementById("btn-voice-ptt-mode") as HTMLButtonElement;
const btnVoicePttHold = document.getElementById("btn-voice-ptt-hold") as HTMLButtonElement;
const voiceStatusEl = document.getElementById("voice-status") as HTMLElement;
const quickPingBar = document.getElementById("quick-ping-bar") as HTMLElement;
const btnStory = document.getElementById("btn-story") as HTMLButtonElement;
const portraitMedia = window.matchMedia("(pointer: coarse) and (orientation: portrait)");
const cutscenePlayer = new CutscenePlayer();
const seenStageCutscenes = new Set<string>();

function isPortraitLocked(): boolean {
  return inGame && portraitMedia.matches;
}

function setMobileDrawerOpen(open: boolean): void {
  topBarEl.classList.toggle("drawer-open", open);
  btnMobileMenu.setAttribute("aria-expanded", String(open));
}

function setPopoverOpen(
  popover: HTMLElement,
  trigger: HTMLButtonElement,
  open: boolean,
): void {
  popover.classList.toggle("hidden", !open);
  trigger.setAttribute("aria-expanded", String(open));
}

function closeTopPopovers(): void {
  setPopoverOpen(levelPickerPopover, levelPickerBtn, false);
  setPopoverOpen(controlsPopover, controlsPickerBtn, false);
}

let selectedStartStageId = getAllStageModules()[0]?.id ?? "act1-1";
let inGame = false;
let activeCustomDef: LevelDef | null = null;
let pcgSeedCounter = 101;
let soloSwapRole: CharacterId = "foxy";
let localCameraMode: "local2p" | "solo" = "local2p";
let state: GameState = createLevelState(0);
let viewCamera: CameraView = { ...state.camera };
let hudAlpha = 1.0;
let recordedClearForStageId: string | null = null;
let remoteHamsyInput: PlayerInput = emptyInput();
const keys = new Set<string>();

function getActiveCameraMode(): { mode: CameraViewMode; activeRole: CharacterId } {
  if (roomClient.role !== null) {
    return { mode: "online", activeRole: roomClient.role };
  }
  return { mode: localCameraMode, activeRole: soloSwapRole };
}

function snapViewCamera(): void {
  const { mode, activeRole } = getActiveCameraMode();
  viewCamera = computeCameraView(state.foxy, state.hamsy, state.worldWidth, state.worldHeight, {
    mode,
    activeRole,
    bossRect: getBossCameraRect(state.stageKind, state.pluginState),
  });
}

const PCG_PRESETS: Array<Omit<LevelConstraintSpec, "id" | "title" | "seed">> = [
  { blocks: ["wheel_bridge", "dash_plate_bridge", "fox_toss_vent"] },
  { blocks: ["bird_rope_chasm", "vertical_clocktower_shaft", "acorn_jetpack_vault"] },
  { blocks: ["wheel_bridge", "vertical_clocktower_shaft", "bird_rope_chasm"] },
];

function resetCurrentStage(): void {
  recordedClearForStageId = null;
  state = activeCustomDef
    ? createLevelStateFromDef(activeCustomDef, -1, 0)
    : createLevelState(state.levelIndex, 0);
  snapViewCamera();
}

function updateSoloSwapUi(): void {
  btnSoloSwap.textContent = `Solo: ${soloSwapRole.toUpperCase()} [Tab]`;
}

function toggleSoloSwap(): void {
  if (roomClient.role !== null) return;
  localCameraMode = "solo";
  soloSwapRole = soloSwapRole === "foxy" ? "hamsy" : "foxy";
  updateSoloSwapUi();
  statusEl.textContent = `Solo Mode · WASD controlling ${soloSwapRole.toUpperCase()} (Tab to swap)`;
}

function toggleMute(): void {
  const muted = audio.toggleMute();
  btnMute.textContent = muted ? "🔇 Muted [M]" : "🔊 SFX [M]";
}

function launchPcgStage(): void {
  const preset = PCG_PRESETS[pcgSeedCounter % PCG_PRESETS.length];
  const seed = pcgSeedCounter * 37 + 13;
  pcgSeedCounter += 1;
  const spec: LevelConstraintSpec = {
    id: `pcg-seed-${seed}`,
    title: `PCG STAGE · SEED #${seed}`,
    seed,
    blocks: preset.blocks,
  };
  const result = generateValidatedCoopLevel(spec, solveCoopLevel);
  activeCustomDef = result.level;
  recordedClearForStageId = null;
  inGame = true;
  state = createLevelStateFromDef(result.level, -1, 0);
  remoteHamsyInput = emptyInput();
  keys.clear();
  touchPad.clearAll();
  homeScreen.classList.add("hidden");
  gameShell.classList.remove("hidden");
  renderStageSelectors();
  statusEl.textContent = `PCG Seed #${seed} (${result.solverReport.path.length} solver steps · 100% verified)`;
}

const touchPad = new TouchGamepad(touchRoot, () => {
  if (inGame && roomClient.role !== "hamsy") {
    resetCurrentStage();
  }
});

function beginCutscene(cutsceneId: string, preview: boolean): void {
  if (!cutscenePlayer.play(cutsceneId, { preview })) return;
  keys.clear();
  touchPad.clearAll();
  setMobileDrawerOpen(false);
  if (!preview && roomClient.role === "foxy") {
    const progress = cutscenePlayer.getProgress();
    if (progress) {
      roomClient.sendSnapshot(state);
      roomClient.sendCutsceneStart(
        progress.cutsceneId,
        progress.totalTurnsByScene,
        progress.sceneIndex,
        progress.turnIndex,
      );
    }
  }
}

function maybePlayStageIntroCutscene(stageId: string): void {
  const cutsceneId = cutsceneForStage(stageId);
  if (!cutsceneId || seenStageCutscenes.has(cutsceneId)) return;
  seenStageCutscenes.add(cutsceneId);
  beginCutscene(cutsceneId, false);
}

function maybePlayInGameCutsceneTriggers(
  prevBossBehavior: BossBehaviorState | null,
  nextState: GameState,
): void {
  if (nextState.isCustomLevel || cutscenePlayer.isActive()) return;

  // 1. Mid-stage spatial trigger_x beats (e.g., reaching Block C gatehouse in 1-1)
  const leadX = Math.max(nextState.foxy.x, nextState.hamsy.x);
  for (const trig of getInGameTriggersForStage(nextState.levelId, "trigger_x")) {
    if (seenStageCutscenes.has(trig.id)) continue;
    if (typeof trig.triggerX === "number" && leadX >= trig.triggerX) {
      seenStageCutscenes.add(trig.id);
      beginCutscene(trig.cutsceneId, false);
      return;
    }
  }

  // 2. Boss defeat cinematic trigger (e.g., Automaton Corvus Gramophone Twist)
  const nextBoss = nextState.pluginState?.boss as Partial<BossRuntimeState> | undefined;
  const nextBehavior =
    typeof nextBoss?.behavior === "string"
      ? (nextBoss.behavior as BossBehaviorState)
      : null;
  if (prevBossBehavior !== "defeated" && nextBehavior === "defeated") {
    for (const trig of getInGameTriggersForStage(nextState.levelId, "boss_defeat")) {
      if (seenStageCutscenes.has(trig.id)) continue;
      seenStageCutscenes.add(trig.id);
      beginCutscene(trig.cutsceneId, false);
      return;
    }
  }
}

function showRoomBadge(code: string | null): void {
  if (code) {
    roomBadgeBtn.textContent = `CODE: ${code} 📋`;
    roomBadgeBtn.classList.remove("hidden");
  } else {
    roomBadgeBtn.classList.add("hidden");
  }
}

function enterGame(
  stageId: string,
  opts?: { skipIntroCutscene?: boolean },
): void {
  activeCustomDef = null;
  recordedClearForStageId = null;
  inGame = true;
  state = createLevelStateByStageId(stageId, 0);
  snapViewCamera();
  remoteHamsyInput = emptyInput();
  keys.clear();
  touchPad.clearAll();
  homeScreen.classList.add("hidden");
  gameShell.classList.remove("hidden");
  renderStageSelectors();
  if (!opts?.skipIntroCutscene) {
    maybePlayStageIntroCutscene(stageId);
  }
}

function renderStageSelectors(): void {
  const modules = getAllStageModules().filter((mod) => {
    const world = getWorld(mod.worldId);
    return !world || isUnlockRuleSatisfied(world.unlockRule, defaultSaveStore);
  });

  homeStagePillsEl.replaceChildren();
  levelPickerListEl.replaceChildren();

  const worldRows = new Map<string, HTMLElement>();
  for (const mod of modules) {
    const cleared = defaultSaveStore.isStageCleared(mod.id);
    const homeBtn = document.createElement("button");
    homeBtn.type = "button";
    homeBtn.className = "stage-pill";
    if (mod.id === selectedStartStageId) homeBtn.classList.add("selected");
    homeBtn.dataset.homeStageId = mod.id;
    homeBtn.textContent = cleared ? `✓ ${mod.title}` : mod.title;
    homeBtn.addEventListener("click", () => {
      selectedStartStageId = mod.id;
      renderStageSelectors();
    });
    homeStagePillsEl.appendChild(homeBtn);

    let row = worldRows.get(mod.worldId);
    if (!row) {
      const world = getWorld(mod.worldId);
      const group = document.createElement("div");
      group.className = "level-world-group";
      const titleEl = document.createElement("div");
      titleEl.className = "level-world-title";
      titleEl.textContent = world?.title ?? mod.worldId;
      row = document.createElement("div");
      row.className = "level-world-row";
      group.append(titleEl, row);
      levelPickerListEl.appendChild(group);
      worldRows.set(mod.worldId, row);
    }

    const barBtn = document.createElement("button");
    barBtn.type = "button";
    barBtn.dataset.stageId = mod.id;
    barBtn.textContent = mod.shortLabel;
    barBtn.title = cleared ? `✓ ${mod.title}` : mod.title;
    if (!activeCustomDef && state.levelId === mod.id) {
      barBtn.classList.add("stage-active");
    }
    barBtn.addEventListener("click", () => {
      closeTopPopovers();
      setMobileDrawerOpen(false);
      if (roomClient.role === "hamsy") return;
      const idx = getStageIndex(mod.id);
      if (idx >= 0) {
        activeCustomDef = null;
        recordedClearForStageId = null;
        state = createLevelStateByStageId(mod.id, state.totalSunseeds);
        renderStageSelectors();
        maybePlayStageIntroCutscene(mod.id);
      }
    });
    row.appendChild(barBtn);
  }

  const activeMod = activeCustomDef
    ? null
    : modules.find((mod) => mod.id === state.levelId);
  levelPickerBtn.textContent = activeCustomDef
    ? "🎲 PCG Stage ▾"
    : activeMod
      ? `Stage ${activeMod.shortLabel} ▾`
      : "Select Stage ▾";
  levelPickerBtn.title = activeCustomDef?.title ?? activeMod?.title ?? "Select stage";

  if (homeWorldTeasersEl) {
    homeWorldTeasersEl.replaceChildren();
    const teaserWorlds = getWorlds()
      .filter((world) => world.stageIds.length === 0)
      .sort((a, b) => a.order - b.order);

    for (const world of teaserWorlds) {
      const unlocked = isUnlockRuleSatisfied(world.unlockRule, defaultSaveStore);
      const card = document.createElement("div");
      card.className = `world-teaser-card ${unlocked ? "unlocked" : "locked"}`;
      card.dataset.worldId = world.id;
      if (!unlocked) {
        card.setAttribute("aria-disabled", "true");
      }

      const info = document.createElement("div");
      info.className = "world-teaser-info";

      const title = document.createElement("div");
      title.className = "world-teaser-title";
      title.textContent = unlocked
        ? `✓ ${world.title} · UNLOCKED`
        : `🔒 ${world.title}`;

      const sub = document.createElement("div");
      sub.className = "world-teaser-sub";
      sub.textContent = unlocked
        ? "Act 1 Cleared! Grand Gearworks stages coming soon."
        : "Coming Soon · Defeat Automaton Corvus Mk. I (1-7) to unlock Act 2";

      info.append(title, sub);

      const badge = document.createElement("span");
      badge.className = "world-teaser-badge";
      badge.textContent = unlocked ? "COMING SOON" : "LOCKED";

      card.append(info, badge);
      homeWorldTeasersEl.appendChild(card);
    }
  }
}

const PING_DURATION_SEC = 2.6;
let activePings: ActiveCoopPing[] = [];
let iosTipDismissed = false;
let latestVoiceSnap: VoiceSnapshot = {
  enabled: false,
  muted: false,
  pttMode: false,
  pttActive: false,
  localSpeaking: false,
  remoteEnabled: false,
  remoteMuted: false,
  remoteSpeaking: false,
  status: "off",
  error: null,
};

function isNativeFullscreen(): boolean {
  const doc = document as Document & { webkitFullscreenElement?: Element | null };
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

function updateFullscreenUi(): void {
  const active = isNativeFullscreen() || gameShell.classList.contains("theater-mode");
  btnFullscreen.textContent = active ? "⤢" : "⛶";
  btnFullscreen.title = active ? "Exit Fullscreen" : "Enter Fullscreen / Theater Mode";
  btnFullscreen.setAttribute("aria-pressed", String(active));
  btnFullscreen.classList.toggle("active", active);
}

async function tryLockLandscape(): Promise<void> {
  if (!window.matchMedia("(pointer: coarse)").matches) return;
  try {
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (orientation: "landscape") => Promise<void>;
    };
    if (typeof orient?.lock === "function") {
      await orient.lock("landscape");
    }
  } catch {
    // Orientation lock may be rejected by browser or non-fullscreen context
  }
}

async function toggleFullscreen(): Promise<void> {
  const rootEl = gameShell as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };
  const doc = document as Document & {
    webkitFullscreenEnabled?: boolean;
    webkitExitFullscreen?: () => Promise<void> | void;
  };
  const hasNative =
    typeof rootEl.requestFullscreen === "function" ||
    typeof rootEl.webkitRequestFullscreen === "function";
  const strategy = resolveFullscreenStrategy({
    hasFullscreenMethod: hasNative,
    fullscreenEnabled: doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled,
    isFullscreen: isNativeFullscreen(),
    isTheaterMode: gameShell.classList.contains("theater-mode"),
  });

  if (strategy === "exit_native") {
    try {
      if (typeof doc.exitFullscreen === "function") {
        await doc.exitFullscreen();
      } else if (typeof doc.webkitExitFullscreen === "function") {
        await doc.webkitExitFullscreen();
      }
    } catch {
      // ignore exit error
    }
  } else if (strategy === "enter_native") {
    try {
      if (typeof rootEl.requestFullscreen === "function") {
        await rootEl.requestFullscreen();
      } else if (typeof rootEl.webkitRequestFullscreen === "function") {
        await rootEl.webkitRequestFullscreen();
      }
      await tryLockLandscape();
    } catch {
      // Fallback to theater mode if native request is rejected (e.g., iOS Safari)
      document.body.classList.add("theater-mode");
      gameShell.classList.add("theater-mode");
      if (!iosTipDismissed) iosFullscreenTip.classList.remove("hidden");
    }
  } else if (strategy === "exit_theater") {
    document.body.classList.remove("theater-mode");
    gameShell.classList.remove("theater-mode");
    iosFullscreenTip.classList.add("hidden");
  } else {
    document.body.classList.add("theater-mode");
    gameShell.classList.add("theater-mode");
    if (!iosTipDismissed) iosFullscreenTip.classList.remove("hidden");
    await tryLockLandscape();
  }
  updateFullscreenUi();
}

function setOnlineControlsVisible(visible: boolean): void {
  btnVoice.classList.toggle("hidden", !visible);
  btnVoiceMute.classList.toggle("hidden", !visible);
  btnVoicePttMode.classList.toggle("hidden", !visible);
  btnVoicePttHold.classList.toggle("hidden", !visible || !latestVoiceSnap.pttMode);
  quickPingBar.classList.toggle("hidden", !visible);
  if (!visible) {
    voiceStatusEl.classList.add("hidden");
    voiceStatusEl.textContent = "";
    activePings = [];
  }
}

function updateVoiceUi(snap: VoiceSnapshot): void {
  latestVoiceSnap = snap;
  btnVoice.setAttribute("aria-pressed", String(snap.enabled));
  btnVoice.classList.toggle("active", snap.enabled);
  btnVoice.classList.toggle("speaking", snap.enabled && snap.localSpeaking);
  btnVoice.classList.toggle("muted", snap.enabled && snap.muted);
  if (!snap.enabled) {
    btnVoice.textContent = snap.status === "connecting" ? "🎤 ..." : "🎤 Mic";
  } else if (snap.muted) {
    btnVoice.textContent = "🔇 Muted";
  } else if (snap.pttMode && !snap.pttActive) {
    btnVoice.textContent = "🎙 PTT";
  } else {
    btnVoice.textContent = snap.localSpeaking ? "🎙 Talking" : "🎙 Live";
  }

  btnVoiceMute.textContent = snap.muted ? "🔇 Mic: Muted" : "🎙 Mic: Unmuted";
  btnVoicePttMode.textContent = snap.pttMode ? "PTT [V]: ON" : "PTT [V]: OFF";
  btnVoicePttHold.classList.toggle("hidden", roomClient.role === null || !snap.pttMode);

  if (snap.error) {
    voiceStatusEl.textContent = snap.error;
    voiceStatusEl.classList.remove("hidden");
  } else {
    voiceStatusEl.classList.add("hidden");
    voiceStatusEl.textContent = "";
  }
}

function getSpeakingState(): { foxy: boolean; hamsy: boolean } {
  const role = roomClient.role;
  if (role === "foxy") {
    return { foxy: latestVoiceSnap.localSpeaking, hamsy: latestVoiceSnap.remoteSpeaking };
  }
  if (role === "hamsy") {
    return { foxy: latestVoiceSnap.remoteSpeaking, hamsy: latestVoiceSnap.localSpeaking };
  }
  return { foxy: false, hamsy: false };
}

function triggerCoopPing(kind: CoopPingKind): void {
  if (!inGame || roomClient.role === null) return;
  const actor = roomClient.role === "hamsy" ? state.hamsy : state.foxy;
  roomClient.sendCoopPing(kind, actor.x + actor.w / 2, actor.y);
}

function returnHome(): void {
  inGame = false;
  closeTopPopovers();
  cutscenePlayer.skip();
  setMobileDrawerOpen(false);
  voiceChat.disable({ silent: true });
  setOnlineControlsVisible(false);
  roomClient.disconnect();
  roomChat.setRoomActive(false);
  touchPad.setOnlineRole(null);
  touchPad.clearAll();
  keys.clear();
  showRoomBadge(null);
  document.body.classList.remove("theater-mode");
  gameShell.classList.remove("theater-mode");
  iosFullscreenTip.classList.add("hidden");
  updateFullscreenUi();
  homeErrorEl.textContent = "";
  gameShell.classList.add("hidden");
  homeScreen.classList.remove("hidden");
  renderStageSelectors();
}

const roomChat = new RoomChatWidget({
  root: roomChatRoot,
  dock: roomChatDock,
  touchControls: touchRoot,
  touchDpad: touchRoot.querySelector<HTMLElement>(".touch-dpad"),
  touchActions: touchRoot.querySelector<HTMLElement>(".touch-actions"),
  saveStore: defaultSaveStore,
  onSend: (text) => {
    roomClient.sendChat(text);
  },
  onInputFocusChange: (focused) => {
    if (focused) {
      keys.clear();
      touchPad.clearAll();
    }
  },
});

const voiceChat = new VoiceChatClient({
  sendOffer: (sdp) => roomClient.sendRtcOffer(sdp),
  sendAnswer: (sdp) => roomClient.sendRtcAnswer(sdp),
  sendIce: (candidate) => roomClient.sendRtcIce(candidate),
  sendVoiceState: (enabled, muted, speaking) =>
    roomClient.sendVoiceState(enabled, muted, speaking),
  isInitiator: () => roomClient.role === "foxy",
  onStateChange: updateVoiceUi,
});

const roomClient = new RoomClient({
  onStatus: (status, detail) => {
    statusEl.textContent = detail;
    if (status === "offline" || status === "error") {
      cutscenePlayer.clearOnlineSync();
    }
    if (status === "offline") {
      voiceChat.disable({ silent: true });
      setOnlineControlsVisible(false);
      roomChat.setRoomActive(false);
      touchPad.setOnlineRole(null);
      showRoomBadge(null);
    }
  },
  onRoleAssigned: (role, players) => {
    touchPad.setOnlineRole(role);
    showRoomBadge(roomClient.roomCode);
    setOnlineControlsVisible(inGame);
    roomChat.setRoomActive(inGame, roomClient.roomCode);
    statusEl.textContent = `Room ${roomClient.roomCode} · You are ${role.toUpperCase()} (${players}/2 players)`;
    if (role === "foxy") {
      const progress = cutscenePlayer.getProgress();
      if (progress && !progress.preview) {
        roomClient.sendCutsceneStart(
          progress.cutsceneId,
          progress.totalTurnsByScene,
          progress.sceneIndex,
          progress.turnIndex,
        );
      }
    }
  },
  onPeerJoined: () => {
    void voiceChat.handlePeerJoined();
  },
  onPeerLeft: () => {
    voiceChat.handleRemoteVoiceState({ enabled: false, muted: false, speaking: false });
  },
  onRtcOffer: (sdp) => {
    void voiceChat.handleOffer(sdp);
  },
  onRtcAnswer: (sdp) => {
    void voiceChat.handleAnswer(sdp);
  },
  onRtcIce: (candidate) => {
    void voiceChat.handleIce(candidate);
  },
  onVoiceState: (voiceState) => {
    voiceChat.handleRemoteVoiceState(voiceState);
  },
  onCoopPing: (ping) => {
    activePings = activePings.filter((p) => p.sender !== ping.sender);
    activePings.push({
      sender: ping.sender,
      kind: ping.kind,
      x: ping.x,
      y: ping.y,
      ageSec: 0,
      durationSec: PING_DURATION_SEC,
    });
  },
  onCutsceneState: (syncState) => {
    const role = roomClient.role;
    if (!role) return;
    if (syncState.active && syncState.cutsceneId) {
      seenStageCutscenes.add(syncState.cutsceneId);
      keys.clear();
      touchPad.clearAll();
      setMobileDrawerOpen(false);
    }
    cutscenePlayer.applyOnlineSync(role, syncState, (action, sceneIndex, turnIndex) => {
      roomClient.sendCutsceneVote(action, sceneIndex, turnIndex);
    });
  },
  onRemoteInput: (inp) => {
    remoteHamsyInput = inp;
  },
  onHostSnapshot: (snap) => {
    if (roomClient.role === "hamsy") {
      state = snap;
    }
  },
  onHostSnapshotDelta: (delta) => {
    if (roomClient.role === "hamsy") {
      if (delta.levelId === state.levelId) {
        state = applySnapshotDelta(state, delta);
      } else {
        roomClient.requestFullSync();
      }
    }
  },
  onChatHistory: (messages) => {
    roomChat.setHistory(messages);
  },
  onChatMessage: (msg) => {
    roomChat.appendMessage(msg);
  },
  onChatRateLimited: (retryAfterMs) => {
    roomChat.showSystemNotice(
      `Slow down — wait ${Math.max(1, Math.ceil(retryAfterMs / 1000))}s`,
    );
  },
});

// ---------------- HOME SCREEN EVENTS ----------------
renderStageSelectors();

homeBtnHost.addEventListener("click", () => {
  homeErrorEl.textContent = "";
  const code = generateRoomCode();
  homeCodeInput.value = code;
  enterGame(selectedStartStageId);
  showRoomBadge(code);
  roomClient.connect(code);
});

function handleJoinFromHome(): void {
  const cleaned = homeCodeInput.value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
  if (cleaned.length < 4) {
    homeErrorEl.textContent = "Enter a 4–8 character room code to join.";
    homeCodeInput.focus();
    return;
  }
  homeErrorEl.textContent = "";
  homeCodeInput.value = cleaned;
  enterGame(selectedStartStageId, { skipIntroCutscene: true });
  showRoomBadge(cleaned);
  roomClient.connect(cleaned);
}

homeBtnJoin.addEventListener("click", handleJoinFromHome);
homeCodeInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    handleJoinFromHome();
  }
});

homeBtnLocal.addEventListener("click", () => {
  homeErrorEl.textContent = "";
  roomClient.disconnect();
  roomChat.setRoomActive(false);
  touchPad.setOnlineRole(null);
  showRoomBadge(null);
  statusEl.textContent = "Local 2-Player Mode (Shared Keyboard / Tab Solo Swap)";
  enterGame(selectedStartStageId);
});

homeBtnPcg.addEventListener("click", () => {
  homeErrorEl.textContent = "";
  roomClient.disconnect();
  roomChat.setRoomActive(false);
  touchPad.setOnlineRole(null);
  showRoomBadge(null);
  launchPcgStage();
});

// ---------------- IN-GAME TOP BAR & KEYBOARD ----------------
btnHome.addEventListener("click", returnHome);

btnStory.addEventListener("click", () => {
  if (cutscenePlayer.isActive()) return;
  beginCutscene(ACT1_INTRO_CUTSCENE.id, true);
});

roomBadgeBtn.addEventListener("click", async () => {
  const code = roomClient.roomCode;
  if (!code) return;
  try {
    await navigator.clipboard.writeText(code);
    roomBadgeBtn.textContent = `COPIED: ${code} ✓`;
    window.setTimeout(() => {
      if (roomClient.roomCode === code) {
        roomBadgeBtn.textContent = `CODE: ${code} 📋`;
      }
    }, 1500);
  } catch {
    // clipboard unavailable on insecure context
  }
});

btnTouchToggle.addEventListener("click", () => {
  touchPad.setVisible(!touchPad.isVisible());
  closeTopPopovers();
});

btnPcg.addEventListener("click", () => {
  closeTopPopovers();
  setMobileDrawerOpen(false);
  if (roomClient.role === "hamsy") return;
  launchPcgStage();
});

function toggleTopPopover(popover: HTMLElement, trigger: HTMLButtonElement): void {
  const willOpen = popover.classList.contains("hidden");
  closeTopPopovers();
  if (willOpen) setPopoverOpen(popover, trigger, true);
}

levelPickerBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  toggleTopPopover(levelPickerPopover, levelPickerBtn);
});
controlsPickerBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  toggleTopPopover(controlsPopover, controlsPickerBtn);
});
document.addEventListener("pointerdown", (e) => {
  const target = e.target as Node | null;
  if (!target) return;
  if (
    levelPickerPopover.contains(target) ||
    levelPickerBtn.contains(target) ||
    controlsPopover.contains(target) ||
    controlsPickerBtn.contains(target)
  ) {
    return;
  }
  closeTopPopovers();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeTopPopovers();
});

btnSoloSwap.addEventListener("click", () => {
  toggleSoloSwap();
  closeTopPopovers();
});
btnMute.addEventListener("click", () => {
  toggleMute();
  closeTopPopovers();
});

btnLocal.addEventListener("click", () => {
  roomClient.disconnect();
  roomChat.setRoomActive(false);
  touchPad.setOnlineRole(null);
  showRoomBadge(null);
  setMobileDrawerOpen(false);
  closeTopPopovers();
  statusEl.textContent = "Local 2-Player Mode (Shared Keyboard / Tab Solo Swap)";
});

btnMobileMenu.addEventListener("click", () => {
  closeTopPopovers();
  setMobileDrawerOpen(!topBarEl.classList.contains("drawer-open"));
});

btnFullscreen.addEventListener("click", () => {
  void toggleFullscreen();
});
document.addEventListener("fullscreenchange", updateFullscreenUi);
document.addEventListener("webkitfullscreenchange", updateFullscreenUi);
btnDismissIosTip.addEventListener("click", () => {
  iosTipDismissed = true;
  iosFullscreenTip.classList.add("hidden");
});

btnVoice.addEventListener("click", () => {
  if (roomClient.role === null) return;
  if (latestVoiceSnap.enabled) {
    voiceChat.disable();
  } else {
    void voiceChat.enable();
  }
});
btnVoiceMute.addEventListener("click", () => {
  if (!latestVoiceSnap.enabled) {
    void voiceChat.enable();
  } else {
    voiceChat.toggleMute();
  }
  closeTopPopovers();
});
btnVoicePttMode.addEventListener("click", () => {
  voiceChat.setPttMode(!latestVoiceSnap.pttMode);
  closeTopPopovers();
});
const startPttHold = (e: Event) => {
  e.preventDefault();
  voiceChat.setPushToTalk(true);
};
const endPttHold = () => {
  voiceChat.setPushToTalk(false);
};
btnVoicePttHold.addEventListener("pointerdown", startPttHold);
btnVoicePttHold.addEventListener("pointerup", endPttHold);
btnVoicePttHold.addEventListener("pointercancel", endPttHold);
btnVoicePttHold.addEventListener("pointerleave", endPttHold);

for (const btn of quickPingBar.querySelectorAll<HTMLButtonElement>("[data-ping]")) {
  btn.addEventListener("click", () => {
    const kind = btn.dataset.ping as CoopPingKind | undefined;
    if (kind) triggerCoopPing(kind);
  });
}

const unlockAudioOnGesture = () => {
  audio.unlock();
};
window.addEventListener("touchend", unlockAudioOnGesture, { passive: true });
window.addEventListener("click", unlockAudioOnGesture, { passive: true });

const handleOrientationGuard = () => {
  if (isPortraitLocked()) {
    keys.clear();
    touchPad.clearAll();
    setMobileDrawerOpen(false);
  }
};
portraitMedia.addEventListener("change", handleOrientationGuard);
window.addEventListener("orientationchange", handleOrientationGuard);
window.addEventListener("resize", handleOrientationGuard);

window.addEventListener("keydown", (e) => {
  if (
    !inGame ||
    cutscenePlayer.isActive() ||
    isPortraitLocked() ||
    roomChat.isTyping() ||
    document.activeElement === homeCodeInput
  ) {
    return;
  }
  if (e.code === "Tab") {
    e.preventDefault();
    if (!e.repeat) toggleSoloSwap();
    return;
  }
  if (e.code === "KeyM" && !e.repeat) {
    toggleMute();
    return;
  }
  if (e.code === "KeyV" && roomClient.role !== null && latestVoiceSnap.pttMode) {
    voiceChat.setPushToTalk(true);
    return;
  }
  if (roomClient.role !== null && !e.repeat) {
    const pingMap: Record<string, CoopPingKind> = {
      Digit1: "here",
      Digit2: "jump",
      Digit3: "wait",
      Digit4: "ready",
    };
    const pingKind = pingMap[e.code];
    if (pingKind) {
      triggerCoopPing(pingKind);
      return;
    }
  }
  if (
    roomClient.role === null &&
    ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyI", "KeyJ", "KeyK", "KeyL"].includes(e.code)
  ) {
    localCameraMode = "local2p";
  }
  keys.add(e.code);
  if (
    ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)
  ) {
    e.preventDefault();
  }
  if (e.code === "KeyR" && roomClient.role !== "hamsy") {
    resetCurrentStage();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "KeyV") {
    voiceChat.setPushToTalk(false);
  }
  keys.delete(e.code);
});

window.addEventListener("beforeunload", () => {
  cutscenePlayer.dispose();
  voiceChat.dispose();
  roomClient.disconnect();
  roomChat.dispose();
  touchPad.dispose();
  assets.dispose();
});

function readFoxyInput(): PlayerInput {
  if (isPortraitLocked() || roomChat.isTyping()) return emptyInput();
  const localSwappedToHamsy = roomClient.role === null && soloSwapRole === "hamsy";
  const kb: PlayerInput = localSwappedToHamsy
    ? emptyInput()
    : {
        left: keys.has("KeyA"),
        right: keys.has("KeyD"),
        jump: keys.has("KeyW") || keys.has("Space"),
        ability1: keys.has("ShiftLeft"),
        ability2: keys.has("KeyE"),
        ability3: keys.has("KeyF") || keys.has("KeyQ"),
      };
  return mergePlayerInput(kb, touchPad.readInputFor("foxy"));
}

function readHamsyInput(): PlayerInput {
  if (isPortraitLocked() || roomChat.isTyping()) return emptyInput();
  const localSwappedToHamsy = roomClient.role === null && soloSwapRole === "hamsy";
  const kb: PlayerInput = {
    left: keys.has("ArrowLeft") || keys.has("KeyJ") || (localSwappedToHamsy && keys.has("KeyA")),
    right: keys.has("ArrowRight") || keys.has("KeyL") || (localSwappedToHamsy && keys.has("KeyD")),
    jump: keys.has("ArrowUp") || keys.has("KeyI") || (localSwappedToHamsy && (keys.has("KeyW") || keys.has("Space"))),
    ability1: keys.has("ArrowDown") || keys.has("KeyK") || (localSwappedToHamsy && (keys.has("KeyS") || keys.has("ShiftLeft"))),
    ability2:
      keys.has("Enter") ||
      keys.has("Slash") ||
      keys.has("ShiftRight") ||
      keys.has("KeyM") ||
      (localSwappedToHamsy && keys.has("KeyE")),
    ability3:
      keys.has("KeyO") ||
      keys.has("Period") ||
      (localSwappedToHamsy && (keys.has("KeyF") || keys.has("KeyQ"))),
  };
  return mergePlayerInput(kb, touchPad.readInputFor("hamsy"));
}

let audioTick = 0;
function triggerAudioForStep(
  prev: {
    foxyOnGround: boolean;
    hamsyOnGround: boolean;
    foxyDash: number;
    foxyRope: string | null;
    sunseeds: number;
    openGates: number;
    foxyInvuln: number;
    hamsyInvuln: number;
    foxyHearts: number;
    hamsyHearts: number;
    bossBehavior: BossBehaviorState | null;
    bossHitCount: number;
    bossAttackKind: string | null;
  },
  next: GameState,
): void {
  audioTick += 1;
  if (prev.foxyOnGround && !next.foxy.onGround && next.foxy.vy < -180) audio.playJump(false);
  if (prev.hamsyOnGround && !next.hamsy.onGround && next.hamsy.vy < -180) audio.playJump(true);
  if (prev.foxyDash <= 0 && next.foxy.dashTimer > 0) audio.playDash();
  if (!prev.foxyRope && next.foxy.swingRopeId) audio.playRopeTie();
  if (prev.foxyRope && !next.foxy.swingRopeId) audio.playRopeWhoosh();
  if (next.hamsy.inWheelId && audioTick % 9 === 0) audio.playWheelClatter();
  if (next.hamsy.jetpackActive && audioTick % 5 === 0) audio.playJetpackThrust();
  if (next.totalSunseeds > prev.sunseeds) audio.playSunseed();
  const nextOpenGates = next.brassGates.filter((g) => g.open).length;
  if (nextOpenGates > prev.openGates) audio.playGateOpen();

  const foxyHurt =
    next.foxy.hearts < prev.foxyHearts ||
    (prev.foxyInvuln <= 0 && next.foxy.invulnTimer > 0.8);
  const hamsyHurt =
    next.hamsy.hearts < prev.hamsyHearts ||
    (prev.hamsyInvuln <= 0 && next.hamsy.invulnTimer > 0.8);
  if (foxyHurt || hamsyHurt) {
    if (next.stageKind === "boss") {
      audio.playPlayerHurt();
    } else {
      audio.playCrowAlert();
    }
  }

  const nextBoss = next.pluginState?.boss as Partial<BossRuntimeState> | undefined;
  if (nextBoss && typeof nextBoss.behavior === "string" && prev.bossBehavior !== null) {
    const nextHitCount = nextBoss.hitCount ?? 0;
    if (nextHitCount > prev.bossHitCount) {
      audio.playBossHit();
    }
    if (nextBoss.behavior !== prev.bossBehavior) {
      const atkKind = nextBoss.activeAttackKind ?? prev.bossAttackKind ?? "radial_volley";
      if (nextBoss.behavior === "telegraph") {
        audio.playBossTelegraph(atkKind);
      } else if (nextBoss.behavior === "attack") {
        audio.playBossAttack(atkKind);
      } else if (nextBoss.behavior === "stagger_fall") {
        audio.playBossStagger();
      } else if (nextBoss.behavior === "defeated") {
        audio.playBossDefeat();
      }
    }
  }
}

// Allow direct `?room=ABCD` invite links to prefill home screen
const urlRoom = new URLSearchParams(window.location.search).get("room");
if (urlRoom) {
  homeCodeInput.value = urlRoom
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
}

let lastTime = performance.now();
let accumulator = 0;
let netBroadcastCounter = 0;

function frame(now: number): void {
  const delta = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (inGame && cutscenePlayer.isActive()) {
    accumulator = 0;
    requestAnimationFrame(frame);
    return;
  }

  if (inGame) {
    if (isPortraitLocked() && roomClient.role === null) {
      accumulator = 0;
    } else {
      accumulator += delta;
    }

    while (accumulator >= FIXED_DT && !cutscenePlayer.isActive()) {
      if (roomClient.role === "hamsy") {
        roomClient.syncGuestInput(readHamsyInput(), now);
      } else {
        const foxyIn = readFoxyInput();
        const hamsyIn =
          roomClient.role === "foxy" ? remoteHamsyInput : readHamsyInput();
        const prevBoss = state.pluginState?.boss as Partial<BossRuntimeState> | undefined;
        const prevAudioSnap = {
          foxyOnGround: state.foxy.onGround,
          hamsyOnGround: state.hamsy.onGround,
          foxyDash: state.foxy.dashTimer,
          foxyRope: state.foxy.swingRopeId,
          sunseeds: state.totalSunseeds,
          openGates: state.brassGates.filter((g) => g.open).length,
          foxyInvuln: state.foxy.invulnTimer,
          hamsyInvuln: state.hamsy.invulnTimer,
          foxyHearts: state.foxy.hearts,
          hamsyHearts: state.hamsy.hearts,
          bossBehavior: (typeof prevBoss?.behavior === "string"
            ? prevBoss.behavior
            : null) as BossBehaviorState | null,
          bossHitCount: prevBoss?.hitCount ?? 0,
          bossAttackKind: prevBoss?.activeAttackKind ?? null,
        };
        const prevLevelId = state.levelId;
        state = stepGame(state, foxyIn, hamsyIn, FIXED_DT);
        if (
          !state.isCustomLevel &&
          state.roomCompleteTimer > 0 &&
          recordedClearForStageId !== state.levelId
        ) {
          recordedClearForStageId = state.levelId;
          defaultSaveStore.markStageCleared(
            state.levelId,
            state.totalSunseeds,
            state.elapsedSec,
          );
          renderStageSelectors();
        }
        if (state.levelId !== prevLevelId) {
          recordedClearForStageId = null;
          renderStageSelectors();
          maybePlayStageIntroCutscene(state.levelId);
        } else {
          maybePlayInGameCutsceneTriggers(prevAudioSnap.bossBehavior, state);
        }
        triggerAudioForStep(prevAudioSnap, state);

        if (roomClient.role === "foxy") {
          netBroadcastCounter += 1;
          if (netBroadcastCounter % 4 === 0) {
            roomClient.sendSnapshot(state);
          }
        }
      }
      accumulator -= FIXED_DT;
    }

    const { mode: camMode, activeRole } = getActiveCameraMode();
    const camTarget = computeCameraView(
      state.foxy,
      state.hamsy,
      state.worldWidth,
      state.worldHeight,
      {
        mode: camMode,
        activeRole,
        bossRect: getBossCameraRect(state.stageKind, state.pluginState),
      },
    );
    viewCamera = stepCameraView(viewCamera, camTarget, delta, camMode === "solo" ? 10 : 7);

    const fScreenY = projectWorldToScreen(state.foxy.x, state.foxy.y, viewCamera).y;
    const hScreenY = projectWorldToScreen(state.hamsy.x, state.hamsy.y, viewCamera).y;
    const nearTop = fScreenY < HUD_AUTOFADE_Y_PX || hScreenY < HUD_AUTOFADE_Y_PX;
    const targetHudAlpha = nearTop ? 0.3 : 1.0;
    hudAlpha += (targetHudAlpha - hudAlpha) * Math.min(1, delta * 12);
    topBarEl.classList.toggle("hud-top-faded", nearTop);

    if (activePings.length > 0) {
      activePings = activePings
        .map((p) => ({ ...p, ageSec: p.ageSec + delta }))
        .filter((p) => p.ageSec < p.durationSec);
    }

    syncGameCanvasBackingStore();
    ctx.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0);
    renderGame(ctx, state, assets, {
      camera: viewCamera,
      mode: camMode,
      activeRole,
      hudAlpha,
      activePings,
      speaking: getSpeakingState(),
    });
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
