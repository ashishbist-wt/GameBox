import { JungleYatraEngine } from './game/engine';
import { JungleRenderer } from './game/renderer';
import { BEAST_POWERS, type HudSnapshot, type InputState, type PowerId } from './game/types';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hud = document.getElementById('hud') as HTMLDivElement;
const titleOverlay = document.getElementById('title-overlay') as HTMLDivElement;
const pauseOverlay = document.getElementById('pause-overlay') as HTMLDivElement;
const victoryOverlay = document.getElementById('victory-overlay') as HTMLDivElement;
const gameoverOverlay = document.getElementById('gameover-overlay') as HTMLDivElement;

const hudScore = document.getElementById('hud-score') as HTMLElement;
const hudHearts = document.getElementById('hud-hearts') as HTMLElement;
const hudMarigolds = document.getElementById('hud-marigolds') as HTMLElement;
const hudBiome = document.getElementById('hud-biome') as HTMLElement;
const hudMilestone = document.getElementById('hud-milestone') as HTMLElement;
const hudTime = document.getElementById('hud-time') as HTMLElement;
const journeyFill = document.getElementById('journey-fill') as HTMLElement;
const journeyRunner = document.getElementById('journey-runner') as HTMLElement;
const zoneBanner = document.getElementById('zone-banner') as HTMLElement;
const zoneHindi = document.getElementById('zone-hindi') as HTMLElement;
const zoneTitle = document.getElementById('zone-title') as HTMLElement;
const diceBanner = document.getElementById('dice-banner') as HTMLElement;

const titleBestScore = document.getElementById('title-best-score') as HTMLElement;
const titleBestTime = document.getElementById('title-best-time') as HTMLElement;
const victoryStats = document.getElementById('victory-stats') as HTMLElement;
const victorySub = document.getElementById('victory-sub') as HTMLElement;
const goStats = document.getElementById('go-stats') as HTMLElement;
const goSub = document.getElementById('go-sub') as HTMLElement;

const btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
const btnMuteTitle = document.getElementById('btn-mute-title') as HTMLButtonElement;
const pwrBeast = document.getElementById('pwr-beast') as HTMLButtonElement;
const beastIcon = document.getElementById('beast-icon') as HTMLElement;
const beastName = document.getElementById('beast-name') as HTMLElement;
const beastCharges = document.getElementById('beast-charges') as HTMLElement;
const beastCd = document.getElementById('cd-beast') as HTMLElement;
const bossHud = document.getElementById('boss-hud') as HTMLDivElement;
const bossTitle = document.getElementById('boss-title') as HTMLElement;
const bossReward = document.getElementById('boss-reward') as HTMLElement;
const bossBarFill = document.getElementById('boss-bar-fill') as HTMLElement;
const spiritStrip = document.getElementById('spirit-strip') as HTMLDivElement;
let lastSpiritSig = '';

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

let lastPhase = 'title';

function updatePowerButton(id: PowerId, cd: number, active: boolean): void {
  const btn = document.getElementById(`pwr-${id}`) as HTMLButtonElement;
  const cdEl = document.getElementById(`cd-${id}`) as HTMLElement;
  btn.classList.toggle('is-active', active);
  const onCd = cd > 0.05;
  btn.classList.toggle('on-cd', onCd);
  if (onCd) {
    cdEl.textContent = cd >= 1 ? `${Math.ceil(cd)}` : cd.toFixed(1);
  }
}

