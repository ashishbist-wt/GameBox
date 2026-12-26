import { ChappalDriftEngine, GameMode, HudSnapshot } from './game/engine';

const STORAGE_KEY = 'chappal_drift_best_v1';

interface BestRecord {
  score: number;
  distance: number;
}

function loadBest(): BestRecord {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{"score":0,"distance":0}') as BestRecord;
  } catch {
    return { score: 0, distance: 0 };
  }
}

function saveBest(rec: BestRecord): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rec));
  } catch {
    // ignore storage errors
  }
}

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const screenFx = document.getElementById('screen-fx')!;
const popups = document.getElementById('floating-popups')!;
const hud = document.getElementById('hud')!;
const titleOverlay = document.getElementById('title-overlay')!;
const pauseOverlay = document.getElementById('pause-overlay')!;
const gameoverOverlay = document.getElementById('gameover-overlay')!;

const hudHearts = document.getElementById('hud-hearts')!;
const hudShield = document.getElementById('hud-shield')!;
const hudScore = document.getElementById('hud-score')!;
const hudChai = document.getElementById('hud-chai')!;
const hudZone = document.getElementById('hud-zone')!;
const hudCombo = document.getElementById('hud-combo')!;
const hudSpeed = document.getElementById('hud-speed')!;
const hudDist = document.getElementById('hud-dist')!;
const hudTurboFill = document.getElementById('hud-turbo-fill')!;
const hudTurboText = document.getElementById('hud-turbo-text')!;
const btnMute = document.getElementById('btn-mute')!;
const bestScoreEl = document.getElementById('best-score')!;
const bestDistEl = document.getElementById('best-dist')!;

let best = loadBest();
function renderBest(): void {
  bestScoreEl.textContent = String(best.score);
  bestDistEl.textContent = `${best.distance} m`;
}
renderBest();

function showPopup(text: string, color: 'gold' | 'cyan' | 'pink' = 'gold'): void {
  const el = document.createElement('div');
  el.className = `popup ${color}`;
  el.textContent = text;
  popups.appendChild(el);
  if (popups.children.length > 3) popups.firstChild?.remove();
  setTimeout(() => el.remove(), 1100);
}

function setMode(mode: GameMode): void {
  titleOverlay.classList.toggle('hidden', mode !== 'title');
  pauseOverlay.classList.toggle('hidden', mode !== 'paused');
  gameoverOverlay.classList.toggle('hidden', mode !== 'gameover');
  hud.classList.toggle('hidden', mode !== 'playing' && mode !== 'paused');
  if (mode === 'title') {
    screenFx.className = '';
    renderBest();
  }
}

const last = {
  hearts: '',
  shield: false,
  score: '',
  chai: -1,
  speed: -1,
  dist: -1,
  turbo: -1,
  combo: -1,
  zone: '',
};

function updateHud(h: HudSnapshot): void {
  const hk = `${h.hearts}/${h.maxHearts}`;
  if (hk !== last.hearts) {
    last.hearts = hk;
    let html = '';
    for (let i = 0; i < h.maxHearts; i++) {
      html += `<span class="heart${i >= h.hearts ? ' lost' : ''}">♥</span>`;
    }
    hudHearts.innerHTML = html;
  }
  if (h.shield !== last.shield) {
    last.shield = h.shield;
    hudShield.classList.toggle('hidden', !h.shield);
  }
  const sc = String(h.score);
  if (sc !== last.score) {
    last.score = sc;
    hudScore.textContent = sc;
  }
  if (h.chai !== last.chai) {
    last.chai = h.chai;
    hudChai.textContent = String(h.chai);
  }
  if (h.speedKmh !== last.speed) {
    last.speed = h.speedKmh;
    hudSpeed.textContent = String(h.speedKmh);
  }
  if (h.distance !== last.dist) {
    last.dist = h.distance;
    hudDist.textContent = String(h.distance);
  }
  const tp = Math.round(h.turbo * 100);
  if (tp !== last.turbo) {
    last.turbo = tp;
    hudTurboFill.style.width = `${tp}%`;
    hudTurboText.textContent = `${tp}%`;
  }
  if (h.combo !== last.combo) {
    last.combo = h.combo;
    hudCombo.classList.toggle('hidden', h.combo <= 1);
    hudCombo.textContent = `DRIFT ×${h.combo}`;
  }
  if (h.zone !== last.zone) {
    last.zone = h.zone;
    hudZone.textContent = h.zone;
  }
}

const engine = new ChappalDriftEngine(canvas, {
  onModeChange: setMode,
  onHudUpdate: updateHud,
  onPopup: showPopup,
  onMuteChange: (muted) => {
    btnMute.textContent = muted ? '🔇' : '🔊';
  },
  onScreenFx: (fx) => {
    screenFx.className = fx;
  },
  onGameOver: (res) => {
    best = {
      score: Math.max(best.score, res.score),
      distance: Math.max(best.distance, res.distance),
    };
    saveBest(best);
    document.getElementById('go-sub')!.textContent = res.cause;
    document.getElementById('go-stats')!.innerHTML = `
      <div class="stat-box"><div class="s-label">Score</div><div class="s-val">${res.score}</div></div>
      <div class="stat-box"><div class="s-label">Distance</div><div class="s-val">${res.distance} m</div></div>
      <div class="stat-box"><div class="s-label">Chai</div><div class="s-val">${res.chai}</div></div>
      <div class="stat-box"><div class="s-label">Close Calls</div><div class="s-val">${res.closeCalls}</div></div>
    `;
  },
});

document.getElementById('btn-play')!.addEventListener('click', () => engine.startRun());
document.getElementById('btn-pause')!.addEventListener('click', () => engine.setPaused(true));
document.getElementById('btn-resume')!.addEventListener('click', () => engine.setPaused(false));
document.getElementById('btn-restart-pause')!.addEventListener('click', () => engine.startRun());
document.getElementById('btn-menu-pause')!.addEventListener('click', () => engine.returnToTitle());
document.getElementById('btn-retry')!.addEventListener('click', () => engine.startRun());
document.getElementById('btn-menu-go')!.addEventListener('click', () => engine.returnToTitle());
btnMute.addEventListener('click', () => engine.toggleMute());

// Pause when the player switches to another tab or app.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) engine.setPaused(true);
});

// Touch bindings
function bindTouch(id: string, control: 'left' | 'right' | 'drift' | 'turbo'): void {
  const el = document.getElementById(id)!;
  el.addEventListener('touchstart', (e) => {
    e.preventDefault();
    engine.setTouch(control, true);
  });
  el.addEventListener('touchend', (e) => {
    e.preventDefault();
    engine.setTouch(control, false);
  });
  el.addEventListener('touchcancel', () => engine.setTouch(control, false));
}

bindTouch('tbtn-left', 'left');
bindTouch('tbtn-right', 'right');
bindTouch('tbtn-drift', 'drift');
bindTouch('tbtn-turbo', 'turbo');
