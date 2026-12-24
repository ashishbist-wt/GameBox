export type ColorId = 'red' | 'green' | 'yellow' | 'blue';

export interface GridPos {
  x: number;
  z: number;
}

export interface PlayerPalette {
  id: ColorId;
  name: string;
  hex: number;
  darkHex: number;
  lightHex: number;
  css: string;
  darkCss: string;
  lightCss: string;
  startIndex: number;
  homeEntryIndex: number;
  yardOrigin: GridPos;
  homeLane: GridPos[];
  yardSlots: GridPos[];
  /** World-space finish slot offsets (relative to center (7,7) in tile units) for the 4 home tokens. */
  finishOffsets: GridPos[];
  /** Direction arrow rotation (radians around Y) for home entry marker. */
  entryAngle: number;
  /** Quadrant corner camera azimuth (radians) when peeking or highlighting. */
  quadrantDir: GridPos;
}

export const BOARD_CELLS = 15;
export const TILE_SIZE = 1.0;
export const BOARD_HALF = (BOARD_CELLS * TILE_SIZE) / 2;
export const BOARD_TOP_Y = 0.24;
export const FINISH_STEP = 56;
export const MAIN_TRACK_LEN = 52;
export const HOME_LANE_LEN = 5;

export const COLOR_ORDER: ColorId[] = ['red', 'green', 'yellow', 'blue'];

/**
 * Exact 52-tile clockwise outer ring around the 15x15 Ludo board.
 * Index 0 is Red's start tile (6, 13).
 */
export const MAIN_RING: GridPos[] = [
  // Up from Red yard (left col of bottom arm)
  { x: 6, z: 13 }, // 0: Red start
  { x: 6, z: 12 }, // 1
  { x: 6, z: 11 }, // 2
  { x: 6, z: 10 }, // 3
  { x: 6, z: 9 },  // 4
  // Left along bottom row of left arm
  { x: 5, z: 8 },  // 5
  { x: 4, z: 8 },  // 6
  { x: 3, z: 8 },  // 7
  { x: 2, z: 8 },  // 8: Star (safe)
  { x: 1, z: 8 },  // 9
  { x: 0, z: 8 },  // 10
  // Left arm middle
  { x: 0, z: 7 },  // 11: Green home entry
  // Right along top row of left arm
  { x: 0, z: 6 },  // 12
  { x: 1, z: 6 },  // 13: Green start
  { x: 2, z: 6 },  // 14
  { x: 3, z: 6 },  // 15
  { x: 4, z: 6 },  // 16
  { x: 5, z: 6 },  // 17
  // Up along left col of top arm
  { x: 6, z: 5 },  // 18
  { x: 6, z: 4 },  // 19
  { x: 6, z: 3 },  // 20
  { x: 6, z: 2 },  // 21: Star (safe)
  { x: 6, z: 1 },  // 22
  { x: 6, z: 0 },  // 23
  // Top arm middle
  { x: 7, z: 0 },  // 24: Yellow home entry
  // Down along right col of top arm
  { x: 8, z: 0 },  // 25
  { x: 8, z: 1 },  // 26: Yellow start
  { x: 8, z: 2 },  // 27
  { x: 8, z: 3 },  // 28
  { x: 8, z: 4 },  // 29
  { x: 8, z: 5 },  // 30
  // Right along top row of right arm
  { x: 9, z: 6 },  // 31
  { x: 10, z: 6 }, // 32
  { x: 11, z: 6 }, // 33
  { x: 12, z: 6 }, // 34: Star (safe)
  { x: 13, z: 6 }, // 35
  { x: 14, z: 6 }, // 36
  // Right arm middle
  { x: 14, z: 7 }, // 37: Blue home entry
  // Left along bottom row of right arm
  { x: 14, z: 8 }, // 38
  { x: 13, z: 8 }, // 39: Blue start
  { x: 12, z: 8 }, // 40
  { x: 11, z: 8 }, // 41
  { x: 10, z: 8 }, // 42
  { x: 9, z: 8 },  // 43
  // Down along right col of bottom arm
  { x: 8, z: 9 },  // 44
  { x: 8, z: 10 }, // 45
  { x: 8, z: 11 }, // 46
  { x: 8, z: 12 }, // 47: Star (safe)
  { x: 8, z: 13 }, // 48
  { x: 8, z: 14 }, // 49
  // Bottom arm middle & corner
  { x: 7, z: 14 }, // 50: Red home entry
  { x: 6, z: 14 }, // 51
];

