// Builds the hub and every game under games/ into one static site in dist/.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const out = resolve('dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const icons = ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'site.webmanifest'];
for (const file of ['index.html', 'styles.css', 'app.js', ...icons]) {
  cpSync(file, join(out, file));
}

for (const name of readdirSync('games')) {
  const dir = join('games', name);
  if (!existsSync(join(dir, 'package.json'))) continue;

  console.log(`\n== ${name}`);
  const run = (cmd) => execSync(cmd, { cwd: dir, stdio: 'inherit' });
  run('npm ci --include=dev');
  run(`npm run build -- --outDir "${join(out, 'games', name)}" --emptyOutDir`);

  // Every game gets the site's tab and home-screen icons, replacing any of its own.
  const page = join(out, 'games', name, 'index.html');
  const tags =
    '<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/favicon.svg" type="image/svg+xml">' +
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">';
  const html = readFileSync(page, 'utf8').replace(/<link rel="icon"[^>]*>\s*/g, '');
  writeFileSync(page, html.replace('</head>', `${tags}</head>`));
}
