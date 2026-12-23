import type { LaneId, StageConfig, ZoneMeta } from './types';

export const ZONES: Record<LaneId, ZoneMeta> = {
  0: {
    lane: 0,
    drum: 'bayan',
    role: 'rim',
    key: 'D',
    altKeys: ['a', 'arrowleft'],
    bol: 'GHE',
    bolHi: 'गे',
    label: 'Bayan Rim',
    color: '#fb7185',
    glow: 'rgba(251, 113, 133, 0.72)',
    rimTint: '#f59e0b',
  },
  1: {
    lane: 1,
    drum: 'bayan',
    role: 'center',
    key: 'F',
    altKeys: ['s', 'arrowdown'],
    bol: 'KA',
    bolHi: 'का',
    label: 'Clay Bass',
    color: '#c084fc',
    glow: 'rgba(192, 132, 252, 0.72)',
    rimTint: '#a855f7',
  },
  2: {
    lane: 2,
    drum: 'dayan',
    role: 'center',
    key: 'J',
    altKeys: ['arrowup'],
    bol: 'TIN',
    bolHi: 'तिन',
    label: 'Syahi Ring',
    color: '#22d3ee',
    glow: 'rgba(34, 211, 238, 0.75)',
    rimTint: '#06b6d4',
  },
  3: {
    lane: 3,
    drum: 'dayan',
    role: 'rim',
    key: 'K',
    altKeys: ['l', 'arrowright'],
    bol: 'NA',
    bolHi: 'ना',
    label: 'Brass Rim',
    color: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.8)',
    rimTint: '#f59e0b',
  },
};

export const LANE_ORDER: LaneId[] = [0, 1, 2, 3];

export const HIT_WINDOWS_MS = {
  perfect: 58,
  great: 108,
  good: 162,
  missEarly: 225,
};

export const SCORE_VALUES = {
  perfect: 300,
  great: 200,
  good: 100,
};

export const FLOW_DELTAS = {
  perfect: 2.2,
  great: 1.2,
  good: 0.4,
  miss: -11.5,
  samBonus: 2.0,
};

export const PULSE_GAIN = {
  perfect: 8.2,
  great: 5.0,
  good: 2.5,
  samBonus: 4.5,
};

export const FEVER_DURATION_SEC = 8.0;
export const LEAD_IN_SEC = 2.15;

