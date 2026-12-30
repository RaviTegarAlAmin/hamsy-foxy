import { afterEach, describe, expect, it, vi } from "vitest";
import "@hamsy/content";
import {
  DEFAULT_ICE_SERVERS,
  SPEAKING_POLL_MS,
  VoiceChatClient,
  type VoicePeerConnectionLike,
  computeRmsFromTimeDomain,
  resolveFullscreenStrategy,
} from "../src/voice.js";
import { RoomClient } from "../src/net.js";

function createFakeTrack() {
  return {
    enabled: true,
    stopped: false,
    stop() {
      this.stopped = true;
    },
  };
}

function createFakeStream(track = createFakeTrack()) {
  return {
    track,
    getAudioTracks: () => [track],
    getTracks: () => [track],
  } as unknown as MediaStream & { track: typeof track };
}

class FakePeerConnection implements VoicePeerConnectionLike {
  remoteDescription: RTCSessionDescriptionInit | null = null;
  connectionState = "new";
  onicecandidate: VoicePeerConnectionLike["onicecandidate"] = null;
  ontrack: VoicePeerConnectionLike["ontrack"] = null;
  onconnectionstatechange: VoicePeerConnectionLike["onconnectionstatechange"] = null;
  addedTracks: unknown[] = [];
  addedIce: RTCIceCandidateInit[] = [];
  closed = false;

  constructor(public readonly config: RTCConfiguration) {}

  addTrack(track: MediaStreamTrack) {
    this.addedTracks.push(track);
  }
  async createOffer(): Promise<RTCSessionDescriptionInit> {
    return { type: "offer", sdp: "fake-offer-sdp" };
  }
  async createAnswer(): Promise<RTCSessionDescriptionInit> {
    return { type: "answer", sdp: "fake-answer-sdp" };
  }
  async setLocalDescription(_desc: RTCSessionDescriptionInit): Promise<void> {}
  async setRemoteDescription(desc: RTCSessionDescriptionInit): Promise<void> {
    this.remoteDescription = desc;
  }
  async addIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    this.addedIce.push(candidate);
  }
  close() {
    this.closed = true;
  }
}

class MockClientSocket {
  static OPEN = 1;
  readyState = 0;
  sent: string[] = [];
  private listeners = new Map<string, Array<(ev: unknown) => void>>();

  constructor(public readonly url: string) {}
  addEventListener(type: string, fn: (ev: unknown) => void) {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }
  send(data: string) { this.sent.push(data); }
  close() { this.readyState = 3; }
  emitOpen() { this.readyState = 1; for (const fn of this.listeners.get("open") ?? []) fn({}); }
  emitMessage(payload: unknown) {
    const data = typeof payload === "string" ? payload : JSON.stringify(payload);
    for (const fn of this.listeners.get("message") ?? []) fn({ data });
  }
}

