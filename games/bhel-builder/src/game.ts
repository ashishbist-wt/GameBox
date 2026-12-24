import { SoundEngine } from './audio';
import { INGREDIENT_LIST, INGREDIENTS } from './ingredients';
import { evaluateServedOrder, generateOrder } from './orders';
import { computeLayout, GameRenderer } from './renderer';
import type {
  CounterActionHitbox,
  FallingItem,
  FloatingText,
  GameMode,
  GameStats,
  HudSnapshot,
  IngredientId,
  Layout,
  Order,
  Particle,
  StackedLayer,
} from './types';

const BEST_SCORE_KEY = 'khelbox:bhel-builder:best';
const MAX_NAPKINS = 3;
const CRITICAL_ANGLE = 0.56; // ~32 degrees
const MAX_LAYERS = 9;
const ORDERS_PER_WAVE = 3;

export class BhelBuilderGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new GameRenderer();
  readonly audio = new SoundEngine();

  private layout: Layout;
  private rafId: number | null = null;
  private lastTs = 0;
  private time = 0;
  private destroyed = false;

  private mode: GameMode = 'title';
  private score = 0;
  private bestScore = 0;
  private wave = 1;
  private combo = 0;
  private maxCombo = 0;
  private served = 0;
  private perfects = 0;
  private spills = 0;
  private napkins = MAX_NAPKINS;
  private lastStats: GameStats | null = null;

  private order: Order | null = null;
  private nextOrder: Order | null = null;
  private layers: StackedLayer[] = [];
  private falling: FallingItem[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  // Cone physics
  private coneAngle = 0;
  private coneAngVel = 0;
  private coneSquash = 0;
  private coneSquashVel = 0;
  private stickiness = 0; // Imli stabilization buff
  private crispness = 1;
  private stabilityGlow = 0;
  private freshGlow = 0;
  private spillProgress = 0;
  private spillResetTimer = 0;
  private serveCooldown = 0;

  // Screen & prop feedback
  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;
  private bellPress = 0;
  private bellRingAlpha = 0;
  private ticketBump = 0;
  private serveFlash = 0;

  // Input state
  private keysHeld = new Set<string>();
  private hoveredBowl: IngredientId | null = null;
  private hoveredAction: CounterActionHitbox['id'] | null = null;
  private pressedBowl: IngredientId | null = null;
  private pressedBowlTimer = 0;
  private pointerX = 0;
  private pointerOverCone = false;
  private lastServedCountForTitle = 0;

  private onHudChange: (snapshot: HudSnapshot) => void;
  private seedCounter = 10;

  constructor(canvas: HTMLCanvasElement, onHudChange: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not initialize 2D canvas context');
    this.ctx = context;
    this.onHudChange = onHudChange;

    this.bestScore = this.loadBestScore();
    this.layout = computeLayout(window.innerWidth, window.innerHeight);

    this.seedTitleShowcase();
    this.handleResize();
    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  private loadBestScore(): number {
    try {
      const raw = localStorage.getItem(BEST_SCORE_KEY);
      const parsed = raw ? parseInt(raw, 10) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  private saveBestScore(val: number): void {
    try {
      localStorage.setItem(BEST_SCORE_KEY, String(Math.floor(val)));
    } catch {
      // ignore storage failure
    }
  }

  getLastServedCount(): number {
    return this.lastServedCountForTitle;
  }

  private seedTitleShowcase(): void {
    const demo: IngredientId[] = ['murmura', 'aloo', 'pyaaz', 'imli', 'teekhi', 'nimbu', 'sev'];
    this.layers = demo.map((id, idx) => ({
      id,
      offsetX: (idx % 2 === 0 ? -1 : 1) * 1.6,
      rot: (idx % 2 === 0 ? -1 : 1) * 0.025,
      squash: 0,
      squashVel: 0,
      seed: 100 + idx * 31,
      glued: id === 'imli',
      age: 0,
    }));
    this.coneAngle = 0.04;
    this.freshGlow = 0.6;
  }

  startGame(): void {
    this.audio.unlock();
    this.audio.playButtonTick();
    this.mode = 'playing';
    this.score = 0;
    this.wave = 1;
    this.combo = 0;
    this.maxCombo = 0;
    this.served = 0;
    this.perfects = 0;
    this.spills = 0;
    this.napkins = MAX_NAPKINS;
    this.lastStats = null;

    this.layers = [];
    this.falling = [];
    this.particles = [];
    this.floatingTexts = [];
    this.coneAngle = 0;
    this.coneAngVel = 0;
    this.coneSquash = 0;
    this.coneSquashVel = 0;
    this.stickiness = 0;
    this.crispness = 1;
    this.stabilityGlow = 0;
    this.freshGlow = 0;
    this.spillProgress = 0;
    this.spillResetTimer = 0;
    this.serveCooldown = 0;
    this.shakeMag = 0;
    this.serveFlash = 0;

    this.order = generateOrder(1);
    this.nextOrder = generateOrder(1, this.order.title);
    this.ticketBump = 1;

    this.emitHud();
  }

  togglePause(): void {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.audio.playButtonTick();
      this.emitHud();
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      this.audio.playButtonTick();
      this.emitHud();
    }
  }

  returnToMenu(): void {
    this.audio.playButtonTick();
    this.mode = 'title';
    this.order = null;
    this.nextOrder = null;
    this.falling = [];
    this.floatingTexts = [];
    this.spillProgress = 0;
    this.spillResetTimer = 0;
    this.seedTitleShowcase();
    this.emitHud();
  }

  toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud();
  }

  private emitHud(): void {
    this.onHudChange({
      mode: this.mode,
      score: this.score,
      bestScore: this.bestScore,
      wave: this.wave,
      combo: this.combo,
      napkins: this.napkins,
      maxNapkins: MAX_NAPKINS,
      served: this.served,
      muted: this.audio.isMuted(),
      stats: this.lastStats,
    });
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
  }

  destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
  }

  private handleResize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.layout = computeLayout(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat && (e.key === ' ' || e.key === 'Enter' || /^[1-7]$/.test(e.key))) {
      return;
    }

    const key = e.key.toLowerCase();
    this.keysHeld.add(key);

    if (key === 'm') {
      this.toggleMute();
      return;
    }
    if (key === 'escape' || key === 'p') {
      if (this.mode === 'playing' || this.mode === 'paused') {
        e.preventDefault();
        this.togglePause();
      }
      return;
    }

    if (this.mode !== 'playing') {
      if ((key === ' ' || key === 'enter') && (this.mode === 'title' || this.mode === 'gameover')) {
        e.preventDefault();
        this.startGame();
      }
      return;
    }

    // Number keys 1–7 drop ingredients
    if (/^[1-7]$/.test(key)) {
      e.preventDefault();
      const idx = parseInt(key, 10) - 1;
      const def = INGREDIENT_LIST[idx];
      if (def) this.dropIngredient(def.id, true);
      return;
    }

    // Serve Bell
    if (key === ' ' || key === 'enter') {
      e.preventDefault();
      this.serveCone();
      return;
    }

    // Undo top scoop
    if (key === 'backspace' || key === 'z') {
      e.preventDefault();
      this.undoLayer();
      return;
    }

    // Clear entire cone
    if (key === 'c' || key === 'x') {
      e.preventDefault();
      this.clearCone();
      return;
    }

    if (key === 'arrowleft' || key === 'arrowright') {
      e.preventDefault();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.key.toLowerCase());
  };

  private getCanvasPoint(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private hitTestBowl(x: number, y: number): IngredientId | null {
    for (const b of this.layout.bowls) {
      const dx = (x - b.cx) / (b.rx * 1.15);
      const dy = (y - b.cy) / (b.ry * 1.55);
      if (dx * dx + dy * dy <= 1) return b.id;
    }
    return null;
  }

  private hitTestAction(x: number, y: number): CounterActionHitbox['id'] | null {
    for (const a of this.layout.actions) {
      const dx = x - a.cx;
      const dy = y - a.cy;
      if (dx * dx + dy * dy <= (a.r + 12) * (a.r + 12)) return a.id;
    }
    return null;
  }

  private handlePointerMove = (e: PointerEvent): void => {
    const p = this.getCanvasPoint(e);
    this.pointerX = p.x;

    // Gentle cursor balance hover over the cone area
    const { conePivotX, conePivotY, coneHeight, coneTopHalfW } = this.layout;
    this.pointerOverCone =
      p.y > conePivotY - coneHeight - 90 &&
      p.y < conePivotY + 20 &&
      Math.abs(p.x - conePivotX) < coneTopHalfW * 2.2;

    if (this.mode !== 'playing') {
      this.hoveredBowl = null;
      this.hoveredAction = null;
      this.canvas.style.cursor = 'default';
      return;
    }

    this.hoveredBowl = this.hitTestBowl(p.x, p.y);
    this.hoveredAction = this.hoveredBowl ? null : this.hitTestAction(p.x, p.y);
    this.canvas.style.cursor = this.hoveredBowl || this.hoveredAction ? 'pointer' : 'default';
  };

  private handlePointerLeave = (): void => {
    this.hoveredBowl = null;
    this.hoveredAction = null;
    this.pointerOverCone = false;
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.mode !== 'playing') return;

    const p = this.getCanvasPoint(e);
    const bowl = this.hitTestBowl(p.x, p.y);
    if (bowl) {
      this.dropIngredient(bowl, true);
      return;
    }
    const action = this.hitTestAction(p.x, p.y);
    if (action === 'bell') {
      this.serveCone();
    } else if (action === 'undo') {
      this.undoLayer();
    } else if (action === 'clear') {
      this.clearCone();
    }
  };

  private getStackTopY(): number {
    const hScale = this.layout.scale * 0.98;
    let y = -20;
    for (const l of this.layers) {
      y -= INGREDIENTS[l.id].layerHeight * hScale * 0.84;
    }
    return y;
  }

  private dropIngredient(id: IngredientId, fromBowl: boolean): void {
    if (this.mode !== 'playing' || this.spillResetTimer > 0 || this.serveCooldown > 0) return;

    // Tactile bowl press animation
    this.pressedBowl = id;
    this.pressedBowlTimer = 0.14;

    const totalPending = this.layers.length + this.falling.length;
    if (totalPending >= MAX_LAYERS) {
      // Overflow triggers spill!
      this.triggerSpill('OVERFLOW!');
      return;
    }

    const bowl = this.layout.bowls.find((b) => b.id === id);
    const startX = fromBowl && bowl ? bowl.cx : this.layout.conePivotX + (Math.random() - 0.5) * 40;
    const startY = fromBowl && bowl ? bowl.cy - bowl.ry * 0.45 : this.layout.conePivotY - this.layout.coneHeight - 130;

    // Landing mouth position above cone
    const mouthOffset = this.coneAngle * this.layout.coneHeight * 0.72;
    const targetX = this.layout.conePivotX + mouthOffset;
    const targetY = this.layout.conePivotY + this.getStackTopY() - 28;

    // Natural ballistic scoop arc from bowl up and down into the cone!
    const flightTime = 0.34;
    const gravity = 1750;
    const vx = (targetX - startX) / flightTime;
    const vy = (targetY - startY - 0.5 * gravity * flightTime * flightTime) / flightTime;

    // Slight organic scoop horizontal scatter (smaller when player actively centers or after imli)
    const jitterScale = Math.max(4, 11 - this.stickiness * 6);
    const targetOffsetX = (Math.random() - 0.5) * jitterScale + this.coneAngle * 14;

    this.falling.push({
      id,
      x: startX,
      y: startY,
      vx,
      vy,
      rot: (Math.random() - 0.5) * 0.6,
      vRot: (Math.random() - 0.5) * 5.2,
      targetOffsetX,
      seed: this.seedCounter++,
      scale: 0.9,
      fromBowl,
      age: 0,
    });

    this.audio.playButtonTick();
  }

  private landIngredient(item: FallingItem): void {
    const def = INGREDIENTS[item.id];
    const isGlued =
      item.id === 'imli' ||
      (this.layers.length > 0 && this.layers[this.layers.length - 1].id === 'imli');

    const newLayer: StackedLayer = {
      id: item.id,
      offsetX: Math.max(-18, Math.min(18, item.targetOffsetX)),
      rot: (Math.random() - 0.5) * (def.isLiquid ? 0.04 : 0.09),
      squash: 1,
      squashVel: 0,
      seed: item.seed,
      glued: isGlued,
      age: 0,
    };
    this.layers.push(newLayer);

    // Squash the whole cone gently
    this.coneSquash = Math.min(1.2, this.coneSquash + (def.isLiquid ? 0.25 : 0.52) * Math.sqrt(def.weight));

    // Apply physical torque / stabilization!
    const heightFactor = 0.6 + this.layers.length * 0.16;
    const torqueDir =
      newLayer.offsetX !== 0 ? Math.sign(newLayer.offsetX) : Math.random() < 0.5 ? -1 : 1;

    if (def.stabilizeFactor >= 0.5) {
      // Imli Chutney! Sticky stabilizer calms wobble dramatically & pulls layers snug
      this.coneAngVel *= 1 - def.stabilizeFactor;
      this.coneAngle *= 0.72;
      this.stickiness = Math.min(1, this.stickiness + 0.65);
      this.stabilityGlow = 1;
      for (const l of this.layers) {
        l.offsetX *= 0.65;
        l.glued = true;
      }
      this.spawnMiniCallout('STEADY!', '#FBBF24', -26);
    } else {
      // Normal torque: heavy Aloo + tall stacks create juicy playful wobble!
      const rawTorque =
        def.weight * heightFactor * (Math.abs(newLayer.offsetX) * 0.045 + 0.16) * torqueDir;
      const damp = 1 - this.stickiness * 0.42;
      this.coneAngVel += rawTorque * damp;

      // Fragile sev crown amplifies sway feedback slightly if already tilting
      if (item.id === 'sev' && Math.abs(this.coneAngle) > 0.18) {
        this.coneAngVel += Math.sign(this.coneAngle) * 0.14;
      }
    }

    // Crispness & zesty flavor feedback
    if (def.freshBoost > 0) {
      this.crispness = Math.min(1, this.crispness + def.freshBoost);
      if (item.id === 'nimbu') {
        this.freshGlow = 1;
        this.spawnMiniCallout('FRESH! +', '#D9F99D', -30);
      }
    }
    if (item.id === 'teekhi') {
      this.spawnMiniCallout('ZING! +30', '#4ADE80', -28);
    }

    // Audio & impact particles
    this.audio.playIngredientDrop(item.id);
    const impactWorld = this.getConeTopWorldPos();
    this.spawnIngredientParticles(item.id, impactWorld.x, impactWorld.y, 12);

    // Subtle ticket bump & shake
    this.shakeMag = Math.max(this.shakeMag, def.weight * 2.8);
    if (this.order) {
      this.order.swingVel += torqueDir * 0.08;
    }

    // Check overflow spill
    if (this.layers.length >= MAX_LAYERS) {
      this.triggerSpill('OVERFLOW!');
    }
  }

  private getConeTopWorldPos(): { x: number; y: number } {
    const stackY = this.getStackTopY();
    const cos = Math.cos(this.coneAngle);
    const sin = Math.sin(this.coneAngle);
    return {
      x: this.layout.conePivotX - stackY * sin,
      y: this.layout.conePivotY + stackY * cos,
    };
  }

  private spawnMiniCallout(text: string, color: string, dy = 0): void {
    const pos = this.getConeTopWorldPos();
    this.floatingTexts.push({
      x: pos.x + (Math.random() - 0.5) * 34,
      y: pos.y + dy,
      vy: -48,
      text,
      color,
      scale: 0.62,
      life: 0,
      maxLife: 0.85,
    });
  }

  private undoLayer(): void {
    if (this.mode !== 'playing' || this.spillResetTimer > 0) return;
    if (this.layers.length === 0) {
      this.audio.playEmptyRefuse();
      return;
    }
    const removed = this.layers.pop();
    if (removed) {
      this.audio.playUndo();
      const pos = this.getConeTopWorldPos();
      this.spawnIngredientParticles(removed.id, pos.x, pos.y, 8);
      this.coneAngVel *= 0.65;
      this.coneSquash = -0.25;
      if (removed.id === 'imli') {
        this.stickiness = Math.max(0, this.stickiness - 0.45);
      }
    }
  }

  private clearCone(): void {
    if (this.mode !== 'playing' || this.spillResetTimer > 0) return;
    if (this.layers.length === 0 && this.falling.length === 0) {
      this.audio.playEmptyRefuse();
      return;
    }
    this.audio.playTrash();
    const pos = this.getConeTopWorldPos();
    for (const l of this.layers) {
      this.spawnIngredientParticles(l.id, pos.x, pos.y, 5);
    }
    this.layers = [];
    this.falling = [];
    this.coneAngle *= 0.25;
    this.coneAngVel = 0;
    this.stickiness = 0;
    this.crispness = 1;
    this.floatingTexts.push({
      x: this.layout.conePivotX,
      y: this.layout.conePivotY - this.layout.coneHeight * 0.72,
      vy: -42,
      text: 'TOSSED!',
      color: '#CBD5E1',
      scale: 0.72,
      life: 0,
      maxLife: 0.75,
    });
  }

  private serveCone(): void {
    if (this.mode !== 'playing' || !this.order || this.spillResetTimer > 0 || this.serveCooldown > 0) {
      return;
    }

    // Ring the brass bell!
    this.bellPress = 1;
    this.bellRingAlpha = 1;

    if (this.layers.length === 0) {
      this.audio.playEmptyRefuse();
      this.shakeMag = 3;
      this.floatingTexts.push({
        x: this.layout.conePivotX,
        y: this.layout.conePivotY - this.layout.coneHeight - 20,
        vy: -35,
        text: 'EMPTY CONE!',
        subtext: 'Add layers first (1–7)',
        color: '#FCA5A5',
        scale: 0.72,
        life: 0,
        maxLife: 0.95,
      });
      return;
    }

    // Flush any remaining falling ingredients right away so frantic taps still count!
    if (this.falling.length > 0) {
      const pending = [...this.falling];
      this.falling = [];
      for (const f of pending) {
        if (this.layers.length < MAX_LAYERS) this.landIngredient(f);
      }
    }

    this.audio.playBell();
    const res = evaluateServedOrder(
      this.order,
      this.layers,
      this.crispness,
      Math.abs(this.coneAngle),
      CRITICAL_ANGLE,
      this.combo
    );

    this.audio.playRating(res.rating);

    const cx = this.layout.conePivotX;
    const cy = this.layout.conePivotY - this.layout.coneHeight - 36;

    if (res.loseNapkin) {
      this.combo = 0;
      this.napkins = Math.max(0, this.napkins - 1);
      this.shakeMag = 8;
      this.floatingTexts.push({
        x: cx,
        y: cy,
        vy: -40,
        text: res.rating,
        subtext: 'Check the ticket order!',
        color: '#F87171',
        scale: 1.0,
        life: 0,
        maxLife: 1.3,
      });
      if (this.napkins <= 0) {
        this.emitHud();
        this.triggerGameOver('wrong');
        return;
      }
    } else {
      this.score += res.points;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        this.saveBestScore(this.bestScore);
      }
      this.served++;
      this.lastServedCountForTitle = this.served;

      if (res.rating === 'PERFECT!') {
        this.perfects++;
        this.serveFlash = 1;
        this.spawnCelebrationConfetti(cx, cy + 30, 28);
      } else if (res.rating === 'TASTY!') {
        this.serveFlash = 0.55;
        this.spawnCelebrationConfetti(cx, cy + 30, 14);
      }

      if (res.comboAdded) {
        this.combo++;
        this.maxCombo = Math.max(this.maxCombo, this.combo);
      } else {
        this.combo = 0;
      }

      const ratingColor =
        res.rating === 'PERFECT!' ? '#FDE047' : res.rating === 'TASTY!' ? '#6EE7B7' : '#FDBA74';
      const detail =
        res.rating === 'PERFECT!'
          ? `+${res.points} · Crisp ${Math.round(res.crispness * 100)}%`
          : `+${res.points} pts`;

      this.floatingTexts.push({
        x: cx,
        y: cy,
        vy: -46,
        text: res.rating,
        subtext: detail,
        color: ratingColor,
        scale: res.rating === 'PERFECT!' ? 1.15 : 0.96,
        life: 0,
        maxLife: 1.35,
      });

      // Check Wave advancement!
      const newWave = 1 + Math.floor(this.served / ORDERS_PER_WAVE);
      if (newWave > this.wave) {
        this.wave = newWave;
        this.audio.playWaveUp();
        this.floatingTexts.push({
          x: cx,
          y: cy - 58,
          vy: -32,
          text: `WAVE ${this.wave}!`,
          subtext: 'Taller midnight orders incoming',
          color: '#FBBF24',
          scale: 0.9,
          life: 0,
          maxLife: 1.5,
        });
      }
    }

    // Advance queue & reset cone smoothly
    this.layers = [];
    this.coneAngle = 0;
    this.coneAngVel = 0;
    this.stickiness = 0;
    this.crispness = 1;
    this.serveCooldown = 0.25;
    this.advanceOrder();
    this.emitHud();
  }

  private advanceOrder(): void {
    const prevTitle = this.order?.title;
    this.order = this.nextOrder ?? generateOrder(this.wave, prevTitle);
    this.order.enterProgress = 0;
    this.order.swingAngle = -0.24;
    this.order.swingVel = 0.65;
    this.nextOrder = generateOrder(this.wave, this.order.title);
    this.ticketBump = 1;
  }

  private triggerSpill(label: string): void {
    if (this.spillResetTimer > 0) return;

    this.audio.playSpill();
    this.spills++;
    this.combo = 0;
    this.napkins = Math.max(0, this.napkins - 1);
    this.shakeMag = 14;
    this.spillProgress = 0.01;
    this.spillResetTimer = 1.05;
    this.falling = [];

    // Erupt every ingredient + newspaper scraps across the counter!
    const topPos = this.getConeTopWorldPos();
    const dir = this.coneAngle >= 0 ? 1 : -1;
    for (const l of this.layers) {
      this.spawnSpillBurst(l.id, topPos.x, topPos.y, dir, 14);
    }
    this.spawnSpillBurst('murmura', topPos.x, topPos.y, dir, 18);
    // Newspaper scraps
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: this.layout.conePivotX + (Math.random() - 0.5) * 40,
        y: this.layout.conePivotY - this.layout.coneHeight * 0.5,
        vx: dir * (120 + Math.random() * 200) + (Math.random() - 0.5) * 90,
        vy: -140 - Math.random() * 180,
        size: 6 + Math.random() * 5,
        color: i % 2 === 0 ? '#E8D9BE' : '#D5C19E',
        alpha: 1,
        life: 0,
        maxLife: 1.1 + Math.random() * 0.35,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10,
        gravity: 780,
        shape: 'scrap',
      });
    }

    this.floatingTexts.push({
      x: this.layout.conePivotX,
      y: this.layout.conePivotY - this.layout.coneHeight - 24,
      vy: -36,
      text: label,
      subtext: this.napkins > 0 ? `${this.napkins} napkin${this.napkins === 1 ? '' : 's'} left` : 'No napkins left!',
      color: '#F87171',
      scale: 1.15,
      life: 0,
      maxLife: 1.25,
    });

    this.emitHud();
    if (this.napkins <= 0) {
      window.setTimeout(() => {
        if (!this.destroyed && this.mode === 'playing' && this.napkins <= 0) {
          this.triggerGameOver('spill');
        }
      }, 880);
    }
  }

  private triggerGameOver(reason: GameStats['reason']): void {
    const isNewBest = this.score > 0 && this.score >= this.bestScore;
    if (isNewBest) {
      this.saveBestScore(this.bestScore);
    }
    this.lastStats = {
      score: this.score,
      bestScore: this.bestScore,
      isNewBest,
      wave: this.wave,
      served: this.served,
      perfects: this.perfects,
      maxCombo: this.maxCombo,
      spills: this.spills,
      reason,
    };
    this.mode = 'gameover';
    this.audio.playGameOver();
    this.emitHud();
  }

  private spawnIngredientParticles(id: IngredientId, x: number, y: number, count: number): void {
    const def = INGREDIENTS[id];
    const shape: Particle['shape'] =
      id === 'murmura'
        ? 'grain'
        : id === 'aloo'
          ? 'cube'
          : id === 'sev'
            ? 'strand'
            : id === 'nimbu'
              ? 'spark'
              : 'drop';

    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
      const spd = 70 + Math.random() * 190;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 38,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        size: id === 'sev' ? 4.5 + Math.random() * 2.5 : id === 'nimbu' ? 4 + Math.random() * 3 : 3 + Math.random() * 2.8,
        color: i % 3 === 0 ? def.accentColor : def.color,
        alpha: 1,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.32,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10,
        gravity: id === 'nimbu' ? 220 : 680,
        shape,
      });
    }
  }

  private spawnSpillBurst(id: IngredientId, x: number, y: number, dir: number, count: number): void {
    const def = INGREDIENTS[id];
    const shape: Particle['shape'] =
      id === 'murmura' ? 'grain' : id === 'aloo' ? 'cube' : id === 'sev' ? 'strand' : 'drop';
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 28,
        y: y + (Math.random() - 0.5) * 20,
        vx: dir * (130 + Math.random() * 290) + (Math.random() - 0.5) * 140,
        vy: -120 - Math.random() * 240,
        size: 3.5 + Math.random() * 3.5,
        color: i % 2 === 0 ? def.color : def.accentColor,
        alpha: 1,
        life: 0,
        maxLife: 0.8 + Math.random() * 0.45,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 14,
        gravity: 880,
        shape,
      });
    }
  }

  private spawnCelebrationConfetti(x: number, y: number, count: number): void {
    const palette = ['#FDE047', '#FB923C', '#4ADE80', '#F472B6', '#38BDF8', '#FFF6E3'];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 240;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        size: 4 + Math.random() * 3.5,
        color: palette[i % palette.length],
        alpha: 1,
        life: 0,
        maxLife: 0.85 + Math.random() * 0.4,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 12,
        gravity: 460,
        shape: 'confetti',
      });
    }
  }

  private getNudgeDirection(): number {
    let dir = 0;
    if (this.keysHeld.has('arrowleft') || this.keysHeld.has('a')) dir -= 1;
    if (this.keysHeld.has('arrowright') || this.keysHeld.has('d')) dir += 1;

    // Gentle mouse steering when hovering directly over the cone
    if (dir === 0 && this.pointerOverCone && this.mode === 'playing') {
      const diff = (this.pointerX - this.layout.conePivotX) / Math.max(60, this.layout.coneTopHalfW);
      if (Math.abs(diff) > 0.14) {
        dir = Math.max(-1, Math.min(1, diff * 0.85));
      }
    }
    return dir;
  }

  private startLoop(): void {
    this.lastTs = performance.now();
    const tick = (now: number) => {
      if (this.destroyed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.update(dt);
      this.draw();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    this.time += dt;

    // Animate title showcase gently
    if (this.mode === 'title') {
      this.coneAngle = Math.sin(this.time * 1.15) * 0.055;
      this.freshGlow = 0.45 + 0.2 * Math.sin(this.time * 2.2);
      this.updateParticles(dt);
      return;
    }

    if (this.mode !== 'playing') {
      this.updateParticles(dt);
      return;
    }

    // Cool timers
    if (this.pressedBowlTimer > 0) this.pressedBowlTimer = Math.max(0, this.pressedBowlTimer - dt);
    if (this.serveCooldown > 0) this.serveCooldown = Math.max(0, this.serveCooldown - dt);
    if (this.bellPress > 0) this.bellPress = Math.max(0, this.bellPress - dt * 5);
    if (this.bellRingAlpha > 0) this.bellRingAlpha = Math.max(0, this.bellRingAlpha - dt * 1.7);
    if (this.stabilityGlow > 0) this.stabilityGlow = Math.max(0, this.stabilityGlow - dt * 1.35);
    if (this.freshGlow > 0) this.freshGlow = Math.max(0, this.freshGlow - dt * 0.45);
    if (this.ticketBump > 0) this.ticketBump = Math.max(0, this.ticketBump - dt * 3.5);
    if (this.serveFlash > 0) this.serveFlash = Math.max(0, this.serveFlash - dt * 2.6);

    // Camera shake decay
    if (this.shakeMag > 0.1) {
      this.shakeX = (Math.random() - 0.5) * this.shakeMag * 2;
      this.shakeY = (Math.random() - 0.5) * this.shakeMag * 2;
      this.shakeMag *= Math.pow(0.001, dt);
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
      this.shakeMag = 0;
    }

    // Spill recovery sequence
    if (this.spillResetTimer > 0) {
      this.spillResetTimer -= dt;
      this.spillProgress = Math.min(1, this.spillProgress + dt * 2.2);
      if (this.spillResetTimer <= 0 && this.napkins > 0) {
        this.spillProgress = 0;
        this.layers = [];
        this.coneAngle = 0;
        this.coneAngVel = 0;
        this.stickiness = 0;
        this.crispness = 1;
      }
      this.updateParticles(dt);
      this.updateFloatingTexts(dt);
      return;
    }

    // Order ticket pendulum sway & patience countdown
    if (this.order) {
      this.order.enterProgress = Math.min(1, this.order.enterProgress + dt * 4.2);
      const spring = -18 * this.order.swingAngle - 3.6 * this.order.swingVel;
      this.order.swingVel += spring * dt;
      this.order.swingAngle += this.order.swingVel * dt;

      this.order.patience = Math.max(0, this.order.patience - dt);
      if (this.order.patience <= 0) {
        this.audio.playRating('WRONG!');
        this.combo = 0;
        this.napkins = Math.max(0, this.napkins - 1);
        this.shakeMag = 7;
        this.floatingTexts.push({
          x: this.layout.conePivotX,
          y: this.layout.conePivotY - this.layout.coneHeight - 28,
          vy: -36,
          text: 'TOO LATE!',
          subtext: 'Customer grabbed vada pav instead',
          color: '#FCA5A5',
          scale: 0.92,
          life: 0,
          maxLife: 1.45,
        });
        this.layers = [];
        this.falling = [];
        this.coneAngle = 0;
        this.coneAngVel = 0;
        this.stickiness = 0;
        this.crispness = 1;
        this.emitHud();
        if (this.napkins <= 0) {
          this.triggerGameOver('patience');
          return;
        }
        this.advanceOrder();
      }
    }

    // Update falling ingredients with ballistic gravity
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      f.age += dt;
      f.vy += 1750 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.rot += f.vRot * dt;

      const mouth = this.getConeTopWorldPos();
      const landed = f.vy > 0 && (f.y >= mouth.y + 8 || f.age >= 0.42);
      if (landed) {
        this.falling.splice(i, 1);
        this.landIngredient(f);
      }
    }

    // Update layer squash springs & moisture crispness decay
    let wetCount = 0;
    let totalMass = 0;
    let comX = 0;
    let tallFactor = 0;
    for (let i = 0; i < this.layers.length; i++) {
      const l = this.layers[i];
      const def = INGREDIENTS[l.id];
      l.age += dt;
      if (def.moisture > 0) wetCount += def.moisture;
      // Spring squash settle
      const sAcc = -180 * l.squash - 14 * l.squashVel;
      l.squashVel += sAcc * dt;
      l.squash += l.squashVel * dt;

      totalMass += def.weight;
      comX += l.offsetX * def.weight;
      tallFactor += def.weight * (i + 1) * 0.22;
    }

    // Gentle crispness decay when wet chutneys sit waiting inside cone
    if (wetCount > 0.05 && this.layers.length > 0) {
      this.crispness = Math.max(0.45, this.crispness - wetCount * 0.018 * dt);
    }

    // Cone squash spring
    const csAcc = -160 * this.coneSquash - 12 * this.coneSquashVel;
    this.coneSquashVel += csAcc * dt;
    this.coneSquash += this.coneSquashVel * dt;

    // Cone tilt pendulum + gentle inverted-pendulum instability on tall/heavy stacks!
    const nudge = this.getNudgeDirection();
    const avgComX = totalMass > 0 ? comX / totalMass : 0;
    const gravityTopple =
      this.layers.length >= 2
        ? Math.sin(this.coneAngle) * (0.65 + tallFactor * 0.34) * (1 - this.stickiness * 0.55)
        : 0;
    const comTorque = avgComX * 0.032 * (1 + this.layers.length * 0.14);
    const holderRestore = -this.coneAngle * (4.2 + this.stickiness * 3.8);
    const damping = -this.coneAngVel * (2.6 + this.stickiness * 2.5);
    const playerControl = nudge * 2.65;
    // Tiny organic Chaupati sea breeze tug on tall cones
    const breeze =
      this.layers.length >= 3
        ? Math.sin(this.time * 1.35) * 0.065 * Math.min(2, this.layers.length / 4) * (1 - this.stickiness * 0.65)
        : 0;

    this.coneAngVel += (gravityTopple + comTorque + holderRestore + damping + playerControl + breeze) * dt;
    this.coneAngle += this.coneAngVel * dt;

    // Slowly fade Imli buff slightly over long stretches so future layers stay lively
    if (this.stickiness > 0) {
      this.stickiness = Math.max(0, this.stickiness - dt * 0.032);
    }

    // Critical spill check!
    if (Math.abs(this.coneAngle) >= CRITICAL_ANGLE && this.layers.length > 0) {
      this.coneAngle = Math.sign(this.coneAngle) * CRITICAL_ANGLE;
      this.triggerSpill('SPILLED!');
    }

    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vRot * dt;

      // Bounce lightly on counter surface!
      if (p.y > this.layout.counterY + 26 && p.vy > 0 && p.shape !== 'spark' && p.shape !== 'confetti') {
        p.y = this.layout.counterY + 26;
        p.vy *= -0.36;
        p.vx *= 0.72;
      }
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life += dt;
      if (ft.life >= ft.maxLife) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.18, dt);
    }
  }

  private draw(): void {
    this.renderer.render(this.ctx, {
      time: this.time,
      mode: this.mode,
      layout: this.layout,
      wave: this.wave,
      crispness: this.crispness,
      order: this.order,
      nextOrder: this.nextOrder,
      layers: this.layers,
      falling: this.falling,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      coneAngle: this.coneAngle,
      coneSquash: this.coneSquash,
      criticalAngle: CRITICAL_ANGLE,
      stabilityGlow: this.stabilityGlow,
      freshGlow: this.freshGlow,
      spillProgress: this.spillProgress,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      bellPress: this.bellPress,
      bellRingAlpha: this.bellRingAlpha,
      hoveredBowl: this.hoveredBowl,
      hoveredAction: this.hoveredAction,
      pressedBowl: this.pressedBowl,
      pressedBowlTimer: this.pressedBowlTimer,
      combo: this.combo,
      nudgeDir: this.getNudgeDirection(),
      pointerActive: this.pointerOverCone,
      ticketBump: this.ticketBump,
      serveFlash: this.serveFlash,
    });
  }
}
