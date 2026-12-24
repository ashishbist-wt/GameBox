// Small synthesised sound effects, so the game ships no audio files.
const MUTE_KEY = 'saanp-seedhi:muted';
let ctx: AudioContext | null = null;
let muted = false;
try {
  muted = localStorage.getItem(MUTE_KEY) === '1';
} catch {
  // storage unavailable
}

export const isMuted = (): boolean => muted;

export function setMuted(on: boolean): void {
  muted = on;
  try {
    localStorage.setItem(MUTE_KEY, on ? '1' : '0');
  } catch {
    // storage unavailable
  }
}

/** Browsers only allow sound after a click or key press; call this from one. */
export function unlockAudio(): void {
  if (muted) return;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}

interface Note {
  from: number;
  to?: number;
  at?: number;
  length: number;
  volume?: number;
  type?: OscillatorType;
}

function play(...notes: Note[]): void {
  if (!ctx || muted || ctx.state !== 'running') return;
  for (const { from, to = from, at = 0, length, volume = 0.08, type = 'triangle' } of notes) {
    const start = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + length + 0.02);
  }
}

function hiss(length: number, volume: number): void {
  if (!ctx || muted || ctx.state !== 'running') return;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 3800;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + length);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
}

export const sfx = {
  click: () => play({ from: 620, to: 420, length: 0.06, volume: 0.05 }),
  throwDie: () =>
    play(...[0, 0.07, 0.15].map((at, i) => ({ from: 340 - i * 40, to: 160, at, length: 0.05, type: 'square' as const, volume: 0.025 }))),
  clack: (strength: number) => play({ from: 420, to: 120, length: 0.07, volume: 0.13 * strength }),
  hop: (step: number) => play({ from: 392 * 2 ** ((step % 6) / 12), to: 500 * 2 ** ((step % 6) / 12), length: 0.1, volume: 0.07 }),
  six: () => play({ from: 660, length: 0.12 }, { from: 880, at: 0.1, length: 0.2 }),
  climb: () => play(...[523, 587, 659, 784, 880, 1047, 1175].map((from, i) => ({ from, at: i * 0.14, length: 0.2, volume: 0.07 }))),
  bite: () => {
    hiss(0.7, 0.1);
    play({ from: 720, to: 110, at: 0.2, length: 1.1, type: 'sawtooth', volume: 0.035 });
  },
  blocked: () => play({ from: 240, to: 170, length: 0.22, volume: 0.09 }),
  win: () =>
    play(
      ...[523, 659, 784, 1047, 784, 1047, 1319].map((from, i) => ({ from, at: i * 0.13, length: 0.3, volume: 0.1 })),
      { from: 262, at: 0.78, length: 0.9, volume: 0.08 },
    ),
};
