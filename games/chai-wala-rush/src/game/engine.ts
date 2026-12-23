import { AudioEngine } from './audio';
import {
  ARCHETYPES,
  BASE_CHAI_PAY,
  BISCUIT_BONUS,
  BREW_OVERBOIL_AT,
  BREW_READY_MIN,
  BURNER_COUNT,
  KULHAD_BONUS,
  MAX_LIVES,
  PERFECT_FROTH_BONUS,
  RACK_COUNT,
  RECIPE_NAMES,
  SPICE_BONUS_PAY,
  SPICES,
  STATIONS,
  STORAGE_KEY,
  TRAIN_CLEAR_BONUS,
  sameSpices,
  spiceKey,
} from './config';
import { computeLayout, pointInRect } from './layout';
import type {
  Burner,
  CupStyle,
  FloatingText,
  FlyingItem,
  GamePhase,
  HudSnapshot,
  LayoutMetrics,
  Particle,
  Passenger,
  PassengerArchetypeId,
  RackSlot,
  ReadyCup,
  SpiceId,
  StationConfig,
  TrainPhase,
} from './types';

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onScreenShake?: (strength: number) => void;
}

export class ChaiWalaEngine {
  public readonly audio = new AudioEngine();
  private callbacks: EngineCallbacks;

  public phase: GamePhase = 'title';
  public stationIndex = 0;
  public endless = false;
  public shiftNumber = 1;
  public shiftCash = 0;
  public totalCash = 0;
  public lives = MAX_LIVES;
  public combo = 0;
  public bestCombo = 0;
  public cupsServed = 0;
  public perfectCount = 0;
  public trainsCleared = 0;
  public shiftBonus = 0;
  public failReason = '';
  public lastTipText = '';

  public bestCash = 0;
  public bestCups = 0;

  public trainPhase: TrainPhase = 'away';
  public trainOffset = 1.25; // -1.3 (left exit) .. 0 (docked) .. +1.3 (right entry)
  public trainTimer = 0;
  public trainMaxTimer = 30;
  public trainAwayTimer = 0;
  public warningWhistlePlayed = false;
  public allServedPause = 0;
  public shiftClearDelay = 0;
  public screenShake = 0;
  public ambientTime = 0;
  public pointerX = 0;
  public pointerY = 0;
  public hoveredKey = '';
  public rainDrops: Array<{ x: number; y: number; len: number; speed: number }> = [];

  public burners: Burner[] = [];
  public rack: RackSlot[] = [];
  public passengers: Passenger[] = [];
  public flyingItems: FlyingItem[] = [];
  public particles: Particle[] = [];
  public floatingTexts: FloatingText[] = [];

  public selectedBurner: number | null = 0;
  public heldCup: ReadyCup | null = null;
  public kulhadMode = false;
  public biscuitArmed = false;

  public layout: LayoutMetrics = computeLayout(1280, 720, 3);

  private nextPassengerId = 1;
  private nextFlyingId = 1;
  private hudEmitAccum = 0;
  private pendingShiftBonus = false;
  private trainsThisShift = 0;

  constructor(callbacks: EngineCallbacks) {
    this.callbacks = callbacks;
    this.loadBest();
    this.resetKitchen();
    this.initRain();
    this.spawnTitleShowcase();
  }

  public get station(): StationConfig {
    return STATIONS[Math.min(this.stationIndex, STATIONS.length - 1)];
  }

  public get currentTargetCash(): number {
    if (!this.endless) return this.station.targetCash;
    return this.station.targetCash + (this.shiftNumber - STATIONS.length) * 420;
  }

