import { ChaiWalaEngine } from './game/engine';
import { GameRenderer } from './game/renderer';
import type { HudSnapshot } from './game/types';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hud = document.getElementById('hud') as HTMLDivElement;
const titleOverlay = document.getElementById('title-overlay') as HTMLDivElement;
const pauseOverlay = document.getElementById('pause-overlay') as HTMLDivElement;
const clearOverlay = document.getElementById('clear-overlay') as HTMLDivElement;
const gameoverOverlay = document.getElementById('gameover-overlay') as HTMLDivElement;

const hudShiftCash = document.getElementById('hud-shift-cash') as HTMLElement;
const hudTarget = document.getElementById('hud-target') as HTMLElement;
const hudLives = document.getElementById('hud-lives') as HTMLElement;
const hudCombo = document.getElementById('hud-combo') as HTMLElement;
const hudTimerPill = document.getElementById('hud-timer-pill') as HTMLElement;
const hudTimer = document.getElementById('hud-timer') as HTMLElement;
const hudCups = document.getElementById('hud-cups') as HTMLElement;
const btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
const btnPause = document.getElementById('btn-pause') as HTMLButtonElement;

const bestCashEl = document.getElementById('best-cash') as HTMLElement;
const bestCupsEl = document.getElementById('best-cups') as HTMLElement;
const clearTitle = document.getElementById('clear-title') as HTMLElement;
const clearSub = document.getElementById('clear-sub') as HTMLElement;
const clearStats = document.getElementById('clear-stats') as HTMLElement;
const goSub = document.getElementById('go-sub') as HTMLElement;
const goStats = document.getElementById('go-stats') as HTMLElement;

const renderer = new GameRenderer(canvas);
let lastPhase = 'title';

function updateHud(s: HudSnapshot): void {
  bestCashEl.textContent = `₹${s.bestCash}`;
  bestCupsEl.textContent = String(s.bestCups);
  btnMute.textContent = s.muted ? '🔇' : '🔊';

  hud.classList.toggle('hidden', s.phase === 'title');
  titleOverlay.classList.toggle('hidden', s.phase !== 'title');
  pauseOverlay.classList.toggle('hidden', s.phase !== 'paused');
  clearOverlay.classList.toggle('hidden', s.phase !== 'shift_clear');
  gameoverOverlay.classList.toggle('hidden', s.phase !== 'gameover');

  hudShiftCash.textContent = s.endless ? `₹${s.cash}` : `₹${s.shiftCash}`;
  hudTarget.textContent = s.endless ? 'ENDLESS' : `/ ₹${s.targetCash}`;
  hudCups.textContent = String(s.cupsServed);

  let heartsHtml = '';
  for (let i = 0; i < s.maxLives; i++) {
    heartsHtml += `<span class="${i < s.lives ? '' : 'heart-off'}">☕</span>`;
  }
  hudLives.innerHTML = heartsHtml;

  if (s.combo >= 2) {
    hudCombo.classList.remove('hidden');
    hudCombo.textContent = `${s.combo}× STREAK`;
  } else {
    hudCombo.classList.add('hidden');
  }

  hudTimer.textContent =
    s.trainPhase === 'away'
      ? 'NEXT...'
      : s.trainPhase === 'arriving'
      ? 'INCOMING'
      : s.trainPhase === 'departing'
      ? 'LEAVING'
      : `${Math.ceil(s.trainTimer)}s`;
  hudTimerPill.classList.toggle('warning', s.trainPhase === 'warning');

  if (s.phase === 'shift_clear' && lastPhase !== 'shift_clear') {
    const perfectPct = s.cupsServed > 0 ? Math.round((s.perfectCount / s.cupsServed) * 100) : 0;
    clearTitle.textContent = `SHIFT ${s.shiftNumber} DONE!`;
    clearSub.textContent =
      s.shiftNumber >= 4
        ? 'You mastered Thane Night Local! Ready for Endless Express?'
        : `${s.stationName} conquered! Next station unlocks more chaos.`;
    clearStats.innerHTML = `
      <div class="stat-box"><span>TOTAL EARNED</span><strong>₹${s.cash}</strong></div>
      <div class="stat-box"><span>CLEAR BONUS</span><strong>+₹${s.shiftBonus}</strong></div>
      <div class="stat-box"><span>CUPS SLUNG</span><strong>${s.cupsServed}</strong></div>
      <div class="stat-box"><span>PERFECT FROTH</span><strong>${perfectPct}%</strong></div>
    `;
  }

  if (s.phase === 'gameover' && lastPhase !== 'gameover') {
    goSub.textContent = s.failReason || 'Too many commuters missed their chai.';
    goStats.innerHTML = `
      <div class="stat-box"><span>TOTAL EARNED</span><strong>₹${s.cash}</strong></div>
      <div class="stat-box"><span>CUPS SERVED</span><strong>${s.cupsServed}</strong></div>
      <div class="stat-box"><span>BEST STREAK</span><strong>${s.bestCombo}×</strong></div>
      <div class="stat-box"><span>TRAINS CLEARED</span><strong>${s.trainsCleared}</strong></div>
    `;
  }

  lastPhase = s.phase;
}

