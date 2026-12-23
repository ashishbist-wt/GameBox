import { TablaAudioEngine } from './audio';
import { generateStageChart } from './charts';
import {
  FEVER_DURATION_SEC,
  FLOW_DELTAS,
  HIT_WINDOWS_MS,
  PULSE_GAIN,
  SCORE_VALUES,
  STAGES,
  ZONES,
  computeRank,
  getComboMultiplier,
} from './config';
import { computeLayout, pickLaneAtPoint, type GameLayout } from './layout';
import type {
  BeatNote,
  DrumRipple,
  FloatingText,
  GamePhase,
  HudSnapshot,
  JudgementKind,
  LaneId,
  Lantern,
  LightningBolt,
  Particle,
  SavedScores,
  StageChart,
} from './types';

const STORAGE_KEY = 'tabla_pulse_scores_v1';

function loadScores(): SavedScores {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { bestTotalScore: 0, stageBest: {} };
    const parsed = JSON.parse(raw) as Partial<SavedScores>;
    return {
      bestTotalScore: typeof parsed.bestTotalScore === 'number' ? parsed.bestTotalScore : 0,
      stageBest: parsed.stageBest && typeof parsed.stageBest === 'object' ? parsed.stageBest : {},
    };
  } catch {
    return { bestTotalScore: 0, stageBest: {} };
  }
}

function saveScores(scores: SavedScores): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
  } catch {
    // ignore storage quota errors
  }
}

export class TablaPulseEngine {
  public readonly audio = new TablaAudioEngine();
  public layout: GameLayout;

  public phase: GamePhase = 'title';
  public selectedStageIndex = 0;
  public stageIndex = 0;
  public chart: StageChart;

  public songElapsed = 0;
  public visualTime = 0;
  public currentBeatInCycle = 0;
  public currentBpm = STAGES[0].bpmStart;
  public beatPulse = 0; // 0..1 decays fast after every beat
  public samPulse = 0; // 0..1 decays slower after every Sam downbeat
  public screenShake = 0;
  public lightningFlash = 0;

  // Drum visual depression & glow per lane
  public laneFlash: [number, number, number, number] = [0, 0, 0, 0];
  public bayanBounce = 0;
  public dayanBounce = 0;

  // Gameplay scoring state
  public totalScore = 0;
  public stageScore = 0;
  public combo = 0;
  public bestCombo = 0;
  public flow = 100;
  public pulseCharge = 0;
  public feverActive = false;
  public feverTimer = 0;
  public perfectCount = 0;
  public greatCount = 0;
  public goodCount = 0;
  public missCount = 0;
  public failReason = '';
  public lastErrorMs: number | null = null;
  public phaseBanner = '';
  public phaseBannerSub = '';
  public phaseBannerTimer = 0;
  public countdownBeatPlayed = -1;

  // Visual FX pools
  public particles: Particle[] = [];
  public ripples: DrumRipple[] = [];
  public popups: FloatingText[] = [];
  public bolts: LightningBolt[] = [];
  public lanterns: Lantern[] = [];

  public savedScores: SavedScores;
  private nextMarkerIdx = 0;
  private nextPhaseBreakIdx = 0;
  private lastAudioTime: number | null = null;
  private hudEmitAccum = 0;
  private journeyMode = true;
  private onHudUpdate: (s: HudSnapshot) => void;
  private hoverLane: LaneId | null = null;
  private activeGlowByNoteTime = 0;

  constructor(opts: { onHudUpdate: (s: HudSnapshot) => void }) {
    this.onHudUpdate = opts.onHudUpdate;
    this.savedScores = loadScores();
    this.layout = computeLayout(window.innerWidth, window.innerHeight);
    this.chart = generateStageChart(STAGES[0]);
    this.initLanterns();
  }

  private initLanterns(): void {
    this.lanterns = [];
    for (let i = 0; i < 14; i++) {
      this.lanterns.push({
        xRatio: Math.random(),
        yRatio: 0.08 + Math.random() * 0.36,
        scale: 0.45 + Math.random() * 0.72,
        speed: 0.006 + Math.random() * 0.011,
        phase: Math.random() * Math.PI * 2,
        drift: 0.004 + Math.random() * 0.008,
      });
    }
  }

  public getHoverLane(): LaneId | null {
    return this.hoverLane;
  }

  public resize(w: number, h: number): void {
    this.layout = computeLayout(w, h);
  }

