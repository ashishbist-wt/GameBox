import './style.css';
import { SoundEngine } from './audio';
import {
  createBlock,
  getDisplayName,
  ITEM_DEFS,
  pickNextItem,
  PX_PER_METER,
  SIGNAL_MILESTONES,
  TERRACE_HALF_W,
} from './items';
import { getBlockBottomY, getBlockTopY, stepPhysics } from './physics';
import { GameRenderer } from './renderer';
import type {
  Block,
  Cloud,
  Crow,
  DropPhase,
  FloatingText,
  GameMode,
  GameOverStats,
  ItemKind,
  Kite,
  Particle,
  Star,
} from './types';

const BEST_SCORE_KEY = 'khelbox:jugaad-tower:best';
const BEST_HEIGHT_KEY = 'khelbox:jugaad-tower:best-height';
const MAX_LIVES = 3;
const PERFECT_DX = 13;
const HOLD_DURATION = 0.8;

interface StoredBest {
  score: number;
  heightM: number;
}

function loadBest(): StoredBest {
  try {
    const score = Number(localStorage.getItem(BEST_SCORE_KEY) || '0') || 0;
    const heightM = Number(localStorage.getItem(BEST_HEIGHT_KEY) || '0') || 0;
    return { score, heightM };
  } catch {
    return { score: 0, heightM: 0 };
  }
}

