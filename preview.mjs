// Serves the built site and the online-play relay locally, the way Vercel does.
import { createReadStream, existsSync, statSync } from 'node:fs';
import http from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import ludo from './api/ludo.js';
import snakes from './api/snakes.js';

const relays = { '/api/ludo/': ludo, '/api/snakes/': snakes };
const root = resolve('dist');
const port = Number(process.env.PORT) || 4173;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.glb': 'model/gltf-binary',
};

const server = http.createServer((req, res) => {
  let path;
  try {
    path = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://local').pathname)));
  } catch {
    return res.writeHead(400).end();
  }
  if (path !== root && !path.startsWith(root + sep)) return res.writeHead(403).end();
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
  if (!existsSync(path)) return res.writeHead(404).end('Not found');
  res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
  createReadStream(path).pipe(res);
});
server.on('upgrade', (req, socket, head) => {
  const relay = relays[req.url.split('?')[0]];
  if (relay) relay.emit('upgrade', req, socket, head);
  else socket.destroy();
});
server.listen(port, '127.0.0.1', () => console.log(`TimePass Box: http://127.0.0.1:${port}/`));
