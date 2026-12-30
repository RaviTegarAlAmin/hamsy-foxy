export const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  {
    urls: [
      "stun:stun.cloudflare.com:3478",
      "stun:stun.l.google.com:19302",
    ],
  },
];

export const VOICE_AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

export const SPEAKING_POLL_MS = 200; // ~5 Hz throttled VAD updates
export const SPEAKING_RMS_THRESHOLD = 0.04;

export type VoiceStatus = "off" | "connecting" | "active" | "error";

export interface VoiceSnapshot {
  enabled: boolean;
  muted: boolean;
  pttMode: boolean;
  pttActive: boolean;
  localSpeaking: boolean;
  remoteEnabled: boolean;
  remoteMuted: boolean;
  remoteSpeaking: boolean;
  status: VoiceStatus;
  error: string | null;
}

export interface VoicePeerConnectionLike {
  remoteDescription: RTCSessionDescriptionInit | null;
  connectionState?: string;
  onicecandidate: ((ev: { candidate: RTCIceCandidate | { toJSON?: () => Record<string, unknown> } | null }) => void) | null;
  ontrack: ((ev: { streams?: MediaStream[] }) => void) | null;
  onconnectionstatechange?: (() => void) | null;
  addTrack: (track: MediaStreamTrack, stream: MediaStream) => unknown;
  createOffer: () => Promise<RTCSessionDescriptionInit>;
  createAnswer: () => Promise<RTCSessionDescriptionInit>;
  setLocalDescription: (desc: RTCSessionDescriptionInit) => Promise<void>;
  setRemoteDescription: (desc: RTCSessionDescriptionInit) => Promise<void>;
  addIceCandidate: (candidate: RTCIceCandidateInit) => Promise<void>;
  close: () => void;
}

export interface AudioAnalyserLike {
  fftSize: number;
  getByteTimeDomainData: (array: Uint8Array<ArrayBuffer>) => void;
}

export interface AudioContextLike {
  state?: string;
  resume?: () => Promise<void>;
  createMediaStreamSource: (stream: MediaStream) => { connect: (dest: unknown) => void; disconnect?: () => void };
  createAnalyser: () => AudioAnalyserLike;
  close?: () => Promise<void>;
}

export interface VoiceChatClientOptions {
  sendOffer: (sdp: string) => void;
  sendAnswer: (sdp: string) => void;
  sendIce: (candidate: Record<string, unknown>) => void;
  sendVoiceState: (enabled: boolean, muted: boolean, speaking: boolean) => void;
  isInitiator: () => boolean;
  onStateChange?: (snap: VoiceSnapshot) => void;
  createPeerConnection?: (config: RTCConfiguration) => VoicePeerConnectionLike;
  getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  createAudioContext?: () => AudioContextLike;
  attachRemoteStream?: (stream: MediaStream) => void;
  detachRemoteStream?: () => void;
  speakingThreshold?: number;
}

export function computeRmsFromTimeDomain(samples: Uint8Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const norm = (samples[i] - 128) / 128;
    sumSq += norm * norm;
  }
  return Math.sqrt(sumSq / samples.length);
}

/**
 * Pure helper deciding whether to use native Fullscreen API or iOS Safari Theater Mode fallback.
 */
export function resolveFullscreenStrategy(env: {
  hasFullscreenMethod: boolean;
  fullscreenEnabled?: boolean;
  isFullscreen: boolean;
  isTheaterMode: boolean;
}): "exit_native" | "enter_native" | "exit_theater" | "enter_theater" {
  if (env.isFullscreen) return "exit_native";
  if (env.hasFullscreenMethod && env.fullscreenEnabled !== false) return "enter_native";
  if (env.isTheaterMode) return "exit_theater";
  return "enter_theater";
}

function defaultCreatePeerConnection(config: RTCConfiguration): VoicePeerConnectionLike {
  if (typeof RTCPeerConnection === "undefined") {
    throw new Error("WebRTC is not supported in this browser.");
  }
  return new RTCPeerConnection(config) as unknown as VoicePeerConnectionLike;
}

function defaultGetUserMedia(constraints: MediaStreamConstraints): Promise<MediaStream> {
  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getUserMedia !== "function"
  ) {
    return Promise.reject(new Error("Microphone access is not supported in this browser."));
  }
  return navigator.mediaDevices.getUserMedia(constraints);
}

