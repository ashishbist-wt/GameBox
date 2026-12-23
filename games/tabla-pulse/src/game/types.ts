export type LaneId = 0 | 1 | 2 | 3;

export type DrumSide = 'bayan' | 'dayan';

export type ZoneRole = 'rim' | 'center';

export type GamePhase = 'title' | 'playing' | 'paused' | 'stage_clear' | 'gameover' | 'victory';

export type JudgementKind = 'perfect' | 'great' | 'good' | 'miss';

export type BolCode = 'GHE' | 'KA' | 'TIN' | 'NA' | 'DHA' | 'DHIN';

export interface ZoneMeta {
  lane: LaneId;
  drum: DrumSide;
  role: ZoneRole;
  key: string;
  altKeys: string[];
  bol: BolCode;
  bolHi: string;
  label: string;
  color: string;
  glow: string;
  rimTint: string;
}

export interface SkyPalette {
  top: string;
  mid: string;
  horizon: string;
  cityFar: string;
  cityNear: string;
  accent: string;
  stringLight: string;
  carpetBase: string;
  carpetBorder: string;
  lightning: boolean;
  stars: number;
  warmth: number;
}

export interface StageConfig {
  id: string;
  index: number;
  name: string;
  hindiName: string;
  talaName: string;
  talaBeats: number;
  khaliBeat: number; // 0-indexed beat for wave/empty beat (-1 if none)
  bpmStart: number;
  bpmEnd: number;
  cycles: number; // total tala cycles in the stage
  rootHz: number; // tuning root (Sa) for dayan & tanpura
  scaleSemitones: number[]; // raga scale degrees above Sa
  approachTime: number; // seconds a note travels before reaching hit circle
  palette: SkyPalette;
  description: string;
  difficulty: 'CHILL' | 'GROOVE' | 'FAST' | 'LIGHTNING';
}

export interface BeatNote {
  id: number;
  time: number; // seconds from song start
  beatFloat: number; // continuous beat count from song start
  talaBeat: number; // 0 .. talaBeats-1
  lane: LaneId;
  bol: BolCode;
  bolHi: string;
  isSam: boolean;
  isChord: boolean;
  chordId: number | null;
  isRoll: boolean;
  bpmAtHit: number;
  state: 'pending' | 'hit' | 'missed';
  judgement?: JudgementKind;
  hitErrorMs?: number;
}

export interface BeatMarker {
  time: number;
  beatInCycle: number;
  cycleIndex: number;
  isSam: boolean;
  isKhali: boolean;
  bpm: number;
  melodyDeg: number | null; // scale degree index for gentle bansuri/harmonium note
}

export interface StageChart {
  stage: StageConfig;
  notes: BeatNote[];
  markers: BeatMarker[];
  duration: number;
  totalNotes: number;
  phaseBreaks: { time: number; label: string; sub: string }[];
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'spark' | 'petal' | 'ring' | 'dust';
}

export interface DrumRipple {
  lane: LaneId;
  drum: DrumSide;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
  lineWidth: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  sub: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface LightningBolt {
  points: { x: number; y: number }[];
  branches: { x: number; y: number }[][];
  life: number;
  maxLife: number;
}

export interface Lantern {
  xRatio: number;
  yRatio: number;
  scale: number;
  speed: number;
  phase: number;
  drift: number;
}

export interface SavedScores {
  bestTotalScore: number;
  stageBest: Record<string, { score: number; accuracy: number; rank: string }>;
}

export interface HudSnapshot {
  phase: GamePhase;
  stageIndex: number;
  stageName: string;
  stageHindi: string;
  talaName: string;
  talaBeats: number;
  currentBeatInCycle: number;
  currentBpm: number;
  bpmStart: number;
  bpmEnd: number;
  score: number;
  stageScore: number;
  bestTotalScore: number;
  combo: number;
  bestCombo: number;
  multiplier: number;
  flow: number; // 0..100
  pulseCharge: number; // 0..100
  feverActive: boolean;
  feverRemaining: number; // 0..1
  progress: number; // 0..1
  accuracy: number; // 0..100
  perfectCount: number;
  greatCount: number;
  goodCount: number;
  missCount: number;
  notesHit: number;
  totalNotes: number;
  rank: string;
  muted: boolean;
  failReason: string;
  lastErrorMs: number | null;
  phaseBanner: string;
  stageBest: Record<string, { score: number; accuracy: number; rank: string }>;
}
