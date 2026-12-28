import type { PieceType, Rotation, Cell } from './types';

export const BOARD_COLS = 10;
export const BOARD_VISIBLE_ROWS = 20;
export const BOARD_BUFFER_ROWS = 4;
export const BOARD_TOTAL_ROWS = BOARD_VISIBLE_ROWS + BOARD_BUFFER_ROWS;

export const PIECE_TYPES: PieceType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

export interface PiecePalette {
  main: string;
  light: string;
  dark: string;
  glow: string;
  rim: string;
}

export const PIECE_COLORS: Record<PieceType, PiecePalette> = {
  I: { main: '#22d3ee', light: '#a5f3fc', dark: '#0891b2', glow: 'rgba(34, 211, 238, 0.55)', rim: '#ecfeff' },
  O: { main: '#fbbf24', light: '#fef08a', dark: '#d97706', glow: 'rgba(251, 191, 36, 0.52)', rim: '#fffbeb' },
  T: { main: '#a855f7', light: '#e9d5ff', dark: '#7e22ce', glow: 'rgba(168, 85, 247, 0.58)', rim: '#faf5ff' },
  S: { main: '#10b981', light: '#a7f3d0', dark: '#047857', glow: 'rgba(16, 185, 129, 0.52)', rim: '#ecfdf5' },
  Z: { main: '#f43f5e', light: '#fecdd3', dark: '#be123c', glow: 'rgba(244, 63, 94, 0.55)', rim: '#fff1f2' },
  J: { main: '#3b82f6', light: '#bfdbfe', dark: '#1d4ed8', glow: 'rgba(59, 130, 246, 0.55)', rim: '#eff6ff' },
  L: { main: '#f97316', light: '#fed7aa', dark: '#c2410c', glow: 'rgba(249, 115, 22, 0.55)', rim: '#fff7ed' },
};

export interface BackdropTheme {
  name: string;
  bgTop: string;
  bgMid: string;
  bgBot: string;
  orbA: string;
  orbB: string;
  accent: string;
  gridLine: string;
}

export const BACKDROP_THEMES: BackdropTheme[] = [
  {
    name: 'Cyber Prism',
    bgTop: '#060917',
    bgMid: '#0d1330',
    bgBot: '#15193d',
    orbA: 'rgba(56, 189, 248, 0.22)',
    orbB: 'rgba(168, 85, 247, 0.22)',
    accent: '#22d3ee',
    gridLine: 'rgba(148, 163, 184, 0.08)',
  },
  {
    name: 'Neon Dusk',
    bgTop: '#0e0720',
    bgMid: '#1f113d',
    bgBot: '#321445',
    orbA: 'rgba(244, 63, 94, 0.22)',
    orbB: 'rgba(192, 132, 252, 0.24)',
    accent: '#f472b6',
    gridLine: 'rgba(244, 114, 182, 0.09)',
  },
  {
    name: 'Emerald Aurora',
    bgTop: '#041218',
    bgMid: '#08232d',
    bgBot: '#0d3034',
    orbA: 'rgba(16, 185, 129, 0.22)',
    orbB: 'rgba(34, 211, 238, 0.2)',
    accent: '#34d399',
    gridLine: 'rgba(52, 211, 153, 0.085)',
  },
  {
    name: 'Solar Pulse',
    bgTop: '#160b09',
    bgMid: '#2a1510',
    bgBot: '#3a1a1f',
    orbA: 'rgba(251, 191, 36, 0.22)',
    orbB: 'rgba(249, 115, 22, 0.2)',
    accent: '#fbbf24',
    gridLine: 'rgba(251, 191, 36, 0.08)',
  },
  {
    name: 'Cosmic Nova',
    bgTop: '#120714',
    bgMid: '#240c2b',
    bgBot: '#111638',
    orbA: 'rgba(244, 63, 94, 0.25)',
    orbB: 'rgba(59, 130, 246, 0.22)',
    accent: '#fb7185',
    gridLine: 'rgba(251, 113, 133, 0.09)',
  },
];

// Explicit SRS cell offsets [dx, dy] with +y downward.
export const PIECE_SHAPES: Record<PieceType, Record<Rotation, ReadonlyArray<readonly [number, number]>>> = {
  I: {
    0: [[0, 1], [1, 1], [2, 1], [3, 1]],
    1: [[2, 0], [2, 1], [2, 2], [2, 3]],
    2: [[0, 2], [1, 2], [2, 2], [3, 2]],
    3: [[1, 0], [1, 1], [1, 2], [1, 3]],
  },
  O: {
    0: [[1, 0], [2, 0], [1, 1], [2, 1]],
    1: [[1, 0], [2, 0], [1, 1], [2, 1]],
    2: [[1, 0], [2, 0], [1, 1], [2, 1]],
    3: [[1, 0], [2, 0], [1, 1], [2, 1]],
  },
  T: {
    0: [[1, 0], [0, 1], [1, 1], [2, 1]],
    1: [[1, 0], [1, 1], [2, 1], [1, 2]],
    2: [[0, 1], [1, 1], [2, 1], [1, 2]],
    3: [[1, 0], [0, 1], [1, 1], [1, 2]],
  },
  S: {
    0: [[1, 0], [2, 0], [0, 1], [1, 1]],
    1: [[1, 0], [1, 1], [2, 1], [2, 2]],
    2: [[1, 1], [2, 1], [0, 2], [1, 2]],
    3: [[0, 0], [0, 1], [1, 1], [1, 2]],
  },
  Z: {
    0: [[0, 0], [1, 0], [1, 1], [2, 1]],
    1: [[2, 0], [1, 1], [2, 1], [1, 2]],
    2: [[0, 1], [1, 1], [1, 2], [2, 2]],
    3: [[1, 0], [0, 1], [1, 1], [0, 2]],
  },
  J: {
    0: [[0, 0], [0, 1], [1, 1], [2, 1]],
    1: [[1, 0], [2, 0], [1, 1], [1, 2]],
    2: [[0, 1], [1, 1], [2, 1], [2, 2]],
    3: [[1, 0], [1, 1], [0, 2], [1, 2]],
  },
  L: {
    0: [[2, 0], [0, 1], [1, 1], [2, 1]],
    1: [[1, 0], [1, 1], [1, 2], [2, 2]],
    2: [[0, 1], [1, 1], [2, 1], [0, 2]],
    3: [[0, 0], [1, 0], [1, 1], [1, 2]],
  },
};

