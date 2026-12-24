import { SoundEngine } from './audio';
import {
  type AmbientMote,
  type Animal,
  type AnimalKind,
  BEAST_POWERS,
  type BossHudInfo,
  type CoconutProjectile,
  FINISH_X,
  type FloatingText,
  type FluteWave,
  type GamePhase,
  type HudSnapshot,
  type InputState,
  type Particle,
  type PebbleProjectile,
  type Player,
  type PowerCooldowns,
  type RunStats,
  type ShockwaveRing,
  type SpiritOrb,
  type TidalWave,
  type VenomProjectile,
  WORLD,
  getBiomeForMilestone,
  milestoneToX,
  xToMilestone,
} from './types';
import { type GeneratedWorld, generateWorld, resetWorldDynamicState } from './world';

const STORAGE_BEST_SCORE = 'jungle_yatra_best_score_v1';
const STORAGE_BEST_TIME = 'jungle_yatra_best_time_v1';

interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
}

export class JungleYatraEngine {
  public readonly sound = new SoundEngine();
  public world: GeneratedWorld;
  public phase: GamePhase = 'title';
  public player: Player;
  public cooldowns: PowerCooldowns = { dash: 0, shield: 0, flute: 0, gulli: 0 };
  public coconuts: CoconutProjectile[] = [];
  public pebbles: PebbleProjectile[] = [];
  public venomBolts: VenomProjectile[] = [];
  public tidalWaves: TidalWave[] = [];
  public shockRings: ShockwaveRing[] = [];
  public spiritOrbs: SpiritOrb[] = [];
  public fluteWaves: FluteWave[] = [];
  public particles: Particle[] = [];
  public popups: FloatingText[] = [];
  public motes: AmbientMote[] = [];

  public cameraX = 0;
  public cameraY = -140;
  public viewW = 1280;
  public viewH = 720;
  public time = 0;
  public shakeTimer = 0;
  public shakeAmp = 0;
  public hitStopTimer = 0;
  public unlockedSpirits: AnimalKind[] = [];
  public diceRollingText: string | null = null;
  public failReason = '';

  public stats: RunStats = {
    elapsedSec: 0,
    score: 0,
    bestScore: 0,
    bestTimeSec: null,
    furthestMilestone: 1,
    currentMilestone: 1,
    marigolds: 0,
    laddersClimbed: 0,
    diceRolled: 0,
    highestRoll: 0,
    animalsAvoidedOrBeaten: 0,
    animalsDefeated: 0,
    bossesDefeated: 0,
    beastPowersUsed: 0,
    timesKnockedBack: 0,
    hitsTaken: 0,
  };

  private activeBiomeId = 'village';
  private zoneBanner: { name: string; hindi: string; milestone: number } | null = null;
  private zoneBannerTimer = 0;
  private hudEmitTimer = 0;
  private stepParticleTimer = 0;
  private readonly callbacks: EngineCallbacks;
  private bestScore = 0;
  private bestTimeSec: number | null = null;
  private scoredAnimals = new Set<number>();

  constructor(callbacks: EngineCallbacks) {
    this.callbacks = callbacks;
    this.loadRecords();
    this.world = generateWorld();
    this.player = this.createPlayer();
    this.initMotes();
    this.stats.bestScore = this.bestScore;
    this.stats.bestTimeSec = this.bestTimeSec;
    this.cameraX = this.player.x;
  }

  private loadRecords(): void {
    try {
      const s = localStorage.getItem(STORAGE_BEST_SCORE);
      const t = localStorage.getItem(STORAGE_BEST_TIME);
      if (s) this.bestScore = Math.max(0, Number(s) || 0);
      if (t) {
        const val = Number(t);
        if (Number.isFinite(val) && val > 0) this.bestTimeSec = val;
      }
    } catch {
      // ignore storage errors
    }
  }

  private saveRecords(won: boolean): void {
    try {
      if (this.stats.score > this.bestScore) {
        this.bestScore = this.stats.score;
        localStorage.setItem(STORAGE_BEST_SCORE, String(this.bestScore));
      }
      if (won && (this.bestTimeSec === null || this.stats.elapsedSec < this.bestTimeSec)) {
        this.bestTimeSec = Math.round(this.stats.elapsedSec * 10) / 10;
        localStorage.setItem(STORAGE_BEST_TIME, String(this.bestTimeSec));
      }
    } catch {
      // ignore storage errors
    }
    this.stats.bestScore = this.bestScore;
    this.stats.bestTimeSec = this.bestTimeSec;
  }

  private createPlayer(): Player {
    const startX = WORLD.startX + 40;
    const scarf = Array.from({ length: 6 }, (_, i) => ({ x: startX - i * 8, y: -38 }));
    return {
      x: startX,
      y: 0,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      jumpsLeft: 2,
      crouching: false,
      dashTimer: 0,
      diceBoostTimer: 0,
      diceBoostTargetX: startX,
      shieldTimer: 0,
      flutePoseTimer: 0,
      gulliPoseTimer: 0,
      invulnTimer: 0,
      knockbackTimer: 0,
      ladderActive: null,
      ladderT: 0,
      ladderFromX: startX,
      ladderFromY: 0,
      vineSwing: null,
      pounceTimer: 0,
      slamActive: false,
      beastPower: null,
      beastCooldown: 0,
      squashX: 1,
      squashY: 1,
      runCycle: 0,
      scarf,
      hearts: WORLD.maxHearts,
      maxHearts: WORLD.maxHearts,
    };
  }

