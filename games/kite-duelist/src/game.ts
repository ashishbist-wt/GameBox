import * as THREE from 'three';
import { KiteAudio } from './audio';
import { SunsetEnvironment } from './environment';
import { KiteEntity } from './kite';
import { ParticleSystem } from './particles';
import { getGlowTexture } from './textures';
import {
  ARENA,
  STORAGE_BEST_KEY,
  getWaveConfig,
  type ActionMode,
  type GamePhase,
  type HudSnapshot,
  type KitePaletteId,
  type PowerUpType,
  type WaveConfig,
} from './types';

interface ThermalRing {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  swirlSprite: THREE.Sprite;
  pos: THREE.Vector3;
  radius: number;
  cooldown: number;
  phase: number;
  driftVel: THREE.Vector2;
}

interface RivalState {
  kite: KiteEntity;
  hp: number;
  maxHp: number;
  clashBalance: number; // -1 player winning .. +1 enemy winning
  aiTimer: number;
  intent: 'orbit' | 'approach' | 'kheench' | 'dheel' | 'retreat';
  orbitAngle: number;
  orbitRadius: number;
  orbitCenter: THREE.Vector2;
  cutPowerMult: number;
  speedMult: number;
  aggression: number;
  telegraphTimer: number;
}

interface PowerUpKite {
  kite: KiteEntity;
  type: PowerUpType;
  life: number;
  phase: number;
}

export interface GameCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onKaiPoChe: (combo: number, points: number, isBoss: boolean) => void;
  onWaveStart: (round: number, title: string) => void;
  onFloatingText: (text: string, xPx: number, yPx: number, style: 'gold' | 'magenta' | 'teal' | 'danger') => void;
  onFlash: (kind: 'gold' | 'red') => void;
  onPhaseChange: (phase: GamePhase) => void;
  onGameOver: (stats: { score: number; best: number; round: number; cuts: number; isNewBest: boolean }) => void;
}

export class KiteDuelistGame {
  private readonly canvas: HTMLCanvasElement;
  private readonly callbacks: GameCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly env: SunsetEnvironment;
  private readonly particles: ParticleSystem;
  public readonly audio: KiteAudio;

  private readonly playerAnchor = new THREE.Vector3(0, 0.25, 1.35);
  private playerKite: KiteEntity | null = null;
  private dioramaRivals: KiteEntity[] = [];

  private rivals: RivalState[] = [];
  private severedKites: KiteEntity[] = [];
  private thermals: ThermalRing[] = [];
  private powerUp: PowerUpKite | null = null;

  // Game state
  private phase: GamePhase = 'title';
  private time = 0;
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private hudEmitTimer = 0;

  private score = 0;
  private best = 0;
  private round = 1;
  private waveConfig: WaveConfig = getWaveConfig(1);
  private waveSpawnQueue: { palette: KitePaletteId; isBoss: boolean }[] = [];
  private waveClearDelay = 0;
  private spawnTimer = 0;
  private totalCuts = 0;
  private combo = 0;
  private comboTimer = 0;

  private lives = 3;
  private readonly maxLives = 3;
  private respawnTimer = 0;
  private playerCutProgress = 0; // 0..1 danger meter when losing clash

  // Player tension & buffs
  private tension = 0.55; // 0..1
  private overheated = false;
  private turboTimer = 0;
  private hasShield = false;
  private counterTimer = 0;
  private dheelAbsorb = 0;
  private powerUpSpawnTimer = 11;

  // Wind simulation
  private windAngle = 0.22;
  private targetWindAngle = 0.22;
  private windStrength = 1.6;
  private windGustPhase = 0;
  private windShiftTimer = 5.5;
  private windX = 1.5;
  private windY = 0.35;

  // Input state
  private keys = new Set<string>();
  private pointerActive = false;
  private pointerTarget = new THREE.Vector2(0, 8.8);
  private pointerDownLeft = false;
  private pointerDownRight = false;
  private touchKheench = false;
  private touchDheel = false;
  private inClash = false;
  private lastClashIntensity = 0;

