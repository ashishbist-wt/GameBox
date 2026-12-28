import { PrismGame } from './game';
import { PrismRenderer } from './renderer';
import { formatClockShort, formatTimeMs } from './storage';
import type { EndResult, GameMode } from './types';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const topBar = document.getElementById('top-bar') as HTMLElement;
const mobileStats = document.getElementById('mobile-stats') as HTMLElement;
const hintBar = document.getElementById('hint-bar') as HTMLElement;
const touchControls = document.getElementById('touch-controls') as HTMLElement;

const titleOverlay = document.getElementById('title-overlay') as HTMLElement;
const pauseOverlay = document.getElementById('pause-overlay') as HTMLElement;
const gameoverOverlay = document.getElementById('gameover-overlay') as HTMLElement;

const hudModeBadge = document.getElementById('hud-mode-badge') as HTMLElement;
const hudOdBadge = document.getElementById('hud-od-badge') as HTMLElement;
const btnOverdriveTop = document.getElementById('btn-overdrive-top') as HTMLButtonElement;
const odTopPct = document.getElementById('od-top-pct') as HTMLElement;
const btnOdTouch = document.getElementById('btn-od-touch') as HTMLButtonElement;

const btnMusic = document.getElementById('btn-music') as HTMLButtonElement;
const btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
const btnPause = document.getElementById('btn-pause') as HTMLButtonElement;

const btnMuteTitle = document.getElementById('btn-mute-title') as HTMLButtonElement;
const btnMusicTitle = document.getElementById('btn-music-title') as HTMLButtonElement;
const btnGhostTitle = document.getElementById('btn-ghost-title') as HTMLButtonElement;

const mScore = document.getElementById('m-score') as HTMLElement;
const mMidLabel = document.getElementById('m-mid-label') as HTMLElement;
const mMid = document.getElementById('m-mid') as HTMLElement;
const mLevel = document.getElementById('m-level') as HTMLElement;
const mRightLabel = document.getElementById('m-right-label') as HTMLElement;
const mRight = document.getElementById('m-right') as HTMLElement;

const bestMarathonEl = document.getElementById('best-marathon') as HTMLElement;
const bestSprintEl = document.getElementById('best-sprint') as HTMLElement;
const bestBlitzEl = document.getElementById('best-blitz') as HTMLElement;

const goBadge = document.getElementById('go-badge') as HTMLElement;
const goTitle = document.getElementById('go-title') as HTMLElement;
const goSub = document.getElementById('go-sub') as HTMLElement;
const goPb = document.getElementById('go-pb') as HTMLElement;
const goPrimaryLabel = document.getElementById('go-primary-label') as HTMLElement;
const goPrimaryValue = document.getElementById('go-primary-value') as HTMLElement;
const goStats = document.getElementById('go-stats') as HTMLElement;

const MODE_LABELS: Record<GameMode, string> = {
  marathon: 'MARATHON',
  sprint: '40L SPRINT',
  blitz: '2M BLITZ',
};

const renderer = new PrismRenderer(canvas);

const game = new PrismGame({
  onEnd: showGameOver,
  onUiSync: syncUi,
});

const ICON_SFX_ON = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
const ICON_SFX_OFF = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;

function syncPreferencesUi(): void {
  const saved = game.getSavedData();
  btnMute.innerHTML = saved.muted ? ICON_SFX_OFF : ICON_SFX_ON;
  btnMute.style.opacity = saved.muted ? '0.5' : '1';
  btnMusic.style.opacity = saved.musicOn ? '1' : '0.42';
  btnMuteTitle.textContent = saved.muted ? '🔇 SFX Off' : '🔊 SFX On';
  btnMusicTitle.textContent = saved.musicOn ? '🎵 Beat On' : '🎵 Beat Off';
  btnGhostTitle.textContent = saved.showGhost ? '👻 Ghost On' : '👻 Ghost Off';

  bestMarathonEl.textContent = saved.bestMarathon.toLocaleString();
  bestSprintEl.textContent = saved.bestSprintMs ? formatTimeMs(saved.bestSprintMs) : '--:--';
  bestBlitzEl.textContent = saved.bestBlitz.toLocaleString();

  document.querySelectorAll<HTMLButtonElement>('.mode-card').forEach((card) => {
    const active = card.dataset.mode === game.getMode();
    card.classList.toggle('active', active);
    card.setAttribute('aria-checked', String(active));
  });
}

