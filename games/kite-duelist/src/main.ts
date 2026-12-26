import { KiteDuelistGame } from './game';
import type { GamePhase, HudSnapshot } from './types';

function requireEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing required element #${id}`);
  return el as T;
}

const canvas = requireEl<HTMLCanvasElement>('game-canvas');
const hud = requireEl<HTMLElement>('hud');
const floatingLayer = requireEl<HTMLElement>('floating-layer');
const screenFlash = requireEl<HTMLElement>('screen-flash');
const dangerVignette = requireEl<HTMLElement>('danger-vignette');

const kaiBanner = requireEl<HTMLElement>('kai-banner');
const kaiSub = requireEl<HTMLElement>('kai-sub');
const kaiMain = requireEl<HTMLElement>('kai-main');
const kaiPts = requireEl<HTMLElement>('kai-pts');

const waveBanner = requireEl<HTMLElement>('wave-banner');
const waveTag = requireEl<HTMLElement>('wave-tag');
const waveTitle = requireEl<HTMLElement>('wave-title');

const hudScore = requireEl<HTMLElement>('hud-score');
const hudBest = requireEl<HTMLElement>('hud-best');
const hudWaveLabel = requireEl<HTMLElement>('hud-wave-label');
const hudRemaining = requireEl<HTMLElement>('hud-remaining');
const hudLives = requireEl<HTMLElement>('hud-lives');
const tensionState = requireEl<HTMLElement>('tension-state');
const tensionPct = requireEl<HTMLElement>('tension-pct');
const tensionFill = requireEl<HTMLElement>('tension-fill');
const buffTurbo = requireEl<HTMLElement>('buff-turbo');
const buffTurboT = requireEl<HTMLElement>('buff-turbo-t');
const buffShield = requireEl<HTMLElement>('buff-shield');
const buffCounter = requireEl<HTMLElement>('buff-counter');
const windArrow = document.getElementById('wind-arrow') as unknown as SVGSVGElement;
const hudWindSpeed = requireEl<HTMLElement>('hud-wind-speed');
const clashPill = requireEl<HTMLElement>('clash-pill');
const clashText = requireEl<HTMLElement>('clash-text');
const controlsHint = requireEl<HTMLElement>('controls-hint');
const touchControls = requireEl<HTMLElement>('touch-controls');

const btnMute = requireEl<HTMLButtonElement>('btn-mute');
const muteIcon = requireEl<HTMLElement>('mute-icon');
const btnPause = requireEl<HTMLButtonElement>('btn-pause');
const btnDheel = requireEl<HTMLButtonElement>('btn-dheel');
const btnKheench = requireEl<HTMLButtonElement>('btn-kheench');

const titleOverlay = requireEl<HTMLElement>('title-overlay');
const titleBest = requireEl<HTMLElement>('title-best');
const btnPlay = requireEl<HTMLButtonElement>('btn-play');

const pauseOverlay = requireEl<HTMLElement>('pause-overlay');
const btnResume = requireEl<HTMLButtonElement>('btn-resume');
const btnRestartPause = requireEl<HTMLButtonElement>('btn-restart-pause');

const gameoverOverlay = requireEl<HTMLElement>('gameover-overlay');
const goScore = requireEl<HTMLElement>('go-score');
const goBest = requireEl<HTMLElement>('go-best');
const goRound = requireEl<HTMLElement>('go-round');
const goCuts = requireEl<HTMLElement>('go-cuts');
const newBestRibbon = requireEl<HTMLElement>('new-best-ribbon');
const btnRetry = requireEl<HTMLButtonElement>('btn-retry');

const isTouchDevice = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
let kaiTimeout: number | undefined;
let waveTimeout: number | undefined;

function triggerReflowAnimation(el: HTMLElement): void {
  el.classList.remove('hidden');
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
}

function updateLivesIcons(lives: number, maxLives: number): void {
  if (hudLives.childElementCount !== maxLives) {
    hudLives.innerHTML = '';
    for (let i = 0; i < maxLives; i++) {
      const icon = document.createElement('span');
      icon.className = 'kite-life';
      hudLives.appendChild(icon);
    }
  }
  const nodes = hudLives.children;
  for (let i = 0; i < nodes.length; i++) {
    nodes[i].classList.toggle('lost', i >= lives);
  }
}