function updateHud(s: HudSnapshot): void {
  titleBestScore.textContent = String(s.bestScore);
  titleBestTime.textContent = s.bestTimeSec !== null ? formatTime(s.bestTimeSec) : '—';
  btnMute.textContent = s.muted ? '🔇' : '🔊';
  btnMuteTitle.textContent = s.muted ? '🔇 Sound Off' : '🔊 Sound On';

  hud.classList.toggle('hidden', s.phase === 'title');
  titleOverlay.classList.toggle('hidden', s.phase !== 'title');
  pauseOverlay.classList.toggle('hidden', s.phase !== 'paused');
  victoryOverlay.classList.toggle('hidden', s.phase !== 'victory');
  gameoverOverlay.classList.toggle('hidden', s.phase !== 'gameover');

  hudScore.textContent = String(s.score);
  hudMarigolds.textContent = String(s.marigolds);
  hudBiome.textContent = s.biomeName;
  hudMilestone.textContent = `${s.milestone} / 100`;
  hudTime.textContent = formatTime(s.elapsedSec);

  const pct = Math.max(1, Math.min(100, s.milestone));
  journeyFill.style.width = `${pct}%`;
  journeyRunner.style.left = `${pct}%`;

  let heartsHtml = '';
  for (let i = 0; i < s.maxHearts; i++) {
    heartsHtml += `<span class="${i < s.hearts ? '' : 'heart-off'}">❤️</span>`;
  }
  hudHearts.innerHTML = heartsHtml;

  if (s.zoneBanner && s.phase === 'playing') {
    zoneBanner.classList.remove('hidden');
    zoneHindi.textContent = s.zoneBanner.hindi;
    zoneTitle.textContent = `${s.zoneBanner.name} · Milestone ${s.zoneBanner.milestone}`;
  } else {
    zoneBanner.classList.add('hidden');
  }

  if (s.activeBoss && s.phase === 'playing') {
    const meta = BEAST_POWERS[s.activeBoss.kind];
    bossHud.classList.remove('hidden');
    bossTitle.textContent = `👑 STAGE ${s.activeBoss.stage} · ${s.activeBoss.name.toUpperCase()} (${s.activeBoss.hindi})`;
    bossReward.textContent = `Unlocks: ${meta.icon} ${s.activeBoss.rewardMove} ∞`;
    const bpct = Math.max(0, Math.min(100, (s.activeBoss.hp / s.activeBoss.maxHp) * 100));
    bossBarFill.style.width = `${bpct}%`;
  } else {
    bossHud.classList.add('hidden');
  }

  if (s.diceRollingText && s.phase === 'playing') {
    diceBanner.classList.remove('hidden');
    diceBanner.textContent = `🎲 ${s.diceRollingText}`;
  } else {
    diceBanner.classList.add('hidden');
  }

  updatePowerButton('dash', s.cooldowns.dash, s.dashActive);
  updatePowerButton('shield', s.cooldowns.shield, s.shieldActive);
  updatePowerButton('flute', s.cooldowns.flute, false);
  updatePowerButton('gulli', s.cooldowns.gulli, false);

  if (s.beastPower) {
    const meta = BEAST_POWERS[s.beastPower.kind];
    pwrBeast.classList.remove('is-empty');
    pwrBeast.classList.add('is-active');
    pwrBeast.style.setProperty('--beast-color', meta.accent);
    pwrBeast.title = `${meta.name}: ${meta.moveName} (R / C) · Passive: ${meta.passiveLabel}`;
    beastIcon.textContent = meta.icon;
    beastName.textContent = meta.moveName.split(' ')[1] || meta.moveName;
    beastCharges.classList.remove('hidden');
    beastCharges.textContent = s.beastPower.permanent ? '∞' : `×${s.beastPower.charges}`;
    const onCd = s.beastCooldown > 0.05;
    pwrBeast.classList.toggle('on-cd', onCd);
    if (onCd) beastCd.textContent = s.beastCooldown.toFixed(1);
  } else {
    pwrBeast.classList.add('is-empty');
    pwrBeast.classList.remove('is-active', 'on-cd');
    pwrBeast.title = 'Defeat an animal or Stage Boss to steal its power!';
    beastIcon.textContent = '✨';
    beastName.textContent = 'Spirit';
    beastCharges.classList.add('hidden');
  }

  // Unlocked permanent Boss Spirits switcher chips
  const sig = `${s.unlockedSpirits.join(',')}|${s.beastPower?.kind ?? ''}|${s.beastPower?.permanent ? 'p' : 't'}`;
  if (sig !== lastSpiritSig) {
    lastSpiritSig = sig;
    if (s.unlockedSpirits.length === 0) {
      spiritStrip.classList.add('hidden');
      spiritStrip.innerHTML = '';
    } else {
      spiritStrip.classList.remove('hidden');
      spiritStrip.innerHTML = '';
      for (const kind of s.unlockedSpirits) {
        const meta = BEAST_POWERS[kind];
        const chip = document.createElement('button');
        chip.type = 'button';
        const isSel = s.beastPower?.kind === kind && Boolean(s.beastPower.permanent);
        chip.className = `spirit-chip${isSel ? ' is-selected' : ''}`;
        chip.textContent = `${meta.icon} ${meta.moveName.split(' ')[1] || meta.moveName}`;
        chip.title = `Switch to permanent ${meta.name} (${meta.passiveLabel})`;
        chip.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          engine.selectBeastPower(kind);
        });
        spiritStrip.appendChild(chip);
      }
    }
  }

  if (s.phase === 'victory' && lastPhase !== 'victory') {
    victorySub.textContent = `Reached Shrine 100 in ${formatTime(s.stats.elapsedSec)}! Best: ${
      s.bestTimeSec !== null ? formatTime(s.bestTimeSec) : formatTime(s.stats.elapsedSec)
    }`;
    victoryStats.innerHTML = `
      <div class="stat-box"><span>SCORE</span><strong>${s.stats.score}</strong></div>
      <div class="stat-box"><span>TIME</span><strong>${formatTime(s.stats.elapsedSec)}</strong></div>
      <div class="stat-box"><span>BOSSES DEFEATED</span><strong>${s.stats.bossesDefeated} / 5</strong></div>
      <div class="stat-box"><span>BEASTS DEFEATED</span><strong>${s.stats.animalsDefeated}</strong></div>
      <div class="stat-box"><span>SPIRIT POWERS USED</span><strong>${s.stats.beastPowersUsed}</strong></div>
      <div class="stat-box"><span>DICE / KNOCKBACKS</span><strong>${s.stats.diceRolled} / ${s.stats.timesKnockedBack}</strong></div>
    `;
  }

  if (s.phase === 'gameover' && lastPhase !== 'gameover') {
    goSub.textContent = s.failReason || 'The wild animals pushed you back!';
    goStats.innerHTML = `
      <div class="stat-box"><span>FURTHEST</span><strong>${s.stats.furthestMilestone} / 100</strong></div>
      <div class="stat-box"><span>SCORE</span><strong>${s.stats.score}</strong></div>
      <div class="stat-box"><span>BEASTS DEFEATED</span><strong>${s.stats.animalsDefeated}</strong></div>
      <div class="stat-box"><span>SPIRIT POWERS</span><strong>${s.stats.beastPowersUsed}</strong></div>
    `;
  }

  lastPhase = s.phase;
}

