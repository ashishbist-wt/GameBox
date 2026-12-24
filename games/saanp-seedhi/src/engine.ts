// Rules and board layout for Saanp Seedhi. There are no choices in this game: a die value alone
// decides everything, so replaying the same rolls gives the same match in every browser.
export type SeatId = 'tiger' | 'elephant' | 'parrot' | 'monkey';

export interface Character {
  name: string;
  emoji: string;
  css: string;
  hex: number;
}

export const SEAT_ORDER: SeatId[] = ['tiger', 'elephant', 'parrot', 'monkey'];

export const CHARACTERS: Record<SeatId, Character> = {
  tiger: { name: 'Tiger', emoji: '🐯', css: '#f28a1a', hex: 0xf28a1a },
  elephant: { name: 'Elephant', emoji: '🐘', css: '#7a5af0', hex: 0x7a5af0 },
  parrot: { name: 'Parrot', emoji: '🦜', css: '#e0325c', hex: 0xe0325c },
  monkey: { name: 'Monkey', emoji: '🐵', css: '#0f97b8', hex: 0x0f97b8 },
};

export const GOAL = 100;

/** Bottom square to top square. */
export const LADDERS: Array<[number, number]> = [
  [4, 25],
  [9, 31],
  [20, 38],
  [28, 84],
  [40, 59],
  [51, 67],
  [63, 81],
  [71, 91],
];

/** Head square to tail square. */
export const SNAKES: Array<[number, number]> = [
  [17, 7],
  [54, 34],
  [62, 19],
  [64, 43],
  [87, 24],
  [93, 73],
  [95, 56],
  [99, 78],
];

const LADDER_FROM = new Map(LADDERS);
const SNAKE_FROM = new Map(SNAKES);

export interface PlayerState {
  id: SeatId;
  name: string;
  bot: boolean;
  square: number; // 0 = waiting beside the board
  rolls: number;
  ladders: number;
  bites: number;
}

export interface MatchState {
  players: PlayerState[];
  current: number;
  over: boolean;
  dice: number;
  sixes: number; // sixes in a row this turn
}

export interface Outcome {
  player: number;
  value: number;
  from: number;
  /** Square reached by the die, before any snake or ladder. */
  landed: number;
  to: number;
  via: 'snake' | 'ladder' | null;
  /** Third six in a row: the token stays and the turn passes. */
  forfeited: boolean;
  /** The roll would overshoot square 100, so the token stays. */
  blocked: boolean;
  again: boolean;
  won: boolean;
}

export function newMatch(seats: Array<{ id: SeatId; name: string; bot: boolean }>): MatchState {
  return {
    players: seats.map((s) => ({ ...s, square: 0, rolls: 0, ladders: 0, bites: 0 })),
    current: 0,
    over: false,
    dice: 6,
    sixes: 0,
  };
}

export function applyRoll(state: MatchState, value: number): Outcome {
  const player = state.players[state.current];
  const from = player.square;
  const outcome: Outcome = {
    player: state.current,
    value,
    from,
    landed: from,
    to: from,
    via: null,
    forfeited: false,
    blocked: false,
    again: false,
    won: false,
  };
  state.dice = value;
  player.rolls += 1;
  state.sixes = value === 6 ? state.sixes + 1 : 0;

  if (state.sixes === 3) {
    outcome.forfeited = true;
  } else if (from + value > GOAL) {
    outcome.blocked = true;
  } else {
    outcome.landed = from + value;
    const up = LADDER_FROM.get(outcome.landed);
    const down = SNAKE_FROM.get(outcome.landed);
    outcome.to = up ?? down ?? outcome.landed;
    if (up) {
      outcome.via = 'ladder';
      player.ladders += 1;
    } else if (down) {
      outcome.via = 'snake';
      player.bites += 1;
    }
    player.square = outcome.to;
  }

  outcome.won = player.square === GOAL;
  outcome.again = value === 6 && !outcome.forfeited && !outcome.won;
  if (outcome.won) {
    state.over = true;
  } else if (!outcome.again) {
    state.current = (state.current + 1) % state.players.length;
    state.sixes = 0;
  }
  return outcome;
}

/** Players from first to last: whoever is furthest along, and fewer rolls on a tie. */
export function standings(state: MatchState): PlayerState[] {
  return [...state.players].sort((a, b) => b.square - a.square || a.rolls - b.rolls);
}

// Animation lengths in ms, shared so that the referee can pace bots to what people see.
export const TIMING = { dice: 900, hop: 210, climb: 1150, slide: 1350, pause: 260, notice: 900 };

export function outcomeDuration(o: Outcome): number {
  let ms = TIMING.dice + TIMING.pause + (o.landed - o.from) * TIMING.hop;
  if (o.via === 'ladder') ms += TIMING.pause + TIMING.climb;
  if (o.via === 'snake') ms += TIMING.pause + TIMING.slide;
  if (o.forfeited || o.blocked) ms += TIMING.notice;
  return ms;
}
