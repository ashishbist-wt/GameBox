import { type JungleYatraEngine } from './engine';
import {
  type Animal,
  BIOMES,
  type BiomeDef,
  type DiceShrine,
  FINISH_X,
  type LadderShortcut,
  type Pickup,
  type Platform,
  WORLD,
  getBiomeForMilestone,
  milestoneToX,
  xToMilestone,
} from './types';

export class JungleRenderer {
  private readonly ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
  }

  public render(engine: JungleYatraEngine): void {
    const ctx = this.ctx;
    const w = engine.viewW;
    const h = engine.viewH;

    const camMilestone = xToMilestone(engine.cameraX);
    const biome = getBiomeForMilestone(camMilestone);

    // 1) Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, biome.skyTop);
    sky.addColorStop(0.55, biome.skyMid);
    sky.addColorStop(1, biome.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Sun / moon glow
    const sunX = w * 0.72 - (camMilestone / 100) * w * 0.22;
    const sunY = h * 0.22;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 160);
    sunGlow.addColorStop(0, biome.sunColor);
    sunGlow.addColorStop(0.35, 'rgba(255, 240, 175, 0.35)');
    sunGlow.addColorStop(1, 'rgba(255, 240, 175, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 160, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = biome.sunColor;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();

    // Soft clouds
    this.drawClouds(ctx, w, h, engine.cameraX, engine.time, biome);

    // Parallax hills & biome silhouettes
    this.drawParallaxHills(ctx, w, h, engine.cameraX, biome, 0.14, 0.58, 70, biome.hillFar);
    this.drawParallaxHills(ctx, w, h, engine.cameraX, biome, 0.28, 0.68, 48, biome.hillNear);
    this.drawBiomeBackProps(ctx, w, h, engine.cameraX, engine.time, biome);

    // World camera transform
    const shakeX = engine.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * engine.shakeAmp : 0;
    const shakeY = engine.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * engine.shakeAmp : 0;
    const groundScreenY = h * 0.77;

    ctx.save();
    ctx.translate(
      Math.round(w * 0.36 - engine.cameraX + shakeX),
      Math.round(groundScreenY - engine.cameraY - 125 + shakeY),
    );

    const viewLeft = engine.cameraX - w * 0.45 - 120;
    const viewRight = engine.cameraX + w * 0.72 + 120;

    // 2) Ladder shortcut arcs behind ground props
    for (const l of engine.world.ladders) {
      if (l.endX < viewLeft - 60 || l.startX > viewRight + 60) continue;
      this.drawLadderShortcut(ctx, l, engine.time);
    }

    // 3) Ground & River gaps
    this.drawGroundAndRivers(ctx, viewLeft, viewRight, engine, biome);

    // 4) Milestone markers (1..100) + Hilltop Shrine at 100
    this.drawMilestones(ctx, viewLeft, viewRight, engine.time);
    if (FINISH_X >= viewLeft - 240 && FINISH_X <= viewRight + 240) {
      this.drawFinishShrine(ctx, FINISH_X, engine.time);
    }

    // 5) Elevated platforms
    for (const plat of engine.world.platforms) {
      if (plat.x + plat.w < viewLeft || plat.x > viewRight) continue;
      this.drawPlatform(ctx, plat);
    }

    // 6) Lucky Dice Shrines
    for (const s of engine.world.shrines) {
      if (s.x < viewLeft - 80 || s.x > viewRight + 80) continue;
      this.drawDiceShrine(ctx, s, engine.time);
    }

    // 7) Collectibles
    for (const item of engine.world.pickups) {
      if (item.collected || item.x < viewLeft || item.x > viewRight) continue;
      this.drawPickup(ctx, item, engine.time);
    }

    // 8) Animals
    for (const a of engine.world.animals) {
      if (a.x < viewLeft - 120 || a.x > viewRight + 120) continue;
      this.drawAnimal(ctx, a, engine.time);
    }

    // 9) Bansuri flute wave rings
    for (const fw of engine.fluteWaves) {
      ctx.save();
      ctx.strokeStyle = `rgba(103, 232, 249, ${fw.alpha.toFixed(3)})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(fw.x, fw.y, fw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(253, 224, 71, ${(fw.alpha * 0.7).toFixed(3)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(fw.x, fw.y, fw.r * 0.88, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 10) Projectiles
    for (const c of engine.coconuts) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = '#5c3317';
      ctx.beginPath();
      ctx.arc(0, 0, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#92542b';
      ctx.beginPath();
      ctx.arc(-3, -3, c.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#291509';
      ctx.beginPath();
      ctx.arc(-3, 2, 1.8, 0, Math.PI * 2);
      ctx.arc(2, 3, 1.8, 0, Math.PI * 2);
      ctx.arc(0, -1, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const pb of engine.pebbles) {
      ctx.save();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(pb.x, pb.y, pb.r + 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(pb.x, pb.y, pb.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 11) Player traveler
    this.drawPlayer(ctx, engine);

    // 12) Particles
    this.drawParticles(ctx, engine);

    // 13) Floating popups
    for (const pp of engine.popups) {
      const alpha = Math.max(0, Math.min(1, pp.life / (pp.maxLife * 0.65)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(18 * pp.scale)}px "Baloo 2", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeText(pp.text, pp.x, pp.y);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    }

    ctx.restore();

    // 14) Foreground ambient weather / motes
    this.drawWeather(ctx, w, h, engine, biome);
  }

  private drawClouds(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    camX: number,
    time: number,
    biome: BiomeDef,
  ): void {
    ctx.save();
    ctx.fillStyle = biome.id === 'river' ? 'rgba(226, 232, 240, 0.25)' : 'rgba(255, 250, 235, 0.26)';
    for (let i = 0; i < 6; i++) {
      const base = (i * 310 - camX * 0.06 + time * (4 + i)) % (w + 340);
      const x = base < -170 ? base + w + 340 : base;
      const y = h * 0.14 + (i % 3) * 44;
      const s = 0.8 + (i % 3) * 0.28;
      ctx.beginPath();
      ctx.arc(x, y, 28 * s, 0, Math.PI * 2);
      ctx.arc(x + 28 * s, y - 10 * s, 32 * s, 0, Math.PI * 2);
      ctx.arc(x + 62 * s, y, 25 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawParallaxHills(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    camX: number,
    _biome: BiomeDef,
    speed: number,
    baseYRatio: number,
    amp: number,
    color: string,
  ): void {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    const step = 40;
    for (let sx = 0; sx <= w + step; sx += step) {
      const wx = sx + camX * speed;
      const y =
        h * baseYRatio +
        Math.sin(wx * 0.0045) * amp +
        Math.cos(wx * 0.011 + 1.2) * (amp * 0.4);
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  private drawBiomeBackProps(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    camX: number,
    time: number,
    biome: BiomeDef,
  ): void {
    const baseY = h * 0.77;
    if (biome.id === 'bamboo') {
      const spacing = 110;
      const offset = -((camX * 0.42) % spacing);
      for (let x = offset - spacing; x < w + spacing; x += spacing) {
        const sway = Math.sin(time * 1.1 + x * 0.01) * 6;
        ctx.strokeStyle = 'rgba(20, 83, 56, 0.55)';
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(x, baseY + 20);
        ctx.quadraticCurveTo(x + sway, baseY - 220, x + sway * 1.8, -20);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.25)';
        ctx.lineWidth = 2;
        for (let y = baseY - 40; y > 0; y -= 58) {
          ctx.beginPath();
          ctx.moveTo(x - 8 + sway * 0.5, y);
          ctx.lineTo(x + 8 + sway * 0.5, y);
          ctx.stroke();
        }
      }
    } else if (biome.id === 'village') {
      const spacing = 260;
      const offset = -((camX * 0.35) % spacing);
      for (let x = offset - spacing; x < w + spacing; x += spacing) {
        // Distant banyan tree silhouette
        ctx.fillStyle = 'rgba(38, 78, 52, 0.45)';
        ctx.fillRect(x + 30, baseY - 120, 18, 130);
        ctx.beginPath();
        ctx.arc(x + 39, baseY - 126, 56, 0, Math.PI * 2);
        ctx.arc(x + 12, baseY - 110, 38, 0, Math.PI * 2);
        ctx.arc(x + 68, baseY - 112, 42, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (biome.id === 'ruins') {
      const spacing = 280;
      const offset = -((camX * 0.38) % spacing);
      for (let x = offset - spacing; x < w + spacing; x += spacing) {
        ctx.fillStyle = 'rgba(72, 44, 52, 0.42)';
        ctx.fillRect(x + 40, baseY - 170, 24, 180);
        ctx.fillRect(x + 130, baseY - 135, 24, 145);
        ctx.fillRect(x + 32, baseY - 178, 130, 18);
      }
    } else if (biome.id === 'ridge') {
      // Distant glowing temple silhouette on the right horizon
      const tx = w * 0.78;
      ctx.fillStyle = 'rgba(43, 18, 36, 0.48)';
      ctx.beginPath();
      ctx.moveTo(tx - 70, baseY);
      ctx.lineTo(tx - 50, baseY - 140);
      ctx.lineTo(tx, baseY - 220);
      ctx.lineTo(tx + 50, baseY - 140);
      ctx.lineTo(tx + 70, baseY);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawGroundAndRivers(
    ctx: CanvasRenderingContext2D,
    viewLeft: number,
    viewRight: number,
    engine: JungleYatraEngine,
    biome: BiomeDef,
  ): void {
    const startX = Math.max(-200, Math.floor(viewLeft / 40) * 40);
    const endX = Math.min(FINISH_X + 700, Math.ceil(viewRight / 40) * 40);

    // Build solid spans avoiding river gaps
    const spans: { x: number; w: number }[] = [];
    let cursor = startX;
    for (const gap of engine.world.riverGaps) {
      if (gap.x + gap.w < startX || gap.x > endX) continue;
      if (gap.x > cursor) spans.push({ x: cursor, w: gap.x - cursor });
      // Draw animated rushing water inside the gap
      this.drawRiver(ctx, gap.x, gap.w, engine.time);
      cursor = gap.x + gap.w;
    }
    if (cursor < endX) spans.push({ x: cursor, w: endX - cursor });

    for (const s of spans) {
      const grad = ctx.createLinearGradient(0, 0, 0, 260);
      grad.addColorStop(0, biome.groundMid);
      grad.addColorStop(1, biome.groundBot);
      ctx.fillStyle = grad;
      ctx.fillRect(s.x, 0, s.w, 340);

      // Vibrant grass / moss top edge
      ctx.fillStyle = biome.groundTop;
      ctx.fillRect(s.x, -4, s.w, 16);

      // Decorative grass tufts
      ctx.fillStyle = biome.accent;
      ctx.globalAlpha = 0.28;
      for (let gx = Math.floor(s.x / 90) * 90; gx < s.x + s.w; gx += 90) {
        if (gx < s.x + 12 || gx > s.x + s.w - 12) continue;
        ctx.fillRect(gx, 4, 24, 3);
      }
      ctx.globalAlpha = 1;
    }
  }

  private drawRiver(ctx: CanvasRenderingContext2D, x: number, w: number, time: number): void {
    const water = ctx.createLinearGradient(0, 14, 0, 220);
    water.addColorStop(0, '#38bdf8');
    water.addColorStop(0.5, '#0284c7');
    water.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = water;
    ctx.fillRect(x, 16, w, 260);

    // Animated wave crests
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let px = 0; px <= w; px += 14) {
      const wy = 18 + Math.sin(px * 0.08 + time * 5.2) * 4;
      if (px === 0) ctx.moveTo(x + px, wy);
      else ctx.lineTo(x + px, wy);
    }
    ctx.stroke();
  }

  private drawPlatform(ctx: CanvasRenderingContext2D, plat: Platform): void {
    ctx.save();
    if (plat.style === 'lily') {
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.roundRect(plat.x, plat.y, plat.w, plat.h, 9);
      ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.roundRect(plat.x + 4, plat.y + 2, plat.w - 8, 6, 4);
      ctx.fill();
      // Tiny pink lotus bloom on side
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(plat.x + plat.w - 14, plat.y - 3, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (plat.style === 'bamboo') {
      ctx.fillStyle = '#166534';
      ctx.beginPath();
      ctx.roundRect(plat.x, plat.y, plat.w, plat.h, 7);
      ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(plat.x + 4, plat.y + 2, plat.w - 8, 5);
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 2;
      for (let bx = plat.x + 36; bx < plat.x + plat.w - 16; bx += 36) {
        ctx.beginPath();
        ctx.moveTo(bx, plat.y);
        ctx.lineTo(bx, plat.y + plat.h);
        ctx.stroke();
      }
    } else if (plat.style === 'ruin' || plat.style === 'stone') {
      ctx.fillStyle = plat.style === 'ruin' ? '#785e49' : '#475569';
      ctx.beginPath();
      ctx.roundRect(plat.x, plat.y, plat.w, plat.h, 5);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(plat.x + 3, plat.y + 2, plat.w - 6, 5);
      ctx.fillStyle = '#4ade80';
      ctx.globalAlpha = 0.5;
      ctx.fillRect(plat.x + 8, plat.y, plat.w * 0.3, 4);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = '#6b4226';
      ctx.beginPath();
      ctx.roundRect(plat.x, plat.y, plat.w, plat.h, 7);
      ctx.fill();
      ctx.fillStyle = '#a16207';
      ctx.fillRect(plat.x + 4, plat.y + 2, plat.w - 8, 5);
    }
    ctx.restore();
  }

  private drawLadderShortcut(ctx: CanvasRenderingContext2D, l: LadderShortcut, time: number): void {
    const pulse = 0.72 + Math.sin(l.pulsePhase + time) * 0.25;
    ctx.save();

    // Glowing arc trail indicating where this shortcut launches you!
    const midX = (l.startX + l.endX) * 0.5;
    const midY = Math.min(l.startY, l.endY) - 185;
    ctx.strokeStyle = l.used ? 'rgba(52, 211, 153, 0.25)' : `rgba(253, 224, 71, ${pulse * 0.55})`;
    ctx.lineWidth = l.used ? 2.5 : 4;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(l.startX, l.startY - 22);
    ctx.quadraticCurveTo(midX, midY, l.endX, l.endY - 12);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw the shortcut base prop (bamboo ladder, vine, lotus, or friendly tortoise!)
    if (l.kind === 'bamboo' || l.kind === 'vine') {
      ctx.strokeStyle = l.kind === 'bamboo' ? '#eab308' : '#22c55e';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(l.startX - 18, 0);
      ctx.lineTo(l.startX + 18, -118);
      ctx.moveTo(l.startX + 18, 0);
      ctx.lineTo(l.startX + 54, -118);
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.strokeStyle = l.kind === 'bamboo' ? '#fde047' : '#86efac';
      for (let i = 1; i <= 5; i++) {
        const t = i / 6;
        const rx1 = l.startX - 18 + t * 36;
        const rx2 = l.startX + 18 + t * 36;
        const ry = -t * 118;
        ctx.beginPath();
        ctx.moveTo(rx1, ry);
        ctx.lineTo(rx2, ry);
        ctx.stroke();
      }
    } else if (l.kind === 'tortoise') {
      // Giant friendly turquoise tortoise!
      ctx.fillStyle = '#0f766e';
      ctx.beginPath();
      ctx.ellipse(l.startX, -18, 34, 22, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#14b8a6';
      ctx.beginPath();
      ctx.arc(l.startX + 34, -14, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(l.startX + 38, -17, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#134e4a';
      ctx.fillRect(l.startX - 24, -12, 12, 12);
      ctx.fillRect(l.startX + 12, -12, 12, 12);
    } else {
      // Glowing bounce lotus
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.ellipse(l.startX, -14, 28, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(l.startX, -16, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating UP badge if unused
    if (!l.used) {
      const bob = Math.sin(time * 4 + l.id) * 6;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.beginPath();
      ctx.roundRect(l.startX - 36, -158 + bob, 72, 26, 13);
      ctx.fill();
      ctx.font = '800 13px "Baloo 2", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`↑ +${Math.round(l.toMilestone - l.fromMilestone)}`, l.startX, -140 + bob);
    }

    ctx.restore();
  }

  private drawMilestones(ctx: CanvasRenderingContext2D, viewLeft: number, viewRight: number, time: number): void {
    for (let m = 1; m <= WORLD.totalMilestones; m++) {
      const mx = milestoneToX(m);
      if (mx < viewLeft || mx > viewRight) continue;
      const isMajor = m === 1 || m % 20 === 0 || m === 100;
      const showStone = isMajor || m % 2 === 0;
      if (!showStone) continue;

      ctx.save();
      if (isMajor) {
        // Ornate milestone arch/pillar
        ctx.fillStyle = '#d6c29f';
        ctx.beginPath();
        ctx.roundRect(mx - 22, -74, 44, 74, [18, 18, 0, 0]);
        ctx.fill();
        ctx.strokeStyle = '#785630';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(mx, -74, 9 + Math.sin(time * 3 + m) * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '800 17px "Baloo 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#451a03';
        ctx.fillText(String(m), mx, -34);
      } else {
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.roundRect(mx - 14, -36, 28, 36, [12, 12, 0, 0]);
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#1e293b';
        ctx.fillText(String(m), mx, -13);
      }
      ctx.restore();
    }
  }

  private drawFinishShrine(ctx: CanvasRenderingContext2D, x: number, time: number): void {
    ctx.save();
    // Golden radiant beam
    const glow = ctx.createRadialGradient(x, -120, 12, x, -120, 190);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
    glow.addColorStop(0.5, 'rgba(251, 146, 60, 0.25)');
    glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, -120, 190, 0, Math.PI * 2);
    ctx.fill();

    // Stone steps
    ctx.fillStyle = '#92400e';
    ctx.fillRect(x - 95, -18, 190, 18);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(x - 74, -36, 148, 18);

    // Shrine sanctum pillars & dome
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(x - 58, -145, 22, 109);
    ctx.fillRect(x + 36, -145, 22, 109);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(x - 72, -145);
    ctx.quadraticCurveTo(x, -268, x + 72, -145);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Kalash spire
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(x, -218, 11, 0, Math.PI * 2);
    ctx.fill();

    // Floating pennant banner
    const wave = Math.sin(time * 5) * 6;
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.moveTo(x, -230);
    ctx.lineTo(x + 48, -218 + wave);
    ctx.lineTo(x, -206);
    ctx.closePath();
    ctx.fill();

    // 100 emblem
    ctx.font = '800 28px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fffbeb';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 5;
    ctx.strokeText('100', x, -92);
    ctx.fillText('100', x, -92);
    ctx.restore();
  }

  private drawDiceShrine(ctx: CanvasRenderingContext2D, s: DiceShrine, time: number): void {
    const bob = Math.sin(time * 3.8 + s.id) * 6;
    ctx.save();

    // Pedestal
    ctx.fillStyle = '#78716c';
    ctx.fillRect(s.x - 20, -34, 40, 34);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(s.x - 25, -40, 50, 8);

    // Glow halo
    if (!s.used || s.rolling) {
      const g = ctx.createRadialGradient(s.x, -72 + bob, 4, s.x, -72 + bob, 46);
      g.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
      g.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, -72 + bob, 46, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ivory wooden die
    ctx.translate(s.x, -72 + bob);
    if (s.rolling) ctx.rotate(time * 16);
    ctx.fillStyle = s.used && !s.rolling ? '#94a3b8' : '#fffbeb';
    ctx.strokeStyle = s.used && !s.rolling ? '#475569' : '#d97706';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-20, -20, 40, 40, 8);
    ctx.fill();
    ctx.stroke();

    // Pips
    const pipOffsets: Record<number, [number, number][]> = {
      1: [[0, 0]],
      2: [[-8, -8], [8, 8]],
      3: [[-9, -9], [0, 0], [9, 9]],
      4: [[-8, -8], [8, -8], [-8, 8], [8, 8]],
      5: [[-9, -9], [9, -9], [0, 0], [-9, 9], [9, 9]],
      6: [[-9, -9], [9, -9], [-9, 0], [9, 0], [-9, 9], [9, 9]],
    };
    ctx.fillStyle = s.used && !s.rolling ? '#334155' : '#b91c1c';
    for (const [px, py] of pipOffsets[s.displayFace] || pipOffsets[1]) {
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawPickup(ctx: CanvasRenderingContext2D, item: Pickup, time: number): void {
    const y = item.y + Math.sin(time * 4 + item.bobPhase) * 6;
    ctx.save();
    ctx.translate(item.x, y);

    if (item.kind === 'marigold') {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6 + time;
        ctx.fillStyle = i % 2 === 0 ? '#f59e0b' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 6, Math.sin(a) * 6, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'mango') {
      ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.ellipse(0, 2, 11, 14, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(-3, -2, 5, 8, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.ellipse(5, -12, 7, 3.5, 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'shieldCharm') {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(253, 224, 71, 0.32)';
      ctx.fill();
      ctx.font = '800 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🛡', 0, 6);
    } else {
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(103, 232, 249, 0.3)';
      ctx.fill();
      ctx.font = '800 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🎶', 0, 6);
    }
    ctx.restore();
  }

  private drawAnimal(ctx: CanvasRenderingContext2D, a: Animal, time: number): void {
    ctx.save();
    ctx.translate(a.x, a.y);

    // Shadow on ground
    if (a.kind !== 'monkey' && a.kind !== 'croc') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 0, a.w * 0.48, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.scale(a.facing, 1);
    const flash = a.hitFlash > 0;

    if (a.kind === 'cobra') {
      const sway = a.state === 'sleep' ? 0 : Math.sin(time * 7 + a.id) * 5;
      // Coiled body
      ctx.fillStyle = flash ? '#fff' : '#15803d';
      ctx.beginPath();
      ctx.ellipse(0, -10, 24, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#22c55e';
      ctx.beginPath();
      ctx.ellipse(0, -18, 19, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      // Rising neck & hood
      ctx.fillStyle = flash ? '#fff' : a.state === 'alert' ? '#ef4444' : '#16a34a';
      ctx.beginPath();
      ctx.ellipse(6 + sway * 0.4, -36, 15, 19, 0.15, 0, Math.PI * 2);
      ctx.fill();
      // Belly & eyes
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.ellipse(10 + sway * 0.4, -34, 6, 13, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(13 + sway * 0.4, -44, 2.8, 0, Math.PI * 2);
      ctx.fill();
      // Flicking red tongue
      if (a.state !== 'sleep' && Math.sin(time * 14 + a.id) > 0) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(19, -40);
        ctx.lineTo(29, -39);
        ctx.stroke();
      }
    } else if (a.kind === 'monkey') {
      // Overhead vine
      ctx.strokeStyle = '#166534';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -130);
      ctx.lineTo(0, -28);
      ctx.stroke();
      // Tail & body
      ctx.fillStyle = flash ? '#fff' : '#7c4a21';
      ctx.beginPath();
      ctx.ellipse(0, -20, 16, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      // Head
      ctx.beginPath();
      ctx.arc(6, -38, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5cfa0';
      ctx.beginPath();
      ctx.arc(10, -37, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(13, -39, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (a.kind === 'croc') {
      ctx.fillStyle = flash ? '#fff' : '#1e5e3b';
      ctx.beginPath();
      ctx.ellipse(-6, -12, 34, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      // Open snapping snout
      const jawOpen = a.state === 'alert' || a.state === 'attack' ? 0.35 : 0.08;
      ctx.fillStyle = flash ? '#fff' : '#14532d';
      ctx.beginPath();
      ctx.roundRect(14, -22 - jawOpen * 12, 28, 11, 5);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(14, -12 + jawOpen * 10, 26, 9, 4);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(14, -22, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (a.kind === 'bhalu') {
      const bounce = a.state === 'attack' ? Math.abs(Math.sin(time * 18)) * 7 : 0;
      ctx.translate(0, -bounce);
      ctx.fillStyle = flash ? '#fff' : '#2b1e1a';
      ctx.beginPath();
      ctx.ellipse(0, -28, 30, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      // Classic Indian sloth bear chest V
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(14, -34);
      ctx.lineTo(22, -22);
      ctx.lineTo(28, -32);
      ctx.stroke();
      // Head + snout
      ctx.fillStyle = flash ? '#fff' : '#1c1917';
      ctx.beginPath();
      ctx.arc(24, -40, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d6b89a';
      ctx.beginPath();
      ctx.ellipse(36, -37, 8, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Red glare when alerting
      ctx.fillStyle = a.state === 'alert' || a.state === 'attack' ? '#ef4444' : '#fef08a';
      ctx.beginPath();
      ctx.arc(29, -43, 3, 0, Math.PI * 2);
      ctx.fill();
      // Legs
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(-18, -14, 12, 16);
      ctx.fillRect(10, -14, 12, 16);
    } else {
      // Bengal Tiger!
      const pounceTilt = a.state === 'attack' ? -0.22 : 0;
      ctx.rotate(pounceTilt);
      ctx.fillStyle = flash ? '#fff' : '#ea580c';
      ctx.beginPath();
      ctx.ellipse(0, -24, 34, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      // Stripes
      ctx.fillStyle = '#18181b';
      for (let sx = -18; sx <= 16; sx += 11) {
        ctx.fillRect(sx, -38, 4.5, 18);
      }
      // Head & white cheek ruff
      ctx.fillStyle = flash ? '#fff' : '#f97316';
      ctx.beginPath();
      ctx.arc(30, -32, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff7ed';
      ctx.beginPath();
      ctx.ellipse(36, -26, 8, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = a.state === 'alert' || a.state === 'attack' ? '#fef08a' : '#111827';
      ctx.beginPath();
      ctx.arc(35, -35, 3, 0, Math.PI * 2);
      ctx.fill();
      // Tail
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-30, -26);
      ctx.quadraticCurveTo(-50, -44, -44, -56);
      ctx.stroke();
      // Legs
      ctx.fillStyle = '#c2410c';
      ctx.fillRect(-20, -14, 11, 16);
      ctx.fillRect(12, -14, 11, 16);
    }

    ctx.restore();

    // Telegraph / Status Icon above animal
    ctx.save();
    ctx.textAlign = 'center';
    if (a.state === 'alert') {
      ctx.font = '800 24px "Baloo 2", sans-serif';
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      ctx.strokeText('!', a.x, a.y - a.h - 14);
      ctx.fillText('!', a.x, a.y - a.h - 14);
    } else if (a.state === 'sleep') {
      const zBob = Math.sin(time * 4 + a.id) * 6;
      ctx.font = '800 18px "Baloo 2", sans-serif';
      ctx.fillStyle = '#67e8f9';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.strokeText('zZz', a.x, a.y - a.h - 14 + zBob);
      ctx.fillText('zZz', a.x, a.y - a.h - 14 + zBob);
    } else if (a.state === 'stunned') {
      ctx.font = '800 17px sans-serif';
      const spin = Math.cos(time * 9) * 12;
      ctx.fillStyle = '#fde047';
      ctx.fillText('✦', a.x + spin, a.y - a.h - 14);
      ctx.fillText('✦', a.x - spin, a.y - a.h - 22);
    }
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, engine: JungleYatraEngine): void {
    const p = engine.player;
    ctx.save();

    // Flowing saffron scarf trail (world-space)
    if (p.scarf.length > 1) {
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(p.scarf[0].x, p.scarf[0].y);
      for (let i = 1; i < p.scarf.length; i++) {
        ctx.lineTo(p.scarf[i].x, p.scarf[i].y);
      }
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Invulnerability flicker
    if (p.invulnTimer > 0 && p.dashTimer <= 0 && p.diceBoostTimer <= 0 && !p.ladderActive) {
      if (Math.floor(engine.time * 16) % 2 === 0) ctx.globalAlpha = 0.52;
    }

    ctx.translate(p.x, p.y);

    // Shadow
    if (p.y <= 4) {
      const sScale = Math.max(0.35, 1 + p.y / 280);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 20 * sScale, 6 * sScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.scale(p.facing * p.squashX, p.squashY * (p.crouching ? 0.68 : 1));

    // Dash wind cone
    if (p.dashTimer > 0 || p.diceBoostTimer > 0) {
      ctx.strokeStyle = p.diceBoostTimer > 0 ? '#fde047' : '#bae6fd';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-18, -44);
      ctx.lineTo(26, -30);
      ctx.lineTo(-18, -14);
      ctx.stroke();
    }

    const stride = p.onGround && Math.abs(p.vx) > 20 ? Math.sin(p.runCycle) * 10 : p.onGround ? 0 : 7;

    // Legs (dhoti & sandals)
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -22);
    ctx.lineTo(-4 + stride, -4);
    ctx.moveTo(4, -22);
    ctx.lineTo(4 - stride, -4);
    ctx.stroke();

    // Woven satchel
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.roundRect(-16, -38, 12, 18, 4);
    ctx.fill();

    // Kurta torso
    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.roundRect(-12, -44, 24, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-12, -24, 24, 4);

    // Head
    ctx.fillStyle = '#d9915b';
    ctx.beginPath();
    ctx.arc(0, -54, 12.5, 0, Math.PI * 2);
    ctx.fill();
    // Hair & headband
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(-1, -57, 12, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(-12, -60, 24, 4.5);
    // Eye
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(5, -53, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Flute pose or Gulli slingshot
    if (p.flutePoseTimer > 0) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(4, -49);
      ctx.lineTo(26, -46);
      ctx.stroke();
    } else if (p.gulliPoseTimer > 0) {
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(10, -34);
      ctx.lineTo(22, -42);
      ctx.stroke();
    }

    ctx.restore();

    // Kavach Shield golden mandala aura
    if (p.shieldTimer > 0) {
      const pulse = 36 + Math.sin(engine.time * 10) * 4;
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 30, pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(253, 224, 71, 0.16)';
      ctx.fill();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, engine: JungleYatraEngine): void {
    for (const pt of engine.particles) {
      ctx.save();
      ctx.globalAlpha = pt.alpha;
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = pt.color;
      if (pt.shape === 'ring') {
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, pt.size, pt.size * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.shape === 'note') {
        ctx.font = `800 ${Math.round(pt.size * 3.2)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('♪', pt.x, pt.y);
      } else if (pt.shape === 'leaf') {
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, pt.size * 1.4, pt.size * 0.7, pt.life * 8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawWeather(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    engine: JungleYatraEngine,
    biome: BiomeDef,
  ): void {
    ctx.save();
    if (biome.id === 'river') {
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.32)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 36; i++) {
        const rx = ((i * 97 - engine.time * 240) % (w + 120) + w + 120) % (w + 120) - 60;
        const ry = ((i * 173 + engine.time * 620) % (h + 80)) - 40;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 9, ry + 22);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = biome.id === 'ridge' ? 'rgba(253, 186, 116, 0.48)' : 'rgba(254, 240, 138, 0.45)';
      for (const m of engine.motes) {
        const mx = ((m.x + engine.time * m.speed - engine.cameraX * 0.25) % w + w) % w;
        const my = ((m.y + Math.sin(engine.time * 1.5 + m.phase) * 28) % h + h) % h;
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    void BIOMES;
  }
}
