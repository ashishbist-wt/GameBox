import { PX_PER_METER, SIGNAL_MILESTONES, TERRACE_HALF_W } from './items';
import type {
  Block,
  Cloud,
  Crow,
  FloatingText,
  ItemKind,
  Kite,
  Particle,
  Star,
} from './types';

export interface RenderState {
  time: number;
  camY: number; // world Y at center/bottom anchor
  shakeX: number;
  shakeY: number;
  wind: number; // -1..1
  currentHeightM: number;
  bars: number;
  maxBars: number;
  maxLeanRad: number;
  holdProgress: number; // 0..1 while holding milestone
  holdLabel: string;
  collapsing: boolean;
  gameOver: boolean;
  showCrane: boolean;
  craneX: number;
  craneY: number; // world Y of pulley rail
  craneSwayAngle: number;
  hangingBlock: Block | null;
  dropGuideY: number | null;
  dropGuideAligned: boolean;
  blocks: Block[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  crows: Crow[];
  kites: Kite[];
  stars: Star[];
  clouds: Cloud[];
  speechText: string;
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerpColor(c1: RGB, c2: RGB, t: number): string {
  const k = clamp(t, 0, 1);
  return `rgb(${Math.round(lerp(c1.r, c2.r, k))},${Math.round(lerp(c1.g, c2.g, k))},${Math.round(
    lerp(c1.b, c2.b, k)
  )})`;
}

function mixRGB(c1: RGB, c2: RGB, t: number): RGB {
  const k = clamp(t, 0, 1);
  return {
    r: lerp(c1.r, c2.r, k),
    g: lerp(c1.g, c2.g, k),
    b: lerp(c1.b, c2.b, k),
  };
}

function samplePalette(heightM: number): { top: string; mid: string; bot: string } {
  const stages: Array<{ h: number; top: RGB; mid: RGB; bot: RGB }> = [
    {
      h: 0,
      top: { r: 22, g: 27, b: 64 },
      mid: { r: 78, g: 52, b: 96 },
      bot: { r: 238, g: 132, b: 86 },
    },
    {
      h: 10,
      top: { r: 10, g: 16, b: 44 },
      mid: { r: 28, g: 36, b: 82 },
      bot: { r: 112, g: 68, b: 102 },
    },
    {
      h: 20,
      top: { r: 7, g: 11, b: 30 },
      mid: { r: 18, g: 26, b: 60 },
      bot: { r: 44, g: 64, b: 112 },
    },
    {
      h: 32,
      top: { r: 4, g: 6, b: 18 },
      mid: { r: 10, g: 16, b: 40 },
      bot: { r: 20, g: 48, b: 88 },
    },
  ];

  let i = 0;
  while (i < stages.length - 2 && heightM > stages[i + 1].h) i++;
  const a = stages[i];
  const b = stages[i + 1];
  const t = clamp((heightM - a.h) / (b.h - a.h), 0, 1);

  return {
    top: lerpColor(a.top, b.top, t),
    mid: lerpColor(a.mid, b.mid, t),
    bot: lerpColor(a.bot, b.bot, t),
  };
}

interface Building {
  xFrac: number;
  w: number;
  h: number;
  color: string;
  windows: Array<{ ox: number; oy: number; lit: boolean; phase: number }>;
  hasTank: boolean;
  hasDish: boolean;
  hasAntenna: boolean;
}

export class GameRenderer {
  private buildingsFar: Building[] = [];
  private buildingsMid: Building[] = [];

  constructor() {
    this.initSkyline();
  }

  private initSkyline(): void {
    const mkRow = (count: number, minH: number, maxH: number, color: string): Building[] => {
      const list: Building[] = [];
      for (let i = 0; i < count; i++) {
        const w = 52 + ((i * 37) % 64);
        const h = minH + ((i * 53) % (maxH - minH));
        const xFrac = i / count + ((i % 3) - 1) * 0.015;
        const windows: Building['windows'] = [];
        const cols = Math.max(2, Math.floor((w - 14) / 14));
        const rows = Math.max(2, Math.floor((h - 18) / 18));
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const hash = Math.sin(i * 19.7 + r * 31.3 + c * 47.1) * 43758.5453;
            const frac = hash - Math.floor(hash);
            windows.push({
              ox: 8 + c * ((w - 16) / cols),
              oy: 12 + r * 17,
              lit: frac > 0.48,
              phase: frac * Math.PI * 2,
            });
          }
        }
        list.push({
          xFrac,
          w,
          h,
          color,
          windows,
          hasTank: i % 2 === 0,
          hasDish: i % 3 === 1,
          hasAntenna: i % 4 === 2,
        });
      }
      return list;
    };

    this.buildingsFar = mkRow(16, 130, 270, '#2a2448');
    this.buildingsMid = mkRow(13, 95, 220, '#1e1b38');
  }

  /** Computes responsive world scale so the 390px terrace + character + tower fit cleanly on desktop & mobile. */
  getWorldScale(viewW: number, viewH: number): number {
    const scaleX = viewW / 690;
    const scaleY = viewH / 760;
    return clamp(Math.min(scaleX, scaleY), 0.56, 1.15);
  }

  /** Converts world coordinates (Y up, X=0 center of terrace) to CSS pixels on canvas. */
  worldToScreen(
    wx: number,
    wy: number,
    viewW: number,
    viewH: number,
    camY: number,
    scale: number
  ): { x: number; y: number } {
    const anchorScreenY = viewH * 0.8;
    return {
      x: viewW * 0.5 + wx * scale,
      y: anchorScreenY - (wy - camY) * scale,
    };
  }

  screenToWorldX(sx: number, viewW: number, scale: number): number {
    return (sx - viewW * 0.5) / scale;
  }