function updateHud(s: HudSnapshot): void {
  hudScore.textContent = s.score.toLocaleString();
  hudBest.textContent = s.best.toLocaleString();
  hudWaveLabel.textContent = s.round >= 4 ? `Ustaad ${s.round}` : `Round ${s.round}`;
  hudRemaining.textContent = `${s.remaining} Left`;
  updateLivesIcons(s.lives, s.maxLives);

  const pct = Math.round(s.tension * 100);
  tensionPct.textContent = `${pct}%`;
  tensionFill.style.width = `${pct}%`;
  tensionFill.classList.toggle('turbo', s.turboRemaining > 0);
  tensionFill.classList.toggle('overheat', s.overheated);

  if (s.overheated) {
    tensionState.textContent = 'OVERHEATED! HOLD DHEEL';
  } else if (s.turboRemaining > 0) {
    tensionState.textContent = 'TURBO MANJHA!';
  } else if (s.mode === 'kheench') {
    tensionState.textContent = 'KHEENCH! PULLING';
  } else if (s.mode === 'dheel') {
    tensionState.textContent = 'DHEEL · COOLING';
  } else if (s.tension >= 0.36 && s.tension <= 0.86) {
    tensionState.textContent = 'SWEET SPOT READY';
  } else {
    tensionState.textContent = 'MANJHA READY';
  }

  buffTurbo.classList.toggle('hidden', s.turboRemaining <= 0);
  if (s.turboRemaining > 0) buffTurboT.textContent = `${s.turboRemaining.toFixed(1)}s`;
  buffShield.classList.toggle('hidden', !s.hasShield);
  buffCounter.classList.toggle('hidden', !s.counterReady);

  // Rotate compass SVG so arrow points along live 3D wind vector (SVG arrow points up; screen +deg is clockwise)
  const deg = 90 - (s.windAngleRad * 180) / Math.PI;
  windArrow.style.transform = `rotate(${Math.round(deg)}deg)`;
  hudWindSpeed.textContent = `${s.windSpeedKnots} kt`;

  muteIcon.textContent = s.muted ? '🔇' : '🔊';

  clashPill.classList.toggle('hidden', !s.inClash);
  if (s.inClash) {
    if (s.overheated) {
      clashText.textContent = 'HOT LINE! HOLD SHIFT (DHEEL)';
    } else if (s.mode === 'kheench') {
      clashText.textContent = 'SLICING! KEEP PULLING!';
    } else if (s.mode === 'dheel') {
      clashText.textContent = 'DEFLECTING · RELEASE TO COUNTER';
    } else {
      clashText.textContent = 'CLASH! HOLD SPACE TO KHEENCH';
    }
  }

  const danger = Math.max(s.clashDanger, s.overheated ? 0.55 : 0);
  dangerVignette.style.opacity = danger > 0.12 ? String(Math.min(0.95, danger)) : '0';
}

function updatePhaseUi(phase: GamePhase): void {
  titleOverlay.classList.toggle('hidden', phase !== 'title');
  pauseOverlay.classList.toggle('hidden', phase !== 'paused');
  gameoverOverlay.classList.toggle('hidden', phase !== 'gameover');

  const inActivePlay = phase === 'playing' || phase === 'paused';
  hud.classList.toggle('hidden', !inActivePlay);
  controlsHint.classList.toggle('hidden', phase !== 'playing' || isTouchDevice);
  touchControls.classList.toggle('hidden', phase !== 'playing' || !isTouchDevice);

  if (phase !== 'playing') {
    clashPill.classList.add('hidden');
    dangerVignette.style.opacity = '0';
  }
}

