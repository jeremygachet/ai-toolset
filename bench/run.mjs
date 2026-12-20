// Runs each comparison in a process of its own, one after the other, and keeps the results in results/.
import { spawnSync } from 'node:child_process'; import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
const only = process.argv.slice(2); mkdirSync(`${import.meta.dirname}/results`, { recursive: true });
for (const file of readdirSync(import.meta.dirname).filter((f) => f.endsWith('.mjs') && !['lib.mjs', 'run.mjs', 'own-check.mjs', 'pkg-facts.mjs'].includes(f) && (!only.length || only.includes(f)))) {
  const start = performance.now();
  const { stdout, stderr, status } = spawnSync(process.execPath, ['--input-type=module', '-e', `const { default: run } = await import('./${file}'); process.stdout.write('\\n@@' + JSON.stringify(await run({ quick: false })));`], { cwd: import.meta.dirname, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 3_600_000 });
  const at = stdout.lastIndexOf('\n@@');
  if (status || at < 0) { console.log(file, 'FAILED', stderr.slice(-1500)); continue; }
  writeFileSync(`${import.meta.dirname}/results/${file.replace('.mjs', '.json')}`, JSON.stringify(JSON.parse(stdout.slice(at + 3)), null, 1));
  console.log(file, 'done in', Math.round((performance.now() - start) / 1000), 's');
}
