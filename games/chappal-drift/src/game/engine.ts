import * as THREE from 'three';
import { DriftAudio } from './audio';
import {
  createWetRoadTexture,
  createScooterModel,
  createHazardMesh,
  createFlyingChappal,
  createBalconyThrower,
  createPickupMesh,
  createBazaarBuilding,
  ScooterRig,
} from './models';

export type GameMode = 'title' | 'playing' | 'paused' | 'gameover';

export interface HudSnapshot {
  hearts: number;
  maxHearts: number;
  shield: boolean;
  score: number;
  chai: number;
  speedKmh: number;
  distance: number;
  turbo: number;
  combo: number;
  zone: string;
}

export interface GameOverSummary {
  score: number;
  distance: number;
  chai: number;
  cause: string;
  closeCalls: number;
}

export interface DriftCallbacks {
  onModeChange?: (mode: GameMode) => void;
  onHudUpdate?: (hud: HudSnapshot) => void;
  onPopup?: (text: string, color?: 'gold' | 'cyan' | 'pink') => void;
  onScreenFx?: (fx: 'hit' | 'turbo' | 'lightning' | '') => void;
  onMuteChange?: (muted: boolean) => void;
  onGameOver?: (summary: GameOverSummary) => void;
}

interface HazardEntity {
  kind: 'pothole' | 'barricade' | 'chai_stall' | 'auto';
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  mesh: THREE.Group;
  hit: boolean;
}

interface PickupEntity {
  kind: 'chai' | 'samosa' | 'umbrella';
  x: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
  phase: number;
}

interface FlyingChappalEntity {
  startX: number;
  startY: number;
  startZ: number;
  x: number;
  z: number;
  fromSide: -1 | 1;
  timer: number;
  maxTimer: number;
  mesh: THREE.Group;
  thrower: THREE.Group;
  targetRing: THREE.Mesh;
  resolved: boolean;
}

interface SprayParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface BuildingChunk {
  group: THREE.Group;
  z: number;
}

const LANE_XS = [-3.2, 0, 3.2];
const ROAD_HALF_W = 4.6;
const ROAD_LEN = 120;

