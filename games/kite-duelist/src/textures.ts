import * as THREE from 'three';
import type { KitePaletteId } from './types';

export interface KitePalette {
  primary: string;
  secondary: string;
  accent: string;
  trim: string;
  tailA: string;
  tailB: string;
  glow: string;
  stringBase: string;
}

export const KITE_PALETTES: Record<KitePaletteId, KitePalette> = {
  player: {
    primary: '#ff2e88',
    secondary: '#ffd166',
    accent: '#fff6d6',
    trim: '#690f3c',
    tailA: '#ff2e88',
    tailB: '#ffd166',
    glow: '#ff6ab0',
    stringBase: '#fff1d0',
  },
  saffron: {
    primary: '#ff7b1c',
    secondary: '#ffcf40',
    accent: '#fff4d4',
    trim: '#7d2608',
    tailA: '#ff7b1c',
    tailB: '#ffe066',
    glow: '#ff9d42',
    stringBase: '#ffe3b3',
  },
  cobalt: {
    primary: '#1d78f2',
    secondary: '#4ce0ff',
    accent: '#fff9e6',
    trim: '#0c2c6b',
    tailA: '#1d78f2',
    tailB: '#ffd166',
    glow: '#58b8ff',
    stringBase: '#d8eeff',
  },
  emerald: {
    primary: '#11b57b',
    secondary: '#c5f042',
    accent: '#fff8de',
    trim: '#084b34',
    tailA: '#11b57b',
    tailB: '#ffd166',
    glow: '#4df0a9',
    stringBase: '#d6ffea',
  },
  crimson: {
    primary: '#e62a42',
    secondary: '#ff9e2c',
    accent: '#fff3d4',
    trim: '#5c0c19',
    tailA: '#e62a42',
    tailB: '#ffd166',
    glow: '#ff5d73',
    stringBase: '#ffd6d6',
  },
  violet: {
    primary: '#8f30f5',
    secondary: '#ff63d2',
    accent: '#fff4dd',
    trim: '#360c6b',
    tailA: '#8f30f5',
    tailB: '#ffcf54',
    glow: '#c27dff',
    stringBase: '#ebd4ff',
  },
  boss: {
    primary: '#1e1029',
    secondary: '#ff2f55',
    accent: '#ffd561',
    trim: '#ffb703',
    tailA: '#ff2f55',
    tailB: '#ffd561',
    glow: '#ffaa22',
    stringBase: '#ffd98a',
  },
  golden: {
    primary: '#ffd13b',
    secondary: '#fff9d6',
    accent: '#ff8a1e',
    trim: '#fffbe8',
    tailA: '#ffd13b',
    tailB: '#fff9d6',
    glow: '#ffe680',
    stringBase: '#fff9cf',
  },
};

const textureCache = new Map<KitePaletteId, THREE.CanvasTexture>();
let glowSpriteTexture: THREE.CanvasTexture | null = null;
let ringTexture: THREE.CanvasTexture | null = null;

/**
 * Generates an authentic Makar Sankranti patang diamond paper texture
 * with traditional diagonal color blocking, geometric medallions, scallops, and subtle paper grain.
 */