export const SAFE_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);
export const STAR_INDICES = new Set<number>([8, 21, 34, 47]);
export const START_INDEX_TO_COLOR: Partial<Record<number, ColorId>> = {
  0: 'red',
  13: 'green',
  26: 'yellow',
  39: 'blue',
};

export const PLAYERS: Record<ColorId, PlayerPalette> = {
  red: {
    id: 'red',
    name: 'Red',
    hex: 0xe03131,
    darkHex: 0x8f1d1d,
    lightHex: 0xffc9c9,
    css: '#ef4444',
    darkCss: '#991b1b',
    lightCss: '#fca5a5',
    startIndex: 0,
    homeEntryIndex: 50,
    yardOrigin: { x: 0, z: 9 },
    homeLane: [
      { x: 7, z: 13 },
      { x: 7, z: 12 },
      { x: 7, z: 11 },
      { x: 7, z: 10 },
      { x: 7, z: 9 },
    ],
    yardSlots: [
      { x: 1.5, z: 10.5 },
      { x: 3.5, z: 10.5 },
      { x: 1.5, z: 12.5 },
      { x: 3.5, z: 12.5 },
    ],
    finishOffsets: [
      { x: -0.42, z: 0.78 },
      { x: 0.42, z: 0.78 },
      { x: -0.18, z: 1.15 },
      { x: 0.18, z: 1.15 },
    ],
    entryAngle: 0,
    quadrantDir: { x: -1, z: 1 },
  },
  green: {
    id: 'green',
    name: 'Green',
    hex: 0x2f9e44,
    darkHex: 0x1b5e2a,
    lightHex: 0xb2f2bb,
    css: '#22c55e',
    darkCss: '#166534',
    lightCss: '#86efac',
    startIndex: 13,
    homeEntryIndex: 11,
    yardOrigin: { x: 0, z: 0 },
    homeLane: [
      { x: 1, z: 7 },
      { x: 2, z: 7 },
      { x: 3, z: 7 },
      { x: 4, z: 7 },
      { x: 5, z: 7 },
    ],
    yardSlots: [
      { x: 1.5, z: 1.5 },
      { x: 3.5, z: 1.5 },
      { x: 1.5, z: 3.5 },
      { x: 3.5, z: 3.5 },
    ],
    finishOffsets: [
      { x: -0.78, z: -0.42 },
      { x: -0.78, z: 0.42 },
      { x: -1.15, z: -0.18 },
      { x: -1.15, z: 0.18 },
    ],
    entryAngle: -Math.PI / 2,
    quadrantDir: { x: -1, z: -1 },
  },
  yellow: {
    id: 'yellow',
    name: 'Yellow',
    hex: 0xf0b400,
    darkHex: 0x9c6f00,
    lightHex: 0xfff3bf,
    css: '#eab308',
    darkCss: '#854d0e',
    lightCss: '#fde047',
    startIndex: 26,
    homeEntryIndex: 24,
    yardOrigin: { x: 9, z: 0 },
    homeLane: [
      { x: 7, z: 1 },
      { x: 7, z: 2 },
      { x: 7, z: 3 },
      { x: 7, z: 4 },
      { x: 7, z: 5 },
    ],
    yardSlots: [
      { x: 10.5, z: 1.5 },
      { x: 12.5, z: 1.5 },
      { x: 10.5, z: 3.5 },
      { x: 12.5, z: 3.5 },
    ],
    finishOffsets: [
      { x: -0.42, z: -0.78 },
      { x: 0.42, z: -0.78 },
      { x: -0.18, z: -1.15 },
      { x: 0.18, z: -1.15 },
    ],
    entryAngle: Math.PI,
    quadrantDir: { x: 1, z: -1 },
  },
  blue: {
    id: 'blue',
    name: 'Blue',
    hex: 0x1c7ed6,
    darkHex: 0x114985,
    lightHex: 0xa5d8ff,
    css: '#3b82f6',
    darkCss: '#1e40af',
    lightCss: '#93c5fd',
    startIndex: 39,
    homeEntryIndex: 37,
    yardOrigin: { x: 9, z: 9 },
    homeLane: [
      { x: 13, z: 7 },
      { x: 12, z: 7 },
      { x: 11, z: 7 },
      { x: 10, z: 7 },
      { x: 9, z: 7 },
    ],
    yardSlots: [
      { x: 10.5, z: 10.5 },
      { x: 12.5, z: 10.5 },
      { x: 10.5, z: 12.5 },
      { x: 12.5, z: 12.5 },
    ],
    finishOffsets: [
      { x: 0.78, z: -0.42 },
      { x: 0.78, z: 0.42 },
      { x: 1.15, z: -0.18 },
      { x: 1.15, z: 0.18 },
    ],
    entryAngle: Math.PI / 2,
    quadrantDir: { x: 1, z: 1 },
  },
};

