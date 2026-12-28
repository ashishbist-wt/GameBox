import { RetroAudio } from './audio';
import {
  BOSS_LOCK_X,
  BOSS_WALL_X,
  GROUND_Y,
  VIEW_H,
  VIEW_W,
  WATER_Y,
  WORLD_WIDTH,
  buildStage,
} from './level';
import type {
  BossPart,
  BridgeSegment,
  Bullet,
  Capsule,
  CapsuleType,
  Enemy,
  FloatingText,
  GamePhase,
  GameSnapshot,
  PalmProp,
  Particle,
  Platform,
  Player,
  WaterZone,
  Waterfall,
  WeaponType,
} from './types';

const STORAGE_KEY = 'rakshakzero:v1';
const GRAVITY = 960;
const RUN_SPEED = 148;
const JUMP_VY = -362;
const BRIDGE_START_X = 1490;
const BRIDGE_END_X = 2350;

interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  fire: boolean;
  jump: boolean;
  jumpPressed: boolean;
}

interface StoredMeta {
  highScore: number;
  bestLoop: number;
  muted: boolean;
  musicOn: boolean;
}

export class CommandoGame {
  private audio = new RetroAudio();
  private meta: StoredMeta;

  private phase: GamePhase = 'title';
  private time = 0;
  private camX = 0;
  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;
  private flashWhite = 0;

  private score = 0;
  private loop = 1;
  private kills = 0;
  private konamiActive = false;
  private stageClearTimer = 0;
  private bannerText = '';
  private bannerTimer = 0;
  private bossActive = false;
  private bridgeChainIndex = 0;
  private bridgeChainTimer = 0;
  private bridgeTriggered = false;
  private runnerSpawnTimer = 2.4;
  private enemyBulletId = 1000;

  private player: Player;
  private platforms: Platform[] = [];
  private bridge: BridgeSegment[] = [];
  private waterZones: WaterZone[] = [];
  private waterfalls: Waterfall[] = [];
  private palms: PalmProp[] = [];
  private enemies: Enemy[] = [];
  private bossParts: BossPart[] = [];
  private capsules: Capsule[] = [];
  private bullets: Bullet[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private input: InputState = {
    left: false,
    right: false,
    up: false,
    down: false,
    fire: false,
    jump: false,
    jumpPressed: false,
  };

  private onUiSync?: () => void;
  private onEnd?: (isNewBest: boolean) => void;

  constructor(callbacks: { onUiSync?: () => void; onEnd?: (isNewBest: boolean) => void } = {}) {
    this.meta = this.loadMeta();
    this.audio.setMuted(this.meta.muted);
    this.audio.setMusicOn(this.meta.musicOn);
    this.onUiSync = callbacks.onUiSync;
    this.onEnd = callbacks.onEnd;
    this.player = this.createPlayer(3);
    this.loadStage(1, false);
  }

  private loadMeta(): StoredMeta {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { highScore: 0, bestLoop: 1, muted: false, musicOn: true };
      const p = JSON.parse(raw) as Partial<StoredMeta>;
      return {
        highScore: typeof p.highScore === 'number' ? p.highScore : 0,
        bestLoop: typeof p.bestLoop === 'number' ? Math.max(1, p.bestLoop) : 1,
        muted: Boolean(p.muted),
        musicOn: p.musicOn !== undefined ? Boolean(p.musicOn) : true,
      };
    } catch {
      return { highScore: 0, bestLoop: 1, muted: false, musicOn: true };
    }
  }

