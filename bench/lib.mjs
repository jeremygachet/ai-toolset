import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';

/** Minified size, in KB, of what a program really loads for this import line, with the same settings as the skill. */
export async function weigh(code) {
  const { outputFiles } = await build({ stdin: { contents: code, resolveDir: import.meta.dirname }, bundle: true, write: false, platform: 'node', format: 'esm', minifySyntax: true, minifyWhitespace: true, logLevel: 'error' });
  const [{ contents }] = outputFiles;
  return { kb: Math.round(contents.length / 102.4) / 10, gzipKb: Math.round(gzipSync(contents).length / 102.4) / 10 };
}

const median = (values) => values.toSorted((a, b) => a - b)[values.length >> 1];

/** Median time in ms of a warm call. */
export async function warm(run, times = 15) {
  const spent = [];
  for (let i = 0; i < times + 2; i++) {
    const start = performance.now();
    await run();
    if (i > 1) spent.push(performance.now() - start);
  }
  return Math.round(median(spent) * 1000) / 1000;
}

/** Median time in ms of the whole of `code` (load and first use) in a new process: what one call of a tool pays. */
export function cold(code, times = 9) {
  const spent = [];
  for (let i = 0; i < times; i++) {
    const { stdout, stderr } = spawnSync(process.execPath, ['--input-type=module', '-e', `const start = performance.now();\n${code}\nprocess.stdout.write('\\n@' + (performance.now() - start));`], { cwd: import.meta.dirname, encoding: 'utf8' });
    const at = stdout.lastIndexOf('\n@');
    if (at < 0) throw new Error(stderr.slice(0, 500));
    spent.push(Number(stdout.slice(at + 2)));
  }
  return Math.round(median(spent) * 10) / 10;
}

/** The same random numbers at each run, so that a difference can be found again. */
export function random(seed) {
  return (max) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % max;
  };
}
