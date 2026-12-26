import * as THREE from 'three';
import { SoundEngine } from './audio';
import { createAutoRig, createSkyDome, createTrafficCar, type AutoRig } from './models';
import { ParticlePool } from './particles';
import type { GamePhase, HudSnapshot, StuntEvent, ZoneTheme } from './types';
import { WORLD, ZONES } from './types';
import { WorldGenerator } from './world';

export interface InputState {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpQueued: number; // buffer timer
  boost: boolean;
}

interface TrafficCar {
  mesh: THREE.Group;
  offsetX: number;
  laneZ: number;
  speed: number;
}

export class AutoParkourGame {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sky: ReturnType<typeof createSkyDome>;
  private sunMesh: THREE.Mesh;
  private hemi: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private fog: THREE.Fog;
  private auto: AutoRig;
  private world: WorldGenerator;
  private particles: ParticlePool;
  private sound = new SoundEngine();

  private skylineGroup: THREE.Group;
  private trafficCars: TrafficCar[] = [];
  private roadMesh: THREE.Mesh;

  private phase: GamePhase = 'title';
  private rafId = 0;
  private lastTime = 0;
  private paused = false;
  private elapsed = 0;

  // Player physics state
  private x = 2;
  private y = 0;
  private vx = 16;
  private vy = 0;
  private angle = 0;
  private angularVel = 0;
  private grounded = true;
  private onRamp = false;
  private coyoteTimer = 0;
  private squash = 0;
  private airTime = 0;
  private airRotationAccum = 0;
  private airFlipsDone = 0;
  private wheelSpin = 0;
  private windshieldClothTimer = 0;
  private shake = 0;

  // Score / progression
  private score = 0;
  private best = 0;
  private distance = 0;
  private boost = 100;
  private combo = 1;
  private comboTimer = 0;
  private flipsTotal = 0;
  private clotheslinesTotal = 0;
  private chaiTotal = 0;
  private tanksTotal = 0;
  private isNewBest = false;
  private deathReason = '';
  private currentZone: ZoneTheme = ZONES[0];
  private hudEmitAccum = 0;
  private exhaustAccum = 0;

  private input: InputState = {
    left: false,
    right: false,
    jumpHeld: false,
    jumpQueued: 0,
    boost: false,
  };

  constructor(
    private container: HTMLElement,
    private onHud: (snap: HudSnapshot) => void,
    private onStunt: (ev: StuntEvent) => void
  ) {
    this.best = this.loadBest();

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.Fog(ZONES[0].fog, ZONES[0].fogNear, ZONES[0].fogFar);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(46, container.clientWidth / Math.max(1, container.clientHeight), 0.5, 320);
    this.camera.position.set(10, 6, 26);

    // Sunset sky dome & glowing low sun disc
    this.sky = createSkyDome();
    this.scene.add(this.sky.mesh);

    this.sunMesh = new THREE.Mesh(
      new THREE.CircleGeometry(15, 28),
      new THREE.MeshBasicMaterial({ color: ZONES[0].sunColor, transparent: true, opacity: ZONES[0].sunOpacity, fog: false })
    );
    this.scene.add(this.sunMesh);

    // Lighting
    this.hemi = new THREE.HemisphereLight(ZONES[0].hemiSky, ZONES[0].hemiGround, 0.9);
    this.scene.add(this.hemi);

    this.keyLight = new THREE.DirectionalLight(ZONES[0].keyColor, ZONES[0].keyIntensity);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.left = -28;
    this.keyLight.shadow.camera.right = 34;
    this.keyLight.shadow.camera.top = 26;
    this.keyLight.shadow.camera.bottom = -20;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 95;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    // Background skyline silhouettes + canyon road with rush-hour traffic
    this.skylineGroup = this.buildSkylineBackdrop();
    this.scene.add(this.skylineGroup);

    this.roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(340, 26),
      new THREE.MeshBasicMaterial({ color: 0x161722 })
    );
    this.roadMesh.rotation.x = -Math.PI / 2;
    this.roadMesh.position.y = WORLD.GROUND_FLOOR_Y;
    this.scene.add(this.roadMesh);

    this.buildTraffic();

    // Auto rickshaw rig + drop shadow
    this.auto = createAutoRig();
    this.scene.add(this.auto.root);
    this.scene.add(this.auto.shadow);

