import type { Block, ItemDef, ItemKind, SignalMilestone } from './types';

export const PX_PER_METER = 42;
export const TERRACE_HALF_W = 195;

export const SIGNAL_MILESTONES: SignalMilestone[] = [
  {
    bars: 1,
    heightM: 3.5,
    tag: 'EDGE E!',
    label: '1 Bar — Edge E!',
    quip: 'WhatsApp text sent… maybe.',
    color: '#ff6b6b',
    points: 150,
  },
  {
    bars: 2,
    heightM: 7.5,
    tag: '3G',
    label: '2 Bars — 3G Buffering…',
    quip: 'Half a reel loaded!',
    color: '#ffa94d',
    points: 250,
  },
  {
    bars: 3,
    heightM: 12.0,
    tag: '4G',
    label: '3 Bars — 4G Stable!',
    quip: 'Video call chal gayi!',
    color: '#ffd43b',
    points: 400,
  },
  {
    bars: 4,
    heightM: 17.5,
    tag: 'HD+',
    label: '4 Bars — HD Stream!',
    quip: '4K buffering? Never heard of it!',
    color: '#4ce8b4',
    points: 600,
  },
  {
    bars: 5,
    heightM: 23.5,
    tag: '5G!',
    label: '5 Bars — 5G JUGAAD MASTER!',
    quip: 'ISRO wants to know your location.',
    color: '#ffcf56',
    points: 1000,
  },
];

export const ITEM_DEFS: Record<ItemKind, ItemDef> = {
  crate: {
    kind: 'crate',
    name: 'Vegetable Crate',
    width: 112,
    height: 48,
    density: 0.0014,
    friction: 0.82,
    restitution: 0.06,
    material: 'wood',
    comOffsetX: 0,
    comOffsetY: -2,
    footScale: 0.96,
    bonusPoints: 30,
    signalBoostPx: 0,
    windFactor: 0.7,
    hangTilt: 0,
  },
  cooler: {
    kind: 'cooler',
    name: 'Desert Cooler',
    width: 96,
    height: 68,
    density: 0.002,
    friction: 0.8,
    restitution: 0.04,
    material: 'metal',
    comOffsetX: 0,
    comOffsetY: -5,
    footScale: 0.94,
    bonusPoints: 45,
    signalBoostPx: 0,
    windFactor: 0.55,
    hangTilt: 0,
  },
  chair: {
    kind: 'chair',
    name: 'Monobloc Chair',
    width: 68,
    height: 62,
    density: 0.00085,
    friction: 0.62,
    restitution: 0.14,
    material: 'plastic',
    comOffsetX: -3,
    comOffsetY: 2,
    footScale: 0.76,
    bonusPoints: 60,
    signalBoostPx: 0,
    windFactor: 1.35,
    hangTilt: 0.08,
  },
  charpai: {
    kind: 'charpai',
    name: 'Woven Charpai',
    width: 158,
    height: 36,
    density: 0.00115,
    friction: 0.88,
    restitution: 0.05,
    material: 'wood',
    comOffsetX: 0,
    comOffsetY: 0,
    footScale: 0.95,
    bonusPoints: 70,
    signalBoostPx: 0,
    windFactor: 1.05,
    hangTilt: 0,
  },
  tiffin: {
    kind: 'tiffin',
    name: 'Steel Trunk',
    width: 78,
    height: 44,
    density: 0.0024,
    friction: 0.7,
    restitution: 0.06,
    material: 'metal',
    comOffsetX: 0,
    comOffsetY: -3,
    footScale: 0.94,
    bonusPoints: 40,
    signalBoostPx: 0,
    windFactor: 0.4,
    hangTilt: 0,
  },
  tv: {
    kind: 'tv',
    name: 'CRT TV',
    width: 82,
    height: 58,
    density: 0.0019,
    friction: 0.74,
    restitution: 0.08,
    material: 'plastic',
    comOffsetX: 5, // classic tube glass front weight!
    comOffsetY: 2,
    footScale: 0.86,
    bonusPoints: 55,
    signalBoostPx: 14, // rabbit ears help a tiny bit!
    windFactor: 0.65,
    hangTilt: -0.05,
  },
  cylinder: {
    kind: 'cylinder',
    name: 'Water Can / LPG',
    width: 56,
    height: 64,
    density: 0.00165,
    friction: 0.56,
    restitution: 0.22,
    material: 'bouncy',
    comOffsetX: 0,
    comOffsetY: -2,
    footScale: 0.68,
    bonusPoints: 75,
    signalBoostPx: 0,
    windFactor: 0.75,
    hangTilt: 0.05,
  },
  suitcase: {
    kind: 'suitcase',
    name: 'Old Suitcase',
    width: 98,
    height: 42,
    density: 0.00145,
    friction: 0.8,
    restitution: 0.07,
    material: 'wood',
    comOffsetX: 0,
    comOffsetY: -1,
    footScale: 0.95,
    bonusPoints: 40,
    signalBoostPx: 0,
    windFactor: 0.72,
    hangTilt: 0,
  },
  router: {
    kind: 'router',
    name: 'Golden Router',
    width: 92,
    height: 50,
    density: 0.0017,
    friction: 0.86,
    restitution: 0.05,
    material: 'metal',
    comOffsetX: 0,
    comOffsetY: -3,
    footScale: 0.94,
    bonusPoints: 180,
    signalBoostPx: 38, // boosts Wi-Fi reach!
    windFactor: 0.6,
    hangTilt: 0,
  },
};

