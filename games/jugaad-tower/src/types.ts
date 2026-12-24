export type Material = 'wood' | 'metal' | 'plastic' | 'bouncy';

export type ItemKind =
  | 'crate'
  | 'cooler'
  | 'chair'
  | 'charpai'
  | 'tiffin'
  | 'tv'
  | 'cylinder'
  | 'suitcase'
  | 'router';

export interface ItemDef {
  kind: ItemKind;
  name: string;
  width: number;
  height: number;
  density: number;
  friction: number;
  restitution: number;
  material: Material;
  /** Offset of center of mass in local pixels (y-up). */
  comOffsetX: number;
  comOffsetY: number;
  /** Bottom contact span fraction (e.g. 0.72 for chair legs, 0.64 for water can). */
  footScale: number;
  /** Extra bonus points on landing. */
  bonusPoints: number;
  /** Extra visual height boost for signal detection (e.g. Golden Router antenna). */
  signalBoostPx: number;
  /** Wind drag multiplier. */
  windFactor: number;
  /** Optional subtle visual tilt when hanging on crane. */
  hangTilt: number;
}

export interface Block {
  id: number;
  kind: ItemKind;
  variant: number; // 0 or 1 (e.g., LPG red vs Bisleri blue, chair colors, suitcase colors)
  w: number;
  h: number;
  hw: number;
  hh: number;
  x: number;
  y: number;
  a: number;
  vx: number;
  vy: number;
  va: number;
  mass: number;
  invM: number;
  inertia: number;
  invI: number;
  friction: number;
  restitution: number;
  material: Material;
  comOffsetX: number;
  comOffsetY: number;
  footScale: number;
  windFactor: number;
  signalBoostPx: number;
  bonusPoints: number;

  // Gameplay state
  landed: boolean;
  settled: boolean;
  settleTimer: number;
  sleepTimer: number;
  sleeping: boolean;
  perfect: boolean;
  ductTapeTimer: number; // remaining visual/physical stabilization boost
  gluedToId: number | null; // parent block id when duct-taped
  wobbleSeed: number;
  antennaFlex: number; // for CRT TV rabbit ears / router glow
  hitFlash: number;
}

export interface SignalMilestone {
  bars: number;
  heightM: number;
  tag: string;
  label: string;
  quip: string;
  color: string;
  points: number;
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
  shape: 'circle' | 'rect' | 'spark' | 'ring';
  angle: number;
  va: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface Crow {
  x: number;
  y: number;
  speed: number;
  dir: 1 | -1;
  wingPhase: number;
  scale: number;
  bobSeed: number;
}

export interface Kite {
  x: number;
  y: number;
  speed: number;
  dir: 1 | -1;
  colorA: string;
  colorB: string;
  scale: number;
  swayPhase: number;
}

export interface Star {
  nx: number; // normalized 0..1 screen X
  ny: number; // normalized 0..1 band Y
  size: number;
  phase: number;
  speed: number;
}

export interface Cloud {
  x: number;
  y: number; // world Y in pixels
  w: number;
  h: number;
  speed: number;
  alpha: number;
}

export type GameMode = 'title' | 'playing' | 'paused' | 'collapsing' | 'gameover';

export type DropPhase = 'aiming' | 'dropping' | 'settling';

export interface HudSnapshot {
  heightM: number;
  score: number;
  best: number;
  bars: number;
  signalTag: string;
  signalSub: string;
  lives: number;
  maxLives: number;
  wind: number; // signed speed -1..1
  nextName: string;
  mode: GameMode;
}

export interface GameOverStats {
  reason: 'collapse' | 'lives';
  maxBars: number;
  signalLabel: string;
  score: number;
  best: number;
  isNewBest: boolean;
  peakHeightM: number;
  itemsStacked: number;
  perfectDrops: number;
}
