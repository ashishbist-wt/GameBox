import { SoundEngine } from './audio';
import {
  BACKDROP_THEMES,
  BOARD_BUFFER_ROWS,
  BOARD_COLS,
  BOARD_TOTAL_ROWS,
  BOARD_VISIBLE_ROWS,
  BagGenerator,
  PIECE_COLORS,
  PIECE_SHAPES,
  detectTSpin,
  getGravityInterval,
  getKickOffsets,
} from './pieces';
import { loadSavedData, saveData } from './storage';
import type {
  ActivePiece,
  BeamEffect,
  BoardSnapshot,
  Cell,
  DropTrail,
  EndResult,
  FloatingText,
  GameMode,
  GamePhase,
  Particle,
  PieceType,
  Rotation,
  SavedData,
  Shockwave,
  SpecialGem,
} from './types';

interface QueuedPiece {
  type: PieceType;
  gemType?: SpecialGem;
  fever?: boolean;
}

const DAS_MS = 125;
const ARR_MS = 30;
const LOCK_DELAY_MS = 500;
const MAX_LOCK_RESETS = 15;
const SPRINT_TARGET_LINES = 40;
const BLITZ_DURATION_MS = 120_000;
const OVERDRIVE_DURATION_MS = 10_000;
const NEXT_QUEUE_SIZE = 5;

export class PrismGame {
  private sound = new SoundEngine();
  private bag = new BagGenerator();
  private saved: SavedData;

  private phase: GamePhase = 'title';
  private mode: GameMode = 'marathon';
  private board: (Cell | null)[][] = [];
  private active: ActivePiece | null = null;
  private hold: QueuedPiece | null = null;
  private canHold = true;
  private nextQueue: QueuedPiece[] = [];

  private score = 0;
  private level = 1;
  private lines = 0;
  private combo = -1;
  private maxCombo = 0;
  private b2b = -1;
  private tspins = 0;
  private tetrises = 0;
  private gemsTriggered = 0;
  private overdriveSaves = 0;
  private piecesPlaced = 0;
  private piecesSinceGem = 0;
  private elapsedMs = 0;
  private blitzRemainingMs = BLITZ_DURATION_MS;

  private overdriveCharge = 0;
  private overdriveActive = false;
  private overdriveRemainingMs = 0;

  private gravityTimer = 0;
  private lockTimer = 0;
  private lockResets = 0;
  private isGrounded = false;

  private clearingRows: number[] = [];
  private clearTimer = 0;
  private clearDuration = 0;
  private pendingClearInfo: {
    rows: number[];
    tspin: 'none' | 'mini' | 'full';
    gemHits: Array<{ x: number; y: number; gem: SpecialGem }>;
  } | null = null;

  private countdownTimer = 0;
  private lastCountdownInt = 4;

  // Input state (with left/right priority)
  private moveDir: -1 | 0 | 1 = 0;
  private heldLeft = false;
  private heldRight = false;
  private heldDown = false;
  private dasTimer = 0;
  private arrTimer = 0;
  private softDropTimer = 0;

  // Visual juice
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private beams: BeamEffect[] = [];
  private dropTrails: DropTrail[] = [];
  private shockwaves: Shockwave[] = [];
  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;
  private boardPulse = 0;
  private boardPulseColor = '#22d3ee';
  private time = 0;
  private lastCallout = '';
  private lastCalloutTimer = 0;
  private isNewBest = false;
  private sprintCompleted = false;

  private onEnd?: (result: EndResult) => void;
  private onUiSync?: () => void;

  constructor(callbacks: { onEnd?: (result: EndResult) => void; onUiSync?: () => void } = {}) {
    this.saved = loadSavedData();
    this.mode = this.saved.lastMode;
    this.sound.setMuted(this.saved.muted);
    this.sound.setMusicOn(this.saved.musicOn);
    this.onEnd = callbacks.onEnd;
    this.onUiSync = callbacks.onUiSync;
    this.board = this.createEmptyBoard();
  }

  private createEmptyBoard(): (Cell | null)[][] {
    return Array.from({ length: BOARD_TOTAL_ROWS }, () => Array<Cell | null>(BOARD_COLS).fill(null));
  }

  getSavedData(): SavedData {
    return { ...this.saved };
  }

  getMode(): GameMode {
    return this.mode;
  }

  getPhase(): GamePhase {
    return this.phase;
  }

  setMode(mode: GameMode): void {
    this.mode = mode;
    this.saved.lastMode = mode;
    saveData(this.saved);
    this.onUiSync?.();
  }

  toggleMute(): boolean {
    this.saved.muted = !this.saved.muted;
    this.sound.setMuted(this.saved.muted);
    saveData(this.saved);
    this.onUiSync?.();
    return this.saved.muted;
  }

  toggleMusic(): boolean {
    this.saved.musicOn = !this.saved.musicOn;
    this.sound.setMusicOn(this.saved.musicOn);
    saveData(this.saved);
    this.onUiSync?.();
    return this.saved.musicOn;
  }

  toggleGhost(): boolean {
    this.saved.showGhost = !this.saved.showGhost;
    saveData(this.saved);
    this.onUiSync?.();
    return this.saved.showGhost;
  }