export const STAGES: StageConfig[] = [
  {
    id: 'dusk-dadra',
    index: 0,
    name: 'Dusk Groove',
    hindiName: 'संध्या दादरा',
    talaName: 'Dadra · 6 Beat',
    talaBeats: 6,
    khaliBeat: 3,
    bpmStart: 82,
    bpmEnd: 102,
    cycles: 10,
    rootHz: 261.63, // C4
    scaleSemitones: [0, 2, 4, 5, 7, 9, 11, 12], // Bilawal (warm sunset major)
    approachTime: 1.65,
    difficulty: 'CHILL',
    description: 'Warm golden terrace dusk. Smooth 6-beat Dadra groove to find your pocket.',
    palette: {
      top: '#1e1b4b',
      mid: '#7c2d5c',
      horizon: '#f59e0b',
      cityFar: '#3d1f47',
      cityNear: '#1e1326',
      accent: '#fbbf24',
      stringLight: '#fde68a',
      carpetBase: '#5b1724',
      carpetBorder: '#d97706',
      lightning: false,
      stars: 0.35,
      warmth: 1.0,
    },
  },
  {
    id: 'twilight-keherwa',
    index: 1,
    name: 'Twilight Bazaar',
    hindiName: 'गोधूलि कहरवा',
    talaName: 'Keherwa · 8 Beat',
    talaBeats: 8,
    khaliBeat: 4,
    bpmStart: 108,
    bpmEnd: 130,
    cycles: 9,
    rootHz: 293.66, // D4
    scaleSemitones: [0, 2, 3, 5, 7, 9, 10, 12], // Kafi (earthy twilight bounce)
    approachTime: 1.45,
    difficulty: 'GROOVE',
    description: 'Lanterns flicker alive across the rooftops with crisp chords and off-beat bounce.',
    palette: {
      top: '#11183c',
      mid: '#581c5b',
      horizon: '#fb7185',
      cityFar: '#27173f',
      cityNear: '#120d21',
      accent: '#fb7185',
      stringLight: '#fdba74',
      carpetBase: '#451535',
      carpetBorder: '#f59e0b',
      lightning: false,
      stars: 0.65,
      warmth: 0.72,
    },
  },
  {
    id: 'lantern-teentaal',
    index: 2,
    name: 'Lantern Teentaal',
    hindiName: 'दीप तीनताल',
    talaName: 'Teentaal · 16 Beat',
    talaBeats: 16,
    khaliBeat: 8,
    bpmStart: 132,
    bpmEnd: 160,
    cycles: 6,
    rootHz: 329.63, // E4
    scaleSemitones: [0, 1, 4, 5, 7, 8, 11, 12], // Bhairav-inspired dramatic night
    approachTime: 1.28,
    difficulty: 'FAST',
    description: 'Sky lanterns drift upward as rapid Teentaal rolls climb toward a triple Tihai.',
    palette: {
      top: '#090e24',
      mid: '#1e2759',
      horizon: '#7e22ce',
      cityFar: '#161b3d',
      cityNear: '#0b0e20',
      accent: '#22d3ee',
      stringLight: '#fef08a',
      carpetBase: '#1d2744',
      carpetBorder: '#eab308',
      lightning: false,
      stars: 0.92,
      warmth: 0.42,
    },
  },
  {
    id: 'lightning-finale',
    index: 3,
    name: 'Lightning Finale',
    hindiName: 'विद्युत समापन',
    talaName: 'Fast Teentaal · 16 Beat',
    talaBeats: 16,
    khaliBeat: 8,
    bpmStart: 158,
    bpmEnd: 196,
    cycles: 7,
    rootHz: 277.18, // C#4
    scaleSemitones: [0, 2, 4, 6, 7, 9, 11, 12], // Yaman (electrifying evening climax)
    approachTime: 1.12,
    difficulty: 'LIGHTNING',
    description: 'Monsoon thunder cracks on every Sam. Blazing Tirakita flurries and brass chords to the summit!',
    palette: {
      top: '#050816',
      mid: '#172554',
      horizon: '#38bdf8',
      cityFar: '#0f172a',
      cityNear: '#050811',
      accent: '#38bdf8',
      stringLight: '#e0f2fe',
      carpetBase: '#181834',
      carpetBorder: '#fbbf24',
      lightning: true,
      stars: 0.25,
      warmth: 0.2,
    },
  },
];

export function computeRank(accuracy: number, missed: number): string {
  if (accuracy >= 96 && missed === 0) return 'S+';
  if (accuracy >= 92) return 'S';
  if (accuracy >= 84) return 'A';
  if (accuracy >= 72) return 'B';
  if (accuracy >= 58) return 'C';
  return 'D';
}

export function getComboMultiplier(combo: number, feverActive: boolean): number {
  const base = combo >= 40 ? 4 : combo >= 20 ? 3 : combo >= 10 ? 2 : 1;
  return feverActive ? base * 2 : base;
}

export function lerpColor(a: string, b: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const ah = parseInt(a.slice(1), 16);
  const bh = parseInt(b.slice(1), 16);
  const ar = (ah >> 16) & 0xff;
  const ag = (ah >> 8) & 0xff;
  const ab = ah & 0xff;
  const br = (bh >> 16) & 0xff;
  const bg = (bh >> 8) & 0xff;
  const bb = bh & 0xff;
  const rr = Math.round(ar + (br - ar) * clamped);
  const rg = Math.round(ag + (bg - ag) * clamped);
  const rb = Math.round(ab + (bb - ab) * clamped);
  return `rgb(${rr}, ${rg}, ${rb})`;
}
