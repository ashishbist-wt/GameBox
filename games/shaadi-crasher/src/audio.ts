// Procedural Web Audio effects for Shaadi Crasher 3D.
let ctx: AudioContext | null = null;
let muted = false;

function ensure(): AudioContext | null {
  if (muted) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function unlockAudio(): void {
  ensure();
}

export function setMuted(m: boolean): void {
  muted = m;
}

export function isMuted(): boolean {
  return muted;
}

export function beep(freq: number, dur = 0.08, type: OscillatorType = 'triangle', vol = 0.06): void {
  const c = ensure();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  o.connect(g).connect(c.destination);
  o.start();
  o.stop(c.currentTime + dur);
}

export function sfxJamun(combo: number, golden = false): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  const notes = golden ? [659, 880, 1175, 1568] : [523 + Math.min(combo, 6) * 55, 784 + Math.min(combo, 6) * 65];
  notes.forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f, now + i * 0.055);
    g.gain.setValueAtTime(golden ? 0.09 : 0.07, now + i * 0.055);
    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.16);
    o.connect(g).connect(c.destination);
    o.start(now + i * 0.055);
    o.stop(now + i * 0.055 + 0.18);
  });
}

export function sfxDash(): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(340, now);
  o.frequency.exponentialRampToValueAtTime(980, now + 0.14);
  g.gain.setValueAtTime(0.08, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  o.connect(g).connect(c.destination);
  o.start(now);
  o.stop(now + 0.18);
}

export function sfxKnockout(): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  // Comical thump + tray clatter
  const th = c.createOscillator();
  const tg = c.createGain();
  th.type = 'sine';
  th.frequency.setValueAtTime(220, now);
  th.frequency.exponentialRampToValueAtTime(65, now + 0.16);
  tg.gain.setValueAtTime(0.14, now);
  tg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
  th.connect(tg).connect(c.destination);
  th.start(now);
  th.stop(now + 0.2);

  [1240, 1680, 2110].forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'square';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.03, now + i * 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.04 + 0.08);
    o.connect(g).connect(c.destination);
    o.start(now + i * 0.04);
    o.stop(now + i * 0.04 + 0.09);
  });
}

export function sfxCaught(): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  [260, 210, 145].forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, now + i * 0.09);
    g.gain.setValueAtTime(0.075, now + i * 0.09);
    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.22);
    o.connect(g).connect(c.destination);
    o.start(now + i * 0.09);
    o.stop(now + i * 0.09 + 0.24);
  });
}

export function sfxLevelStart(): void {
  const c = ensure();
  if (!c) return;
  // Festive dhol beat + bright chime
  const now = c.currentTime;
  [0, 0.14, 0.28].forEach((t, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(i === 2 ? 150 : 115, now + t);
    o.frequency.exponentialRampToValueAtTime(48, now + t + 0.14);
    g.gain.setValueAtTime(0.14, now + t);
    g.gain.exponentialRampToValueAtTime(0.001, now + t + 0.16);
    o.connect(g).connect(c.destination);
    o.start(now + t);
    o.stop(now + t + 0.18);
  });
  [523, 659, 784].forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.06, now + 0.28 + i * 0.07);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28 + i * 0.07 + 0.22);
    o.connect(g).connect(c.destination);
    o.start(now + 0.28 + i * 0.07);
    o.stop(now + 0.28 + i * 0.07 + 0.24);
  });
}

export function sfxWin(): void {
  const c = ensure();
  if (!c) return;
  const now = c.currentTime;
  [523, 659, 784, 1046, 1318].forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.08, now + i * 0.09);
    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.38);
    o.connect(g).connect(c.destination);
    o.start(now + i * 0.09);
    o.stop(now + i * 0.09 + 0.4);
  });
}
