// A match in progress, whether against bots, on one device, or in an online room. One referee holds
// the real state and rolls every die. Online that is the host's browser. The page only replays the
// rolls it is told about, so a slow or hidden page never holds up the match.
import {
  SEAT_ORDER,
  CHARACTERS,
  GOAL,
  applyRoll,
  newMatch,
  outcomeDuration,
  type MatchState,
  type SeatId,
} from './engine';
import {
  CODE_LENGTH,
  CONNECT_MS,
  FATAL_CLOSE,
  ID_LENGTH,
  TAKEN,
  asObject,
  cleanName,
  local,
  openLink,
  randomString,
  readStore,
  session,
  toInt,
  writeStore,
  type Json,
  type Link,
  type LinkOptions,
} from './link';

export interface Seat {
  id: SeatId;
  name: string;
  host: boolean;
  connected: boolean;
}

export interface SessionInfo {
  /** Room code, or null for a match on this device only. */
  code: string | null;
  isHost: boolean;
  /** Seats rolled for from this screen. */
  mine: SeatId[];
  seats: Seat[];
  fillBots: boolean;
  playing: boolean;
}

export interface RollEvent {
  value: number;
  /** Rolled for someone who was away. */
  auto: boolean;
}

export interface Handlers {
  onInfo(info: SessionInfo): void;
  /** Show this state: a new match (`fresh`), or catching up after a reconnect. */
  onState(state: MatchState, seq: number, fresh: boolean): void;
  /** One roll. `after` is the state once it has been applied. */
  onRoll(event: RollEvent, after: MatchState, seq: number): void;
  /** Connection trouble to show, or null once it is resolved. */
  onStatus(message: string | null): void;
  onClosed(reason: string): void;
}

export interface Session {
  /** `seq` is the last roll this page has shown, so that a late request cannot count twice. */
  roll(seq: number): void;
  chooseSeat(id: SeatId): void;
  setFillBots(on: boolean): void;
  start(): void;
  leave(): void;
}

const PING_MS = 5000;
const SILENCE_MS = 16000;
const GIVE_UP_MS = 120000;
const TURN_MS = 30000;
const IDLE_TURN_MS = 5000;
const GONE_GRACE_MS = 15000;
const BOT_MS = 550;
const HOST_KEY = 'saanp-seedhi:host';
const guestKey = (code: string): string => `saanp-seedhi:seat:${code}`;

const copy = (state: MatchState): MatchState => structuredClone(state);
const isSeat = (v: unknown): v is SeatId => SEAT_ORDER.includes(v as SeatId);

// ── Referee ──────────────────────────────────────────────────────
interface RefereeOptions {
  state: MatchState;
  seq: number;
  /** How long to wait before rolling for this seat, or null to wait for the person. */
  waitFor(id: SeatId): number | null;
  onAutoRoll?(id: SeatId): void;
  emit(value: number, id: SeatId, auto: boolean): void;
}

class Referee {
  readonly state: MatchState;
  seq: number;
  private timer = 0;
  private shownUntil = 0;
  private stopped = false;

  constructor(private readonly o: RefereeOptions) {
    this.state = o.state;
    this.seq = o.seq;
  }

  get playing(): boolean {
    return !this.state.over && !this.stopped;
  }

  get currentId(): SeatId {
    return this.state.players[this.state.current].id;
  }

  roll(auto = false): void {
    if (!this.playing) return;
    const id = this.currentId;
    const value = 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 6);
    const outcome = applyRoll(this.state, value);
    this.seq += 1;
    this.shownUntil = Date.now() + outcomeDuration(outcome);
    this.o.emit(value, id, auto);
    this.schedule();
  }

  schedule(): void {
    window.clearTimeout(this.timer);
    if (!this.playing) return;
    const id = this.currentId;
    const wait = this.o.waitFor(id);
    if (wait === null) return;
    this.timer = window.setTimeout(
      () => {
        this.o.onAutoRoll?.(id);
        this.roll(true);
      },
      Math.max(0, this.shownUntil - Date.now()) + wait,
    );
  }

  stop(): void {
    this.stopped = true;
    window.clearTimeout(this.timer);
  }
}

// ── On this device ───────────────────────────────────────────────
export function localSession(seats: Array<{ id: SeatId; name: string; bot: boolean }>, h: Handlers): Session {
  let referee: Referee | null = null;
  const publish = (): void =>
    h.onInfo({
      code: null,
      isHost: true,
      mine: seats.filter((s) => !s.bot).map((s) => s.id),
      seats: seats.map((s) => ({ id: s.id, name: s.name, host: false, connected: true })),
      fillBots: false,
      playing: referee?.playing ?? false,
    });
  const bots = new Set(seats.filter((s) => s.bot).map((s) => s.id));
  return {
    roll(seq) {
      if (referee && seq === referee.seq && !bots.has(referee.currentId)) referee.roll();
    },
    chooseSeat() {},
    setFillBots() {},
    start() {
      referee?.stop();
      const ref: Referee = new Referee({
        state: newMatch(seats),
        seq: 0,
        waitFor: (id) => (bots.has(id) ? BOT_MS : null),
        emit: (value) => h.onRoll({ value, auto: false }, copy(ref.state), ref.seq),
      });
      referee = ref;
      publish();
      h.onState(copy(ref.state), 0, true);
      ref.schedule();
    },
    leave() {
      referee?.stop();
    },
  };
}

