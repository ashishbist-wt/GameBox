import * as THREE from 'three';
import { isMuted, setMuted, sfxCaught, sfxDash, sfxJamun, sfxKnockout, sfxLevelStart, sfxWin, unlockAudio } from './audio';
import {
  ARENA_D,
  ARENA_W,
  buildJamunPickup,
  buildPlayerRig,
  buildTable,
  buildUncleRig,
  buildVenue,
  buildWaiterRig,
  TABLE_RADIUS,
  THEMES,
  type CharacterRig,
  type UncleRig,
  type WaiterRig,
} from './sceneBuilders';
import './style.css';

type Pt = { x: number; z: number };
type UncleState = {
  a: Pt;
  b: Pt;
  x: number;
  z: number;
  t: number;
  dir: number; // angle where 0 = +Z, atan2(dx, dz)
  speed: number;
  pauseTimer: number;
  rig: UncleRig;
};

type WaiterState = {
  x: number;
  z: number;
  vx: number;
  vz: number;
  warn: number;
  stun: number;
  spin: number;
  rig: WaiterRig;
  lane: THREE.Mesh;
};

type Spark = {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
};

const LEVELS = [
  { goal: 8, time: 65, uncles: 1, waiterEvery: 2.7, waiterSpeed: 6.0 },
  { goal: 12, time: 70, uncles: 2, waiterEvery: 2.0, waiterSpeed: 7.4 },
  { goal: 16, time: 80, uncles: 3, waiterEvery: 1.45, waiterSpeed: 8.8 },
];

// 8 banquet tables with wide open aisles for sneaky weaving & clean waiter lanes
const TABLE_COORDS: Pt[] = [
  { x: -8.2, z: -4.4 },
  { x: 0, z: -4.7 },
  { x: 8.2, z: -4.4 },
  { x: -4.4, z: 0 },
  { x: 4.4, z: 0 },
  { x: -8.2, z: 4.4 },
  { x: 0, z: 4.7 },
  { x: 8.2, z: 4.4 },
];

// Patrol routes cleanly inside open aisles
const PATROLS: Array<{ a: Pt; b: Pt }> = [
  { a: { x: -9.5, z: -2.2 }, b: { x: 9.5, z: -2.2 } },
  { a: { x: 9.5, z: 2.2 }, b: { x: -9.5, z: 2.2 } },
  { a: { x: 0, z: -3.0 }, b: { x: 0, z: 3.2 } },
];

const SIGHT = 4.5;
const HALF_CONE = 0.56;
const BEST_KEY = 'shaadi-crasher:best';

// DOM Elements
const canvas = document.getElementById('game') as HTMLCanvasElement;
const hud = document.getElementById('hud')!;
const hudLevel = document.getElementById('hud-level')!;
const hudJamun = document.getElementById('hud-jamun')!;
const hudTime = document.getElementById('hud-time')!;
const hudLives = document.getElementById('hud-lives')!;
const hudScore = document.getElementById('hud-score')!;
const suspicionFill = document.getElementById('suspicion-fill')!;
const dashStatus = document.getElementById('dash-status')!;
const comboBadge = document.getElementById('combo-badge')!;
const bannerEl = document.getElementById('banner')!;
const toastEl = document.getElementById('toast')!;

const overlay = document.getElementById('overlay')!;
const heading = document.getElementById('heading')!;
const detail = document.getElementById('detail')!;
const startBtn = document.getElementById('start') as HTMLButtonElement;
const bestEl = document.getElementById('best')!;
const dashBtn = document.getElementById('dash') as HTMLButtonElement;
const pauseBtn = document.getElementById('pause') as HTMLButtonElement;
const muteBtn = document.getElementById('mute') as HTMLButtonElement;

// Three.js Setup
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.5, 90);
camera.position.set(0, 15.5, 16.5);
camera.lookAt(0, 0, -0.5);

