export class KiteAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private clashGain: GainNode | null = null;
  private clashOsc: OscillatorNode | null = null;
  private clashNoiseGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private unlocked = false;
  private ratchetTimer = 0;
  private sparkTimer = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.75, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.75;
    master.connect(ctx.destination);
    this.masterGain = master;

    // Generate soft pink-ish noise buffer for wind, ratchet texture, and sparks
    const sampleRate = ctx.sampleRate;
    const len = sampleRate * 2;
    const buf = ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
    }
    this.noiseBuffer = buf;

    // Continuous ambient wind bed
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = buf;
    windSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 1.6;

    const windGain = ctx.createGain();
    windGain.gain.value = 0.09;

    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSrc.start();

    this.windFilter = windFilter;
    this.windGain = windGain;

    // Continuous taut string hum for clashes
    const clashOsc = ctx.createOscillator();
    clashOsc.type = 'sawtooth';
    clashOsc.frequency.value = 320;

    const clashFilter = ctx.createBiquadFilter();
    clashFilter.type = 'bandpass';
    clashFilter.frequency.value = 980;
    clashFilter.Q.value = 4.5;

    const clashGain = ctx.createGain();
    clashGain.gain.value = 0;

    clashOsc.connect(clashFilter);
    clashFilter.connect(clashGain);
    clashGain.connect(master);
    clashOsc.start();

    // High sizzle noise layer for clashes
    const sizzleSrc = ctx.createBufferSource();
    sizzleSrc.buffer = buf;
    sizzleSrc.loop = true;

    const sizzleFilter = ctx.createBiquadFilter();
    sizzleFilter.type = 'highpass';
    sizzleFilter.frequency.value = 2600;

    const sizzleGain = ctx.createGain();
    sizzleGain.gain.value = 0;

    sizzleSrc.connect(sizzleFilter);
    sizzleFilter.connect(sizzleGain);
    sizzleGain.connect(master);
    sizzleSrc.start();

    this.clashOsc = clashOsc;
    this.clashGain = clashGain;
    this.clashNoiseGain = sizzleGain;

    this.unlocked = true;
  }

  public updateAmbient(
    dt: number,
    windSpeedNorm: number,
    mode: 'neutral' | 'kheench' | 'dheel',
    clashIntensity: number,
    active: boolean,
  ): void {
    if (!this.unlocked || !this.ctx || !this.windFilter || !this.windGain) return;
    const now = this.ctx.currentTime;

    // Modulate wind bed smoothly with gusts
    const targetFreq = 260 + windSpeedNorm * 440 + (mode === 'kheench' ? 90 : mode === 'dheel' ? -50 : 0);
    const targetGain = active ? 0.08 + windSpeedNorm * 0.1 : 0.055;
    this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.12);
    this.windGain.gain.setTargetAtTime(targetGain, now, 0.15);

    // Charkhi (wooden reel) ratchet ticks when pulling or letting loose
    if (active && mode !== 'neutral') {
      this.ratchetTimer -= dt;
      if (this.ratchetTimer <= 0) {
        if (mode === 'kheench') {
          this.playRatchetClick(1.0, 0.075);
          this.ratchetTimer = 0.072;
        } else {
          this.playRatchetClick(0.68, 0.042);
          this.ratchetTimer = 0.13;
        }
      }
    } else {
      this.ratchetTimer = 0.02;
    }

    // String clash hum & spark crackles
    if (this.clashOsc && this.clashGain && this.clashNoiseGain) {
      const clamped = active ? Math.max(0, Math.min(1, clashIntensity)) : 0;
      this.clashGain.gain.setTargetAtTime(clamped * 0.14, now, 0.04);
      this.clashNoiseGain.gain.setTargetAtTime(clamped * 0.22, now, 0.04);
      this.clashOsc.frequency.setTargetAtTime(290 + clamped * 440 + (mode === 'kheench' ? 110 : 0), now, 0.05);

      if (clamped > 0.15) {
        this.sparkTimer -= dt;
        if (this.sparkTimer <= 0) {
          this.playSparkCrackle(clamped);
          this.sparkTimer = 0.05 + Math.random() * 0.08;
        }
      }
    }
  }

  private playRatchetClick(pitchScale: number, volume: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const base = (520 + Math.random() * 140) * pitchScale;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.42, now + 0.026);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  private playSparkCrackle(intensity: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2800 + Math.random() * 2400;
    filter.Q.value = 3;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11 * intensity, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.038);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 1.2, 0.04);
  }

  public playKaiPoChe(combo: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Dramatic taut string snap twang
    const snap = this.ctx.createOscillator();
    snap.type = 'sawtooth';
    snap.frequency.setValueAtTime(760, now);
    snap.frequency.exponentialRampToValueAtTime(140, now + 0.22);

    const snapFilter = this.ctx.createBiquadFilter();
    snapFilter.type = 'lowpass';
    snapFilter.frequency.setValueAtTime(3200, now);
    snapFilter.frequency.exponentialRampToValueAtTime(420, now + 0.24);

    const snapGain = this.ctx.createGain();
    snapGain.gain.setValueAtTime(0.28, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    snap.connect(snapFilter);
    snapFilter.connect(snapGain);
    snapGain.connect(this.masterGain);
    snap.start(now);
    snap.stop(now + 0.26);

    // 2. Festive dhol / drum pop
    const drum = this.ctx.createOscillator();
    drum.type = 'sine';
    drum.frequency.setValueAtTime(185, now + 0.02);
    drum.frequency.exponentialRampToValueAtTime(62, now + 0.24);

    const drumGain = this.ctx.createGain();
    drumGain.gain.setValueAtTime(0.45, now + 0.02);
    drumGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    drum.connect(drumGain);
    drumGain.connect(this.masterGain);
    drum.start(now + 0.02);
    drum.stop(now + 0.32);

    // 3. Celebratory upward brass/chime triad (scales slightly with combo!)
    const semitoneShift = Math.min(5, Math.max(0, combo - 1));
    const ratio = Math.pow(2, semitoneShift / 12);
    const notes = [523.25 * ratio, 659.25 * ratio, 783.99 * ratio, 1046.5 * ratio];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + 0.05 + i * 0.055;
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, t);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

      o.connect(g);
      g.connect(this.masterGain);
      o.start(t);
      o.stop(t + 0.45);
    });
  }

  public playPlayerLost(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Sharp snap + descending whistle
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(520, now);
    o.frequency.exponentialRampToValueAtTime(110, now + 0.55);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.55);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    o.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    o.start(now);
    o.stop(now + 0.6);

    const thud = this.ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(140, now);
    thud.frequency.exponentialRampToValueAtTime(48, now + 0.25);

    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(0.32, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    thud.connect(tg);
    tg.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.3);
  }

  public playShieldSave(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [440, 659.25, 880];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.04;
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.15, t + 0.28);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      o.connect(g);
      g.connect(this.masterGain);
      o.start(t);
      o.stop(t + 0.34);
    });
  }

  public playThermalBoost(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Warm airy whoosh
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(1600, now + 0.28);
      filter.Q.value = 2.0;

      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.01, now);
      ng.gain.linearRampToValueAtTime(0.28, now + 0.08);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

      src.connect(filter);
      filter.connect(ng);
      ng.connect(this.masterGain);
      src.start(now, 0, 0.38);
    }

    // Shimmer chime
    [587.33, 880].forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.055;
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.13, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      o.connect(g);
      g.connect(this.masterGain);
      o.start(t);
      o.stop(t + 0.38);
    });
  }

  public playPowerUp(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Sitar/plucked golden triad
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.05;
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      o.connect(g);
      g.connect(this.masterGain);
      o.start(t);
      o.stop(t + 0.5);
    });
  }

  public playCounterReady(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(740, now);
    o.frequency.exponentialRampToValueAtTime(1110, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    o.connect(g);
    g.connect(this.masterGain);
    o.start(now);
    o.stop(now + 0.24);
  }

  public playWaveClear(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Gentle festive bansuri flute phrase (Raag-inspired joyful rise)
    const melody = [
      { f: 523.25, d: 0.16 }, // Sa
      { f: 587.33, d: 0.16 }, // Re
      { f: 659.25, d: 0.16 }, // Ga
      { f: 783.99, d: 0.22 }, // Pa
      { f: 1046.5, d: 0.5 },  // Sa'
    ];
    let t = now + 0.08;
    for (const note of melody) {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(note.f * 0.985, t);
      o.frequency.linearRampToValueAtTime(note.f, t + 0.04);

      const vib = this.ctx.createOscillator();
      const vibG = this.ctx.createGain();
      vib.frequency.value = 5.5;
      vibG.gain.value = 3.2;
      vib.connect(vibG);
      vibG.connect(o.frequency);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.035);
      g.gain.exponentialRampToValueAtTime(0.001, t + note.d + 0.12);

      o.connect(g);
      g.connect(this.masterGain);
      o.start(t);
      vib.start(t);
      o.stop(t + note.d + 0.14);
      vib.stop(t + note.d + 0.14);
      t += note.d * 0.92;
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.unlocked = false;
  }
}
