import {
  BACKDROP_THEMES,
  BOARD_BUFFER_ROWS,
  BOARD_COLS,
  BOARD_VISIBLE_ROWS,
  PIECE_COLORS,
  PIECE_SHAPES,
  PIECE_TYPES,
} from './pieces';
import { formatClockShort, formatTimeMs } from './storage';
import type { BoardSnapshot, PieceType, SpecialGem } from './types';

interface FloatingBgBlock {
  x: number;
  y: number;
  speed: number;
  rot: number;
  vrot: number;
  scale: number;
  type: PieceType;
  alpha: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LayoutMetrics {
  width: number;
  height: number;
  isCompact: boolean;
  cellSize: number;
  boardX: number;
  boardY: number;
  boardW: number;
  boardH: number;
  holdRect: Rect;
  nextRect: Rect;
  overdriveRect: Rect;
}

export class PrismRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private bgBlocks: FloatingBgBlock[] = [];
  private layout: LayoutMetrics = {
    width: 1280,
    height: 720,
    isCompact: false,
    cellSize: 28,
    boardX: 400,
    boardY: 60,
    boardW: 280,
    boardH: 560,
    holdRect: { x: 0, y: 0, w: 0, h: 0 },
    nextRect: { x: 0, y: 0, w: 0, h: 0 },
    overdriveRect: { x: 0, y: 0, w: 0, h: 0 },
  };
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not initialize 2D canvas context');
    this.ctx = context;
    this.seedBgBlocks();
    this.resize();
  }

  private seedBgBlocks(): void {
    this.bgBlocks = [];
    for (let i = 0; i < 14; i++) {
      this.bgBlocks.push({
        x: Math.random(),
        y: Math.random(),
        speed: 0.012 + Math.random() * 0.025,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.35,
        scale: 0.55 + Math.random() * 0.95,
        type: PIECE_TYPES[i % PIECE_TYPES.length],
        alpha: 0.1 + Math.random() * 0.1,
      });
    }
  }

  getLayout(): LayoutMetrics {
    return this.layout;
  }

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.floor(w * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(h * this.dpr));
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;

    const isCompact = w < 760 || h < 540;
    let cellSize: number;
    let boardX: number;
    let boardY: number;
    let holdRect: Rect;
    let nextRect: Rect;
    let overdriveRect: Rect;

    if (isCompact) {
      // Leave space for top bar + mobile stats + bottom touch controls
      const topPad = w < 520 ? 104 : 90;
      const bottomPad = w < 520 ? 168 : 138;
      const availH = Math.max(220, h - topPad - bottomPad);
      const sideSpace = Math.min(92, w * 0.22);
      const availW = Math.max(160, w - (w > 390 ? sideSpace * 1.6 : 16));
      cellSize = Math.floor(Math.min(availH / BOARD_VISIBLE_ROWS, availW / BOARD_COLS));
      cellSize = Math.max(14, Math.min(34, cellSize));
      const boardW = cellSize * BOARD_COLS;
      const boardH = cellSize * BOARD_VISIBLE_ROWS;
      boardX = Math.floor((w - boardW) / 2);
      boardY = Math.floor(topPad + (availH - boardH) / 2);

      const miniW = Math.max(46, Math.min(72, boardX - 10));
      holdRect = {
        x: Math.max(6, boardX - miniW - 8),
        y: boardY,
        w: miniW,
        h: Math.min(72, miniW + 6),
      };
      const rightStart = boardX + boardW + 8;
      const rightW = Math.max(46, Math.min(72, w - rightStart - 6));
      nextRect = {
        x: rightStart,
        y: boardY,
        w: rightW,
        h: Math.min(boardH, Math.max(150, boardH * 0.72)),
      };
      overdriveRect = {
        x: holdRect.x,
        y: holdRect.y + holdRect.h + 10,
        w: holdRect.w,
        h: 74,
      };
    } else {
      const topPad = 64;
      const bottomPad = 48;
      const availH = h - topPad - bottomPad;
      const maxBoardW = w * 0.44;
      cellSize = Math.floor(Math.min(availH / BOARD_VISIBLE_ROWS, maxBoardW / BOARD_COLS));
      cellSize = Math.max(20, Math.min(40, cellSize));
      const boardW = cellSize * BOARD_COLS;
      const boardH = cellSize * BOARD_VISIBLE_ROWS;
      boardX = Math.floor((w - boardW) / 2);
      boardY = Math.floor(topPad + (availH - boardH) / 2);

      const sideW = Math.max(156, Math.min(198, boardX - 44));
      const gap = Math.max(18, Math.min(30, cellSize * 0.85));
      holdRect = {
        x: boardX - sideW - gap,
        y: boardY,
        w: sideW,
        h: Math.min(132, cellSize * 3.85),
      };
      overdriveRect = {
        x: holdRect.x,
        y: boardY + boardH - 86,
        w: sideW,
        h: 86,
      };
      nextRect = {
        x: boardX + boardW + gap,
        y: boardY,
        w: sideW,
        h: Math.min(boardH - 142, Math.max(330, cellSize * 12.2)),
      };
    }

    this.layout = {
      width: w,
      height: h,
      isCompact,
      cellSize,
      boardX,
      boardY,
      boardW: cellSize * BOARD_COLS,
      boardH: cellSize * BOARD_VISIBLE_ROWS,
      holdRect,
      nextRect,
      overdriveRect,
    };
  }

  render(snap: BoardSnapshot): void {
    const ctx = this.ctx;
    const { width, height } = this.layout;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    const theme = BACKDROP_THEMES[snap.themeIndex % BACKDROP_THEMES.length];

    // 1. Evolving atmospheric backdrop
    this.drawBackdrop(ctx, width, height, theme, snap);

    // 2. Main game board + side wings (subtle behind title overlay!)
    const boardAlpha = snap.phase === 'title' ? 0.44 : 1;
    ctx.save();
    ctx.globalAlpha = boardAlpha;
    ctx.translate(snap.shakeX, snap.shakeY);

    if (!this.layout.isCompact || this.layout.holdRect.w >= 46) {
      this.drawHoldPanel(ctx, snap);
      this.drawNextPanel(ctx, snap);
    }

    if (!this.layout.isCompact) {
      this.drawDesktopStats(ctx, snap);
      if (snap.mode !== 'sprint') {
        this.drawOverdriveWidget(ctx, snap);
        this.drawGemLegend(ctx, snap);
      }
    } else if (snap.mode !== 'sprint' && this.layout.overdriveRect.w >= 46) {
      this.drawMiniOverdriveBar(ctx, snap);
    }

    this.drawBoardFrame(ctx, snap, theme);
    this.drawBoardContents(ctx, snap, theme);
    this.drawEffects(ctx, snap);

    if (snap.phase === 'countdown') {
      this.drawCountdown(ctx, snap);
    }

    ctx.restore();
    ctx.restore();
  }

  private drawBackdrop(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    theme: (typeof BACKDROP_THEMES)[number],
    snap: BoardSnapshot,
  ): void {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, theme.bgTop);
    grad.addColorStop(0.55, theme.bgMid);
    grad.addColorStop(1, theme.bgBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Animated aurora orbs
    const t = snap.time;
    const ox1 = w * 0.22 + Math.sin(t * 0.22) * w * 0.08;
    const oy1 = h * 0.28 + Math.cos(t * 0.18) * h * 0.07;
    const g1 = ctx.createRadialGradient(ox1, oy1, 10, ox1, oy1, Math.max(w, h) * 0.45);
    g1.addColorStop(0, snap.overdriveActive ? 'rgba(251, 191, 36, 0.28)' : theme.orbA);
    g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const ox2 = w * 0.78 + Math.cos(t * 0.25) * w * 0.07;
    const oy2 = h * 0.7 + Math.sin(t * 0.2) * h * 0.08;
    const g2 = ctx.createRadialGradient(ox2, oy2, 10, ox2, oy2, Math.max(w, h) * 0.46);
    g2.addColorStop(0, snap.overdriveActive ? 'rgba(244, 63, 94, 0.25)' : theme.orbB);
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);

    // Subtle perspective grid
    ctx.strokeStyle = theme.gridLine;
    ctx.lineWidth = 1;
    const spacing = 48;
    ctx.beginPath();
    for (let x = ((t * 6) % spacing) - spacing; x < w; x += spacing) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = ((t * 10) % spacing) - spacing; y < h; y += spacing) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Floating translucent glass tetrominoes in parallax
    for (const b of this.bgBlocks) {
      const bx = b.x * w;
      const by = (((b.y + t * b.speed) % 1.28) - 0.14) * h;
      const sz = 16 * b.scale;
      const pal = PIECE_COLORS[b.type];
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(b.rot + t * b.vrot);
      ctx.globalAlpha = snap.overdriveActive ? b.alpha * 1.45 : b.alpha;
      ctx.fillStyle = snap.overdriveActive ? '#fde047' : pal.main;
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      for (const [dx, dy] of PIECE_SHAPES[b.type][0]) {
        const px = (dx - 1.5) * sz;
        const py = (dy - 1) * sz;
        this.roundRect(ctx, px, py, sz - 2, sz - 2, 4);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Subtle vignette
    const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.max(w, h) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2, 6, 23, 0.56)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  private drawBoardFrame(
    ctx: CanvasRenderingContext2D,
    snap: BoardSnapshot,
    theme: (typeof BACKDROP_THEMES)[number],
  ): void {
    const { boardX, boardY, boardW, boardH } = this.layout;
    const pad = 8;

    // Outer ambient glow
    const glowStrength = snap.overdriveActive
      ? 26 + Math.sin(snap.time * 10) * 8
      : snap.warningLevel > 0
        ? 18 + Math.sin(snap.time * 12) * 8
        : 16 + snap.boardPulse * 24;

    ctx.save();
    ctx.shadowBlur = glowStrength;
    ctx.shadowColor = snap.overdriveActive
      ? 'rgba(251, 191, 36, 0.65)'
      : snap.warningLevel > 0.2
        ? `rgba(244, 63, 94, ${0.3 + snap.warningLevel * 0.5})`
        : snap.boardPulse > 0.08
          ? snap.boardPulseColor
          : 'rgba(34, 211, 238, 0.22)';

    // Outer glass bezel
    this.roundRect(ctx, boardX - pad, boardY - pad, boardW + pad * 2, boardH + pad * 2, 16);
    ctx.fillStyle = 'rgba(7, 11, 26, 0.84)';
    ctx.fill();
    ctx.restore();

    // Board interior fill
    this.roundRect(ctx, boardX, boardY, boardW, boardH, 10);
    ctx.fillStyle = 'rgba(5, 8, 22, 0.92)';
    ctx.fill();

    // Crisp rim stroke
    this.roundRect(ctx, boardX - pad, boardY - pad, boardW + pad * 2, boardH + pad * 2, 16);
    ctx.lineWidth = snap.overdriveActive ? 2.5 : 1.5;
    if (snap.overdriveActive) {
      const grad = ctx.createLinearGradient(boardX, boardY, boardX + boardW, boardY + boardH);
      grad.addColorStop(0, '#fde047');
      grad.addColorStop(0.5, '#f472b6');
      grad.addColorStop(1, '#22d3ee');
      ctx.strokeStyle = grad;
    } else if (snap.warningLevel > 0.25) {
      const p = 0.5 + 0.5 * Math.sin(snap.time * 12);
      ctx.strokeStyle = `rgba(244, 63, 94, ${0.4 + p * 0.5})`;
    } else if (snap.boardPulse > 0.1) {
      ctx.strokeStyle = snap.boardPulseColor;
    } else {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    }
    ctx.stroke();

    // Overdrive perimeter progress bar hugging left & right edges
    if (snap.mode !== 'sprint') {
      const pct = snap.overdriveActive
        ? Math.max(0, snap.overdriveRemainingMs / snap.overdriveMaxMs)
        : snap.overdriveCharge / 100;
      if (pct > 0) {
        const barH = boardH * pct;
        const barY = boardY + boardH - barH;
        const barColor = snap.overdriveActive
          ? '#fde047'
          : snap.overdriveCharge >= 100
            ? (Math.sin(snap.time * 12) > 0 ? '#fde047' : '#22d3ee')
            : theme.accent;
        ctx.save();
        ctx.fillStyle = barColor;
        ctx.shadowColor = barColor;
        ctx.shadowBlur = snap.overdriveCharge >= 100 || snap.overdriveActive ? 14 : 6;
        ctx.fillRect(boardX - 5, barY, 3, barH);
        ctx.fillRect(boardX + boardW + 2, barY, 3, barH);
        ctx.restore();
      }
    }

    // Subtle danger top line
    if (snap.warningLevel > 0.15) {
      ctx.save();
      ctx.strokeStyle = `rgba(244, 63, 94, ${0.35 + 0.45 * Math.sin(snap.time * 14)})`;
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(boardX, boardY + 2);
      ctx.lineTo(boardX + boardW, boardY + 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawBoardContents(
    ctx: CanvasRenderingContext2D,
    snap: BoardSnapshot,
    _theme: (typeof BACKDROP_THEMES)[number],
  ): void {
    const { boardX, boardY, boardW, boardH, cellSize } = this.layout;

    ctx.save();
    this.roundRect(ctx, boardX, boardY, boardW, boardH, 10);
    ctx.clip();

    // Subtle grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.075)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < BOARD_COLS; c++) {
      const gx = boardX + c * cellSize;
      ctx.moveTo(gx, boardY);
      ctx.lineTo(gx, boardY + boardH);
    }
    for (let r = 1; r < BOARD_VISIBLE_ROWS; r++) {
      const gy = boardY + r * cellSize;
      ctx.moveTo(boardX, gy);
      ctx.lineTo(boardX + boardW, gy);
    }
    ctx.stroke();

    // Alternating subtle row sheen for effortless reading
    for (let r = 0; r < BOARD_VISIBLE_ROWS; r += 2) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.014)';
      ctx.fillRect(boardX, boardY + r * cellSize, boardW, cellSize);
    }

    // Hard-drop motion trails
    for (const tr of snap.dropTrails) {
      const alpha = (tr.life / tr.maxLife) * 0.42;
      const g = ctx.createLinearGradient(0, boardY + tr.yStart * cellSize, 0, boardY + tr.yEnd * cellSize);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(1, tr.color);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.fillRect(
        boardX + tr.x * cellSize,
        boardY + tr.yStart * cellSize,
        tr.width * cellSize,
        (tr.yEnd - tr.yStart) * cellSize,
      );
      ctx.restore();
    }

    const clearingSet = new Set(snap.clearingRows);

    // Locked cells
    for (let r = BOARD_BUFFER_ROWS; r < BOARD_BUFFER_ROWS + BOARD_VISIBLE_ROWS; r++) {
      const visRow = r - BOARD_BUFFER_ROWS;
      const isClearing = clearingSet.has(r);
      for (let c = 0; c < BOARD_COLS; c++) {
        const cell = snap.board[r][c];
        if (!cell) continue;
        const px = boardX + c * cellSize;
        const py = boardY + visRow * cellSize;
        if (isClearing) {
          const p = 1 - snap.clearTimer / Math.max(0.01, snap.clearDuration);
          ctx.save();
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = '#fde047';
          ctx.shadowBlur = 14;
          const shrink = p * cellSize * 0.16;
          this.roundRect(ctx, px + 1 + shrink, py + 1 + shrink, cellSize - 2 - shrink * 2, cellSize - 2 - shrink * 2, 5);
          ctx.fill();
          ctx.restore();
        } else {
          this.drawPrismCell(
            ctx,
            px,
            py,
            cellSize,
            cell.color,
            cell.gem,
            Boolean(cell.fever),
            cell.flash ?? 0,
            snap.time,
          );
        }
      }
    }

    // Ghost piece
    if (snap.active && snap.showGhost && snap.clearingRows.length === 0) {
      const pal = PIECE_COLORS[snap.active.type];
      const shape = PIECE_SHAPES[snap.active.type][snap.active.rotation];
      for (const [dx, dy] of shape) {
        const gx = snap.active.x + dx;
        const gy = snap.ghostY + dy - BOARD_BUFFER_ROWS;
        if (gy < 0 || gy >= BOARD_VISIBLE_ROWS) continue;
        const px = boardX + gx * cellSize;
        const py = boardY + gy * cellSize;
        ctx.save();
        ctx.fillStyle = snap.active.fever ? 'rgba(253, 224, 71, 0.12)' : 'rgba(255, 255, 255, 0.06)';
        ctx.strokeStyle = snap.active.fever ? 'rgba(253, 224, 71, 0.6)' : pal.main;
        ctx.globalAlpha = 0.52;
        ctx.lineWidth = 1.6;
        this.roundRect(ctx, px + 2, py + 2, cellSize - 4, cellSize - 4, Math.max(4, cellSize * 0.16));
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Active piece
    if (snap.active && snap.clearingRows.length === 0) {
      const shape = PIECE_SHAPES[snap.active.type][snap.active.rotation];
      const lockFade = snap.lockProgress > 0 ? 0.15 + snap.lockProgress * 0.3 : 0;
      for (let i = 0; i < shape.length; i++) {
        const [dx, dy] = shape[i];
        const gx = snap.active.x + dx;
        const gy = snap.active.y + dy - BOARD_BUFFER_ROWS;
        if (gy < -1 || gy >= BOARD_VISIBLE_ROWS) continue;
        const px = boardX + gx * cellSize;
        const py = boardY + gy * cellSize;
        const gem = i === snap.active.gemCellIndex ? snap.active.gemType : undefined;
        this.drawPrismCell(
          ctx,
          px,
          py,
          cellSize,
          snap.active.type,
          gem,
          snap.active.fever,
          lockFade,
          snap.time,
          true,
        );
      }
    }

    // Horizontal clear beams
    for (const beam of snap.beams) {
      const a = beam.life / beam.maxLife;
      const py = boardY + (beam.row + 0.5) * cellSize;
      const h = cellSize * beam.thickness * (0.4 + a * 0.85);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = beam.color;
      ctx.shadowColor = beam.color;
      ctx.shadowBlur = 18;
      ctx.fillRect(boardX, py - h / 2, boardW, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(boardX, py - h * 0.18, boardW, h * 0.36);
      ctx.restore();
    }

    // Active subtle Overdrive shimmer wash inside board
    if (snap.overdriveActive) {
      ctx.save();
      const waveY = ((snap.time * 160) % (boardH + 140)) - 70;
      const sg = ctx.createLinearGradient(0, boardY + waveY - 50, 0, boardY + waveY + 50);
      sg.addColorStop(0, 'rgba(253,224,71,0)');
      sg.addColorStop(0.5, 'rgba(253,224,71,0.08)');
      sg.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(boardX, boardY, boardW, boardH);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawPrismCell(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    size: number,
    type: PieceType,
    gem: SpecialGem | undefined,
    fever: boolean,
    flash: number,
    time: number,
    isActive = false,
  ): void {
    const pal = PIECE_COLORS[type];
    const inset = 1;
    const w = size - inset * 2;
    const r = Math.max(4, size * 0.18);
    const x = px + inset;
    const y = py + inset;

    ctx.save();

    if (isActive || fever || gem) {
      ctx.shadowBlur = gem ? 12 : fever ? 10 : 7;
      ctx.shadowColor = fever ? 'rgba(253, 224, 71, 0.7)' : gem === 'blast' ? '#fb923c' : pal.glow;
    }

    // Rich diagonal glass gradient body
    const bodyGrad = ctx.createLinearGradient(x, y, x + w, y + w);
    bodyGrad.addColorStop(0, pal.light);
    bodyGrad.addColorStop(0.28, pal.main);
    bodyGrad.addColorStop(1, pal.dark);
    this.roundRect(ctx, x, y, w, w, r);
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Inner beveled facet
    const b = Math.max(2.5, size * 0.12);
    ctx.beginPath();
    ctx.moveTo(x + r * 0.6, y + b);
    ctx.lineTo(x + w - r * 0.6, y + b);
    ctx.lineTo(x + w - b, y + w * 0.44);
    ctx.lineTo(x + b, y + w * 0.44);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fill();

    // Bottom dark lip for tactile depth
    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    this.roundRect(ctx, x + 2, y + w - b * 1.15, w - 4, b * 0.85, 2);
    ctx.fill();

    // Inner square refraction core
    const core = w * 0.56;
    const cx = x + (w - core) / 2;
    const cy = y + (w - core) / 2;
    this.roundRect(ctx, cx, cy, core, core, Math.max(2, r * 0.5));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Outer specular rim (gold for fever pieces!)
    this.roundRect(ctx, x + 0.5, y + 0.5, w - 1, w - 1, r);
    ctx.strokeStyle = fever ? '#fde047' : 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = fever ? 1.8 : 1;
    ctx.stroke();

    // Placement/lock flash
    if (flash > 0.02) {
      this.roundRect(ctx, x, y, w, w, r);
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.8, flash * 0.72)})`;
      ctx.fill();
    }

    // Special Power Gem badge
    if (gem) {
      this.drawGemIcon(ctx, px + size / 2, py + size / 2, size * 0.34, gem, time);
    }

    ctx.restore();
  }

  private drawGemIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    rad: number,
    gem: SpecialGem,
    time: number,
  ): void {
    const pulse = 1 + Math.sin(time * 9) * 0.14;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);

    if (gem === 'blast') {
      // Glowing 3x3 bomb starburst
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(0, 0, rad * 1.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + time * 1.8;
        const rr = i % 2 === 0 ? rad * 0.78 : rad * 0.34;
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
    } else if (gem === 'laser') {
      ctx.fillStyle = '#082f49';
      ctx.beginPath();
      ctx.arc(0, 0, rad * 1.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.8, rad * 0.28);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-rad * 0.72, 0);
      ctx.lineTo(rad * 0.72, 0);
      ctx.moveTo(-rad * 0.38, -rad * 0.36);
      ctx.lineTo(-rad * 0.72, 0);
      ctx.lineTo(-rad * 0.38, rad * 0.36);
      ctx.moveTo(rad * 0.38, -rad * 0.36);
      ctx.lineTo(rad * 0.72, 0);
      ctx.lineTo(rad * 0.38, rad * 0.36);
      ctx.stroke();
    } else {
      // Wild Prism Star
      ctx.rotate(time * 1.6);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.lineTo(Math.cos(a) * rad * 1.05, Math.sin(a) * rad * 1.05);
        ctx.lineTo(Math.cos(a + Math.PI / 4) * rad * 0.34, Math.sin(a + Math.PI / 4) * rad * 0.34);
      }
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawHoldPanel(ctx: CanvasRenderingContext2D, snap: BoardSnapshot): void {
    const r = this.layout.holdRect;
    this.drawGlassPanel(ctx, r, 'HOLD', snap.canHold ? 'rgba(148,163,184,0.28)' : 'rgba(244,63,94,0.35)');
    if (snap.hold) {
      ctx.save();
      if (!snap.canHold) ctx.globalAlpha = 0.42;
      const miniCell = this.layout.isCompact ? Math.min(13, (r.w - 14) / 4) : Math.min(24, this.layout.cellSize * 0.76);
      this.drawMiniPiece(
        ctx,
        snap.hold.type,
        r.x + r.w / 2,
        r.y + (this.layout.isCompact ? r.h * 0.6 : r.h * 0.58),
        miniCell,
        snap.hold.gemType,
        Boolean(snap.hold.fever),
        snap.time,
      );
      ctx.restore();
    }
  }

  private drawNextPanel(ctx: CanvasRenderingContext2D, snap: BoardSnapshot): void {
    const r = this.layout.nextRect;
    this.drawGlassPanel(ctx, r, 'NEXT');

    const count = this.layout.isCompact ? 3 : 5;
    const items = snap.next.slice(0, count);
    const headerOffset = this.layout.isCompact ? 22 : 36;
    const slotH = (r.h - headerOffset - 8) / count;
    const miniCell = this.layout.isCompact
      ? Math.min(11.5, (r.w - 12) / 4)
      : Math.min(22, this.layout.cellSize * 0.7);

    items.forEach((item, idx) => {
      const cy = r.y + headerOffset + slotH * (idx + 0.5);
      const scale = idx === 0 ? 1 : this.layout.isCompact ? 0.85 : 0.84;
      const bob = idx === 0 ? Math.sin(snap.time * 3) * 1.5 : 0;
      this.drawMiniPiece(
        ctx,
        item.type,
        r.x + r.w / 2,
        cy + bob,
        miniCell * scale,
        item.gemType,
        Boolean(item.fever || snap.overdriveActive),
        snap.time,
      );
    });
  }

  private drawDesktopStats(ctx: CanvasRenderingContext2D, snap: BoardSnapshot): void {
    const { holdRect, overdriveRect } = this.layout;
    const x = holdRect.x;
    const w = holdRect.w;
    const y = holdRect.y + holdRect.h + 16;
    const bottomLimit = snap.mode === 'sprint' ? this.layout.boardY + this.layout.boardH : overdriveRect.y - 14;
    const h = Math.max(150, bottomLimit - y);

    this.drawGlassPanel(ctx, { x, y, w, h });

    const padX = 16;
    let cy = y + 28;
    const drawStat = (label: string, value: string, valueColor = '#f8fafc', large = false) => {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, x + padX, cy);
      cy += large ? 28 : 22;
      ctx.fillStyle = valueColor;
      ctx.font = `800 ${large ? 25 : 19}px "JetBrains Mono", monospace`;
      ctx.fillText(value, x + padX, cy);
      cy += large ? 22 : 18;
    };

    if (snap.mode === 'sprint') {
      drawStat('TIME', formatTimeMs(snap.elapsedMs), '#22d3ee', true);
      drawStat('LINES', `${snap.lines} / ${snap.targetLines}`, '#f8fafc');
      drawStat('BEST', snap.bestSprintMs ? formatTimeMs(snap.bestSprintMs) : '--:--.--', '#fbbf24');
      drawStat('SCORE', snap.score.toLocaleString(), '#cbd5e1');
    } else if (snap.mode === 'blitz') {
      const urgent = snap.blitzRemainingMs < 15000;
      drawStat('TIME LEFT', formatClockShort(snap.blitzRemainingMs), urgent ? '#fb7185' : '#22d3ee', true);
      drawStat('SCORE', snap.score.toLocaleString(), snap.overdriveActive ? '#fde047' : '#f8fafc', true);
      drawStat('BEST', snap.bestScore.toLocaleString(), '#fbbf24');
      drawStat('LINES / LVL', `${snap.lines} · L${snap.level}`, '#cbd5e1');
    } else {
      drawStat('SCORE', snap.score.toLocaleString(), snap.overdriveActive ? '#fde047' : '#f8fafc', true);
      drawStat('BEST', snap.bestScore.toLocaleString(), '#fbbf24');
      drawStat('LEVEL', String(snap.level), '#22d3ee');
      drawStat('LINES', String(snap.lines), '#cbd5e1');
    }

    // Active Combo / Back-to-Back pill
    if ((snap.combo > 0 || snap.b2b > 0) && cy + 20 < y + h) {
      const badge = snap.combo > 0 ? `COMBO ×${snap.combo + 1}` : `B2B ×${snap.b2b + 1}`;
      ctx.fillStyle = snap.combo > 0 ? 'rgba(251, 191, 36, 0.16)' : 'rgba(168, 85, 247, 0.18)';
      this.roundRect(ctx, x + padX, cy - 6, w - padX * 2, 24, 999);
      ctx.fill();
      ctx.fillStyle = snap.combo > 0 ? '#fde047' : '#e879f9';
      ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(badge, x + w / 2, cy + 10);
    }
  }

  private drawGemLegend(ctx: CanvasRenderingContext2D, snap: BoardSnapshot): void {
    const { nextRect, boardY, boardH } = this.layout;
    const y = nextRect.y + nextRect.h + 14;
    const h = boardY + boardH - y;
    if (h < 96) return;
    this.drawGlassPanel(ctx, { x: nextRect.x, y, w: nextRect.w, h }, 'PRISM GEMS');

    const rows: Array<{ gem: SpecialGem; label: string; sub: string; color: string }> = [
      { gem: 'blast', label: 'Blast', sub: '3×3 crater', color: '#fb923c' },
      { gem: 'laser', label: 'Laser', sub: 'Twin slice', color: '#38bdf8' },
      { gem: 'wild', label: 'Prism', sub: '+500 · +30% OD', color: '#fde047' },
    ];
    const startY = y + 36;
    const stepY = Math.min(34, (h - 42) / 3);
    rows.forEach((row, i) => {
      const cy = startY + i * stepY + 8;
      this.drawGemIcon(ctx, nextRect.x + 26, cy, 8.5, row.gem, snap.time);
      ctx.textAlign = 'left';
      ctx.fillStyle = row.color;
      ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(row.label, nextRect.x + 44, cy - 1);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(row.sub, nextRect.x + 44, cy + 11);
    });
  }

  private drawOverdriveWidget(ctx: CanvasRenderingContext2D, snap: BoardSnapshot): void {
    const r = this.layout.overdriveRect;
    const ready = snap.overdriveCharge >= 100 && !snap.overdriveActive;
    const borderColor = snap.overdriveActive
      ? '#fde047'
      : ready
        ? (Math.sin(snap.time * 10) > 0 ? '#fde047' : '#22d3ee')
        : 'rgba(148,163,184,0.22)';

    this.drawGlassPanel(ctx, r, undefined, borderColor);

    const pct = snap.overdriveActive
      ? Math.max(0, snap.overdriveRemainingMs / snap.overdriveMaxMs)
      : snap.overdriveCharge / 100;

    ctx.textAlign = 'left';
    ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = snap.overdriveActive || ready ? '#fde047' : '#cbd5e1';
    const label = snap.overdriveActive
      ? '⚡ OVERDRIVE 2×'
      : ready
        ? '⚡ READY! [X]'
        : '⚡ OVERDRIVE';
    ctx.fillText(label, r.x + 14, r.y + 24);

    ctx.textAlign = 'right';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      snap.overdriveActive ? `${(snap.overdriveRemainingMs / 1000).toFixed(1)}s` : `${Math.floor(snap.overdriveCharge)}%`,
      r.x + r.w - 14,
      r.y + 24,
    );

    // Progress bar track
    const bx = r.x + 14;
    const by = r.y + 38;
    const bw = r.w - 28;
    const bh = 14;
    this.roundRect(ctx, bx, by, bw, bh, 999);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fill();

    if (pct > 0.01) {
      ctx.save();
      this.roundRect(ctx, bx, by, bw, bh, 999);
      ctx.clip();
      const fg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      fg.addColorStop(0, snap.overdriveActive ? '#f59e0b' : '#22d3ee');
      fg.addColorStop(0.6, snap.overdriveActive ? '#fde047' : '#a855f7');
      fg.addColorStop(1, '#f472b6');
      ctx.fillStyle = fg;
      ctx.fillRect(bx, by, bw * pct, bh);
      ctx.restore();
    }

    ctx.textAlign = 'center';
    ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = ready ? '#fef08a' : '#64748b';
    ctx.fillText(
      ready ? 'Click or press X · Auto-saves!' : '2× score · Calm grav · Clutch save',
      r.x + r.w / 2,
      r.y + 72,
    );
  }

  private drawMiniOverdriveBar(ctx: CanvasRenderingContext2D, snap: BoardSnapshot): void {
    const r = this.layout.overdriveRect;
    const ready = snap.overdriveCharge >= 100 && !snap.overdriveActive;
    const pct = snap.overdriveActive
      ? Math.max(0, snap.overdriveRemainingMs / snap.overdriveMaxMs)
      : snap.overdriveCharge / 100;
    this.drawGlassPanel(ctx, r, 'OD', ready || snap.overdriveActive ? '#fde047' : undefined);

    const bx = r.x + r.w / 2 - 7;
    const by = r.y + 22;
    const bw = 14;
    const bh = r.h - 32;
    this.roundRect(ctx, bx, by, bw, bh, 999);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fill();

    if (pct > 0.01) {
      const fillH = bh * pct;
      const fg = ctx.createLinearGradient(0, by + bh, 0, by);
      fg.addColorStop(0, '#22d3ee');
      fg.addColorStop(1, '#fde047');
      this.roundRect(ctx, bx, by + bh - fillH, bw, fillH, 999);
      ctx.fillStyle = fg;
      ctx.fill();
    }
  }

  private drawGlassPanel(ctx: CanvasRenderingContext2D, r: Rect, title?: string, borderColor = 'rgba(148,163,184,0.2)'): void {
    ctx.save();
    this.roundRect(ctx, r.x, r.y, r.w, r.h, 14);
    ctx.fillStyle = 'rgba(10, 15, 34, 0.72)';
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = borderColor;
    ctx.stroke();

    if (title) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = `800 ${this.layout.isCompact ? 9 : 11}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(title, r.x + r.w / 2, r.y + (this.layout.isCompact ? 14 : 21));
    }
    ctx.restore();
  }

  private drawMiniPiece(
    ctx: CanvasRenderingContext2D,
    type: PieceType,
    cx: number,
    cy: number,
    cell: number,
    gem: SpecialGem | undefined,
    fever: boolean,
    time: number,
  ): void {
    const shape = PIECE_SHAPES[type][0];
    let minX = 4, maxX = 0, minY = 4, maxY = 0;
    for (const [dx, dy] of shape) {
      minX = Math.min(minX, dx);
      maxX = Math.max(maxX, dx);
      minY = Math.min(minY, dy);
      maxY = Math.max(maxY, dy);
    }
    const w = (maxX - minX + 1) * cell;
    const h = (maxY - minY + 1) * cell;
    const ox = cx - w / 2 - minX * cell;
    const oy = cy - h / 2 - minY * cell;

    shape.forEach(([dx, dy], idx) => {
      this.drawPrismCell(
        ctx,
        ox + dx * cell,
        oy + dy * cell,
        cell,
        type,
        idx === 1 ? gem : undefined,
        fever,
        0,
        time,
      );
    });
  }

  private drawEffects(ctx: CanvasRenderingContext2D, snap: BoardSnapshot): void {
    const { boardX, boardY, cellSize } = this.layout;

    // Shockwaves
    for (const s of snap.shockwaves) {
      const a = s.life / s.maxLife;
      ctx.save();
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(1.5, 4 * a);
      ctx.beginPath();
      ctx.arc(boardX + s.x * cellSize, boardY + s.y * cellSize, s.radius * cellSize, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles (shards, sparks, confetti)
    for (const p of snap.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.translate(boardX + p.x * cellSize, boardY + p.y * cellSize);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      const s = p.size * cellSize;
      if (p.shape === 'confetti') {
        ctx.fillRect(-s, -s * 0.45, s * 2, s * 0.9);
      } else if (p.shape === 'spark') {
        ctx.shadowColor = p.glow;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(0, 0, s, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.shadowColor = p.glow;
        ctx.shadowBlur = 6;
        this.roundRect(ctx, -s / 2, -s / 2, s, s, 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating callouts
    for (const ft of snap.floatingTexts) {
      const lifeRatio = ft.life / ft.maxLife;
      const alpha = lifeRatio < 0.25 ? lifeRatio / 0.25 : 1;
      const pop = lifeRatio > 0.86 ? 1 + (1 - (lifeRatio - 0.86) / 0.14) * 0.2 : 1;
      const x = boardX + ft.x * cellSize;
      const y = boardY + ft.y * cellSize;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(x, y);
      ctx.scale(ft.scale * pop, ft.scale * pop);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const mainSize = this.layout.isCompact ? 18 : 22;
      ctx.font = `800 ${mainSize}px "Baloo 2", "Plus Jakarta Sans", sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.92)';
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);

      if (ft.sub) {
        const subSize = this.layout.isCompact ? 10.5 : 12;
        ctx.font = `800 ${subSize}px "JetBrains Mono", monospace`;
        ctx.lineWidth = 4;
        ctx.strokeText(ft.sub, 0, mainSize * 0.9);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(ft.sub, 0, mainSize * 0.9);
      }
      ctx.restore();
    }
  }

  private drawCountdown(ctx: CanvasRenderingContext2D, snap: BoardSnapshot): void {
    const { boardX, boardY, boardW, boardH } = this.layout;
    const cx = boardX + boardW / 2;
    const cy = boardY + boardH / 2;
    const scale = 0.82 + snap.countdownFrac * 0.42;

    ctx.save();
    ctx.fillStyle = 'rgba(3, 7, 18, 0.44)';
    this.roundRect(ctx, boardX, boardY, boardW, boardH, 10);
    ctx.fill();

    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 84px "Baloo 2", sans-serif';
    ctx.shadowColor = 'rgba(34, 211, 238, 0.8)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(String(snap.countdownValue), 0, 0);
    ctx.restore();
  }

  private roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
}
