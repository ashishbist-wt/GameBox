// Synthesized Web Audio sound effects + playful character voices (Chacha, Sheru & Kheera Chor)

const CHACHA_LINES = {
  alert: [
    'Oye! Kheera chor! Pakdo!',
    'Arre ruk ja badmash!',
    'Mera kheera chhod!',
    'Bhaag mat! Aaj nahi chhodunga!',
  ],
  suspicious: [
    'Kaun hai wahan?',
    'Arre, koi aaya kya?',
    'Hmm? Kya awaaz thi?',
  ],
  bonk: [
    'Le chappal!',
    'Ab dekh!',
    'Pakad liya!',
  ],
  giveUp: [
    'Bhaag gaya...',
    'Phir aaya toh dekhunga!',
  ],
};

const CHOR_LINES = {
  gold: ['Shahi kheera! Jackpot!', 'Oho! Sone ka kheera!'],
  win: ['Tata Chacha!', 'Kheera mil gaya!'],
};

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noiseBuffer = null;
    this.beatTimer = 0;
    this.beatStep = 0;

    // Web Speech API state for character voices
    this.speech = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
    this.voices = [];
    this.lastVoiceTime = 0;
    this.lastLine = '';
    this.snoreTimer = 2.5;
    if (this.speech) {
      this._loadVoices();
      if (this.speech.onvoiceschanged !== undefined) {
        this.speech.onvoiceschanged = () => this._loadVoices();
      }
    }
  }

  _loadVoices() {
    if (!this.speech) return;
    try {
      this.voices = this.speech.getVoices() || [];
    } catch {
      this.voices = [];
    }
  }

  _pickVoice(preferHindi = true) {
    if (!this.voices.length) this._loadVoices();
    if (!this.voices.length) return null;
    if (preferHindi) {
      const hi = this.voices.find((v) => /^hi(-|_|$)/i.test(v.lang));
      if (hi) return hi;
    }
    const enIn = this.voices.find((v) => /^en-IN/i.test(v.lang));
    if (enIn) return enIn;
    const en = this.voices.find((v) => /^en/i.test(v.lang));
    return en || this.voices[0];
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
    if (this.speech && !this.voices.length) {
      this._loadVoices();
    }
  }

  stopVoices() {
    if (this.speech) {
      try {
        this.speech.cancel();
      } catch {
        // ignore speech cancel errors
      }
    }
  }

  setMuted(mute) {
    this.muted = mute;
    if (mute) this.stopVoices();
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(mute ? 0 : 0.42, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _speak(text, { pitch = 1, rate = 1, volume = 0.9, minGapMs = 1500, priority = false } = {}) {
    if (this.muted || !this.speech) return;
    const now = performance.now();
    if (!priority && now - this.lastVoiceTime < minGapMs) return;
    if (!text) return;
    this.lastVoiceTime = now;
    this.lastLine = text;

    try {
      if (priority || this.speech.speaking) {
        this.speech.cancel();
      }
      const u = new SpeechSynthesisUtterance(text);
      const voice = this._pickVoice(true);
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang;
      } else {
        u.lang = 'en-IN';
      }
      u.pitch = pitch;
      u.rate = rate;
      u.volume = volume;
      this.speech.speak(u);
    } catch {
      // gracefully ignore browsers that block speechSynthesis
    }
  }

  // ---------- Character Voice Methods ----------
  sayChacha(mood = 'alert', isTauji = false) {
    const list = CHACHA_LINES[mood] || CHACHA_LINES.alert;
    const line = pickRandom(list);
    // Tauji sounds slightly deeper & grumpier than Chacha!
    const pitch = isTauji ? 0.62 : 0.74;
    const rate = mood === 'alert' ? 1.18 : mood === 'bonk' ? 1.24 : 1.02;
    this._speak(line, {
      pitch,
      rate,
      volume: 0.95,
      minGapMs: mood === 'bonk' ? 900 : mood === 'alert' ? 2200 : 2800,
      priority: mood === 'bonk' || mood === 'alert',
    });
  }

  sayChor(event = 'gold') {
    const list = CHOR_LINES[event];
    if (!list) return;
    this._speak(pickRandom(list), {
      pitch: 1.38,
      rate: 1.16,
      volume: 0.85,
      minGapMs: 1400,
      priority: event === 'win',
    });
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

    if (isGolden) {
      this.sayChor('gold');
    }
  }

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

  // Curious "?" grunt + optional Chacha line
  playSuspicious(guardName = '') {
    if (this._ready()) {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, t);
      osc.frequency.exponentialRampToValueAtTime(480, t + 0.15);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.22);
    }
    if (guardName) {
      this.sayChacha('suspicious', guardName === 'Tauji');
    }
  }

  // Chacha spots you! Comedy whistle + gruff spoken shout
  playAlert(guardName = 'Chacha') {
    if (this._ready()) {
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
      g.gain.linearRampToValueAtTime(0.2, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(f).connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.36);
    }
    this.sayChacha('alert', guardName === 'Tauji');
  }

  // Expressive desi dog vocalizations (double bark / single curious woof / growl)
  playBark(style = 'chase') {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;

    if (style === 'curious') {
      // Curious rising "woof?"
      const osc = this.ctx.createOscillator();
      const f = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, t);
      osc.frequency.exponentialRampToValueAtTime(360, t + 0.09);
      osc.frequency.exponentialRampToValueAtTime(290, t + 0.16);
      f.type = 'bandpass';
      f.frequency.value = 620;
      f.Q.value = 2.2;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.2, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(f).connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.19);
      return;
    }

    // Layered double bark "BHAU-BHAU!" with raspy breath noise
    const offsets = style === 'wake' ? [0, 0.15, 0.34] : [0, 0.17];
    offsets.forEach((offset, idx) => {
      const st = t + offset;
      const osc = this.ctx.createOscillator();
      const f = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const base = idx % 2 === 0 ? 290 : 250;
      osc.frequency.setValueAtTime(base, st);
      osc.frequency.exponentialRampToValueAtTime(base * 1.9, st + 0.035);
      osc.frequency.exponentialRampToValueAtTime(135, st + 0.125);
      f.type = 'bandpass';
      f.frequency.setValueAtTime(760, st);
      f.frequency.exponentialRampToValueAtTime(480, st + 0.12);
      f.Q.value = 2.1;
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.32, st + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.14);
      osc.connect(f).connect(g).connect(this.master);
      osc.start(st);
      osc.stop(st + 0.15);

      // Breath rasp for realistic cartoony bark texture
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.value = 950;
      nf.Q.value = 1.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, st);
      ng.gain.linearRampToValueAtTime(0.14, st + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.001, st + 0.11);
      n.connect(nf).connect(ng).connect(this.master);
      n.start(st);
      n.stop(st + 0.12);
    });
  }

  playDogGrowl() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(105, t);
    lfo.frequency.value = 24;
    lfoGain.gain.value = 18;
    lfo.connect(lfoGain).connect(osc.frequency);
    f.type = 'lowpass';
    f.frequency.value = 420;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.26, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    osc.connect(f).connect(g).connect(this.master);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 0.35);
    lfo.stop(t + 0.35);
  }

  playDogSnore() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(220, t);
    f.frequency.exponentialRampToValueAtTime(150, t + 0.45);
    f.Q.value = 3.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.045, t + 0.16);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    n.connect(f).connect(g).connect(this.master);
    n.start(t);
    n.stop(t + 0.5);
  }

  // Comical Chappal bonk / dog chomp!
  playBonk(sourceName = 'Chacha') {
    if (this._ready()) {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(240, t);
      osc.frequency.exponentialRampToValueAtTime(75, t + 0.18);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.24);

      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1200;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.36, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      n.connect(f).connect(ng).connect(this.master);
      n.start(t);
      n.stop(t + 0.1);
    }

    if (sourceName === 'Sheru') {
      this.playDogGrowl();
      this.playBark('chase');
    } else {
      this.sayChacha('bonk', sourceName === 'Tauji');
    }
  }

  playWin() {
    if (this._ready()) {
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
    this.sayChor('win');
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

  // Subtle tabla/dholak sneaky groove + occasional gentle Sheru snore when sleeping
  updatePulse(dt, active, isChased, hasSleepingDog = false) {
    if (!this._ready() || !active) return;

    if (hasSleepingDog && !isChased) {
      this.snoreTimer -= dt;
      if (this.snoreTimer <= 0) {
        this.snoreTimer = 3.2 + Math.random() * 1.4;
        this.playDogSnore();
      }
    }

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
