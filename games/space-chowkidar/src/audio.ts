// Procedural Web Audio sound engine for Space Chowkidar.
let ctx: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;
let steamGain: GainNode | null = null;
let steamFilter: BiquadFilterNode | null = null;
let muted = false;

function ensure(): AudioContext | null {
  if (muted) return null;
  if (!ctx) {
    ctx = new AudioContext();
    const len = ctx.sampleRate * 1.5;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function setMuted(m: boolean): void {
  muted = m;
  if (muted && steamGain && ctx) {
    steamGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
  }
}

export function isMuted(): boolean {
  return muted;
}

export function unlockAudio(): void {
  ensure();
}

export function beep(freq: number, dur = 0.08, type: OscillatorType = 'square', vol = 0.05): void {
  const c = ensure();
  if (!c) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  osc.connect(gain).connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + dur);
}

export function updateSteam(level: number): void {
  if (muted) return;
  if (level <= 0.02) {
    if (steamGain && ctx) steamGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    return;
  }
  const c = ensure();
  if (!c || !noiseBuf) return;
  if (!steamGain || !steamFilter) {
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    steamFilter = c.createBiquadFilter();
    steamFilter.type = 'bandpass';
    steamFilter.Q.value = 2.4;
    steamGain = c.createGain();
    steamGain.gain.value = 0;
    src.connect(steamFilter).connect(steamGain).connect(c.destination);
    src.start();
  }
  const clamped = Math.min(1, level);
  steamFilter.frequency.setTargetAtTime(900 + clamped * 2400, c.currentTime, 0.05);
  steamGain.gain.setTargetAtTime(0.015 + clamped * 0.045, c.currentTime, 0.05);
}

function noiseBurst(dur: number, freq: number, q: number, vol: number): void {
  const c = ensure();
  if (!c || !noiseBuf) return;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  const gain = c.createGain();
  gain.gain.setValueAtTime(vol, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  src.connect(filter).connect(gain).connect(c.destination);
  src.start();
  src.stop(c.currentTime + dur);
}

export function sfxShot(comboMult = 1): void {
  const c = ensure();
  if (!c) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'triangle';
  const base = 360 + Math.min(comboMult, 6) * 20;
  osc.frequency.setValueAtTime(base, c.currentTime);
  osc.frequency.exponentialRampToValueAtTime(140, c.currentTime + 0.08);
  gain.gain.setValueAtTime(0.08, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.09);
  osc.connect(gain).connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + 0.09);
}

export function sfxWhistle(perfect = false): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  if (perfect) {
    osc.frequency.setValueAtTime(1550, now);
    osc.frequency.exponentialRampToValueAtTime(2150, now + 0.14);
    gain.gain.setValueAtTime(0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
  } else {
    osc.frequency.setValueAtTime(1250, now);
    osc.frequency.exponentialRampToValueAtTime(1750, now + 0.18);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
  }
  osc.connect(gain).connect(c.destination);
  osc.start(now);
  osc.stop(now + 0.26);
  noiseBurst(0.18, 2800, 3, 0.035);
}

export function sfxSeetiBlast(mega: boolean): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  // Sub punch
  const sub = c.createOscillator();
  const sg = c.createGain();
  sub.type = 'sawtooth';
  sub.frequency.setValueAtTime(mega ? 220 : 180, now);
  sub.frequency.exponentialRampToValueAtTime(42, now + (mega ? 0.36 : 0.24));
  sg.gain.setValueAtTime(mega ? 0.14 : 0.1, now);
  sg.gain.exponentialRampToValueAtTime(0.001, now + (mega ? 0.38 : 0.26));
  sub.connect(sg).connect(c.destination);
  sub.start(now);
  sub.stop(now + 0.4);
  // High whistle tail
  const wh = c.createOscillator();
  const wg = c.createGain();
  wh.type = 'sine';
  wh.frequency.setValueAtTime(mega ? 1950 : 1500, now);
  wh.frequency.exponentialRampToValueAtTime(750, now + (mega ? 0.34 : 0.22));
  wg.gain.setValueAtTime(mega ? 0.09 : 0.06, now);
  wg.gain.exponentialRampToValueAtTime(0.001, now + (mega ? 0.35 : 0.24));
  wh.connect(wg).connect(c.destination);
  wh.start(now);
  wh.stop(now + 0.36);
  noiseBurst(mega ? 0.35 : 0.22, mega ? 1600 : 1900, 1.4, mega ? 0.1 : 0.065);
}

export function sfxPop(combo = 1, boss = false): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  if (boss) {
    noiseBurst(0.6, 420, 0.8, 0.14);
    for (let i = 0; i < 3; i++) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(140 - i * 24, now + i * 0.08);
      o.frequency.exponentialRampToValueAtTime(32, now + 0.55 + i * 0.08);
      g.gain.setValueAtTime(0.11, now + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.6 + i * 0.08);
      o.connect(g).connect(c.destination);
      o.start(now + i * 0.08);
      o.stop(now + 0.62 + i * 0.08);
    }
    return;
  }
  const pitch = 210 + Math.min(combo, 10) * 32;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(pitch, now);
  o.frequency.exponentialRampToValueAtTime(75, now + 0.14);
  g.gain.setValueAtTime(0.09, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
  o.connect(g).connect(c.destination);
  o.start(now);
  o.stop(now + 0.16);
  noiseBurst(0.09, 1200 + combo * 100, 1.5, 0.045);
}

export function sfxClink(): void {
  beep(780, 0.05, 'triangle', 0.05);
}

export function sfxIntercept(): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(660, now);
  o.frequency.exponentialRampToValueAtTime(1320, now + 0.09);
  g.gain.setValueAtTime(0.075, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
  o.connect(g).connect(c.destination);
  o.start(now);
  o.stop(now + 0.12);
}

export function sfxPowerup(): void {
  const c = ensure();
  if (!c) return;
  const notes = [523, 659, 784, 1046];
  const now = c.currentTime;
  notes.forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.07, now + i * 0.055);
    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.16);
    o.connect(g).connect(c.destination);
    o.start(now + i * 0.055);
    o.stop(now + i * 0.055 + 0.18);
  });
}

export function sfxTankHit(shielded = false): void {
  if (shielded) {
    beep(540, 0.14, 'sine', 0.09);
    beep(810, 0.1, 'triangle', 0.06);
    return;
  }
  noiseBurst(0.32, 650, 0.9, 0.12);
  beep(105, 0.34, 'sawtooth', 0.11);
}

export function sfxEmp(): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(1400, now);
  o.frequency.exponentialRampToValueAtTime(120, now + 0.55);
  g.gain.setValueAtTime(0.11, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
  o.connect(g).connect(c.destination);
  o.start(now);
  o.stop(now + 0.62);
  noiseBurst(0.45, 2200, 2.0, 0.07);
}

export function sfxWaveClear(): void {
  const c = ensure();
  if (!c) return;
  const notes = [440, 554, 659, 880];
  const now = c.currentTime;
  notes.forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.075, now + i * 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.28);
    o.connect(g).connect(c.destination);
    o.start(now + i * 0.08);
    o.stop(now + i * 0.08 + 0.3);
  });
}

export function sfxBossWarn(): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  for (let i = 0; i < 2; i++) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(150, now + i * 0.26);
    o.frequency.linearRampToValueAtTime(110, now + i * 0.26 + 0.2);
    g.gain.setValueAtTime(0.08, now + i * 0.26);
    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.26 + 0.23);
    o.connect(g).connect(c.destination);
    o.start(now + i * 0.26);
    o.stop(now + i * 0.26 + 0.25);
  }
}
