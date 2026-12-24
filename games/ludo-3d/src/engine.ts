import {
  COLOR_ORDER,
  FINISH_STEP,
  MAIN_TRACK_LEN,
  PLAYERS,
  SAFE_INDICES,
  getRingIndex,
  type ColorId,
} from './board';

export type GameMode = '1p-ai' | '2p-pass' | '2p-ai' | '4p-pass' | 'online';
export type AIDifficulty = 'chill' | 'smart' | 'master';
export type TurnPhase = 'roll' | 'rolling' | 'choose' | 'moving' | 'gameover';

export interface TokenState {
  id: string; // e.g. "red-0"
  color: ColorId;
  index: number; // 0..3
  step: number; // -1 = yard, 0..50 = main ring, 51..55 = home lane, 56 = finished
  captures: number;
}

export interface PlayerState {
  color: ColorId;
  isHuman: boolean;
  label: string;
  tokens: TokenState[];
  finishedCount: number;
  captures: number;
  rolls: number;
  sixes: number;
  rank: number | null; // 1..4 when all tokens home
}

export interface MoveResult {
  token: TokenState;
  fromStep: number;
  toStep: number;
  captured: TokenState[];
  reachedHome: boolean;
  playerFinished: boolean;
  rankAssigned: number | null;
  bonusTurn: boolean;
  bonusReason: 'six' | 'capture' | 'home' | null;
  nextPhase: TurnPhase;
  nextPlayerIndex: number;
  matchEnded: boolean;
}

export interface RollOutcome {
  value: number;
  forfeitedTripleSix: boolean;
  movableIds: string[];
  skippedNoMove: boolean;
  nextPhase: TurnPhase;
  nextPlayerIndex: number;
}

export interface SeatConfig {
  color: ColorId;
  label: string;
  isHuman: boolean;
}

export interface GameConfig {
  mode: GameMode;
  humanColor: ColorId;
  difficulty: AIDifficulty;
  /** Players in turn order for online matches; `isHuman` marks the person at this screen. */
  seats?: SeatConfig[];
}

export interface GameState {
  config: GameConfig;
  players: PlayerState[];
  currentIndex: number;
  phase: TurnPhase;
  diceValue: number;
  consecutiveSixes: number;
  movableIds: string[];
  rankings: ColorId[];
  turnNumber: number;
}

export function buildPlayersForConfig(config: GameConfig): PlayerState[] {
  const mkPlayer = (color: ColorId, isHuman: boolean, label?: string): PlayerState => ({
    color,
    isHuman,
    label: label ?? `${PLAYERS[color].name}${isHuman ? '' : ' AI'}`,
    tokens: [0, 1, 2, 3].map((i) => ({
      id: `${color}-${i}`,
      color,
      index: i,
      step: -1,
      captures: 0,
    })),
    finishedCount: 0,
    captures: 0,
    rolls: 0,
    sixes: 0,
    rank: null,
  });

  if (config.seats) return config.seats.map((s) => mkPlayer(s.color, s.isHuman, s.label));

  if (config.mode === '1p-ai') {
    const startIdx = COLOR_ORDER.indexOf(config.humanColor);
    const ordered: ColorId[] = [];
    for (let i = 0; i < 4; i++) ordered.push(COLOR_ORDER[(startIdx + i) % 4]);
    return ordered.map((c) => mkPlayer(c, c === config.humanColor, c === config.humanColor ? PLAYERS[c].name : `${PLAYERS[c].name} AI`));
  }

  if (config.mode === '2p-pass') {
    // Classic opposite corners for fair 2-player duels
    const c1 = config.humanColor;
    const c2 = COLOR_ORDER[(COLOR_ORDER.indexOf(c1) + 2) % 4];
    return [mkPlayer(c1, true, `${PLAYERS[c1].name} (P1)`), mkPlayer(c2, true, `${PLAYERS[c2].name} (P2)`)];
  }

  if (config.mode === '2p-ai') {
    const startIdx = COLOR_ORDER.indexOf(config.humanColor);
    const c1 = COLOR_ORDER[startIdx];
    const c2 = COLOR_ORDER[(startIdx + 1) % 4];
    const c3 = COLOR_ORDER[(startIdx + 2) % 4];
    const c4 = COLOR_ORDER[(startIdx + 3) % 4];
    return [
      mkPlayer(c1, true, `${PLAYERS[c1].name} (P1)`),
      mkPlayer(c2, false, `${PLAYERS[c2].name} AI`),
      mkPlayer(c3, true, `${PLAYERS[c3].name} (P2)`),
      mkPlayer(c4, false, `${PLAYERS[c4].name} AI`),
    ];
  }

  // 4p-pass
  return COLOR_ORDER.map((c, idx) => mkPlayer(c, true, `${PLAYERS[c].name} (P${idx + 1})`));
}

