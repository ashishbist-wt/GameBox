import type { LaneId, StageConfig } from './types';

function midiRatio(semitones: number): number {
  return Math.pow(2, semitones / 12);
}

export class TablaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private droneNodes: AudioNode[] = [];
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private rootHz = 261.63;
  private droneRunning = false;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;

      // Soft compressor so chords & lightning finales stay punchy without clipping
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;

      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.9;
      this.sfxGain.connect(this.masterGain);

      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.0;
      this.droneGain.connect(this.masterGain);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public getCurrentTime(): number | null {
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx.currentTime;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.025);
    }
    return this.muted;
  }

  public setStageTuning(stage: StageConfig): void {
    this.rootHz = stage.rootHz;
    if (this.droneRunning) {
      this.stopDrone();
      this.startDrone(stage.rootHz);
    }
  }

  public startDrone(rootHz: number = this.rootHz): void {
    this.unlock();
    if (!this.ctx || !this.droneGain) return;
    this.rootHz = rootHz;
    if (this.droneRunning) {
      this.droneGain.gain.setTargetAtTime(0.085, this.ctx.currentTime, 0.3);
      return;
    }

    const now = this.ctx.currentTime;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 680;
    filter.Q.value = 1.6;
    filter.connect(this.droneGain);

    // Subtle slow LFO modulating the tanpura warmth
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.16;
    lfoGain.gain.value = 210;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);

    // Classic Pa-Sa-Sa drone chord
    const freqs = [
      { hz: rootHz * 0.5, type: 'sawtooth' as OscillatorType, amp: 0.24 },
      { hz: rootHz * 0.5 * 1.498, type: 'triangle' as OscillatorType, amp: 0.18 },
      { hz: rootHz, type: 'sawtooth' as OscillatorType, amp: 0.12 },
      { hz: rootHz * 1.003, type: 'sine' as OscillatorType, amp: 0.14 },
    ];

    const nodes: AudioNode[] = [filter, lfo, lfoGain];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = f.type;
      osc.frequency.value = f.hz;
      g.gain.value = f.amp;
      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      nodes.push(osc, g);
    }

    this.droneNodes = nodes;
    this.droneRunning = true;
    this.droneGain.gain.setTargetAtTime(0.085, now, 0.45);
  }

  public stopDrone(): void {
    if (!this.ctx || !this.droneGain || !this.droneRunning) return;
    const now = this.ctx.currentTime;
    this.droneGain.gain.setTargetAtTime(0.0, now, 0.15);
    const oldNodes = this.droneNodes;
    this.droneNodes = [];
    this.droneRunning = false;
    window.setTimeout(() => {
      for (const n of oldNodes) {
        if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
          try {
            (n as OscillatorNode).stop();
          } catch {
            // already stopped
          }
        }
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      }
    }, 500);
  }

  public duckDrone(ducked: boolean): void {
    if (!this.ctx || !this.droneGain || !this.droneRunning) return;
    this.droneGain.gain.setTargetAtTime(ducked ? 0.025 : 0.085, this.ctx.currentTime, 0.15);
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 0.6;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /** Play authentic tabla voice for a lane. Velocity 0..1. */
  public playLane(lane: LaneId, velocity = 1.0, fever = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const v = Math.max(0.2, Math.min(1.25, velocity)) * (fever ? 1.08 : 1.0);

    if (lane === 0) {
      this.synthGhe(now, v);
    } else if (lane === 1) {
      this.synthKa(now, v);
    } else if (lane === 2) {
      this.synthTin(now, v);
    } else {
      this.synthNa(now, v);
    }
  }

  private synthGhe(now: number, v: number): void {
    if (!this.ctx || !this.sfxGain) return;

    // Warm clay/hammered-brass bass membrane with characteristic pitch glide
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(76, now);
    osc.frequency.exponentialRampToValueAtTime(118, now + 0.055);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.42);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.78 * v, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.5);

    // Second warm overtone
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(152, now);
    sub.frequency.exponentialRampToValueAtTime(215, now + 0.045);
    sub.frequency.exponentialRampToValueAtTime(126, now + 0.24);
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.18 * v, now + 0.006);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.28);

    // Soft fingertip thump
    this.playFilteredNoise(now, 0.045, 290, 1.2, 0.28 * v, 'lowpass');
  }

  private synthKa(now: number, v: number): void {
    if (!this.ctx || !this.sfxGain) return;

    // Crisp muted slap ("Ka / Kat")
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(245, now);
    osc.frequency.exponentialRampToValueAtTime(122, now + 0.065);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.46 * v, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);

    this.playFilteredNoise(now, 0.06, 980, 2.2, 0.44 * v, 'bandpass');
    this.playFilteredNoise(now, 0.03, 2100, 1.5, 0.22 * v, 'highpass');
  }

  private synthTin(now: number, v: number): void {
    if (!this.ctx || !this.sfxGain) return;

    // Resonant singing syahi ring tuned to stage Sa
    const f0 = this.rootHz;
    const partials = [
      { mult: 1.0, amp: 0.46, decay: 0.46, type: 'sine' as OscillatorType },
      { mult: 2.0, amp: 0.22, decay: 0.34, type: 'sine' as OscillatorType },
      { mult: 2.98, amp: 0.12, decay: 0.22, type: 'triangle' as OscillatorType },
    ];
    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(f0 * p.mult * 1.015, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * p.mult, now + 0.04);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(p.amp * v, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + p.decay);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + p.decay + 0.02);
    }

    this.playFilteredNoise(now, 0.028, 1650, 2.6, 0.2 * v, 'bandpass');
  }

  private synthNa(now: number, v: number): void {
    if (!this.ctx || !this.sfxGain) return;

    // Bright piercing brass rim strike ("Na / Ta")
    const f0 = this.rootHz * 1.5;
    const partials = [
      { mult: 1.0, amp: 0.26, decay: 0.26, type: 'triangle' as OscillatorType },
      { mult: 1.98, amp: 0.28, decay: 0.21, type: 'sine' as OscillatorType },
      { mult: 2.95, amp: 0.18, decay: 0.15, type: 'sine' as OscillatorType },
    ];
    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(f0 * p.mult * 1.02, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * p.mult, now + 0.025);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(p.amp * v, now + 0.0025);
      g.gain.exponentialRampToValueAtTime(0.001, now + p.decay);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + p.decay + 0.02);
    }

    this.playFilteredNoise(now, 0.04, 3400, 1.8, 0.34 * v, 'bandpass');
  }

  private playFilteredNoise(
    now: number,
    duration: number,
    freq: number,
    q: number,
    gain: number,
    type: BiquadFilterType,
  ): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  /** Delicate manjira / ghungroo beat timekeeper */
  public playBeatTick(isSam: boolean, isKhali: boolean, isCountdown = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    if (isSam || isCountdown) {
      // Bright brass manjira shimmer
      const freqs = isSam ? [2200, 3310, 4480] : [1860, 2780];
      for (let i = 0; i < freqs.length; i++) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freqs[i];
        const amp = (isSam ? 0.052 : 0.04) / (i + 1);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.003);
        g.gain.exponentialRampToValueAtTime(0.001, now + (isSam ? 0.28 : 0.14));
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.3);
      }
      if (isSam) {
        this.playFilteredNoise(now, 0.06, 5400, 2.0, 0.06, 'highpass');
      }
    } else if (isKhali) {
      this.playFilteredNoise(now, 0.032, 3200, 3.0, 0.032, 'bandpass');
    } else {
      this.playFilteredNoise(now, 0.024, 4600, 2.4, 0.025, 'highpass');
    }
  }

  /** Gentle bansuri-like melodic accent locked to the stage's raga */
  public playMelodyAccent(semitonesAboveSa: number, accent = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const hz = this.rootHz * 2 * midiRatio(semitonesAboveSa);

    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(hz * 0.985, now);
    osc.frequency.exponentialRampToValueAtTime(hz, now + 0.05);

    osc2.type = 'sine';
    osc2.frequency.value = hz;

    filter.type = 'lowpass';
    filter.frequency.value = accent ? 1650 : 1150;

    const dur = accent ? 0.52 : 0.36;
    const amp = accent ? 0.065 : 0.04;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + dur + 0.02);
    osc2.stop(now + dur + 0.02);
  }

  public playMiss(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.11);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 320;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.08, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playFeverStart(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = [0, 4, 7, 12, 16];
    chord.forEach((semi, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = this.rootHz * midiRatio(semi);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.75);
    });
    this.playFilteredNoise(now, 0.35, 3600, 1.2, 0.12, 'highpass');
  }

  public playThunder(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playFilteredNoise(now, 0.55, 220, 0.8, 0.22, 'lowpass');
    this.playFilteredNoise(now, 0.08, 2200, 1.2, 0.14, 'bandpass');
  }

  public playStageClear(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const arpeggio = [0, 4, 7, 12, 14, 16, 19];
    arpeggio.forEach((semi, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.065;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = this.rootHz * midiRatio(semi);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.88);
    });
  }
}
