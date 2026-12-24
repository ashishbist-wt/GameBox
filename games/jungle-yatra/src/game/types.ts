export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

export type BiomeId = 'village' | 'bamboo' | 'river' | 'ruins' | 'ridge';

export type AnimalKind = 'cobra' | 'monkey' | 'croc' | 'bhalu' | 'tiger';

export type LadderKind = 'vine' | 'bamboo' | 'lotus' | 'tortoise';

export type PickupKind = 'marigold' | 'mango' | 'shieldCharm' | 'fluteCharm';

export type PowerId = 'dash' | 'shield' | 'flute' | 'gulli';

export interface BeastPowerMeta {
  kind: AnimalKind;
  name: string;
  moveName: string;
  icon: string;
  color: string;
  accent: string;
  maxCharges: number;
  passiveLabel: string;
}

export const BEAST_POWERS: Record<AnimalKind, BeastPowerMeta> = {
  monkey: {
    kind: 'monkey',
    name: 'Monkey Spirit',
    moveName: 'Vine Swing',
    icon: '🐒',
    color: '#d97706',
    accent: '#fde68a',
    maxCharges: 4,
    passiveLabel: 'Higher Jump',
  },
  cobra: {
    kind: 'cobra',
    name: 'Cobra Spirit',
    moveName: 'Venom Spit',
    icon: '🐍',
    color: '#16a34a',
    accent: '#86efac',
    maxCharges: 5,
    passiveLabel: 'Piercing Spit',
  },
  croc: {
    kind: 'croc',
    name: 'Croc Spirit',
    moveName: 'Tidal Snap',
    icon: '🐊',
    color: '#0891b2',
    accent: '#67e8f9',
    maxCharges: 4,
    passiveLabel: 'Water Walk',
  },
  bhalu: {
    kind: 'bhalu',
    name: 'Bhalu Spirit',
    moveName: 'Ground Slam',
    icon: '🐻',
    color: '#b45309',
    accent: '#fcd34d',
    maxCharges: 3,
    passiveLabel: '½ Knockback',
  },
  tiger: {
    kind: 'tiger',
    name: 'Tiger Spirit',
    moveName: 'Apex Pounce',
    icon: '🐯',
    color: '#ea580c',
    accent: '#fdba74',
    maxCharges: 3,
    passiveLabel: 'Fast Sprint',
  },
};

export interface EquippedBeastPower {
  kind: AnimalKind;
  charges: number;
  maxCharges: number;
  permanent?: boolean;
}

export interface BossHudInfo {
  name: string;
  hindi: string;
  kind: AnimalKind;
  stage: number;
  hp: number;
  maxHp: number;
  rewardMove: string;
}

export interface SpiritOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: AnimalKind;
  life: number;
}

export interface VenomProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  alive: boolean;
}

export interface TidalWave {
  x: number;
  y: number;
  vx: number;
  dir: 1 | -1;
  r: number;
  life: number;
  maxLife: number;
  hitIds: number[];
}

export interface ShockwaveRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  alpha: number;
}

export interface VineSwingState {
  anchorX: number;
  anchorY: number;
  length: number;
  angle: number;
  angVel: number;
  timer: number;
  facing: 1 | -1;
}

export interface BiomeDef {
  id: BiomeId;
  name: string;
  hindi: string;
  startMilestone: number;
  endMilestone: number;
  skyTop: string;
  skyMid: string;
  skyBot: string;
  sunColor: string;
  hillFar: string;
  hillNear: string;
  groundTop: string;
  groundMid: string;
  groundBot: string;
  accent: string;
}