  public selectStage(index: number): void {
    const clamped = Math.max(0, Math.min(STAGES.length - 1, index));
    this.selectedStageIndex = clamped;
    this.stageIndex = clamped;
    this.chart = generateStageChart(STAGES[clamped]);
    this.currentBpm = STAGES[clamped].bpmStart;
    this.audio.setStageTuning(STAGES[clamped]);
    this.emitHud();
  }

  public startJourney(startIndex = this.selectedStageIndex): void {
    this.journeyMode = startIndex === 0;
    this.totalScore = 0;
    this.startStage(startIndex);
  }

  public startStage(index: number): void {
    this.audio.unlock();
    const clamped = Math.max(0, Math.min(STAGES.length - 1, index));
    this.stageIndex = clamped;
    this.selectedStageIndex = clamped;
    const stage = STAGES[clamped];

    this.chart = generateStageChart(stage);
    this.phase = 'playing';
    this.songElapsed = 0;
    this.currentBeatInCycle = 0;
    this.currentBpm = stage.bpmStart;
    this.stageScore = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.flow = 100;
    this.pulseCharge = 0;
    this.feverActive = false;
    this.feverTimer = 0;
    this.perfectCount = 0;
    this.greatCount = 0;
    this.goodCount = 0;
    this.missCount = 0;
    this.failReason = '';
    this.lastErrorMs = null;
    this.nextMarkerIdx = 0;
    this.nextPhaseBreakIdx = 0;
    this.countdownBeatPlayed = -1;
    this.phaseBanner = stage.talaName.toUpperCase();
    this.phaseBannerSub = `${stage.bpmStart} → ${stage.bpmEnd} BPM`;
    this.phaseBannerTimer = 2.0;

    this.particles = [];
    this.ripples = [];
    this.popups = [];
    this.bolts = [];
    this.laneFlash = [0, 0, 0, 0];
    this.bayanBounce = 0;
    this.dayanBounce = 0;
    this.beatPulse = 0;
    this.samPulse = 0;
    this.screenShake = 0;
    this.lightningFlash = 0;

    this.audio.setStageTuning(stage);
    this.audio.startDrone(stage.rootHz);
    this.audio.duckDrone(false);
    this.lastAudioTime = this.audio.getCurrentTime();
    this.emitHud();
  }

  public startNextStage(): void {
    if (this.stageIndex + 1 < STAGES.length) {
      this.startStage(this.stageIndex + 1);
    } else {
      this.startJourney(0);
    }
  }

  public retryStage(): void {
    this.startStage(this.stageIndex);
  }

