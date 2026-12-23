import * as THREE from 'three';

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function toTexture(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createTextures() {
  const cache = {};

  // Warm plowed earth & grass blend for farmstead ground
  cache.groundDusk = (() => {
    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    const r = seededRand(101);
    ctx.fillStyle = '#b98b56';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4200; i++) {
      const x = r() * 512;
      const y = r() * 512;
      const rad = 1 + r() * 4.5;
      const pick = r();
      ctx.fillStyle =
        pick < 0.35
          ? 'rgba(130, 88, 48, 0.22)'
          : pick < 0.7
            ? 'rgba(218, 174, 114, 0.18)'
            : 'rgba(105, 134, 62, 0.14)';
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    // subtle pebbles
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = r() < 0.5 ? 'rgba(92,68,45,0.35)' : 'rgba(235,212,175,0.28)';
      ctx.beginPath();
      ctx.ellipse(r() * 512, r() * 512, 2 + r() * 3, 1.2 + r() * 2, r() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    return toTexture(c, 8, 8);
  })();

  // Moonlit courtyard packed earth & moss
  cache.groundMoon = (() => {
    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    const r = seededRand(202);
    ctx.fillStyle = '#6f6e5c';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4000; i++) {
      const x = r() * 512;
      const y = r() * 512;
      const rad = 1.5 + r() * 5;
      const p = r();
      ctx.fillStyle =
        p < 0.4
          ? 'rgba(72, 86, 62, 0.22)'
          : p < 0.75
            ? 'rgba(145, 142, 120, 0.16)'
            : 'rgba(54, 52, 44, 0.22)';
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    return toTexture(c, 8, 8);
  })();

  // Courtyard cobblestone for festive mandi level
  cache.groundMandi = (() => {
    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    const r = seededRand(303);
    ctx.fillStyle = '#8b684b';
    ctx.fillRect(0, 0, 512, 512);
    const rows = 8;
    const cols = 8;
    const w = 512 / cols;
    const h = 512 / rows;
    for (let y = 0; y < rows; y++) {
      const offset = (y % 2) * (w * 0.5);
      for (let x = -1; x <= cols; x++) {
        const bx = x * w + offset;
        const by = y * h;
        const shade = Math.floor(r() * 26) - 13;
        ctx.fillStyle = `rgb(${156 + shade}, ${118 + shade}, ${84 + shade})`;
        ctx.beginPath();
        ctx.roundRect(bx + 3, by + 3, w - 6, h - 6, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(72, 48, 30, 0.28)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    return toTexture(c, 6, 6);
  })();

  // Furrowed rich soil for cucumber beds
  cache.soil = (() => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    const r = seededRand(404);
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      const grad = ctx.createLinearGradient(0, y, 0, y + 32);
      grad.addColorStop(0, '#3e2514');
      grad.addColorStop(0.5, '#734b2c');
      grad.addColorStop(1, '#3e2514');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, 256, 32);
    }
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = r() < 0.5 ? 'rgba(38,22,10,0.3)' : 'rgba(130,90,55,0.22)';
      ctx.beginPath();
      ctx.arc(r() * 256, r() * 256, 1 + r() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    return toTexture(c, 2, 2);
  })();

  // Warm lime-washed terracotta mud wall
  cache.mudWall = (() => {
    const c = makeCanvas(512, 256);
    const ctx = c.getContext('2d');
    const r = seededRand(505);
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#edd8b7');
    grad.addColorStop(0.68, '#d9ab7c');
    grad.addColorStop(1, '#9e6843');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    // plaster blotches
    for (let i = 0; i < 400; i++) {
      const p = r();
      ctx.fillStyle = p < 0.5 ? 'rgba(255,244,224,0.12)' : 'rgba(130,74,40,0.11)';
      ctx.beginPath();
      ctx.ellipse(r() * 512, r() * 256, 10 + r() * 34, 6 + r() * 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // subtle traditional white border motif along bottom
    ctx.fillStyle = 'rgba(255, 248, 232, 0.35)';
    for (let x = 0; x < 512; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 224);
      ctx.lineTo(x + 16, 206);
      ctx.lineTo(x + 32, 224);
      ctx.closePath();
      ctx.fill();
    }
    return toTexture(c, 3, 1);
  })();

  // Cucumber skin with glossy ridges and light speckles
  cache.kheera = (() => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    const r = seededRand(606);
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#2e7d32');
    grad.addColorStop(0.5, '#55a630');
    grad.addColorStop(1, '#b5e48c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    // longitudinal pale stripes
    for (let x = 0; x < 256; x += 28) {
      ctx.fillStyle = 'rgba(198, 240, 130, 0.28)';
      ctx.fillRect(x, 0, 9, 256);
    }
    // tiny cucumber bumps
    for (let i = 0; i < 110; i++) {
      const bx = r() * 256;
      const by = r() * 256;
      ctx.fillStyle = 'rgba(220, 255, 175, 0.55)';
      ctx.beginPath();
      ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(20, 64, 24, 0.35)';
      ctx.beginPath();
      ctx.arc(bx + 1.2, by + 1.5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    return toTexture(c, 1, 1);
  })();

  // Golden Shahi Kheera skin
  cache.kheeraGold = (() => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    const r = seededRand(607);
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#d97706');
    grad.addColorStop(0.45, '#fbbf24');
    grad.addColorStop(1, '#fef08a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 28) {
      ctx.fillStyle = 'rgba(255, 252, 200, 0.38)';
      ctx.fillRect(x, 0, 8, 256);
    }
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = 'rgba(255, 255, 235, 0.72)';
      ctx.beginPath();
      ctx.arc(r() * 256, r() * 256, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    return toTexture(c, 1, 1);
  })();

  // Burlap sack / jhola weave
  cache.burlap = (() => {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c19660';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 128; i += 8) {
      ctx.fillStyle = i % 16 === 0 ? 'rgba(92,62,30,0.22)' : 'rgba(235,204,154,0.2)';
      ctx.fillRect(0, i, 128, 3);
      ctx.fillRect(i, 0, 3, 128);
    }
    return toTexture(c, 2, 2);
  })();

  // Checked lungi fabric for Chacha!
  cache.lungi = (() => {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1e5f74';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#e7f0f2';
    for (let i = 0; i < 128; i += 32) {
      ctx.fillRect(i, 0, 6, 128);
      ctx.fillRect(0, i, 128, 6);
    }
    ctx.fillStyle = '#e07a5f';
    for (let i = 16; i < 128; i += 32) {
      ctx.fillRect(i, 0, 3, 128);
      ctx.fillRect(0, i, 128, 3);
    }
    return toTexture(c, 2, 1);
  })();

  // Wood plank texture for carts, gates, crates
  cache.wood = (() => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    const r = seededRand(707);
    ctx.fillStyle = '#8d5b34';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      const shade = Math.floor(r() * 20) - 10;
      ctx.fillStyle = `rgb(${141 + shade}, ${91 + shade}, ${52 + shade})`;
      ctx.fillRect(0, y, 256, 30);
      ctx.fillStyle = 'rgba(48, 28, 12, 0.35)';
      ctx.fillRect(0, y + 30, 256, 2);
      for (let s = 0; s < 14; s++) {
        ctx.fillStyle = 'rgba(65, 38, 18, 0.14)';
        ctx.fillRect(0, y + r() * 28, 256, 1.5);
      }
    }
    return toTexture(c, 1, 1);
  })();

  // Haystack straw texture
  cache.hay = (() => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    const r = seededRand(808);
    ctx.fillStyle = '#d9b14c';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 420; i++) {
      ctx.strokeStyle = r() < 0.5 ? 'rgba(156,112,26,0.38)' : 'rgba(255,232,148,0.42)';
      ctx.lineWidth = 1.5 + r() * 1.5;
      const x = r() * 256;
      const y = r() * 256;
      const ang = (r() - 0.5) * 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * 26, y + Math.sin(ang) * 26);
      ctx.stroke();
    }
    return toTexture(c, 2, 2);
  })();

  // Woven charpai cot pattern
  cache.charpai = (() => {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c98842';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#6f3e17';
    ctx.lineWidth = 6;
    for (let i = -128; i < 256; i += 24) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 128, 128);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i + 128, 0);
      ctx.lineTo(i, 128);
      ctx.stroke();
    }
    ctx.strokeStyle = '#f2cc8f';
    ctx.lineWidth = 2;
    for (let i = -128; i < 256; i += 24) {
      ctx.beginPath();
      ctx.moveTo(i + 2, 0);
      ctx.lineTo(i + 130, 128);
      ctx.stroke();
    }
    return toTexture(c, 2, 3);
  })();

  // Soft radial vision cone / shadow glow
  cache.softCircle = (() => {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return toTexture(c, 1, 1);
  })();

  return cache;
}
