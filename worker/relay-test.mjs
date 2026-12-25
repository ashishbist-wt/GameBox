// Checks the online-room relay from the outside. Start the site locally, then:
//   npm run test:relay                             (npm run dev:cf, port 8787)
//   npm run test:relay -- http://127.0.0.1:4173    (npm run preview, the Vercel version)
// Add --sleep to also check that an idle room wakes up again (20 s).
import assert from 'node:assert/strict';
import WebSocket from 'ws';

const site = new URL(process.argv.slice(2).find((arg) => !arg.startsWith('--')) ?? 'http://127.0.0.1:8787');
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const random = (n) => Array.from({ length: n }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function open(params, { game = 'ludo', origin = site.origin } = {}) {
  const url = new URL(`/api/${game}/?${new URLSearchParams(params)}`, site);
  url.protocol = site.protocol === 'https:' ? 'wss:' : 'ws:';
  // Like a browser, don't wait long for the server to hang up once both sides have said goodbye.
  const ws = new WebSocket(url, { origin, closeTimeout: 2000 });
  const inbox = [];
  const wake = new Set();
  const changed = () => wake.forEach((fn) => fn());
  const c = { ws, inbox, code: null, status: null };
  ws.on('message', (m) => (inbox.push(JSON.parse(m.toString())), changed()));
  ws.on('close', (code) => ((c.code = code), changed()));
  ws.on('unexpected-response', (_req, res) => ((c.status = res.statusCode), ws.terminate(), changed()));
  ws.on('error', () => {});
  const until = (test, what) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`timed out waiting for ${what}`)), 5000);
      const check = () => {
        const value = test();
        if (value === undefined) return;
        clearTimeout(timer);
        wake.delete(check);
        resolve(value);
      };
      wake.add(check);
      check();
    });
  c.next = () => until(() => inbox.shift(), 'a message');
  c.closed = () => until(() => c.code ?? undefined, 'a close');
  c.refused = () => until(() => c.status ?? undefined, 'a refusal');
  c.send = (msg) => ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
  c.ready = async () => (assert.deepEqual(await c.next(), { ready: true }), c);
  return c;
}

const host = (room, token, o) => open({ room, role: 'host', id: random(20), token }, o);
const guest = (room, id = random(20), o) => open({ room, role: 'guest', id }, o);
async function newRoom() {
  const room = random(6);
  const token = random(20);
  return { room, token, h: await host(room, token).ready() };
}

const tests = {
  async 'messages reach only the right players'() {
    const { room, h } = await newRoom();
    const [a, b] = [random(20), random(20)];
    const [ga, gb] = await Promise.all([guest(room, a).ready(), guest(room, b).ready()]);
    ga.send({ d: { hi: 1 } });
    assert.deepEqual(await h.next(), { from: a, d: { hi: 1 } });
    h.send({ to: b, d: 'only b' });
    h.send({ all: true, d: 'both' });
    assert.deepEqual(await ga.next(), { d: 'both' });
    assert.deepEqual(await gb.next(), { d: 'only b' });
    assert.deepEqual(await gb.next(), { d: 'both' });
    assert.equal(h.inbox.length, 0);
  },
  async 'messages keep their order'() {
    const { room, h } = await newRoom();
    const g = await guest(room).ready();
    for (let i = 0; i < 100; i++) h.send({ all: true, d: i });
    for (let i = 0; i < 100; i++) assert.deepEqual(await g.next(), { d: i });
  },
  async 'a guest cannot send as the host'() {
    const { room, h } = await newRoom();
    const [a, b] = await Promise.all([guest(room).ready(), guest(room).ready()]);
    a.send({ all: true, d: 'fake' });
    a.send({ end: true });
    await h.next();
    await h.next();
    await wait(200);
    assert.equal(b.inbox.length, 0);
    await guest(room).ready();
  },
  async 'the same code in the two games is two rooms'() {
    const { room } = await newRoom();
    assert.equal(await guest(room, undefined, { game: 'snakes' }).closed(), 4404);
    await host(room, random(20), { game: 'snakes' }).ready();
  },
  async 'unknown rooms and taken codes are refused'() {
    assert.equal(await guest(random(6)).closed(), 4404);
    const { room } = await newRoom();
    assert.equal(await host(room, random(20)).closed(), 4409);
  },
  async 'a returning host replaces its old connection'() {
    const { room, token, h } = await newRoom();
    const g = await guest(room).ready();
    const again = await host(room, token).ready();
    assert.equal(await h.closed(), 4410);
    g.send({ d: 'still here' });
    assert.equal((await again.next()).d, 'still here');
  },
  async 'the room waits for a host that dropped out'() {
    const { room, token, h } = await newRoom();
    const g = await guest(room).ready();
    h.ws.terminate();
    await wait(300);
    const late = await guest(room).ready();
    const again = await host(room, token).ready();
    again.send({ all: true, d: 'back' });
    assert.deepEqual(await g.next(), { d: 'back' });
    assert.deepEqual(await late.next(), { d: 'back' });
  },
  async 'ending a room frees its code'() {
    const { room, h } = await newRoom();
    h.send({ end: true });
    h.ws.close();
    await h.closed();
    await wait(300);
    assert.equal(await guest(room).closed(), 4404);
    await host(room, random(20)).ready();
  },
  async 'bad requests are refused'() {
    const id = random(20);
    const bad = [
      { room: 'abc', role: 'guest', id },
      { room: random(6), role: 'guest', id: 'x' },
      { room: random(6), role: 'admin', id },
      { room: random(6), role: 'host', id },
    ];
    for (const code of await Promise.all(bad.map((p) => open(p).closed()))) assert.equal(code, 4400);
    assert.ok((await guest(random(6), id, { origin: 'https://example.com' }).refused()) >= 400);
  },
  async 'broken, oversized and flooding senders are cut off'() {
    const { room } = await newRoom();
    const [a, b, c] = await Promise.all([1, 2, 3].map(() => guest(room).ready()));
    a.send('not json');
    b.send({ d: 'x'.repeat(17 * 1024) });
    for (let i = 0; i < 201; i++) c.send({ d: i });
    assert.deepEqual(await Promise.all([a.closed(), b.closed(), c.closed()]), [4400, 1009, 4400]);
  },
};

if (process.argv.includes('--sleep')) {
  tests['a room survives going to sleep'] = async () => {
    const { room, h } = await newRoom();
    const id = random(20);
    const g = await guest(room, id).ready();
    await wait(20_000);
    g.send({ d: 'awake?' });
    assert.deepEqual(await h.next(), { from: id, d: 'awake?' });
    h.send({ to: id, d: 'yes' });
    assert.deepEqual(await g.next(), { d: 'yes' });
  };
}

const results = await Promise.all(
  Object.entries(tests).map(async ([name, run]) => {
    try {
      await run();
      console.log(`ok    ${name}`);
      return true;
    } catch (e) {
      console.log(`FAIL  ${name}\n      ${e.message.replaceAll('\n', '\n      ')}`);
      return false;
    }
  }),
);
const failed = results.filter((ok) => !ok).length;
console.log(failed ? `${failed} of ${results.length} failed` : `all ${results.length} passed`);
process.exit(failed ? 1 : 0);
