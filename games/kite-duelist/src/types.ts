export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type KitePaletteId =
  | 'player'
  | 'saffron'
  | 'cobalt'
  | 'emerald'
  | 'crimson'
  | 'violet'
  | 'boss'
  | 'golden';

export type ActionMode = 'neutral' | 'kheench' | 'dheel';

export type PowerUpType = 'turbo' | 'shield';

export interface ArenaBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  combatZ: number;
}

export const ARENA: ArenaBounds = {
  minX: -12.8,
  maxX: 12.8,
  minY: 3.6,
  maxY: 14.8,
  minZ: -10.8,
  maxZ: -7.0,
  combatZ: -8.6,
};

export const STORAGE_BEST_KEY = 'khelbox:kite-duelist:best';

export interface WaveConfig {
  round: number;
  title: string;
  totalEnemies: number;
  maxActive: number;
  hasBoss: boolean;
  bossCount: number;
  windBase: number;
  windGust: number;
  aiAggression: number;
  aiSpeed: number;
  aiCutPower: number;
  palettes: KitePaletteId[];
}

export function getWaveConfig(round: number): WaveConfig {
  if (round === 1) {
    return {
      round,
      title: 'Rooftop Warmup',
      totalEnemies: 3,
      maxActive: 2,
      hasBoss: false,
      bossCount: 0,
      windBase: 1.5,
      windGust: 0.7,
      aiAggression: 0.48,
      aiSpeed: 4.3,
      aiCutPower: 0.72,
      palettes: ['saffron', 'cobalt', 'emerald'],
    };
  }
  if (round === 2) {
    return {
      round,
      title: 'Saffron Gusts',
      totalEnemies: 4,
      maxActive: 3,
      hasBoss: false,
      bossCount: 0,
      windBase: 2.2,
      windGust: 1.25,
      aiAggression: 0.62,
      aiSpeed: 5.0,
      aiCutPower: 0.86,
      palettes: ['saffron', 'crimson', 'cobalt', 'emerald'],
    };
  }
  if (round === 3) {
    return {
      round,
      title: 'Sunset Showdown',
      totalEnemies: 5,
      maxActive: 3,
      hasBoss: true,
      bossCount: 1,
      windBase: 2.7,
      windGust: 1.65,
      aiAggression: 0.74,
      aiSpeed: 5.5,
      aiCutPower: 0.96,
      palettes: ['crimson', 'violet', 'cobalt', 'emerald'],
    };
  }
  // Endless Ustaad rounds
  const extra = round - 3;
  return {
    round,
    title: extra % 2 === 1 ? 'Endless Ustaad' : 'Golden Tempest',
    totalEnemies: Math.min(8, 5 + Math.floor(extra * 0.75)),
    maxActive: Math.min(4, 3 + Math.floor(extra / 3)),
    hasBoss: true,
    bossCount: extra >= 2 ? 2 : 1,
    windBase: Math.min(4.0, 2.8 + extra * 0.22),
    windGust: Math.min(2.6, 1.7 + extra * 0.18),
    aiAggression: Math.min(0.95, 0.76 + extra * 0.045),
    aiSpeed: Math.min(6.9, 5.6 + extra * 0.2),
    aiCutPower: Math.min(1.28, 0.98 + extra * 0.055),
    palettes: ['violet', 'crimson', 'saffron', 'cobalt', 'emerald'],
  };
}

export interface HudSnapshot {
  score: number;
  best: number;
  round: number;
  remaining: number;
  lives: number;
  maxLives: number;
  tension: number; // 0..1
  overheated: boolean;
  mode: ActionMode;
  windAngleRad: number;
  windSpeedKnots: number;
  turboRemaining: number;
  hasShield: boolean;
  counterReady: boolean;
  inClash: boolean;
  clashDanger: number;
  muted: boolean;
}