const ambient = new THREE.AmbientLight(0xfff3c4, 0.95);
const hemi = new THREE.HemisphereLight(0xfde68a, 0x2e1038, 0.5);
const sun = new THREE.DirectionalLight(0xffe4a1, 1.55);
sun.position.set(8, 22, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 4;
sun.shadow.camera.far = 45;
const sc = 15;
sun.shadow.camera.left = -sc;
sun.shadow.camera.right = sc;
sun.shadow.camera.top = sc;
sun.shadow.camera.bottom = -sc;
sun.shadow.bias = -0.0005;
scene.add(ambient, hemi, sun);

const jamunLight = new THREE.PointLight(0xfde047, 2.8, 7.5);
jamunLight.position.set(0, 2.6, 0);
scene.add(jamunLight);

const levelRoot = new THREE.Group();
scene.add(levelRoot);

const playerRig: CharacterRig = buildPlayerRig();
scene.add(playerRig.root);

const jamunObj = buildJamunPickup();
scene.add(jamunObj.group);

const sparksGroup = new THREE.Group();
scene.add(sparksGroup);
const sparkGeo = new THREE.OctahedronGeometry(0.14, 0);

// Resize handler
function resize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
window.addEventListener('resize', resize);
resize();

// Raycasting for drag/click movement on ground plane y=0
const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const pointerNdc = new THREE.Vector2();
const hitVec = new THREE.Vector3();

// Input state
const keys = new Set<string>();
let dashQueued = false;
let pointerDown = false;
let pointerTarget: Pt | null = null;

function updatePointer(e: PointerEvent): void {
  const r = canvas.getBoundingClientRect();
  pointerNdc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
  pointerNdc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  raycaster.setFromCamera(pointerNdc, camera);
  if (raycaster.ray.intersectPlane(groundPlane, hitVec)) {
    pointerTarget = { x: hitVec.x, z: hitVec.z };
  }
}

canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  canvas.setPointerCapture(e.pointerId);
  pointerDown = true;
  updatePointer(e);
});
canvas.addEventListener('pointermove', (e) => {
  if (pointerDown) updatePointer(e);
});
const releasePointer = () => {
  pointerDown = false;
  pointerTarget = null;
};
canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);

dashBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  unlockAudio();
  dashQueued = true;
});

// Game State
type Phase = 'title' | 'play' | 'pause' | 'end';
let phase: Phase = 'title';
let level = 0;
let lives = 3;
let points = 0;
let got = 0;
let timeLeft = 65;
let suspicion = 0;
let combo = 0;
let comboTimer = 0;
let spawnIn = 2;
let bannerTimer = 0;
let toastTimer = 0;
let shake = 0;
let clock = 0;

let venueBulbs: THREE.Mesh[] = [];
let uncles: UncleState[] = [];
let waiters: WaiterState[] = [];
let sparks: Spark[] = [];

const player = {
  x: 0,
  z: 2.3,
  face: Math.PI, // facing -Z (north toward mandap)
  dash: 0,
  cool: 0,
  safe: 0,
  walkPhase: 0,
};

let jamunPos: Pt = TABLE_COORDS[0];
let jamunGolden = false;

const readBest = () => Number(localStorage.getItem(BEST_KEY)) || 0;
const showBest = () => {
  bestEl.textContent = `Best: ${readBest()}`;
};
showBest();

function showBanner(text: string, dur = 2.1): void {
  bannerEl.textContent = text;
  bannerEl.classList.remove('hidden');
  bannerTimer = dur;
}

function showToast(text: string, dur = 1.25): void {
  toastEl.textContent = text;
  toastEl.classList.remove('hidden');
  toastTimer = dur;
}

function spawnSparks(x: number, y: number, z: number, color: number, count = 12, speed = 4.5): void {
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color }));
    mesh.position.set(x, y, z);
    const a = Math.random() * Math.PI * 2;
    const sp = speed * (0.4 + Math.random() * 0.7);
    sparksGroup.add(mesh);
    sparks.push({
      mesh,
      vx: Math.cos(a) * sp,
      vy: 2.2 + Math.random() * 3.5,
      vz: Math.sin(a) * sp,
      life: 0.42 + Math.random() * 0.25,
      maxLife: 0.67,
    });
  }
}

function clearLevelObjects(): void {
  while (levelRoot.children.length > 0) {
    levelRoot.remove(levelRoot.children[0]);
  }
  uncles = [];
  waiters = [];
  venueBulbs = [];
}

