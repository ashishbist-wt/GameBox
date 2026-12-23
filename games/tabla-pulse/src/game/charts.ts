import { LEAD_IN_SEC, ZONES } from './config';
import type { BeatMarker, BeatNote, BolCode, LaneId, StageChart, StageConfig } from './types';

interface StepSpec {
  offset: number; // beat offset within cycle (0 .. talaBeats)
  lanes: LaneId[];
  bol?: BolCode;
  isRoll?: boolean;
}

const BOL_HINDI: Record<BolCode, string> = {
  GHE: 'गे',
  KA: 'का',
  TIN: 'तिन',
  NA: 'ना',
  DHA: 'धा',
  DHIN: 'धिन',
};

function inferBol(lanes: LaneId[], explicit?: BolCode): BolCode {
  if (explicit) return explicit;
  if (lanes.length >= 2) {
    if (lanes.includes(0) && lanes.includes(3)) return 'DHA';
    if (lanes.includes(0) && lanes.includes(2)) return 'DHIN';
    return 'DHA';
  }
  return ZONES[lanes[0]].bol;
}

function dadraCycle(cycle: number, totalCycles: number): StepSpec[] {
  // 6-beat Dadra: Dha Dhin Na | Dha Tin Na
  if (cycle === 0) {
    return [
      { offset: 0, lanes: [0], bol: 'GHE' },
      { offset: 1, lanes: [2], bol: 'TIN' },
      { offset: 2, lanes: [3], bol: 'NA' },
      { offset: 3, lanes: [0], bol: 'GHE' },
      { offset: 4, lanes: [1], bol: 'KA' },
      { offset: 5, lanes: [3], bol: 'NA' },
    ];
  }
  if (cycle < 3) {
    return [
      { offset: 0, lanes: [0, 3], bol: 'DHA' },
      { offset: 1, lanes: [2], bol: 'TIN' },
      { offset: 2, lanes: [3], bol: 'NA' },
      { offset: 3, lanes: [1], bol: 'KA' },
      { offset: 4, lanes: [2], bol: 'TIN' },
      { offset: 5, lanes: [3], bol: 'NA' },
    ];
  }
  if (cycle < 6) {
    return [
      { offset: 0, lanes: [0, 3], bol: 'DHA' },
      { offset: 1, lanes: [2], bol: 'TIN' },
      { offset: 2, lanes: [3], bol: 'NA' },
      { offset: 2.5, lanes: [1], bol: 'KA' },
      { offset: 3, lanes: [0, 2], bol: 'DHIN' },
      { offset: 4, lanes: [2], bol: 'TIN' },
      { offset: 5, lanes: [3], bol: 'NA' },
      { offset: 5.5, lanes: [1], bol: 'KA' },
    ];
  }
  if (cycle < totalCycles - 1) {
    const syncopated = cycle % 2 === 1;
    return [
      { offset: 0, lanes: [0, 3], bol: 'DHA' },
      { offset: 0.5, lanes: [2], bol: 'TIN', isRoll: true },
      { offset: 1, lanes: [3], bol: 'NA' },
      { offset: 2, lanes: [0, 2], bol: 'DHIN' },
      { offset: 3, lanes: [1], bol: 'KA' },
      { offset: 3.5, lanes: [3], bol: 'NA' },
      { offset: 4, lanes: [2], bol: 'TIN' },
      ...(syncopated
        ? [
            { offset: 4.5, lanes: [1] as LaneId[], bol: 'KA' as BolCode, isRoll: true },
            { offset: 5, lanes: [3] as LaneId[], bol: 'NA' as BolCode, isRoll: true },
            { offset: 5.5, lanes: [2] as LaneId[], bol: 'TIN' as BolCode, isRoll: true },
          ]
        : [
            { offset: 5, lanes: [0, 3] as LaneId[], bol: 'DHA' as BolCode },
            { offset: 5.5, lanes: [1] as LaneId[], bol: 'KA' as BolCode },
          ]),
    ];
  }
  // Closing Tihai cadence landing gracefully
  return [
    { offset: 0, lanes: [0, 3], bol: 'DHA' },
    { offset: 1, lanes: [1], bol: 'KA' },
    { offset: 1.5, lanes: [2], bol: 'TIN', isRoll: true },
    { offset: 2, lanes: [0, 3], bol: 'DHA' },
    { offset: 3, lanes: [1], bol: 'KA' },
    { offset: 3.5, lanes: [2], bol: 'TIN', isRoll: true },
    { offset: 4, lanes: [0, 3], bol: 'DHA' },
    { offset: 4.5, lanes: [2], bol: 'TIN', isRoll: true },
    { offset: 5, lanes: [3], bol: 'NA', isRoll: true },
    { offset: 5.5, lanes: [0, 3], bol: 'DHA' },
  ];
}