// ── Data from other browsers ─────────────────────────────────────
/** Rebuilds a state from another browser's data, trusting none of its types or ranges. */
function readState(raw: unknown): MatchState | null {
  const o = asObject(raw);
  const list = Array.isArray(o.players) ? o.players.map(asObject) : [];
  const ids = list.map((p) => p.id);
  if (list.length < 2 || !ids.every(isSeat) || new Set(ids).size !== ids.length) return null;
  return {
    players: list.map((p) => ({
      id: p.id as SeatId,
      name: cleanName(p.name),
      bot: p.bot === true,
      square: toInt(p.square, 0, GOAL),
      rolls: toInt(p.rolls, 0, 1e5),
      ladders: toInt(p.ladders, 0, 1e5),
      bites: toInt(p.bites, 0, 1e5),
    })),
    current: toInt(o.current, 0, list.length - 1),
    over: o.over === true,
    dice: toInt(o.dice, 1, 6),
    sixes: toInt(o.sixes, 0, 2),
  };
}

// ── Host ─────────────────────────────────────────────────────────
interface Member {
  id: SeatId;
  name: string;
  key: string;
  host: boolean;
  /** The guest's relay id while connected. */
  peer: string | null;
  heardAt: number;
  goneAt: number;
  idle: boolean;
}

export interface SavedHost {
  code: string;
  token: string;
  fillBots: boolean;
  seq: number;
  members: Array<Pick<Member, 'id' | 'name' | 'key' | 'host'>>;
  match: MatchState | null;
}

export function savedHostRoom(code: string): SavedHost | null {
  try {
    const saved = JSON.parse(readStore(session, HOST_KEY) || 'null') as SavedHost | null;
    return saved && saved.code === code && Array.isArray(saved.members) ? saved : null;
  } catch {
    return null;
  }
}

