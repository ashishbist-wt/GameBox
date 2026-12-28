export type PieceType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

export type SpecialGem = 'blast' | 'laser' | 'wild';

export type GameMode = 'marathon' | 'sprint' | 'blitz';

export type GamePhase = 'title' | 'countdown' | 'playing' | 'paused' | 'gameover';

export type Rotation = 0 | 1 | 2 | 3;

export interface Cell {
  color: PieceType;
  gem?: SpecialGem;
  fever?: boolean;
  flash?: number;
}

export interface ActivePiece {
  type: PieceType;
  rotation: Rotation;
  x: number;
  y: number;
  /** Index into the 4 cells of the piece holding a special gem, if any. */
  gemCellIndex: number;
  gemType?: SpecialGem;
  fever: boolean;
  lastAction: 'move' | 'rotate' | 'drop' | 'spawn';
  lastKickIndex: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  glow: string;
  alpha: number;
  life: number;
  maxLife: number;
  rot: number;
  vrot: number;
  shape: 'shard' | 'spark' | 'ring' | 'confetti';
  gravity: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  sub?: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface BeamEffect {
  row: number;
  color: string;
  life: number;
  maxLife: number;
  thickness: number;
}

export interface DropTrail {
  x: number;
  yStart: number;
  yEnd: number;
  width: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface BoardSnapshot {
  phase: GamePhase;
  mode: GameMode;
  board: (Cell | null)[][];
  active: ActivePiece | null;
  ghostY: number;
  hold: { type: PieceType; gemType?: SpecialGem; fever?: boolean } | null;
  canHold: boolean;
  next: Array<{ type: PieceType; gemType?: SpecialGem; fever?: boolean }>;
  score: number;
  bestScore: number;
  bestSprintMs: number | null;
  level: number;
  lines: number;
  targetLines: number;
  combo: number;
  maxCombo: number;
  b2b: number;
  tspins: number;
  tetrises: number;
  gemsTriggered: number;
  piecesPlaced: number;
  elapsedMs: number;
  blitzRemainingMs: number;
  overdriveCharge: number; // 0..100
  overdriveActive: boolean;
  overdriveRemainingMs: number;
  overdriveMaxMs: number;
  overdriveSaves: number;
  clearingRows: number[];
  clearTimer: number;
  clearDuration: number;
  countdownValue: number;
  countdownFrac: number;
  shakeX: number;
  shakeY: number;
  boardPulse: number;
  boardPulseColor: string;
  lockProgress: number; // 0..1
  showGhost: boolean;
  isNewBest: boolean;
  sprintCompleted: boolean;
  particles: Particle[];
  floatingTexts: FloatingText[];
  beams: BeamEffect[];
  dropTrails: DropTrail[];
  shockwaves: Shockwave[];
  themeIndex: number;
  warningLevel: number; // 0..1 when stack is high
  time: number;
  lastCallout: string;
  lastCalloutTimer: number;
}

export interface SavedData {
  bestMarathon: number;
  bestBlitz: number;
  bestSprintMs: number | null;
  muted: boolean;
  musicOn: boolean;
  showGhost: boolean;
  lastMode: GameMode;
}

export interface EndResult {
  mode: GameMode;
  score: number;
  lines: number;
  level: number;
  maxCombo: number;
  tspins: number;
  tetrises: number;
  gemsTriggered: number;
  overdriveSaves: number;
  piecesPlaced: number;
  elapsedMs: number;
  isNewBest: boolean;
  sprintCompleted: boolean;
}