export function createInitialState(config: GameConfig): GameState {
  return {
    config,
    players: buildPlayersForConfig(config),
    currentIndex: 0,
    phase: 'roll',
    diceValue: 6,
    consecutiveSixes: 0,
    movableIds: [],
    rankings: [],
    turnNumber: 1,
  };
}

export function getCurrentPlayer(state: GameState): PlayerState {
  return state.players[state.currentIndex];
}

export function findToken(state: GameState, id: string): TokenState | null {
  for (const p of state.players) {
    for (const t of p.tokens) {
      if (t.id === id) return t;
    }
  }
  return null;
}

export function canTokenMove(token: TokenState, roll: number): boolean {
  if (token.step >= FINISH_STEP) return false;
  if (token.step < 0) return roll === 6;
  return token.step + roll <= FINISH_STEP;
}

export function getMovableTokenIds(player: PlayerState, roll: number): string[] {
  return player.tokens.filter((t) => canTokenMove(t, roll)).map((t) => t.id);
}

export function nextActivePlayerIndex(state: GameState, fromIdx: number): number {
  const n = state.players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (fromIdx + step) % n;
    if (state.players[idx].rank === null) return idx;
  }
  return fromIdx;
}

export function activeUnfinishedCount(state: GameState): number {
  return state.players.filter((p) => p.rank === null).length;
}

export function applyRoll(state: GameState, forcedValue?: number): RollOutcome {
  const player = getCurrentPlayer(state);
  const value = forcedValue ?? (1 + Math.floor(Math.random() * 6));
  state.diceValue = value;
  player.rolls += 1;

  if (value === 6) {
    player.sixes += 1;
    state.consecutiveSixes += 1;
    if (state.consecutiveSixes >= 3) {
      // Classic triple-6 penalty: forfeit turn!
      state.consecutiveSixes = 0;
      state.movableIds = [];
      const nextIdx = nextActivePlayerIndex(state, state.currentIndex);
      return {
        value,
        forfeitedTripleSix: true,
        movableIds: [],
        skippedNoMove: false,
        nextPhase: 'roll',
        nextPlayerIndex: nextIdx,
      };
    }
  } else {
    state.consecutiveSixes = 0;
  }

  const movableIds = getMovableTokenIds(player, value);
  state.movableIds = movableIds;

  if (movableIds.length === 0) {
    const nextIdx = value === 6 ? state.currentIndex : nextActivePlayerIndex(state, state.currentIndex);
    // If no move on a 6 (rare, e.g. all tokens inside home lane needing smaller rolls), pass turn to avoid soft-lock.
    const passIdx = nextActivePlayerIndex(state, state.currentIndex);
    if (value === 6) {
      state.consecutiveSixes = 0;
    }
    return {
      value,
      forfeitedTripleSix: false,
      movableIds: [],
      skippedNoMove: true,
      nextPhase: 'roll',
      nextPlayerIndex: value === 6 ? passIdx : nextIdx,
    };
  }

  return {
    value,
    forfeitedTripleSix: false,
    movableIds,
    skippedNoMove: false,
    nextPhase: 'choose',
    nextPlayerIndex: state.currentIndex,
  };
}

