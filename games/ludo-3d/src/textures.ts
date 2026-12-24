import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

/** Warm carved teak / rosewood grain texture for the board frame and courtyard table. */
export function createWoodTexture(base = '#5a341c', grain = '#3d2110', repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 160; i++) {
    const y = (i / 160) * 512;
    ctx.strokeStyle = grain;
    ctx.globalAlpha = 0.08 + Math.random() * 0.14;
    ctx.lineWidth = 1 + Math.random() * 3.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      ctx.lineTo(x, y + Math.sin(x * 0.015 + i * 0.6) * 4 + (Math.random() - 0.5) * 1.5);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Delicate ivory marble texture for regular board path squares & yard insets. */
export function createMarbleTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#fdf8ee');
  grad.addColorStop(0.5, '#f4ebd9');
  grad.addColorStop(1, '#ede0c8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#c8b698';
  for (let i = 0; i < 18; i++) {
    ctx.globalAlpha = 0.08 + Math.random() * 0.12;
    ctx.lineWidth = 0.8 + Math.random() * 1.6;
    ctx.beginPath();
    let x = Math.random() * 256;
    let y = Math.random() * 256;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (Math.random() - 0.5) * 90;
      y += (Math.random() - 0.5) * 90;
      ctx.quadraticCurveTo(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 30, x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Subtle inset bevel frame
  ctx.strokeStyle = 'rgba(138, 102, 54, 0.24)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 248);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Woven royal courtyard rug texture under the board table. */
export function createRugTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#4f1422';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle woven lines
  for (let i = 0; i < 512; i += 4) {
    ctx.fillStyle = i % 8 === 0 ? 'rgba(255,214,130,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, i, 512, 2);
  }
  // Ornate gold geometric borders
  ctx.strokeStyle = '#d4a348';
  ctx.lineWidth = 10;
  ctx.strokeRect(20, 20, 472, 472);
  ctx.strokeStyle = '#f5d78c';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, 440, 440);
  ctx.strokeStyle = '#8b2635';
  ctx.lineWidth = 14;
  ctx.strokeRect(54, 54, 404, 404);

  // Corner lotus diamonds
  const drawDiamond = (cx: number, cy: number, r: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#d4a348';
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.fillStyle = '#6b1d2e';
    ctx.fillRect(-r * 0.55, -r * 0.55, r * 1.1, r * 1.1);
    ctx.restore();
  };
  drawDiamond(40, 40, 16);
  drawDiamond(472, 40, 16);
  drawDiamond(40, 472, 16);
  drawDiamond(472, 472, 16);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Star medallion decal for safe tiles. */
export function createStarTexture(bgHex = '#f5ebd6', strokeHex = '#b47a16', starHex = '#d99a1e'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 256);

  // Outer frame
  ctx.strokeStyle = 'rgba(138, 102, 54, 0.25)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 248);

  // Subtle medallion ring
  ctx.beginPath();
  ctx.arc(128, 128, 84, 0, Math.PI * 2);
  ctx.strokeStyle = strokeHex;
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 8-point / 5-point classic Ludo safe star
  ctx.save();
  ctx.translate(128, 128);
  ctx.beginPath();
  const spikes = 5;
  const outer = 72;
  const inner = 31;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i * Math.PI) / spikes - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = starHex;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = strokeHex;
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Directional arrow texture for the 4 home-lane entry tiles. */
export function createEntryArrowTexture(arrowColor: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#f5ebd6';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(138, 102, 54, 0.25)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 248);

  // Upward-pointing arrow (rotated per player in 3D)
  ctx.fillStyle = arrowColor;
  ctx.beginPath();
  ctx.moveTo(128, 42);
  ctx.lineTo(198, 128);
  ctx.lineTo(154, 128);
  ctx.lineTo(154, 212);
  ctx.lineTo(102, 212);
  ctx.lineTo(102, 128);
  ctx.lineTo(58, 128);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Crisp ivory 3D die face texture with indented gold/ebony pips. */
export function createDieFaceTexture(value: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);

  // Soft ivory radial gradient
  const grad = ctx.createRadialGradient(112, 104, 16, 128, 128, 180);
  grad.addColorStop(0, '#fffdf7');
  grad.addColorStop(0.72, '#f4ead2');
  grad.addColorStop(1, '#dfd0b0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Warm rounded border recess
  ctx.strokeStyle = 'rgba(140, 102, 42, 0.32)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(14, 14, 228, 228, 34);
  ctx.stroke();

  const L = 70;
  const M = 128;
  const R = 186;
  const layouts: Record<number, Array<[number, number]>> = {
    1: [[M, M]],
    2: [
      [L, L],
      [R, R],
    ],
    3: [
      [L, L],
      [M, M],
      [R, R],
    ],
    4: [
      [L, L],
      [R, L],
      [L, R],
      [R, R],
    ],
    5: [
      [L, L],
      [R, L],
      [M, M],
      [L, R],
      [R, R],
    ],
    6: [
      [L, L],
      [R, L],
      [L, M],
      [R, M],
      [L, R],
      [R, R],
    ],
  };

  const isRoyal = value === 1 || value === 6;
  const pipRadius = value === 1 ? 30 : 21;

  for (const [px, py] of layouts[value] ?? []) {
    // Shadow rim
    ctx.beginPath();
    ctx.arc(px, py + 3, pipRadius + 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fill();

    // Pip body
    const pg = ctx.createRadialGradient(px - 5, py - 6, 3, px, py, pipRadius);
    if (value === 1) {
      pg.addColorStop(0, '#ef4444');
      pg.addColorStop(1, '#991b1b');
    } else if (value === 6) {
      pg.addColorStop(0, '#2d241c');
      pg.addColorStop(1, '#120d0a');
    } else {
      pg.addColorStop(0, '#3a2c22');
      pg.addColorStop(1, '#140e0a');
    }
    ctx.beginPath();
    ctx.arc(px, py, pipRadius, 0, Math.PI * 2);
    ctx.fillStyle = pg;
    ctx.fill();

    // Specular dot
    ctx.beginPath();
    ctx.arc(px - pipRadius * 0.28, py - pipRadius * 0.28, pipRadius * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = isRoyal ? 'rgba(255,235,190,0.55)' : 'rgba(255,255,255,0.25)';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Ornate 4-triangle center home medallion with brass lotus emblem. */
export function createCenterHomeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#3d2413';
  ctx.fillRect(0, 0, 512, 512);

  // North = Yellow, East = Blue, South = Red, West = Green
  const tris: Array<{ pts: Array<[number, number]>; a: string; b: string }> = [
    { pts: [[0, 0], [512, 0], [256, 256]], a: '#f59e0b', b: '#facc15' }, // Yellow (north)
    { pts: [[512, 0], [512, 512], [256, 256]], a: '#1d4ed8', b: '#3b82f6' }, // Blue (east)
    { pts: [[0, 512], [512, 512], [256, 256]], a: '#b91c1c', b: '#ef4444' }, // Red (south)
    { pts: [[0, 0], [0, 512], [256, 256]], a: '#15803d', b: '#22c55e' }, // Green (west)
  ];

  for (const t of tris) {
    const g = ctx.createLinearGradient(t.pts[0][0], t.pts[0][1], 256, 256);
    g.addColorStop(0, t.a);
    g.addColorStop(1, t.b);
    ctx.beginPath();
    ctx.moveTo(t.pts[0][0], t.pts[0][1]);
    ctx.lineTo(t.pts[1][0], t.pts[1][1]);
    ctx.lineTo(t.pts[2][0], t.pts[2][1]);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
  }

  // Gold diagonal dividers
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(512, 512);
  ctx.moveTo(512, 0);
  ctx.lineTo(0, 512);
  ctx.stroke();

  // Outer frame
  ctx.strokeStyle = '#d99a1e';
  ctx.lineWidth = 16;
  ctx.strokeRect(8, 8, 496, 496);

  // Center lotus crown medallion
  ctx.save();
  ctx.translate(256, 256);
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.fillStyle = '#4a2511';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#fcd34d';
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    ctx.beginPath();
    ctx.moveTo(0, -44);
    ctx.quadraticCurveTo(14, -22, 0, -8);
    ctx.quadraticCurveTo(-14, -22, 0, -44);
    ctx.fillStyle = i % 2 === 0 ? '#fde68a' : '#f59e0b';
    ctx.fill();
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#fffbeb';
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
