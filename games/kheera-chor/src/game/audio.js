// Option C Voice Engine: Zero robotic TTS!
// Expressive Animal-Crossing/Banjo-style pitched syllable babble + upgraded Sheru barks + audio bus ducking.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.voiceGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.muted = false;
    this.noiseBuffer = null;
    this.beatTimer = 0;
    this.beatStep = 0;
    this.snoreTimer = 2.6;
    this.lastVoiceTime = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.46;
      this.master.connect(this.ctx.destination);

      this.voiceGain = this.ctx.createGain();
      this.voiceGain.gain.value = 0.92;
      this.voiceGain.connect(this.master);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.master);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.72;
      this.musicGain.connect(this.master);

      this.noiseBuffer = this._createNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  stopVoices() {
    // Stylized blips are short one-shots; nothing queued to cancel!
  }

  setMuted(mute) {
    this.muted = mute;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(mute ? 0 : 0.46, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _duckMusic(duration = 0.42) {
    if (!this.musicGain || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(t);
    this.musicGain.gain.setTargetAtTime(0.3, t, 0.03);
    this.musicGain.gain.setTargetAtTime(0.72, t + duration, 0.16);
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

  // Expressive stylized syllable chatter (Banjo-Kazooie / Animal Crossing feel!)
  _playSyllables(pattern, { wave = 'triangle', formant = 700, q = 2.4, gainPeak = 0.24, minGapMs = 550 } = {}) {
    if (!this._ready()) return;
    const now = performance.now();
    if (now - this.lastVoiceTime < minGapMs) return;
    this.lastVoiceTime = now;
    this._duckMusic(pattern.length * 0.1 + 0.18);

    const t0 = this.ctx.currentTime;
    let cursor = t0;

    pattern.forEach((step) => {
      const dur = step.d || 0.085;
      const f1 = step.f;
      const f2 = step.to || f1 * 1.08;

      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = wave;
      osc.frequency.setValueAtTime(f1, cursor);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), cursor + dur * 0.88);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(formant * (step.vowel || 1), cursor);
      filter.Q.value = q;

      g.gain.setValueAtTime(0.001, cursor);
      g.gain.linearRampToValueAtTime(gainPeak * (step.vol || 1), cursor + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, cursor + dur);

      osc.connect(filter).connect(g).connect(this.voiceGain);
      osc.start(cursor);
      osc.stop(cursor + dur + 0.015);

      cursor += dur + (step.gap || 0.024);
    });
  }

  // ---------- Character Voice Methods (Option C) ----------
  sayChacha(mood = 'alert', isTauji = false) {
    const scale = isTauji ? 0.78 : 1.0;
    const formant = isTauji ? 520 : 690;

    if (mood === 'alert') {
      // Punchy scolding shout: "OYE! RUK JA!"
      this._playSyllables(
        [
          { f: 185 * scale, to: 295 * scale, d: 0.1, vowel: 1.25, gap: 0.05 },
          { f: 245 * scale, to: 210 * scale, d: 0.075, vowel: 0.9 },
          { f: 265 * scale, to: 185 * scale, d: 0.11, vowel: 1.1 },
          { f: 220 * scale, to: 310 * scale, d: 0.09, vowel: 1.3 },
        ],
        { wave: 'sawtooth', formant, q: 1.8, gainPeak: 0.34, minGapMs: 700 }
      );
    } else if (mood === 'suspicious') {
      // Rising quizzical mumble: "Hmm? Kaun?"
      this._playSyllables(
        [
          { f: 165 * scale, to: 195 * scale, d: 0.12, vowel: 0.72, vol: 0.78, gap: 0.06 },
          { f: 180 * scale, to: 268 * scale, d: 0.13, vowel: 1.12, vol: 0.9 },
        ],
        { wave: 'triangle', formant, q: 2.2, gainPeak: 0.28, minGapMs: 900 }
      );
    } else if (mood === 'bonk') {
      // Gruff triumphant bark: "LE!"
      this._playSyllables(
        [
          { f: 215 * scale, to: 155 * scale, d: 0.085, vowel: 1.2 },
          { f: 280 * scale, to: 140 * scale, d: 0.12, vowel: 0.85 },
        ],
        { wave: 'sawtooth', formant, q: 1.6, gainPeak: 0.36, minGapMs: 400 }
      );
    } else {
      // Grumpy give-up sigh: "Hmph..."
      this._playSyllables(
        [
          { f: 190 * scale, to: 145 * scale, d: 0.11, vowel: 0.8, vol: 0.7 },
          { f: 150 * scale, to: 108 * scale, d: 0.16, vowel: 0.65, vol: 0.65 },
        ],
        { wave: 'triangle', formant, q: 2.4, gainPeak: 0.22, minGapMs: 1200 }
      );
    }
  }

  sayChor(event = 'pluck') {
    if (event === 'gold') {
      // Excited cheerful sparkle giggle!
      this._playSyllables(
        [
          { f: 520, to: 680, d: 0.065, vowel: 1.1 },
          { f: 660, to: 820, d: 0.065, vowel: 1.3 },
          { f: 780, to: 1020, d: 0.11, vowel: 1.4 },
        ],
        { wave: 'triangle', formant: 1350, q: 2.0, gainPeak: 0.24, minGapMs: 350 }
      );
    } else if (event === 'mirchi') {
      // Spicy yelp: "EE-YAAAH!"
      this._playSyllables(
        [
          { f: 600, to: 920, d: 0.07, vowel: 1.4 },
          { f: 880, to: 1180, d: 0.12, vowel: 1.6 },
          { f: 720, to: 960, d: 0.08, vowel: 1.2 },
        ],
        { wave: 'square', formant: 1500, q: 2.2, gainPeak: 0.18, minGapMs: 300 }
      );
    } else if (event === 'win') {
      // Cheeky victory chuckle: "He-he-he!"
      this._playSyllables(
        [
          { f: 540, to: 640, d: 0.07, vowel: 1.2 },
          { f: 640, to: 760, d: 0.07, vowel: 1.25 },
          { f: 760, to: 940, d: 0.13, vowel: 1.35 },
        ],
        { wave: 'triangle', formant: 1300, q: 2.0, gainPeak: 0.26, minGapMs: 250 }
      );
    } else if (event === 'ouch') {
      // Funny little "Aiyoo!"
      this._playSyllables(
        [
          { f: 580, to: 420, d: 0.08, vowel: 1.15 },
          { f: 430, to: 260, d: 0.11, vowel: 0.85 },
        ],
        { wave: 'triangle', formant: 1120, q: 2.0, gainPeak: 0.24, minGapMs: 300 }
      );
    } else {
      // Subtle mischievous "heh!"
      this._playSyllables(
        [{ f: 490, to: 620, d: 0.06, vowel: 1.15, vol: 0.68 }],
        { wave: 'triangle', formant: 1200, q: 2.2, gainPeak: 0.16, minGapMs: 900 }
      );
    }
  }

  // ---------- SFX ----------
  playPluck(type = 'kheera') {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const isGolden = type === 'golden';
    const isMirchi = type === 'mirchi';

    // Crunchy snap / juicy pop (pitched slightly by veggie type!)
    const snapFreq =
      type === 'tamatar'
        ? 980
        : type === 'baingan'
          ? 1250
          : type === 'gajar' || type === 'muli'
            ? 2400
            : type === 'mirchi'
              ? 2800
              : 1900;

    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(snapFreq, t);
    filter.frequency.exponentialRampToValueAtTime(snapFreq * 1.6, t + 0.06);
    filter.Q.value = type === 'tamatar' ? 0.9 : 1.7;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.32, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    n.connect(filter).connect(ng).connect(this.sfxGain);
    n.start(t);
    n.stop(t + 0.1);

    const chordMap = {
      tamatar: [392, 523.25],
      kheera: [440, 622],
      gajar: [493.88, 659.25],
      muli: [523.25, 698.46],
      baingan: [349.23, 523.25, 659.25],
      mirchi: [587.33, 783.99, 1046.5],
      golden: [523.25, 659.25, 783.99, 1046.5],
    };
    const notes = chordMap[type] || chordMap.kheera;

    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = isGolden || isMirchi ? 'triangle' : 'sine';
      const st = t + i * 0.052;
      osc.frequency.setValueAtTime(freq, st);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, st + 0.08);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(isGolden ? 0.24 : 0.19, st + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, st + (isGolden ? 0.34 : 0.17));
      osc.connect(g).connect(this.sfxGain);
      osc.start(st);
      osc.stop(st + (isGolden ? 0.36 : 0.19));
    });

    if (isGolden) this.sayChor('gold');
    else if (isMirchi) this.sayChor('mirchi');
    else if (Math.random() < 0.45) this.sayChor('pluck');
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
      osc.connect(g).connect(this.sfxGain);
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
    osc.connect(g).connect(this.sfxGain);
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
    n.connect(filter).connect(g).connect(this.sfxGain);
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
    n.connect(f).connect(g).connect(this.sfxGain);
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
    osc.connect(g).connect(this.sfxGain);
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
      osc.connect(g).connect(this.sfxGain);
      osc.start(t + offset);
      osc.stop(t + offset + 0.06);
    });
  }

  playSuspicious(guardName = '') {
    if (!this._ready()) return;
    if (guardName) {
      this.sayChacha('suspicious', guardName === 'Tauji');
    } else {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, t);
      osc.frequency.exponentialRampToValueAtTime(480, t + 0.15);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.22);
    }
  }

  playAlert(guardName = 'Chacha') {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1800;
    osc.frequency.setValueAtTime(360, t);
    osc.frequency.exponentialRampToValueAtTime(790, t + 0.08);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.2);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(f).connect(g).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.28);

    this.sayChacha('alert', guardName === 'Tauji');
  }

  // Rich multi-formant desi dog vocalizations (chest thump + dual vowel formants + breath rasp)
  _synthSingleBark(startTime, { baseFreq = 260, intensity = 1.0, duration = 0.145, rising = false } = {}) {
    const st = startTime;
    const dur = duration;

    // 1. Vocal cords (sawtooth routed into two parallel mouth/throat formant filters)
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    if (rising) {
      osc.frequency.setValueAtTime(baseFreq * 0.85, st);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.65, st + dur * 0.45);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.15, st + dur);
    } else {
      osc.frequency.setValueAtTime(baseFreq * 1.15, st);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 2.05, st + 0.028);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.56, st + dur);
    }

    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(rising ? 520 : 620, st);
    f1.frequency.exponentialRampToValueAtTime(rising ? 780 : 390, st + dur);
    f1.Q.value = 2.6;

    const f2 = this.ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(rising ? 1150 : 1420, st);
    f2.frequency.exponentialRampToValueAtTime(rising ? 1480 : 880, st + dur);
    f2.Q.value = 3.2;

    const g1 = this.ctx.createGain();
    g1.gain.setValueAtTime(0.001, st);
    g1.gain.linearRampToValueAtTime(0.36 * intensity, st + 0.015);
    g1.gain.exponentialRampToValueAtTime(0.001, st + dur);

    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.001, st);
    g2.gain.linearRampToValueAtTime(0.2 * intensity, st + 0.018);
    g2.gain.exponentialRampToValueAtTime(0.001, st + dur * 0.9);

    osc.connect(f1).connect(g1).connect(this.voiceGain);
    osc.connect(f2).connect(g2).connect(this.voiceGain);
    osc.start(st);
    osc.stop(st + dur + 0.02);

    // 2. Low chest thump for real "BHAU" punch
    const chest = this.ctx.createOscillator();
    chest.type = 'triangle';
    chest.frequency.setValueAtTime(165, st);
    chest.frequency.exponentialRampToValueAtTime(68, st + 0.09);
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.001, st);
    cg.gain.linearRampToValueAtTime(0.3 * intensity, st + 0.01);
    cg.gain.exponentialRampToValueAtTime(0.001, st + 0.11);
    chest.connect(cg).connect(this.voiceGain);
    chest.start(st);
    chest.stop(st + 0.12);

    // 3. Attack & release breath rasp ("R-R-RUFF!")
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const nf = this.ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.setValueAtTime(1180, st);
    nf.frequency.exponentialRampToValueAtTime(620, st + dur * 0.9);
    nf.Q.value = 1.5;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.001, st);
    ng.gain.linearRampToValueAtTime(0.24 * intensity, st + 0.014);
    ng.gain.exponentialRampToValueAtTime(0.001, st + dur * 0.95);
    n.connect(nf).connect(ng).connect(this.voiceGain);
    n.start(st);
    n.stop(st + dur + 0.01);
  }

  playBark(style = 'chase') {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    this._duckMusic(style === 'wake' ? 0.6 : 0.38);

    if (style === 'curious') {
      this._synthSingleBark(t, {
        baseFreq: 215 + (Math.random() - 0.5) * 20,
        intensity: 0.72,
        duration: 0.17,
        rising: true,
      });
      return;
    }

    if (style === 'wake') {
      // Loud startled triple-bark: "BHAU! BHAU! BHAU!"
      const hits = [
        { off: 0, freq: 278, inten: 1.05, dur: 0.145 },
        { off: 0.175, freq: 252, inten: 1.15, dur: 0.155 },
        { off: 0.365, freq: 292, inten: 0.95, dur: 0.14 },
      ];
      hits.forEach((h) => {
        this._synthSingleBark(t + h.off, {
          baseFreq: h.freq + (Math.random() - 0.5) * 24,
          intensity: h.inten,
          duration: h.dur,
        });
      });
      return;
    }

    // Punchy energetic chase double-bark
    const hits = [
      { off: 0, freq: 268, inten: 1.0, dur: 0.14 },
      { off: 0.19, freq: 238, inten: 0.92, dur: 0.13 },
    ];
    hits.forEach((h) => {
      this._synthSingleBark(t + h.off, {
        baseFreq: h.freq + (Math.random() - 0.5) * 28,
        intensity: h.inten,
        duration: h.dur,
      });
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
    osc.frequency.setValueAtTime(108, t);
    lfo.frequency.value = 25;
    lfoGain.gain.value = 19;
    lfo.connect(lfoGain).connect(osc.frequency);
    f.type = 'lowpass';
    f.frequency.value = 440;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    osc.connect(f).connect(g).connect(this.voiceGain);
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
    f.frequency.exponentialRampToValueAtTime(145, t + 0.45);
    f.Q.value = 3.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.055, t + 0.16);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    n.connect(f).connect(g).connect(this.voiceGain);
    n.start(t);
    n.stop(t + 0.5);
  }

  playBonk(sourceName = 'Chacha') {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.18);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g).connect(this.sfxGain);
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
    n.connect(f).connect(ng).connect(this.sfxGain);
    n.start(t);
    n.stop(t + 0.1);

    if (sourceName === 'Sheru') {
      this.playDogGrowl();
      this.playBark('chase');
    } else {
      this.sayChacha('bonk', sourceName === 'Tauji');
    }
    setTimeout(() => this.sayChor('ouch'), 160);
  }

  playTrip(hasScatter = false) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    // Funny upward-then-downward slip whistle
    const slip = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    slip.type = 'triangle';
    slip.frequency.setValueAtTime(320, t);
    slip.frequency.exponentialRampToValueAtTime(860, t + 0.09);
    slip.frequency.exponentialRampToValueAtTime(140, t + 0.24);
    sg.gain.setValueAtTime(0.001, t);
    sg.gain.linearRampToValueAtTime(0.18, t + 0.02);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    slip.connect(sg).connect(this.sfxGain);
    slip.start(t);
    slip.stop(t + 0.28);

    // Comic "DHAPP!" body thud onto the dirt
    const thud = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(150, t + 0.12);
    thud.frequency.exponentialRampToValueAtTime(42, t + 0.34);
    tg.gain.setValueAtTime(0.001, t + 0.12);
    tg.gain.linearRampToValueAtTime(0.32, t + 0.14);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    thud.connect(tg).connect(this.sfxGain);
    thud.start(t + 0.12);
    thud.stop(t + 0.38);

    // Scatter pop clicks for tumbling sabjis!
    if (hasScatter) {
      [0.16, 0.23, 0.31, 0.39].forEach((off, i) => {
        const pop = this.ctx.createOscillator();
        const pg = this.ctx.createGain();
        pop.type = 'sine';
        pop.frequency.setValueAtTime(420 + i * 70, t + off);
        pop.frequency.exponentialRampToValueAtTime(210, t + off + 0.07);
        pg.gain.setValueAtTime(0.11, t + off);
        pg.gain.exponentialRampToValueAtTime(0.001, t + off + 0.08);
        pop.connect(pg).connect(this.sfxGain);
        pop.start(t + off);
        pop.stop(t + off + 0.09);
      });
    }
    setTimeout(() => this.sayChor('ouch'), 180);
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
      osc.connect(g).connect(this.sfxGain);
      osc.start(cur);
      osc.stop(cur + m.d + 0.02);
      cur += m.d * 0.92;
    });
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
      osc.connect(filt).connect(g).connect(this.sfxGain);
      osc.start(st);
      osc.stop(st + 0.3);
    });
  }

  updatePulse(dt, active, isChased, hasSleepingDog = false) {
    if (!this._ready() || !active) return;

    if (hasSleepingDog && !isChased) {
      this.snoreTimer -= dt;
      if (this.snoreTimer <= 0) {
        this.snoreTimer = 3.4 + Math.random() * 1.4;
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
    g.gain.setValueAtTime(isChased ? 0.14 : 0.055, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g).connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }
}