/** Ranks everyone still playing by progress, for matches that end before all tokens are home. */
export function finishRemaining(state: GameState): void {
  const progress = (p: PlayerState): number => p.tokens.reduce((sum, t) => sum + t.step, 0);
  const rest = state.players.filter((p) => p.rank === null).sort((a, b) => progress(b) - progress(a));
  for (const p of rest) {
    state.rankings.push(p.color);
    p.rank = state.rankings.length;
  }
}

export function commitTurnAdvance(state: GameState, nextIdx: number): void {
  if (nextIdx !== state.currentIndex) {
    state.consecutiveSixes = 0;
    state.turnNumber += 1;
  }
  state.currentIndex = nextIdx;
  state.movableIds = [];
  state.phase = 'roll';
}

export function applyMove(state: GameState, tokenId: string): MoveResult | null {
  const player = getCurrentPlayer(state);
  const token = player.tokens.find((t) => t.id === tokenId);
  if (!token || !canTokenMove(token, state.diceValue)) return null;

  const fromStep = token.step;
  const toStep = fromStep < 0 ? 0 : fromStep + state.diceValue;
  token.step = toStep;

  // Check captures on non-safe main ring tiles
  const captured: TokenState[] = [];
  const ringIdx = getRingIndex(token.color, toStep);
  if (ringIdx !== null && !SAFE_INDICES.has(ringIdx)) {
    for (const other of state.players) {
      if (other.color === player.color) continue;
      for (const opp of other.tokens) {
        if (getRingIndex(opp.color, opp.step) === ringIdx) {
          opp.step = -1;
          captured.push(opp);
          token.captures += 1;
          player.captures += 1;
        }
      }
    }
  }

  const reachedHome = toStep === FINISH_STEP;
  let playerFinished = false;
  let rankAssigned: number | null = null;
  let matchEnded = false;

  if (reachedHome) {
    player.finishedCount = player.tokens.filter((t) => t.step === FINISH_STEP).length;
    if (player.finishedCount === 4 && player.rank === null) {
      playerFinished = true;
      rankAssigned = state.rankings.length + 1;
      player.rank = rankAssigned;
      state.rankings.push(player.color);

      if (activeUnfinishedCount(state) <= 1) {
        // Assign last remaining player final rank
        const remaining = state.players.find((p) => p.rank === null);
        if (remaining) {
          remaining.rank = state.rankings.length + 1;
          state.rankings.push(remaining.color);
        }
        matchEnded = true;
      }
    }
  }

  let bonusReason: 'six' | 'capture' | 'home' | null = null;
  if (!playerFinished) {
    if (captured.length > 0) bonusReason = 'capture';
    else if (reachedHome) bonusReason = 'home';
    else if (state.diceValue === 6) bonusReason = 'six';
  }
  const bonusTurn = bonusReason !== null && !matchEnded;

  const nextPlayerIndex = matchEnded
    ? state.currentIndex
    : bonusTurn
      ? state.currentIndex
      : nextActivePlayerIndex(state, state.currentIndex);

  return {
    token,
    fromStep,
    toStep,
    captured,
    reachedHome,
    playerFinished,
    rankAssigned,
    bonusTurn,
    bonusReason,
    nextPhase: matchEnded ? 'gameover' : 'roll',
    nextPlayerIndex,
    matchEnded,
  };
}

/** Ring distance from `fromRing` moving forward clockwise to `toRing` (1..51). */
function ringDistanceForward(fromRing: number, toRing: number): number {
  return (toRing - fromRing + MAIN_TRACK_LEN) % MAIN_TRACK_LEN;
}