const engine = new ChaiWalaEngine({ onHudUpdate: updateHud });

function handleResize(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  engine.resize(w, h);
}

window.addEventListener('resize', handleResize);
handleResize();
engine.emitHud();

// Pointer controls
function pointerPos(e: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

canvas.addEventListener('pointermove', (e) => {
  const { x, y } = pointerPos(e);
  engine.handlePointerMove(x, y);
});

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  const { x, y } = pointerPos(e);
  engine.handlePointerMove(x, y);
  engine.handlePointerDown(x, y);
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const key = e.key.toLowerCase();

  if (key === 'm') {
    engine.toggleMute();
    return;
  }
  if (key === 'escape' || key === 'p') {
    engine.togglePause();
    return;
  }
  if (engine.phase !== 'playing') {
    if (key === 'enter' || key === ' ') {
      e.preventDefault();
      if (engine.phase === 'title') engine.startNewGame();
      else if (engine.phase === 'shift_clear') engine.startNextShift();
      else if (engine.phase === 'gameover') engine.startNewGame();
    }
    return;
  }

  if (key === '1') engine.interactBurner(0);
  else if (key === '2') engine.interactBurner(1);
  else if (key === '3') engine.interactBurner(2);
  else if (key === 'q') engine.pourBase();
  else if (key === 'w') engine.addSpice('adrak');
  else if (key === 'e') engine.addSpice('elaichi');
  else if (key === 'r') engine.addSpice('masala');
  else if (key === 't') engine.addSpice('cheeni');
  else if (key === 'k') engine.toggleKulhad();
  else if (key === 'b') engine.triggerBiscuitButton();
  else if (key === 'x') engine.dumpActive();
  else if (key === ' ') {
    e.preventDefault();
    engine.frothPullActive();
  } else if (key === 'a') engine.interactWindow(0);
  else if (key === 's') engine.interactWindow(1);
  else if (key === 'd') engine.interactWindow(2);
  else if (key === 'f') engine.interactWindow(3);

  engine.emitHud();
});

// Button bindings
document.getElementById('btn-play')?.addEventListener('click', () => engine.startNewGame());
document.getElementById('btn-resume')?.addEventListener('click', () => engine.togglePause());
document.getElementById('btn-restart-pause')?.addEventListener('click', () => engine.startNewGame());
document.getElementById('btn-menu-pause')?.addEventListener('click', () => engine.returnToMenu());
document.getElementById('btn-next-shift')?.addEventListener('click', () => engine.startNextShift());
document.getElementById('btn-menu-clear')?.addEventListener('click', () => engine.returnToMenu());
document.getElementById('btn-retry')?.addEventListener('click', () => engine.startNewGame());
document.getElementById('btn-menu-go')?.addEventListener('click', () => engine.returnToMenu());
btnMute.addEventListener('click', () => engine.toggleMute());
btnPause.addEventListener('click', () => engine.togglePause());

// Pause when the player switches to another tab or app.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && engine.phase === 'playing') engine.togglePause();
});

// Main loop
let lastTs = performance.now();
function loop(ts: number): void {
  const dt = (ts - lastTs) / 1000;
  lastTs = ts;
  engine.update(dt);
  renderer.render(engine);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