function placeJamun(): void {
  const candidates = TABLE_COORDS.filter((t) => Math.hypot(t.x - player.x, t.z - player.z) > 6.5);
  const pick = candidates[Math.floor(Math.random() * candidates.length)] ?? TABLE_COORDS[0];
  jamunPos = { ...pick };
  jamunGolden = Math.random() < 0.22 || (got > 0 && got % 5 === 0);

  jamunObj.group.position.set(jamunPos.x, 0, jamunPos.z);
  jamunLight.position.set(jamunPos.x, 2.7, jamunPos.z);
  jamunLight.color.setHex(jamunGolden ? 0xfbbf24 : 0xfde047);

  (jamunObj.ring.material as THREE.MeshBasicMaterial).color.setHex(jamunGolden ? 0xf59e0b : 0xfde047);
  (jamunObj.beam.material as THREE.MeshBasicMaterial).color.setHex(jamunGolden ? 0xf59e0b : 0xfde047);
  jamunObj.balls.forEach((b) => {
    const m = b.material as THREE.MeshStandardMaterial;
    if (jamunGolden) {
      m.color.setHex(0xf59e0b);
      m.emissive.setHex(0xb45309);
      m.emissiveIntensity = 0.8;
    } else {
      m.color.setHex(0x6b220d);
      m.emissive.setHex(0x3b1003);
      m.emissiveIntensity = 0.45;
    }
  });
}

function loadLevel(): void {
  clearLevelObjects();
  const cfg = LEVELS[level];
  const theme = THEMES[level];

  scene.background = new THREE.Color(theme.sky);
  scene.fog = new THREE.Fog(theme.fog, 22, 54);
  ambient.color.setHex(theme.ambientColor);
  ambient.intensity = theme.ambientInt;
  sun.color.setHex(theme.sunColor);
  sun.intensity = theme.sunInt;

  const venue = buildVenue(theme);
  levelRoot.add(venue.group);
  venueBulbs = venue.bulbs;

  for (const t of TABLE_COORDS) {
    levelRoot.add(buildTable(theme, t.x, t.z));
  }

  for (let i = 0; i < cfg.uncles; i++) {
    const p = PATROLS[i];
    const rig = buildUncleRig(theme, SIGHT, HALF_CONE);
    rig.root.position.set(p.a.x, 0, p.a.z);
    levelRoot.add(rig.root);
    uncles.push({
      a: p.a,
      b: p.b,
      x: p.a.x,
      z: p.a.z,
      t: i * 0.4,
      dir: Math.atan2(p.b.x - p.a.x, p.b.z - p.a.z),
      speed: 0.16 + i * 0.025 + level * 0.022,
      pauseTimer: 0,
      rig,
    });
  }

  got = 0;
  timeLeft = cfg.time;
  suspicion = 0;
  spawnIn = 2.0;
  player.x = 0;
  player.z = 2.3;
  player.face = Math.PI;
  player.dash = 0;
  player.cool = 0;
  player.safe = 1.6;
  placeJamun();

  showBanner(`${theme.name}: Grab ${cfg.goal} Jamuns!`, 2.2);
}

function resetGame(): void {
  level = 0;
  lives = 3;
  points = 0;
  combo = 0;
  comboTimer = 0;
  shake = 0;
  loadLevel();
  updateHud();
}

function spawnWaiter(): void {
  const cfg = LEVELS[level];
  const horizontal = Math.random() < 0.65;
  const forward = Math.random() < 0.5 ? 1 : -1;

  // Choose an aisle coordinate safely away from table centers
  let lanePos = 0;
  if (horizontal) {
    const aisles = [-2.2, 2.2, 6.2, -6.2];
    lanePos = aisles[Math.floor(Math.random() * aisles.length)];
  } else {
    const aisles = [-2.2, 2.2, -6.3, 6.3];
    lanePos = aisles[Math.floor(Math.random() * aisles.length)];
  }

  const rig = buildWaiterRig();
  const x = horizontal ? (forward > 0 ? -ARENA_W / 2 - 0.5 : ARENA_W / 2 + 0.5) : lanePos;
  const z = horizontal ? lanePos : forward > 0 ? -ARENA_D / 2 - 0.5 : ARENA_D / 2 + 0.5;
  const vx = horizontal ? cfg.waiterSpeed * forward : 0;
  const vz = horizontal ? 0 : cfg.waiterSpeed * forward;

  rig.root.position.set(x, 0, z);
  rig.root.rotation.y = Math.atan2(vx, vz);
  levelRoot.add(rig.root);

  // Red glowing warning lane carpet
  const laneGeo = horizontal
    ? new THREE.PlaneGeometry(ARENA_W + 0.6, 1.35)
    : new THREE.PlaneGeometry(1.35, ARENA_D + 0.6);
  const laneMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const lane = new THREE.Mesh(laneGeo, laneMat);
  lane.rotation.x = -Math.PI / 2;
  lane.position.set(horizontal ? 0 : lanePos, 0.03, horizontal ? lanePos : 0);
  levelRoot.add(lane);

  waiters.push({ x, z, vx, vz, warn: 0.85, stun: 0, spin: 0, rig, lane });
}

