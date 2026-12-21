// Usage: node vendor/zxing-js-library/build.mjs <folder of the fork, on the branch node-lean>
// Makes vendor/zxing-js-library/zxing-node.mjs from src/node/index.ts of the fork https://github.com/jeremygachet/zxing-js-library,
// and copies its LICENSE and NOTICE. The fork needs its packages (npm ci in its folder: the bundler is the one of this project).
// The script prints the commit, which UPSTREAM.md must name. It refuses a fork with uncommitted changes.
import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const [source] = process.argv.slice(2);
if (!source) throw new Error('Give the folder of the fork.');
const fork = resolve(source);
const here = dirname(fileURLToPath(import.meta.url));
const git = (...args) => execFileSync('git', ['-C', fork, ...args], { encoding: 'utf8' }).trim();

if (git('status', '--porcelain')) throw new Error('The fork has changes that are not committed. Commit them first: the vendored file must be one commit of the fork.');
const [commit, branch, origin] = [git('rev-parse', 'HEAD'), git('rev-parse', '--abbrev-ref', 'HEAD'), git('remote', 'get-url', 'origin')];
const { version } = JSON.parse(readFileSync(join(fork, 'package.json'), 'utf8'));
const out = join(here, 'zxing-node.mjs');

const { metafile } = await build({
  absWorkingDir: fork,
  entryPoints: ['src/node/index.ts'],
  outfile: out,
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node24',
  minify: true,
  legalComments: 'none',
  metafile: true,
  // The readers say "not found" by throwing, thousands of times for one image: the exception of this module has no stack trace work.
  alias: { 'ts-custom-error': './src/node/customError.ts' },
  banner: { js: `/*! zxing-js-library node-lean, fork of @zxing/library ${version}, commit ${commit.slice(0, 12)}. Apache-2.0, see LICENSE and NOTICE. */` },
  logLevel: 'warning'
});
// The parts that the Node build leaves out must not be inside.
const left = Object.keys(metafile.inputs).filter((file) => /(^|\/)(qrcode|microqr|maxicode|rss|browser|test)(\/|\.ts$)|text-encoding|ts-custom-error/i.test(file));
if (left.length) throw new Error(`The module holds what the Node build leaves out:\n${left.join('\n')}`);
for (const file of ['LICENSE', 'NOTICE']) copyFileSync(join(fork, file), join(here, file));

console.log(`${out}: ${statSync(out).size} bytes, ${Object.keys(metafile.inputs).length} files`);
console.log(`Put in UPSTREAM.md: ${origin}, branch ${branch}, commit ${commit}, @zxing/library ${version}.`);