function syncUi(): void {
  const phase = game.getPhase();
  const mode = game.getMode();
  syncPreferencesUi();

  titleOverlay.classList.toggle('hidden', phase !== 'title');
  pauseOverlay.classList.toggle('hidden', phase !== 'paused');
  gameoverOverlay.classList.toggle('hidden', phase !== 'gameover');

  const inRun = phase === 'playing' || phase === 'countdown' || phase === 'paused';
  topBar.classList.toggle('hidden', !inRun);
  mobileStats.classList.toggle('hidden', !inRun);
  hintBar.classList.toggle('hidden', phase !== 'playing');
  touchControls.classList.toggle('hidden', phase !== 'playing' && phase !== 'countdown');

  hudModeBadge.textContent = MODE_LABELS[mode];
  btnOverdriveTop.classList.toggle('hidden', mode === 'sprint');
  btnOdTouch.classList.toggle('hidden', mode === 'sprint');
}

function updateLiveHud(): void {
  const snap = game.getSnapshot();
  if (snap.phase === 'title') return;

  // Overdrive indicators
  const odReady = snap.overdriveCharge >= 100 && !snap.overdriveActive;
  hudOdBadge.classList.toggle('hidden', !snap.overdriveActive);
  btnOverdriveTop.classList.toggle('ready', odReady);
  btnOverdriveTop.classList.toggle('active', snap.overdriveActive);
  odTopPct.textContent = snap.overdriveActive
    ? `${(snap.overdriveRemainingMs / 1000).toFixed(1)}s`
    : odReady
      ? 'GO!'
      : `${Math.floor(snap.overdriveCharge)}%`;
  btnOdTouch.classList.toggle('ready', odReady);

  // Mobile stats
  mScore.textContent = snap.score.toLocaleString();
  mLevel.textContent = String(snap.level);
  if (snap.mode === 'sprint') {
    mMidLabel.textContent = 'LINES';
    mMid.textContent = `${snap.lines}/${snap.targetLines}`;
    mRightLabel.textContent = 'TIME';
    mRight.textContent = formatClockShort(snap.elapsedMs);
  } else if (snap.mode === 'blitz') {
    mMidLabel.textContent = 'LEFT';
    mMid.textContent = formatClockShort(snap.blitzRemainingMs);
    mRightLabel.textContent = 'LINES';
    mRight.textContent = String(snap.lines);
  } else {
    mMidLabel.textContent = 'LINES';
    mMid.textContent = String(snap.lines);
    mRightLabel.textContent = 'BEST';
    mRight.textContent = snap.bestScore.toLocaleString();
  }
}

function showGameOver(result: EndResult): void {
  goPb.classList.toggle('hidden', !result.isNewBest);

  if (result.mode === 'sprint') {
    if (result.sprintCompleted) {
      goBadge.textContent = '40 LINES COMPLETE!';
      goTitle.textContent = 'Lightning Finish!';
      goSub.textContent = 'Pure SRS precision from start to finish.';
      goPrimaryLabel.textContent = 'FINISH TIME';
      goPrimaryValue.textContent = formatTimeMs(result.elapsedMs);
    } else {
      goBadge.textContent = 'SPRINT ENDED';
      goTitle.textContent = 'Stack Topped Out';
      goSub.textContent = `You cleared ${result.lines} of 40 lines. Try keeping the stack flatter!`;
      goPrimaryLabel.textContent = 'LINES CLEARED';
      goPrimaryValue.textContent = `${result.lines} / 40`;
    }
  } else if (result.mode === 'blitz') {
    goBadge.textContent = result.sprintCompleted ? 'TIME UP · 2M BLITZ' : 'BLITZ ENDED';
    goTitle.textContent = result.sprintCompleted ? 'Time’s Up!' : 'Stack Topped Out';
    goSub.textContent = 'Chain Tetrises & Overdrive for massive Blitz runs.';
    goPrimaryLabel.textContent = 'BLITZ SCORE';
    goPrimaryValue.textContent = result.score.toLocaleString();
  } else {
    goBadge.textContent = 'GAME OVER';
    goTitle.textContent = 'Stack Topped Out';
    goSub.textContent = 'Awesome prism run — save Overdrive for clutch rescues!';
    goPrimaryLabel.textContent = 'FINAL SCORE';
    goPrimaryValue.textContent = result.score.toLocaleString();
  }

  const pps = result.elapsedMs > 0 ? (result.piecesPlaced / (result.elapsedMs / 1000)).toFixed(2) : '0.00';
  const statItems: Array<[string, string]> = [
    ['LINES', String(result.lines)],
    ['LEVEL', String(result.level)],
    ['PIECES/S', pps],
    ['TETRISES', String(result.tetrises)],
    ['T-SPINS', String(result.tspins)],
    ['MAX COMBO', result.maxCombo > 0 ? `×${result.maxCombo + 1}` : '—'],
  ];

  if (result.mode !== 'sprint') {
    statItems.push(['GEMS HIT', String(result.gemsTriggered)]);
    statItems.push(['OD SAVES', String(result.overdriveSaves)]);
    statItems.push(['TIME', formatClockShort(result.elapsedMs)]);
  }

  goStats.innerHTML = statItems
    .map(([label, val]) => `<div class="stat-box"><span>${label}</span><strong>${val}</strong></div>`)
    .join('');
}

