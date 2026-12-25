import {
  sfxBossWarn,
  sfxClink,
  sfxEmp,
  sfxIntercept,
  sfxPop,
  sfxPowerup,
  sfxSeetiBlast,
  sfxShot,
  sfxTankHit,
  sfxWaveClear,
  sfxWhistle,
  updateSteam,
} from './audio';
import { H, input, run, W, type Game, type Result } from './shell';
import './style.css';

type AlienKind = 'scout' | 'mini' | 'heavy' | 'splitter' | 'diver' | 'shooter' | 'miniboss' | 'boss';

type Alien = {
  id: number;
  kind: AlienKind;
  x: number;
  y: number;
  r: number;
  hp: number;
  max: number;
  vx: number;
  vy: number;
  age: number;
  phase: number;
  hitFlash: number;
  fireCd: number;
  telegraph: number;
  targetX: number;
  beamTime: number;
  beamX: number;
  hasDrop?: PowerKind;
};

type EnemyOrb = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
};

type Shot = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  power: number;
  kind: 'dal' | 'seeti' | 'mega';
  hit: Set<number>;
  trail: Array<{ x: number; y: number }>;
};

type PowerKind = 'turbo' | 'triple' | 'shield' | 'emp';
type Tiffin = {
  x: number;
  y: number;
  vy: number;
  sway: number;
  kind: PowerKind;
  hp: number;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  gravity?: number;
  steam?: boolean;
};

type Ring = {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
  width: number;
};

type FloatingText = {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  max: number;
  scale: number;
};

type ShootingStar = { x: number; y: number; vx: number; vy: number; life: number };

const GUN = { x: W / 2, y: H - 72 };
const ROOF = H - 56;
// Aliens fall faster in the tall playfield so they don't take much longer to reach the roof.
const FALL = Math.max(1, Math.min(1.6, ROOF / 444));
const WAVES = 5;
const FULL_CHARGE = 0.72;
const SWEET_START = 0.88;
const SWEET_END = 1.24;
const AUTO_FIRE = 1.55;

const WAVE_THEMES = [
  { top: '#0c1230', mid: '#1b2654', low: '#43386b', label: 'Dusk Patrol' },
  { top: '#090d24', mid: '#171c42', low: '#312e81', label: 'Midnight Raid' },
  { top: '#170f2e', mid: '#3b1d5e', low: '#702459', label: 'Mini-Mothership' },
  { top: '#1b0d24', mid: '#451237', low: '#7f1d1d', label: 'Plasma Storm' },
  { top: '#0f071f', mid: '#2d1047', low: '#831843', label: 'The Mothership!' },
];

const STARS = Array.from({ length: 84 }, (_, i) => ({
  x: (i * 197 + 41) % W,
  y: (i * 83 + 17) % (ROOF - 85),
  s: i % 5 === 0 ? 2.2 : i % 3 === 0 ? 1.6 : 1.1,
  tw: i * 0.9,
}));

const BUILDINGS = [
  { x: 0, w: 68, h: 112, dish: true },
  { x: 66, w: 54, h: 86, dish: false },
  { x: 118, w: 72, h: 126, dish: false },
  { x: 192, w: 60, h: 74, dish: true },
  { x: 252, w: 84, h: 102, dish: false },
  { x: 342, w: 76, h: 68, dish: false },
  { x: 422, w: 64, h: 118, dish: true },
  { x: 486, w: 82, h: 90, dish: false },
  { x: 570, w: 62, h: 132, dish: false },
  { x: 634, w: 78, h: 82, dish: true },
  { x: 712, w: 88, h: 114, dish: false },
];

let nextId = 1;
let angle = -Math.PI / 2;
let charge = -1;
let whistled = false;
let sweetPlayed = false;
let cool = 0;
let recoil = 0;
let muzzleFlash = 0;

let wave = 1;
let tanks = 3;
let shieldHits = 0;
let points = 0;
let combo = 0;
let comboTimer = 0;
let bestCombo = 0;

let toSpawn = 0;
let spawnIn = 0;
let tiffinIn = 11;
let waveBanner = 0;
let waveSub = '';
let waveClearDelay = 0;

let turboTimer = 0;
let tripleTimer = 0;

let time = 0;
let shake = 0;
let hitstop = 0;
let dangerFlash = 0;
let shootStarIn = 4;

let aliens: Alien[] = [];
let orbs: EnemyOrb[] = [];
let shots: Shot[] = [];
let tiffins: Tiffin[] = [];
let particles: Particle[] = [];
let rings: Ring[] = [];
let texts: FloatingText[] = [];
let shootingStars: ShootingStar[] = [];

const comboMult = () => Math.min(8, 1 + Math.floor(combo / 3));

function addPopup(x: number, y: number, text: string, color = '#fef08a', scale = 1): void {
  texts.push({ x: Math.max(54, Math.min(W - 54, x)), y, text, color, life: 0.95, max: 0.95, scale });
}

function addRing(x: number, y: number, maxR: number, color: string, width = 4, life = 0.36): void {
  rings.push({ x, y, r: 8, maxR, life, maxLife: life, color, width });
}

function burst(x: number, y: number, color: string, n = 12, speed = 170, gravity = 110): void {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.75);
    particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.35 + Math.random() * 0.3,
      max: 0.65,
      size: 2.2 + Math.random() * 2.6,
      color,
      gravity,
    });
  }
}

function steamPuff(x: number, y: number, vx: number, vy: number, n = 4, size = 7): void {
  for (let i = 0; i < n; i++) {
    particles.push({
      x: x + (Math.random() - 0.5) * 10,
      y: y + (Math.random() - 0.5) * 6,
      vx: vx + (Math.random() - 0.5) * 45,
      vy: vy - Math.random() * 45,
      life: 0.4 + Math.random() * 0.25,
      max: 0.65,
      size: size * (0.7 + Math.random() * 0.6),
      color: 'rgba(241,245,249,0.75)',
      gravity: -35,
      steam: true,
    });
  }
}

