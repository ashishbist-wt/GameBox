export type IngredientId =
  | 'murmura'
  | 'aloo'
  | 'pyaaz'
  | 'imli'
  | 'teekhi'
  | 'nimbu'
  | 'sev';

export interface IngredientDef {
  id: IngredientId;
  key: number; // 1–7
  name: string;
  shortName: string;
  roleTag: string;
  color: string;
  accentColor: string;
  shadowColor: string;
  /** Relative mass affecting cone tilt torque */
  weight: number;
  /** Vertical stack thickness inside the cone (logical px) */
  layerHeight: number;
  /** How well this layer resists sliding/wobbling (0–1) */
  grip: number;
  /** How strongly it dampens angular velocity on landing (0 = none, higher = calmer) */
  stabilizeFactor: number;
  /** Moisture contribution (positive = soggy over time, negative = freshens) */
  moisture: number;
  /** Instant freshness restore on drop */
  freshBoost: number;
  /** Zesty bonus points when included */
  zestBonus: number;
  /** Whether it's a liquid drizzle rather than chunky scoop */
  isLiquid: boolean;
}

export interface OrderTemplate {
  id: string;
  title: string;
  note: string;
  minWave: number;
  patienceSec: number;
  recipe: IngredientId[];
}

export interface Order {
  id: number;
  title: string;
  note: string;
  recipe: IngredientId[];
  patienceMax: number;
  patience: number;
  wave: number;
  /** Swing animation state on the brass rail */
  swingAngle: number;
  swingVel: number;
  enterProgress: number;
}

export interface StackedLayer {
  id: IngredientId;
  /** Horizontal offset from cone centerline in cone-local coords */
  offsetX: number;
  /** Slight organic rotation */
  rot: number;
  /** Visual squash/stretch progress (0 = settled, >0 = springing) */
  squash: number;
  squashVel: number;
  /** Stable random seed for deterministic hand-crafted shapes */
  seed: number;
  /** Whether glued by an imli layer above/below */
  glued: boolean;
  /** Time spent inside the cone (for crispness decay on wet stacks) */
  age: number;
}

export interface FallingItem {
  id: IngredientId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  targetOffsetX: number;
  seed: number;
  scale: number;
  fromBowl: boolean;
  age: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  accent?: string;
  alpha: number;
  life: number;
  maxLife: number;
  rot: number;
  vRot: number;
  gravity: number;
  shape: 'grain' | 'cube' | 'drop' | 'strand' | 'spark' | 'ring' | 'confetti' | 'scrap';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export type Rating = 'PERFECT!' | 'TASTY!' | 'MESSY!' | 'WRONG!';

export type GameMode = 'title' | 'playing' | 'paused' | 'gameover';

export interface EvaluationResult {
  rating: Rating;
  accuracy: number; // 0..1
  exactMatch: boolean;
  matchedCount: number;
  crispness: number; // 0..1
  speedPct: number; // 0..1
  balancePct: number; // 0..1
  zestBonus: number;
  points: number;
  comboAdded: boolean;
  loseNapkin: boolean;
}

export interface GameStats {
  score: number;
  bestScore: number;
  isNewBest: boolean;
  wave: number;
  served: number;
  perfects: number;
  maxCombo: number;
  spills: number;
  reason: 'spill' | 'patience' | 'wrong';
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BowlHitbox {
  id: IngredientId;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  key: number;
}

export interface CounterActionHitbox {
  id: 'bell' | 'undo' | 'clear';
  cx: number;
  cy: number;
  r: number;
  label: string;
  keyHint: string;
}

export interface Layout {
  width: number;
  height: number;
  isPortrait: boolean;
  counterY: number;
  railY: number;
  conePivotX: number;
  conePivotY: number;
  coneHeight: number;
  coneTopHalfW: number;
  coneBottomHalfW: number;
  ticketRect: Rect;
  nextTicketRect: Rect;
  bowls: BowlHitbox[];
  actions: CounterActionHitbox[];
  scale: number;
}

export interface HudSnapshot {
  mode: GameMode;
  score: number;
  bestScore: number;
  wave: number;
  combo: number;
  napkins: number;
  maxNapkins: number;
  served: number;
  muted: boolean;
  stats: GameStats | null;
}