describe("Batch A (T009) — VoiceChatClient, Fullscreen Strategy & Co-op Ping Net", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("uses Cloudflare and Google STUN servers", () => {
    expect(DEFAULT_ICE_SERVERS[0].urls).toEqual([
      "stun:stun.cloudflare.com:3478",
      "stun:stun.l.google.com:19302",
    ]);
  });

  it("resolves fullscreen strategy between native API and iOS theater mode fallback", () => {
    expect(
      resolveFullscreenStrategy({
        hasFullscreenMethod: true,
        fullscreenEnabled: true,
        isFullscreen: false,
        isTheaterMode: false,
      }),
    ).toBe("enter_native");

    expect(
      resolveFullscreenStrategy({
        hasFullscreenMethod: true,
        fullscreenEnabled: true,
        isFullscreen: true,
        isTheaterMode: false,
      }),
    ).toBe("exit_native");

    expect(
      resolveFullscreenStrategy({
        hasFullscreenMethod: false,
        fullscreenEnabled: false,
        isFullscreen: false,
        isTheaterMode: false,
      }),
    ).toBe("enter_theater");

    expect(
      resolveFullscreenStrategy({
        hasFullscreenMethod: false,
        fullscreenEnabled: false,
        isFullscreen: false,
        isTheaterMode: true,
      }),
    ).toBe("exit_theater");
  });

  it("handles permission denial gracefully without throwing", async () => {
    const states: string[] = [];
    const voice = new VoiceChatClient({
      sendOffer: () => {},
      sendAnswer: () => {},
      sendIce: () => {},
      sendVoiceState: () => {},
      isInitiator: () => true,
      onStateChange: (s) => states.push(s.status),
      getUserMedia: async () => {
        const err = new Error("Permission denied");
        err.name = "NotAllowedError";
        throw err;
      },
    });

    const ok = await voice.enable();
    expect(ok).toBe(false);
    expect(voice.getSnapshot().enabled).toBe(false);
    expect(voice.getSnapshot().status).toBe("error");
    expect(voice.getSnapshot().error).toContain("permission denied");
    expect(states.at(-1)).toBe("error");
  });

  it("negotiates WebRTC offer/answer, buffers early ICE, detects speaking at ~5Hz, supports PTT/mute & cleans up", async () => {
    vi.useFakeTimers();
    const sentOffers: string[] = [];
    const sentAnswers: string[] = [];
    const sentIce: Record<string, unknown>[] = [];
    const sentVoiceStates: Array<{ enabled: boolean; muted: boolean; speaking: boolean }> = [];
    let createdPc: FakePeerConnection | null = null;
    const stream = createFakeStream();
    let sampleFill = 128; // silent
    let audioCtxClosed = false;

    const voice = new VoiceChatClient({
      sendOffer: (sdp) => sentOffers.push(sdp),
      sendAnswer: (sdp) => sentAnswers.push(sdp),
      sendIce: (cand) => sentIce.push(cand),
      sendVoiceState: (enabled, muted, speaking) =>
        sentVoiceStates.push({ enabled, muted, speaking }),
      isInitiator: () => true,
      createPeerConnection: (cfg) => {
        createdPc = new FakePeerConnection(cfg);
        return createdPc;
      },
      getUserMedia: async () => stream,
      createAudioContext: () => ({
        createMediaStreamSource: () => ({ connect: () => {} }),
        createAnalyser: () => ({
          fftSize: 256,
          getByteTimeDomainData: (arr) => arr.fill(sampleFill),
        }),
        close: async () => {
          audioCtxClosed = true;
        },
      }),
    });

    // Queue an ICE candidate before remoteDescription is set
    await voice.handleIce({ candidate: "early-cand" });
    expect(sentOffers).toHaveLength(0);

    const ok = await voice.enable();
    expect(ok).toBe(true);
    expect(createdPc).not.toBeNull();
    expect(createdPc!.config.iceServers).toEqual(DEFAULT_ICE_SERVERS);
    expect(sentOffers).toEqual(["fake-offer-sdp"]);
    expect(sentVoiceStates.at(-1)).toEqual({ enabled: true, muted: false, speaking: false });

    // Early ICE flushes once remote answer arrives
    await voice.handleAnswer("remote-answer-sdp");
    expect(createdPc!.addedIce).toEqual([{ candidate: "early-cand" }]);

    // Outgoing ICE relayed
    createdPc!.onicecandidate?.({ candidate: { toJSON: () => ({ candidate: "local-cand" }) } });
    expect(sentIce).toEqual([{ candidate: "local-cand" }]);

    // Speaking VAD transitions via throttled 200ms timer
    sampleFill = 180;
    expect(computeRmsFromTimeDomain(new Uint8Array([180, 180]))).toBeGreaterThan(0.1);
    vi.advanceTimersByTime(SPEAKING_POLL_MS);
    expect(voice.getSnapshot().localSpeaking).toBe(true);
    expect(sentVoiceStates.at(-1)).toEqual({ enabled: true, muted: false, speaking: true });

    // Mute disables track and clears speaking
    voice.toggleMute();
    expect(stream.track.enabled).toBe(false);
    expect(voice.getSnapshot().muted).toBe(true);
    expect(voice.getSnapshot().localSpeaking).toBe(false);

    // Unmute + PTT mode gates track on hold
    voice.toggleMute();
    voice.setPttMode(true);
    expect(stream.track.enabled).toBe(false);
    voice.setPushToTalk(true);
    expect(stream.track.enabled).toBe(true);
    voice.setPushToTalk(false);
    expect(stream.track.enabled).toBe(false);

    // Clean teardown stops tracks, closes PC & AudioContext
    voice.disable();
    expect(stream.track.stopped).toBe(true);
    expect(createdPc!.closed).toBe(true);
    expect(audioCtxClosed).toBe(true);
    expect(voice.getSnapshot().enabled).toBe(false);
    expect(sentVoiceStates.at(-1)).toEqual({ enabled: false, muted: false, speaking: false });

    // Incoming offer produces answer on peer side
    await voice.handleOffer("incoming-offer");
    expect(sentAnswers).toEqual(["fake-answer-sdp"]);
    voice.dispose();
  });

  it("relays rtc packets, voice_state, and coop_ping through RoomClient", () => {
    let sock: MockClientSocket | null = null;
    const got = {
      offer: "",
      answer: "",
      ice: null as Record<string, unknown> | null,
      voice: null as { enabled: boolean; muted: boolean; speaking: boolean } | null,
      ping: null as { sender: string; kind: string; x: number; y: number } | null,
    };

    const client = new RoomClient(
      {
        onStatus: () => {},
        onRoleAssigned: () => {},
        onRemoteInput: () => {},
        onHostSnapshot: () => {},
        onRtcOffer: (sdp) => { got.offer = sdp; },
        onRtcAnswer: (sdp) => { got.answer = sdp; },
        onRtcIce: (c) => { got.ice = c; },
        onVoiceState: (v) => { got.voice = v; },
        onCoopPing: (p) => { got.ping = p; },
      },
      {
        createSocket: (url) => {
          sock = new MockClientSocket(url);
          return sock as unknown as WebSocket;
        },
      },
    );

    client.connect("TEST");
    sock!.emitOpen();
    sock!.emitMessage({ type: "welcome", role: "foxy", players: 2 });

    client.sendRtcOffer("sdp-o");
    client.sendRtcAnswer("sdp-a");
    client.sendRtcIce({ candidate: "c1" });
    client.sendVoiceState(true, false, true);
    client.sendCoopPing("ready", 120.4, 240.6);

    const types = sock!.sent.map((m) => JSON.parse(m).type);
    expect(types).toEqual(["rtc_offer", "rtc_answer", "rtc_ice", "voice_state", "coop_ping"]);

    sock!.emitMessage({ type: "rtc_offer", sdp: "in-o" });
    sock!.emitMessage({ type: "rtc_answer", sdp: "in-a" });
    sock!.emitMessage({ type: "rtc_ice", candidate: { candidate: "in-c" } });
    sock!.emitMessage({ type: "voice_state", enabled: true, muted: true, speaking: false });
    sock!.emitMessage({ type: "coop_ping", sender: "hamsy", kind: "wait", x: 50, y: 60, ts: 999 });

    expect(got.offer).toBe("in-o");
    expect(got.answer).toBe("in-a");
    expect(got.ice).toEqual({ candidate: "in-c" });
    expect(got.voice).toEqual({ enabled: true, muted: true, speaking: false });
    expect(got.ping).toMatchObject({ sender: "hamsy", kind: "wait", x: 50, y: 60 });
  });
});