  private initMotes(): void {
    this.motes = Array.from({ length: 34 }, () => ({
      x: Math.random() * 1600 - 200,
      y: -Math.random() * 440 + 40,
      r: 1.5 + Math.random() * 2.8,
      speed: 14 + Math.random() * 24,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  public resize(w: number, h: number): void {
    this.viewW = Math.max(320, w);
    this.viewH = Math.max(240, h);
  }

  public startRun(): void {
    this.sound.unlock();
    resetWorldDynamicState(this.world);
    this.player = this.createPlayer();
    this.cooldowns = { dash: 0, shield: 0, flute: 0, gulli: 0 };
    this.coconuts = [];
    this.pebbles = [];
    this.venomBolts = [];
    this.tidalWaves = [];
    this.shockRings = [];
    this.spiritOrbs = [];
    this.fluteWaves = [];
    this.particles = [];
    this.popups = [];
    this.scoredAnimals.clear();
    this.unlockedSpirits = [];
    this.shakeTimer = 0;
    this.hitStopTimer = 0;
    this.diceRollingText = null;
    this.failReason = '';
    this.activeBiomeId = 'village';
    this.zoneBanner = { name: 'Village Edge', hindi: 'गाँव की पगडंडी', milestone: 1 };
    this.zoneBannerTimer = 2.6;
    this.stats = {
      elapsedSec: 0,
      score: 0,
      bestScore: this.bestScore,
      bestTimeSec: this.bestTimeSec,
      furthestMilestone: 1,
      currentMilestone: 1,
      marigolds: 0,
      laddersClimbed: 0,
      diceRolled: 0,
      highestRoll: 0,
      animalsAvoidedOrBeaten: 0,
      animalsDefeated: 0,
      bossesDefeated: 0,
      beastPowersUsed: 0,
      timesKnockedBack: 0,
      hitsTaken: 0,
    };
    this.phase = 'playing';
    this.cameraX = this.player.x + Math.min(200, this.viewW * 0.16);
    this.spawnBurst(this.player.x, this.player.y - 26, '#fbbf24', 12, 'star');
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

  public returnToTitle(): void {
    this.phase = 'title';
    resetWorldDynamicState(this.world);
    this.player = this.createPlayer();
    this.coconuts = [];
    this.pebbles = [];
    this.venomBolts = [];
    this.tidalWaves = [];
    this.shockRings = [];
    this.spiritOrbs = [];
    this.fluteWaves = [];
    this.particles = [];
    this.popups = [];
    this.unlockedSpirits = [];
    this.diceRollingText = null;
    this.emitHud();
  }

  public toggleMute(): void {
    this.sound.toggleMute();
    this.emitHud();
  }

  public selectBeastPower(kind: AnimalKind): void {
    if (!this.unlockedSpirits.includes(kind)) return;
    const meta = BEAST_POWERS[kind];
    this.player.beastPower = {
      kind,
      charges: meta.maxCharges,
      maxCharges: meta.maxCharges,
      permanent: true,
    };
    this.player.beastCooldown = 0;
    this.sound.pickup(false);
    this.emitHud();
  }

  public cycleBeastPower(): void {
    if (this.unlockedSpirits.length < 2) return;
    const curIdx = this.player.beastPower
      ? this.unlockedSpirits.indexOf(this.player.beastPower.kind)
      : -1;
    const nextKind = this.unlockedSpirits[(curIdx + 1) % this.unlockedSpirits.length];
    this.selectBeastPower(nextKind);
  }

  private nextBossSealX(fromX: number): number | null {
    let best: number | null = null;
    for (const a of this.world.animals) {
      if (!a.isBoss || a.defeated || !a.gateX) continue;
      if (a.gateX > fromX - 24) {
        if (best === null || a.gateX < best) best = a.gateX;
      }
    }
    return best;
  }

  public isOverRiverGap(x: number): { x: number; w: number } | null {
    for (const g of this.world.riverGaps) {
      if (x > g.x + 8 && x < g.x + g.w - 8) return g;
    }
    return null;
  }

  private addShake(amp: number, duration: number): void {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private addPopup(x: number, y: number, text: string, color: string, scale = 1): void {
    this.popups.push({ x, y, vy: -78, text, color, scale, life: 1.05, maxLife: 1.05 });
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    shape: Particle['shape'] = 'circle',
    speed = 180,
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
      const sp = speed * (0.45 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 40,
        size: 3 + Math.random() * 4.5,
        color,
        alpha: 1,
        life: 0.45 + Math.random() * 0.4,
        maxLife: 0.85,
        gravity: shape === 'note' ? -60 : 420,
        shape,
      });
    }
  }

  public step(rawDt: number, input: InputState): void {
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.time += dt;

    // Gentle living world motion on title screen
    if (this.phase === 'title') {
      this.cameraX = WORLD.startX + 260 + Math.sin(this.time * 0.28) * 140;
      this.updateScarf(dt);
      this.updateParticles(dt);
      return;
    }

    if (this.phase !== 'playing') {
      this.updateParticles(dt);
      this.updatePopups(dt);
      return;
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      this.updateShake(dt);
      return;
    }

    this.stats.elapsedSec += dt;
    this.updateShake(dt);

    // Cooldowns
    this.cooldowns.dash = Math.max(0, this.cooldowns.dash - dt);
    this.cooldowns.shield = Math.max(0, this.cooldowns.shield - dt);
    this.cooldowns.flute = Math.max(0, this.cooldowns.flute - dt);
    this.cooldowns.gulli = Math.max(0, this.cooldowns.gulli - dt);

    if (this.zoneBannerTimer > 0) {
      this.zoneBannerTimer -= dt;
      if (this.zoneBannerTimer <= 0) this.zoneBanner = null;
    }

    this.updatePlayer(dt, input);
    this.updateLadders(dt);
    this.updateShrines(dt);
    this.updatePickups();
    this.updateAnimals(dt);
    this.updateProjectiles(dt);
    this.updateBeastEntities(dt);
    this.updateFluteWaves(dt);
    this.updateParticles(dt);
    this.updatePopups(dt);
    this.updateScarf(dt);

    // Track milestone progress
    const curM = xToMilestone(this.player.x);
    this.stats.currentMilestone = Math.floor(curM);
    if (this.stats.currentMilestone > this.stats.furthestMilestone) {
      const gained = this.stats.currentMilestone - this.stats.furthestMilestone;
      this.stats.furthestMilestone = this.stats.currentMilestone;
      this.stats.score += gained * 15;
    }

    // Zone transition banner
    const biome = getBiomeForMilestone(curM);
    if (biome.id !== this.activeBiomeId) {
      this.activeBiomeId = biome.id;
      this.zoneBanner = { name: biome.name, hindi: biome.hindi, milestone: biome.startMilestone };
      this.zoneBannerTimer = 2.8;
      this.addPopup(this.player.x, this.player.y - 105, biome.name, biome.accent, 1.25);
      this.sound.pickup(true);
    }

    // Check Victory (reached Shrine 100!)
    if (this.player.x >= FINISH_X - 18) {
      this.player.x = FINISH_X;
      this.stats.currentMilestone = 100;
      this.stats.furthestMilestone = 100;
      const timeBonus = Math.max(0, Math.round((240 - this.stats.elapsedSec) * 6));
      const heartBonus = this.player.hearts * 150;
      this.stats.score += 1000 + timeBonus + heartBonus;
      this.saveRecords(true);
      this.phase = 'victory';
      this.sound.victory();
      this.spawnBurst(FINISH_X, -90, '#fbbf24', 28, 'star', 260);
      this.spawnBurst(FINISH_X, -110, '#34d399', 20, 'leaf', 220);
      this.spawnBurst(FINISH_X, -120, '#fb7185', 20, 'star', 240);
      this.emitHud();
      return;
    }

    // Smooth look-ahead camera
    const lookAhead = this.player.facing === 1 ? Math.min(220, this.viewW * 0.18) : -40;
    const targetCamX = Math.max(WORLD.startX + 40, Math.min(FINISH_X - 60, this.player.x + lookAhead));
    this.cameraX += (targetCamX - this.cameraX) * Math.min(1, dt * 6.5);

    const targetCamY = Math.min(-115, this.player.y * 0.35 - 125);
    this.cameraY += (targetCamY - this.cameraY) * Math.min(1, dt * 4.5);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateShake(dt: number): void {
    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      if (this.shakeTimer <= 0) this.shakeAmp = 0;
    }
  }

  private updatePlayer(dt: number, input: InputState): void {
    const p = this.player;
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.shieldTimer = Math.max(0, p.shieldTimer - dt);
    p.flutePoseTimer = Math.max(0, p.flutePoseTimer - dt);
    p.gulliPoseTimer = Math.max(0, p.gulliPoseTimer - dt);
    p.beastCooldown = Math.max(0, p.beastCooldown - dt);

    // Relax squash & stretch smoothly
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

    // Swinging on a Monkey Spirit Vine!
    if (p.vineSwing) {
      const vs = p.vineSwing;
      vs.timer += dt;
      // Pendulum physics driving cleanly forward
      const angAccel = (-18.5 * Math.sin(vs.angle)) * dt;
      vs.angVel += angAccel;
      vs.angle += vs.angVel * dt;
      p.x = vs.anchorX + Math.sin(vs.angle) * vs.length;
      p.y = vs.anchorY + Math.cos(vs.angle) * vs.length;
      p.facing = vs.facing;
      p.vx = Math.cos(vs.angle) * vs.angVel * vs.length;
      p.vy = -Math.sin(vs.angle) * vs.angVel * vs.length;
      p.invulnTimer = Math.max(p.invulnTimer, 0.25);

      if (Math.random() < 0.45) {
        this.particles.push({
          x: p.x,
          y: p.y - 24,
          vx: -vs.facing * 40,
          vy: 15,
          size: 3.5,
          color: '#86efac',
          alpha: 0.85,
          life: 0.3,
          maxLife: 0.3,
          gravity: 140,
          shape: 'leaf',
        });
      }

      const releaseEarly = input.jumpPressed && vs.timer > 0.14;
      const reachedEnd = (vs.facing === 1 && vs.angle > 0.92) || (vs.facing === -1 && vs.angle < -0.92) || vs.timer > 0.88;
      if (releaseEarly || reachedEnd) {
        p.vineSwing = null;
        p.vx = vs.facing * 470;
        p.vy = -510;
        p.jumpsLeft = 1;
        p.invulnTimer = Math.max(p.invulnTimer, 0.4);
        this.sound.jump(true);
        this.spawnBurst(p.x, p.y - 20, '#86efac', 9, 'leaf', 140);
      }
      return;
    }

    // Riding a shortcut ladder!
    if (p.ladderActive) {
      p.ladderT += dt * 1.15;
      const t = Math.min(1, p.ladderT);
      const ease = 1 - Math.pow(1 - t, 2.2);
      const arc = Math.sin(t * Math.PI) * 165;
      p.x = p.ladderFromX + (p.ladderActive.endX - p.ladderFromX) * ease;
      p.y = p.ladderFromY + (p.ladderActive.endY - p.ladderFromY) * ease - arc;
      p.vx = 0;
      p.vy = 0;
      p.facing = 1;
      if (Math.random() < 0.7) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 18,
          y: p.y - 24,
          vx: -30 - Math.random() * 50,
          vy: 20 + Math.random() * 40,
          size: 4 + Math.random() * 3,
          color: p.ladderActive.kind === 'tortoise' ? '#38bdf8' : '#fde047',
          alpha: 0.95,
          life: 0.45,
          maxLife: 0.45,
          gravity: 120,
          shape: 'star',
        });
      }
      if (t >= 1) {
        const gained = Math.round(p.ladderActive.toMilestone - p.ladderActive.fromMilestone);
        p.ladderActive = null;
        p.vy = -180;
        p.jumpsLeft = 2;
        p.invulnTimer = Math.max(p.invulnTimer, 0.9);
        this.addPopup(p.x, p.y - 84, `SHORTCUT +${gained}!`, '#fde047', 1.3);
        this.spawnBurst(p.x, p.y - 24, '#34d399', 14, 'leaf', 210);
      }
      return;
    }

    // Lucky Dice Sprint boost!
    if (p.diceBoostTimer > 0) {
      p.diceBoostTimer -= dt;
      p.facing = 1;
      p.vx = WORLD.diceBoostSpeed;
      p.x = Math.min(FINISH_X, p.x + p.vx * dt);
      p.vy = Math.sin(this.time * 16) * 20;
      p.y = Math.min(0, p.y);
      if (p.y > -2) p.y = 0;
      p.runCycle += dt * 22;
      if (Math.random() < 0.85) {
        this.particles.push({
          x: p.x - 16,
          y: p.y - 16 - Math.random() * 30,
          vx: -120 - Math.random() * 100,
          vy: (Math.random() - 0.5) * 70,
          size: 4.5 + Math.random() * 4,
          color: Math.random() < 0.5 ? '#fde047' : '#38bdf8',
          alpha: 1,
          life: 0.35,
          maxLife: 0.35,
          gravity: 0,
          shape: 'star',
        });
      }
      if (p.x >= p.diceBoostTargetX || p.diceBoostTimer <= 0) {
        p.diceBoostTimer = 0;
        p.invulnTimer = Math.max(p.invulnTimer, 0.8);
      }
      return;
    }

    // Power activations!
    if (input.shieldPressed && this.cooldowns.shield <= 0) {
      this.activateShield();
    }
    if (input.flutePressed && this.cooldowns.flute <= 0) {
      this.activateFlute();
    }
    if (input.gulliPressed && this.cooldowns.gulli <= 0) {
      this.activateGulli();
    }
    if (input.dashPressed && this.cooldowns.dash <= 0 && p.knockbackTimer <= 0) {
      this.activateDash();
    }
    if (input.beastPressed && p.beastPower && p.beastCooldown <= 0 && p.knockbackTimer <= 0) {
      this.activateBeastPower();
    }

    // Tiger Apex Pounce active movement!
    if (p.pounceTimer > 0) {
      p.pounceTimer -= dt;
      p.invulnTimer = Math.max(p.invulnTimer, 0.25);
      p.x += p.vx * dt;
      p.vy += 1250 * dt;
      p.y += p.vy * dt;
      if (p.y >= 0 && !this.isOverRiverGap(p.x)) {
        p.y = 0;
        p.vy = 0;
        p.onGround = true;
      }
      if (Math.random() < 0.85) {
        this.particles.push({
          x: p.x - p.facing * 12,
          y: p.y - 22 - Math.random() * 20,
          vx: -p.facing * 120,
          vy: (Math.random() - 0.5) * 60,
          size: 4.5 + Math.random() * 3.5,
          color: Math.random() < 0.5 ? '#fb923c' : '#fde047',
          alpha: 0.95,
          life: 0.28,
          maxLife: 0.28,
          gravity: 0,
          shape: 'star',
        });
      }
      // Slash any animal in our pounce arc!
      for (const a of this.world.animals) {
        if (a.defeated) continue;
        if (Math.hypot(p.x - a.x, p.y - 28 - (a.y - a.h * 0.5)) < Math.max(a.w, a.h) * 0.65 + 24) {
          this.damageAnimal(a, 3, p.x, p.y - 28, 'POUNCED!');
        }
      }
      if (p.pounceTimer <= 0) p.vx *= 0.55;
      p.x = Math.max(WORLD.startX - 40, Math.min(FINISH_X + 20, p.x));
      return;
    }

    // Knockback lock
    if (p.knockbackTimer > 0) {
      p.knockbackTimer -= dt;
      p.x += p.vx * dt;
      p.vx *= Math.pow(0.25, dt);
    } else if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = WORLD.dashSpeed;
      p.facing = 1;
      p.vy = 0;
      p.x += p.vx * dt;
      if (Math.random() < 0.85) {
        this.particles.push({
          x: p.x - 14,
          y: p.y - 14 - Math.random() * 34,
          vx: -140 - Math.random() * 90,
          vy: (Math.random() - 0.5) * 40,
          size: 4 + Math.random() * 3,
          color: '#e0f2fe',
          alpha: 0.9,
          life: 0.25,
          maxLife: 0.25,
          gravity: 0,
          shape: 'circle',
        });
      }
    } else {
      // Standard left-right movement
      const move = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      p.crouching = input.down && p.onGround;
      const speedMult = p.beastPower?.kind === 'tiger' ? 1.18 : 1;
      const maxSpeed = (p.crouching ? WORLD.runSpeed * 0.45 : WORLD.runSpeed) * speedMult;
      const targetVx = move * maxSpeed;
      const accel = p.onGround ? 18 : 11;
      p.vx += (targetVx - p.vx) * Math.min(1, dt * accel);
      if (move !== 0) p.facing = move > 0 ? 1 : -1;
      p.x += p.vx * dt;
      if (Math.abs(p.vx) > 25 && p.onGround) {
        p.runCycle += dt * (Math.abs(p.vx) / 26);
        this.stepParticleTimer += dt;
        if (this.stepParticleTimer > 0.2) {
          this.stepParticleTimer = 0;
          this.particles.push({
            x: p.x - p.facing * 8,
            y: p.y - 2,
            vx: -p.facing * (35 + Math.random() * 35),
            vy: -25 - Math.random() * 25,
            size: 3.5 + Math.random() * 2.5,
            color: '#d6c198',
            alpha: 0.6,
            life: 0.28,
            maxLife: 0.28,
            gravity: 160,
            shape: 'circle',
          });
        }
      }
    }

    // Clamp world horizontal bounds (and respect undefeated Stage Boss Seal!)
    const sealX = this.nextBossSealX(p.x);
    const maxWorldX = sealX !== null ? sealX - 18 : FINISH_X + 20;
    p.x = Math.max(WORLD.startX - 40, Math.min(maxWorldX, p.x));

    // Jump buffering & coyote time
    if (p.onGround) {
      p.coyoteTimer = WORLD.coyoteTime;
      p.jumpsLeft = 2;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (input.jumpPressed) {
      p.jumpBufferTimer = WORLD.jumpBufferTime;
    } else {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    if (p.jumpBufferTimer > 0 && p.knockbackTimer <= 0 && p.dashTimer <= 0) {
      const jumpMult = p.beastPower?.kind === 'monkey' ? 1.16 : 1;
      if (p.coyoteTimer > 0) {
        p.vy = WORLD.jumpVel * jumpMult;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.jumpsLeft = 1;
        p.squashX = 0.78;
        p.squashY = 1.24;
        this.sound.jump(false);
        this.spawnBurst(p.x, p.y - 2, '#f5e6c8', 6, 'circle', 90);
      } else if (p.jumpsLeft > 0) {
        // Super Leap (Double Jump)!
        p.vy = WORLD.doubleJumpVel * jumpMult;
        p.jumpBufferTimer = 0;
        p.jumpsLeft -= 1;
        p.squashX = 0.74;
        p.squashY = 1.28;
        this.sound.jump(true);
        this.spawnBurst(p.x, p.y - 4, '#fde047', 9, 'star', 130);
        this.particles.push({
          x: p.x,
          y: p.y - 2,
          vx: 0,
          vy: 0,
          size: 10,
          color: '#fde047',
          alpha: 0.95,
          life: 0.3,
          maxLife: 0.3,
          gravity: 0,
          shape: 'ring',
        });
      }
    }

    // Variable jump height cut
    if (!input.jumpHeld && p.vy < -260 && p.dashTimer <= 0) {
      p.vy *= Math.pow(0.28, dt);
    }

    // Vertical physics + one-way platform landing
    const prevY = p.y;
    if (p.dashTimer <= 0) {
      p.vy += WORLD.gravity * dt;
      p.y += p.vy * dt;
    }

    const wasOnGround = p.onGround;
    p.onGround = false;

    // Drop through one-way platforms if holding down and pressing jump, or check landing
    if (p.vy >= 0) {
      for (const plat of this.world.platforms) {
        if (p.x + 12 >= plat.x && p.x - 12 <= plat.x + plat.w) {
          if (prevY <= plat.y + 8 && p.y >= plat.y) {
            p.y = plat.y;
            p.vy = 0;
            p.onGround = true;
            break;
          }
        }
      }
    }

    // Ground collision (or Croc Spirit Water Walk across river gaps!)
    if (!p.onGround && p.vy >= 0) {
      const gap = this.isOverRiverGap(p.x);
      const canWaterWalk = p.beastPower?.kind === 'croc';
      if ((!gap || canWaterWalk) && prevY <= WORLD.groundY + 10 && p.y >= WORLD.groundY) {
        p.y = WORLD.groundY;
        p.vy = 0;
        p.onGround = true;
        if (gap && canWaterWalk && Math.abs(p.vx) > 25 && Math.random() < 0.45) {
          this.particles.push({
            x: p.x - p.facing * 8,
            y: 2,
            vx: -p.facing * 45,
            vy: -35,
            size: 3.8,
            color: '#67e8f9',
            alpha: 0.85,
            life: 0.28,
            maxLife: 0.28,
            gravity: 160,
            shape: 'circle',
          });
        }
      }
    }

    if (!wasOnGround && p.onGround) {
      p.squashX = 1.24;
      p.squashY = 0.78;
      if (p.slamActive) {
        p.slamActive = false;
        this.triggerGroundSlamImpact();
      } else {
        this.sound.land();
      }
    }

    // Fell into a monsoon river gap!
    if (p.y > 145) {
      this.spawnBurst(p.x, 20, '#bae6fd', 18, 'circle', 220);
      this.sound.hurt();
      const gap = this.isOverRiverGap(p.x);
      const respawnX = gap ? gap.x - 36 : Math.max(WORLD.startX + 40, p.x - 120);
      p.x = respawnX;
      p.y = -32;
      p.vy = -120;
      p.vx = 0;
      this.applyDamage(0, 'SPLASH!', '#38bdf8');
    }
  }

  private activateDash(): void {
    this.player.dashTimer = WORLD.dashDuration;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, WORLD.dashDuration + 0.14);
    this.cooldowns.dash = WORLD.dashCooldown;
    this.player.squashX = 1.32;
    this.player.squashY = 0.74;
    this.sound.dash();
    this.addShake(4, 0.12);
    this.addPopup(this.player.x, this.player.y - 68, 'VAYU DASH!', '#bae6fd', 0.95);
    this.spawnBurst(this.player.x, this.player.y - 26, '#38bdf8', 10, 'circle', 160);
  }

  private activateShield(): void {
    this.player.shieldTimer = WORLD.shieldDuration;
    this.cooldowns.shield = WORLD.shieldCooldown;
    this.sound.shield();
    this.addPopup(this.player.x, this.player.y - 72, 'KAVACH!', '#fde047', 1.0);
    this.spawnBurst(this.player.x, this.player.y - 28, '#fde047', 14, 'star', 160);
  }

  private activateFlute(): void {
    this.cooldowns.flute = WORLD.fluteCooldown;
    this.player.flutePoseTimer = 0.9;
    this.sound.flute();
    this.fluteWaves.push({
      x: this.player.x,
      y: this.player.y - 36,
      r: 20,
      maxR: WORLD.fluteRadius,
      alpha: 0.95,
    });
    this.addPopup(this.player.x, this.player.y - 78, 'BANSURI ♪', '#67e8f9', 1.05);
    this.spawnBurst(this.player.x + 12, this.player.y - 44, '#a5f3fc', 8, 'note', 120);

    // Put nearby animals to sleep!
    let charmed = 0;
    for (const a of this.world.animals) {
      const dx = a.x - this.player.x;
      const dy = a.y - this.player.y;
      if (Math.hypot(dx, dy) <= WORLD.fluteRadius) {
        if (a.state !== 'sleep') {
          charmed += 1;
          this.scoreAnimalOnce(a, 75);
        }
        a.state = 'sleep';
        a.stateTimer = WORLD.fluteDuration;
        a.vx = 0;
        this.spawnBurst(a.x, a.y - a.h * 0.6, '#67e8f9', 7, 'note', 100);
      }
    }
    if (charmed > 0) {
      this.addPopup(this.player.x + 40, this.player.y - 102, `CHARMED ×${charmed}`, '#a5f3fc', 1.0);
    }
  }

  private activateGulli(): void {
    this.cooldowns.gulli = WORLD.gulliCooldown;
    this.player.gulliPoseTimer = 0.25;
    this.sound.gulli();
    const dir = this.player.facing;
    const startX = this.player.x + dir * 20;
    const startY = this.player.y - 38;
    let vx = dir * WORLD.gulliSpeed;
    let vy = -135;

    // Gentle auto-aim toward the closest living animal in front (makes overhead monkeys super fun to hit!)
    let bestTarget: Animal | null = null;
    let bestDist = 470;
    for (const a of this.world.animals) {
      if (a.defeated) continue;
      const dx = (a.x - startX) * dir;
      if (dx < 16 || dx > 470) continue;
      const dist = Math.hypot(a.x - startX, a.y - a.h * 0.5 - startY);
      if (dist < bestDist) {
        bestDist = dist;
        bestTarget = a;
      }
    }
    if (bestTarget) {
      const tx = bestTarget.x;
      const ty = bestTarget.y - bestTarget.h * 0.55;
      const flight = Math.max(0.14, Math.hypot(tx - startX, ty - startY) / WORLD.gulliSpeed);
      vx = (tx - startX) / flight;
      vy = (ty - startY - 0.5 * 420 * flight * flight) / flight;
      const mag = Math.hypot(vx, vy) || 1;
      vx = (vx / mag) * WORLD.gulliSpeed;
      vy = (vy / mag) * WORLD.gulliSpeed;
    }

    this.pebbles.push({
      x: startX,
      y: startY,
      vx,
      vy,
      r: 6.5,
      life: 1.0,
      alive: true,
    });
    this.spawnBurst(startX + dir * 2, startY, '#fcd34d', 4, 'circle', 90);
  }

  private activateBeastPower(): void {
    const p = this.player;
    if (!p.beastPower) return;
    const kind = p.beastPower.kind;
    const isPerm = Boolean(p.beastPower.permanent);
    if (!isPerm) p.beastPower.charges -= 1;
    this.stats.beastPowersUsed += 1;

    if (kind === 'monkey') {
      const anchorX = p.x + p.facing * 155;
      const anchorY = Math.min(-210, p.y - 195);
      const length = Math.max(125, Math.min(245, Math.hypot(p.x - anchorX, p.y - 36 - anchorY)));
      const angle = Math.atan2(p.x - anchorX, p.y - 36 - anchorY);
      p.vineSwing = {
        anchorX,
        anchorY,
        length,
        angle,
        angVel: p.facing * 3.1,
        timer: 0,
        facing: p.facing,
      };
      p.beastCooldown = isPerm ? 2.4 : 0.55;
      p.onGround = false;
      this.sound.vineSwing();
      this.addPopup(p.x, p.y - 78, 'VINE SWING!', '#fde68a', 1.05);
    } else if (kind === 'cobra') {
      p.beastCooldown = isPerm ? 1.5 : 0.4;
      const dir = p.facing;
      this.venomBolts.push({
        x: p.x + dir * 22,
        y: p.y - 34,
        vx: dir * 880,
        vy: 0,
        r: 9,
        life: 0.9,
        alive: true,
      });
      this.sound.venomSpit();
      this.addPopup(p.x, p.y - 74, 'VENOM SPIT!', '#86efac', 1.0);
      this.spawnBurst(p.x + dir * 26, p.y - 34, '#4ade80', 8, 'circle', 130);
    } else if (kind === 'croc') {
      p.beastCooldown = isPerm ? 2.1 : 0.55;
      const dir = p.facing;
      this.tidalWaves.push({
        x: p.x + dir * 26,
        y: p.y - 18,
        vx: dir * 560,
        dir,
        r: 34,
        life: 0.72,
        maxLife: 0.72,
        hitIds: [],
      });
      this.sound.tidalSnap();
      this.addShake(5, 0.14);
      this.addPopup(p.x, p.y - 74, 'TIDAL SNAP!', '#67e8f9', 1.05);
      this.spawnBurst(p.x + dir * 24, p.y - 18, '#38bdf8', 12, 'circle', 170);
    } else if (kind === 'bhalu') {
      p.beastCooldown = isPerm ? 2.8 : 0.7;
      p.slamActive = true;
      p.invulnTimer = Math.max(p.invulnTimer, 0.8);
      if (p.onGround) {
        p.vy = -280;
        p.onGround = false;
      } else {
        p.vy = Math.max(p.vy, 760);
      }
      this.addPopup(p.x, p.y - 78, 'GROUND SLAM!', '#fcd34d', 1.1);
    } else if (kind === 'tiger') {
      p.beastCooldown = isPerm ? 2.4 : 0.65;
      p.pounceTimer = 0.42;
      p.invulnTimer = Math.max(p.invulnTimer, 0.55);
      p.vx = p.facing * 690;
      p.vy = -340;
      p.onGround = false;
      p.squashX = 1.3;
      p.squashY = 0.76;
      this.sound.tigerPounce();
      this.addShake(6, 0.16);
      this.addPopup(p.x, p.y - 78, 'APEX POUNCE!', '#fdba74', 1.15);
      this.spawnBurst(p.x, p.y - 24, '#fb923c', 12, 'star', 200);
    }

    if (p.beastPower && !p.beastPower.permanent && p.beastPower.charges <= 0) {
      if (this.unlockedSpirits.length > 0) {
        const fallback = this.unlockedSpirits[this.unlockedSpirits.length - 1];
        const meta = BEAST_POWERS[fallback];
        p.beastPower = { kind: fallback, charges: meta.maxCharges, maxCharges: meta.maxCharges, permanent: true };
      } else {
        p.beastPower = null;
      }
    }
    this.emitHud();
  }

  private triggerGroundSlamImpact(): void {
    const p = this.player;
    this.sound.groundSlam();
    this.addShake(11, 0.28);
    this.hitStopTimer = 0.05;
    this.shockRings.push({ x: p.x, y: p.y - 4, r: 22, maxR: 290, color: '#fbbf24', alpha: 0.95 });
    this.shockRings.push({ x: p.x, y: p.y - 4, r: 10, maxR: 210, color: '#fb923c', alpha: 0.9 });
    this.spawnBurst(p.x, p.y - 6, '#fcd34d', 20, 'circle', 240);

    for (const a of this.world.animals) {
      if (a.defeated) continue;
      if (Math.hypot(a.x - p.x, a.y - p.y) <= 290) {
        this.damageAnimal(a, 3, p.x, p.y, 'CRUSHED!');
      }
    }
    for (const c of this.coconuts) {
      if (c.alive && Math.hypot(c.x - p.x, c.y - p.y) <= 290) {
        c.alive = false;
        this.spawnBurst(c.x, c.y, '#92400e', 6, 'circle', 110);
      }
    }
  }

  private damageAnimal(a: Animal, amount: number, hitX: number, hitY: number, word = 'BONKED!'): void {
    if (a.defeated) return;
    // Sleeping regular animals take instant KO; sleeping Stage Bosses take double damage!
    const effective = a.state === 'sleep' ? (a.isBoss ? amount * 2 : a.hp) : amount;
    a.hp = Math.max(0, a.hp - effective);
    a.hitFlash = 0.28;
    a.vx = 0;

    if (a.hp <= 0) {
      a.defeated = true;
      this.stats.animalsDefeated += 1;
      const meta = BEAST_POWERS[a.kind];
      if (a.isBoss) {
        this.stats.bossesDefeated += 1;
        this.scoreAnimalOnce(a, 650);
        this.player.hearts = Math.min(this.player.maxHearts, this.player.hearts + 1);
        this.sound.bossDefeat();
        this.sound.sealBreak();
        this.addShake(13, 0.38);
        this.hitStopTimer = 0.08;
        this.addPopup(a.x, a.y - a.h - 40, `👑 ${a.bossName?.toUpperCase()} DEFEATED!`, '#fde047', 1.45);
        this.spawnBurst(a.x, a.y - a.h * 0.5, '#fde047', 30, 'star', 290);
        this.spawnBurst(a.x, a.y - a.h * 0.5, meta.color, 26, 'star', 250);
        if (a.gateX) {
          this.spawnBurst(a.gateX, -110, '#67e8f9', 22, 'star', 260);
          this.addPopup(a.gateX, -150, 'SEAL BROKEN →', '#67e8f9', 1.25);
        }
      } else {
        this.scoreAnimalOnce(a, 180);
        this.sound.animalDefeat();
        this.addShake(6, 0.14);
        this.hitStopTimer = 0.04;
        this.addPopup(a.x, a.y - a.h - 24, `${meta.icon} DEFEATED!`, meta.accent, 1.15);
        this.spawnBurst(a.x, a.y - a.h * 0.5, meta.color, 18, 'star', 220);
      }

      // Launch magnetized Beast Spirit Orb right into the player!
      this.spiritOrbs.push({
        x: a.x,
        y: a.y - a.h * 0.5,
        vx: (Math.random() - 0.5) * 90,
        vy: a.isBoss ? -310 : -240,
        kind: a.kind,
        life: 6.0,
      });
      if (a.isBoss && !this.unlockedSpirits.includes(a.kind)) {
        this.unlockedSpirits.push(a.kind);
      }
      this.emitHud();
    } else {
      a.state = 'stunned';
      a.stateTimer = a.isBoss ? 1.0 : 2.6;
      this.sound.bonk();
      this.addShake(a.isBoss ? 5 : 3.5, 0.09);
      this.addPopup(a.x, a.y - a.h - 20, a.isBoss ? `${word} (${a.hp}/${a.maxHp})` : word, '#fcd34d', 0.95);
      this.spawnBurst(hitX, hitY, '#fde047', 9, 'star', 150);
    }
  }

  private scoreAnimalOnce(a: Animal, pts: number): void {
    if (this.scoredAnimals.has(a.id)) return;
    this.scoredAnimals.add(a.id);
    this.stats.animalsAvoidedOrBeaten += 1;
    this.stats.score += pts;
  }

  private updateLadders(dt: number): void {
    const p = this.player;
    for (const l of this.world.ladders) {
      l.pulsePhase += dt * 3;
      if (l.used || p.ladderActive || p.diceBoostTimer > 0) continue;
      const dist = Math.hypot(p.x - l.startX, p.y - l.startY);
      if (dist < 56) {
        l.used = true;
        p.ladderActive = l;
        p.ladderT = 0;
        p.ladderFromX = p.x;
        p.ladderFromY = p.y;
        p.invulnTimer = Math.max(p.invulnTimer, 1.4);
        this.stats.laddersClimbed += 1;
        this.stats.score += 250;
        this.sound.ladder();
        const label = l.kind === 'tortoise' ? 'TORTOISE LIFT!' : l.kind === 'lotus' ? 'LOTUS LAUNCH!' : 'LADDER UP!';
        this.addPopup(l.startX, l.startY - 76, label, '#34d399', 1.15);
        this.spawnBurst(l.startX, l.startY - 20, '#34d399', 14, 'leaf', 180);
      }
    }
  }

  private updateShrines(dt: number): void {
    const p = this.player;
    let rollingBanner: string | null = null;

    for (const s of this.world.shrines) {
      s.glowTimer += dt * 2.5;
      if (s.rolling) {
        s.rollTimer -= dt;
        const tick = Math.floor(s.rollTimer * 12);
        if (tick !== Math.floor((s.rollTimer + dt) * 12)) {
          s.displayFace = ((s.displayFace) % 6) + 1;
          this.sound.diceTick(s.displayFace);
        }
        rollingBanner = `Rolling Dice... ${s.displayFace}`;
        if (s.rollTimer <= 0) {
          s.rolling = false;
          s.displayFace = s.finalFace;
          const jumpMilestones = Math.max(2, Math.round(s.finalFace * 1.45));
          const rawTarget = Math.min(FINISH_X - 40, p.x + jumpMilestones * WORLD.milestonePx);
          const sealX = this.nextBossSealX(p.x);
          p.diceBoostTargetX = sealX !== null ? Math.min(rawTarget, sealX - 180) : rawTarget;
          p.diceBoostTimer = 1.65;
          p.invulnTimer = Math.max(p.invulnTimer, 2.0);
          this.stats.diceRolled += 1;
          this.stats.highestRoll = Math.max(this.stats.highestRoll, s.finalFace);
          this.stats.score += s.finalFace * 60;
          this.sound.diceBoost(s.finalFace);
          this.addShake(6, 0.22);
          this.addPopup(s.x, s.y - 125, `ROLLED ${s.finalFace}! +${jumpMilestones}`, '#fde047', 1.4);
          this.spawnBurst(s.x, s.y - 54, '#fde047', 22, 'star', 250);
        }
      } else if (!s.used && Math.hypot(p.x - s.x, p.y - s.y) < 58 && !p.ladderActive) {
        s.used = true;
        s.rolling = true;
        s.rollTimer = 0.72;
        s.finalFace = Math.floor(Math.random() * 6) + 1;
        this.addPopup(s.x, s.y - 108, 'LUCKY DIE!', '#fef08a', 1.1);
      }
    }

    this.diceRollingText = rollingBanner;
  }

  private updatePickups(): void {
    const p = this.player;
    const pyCenter = p.y - (p.crouching ? 18 : 30);
    for (const item of this.world.pickups) {
      if (item.collected) continue;
      if (Math.hypot(p.x - item.x, pyCenter - item.y) < 38) {
        item.collected = true;
        if (item.kind === 'marigold') {
          this.stats.marigolds += 1;
          this.stats.score += 40;
          // Marigolds gently speed up Dash cooldown!
          this.cooldowns.dash = Math.max(0, this.cooldowns.dash - 0.35);
          this.sound.pickup(false);
          this.spawnBurst(item.x, item.y, '#fbbf24', 6, 'star', 100);
        } else if (item.kind === 'mango') {
          const healed = p.hearts < p.maxHearts;
          p.hearts = Math.min(p.maxHearts, p.hearts + 1);
          this.stats.score += 120;
          this.sound.pickup(true);
          this.addPopup(item.x, item.y - 24, healed ? '+1 HEART!' : 'GOLDEN MANGO +120', '#fb923c', 1.1);
          this.spawnBurst(item.x, item.y, '#fb923c', 12, 'star', 150);
        } else if (item.kind === 'shieldCharm') {
          this.cooldowns.shield = 0;
          p.shieldTimer = WORLD.shieldDuration;
          this.stats.score += 100;
          this.sound.shield();
          this.addPopup(item.x, item.y - 26, 'KAVACH CHARM!', '#fde047', 1.1);
          this.spawnBurst(item.x, item.y, '#fde047', 12, 'star', 160);
        } else if (item.kind === 'fluteCharm') {
          this.cooldowns.flute = 0;
          this.stats.score += 100;
          this.sound.pickup(true);
          this.addPopup(item.x, item.y - 26, 'BANSURI READY!', '#67e8f9', 1.1);
          this.spawnBurst(item.x, item.y, '#67e8f9', 12, 'note', 140);
        }
      }
    }
  }

  private updateAnimals(dt: number): void {
    const p = this.player;
    const pTop = p.y - (p.crouching ? WORLD.playerCrouchH : WORLD.playerH);
    const pLeft = p.x - WORLD.playerW * 0.42;
    const pRight = p.x + WORLD.playerW * 0.42;

    for (const a of this.world.animals) {
      if (a.defeated) continue;
      a.animTime += dt;
      a.hitFlash = Math.max(0, a.hitFlash - dt);
      a.attackCooldown = Math.max(0, a.attackCooldown - dt);

      const dxToP = p.x - a.x;
      const distX = Math.abs(dxToP);

      // Award dodge bonus when player cleanly passes an awake animal
      if (p.x > a.x + 120 && !this.scoredAnimals.has(a.id) && p.knockbackTimer <= 0) {
        this.scoreAnimalOnce(a, 50);
      }

      if (a.state === 'sleep' || a.state === 'stunned') {
        a.stateTimer -= dt;
        a.vx = 0;
        if (a.stateTimer <= 0) {
          a.state = 'patrol';
          a.stateTimer = 0.6;
          a.hasDealtHit = false;
        }
        continue;
      }

      if (distX > 880) continue; // sleep offscreen

      // Behavior by kind
      if (a.kind === 'cobra') {
        if (a.state === 'patrol') {
          a.x = a.homeX + Math.sin(a.animTime * 1.6) * 34;
          a.facing = dxToP >= 0 ? 1 : -1;
          if (distX < 250 && a.attackCooldown <= 0 && Math.abs(p.y - a.y) < 120) {
            a.state = 'alert';
            a.stateTimer = 0.48;
            a.hasDealtHit = false;
            this.sound.animalAlert();
          }
        } else if (a.state === 'alert') {
          a.facing = dxToP >= 0 ? 1 : -1;
          a.stateTimer -= dt;
          if (a.stateTimer <= 0) {
            a.state = 'attack';
            a.stateTimer = 0.38;
            a.vx = a.facing * 310;
          }
        } else if (a.state === 'attack') {
          a.x += a.vx * dt;
          a.stateTimer -= dt;
          if (a.stateTimer <= 0) {
            a.state = 'recover';
            a.stateTimer = 0.65;
            a.attackCooldown = 1.6;
          }
        } else if (a.state === 'recover') {
          a.x += (a.homeX - a.x) * Math.min(1, dt * 3);
          a.stateTimer -= dt;
          if (a.stateTimer <= 0) a.state = 'patrol';
        }
      } else if (a.kind === 'monkey') {
        a.facing = dxToP >= 0 ? 1 : -1;
        a.y = a.homeY + Math.sin(a.animTime * 2.5) * 6;
        if (a.state === 'patrol') {
          if (distX < 390 && a.attackCooldown <= 0) {
            a.state = 'alert';
            a.stateTimer = 0.52;
          }
        } else if (a.state === 'alert') {
          a.stateTimer -= dt;
          if (a.stateTimer <= 0) {
            // Throw spinning coconut toward player!
            const flight = 0.68;
            const targetX = p.x + p.vx * 0.25;
            const vx = Math.max(-360, Math.min(360, (targetX - a.x) / flight));
            this.coconuts.push({
              x: a.x,
              y: a.y + 18,
              vx,
              vy: -90,
              r: 11,
              rot: 0,
              alive: true,
            });
            a.state = 'recover';
            a.stateTimer = 0.6;
            a.attackCooldown = 2.1;
          }
        } else if (a.state === 'recover') {
          a.stateTimer -= dt;
          if (a.stateTimer <= 0) a.state = 'patrol';
        }
      } else if (a.kind === 'croc') {
        if (a.state === 'patrol') {
          a.y = a.homeY + 14 + Math.sin(a.animTime * 2.2) * 5;
          a.x = a.homeX + Math.sin(a.animTime * 0.9) * 34;
          a.facing = dxToP >= 0 ? 1 : -1;
          if (distX < 180 && a.attackCooldown <= 0) {
            a.state = 'alert';
            a.stateTimer = 0.45;
            a.hasDealtHit = false;
            this.sound.animalAlert();
          }
        } else if (a.state === 'alert') {
          a.stateTimer -= dt;
          a.y = a.homeY + 8;
          if (a.stateTimer <= 0) {
            a.state = 'attack';
            a.stateTimer = 0.42;
            a.vy = -420;
            this.spawnBurst(a.x, 8, '#bae6fd', 8, 'circle', 130);
          }
        } else if (a.state === 'attack') {
          a.vy += 1200 * dt;
          a.y += a.vy * dt;
          a.stateTimer -= dt;
          if (a.y >= a.homeY + 12) {
            a.y = a.homeY + 12;
            a.vy = 0;
            a.state = 'recover';
            a.stateTimer = 0.7;
            a.attackCooldown = 1.65;
          }
        } else if (a.state === 'recover') {
          a.stateTimer -= dt;
          if (a.stateTimer <= 0) a.state = 'patrol';
        }
      } else if (a.kind === 'bhalu') {
        if (a.state === 'patrol') {
          a.x = a.homeX + Math.sin(a.animTime * 1.1) * 48;
          a.facing = dxToP >= 0 ? 1 : -1;
          if (distX < 360 && a.attackCooldown <= 0 && Math.abs(p.y - a.y) < 120) {
            a.state = 'alert';
            a.stateTimer = 0.58;
            a.hasDealtHit = false;
            this.sound.animalAlert();
          }
        } else if (a.state === 'alert') {
          a.facing = dxToP >= 0 ? 1 : -1;
          a.stateTimer -= dt;
          if (a.stateTimer <= 0) {
            a.state = 'attack';
            a.stateTimer = 0.85;
            a.vx = a.facing * 350;
          }
        } else if (a.state === 'attack') {
          a.x += a.vx * dt;
          a.stateTimer -= dt;
          if (a.stateTimer <= 0 || Math.abs(a.x - a.homeX) > 290) {
            a.state = 'recover';
            a.stateTimer = 0.9;
            a.attackCooldown = 2.0;
          }
        } else if (a.state === 'recover') {
          a.x += (a.homeX - a.x) * Math.min(1, dt * 2.5);
          a.stateTimer -= dt;
          if (a.stateTimer <= 0) a.state = 'patrol';
        }
      } else if (a.kind === 'tiger') {
        if (a.state === 'patrol') {
          a.x = a.homeX + Math.sin(a.animTime * 1.8) * 58;
          a.facing = dxToP >= 0 ? 1 : -1;
          if (distX < 380 && a.attackCooldown <= 0 && Math.abs(p.y - a.y) < 160) {
            a.state = 'alert';
            a.stateTimer = 0.45;
            a.hasDealtHit = false;
            this.sound.animalAlert();
          }
        } else if (a.state === 'alert') {
          a.facing = dxToP >= 0 ? 1 : -1;
          a.stateTimer -= dt;
          if (a.stateTimer <= 0) {
            a.state = 'attack';
            a.stateTimer = 0.65;
            a.vx = a.facing * 430;
            a.vy = -340;
          }
        } else if (a.state === 'attack') {
          a.x += a.vx * dt;
          a.vy += 1200 * dt;
          a.y += a.vy * dt;
          if (a.y >= 0) {
            a.y = 0;
            a.vy = 0;
            a.state = 'recover';
            a.stateTimer = 0.65;
            a.attackCooldown = 1.65;
          }
        } else if (a.state === 'recover') {
          a.x += (a.homeX - a.x) * Math.min(1, dt * 2.8);
          a.stateTimer -= dt;
          if (a.stateTimer <= 0) a.state = 'patrol';
        }
      }

      // Collision check with player (only when animal is awake and active)
      if (p.ladderActive || p.diceBoostTimer > 0 || p.pounceTimer > 0 || p.vineSwing) continue;
      const aLeft = a.x - a.w * 0.4;
      const aRight = a.x + a.w * 0.4;
      const aTop = a.y - a.h * 0.85;
      const aBot = a.y - 2;
      if (pRight > aLeft && pLeft < aRight && p.y > aTop && pTop < aBot) {
        // Stomp from above = bounce & deal 2 dmg!
        const isStomp = p.vy > 80 && p.y < a.y - a.h * 0.35;
        if (isStomp) {
          p.vy = -510;
          p.jumpsLeft = 1;
          p.invulnTimer = Math.max(p.invulnTimer, 0.35);
          p.squashX = 1.25;
          p.squashY = 0.78;
          this.sound.stomp();
          this.damageAnimal(a, 2, a.x, aTop, 'STOMP!');
          continue;
        }
        if (p.shieldTimer > 0) {
          // Kavach Shield blocks & stuns the animal!
          p.shieldTimer = 0;
          p.invulnTimer = Math.max(p.invulnTimer, 0.75);
          this.damageAnimal(a, 1, a.x, a.y - a.h * 0.5, 'BLOCKED!');
          this.sound.shieldBlock();
        } else if (p.dashTimer <= 0 && p.invulnTimer <= 0 && !a.hasDealtHit) {
          a.hasDealtHit = true;
          const labelMap: Record<Animal['kind'], string> = {
            cobra: 'HISSS!',
            monkey: 'BONK!',
            croc: 'SNAP!',
            bhalu: 'CHARGE!',
            tiger: 'POUNCE!',
          };
          this.applyDamage(a.knockbackMilestones, labelMap[a.kind], '#fb7185');
        }
      }
    }
  }

  private applyDamage(knockbackMilestones: number, word: string, color: string): void {
    const p = this.player;
    p.hearts = Math.max(0, p.hearts - 1);
    p.invulnTimer = 1.65;
    p.knockbackTimer = 0.38;
    p.vx = -310;
    p.vy = -290;
    this.stats.hitsTaken += 1;
    this.sound.hurt();
    this.addShake(9, 0.25);
    this.hitStopTimer = 0.055;
    this.spawnBurst(p.x, p.y - 26, '#fb7185', 14, 'star', 190);

    if (knockbackMilestones > 0) {
      const kbReduced = p.beastPower?.kind === 'bhalu' ? Math.max(1, Math.ceil(knockbackMilestones / 2)) : knockbackMilestones;
      this.stats.timesKnockedBack += 1;
      const curM = xToMilestone(p.x);
      const targetM = Math.max(1, curM - kbReduced);
      let safeX = milestoneToX(targetM);
      // Avoid dropping player directly inside a river gap!
      const gap = this.isOverRiverGap(safeX);
      if (gap) safeX = gap.x - 42;
      p.x = safeX;
      p.y = -22;
      this.addPopup(p.x + 28, p.y - 76, `${word} -${kbReduced}`, color, 1.25);
    } else {
      this.addPopup(p.x, p.y - 76, word, color, 1.2);
    }

    if (p.hearts <= 0) {
      this.failReason = `Stopped at Milestone ${Math.floor(xToMilestone(p.x))} — ${word}`;
      this.saveRecords(false);
      this.phase = 'gameover';
      this.sound.gameover();
      this.emitHud();
    }
  }

  private updateProjectiles(dt: number): void {
    const p = this.player;
    const pTop = p.y - (p.crouching ? WORLD.playerCrouchH : WORLD.playerH);

    // Monkey coconuts
    for (const c of this.coconuts) {
      if (!c.alive) continue;
      c.vy += 880 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += dt * 9;
      if (c.y > 40) {
        c.alive = false;
        this.spawnBurst(c.x, 0, '#92400e', 6, 'circle', 90);
        continue;
      }
      // Hit player?
      if (!p.ladderActive && p.diceBoostTimer <= 0 && Math.hypot(c.x - p.x, c.y - (pTop + (p.y - pTop) * 0.5)) < c.r + 18) {
        c.alive = false;
        if (p.shieldTimer > 0) {
          p.shieldTimer = 0;
          this.sound.shieldBlock();
          this.addPopup(c.x, c.y - 20, 'DEFLECT!', '#fde047', 1.0);
          this.spawnBurst(c.x, c.y, '#fde047', 10, 'star', 160);
        } else if (p.dashTimer <= 0 && p.invulnTimer <= 0) {
          this.applyDamage(3, 'COCONUT!', '#fb923c');
        }
      }
    }
    this.coconuts = this.coconuts.filter((c) => c.alive);

    // Player Gulli pebbles
    for (const pb of this.pebbles) {
      if (!pb.alive) continue;
      pb.life -= dt;
      pb.vy += 420 * dt;
      pb.x += pb.vx * dt;
      pb.y += pb.vy * dt;
      if (pb.life <= 0 || pb.y > 40) {
        pb.alive = false;
        continue;
      }
      // Knock coconuts mid-air!
      for (const c of this.coconuts) {
        if (c.alive && Math.hypot(pb.x - c.x, pb.y - c.y) < c.r + pb.r + 8) {
          c.alive = false;
          pb.alive = false;
          this.stats.score += 60;
          this.sound.bonk();
          this.addPopup(c.x, c.y - 16, 'SMASH +60', '#fde047', 0.9);
          this.spawnBurst(c.x, c.y, '#92400e', 9, 'circle', 130);
          break;
        }
      }
      if (!pb.alive) continue;
      // Bonk & damage animals!
      for (const a of this.world.animals) {
        if (a.defeated) continue;
        const ay = a.y - a.h * 0.5;
        if (Math.hypot(pb.x - a.x, pb.y - ay) < Math.max(a.w, a.h) * 0.56 + 6) {
          pb.alive = false;
          this.damageAnimal(a, 1, pb.x, pb.y, 'BONKED!');
          break;
        }
      }
    }
    this.pebbles = this.pebbles.filter((pb) => pb.alive);
  }

  private updateBeastEntities(dt: number): void {
    const p = this.player;
    const py = p.y - 30;

    // Magnetized Beast Spirit Orbs fly smoothly into the player!
    for (const orb of this.spiritOrbs) {
      orb.life -= dt;
      const dx = p.x - orb.x;
      const dy = py - orb.y;
      const dist = Math.hypot(dx, dy) || 1;
      orb.vx += (dx / dist) * 1450 * dt;
      orb.vy += (dy / dist) * 1450 * dt;
      orb.vx *= Math.pow(0.25, dt);
      orb.vy *= Math.pow(0.25, dt);
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;

      if (dist < 32 || orb.life <= 0) {
        orb.life = 0;
        const meta = BEAST_POWERS[orb.kind];
        const isUnlocked = this.unlockedSpirits.includes(orb.kind);
        p.beastPower = {
          kind: orb.kind,
          charges: meta.maxCharges,
          maxCharges: meta.maxCharges,
          permanent: isUnlocked,
        };
        p.beastCooldown = 0;
        this.sound.absorbSpirit();
        this.addPopup(
          p.x,
          p.y - 98,
          isUnlocked ? `${meta.icon} ${meta.moveName.toUpperCase()} UNLOCKED ∞!` : `${meta.icon} ${meta.moveName.toUpperCase()}!`,
          meta.accent,
          isUnlocked ? 1.35 : 1.25,
        );
        this.spawnBurst(p.x, p.y - 30, meta.color, 18, 'star', 210);
        this.emitHud();
      }
    }
    this.spiritOrbs = this.spiritOrbs.filter((o) => o.life > 0);

    // Cobra Venom Spit bolts (straight piercing!)
    for (const vb of this.venomBolts) {
      if (!vb.alive) continue;
      vb.life -= dt;
      vb.x += vb.vx * dt;
      if (vb.life <= 0) {
        vb.alive = false;
        continue;
      }
      for (const c of this.coconuts) {
        if (c.alive && Math.hypot(vb.x - c.x, vb.y - c.y) < c.r + vb.r + 6) {
          c.alive = false;
          this.spawnBurst(c.x, c.y, '#4ade80', 8, 'circle', 120);
        }
      }
      for (const a of this.world.animals) {
        if (a.defeated) continue;
        if (Math.hypot(vb.x - a.x, vb.y - (a.y - a.h * 0.5)) < Math.max(a.w, a.h) * 0.55 + vb.r) {
          vb.alive = false;
          this.damageAnimal(a, 2, vb.x, vb.y, 'VENOM!');
          break;
        }
      }
    }
    this.venomBolts = this.venomBolts.filter((v) => v.alive);

    // Croc Tidal Snap Waves
    for (const tw of this.tidalWaves) {
      tw.life -= dt;
      tw.x += tw.vx * dt;
      for (const c of this.coconuts) {
        if (c.alive && Math.hypot(tw.x - c.x, tw.y - c.y) < c.r + tw.r) {
          c.alive = false;
          this.spawnBurst(c.x, c.y, '#38bdf8', 7, 'circle', 110);
        }
      }
      for (const a of this.world.animals) {
        if (a.defeated || tw.hitIds.includes(a.id)) continue;
        if (Math.hypot(tw.x - a.x, tw.y - (a.y - a.h * 0.5)) < Math.max(a.w, a.h) * 0.6 + tw.r * 0.8) {
          tw.hitIds.push(a.id);
          this.damageAnimal(a, 2, a.x, a.y - a.h * 0.5, 'SNAPPED!');
        }
      }
    }
    this.tidalWaves = this.tidalWaves.filter((t) => t.life > 0);

    // Bhalu Ground Slam Shockwave Rings
    for (const sr of this.shockRings) {
      sr.r += dt * 520;
      sr.alpha = Math.max(0, 1 - sr.r / sr.maxR);
    }
    this.shockRings = this.shockRings.filter((sr) => sr.r < sr.maxR);
  }

  private updateFluteWaves(dt: number): void {
    for (const w of this.fluteWaves) {
      w.r += dt * 490;
      w.alpha = Math.max(0, 1 - w.r / w.maxR);
    }
    this.fluteWaves = this.fluteWaves.filter((w) => w.r < w.maxR);
  }

  private updateParticles(dt: number): void {
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.shape === 'ring') {
        pt.size += dt * 110;
      }
      pt.alpha = Math.max(0, pt.life / pt.maxLife);
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
  }