  startGame(mode?: GameMode): void {
    if (mode) this.setMode(mode);
    this.sound.unlock();
    this.board = this.createEmptyBoard();
    this.bag.reset();
    this.nextQueue = [];
    this.hold = null;
    this.canHold = true;
    this.active = null;

    this.score = 0;
    this.level = this.mode === 'blitz' ? 3 : 1;
    this.lines = 0;
    this.combo = -1;
    this.maxCombo = 0;
    this.b2b = -1;
    this.tspins = 0;
    this.tetrises = 0;
    this.gemsTriggered = 0;
    this.overdriveSaves = 0;
    this.piecesPlaced = 0;
    this.piecesSinceGem = 0;
    this.elapsedMs = 0;
    this.blitzRemainingMs = BLITZ_DURATION_MS;

    this.overdriveCharge = 0;
    this.overdriveActive = false;
    this.overdriveRemainingMs = 0;

    this.gravityTimer = 0;
    this.lockTimer = 0;
    this.lockResets = 0;
    this.isGrounded = false;
    this.clearingRows = [];
    this.clearTimer = 0;
    this.pendingClearInfo = null;

    this.particles = [];
    this.floatingTexts = [];
    this.beams = [];
    this.dropTrails = [];
    this.shockwaves = [];
    this.shakeMag = 0;
    this.boardPulse = 0;
    this.lastCallout = '';
    this.lastCalloutTimer = 0;
    this.isNewBest = false;
    this.sprintCompleted = false;

    this.clearHeldInputs();
    this.refillQueue();
    this.spawnNextPiece();

    this.phase = 'countdown';
    this.countdownTimer = 2.1; // brisk 3-2-1
    this.lastCountdownInt = 4;
    this.sound.setMusicState(false, this.level, false);
    this.onUiSync?.();
  }

