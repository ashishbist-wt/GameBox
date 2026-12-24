// Online rooms over WebRTC (PeerJS). The host's browser owns the real match state: it rolls every
// die, checks every move and plays the bots. All browsers, the host's included, only replay the
// events it emits, so animations (or a hidden tab) never hold up the match itself.
import type { DataConnection, Peer } from 'peerjs';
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

const PEER_PREFIX = 'khelbox-ludo-';
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I/L
const CODE_LENGTH = 6;
const PING_MS = 4000;
const SILENCE_MS = 16000;
const CONNECT_MS = 20000;
const RETRY_FOR_MS = 120000;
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

// ── Connections ──────────────────────────────────────────────────
async function newPeer(id?: string): Promise<Peer> {
  const { Peer: PeerCtor } = await import('peerjs');
  return id ? new PeerCtor(id) : new PeerCtor();
}

/** Keeps a connection alive and reports once when it drops or falls silent. */
function watch(conn: DataConnection, onMessage: (msg: Json) => void, onGone: () => void): void {
  let heard = Date.now();
  let gone = false;
  const finish = (): void => {
    if (gone) return;
    gone = true;
    window.clearInterval(timer);
    conn.close();
    onGone();
  };
  const timer = window.setInterval(() => {
    if (Date.now() - heard > SILENCE_MS) finish();
    else send(conn, { t: 'ping' });
  }, PING_MS);
  conn.on('data', (data) => {
    if (gone) return;
    heard = Date.now();
    const msg = asObject(data);
    if (msg.t !== 'ping') onMessage(msg);
  });
  conn.on('close', finish);
  conn.on('error', finish);
}

function send(conn: DataConnection | null, msg: Json): void {
  if (!conn?.open) return;
  try {
    conn.send(msg);
  } catch {
    // the watcher reports the dropped connection
  }
}

// ── Host ─────────────────────────────────────────────────────────
interface Member {
  color: ColorId;
  name: string;
  key: string;
  host: boolean;
  conn: DataConnection | null;
  goneAt: number;
  idle: boolean;
}

interface SavedHost {
  code: string;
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
  let code = resume?.code ?? randomString(CODE_LENGTH);
  let peer!: Peer;
  const giveUpAt = Date.now() + 60000;
  for (;;) {
    peer = await newPeer(PEER_PREFIX + code);
    const failure = await new Promise<string | null>((resolve) => {
      const timer = window.setTimeout(() => resolve('timeout'), CONNECT_MS);
      peer.once('open', () => (window.clearTimeout(timer), resolve(null)));
      peer.once('error', (e) => (window.clearTimeout(timer), resolve(e.type)));
    });
    if (!failure) break;
    peer.destroy();
    if (failure !== 'unavailable-id' || Date.now() > giveUpAt) {
      throw new Error('Could not reach the matchmaking service. Check your connection and try again.');
    }
    // After a reload the old registration lingers for a few seconds; a new room just picks a new code.
    if (resume) await new Promise((r) => window.setTimeout(r, 2000));
    else code = randomString(CODE_LENGTH);
  }

  let closed = false;
  let fillBots = resume?.fillBots ?? false;
  let seq = resume?.seq ?? 0;
  let match: GameState | null = null;
  let turnTimer = 0;
  let animatingUntil = 0;
  let members: Member[] = resume
    ? resume.members.map((m) => ({ ...m, conn: null, goneAt: Date.now(), idle: false }))
    : [{ color: 'red', name, key: '', host: true, conn: null, goneAt: 0, idle: false }];
  const me = members.find((m) => m.host)!;
  if (resume?.match) match = unpackState(resume.match, me.color);
  if (match?.phase === 'gameover') match = null;
  if (!match) members = [me];

  const playing = (): boolean => match !== null && match.phase !== 'gameover';
  const present = (m: Member): boolean => m.host || m.conn !== null;
  const memberFor = (color: ColorId): Member | undefined => members.find((m) => m.color === color);

