// Draws the 1200x630 picture that WhatsApp, Facebook and others show for a shared link: one per game
// from its card art in app.js, plus og/site.jpg for the hub. Needs macOS and Google Chrome.
//   node design/og/make.mjs            all pictures
//   node design/og/make.mjs ludo-3d    only the ones named
import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import vm from 'node:vm';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const root = resolve(import.meta.dirname, '../..');
const source = readFileSync(join(root, 'app.js'), 'utf8');
// The catalog is the part of app.js before the code that needs a page.
const GAMES = vm.runInNewContext(`${source.slice(0, source.indexOf('\n];', source.indexOf('const GAMES')) + 3)}\nGAMES`);
const logo = readFileSync(join(root, 'favicon.svg'), 'utf8');

const page = (body) => `<!doctype html><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@700;800&display=swap" rel="stylesheet">
<style>
  * { margin: 0; box-sizing: border-box; }
  body { margin-top: 85px; /* sips crops 630 px from the middle of the 800 px screenshot */ width: 1200px; height: 630px; overflow: hidden; background: #0c0d14; color: #f8fafc; font-family: 'Baloo 2'; position: relative; }
  .art svg { position: absolute; inset: 0; width: 1200px; height: 750px; top: -50px; }
  .shade { position: absolute; inset: 0; background: linear-gradient(transparent 45%, rgba(7, 8, 13, 0.93) 86%); }
  .copy { position: absolute; left: 56px; right: 56px; bottom: 34px; display: flex; align-items: flex-end; justify-content: space-between; }
  h1 { font-size: 92px; line-height: 1; }
  p { font-size: 38px; line-height: 1.2; color: #fbbf24; }
  .brand { display: flex; align-items: center; gap: 14px; font-size: 34px; font-weight: 700; white-space: nowrap; }
  .brand svg { width: 60px; height: 60px; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; padding: 10px; }
  .grid svg { width: 100%; height: auto; border-radius: 14px; display: block; }
</style>${body}`;
const brand = `<div class="brand">${logo}<span>TimePass Box</span></div>`;

const pages = new Map(
  GAMES.map((g) => [
    g.id,
    page(`<div class="art">${g.art}</div><div class="shade"></div>
      <div class="copy"><div><h1>${g.title}</h1><p>${g.subtitle}</p></div>${brand}</div>`),
  ]),
);
pages.set(
  'site',
  page(`<div class="grid">${GAMES.slice(-12).reverse().map((g) => g.art).join('')}</div><div class="shade"></div>
    <div class="copy"><div><h1>TimePass Box</h1><p>Free browser games. No download.</p></div><div class="brand">${logo}</div></div>`),
);

const work = mkdtempSync(join(tmpdir(), 'og-'));
const names = process.argv.length > 2 ? process.argv.slice(2) : [...pages.keys()];
async function draw(name) {
  const html = join(work, `${name}.html`);
  const png = join(work, `${name}.png`);
  writeFileSync(html, pages.get(name));
  await promisify(execFile)(CHROME, [
    '--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1200,800',
    '--virtual-time-budget=8000', `--user-data-dir=${join(work, `profile-${name}`)}`, `--screenshot=${png}`, `file://${html}`,
  ], { timeout: 40_000 });
  execFileSync('sips', ['--cropToHeightWidth', '630', '1200', png], { stdio: 'ignore' });
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', png, '--out', join(root, 'og', `${name}.jpg`)], { stdio: 'ignore' });
  console.log(`og/${name}.jpg`);
}
try {
  for (let i = 0; i < names.length; i += 4) await Promise.all(names.slice(i, i + 4).map(draw));
} finally {
  rmSync(work, { recursive: true, force: true });
}