  private loadBest(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { bestCash?: number; bestCups?: number };
      this.bestCash = Number(parsed.bestCash) || 0;
      this.bestCups = Number(parsed.bestCups) || 0;
    } catch {
      // ignore storage errors
    }
  }

  private saveBest(): void {
    try {
      let changed = false;
      if (this.totalCash > this.bestCash) {
        this.bestCash = this.totalCash;
        changed = true;
      }
      if (this.cupsServed > this.bestCups) {
        this.bestCups = this.cupsServed;
        changed = true;
      }
      if (changed) {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ bestCash: this.bestCash, bestCups: this.bestCups })
        );
      }
    } catch {
      // ignore storage errors
    }
  }

  private initRain(): void {
    this.rainDrops = [];
    for (let i = 0; i < 90; i++) {
      this.rainDrops.push({
        x: Math.random(),
        y: Math.random(),
        len: 14 + Math.random() * 18,
        speed: 0.75 + Math.random() * 0.55,
      });
    }
  }

  private resetKitchen(): void {
    this.burners = Array.from({ length: BURNER_COUNT }, (_, index) => ({
      index,
      state: 'empty',
      brew: null,
      flamePhase: Math.random() * Math.PI * 2,
      wobble: 0,
      shake: 0,
      boilSoundCooldown: 0,
    }));
    this.rack = Array.from({ length: RACK_COUNT }, (_, index) => ({
      index,
      cup: null,
      bounce: 0,
    }));
    this.heldCup = null;
    this.selectedBurner = 0;
    this.kulhadMode = false;
    this.biscuitArmed = false;
    this.flyingItems = [];
    this.floatingTexts = [];
  }

  private spawnTitleShowcase(): void {
    this.stationIndex = 0;
    this.trainPhase = 'docked';
    this.trainOffset = 0;
    this.layout = computeLayout(this.layout.w, this.layout.h, this.station.windows);
    this.passengers = [];
    for (let i = 0; i < this.station.windows; i++) {
      this.passengers.push(this.createPassenger(i));
    }
    // Put two simmering chai pans for lively background steam
    this.burners[0].state = 'ready';
    this.burners[0].brew = {
      spices: ['adrak'],
      progress: 0.84,
      froth: 0.85,
      frothPulls: 2,
      pullAnim: 0,
      cupStyle: 'glass',
    };
    this.burners[1].state = 'brewing';
    this.burners[1].brew = {
      spices: ['elaichi'],
      progress: 0.45,
      froth: 0.35,
      frothPulls: 1,
      pullAnim: 0,
      cupStyle: 'glass',
    };
  }

  public resize(w: number, h: number): void {
    this.layout = computeLayout(w, h, this.station.windows);
  }

  public startNewGame(): void {
    this.audio.unlock();
    this.stationIndex = 0;
    this.shiftNumber = 1;
    this.endless = false;
    this.totalCash = 0;
    this.shiftCash = 0;
    this.lives = MAX_LIVES;
    this.combo = 0;
    this.bestCombo = 0;
    this.cupsServed = 0;
    this.perfectCount = 0;
    this.trainsCleared = 0;
    this.shiftBonus = 0;
    this.failReason = '';
    this.lastTipText = '';
    this.trainsThisShift = 0;
    this.pendingShiftBonus = false;
    this.shiftClearDelay = 0;
    this.allServedPause = 0;
    this.particles = [];
    this.resetKitchen();
    this.layout = computeLayout(this.layout.w, this.layout.h, this.station.windows);
    this.phase = 'playing';
    this.callNextTrain(true);
    this.emitHud();
  }

  public startNextShift(): void {
    this.audio.unlock();
    this.shiftNumber += 1;
    if (this.stationIndex < STATIONS.length - 1) {
      this.stationIndex += 1;
    } else {
      this.endless = true;
    }
    this.shiftCash = 0;
    this.trainsThisShift = 0;
    this.shiftClearDelay = 0;
    this.allServedPause = 0;
    this.pendingShiftBonus = false;
    // Restore 1 heart on shift clear as a warm reward
    if (this.lives < MAX_LIVES) {
      this.lives += 1;
    }
    this.resetKitchen();
    this.layout = computeLayout(this.layout.w, this.layout.h, this.station.windows);
    this.phase = 'playing';
    this.callNextTrain(true);
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.emitHud();
    }
  }

  public returnToMenu(): void {
    this.phase = 'title';
    this.resetKitchen();
    this.spawnTitleShowcase();
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.toggleMute();
    this.emitHud();
  }

  private callNextTrain(playHorn: boolean): void {
    this.trainPhase = 'arriving';
    this.trainOffset = 1.28;
    this.trainMaxTimer = Math.max(
      19,
      this.station.trainStaySec - (this.endless ? (this.shiftNumber - STATIONS.length) * 1.4 : 0)
    );
    this.trainTimer = this.trainMaxTimer;
    this.warningWhistlePlayed = false;
    this.allServedPause = 0;
    this.passengers = [];
    for (let i = 0; i < this.station.windows; i++) {
      this.passengers.push(this.createPassenger(i));
    }
    if (playHorn) {
      this.audio.playTrainHorn();
    }
  }

  private createPassenger(windowIndex: number): Passenger {
    const st = this.station;
    const pool: PassengerArchetypeId[] =
      st.index === 0
        ? ['babu', 'student', 'dadi']
        : st.index === 1
        ? ['babu', 'student', 'dadi', 'uncle']
        : ['babu', 'student', 'dadi', 'uncle', 'rush'];
    const archId = pick(pool);
    const def = ARCHETYPES[archId];
    const gender = pick(def.genderPool);

    // Build recipe order
    const spices: SpiceId[] = [];
    const wantSpiceRoll = Math.random();
    if (wantSpiceRoll > 0.22) {
      const first = pick(st.unlockedSpices);
      spices.push(first);
      if (st.allowDoubleSpice && Math.random() < 0.36) {
        const others = st.unlockedSpices.filter((s) => s !== first);
        if (others.length > 0) {
          spices.push(pick(others));
        }
      }
    }
    const cupStyle: CupStyle = Math.random() < st.kulhadChance ? 'kulhad' : 'glass';
    const wantsBiscuit = Math.random() < st.biscuitChance;
    const label = RECIPE_NAMES[spiceKey(spices)] || 'Special Chai';
    const basePay =
      BASE_CHAI_PAY +
      spices.length * SPICE_BONUS_PAY +
      def.tipBonus +
      (cupStyle === 'kulhad' ? KULHAD_BONUS : 0);

    const maxPatience = Math.max(
      14,
      (st.patienceSec - (this.endless ? (this.shiftNumber - STATIONS.length) * 1.1 : 0)) *
        def.patienceMult
    );

    return {
      id: this.nextPassengerId++,
      windowIndex,
      archetype: archId,
      name: pick(def.names),
      shirtColor: pick(def.shirtColors),
      accentColor: pick(def.accentColors),
      skinTone: pick(def.skinTones),
      hairColor: pick(def.hairColors),
      gender,
      hasGlasses: archId === 'babu' || archId === 'dadi' || (archId === 'uncle' && Math.random() < 0.6),
      hasMustache: gender === 'm' && (archId === 'babu' || archId === 'uncle'),
      hasHeadphones: archId === 'student' && Math.random() < 0.55,
      order: {
        spices,
        cupStyle,
        wantsBiscuit,
        biscuitServed: false,
        label,
        basePay,
      },
      patience: 1,
      maxPatience,
      status: 'waiting',
      bobPhase: Math.random() * Math.PI * 2,
      enterAnim: 0,
      reactAnim: 0,
      serveFlash: 0,
    };
  }

  public update(dtRaw: number): void {
    const dt = Math.min(0.05, Math.max(0, dtRaw));
    this.ambientTime += dt;

    // Rain update always runs visually
    if (this.station.isRainy) {
      for (const d of this.rainDrops) {
        d.x -= dt * 0.14 * d.speed;
        d.y += dt * 1.35 * d.speed;
        if (d.y > 1.05 || d.x < -0.05) {
          d.x = Math.random() * 1.15;
          d.y = -0.05 - Math.random() * 0.15;
        }
      }
    }

    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 28);
    }

    // Particles & floating texts keep animating gently on title/clear too
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    if (this.phase === 'title') {
      // Gentle steam on showcase burners
      this.updateBurnerSteam(dt);
      for (const p of this.passengers) {
        p.bobPhase += dt * 2.4;
        p.enterAnim = Math.min(1, p.enterAnim + dt * 3);
      }
      return;
    }

    if (this.phase !== 'playing') {
      return;
    }

    // Shift clear celebration delay
    if (this.shiftClearDelay > 0) {
      this.shiftClearDelay -= dt;
      this.updateFlyingItems(dt);
      if (this.shiftClearDelay <= 0) {
        this.finishShift();
      }
      this.emitHudThrottled(dt);
      return;
    }

    this.updateTrain(dt);
    this.updateBurners(dt);
    this.updateRack(dt);
    this.updatePassengers(dt);
    this.updateFlyingItems(dt);
    this.emitHudThrottled(dt);
  }

  private updateTrain(dt: number): void {
    if (this.trainPhase === 'arriving') {
      this.trainOffset = Math.max(0, this.trainOffset - dt * 1.18);
      // Brake steam puffs under train
      if (Math.random() < 0.45 && this.trainOffset < 0.45) {
        this.spawnParticle({
          x: this.layout.w * (0.2 + Math.random() * 0.6),
          y: this.layout.platformY - 4,
          vx: (Math.random() - 0.5) * 40,
          vy: -24 - Math.random() * 28,
          size: 10 + Math.random() * 14,
          maxLife: 0.75,
          color: '#f8fafc',
          alpha: 0.48,
          kind: 'steam',
          gravity: -16,
        });
      }
      if (this.trainOffset <= 0.001) {
        this.trainOffset = 0;
        this.trainPhase = 'docked';
      }
    } else if (this.trainPhase === 'docked' || this.trainPhase === 'warning') {
      // Check if all passengers already served!
      const waitingCount = this.passengers.filter((p) => p.status === 'waiting').length;
      if (waitingCount === 0 && this.flyingItems.length === 0) {
        if (this.allServedPause <= 0) {
          this.allServedPause = 1.05;
          this.trainsCleared += 1;
          this.trainsThisShift += 1;
          const bonus = TRAIN_CLEAR_BONUS + this.stationIndex * 20;
          this.addCash(bonus, this.layout.w * 0.5, this.layout.trainY + 34, 'GREEN FLAG CLEAR!', `+₹${bonus}`, '#4ade80');
          this.audio.playWhistle();
          this.spawnConfetti(this.layout.w * 0.5, this.layout.trainY + 60, 26);
          if (this.shouldClearShiftNow()) {
            this.shiftClearDelay = 1.1;
            this.pendingShiftBonus = true;
            return;
          }
        } else {
          this.allServedPause -= dt;
          if (this.allServedPause <= 0) {
            this.trainPhase = 'departing';
            this.audio.playTrainHorn();
          }
        }
        return;
      }

      this.trainTimer = Math.max(0, this.trainTimer - dt);
      if (this.trainTimer <= this.station.warningSec && this.trainPhase === 'docked') {
        this.trainPhase = 'warning';
        if (!this.warningWhistlePlayed) {
          this.warningWhistlePlayed = true;
          this.audio.playWhistle();
          this.floatingTexts.push({
            x: this.layout.w * 0.5,
            y: this.layout.trainY + 12,
            vy: -24,
            text: 'LAST CALL!',
            subtext: 'Train departing soon!',
            color: '#fbbf24',
            life: 1.8,
            maxLife: 1.8,
            scale: 1.18,
          });
        }
      }
      if (this.trainTimer <= 0) {
        this.departTrainWithUnserved();
      }
    } else if (this.trainPhase === 'departing') {
      this.trainOffset -= dt * (0.65 + (1 - Math.max(-1, this.trainOffset)) * 0.9);
      if (this.trainOffset <= -1.32) {
        this.trainPhase = 'away';
        this.trainAwayTimer = 1.05;
      }
    } else if (this.trainPhase === 'away') {
      this.trainAwayTimer -= dt;
      if (this.trainAwayTimer <= 0) {
        this.callNextTrain(true);
      }
    }
  }

  private departTrainWithUnserved(): void {
    this.audio.playTrainHorn();
    const unserved = this.passengers.filter((p) => p.status === 'waiting');
    if (unserved.length > 0) {
      let lost = 0;
      for (const p of unserved) {
        p.status = 'leaving_angry';
        p.reactAnim = 1;
        lost += 1;
      }
      this.combo = 0;
      this.lives = Math.max(0, this.lives - 1);
      this.triggerShake(10);
      this.audio.playError();
      this.floatingTexts.push({
        x: this.layout.w * 0.5,
        y: this.layout.trainY + 42,
        vy: -32,
        text: `${lost} LEFT UNSERVED!`,
        subtext: '-1 Reputation',
        color: '#fb7185',
        life: 1.7,
        maxLife: 1.7,
        scale: 1.1,
      });
      if (this.lives <= 0) {
        this.triggerGameOver('Too many commuters missed their chai before departure!');
        return;
      }
    } else {
      this.trainsCleared += 1;
      this.trainsThisShift += 1;
    }
    this.trainPhase = 'departing';
  }

  private updateBurners(dt: number): void {
    for (const b of this.burners) {
      b.flamePhase += dt * (b.state === 'overboiling' ? 18 : b.state === 'empty' ? 4 : 11);
      b.wobble = Math.max(0, b.wobble - dt * 3.5);
      b.shake = Math.max(0, b.shake - dt * 4);
      if (!b.brew) continue;

      b.brew.pullAnim = Math.max(0, b.brew.pullAnim - dt * 2.2);

      if (b.state === 'burnt') {
        if (Math.random() < 0.25) {
          const r = this.layout.burnerRects[b.index];
          this.spawnParticle({
            x: r.x + r.w * 0.5 + (Math.random() - 0.5) * 26,
            y: r.y + r.h * 0.3,
            vx: (Math.random() - 0.5) * 18,
            vy: -38 - Math.random() * 24,
            size: 11 + Math.random() * 11,
            maxLife: 1.0,
            color: '#1f2937',
            alpha: 0.6,
            kind: 'smoke',
            gravity: -18,
          });
        }
        continue;
      }

      // Advance brewing (exact burnGraceSec window once overboiling)
      const rate =
        b.brew.progress >= BREW_OVERBOIL_AT
          ? 0.45 / this.station.burnGraceSec
          : this.station.brewSpeed;
      const prevProg = b.brew.progress;
      b.brew.progress += rate * dt;

      if (prevProg < BREW_READY_MIN && b.brew.progress >= BREW_READY_MIN) {
        b.state = 'ready';
        b.wobble = 1;
        this.audio.playReadyDing();
        const r = this.layout.burnerRects[b.index];
        this.spawnParticle({
          x: r.x + r.w * 0.5,
          y: r.y + r.h * 0.45,
          vx: 0,
          vy: 0,
          size: 16,
          maxLife: 0.5,
          color: '#fbbf24',
          alpha: 0.9,
          kind: 'ring',
          gravity: 0,
        });
      } else if (b.brew.progress >= BREW_OVERBOIL_AT && b.state !== 'overboiling') {
        b.state = 'overboiling';
        b.shake = 1;
      } else if (b.brew.progress >= BREW_OVERBOIL_AT + 0.45) {
        b.state = 'burnt';
        b.shake = 1.4;
        this.audio.playBurn();
        this.triggerShake(7);
        const r = this.layout.burnerRects[b.index];
        this.floatingTexts.push({
          x: r.x + r.w * 0.5,
          y: r.y + 8,
          vy: -36,
          text: 'BURNT!',
          subtext: 'Click to dump',
          color: '#f87171',
          life: 1.4,
          maxLife: 1.4,
          scale: 1,
        });
      }

      // Simmer audio & steam
      b.boilSoundCooldown -= dt;
      if (b.brew.progress > 0.35 && b.boilSoundCooldown <= 0) {
        b.boilSoundCooldown = b.state === 'overboiling' ? 0.32 : 0.85;
        if (b.state === 'overboiling' || Math.random() < 0.32) {
          this.audio.playBubble();
        }
      }
      this.spawnSteamForBurner(b);
    }
  }

  private updateBurnerSteam(dt: number): void {
    for (const b of this.burners) {
      b.flamePhase += dt * 7;
      if (b.brew) {
        this.spawnSteamForBurner(b);
      }
    }
  }

  private spawnSteamForBurner(b: Burner): void {
    const r = this.layout.burnerRects[b.index];
    if (!r || !b.brew) return;
    const chance = b.state === 'overboiling' ? 0.48 : b.state === 'ready' ? 0.25 : 0.1;
    if (Math.random() < chance) {
      this.spawnParticle({
        x: r.x + r.w * 0.5 + (Math.random() - 0.5) * 28,
        y: r.y + r.h * 0.32,
        vx: (Math.random() - 0.5) * 16,
        vy: -30 - Math.random() * 28,
        size: 6 + Math.random() * 9,
        maxLife: 0.7 + Math.random() * 0.4,
        color: '#fff7ed',
        alpha: b.state === 'overboiling' ? 0.62 : 0.34,
        kind: 'steam',
        gravity: -14,
      });
    }
    if (b.state === 'overboiling' && Math.random() < 0.3) {
      this.spawnParticle({
        x: r.x + r.w * 0.5 + (Math.random() - 0.5) * 30,
        y: r.y + r.h * 0.4,
        vx: (Math.random() - 0.5) * 70,
        vy: -70 - Math.random() * 40,
        size: 3.5 + Math.random() * 3,
        maxLife: 0.45,
        color: '#d97706',
        alpha: 0.9,
        kind: 'drop',
        gravity: 220,
      });
    }
  }

  private updateRack(dt: number): void {
    for (const slot of this.rack) {
      slot.bounce = Math.max(0, slot.bounce - dt * 3.5);
      if (slot.cup) {
        slot.cup.warmth = Math.max(0.25, slot.cup.warmth - dt * 0.018);
        if (Math.random() < 0.08) {
          const r = this.layout.rackRects[slot.index];
          this.spawnParticle({
            x: r.x + r.w * 0.5 + (Math.random() - 0.5) * 14,
            y: r.y + r.h * 0.32,
            vx: (Math.random() - 0.5) * 8,
            vy: -20 - Math.random() * 14,
            size: 5 + Math.random() * 4,
            maxLife: 0.65,
            color: '#fff7ed',
            alpha: 0.25,
            kind: 'steam',
            gravity: -10,
          });
        }
      }
    }
  }

  private updatePassengers(dt: number): void {
    if (this.trainPhase !== 'docked' && this.trainPhase !== 'warning') {
      for (const p of this.passengers) {
        p.bobPhase += dt * 3;
        p.reactAnim = Math.max(0, p.reactAnim - dt * 2);
      }
      return;
    }

    for (const p of this.passengers) {
      p.bobPhase += dt * (p.patience < 0.32 ? 9.5 : 2.8);
      p.enterAnim = Math.min(1, p.enterAnim + dt * 3.2);
      p.reactAnim = Math.max(0, p.reactAnim - dt * 2.2);
      p.serveFlash = Math.max(0, p.serveFlash - dt * 2.8);

      if (p.status !== 'waiting') continue;

      const drainMult = this.trainPhase === 'warning' ? 1.25 : 1;
      p.patience = Math.max(0, p.patience - (dt * drainMult) / p.maxPatience);

      if (p.patience <= 0) {
        p.status = 'leaving_angry';
        p.reactAnim = 1;
        this.combo = 0;
        this.lives = Math.max(0, this.lives - 1);
        this.triggerShake(9);
        this.audio.playError();
        const wr = this.layout.windowRects[p.windowIndex];
        if (wr) {
          this.floatingTexts.push({
            x: wr.x + wr.w * 0.5,
            y: wr.y + 18,
            vy: -36,
            text: 'WALKED AWAY!',
            subtext: '-1 Heart',
            color: '#fb7185',
            life: 1.4,
            maxLife: 1.4,
            scale: 1,
          });
        }
        if (this.lives <= 0) {
          this.triggerGameOver(`${p.name} lost patience waiting for chai!`);
          return;
        }
      }
    }
  }

  private updateFlyingItems(dt: number): void {
    const alive: FlyingItem[] = [];
    for (const item of this.flyingItems) {
      item.progress += dt / item.duration;
      item.rotation += dt * (item.kind === 'chai' ? 6.5 : 9);
      if (item.progress >= 1) {
        item.onArrive?.();
      } else {
        alive.push(item);
      }
    }
    this.flyingItems = alive;
  }

  private updateParticles(dt: number): void {
    const alive: Particle[] = [];
    for (const pt of this.particles) {
      pt.life -= dt;
      if (pt.life <= 0) continue;
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === 'steam' || pt.kind === 'smoke') {
        pt.size += dt * 10;
      } else if (pt.kind === 'ring') {
        pt.size += dt * 130;
      }
      alive.push(pt);
    }
    this.particles = alive;
  }

  private updateFloatingTexts(dt: number): void {
    const alive: FloatingText[] = [];
    for (const ft of this.floatingTexts) {
      ft.life -= dt;
      if (ft.life <= 0) continue;
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
      alive.push(ft);
    }
    this.floatingTexts = alive;
  }

  private spawnParticle(cfg: Omit<Particle, 'life'>): void {
    if (this.particles.length > 260) return;
    this.particles.push({ ...cfg, life: cfg.maxLife });
  }

  private spawnConfetti(x: number, y: number, count: number): void {
    const colors = ['#fbbf24', '#4ade80', '#fb7185', '#38bdf8', '#fde68a', '#f97316'];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 190;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        size: 5 + Math.random() * 4,
        maxLife: 0.75 + Math.random() * 0.45,
        color: pick(colors),
        alpha: 1,
        kind: 'confetti',
        gravity: 340,
      });
    }
  }

  private triggerShake(strength: number): void {
    this.screenShake = Math.max(this.screenShake, strength);
    this.callbacks.onScreenShake?.(strength);
  }

  private addCash(amount: number, x: number, y: number, text: string, subtext: string, color: string): void {
    this.shiftCash += amount;
    this.totalCash += amount;
    this.lastTipText = `${text} ${subtext}`;
    this.saveBest();
    this.floatingTexts.push({
      x,
      y,
      vy: -44,
      text,
      subtext,
      color,
      life: 1.35,
      maxLife: 1.35,
      scale: 1.08,
    });
  }

  private shouldClearShiftNow(): boolean {
    if (this.endless) return false;
    return this.shiftCash >= this.currentTargetCash || this.trainsThisShift >= this.station.trainsInShift && this.shiftCash >= this.currentTargetCash * 0.85;
  }

  private finishShift(): void {
    this.audio.playShiftClear();
    this.shiftBonus = this.pendingShiftBonus ? 100 + this.lives * 25 : this.lives * 20;
    this.totalCash += this.shiftBonus;
    this.shiftCash += this.shiftBonus;
    this.saveBest();
    this.phase = 'shift_clear';
    this.emitHud();
  }

  private triggerGameOver(reason: string): void {
    this.failReason = reason;
    this.saveBest();
    this.phase = 'gameover';
    this.emitHud();
  }

  // ===== PLAYER ACTIONS =====

  public handlePointerMove(x: number, y: number): void {
    this.pointerX = x;
    this.pointerY = y;
    this.hoveredKey = this.findHoveredKey(x, y);
  }

  private findHoveredKey(x: number, y: number): string {
    const l = this.layout;
    for (let i = 0; i < l.windowRects.length; i++) {
      if (pointInRect(x, y, l.windowRects[i], 8)) return `win-${i}`;
    }
    for (let i = 0; i < l.burnerRects.length; i++) {
      if (pointInRect(x, y, l.burnerRects[i], 4)) return `burner-${i}`;
    }
    for (let i = 0; i < l.rackRects.length; i++) {
      if (pointInRect(x, y, l.rackRects[i], 4)) return `rack-${i}`;
    }
    if (pointInRect(x, y, l.kulhadRect, 3)) return 'kulhad';
    if (pointInRect(x, y, l.biscuitRect, 3)) return 'biscuit';
    if (pointInRect(x, y, l.dumpRect, 3)) return 'dump';
    const trayKeys: Array<'base' | SpiceId> = ['base', 'adrak', 'elaichi', 'masala', 'cheeni'];
    for (const k of trayKeys) {
      if (pointInRect(x, y, l.trayRects[k], 3)) return `tray-${k}`;
    }
    return '';
  }

  public handlePointerDown(x: number, y: number): void {
    this.audio.unlock();
    if (this.phase !== 'playing') return;

    const l = this.layout;

    // 1. Check train windows (serve passenger!)
    for (let i = 0; i < l.windowRects.length; i++) {
      if (pointInRect(x, y, l.windowRects[i], 10)) {
        this.interactWindow(i);
        this.emitHud();
        return;
      }
    }

    // 2. Burners
    for (let i = 0; i < l.burnerRects.length; i++) {
      if (pointInRect(x, y, l.burnerRects[i], 5)) {
        this.interactBurner(i);
        this.emitHud();
        return;
      }
    }

    // 3. Warming rack
    for (let i = 0; i < l.rackRects.length; i++) {
      if (pointInRect(x, y, l.rackRects[i], 5)) {
        this.interactRack(i);
        this.emitHud();
        return;
      }
    }

    // 4. Utility buttons
    if (pointInRect(x, y, l.kulhadRect, 4)) {
      this.toggleKulhad();
      this.emitHud();
      return;
    }
    if (pointInRect(x, y, l.biscuitRect, 4)) {
      this.triggerBiscuitButton();
      this.emitHud();
      return;
    }
    if (pointInRect(x, y, l.dumpRect, 4)) {
      this.dumpActive();
      this.emitHud();
      return;
    }

    // 5. Ingredient tray
    if (pointInRect(x, y, l.trayRects.base, 4)) {
      this.pourBase();
      this.emitHud();
      return;
    }
    for (const s of ['adrak', 'elaichi', 'masala', 'cheeni'] as SpiceId[]) {
      if (pointInRect(x, y, l.trayRects[s], 4)) {
        this.addSpice(s);
        this.emitHud();
        return;
      }
    }
  }

  public pourBase(preferredIndex?: number): void {
    this.audio.unlock();
    if (this.phase !== 'playing') return;

    let target: Burner | undefined;
    if (preferredIndex !== undefined && this.burners[preferredIndex]?.state === 'empty') {
      target = this.burners[preferredIndex];
    } else if (this.selectedBurner !== null && this.burners[this.selectedBurner]?.state === 'empty') {
      target = this.burners[this.selectedBurner];
    } else {
      target = this.burners.find((b) => b.state === 'empty');
    }

    if (!target) {
      this.audio.playError();
      this.floatingTexts.push({
        x: this.layout.w * 0.35,
        y: this.layout.counterTopY - 8,
        vy: -28,
        text: 'ALL BURNERS FULL!',
        color: '#fda4af',
        life: 0.9,
        maxLife: 0.9,
        scale: 0.9,
      });
      return;
    }

    target.state = 'brewing';
    target.brew = {
      spices: [],
      progress: 0.06,
      froth: 0.15,
      frothPulls: 0,
      pullAnim: 0,
      cupStyle: this.kulhadMode ? 'kulhad' : 'glass',
    };
    target.wobble = 0.8;
    this.selectedBurner = target.index;
    this.audio.playPour();
    const r = this.layout.burnerRects[target.index];
    for (let i = 0; i < 8; i++) {
      this.spawnParticle({
        x: r.x + r.w * 0.5 + (Math.random() - 0.5) * 24,
        y: r.y + r.h * 0.38,
        vx: (Math.random() - 0.5) * 65,
        vy: -40 - Math.random() * 45,
        size: 3 + Math.random() * 3,
        maxLife: 0.4,
        color: '#fef3c7',
        alpha: 0.9,
        kind: 'drop',
        gravity: 210,
      });
    }
  }

  public addSpice(spice: SpiceId): void {
    this.audio.unlock();
    if (this.phase !== 'playing') return;

    if (!this.station.unlockedSpices.includes(spice)) {
      this.audio.playError();
      this.floatingTexts.push({
        x: this.layout.trayRects[spice].x + this.layout.trayRects[spice].w * 0.5,
        y: this.layout.trayRects[spice].y - 10,
        vy: -26,
        text: 'LOCKED!',
        subtext: 'Next station',
        color: '#cbd5e1',
        life: 0.95,
        maxLife: 0.95,
        scale: 0.9,
      });
      return;
    }

    // Prefer selected burner if valid, else first active burner that doesn't have this spice yet
    let target: Burner | undefined;
    const isValid = (b: Burner | undefined): b is Burner =>
      !!b &&
      !!b.brew &&
      b.state !== 'empty' &&
      b.state !== 'burnt' &&
      !b.brew.spices.includes(spice) &&
      b.brew.spices.length < 2;

    if (this.selectedBurner !== null && isValid(this.burners[this.selectedBurner])) {
      target = this.burners[this.selectedBurner];
    } else {
      target = this.burners.find((b) => isValid(b));
    }

    if (!target || !target.brew) {
      this.audio.playError();
      const tr = this.layout.trayRects[spice];
      this.floatingTexts.push({
        x: tr.x + tr.w * 0.5,
        y: tr.y - 10,
        vy: -26,
        text: 'POUR CHAI FIRST!',
        color: '#fde68a',
        life: 0.9,
        maxLife: 0.9,
        scale: 0.85,
      });
      return;
    }

    target.brew.spices.push(spice);
    target.wobble = 0.7;
    this.selectedBurner = target.index;
    this.audio.playSpice(spice);
    const r = this.layout.burnerRects[target.index];
    const meta = SPICES[spice];
    for (let i = 0; i < 8; i++) {
      this.spawnParticle({
        x: r.x + r.w * 0.5 + (Math.random() - 0.5) * 20,
        y: r.y + r.h * 0.36,
        vx: (Math.random() - 0.5) * 80,
        vy: -55 - Math.random() * 45,
        size: 4 + Math.random() * 2.5,
        maxLife: 0.42,
        color: meta.accent,
        alpha: 1,
        kind: 'spark',
        gravity: 190,
      });
    }
    this.floatingTexts.push({
      x: r.x + r.w * 0.5,
      y: r.y + 8,
      vy: -30,
      text: `+ ${meta.label}!`,
      color: meta.accent,
      life: 0.75,
      maxLife: 0.75,
      scale: 0.86,
    });
  }

  public interactBurner(index: number): void {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    const b = this.burners[index];
    if (!b) return;
    this.selectedBurner = index;

    if (b.state === 'empty') {
      this.pourBase(index);
      return;
    }

    if (b.state === 'burnt') {
      this.clearBurner(b);
      this.audio.playDump();
      const r = this.layout.burnerRects[index];
      this.floatingTexts.push({
        x: r.x + r.w * 0.5,
        y: r.y + 16,
        vy: -30,
        text: 'CLEANED!',
        color: '#cbd5e1',
        life: 0.8,
        maxLife: 0.8,
        scale: 0.85,
      });
      return;
    }

    if (b.state === 'brewing') {
      this.frothPullBurner(b);
      return;
    }

    // Ready or overboiling! Lift into hand (or park previous held cup on rack)
    if (b.brew) {
      const cup = this.extractCupFromBurner(b);
      if (this.heldCup) {
        const freeRack = this.rack.find((s) => !s.cup);
        if (freeRack) {
          freeRack.cup = this.heldCup;
          freeRack.bounce = 1;
        }
      }
      this.heldCup = cup;
      this.audio.playPour();
      const r = this.layout.burnerRects[index];
      this.floatingTexts.push({
        x: r.x + r.w * 0.5,
        y: r.y + 12,
        vy: -32,
        text: cup.perfect ? 'PERFECT CUP!' : 'READY!',
        subtext: cup.cupStyle === 'kulhad' ? 'Kulhad' : 'Click commuter',
        color: cup.perfect ? '#fde047' : '#fbbf24',
        life: 0.9,
        maxLife: 0.9,
        scale: 0.9,
      });
    }
  }

  public frothPullActive(): void {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    // Prefer selected burner if brewing/overboiling, else hottest brewing/overboiling
    let target: Burner | undefined;
    const sel = this.selectedBurner !== null ? this.burners[this.selectedBurner] : undefined;
    if (sel && (sel.state === 'brewing' || sel.state === 'overboiling')) {
      target = sel;
    } else {
      target = [...this.burners]
        .filter((b) => b.state === 'brewing' || b.state === 'overboiling')
        .sort((a, b) => (b.brew?.progress ?? 0) - (a.brew?.progress ?? 0))[0];
    }
    if (target) {
      this.selectedBurner = target.index;
      this.frothPullBurner(target);
    }
  }

  private frothPullBurner(b: Burner): void {
    if (!b.brew || b.state === 'empty' || b.state === 'burnt') return;
    b.brew.froth = Math.min(1, b.brew.froth + 0.34);
    b.brew.frothPulls += 1;
    b.brew.pullAnim = 1;
    b.wobble = 1;

    // If overboiling, cooling pull saves it!
    if (b.state === 'overboiling') {
      b.brew.progress = 0.88;
      b.state = 'ready';
    } else {
      b.brew.progress = Math.min(0.95, b.brew.progress + 0.14);
      if (b.brew.progress >= BREW_READY_MIN && b.state === 'brewing') {
        b.state = 'ready';
        this.audio.playReadyDing();
      }
    }

    this.audio.playFrothPull();
    const r = this.layout.burnerRects[b.index];
    this.floatingTexts.push({
      x: r.x + r.w * 0.5,
      y: r.y - 4,
      vy: -38,
      text: b.brew.froth >= 0.85 ? 'SUPER FROTH! ★' : 'METER CHAI!',
      color: '#fde68a',
      life: 0.85,
      maxLife: 0.85,
      scale: 0.96,
    });
    for (let i = 0; i < 12; i++) {
      this.spawnParticle({
        x: r.x + r.w * 0.5 + (Math.random() - 0.5) * 32,
        y: r.y + r.h * 0.25,
        vx: (Math.random() - 0.5) * 70,
        vy: -55 - Math.random() * 55,
        size: 5 + Math.random() * 6,
        maxLife: 0.55,
        color: i % 2 === 0 ? '#fff7ed' : '#fde68a',
        alpha: 0.85,
        kind: 'steam',
        gravity: -10,
      });
    }
  }

  private extractCupFromBurner(b: Burner): ReadyCup {
    const brew = b.brew!;
    const perfect = brew.progress >= BREW_READY_MIN && brew.progress <= BREW_OVERBOIL_AT && brew.froth >= 0.72;
    const cup: ReadyCup = {
      spices: [...brew.spices],
      froth: brew.froth,
      cupStyle: this.kulhadMode ? 'kulhad' : brew.cupStyle,
      perfect,
      warmth: 1,
    };
    this.clearBurner(b);
    return cup;
  }

  private clearBurner(b: Burner): void {
    b.state = 'empty';
    b.brew = null;
    b.wobble = 0;
    b.shake = 0;
  }

  public interactRack(slotIndex: number): void {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    const slot = this.rack[slotIndex];
    if (!slot) return;

    if (slot.cup && !this.heldCup) {
      this.heldCup = slot.cup;
      slot.cup = null;
      slot.bounce = 0.8;
      this.audio.playKulhadToggle(true);
    } else if (!slot.cup && this.heldCup) {
      slot.cup = this.heldCup;
      this.heldCup = null;
      slot.bounce = 1;
      this.audio.playKulhadToggle(false);
    } else if (slot.cup && this.heldCup) {
      const tmp = slot.cup;
      slot.cup = this.heldCup;
      this.heldCup = tmp;
      slot.bounce = 1;
      this.audio.playKulhadToggle(true);
    } else if (this.selectedBurner !== null) {
      // Smart shortcut: park ready burner cup onto this empty rack slot!
      const b = this.burners[this.selectedBurner];
      if (b && (b.state === 'ready' || b.state === 'overboiling') && b.brew) {
        slot.cup = this.extractCupFromBurner(b);
        slot.bounce = 1;
        this.audio.playKulhadToggle(true);
      }
    }
  }

  public toggleKulhad(): void {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    this.kulhadMode = !this.kulhadMode;
    this.biscuitArmed = false;
    // Also instantly upgrade held cup if switching ON Kulhad!
    if (this.heldCup) {
      this.heldCup.cupStyle = this.kulhadMode ? 'kulhad' : 'glass';
    }
    this.audio.playKulhadToggle(this.kulhadMode);
    const r = this.layout.kulhadRect;
    this.floatingTexts.push({
      x: r.x + r.w * 0.5,
      y: r.y - 6,
      vy: -26,
      text: this.kulhadMode ? 'KULHAD ON' : 'GLASS MODE',
      color: this.kulhadMode ? '#fdba74' : '#e2e8f0',
      life: 0.75,
      maxLife: 0.75,
      scale: 0.84,
    });
  }

  public triggerBiscuitButton(): void {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    // Smart shortcut: if a waiting passenger craves a biscuit, sling one immediately!
    const target = this.passengers.find(
      (p) => p.status === 'waiting' && p.order.wantsBiscuit && !p.order.biscuitServed
    );
    if (target && (this.trainPhase === 'docked' || this.trainPhase === 'warning')) {
      this.slingBiscuitTo(target);
      return;
    }
    this.biscuitArmed = !this.biscuitArmed;
    this.audio.playBiscuit();
  }

  public dumpActive(): void {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    if (this.heldCup) {
      this.heldCup = null;
      this.audio.playDump();
      this.floatingTexts.push({
        x: this.layout.dumpRect.x + this.layout.dumpRect.w * 0.5,
        y: this.layout.dumpRect.y - 6,
        vy: -26,
        text: 'DUMPED!',
        color: '#94a3b8',
        life: 0.7,
        maxLife: 0.7,
        scale: 0.85,
      });
      return;
    }
    // Prefer burnt burner, then selected burner
    const burnt = this.burners.find((b) => b.state === 'burnt');
    const target = burnt ?? (this.selectedBurner !== null ? this.burners[this.selectedBurner] : undefined);
    if (target && target.state !== 'empty') {
      this.clearBurner(target);
      this.audio.playDump();
      const r = this.layout.burnerRects[target.index];
      this.floatingTexts.push({
        x: r.x + r.w * 0.5,
        y: r.y + 12,
        vy: -26,
        text: 'CLEANED',
        color: '#94a3b8',
        life: 0.7,
        maxLife: 0.7,
        scale: 0.85,
      });
    }
  }

  public interactWindow(windowIndex: number): void {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    if (this.trainPhase !== 'docked' && this.trainPhase !== 'warning') return;

    const passenger = this.passengers.find(
      (p) => p.windowIndex === windowIndex && p.status === 'waiting'
    );
    if (!passenger) return;

    // Biscuit armed? Sling biscuit first!
    if (this.biscuitArmed && passenger.order.wantsBiscuit && !passenger.order.biscuitServed) {
      this.biscuitArmed = false;
      this.slingBiscuitTo(passenger);
      return;
    }

    // 1. If holding a cup, try serving it directly
    if (this.heldCup) {
      if (sameSpices(this.heldCup.spices, passenger.order.spices)) {
        const cup = this.heldCup;
        this.heldCup = null;
        this.slingChai(
          cup,
          passenger,
          this.layout.heldIndicator.x,
          this.layout.heldIndicator.y
        );
        return;
      } else {
        this.wrongServeFeedback(passenger);
        return;
      }
    }

    // 2. Smart auto-match from Warming Rack
    const rackMatch = this.rack.find(
      (slot) => slot.cup && sameSpices(slot.cup.spices, passenger.order.spices)
    );
    if (rackMatch && rackMatch.cup) {
      const cup = rackMatch.cup;
      const r = this.layout.rackRects[rackMatch.index];
      rackMatch.cup = null;
      this.slingChai(cup, passenger, r.x + r.w * 0.5, r.y + r.h * 0.45);
      return;
    }

    // 3. Smart auto-match from ready/overboiling Burner!
    const burnerMatch = this.burners.find(
      (b) =>
        (b.state === 'ready' || b.state === 'overboiling') &&
        b.brew &&
        sameSpices(b.brew.spices, passenger.order.spices)
    );
    if (burnerMatch) {
      const r = this.layout.burnerRects[burnerMatch.index];
      const cup = this.extractCupFromBurner(burnerMatch);
      this.slingChai(cup, passenger, r.x + r.w * 0.5, r.y + r.h * 0.45);
      return;
    }

    // 4. Smart biscuit toss if passenger wants a biscuit and no chai matches!
    if (passenger.order.wantsBiscuit && !passenger.order.biscuitServed) {
      this.slingBiscuitTo(passenger);
      return;
    }

    // Otherwise subtle hint
    const wr = this.layout.windowRects[windowIndex];
    this.audio.playError();
    this.floatingTexts.push({
      x: wr.x + wr.w * 0.5,
      y: wr.y + 18,
      vy: -24,
      text: 'BREW FIRST!',
      subtext: passenger.order.label,
      color: '#fde68a',
      life: 0.9,
      maxLife: 0.9,
      scale: 0.85,
    });
  }

  private wrongServeFeedback(passenger: Passenger): void {
    this.combo = 0;
    passenger.reactAnim = 0.85;
    this.audio.playError();
    const wr = this.layout.windowRects[passenger.windowIndex];
    this.floatingTexts.push({
      x: wr.x + wr.w * 0.5,
      y: wr.y + 16,
      vy: -28,
      text: 'WRONG CHAI!',
      subtext: `Wants ${passenger.order.label}`,
      color: '#fb7185',
      life: 1.1,
      maxLife: 1.1,
      scale: 0.92,
    });
  }

  private slingBiscuitTo(passenger: Passenger): void {
    passenger.order.biscuitServed = true;
    const from = this.layout.biscuitRect;
    const to = this.layout.windowRects[passenger.windowIndex];
    this.audio.playSling();
    this.audio.playBiscuit();
    this.flyingItems.push({
      id: this.nextFlyingId++,
      kind: 'biscuit',
      fromX: from.x + from.w * 0.5,
      fromY: from.y + from.h * 0.5,
      toX: to.x + to.w * 0.5,
      toY: to.y + to.h * 0.52,
      progress: 0,
      duration: 0.34,
      arcHeight: 110,
      cupStyle: 'glass',
      spices: [],
      targetPassengerId: passenger.id,
      perfect: false,
      froth: 0,
      isKulhadMatch: false,
      rotation: 0,
      onArrive: () => {
        passenger.patience = Math.min(1, passenger.patience + 0.14);
        passenger.reactAnim = 0.9;
        this.addCash(
          BISCUIT_BONUS,
          to.x + to.w * 0.5,
          to.y + 16,
          'BUN-MASKA!',
          `+₹${BISCUIT_BONUS}`,
          '#fde047'
        );
        this.audio.playServeSuccess(this.combo + 1, false);
      },
    });
  }

  private slingChai(cup: ReadyCup, passenger: Passenger, fromX: number, fromY: number): void {
    const wr = this.layout.windowRects[passenger.windowIndex];
    const isKulhadMatch = passenger.order.cupStyle === 'kulhad' && cup.cupStyle === 'kulhad';
    // Prevent double-serving this passenger
    passenger.status = 'served';
    this.audio.playSling();

    this.flyingItems.push({
      id: this.nextFlyingId++,
      kind: 'chai',
      fromX,
      fromY,
      toX: wr.x + wr.w * 0.5,
      toY: wr.y + wr.h * 0.58,
      progress: 0,
      duration: 0.36,
      arcHeight: 125,
      cupStyle: cup.cupStyle,
      spices: cup.spices,
      targetPassengerId: passenger.id,
      perfect: cup.perfect,
      froth: cup.froth,
      isKulhadMatch,
      rotation: 0,
      onArrive: () => {
        passenger.status = 'leaving_happy';
        passenger.reactAnim = 1;
        passenger.serveFlash = 1;
        this.cupsServed += 1;
        this.combo += 1;
        if (this.combo > this.bestCombo) this.bestCombo = this.combo;
        if (cup.perfect) this.perfectCount += 1;

        const speedBonus = Math.round(passenger.patience * 14);
        const comboMult = this.combo >= 6 ? 1.5 : this.combo >= 3 ? 1.25 : 1;
        const rawPay =
          passenger.order.basePay +
          speedBonus +
          (cup.perfect ? PERFECT_FROTH_BONUS : 0) +
          (isKulhadMatch ? KULHAD_BONUS : 0);
        const finalPay = Math.round(rawPay * comboMult * Math.max(0.75, cup.warmth));

        this.audio.playServeSuccess(this.combo, cup.perfect);
        const label = cup.perfect
          ? 'KADAK PERFECT! ★'
          : isKulhadMatch
          ? 'KULHAD BONUS!'
          : this.combo >= 3
          ? `${this.combo}× STREAK!`
          : 'WAH CHAI!';

        this.addCash(
          finalPay,
          wr.x + wr.w * 0.5,
          wr.y + 12,
          label,
          `+₹${finalPay}`,
          cup.perfect ? '#fde047' : '#4ade80'
        );

        for (let i = 0; i < (cup.perfect ? 18 : 10); i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 60 + Math.random() * 140;
          this.spawnParticle({
            x: wr.x + wr.w * 0.5,
            y: wr.y + wr.h * 0.5,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 40,
            size: 4 + Math.random() * 4,
            maxLife: 0.5 + Math.random() * 0.3,
            color: i % 2 === 0 ? '#fde047' : '#fb923c',
            alpha: 1,
            kind: 'spark',
            gravity: 220,
          });
        }

        if (this.shouldClearShiftNow()) {
          this.shiftClearDelay = 0.95;
          this.pendingShiftBonus = false;
        }
      },
    });
  }

  public emitHudThrottled(dt: number): void {
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  public emitHud(): void {
    this.callbacks.onHudUpdate({
      phase: this.phase,
      stationName: this.endless ? `${this.station.name} · R${this.shiftNumber}` : this.station.name,
      stationHindi: this.station.hindi,
      shiftNumber: this.shiftNumber,
      cash: this.totalCash,
      shiftCash: this.shiftCash,
      targetCash: this.currentTargetCash,
      lives: this.lives,
      maxLives: MAX_LIVES,
      combo: this.combo,
      bestCombo: this.bestCombo,
      cupsServed: this.cupsServed,
      perfectCount: this.perfectCount,
      trainPhase: this.trainPhase,
      trainTimer: this.trainTimer,
      trainMaxTimer: this.trainMaxTimer,
      trainsCleared: this.trainsCleared,
      bestCash: this.bestCash,
      bestCups: this.bestCups,
      selectedBurner: this.selectedBurner,
      heldCup: this.heldCup ? { ...this.heldCup } : null,
      kulhadMode: this.kulhadMode,
      biscuitArmed: this.biscuitArmed,
      unlockedSpices: this.station.unlockedSpices,
      muted: this.audio.isMuted(),
      endless: this.endless,
      lastTipText: this.lastTipText,
      failReason: this.failReason,
      shiftBonus: this.shiftBonus,
    });
  }
}
