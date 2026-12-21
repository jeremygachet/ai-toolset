// What the build for Claude (build-skill.mjs) and the build for browsers (build-browser.mjs) have in common.
import { cp, readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);

// pdf-lib from its ES module files: the bundler can then leave out what no tool uses. The module also has a default export, which older code asks for.
const esIndex = fileURLToPath(new URL('node_modules/pdf-lib/es/index.js', root)).replaceAll('\\', '/');
export const pdfLibFromEs = {
  name: 'pdf-lib-from-es',
  setup(builder) {
    builder.onResolve({ filter: /^pdf-lib$/ }, () => ({ path: 'pdf-lib', namespace: 'pdf-lib-from-es' }));
    builder.onLoad({ filter: /.*/, namespace: 'pdf-lib-from-es' }, () => ({ contents: `import * as all from ${JSON.stringify(esIndex)}; export * from ${JSON.stringify(esIndex)}; export default all;`, resolveDir: fileURLToPath(root) }));
  }
};

/** One entry for each family of the catalog: the file tools/<id>.mjs. */
export async function familyBuild(known) {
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
  return { ids: [...byId.keys()], familyEntries, entryPoints: Object.fromEntries([...byId.keys()].map((id) => [`tools/${id}`, `family-entry:${id}`])) };
}

/** Writes the licences of everything that is inside the program, and gives the number of packages. */
export async function writeLicences(out, metafile) {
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
  return packages.size;
}
