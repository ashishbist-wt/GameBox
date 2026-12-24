// Procedural Web Audio sound effects for Ludo 3D (wood, brass, ivory & celebrations).
const MUTE_KEY = 'ludo3d:muted';

let ctx: AudioContext | null = null;
let muted = false;
try {
  muted = localStorage.getItem(MUTE_KEY) === '1';
} catch {
  muted = false;
}

function ensure(): AudioContext | null {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function unlockAudio(): void {
  ensure();
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(m: boolean): void {
  muted = m;
  try {
    localStorage.setItem(MUTE_KEY, m ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function sfxClick(): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(520, now);
  o.frequency.exponentialRampToValueAtTime(240, now + 0.045);
  g.gain.setValueAtTime(0.06, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
  o.connect(g).connect(c.destination);
  o.start(now);
  o.stop(now + 0.055);
}

/** Wooden rattle + ivory die bounce sequence. */
export function sfxDiceRoll(): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  const offsets = [0, 0.06, 0.13, 0.21, 0.31, 0.44, 0.59];
  offsets.forEach((dt, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    const f = 310 + Math.random() * 240 - i * 18;
    o.type = 'square';
    o.frequency.setValueAtTime(f, now + dt);
    o.frequency.exponentialRampToValueAtTime(f * 0.45, now + dt + 0.032);
    const vol = 0.036 * (1 - i * 0.08);
    g.gain.setValueAtTime(vol, now + dt);
    g.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.036);
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100 + Math.random() * 400;
    filter.Q.value = 2.0;
    o.connect(filter).connect(g).connect(c.destination);
    o.start(now + dt);
    o.stop(now + dt + 0.04);
  });
}

export function sfxDiceClack(strength = 1): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(260 + strength * 120, now);
  o.frequency.exponentialRampToValueAtTime(95, now + 0.055);
  g.gain.setValueAtTime(0.09 * strength, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
  o.connect(g).connect(c.destination);
  o.start(now);
  o.stop(now + 0.065);
}

/** Wooden pawn hop tick with gently ascending pitch along a move. */
export function sfxHop(stepIdx: number): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sine';
  const base = 360 + Math.min(stepIdx, 6) * 42;
  o.frequency.setValueAtTime(base, now);
  o.frequency.exponentialRampToValueAtTime(base * 0.55, now + 0.07);
  g.gain.setValueAtTime(0.09, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
  o.connect(g).connect(c.destination);
  o.start(now);
  o.stop(now + 0.09);
}

export function sfxSix(): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f, now + i * 0.055);
    g.gain.setValueAtTime(0.08, now + i * 0.055);
    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.2);
    o.connect(g).connect(c.destination);
    o.start(now + i * 0.055);
    o.stop(now + i * 0.055 + 0.22);
  });
}

export function sfxCapture(): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  // Punchy impact thud
  const hit = c.createOscillator();
  const hg = c.createGain();
  hit.type = 'sawtooth';
  hit.frequency.setValueAtTime(190, now);
  hit.frequency.exponentialRampToValueAtTime(52, now + 0.14);
  hg.gain.setValueAtTime(0.14, now);
  hg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  hit.connect(hg).connect(c.destination);
  hit.start(now);
  hit.stop(now + 0.17);

  // Comic descending fly-back whistle
  const w = c.createOscillator();
  const wg = c.createGain();
  w.type = 'sine';
  w.frequency.setValueAtTime(980, now + 0.06);
  w.frequency.exponentialRampToValueAtTime(220, now + 0.44);
  wg.gain.setValueAtTime(0.06, now + 0.06);
  wg.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
  w.connect(wg).connect(c.destination);
  w.start(now + 0.06);
  w.stop(now + 0.5);
}

export function sfxHome(): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f, now + i * 0.065);
    g.gain.setValueAtTime(0.09, now + i * 0.065);
    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.36);
    o.connect(g).connect(c.destination);
    o.start(now + i * 0.065);
    o.stop(now + i * 0.065 + 0.38);
  });
}

export function sfxForfeit(): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  [260, 200, 150].forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, now + i * 0.09);
    g.gain.setValueAtTime(0.06, now + i * 0.09);
    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.14);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 600;
    o.connect(lp).connect(g).connect(c.destination);
    o.start(now + i * 0.09);
    o.stop(now + i * 0.09 + 0.16);
  });
}

export function sfxVictory(): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  const fanfare = [
    { f: 523.25, t: 0, d: 0.18 },
    { f: 659.25, t: 0.14, d: 0.18 },
    { f: 783.99, t: 0.28, d: 0.18 },
    { f: 1046.5, t: 0.44, d: 0.55 },
    { f: 1318.5, t: 0.52, d: 0.5 },
  ];
  fanfare.forEach(({ f, t, d }) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f, now + t);
    g.gain.setValueAtTime(0.095, now + t);
    g.gain.exponentialRampToValueAtTime(0.001, now + t + d);
    o.connect(g).connect(c.destination);
    o.start(now + t);
    o.stop(now + t + d + 0.05);
  });
}