function keherwaCycle(cycle: number, totalCycles: number): StepSpec[] {
  // 8-beat Keherwa: Dha Ge Na Ti | Na Ka Dhi Na
  if (cycle === 0) {
    return [
      { offset: 0, lanes: [0, 3], bol: 'DHA' },
      { offset: 1, lanes: [0], bol: 'GHE' },
      { offset: 2, lanes: [3], bol: 'NA' },
      { offset: 3, lanes: [2], bol: 'TIN' },
      { offset: 4, lanes: [3], bol: 'NA' },
      { offset: 5, lanes: [1], bol: 'KA' },
      { offset: 6, lanes: [0, 2], bol: 'DHIN' },
      { offset: 7, lanes: [3], bol: 'NA' },
    ];
  }
  if (cycle < 4) {
    return [
      { offset: 0, lanes: [0, 3], bol: 'DHA' },
      { offset: 1, lanes: [0], bol: 'GHE' },
      { offset: 2, lanes: [3], bol: 'NA' },
      { offset: 2.5, lanes: [2], bol: 'TIN' },
      { offset: 3, lanes: [1], bol: 'KA' },
      { offset: 4, lanes: [0, 2], bol: 'DHIN' },
      { offset: 5, lanes: [1], bol: 'KA' },
      { offset: 6, lanes: [3], bol: 'NA' },
      { offset: 6.5, lanes: [2], bol: 'TIN' },
      { offset: 7, lanes: [1], bol: 'KA' },
      ...(cycle >= 2 ? [{ offset: 7.5, lanes: [3] as LaneId[], bol: 'NA' as BolCode, isRoll: true }] : []),
    ];
  }
  if (cycle < totalCycles - 1) {
    const flourish = cycle % 2 === 1;
    return [
      { offset: 0, lanes: [0, 3], bol: 'DHA' },
      { offset: 0.5, lanes: [2], bol: 'TIN' },
      { offset: 1, lanes: [1], bol: 'KA' },
      { offset: 1.5, lanes: [3], bol: 'NA' },
      { offset: 2, lanes: [0, 2], bol: 'DHIN' },
      { offset: 3, lanes: [2], bol: 'TIN' },
      { offset: 3.5, lanes: [1], bol: 'KA' },
      { offset: 4, lanes: [0, 3], bol: 'DHA' },
      { offset: 4.5, lanes: [2], bol: 'TIN', isRoll: flourish },
      { offset: 5, lanes: [3], bol: 'NA', isRoll: flourish },
      { offset: 5.5, lanes: [1], bol: 'KA', isRoll: flourish },
      { offset: 6, lanes: [0, 2], bol: 'DHIN' },
      ...(flourish
        ? [
            { offset: 6.5, lanes: [2] as LaneId[], bol: 'TIN' as BolCode, isRoll: true },
            { offset: 7, lanes: [3] as LaneId[], bol: 'NA' as BolCode, isRoll: true },
            { offset: 7.5, lanes: [1] as LaneId[], bol: 'KA' as BolCode, isRoll: true },
          ]
        : [
            { offset: 6.5, lanes: [3] as LaneId[], bol: 'NA' as BolCode },
            { offset: 7, lanes: [0, 3] as LaneId[], bol: 'DHA' as BolCode },
          ]),
    ];
  }
  // Dramatic Keherwa Tihai
  return [
    { offset: 0, lanes: [0, 3], bol: 'DHA' },
    { offset: 1, lanes: [2], bol: 'TIN' },
    { offset: 1.5, lanes: [3], bol: 'NA' },
    { offset: 2, lanes: [0, 3], bol: 'DHA' },
    { offset: 3, lanes: [1], bol: 'KA' },
    { offset: 3.5, lanes: [2], bol: 'TIN', isRoll: true },
    { offset: 4, lanes: [3], bol: 'NA', isRoll: true },
    { offset: 4.5, lanes: [0, 3], bol: 'DHA' },
    { offset: 5.5, lanes: [2], bol: 'TIN', isRoll: true },
    { offset: 6, lanes: [1], bol: 'KA', isRoll: true },
    { offset: 6.5, lanes: [3], bol: 'NA', isRoll: true },
    { offset: 7, lanes: [0, 2], bol: 'DHIN' },
    { offset: 7.5, lanes: [0, 3], bol: 'DHA' },
  ];
}

