import type { IngredientId, Rating } from './types';

const MUTE_KEY = 'khelbox:bhel-builder:muted';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    if (!this.muted) {
      this.unlock();
      this.playButtonTick();
    }
    return this.muted;
  }

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 0.6;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  private ready(): AudioContext | null {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  playButtonTick(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.045);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playIngredientDrop(id: IngredientId): void {
    const ctx = this.ready();
    if (!ctx) return;
    switch (id) {
      case 'murmura':
        this.playCrunch(1.05, 0.14);
        break;
      case 'sev':
        this.playCrunch(1.48, 0.16);
        break;
      case 'aloo':
        this.playThud(145, 0.18);
        break;
      case 'pyaaz':
        this.playCrispChop();
        break;
      case 'imli':
        this.playDrizzle(false);
        break;
      case 'teekhi':
        this.playDrizzle(true);
        break;
      case 'nimbu':
        this.playLimeFizz();
        break;
    }
  }

  private playCrunch(pitchMult: number, volume: number): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    // Rapid micro-pops mimic crispy puffed rice / sev crunch
    const pops = 4;
    for (let i = 0; i < pops; i++) {
      const t = now + i * 0.022 + Math.random() * 0.012;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime((1900 + Math.random() * 1400) * pitchMult, t);
      filter.Q.value = 3.2;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(volume * (0.75 + Math.random() * 0.35), t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);

      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(t, Math.random() * 0.2, 0.07);
    }
  }

  private playThud(freq: number, volume: number): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.4, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, now + 0.13);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  private playCrispChop(): void {
    const ctx = this.ready();
    if (!ctx) return;
    this.playThud(220, 0.09);
    this.playCrunch(0.85, 0.08);
  }

  private playDrizzle(spicy: boolean): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Warm viscous pour swoosh
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const startF = spicy ? 950 : 380;
    const endF = spicy ? 2100 : 880;
    filter.frequency.setValueAtTime(startF, now);
    filter.frequency.exponentialRampToValueAtTime(endF, now + 0.11);
    filter.frequency.exponentialRampToValueAtTime(startF * 1.15, now + 0.22);
    filter.Q.value = spicy ? 2.6 : 4.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(spicy ? 0.12 : 0.15, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now, 0, 0.26);

    // Sticky glug / zesty sparkle accent
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = spicy ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(spicy ? 640 : 280, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(spicy ? 980 : 190, now + 0.16);
    og.gain.setValueAtTime(0.075, now + 0.04);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(og).connect(ctx.destination);
    osc.start(now + 0.04);
    osc.stop(now + 0.19);
  }

  private playLimeFizz(): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Sparkling high-pass spritz
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(4200, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    src.connect(hp).connect(gain).connect(ctx.destination);
    src.start(now, 0.05, 0.28);

    // Bright citrus twinkle
    [1318, 1760].forEach((f, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      og.gain.setValueAtTime(0.055, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(og).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  playUndo(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.12);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playTrash(): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    // Soft metallic tin clank + rustle
    this.playThud(120, 0.14);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(bp).connect(gain).connect(ctx.destination);
    src.start(now, 0, 0.2);
  }

  playBell(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Classic brass counter service bell harmonics
    const partials = [
      { f: 1180, g: 0.16, d: 1.05 },
      { f: 2368, g: 0.08, d: 0.72 },
      { f: 3550, g: 0.045, d: 0.45 },
      { f: 4920, g: 0.025, d: 0.25 },
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.f, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(p.g, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + p.d);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + p.d + 0.02);
    }
  }

  playRating(rating: Rating): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (rating === 'PERFECT!') {
      // Warm happy major-7th arpeggio chord
      const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
      notes.forEach((f, idx) => {
        const t = now + idx * 0.055;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.095, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.5);
      });
    } else if (rating === 'TASTY!') {
      const notes = [440, 554.37, 659.25];
      notes.forEach((f, idx) => {
        const t = now + idx * 0.06;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.085, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.38);
      });
    } else if (rating === 'MESSY!') {
      const notes = [330, 293.66];
      notes.forEach((f, idx) => {
        const t = now + idx * 0.09;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 900;
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.055, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(lp).connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    } else {
      // Wrong order comedic low dip
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 650;
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.32);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(lp).connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    }
  }

  playSpill(): void {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    // Heavy cone thump
    this.playThud(108, 0.24);
    // Newspaper crinkle + scatter clatter
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1750, now);
    bp.frequency.exponentialRampToValueAtTime(520, now + 0.35);
    bp.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    src.connect(bp).connect(gain).connect(ctx.destination);
    src.start(now, 0, 0.42);
    // Descending oops tone
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(360, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.38);
    og.gain.setValueAtTime(0.11, now + 0.04);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(og).connect(ctx.destination);
    osc.start(now + 0.04);
    osc.stop(now + 0.44);
  }

  playWaveUp(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.37);
    });
  }

  playGameOver(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((f, i) => {
      const t = now + i * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  playEmptyRefuse(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.setValueAtTime(185, now + 0.07);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }
}