const game = new KiteDuelistGame(canvas, {
  onHudUpdate: updateHud,
  onKaiPoChe: (combo, points, isBoss) => {
    kaiSub.textContent = isBoss
      ? 'USTAAD DEFEATED'
      : combo >= 2
        ? `${combo}× COMBO CUT`
        : 'CLEAN CUT';
    kaiMain.textContent = 'KAI PO CHE!';
    kaiPts.textContent = `+${points.toLocaleString()}`;
    triggerReflowAnimation(kaiBanner);
    window.clearTimeout(kaiTimeout);
    kaiTimeout = window.setTimeout(() => {
      kaiBanner.classList.add('hidden');
    }, 1500);
  },
  onWaveStart: (round, title) => {
    waveTag.textContent = round >= 4 ? `ROUND ${round} · ENDLESS` : `ROUND ${round}`;
    waveTitle.textContent = title;
    triggerReflowAnimation(waveBanner);
    window.clearTimeout(waveTimeout);
    waveTimeout = window.setTimeout(() => {
      waveBanner.classList.add('hidden');
    }, 2250);
  },
  onFloatingText: (text, xPx, yPx, style) => {
    const el = document.createElement('div');
    el.className = `float-pop ${style}`;
    el.textContent = text;
    el.style.left = `${xPx}px`;
    el.style.top = `${yPx}px`;
    floatingLayer.appendChild(el);
    window.setTimeout(() => el.remove(), 1100);
  },
  onFlash: (kind) => {
    const cls = kind === 'gold' ? 'active-gold' : 'active-red';
    screenFlash.classList.remove('active-gold', 'active-red');
    void screenFlash.offsetWidth;
    screenFlash.classList.add(cls);
    window.setTimeout(() => {
      screenFlash.classList.remove(cls);
    }, 45);
  },
  onPhaseChange: updatePhaseUi,
  onGameOver: (stats) => {
    goScore.textContent = stats.score.toLocaleString();
    goBest.textContent = stats.best.toLocaleString();
    goRound.textContent = String(stats.round);
    goCuts.textContent = String(stats.cuts);
    newBestRibbon.classList.toggle('hidden', !stats.isNewBest);
    titleBest.textContent = stats.best.toLocaleString();
  },
});

titleBest.textContent = game.getBest().toLocaleString();

// Buttons
btnPlay.addEventListener('click', () => game.startGame());
btnRetry.addEventListener('click', () => game.startGame());
btnResume.addEventListener('click', () => game.togglePause());
btnRestartPause.addEventListener('click', () => game.startGame());
btnPause.addEventListener('click', () => game.togglePause());

// Pause when the player switches to another tab or app.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.getPhase() === 'playing') game.togglePause();
});
btnMute.addEventListener('click', () => game.toggleMute());

// Touch Action Buttons
function bindTouchButton(btn: HTMLButtonElement, action: 'kheench' | 'dheel'): void {
  const down = (e: Event) => {
    e.preventDefault();
    game.audio.unlock();
    btn.classList.add('active');
    game.setTouchAction(action, true);
  };
  const up = (e: Event) => {
    e.preventDefault();
    btn.classList.remove('active');
    game.setTouchAction(action, false);
  };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('pointerleave', up);
}
bindTouchButton(btnKheench, 'kheench');
bindTouchButton(btnDheel, 'dheel');

// Keyboard input
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code.startsWith('Arrow')) {
    e.preventDefault();
  }
  if (e.code === 'KeyM') {
    game.toggleMute();
    return;
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (game.getPhase() === 'playing' || game.getPhase() === 'paused') {
      game.togglePause();
    }
    return;
  }
  if (e.code === 'Enter' && (game.getPhase() === 'title' || game.getPhase() === 'gameover')) {
    game.startGame();
    return;
  }
  game.audio.unlock();
  game.setKey(e.code, true);
});

window.addEventListener('keyup', (e) => {
  game.setKey(e.code, false);
});

window.addEventListener('blur', () => {
  game.setPointerButton(0, false);
  game.setPointerButton(2, false);
  game.setTouchAction('kheench', false);
  game.setTouchAction('dheel', false);
});

// Pointer steering & mouse reel buttons on canvas
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointermove', (e) => {
  if (game.getPhase() !== 'playing') return;
  game.updatePointer(e.clientX, e.clientY);
});
canvas.addEventListener('pointerdown', (e) => {
  game.audio.unlock();
  if (game.getPhase() !== 'playing') return;
  game.updatePointer(e.clientX, e.clientY);
  if (e.pointerType !== 'touch') {
    game.setPointerButton(e.button, true);
  }
});
window.addEventListener('pointerup', (e) => {
  if (e.pointerType !== 'touch') {
    game.setPointerButton(e.button, false);
  }
});

// Responsive resize
window.addEventListener('resize', () => game.resize());