    // World & Particles
    this.world = new WorldGenerator(this.scene);
    this.particles = new ParticlePool(this.scene, 150);

    this.resetWorldState('title');
    this.bindEvents();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private buildSkylineBackdrop(): THREE.Group {
    const group = new THREE.Group();
    const colors = [0x3b2a3f, 0x2f253c, 0x4b2f42, 0x272038];
    for (let i = 0; i < 28; i++) {
      const w = 10 + Math.random() * 14;
      const h = 24 + Math.random() * 42;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, 8),
        new THREE.MeshBasicMaterial({ color: colors[i % colors.length] })
      );
      mesh.position.set(-80 + i * 11.5, h * 0.5 - 30, -34 - (i % 3) * 14);
      group.add(mesh);

      // Tiny distant lit window dots
      for (let wIdx = 0; wIdx < 4; wIdx++) {
        const dot = new THREE.Mesh(
          new THREE.PlaneGeometry(1.1, 1.3),
          new THREE.MeshBasicMaterial({ color: Math.random() < 0.7 ? 0xffd166 : 0x7dd3fc })
        );
        dot.position.set((Math.random() - 0.5) * (w - 3), (Math.random() - 0.4) * (h - 8), 4.1);
        mesh.add(dot);
      }
    }
    return group;
  }

  private buildTraffic(): void {
    const colors = [0xfef08a, 0xef4444, 0x3b82f6, 0x22c55e, 0xf97316, 0xe2e8f0];
    for (let i = 0; i < 14; i++) {
      const mesh = createTrafficCar(colors[i % colors.length]);
      const lane = i % 2 === 0 ? -4.2 : 4.2;
      const dir = lane < 0 ? -1 : 1;
      mesh.rotation.y = dir > 0 ? 0 : Math.PI;
      const car: TrafficCar = {
        mesh,
        offsetX: -65 + i * 12,
        laneZ: lane,
        speed: dir * (7 + Math.random() * 5),
      };
      mesh.position.set(car.offsetX, WORLD.GROUND_FLOOR_Y + 0.1, car.laneZ);
      this.scene.add(mesh);
      this.trafficCars.push(car);
    }
  }

  private loadBest(): number {
    try {
      return Number(localStorage.getItem(WORLD.BEST_KEY)) || 0;
    } catch {
      return 0;
    }
  }

  private saveBest(val: number): void {
    try {
      localStorage.setItem(WORLD.BEST_KEY, String(val));
    } catch {
      // ignore storage errors
    }
  }

  private resetWorldState(phase: GamePhase): void {
    this.phase = phase;
    this.currentZone = ZONES[0];
    this.world.reset(this.currentZone);
    this.particles.clear();

    this.x = 2.0;
    this.y = 0;
    this.vx = WORLD.SPEED_START;
    this.vy = 0;
    this.angle = 0;
    this.angularVel = 0;
    this.grounded = true;
    this.onRamp = false;
    this.coyoteTimer = WORLD.COYOTE_TIME;
    this.squash = 0;
    this.airTime = 0;
    this.airRotationAccum = 0;
    this.airFlipsDone = 0;
    this.windshieldClothTimer = 0;
    this.shake = 0;

    this.score = 0;
    this.distance = 0;
    this.boost = 100;
    this.combo = 1;
    this.comboTimer = 0;
    this.flipsTotal = 0;
    this.clotheslinesTotal = 0;
    this.chaiTotal = 0;
    this.tanksTotal = 0;
    this.isNewBest = false;
    this.deathReason = '';

    this.auto.windshieldCloth.visible = false;
    this.auto.flame.visible = false;
    this.auto.flameOuter.visible = false;
    this.applyZoneThemeInstant(ZONES[0]);
    this.syncAutoTransform(0);
    this.emitHud();
  }

  private applyZoneThemeInstant(zone: ZoneTheme): void {
    this.sky.uniforms.top.value.setHex(zone.skyTop);
    this.sky.uniforms.mid.value.setHex(zone.skyMid);
    this.sky.uniforms.bottom.value.setHex(zone.skyHorizon);
    this.fog.color.setHex(zone.fog);
    this.fog.near = zone.fogNear;
    this.fog.far = zone.fogFar;
    this.hemi.color.setHex(zone.hemiSky);
    this.hemi.groundColor.setHex(zone.hemiGround);
    this.keyLight.color.setHex(zone.keyColor);
    this.keyLight.intensity = zone.keyIntensity;
    (this.sunMesh.material as THREE.MeshBasicMaterial).color.setHex(zone.sunColor);
    (this.sunMesh.material as THREE.MeshBasicMaterial).opacity = zone.sunOpacity;
  }

  private blendZoneTheme(zone: ZoneTheme, dt: number): void {
    const k = Math.min(1, dt * 1.4);
    this.sky.uniforms.top.value.lerp(new THREE.Color(zone.skyTop), k);
    this.sky.uniforms.mid.value.lerp(new THREE.Color(zone.skyMid), k);
    this.sky.uniforms.bottom.value.lerp(new THREE.Color(zone.skyHorizon), k);
    this.fog.color.lerp(new THREE.Color(zone.fog), k);
    this.fog.near += (zone.fogNear - this.fog.near) * k;
    this.fog.far += (zone.fogFar - this.fog.far) * k;
    this.hemi.color.lerp(new THREE.Color(zone.hemiSky), k);
    this.hemi.groundColor.lerp(new THREE.Color(zone.hemiGround), k);
    this.keyLight.color.lerp(new THREE.Color(zone.keyColor), k);
    this.keyLight.intensity += (zone.keyIntensity - this.keyLight.intensity) * k;
    const sunMat = this.sunMesh.material as THREE.MeshBasicMaterial;
    sunMat.color.lerp(new THREE.Color(zone.sunColor), k);
    sunMat.opacity += (zone.sunOpacity - sunMat.opacity) * k;
  }

  start(): void {
    this.paused = false;
    this.sound.unlock();
    this.resetWorldState('playing');
    this.sound.playHorn(true);
    this.onStunt({ title: 'CHALO!', detail: 'Jump · Flip · Beat Traffic', accent: 'gold' });
  }

  /** Freezes a run in progress, or continues it. */
  setPaused(paused: boolean): void {
    if (this.paused === paused || (paused && this.phase !== 'playing')) return;
    this.paused = paused;
    this.input.left = this.input.right = this.input.boost = this.input.jumpHeld = false;
    this.input.jumpQueued = 0;
    if (paused) this.sound.updateEngine(false, 0, false, false);
    else this.sound.unlock();
    this.emitHud();
  }

  honk(): void {
    this.sound.unlock();
    this.sound.playHorn(true);
    this.shake = Math.max(this.shake, 0.14);
  }

  toggleMute(): boolean {
    this.sound.unlock();
    const muted = this.sound.toggleMute();
    this.emitHud();
    return muted;
  }

  setInput(key: 'left' | 'right' | 'jump' | 'boost', down: boolean): void {
    if (key === 'left') this.input.left = down;
    if (key === 'right') this.input.right = down;
    if (key === 'boost') this.input.boost = down;
    if (key === 'jump') {
      if (down && !this.input.jumpHeld) {
        this.input.jumpQueued = WORLD.JUMP_BUFFER;
      }
      this.input.jumpHeld = down;
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    this.sound.unlock();

    if (this.paused) {
      if (e.code === 'Space' || e.code === 'Enter') this.setPaused(false);
      return;
    }
    if (this.phase === 'title' && (e.code === 'Space' || e.code === 'Enter')) {
      this.start();
      return;
    }
    if (this.phase === 'gameover' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR')) {
      this.start();
      return;
    }

    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      this.setInput('jump', true);
    } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      this.setInput('left', true);
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      this.setInput('right', true);
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyB') {
      this.setInput('boost', true);
    } else if (e.code === 'KeyH') {
      this.honk();
    } else if (e.code === 'KeyM') {
      this.toggleMute();
    } else if (e.code === 'KeyR' && this.phase === 'playing') {
      this.start();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      this.setInput('jump', false);
    } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      this.setInput('left', false);
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      this.setInput('right', false);
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyB') {
      this.setInput('boost', false);
    }
  };

  private resolveZone(): ZoneTheme {
    let chosen = ZONES[0];
    for (const z of ZONES) {
      if (this.distance >= z.startDist) chosen = z;
    }
    return chosen;
  }

  private normalizeAngle(rad: number): number {
    let a = rad;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  private addScore(points: number): void {
    this.score += Math.round(points * this.combo);
  }

  private bumpCombo(seconds = 4.2): void {
    this.combo = Math.min(8, this.combo + 1);
    this.comboTimer = seconds;
  }

  private triggerCrash(reason: string): void {
    if (this.phase !== 'playing') return;
    this.phase = 'gameover';
    this.deathReason = reason;
    this.shake = 0.72;
    this.particles.burstSparks(this.x, Math.max(this.y, WORLD.GROUND_FLOOR_Y + 2), 26, 0xfbbf24);
    this.particles.burstDust(this.x, Math.max(this.y, WORLD.GROUND_FLOOR_Y + 2), 18, 0xf87171);
    this.sound.playCrash();
    this.sound.updateEngine(false, 0, false, false);

    if (this.score > this.best) {
      this.best = this.score;
      this.isNewBest = true;
      this.saveBest(this.best);
    }
    this.emitHud();
  }

  private stepPhysics(dt: number): void {
    const prevY = this.y;

    // Zone progression & target cruise speed
    const nextZone = this.resolveZone();
    if (nextZone.id !== this.currentZone.id) {
      this.currentZone = nextZone;
      this.sound.playHorn(false);
      this.onStunt({ title: nextZone.label.toUpperCase(), detail: 'Speed Up!', accent: 'cyan' });
    }
    this.blendZoneTheme(this.currentZone, dt);

    const progress = Math.min(1, (this.distance % 500) / 480);
    const cruiseTarget = this.currentZone.baseSpeed + (this.currentZone.maxSpeed - this.currentZone.baseSpeed) * progress;
    const isBoosting = this.input.boost && this.boost > 2;

    if (isBoosting) {
      this.boost = Math.max(0, this.boost - WORLD.BOOST_DRAIN_PER_SEC * dt);
    } else {
      this.boost = Math.min(100, this.boost + WORLD.BOOST_REGEN_PER_SEC * dt);
    }

    // Horizontal throttle & gentle brake
    let targetVx = cruiseTarget + (isBoosting ? WORLD.BOOST_SPEED_BONUS : 0);
    if (this.grounded) {
      if (this.input.right) targetVx += 3.2;
      if (this.input.left) targetVx = Math.max(9.5, targetVx - 6.2);
      const accel = isBoosting ? 12 : 4.2;
      this.vx += (targetVx - this.vx) * Math.min(1, accel * dt);
    } else if (isBoosting) {
      this.vx = Math.min(targetVx, this.vx + 11 * dt);
    }

    // Combo decay
    if (this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    // Coyote & jump buffer timers
    if (this.grounded) {
      this.coyoteTimer = WORLD.COYOTE_TIME;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }
    if (this.input.jumpQueued > 0) {
      this.input.jumpQueued = Math.max(0, this.input.jumpQueued - dt);
    }

    // Execute jump if buffered + grounded/coyote
    if (this.input.jumpQueued > 0 && this.coyoteTimer > 0) {
      const rampBonus = this.onRamp ? 4.4 : 0;
      this.vy = WORLD.JUMP_SPEED + rampBonus;
      this.grounded = false;
      this.onRamp = false;
      this.coyoteTimer = 0;
      this.input.jumpQueued = 0;
      this.airTime = 0;
      this.airRotationAccum = 0;
      this.airFlipsDone = 0;
      this.angularVel = this.input.left ? 2.4 : this.input.right ? -2.2 : 0.45;
      this.squash = -0.18;
      this.particles.burstDust(this.x - 0.5, this.y, 9, 0xfde68a);
      this.sound.playJump();
    }

    // Advance position
    this.x += this.vx * dt;
    if (!this.grounded) {
      const sustain = this.input.jumpHeld && this.vy > 0 ? WORLD.JUMP_HOLD_BOOST : 0;
      this.vy -= (WORLD.GRAVITY - sustain) * dt;
      this.y += this.vy * dt;
      this.airTime += dt;

      // Mid-air flips!
      if (this.input.left) {
        this.angularVel += WORLD.FLIP_TORQUE * 2.1 * dt;
      } else if (this.input.right) {
        this.angularVel -= WORLD.FLIP_TORQUE * 2.1 * dt;
      } else {
        // Gentle auto-stabilize when player releases flip controls
        const err = this.normalizeAngle(this.angle);
        this.angularVel -= err * 4.5 * dt;
        this.angularVel *= 0.94;
      }
      this.angularVel = Math.max(-7.6, Math.min(7.6, this.angularVel));
      const dAng = this.angularVel * dt;
      this.angle += dAng;
      this.airRotationAccum += dAng;

      // Count completed 360° flips mid-air!
      const flipsNow = Math.floor(Math.abs(this.airRotationAccum + (this.airRotationAccum >= 0 ? 0.55 : -0.55)) / (Math.PI * 2));
      if (flipsNow > this.airFlipsDone) {
        const isBackflip = this.airRotationAccum > 0;
        this.airFlipsDone = flipsNow;
        this.sound.playFlipComplete();
        this.boost = Math.min(100, this.boost + 26);
        this.onStunt({
          title: isBackflip ? `BACKFLIP ×${flipsNow}!` : `FRONTFLIP ×${flipsNow}!`,
          detail: '+CNG Boost',
          accent: 'cyan',
        });
      }
    }

    // Surface collision check
    const hit = this.world.sampleSurface(this.x, this.y, prevY);
    if (hit && this.vy <= 2.4) {
      if (hit.kind === 'tank' && hit.tankIdx) {
        const tank = hit.tankIdx.b.tanks[hit.tankIdx.tankIndex];
        if (tank.bouncy && this.elapsed - tank.bouncedAt > 0.35) {
          tank.bouncedAt = this.elapsed;
          this.y = hit.y;
          this.vy = WORLD.BOUNCE_SPEED;
          this.grounded = false;
          this.onRamp = false;
          this.airTime = 0;
          this.airRotationAccum = 0;
          this.airFlipsDone = 0;
          this.tanksTotal++;
          this.boost = Math.min(100, this.boost + 22);
          this.bumpCombo();
          this.addScore(180);
          this.shake = Math.max(this.shake, 0.25);
          this.particles.burstSparks(this.x, hit.y, 16, 0x38bdf8);
          this.sound.playBounce();
          this.onStunt({ title: 'TANK BOUNCE!', detail: `+${180 * this.combo}`, accent: 'cyan' });
        } else {
          this.handleLanding(hit.y, hit.slopeAngle, false);
        }
      } else {
        this.handleLanding(hit.y, hit.slopeAngle, hit.kind === 'ramp', hit.boost);
      }
    } else if (this.grounded) {
      // Just drove off the end of a rooftop or ramp lip!
      const wasBoostRamp = this.onRamp;
      this.grounded = false;
      this.onRamp = false;
      this.airTime = 0;
      this.airRotationAccum = 0;
      this.airFlipsDone = 0;
      if (wasBoostRamp) {
        this.vy = Math.max(this.vy, Math.sin(Math.max(0.28, this.angle)) * this.vx + 4.8);
      } else {
        this.vy = Math.max(this.vy, Math.sin(this.angle) * this.vx);
      }
    }

    // Distance score ticker
    const newDist = Math.max(0, Math.floor(this.x - 2));
    if (newDist > this.distance) {
      this.score += newDist - this.distance;
      this.distance = newDist;
    }

    // Props interactions: clotheslines, crates, tokens, pigeons
    this.checkProps();

    // Fall into rush-hour street canyon
    if (this.y < WORLD.GROUND_FLOOR_Y + 1.5) {
      this.triggerCrash('Fell into rush-hour traffic!');
      return;
    }

    // Exhaust particles & CNG flames
    this.auto.flame.visible = isBoosting;
    this.auto.flameOuter.visible = isBoosting;
    if (isBoosting) {
      const flick = 0.85 + Math.random() * 0.4;
      this.auto.flame.scale.set(1, flick, 1);
      this.auto.flameOuter.scale.set(1, 0.85 + Math.random() * 0.45, 1);
    }

    this.exhaustAccum += dt;
    const emitEvery = isBoosting ? 0.028 : 0.08;
    if (this.exhaustAccum >= emitEvery) {
      this.exhaustAccum = 0;
      const cos = Math.cos(this.angle);
      const sin = Math.sin(this.angle);
      this.particles.spawn({
        x: this.x - cos * 1.9,
        y: this.y + 0.45 - sin * 1.9,
        z: 0.28,
        vx: -this.vx * 0.28 - Math.random() * 2,
        vy: 1.0 + Math.random() * 1.5,
        vz: (Math.random() - 0.5) * 1.2,
        color: isBoosting ? (Math.random() < 0.5 ? 0x38bdf8 : 0xfbbf24) : 0xe2e8f0,
        life: isBoosting ? 0.28 : 0.42,
        gravity: -2.2,
        startScale: isBoosting ? 0.9 : 0.52,
        endScale: 0.08,
      });
    }

    // Ensure world ahead
    this.world.ensureAhead(this.x, this.currentZone);
    this.sound.updateEngine(true, this.vx / 26, this.grounded, isBoosting);
  }

  private handleLanding(surfaceY: number, slopeAngle: number, isRamp: boolean, boostRamp = false): void {
    const norm = this.normalizeAngle(this.angle);

    if (!this.grounded && this.airTime > 0.28) {
      if (Math.abs(norm) > WORLD.CRASH_ANGLE) {
        this.y = surfaceY;
        this.triggerCrash('Landed upside down!');
        return;
      }

      const clean = Math.abs(norm) < WORLD.CLEAN_ANGLE;
      const impact = Math.min(1, Math.abs(this.vy) / 22);
      this.squash = Math.min(0.28, 0.08 + impact * 0.2);
      this.shake = Math.max(this.shake, 0.12 + impact * 0.22);

      if (this.airFlipsDone > 0) {
        this.flipsTotal += this.airFlipsDone;
        this.bumpCombo();
        const pts = this.airFlipsDone * 250;
        this.addScore(pts);
        this.boost = Math.min(100, this.boost + 32);
        this.vx = Math.min(this.currentZone.maxSpeed + 8, this.vx + 4.2);
        this.particles.burstSparks(this.x, surfaceY, 18, 0xfde047);
        this.sound.playLand(impact, true);
        this.onStunt({
          title: `CLEAN LANDING ×${this.combo}!`,
          detail: `+${pts * this.combo} pts`,
          accent: 'green',
        });
      } else if (clean && this.airTime > 0.95) {
        this.bumpCombo();
        this.addScore(120);
        this.boost = Math.min(100, this.boost + 14);
        this.particles.burstSparks(this.x, surfaceY, 10, 0x4ade80);
        this.sound.playLand(impact, true);
        this.onStunt({ title: 'MEGA AIR!', detail: `+${120 * this.combo}`, accent: 'gold' });
      } else {
        this.particles.burstDust(this.x, surfaceY, 9, 0xe5e7eb);
        this.sound.playLand(impact, false);
      }
    }

    this.y = surfaceY;
    this.vy = 0;
    this.grounded = true;
    this.onRamp = isRamp;
    this.angularVel = 0;
    this.angle += (slopeAngle - this.angle) * 0.45;
    this.airTime = 0;
    this.airRotationAccum = 0;
    this.airFlipsDone = 0;

    if (boostRamp) {
      this.vx = Math.max(this.vx, this.currentZone.maxSpeed + 7);
      this.boost = Math.min(100, this.boost + 18);
      this.particles.burstSparks(this.x, surfaceY, 6, 0x22d3ee);
    }
  }

  private checkProps(): void {
    // Clotheslines
    for (const cl of this.world.clotheslines) {
      if (cl.broken) continue;
      if (Math.abs(this.x - cl.x) < 1.9 && Math.abs(this.y + 1.1 - cl.y) < 2.2) {
        cl.broken = true;
        this.clotheslinesTotal++;
        this.bumpCombo();
        this.addScore(140);
        this.boost = Math.min(100, this.boost + 14);
        this.shake = Math.max(this.shake, 0.2);
        for (const m of cl.clothMeshes) m.visible = false;
        this.particles.burstLaundry(cl.x, cl.y, cl.colors);
        this.sound.playClothesline();
        // Catch a fluttering colorful shirt on the windshield briefly!
        const cMat = this.auto.windshieldCloth.material as THREE.MeshStandardMaterial;
        cMat.color.setHex(cl.colors[0] ?? 0xf43f5e);
        this.auto.windshieldCloth.visible = true;
        this.windshieldClothTimer = 2.6;
        this.onStunt({ title: 'LAUNDRY SMASH!', detail: `+${140 * this.combo}`, accent: 'rose' });
      }
    }

    // Crates & pigeons on nearby buildings
    for (const b of this.world.buildings) {
      if (b.xEnd < this.x - 10 || b.xStart > this.x + 14) continue;
      for (const crate of b.crates) {
        if (crate.broken) continue;
        if (Math.abs(this.x - crate.x) < crate.halfW + 1.4 && this.y < crate.y + crate.height && this.y + 1.9 > crate.y) {
          crate.broken = true;
          crate.mesh.visible = false;
          this.particles.burstWood(crate.x, crate.y);
          this.sound.playCrateSmash();
          this.shake = Math.max(this.shake, 0.26);
          if (!this.input.boost) {
            this.vx = Math.max(11, this.vx * 0.88);
          }
          this.addScore(60);
        }
      }
      for (const spot of b.pigeons) {
        if (!spot.triggered && this.x > spot.x - 9) {
          spot.triggered = true;
        }
      }
    }

    // Collectibles
    for (const tok of this.world.tokens) {
      if (tok.collected) continue;
      const dx = this.x - tok.x;
      const dy = this.y + 1.05 - tok.y;
      if (dx * dx + dy * dy < 3.6) {
        tok.collected = true;
        tok.mesh.visible = false;
        const isChai = tok.kind === 'chai';
        if (isChai) {
          this.chaiTotal++;
          this.boost = Math.min(100, this.boost + 12);
          this.addScore(50);
        } else {
          this.addScore(25);
        }
        this.sound.playToken(isChai);
        this.particles.burstSparks(tok.x, tok.y, 7, isChai ? 0xfbbf24 : 0xfef08a);
      }
    }
  }

  private animateProps(dt: number): void {
    // Sway clotheslines in sunset breeze
    for (const cl of this.world.clotheslines) {
      if (cl.broken) continue;
      cl.clothMeshes.forEach((m, i) => {
        m.rotation.z = Math.sin(this.elapsed * 3.4 + cl.id + i * 0.9) * 0.24;
      });
    }

    // Spin & bob tokens
    for (const tok of this.world.tokens) {
      if (tok.collected) continue;
      tok.mesh.rotation.y += dt * 3.2;
      tok.mesh.position.y = tok.baseY + Math.sin(this.elapsed * 4.2 + tok.phase) * 0.28;
    }

    // Bouncy tank lid pulse + pigeon scatter flight
    for (const b of this.world.buildings) {
      for (const tank of b.tanks) {
        const dtB = this.elapsed - tank.bouncedAt;
        if (dtB >= 0 && dtB < 0.45) {
          const s = 1 + Math.sin(dtB * 22) * 0.22 * (1 - dtB / 0.45);
          tank.lidMesh.scale.set(s, 1, s);
          tank.lidMesh.position.y = 2.16 + Math.sin(dtB * 20) * 0.16 * (1 - dtB / 0.45);
        } else {
          tank.lidMesh.scale.set(1, 1, 1);
          tank.lidMesh.position.y = 2.16;
        }
      }
      for (const spot of b.pigeons) {
        if (spot.triggered && spot.group.position.y < spot.y + 24) {
          spot.group.position.y += dt * 9.5;
          spot.group.position.x += dt * 5.2;
          spot.group.children.forEach((bird, idx) => {
            bird.rotation.z = Math.sin(this.elapsed * 22 + idx) * 0.35;
          });
        }
      }
    }

    // Move distant rush-hour traffic relative to camera
    this.roadMesh.position.x = this.x;
    for (const car of this.trafficCars) {
      car.offsetX += car.speed * dt;
      if (car.offsetX < this.x - 85) car.offsetX = this.x + 95;
      if (car.offsetX > this.x + 110) car.offsetX = this.x - 80;
      car.mesh.position.x = car.offsetX;
    }

    // Keep sky dome, sun, skyline parallax anchored around player
    this.sky.mesh.position.set(this.x, 0, 0);
    this.sunMesh.position.set(this.x + 28, 12, -145);
    this.skylineGroup.position.x = this.x * 0.82;
    this.keyLight.position.set(this.x + 18, this.y + 32, 24);
    this.keyLight.target.position.set(this.x + 4, this.y, 0);
  }

  private syncAutoTransform(dt: number): void {
    this.auto.root.position.set(this.x, this.y, WORLD.AUTO_DEPTH_Z);
    this.auto.root.rotation.z = this.angle;

    // Suspension squash/stretch bounce
    this.squash *= Math.pow(0.002, dt);
    const sy = 1 - this.squash;
    const sx = 1 + this.squash * 0.55;
    this.auto.body.scale.set(sx, sy, 1);
    this.auto.body.position.y = Math.sin(this.elapsed * (this.grounded ? 26 : 9)) * (this.grounded ? 0.025 : 0.008);

    // Wheel rotation
    if (this.phase === 'playing') {
      this.wheelSpin -= (this.vx / 0.36) * dt * (this.grounded ? 1 : 0.35);
    }
    for (const w of this.auto.wheels) {
      w.rotation.z = this.wheelSpin;
    }

    // Flapping gamchha scarf
    this.auto.scarf.forEach((seg, i) => {
      seg.position.y = 1.48 - i * 0.04 + Math.sin(this.elapsed * 16 + i * 1.1) * (0.045 + i * 0.035);
      seg.rotation.z = Math.sin(this.elapsed * 14 + i * 0.9) * 0.22;
    });

    // Caught windshield cloth timer
    if (this.windshieldClothTimer > 0) {
      this.windshieldClothTimer -= dt;
      this.auto.windshieldCloth.rotation.z = Math.sin(this.elapsed * 20) * 0.22;
      if (this.windshieldClothTimer <= 0) {
        this.auto.windshieldCloth.visible = false;
      }
    }

    // Crisp drop shadow onto nearest roof/tank/ramp directly beneath the auto
    const surfY = this.world.surfaceBelow(this.x, this.y);
    if (surfY !== null) {
      const h = Math.max(0, this.y - surfY);
      this.auto.shadow.visible = h < 16;
      this.auto.shadow.position.set(this.x, surfY + 0.05, 0);
      const scale = Math.max(0.35, 1 - h * 0.045);
      this.auto.shadow.scale.set(1.22 * scale, 0.56 * scale, 1);
      (this.auto.shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.08, 0.44 - h * 0.024);
    } else {
      this.auto.shadow.visible = false;
    }
  }

  private updateCamera(dt: number): void {
    const isTitle = this.phase === 'title';
    const heightPull = Math.max(0, this.y - 2) * 0.55;
    const speedPull = this.phase === 'playing' ? (this.vx - 15) * 0.28 : 0;
    const targetX = isTitle ? this.x + 4.5 : this.x + 7.4 + Math.min(3.5, speedPull * 0.5);
    const targetY = isTitle ? this.y + 3.4 : this.y + 4.1 + heightPull * 0.3;
    const targetZ = isTitle ? 16.5 : 22.8 + Math.min(8, heightPull + speedPull);

    const k = Math.min(1, dt * 4.5);
    this.camera.position.x += (targetX - this.camera.position.x) * k;
    this.camera.position.y += (targetY - this.camera.position.y) * k;
    this.camera.position.z += (targetZ - this.camera.position.z) * k;

    this.shake = Math.max(0, this.shake - dt * 2.2);
    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;
    this.camera.lookAt(
      (isTitle ? this.x + 2.4 : this.x + 5.8) + sx,
      (isTitle ? this.y + 1.4 : this.y + 1.65) + sy,
      0
    );
  }

  private emitHud(): void {
    this.onHud({
      phase: this.phase,
      distance: this.distance,
      score: this.score,
      best: Math.max(this.best, this.score),
      speedKmh: Math.round(this.vx * 3.1),
      boost: Math.round(this.boost),
      combo: this.combo,
      zoneLabel: this.currentZone.label,
      zoneAccent: this.currentZone.accent,
      flips: this.flipsTotal,
      clotheslines: this.clotheslinesTotal,
      chai: this.chaiTotal,
      tanks: this.tanksTotal,
      isNewBest: this.isNewBest,
      deathReason: this.deathReason,
      paused: this.paused,
      muted: this.sound.isMuted(),
      boosting: this.input.boost && this.boost > 2 && this.phase === 'playing',
      airborne: !this.grounded,
    });
  }

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    if (this.paused) return;
    this.elapsed += dt;

    if (this.phase === 'playing') {
      this.stepPhysics(dt);
    } else {
      // Gentle living title/gameover diorama animation
      this.sound.updateEngine(false, 0, false, false);
    }

    this.animateProps(dt);
    this.particles.update(dt);
    this.syncAutoTransform(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  };

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.sound.updateEngine(false, 0, false, false);
    this.renderer.dispose();
  }
}
