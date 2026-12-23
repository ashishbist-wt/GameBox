import { STAGES, ZONES } from './config';
import type { TablaPulseEngine } from './engine';
import { sampleApproachCurve, type DrumGeom } from './layout';
import type { BeatNote, LaneId } from './types';

interface StarSeed {
  x: number;
  y: number;
  r: number;
  twinkleOffset: number;
}

export class TablaRenderer {
  private ctx: CanvasRenderingContext2D;
  private stars: StarSeed[] = [];

  constructor(canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('2D canvas context unavailable');
    this.ctx = context;

    // Deterministic starfield so stars never flicker randomly on resize
    for (let i = 0; i < 90; i++) {
      const a = Math.sin(i * 127.1) * 43758.5453;
      const b = Math.sin(i * 269.5) * 43758.5453;
      const c = Math.sin(i * 419.2) * 43758.5453;
      this.stars.push({
        x: a - Math.floor(a),
        y: (b - Math.floor(b)) * 0.44,
        r: 0.7 + (c - Math.floor(c)) * 1.6,
        twinkleOffset: i * 0.9,
      });
    }
  }

  public render(engine: TablaPulseEngine): void {
    const ctx = this.ctx;
    const L = engine.layout;
    const stage = engine.phase === 'title' ? STAGES[engine.selectedStageIndex] : engine.chart.stage;
    const pal = stage.palette;

    ctx.save();

    // Subtle micro screen shake on heavy bass / Sam / thunder hits
    if (engine.screenShake > 0.1) {
      const sx = (Math.random() - 0.5) * engine.screenShake * 1.5;
      const sy = (Math.random() - 0.5) * engine.screenShake * 1.1;
      ctx.translate(sx, sy);
    }

    // 1. Sky backdrop + horizon glow + stars + celestial orb
    this.drawSky(ctx, engine, pal);

    // 2. Monsoon lightning bolts (Stage 4 & Fever)
    this.drawLightning(ctx, engine);

    // 3. Drifting sky lanterns
    this.drawLanterns(ctx, engine);

    // 4. Layered rooftop city silhouette + glowing windows
    this.drawCityline(ctx, engine, pal);

    // 5. Marigold / fairy lights draped across top
    this.drawStringLights(ctx, engine, pal);

    // 6. Terrace floor, parapet wall with diyas, & ornate carpet
    this.drawTerraceAndCarpet(ctx, engine, pal);

    // 7. Curved luminous tanpura approach tracks
    this.drawApproachTracks(ctx, engine);

    // 8. Incoming beat orbs, chord arcs (rendered behind drums for clean depth)
    const visibleNotes = this.collectVisibleNotes(engine);
    this.drawChordArcs(ctx, engine, visibleNotes);

    // 9. Hand-crafted Bayan (clay/brass bass) & Dayan (wood/brass treble) drums
    this.drawDrum(ctx, engine, L.bayan, engine.bayanBounce, 'bayan');
    this.drawDrum(ctx, engine, L.dayan, engine.dayanBounce, 'dayan');

    // 10. Drum zone hit targets, key badges & converging approach halos
    this.drawZoneTargets(ctx, engine, visibleNotes);

    // 11. Expanding ripples across drum skins
    this.drawRipples(ctx, engine);

    // 12. Travelling note orbs (drawn on top of track & rim edges for crystal readability)
    this.drawNoteOrbs(ctx, engine, visibleNotes);

    // 13. Particles & floating bol popups
    this.drawParticles(ctx, engine);
    this.drawPopups(ctx, engine);

    // 14. Diegetic Tala cycle wheel + timing error indicator + fever rim aura + phase banner
    if (engine.phase !== 'title') {
      this.drawTalaWheel(ctx, engine);
      this.drawTimingMeter(ctx, engine);
      this.drawPhaseBanner(ctx, engine);
    }

    // 15. Golden Fever aura vignette
    if (engine.feverActive) {
      this.drawFeverAura(ctx, engine);
    }

    // 16. Brief lightning flash wash
    if (engine.lightningFlash > 0.02) {
      ctx.fillStyle = `rgba(224, 242, 254, ${engine.lightningFlash * 0.24})`;
      ctx.fillRect(-16, -16, L.w + 32, L.h + 32);
    }

    ctx.restore();
  }

