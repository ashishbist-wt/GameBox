import { STAGES, ZONES } from './game/config';
import { TablaPulseEngine } from './game/engine';
import { TablaRenderer } from './game/renderer';
import type { HudSnapshot, LaneId } from './game/types';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hud = document.getElementById('hud') as HTMLDivElement;
const progressStrip = document.getElementById('progress-strip') as HTMLDivElement;
const progressFill = document.getElementById('progress-fill') as HTMLDivElement;

const titleOverlay = document.getElementById('title-overlay') as HTMLDivElement;
const pauseOverlay = document.getElementById('pause-overlay') as HTMLDivElement;
const clearOverlay = document.getElementById('clear-overlay') as HTMLDivElement;
const victoryOverlay = document.getElementById('victory-overlay') as HTMLDivElement;
const gameoverOverlay = document.getElementById('gameover-overlay') as HTMLDivElement;

const hudScore = document.getElementById('hud-score') as HTMLElement;
const hudMult = document.getElementById('hud-mult') as HTMLElement;
const hudCombo = document.getElementById('hud-combo') as HTMLElement;
const hudFlowFill = document.getElementById('hud-flow-fill') as HTMLDivElement;
const hudStageLabel = document.getElementById('hud-stage-label') as HTMLElement;
const hudProgress = document.getElementById('hud-progress') as HTMLElement;
const btnFever = document.getElementById('btn-fever') as HTMLButtonElement;
const btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
const btnPause = document.getElementById('btn-pause') as HTMLButtonElement;

const stagePicker = document.getElementById('stage-picker') as HTMLDivElement;
const titleBest = document.getElementById('title-best') as HTMLElement;
const clearTitle = document.getElementById('clear-title') as HTMLElement;
const clearRank = document.getElementById('clear-rank') as HTMLElement;
const clearSub = document.getElementById('clear-sub') as HTMLElement;
const clearStats = document.getElementById('clear-stats') as HTMLDivElement;
const victoryRank = document.getElementById('victory-rank') as HTMLElement;
const victoryStats = document.getElementById('victory-stats') as HTMLDivElement;
const goSub = document.getElementById('go-sub') as HTMLElement;
const goStats = document.getElementById('go-stats') as HTMLDivElement;

const renderer = new TablaRenderer(canvas);
let lastPhase = 'title';

const KEY_TO_LANE: Record<string, LaneId> = {};
([0, 1, 2, 3] as LaneId[]).forEach((lane) => {
  const meta = ZONES[lane];
  KEY_TO_LANE[meta.key.toLowerCase()] = lane;
  for (const alt of meta.altKeys) {
    KEY_TO_LANE[alt.toLowerCase()] = lane;
  }
});

function renderStagePicker(s: HudSnapshot): void {
  stagePicker.innerHTML = '';
  STAGES.forEach((st) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `stage-chip${st.index === engine.selectedStageIndex ? ' active' : ''}`;
    btn.role = 'tab';
    btn.ariaSelected = st.index === engine.selectedStageIndex ? 'true' : 'false';
    const best = s.stageBest[st.id];
    btn.innerHTML = `
      <strong>${st.name}</strong>
      <small>${st.bpmStart}→${st.bpmEnd} BPM</small>
      ${best ? `<span class="rank-mini">BEST ${best.rank}</span>` : `<span class="rank-mini">${st.difficulty}</span>`}
    `;
    btn.addEventListener('click', () => {
      engine.selectStage(st.index);
    });
    stagePicker.appendChild(btn);
  });
}

function statsHtml(s: HudSnapshot): string {
  return `
    <div class="stat-box"><span>SCORE</span><strong>${s.stageScore.toLocaleString()}</strong></div>
    <div class="stat-box"><span>ACCURACY</span><strong>${s.accuracy}%</strong></div>
    <div class="stat-box"><span>BEST STREAK</span><strong>${s.bestCombo}×</strong></div>
    <div class="stat-box"><span>PERFECT / MISS</span><strong>${s.perfectCount} / ${s.missCount}</strong></div>
  `;
}

