import type { PassengerArchetypeId, SpiceId, StationConfig } from './types';

export interface SpiceMeta {
  id: SpiceId;
  label: string;
  short: string;
  key: string;
  color: string;
  accent: string;
  glyph: string;
}

export const SPICE_LIST: SpiceId[] = ['adrak', 'elaichi', 'masala', 'cheeni'];

export const SPICES: Record<SpiceId, SpiceMeta> = {
  adrak: {
    id: 'adrak',
    label: 'Adrak',
    short: 'ADR',
    key: 'W',
    color: '#d97706',
    accent: '#fde68a',
    glyph: '🫚',
  },
  elaichi: {
    id: 'elaichi',
    label: 'Elaichi',
    short: 'ELA',
    key: 'E',
    color: '#16a34a',
    accent: '#bbf7d0',
    glyph: '🌿',
  },
  masala: {
    id: 'masala',
    label: 'Masala',
    short: 'MSL',
    key: 'R',
    color: '#dc2626',
    accent: '#fecaca',
    glyph: '🌶',
  },
  cheeni: {
    id: 'cheeni',
    label: 'Cheeni',
    short: 'CHN',
    key: 'T',
    color: '#eab308',
    accent: '#fef9c3',
    glyph: '🍯',
  },
};

export const RECIPE_NAMES: Record<string, string> = {
  '': 'Cutting Chai',
  adrak: 'Adrak Chai',
  elaichi: 'Elaichi Chai',
  masala: 'Masala Chai',
  cheeni: 'Kadak Cheeni',
  'adrak+elaichi': 'Special Ginger-Elaichi',
  'adrak+masala': 'Tapri Fire Masala',
  'adrak+cheeni': 'Sweet Adrak Cutting',
  'elaichi+cheeni': 'Shahi Elaichi',
  'elaichi+masala': 'Royal Spice Chai',
  'cheeni+masala': 'Bombay Sweet Masala',
};

export function spiceKey(spices: SpiceId[]): string {
  return [...spices].sort().join('+');
}

export function sameSpices(a: SpiceId[], b: SpiceId[]): boolean {
  return spiceKey(a) === spiceKey(b);
}

export interface ArchetypeDef {
  id: PassengerArchetypeId;
  names: string[];
  shirtColors: string[];
  accentColors: string[];
  skinTones: string[];
  hairColors: string[];
  patienceMult: number;
  tipBonus: number;
  genderPool: Array<'m' | 'f'>;
}

export const ARCHETYPES: Record<PassengerArchetypeId, ArchetypeDef> = {
  babu: {
    id: 'babu',
    names: ['Ramesh Babu', 'Suresh Ji', 'Gupta Ji', 'Anil Sir'],
    shirtColors: ['#e2e8f0', '#bfdbfe', '#cbd5e1', '#dbeafe'],
    accentColors: ['#1e3a8a', '#991b1b', '#0f766e'],
    skinTones: ['#c68642', '#b97a45', '#d29963'],
    hairColors: ['#1c1917', '#44403c', '#292524'],
    patienceMult: 1.0,
    tipBonus: 12,
    genderPool: ['m'],
  },
  student: {
    id: 'student',
    names: ['Rohan', 'Priya', 'Aarav', 'Neha', 'Kabir'],
    shirtColors: ['#0284c7', '#e11d48', '#7c3aed', '#059669', '#f97316'],
    accentColors: ['#facc15', '#f8fafc', '#38bdf8'],
    skinTones: ['#d29963', '#c68642', '#e0ac69'],
    hairColors: ['#18181b', '#27272a', '#3b2214'],
    patienceMult: 0.92,
    tipBonus: 10,
    genderPool: ['m', 'f'],
  },
  dadi: {
    id: 'dadi',
    names: ['Dadi Ji', 'Nani Ji', 'Kamla Mausi', 'Sunita Ji'],
    shirtColors: ['#be123c', '#c2410c', '#0f766e', '#7e22ce'],
    accentColors: ['#fde047', '#fed7aa', '#fef08a'],
    skinTones: ['#c68642', '#d29963', '#b97a45'],
    hairColors: ['#d6d3d1', '#e7e5e4', '#a8a29e'],
    patienceMult: 1.32,
    tipBonus: 16,
    genderPool: ['f'],
  },
  uncle: {
    id: 'uncle',
    names: ['Sharma Uncle', 'Verma Uncle', 'Patel Kaka', 'Brijesh Ji'],
    shirtColors: ['#f59e0b', '#14b8a6', '#eab308', '#a16207'],
    accentColors: ['#78350f', '#f8fafc', '#9a3412'],
    skinTones: ['#b97a45', '#c68642', '#a86b3a'],
    hairColors: ['#292524', '#78716c', '#d6d3d1'],
    patienceMult: 0.96,
    tipBonus: 20,
    genderPool: ['m'],
  },
  rush: {
    id: 'rush',
    names: ['Fast Local', 'Express Commuter', 'Late Boss', 'Runner'],
    shirtColors: ['#ef4444', '#f43f5e', '#ea580c'],
    accentColors: ['#fef08a', '#ffffff'],
    skinTones: ['#c68642', '#d29963', '#b97a45'],
    hairColors: ['#18181b', '#27272a'],
    patienceMult: 0.72,
    tipBonus: 28,
    genderPool: ['m', 'f'],
  },
};