function saveBest(score: number, heightM: number): void {
  try {
    localStorage.setItem(BEST_SCORE_KEY, String(Math.floor(score)));
    localStorage.setItem(BEST_HEIGHT_KEY, heightM.toFixed(1));
  } catch {
    // ignore storage errors
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

class JugaadTowerGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new GameRenderer();
  private audio = new SoundEngine();

  private viewW = window.innerWidth;
  private viewH = window.innerHeight;
  private dpr = Math.min(window.devicePixelRatio || 1, 2);

  // DOM refs
  private hudEl = document.getElementById('hud')!;
  private hudHeightEl = document.getElementById('hudHeight')!;
  private hudScoreEl = document.getElementById('hudScore')!;
  private hudBestEl = document.getElementById('hudBest')!;
  private signalCardEl = document.getElementById('signalCard')!;
  private hudSignalTagEl = document.getElementById('hudSignalTag')!;
  private hudSignalSubEl = document.getElementById('hudSignalSub')!;
  private hudWindPillEl = document.getElementById('hudWindPill')!;
  private hudWindArrowEl = document.getElementById('hudWindArrow')!;
  private hudWindSpeedEl = document.getElementById('hudWindSpeed')!;
  private hudLivesEl = document.getElementById('hudLives')!;
  private btnMuteEl = document.getElementById('btnMute')!;
  private muteIconEl = document.getElementById('muteIcon')!;
  private btnPauseEl = document.getElementById('btnPause')!;
  private nextBadgeEl = document.getElementById('nextBadge')!;
  private nextNameEl = document.getElementById('nextName')!;
  private controlHintEl = document.getElementById('controlHint')!;

  private titleOverlayEl = document.getElementById('titleOverlay')!;
  private titleBestEl = document.getElementById('titleBest')!;
  private titleBestHeightEl = document.getElementById('titleBestHeight')!;
  private btnPlayEl = document.getElementById('btnPlay')!;

  private pauseOverlayEl = document.getElementById('pauseOverlay')!;
  private btnResumeEl = document.getElementById('btnResume')!;
  private btnRestartPauseEl = document.getElementById('btnRestartPause')!;

  private gameOverOverlayEl = document.getElementById('gameOverOverlay')!;
  private goBadgeEl = document.getElementById('goBadge')!;
  private goHeadlineEl = document.getElementById('goHeadline')!;
  private goQuipEl = document.getElementById('goQuip')!;
  private goBarsEl = document.getElementById('goBars')!;
  private goScoreEl = document.getElementById('goScore')!;
  private goBestEl = document.getElementById('goBest')!;
  private goHeightEl = document.getElementById('goHeight')!;
  private goItemsEl = document.getElementById('goItems')!;
  private goPerfectsEl = document.getElementById('goPerfects')!;
  private btnPlayAgainEl = document.getElementById('btnPlayAgain')!;

  // Game state
  private mode: GameMode = 'title';
  private dropPhase: DropPhase = 'aiming';
  private time = 0;
  private lastTs = 0;

  private blocks: Block[] = [];
  private activeBlock: Block | null = null;
  private activeBlockRefId: number | null = null;
  private activeImpactHandled = false;
  private activeDropElapsed = 0;
  private activeSettleElapsed = 0;

  private dropIndex = 0;
  private prevKind: ItemKind | null = null;
  private nextPick: { kind: ItemKind; variant: number } = { kind: 'crate', variant: 0 };

  private score = 0;
  private bestScore = 0;
  private bestHeightM = 0;
  private currentHeightM = 0;
  private peakHeightM = 0;
  private standingPeakM = 0;
  private bars = 0;
  private maxBars = 0;
  private holdMilestoneBars = 0;
  private holdTimer = 0;
  private highestOrbitAwardM = 23;
  private perfectDrops = 0;
  private itemsStacked = 0;
  private lives = MAX_LIVES;
  private maxLeanRad = 0;

  // Crane state
  private craneX = 0;
  private craneAnchorX = 0;
  private cranePrevX = 0;
  private craneSwayPhase = 0;
  private craneY = 250;
  private camY = 0;
  private targetCamY = 0;

  // Input state
  private keys = new Set<string>();
  private pointerActive = false;
  private pointerWorldX = 0;
  private dropsDone = 0;

  // Wind state
  private wind = 0;
  private targetWind = 0;
  private windChangeTimer = 4;

  // Collapse / juice
  private collapseTimer = 0;
  private gameOverReason: 'collapse' | 'lives' = 'collapse';
  private shakeMag = 0;
  private signalPulseTimer = 0;
  private lastImpactSoundAt = 0;

  // FX & ambient
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private crows: Crow[] = [];
  private kites: Kite[] = [];
  private stars: Star[] = [];
  private clouds: Cloud[] = [];

  // Speech bubble
  private speechText = 'No signal?!';
  private speechTimer = 0;

  constructor() {
    this.canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D Canvas context unavailable');
    this.ctx = ctx;

    const stored = loadBest();
    this.bestScore = stored.score;
    this.bestHeightM = stored.heightM;
    this.updateTitleBest();

    this.initAmbient();
    this.bindEvents();
    this.resize();
    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  private initAmbient(): void {
    this.stars = [];
    for (let i = 0; i < 65; i++) {
      this.stars.push({
        nx: Math.random(),
        ny: Math.random() * 0.9,
        size: 0.9 + Math.random() * 1.9,
        phase: Math.random() * Math.PI * 2,
        speed: 1.2 + Math.random() * 2.4,
      });
    }

    this.clouds = [];
    for (let i = 0; i < 12; i++) {
      this.clouds.push({
        x: (Math.random() - 0.5) * 1100,
        y: 260 + i * 115 + Math.random() * 60,
        w: 110 + Math.random() * 120,
        h: 42 + Math.random() * 34,
        speed: 8 + Math.random() * 14,
        alpha: i < 4 ? 0.16 : 0.24,
      });
    }

    this.crows = [
      { x: -280, y: 240, speed: 46, dir: 1, wingPhase: 0, scale: 0.9, bobSeed: 0.3 },
      { x: 260, y: 360, speed: 38, dir: -1, wingPhase: 1.8, scale: 0.72, bobSeed: 2.1 },
      { x: -90, y: 590, speed: 52, dir: 1, wingPhase: 3.1, scale: 0.85, bobSeed: 4.0 },
    ];

    this.kites = [
      { x: 210, y: 195, speed: 16, dir: -1, colorA: '#ff6b6b', colorB: '#ffcf56', scale: 0.88, swayPhase: 0.4 },
      { x: -240, y: 420, speed: 19, dir: 1, colorA: '#4ce8b4', colorB: '#ff8e53', scale: 0.78, swayPhase: 2.5 },
    ];
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => this.resize());

    // Buttons
    this.btnPlayEl.addEventListener('click', () => {
      this.audio.unlock();
      this.startGame();
    });
    this.btnPlayAgainEl.addEventListener('click', () => {
      this.audio.unlock();
      this.startGame();
    });
    this.btnResumeEl.addEventListener('click', () => this.togglePause());
    this.btnRestartPauseEl.addEventListener('click', () => {
      this.audio.unlock();
      this.startGame();
    });
    this.btnMuteEl.addEventListener('click', (e) => {
      e.stopPropagation();
      this.audio.unlock();
      const muted = this.audio.toggleMute();
      this.muteIconEl.textContent = muted ? '🔇' : '🔊';
    });
    this.btnPauseEl.addEventListener('click', (e) => {
      e.stopPropagation();
      this.togglePause();
    });

    // Keyboard
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyM') {
        this.audio.unlock();
        const muted = this.audio.toggleMute();
        this.muteIconEl.textContent = muted ? '🔇' : '🔊';
        return;
      }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (this.mode === 'playing' || this.mode === 'paused') {
          this.togglePause();
        }
        return;
      }
      if (e.code === 'KeyR' && (this.mode === 'playing' || this.mode === 'paused' || this.mode === 'gameover')) {
        this.audio.unlock();
        this.startGame();
        return;
      }
      if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) {
        this.keys.add(e.code);
        this.pointerActive = false;
      }
      if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        if (this.mode === 'title' || this.mode === 'gameover') {
          this.audio.unlock();
          this.startGame();
        } else if (this.mode === 'playing') {
          this.audio.unlock();
          this.tryDrop();
        }
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    // Pause when the player switches to another tab or app.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.mode === 'playing') this.togglePause();
    });

    // Pointer / touch controls on canvas
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.mode !== 'playing') return;
      if (e.pointerType === 'mouse') {
        const scale = this.renderer.getWorldScale(this.viewW, this.viewH);
        this.pointerWorldX = clamp(this.renderer.screenToWorldX(e.clientX, this.viewW, scale), -165, 165);
        this.pointerActive = true;
      }
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.mode !== 'playing') return;
      this.audio.unlock();
      if (e.pointerType === 'touch') {
        const scale = this.renderer.getWorldScale(this.viewW, this.viewH);
        this.pointerWorldX = clamp(this.renderer.screenToWorldX(e.clientX, this.viewW, scale), -155, 155);
        // Gentle instant pull toward touch, while still feeling like a crane drop
        this.craneAnchorX = lerp(this.craneAnchorX, this.pointerWorldX, 0.5);
      }
      this.tryDrop();
    });
  }

  private resize(): void {
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.viewW * this.dpr);
    this.canvas.height = Math.floor(this.viewH * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private updateTitleBest(): void {
    this.titleBestEl.textContent = String(Math.floor(this.bestScore));
    this.titleBestHeightEl.textContent = `${this.bestHeightM.toFixed(1)}m`;
  }

  private startGame(): void {
    this.mode = 'playing';
    this.dropPhase = 'aiming';
    this.blocks = [];
    this.particles = [];
    this.floatingTexts = [];
    this.activeBlock = null;
    this.activeBlockRefId = null;
    this.activeImpactHandled = false;
    this.activeSettleElapsed = 0;

    this.dropIndex = 0;
    this.prevKind = null;
    this.dropsDone = 0;
    this.score = 0;
    this.currentHeightM = 0;
    this.peakHeightM = 0;
    this.standingPeakM = 0;
    this.bars = 0;
    this.maxBars = 0;
    this.holdMilestoneBars = 0;
    this.holdTimer = 0;
    this.highestOrbitAwardM = 23;
    this.perfectDrops = 0;
    this.itemsStacked = 0;
    this.lives = MAX_LIVES;
    this.maxLeanRad = 0;

    this.craneX = 0;
    this.craneAnchorX = 0;
    this.cranePrevX = 0;
    this.craneSwayPhase = 0;
    this.camY = 0;
    this.targetCamY = 0;
    this.craneY = this.computeTargetCraneY();

    this.wind = 0;
    this.targetWind = 0;
    this.windChangeTimer = 4.5;
    this.collapseTimer = 0;
    this.shakeMag = 0;
    this.speechText = 'No signal?!';
    this.speechTimer = 3.2;

    this.nextPick = pickNextItem(this.dropIndex, this.prevKind);
    this.spawnHangingBlock();

    this.titleOverlayEl.classList.add('hidden');
    this.pauseOverlayEl.classList.add('hidden');
    this.gameOverOverlayEl.classList.add('hidden');
    this.hudEl.classList.remove('hidden');
    this.nextBadgeEl.classList.remove('hidden');
    this.controlHintEl.classList.remove('hidden', 'fade');
    this.updateHud();
  }

  private togglePause(): void {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.pauseOverlayEl.classList.remove('hidden');
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      this.pauseOverlayEl.classList.add('hidden');
      this.lastTs = performance.now();
    }
  }

  private computeTowerTopY(includeBoost = false): number {
    let top = 0;
    for (const b of this.blocks) {
      if (!b.landed) continue;
      if (Math.abs(b.x) > TERRACE_HALF_W + 90 || b.y < -30) continue;
      const by = getBlockTopY(b, includeBoost);
      if (by > top) top = by;
    }
    return top;
  }

  private computeTopBlock(): Block | null {
    let best: Block | null = null;
    let bestY = -Infinity;
    for (const b of this.blocks) {
      if (!b.landed) continue;
      if (Math.abs(b.x) > TERRACE_HALF_W + 70 || b.y < -30) continue;
      const top = getBlockTopY(b, false);
      if (top > bestY) {
        bestY = top;
        best = b;
      }
    }
    return best;
  }

  private computeTargetCraneY(): number {
    const towerTop = this.computeTowerTopY(false);
    return Math.max(265, towerTop + 215);
  }

  private spawnHangingBlock(): void {
    const pick = this.nextPick;
    this.prevKind = pick.kind;
    this.dropIndex++;
    this.nextPick = pickNextItem(this.dropIndex, this.prevKind);

    const def = ITEM_DEFS[pick.kind];
    this.craneY = this.computeTargetCraneY();
    const blk = createBlock(pick.kind, this.craneX, this.craneY - def.height * 0.5 - 10, def.hangTilt, pick.variant);
    this.activeBlock = blk;
    this.activeBlockRefId = blk.id;
    this.activeImpactHandled = false;
    this.activeDropElapsed = 0;
    this.activeSettleElapsed = 0;
    this.dropPhase = 'aiming';

    this.nextNameEl.textContent = getDisplayName(this.nextPick.kind, this.nextPick.variant);
  }

  private tryDrop(): void {
    if (this.mode !== 'playing' || this.dropPhase !== 'aiming' || !this.activeBlock) return;
    const blk = this.activeBlock;
    const craneVx = clamp((this.craneX - this.cranePrevX) / (1 / 60), -260, 260);
    blk.vx = craneVx * 0.14;
    blk.vy = -40;
    blk.va = blk.a * -0.4;
    blk.sleeping = false;
    this.blocks.push(blk);
    this.activeBlock = null;
    this.dropPhase = 'dropping';
    this.activeDropElapsed = 0;
    this.dropsDone++;
    this.audio.playRelease();

    if (this.dropsDone >= 3) {
      this.controlHintEl.classList.add('fade');
    }
  }

  private loop = (ts: number): void => {
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(0.033, Math.max(0.001, rawDt));

    if (this.mode !== 'paused') {
      this.update(dt);
    }
    this.renderFrame();
    requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.time += dt;

    // Ambient crows, kites, clouds always glide
    this.updateAmbient(dt);

    // Decay screen shake & signal pulse
    if (this.shakeMag > 0.1) {
      this.shakeMag *= Math.pow(0.04, dt);
    } else {
      this.shakeMag = 0;
    }
    if (this.signalPulseTimer > 0) {
      this.signalPulseTimer = Math.max(0, this.signalPulseTimer - dt);
      if (this.signalPulseTimer === 0) this.signalCardEl.classList.remove('pulse');
    }
    if (this.speechTimer > 0) {
      this.speechTimer = Math.max(0, this.speechTimer - dt);
    }

    // Update particles & floating texts
    this.updateFX(dt);

    if (this.mode === 'title') {
      // Gentle living breeze on title terrace
      this.wind = Math.sin(this.time * 0.65) * 0.14;
      this.speechText = Math.sin(this.time * 0.6) > 0 ? 'No signal?!' : 'Need 5G...';
      return;
    }

    if (this.mode === 'gameover') {
      stepPhysics(this.blocks, dt, this.wind * 0.2, () => {});
      this.updateBlockVisualTimers(dt);
      return;
    }

    // Wind gusts kick in once tower passes 4.5m!
    this.updateWind(dt);

    // Physics step
    stepPhysics(this.blocks, dt, this.wind, (events) => this.handleContacts(events));
    this.updateBlockVisualTimers(dt);

    // Camera smoothly rises to keep top of tower & crane in comfortable view
    const towerTop = this.computeTowerTopY(false);
    const scale = this.renderer.getWorldScale(this.viewW, this.viewH);
    const visHWorld = this.viewH / scale;
    // Keep anchor at 80% from top -> top edge shows camY + 0.8 * visHWorld
    this.targetCamY = Math.max(0, towerTop - visHWorld * 0.28);
    this.camY = lerp(this.camY, this.targetCamY, 1 - Math.pow(0.05, dt));
    const targetCraneY = Math.max(265, towerTop + 215);
    this.craneY = lerp(this.craneY, targetCraneY, 1 - Math.pow(0.08, dt));

    // Crane horizontal motion & nudging
    this.updateCrane(dt);

    // Check dropped active block lifecycle
    if (this.mode === 'playing') {
      this.updateTowerMetrics(dt);
      this.updateActiveDrop(dt);
      this.pruneFallenBlocks();
      this.checkCollapse();
    } else if (this.mode === 'collapsing') {
      this.collapseTimer += dt;
      this.speechText = 'Arey bhai bhai!!';
      if (this.collapseTimer >= 1.25) {
        this.finishGameOver();
      }
    }

    this.updateHud();
  }

  private updateAmbient(dt: number): void {
    for (const c of this.crows) {
      c.x += c.speed * c.dir * dt;
      if (c.dir === 1 && c.x > 520) c.x = -520;
      if (c.dir === -1 && c.x < -520) c.x = 520;
    }
    for (const k of this.kites) {
      k.x += (k.speed * k.dir + this.wind * 26) * dt;
      if (k.x > 540) k.x = -540;
      if (k.x < -540) k.x = 540;
    }
    for (const cl of this.clouds) {
      cl.x += (cl.speed + this.wind * 20) * dt;
      if (cl.x > 640) cl.x = -640;
      if (cl.x < -640) cl.x = 640;
    }
  }

  private updateWind(dt: number): void {
    if (this.peakHeightM < 4.5) {
      this.targetWind = 0;
      this.wind = lerp(this.wind, 0, dt * 2);
      return;
    }
    this.windChangeTimer -= dt;
    if (this.windChangeTimer <= 0) {
      const intensity = clamp((this.peakHeightM - 4) / 18, 0.2, 0.95);
      // Alternate calm breaks with gentle/moderate gusts so stacking stays fair & exciting!
      if (Math.random() < 0.3) {
        this.targetWind = 0;
        this.windChangeTimer = 3.0 + Math.random() * 2.0;
      } else {
        const dir = Math.random() < 0.5 ? -1 : 1;
        this.targetWind = dir * (0.22 + Math.random() * 0.58) * intensity;
        this.windChangeTimer = 3.5 + Math.random() * 2.8;
        if (Math.abs(this.targetWind) > 0.32) {
          this.audio.playWindWhoosh(Math.abs(this.targetWind));
        }
      }
    }
    this.wind = lerp(this.wind, this.targetWind, dt * 1.15);
  }

  private updateCrane(dt: number): void {
    this.cranePrevX = this.craneX;
    const nudgeSpeed = 240;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) {
      this.craneAnchorX = clamp(this.craneAnchorX - nudgeSpeed * dt, -155, 155);
    }
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) {
      this.craneAnchorX = clamp(this.craneAnchorX + nudgeSpeed * dt, -155, 155);
    }
    if (this.pointerActive) {
      this.craneAnchorX = lerp(this.craneAnchorX, this.pointerWorldX, 1 - Math.pow(0.02, dt));
    }

    // Gentle pendulum sway around anchor — feels rhythmic & alive!
    const difficulty = clamp(this.itemsStacked / 20, 0, 1);
    const swaySpeed = 1.45 + difficulty * 0.95;
    const swayAmp = this.pointerActive ? 34 + difficulty * 28 : 96 + difficulty * 46;
    this.craneSwayPhase += swaySpeed * dt;
    const swayOffset = Math.sin(this.craneSwayPhase) * swayAmp;
    this.craneX = clamp(this.craneAnchorX + swayOffset, -172, 172);

    if (this.activeBlock && this.dropPhase === 'aiming') {
      const def = ITEM_DEFS[this.activeBlock.kind];
      this.activeBlock.x = this.craneX;
      this.activeBlock.y = this.craneY - def.height * 0.5 - 10;
      const swayTilt = Math.cos(this.craneSwayPhase) * 0.085 + this.wind * 0.07;
      this.activeBlock.a = def.hangTilt + swayTilt;
    }
  }

  private updateBlockVisualTimers(dt: number): void {
    for (const b of this.blocks) {
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 5);
      if (b.antennaFlex > 0) b.antennaFlex = Math.max(0, b.antennaFlex - dt * 1.6);
    }
  }

  private handleContacts(events: Array<{ aId: number; bId: number; x: number; y: number; speed: number }>): void {
    let maxSpeed = 0;
    let loudestBlock: Block | null = null;
    const blockMap = new Map<number, Block>();
    for (const b of this.blocks) blockMap.set(b.id, b);

    for (const ev of events) {
      const blk = blockMap.get(ev.aId);
      if (!blk) continue;
      if (ev.speed > 75) {
        blk.hitFlash = Math.min(1, ev.speed / 420);
        blk.antennaFlex = Math.min(1.2, ev.speed / 260);
        if (ev.speed > maxSpeed) {
          maxSpeed = ev.speed;
          loudestBlock = blk;
        }
        // Dust puffs on real landings
        const puffCount = Math.min(7, Math.floor(ev.speed / 95));
        for (let i = 0; i < puffCount; i++) {
          this.particles.push({
            x: ev.x + (Math.random() - 0.5) * 18,
            y: ev.y + Math.random() * 4,
            vx: (Math.random() - 0.5) * 115,
            vy: 25 + Math.random() * 75,
            size: 3.5 + Math.random() * 4.5,
            color: ev.bId === -1 ? '#d8c4ae' : '#f2e4ce',
            alpha: 0.65,
            life: 0,
            maxLife: 0.35 + Math.random() * 0.28,
            gravity: -60,
            shape: 'circle',
            angle: 0,
            va: 0,
          });
        }
      }

      // First impact of the active dropped item -> check PERFECT center alignment & Duct-Tape Glue!
      if (!this.activeImpactHandled && (ev.aId === this.activeBlockRefId || ev.bId === this.activeBlockRefId) && ev.speed > 12) {
        const activeBlk = ev.aId === this.activeBlockRefId ? blk : blockMap.get(ev.bId);
        const otherId = ev.aId === this.activeBlockRefId ? ev.bId : ev.aId;
        if (activeBlk) {
          this.activeImpactHandled = true;
          this.evaluateLandingBonus(activeBlk, otherId, blockMap);
        }
      }
    }

    if (loudestBlock && maxSpeed > 85) {
      const now = performance.now();
      if (now - this.lastImpactSoundAt > 65) {
        this.lastImpactSoundAt = now;
        this.audio.playImpact(loudestBlock.material, clamp(maxSpeed / 480, 0.15, 1));
      }
      if (maxSpeed > 260) {
        this.shakeMag = Math.max(this.shakeMag, clamp((maxSpeed - 240) / 55, 2, 7.5));
      }
    }
  }

  private evaluateLandingBonus(blk: Block, belowId: number, blockMap: Map<number, Block>): void {
    const below = belowId === -1 ? null : blockMap.get(belowId) || null;
    const targetX = below ? below.x : 0;
    const dx = Math.abs(blk.x - targetX);

    if (dx <= PERFECT_DX && Math.abs(blk.a) < 0.22) {
      blk.perfect = true;
      this.perfectDrops++;
      this.score += 100 + blk.bonusPoints;
      if (below) {
        blk.gluedToId = below.id;
        blk.ductTapeTimer = 7.5;
      }
      this.audio.playDuctTape();
      this.spawnPerfectBurst(blk.x, getBlockBottomY(blk));
      this.addFloatingText(
        blk.x,
        getBlockTopY(blk) + 28,
        below ? 'PERFECT! DUCT-TAPED +100' : 'DEAD CENTER! +100',
        '#4ce8b4',
        21
      );
      this.setSpeech('Wah! Mast!');
    } else {
      this.score += blk.bonusPoints;
      if (blk.kind === 'router') {
        this.audio.playSignalPing(4);
        this.spawnWifiBurst(blk.x, getBlockTopY(blk), '#ffcf56');
        this.addFloatingText(blk.x, getBlockTopY(blk) + 34, 'TURBO ROUTER! +180', '#ffcf56', 22);
      } else if (blk.kind === 'charpai') {
        this.addFloatingText(blk.x, getBlockTopY(blk) + 24, 'CHARPAI RELIEF!', '#ffd966', 18);
      }
    }

    if (!blk.settled) {
      blk.settled = true;
      this.itemsStacked++;
    }
    this.dropPhase = 'settling';
    this.activeSettleElapsed = 0;
  }

  private updateActiveDrop(dt: number): void {
    if (this.dropPhase === 'aiming') return;

    const blk = this.blocks.find((b) => b.id === this.activeBlockRefId);
    if (!blk) {
      // Dropped block fell off before landing!
      this.spawnHangingBlock();
      return;
    }

    if (blk.y < -180 || Math.abs(blk.x) > 480) {
      // Missed the terrace with a single item!
      if (!blk.settled) {
        this.lives--;
        this.audio.playMiss();
        this.addFloatingText(clamp(blk.x, -160, 160), 60, 'MISSED! -1 DROP', '#ff6b6b', 20);
        this.setSpeech('Oye! Side mein!');
        this.blocks = this.blocks.filter((b) => b.id !== blk.id);
        this.activeBlockRefId = null;
        if (this.lives <= 0) {
          this.gameOverReason = 'lives';
          this.finishGameOver();
          return;
        }
      }
      this.spawnHangingBlock();
      return;
    }

    if (this.dropPhase === 'dropping') {
      this.activeDropElapsed += dt;
      const restedSoftly =
        this.activeDropElapsed > 0.35 && Math.abs(blk.vy) < 28 && Math.abs(blk.vx) < 28;
      if (blk.landed || restedSoftly || this.activeDropElapsed > 2.4) {
        blk.landed = true;
        if (!this.activeImpactHandled) {
          this.activeImpactHandled = true;
          const blockMap = new Map<number, Block>();
          let belowId = -1;
          let bestTop = -Infinity;
          for (const b of this.blocks) {
            blockMap.set(b.id, b);
            if (b.id === blk.id || !b.landed) continue;
            if (Math.abs(b.x - blk.x) <= b.hw + blk.hw) {
              const top = getBlockTopY(b, false);
              if (top <= blk.y + 8 && top > bestTop) {
                bestTop = top;
                belowId = b.id;
              }
            }
          }
          this.evaluateLandingBonus(blk, belowId, blockMap);
        } else {
          this.dropPhase = 'settling';
          this.activeSettleElapsed = 0;
        }
      }
    } else if (this.dropPhase === 'settling') {
      this.activeSettleElapsed += dt;
      const calm =
        blk.sleeping ||
        (Math.hypot(blk.vx, blk.vy) < 42 && Math.abs(blk.va) < 0.35 && this.activeSettleElapsed > 0.32);
      if (calm || this.activeSettleElapsed > 1.05) {
        this.activeBlockRefId = null;
        this.spawnHangingBlock();
      }
    }
  }

  private updateTowerMetrics(dt: number): void {
    const topPx = this.computeTowerTopY(true);
    this.currentHeightM = Math.max(0, topPx / PX_PER_METER);
    if (this.currentHeightM > this.peakHeightM) {
      this.peakHeightM = this.currentHeightM;
    }

    // Track lean angle of stacked blocks
    let worstLean = 0;
    for (const b of this.blocks) {
      if (!b.landed || !b.settled) continue;
      if (Math.abs(b.x) > TERRACE_HALF_W + 60) continue;
      const lean = Math.abs(b.a);
      if (lean > worstLean) worstLean = lean;
    }
    this.maxLeanRad = lerp(this.maxLeanRad, worstLean, dt * 6);
    if (worstLean > 0.24 && this.itemsStacked >= 3) {
      this.audio.playCreak(clamp(worstLean / 0.55, 0.3, 1));
      if (this.speechTimer <= 0) {
        this.setSpeech('Arey gir raha!');
      }
    }

    // Update standing peak (when tower is relatively steady)
    if (worstLean < 0.45 && this.currentHeightM > this.standingPeakM) {
      this.standingPeakM = this.currentHeightM;
    }

    // Calculate current Wi-Fi bars from signal-boosted tower height
    let newBars = 0;
    for (const m of SIGNAL_MILESTONES) {
      if (this.currentHeightM >= m.heightM) newBars = m.bars;
    }

    if (newBars > this.bars) {
      this.bars = newBars;
      this.audio.playSignalPing(newBars);
      this.pulseSignalCard();
      if (newBars > this.maxBars) {
        this.holdMilestoneBars = newBars;
        this.holdTimer = 0;
      } else {
        this.setSpeech(newBars >= 3 ? 'Signal waapas!' : 'Hold it!');
      }
    } else if (newBars < this.bars) {
      this.bars = newBars;
      if (this.holdMilestoneBars > newBars) {
        this.holdMilestoneBars = 0;
        this.holdTimer = 0;
      }
    }

    // 0.8s HOLD steady bonus when reaching a new milestone!
    if (this.holdMilestoneBars > this.maxBars && this.bars >= this.holdMilestoneBars) {
      this.holdTimer += dt;
      if (this.holdTimer >= HOLD_DURATION) {
        const milestone = SIGNAL_MILESTONES.find((m) => m.bars === this.holdMilestoneBars);
        this.maxBars = this.holdMilestoneBars;
        this.holdMilestoneBars = 0;
        this.holdTimer = 0;
        if (milestone) {
          this.score += milestone.points;
          this.audio.playMilestoneHold();
          this.pulseSignalCard();
          const peakPx = this.computeTowerTopY(false);
          this.spawnWifiBurst(0, peakPx + 18, milestone.color);
          this.addFloatingText(0, peakPx + 54, `${milestone.label} +${milestone.points}`, milestone.color, 23);
          this.setSpeech(
            milestone.bars === 5
              ? '5G JUGAAD!!'
              : milestone.bars >= 3
              ? 'HD chal raha!'
              : 'Haan! Aaya!'
          );
        }
      }
    }

    // Endless orbit milestones past 5G!
    if (this.maxBars >= 5 && this.currentHeightM >= this.highestOrbitAwardM + 5) {
      this.highestOrbitAwardM = Math.floor(this.currentHeightM / 5) * 5;
      this.score += 500;
      this.audio.playMilestoneHold();
      this.spawnWifiBurst(0, this.computeTowerTopY(false) + 18, '#5ce1ff');
      this.addFloatingText(
        0,
        this.computeTowerTopY(false) + 52,
        `ORBIT ${this.highestOrbitAwardM}m! +500`,
        '#5ce1ff',
        23
      );
      this.setSpeech('ISRO calling!');
    }

    // Periodic ambient speech reactions
    if (this.speechTimer <= 0 && this.mode === 'playing') {
      if (this.bars === 0 && this.itemsStacked === 0) {
        this.speechText = 'No signal?!';
      } else if (this.bars === 0) {
        this.speechText = 'Climb higher!';
      } else if (this.bars === 1) {
        this.speechText = 'Edge E aa gaya!';
      } else if (this.bars === 2) {
        this.speechText = '3G buffering…';
      } else if (this.bars === 3) {
        this.speechText = '4G stable hai!';
      } else if (this.bars === 4) {
        this.speechText = 'Reel chal gayi!';
      } else {
        this.speechText = '5G MASTER!!';
      }
    }
  }

  private pruneFallenBlocks(): void {
    const kept: Block[] = [];
    let fallenSettled = 0;
    for (const b of this.blocks) {
      if (b.id === this.activeBlockRefId) {
        kept.push(b);
        continue;
      }
      if (b.y < -220 || Math.abs(b.x) > 540) {
        if (b.settled) fallenSettled++;
      } else {
        kept.push(b);
      }
    }
    this.blocks = kept;

    if (fallenSettled > 0) {
      if (this.itemsStacked >= 4 && fallenSettled >= 2) {
        this.triggerCollapse();
      } else if (this.itemsStacked >= 3) {
        // Lose a life if one older block slips off
        this.lives--;
        this.audio.playMiss();
        this.addFloatingText(0, this.computeTowerTopY(false) + 30, 'BLOCK FELL! -1 DROP', '#ff6b6b', 20);
        if (this.lives <= 0) {
          this.triggerCollapse();
        }
      }
    }
  }

  private checkCollapse(): void {
    if (this.mode !== 'playing') return;
    if (this.itemsStacked < 4) return;
    const dropFromPeak = this.standingPeakM - this.currentHeightM;
    if (this.standingPeakM >= 4.2 && dropFromPeak > this.standingPeakM * 0.44 && this.dropPhase !== 'dropping') {
      this.triggerCollapse();
    }
  }

  private triggerCollapse(): void {
    if (this.mode === 'collapsing' || this.mode === 'gameover') return;
    this.mode = 'collapsing';
    this.gameOverReason = 'collapse';
    this.collapseTimer = 0;
    this.activeBlock = null;
    this.audio.playToppleCrash();
    this.shakeMag = 14;
    this.setSpeech('Arey bhai bhai!!');
    // Wake all blocks so collapse plays out dramatically!
    for (const b of this.blocks) {
      b.sleeping = false;
      b.ductTapeTimer = 0;
      b.gluedToId = null;
    }
  }

  private finishGameOver(): void {
    this.mode = 'gameover';
    const finalScore = Math.floor(this.score);
    const isNewBest = finalScore > this.bestScore;
    if (isNewBest) this.bestScore = finalScore;
    if (this.peakHeightM > this.bestHeightM) this.bestHeightM = this.peakHeightM;
    saveBest(this.bestScore, this.bestHeightM);
    this.updateTitleBest();

    const ms = SIGNAL_MILESTONES.find((m) => m.bars === this.maxBars);
    const stats: GameOverStats = {
      reason: this.gameOverReason,
      maxBars: this.maxBars,
      signalLabel: ms ? ms.label : '0 Bars — Dead Zone',
      score: finalScore,
      best: Math.floor(this.bestScore),
      isNewBest,
      peakHeightM: this.peakHeightM,
      itemsStacked: this.itemsStacked,
      perfectDrops: this.perfectDrops,
    };
    this.showGameOverModal(stats);
  }

  private showGameOverModal(stats: GameOverStats): void {
    this.goBadgeEl.textContent =
      stats.maxBars >= 5
        ? '5G Jugaad Legend!'
        : stats.reason === 'lives'
        ? 'Out of Spare Drops'
        : 'Tower Collapsed!';
    this.goBadgeEl.classList.toggle('win', stats.maxBars >= 4);

    if (stats.maxBars >= 5) {
      this.goHeadlineEl.textContent = 'Full 5G Achieved!';
      this.goQuipEl.textContent = 'Even the neighborhood crows are streaming HD now.';
    } else if (stats.maxBars >= 3) {
      this.goHeadlineEl.textContent = 'Solid Signal Run!';
      this.goQuipEl.textContent = 'Mom’s WhatsApp video call finally connected.';
    } else if (stats.maxBars >= 1) {
      this.goHeadlineEl.textContent = 'Almost Had 4G!';
      this.goQuipEl.textContent = 'One more charpai and we were downloading movies.';
    } else {
      this.goHeadlineEl.textContent = 'Still Buffering…';
      this.goQuipEl.textContent = 'Arey bhai, physics ne dhoka de diya.';
    }

    this.goBarsEl.textContent = stats.signalLabel;
    this.goScoreEl.textContent = stats.isNewBest ? `${stats.score} ★` : String(stats.score);
    this.goBestEl.textContent = String(stats.best);
    this.goHeightEl.textContent = `${stats.peakHeightM.toFixed(1)}m`;
    this.goItemsEl.textContent = String(stats.itemsStacked);
    this.goPerfectsEl.textContent = String(stats.perfectDrops);

    this.gameOverOverlayEl.classList.remove('hidden');
    this.nextBadgeEl.classList.add('hidden');
    this.controlHintEl.classList.add('hidden');
  }

  private setSpeech(text: string): void {
    this.speechText = text;
    this.speechTimer = 2.1;
  }

  private pulseSignalCard(): void {
    this.signalCardEl.classList.add('pulse');
    this.signalPulseTimer = 0.55;
  }

  private spawnPerfectBurst(x: number, y: number): void {
    this.particles.push({
      x,
      y: y + 6,
      vx: 0,
      vy: 0,
      size: 32,
      color: '#4ce8b4',
      alpha: 0.95,
      life: 0,
      maxLife: 0.52,
      gravity: 0,
      shape: 'ring',
      angle: 0,
      va: 0,
    });
    const colors = ['#ffcf56', '#4ce8b4', '#fff5e1', '#5ce1ff'];
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18 + Math.random() * 0.25;
      const spd = 90 + Math.random() * 140;
      this.particles.push({
        x,
        y: y + 6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd + 45,
        size: 4 + Math.random() * 3.5,
        color: colors[i % colors.length],
        alpha: 1,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.3,
        gravity: -280,
        shape: i % 2 === 0 ? 'spark' : 'rect',
        angle: ang,
        va: (Math.random() - 0.5) * 8,
      });
    }
  }

  private spawnWifiBurst(x: number, y: number, color: string): void {
    for (let i = 0; i < 3; i++) {
      this.particles.push({
        x,
        y,
        vx: 0,
        vy: 0,
        size: 28 + i * 24,
        color,
        alpha: 0.9 - i * 0.18,
        life: 0,
        maxLife: 0.72 + i * 0.12,
        gravity: 0,
        shape: 'ring',
        angle: 0,
        va: 0,
      });
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string, size = 19): void {
    this.floatingTexts.push({
      x,
      y,
      vy: 48,
      text,
      color,
      size,
      life: 0,
      maxLife: 1.2,
    });
  }

  private updateFX(dt: number): void {
    const pKeep: Particle[] = [];
    for (const p of this.particles) {
      p.life += dt;
      if (p.life >= p.maxLife) continue;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.va * dt;
      pKeep.push(p);
    }
    this.particles = pKeep;

    const tKeep: FloatingText[] = [];
    for (const ft of this.floatingTexts) {
      ft.life += dt;
      if (ft.life >= ft.maxLife) continue;
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.28, dt);
      tKeep.push(ft);
    }
    this.floatingTexts = tKeep;
  }

  private updateHud(): void {
    this.hudHeightEl.innerHTML = `${this.currentHeightM.toFixed(1)}<small>m</small>`;
    this.hudScoreEl.textContent = String(Math.floor(this.score));
    this.hudBestEl.textContent = String(Math.floor(Math.max(this.bestScore, this.score)));

    this.signalCardEl.setAttribute('data-bars', String(this.bars));
    const currentMs = SIGNAL_MILESTONES.find((m) => m.bars === this.bars);
    const nextMs = SIGNAL_MILESTONES.find((m) => m.bars === this.bars + 1);
    if (this.bars >= 5) {
      this.hudSignalTagEl.textContent = '5G JUGAAD!';
      this.hudSignalSubEl.textContent = 'Orbit climb unlocked!';
    } else if (currentMs) {
      this.hudSignalTagEl.textContent = currentMs.tag;
      const dist = nextMs ? Math.max(0, nextMs.heightM - this.currentHeightM).toFixed(1) : '0';
      this.hudSignalSubEl.textContent = `${dist}m to ${nextMs?.tag ?? '5G!'}`;
    } else {
      this.hudSignalTagEl.textContent = 'NO SIGNAL';
      const dist = Math.max(0, SIGNAL_MILESTONES[0].heightM - this.currentHeightM).toFixed(1);
      this.hudSignalSubEl.textContent = `${dist}m to Edge E!`;
    }

    // Wind indicator
    if (Math.abs(this.wind) > 0.14) {
      this.hudWindPillEl.classList.remove('hidden');
      this.hudWindArrowEl.style.transform = this.wind >= 0 ? 'scaleX(1)' : 'scaleX(-1)';
      this.hudWindSpeedEl.textContent = `${Math.round(Math.abs(this.wind) * 28)} km/h`;
    } else {
      this.hudWindPillEl.classList.add('hidden');
    }

    // Spare lives dots
    const dots = this.hudLivesEl.querySelectorAll('.life-dot');
    dots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx < this.lives);
      dot.classList.toggle('lost', idx >= this.lives);
    });
  }

  private computeDropGuide(): { y: number | null; aligned: boolean } {
    if (!this.activeBlock || this.dropPhase !== 'aiming') return { y: null, aligned: false };
    const x = this.activeBlock.x;
    const hw = this.activeBlock.hw;
    let landingY: number | null = Math.abs(x) <= TERRACE_HALF_W + hw * 0.4 ? 0 : null;
    for (const b of this.blocks) {
      if (!b.landed) continue;
      if (Math.abs(x - b.x) <= b.hw + hw * 0.72) {
        const top = getBlockTopY(b, false);
        if (landingY === null || top > landingY) landingY = top;
      }
    }
    const topBlock = this.computeTopBlock();
    const targetX = topBlock ? topBlock.x : 0;
    const aligned = Math.abs(x - targetX) <= PERFECT_DX;
    return { y: landingY, aligned };
  }

  private renderFrame(): void {
    const guide = this.computeDropGuide();
    const shakeX = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const shakeY = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const holdMs = SIGNAL_MILESTONES.find((m) => m.bars === this.holdMilestoneBars);

    this.renderer.render(this.ctx, this.viewW, this.viewH, {
      time: this.time,
      camY: this.camY,
      shakeX,
      shakeY,
      wind: this.wind,
      currentHeightM: this.currentHeightM,
      bars: this.bars,
      maxBars: this.maxBars,
      maxLeanRad: this.maxLeanRad,
      holdProgress: this.holdMilestoneBars > this.maxBars ? clamp(this.holdTimer / HOLD_DURATION, 0, 1) : 0,
      holdLabel: holdMs ? holdMs.tag : '',
      collapsing: this.mode === 'collapsing',
      gameOver: this.mode === 'gameover',
      showCrane: this.mode === 'playing' || this.mode === 'paused',
      craneX: this.craneX,
      craneY: this.craneY,
      craneSwayAngle: Math.sin(this.craneSwayPhase) * 0.25,
      hangingBlock: this.dropPhase === 'aiming' ? this.activeBlock : null,
      dropGuideY: guide.y,
      dropGuideAligned: guide.aligned,
      blocks: this.blocks,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      crows: this.crows,
      kites: this.kites,
      stars: this.stars,
      clouds: this.clouds,
      speechText: this.speechText,
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new JugaadTowerGame();
});
