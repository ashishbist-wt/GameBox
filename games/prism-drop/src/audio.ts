// Procedural Web Audio engine: crystalline SFX + reactive synth pulse loop.
const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

const BASS_LINE_NORMAL = [65.41, 65.41, 77.78, 87.31, 65.41, 65.41, 98.0, 87.31];
const BASS_LINE_FEVER = [98.0, 98.0, 116.54, 130.81, 98.0, 130.81, 146.83, 130.81];
const ARP_NOTES = [261.63, 311.13, 392.0, 466.16, 523.25, 392.0, 311.13, 261.63];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private muted = false;
  private musicOn = true;
  private beatTimer = 0;
  private stepIndex = 0;
  private playingMusic = false;
  private musicLevel = 1;
  private feverActive = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.02);
    }
  }

  setMusicOn(on: boolean): void {
    this.musicOn = on;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(on ? 0.24 : 0, this.ctx.currentTime, 0.05);
    }
    if (!on) {
      this.stopBeatLoop();
    } else if (this.playingMusic) {
      this.startBeatLoop();
    }
  }

  setMusicState(active: boolean, level: number, fever: boolean): void {
    this.musicLevel = level;
    this.feverActive = fever;
    if (active === this.playingMusic) return;
    this.playingMusic = active;
    if (active && this.musicOn) {
      this.startBeatLoop();
    } else {
      this.stopBeatLoop();
    }
  }

  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicOn ? 0.24 : 0;
      this.musicGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.playingMusic && this.musicOn && !this.beatTimer) {
      this.startBeatLoop();
    }
  }

  suspend(): void {
    this.stopBeatLoop();
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  private startBeatLoop(): void {
    if (this.beatTimer || !this.ctx || !this.musicOn) return;
    const tick = () => {
      if (!this.playingMusic || !this.musicOn || this.muted || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      this.playBeatStep(this.stepIndex++);
      const bpm = this.feverActive ? 136 : Math.min(132, 102 + (this.musicLevel - 1) * 2.5);
      const stepMs = (60_000 / bpm) / 2; // 8th notes
      this.beatTimer = window.setTimeout(tick, stepMs);
    };
    this.beatTimer = window.setTimeout(tick, 120);
  }

  private stopBeatLoop(): void {
    if (this.beatTimer) {
      clearTimeout(this.beatTimer);
      this.beatTimer = 0;
    }
  }

  private playBeatStep(step: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const barStep = step % 8;

    // Warm punchy kick on 0 and 4 (and 6 during fever)
    if (barStep === 0 || barStep === 4 || (this.feverActive && barStep === 6)) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(this.feverActive ? 145 : 122, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
      g.gain.setValueAtTime(0.38, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.14);
    }

    // Soft glass hat on off-beats
    if (barStep % 2 === 1) {
      this.playNoiseBurst(0.025, 5800, 0.08, this.musicGain);
    }

    // Rolling synth bassline
    const bassFreq = (this.feverActive ? BASS_LINE_FEVER : BASS_LINE_NORMAL)[barStep];
    const bass = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const bg = this.ctx.createGain();
    bass.type = 'triangle';
    bass.frequency.setValueAtTime(bassFreq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.feverActive ? 420 : 280, now);
    bg.gain.setValueAtTime(0.18, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    bass.connect(filter);
    filter.connect(bg);
    bg.connect(this.musicGain);
    bass.start(now);
    bass.stop(now + 0.17);

    // Subtle shimmer arpeggio at higher levels or during Overdrive
    if (this.feverActive || this.musicLevel >= 3) {
      const arpFreq = ARP_NOTES[step % ARP_NOTES.length] * (this.feverActive ? 1.5 : 1);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(arpFreq, now);
      g.gain.setValueAtTime(this.feverActive ? 0.085 : 0.045, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.15);
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    endFreq?: number,
  ): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoiseBurst(duration: number, filterFreq: number, volume: number, dest?: AudioNode): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buf = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest ?? this.masterGain);
    src.start(now);
  }

  playMove(): void {
    this.unlock();
    this.playTone(420, 0.032, 'triangle', 0.09, 0, 360);
  }

  playRotate(): void {
    this.unlock();
    this.playTone(540, 0.055, 'sine', 0.12, 0, 740);
  }

  playHold(): void {
    this.unlock();
    this.playTone(360, 0.06, 'triangle', 0.12, 0, 520);
    this.playTone(540, 0.07, 'sine', 0.09, 0.03, 660);
  }

  playSoftDrop(): void {
    this.unlock();
    this.playTone(210, 0.028, 'sine', 0.05, 0, 175);
  }

  playLock(): void {
    this.unlock();
    this.playTone(170, 0.06, 'triangle', 0.15, 0, 88);
  }

  playHardDrop(distance: number): void {
    this.unlock();
    const punch = Math.min(1, 0.55 + distance * 0.03);
    this.playTone(165, 0.11, 'triangle', 0.28 * punch, 0, 48);
    this.playNoiseBurst(0.05, 900, 0.12 * punch);
  }

  playLineClear(count: number, combo: number, isTSpin: boolean): void {
    this.unlock();
    const baseIdx = Math.min(PENTATONIC.length - 4, Math.max(0, combo));
    if (count >= 4 || isTSpin) {
      // Soaring prism chord
      const notes = [0, 2, 4, 6];
      notes.forEach((off, i) => {
        const f = PENTATONIC[Math.min(PENTATONIC.length - 1, baseIdx + off)] * (count >= 4 ? 1 : 1.12);
        this.playTone(f, 0.34, 'triangle', 0.16, i * 0.042, f * 1.015);
        this.playTone(f * 2, 0.22, 'sine', 0.06, i * 0.042);
      });
      this.playNoiseBurst(0.14, 2400, 0.11);
    } else {
      for (let i = 0; i < count + 1; i++) {
        const f = PENTATONIC[Math.min(PENTATONIC.length - 1, baseIdx + i)];
        this.playTone(f, 0.16, 'sine', 0.14, i * 0.036);
      }
      this.playNoiseBurst(0.07, 3200, 0.06);
    }
  }

  playAllClear(): void {
    this.unlock();
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this.playTone(f, 0.42, 'triangle', 0.16, i * 0.055);
      this.playTone(f * 0.5, 0.38, 'sine', 0.1, i * 0.055);
    });
  }

  playGemBlast(): void {
    this.unlock();
    this.playTone(130, 0.28, 'sawtooth', 0.18, 0, 34);
    this.playNoiseBurst(0.24, 480, 0.22);
    this.playTone(620, 0.18, 'sine', 0.1, 0.04, 180);
  }

  playGemLaser(): void {
    this.unlock();
    this.playTone(1180, 0.22, 'sawtooth', 0.13, 0, 260);
    this.playTone(760, 0.18, 'sine', 0.11, 0.02, 1600);
  }

  playGemWild(): void {
    this.unlock();
    [587.33, 880, 1174.66].forEach((f, i) => {
      this.playTone(f, 0.24, 'sine', 0.13, i * 0.03);
    });
  }

  playOverdriveStart(isSave = false): void {
    this.unlock();
    this.playTone(95, 0.42, 'sawtooth', 0.2, 0, isSave ? 220 : 180);
    [261.63, 392.0, 523.25, 783.99].forEach((f, i) => {
      this.playTone(f, 0.45, 'triangle', 0.15, 0.04 + i * 0.045);
    });
    if (isSave) {
      this.playNoiseBurst(0.26, 700, 0.2);
    }
  }

  playOverdriveEnd(): void {
    this.unlock();
    this.playTone(520, 0.22, 'sine', 0.11, 0, 220);
  }

  playLevelUp(): void {
    this.unlock();
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      this.playTone(f, 0.22, 'triangle', 0.12, i * 0.045);
    });
  }

  playCountdown(go: boolean): void {
    this.unlock();
    if (go) {
      this.playTone(783.99, 0.22, 'triangle', 0.18, 0);
      this.playTone(1046.5, 0.26, 'sine', 0.14, 0.03);
    } else {
      this.playTone(440, 0.1, 'sine', 0.13, 0);
    }
  }

  playGameOver(win = false): void {
    this.unlock();
    if (win) {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.playTone(f, 0.36, 'triangle', 0.16, i * 0.08);
      });
    } else {
      [330, 293.66, 261.63, 196].forEach((f, i) => {
        this.playTone(f, 0.24, 'triangle', 0.14, i * 0.09);
      });
    }
  }
}
