// Online rooms. Browsers talk through the site's own WebSocket relay (api/ludo.js), which works
// wherever the site itself loads. The host's browser owns the real match state: it rolls every
// die, checks every move and plays the bots. All browsers, the host's included, only replay the
// events it emits, so animations (or a hidden tab) never hold up the match itself.
import { COLOR_ORDER, FINISH_STEP, PLAYERS, type ColorId } from './board';
import {
  applyMove,
  applyRoll,
  chooseAIMove,
  commitTurnAdvance,
  createInitialState,
  finishRemaining,
  type GameState,
  type SeatConfig,
  type TurnPhase,
} from './engine';

export interface RoomSeat {
  color: ColorId;
  name: string;
  host: boolean;
  connected: boolean;
}

export interface RoomInfo {
  code: string;
  isHost: boolean;
  myColor: ColorId;
  seats: RoomSeat[];
  fillBots: boolean;
  playing: boolean;
}

export type RoomEvent =
  | { k: 'roll'; value: number; auto: boolean }
  | { k: 'move'; id: string; end: boolean; auto: boolean };

export interface RoomHandlers {
  /** Seats, names, connections or settings changed. */
  onInfo(info: RoomInfo): void;
  /** Replace the board with this state: a new match (`fresh`), or catching up after a reconnect. */
  onState(state: GameState, seq: number, fresh: boolean): void;
  /** One match event. `after` is the full state once it has been applied. */
  onEvent(event: RoomEvent, after: GameState, seq: number): void;
  /** Connection trouble to show, or null once it is resolved. */
  onStatus(message: string | null): void;
  /** The room is gone for this player. */
  onClosed(reason: string): void;
}

export interface Room {
  readonly code: string;
  readonly isHost: boolean;
  roll(seq: number): void;
  move(id: string, seq: number): void;
  chooseSeat(color: ColorId): void;
  setFillBots(on: boolean): void;
  start(): void;
  leave(): void;
}

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I/L
const CODE_LENGTH = 6;
const ID_LENGTH = 20;
const PING_MS = 5000;
const SILENCE_MS = 16000;
const CONNECT_MS = 20000;
const GIVE_UP_MS = 120000;
const TURN_MS = 45000;
const IDLE_TURN_MS = 6000;
const GONE_GRACE_MS = 15000;

// ── Small helpers ────────────────────────────────────────────────
function randomString(length: number): string {
  // Reject bytes past the last full multiple so that every character is equally likely.
  const limit = 256 - (256 % CODE_ALPHABET.length);
  let out = '';
  while (out.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length))) {
      if (byte < limit && out.length < length) out += CODE_ALPHABET[byte % CODE_ALPHABET.length];
    }
  }
  return out;
}

export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
}

export function isValidCode(code: string): boolean {
  return code.length === CODE_LENGTH;
}

