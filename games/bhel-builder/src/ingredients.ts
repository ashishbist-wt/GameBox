import type { IngredientDef, IngredientId } from './types';

export const INGREDIENT_LIST: IngredientDef[] = [
  {
    id: 'murmura',
    key: 1,
    name: 'Murmura',
    shortName: 'Murmura',
    roleTag: 'Light Base',
    color: '#F5E4B8',
    accentColor: '#DFC384',
    shadowColor: '#B39255',
    weight: 0.45,
    layerHeight: 22,
    grip: 0.92,
    stabilizeFactor: 0.12,
    moisture: -0.05,
    freshBoost: 0.08,
    zestBonus: 0,
    isLiquid: false,
  },
  {
    id: 'aloo',
    key: 2,
    name: 'Aloo Boil',
    shortName: 'Aloo',
    roleTag: 'Heavy',
    color: '#E6A94B',
    accentColor: '#C57B27',
    shadowColor: '#8B4D13',
    weight: 1.25,
    layerHeight: 21,
    grip: 0.56,
    stabilizeFactor: 0,
    moisture: 0.02,
    freshBoost: 0,
    zestBonus: 10,
    isLiquid: false,
  },
  {
    id: 'pyaaz',
    key: 3,
    name: 'Pyaaz-Tamatar',
    shortName: 'Pyaaz',
    roleTag: 'Juicy',
    color: '#E15A55',
    accentColor: '#D67EA6',
    shadowColor: '#8D2832',
    weight: 0.82,
    layerHeight: 19,
    grip: 0.72,
    stabilizeFactor: 0.05,
    moisture: 0.09,
    freshBoost: 0.04,
    zestBonus: 10,
    isLiquid: false,
  },
  {
    id: 'imli',
    key: 4,
    name: 'Imli Chutney',
    shortName: 'Imli',
    roleTag: 'Stabilizer',
    color: '#6B2B14',
    accentColor: '#B96124',
    shadowColor: '#3B1508',
    weight: 0.48,
    layerHeight: 13,
    grip: 1.0,
    stabilizeFactor: 0.68,
    moisture: 0.11,
    freshBoost: 0,
    zestBonus: 15,
    isLiquid: true,
  },
  {
    id: 'teekhi',
    key: 5,
    name: 'Teekhi Chutney',
    shortName: 'Teekhi',
    roleTag: 'Zesty +',
    color: '#2FB359',
    accentColor: '#7BE86A',
    shadowColor: '#135E30',
    weight: 0.44,
    layerHeight: 13,
    grip: 0.82,
    stabilizeFactor: 0.16,
    moisture: 0.12,
    freshBoost: 0.06,
    zestBonus: 30,
    isLiquid: true,
  },
  {
    id: 'nimbu',
    key: 6,
    name: 'Nimbu',
    shortName: 'Nimbu',
    roleTag: 'Fresh +',
    color: '#C7E83A',
    accentColor: '#F3FF9D',
    shadowColor: '#6D9913',
    weight: 0.22,
    layerHeight: 10,
    grip: 0.9,
    stabilizeFactor: 0.1,
    moisture: -0.25,
    freshBoost: 0.32,
    zestBonus: 20,
    isLiquid: true,
  },
  {
    id: 'sev',
    key: 7,
    name: 'Sev',
    shortName: 'Sev',
    roleTag: 'Crown',
    color: '#F7C93B',
    accentColor: '#FFE88A',
    shadowColor: '#B8820E',
    weight: 0.36,
    layerHeight: 20,
    grip: 0.78,
    stabilizeFactor: 0,
    moisture: -0.1,
    freshBoost: 0.14,
    zestBonus: 15,
    isLiquid: false,
  },
];

export const INGREDIENTS: Record<IngredientId, IngredientDef> = INGREDIENT_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<IngredientId, IngredientDef>
);

/** Deterministic pseudo-random helper for stable hand-crafted layer art */
export function seededRand(seed: number): () => number {
  let s = (seed * 1664525 + 1013904223) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s & 0xfffffff) / 0x10000000;
  };
}

/**
 * Draw a hand-crafted slice/mound of an ingredient centered around (0, 0).
 * Used for stacked layers inside the cone, falling chunks, and bowl tops.
 */