export async function hostRoom(name: string, h: Handlers, resume?: SavedHost): Promise<Session> {
  const token = resume?.token ?? randomString(ID_LENGTH);
  let code = resume?.code ?? randomString(CODE_LENGTH);
  let link!: Link;
  // Set once the room is ready; until then the relay can only report whether the code was free.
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
  let lastSeq = resume?.seq ?? 0;
  let referee: Referee | null = null;
  let members: Member[] = resume
    ? resume.members.map((m) => ({ ...m, peer: null, heardAt: 0, goneAt: Date.now(), idle: false }))
    : [{ id: 'tiger', name, key: '', host: true, peer: null, heardAt: 0, goneAt: 0, idle: false }];
  const me = members.find((m) => m.host)!;

  const playing = (): boolean => referee?.playing ?? false;
  const present = (m: Member): boolean => m.host || m.peer !== null;
  const memberFor = (id: SeatId): Member | undefined => members.find((m) => m.id === id);
  const tell = (m: Member, d: Json): void => {
    if (m.peer) link.send({ to: m.peer, d });
  };
  const tellAll = (d: Json): void => {
    if (members.some((m) => m.peer)) link.send({ all: true, d });
  };

  const infoFor = (m: Member): SessionInfo => ({
    code,
    isHost: m.host,
    mine: [m.id],
    seats: members.map((s) => ({ id: s.id, name: s.name, host: s.host, connected: present(s) })),
    fillBots,
    playing: playing(),
  });

  const save = (): void => {
    const saved: SavedHost = {
      code,
      token,
      fillBots,
      seq: lastSeq,
      members: members.map(({ id, name: n, key, host }) => ({ id, name: n, key, host })),
      match: playing() ? referee!.state : null,
    };
    writeStore(session, HOST_KEY, JSON.stringify(saved));
  };

  const publishInfo = (): void => {
    save();
    for (const m of members) tell(m, { t: 'info', info: infoFor(m) });
    h.onInfo(infoFor(me));
  };

  const sendState = (m: Member, fresh: boolean): void => {
    if (!referee) return;
    if (m.host) h.onState(copy(referee.state), referee.seq, fresh);
    else tell(m, { t: 'state', state: referee.state, seq: referee.seq, fresh });
  };

  const makeReferee = (state: MatchState, seq: number): Referee => {
    const ref: Referee = new Referee({
      state,
      seq,
      waitFor(id) {
        const m = memberFor(id);
        if (!m) return BOT_MS;
        if (present(m)) return m.idle ? IDLE_TURN_MS : TURN_MS;
        return Math.max(BOT_MS, m.goneAt + GONE_GRACE_MS - Date.now());
      },
      onAutoRoll(id) {
        const m = memberFor(id);
        if (m && present(m)) m.idle = true;
      },
      emit(value, id, auto) {
        lastSeq = ref.seq;
        const event: RollEvent = { value, auto: auto && memberFor(id) !== undefined };
        tellAll({ t: 'roll', ...event, state: ref.state, seq: ref.seq });
        save();
        h.onRoll(event, copy(ref.state), ref.seq);
        if (!ref.playing) {
          members = members.filter(present);
          publishInfo();
        }
      },
    });
    return ref;
  };

  const resumed = resume?.match ? readState(resume.match) : null;
  if (resumed && !resumed.over) referee = makeReferee(resumed, lastSeq);
  else members = [me];

  const act = (m: Member, seq: number): void => {
    if (!referee || seq !== referee.seq || referee.currentId !== m.id) return;
    m.idle = false;
    referee.roll();
  };

  const takeSeat = (m: Member, id: unknown): void => {
    if (playing() || !isSeat(id) || memberFor(id)) return;
    m.id = id;
    publishInfo();
  };

  const drop = (m: Member, forGood: boolean): void => {
    m.peer = null;
    m.goneAt = Date.now();
    if (forGood || !playing()) members = members.filter((x) => x !== m);
    if (closed) return;
    publishInfo();
    referee?.schedule();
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
    const free = SEAT_ORDER.find((id) => !memberFor(id));
    if (!free) return 'This room is full.';
    const member: Member = {
      id: free,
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
        referee?.schedule();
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
    if (msg.t === 'roll') act(m, Number(msg.seq));
    else if (msg.t === 'seat') takeSeat(m, msg.id);
    else if (msg.t === 'bye') drop(m, true);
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
    referee?.stop();
    window.clearInterval(heartbeat);
    writeStore(session, HOST_KEY, null);
  };

  handle = {
    onReady() {
      h.onStatus(null);
      resetSilence();
      // Anything sent while the link was down is lost, so bring every guest up to date.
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
    referee!.schedule();
  }

  return {
    roll: (seq) => act(me, seq),
    chooseSeat: (id) => takeSeat(me, id),
    setFillBots(on) {
      if (playing()) return;
      fillBots = on;
      publishInfo();
    },
    start() {
      members = members.filter(present);
      if (playing() || (members.length < 2 && !fillBots)) return;
      const first = SEAT_ORDER.indexOf(me.id);
      const seats = [];
      for (let i = 0; i < SEAT_ORDER.length; i++) {
        const id = SEAT_ORDER[(first + i) % SEAT_ORDER.length];
        const m = memberFor(id);
        if (m) seats.push({ id, name: m.name, bot: false });
        else if (fillBots) seats.push({ id, name: `${CHARACTERS[id].name} Bot`, bot: true });
      }
      lastSeq += 1;
      referee = makeReferee(newMatch(seats), lastSeq);
      for (const m of members) m.idle = false;
      publishInfo();
      for (const m of members) sendState(m, true);
      referee.schedule();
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

export function joinRoom(code: string, name: string, h: Handlers): Promise<Session> {
  return new Promise((resolve, reject) => {
    let joined = false;
    let closed = false;
    let troubled = false;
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
          resolve(guest);
        }
      } else if (msg.t === 'reject') {
        writeStore(session, guestKey(code), null);
        end(String(msg.reason).slice(0, 140));
      } else if (!joined) {
        // Room-wide messages also reach people who have not been let in yet.
      } else if (msg.t === 'closed') {
        end('The host closed the room.');
      } else if (msg.t === 'info') {
        const o = asObject(msg.info);
        if (!Array.isArray(o.mine) || !Array.isArray(o.seats)) return;
        const seats: Seat[] = [];
        for (const s of o.seats.map(asObject)) {
          if (!isSeat(s.id)) continue;
          seats.push({ id: s.id, name: cleanName(s.name), host: s.host === true, connected: s.connected === true });
        }
        h.onInfo({
          code,
          isHost: false,
          mine: o.mine.filter(isSeat),
          seats,
          fillBots: o.fillBots === true,
          playing: o.playing === true,
        });
      } else if (msg.t === 'state' || msg.t === 'roll') {
        const state = readState(msg.state);
        if (!state) return;
        const seq = toInt(msg.seq, 0, 1e9);
        if (msg.t === 'state') h.onState(state, seq, msg.fresh === true);
        else h.onRoll({ value: toInt(msg.value, 1, 6), auto: msg.auto === true }, state, seq);
      }
    };

    const link = openLink({
      room: code,
      role: 'guest',
      id: randomString(ID_LENGTH),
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

    const guest: Session = {
      roll: (seq) => link.send({ d: { t: 'roll', seq } }),
      chooseSeat: (id) => link.send({ d: { t: 'seat', id } }),
      setFillBots() {},
      start() {},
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