  pause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.clearHeldInputs();
      this.sound.setMusicState(false, this.level, false);
      this.onUiSync?.();
    }
  }

  resume(): void {
    if (this.phase === 'paused') {
      this.sound.unlock();
      this.phase = 'countdown';
      this.countdownTimer = 1.25;
      this.lastCountdownInt = 4;
      this.onUiSync?.();
    }
  }

  returnToMenu(): void {
    this.phase = 'title';
    this.clearHeldInputs();
    this.sound.setMusicState(false, 1, false);
    this.onUiSync?.();
  }

  onVisibilityHidden(): void {
    if (this.phase === 'playing' || this.phase === 'countdown') {
      this.phase = 'paused';
      this.clearHeldInputs();
      this.onUiSync?.();
    }
    this.sound.suspend();
  }

  private clearHeldInputs(): void {
    this.heldLeft = false;
    this.heldRight = false;
    this.heldDown = false;
    this.moveDir = 0;
    this.dasTimer = 0;
    this.arrTimer = 0;
    this.softDropTimer = 0;
  }

  private refillQueue(): void {
    while (this.nextQueue.length < NEXT_QUEUE_SIZE) {
      const type = this.bag.next();
      let gemType: SpecialGem | undefined;
      if (this.mode !== 'sprint') {
        this.piecesSinceGem++;
        if (this.piecesSinceGem >= 5 && (this.piecesSinceGem >= 7 || Math.random() < 0.45)) {
          const r = Math.random();
          if (r < 0.38) gemType = 'blast';
          else if (r < 0.72) gemType = 'laser';
          else gemType = 'wild';
          this.piecesSinceGem = 0;
        }
      }
      this.nextQueue.push({
        type,
        gemType,
        fever: this.overdriveActive,
      });
    }
  }

  private spawnNextPiece(): void {
    this.refillQueue();
    const next = this.nextQueue.shift()!;
    this.refillQueue();

    const startX = next.type === 'O' ? 3 : 3;
    const startY = BOARD_BUFFER_ROWS - 2; // rows 2..3 (just entering visible playfield)

    const piece: ActivePiece = {
      type: next.type,
      rotation: 0,
      x: startX,
      y: startY,
      gemCellIndex: next.gemType ? Math.floor(Math.random() * 4) : -1,
      gemType: next.gemType,
      fever: Boolean(this.overdriveActive || next.fever),
      lastAction: 'spawn',
      lastKickIndex: 0,
    };

    // If spawn blocked, nudge up 1 row once before declaring top-out.
    if (!this.canPlace(piece.type, piece.rotation, piece.x, piece.y)) {
      if (this.canPlace(piece.type, piece.rotation, piece.x, piece.y - 1)) {
        piece.y -= 1;
      } else {
        // Clutch Overdrive Save!
        if (this.mode !== 'sprint' && this.overdriveCharge >= 100 && !this.overdriveActive) {
          this.triggerOverdrive(true);
          if (this.canPlace(piece.type, piece.rotation, piece.x, piece.y)) {
            this.active = piece;
            this.resetLockState();
            this.canHold = true;
            return;
          }
        }
        this.finishGame(false);
        return;
      }
    }

    this.active = piece;
    this.gravityTimer = 0;
    this.resetLockState();
    this.canHold = true;
  }

  private resetLockState(): void {
    this.lockTimer = 0;
    this.lockResets = 0;
    this.isGrounded = false;
  }

  private canPlace(type: PieceType, rot: Rotation, x: number, y: number): boolean {
    const shape = PIECE_SHAPES[type][rot];
    for (const [dx, dy] of shape) {
      const gx = x + dx;
      const gy = y + dy;
      if (gx < 0 || gx >= BOARD_COLS || gy >= BOARD_TOTAL_ROWS) return false;
      if (gy >= 0 && this.board[gy][gx] !== null) return false;
    }
    return true;
  }

  private computeGhostY(): number {
    if (!this.active) return 0;
    let gy = this.active.y;
    while (this.canPlace(this.active.type, this.active.rotation, this.active.x, gy + 1)) {
      gy++;
    }
    return gy;
  }

  // ===== Input Handlers =====

  setHorizontalInput(dir: -1 | 1, down: boolean): void {
    if (dir === -1) this.heldLeft = down;
    else this.heldRight = down;

    if (down) {
      this.moveDir = dir;
      this.dasTimer = 0;
      this.arrTimer = 0;
      if (this.phase === 'playing') {
        this.tryMove(dir, 0, true);
      }
    } else {
      if (this.heldLeft && !this.heldRight) this.moveDir = -1;
      else if (this.heldRight && !this.heldLeft) this.moveDir = 1;
      else this.moveDir = 0;
      this.dasTimer = 0;
      this.arrTimer = 0;
    }
  }

  setSoftDrop(down: boolean): void {
    this.heldDown = down;
    this.softDropTimer = 0;
  }

  tapMove(dir: -1 | 1): void {
    if (this.phase !== 'playing') return;
    this.tryMove(dir, 0, true);
  }

  rotate(delta: 1 | -1 | 2): void {
    if (this.phase !== 'playing' || !this.active || this.clearingRows.length > 0) return;
    const from = this.active.rotation;
    const to = ((from + delta + 4) % 4) as Rotation;
    const kicks = getKickOffsets(this.active.type, from, to);

    for (let i = 0; i < kicks.length; i++) {
      const [kx, ky] = kicks[i];
      const nx = this.active.x + kx;
      const ny = this.active.y + ky;
      if (this.canPlace(this.active.type, to, nx, ny)) {
        this.active.rotation = to;
        this.active.x = nx;
        this.active.y = ny;
        this.active.lastAction = 'rotate';
        this.active.lastKickIndex = i;
        this.sound.playRotate();
        this.onPieceAdjusted();
        return;
      }
    }
  }

  holdPiece(): void {
    if (this.phase !== 'playing' || !this.active || !this.canHold || this.clearingRows.length > 0) return;
    const current: QueuedPiece = {
      type: this.active.type,
      gemType: this.active.gemType,
      fever: this.active.fever,
    };
    this.sound.playHold();

    if (this.hold === null) {
      this.hold = current;
      this.spawnNextPiece();
    } else {
      const swapped = this.hold;
      this.hold = current;
      const piece: ActivePiece = {
        type: swapped.type,
        rotation: 0,
        x: 3,
        y: BOARD_BUFFER_ROWS - 2,
        gemCellIndex: swapped.gemType ? Math.floor(Math.random() * 4) : -1,
        gemType: swapped.gemType,
        fever: Boolean(this.overdriveActive || swapped.fever),
        lastAction: 'spawn',
        lastKickIndex: 0,
      };
      if (!this.canPlace(piece.type, piece.rotation, piece.x, piece.y)) {
        piece.y -= 1;
      }
      this.active = piece;
      this.gravityTimer = 0;
      this.resetLockState();
    }
    this.canHold = false;
    this.boardPulse = Math.max(this.boardPulse, 0.25);
    this.boardPulseColor = PIECE_COLORS[this.active?.type ?? 'I'].main;
  }

  hardDrop(): void {
    if (this.phase !== 'playing' || !this.active || this.clearingRows.length > 0) return;
    const startY = this.active.y;
    const targetY = this.computeGhostY();
    const dist = Math.max(0, targetY - startY);

    if (dist > 0) {
      this.score += dist * 2 * (this.overdriveActive ? 2 : 1);
      const shape = PIECE_SHAPES[this.active.type][this.active.rotation];
      let minX = 10;
      let maxX = -1;
      for (const [dx] of shape) {
        minX = Math.min(minX, this.active.x + dx);
        maxX = Math.max(maxX, this.active.x + dx);
      }
      const pal = PIECE_COLORS[this.active.type];
      this.dropTrails.push({
        x: minX,
        yStart: Math.max(0, startY - BOARD_BUFFER_ROWS),
        yEnd: targetY - BOARD_BUFFER_ROWS + 2.5,
        width: maxX - minX + 1,
        color: this.active.fever ? '#fde047' : pal.main,
        life: 0.22,
        maxLife: 0.22,
      });
      this.active.y = targetY;
      this.active.lastAction = 'drop';
    }

    // Impact sparks & shake
    this.sound.playHardDrop(dist);
    this.shakeMag = Math.max(this.shakeMag, dist > 2 ? 5.5 : 2.5);
    const shape = PIECE_SHAPES[this.active.type][this.active.rotation];
    const pal = PIECE_COLORS[this.active.type];
    const centerX = shape.reduce((s, [dx]) => s + this.active!.x + dx + 0.5, 0) / 4;
    const bottomY = Math.max(...shape.map(([, dy]) => this.active!.y + dy)) - BOARD_BUFFER_ROWS + 1;
    this.shockwaves.push({
      x: centerX,
      y: bottomY,
      radius: 0.3,
      maxRadius: 2.8,
      color: this.active.fever ? '#fde047' : pal.light,
      life: 0.26,
      maxLife: 0.26,
    });
    for (let i = 0; i < Math.min(18, 6 + dist); i++) {
      const [dx, dy] = shape[i % 4];
      this.particles.push({
        x: this.active.x + dx + Math.random(),
        y: this.active.y + dy - BOARD_BUFFER_ROWS + 0.9,
        vx: (Math.random() - 0.5) * 6,
        vy: -1.5 - Math.random() * 4.5,
        size: 0.08 + Math.random() * 0.14,
        color: this.active.fever ? '#fef08a' : pal.light,
        glow: pal.main,
        alpha: 1,
        life: 0.28 + Math.random() * 0.2,
        maxLife: 0.48,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 8,
        shape: 'spark',
        gravity: 14,
      });
    }

    this.lockActivePiece();
  }

  activateOverdrive(): boolean {
    if (this.phase !== 'playing' || this.mode === 'sprint') return false;
    if (this.overdriveActive || this.overdriveCharge < 100) return false;
    this.triggerOverdrive(false);
    return true;
  }

  private triggerOverdrive(isClutchSave: boolean): void {
    this.overdriveActive = true;
    this.overdriveCharge = 0;
    this.overdriveRemainingMs = OVERDRIVE_DURATION_MS;
    this.sound.playOverdriveStart(isClutchSave);
    this.boardPulse = 1;
    this.boardPulseColor = '#fde047';
    this.shakeMag = Math.max(this.shakeMag, isClutchSave ? 12 : 7);

    // Upgrade queued & active piece to gleaming fever rim
    if (this.active) this.active.fever = true;
    for (const q of this.nextQueue) q.fever = true;

    if (isClutchSave) {
      this.overdriveSaves++;
      // Vaporize bottom 4 rows cleanly!
      const startRow = BOARD_TOTAL_ROWS - 4;
      for (let r = startRow; r < BOARD_TOTAL_ROWS; r++) {
        this.beams.push({
          row: r - BOARD_BUFFER_ROWS,
          color: '#fde047',
          life: 0.48,
          maxLife: 0.48,
          thickness: 1.0,
        });
        for (let c = 0; c < BOARD_COLS; c++) {
          const cell = this.board[r][c];
          if (cell) this.spawnCellShatter(c, r - BOARD_BUFFER_ROWS, cell, 1.3);
        }
      }
      this.board.splice(startRow, 4);
      for (let i = 0; i < 4; i++) {
        this.board.unshift(Array<Cell | null>(BOARD_COLS).fill(null));
      }
      this.addFloatingText(BOARD_COLS / 2, 9, 'CLUTCH SAVE!', 'OVERDRIVE 2×', '#fde047', 1.35);
      this.setCallout('CLUTCH SAVE!');
    } else {
      this.addFloatingText(BOARD_COLS / 2, 8.5, 'OVERDRIVE!', '2× SCORE · SLOW GRAV', '#fde047', 1.3);
      this.setCallout('OVERDRIVE!');
    }

    this.spawnConfettiBurst(BOARD_COLS / 2, 10, 32, ['#fde047', '#f472b6', '#22d3ee', '#a855f7']);
    this.onUiSync?.();
  }

  private tryMove(dx: number, dy: number, isManual: boolean): boolean {
    if (!this.active || this.clearingRows.length > 0) return false;
    const nx = this.active.x + dx;
    const ny = this.active.y + dy;
    if (!this.canPlace(this.active.type, this.active.rotation, nx, ny)) {
      return false;
    }
    this.active.x = nx;
    this.active.y = ny;
    if (isManual) {
      this.active.lastAction = 'move';
      if (dx !== 0) this.sound.playMove();
      else this.sound.playSoftDrop();
      this.onPieceAdjusted();
    } else {
      this.active.lastAction = 'move';
    }
    return true;
  }

  private onPieceAdjusted(): void {
    if (!this.active) return;
    const grounded = !this.canPlace(this.active.type, this.active.rotation, this.active.x, this.active.y + 1);
    if (this.isGrounded && this.lockResets < MAX_LOCK_RESETS) {
      this.lockTimer = 0;
      this.lockResets++;
    }
    this.isGrounded = grounded;
  }

  private lockActivePiece(): void {
    if (!this.active) return;
    const piece = this.active;
    const shape = PIECE_SHAPES[piece.type][piece.rotation];

    const tspin = piece.type === 'T'
      ? detectTSpin(this.board, piece.x, piece.y, piece.rotation, piece.lastAction, piece.lastKickIndex)
      : 'none';

    let aboveTop = true;
    for (let i = 0; i < shape.length; i++) {
      const [dx, dy] = shape[i];
      const gx = piece.x + dx;
      const gy = piece.y + dy;
      if (gy >= 0 && gy < BOARD_TOTAL_ROWS && gx >= 0 && gx < BOARD_COLS) {
        this.board[gy][gx] = {
          color: piece.type,
          gem: i === piece.gemCellIndex ? piece.gemType : undefined,
          fever: piece.fever,
          flash: 1,
        };
      }
      if (gy >= BOARD_BUFFER_ROWS) aboveTop = false;
    }

    this.piecesPlaced++;
    this.active = null;

    // Detect full rows
    const fullRows: number[] = [];
    for (let r = 0; r < BOARD_TOTAL_ROWS; r++) {
      if (this.board[r].every((c) => c !== null)) {
        fullRows.push(r);
      }
    }

    if (fullRows.length > 0) {
      const gemHits: Array<{ x: number; y: number; gem: SpecialGem }> = [];
      for (const r of fullRows) {
        for (let c = 0; c < BOARD_COLS; c++) {
          const cell = this.board[r][c];
          if (cell?.gem) {
            gemHits.push({ x: c, y: r, gem: cell.gem });
          }
        }
      }

      this.clearingRows = fullRows;
      this.clearDuration = fullRows.length >= 4 || tspin !== 'none' ? 0.145 : 0.095;
      this.clearTimer = this.clearDuration;
      this.pendingClearInfo = { rows: fullRows, tspin, gemHits };
      this.shakeMag = Math.max(this.shakeMag, fullRows.length >= 4 ? 9 : fullRows.length * 2.2);

      const pal = PIECE_COLORS[piece.type];
      for (const r of fullRows) {
        this.beams.push({
          row: r - BOARD_BUFFER_ROWS,
          color: fullRows.length >= 4 ? '#fde047' : pal.light,
          life: 0.28,
          maxLife: 0.28,
          thickness: fullRows.length >= 4 ? 1.0 : 0.72,
        });
      }
      return;
    }

    // No lines cleared: check T-Spin Zero & reset combo
    if (tspin !== 'none') {
      const base = tspin === 'full' ? 400 : 100;
      const pts = base * this.level * (this.overdriveActive ? 2 : 1);
      this.score += pts;
      this.tspins++;
      if (this.mode !== 'sprint') this.addOverdriveCharge(tspin === 'full' ? 14 : 6);
      this.sound.playLineClear(0, Math.max(0, this.combo), true);
      this.addFloatingText(
        piece.x + 1.5,
        Math.max(1, piece.y - BOARD_BUFFER_ROWS),
        tspin === 'full' ? 'T-SPIN!' : 'MINI T-SPIN',
        `+${pts}`,
        '#e879f9',
        1.05,
      );
    }

    this.combo = -1;

    if (aboveTop) {
      if (this.mode !== 'sprint' && this.overdriveCharge >= 100 && !this.overdriveActive) {
        this.triggerOverdrive(true);
        this.spawnNextPiece();
        return;
      }
      this.finishGame(false);
      return;
    }

    this.sound.playLock();
    this.spawnNextPiece();
  }

  private resolveLineClear(): void {
    const info = this.pendingClearInfo;
    this.pendingClearInfo = null;
    this.clearingRows = [];
    if (!info) return;

    const { rows, tspin, gemHits } = info;
    const rowsToRemove = new Set<number>(rows);
    let extraBonus = 0;

    // Trigger special prism gems!
    for (const hit of gemHits) {
      this.gemsTriggered++;
      if (hit.gem === 'blast') {
        this.sound.playGemBlast();
        this.shakeMag = Math.max(this.shakeMag, 11);
        extraBonus += 350;
        this.addFloatingText(hit.x + 0.5, Math.max(1, hit.y - BOARD_BUFFER_ROWS), 'BOOM! 3×3', '+350', '#fb923c', 1.15);
        this.shockwaves.push({
          x: hit.x + 0.5,
          y: hit.y - BOARD_BUFFER_ROWS + 0.5,
          radius: 0.4,
          maxRadius: 3.4,
          color: '#fb923c',
          life: 0.38,
          maxLife: 0.38,
        });
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const tx = hit.x + dx;
            const ty = hit.y + dy;
            if (ty >= 0 && ty < BOARD_TOTAL_ROWS && tx >= 0 && tx < BOARD_COLS) {
              const cell = this.board[ty][tx];
              if (cell) {
                this.spawnCellShatter(tx, ty - BOARD_BUFFER_ROWS, cell, 1.35);
                this.board[ty][tx] = null;
              }
            }
          }
        }
      } else if (hit.gem === 'laser') {
        this.sound.playGemLaser();
        this.shakeMag = Math.max(this.shakeMag, 8);
        const adj = hit.y + 1 < BOARD_TOTAL_ROWS ? hit.y + 1 : hit.y - 1;
        if (adj >= 0 && !rowsToRemove.has(adj)) {
          rowsToRemove.add(adj);
          this.beams.push({
            row: adj - BOARD_BUFFER_ROWS,
            color: '#38bdf8',
            life: 0.38,
            maxLife: 0.38,
            thickness: 1.0,
          });
          this.addFloatingText(BOARD_COLS / 2, Math.max(1, adj - BOARD_BUFFER_ROWS), 'LASER SLICE!', '+300', '#38bdf8', 1.1);
          extraBonus += 300;
        }
      } else if (hit.gem === 'wild') {
        this.sound.playGemWild();
        extraBonus += 500;
        if (this.mode !== 'sprint') this.addOverdriveCharge(30);
        this.addFloatingText(hit.x + 0.5, Math.max(1, hit.y - BOARD_BUFFER_ROWS), 'PRISM GEM!', '+500 · +30% OD', '#fde047', 1.18);
        this.spawnConfettiBurst(hit.x + 0.5, hit.y - BOARD_BUFFER_ROWS + 0.5, 22, ['#fde047', '#ffffff', '#22d3ee']);
      }
    }

    // Shatter all cleared rows & count fever cells
    let feverBonus = 0;
    const sortedRemove = [...rowsToRemove].sort((a, b) => a - b);
    for (const r of sortedRemove) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const cell = this.board[r][c];
        if (cell) {
          if (cell.fever) feverBonus += 20;
          this.spawnCellShatter(c, r - BOARD_BUFFER_ROWS, cell, rows.length >= 4 ? 1.25 : 1.0);
        }
      }
    }

    // Remove rows and prepend empty rows
    const kept = this.board.filter((_, idx) => !rowsToRemove.has(idx));
    while (kept.length < BOARD_TOTAL_ROWS) {
      kept.unshift(Array<Cell | null>(BOARD_COLS).fill(null));
    }
    this.board = kept;

    // Score calculation
    const count = rows.length;
    const isDifficult = count >= 4 || tspin !== 'none';
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);

    if (isDifficult) {
      this.b2b++;
    } else {
      this.b2b = -1;
    }

    let basePts = 0;
    let label = '';
    let color = '#e2e8f0';
    let scale = 1.0;

    if (tspin === 'full') {
      this.tspins++;
      if (count === 1) { basePts = 800; label = 'T-SPIN SINGLE!'; }
      else if (count === 2) { basePts = 1200; label = 'T-SPIN DOUBLE!'; }
      else { basePts = 1600; label = 'T-SPIN TRIPLE!'; }
      color = '#e879f9';
      scale = 1.28;
    } else if (tspin === 'mini') {
      this.tspins++;
      basePts = count === 1 ? 200 : 400;
      label = count === 1 ? 'MINI T-SPIN' : 'MINI T-DBL';
      color = '#c084fc';
      scale = 1.1;
    } else if (count === 1) {
      basePts = 100;
      label = 'SINGLE';
      color = '#94a3b8';
    } else if (count === 2) {
      basePts = 300;
      label = 'DOUBLE!';
      color = '#38bdf8';
      scale = 1.08;
    } else if (count === 3) {
      basePts = 500;
      label = 'TRIPLE!';
      color = '#a855f7';
      scale = 1.18;
    } else {
      basePts = 800;
      this.tetrises++;
      label = 'TETRIS!';
      color = '#fde047';
      scale = 1.38;
    }

    const b2bMult = isDifficult && this.b2b > 0 ? 1.5 : 1;
    const comboBonus = this.combo > 0 ? 50 * this.combo * this.level : 0;
    const odMult = this.overdriveActive ? 2 : 1;
    const totalPts = Math.round((basePts * this.level * b2bMult + comboBonus + extraBonus + feverBonus) * odMult);

    this.score += totalPts;
    const totalCleared = sortedRemove.length;
    this.lines += totalCleared;

    // Charge Overdrive
    if (this.mode !== 'sprint' && !this.overdriveActive) {
      const charge = count * 12 + (count >= 4 ? 18 : 0) + (tspin === 'full' ? 20 : 0) + Math.max(0, this.combo) * 4;
      this.addOverdriveCharge(charge);
    }

    // All-Clear check
    const allEmpty = this.board.every((row) => row.every((c) => c === null));
    if (allEmpty) {
      const pcPts = 3000 * this.level * odMult;
      this.score += pcPts;
      this.sound.playAllClear();
      this.addFloatingText(BOARD_COLS / 2, 7.5, 'PERFECT CLEAR!', `+${pcPts}`, '#34d399', 1.42);
      this.spawnConfettiBurst(BOARD_COLS / 2, 10, 46, ['#fde047', '#34d399', '#22d3ee', '#f472b6', '#a855f7']);
      this.setCallout('PERFECT CLEAR!');
    } else {
      this.sound.playLineClear(count, Math.max(0, this.combo), tspin !== 'none');
    }

    const midRow = rows.reduce((a, b) => a + b, 0) / rows.length - BOARD_BUFFER_ROWS;
    const subParts: string[] = [`+${totalPts.toLocaleString()}`];
    if (isDifficult && this.b2b > 0) subParts.push(`B2B ×${this.b2b + 1}`);
    if (this.combo > 0) subParts.push(`COMBO ×${this.combo + 1}`);

    if (count >= 2 || tspin !== 'none' || this.combo > 0 || (isDifficult && this.b2b > 0)) {
      this.addFloatingText(BOARD_COLS / 2, Math.max(1.5, midRow), label, subParts.join(' · '), color, scale);
      this.setCallout(label);
    } else {
      this.addFloatingText(BOARD_COLS / 2, Math.max(1.5, midRow), `+${totalPts}`, undefined, '#cbd5e1', 0.92);
    }

    this.boardPulse = Math.max(this.boardPulse, count >= 4 || tspin !== 'none' ? 0.9 : 0.4);
    this.boardPulseColor = color;

    if (count >= 4) {
      this.spawnConfettiBurst(BOARD_COLS / 2, Math.max(2, midRow), 28, ['#fde047', '#22d3ee', '#a855f7', '#f472b6']);
    }

    // Level progression (Marathon & Blitz)
    if (this.mode === 'marathon') {
      const nextLevel = Math.floor(this.lines / 10) + 1;
      if (nextLevel > this.level) {
        this.level = nextLevel;
        this.sound.playLevelUp();
        this.addFloatingText(BOARD_COLS / 2, 5.5, `LEVEL ${this.level}`, 'SPEED UP!', '#22d3ee', 1.18);
      }
    } else if (this.mode === 'blitz') {
      const nextLevel = 3 + Math.floor(this.lines / 8);
      if (nextLevel > this.level) {
        this.level = Math.min(12, nextLevel);
        this.sound.playLevelUp();
      }
    }

    // Sprint completion!
    if (this.mode === 'sprint' && this.lines >= SPRINT_TARGET_LINES) {
      this.lines = SPRINT_TARGET_LINES;
      this.finishGame(true);
      return;
    }

    this.onUiSync?.();
    this.spawnNextPiece();
  }

  private addOverdriveCharge(amount: number): void {
    const prev = this.overdriveCharge;
    this.overdriveCharge = Math.min(100, this.overdriveCharge + amount);
    if (prev < 100 && this.overdriveCharge >= 100) {
      this.addFloatingText(BOARD_COLS / 2, 6, 'OVERDRIVE READY!', 'PRESS X OR TAP ⚡', '#fde047', 1.18);
      this.boardPulse = 0.85;
      this.boardPulseColor = '#fde047';
    }
  }

  private setCallout(text: string): void {
    this.lastCallout = text;
    this.lastCalloutTimer = 1.6;
  }

  private spawnCellShatter(col: number, visRow: number, cell: Cell, speedMult: number): void {
    const pal = PIECE_COLORS[cell.color];
    const pieces = 3;
    for (let i = 0; i < pieces; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (2.2 + Math.random() * 5.8) * speedMult;
      this.particles.push({
        x: col + 0.2 + Math.random() * 0.6,
        y: visRow + 0.2 + Math.random() * 0.6,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 3.6,
        size: 0.14 + Math.random() * 0.2,
        color: cell.fever ? '#fde047' : Math.random() < 0.35 ? pal.light : pal.main,
        glow: pal.main,
        alpha: 1,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        shape: 'shard',
        gravity: 16,
      });
    }
  }

  private spawnConfettiBurst(x: number, y: number, count: number, colors: string[]): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 3 + Math.random() * 8.5;
      const c = colors[i % colors.length];
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 4.5,
        size: 0.15 + Math.random() * 0.16,
        color: c,
        glow: c,
        alpha: 1,
        life: 0.7 + Math.random() * 0.5,
        maxLife: 1.2,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 12,
        shape: 'confetti',
        gravity: 11,
      });
    }
  }

  private addFloatingText(x: number, y: number, text: string, sub: string | undefined, color: string, scale = 1): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -1.65,
      text,
      sub,
      color,
      scale,
      life: 1.15,
      maxLife: 1.15,
    });
  }

  private finishGame(sprintWin: boolean): void {
    this.phase = 'gameover';
    this.active = null;
    this.sprintCompleted = sprintWin;
    this.clearHeldInputs();
    this.sound.setMusicState(false, this.level, false);
    this.sound.playGameOver(sprintWin);

    let newBest = false;
    if (this.mode === 'marathon') {
      if (this.score > this.saved.bestMarathon) {
        this.saved.bestMarathon = this.score;
        newBest = true;
      }
    } else if (this.mode === 'blitz') {
      if (this.score > this.saved.bestBlitz) {
        this.saved.bestBlitz = this.score;
        newBest = true;
      }
    } else if (this.mode === 'sprint' && sprintWin) {
      if (this.saved.bestSprintMs === null || this.elapsedMs < this.saved.bestSprintMs) {
        this.saved.bestSprintMs = Math.round(this.elapsedMs);
        newBest = true;
      }
    }
    this.isNewBest = newBest;
    if (newBest) {
      saveData(this.saved);
      this.spawnConfettiBurst(BOARD_COLS / 2, 8, 52, ['#fde047', '#22d3ee', '#f472b6', '#34d399', '#a855f7']);
    }

    const result: EndResult = {
      mode: this.mode,
      score: this.score,
      lines: this.lines,
      level: this.level,
      maxCombo: this.maxCombo,
      tspins: this.tspins,
      tetrises: this.tetrises,
      gemsTriggered: this.gemsTriggered,
      overdriveSaves: this.overdriveSaves,
      piecesPlaced: this.piecesPlaced,
      elapsedMs: this.elapsedMs,
      isNewBest: newBest,
      sprintCompleted: sprintWin,
    };

    this.onEnd?.(result);
    this.onUiSync?.();
  }

  private computeWarningLevel(): number {
    let highest = BOARD_TOTAL_ROWS;
    for (let r = BOARD_BUFFER_ROWS; r < BOARD_TOTAL_ROWS; r++) {
      if (this.board[r].some((c) => c !== null)) {
        highest = r;
        break;
      }
    }
    const stackHeight = BOARD_TOTAL_ROWS - highest;
    if (stackHeight < 14) return 0;
    return Math.min(1, (stackHeight - 13) / 6);
  }

  update(rawDt: number): void {
    const dt = Math.min(0.05, Math.max(0, rawDt));
    this.time += dt;

    // Update FX in every phase so explosions finish gracefully
    this.updateEffects(dt);

    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const num = Math.ceil(this.countdownTimer / 0.7);
      if (num < this.lastCountdownInt && num >= 1 && num <= 3) {
        this.lastCountdownInt = num;
        this.sound.playCountdown(false);
      }
      if (this.countdownTimer <= 0) {
        this.phase = 'playing';
        this.sound.playCountdown(true);
        this.sound.setMusicState(true, this.level, this.overdriveActive);
        this.onUiSync?.();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    this.elapsedMs += dt * 1000;

    // Blitz timer
    if (this.mode === 'blitz') {
      this.blitzRemainingMs -= dt * 1000;
      if (this.blitzRemainingMs <= 0) {
        this.blitzRemainingMs = 0;
        this.finishGame(true);
        return;
      }
    }

    // Overdrive timer
    if (this.overdriveActive) {
      this.overdriveRemainingMs -= dt * 1000;
      this.sound.setMusicState(true, this.level, true);
      if (this.overdriveRemainingMs <= 0) {
        this.overdriveActive = false;
        this.overdriveRemainingMs = 0;
        this.sound.playOverdriveEnd();
        this.sound.setMusicState(true, this.level, false);
        this.onUiSync?.();
      }
    } else {
      this.sound.setMusicState(true, this.level, false);
    }

    // Line-clear hitstop pause
    if (this.clearingRows.length > 0) {
      this.clearTimer -= dt;
      if (this.clearTimer <= 0) {
        this.resolveLineClear();
      }
      return;
    }

    // Horizontal DAS / ARR
    if (this.moveDir !== 0) {
      this.dasTimer += dt * 1000;
      if (this.dasTimer >= DAS_MS) {
        this.arrTimer += dt * 1000;
        while (this.arrTimer >= ARR_MS) {
          this.arrTimer -= ARR_MS;
          if (!this.tryMove(this.moveDir, 0, true)) break;
        }
      }
    }

    if (!this.active) {
      this.spawnNextPiece();
      return;
    }

    // Gravity
    let interval = getGravityInterval(this.level);
    if (this.overdriveActive) {
      interval *= 1.85; // Calm slow-mo feel during Overdrive!
    }

    if (this.heldDown) {
      const softInterval = Math.min(interval * 0.12, 0.036);
      this.softDropTimer += dt;
      while (this.softDropTimer >= softInterval) {
        this.softDropTimer -= softInterval;
        if (this.tryMove(0, 1, false)) {
          this.score += this.overdriveActive ? 2 : 1;
          this.gravityTimer = 0;
        } else {
          this.isGrounded = true;
          break;
        }
      }
    } else {
      this.gravityTimer += dt;
      while (this.gravityTimer >= interval) {
        this.gravityTimer -= interval;
        if (!this.tryMove(0, 1, false)) {
          this.isGrounded = true;
          break;
        }
      }
    }

    // Lock delay
    const currentlyGrounded = !this.canPlace(this.active.type, this.active.rotation, this.active.x, this.active.y + 1);
    this.isGrounded = currentlyGrounded;
    if (currentlyGrounded) {
      this.lockTimer += dt * 1000;
      if (this.lockTimer >= LOCK_DELAY_MS) {
        this.lockActivePiece();
      }
    } else {
      this.lockTimer = Math.max(0, this.lockTimer - dt * 200);
    }
  }

  private updateEffects(dt: number): void {
    // Decay cell flashes
    for (let r = 0; r < BOARD_TOTAL_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        const cell = this.board[r][c];
        if (cell && cell.flash && cell.flash > 0) {
          cell.flash = Math.max(0, cell.flash - dt * 5);
        }
      }
    }

    // Screen shake
    if (this.shakeMag > 0.1) {
      this.shakeX = (Math.random() - 0.5) * 2 * this.shakeMag;
      this.shakeY = (Math.random() - 0.5) * 2 * this.shakeMag;
      this.shakeMag *= Math.pow(0.015, dt);
    } else {
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }

    this.boardPulse = Math.max(0, this.boardPulse - dt * 1.9);
    this.lastCalloutTimer = Math.max(0, this.lastCalloutTimer - dt);

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      p.alpha = Math.min(1, p.life / (p.maxLife * 0.45));
      if (p.y > BOARD_VISIBLE_ROWS + 2) {
        this.particles.splice(i, 1);
      }
    }

    // Floating texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.28, dt);
    }

    // Beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) this.beams.splice(i, 1);
    }

    // Drop trails
    for (let i = this.dropTrails.length - 1; i >= 0; i--) {
      const d = this.dropTrails[i];
      d.life -= dt;
      if (d.life <= 0) this.dropTrails.splice(i, 1);
    }

    // Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const p = 1 - s.life / s.maxLife;
      s.radius = s.maxRadius * (1 - Math.pow(1 - p, 2.4));
    }
  }

  getSnapshot(): BoardSnapshot {
    const themeIndex = this.overdriveActive
      ? 3
      : Math.floor((this.level - 1) / 3) % BACKDROP_THEMES.length;

    const bestScore = this.mode === 'blitz' ? this.saved.bestBlitz : this.saved.bestMarathon;

    return {
      phase: this.phase,
      mode: this.mode,
      board: this.board,
      active: this.active,
      ghostY: this.computeGhostY(),
      hold: this.hold,
      canHold: this.canHold,
      next: this.nextQueue.slice(0, NEXT_QUEUE_SIZE),
      score: this.score,
      bestScore,
      bestSprintMs: this.saved.bestSprintMs,
      level: this.level,
      lines: this.lines,
      targetLines: this.mode === 'sprint' ? SPRINT_TARGET_LINES : 0,
      combo: Math.max(0, this.combo),
      maxCombo: this.maxCombo,
      b2b: Math.max(0, this.b2b),
      tspins: this.tspins,
      tetrises: this.tetrises,
      gemsTriggered: this.gemsTriggered,
      piecesPlaced: this.piecesPlaced,
      elapsedMs: this.elapsedMs,
      blitzRemainingMs: this.blitzRemainingMs,
      overdriveCharge: this.overdriveCharge,
      overdriveActive: this.overdriveActive,
      overdriveRemainingMs: this.overdriveRemainingMs,
      overdriveMaxMs: OVERDRIVE_DURATION_MS,
      overdriveSaves: this.overdriveSaves,
      clearingRows: this.clearingRows,
      clearTimer: this.clearTimer,
      clearDuration: this.clearDuration,
      countdownValue: Math.max(1, Math.min(3, Math.ceil(this.countdownTimer / 0.7))),
      countdownFrac: (this.countdownTimer % 0.7) / 0.7,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      boardPulse: this.boardPulse,
      boardPulseColor: this.boardPulseColor,
      lockProgress: this.isGrounded ? Math.min(1, this.lockTimer / LOCK_DELAY_MS) : 0,
      showGhost: this.saved.showGhost,
      isNewBest: this.isNewBest,
      sprintCompleted: this.sprintCompleted,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      beams: this.beams,
      dropTrails: this.dropTrails,
      shockwaves: this.shockwaves,
      themeIndex,
      warningLevel: this.computeWarningLevel(),
      time: this.time,
      lastCallout: this.lastCallout,
      lastCalloutTimer: this.lastCalloutTimer,
    };
  }
}
