// Builds the hub and every game under games/ into one static site in dist/.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SITE = 'https://timepassbox.com';
const out = resolve('dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const icons = ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'site.webmanifest'];
for (const file of ['index.html', '404.html', 'privacy', 'styles.css', 'app.js', 'robots.txt', 'og', ...icons]) {
  cpSync(file, join(out, file), { recursive: true });
}

const siteScript = `<script>\n${readFileSync('site.js', 'utf8')}</script>`;
const iconTags =
  '<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/favicon.svg" type="image/svg+xml">' +
  '<link rel="apple-touch-icon" href="/apple-touch-icon.png">';

/** Adds the shared script and, from the page's own title and description, its link preview. */
function finishPage(file, path, image, extraTags = '') {
  let html = readFileSync(file, 'utf8');
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1].trim();
  const description = html.match(/<meta\s+name="description"\s+content="([^"]+)"/)?.[1];
  if (!title || !description) throw new Error(`${path} needs a <title> and a <meta name="description">`);
  if (!existsSync(image)) throw new Error(`${path} needs a preview image: ${image} (see design/og/make.mjs)`);
  const url = SITE + path;
  const tags = [
    `<link rel="canonical" href="${url}">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="TimePass Box">',
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${SITE}/${image}">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta name="twitter:card" content="summary_large_image">',
    extraTags,
  ].join('');
  // Replacements are functions so that a "$" in the text is not treated as a pattern.
  html = html.replace(/<meta charset="[^"]+"\s*\/?>/i, (charset) => `${charset}\n${siteScript}`);
  writeFileSync(file, html.replace('</head>', () => `${tags}</head>`));
}

const paths = ['/', '/privacy/'];
finishPage(join(out, 'index.html'), '/', 'og/site.jpg');
finishPage(join(out, 'privacy', 'index.html'), '/privacy/', 'og/site.jpg');

for (const name of readdirSync('games')) {
  const dir = join('games', name);
  if (!existsSync(join(dir, 'package.json'))) continue;

  console.log(`\n== ${name}`);
  const run = (cmd) => execSync(cmd, { cwd: dir, stdio: 'inherit' });
  run('npm ci --include=dev');
  run(`npm run build -- --outDir "${join(out, 'games', name)}" --emptyOutDir`);

  // Every game gets the site's tab and home-screen icons, replacing any of its own.
  const page = join(out, 'games', name, 'index.html');
  writeFileSync(page, readFileSync(page, 'utf8').replace(/<link rel="icon"[^>]*>\s*/g, ''));
  finishPage(page, `/games/${name}/`, `og/${name}.jpg`, iconTags);
  paths.push(`/games/${name}/`);
}

writeFileSync(
  join(out, 'sitemap.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    paths.map((path) => `  <url><loc>${SITE}${path}</loc></url>\n`).join('') +
    '</urlset>\n',
);
