// TimePass Box on Cloudflare. The built site in dist/ is served as static files without running this
// code; only addresses that match no file reach it, which is how online rooms and crash reports get here.
//
// Each online room is one Durable Object: a small server that all of the room's players connect to.
// It passes messages between one host and its guests and knows nothing about the games.
//
// /api/<game>/?room=CODE&role=host&id=ID&token=SECRET   may send {to, d} to one guest or {all: true, d} to everyone
// /api/<game>/?room=CODE&role=guest&id=ID               may send {d} to the host, which receives {from, d}
import { DurableObject } from 'cloudflare:workers';

const GAMES = ['ludo', 'snakes'];
const ROOM_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_REPORT = 2048;
const MAX_MESSAGE = 16 * 1024;
const MAX_MESSAGES_PER_10S = 200;

// Shared with FATAL_CLOSE in the games. The browser reconnects after any other code.
const CLOSE = { bad: 4400, noRoom: 4404, taken: 4409, replaced: 4410 };

const ID = /^[A-Z2-9]{20}$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/error/') return logCrash(request, url);
    const game = GAMES.find((name) => url.pathname === `/api/${name}/` || url.pathname === `/api/${name}`);
    if (!game) return new Response('Not found', { status: 404 });
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('WebSocket connections only', { status: 426, headers: { Upgrade: 'websocket' } });
    }
    // Only pages on this same site may use the relay.
    if (!sameSite(request.headers.get('Origin'), url)) return new Response('Forbidden', { status: 403 });

    const query = url.searchParams;
    const room = query.get('room') ?? '';
    const role = query.get('role');
    const valid =
      /^[A-Z2-9]{6}$/.test(room) &&
      ID.test(query.get('id') ?? '') &&
      (role === 'host' ? ID.test(query.get('token') ?? '') : role === 'guest');
    if (!valid) return refuse(CLOSE.bad);

    return env.ROOMS.getByName(`${game}:${room}`).fetch(request);
  },
};

/** Writes a crash report from site.js to the Worker's log (dashboard: Workers > timepassbox > Logs). */
async function logCrash(request, url) {
  if (request.method !== 'POST') return new Response('POST only', { status: 405, headers: { Allow: 'POST' } });
  if (!sameSite(request.headers.get('Origin'), url)) return new Response('Forbidden', { status: 403 });
  if (!(Number(request.headers.get('Content-Length')) <= MAX_REPORT)) return new Response('Too large', { status: 413 });
  let report;
  try {
    report = JSON.parse(await request.text());
  } catch {
    return new Response('Bad report', { status: 400 });
  }
  const text = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');
  console.error({
    crash: text(report?.message, 300),
    page: text(report?.page, 100),
    where: text(report?.where, 600),
    browser: text(request.headers.get('User-Agent'), 200),
  });
  return new Response(null, { status: 204 });
}

function sameSite(origin, url) {
  try {
    return new URL(origin).host === url.host;
  } catch {
    return false;
  }
}

/** Browsers can read a close code but not a failed upgrade, so connect first and then close. */
function refuse(code) {
  const { 0: client, 1: server } = new WebSocketPair();
  server.accept();
  server.close(code);
  return new Response(null, { status: 101, webSocket: client });
}

export class Room extends DurableObject {
  // The room sleeps between messages and forgets its fields, so everything it needs is kept in
  // storage (the host's token) or attached to each connection.
  async fetch(request) {
    const query = new URL(request.url).searchParams;
    const id = query.get('id');
    const isHost = query.get('role') === 'host';
    const owner = this.ctx.storage.kv.get('host');

    if (isHost) {
      const token = query.get('token');
      if (owner && owner !== token) return refuse(CLOSE.taken);
      if (!owner) this.ctx.storage.kv.put('host', token);
      await this.keepRoom();
      // Any earlier host connection is a leftover, or an older tab.
      for (const old of this.ctx.getWebSockets('host')) old.close(CLOSE.replaced);
    } else if (!owner) {
      return refuse(CLOSE.noRoom);
    }

    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, isHost ? ['host'] : ['guest', `guest:${id}`]);
    server.serializeAttachment({ id, isHost, since: Date.now(), count: 0 });
    server.send('{"ready":true}');
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, data) {
    if (ws.readyState !== WebSocket.OPEN) return;
    if (typeof data !== 'string') return ws.close(CLOSE.bad);
    if (data.length > MAX_MESSAGE) return ws.close(1009);

    const me = ws.deserializeAttachment();
    const now = Date.now();
    if (now - me.since > 10_000) Object.assign(me, { since: now, count: 0 });
    me.count++;
    ws.serializeAttachment(me);
    if (me.count > MAX_MESSAGES_PER_10S) return ws.close(CLOSE.bad);

    let msg;
    try {
      msg = JSON.parse(data);
    } catch {
      return ws.close(CLOSE.bad);
    }
    if (!msg || typeof msg !== 'object') return ws.close(CLOSE.bad);

    if (!me.isHost) this.sendTo('host', { from: me.id, d: msg.d });
    else if (msg.end === true) await this.ctx.storage.deleteAll();
    else if (msg.all === true) this.sendTo('guest', { d: msg.d });
    else if (ID.test(msg.to)) this.sendTo(`guest:${msg.to}`, { d: msg.d });
  }

  async webSocketClose(ws) {
    try {
      ws.close();
    } catch {
      // already closed from this side
    }
    // The host has six hours to come back, counted from when it left.
    if (ws.deserializeAttachment()?.isHost && this.ctx.storage.kv.get('host')) await this.keepRoom();
  }

  async alarm() {
    if (this.ctx.getWebSockets('host').some((ws) => ws.readyState === WebSocket.OPEN)) await this.keepRoom();
    else await this.ctx.storage.deleteAll();
  }

  keepRoom() {
    return this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
  }

  sendTo(tag, msg) {
    const text = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets(tag)) {
      if (ws.readyState === WebSocket.OPEN) ws.send(text);
    }
  }
}
