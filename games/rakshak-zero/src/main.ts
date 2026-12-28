import { CommandoGame } from './game';
import { CommandoRenderer } from './renderer';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hud = document.getElementById('hud') as HTMLElement;
const hintBar = document.getElementById('hint-bar') as HTMLElement;
const touchControls = document.getElementById('touch-controls') as HTMLElement;

const titleOverlay = document.getElementById('title-overlay') as HTMLElement;
const pauseOverlay = document.getElementById('pause-overlay') as HTMLElement;
const gameoverOverlay = document.getElementById('gameover-overlay') as HTMLElement;

const hudLives = document.getElementById('hud-lives') as HTMLElement;
const hudWeaponCode = document.getElementById('hud-weapon-code') as HTMLElement;
const hudLoop = document.getElementById('hud-loop') as HTMLElement;
const hudScore = document.getElementById('hud-score') as HTMLElement;
const hudBest = document.getElementById('hud-best') as HTMLElement;

const titleBest = document.getElementById('title-best') as HTMLElement;
const titleLoop = document.getElementById('title-loop') as HTMLElement;
const konamiToast = document.getElementById('konami-toast') as HTMLElement;

const btnMusic = document.getElementById('btn-music') as HTMLButtonElement;
const btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
const btnPause = document.getElementById('btn-pause') as HTMLButtonElement;
const btnMuteTitle = document.getElementById('btn-mute-title') as HTMLButtonElement;
const btnMusicTitle = document.getElementById('btn-music-title') as HTMLButtonElement;

const goPb = document.getElementById('go-pb') as HTMLElement;
const goStats = document.getElementById('go-stats') as HTMLElement;

const ICON_SFX_ON = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
const ICON_SFX_OFF = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;

const renderer = new CommandoRenderer(canvas);

const game = new CommandoGame({
  onUiSync: syncUi,
  onEnd: showGameOver,
});

function pad6(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(6, '0');
}

function syncUi(): void {
  const phase = game.getPhase();
  const meta = game.getMeta();
  const snap = game.getSnapshot();

  titleOverlay.classList.toggle('hidden', phase !== 'title');
  pauseOverlay.classList.toggle('hidden', phase !== 'paused');
  gameoverOverlay.classList.toggle('hidden', phase !== 'gameover');

  const inPlay = phase === 'playing' || phase === 'paused' || phase === 'stageClear';
  hud.classList.toggle('hidden', !inPlay);
  hintBar.classList.toggle('hidden', phase !== 'playing');
  touchControls.classList.toggle('hidden', phase !== 'playing');

  btnMute.innerHTML = meta.muted ? ICON_SFX_OFF : ICON_SFX_ON;
  btnMute.style.opacity = meta.muted ? '0.45' : '1';
  btnMusic.style.opacity = meta.musicOn ? '1' : '0.42';
  btnMuteTitle.textContent = meta.muted ? '🔇 SFX Off' : '🔊 SFX On';
  btnMusicTitle.textContent = meta.musicOn ? '🎵 Music On' : '🎵 Music Off';

  titleBest.textContent = pad6(meta.highScore);
  titleLoop.textContent = `LOOP ${meta.bestLoop}`;
  konamiToast.classList.toggle('hidden', !game.isKonamiActive());

  hudWeaponCode.textContent = snap.player.weapon;
  hudLoop.textContent = String(snap.loop);
  hudScore.textContent = pad6(snap.score);
  hudBest.textContent = pad6(snap.highScore);

  const lives = Math.max(0, snap.player.lives);
  if (lives <= 5) {
    hudLives.innerHTML = Array.from({ length: lives }, () => '<span class="life-medal"></span>').join('') || '<span class="life-count">0</span>';
  } else {
    hudLives.innerHTML = `<span class="life-medal"></span><span class="life-count">×${lives}</span>`;
  }
}

function showGameOver(isNewBest: boolean): void {
  const snap = game.getSnapshot();
  goPb.classList.toggle('hidden', !isNewBest);
  goStats.innerHTML = [
    ['SCORE', pad6(snap.score)],
    ['KILLS', String(snap.kills)],
    ['LOOP', String(snap.loop)],
  ]
    .map(([l, v]) => `<div class="stat-box"><span>${l}</span><strong>${v}</strong></div>`)
    .join('');
}