  // Reusable scratch vectors (avoid per-frame allocations!)
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly tmpC = new THREE.Vector3();
  private readonly tmpD = new THREE.Vector3();
  private readonly tmpP1 = new THREE.Vector3();
  private readonly tmpP2 = new THREE.Vector3();
  private readonly tmpMid = new THREE.Vector3();
  private readonly tmpCamTarget = new THREE.Vector3(0, 8.6, -8.8);
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly flightPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -ARENA.combatZ);

  constructor(canvas: HTMLCanvasElement, callbacks: GameCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.audio = new KiteAudio();
    this.best = this.loadBest();

    // Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      52,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.2,
      200,
    );
    this.camera.position.set(0, 7.6, 13.8);
    this.camera.lookAt(0, 8.6, -8.8);

    // Environment & Particles
    this.env = new SunsetEnvironment(this.scene);
    this.particles = new ParticleSystem();
    this.scene.add(this.particles.group);

    // Swirling golden thermals visible right away on title screen!
    this.initThermals();
    this.setupTitleDiorama();

    this.resize();
    this.lastFrameMs = performance.now();
    this.emitHud();
    this.loop(this.lastFrameMs);
  }

  private loadBest(): number {
    try {
      const raw = localStorage.getItem(STORAGE_BEST_KEY);
      const val = raw ? parseInt(raw, 10) : 0;
      return Number.isFinite(val) && val > 0 ? val : 0;
    } catch {
      return 0;
    }
  }

  private saveBest(val: number): void {
    try {
      localStorage.setItem(STORAGE_BEST_KEY, String(Math.floor(val)));
    } catch {
      // Ignore storage failures
    }
  }

  public getBest(): number {
    return this.best;
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public resize(): void {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    // Pull camera back gently on portrait mobile screens so arena stays readable
    const portraitBoost = w < h ? Math.min(6.5, ((h / w) - 1) * 5.2) : 0;
    this.camera.position.z = 13.8 + portraitBoost;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  // Input handlers called from main.ts
  public setKey(code: string, down: boolean): void {
    if (down) {
      this.keys.add(code);
      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code.startsWith('Arrow')
      ) {
        this.pointerActive = false;
      }
    } else {
      this.keys.delete(code);
    }
  }

  public updatePointer(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.flightPlane, hit)) {
      this.pointerTarget.set(
        THREE.MathUtils.clamp(hit.x, ARENA.minX, ARENA.maxX),
        THREE.MathUtils.clamp(hit.y, ARENA.minY, ARENA.maxY),
      );
      this.pointerActive = true;
    }
  }

  public setPointerButton(button: number, down: boolean): void {
    if (button === 0) this.pointerDownLeft = down;
    if (button === 2) this.pointerDownRight = down;
  }

  public setTouchAction(action: 'kheench' | 'dheel', active: boolean): void {
    if (action === 'kheench') this.touchKheench = active;
    if (action === 'dheel') this.touchDheel = active;
  }

  public startGame(): void {
    this.audio.unlock();
    this.clearDynamicEntities();

    this.score = 0;
    this.round = 1;
    this.lives = this.maxLives;
    this.totalCuts = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.tension = 0.6;
    this.overheated = false;
    this.turboTimer = 0;
    this.hasShield = false;
    this.counterTimer = 0;
    this.dheelAbsorb = 0;
    this.playerCutProgress = 0;
    this.respawnTimer = 0;
    this.powerUpSpawnTimer = 10.5;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.pointerActive = false;
    this.pointerDownLeft = false;
    this.pointerDownRight = false;
    this.touchKheench = false;
    this.touchDheel = false;
    this.keys.clear();

    this.spawnPlayerKite(false);
    this.startWave(1);
    this.setPhase('playing');
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.setPhase('paused');
    } else if (this.phase === 'paused') {
      this.lastFrameMs = performance.now();
      this.setPhase('playing');
    }
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const m = this.audio.toggleMute();
    this.emitHud();
    return m;
  }

  private setPhase(phase: GamePhase): void {
    this.phase = phase;
    this.callbacks.onPhaseChange(phase);
  }

  private setupTitleDiorama(): void {
    this.clearDynamicEntities();
    // Create hero magenta-gold kite
    const pk = new KiteEntity('player', this.playerAnchor, { isPlayer: true });
    pk.pos.set(0, 8.8, ARENA.combatZ + 0.5);
    this.scene.add(pk.group);
    this.scene.add(pk.stringLine);
    this.playerKite = pk;

    // Scenic circling festival kites
    const configs: { palette: KitePaletteId; anchorX: number; isBoss?: boolean }[] = [
      { palette: 'saffron', anchorX: -12 },
      { palette: 'cobalt', anchorX: 12 },
      { palette: 'emerald', anchorX: -6 },
      { palette: 'violet', anchorX: 7 },
    ];
    for (const c of configs) {
      const k = new KiteEntity(c.palette, new THREE.Vector3(c.anchorX, 0.2, -16), {
        isBoss: c.isBoss,
      });
      k.pos.set(c.anchorX * 0.5, 9 + Math.random() * 2, ARENA.combatZ - 1.5 - Math.random() * 2);
      this.scene.add(k.group);
      this.scene.add(k.stringLine);
      this.dioramaRivals.push(k);
    }
  }

  private clearDynamicEntities(): void {
    if (this.playerKite) {
      this.playerKite.dispose(this.scene);
      this.playerKite = null;
    }
    for (const k of this.dioramaRivals) k.dispose(this.scene);
    this.dioramaRivals = [];
    for (const r of this.rivals) r.kite.dispose(this.scene);
    this.rivals = [];
    for (const s of this.severedKites) s.dispose(this.scene);
    this.severedKites = [];
    if (this.powerUp) {
      this.powerUp.kite.dispose(this.scene);
      this.powerUp = null;
    }
    this.particles.updateClashIndicator(false, this.tmpA, 0, true, 0);
  }

  private initThermals(): void {
    const startPositions = [
      new THREE.Vector3(-7.6, 6.8, ARENA.combatZ - 0.1),
      new THREE.Vector3(7.4, 9.6, ARENA.combatZ - 0.1),
      new THREE.Vector3(0.4, 12.2, ARENA.combatZ - 0.1),
    ];
    const glowTex = getGlowTexture();

    for (let i = 0; i < startPositions.length; i++) {
      const group = new THREE.Group();
      const outerGeo = new THREE.TorusGeometry(1.75, 0.085, 10, 40);
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const outerRing = new THREE.Mesh(outerGeo, outerMat);

      const innerGeo = new THREE.TorusGeometry(1.22, 0.055, 8, 32);
      const innerMat = new THREE.MeshBasicMaterial({
        color: 0xfff5c0,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const innerRing = new THREE.Mesh(innerGeo, innerMat);

      const swirlSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xffa833,
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      swirlSprite.scale.set(4.5, 4.5, 1);

      group.add(outerRing, innerRing, swirlSprite);
      group.position.copy(startPositions[i]);
      this.scene.add(group);

      this.thermals.push({
        group,
        outerRing,
        innerRing,
        swirlSprite,
        pos: startPositions[i].clone(),
        radius: 1.9,
        cooldown: 0,
        phase: i * 2.1,
        driftVel: new THREE.Vector2((i % 2 === 0 ? 1 : -1) * 0.65, 0.25),
      });
    }
  }

  private spawnPlayerKite(invulnerable: boolean): void {
    if (this.playerKite) {
      this.playerKite.dispose(this.scene);
    }
    const pk = new KiteEntity('player', this.playerAnchor, { isPlayer: true });
    pk.pos.set(0, invulnerable ? 3.8 : 7.8, ARENA.combatZ);
    pk.vel.set(0, invulnerable ? 6.5 : 0.8, 0);
    pk.invulnTimer = invulnerable ? 2.6 : 0;
    this.scene.add(pk.group);
    this.scene.add(pk.stringLine);
    this.playerKite = pk;
    this.playerCutProgress = 0;
  }

  private startWave(round: number): void {
    this.round = round;
    this.waveConfig = getWaveConfig(round);
    this.waveSpawnQueue = [];
    this.waveClearDelay = 0;

    // Build wave enemy roster (put Boss Ustaad near the end so the wave builds up!)
    const nonBossCount = this.waveConfig.totalEnemies - this.waveConfig.bossCount;
    for (let i = 0; i < nonBossCount; i++) {
      const palette = this.waveConfig.palettes[i % this.waveConfig.palettes.length];
      this.waveSpawnQueue.push({ palette, isBoss: false });
    }
    for (let b = 0; b < this.waveConfig.bossCount; b++) {
      this.waveSpawnQueue.push({ palette: 'boss', isBoss: true });
    }

    this.spawnTimer = 0.25;
    this.callbacks.onWaveStart(round, this.waveConfig.title);
    this.emitHud();
  }

  private spawnNextRival(): void {
    const next = this.waveSpawnQueue.shift();
    if (!next) return;

    const side = Math.random() > 0.5 ? 1 : -1;
    const anchor = new THREE.Vector3(
      side * (7.5 + Math.random() * 8.5),
      0.15,
      -13.5 - Math.random() * 5.0,
    );
    const kite = new KiteEntity(next.palette, anchor, { isBoss: next.isBoss });
    kite.pos.set(
      side * (ARENA.maxX + 1.8),
      8.5 + (Math.random() - 0.5) * 4.5,
      ARENA.combatZ + (Math.random() - 0.5) * 1.4,
    );
    kite.vel.set(-side * 4.5, 0.8, 0);

    this.scene.add(kite.group);
    this.scene.add(kite.stringLine);

    const maxHp = next.isBoss ? 1.85 : 1.0;
    this.rivals.push({
      kite,
      hp: maxHp,
      maxHp,
      clashBalance: 0,
      aiTimer: 0.8 + Math.random() * 1.2,
      intent: 'approach',
      orbitAngle: Math.random() * Math.PI * 2,
      orbitRadius: 3.4 + Math.random() * 2.2,
      orbitCenter: new THREE.Vector2(side * 4.5, 8.8 + (Math.random() - 0.5) * 2.5),
      cutPowerMult: this.waveConfig.aiCutPower * (next.isBoss ? 1.24 : 1.0),
      speedMult: this.waveConfig.aiSpeed * (next.isBoss ? 1.12 : 1.0),
      aggression: this.waveConfig.aiAggression * (next.isBoss ? 1.16 : 1.0),
      telegraphTimer: 0,
    });
  }

  private spawnGoldenPowerUp(): void {
    if (this.powerUp) return;
    const side = Math.random() > 0.5 ? 1 : -1;
    const type: PowerUpType = Math.random() > 0.44 || this.hasShield ? 'turbo' : 'shield';
    const anchor = new THREE.Vector3(side * 9, 0.2, -16);
    const kite = new KiteEntity('golden', anchor, { isGoldenPickup: true });
    kite.pos.set(-side * (ARENA.maxX + 1.4), 7.2 + Math.random() * 5.2, ARENA.combatZ);
    kite.vel.set(side * 3.1, 0, 0);
    this.scene.add(kite.group);
    this.scene.add(kite.stringLine);
    this.powerUp = { kite, type, life: 16, phase: Math.random() * Math.PI * 2 };
  }

  private getCurrentPlayerMode(): ActionMode {
    const pull =
      this.keys.has('Space') || this.pointerDownLeft || this.touchKheench;
    const loose =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.pointerDownRight ||
      this.touchDheel;
    if (loose && !pull) return 'dheel';
    if (pull && !this.overheated) return 'kheench';
    return 'neutral';
  }

  private loop = (nowMs: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    if (this.phase === 'paused') {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Slow-motion micro hitstop on dramatic string snaps!
    let simDt = rawDt;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      simDt = rawDt * 0.16;
    }

    this.time += simDt;
    this.updateWind(simDt);

    if (this.phase === 'title') {
      this.updateTitleDiorama(simDt);
      this.audio.updateAmbient(simDt, 0.25, 'neutral', 0, false);
    } else if (this.phase === 'playing') {
      this.updateGameplay(simDt);
    } else if (this.phase === 'gameover') {
      this.updateSeveredKites(simDt);
      this.updateThermals(simDt, false);
      this.env.update(this.time, simDt, this.windX, this.windY, 0);
      this.particles.update(simDt, this.windX, this.windY);
      this.audio.updateAmbient(simDt, 0.3, 'neutral', 0, false);
    }

    this.updateCamera(rawDt);
    this.renderer.render(this.scene, this.camera);

    this.hudEmitTimer -= rawDt;
    if (this.hudEmitTimer <= 0 && this.phase === 'playing') {
      this.emitHud();
      this.hudEmitTimer = 0.05;
    }
  };

  private updateWind(dt: number): void {
    this.windShiftTimer -= dt;
    if (this.windShiftTimer <= 0) {
      this.windShiftTimer = 5.5 + Math.random() * 5.0;
      // Bias slightly horizontal so kites sweep dramatically left/right
      const dir = Math.random() > 0.5 ? 0 : Math.PI;
      this.targetWindAngle = dir + (Math.random() - 0.5) * 0.95;
    }
    this.windAngle = THREE.MathUtils.lerp(this.windAngle, this.targetWindAngle, Math.min(1, dt * 0.55));
    this.windGustPhase += dt * 0.85;
    const base = this.phase === 'playing' ? this.waveConfig.windBase : 1.45;
    const gustAmp = this.phase === 'playing' ? this.waveConfig.windGust : 0.45;
    this.windStrength = base + Math.sin(this.windGustPhase) * gustAmp * 0.65 + Math.sin(this.windGustPhase * 2.3) * gustAmp * 0.35;
    this.windX = Math.cos(this.windAngle) * this.windStrength;
    this.windY = Math.sin(this.windAngle) * this.windStrength * 0.58;
  }

  private updateTitleDiorama(dt: number): void {
    if (this.playerKite) {
      const targetX = Math.sin(this.time * 0.62) * 3.8;
      const targetY = 9.0 + Math.sin(this.time * 1.15) * 1.25;
      this.playerKite.vel.set(
        (targetX - this.playerKite.pos.x) * 2.4,
        (targetY - this.playerKite.pos.y) * 2.4,
        0,
      );
      this.playerKite.pos.addScaledVector(this.playerKite.vel, dt);
      this.playerKite.updateVisuals(this.time, dt, this.windX, this.windY);
    }

    for (let i = 0; i < this.dioramaRivals.length; i++) {
      const k = this.dioramaRivals[i];
      const angle = this.time * (0.45 + i * 0.08) + i * 1.6;
      const tx = Math.cos(angle) * (7.2 + (i % 2) * 2.2);
      const ty = 8.4 + Math.sin(angle * 1.35) * 2.9;
      k.vel.set((tx - k.pos.x) * 2.0, (ty - k.pos.y) * 2.0, 0);
      k.pos.addScaledVector(k.vel, dt);
      k.updateVisuals(this.time, dt, this.windX, this.windY);
    }

    this.updateThermals(dt, false);
    this.env.update(this.time, dt, this.windX, this.windY, 0.35);
    this.particles.update(dt, this.windX, this.windY);
  }

  private updateGameplay(dt: number): void {
    const mode = this.getCurrentPlayerMode();

    // Update buffs & combo decay
    if (this.turboTimer > 0) this.turboTimer = Math.max(0, this.turboTimer - dt);
    if (this.counterTimer > 0) this.counterTimer = Math.max(0, this.counterTimer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Handle player respawn timer
    if (!this.playerKite) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0 && this.lives > 0) {
        this.spawnPlayerKite(true);
      }
    }

    // Update player movement & tension physics
    if (this.playerKite) {
      this.updatePlayer(dt, mode);
    }

    // Spawn enemies in wave queue
    if (this.waveSpawnQueue.length > 0 && this.rivals.length < this.waveConfig.maxActive) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnNextRival();
        this.spawnTimer = 1.65;
      }
    } else if (this.waveSpawnQueue.length === 0 && this.rivals.length === 0 && this.lives > 0) {
      // Wave cleared!
      if (this.waveClearDelay === 0) {
        this.audio.playWaveClear();
        this.score += 150 * this.round;
        if (this.score > this.best) {
          this.best = this.score;
          this.saveBest(this.best);
        }
        this.waveClearDelay = 1.85;
      } else {
        this.waveClearDelay -= dt;
        if (this.waveClearDelay <= 0) {
          this.startWave(this.round + 1);
        }
      }
    }

    // Spawn Golden Patang power-up periodically
    this.powerUpSpawnTimer -= dt;
    if (this.powerUpSpawnTimer <= 0 && !this.powerUp && this.rivals.length > 0) {
      this.spawnGoldenPowerUp();
      this.powerUpSpawnTimer = 15 + Math.random() * 6;
    }

    this.updateRivals(dt);
    this.resolveDuels(dt, mode);
    this.updatePowerUp(dt);
    this.updateThermals(dt, true);
    this.updateSeveredKites(dt);

    const spinDir = mode === 'kheench' ? 1.8 : mode === 'dheel' ? -1.2 : 0.15;
    this.env.update(this.time, dt, this.windX, this.windY, spinDir);
    this.particles.update(dt, this.windX, this.windY);

    const windNorm = THREE.MathUtils.clamp((this.windStrength - 1.0) / 3.8, 0, 1);
    this.audio.updateAmbient(dt, windNorm, mode, this.lastClashIntensity, true);
  }

  private updatePlayer(dt: number, mode: ActionMode): void {
    const pk = this.playerKite!;
    pk.mode = mode;
    pk.turboActive = this.turboTimer > 0;
    pk.counterGlow = this.counterTimer > 0;
    pk.shieldActive = this.hasShield;
    if (pk.invulnTimer > 0) pk.invulnTimer = Math.max(0, pk.invulnTimer - dt);

    // Tension mechanics
    if (mode === 'kheench') {
      const heatRate = this.turboTimer > 0 ? 0.16 : 0.34;
      this.tension = Math.min(1, this.tension + heatRate * dt);
      if (this.tension >= 0.995 && this.turboTimer <= 0) {
        this.overheated = true;
      }
    } else if (mode === 'dheel') {
      this.tension = Math.max(0.08, this.tension - 0.55 * dt);
      if (this.tension < 0.48) this.overheated = false;
    } else {
      // Gently settles toward neutral sweet spot
      const target = 0.48;
      this.tension = THREE.MathUtils.lerp(this.tension, target, dt * 0.42);
      if (this.overheated && this.tension < 0.62) this.overheated = false;
    }

    // Steering acceleration (WASD/Arrows or Pointer)
    let inputX = 0;
    let inputY = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputY -= 1;

    const maxSpeed = mode === 'kheench' ? (this.turboTimer > 0 ? 12.2 : 10.6) : mode === 'dheel' ? 8.0 : 9.4;
    const accel = mode === 'kheench' ? 32 : 26;

    if (inputX !== 0 || inputY !== 0) {
      const len = Math.hypot(inputX, inputY);
      const desiredVx = (inputX / len) * maxSpeed;
      const desiredVy = (inputY / len) * maxSpeed;
      pk.vel.x = THREE.MathUtils.lerp(pk.vel.x, desiredVx, Math.min(1, dt * 7.5));
      pk.vel.y = THREE.MathUtils.lerp(pk.vel.y, desiredVy, Math.min(1, dt * 7.5));
    } else if (this.pointerActive) {
      const dx = this.pointerTarget.x - pk.pos.x;
      const dy = this.pointerTarget.y - pk.pos.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.08) {
        const speed = Math.min(maxSpeed, dist * 5.2);
        const dvx = (dx / dist) * speed;
        const dvy = (dy / dist) * speed;
        pk.vel.x = THREE.MathUtils.lerp(pk.vel.x, dvx, Math.min(1, dt * (accel * 0.3)));
        pk.vel.y = THREE.MathUtils.lerp(pk.vel.y, dvy, Math.min(1, dt * (accel * 0.3)));
      } else {
        pk.vel.multiplyScalar(Math.pow(0.08, dt));
      }
    } else {
      pk.vel.multiplyScalar(Math.pow(0.22, dt));
    }

    // Apply physical wind drift (stronger when letting loose Dheel!)
    const windInfluence = mode === 'dheel' ? 0.65 : mode === 'kheench' ? 0.14 : 0.32;
    pk.vel.x += this.windX * windInfluence * dt * 2.4;
    pk.vel.y += this.windY * windInfluence * dt * 2.0;

    // Kheench gives crisp upward reel surge; Dheel adds subtle buoyant drift
    if (mode === 'kheench') {
      pk.vel.y += 1.6 * dt;
    }

    // Integrate & softly clamp inside readable sky bounds
    pk.pos.addScaledVector(pk.vel, dt);
    pk.pos.z = THREE.MathUtils.lerp(pk.pos.z, ARENA.combatZ, Math.min(1, dt * 4));

    if (pk.pos.x < ARENA.minX) {
      pk.pos.x = ARENA.minX;
      pk.vel.x = Math.max(0, pk.vel.x);
    } else if (pk.pos.x > ARENA.maxX) {
      pk.pos.x = ARENA.maxX;
      pk.vel.x = Math.min(0, pk.vel.x);
    }
    if (pk.pos.y < ARENA.minY) {
      pk.pos.y = ARENA.minY;
      pk.vel.y = Math.max(0, pk.vel.y);
    } else if (pk.pos.y > ARENA.maxY) {
      pk.pos.y = ARENA.maxY;
      pk.vel.y = Math.min(0, pk.vel.y);
    }

    pk.clashHeat = THREE.MathUtils.lerp(pk.clashHeat, this.inClash ? this.lastClashIntensity : 0, Math.min(1, dt * 12));
    pk.updateVisuals(this.time, dt, this.windX, this.windY);
  }

  private updateRivals(dt: number): void {
    const pk = this.playerKite;

    for (const r of this.rivals) {
      const k = r.kite;
      r.aiTimer -= dt;
      if (r.telegraphTimer > 0) r.telegraphTimer -= dt;

      if (r.aiTimer <= 0 && pk) {
        const dist = k.pos.distanceTo(pk.pos);
        const roll = Math.random();
        if (dist < 4.5) {
          if (roll < r.aggression * 0.62) {
            r.intent = 'kheench';
            r.aiTimer = 0.65 + Math.random() * 0.7;
            r.telegraphTimer = 0.35;
          } else if (roll < 0.85) {
            r.intent = 'dheel';
            r.aiTimer = 0.55 + Math.random() * 0.6;
          } else {
            r.intent = 'retreat';
            r.aiTimer = 0.9 + Math.random() * 0.6;
          }
        } else if (roll < 0.68) {
          r.intent = 'approach';
          r.aiTimer = 1.1 + Math.random() * 1.1;
        } else {
          r.intent = 'orbit';
          r.orbitCenter.set(
            THREE.MathUtils.clamp(pk.pos.x + (Math.random() - 0.5) * 6, ARENA.minX + 3, ARENA.maxX - 3),
            THREE.MathUtils.clamp(pk.pos.y + 1.0 + Math.random() * 2.4, ARENA.minY + 2, ARENA.maxY - 1.5),
          );
          r.aiTimer = 1.2 + Math.random() * 1.0;
        }
      }

      let tx = r.orbitCenter.x;
      let ty = r.orbitCenter.y;
      if (pk) {
        if (r.intent === 'approach') {
          // Aim slightly above/beside player so manjha strings cross dramatically!
          tx = pk.pos.x + Math.sin(this.time * 1.4 + r.orbitAngle) * 2.1;
          ty = pk.pos.y + 0.9 + Math.cos(this.time * 1.2 + r.orbitAngle) * 1.1;
          k.mode = 'neutral';
        } else if (r.intent === 'kheench') {
          tx = pk.pos.x;
          ty = pk.pos.y + 1.9;
          k.mode = 'kheench';
        } else if (r.intent === 'dheel') {
          tx = k.pos.x + this.windX * 2.2;
          ty = k.pos.y + 0.4;
          k.mode = 'dheel';
        } else if (r.intent === 'retreat') {
          const awayX = k.pos.x >= pk.pos.x ? 1 : -1;
          tx = THREE.MathUtils.clamp(k.pos.x + awayX * 6, ARENA.minX + 2, ARENA.maxX - 2);
          ty = ARENA.maxY - 2.0;
          k.mode = 'neutral';
        } else {
          r.orbitAngle += dt * 1.05;
          tx = r.orbitCenter.x + Math.cos(r.orbitAngle) * r.orbitRadius;
          ty = r.orbitCenter.y + Math.sin(r.orbitAngle * 1.2) * (r.orbitRadius * 0.55);
          k.mode = 'neutral';
        }
      } else {
        k.mode = 'neutral';
      }

      // Steer smoothly toward target + gentle separation between rivals
      const dx = tx - k.pos.x;
      const dy = ty - k.pos.y;
      const d = Math.max(0.01, Math.hypot(dx, dy));
      const spd = r.speedMult * (k.mode === 'kheench' ? 1.16 : k.mode === 'dheel' ? 0.72 : 1.0);
      let vx = (dx / d) * Math.min(spd, d * 2.8);
      let vy = (dy / d) * Math.min(spd, d * 2.8);

      // Gentle rival separation so kites stay readable
      for (const other of this.rivals) {
        if (other === r) continue;
        const sx = k.pos.x - other.kite.pos.x;
        const sy = k.pos.y - other.kite.pos.y;
        const sd = Math.hypot(sx, sy);
        if (sd < 3.0 && sd > 0.01) {
          vx += (sx / sd) * (3.0 - sd) * 1.8;
          vy += (sy / sd) * (3.0 - sd) * 1.8;
        }
      }

      vx += this.windX * 0.25;
      vy += this.windY * 0.18;

      k.vel.x = THREE.MathUtils.lerp(k.vel.x, vx, Math.min(1, dt * 4.5));
      k.vel.y = THREE.MathUtils.lerp(k.vel.y, vy, Math.min(1, dt * 4.5));
      k.pos.addScaledVector(k.vel, dt);
      // Smoothly bring active duelists into the readable combat Z plane!
      k.pos.z = THREE.MathUtils.lerp(k.pos.z, ARENA.combatZ - (k.isBoss ? 0.15 : 0.25), Math.min(1, dt * 2.2));
      k.pos.x = THREE.MathUtils.clamp(k.pos.x, ARENA.minX - 0.5, ARENA.maxX + 0.5);
      k.pos.y = THREE.MathUtils.clamp(k.pos.y, ARENA.minY + 0.2, ARENA.maxY);

      k.clashHeat = THREE.MathUtils.lerp(k.clashHeat, 0, Math.min(1, dt * 6));
      k.updateVisuals(this.time, dt, this.windX, this.windY);
    }
  }

  private resolveDuels(dt: number, playerMode: ActionMode): void {
    const pk = this.playerKite;
    if (!pk) {
      this.inClash = false;
      this.lastClashIntensity = 0;
      this.particles.updateClashIndicator(false, this.tmpA, 0, true, this.time);
      return;
    }

    const pKnot = pk.getKnotWorld(this.tmpA);
    const pAnc = pk.getEffectiveAnchor(this.tmpB);

    let bestClashDist = Infinity;
    let bestRival: RivalState | null = null;
    let bestContact = this.tmpMid;
    let bestPlayerT = 0.5;
    let bestEnemyT = 0.5;

    for (const r of this.rivals) {
      const eKnot = r.kite.getKnotWorld(this.tmpC);
      const eAnc = r.kite.getEffectiveAnchor(this.tmpD);

      // Compute closest approach between the two 3D manjha string segments
      const { dist, s, t, p1, p2 } = closestSegmentPoints(pKnot, pAnc, eKnot, eAnc, this.tmpP1, this.tmpP2);
      // Also consider kite-body contact for super responsive slicing!
      const bodyDist = pk.pos.distanceTo(r.kite.pos) * 0.72;
      const effectiveDist = Math.min(dist, bodyDist);

      if (effectiveDist < bestClashDist) {
        bestClashDist = effectiveDist;
        bestRival = r;
        bestPlayerT = s;
        bestEnemyT = t;
        if (bodyDist < dist) {
          bestContact.copy(pk.pos).lerp(r.kite.pos, 0.5);
        } else {
          bestContact.copy(p1).lerp(p2, 0.5);
        }
      }
    }

    const clashThreshold = 1.38;
    if (!bestRival || bestClashDist > clashThreshold) {
      this.inClash = false;
      this.lastClashIntensity = 0;
      this.playerCutProgress = Math.max(0, this.playerCutProgress - dt * 0.65);
      this.dheelAbsorb = Math.max(0, this.dheelAbsorb - dt * 0.9);
      this.particles.updateClashIndicator(false, bestContact, 0, true, this.time);
      return;
    }

    // Active String Duel Clash!
    this.inClash = true;
    bestRival.kite.clashHeat = 1;
    pk.clashHeat = 1;

    const proximityFactor = 1 - Math.min(1, bestClashDist / clashThreshold);

    // Compute Player Cutting Power
    let playerPower = 0.72;
    if (playerMode === 'kheench') {
      // Sweet spot tension (35%–85%) gives huge crisp cutting bonus!
      const tensionBonus =
        this.tension > 0.35 && this.tension < 0.88 ? 0.58 : this.tension >= 0.88 ? 0.25 : 0.22;
      playerPower = 1.28 + tensionBonus;
      if (this.turboTimer > 0) playerPower += 1.05;
      if (this.counterTimer > 0) playerPower += 0.95;
    } else if (playerMode === 'dheel') {
      playerPower = 0.36;
    }
    // High-ground "top cut" angle advantage (higher kite / lower t along string slices sharper!)
    if (pk.pos.y > bestRival.kite.pos.y + 0.6) {
      playerPower += 0.24;
    }
    if (bestPlayerT < bestEnemyT) {
      playerPower += 0.14;
    }

    // Compute Rival Cutting Power
    let enemyPower = bestRival.cutPowerMult;
    if (bestRival.kite.mode === 'kheench') {
      enemyPower *= 1.32;
    } else if (bestRival.kite.mode === 'dheel') {
      enemyPower *= 0.52;
    }
    if (bestRival.kite.pos.y > pk.pos.y + 0.9) {
      enemyPower *= 1.12;
    }

    // Dheel defense window: absorbing a rival's Kheench arms COUNTER SNAP!
    let playerDefense = 1.0;
    if (playerMode === 'dheel') {
      playerDefense = 0.26; // Massive cut reduction while letting loose!
      if (bestRival.kite.mode === 'kheench') {
        this.dheelAbsorb += dt;
        if (this.dheelAbsorb >= 0.35 && this.counterTimer <= 0) {
          this.counterTimer = 1.8;
          this.dheelAbsorb = 0;
          this.audio.playCounterReady();
          this.spawnWorldText('COUNTER READY!', pk.pos, 'teal');
        }
      }
    }

    const netAdvantage = playerPower - enemyPower * playerDefense;
    const isPlayerWinning = netAdvantage >= 0;
    this.lastClashIntensity = Math.min(1, 0.35 + proximityFactor * 0.65);

    // Emit sizzling contact sparks
    if (Math.random() < (playerMode === 'kheench' ? 0.92 : 0.62)) {
      this.particles.spawnClashSparks(bestContact, playerMode === 'kheench' ? 3 : 2, isPlayerWinning);
    }
    this.particles.updateClashIndicator(true, bestContact, this.lastClashIntensity, isPlayerWinning, this.time);

    // Apply clash damage
    if (netAdvantage > 0.08) {
      const dmg = (0.58 + netAdvantage * 0.72) * (0.65 + proximityFactor * 0.55) * dt;
      bestRival.hp -= dmg;
      this.playerCutProgress = Math.max(0, this.playerCutProgress - dt * 0.85);
      // Consume counter window bonus flash when landing a counter cut
      if (playerMode === 'kheench' && this.counterTimer > 0 && bestRival.hp <= 0.01) {
        this.counterTimer = 0;
      }
      if (bestRival.hp <= 0) {
        this.severRival(bestRival, bestContact);
      }
    } else if (netAdvantage < -0.08 && pk.invulnTimer <= 0) {
      const risk = (0.36 + Math.abs(netAdvantage) * 0.52) * dt;
      this.playerCutProgress += risk;
      if (this.playerCutProgress >= 1.0) {
        this.onPlayerCutAttempt(bestContact, bestRival);
      }
    }
  }

  private severRival(rival: RivalState, contactPos: THREE.Vector3): void {
    const idx = this.rivals.indexOf(rival);
    if (idx !== -1) this.rivals.splice(idx, 1);

    const k = rival.kite;
    k.severed = true;
    k.spinVel.set(
      (Math.random() - 0.5) * 9,
      (Math.random() - 0.5) * 10,
      (Math.random() > 0.5 ? 1 : -1) * (8.5 + Math.random() * 4),
    );
    k.vel.set(this.windX * 1.9 + (Math.random() - 0.5) * 4, 2.8 + Math.random() * 2.2, -1.6);
    this.severedKites.push(k);

    // Update combo & score
    this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
    this.comboTimer = 5.5;
    this.totalCuts += 1;

    const basePts = k.isBoss ? 600 : 250;
    const roundBonus = (this.round - 1) * 50;
    const comboMult = Math.min(4, this.combo);
    const pts = (basePts + roundBonus) * comboMult;
    this.score += pts;
    if (this.score > this.best) {
      this.best = this.score;
      this.saveBest(this.best);
    }

    // Small tension reward for a crisp cut
    this.tension = Math.min(0.82, Math.max(0.42, this.tension));
    this.overheated = false;
    this.playerCutProgress = 0;

    // Juice! Hitstop + camera punch + sparks + confetti + banner + sound!
    this.hitstopTimer = k.isBoss ? 0.14 : 0.095;
    this.shakeIntensity = k.isBoss ? 0.65 : 0.42;
    this.particles.spawnKaiPoCheBurst(contactPos);
    this.audio.playKaiPoChe(this.combo);
    this.callbacks.onFlash('gold');
    this.callbacks.onKaiPoChe(this.combo, pts, k.isBoss);
    this.spawnWorldText(k.isBoss ? `USTAAD CUT! +${pts}` : `+${pts}`, contactPos, 'gold');
    this.emitHud();
  }

  private onPlayerCutAttempt(contactPos: THREE.Vector3, rival: RivalState): void {
    const pk = this.playerKite;
    if (!pk) return;

    // Shield Knot saves you in a dazzling turquoise burst!
    if (this.hasShield) {
      this.hasShield = false;
      this.playerCutProgress = 0;
      pk.invulnTimer = 2.0;
      this.shakeIntensity = 0.36;
      this.particles.spawnPowerUpBurst(pk.pos, 0x3be0c4);
      this.audio.playShieldSave();
      this.spawnWorldText('SHIELD SAVED!', pk.pos, 'teal');
      // Push attacker back!
      rival.kite.vel.y += 4.5;
      rival.kite.vel.x += rival.kite.pos.x >= pk.pos.x ? 6 : -6;
      rival.intent = 'retreat';
      rival.aiTimer = 1.2;
      this.emitHud();
      return;
    }

    // Player kite string snaps!
    this.lives -= 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.playerCutProgress = 0;
    this.hitstopTimer = 0.12;
    this.shakeIntensity = 0.55;
    this.particles.spawnClashSparks(contactPos, 24, true);
    this.particles.spawnShockwave(contactPos, 0xff3b5c, 0.7, 5.5, 0.48);
    this.audio.playPlayerLost();
    this.callbacks.onFlash('red');
    this.spawnWorldText('LINE SNAPPED!', pk.pos, 'danger');

    pk.severed = true;
    pk.spinVel.set(6, -7, 10);
    pk.vel.set(this.windX * 1.8 - 1.5, 1.5, -1.2);
    this.severedKites.push(pk);
    this.playerKite = null;

    if (this.lives <= 0) {
      const isNewBest = this.score > 0 && this.score >= this.best;
      if (isNewBest) this.saveBest(this.best);
      this.setPhase('gameover');
      this.callbacks.onGameOver({
        score: this.score,
        best: this.best,
        round: this.round,
        cuts: this.totalCuts,
        isNewBest,
      });
    } else {
      this.respawnTimer = 0.95;
    }
    this.emitHud();
  }

  private updatePowerUp(dt: number): void {
    const p = this.powerUp;
    if (!p) return;

    p.life -= dt;
    p.phase += dt * 2.8;
    p.kite.pos.x += p.kite.vel.x * dt;
    p.kite.pos.y += Math.sin(p.phase) * 1.3 * dt;
    p.kite.updateVisuals(this.time, dt, this.windX, this.windY);

    if (this.playerKite) {
      const dist = this.playerKite.pos.distanceTo(p.kite.pos);
      if (dist < 2.25) {
        if (p.type === 'turbo') {
          this.turboTimer = 7.5;
          this.overheated = false;
          this.tension = Math.min(0.85, Math.max(this.tension, 0.68));
          this.particles.spawnPowerUpBurst(p.kite.pos, 0xffe066);
          this.spawnWorldText('TURBO MANJHA!', p.kite.pos, 'gold');
        } else {
          this.hasShield = true;
          this.particles.spawnPowerUpBurst(p.kite.pos, 0x3be0c4);
          this.spawnWorldText('SHIELD KNOT!', p.kite.pos, 'teal');
        }
        this.score += 100;
        if (this.score > this.best) {
          this.best = this.score;
          this.saveBest(this.best);
        }
        this.audio.playPowerUp();
        p.kite.dispose(this.scene);
        this.powerUp = null;
        this.emitHud();
        return;
      }
    }

    if (p.life <= 0 || Math.abs(p.kite.pos.x) > ARENA.maxX + 4.5) {
      p.kite.dispose(this.scene);
      this.powerUp = null;
    }
  }

  private updateThermals(dt: number, allowCollect: boolean): void {
    for (const th of this.thermals) {
      th.phase += dt;
      th.outerRing.rotation.z += dt * 1.35;
      th.innerRing.rotation.z -= dt * 2.1;
      const pulse = 1 + Math.sin(th.phase * 2.6) * 0.08;
      th.group.scale.setScalar(th.cooldown > 0 ? 0.68 : pulse);

      th.pos.x += (th.driftVel.x + this.windX * 0.25) * dt;
      th.pos.y += Math.sin(th.phase * 0.9) * 0.35 * dt;
      if (th.pos.x > ARENA.maxX - 1.5) th.driftVel.x = -Math.abs(th.driftVel.x);
      if (th.pos.x < ARENA.minX + 1.5) th.driftVel.x = Math.abs(th.driftVel.x);
      th.pos.y = THREE.MathUtils.clamp(th.pos.y, ARENA.minY + 1.5, ARENA.maxY - 1.4);
      th.group.position.copy(th.pos);

      const outerMat = th.outerRing.material as THREE.MeshBasicMaterial;
      const innerMat = th.innerRing.material as THREE.MeshBasicMaterial;
      const swirlMat = th.swirlSprite.material as THREE.SpriteMaterial;

      if (th.cooldown > 0) {
        th.cooldown -= dt;
        outerMat.opacity = 0.2;
        innerMat.opacity = 0.14;
        swirlMat.opacity = 0.08;
        continue;
      }

      outerMat.opacity = 0.78;
      innerMat.opacity = 0.65;
      swirlMat.opacity = 0.32 + Math.sin(th.phase * 3) * 0.08;

      if (allowCollect && this.playerKite) {
        const d = this.playerKite.pos.distanceTo(th.pos);
        if (d < th.radius + 0.55) {
          th.cooldown = 4.6;
          this.tension = Math.min(0.86, this.tension + 0.38);
          this.overheated = false;
          this.playerKite.vel.y += 6.2;
          this.playerKite.vel.x += this.windX * 0.85;
          this.score += 50;
          if (this.score > this.best) {
            this.best = this.score;
            this.saveBest(this.best);
          }
          this.particles.spawnThermalBurst(th.pos);
          this.audio.playThermalBoost();
          this.spawnWorldText('THERMAL BOOST!', th.pos, 'gold');
          this.emitHud();
        }
      }
    }
  }

  private updateSeveredKites(dt: number): void {
    for (let i = this.severedKites.length - 1; i >= 0; i--) {
      const k = this.severedKites[i];
      k.vel.x += this.windX * 1.15 * dt;
      k.vel.y -= 2.4 * dt; // Gentle papery fall!
      k.vel.z -= 1.2 * dt; // Drift into golden sunset horizon
      k.pos.addScaledVector(k.vel, dt);
      k.updateVisuals(this.time, dt, this.windX, this.windY);
      if (k.severedAge > 3.9 || k.pos.y < -4) {
        k.dispose(this.scene);
        this.severedKites.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number): void {
    // Gentle panoramic sway that follows the player kite subtly for rich 3D depth
    let targetX = 0;
    let targetY = 7.7;
    if (this.phase === 'playing' && this.playerKite) {
      targetX = this.playerKite.pos.x * 0.16;
      targetY = 7.4 + (this.playerKite.pos.y - 8.5) * 0.1;
    } else if (this.phase === 'title') {
      targetX = Math.sin(this.time * 0.25) * 1.4;
      targetY = 7.8 + Math.cos(this.time * 0.35) * 0.25;
    }

    // Apply decaying micro camera shake
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.005) {
      shakeX = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.1);
    }

    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, targetX, Math.min(1, dt * 3.5)) + shakeX;
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, targetY, Math.min(1, dt * 3.5)) + shakeY;

    this.tmpCamTarget.set(targetX * 0.45, 8.7 + (targetY - 7.6) * 0.4, -8.8);
    this.camera.lookAt(this.tmpCamTarget);
  }

  private spawnWorldText(
    text: string,
    worldPos: THREE.Vector3,
    style: 'gold' | 'magenta' | 'teal' | 'danger',
  ): void {
    const projected = worldPos.clone().project(this.camera);
    const x = (projected.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-projected.y * 0.5 + 0.5) * window.innerHeight;
    this.callbacks.onFloatingText(text, x, y, style);
  }

  public getClashDanger(): number {
    return THREE.MathUtils.clamp(this.playerCutProgress, 0, 1);
  }

  private emitHud(): void {
    const windKnots = Math.round(this.windStrength * 7.5);
    this.callbacks.onHudUpdate({
      score: this.score,
      best: this.best,
      round: this.round,
      remaining: this.rivals.length + this.waveSpawnQueue.length,
      lives: this.lives,
      maxLives: this.maxLives,
      tension: this.tension,
      overheated: this.overheated,
      mode: this.getCurrentPlayerMode(),
      windAngleRad: this.windAngle,
      windSpeedKnots: windKnots,
      turboRemaining: this.turboTimer,
      hasShield: this.hasShield,
      counterReady: this.counterTimer > 0,
      inClash: this.inClash,
      clashDanger: this.getClashDanger(),
      muted: this.audio.isMuted(),
    });
  }

  public dispose(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.clearDynamicEntities();
    this.audio.dispose();
    this.renderer.dispose();
  }
}

