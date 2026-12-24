import { isMuted, setMuted, sfx, unlockAudio } from './audio';
import { CHARACTERS, SEAT_ORDER, TIMING, applyRoll, newMatch, standings, type MatchState, type Outcome, type SeatId } from './engine';
import { cleanName, isValidCode, normalizeCode } from './link';
import { createStage, type View } from './scene';
import {
  hasSeat,
  hostRoom,
  joinRoom,
  localSession,
  savedHostRoom,
  type Handlers,
  type RollEvent,
  type Session,
  type SessionInfo,
} from './session';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const hud = $('hud');
const playersEl = $('players');
const toastEl = $('toast');
const rollBtn = $<HTMLButtonElement>('roll-btn');
const setup = $('setup');
const nameInput = $<HTMLInputElement>('name-input');
const codeInput = $<HTMLInputElement>('code-input');
const setupNote = $('setup-note');
const startBtn = $<HTMLButtonElement>('start-btn');
const lobby = $('lobby');
const inviteLink = $<HTMLInputElement>('invite-link');
const inviteBtn = $<HTMLButtonElement>('invite-btn');
const botsCheck = $<HTMLInputElement>('bots-check');
const lobbyStartBtn = $<HTMLButtonElement>('lobby-start-btn');
const result = $('result');

const NAME_KEY = 'saanp-seedhi:name';
const PAGE_TITLE = document.title;
const stage = createStage($<HTMLCanvasElement>('game'));

type Mode = 'bots' | 'local' | 'online';
let mode: Mode = 'bots';
let playerCount = 4;
let character: SeatId = 'tiger';

let session: Session | null = null;
let info: SessionInfo | null = null;
let status: string | null = null;
let match: MatchState | null = null; // what is on screen, which can be behind the referee
let seq = 0;
let queue: Array<{ event: RollEvent; after: MatchState; seq: number }> = [];
let replaying = false;
let replayRun = 0; // changes whenever the board is replaced, so an old replay stops
let requested = false;

// ── Drawing the page ─────────────────────────────────────────────
let toastTimer = 0;
function toast(text: string, ms = 1900): void {
  toastEl.textContent = text;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (toastEl.textContent = ''), ms);
}

function element(tag: string, className: string, text: string): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
}

const isMine = (id: SeatId): boolean => info?.mine.includes(id) ?? false;
/** Online, the player at this screen is "You". On a shared device everyone goes by name. */
const isYou = (id: SeatId): boolean => isMine(id) && info?.mine.length === 1;

function canRoll(): boolean {
  if (!match || match.over || replaying || requested || status || queue.length > 0) return false;
  return isMine(match.players[match.current].id);
}

function render(): void {
  if (!match || !info) return;
  const current = match.over ? null : match.players[match.current];
  playersEl.replaceChildren(
    ...match.players.map((p) => {
      const li = document.createElement('li');
      li.style.setProperty('--seat', CHARACTERS[p.id].css);
      li.classList.toggle('current', p === current);
      if (p === current) li.setAttribute('aria-current', 'true');
      const seat = info!.seats.find((s) => s.id === p.id);
      li.classList.toggle('away', seat?.connected === false);
      li.append(
        element('span', 'emoji', CHARACTERS[p.id].emoji),
        element('span', 'name', isYou(p.id) ? 'You' : p.name),
        element('span', 'square', String(p.square)),
      );
      return li;
    }),
  );
  const ready = canRoll();
  rollBtn.disabled = !ready;
  if (status) rollBtn.textContent = 'Reconnecting…';
  else if (match.over) rollBtn.textContent = 'Finished';
  else if (replaying) rollBtn.textContent = 'Moving…';
  else if (requested) rollBtn.textContent = 'Rolling…';
  else if (!current || !ready) rollBtn.textContent = `${current?.name}'s turn`;
  else if (match.sixes > 0) rollBtn.textContent = 'Roll again';
  else rollBtn.textContent = isYou(current.id) ? 'Roll' : `Roll for ${current.name}`;
  stage.setRollable(ready);
  stage.highlight(current?.id ?? null);
}

