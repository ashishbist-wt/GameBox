// Procedural Web Audio sound engine for Auto Parkour (zero external assets).
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private engineOsc: OscillatorNode | null = null;
  private engineSub: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private boostGain: GainNode | null = null;
  private boostFilter: BiquadFilterNode | null = null;
  private chaiStreak = 0;
  private lastChaiAt = 0;

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.045, this.ctx.currentTime, 0.05);
    }
    if (this.boostGain && this.ctx && this.muted) {
      this.boostGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.setupEngine(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private setupEngine(ctx: AudioContext): void {
    // Classic 2-stroke putt-putt auto-rickshaw hum.
    const gain = ctx.createGain();
    gain.gain.value = 0;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    filter.Q.value = 2.2;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 54;

    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.value = 27;

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    sub.start();

    this.engineOsc = osc;
    this.engineSub = sub;
    this.engineGain = gain;

    // Continuous CNG nitro hiss layer.
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const bf = ctx.createBiquadFilter();
      bf.type = 'bandpass';
      bf.frequency.value = 820;
      bf.Q.value = 0.85;

      const bg = ctx.createGain();
      bg.gain.value = 0;

      src.connect(bf);
      bf.connect(bg);
      bg.connect(ctx.destination);
      src.start();

      this.boostFilter = bf;
      this.boostGain = bg;
    }
  }

  updateEngine(active: boolean, speedRatio: number, grounded: boolean, boosting: boolean): void {
    if (!this.ctx || !this.engineOsc || !this.engineSub || !this.engineGain) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1.6, speedRatio));
    const targetFreq = 46 + clamped * 62 + (grounded ? 0 : 12) + (boosting ? 26 : 0);
    this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
    this.engineSub.frequency.setTargetAtTime(targetFreq * 0.5, now, 0.08);

    const targetGain = this.muted || !active ? 0 : grounded ? 0.042 + clamped * 0.02 : 0.024 + clamped * 0.012;
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.09);

    if (this.boostGain && this.boostFilter) {
      const boostTarget = this.muted || !active || !boosting ? 0 : 0.085;
      this.boostGain.gain.setTargetAtTime(boostTarget, now, 0.06);
      this.boostFilter.frequency.setTargetAtTime(boosting ? 1180 + clamped * 260 : 620, now, 0.08);
    }
  }

  playHorn(doubleBeep = true): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const beeps = doubleBeep ? [0, 0.14] : [0];
    for (const offset of beeps) {
      const t = now + offset;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.015);
      g.gain.setValueAtTime(0.08, t + 0.085);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.115);

      const f1 = this.ctx.createOscillator();
      f1.type = 'sawtooth';
      f1.frequency.setValueAtTime(420, t);
      const f2 = this.ctx.createOscillator();
      f2.type = 'sawtooth';
      f2.frequency.setValueAtTime(530, t);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.value = 1150;
      lp.Q.value = 1.4;

      f1.connect(lp);
      f2.connect(lp);
      lp.connect(g);
      g.connect(this.ctx.destination);
      f1.start(t);
      f2.start(t);
      f1.stop(t + 0.12);
      f2.stop(t + 0.12);
    }
  }

  playJump(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.16);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playBounce(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.22);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.2, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  playLand(intensity = 0.6, clean = false): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const amp = Math.min(1, Math.max(0.2, intensity));
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    g.gain.setValueAtTime(0.14 * amp, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);

    if (clean) {
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.045;
        const c = this.ctx!.createOscillator();
        const cg = this.ctx!.createGain();
        c.type = 'triangle';
        c.frequency.setValueAtTime(freq, t);
        cg.gain.setValueAtTime(0.001, t);
        cg.gain.exponentialRampToValueAtTime(0.09, t + 0.015);
        cg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        c.connect(cg);
        cg.connect(this.ctx!.destination);
        c.start(t);
        c.stop(t + 0.23);
      });
    }
  }

  playFlipComplete(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [587.33, 880].forEach((freq, i) => {
      const t = now + i * 0.055;
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.085, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g);
      g.connect(this.ctx!.destination);
      o.start(t);
      o.stop(t + 0.19);
    });
  }

  playClothesline(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(900, now);
    f.frequency.exponentialRampToValueAtTime(2400, now + 0.16);
    f.Q.value = 1.6;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    src.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.23);
  }

  playCrateSmash(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(950, now);
    f.frequency.exponentialRampToValueAtTime(180, now + 0.16);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    src.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.19);
  }

  playToken(isChai: boolean): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastChaiAt < 1.1) {
      this.chaiStreak = Math.min(8, this.chaiStreak + 1);
    } else {
      this.chaiStreak = 0;
    }
    this.lastChaiAt = now;

    const base = (isChai ? 620 : 540) * Math.pow(1.06, this.chaiStreak);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = isChai ? 'sine' : 'triangle';
    o.frequency.setValueAtTime(base, now);
    o.frequency.exponentialRampToValueAtTime(base * 1.48, now + 0.085);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.095, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(now);
    o.stop(now + 0.18);
  }

  playCrash(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Heavy crunch + sad drooping horn.
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1200, now);
      lp.frequency.exponentialRampToValueAtTime(110, now + 0.42);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.28, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.46);
    }

    const h = this.ctx.createOscillator();
    const hg = this.ctx.createGain();
    h.type = 'sawtooth';
    h.frequency.setValueAtTime(340, now + 0.08);
    h.frequency.exponentialRampToValueAtTime(140, now + 0.56);
    hg.gain.setValueAtTime(0.001, now + 0.08);
    hg.gain.exponentialRampToValueAtTime(0.085, now + 0.12);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    h.connect(hg);
    hg.connect(this.ctx.destination);
    h.start(now + 0.08);
    h.stop(now + 0.62);
  }
}
