import { BhelBuilderGame } from './game';
import type { HudSnapshot } from './types';

function mustGet<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing required element #${id}`);
  return el as T;
}

const canvas = mustGet<HTMLCanvasElement>('game-canvas');
const hud = mustGet<HTMLElement>('hud');
const hintBar = mustGet<HTMLElement>('hint-bar');
const titleOverlay = mustGet<HTMLElement>('title-overlay');
const pauseOverlay = mustGet<HTMLElement>('pause-overlay');
const gameoverOverlay = mustGet<HTMLElement>('gameover-overlay');

const hudScore = mustGet<HTMLElement>('hud-score');
const hudBest = mustGet<HTMLElement>('hud-best');
const hudCombo = mustGet<HTMLElement>('hud-combo');
const hudWave = mustGet<HTMLElement>('hud-wave');
const hudNapkins = mustGet<HTMLElement>('hud-napkins');

const titleBest = mustGet<HTMLElement>('title-best');
const titleServed = mustGet<HTMLElement>('title-served');

const btnPlay = mustGet<HTMLButtonElement>('btn-play');
const btnMute = mustGet<HTMLButtonElement>('btn-mute');
const btnMuteTitle = mustGet<HTMLButtonElement>('btn-mute-title');
const btnPause = mustGet<HTMLButtonElement>('btn-pause');
const btnResume = mustGet<HTMLButtonElement>('btn-resume');
const btnRestartPause = mustGet<HTMLButtonElement>('btn-restart-pause');
const btnMenuPause = mustGet<HTMLButtonElement>('btn-menu-pause');
const btnRetry = mustGet<HTMLButtonElement>('btn-retry');
const btnMenuGo = mustGet<HTMLButtonElement>('btn-menu-go');

const goBadge = mustGet<HTMLElement>('go-badge');
const goTitle = mustGet<HTMLElement>('go-title');
const goSub = mustGet<HTMLElement>('go-sub');
const goNewBest = mustGet<HTMLElement>('go-new-best');
const goStats = mustGet<HTMLElement>('go-stats');

function renderNapkins(count: number, max: number): void {
  hudNapkins.innerHTML = '';
  for (let i = 0; i < max; i++) {
    const span = document.createElement('span');
    span.className = i < count ? 'napkin-icon' : 'napkin-icon lost';
    span.setAttribute('aria-hidden', 'true');
    hudNapkins.appendChild(span);
  }
}

function updateMuteUi(muted: boolean): void {
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMuteTitle.textContent = muted ? '🔇 Sound Off' : '🔊 Sound On';
}

let game: BhelBuilderGame | null = null;

function syncHud(snap: HudSnapshot): void {
  hudScore.textContent = snap.score.toLocaleString();
  hudBest.textContent = snap.bestScore.toLocaleString();
  hudWave.textContent = String(snap.wave);
  titleBest.textContent = snap.bestScore.toLocaleString();
  titleServed.textContent = `${game ? game.getLastServedCount() : snap.served} served`;
  updateMuteUi(snap.muted);

  if (snap.combo >= 2) {
    hudCombo.textContent = `×${snap.combo}`;
    hudCombo.classList.remove('hidden');
  } else {
    hudCombo.classList.add('hidden');
  }

  renderNapkins(snap.napkins, snap.maxNapkins);

  // Overlays
  const showHud = snap.mode === 'playing' || snap.mode === 'paused';
  hud.classList.toggle('hidden', !showHud);
  hintBar.classList.toggle('hidden', snap.mode !== 'playing');
  titleOverlay.classList.toggle('hidden', snap.mode !== 'title');
  pauseOverlay.classList.toggle('hidden', snap.mode !== 'paused');
  gameoverOverlay.classList.toggle('hidden', snap.mode !== 'gameover');

  if (snap.mode === 'gameover' && snap.stats) {
    const st = snap.stats;
    if (st.reason === 'spill') {
      goBadge.textContent = 'गिर गया! · CONE SPILLED';
      goTitle.textContent = 'STALL CLOSED!';
      goSub.textContent = 'The midnight sea breeze claimed your final paper napkin.';
    } else if (st.reason === 'patience') {
      goBadge.textContent = 'देर हो गई! · OUT OF PATIENCE';
      goTitle.textContent = 'RUSH OVER!';
      goSub.textContent = 'Too many hungry beachgoers wandered off to the vada pav cart.';
    } else {
      goBadge.textContent = 'गलत ऑर्डर! · OUT OF NAPKINS';
      goTitle.textContent = 'MIX-UP MAYHEM!';
      goSub.textContent = 'Double-check that hanging recipe ticket next shift!';
    }

    goNewBest.classList.toggle('hidden', !st.isNewBest);
    goStats.innerHTML = `
      <div class="stat-box highlight"><span>SCORE</span><strong>${st.score.toLocaleString()}</strong></div>
      <div class="stat-box"><span>BEST</span><strong>${st.bestScore.toLocaleString()}</strong></div>
      <div class="stat-box"><span>WAVE</span><strong>${st.wave}</strong></div>
      <div class="stat-box"><span>SERVED</span><strong>${st.served}</strong></div>
      <div class="stat-box"><span>PERFECT</span><strong>${st.perfects}</strong></div>
      <div class="stat-box"><span>MAX COMBO</span><strong>×${Math.max(1, st.maxCombo)}</strong></div>
    `;
  }
}

game = new BhelBuilderGame(canvas, syncHud);

const activeGame = game;
btnPlay.addEventListener('click', () => activeGame.startGame());
btnRetry.addEventListener('click', () => activeGame.startGame());
btnMute.addEventListener('click', () => activeGame.toggleMute());
btnMuteTitle.addEventListener('click', () => activeGame.toggleMute());
btnPause.addEventListener('click', () => activeGame.togglePause());
btnResume.addEventListener('click', () => activeGame.togglePause());
btnRestartPause.addEventListener('click', () => activeGame.startGame());
btnMenuPause.addEventListener('click', () => activeGame.returnToMenu());
btnMenuGo.addEventListener('click', () => activeGame.returnToMenu());

// Pause when the player switches to another tab or app.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && activeGame.mode === 'playing') activeGame.togglePause();
});
