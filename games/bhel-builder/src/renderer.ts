import { drawIngredientArt, drawIngredientChipIcon, INGREDIENT_LIST, INGREDIENTS } from './ingredients';
import type {
  CounterActionHitbox,
  FallingItem,
  FloatingText,
  GameMode,
  IngredientId,
  Layout,
  Order,
  Particle,
  StackedLayer,
} from './types';

export interface RenderState {
  time: number;
  mode: GameMode;
  layout: Layout;
  wave: number;
  crispness: number;
  order: Order | null;
  nextOrder: Order | null;
  layers: StackedLayer[];
  falling: FallingItem[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  coneAngle: number;
  coneSquash: number;
  criticalAngle: number;
  stabilityGlow: number;
  freshGlow: number;
  spillProgress: number; // 0 = normal, >0 = tipping/spilled
  shakeX: number;
  shakeY: number;
  bellPress: number; // 0..1
  bellRingAlpha: number;
  hoveredBowl: IngredientId | null;
  hoveredAction: CounterActionHitbox['id'] | null;
  pressedBowl: IngredientId | null;
  pressedBowlTimer: number;
  combo: number;
  nudgeDir: number; // -1, 0, 1
  pointerActive: boolean;
  ticketBump: number;
  serveFlash: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}

interface Firefly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  r: number;
}

export function computeLayout(width: number, height: number): Layout {
  const isPortrait = width < 740 || height > width * 1.15;
  const scale = Math.max(0.72, Math.min(1.22, Math.min(width / 1180, height / 700)));

  if (isPortrait) {
    const railY = 64;
    const ticketH = 112;
    const counterY = Math.round(height * 0.62);
    const coneHeight = Math.max(132, Math.min(185, (counterY - (railY + ticketH)) * 0.68));
    const conePivotX = width * 0.5;
    const conePivotY = counterY + 12;
    const coneTopHalfW = coneHeight * 0.34;
    const coneBottomHalfW = coneHeight * 0.08;

    const ticketW = Math.min(width - 28, 430);
    const ticketRect = { x: (width - ticketW) * 0.5, y: railY + 8, w: ticketW, h: ticketH };
    const nextTicketRect = { x: width + 100, y: railY, w: 0, h: 0 };

    // Two compact rows of bowls on portrait mobile
    const row1Count = 4;
    const row2Count = 3;
    const usableW = width - 24;
    const rx = Math.max(29, Math.min(44, usableW / (row1Count * 2.38)));
    const ry = rx * 0.62;
    const availH = height - counterY - 58;
    const row1Y = counterY + Math.max(54, availH * 0.42);
    const row2Y = Math.min(height - 52, row1Y + ry * 2.45 + 14);

    const bowls = INGREDIENT_LIST.map((def, idx) => {
      const inFirst = idx < row1Count;
      const col = inFirst ? idx : idx - row1Count;
      const count = inFirst ? row1Count : row2Count;
      const spacing = Math.min(rx * 2.45, usableW / count);
      const totalRowW = spacing * (count - 1);
      const cx = width * 0.5 - totalRowW * 0.5 + col * spacing;
      const cy = inFirst ? row1Y : row2Y;
      return { id: def.id, cx, cy, rx, ry, key: def.key };
    });

    const actionY = counterY - 26;
    const actions: CounterActionHitbox[] = [
      { id: 'undo', cx: Math.max(42, conePivotX - coneTopHalfW - 62), cy: actionY, r: 22, label: 'Undo', keyHint: 'Z' },
      { id: 'clear', cx: Math.max(42, conePivotX - coneTopHalfW - 16), cy: actionY + 42, r: 19, label: 'Clear', keyHint: 'C' },
      { id: 'bell', cx: Math.min(width - 46, conePivotX + coneTopHalfW + 52), cy: actionY + 12, r: 28, label: 'Serve', keyHint: 'Space' },
    ];

    return {
      width,
      height,
      isPortrait,
      counterY,
      railY,
      conePivotX,
      conePivotY,
      coneHeight,
      coneTopHalfW,
      coneBottomHalfW,
      ticketRect,
      nextTicketRect,
      bowls,
      actions,
      scale,
    };
  }

  // Landscape desktop / tablet layout
  const railY = Math.max(66, Math.min(82, height * 0.115));
  const counterY = Math.round(height * 0.675);
  const coneHeight = Math.max(152, Math.min(228, height * 0.315));
  const conePivotX = width * 0.5;
  const conePivotY = counterY + Math.round(18 * scale);
  const coneTopHalfW = coneHeight * 0.35;
  const coneBottomHalfW = coneHeight * 0.085;

  const ticketW = Math.max(216, Math.min(276, width * 0.225));
  const ticketH = Math.max(255, Math.min(340, counterY - railY - 38));
  const ticketRect = {
    x: Math.max(20, Math.min(width * 0.055, (conePivotX - coneTopHalfW - ticketW) * 0.42)),
    y: railY + 12,
    w: ticketW,
    h: ticketH,
  };

  const nextW = Math.max(145, Math.min(182, ticketW * 0.68));
  const nextH = Math.min(175, ticketH * 0.58);
  const nextTicketRect = {
    x: Math.min(width - nextW - 22, width - nextW - Math.max(22, width * 0.045)),
    y: railY + 12,
    w: nextW,
    h: nextH,
  };

  // Counter action buttons flanking the brass cone holder
  const actionY = counterY + Math.round(30 * scale);
  const bellOffset = Math.min(width * 0.24, Math.max(132, coneTopHalfW + 86 * scale));
  const leftBase = Math.max(115, conePivotX - bellOffset);
  const actions: CounterActionHitbox[] = [
    { id: 'undo', cx: leftBase - 22 * scale, cy: actionY, r: Math.round(24 * scale), label: 'Undo', keyHint: 'Z' },
    { id: 'clear', cx: leftBase + 46 * scale, cy: actionY, r: Math.round(24 * scale), label: 'Clear', keyHint: 'C' },
    { id: 'bell', cx: Math.min(width - 70, conePivotX + bellOffset), cy: actionY - 2, r: Math.round(34 * scale), label: 'SERVE', keyHint: 'Space' },
  ];

  // Single elegant row of 7 stainless-steel katori bowls across front deck of counter
  const deckTop = actionY + Math.round(44 * scale);
  const deckBottom = height - 38;
  const bowlCY = (deckTop + deckBottom) * 0.5 - 2;
  const usableW = Math.min(width - 52, 1080);
  const maxStep = usableW / INGREDIENT_LIST.length;
  const rx = Math.max(36, Math.min(54 * scale, maxStep * 0.42));
  const ry = rx * 0.55;
  const step = Math.min(rx * 2.52, usableW / INGREDIENT_LIST.length);
  const startX = width * 0.5 - step * ((INGREDIENT_LIST.length - 1) * 0.5);

  const bowls = INGREDIENT_LIST.map((def, idx) => ({
    id: def.id,
    cx: startX + idx * step,
    cy: bowlCY,
    rx,
    ry,
    key: def.key,
  }));

  return {
    width,
    height,
    isPortrait,
    counterY,
    railY,
    conePivotX,
    conePivotY,
    coneHeight,
    coneTopHalfW,
    coneBottomHalfW,
    ticketRect,
    nextTicketRect,
    bowls,
    actions,
    scale,
  };
}

export class GameRenderer {
  private stars: Star[] = [];
  private fireflies: Firefly[] = [];
  private paperPattern: CanvasPattern | null = null;
  private initializedFor = { w: 0, h: 0 };