  private updatePopups(dt: number): void {
    for (const pp of this.popups) {
      pp.life -= dt;
      pp.y += pp.vy * dt;
      pp.vy *= Math.pow(0.25, dt);
    }
    this.popups = this.popups.filter((pp) => pp.life > 0);
  }

  private updateScarf(dt: number): void {
    const p = this.player;
    const anchorX = p.x - p.facing * 8;
    const anchorY = p.y - (p.crouching ? 24 : 40);
    p.scarf[0].x = anchorX;
    p.scarf[0].y = anchorY;
    for (let i = 1; i < p.scarf.length; i++) {
      const prev = p.scarf[i - 1];
      const cur = p.scarf[i];
      cur.x -= p.facing * 90 * dt;
      cur.y += Math.sin(this.time * 9 + i * 0.9) * 38 * dt;
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const dist = Math.hypot(dx, dy) || 1;
      const seg = 8;
      if (dist > seg) {
        cur.x = prev.x + (dx / dist) * seg;
        cur.y = prev.y + (dy / dist) * seg;
      }
    }
  }

  public emitHud(): void {
    const m = xToMilestone(this.player.x);
    const biome = getBiomeForMilestone(m);
    let activeBoss: BossHudInfo | null = null;
    for (const a of this.world.animals) {
      if (!a.isBoss || a.defeated) continue;
      if (Math.abs(this.player.x - a.x) < 680) {
        activeBoss = {
          name: a.bossName || 'Guardian',
          hindi: a.bossHindi || '',
          kind: a.kind,
          stage: a.bossStage || 1,
          hp: a.hp,
          maxHp: a.maxHp,
          rewardMove: BEAST_POWERS[a.kind].moveName,
        };
        break;
      }
    }
    this.callbacks.onHudUpdate({
      phase: this.phase,
      milestone: Math.floor(m),
      furthestMilestone: this.stats.furthestMilestone,
      biomeName: biome.name,
      biomeHindi: biome.hindi,
      hearts: this.player.hearts,
      maxHearts: this.player.maxHearts,
      score: this.stats.score,
      bestScore: this.bestScore,
      elapsedSec: this.stats.elapsedSec,
      bestTimeSec: this.bestTimeSec,
      marigolds: this.stats.marigolds,
      muted: this.sound.muted,
      cooldowns: { ...this.cooldowns },
      shieldActive: this.player.shieldTimer > 0,
      dashActive: this.player.dashTimer > 0 || this.player.diceBoostTimer > 0,
      beastPower: this.player.beastPower ? { ...this.player.beastPower } : null,
      beastCooldown: this.player.beastCooldown,
      unlockedSpirits: [...this.unlockedSpirits],
      activeBoss,
      diceRollingText: this.diceRollingText,
      zoneBanner: this.zoneBanner,
      stats: { ...this.stats },
      failReason: this.failReason,
    });
  }
}
