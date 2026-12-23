import { BREW_OVERBOIL_AT, BREW_READY_MIN, SPICES, sameSpices } from './config';
import type { ChaiWalaEngine } from './engine';
import type { Burner, CupStyle, Passenger, ReadyCup, Rect, SpiceId } from './types';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function lerpColor(a: string, b: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const ah = parseInt(a.slice(1), 16);
  const bh = parseInt(b.slice(1), 16);
  const ar = (ah >> 16) & 255;
  const ag = (ah >> 8) & 255;
  const ab = ah & 255;
  const br = (bh >> 16) & 255;
  const bg = (bh >> 8) & 255;
  const bb = bh & 255;
  const rr = Math.round(ar + (br - ar) * clamped);
  const rg = Math.round(ag + (bg - ag) * clamped);
  const rb = Math.round(ab + (bb - ab) * clamped);
  return `rgb(${rr},${rg},${rb})`;
}

export class GameRenderer {
  private ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
  }

  public render(engine: ChaiWalaEngine): void {
    const ctx = this.ctx;
    const l = engine.layout;
    ctx.save();

    if (engine.screenShake > 0.2) {
      const sx = (Math.random() - 0.5) * engine.screenShake * 1.4;
      const sy = (Math.random() - 0.5) * engine.screenShake * 1.1;
      ctx.translate(sx, sy);
    }

    // 1. Sky & Station Backdrop
    this.drawSky(ctx, engine);
    this.drawStationRoofAndSign(ctx, engine);

    // 2. Tracks & Platform
    this.drawPlatformBack(ctx, engine);

    // 3. Express Train & Commuters
    this.drawTrain(ctx, engine);

    // 4. Hanging lights & rain foreground
    this.drawGarlandLights(ctx, engine);
    if (engine.station.isRainy) {
      this.drawRain(ctx, engine);
    }

    // 5. Chai Wala Brass & Wood Counter
    this.drawCounterBase(ctx, engine);

    // 6. Burners, Warming Rack, Utility Buttons, Ingredient Tray
    for (const burner of engine.burners) {
      this.drawBurner(ctx, engine, burner, l.burnerRects[burner.index]);
    }
    for (const slot of engine.rack) {
      this.drawRackSlot(ctx, engine, slot.index, slot.cup, slot.bounce, l.rackRects[slot.index]);
    }
    this.drawUtilityButtons(ctx, engine);
    this.drawIngredientTray(ctx, engine);

    // 7. Held Cup Floating Preview
    if (engine.heldCup && engine.phase === 'playing') {
      this.drawHeldCup(ctx, engine);
    }

    // 8. Flying Chai Glasses & Biscuits
    this.drawFlyingItems(ctx, engine);

    // 9. Particles (Steam, Sparks, Confetti, Smoke)
    this.drawParticles(ctx, engine);

    // 10. Floating Rupee & Status Popups
    this.drawFloatingTexts(ctx, engine);

    ctx.restore();
  }

  private drawSky(ctx: CanvasRenderingContext2D, engine: ChaiWalaEngine): void {
    const l = engine.layout;
    const st = engine.station;
    const g = ctx.createLinearGradient(0, 0, 0, l.platformY);
    g.addColorStop(0, st.skyTop);
    g.addColorStop(0.55, st.skyMid);
    g.addColorStop(1, st.skyBot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, l.w, l.platformY);

    // Sun or Moon glow
    const orbX = st.index === 1 ? l.w * 0.78 : l.w * 0.22;
    const orbY = l.trainY * 0.68;
    const orbR = st.lampOn ? 24 : 38;
    const halo = ctx.createRadialGradient(orbX, orbY, 4, orbX, orbY, orbR * 3.8);
    halo.addColorStop(0, st.index === 3 ? 'rgba(224,242,254,0.48)' : 'rgba(254,243,199,0.55)');
    halo.addColorStop(1, 'rgba(254,243,199,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbR * 3.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = st.index === 3 ? '#e0f2fe' : '#fef3c7';
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2);
    ctx.fill();

    // City skyline silhouette behind station
    ctx.fillStyle = st.index === 3 ? 'rgba(15,23,42,0.75)' : 'rgba(69,26,3,0.22)';
    const baseY = l.platformY - 20;
    const blocks = 14;
    const bw = l.w / blocks;
    for (let i = 0; i < blocks; i++) {
      const seed = ((i * 73 + st.index * 31) % 11) / 11;
      const bh = 55 + seed * 95;
      ctx.fillRect(i * bw - 2, baseY - bh, bw + 4, bh + 30);
    }

    // Soft clouds
    ctx.fillStyle = st.index === 3 ? 'rgba(148,163,184,0.16)' : 'rgba(255,247,237,0.22)';
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 340 + engine.ambientTime * (10 + i * 3)) % (l.w + 260)) - 130;
      const cy = 54 + (i % 2) * 34;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 56, 18, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34, cy - 8, 38, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 28, cy + 2, 32, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawStationRoofAndSign(ctx: CanvasRenderingContext2D, engine: ChaiWalaEngine): void {
    const l = engine.layout;
    const st = engine.station;

    // Overhead corrugated canopy band
    const roofH = Math.max(46, Math.min(72, l.trainY * 0.42));
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(0, 0, l.w, roofH * 0.34);
    ctx.fillStyle = st.pillarColor;
    ctx.fillRect(0, roofH * 0.34, l.w, roofH * 0.16);

    // Steel pillars flanking the train
    const pillarW = l.isCompact ? 16 : 24;
    const pPositions = [l.w * 0.06, l.w * 0.94 - pillarW];
    for (const px of pPositions) {
      ctx.fillStyle = st.pillarColor;
      ctx.fillRect(px, 0, pillarW, l.platformY);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(px + 3, 0, 4, l.platformY);
    }

    // Station Departure Signal on right pillar
    const sigX = l.w * 0.94 - (l.isCompact ? 42 : 56);
    const sigY = Math.max(66, l.trainY - 12);
    roundRect(ctx, sigX, sigY, 26, 56, 8);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.stroke();

    const ratio = engine.trainMaxTimer > 0 ? engine.trainTimer / engine.trainMaxTimer : 0;
    const isWarning = engine.trainPhase === 'warning';
    const redOn = engine.trainPhase === 'away' || engine.trainPhase === 'departing' || (isWarning && Math.sin(engine.ambientTime * 14) > 0);
    const amberOn = isWarning || engine.trainPhase === 'arriving';
    const greenOn = engine.trainPhase === 'docked' && ratio > 0.25;

    const lights = [
      { cy: sigY + 13, on: redOn, col: '#ef4444' },
      { cy: sigY + 28, on: amberOn, col: '#f59e0b' },
      { cy: sigY + 43, on: greenOn, col: '#22c55e' },
    ];
    for (const lt of lights) {
      ctx.beginPath();
      ctx.arc(sigX + 13, lt.cy, 6, 0, Math.PI * 2);
      ctx.fillStyle = lt.on ? lt.col : '#1e293b';
      ctx.fill();
      if (lt.on) {
        ctx.save();
        ctx.shadowColor = lt.col;
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.restore();
      }
    }

    // Overhead electric catenary wires
    ctx.strokeStyle = 'rgba(15,23,42,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, l.trainY - 14);
    ctx.lineTo(l.w, l.trainY - 14);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, l.trainY - 26);
    ctx.quadraticCurveTo(l.w * 0.5, l.trainY - 10, l.w, l.trainY - 26);
    ctx.stroke();

    // Iconic Indian Railways yellow station board above train
    const signW = Math.min(340, l.w * 0.44);
    const signH = l.isCompact ? 34 : 42;
    const signX = (l.w - signW) * 0.5;
    const signY = Math.max(54, l.trainY - signH - 22);
    if (l.trainY > signH + 62) {
      ctx.fillStyle = st.signBg;
      roundRect(ctx, signX, signY, signW, signH, 6);
      ctx.fill();
      ctx.strokeStyle = st.signBorder;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#111827';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${l.isCompact ? 11 : 14}px "Baloo 2", sans-serif`;
      ctx.fillText(st.hindi, l.w * 0.5, signY + signH * 0.34);
      ctx.font = `700 ${l.isCompact ? 10 : 11}px "Space Grotesk", sans-serif`;
      ctx.fillText(st.name, l.w * 0.5, signY + signH * 0.72);
    }
  }

  private drawGarlandLights(ctx: CanvasRenderingContext2D, engine: ChaiWalaEngine): void {
    const l = engine.layout;
    const st = engine.station;
    const y0 = Math.max(46, l.trainY - 38);
    const sway = Math.sin(engine.ambientTime * 1.4) * 4;
    ctx.strokeStyle = 'rgba(30,20,12,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.quadraticCurveTo(l.w * 0.5, y0 + 18 + sway, l.w, y0);
    ctx.stroke();

    const bulbs = l.isCompact ? 8 : 14;
    for (let i = 1; i < bulbs; i++) {
      const t = i / bulbs;
      const bx = t * l.w;
      const by = y0 + 4 * t * (1 - t) * (18 + sway);
      if (st.lampOn) {
        const g = ctx.createRadialGradient(bx, by + 3, 1, bx, by + 3, 22);
        g.addColorStop(0, 'rgba(253,224,71,0.55)');
        g.addColorStop(1, 'rgba(253,224,71,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by + 3, 22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = i % 2 === 0 ? '#f59e0b' : '#fde047';
      ctx.beginPath();
      ctx.arc(bx, by + 3, st.lampOn ? 4.5 : 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawRain(ctx: CanvasRenderingContext2D, engine: ChaiWalaEngine): void {
    const l = engine.layout;
    ctx.strokeStyle = 'rgba(186,230,253,0.34)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of engine.rainDrops) {
      const x = d.x * l.w;
      const y = d.y * l.platformY;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + d.len);
    }
    ctx.stroke();
  }

  private drawPlatformBack(ctx: CanvasRenderingContext2D, engine: ChaiWalaEngine): void {
    const l = engine.layout;
    // Track gravel bed
    ctx.fillStyle = '#292524';
    ctx.fillRect(0, l.platformY - 22, l.w, 26);

    // Steel rails
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, l.platformY - 11, l.w, 3);
    ctx.fillRect(0, l.platformY - 5, l.w, 2);

    // Yellow safety line on platform edge
    ctx.fillStyle = '#57534e';
    ctx.fillRect(0, l.platformY, l.w, l.counterTopY - l.platformY + 4);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, l.platformY, l.w, 5);
    // Dashed black edge markers
    ctx.fillStyle = '#1c1917';
    for (let x = 0; x < l.w; x += 48) {
      ctx.fillRect(x, l.platformY, 20, 5);
    }
  }

  private drawTrain(ctx: CanvasRenderingContext2D, engine: ChaiWalaEngine): void {
    const l = engine.layout;
    const offsetX = engine.trainOffset * l.w;
    if (Math.abs(engine.trainOffset) > 1.26) return;

    ctx.save();
    ctx.translate(offsetX, 0);

    // Express coach body spanning slightly wider than windows
    const firstW = l.windowRects[0];
    const lastW = l.windowRects[l.windowRects.length - 1];
    const coachPad = l.isCompact ? 34 : 78;
    const coachX = Math.min(20, firstW.x - coachPad);
    const coachW = Math.max(l.w - 40, lastW.x + lastW.w + coachPad - coachX);
    const coachY = l.trainY;
    const coachH = l.trainH;

    // Shadow under train
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(coachX, l.platformY - 10, coachW, 12);

    // Undercarriage & wheels
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(coachX + 18, coachY + coachH - 18, coachW - 36, 20);
    const wheelCount = 6;
    for (let i = 0; i < wheelCount; i++) {
      const wx = coachX + 70 + (i * (coachW - 140)) / (wheelCount - 1);
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(wx, l.platformY - 10, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(wx, l.platformY - 10, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Main coach shell (Classic Mumbai Local / Express Maroon-Cream-Gold!)
    const isNight = engine.station.index === 3;
    const bodyGrad = ctx.createLinearGradient(0, coachY, 0, coachY + coachH);
    if (isNight) {
      bodyGrad.addColorStop(0, '#1e3a8a');
      bodyGrad.addColorStop(0.55, '#1d4ed8');
      bodyGrad.addColorStop(1, '#0f172a');
    } else {
      bodyGrad.addColorStop(0, '#7c2d12');
      bodyGrad.addColorStop(0.16, '#9a3412');
      bodyGrad.addColorStop(0.24, '#fef3c7');
      bodyGrad.addColorStop(0.72, '#fde68a');
      bodyGrad.addColorStop(0.75, '#b91c1c');
      bodyGrad.addColorStop(1, '#7f1d1d');
    }
    roundRect(ctx, coachX, coachY, coachW, coachH - 12, 16);
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = '#292524';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Metallic roof curve & rib
    ctx.fillStyle = '#475569';
    roundRect(ctx, coachX - 6, coachY - 6, coachW + 12, 16, 10);
    ctx.fill();

    // Golden express stripe
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(coachX + 4, coachY + coachH * 0.72, coachW - 8, 6);

    // Subtle train destination plate
    ctx.fillStyle = '#1f2937';
    roundRect(ctx, coachX + 18, coachY + coachH * 0.79, 88, 18, 4);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 10px "Space Grotesk", sans-serif';
    ctx.fillText(`LOCAL #${104 + engine.trainsCleared}`, coachX + 62, coachY + coachH * 0.79 + 9);

    // Departure countdown bar stretched neatly across the coach roof edge!
    if (engine.phase === 'playing' && (engine.trainPhase === 'docked' || engine.trainPhase === 'warning')) {
      const pct = Math.max(0, Math.min(1, engine.trainTimer / engine.trainMaxTimer));
      const barW = Math.min(480, coachW * 0.56);
      const barX = (l.w - barW) * 0.5;
      const barY = coachY - 2;
      roundRect(ctx, barX, barY, barW, 8, 4);
      ctx.fillStyle = 'rgba(15,23,42,0.82)';
      ctx.fill();
      if (pct > 0.01) {
        roundRect(ctx, barX, barY, barW * pct, 8, 4);
        ctx.fillStyle = pct > 0.45 ? '#22c55e' : pct > 0.25 ? '#f59e0b' : '#ef4444';
        ctx.fill();
      }
    }

    // Draw each window & passenger
    const shortcutKeys = ['A', 'S', 'D', 'F'];
    for (let i = 0; i < l.windowRects.length; i++) {
      const wr = l.windowRects[i];
      const passenger = engine.passengers.find((p) => p.windowIndex === i);
      const isHovered = engine.hoveredKey === `win-${i}`;
      const matchReady = passenger && passenger.status === 'waiting' && this.hasMatchingReadyCup(engine, passenger);

      // Window outer frame
      roundRect(ctx, wr.x - 4, wr.y - 4, wr.w + 8, wr.h + 8, 14);
      ctx.fillStyle = matchReady
        ? 'rgba(74,222,128,0.88)'
        : isHovered
        ? '#fde047'
        : '#334155';
      ctx.fill();

      // Interior dark warm coach backing
      roundRect(ctx, wr.x, wr.y, wr.w, wr.h, 11);
      const winGrad = ctx.createLinearGradient(wr.x, wr.y, wr.x, wr.y + wr.h);
      winGrad.addColorStop(0, '#451a03');
      winGrad.addColorStop(1, '#1c1917');
      ctx.fillStyle = winGrad;
      ctx.fill();

      // Passenger inside clipped window
      if (passenger) {
        ctx.save();
        roundRect(ctx, wr.x, wr.y, wr.w, wr.h, 11);
        ctx.clip();
        this.drawPassenger(ctx, passenger, wr);
        ctx.restore();
      }

      // Window steel horizontal bar grille (subtle, low)
      ctx.strokeStyle = 'rgba(226,232,240,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wr.x + 2, wr.y + wr.h - 14);
      ctx.lineTo(wr.x + wr.w - 2, wr.y + wr.h - 14);
      ctx.stroke();

      // Window sill
      ctx.fillStyle = '#d97706';
      roundRect(ctx, wr.x - 6, wr.y + wr.h - 4, wr.w + 12, 9, 4);
      ctx.fill();

      // Key badge bottom right corner of sill
      if (!l.isCompact && engine.phase === 'playing') {
        const kx = wr.x + wr.w - 14;
        const ky = wr.y + wr.h + 10;
        roundRect(ctx, kx - 10, ky - 9, 20, 18, 5);
        ctx.fillStyle = matchReady ? '#16a34a' : '#0f172a';
        ctx.fill();
        ctx.strokeStyle = matchReady ? '#bbf7d0' : '#475569';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '700 10px "Space Grotesk", sans-serif';
        ctx.fillText(shortcutKeys[i] || '', kx, ky + 0.5);
      }

      // Order Bubble floating cleanly above window
      if (passenger && passenger.status === 'waiting') {
        this.drawOrderBubble(ctx, passenger, wr, !!matchReady, engine.ambientTime);
      } else if (passenger && passenger.status === 'leaving_happy') {
        this.drawServedBadge(ctx, wr, passenger.serveFlash);
      }
    }

    ctx.restore();
  }

  private drawPassenger(ctx: CanvasRenderingContext2D, p: Passenger, wr: Rect): void {
    const cx = wr.x + wr.w * 0.5;
    const isAngry = p.status === 'leaving_angry';
    const isHappy = p.status === 'leaving_happy' || p.status === 'served';
    const nervous = p.status === 'waiting' && p.patience < 0.32;

    const bobY = Math.sin(p.bobPhase) * (nervous ? 3.8 : 2.2);
    const enterDrop = (1 - p.enterAnim) * 28;
    const shakeX = nervous || isAngry ? Math.sin(p.bobPhase * 3.1) * 3 : 0;
    const baseY = wr.y + wr.h + 6 + bobY + enterDrop;

    ctx.save();
    ctx.translate(cx + shakeX, baseY);

    // Shoulders / Shirt
    ctx.fillStyle = p.shirtColor;
    ctx.beginPath();
    ctx.ellipse(0, -14, Math.min(34, wr.w * 0.3), 26, 0, Math.PI, 0, false);
    ctx.lineTo(Math.min(34, wr.w * 0.3), 8);
    ctx.lineTo(-Math.min(34, wr.w * 0.3), 8);
    ctx.closePath();
    ctx.fill();

    // Accent collar / saree pallu / tie
    ctx.fillStyle = p.accentColor;
    if (p.gender === 'f') {
      ctx.beginPath();
      ctx.moveTo(-22, -26);
      ctx.lineTo(18, 4);
      ctx.lineTo(28, 4);
      ctx.lineTo(-10, -32);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(-5, -34, 10, 20);
    }

    // Neck
    ctx.fillStyle = p.skinTone;
    ctx.fillRect(-7, -44, 14, 14);

    // Head
    const headR = Math.min(24, wr.w * 0.21);
    const headY = -58;
    ctx.fillStyle = p.skinTone;
    ctx.beginPath();
    ctx.arc(0, headY, headR, 0, Math.PI * 2);
    ctx.fill();

    // Hair
    ctx.fillStyle = p.hairColor;
    if (p.gender === 'f') {
      ctx.beginPath();
      ctx.arc(0, headY - 4, headR + 2, Math.PI * 0.92, Math.PI * 2.08);
      ctx.fill();
      // Cute bun
      ctx.beginPath();
      ctx.arc(0, headY - headR - 3, 9, 0, Math.PI * 2);
      ctx.fill();
      // Bindi
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.arc(0, headY - 7, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, headY - 5, headR + 1, Math.PI * 0.98, Math.PI * 2.02);
      ctx.fill();
    }

    // Headphones
    if (p.hasHeadphones) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, headY - 2, headR + 3, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-headR - 6, headY - 7, 7, 14);
      ctx.fillRect(headR - 1, headY - 7, 7, 14);
    }

    // Eyes
    const eyeY = headY - 1;
    ctx.fillStyle = '#1c1917';
    if (isHappy) {
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2.4;
      [-7, 7].forEach((ex) => {
        ctx.beginPath();
        ctx.arc(ex, eyeY + 1, 4, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      });
    } else {
      ctx.beginPath();
      ctx.arc(-7, eyeY, 2.6, 0, Math.PI * 2);
      ctx.arc(7, eyeY, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glasses
    if (p.hasGlasses) {
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(-14, eyeY - 5, 11, 9);
      ctx.strokeRect(3, eyeY - 5, 11, 9);
      ctx.beginPath();
      ctx.moveTo(-3, eyeY - 1);
      ctx.lineTo(3, eyeY - 1);
      ctx.stroke();
    }

    // Mustache
    if (p.hasMustache) {
      ctx.strokeStyle = p.hairColor;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-9, headY + 8);
      ctx.quadraticCurveTo(-4, headY + 4, 0, headY + 8);
      ctx.quadraticCurveTo(4, headY + 4, 9, headY + 8);
      ctx.stroke();
    }

    // Mouth
    ctx.strokeStyle = isAngry ? '#991b1b' : '#451a03';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (isHappy) {
      ctx.arc(0, headY + 9, 6.5, 0.1 * Math.PI, 0.9 * Math.PI);
    } else if (isAngry || nervous) {
      ctx.arc(0, headY + 15, 5.5, 1.15 * Math.PI, 1.85 * Math.PI);
    } else {
      ctx.arc(0, headY + 10, 4.5, 0.15 * Math.PI, 0.85 * Math.PI);
    }
    ctx.stroke();

    // Holding cup after served!
    if (isHappy) {
      this.drawMiniCup(ctx, 18, -22, 0.72, p.order.cupStyle, p.order.spices);
    }

    ctx.restore();
  }

  private drawOrderBubble(
    ctx: CanvasRenderingContext2D,
    p: Passenger,
    wr: Rect,
    matchReady: boolean,
    time: number
  ): void {
    const bw = Math.min(144, wr.w + (wr.w < 110 ? 6 : 16));
    const bh = 54;
    const bx = wr.x + (wr.w - bw) * 0.5;
    const pulse = matchReady ? Math.sin(time * 9) * 2.5 : 0;
    const by = wr.y - bh + 4 + pulse;

    // Bubble shadow + body
    ctx.save();
    ctx.shadowColor = matchReady ? 'rgba(74,222,128,0.55)' : 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = matchReady ? 14 : 8;
    roundRect(ctx, bx, by, bw, bh, 12);
    ctx.fillStyle = matchReady ? '#f0fdf4' : '#fffbeb';
    ctx.fill();
    ctx.restore();

    roundRect(ctx, bx, by, bw, bh, 12);
    ctx.strokeStyle =
      matchReady
        ? '#16a34a'
        : p.patience < 0.3
        ? '#ef4444'
        : p.order.cupStyle === 'kulhad'
        ? '#c2410c'
        : '#d97706';
    ctx.lineWidth = matchReady ? 3 : 2.2;
    ctx.stroke();

    // Tiny pointer triangle down
    ctx.fillStyle = matchReady ? '#f0fdf4' : '#fffbeb';
    ctx.beginPath();
    ctx.moveTo(wr.x + wr.w * 0.5 - 7, by + bh - 1);
    ctx.lineTo(wr.x + wr.w * 0.5 + 7, by + bh - 1);
    ctx.lineTo(wr.x + wr.w * 0.5, by + bh + 7);
    ctx.closePath();
    ctx.fill();

    // Order Cup + Spices row
    const iconY = by + 22;
    const narrowBubble = bw < 116;
    if (p.order.spices.length === 0) {
      this.drawMiniCup(ctx, bx + (narrowBubble ? 19 : 24), iconY + 3, narrowBubble ? 0.68 : 0.78, p.order.cupStyle, []);
      ctx.fillStyle = '#451a03';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${narrowBubble ? 10.5 : 12}px "Baloo 2", sans-serif`;
      ctx.fillText(p.order.cupStyle === 'kulhad' ? 'Kulhad' : 'Cutting', bx + (narrowBubble ? 33 : 42), iconY - 1);
      ctx.fillStyle = '#92400e';
      ctx.font = `600 ${narrowBubble ? 8.5 : 10}px "Space Grotesk", sans-serif`;
      ctx.fillText('Classic', bx + (narrowBubble ? 33 : 42), iconY + 12);
    } else {
      this.drawMiniCup(ctx, bx + (narrowBubble ? 17 : 22), iconY + 3, narrowBubble ? 0.62 : 0.72, p.order.cupStyle, p.order.spices);
      const chipW = p.order.spices.length > 1 ? Math.min(40, (bw - 38) / p.order.spices.length - 3) : Math.min(46, bw - 42);
      let sx = bx + (narrowBubble ? 31 : 40);
      for (const sp of p.order.spices) {
        const meta = SPICES[sp];
        roundRect(ctx, sx, iconY - 11, chipW, 22, 7);
        ctx.fillStyle = meta.accent;
        ctx.fill();
        ctx.strokeStyle = meta.color;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = '#1c1917';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `700 ${chipW < 34 ? 9 : 10}px "Space Grotesk", sans-serif`;
        ctx.fillText(chipW < 34 ? meta.glyph : `${meta.glyph}${meta.short.slice(0, 1)}`, sx + chipW * 0.5, iconY + 0.5);
        sx += chipW + 3;
      }
    }

    // Optional Kulhad tag (top left)
    if (p.order.cupStyle === 'kulhad') {
      roundRect(ctx, bx + 4, by - 11, 48, 16, 6);
      ctx.fillStyle = '#c2410c';
      ctx.fill();
      ctx.fillStyle = '#fff7ed';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 8.5px "Space Grotesk", sans-serif';
      ctx.fillText('KULHAD', bx + 28, by - 3);
    }

    // Optional Biscuit crave pill (top right)
    if (p.order.wantsBiscuit && !p.order.biscuitServed) {
      roundRect(ctx, bx + bw - 38, by - 11, 34, 16, 6);
      ctx.fillStyle = '#eab308';
      ctx.fill();
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#422006';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 9px "Space Grotesk", sans-serif';
      ctx.fillText('🍪B', bx + bw - 21, by - 3);
    }

    // Patience bar at bottom of bubble
    const barX = bx + 10;
    const barY = by + bh - 11;
    const barW = bw - 20;
    roundRect(ctx, barX, barY, barW, 6, 3);
    ctx.fillStyle = '#e7e5e4';
    ctx.fill();
    if (p.patience > 0.01) {
      roundRect(ctx, barX, barY, barW * p.patience, 6, 3);
      ctx.fillStyle =
        p.patience > 0.55 ? '#22c55e' : p.patience > 0.28 ? '#f59e0b' : '#ef4444';
      ctx.fill();
    }
  }

  private drawServedBadge(ctx: CanvasRenderingContext2D, wr: Rect, flash: number): void {
    const cx = wr.x + wr.w * 0.5;
    const cy = wr.y - 12;
    const scale = 1 + flash * 0.35;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    roundRect(ctx, -38, -14, 76, 28, 12);
    ctx.fillStyle = '#15803d';
    ctx.fill();
    ctx.strokeStyle = '#bbf7d0';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f0fdf4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 12px "Baloo 2", sans-serif';
    ctx.fillText('WAH! ✓', 0, 1);
    ctx.restore();
  }

  private drawCounterBase(ctx: CanvasRenderingContext2D, engine: ChaiWalaEngine): void {
    const l = engine.layout;
    // Warm brass rim edge
    ctx.fillStyle = '#92400e';
    ctx.fillRect(0, l.counterTopY - 6, l.w, 8);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, l.counterTopY - 3, l.w, 3);

    // Rich teak counter surface
    const g = ctx.createLinearGradient(0, l.counterTopY, 0, l.h);
    g.addColorStop(0, '#451a03');
    g.addColorStop(0.18, '#2c1206');
    g.addColorStop(1, '#160903');
    ctx.fillStyle = g;
    ctx.fillRect(0, l.counterTopY, l.w, l.counterH);

    // Subtle brass rivets
    ctx.fillStyle = 'rgba(251,191,36,0.28)';
    for (let x = 28; x < l.w; x += 64) {
      ctx.beginPath();
      ctx.arc(x, l.counterTopY + 8, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Section labels above burners & rack
    if (!l.isCompact) {
      const b0 = l.burnerRects[0];
      const r0 = l.rackRects[0];
      ctx.fillStyle = 'rgba(253,230,138,0.68)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.font = '700 10px "Space Grotesk", sans-serif';
      ctx.fillText('GAS STOVES (1 / 2 / 3) · CLICK TO POUR, FROTH & LIFT', b0.x + 2, b0.y - 5);
      ctx.fillText('WARMING RACK', r0.x + 2, r0.y - 5);
    }
  }

  private drawBurner(
    ctx: CanvasRenderingContext2D,
    engine: ChaiWalaEngine,
    b: Burner,
    r: Rect
  ): void {
    const isSelected = engine.selectedBurner === b.index && engine.phase === 'playing';
    const isHovered = engine.hoveredKey === `burner-${b.index}`;
    const shakeX = b.state === 'overboiling' ? Math.sin(engine.ambientTime * 46) * 2.5 : b.shake * Math.sin(engine.ambientTime * 50) * 3;
    const cx = r.x + r.w * 0.5 + shakeX;
    const cy = r.y + r.h * 0.52;

    // Stainless stove plate
    roundRect(ctx, r.x, r.y, r.w, r.h, 14);
    const plateGrad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    plateGrad.addColorStop(0, '#334155');
    plateGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = plateGrad;
    ctx.fill();
    ctx.strokeStyle =
      b.state === 'overboiling'
        ? '#ef4444'
        : b.state === 'burnt'
        ? '#7f1d1d'
        : b.state === 'ready'
        ? '#fbbf24'
        : isSelected || isHovered
        ? '#38bdf8'
        : '#475569';
    ctx.lineWidth = isSelected || b.state === 'ready' || b.state === 'overboiling' ? 3 : 1.8;
    ctx.stroke();

    // Iron burner ring
    const ringR = Math.min(r.w, r.h) * 0.29;
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // Gas flames when brewing / ready / overboiling
    if (b.brew && b.state !== 'burnt') {
      const flames = 10;
      for (let i = 0; i < flames; i++) {
        const ang = (i / flames) * Math.PI * 2 + b.flamePhase * 0.08;
        const fx = cx + Math.cos(ang) * (ringR + 1);
        const fy = cy + Math.sin(ang) * (ringR + 1);
        const fLen = 5 + Math.sin(b.flamePhase + i) * 2.5 + (b.state === 'overboiling' ? 4 : 0);
        ctx.fillStyle =
          b.state === 'overboiling'
            ? i % 2 === 0
              ? '#ef4444'
              : '#fb923c'
            : i % 2 === 0
            ? '#38bdf8'
            : '#0ea5e9';
        ctx.beginPath();
        ctx.arc(fx, fy, fLen * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Key badge top-left
    roundRect(ctx, r.x + 7, r.y + 6, 20, 18, 5);
    ctx.fillStyle = isSelected ? '#0284c7' : 'rgba(15,23,42,0.75)';
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 10px "Space Grotesk", sans-serif';
    ctx.fillText(String(b.index + 1), r.x + 17, r.y + 15.5);

    if (!b.brew) {
      // Empty burner inviting click
      ctx.fillStyle = 'rgba(203,213,225,0.58)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${r.w < 100 ? 10 : 12}px "Baloo 2", sans-serif`;
      ctx.fillText('TAP TO POUR', cx, cy + 4);
      return;
    }

    // Patela (saucepan) handle
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + ringR * 0.78, cy - 2);
    ctx.lineTo(cx + ringR * 1.48, cy - 12);
    ctx.stroke();

    // Patela body
    const wobbleScale = 1 + Math.sin(b.wobble * Math.PI * 4) * b.wobble * 0.08;
    ctx.save();
    ctx.translate(cx, cy - b.brew.pullAnim * 10);
    ctx.scale(wobbleScale, wobbleScale);

    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(0, 0, ringR * 0.96, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Liquid color transitions: pale milk -> warm amber -> rich chai -> burnt!
    let liqColor = '#f8fafc';
    if (b.state === 'burnt') {
      liqColor = '#1c1917';
    } else if (b.brew.progress < 0.4) {
      liqColor = lerpColor('#f8fafc', '#e6c39c', b.brew.progress / 0.4);
    } else if (b.brew.progress < BREW_READY_MIN) {
      liqColor = lerpColor('#e6c39c', '#d97706', (b.brew.progress - 0.4) / 0.26);
    } else {
      liqColor = lerpColor('#d97706', '#92400e', Math.min(1, (b.brew.progress - BREW_READY_MIN) / 0.5));
    }

    ctx.fillStyle = liqColor;
    ctx.beginPath();
    ctx.arc(0, 0, ringR * 0.8, 0, Math.PI * 2);
    ctx.fill();

    // Creamy froth cap ring
    if (b.brew.froth > 0.2 && b.state !== 'burnt') {
      ctx.strokeStyle = `rgba(255,247,237,${Math.min(0.92, b.brew.froth)})`;
      ctx.lineWidth = 2 + b.brew.froth * 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, ringR * 0.52, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Bubbles
    if (b.state !== 'burnt') {
      const bubCount = b.state === 'overboiling' ? 7 : b.state === 'ready' ? 4 : 2;
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < bubCount; i++) {
        const ba = engine.ambientTime * (2.5 + i) + i * 2.1;
        const br = (ringR * 0.42) * ((i % 2) * 0.5 + 0.4);
        ctx.beginPath();
        ctx.arc(Math.cos(ba) * br, Math.sin(ba * 1.1) * br, 2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Dramatic Meter-Chai Froth Pull Arc animation!
    if (b.brew.pullAnim > 0.05) {
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 5 * b.brew.pullAnim;
      ctx.beginPath();
      ctx.moveTo(0, -ringR * 0.5);
      ctx.quadraticCurveTo(ringR * 0.9, -ringR * 2.2 * b.brew.pullAnim, 0, -ringR * 1.4 * b.brew.pullAnim);
      ctx.stroke();
    }

    ctx.restore();

    // Spice badges sitting along top-right of stove plate
    let sx = r.x + r.w - 22;
    for (const sp of b.brew.spices) {
      const meta = SPICES[sp];
      ctx.fillStyle = meta.accent;
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, r.y + 15, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#1c1917';
      ctx.fillText(meta.glyph, sx, r.y + 15.5);
      sx -= 22;
    }

    // Boil progress bar at bottom with golden ready window!
    const bx = r.x + 10;
    const by = r.y + r.h - 17;
    const bw = r.w - 20;
    roundRect(ctx, bx, by, bw, 8, 4);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    // Golden ready zone highlight
    const readyX = bx + bw * (BREW_READY_MIN / BREW_OVERBOIL_AT);
    const readyW = bw - (readyX - bx);
    ctx.fillStyle = 'rgba(250,204,21,0.28)';
    ctx.fillRect(readyX, by, readyW, 8);
    // Actual fill
    const fillRatio = Math.max(0, Math.min(1, b.brew.progress / BREW_OVERBOIL_AT));
    if (fillRatio > 0.01) {
      roundRect(ctx, bx, by, bw * fillRatio, 8, 4);
      ctx.fillStyle =
        b.state === 'burnt'
          ? '#7f1d1d'
          : b.state === 'overboiling'
          ? '#ef4444'
          : b.state === 'ready'
          ? '#facc15'
          : '#38bdf8';
      ctx.fill();
    }

    // Status pill
    const pillText =
      b.state === 'burnt'
        ? 'DUMP!'
        : b.state === 'overboiling'
        ? 'FROTH/LIFT!'
        : b.state === 'ready'
        ? b.brew.froth >= 0.72
          ? '★ LIFT!'
          : 'LIFT!'
        : 'FROTH ␣';
    const pillColor =
      b.state === 'burnt'
        ? '#ef4444'
        : b.state === 'overboiling'
        ? '#f97316'
        : b.state === 'ready'
        ? '#eab308'
        : 'rgba(15,23,42,0.8)';
    ctx.fillStyle = pillColor;
    roundRect(ctx, r.x + 8, r.y + r.h - 36, Math.min(r.w - 16, 74), 16, 6);
    ctx.fill();
    ctx.fillStyle = b.state === 'ready' ? '#1c1917' : '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 9.5px "Space Grotesk", sans-serif';
    ctx.fillText(pillText, r.x + 8 + Math.min(r.w - 16, 74) * 0.5, r.y + r.h - 27.5);
  }

  private drawRackSlot(
    ctx: CanvasRenderingContext2D,
    engine: ChaiWalaEngine,
    index: number,
    cup: ReadyCup | null,
    bounce: number,
    r: Rect
  ): void {
    const isHovered = engine.hoveredKey === `rack-${index}`;
    roundRect(ctx, r.x, r.y, r.w, r.h, 14);
    ctx.fillStyle = '#3b1c0a';
    ctx.fill();
    ctx.strokeStyle = isHovered ? '#fbbf24' : '#78350f';
    ctx.lineWidth = isHovered ? 2.5 : 1.8;
    ctx.stroke();

    const cx = r.x + r.w * 0.5;
    const cy = r.y + r.h * 0.52;

    // Brass coaster
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 16, Math.min(28, r.w * 0.34), 8, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!cup) {
      ctx.fillStyle = 'rgba(253,230,138,0.34)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 10px "Space Grotesk", sans-serif';
      ctx.fillText('RACK', cx, cy + 1);
      return;
    }

    const sc = 1 + Math.sin(bounce * Math.PI) * 0.18;
    this.drawMiniCup(ctx, cx, cy + 4, 1.32 * sc, cup.cupStyle, cup.spices);

    if (cup.perfect) {
      ctx.fillStyle = '#fde047';
      ctx.font = '800 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', cx + 22, cy - 18);
    }

    // Spice dots below coaster
    let sx = cx - (cup.spices.length - 1) * 11;
    for (const sp of cup.spices) {
      const meta = SPICES[sp];
      ctx.fillStyle = meta.accent;
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(sx, r.y + r.h - 14, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#1c1917';
      ctx.fillText(meta.glyph, sx, r.y + r.h - 13.5);
      sx += 22;
    }
  }

  private drawUtilityButtons(ctx: CanvasRenderingContext2D, engine: ChaiWalaEngine): void {
    const l = engine.layout;
    const drawUtil = (
      r: Rect,
      key: string,
      label: string,
      sub: string,
      bg: string,
      border: string,
      active: boolean
    ) => {
      const hovered = engine.hoveredKey === key;
      roundRect(ctx, r.x, r.y, r.w, r.h, 10);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = active ? '#fde047' : hovered ? '#f8fafc' : border;
      ctx.lineWidth = active || hovered ? 2.6 : 1.5;
      ctx.stroke();

      ctx.fillStyle = '#fff7ed';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${r.w < 76 ? 10 : 11.5}px "Baloo 2", sans-serif`;
      ctx.fillText(label, r.x + r.w * 0.5, r.y + r.h * 0.42);
      ctx.fillStyle = 'rgba(255,247,237,0.72)';
      ctx.font = '600 9px "Space Grotesk", sans-serif';
      ctx.fillText(sub, r.x + r.w * 0.5, r.y + r.h * 0.74);
    };

    drawUtil(
      l.kulhadRect,
      'kulhad',
      '🏺 KULHAD',
      engine.kulhadMode ? 'ON (K)' : 'OFF (K)',
      engine.kulhadMode ? '#c2410c' : '#431407',
      '#9a3412',
      engine.kulhadMode
    );
    drawUtil(
      l.biscuitRect,
      'biscuit',
      '🍪 BISCUIT',
      'KEY B',
      engine.biscuitArmed ? '#ca8a04' : '#422006',
      '#a16207',
      engine.biscuitArmed
    );
    drawUtil(
      l.dumpRect,
      'dump',
      '🗑 DUMP',
      'KEY X',
      '#3f1d1d',
      '#7f1d1d',
      false
    );
  }

  private drawIngredientTray(ctx: CanvasRenderingContext2D, engine: ChaiWalaEngine): void {
    const l = engine.layout;

    // Big Chai Base button
    const baseR = l.trayRects.base;
    const baseHover = engine.hoveredKey === 'tray-base';
    roundRect(ctx, baseR.x, baseR.y, baseR.w, baseR.h, 14);
    const bg = ctx.createLinearGradient(baseR.x, baseR.y, baseR.x, baseR.y + baseR.h);
    bg.addColorStop(0, baseHover ? '#fbbf24' : '#d97706');
    bg.addColorStop(1, '#92400e');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = baseHover ? '#fef9c3' : '#fde68a';
    ctx.lineWidth = baseHover ? 3 : 2;
    ctx.stroke();

      ctx.fillStyle = '#fffbeb';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${baseR.w < 90 ? 11 : l.isCompact ? 13 : 16}px "Baloo 2", sans-serif`;
      ctx.fillText(baseR.w < 90 ? '☕ BASE' : '☕ CHAI BASE', baseR.x + baseR.w * 0.5, baseR.y + baseR.h * 0.42);
      ctx.fillStyle = '#fef3c7';
      ctx.font = '700 10px "Space Grotesk", sans-serif';
      ctx.fillText(baseR.w < 90 ? '[Q]' : 'Milk + Patti · [Q]', baseR.x + baseR.w * 0.5, baseR.y + baseR.h * 0.72);

    // 4 Spice Tins
    const spices: SpiceId[] = ['adrak', 'elaichi', 'masala', 'cheeni'];
    for (const sp of spices) {
      const r = l.trayRects[sp];
      const meta = SPICES[sp];
      const unlocked = engine.station.unlockedSpices.includes(sp);
      const hovered = engine.hoveredKey === `tray-${sp}`;

      roundRect(ctx, r.x, r.y, r.w, r.h, 14);
      if (unlocked) {
        const sg = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
        sg.addColorStop(0, hovered ? meta.accent : meta.color);
        sg.addColorStop(1, '#1c1917');
        ctx.fillStyle = sg;
      } else {
        ctx.fillStyle = '#1e293b';
      }
      ctx.fill();
      ctx.strokeStyle = unlocked ? (hovered ? '#fef08a' : meta.accent) : '#334155';
      ctx.lineWidth = hovered && unlocked ? 2.8 : 1.8;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (unlocked) {
        const tiny = r.w < 84;
        ctx.fillStyle = hovered ? '#1c1917' : '#fff7ed';
        ctx.font = `800 ${tiny ? 10.5 : l.isCompact ? 12 : 14}px "Baloo 2", sans-serif`;
        ctx.fillText(tiny ? `${meta.glyph}${meta.short}` : `${meta.glyph} ${meta.label}`, r.x + r.w * 0.5, r.y + r.h * 0.42);
        ctx.fillStyle = hovered ? '#451a03' : meta.accent;
        ctx.font = '700 10px "Space Grotesk", sans-serif';
        ctx.fillText(`[${meta.key}]`, r.x + r.w * 0.5, r.y + r.h * 0.74);
      } else {
        const tiny = r.w < 84;
        ctx.fillStyle = '#64748b';
        ctx.font = `700 ${tiny ? 9.5 : 11}px "Baloo 2", sans-serif`;
        ctx.fillText(tiny ? `🔒${meta.short}` : `🔒 ${meta.label}`, r.x + r.w * 0.5, r.y + r.h * 0.48);
        ctx.font = '600 8.5px "Space Grotesk", sans-serif';
        ctx.fillText(tiny ? 'LOCKED' : 'NEXT STOP', r.x + r.w * 0.5, r.y + r.h * 0.74);
      }
    }
  }

  private drawHeldCup(ctx: CanvasRenderingContext2D, engine: ChaiWalaEngine): void {
    const cup = engine.heldCup!;
    const px = engine.pointerX > 0 ? engine.pointerX : engine.layout.heldIndicator.x;
    const py = engine.pointerY > 0 ? engine.pointerY : engine.layout.heldIndicator.y;
    const bob = Math.sin(engine.ambientTime * 6) * 3;
    ctx.save();
    ctx.shadowColor = 'rgba(250,204,21,0.55)';
    ctx.shadowBlur = 16;
    this.drawMiniCup(ctx, px, py - 10 + bob, 1.38, cup.cupStyle, cup.spices);
    ctx.restore();
    // Pill label beneath cursor cup
    roundRect(ctx, px - 42, py + 16 + bob, 84, 18, 8);
    ctx.fillStyle = 'rgba(15,23,42,0.86)';
    ctx.fill();
    ctx.fillStyle = cup.perfect ? '#fde047' : '#fef3c7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 9.5px "Space Grotesk", sans-serif';
    ctx.fillText(cup.perfect ? '★ SLING ME!' : 'HOLDING CHAI', px, py + 25 + bob);
  }

  private drawFlyingItems(ctx: CanvasRenderingContext2D, engine: ChaiWalaEngine): void {
    for (const item of engine.flyingItems) {
      const t = Math.max(0, Math.min(1, item.progress));
      const x = item.fromX + (item.toX - item.fromX) * t;
      const y =
        item.fromY +
        (item.toY - item.fromY) * t -
        Math.sin(t * Math.PI) * item.arcHeight;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(t * Math.PI * 2) * 0.25);
      if (item.kind === 'biscuit') {
        ctx.fillStyle = '#d97706';
        roundRect(ctx, -12, -8, 24, 16, 4);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        this.drawMiniCup(ctx, 0, 0, 1.18, item.cupStyle, item.spices);
      }
      ctx.restore();
    }
  }

  private drawMiniCup(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    style: CupStyle,
    spices: SpiceId[]
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    if (style === 'kulhad') {
      // Terracotta clay kulhad
      ctx.beginPath();
      ctx.moveTo(-11, -12);
      ctx.lineTo(11, -12);
      ctx.lineTo(8, 12);
      ctx.lineTo(-8, 12);
      ctx.closePath();
      const kg = ctx.createLinearGradient(-10, 0, 10, 0);
      kg.addColorStop(0, '#9a3412');
      kg.addColorStop(0.5, '#ea580c');
      kg.addColorStop(1, '#7c2d12');
      ctx.fillStyle = kg;
      ctx.fill();
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Cream top rim froth
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(0, -11, 10.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Iconic fluted cutting chai glass
      ctx.beginPath();
      ctx.moveTo(-10, -12);
      ctx.lineTo(10, -12);
      ctx.lineTo(7, 12);
      ctx.lineTo(-7, 12);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fill();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // Chai liquid inside
      ctx.beginPath();
      ctx.moveTo(-9, -4);
      ctx.lineTo(9, -4);
      ctx.lineTo(6.5, 10.5);
      ctx.lineTo(-6.5, 10.5);
      ctx.closePath();
      ctx.fillStyle = spices.includes('masala') ? '#b45309' : '#d97706';
      ctx.fill();
      // Foam cap
      ctx.fillStyle = '#fff7ed';
      ctx.beginPath();
      ctx.ellipse(0, -4, 8.6, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, engine: ChaiWalaEngine): void {
    for (const p of engine.particles) {
      const t = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = p.alpha * t;
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3 * t;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'confetti') {
        ctx.translate(p.x, p.y);
        ctx.rotate(t * 9);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.5, -p.size * 0.35, p.size, p.size * 0.7);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, engine: ChaiWalaEngine): void {
    for (const ft of engine.floatingTexts) {
      const t = Math.max(0, ft.life / ft.maxLife);
      const alpha = Math.min(1, t * 1.6);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(ft.x, ft.y);
      ctx.scale(ft.scale, ft.scale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 18px "Baloo 2", sans-serif';
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);

      if (ft.subtext) {
        ctx.font = '700 12px "Space Grotesk", sans-serif';
        ctx.strokeText(ft.subtext, 0, 17);
        ctx.fillStyle = '#fff7ed';
        ctx.fillText(ft.subtext, 0, 17);
      }
      ctx.restore();
    }
  }

  private hasMatchingReadyCup(engine: ChaiWalaEngine, passenger: Passenger): boolean {
    if (engine.heldCup && sameSpices(engine.heldCup.spices, passenger.order.spices)) {
      return true;
    }
    if (engine.rack.some((s) => s.cup && sameSpices(s.cup.spices, passenger.order.spices))) {
      return true;
    }
    return engine.burners.some(
      (b) =>
        (b.state === 'ready' || b.state === 'overboiling') &&
        b.brew &&
        sameSpices(b.brew.spices, passenger.order.spices)
    );
  }
}