  private drawSky(
    ctx: CanvasRenderingContext2D,
    engine: TablaPulseEngine,
    pal: typeof STAGES[0]['palette'],
  ): void {
    const L = engine.layout;
    const grad = ctx.createLinearGradient(0, 0, 0, L.horizonY + 90);
    grad.addColorStop(0, pal.top);
    grad.addColorStop(0.56, pal.mid);
    grad.addColorStop(1, pal.horizon);
    ctx.fillStyle = grad;
    ctx.fillRect(-20, -20, L.w + 40, L.h + 40);

    // Stars
    if (pal.stars > 0.05) {
      for (const s of this.stars) {
        const twinkle = 0.55 + 0.45 * Math.sin(engine.visualTime * 2.2 + s.twinkleOffset);
        const alpha = pal.stars * twinkle * (1 - s.y * 1.4);
        if (alpha <= 0.03) continue;
        ctx.fillStyle = `rgba(255, 248, 220, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * L.w, s.y * L.h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Warm horizon portal bloom pulsing softly on beat & Sam
    const portalY = L.vanishY;
    const portalR = Math.min(L.w, L.h) * (0.26 + engine.samPulse * 0.05 + engine.beatPulse * 0.02);
    const bloom = ctx.createRadialGradient(L.vanishX, portalY, 8, L.vanishX, portalY, portalR);
    if (engine.feverActive) {
      bloom.addColorStop(0, 'rgba(254, 240, 138, 0.78)');
      bloom.addColorStop(0.45, 'rgba(245, 158, 11, 0.34)');
      bloom.addColorStop(1, 'rgba(245, 158, 11, 0)');
    } else if (pal.lightning) {
      bloom.addColorStop(0, 'rgba(125, 211, 252, 0.56)');
      bloom.addColorStop(0.45, 'rgba(56, 189, 248, 0.22)');
      bloom.addColorStop(1, 'rgba(56, 189, 248, 0)');
    } else {
      bloom.addColorStop(0, `rgba(254, 232, 168, ${0.42 + pal.warmth * 0.26})`);
      bloom.addColorStop(0.48, 'rgba(251, 146, 60, 0.22)');
      bloom.addColorStop(1, 'rgba(251, 146, 60, 0)');
    }
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(L.vanishX, portalY, portalR, 0, Math.PI * 2);
    ctx.fill();

    // Setting sun / moon disc
    const orbR = Math.max(22, Math.min(L.w, L.h) * 0.068) * (1 + engine.samPulse * 0.06);
    ctx.fillStyle = engine.feverActive
      ? '#fef08a'
      : pal.lightning
      ? 'rgba(224, 242, 254, 0.85)'
      : 'rgba(255, 237, 175, 0.88)';
    ctx.beginPath();
    ctx.arc(L.vanishX, portalY, orbR, 0, Math.PI * 2);
    ctx.fill();

    if (pal.lightning) {
      // Storm cloud wisps
      ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
      for (let i = 0; i < 6; i++) {
        const cx = ((i * 260 + engine.visualTime * (12 + i * 3)) % (L.w + 320)) - 160;
        const cy = L.h * (0.08 + (i % 3) * 0.075);
        ctx.beginPath();
        ctx.ellipse(cx, cy, 120 + (i % 2) * 50, 26 + (i % 3) * 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawLightning(ctx: CanvasRenderingContext2D, engine: TablaPulseEngine): void {
    for (const bolt of engine.bolts) {
      const a = Math.max(0, bolt.life / bolt.maxLife);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Outer electric glow
      ctx.strokeStyle = `rgba(56, 189, 248, ${a * 0.7})`;
      ctx.lineWidth = 7 * a;
      ctx.beginPath();
      bolt.points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();

      // Core white bolt
      ctx.strokeStyle = `rgba(240, 249, 255, ${a})`;
      ctx.lineWidth = 2.4 * a;
      ctx.stroke();

      for (const br of bolt.branches) {
        ctx.strokeStyle = `rgba(186, 230, 253, ${a * 0.75})`;
        ctx.lineWidth = 1.6 * a;
        ctx.beginPath();
        br.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawLanterns(ctx: CanvasRenderingContext2D, engine: TablaPulseEngine): void {
    const L = engine.layout;
    const isStorm = engine.chart.stage.palette.lightning && engine.phase !== 'title';
    const countMult = isStorm ? 0.35 : 1;
    const maxLanterns = Math.floor(engine.lanterns.length * countMult);

    for (let i = 0; i < maxLanterns; i++) {
      const lan = engine.lanterns[i];
      const x =
        lan.xRatio * L.w + Math.sin(engine.visualTime * 0.7 + lan.phase) * 18 * lan.scale;
      const y = lan.yRatio * L.h;
      const r = 7 * lan.scale * (1 + engine.beatPulse * 0.08);

      const g = ctx.createRadialGradient(x, y, 1, x, y, r * 3.4);
      g.addColorStop(0, 'rgba(254, 215, 102, 0.7)');
      g.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 3.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.roundRect(x - r * 0.65, y - r * 0.9, r * 1.3, r * 1.65, 3);
      ctx.fill();
    }
  }

  private drawCityline(
    ctx: CanvasRenderingContext2D,
    engine: TablaPulseEngine,
    pal: typeof STAGES[0]['palette'],
  ): void {
    const L = engine.layout;
    const baseY = L.carpetTopY;

    // Far skyline (domes & rooftop silhouettes)
    ctx.fillStyle = pal.cityFar;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    const farCount = 16;
    const fw = L.w / farCount;
    for (let i = 0; i < farCount; i++) {
      const hOff = 26 + ((i * 37) % 48);
      const x0 = i * fw;
      ctx.lineTo(x0, baseY - hOff);
      if (i % 5 === 2) {
        // Subtle Indian dome / minaret silhouette
        ctx.arc(x0 + fw * 0.5, baseY - hOff, fw * 0.34, Math.PI, 0);
      } else {
        ctx.lineTo(x0 + fw, baseY - hOff);
      }
    }
    ctx.lineTo(L.w, baseY);
    ctx.closePath();
    ctx.fill();

    // Near terrace buildings
    ctx.fillStyle = pal.cityNear;
    const nearCount = 12;
    const nw = L.w / nearCount;
    for (let i = 0; i < nearCount; i++) {
      const hOff = 18 + ((i * 53 + 11) % 38);
      const x0 = i * nw;
      ctx.fillRect(x0, baseY - hOff, nw + 1, hOff + 4);

      // Tiny glowing windows reacting to Sam downbeat
      const winAlpha = 0.25 + engine.samPulse * 0.35;
      ctx.fillStyle = pal.lightning
        ? `rgba(186, 230, 253, ${winAlpha * 0.65})`
        : `rgba(253, 224, 71, ${winAlpha})`;
      for (let r = 0; r < 2; r++) {
        if ((i + r) % 2 === 0 && hOff > 28) {
          ctx.fillRect(x0 + nw * 0.28, baseY - hOff + 10 + r * 12, 5, 6);
          ctx.fillRect(x0 + nw * 0.58, baseY - hOff + 10 + r * 12, 5, 6);
        }
      }
      ctx.fillStyle = pal.cityNear;
    }
  }

  private drawStringLights(
    ctx: CanvasRenderingContext2D,
    engine: TablaPulseEngine,
    pal: typeof STAGES[0]['palette'],
  ): void {
    const L = engine.layout;
    const sway = Math.sin(engine.visualTime * 1.1) * 4;
    const yStart = 18;
    const yMid = (L.isCompact ? 58 : 74) + sway;

    ctx.save();
    ctx.strokeStyle = 'rgba(20, 14, 18, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, yStart);
    ctx.quadraticCurveTo(L.w * 0.25, yMid, L.w * 0.5, yStart + 26 + sway * 0.4);
    ctx.quadraticCurveTo(L.w * 0.75, yMid, L.w + 10, yStart);
    ctx.stroke();

    const bulbs = 18;
    for (let i = 1; i < bulbs; i++) {
      const t = i / bulbs;
      let bx: number;
      let by: number;
      if (t <= 0.5) {
        const u = t * 2;
        bx = (1 - u) * (1 - u) * -10 + 2 * (1 - u) * u * (L.w * 0.25) + u * u * (L.w * 0.5);
        by = (1 - u) * (1 - u) * yStart + 2 * (1 - u) * u * yMid + u * u * (yStart + 26 + sway * 0.4);
      } else {
        const u = (t - 0.5) * 2;
        bx = (1 - u) * (1 - u) * (L.w * 0.5) + 2 * (1 - u) * u * (L.w * 0.75) + u * u * (L.w + 10);
        by = (1 - u) * (1 - u) * (yStart + 26 + sway * 0.4) + 2 * (1 - u) * u * yMid + u * u * yStart;
      }

      const pulse = 0.75 + engine.beatPulse * 0.35 + (i % 2 === 0 ? engine.samPulse * 0.3 : 0);
      const r = 4.2 * pulse;
      const g = ctx.createRadialGradient(bx, by + 2, 1, bx, by + 2, r * 3.8);
      g.addColorStop(0, engine.feverActive ? 'rgba(254, 240, 138, 0.9)' : pal.stringLight);
      g.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by + 2, r * 3.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = i % 3 === 0 ? '#fb923c' : pal.stringLight;
      ctx.beginPath();
      ctx.arc(bx, by + 2, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawTerraceAndCarpet(
    ctx: CanvasRenderingContext2D,
    engine: TablaPulseEngine,
    pal: typeof STAGES[0]['palette'],
  ): void {
    const L = engine.layout;
    const topY = L.carpetTopY;

    // Warm dark terrace floor
    const floorGrad = ctx.createLinearGradient(0, topY, 0, L.h);
    floorGrad.addColorStop(0, '#140e16');
    floorGrad.addColorStop(1, '#09070c');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(-10, topY, L.w + 20, L.h - topY + 20);

    // Parapet brass trim line
    ctx.strokeStyle = engine.feverActive ? '#fbbf24' : pal.carpetBorder;
    ctx.globalAlpha = 0.5 + engine.samPulse * 0.35;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, topY);
    ctx.lineTo(L.w, topY);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Small glowing earthen diyas along the parapet edge
    const diyaCount = L.isCompact ? 4 : 6;
    for (let i = 0; i < diyaCount; i++) {
      const ratio = (i + 0.5) / diyaCount;
      // Leave center clear for approach lane vanishing area
      if (Math.abs(ratio - 0.5) < 0.16) continue;
      const dx = ratio * L.w;
      const dy = topY - 2;
      const flicker = 0.8 + 0.2 * Math.sin(engine.visualTime * 11 + i * 2.1);

      const glow = ctx.createRadialGradient(dx, dy - 7, 1, dx, dy - 7, 26 * flicker);
      glow.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
      glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(dx, dy - 7, 26 * flicker, 0, Math.PI * 2);
      ctx.fill();

      // Clay dish
      ctx.fillStyle = '#9a3412';
      ctx.beginPath();
      ctx.ellipse(dx, dy, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      // Flame
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(dx, dy - 13 * flicker);
      ctx.quadraticCurveTo(dx + 4, dy - 4, dx, dy - 2);
      ctx.quadraticCurveTo(dx - 4, dy - 4, dx, dy - 13 * flicker);
      ctx.fill();
    }

    // Ornate perspective woven carpet beneath the tabla jodi
    const topHalf = Math.min(L.w * 0.38, 300);
    const botHalf = Math.min(L.w * 0.56, 560);
    const rugTop = topY + 12;
    const rugBot = L.h + 10;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(L.w * 0.5 - topHalf, rugTop);
    ctx.lineTo(L.w * 0.5 + topHalf, rugTop);
    ctx.lineTo(L.w * 0.5 + botHalf, rugBot);
    ctx.lineTo(L.w * 0.5 - botHalf, rugBot);
    ctx.closePath();

    const rugGrad = ctx.createLinearGradient(0, rugTop, 0, rugBot);
    rugGrad.addColorStop(0, pal.carpetBase);
    rugGrad.addColorStop(1, '#1c0b12');
    ctx.fillStyle = rugGrad;
    ctx.fill();

    ctx.strokeStyle = engine.feverActive ? '#fde047' : pal.carpetBorder;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Inner gold thread motif border
    ctx.beginPath();
    ctx.moveTo(L.w * 0.5 - topHalf * 0.9, rugTop + 10);
    ctx.lineTo(L.w * 0.5 + topHalf * 0.9, rugTop + 10);
    ctx.lineTo(L.w * 0.5 + botHalf * 0.92, rugBot - 10);
    ctx.lineTo(L.w * 0.5 - botHalf * 0.92, rugBot - 10);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  private drawApproachTracks(ctx: CanvasRenderingContext2D, engine: TablaPulseEngine): void {
    const L = engine.layout;

    // Subtle brass horizon gateway ring
    ctx.save();
    ctx.strokeStyle = engine.feverActive
      ? 'rgba(254, 240, 138, 0.65)'
      : `rgba(251, 191, 36, ${0.22 + engine.samPulse * 0.35})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(L.vanishX, L.vanishY, Math.min(L.w * 0.28, 220), 18, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Four graceful curved tanpura strings sweeping to each drum zone
    ([0, 1, 2, 3] as LaneId[]).forEach((lane) => {
      const z = L.zones[lane];
      const meta = ZONES[lane];
      const flash = engine.laneFlash[lane];

      ctx.beginPath();
      ctx.moveTo(z.spawnX, z.spawnY);
      ctx.quadraticCurveTo(z.ctrlX, z.ctrlY, z.x, z.y);

      // Soft outer glow when tapped
      if (flash > 0.05) {
        ctx.strokeStyle = meta.glow;
        ctx.globalAlpha = flash * 0.55;
        ctx.lineWidth = 11 + flash * 8;
        ctx.stroke();
      }

      ctx.globalAlpha = 0.26 + flash * 0.52 + engine.beatPulse * 0.08;
      ctx.strokeStyle = engine.feverActive ? '#fef08a' : meta.color;
      ctx.lineWidth = 2.2 + flash * 2.5;
      ctx.stroke();
    });

    ctx.restore();
  }

  private collectVisibleNotes(engine: TablaPulseEngine): BeatNote[] {
    if (engine.phase === 'title') return [];
    const approach = engine.chart.stage.approachTime;
    const out: BeatNote[] = [];
    for (const n of engine.chart.notes) {
      if (n.state !== 'pending') continue;
      const dt = n.time - engine.songElapsed;
      if (dt > approach) break;
      if (dt >= -0.18) {
        out.push(n);
      }
    }
    return out;
  }

  private drawChordArcs(
    ctx: CanvasRenderingContext2D,
    engine: TablaPulseEngine,
    notes: BeatNote[],
  ): void {
    const approach = engine.chart.stage.approachTime;
    const byChord = new Map<number, BeatNote[]>();
    for (const n of notes) {
      if (n.chordId === null) continue;
      const list = byChord.get(n.chordId);
      if (list) list.push(n);
      else byChord.set(n.chordId, [n]);
    }

    ctx.save();
    for (const pair of byChord.values()) {
      if (pair.length < 2) continue;
      const linearT = 1 - (pair[0].time - engine.songElapsed) / approach;
      if (linearT <= 0.05) continue;
      const p0 = sampleApproachCurve(engine.layout.zones[pair[0].lane], linearT);
      const p1 = sampleApproachCurve(engine.layout.zones[pair[1].lane], linearT);
      const midX = (p0.x + p1.x) * 0.5;
      const midY = (p0.y + p1.y) * 0.5 - 24 * p0.scale;

      ctx.strokeStyle = `rgba(253, 224, 71, ${Math.min(0.9, linearT * 1.1)})`;
      ctx.lineWidth = 3.5 * p0.scale;
      ctx.setLineDash([7 * p0.scale, 5 * p0.scale]);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(midX, midY, p1.x, p1.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawDrum(
    ctx: CanvasRenderingContext2D,
    engine: TablaPulseEngine,
    drum: DrumGeom,
    bounce: number,
    side: 'bayan' | 'dayan',
  ): void {
    const scale = 1 - bounce * 0.042 + engine.samPulse * 0.014;
    const r = drum.radius;
    const tilt = drum.tiltY;
    const fever = engine.feverActive;
    const isBayan = side === 'bayan';

    ctx.save();
    ctx.translate(drum.cx, drum.cy);
    ctx.scale(scale, scale);

    // 1. Ground contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.24, r * 1.16, r * tilt * 1.06, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Quilted velvet cushion ring (chutta)
    const cushionGrad = ctx.createLinearGradient(-r, 0, r, r * 0.4);
    cushionGrad.addColorStop(0, isBayan ? '#7f1d1d' : '#4c1d95');
    cushionGrad.addColorStop(0.5, isBayan ? '#b91c1c' : '#7e22ce');
    cushionGrad.addColorStop(1, isBayan ? '#450a0a' : '#2e1065');
    ctx.fillStyle = cushionGrad;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.14, r * 1.1, r * tilt * 1.02, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 3. Hammered copper/clay shell (Bayan) or Sheesham wood & brass body (Dayan)
    const bodyGrad = ctx.createLinearGradient(-r, 0, r, r * 0.2);
    if (isBayan) {
      bodyGrad.addColorStop(0, '#5a2318');
      bodyGrad.addColorStop(0.28, '#c26b36');
      bodyGrad.addColorStop(0.5, '#f2b880');
      bodyGrad.addColorStop(0.75, '#8c3c1e');
      bodyGrad.addColorStop(1, '#3d160c');
    } else {
      bodyGrad.addColorStop(0, '#422006');
      bodyGrad.addColorStop(0.25, '#a16207');
      bodyGrad.addColorStop(0.52, '#fbbf24');
      bodyGrad.addColorStop(0.78, '#78350f');
      bodyGrad.addColorStop(1, '#291202');
    }
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.09, r * 1.02, r * tilt * 1.02, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4. Outer braided gajra leather rim + gleaming brass ring
    const rimGrad = ctx.createLinearGradient(-r, -r * 0.6, r, r * 0.6);
    if (fever) {
      rimGrad.addColorStop(0, '#fef08a');
      rimGrad.addColorStop(0.5, '#f59e0b');
      rimGrad.addColorStop(1, '#fde047');
    } else if (isBayan) {
      rimGrad.addColorStop(0, '#d97706');
      rimGrad.addColorStop(0.45, '#fde68a');
      rimGrad.addColorStop(1, '#92400e');
    } else {
      rimGrad.addColorStop(0, '#eab308');
      rimGrad.addColorStop(0.45, '#fef9c3');
      rimGrad.addColorStop(1, '#a16207');
    }

    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.0, r * tilt, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle braid notches around outer brass rim
    ctx.save();
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.35)';
    ctx.lineWidth = 2;
    const notches = 28;
    for (let i = 0; i < notches; i++) {
      const ang = (Math.PI * 2 * i) / notches;
      const x1 = Math.cos(ang) * r * 0.91;
      const y1 = Math.sin(ang) * r * tilt * 0.91;
      const x2 = Math.cos(ang) * r * 0.99;
      const y2 = Math.sin(ang) * r * tilt * 0.99;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();

    // 5. Tensioned pale goat-skin pudi membrane
    const skinGrad = ctx.createRadialGradient(-r * 0.14, -r * 0.16, r * 0.08, 0, 0, r * 0.92);
    skinGrad.addColorStop(0, '#fff7e6');
    skinGrad.addColorStop(0.72, '#e8cfa4');
    skinGrad.addColorStop(1, '#b89462');
    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.88, r * tilt * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();

    // Concentric resonant skin crease ring (kinar / maidan border)
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.25)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.71, r * tilt * 0.71, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Active glow overlay when rim or center is hit
    const rimLane: LaneId = isBayan ? 0 : 3;
    const ctrLane: LaneId = isBayan ? 1 : 2;
    const rimFlash = engine.laneFlash[rimLane];
    const ctrFlash = engine.laneFlash[ctrLane];

    if (rimFlash > 0.02) {
      ctx.strokeStyle = ZONES[rimLane].color;
      ctx.globalAlpha = rimFlash * 0.9;
      ctx.lineWidth = 10 + rimFlash * 8;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.82, r * tilt * 0.82, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 6. Iconic dark iron-paste Syahi circle (offset on Bayan, centered on Dayan)
    const sx = drum.syahiX - drum.cx;
    const sy = drum.syahiY - drum.cy;
    const sr = drum.syahiR;

    const syahiGrad = ctx.createRadialGradient(sx - sr * 0.25, sy - sr * 0.25, sr * 0.08, sx, sy, sr);
    syahiGrad.addColorStop(0, '#3f3f46');
    syahiGrad.addColorStop(0.55, '#18181b');
    syahiGrad.addColorStop(1, '#09090b');
    ctx.fillStyle = syahiGrad;
    ctx.beginPath();
    ctx.ellipse(sx, sy, sr, sr * tilt, 0, 0, Math.PI * 2);
    ctx.fill();

    // Syahi rim highlight on hit
    ctx.strokeStyle = ctrFlash > 0.05 ? ZONES[ctrLane].color : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = ctrFlash > 0.05 ? 4.5 + ctrFlash * 5 : 1.5;
    ctx.stroke();

    if (ctrFlash > 0.02) {
      ctx.fillStyle = ZONES[ctrLane].glow;
      ctx.globalAlpha = ctrFlash * 0.48;
      ctx.beginPath();
      ctx.ellipse(sx, sy, sr * 0.92, sr * tilt * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Soft glass-like drum skin specular sheen
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.22, -r * 0.34 * tilt, r * 0.3, r * 0.12, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Subtle brass rim reflection pulse
    if (engine.samPulse > 0.05 || fever) {
      ctx.strokeStyle = fever ? '#fde047' : '#fbbf24';
      ctx.globalAlpha = fever ? 0.55 : engine.samPulse * 0.55;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.04, r * tilt * 1.04, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.restore();

    // Subtle drum caption under the cushion
    ctx.save();
    ctx.font = '700 11px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.58)';
    ctx.fillText(isBayan ? 'BAYAN · BASS' : 'DAYAN · TREBLE', drum.cx, drum.cy + r * tilt + 26);
    ctx.restore();
  }

  private drawZoneTargets(
    ctx: CanvasRenderingContext2D,
    engine: TablaPulseEngine,
    visibleNotes: BeatNote[],
  ): void {
    const approach = engine.chart.stage.approachTime;
    const hover = engine.getHoverLane();

    // Draw converging hit halos for nearest pending notes in each lane
    for (const n of visibleNotes) {
      const dt = n.time - engine.songElapsed;
      if (dt < -0.05 || dt > approach * 0.72) continue;
      const z = engine.layout.zones[n.lane];
      const meta = ZONES[n.lane];
      const norm = Math.max(0, dt / (approach * 0.72));
      const ringR = z.hitR * (0.95 + norm * 1.45);
      const alpha = (1 - norm) * 0.82;

      ctx.save();
      ctx.strokeStyle = n.isSam ? '#fde047' : meta.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = n.isSam ? 4 : 2.6;
      ctx.beginPath();
      ctx.arc(z.x, z.y, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Draw crisp clickable/tappable zone markers + key labels
    ([0, 1, 2, 3] as LaneId[]).forEach((lane) => {
      const z = engine.layout.zones[lane];
      const meta = ZONES[lane];
      const flash = engine.laneFlash[lane];
      const isHover = hover === lane;
      const r = z.hitR * (1 + flash * 0.14 + (isHover ? 0.08 : 0));

      ctx.save();
      ctx.beginPath();
      ctx.arc(z.x, z.y, r, 0, Math.PI * 2);
      ctx.fillStyle =
        flash > 0.05
          ? meta.color
          : isHover
          ? 'rgba(255, 255, 255, 0.22)'
          : 'rgba(15, 12, 20, 0.56)';
      ctx.fill();

      ctx.strokeStyle = engine.feverActive ? '#fef08a' : meta.color;
      ctx.lineWidth = 2.6 + flash * 2.5;
      ctx.stroke();

      // Key letter + bol
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = flash > 0.35 ? '#0f172a' : '#fff7ed';
      ctx.font = `800 ${Math.round(r * 0.68)}px "Space Grotesk", sans-serif`;
      ctx.fillText(meta.key, z.x, z.y - 3);

      ctx.fillStyle = flash > 0.35 ? '#1e293b' : 'rgba(255, 247, 237, 0.78)';
      ctx.font = `700 ${Math.max(8, Math.round(r * 0.31))}px "Space Grotesk", sans-serif`;
      ctx.fillText(meta.bol, z.x, z.y + r * 0.44);
      ctx.restore();
    });
  }

  private drawNoteOrbs(
    ctx: CanvasRenderingContext2D,
    engine: TablaPulseEngine,
    notes: BeatNote[],
  ): void {
    const approach = engine.chart.stage.approachTime;

    // Draw farthest notes first so nearer orbs overlap cleanly
    for (let i = notes.length - 1; i >= 0; i--) {
      const n = notes[i];
      const linearT = 1 - (n.time - engine.songElapsed) / approach;
      if (linearT < 0) continue;

      const z = engine.layout.zones[n.lane];
      const meta = ZONES[n.lane];
      const pos = sampleApproachCurve(z, linearT);
      const r = z.hitR * 0.94 * pos.scale;
      const alpha = Math.min(1, linearT * 2.8);

      ctx.save();
      ctx.globalAlpha = alpha;

      // Soft outer glow halo
      const glowColor = n.isSam
        ? 'rgba(253, 224, 71, 0.9)'
        : engine.feverActive
        ? 'rgba(254, 240, 138, 0.85)'
        : meta.glow;
      const g = ctx.createRadialGradient(pos.x, pos.y, r * 0.2, pos.x, pos.y, r * 1.9);
      g.addColorStop(0, glowColor);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Sam lotus outer brass ring
      if (n.isSam) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = Math.max(1.5, 3 * pos.scale);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, r * 1.24, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Main glowing beat disc
      const discGrad = ctx.createRadialGradient(
        pos.x - r * 0.26,
        pos.y - r * 0.26,
        r * 0.1,
        pos.x,
        pos.y,
        r,
      );
      discGrad.addColorStop(0, '#fffbeb');
      discGrad.addColorStop(0.55, n.isSam ? '#fbbf24' : meta.color);
      discGrad.addColorStop(1, n.isRoll ? '#ffffff' : meta.rimTint);

      ctx.fillStyle = discGrad;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fff7ed';
      ctx.lineWidth = Math.max(1.2, 2.4 * pos.scale);
      ctx.stroke();

      // Crisp inner bol glyph once close enough to read
      if (pos.scale > 0.56) {
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `800 ${Math.round(r * 0.72)}px "Baloo 2", sans-serif`;
        ctx.fillText(n.bolHi, pos.x, pos.y + 1);
      }

      ctx.restore();
    }
  }

  private drawRipples(ctx: CanvasRenderingContext2D, engine: TablaPulseEngine): void {
    for (const r of engine.ripples) {
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = Math.max(0, r.alpha);
      ctx.lineWidth = r.lineWidth;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.radius, r.radius * 0.84, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, engine: TablaPulseEngine): void {
    for (const p of engine.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      if (p.kind === 'petal') {
        ctx.ellipse(p.x, p.y, p.size * 1.4, p.size * 0.7, p.life * 7, 0, Math.PI * 2);
      } else {
        ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * a), 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }
  }

  private drawPopups(ctx: CanvasRenderingContext2D, engine: TablaPulseEngine): void {
    for (const f of engine.popups) {
      const a = Math.max(0, f.life / f.maxLife);
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.4);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.translate(f.x, f.y);
      const pop = f.scale * (1 + (1 - a) * 0.16);
      ctx.scale(pop, pop);

      ctx.font = '800 22px "Baloo 2", sans-serif';
      ctx.strokeStyle = 'rgba(10, 8, 18, 0.82)';
      ctx.lineWidth = 4;
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, 0, 0);

      if (f.sub) {
        ctx.font = '700 10px "Space Grotesk", sans-serif';
        ctx.fillStyle = '#fff7ed';
        ctx.fillText(f.sub, 0, 17);
      }
      ctx.restore();
    }
  }

  private drawTalaWheel(ctx: CanvasRenderingContext2D, engine: TablaPulseEngine): void {
    const w = engine.layout.talaWheel;
    const total = engine.chart.stage.talaBeats;
    const cur = engine.currentBeatInCycle;
    const khali = engine.chart.stage.khaliBeat;
    const ready = !engine.feverActive && engine.pulseCharge >= 100;

    ctx.save();

    // Backdrop medallion
    ctx.fillStyle = 'rgba(10, 10, 22, 0.62)';
    ctx.beginPath();
    ctx.arc(w.cx, w.cy, w.r + 9, 0, Math.PI * 2);
    ctx.fill();

    // Outer Pulse Fever Charge Arc
    const chargeFrac = engine.feverActive ? engine.feverRemaining : engine.pulseCharge / 100;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(w.cx, w.cy, w.r + 6, 0, Math.PI * 2);
    ctx.stroke();

    if (chargeFrac > 0.01) {
      ctx.strokeStyle = ready || engine.feverActive ? '#fde047' : '#38bdf8';
      ctx.lineWidth = ready || engine.feverActive ? 5.5 : 4.5;
      ctx.beginPath();
      ctx.arc(
        w.cx,
        w.cy,
        w.r + 6,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * chargeFrac,
      );
      ctx.stroke();
    }

    // Individual beat beads around the avartan cycle
    for (let i = 0; i < total; i++) {
      const ang = -Math.PI / 2 + (Math.PI * 2 * i) / total;
      const bx = w.cx + Math.cos(ang) * (w.r - 4);
      const by = w.cy + Math.sin(ang) * (w.r - 4);
      const isActive = i === cur;
      const isSam = i === 0;
      const isKhali = i === khali;

      ctx.beginPath();
      ctx.arc(bx, by, isActive ? 4.4 : isSam ? 3.5 : 2.3, 0, Math.PI * 2);
      ctx.fillStyle = isActive
        ? '#fef08a'
        : isSam
        ? '#f59e0b'
        : isKhali
        ? '#94a3b8'
        : 'rgba(255, 247, 237, 0.35)';
      ctx.fill();
    }

    // Center label: BPM or Fever prompt
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (ready) {
      const pulse = 0.78 + 0.22 * Math.sin(engine.visualTime * 10);
      ctx.fillStyle = `rgba(254, 240, 138, ${pulse})`;
      ctx.font = '800 9px "Space Grotesk", sans-serif';
      ctx.fillText('SPACE', w.cx, w.cy - 4);
      ctx.font = '800 10px "Space Grotesk", sans-serif';
      ctx.fillText('2× PULSE', w.cx, w.cy + 7);
    } else if (engine.feverActive) {
      ctx.fillStyle = '#fde047';
      ctx.font = '800 14px "Baloo 2", sans-serif';
      ctx.fillText('2×', w.cx, w.cy - 2);
      ctx.font = '700 8px "Space Grotesk", sans-serif';
      ctx.fillText('FEVER', w.cx, w.cy + 10);
    } else {
      ctx.fillStyle = '#fff7ed';
      ctx.font = '800 14px "Space Grotesk", sans-serif';
      ctx.fillText(String(Math.round(engine.currentBpm)), w.cx, w.cy - 3);
      ctx.fillStyle = 'rgba(253, 230, 138, 0.78)';
      ctx.font = '700 8px "Space Grotesk", sans-serif';
      ctx.fillText('BPM', w.cx, w.cy + 9);
    }

    ctx.restore();
  }

  private drawTimingMeter(ctx: CanvasRenderingContext2D, engine: TablaPulseEngine): void {
    if (engine.lastErrorMs === null) return;
    const L = engine.layout;
    const mx = L.w * 0.5;
    const my = Math.min(L.h - 22, L.bayan.cy + L.bayan.radius * L.bayan.tiltY + 46);
    const halfW = 54;

    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
    ctx.beginPath();
    ctx.roundRect(mx - halfW - 6, my - 5, (halfW + 6) * 2, 10, 5);
    ctx.fill();

    // Perfect zone tick center
    ctx.fillStyle = '#fde047';
    ctx.fillRect(mx - 1.5, my - 6, 3, 12);

    const clamped = Math.max(-162, Math.min(162, engine.lastErrorMs));
    const px = mx + (clamped / 162) * halfW;
    ctx.fillStyle = Math.abs(clamped) <= 58 ? '#fde047' : Math.abs(clamped) <= 108 ? '#38bdf8' : '#fb7185';
    ctx.beginPath();
    ctx.arc(px, my, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawPhaseBanner(ctx: CanvasRenderingContext2D, engine: TablaPulseEngine): void {
    if (engine.phaseBannerTimer <= 0 || !engine.phaseBanner) return;
    const L = engine.layout;
    const a = Math.min(1, engine.phaseBannerTimer * 1.4);
    const cy = L.horizonY - 8;

    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '800 28px "Baloo 2", sans-serif';
    ctx.strokeStyle = 'rgba(9, 7, 18, 0.8)';
    ctx.lineWidth = 6;
    ctx.strokeText(engine.phaseBanner, L.w * 0.5, cy);
    ctx.fillStyle = engine.feverActive ? '#fef08a' : '#fbbf24';
    ctx.fillText(engine.phaseBanner, L.w * 0.5, cy);

    if (engine.phaseBannerSub) {
      ctx.font = '700 12px "Space Grotesk", sans-serif';
      ctx.fillStyle = 'rgba(255, 247, 237, 0.88)';
      ctx.fillText(engine.phaseBannerSub, L.w * 0.5, cy + 22);
    }
    ctx.restore();
  }

  private drawFeverAura(ctx: CanvasRenderingContext2D, engine: TablaPulseEngine): void {
    const L = engine.layout;
    const pulse = 0.14 + 0.08 * Math.sin(engine.visualTime * 12);
    ctx.save();
    const edge = ctx.createRadialGradient(
      L.w * 0.5,
      L.h * 0.55,
      Math.min(L.w, L.h) * 0.3,
      L.w * 0.5,
      L.h * 0.55,
      Math.max(L.w, L.h) * 0.72,
    );
    edge.addColorStop(0, 'rgba(251, 191, 36, 0)');
    edge.addColorStop(1, `rgba(251, 191, 36, ${pulse})`);
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, L.w, L.h);
    ctx.restore();
  }
}