function startWave(): void {
  const theme = WAVE_THEMES[wave - 1];
  toSpawn = wave === WAVES ? 12 : 6 + wave * 3;
  spawnIn = 1.0;
  waveBanner = 2.2;
  waveSub = theme.label;
  waveClearDelay = 0;
  orbs = [];

  if (wave === 3) {
    aliens.push({
      id: nextId++,
      kind: 'miniboss',
      x: W / 2,
      y: -40,
      r: 42,
      hp: 26,
      max: 26,
      vx: 105,
      vy: 0,
      age: 0,
      phase: 1,
      hitFlash: 0,
      fireCd: 2.0,
      telegraph: 0,
      targetX: W / 2,
      beamTime: 0,
      beamX: W / 2,
      hasDrop: 'triple',
    });
    sfxBossWarn();
  } else if (wave === WAVES) {
    aliens.push({
      id: nextId++,
      kind: 'boss',
      x: W / 2,
      y: -55,
      r: 62,
      hp: 72,
      max: 72,
      vx: 95,
      vy: 0,
      age: 0,
      phase: 1,
      hitFlash: 0,
      fireCd: 1.8,
      telegraph: 0,
      targetX: W / 2,
      beamTime: 0,
      beamX: W / 2,
    });
    sfxBossWarn();
  }
}

function pickPower(): PowerKind {
  const r = Math.random();
  if (tanks < 3 && r < 0.34) return 'shield';
  if (r < 0.28) return 'shield';
  if (r < 0.56) return 'turbo';
  if (r < 0.82) return 'triple';
  return 'emp';
}

function spawnAlien(forcedKind?: AlienKind, x?: number, y?: number): void {
  let kind: AlienKind = forcedKind ?? 'scout';
  if (!forcedKind) {
    const r = Math.random();
    if (wave === 1) {
      kind = r < 0.72 ? 'scout' : r < 0.9 ? 'heavy' : 'shooter';
    } else if (wave === 2) {
      kind = r < 0.38 ? 'scout' : r < 0.6 ? 'heavy' : r < 0.82 ? 'splitter' : 'shooter';
    } else if (wave === 3) {
      kind = r < 0.3 ? 'scout' : r < 0.5 ? 'heavy' : r < 0.7 ? 'splitter' : r < 0.86 ? 'diver' : 'shooter';
    } else {
      kind = r < 0.22 ? 'scout' : r < 0.44 ? 'heavy' : r < 0.64 ? 'splitter' : r < 0.82 ? 'diver' : 'shooter';
    }
  }

  const sx = x ?? 64 + Math.random() * (W - 128);
  const sy = y ?? -18;
  const waveScale = 1 + (wave - 1) * 0.11;

  const base: Alien = {
    id: nextId++,
    kind,
    x: sx,
    y: sy,
    r: 19,
    hp: 1,
    max: 1,
    vx: (Math.random() - 0.5) * (60 + wave * 16),
    vy: (32 + wave * 5) * (0.9 + Math.random() * 0.25),
    age: 0,
    phase: Math.random() * Math.PI * 2,
    hitFlash: 0,
    fireCd: 1.5 + Math.random() * 1.4,
    telegraph: 0,
    targetX: sx,
    beamTime: 0,
    beamX: sx,
  };

  if (kind === 'mini') {
    base.r = 13;
    base.vx = (Math.random() < 0.5 ? -1 : 1) * (85 + Math.random() * 50);
    base.vy = 58 + wave * 6;
  } else if (kind === 'heavy') {
    base.r = 25;
    base.hp = base.max = wave >= 4 ? 4 : 3;
    base.vy = 24 + wave * 4;
    base.vx = (Math.random() < 0.5 ? -1 : 1) * 42;
    if (Math.random() < 0.22) base.hasDrop = pickPower();
  } else if (kind === 'splitter') {
    base.r = 23;
    base.hp = base.max = 2;
    base.vy = 29 + wave * 4;
    base.vx = (Math.random() < 0.5 ? -1 : 1) * 58;
  } else if (kind === 'diver') {
    base.r = 17;
    base.hp = base.max = 1;
    base.vy = 34 * waveScale;
    base.telegraph = 0;
  } else if (kind === 'shooter') {
    base.r = 21;
    base.hp = base.max = 2;
    base.vy = 28;
    base.vx = (Math.random() < 0.5 ? -1 : 1) * 65;
  }

  aliens.push(base);
}

function spawnTiffin(x?: number, y?: number, kind?: PowerKind): void {
  tiffins.push({
    x: x ?? 85 + Math.random() * (W - 170),
    y: y ?? -20,
    vy: 56,
    sway: Math.random() * Math.PI * 2,
    kind: kind ?? pickPower(),
    hp: 1,
  });
}

function activatePower(kind: PowerKind, x: number, y: number): void {
  sfxPowerup();
  addRing(x, y, 70, kind === 'shield' ? '#38bdf8' : kind === 'turbo' ? '#fbbf24' : kind === 'triple' ? '#a78bfa' : '#fb7185', 5, 0.4);
  if (kind === 'turbo') {
    turboTimer = 8.5;
    addPopup(x, y - 10, 'CHAI TURBO!', '#fbbf24', 1.2);
  } else if (kind === 'triple') {
    tripleTimer = 8.5;
    addPopup(x, y - 10, 'TRIPLE NOZZLE!', '#c4b5fd', 1.2);
  } else if (kind === 'shield') {
    if (tanks < 3) {
      tanks++;
      addPopup(x, y - 10, 'TANK REPAIRED!', '#4ade80', 1.25);
    } else {
      shieldHits = Math.min(3, shieldHits + 2);
      addPopup(x, y - 10, 'TARP SHIELD +2!', '#38bdf8', 1.25);
    }
  } else if (kind === 'emp') {
    sfxEmp();
    shake = Math.max(shake, 12);
    orbs = [];
    addRing(GUN.x, GUN.y, 760, '#fde047', 12, 0.65);
    addRing(GUN.x, GUN.y, 640, '#fb7185', 6, 0.52);
    steamPuff(GUN.x, GUN.y - 16, 0, -90, 20, 14);
    addPopup(W / 2, H / 2 - 40, 'SEETI WAVE!', '#fde047', 1.5);
    for (const a of aliens) {
      if (a.hp > 0 && a.y > 0) {
        a.hp -= 3;
        a.hitFlash = 0.25;
        burst(a.x, a.y, '#fde047', 8);
        if (a.hp <= 0) handleKill(a, true);
      }
    }
  }
}

function addCombo(gain = 1): void {
  combo += gain;
  if (combo > bestCombo) bestCombo = combo;
  comboTimer = 4.2;
}

