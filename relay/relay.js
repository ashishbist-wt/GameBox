// Message relay for online rooms. It passes messages between one host and its guests and knows
// nothing about the games; each game has its own endpoint in api/ so room codes never mix. Redis carries them, because players in one room can be connected
// to different function instances.
//
// ?room=CODE&role=host&id=ID&token=SECRET   may send {to, d} to one guest or {all: true, d} to everyone
// ?room=CODE&role=guest&id=ID               may send {d} to the host, which receives {from, d}
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import Redis from 'ioredis';
import { WebSocketServer } from 'ws';

const ROOM_TTL_S = 6 * 60 * 60;
// Functions are stopped after 300 s, so close a little earlier and let the browser reconnect.
const ROTATE_MS = 280_000;
const MAX_MESSAGES_PER_10S = 200;

export const CLOSE = { rotate: 4000, bad: 4400, noRoom: 4404, taken: 4409, replaced: 4410 };

// ── Bus ──────────────────────────────────────────────────────────
const listeners = new Map(); // channel -> Set of callbacks on this instance

function deliver(channel, text) {
  for (const fn of listeners.get(channel) ?? []) fn(text);
}

function memoryBus() {
  const keys = new Map();
  return {
    publish: async (channel, text) => void setImmediate(deliver, channel, text),
    subscribe: async () => {},
    unsubscribe: async () => {},
    claim: async (key, token) => {
      if (!keys.has(key)) keys.set(key, token);
      return keys.get(key) === token;
    },
    exists: async (key) => keys.has(key),
    release: async (key) => void keys.delete(key),
  };
}

function redisBus(url) {
  const pub = new Redis(url);
  const sub = new Redis(url);
  for (const client of [pub, sub]) client.on('error', (e) => console.error('redis:', e.message));
  sub.on('message', deliver);
  return {
    publish: (channel, text) => pub.publish(channel, text),
    subscribe: (channel) => sub.subscribe(channel),
    unsubscribe: (channel) => sub.unsubscribe(channel),
    claim: async (key, token) => {
      if ((await pub.set(key, token, 'EX', ROOM_TTL_S, 'NX')) === 'OK') return true;
      if ((await pub.get(key)) !== token) return false;
      await pub.expire(key, ROOM_TTL_S);
      return true;
    },
    exists: async (key) => (await pub.exists(key)) === 1,
    release: (key) => pub.del(key),
  };
}

let bus = null;
function getBus() {
  if (bus) return bus;
  const url = process.env.REDIS_URL || process.env.KV_URL;
  // One process serves everyone locally, so memory is enough there. On Vercel it would not be.
  if (!url && process.env.VERCEL) throw new Error('REDIS_URL is not set');
  bus = url ? redisBus(url) : memoryBus();
  return bus;
}

async function listen(channel, fn) {
  let set = listeners.get(channel);
  if (!set) listeners.set(channel, (set = new Set()));
  set.add(fn);
  await getBus().subscribe(channel);
}

function unlisten(channel, fn) {
  const set = listeners.get(channel);
  if (!set?.delete(fn) || set.size > 0) return;
  listeners.delete(channel);
  getBus().unsubscribe(channel).catch(() => {});
}

// ── Connections ──────────────────────────────────────────────────
export function createRelay(game) {
  const server = http.createServer((_req, res) => {
    res.writeHead(426, { 'content-type': 'text/plain' });
    res.end('WebSocket connections only');
  });

  const wss = new WebSocketServer({
    server,
    maxPayload: 16 * 1024,
    // Only pages on this same site may use the relay.
    verifyClient: ({ origin, req }) => {
      try {
        return new URL(origin).host === (req.headers['x-forwarded-host'] ?? req.headers.host);
      } catch {
        return false;
      }
    },
  });

  wss.on('connection', (ws, req) => {
    const query = new URL(req.url, 'http://relay').searchParams;
    const room = query.get('room') ?? '';
    const role = query.get('role');
    const id = query.get('id') ?? '';
    const token = query.get('token') ?? '';
    const isHost = role === 'host';
    const valid =
      /^[A-Z2-9]{6}$/.test(room) &&
      /^[A-Z2-9]{20}$/.test(id) &&
      (isHost ? /^[A-Z2-9]{20}$/.test(token) : role === 'guest');
    if (!valid) return ws.close(CLOSE.bad);

    const hostKey = `${game}:${room}:host`;
    const toHost = `${game}:${room}:h`;
    const toAll = `${game}:${room}:all`;
    const toGuest = (guest) => `${game}:${room}:g:${guest}`;
    const channels = isHost ? [toHost] : [toGuest(id), toAll];
    const me = randomUUID();
    let ready = false;
    let recent = 0;

    const forward = (text) => {
      if (isHost && text.startsWith('{"host":')) {
        // Another connection took over as host: this one is a leftover, or an older tab.
        if (JSON.parse(text).host !== me) ws.close(CLOSE.replaced);
        return;
      }
      if (ws.readyState === ws.OPEN) ws.send(text);
    };
    const fail = (e) => {
      console.error('relay:', e.message);
      ws.close(1011);
    };

    const rotate = setTimeout(() => ws.close(CLOSE.rotate), ROTATE_MS);
    const refill = setInterval(() => (recent = 0), 10_000);
    ws.on('error', () => {});
    ws.on('close', () => {
      clearTimeout(rotate);
      clearInterval(refill);
      for (const channel of channels) unlisten(channel, forward);
    });

    ws.on('message', (data) => {
      if (!ready) return;
      if (++recent > MAX_MESSAGES_PER_10S) return ws.close(CLOSE.bad);
      let msg;
      try {
        msg = JSON.parse(data.toString());
      } catch {
        return ws.close(CLOSE.bad);
      }
      if (!msg || typeof msg !== 'object') return ws.close(CLOSE.bad);
      const { publish, release } = getBus();
      if (!isHost) publish(toHost, JSON.stringify({ from: id, d: msg.d })).catch(fail);
      else if (msg.end === true) release(hostKey).catch(fail);
      else if (msg.all === true) publish(toAll, JSON.stringify({ d: msg.d })).catch(fail);
      else if (/^[A-Z2-9]{20}$/.test(msg.to)) publish(toGuest(msg.to), JSON.stringify({ d: msg.d })).catch(fail);
    });

    (async () => {
      if (isHost && !(await getBus().claim(hostKey, token))) return ws.close(CLOSE.taken);
      if (!isHost && !(await getBus().exists(hostKey))) return ws.close(CLOSE.noRoom);
      if (ws.readyState !== ws.OPEN) return;
      await Promise.all(channels.map((channel) => listen(channel, forward)));
      if (ws.readyState !== ws.OPEN) {
        for (const channel of channels) unlisten(channel, forward);
        return;
      }
      if (isHost) await getBus().publish(toHost, JSON.stringify({ host: me }));
      ready = true;
      ws.send('{"ready":true}');
    })().catch(fail);
  });

  return server;
}