function defaultCreateAudioContext(): AudioContextLike | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  return new Ctor() as unknown as AudioContextLike;
}

/**
 * Zero-relay WebRTC P2P Voice Chat client for Cloudflare Workers free tier.
 * Signaling (SDP offer/answer + ICE + voice_state) travels over the hibernatable room WS;
 * audio flows strictly peer-to-peer between browsers.
 */
export class VoiceChatClient {
  private readonly opts: VoiceChatClientOptions;
  private readonly threshold: number;
  private pc: VoicePeerConnectionLike | null = null;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private audioCtx: AudioContextLike | null = null;
  private localAnalyser: AudioAnalyserLike | null = null;
  private remoteAnalyser: AudioAnalyserLike | null = null;
  private localSamples: Uint8Array<ArrayBuffer> | null = null;
  private remoteSamples: Uint8Array<ArrayBuffer> | null = null;
  private remoteAudioEl: HTMLAudioElement | null = null;
  private vadTimer: ReturnType<typeof setInterval> | null = null;
  private pendingIce: RTCIceCandidateInit[] = [];
  private lastSentStateKey = "";

  private enabled = false;
  private muted = false;
  private pttMode = false;
  private pttActive = false;
  private localSpeaking = false;
  private remoteEnabled = false;
  private remoteMuted = false;
  private remoteSpeaking = false;
  private status: VoiceStatus = "off";
  private error: string | null = null;

  constructor(opts: VoiceChatClientOptions) {
    this.opts = opts;
    this.threshold = opts.speakingThreshold ?? SPEAKING_RMS_THRESHOLD;
  }

  getSnapshot(): VoiceSnapshot {
    return {
      enabled: this.enabled,
      muted: this.muted,
      pttMode: this.pttMode,
      pttActive: this.pttActive,
      localSpeaking: this.localSpeaking,
      remoteEnabled: this.remoteEnabled,
      remoteMuted: this.remoteMuted,
      remoteSpeaking: this.remoteSpeaking,
      status: this.status,
      error: this.error,
    };
  }

  private emitState(forceVoicePacket = false): void {
    this.opts.onStateChange?.(this.getSnapshot());
    const packetSpeaking = this.enabled && !this.isEffectivelyMuted() && this.localSpeaking;
    const key = `${this.enabled ? 1 : 0}:${this.isEffectivelyMuted() ? 1 : 0}:${packetSpeaking ? 1 : 0}`;
    if (forceVoicePacket || key !== this.lastSentStateKey) {
      this.lastSentStateKey = key;
      this.opts.sendVoiceState(this.enabled, this.isEffectivelyMuted(), packetSpeaking);
    }
  }

  private isEffectivelyMuted(): boolean {
    return this.muted || (this.pttMode && !this.pttActive);
  }

  private syncLocalTrackEnabled(): void {
    if (!this.localStream) return;
    const allowAudio = this.enabled && !this.isEffectivelyMuted();
    for (const track of this.localStream.getAudioTracks()) {
      track.enabled = allowAudio;
    }
  }

  private ensureAudioContext(): AudioContextLike | null {
    if (this.audioCtx) return this.audioCtx;
    try {
      const ctx = this.opts.createAudioContext
        ? this.opts.createAudioContext()
        : defaultCreateAudioContext();
      this.audioCtx = ctx;
      if (ctx?.state === "suspended" && typeof ctx.resume === "function") {
        void ctx.resume().catch(() => {});
      }
      return ctx;
    } catch {
      return null;
    }
  }

  private setupAnalyser(stream: MediaStream, target: "local" | "remote"): void {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    try {
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const buf = new Uint8Array(new ArrayBuffer(analyser.fftSize));
      if (target === "local") {
        this.localAnalyser = analyser;
        this.localSamples = buf;
      } else {
        this.remoteAnalyser = analyser;
        this.remoteSamples = buf;
      }
      this.startVadLoop();
    } catch {
      // Ignore analyser errors in constrained environments
    }
  }

  private startVadLoop(): void {
    if (this.vadTimer !== null) return;
    this.vadTimer = setInterval(() => {
      this.pollSpeaking();
    }, SPEAKING_POLL_MS);
  }

  private stopVadLoop(): void {
    if (this.vadTimer !== null) {
      clearInterval(this.vadTimer);
      this.vadTimer = null;
    }
  }