// ===== Button Listeners =====

document.querySelectorAll<HTMLButtonElement>('.mode-card').forEach((card) => {
  card.addEventListener('click', () => {
    const m = card.dataset.mode as GameMode;
    if (m) game.setMode(m);
  });
});

document.getElementById('btn-play')?.addEventListener('click', () => game.startGame());
document.getElementById('btn-resume')?.addEventListener('click', () => game.resume());
document.getElementById('btn-restart-pause')?.addEventListener('click', () => game.startGame());
document.getElementById('btn-menu-pause')?.addEventListener('click', () => game.returnToMenu());
document.getElementById('btn-retry')?.addEventListener('click', () => game.startGame());
document.getElementById('btn-menu-go')?.addEventListener('click', () => game.returnToMenu());

btnMute.addEventListener('click', () => game.toggleMute());
btnMusic.addEventListener('click', () => game.toggleMusic());
btnMuteTitle.addEventListener('click', () => game.toggleMute());
btnMusicTitle.addEventListener('click', () => game.toggleMusic());
btnGhostTitle.addEventListener('click', () => game.toggleGhost());
btnOverdriveTop.addEventListener('click', () => game.activateOverdrive());

btnPause.addEventListener('click', () => {
  if (game.getPhase() === 'playing') game.pause();
  else if (game.getPhase() === 'paused') game.resume();
});

// ===== Keyboard Controls =====

window.addEventListener('keydown', (e) => {
  const code = e.code;
  const phase = game.getPhase();

  // Global shortcuts
  if (code === 'KeyM') {
    game.toggleMute();
    return;
  }
  if (code === 'KeyB') {
    game.toggleMusic();
    return;
  }

  if (phase === 'title') {
    if (code === 'Enter' || code === 'Space') {
      e.preventDefault();
      game.startGame();
    }
    return;
  }

  if (phase === 'gameover') {
    if (code === 'Enter' || code === 'Space' || code === 'KeyR') {
      e.preventDefault();
      game.startGame();
    }
    return;
  }

  if (code === 'Escape' || code === 'KeyP') {
    e.preventDefault();
    if (phase === 'playing') game.pause();
    else if (phase === 'paused') game.resume();
    return;
  }

  if (code === 'KeyR' && !e.repeat) {
    e.preventDefault();
    game.startGame();
    return;
  }

  if (phase !== 'playing') return;

  if (
    code === 'ArrowLeft' ||
    code === 'ArrowRight' ||
    code === 'ArrowDown' ||
    code === 'ArrowUp' ||
    code === 'Space'
  ) {
    e.preventDefault();
  }

  if (e.repeat) return;

  switch (code) {
    case 'ArrowLeft':
      game.setHorizontalInput(-1, true);
      break;
    case 'ArrowRight':
      game.setHorizontalInput(1, true);
      break;
    case 'ArrowDown':
      game.setSoftDrop(true);
      break;
    case 'ArrowUp':
    case 'KeyW':
      game.rotate(1);
      break;
    case 'KeyZ':
    case 'ControlLeft':
      game.rotate(-1);
      break;
    case 'KeyA':
      game.rotate(2);
      break;
    case 'Space':
      game.hardDrop();
      break;
    case 'KeyC':
    case 'ShiftLeft':
    case 'ShiftRight':
      game.holdPiece();
      break;
    case 'KeyX':
      game.activateOverdrive();
      break;
  }
});