/** Converts board grid coordinate (0..14) to world-space (x, z) centered on origin. */
export function gridToWorld(gx: number, gz: number): { x: number; z: number } {
  return {
    x: (gx - 7) * TILE_SIZE,
    z: (gz - 7) * TILE_SIZE,
  };
}

/** Returns world-space (x, z) for a token given its color, slot index, and current step (-1..56). */
export function tokenWorldPos(color: ColorId, tokenIndex: number, step: number): { x: number; z: number } {
  const p = PLAYERS[color];
  if (step < 0) {
    const slot = p.yardSlots[tokenIndex];
    return gridToWorld(slot.x + 0.5, slot.z + 0.5);
  }
  if (step <= 50) {
    const ringIdx = (p.startIndex + step) % MAIN_TRACK_LEN;
    const cell = MAIN_RING[ringIdx];
    return gridToWorld(cell.x, cell.z);
  }
  if (step <= 55) {
    const cell = p.homeLane[step - 51];
    return gridToWorld(cell.x, cell.z);
  }
  const off = p.finishOffsets[tokenIndex];
  return { x: off.x * TILE_SIZE, z: off.z * TILE_SIZE };
}

/** Returns the ring tile index (0..51) if the token is on the main outer ring, else null. */
export function getRingIndex(color: ColorId, step: number): number | null {
  if (step < 0 || step > 50) return null;
  return (PLAYERS[color].startIndex + step) % MAIN_TRACK_LEN;
}

/** Generates a logical cell key for visual stacking/fanning of tokens sharing the same tile. */
export function getTileStackKey(color: ColorId, step: number): string | null {
  if (step < 0 || step >= FINISH_STEP) return null;
  if (step <= 50) return `r:${(PLAYERS[color].startIndex + step) % MAIN_TRACK_LEN}`;
  return `h:${color}:${step - 51}`;
}

/** Returns the sequence of world positions for animating a single move step by step. */
export function getHopWaypoints(color: ColorId, tokenIndex: number, fromStep: number, toStep: number): Array<{ x: number; z: number }> {
  if (fromStep < 0 && toStep === 0) {
    return [tokenWorldPos(color, tokenIndex, 0)];
  }
  const pts: Array<{ x: number; z: number }> = [];
  for (let s = fromStep + 1; s <= toStep; s++) {
    pts.push(tokenWorldPos(color, tokenIndex, s));
  }
  return pts;
}