  pollSpeaking(): void {
    let changed = false;
    if (this.localAnalyser && this.localSamples && this.enabled && !this.isEffectivelyMuted()) {
      this.localAnalyser.getByteTimeDomainData(this.localSamples);
      const speaking = computeRmsFromTimeDomain(this.localSamples) >= this.threshold;
      if (speaking !== this.localSpeaking) {
        this.localSpeaking = speaking;
        changed = true;
      }
    } else if (this.localSpeaking) {
      this.localSpeaking = false;
      changed = true;
    }

    if (this.remoteAnalyser && this.remoteSamples && this.remoteStream) {
      this.remoteAnalyser.getByteTimeDomainData(this.remoteSamples);
      const remoteNow = computeRmsFromTimeDomain(this.remoteSamples) >= this.threshold;
      if (remoteNow !== this.remoteSpeaking) {
        this.remoteSpeaking = remoteNow;
        this.opts.onStateChange?.(this.getSnapshot());
      }
    }

    if (changed) {
      this.emitState();
    }
  }

  private ensurePeerConnection(): VoicePeerConnectionLike {
    if (this.pc) return this.pc;
    const createPc = this.opts.createPeerConnection ?? defaultCreatePeerConnection;
    const pc = createPc({ iceServers: DEFAULT_ICE_SERVERS });
    this.pc = pc;

    pc.onicecandidate = (ev) => {
      if (!ev.candidate) return;
      const serialized =
        typeof (ev.candidate as { toJSON?: () => Record<string, unknown> }).toJSON === "function"
          ? (ev.candidate as { toJSON: () => Record<string, unknown> }).toJSON()
          : (ev.candidate as unknown as Record<string, unknown>);
      this.opts.sendIce(serialized);
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams?.[0];
      if (!stream) return;
      this.remoteStream = stream;
      if (this.opts.attachRemoteStream) {
        this.opts.attachRemoteStream(stream);
      } else if (typeof document !== "undefined") {
        if (!this.remoteAudioEl) {
          this.remoteAudioEl = document.createElement("audio");
          this.remoteAudioEl.autoplay = true;
          this.remoteAudioEl.setAttribute("playsinline", "true");
          this.remoteAudioEl.style.display = "none";
          document.body.appendChild(this.remoteAudioEl);
        }
        this.remoteAudioEl.srcObject = stream;
        void this.remoteAudioEl.play?.().catch(() => {});
      }
      this.setupAnalyser(stream, "remote");
      if (this.status !== "active") {
        this.status = "active";
        this.opts.onStateChange?.(this.getSnapshot());
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        this.status = "active";
        this.error = null;
        this.opts.onStateChange?.(this.getSnapshot());
      } else if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
        if (this.enabled) {
          this.status = "connecting";
          this.opts.onStateChange?.(this.getSnapshot());
        }
      }
    };

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    return pc;
  }

  private async flushPendingIce(): Promise<void> {
    if (!this.pc || !this.pc.remoteDescription) return;
    const queued = this.pendingIce.splice(0, this.pendingIce.length);
    for (const cand of queued) {
      try {
        await this.pc.addIceCandidate(cand);
      } catch {
        // Ignore stale ICE candidates
      }
    }
  }

  async enable(): Promise<boolean> {
    if (this.enabled) return true;
    this.error = null;
    this.status = "connecting";
    this.opts.onStateChange?.(this.getSnapshot());

    try {
      const getMedia = this.opts.getUserMedia ?? defaultGetUserMedia;
      const stream = await getMedia({ audio: VOICE_AUDIO_CONSTRAINTS });
      this.localStream = stream;
      this.enabled = true;
      this.syncLocalTrackEnabled();
      this.setupAnalyser(stream, "local");

      const pc = this.ensurePeerConnection();
      this.emitState(true);

      if (this.opts.isInitiator() || !pc.remoteDescription) {
        if (this.opts.isInitiator()) {
          await this.createAndSendOffer();
        }
      }
      this.status = "active";
      this.opts.onStateChange?.(this.getSnapshot());
      return true;
    } catch (err) {
      this.enabled = false;
      this.status = "error";
      const msg =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Microphone permission denied. Allow mic access to use voice chat."
          : err instanceof Error && err.message
            ? err.message
            : "Microphone unavailable in this browser.";
      this.error = msg;
      this.opts.onStateChange?.(this.getSnapshot());
      return false;
    }
  }

  async createAndSendOffer(): Promise<void> {
    if (!this.enabled) return;
    try {
      const pc = this.ensurePeerConnection();
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      if (offer.sdp) {
        this.opts.sendOffer(offer.sdp);
      }
    } catch {
      // Ignore negotiation race; peer may renegotiate
    }
  }

  async handlePeerJoined(): Promise<void> {
    if (this.enabled && this.opts.isInitiator()) {
      await this.createAndSendOffer();
    }
  }

  async handleOffer(sdp: string): Promise<void> {
    try {
      const pc = this.ensurePeerConnection();
      await pc.setRemoteDescription({ type: "offer", sdp });
      await this.flushPendingIce();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      if (answer.sdp) {
        this.opts.sendAnswer(answer.sdp);
      }
    } catch {
      // Ignore malformed/stale offer
    }
  }

  async handleAnswer(sdp: string): Promise<void> {
    if (!this.pc) return;
    try {
      await this.pc.setRemoteDescription({ type: "answer", sdp });
      await this.flushPendingIce();
    } catch {
      // Ignore malformed/stale answer
    }
  }

  async handleIce(candidate: Record<string, unknown>): Promise<void> {
    if (!this.pc || !this.pc.remoteDescription) {
      this.pendingIce.push(candidate as RTCIceCandidateInit);
      return;
    }
    try {
      await this.pc.addIceCandidate(candidate as RTCIceCandidateInit);
    } catch {
      // Ignore invalid/stale ICE candidate
    }
  }

  handleRemoteVoiceState(state: { enabled: boolean; muted: boolean; speaking: boolean }): void {
    this.remoteEnabled = state.enabled;
    this.remoteMuted = state.muted;
    this.remoteSpeaking = state.enabled && !state.muted && state.speaking;
    this.opts.onStateChange?.(this.getSnapshot());
  }

  toggleMute(): boolean {
    return this.setMuted(!this.muted);
  }

  setMuted(muted: boolean): boolean {
    this.muted = muted;
    if (this.isEffectivelyMuted()) {
      this.localSpeaking = false;
    }
    this.syncLocalTrackEnabled();
    this.emitState();
    return this.muted;
  }

  setPttMode(pttMode: boolean): void {
    this.pttMode = pttMode;
    if (!pttMode) {
      this.pttActive = false;
    } else if (!this.pttActive) {
      this.localSpeaking = false;
    }
    this.syncLocalTrackEnabled();
    this.emitState();
  }

  setPushToTalk(active: boolean): void {
    if (this.pttActive === active) return;
    this.pttActive = active;
    if (!active && this.pttMode) {
      this.localSpeaking = false;
    }
    this.syncLocalTrackEnabled();
    this.emitState();
  }

  disable(opts?: { silent?: boolean }): void {
    const wasEnabled = this.enabled;
    this.stopVadLoop();
    this.enabled = false;
    this.localSpeaking = false;
    this.pttActive = false;
    this.remoteSpeaking = false;
    this.remoteEnabled = false;
    this.remoteMuted = false;
    this.pendingIce = [];
    this.localAnalyser = null;
    this.remoteAnalyser = null;
    this.localSamples = null;
    this.remoteSamples = null;

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        track.stop();
      }
      this.localStream = null;
    }

    if (this.remoteStream) {
      for (const track of this.remoteStream.getTracks()) {
        track.stop();
      }
      this.remoteStream = null;
    }

    if (this.opts.detachRemoteStream) {
      this.opts.detachRemoteStream();
    } else if (this.remoteAudioEl) {
      this.remoteAudioEl.srcObject = null;
      this.remoteAudioEl.remove();
      this.remoteAudioEl = null;
    }

    if (this.pc) {
      this.pc.onicecandidate = null;
      this.pc.ontrack = null;
      this.pc.onconnectionstatechange = null;
      this.pc.close();
      this.pc = null;
    }

    if (this.audioCtx) {
      void this.audioCtx.close?.().catch(() => {});
      this.audioCtx = null;
    }

    this.status = "off";
    this.error = null;
    this.lastSentStateKey = "";
    this.opts.onStateChange?.(this.getSnapshot());
    if (wasEnabled && !opts?.silent) {
      this.opts.sendVoiceState(false, false, false);
    }
  }

  dispose(): void {
    this.disable({ silent: true });
  }
}