export function getDisplayName(kind: ItemKind, variant: number): string {
  if (kind === 'cylinder') {
    return variant === 0 ? 'LPG Cylinder' : 'Bisleri Water Can';
  }
  return ITEM_DEFS[kind].name;
}

let nextBlockId = 1;

export function createBlock(
  kind: ItemKind,
  x: number,
  y: number,
  angle = 0,
  variant = Math.random() < 0.5 ? 0 : 1
): Block {
  const def = ITEM_DEFS[kind];
  const mass = def.width * def.height * def.density;
  const inertia = (mass * (def.width * def.width + def.height * def.height)) / 12;

  return {
    id: nextBlockId++,
    kind,
    variant,
    w: def.width,
    h: def.height,
    hw: def.width * 0.5,
    hh: def.height * 0.5,
    x,
    y,
    a: angle,
    vx: 0,
    vy: 0,
    va: 0,
    mass,
    invM: 1 / mass,
    inertia,
    invI: 1 / inertia,
    friction: def.friction,
    restitution: def.restitution,
    material: def.material,
    comOffsetX: def.comOffsetX,
    comOffsetY: def.comOffsetY,
    footScale: def.footScale,
    windFactor: def.windFactor,
    signalBoostPx: def.signalBoostPx,
    bonusPoints: def.bonusPoints,
    landed: false,
    settled: false,
    settleTimer: 0,
    sleepTimer: 0,
    sleeping: false,
    perfect: false,
    ductTapeTimer: 0,
    gluedToId: null,
    wobbleSeed: Math.random() * Math.PI * 2,
    antennaFlex: 0,
    hitFlash: 0,
  };
}

/** Smart wave-based item picker so early game feels generous and mid/late game mixes hilarious quirks + lifesavers. */
export function pickNextItem(
  dropIndex: number,
  prevKind: ItemKind | null
): { kind: ItemKind; variant: number } {
  let kind: ItemKind;

  if (dropIndex === 0) {
    kind = 'crate';
  } else if (dropIndex === 1) {
    kind = 'cooler';
  } else if (dropIndex === 2) {
    kind = 'suitcase';
  } else if (dropIndex > 0 && dropIndex % 8 === 6) {
    // Golden Router crate arrives periodically as a joyful boost!
    kind = 'router';
  } else if (dropIndex > 3 && dropIndex % 7 === 4) {
    // Woven Charpai relief bridge!
    kind = 'charpai';
  } else {
    const earlyPool: ItemKind[] = ['crate', 'cooler', 'suitcase', 'tiffin', 'tv', 'chair'];
    const midPool: ItemKind[] = [
      'crate',
      'cooler',
      'chair',
      'tiffin',
      'tv',
      'cylinder',
      'suitcase',
      'charpai',
    ];
    const latePool: ItemKind[] = [
      'crate',
      'cooler',
      'chair',
      'chair',
      'tiffin',
      'tv',
      'cylinder',
      'cylinder',
      'suitcase',
      'charpai',
      'router',
    ];

    const pool = dropIndex < 6 ? earlyPool : dropIndex < 14 ? midPool : latePool;
    kind = pool[Math.floor(Math.random() * pool.length)];
    // Avoid giving two awkward cylinders/chairs in a row
    if (kind === prevKind && (kind === 'cylinder' || kind === 'chair' || kind === 'router')) {
      kind = 'crate';
    }
  }

  return {
    kind,
    variant: Math.random() < 0.5 ? 0 : 1,
  };
}