/** Counts how many opponents can capture a token standing at `ringIdx` in 1..6 steps. */
function dangerScore(state: GameState, myColor: ColorId, ringIdx: number | null): number {
  if (ringIdx === null || SAFE_INDICES.has(ringIdx)) return 0;
  let threats = 0;
  for (const other of state.players) {
    if (other.color === myColor) continue;
    for (const opp of other.tokens) {
      const oppRing = getRingIndex(opp.color, opp.step);
      if (oppRing === null) continue;
      const dist = ringDistanceForward(oppRing, ringIdx);
      if (dist >= 1 && dist <= 6) threats += 1;
    }
  }
  return threats;
}

/** Picks the best movable token id for an AI player according to difficulty. */
export function chooseAIMove(state: GameState): string | null {
  const player = getCurrentPlayer(state);
  const ids = state.movableIds;
  if (ids.length === 0) return null;
  if (ids.length === 1) return ids[0];

  const diff = state.config.difficulty;
  if (diff === 'chill' && Math.random() < 0.42) {
    return ids[Math.floor(Math.random() * ids.length)];
  }

  let bestId = ids[0];
  let bestScore = -Infinity;

  for (const id of ids) {
    const token = player.tokens.find((t) => t.id === id);
    if (!token) continue;
    const fromStep = token.step;
    const toStep = fromStep < 0 ? 0 : fromStep + state.diceValue;
    const fromRing = getRingIndex(token.color, fromStep);
    const toRing = getRingIndex(token.color, toStep);

    let score = 0;

    // Small noise so ties feel alive
    score += Math.random() * (diff === 'chill' ? 18 : 2.5);

    // Reaching home is huge
    if (toStep === FINISH_STEP) {
      score += 180;
    }

    // Entering home lane (permanent safety!)
    if (fromStep <= 50 && toStep >= 51) {
      score += 95;
    }

    // Capture check
    let captureCount = 0;
    if (toRing !== null && !SAFE_INDICES.has(toRing)) {
      for (const other of state.players) {
        if (other.color === player.color) continue;
        for (const opp of other.tokens) {
          if (getRingIndex(opp.color, opp.step) === toRing) {
            captureCount += 1;
            // Bonus for cutting an opponent who progressed far
            score += 130 + opp.step * (diff === 'master' ? 1.8 : 1.0);
          }
        }
      }
    }

    // Bringing a new token out on a 6
    if (fromStep < 0 && toStep === 0) {
      const activeOnBoard = player.tokens.filter((t) => t.step >= 0 && t.step < FINISH_STEP).length;
      score += activeOnBoard === 0 ? 150 : activeOnBoard === 1 ? 88 : 58;
    }

    // Safe square reward
    if (toRing !== null && SAFE_INDICES.has(toRing)) {
      score += diff === 'master' ? 44 : 30;
    }

    // Danger avoidance & escaping threats
    if (diff !== 'chill') {
      const beforeDanger = dangerScore(state, token.color, fromRing);
      const afterDanger = dangerScore(state, token.color, toRing);
      // Escaping danger weighted by progress
      score += beforeDanger * (16 + Math.max(0, fromStep) * 0.45);
      // Landing in danger penalized, especially if far along or carrying no capture
      if (captureCount === 0) {
        score -= afterDanger * (14 + toStep * (diff === 'master' ? 0.55 : 0.35));
      } else {
        score -= afterDanger * 5;
      }
    }

    // Reward advancing further tokens (especially in Master mode when close to home)
    score += toStep * (diff === 'master' ? 0.55 : 0.35);

    // Slight preference to not crowd same friendly start/safe tile needlessly
    if (toRing !== null && captureCount === 0) {
      const stackWithFriend = player.tokens.some((o) => o.id !== token.id && getRingIndex(o.color, o.step) === toRing);
      if (stackWithFriend && !SAFE_INDICES.has(toRing)) score += 10; // safe mental grouping, minimal effect
    }

    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }

  return bestId;
}