export const STATIONS: StationConfig[] = [
  {
    index: 0,
    name: 'DADAR MORNING',
    hindi: 'दादर स्टेशन',
    targetCash: 220,
    windows: 3,
    trainStaySec: 36,
    warningSec: 9,
    brewSpeed: 0.24,
    burnGraceSec: 7.5,
    patienceSec: 32,
    unlockedSpices: ['adrak', 'elaichi'],
    allowDoubleSpice: false,
    kulhadChance: 0,
    biscuitChance: 0.22,
    skyTop: '#312e81',
    skyMid: '#c2410c',
    skyBot: '#fcd34d',
    pillarColor: '#7c2d12',
    signBg: '#facc15',
    signBorder: '#1f2937',
    ambientGlow: 'rgba(253, 186, 116, 0.22)',
    lampOn: false,
    isRainy: false,
    trainsInShift: 2,
    tagline: 'Easy sunrise rush · Adrak & Elaichi unlocked',
  },
  {
    index: 1,
    name: 'ANDHERI RUSH',
    hindi: 'अंधेरी लोकल',
    targetCash: 460,
    windows: 4,
    trainStaySec: 34,
    warningSec: 9,
    brewSpeed: 0.27,
    burnGraceSec: 6.5,
    patienceSec: 29,
    unlockedSpices: ['adrak', 'elaichi', 'masala', 'cheeni'],
    allowDoubleSpice: false,
    kulhadChance: 0.28,
    biscuitChance: 0.28,
    skyTop: '#1d4ed8',
    skyMid: '#38bdf8',
    skyBot: '#fde68a',
    pillarColor: '#1e3a5f',
    signBg: '#facc15',
    signBorder: '#0f172a',
    ambientGlow: 'rgba(254, 240, 138, 0.14)',
    lampOn: false,
    isRainy: false,
    trainsInShift: 3,
    tagline: 'Full spice rack · Kulhad bonus orders!',
  },
  {
    index: 2,
    name: 'CST SUNSET',
    hindi: 'छत्रपति शिवाजी टर्मिनस',
    targetCash: 780,
    windows: 4,
    trainStaySec: 30,
    warningSec: 8,
    brewSpeed: 0.30,
    burnGraceSec: 5.5,
    patienceSec: 25,
    unlockedSpices: ['adrak', 'elaichi', 'masala', 'cheeni'],
    allowDoubleSpice: true,
    kulhadChance: 0.38,
    biscuitChance: 0.34,
    skyTop: '#3b0764',
    skyMid: '#be123c',
    skyBot: '#fb923c',
    pillarColor: '#5c2614',
    signBg: '#fef08a',
    signBorder: '#451a03',
    ambientGlow: 'rgba(251, 146, 60, 0.26)',
    lampOn: true,
    isRainy: false,
    trainsInShift: 3,
    tagline: 'Double-spice specials · Express crowd!',
  },
  {
    index: 3,
    name: 'THANE NIGHT LOCAL',
    hindi: 'ठाणे रात एक्सप्रेस',
    targetCash: 1180,
    windows: 4,
    trainStaySec: 26,
    warningSec: 7.5,
    brewSpeed: 0.33,
    burnGraceSec: 4.8,
    patienceSec: 22,
    unlockedSpices: ['adrak', 'elaichi', 'masala', 'cheeni'],
    allowDoubleSpice: true,
    kulhadChance: 0.44,
    biscuitChance: 0.38,
    skyTop: '#070b1e',
    skyMid: '#172554',
    skyBot: '#1e3a5f',
    pillarColor: '#1e293b',
    signBg: '#fde047',
    signBorder: '#020617',
    ambientGlow: 'rgba(56, 189, 248, 0.16)',
    lampOn: true,
    isRainy: true,
    trainsInShift: 4,
    tagline: 'Monsoon night rush · Endless high score awaits!',
  },
];

export const BREW_READY_MIN = 0.66;
export const BREW_OVERBOIL_AT = 1.04;
export const BURNER_COUNT = 3;
export const RACK_COUNT = 2;
export const MAX_LIVES = 4;

export const BASE_CHAI_PAY = 30;
export const SPICE_BONUS_PAY = 10;
export const PERFECT_FROTH_BONUS = 15;
export const KULHAD_BONUS = 20;
export const BISCUIT_BONUS = 20;
export const TRAIN_CLEAR_BONUS = 65;

export const STORAGE_KEY = 'chai-wala-rush-best-v1';