function show(screen: 'setup' | 'lobby' | 'result' | 'game'): void {
  setup.hidden = screen !== 'setup';
  lobby.hidden = screen !== 'lobby';
  result.hidden = screen !== 'result';
  hud.hidden = screen === 'setup' || !match;
  stage.setAttract(!match);
  if (screen === 'lobby') renderLobby();
}

function describe(o: Outcome): string {
  const p = match!.players[o.player];
  const you = isYou(p.id);
  const who = you ? 'You' : p.name;
  if (o.won) return `${who} reached 100!`;
  if (o.forfeited) return `Three sixes in a row! ${who} ${you ? 'lose' : 'loses'} the turn`;
  if (o.blocked) return `${who} ${you ? 'need' : 'needs'} exactly ${100 - o.from} to finish`;
  if (o.via === 'snake') return `Bitten! ${who} ${you ? 'slide' : 'slides'} down to ${o.to}`;
  if (o.via === 'ladder') return `${who} ${you ? 'climb' : 'climbs'} up to ${o.to}`;
  return o.again ? `${who} rolled a 6 and ${you ? 'go' : 'goes'} again` : '';
}

function showResult(): void {
  if (!match || !info) return;
  const order = standings(match);
  const winner = order[0];
  $('result-title').textContent = isYou(winner.id) ? 'You win!' : `${winner.name} wins!`;
  $('result-note').textContent = info.isHost
    ? `It took ${winner.rolls} rolls to reach 100.`
    : 'Waiting for the host to start the next game.';
  $('result-list').replaceChildren(
    ...order.map((p) => {
      const li = document.createElement('li');
      li.style.setProperty('--seat', CHARACTERS[p.id].css);
      const count = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;
      li.append(
        element('span', 'emoji', CHARACTERS[p.id].emoji),
        element('span', 'name', isYou(p.id) ? 'You' : p.name),
        element('span', 'square', String(p.square)),
        element('small', '', `${count(p.ladders, 'ladder')}, ${count(p.bites, 'snake bite')}`),
      );
      return li;
    }),
  );
  $('again-btn').hidden = !info.isHost;
  $('result-menu-btn').textContent = info.code ? 'Room' : 'Menu';
  stage.celebrate(winner.id);
  show('result');
}

// ── Lobby ────────────────────────────────────────────────────────
const canStart = (): boolean => Boolean(info?.isHost && !info.playing && (info.fillBots || info.seats.length > 1));

function renderLobby(): void {
  if (!info?.code) return;
  const room = info;
  $('lobby-code').textContent = room.code;
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', room.code!);
  inviteLink.value = url.href;
  $('invite').hidden = room.playing;

  $('seats').replaceChildren(
    ...SEAT_ORDER.map((id) => {
      const seat = room.seats.find((s) => s.id === id);
      const button = document.createElement('button');
      button.type = 'button';
      button.style.setProperty('--seat', CHARACTERS[id].css);
      button.classList.toggle('taken', Boolean(seat));
      button.disabled = Boolean(seat) || room.playing;
      button.addEventListener('click', () => {
        sfx.click();
        session?.chooseSeat(id);
      });
      const empty = room.fillBots ? `${CHARACTERS[id].name} Bot` : CHARACTERS[id].name;
      let tag = room.playing ? '' : 'Switch to this';
      if (seat) tag = [isMine(id) && 'You', seat.host && 'Host', !seat.connected && 'Reconnecting'].filter(Boolean).join(', ');
      button.append(
        element('span', 'emoji', CHARACTERS[id].emoji),
        element('span', '', seat?.name ?? empty),
        element('small', '', tag),
      );
      return button;
    }),
  );

  $('bots-row').hidden = !room.isHost || room.playing;
  botsCheck.checked = room.fillBots;
  lobbyStartBtn.hidden = !room.isHost && !room.playing;
  lobbyStartBtn.textContent = room.playing ? 'Back to game' : 'Start game';
  lobbyStartBtn.disabled = !room.playing && !canStart();
  let note = 'You are in. Waiting for the host to start.';
  if (status) note = status;
  else if (room.playing) note = 'The game carries on while you are here.';
  else if (canStart()) note = 'Ready to start. Keep this page open: it runs the game.';
  else if (room.isHost) note = 'Send the link to up to 3 friends. Keep this page open: it runs the game.';
  $('lobby-note').textContent = note;
}

