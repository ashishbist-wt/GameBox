// Builds the hub and every game under games/ into one static site in dist/.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const out = resolve('dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

for (const file of ['index.html', 'styles.css', 'app.js']) {
  cpSync(file, join(out, file));
}

for (const name of readdirSync('games')) {
  const dir = join('games', name);
  if (!existsSync(join(dir, 'package.json'))) continue;

  console.log(`\n== ${name}`);
  const run = (cmd) => execSync(cmd, { cwd: dir, stdio: 'inherit' });
  run('npm ci --include=dev');
  run(`npm run build -- --outDir "${join(out, 'games', name)}" --emptyOutDir`);
}