  constructor() {
    for (let i = 0; i < 62; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random() * 0.46,
        r: 0.7 + Math.random() * 1.5,
        phase: Math.random() * Math.PI * 2,
        speed: 0.8 + Math.random() * 1.8,
      });
    }
    for (let i = 0; i < 16; i++) {
      this.fireflies.push({
        x: Math.random(),
        y: 0.16 + Math.random() * 0.48,
        vx: (Math.random() - 0.5) * 0.012,
        vy: (Math.random() - 0.5) * 0.008,
        phase: Math.random() * Math.PI * 2,
        r: 1.5 + Math.random() * 1.8,
      });
    }
  }

  private ensurePaperPattern(ctx: CanvasRenderingContext2D): void {
    if (this.paperPattern) return;
    const off = document.createElement('canvas');
    off.width = 128;
    off.height = 128;
    const octx = off.getContext('2d');
    if (!octx) return;

    // Warm vintage folded newspaper stock
    octx.fillStyle = '#E8D9BE';
    octx.fillRect(0, 0, 128, 128);

    // Subtle paper fiber noise
    for (let i = 0; i < 240; i++) {
      octx.fillStyle = i % 2 === 0 ? 'rgba(130, 98, 60, 0.055)' : 'rgba(255, 250, 238, 0.14)';
      octx.fillRect(Math.random() * 128, Math.random() * 128, 1.8, 1.2);
    }

    // Faux newsprint columns & miniature headline blocks
    octx.fillStyle = 'rgba(62, 56, 48, 0.24)';
    octx.fillRect(10, 12, 50, 5);
    octx.fillRect(72, 62, 46, 4);

    octx.fillStyle = 'rgba(72, 64, 54, 0.15)';
    for (let col = 0; col < 3; col++) {
      const cx = 10 + col * 38;
      for (let line = 0; line < 14; line++) {
        const y = 24 + line * 7;
        const w = 26 + ((col * 17 + line * 11) % 8);
        if (y > 58 && y < 70 && col >= 1) continue;
        octx.fillRect(cx, y, Math.min(31, w), 2.1);
      }
    }
    // Thin vertical column divider
    octx.fillStyle = 'rgba(84, 72, 58, 0.14)';
    octx.fillRect(45, 22, 1, 98);
    octx.fillRect(83, 22, 1, 98);

    // Gentle masala tint smudge
    const smudge = octx.createRadialGradient(90, 32, 2, 90, 32, 26);
    smudge.addColorStop(0, 'rgba(196, 134, 48, 0.14)');
    smudge.addColorStop(1, 'rgba(196, 134, 48, 0)');
    octx.fillStyle = smudge;
    octx.fillRect(0, 0, 128, 128);

    this.paperPattern = ctx.createPattern(off, 'repeat');
  }

  render(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const { layout, time } = state;
    const { width, height } = layout;

    if (this.initializedFor.w !== width || this.initializedFor.h !== height) {
      this.initializedFor = { w: width, h: height };
    }
    this.ensurePaperPattern(ctx);

    ctx.save();
    ctx.translate(state.shakeX, state.shakeY);

    // 1. Midnight Chaupati Beach Backdrop
    this.drawSkyAndSea(ctx, layout, time);

    // 2. Distant Skyline & Queen's Necklace Lights
    this.drawSkyline(ctx, layout, time);

    // 3. Stall Canopy, Warm Lanterns & Edison String Lights
    this.drawStallAtmosphere(ctx, layout, time);

    // 4. Fireflies / Warm Lantern Motes
    this.drawFireflies(ctx, layout, time);

    // 5. Brass Rail & Hanging Order Tickets (in gameplay / paused / gameover)
    if (state.mode !== 'title') {
      this.drawBrassRailAndTickets(ctx, state);
    } else {
      // Decorative empty warm brass rail with string charm in title mode
      this.drawBrassRailOnly(ctx, layout);
    }

    // 6. Stainless Steel Snack Cart Counter (back surface behind cone stand)
    this.drawCounterBack(ctx, layout, time);

    // 7. Newspaper Paper Cone + Stacked Ingredients
    this.drawConeSystem(ctx, state);

    // 8. Front lip of Counter + Action Props (Undo / Clear / Brass Bell) + 7 Katori Bowls
    this.drawCounterFrontProps(ctx, state);

    // 9. Falling Ingredients arcing into cone
    this.drawFallingItems(ctx, state);

    // 10. Particles (crunch crumbs, splashes, lime fizz, golden confetti)
    this.drawParticles(ctx, state.particles);

    // 11. Floating Ratings & Callouts
    this.drawFloatingTexts(ctx, state.floatingTexts);

    // 12. Subtle Serve Success Warm Flash
    if (state.serveFlash > 0.01) {
      ctx.fillStyle = `rgba(255, 224, 130, ${state.serveFlash * 0.16})`;
      ctx.fillRect(-10, -10, width + 20, height + 20);
    }

    // 13. Soft edge vignette for cozy framing
    const vig = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      Math.min(width, height) * 0.3,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.78
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6, 8, 22, 0.38)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    ctx.restore();
  }

  private drawSkyAndSea(ctx: CanvasRenderingContext2D, layout: Layout, time: number): void {
    const { width, height, counterY } = layout;
    const horizonY = counterY - Math.max(92, height * 0.145);

    // Rich midnight indigo -> deep ocean teal -> warm distant Chaupati horizon glow
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, '#09112A');
    skyGrad.addColorStop(0.5, '#122248');
    skyGrad.addColorStop(0.84, '#243558');
    skyGrad.addColorStop(1, '#583A4A');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-12, -12, width + 24, horizonY + 14);

    // Warm horizon amber mist behind stall
    const glow = ctx.createRadialGradient(width * 0.5, horizonY, 20, width * 0.5, horizonY, width * 0.65);
    glow.addColorStop(0, 'rgba(255, 168, 86, 0.24)');
    glow.addColorStop(0.5, 'rgba(240, 120, 74, 0.08)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, horizonY + 20);

    // Twinkling stars
    for (const s of this.stars) {
      const tw = 0.45 + 0.55 * Math.sin(time * s.speed + s.phase);
      ctx.fillStyle = `rgba(255, 246, 220, ${tw * 0.85})`;
      ctx.beginPath();
      ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft glowing crescent moon on right sky
    const moonX = width * 0.76;
    const moonY = Math.max(88, height * 0.16);
    const moonHalo = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 74);
    moonHalo.addColorStop(0, 'rgba(255, 242, 198, 0.35)');
    moonHalo.addColorStop(0.5, 'rgba(255, 228, 170, 0.09)');
    moonHalo.addColorStop(1, 'rgba(255, 228, 170, 0)');
    ctx.fillStyle = moonHalo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 74, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(moonX, moonY);
    ctx.fillStyle = '#FFF1C6';
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#122248';
    ctx.beginPath();
    ctx.arc(8, -5, 16.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Arabian Sea
    const seaGrad = ctx.createLinearGradient(0, horizonY, 0, counterY);
    seaGrad.addColorStop(0, '#1B2D52');
    seaGrad.addColorStop(0.45, '#112540');
    seaGrad.addColorStop(1, '#2D2421');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, horizonY, width, counterY - horizonY + 8);

    // Moonlight shimmer path on the ocean
    for (let i = 0; i < 16; i++) {
      const f = i / 16;
      const wy = horizonY + 6 + f * (counterY - horizonY - 38);
      const spread = 18 + f * 58;
      const drift = Math.sin(time * 1.4 + i * 0.9) * 8;
      ctx.fillStyle = `rgba(255, 236, 178, ${0.34 - f * 0.22})`;
      ctx.beginPath();
      ctx.roundRect(moonX - spread * 0.5 + drift, wy, spread * (0.6 + 0.4 * Math.sin(time * 2 + i)), 2.5, 2);
      ctx.fill();
    }

    // Gentle sparkling wavelets
    ctx.strokeStyle = 'rgba(130, 188, 224, 0.22)';
    ctx.lineWidth = 1.5;
    for (let r = 0; r < 5; r++) {
      const wy = horizonY + 14 + r * ((counterY - horizonY - 40) / 5);
      ctx.beginPath();
      for (let x = 0; x <= width; x += 28) {
        const y = wy + Math.sin(x * 0.022 + time * 1.1 + r * 1.7) * 2.5;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Warm Chaupati beach sand strip just behind counter
    const sandY = counterY - 26;
    const sandGrad = ctx.createLinearGradient(0, sandY, 0, counterY + 6);
    sandGrad.addColorStop(0, '#5A3F2B');
    sandGrad.addColorStop(1, '#39271B');
    ctx.fillStyle = sandGrad;
    ctx.fillRect(0, sandY, width, 34);
  }

  private drawSkyline(ctx: CanvasRenderingContext2D, layout: Layout, time: number): void {
    const { width, counterY, height } = layout;
    const horizonY = counterY - Math.max(92, height * 0.145);

    // Subtle distant Mumbai high-rise silhouettes on left & right flanks
    ctx.fillStyle = '#0E1933';
    const buildings = [
      { x: 0.02, w: 0.045, h: 52 },
      { x: 0.07, w: 0.032, h: 38 },
      { x: 0.11, w: 0.04, h: 66 },
      { x: 0.16, w: 0.03, h: 42 },
      { x: 0.2, w: 0.035, h: 28 },
      { x: 0.78, w: 0.034, h: 34 },
      { x: 0.82, w: 0.042, h: 56 },
      { x: 0.87, w: 0.038, h: 44 },
      { x: 0.92, w: 0.055, h: 68 },
    ];
    for (const b of buildings) {
      const bx = b.x * width;
      const bw = b.w * width;
      ctx.fillRect(bx, horizonY - b.h, bw, b.h + 2);
      // Warm tiny apartment lights
      ctx.fillStyle = 'rgba(255, 206, 128, 0.45)';
      for (let wy = horizonY - b.h + 8; wy < horizonY - 6; wy += 9) {
        for (let wx = bx + 5; wx < bx + bw - 6; wx += 8) {
          if (Math.sin(wx * 1.7 + wy * 2.3) > 0.22) {
            ctx.fillRect(wx, wy, 3, 4);
          }
        }
      }
      ctx.fillStyle = '#0E1933';
    }

    // Marine Drive "Queen's Necklace" curved golden pearls along horizon!
    const beadCount = Math.max(24, Math.floor(width / 26));
    for (let i = 0; i < beadCount; i++) {
      const t = i / (beadCount - 1);
      const bx = t * width;
      const curve = Math.sin(t * Math.PI) * 5;
      const by = horizonY - 1 + curve;
      const flicker = 0.75 + 0.25 * Math.sin(time * 2.6 + i * 1.4);
      ctx.fillStyle = `rgba(255, 208, 122, ${flicker * 0.78})`;
      ctx.beginPath();
      ctx.arc(bx, by, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 190, 96, ${flicker * 0.16})`;
      ctx.beginPath();
      ctx.arc(bx, by, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawStallAtmosphere(ctx: CanvasRenderingContext2D, layout: Layout, time: number): void {
    const { width, counterY } = layout;

    // Stall wooden side posts flanking the cart
    const postW = 14;
    ctx.fillStyle = '#3B2316';
    ctx.fillRect(0, 0, postW, counterY);
    ctx.fillRect(width - postW, 0, postW, counterY);
    ctx.fillStyle = 'rgba(255, 186, 102, 0.22)';
    ctx.fillRect(postW - 2, 0, 2, counterY);
    ctx.fillRect(width - postW, 0, 2, counterY);

    // Overhead Chaupati scalloped canopy valance
    const canopyH = 26;
    const stripeW = 44;
    const numStripes = Math.ceil(width / stripeW) + 1;
    for (let i = 0; i < numStripes; i++) {
      const sx = i * stripeW;
      ctx.fillStyle = i % 2 === 0 ? '#A83226' : '#E89B2D';
      ctx.fillRect(sx, 0, stripeW, canopyH - 8);
      ctx.beginPath();
      ctx.arc(sx + stripeW * 0.5, canopyH - 8, stripeW * 0.5, 0, Math.PI);
      ctx.fill();
    }
    // Deep canopy shadow edge
    ctx.fillStyle = 'rgba(12, 8, 18, 0.35)';
    ctx.fillRect(0, 0, width, 10);

    // Warm Edison string lights draped in twin catenary curves
    const sway = Math.sin(time * 0.85) * 4;
    const strands = [
      { x0: -6, y0: 24, x1: width * 0.52, y1: 18, sag: 34 + sway, bulbs: 9 },
      { x0: width * 0.48, y0: 18, x1: width + 6, y1: 24, sag: 36 - sway, bulbs: 9 },
    ];

    ctx.strokeStyle = '#241812';
    ctx.lineWidth = 2;
    for (const s of strands) {
      const midX = (s.x0 + s.x1) * 0.5;
      const midY = (s.y0 + s.y1) * 0.5 + s.sag;
      ctx.beginPath();
      ctx.moveTo(s.x0, s.y0);
      ctx.quadraticCurveTo(midX, midY, s.x1, s.y1);
      ctx.stroke();

      for (let i = 1; i < s.bulbs; i++) {
        const t = i / s.bulbs;
        const bx = (1 - t) * (1 - t) * s.x0 + 2 * (1 - t) * t * midX + t * t * s.x1;
        const by = (1 - t) * (1 - t) * s.y0 + 2 * (1 - t) * t * midY + t * t * s.y1;
        const flicker = 0.84 + 0.16 * Math.sin(time * 3.1 + i * 2.2 + s.x0);

        // Warm bloom
        const bloom = ctx.createRadialGradient(bx, by + 5, 1, bx, by + 5, 24);
        bloom.addColorStop(0, `rgba(255, 218, 128, ${0.42 * flicker})`);
        bloom.addColorStop(1, 'rgba(255, 178, 72, 0)');
        ctx.fillStyle = bloom;
        ctx.beginPath();
        ctx.arc(bx, by + 5, 24, 0, Math.PI * 2);
        ctx.fill();

        // Socket + glass bulb
        ctx.fillStyle = '#332419';
        ctx.fillRect(bx - 2.5, by - 1, 5, 4);
        ctx.fillStyle = `rgba(255, 242, 188, ${0.95 * flicker})`;
        ctx.beginPath();
        ctx.arc(bx, by + 6, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Two cozy hanging brass lanterns flanking the counter sides (landscape only)
    if (!layout.isPortrait) {
      this.drawHangingLantern(ctx, 42, counterY - 122, time, 0);
      this.drawHangingLantern(ctx, width - 42, counterY - 122, time, 1.8);
    }
  }

  private drawHangingLantern(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    time: number,
    phase: number
  ): void {
    const sway = Math.sin(time * 1.1 + phase) * 0.06;
    ctx.save();
    ctx.translate(x, y - 34);
    ctx.rotate(sway);

    // Chain
    ctx.strokeStyle = '#6E4E24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, 12);
    ctx.stroke();

    // Warm wide halo
    const flicker = 0.88 + 0.12 * Math.sin(time * 6.5 + phase);
    const halo = ctx.createRadialGradient(0, 28, 4, 0, 28, 86);
    halo.addColorStop(0, `rgba(255, 192, 92, ${0.34 * flicker})`);
    halo.addColorStop(0.5, `rgba(255, 148, 52, ${0.1 * flicker})`);
    halo.addColorStop(1, 'rgba(255, 148, 52, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 28, 86, 0, Math.PI * 2);
    ctx.fill();

    // Brass cap & base
    ctx.fillStyle = '#B88435';
    ctx.beginPath();
    ctx.moveTo(-14, 14);
    ctx.lineTo(14, 14);
    ctx.lineTo(8, 8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();

    // Glass lantern glow
    ctx.fillStyle = '#FFE4A3';
    ctx.beginPath();
    ctx.roundRect(-10, 14, 20, 24, 5);
    ctx.fill();
    ctx.strokeStyle = '#8F6022';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#8F6022';
    ctx.fillRect(-12, 38, 24, 5);

    ctx.restore();
  }

  private drawFireflies(ctx: CanvasRenderingContext2D, layout: Layout, time: number): void {
    for (const f of this.fireflies) {
      const fx = ((f.x + time * f.vx) % 1 + 1) % 1;
      const fy = ((f.y + Math.sin(time * 0.7 + f.phase) * 0.02 + 1) % 0.62);
      const alpha = (0.35 + 0.65 * Math.sin(time * 2.2 + f.phase)) * 0.52;
      ctx.fillStyle = `rgba(255, 228, 148, ${alpha})`;
      ctx.beginPath();
      ctx.arc(fx * layout.width, fy * layout.height, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawBrassRailOnly(ctx: CanvasRenderingContext2D, layout: Layout): void {
    const { width, railY } = layout;
    const railGrad = ctx.createLinearGradient(0, railY - 4, 0, railY + 5);
    railGrad.addColorStop(0, '#F5D47A');
    railGrad.addColorStop(0.5, '#C49033');
    railGrad.addColorStop(1, '#754F14');
    ctx.fillStyle = railGrad;
    ctx.fillRect(10, railY - 3, width - 20, 7);
    ctx.fillStyle = 'rgba(255, 248, 210, 0.5)';
    ctx.fillRect(10, railY - 2, width - 20, 1.5);
  }

  private drawBrassRailAndTickets(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const { layout, order, nextOrder, layers, wave } = state;
    this.drawBrassRailOnly(ctx, layout);

    // Draw upcoming ticket peeking on right side (landscape)
    if (nextOrder && !layout.isPortrait && layout.nextTicketRect.w > 0) {
      this.drawMiniNextTicket(ctx, layout.nextTicketRect, nextOrder, layout.railY, state.time);
    }

    // Draw active order ticket hanging on left (landscape) or top-center (portrait)
    if (order) {
      this.drawActiveTicket(ctx, layout, order, layers, wave, state.time, state.ticketBump);
    }
  }

  private drawMiniNextTicket(
    ctx: CanvasRenderingContext2D,
    rect: { x: number; y: number; w: number; h: number },
    order: Order,
    railY: number,
    time: number
  ): void {
    const sway = Math.sin(time * 1.15 + 1.2) * 0.025;
    ctx.save();
    ctx.translate(rect.x + rect.w * 0.5, railY + 2);
    ctx.rotate(sway);
    ctx.globalAlpha = 0.78;

    // Brass clip
    ctx.fillStyle = '#E0B24C';
    ctx.fillRect(-10, -6, 20, 14);

    // Card
    const hw = rect.w * 0.5;
    ctx.fillStyle = '#EFE3C9';
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.roundRect(-hw, 6, rect.w, rect.h, [4, 4, 10, 10]);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#9C5C24';
    ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NEXT UP', 0, 24);

    ctx.fillStyle = '#2C2118';
    ctx.font = '700 13px "Baloo 2", sans-serif';
    ctx.fillText(order.title, 0, 42, rect.w - 18);

    // Compact row of mini chips (bottom -> top)
    const maxPerRow = 4;
    const r = 10;
    const gap = 25;
    order.recipe.forEach((id, idx) => {
      const row = Math.floor(idx / maxPerRow);
      const col = idx % maxPerRow;
      const inRow = Math.min(maxPerRow, order.recipe.length - row * maxPerRow);
      const cx = (col - (inRow - 1) * 0.5) * gap;
      const cy = 68 + row * 28;
      drawIngredientChipIcon(ctx, id, cx, cy, r);
    });

    ctx.fillStyle = '#6E5A45';
    ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${order.recipe.length} layers`, 0, rect.h - 10);

    ctx.restore();
  }

  private drawActiveTicket(
    ctx: CanvasRenderingContext2D,
    layout: Layout,
    order: Order,
    layers: StackedLayer[],
    _wave: number,
    time: number,
    ticketBump: number
  ): void {
    const r = layout.ticketRect;
    const breeze = Math.sin(time * 1.45) * 0.018;
    const enterDrop = (1 - order.enterProgress) * -28;
    const totalAngle = order.swingAngle + breeze + Math.sin(ticketBump * Math.PI) * 0.05;

    ctx.save();
    ctx.translate(r.x + r.w * 0.5, layout.railY + 2 + enterDrop);
    ctx.rotate(totalAngle);

    // Brass clip ring
    ctx.fillStyle = '#9C6B1D';
    ctx.beginPath();
    ctx.roundRect(-24, -8, 48, 12, 4);
    ctx.fill();
    ctx.fillStyle = '#F7DA82';
    ctx.beginPath();
    ctx.roundRect(-18, -5, 36, 12, 3);
    ctx.fill();

    // Ticket body shadow + warm cream cardstock
    const hw = r.w * 0.5;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#FFF6E3';
    ctx.beginPath();
    ctx.roundRect(-hw, 8, r.w, r.h, [6, 6, 12, 12]);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Warm dashed border accent
    ctx.strokeStyle = 'rgba(182, 126, 56, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.roundRect(-hw + 6, 14, r.w - 12, r.h - 16, 8);
    ctx.stroke();
    ctx.setLineDash([]);

    // Red top ticket strip
    ctx.fillStyle = '#C9442E';
    ctx.beginPath();
    ctx.roundRect(-hw + 1, 9, r.w - 2, 22, [5, 5, 0, 0]);
    ctx.fill();

    ctx.fillStyle = '#FFF6E3';
    ctx.font = '800 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`ORDER #${order.id}`, -hw + 12, 24);
    ctx.textAlign = 'right';
    ctx.fillText(`${order.recipe.length} LAYERS`, hw - 12, 24);

    if (layout.isPortrait) {
      // Compact horizontal portrait ticket layout
      ctx.textAlign = 'left';
      ctx.fillStyle = '#2B1B12';
      ctx.font = '800 15px "Baloo 2", sans-serif';
      ctx.fillText(order.title, -hw + 12, 48, r.w - 24);

      const n = order.recipe.length;
      const chipR = Math.min(13, (r.w - 34) / (n * 2.5));
      const step = Math.min(38, (r.w - 34) / Math.max(1, n));
      const startX = -((n - 1) * step) * 0.5;
      const cy = 67;

      // Arrow hint: Left = bottom, Right = top
      order.recipe.forEach((id, idx) => {
        const cx = startX + idx * step;
        const matched = idx < layers.length && layers[idx].id === id;
        const wrong = idx < layers.length && layers[idx].id !== id;
        const isNext = idx === layers.length;

        if (isNext) {
          const pulse = 1 + Math.sin(time * 7) * 0.1;
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(cx, cy, (chipR + 4) * pulse, 0, Math.PI * 2);
          ctx.stroke();
        }
        drawIngredientChipIcon(ctx, id, cx, cy, chipR);
        // Key badge
        ctx.fillStyle = '#2B1B12';
        ctx.beginPath();
        ctx.arc(cx + chipR * 0.72, cy + chipR * 0.68, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFF7E8';
        ctx.font = '800 8px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(INGREDIENTS[id].key), cx + chipR * 0.72, cy + chipR * 0.68 + 3);

        if (matched) {
          ctx.fillStyle = '#16A34A';
          ctx.beginPath();
          ctx.arc(cx - chipR * 0.7, cy - chipR * 0.65, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFF';
          ctx.font = '800 8px sans-serif';
          ctx.fillText('✓', cx - chipR * 0.7, cy - chipR * 0.65 + 3);
        } else if (wrong) {
          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.arc(cx - chipR * 0.7, cy - chipR * 0.65, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFF';
          ctx.font = '800 8px sans-serif';
          ctx.fillText('✕', cx - chipR * 0.7, cy - chipR * 0.65 + 3);
        }
      });

      ctx.fillStyle = '#7C6248';
      ctx.font = '700 9px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BOTTOM → TOP', 0, r.h - 10);
    } else {
      // Classic hanging vertical ticket: bottom layer at BOTTOM, top layer at TOP!
      ctx.textAlign = 'center';
      ctx.fillStyle = '#2B1B12';
      ctx.font = '800 19px "Baloo 2", sans-serif';
      ctx.fillText(order.title, 0, 52, r.w - 22);

      ctx.fillStyle = '#7B5E42';
      ctx.font = 'italic 600 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`"${order.note}"`, 0, 68, r.w - 24);

      // Divider
      ctx.strokeStyle = 'rgba(130, 92, 48, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-hw + 16, 77);
      ctx.lineTo(hw - 16, 77);
      ctx.stroke();

      // Recipe list rendered bottom -> top
      const n = order.recipe.length;
      const listTop = 84;
      const listBottom = r.h - 32;
      const avail = listBottom - listTop;
      const rowH = Math.min(28, avail / Math.max(1, n));
      const totalH = rowH * n;
      const baseBottom = listTop + (avail + totalH) * 0.5;

      order.recipe.forEach((id, idx) => {
        const def = INGREDIENTS[id];
        // idx 0 = bottom of cone = lowest row
        const rowCY = baseBottom - (idx + 0.5) * rowH;
        const matched = idx < layers.length && layers[idx].id === id;
        const wrong = idx < layers.length && layers[idx].id !== id;
        const isNext = idx === layers.length;

        // Highlight active next row
        if (isNext) {
          const pulse = 0.2 + 0.14 * Math.sin(time * 6.5);
          ctx.fillStyle = `rgba(245, 158, 11, ${pulse})`;
          ctx.beginPath();
          ctx.roundRect(-hw + 13, rowCY - rowH * 0.44, r.w - 26, rowH * 0.88, 6);
          ctx.fill();
          // Tiny golden arrow
          ctx.fillStyle = '#D97706';
          ctx.font = '800 12px sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText('▶', -hw + 15, rowCY + 4);
        } else if (matched) {
          ctx.fillStyle = 'rgba(22, 163, 74, 0.12)';
          ctx.beginPath();
          ctx.roundRect(-hw + 13, rowCY - rowH * 0.42, r.w - 26, rowH * 0.84, 6);
          ctx.fill();
        } else if (wrong) {
          ctx.fillStyle = 'rgba(220, 38, 38, 0.13)';
          ctx.beginPath();
          ctx.roundRect(-hw + 13, rowCY - rowH * 0.42, r.w - 26, rowH * 0.84, 6);
          ctx.fill();
        }

        const chipX = -hw + 38;
        drawIngredientChipIcon(ctx, id, chipX, rowCY, Math.min(10.5, rowH * 0.39));

        ctx.textAlign = 'left';
        ctx.fillStyle = matched ? '#166534' : wrong ? '#991B1B' : '#2C1D13';
        ctx.font = `${isNext ? '800' : '700'} ${rowH < 23 ? 11.5 : 12.5}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(def.shortName, chipX + 16, rowCY + 4);

        // Right-side status or keycap badge
        if (matched) {
          ctx.textAlign = 'right';
          ctx.fillStyle = '#16A34A';
          ctx.font = '800 13px sans-serif';
          ctx.fillText('✓', hw - 18, rowCY + 4.5);
        } else if (wrong) {
          ctx.textAlign = 'right';
          ctx.fillStyle = '#DC2626';
          ctx.font = '800 12px sans-serif';
          ctx.fillText('✕', hw - 18, rowCY + 4);
        } else {
          ctx.fillStyle = isNext ? '#B45309' : '#6A533C';
          ctx.beginPath();
          ctx.roundRect(hw - 34, rowCY - 8.5, 18, 17, 4);
          ctx.fill();
          ctx.textAlign = 'center';
          ctx.fillStyle = '#FFF8E8';
          ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
          ctx.fillText(String(def.key), hw - 25, rowCY + 3.5);
        }
      });

      // Ready-to-serve golden stamp cue!
      const allExact =
        layers.length === order.recipe.length &&
        order.recipe.every((id, idx) => layers[idx].id === id);
      if (allExact) {
        const pulse = 1 + Math.sin(time * 8) * 0.06;
        ctx.save();
        ctx.translate(0, r.h - 15);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = '#16A34A';
        ctx.beginPath();
        ctx.roundRect(-58, -10, 116, 20, 10);
        ctx.fill();
        ctx.fillStyle = '#FFF';
        ctx.textAlign = 'center';
        ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('RING BELL! SPACE', 0, 3.5);
        ctx.restore();
      } else {
        ctx.fillStyle = '#8C7052';
        ctx.font = '700 9px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('▲ BUILD BOTTOM TO TOP ▲', 0, r.h - 14);
      }
    }

    // Patience progress bar across bottom edge of ticket
    const pct = Math.max(0, Math.min(1, order.patience / Math.max(1, order.patienceMax)));
    const barW = r.w - 20;
    const barX = -hw + 10;
    const barY = r.h - 2;
    ctx.fillStyle = 'rgba(70, 50, 30, 0.16)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, 6, 3);
    ctx.fill();

    const urgent = pct < 0.28;
    const barColor = urgent
      ? (Math.sin(time * 12) > 0 ? '#EF4444' : '#F97316')
      : pct < 0.55
        ? '#F59E0B'
        : '#10B981';
    ctx.fillStyle = barColor;
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW * pct, 6, 3);
    ctx.fill();

    ctx.restore();
  }

  private drawCounterBack(ctx: CanvasRenderingContext2D, layout: Layout, time: number): void {
    const { width, height, counterY } = layout;

    // Brushed stainless-steel tabletop
    const topGrad = ctx.createLinearGradient(0, counterY, 0, height);
    topGrad.addColorStop(0, '#9DA8B4');
    topGrad.addColorStop(0.08, '#CDD6DF');
    topGrad.addColorStop(0.28, '#95A2AF');
    topGrad.addColorStop(0.75, '#687481');
    topGrad.addColorStop(1, '#444E58');
    ctx.fillStyle = topGrad;
    ctx.fillRect(-10, counterY, width + 20, height - counterY + 20);

    // Warm lantern specular sheen reflected softly across stainless counter
    const sheen = ctx.createRadialGradient(width * 0.5, counterY + 26, 20, width * 0.5, counterY + 26, width * 0.48);
    const shimmer = 0.2 + 0.04 * Math.sin(time * 2.2);
    sheen.addColorStop(0, `rgba(255, 214, 148, ${shimmer})`);
    sheen.addColorStop(0.6, 'rgba(255, 190, 120, 0.06)');
    sheen.addColorStop(1, 'rgba(255, 190, 120, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, counterY, width, 120);

    // Crisp steel front edge highlight
    ctx.fillStyle = '#EAF0F6';
    ctx.fillRect(0, counterY, width, 3.5);
    ctx.fillStyle = '#4B5563';
    ctx.fillRect(0, counterY + 3.5, width, 2);

    // Subtle horizontal brushed-metal texture lines
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = counterY + 14; y < height; y += 11) {
      ctx.fillRect(0, y, width, 1);
    }

    // Back steel guardrail backsplash accent
    ctx.fillStyle = 'rgba(30, 38, 48, 0.35)';
    ctx.fillRect(0, counterY - 5, width, 5);
  }

  private drawConeSystem(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const {
      layout,
      layers,
      coneAngle,
      coneSquash,
      criticalAngle,
      stabilityGlow,
      freshGlow,
      spillProgress,
      time,
    } = state;
    const { conePivotX: px, conePivotY: py, coneHeight: h, coneTopHalfW: topHW, coneBottomHalfW: botHW } = layout;

    // Contact shadow on steel counter beneath the brass stand
    ctx.fillStyle = 'rgba(18, 24, 34, 0.42)';
    ctx.beginPath();
    ctx.ellipse(px, py + 8, botHW * 2.8 + 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Brass cone holder ring (back half)
    ctx.fillStyle = '#8C5F1C';
    ctx.beginPath();
    ctx.ellipse(px, py - 14, botHW * 1.9 + 14, 9, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Balance arc indicator (shows subtly when tilting or playing)
    const tiltRatio = Math.min(1, Math.abs(coneAngle) / criticalAngle);
    if (state.mode === 'playing' && (tiltRatio > 0.14 || state.nudgeDir !== 0)) {
      const arcR = h * 0.92;
      ctx.save();
      ctx.translate(px, py);
      ctx.strokeStyle = 'rgba(255, 244, 214, 0.2)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, arcR, -Math.PI * 0.5 - criticalAngle, -Math.PI * 0.5 + criticalAngle);
      ctx.stroke();

      // Danger zones on outer ends
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.35 + tiltRatio * 0.5})`;
      ctx.beginPath();
      ctx.arc(0, 0, arcR, -Math.PI * 0.5 - criticalAngle, -Math.PI * 0.5 - criticalAngle * 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, arcR, -Math.PI * 0.5 + criticalAngle * 0.7, -Math.PI * 0.5 + criticalAngle);
      ctx.stroke();

      // Indicator dot tracking current cone angle
      const dotA = -Math.PI * 0.5 + coneAngle;
      const dx = Math.cos(dotA) * arcR;
      const dy = Math.sin(dotA) * arcR;
      ctx.fillStyle = tiltRatio > 0.68 ? '#EF4444' : tiltRatio > 0.42 ? '#F59E0B' : '#34D399';
      ctx.beginPath();
      ctx.arc(dx, dy, tiltRatio > 0.68 ? 7 : 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // Subtle nudge arrows near cone when tilting hard
    if (state.mode === 'playing' && tiltRatio > 0.55) {
      const side = coneAngle > 0 ? -1 : 1; // point opposite to steady it!
      const pulse = 0.5 + 0.5 * Math.sin(time * 14);
      const ax = px + side * (topHW + 46);
      const ay = py - h * 0.62;
      ctx.save();
      ctx.fillStyle = `rgba(255, 210, 90, ${0.45 + pulse * 0.5})`;
      ctx.font = '800 22px "Baloo 2", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(side < 0 ? '←' : '→', ax, ay);
      ctx.restore();
    }

    // Cone transform (pivoting right at base inside brass holder)
    ctx.save();
    ctx.translate(px, py);
    const spillTilt = spillProgress > 0 ? (coneAngle >= 0 ? 1 : -1) * spillProgress * 1.15 : 0;
    ctx.rotate(coneAngle + spillTilt);
    ctx.globalAlpha = spillProgress > 0.65 ? Math.max(0, 1 - (spillProgress - 0.65) * 2.8) : 1;

    // Gentle squash & stretch on ingredient impact
    const sx = 1 + coneSquash * 0.085;
    const sy = 1 - coneSquash * 0.075;
    ctx.scale(sx, sy);

    // 1. Back inner flap of the folded newspaper cone (darker folded inside)
    ctx.fillStyle = '#C6B391';
    ctx.beginPath();
    ctx.moveTo(-topHW, -h);
    ctx.quadraticCurveTo(0, -h - 14, topHW, -h);
    ctx.lineTo(botHW, 0);
    ctx.lineTo(-botHW, 0);
    ctx.closePath();
    ctx.fill();

    // Tall corner peak behind the bhel (classic Mumbai newspaper thunga!)
    ctx.fillStyle = this.paperPattern || '#E6D6B8';
    ctx.beginPath();
    ctx.moveTo(-topHW * 0.92, -h + 4);
    ctx.lineTo(-topHW * 0.12, -h - 32);
    ctx.lineTo(topHW * 0.92, -h + 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(92, 68, 42, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 2. Stacked layers inside the cone (rendered bottom -> top, clipped slightly only at sides below lip)
    const stackStartY = -20;
    let curY = stackStartY;

    // First pass: calculate vertical positions so layers sit tightly inside the flaring cone
    const scaledThickness = layout.scale * 0.98;
    layers.forEach((layer, idx) => {
      const def = INGREDIENTS[layer.id];
      const lh = def.layerHeight * scaledThickness;
      const layerCY = curY - lh * 0.5;
      // Cone width at this height
      const frac = Math.min(1.22, Math.max(0.08, -layerCY / h));
      const coneHalfWAtY = botHW + (topHW - botHW) * frac;
      const isTop = idx === layers.length - 1;
      const visualHalfW = coneHalfWAtY * (isTop ? 1.02 : 0.94);

      const springSX = 1 + layer.squash * 0.16;
      const springSY = 1 - layer.squash * 0.22;

      ctx.save();
      ctx.translate(layer.offsetX, layerCY);
      ctx.rotate(layer.rot);
      ctx.scale(springSX, springSY);
      drawIngredientArt(ctx, layer.id, visualHalfW, lh * 1.15, layer.seed, {
        isTop,
        glued: layer.glued,
      });
      ctx.restore();

      curY -= lh * 0.84;
    });

    // Optional delicate warm steam/freshness sparkles rising off the cone top
    if (layers.length > 0 && freshGlow > 0.05) {
      ctx.fillStyle = `rgba(232, 255, 130, ${freshGlow * 0.7})`;
      for (let i = 0; i < 4; i++) {
        const a = time * 2.5 + i * 1.6;
        const sx2 = Math.cos(a) * topHW * 0.65;
        const sy2 = curY - 12 - Math.abs(Math.sin(a * 0.8)) * 22;
        ctx.beginPath();
        ctx.arc(sx2, sy2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Front folded newspaper cone wrap (hides lower point cleanly!)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-topHW * 1.02, -h * 0.76);
    ctx.quadraticCurveTo(0, -h * 0.64, topHW * 1.02, -h * 0.76);
    ctx.lineTo(botHW * 1.08, 2);
    ctx.quadraticCurveTo(0, 8, -botHW * 1.08, 2);
    ctx.closePath();
    ctx.clip();

    ctx.fillStyle = this.paperPattern || '#E9DABF';
    ctx.fillRect(-topHW * 1.2, -h, topHW * 2.4, h + 16);

    // Cylindrical shading gradient across the rolled paper cone
    const cylGrad = ctx.createLinearGradient(-topHW, -h * 0.4, topHW, -h * 0.4);
    cylGrad.addColorStop(0, 'rgba(60, 42, 22, 0.32)');
    cylGrad.addColorStop(0.28, 'rgba(255, 248, 226, 0.22)');
    cylGrad.addColorStop(0.65, 'rgba(130, 96, 52, 0.08)');
    cylGrad.addColorStop(1, 'rgba(42, 28, 14, 0.38)');
    ctx.fillStyle = cylGrad;
    ctx.fillRect(-topHW * 1.2, -h, topHW * 2.4, h + 16);

    // Diagonal newspaper fold crease line
    ctx.strokeStyle = 'rgba(84, 58, 30, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-topHW * 0.35, -h * 0.72);
    ctx.lineTo(botHW * 0.6, 2);
    ctx.stroke();

    // Retro stamped ink emblem on the cone front!
    ctx.save();
    ctx.translate(0, -h * 0.38);
    ctx.rotate(-0.1);
    ctx.strokeStyle = 'rgba(155, 58, 36, 0.38)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-24, -10, 48, 20, 4);
    ctx.stroke();
    ctx.fillStyle = 'rgba(155, 58, 36, 0.42)';
    ctx.font = '800 8px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CHAUPATI', 0, 3);
    ctx.restore();

    ctx.restore(); // end clip

    // Front rim lip stroke & highlight
    ctx.strokeStyle = tiltRatio > 0.68 ? 'rgba(239, 68, 68, 0.78)' : 'rgba(110, 78, 44, 0.45)';
    ctx.lineWidth = tiltRatio > 0.68 ? 2.6 : 1.5;
    ctx.beginPath();
    ctx.moveTo(-topHW * 1.02, -h * 0.76);
    ctx.quadraticCurveTo(0, -h * 0.64, topHW * 1.02, -h * 0.76);
    ctx.stroke();

    // Golden calm aura briefly when Imli stabilizes!
    if (stabilityGlow > 0.05) {
      ctx.strokeStyle = `rgba(217, 130, 48, ${stabilityGlow * 0.75})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, -h * 0.65, topHW * 1.15, Math.PI * 0.85, Math.PI * 2.15);
      ctx.stroke();
    }

    ctx.restore(); // end cone transform

    // Brass cone holder stand (front rim & pedestal resting firmly on counter)
    const holderGrad = ctx.createLinearGradient(px - botHW - 18, py, px + botHW + 18, py);
    holderGrad.addColorStop(0, '#8A5D1B');
    holderGrad.addColorStop(0.38, '#F6D884');
    holderGrad.addColorStop(0.7, '#C48D32');
    holderGrad.addColorStop(1, '#6C4711');
    ctx.fillStyle = holderGrad;
    // Pedestal base
    ctx.beginPath();
    ctx.ellipse(px, py + 4, botHW * 2.1 + 14, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Holder sleeve
    ctx.beginPath();
    ctx.moveTo(px - botHW * 1.85 - 12, py - 14);
    ctx.quadraticCurveTo(px, py - 6, px + botHW * 1.85 + 12, py - 14);
    ctx.lineTo(px + botHW * 1.4 + 10, py + 3);
    ctx.quadraticCurveTo(px, py + 10, px - botHW * 1.4 - 10, py + 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 244, 196, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px - botHW * 1.85 - 12, py - 14);
    ctx.quadraticCurveTo(px, py - 6, px + botHW * 1.85 + 12, py - 14);
    ctx.stroke();
  }

  private drawCounterFrontProps(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const { layout, hoveredBowl, pressedBowl, pressedBowlTimer, hoveredAction, order, layers, time } = state;

    // Determine next needed ingredient (subtle cozy guide in Wave 1–2)
    let nextNeeded: IngredientId | null = null;
    if (state.mode === 'playing' && order && state.wave <= 2 && layers.length < order.recipe.length) {
      nextNeeded = order.recipe[layers.length];
    }

    // Draw Undo, Clear, and Brass Service Bell
    for (const act of layout.actions) {
      const hovered = hoveredAction === act.id;
      this.drawCounterAction(ctx, act, hovered, state, order, layers);
    }

    // Draw 7 stainless-steel katori bowls
    for (const bowl of layout.bowls) {
      const isHover = hoveredBowl === bowl.id;
      const isPressed = pressedBowl === bowl.id && pressedBowlTimer > 0;
      const isHinted = nextNeeded === bowl.id;
      this.drawKatoriBowl(ctx, bowl, isHover, isPressed, isHinted, time, layout.isPortrait);
    }
  }

  private drawCounterAction(
    ctx: CanvasRenderingContext2D,
    act: CounterActionHitbox,
    hovered: boolean,
    state: RenderState,
    order: Order | null,
    layers: StackedLayer[]
  ): void {
    const { cx, cy, r, id, label, keyHint } = act;
    ctx.save();
    ctx.translate(cx, cy);

    if (id === 'bell') {
      // Brass service bell!
      const isReady =
        state.mode === 'playing' &&
        order !== null &&
        layers.length === order.recipe.length &&
        order.recipe.every((ing, idx) => layers[idx].id === ing);

      // Expanding sound ring on ring!
      if (state.bellRingAlpha > 0.02) {
        const ringR = r + (1 - state.bellRingAlpha) * 58;
        ctx.strokeStyle = `rgba(255, 224, 118, ${state.bellRingAlpha * 0.85})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, -6, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Cozy golden ready pulse
      if (isReady) {
        const p = 0.5 + 0.5 * Math.sin(state.time * 7);
        ctx.fillStyle = `rgba(255, 214, 70, ${0.18 + p * 0.24})`;
        ctx.beginPath();
        ctx.arc(0, -2, r + 14 + p * 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Shadow
      ctx.fillStyle = 'rgba(12, 18, 28, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.52, r * 1.05, r * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();

      const scale = hovered ? 1.06 : 1;
      ctx.scale(scale, scale);

      // Black base rim
      ctx.fillStyle = '#23201E';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.36, r * 0.98, r * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();

      // Golden brass dome
      const domeGrad = ctx.createRadialGradient(-r * 0.28, -r * 0.32, 3, 0, 0, r * 1.1);
      domeGrad.addColorStop(0, '#FFF1B2');
      domeGrad.addColorStop(0.4, '#F5C44E');
      domeGrad.addColorStop(0.78, '#B87E1B');
      domeGrad.addColorStop(1, '#6E4609');
      ctx.fillStyle = domeGrad;
      ctx.beginPath();
      ctx.arc(0, r * 0.26, r * 0.86, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 245, 200, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Plunger button on top
      const py = -r * 0.62 + state.bellPress * 6;
      ctx.fillStyle = '#734B0D';
      ctx.fillRect(-4, py, 8, 9);
      ctx.fillStyle = '#FFE48C';
      ctx.beginPath();
      ctx.ellipse(0, py, 10, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp pill label below bell
      ctx.fillStyle = isReady ? '#15803D' : '#1E293B';
      ctx.beginPath();
      ctx.roundRect(-34, r * 0.48, 68, 18, 9);
      ctx.fill();
      ctx.fillStyle = '#FFF8E6';
      ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, 0, r * 0.48 + 12.5);

      ctx.fillStyle = 'rgba(255,244,214,0.8)';
      ctx.font = '700 8.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`[${keyHint}]`, 0, r * 0.48 + 29);
    } else {
      // Undo / Clear circular steel buttons
      const disabled = layers.length === 0;
      ctx.globalAlpha = disabled ? 0.52 : 1;
      const scale = hovered && !disabled ? 1.08 : 1;
      ctx.scale(scale, scale);

      ctx.fillStyle = 'rgba(12, 18, 28, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.85, r * 0.9, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = id === 'clear'
        ? (hovered ? '#B91C1C' : '#7F1D1D')
        : (hovered ? '#475569' : '#334155');
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hovered ? '#FFE4A3' : 'rgba(226, 232, 240, 0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#FFF7ED';
      ctx.font = '800 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(id === 'undo' ? '↩' : '✕', 0, 5.5);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 9.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${label} [${keyHint}]`, 0, r + 13);
    }

    ctx.restore();
  }

  private drawKatoriBowl(
    ctx: CanvasRenderingContext2D,
    bowl: { id: IngredientId; cx: number; cy: number; rx: number; ry: number; key: number },
    isHover: boolean,
    isPressed: boolean,
    isHinted: boolean,
    time: number,
    isPortrait: boolean
  ): void {
    const def = INGREDIENTS[bowl.id];
    const lift = isPressed ? 4 : isHover ? -5 : 0;
    const scale = isPressed ? 0.94 : isHover ? 1.05 : 1;

    ctx.save();
    ctx.translate(bowl.cx, bowl.cy + lift);
    ctx.scale(scale, scale);

    // Subtle glowing ring under bowl matching next needed ingredient in waves 1–2
    if (isHinted) {
      const pulse = 0.45 + 0.4 * Math.sin(time * 6.5);
      ctx.strokeStyle = `rgba(255, 214, 72, ${pulse})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, 4, bowl.rx + 7, bowl.ry + 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Soft drop shadow on steel counter
    ctx.fillStyle = 'rgba(14, 20, 30, 0.44)';
    ctx.beginPath();
    ctx.ellipse(0, bowl.ry * 0.62, bowl.rx * 0.98, bowl.ry * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Steel bowl outer curved body
    const bodyGrad = ctx.createLinearGradient(-bowl.rx, 0, bowl.rx, 0);
    bodyGrad.addColorStop(0, '#5A6774');
    bodyGrad.addColorStop(0.28, '#DCE5EE');
    bodyGrad.addColorStop(0.55, '#9BA7B4');
    bodyGrad.addColorStop(0.84, '#CFD9E3');
    bodyGrad.addColorStop(1, '#4C5662');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, bowl.ry * 0.28, bowl.rx * 0.88, bowl.ry * 0.88, 0, 0, Math.PI);
    ctx.lineTo(-bowl.rx, -2);
    ctx.lineTo(bowl.rx, -2);
    ctx.closePath();
    ctx.fill();

    // Steel bowl inner rim dark hollow
    ctx.fillStyle = '#2B3540';
    ctx.beginPath();
    ctx.ellipse(0, -2, bowl.rx, bowl.ry * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();

    // Heaped hand-crafted ingredient mound inside bowl!
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -1, bowl.rx * 0.91, bowl.ry * 0.62, 0, 0, Math.PI);
    ctx.lineTo(-bowl.rx * 0.95, -bowl.ry * 1.15);
    ctx.lineTo(bowl.rx * 0.95, -bowl.ry * 1.15);
    ctx.closePath();
    ctx.clip();

    ctx.translate(0, -bowl.ry * 0.26);
    drawIngredientArt(ctx, bowl.id, bowl.rx * 0.86, bowl.ry * 1.05, bowl.key * 137 + 19, {
      isTop: true,
      isBowl: true,
    });
    ctx.restore();

    // Glossy stainless-steel rim ring
    ctx.strokeStyle = isHover ? '#FFE7A3' : '#E8EFF5';
    ctx.lineWidth = isHover ? 3.2 : 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -2, bowl.rx, bowl.ry * 0.68, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Tiny rim highlight glint
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, -2, bowl.rx * 0.96, bowl.ry * 0.63, 0, Math.PI * 0.14, Math.PI * 0.42);
    ctx.stroke();

    // Crisp Number Key Badge (1–7) on top-left rim
    ctx.fillStyle = isHover ? '#F59E0B' : '#182132';
    ctx.beginPath();
    ctx.arc(-bowl.rx * 0.74, -bowl.ry * 0.52, isPortrait ? 9.5 : 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFF5DC';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#FFF8E8';
    ctx.font = `800 ${isPortrait ? 10 : 11.5}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(String(bowl.key), -bowl.rx * 0.74, -bowl.ry * 0.52 + (isPortrait ? 3.5 : 4));

    // Clean label pill tucked below bowl
    const pillY = bowl.ry * 0.95;
    ctx.fillStyle = 'rgba(18, 25, 38, 0.84)';
    ctx.beginPath();
    ctx.roundRect(-bowl.rx * 0.92, pillY, bowl.rx * 1.84, isPortrait ? 17 : 20, 9);
    ctx.fill();
    ctx.fillStyle = '#FFF8E8';
    ctx.font = `700 ${isPortrait ? 9.5 : 11}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(def.shortName, 0, pillY + (isPortrait ? 11.8 : 13.8));

    if (!isPortrait) {
      ctx.fillStyle =
        bowl.id === 'imli'
          ? '#FBBF24'
          : bowl.id === 'teekhi'
            ? '#4ADE80'
            : bowl.id === 'nimbu'
              ? '#D9F99D'
              : bowl.id === 'aloo'
                ? '#FDBA74'
                : 'rgba(226, 232, 240, 0.72)';
      ctx.font = '700 8.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(def.roleTag, 0, pillY + 30);
    }

    ctx.restore();
  }

  private drawFallingItems(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const scale = state.layout.scale;
    for (const f of state.falling) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.scale(f.scale * scale, f.scale * scale);
      const def = INGREDIENTS[f.id];
      drawIngredientArt(ctx, f.id, def.isLiquid ? 26 : 30, def.layerHeight * 1.1, f.seed, {
        isTop: true,
      });
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
    for (const p of particles) {
      const lifeRatio = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = p.alpha * lifeRatio;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      switch (p.shape) {
        case 'grain':
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.4, p.size * 0.65, 0, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'cube':
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.roundRect(-p.size, -p.size, p.size * 2, p.size * 1.9, 2);
          ctx.fill();
          break;
        case 'drop':
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'strand':
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.8, p.size * 0.6);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-p.size * 1.9, 0);
          ctx.quadraticCurveTo(0, -p.size, p.size * 1.9, p.size * 0.4);
          ctx.stroke();
          break;
        case 'spark':
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -p.size * 1.5);
          ctx.lineTo(p.size * 0.45, -p.size * 0.45);
          ctx.lineTo(p.size * 1.5, 0);
          ctx.lineTo(p.size * 0.45, p.size * 0.45);
          ctx.lineTo(0, p.size * 1.5);
          ctx.lineTo(-p.size * 0.45, p.size * 0.45);
          ctx.lineTo(-p.size * 1.5, 0);
          ctx.lineTo(-p.size * 0.45, -p.size * 0.45);
          ctx.closePath();
          ctx.fill();
          break;
        case 'ring':
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * (1.8 - lifeRatio * 0.8), 0, Math.PI * 2);
          ctx.stroke();
          break;
        case 'confetti':
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
          break;
        case 'scrap':
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(-p.size, -p.size * 0.6);
          ctx.lineTo(p.size, -p.size * 0.2);
          ctx.lineTo(p.size * 0.4, p.size);
          ctx.lineTo(-p.size * 0.8, p.size * 0.5);
          ctx.closePath();
          ctx.fill();
          break;
      }

      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
    for (const ft of texts) {
      const t = ft.life / ft.maxLife;
      const alpha = t < 0.2 ? t / 0.2 : Math.max(0, 1 - (t - 0.2) / 0.8);
      const pop = t < 0.14 ? 0.65 + (t / 0.14) * 0.48 : 1.05 - Math.min(0.15, (t - 0.14) * 0.35);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(ft.x, ft.y);
      ctx.scale(ft.scale * pop, ft.scale * pop);
      ctx.textAlign = 'center';

      ctx.font = '800 30px "Baloo 2", sans-serif';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(18, 12, 10, 0.82)';
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);

      if (ft.subtext) {
        ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(18, 12, 10, 0.78)';
        ctx.strokeText(ft.subtext, 0, 20);
        ctx.fillStyle = '#FFF8E8';
        ctx.fillText(ft.subtext, 0, 20);
      }
      ctx.restore();
    }
  }
}
