// Usage: node scripts/build-browser.mjs [new folder]
// Builds the folder dist/browser, or the given one: the same tools for a web page. The skill for Claude (build-skill.mjs) never holds this.
import { existsSync } from 'node:fs';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { nodeShims } from './browser-plugins.mjs';
import { familyBuild, pdfLibFromEs, writeLicences } from './build-parts.mjs';
import { base } from './esbuild-base.mjs';

const root = new URL('../', import.meta.url);
const [folder] = process.argv.slice(2);
if (folder && existsSync(folder)) throw new Error(`${folder} exists already. Give a new folder.`);
const out = folder ? pathToFileURL(resolve(folder) + sep) : new URL('dist/browser/', root);
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const absWorkingDir = fileURLToPath(root);

const meta = new URL('.meta/', out);
await build({ ...base, absWorkingDir, plugins: [pdfLibFromEs], outExtension: { '.js': '.mjs' }, entryPoints: { cards: 'src/cards.ts' }, outdir: fileURLToPath(meta) });
const known = (await import(pathToFileURL(fileURLToPath(new URL('cards.mjs', meta))).href)).catalog();
await rm(meta, { recursive: true, force: true });
await writeFile(new URL('catalog.json', out), JSON.stringify(known));

const { familyEntries, entryPoints } = await familyBuild(known);
const { metafile } = await build({
  absWorkingDir,
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2023',
  logLevel: 'warning',
  splitting: true,
  minify: true,
  outExtension: { '.js': '.mjs' },
  define: { 'process.platform': '"browser"' },
  inject: ['browser/shims/buffer.ts'],
  plugins: [nodeShims, pdfLibFromEs, familyEntries],
  entryPoints: { toolset: 'browser/toolset.ts', worker: 'browser/worker.ts', engine: 'browser/engine.ts', ...entryPoints },
  outdir: fileURLToPath(out),
  metafile: true
});
// The addresses of the pdf.js files start from the folder of the program, so no file of a subfolder may hold one.
for (const file of await readdir(new URL('tools/', out))) {
  if ((await readFile(new URL(`tools/${file}`, out), 'utf8')).includes('./pdfjs/')) throw new Error(`tools/${file} would look for pdf.js in tools/pdfjs.`);
}

// In a worker there is no document, which pdf.js asks for the address of the page. It then runs in our worker, without a second one.
const pdfjs = new URL('pdfjs/', out);
const from = new URL('node_modules/pdfjs-dist/', root);
for (const part of ['LICENSE', 'cmaps', 'standard_fonts', 'legacy/build/pdf.worker.min.mjs', 'legacy/image_decoders/pdf.image_decoders.min.mjs']) await cp(new URL(part, from), new URL(part, pdfjs), { recursive: true });
const library = await readFile(new URL('legacy/build/pdf.min.mjs', from), 'utf8');
if (!library.includes('document.baseURI')) throw new Error('pdf.min.mjs no longer reads document.baseURI: check that PDF files still open in a worker.');
await writeFile(new URL('legacy/build/pdf.min.mjs', pdfjs), `import './pdf.worker.min.mjs';\n${library.replace(/(?<![\w.#])document\.baseURI/g, 'globalThis.location.href')}`);

await cp(new URL('browser/index.html', root), new URL('index.html', out));
const packages = await writeLicences(out, metafile);
console.log(`${fileURLToPath(out)} is ready: ${Object.keys(known.operations).length} tools, ${packages} packages`);
