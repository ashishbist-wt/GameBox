import { INGREDIENTS } from './ingredients';
import type { EvaluationResult, IngredientId, Order, OrderTemplate, StackedLayer } from './types';

export const ORDER_TEMPLATES: OrderTemplate[] = [
  // Wave 1: Cozy introductory 3–4 layer classics
  {
    id: 'hostel-exam',
    title: 'Hostel Exam Night',
    note: 'Crunch to survive calculus',
    minWave: 1,
    patienceSec: 34,
    recipe: ['murmura', 'imli', 'sev'],
  },
  {
    id: 'no-spicy-uncle',
    title: 'No-Spicy Uncle',
    note: 'Beta, bilkul teekha nahi!',
    minWave: 1,
    patienceSec: 35,
    recipe: ['murmura', 'aloo', 'imli', 'sev'],
  },
  {
    id: 'marine-classic',
    title: 'Rainy Drive Crunch',
    note: 'Marine Drive monsoon classic',
    minWave: 1,
    patienceSec: 35,
    recipe: ['murmura', 'pyaaz', 'imli', 'sev'],
  },
  {
    id: 'sweet-aunty',
    title: 'Sweet-Tooth Aunty',
    note: 'Tangy joy, extra nimbu',
    minWave: 1,
    patienceSec: 34,
    recipe: ['murmura', 'imli', 'nimbu', 'sev'],
  },

  // Wave 2: Flavorful 5 layer orders
  {
    id: 'extra-teekha',
    title: 'Extra Teekha Dare',
    note: 'Double green, zero regrets',
    minWave: 2,
    patienceSec: 36,
    recipe: ['murmura', 'pyaaz', 'teekhi', 'teekhi', 'sev'],
  },
  {
    id: 'last-local',
    title: 'Last Local Rush',
    note: '11:58 PM Churchgate special',
    minWave: 2,
    patienceSec: 31,
    recipe: ['murmura', 'aloo', 'pyaaz', 'teekhi', 'sev'],
  },
  {
    id: 'guitar-break',
    title: 'Guitarist on Break',
    note: 'Tangy riffs & crisp beats',
    minWave: 2,
    patienceSec: 35,
    recipe: ['murmura', 'imli', 'pyaaz', 'nimbu', 'sev'],
  },
  {
    id: 'jogger-cheat',
    title: "Joggers' Cheat Meal",
    note: "Don't tell my trainer",
    minWave: 2,
    patienceSec: 35,
    recipe: ['murmura', 'pyaaz', 'nimbu', 'teekhi', 'sev'],
  },

  // Wave 3: Rich 6 layer midnight orders
  {
    id: 'midnight-film',
    title: 'Midnight Filmmaker',
    note: 'Wrap party cone #12',
    minWave: 3,
    patienceSec: 37,
    recipe: ['murmura', 'aloo', 'pyaaz', 'imli', 'teekhi', 'sev'],
  },
  {
    id: 'bachelorette',
    title: 'Bachelorette Special',
    note: 'All drama, extra sev!',
    minWave: 3,
    patienceSec: 37,
    recipe: ['murmura', 'pyaaz', 'imli', 'nimbu', 'sev', 'sev'],
  },
  {
    id: 'broker-cooldown',
    title: 'Stockbroker Cool-Down',
    note: 'Heavy aloo, calm imli',
    minWave: 3,
    patienceSec: 36,
    recipe: ['aloo', 'imli', 'murmura', 'teekhi', 'nimbu', 'sev'],
  },

  // Wave 4+: Tall showstopper 7–8 layer towers!
  {
    id: 'bandstand-duo',
    title: 'Bandstand Lovers',
    note: 'One mega cone for two',
    minWave: 4,
    patienceSec: 39,
    recipe: ['murmura', 'aloo', 'imli', 'pyaaz', 'teekhi', 'nimbu', 'sev'],
  },
  {
    id: 'chaupati-legend',
    title: 'Chaupati Legend',
    note: 'Tower of midnight Mumbai!',
    minWave: 4,
    patienceSec: 40,
    recipe: ['murmura', 'aloo', 'pyaaz', 'imli', 'murmura', 'teekhi', 'sev'],
  },
  {
    id: 'double-decker',
    title: 'Double Decker Dare',
    note: 'Heavy base, steady hands',
    minWave: 5,
    patienceSec: 41,
    recipe: ['aloo', 'murmura', 'imli', 'pyaaz', 'aloo', 'teekhi', 'nimbu', 'sev'],
  },
];

const PROCEDURAL_TITLES: Array<{ title: string; note: string }> = [
  { title: 'Sea-Breeze Dreamer', note: 'Extra sparkle, keep it upright' },
  { title: 'Auto Driver VIP', note: 'Meter down, crunch up!' },
  { title: 'Radio RJ Craving', note: 'On-air snack break' },
  { title: 'Hostel Reunion', note: 'Build it tall like old times' },
  { title: 'Monsoon Poet', note: 'Half imli, half drama' },
  { title: 'Midnight Architect', note: 'Structurally sound bhel' },
  { title: 'Nariman Night Owl', note: 'Balanced portfolio of spice' },
  { title: 'Chai Addict Convert', note: 'Paired best with cutting chai' },
];

let nextOrderId = 1;