export const WORLD = {
  totalMilestones: 100,
  milestonePx: 180,
  startX: 160,
  groundY: 0, // world-space floor y = 0; positive y is DOWN, negative y is UP
  gravity: 1950,
  runSpeed: 315,
  dashSpeed: 740,
  diceBoostSpeed: 680,
  jumpVel: -670,
  doubleJumpVel: -600,
  playerW: 34,
  playerH: 58,
  playerCrouchH: 34,
  maxHearts: 5,
  coyoteTime: 0.12,
  jumpBufferTime: 0.12,
  dashDuration: 0.28,
  dashCooldown: 3.0,
  shieldDuration: 5.0,
  shieldCooldown: 8.5,
  fluteDuration: 4.5,
  fluteCooldown: 7.5,
  fluteRadius: 340,
  gulliCooldown: 0.9,
  gulliSpeed: 760,
} as const;

export function milestoneToX(m: number): number {
  return WORLD.startX + (m - 1) * WORLD.milestonePx;
}

export function xToMilestone(x: number): number {
  const m = 1 + (x - WORLD.startX) / WORLD.milestonePx;
  return Math.max(1, Math.min(WORLD.totalMilestones, m));
}

export const FINISH_X = milestoneToX(WORLD.totalMilestones);

export const BIOMES: BiomeDef[] = [
  {
    id: 'village',
    name: 'Village Edge',
    hindi: 'गाँव की पगडंडी',
    startMilestone: 1,
    endMilestone: 20,
    skyTop: '#2f6d9e',
    skyMid: '#7cb7cf',
    skyBot: '#f8d79b',
    sunColor: '#fff2a6',
    hillFar: '#4c7a62',
    hillNear: '#326345',
    groundTop: '#5ca140',
    groundMid: '#8a5d32',
    groundBot: '#4c3119',
    accent: '#fbbf24',
  },
  {
    id: 'bamboo',
    name: 'Bamboo Grove',
    hindi: 'बाँस वन',
    startMilestone: 21,
    endMilestone: 40,
    skyTop: '#164d47',
    skyMid: '#2d7a64',
    skyBot: '#a7dba5',
    sunColor: '#e6ffbe',
    hillFar: '#1b5748',
    hillNear: '#154434',
    groundTop: '#4c9e47',
    groundMid: '#59422b',
    groundBot: '#2e2115',
    accent: '#34d399',
  },
  {
    id: 'river',
    name: 'Monsoon River',
    hindi: 'वर्षा नदी',
    startMilestone: 41,
    endMilestone: 60,
    skyTop: '#1e3550',
    skyMid: '#3a6882',
    skyBot: '#94c4c9',
    sunColor: '#dbeafe',
    hillFar: '#2c4d5a',
    hillNear: '#213f49',
    groundTop: '#4b8c6b',
    groundMid: '#4f4842',
    groundBot: '#2b2824',
    accent: '#38bdf8',
  },
  {
    id: 'ruins',
    name: 'Ancient Ruins',
    hindi: 'प्राचीन खंडहर',
    startMilestone: 61,
    endMilestone: 80,
    skyTop: '#3e2d5c',
    skyMid: '#945753',
    skyBot: '#f0b673',
    sunColor: '#fde68a',
    hillFar: '#543c4f',
    hillNear: '#3d2a37',
    groundTop: '#7fa14d',
    groundMid: '#8a6b52',
    groundBot: '#4a3529',
    accent: '#f59e0b',
  },
  {
    id: 'ridge',
    name: "Tiger's Ridge",
    hindi: 'शेर की चोटी',
    startMilestone: 81,
    endMilestone: 100,
    skyTop: '#2b183d',
    skyMid: '#9e2a3b',
    skyBot: '#f59e3d',
    sunColor: '#ffdd6b',
    hillFar: '#5b1e36',
    hillNear: '#381526',
    groundTop: '#6b8f38',
    groundMid: '#6e3d28',
    groundBot: '#381d14',
    accent: '#fb7185',
  },
];

export function getBiomeForMilestone(m: number): BiomeDef {
  for (const b of BIOMES) {
    if (m <= b.endMilestone) return b;
  }
  return BIOMES[BIOMES.length - 1];
}

