export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'shift_clear'
  | 'gameover';

export type TrainPhase = 'arriving' | 'docked' | 'warning' | 'departing' | 'away';

export type SpiceId = 'adrak' | 'elaichi' | 'masala' | 'cheeni';

export type CupStyle = 'glass' | 'kulhad';

export type BurnerState = 'empty' | 'brewing' | 'ready' | 'overboiling' | 'burnt';

export type PassengerArchetypeId = 'babu' | 'student' | 'dadi' | 'uncle' | 'rush';

export interface BrewContent {
  spices: SpiceId[];
  progress: number; // 0 -> 1+ (0.65..0.98 is golden ready; >1.0 overboiling; >=1.45 burnt)
  froth: number; // 0..1 quality bonus from meter-chai pulls
  frothPulls: number;
  pullAnim: number; // 0..1 animation timer when pulling high arc
  cupStyle: CupStyle;
}

export interface Burner {
  index: number;
  state: BurnerState;
  brew: BrewContent | null;
  flamePhase: number;
  wobble: number;
  shake: number;
  boilSoundCooldown: number;
}

export interface ReadyCup {
  spices: SpiceId[];
  froth: number;
  cupStyle: CupStyle;
  perfect: boolean;
  warmth: number; // 1 -> 0 over time on rack (still servable, slight tip decay)
}

export interface RackSlot {
  index: number;
  cup: ReadyCup | null;
  bounce: number;
}

export interface PassengerOrder {
  spices: SpiceId[];
  cupStyle: CupStyle;
  wantsBiscuit: boolean;
  biscuitServed: boolean;
  label: string;
  basePay: number;
}

export interface Passenger {
  id: number;
  windowIndex: number;
  archetype: PassengerArchetypeId;
  name: string;
  shirtColor: string;
  accentColor: string;
  skinTone: string;
  hairColor: string;
  gender: 'm' | 'f';
  hasGlasses: boolean;
  hasMustache: boolean;
  hasHeadphones: boolean;
  order: PassengerOrder;
  patience: number; // 0..1
  maxPatience: number;
  status: 'waiting' | 'served' | 'leaving_angry' | 'leaving_happy';
  bobPhase: number;
  enterAnim: number; // 0..1 slide in
  reactAnim: number; // 0..1 happy/angry bounce
  serveFlash: number;
}

export interface FlyingItem {
  id: number;
  kind: 'chai' | 'biscuit';
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  progress: number; // 0..1
  duration: number;
  arcHeight: number;
  cupStyle: CupStyle;
  spices: SpiceId[];
  targetPassengerId: number;
  perfect: boolean;
  froth: number;
  isKulhadMatch: boolean;
  rotation: number;
  onArrive?: () => void;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  alpha: number;
  kind: 'steam' | 'spark' | 'drop' | 'smoke' | 'confetti' | 'ring' | 'bubble';
  gravity: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface StationConfig {
  index: number;
  name: string;
  hindi: string;
  targetCash: number;
  windows: number;
  trainStaySec: number;
  warningSec: number;
  brewSpeed: number; // progress per second
  burnGraceSec: number; // seconds overboiling before burning
  patienceSec: number; // base patience per passenger
  unlockedSpices: SpiceId[];
  allowDoubleSpice: boolean;
  kulhadChance: number;
  biscuitChance: number;
  skyTop: string;
  skyMid: string;
  skyBot: string;
  pillarColor: string;
  signBg: string;
  signBorder: string;
  ambientGlow: string;
  lampOn: boolean;
  isRainy: boolean;
  trainsInShift: number;
  tagline: string;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LayoutMetrics {
  w: number;
  h: number;
  isCompact: boolean;
  skyH: number;
  platformY: number;
  trainY: number;
  trainH: number;
  windowRects: Rect[];
  counterTopY: number;
  counterH: number;
  burnerRects: Rect[];
  rackRects: Rect[];
  kulhadRect: Rect;
  biscuitRect: Rect;
  dumpRect: Rect;
  trayRects: Record<'base' | SpiceId, Rect>;
  heldIndicator: { x: number; y: number };
}

export interface HudSnapshot {
  phase: GamePhase;
  stationName: string;
  stationHindi: string;
  shiftNumber: number;
  cash: number;
  shiftCash: number;
  targetCash: number;
  lives: number;
  maxLives: number;
  combo: number;
  bestCombo: number;
  cupsServed: number;
  perfectCount: number;
  trainPhase: TrainPhase;
  trainTimer: number;
  trainMaxTimer: number;
  trainsCleared: number;
  bestCash: number;
  bestCups: number;
  selectedBurner: number | null;
  heldCup: ReadyCup | null;
  kulhadMode: boolean;
  biscuitArmed: boolean;
  unlockedSpices: SpiceId[];
  muted: boolean;
  endless: boolean;
  lastTipText: string;
  failReason: string;
  shiftBonus: number;
}

export type GameActionSource = 'pointer' | 'keyboard';
