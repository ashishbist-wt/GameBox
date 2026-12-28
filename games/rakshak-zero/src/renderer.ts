import { VIEW_H, VIEW_W, WATER_Y } from './level';
import type {
  BossPart,
  Bullet,
  Capsule,
  Enemy,
  GameSnapshot,
  Platform,
  Player,
} from './types';

export class CommandoRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
    this.resize();
  }

  resize(): void {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.floor(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * this.dpr));
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
  }

  render(snap: GameSnapshot): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    ctx.fillStyle = '#070314';
    ctx.fillRect(0, 0, this.width, this.height);

    const scale = Math.min(this.width / VIEW_W, this.height / VIEW_H);
    const drawW = VIEW_W * scale;
    const drawH = VIEW_H * scale;
    const offsetX = Math.floor((this.width - drawW) / 2);
    const offsetY = Math.floor((this.height - drawH) / 2);

    ctx.save();
    ctx.beginPath();
    ctx.rect(offsetX, offsetY, drawW, drawH);
    ctx.clip();
    ctx.translate(offsetX + snap.shakeX * scale, offsetY + snap.shakeY * scale);
    ctx.scale(scale, scale);

    // 1. Synthwave Solar-Neon Dusk Skyline
    this.drawSkyAndParallax(ctx, snap);

    // 2. World space layer
    ctx.save();
    ctx.translate(-Math.floor(snap.camX), 0);

    // Holographic plasma cascades
    this.drawWaterfalls(ctx, snap);

    // Neon-lit silhouette palms
    for (const palm of snap.palms) {
      if (palm.x < snap.camX - 100 || palm.x > snap.camX + VIEW_W + 100) continue;
      this.drawPalm(ctx, palm.x, palm.y, palm.scale, palm.flip, snap.time);
    }

    // Cyber skyway platforms
    for (const plat of snap.platforms) {
      if (plat.x + plat.w < snap.camX - 40 || plat.x > snap.camX + VIEW_W + 40) continue;
      this.drawPlatform(ctx, plat);
    }

    // Plasma-tethered collapsing skybridge
    this.drawBridge(ctx, snap);

    // Orbital Citadel Boss Gate
    this.drawFortressWall(ctx, snap);

    // Electrified coolant river
    this.drawWater(ctx, snap);

    // Glowing weapon capsules
    for (const c of snap.capsules) this.drawCapsule(ctx, c, snap.time);

    // Cyber drone enemies & hover pods
    for (const e of snap.enemies) {
      if (e.x + e.w < snap.camX - 50 || e.x > snap.camX + VIEW_W + 80) continue;
      this.drawEnemy(ctx, e, snap.time);
    }

    // Rakshak Zero Hero
    if (snap.player.deadTimer <= 0) {
      this.drawPlayer(ctx, snap.player, snap.time);
    }

    // High-contrast plasma projectiles
    for (const b of snap.bullets) this.drawBullet(ctx, b);

    // Sparks, debris & neon explosions
    this.drawParticles(ctx, snap);

    // Floating popups
    for (const ft of snap.floatingTexts) {
      const a = Math.min(1, ft.life / (ft.maxLife * 0.4));
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      ctx.font = `800 ${Math.round(11 * ft.scale)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(7,3,20,0.92)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();

    if (snap.bossActive && snap.bossHpRatio > 0 && snap.phase === 'playing') {
      this.drawBossBar(ctx, snap.bossHpRatio);
    }

    if (snap.bannerTimer > 0 && snap.phase !== 'title') {
      this.drawBanner(ctx, snap.bannerText, snap.bannerTimer);
    }

    if (snap.flashWhite > 0.02) {
      ctx.fillStyle = `rgba(255, 255, 255, ${snap.flashWhite * 0.78})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }

    ctx.restore();
    ctx.restore();
  }

  private drawSkyAndParallax(ctx: CanvasRenderingContext2D, snap: GameSnapshot): void {
    const t = Math.min(1, snap.camX / 3560);
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    if (t > 0.72) {
      sky.addColorStop(0, '#090418');
      sky.addColorStop(0.5, '#2b0b3a');
      sky.addColorStop(0.84, '#5b1349');
      sky.addColorStop(1, '#1e0b2e');
    } else {
      sky.addColorStop(0, '#0d0628');
      sky.addColorStop(0.4, '#361356');
      sky.addColorStop(0.72, '#9d174d');
      sky.addColorStop(0.95, '#f97316');
      sky.addColorStop(1, '#2d123d');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Subtle twinkling stars in upper sky
    ctx.fillStyle = 'rgba(248, 250, 252, 0.7)';
    for (let i = 0; i < 24; i++) {
      const sx = ((i * 113 + 37 - snap.camX * 0.03) % VIEW_W + VIEW_W) % VIEW_W;
      const sy = (i * 41) % 108;
      const sz = i % 3 === 0 ? 1.8 : 1.1;
      ctx.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(snap.time * 1.4 + i));
      ctx.fillRect(sx, sy, sz, sz);
    }
    ctx.globalAlpha = 1;

    // Iconic striped retro synthwave sunset sun
    const sunX = 468 - snap.camX * 0.035;
    const sunY = 126;
    const sunR = 52;
    const sg = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 128);
    sg.addColorStop(0, t > 0.72 ? 'rgba(244, 114, 182, 0.7)' : 'rgba(253, 224, 71, 0.65)');
    sg.addColorStop(0.45, 'rgba(236, 72, 153, 0.25)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.save();
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.clip();
    const discGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    if (t > 0.72) {
      discGrad.addColorStop(0, '#f472b6');
      discGrad.addColorStop(1, '#7c3aed');
    } else {
      discGrad.addColorStop(0, '#fef08a');
      discGrad.addColorStop(0.55, '#fb923c');
      discGrad.addColorStop(1, '#ec4899');
    }
    ctx.fillStyle = discGrad;
    ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
    // Horizontal synthwave sun scan cutouts
    ctx.fillStyle = t > 0.72 ? '#2b0b3a' : '#6c164f';
    for (let i = 0; i < 6; i++) {
      const sy = sunY + 4 + i * 8;
      ctx.fillRect(sunX - sunR, sy, sunR * 2, 1.5 + i * 0.6);
    }
    ctx.restore();

    // Distant futuristic city skyline (parallax 0.16)
    const farOff = (snap.camX * 0.16) % 240;
    for (let bx = -240; bx <= VIEW_W + 240; bx += 40) {
      const idx = Math.abs(Math.floor((bx + 240) / 40));
      const bh = 72 + ((idx * 37) % 88);
      const px = bx - farOff;
      ctx.fillStyle = t > 0.72 ? '#160829' : '#24103e';
      ctx.fillRect(px, 240 - bh, 36, bh + 120);
      if (idx % 3 === 0) {
        // Spire beacon
        ctx.fillStyle = idx % 2 === 0 ? '#22d3ee' : '#f472b6';
        ctx.fillRect(px + 17, 240 - bh - 18, 2, 18);
        ctx.fillRect(px + 16, 240 - bh - 20, 4, 3);
      }
    }

    // Mid-ground cyber towers with neon window strips (parallax 0.3)
    const midOff = (snap.camX * 0.3) % 180;
    for (let bx = -180; bx <= VIEW_W + 200; bx += 60) {
      const idx = Math.abs(Math.floor((bx + 180) / 60));
      const bh = 55 + ((idx * 53) % 72);
      const px = bx - midOff;
      ctx.fillStyle = '#140c29';
      ctx.fillRect(px, 265 - bh, 50, bh + 100);
      ctx.fillStyle = idx % 2 === 0 ? 'rgba(34, 211, 238, 0.32)' : 'rgba(244, 114, 182, 0.28)';
      ctx.fillRect(px, 265 - bh, 50, 2);
      for (let wy = 265 - bh + 10; wy < 252; wy += 12) {
        ctx.fillRect(px + 8, wy, 10, 3);
        ctx.fillRect(px + 26, wy, 14, 3);
      }
    }

    // Glowing horizon neon haze
    const haze = ctx.createLinearGradient(0, 200, 0, 315);
    haze.addColorStop(0, 'rgba(34, 211, 238, 0)');
    haze.addColorStop(1, t > 0.72 ? 'rgba(244, 114, 182, 0.16)' : 'rgba(34, 211, 238, 0.16)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 200, VIEW_W, 115);
  }

  private drawWaterfalls(ctx: CanvasRenderingContext2D, snap: GameSnapshot): void {
    for (const wf of snap.waterfalls) {
      if (wf.x + wf.w < snap.camX - 40 || wf.x > snap.camX + VIEW_W + 40) continue;
      const wg = ctx.createLinearGradient(wf.x, 0, wf.x + wf.w, 0);
      wg.addColorStop(0, 'rgba(168, 85, 247, 0.14)');
      wg.addColorStop(0.5, 'rgba(34, 211, 238, 0.38)');
      wg.addColorStop(1, 'rgba(168, 85, 247, 0.14)');
      ctx.fillStyle = wg;
      ctx.fillRect(wf.x, wf.topY, wf.w, WATER_Y - wf.topY + 12);

      ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
      for (let i = 0; i < 6; i++) {
        const sx = wf.x + 6 + (i * (wf.w - 14)) / 5;
        const sy = wf.topY + (((snap.time * 185 + i * 48) % (WATER_Y - wf.topY)));
        ctx.fillRect(sx, sy, 2.5, 26);
      }

      ctx.fillStyle = 'rgba(34, 211, 238, 0.42)';
      ctx.beginPath();
      ctx.ellipse(wf.x + wf.w / 2, WATER_Y + 2, wf.w * 0.68, 8 + Math.sin(snap.time * 10) * 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawPalm(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, flip: boolean, time: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -scale : scale, scale);
    const sway = Math.sin(time * 1.6 + x * 0.03) * 4;

    // Retro-wave silhouette palm with neon magenta rim highlight
    ctx.strokeStyle = '#140826';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-12, -55, 8 + sway, -112);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(244, 114, 182, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.translate(8 + sway, -112);
    const angles = [-2.6, -2.0, -1.2, -0.4, 0.25, 0.8];
    for (const a of angles) {
      ctx.save();
      ctx.rotate(a + Math.sin(time * 2 + a) * 0.04);
      ctx.fillStyle = a < -1 ? '#1e1b4b' : '#311042';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(22, -14, 48, 4);
      ctx.quadraticCurveTo(22, 2, 0, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.42)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawPlatform(ctx: CanvasRenderingContext2D, p: Platform): void {
    if (p.kind === 'ground') {
      const deck = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      deck.addColorStop(0, '#1e1b4b');
      deck.addColorStop(0.24, '#11102a');
      deck.addColorStop(1, '#070414');
      ctx.fillStyle = deck;
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Glowing cyan highway top rail
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(p.x, p.y, p.w, 3);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.24)';
      ctx.fillRect(p.x, p.y + 3, p.w, 5);

      // Diagonal cyber grid markings
      ctx.fillStyle = 'rgba(168, 85, 247, 0.16)';
      for (let bx = p.x + 12; bx < p.x + p.w - 16; bx += 36) {
        ctx.fillRect(bx, p.y + 18, 22, 4);
        ctx.fillRect(bx + 12, p.y + 32, 16, 4);
      }
    } else if (p.kind === 'wood') {
      // Sleek amber-lit rooftop catwalk
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(p.x, p.y, p.w, 3);
      ctx.fillStyle = '#312e81';
      for (let x = p.x + 14; x < p.x + p.w - 4; x += 22) {
        ctx.fillRect(x, p.y + 5, 6, 4);
      }
    } else if (p.kind === 'rock') {
      // Magenta-rimmed hover ledge
      ctx.fillStyle = '#1f163b';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(p.x, p.y, p.w, 3);
      ctx.fillStyle = '#0f0a21';
      ctx.fillRect(p.x, p.y + 7, p.w, p.h - 7);
    } else {
      // Chrome steel gantry with cyan LEDs
      ctx.fillStyle = '#334155';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#67e8f9';
      ctx.fillRect(p.x, p.y, p.w, 3);
      ctx.fillStyle = '#0f172a';
      for (let x = p.x + 8; x < p.x + p.w - 4; x += 18) {
        ctx.fillRect(x, p.y + 5, 4, 4);
      }
    }
  }

  private drawBridge(ctx: CanvasRenderingContext2D, snap: GameSnapshot): void {
    for (const seg of snap.bridge) {
      if (seg.state === 'exploded') continue;
      if (seg.x + seg.w < snap.camX - 40 || seg.x > snap.camX + VIEW_W + 40) continue;

      const shake = seg.state === 'shaking' ? (Math.random() - 0.5) * 4 : 0;
      const sx = seg.x;
      const sy = seg.y + shake;

      // Glowing plasma suspension arcs
      ctx.strokeStyle = seg.state === 'shaking' ? '#f43f5e' : 'rgba(34, 211, 238, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, sy - 22);
      ctx.lineTo(sx + seg.w, sy - 22);
      ctx.lineTo(sx + seg.w, sy);
      ctx.stroke();

      // Chrome deck segments flashing neon magenta/gold right before collapse
      ctx.fillStyle = seg.state === 'shaking' ? (Math.sin(snap.time * 40) > 0 ? '#f43f5e' : '#fde047') : '#1e1b4b';
      ctx.fillRect(sx, sy, seg.w - 2, 12);
      ctx.fillStyle = seg.state === 'shaking' ? '#ffffff' : '#22d3ee';
      ctx.fillRect(sx, sy, seg.w - 2, 3);
      ctx.fillStyle = '#f472b6';
      for (let px = sx + 10; px < sx + seg.w - 8; px += 18) {
        ctx.fillRect(px, sy + 6, 8, 3);
      }
    }
  }

  private drawWater(ctx: CanvasRenderingContext2D, snap: GameSnapshot): void {
    for (const wz of snap.waterZones) {
      if (wz.x + wz.w < snap.camX - 40 || wz.x > snap.camX + VIEW_W + 40) continue;
      const wg = ctx.createLinearGradient(0, WATER_Y, 0, VIEW_H);
      wg.addColorStop(0, 'rgba(34, 211, 238, 0.72)');
      wg.addColorStop(0.45, 'rgba(126, 34, 206, 0.86)');
      wg.addColorStop(1, 'rgba(15, 7, 36, 0.98)');
      ctx.fillStyle = wg;
      ctx.fillRect(wz.x, WATER_Y, wz.w, VIEW_H - WATER_Y + 4);

      ctx.strokeStyle = 'rgba(240, 249, 255, 0.82)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = wz.x; x <= wz.x + wz.w; x += 12) {
        const wy = WATER_Y + Math.sin(x * 0.08 + snap.time * 6) * 2.5;
        if (x === wz.x) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
  }

  private drawFortressWall(ctx: CanvasRenderingContext2D, snap: GameSnapshot): void {
    const wx = snap.bossWallX;
    if (wx > snap.camX + VIEW_W + 100) return;

    // Towering Obsidian Orbital Citadel Gate
    const wallGrad = ctx.createLinearGradient(wx, 0, wx + 135, 0);
    wallGrad.addColorStop(0, '#312e81');
    wallGrad.addColorStop(0.28, '#1e1b4b');
    wallGrad.addColorStop(1, '#090517');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(wx, 0, 140, 304);

    // Electric magenta rim trim
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(wx, 0, 3, 300);

    ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.lineWidth = 1.5;
    for (let y = 40; y < 300; y += 52) {
      ctx.beginPath();
      ctx.moveTo(wx, y);
      ctx.lineTo(wx + 140, y);
      ctx.stroke();
    }

    // Hazard strip
    ctx.fillStyle = '#fde047';
    ctx.fillRect(wx, 292, 140, 8);
    ctx.fillStyle = '#090517';
    for (let sx = wx; sx < wx + 140; sx += 16) {
      ctx.fillRect(sx, 292, 8, 8);
    }

    for (const part of snap.bossParts) {
      this.drawBossPart(ctx, part, snap.time);
    }
  }

  private drawBossPart(ctx: CanvasRenderingContext2D, part: BossPart, time: number): void {
    if (!part.alive) {
      ctx.fillStyle = '#090517';
      ctx.fillRect(part.x + 6, part.y + 2, part.w - 10, part.h - 4);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(part.x + 6, part.y + 2, part.w - 10, part.h - 4);
      return;
    }

    const hit = part.flashTimer > 0;
    if (part.id === 'core') {
      const pulse = 0.7 + 0.3 * Math.sin(time * 12);
      ctx.save();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(part.x, part.y - 6, part.w + 8, part.h + 12);

      // Rotating Quantum Core energy ring
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 20 * pulse;
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(part.x + 12, part.y + part.h / 2, 18, 28, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.shadowColor = '#f472b6';
      ctx.fillStyle = hit ? '#ffffff' : `rgba(244, 63, 94, ${0.85 + pulse * 0.15})`;
      ctx.beginPath();
      ctx.ellipse(part.x + 12, part.y + part.h / 2, 13, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hit ? '#fde047' : '#e0f2fe';
      ctx.beginPath();
      ctx.ellipse(part.x + 10, part.y + part.h / 2, 6, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (part.id === 'sniperHatch') {
      ctx.fillStyle = hit ? '#ffffff' : '#1e1b4b';
      ctx.fillRect(part.x, part.y, part.w, part.h);
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 2;
      ctx.strokeRect(part.x, part.y, part.w, part.h);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(part.x + 6, part.y + 10, 12, 10);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(part.x - 10, part.y + 15, 16, 4);
    } else {
      ctx.fillStyle = hit ? '#ffffff' : '#334155';
      ctx.fillRect(part.x + 10, part.y, part.w - 6, part.h);
      ctx.fillStyle = hit ? '#fde047' : '#a855f7';
      ctx.beginPath();
      ctx.arc(part.x + 18, part.y + part.h / 2, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(part.x - 10, part.y + part.h / 2 - 4, 22, 8);
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, p: Player, time: number): void {
    if (p.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0) return;

    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;

    ctx.save();
    if (p.barrierTimer > 0) {
      ctx.save();
      ctx.strokeStyle = Math.sin(time * 20) > 0 ? '#22d3ee' : '#f472b6';
      ctx.lineWidth = 2.5;
      ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
      ctx.beginPath();
      ctx.arc(cx, cy, 25 + Math.sin(time * 12) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (p.jumping) {
      // Sleek cyber-flip spin!
      ctx.translate(cx, cy);
      ctx.rotate(p.spinAngle);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-7, -7, 14, 14);
      ctx.fillStyle = '#0891b2';
      ctx.fillRect(-6, -4, 12, 8);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-4, -9, 10, 3);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(0, -2, 14, 4);
      ctx.restore();
      return;
    }

    ctx.translate(cx, p.y + p.h);

    if (p.crouching) {
      ctx.scale(p.facing, 1);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-16, -9, 18, 7);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-4, -14, 14, 9);
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(0, -14, 10, 4);
      ctx.fillStyle = '#e5b890';
      ctx.fillRect(4, -22, 10, 9);
      // Glowing gold cyber-visor & electric magenta scarf!
      ctx.fillStyle = '#fde047';
      ctx.fillRect(8, -19, 7, 3);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(3, -22, 12, 3);
      ctx.fillRect(-7 + Math.sin(p.headbandPhase) * 2, -21, 11, 3);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(10, -13, 15, 4);
      if (p.muzzleTimer > 0) this.drawMuzzleFlash(ctx, 26, -11);
      ctx.restore();
      return;
    }

    // Standing / Running — Rakshak Zero (White & Teal jacket, Gold visor, Magenta scarf!)
    ctx.scale(p.facing, 1);
    const legSwing = Math.sin(p.runCycle) * 7;

    if (!p.onWater) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-5 + legSwing * 0.5, -16, 6, 16);
      ctx.fillRect(-2 - legSwing * 0.5, -16, 6, 16);
      ctx.fillStyle = '#22d3ee'; // neon boot trim
      ctx.fillRect(-5 + legSwing * 0.5, -4, 8, 4);
      ctx.fillRect(-2 - legSwing * 0.5, -4, 8, 4);
    }

    // White & teal cyber-jacket torso
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-6, -29, 13, 14);
    ctx.fillStyle = '#0891b2';
    ctx.fillRect(-6, -24, 13, 6);
    ctx.fillStyle = '#f472b6'; // diagonal harness
    ctx.fillRect(-5, -29, 3, 13);

    // Head + Gold Cyber-Visor + Electric Magenta Scarf!
    ctx.fillStyle = '#e5b890';
    ctx.fillRect(-5, -39, 11, 10);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-6, -40, 12, 4);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(0, -35, 7, 3);
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(-6, -32, 13, 3);

    const wave = Math.sin(p.headbandPhase) * 3.5;
    ctx.beginPath();
    ctx.moveTo(-6, -31);
    ctx.lineTo(-19, -29 + wave);
    ctx.lineTo(-16, -24 + wave);
    ctx.lineTo(-6, -28);
    ctx.fill();

    // Chrome pulse-rifle rotated to exact 8-way aim angle!
    const localAimX = p.aimX * p.facing;
    const gunAngle = Math.atan2(p.aimY, localAimX);
    ctx.save();
    ctx.translate(2, -23);
    ctx.rotate(gunAngle);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-1, -2.5, 8, 5);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(4, -2, 16, 4);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(10, -2.5, 6, 5);
    if (p.muzzleTimer > 0) this.drawMuzzleFlash(ctx, 22, 0);
    ctx.restore();

    ctx.restore();
  }

  private drawMuzzleFlash(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
    const hit = e.flashTimer > 0;
    const cx = e.x + e.w / 2;
    const cy = e.y + e.h / 2;

    ctx.save();
    if (e.kind === 'pod') {
      // Sleek hovering weapon drone
      const wing = Math.sin(time * 18) * 5;
      ctx.fillStyle = hit ? '#ffffff' : '#64748b';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - 17, cy - 8 + wing);
      ctx.lineTo(cx - 8, cy + 4);
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 17, cy - 8 + wing);
      ctx.lineTo(cx + 8, cy + 4);
      ctx.fill();

      ctx.fillStyle = hit ? '#ffffff' : '#ec4899';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 11, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.font = '800 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(e.dropCapsule === 'RAPID' ? 'R' : (e.dropCapsule ?? '★'), cx, cy + 0.5);
      ctx.restore();
      return;
    }

    if (e.kind === 'turret' || e.kind === 'wallGun') {
      ctx.fillStyle = hit ? '#ffffff' : '#1e1b4b';
      ctx.fillRect(e.x, e.y + 8, e.w, e.h - 8);
      ctx.fillStyle = hit ? '#fde047' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(cx, cy + 1, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy + 1);
      ctx.rotate(e.kind === 'wallGun' ? Math.PI : e.angle);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(2, -2.5, 13, 5);
      ctx.restore();
      ctx.restore();
      return;
    }

    // Chrome-and-Crimson Cyber Drone Troopers & Snipers
    ctx.translate(cx, e.y + e.h);
    ctx.scale(e.facing, 1);
    const swing = e.kind === 'runner' ? Math.sin(e.anim * 2) * 6 : 0;

    if (e.kind === 'sniper') {
      ctx.fillStyle = hit ? '#ffffff' : '#312e81';
      ctx.fillRect(-7, -14, 14, 14);
      ctx.fillStyle = hit ? '#ffffff' : '#f43f5e';
      ctx.fillRect(-6, -24, 12, 11);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-4, -31, 10, 8);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(1, -28, 6, 3);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(4, -20, 14, 3.5);
    } else {
      ctx.fillStyle = hit ? '#ffffff' : '#1e293b';
      ctx.fillRect(-4 + swing * 0.5, -14, 5, 14);
      ctx.fillRect(-1 - swing * 0.5, -14, 5, 14);
      ctx.fillStyle = hit ? '#ffffff' : '#be123c';
      ctx.fillRect(-5, -26, 11, 13);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-4, -34, 9, 8);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(0, -31, 6, 2.5);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(3, -21, 11, 3);
    }
    ctx.restore();
  }

  private drawCapsule(ctx: CanvasRenderingContext2D, c: Capsule, time: number): void {
    const bob = Math.sin(c.bob) * 2.5;
    const x = c.x;
    const y = c.y + bob;
    const colors: Record<Capsule['kind'], string> = {
      M: '#f59e0b',
      S: '#f43f5e',
      L: '#22d3ee',
      F: '#fb923c',
      RAPID: '#a855f7',
      B: '#38bdf8',
    };
    const col = colors[c.kind];
    ctx.save();
    ctx.shadowColor = col;
    ctx.shadowBlur = 12 + Math.sin(time * 12) * 4;
    ctx.fillStyle = '#140c29';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(x - 12, y - 9, 24, 18, 5);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#fef08a';
    ctx.font = '800 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.kind === 'RAPID' ? 'R' : c.kind, x, y + 1);
    ctx.restore();
  }

  private drawBullet(ctx: CanvasRenderingContext2D, b: Bullet): void {
    ctx.save();
    if (!b.fromPlayer) {
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius + 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (b.weapon === 'L') {
      const ang = Math.atan2(b.vy, b.vx);
      ctx.translate(b.x, b.y);
      ctx.rotate(ang);
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(-15, -3.5, 30, 7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-13, -1.6, 26, 3.2);
    } else if (b.weapon === 'S') {
      ctx.shadowColor = '#f472b6';
      ctx.shadowBlur = 9;
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius + 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * 0.52, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.weapon === 'F') {
      ctx.shadowColor = '#fb923c';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = b.weapon === 'M' ? '#fde047' : '#e0f2fe';
      ctx.shadowColor = b.weapon === 'M' ? '#fb923c' : '#22d3ee';
      ctx.shadowBlur = 7;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, snap: GameSnapshot): void {
    for (const p of snap.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.kind === 'fire' || p.kind === 'smoke' || p.kind === 'splash') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (p.kind === 'smoke' ? 1.25 : 1), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'shell') {
        ctx.fillRect(-p.size, -1, p.size * 2, 2);
      } else {
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      }
      ctx.restore();
    }
  }

  private drawBossBar(ctx: CanvasRenderingContext2D, ratio: number): void {
    const bw = 220;
    const bh = 10;
    const bx = (VIEW_W - bw) / 2;
    const by = 44;
    ctx.save();
    ctx.fillStyle = 'rgba(7, 3, 20, 0.72)';
    ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(bx, by, bw, bh);
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, '#22d3ee');
    g.addColorStop(0.5, '#a855f7');
    g.addColorStop(1, '#f43f5e');
    ctx.fillStyle = g;
    ctx.fillRect(bx, by, bw * Math.max(0, Math.min(1, ratio)), bh);
    ctx.font = '800 9px "JetBrains Mono", monospace';
    ctx.fillStyle = '#67e8f9';
    ctx.textAlign = 'center';
    ctx.fillText('ORBITAL CITADEL CORE', VIEW_W / 2, by - 5);
    ctx.restore();
  }

  private drawBanner(ctx: CanvasRenderingContext2D, text: string, timer: number): void {
    const alpha = Math.min(1, timer * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(7, 3, 20, 0.65)';
    ctx.fillRect(0, VIEW_H * 0.36 - 20, VIEW_W, 40);
    ctx.font = '800 22px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(7, 3, 20, 0.94)';
    ctx.lineWidth = 5;
    ctx.strokeText(text, VIEW_W / 2, VIEW_H * 0.36);
    ctx.fillStyle = '#22d3ee';
    ctx.fillText(text, VIEW_W / 2, VIEW_H * 0.36);
    ctx.restore();
  }
}