const renderer = new JungleRenderer(canvas);
const engine = new JungleYatraEngine({ onHudUpdate: updateHud });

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

// Input handling
const held = {
  left: false,
  right: false,
  down: false,
  jump: false,
};
const queued = {
  jump: false,
  dash: false,
  shield: false,
  flute: false,
  gulli: false,
  beast: false,
};

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
    e.preventDefault();
  }
  if (code === 'KeyM') {
    engine.toggleMute();
    return;
  }
  if (code === 'Escape' || code === 'KeyP') {
    engine.togglePause();
    return;
  }
  if (engine.phase === 'title' && (code === 'Space' || code === 'Enter')) {
    engine.startRun();
    return;
  }
  if (code === 'ArrowLeft' || code === 'KeyA') held.left = true;
  if (code === 'ArrowRight' || code === 'KeyD') held.right = true;
  if (code === 'ArrowDown' || code === 'KeyS') held.down = true;
  if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
    if (!held.jump) queued.jump = true;
    held.jump = true;
  }
  if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') queued.dash = true;
  if (code === 'KeyE' || code === 'KeyJ') queued.shield = true;
  if (code === 'KeyF' || code === 'KeyL') queued.flute = true;
  if (code === 'KeyQ' || code === 'KeyX' || code === 'KeyZ') queued.gulli = true;
  if (code === 'KeyR' || code === 'KeyC') queued.beast = true;
  if (code === 'Tab') {
    e.preventDefault();
    engine.cycleBeastPower();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') held.left = false;
  if (code === 'ArrowRight' || code === 'KeyD') held.right = false;
  if (code === 'ArrowDown' || code === 'KeyS') held.down = false;
  if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') held.jump = false;
});

// UI Buttons
document.getElementById('btn-play')?.addEventListener('click', () => engine.startRun());
document.getElementById('btn-resume')?.addEventListener('click', () => engine.togglePause());
document.getElementById('btn-restart-pause')?.addEventListener('click', () => engine.startRun());
document.getElementById('btn-menu-pause')?.addEventListener('click', () => engine.returnToTitle());
document.getElementById('btn-play-again')?.addEventListener('click', () => engine.startRun());
document.getElementById('btn-menu-victory')?.addEventListener('click', () => engine.returnToTitle());
document.getElementById('btn-retry')?.addEventListener('click', () => engine.startRun());
document.getElementById('btn-menu-go')?.addEventListener('click', () => engine.returnToTitle());
document.getElementById('btn-pause')?.addEventListener('click', () => engine.togglePause());

// Pause when the player switches to another tab or app.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && engine.phase === 'playing') engine.togglePause();
});
btnMute.addEventListener('click', () => engine.toggleMute());
btnMuteTitle.addEventListener('click', () => engine.toggleMute());

// Power buttons (mouse/touch)
const powerTriggers: [string, keyof typeof queued][] = [
  ['pwr-dash', 'dash'],
  ['pwr-shield', 'shield'],
  ['pwr-flute', 'flute'],
  ['pwr-gulli', 'gulli'],
  ['pwr-beast', 'beast'],
];
for (const [id, key] of powerTriggers) {
  document.getElementById(id)?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    queued[key] = true;
  });
}

// Touch movement controls
function bindTouchHold(id: string, key: keyof typeof held, pulseJump = false): void {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (pulseJump && !held.jump) queued.jump = true;
    held[key] = true;
  });
  const release = () => {
    held[key] = false;
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('pointerleave', release);
}
bindTouchHold('touch-left', 'left');
bindTouchHold('touch-right', 'right');
bindTouchHold('touch-duck', 'down');
bindTouchHold('touch-jump', 'jump', true);

// Main animation loop
let lastFrame = performance.now();
function loop(now: number): void {
  const dt = (now - lastFrame) / 1000;
  lastFrame = now;

  const input: InputState = {
    left: held.left,
    right: held.right,
    down: held.down,
    jumpHeld: held.jump,
    jumpPressed: queued.jump,
    dashPressed: queued.dash,
    shieldPressed: queued.shield,
    flutePressed: queued.flute,
    gulliPressed: queued.gulli,
    beastPressed: queued.beast,
  };
  queued.jump = false;
  queued.dash = false;
  queued.shield = false;
  queued.flute = false;
  queued.gulli = false;
  queued.beast = false;

  engine.step(dt, input);
  renderer.render(engine);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
