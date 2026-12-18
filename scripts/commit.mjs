// Usage: node scripts/commit.mjs "<message>" <path> [path...]
// Commits only the given paths. A lock lets several workers share one checkout.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmdirSync } from 'node:fs';

const [message, ...paths] = process.argv.slice(2);
if (!message || paths.length === 0) throw new Error('Give a message and at least one path.');
const lock = '.commit.lock';
for (let tries = 0; ; tries++) {
  try { mkdirSync(lock); break; } catch (error) {
    if (error.code !== 'EEXIST' || tries > 300) throw error;
    await new Promise((done) => setTimeout(done, 200));
  }
}
try {
  const git = (...args) => execFileSync('git', args, { stdio: 'inherit' });
  git('add', '--', ...paths);
  git('commit', '-q', '-m', `${message}\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, '--', ...paths);
} finally {
  rmdirSync(lock);
}