function setRoomInUrl(code: string | null): void {
  const url = new URL(window.location.href);
  if (code) url.searchParams.set('room', code);
  else url.searchParams.delete('room');
  window.history.replaceState(null, '', url);
}

// ── Following the match ──────────────────────────────────────────
/** Shows `state` straight away, dropping any animation still running. */
function snapTo(state: MatchState, at: number): void {
  replayRun += 1;
  replaying = false;
  requested = false;
  queue = [];
  match = state;
  seq = at;
  stage.cancel();
  stage.setMatch(state);
  render();
  if (state.over) showResult();
  else if (!result.hidden || !setup.hidden) show('game');
}

async function replay(): Promise<void> {
  if (replaying) return;
  replaying = true;
  const run = replayRun;
  while (queue.length > 0 && match) {
    const next = queue.shift()!;
    requested = false;
    const roller = match.players[match.current];
    if (next.event.auto) {
      toast(isYou(roller.id) ? 'You were away, so the die was rolled for you' : `Rolling for ${roller.name}, who is away`);
    }
    render();
    // The board shows the squares as they were until the token has actually moved.
    const shown = match;
    const moved = structuredClone(match);
    const outcome = applyRoll(moved, next.event.value);
    const text = describe(outcome);
    const landsAt = TIMING.dice + (outcome.via || outcome.won ? (outcome.landed - outcome.from) * TIMING.hop : 0);
    if (text) window.setTimeout(() => run === replayRun && toast(text), landsAt);
    await stage.playRoll(outcome, shown);
    if (run !== replayRun) return;
    match = moved;
    seq = next.seq;
    render();
  }
  replaying = false;
  render();
  if (match?.over) showResult();
}

const handlers: Handlers = {
  onInfo(next) {
    const before = info;
    info = next;
    if (before?.code && next.code === before.code) {
      const joined = next.seats.find((s) => !before.seats.some((b) => b.name === s.name));
      const left = before.seats.find((s) => !next.seats.some((b) => b.name === s.name));
      if (joined) toast(`${joined.name} joined`);
      if (left) toast(`${left.name} left`);
    }
    if (next.code && !match && !next.playing) show('lobby');
    else renderLobby();
    render();
  },
  onState(state, at, fresh) {
    const latest = queue.length > 0 ? queue[queue.length - 1].seq : seq;
    if (!fresh && match && at === latest) {
      // Nothing was missed while reconnecting, but a request may have been lost.
      requested = false;
      render();
      return;
    }
    snapTo(state, at);
    if (fresh) {
      show('game');
      const first = state.players[state.current];
      toast(isYou(first.id) ? 'You go first' : `${first.name} goes first`);
    }
    setTabTitle(state);
  },
  onRoll(event, after, at) {
    queue.push({ event, after, seq: at });
    setTabTitle(after);
    // Nothing animates in a hidden tab, so do not let a long backlog build up.
    if (queue.length > 6) snapTo(after, at);
    else void replay();
  },
  onStatus(message) {
    status = message;
    requested = false;
    render();
    renderLobby();
  },
  onClosed(reason) {
    exit();
    setupNote.textContent = reason;
  },
};