function teentaalCycle(cycle: number, totalCycles: number, intensity: 'normal' | 'lightning'): StepSpec[] {
  // 16-beat Teentaal: Dha Dhin Dhin Dha | Dha Dhin Dhin Dha | Dha Tin Tin Ta | Ta Dhin Dhin Dha
  const steps: StepSpec[] = [];

  if (cycle === 0) {
    // Classic opening theka so players lock onto the 16-beat wave
    const seq: [LaneId[], BolCode][] = [
      [[0, 3], 'DHA'], [[0, 2], 'DHIN'], [[0, 2], 'DHIN'], [[0, 3], 'DHA'],
      [[0, 3], 'DHA'], [[0, 2], 'DHIN'], [[0, 2], 'DHIN'], [[0, 3], 'DHA'],
      [[1], 'KA'], [[2], 'TIN'], [[2], 'TIN'], [[3], 'NA'],
      [[3], 'NA'], [[0, 2], 'DHIN'], [[0, 2], 'DHIN'], [[0, 3], 'DHA'],
    ];
    for (let i = 0; i < 16; i++) {
      steps.push({ offset: i, lanes: seq[i][0], bol: seq[i][1] });
    }
    if (intensity === 'lightning') {
      steps.push({ offset: 7.5, lanes: [2], bol: 'TIN', isRoll: true });
      steps.push({ offset: 15.5, lanes: [1], bol: 'KA', isRoll: true });
    }
    return steps;
  }

  const isFinaleCycle = cycle === totalCycles - 1;
  const isBuild = cycle >= 1 && cycle < totalCycles - 2;

  if (isFinaleCycle) {
    // Blazing triple Tihai closing into final Sam
    const tihaiHits = (start: number) => {
      steps.push({ offset: start, lanes: [0, 3], bol: 'DHA' });
      steps.push({ offset: start + 0.5, lanes: [2], bol: 'TIN', isRoll: true });
      steps.push({ offset: start + 1, lanes: [1], bol: 'KA', isRoll: true });
      steps.push({ offset: start + 1.5, lanes: [3], bol: 'NA', isRoll: true });
      steps.push({ offset: start + 2, lanes: [0, 2], bol: 'DHIN' });
    };
    steps.push({ offset: 0, lanes: [0, 3], bol: 'DHA' });
    steps.push({ offset: 1, lanes: [1], bol: 'KA' });
    steps.push({ offset: 1.5, lanes: [2], bol: 'TIN', isRoll: true });
    steps.push({ offset: 2, lanes: [3], bol: 'NA', isRoll: true });
    steps.push({ offset: 2.5, lanes: [1], bol: 'KA', isRoll: true });
    steps.push({ offset: 3, lanes: [0, 2], bol: 'DHIN' });
    steps.push({ offset: 4, lanes: [0, 3], bol: 'DHA' });
    steps.push({ offset: 4.5, lanes: [2], bol: 'TIN', isRoll: true });
    steps.push({ offset: 5, lanes: [3], bol: 'NA', isRoll: true });
    steps.push({ offset: 5.5, lanes: [1], bol: 'KA', isRoll: true });
    tihaiHits(6);
    tihaiHits(9.5);
    tihaiHits(13);
    if (intensity === 'lightning') {
      steps.push({ offset: 8.5, lanes: [3], bol: 'NA', isRoll: true });
      steps.push({ offset: 12, lanes: [1], bol: 'KA', isRoll: true });
      steps.push({ offset: 15.5, lanes: [0, 3], bol: 'DHA' });
    }
    return steps;
  }

  // Vibhag 1..4 grooved patterns
  const vibhagPattern = (base: number, vibhag: number) => {
    if (vibhag === 0) {
      steps.push({ offset: base + 0, lanes: [0, 3], bol: 'DHA' });
      steps.push({ offset: base + 1, lanes: [2], bol: 'TIN' });
      steps.push({ offset: base + 1.5, lanes: [1], bol: 'KA' });
      steps.push({ offset: base + 2, lanes: [0, 2], bol: 'DHIN' });
      steps.push({ offset: base + 3, lanes: [3], bol: 'NA' });
      if (intensity === 'lightning' || (isBuild && cycle >= 2)) {
        steps.push({ offset: base + 2.5, lanes: [3], bol: 'NA', isRoll: true });
        steps.push({ offset: base + 3.5, lanes: [1], bol: 'KA', isRoll: true });
      }
    } else if (vibhag === 1) {
      steps.push({ offset: base + 0, lanes: [0, 3], bol: 'DHA' });
      steps.push({ offset: base + 0.5, lanes: [2], bol: 'TIN', isRoll: true });
      steps.push({ offset: base + 1, lanes: [3], bol: 'NA' });
      steps.push({ offset: base + 2, lanes: [0, 2], bol: 'DHIN' });
      steps.push({ offset: base + 3, lanes: [1], bol: 'KA' });
      if (intensity === 'lightning') {
        steps.push({ offset: base + 1.5, lanes: [1], bol: 'KA', isRoll: true });
        steps.push({ offset: base + 3.5, lanes: [2], bol: 'TIN', isRoll: true });
      }
    } else if (vibhag === 2) {
      // Khali (lighter treble side contrast!)
      steps.push({ offset: base + 0, lanes: [1], bol: 'KA' });
      steps.push({ offset: base + 1, lanes: [2], bol: 'TIN' });
      steps.push({ offset: base + 1.5, lanes: [3], bol: 'NA' });
      steps.push({ offset: base + 2, lanes: [2], bol: 'TIN' });
      steps.push({ offset: base + 2.5, lanes: [1], bol: 'KA' });
      steps.push({ offset: base + 3, lanes: [3], bol: 'NA' });
      if (intensity === 'lightning' && cycle >= 2) {
        steps.push({ offset: base + 0.5, lanes: [3], bol: 'NA', isRoll: true });
        steps.push({ offset: base + 3.5, lanes: [2], bol: 'TIN', isRoll: true });
      }
    } else {
      // Tirakita comeback roll leading into next Sam!
      steps.push({ offset: base + 0, lanes: [3], bol: 'NA' });
      steps.push({ offset: base + 0.5, lanes: [1], bol: 'KA', isRoll: true });
      steps.push({ offset: base + 1, lanes: [0, 2], bol: 'DHIN' });
      if (intensity === 'lightning' && cycle >= 3) {
        // Fast alternating Tirakita run!
        steps.push({ offset: base + 1.5, lanes: [2], bol: 'TIN', isRoll: true });
        steps.push({ offset: base + 2, lanes: [3], bol: 'NA', isRoll: true });
        steps.push({ offset: base + 2.5, lanes: [1], bol: 'KA', isRoll: true });
        steps.push({ offset: base + 3, lanes: [2], bol: 'TIN', isRoll: true });
        steps.push({ offset: base + 3.5, lanes: [3], bol: 'NA', isRoll: true });
      } else {
        steps.push({ offset: base + 1.5, lanes: [2], bol: 'TIN', isRoll: true });
        steps.push({ offset: base + 2, lanes: [0, 3], bol: 'DHA' });
        steps.push({ offset: base + 2.5, lanes: [1], bol: 'KA', isRoll: true });
        steps.push({ offset: base + 3, lanes: [2], bol: 'TIN', isRoll: true });
        steps.push({ offset: base + 3.5, lanes: [3], bol: 'NA', isRoll: true });
      }
    }
  };

  for (let v = 0; v < 4; v++) {
    vibhagPattern(v * 4, v);
  }
  return steps;
}

