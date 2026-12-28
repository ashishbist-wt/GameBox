import type {
  BossPart,
  BridgeSegment,
  CapsuleType,
  Enemy,
  EnemyKind,
  PalmProp,
  Platform,
  WaterZone,
  Waterfall,
} from './types';

export const VIEW_W = 640;
export const VIEW_H = 360;
export const WORLD_WIDTH = 4200;
export const BOSS_LOCK_X = 3560;
export const BOSS_WALL_X = 4065;
export const GROUND_Y = 300;
export const WATER_Y = 326;

export interface StageBlueprint {
  platforms: Platform[];
  bridge: BridgeSegment[];
  waterZones: WaterZone[];
  waterfalls: Waterfall[];
  palms: PalmProp[];
  enemies: Enemy[];
  bossParts: BossPart[];
}

export function buildStage(loop: number): StageBlueprint {
  const hpScale = 1 + (loop - 1) * 0.45;
  let nextId = 1;

  const makeEnemy = (
    kind: EnemyKind,
    x: number,
    y: number,
    dropCapsule?: CapsuleType,
  ): Enemy => {
    let w = 20;
    let h = 34;
    let hp = 1;
    let vx = 0;
    if (kind === 'runner') {
      w = 18;
      h = 34;
      hp = Math.round(1 * hpScale);
      vx = -92 - (loop - 1) * 14;
    } else if (kind === 'sniper') {
      w = 20;
      h = 30;
      hp = Math.round(2 * hpScale);
    } else if (kind === 'turret') {
      w = 28;
      h = 24;
      hp = Math.round(7 * hpScale);
    } else if (kind === 'wallGun') {
      w = 24;
      h = 24;
      hp = Math.round(6 * hpScale);
    } else if (kind === 'pod') {
      w = 26;
      h = 18;
      hp = 1;
      vx = 112;
    }

    return {
      id: nextId++,
      kind,
      x,
      y,
      w,
      h,
      vx,
      vy: 0,
      hp,
      maxHp: hp,
      facing: kind === 'pod' ? 1 : -1,
      fireTimer: 0.7 + Math.random() * 1.1,
      flashTimer: 0,
      anim: Math.random() * 6,
      grounded: false,
      dropCapsule,
      baseY: y,
      angle: Math.PI,
      active: false,
    };
  };

  // Water gaps underneath bridge & jungle pools
  const waterZones: WaterZone[] = [
    { x: 560, w: 180 },
    { x: 1490, w: 860 }, // Iconic river beneath exploding bridge
    { x: 2740, w: 160 },
  ];

  // Scenic parallax waterfalls
  const waterfalls: Waterfall[] = [
    { x: 420, w: 68, topY: 72 },
    { x: 1120, w: 82, topY: 56 },
    { x: 1900, w: 94, topY: 48 },
    { x: 2820, w: 72, topY: 64 },
  ];

  // Solid & one-way multi-tier platforms across all 4 zones
  const platforms: Platform[] = [
    // Zone 1: Jungle Perimeter (0..1490)
    { x: 0, y: GROUND_Y, w: 560, h: 64, kind: 'ground', oneWay: false },
    { x: 560, y: 266, w: 180, h: 12, kind: 'wood', oneWay: true }, // plank over jungle stream
    { x: 740, y: GROUND_Y, w: 750, h: 64, kind: 'ground', oneWay: false },

    // Elevated jungle walkways & cliff ledges
    { x: 190, y: 232, w: 180, h: 12, kind: 'wood', oneWay: true },
    { x: 410, y: 186, w: 140, h: 12, kind: 'rock', oneWay: true },
    { x: 790, y: 234, w: 190, h: 12, kind: 'wood', oneWay: true },
    { x: 960, y: 174, w: 140, h: 12, kind: 'rock', oneWay: true },
    { x: 1140, y: 226, w: 220, h: 12, kind: 'wood', oneWay: true },
    { x: 1320, y: 168, w: 120, h: 12, kind: 'steel', oneWay: true },

    // Zone 2: Exploding Bridge approaches (1490..2350)
    // Main bridge segments are in `bridge[]`! Add two floating high rock ledges for bonus risk-reward
    { x: 1710, y: 196, w: 110, h: 12, kind: 'rock', oneWay: true },
    { x: 2050, y: 196, w: 110, h: 12, kind: 'rock', oneWay: true },

    // Zone 3: Outpost & Cliffside Bunkers (2350..3560)
    { x: 2350, y: GROUND_Y, w: 390, h: 64, kind: 'ground', oneWay: false },
    { x: 2740, y: 262, w: 160, h: 12, kind: 'steel', oneWay: true },
    { x: 2900, y: GROUND_Y, w: 1300, h: 64, kind: 'ground', oneWay: false },

    { x: 2430, y: 232, w: 160, h: 12, kind: 'steel', oneWay: true },
    { x: 2610, y: 178, w: 120, h: 12, kind: 'steel', oneWay: true },
    { x: 2960, y: 232, w: 210, h: 12, kind: 'steel', oneWay: true },
    { x: 3180, y: 174, w: 160, h: 12, kind: 'steel', oneWay: true },
    { x: 3370, y: 228, w: 150, h: 12, kind: 'steel', oneWay: true },

    // Zone 4: Steel Fortress Boss Arena (3560..4200)
    { x: 3630, y: 232, w: 150, h: 12, kind: 'steel', oneWay: true },
    { x: 3820, y: 202, w: 130, h: 12, kind: 'steel', oneWay: true },
    { x: 3690, y: 156, w: 110, h: 12, kind: 'steel', oneWay: true },
  ];

  // Iconic sequential exploding bridge (10 segments spanning x=1490..2350)
  const bridge: BridgeSegment[] = [];
  const segCount = 10;
  const segW = 86;
  for (let i = 0; i < segCount; i++) {
    bridge.push({
      x: 1490 + i * segW,
      y: GROUND_Y,
      w: segW,
      state: 'solid',
      timer: 0,
      triggered: false,
    });
  }

  // Lush palm trees along the jungle background
  const palms: PalmProp[] = [
    { x: 80, y: GROUND_Y, scale: 1.1, flip: false },
    { x: 260, y: GROUND_Y, scale: 0.92, flip: true },
    { x: 520, y: GROUND_Y, scale: 1.05, flip: false },
    { x: 785, y: GROUND_Y, scale: 1.18, flip: true },
    { x: 1020, y: GROUND_Y, scale: 0.95, flip: false },
    { x: 1290, y: GROUND_Y, scale: 1.12, flip: true },
    { x: 1455, y: GROUND_Y, scale: 0.88, flip: false },
    { x: 2410, y: GROUND_Y, scale: 1.04, flip: false },
    { x: 2680, y: GROUND_Y, scale: 0.96, flip: true },
    { x: 3010, y: GROUND_Y, scale: 0.9, flip: false },
    { x: 3290, y: GROUND_Y, scale: 1.08, flip: true },
  ];

  // Handcrafted enemy & weapon pod encounters!
  const enemies: Enemy[] = [
    // Zone 1 opening rush + early Machine Gun & iconic Spread Gun!
    makeEnemy('pod', 220, 128, 'M'),
    makeEnemy('sniper', 465, 186 - 30),
    makeEnemy('turret', 625, GROUND_Y - 24, undefined),
    makeEnemy('runner', 690, GROUND_Y - 34),
    makeEnemy('turret', 860, 234 - 24, 'S'),
    makeEnemy('pod', 910, 118, 'S'),
    makeEnemy('sniper', 1020, 174 - 30),
    makeEnemy('runner', 1120, GROUND_Y - 34),
    makeEnemy('turret', 1245, 226 - 24),
    makeEnemy('sniper', 1370, 168 - 30),
    makeEnemy('wallGun', 1420, GROUND_Y - 24, 'RAPID'),

    // Zone 2: Exploding Bridge gauntlet!
    makeEnemy('pod', 1560, 124, 'L'),
    makeEnemy('runner', 1780, GROUND_Y - 34),
    makeEnemy('sniper', 1755, 196 - 30),
    makeEnemy('runner', 1940, GROUND_Y - 34),
    makeEnemy('pod', 2000, 130, 'B'),
    makeEnemy('sniper', 2095, 196 - 30),
    makeEnemy('runner', 2210, GROUND_Y - 34),

    // Zone 3: Outpost & Bunker assault
    makeEnemy('turret', 2495, 232 - 24),
    makeEnemy('pod', 2520, 120, 'F'),
    makeEnemy('sniper', 2655, 178 - 30),
    makeEnemy('wallGun', 2710, GROUND_Y - 24, 'S'),
    makeEnemy('turret', 3020, 232 - 24),
    makeEnemy('runner', 3100, GROUND_Y - 34),
    makeEnemy('sniper', 3240, 174 - 30),
    makeEnemy('turret', 3320, GROUND_Y - 24),
    makeEnemy('pod', 3330, 112, 'M'),
    makeEnemy('sniper', 3435, 228 - 30),
    makeEnemy('wallGun', 3510, GROUND_Y - 24, 'RAPID'),

    // Pre-boss bonus Spread pod if player lost it
    makeEnemy('pod', 3620, 118, 'S'),
  ];

  // Zone 4: Iconic Steel Fortress Wall Boss!
  const bossParts: BossPart[] = [
    {
      id: 'cannonTop',
      x: BOSS_WALL_X - 18,
      y: 138,
      w: 38,
      h: 24,
      hp: Math.round(18 * hpScale),
      maxHp: Math.round(18 * hpScale),
      fireTimer: 1.1,
      flashTimer: 0,
      alive: true,
    },
    {
      id: 'cannonBot',
      x: BOSS_WALL_X - 18,
      y: 192,
      w: 38,
      h: 24,
      hp: Math.round(18 * hpScale),
      maxHp: Math.round(18 * hpScale),
      fireTimer: 1.75,
      flashTimer: 0,
      alive: true,
    },
    {
      id: 'sniperHatch',
      x: BOSS_WALL_X + 20,
      y: 78,
      w: 32,
      h: 34,
      hp: Math.round(16 * hpScale),
      maxHp: Math.round(16 * hpScale),
      fireTimer: 2.0,
      flashTimer: 0,
      alive: true,
    },
    {
      id: 'core',
      x: BOSS_WALL_X - 10,
      y: 238,
      w: 34,
      h: 58,
      hp: Math.round(52 * hpScale),
      maxHp: Math.round(52 * hpScale),
      fireTimer: 1.4,
      flashTimer: 0,
      alive: true,
    },
  ];

  return { platforms, bridge, waterZones, waterfalls, palms, enemies, bossParts };
}
