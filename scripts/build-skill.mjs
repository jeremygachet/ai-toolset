// Usage: node scripts/build-skill.mjs [new folder]
// Builds the folder dist/toolset: the skill with its program, ready to copy to a skills folder.
import { existsSync } from 'node:fs';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const [folder] = process.argv.slice(2);
if (folder && existsSync(folder)) throw new Error(`${folder} exists already. Give a new folder.`);
const out = folder ? pathToFileURL(resolve(folder) + sep) : new URL('dist/toolset/', root);
const program = new URL('program/', out);
await rm(out, { recursive: true, force: true });
await mkdir(program, { recursive: true });

const { metafile } = await build({
  absWorkingDir: fileURLToPath(root),
  entryPoints: { toolset: 'src/cli.ts', worker: 'src/worker.ts', cards: 'src/cards.ts' },
  outdir: fileURLToPath(program),
  outExtension: { '.js': '.mjs' },
  bundle: true,
  splitting: true,
  format: 'esm',
  platform: 'node',
  target: 'node24',
  minifySyntax: true,
  minifyWhitespace: true,
  metafile: true,
  logLevel: 'warning',
  // pdf.js finds its worker, fonts and character maps through its own package folder.
  external: ['pdfjs-dist', 'pdfjs-dist/*'],
  // Older packages call require, which a module does not have.
  banner: { js: "import { createRequire as createRequireHere } from 'node:module'; const require = createRequireHere(import.meta.url);" }
});

const pdfjs = ['package.json', 'LICENSE', 'cmaps', 'standard_fonts', 'legacy/build/pdf.mjs', 'legacy/build/pdf.worker.mjs', 'legacy/image_decoders/pdf.image_decoders.min.mjs'];
for (const part of pdfjs) {
  await cp(new URL(`node_modules/pdfjs-dist/${part}`, root), new URL(`node_modules/pdfjs-dist/${part}`, program), { recursive: true });
}

// The cards come from the definitions, so the text cannot name a tool that is not there.
const { cards } = await import(pathToFileURL(fileURLToPath(new URL('cards.mjs', program))).href);
await rm(new URL('cards.mjs', program));
const template = await readFile(new URL('skill/SKILL.template.md', root), 'utf8');
const list = cards();
// Claude Code would replace these signs, or run what follows them, before Claude reads the text.
const replaced = /\$(\d|ARGUMENTS|\{)|!`/.exec(list);
if (replaced) throw new Error(`A card holds ${replaced[0]}, which has a meaning in SKILL.md.`);
const text = template.replace('{{CARDS}}', () => list);
await writeFile(new URL('SKILL.md', out), text);

// Licences of everything that is inside the program.
const packages = new Set(Object.keys(metafile.inputs).flatMap((path) => /^node_modules\/((?:.*\/node_modules\/)?(?:@[^/]+\/)?[^/]+)/.exec(path)?.[1] ?? []));
packages.add('pdfjs-dist');
const jellykitLicence = await readFile(new URL('vendor/jellykit/LICENSE', root), 'utf8');
const MIT = jellykitLicence.slice(jellykitLicence.indexOf('Permission is hereby granted')).trim();
const notices = [];
for (const name of [...packages].sort()) {
  const { version, license, author } = JSON.parse(await readFile(new URL(`node_modules/${name}/package.json`, root), 'utf8'));
  const files = (await readdir(new URL(`node_modules/${name}/`, root))).filter((file) => /licen[cs]e|copying|notice/i.test(file));
  if (!files.length && license !== 'MIT') throw new Error(`The package ${name} has no licence file. Find its licence and add it here.`);
  const licences = await Promise.all(files.map((file) => readFile(new URL(`node_modules/${name}/${file}`, root), 'utf8')));
  if (!files.length) licences.push(`The package has no licence file. Its package.json says MIT, author ${author?.name ?? author}. The text of that licence:\n\n${MIT}`);
  notices.push(`## ${name.replace(/.*node_modules\//, '')} ${version} (${license})\n\n${licences.map((licence) => licence.trim()).join('\n\n')}`);
}
const qrLicence = await readFile(new URL('vendor/paulmillr-qr/LICENSE-MIT', root), 'utf8');
notices.push(`## qr 0.7.2 (MIT OR Apache-2.0)\n\n${qrLicence.trim()}`);
await writeFile(new URL('THIRD_PARTY_NOTICES.md', out), `# Packages inside this program\n\nThe fonts and character maps of pdfjs-dist have their own licences, in its folders standard_fonts and cmaps.\n\n${notices.join('\n\n')}\n`);
await cp(new URL('vendor/jellykit/LICENSE', root), new URL('LICENSE-jellykit', out));
for (const file of ['LICENSE', 'NOTICE']) await cp(new URL(file, root), new URL(file, out));
console.log(`${fileURLToPath(out)} is ready: SKILL.md has ${text.length} characters, ${packages.size} packages`);
