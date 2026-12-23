// Synthesized Web Audio sound effects & playful stealth pulse (zero external audio files needed)

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noiseBuffer = null;
    this.beatTimer = 0;
    this.beatStep = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.42;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this._createNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(mute) {
    this.muted = mute;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(mute ? 0 : 0.42, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _createNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 1.2;
    const buffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  _ready() {
    return this.ctx && this.master && !this.muted && this.ctx.state === 'running';
  }

  // Juicy cucumber pluck crunch + cheerful pop
  playPluck(isGolden = false) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;

    // Crunchy snap (filtered noise)
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, t);
    filter.frequency.exponentialRampToValueAtTime(3400, t + 0.06);
    filter.Q.value = 1.6;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.32, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    n.connect(filter).connect(ng).connect(this.master);
    n.start(t);
    n.stop(t + 0.1);

    // Popping note
    const notes = isGolden ? [523.25, 659.25, 783.99, 1046.5] : [440, 622];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = isGolden ? 'triangle' : 'sine';
      const st = t + i * 0.055;
      osc.frequency.setValueAtTime(freq, st);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, st + 0.08);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(isGolden ? 0.24 : 0.2, st + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, st + (isGolden ? 0.34 : 0.16));
      osc.connect(g).connect(this.master);
      osc.start(st);
      osc.stop(st + (isGolden ? 0.36 : 0.18));
    });
  }

  // Gate unlocked chime
  playGateOpen() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const seq = [392, 493.88, 587.33, 783.99];
    seq.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const st = t + i * 0.09;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.24, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.42);
      osc.connect(g).connect(this.master);
      osc.start(st);
      osc.stop(st + 0.45);
    });
  }

  playStep(sneak = false) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = sneak ? 145 : 105;
    osc.frequency.setValueAtTime(base + Math.random() * 25, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.055);
    g.gain.setValueAtTime(sneak ? 0.05 : 0.095, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  playLeafCrunch() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    n.connect(filter).connect(g).connect(this.master);
    n.start(t);
    n.stop(t + 0.15);
  }

  playDash() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(450, t);
    f.frequency.exponentialRampToValueAtTime(1600, t + 0.1);
    f.frequency.exponentialRampToValueAtTime(300, t + 0.22);
    f.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    n.connect(f).connect(g).connect(this.master);
    n.start(t);
    n.stop(t + 0.25);
  }

  playPebbleThrow() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.08);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  playPebbleLand() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [0, 0.09].forEach((offset, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(i === 0 ? 1320 : 1080, t + offset);
      osc.frequency.exponentialRampToValueAtTime(620, t + offset + 0.045);
      g.gain.setValueAtTime(i === 0 ? 0.2 : 0.11, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.055);
      osc.connect(g).connect(this.master);
      osc.start(t + offset);
      osc.stop(t + offset + 0.06);
    });
  }

  // Curious "?" sound
  playSuspicious() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(290, t);
    osc.frequency.exponentialRampToValueAtTime(490, t + 0.16);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  // Chacha spots you! Comedy "OYE!" whistle + sting
  playAlert() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1800;
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(760, t + 0.09);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.22);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.24, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    osc.connect(f).connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.36);
  }

  // Sheru barking!
  playBark() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [0, 0.16].forEach((offset) => {
      const osc = this.ctx.createOscillator();
      const f = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(260, t + offset);
      osc.frequency.exponentialRampToValueAtTime(480, t + offset + 0.04);
      osc.frequency.exponentialRampToValueAtTime(140, t + offset + 0.12);
      f.type = 'bandpass';
      f.frequency.value = 680;
      f.Q.value = 2.0;
      g.gain.setValueAtTime(0.001, t + offset);
      g.gain.linearRampToValueAtTime(0.32, t + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.13);
      osc.connect(f).connect(g).connect(this.master);
      osc.start(t + offset);
      osc.stop(t + offset + 0.14);
    });
  }

  // Comical Chappal bonk!
  playBonk() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.18);
    g.gain.setValueAtTime(0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.24);

    // Slap snap
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1200;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.38, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    n.connect(f).connect(ng).connect(this.master);
    n.start(t);
    n.stop(t + 0.1);
  }

  playWin() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const melody = [
      { f: 523.25, d: 0.11 },
      { f: 659.25, d: 0.11 },
      { f: 783.99, d: 0.12 },
      { f: 1046.5, d: 0.36 },
      { f: 783.99, d: 0.12 },
      { f: 1046.5, d: 0.5 },
    ];
    let cur = t;
    melody.forEach((m) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(m.f, cur);
      g.gain.setValueAtTime(0.001, cur);
      g.gain.linearRampToValueAtTime(0.24, cur + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, cur + m.d);
      osc.connect(g).connect(this.master);
      osc.start(cur);
      osc.stop(cur + m.d + 0.02);
      cur += m.d * 0.92;
    });
  }

  playLose() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 900;
      const st = t + i * 0.16;
      osc.frequency.setValueAtTime(f, st);
      osc.frequency.exponentialRampToValueAtTime(f * 0.94, st + 0.18);
      g.gain.setValueAtTime(0.16, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.28);
      osc.connect(filt).connect(g).connect(this.master);
      osc.start(st);
      osc.stop(st + 0.3);
    });
  }

  // Subtle tabla/dholak sneaky groove that accelerates during a chase
  updatePulse(dt, active, isChased) {
    if (!this._ready() || !active) return;
    const interval = isChased ? 0.2 : 0.44;
    this.beatTimer += dt;
    if (this.beatTimer < interval) return;
    this.beatTimer = 0;
    const t = this.ctx.currentTime;
    const pattern = isChased ? [130, 196, 130, 220, 165, 196] : [98, 0, 146, 0, 110, 0];
    const freq = pattern[this.beatStep % pattern.length];
    this.beatStep++;
    if (!freq) return;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.62, t + 0.12);
    g.gain.setValueAtTime(isChased ? 0.12 : 0.042, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.15);
  }
}