const ZONES = [
  { name: 'SHAAM BAZAAR', dist: 0, sky: 0x1e2545, fog: 0x26294b, sun: 0xffd194, sunInt: 1.05 },
  { name: 'NEELI GALI', dist: 380, sky: 0x0b112b, fog: 0x111a3e, sun: 0x7dd3fc, sunInt: 0.9 },
  { name: 'TOOFAN EXPRESS', dist: 850, sky: 0x070a1c, fog: 0x0f172a, sun: 0xc4b5fd, sunInt: 0.72 },
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

// Three.js keeps GPU buffers alive until disposed, even after a mesh leaves the scene.
function disposeObject(obj: THREE.Object3D): void {
  obj.traverse((ch) => {
    const mesh = ch as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
  });
}

export class ChappalDriftEngine {
  private canvas: HTMLCanvasElement;
  private cb: DriftCallbacks;
  private audio = new DriftAudio();

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private roadTex: THREE.CanvasTexture;
  private sunLight: THREE.DirectionalLight;
  private fog: THREE.Fog;
  private scooter: ScooterRig;
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;

  private sprayGeo = new THREE.SphereGeometry(0.09, 6, 6);
  private targetGeo = new THREE.RingGeometry(0.7, 1.05, 24);

  private worldGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private buildings: BuildingChunk[] = [];
  private hazards: HazardEntity[] = [];
  private pickups: PickupEntity[] = [];
  private chappals: FlyingChappalEntity[] = [];
  private particles: SprayParticle[] = [];

  private mode: GameMode = 'title';
  private rafId = 0;
  private lastFrame = 0;
  private totalTime = 0;

  // Player state
  private px = 0;
  private pvx = 0;
  private lean = 0;
  private slipYaw = 0;
  private speed = 22;
  private baseSpeed = 22;
  private distance = 0;
  private score = 0;
  private chai = 0;
  private hearts = 3;
  private maxHearts = 3;
  private shield = false;
  private turbo = 0;
  private turboActive = false;
  private drifting = false;
  private driftHold = 0;
  private combo = 1;
  private invulnTimer = 0;
  private closeCalls = 0;
  private camShake = 0;
  private hitStop = 0;
  private zoneIndex = 0;

  // Spawners
  private hazardTimer = 1.2;
  private pickupTimer = 0.8;
  private chappalTimer = 4.6;
  private thunderTimer = 9;
  private sprayTimer = 0;

  // Input
  private keys = new Set<string>();
  private touchLeft = false;
  private touchRight = false;
  private touchDrift = false;
  private touchTurbo = false;

  constructor(canvas: HTMLCanvasElement, callbacks: DriftCallbacks) {
    this.canvas = canvas;
    this.cb = callbacks;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(ZONES[0].sky);
    this.fog = new THREE.Fog(ZONES[0].fog, 22, 82);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.2, 130);
    this.camera.position.set(0, 5.2, 9.6);

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e1b4b, 0.85);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(ZONES[0].sun, ZONES[0].sunInt);
    this.sunLight.position.set(12, 22, 10);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(this.sunLight);

    // Slick wet road surface
    this.roadTex = createWetRoadTexture();
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_HALF_W * 2 + 1.2, ROAD_LEN),
      new THREE.MeshStandardMaterial({
        map: this.roadTex,
        roughness: 0.24,
        metalness: 0.42,
      })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.z = -38;
    road.receiveShadow = true;
    this.scene.add(road);

    // Sidewalks
    const walkMat = new THREE.MeshStandardMaterial({ color: 0x2a2f45, roughness: 0.85 });
    [-1, 1].forEach((side) => {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(8, 0.35, ROAD_LEN), walkMat);
      sw.position.set(side * (ROAD_HALF_W + 4.4), 0.14, -38);
      sw.receiveShadow = true;
      this.scene.add(sw);
    });

    // Build repeating bazaar street row chunks
    for (let i = 0; i < 12; i++) {
      const row = new THREE.Group();
      const leftB = createBazaarBuilding(-1, i);
      leftB.position.x = -(ROAD_HALF_W + 4.2);
      const rightB = createBazaarBuilding(1, i + 2);
      rightB.position.x = ROAD_HALF_W + 4.2;
      row.add(leftB, rightB);
      const z = 12 - i * 8.6;
      row.position.z = z;
      this.scene.add(row);
      this.buildings.push({ group: row, z });
    }

    // Scooter player rig
    this.scooter = createScooterModel();
    this.scene.add(this.scooter.root);
    this.scene.add(this.worldGroup, this.fxGroup);

    // Slanted monsoon rain streaks
    const rainCount = 360;
    this.rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 26;
      const ry = Math.random() * 16;
      const rz = 8 - Math.random() * 68;
      this.rainPositions[i * 6] = rx;
      this.rainPositions[i * 6 + 1] = ry;
      this.rainPositions[i * 6 + 2] = rz;
      this.rainPositions[i * 6 + 3] = rx - 0.18;
      this.rainPositions[i * 6 + 4] = ry - 1.1;
      this.rainPositions[i * 6 + 5] = rz + 0.5;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.42 })
    );
    this.scene.add(this.rainLines);

    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);

    this.onResize();
    this.lastFrame = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.clearEntities();
    this.sprayGeo.dispose();
    this.targetGeo.dispose();
    this.roadTex.dispose();
    this.renderer.dispose();
  }

  private onResize = (): void => {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.touchLeft = false;
    this.touchRight = false;
    this.touchDrift = false;
    this.touchTurbo = false;
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    this.keys.add(e.code);

    if (e.code === 'KeyM') {
      this.cb.onMuteChange?.(this.audio.toggleMute());
      return;
    }
    if (e.code === 'KeyH') {
      this.audio.playHorn();
      this.cb.onPopup?.('PEEP-PEEP!', 'cyan');
      return;
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.mode === 'playing') this.setPaused(true);
      else if (this.mode === 'paused') this.setPaused(false);
      return;
    }
    if (e.code === 'KeyR' && (this.mode === 'playing' || this.mode === 'paused' || this.mode === 'gameover')) {
      this.startRun();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  public setTouch(control: 'left' | 'right' | 'drift' | 'turbo', active: boolean): void {
    this.audio.unlock();
    if (control === 'left') this.touchLeft = active;
    if (control === 'right') this.touchRight = active;
    if (control === 'drift') this.touchDrift = active;
    if (control === 'turbo') this.touchTurbo = active;
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const m = this.audio.toggleMute();
    this.cb.onMuteChange?.(m);
    return m;
  }

  public setPaused(paused: boolean): void {
    if (paused && this.mode === 'playing') {
      this.mode = 'paused';
      this.keys.clear();
      this.cb.onModeChange?.('paused');
    } else if (!paused && this.mode === 'paused') {
      this.mode = 'playing';
      this.cb.onModeChange?.('playing');
    }
  }

  public returnToTitle(): void {
    this.clearEntities();
    this.mode = 'title';
    this.px = 0;
    this.pvx = 0;
    this.lean = 0;
    this.slipYaw = 0;
    this.scooter.shieldDome.visible = false;
    this.scooter.turboFlame.visible = false;
    this.scooter.root.visible = true;
    this.scooter.root.rotation.y = 0;
    this.cb.onModeChange?.('title');
  }

  public startRun(): void {
    this.audio.unlock();
    this.clearEntities();
    this.mode = 'playing';
    this.px = 0;
    this.pvx = 0;
    this.lean = 0;
    this.slipYaw = 0;
    this.speed = 22;
    this.baseSpeed = 22;
    this.distance = 0;
    this.score = 0;
    this.chai = 0;
    this.hearts = this.maxHearts;
    this.shield = false;
    this.turbo = 0.25;
    this.turboActive = false;
    this.drifting = false;
    this.driftHold = 0;
    this.combo = 1;
    this.invulnTimer = 0;
    this.closeCalls = 0;
    this.camShake = 0;
    this.hitStop = 0;
    this.zoneIndex = 0;
    this.hazardTimer = 1.1;
    this.pickupTimer = 0.6;
    this.chappalTimer = 4.2;
    this.thunderTimer = 8;

    this.scooter.shieldDome.visible = false;
    this.scooter.turboFlame.visible = false;
    this.audio.playHorn();
    this.cb.onModeChange?.('playing');
    this.emitHud();
  }

  private clearEntities(): void {
    this.hazards.forEach((h) => this.discard(h.mesh));
    this.pickups.forEach((p) => this.discard(p.mesh));
    this.chappals.forEach((c) => this.discardChappal(c));
    this.particles.forEach((pt) => {
      this.fxGroup.remove(pt.mesh);
      (pt.mesh.material as THREE.Material).dispose();
    });
    this.hazards = [];
    this.pickups = [];
    this.chappals = [];
    this.particles = [];
  }

  private discard(obj: THREE.Object3D): void {
    this.worldGroup.remove(obj);
    disposeObject(obj);
  }

  // The chappal itself is a clone of a shared model, so it is removed but not disposed.
  private discardChappal(c: FlyingChappalEntity): void {
    this.worldGroup.remove(c.mesh, c.targetRing);
    (c.targetRing.material as THREE.Material).dispose();
    this.discard(c.thrower);
  }

  private spawnSpray(x: number, y: number, z: number, color: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        this.sprayGeo,
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 })
      );
      m.position.set(x, y, z);
      this.fxGroup.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 1.5 + Math.random() * 2.8,
        vz: 4 + Math.random() * 5,
        life: 0.36 + Math.random() * 0.2,
        maxLife: 0.55,
      });
    }
  }

  private spawnHazardWave(): void {
    const kinds: Array<'pothole' | 'barricade' | 'chai_stall' | 'auto'> = [
      'pothole',
      'barricade',
      'chai_stall',
      'auto',
    ];
    const openLane = Math.floor(Math.random() * 3);
    const blockCount = this.zoneIndex >= 1 && Math.random() < 0.45 ? 2 : 1;

    // Picked once per wave so a single-block wave always places exactly one hazard
    const singleLane = (openLane + 1 + Math.floor(Math.random() * 2)) % 3;

    for (let lane = 0; lane < 3; lane++) {
      if (lane === openLane) continue;
      if (blockCount === 1 && lane !== singleLane) continue;

      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const mesh = createHazardMesh(kind);
      const x = LANE_XS[lane];
      const z = -66;
      mesh.position.set(x, 0, z);
      this.worldGroup.add(mesh);
      this.hazards.push({
        kind,
        x,
        z,
        halfW: kind === 'barricade' || kind === 'chai_stall' ? 1.05 : 0.86,
        halfD: kind === 'auto' ? 1.25 : 0.72,
        mesh,
        hit: false,
      });
    }
  }

  private spawnPickupArc(): void {
    const roll = Math.random();
    if (roll < 0.14 && !this.shield) {
      const lane = Math.floor(Math.random() * 3);
      const mesh = createPickupMesh('umbrella');
      mesh.position.set(LANE_XS[lane], 0, -64);
      this.worldGroup.add(mesh);
      this.pickups.push({ kind: 'umbrella', x: LANE_XS[lane], z: -64, mesh, collected: false, phase: 0 });
      return;
    }
    if (roll < 0.34) {
      const lane = Math.floor(Math.random() * 3);
      const mesh = createPickupMesh('samosa');
      mesh.position.set(LANE_XS[lane], 0, -64);
      this.worldGroup.add(mesh);
      this.pickups.push({ kind: 'samosa', x: LANE_XS[lane], z: -64, mesh, collected: false, phase: 0.7 });
      return;
    }

    // Sweeping arc of 4 Cutting Chai glasses inviting a slick power-drift!
    const startLane = Math.floor(Math.random() * 3);
    const dir = startLane === 0 ? 1 : startLane === 2 ? -1 : Math.random() < 0.5 ? 1 : -1;
    for (let i = 0; i < 4; i++) {
      const t = i / 3;
      const x = clamp(LANE_XS[startLane] + dir * t * 3.2, -3.6, 3.6);
      const z = -58 - i * 4.2;
      const mesh = createPickupMesh('chai');
      mesh.position.set(x, 0, z);
      this.worldGroup.add(mesh);
      this.pickups.push({ kind: 'chai', x, z, mesh, collected: false, phase: i * 0.6 });
    }
  }

  private spawnFlyingChappal(): void {
    const fromSide: -1 | 1 = Math.random() < 0.5 ? -1 : 1;
    // Building road-facing wall sits at fromSide * (ROAD_HALF_W + 1.45)
    const startX = fromSide * (ROAD_HALF_W + 1.05);
    const startY = 5.2;
    const startZ = -18;
    const targetX = clamp(this.px + (Math.random() - 0.5) * 1.4, -3.5, 3.5);
    const targetZ = 0;

    // Angry balcony thrower lighting up the building window face!
    const thrower = createBalconyThrower(fromSide);
    thrower.position.set(fromSide * (ROAD_HALF_W + 1.38), startY, startZ);
    this.worldGroup.add(thrower);

    const mesh = createFlyingChappal();
    mesh.position.set(startX, startY, startZ);
    this.worldGroup.add(mesh);

    const ring = new THREE.Mesh(
      this.targetGeo,
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(targetX, 0.08, targetZ);
    this.worldGroup.add(ring);

    this.audio.playChappalWhistle();
    this.cb.onPopup?.(fromSide === -1 ? '← LEFT BALCONY!' : 'RIGHT BALCONY! →', 'pink');
    this.chappals.push({
      startX,
      startY,
      startZ,
      x: targetX,
      z: targetZ,
      fromSide,
      timer: 1.28,
      maxTimer: 1.28,
      mesh,
      thrower,
      targetRing: ring,
      resolved: false,
    });
  }

  private damagePlayer(cause: string, isChappal: boolean): void {
    if (this.invulnTimer > 0 || this.mode !== 'playing') return;

    if (this.shield) {
      this.shield = false;
      this.scooter.shieldDome.visible = false;
      this.invulnTimer = 1.2;
      this.camShake = 0.28;
      this.audio.playCrash(false);
      this.spawnSpray(this.px, 1.0, 0, 0x38bdf8, 16);
      this.cb.onPopup?.('UMBRELLA BLOCK!', 'cyan');
      this.emitHud();
      return;
    }

    this.hearts--;
    this.combo = 1;
    this.invulnTimer = 1.5;
    this.hitStop = 0.085;
    this.camShake = 0.52;
    this.speed = Math.max(18, this.speed * 0.65);
    this.audio.playCrash(isChappal);
    this.spawnSpray(this.px, 0.8, 0, 0xf43f5e, 16);
    this.cb.onScreenFx?.('hit');
    setTimeout(() => this.cb.onScreenFx?.(''), 220);

    if (this.hearts <= 0) {
      this.mode = 'gameover';
      this.cb.onGameOver?.({
        score: Math.floor(this.score),
        distance: Math.floor(this.distance),
        chai: this.chai,
        cause,
        closeCalls: this.closeCalls,
      });
      this.cb.onModeChange?.('gameover');
    } else {
      this.cb.onPopup?.(isChappal ? 'THWACK!' : 'OUCH!', 'pink');
    }
    this.emitHud();
  }

  private updateScenery(dt: number, scroll: number): void {
    this.roadTex.offset.y += scroll * 0.042;
    for (const b of this.buildings) {
      b.z += scroll;
      if (b.z > 22) b.z -= 12 * 8.6;
      b.group.position.z = b.z;
    }

    // Rain falling toward camera
    const arr = this.rainPositions;
    for (let i = 0; i < arr.length; i += 6) {
      arr[i + 1] -= dt * 26;
      arr[i + 2] += dt * (18 + this.speed * 0.65);
      if (arr[i + 1] < 0 || arr[i + 2] > 14) {
        arr[i] = (Math.random() - 0.5) * 26;
        arr[i + 1] = 12 + Math.random() * 6;
        arr[i + 2] = -60 + Math.random() * 64;
      }
      arr[i + 3] = arr[i] - 0.16;
      arr[i + 4] = arr[i + 1] - 1.1;
      arr[i + 5] = arr[i + 2] + 0.55;
    }
    this.rainLines.geometry.attributes.position.needsUpdate = true;
  }

  private updateZone(dt: number): void {
    let idx = 0;
    for (let i = 0; i < ZONES.length; i++) {
      if (this.distance >= ZONES[i].dist) idx = i;
    }
    if (idx !== this.zoneIndex) {
      this.zoneIndex = idx;
      this.cb.onPopup?.(ZONES[idx].name, 'cyan');
      if (idx === 2) {
        this.audio.playThunder();
      }
    }
    const z = ZONES[this.zoneIndex];
    (this.scene.background as THREE.Color).lerp(new THREE.Color(z.sky), dt * 1.4);
    this.fog.color.lerp(new THREE.Color(z.fog), dt * 1.4);
    this.sunLight.color.lerp(new THREE.Color(z.sun), dt * 1.4);
    this.sunLight.intensity = lerp(this.sunLight.intensity, z.sunInt, dt * 1.4);

    // Dramatic lightning in Toofan Express zone!
    if (this.zoneIndex === 2) {
      this.thunderTimer -= dt;
      if (this.thunderTimer <= 0) {
        this.thunderTimer = 6.5 + Math.random() * 6;
        this.audio.playThunder();
        this.cb.onScreenFx?.('lightning');
        setTimeout(() => this.cb.onScreenFx?.(''), 120);
      }
    }
  }

  private emitHud(): void {
    this.cb.onHudUpdate?.({
      hearts: this.hearts,
      maxHearts: this.maxHearts,
      shield: this.shield,
      score: Math.floor(this.score),
      chai: this.chai,
      speedKmh: Math.round(this.speed * 3.1),
      distance: Math.floor(this.distance),
      turbo: this.turbo,
      combo: this.combo,
      zone: ZONES[this.zoneIndex].name,
    });
  }

  private tick = (now: number): void => {
    this.rafId = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.totalTime += dt;

    if (this.mode === 'paused') {
      this.audio.updateContinuous(false, 0, false, false);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.hitStop > 0) {
      this.hitStop -= dt;
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.mode === 'title' || this.mode === 'gameover') {
      const cruise = this.mode === 'title' ? 16 : 6;
      this.updateScenery(dt, cruise * dt);
      this.scooter.root.position.set(Math.sin(this.totalTime * 0.7) * 1.2, 0, 0);
      this.scooter.leanPivot.rotation.z = Math.cos(this.totalTime * 0.7) * -0.14;
      this.scooter.frontWheel.rotation.x -= dt * 10;
      this.scooter.rearWheel.rotation.x -= dt * 10;
      this.scooter.scarf.rotation.y = Math.sin(this.totalTime * 11) * 0.25;
      this.camera.position.set(Math.sin(this.totalTime * 0.35) * 1.8, 4.4, 8.8);
      this.camera.lookAt(0, 1.1, -6);
      this.audio.updateContinuous(false, 0, false, false);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // ---------- PLAYING ----------
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    const steerLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchLeft;
    const steerRight = this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchRight;
    const steer = (steerRight ? 1 : 0) - (steerLeft ? 1 : 0);
    const wantDrift = this.keys.has('Space') || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchDrift;
    const wantTurbo = this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchTurbo;
    const brake = this.keys.has('KeyS') || this.keys.has('ArrowDown');

    // Turbo activation
    if (wantTurbo && this.turbo >= 0.2 && !this.turboActive) {
      this.turboActive = true;
      this.audio.playTurboBurst();
      this.cb.onScreenFx?.('turbo');
    }
    if (this.turboActive) {
      this.turbo = Math.max(0, this.turbo - dt * 0.38);
      if (this.turbo <= 0.01) {
        this.turboActive = false;
        this.cb.onScreenFx?.('');
      }
    }

    // Progressive base speed scaling
    this.baseSpeed = Math.min(39, 22 + this.distance * 0.014);
    const targetSpeed = this.turboActive ? this.baseSpeed * 1.48 : brake ? this.baseSpeed * 0.7 : this.baseSpeed;
    this.speed = lerp(this.speed, targetSpeed, dt * 4.5);

    const scroll = this.speed * dt;
    this.distance += scroll * 0.65;
    this.score += scroll * 1.8 * this.combo;

    // Power-drift physics!
    const wasDrifting = this.drifting;
    this.drifting = wantDrift && Math.abs(steer) > 0;
    if (this.drifting) {
      this.driftHold += dt;
      this.turbo = Math.min(1, this.turbo + dt * 0.26);
      this.combo = Math.min(5, 1 + Math.floor(this.driftHold * 0.95));
      this.sprayTimer -= dt;
      if (this.sprayTimer <= 0) {
        this.sprayTimer = 0.04;
        this.spawnSpray(this.px - steer * 0.45, 0.16, 0.9, this.combo >= 3 ? 0xfbbf24 : 0x7dd3fc, 2);
      }
    } else {
      if (wasDrifting && this.driftHold >= 0.85) {
        // Mini-turbo pop on releasing a sweet drift!
        this.speed = Math.min(52, this.speed + 7);
        this.score += 75 * this.combo;
        this.audio.playTurboBurst();
        this.cb.onPopup?.(`DRIFT BOOST +${75 * this.combo}`, 'cyan');
      }
      this.driftHold = Math.max(0, this.driftHold - dt * 1.8);
      if (this.driftHold <= 0.1) this.combo = 1;
    }

    const latAccel = this.drifting ? 44 : 34;
    const maxLat = this.drifting ? 12.6 : 9.4;
    this.pvx += steer * latAccel * dt;
    this.pvx *= Math.pow(this.drifting ? 0.03 : 0.008, dt);
    this.pvx = clamp(this.pvx, -maxLat, maxLat);
    this.px = clamp(this.px + this.pvx * dt, -(ROAD_HALF_W - 0.75), ROAD_HALF_W - 0.75);

    this.lean = lerp(this.lean, -steer * (this.drifting ? 0.46 : 0.26), dt * 10);
    this.slipYaw = lerp(this.slipYaw, this.drifting ? -steer * 0.34 : -this.pvx * 0.018, dt * 10);

    // Update scooter rig
    this.scooter.root.position.set(this.px, 0, 0);
    this.scooter.root.rotation.y = this.slipYaw;
    this.scooter.leanPivot.rotation.z = this.lean;
    this.scooter.root.visible = this.invulnTimer <= 0 || Math.floor(this.invulnTimer * 18) % 2 === 0;
    this.scooter.frontWheel.rotation.x -= scroll * 1.6;
    this.scooter.rearWheel.rotation.x -= scroll * 1.6;
    this.scooter.scarf.rotation.y = Math.sin(this.totalTime * 15) * 0.32 - this.slipYaw * 0.8;
    this.scooter.turboFlame.visible = this.turboActive;
    if (this.turboActive) {
      this.scooter.turboFlame.scale.setScalar(0.85 + Math.random() * 0.38);
    }
    this.scooter.brakeMat.color.setHex(brake || this.drifting ? 0xff4d6d : 0xb91c1c);

    // Scenery & zone
    this.updateScenery(dt, scroll);
    this.updateZone(dt);

    // Spawners
    this.hazardTimer -= dt;
    if (this.hazardTimer <= 0) {
      this.spawnHazardWave();
      this.hazardTimer = Math.max(0.85, 1.85 - this.zoneIndex * 0.28 - this.distance * 0.0003);
    }
    this.pickupTimer -= dt;
    if (this.pickupTimer <= 0) {
      this.spawnPickupArc();
      this.pickupTimer = 2.6 + Math.random() * 1.5;
    }
    this.chappalTimer -= dt;
    if (this.chappalTimer <= 0) {
      this.spawnFlyingChappal();
      this.chappalTimer = Math.max(2.6, 5.4 - this.zoneIndex * 0.9);
    }

    // Update hazards
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.z += scroll;
      h.mesh.position.z = h.z;
      if (!h.hit && Math.abs(h.z) < h.halfD + 0.55 && Math.abs(this.px - h.x) < h.halfW + 0.42) {
        h.hit = true;
        this.damagePlayer(
          h.kind === 'pothole'
            ? 'You splashed straight into a giant monsoon pothole!'
            : h.kind === 'chai_stall'
              ? 'You smashed right into a roadside chai stall!'
              : h.kind === 'auto'
                ? 'You rear-ended a parked auto-rickshaw!'
                : 'A barricade caught your front wheel!',
          false
        );
      }
      if (h.z > 14) {
        this.discard(h.mesh);
        this.hazards.splice(i, 1);
      }
    }

    // Update pickups
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.z += scroll;
      pk.mesh.position.z = pk.z;
      pk.mesh.rotation.y += dt * 2.4;
      pk.mesh.position.y = Math.sin(this.totalTime * 4 + pk.phase) * 0.14;
      if (!pk.collected && Math.abs(pk.z) < 1.2 && Math.abs(this.px - pk.x) < 1.05) {
        pk.collected = true;
        if (pk.kind === 'chai') {
          this.chai++;
          const pts = 50 * this.combo;
          this.score += pts;
          this.turbo = Math.min(1, this.turbo + 0.08);
          this.audio.playChai();
          this.spawnSpray(pk.x, 0.8, 0, 0xfbbf24, 6);
        } else if (pk.kind === 'samosa') {
          this.score += 120 * this.combo;
          this.turbo = 1;
          this.audio.playSamosa();
          this.spawnSpray(pk.x, 0.9, 0, 0xf97316, 12);
          this.cb.onPopup?.('SAMOSA TURBO FULL!', 'gold');
        } else {
          this.shield = true;
          this.scooter.shieldDome.visible = true;
          this.audio.playShield();
          this.cb.onPopup?.('UMBRELLA SHIELD!', 'cyan');
        }
        this.discard(pk.mesh);
        this.pickups.splice(i, 1);
        continue;
      }
      if (pk.z > 14) {
        this.discard(pk.mesh);
        this.pickups.splice(i, 1);
      }
    }

    // Update flying chappals (launched in a parabolic arc from the bazaar balcony!)
    for (let i = this.chappals.length - 1; i >= 0; i--) {
      const c = this.chappals[i];
      c.timer -= dt;
      const t = 1 - Math.max(0, c.timer / c.maxTimer);

      // The balcony scrolls past with its building
      c.startZ += scroll;
      c.thrower.position.z = c.startZ;

      // Brief wind-up in the first 18%, then crisp parabolic toss across the street!
      const windup = 0.18;
      if (t < windup) {
        c.mesh.position.set(c.startX, c.startY + Math.sin(t * 28) * 0.18, c.startZ);
        c.mesh.rotation.x = 0.9;
        c.thrower.scale.setScalar(1 + Math.sin((t / windup) * Math.PI) * 0.18);
      } else {
        const u = (t - windup) / (1 - windup);
        const arcX = lerp(c.startX, c.x, u);
        const arcZ = lerp(c.startZ, c.z, u);
        const arcY = lerp(c.startY, 0.35, u) + Math.sin(u * Math.PI) * 3.4;
        c.mesh.position.set(arcX, arcY, arcZ);
        // Frisbee spin, tipped toward the camera so the footbed and straps stay in view
        c.mesh.rotation.x = 0.9 + Math.sin(u * 14) * 0.2;
        c.mesh.rotation.y += dt * 9 * c.fromSide;
        c.mesh.rotation.z = Math.sin(u * 11) * 0.3;
        c.thrower.scale.setScalar(Math.max(0.01, 1 - u * 0.6));
      }

      const pulse = 0.65 + (1 - t) * 0.7;
      c.targetRing.scale.set(pulse, pulse, 1);
      (c.targetRing.material as THREE.MeshBasicMaterial).opacity = 0.35 + t * 0.6;

      if (c.timer <= 0 && !c.resolved) {
        c.resolved = true;
        const dist = Math.abs(this.px - c.x);
        if (dist < 1.15) {
          this.damagePlayer('A flying Hawai chappal from a balcony ended your ride!', true);
        } else if (dist < 2.9) {
          this.closeCalls++;
          this.score += 150;
          this.turbo = Math.min(1, this.turbo + 0.22);
          this.audio.playCloseCall();
          this.cb.onPopup?.('CLOSE CALL! +150', 'cyan');
        }
        this.spawnSpray(c.x, 0.2, 0, 0x60a5fa, 10);
        this.discardChappal(c);
        this.chappals.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy -= 12 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.04, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      const a = Math.max(0, pt.life / pt.maxLife);
      pt.mesh.scale.setScalar(0.3 + a * 0.85);
      (pt.mesh.material as THREE.MeshBasicMaterial).opacity = a;
      if (pt.life <= 0) {
        this.fxGroup.remove(pt.mesh);
        (pt.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }

    // Dynamic chase camera with FOV turbo kick & shake
    const targetFov = this.turboActive ? 72 : this.drifting ? 64 : 58;
    this.camera.fov = lerp(this.camera.fov, targetFov, dt * 6);
    this.camera.updateProjectionMatrix();

    const camX = lerp(this.camera.position.x, this.px * 0.56, dt * 6.5);
    const sx = (Math.random() - 0.5) * this.camShake;
    const sy = (Math.random() - 0.5) * this.camShake * 0.6;
    this.camShake *= Math.pow(0.004, dt);
    this.camera.position.set(camX + sx, 4.9 + sy, this.turboActive ? 10.2 : 9.1);
    this.camera.lookAt(this.px * 0.35, 1.15, -10);

    this.audio.updateContinuous(true, clamp((this.speed - 18) / 30, 0, 1), this.drifting, this.turboActive);
    this.emitHud();
    this.renderer.render(this.scene, this.camera);
  };
}