function loseLife(reason: string): void {
  lives--;
  suspicion = 0;
  combo = 0;
  comboTimer = 0;
  player.safe = 2.0;
  shake = 0.7;
  sfxCaught();
  spawnSparks(player.x, 1.0, player.z, 0xf43f5e, 18, 5.5);
  showToast(reason, 1.4);

  // Clear charging waiters for a fair breather
  for (const w of waiters) {
    levelRoot.remove(w.rig.root);
    levelRoot.remove(w.lane);
  }
  waiters = [];
}

function updateHud(): void {
  const cfg = LEVELS[level];
  hudLevel.textContent = `${THEMES[level].name} · ${level + 1}/3`;
  hudJamun.textContent = `Jamun ${got}/${cfg.goal}`;
  hudTime.textContent = `${Math.max(0, Math.ceil(timeLeft))}s`;
  hudLives.textContent = '❤'.repeat(Math.max(0, lives));
  hudScore.textContent = String(Math.round(points));
  suspicionFill.style.width = `${Math.min(100, Math.round(suspicion * 100))}%`;

  const ready = player.cool <= 0;
  dashStatus.textContent = ready ? 'DASH READY' : `${player.cool.toFixed(1)}s`;
  dashStatus.classList.toggle('ready', ready);
  dashBtn.classList.toggle('cooling', !ready);

  if (combo >= 2) {
    comboBadge.textContent = `×${Math.min(5, combo)}`;
    comboBadge.classList.remove('hidden');
  } else {
    comboBadge.classList.add('hidden');
  }
}

function endRun(won: boolean, title: string, msg: string): void {
  phase = 'end';
  hud.classList.add('hidden');
  const score = Math.round(points);
  const prev = readBest();
  if (score > prev) localStorage.setItem(BEST_KEY, String(score));
  showBest();
  heading.textContent = title;
  detail.textContent = `${msg} Final Score: ${score}${score > prev ? ' (New Best!)' : ''}.`;
  startBtn.textContent = 'Play again';
  overlay.classList.remove('hidden');
  if (won) sfxWin();
}

function startPlay(): void {
  unlockAudio();
  keys.clear();
  dashQueued = false;
  resetGame();
  phase = 'play';
  overlay.classList.add('hidden');
  hud.classList.remove('hidden');
  startBtn.blur();
  sfxLevelStart();
}

function togglePause(): void {
  if (phase === 'play') {
    phase = 'pause';
    keys.clear();
    pointerDown = false;
    pointerTarget = null;
    heading.textContent = 'Paused';
    detail.textContent = 'Take a sip of chai. Press Esc or Resume.';
    startBtn.textContent = 'Resume';
    overlay.classList.remove('hidden');
  } else if (phase === 'pause') {
    phase = 'play';
    lastNow = performance.now();
    overlay.classList.add('hidden');
  }
}

startBtn.addEventListener('click', () => (phase === 'pause' ? togglePause() : startPlay()));
pauseBtn.addEventListener('click', () => {
  pauseBtn.blur();
  togglePause();
});
muteBtn.addEventListener('click', () => {
  setMuted(!isMuted());
  muteBtn.textContent = isMuted() ? '🔇' : '🔊';
  muteBtn.blur();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && phase === 'play') togglePause();
});

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
  if (k === 'escape' || k === 'p') return togglePause();
  if ((phase === 'title' || phase === 'end') && (k === 'enter' || k === 'r')) {
    startPlay();
    return;
  }
  if (phase !== 'play') return;
  unlockAudio();
  if (k === ' ' && !e.repeat) dashQueued = true;
  keys.add(k);
});
window.addEventListener('keyup', (e) => {
  keys.delete(e.key.toLowerCase());
});