export function getPatangTexture(paletteId: KitePaletteId): THREE.CanvasTexture {
  const existing = textureCache.get(paletteId);
  if (existing) return existing;

  const p = KITE_PALETTES[paletteId];
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  // Base fill
  ctx.fillStyle = p.primary;
  ctx.fillRect(0, 0, size, size);

  if (paletteId === 'boss') {
    // Imperial Ustaad radial sunburst + crimson chevrons
    ctx.fillStyle = p.primary;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 16; i++) {
      ctx.rotate(Math.PI / 8);
      ctx.fillStyle = i % 2 === 0 ? p.secondary : '#2d123b';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-26, -340);
      ctx.lineTo(26, -340);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Inner dark chakra disc
    ctx.fillStyle = '#1d0d28';
    ctx.beginPath();
    ctx.arc(cx, cy, 118, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 10;
    ctx.stroke();

    // Ornate golden star
    drawStar(ctx, cx, cy, 8, 92, 42, p.accent);
    drawStar(ctx, cx, cy, 8, 52, 24, p.secondary);
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
  } else if (paletteId === 'golden') {
    // Radiant golden patang sunburst
    const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, 260);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.4, '#ffe66d');
    grad.addColorStop(0.85, '#ffaa1d');
    grad.addColorStop(1, '#ff7b00');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-20, -320);
      ctx.lineTo(20, -320);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    drawStar(ctx, cx, cy, 12, 102, 58, '#fffef2');
    drawStar(ctx, cx, cy, 12, 62, 34, '#ff9f1c');
  } else {
    // Classic split-half Indian patang motif
    ctx.fillStyle = p.secondary;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.52);
    ctx.lineTo(size, size * 0.52);
    ctx.lineTo(size, size);
    ctx.lineTo(0, size);
    ctx.closePath();
    ctx.fill();

    // Subtle quarter color accent triangle at bottom (traditional "dum" patch)
    ctx.fillStyle = p.primary;
    ctx.beginPath();
    ctx.moveTo(cx, size * 0.64);
    ctx.lineTo(size * 0.85, size);
    ctx.lineTo(size * 0.15, size);
    ctx.closePath();
    ctx.fill();

    // Bold zigzag festive divider band across middle
    ctx.fillStyle = p.accent;
    ctx.fillRect(0, cy - 16, size, 32);
    ctx.fillStyle = p.trim;
    for (let x = -16; x < size + 32; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, cy + 16);
      ctx.lineTo(x + 24, cy - 14);
      ctx.lineTo(x + 48, cy + 16);
      ctx.closePath();
      ctx.fill();
    }

    // Top decorative rosette medallion (tara / chand)
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.arc(cx, size * 0.27, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.secondary;
    ctx.beginPath();
    ctx.arc(cx, size * 0.27, 52, 0, Math.PI * 2);
    ctx.fill();
    drawStar(ctx, cx, size * 0.27, 8, 46, 20, p.trim);
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.arc(cx, size * 0.27, 13, 0, Math.PI * 2);
    ctx.fill();

    // Side corner "tikka" dots
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.arc(size * 0.24, cy, 24, 0, Math.PI * 2);
    ctx.arc(size * 0.76, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.primary;
    ctx.beginPath();
    ctx.arc(size * 0.24, cy, 12, 0, Math.PI * 2);
    ctx.arc(size * 0.76, cy, 12, 0, Math.PI * 2);
    ctx.fill();

    // Inner scalloped border frame
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 10;
    ctx.strokeRect(20, 20, size - 40, size - 40);

    // Extra royal filigree rings for player kite
    if (paletteId === 'player') {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, cy, 148, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        ctx.fillStyle = '#fff6d6';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * 148, cy + Math.sin(ang) * 148, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Subtle translucent paper fiber / crinkle texture
  ctx.fillStyle = 'rgba(255, 250, 235, 0.045)';
  for (let i = 0; i < 140; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 10 + Math.random() * 44;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.random() * Math.PI);
    ctx.fillRect(-w / 2, 0, w, 1.5);
    ctx.restore();
  }

  // Outer trim edge line
  ctx.strokeStyle = p.trim;
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, size - 14, size - 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  textureCache.set(paletteId, tex);
  return tex;
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number,
  color: string,
): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function getGlowTexture(): THREE.CanvasTexture {
  if (glowSpriteTexture) return glowSpriteTexture;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(255, 232, 168, 0.85)');
  grad.addColorStop(0.62, 'rgba(255, 152, 56, 0.28)');
  grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  glowSpriteTexture = tex;
  return tex;
}

export function getRingTexture(): THREE.CanvasTexture {
  if (ringTexture) return ringTexture;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(255, 236, 168, 0.95)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 46, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 138, 43, 0.55)';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 46, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  ringTexture = tex;
  return tex;
}