export function drawIngredientArt(
  ctx: CanvasRenderingContext2D,
  id: IngredientId,
  halfW: number,
  height: number,
  seed: number,
  opts?: { isTop?: boolean; glued?: boolean; isBowl?: boolean }
): void {
  const rand = seededRand(seed);
  const isTop = opts?.isTop ?? false;
  const isBowl = opts?.isBowl ?? false;

  ctx.save();

  switch (id) {
    case 'murmura': {
      // Soft cream mound base so gaps never look transparent
      ctx.fillStyle = '#E5CB8F';
      ctx.beginPath();
      ctx.moveTo(-halfW, height * 0.48);
      ctx.quadraticCurveTo(-halfW * 0.65, -height * 0.65, 0, -height * (isTop || isBowl ? 0.78 : 0.48));
      ctx.quadraticCurveTo(halfW * 0.65, -height * 0.65, halfW, height * 0.48);
      ctx.closePath();
      ctx.fill();

      // Puffed rice grains
      const count = Math.max(18, Math.floor(halfW * 0.9));
      for (let i = 0; i < count; i++) {
        const t = rand();
        const gx = (t * 2 - 1) * (halfW * 0.94);
        const arch = (1 - (gx / halfW) * (gx / halfW)) * (isTop || isBowl ? height * 0.35 : height * 0.14);
        const gy = (rand() - 0.5) * height * 0.72 - arch * rand();
        const ang = (rand() - 0.5) * Math.PI;
        const rx = 4.2 + rand() * 3.1;
        const ry = 2.0 + rand() * 1.1;

        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(ang);
        ctx.fillStyle = rand() > 0.25 ? '#FFF3CF' : '#E7CA82';
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(150, 110, 48, 0.38)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        // tiny highlight dot
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.ellipse(-rx * 0.22, -ry * 0.25, rx * 0.3, ry * 0.25, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Subtle roasted peanut flecks
      for (let i = 0; i < Math.floor(halfW / 18); i++) {
        const px = (rand() * 2 - 1) * halfW * 0.78;
        const py = (rand() - 0.5) * height * 0.5;
        ctx.fillStyle = '#A8642A';
        ctx.beginPath();
        ctx.ellipse(px, py, 3.6, 2.3, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'aloo': {
      // Base shadow fill
      ctx.fillStyle = '#9C5C18';
      ctx.beginPath();
      ctx.roundRect(-halfW * 0.96, -height * 0.36, halfW * 1.92, height * 0.85, 6);
      ctx.fill();

      // Chunky spiced potato cubes
      const count = Math.max(6, Math.floor(halfW / 7.5));
      for (let i = 0; i < count; i++) {
        const cx = ((i + 0.5) / count - 0.5) * halfW * 1.72 + (rand() - 0.5) * 6;
        const cy = (rand() - 0.45) * height * 0.52 - (isTop || isBowl ? 2 : 0);
        const s = 9 + rand() * 5;
        const rot = (rand() - 0.5) * 0.55;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        // Cube body
        ctx.fillStyle = rand() > 0.35 ? '#F2B854' : '#E29E3B';
        ctx.beginPath();
        ctx.roundRect(-s * 0.5, -s * 0.46, s, s * 0.92, 2.8);
        ctx.fill();
        // Top highlight bevel
        ctx.fillStyle = '#FFD987';
        ctx.beginPath();
        ctx.roundRect(-s * 0.42, -s * 0.38, s * 0.84, s * 0.36, 1.8);
        ctx.fill();
        // Masala outline
        ctx.strokeStyle = 'rgba(130, 62, 12, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(-s * 0.5, -s * 0.46, s, s * 0.92, 2.8);
        ctx.stroke();
        // Roasted cumin / red chili specks
        ctx.fillStyle = '#8F2612';
        ctx.fillRect(-s * 0.2, 0, 1.8, 1.8);
        ctx.fillStyle = '#4B2A0C';
        ctx.fillRect(s * 0.14, -s * 0.15, 1.6, 1.6);
        ctx.restore();
      }
      break;
    }

    case 'pyaaz': {
      // Base ruby-onion bed
      ctx.fillStyle = '#99343E';
      ctx.beginPath();
      ctx.roundRect(-halfW * 0.98, -height * 0.35, halfW * 1.96, height * 0.82, 7);
      ctx.fill();

      // Glossy ruby tomato cubes & crisp pink-violet onion crescents
      const count = Math.max(9, Math.floor(halfW / 5.5));
      for (let i = 0; i < count; i++) {
        const px = (rand() * 2 - 1) * halfW * 0.86;
        const py = (rand() - 0.48) * height * 0.62 - (isTop || isBowl ? 2.5 : 0);
        const type = rand();

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate((rand() - 0.5) * 1.4);

        if (type < 0.48) {
          // Tomato cube
          const s = 6.5 + rand() * 3.8;
          ctx.fillStyle = rand() > 0.3 ? '#E6463B' : '#F46A52';
          ctx.beginPath();
          ctx.roundRect(-s * 0.5, -s * 0.45, s, s * 0.9, 2.2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 224, 180, 0.72)';
          ctx.fillRect(-s * 0.26, -s * 0.2, 2.2, 1.6);
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath();
          ctx.arc(-s * 0.18, -s * 0.24, 1.4, 0, Math.PI * 2);
          ctx.fill();
        } else if (type < 0.84) {
          // Onion crescent
          const r = 5.2 + rand() * 3.2;
          ctx.strokeStyle = rand() > 0.35 ? '#F6DCEB' : '#E09AC1';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 1.5, r, Math.PI * 1.08, Math.PI * 1.92);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(132, 34, 88, 0.65)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(0, 1.5, r + 1.1, Math.PI * 1.12, Math.PI * 1.88);
          ctx.stroke();
        } else {
          // Fresh coriander leaf fleck
          ctx.fillStyle = '#38A84C';
          ctx.beginPath();
          ctx.ellipse(0, 0, 4.2, 2.2, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#73D97E';
          ctx.beginPath();
          ctx.ellipse(-1, -0.6, 1.8, 0.8, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      break;
    }

    case 'imli': {
      // Rich glossy dark tamarind drizzle ribbon with playful drips
      ctx.fillStyle = '#4A1B0B';
      ctx.beginPath();
      ctx.moveTo(-halfW, 0);
      const waves = 6;
      for (let i = 0; i <= waves; i++) {
        const x = -halfW + (halfW * 2 * i) / waves;
        const drip = i % 2 === 1 ? height * (0.55 + rand() * 0.45) : height * (0.2 + rand() * 0.16);
        const cx = x - halfW / waves;
        ctx.quadraticCurveTo(cx, height * 0.25, x, drip);
      }
      ctx.lineTo(halfW, -height * 0.45);
      ctx.quadraticCurveTo(0, -height * 0.72, -halfW, -height * 0.45);
      ctx.closePath();
      ctx.fill();

      // Warm amber swirl ribbon
      ctx.strokeStyle = '#9C4419';
      ctx.lineWidth = Math.max(3, height * 0.32);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) {
        const x = -halfW * 0.92 + (halfW * 1.84 * i) / 10;
        const y = Math.sin(i * 1.15 + seed) * height * 0.18 - height * 0.12;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Glossy specular shine streaks
      ctx.strokeStyle = 'rgba(255, 198, 130, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-halfW * 0.72, -height * 0.28);
      ctx.quadraticCurveTo(-halfW * 0.35, -height * 0.44, -halfW * 0.08, -height * 0.24);
      ctx.moveTo(halfW * 0.15, -height * 0.3);
      ctx.quadraticCurveTo(halfW * 0.45, -height * 0.45, halfW * 0.74, -height * 0.24);
      ctx.stroke();
      break;
    }

    case 'teekhi': {
      // Vibrant mint-green chili chutney ribbon
      ctx.fillStyle = '#176E36';
      ctx.beginPath();
      ctx.moveTo(-halfW, 0);
      const waves = 7;
      for (let i = 0; i <= waves; i++) {
        const x = -halfW + (halfW * 2 * i) / waves;
        const drip = i % 2 === 1 ? height * (0.48 + rand() * 0.48) : height * (0.16 + rand() * 0.14);
        ctx.quadraticCurveTo(x - halfW / waves, height * 0.22, x, drip);
      }
      ctx.lineTo(halfW, -height * 0.46);
      ctx.quadraticCurveTo(0, -height * 0.7, -halfW, -height * 0.46);
      ctx.closePath();
      ctx.fill();

      // Bright emerald-lime top coat
      ctx.strokeStyle = '#40CF67';
      ctx.lineWidth = Math.max(3, height * 0.34);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) {
        const x = -halfW * 0.92 + (halfW * 1.84 * i) / 10;
        const y = Math.cos(i * 1.2 + seed) * height * 0.17 - height * 0.14;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Chili specks & fresh shine
      for (let i = 0; i < Math.floor(halfW / 12); i++) {
        ctx.fillStyle = rand() > 0.4 ? '#D63826' : '#E8FFAE';
        ctx.beginPath();
        ctx.arc((rand() * 2 - 1) * halfW * 0.8, (rand() - 0.5) * height * 0.45, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(218, 255, 198, 0.7)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-halfW * 0.65, -height * 0.28);
      ctx.quadraticCurveTo(-halfW * 0.25, -height * 0.42, halfW * 0.1, -height * 0.25);
      ctx.stroke();
      break;
    }

    case 'nimbu': {
      // Sparkling tangy lime drizzle & wedges
      const grad = ctx.createLinearGradient(-halfW, 0, halfW, 0);
      grad.addColorStop(0, 'rgba(195, 240, 62, 0.85)');
      grad.addColorStop(0.5, 'rgba(244, 255, 150, 0.95)');
      grad.addColorStop(1, 'rgba(164, 224, 42, 0.85)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(-halfW * 0.95, -height * 0.48, halfW * 1.9, height * 0.72, 6);
      ctx.fill();

      // Citrus droplets & sparkle stars
      const droplets = Math.max(5, Math.floor(halfW / 9));
      for (let i = 0; i < droplets; i++) {
        const dx = (rand() * 2 - 1) * halfW * 0.85;
        const dy = (rand() - 0.55) * height * 0.8;
        ctx.fillStyle = '#F7FFC4';
        ctx.beginPath();
        ctx.arc(dx, dy, 1.8 + rand() * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw 1 or 2 cute lime wedges (especially in bowl or top)
      const wedgeCount = isBowl ? 3 : isTop ? 2 : 1;
      for (let w = 0; w < wedgeCount; w++) {
        const wx = isBowl ? (w - 1) * halfW * 0.48 : (w === 0 ? -halfW * 0.28 : halfW * 0.34);
        const wy = isBowl ? (w === 1 ? -4 : 3) : -height * 0.32;
        const wr = isBowl ? halfW * 0.34 : Math.min(11, halfW * 0.24);
        ctx.save();
        ctx.translate(wx, wy);
        ctx.rotate((w - 0.5) * 0.35 + (isBowl ? 0.1 : -0.15));
        // Outer rind
        ctx.fillStyle = '#4E9A1D';
        ctx.beginPath();
        ctx.arc(0, 0, wr, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        // White pith
        ctx.fillStyle = '#F3FBE0';
        ctx.beginPath();
        ctx.arc(0, 0, wr * 0.85, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        // Juicy lime flesh
        ctx.fillStyle = '#D7F54E';
        ctx.beginPath();
        ctx.arc(0, 0, wr * 0.72, 0.08, Math.PI - 0.08);
        ctx.closePath();
        ctx.fill();
        // Segments
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 1;
        for (let a = 0.55; a < Math.PI - 0.3; a += 0.65) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * wr * 0.72, Math.sin(a) * wr * 0.72);
          ctx.stroke();
        }
        ctx.restore();
      }
      break;
    }

    case 'sev': {
      // Airy golden base mound
      ctx.fillStyle = '#D99B15';
      ctx.beginPath();
      ctx.moveTo(-halfW, height * 0.45);
      ctx.quadraticCurveTo(-halfW * 0.7, -height * 0.72, 0, -height * (isTop || isBowl ? 0.96 : 0.56));
      ctx.quadraticCurveTo(halfW * 0.7, -height * 0.72, halfW, height * 0.45);
      ctx.closePath();
      ctx.fill();

      // Tangled crispy golden noodle strands!
      const strands = Math.max(22, Math.floor(halfW * 1.15));
      ctx.lineCap = 'round';
      for (let i = 0; i < strands; i++) {
        const sx = (rand() * 2 - 1) * halfW * 0.92;
        const arch = (1 - (sx / halfW) * (sx / halfW)) * (isTop || isBowl ? height * 0.48 : height * 0.18);
        const sy = (rand() - 0.48) * height * 0.68 - arch * rand();
        const len = 8 + rand() * 8;
        const ang = (rand() - 0.5) * 2.2;
        const bend = (rand() - 0.5) * 5;

        const ex = sx + Math.cos(ang) * len;
        const ey = sy + Math.sin(ang) * len * 0.48;
        const mx = (sx + ex) * 0.5 - Math.sin(ang) * bend;
        const my = (sy + ey) * 0.5 + Math.cos(ang) * bend * 0.5;

        // Shadow stroke
        ctx.strokeStyle = 'rgba(138, 86, 6, 0.55)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy + 1);
        ctx.quadraticCurveTo(mx, my + 1, ex, ey + 1);
        ctx.stroke();

        // Golden crispy strand
        ctx.strokeStyle = rand() > 0.3 ? '#FFD245' : '#FFE98F';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(mx, my, ex, ey);
        ctx.stroke();
      }
      break;
    }
  }

  // Subtle sticky sheen badge if stabilized by Imli
  if (opts?.glued) {
    ctx.strokeStyle = 'rgba(185, 97, 36, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-halfW * 0.72, height * 0.38);
    ctx.lineTo(halfW * 0.72, height * 0.38);
    ctx.stroke();
  }

  ctx.restore();
}

/** Draw a tiny crisp icon of an ingredient (used on order ticket recipe stacks) */
export function drawIngredientChipIcon(
  ctx: CanvasRenderingContext2D,
  id: IngredientId,
  cx: number,
  cy: number,
  r: number
): void {
  const def = INGREDIENTS[id];
  ctx.save();
  ctx.translate(cx, cy);

  // Soft badge disc
  ctx.fillStyle = def.color;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = def.shadowColor;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Inner distinctive micro-glyph
  switch (id) {
    case 'murmura':
      ctx.fillStyle = '#FFF9E8';
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, -r * 0.1, r * 0.28, r * 0.16, -0.4, 0, Math.PI * 2);
      ctx.ellipse(r * 0.22, r * 0.18, r * 0.28, r * 0.16, 0.5, 0, Math.PI * 2);
      ctx.ellipse(r * 0.05, -r * 0.32, r * 0.22, r * 0.13, 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'aloo':
      ctx.fillStyle = '#FFE2A0';
      ctx.fillRect(-r * 0.42, -r * 0.4, r * 0.84, r * 0.8);
      ctx.strokeStyle = '#9C5515';
      ctx.lineWidth = 1;
      ctx.strokeRect(-r * 0.42, -r * 0.4, r * 0.84, r * 0.8);
      break;
    case 'pyaaz':
      ctx.strokeStyle = '#FFE6F4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 0.42, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.fillStyle = '#FF6B52';
      ctx.fillRect(-r * 0.28, r * 0.08, r * 0.56, r * 0.34);
      break;
    case 'imli':
      ctx.strokeStyle = '#F7C18E';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.48, 0);
      ctx.quadraticCurveTo(-r * 0.15, -r * 0.42, 0, 0);
      ctx.quadraticCurveTo(r * 0.15, r * 0.42, r * 0.48, 0);
      ctx.stroke();
      break;
    case 'teekhi':
      ctx.strokeStyle = '#C9FFC1';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.48, r * 0.12);
      ctx.quadraticCurveTo(-r * 0.1, -r * 0.45, r * 0.46, -r * 0.12);
      ctx.stroke();
      break;
    case 'nimbu':
      ctx.fillStyle = '#4B9619';
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 0.56, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F6FFC2';
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 0.4, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      break;
    case 'sev':
      ctx.strokeStyle = '#FFF5B8';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.48, -r * 0.2);
      ctx.lineTo(r * 0.32, r * 0.18);
      ctx.moveTo(-r * 0.35, r * 0.28);
      ctx.lineTo(r * 0.45, -r * 0.25);
      ctx.moveTo(-r * 0.12, -r * 0.42);
      ctx.lineTo(r * 0.18, r * 0.42);
      ctx.stroke();
      break;
  }

  ctx.restore();
}