function setTabTitle(state: MatchState): void {
  const yours = Boolean(info?.code) && !state.over && isMine(state.players[state.current].id);
  document.title = yours ? `🎲 Your turn! ${PAGE_TITLE}` : PAGE_TITLE;
}

document.addEventListener('visibilitychange', () => {
  const last = queue[queue.length - 1];
  if (!document.hidden && queue.length > 2) snapTo(last.after, last.seq);
});

function requestRoll(): void {
  if (!canRoll()) return;
  unlockAudio();
  requested = true;
  render();
  session?.roll(seq);
}

// ── Starting and leaving ─────────────────────────────────────────
function startLocal(): void {
  const first = mode === 'bots' ? SEAT_ORDER.indexOf(character) : 0;
  const seats = Array.from({ length: playerCount }, (_, i) => {
    const id = SEAT_ORDER[(first + i) % SEAT_ORDER.length];
    return { id, name: CHARACTERS[id].name, bot: mode === 'bots' && i > 0 };
  });
  session = localSession(seats, handlers);
  session.start();
}

async function startOnline(returning = false): Promise<void> {
  if (startBtn.disabled) return;
  const code = codeInput.value;
  if (code && !isValidCode(code)) {
    setupNote.textContent = 'Room codes have 6 letters or numbers.';
    return;
  }
  const name = cleanName(nameInput.value);
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // storage unavailable
  }
  const saved = returning ? savedHostRoom(code) : null;
  startBtn.disabled = true;
  setupNote.textContent = code ? 'Joining the room…' : 'Creating a room…';
  try {
    session = code && !saved ? await joinRoom(code, name, handlers) : await hostRoom(name, handlers, saved ?? undefined);
    setupNote.textContent = '';
    if (info?.code) setRoomInUrl(info.code);
    else setRoomInUrl(code || null);
  } catch (e) {
    setupNote.textContent = e instanceof Error ? e.message : 'Could not connect. Please try again.';
  } finally {
    startBtn.disabled = false;
  }
}

function exit(): void {
  session?.leave();
  session = null;
  info = null;
  status = null;
  match = null;
  queue = [];
  replaying = false;
  requested = false;
  replayRun += 1;
  stage.cancel();
  stage.setRollable(false);
  stage.highlight(null);
  document.title = PAGE_TITLE;
  codeInput.value = '';
  setRoomInUrl(null);
  renderSetup();
  showDemo();
  show('setup');
}

/** A game part-way through, as a backdrop for the menu. */
function showDemo(): void {
  const demo = newMatch(SEAT_ORDER.map((id) => ({ id, name: '', bot: true })));
  [38, 84, 12, 66].forEach((square, i) => (demo.players[i].square = square));
  stage.setMatch(demo);
}

// ── Setup screen ─────────────────────────────────────────────────
const modeButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-mode]')];

function renderSetup(): void {
  for (const b of modeButtons) b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
  $('local-options').hidden = mode === 'online';
  $('online-options').hidden = mode !== 'online';
  $('character-options').hidden = mode !== 'bots';
  startBtn.textContent = mode !== 'online' ? 'Start game' : codeInput.value ? 'Join room' : 'Create room';

  $('count').replaceChildren(
    ...[2, 3, 4].map((n) => {
      const b = element('button', '', String(n)) as HTMLButtonElement;
      b.type = 'button';
      b.setAttribute('aria-pressed', String(n === playerCount));
      b.setAttribute('aria-label', `${n} players`);
      b.addEventListener('click', () => {
        playerCount = n;
        choose('count', n - 2);
      });
      return b;
    }),
  );
  $('characters').replaceChildren(
    ...SEAT_ORDER.map((id, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.style.setProperty('--seat', CHARACTERS[id].css);
      b.setAttribute('aria-pressed', String(id === character));
      b.append(element('span', 'emoji', CHARACTERS[id].emoji), element('span', '', CHARACTERS[id].name));
      b.addEventListener('click', () => {
        character = id;
        choose('characters', i);
      });
      return b;
    }),
  );
}