function updateHud(s: HudSnapshot): void {
  btnMute.textContent = s.muted ? '🔇' : '🔊';
  titleBest.textContent = s.bestTotalScore.toLocaleString();

  const isPlayingOrPaused = s.phase === 'playing' || s.phase === 'paused';
  hud.classList.toggle('hidden', !isPlayingOrPaused);
  progressStrip.classList.toggle('hidden', !isPlayingOrPaused);
  titleOverlay.classList.toggle('hidden', s.phase !== 'title');
  pauseOverlay.classList.toggle('hidden', s.phase !== 'paused');
  clearOverlay.classList.toggle('hidden', s.phase !== 'stage_clear');
  victoryOverlay.classList.toggle('hidden', s.phase !== 'victory');
  gameoverOverlay.classList.toggle('hidden', s.phase !== 'gameover');

  if (s.phase === 'title') {
    renderStagePicker(s);
  }

  hudScore.textContent = s.stageScore.toLocaleString();
  hudMult.textContent = `×${s.multiplier}`;
  hudFlowFill.style.width = `${s.flow}%`;
  hudStageLabel.textContent = s.stageName.split(' ')[0].toUpperCase();
  hudProgress.textContent = `${Math.round(s.progress * 100)}%`;
  progressFill.style.width = `${(s.progress * 100).toFixed(1)}%`;

  if (s.combo >= 3) {
    hudCombo.classList.remove('hidden');
    hudCombo.textContent = `${s.combo} STREAK`;
  } else {
    hudCombo.classList.add('hidden');
  }

  btnFever.classList.toggle('hidden', !(s.pulseCharge >= 100 && !s.feverActive));

  if (s.phase === 'stage_clear' && lastPhase !== 'stage_clear') {
    const next = STAGES[s.stageIndex + 1];
    clearTitle.textContent = `${s.stageName.toUpperCase()} DONE!`;
    clearRank.textContent = s.rank;
    clearSub.textContent = next
      ? `Next up: ${next.name} (${next.bpmStart} → ${next.bpmEnd} BPM)`
      : 'Ready for the finale?';
    clearStats.innerHTML = statsHtml(s);
  }

  if (s.phase === 'victory' && lastPhase !== 'victory') {
    victoryRank.textContent = s.rank;
    victoryStats.innerHTML = `
      <div class="stat-box"><span>TOTAL SCORE</span><strong>${s.score.toLocaleString()}</strong></div>
      <div class="stat-box"><span>FINALE ACC</span><strong>${s.accuracy}%</strong></div>
      <div class="stat-box"><span>BEST STREAK</span><strong>${s.bestCombo}×</strong></div>
      <div class="stat-box"><span>PERFECT / MISS</span><strong>${s.perfectCount} / ${s.missCount}</strong></div>
    `;
  }

  if (s.phase === 'gameover' && lastPhase !== 'gameover') {
    goSub.textContent = s.failReason || 'Keep hitting the rims to stay in the pocket.';
    goStats.innerHTML = statsHtml(s);
  }

  lastPhase = s.phase;
}

const engine = new TablaPulseEngine({ onHudUpdate: updateHud });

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

// Multi-touch & mouse pointer support directly on drums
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
  engine.handlePointerDown(x, y);
});

// Low-latency keyboard input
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

  if (key === ' ') {
    e.preventDefault();
    if (engine.phase === 'playing') {
      engine.triggerFever();
    } else if (engine.phase === 'title') {
      engine.startJourney();
    } else if (engine.phase === 'stage_clear') {
      engine.startNextStage();
    } else if (engine.phase === 'gameover') {
      engine.retryStage();
    } else if (engine.phase === 'victory') {
      engine.startJourney(0);
    }
    return;
  }

  if (key === 'enter' && engine.phase !== 'playing') {
    if (engine.phase === 'title') engine.startJourney();
    else if (engine.phase === 'stage_clear') engine.startNextStage();
    else if (engine.phase === 'gameover') engine.retryStage();
    else if (engine.phase === 'victory') engine.startJourney(0);
    return;
  }

  const lane = KEY_TO_LANE[key];
  if (lane !== undefined) {
    e.preventDefault();
    engine.hitLane(lane);
  }
});

// Button bindings
document.getElementById('btn-play')?.addEventListener('click', () => engine.startJourney());
document.getElementById('btn-fever')?.addEventListener('click', () => engine.triggerFever());
document.getElementById('btn-resume')?.addEventListener('click', () => engine.togglePause());
document.getElementById('btn-restart-pause')?.addEventListener('click', () => engine.retryStage());
document.getElementById('btn-menu-pause')?.addEventListener('click', () => engine.returnToMenu());
document.getElementById('btn-next-stage')?.addEventListener('click', () => engine.startNextStage());
document.getElementById('btn-retry-clear')?.addEventListener('click', () => engine.retryStage());
document.getElementById('btn-menu-clear')?.addEventListener('click', () => engine.returnToMenu());
document.getElementById('btn-play-again')?.addEventListener('click', () => engine.startJourney(0));
document.getElementById('btn-menu-victory')?.addEventListener('click', () => engine.returnToMenu());
document.getElementById('btn-retry')?.addEventListener('click', () => engine.retryStage());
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
