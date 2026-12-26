import './style.css';
import { AutoParkourGame } from './game';
import type { HudSnapshot, StuntEvent } from './types';

const canvasWrap = document.getElementById('canvas-wrap')!;
const hud = document.getElementById('hud')!;
const hudScore = document.getElementById('hud-score')!;
const hudDist = document.getElementById('hud-dist')!;
const hudBest = document.getElementById('hud-best')!;
const hudCombo = document.getElementById('hud-combo')!;
const hudZone = document.getElementById('hud-zone')!;
const hudBoostFill = document.getElementById('hud-boost-fill')!;
const hudSpeed = document.getElementById('hud-speed')!;
const btnHorn = document.getElementById('btn-horn')!;
const btnMute = document.getElementById('btn-mute')!;

const stuntToast = document.getElementById('stunt-toast')!;
const stuntTitle = document.getElementById('stunt-title')!;
const stuntDetail = document.getElementById('stunt-detail')!;

const touchControls = document.getElementById('touch-controls')!;
const titleOverlay = document.getElementById('title-overlay')!;
const titleBest = document.getElementById('title-best')!;
const btnStart = document.getElementById('btn-start')!;

const gameoverOverlay = document.getElementById('gameover-overlay')!;
const goBadge = document.getElementById('go-badge')!;
const goReason = document.getElementById('go-reason')!;
const goScore = document.getElementById('go-score')!;
const goDist = document.getElementById('go-dist')!;
const goBest = document.getElementById('go-best')!;
const goFlips = document.getElementById('go-flips')!;
const goLaundry = document.getElementById('go-laundry')!;
const goTanks = document.getElementById('go-tanks')!;
const goChai = document.getElementById('go-chai')!;
const btnRetry = document.getElementById('btn-retry')!;
const pauseOverlay = document.getElementById('pause-overlay')!;

let toastTimer = 0;

function showStunt(ev: StuntEvent): void {
  clearTimeout(toastTimer);
  stuntTitle.textContent = ev.title;
  stuntDetail.textContent = ev.detail;
  stuntToast.className = `stunt-toast ${ev.accent}`;
  toastTimer = window.setTimeout(() => {
    stuntToast.classList.add('hidden');
  }, 1350);
}

function updateHud(snap: HudSnapshot): void {
  hudScore.textContent = snap.score.toLocaleString();
  hudDist.textContent = `${snap.distance}m`;
  hudBest.textContent = snap.best.toLocaleString();
  titleBest.textContent = snap.best.toLocaleString();
  hudSpeed.textContent = `${snap.speedKmh} km/h`;
  hudBoostFill.style.width = `${snap.boost}%`;
  hudZone.textContent = snap.zoneLabel;
  hudZone.style.borderColor = `${snap.zoneAccent}88`;
  btnMute.textContent = snap.muted ? '🔇' : '🔊';

  if (snap.combo > 1) {
    hudCombo.textContent = `×${snap.combo}`;
    hudCombo.classList.remove('hidden');
  } else {
    hudCombo.classList.add('hidden');
  }

  const isPlaying = snap.phase === 'playing';
  titleOverlay.classList.toggle('hidden', snap.phase !== 'title');
  pauseOverlay.classList.toggle('hidden', !snap.paused);
  gameoverOverlay.classList.toggle('hidden', snap.phase !== 'gameover');
  hud.classList.toggle('hidden', !isPlaying);
  touchControls.classList.toggle('hidden', !isPlaying);

  if (snap.phase === 'gameover') {
    goBadge.textContent = snap.isNewBest ? '🏆 NEW RECORD!' : 'METER DOWN!';
    goBadge.className = `eyebrow ${snap.isNewBest ? 'gold' : 'rose'}`;
    goReason.textContent = snap.deathReason || 'Better luck next ride!';
    goScore.textContent = snap.score.toLocaleString();
    goDist.textContent = `${snap.distance}m`;
    goBest.textContent = snap.best.toLocaleString();
    goFlips.textContent = String(snap.flips);
    goLaundry.textContent = String(snap.clotheslines);
    goTanks.textContent = String(snap.tanks);
    goChai.textContent = String(snap.chai);
  }
}

const game = new AutoParkourGame(canvasWrap, updateHud, showStunt);

btnStart.addEventListener('click', () => game.start());
btnRetry.addEventListener('click', () => game.start());
document.getElementById('btn-resume')!.addEventListener('click', () => game.setPaused(false));

// Pause when the player switches to another tab or app.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) game.setPaused(true);
});
btnHorn.addEventListener('click', () => game.honk());
btnMute.addEventListener('click', () => game.toggleMute());

function bindHold(id: string, key: 'left' | 'right' | 'jump' | 'boost'): void {
  const el = document.getElementById(id)!;
  const down = (e: Event) => {
    e.preventDefault();
    game.setInput(key, true);
  };
  const up = (e: Event) => {
    e.preventDefault();
    game.setInput(key, false);
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', up);
}

bindHold('touch-left', 'left');
bindHold('touch-right', 'right');
bindHold('touch-boost', 'boost');
bindHold('touch-jump', 'jump');
