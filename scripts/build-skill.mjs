// Usage: node scripts/build-skill.mjs [new folder]
// Builds the folder dist/toolset: the skill with its program, ready to copy to a skills folder.
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { familyBuild, pdfLibFromEs, writeLicences } from './build-parts.mjs';
import { base as esbuildBase } from './esbuild-base.mjs';

const root = new URL('../', import.meta.url);
const [folder] = process.argv.slice(2);
if (folder && existsSync(folder)) throw new Error(`${folder} exists already. Give a new folder.`);
const out = folder ? pathToFileURL(resolve(folder) + sep) : new URL('dist/toolset/', root);
const program = new URL('program/', out);
await rm(out, { recursive: true, force: true });
await mkdir(program, { recursive: true });

// pdf.js finds its worker, fonts and character maps through its own package folder. The minified files are for the PDF engine; both forms are copied until its imports move.
const pdfjs = ['package.json', 'LICENSE', 'cmaps', 'standard_fonts', 'legacy/build/pdf.min.mjs', 'legacy/build/pdf.worker.min.mjs', 'legacy/image_decoders/pdf.image_decoders.min.mjs'];
for (const part of pdfjs) {
  await cp(new URL(`node_modules/pdfjs-dist/${part}`, root), new URL(`node_modules/pdfjs-dist/${part}`, program), { recursive: true });
}

const shared = {
  ...esbuildBase,
  absWorkingDir: fileURLToPath(root),
  outExtension: { '.js': '.mjs' },
  splitting: true,
  minifySyntax: true,
  minifyWhitespace: true,
  plugins: [pdfLibFromEs]
};

// First the definitions, to know what the program must know without loading any tool.
const meta = new URL('.meta/', program);
await build({ ...shared, entryPoints: { cards: 'src/cards.ts' }, outdir: fileURLToPath(meta) });
const { cards, catalog, toolDefinitions } = await import(pathToFileURL(fileURLToPath(new URL('cards.mjs', meta))).href);
const known = catalog();
await rm(meta, { recursive: true, force: true });
await writeFile(new URL('catalog.json', program), JSON.stringify(known));
await writeFile(new URL('tools.json', program), `${JSON.stringify(toolDefinitions(known), null, 2)}\n`);

// One entry for each family, so that a call loads only its own family. Shared code goes to shared files.
const { ids, familyEntries, entryPoints } = await familyBuild(known);
const { metafile } = await build({
  ...shared,
  plugins: [pdfLibFromEs, familyEntries],
  entryPoints: { toolset: 'src/cli.ts', worker: 'src/worker.ts', ...entryPoints },
  outdir: fileURLToPath(program),
  metafile: true
});
for (const id of ids) {
  const { family } = await import(pathToFileURL(fileURLToPath(new URL(`tools/${id}.mjs`, program))).href);
  if (family.id !== id) throw new Error(`The file tools/${id}.mjs holds the family ${family.id}.`);
}

// The cards come from the definitions, so the text cannot name a tool that is not there.
const template = await readFile(new URL('skill/SKILL.template.md', root), 'utf8');
const list = cards();
// Claude Code would replace these signs, or run what follows them, before Claude reads the text.
const replaced = /\$(\d|ARGUMENTS|\{)|!`/.exec(list);
if (replaced) throw new Error(`A card holds ${replaced[0]}, which has a meaning in SKILL.md.`);
const text = template.replace('{{CARDS}}', () => list);
await writeFile(new URL('SKILL.md', out), text);

const packages = await writeLicences(out, metafile);
console.log(`${fileURLToPath(out)} is ready: SKILL.md has ${text.length} characters, ${packages} packages`);
