export type WeaponType = 'R' | 'M' | 'S' | 'L' | 'F';
export type CapsuleType = 'M' | 'S' | 'L' | 'F' | 'RAPID' | 'B';
export type GamePhase = 'title' | 'playing' | 'paused' | 'stageClear' | 'gameover';

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'ground' | 'wood' | 'steel' | 'rock';
  oneWay: boolean;
}

export interface BridgeSegment {
  x: number;
  y: number;
  w: number;
  state: 'solid' | 'shaking' | 'exploded';
  timer: number;
  triggered: boolean;
}

export interface WaterZone {
  x: number;
  w: number;
}

export interface Waterfall {
  x: number;
  w: number;
  topY: number;
}

export interface PalmProp {
  x: number;
  y: number;
  scale: number;
  flip: boolean;
}

export interface Player {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  aimX: number;
  aimY: number;
  grounded: boolean;
  crouching: boolean;
  onWater: boolean;
  jumping: boolean;
  spinAngle: number;
  runCycle: number;
  dropThroughTimer: number;
  invulnTimer: number;
  barrierTimer: number;
  fireCooldown: number;
  rapidLevel: number;
  weapon: WeaponType;
  lives: number;
  muzzleTimer: number;
  deadTimer: number;
  headbandPhase: number;
}

export type EnemyKind = 'runner' | 'sniper' | 'turret' | 'wallGun' | 'pod';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  facing: 1 | -1;
  fireTimer: number;
  flashTimer: number;
  anim: number;
  grounded: boolean;
  dropCapsule?: CapsuleType;
  baseY?: number;
  angle: number;
  active: boolean;
}

export interface Capsule {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: CapsuleType;
  life: number;
  bob: number;
}

export interface Bullet {
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  weapon: WeaponType | 'E';
  pierce: boolean;
  life: number;
  age: number;
  baseX?: number;
  baseY?: number;
  dirX?: number;
  dirY?: number;
}

export interface BossPart {
  id: 'core' | 'cannonTop' | 'cannonBot' | 'sniperHatch';
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  fireTimer: number;
  flashTimer: number;
  alive: boolean;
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
  kind: 'smoke' | 'fire' | 'spark' | 'shell' | 'debris' | 'splash';
  rot: number;
  vrot: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface GameSnapshot {
  phase: GamePhase;
  time: number;
  camX: number;
  shakeX: number;
  shakeY: number;
  score: number;
  highScore: number;
  loop: number;
  bestLoop: number;
  kills: number;
  konamiActive: boolean;
  stageClearTimer: number;
  bannerText: string;
  bannerTimer: number;
  bossActive: boolean;
  bossHpRatio: number;
  player: Player;
  platforms: Platform[];
  bridge: BridgeSegment[];
  waterZones: WaterZone[];
  waterfalls: Waterfall[];
  palms: PalmProp[];
  enemies: Enemy[];
  bossParts: BossPart[];
  bossWallX: number;
  capsules: Capsule[];
  bullets: Bullet[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  flashWhite: number;
}
