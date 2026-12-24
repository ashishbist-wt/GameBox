// Connection to the site's WebSocket relay (relay/relay.js), plus the helpers online rooms need.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I/L
export const CODE_LENGTH = 6;
export const ID_LENGTH = 20;
export const CONNECT_MS = 20000;

// ── Small helpers ────────────────────────────────────────────────
export function randomString(length: number): string {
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

export function readStore(store: () => Storage, key: string): string | null {
  try {
    return store().getItem(key);
  } catch {
    return null;
  }
}

export function writeStore(store: () => Storage, key: string, value: string | null): void {
  try {
    if (value === null) store().removeItem(key);
    else store().setItem(key, value);
  } catch {
    // storage unavailable: only rejoining after a reload is lost
  }
}

export const session = (): Storage => sessionStorage;
export const local = (): Storage => localStorage;

export type Json = Record<string, unknown>;

export function asObject(v: unknown): Json {
  return v && typeof v === 'object' ? (v as Json) : {};
}

export function toInt(v: unknown, min: number, max: number): number {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
}

// ── Relay link ───────────────────────────────────────────────────
// Close codes shared with relay/relay.js. Any other close is temporary, including the routine one
// every few minutes when the server function reaches its time limit.
export const FATAL_CLOSE: Record<number, string> = {
  4400: 'The connection was refused.',
  4404: 'Room not found. Check the code, and that the host still has the game open.',
  4409: 'That room code is taken.',
  4410: 'This room is open in another tab.',
};
export const TAKEN = 4409;

export interface LinkOptions {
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

export interface Link {
  send(msg: Json): void;
  close(): void;
}

export function openLink(o: LinkOptions): Link {
  let ws: WebSocket;
  let ready = false;
  let closed = false;
  let delay = 300;
  let downTimer = 0;

  const connect = (): void => {
    if (closed) return;
    const url = new URL('/api/snakes/', window.location.href);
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