function handleKill(a: Alien, fromSplash = false): void {
  const isBoss = a.kind === 'boss' || a.kind === 'miniboss';
  addCombo(isBoss ? 5 : 1);
  const mult = comboMult();
  const basePts =
    a.kind === 'boss'
      ? 2500
      : a.kind === 'miniboss'
        ? 900
        : a.kind === 'heavy'
          ? 200
          : a.kind === 'splitter'
            ? 150
            : a.kind === 'shooter'
              ? 180
              : a.kind === 'diver'
                ? 140
                : a.kind === 'mini'
                  ? 70
                  : 100;
  const gained = basePts * mult;
  points += gained;

  if (a.kind === 'boss') {
    sfxPop(combo, true);
    shake = 18;
    hitstop = 0.1;
    burst(a.x, a.y, '#f472b6', 45, 290);
    burst(a.x, a.y, '#fde047', 35, 240);
    addRing(a.x, a.y, 170, '#fde047', 9, 0.65);
    addPopup(a.x, a.y, `MOTHERSHIP DOWN! +${gained}`, '#fde047', 1.45);
    orbs = [];
  } else if (a.kind === 'miniboss') {
    sfxPop(combo, true);
    shake = 13;
    hitstop = 0.06;
    burst(a.x, a.y, '#fb923c', 30, 230);
    addRing(a.x, a.y, 120, '#fb923c', 7, 0.5);
    addPopup(a.x, a.y, `MINI-BOSS +${gained}`, '#fde047', 1.3);
  } else {
    sfxPop(combo, false);
    const col = a.kind === 'splitter' ? '#2dd4bf' : a.kind === 'heavy' ? '#fb923c' : a.kind === 'diver' ? '#fb7185' : a.kind === 'shooter' ? '#38bdf8' : '#4ade80';
    burst(a.x, a.y, col, 13, 175);
    addRing(a.x, a.y, a.r * 2.1, col, 3, 0.25);
    if (mult >= 2 || fromSplash) {
      addPopup(a.x, a.y - 8, `+${gained}${mult >= 2 ? ` ×${mult}` : ''}`, '#fef08a', mult >= 4 ? 1.15 : 0.95);
    }
  }

  if (a.kind === 'splitter') {
    spawnAlien('mini', a.x - 16, a.y);
    spawnAlien('mini', a.x + 16, a.y);
    addPopup(a.x, a.y + 10, 'SPLIT!', '#5eead4', 0.9);
  }
  if (a.hasDrop) {
    spawnTiffin(a.x, a.y, a.hasDrop);
  }
}

function fire(): void {
  if (charge < 0) return;
  const held = charge;
  charge = -1;
  whistled = false;
  sweetPlayed = false;
  updateSteam(0);

  if (cool > 0) return;
  const isMega = held >= SWEET_START && held <= SWEET_END;
  const isSeeti = held >= FULL_CHARGE;
  const turbo = turboTimer > 0;

  if (isMega || isSeeti) {
    cool = (isMega ? 0.36 : 0.32) * (turbo ? 0.7 : 1);
    const speed = isMega ? 600 : 540;
    const rad = isMega ? 24 : 17;
    const pow = isMega ? 7 : 4;
    shots.push({
      x: GUN.x + Math.cos(angle) * 44,
      y: GUN.y + Math.sin(angle) * 44,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: rad,
      power: pow,
      kind: isMega ? 'mega' : 'seeti',
      hit: new Set(),
      trail: [],
    });
    recoil = isMega ? 13 : 9;
    muzzleFlash = 0.14;
    shake = Math.max(shake, isMega ? 7 : 4);
    steamPuff(GUN.x + Math.cos(angle) * 42, GUN.y + Math.sin(angle) * 42, Math.cos(angle) * 140, Math.sin(angle) * 140, isMega ? 12 : 8, isMega ? 11 : 8);
    addRing(GUN.x + Math.cos(angle) * 42, GUN.y + Math.sin(angle) * 42, isMega ? 62 : 44, isMega ? '#fbbf24' : '#fde047', 4, 0.25);
    sfxSeetiBlast(isMega);
    if (isMega) {
      addPopup(GUN.x, GUN.y - 54, 'MEGA SEETI!', '#fde047', 1.25);
    }
    return;
  }

  cool = turbo ? 0.1 : 0.16;
  const speed = turbo ? 760 : 680;
  const spread = tripleTimer > 0 ? [-0.22, 0, 0.22] : turbo ? [-0.045, 0.045] : [0];
  for (const offset of spread) {
    const a = angle + offset;
    shots.push({
      x: GUN.x + Math.cos(a) * 44,
      y: GUN.y + Math.sin(a) * 44,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      r: turbo ? 6.5 : 5.5,
      power: 1,
      kind: 'dal',
      hit: new Set(),
      trail: [],
    });
  }
  recoil = 5;
  muzzleFlash = 0.07;
  sfxShot(comboMult());
}

function takeRoofHit(x: number, isBossBody = false): void {
  if (shieldHits > 0 && !isBossBody) {
    shieldHits--;
    sfxTankHit(true);
    shake = Math.max(shake, 6);
    addRing(x, ROOF - 6, 75, '#38bdf8', 5, 0.35);
    burst(x, ROOF - 8, '#7dd3fc', 16, 170);
    addPopup(x, ROOF - 30, 'BLOCKED!', '#38bdf8', 1.0);
    return;
  }
  tanks = isBossBody ? 0 : Math.max(0, tanks - 1);
  combo = 0;
  comboTimer = 0;
  dangerFlash = 0.48;
  shake = Math.max(shake, 14);
  sfxTankHit(false);
  burst(x, ROOF, '#f87171', 26, 220);
  burst(x, ROOF, '#38bdf8', 18, 240, 280); // water splash!
  addRing(x, ROOF, 88, '#f87171', 6, 0.4);
  addPopup(x, ROOF - 32, 'TANK HIT!', '#fda4af', 1.2);
}

