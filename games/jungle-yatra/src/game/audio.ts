// Lightweight procedural Web Audio synth for Jungle Yatra (no external assets needed).

export class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  private noise(duration: number, volume: number, cutoff = 1200, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(cutoff, t0);
    filter.Q.setValueAtTime(1.2, t0);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + duration + 0.02);
  }

  public jump(double = false): void {
    if (double) {
      this.tone(360, 760, 0.14, 'triangle', 0.13);
      this.tone(540, 1080, 0.16, 'sine', 0.08, 0.03);
    } else {
      this.tone(240, 520, 0.13, 'triangle', 0.12);
    }
  }

  public land(): void {
    this.noise(0.055, 0.06, 280);
  }

  public dash(): void {
    this.noise(0.22, 0.14, 1400);
    this.tone(320, 920, 0.18, 'sawtooth', 0.045);
  }

  public shield(): void {
    this.tone(440, 660, 0.25, 'sine', 0.1);
    this.tone(660, 880, 0.35, 'triangle', 0.08, 0.05);
  }

  public shieldBlock(): void {
    this.tone(880, 260, 0.18, 'triangle', 0.15);
    this.tone(1320, 660, 0.25, 'sine', 0.11, 0.02);
  }

  public flute(): void {
    // Raga-inspired warm bamboo flute phrase (Bansuri)
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0];
    notes.forEach((f, idx) => {
      this.tone(f, f * 1.015, 0.28, 'sine', 0.095, idx * 0.095);
      this.tone(f * 2, f * 2.01, 0.22, 'triangle', 0.025, idx * 0.095);
    });
  }

  public gulli(): void {
    this.tone(420, 170, 0.09, 'triangle', 0.11);
    this.noise(0.045, 0.06, 1800);
  }

  public bonk(): void {
    this.tone(280, 95, 0.11, 'square', 0.09);
    this.tone(520, 740, 0.09, 'sine', 0.07, 0.03);
  }

  public pickup(big = false): void {
    if (big) {
      this.tone(523, 784, 0.12, 'triangle', 0.12);
      this.tone(784, 1046, 0.18, 'sine', 0.12, 0.08);
    } else {
      this.tone(660, 990, 0.09, 'sine', 0.08);
    }
  }

  public ladder(): void {
    const notes = [330, 392, 494, 587, 659, 784, 988];
    notes.forEach((f, i) => {
      this.tone(f, f * 1.02, 0.14, 'triangle', 0.09, i * 0.065);
    });
  }

  public diceTick(step: number): void {
    this.tone(280 + step * 55, 220 + step * 45, 0.05, 'square', 0.055);
  }

  public diceBoost(face: number): void {
    const base = 392 + face * 36;
    this.tone(base, base * 1.5, 0.22, 'triangle', 0.13);
    this.tone(base * 1.25, base * 2, 0.28, 'sine', 0.11, 0.07);
    this.noise(0.24, 0.1, 1600, 0.05);
  }

  public animalAlert(): void {
    this.tone(190, 140, 0.11, 'sawtooth', 0.045);
  }

  public hurt(): void {
    this.tone(220, 68, 0.26, 'sawtooth', 0.13);
    this.noise(0.18, 0.11, 500);
  }

  public victory(): void {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.11, 0.22, 0.34, 0.54, 0.66];
    fanfare.forEach((f, i) => {
      this.tone(f, f, i === 5 ? 0.65 : 0.18, 'triangle', 0.13, times[i]);
      this.tone(f / 2, f / 2, i === 5 ? 0.65 : 0.18, 'sine', 0.08, times[i]);
    });
  }

  public gameover(): void {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((f, i) => {
      this.tone(f, f * 0.96, 0.28, 'triangle', 0.1, i * 0.16);
    });
  }

  public stomp(): void {
    this.tone(280, 560, 0.11, 'triangle', 0.14);
    this.noise(0.06, 0.08, 650);
  }

  public animalDefeat(): void {
    this.tone(330, 660, 0.14, 'triangle', 0.13);
    this.tone(495, 990, 0.18, 'sine', 0.12, 0.05);
    this.noise(0.12, 0.08, 1200, 0.02);
  }

  public absorbSpirit(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.tone(f, f * 1.03, 0.18, 'sine', 0.11, i * 0.05);
    });
  }

  public vineSwing(): void {
    this.noise(0.24, 0.1, 950);
    this.tone(260, 620, 0.18, 'triangle', 0.09);
  }

  public venomSpit(): void {
    this.noise(0.14, 0.1, 2200);
    this.tone(720, 240, 0.13, 'sawtooth', 0.075);
  }

  public tidalSnap(): void {
    this.noise(0.26, 0.15, 720);
    this.tone(180, 90, 0.18, 'square', 0.09);
  }

  public groundSlam(): void {
    this.tone(140, 42, 0.32, 'sawtooth', 0.18);
    this.noise(0.28, 0.18, 320);
  }

  public tigerPounce(): void {
    this.tone(340, 120, 0.19, 'sawtooth', 0.13);
    this.noise(0.24, 0.14, 1500, 0.02);
  }

  public bossDefeat(): void {
    const fanfare = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
    fanfare.forEach((f, i) => {
      this.tone(f, f * 1.02, i === 5 ? 0.55 : 0.16, 'triangle', 0.13, i * 0.075);
      this.tone(f / 2, f / 2, 0.25, 'sine', 0.08, i * 0.075);
    });
    this.noise(0.35, 0.12, 850, 0.04);
  }

  public sealBreak(): void {
    this.tone(587, 1174, 0.24, 'sine', 0.13);
    this.noise(0.22, 0.12, 1800);
  }
}