/** Redraws after a choice and keeps keyboard focus on the chosen button. */
function choose(group: string, index: number): void {
  unlockAudio();
  sfx.click();
  renderSetup();
  ($(group).children[index] as HTMLElement).focus();
}

for (const b of modeButtons) {
  b.addEventListener('click', () => {
    unlockAudio();
    sfx.click();
    mode = b.dataset.mode as Mode;
    setupNote.textContent = '';
    renderSetup();
  });
}
$('setup-form').addEventListener('submit', (e) => {
  e.preventDefault();
  unlockAudio();
  sfx.click();
  if (mode === 'online') void startOnline();
  else startLocal();
});
codeInput.addEventListener('input', () => {
  codeInput.value = normalizeCode(codeInput.value);
  setupNote.textContent = '';
  renderSetup();
});

// ── Buttons and keys ─────────────────────────────────────────────
rollBtn.addEventListener('click', requestRoll);
stage.onDieClick = requestRoll;
window.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' && e.code !== 'Enter') return;
  if (hud.hidden || !lobby.hidden || !result.hidden) return;
  if (e.target instanceof HTMLButtonElement && e.target !== rollBtn) return;
  e.preventDefault();
  if (!e.repeat) requestRoll();
});

let view: View = 'angled';
$('view-btn').addEventListener('click', () => {
  view = view === 'angled' ? 'top' : 'angled';
  $('view-btn').textContent = view === 'angled' ? 'Top view' : 'Angled view';
  stage.setView(view);
});
const renderMute = (): void => void ($('mute-btn').textContent = isMuted() ? 'Unmute' : 'Mute');
$('mute-btn').addEventListener('click', () => {
  setMuted(!isMuted());
  unlockAudio();
  sfx.click();
  renderMute();
});
const openMenu = (): void => {
  sfx.click();
  if (info?.code) show('lobby');
  else exit();
};
$('menu-btn').addEventListener('click', openMenu);
$('result-menu-btn').addEventListener('click', openMenu);
$('again-btn').addEventListener('click', () => {
  sfx.click();
  if (info?.code && !canStart()) show('lobby');
  else session?.start();
});
lobbyStartBtn.addEventListener('click', () => {
  unlockAudio();
  sfx.click();
  if (info?.playing) show('game');
  else session?.start();
});
$('lobby-leave-btn').addEventListener('click', () => {
  sfx.click();
  exit();
});
botsCheck.addEventListener('change', () => session?.setFillBots(botsCheck.checked));
inviteLink.addEventListener('focus', () => inviteLink.select());
if (typeof navigator.share === 'function') inviteBtn.textContent = 'Share link';
inviteBtn.addEventListener('click', async () => {
  sfx.click();
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share({ title: 'Saanp Seedhi 3D', text: 'Play snakes and ladders with me!', url: inviteLink.value });
      return;
    }
    await navigator.clipboard.writeText(inviteLink.value);
    inviteBtn.textContent = 'Copied';
    window.setTimeout(() => (inviteBtn.textContent = 'Copy link'), 1600);
  } catch {
    inviteLink.focus(); // selects the link so it can be copied by hand
  }
});

// ── First screen ─────────────────────────────────────────────────
try {
  nameInput.value = localStorage.getItem(NAME_KEY) ?? '';
} catch {
  // storage unavailable
}
renderMute();
showDemo();
const invitedTo = normalizeCode(new URLSearchParams(window.location.search).get('room') ?? '');
if (isValidCode(invitedTo)) {
  mode = 'online';
  codeInput.value = invitedTo;
  renderSetup();
  if (savedHostRoom(invitedTo) || hasSeat(invitedTo)) {
    void startOnline(true);
  } else {
    setupNote.textContent = 'You have been invited! Enter your name to join.';
    nameInput.focus();
  }
} else {
  renderSetup();
}