const game: Game = {
  reset() {
    angle = -Math.PI / 2;
    charge = -1;
    whistled = false;
    sweetPlayed = false;
    cool = 0;
    recoil = 0;
    muzzleFlash = 0;
    wave = 1;
    tanks = 3;
    shieldHits = 0;
    points = 0;
    combo = 0;
    comboTimer = 0;
    bestCombo = 0;
    tiffinIn = 10;
    turboTimer = 0;
    tripleTimer = 0;
    shake = 0;
    hitstop = 0;
    dangerFlash = 0;
    shootStarIn = 3.5;
    aliens = [];
    orbs = [];
    shots = [];
    tiffins = [];
    particles = [];
    rings = [];
    texts = [];
    shootingStars = [];
    updateSteam(0);
    startWave();
  },
  onPause() {
    charge = -1;
    whistled = false;
    sweetPlayed = false;
    updateSteam(0);
  },
  score: () => Math.round(points),
  release(source, key) {
    if (source === 'pointer' || key === ' ') fire();
  },
  update(dt): Result | null {
    time += dt;
    waveBanner -= dt;
    cool -= dt;
    recoil = Math.max(0, recoil - dt * 42);
    muzzleFlash = Math.max(0, muzzleFlash - dt);
    shake = Math.max(0, shake - dt * 32);
    dangerFlash = Math.max(0, dangerFlash - dt * 1.4);
    turboTimer = Math.max(0, turboTimer - dt);
    tripleTimer = Math.max(0, tripleTimer - dt);

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 0;
    }

    if (hitstop > 0) {
      hitstop -= dt;
      return null;
    }

    // Shooting stars
    shootStarIn -= dt;
    if (shootStarIn <= 0) {
      shootStarIn = 4.5 + Math.random() * 6;
      shootingStars.push({
        x: Math.random() * (W * 0.7),
        y: 12 + Math.random() * 80,
        vx: 260 + Math.random() * 140,
        vy: 90 + Math.random() * 60,
        life: 0.75,
      });
    }
    for (const st of shootingStars) {
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      st.life -= dt;
    }
    shootingStars = shootingStars.filter((st) => st.life > 0);

    // Aiming
    const p = input.pointer;
    if (p.moved) {
      angle = Math.atan2(Math.min(p.y - GUN.y, -14), p.x - GUN.x);
      p.moved = false;
    }
    if (input.keys.has('arrowleft') || input.keys.has('a')) angle -= 2.4 * dt;
    if (input.keys.has('arrowright') || input.keys.has('d')) angle += 2.4 * dt;
    angle = Math.max(-Math.PI + 0.14, Math.min(-0.14, angle));

    // Charging pressure cooker
    const holding = p.down || input.keys.has(' ');
    if (holding) {
      const rate = turboTimer > 0 ? 1.55 : 1.0;
      const before = Math.max(0, charge);
      charge = before + dt * rate;
      updateSteam(charge / FULL_CHARGE);

      if (charge > 0.15 && Math.random() < dt * (8 + charge * 18)) {
        steamPuff(GUN.x + (Math.random() - 0.5) * 14, GUN.y - 20, (Math.random() - 0.5) * 28, -55, 1, 5 + charge * 4);
      }
      if (!whistled && charge >= FULL_CHARGE) {
        whistled = true;
        sfxWhistle(false);
        addRing(GUN.x, GUN.y, 62, '#38bdf8', 3, 0.25);
      }
      if (!sweetPlayed && charge >= SWEET_START) {
        sweetPlayed = true;
        sfxWhistle(true);
        addRing(GUN.x, GUN.y, 76, '#fbbf24', 5, 0.3);
      }
      if (charge >= AUTO_FIRE) {
        fire();
      }
    } else if (charge >= 0) {
      fire();
    } else {
      updateSteam(0);
    }

    // Spawning
    if (toSpawn > 0) {
      spawnIn -= dt;
      if (spawnIn <= 0) {
        const pace = wave === WAVES ? 1.7 : Math.max(0.65, 1.65 - wave * 0.18);
        spawnIn = pace * (0.85 + Math.random() * 0.35);
        toSpawn--;
        spawnAlien();
      }
    }

    tiffinIn -= dt;
    if (tiffinIn <= 0 && tiffins.length === 0) {
      tiffinIn = 14 + Math.random() * 7;
      spawnTiffin();
    }

    // Update player shots
    for (const s of shots) {
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > (s.kind === 'dal' ? 5 : 10)) s.trail.shift();
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      // Shoot enemy plasma orbs mid-air!
      for (const orb of orbs) {
        if (orb.life > 0 && Math.hypot(orb.x - s.x, orb.y - s.y) < orb.r + s.r + 3) {
          orb.life = 0;
          addCombo(1);
          const pts = 50 * comboMult();
          points += pts;
          burst(orb.x, orb.y, '#67e8f9', 8, 130);
          addPopup(orb.x, orb.y - 6, `INTERCEPT +${pts}`, '#67e8f9', 0.85);
          sfxIntercept();
          if (s.kind === 'dal') {
            s.power = 0;
            break;
          }
        }
      }
      if (s.power <= 0) continue;

      // Shoot parachuting tiffins!
      for (const t of tiffins) {
        if (t.hp > 0 && Math.hypot(t.x - s.x, t.y - s.y) < 26 + s.r) {
          t.hp = 0;
          activatePower(t.kind, t.x, t.y);
          if (s.kind === 'dal') {
            s.power = 0;
            break;
          }
        }
      }
      if (s.power <= 0) continue;

      // Hit aliens
      let killsThisFrame = 0;
      for (const a of aliens) {
        if (a.hp <= 0 || s.power <= 0 || s.hit.has(a.id)) continue;
        if (Math.hypot(a.x - s.x, a.y - s.y) > a.r + s.r) continue;
        s.hit.add(a.id);
        const dmg = Math.min(a.hp, s.power);
        a.hp -= dmg;
        a.hitFlash = 0.14;
        s.power -= s.kind === 'mega' ? Math.max(1, Math.floor(dmg * 0.65)) : dmg;
        burst(s.x, s.y, '#fde047', s.kind === 'dal' ? 5 : 10, 150);

        if (s.kind === 'mega') {
          addRing(s.x, s.y, 76, '#fbbf24', 5, 0.3);
          // Mega splash destroys nearby enemy orbs and damages nearby aliens!
          for (const orb of orbs) {
            if (orb.life > 0 && Math.hypot(orb.x - s.x, orb.y - s.y) < 78) {
              orb.life = 0;
              burst(orb.x, orb.y, '#fde047', 6);
            }
          }
          for (const other of aliens) {
            if (other.id !== a.id && other.hp > 0 && Math.hypot(other.x - s.x, other.y - s.y) < 78) {
              other.hp -= 2;
              other.hitFlash = 0.16;
              if (other.hp <= 0) {
                killsThisFrame++;
                handleKill(other, true);
              }
            }
          }
        }

        if (a.hp <= 0) {
          killsThisFrame++;
          handleKill(a, false);
        } else {
          sfxClink();
        }
      }
      if (killsThisFrame >= 2) {
        hitstop = 0.04;
        addPopup(s.x, s.y - 24, killsThisFrame >= 3 ? `TRIPLE SEETI! ×${killsThisFrame}` : 'DOUBLE!', '#fde047', 1.3);
      }
    }
    shots = shots.filter((s) => s.power > 0 && s.x > -30 && s.x < W + 30 && s.y > -40 && s.y < H);

    // Update tiffins
    for (const t of tiffins) {
      t.sway += dt * 2.4;
      t.x += Math.sin(t.sway) * 28 * dt;
      t.y += t.vy * dt;
      if (t.y > ROOF - 6) {
        t.hp = 0;
        burst(t.x, ROOF - 8, '#fef08a', 6, 80);
      }
    }
    tiffins = tiffins.filter((t) => t.hp > 0);

    // Update enemy plasma orbs
    for (const orb of orbs) {
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      orb.life -= dt;
      if (orb.y + orb.r >= ROOF) {
        orb.life = 0;
        takeRoofHit(orb.x, false);
      }
    }
    orbs = orbs.filter((o) => o.life > 0 && o.x > -20 && o.x < W + 20);

    // Update aliens
    for (const a of aliens) {
      if (a.hp <= 0) continue;
      a.age += dt;
      a.hitFlash = Math.max(0, a.hitFlash - dt);

      if (a.kind === 'boss' || a.kind === 'miniboss') {
        const isGrand = a.kind === 'boss';
        const targetY = isGrand ? 96 : 104;
        if (a.y < targetY) {
          a.y += 72 * dt;
        } else {
          const anger = a.hp < a.max * 0.45 ? 1.45 : 1.0;
          a.phase = anger > 1 ? 2 : 1;
          a.x += a.vx * anger * dt;
          a.y = targetY + Math.sin(a.age * 1.8) * 14;
          if (a.x < a.r + 24 || a.x > W - a.r - 24) {
            a.vx *= -1;
            a.x = Math.max(a.r + 24, Math.min(W - a.r - 24, a.x));
          }

          a.fireCd -= dt;
          if (a.fireCd <= 0) {
            a.fireCd = (isGrand ? 2.1 : 2.5) / anger;
            const spread = isGrand ? (a.phase === 2 ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.36, 0, 0.36]) : [-0.26, 0.26];
            for (const off of spread) {
              const aim = Math.PI / 2 + off;
              orbs.push({
                x: a.x,
                y: a.y + a.r * 0.5,
                vx: Math.cos(aim) * (155 + (a.phase === 2 ? 35 : 0)),
                vy: Math.sin(aim) * (155 + (a.phase === 2 ? 35 : 0)),
                r: 9,
                life: 5,
              });
            }
            if (isGrand && Math.random() < 0.42 && aliens.length < 7) {
              spawnAlien('scout', a.x + (Math.random() < 0.5 ? -56 : 56), a.y + 34);
            }
          }
        }
        continue;
      }

      if (a.kind === 'diver') {
        if (a.y < 140) {
          a.y += a.vy * dt;
          a.x += Math.sin(a.age * 3 + a.phase) * 40 * dt;
        } else if (a.telegraph < 0.65) {
          if (a.telegraph === 0) {
            a.targetX = Math.max(60, Math.min(W - 60, GUN.x + (Math.random() - 0.5) * 220));
          }
          a.telegraph += dt;
        } else {
          const dx = a.targetX - a.x;
          const dy = ROOF - a.y;
          const len = Math.hypot(dx, dy) || 1;
          a.x += (dx / len) * 235 * dt;
          a.y += (dy / len) * 235 * dt;
        }
      } else if (a.kind === 'shooter') {
        if (a.y < 130) {
          a.y += a.vy * dt;
        } else {
          a.y += 12 * dt;
        }
        a.x += a.vx * dt;
        a.fireCd -= dt;
        if (a.fireCd <= 0 && a.y > 40 && a.y < ROOF - 120) {
          a.fireCd = 2.6 - wave * 0.15;
          const aimX = Math.max(60, Math.min(W - 60, GUN.x + (Math.random() - 0.5) * 240));
          const ang = Math.atan2(ROOF - a.y, aimX - a.x);
          orbs.push({
            x: a.x,
            y: a.y + a.r * 0.5,
            vx: Math.cos(ang) * 145,
            vy: Math.sin(ang) * 145,
            r: 8,
            life: 5,
          });
          burst(a.x, a.y + a.r * 0.5, '#67e8f9', 4, 60);
        }
      } else if (a.kind === 'scout') {
        a.x += (a.vx + Math.sin(a.age * 3.2 + a.phase) * 55) * dt;
        a.y += a.vy * FALL * dt;
      } else {
        a.x += a.vx * dt;
        a.y += a.vy * FALL * dt;
      }

      if (a.x < a.r + 12 || a.x > W - a.r - 12) {
        a.vx *= -1;
        a.x = Math.max(a.r + 12, Math.min(W - a.r - 12, a.x));
      }
      if (a.y + a.r * 0.45 >= ROOF) {
        a.hp = 0;
        takeRoofHit(a.x, false);
      }
    }
    aliens = aliens.filter((a) => a.hp > 0);

    // Particles, rings, popups
    for (const pt of particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.gravity) pt.vy += pt.gravity * dt;
      if (pt.steam) pt.size += dt * 16;
      pt.life -= dt;
    }
    particles = particles.filter((pt) => pt.life > 0);

    for (const rg of rings) {
      rg.life -= dt;
      rg.r = rg.maxR * (1 - rg.life / rg.maxLife);
    }
    rings = rings.filter((rg) => rg.life > 0);

    for (const tx of texts) {
      tx.y -= 34 * dt;
      tx.life -= dt;
    }
    texts = texts.filter((tx) => tx.life > 0);

    if (tanks <= 0) {
      return { won: false, title: 'Colony invaded!', detail: `The aliens drained your tanks on wave ${wave}.` };
    }

    if (toSpawn === 0 && aliens.length === 0) {
      if (waveClearDelay === 0) {
        const bonus = tanks * 250 + bestCombo * 20;
        points += bonus;
        sfxWaveClear();
        if (wave < WAVES) {
          addPopup(W / 2, H / 2 - 20, `WAVE ${wave} CLEAR! +${bonus}`, '#4ade80', 1.35);
        }
        waveClearDelay = wave === WAVES ? 0.5 : 1.5;
      } else {
        waveClearDelay -= dt;
        if (waveClearDelay <= 0) {
          if (wave === WAVES) {
            return { won: true, title: 'Colony saved!', detail: 'The mothership is scrap metal.' };
          }
          wave++;
          startWave();
        }
      }
    }
    return null;
  },

  draw(ctx) {
    const theme = WAVE_THEMES[Math.min(wave - 1, WAVE_THEMES.length - 1)];
    ctx.save();
    if (shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, ROOF);
    sky.addColorStop(0, theme.top);
    sky.addColorStop(0.6, theme.mid);
    sky.addColorStop(1, theme.low);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Moon & halo
    const moonX = W - 120;
    const moonY = 82;
    const halo = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, 80);
    halo.addColorStop(0, 'rgba(254, 243, 199, 0.35)');
    halo.addColorStop(1, 'rgba(254, 243, 199, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 80, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.top;
    ctx.beginPath();
    ctx.arc(moonX - 10, moonY - 6, 22, 0, Math.PI * 2);
    ctx.fill();

    // Twinkling stars
    for (const s of STARS) {
      const a = 0.45 + 0.5 * Math.sin(time * 2.2 + s.tw);
      ctx.fillStyle = `rgba(254, 249, 195, ${a.toFixed(2)})`;
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }

    // Shooting stars
    for (const st of shootingStars) {
      ctx.strokeStyle = `rgba(255, 251, 235, ${st.life})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(st.x - st.vx * 0.08, st.y - st.vy * 0.08);
      ctx.stroke();
    }

    // Colony skyline silhouette
    for (const b of BUILDINGS) {
      ctx.fillStyle = '#0d1026';
      ctx.fillRect(b.x, ROOF - b.h, b.w, b.h);
      ctx.fillStyle = '#181d3d';
      ctx.fillRect(b.x + 2, ROOF - b.h, b.w - 4, 4);
      // Warm lit apartment windows
      for (let wy = ROOF - b.h + 14; wy < ROOF - 12; wy += 16) {
        for (let wx = b.x + 10; wx < b.x + b.w - 14; wx += 16) {
          const lit = ((wx * 13 + wy * 7) % 11) > 4;
          if (!lit) continue;
          ctx.fillStyle = ((wx + wy) % 3 === 0) ? 'rgba(253, 224, 71, 0.55)' : 'rgba(251, 191, 36, 0.35)';
          ctx.fillRect(wx, wy, 7, 9);
        }
      }
      if (b.dish) {
        const dx = b.x + b.w * 0.6;
        const dy = ROOF - b.h;
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(dx, dy);
        ctx.lineTo(dx, dy - 14);
        ctx.stroke();
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(dx + 3, dy - 15, 7, Math.PI * 0.2, Math.PI * 1.1);
        ctx.fill();
      }
    }

    // Rooftop fairy lights along parapet
    ctx.strokeStyle = '#1e1b4b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, ROOF - 8);
    for (let x = 0; x <= W; x += 40) {
      ctx.lineTo(x, ROOF - 8 + Math.sin(x * 0.08) * 3);
    }
    ctx.stroke();
    for (let x = 16; x < W; x += 36) {
      const glow = 0.65 + 0.35 * Math.sin(time * 4 + x * 0.1);
      ctx.fillStyle = x % 72 === 16 ? `rgba(253, 224, 71, ${glow})` : `rgba(251, 146, 60, ${glow})`;
      ctx.beginPath();
      ctx.arc(x, ROOF - 6, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Blue Tarpaulin Shield Canopy
    if (shieldHits > 0) {
      ctx.save();
      const alpha = 0.18 + Math.min(shieldHits, 3) * 0.08 + Math.sin(time * 5) * 0.04;
      const sg = ctx.createLinearGradient(0, ROOF - 36, 0, ROOF);
      sg.addColorStop(0, `rgba(56, 189, 248, ${alpha * 1.6})`);
      sg.addColorStop(1, `rgba(56, 189, 248, ${alpha * 0.4})`);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(0, ROOF);
      ctx.quadraticCurveTo(W / 2, ROOF - 38, W, ROOF);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(125, 211, 252, ${0.7 + Math.sin(time * 8) * 0.2})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, ROOF);
      ctx.quadraticCurveTo(W / 2, ROOF - 38, W, ROOF);
      ctx.stroke();
      ctx.restore();
    }

    // Rooftop parapet & Sintex water tanks
    ctx.fillStyle = '#1f2347';
    ctx.fillRect(0, ROOF, W, H - ROOF);
    ctx.fillStyle = '#4f46e5';
    ctx.fillRect(0, ROOF, W, 5);
    ctx.fillStyle = '#312e81';
    ctx.fillRect(0, ROOF + 5, W, 4);

    // Connecting water pipe
    ctx.fillStyle = '#64748b';
    ctx.fillRect(22, ROOF + 34, 152, 5);

    for (let i = 0; i < 3; i++) {
      const tx = 24 + i * 50;
      const ty = ROOF + 11;
      const alive = i < tanks;
      ctx.fillStyle = alive ? '#0284c7' : '#334155';
      ctx.fillRect(tx, ty + 4, 34, 34);
      ctx.fillStyle = alive ? '#38bdf8' : '#475569';
      ctx.fillRect(tx + 4, ty + 4, 7, 34);
      ctx.fillStyle = alive ? '#0369a1' : '#1e293b';
      // Ribbed Sintex lines
      ctx.fillRect(tx, ty + 14, 34, 3);
      ctx.fillRect(tx, ty + 25, 34, 3);
      // Lid
      ctx.fillStyle = alive ? '#0ea5e9' : '#334155';
      ctx.fillRect(tx + 6, ty, 22, 5);
      if (!alive) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(tx + 6, ty + 10);
        ctx.lineTo(tx + 28, ty + 32);
        ctx.moveTo(tx + 28, ty + 10);
        ctx.lineTo(tx + 6, ty + 32);
        ctx.stroke();
      }
    }

    // Active Buff Pills (bottom-right above tools)
    let bx = W - 16;
    const drawBuff = (label: string, ratio: number, color: string) => {
      ctx.font = '700 11px system-ui';
      const w = 104;
      bx -= w + 8;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(bx, ROOF + 14, w, 24);
      ctx.fillStyle = color;
      ctx.fillRect(bx, ROOF + 34, w * ratio, 4);
      ctx.textAlign = 'center';
      ctx.fillText(label, bx + w / 2, ROOF + 30);
    };
    if (turboTimer > 0) drawBuff('CHAI TURBO', turboTimer / 8.5, '#fbbf24');
    if (tripleTimer > 0) drawBuff('TRIPLE NOZ', tripleTimer / 8.5, '#a78bfa');
    if (shieldHits > 0) drawBuff(`SHIELD ×${shieldHits}`, shieldHits / 3, '#38bdf8');

    // Parachuting Tiffin Power-Ups
    for (const t of tiffins) {
      const col = t.kind === 'shield' ? '#38bdf8' : t.kind === 'turbo' ? '#fbbf24' : t.kind === 'triple' ? '#a78bfa' : '#fb7185';
      const icon = t.kind === 'shield' ? '🛡' : t.kind === 'turbo' ? '☕' : t.kind === 'triple' ? '✦' : '💥';
      // Parachute
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(t.x, t.y - 16, 18, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(t.x, t.y - 16, 18, Math.PI * 1.25, Math.PI * 1.75);
      ctx.fill();
      ctx.strokeStyle = 'rgba(248,250,252,0.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(t.x - 16, t.y - 16);
      ctx.lineTo(t.x - 8, t.y - 2);
      ctx.moveTo(t.x + 16, t.y - 16);
      ctx.lineTo(t.x + 8, t.y - 2);
      ctx.stroke();
      // Steel tiffin box
      ctx.fillStyle = col;
      ctx.fillRect(t.x - 12, t.y - 6, 24, 22);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(t.x - 12, t.y - 6, 24, 22);
      ctx.font = '13px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(icon, t.x, t.y + 5);
      ctx.textBaseline = 'alphabetic';
    }

    // Aliens
    for (const a of aliens) {
      drawAlien(ctx, a);
    }

    // Enemy plasma orbs
    for (const orb of orbs) {
      const pulse = 1 + Math.sin(time * 18 + orb.x) * 0.14;
      const g = ctx.createRadialGradient(orb.x, orb.y, 1, orb.x, orb.y, orb.r * 2.1);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.4, '#fb7185');
      g.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.r * 2.1 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.r * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shockwave rings
    for (const rg of rings) {
      ctx.strokeStyle = rg.color;
      ctx.globalAlpha = Math.max(0, rg.life / rg.maxLife);
      ctx.lineWidth = rg.width * (rg.life / rg.maxLife);
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Shots + glowing trails
    for (const s of shots) {
      if (s.trail.length > 1) {
        ctx.strokeStyle = s.kind === 'mega' ? 'rgba(251, 191, 36, 0.7)' : s.kind === 'seeti' ? 'rgba(253, 224, 71, 0.55)' : 'rgba(226, 232, 240, 0.45)';
        ctx.lineWidth = s.r * 1.15;
        ctx.lineCap = 'round';
        ctx.beginPath();
        s.trail.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
      }
      if (s.kind !== 'dal') {
        const g = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.r * 1.8);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.5, s.kind === 'mega' ? '#f59e0b' : '#fde047');
        g.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = s.kind === 'mega' ? '#fef08a' : s.kind === 'seeti' ? '#fde047' : '#f8fafc';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Particles
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Aiming sightline from pressure-cooker cannon
    const inSweet = charge >= SWEET_START && charge <= SWEET_END;
    const isCharged = charge >= FULL_CHARGE;
    ctx.save();
    ctx.strokeStyle = inSweet ? 'rgba(251, 191, 36, 0.78)' : isCharged ? 'rgba(56, 189, 248, 0.58)' : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = inSweet ? 3.5 : isCharged ? 2.5 : 1.5;
    ctx.setLineDash([7, 9]);
    ctx.beginPath();
    ctx.moveTo(GUN.x + Math.cos(angle) * 48, GUN.y + Math.sin(angle) * 48);
    ctx.lineTo(GUN.x + Math.cos(angle) * 340, GUN.y + Math.sin(angle) * 340);
    ctx.stroke();
    ctx.restore();

    // Pressure-Cooker Cannon
    drawCooker(ctx, inSweet, isCharged);

    // Floating popups
    for (const tx of texts) {
      const a = Math.min(1, tx.life / (tx.max * 0.45));
      ctx.globalAlpha = Math.max(0, a);
      ctx.font = `900 ${Math.round(16 * tx.scale)}px system-ui`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.lineWidth = 4;
      ctx.strokeText(tx.text, tx.x, tx.y);
      ctx.fillStyle = tx.color;
      ctx.fillText(tx.text, tx.x, tx.y);
    }
    ctx.globalAlpha = 1;

    // Danger vignette flash
    if (dangerFlash > 0) {
      const dg = ctx.createRadialGradient(W / 2, H / 2, W * 0.2, W / 2, H / 2, W * 0.6);
      dg.addColorStop(0, 'rgba(239, 68, 68, 0)');
      dg.addColorStop(1, `rgba(239, 68, 68, ${dangerFlash * 0.6})`);
      ctx.fillStyle = dg;
      ctx.fillRect(0, 0, W, H);
    }

    // Top HUD bar
    ctx.fillStyle = 'rgba(9, 11, 26, 0.62)';
    ctx.fillRect(0, 0, W, 38);
    ctx.font = '800 15px system-ui';
    ctx.fillStyle = '#fff7ed';
    ctx.textAlign = 'left';
    ctx.fillText(`Wave ${wave}/${WAVES}  ·  ${theme.label}`, 14, 24);

    if (combo >= 2) {
      ctx.textAlign = 'center';
      ctx.fillStyle = comboMult() >= 4 ? '#fbbf24' : '#4ade80';
      ctx.fillText(`${combo} HIT  ·  ×${comboMult()}`, W / 2, 24);
      // Tiny combo decay bar
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(W / 2 - 48, 30, 96, 3);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(W / 2 - 48, 30, 96 * Math.min(1, comboTimer / 4.2), 3);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(`Score ${points}`, W - 14, 24);

    // Wave banner
    if (waveBanner > 0) {
      const a = Math.min(1, waveBanner * 1.4);
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.font = '900 38px system-ui';
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 6;
      const head = wave === WAVES ? 'MOTHERSHIP INCOMING!' : `WAVE ${wave}`;
      ctx.strokeText(head, W / 2, H / 2 - 20);
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(head, W / 2, H / 2 - 20);
      ctx.font = '700 18px system-ui';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(waveSub, W / 2, H / 2 + 12);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  },
};

function drawAlien(ctx: CanvasRenderingContext2D, a: Alien): void {
  const flash = a.hitFlash > 0;
  ctx.save();
  ctx.translate(a.x, a.y);

  // Diver lock-on warning
  if (a.kind === 'diver' && a.telegraph > 0 && a.telegraph < 0.65) {
    ctx.strokeStyle = `rgba(251, 113, 133, ${0.4 + Math.sin(time * 32) * 0.4})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(a.targetX - a.x, ROOF - a.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Hover engine glow underneath
  const hullColor = flash
    ? '#ffffff'
    : a.kind === 'boss'
      ? a.phase === 2
        ? '#f43f5e'
        : '#e879f9'
      : a.kind === 'miniboss'
        ? '#fb923c'
        : a.kind === 'heavy'
          ? '#f59e0b'
          : a.kind === 'splitter'
            ? '#2dd4bf'
            : a.kind === 'diver'
              ? '#fb7185'
              : a.kind === 'shooter'
                ? '#38bdf8'
                : a.kind === 'mini'
                  ? '#a3e635'
                  : '#a78bfa';

  const glow = ctx.createRadialGradient(0, a.r * 0.2, 2, 0, a.r * 0.2, a.r * 1.15);
  glow.addColorStop(0, `${hullColor}66`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, a.r * 0.2, a.r * 1.15, 0, Math.PI * 2);
  ctx.fill();

  // Alien pilot dome
  ctx.fillStyle = flash ? '#fef08a' : a.kind === 'boss' ? '#4ade80' : a.kind === 'diver' ? '#fde047' : '#4ade80';
  ctx.beginPath();
  ctx.ellipse(0, -a.r * 0.28, a.r * 0.54, a.r * 0.52, 0, Math.PI, 0);
  ctx.fill();
  // Glass cockpit sheen
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.ellipse(-a.r * 0.16, -a.r * 0.44, a.r * 0.16, a.r * 0.1, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.fillStyle = '#052e16';
  ctx.beginPath();
  ctx.ellipse(-a.r * 0.18, -a.r * 0.36, a.r * 0.09, a.r * 0.13, 0, 0, Math.PI * 2);
  ctx.ellipse(a.r * 0.18, -a.r * 0.36, a.r * 0.09, a.r * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Saucer hull
  ctx.fillStyle = hullColor;
  ctx.beginPath();
  ctx.ellipse(0, a.r * 0.08, a.r, a.r * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Rim lights
  const lightCount = a.kind === 'boss' ? 7 : a.kind === 'miniboss' ? 5 : 3;
  for (let i = 0; i < lightCount; i++) {
    const lx = ((i / (lightCount - 1)) - 0.5) * a.r * 1.45;
    const on = Math.floor(time * 8 + i) % 2 === 0;
    ctx.fillStyle = on ? '#fef08a' : '#1e293b';
    ctx.beginPath();
    ctx.arc(lx, a.r * 0.1, a.r * 0.085, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drop halo if carrying a tiffin
  if (a.hasDrop) {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, a.r + 5 + Math.sin(time * 10) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // HP bar for multi-HP enemies & bosses
  if (a.max > 1) {
    const bw = a.kind === 'boss' ? 120 : a.kind === 'miniboss' ? 88 : a.r * 1.8;
    const by = a.r * 0.56;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(-bw / 2, by, bw, a.kind === 'boss' ? 7 : 5);
    ctx.fillStyle = a.hp / a.max < 0.35 ? '#fb7185' : '#4ade80';
    ctx.fillRect(-bw / 2, by, bw * (a.hp / a.max), a.kind === 'boss' ? 7 : 5);
  }

  ctx.restore();
}

function drawCooker(ctx: CanvasRenderingContext2D, inSweet: boolean, isCharged: boolean): void {
  const jiggle = charge > 0 ? Math.sin(time * 48) * Math.min(3.5, charge * 2.5) : 0;

  // Cannon barrel (rotates with recoil)
  ctx.save();
  ctx.translate(GUN.x, GUN.y);
  ctx.rotate(angle);
  const bx = -recoil;
  ctx.fillStyle = inSweet ? '#fbbf24' : '#94a3b8';
  ctx.fillRect(bx, -10, 48, 20);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(bx + 6, -7, 36, 5);
  ctx.fillStyle = '#334155';
  ctx.fillRect(bx + 40, -12, 9, 24);
  if (muzzleFlash > 0) {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(bx + 54, 0, 14 + muzzleFlash * 60, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Pressure cooker body
  ctx.save();
  ctx.translate(GUN.x + jiggle * 0.6, GUN.y + 4);

  // Side bakelite handles
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-46, -12, 16, 9);
  ctx.fillRect(30, -12, 16, 9);

  // Steel pot dome
  const potGrad = ctx.createLinearGradient(-32, 0, 32, 0);
  potGrad.addColorStop(0, '#64748b');
  potGrad.addColorStop(0.32, '#e2e8f0');
  potGrad.addColorStop(0.65, '#94a3b8');
  potGrad.addColorStop(1, '#475569');
  ctx.fillStyle = inSweet ? '#fde047' : potGrad;
  ctx.beginPath();
  ctx.ellipse(0, 2, 33, 25, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bolted lid rim
  ctx.fillStyle = '#475569';
  ctx.fillRect(-35, -18, 70, 9);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-32, -16, 64, 3);

  // Whistle weight (bounces when pressurized!)
  const lift = charge > 0 ? Math.abs(Math.sin(time * 24)) * Math.min(8, charge * 6) : 0;
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-6, -28 - lift, 12, 10);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(-4, -22, 8, 5);

  // Radial charge ring with highlighted gold Mega Seeti zone
  if (charge >= 0) {
    const r = 46;
    const startA = -Math.PI / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Sweet-spot marker arc
    ctx.strokeStyle = inSweet ? '#fef08a' : 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = inSweet ? 9 : 6;
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      r,
      startA + Math.PI * 2 * (SWEET_START / AUTO_FIRE),
      startA + Math.PI * 2 * (SWEET_END / AUTO_FIRE),
    );
    ctx.stroke();

    // Active progress arc
    ctx.strokeStyle = inSweet ? '#fde047' : isCharged ? '#38bdf8' : '#4ade80';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, r, startA, startA + Math.PI * 2 * Math.min(1, charge / AUTO_FIRE));
    ctx.stroke();
  }

  ctx.restore();
}

run(game, 'space-chowkidar:best');