  private saveMeta(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.meta));
    } catch {
      // ignore
    }
  }

  private createPlayer(lives: number): Player {
    return {
      x: 72,
      y: GROUND_Y - 38,
      w: 18,
      h: 38,
      vx: 0,
      vy: 0,
      facing: 1,
      aimX: 1,
      aimY: 0,
      grounded: true,
      crouching: false,
      onWater: false,
      jumping: false,
      spinAngle: 0,
      runCycle: 0,
      dropThroughTimer: 0,
      invulnTimer: 2.0,
      barrierTimer: 0,
      fireCooldown: 0,
      rapidLevel: 0,
      weapon: 'R',
      lives,
      muzzleTimer: 0,
      deadTimer: 0,
      headbandPhase: 0,
    };
  }

  private loadStage(loop: number, keepPlayerGear: boolean): void {
    const bp = buildStage(loop);
    this.platforms = bp.platforms;
    this.bridge = bp.bridge;
    this.waterZones = bp.waterZones;
    this.waterfalls = bp.waterfalls;
    this.palms = bp.palms;
    this.enemies = bp.enemies;
    this.bossParts = bp.bossParts;
    this.capsules = [];
    this.bullets = [];
    this.particles = [];
    this.floatingTexts = [];
    this.camX = 0;
    this.bossActive = false;
    this.bridgeTriggered = false;
    this.bridgeChainIndex = 0;
    this.bridgeChainTimer = 0;
    this.runnerSpawnTimer = 2.2;
    this.flashWhite = 0;

    if (keepPlayerGear) {
      const prevWpn = this.player.weapon;
      const prevRapid = this.player.rapidLevel;
      const prevLives = this.player.lives + 1; // reward clearing a loop!
      this.player = this.createPlayer(prevLives);
      this.player.weapon = prevWpn;
      this.player.rapidLevel = prevRapid;
    } else {
      this.player = this.createPlayer(this.konamiActive ? 30 : 3);
    }
    this.setBanner(`SECTOR 1 · LOOP ${loop}`, 2.1);
  }

  getMeta(): StoredMeta {
    return { ...this.meta };
  }

  getPhase(): GamePhase {
    return this.phase;
  }

  isKonamiActive(): boolean {
    return this.konamiActive;
  }

  activateKonami(): void {
    if (this.konamiActive) return;
    this.konamiActive = true;
    this.player.lives = 30;
    this.audio.playKonami();
    this.setBanner('★ 30 LIVES UNLOCKED! ★', 2.4);
    this.onUiSync?.();
  }

  toggleMute(): boolean {
    this.meta.muted = !this.meta.muted;
    this.audio.setMuted(this.meta.muted);
    this.saveMeta();
    this.onUiSync?.();
    return this.meta.muted;
  }

  toggleMusic(): boolean {
    this.meta.musicOn = !this.meta.musicOn;
    this.audio.setMusicOn(this.meta.musicOn);
    this.saveMeta();
    this.onUiSync?.();
    return this.meta.musicOn;
  }

  startGame(): void {
    this.audio.unlock();
    this.score = 0;
    this.loop = 1;
    this.kills = 0;
    this.loadStage(1, false);
    this.phase = 'playing';
    this.clearInputs();
    this.audio.setMusicState(true, false);
    this.onUiSync?.();
  }

  pause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.clearInputs();
      this.audio.setMusicState(false, false);
      this.onUiSync?.();
    }
  }

  resume(): void {
    if (this.phase === 'paused') {
      this.audio.unlock();
      this.phase = 'playing';
      this.audio.setMusicState(true, this.bossActive);
      this.onUiSync?.();
    }
  }

  returnToMenu(): void {
    this.phase = 'title';
    this.clearInputs();
    this.audio.setMusicState(false, false);
    this.loadStage(1, false);
    this.onUiSync?.();
  }

  onVisibilityHidden(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.clearInputs();
      this.onUiSync?.();
    }
    this.audio.suspend();
  }

  clearInputs(): void {
    this.input.left = false;
    this.input.right = false;
    this.input.up = false;
    this.input.down = false;
    this.input.fire = false;
    this.input.jump = false;
    this.input.jumpPressed = false;
  }

  setInput(key: keyof Omit<InputState, 'jumpPressed'>, active: boolean): void {
    if (key === 'jump' && active && !this.input.jump) {
      this.input.jumpPressed = true;
    }
    this.input[key] = active;
  }

  private setBanner(text: string, duration: number): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private addScore(pts: number, x?: number, y?: number, color = '#fde047'): void {
    const val = pts * this.loop;
    this.score += val;
    if (this.score > this.meta.highScore) {
      this.meta.highScore = this.score;
    }
    if (x !== undefined && y !== undefined && val >= 200) {
      this.floatingTexts.push({
        x,
        y,
        vy: -38,
        text: `+${val}`,
        color,
        life: 0.72,
        maxLife: 0.72,
        scale: val >= 1000 ? 1.25 : 0.9,
      });
    }
  }

  update(rawDt: number): void {
    const dt = Math.min(0.05, Math.max(0, rawDt));
    this.time += dt;
    this.updateParticles(dt);

    if (this.shakeMag > 0.2) {
      this.shakeX = (Math.random() - 0.5) * 2 * this.shakeMag;
      this.shakeY = (Math.random() - 0.5) * 2 * this.shakeMag;
      this.shakeMag *= Math.pow(0.008, dt);
    } else {
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }

    this.flashWhite = Math.max(0, this.flashWhite - dt * 2.8);
    this.bannerTimer = Math.max(0, this.bannerTimer - dt);

    if (this.phase === 'title') {
      // Gentle cinematic preview scroll
      this.player.headbandPhase += dt * 7;
      this.camX = 120 + Math.sin(this.time * 0.16) * 110;
      return;
    }

    if (this.phase === 'stageClear') {
      this.stageClearTimer -= dt;
      if (Math.random() < dt * 12) {
        this.spawnExplosion(
          BOSS_WALL_X - 10 + Math.random() * 120,
          90 + Math.random() * 200,
          Math.random() < 0.45,
        );
      }
      if (this.stageClearTimer <= 0) {
        this.loop++;
        this.meta.bestLoop = Math.max(this.meta.bestLoop, this.loop);
        this.saveMeta();
        this.loadStage(this.loop, true);
        this.phase = 'playing';
        this.audio.setMusicState(true, false);
        this.onUiSync?.();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    this.updatePlayer(dt);
    this.updateCamera(dt);
    this.updateBridge(dt);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateCapsules(dt);
    this.updateBullets(dt);

    // Dynamic ambient runner pressure in Zones 1–3
    if (!this.bossActive && this.camX < BOSS_LOCK_X - 180) {
      this.runnerSpawnTimer -= dt;
      if (this.runnerSpawnTimer <= 0) {
        this.runnerSpawnTimer = Math.max(1.5, 3.0 - (this.loop - 1) * 0.35 + Math.random() * 1.1);
        const spawnX = this.camX + VIEW_W + 24;
        if (spawnX < BOSS_LOCK_X - 40) {
          this.enemies.push({
            id: this.enemyBulletId++,
            kind: 'runner',
            x: spawnX,
            y: GROUND_Y - 34,
            w: 18,
            h: 34,
            vx: -96 - (this.loop - 1) * 14,
            vy: 0,
            hp: Math.round(1 + (this.loop - 1) * 0.4),
            maxHp: Math.round(1 + (this.loop - 1) * 0.4),
            facing: -1,
            fireTimer: 1.4 + Math.random() * 1.4,
            flashTimer: 0,
            anim: 0,
            grounded: true,
            angle: Math.PI,
            active: true,
          });
        }
      }
    }

    this.input.jumpPressed = false;
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    p.headbandPhase += dt * (Math.abs(p.vx) > 20 ? 14 : 7);
    p.muzzleTimer = Math.max(0, p.muzzleTimer - dt);
    p.dropThroughTimer = Math.max(0, p.dropThroughTimer - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.barrierTimer = Math.max(0, p.barrierTimer - dt);
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);

    if (p.deadTimer > 0) {
      p.deadTimer -= dt;
      if (p.deadTimer <= 0) {
        if (p.lives <= 0) {
          this.triggerGameOver();
        } else {
          // Respawn safely on current screen
          const safeX = Math.max(this.camX + 48, Math.min(this.camX + 160, BOSS_WALL_X - 200));
          p.x = safeX;
          p.y = 90;
          p.vx = 0;
          p.vy = 0;
          p.weapon = 'R';
          p.rapidLevel = 0;
          p.invulnTimer = 2.6;
          p.crouching = false;
          p.jumping = false;
        }
        this.onUiSync?.();
      }
      return;
    }

    // Horizontal movement
    const move = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    if (move !== 0) {
      p.facing = move as 1 | -1;
    }

    p.crouching = p.grounded && this.input.down && move === 0;
    if (p.crouching) {
      p.vx = 0;
    } else {
      p.vx = move * RUN_SPEED;
    }

    // Iconic 8-way aim vector!
    if (this.input.up && move !== 0) {
      p.aimX = p.facing * 0.7071;
      p.aimY = -0.7071;
    } else if (this.input.up) {
      p.aimX = 0;
      p.aimY = -1;
    } else if (this.input.down && !p.grounded) {
      if (move !== 0) {
        p.aimX = p.facing * 0.7071;
        p.aimY = 0.7071;
      } else {
        p.aimX = 0;
        p.aimY = 1;
      }
    } else if (this.input.down && move !== 0) {
      p.aimX = p.facing * 0.7071;
      p.aimY = 0.7071;
    } else {
      p.aimX = p.facing;
      p.aimY = 0;
    }

    // Jump & Drop-through thin platforms
    if (this.input.jumpPressed && p.grounded) {
      if (this.input.down && p.y + p.h < GROUND_Y - 4) {
        p.dropThroughTimer = 0.24;
        p.grounded = false;
        p.vy = 40;
      } else {
        p.vy = JUMP_VY;
        p.grounded = false;
        p.jumping = true;
        p.spinAngle = 0;
        this.audio.playJump();
      }
    }

    // Integrate X
    const prevBottom = p.y + p.h;
    p.x += p.vx * dt;
    const minX = this.camX + 8;
    const maxX = Math.min(WORLD_WIDTH - p.w - 8, (this.bossActive ? BOSS_WALL_X - 26 : this.camX + VIEW_W - p.w - 10));
    p.x = Math.max(minX, Math.min(maxX, p.x));

    // Integrate Y + gravity
    p.vy = Math.min(540, p.vy + GRAVITY * dt);
    p.y += p.vy * dt;

    // Platform & bridge collisions
    p.grounded = false;
    p.onWater = false;

    const footLeft = p.x + 3;
    const footRight = p.x + p.w - 3;
    const currBottom = p.y + p.h;

    if (p.vy >= 0) {
      for (const plat of this.platforms) {
        if (footRight <= plat.x || footLeft >= plat.x + plat.w) continue;
        if (plat.oneWay && p.dropThroughTimer > 0) continue;
        if (prevBottom <= plat.y + 8 && currBottom >= plat.y) {
          p.y = plat.y - p.h;
          p.vy = 0;
          p.grounded = true;
          p.jumping = false;
          p.spinAngle = 0;
          break;
        }
      }

      if (!p.grounded) {
        for (const seg of this.bridge) {
          if (seg.state === 'exploded') continue;
          if (footRight <= seg.x || footLeft >= seg.x + seg.w) continue;
          if (prevBottom <= seg.y + 8 && currBottom >= seg.y) {
            p.y = seg.y - p.h;
            p.vy = 0;
            p.grounded = true;
            p.jumping = false;
            p.spinAngle = 0;
            break;
          }
        }
      }
    }

    // Shallow water wading in jungle streams vs lethal deep gorge under exploded bridge
    if (!p.grounded && p.y + p.h >= WATER_Y) {
      const center = p.x + p.w / 2;
      const inBridgeGorge = center >= BRIDGE_START_X && center <= BRIDGE_END_X;
      if (inBridgeGorge) {
        // Splash and lose a life!
        this.spawnWaterSplash(center, WATER_Y);
        this.damagePlayer(true);
        return;
      } else {
        p.y = WATER_Y - p.h;
        p.vy = 0;
        p.grounded = true;
        p.jumping = false;
        p.onWater = true;
      }
    }

    // Animation cycle
    if (p.jumping) {
      p.spinAngle += dt * 15 * p.facing;
    } else if (Math.abs(p.vx) > 10) {
      p.runCycle += dt * 12;
    } else {
      p.runCycle = 0;
    }

    // Firing!
    if (this.input.fire && p.fireCooldown <= 0) {
      this.firePlayerWeapon();
    }
  }

  private getMuzzlePos(): { x: number; y: number } {
    const p = this.player;
    const cx = p.x + p.w / 2;
    const cy = p.crouching ? p.y + p.h - 14 : p.y + 15;
    if (p.jumping) {
      return { x: cx + p.aimX * 14, y: p.y + p.h / 2 + p.aimY * 14 };
    }
    return { x: cx + p.aimX * 18, y: cy + p.aimY * 18 };
  }

  private firePlayerWeapon(): void {
    const p = this.player;
    const muzzle = this.getMuzzlePos();
    const rapidMult = Math.max(0.55, 1 - p.rapidLevel * 0.14);
    p.muzzleTimer = 0.065;

    const baseAngle = Math.atan2(p.aimY, p.aimX);

    // Eject shiny brass shell casing
    this.particles.push({
      x: p.x + p.w / 2,
      y: p.y + 14,
      vx: -p.facing * (25 + Math.random() * 45),
      vy: -95 - Math.random() * 55,
      size: 2.5,
      color: '#fde047',
      alpha: 1,
      life: 0.45,
      maxLife: 0.45,
      gravity: 480,
      kind: 'shell',
      rot: Math.random() * 6,
      vrot: 14,
    });

    const spawnBullet = (ang: number, spd: number, dmg: number, rad: number, wpn: WeaponType, pierce = false) => {
      this.bullets.push({
        fromPlayer: true,
        x: muzzle.x,
        y: muzzle.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: rad,
        damage: dmg,
        weapon: wpn,
        pierce,
        life: 1.35,
        age: 0,
        baseX: muzzle.x,
        baseY: muzzle.y,
        dirX: Math.cos(ang),
        dirY: Math.sin(ang),
      });
    };

    switch (p.weapon) {
      case 'R':
        spawnBullet(baseAngle, 440, 1.2, 3.2, 'R');
        p.fireCooldown = 0.16 * rapidMult;
        break;
      case 'M':
        spawnBullet(baseAngle + (Math.random() - 0.5) * 0.04, 510, 1.5, 4.0, 'M');
        p.fireCooldown = 0.092 * rapidMult;
        break;
      case 'S':
        // The legendary 5-way Spread Gun!
        [-0.36, -0.18, 0, 0.18, 0.36].forEach((offset) => {
          spawnBullet(baseAngle + offset, 430, 1.25, 4.4, 'S');
        });
        p.fireCooldown = 0.24 * rapidMult;
        break;
      case 'L':
        spawnBullet(baseAngle, 640, 2.8, 5.5, 'L', true);
        p.fireCooldown = 0.22 * rapidMult;
        break;
      case 'F':
        spawnBullet(baseAngle, 340, 2.6, 6.2, 'F');
        p.fireCooldown = 0.24 * rapidMult;
        break;
    }

    this.audio.playShot(p.weapon);
  }

  private updateCamera(_dt: number): void {
    if (this.bossActive) {
      this.camX = BOSS_LOCK_X;
      return;
    }
    const target = this.player.x - VIEW_W * 0.36;
    if (target > this.camX) {
      this.camX = Math.min(BOSS_LOCK_X, target);
    }
    if (this.camX >= BOSS_LOCK_X - 2 && !this.bossActive) {
      this.bossActive = true;
      this.camX = BOSS_LOCK_X;
      this.audio.setMusicState(true, true);
      this.setBanner('ALERT! CITADEL CORE', 2.2);
      this.shakeMag = Math.max(this.shakeMag, 6);
    }
  }

  private updateBridge(dt: number): void {
    if (!this.bridgeTriggered && this.player.x >= BRIDGE_START_X - 24) {
      this.bridgeTriggered = true;
      this.bridgeChainTimer = 0.35;
      this.setBanner('DASH! SKYBRIDGE OVERLOAD!', 1.8);
    }
    if (this.bridgeTriggered && this.bridgeChainIndex < this.bridge.length) {
      this.bridgeChainTimer -= dt;
      if (this.bridgeChainTimer <= 0) {
        const seg = this.bridge[this.bridgeChainIndex];
        seg.state = 'shaking';
        seg.timer = 0.42;
        seg.triggered = true;
        this.bridgeChainIndex++;
        this.bridgeChainTimer = 0.46;
      }
    }

    for (const seg of this.bridge) {
      if (seg.state === 'shaking') {
        seg.timer -= dt;
        if (seg.timer <= 0) {
          seg.state = 'exploded';
          this.shakeMag = Math.max(this.shakeMag, 6.5);
          this.audio.playExplosion(true);
          this.spawnExplosion(seg.x + seg.w * 0.5, seg.y, true);
          this.spawnWaterSplash(seg.x + seg.w * 0.3, WATER_Y);
          this.spawnWaterSplash(seg.x + seg.w * 0.7, WATER_Y);
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h / 2;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.flashTimer = Math.max(0, e.flashTimer - dt);
      e.anim += dt * 7;

      // Activate when entering viewport
      if (!e.active && e.x < this.camX + VIEW_W + 70) {
        e.active = true;
      }
      if (!e.active) continue;

      if (e.x < this.camX - 90 || e.x > this.camX + VIEW_W + 140) {
        if (e.kind === 'runner' || e.kind === 'pod') {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.kind === 'pod') {
        e.x += e.vx * dt;
        e.y = (e.baseY ?? 120) + Math.sin(this.time * 4.2 + e.id) * 14;
        continue;
      }

      const ex = e.x + e.w / 2;
      const ey = e.y + e.h / 2;
      const dx = px - ex;
      const dy = py - ey;
      e.facing = dx >= 0 ? 1 : -1;
      e.angle = Math.atan2(dy, dx);

      if (e.kind === 'runner') {
        e.x += e.vx * dt;
        e.vy = Math.min(480, e.vy + GRAVITY * dt);
        e.y += e.vy * dt;
        e.grounded = false;
        for (const plat of this.platforms) {
          if (e.x + e.w > plat.x && e.x < plat.x + plat.w) {
            if (e.vy >= 0 && e.y + e.h >= plat.y && e.y + e.h <= plat.y + 18) {
              e.y = plat.y - e.h;
              e.vy = 0;
              e.grounded = true;
            }
          }
        }
        for (const seg of this.bridge) {
          if (seg.state === 'exploded') continue;
          if (e.x + e.w > seg.x && e.x < seg.x + seg.w) {
            if (e.vy >= 0 && e.y + e.h >= seg.y && e.y + e.h <= seg.y + 18) {
              e.y = seg.y - e.h;
              e.vy = 0;
              e.grounded = true;
            }
          }
        }
        if (e.y > VIEW_H + 30) {
          this.enemies.splice(i, 1);
          continue;
        }
        // Occasional shot while running
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && Math.abs(dx) < 300 && this.player.deadTimer <= 0) {
          e.fireTimer = Math.max(1.3, 2.5 - (this.loop - 1) * 0.25);
          this.spawnEnemyBullet(ex + e.facing * 10, ey - 2, e.angle, 165);
        }
      } else {
        // Sniper / Turret / WallGun
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && Math.abs(dx) < 420 && this.player.deadTimer <= 0) {
          const spd = 175 + (this.loop - 1) * 18;
          if (e.kind === 'turret') {
            this.spawnEnemyBullet(ex + Math.cos(e.angle) * 14, ey + Math.sin(e.angle) * 14, e.angle, spd);
            e.fireTimer = Math.max(1.0, 1.85 - (this.loop - 1) * 0.2);
          } else if (e.kind === 'wallGun') {
            this.spawnEnemyBullet(ex - 10, ey, Math.PI, spd + 15);
            e.fireTimer = Math.max(1.15, 2.05 - (this.loop - 1) * 0.2);
          } else {
            this.spawnEnemyBullet(ex + e.facing * 10, ey - 3, e.angle, spd + 10);
            e.fireTimer = Math.max(1.1, 1.9 - (this.loop - 1) * 0.18);
          }
        }
      }

      // Body contact check with player
      if (this.player.deadTimer <= 0 && this.rectsOverlap(this.playerHitbox(), e)) {
        if (this.player.barrierTimer > 0) {
          this.killEnemy(e, i);
        } else {
          this.damagePlayer(false);
        }
      }
    }
  }

  private updateBoss(dt: number): void {
    if (!this.bossActive) return;
    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h / 2;

    for (const part of this.bossParts) {
      if (!part.alive) continue;
      part.flashTimer = Math.max(0, part.flashTimer - dt);
      part.fireTimer -= dt;
      if (part.fireTimer <= 0 && this.player.deadTimer <= 0) {
        const cx = part.x + 6;
        const cy = part.y + part.h / 2;
        const ang = Math.atan2(py - cy, px - cx);
        if (part.id === 'cannonTop' || part.id === 'cannonBot') {
          this.spawnEnemyBullet(cx, cy, ang, 195 + (this.loop - 1) * 20);
          part.fireTimer = Math.max(1.05, 2.05 - (this.loop - 1) * 0.2);
        } else if (part.id === 'sniperHatch') {
          this.spawnEnemyBullet(cx, cy, ang - 0.12, 185);
          this.spawnEnemyBullet(cx, cy, ang + 0.12, 185);
          part.fireTimer = Math.max(1.4, 2.4 - (this.loop - 1) * 0.2);
        } else if (part.id === 'core') {
          // Core sweeps glowing plasma orb toward player
          this.spawnEnemyBullet(cx, cy, Math.PI - 0.08, 175);
          part.fireTimer = Math.max(1.8, 2.9 - (this.loop - 1) * 0.25);
        }
      }
    }
  }

  private spawnEnemyBullet(x: number, y: number, angle: number, speed: number): void {
    this.bullets.push({
      fromPlayer: false,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 4.5,
      damage: 1,
      weapon: 'E',
      pierce: false,
      life: 4.2,
      age: 0,
    });
    this.audio.playEnemyShot();
  }

  private updateCapsules(dt: number): void {
    for (let i = this.capsules.length - 1; i >= 0; i--) {
      const c = this.capsules[i];
      c.life -= dt;
      c.bob += dt * 7;
      c.vy = Math.min(360, c.vy + 520 * dt);
      c.x += c.vx * dt;
      c.y += c.vy * dt;

      // Bounce off platforms / ground
      for (const plat of this.platforms) {
        if (c.x + 12 > plat.x && c.x - 12 < plat.x + plat.w) {
          if (c.vy > 0 && c.y + 10 >= plat.y && c.y + 10 <= plat.y + 18) {
            c.y = plat.y - 10;
            c.vy = Math.abs(c.vy) > 45 ? -c.vy * 0.42 : 0;
            c.vx *= 0.85;
          }
        }
      }

      if (c.life <= 0 || c.y > VIEW_H + 40) {
        this.capsules.splice(i, 1);
        continue;
      }

      if (
        this.player.deadTimer <= 0 &&
        Math.abs(c.x - (this.player.x + this.player.w / 2)) < 20 &&
        Math.abs(c.y - (this.player.y + this.player.h / 2)) < 24
      ) {
        this.collectCapsule(c.kind, c.x, c.y);
        this.capsules.splice(i, 1);
      }
    }
  }

  private collectCapsule(kind: CapsuleType, x: number, y: number): void {
    this.audio.playPickup();
    this.addScore(500, x, y - 10, '#38bdf8');
    if (kind === 'RAPID') {
      this.player.rapidLevel = Math.min(3, this.player.rapidLevel + 1);
      this.floatingTexts.push({ x, y: y - 22, vy: -32, text: 'RAPID UP!', color: '#fde047', life: 0.9, maxLife: 0.9, scale: 1.05 });
    } else if (kind === 'B') {
      this.player.barrierTimer = 10;
      this.floatingTexts.push({ x, y: y - 22, vy: -32, text: 'BARRIER!', color: '#38bdf8', life: 0.9, maxLife: 0.9, scale: 1.05 });
    } else {
      this.player.weapon = kind;
      const names: Record<WeaponType, string> = {
        R: 'RIFLE',
        M: 'MACHINE GUN',
        S: 'SPREAD GUN!',
        L: 'LASER!',
        F: 'FIREBALL!',
      };
      this.floatingTexts.push({ x, y: y - 22, vy: -32, text: names[kind], color: '#fef08a', life: 1.0, maxLife: 1.0, scale: 1.1 });
    }
    this.onUiSync?.();
  }

  private updateBullets(dt: number): void {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      b.age += dt;

      if (b.weapon === 'F' && b.dirX !== undefined && b.dirY !== undefined && b.baseX !== undefined && b.baseY !== undefined) {
        // Classic corkscrew fireball spiral!
        const dist = b.age * 330;
        const perpX = -b.dirY;
        const perpY = b.dirX;
        const amp = Math.sin(b.age * 26) * 14;
        b.x = b.baseX + b.dirX * dist + perpX * amp;
        b.y = b.baseY + b.dirY * dist + perpY * amp;
      } else {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }

      if (b.life <= 0 || b.x < this.camX - 30 || b.x > this.camX + VIEW_W + 40 || b.y < -30 || b.y > VIEW_H + 30) {
        this.bullets.splice(i, 1);
        continue;
      }

      if (b.fromPlayer) {
        let hit = false;

        // Check enemies
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (!e.active) continue;
          if (b.x + b.radius > e.x && b.x - b.radius < e.x + e.w && b.y + b.radius > e.y && b.y - b.radius < e.y + e.h) {
            e.hp -= b.damage;
            e.flashTimer = 0.08;
            this.spawnHitSparks(b.x, b.y);
            if (e.hp <= 0) {
              this.killEnemy(e, j);
            } else {
              this.audio.playHit();
            }
            if (!b.pierce) {
              hit = true;
              break;
            }
          }
        }

        // Check Boss parts
        if (!hit && this.bossActive) {
          for (const part of this.bossParts) {
            if (!part.alive) continue;
            if (
              b.x + b.radius > part.x &&
              b.x - b.radius < part.x + part.w &&
              b.y + b.radius > part.y &&
              b.y - b.radius < part.y + part.h
            ) {
              part.hp -= b.damage;
              part.flashTimer = 0.08;
              this.spawnHitSparks(b.x, b.y);
              if (part.hp <= 0) {
                this.destroyBossPart(part);
              } else {
                this.audio.playHit();
              }
              if (!b.pierce) {
                hit = true;
                break;
              }
            }
          }
        }

        if (hit) {
          this.bullets.splice(i, 1);
        }
      } else if (this.player.deadTimer <= 0) {
        const hb = this.playerHitbox();
        if (b.x + b.radius > hb.x && b.x - b.radius < hb.x + hb.w && b.y + b.radius > hb.y && b.y - b.radius < hb.y + hb.h) {
          if (this.player.barrierTimer > 0) {
            this.spawnHitSparks(b.x, b.y);
            this.bullets.splice(i, 1);
          } else {
            this.bullets.splice(i, 1);
            this.damagePlayer(false);
          }
        }
      }
    }
  }

  private playerHitbox(): { x: number; y: number; w: number; h: number } {
    const p = this.player;
    if (p.crouching) {
      return { x: p.x + 2, y: p.y + p.h - 18, w: p.w - 4, h: 16 };
    }
    if (p.jumping) {
      return { x: p.x + 3, y: p.y + 8, w: p.w - 6, h: 20 };
    }
    return { x: p.x + 3, y: p.y + 5, w: p.w - 6, h: p.h - 7 };
  }

  private killEnemy(e: Enemy, index: number): void {
    this.enemies.splice(index, 1);
    this.kills++;
    const pts = e.kind === 'runner' ? 100 : e.kind === 'sniper' ? 200 : e.kind === 'pod' ? 300 : 400;
    this.addScore(pts, e.x + e.w / 2, e.y);
    this.audio.playExplosion(e.kind === 'turret' || e.kind === 'wallGun');
    this.spawnExplosion(e.x + e.w / 2, e.y + e.h / 2, e.kind === 'turret' || e.kind === 'wallGun');
    if (e.dropCapsule) {
      this.capsules.push({
        x: e.x + e.w / 2,
        y: e.y + e.h / 2,
        vx: e.kind === 'pod' ? 40 : -35,
        vy: -175,
        kind: e.dropCapsule,
        life: 14,
        bob: 0,
      });
    }
    this.onUiSync?.();
  }

  private destroyBossPart(part: BossPart): void {
    part.alive = false;
    this.shakeMag = Math.max(this.shakeMag, part.id === 'core' ? 14 : 8);
    this.audio.playExplosion(true);
    this.spawnExplosion(part.x + part.w / 2, part.y + part.h / 2, true);
    if (part.id === 'core') {
      this.addScore(5000, part.x, part.y - 12, '#fde047');
      this.flashWhite = 1;
      this.audio.playVictory();
      this.audio.setMusicState(false, false);
      this.phase = 'stageClear';
      this.stageClearTimer = 3.2;
      this.bullets = [];
      this.setBanner(`CITADEL DESTROYED!`, 3.0);
      this.meta.bestLoop = Math.max(this.meta.bestLoop, this.loop + 1);
      this.saveMeta();
    } else {
      this.addScore(1000, part.x, part.y - 8, '#fb923c');
    }
    this.onUiSync?.();
  }

  private damagePlayer(instantPit: boolean): void {
    const p = this.player;
    if (!instantPit && p.invulnTimer > 0) return;
    p.lives--;
    p.deadTimer = 1.05;
    this.audio.playPlayerDeath();
    this.shakeMag = Math.max(this.shakeMag, 9);
    this.spawnExplosion(p.x + p.w / 2, p.y + p.h / 2, false);
    this.onUiSync?.();
  }

  private triggerGameOver(): void {
    this.phase = 'gameover';
    this.audio.setMusicState(false, false);
    const isNewBest = this.score >= this.meta.highScore && this.score > 0;
    this.saveMeta();
    this.onEnd?.(isNewBest);
    this.onUiSync?.();
  }

  private spawnHitSparks(x: number, y: number): void {
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 110;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.2,
        color: '#fef08a',
        alpha: 1,
        life: 0.16 + Math.random() * 0.1,
        maxLife: 0.26,
        gravity: 160,
        kind: 'spark',
        rot: 0,
        vrot: 0,
      });
    }
  }

  private spawnExplosion(x: number, y: number, big: boolean): void {
    const count = big ? 20 : 12;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (big ? 55 : 35) + Math.random() * (big ? 145 : 95);
      const isFire = i % 2 === 0;
      this.particles.push({
        x: x + (Math.random() - 0.5) * (big ? 24 : 10),
        y: y + (Math.random() - 0.5) * (big ? 20 : 10),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (big ? 40 : 20),
        size: isFire ? (big ? 9 : 6) + Math.random() * 6 : (big ? 12 : 8) + Math.random() * 6,
        color: isFire ? (Math.random() < 0.5 ? '#fde047' : '#f97316') : '#334155',
        alpha: 1,
        life: (isFire ? 0.3 : 0.52) + Math.random() * 0.24,
        maxLife: 0.76,
        gravity: isFire ? -40 : -20,
        kind: isFire ? 'fire' : 'smoke',
        rot: Math.random() * 6,
        vrot: (Math.random() - 0.5) * 6,
      });
    }
    for (let i = 0; i < (big ? 8 : 4); i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 200,
        vy: -110 - Math.random() * 140,
        size: 3 + Math.random() * 3,
        color: i % 2 === 0 ? '#ef4444' : '#94a3b8',
        alpha: 1,
        life: 0.65,
        maxLife: 0.65,
        gravity: 460,
        kind: 'debris',
        rot: Math.random() * 6,
        vrot: 10,
      });
    }
  }

  private spawnWaterSplash(x: number, y: number): void {
    for (let i = 0; i < 12; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y,
        vx: (Math.random() - 0.5) * 90,
        vy: -90 - Math.random() * 120,
        size: 3 + Math.random() * 4,
        color: i % 2 === 0 ? '#e0f2fe' : '#38bdf8',
        alpha: 0.9,
        life: 0.45 + Math.random() * 0.2,
        maxLife: 0.65,
        gravity: 390,
        kind: 'splash',
        rot: 0,
        vrot: 0,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      p.alpha = Math.min(1, p.life / (p.maxLife * 0.45));
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
    }
  }

  private rectsOverlap(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  getSnapshot(): GameSnapshot {
    const core = this.bossParts.find((p) => p.id === 'core');
    return {
      phase: this.phase,
      time: this.time,
      camX: this.camX,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      score: this.score,
      highScore: this.meta.highScore,
      loop: this.loop,
      bestLoop: this.meta.bestLoop,
      kills: this.kills,
      konamiActive: this.konamiActive,
      stageClearTimer: this.stageClearTimer,
      bannerText: this.bannerText,
      bannerTimer: this.bannerTimer,
      bossActive: this.bossActive,
      bossHpRatio: core ? Math.max(0, core.hp / core.maxHp) : 0,
      player: this.player,
      platforms: this.platforms,
      bridge: this.bridge,
      waterZones: this.waterZones,
      waterfalls: this.waterfalls,
      palms: this.palms,
      enemies: this.enemies,
      bossParts: this.bossParts,
      bossWallX: BOSS_WALL_X,
      capsules: this.capsules,
      bullets: this.bullets,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      flashWhite: this.flashWhite,
    };
  }
}