// ===== Buttons =====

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
btnPause.addEventListener('click', () => {
  if (game.getPhase() === 'playing') game.pause();
  else if (game.getPhase() === 'paused') game.resume();
});

// ===== Classic Konami Code (↑ ↑ ↓ ↓ ← → ← → B A) =====
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];
let konamiPos = 0;

function checkKonami(code: string): void {
  if (code === KONAMI[konamiPos]) {
    konamiPos++;
    if (konamiPos === KONAMI.length) {
      konamiPos = 0;
      game.activateKonami();
    }
  } else {
    konamiPos = code === KONAMI[0] ? 1 : 0;
  }
}

// ===== Keyboard Controls =====

window.addEventListener('keydown', (e) => {
  const code = e.code;
  checkKonami(code);

  const phase = game.getPhase();
  if (code === 'KeyM') {
    game.toggleMute();
    return;
  }
  if (code === 'KeyB' && phase === 'playing') {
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

  if (
    code === 'ArrowLeft' ||
    code === 'ArrowRight' ||
    code === 'ArrowUp' ||
    code === 'ArrowDown' ||
    code === 'Space'
  ) {
    e.preventDefault();
  }

  switch (code) {
    case 'ArrowLeft':
    case 'KeyA':
      game.setInput('left', true);
      break;
    case 'ArrowRight':
    case 'KeyD':
      game.setInput('right', true);
      break;
    case 'ArrowUp':
    case 'KeyW':
      game.setInput('up', true);
      break;
    case 'ArrowDown':
    case 'KeyS':
      game.setInput('down', true);
      break;
    case 'KeyZ':
    case 'KeyJ':
    case 'KeyK':
    case 'ShiftLeft':
    case 'ShiftRight':
      game.setInput('fire', true);
      break;
    case 'Space':
    case 'KeyX':
    case 'KeyC':
      game.setInput('jump', true);
      break;
  }
});

window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'ArrowLeft':
    case 'KeyA':
      game.setInput('left', false);
      break;
    case 'ArrowRight':
    case 'KeyD':
      game.setInput('right', false);
      break;
    case 'ArrowUp':
    case 'KeyW':
      game.setInput('up', false);
      break;
    case 'ArrowDown':
    case 'KeyS':
      game.setInput('down', false);
      break;
    case 'KeyZ':
    case 'KeyJ':
    case 'KeyK':
    case 'ShiftLeft':
    case 'ShiftRight':
      game.setInput('fire', false);
      break;
    case 'Space':
    case 'KeyX':
    case 'KeyC':
      game.setInput('jump', false);
      break;
  }
});

// ===== Touch Controls =====

document.querySelectorAll<HTMLButtonElement>('.pad-btn').forEach((btn) => {
  const dir = btn.dataset.dir as 'up' | 'down' | 'left' | 'right';
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    btn.classList.add('active');
    btn.setPointerCapture?.(e.pointerId);
    game.setInput(dir, true);
  });
  const end = (e: PointerEvent) => {
    e.preventDefault();
    btn.classList.remove('active');
    game.setInput(dir, false);
  };
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointercancel', end);
});

const touchFire = document.getElementById('btn-touch-fire') as HTMLButtonElement;
const touchJump = document.getElementById('btn-touch-jump') as HTMLButtonElement;
for (const [btn, key] of [
  [touchFire, 'fire'],
  [touchJump, 'jump'],
] as const) {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    btn.classList.add('active');
    btn.setPointerCapture?.(e.pointerId);
    game.setInput(key, true);
  });
  const end = (e: PointerEvent) => {
    e.preventDefault();
    btn.classList.remove('active');
    game.setInput(key, false);
  };
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointercancel', end);
}

// ===== Lifecycle =====

document.addEventListener('visibilitychange', () => {
  if (document.hidden) game.onVisibilityHidden();
});
window.addEventListener('resize', () => renderer.resize());
window.addEventListener('blur', () => game.clearInputs());

syncUi();

let last = performance.now();
function loop(now: number): void {
  const dt = (now - last) / 1000;
  last = now;
  game.update(dt);
  const snap = game.getSnapshot();
  renderer.render(snap);
  if (snap.phase === 'playing') {
    hudScore.textContent = pad6(snap.score);
    hudBest.textContent = pad6(snap.highScore);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
