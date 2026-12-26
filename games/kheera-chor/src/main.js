import { GameEngine } from './game/engine.js';
import { LEVELS, SABJI_TYPES } from './game/levels.js';

const STORAGE_KEY = 'sabji_chor_progress_v1';

function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveProgress(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

const canvas = document.getElementById('game-canvas');
const worldLabels = document.getElementById('world-labels');
const screenFx = document.getElementById('screen-fx');
const hud = document.getElementById('hud');
const titleOverlay = document.getElementById('title-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const winOverlay = document.getElementById('win-overlay');
const loseOverlay = document.getElementById('lose-overlay');
const levelSelector = document.getElementById('level-selector');
const sabjiStrip = document.getElementById('sabji-strip');
const toastContainer = document.getElementById('toast-container');

function renderSabjiLegend() {
  if (!sabjiStrip) return;
  sabjiStrip.innerHTML = Object.values(SABJI_TYPES)
    .map(
      (s) =>
        `<span class="sabji-chip"><span class="dot" style="background:${s.color}"></span>${s.name} <b>+${s.points}</b></span>`
    )
    .join('');
}

const hudHearts = document.getElementById('hud-hearts');
const hudKheera = document.getElementById('hud-kheera');
const hudGolden = document.getElementById('hud-golden');
const hudScore = document.getElementById('hud-score');
const hudPebbles = document.getElementById('hud-pebbles');
const hudTime = document.getElementById('hud-time');
const hudStamina = document.getElementById('hud-stamina');
const hudBoostWrap = document.getElementById('hud-boost-wrap');
const hudBoost = document.getElementById('hud-boost');
const statusBanner = document.getElementById('status-banner');
const btnMute = document.getElementById('btn-mute');

let progress = loadProgress();
let selectedLevel = 0;

function showToast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  toastContainer.appendChild(el);
  if (toastContainer.children.length > 3) {
    toastContainer.firstChild.remove();
  }
  setTimeout(() => el.remove(), 1950);
}

function renderLevelSelector() {
  levelSelector.innerHTML = '';
  LEVELS.forEach((lv, idx) => {
    const rec = progress[lv.id] || { stars: 0, bestScore: 0 };
    const btn = document.createElement('button');
    btn.className = `level-pill${idx === selectedLevel ? ' active' : ''}`;
    const starStr = '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars);
    btn.innerHTML = `
      <div class="lp-num">Night ${lv.id}</div>
      <div class="lp-name">${lv.name}</div>
      <div class="lp-stars">${starStr}</div>
    `;
    btn.addEventListener('click', () => {
      selectedLevel = idx;
      renderSabjiLegend();
renderLevelSelector();
      engine.previewLevel(idx);
    });
    levelSelector.appendChild(btn);
  });
}

function setOverlay(mode) {
  titleOverlay.classList.toggle('hidden', mode !== 'title');
  pauseOverlay.classList.toggle('hidden', mode !== 'paused');
  winOverlay.classList.toggle('hidden', mode !== 'win');
  loseOverlay.classList.toggle('hidden', mode !== 'lose');
  hud.classList.toggle('hidden', mode !== 'playing' && mode !== 'paused');
  if (mode === 'title') {
    lastHud.hidden = null;
    screenFx.className = '';
    renderSabjiLegend();
renderLevelSelector();
  }
}

const lastHud = {
  heartsKey: '',
  kheera: '',
  golden: '',
  score: '',
  pebbles: '',
  timeStr: '',
  staminaPct: -1,
  boostPct: -1,
  status: null,
  hidden: null,
};

function updateHud(d) {
  const heartsKey = `${d.hearts}/${d.maxHearts}`;
  if (heartsKey !== lastHud.heartsKey) {
    lastHud.heartsKey = heartsKey;
    let heartsHtml = '';
    for (let i = 0; i < d.maxHearts; i++) {
      heartsHtml += `<span class="heart${i >= d.hearts ? ' lost' : ''}">♥</span>`;
    }
    hudHearts.innerHTML = heartsHtml;
  }

  const kheeraStr = `${d.stolen} / ${d.target}`;
  if (kheeraStr !== lastHud.kheera) {
    lastHud.kheera = kheeraStr;
    hudKheera.textContent = kheeraStr;
  }
  const goldenStr = String(d.goldenStolen);
  if (goldenStr !== lastHud.golden) {
    lastHud.golden = goldenStr;
    hudGolden.textContent = goldenStr;
  }
  const scoreStr = String(d.score);
  if (scoreStr !== lastHud.score) {
    lastHud.score = scoreStr;
    hudScore.textContent = scoreStr;
  }
  const pebblesStr = String(d.pebbles);
  if (pebblesStr !== lastHud.pebbles) {
    lastHud.pebbles = pebblesStr;
    hudPebbles.textContent = pebblesStr;
  }
  const timeStr = formatTime(d.time);
  if (timeStr !== lastHud.timeStr) {
    lastHud.timeStr = timeStr;
    hudTime.textContent = timeStr;
  }
  const staminaPct = Math.round(d.stamina * 100);
  if (staminaPct !== lastHud.staminaPct) {
    lastHud.staminaPct = staminaPct;
    hudStamina.style.width = `${staminaPct}%`;
  }
  const boostPct = Math.round((d.speedBoostPct || 0) * 100);
  if (boostPct !== lastHud.boostPct) {
    lastHud.boostPct = boostPct;
    if (hudBoostWrap && hudBoost) {
      hudBoostWrap.classList.toggle('hidden', boostPct <= 0);
      hudBoost.style.width = `${boostPct}%`;
    }
  }

  if (d.status !== lastHud.status) {
    lastHud.status = d.status;
    if (d.status) {
      statusBanner.textContent =
        d.status === 'GATE OPEN'
          ? '🚪 GATE OPEN — RUN!'
          : d.status === 'MIRCHI BOOST'
            ? '🌶 MIRCHI SPEED BOOST!'
            : d.status === 'HIDDEN'
              ? '🌿 HIDDEN'
              : '👣 SNEAKING';
      statusBanner.className = `status-banner show ${
        d.status === 'GATE OPEN'
          ? 'gate-state'
          : d.status === 'MIRCHI BOOST'
            ? 'mirchi-state'
            : d.status === 'HIDDEN'
              ? 'hidden-state'
              : 'sneak-state'
      }`;
    } else {
      statusBanner.className = 'status-banner';
    }
  }

  if (d.hidden !== lastHud.hidden) {
    lastHud.hidden = d.hidden;
    if (!screenFx.classList.contains('flash-hit')) {
      screenFx.className = d.hidden ? 'hidden-tint' : '';
    }
  }
}

const engine = new GameEngine(canvas, worldLabels, {
  onModeChange: setOverlay,
  onHudUpdate: updateHud,
  onToast: showToast,
  onMuteChange: (muted) => {
    btnMute.textContent = muted ? '🔇' : '🔊';
  },
  onScreenFlash: (kind) => {
    if (kind === 'hit') {
      screenFx.className = 'flash-hit';
      setTimeout(() => {
        if (screenFx.classList.contains('flash-hit')) {
          screenFx.className = lastHud.hidden ? 'hidden-tint' : '';
        }
      }, 280);
    }
  },
  onWin: (res) => {
    const lv = LEVELS[res.levelIndex];
    const prev = progress[lv.id] || { stars: 0, bestScore: 0 };
    progress[lv.id] = {
      stars: Math.max(prev.stars, res.stars),
      bestScore: Math.max(prev.bestScore, res.score),
    };
    saveProgress(progress);

    const winHindi = document.getElementById('win-hindi');
    const winTitle = document.getElementById('win-title');
    const winStars = document.getElementById('win-stars');
    const winStats = document.getElementById('win-stats');
    const winHaul = document.getElementById('win-haul');
    const btnNext = document.getElementById('btn-next');

    winHindi.textContent = res.isLastLevel ? 'मंडी का राजा!' : 'शाबाश चोर!';
    winTitle.textContent = res.isLastLevel ? 'MASTER CHOR!' : 'ESCAPED!';
    winStars.innerHTML =
      '★'.repeat(res.stars) +
      `<span class="dim">${'★'.repeat(3 - res.stars)}</span>`;
    winStats.innerHTML = `
      <div class="stat-box"><div class="s-label">Total Score</div><div class="s-val gold">${res.score}</div></div>
      <div class="stat-box"><div class="s-label">Time</div><div class="s-val">${formatTime(res.time)}</div></div>
      <div class="stat-box"><div class="s-label">Sabjis</div><div class="s-val">${res.stolen} / ${res.totalSabjis}</div></div>
      <div class="stat-box"><div class="s-label">Shahi (Gold)</div><div class="s-val gold">${res.goldenStolen}</div></div>
    `;
    if (winHaul) {
      winHaul.innerHTML = Object.entries(res.stolenCounts || {})
        .map(([key, count]) => {
          const meta = SABJI_TYPES[key];
          if (!meta) return '';
          return `<span class="sabji-chip"><span class="dot" style="background:${meta.color}"></span>${meta.name} ×${count}</span>`;
        })
        .join('');
    }
    btnNext.style.display = res.isLastLevel ? 'none' : 'inline-flex';
  },
  onLose: (res) => {
    const sub = document.getElementById('lose-sub');
    const stats = document.getElementById('lose-stats');
    sub.textContent =
      res.sourceName === 'Sheru'
        ? 'Sheru chased you right out of the khet!'
        : `${res.sourceName}'s flying chappal got the last laugh.`;
    stats.innerHTML = `
      <div class="stat-box"><div class="s-label">Sabjis</div><div class="s-val">${res.stolen} / ${res.target}</div></div>
      <div class="stat-box"><div class="s-label">Score</div><div class="s-val gold">${res.score}</div></div>
    `;
  },
});

// Wire buttons
document.getElementById('btn-play').addEventListener('click', () => {
  engine.startLevel(selectedLevel);
});
document.getElementById('btn-pause').addEventListener('click', () => {
  engine.setPaused(true);
});
document.getElementById('btn-resume').addEventListener('click', () => {
  engine.setPaused(false);
});
document.getElementById('btn-restart-pause').addEventListener('click', () => {
  engine.startLevel(selectedLevel);
});
document.getElementById('btn-menu-pause').addEventListener('click', () => {
  engine.returnToTitle();
});
document.getElementById('btn-next').addEventListener('click', () => {
  selectedLevel = Math.min(LEVELS.length - 1, selectedLevel + 1);
  engine.startLevel(selectedLevel);
});
document.getElementById('btn-replay-win').addEventListener('click', () => {
  engine.startLevel(selectedLevel);
});
document.getElementById('btn-menu-win').addEventListener('click', () => {
  engine.returnToTitle();
});
document.getElementById('btn-retry').addEventListener('click', () => {
  engine.startLevel(selectedLevel);
});
document.getElementById('btn-menu-lose').addEventListener('click', () => {
  engine.returnToTitle();
});
btnMute.addEventListener('click', () => engine.toggleMute());

// Pause when the player switches to another tab or app.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) engine.setPaused(true);
});