function updateGame(dt: number): void {
  timeLeft -= dt;
  player.dash = Math.max(0, player.dash - dt);
  player.cool = Math.max(0, player.cool - dt);
  player.safe = Math.max(0, player.safe - dt);
  shake = Math.max(0, shake - dt * 2.2);

  if (comboTimer > 0) {
    comboTimer -= dt;
    if (comboTimer <= 0) combo = 0;
  }

  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) bannerEl.classList.add('hidden');
  }
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) toastEl.classList.add('hidden');
  }

  // Movement vector on XZ plane
  let dx = 0;
  let dz = 0;
  if (keys.has('arrowleft') || keys.has('a')) dx -= 1;
  if (keys.has('arrowright') || keys.has('d')) dx += 1;
  if (keys.has('arrowup') || keys.has('w')) dz -= 1;
  if (keys.has('arrowdown') || keys.has('s')) dz += 1;

  if (pointerDown && pointerTarget) {
    const px = pointerTarget.x - player.x;
    const pz = pointerTarget.z - player.z;
    if (Math.hypot(px, pz) > 0.35) {
      dx = px;
      dz = pz;
    }
  }

  const len = Math.hypot(dx, dz);
  if (len > 0.001) {
    player.face = Math.atan2(dx, dz);
  }

  if (dashQueued && player.cool <= 0) {
    player.dash = 0.24;
    player.cool = 1.35;
    sfxDash();
    spawnSparks(player.x, 0.7, player.z, 0xfde047, 10, 3.8);
  }
  dashQueued = false;

  const moving = len > 0.001 || player.dash > 0;
  const speed = player.dash > 0 ? 15.8 : 6.1;
  if (moving) {
    const ax = len > 0.001 ? dx / len : Math.sin(player.face);
    const az = len > 0.001 ? dz / len : Math.cos(player.face);
    player.x += ax * speed * dt;
    player.z += az * speed * dt;
    player.walkPhase += dt * (player.dash > 0 ? 22 : 13);
    if (player.dash > 0 && Math.random() < dt * 28) {
      spawnSparks(player.x, 0.6, player.z, 0xfbbf24, 1, 1.5);
    }
  }

  // Soft arena clamp
  const halfW = ARENA_W / 2 - 0.55;
  const halfD = ARENA_D / 2 - 0.55;
  player.x = Math.max(-halfW, Math.min(halfW, player.x));
  player.z = Math.max(-halfD, Math.min(halfD, player.z));

  // Slide smoothly around banquet tables (circle vs circle collision!)
  const minDist = TABLE_RADIUS + 0.48;
  for (const t of TABLE_COORDS) {
    const tx = player.x - t.x;
    const tz = player.z - t.z;
    const d = Math.hypot(tx, tz);
    if (d < minDist && d > 0.0001) {
      const push = minDist - d;
      player.x += (tx / d) * push;
      player.z += (tz / d) * push;
    }
  }

  // Grab gulab jamuns!
  if (Math.hypot(player.x - jamunPos.x, player.z - jamunPos.z) < TABLE_RADIUS + 0.92) {
    got++;
    combo++;
    comboTimer = 7.5;
    const mult = Math.min(5, combo);
    const base = jamunGolden ? 250 : 100 + level * 40;
    const gained = base * mult;
    points += gained;

    if (jamunGolden) {
      timeLeft += 4;
      suspicion = Math.max(0, suspicion - 0.45);
      showToast(`SHAHI JAMUN! +${gained} · +4s`, 1.4);
      spawnSparks(jamunPos.x, 1.7, jamunPos.z, 0xfbbf24, 22, 6);
    } else {
      showToast(`+${gained}${mult >= 2 ? ` (×${mult})` : ''}`, 1.0);
      spawnSparks(jamunPos.x, 1.6, jamunPos.z, 0xfde047, 12, 4.2);
    }
    sfxJamun(combo, jamunGolden);
    placeJamun();
  }

  // Update Uncles & Vision Cones
  let watched = false;
  for (const u of uncles) {
    u.t += u.speed * dt;
    const cycle = u.t % 2;
    const s = cycle < 1 ? cycle : 2 - cycle;
    const nx = u.a.x + (u.b.x - u.a.x) * s;
    const nz = u.a.z + (u.b.z - u.a.z) * s;
    if (Math.hypot(nx - u.x, nz - u.z) > 0.001) {
      u.dir = Math.atan2(nx - u.x, nz - u.z);
    }
    u.x = nx;
    u.z = nz;

    const toPlayer = Math.atan2(player.x - u.x, player.z - u.z);
    const diff = Math.abs(Math.atan2(Math.sin(toPlayer - u.dir), Math.cos(toPlayer - u.dir)));
    const dist = Math.hypot(player.x - u.x, player.z - u.z);
    const spotting = player.safe <= 0 && ((dist < SIGHT && diff < HALF_CONE) || dist < 1.05);
    if (spotting) watched = true;

    // Position uncle rig & dynamic vision cone tint
    u.rig.root.position.set(u.x, 0, u.z);
    u.rig.root.rotation.y = u.dir;
    u.rig.body.position.y = Math.abs(Math.sin(u.t * 14)) * 0.06;

    if (spotting) {
      u.rig.coneMat.color.setHex(0xe11d48);
      u.rig.coneMat.opacity = 0.36;
      u.rig.alertMat.opacity = 1;
      u.rig.alertSprite.position.y = 2.55 + Math.sin(clock * 16) * 0.1;
    } else if (suspicion > 0.4) {
      u.rig.coneMat.color.setHex(0xf97316);
      u.rig.coneMat.opacity = 0.28;
      u.rig.alertMat.opacity = Math.max(0, suspicion - 0.3);
    } else {
      u.rig.coneMat.color.setHex(0xfde047);
      u.rig.coneMat.opacity = 0.22;
      u.rig.alertMat.opacity = 0;
    }
  }

  suspicion = Math.max(0, suspicion + (watched ? 1.05 : -0.32) * dt);
  if (suspicion >= 1) {
    loseLife('Uncle caught you!');
  }

  // Waiters
  spawnIn -= dt;
  if (spawnIn <= 0) {
    spawnIn = LEVELS[level].waiterEvery;
    spawnWaiter();
  }

  for (const w of waiters) {
    if (w.warn > 0) {
      w.warn -= dt;
      (w.lane.material as THREE.MeshBasicMaterial).opacity = 0.2 + Math.abs(Math.sin(clock * 18)) * 0.28;
      continue;
    }
    w.lane.visible = false;

    if (w.stun > 0) {
      w.stun -= dt;
      w.spin += dt * 7;
      w.rig.body.rotation.x = Math.PI * 0.48;
      w.rig.body.position.y = 0.32;
      w.rig.stars.visible = true;
      w.rig.stars.rotation.y = w.spin;
      continue;
    }

    w.x += w.vx * dt;
    w.z += w.vz * dt;
    w.rig.root.position.set(w.x, 0, w.z);
    w.rig.body.position.y = Math.abs(Math.sin(clock * 14)) * 0.08;
    w.rig.tray.rotation.z = Math.sin(clock * 10) * 0.1;

    if (Math.hypot(w.x - player.x, w.z - player.z) < 0.92) {
      if (player.dash > 0) {
        w.stun = 3.2;
        const bonus = 75 * Math.max(1, Math.min(5, combo));
        points += bonus;
        shake = 0.35;
        sfxKnockout();
        spawnSparks(w.x, 1.3, w.z, 0xf8fafc, 16, 5.2);
        showToast(`WAITER DOWN! +${bonus}`, 1.1);
      } else if (player.safe <= 0) {
        loseLife('Collided with a waiter!');
        break;
      }
    }
  }

  waiters = waiters.filter((w) => {
    const out = Math.abs(w.x) > ARENA_W / 2 + 2 || Math.abs(w.z) > ARENA_D / 2 + 2 || (w.stun > 0 && w.stun <= 0.1);
    if (out) {
      levelRoot.remove(w.rig.root);
      levelRoot.remove(w.lane);
    }
    return !out;
  });

  // Check end / level advance
  if (lives <= 0) {
    endRun(false, 'Thrown out!', 'The shaadi uncles had enough of your buffet raids.');
    return;
  }
  if (got >= LEVELS[level].goal) {
    points += Math.ceil(timeLeft) * 15;
    if (level === LEVELS.length - 1) {
      endRun(true, 'Shaadi conquered!', 'You cleaned out all three royal weddings!');
      return;
    }
    level++;
    sfxLevelStart();
    loadLevel();
  } else if (timeLeft <= 0) {
    endRun(false, 'Buffet closed!', 'The caterers packed up the gulab jamuns before you were full.');
    return;
  }

  updateHud();
}

