import type { DrumSide, LaneId } from './types';

export interface DrumGeom {
  side: DrumSide;
  cx: number;
  cy: number;
  radius: number;
  syahiX: number;
  syahiY: number;
  syahiR: number;
  tiltY: number; // squash factor for slight 2.5D perspective
}

export interface ZoneTarget {
  lane: LaneId;
  x: number;
  y: number;
  hitR: number;
  spawnX: number;
  spawnY: number;
  ctrlX: number;
  ctrlY: number;
  drum: DrumSide;
}

export interface GameLayout {
  w: number;
  h: number;
  isCompact: boolean;
  horizonY: number;
  carpetTopY: number;
  vanishX: number;
  vanishY: number;
  bayan: DrumGeom;
  dayan: DrumGeom;
  zones: Record<LaneId, ZoneTarget>;
  talaWheel: { cx: number; cy: number; r: number };
}

export function computeLayout(w: number, h: number): GameLayout {
  const isCompact = w < 640;
  const minDim = Math.min(w, h);
  const horizonY = h * 0.42;
  const carpetTopY = h * 0.56;

  // Drums sit comfortably on the lower-center terrace rug
  const drumBaseY = isCompact ? h * 0.76 : h * 0.745;
  const bayanR = Math.max(58, Math.min(isCompact ? w * 0.215 : minDim * 0.195, 146));
  const dayanR = bayanR * 0.86;
  const drumGap = Math.max(20, Math.min(w * 0.08, 76));

  const bayanCx = w * 0.5 - bayanR * 0.92 - drumGap * 0.5;
  const dayanCx = w * 0.5 + dayanR * 0.94 + drumGap * 0.5;
  const tiltY = 0.84; // rich slight 2.5D tabletop angle

  const bayan: DrumGeom = {
    side: 'bayan',
    cx: bayanCx,
    cy: drumBaseY,
    radius: bayanR,
    // Authentic off-center syahi on Bayan
    syahiX: bayanCx + bayanR * 0.13,
    syahiY: drumBaseY + bayanR * 0.02,
    syahiR: bayanR * 0.4,
    tiltY,
  };

  const dayan: DrumGeom = {
    side: 'dayan',
    cx: dayanCx,
    cy: drumBaseY + bayanR * 0.03,
    radius: dayanR,
    syahiX: dayanCx,
    syahiY: drumBaseY + bayanR * 0.03,
    syahiR: dayanR * 0.43,
    tiltY,
  };

  const vanishX = w * 0.5;
  const vanishY = horizonY - Math.min(h * 0.08, 56);

  // Target hit coordinates on each drum zone (spread generously for clean touch/click & visual clarity!)
  const hitR = Math.max(22, bayanR * 0.26);

  const z0x = bayan.cx - bayan.radius * 0.62;
  const z0y = bayan.cy - bayan.radius * 0.18 * tiltY;

  const z1x = bayan.syahiX;
  const z1y = bayan.syahiY;

  const z2x = dayan.syahiX;
  const z2y = dayan.syahiY;

  const z3x = dayan.cx + dayan.radius * 0.64;
  const z3y = dayan.cy - dayan.radius * 0.18 * tiltY;

  const laneSpawnSpread = Math.min(w * 0.24, 175);

  const zones: Record<LaneId, ZoneTarget> = {
    0: {
      lane: 0,
      x: z0x,
      y: z0y,
      hitR,
      spawnX: vanishX - laneSpawnSpread * 1.15,
      spawnY: vanishY,
      ctrlX: (vanishX - laneSpawnSpread * 1.15 + z0x) * 0.5 - 24,
      ctrlY: h * 0.5,
      drum: 'bayan',
    },
    1: {
      lane: 1,
      x: z1x,
      y: z1y,
      hitR,
      spawnX: vanishX - laneSpawnSpread * 0.38,
      spawnY: vanishY,
      ctrlX: (vanishX - laneSpawnSpread * 0.38 + z1x) * 0.5 - 8,
      ctrlY: h * 0.52,
      drum: 'bayan',
    },
    2: {
      lane: 2,
      x: z2x,
      y: z2y,
      hitR,
      spawnX: vanishX + laneSpawnSpread * 0.38,
      spawnY: vanishY,
      ctrlX: (vanishX + laneSpawnSpread * 0.38 + z2x) * 0.5 + 8,
      ctrlY: h * 0.52,
      drum: 'dayan',
    },
    3: {
      lane: 3,
      x: z3x,
      y: z3y,
      hitR,
      spawnX: vanishX + laneSpawnSpread * 1.15,
      spawnY: vanishY,
      ctrlX: (vanishX + laneSpawnSpread * 1.15 + z3x) * 0.5 + 24,
      ctrlY: h * 0.5,
      drum: 'dayan',
    },
  };

  return {
    w,
    h,
    isCompact,
    horizonY,
    carpetTopY,
    vanishX,
    vanishY,
    bayan,
    dayan,
    zones,
    talaWheel: {
      cx: w * 0.5,
      cy: isCompact ? 86 : 74,
      r: isCompact ? 28 : 32,
    },
  };
}

/** Sample quadratic curve point and perspective scale for note travel progress t in [0, 1] */
export function sampleApproachCurve(
  zone: ZoneTarget,
  linearT: number,
): { x: number; y: number; scale: number } {
  // Slight perspective acceleration so distant orbs glide smoothly and snap faster as they near the rim!
  const t = Math.pow(Math.max(0, linearT), 1.48);
  const inv = 1 - t;
  const x = inv * inv * zone.spawnX + 2 * inv * t * zone.ctrlX + t * t * zone.x;
  const y = inv * inv * zone.spawnY + 2 * inv * t * zone.ctrlY + t * t * zone.y;
  const scale = 0.24 + 0.76 * t;
  return { x, y, scale };
}

/** Hit-test pointer click/tap against the four tabla zones */
export function pickLaneAtPoint(layout: GameLayout, px: number, py: number): LaneId | null {
  // Check syahi centers first (inner circles), then outer drum halves
  const bdx = px - layout.bayan.syahiX;
  const bdy = (py - layout.bayan.syahiY) / layout.bayan.tiltY;
  if (Math.hypot(bdx, bdy) <= layout.bayan.syahiR * 1.18) {
    return 1;
  }

  const ddx = px - layout.dayan.syahiX;
  const ddy = (py - layout.dayan.syahiY) / layout.dayan.tiltY;
  if (Math.hypot(ddx, ddy) <= layout.dayan.syahiR * 1.18) {
    return 2;
  }

  const boDx = px - layout.bayan.cx;
  const boDy = (py - layout.bayan.cy) / layout.bayan.tiltY;
  if (Math.hypot(boDx, boDy) <= layout.bayan.radius * 1.25) {
    return 0;
  }

  const doDx = px - layout.dayan.cx;
  const doDy = (py - layout.dayan.cy) / layout.dayan.tiltY;
  if (Math.hypot(doDx, doDy) <= layout.dayan.radius * 1.25) {
    return 3;
  }

  return null;
}
