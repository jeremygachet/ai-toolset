// Usage: node scripts/build-skill.mjs
// Builds the folder dist/outils: the skill with its program, ready to copy to a skills folder.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const out = new URL('dist/outils/', root);
const program = new URL('programme/', out);
await rm(out, { recursive: true, force: true });
await mkdir(program, { recursive: true });

const { metafile } = await build({
  absWorkingDir: fileURLToPath(root),
  entryPoints: { outils: 'src/cli.ts', worker: 'src/worker.ts', cards: 'src/cards.ts' },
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

const pdfjs = ['package.json', 'LICENSE', 'cmaps', 'standard_fonts', 'legacy/build/pdf.mjs', 'legacy/build/pdf.worker.mjs'];
for (const part of pdfjs) {
  await cp(new URL(`node_modules/pdfjs-dist/${part}`, root), new URL(`node_modules/pdfjs-dist/${part}`, program), { recursive: true });
}

// The cards come from the definitions, so the text cannot name a tool that is not there.
const { cards } = await import(pathToFileURL(fileURLToPath(new URL('cards.mjs', program))).href);
await rm(new URL('cards.mjs', program));
const template = await readFile(new URL('skill/SKILL.template.md', root), 'utf8');
const text = template.replace('{{CARDS}}', () => cards());
await writeFile(new URL('SKILL.md', out), text);

// Licences of everything that is inside the program.
const packages = new Set(Object.keys(metafile.inputs).flatMap((path) => /^node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(path)?.[1] ?? []));
packages.add('pdfjs-dist');
const notices = [];
for (const name of [...packages].sort()) {
  const { version, license } = JSON.parse(await readFile(new URL(`node_modules/${name}/package.json`, root), 'utf8'));
  let licence = '';
  for (const file of ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENCE', 'license', 'license.md', 'LICENSE-MIT.txt', 'LICENSE-MIT', 'README.md']) {
    licence = await readFile(new URL(`node_modules/${name}/${file}`, root), 'utf8').catch(() => '');
    if (licence && file !== 'README.md') break;
    licence = '';
  }
  notices.push(`## ${name} ${version} (${license})\n\n${licence.trim() || 'The package has no licence file.'}`);
}
await writeFile(new URL('THIRD_PARTY_NOTICES.md', out), `# Packages inside this program\n\n${notices.join('\n\n')}\n`);
await cp(new URL('vendor/jellykit/LICENSE', root), new URL('LICENSE-jellykit', out));
console.log(`dist/outils is ready: SKILL.md has ${text.length} characters, ${packages.size} packages`);