export function cleanName(raw: unknown): string {
  const name = String(raw ?? '').replace(/[\p{C}<>&"'`]/gu, '').replace(/\s+/g, ' ').trim();
  return [...name].slice(0, 14).join('') || 'Player';
}

function isColor(v: unknown): v is ColorId {
  return COLOR_ORDER.includes(v as ColorId);
}

function readStore(store: () => Storage, key: string): string | null {
  try {
    return store().getItem(key);
  } catch {
    return null;
  }
}

function writeStore(store: () => Storage, key: string, value: string | null): void {
  try {
    if (value === null) store().removeItem(key);
    else store().setItem(key, value);
  } catch {
    // storage unavailable: only rejoining after a reload is lost
  }
}

const session = (): Storage => sessionStorage;
const local = (): Storage => localStorage;
const guestKey = (code: string): string => `ludo3d:seat:${code}`;
const HOST_KEY = 'ludo3d:host';

// ── State on the wire ────────────────────────────────────────────
type Json = Record<string, unknown>;

function asObject(v: unknown): Json {
  return v && typeof v === 'object' ? (v as Json) : {};
}

function toInt(v: unknown, min: number, max: number): number {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
}

function packState(s: GameState): Json {
  return {
    players: s.players.map((p) => ({
      color: p.color,
      label: p.label,
      steps: p.tokens.map((t) => t.step),
      captures: p.captures,
      rank: p.rank,
    })),
    current: s.currentIndex,
    phase: s.phase,
    dice: s.diceValue,
    sixes: s.consecutiveSixes,
    movable: s.movableIds,
    rankings: s.rankings,
    turn: s.turnNumber,
  };
}

/** Rebuilds a state from another browser's data, trusting none of its types or ranges. */
function unpackState(raw: unknown, myColor: ColorId): GameState | null {
  const o = asObject(raw);
  const list = Array.isArray(o.players) ? o.players.map(asObject) : [];
  const seats: SeatConfig[] = [];
  for (const p of list) {
    if (!isColor(p.color) || seats.some((s) => s.color === p.color)) return null;
    seats.push({ color: p.color, label: cleanName(p.label), isHuman: p.color === myColor });
  }
  if (seats.length < 2) return null;

  const state = createInitialState({ mode: 'online', humanColor: myColor, difficulty: 'smart', seats });
  state.players.forEach((player, i) => {
    const steps = Array.isArray(list[i].steps) ? (list[i].steps as unknown[]) : [];
    player.tokens.forEach((t, j) => (t.step = toInt(steps[j], -1, FINISH_STEP)));
    player.finishedCount = player.tokens.filter((t) => t.step === FINISH_STEP).length;
    player.captures = toInt(list[i].captures, 0, 9999);
    player.rank = list[i].rank == null ? null : toInt(list[i].rank, 1, 4);
  });
  const phases: TurnPhase[] = ['roll', 'choose', 'gameover'];
  state.currentIndex = toInt(o.current, 0, seats.length - 1);
  state.phase = phases.find((p) => p === o.phase) ?? 'roll';
  state.diceValue = toInt(o.dice, 1, 6);
  state.consecutiveSixes = toInt(o.sixes, 0, 2);
  const own = state.players[state.currentIndex].tokens.map((t) => t.id);
  state.movableIds = Array.isArray(o.movable) ? own.filter((id) => (o.movable as unknown[]).includes(id)) : [];
  state.rankings = Array.isArray(o.rankings) ? o.rankings.filter(isColor) : [];
  state.turnNumber = toInt(o.turn, 1, 1e6);
  return state;
}

function parseEvent(raw: unknown): RoomEvent | null {
  const o = asObject(raw);
  if (o.k === 'roll') return { k: 'roll', value: toInt(o.value, 1, 6), auto: o.auto === true };
  if (o.k === 'move') return { k: 'move', id: String(o.id), end: o.end === true, auto: o.auto === true };
  return null;
}

// ── Relay link ───────────────────────────────────────────────────
// Close codes shared with api/ludo.js. Any other close is temporary, including the routine one
// every few minutes when the server function reaches its time limit.
const FATAL_CLOSE: Record<number, string> = {
  4400: 'The connection was refused.',
  4404: 'Room not found. Check the code, and that the host still has the game open.',
  4409: 'That room code is taken.',
  4410: 'This room is open in another tab.',
};
const TAKEN = 4409;

interface LinkOptions {
  room: string;
  role: 'host' | 'guest';
  id: string;
  token?: string;
  /** The relay is connected, for the first time or again. Messages may have been missed meanwhile. */
  onReady(): void;
  onMessage(msg: Json): void;
  /** Down for longer than a routine reconnect takes. */
  onDown(): void;
  onFatal(code: number): void;
}

interface Link {
  send(msg: Json): void;
  close(): void;
}

function openLink(o: LinkOptions): Link {
  let ws: WebSocket;
  let ready = false;
  let closed = false;
  let delay = 300;
  let downTimer = 0;

  const connect = (): void => {
    if (closed) return;
    const url = new URL('/api/ludo/', window.location.href);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    url.searchParams.set('room', o.room);
    url.searchParams.set('role', o.role);
    url.searchParams.set('id', o.id);
    if (o.token) url.searchParams.set('token', o.token);
    ws = new WebSocket(url);
    const stuck = window.setTimeout(() => ws.close(), 10000);
    ws.onmessage = (e) => {
      if (closed) return;
      let msg: Json;
      try {
        msg = asObject(JSON.parse(String(e.data)));
      } catch {
        return;
      }
      if (msg.ready === true) {
        window.clearTimeout(stuck);
        window.clearTimeout(downTimer);
        downTimer = 0;
        delay = 300;
        ready = true;
        o.onReady();
      } else {
        o.onMessage(msg);
      }
    };
    ws.onclose = (e) => {
      window.clearTimeout(stuck);
      ready = false;
      if (closed) return;
      if (FATAL_CLOSE[e.code]) {
        closed = true;
        window.clearTimeout(downTimer);
        o.onFatal(e.code);
        return;
      }
      if (!downTimer) downTimer = window.setTimeout(o.onDown, 4000);
      window.setTimeout(connect, delay);
      delay = Math.min(delay * 2, 5000);
    };
  };
  connect();

  return {
    send(msg) {
      if (ready && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
    },
    close() {
      closed = true;
      window.clearTimeout(downTimer);
      ws.close();
    },
  };
}

// ── Host ─────────────────────────────────────────────────────────
interface Member {
  color: ColorId;
  name: string;
  key: string;
  host: boolean;
  /** The guest's relay id while connected. */
  peer: string | null;
  heardAt: number;
  goneAt: number;
  idle: boolean;
}

interface SavedHost {
  code: string;
  token: string;
  fillBots: boolean;
  seq: number;
  members: Array<Pick<Member, 'color' | 'name' | 'key' | 'host'>>;
  match: Json | null;
}

export function savedHostRoom(code: string): SavedHost | null {
  try {
    const saved = JSON.parse(readStore(session, HOST_KEY) || 'null') as SavedHost | null;
    return saved && saved.code === code && Array.isArray(saved.members) ? saved : null;
  } catch {
    return null;
  }
}

export async function hostRoom(name: string, h: RoomHandlers, resume?: SavedHost): Promise<Room> {
  const token = resume?.token ?? randomString(ID_LENGTH);
  let code = resume?.code ?? randomString(CODE_LENGTH);
  let link!: Link;
  // Replaced below once the room is set up; the relay may only report trouble before that.
  let handle: Pick<LinkOptions, 'onReady' | 'onMessage' | 'onDown' | 'onFatal'> | null = null;
  for (;;) {
    const failure = await new Promise<number | null>((resolve) => {
      const timer = window.setTimeout(() => resolve(0), CONNECT_MS);
      const settle = (result: number | null): void => {
        window.clearTimeout(timer);
        resolve(result);
      };
      link = openLink({
        room: code,
        role: 'host',
        id: token,
        token,
        onReady: () => (handle ? handle.onReady() : settle(null)),
        onMessage: (msg) => handle?.onMessage(msg),
        onDown: () => handle?.onDown(),
        onFatal: (c) => (handle ? handle.onFatal(c) : settle(c)),
      });
    });
    if (failure === null) break;
    link.close();
    if (failure !== TAKEN || resume) {
      throw new Error(FATAL_CLOSE[failure] ?? 'Could not reach the game server. Check your connection and try again.');
    }
    code = randomString(CODE_LENGTH);
  }

  let closed = false;
  let fillBots = resume?.fillBots ?? false;
  let seq = resume?.seq ?? 0;
  let match: GameState | null = null;
  let turnTimer = 0;
  let animatingUntil = 0;
  let members: Member[] = resume
    ? resume.members.map((m) => ({ ...m, peer: null, heardAt: 0, goneAt: Date.now(), idle: false }))
    : [{ color: 'red', name, key: '', host: true, peer: null, heardAt: 0, goneAt: 0, idle: false }];
  const me = members.find((m) => m.host)!;
  if (resume?.match) match = unpackState(resume.match, me.color);
  if (match?.phase === 'gameover') match = null;
  if (!match) members = [me];

  const playing = (): boolean => match !== null && match.phase !== 'gameover';
  const present = (m: Member): boolean => m.host || m.peer !== null;
  const memberFor = (color: ColorId): Member | undefined => members.find((m) => m.color === color);

  const isPresent = (color: ColorId): boolean => {
    const m = memberFor(color);
    return m !== undefined && present(m);
  };

  const tell = (m: Member, d: Json): void => {
    if (m.peer) link.send({ to: m.peer, d });
  };
  const tellAll = (d: Json): void => {
    if (members.some((m) => m.peer)) link.send({ all: true, d });
  };

  const infoFor = (m: Member): RoomInfo => ({
    code,
    isHost: m.host,
    myColor: m.color,
    seats: members.map((s) => ({ color: s.color, name: s.name, host: s.host, connected: present(s) })),
    fillBots,
    playing: playing(),
  });

  const save = (): void => {
    const saved: SavedHost = {
      code,
      token,
      fillBots,
      seq,
      members: members.map(({ color, name: n, key, host }) => ({ color, name: n, key, host })),
      match: match && packState(match),
    };
    writeStore(session, HOST_KEY, JSON.stringify(saved));
  };

  const publishInfo = (): void => {
    save();
    for (const m of members) tell(m, { t: 'info', info: infoFor(m) });
    h.onInfo(infoFor(me));
  };

  const sendState = (m: Member, fresh: boolean): void => {
    if (!match) return;
    const state = packState(match);
    if (m.host) h.onState(unpackState(state, m.color)!, seq, fresh);
    else tell(m, { t: 'state', state, seq, fresh });
  };

  const publishEvent = (ev: RoomEvent): void => {
    seq += 1;
    const state = packState(match!);
    tellAll({ t: 'event', ev, state, seq });
    save();
    h.onEvent(ev, unpackState(state, me.color)!, seq);
    if (!playing()) {
      members = members.filter(present);
      publishInfo();
    }
    scheduleTurn();
  };

  const doRoll = (auto: boolean): void => {
    if (!match || match.phase !== 'roll') return;
    const outcome = applyRoll(match, 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 6));
    if (outcome.nextPhase === 'choose') match.phase = 'choose';
    else commitTurnAdvance(match, outcome.nextPlayerIndex);
    animatingUntil = Date.now() + 900 + (outcome.nextPhase === 'choose' ? 0 : 1200);
    publishEvent({ k: 'roll', value: outcome.value, auto });
  };

  const doMove = (id: string, auto: boolean): void => {
    if (!match || match.phase !== 'choose' || !match.movableIds.includes(id)) return;
    const result = applyMove(match, id);
    if (!result) return;
    // Once every person has finished there is nobody left to play for: rank the bots and stop.
    const end =
      result.playerFinished &&
      !result.matchEnded &&
      !match.players.some((p) => p.rank === null && isPresent(p.color));
    if (end) finishRemaining(match);
    if (end || result.matchEnded) match.phase = 'gameover';
    else commitTurnAdvance(match, result.nextPlayerIndex);
    const hops = result.fromStep < 0 ? 2 : result.toStep - result.fromStep;
    animatingUntil = Date.now() + hops * 190 + (result.captured.length ? 540 : 0) + 200;
    publishEvent({ k: 'move', id, end, auto });
  };

  /** Bots play at a natural pace; people who left or stopped responding are played for. */
  function scheduleTurn(): void {
    window.clearTimeout(turnTimer);
    if (closed || !match || !playing()) return;
    const member = memberFor(match.players[match.currentIndex].color);
    const pace = match.phase === 'roll' ? 650 : 520;
    let wait = pace;
    if (member && present(member)) wait = member.idle ? IDLE_TURN_MS : TURN_MS;
    else if (member) wait = Math.max(pace, member.goneAt + GONE_GRACE_MS - Date.now());
    turnTimer = window.setTimeout(
      () => {
        if (!match) return;
        if (member && present(member)) member.idle = true;
        if (match.phase === 'roll') doRoll(member !== undefined);
        else {
          const pick = chooseAIMove(match);
          if (pick) doMove(pick, member !== undefined);
        }
      },
      Math.max(0, animatingUntil - Date.now()) + wait,
    );
  }

  const act = (m: Member, atSeq: number, action: () => void): void => {
    // A request made against an older state is stale (for example the turn timer just played it).
    if (!match || atSeq !== seq || match.players[match.currentIndex].color !== m.color) return;
    m.idle = false;
    action();
  };

  const takeSeat = (m: Member, color: unknown): void => {
    if (playing() || !isColor(color) || memberFor(color)) return;
    m.color = color;
    publishInfo();
  };

  const drop = (m: Member, forGood: boolean): void => {
    m.peer = null;
    m.goneAt = Date.now();
    if (forGood || !playing()) members = members.filter((x) => x !== m);
    if (closed) return;
    publishInfo();
    scheduleTurn();
  };

  const admit = (peer: string, hello: Json): Member | string => {
    const key = String(hello.key ?? '');
    const known = key ? members.find((m) => !m.host && m.key === key) : undefined;
    // `sure` means the same tab reloaded. Otherwise it may be a second tab, which needs its own seat.
    if (known && (!known.peer || hello.sure === true)) {
      tell(known, { t: 'reject', reason: FATAL_CLOSE[4410] });
      known.peer = peer;
      known.idle = false;
      return known;
    }
    if (playing()) return 'This match has already started. Ask the host to invite you for the next one.';
    // Seat the second player opposite the host, then fill the sides.
    const start = COLOR_ORDER.indexOf(me.color);
    const free = [2, 1, 3].map((n) => COLOR_ORDER[(start + n) % 4]).find((c) => !memberFor(c));
    if (!free) return 'This room is full.';
    const member: Member = {
      color: free,
      name: cleanName(hello.name),
      key: randomString(ID_LENGTH),
      host: false,
      peer,
      heardAt: Date.now(),
      goneAt: 0,
      idle: false,
    };
    members.push(member);
    return member;
  };

  const onGuestMessage = (from: string, msg: Json): void => {
    let m = members.find((x) => x.peer === from);
    if (msg.t === 'hello') {
      if (!m) {
        const result = admit(from, msg);
        if (typeof result === 'string') {
          link.send({ to: from, d: { t: 'reject', reason: result } });
          return;
        }
        m = result;
        tell(m, { t: 'welcome', key: m.key });
        publishInfo();
        scheduleTurn();
      } else {
        tell(m, { t: 'welcome', key: m.key });
        tell(m, { t: 'info', info: infoFor(m) });
      }
      m.heardAt = Date.now();
      if (playing()) sendState(m, false);
      return;
    }
    if (!m) {
      // Not known by this id, for example because this page was reloaded: ask it to say hello again.
      if (msg.t === 'ping') link.send({ to: from, d: { t: 'who' } });
      return;
    }
    m.heardAt = Date.now();
    const member = m;
    if (msg.t === 'roll') act(member, Number(msg.seq), () => doRoll(false));
    else if (msg.t === 'move') act(member, Number(msg.seq), () => doMove(String(msg.id), false));
    else if (msg.t === 'seat') takeSeat(member, msg.color);
    else if (msg.t === 'bye') drop(member, true);
  };

  const resetSilence = (): void => {
    for (const m of members) m.heardAt = Date.now();
  };
  let lastTick = Date.now();
  const heartbeat = window.setInterval(() => {
    const now = Date.now();
    // After this page was asleep or offline, give everyone a fresh chance to be heard.
    if (now - lastTick > PING_MS * 2) resetSilence();
    lastTick = now;
    tellAll({ t: 'ping' });
    for (const m of [...members]) if (m.peer && now - m.heardAt > SILENCE_MS) drop(m, false);
  }, PING_MS);

  const shutDown = (): void => {
    closed = true;
    window.clearTimeout(turnTimer);
    window.clearInterval(heartbeat);
    writeStore(session, HOST_KEY, null);
  };

  handle = {
    onReady() {
      h.onStatus(null);
      resetSilence();
      // Events sent while the link was down are lost, so bring every guest up to date.
      for (const m of members) if (!m.host && playing()) sendState(m, false);
    },
    onMessage(msg) {
      if (!closed && typeof msg.from === 'string') onGuestMessage(msg.from, asObject(msg.d));
    },
    onDown: () => h.onStatus('Connection lost. Reconnecting…'),
    onFatal(c) {
      shutDown();
      h.onClosed(FATAL_CLOSE[c]);
    },
  };

  publishInfo();
  if (playing()) {
    sendState(me, false);
    scheduleTurn();
  }

  return {
    code,
    isHost: true,
    roll: (at) => act(me, at, () => doRoll(false)),
    move: (id, at) => act(me, at, () => doMove(id, false)),
    chooseSeat: (color) => takeSeat(me, color),
    setFillBots(on) {
      if (playing()) return;
      fillBots = on;
      publishInfo();
    },
    start() {
      members = members.filter(present);
      if (playing() || (members.length < 2 && !fillBots)) return;
      const seats: SeatConfig[] = [];
      const first = COLOR_ORDER.indexOf(me.color);
      for (let i = 0; i < 4; i++) {
        const color = COLOR_ORDER[(first + i) % 4];
        const m = memberFor(color);
        if (m) seats.push({ color, label: m.name, isHuman: true });
        else if (fillBots) seats.push({ color, label: `${PLAYERS[color].name} Bot`, isHuman: false });
      }
      match = createInitialState({ mode: 'online', humanColor: me.color, difficulty: 'smart', seats });
      seq += 1;
      animatingUntil = 0;
      for (const m of members) m.idle = false;
      publishInfo();
      for (const m of members) sendState(m, true);
      scheduleTurn();
    },
    leave() {
      if (closed) return;
      shutDown();
      tellAll({ t: 'closed' });
      link.send({ end: true });
      window.setTimeout(() => link.close(), 500); // let the goodbye go out first
    },
  };
}

// ── Guest ────────────────────────────────────────────────────────
export function hasSeat(code: string): boolean {
  return readStore(session, guestKey(code)) !== null;
}

export function joinRoom(code: string, name: string, h: RoomHandlers): Promise<Room> {
  return new Promise((resolve, reject) => {
    const id = randomString(ID_LENGTH);
    let joined = false;
    let closed = false;
    let troubled = false;
    let myColor: ColorId = 'red';
    let heardAt = Date.now();
    let silentFor = 0;

    const stop = (): void => {
      closed = true;
      window.clearInterval(heartbeat);
      window.clearTimeout(joinTimer);
    };
    const end = (reason: string): void => {
      if (closed) return;
      stop();
      link.close();
      if (joined) h.onClosed(reason);
      else reject(new Error(reason));
    };
    const trouble = (): void => {
      if (!joined || troubled) return;
      troubled = true;
      h.onStatus('Connection lost. Reconnecting…');
    };
    const hello = (): void => {
      const own = readStore(session, guestKey(code));
      const key = own ?? readStore(local, guestKey(code)) ?? '';
      link.send({ d: { t: 'hello', name, key, sure: own !== null } });
    };

    const onMessage = (msg: Json): void => {
      if (closed) return;
      heardAt = Date.now();
      if (msg.t === 'who') {
        hello();
      } else if (msg.t === 'welcome') {
        const key = String(msg.key);
        writeStore(session, guestKey(code), key);
        writeStore(local, guestKey(code), key);
        troubled = false;
        silentFor = 0;
        h.onStatus(null);
        if (!joined) {
          joined = true;
          window.clearTimeout(joinTimer);
          resolve(room);
        }
      } else if (msg.t === 'reject') {
        writeStore(session, guestKey(code), null);
        end(String(msg.reason).slice(0, 140));
      } else if (msg.t === 'closed') {
        end('The host closed the room.');
      } else if (msg.t === 'info') {
        const o = asObject(msg.info);
        if (!isColor(o.myColor) || !Array.isArray(o.seats)) return;
        myColor = o.myColor;
        const seats: RoomSeat[] = [];
        for (const s of o.seats.map(asObject)) {
          if (!isColor(s.color)) continue;
          seats.push({ color: s.color, name: cleanName(s.name), host: s.host === true, connected: s.connected === true });
        }
        h.onInfo({ code, isHost: false, myColor, seats, fillBots: o.fillBots === true, playing: o.playing === true });
      } else if (joined && (msg.t === 'state' || msg.t === 'event')) {
        const state = unpackState(msg.state, myColor);
        if (!state) return;
        const seq = toInt(msg.seq, 0, 1e9);
        const ev = msg.t === 'event' ? parseEvent(msg.ev) : null;
        if (ev) h.onEvent(ev, state, seq);
        else h.onState(state, seq, msg.fresh === true);
      }
    };

    const link = openLink({
      room: code,
      role: 'guest',
      id,
      onReady: hello,
      onMessage: (msg) => onMessage(asObject(msg.d)),
      onDown: trouble,
      onFatal: (c) => end(joined && c === 4404 ? 'The host closed the room.' : FATAL_CLOSE[c]),
    });
    const heartbeat = window.setInterval(() => {
      if (!joined) return hello();
      if (Date.now() - heardAt <= SILENCE_MS) {
        link.send({ d: { t: 'ping' } });
        return;
      }
      trouble();
      hello();
      // Counted in ticks, so time spent asleep does not use up the chance to reconnect.
      silentFor += PING_MS;
      if (silentFor > GIVE_UP_MS) end('Lost the connection to the host.');
    }, PING_MS);
    const joinTimer = window.setTimeout(
      () => end('The host is not responding. Ask them to open the game page and keep it on screen.'),
      CONNECT_MS,
    );

    const room: Room = {
      code,
      isHost: false,
      roll: (seq) => link.send({ d: { t: 'roll', seq } }),
      move: (id, seq) => link.send({ d: { t: 'move', id, seq } }),
      chooseSeat: (color) => link.send({ d: { t: 'seat', color } }),
      setFillBots: () => {},
      start: () => {},
      leave() {
        if (closed) return;
        stop();
        link.send({ d: { t: 'bye' } });
        writeStore(session, guestKey(code), null);
        writeStore(local, guestKey(code), null);
        window.setTimeout(() => link.close(), 500);
      },
    };
  });
}