  public returnToMenu(): void {
    this.phase = 'title';
    this.audio.stopDrone();
    this.feverActive = false;
    this.phaseBannerTimer = 0;
    this.particles = [];
    this.ripples = [];
    this.popups = [];
    this.bolts = [];
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.audio.duckDrone(true);
      this.lastAudioTime = null;
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.audio.unlock();
      this.audio.duckDrone(false);
      this.lastAudioTime = this.audio.getCurrentTime();
      this.emitHud();
    }
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud();
  }

  public triggerFever(): boolean {
    if (this.phase !== 'playing' || this.feverActive || this.pulseCharge < 100) return false;
    this.feverActive = true;
    this.feverTimer = FEVER_DURATION_SEC;
    this.pulseCharge = 0;
    this.flow = Math.min(100, this.flow + 18);
    this.samPulse = 1.0;
    this.screenShake = Math.max(this.screenShake, 8);
    this.phaseBanner = 'SAM PULSE 2×!';
    this.phaseBannerSub = 'Golden Brass Fever Active';
    this.phaseBannerTimer = 1.75;
    this.audio.playFeverStart();

    if (this.chart.stage.palette.lightning) {
      this.spawnLightning();
    }

    // Golden shockwave rings from both drums
    const b = this.layout.bayan;
    const d = this.layout.dayan;
    this.ripples.push(
      { lane: 0, drum: 'bayan', x: b.cx, y: b.cy, radius: b.radius * 0.4, maxRadius: b.radius * 2.2, alpha: 0.95, color: '#fbbf24', lineWidth: 5 },
      { lane: 3, drum: 'dayan', x: d.cx, y: d.cy, radius: d.radius * 0.4, maxRadius: d.radius * 2.2, alpha: 0.95, color: '#fef08a', lineWidth: 5 },
    );
    this.spawnBurst(this.layout.w * 0.5, this.layout.bayan.cy - 20, '#fbbf24', 28);
    this.emitHud();
    return true;
  }

  public handlePointerMove(x: number, y: number): void {
    this.hoverLane = pickLaneAtPoint(this.layout, x, y);
  }

  public handlePointerDown(x: number, y: number): void {
    this.audio.unlock();
    const lane = pickLaneAtPoint(this.layout, x, y);
    if (lane !== null) {
      this.hitLane(lane);
      return;
    }
    // Allow clicking directly on the Fever emblem area when charged during gameplay
    if (this.phase === 'playing' && this.pulseCharge >= 100 && !this.feverActive) {
      const dist = Math.hypot(x - this.layout.talaWheel.cx, y - this.layout.talaWheel.cy);
      if (dist <= this.layout.talaWheel.r + 22) {
        this.triggerFever();
      }
    }
  }

  public hitLane(lane: LaneId): void {
    this.audio.unlock();
    const zone = this.layout.zones[lane];
    const meta = ZONES[lane];

    // Physical drum press animation & ripple always fires immediately (even on title screen jam!)
    this.laneFlash[lane] = 1.0;
    if (meta.drum === 'bayan') {
      this.bayanBounce = Math.max(this.bayanBounce, lane === 0 ? 1.0 : 0.72);
    } else {
      this.dayanBounce = Math.max(this.dayanBounce, lane === 3 ? 0.9 : 0.78);
    }

    // Play authentic drum voice right away
    this.audio.playLane(lane, 1.0, this.feverActive);

    this.ripples.push({
      lane,
      drum: meta.drum,
      x: zone.x,
      y: zone.y,
      radius: 12,
      maxRadius: zone.hitR * 2.55,
      alpha: 0.9,
      color: this.feverActive ? '#fde047' : meta.color,
      lineWidth: 3.5,
    });

    if (this.phase !== 'playing') {
      // Title screen interactive tabla jamming!
      this.spawnBurst(zone.x, zone.y, meta.color, 7);
      this.popups.push({
        x: zone.x,
        y: zone.y - 26,
        vy: -52,
        text: meta.bolHi,
        sub: meta.bol,
        color: meta.color,
        life: 0.65,
        maxLife: 0.65,
        scale: 1,
      });
      return;
    }

    // Find closest pending note in this lane
    const goodSec = HIT_WINDOWS_MS.good / 1000;
    const earlyMissSec = HIT_WINDOWS_MS.missEarly / 1000;

    let candidate: BeatNote | null = null;
    let bestAbs = Infinity;

    for (const note of this.chart.notes) {
      if (note.state !== 'pending' || note.lane !== lane) continue;
      const diff = this.songElapsed - note.time;
      const absDiff = Math.abs(diff);
      if (absDiff < bestAbs) {
        bestAbs = absDiff;
        candidate = note;
      }
      // Notes are sorted by time; stop scanning far ahead
      if (note.time - this.songElapsed > earlyMissSec + 0.08) break;
    }

    if (candidate && bestAbs <= goodSec) {
      const errMs = (this.songElapsed - candidate.time) * 1000;
      const absMs = Math.abs(errMs);
      let judge: Exclude<JudgementKind, 'miss'> = 'good';
      if (absMs <= HIT_WINDOWS_MS.perfect) judge = 'perfect';
      else if (absMs <= HIT_WINDOWS_MS.great) judge = 'great';

      this.resolveNoteHit(candidate, judge, errMs);
    } else if (candidate && bestAbs <= earlyMissSec && this.songElapsed < candidate.time) {
      // Soft early feedback without prematurely eating the note
      this.popups.push({
        x: zone.x,
        y: zone.y - 28,
        vy: -38,
        text: 'EARLY',
        sub: '',
        color: '#94a3b8',
        life: 0.42,
        maxLife: 0.42,
        scale: 0.85,
      });
    } else {
      // Free-jam tap sparkle
      this.spawnBurst(zone.x, zone.y, meta.color, 4);
    }
  }

  public get feverRemaining(): number {
    return this.feverActive ? Math.max(0, this.feverTimer / FEVER_DURATION_SEC) : 0;
  }

  private resolveNoteHit(note: BeatNote, judge: Exclude<JudgementKind, 'miss'>, errMs: number): void {
    note.state = 'hit';
    note.judgement = judge;
    note.hitErrorMs = errMs;
    this.lastErrorMs = errMs;

    this.combo += 1;
    if (this.combo > this.bestCombo) this.bestCombo = this.combo;

    if (judge === 'perfect') this.perfectCount += 1;
    else if (judge === 'great') this.greatCount += 1;
    else this.goodCount += 1;

    const mult = getComboMultiplier(this.combo, this.feverActive);
    const pts = SCORE_VALUES[judge] * mult + (note.isSam ? 100 * mult : 0);
    this.stageScore += pts;
    this.totalScore += pts;

    this.flow = Math.min(100, this.flow + FLOW_DELTAS[judge] + (note.isSam ? FLOW_DELTAS.samBonus : 0));

    if (!this.feverActive) {
      const gain = PULSE_GAIN[judge] + (note.isSam ? PULSE_GAIN.samBonus : 0);
      this.pulseCharge = Math.min(100, this.pulseCharge + gain);
    }

    const zone = this.layout.zones[note.lane];
    const meta = ZONES[note.lane];

    const judgeLabel = judge === 'perfect' ? 'PERFECT' : judge === 'great' ? 'GREAT' : 'GOOD';
    const judgeColor =
      judge === 'perfect' ? (this.feverActive ? '#fef08a' : '#fde047') : judge === 'great' ? '#38bdf8' : '#a7f3d0';

    // Show bol prominently!
    this.popups.push({
      x: zone.x,
      y: zone.y - 34,
      vy: -68,
      text: `${note.bolHi}`,
      sub: judgeLabel,
      color: judgeColor,
      life: 0.72,
      maxLife: 0.72,
      scale: note.isSam ? 1.24 : judge === 'perfect' ? 1.12 : 0.98,
    });

    const sparkCount = judge === 'perfect' ? (note.isSam ? 20 : 14) : judge === 'great' ? 9 : 6;
    this.spawnBurst(zone.x, zone.y, note.isSam ? '#fbbf24' : meta.color, sparkCount);

    if (note.isSam || (note.lane === 0 && judge === 'perfect')) {
      this.screenShake = Math.max(this.screenShake, note.isSam ? 5.5 : 3.0);
    }
    this.activeGlowByNoteTime = Math.min(1, this.activeGlowByNoteTime + 0.35);
    this.emitHud();
  }

  private resolveNoteMiss(note: BeatNote): void {
    note.state = 'missed';
    note.judgement = 'miss';
    this.missCount += 1;
    this.combo = 0;
    this.flow = Math.max(0, this.flow + FLOW_DELTAS.miss);
    this.audio.playMiss();

    const zone = this.layout.zones[note.lane];
    this.popups.push({
      x: zone.x,
      y: zone.y - 26,
      vy: -32,
      text: 'MISS',
      sub: note.bol,
      color: '#f43f5e',
      life: 0.65,
      maxLife: 0.65,
      scale: 0.95,
    });
    this.screenShake = Math.max(this.screenShake, 3.5);

    if (this.flow <= 0) {
      this.phase = 'gameover';
      this.failReason = `Lost the groove during ${this.chart.stage.name}. Keep your flow up!`;
      this.audio.duckDrone(true);
      this.emitHud();
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = 75 + Math.random() * 195;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        life: 0.38 + Math.random() * 0.34,
        maxLife: 0.72,
        size: 2.2 + Math.random() * 3.8,
        color,
        kind: i % 5 === 0 ? 'petal' : 'spark',
      });
    }
  }

  private spawnLightning(): void {
    const startX = this.layout.w * (0.16 + Math.random() * 0.68);
    const points: { x: number; y: number }[] = [{ x: startX, y: 0 }];
    const branches: { x: number; y: number }[][] = [];
    const targetY = this.layout.horizonY + 12;
    const segments = 9;
    let cx = startX;
    for (let i = 1; i <= segments; i++) {
      cx += (Math.random() - 0.5) * 62;
      const cy = (targetY * i) / segments;
      points.push({ x: cx, y: cy });
      if (i > 1 && i < segments - 1 && Math.random() < 0.45) {
        const bPts = [{ x: cx, y: cy }];
        let bx = cx;
        let by = cy;
        const dir = Math.random() < 0.5 ? -1 : 1;
        for (let j = 0; j < 3; j++) {
          bx += dir * (18 + Math.random() * 28);
          by += 18 + Math.random() * 24;
          bPts.push({ x: bx, y: by });
        }
        branches.push(bPts);
      }
    }
    this.bolts.push({ points, branches, life: 0.34, maxLife: 0.34 });
    this.lightningFlash = 0.85;
  }

  public update(rawDt: number): void {
    const dt = Math.min(rawDt, 0.05);
    this.visualTime += dt;

    // Gentle ambient lantern drift
    for (const l of this.lanterns) {
      l.yRatio -= l.speed * dt;
      if (l.yRatio < -0.08) {
        l.yRatio = 0.45 + Math.random() * 0.08;
        l.xRatio = Math.random();
      }
    }

    // Decay visual pulses
    this.beatPulse = Math.max(0, this.beatPulse - dt * 3.4);
    this.samPulse = Math.max(0, this.samPulse - dt * 1.9);
    this.bayanBounce = Math.max(0, this.bayanBounce - dt * 6.5);
    this.dayanBounce = Math.max(0, this.dayanBounce - dt * 6.8);
    this.screenShake = Math.max(0, this.screenShake - dt * 24);
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.8);
    this.activeGlowByNoteTime = Math.max(0, this.activeGlowByNoteTime - dt * 1.5);
    if (this.phaseBannerTimer > 0) this.phaseBannerTimer = Math.max(0, this.phaseBannerTimer - dt);

    for (let i = 0; i < 4; i++) {
      this.laneFlash[i] = Math.max(0, this.laneFlash[i] - dt * 4.8);
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === 'petal' ? 90 : 260) * dt;
      p.vx *= 0.98;
    }

    // Update ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 8.5);
      r.alpha -= dt * 2.4;
      if (r.alpha <= 0.02) this.ripples.splice(i, 1);
    }

    // Update floating text popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const f = this.popups[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      f.y += f.vy * dt;
      f.vy *= 0.94;
    }

    // Update lightning bolts
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
    }

    // Gentle idle beat pulse on title screen
    if (this.phase === 'title') {
      const stage = STAGES[this.selectedStageIndex];
      const beatSec = 60 / stage.bpmStart;
      const b = Math.floor(this.visualTime / beatSec);
      const prevB = Math.floor((this.visualTime - dt) / beatSec);
      if (b !== prevB) {
        this.beatPulse = 0.65;
        if (b % stage.talaBeats === 0) {
          this.samPulse = 0.7;
          if (stage.palette.lightning) this.spawnLightning();
        }
      }
      return;
    }

    if (this.phase !== 'playing') return;

    // Advance song clock synchronized tightly to Web Audio clock when available
    const nowAudio = this.audio.getCurrentTime();
    let stepDt = dt;
    if (nowAudio !== null && this.lastAudioTime !== null) {
      const audioDt = nowAudio - this.lastAudioTime;
      if (audioDt >= 0 && audioDt < 0.25) {
        stepDt = audioDt;
      }
    }
    this.lastAudioTime = nowAudio;
    this.songElapsed += stepDt;

    // Fever countdown
    if (this.feverActive) {
      this.feverTimer -= stepDt;
      if (this.feverTimer <= 0) {
        this.feverActive = false;
        this.feverTimer = 0;
      }
    }

    // Lead-in countdown ticks
    const firstBeatTime = this.chart.markers[0]?.time ?? 2.15;
    if (this.songElapsed < firstBeatTime) {
      const beatGap = 60 / this.chart.stage.bpmStart;
      const countIdx = Math.floor((firstBeatTime - this.songElapsed) / beatGap);
      if (countIdx <= 2 && countIdx >= 0 && countIdx !== this.countdownBeatPlayed) {
        this.countdownBeatPlayed = countIdx;
        this.audio.playBeatTick(false, false, true);
        this.beatPulse = 0.75;
      }
    }

    // Trigger beat markers (manjira ticks, bansuri motif, Sam visuals, lightning!)
    while (
      this.nextMarkerIdx < this.chart.markers.length &&
      this.chart.markers[this.nextMarkerIdx].time <= this.songElapsed
    ) {
      const m = this.chart.markers[this.nextMarkerIdx++];
      this.currentBeatInCycle = m.beatInCycle;
      this.currentBpm = m.bpm;
      this.beatPulse = m.isSam ? 1.0 : 0.72;
      this.audio.playBeatTick(m.isSam, m.isKhali);
      if (m.melodyDeg !== null) {
        const semi = this.chart.stage.scaleSemitones[m.melodyDeg] ?? 0;
        this.audio.playMelodyAccent(semi, m.isSam);
      }
      if (m.isSam) {
        this.samPulse = 1.0;
        if (this.chart.stage.palette.lightning) {
          this.spawnLightning();
          this.audio.playThunder();
        }
      }
    }

    // Phase break banners (Laya Rising / Final Tihai)
    while (
      this.nextPhaseBreakIdx < this.chart.phaseBreaks.length &&
      this.chart.phaseBreaks[this.nextPhaseBreakIdx].time <= this.songElapsed
    ) {
      const br = this.chart.phaseBreaks[this.nextPhaseBreakIdx++];
      this.phaseBanner = br.label;
      this.phaseBannerSub = br.sub;
      this.phaseBannerTimer = 1.9;
      if (this.chart.stage.palette.lightning) {
        this.spawnLightning();
        this.audio.playThunder();
      }
    }

    // Check missed notes
    const missLimitSec = HIT_WINDOWS_MS.good / 1000;
    for (const note of this.chart.notes) {
      if (note.state !== 'pending') continue;
      if (this.songElapsed - note.time > missLimitSec) {
        this.resolveNoteMiss(note);
        if (this.phase !== 'playing') return;
      } else if (note.time > this.songElapsed + 0.1) {
        break;
      }
    }

    // Check stage completion
    if (this.songElapsed >= this.chart.duration) {
      this.completeStage();
      return;
    }

    // Throttle DOM HUD updates to ~20 Hz so canvas stays buttery 60-120fps
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private completeStage(): void {
    this.audio.playStageClear();
    this.feverActive = false;

    const acc = this.getAccuracy();
    const rank = computeRank(acc, this.missCount);
    const stageId = this.chart.stage.id;
    const prev = this.savedScores.stageBest[stageId];

    if (!prev || this.stageScore > prev.score) {
      this.savedScores.stageBest[stageId] = { score: this.stageScore, accuracy: acc, rank };
    }
    const checkTotal = this.journeyMode ? this.totalScore : this.stageScore;
    if (checkTotal > this.savedScores.bestTotalScore) {
      this.savedScores.bestTotalScore = checkTotal;
    }
    saveScores(this.savedScores);

    this.phase = this.stageIndex + 1 >= STAGES.length ? 'victory' : 'stage_clear';
    this.audio.duckDrone(true);
    this.emitHud();
  }

  public getAccuracy(): number {
    const judged = this.perfectCount + this.greatCount + this.goodCount + this.missCount;
    if (judged === 0) return 100;
    const weighted = this.perfectCount * 1.0 + this.greatCount * 0.72 + this.goodCount * 0.42;
    return Math.round((weighted / judged) * 100);
  }

  public getHudSnapshot(): HudSnapshot {
    const acc = this.getAccuracy();
    return {
      phase: this.phase,
      stageIndex: this.stageIndex,
      stageName: this.chart.stage.name,
      stageHindi: this.chart.stage.hindiName,
      talaName: this.chart.stage.talaName,
      talaBeats: this.chart.stage.talaBeats,
      currentBeatInCycle: this.currentBeatInCycle,
      currentBpm: Math.round(this.currentBpm),
      bpmStart: this.chart.stage.bpmStart,
      bpmEnd: this.chart.stage.bpmEnd,
      score: this.totalScore,
      stageScore: this.stageScore,
      bestTotalScore: this.savedScores.bestTotalScore,
      combo: this.combo,
      bestCombo: this.bestCombo,
      multiplier: getComboMultiplier(this.combo, this.feverActive),
      flow: Math.round(this.flow),
      pulseCharge: Math.round(this.pulseCharge),
      feverActive: this.feverActive,
      feverRemaining: this.feverActive ? Math.max(0, this.feverTimer / FEVER_DURATION_SEC) : 0,
      progress: Math.max(0, Math.min(1, this.songElapsed / Math.max(1, this.chart.duration))),
      accuracy: acc,
      perfectCount: this.perfectCount,
      greatCount: this.greatCount,
      goodCount: this.goodCount,
      missCount: this.missCount,
      notesHit: this.perfectCount + this.greatCount + this.goodCount,
      totalNotes: this.chart.totalNotes,
      rank: computeRank(acc, this.missCount),
      muted: this.audio.isMuted(),
      failReason: this.failReason,
      lastErrorMs: this.lastErrorMs,
      phaseBanner: this.phaseBannerTimer > 0 ? this.phaseBanner : '',
      stageBest: this.savedScores.stageBest,
    };
  }

  public emitHud(): void {
    this.onHudUpdate(this.getHudSnapshot());
  }
}