// SRS wall-kick offsets for J, L, S, T, Z (+y downward).
const JLSTZ_KICKS: Record<string, ReadonlyArray<readonly [number, number]>> = {
  '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '1>0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '2>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  '3>2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '0>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
};

// SRS wall-kick offsets for I (+y downward).
const I_KICKS: Record<string, ReadonlyArray<readonly [number, number]>> = {
  '0>1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '1>0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '1>2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  '2>1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '2>3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '3>2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '3>0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '0>3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
};

// Forgiving 180° flip kicks (+y downward).
const KICKS_180: Record<string, ReadonlyArray<readonly [number, number]>> = {
  '0>2': [[0, 0], [0, -1], [1, -1], [-1, -1], [1, 0], [-1, 0]],
  '2>0': [[0, 0], [0, 1], [-1, 1], [1, 1], [-1, 0], [1, 0]],
  '1>3': [[0, 0], [1, 0], [1, -2], [1, -1], [0, -2], [0, -1]],
  '3>1': [[0, 0], [-1, 0], [-1, -2], [-1, -1], [0, -2], [0, -1]],
};

export function getKickOffsets(
  type: PieceType,
  from: Rotation,
  to: Rotation,
): ReadonlyArray<readonly [number, number]> {
  if (type === 'O') return [[0, 0]];
  const key = `${from}>${to}`;
  const diff = (to - from + 4) % 4;
  if (diff === 2) {
    return KICKS_180[key] ?? [[0, 0]];
  }
  if (type === 'I') {
    return I_KICKS[key] ?? [[0, 0]];
  }
  return JLSTZ_KICKS[key] ?? [[0, 0]];
}

export class BagGenerator {
  private bag: PieceType[] = [];

  next(): PieceType {
    if (this.bag.length === 0) {
      this.bag = [...PIECE_TYPES];
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    return this.bag.pop()!;
  }

  reset(): void {
    this.bag = [];
  }
}

/**
 * Checks the modern guideline 3-corner T-Spin condition.
 * Returns 'none' | 'mini' | 'full'.
 */
export function detectTSpin(
  board: (Cell | null)[][],
  x: number,
  y: number,
  rotation: Rotation,
  lastAction: string,
  lastKickIndex: number,
): 'none' | 'mini' | 'full' {
  if (lastAction !== 'rotate') return 'none';
  const cx = x + 1;
  const cy = y + 1;
  const isBlocked = (gx: number, gy: number): boolean => {
    if (gx < 0 || gx >= BOARD_COLS || gy >= BOARD_TOTAL_ROWS) return true;
    if (gy < 0) return false;
    return board[gy][gx] !== null;
  };

  const corners = {
    tl: isBlocked(cx - 1, cy - 1),
    tr: isBlocked(cx + 1, cy - 1),
    bl: isBlocked(cx - 1, cy + 1),
    br: isBlocked(cx + 1, cy + 1),
  };

  const filled = (corners.tl ? 1 : 0) + (corners.tr ? 1 : 0) + (corners.bl ? 1 : 0) + (corners.br ? 1 : 0);
  if (filled < 3) return 'none';

  // Front corners based on T rotation pointing direction.
  let frontFilled = 0;
  if (rotation === 0) frontFilled = (corners.tl ? 1 : 0) + (corners.tr ? 1 : 0);
  else if (rotation === 1) frontFilled = (corners.tr ? 1 : 0) + (corners.br ? 1 : 0);
  else if (rotation === 2) frontFilled = (corners.bl ? 1 : 0) + (corners.br ? 1 : 0);
  else frontFilled = (corners.tl ? 1 : 0) + (corners.bl ? 1 : 0);

  // Kick index 4 (the big 1x2 offset) always upgrades Mini to Full in guideline.
  if (frontFilled === 2 || lastKickIndex === 4) {
    return 'full';
  }
  return 'mini';
}

/** Modern guideline gravity curves (seconds per row). */
export function getGravityInterval(level: number): number {
  const clamped = Math.max(1, Math.min(20, level));
  // Matches classic Tetris Guideline formula: (0.8 - (level - 1) * 0.007)^(level - 1)
  return Math.max(0.015, Math.pow(0.8 - (clamped - 1) * 0.007, clamped - 1));
}
