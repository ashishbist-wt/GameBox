// Canvas-game shell: scaling, input, overlays, audio mute, best score and the frame loop.
import { beep, isMuted, setMuted, unlockAudio, updateSteam } from './audio';

export { beep };
// A phone held upright gets a tall playfield; everything else keeps the wide one. Chosen once at load.
const ratio = window.innerHeight / window.innerWidth;
const portrait = ratio > 1.2;
export const W = portrait ? 450 : 800;
export const H = portrait ? Math.round(W * Math.min(ratio, 2.17)) : 500;

export type Result = { won: boolean; title: string; detail: string };

export interface Game {
  reset(): void;
  /** Advance one frame. Return a result to end the run. */
  update(dt: number): Result | null;
  draw(ctx: CanvasRenderingContext2D): void;
  score(): number;
  /** Fired when a key or the pointer is released during play. */
  release?(source: 'key' | 'pointer', key: string): void;
  /** Fired when pausing/ending so looping audio can stop. */
  onPause?(): void;
}

export const input = {
  keys: new Set<string>(),
  pressed: new Set<string>(),
  pointer: { x: W / 2, y: H / 2, down: false, moved: false },
};

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function run(game: Game, bestKey: string): void {
  const canvas = el<HTMLCanvasElement>('game');
  const ctx = canvas.getContext('2d')!;
  const overlay = el('overlay');
  const heading = el('heading');
  const detail = el('detail');
  const startBtn = el<HTMLButtonElement>('start');
  const bestEl = el('best');
  const pauseBtn = el<HTMLButtonElement>('pause');
  const muteBtn = el<HTMLButtonElement>('mute');

  let phase: 'title' | 'play' | 'pause' | 'end' = 'title';
  let last = performance.now();

  const readBest = () => Number(localStorage.getItem(bestKey)) || 0;
  const showBest = () => (bestEl.textContent = `Best: ${readBest()}`);
  showBest();

  const fit = () => {
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = `${W * scale}px`;
    canvas.style.height = `${H * scale}px`;
    canvas.width = Math.round(W * scale * dpr);
    canvas.height = Math.round(H * scale * dpr);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  };
  window.addEventListener('resize', fit);
  fit();

  const clearInput = () => {
    input.keys.clear();
    input.pressed.clear();
    input.pointer.down = false;
    input.pointer.moved = false;
  };

  const start = () => {
    unlockAudio();
    clearInput();
    game.reset();
    phase = 'play';
    overlay.classList.add('hidden');
    startBtn.blur();
  };

  const togglePause = () => {
    if (phase === 'play') {
      phase = 'pause';
      clearInput();
      updateSteam(0);
      game.onPause?.();
      heading.textContent = 'Paused';
      detail.textContent = 'Take a chai break. Press Esc or Resume.';
      startBtn.textContent = 'Resume';
      overlay.classList.remove('hidden');
    } else if (phase === 'pause') {
      phase = 'play';
      last = performance.now();
      overlay.classList.add('hidden');
    }
  };

  startBtn.addEventListener('click', () => (phase === 'pause' ? togglePause() : start()));
  pauseBtn.addEventListener('click', () => {
    pauseBtn.blur();
    togglePause();
  });
  muteBtn.addEventListener('click', () => {
    setMuted(!isMuted());
    muteBtn.textContent = isMuted() ? '🔇' : '🔊';
    muteBtn.blur();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && phase === 'play') togglePause();
  });

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
    if (k === 'escape' || k === 'p') return togglePause();
    if ((phase === 'end' || phase === 'title') && (k === 'enter' || k === 'r')) {
      start();
      return;
    }
    if (phase !== 'play') return;
    unlockAudio();
    if (!e.repeat) input.pressed.add(k);
    input.keys.add(k);
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if (input.keys.delete(k) && phase === 'play') game.release?.('key', k);
  });

  const point = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    input.pointer.x = ((e.clientX - r.left) / r.width) * W;
    input.pointer.y = ((e.clientY - r.top) / r.height) * H;
    input.pointer.moved = true;
  };
  canvas.addEventListener('pointerdown', (e) => {
    unlockAudio();
    canvas.setPointerCapture(e.pointerId);
    point(e);
    input.pointer.down = true;
  });
  canvas.addEventListener('pointermove', point);
  const up = () => {
    if (input.pointer.down && phase === 'play') game.release?.('pointer', '');
    input.pointer.down = false;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  const frame = (now: number) => {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (phase === 'play') {
      const result = game.update(dt);
      input.pressed.clear();
      if (result) {
        phase = 'end';
        updateSteam(0);
        game.onPause?.();
        const score = game.score();
        const prev = readBest();
        if (score > prev) localStorage.setItem(bestKey, String(score));
        showBest();
        heading.textContent = result.title;
        detail.textContent = `${result.detail} Score: ${score}${score > prev ? ' (New Best!)' : ''}.`;
        startBtn.textContent = 'Play again';
        overlay.classList.remove('hidden');
        beep(result.won ? 880 : 140, 0.5, 'triangle', 0.1);
      }
    }
    game.draw(ctx);
    requestAnimationFrame(frame);
  };
  game.reset();
  requestAnimationFrame(frame);
}