function getBpmAtProgress(stage: StageConfig, progress: number): number {
  const t = Math.max(0, Math.min(1, progress));
  // Gentle ease-in curve so start settles nicely then climbs dramatically into finale
  const eased = Math.pow(t, 1.18);
  return stage.bpmStart + (stage.bpmEnd - stage.bpmStart) * eased;
}

export function generateStageChart(stage: StageConfig): StageChart {
  const totalBeats = stage.cycles * stage.talaBeats;

  // Build exact beat-time table at 0.25-beat resolution by integrating BPM
  const stepSub = 0.25;
  const totalSteps = totalBeats / stepSub;
  const timeAtStep: number[] = [LEAD_IN_SEC];
  let accTime = LEAD_IN_SEC;
  for (let s = 1; s <= totalSteps + 8; s++) {
    const prog = Math.min(1, (s - 0.5) / totalSteps);
    const bpm = getBpmAtProgress(stage, prog);
    accTime += (stepSub * 60) / bpm;
    timeAtStep.push(accTime);
  }

  const timeForBeat = (beatFloat: number): number => {
    const fStep = beatFloat / stepSub;
    const i0 = Math.max(0, Math.min(timeAtStep.length - 2, Math.floor(fStep)));
    const frac = fStep - i0;
    return timeAtStep[i0] + (timeAtStep[i0 + 1] - timeAtStep[i0]) * frac;
  };

  const notes: BeatNote[] = [];
  const markers: BeatMarker[] = [];
  let nextNoteId = 1;
  let nextChordId = 1;

  // Gentle raga melodic phrase for bansuri/harmonium cues on selected beats
  const melodyContour = [0, 2, 4, 2, 5, 4, 3, 2, 4, 6, 7, 4, 2, 1, 0];

  for (let cycle = 0; cycle < stage.cycles; cycle++) {
    const cycleStartBeat = cycle * stage.talaBeats;

    // Beat markers for entire cycle
    for (let b = 0; b < stage.talaBeats; b++) {
      const bf = cycleStartBeat + b;
      const prog = bf / totalBeats;
      const isSam = b === 0;
      const isKhali = b === stage.khaliBeat;
      const playMelody = isSam || isKhali || b === Math.floor(stage.talaBeats / 4) || b === Math.floor((stage.talaBeats * 3) / 4);
      const deg = playMelody
        ? melodyContour[(cycle * 3 + b) % melodyContour.length] % stage.scaleSemitones.length
        : null;
      markers.push({
        time: timeForBeat(bf),
        beatInCycle: b,
        cycleIndex: cycle,
        isSam,
        isKhali,
        bpm: getBpmAtProgress(stage, prog),
        melodyDeg: deg,
      });
    }

    // Generate authentic tala notes for this cycle
    let specs: StepSpec[];
    if (stage.id === 'dusk-dadra') {
      specs = dadraCycle(cycle, stage.cycles);
    } else if (stage.id === 'twilight-keherwa') {
      specs = keherwaCycle(cycle, stage.cycles);
    } else if (stage.id === 'lantern-teentaal') {
      specs = teentaalCycle(cycle, stage.cycles, 'normal');
    } else {
      specs = teentaalCycle(cycle, stage.cycles, 'lightning');
    }

    // Deduplicate same-beat same-lane collisions just in case
    const used = new Set<string>();
    for (const spec of specs) {
      const bf = cycleStartBeat + spec.offset;
      const t = timeForBeat(bf);
      const prog = bf / totalBeats;
      const bpmAtHit = getBpmAtProgress(stage, prog);
      const bol = inferBol(spec.lanes, spec.bol);
      const isChord = spec.lanes.length >= 2;
      const chordId = isChord ? nextChordId++ : null;
      const isSam = spec.offset === 0;

      for (const lane of spec.lanes) {
        const key = `${bf.toFixed(2)}:${lane}`;
        if (used.has(key)) continue;
        used.add(key);
        notes.push({
          id: nextNoteId++,
          time: t,
          beatFloat: bf,
          talaBeat: Math.floor(spec.offset) % stage.talaBeats,
          lane,
          bol,
          bolHi: BOL_HINDI[bol],
          isSam,
          isChord,
          chordId,
          isRoll: Boolean(spec.isRoll),
          bpmAtHit,
          state: 'pending',
        });
      }
    }
  }

  // Add one iconic final SAM resolution hit at the very end!
  const finalTime = timeForBeat(totalBeats);
  const finalChordId = nextChordId++;
  markers.push({
    time: finalTime,
    beatInCycle: 0,
    cycleIndex: stage.cycles,
    isSam: true,
    isKhali: false,
    bpm: stage.bpmEnd,
    melodyDeg: stage.scaleSemitones.length - 1,
  });
  for (const lane of [0, 3] as LaneId[]) {
    notes.push({
      id: nextNoteId++,
      time: finalTime,
      beatFloat: totalBeats,
      talaBeat: 0,
      lane,
      bol: 'DHA',
      bolHi: 'धा!',
      isSam: true,
      isChord: true,
      chordId: finalChordId,
      isRoll: false,
      bpmAtHit: stage.bpmEnd,
      state: 'pending',
    });
  }

  notes.sort((a, b) => a.time - b.time || a.lane - b.lane);

  const midCycle = Math.floor(stage.cycles * 0.4);
  const climaxCycle = Math.max(midCycle + 1, stage.cycles - 2);
  const phaseBreaks = [
    { time: timeForBeat(midCycle * stage.talaBeats), label: 'LAYA RISING', sub: 'Tempo Climbing!' },
    { time: timeForBeat(climaxCycle * stage.talaBeats), label: stage.difficulty === 'LIGHTNING' ? 'LIGHTNING TIHAI!' : 'FINAL TIHAI!', sub: 'Double Time Finale' },
  ];

  return {
    stage,
    notes,
    markers,
    duration: finalTime + 1.85,
    totalNotes: notes.length,
    phaseBreaks,
  };
}
