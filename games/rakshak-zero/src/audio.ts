// Driving 138 BPM retro-arcade Web Audio soundtrack & run-and-gun SFX.
import type { WeaponType } from './types';

// Heroic jungle-commando bassline & lead riff (D minor / F / G / A arcade vibe)
const BASS = [
  73.42, 73.42, 87.31, 73.42, 110.0, 98.0, 87.31, 82.41,
  73.42, 73.42, 87.31, 73.42, 130.81, 110.0, 98.0, 87.31,
];
const LEAD = [
  293.66, 0, 349.23, 392.0, 440.0, 0, 392.0, 349.23,
  329.63, 0, 293.66, 329.63, 349.23, 0, 261.63, 0,
  293.66, 0, 349.23, 440.0, 523.25, 0, 440.0, 392.0,
  440.0, 440.0, 392.0, 349.23, 329.63, 0, 293.66, 0,
];
const BOSS_BASS = [73.42, 73.42, 77.78, 73.42, 87.31, 73.42, 98.0, 92.5];

export class RetroAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private muted = false;
  private musicOn = true;
  private musicActive = false;
  private bossMode = false;
  private stepTimer = 0;
  private step = 0;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.65, this.ctx.currentTime, 0.02);
    }
  }

  setMusicOn(on: boolean): void {
    this.musicOn = on;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(on ? 0.2 : 0, this.ctx.currentTime, 0.04);
    }
    if (!on) this.stopLoop();
    else if (this.musicActive) this.startLoop();
  }

  setMusicState(active: boolean, boss: boolean): void {
    this.bossMode = boss;
    if (active === this.musicActive) return;
    this.musicActive = active;
    if (active && this.musicOn) this.startLoop();
    else this.stopLoop();
  }

  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.65;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicOn ? 0.2 : 0;
      this.musicGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.musicActive && this.musicOn && !this.stepTimer) {
      this.startLoop();
    }
  }

  suspend(): void {
    this.stopLoop();
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  private startLoop(): void {
    if (this.stepTimer || !this.ctx || !this.musicOn) return;
    const tick = () => {
      if (!this.musicActive || !this.musicOn || this.muted || !this.ctx || this.ctx.state !== 'running') {
        this.stepTimer = 0;
        return;
      }
      this.playMusicStep(this.step++);
      const bpm = this.bossMode ? 152 : 138;
      const ms = (60_000 / bpm) / 2; // 8th notes
      this.stepTimer = window.setTimeout(tick, ms);
    };
    this.stepTimer = window.setTimeout(tick, 90);
  }

  private stopLoop(): void {
    if (this.stepTimer) {
      clearTimeout(this.stepTimer);
      this.stepTimer = 0;
    }
  }

  private playMusicStep(step: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const bar = step % 8;

    // Punchy arcade kick & snare
    if (bar === 0 || bar === 3 || bar === 4 || (this.bossMode && bar === 6)) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.09);
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.12);
    }
    if (bar === 2 || bar === 6) {
      this.noise(0.07, 1600, 0.22, this.musicGain);
    }
    if (bar % 2 === 1) {
      this.noise(0.025, 6200, 0.09, this.musicGain);
    }

    // Driving square/saw bass
    const bf = this.bossMode ? BOSS_BASS[step % BOSS_BASS.length] : BASS[step % BASS.length];
    const bass = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const bg = this.ctx.createGain();
    bass.type = 'sawtooth';
    bass.frequency.setValueAtTime(bf, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.bossMode ? 520 : 420, now);
    bg.gain.setValueAtTime(0.24, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    bass.connect(filter);
    filter.connect(bg);
    bg.connect(this.musicGain);
    bass.start(now);
    bass.stop(now + 0.15);

    // Classic hero lead melody
    const lf = LEAD[step % LEAD.length];
    if (lf > 0 && !this.bossMode) {
      const lead = this.ctx.createOscillator();
      const lg = this.ctx.createGain();
      lead.type = 'square';
      lead.frequency.setValueAtTime(lf, now);
      lg.gain.setValueAtTime(0.095, now);
      lg.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      lead.connect(lg);
      lg.connect(this.musicGain);
      lead.start(now);
      lead.stop(now + 0.18);
    } else if (this.bossMode && bar % 2 === 0) {
      const lead = this.ctx.createOscillator();
      const lg = this.ctx.createGain();
      lead.type = 'square';
      lead.frequency.setValueAtTime(step % 4 === 0 ? 440 : 466.16, now);
      lg.gain.setValueAtTime(0.075, now);
      lg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      lead.connect(lg);
      lg.connect(this.musicGain);
      lead.start(now);
      lead.stop(now + 0.13);
    }
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType, vol: number, delay = 0): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freq), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private noise(dur: number, highpass: number, vol: number, dest?: AudioNode): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpass;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest ?? this.masterGain);
    src.start(now);
  }

  playShot(weapon: WeaponType): void {
    this.unlock();
    if (weapon === 'S') {
      this.tone(420, 140, 0.09, 'square', 0.14);
      this.noise(0.045, 1800, 0.12);
    } else if (weapon === 'L') {
      this.tone(1320, 320, 0.13, 'sawtooth', 0.14);
      this.tone(880, 180, 0.12, 'square', 0.08);
    } else if (weapon === 'F') {
      this.tone(280, 90, 0.12, 'triangle', 0.16);
      this.noise(0.05, 900, 0.1);
    } else if (weapon === 'M') {
      this.tone(360, 110, 0.065, 'square', 0.12);
      this.noise(0.03, 2400, 0.09);
    } else {
      this.tone(480, 160, 0.065, 'square', 0.11);
      this.noise(0.028, 2200, 0.08);
    }
  }

  playEnemyShot(): void {
    this.tone(290, 120, 0.07, 'triangle', 0.075);
  }

  playJump(): void {
    this.unlock();
    this.tone(190, 480, 0.11, 'square', 0.085);
  }

  playHit(): void {
    this.tone(920, 420, 0.045, 'square', 0.07);
  }

  playExplosion(big = false): void {
    this.unlock();
    this.tone(big ? 110 : 145, 30, big ? 0.42 : 0.24, 'sawtooth', big ? 0.26 : 0.17);
    this.noise(big ? 0.4 : 0.22, big ? 220 : 520, big ? 0.34 : 0.22);
  }

  playPickup(): void {
    this.unlock();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, f * 1.03, 0.12, 'square', 0.12, i * 0.045);
    });
  }

  playPlayerDeath(): void {
    this.unlock();
    this.tone(440, 110, 0.45, 'sawtooth', 0.2);
    this.noise(0.32, 420, 0.22);
  }

  playKonami(): void {
    this.unlock();
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
      this.tone(f, f, 0.14, 'square', 0.14, i * 0.06);
    });
  }

  playVictory(): void {
    this.unlock();
    [392.0, 523.25, 659.25, 783.99, 659.25, 1046.5].forEach((f, i) => {
      this.tone(f, f, i === 5 ? 0.48 : 0.15, 'square', 0.15, i * 0.09);
    });
  }
}