window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'ArrowLeft':
      game.setHorizontalInput(-1, false);
      break;
    case 'ArrowRight':
      game.setHorizontalInput(1, false);
      break;
    case 'ArrowDown':
      game.setSoftDrop(false);
      break;
  }
});

// ===== Touch Buttons =====

document.querySelectorAll<HTMLButtonElement>('.touch-btn').forEach((btn) => {
  const action = btn.dataset.action;
  if (!action) return;

  const press = (e: PointerEvent) => {
    e.preventDefault();
    btn.classList.add('pressed');
    btn.setPointerCapture?.(e.pointerId);
    if (action === 'left') game.setHorizontalInput(-1, true);
    else if (action === 'right') game.setHorizontalInput(1, true);
    else if (action === 'down') game.setSoftDrop(true);
    else if (action === 'cw') game.rotate(1);
    else if (action === 'ccw') game.rotate(-1);
    else if (action === 'hard') game.hardDrop();
    else if (action === 'hold') game.holdPiece();
    else if (action === 'overdrive') game.activateOverdrive();
  };

  const release = (e: PointerEvent) => {
    e.preventDefault();
    btn.classList.remove('pressed');
    if (action === 'left') game.setHorizontalInput(-1, false);
    else if (action === 'right') game.setHorizontalInput(1, false);
    else if (action === 'down') game.setSoftDrop(false);
  };

  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
});

// ===== Direct Board Pointer/Swipe Gestures + Clicking Hold/Overdrive Panels =====

let dragStart: { x: number; y: number; lastStepX: number; lastStepY: number; t: number; moved: boolean } | null = null;

function hitRect(px: number, py: number, r: { x: number; y: number; w: number; h: number }): boolean {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

canvas.addEventListener('pointerdown', (e) => {
  if (game.getPhase() !== 'playing') return;
  const layout = renderer.getLayout();
  if (hitRect(e.clientX, e.clientY, layout.holdRect)) {
    game.holdPiece();
    return;
  }
  if (game.getMode() !== 'sprint' && hitRect(e.clientX, e.clientY, layout.overdriveRect)) {
    game.activateOverdrive();
    return;
  }
  if (hitRect(e.clientX, e.clientY, { x: layout.boardX, y: layout.boardY, w: layout.boardW, h: layout.boardH })) {
    dragStart = {
      x: e.clientX,
      y: e.clientY,
      lastStepX: e.clientX,
      lastStepY: e.clientY,
      t: performance.now(),
      moved: false,
    };
    canvas.setPointerCapture?.(e.pointerId);
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!dragStart || game.getPhase() !== 'playing') return;
  const step = Math.max(22, renderer.getLayout().cellSize * 0.92);
  const dx = e.clientX - dragStart.lastStepX;
  if (Math.abs(dx) >= step) {
    const dir = dx > 0 ? 1 : -1;
    game.tapMove(dir);
    dragStart.lastStepX += dir * step;
    dragStart.moved = true;
  }
  const dy = e.clientY - dragStart.lastStepY;
  if (dy >= step * 1.1) {
    game.setSoftDrop(true);
    dragStart.lastStepY += step;
    dragStart.moved = true;
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (!dragStart) return;
  const dt = Math.max(1, performance.now() - dragStart.t);
  const totalDy = e.clientY - dragStart.y;
  const totalDx = e.clientX - dragStart.x;
  game.setSoftDrop(false);

  if (game.getPhase() === 'playing') {
    if (!dragStart.moved && Math.abs(totalDx) < 12 && Math.abs(totalDy) < 12) {
      game.rotate(1);
    } else if (totalDy > 62 && totalDy / dt > 0.42 && Math.abs(totalDx) < totalDy * 0.8) {
      game.hardDrop();
    }
  }
  dragStart = null;
});

canvas.addEventListener('pointercancel', () => {
  game.setSoftDrop(false);
  dragStart = null;
});

// ===== Lifecycle =====

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    game.onVisibilityHidden();
  }
});

window.addEventListener('resize', () => renderer.resize());
window.addEventListener('blur', () => {
  game.setHorizontalInput(-1, false);
  game.setHorizontalInput(1, false);
  game.setSoftDrop(false);
});

syncUi();

let lastTime = performance.now();
function loop(now: number): void {
  const dt = (now - lastTime) / 1000;
  lastTime = now;
  game.update(dt);
  renderer.render(game.getSnapshot());
  updateLiveHud();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