function animateVisuals(dt: number): void {
  clock += dt;

  // Player animation
  playerRig.root.position.set(player.x, 0, player.z);
  playerRig.root.rotation.y = player.face;
  playerRig.root.visible = player.safe <= 0 || Math.floor(player.safe * 12) % 2 === 0;

  const swing = player.dash > 0 ? 0.65 : Math.sin(player.walkPhase) * 0.45;
  const isMoving = keys.size > 0 || pointerDown || player.dash > 0;
  playerRig.leftArm.rotation.x = isMoving ? swing : 0;
  playerRig.rightArm.rotation.x = isMoving ? -swing : 0;
  playerRig.leftLeg.rotation.x = isMoving ? -swing : 0;
  playerRig.rightLeg.rotation.x = isMoving ? swing : 0;
  playerRig.body.position.y = isMoving ? Math.abs(Math.sin(player.walkPhase)) * 0.08 : Math.sin(clock * 2.5) * 0.025;
  playerRig.body.rotation.x = player.dash > 0 ? 0.28 : 0;

  if (playerRig.aura) {
    (playerRig.aura.material as THREE.MeshBasicMaterial).opacity = player.dash > 0 ? 0.85 : 0;
  }

  // Spinning floating gulab jamun platter
  jamunObj.thali.rotation.y += dt * 1.4;
  const bob = Math.sin(clock * 3.4) * 0.08;
  jamunObj.thali.position.y = 1.56 + bob;
  jamunObj.balls.forEach((b, i) => {
    const base = i === 3 ? 1.92 : 1.72;
    b.position.y = base + bob;
  });
  const pulse = 1 + Math.sin(clock * 5.2) * 0.09;
  jamunObj.ring.scale.set(pulse, pulse, 1);
  jamunObj.beam.rotation.y += dt * 0.6;

  // Subtle fairy bulb twinkle
  venueBulbs.forEach((b, idx) => {
    const s = 0.88 + 0.2 * Math.sin(clock * 4 + idx * 0.9);
    b.scale.setScalar(s);
  });

  // Update 3D spark particles
  for (const sp of sparks) {
    sp.life -= dt;
    sp.vy -= 11 * dt;
    sp.mesh.position.x += sp.vx * dt;
    sp.mesh.position.y = Math.max(0.05, sp.mesh.position.y + sp.vy * dt);
    sp.mesh.position.z += sp.vz * dt;
    sp.mesh.scale.setScalar(Math.max(0.01, sp.life / sp.maxLife));
  }
  sparks = sparks.filter((sp) => {
    if (sp.life <= 0) {
      sparksGroup.remove(sp.mesh);
      (sp.mesh.material as THREE.Material).dispose();
      return false;
    }
    return true;
  });

  // Smooth follow camera + subtle overview tilt + screen shake
  const camTargetX = player.x * 0.34;
  const camTargetZ = 14.8 + player.z * 0.22;
  const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
  const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
  camera.position.x += (camTargetX - camera.position.x) * Math.min(1, dt * 4.5);
  camera.position.z += (camTargetZ - camera.position.z) * Math.min(1, dt * 4.5);
  camera.position.y = 14.2 + sy;
  camera.lookAt(camTargetX * 0.72 + sx, 0.2, player.z * 0.22 - 0.6);
}

// Initial title showcase
resetGame();

let lastNow = performance.now();
function loop(now: number): void {
  const dt = Math.min(0.033, (now - lastNow) / 1000);
  lastNow = now;

  if (phase === 'play') {
    updateGame(dt);
  }
  animateVisuals(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