export function generateOrder(wave: number, avoidTitle?: string): Order {
  const eligible = ORDER_TEMPLATES.filter((t) => t.minWave <= wave);

  // On wave 5+, mix curated templates with playful procedural towers
  if (wave >= 5 && Math.random() < 0.45) {
    const pick = PROCEDURAL_TITLES[Math.floor(Math.random() * PROCEDURAL_TITLES.length)];
    const targetLen = Math.min(8, 6 + Math.floor((wave - 4) / 2));
    const recipe: IngredientId[] = [];
    // Always start with a hearty base
    recipe.push(Math.random() < 0.72 ? 'murmura' : 'aloo');
    const pool: IngredientId[] = ['murmura', 'aloo', 'pyaaz', 'imli', 'teekhi', 'nimbu'];
    while (recipe.length < targetLen - 1) {
      let next = pool[Math.floor(Math.random() * pool.length)];
      // Avoid 3 identical in a row
      if (
        recipe.length >= 2 &&
        recipe[recipe.length - 1] === next &&
        recipe[recipe.length - 2] === next
      ) {
        next = 'imli';
      }
      // Avoid too many aloo stacked back-to-back
      if (next === 'aloo' && recipe[recipe.length - 1] === 'aloo') {
        next = 'imli';
      }
      recipe.push(next);
    }
    recipe.push(Math.random() < 0.85 ? 'sev' : 'nimbu');
    const patienceMax = Math.max(25, 38 - Math.min(10, wave - 4) * 1.2);
    return {
      id: nextOrderId++,
      title: pick.title,
      note: pick.note,
      recipe,
      patienceMax,
      patience: patienceMax,
      wave,
      swingAngle: -0.22,
      swingVel: 0.4,
      enterProgress: 0,
    };
  }

  let pool = eligible.filter((t) => t.title !== avoidTitle);
  // Prefer slightly newer waves for excitement
  if (wave >= 3 && Math.random() < 0.65) {
    const harder = pool.filter((t) => t.minWave >= Math.max(2, wave - 2));
    if (harder.length > 0) pool = harder;
  }
  if (pool.length === 0) pool = eligible;
  const template = pool[Math.floor(Math.random() * pool.length)];

  // Slight patience tighten as waves climb (always stays cozy & fair)
  const waveScale = Math.max(0.74, 1 - (wave - 1) * 0.035);
  const patienceMax = Math.round(template.patienceSec * waveScale);

  return {
    id: nextOrderId++,
    title: template.title,
    note: template.note,
    recipe: [...template.recipe],
    patienceMax,
    patience: patienceMax,
    wave,
    swingAngle: -0.22,
    swingVel: 0.45,
    enterProgress: 0,
  };
}

/**
 * Computes how well the current stack matches the order recipe (bottom -> top).
 * Rewards exact positional matches strongly, with LCS partial credit so near-misses feel cozy.
 */
export function evaluateServedOrder(
  order: Order,
  layers: StackedLayer[],
  crispness: number,
  angleAbs: number,
  criticalAngle: number,
  combo: number
): EvaluationResult {
  const target = order.recipe;
  const actual = layers.map((l) => l.id);

  const exactMatch =
    actual.length === target.length && target.every((id, idx) => actual[idx] === id);

  // Positional matches
  let positional = 0;
  const minLen = Math.min(actual.length, target.length);
  for (let i = 0; i < minLen; i++) {
    if (actual[i] === target[i]) positional++;
  }

  // LCS for order-preserving similarity
  const m = target.length;
  const n = actual.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (target[i - 1] === actual[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }
  const lcs = dp[m][n];
  const lengthPenalty = Math.abs(m - n);
  const rawScore = Math.max(0, (lcs * 0.65 + positional * 0.35) - lengthPenalty * 0.35);
  const accuracy = exactMatch ? 1 : Math.min(0.95, Math.max(0, rawScore / Math.max(1, m)));

  const speedPct = Math.max(0, Math.min(1, order.patience / Math.max(1, order.patienceMax)));
  const balancePct = Math.max(0, Math.min(1, 1 - angleAbs / criticalAngle));

  // Extra zesty bonus from teekhi/nimbu/etc in matching cones
  let zestBonus = 0;
  for (const l of layers) {
    zestBonus += INGREDIENTS[l.id].zestBonus;
  }

  if (exactMatch && balancePct >= 0.45 && crispness >= 0.55) {
    const base = 140 + target.length * 40;
    const bonus = Math.round(crispness * 80 + speedPct * 90 + balancePct * 75 + zestBonus);
    const mult = 1 + Math.min(combo, 12) * 0.15;
    return {
      rating: 'PERFECT!',
      accuracy: 1,
      exactMatch: true,
      matchedCount: m,
      crispness,
      speedPct,
      balancePct,
      zestBonus,
      points: Math.round((base + bonus) * mult),
      comboAdded: true,
      loseNapkin: false,
    };
  }

  if (exactMatch || accuracy >= 0.72) {
    const base = 100 + target.length * 28;
    const bonus = Math.round(crispness * 45 + speedPct * 55 + balancePct * 45 + zestBonus * 0.7);
    const mult = 1 + Math.min(combo, 10) * 0.1;
    return {
      rating: 'TASTY!',
      accuracy,
      exactMatch,
      matchedCount: positional,
      crispness,
      speedPct,
      balancePct,
      zestBonus,
      points: Math.round((base + bonus) * mult),
      comboAdded: true,
      loseNapkin: false,
    };
  }

  if (accuracy >= 0.42) {
    const base = 45 + Math.round(accuracy * 60);
    return {
      rating: 'MESSY!',
      accuracy,
      exactMatch: false,
      matchedCount: positional,
      crispness,
      speedPct,
      balancePct,
      zestBonus: Math.round(zestBonus * 0.3),
      points: base,
      comboAdded: false,
      loseNapkin: false,
    };
  }

  return {
    rating: 'WRONG!',
    accuracy,
    exactMatch: false,
    matchedCount: positional,
    crispness,
    speedPct,
    balancePct,
    zestBonus: 0,
    points: 0,
    comboAdded: false,
    loseNapkin: true,
  };
}