export interface Platform {
  id: number;
  x: number;
  y: number; // top surface y (negative = elevated above ground)
  w: number;
  h: number;
  style: 'wood' | 'bamboo' | 'stone' | 'ruin' | 'lily' | 'branch';
  oneWay: boolean;
}

export interface RiverGap {
  x: number;
  w: number;
}

export interface LadderShortcut {
  id: number;
  fromMilestone: number;
  toMilestone: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  kind: LadderKind;
  used: boolean;
  pulsePhase: number;
}

export interface DiceShrine {
  id: number;
  milestone: number;
  x: number;
  y: number;
  used: boolean;
  rolling: boolean;
  rollTimer: number;
  displayFace: number;
  finalFace: number;
  glowTimer: number;
}

export type AnimalState = 'patrol' | 'alert' | 'attack' | 'recover' | 'sleep' | 'stunned';

export interface Animal {
  id: number;
  kind: AnimalKind;
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  state: AnimalState;
  stateTimer: number;
  attackCooldown: number;
  knockbackMilestones: number;
  animTime: number;
  hitFlash: number;
  hasDealtHit: boolean;
  hp: number;
  maxHp: number;
  defeated: boolean;
  isBoss?: boolean;
  bossName?: string;
  bossHindi?: string;
  bossStage?: number;
  scale?: number;
  gateX?: number;
}

export interface CoconutProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  rot: number;
  alive: boolean;
}

export interface PebbleProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  alive: boolean;
}

export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  bobPhase: number;
  collected: boolean;
}

export interface FluteWave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'leaf' | 'note' | 'star' | 'ring';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface AmbientMote {
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
}

export interface PowerCooldowns {
  dash: number;
  shield: number;
  flute: number;
  gulli: number;
}

export interface Player {
  x: number; // center x
  y: number; // feet y
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpsLeft: number;
  crouching: boolean;
  dashTimer: number;
  diceBoostTimer: number;
  diceBoostTargetX: number;
  shieldTimer: number;
  flutePoseTimer: number;
  gulliPoseTimer: number;
  invulnTimer: number;
  knockbackTimer: number;
  ladderActive: LadderShortcut | null;
  ladderT: number;
  ladderFromX: number;
  ladderFromY: number;
  vineSwing: VineSwingState | null;
  pounceTimer: number;
  slamActive: boolean;
  beastPower: EquippedBeastPower | null;
  beastCooldown: number;
  squashX: number;
  squashY: number;
  runCycle: number;
  scarf: { x: number; y: number }[];
  hearts: number;
  maxHearts: number;
}

export interface RunStats {
  elapsedSec: number;
  score: number;
  bestScore: number;
  bestTimeSec: number | null;
  furthestMilestone: number;
  currentMilestone: number;
  marigolds: number;
  laddersClimbed: number;
  diceRolled: number;
  highestRoll: number;
  animalsAvoidedOrBeaten: number;
  animalsDefeated: number;
  bossesDefeated: number;
  beastPowersUsed: number;
  timesKnockedBack: number;
  hitsTaken: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  milestone: number;
  furthestMilestone: number;
  biomeName: string;
  biomeHindi: string;
  hearts: number;
  maxHearts: number;
  score: number;
  bestScore: number;
  elapsedSec: number;
  bestTimeSec: number | null;
  marigolds: number;
  muted: boolean;
  cooldowns: PowerCooldowns;
  shieldActive: boolean;
  dashActive: boolean;
  beastPower: EquippedBeastPower | null;
  beastCooldown: number;
  unlockedSpirits: AnimalKind[];
  activeBoss: BossHudInfo | null;
  diceRollingText: string | null;
  zoneBanner: { name: string; hindi: string; milestone: number } | null;
  stats: RunStats;
  failReason: string;
}

export interface InputState {
  left: boolean;
  right: boolean;
  down: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
  dashPressed: boolean;
  shieldPressed: boolean;
  flutePressed: boolean;
  gulliPressed: boolean;
  beastPressed: boolean;
}