  render(ctx: CanvasRenderingContext2D, viewW: number, viewH: number, state: RenderState): void {
    const scale = this.getWorldScale(viewW, viewH);
    const camHeightM = Math.max(0, state.camY / PX_PER_METER);

    ctx.save();
    // 1. Sky gradient
    const pal = samplePalette(camHeightM + state.currentHeightM * 0.15);
    const skyGrad = ctx.createLinearGradient(0, 0, 0, viewH);
    skyGrad.addColorStop(0, pal.top);
    skyGrad.addColorStop(0.58, pal.mid);
    skyGrad.addColorStop(1, pal.bot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, viewW, viewH);

    // 2. Subtle warm sunset glow behind horizon (fades as we climb to orbit)
    const sunsetAlpha = clamp(1 - camHeightM / 15, 0, 1);
    if (sunsetAlpha > 0.01) {
      const sunY = viewH * 0.78 + state.camY * scale * 0.18;
      const sunGrad = ctx.createRadialGradient(
        viewW * 0.34,
        sunY,
        12,
        viewW * 0.34,
        sunY,
        Math.max(viewW, viewH) * 0.48
      );
      sunGrad.addColorStop(0, `rgba(255, 214, 130, ${0.42 * sunsetAlpha})`);
      sunGrad.addColorStop(0.35, `rgba(255, 138, 86, ${0.22 * sunsetAlpha})`);
      sunGrad.addColorStop(1, 'rgba(255, 120, 80, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // 3. Stars + crescent moon
    this.drawStarsAndMoon(ctx, viewW, viewH, state, camHeightM);

    // 4. Orbiting satellite when very high!
    if (camHeightM > 18) {
      this.drawSatellites(ctx, viewW, viewH, state, camHeightM);
    }

    // 5. Drifting clouds
    this.drawClouds(ctx, viewW, viewH, state, scale);

    // 6. Distant Indian apartment skyline (parallax)
    this.drawSkyline(ctx, viewW, viewH, state, scale);

    // Apply world transform + shake
    ctx.save();
    ctx.translate(state.shakeX, state.shakeY);

    // 7. Distant Cell-Tower Mast + horizontal sweeping Wi-Fi signal bands
    this.drawCellTowerAndBands(ctx, viewW, viewH, state, scale);

    // 8. Ambient crows & kites
    this.drawKites(ctx, viewW, viewH, state, scale);
    this.drawCrows(ctx, viewW, viewH, state, scale);

    // 9. Terrace rooftop + fairy lights + wind ribbons + character
    this.drawTerrace(ctx, viewW, viewH, state, scale);

    // 10. Drop guide line behind blocks
    if (state.showCrane && state.hangingBlock && state.dropGuideY !== null) {
      this.drawDropGuide(ctx, viewW, viewH, state, scale);
    }

    // 11. Stacked household blocks
    for (const b of state.blocks) {
      this.drawBlockWorld(ctx, viewW, viewH, state.camY, scale, b, state.time, b.id === state.blocks[state.blocks.length - 1]?.id);
    }

    // 12. Overhead Jugaad Crane / Laundry Pulley + Hanging Item
    if (state.showCrane) {
      this.drawCrane(ctx, viewW, viewH, state, scale);
    }

    // 13. Milestone Hold Progress Arc above tower peak
    if (state.holdProgress > 0.01 && state.blocks.length > 0) {
      this.drawHoldArc(ctx, viewW, viewH, state, scale);
    }

    // 14. Particles & Floating Texts
    this.drawParticles(ctx, viewW, viewH, state.camY, scale, state.particles);
    this.drawFloatingTexts(ctx, viewW, viewH, state.camY, scale, state.floatingTexts);

    ctx.restore(); // undo shake
    ctx.restore();
  }

  private drawStarsAndMoon(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    state: RenderState,
    camHeightM: number
  ): void {
    const starVis = clamp(0.28 + camHeightM / 14, 0.28, 1);
    for (const st of state.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(state.time * st.speed + st.phase);
      const sx = st.nx * viewW;
      const sy = ((st.ny * viewH + state.camY * 0.08) % (viewH * 0.85) + viewH * 0.85) % (viewH * 0.85);
      ctx.globalAlpha = twinkle * starVis;
      ctx.fillStyle = st.size > 1.8 ? '#fff6d6' : '#dce8ff';
      ctx.beginPath();
      ctx.arc(sx, sy, st.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Crescent moon
    const moonX = viewW * 0.16;
    const moonY = clamp(viewH * 0.16 + state.camY * 0.03, viewH * 0.1, viewH * 0.42);
    const moonR = clamp(Math.min(viewW, viewH) * 0.046, 20, 34);
    ctx.save();
    ctx.globalAlpha = 0.92;
    const glow = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 2.8);
    glow.addColorStop(0, 'rgba(255, 241, 198, 0.34)');
    glow.addColorStop(1, 'rgba(255, 241, 198, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff1c9';
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();

    // Bite out of moon using mid-sky blend color
    const pal = mixRGB({ r: 22, g: 27, b: 64 }, { r: 8, g: 12, b: 34 }, camHeightM / 18);
    ctx.fillStyle = `rgb(${Math.round(pal.r)},${Math.round(pal.g)},${Math.round(pal.b)})`;
    ctx.beginPath();
    ctx.arc(moonX + moonR * 0.38, moonY - moonR * 0.16, moonR * 0.86, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawSatellites(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    state: RenderState,
    camHeightM: number
  ): void {
    const alpha = clamp((camHeightM - 18) / 8, 0, 1);
    const sx = ((state.time * 28) % (viewW + 180)) - 90;
    const sy = viewH * 0.22 + Math.sin(state.time * 0.5) * 18;
    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    ctx.translate(sx, sy);
    ctx.rotate(-0.18 + Math.sin(state.time * 0.4) * 0.04);
    // Solar panels
    ctx.fillStyle = '#2b7bb9';
    ctx.strokeStyle = '#9ce6ff';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-34, -7, 22, 14);
    ctx.strokeRect(-34, -7, 22, 14);
    ctx.fillRect(12, -7, 22, 14);
    ctx.strokeRect(12, -7, 22, 14);
    // Body
    ctx.fillStyle = '#e5e9f2';
    ctx.fillRect(-10, -8, 20, 16);
    // Dish + blinking light
    ctx.strokeStyle = '#ffcf56';
    ctx.beginPath();
    ctx.arc(0, 11, 7, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    if (Math.sin(state.time * 6) > 0) {
      ctx.fillStyle = '#4ce8b4';
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawClouds(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    state: RenderState,
    scale: number
  ): void {
    for (const c of state.clouds) {
      const p = this.worldToScreen(c.x, c.y, viewW, viewH, state.camY, scale);
      if (p.y < -120 || p.y > viewH + 120) continue;
      ctx.save();
      ctx.globalAlpha = c.alpha;
      ctx.fillStyle = c.y > 620 ? '#9eb4e0' : '#f4b59a';
      const w = c.w * scale;
      const h = c.h * scale;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, w * 0.5, h * 0.42, 0, 0, Math.PI * 2);
      ctx.ellipse(p.x - w * 0.25, p.y + h * 0.08, w * 0.3, h * 0.32, 0, 0, Math.PI * 2);
      ctx.ellipse(p.x + w * 0.28, p.y + h * 0.06, w * 0.32, h * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawSkyline(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    state: RenderState,
    scale: number
  ): void {
    const drawLayer = (buildings: Building[], parallax: number, baseOffset: number) => {
      const baseY = viewH * 0.84 + state.camY * scale * parallax + baseOffset;
      if (baseY > viewH + 340) return;
      for (const b of buildings) {
        const bx = b.xFrac * viewW - 20;
        const bw = b.w * clamp(scale, 0.72, 1.15);
        const bh = b.h * clamp(scale, 0.72, 1.15);
        const by = baseY - bh;

        ctx.fillStyle = b.color;
        ctx.fillRect(bx, by, bw, bh + 380);

        // Parapet rim highlight
        ctx.fillStyle = 'rgba(255, 198, 148, 0.12)';
        ctx.fillRect(bx, by, bw, 3);

        // Classic black Sintex water tank on roof!
        if (b.hasTank) {
          ctx.fillStyle = '#17152a';
          ctx.fillRect(bx + bw * 0.18, by - 14, 14, 14);
          ctx.fillRect(bx + bw * 0.18 - 1, by - 16, 16, 3);
        }
        if (b.hasDish) {
          ctx.strokeStyle = 'rgba(200, 196, 225, 0.45)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(bx + bw * 0.72, by);
          ctx.lineTo(bx + bw * 0.72, by - 9);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(bx + bw * 0.72, by - 11, 6, Math.PI * 0.25, Math.PI * 1.1);
          ctx.stroke();
        }
        if (b.hasAntenna) {
          ctx.strokeStyle = 'rgba(180, 180, 220, 0.35)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(bx + bw * 0.5, by);
          ctx.lineTo(bx + bw * 0.5, by - 22);
          ctx.stroke();
          if (Math.sin(state.time * 2.5 + b.xFrac * 20) > 0.3) {
            ctx.fillStyle = '#ff5c5c';
            ctx.beginPath();
            ctx.arc(bx + bw * 0.5, by - 22, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Warm lit apartment windows
        for (const win of b.windows) {
          if (!win.lit) continue;
          const flicker = 0.78 + 0.22 * Math.sin(state.time * 0.9 + win.phase);
          ctx.fillStyle =
            win.phase > 4.2
              ? `rgba(176, 228, 255, ${0.42 * flicker})` // TV blue glow!
              : `rgba(255, 208, 118, ${0.62 * flicker})`;
          ctx.fillRect(
            bx + win.ox * clamp(scale, 0.72, 1.15),
            by + win.oy * clamp(scale, 0.72, 1.15),
            6,
            8
          );
        }
      }
    };

    drawLayer(this.buildingsFar, 0.22, -16);
    drawLayer(this.buildingsMid, 0.36, 26);
  }

  private drawCellTowerAndBands(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    state: RenderState,
    scale: number
  ): void {
    // Horizontal sweeping Wi-Fi signal bands for each milestone
    for (const m of SIGNAL_MILESTONES) {
      const wy = m.heightM * PX_PER_METER;
      const p = this.worldToScreen(0, wy, viewW, viewH, state.camY, scale);
      if (p.y < -60 || p.y > viewH + 60) continue;

      const reached = state.maxBars >= m.bars;
      const near = Math.abs(state.currentHeightM - m.heightM) < 2.2;
      const pulse = 0.5 + 0.5 * Math.sin(state.time * 4 - m.bars * 0.9);
      const lineAlpha = reached ? 0.42 : near ? 0.32 + 0.24 * pulse : 0.16;

      ctx.save();
      // Dashed glowing signal band across screen
      ctx.strokeStyle = m.color;
      ctx.globalAlpha = lineAlpha;
      ctx.lineWidth = reached ? 2.4 : 1.7;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(0, p.y);
      ctx.lineTo(viewW, p.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Soft band aura
      const bandGrad = ctx.createLinearGradient(0, p.y - 14, 0, p.y + 14);
      bandGrad.addColorStop(0, 'rgba(255,255,255,0)');
      bandGrad.addColorStop(0.5, m.color);
      bandGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = reached ? 0.12 : 0.06 + (near ? 0.08 * pulse : 0);
      ctx.fillStyle = bandGrad;
      ctx.fillRect(0, p.y - 14, viewW, 28);

      // Right-side signal tag pill
      ctx.globalAlpha = reached ? 0.95 : 0.78;
      const hLabel = Number.isInteger(m.heightM) ? m.heightM.toFixed(0) : m.heightM.toFixed(1);
      const badgeText = reached ? `✓ ${m.bars}★ ${m.tag}` : `${hLabel}m · ${m.tag}`;
      ctx.font = '800 12px "Plus Jakarta Sans", sans-serif';
      const tw = ctx.measureText(badgeText).width + 18;
      const bx = Math.max(12, viewW - tw - 16);
      const by = p.y - 24;
      ctx.fillStyle = 'rgba(15, 18, 40, 0.72)';
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 1.4;
      this.roundRect(ctx, bx, by, tw, 22, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = reached ? m.color : '#fff3dc';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, bx + 9, by + 11.5);
      ctx.restore();
    }

    // Endless orbit markers beyond 5G
    const startExtra = 28;
    const maxVisM = Math.ceil((state.camY + viewH / scale) / PX_PER_METER) + 4;
    for (let hm = startExtra; hm <= maxVisM; hm += 5) {
      const p = this.worldToScreen(0, hm * PX_PER_METER, viewW, viewH, state.camY, scale);
      if (p.y < -40 || p.y > viewH + 40) continue;
      ctx.save();
      ctx.strokeStyle = 'rgba(92, 225, 255, 0.28)';
      ctx.setLineDash([6, 10]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, p.y);
      ctx.lineTo(viewW, p.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = 'rgba(156, 230, 255, 0.75)';
      ctx.textAlign = 'right';
      ctx.fillText(`${hm}m · ORBIT LINK`, viewW - 18, p.y - 7);
      ctx.restore();
    }

    // Distant red-and-white lattice Cell-Tower Mast on the right side
    const mastX = Math.max(viewW * 0.84, viewW * 0.5 + 245 * scale);
    const mastBase = this.worldToScreen(0, -120, viewW, viewH, state.camY * 0.72, scale).y;
    const mastTop = this.worldToScreen(0, 24.5 * PX_PER_METER, viewW, viewH, state.camY * 0.72, scale).y;
    const segs = 12;

    ctx.save();
    ctx.globalAlpha = 0.78;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const y0 = lerp(mastBase, mastTop, t0);
      const y1 = lerp(mastBase, mastTop, t1);
      const w0 = lerp(34, 7, t0) * clamp(scale, 0.65, 1.1);
      const w1 = lerp(34, 7, t1) * clamp(scale, 0.65, 1.1);
      ctx.strokeStyle = i % 2 === 0 ? '#d94d4d' : '#efe9e2';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(mastX - w0, y0);
      ctx.lineTo(mastX - w1, y1);
      ctx.moveTo(mastX + w0, y0);
      ctx.lineTo(mastX + w1, y1);
      // Cross brace
      ctx.moveTo(mastX - w0, y0);
      ctx.lineTo(mastX + w1, y1);
      ctx.moveTo(mastX + w0, y0);
      ctx.lineTo(mastX - w1, y1);
      ctx.stroke();

      // Microwave drum dishes
      if (i === 5 || i === 9) {
        ctx.fillStyle = '#e8ecf5';
        ctx.beginPath();
        ctx.ellipse(mastX - w1 - 8, y1, 5, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Blinking red aviation beacon + sweeping Wi-Fi arc ripples from mast tip!
    const blink = 0.45 + 0.55 * Math.sin(state.time * 4.2);
    ctx.fillStyle = `rgba(255, 72, 72, ${blink})`;
    ctx.beginPath();
    ctx.arc(mastX, mastTop - 4, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 110, 110, ${blink * 0.3})`;
    ctx.beginPath();
    ctx.arc(mastX, mastTop - 4, 18, 0, Math.PI * 2);
    ctx.fill();

    // Sweeping Wi-Fi arcs radiating leftward toward our rooftop
    for (let r = 0; r < 3; r++) {
      const wave = ((state.time * 0.75 + r * 0.33) % 1);
      const rad = (24 + wave * 170) * clamp(scale, 0.7, 1.1);
      ctx.strokeStyle = `rgba(92, 225, 255, ${(1 - wave) * 0.42})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(mastX, mastTop - 4, rad, Math.PI * 0.65, Math.PI * 1.32);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawCrows(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    state: RenderState,
    scale: number
  ): void {
    ctx.save();
    for (const crow of state.crows) {
      const p = this.worldToScreen(crow.x, crow.y, viewW, viewH, state.camY, scale);
      if (p.y < -60 || p.y > viewH + 60) continue;
      const s = crow.scale * scale;
      const flap = Math.sin(state.time * 9 + crow.wingPhase) * 8;
      ctx.save();
      ctx.translate(p.x, p.y + Math.sin(state.time * 2 + crow.bobSeed) * 6);
      ctx.scale(crow.dir * s, s);
      ctx.strokeStyle = '#15152a';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, flap * 0.7);
      ctx.quadraticCurveTo(-6, -8 + flap * 0.3, 0, 0);
      ctx.quadraticCurveTo(6, -8 + flap * 0.3, 14, flap * 0.7);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawKites(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    state: RenderState,
    scale: number
  ): void {
    for (const k of state.kites) {
      const p = this.worldToScreen(k.x, k.y, viewW, viewH, state.camY, scale);
      if (p.y < -80 || p.y > viewH + 80) continue;
      const s = k.scale * scale;
      const tilt = Math.sin(state.time * 2.4 + k.swayPhase) * 0.22 + state.wind * 0.25;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(tilt);
      ctx.scale(s, s);
      // Thin string trailing down
      ctx.strokeStyle = 'rgba(255, 240, 220, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.quadraticCurveTo(-18, 42, -30, 82);
      ctx.stroke();
      // Diamond patang
      ctx.fillStyle = k.colorA;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(14, 0);
      ctx.lineTo(0, 16);
      ctx.lineTo(-14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = k.colorB;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(14, 0);
      ctx.lineTo(0, 2);
      ctx.closePath();
      ctx.fill();
      // Cross bamboo spine
      ctx.strokeStyle = '#33221a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(0, 16);
      ctx.moveTo(-14, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
      // Little triangular tail
      ctx.fillStyle = k.colorB;
      ctx.beginPath();
      ctx.moveTo(0, 16);
      ctx.lineTo(-6, 26);
      ctx.lineTo(6, 26);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private drawTerrace(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    state: RenderState,
    scale: number
  ): void {
    const platTop = this.worldToScreen(0, 0, viewW, viewH, state.camY, scale).y;
    if (platTop > viewH + 220) return;

    const leftEdge = this.worldToScreen(-TERRACE_HALF_W, 0, viewW, viewH, state.camY, scale).x;
    const rightEdge = this.worldToScreen(TERRACE_HALF_W, 0, viewW, viewH, state.camY, scale).x;
    const lowerRoofY = this.worldToScreen(0, -24, viewW, viewH, state.camY, scale).y;

    // 1. Overhead fairy lights strung across poles behind the terrace!
    const poleLX = this.worldToScreen(-290, 0, viewW, viewH, state.camY, scale).x;
    const poleRX = this.worldToScreen(290, 0, viewW, viewH, state.camY, scale).x;
    const poleTopY = this.worldToScreen(0, 148, viewW, viewH, state.camY, scale).y;

    ctx.save();
    // Bamboo/iron poles
    ctx.strokeStyle = '#3d2c2e';
    ctx.lineWidth = Math.max(3, 5 * scale);
    ctx.beginPath();
    ctx.moveTo(poleLX, lowerRoofY);
    ctx.lineTo(poleLX, poleTopY);
    ctx.moveTo(poleRX, lowerRoofY);
    ctx.lineTo(poleRX, poleTopY);
    ctx.stroke();

    // Sagging wire with fairy lights + wind flutter ribbons
    const midX = (poleLX + poleRX) * 0.5 + state.wind * 18 * scale;
    const midY = poleTopY + 52 * scale;
    ctx.strokeStyle = 'rgba(30, 26, 44, 0.78)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(poleLX, poleTopY + 6 * scale);
    ctx.quadraticCurveTo(midX, midY, poleRX, poleTopY + 6 * scale);
    ctx.stroke();

    const bulbs = 13;
    const bulbColors = ['#ffd966', '#ff8e53', '#6ee7b7', '#ff9ec4', '#7ce8ff'];
    for (let i = 1; i < bulbs; i++) {
      const t = i / bulbs;
      const omt = 1 - t;
      const bx = omt * omt * poleLX + 2 * omt * t * midX + t * t * poleRX;
      const by =
        omt * omt * (poleTopY + 6 * scale) +
        2 * omt * t * midY +
        t * t * (poleTopY + 6 * scale);
      const col = bulbColors[i % bulbColors.length];
      const glow = 0.72 + 0.28 * Math.sin(state.time * 3.5 + i * 1.4);

      // Tiny wind-reactive bunting cloth flag every other bulb
      if (i % 2 === 1) {
        const sway = state.wind * 16 * scale + Math.sin(state.time * 5 + i) * (2.5 + Math.abs(state.wind) * 4) * scale;
        ctx.fillStyle = i % 4 === 1 ? 'rgba(255, 118, 92, 0.75)' : 'rgba(255, 208, 92, 0.75)';
        ctx.beginPath();
        ctx.moveTo(bx - 5 * scale, by);
        ctx.lineTo(bx + 5 * scale, by);
        ctx.lineTo(bx + sway, by + 18 * scale);
        ctx.closePath();
        ctx.fill();
      }

      ctx.globalAlpha = glow * 0.42;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(bx, by + 3 * scale, 10 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(bx, by + 3 * scale, 3.2 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. Main background apartment building roof extending across screen
    ctx.save();
    ctx.fillStyle = '#2d2438';
    ctx.fillRect(0, lowerRoofY, viewW, viewH - lowerRoofY + 60);
    // Warm top ledge plaster
    ctx.fillStyle = '#5c4752';
    ctx.fillRect(0, lowerRoofY, viewW, 10 * scale);
    // Subtle plaster texture strip / wall panels
    ctx.fillStyle = '#3a2d44';
    const panelW = 90 * scale;
    for (let x = 0; x < viewW; x += panelW) {
      ctx.fillRect(x + 4, lowerRoofY + 18 * scale, panelW - 10, 48 * scale);
    }

    // Little terracotta plant pots on right side of terrace
    this.drawPlantPot(ctx, rightEdge + 46 * scale, lowerRoofY, scale, state.time, state.wind);
    this.drawPlantPot(ctx, leftEdge - 92 * scale, lowerRoofY, scale * 0.85, state.time + 1.2, state.wind);

    // 3. Fluttering wind cloth ribbon tied to right pole!
    const ribY = poleTopY + 26 * scale;
    const ribLen = (34 + Math.abs(state.wind) * 32) * scale;
    const ribDir = state.wind >= 0 ? 1 : -1;
    const wave1 = Math.sin(state.time * (5 + Math.abs(state.wind) * 10)) * 7 * scale;
    const wave2 = Math.cos(state.time * (6.5 + Math.abs(state.wind) * 11)) * 9 * scale;
    ctx.strokeStyle = Math.abs(state.wind) > 0.25 ? '#5ce1ff' : '#ff986c';
    ctx.lineWidth = Math.max(3, 5.5 * scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(poleRX, ribY);
    ctx.quadraticCurveTo(
      poleRX + ribDir * ribLen * 0.5,
      ribY + wave1 + (Math.abs(state.wind) < 0.15 ? 14 * scale : 0),
      poleRX + ribDir * ribLen,
      ribY + wave2 + (Math.abs(state.wind) < 0.15 ? 24 * scale : 2 * scale)
    );
    ctx.stroke();

    // 4. Hilarious Rooftop Character (Chintu) holding up his phone!
    this.drawCharacter(
      ctx,
      leftEdge - 48 * scale,
      lowerRoofY,
      scale,
      state
    );

    // 5. Raised Concrete Stacking Platform (EXACT physical bounds [-TERRACE_HALF_W, +TERRACE_HALF_W]!)
    const platW = rightEdge - leftEdge;
    const platH = Math.max(24 * scale, lowerRoofY - platTop);
    const platGrad = ctx.createLinearGradient(0, platTop, 0, platTop + platH + 22 * scale);
    platGrad.addColorStop(0, '#8d7d76');
    platGrad.addColorStop(0.28, '#665757');
    platGrad.addColorStop(1, '#3d333c');
    ctx.fillStyle = platGrad;
    this.roundRect(ctx, leftEdge, platTop, platW, platH + 24 * scale, 6 * scale);
    ctx.fill();

    // Warm rim + subtle yellow-white caution edge stripes so bounds are 100% readable
    ctx.fillStyle = '#c8b29b';
    ctx.fillRect(leftEdge + 2, platTop, platW - 4, 6 * scale);
    ctx.save();
    ctx.beginPath();
    ctx.rect(leftEdge + 4, platTop + 6 * scale, platW - 8, 7 * scale);
    ctx.clip();
    ctx.fillStyle = '#f2b84b';
    const sw = 18 * scale;
    for (let sx = leftEdge - 20; sx < rightEdge + 20; sx += sw * 2) {
      ctx.beginPath();
      ctx.moveTo(sx, platTop + 14 * scale);
      ctx.lineTo(sx + sw, platTop + 14 * scale);
      ctx.lineTo(sx + sw + 8 * scale, platTop + 5 * scale);
      ctx.lineTo(sx + 8 * scale, platTop + 5 * scale);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = '#231c28';
    ctx.lineWidth = 2;
    this.roundRect(ctx, leftEdge, platTop, platW, platH + 24 * scale, 6 * scale);
    ctx.stroke();

    // Subtle center target chevron on terrace deck before first drop
    if (state.blocks.length === 0) {
      const cx = (leftEdge + rightEdge) * 0.5;
      ctx.fillStyle = `rgba(255, 224, 130, ${0.4 + 0.3 * Math.sin(state.time * 4)})`;
      ctx.beginPath();
      ctx.moveTo(cx, platTop - 4 * scale);
      ctx.lineTo(cx - 8 * scale, platTop - 13 * scale);
      ctx.lineTo(cx + 8 * scale, platTop - 13 * scale);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawPlantPot(
    ctx: CanvasRenderingContext2D,
    x: number,
    floorY: number,
    scale: number,
    t: number,
    wind: number
  ): void {
    ctx.save();
    ctx.translate(x, floorY);
    const sway = Math.sin(t * 3.2) * 3 * scale + wind * 8 * scale;
    // Leaves
    ctx.fillStyle = '#3f8f63';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(i * 5 * scale + sway * 0.6, -28 * scale - (2 - Math.abs(i)) * 4 * scale, 5 * scale, 11 * scale, i * 0.25 + wind * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Marigold dots
    ctx.fillStyle = '#ff9f43';
    ctx.beginPath();
    ctx.arc(-6 * scale + sway * 0.7, -34 * scale, 3.2 * scale, 0, Math.PI * 2);
    ctx.arc(5 * scale + sway * 0.7, -37 * scale, 3.4 * scale, 0, Math.PI * 2);
    ctx.fill();
    // Terracotta pot
    ctx.fillStyle = '#b95c3f';
    ctx.beginPath();
    ctx.moveTo(-12 * scale, -18 * scale);
    ctx.lineTo(12 * scale, -18 * scale);
    ctx.lineTo(9 * scale, 0);
    ctx.lineTo(-9 * scale, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#cf6d4d';
    ctx.fillRect(-13 * scale, -21 * scale, 26 * scale, 5 * scale);
    ctx.restore();
  }

  private drawCharacter(
    ctx: CanvasRenderingContext2D,
    x: number,
    floorY: number,
    scale: number,
    state: RenderState
  ): void {
    const panic = state.collapsing || state.gameOver || state.maxLeanRad > 0.24;
    const excited = state.bars >= 3 && !panic;
    const hop = state.bars >= 5
      ? Math.abs(Math.sin(state.time * 9)) * 14 * scale
      : excited
      ? Math.abs(Math.sin(state.time * 6)) * 6 * scale
      : state.bars === 0
      ? Math.abs(Math.sin(state.time * 4)) * 3 * scale
      : 0;

    ctx.save();
    ctx.translate(x, floorY - hop);
    ctx.scale(scale, scale);

    // Contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, hop, 15, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs (shorts + slippers)
    ctx.strokeStyle = '#2c3e5e';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-5, -24);
    ctx.lineTo(-7, -4);
    ctx.moveTo(5, -24);
    ctx.lineTo(7, -4);
    ctx.stroke();
    // Slippers
    ctx.fillStyle = '#ff6f59';
    ctx.fillRect(-12, -5, 10, 4);
    ctx.fillRect(2, -5, 10, 4);

    // Torso (warm mustard kurta/tee)
    ctx.fillStyle = '#ffbe4f';
    ctx.strokeStyle = '#231824';
    ctx.lineWidth = 2;
    this.roundRect(ctx, -11, -50, 22, 28, 7);
    ctx.fill();
    ctx.stroke();

    // Left arm (panicked on head vs relaxed on hip/pumping!)
    ctx.strokeStyle = '#e0a070';
    ctx.lineWidth = 5;
    ctx.beginPath();
    if (panic) {
      ctx.moveTo(-10, -45);
      ctx.lineTo(-18, -62);
      ctx.lineTo(-10, -70);
    } else if (excited) {
      ctx.moveTo(-10, -45);
      ctx.lineTo(-20, -58 + Math.sin(state.time * 10) * 5);
    } else {
      ctx.moveTo(-10, -45);
      ctx.lineTo(-18, -32);
    }
    ctx.stroke();

    // Right arm holding glowing smartphone high!
    const armReach = state.bars === 0 ? -82 + Math.sin(state.time * 6) * 4 : state.bars >= 5 ? -90 : -85;
    ctx.beginPath();
    ctx.moveTo(10, -45);
    ctx.lineTo(18, -64);
    ctx.lineTo(20, armReach);
    ctx.stroke();

    // Glowing Phone!
    ctx.save();
    ctx.translate(20, armReach - 6);
    ctx.fillStyle = '#181e30';
    ctx.fillRect(-5, -9, 10, 16);
    const phoneGlow =
      state.bars >= 5
        ? '#ffcf56'
        : state.bars >= 3
        ? '#4ce8b4'
        : state.bars >= 1
        ? '#ffa94d'
        : '#ff6b6b';
    ctx.fillStyle = phoneGlow;
    ctx.fillRect(-3.5, -7, 7, 12);
    // Tiny Wi-Fi arcs off phone when bars > 0
    if (state.bars > 0) {
      ctx.strokeStyle = phoneGlow;
      ctx.lineWidth = 1.6;
      const w = ((state.time * 2.4) % 1) * 14 + 4;
      ctx.globalAlpha = 1 - ((state.time * 2.4) % 1);
      ctx.beginPath();
      ctx.arc(0, -10, w, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // Head
    ctx.fillStyle = '#e5a676';
    ctx.strokeStyle = '#231824';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -61, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spiky hair
    ctx.fillStyle = '#1e1624';
    ctx.beginPath();
    ctx.arc(0, -64, 11.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-8, -71);
    ctx.lineTo(-4, -77);
    ctx.lineTo(1, -72);
    ctx.lineTo(6, -77);
    ctx.lineTo(9, -69);
    ctx.fill();

    // Face eyes & mouth
    ctx.fillStyle = '#1e1624';
    ctx.beginPath();
    ctx.arc(-4, -61, panic ? 2.1 : 1.5, 0, Math.PI * 2);
    ctx.arc(4, -61, panic ? 2.1 : 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1e1624';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (panic) {
      ctx.ellipse(0, -54, 4, 3.2, 0, 0, Math.PI * 2);
    } else if (state.bars >= 2) {
      ctx.arc(0, -57, 4.5, 0.15, Math.PI - 0.15);
    } else {
      ctx.moveTo(-4, -54);
      ctx.lineTo(4, -55);
    }
    ctx.stroke();

    // Cute speech bubble above Chintu
    if (state.speechText) {
      ctx.font = '800 10.5px "Plus Jakarta Sans", sans-serif';
      const tw = ctx.measureText(state.speechText).width + 16;
      const bx = -tw * 0.5 + 8;
      const by = -124;
      ctx.fillStyle = 'rgba(255, 250, 238, 0.94)';
      ctx.strokeStyle = '#231824';
      ctx.lineWidth = 1.6;
      this.roundRect(ctx, bx, by, tw, 22, 10);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-2, by + 22);
      ctx.lineTo(-8, by + 30);
      ctx.lineTo(6, by + 22);
      ctx.fill();
      ctx.fillStyle = '#231824';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.speechText, bx + tw * 0.5, by + 11.5);
    }

    ctx.restore();
  }

  private drawDropGuide(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    state: RenderState,
    scale: number
  ): void {
    const hb = state.hangingBlock;
    if (!hb || state.dropGuideY === null) return;
    const top = this.worldToScreen(hb.x, hb.y - hb.hh, viewW, viewH, state.camY, scale);
    const bot = this.worldToScreen(hb.x, state.dropGuideY, viewW, viewH, state.camY, scale);
    const left = this.worldToScreen(hb.x - hb.hw, state.dropGuideY, viewW, viewH, state.camY, scale);
    const right = this.worldToScreen(hb.x + hb.hw, state.dropGuideY, viewW, viewH, state.camY, scale);

    ctx.save();
    const col = state.dropGuideAligned ? '#4ce8b4' : 'rgba(255, 232, 178, 0.55)';
    ctx.strokeStyle = col;
    ctx.lineWidth = state.dropGuideAligned ? 2.4 : 1.7;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(bot.x, bot.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Soft landing footprint shadow strip
    ctx.fillStyle = state.dropGuideAligned ? 'rgba(76, 232, 180, 0.25)' : 'rgba(255, 232, 178, 0.14)';
    ctx.fillRect(left.x, bot.y - 3 * scale, right.x - left.x, 6 * scale);

    if (state.dropGuideAligned) {
      ctx.fillStyle = '#4ce8b4';
      ctx.beginPath();
      ctx.arc(bot.x, bot.y, 4.5 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawCrane(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    state: RenderState,
    scale: number
  ): void {
    const railP = this.worldToScreen(0, state.craneY + 62, viewW, viewH, state.camY, scale);
    const trolleyP = this.worldToScreen(state.craneX, state.craneY + 62, viewW, viewH, state.camY, scale);

    ctx.save();
    // Overhead iron pulley rail spanning screen
    ctx.strokeStyle = '#1f2338';
    ctx.lineWidth = Math.max(5, 8 * scale);
    ctx.beginPath();
    ctx.moveTo(0, railP.y);
    ctx.lineTo(viewW, railP.y);
    ctx.stroke();
    ctx.strokeStyle = '#6f7c9e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, railP.y - 2 * scale);
    ctx.lineTo(viewW, railP.y - 2 * scale);
    ctx.stroke();

    // Trolley carriage & twin pulley wheels
    ctx.fillStyle = '#ff9f43';
    ctx.strokeStyle = '#1f1826';
    ctx.lineWidth = 2;
    this.roundRect(ctx, trolleyP.x - 20 * scale, trolleyP.y - 11 * scale, 40 * scale, 22 * scale, 6 * scale);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2d344c';
    ctx.beginPath();
    ctx.arc(trolleyP.x - 10 * scale, railP.y, 6 * scale, 0, Math.PI * 2);
    ctx.arc(trolleyP.x + 10 * scale, railP.y, 6 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Rope + hook + hanging block
    if (state.hangingBlock) {
      const hb = state.hangingBlock;
      const hookTop = this.worldToScreen(hb.x, hb.y + hb.hh + 12, viewW, viewH, state.camY, scale);
      ctx.strokeStyle = '#d8b482';
      ctx.lineWidth = Math.max(2, 3.2 * scale);
      ctx.beginPath();
      ctx.moveTo(trolleyP.x, trolleyP.y + 10 * scale);
      ctx.lineTo(hookTop.x, hookTop.y);
      ctx.stroke();

      // Iron S-hook
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3 * scale;
      ctx.beginPath();
      ctx.arc(hookTop.x, hookTop.y + 6 * scale, 7 * scale, Math.PI * 0.2, Math.PI * 1.35);
      ctx.stroke();

      // Hanging item itself
      this.drawBlockWorld(ctx, viewW, viewH, state.camY, scale, hb, state.time, false);
    } else {
      // Empty gently swaying hook while waiting for drop to settle
      const swayX = Math.sin(state.craneSwayAngle) * 26 * scale;
      ctx.strokeStyle = '#d8b482';
      ctx.lineWidth = 2.6 * scale;
      ctx.beginPath();
      ctx.moveTo(trolleyP.x, trolleyP.y + 10 * scale);
      ctx.lineTo(trolleyP.x + swayX, trolleyP.y + 42 * scale);
      ctx.stroke();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.8 * scale;
      ctx.beginPath();
      ctx.arc(trolleyP.x + swayX, trolleyP.y + 47 * scale, 6 * scale, 0, Math.PI * 1.2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawHoldArc(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    state: RenderState,
    scale: number
  ): void {
    let topY = 0;
    let topX = 0;
    for (const b of state.blocks) {
      if (b.landed && b.y + b.hh > topY) {
        topY = b.y + b.hh;
        topX = b.x;
      }
    }
    const p = this.worldToScreen(topX, topY + 62, viewW, viewH, state.camY, scale);
    ctx.save();
    const r = 22 * scale;
    ctx.fillStyle = 'rgba(15, 20, 42, 0.78)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#4ce8b4';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, -Math.PI * 0.5, -Math.PI * 0.5 + state.holdProgress * Math.PI * 2);
    ctx.stroke();
    ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#fff5e1';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HOLD', p.x, p.y);
    if (state.holdLabel) {
      ctx.font = '800 12px "Baloo 2", sans-serif';
      ctx.fillStyle = '#ffcf56';
      ctx.fillText(state.holdLabel, p.x, p.y - r - 12);
    }
    ctx.restore();
  }

  private drawBlockWorld(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    camY: number,
    scale: number,
    b: Block,
    time: number,
    isTop: boolean
  ): void {
    const p = this.worldToScreen(b.x, b.y, viewW, viewH, camY, scale);
    if (p.y < -180 || p.y > viewH + 180) return;

    ctx.save();
    ctx.translate(p.x, p.y);
    // World Y is UP, canvas Y is DOWN -> negate angle!
    ctx.rotate(-b.a);
    ctx.scale(scale, scale);

    this.drawItemArt(ctx, b.kind, b.w, b.h, b.variant, time, b.antennaFlex, isTop);

    // Subtle impact flash sheen
    if (b.hitFlash > 0.02) {
      ctx.globalAlpha = b.hitFlash * 0.38;
      ctx.fillStyle = '#fff6d6';
      this.roundRect(ctx, -b.hw, -b.hh, b.w, b.h, 5);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Silver Duct-Tape Cross Strips when glued from a PERFECT drop!
    if (b.ductTapeTimer > 0 && b.gluedToId !== null) {
      ctx.save();
      ctx.globalAlpha = clamp(b.ductTapeTimer / 1.5, 0.35, 0.92);
      const drawTape = (tx: number) => {
        ctx.save();
        ctx.translate(tx, b.hh - 2);
        ctx.rotate(-0.22);
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1;
        ctx.fillRect(-10, -4, 20, 9);
        ctx.strokeRect(-10, -4, 20, 9);
        // subtle sheen
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(-8, -2, 16, 2);
        ctx.restore();
      };
      drawTape(-b.hw * 0.45);
      drawTape(b.hw * 0.45);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawItemArt(
    ctx: CanvasRenderingContext2D,
    kind: ItemKind,
    w: number,
    h: number,
    variant: number,
    time: number,
    antennaFlex: number,
    isTop: boolean
  ): void {
    const hw = w * 0.5;
    const hh = h * 0.5;
    const outline = '#1f1621';

    switch (kind) {
      case 'crate': {
        // Warm slatted wooden vegetable crate
        ctx.fillStyle = '#b7773c';
        this.roundRect(ctx, -hw, -hh, w, h, 3);
        ctx.fill();
        // Dark inside gaps peeking between slats (with hints of red onions/tomatoes!)
        ctx.fillStyle = '#5c361d';
        ctx.fillRect(-hw + 8, -hh + 6, w - 16, h - 12);
        ctx.fillStyle = variant === 0 ? '#d9534f' : '#a84f84'; // tomato/onion peek
        ctx.beginPath();
        ctx.arc(-hw * 0.35, -3, 7, 0, Math.PI * 2);
        ctx.arc(0, -1, 7.5, 0, Math.PI * 2);
        ctx.arc(hw * 0.34, -2, 6.8, 0, Math.PI * 2);
        ctx.fill();
        // Wooden slats
        const slatH = 10;
        for (let i = 0; i < 3; i++) {
          const sy = -hh + 3 + i * (h - 6 - slatH) * 0.5;
          ctx.fillStyle = i === 0 ? '#d89b5a' : '#c98847';
          ctx.fillRect(-hw + 1, sy, w - 2, slatH);
          ctx.strokeStyle = '#7e4e24';
          ctx.lineWidth = 1;
          ctx.strokeRect(-hw + 1, sy, w - 2, slatH);
        }
        // Corner vertical posts + nail heads
        ctx.fillStyle = '#a8672f';
        ctx.fillRect(-hw, -hh, 10, h);
        ctx.fillRect(hw - 10, -hh, 10, h);
        ctx.fillStyle = '#2d2428';
        for (const nx of [-hw + 5, hw - 5]) {
          for (const ny of [-hh + 7, 0, hh - 7]) {
            ctx.beginPath();
            ctx.arc(nx, ny, 1.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.2;
        this.roundRect(ctx, -hw, -hh, w, h, 3);
        ctx.stroke();
        break;
      }

      case 'cooler': {
        // Iconic Blue Indian Desert Cooler!
        const g = ctx.createLinearGradient(-hw, -hh, hw, hh);
        g.addColorStop(0, '#3ca0cf');
        g.addColorStop(0.55, '#257aa8');
        g.addColorStop(1, '#1a5a7f');
        ctx.fillStyle = g;
        this.roundRect(ctx, -hw, -hh, w, h, 4);
        ctx.fill();

        // Top lid rim
        ctx.fillStyle = '#5bb8e0';
        ctx.fillRect(-hw - 1, -hh, w + 2, 7);

        // Khus grass pad side strips
        ctx.fillStyle = '#7d6c3d';
        ctx.fillRect(-hw + 4, -hh + 11, 7, h - 22);
        ctx.fillRect(hw - 11, -hh + 11, 7, h - 22);

        // Dark fan chamber & blades
        ctx.fillStyle = '#153447';
        ctx.fillRect(-hw + 16, -hh + 11, w - 32, h - 27);
        ctx.save();
        ctx.translate(0, -hh + 11 + (h - 27) * 0.5);
        ctx.strokeStyle = 'rgba(200, 232, 248, 0.35)';
        ctx.lineWidth = 3;
        const spin = time * 1.4;
        for (let i = 0; i < 3; i++) {
          ctx.rotate((Math.PI * 2) / 3);
          ctx.beginPath();
          ctx.ellipse(0, -7, 4, 9, spin * 0.02, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();

        // Louver slats over fan
        ctx.strokeStyle = '#6ec7ea';
        ctx.lineWidth = 2;
        for (let ly = -hh + 15; ly < hh - 16; ly += 6) {
          ctx.beginPath();
          ctx.moveTo(-hw + 16, ly);
          ctx.lineTo(hw - 16, ly);
          ctx.stroke();
        }

        // Control knobs & water slot at bottom
        ctx.fillStyle = '#112a3a';
        ctx.fillRect(-hw + 16, hh - 12, w - 32, 6);
        ctx.fillStyle = '#48d6ff';
        ctx.fillRect(-hw + 18, hh - 11, (w - 36) * 0.65, 4);
        ctx.fillStyle = '#ffd966';
        ctx.beginPath();
        ctx.arc(-hw + 10, hh - 8, 2.5, 0, Math.PI * 2);
        ctx.arc(hw - 10, hh - 8, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.2;
        this.roundRect(ctx, -hw, -hh, w, h, 4);
        ctx.stroke();
        break;
      }

      case 'chair': {
        // Classic Plastic Monobloc Chair!
        const main = variant === 0 ? '#5bb6e8' : '#e87768';
        const dark = variant === 0 ? '#3282b3' : '#b84c3f';
        const light = variant === 0 ? '#97daf8' : '#f7aca0';

        // Back legs (slightly narrower silhouette)
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.moveTo(-hw + 8, 2);
        ctx.lineTo(-hw + 15, 2);
        ctx.lineTo(-hw + 12, hh);
        ctx.lineTo(-hw + 5, hh);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(hw - 8, 2);
        ctx.lineTo(hw - 15, 2);
        ctx.lineTo(hw - 12, hh);
        ctx.lineTo(hw - 5, hh);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Front splayed legs
        ctx.fillStyle = main;
        ctx.beginPath();
        ctx.moveTo(-hw + 10, 4);
        ctx.lineTo(-hw + 19, 4);
        ctx.lineTo(-hw + 16, hh);
        ctx.lineTo(-hw + 7, hh);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(hw - 10, 4);
        ctx.lineTo(hw - 19, 4);
        ctx.lineTo(hw - 16, hh);
        ctx.lineTo(hw - 7, hh);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Curved backrest
        ctx.fillStyle = main;
        this.roundRect(ctx, -hw + 8, -hh, w - 16, h * 0.56, 10);
        ctx.fill();
        ctx.stroke();

        // Classic vertical slot cut-outs in backrest
        ctx.fillStyle = dark;
        for (let sx = -12; sx <= 12; sx += 8) {
          this.roundRect(ctx, sx - 2, -hh + 7, 4, 18, 2);
          ctx.fill();
        }

        // Seat + armrests
        ctx.fillStyle = light;
        this.roundRect(ctx, -hw + 2, -2, w - 4, 11, 5);
        ctx.fill();
        ctx.stroke();

        // Armrest sides
        ctx.fillStyle = main;
        this.roundRect(ctx, -hw + 1, -12, 9, 18, 3);
        ctx.fill();
        ctx.stroke();
        this.roundRect(ctx, hw - 10, -12, 9, 18, 3);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'charpai': {
        // Extra-wide Woven Charpai / Folding Bed!
        // Wooden corner legs
        ctx.fillStyle = '#6d4121';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2;
        ctx.fillRect(-hw + 8, -hh + 10, 10, h - 10);
        ctx.strokeRect(-hw + 8, -hh + 10, 10, h - 10);
        ctx.fillRect(hw - 18, -hh + 10, 10, h - 10);
        ctx.strokeRect(hw - 18, -hh + 10, 10, h - 10);

        // Woven jute/cotton rope diamond mat!
        ctx.fillStyle = '#e7c68c';
        this.roundRect(ctx, -hw + 12, -hh + 2, w - 24, 16, 3);
        ctx.fill();
        ctx.save();
        ctx.beginPath();
        ctx.rect(-hw + 12, -hh + 2, w - 24, 16);
        ctx.clip();
        ctx.strokeStyle = variant === 0 ? '#c44d3c' : '#2a8f7c';
        ctx.lineWidth = 2.2;
        for (let x = -hw; x < hw + 20; x += 12) {
          ctx.beginPath();
          ctx.moveTo(x, -hh);
          ctx.lineTo(x + 14, -hh + 20);
          ctx.moveTo(x + 14, -hh);
          ctx.lineTo(x, -hh + 20);
          ctx.stroke();
        }
        ctx.restore();

        // Thick rounded wooden side beams
        ctx.fillStyle = '#9c5d30';
        this.roundRect(ctx, -hw, -hh, w, 14, 5);
        ctx.fill();
        ctx.stroke();
        // Rope lashings at both ends
        ctx.fillStyle = '#f2dfb8';
        ctx.fillRect(-hw + 12, -hh, 6, 14);
        ctx.fillRect(hw - 18, -hh, 6, 14);
        break;
      }

      case 'tiffin': {
        // Steel Trunk / Compact Heavy Metal Box
        const g = ctx.createLinearGradient(-hw, -hh, -hw, hh);
        g.addColorStop(0, variant === 0 ? '#cad5e0' : '#4fa39b');
        g.addColorStop(0.5, variant === 0 ? '#91a0b0' : '#357874');
        g.addColorStop(1, variant === 0 ? '#5c6b7a' : '#235252');
        ctx.fillStyle = g;
        this.roundRect(ctx, -hw, -hh, w, h, 4);
        ctx.fill();

        // Lid seam
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(-hw, -hh + 12, w, 3);
        // Diagonal metal ribs
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-hw + 14, -hh + 18);
        ctx.lineTo(-hw + 14, hh - 6);
        ctx.moveTo(hw - 14, -hh + 18);
        ctx.lineTo(hw - 14, hh - 6);
        ctx.stroke();
        // Top handle
        ctx.strokeStyle = '#252a34';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-12, -hh);
        ctx.lineTo(-10, -hh - 6);
        ctx.lineTo(10, -hh - 6);
        ctx.lineTo(12, -hh);
        ctx.stroke();
        // Latch clasps
        ctx.fillStyle = '#e8c468';
        ctx.fillRect(-hw + 14, -hh + 9, 8, 9);
        ctx.fillRect(hw - 22, -hh + 9, 8, 9);

        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.2;
        this.roundRect(ctx, -hw, -hh, w, h, 4);
        ctx.stroke();
        break;
      }

      case 'tv': {
        // Chunky Retro CRT TV with vibrating rabbit-ear V-antenna!
        const flex = Math.sin(time * 22) * antennaFlex * 8;
        ctx.strokeStyle = '#d4dae6';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-5, -hh);
        ctx.lineTo(-22 + flex, -hh - 20);
        ctx.moveTo(5, -hh);
        ctx.lineTo(20 + flex, -hh - 22);
        ctx.stroke();
        ctx.fillStyle = '#ff6b6b';
        ctx.beginPath();
        ctx.arc(-22 + flex, -hh - 20, 2.5, 0, Math.PI * 2);
        ctx.arc(20 + flex, -hh - 22, 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Retro cabinet body
        ctx.fillStyle = variant === 0 ? '#78695e' : '#5e646e';
        this.roundRect(ctx, -hw, -hh, w, h, 6);
        ctx.fill();

        // Inner bezel
        ctx.fillStyle = '#332f36';
        this.roundRect(ctx, -hw + 6, -hh + 7, w - 26, h - 14, 7);
        ctx.fill();

        // Glowing CRT screen
        const scrG = ctx.createRadialGradient(-10, -4, 3, -6, 0, 28);
        scrG.addColorStop(0, '#c8f4ff');
        scrG.addColorStop(0.65, '#4da3c8');
        scrG.addColorStop(1, '#265873');
        ctx.fillStyle = scrG;
        this.roundRect(ctx, -hw + 9, -hh + 10, w - 32, h - 20, 6);
        ctx.fill();
        // Cute scanline glint
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.ellipse(-hw + 20, -hh + 18, 7, 3, -0.35, 0, Math.PI * 2);
        ctx.fill();

        // Tuning dials & speaker grille on right
        ctx.fillStyle = '#252229';
        ctx.beginPath();
        ctx.arc(hw - 10, -hh + 15, 4.5, 0, Math.PI * 2);
        ctx.arc(hw - 10, -hh + 28, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffcf56';
        ctx.fillRect(hw - 14, -hh + 40, 8, 2);
        ctx.fillRect(hw - 14, -hh + 44, 8, 2);
        ctx.fillRect(hw - 14, -hh + 48, 8, 2);

        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.2;
        this.roundRect(ctx, -hw, -hh, w, h, 6);
        ctx.stroke();
        break;
      }

      case 'cylinder': {
        if (variant === 0) {
          // Iconic Terracotta-Red Indian LPG Gas Cylinder!
          const g = ctx.createLinearGradient(-hw, 0, hw, 0);
          g.addColorStop(0, '#a82d2d');
          g.addColorStop(0.35, '#e85046');
          g.addColorStop(0.7, '#d13a32');
          g.addColorStop(1, '#8c2220');

          // Bottom ring base
          ctx.fillStyle = '#872220';
          ctx.fillRect(-hw + 7, hh - 7, w - 14, 7);

          // Main cylinder drum
          ctx.fillStyle = g;
          this.roundRect(ctx, -hw + 2, -hh + 12, w - 4, h - 18, 12);
          ctx.fill();
          ctx.strokeStyle = outline;
          ctx.lineWidth = 2.1;
          ctx.stroke();

          // Yellow hazard band stripe
          ctx.fillStyle = '#ffcf56';
          ctx.fillRect(-hw + 4, 2, w - 8, 6);
          ctx.fillStyle = '#231824';
          ctx.font = '800 7.5px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('14.2', 0, -5);

          // Protective top collar ring & brass valve
          ctx.fillStyle = '#c93830';
          ctx.fillRect(-13, -hh, 26, 13);
          ctx.strokeRect(-13, -hh, 26, 13);
          ctx.fillStyle = '#f2c14e';
          ctx.fillRect(-4, -hh + 4, 8, 8);
        } else {
          // Iconic Blue 20L Bisleri Water Can!
          ctx.fillStyle = 'rgba(72, 182, 238, 0.88)';
          this.roundRect(ctx, -hw + 3, -hh + 13, w - 6, h - 14, 10);
          ctx.fill();
          // Visible translucent water fill inside
          ctx.fillStyle = 'rgba(32, 138, 212, 0.65)';
          this.roundRect(ctx, -hw + 6, -4, w - 12, hh + 2, 7);
          ctx.fill();
          // Molded horizontal ribs
          ctx.strokeStyle = 'rgba(220, 248, 255, 0.55)';
          ctx.lineWidth = 2;
          for (const ry of [-10, 4, 16]) {
            ctx.beginPath();
            ctx.moveTo(-hw + 6, ry);
            ctx.lineTo(hw - 6, ry);
            ctx.stroke();
          }
          // Water wave meniscus glint
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.fillRect(-hw + 9, -hh + 18, 6, h - 26);

          // White band label
          ctx.fillStyle = '#e8f7ff';
          ctx.fillRect(-hw + 4, -8, w - 8, 10);
          ctx.fillStyle = '#0c70a8';
          ctx.font = '800 7.5px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('20L H2O', 0, -2.5);

          // Neck & blue cap
          ctx.fillStyle = '#48b6ee';
          ctx.fillRect(-10, -hh + 5, 20, 9);
          ctx.fillStyle = '#1565c0';
          this.roundRect(ctx, -11, -hh, 22, 7, 2);
          ctx.fill();

          ctx.strokeStyle = '#14446b';
          ctx.lineWidth = 2.1;
          this.roundRect(ctx, -hw + 3, -hh + 13, w - 6, h - 14, 10);
          ctx.stroke();
        }
        break;
      }

      case 'suitcase': {
        // Vintage hard-shell suitcase with buckled leather straps & travel sticker!
        const body = variant === 0 ? '#c98a32' : '#8a3948';
        const strap = variant === 0 ? '#5c3317' : '#d69c4e';
        ctx.fillStyle = body;
        this.roundRect(ctx, -hw, -hh + 3, w, h - 3, 6);
        ctx.fill();

        // Leather buckled straps
        ctx.fillStyle = strap;
        ctx.fillRect(-hw + 16, -hh + 3, 9, h - 3);
        ctx.fillRect(hw - 25, -hh + 3, 9, h - 3);
        ctx.fillStyle = '#ffcf56';
        ctx.fillRect(-hw + 15, -3, 11, 7);
        ctx.fillRect(hw - 26, -3, 11, 7);

        // Travel stickers!
        ctx.fillStyle = '#4ce8b4';
        ctx.beginPath();
        ctx.arc(-4, -2, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff5e1';
        ctx.font = '800 6px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('GOA', -4, -1.5);

        // Corner brass guards
        ctx.fillStyle = '#e0b85a';
        ctx.fillRect(-hw, -hh + 3, 8, 8);
        ctx.fillRect(hw - 8, -hh + 3, 8, 8);
        ctx.fillRect(-hw, hh - 8, 8, 8);
        ctx.fillRect(hw - 8, hh - 8, 8, 8);

        // Top handle
        ctx.strokeStyle = strap;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-14, -hh + 3);
        ctx.lineTo(-12, -hh - 5);
        ctx.lineTo(12, -hh - 5);
        ctx.lineTo(14, -hh + 3);
        ctx.stroke();

        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.2;
        this.roundRect(ctx, -hw, -hh + 3, w, h - 3, 6);
        ctx.stroke();
        break;
      }

      case 'router': {
        // Golden Router Crate — BONUS piece with glowing antennas & live Wi-Fi arcs!
        const pulse = 0.5 + 0.5 * Math.sin(time * 6);
        // Subtle golden aura
        ctx.save();
        ctx.globalAlpha = 0.25 + pulse * 0.2;
        ctx.fillStyle = '#ffcf56';
        this.roundRect(ctx, -hw - 5, -hh - 5, w + 10, h + 10, 10);
        ctx.fill();
        ctx.restore();

        // 3 Router antennas extending up!
        ctx.strokeStyle = '#1b2638';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        for (const ax of [-22, 0, 22]) {
          ctx.beginPath();
          ctx.moveTo(ax, -hh + 4);
          ctx.lineTo(ax * 1.15, -hh - 20);
          ctx.stroke();
          ctx.fillStyle = isTop ? '#4ce8b4' : '#5ce1ff';
          ctx.beginPath();
          ctx.arc(ax * 1.15, -hh - 21, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Animated mini Wi-Fi ripple from center antenna
        const wave = (time * 1.6) % 1;
        ctx.strokeStyle = `rgba(76, 232, 180, ${(1 - wave) * 0.78})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -hh - 21, 6 + wave * 28, Math.PI * 1.18, Math.PI * 1.82);
        ctx.stroke();

        // Padded golden crate body
        const g = ctx.createLinearGradient(-hw, -hh, hw, hh);
        g.addColorStop(0, '#ffe88a');
        g.addColorStop(0.5, '#ffbe3d');
        g.addColorStop(1, '#d98c1e');
        ctx.fillStyle = g;
        this.roundRect(ctx, -hw, -hh, w, h, 6);
        ctx.fill();

        // Sleek dark router face strip
        ctx.fillStyle = '#182236';
        this.roundRect(ctx, -hw + 10, -hh + 10, w - 20, 18, 4);
        ctx.fill();

        // Blinking cyan/mint status LEDs
        for (let i = 0; i < 5; i++) {
          const lit = Math.sin(time * 8 + i * 1.1) > -0.2;
          ctx.fillStyle = lit ? (i === 4 ? '#ffcf56' : '#4ce8b4') : '#293954';
          ctx.beginPath();
          ctx.arc(-hw + 22 + i * 12, -hh + 19, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = '#3b2406';
        ctx.font = '800 9.5px "Baloo 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('5G TURBO BOX', 0, hh - 10);

        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.4;
        this.roundRect(ctx, -hw, -hh, w, h, 6);
        ctx.stroke();
        break;
      }
    }
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    camY: number,
    scale: number,
    particles: Particle[]
  ): void {
    for (const pt of particles) {
      const p = this.worldToScreen(pt.x, pt.y, viewW, viewH, camY, scale);
      const t = pt.life / pt.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.alpha * (1 - t));
      ctx.translate(p.x, p.y);
      ctx.rotate(pt.angle);
      if (pt.shape === 'ring') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(1.5, 4 * (1 - t));
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * (0.4 + t * 2.1) * scale, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.shape === 'rect') {
        ctx.fillStyle = pt.color;
        ctx.fillRect(-pt.size * 0.6 * scale, -pt.size * 0.35 * scale, pt.size * 1.2 * scale, pt.size * 0.7 * scale);
      } else if (pt.shape === 'spark') {
        ctx.fillStyle = pt.color;
        ctx.fillRect(-pt.size * 1.4 * scale, -pt.size * 0.28 * scale, pt.size * 2.8 * scale, pt.size * 0.56 * scale);
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawFloatingTexts(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    camY: number,
    scale: number,
    texts: FloatingText[]
  ): void {
    for (const ft of texts) {
      const p = this.worldToScreen(ft.x, ft.y, viewW, viewH, camY, scale);
      const t = ft.life / ft.maxLife;
      const pop = t < 0.14 ? 0.6 + (t / 0.14) * 0.55 : t < 0.26 ? 1.15 - ((t - 0.14) / 0.12) * 0.15 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - Math.pow(t, 2.1));
      ctx.translate(p.x, p.y);
      ctx.scale(pop, pop);
      ctx.font = `800 ${Math.round(ft.size * clamp(scale, 0.8, 1.15))}px "Baloo 2", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = 'rgba(18, 16, 36, 0.88)';
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }
}
