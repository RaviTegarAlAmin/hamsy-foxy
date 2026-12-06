/**
 * Zero-asset procedural WebAudio synthesizer (<120 lines) for Hamsy & Foxy.
 * Safe in headless/Node environments (graceful no-op when AudioContext is absent).
 */
export class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private unlocked = false;

  /**
   * Unlocks WebAudio on iOS Safari / mobile browsers inside a user gesture (`touchend` / `click`).
   */
  unlock(): void {
    if (this.unlocked || typeof window === "undefined") return;
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtor) return;
    try {
      if (!this.ctx) {
        this.ctx = new AudioCtor();
      }
      if (this.ctx.state === "suspended") {
        void this.ctx.resume().catch(() => {});
      }
      const buf = this.ctx.createBuffer(1, 1, 22050);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.ctx.destination);
      src.start(0);
      this.unlocked = true;
    } catch {
      // ignore if audio hardware unavailable
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtor) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private tone(
    type: OscillatorType,
    f0: number,
    f1: number,
    dur: number,
    gainVal: number,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  private noise(dur: number, filterHz: number, gainVal: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterHz;
    const g = ctx.createGain();
    const now = ctx.currentTime;
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.01);
  }

  playJump(isHamsy = false): void {
    this.tone("triangle", isHamsy ? 260 : 210, isHamsy ? 520 : 420, 0.11, 0.12);
  }

  playDash(): void {
    this.noise(0.12, 1400, 0.1);
    this.tone("sine", 540, 170, 0.13, 0.11);
  }

  playRopeTie(): void {
    this.tone("square", 320, 660, 0.06, 0.08);
    this.tone("triangle", 520, 780, 0.08, 0.08, 0.04);
  }

  playRopeWhoosh(): void {
    this.noise(0.14, 720, 0.09);
  }

  playWheelClatter(): void {
    this.tone("square", 150, 95, 0.045, 0.055);
  }

  playJetpackThrust(): void {
    this.noise(0.09, 320, 0.08);
    this.tone("sawtooth", 92, 118, 0.08, 0.04);
  }

  playCrowAlert(): void {
    this.tone("sawtooth", 760, 480, 0.12, 0.11);
    this.tone("sawtooth", 680, 390, 0.14, 0.1, 0.11);
  }

  playSunseed(): void {
    this.tone("sine", 587, 880, 0.1, 0.11);
    this.tone("sine", 880, 1175, 0.14, 0.1, 0.06);
  }

  playGateOpen(): void {
    this.tone("triangle", 196, 294, 0.14, 0.09);
    this.tone("triangle", 294, 392, 0.18, 0.09, 0.07);
  }

  playBossTelegraph(kind: string): void {
    if (kind === "searchlight_dive") {
      this.tone("sine", 380, 880, 0.22, 0.08);
      this.tone("square", 880, 960, 0.06, 0.05, 0.18);
    } else if (kind === "saw_gear_wave") {
      this.tone("sawtooth", 120, 320, 0.2, 0.07);
      this.noise(0.12, 1600, 0.05);
    } else if (kind === "dual_shockwave") {
      this.tone("triangle", 180, 85, 0.2, 0.09);
    } else if (kind === "drone_summon") {
      this.tone("square", 440, 660, 0.08, 0.06);
      this.tone("square", 660, 880, 0.09, 0.06, 0.07);
    } else {
      this.tone("triangle", 520, 740, 0.16, 0.07);
    }
  }

  playBossAttack(kind: string): void {
    if (kind === "searchlight_dive") {
      this.noise(0.18, 900, 0.09);
      this.tone("sawtooth", 540, 180, 0.22, 0.09);
    } else if (kind === "saw_gear_wave") {
      this.tone("sawtooth", 240, 190, 0.18, 0.08);
      this.noise(0.15, 1800, 0.07);
    } else if (kind === "dual_shockwave") {
      this.tone("triangle", 140, 45, 0.24, 0.12);
      this.noise(0.16, 280, 0.1);
    } else if (kind === "drone_summon") {
      this.tone("square", 580, 320, 0.14, 0.08);
    } else {
      this.noise(0.11, 2200, 0.07);
      this.tone("triangle", 680, 320, 0.14, 0.08);
    }
  }

  playBossStagger(): void {
    this.noise(0.18, 600, 0.1);
    this.tone("square", 320, 95, 0.24, 0.1);
    this.tone("triangle", 240, 75, 0.28, 0.1, 0.06);
  }

  playBossHit(): void {
    this.noise(0.2, 1500, 0.12);
    this.tone("square", 260, 80, 0.18, 0.11);
    this.tone("triangle", 520, 220, 0.22, 0.1, 0.05);
  }

  playBossDefeat(): void {
    this.tone("sawtooth", 220, 65, 0.35, 0.11);
    this.tone("triangle", 392, 392, 0.12, 0.1, 0.1);
    this.tone("triangle", 523, 523, 0.12, 0.1, 0.22);
    this.tone("triangle", 659, 659, 0.14, 0.1, 0.34);
    this.tone("triangle", 784, 784, 0.28, 0.11, 0.46);
  }

  playPlayerHurt(): void {
    this.tone("sawtooth", 280, 110, 0.15, 0.11);
    this.noise(0.1, 900, 0.09);
  }
}
