// Procedural Web Audio engine for Chappal Drift:
// scooter hum, rain hiss, wet drift spray, classic peep-peep horn, flying chappal whistle, thwack & thunder.

export class DriftAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private driftGain: GainNode | null = null;
  private rainGain: GainNode | null = null;

  public muted = false;

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.42;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(2.0);
      this.setupLoops();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private createNoiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private setupLoops(): void {
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    const ctx = this.ctx;

    // 1. Scooter engine purr
    const engOsc = ctx.createOscillator();
    engOsc.type = 'sawtooth';
    engOsc.frequency.value = 62;
    const engFilter = ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 210;
    const engGain = ctx.createGain();
    engGain.gain.value = 0;
    engOsc.connect(engFilter).connect(engGain).connect(this.master);
    engOsc.start();
    this.engineOsc = engOsc;
    this.engineGain = engGain;

    // 2. Ambient monsoon rain hiss
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = this.noiseBuffer;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1850;
    rainFilter.Q.value = 0.45;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainSrc.connect(rainFilter).connect(rainGain).connect(this.master);
    rainSrc.start();
    this.rainGain = rainGain;

    // 3. Wet tire drift spray hiss
    const driftSrc = ctx.createBufferSource();
    driftSrc.buffer = this.noiseBuffer;
    driftSrc.loop = true;
    const driftFilter = ctx.createBiquadFilter();
    driftFilter.type = 'bandpass';
    driftFilter.frequency.value = 920;
    driftFilter.Q.value = 0.9;
    const driftGain = ctx.createGain();
    driftGain.gain.value = 0;
    driftSrc.connect(driftFilter).connect(driftGain).connect(this.master);
    driftSrc.start();
    this.driftGain = driftGain;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  updateContinuous(active: boolean, speedRatio: number, drifting: boolean, turbo: boolean): void {
    if (!this.ctx || !this.engineOsc || !this.engineGain || !this.rainGain || !this.driftGain) return;
    const t = this.ctx.currentTime;
    const targetEngVol = active ? (turbo ? 0.14 : 0.085) : 0;
    const targetEngFreq = 58 + speedRatio * 74 + (turbo ? 32 : 0) + (drifting ? 14 : 0);
    this.engineGain.gain.setTargetAtTime(targetEngVol, t, 0.08);
    this.engineOsc.frequency.setTargetAtTime(targetEngFreq, t, 0.08);

    this.rainGain.gain.setTargetAtTime(active ? 0.075 : 0.032, t, 0.25);
    this.driftGain.gain.setTargetAtTime(active && drifting ? 0.2 : 0, t, 0.05);
  }

  // Iconic Indian scooter double horn: "PEEP-PEEP!"
  playHorn(): void {
    if (!this.ctx || !this.master || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    [0, 0.14].forEach((offset) => {
      const st = t + offset;
      const o1 = this.ctx!.createOscillator();
      const o2 = this.ctx!.createOscillator();
      const f = this.ctx!.createBiquadFilter();
      const g = this.ctx!.createGain();
      o1.type = 'sawtooth';
      o2.type = 'square';
      o1.frequency.setValueAtTime(415, st);
      o2.frequency.setValueAtTime(518, st);
      f.type = 'bandpass';
      f.frequency.value = 1100;
      f.Q.value = 1.6;
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.18, st + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.11);
      o1.connect(f);
      o2.connect(f);
      f.connect(g).connect(this.master!);
      o1.start(st);
      o2.start(st);
      o1.stop(st + 0.12);
      o2.stop(st + 0.12);
    });
  }

  playChai(): void {
    if (!this.ctx || !this.master || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    [659.25, 880].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      const st = t + i * 0.045;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.22, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.18);
      osc.connect(g).connect(this.master!);
      osc.start(st);
      osc.stop(st + 0.19);
    });
  }

  playSamosa(): void {
    if (!this.ctx || !this.master || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      const st = t + i * 0.042;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.22, st + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.24);
      osc.connect(g).connect(this.master!);
      osc.start(st);
      osc.stop(st + 0.25);
    });
  }

  playShield(): void {
    if (!this.ctx || !this.master || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.24);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.24, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.31);
  }

  playTurboBurst(): void {
    if (!this.ctx || !this.master || !this.noiseBuffer || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(320, t);
    f.frequency.exponentialRampToValueAtTime(1900, t + 0.16);
    f.frequency.exponentialRampToValueAtTime(420, t + 0.42);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    n.connect(f).connect(g).connect(this.master);
    n.start(t);
    n.stop(t + 0.46);
  }

  playChappalWhistle(): void {
    if (!this.ctx || !this.master || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1550, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.55);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.6);
  }

  playCrash(isChappal = false): void {
    if (!this.ctx || !this.master || !this.noiseBuffer || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isChappal ? 'square' : 'sawtooth';
    osc.frequency.setValueAtTime(isChappal ? 280 : 155, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.2);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.25);

    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = isChappal ? 1350 : 520;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.36, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    n.connect(f).connect(ng).connect(this.master);
    n.start(t);
    n.stop(t + 0.15);
  }

  playCloseCall(): void {
    if (!this.ctx || !this.master || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    [587.33, 880, 1174.66].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      const st = t + i * 0.038;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.16, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.18);
      osc.connect(g).connect(this.master!);
      osc.start(st);
      osc.stop(st + 0.19);
    });
  }

  playThunder(): void {
    if (!this.ctx || !this.master || !this.noiseBuffer || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(320, t);
    f.frequency.exponentialRampToValueAtTime(75, t + 1.4);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.45, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    n.connect(f).connect(g).connect(this.master);
    n.start(t);
    n.stop(t + 1.55);
  }
}
