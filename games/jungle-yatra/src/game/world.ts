import {
  type Animal,
  type AnimalKind,
  type DiceShrine,
  type LadderKind,
  type LadderShortcut,
  type Pickup,
  type Platform,
  type RiverGap,
  WORLD,
  milestoneToX,
} from './types';

export interface GeneratedWorld {
  platforms: Platform[];
  riverGaps: RiverGap[];
  ladders: LadderShortcut[];
  shrines: DiceShrine[];
  animals: Animal[];
  pickups: Pickup[];
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function animalStats(kind: AnimalKind): { w: number; h: number; kb: number; hp: number } {
  switch (kind) {
    case 'cobra':
      return { w: 46, h: 46, kb: 4, hp: 2 };
    case 'monkey':
      return { w: 44, h: 46, kb: 3, hp: 1 };
    case 'croc':
      return { w: 78, h: 38, kb: 4, hp: 2 };
    case 'bhalu':
      return { w: 68, h: 56, kb: 5, hp: 2 };
    case 'tiger':
      return { w: 74, h: 48, kb: 6, hp: 3 };
  }
}

export function generateWorld(seed = 20261224): GeneratedWorld {
  const rng = makeRng(seed);
  const platforms: Platform[] = [];
  const riverGaps: RiverGap[] = [];
  const ladders: LadderShortcut[] = [];
  const shrines: DiceShrine[] = [];
  const animals: Animal[] = [];
  const pickups: Pickup[] = [];

  let nextPlatformId = 1;
  let nextAnimalId = 1;
  let nextPickupId = 1;

  const addPlat = (
    milestone: number,
    y: number,
    w: number,
    style: Platform['style'],
    h = 20,
    xOffset = 0,
  ) => {
    platforms.push({
      id: nextPlatformId++,
      x: milestoneToX(milestone) + xOffset,
      y,
      w,
      h,
      style,
      oneWay: true,
    });
  };

  const addAnimal = (kind: AnimalKind, milestone: number, xOffset = 0, yOverride?: number) => {
    const stats = animalStats(kind);
    const x = milestoneToX(milestone) + xOffset;
    const y = yOverride ?? (kind === 'monkey' ? -185 : kind === 'croc' ? 10 : 0);
    animals.push({
      id: nextAnimalId++,
      kind,
      homeX: x,
      homeY: y,
      x,
      y,
      vx: 0,
      vy: 0,
      w: stats.w,
      h: stats.h,
      facing: -1,
      state: 'patrol',
      stateTimer: rng() * 1.4,
      attackCooldown: 0.4 + rng() * 0.6,
      knockbackMilestones: stats.kb,
      animTime: rng() * 10,
      hitFlash: 0,
      hasDealtHit: false,
      hp: stats.hp,
      maxHp: stats.hp,
      defeated: false,
    });
  };

  const addPickup = (kind: Pickup['kind'], x: number, y: number) => {
    pickups.push({
      id: nextPickupId++,
      kind,
      x,
      y,
      bobPhase: rng() * Math.PI * 2,
      collected: false,
    });
  };

  // --- River Gaps (Zone 3: Monsoon River, milestones 41..60) ---
  const gapSpecs: [number, number][] = [
    [43.2, 230],
    [47.0, 260],
    [51.4, 240],
    [55.6, 285],
  ];
  for (const [m, w] of gapSpecs) {
    const gx = milestoneToX(m);
    riverGaps.push({ x: gx, w });
    // Stepping stone / lotus pad right above the river
    addPlat(m, -26, 78, 'lily', 16, w * 0.32);
    if (w > 250) {
      addPlat(m, -58, 72, 'lily', 16, w * 0.68);
    }
    // Crocodile guarding each gap!
    addAnimal('croc', m, w * 0.48, 8);
    // Reward marigolds across the jump arc
    addPickup('marigold', gx + w * 0.5, -110);
  }

  // --- Elevated Canopy / Escape Platforms ---
  const platSpecs: [number, number, number, Platform['style']][] = [
    // Zone 1: Village Edge
    [4.4, -108, 175, 'wood'],
    [11.2, -115, 200, 'branch'],
    [15.4, -110, 165, 'wood'],
    [17.8, -165, 190, 'branch'],
    // Zone 2: Bamboo Grove
    [22.5, -115, 185, 'bamboo'],
    [25.6, -155, 210, 'bamboo'],
    [29.5, -112, 180, 'bamboo'],
    [33.8, -125, 220, 'bamboo'],
    [37.2, -165, 190, 'bamboo'],
    // Zone 3: Monsoon River (upper bridge safe paths)
    [41.4, -118, 180, 'wood'],
    [45.1, -125, 210, 'wood'],
    [49.4, -120, 180, 'wood'],
    [53.4, -135, 210, 'wood'],
    [58.1, -112, 195, 'stone'],
    // Zone 4: Ancient Ruins
    [62.2, -115, 190, 'ruin'],
    [65.8, -155, 210, 'ruin'],
    [69.4, -118, 200, 'ruin'],
    [72.6, -158, 195, 'ruin'],
    [76.4, -120, 195, 'ruin'],
    // Zone 5: Tiger's Ridge
    [81.8, -116, 185, 'stone'],
    [85.0, -152, 190, 'stone'],
    [89.4, -118, 195, 'stone'],
    [93.2, -152, 205, 'stone'],
    [96.6, -115, 175, 'stone'],
  ];

  for (const [m, y, w, style] of platSpecs) {
    addPlat(m, y, w, style);
    // Line of marigolds on some upper platforms
    if (rng() < 0.72) {
      const baseX = milestoneToX(m);
      addPickup('marigold', baseX + w * 0.28, y - 34);
      addPickup('marigold', baseX + w * 0.68, y - 34);
    }
  }

  // --- Classic Saanp Seedhi Shortcut "Ladders" (placed safely before each Stage Boss!) ---
  const ladderSpecs: [number, number, LadderKind][] = [
    [7.2, 16.0, 'bamboo'],
    [20.6, 29.8, 'vine'],
    [31.0, 37.2, 'vine'],
    [49.6, 56.6, 'tortoise'],
    [63.2, 72.2, 'bamboo'],
    [72.8, 77.0, 'lotus'],
    [86.8, 93.6, 'vine'],
  ];

  ladderSpecs.forEach(([fromM, toM, kind], idx) => {
    ladders.push({
      id: idx + 1,
      fromMilestone: fromM,
      toMilestone: toM,
      startX: milestoneToX(fromM),
      startY: 0,
      endX: milestoneToX(toM),
      endY: -120,
      kind,
      used: false,
      pulsePhase: idx * 1.1,
    });
  });

  // --- Lucky Dice Shrines (Snakes & Ladders thrill!) ---
  const shrineMilestones = [12.5, 27.5, 45.8, 60.5, 74.0, 88.2];
  shrineMilestones.forEach((m, idx) => {
    shrines.push({
      id: idx + 1,
      milestone: m,
      x: milestoneToX(m),
      y: 0,
      used: false,
      rolling: false,
      rollTimer: 0,
      displayFace: ((idx * 2) % 6) + 1,
      finalFace: 1,
      glowTimer: 0,
    });
  });

  // --- Wild Animal Encounters (living "snakes" trying to knock you back!) ---
  // Zone 1: Friendly intro — Cobras & Monkeys
  addAnimal('cobra', 5.6);
  addAnimal('cobra', 9.8);
  addAnimal('monkey', 11.7, 0, -195);
  addAnimal('cobra', 14.8);

  // Zone 2: Bamboo Grove — Cobras, Monkeys, first Bhalu!
  addAnimal('cobra', 23.0);
  addAnimal('monkey', 25.9, 0, -215);
  addAnimal('bhalu', 28.9);
  addAnimal('cobra', 31.8);
  addAnimal('monkey', 34.4, 0, -215);

  // Zone 3: Monsoon River — Crocs already at gaps + riverbank Cobras & Monkeys
  addAnimal('cobra', 41.9);
  addAnimal('monkey', 45.5, 0, -198);
  addAnimal('cobra', 50.1);
  addAnimal('bhalu', 54.0);

  // Zone 4: Ancient Ruins — Mixed pack + first Bengal Tiger!
  addAnimal('cobra', 62.6);
  addAnimal('monkey', 66.2, 0, -210);
  addAnimal('bhalu', 68.8);
  addAnimal('tiger', 71.9);
  addAnimal('cobra', 75.8);

  // Zone 5: Tiger's Ridge — Exciting finale run to Final Boss & Shrine 100!
  addAnimal('tiger', 82.6);
  addAnimal('cobra', 85.4);
  addAnimal('bhalu', 87.6);
  addAnimal('monkey', 90.2, 0, -210);
  addAnimal('tiger', 92.4);

  // --- Stage Guardian Bosses (Defeat each to permanently absorb its Beast Power & shatter the Stage Seal!) ---
  const addBoss = (
    stage: number,
    kind: AnimalKind,
    milestone: number,
    bossName: string,
    bossHindi: string,
    hp: number,
    scale: number,
    yOverride?: number,
  ) => {
    const base = animalStats(kind);
    const x = milestoneToX(milestone);
    const y = yOverride ?? (kind === 'monkey' ? -158 : 0);
    animals.push({
      id: nextAnimalId++,
      kind,
      homeX: x,
      homeY: y,
      x,
      y,
      vx: 0,
      vy: 0,
      w: Math.round(base.w * scale),
      h: Math.round(base.h * scale),
      facing: -1,
      state: 'patrol',
      stateTimer: 0.4,
      attackCooldown: 0.7,
      knockbackMilestones: Math.max(3, base.kb - 1),
      animTime: 0,
      hitFlash: 0,
      hasDealtHit: false,
      hp,
      maxHp: hp,
      defeated: false,
      isBoss: true,
      bossName,
      bossHindi,
      bossStage: stage,
      scale,
      gateX: x + 120,
    });
  };

  addBoss(1, 'cobra', 19.1, 'Naga King', 'नागराज', 5, 1.55);
  addBoss(2, 'monkey', 39.1, 'Vanar Chief', 'वानर सरदार', 5, 1.5, -148);
  addBoss(3, 'croc', 59.0, 'Raja Magarmach', 'मगर राजा', 6, 1.48, 0);
  addBoss(4, 'bhalu', 79.0, 'Kala Bhalu', 'काला भालू', 7, 1.52);
  addBoss(5, 'tiger', 97.6, 'Sher-e-Jung', 'शेर-ए-जंग', 8, 1.58);

  // --- Trail Collectibles: Marigolds, Golden Mangoes (heal!), Power Charms ---
  for (let m = 2.8; m <= 98; m += 3.2) {
    const mx = milestoneToX(m);
    const overGap = riverGaps.some((g) => mx > g.x - 10 && mx < g.x + g.w + 10);
    if (overGap) continue;
    addPickup('marigold', mx, -46);
  }

  // Golden Mangoes (restore +1 heart) placed generously across zones
  const mangoSpots = [16.8, 32.6, 48.8, 64.8, 80.5, 91.2];
  for (const m of mangoSpots) {
    addPickup('mango', milestoneToX(m), -66);
  }

  // Power Charms (instant recharge!)
  addPickup('shieldCharm', milestoneToX(14.0), -64);
  addPickup('fluteCharm', milestoneToX(26.5), -205);
  addPickup('shieldCharm', milestoneToX(44.8), -170);
  addPickup('fluteCharm', milestoneToX(59.2), -68);
  addPickup('shieldCharm', milestoneToX(70.2), -165);
  addPickup('fluteCharm', milestoneToX(84.2), -68);
  addPickup('shieldCharm', milestoneToX(93.8), -200);

  return { platforms, riverGaps, ladders, shrines, animals, pickups };
}

export function resetWorldDynamicState(world: GeneratedWorld): void {
  for (const l of world.ladders) l.used = false;
  for (const s of world.shrines) {
    s.used = false;
    s.rolling = false;
    s.rollTimer = 0;
    s.glowTimer = 0;
  }
  for (const p of world.pickups) p.collected = false;
  for (const a of world.animals) {
    a.x = a.homeX;
    a.y = a.homeY;
    a.vx = 0;
    a.vy = 0;
    a.facing = -1;
    a.state = 'patrol';
    a.stateTimer = 0.5;
    a.attackCooldown = 0.6;
    a.hitFlash = 0;
    a.hasDealtHit = false;
    a.hp = a.maxHp;
    a.defeated = false;
  }
  void WORLD;
}
