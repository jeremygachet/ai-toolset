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

// pdf.js finds its worker, fonts and character maps through its own package folder. The minified files are for the PDF engine; both forms are copied until its imports move.
const pdfjs = ['package.json', 'LICENSE', 'cmaps', 'standard_fonts', 'legacy/build/pdf.min.mjs', 'legacy/build/pdf.worker.min.mjs', 'legacy/image_decoders/pdf.image_decoders.min.mjs'];
for (const part of pdfjs) {
  await cp(new URL(`node_modules/pdfjs-dist/${part}`, root), new URL(`node_modules/pdfjs-dist/${part}`, program), { recursive: true });
}

// pdf-lib from its ES module files: the bundler can then leave out what no tool uses. The module also has a default export, which older code asks for.
const esIndex = fileURLToPath(new URL('node_modules/pdf-lib/es/index.js', root)).replaceAll('\\', '/');
const pdfLibFromEs = {
  name: 'pdf-lib-from-es',
  setup(builder) {
    builder.onResolve({ filter: /^pdf-lib$/ }, () => ({ path: 'pdf-lib', namespace: 'pdf-lib-from-es' }));
    builder.onLoad({ filter: /.*/, namespace: 'pdf-lib-from-es' }, () => ({ contents: `import * as all from ${JSON.stringify(esIndex)}; export * from ${JSON.stringify(esIndex)}; export default all;`, resolveDir: fileURLToPath(root) }));
  }
};
const shared = {
  absWorkingDir: fileURLToPath(root),
  outExtension: { '.js': '.mjs' },
  bundle: true,
  splitting: true,
  format: 'esm',
  platform: 'node',
  target: 'node24',
  minifySyntax: true,
  minifyWhitespace: true,
  logLevel: 'warning',
  // pdf.js is copied as it is: it is not bundled.
  external: ['pdfjs-dist', 'pdfjs-dist/*'],
  plugins: [pdfLibFromEs],
  // Older packages call require, which a module does not have.
  banner: { js: "import { createRequire as createRequireHere } from 'node:module'; const require = createRequireHere(import.meta.url);" }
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
const index = await readFile(new URL('src/tools/index.ts', root), 'utf8');
const modules = [...index.matchAll(/^import \{ (\w+) \} from '\.\/([\w-]+)';$/gm)].map(([, name, file]) => ({ name, file }));
const order = /Family\[\] = \[(.*)\]/.exec(index)?.[1].split(', ');
if (!order || order.length !== known.families.length || order.some((name) => !modules.some((one) => one.name === name))) throw new Error('src/tools/index.ts: the list of families is not as the build reads it.');
const byId = new Map(known.families.map(({ id }, i) => [id, modules.find((one) => one.name === order[i])]));
const familyEntries = {
  name: 'family-entries',
  setup(builder) {
    builder.onResolve({ filter: /^family-entry:/ }, ({ path }) => ({ path: path.slice('family-entry:'.length), namespace: 'family-entries' }));
    builder.onLoad({ filter: /.*/, namespace: 'family-entries' }, ({ path }) => ({ contents: `export { ${byId.get(path).name} as family } from './${byId.get(path).file}';`, resolveDir: fileURLToPath(new URL('src/tools/', root)), loader: 'ts' }));
  }
};
const { metafile } = await build({
  ...shared,
  plugins: [pdfLibFromEs, familyEntries],
  entryPoints: { toolset: 'src/cli.ts', worker: 'src/worker.ts', ...Object.fromEntries([...byId.keys()].map((id) => [`tools/${id}`, `family-entry:${id}`])) },
  outdir: fileURLToPath(program),
  metafile: true
});
for (const id of byId.keys()) {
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

// Licences of everything that is inside the program.
const packages = new Set(Object.keys(metafile.inputs).flatMap((path) => /^(?:\.\.\/)*node_modules\/((?:.*\/node_modules\/)?(?:@[^/]+\/)?[^/]+)/.exec(path)?.[1] ?? []));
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
const [zxingLicence, zxingNotice, bwipLicence] = await Promise.all(['vendor/zxing-js-library/LICENSE', 'vendor/zxing-js-library/NOTICE', 'vendor/bwip-js/LICENSE'].map((file) => readFile(new URL(file, root), 'utf8')));
notices.push(`## zxing-js-library, a fork of @zxing/library 0.23.0 (Apache-2.0)\n\n${zxingLicence.trim()}\n\n${zxingNotice.trim()}`);
notices.push(`## bwip-js 4.11.4 (MIT)\n\n${bwipLicence.trim()}`);
await writeFile(new URL('THIRD_PARTY_NOTICES.md', out), `# Packages inside this program\n\nThe fonts and character maps of pdfjs-dist have their own licences, in its folders standard_fonts and cmaps.\n\n${notices.join('\n\n')}\n`);
await cp(new URL('vendor/jellykit/LICENSE', root), new URL('LICENSE-jellykit', out));
for (const file of ['LICENSE', 'NOTICE']) await cp(new URL(file, root), new URL(file, out));
console.log(`${fileURLToPath(out)} is ready: SKILL.md has ${text.length} characters, ${packages.size} packages`);