/**
 * Computes closest distance between two 3D line segments (A-B and C-D),
 * returning distance, normalized params s/t, and closest points p1/p2.
 */
function closestSegmentPoints(
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  d: THREE.Vector3,
  outP1: THREE.Vector3,
  outP2: THREE.Vector3,
): { dist: number; s: number; t: number; p1: THREE.Vector3; p2: THREE.Vector3 } {
  const d1x = b.x - a.x;
  const d1y = b.y - a.y;
  const d1z = b.z - a.z;
  const d2x = d.x - c.x;
  const d2y = d.y - c.y;
  const d2z = d.z - c.z;
  const rx = a.x - c.x;
  const ry = a.y - c.y;
  const rz = a.z - c.z;

  const e1 = d1x * d1x + d1y * d1y + d1z * d1z;
  const e2 = d2x * d2x + d2y * d2y + d2z * d2z;
  const f = d2x * rx + d2y * ry + d2z * rz;

  let s = 0;
  let t = 0;
  const EPS = 1e-6;

  if (e1 <= EPS && e2 <= EPS) {
    s = 0;
    t = 0;
  } else if (e1 <= EPS) {
    s = 0;
    t = THREE.MathUtils.clamp(f / e2, 0, 1);
  } else {
    const cVal = d1x * rx + d1y * ry + d1z * rz;
    if (e2 <= EPS) {
      t = 0;
      s = THREE.MathUtils.clamp(-cVal / e1, 0, 1);
    } else {
      const bVal = d1x * d2x + d1y * d2y + d1z * d2z;
      const denom = e1 * e2 - bVal * bVal;
      if (denom !== 0) {
        s = THREE.MathUtils.clamp((bVal * f - cVal * e2) / denom, 0, 1);
      } else {
        s = 0;
      }
      t = (bVal * s + f) / e2;
      if (t < 0) {
        t = 0;
        s = THREE.MathUtils.clamp(-cVal / e1, 0, 1);
      } else if (t > 1) {
        t = 1;
        s = THREE.MathUtils.clamp((bVal - cVal) / e1, 0, 1);
      }
    }
  }

  outP1.set(a.x + d1x * s, a.y + d1y * s, a.z + d1z * s);
  outP2.set(c.x + d2x * t, c.y + d2y * t, c.z + d2z * t);
  const dist = outP1.distanceTo(outP2);
  return { dist, s, t, p1: outP1, p2: outP2 };
}