// Disable context menu on canvas so right-click can toss pebbles
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// Touch joystick & buttons
const touchPad = document.getElementById('touch-pad');
const touchKnob = document.getElementById('touch-knob');
let padTouchId = null;

function updateTouchPad(clientX, clientY) {
  const rect = touchPad.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.42;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  touchKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  engine.setTouchMove(dx / maxR, dy / maxR);
}

touchPad.addEventListener('touchstart', (e) => {
  if (padTouchId !== null) return;
  const t = e.changedTouches[0];
  padTouchId = t.identifier;
  updateTouchPad(t.clientX, t.clientY);
});
window.addEventListener('touchmove', (e) => {
  if (padTouchId === null) return;
  for (const t of e.changedTouches) {
    if (t.identifier === padTouchId) {
      updateTouchPad(t.clientX, t.clientY);
      break;
    }
  }
});
window.addEventListener('touchend', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === padTouchId) {
      padTouchId = null;
      touchKnob.style.transform = 'translate(-50%, -50%)';
      engine.setTouchMove(0, 0);
      break;
    }
  }
});

const tbtnSneak = document.getElementById('tbtn-sneak');
tbtnSneak.addEventListener('touchstart', (e) => {
  e.preventDefault();
  engine.setTouchSneak(true);
});
tbtnSneak.addEventListener('touchend', () => engine.setTouchSneak(false));
document.getElementById('tbtn-pebble').addEventListener('touchstart', (e) => {
  e.preventDefault();
  engine.throwPebble();
});
document.getElementById('tbtn-dash').addEventListener('touchstart', (e) => {
  e.preventDefault();
  engine.triggerDash();
});

renderSabjiLegend();
renderLevelSelector();