  const isPresent = (color: ColorId): boolean => {
    const m = memberFor(color);
    return m !== undefined && present(m);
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
      fillBots,
      seq,
      members: members.map(({ color, name: n, key, host }) => ({ color, name: n, key, host })),
      match: match && packState(match),
    };
    writeStore(session, HOST_KEY, JSON.stringify(saved));
  };

  const publishInfo = (): void => {
    save();
    for (const m of members) if (m.conn) send(m.conn, { t: 'info', info: infoFor(m) });
    h.onInfo(infoFor(me));
  };

  const sendState = (m: Member, fresh: boolean): void => {
    if (!match) return;
    const state = packState(match);
    if (m.host) h.onState(unpackState(state, m.color)!, seq, fresh);
    else send(m.conn, { t: 'state', state, seq, fresh });
  };

  const publishEvent = (ev: RoomEvent): void => {
    seq += 1;
    const state = packState(match!);
    for (const m of members) if (m.conn) send(m.conn, { t: 'event', ev, state, seq });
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
    m.conn = null;
    m.goneAt = Date.now();
    if (forGood || !playing()) members = members.filter((x) => x !== m);
    if (closed) return;
    publishInfo();
    scheduleTurn();
  };

  const admit = (conn: DataConnection, hello: Json): Member | string => {
    const key = String(hello.key ?? '');
    const known = key ? members.find((m) => !m.host && m.key === key) : undefined;
    // `sure` means the same tab reloaded. Otherwise it may be a second tab, which needs its own seat.
    if (known && (!known.conn || hello.sure === true)) {
      const old = known.conn;
      known.conn = conn;
      known.idle = false;
      old?.close();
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
      key: randomString(20),
      host: false,
      conn,
      goneAt: 0,
      idle: false,
    };
    members.push(member);
    return member;
  };

  peer.on('connection', (conn) => {
    let member: Member | null = null;
    watch(
      conn,
      (msg) => {
        if (closed) return;
        if (!member) {
          if (msg.t !== 'hello') return;
          const result = admit(conn, msg);
          if (typeof result === 'string') {
            send(conn, { t: 'reject', reason: result });
            window.setTimeout(() => conn.close(), 1000);
            return;
          }
          member = result;
          send(conn, { t: 'welcome', key: member.key });
          publishInfo();
          if (playing()) sendState(member, false);
          scheduleTurn();
          return;
        }
        if (member.conn !== conn) return;
        const m = member;
        if (msg.t === 'roll') act(m, Number(msg.seq), () => doRoll(false));
        else if (msg.t === 'move') act(m, Number(msg.seq), () => doMove(String(msg.id), false));
        else if (msg.t === 'seat') takeSeat(m, msg.color);
        else if (msg.t === 'bye') drop(m, true);
      },
      () => {
        if (member && member.conn === conn) drop(member, false);
      },
    );
  });
  // Losing the matchmaking service does not affect players already connected, only new ones.
  peer.on('disconnected', () => {
    window.setTimeout(() => {
      if (!closed && !peer.destroyed && peer.disconnected) peer.reconnect();
    }, 3000);
  });
  peer.on('error', () => {
    window.setTimeout(() => {
      if (!closed && !peer.destroyed && peer.disconnected) peer.reconnect();
    }, 5000);
  });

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
      closed = true;
      window.clearTimeout(turnTimer);
      writeStore(session, HOST_KEY, null);
      for (const m of members) send(m.conn, { t: 'closed' });
      window.setTimeout(() => peer.destroy(), 500); // let the goodbye go out first
    },
  };
}

// ── Guest ────────────────────────────────────────────────────────
export function hasSeat(code: string): boolean {
  return readStore(session, guestKey(code)) !== null;
}

export function joinRoom(code: string, name: string, h: RoomHandlers): Promise<Room> {
  return new Promise((resolve, reject) => {
    let peer: Peer | null = null;
    let conn: DataConnection | null = null;
    let joined = false;
    let closed = false;
    let myColor: ColorId = 'red';
    let retryUntil = 0;
    let attempt = 0;

    const end = (reason: string): void => {
      if (closed) return;
      closed = true;
      attempt += 1;
      peer?.destroy();
      if (joined) h.onClosed(reason);
      else reject(new Error(reason));
    };

    const failed = (reason: string): void => {
      if (closed) return;
      if (!joined) return end(reason);
      if (Date.now() > retryUntil) return end('Lost the connection to the host.');
      window.setTimeout(() => void connect(), 2500);
    };

    const onMessage = (msg: Json): void => {
      if (closed) return;
      if (msg.t === 'welcome') {
        const key = String(msg.key);
        writeStore(session, guestKey(code), key);
        writeStore(local, guestKey(code), key);
        h.onStatus(null);
        if (!joined) {
          joined = true;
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
      } else if (msg.t === 'state' || msg.t === 'event') {
        const state = unpackState(msg.state, myColor);
        if (!state) return;
        const seq = toInt(msg.seq, 0, 1e9);
        const ev = msg.t === 'event' ? parseEvent(msg.ev) : null;
        if (ev) h.onEvent(ev, state, seq);
        else h.onState(state, seq, msg.fresh === true);
      }
    };

    const connect = async (): Promise<void> => {
      if (closed) return;
      const mine = ++attempt;
      const current = (): boolean => mine === attempt && !closed;
      peer?.destroy();
      let settled = false;
      const fail = (reason: string): void => {
        if (settled || !current()) return;
        settled = true;
        window.clearTimeout(timer);
        failed(reason);
      };
      const timer = window.setTimeout(
        () => fail('Could not connect to the host. A strict firewall or VPN on either side can block it.'),
        CONNECT_MS,
      );
      let p: Peer;
      try {
        p = await newPeer();
      } catch {
        return fail('Could not load online play. Check your connection and try again.');
      }
      if (!current()) return p.destroy();
      peer = p;
      p.on('error', (e) => {
        fail(
          e.type === 'peer-unavailable'
            ? 'Room not found. Check the code, and that the host still has the game open.'
            : 'Could not reach the matchmaking service. Check your connection and try again.',
        );
      });
      p.on('open', () => {
        if (!current()) return;
        const c = p.connect(PEER_PREFIX + code, { reliable: true });
        conn = c;
        c.on('open', () => {
          if (settled || !current()) return c.close();
          settled = true;
          window.clearTimeout(timer);
          const own = readStore(session, guestKey(code));
          send(c, { t: 'hello', name, key: own ?? readStore(local, guestKey(code)) ?? '', sure: own !== null });
        });
        watch(c, (msg) => current() && onMessage(msg), () => {
          if (!current() || !settled) return;
          if (joined) {
            retryUntil = Date.now() + RETRY_FOR_MS;
            h.onStatus('Connection lost. Reconnecting…');
          }
          failed('The host closed the connection.');
        });
      });
    };

    const room: Room = {
      code,
      isHost: false,
      roll: (seq) => send(conn, { t: 'roll', seq }),
      move: (id, seq) => send(conn, { t: 'move', id, seq }),
      chooseSeat: (color) => send(conn, { t: 'seat', color }),
      setFillBots: () => {},
      start: () => {},
      leave() {
        if (closed) return;
        closed = true;
        send(conn, { t: 'bye' });
        writeStore(session, guestKey(code), null);
        writeStore(local, guestKey(code), null);
        window.setTimeout(() => peer?.destroy(), 500);
      },
    };

    void connect();
  });
}
