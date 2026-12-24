import { type JungleYatraEngine } from './engine';
import {
  type Animal,
  BEAST_POWERS,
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

    // 8) Animals + Stage Boss Seals
    for (const a of engine.world.animals) {
      if (a.defeated) continue;
      if (a.isBoss && a.gateX && a.gateX >= viewLeft - 40 && a.gateX <= viewRight + 40) {
        this.drawBossSeal(ctx, a, engine.time);
      }
      if (a.x < viewLeft - 140 || a.x > viewRight + 140) continue;
      this.drawAnimal(ctx, a, engine.time);
    }

    // 8b) Bhalu shockwave rings
    for (const sr of engine.shockRings) {
      ctx.save();
      ctx.globalAlpha = sr.alpha;
      ctx.strokeStyle = sr.color;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(sr.x, sr.y, sr.r, sr.r * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 8c) Magnetized Beast Spirit Orbs
    for (const orb of engine.spiritOrbs) {
      const meta = BEAST_POWERS[orb.kind];
      ctx.save();
      const g = ctx.createRadialGradient(orb.x, orb.y, 4, orb.x, orb.y, 32);
      g.addColorStop(0, meta.accent);
      g.addColorStop(0.5, meta.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '800 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(meta.icon, orb.x, orb.y + 7);
      ctx.restore();
    }

    // 8d) Monkey Spirit Vine Swing line!
    if (engine.player.vineSwing) {
      const vs = engine.player.vineSwing;
      ctx.save();
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(vs.anchorX, vs.anchorY);
      ctx.lineTo(engine.player.x, engine.player.y - 40);
      ctx.stroke();
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Leafy branch anchor
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(vs.anchorX, vs.anchorY, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(vs.anchorX, vs.anchorY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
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

    // Cobra Venom Spit bolts
    for (const vb of engine.venomBolts) {
      ctx.save();
      const g = ctx.createRadialGradient(vb.x, vb.y, 2, vb.x, vb.y, 22);
      g.addColorStop(0, '#bbf7d0');
      g.addColorStop(0.55, '#22c55e');
      g.addColorStop(1, 'rgba(34,197,94,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(vb.x, vb.y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ecfdf5';
      ctx.beginPath();
      ctx.ellipse(vb.x, vb.y, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Croc Tidal Snap Waves
    for (const tw of engine.tidalWaves) {
      const alpha = Math.max(0, tw.life / tw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(tw.x, tw.y);
      ctx.scale(tw.dir, 1);
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.arc(0, 0, tw.r, -Math.PI * 0.65, Math.PI * 0.65);
      ctx.quadraticCurveTo(-tw.r * 0.3, 0, 0, -tw.r * 0.9);
      ctx.fill();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(2, 0, tw.r * 0.85, -Math.PI * 0.52, Math.PI * 0.52);
      ctx.stroke();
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

  private drawBossSeal(ctx: CanvasRenderingContext2D, a: Animal, time: number): void {
    const gx = a.gateX!;
    const meta = BEAST_POWERS[a.kind];
    const pulse = 0.65 + Math.sin(time * 5) * 0.25;
    ctx.save();
    const grad = ctx.createLinearGradient(gx - 18, 0, gx + 18, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, meta.accent);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = pulse * 0.55;
    ctx.fillStyle = grad;
    ctx.fillRect(gx - 18, -320, 36, 325);
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = meta.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, -320);
    ctx.stroke();
    ctx.font = '800 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🔒', gx, -135 + Math.sin(time * 3.5) * 6);
    ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(`STAGE ${a.bossStage}`, gx, -110 + Math.sin(time * 3.5) * 6);
    ctx.restore();
  }

  private drawAnimal(ctx: CanvasRenderingContext2D, a: Animal, time: number): void {
    const s = a.scale ?? 1;
    ctx.save();
    ctx.translate(a.x, a.y);

    // Boss majestic aura ring
    if (a.isBoss) {
      const meta = BEAST_POWERS[a.kind];
      const glow = ctx.createRadialGradient(0, -a.h * 0.48, 8, 0, -a.h * 0.48, a.w * 0.95);
      glow.addColorStop(0, meta.accent + '44');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -a.h * 0.48, a.w * 0.95, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shadow on ground
    if (a.kind !== 'monkey' && a.kind !== 'croc') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 0, a.w * 0.48, 7 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.scale(a.facing * s, s);
    const flash = a.hitFlash > 0;

    if (a.kind === 'cobra') {
      this.drawCobra(ctx, a, time, flash);
    } else if (a.kind === 'monkey') {
      this.drawMonkey(ctx, a, time, flash);
    } else if (a.kind === 'croc') {
      this.drawCroc(ctx, a, time, flash);
    } else if (a.kind === 'bhalu') {
      this.drawBhalu(ctx, a, time, flash);
    } else {
      this.drawTiger(ctx, a, time, flash);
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
      ctx.strokeText('!', a.x, a.y - a.h - 26);
      ctx.fillText('!', a.x, a.y - a.h - 26);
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

    // HP pips when animal has been damaged (non-bosses; bosses have the big top Boss Bar!)
    if (!a.isBoss && a.hp < a.maxHp) {
      const pipW = 10;
      const gap = 4;
      const totalW = a.maxHp * pipW + (a.maxHp - 1) * gap;
      const startX = a.x - totalW * 0.5;
      const py = a.y - a.h - 36;
      for (let i = 0; i < a.maxHp; i++) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fillRect(startX + i * (pipW + gap) - 1, py - 1, pipW + 2, 7);
        ctx.fillStyle = i < a.hp ? '#fb7185' : 'rgba(255,255,255,0.22)';
        ctx.fillRect(startX + i * (pipW + gap), py, pipW, 5);
      }
    }
    ctx.restore();
  }

  private drawRoyalCrown(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11, 2);
    ctx.lineTo(-13, -10);
    ctx.lineTo(-5, -3);
    ctx.lineTo(0, -13);
    ctx.lineTo(5, -3);
    ctx.lineTo(13, -10);
    ctx.lineTo(11, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Ruby & emerald jewels
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(0, -2, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(-6.5, -1, 1.5, 0, Math.PI * 2);
    ctx.arc(6.5, -1, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawCobra(ctx: CanvasRenderingContext2D, a: Animal, time: number, flash: boolean): void {
    const isSleep = a.state === 'sleep';
    const isAlert = a.state === 'alert' || a.state === 'attack';
    const sway = isSleep ? 0 : Math.sin(time * (isAlert ? 11 : 4.2) + a.id) * (isAlert ? 4 : 3.5);
    const lungeX = a.state === 'attack' ? 14 : 0;
    const ink = '#0f2416';
    const bodyDark = flash ? '#fff' : a.isBoss ? '#3b0764' : '#14532d';
    const bodyMid = flash ? '#fff' : a.isBoss ? '#6d28d9' : '#1f8a4c';
    const bodyLight = flash ? '#fff' : a.isBoss ? '#a78bfa' : '#4ade80';
    const bellyCol = flash ? '#fff' : '#f7e5a8';

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Sinuous tapering tail curving behind
    ctx.strokeStyle = ink;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(-4, -6);
    ctx.bezierCurveTo(-20, -4, -30, -14, -38, -7 + Math.sin(time * 5 + a.id) * 2.5);
    ctx.stroke();
    ctx.strokeStyle = bodyDark;
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = bodyMid;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-4, -7.5);
    ctx.bezierCurveTo(-20, -5.5, -30, -15, -37, -8 + Math.sin(time * 5 + a.id) * 2.5);
    ctx.stroke();

    // Thick bottom coil
    const coilGrad = ctx.createLinearGradient(0, -18, 0, 2);
    coilGrad.addColorStop(0, bodyLight);
    coilGrad.addColorStop(0.5, bodyMid);
    coilGrad.addColorStop(1, bodyDark);
    ctx.fillStyle = coilGrad;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(-2, -7.5, 23, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Upper overlapping coil
    ctx.fillStyle = bodyMid;
    ctx.beginPath();
    ctx.ellipse(2, -16, 17, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cream ventral ribs on coils
    ctx.strokeStyle = bellyCol;
    ctx.lineWidth = 2.2;
    for (let cx = -10; cx <= 12; cx += 6) {
      ctx.beginPath();
      ctx.moveTo(cx, -3);
      ctx.quadraticCurveTo(cx + 2, -6.5, cx + 1, -10.5);
      ctx.stroke();
    }

    // Rising neck & flared hood
    const hx = 6 + lungeX + sway * 0.65;
    const hy = isSleep ? -26 : -40 + (a.state === 'attack' ? 8 : 0);
    const hoodFlare = isAlert ? 1.24 : isSleep ? 0.72 : 1;

    // Neck curve behind hood
    ctx.strokeStyle = ink;
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.moveTo(5, -16);
    ctx.quadraticCurveTo(-4 + sway * 0.3, -29, hx, hy);
    ctx.stroke();
    ctx.strokeStyle = bodyMid;
    ctx.lineWidth = 12.5;
    ctx.stroke();

    // Sculpted iconic cobra hood
    ctx.save();
    ctx.translate(hx, hy + 4);
    ctx.rotate(isSleep ? 0.5 : a.state === 'attack' ? 0.35 : 0.08);
    ctx.scale(hoodFlare, 1);
    const hoodGrad = ctx.createRadialGradient(-2, -2, 2, 0, 2, 22);
    hoodGrad.addColorStop(0, bodyLight);
    hoodGrad.addColorStop(0.6, bodyMid);
    hoodGrad.addColorStop(1, bodyDark);
    ctx.fillStyle = hoodGrad;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-4, 15);
    ctx.bezierCurveTo(-20, 10, -21, -12, -2, -14);
    ctx.bezierCurveTo(16, -12, 18, 8, 5, 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cream chest shield with horizontal scale bands
    ctx.fillStyle = bellyCol;
    ctx.beginPath();
    ctx.moveTo(-2, 14);
    ctx.quadraticCurveTo(-9, 1, -2, -8);
    ctx.quadraticCurveTo(7, -8, 10, 1);
    ctx.quadraticCurveTo(8, 10, 4, 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.2;
    for (let ry = -4; ry <= 10; ry += 4) {
      ctx.beginPath();
      ctx.moveTo(-4.5, ry);
      ctx.quadraticCurveTo(2, ry + 1.5, 8, ry);
      ctx.stroke();
    }

    // Iconic spectacle mark on side of hood!
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-8, -1, 3.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(-8, -1, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Triangular sculpted snake head
    ctx.save();
    ctx.translate(hx + 2, hy - 9);
    ctx.rotate(isSleep ? 0.5 : a.state === 'attack' ? 0.18 : 0);
    ctx.fillStyle = bodyMid;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, 3);
    ctx.quadraticCurveTo(-4, -9, 11, -5);
    ctx.quadraticCurveTo(18, -1, 15, 4);
    ctx.lineTo(-4, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Lower open jaw + fangs on alert/attack
    if (isAlert) {
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.lineTo(14, 9);
      ctx.lineTo(12, 11);
      ctx.lineTo(-3, 7);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(10, 3);
      ctx.lineTo(9, 8.5);
      ctx.stroke();
    }

    // Fierce amber slit eye + brow
    if (isSleep) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(4, -2, 3, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else {
      ctx.fillStyle = isAlert ? '#ef4444' : '#fde047';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(4.5, -2.5, 3.6, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#111827';
      ctx.fillRect(4.3, -4.6, 1.3, 4.2);
      // Glint
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(3.5, -3.5, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Forked flicking crimson tongue
    if (!isSleep && Math.sin(time * 13 + a.id) > -0.15) {
      const tLen = 10 + Math.sin(time * 24) * 3;
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(15, 2);
      ctx.lineTo(15 + tLen, 2.5);
      ctx.lineTo(19 + tLen, -1.5);
      ctx.moveTo(15 + tLen, 2.5);
      ctx.lineTo(19 + tLen, 6);
      ctx.stroke();
    }

    if (a.isBoss) this.drawRoyalCrown(ctx, -1, -11, 0.85);
    ctx.restore();
  }

  private drawMonkey(ctx: CanvasRenderingContext2D, a: Animal, time: number, flash: boolean): void {
    const isSleep = a.state === 'sleep';
    const isAlert = a.state === 'alert';
    const swing = isSleep ? 0 : Math.sin(time * 3.1 + a.id) * 0.08;
    const ink = '#231308';
    const furDark = flash ? '#fff' : a.isBoss ? '#78350f' : '#5e3518';
    const furMid = flash ? '#fff' : a.isBoss ? '#b45309' : '#8b5226';
    const furLight = flash ? '#fff' : a.isBoss ? '#f59e0b' : '#b8763e';
    const skin = flash ? '#fff' : '#f2c89b';

    ctx.save();
    ctx.rotate(swing);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Braided hanging vine + leaves
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-4, -145);
    ctx.quadraticCurveTo(-8, -95, -2, -52);
    ctx.stroke();
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Vine leaves
    for (const ly of [-112, -84, -64]) {
      ctx.fillStyle = '#22c55e';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(-11, ly, 8, 4, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Long curled prehensile tail!
    ctx.strokeStyle = ink;
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(-10, -14);
    ctx.bezierCurveTo(-30, -8, -36, -34, -22, -40);
    ctx.bezierCurveTo(-15, -42, -16, -32, -23, -31);
    ctx.stroke();
    ctx.strokeStyle = furMid;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Bent dangling legs + feet
    ctx.strokeStyle = ink;
    ctx.lineWidth = 9.5;
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.lineTo(-14, 1);
    ctx.lineTo(-6, 9);
    ctx.moveTo(6, -12);
    ctx.lineTo(11, 2);
    ctx.lineTo(18, 6);
    ctx.stroke();
    ctx.strokeStyle = furDark;
    ctx.lineWidth = 5.5;
    ctx.stroke();

    // Raised arm gripping vine overhead!
    ctx.strokeStyle = ink;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-6, -30);
    ctx.quadraticCurveTo(-16, -44, -2, -56);
    ctx.stroke();
    ctx.strokeStyle = furMid;
    ctx.lineWidth = 5;
    ctx.stroke();
    // Gripping hand
    ctx.fillStyle = skin;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-2, -57, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Torso with soft tan belly
    const bodyGrad = ctx.createRadialGradient(2, -24, 2, 0, -22, 18);
    bodyGrad.addColorStop(0, furLight);
    bodyGrad.addColorStop(1, furMid);
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -22, 14, 17, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(4, -21, 7.5, 11, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Throwing arm + coconut during alert!
    const armAngle = isAlert ? -1.1 : 0.25 + Math.sin(time * 4 + a.id) * 0.12;
    ctx.save();
    ctx.translate(9, -29);
    ctx.rotate(armAngle);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(11, 4, 15, 13);
    ctx.stroke();
    ctx.strokeStyle = furMid;
    ctx.lineWidth = 4.8;
    ctx.stroke();
    if (isAlert) {
      // Coconut cocked back ready to throw!
      ctx.fillStyle = '#5c3317';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(17, 15, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#92542b';
      ctx.beginPath();
      ctx.arc(15, 13, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = skin;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(15, 13, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Round ears with pink inner
    ctx.fillStyle = furMid;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-7, -42, 6, 0, Math.PI * 2);
    ctx.arc(17, -41, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e5a38d';
    ctx.beginPath();
    ctx.arc(-7, -42, 3, 0, Math.PI * 2);
    ctx.arc(17, -41, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Head + hair tuft
    ctx.fillStyle = furMid;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(5, -42, 13.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Playful hair tuft
    ctx.beginPath();
    ctx.moveTo(0, -54);
    ctx.lineTo(4, -61);
    ctx.lineTo(8, -54);
    ctx.fill();
    ctx.stroke();

    // Heart-shaped cream face mask
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(9, -40, 9.5, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(5.5, -44, 5, 0, Math.PI * 2);
    ctx.arc(12, -44, 4.8, 0, Math.PI * 2);
    ctx.fill();

    // Eyes & cheeky grin
    if (isSleep) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(6.5, -43, 2.4, 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(13, -43, 2.4, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(7, -43, 3.1, 0, Math.PI * 2);
      ctx.arc(13, -43, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(8, -43, 1.5, 0, Math.PI * 2);
      ctx.arc(13.8, -43, 1.4, 0, Math.PI * 2);
      ctx.fill();
      // Mischievous brows
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(4, -48);
      ctx.lineTo(9.5, -46.5);
      ctx.moveTo(15.5, -47.5);
      ctx.lineTo(11, -46.5);
      ctx.stroke();
    }
    // Nose + smirk
    ctx.fillStyle = '#5c3317';
    ctx.beginPath();
    ctx.ellipse(11, -39, 1.8, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5c3317';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(10.5, -36.5, 3.5, 0.25, Math.PI * 0.85);
    ctx.stroke();

    if (a.isBoss) this.drawRoyalCrown(ctx, 5, -57, 0.9);
    ctx.restore();
  }

  private drawCroc(ctx: CanvasRenderingContext2D, a: Animal, time: number, flash: boolean): void {
    const isSleep = a.state === 'sleep';
    const jawOpen = isSleep ? 0 : a.state === 'alert' || a.state === 'attack' ? 0.44 : 0.08;
    const ink = '#0d261b';
    const scaleDark = flash ? '#fff' : a.isBoss ? '#0e4a5c' : '#164e32';
    const scaleMid = flash ? '#fff' : a.isBoss ? '#0e7490' : '#237345';
    const scaleLight = flash ? '#fff' : a.isBoss ? '#22d3ee' : '#43a063';
    const belly = flash ? '#fff' : '#d8e3b0';

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Sinuous armored tail tapering left
    const tailWag = isSleep ? 0 : Math.sin(time * 4.5 + a.id) * 4;
    ctx.fillStyle = scaleMid;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-24, -18);
    ctx.quadraticCurveTo(-48, -16 + tailWag, -60, -7 + tailWag);
    ctx.quadraticCurveTo(-44, -2 + tailWag * 0.6, -24, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Clawed sprawling hind & front legs
    const legShift = isSleep ? 0 : Math.sin(time * 5 + a.id) * 3;
    ctx.fillStyle = scaleDark;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.3;
    for (const [lx, shift] of [[-18, legShift], [8, -legShift]]) {
      ctx.beginPath();
      ctx.moveTo(lx, -10);
      ctx.lineTo(lx - 4 + shift, -1);
      ctx.lineTo(lx + 10 + shift, -1);
      ctx.lineTo(lx + 10, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Thick scaly torso + pale belly
    const bodyGrad = ctx.createLinearGradient(0, -28, 0, -2);
    bodyGrad.addColorStop(0, scaleLight);
    bodyGrad.addColorStop(0.55, scaleMid);
    bodyGrad.addColorStop(1, scaleDark);
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(-6, -14, 28, 12.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = belly;
    ctx.beginPath();
    ctx.ellipse(-4, -5.5, 22, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Spiky dorsal scutes along back & tail!
    ctx.fillStyle = scaleDark;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    for (let sx = -44; sx <= 10; sx += 9) {
      const topY = sx < -22 ? -14 + tailWag * 0.5 : -26;
      const sh = sx < -22 ? 6 : 8;
      ctx.beginPath();
      ctx.moveTo(sx - 4, topY + 2);
      ctx.lineTo(sx, topY - sh);
      ctx.lineTo(sx + 4, topY + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Lower jaw (hinged at x=16, y=-13)
    ctx.save();
    ctx.translate(16, -12);
    ctx.rotate(jawOpen * 0.65);
    ctx.fillStyle = scaleMid;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(31, 0);
    ctx.quadraticCurveTo(35, 5, 28, 8);
    ctx.lineTo(0, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Lower sharp teeth
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    for (let tx = 6; tx <= 26; tx += 6.5) {
      ctx.beginPath();
      ctx.moveTo(tx - 2.2, 0.5);
      ctx.lineTo(tx, -5);
      ctx.lineTo(tx + 2.2, 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Upper skull & long toothed snout
    ctx.save();
    ctx.translate(15, -15);
    ctx.rotate(-jawOpen * 0.9);
    ctx.fillStyle = scaleMid;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.quadraticCurveTo(-2, -14, 10, -10);
    ctx.lineTo(34, -6);
    ctx.quadraticCurveTo(40, -5, 36, 2);
    ctx.lineTo(0, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Raised nostril bump
    ctx.fillStyle = scaleDark;
    ctx.beginPath();
    ctx.arc(32, -6.5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Upper interlocking fangs!
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    for (let tx = 8; tx <= 30; tx += 6.5) {
      ctx.beginPath();
      ctx.moveTo(tx - 2.3, 2);
      ctx.lineTo(tx, 8);
      ctx.lineTo(tx + 2.3, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Brow ridge & fierce slit amber eye
    ctx.fillStyle = scaleLight;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(5, -11, 6, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (!isSleep) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(6.5, -11, 3.2, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.fillRect(6.2, -13.2, 1.3, 4.4);
    }

    if (a.isBoss) this.drawRoyalCrown(ctx, 2, -17, 0.85);
    ctx.restore();

    // Subtle waterline foam ripple when lurking
    if (!a.isBoss && a.state !== 'attack') {
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-48, -1);
      ctx.quadraticCurveTo(0, 3, 52, -1);
      ctx.stroke();
    }
  }

  private drawBhalu(ctx: CanvasRenderingContext2D, a: Animal, time: number, flash: boolean): void {
    const isSleep = a.state === 'sleep';
    const isAttack = a.state === 'attack';
    const isAlert = a.state === 'alert';
    const gallop = isAttack ? Math.sin(time * 18) : a.state === 'patrol' ? Math.sin(time * 5 + a.id) * 0.45 : 0;
    const bounce = isAttack ? Math.abs(Math.sin(time * 18)) * 6 : 0;
    const ink = '#140f0d';
    const furDark = flash ? '#fff' : a.isBoss ? '#1c1522' : '#1f1917';
    const furMid = flash ? '#fff' : a.isBoss ? '#312338' : '#322723';
    const furRim = flash ? '#fff' : a.isBoss ? '#6d4c7d' : '#57443c';

    ctx.save();
    ctx.translate(0, -bounce);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Back legs (darker behind)
    for (const [bx, phase] of [[-20, -gallop], [10, gallop]]) {
      ctx.save();
      ctx.translate(bx, -16);
      ctx.rotate(phase * 0.45);
      ctx.fillStyle = furDark;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-7, 0, 14, 17, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Shaggy Indian sloth bear body with overlapping curved fur tufts!
    ctx.fillStyle = furMid;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-28, -14);
    ctx.quadraticCurveTo(-34, -36, -16, -42);
    ctx.quadraticCurveTo(-4, -50, 8, -48);
    ctx.quadraticCurveTo(22, -52, 28, -36);
    ctx.quadraticCurveTo(32, -16, 18, -10);
    ctx.quadraticCurveTo(-6, -8, -28, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle warm fur highlight along upper hump so bear pops against dark backgrounds
    ctx.strokeStyle = furRim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-20, -39);
    ctx.quadraticCurveTo(-2, -46, 18, -44);
    ctx.stroke();

    // Classic Indian Sloth Bear white Y/V chest crest!
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#d6c29f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(12, -32);
    ctx.lineTo(17, -30);
    ctx.lineTo(22, -23);
    ctx.lineTo(26, -30);
    ctx.lineTo(30, -31);
    ctx.lineTo(23, -17);
    ctx.lineTo(20, -17);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Front thick legs + iconic long cream digging claws!
    for (const [fx, phase] of [[-12, gallop], [16, -gallop]]) {
      ctx.save();
      ctx.translate(fx, -17);
      ctx.rotate(phase * 0.5);
      ctx.fillStyle = furMid;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-7, 0, 15, 18, 6);
      ctx.fill();
      ctx.stroke();
      // Cream claws
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2.4;
      for (const cx of [3, 6.5, 9.5]) {
        ctx.beginPath();
        ctx.moveTo(cx, 16);
        ctx.lineTo(cx + 3.5, 19.5);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Bear head + shaggy cheek ruff
    ctx.save();
    ctx.translate(27, -38 + (isAlert ? -4 : isAttack ? 4 : 0));
    ctx.rotate(isSleep ? 0.35 : isAttack ? 0.2 : 0);

    // Rounded ears
    ctx.fillStyle = furMid;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.arc(-8, -14, 6.5, 0, Math.PI * 2);
    ctx.arc(8, -13, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#a88977';
    ctx.beginPath();
    ctx.arc(-8, -14, 3.2, 0, Math.PI * 2);
    ctx.arc(8, -13, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Shaggy head silhouette
    ctx.fillStyle = furMid;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, -1, 15.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Long protruding tan sloth-bear snout
    ctx.fillStyle = flash ? '#fff' : '#d6b494';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(14, 3, 10, 7, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Dark wet nose
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.ellipse(21, -0.5, 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Open roaring mouth + fangs on alert/attack
    if (isAlert || isAttack) {
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(15, 7.5, 6.5, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(12, 4.5);
      ctx.lineTo(13.5, 8.5);
      ctx.lineTo(15, 4.5);
      ctx.moveTo(17, 4.5);
      ctx.lineTo(18.5, 8.5);
      ctx.lineTo(20, 4.5);
      ctx.fill();
    }

    // Fierce eyes
    if (isSleep) {
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(6, -5, 3, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else {
      ctx.fillStyle = isAlert || isAttack ? '#ef4444' : '#fde047';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(6.5, -5.5, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(7.3, -5.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (a.isBoss) this.drawRoyalCrown(ctx, 0, -18, 0.95);
    ctx.restore();
    ctx.restore();
  }

  private drawTiger(ctx: CanvasRenderingContext2D, a: Animal, time: number, flash: boolean): void {
    const isSleep = a.state === 'sleep';
    const isAttack = a.state === 'attack';
    const isAlert = a.state === 'alert';
    const stride = isSleep ? 0 : isAttack ? 1 : Math.sin(time * 7 + a.id) * 0.5;
    const ink = '#1c0f08';
    const coatTop = flash ? '#fff' : a.isBoss ? '#dc2626' : '#f97316';
    const coatBot = flash ? '#fff' : a.isBoss ? '#991b1b' : '#c2410c';
    const belly = flash ? '#fff' : '#fff7ed';

    ctx.save();
    const tilt = isAttack ? -0.24 : isAlert ? 0.14 : 0;
    ctx.rotate(tilt);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Whipping banded tail!
    const tailWave = isSleep ? 0 : Math.sin(time * 6.5 + a.id) * 7;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-29, -24);
    ctx.bezierCurveTo(-48, -28 + tailWave, -56, -46, -44, -56 + tailWave * 0.5);
    ctx.stroke();
    ctx.strokeStyle = coatTop;
    ctx.lineWidth = 6;
    ctx.stroke();
    // Tail black stripes + tip
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-45, -34 + tailWave * 0.6);
    ctx.lineTo(-49, -37 + tailWave * 0.6);
    ctx.moveTo(-50, -45 + tailWave * 0.4);
    ctx.lineTo(-47, -48 + tailWave * 0.4);
    ctx.moveTo(-44, -56 + tailWave * 0.5);
    ctx.lineTo(-42, -55 + tailWave * 0.5);
    ctx.stroke();

    // Far legs (back depth)
    for (const [lx, rot] of [[-22, -stride * 0.48], [16, stride * 0.48]]) {
      ctx.save();
      ctx.translate(lx, -18);
      ctx.rotate(rot);
      ctx.fillStyle = coatBot;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.roundRect(-6, 0, 12, 19, 5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Athletic muscular feline torso (deep chest, tucked waist, strong haunches!)
    const coatGrad = ctx.createLinearGradient(0, -39, 0, -12);
    coatGrad.addColorStop(0, coatTop);
    coatGrad.addColorStop(0.75, coatBot);
    coatGrad.addColorStop(1, belly);
    ctx.fillStyle = coatGrad;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.7;
    ctx.beginPath();
    ctx.moveTo(-30, -24);
    ctx.bezierCurveTo(-30, -38, -14, -37, -4, -33);
    ctx.bezierCurveTo(6, -37, 22, -40, 29, -29);
    ctx.bezierCurveTo(32, -20, 26, -13, 14, -13);
    ctx.quadraticCurveTo(0, -15, -14, -13);
    ctx.bezierCurveTo(-26, -12, -31, -18, -30, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft white underbelly
    ctx.fillStyle = belly;
    ctx.beginPath();
    ctx.ellipse(2, -16, 22, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tapered organic black Bengal tiger stripes!
    ctx.fillStyle = '#18181b';
    for (const [sx, h, ang] of [
      [-20, 13, 0.2],
      [-11, 16, 0.1],
      [-2, 13, -0.05],
      [7, 16, -0.1],
      [16, 15, -0.18],
    ]) {
      ctx.save();
      ctx.translate(sx, -35);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(-3, 0);
      ctx.quadraticCurveTo(0, h, 0, h + 1);
      ctx.quadraticCurveTo(2.5, h * 0.5, 3, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Near muscular legs + white paws extending forward on pounce!
    for (const [lx, rot] of [[-14, stride * 0.52], [20, -stride * 0.65]]) {
      ctx.save();
      ctx.translate(lx, -19);
      ctx.rotate(isAttack && lx > 0 ? -0.95 : rot);
      ctx.fillStyle = coatTop;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-6.5, 0, 13, 19, 6);
      ctx.fill();
      ctx.stroke();
      // White paw tip
      ctx.fillStyle = belly;
      ctx.beginPath();
      ctx.ellipse(1.5, 18, 6.5, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Sculpted Regal Tiger Head
    ctx.save();
    ctx.translate(32, -33 + (isAlert ? 4 : 0));

    // Rounded ears with black rims & white inner
    for (const [ex, ey] of [[-9, -12], [5, -14]]) {
      ctx.fillStyle = coatTop;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(ex, ey, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff7ed';
      ctx.beginPath();
      ctx.arc(ex, ey, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Main head + fluffy white cheek ruffs
    ctx.fillStyle = coatTop;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cheek ruff spike
    ctx.fillStyle = belly;
    ctx.beginPath();
    ctx.moveTo(-4, 4);
    ctx.lineTo(-14, 7);
    ctx.lineTo(-7, 11);
    ctx.lineTo(2, 13);
    ctx.lineTo(6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Forehead stripes
    ctx.fillStyle = '#18181b';
    ctx.fillRect(-3, -13, 3, 6);
    ctx.fillRect(3, -12, 2.5, 5);

    // Muzzle + dark nose
    ctx.fillStyle = belly;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(10.5, 3, 8, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.moveTo(13, -1.5);
    ctx.lineTo(18, -1.5);
    ctx.lineTo(15.5, 2.5);
    ctx.closePath();
    ctx.fill();

    // Roaring fangs on alert/attack
    if (isAlert || isAttack) {
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.ellipse(11, 8, 6, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(8, 5);
      ctx.lineTo(9.5, 9);
      ctx.lineTo(11, 5);
      ctx.moveTo(12, 5);
      ctx.lineTo(13.5, 9);
      ctx.lineTo(15, 5);
      ctx.fill();
    }

    // Piercing golden-amber eye
    if (isSleep) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(5.5, -3.5, 3, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(6, -4, 3.6, 3, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(7, -4, 1.5, 0, Math.PI * 2);
      ctx.fill();
      // White glint
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(5.2, -5, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp whiskers
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(13, 3);
    ctx.lineTo(23, 1);
    ctx.moveTo(13, 5.5);
    ctx.lineTo(22, 6.5);
    ctx.stroke();

    if (a.isBoss) this.drawRoyalCrown(ctx, -2, -17, 0.98);
    ctx.restore();
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, engine: JungleYatraEngine): void {
    const p = engine.player;
    const ink = '#1c120b';
    const isRunning = p.onGround && Math.abs(p.vx) > 22;
    const isDashing = p.dashTimer > 0 || p.diceBoostTimer > 0 || p.pounceTimer > 0;
    const isSwinging = Boolean(p.vineSwing);
    const runPhase = isRunning ? p.runCycle : 0;
    const bob = isRunning ? Math.abs(Math.sin(runPhase)) * 3.5 : p.onGround ? Math.sin(engine.time * 3.2) * 1.2 : 0;
    const lean = isDashing ? 0.28 : isRunning ? 0.14 : isSwinging ? -0.18 : 0;

    ctx.save();

    // Flowing saffron scarf trail (world-space) with dark outline + golden zari border
    if (p.scarf.length > 1) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(p.scarf[0].x, p.scarf[0].y);
      for (let i = 1; i < p.scarf.length; i++) {
        ctx.lineTo(p.scarf[i].x, p.scarf[i].y);
      }
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 12;
      ctx.stroke();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 8.5;
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }

    // Invulnerability flicker
    if (p.invulnTimer > 0 && !isDashing && !p.ladderActive) {
      if (Math.floor(engine.time * 16) % 2 === 0) ctx.globalAlpha = 0.55;
    }

    ctx.translate(p.x, p.y);

    // Grounded soft shadow
    if (p.y <= 4) {
      const sScale = Math.max(0.35, 1 + p.y / 280);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 21 * sScale, 6.2 * sScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.scale(p.facing * p.squashX, p.squashY * (p.crouching ? 0.72 : 1));
    ctx.rotate(lean);
    ctx.translate(0, -bob);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Dash / Dice Boost golden wind streaks behind hero
    if (isDashing) {
      ctx.save();
      ctx.strokeStyle = p.pounceTimer > 0 ? '#fdba74' : p.diceBoostTimer > 0 ? '#fde047' : '#bae6fd';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-22, -48);
      ctx.lineTo(18, -42);
      ctx.moveTo(-28, -32);
      ctx.lineTo(28, -28);
      ctx.moveTo(-20, -16);
      ctx.lineTo(16, -16);
      ctx.stroke();
      ctx.restore();
    }

    // Leg swing angles
    const farLeg = isRunning ? -Math.sin(runPhase) * 0.62 : !p.onGround ? -0.45 : -0.06;
    const nearLeg = isRunning ? Math.sin(runPhase) * 0.65 : !p.onGround ? 0.52 : 0.08;
    const farArm = isRunning ? Math.sin(runPhase) * 0.55 : isSwinging ? -2.6 : 0.15;
    const nearArm = isRunning ? -Math.sin(runPhase) * 0.55 : isSwinging ? -2.35 : -0.1;

    // 1) Far arm (behind torso)
    ctx.save();
    ctx.translate(4, -39);
    ctx.rotate(farArm);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 8.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(4, 15);
    ctx.stroke();
    ctx.strokeStyle = '#0d5c56';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#c47b47';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(4, 16, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 2) Leather traveler pack + rolled bamboo mat on back
    ctx.save();
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-20, -44, 14, 21, 5);
    ctx.fill();
    ctx.stroke();
    // Pocket flap + brass buckle
    ctx.fillStyle = '#a16207';
    ctx.beginPath();
    ctx.roundRect(-19, -37, 12, 9, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-14.5, -31.5, 3, 3.5);
    // Rolled emerald mat peeking on top of pack
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.ellipse(-13, -46, 6.5, 3.8, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 3) Articulated legs (dhoti folds + brown leather sandals!)
    const drawLeg = (hipX: number, rot: number, shade: string, footShade: string) => {
      ctx.save();
      ctx.translate(hipX, -22);
      ctx.rotate(rot);
      // Dhoti thigh + calf
      ctx.fillStyle = shade;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-5.5, 0);
      ctx.quadraticCurveTo(-7, 10, -4, 17);
      ctx.lineTo(5, 17);
      ctx.quadraticCurveTo(7.5, 8, 5.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Bare ankle
      ctx.fillStyle = '#d48a54';
      ctx.fillRect(-2.8, 16, 5.6, 4);
      // Leather sandal/shoe
      ctx.fillStyle = footShade;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-4.5, 19, 13, 5.5, [2, 5, 2, 2]);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    drawLeg(-3, farLeg, '#e6d8b8', '#5c2d12');
    drawLeg(3, nearLeg, '#fff7e0', '#7c3f18');

    // 4) Kurta Torso (teal gradient, flared hem, saffron waist sash, diagonal strap)
    const kurtaGrad = ctx.createLinearGradient(-10, -45, 12, -16);
    kurtaGrad.addColorStop(0, '#14b8a6');
    kurtaGrad.addColorStop(0.55, '#0f766e');
    kurtaGrad.addColorStop(1, '#115e59');
    ctx.fillStyle = kurtaGrad;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-10, -44);
    ctx.lineTo(10, -44);
    ctx.lineTo(12.5, -18);
    ctx.quadraticCurveTo(0, -14, -12.5, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold embroidered kurta hem & neckline collar
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-11, -19.5);
    ctx.quadraticCurveTo(0, -16, 11, -19.5);
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.moveTo(-3, -44);
    ctx.lineTo(4, -44);
    ctx.lineTo(2, -37);
    ctx.lineTo(0, -37);
    ctx.closePath();
    ctx.fill();

    // Diagonal leather satchel strap across chest
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-9, -42);
    ctx.lineTo(9, -24);
    ctx.stroke();

    // Saffron waist sash + brass buckle
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-11.5, -26, 23, 5.8, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(0.5, -25.2, 4.5, 4.2);

    // 5) Sculpted Hero Head (warm skin shading, ear, tousled wavy hair, crimson headband + tails)
    ctx.save();
    ctx.translate(1, -55);
    // Tiny fluttering headband knot tails behind head
    const tailWave = Math.sin(engine.time * 12) * 3.5;
    ctx.strokeStyle = '#9f1239';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-11, -4);
    ctx.quadraticCurveTo(-20, -6 + tailWave, -26, -1 + tailWave);
    ctx.stroke();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Skin head
    const faceGrad = ctx.createRadialGradient(4, -3, 2, 0, 0, 14);
    faceGrad.addColorStop(0, '#f2b885');
    faceGrad.addColorStop(0.75, '#d9915b');
    faceGrad.addColorStop(1, '#b86f3f');
    ctx.fillStyle = faceGrad;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 12.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Side ear
    ctx.fillStyle = '#d48a54';
    ctx.beginPath();
    ctx.arc(-8.5, 1.5, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tousled wavy dark adventurer hair sweeping back!
    ctx.fillStyle = '#1c1917';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -2);
    ctx.quadraticCurveTo(-16, -10, -8, -14);
    ctx.quadraticCurveTo(-2, -18, 5, -15);
    ctx.quadraticCurveTo(13, -15, 13, -6);
    ctx.lineTo(10, -5);
    ctx.quadraticCurveTo(4, -9, -4, -7);
    ctx.lineTo(-10, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crimson hero headband with gold trim
    ctx.fillStyle = '#e11d48';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-12.5, -7.8, 25, 4.8, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(6.5, -5.4, 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Determined eyebrow, expressive bright eye, rosy cheek, nose & grin
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(5.8, 0, 3.5, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(6.8, 0.2, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(7.3, -1, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Brow
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(2.8, -4.4);
    ctx.lineTo(9.2, -3.5);
    ctx.stroke();

    // Subtle rosy cheek
    ctx.fillStyle = 'rgba(244, 63, 94, 0.34)';
    ctx.beginPath();
    ctx.ellipse(2.6, 4.5, 3, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Small nose + confident smile
    ctx.strokeStyle = '#9a5832';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(10.5, 1.2);
    ctx.lineTo(12, 3);
    ctx.lineTo(10, 3.6);
    ctx.stroke();
    ctx.strokeStyle = '#5c2d12';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(6.5, 5.2, 3.2, 0.15, Math.PI * 0.85);
    ctx.stroke();
    ctx.restore();

    // 6) Near arm + Active Tool Pose (Bansuri Flute, Gulli Slingshot, Vine Grip!)
    if (p.flutePoseTimer > 0) {
      ctx.save();
      ctx.translate(2, -41);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 8.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(11, -7);
      ctx.stroke();
      ctx.strokeStyle = '#14b8a6';
      ctx.lineWidth = 4.6;
      ctx.stroke();
      // Golden Bamboo Bansuri flute
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(8, -10);
      ctx.lineTo(31, -7);
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3.8;
      ctx.stroke();
      ctx.restore();
    } else if (p.gulliPoseTimer > 0) {
      ctx.save();
      ctx.translate(3, -38);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 8.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(14, -3);
      ctx.stroke();
      ctx.strokeStyle = '#14b8a6';
      ctx.lineWidth = 4.6;
      ctx.stroke();
      // Y-shaped wooden Gulli slingshot
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(15, 2);
      ctx.lineTo(17, -6);
      ctx.lineTo(13, -12);
      ctx.moveTo(17, -6);
      ctx.lineTo(22, -12);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(-3, -39);
      ctx.rotate(nearArm);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(4, 15);
      ctx.stroke();
      ctx.strokeStyle = '#14b8a6';
      ctx.lineWidth = 5.2;
      ctx.stroke();
      // Hand
      ctx.fillStyle = '#e6a874';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(4, 16, 4.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    // Kavach Shield rotating golden lotus-mandala aura
    if (p.shieldTimer > 0) {
      const pulse = 38 + Math.sin(engine.time * 9) * 3.5;
      ctx.save();
      ctx.translate(p.x, p.y - 32);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
      ctx.beginPath();
      ctx.arc(0, 0, pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.92)';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.rotate(engine.time * 1.4);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const ang = (Math.PI * 2 * i) / 8;
        ctx.beginPath();
        ctx.ellipse(Math.cos(ang) * (pulse - 5), Math.sin(ang) * (pulse - 5), 6, 3, ang, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Subtle absorbed Beast Spirit wisp aura + tiger pounce slash!
    if (p.beastPower || p.pounceTimer > 0) {
      const kind = p.beastPower?.kind ?? 'tiger';
      const meta = BEAST_POWERS[kind];
      ctx.save();
      ctx.strokeStyle = meta.accent;
      ctx.globalAlpha = p.pounceTimer > 0 ? 0.95 : 0.48;
      ctx.lineWidth = p.pounceTimer > 0 ? 5 : 2.5;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - 2, 26 + Math.sin(engine.time * 6) * 3, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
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
