import { AssetManager } from "./assets.js";
import { createLevelState, stepGame } from "./engine.js";
import { ACT1_LEVELS } from "./levels/act1.js";
import { RoomClient, generateRoomCode } from "./net.js";
import { renderGame } from "./renderer.js";
import { TouchGamepad, mergePlayerInput } from "./touch.js";
import {
  FIXED_DT,
  type GameState,
  type PlayerInput,
  VIEW_H,
  VIEW_W,
  emptyInput,
} from "./types.js";

const homeScreen = document.getElementById("home-screen") as HTMLElement;
const gameShell = document.getElementById("game-shell") as HTMLElement;
const homeCodeInput = document.getElementById("home-room-code") as HTMLInputElement;
const homeErrorEl = document.getElementById("home-error") as HTMLElement;
const homeBtnHost = document.getElementById("home-btn-host") as HTMLButtonElement;
const homeBtnJoin = document.getElementById("home-btn-join") as HTMLButtonElement;
const homeBtnLocal = document.getElementById("home-btn-local") as HTMLButtonElement;
const homeStageButtons = document.querySelectorAll<HTMLButtonElement>("[data-home-stage]");

const canvas = document.getElementById("game-canvas") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const assets = new AssetManager();
const statusEl = document.getElementById("net-status") as HTMLElement;
const roomBadgeBtn = document.getElementById("room-badge") as HTMLButtonElement;
const btnHome = document.getElementById("btn-home") as HTMLButtonElement;
const btnLocal = document.getElementById("btn-local") as HTMLButtonElement;
const btnTouchToggle = document.getElementById("btn-touch-toggle") as HTMLButtonElement;
const touchRoot = document.getElementById("touch-controls") as HTMLElement;
const stageButtons = document.querySelectorAll<HTMLButtonElement>("[data-stage]");

let selectedStartStage = 0;
let inGame = false;
let state: GameState = createLevelState(0);
let remoteHamsyInput: PlayerInput = emptyInput();
const keys = new Set<string>();

const touchPad = new TouchGamepad(touchRoot, () => {
  if (inGame && roomClient.role !== "hamsy") {
    state = createLevelState(state.levelIndex, 0);
  }
});

function showRoomBadge(code: string | null): void {
  if (code) {
    roomBadgeBtn.textContent = `CODE: ${code} 📋`;
    roomBadgeBtn.classList.remove("hidden");
  } else {
    roomBadgeBtn.classList.add("hidden");
  }
}

function enterGame(stageIdx: number): void {
  inGame = true;
  state = createLevelState(stageIdx, 0);
  remoteHamsyInput = emptyInput();
  keys.clear();
  touchPad.clearAll();
  homeScreen.classList.add("hidden");
  gameShell.classList.remove("hidden");
}

function returnHome(): void {
  inGame = false;
  roomClient.disconnect();
  touchPad.setOnlineRole(null);
  touchPad.clearAll();
  keys.clear();
  showRoomBadge(null);
  homeErrorEl.textContent = "";
  gameShell.classList.add("hidden");
  homeScreen.classList.remove("hidden");
}

const roomClient = new RoomClient({
  onStatus: (status, detail) => {
    statusEl.textContent = detail;
    if (status === "offline") {
      touchPad.setOnlineRole(null);
      showRoomBadge(null);
    }
  },
  onRoleAssigned: (role, players) => {
    touchPad.setOnlineRole(role);
    showRoomBadge(roomClient.roomCode);
    statusEl.textContent = `Room ${roomClient.roomCode} · You are ${role.toUpperCase()} (${players}/2 players)`;
  },
  onRemoteInput: (inp) => {
    remoteHamsyInput = inp;
  },
  onHostSnapshot: (snap) => {
    if (roomClient.role === "hamsy") {
      state = snap;
    }
  },
});

// ---------------- HOME SCREEN EVENTS ----------------
homeStageButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    selectedStartStage = Number(btn.dataset.homeStage ?? 0);
    homeStageButtons.forEach((b) => b.classList.toggle("selected", b === btn));
  });
});

homeBtnHost.addEventListener("click", () => {
  homeErrorEl.textContent = "";
  const code = generateRoomCode();
  homeCodeInput.value = code;
  enterGame(selectedStartStage);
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
  enterGame(selectedStartStage);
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
  touchPad.setOnlineRole(null);
  showRoomBadge(null);
  statusEl.textContent = "Local 2-Player Mode (Shared Keyboard / Touch Switch)";
  enterGame(selectedStartStage);
});

// ---------------- IN-GAME TOP BAR & KEYBOARD ----------------
btnHome.addEventListener("click", returnHome);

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
});

stageButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    if (roomClient.role === "hamsy") return;
    const idx = Number(btn.dataset.stage ?? 0);
    if (idx >= 0 && idx < ACT1_LEVELS.length) {
      state = createLevelState(idx, state.totalSunseeds);
    }
  });
});

btnLocal.addEventListener("click", () => {
  roomClient.disconnect();
  touchPad.setOnlineRole(null);
  showRoomBadge(null);
  statusEl.textContent = "Local 2-Player Mode (Shared Keyboard / Touch Switch)";
});

window.addEventListener("keydown", (e) => {
  if (!inGame || document.activeElement === homeCodeInput) return;
  keys.add(e.code);
  if (
    ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)
  ) {
    e.preventDefault();
  }
  if (e.code === "KeyR" && roomClient.role !== "hamsy") {
    state = createLevelState(state.levelIndex, 0);
  }
});

window.addEventListener("keyup", (e) => {
  keys.delete(e.code);
});

window.addEventListener("beforeunload", () => {
  roomClient.disconnect();
  touchPad.dispose();
  assets.dispose();
});

function readFoxyInput(): PlayerInput {
  const kb: PlayerInput = {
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
  const kb: PlayerInput = {
    left: keys.has("ArrowLeft") || keys.has("KeyJ"),
    right: keys.has("ArrowRight") || keys.has("KeyL"),
    jump: keys.has("ArrowUp") || keys.has("KeyI"),
    ability1: keys.has("ArrowDown") || keys.has("KeyK"),
    ability2:
      keys.has("Enter") ||
      keys.has("Slash") ||
      keys.has("ShiftRight") ||
      keys.has("KeyM"),
    ability3: keys.has("KeyO"),
  };
  return mergePlayerInput(kb, touchPad.readInputFor("hamsy"));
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

  if (inGame) {
    accumulator += delta;

    while (accumulator >= FIXED_DT) {
      if (roomClient.role === "hamsy") {
        netBroadcastCounter += 1;
        if (netBroadcastCounter % 3 === 0) {
          roomClient.sendInput(readHamsyInput());
        }
      } else {
        const foxyIn = readFoxyInput();
        const hamsyIn =
          roomClient.role === "foxy" ? remoteHamsyInput : readHamsyInput();
        state = stepGame(state, foxyIn, hamsyIn, FIXED_DT);

        if (roomClient.role === "foxy") {
          netBroadcastCounter += 1;
          if (netBroadcastCounter % 3 === 0) {
            roomClient.sendSnapshot(state);
          }
        }
      }
      accumulator -= FIXED_DT;
    }

    renderGame(ctx, state, assets);
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
