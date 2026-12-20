// Usage: node scripts/build-docs.mjs [--check] [family ...]
// Writes README.md, llms.txt, docs/toolset.md and one page for each tool in docs/outils.
// Names, types and required fields come from the program; the texts come from docs-source.
// Every example really runs, on a copy of docs/exemples. With family names, only their pages are written.
// --check writes nothing and fails when a page is out of date.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const at = (...parts) => join(root, ...parts);
const isCheck = process.argv.includes('--check');
const wanted = process.argv.slice(2).filter((word) => word !== '--check');
const problems = [];

// The folder is inside the project, so that the bundle finds pdfjs-dist.
mkdirSync(at('dist'), { recursive: true });
const bundle = mkdtempSync(at('dist', 'docs-'));
const { families, allFields, perform, writeNewFiles } = await (async () => {
  try {
    const entry = "export { perform } from './src/lib/execute'; export { writeNewFiles } from './src/lib/files'; export { allFields } from './src/lib/operation'; export { families } from './src/tools/index';";
    await build({
      stdin: { contents: entry, resolveDir: root },
      outfile: join(bundle, 'program.mjs'),
      bundle: true,
      format: 'esm',
      platform: 'node',
      target: 'node24',
      logLevel: 'warning',
      external: ['pdfjs-dist', 'pdfjs-dist/*'],
      banner: { js: "import { createRequire as createRequireHere } from 'node:module'; const require = createRequireHere(import.meta.url);" }
    });
    return await import(pathToFileURL(join(bundle, 'program.mjs')).href);
  } catch (error) {
    rmSync(bundle, { recursive: true, force: true });
    throw error;
  }
})();

const { version, repository } = JSON.parse(readFileSync(at('package.json'), 'utf8'));
const { mise_a_jour: updated } = JSON.parse(readFileSync(at('docs-source', 'infos.json'), 'utf8'));
const count = families.reduce((sum, { operations }) => sum + operations.length, 0);
const unknown = wanted.filter((id) => !families.some((family) => family.id === id));
if (unknown.length) throw new Error(`Unknown family ${unknown.join(', ')}. Families: ${families.map(({ id }) => id).join(', ')}`);

const contentOf = new Map(
  families.map(({ id }) => {
    const path = at('docs-source', `${id}.json`);
    return [id, existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {}];
  })
);
const page = (name) => {
  const family = families.find(({ operations }) => operations.some((operation) => operation.name === name));
  const content = family && contentOf.get(family.id)[name];
  return content && { ...content, file: `${name.replaceAll('_', '-')}-${content.slug}.md` };
};

const TYPES = { string: 'texte', number: 'nombre', integer: 'nombre entier', boolean: '`true` ou `false`', array: 'liste', object: 'objet' };
function typeText(field) {
  if (field.enum) return field.enum.map((value) => `\`${value}\``).join(', ');
  if (Array.isArray(field.type)) return field.type.map((type) => TYPES[type]).join(' ou ');
  if (field.type === 'array' && field.items) return `liste : ${typeText(field.items)}`;
  if (field.type === 'object' && field.properties) {
    return Object.entries(field.properties).map(([name, part]) => `\`${name}\`${field.required?.includes(name) ? '' : ' (facultatif)'} ${typeText(part)}`).join(' ; ');
  }
  return TYPES[field.type] ?? 'texte, nombre ou autre valeur';
}

const COMMON = {
  text: 'Le contenu lui-même, s\'il est court. Donne `text` ou `path`, pas les deux.',
  path: 'Le chemin complet du fichier à lire, à la place de `text`.',
  encoding: 'L\'encodage du fichier, seulement avec `path`. Par défaut : `utf-8`.',
  text_b: 'Le second contenu, s\'il est court. Donne `text_b` ou `path_b`, pas les deux.',
  path_b: 'Le chemin complet du second fichier, à la place de `text_b`.',
  encoding_b: 'L\'encodage du second fichier, seulement avec `path_b`. Par défaut : `utf-8`.',
  output_path: 'Le chemin complet d\'un nouveau fichier pour le résultat. Un fichier existant n\'est jamais remplacé.'
};

const cell = (text) => text.replaceAll('|', '\\|').replaceAll('\n', ' ');
const words = (text) => text.split(/\s+/).filter(Boolean).length;
const json = (value) => ['```json', JSON.stringify(value, null, 2), '```'].join('\n');

/** Runs an example on a fresh copy of the sample files, which the page shows in C:/Documents. */
async function runExample(name, args) {
  const folder = realpathSync.native(mkdtempSync(join(tmpdir(), 'toolset-docs-')));
  try {
    cpSync(at('docs', 'exemples'), folder, { recursive: true });
    const real = folder.replaceAll('\\', '/');
    const strings = (value, change) => {
      if (typeof value === 'string') return change(value);
      if (Array.isArray(value)) return value.map((part) => strings(part, change));
      return value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, part]) => [key, strings(part, change)])) : value;
    };
    const { response, files } = await perform(name, strings(args, (text) => text.replaceAll('C:/Documents', real)), { cwd: folder, approved: true });
    await writeNewFiles(files);
    return strings(JSON.parse(JSON.stringify(response)), (text) => (text.includes(folder) || text.includes(real) ? text.replaceAll('\\', '/').replaceAll(real, 'C:/Documents') : text));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

async function toolPage(family, operation) {
  const { name } = operation;
  const content = page(name);
  if (!content) {
    problems.push(`${name}: no text in docs-source/${family.id}.json`);
    return undefined;
  }
  const expect = (isTrue, message) => isTrue || problems.push(`${name}: ${message}`);
  expect(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(content.slug), 'slug must be lower case words without accents, joined by hyphens');
  expect(content.titre.length <= 65, `titre has ${content.titre.length} characters, at most 65`);
  expect(content.meta.length >= 90 && content.meta.length <= 160, `meta has ${content.meta.length} characters, between 90 and 160`);
  expect(words(content.reponse) >= 30 && words(content.reponse) <= 80, `reponse has ${words(content.reponse)} words, between 30 and 80`);
  expect(content.usages.length >= 2 && content.demandes.length >= 2 && content.faq.length >= 2, 'give at least 2 usages, 2 demandes and 2 faq');
  expect(content.demandes[0].length <= 80, `the first of demandes has ${content.demandes[0].length} characters, at most 80`);
  expect(content.faq.every(({ q }) => q.trim().endsWith('?')), 'every q of faq must be a question');
  expect(content.direct.split(' ')[0] === name, 'direct must start with the name of the tool');
  const own = Object.keys(operation.fields);
  expect(own.every((field) => content.parametres[field]), `parametres lacks ${own.filter((field) => !content.parametres[field]).join(', ')}`);
  expect(Object.keys(content.parametres).every((field) => own.includes(field)), `parametres has unknown ${Object.keys(content.parametres).filter((field) => !own.includes(field)).join(', ')}`);
  const related = content.voir_aussi.map((other) => [other, page(other)]);
  // Pages of families that nobody has written yet are named only once everything is built.
  if (!wanted.length) for (const [other, target] of related) expect(target, `voir_aussi names ${other}, which has no page`);

  let response;
  try {
    response = await runExample(name, content.exemple.args);
    // Draws differ each time, so their page keeps one result, with the same fields as a real one.
    if (content.exemple.resultat) {
      const { resultat: result, contenu } = content.exemple;
      const isSame = (real, shown) => Object.keys(real ?? {}).join() === Object.keys(shown ?? {}).join();
      expect(isSame(response.result, result) && isSame(response.untrusted_content, contenu), `exemple.resultat or contenu has other fields than a real answer: ${JSON.stringify(response)}`);
      response = { operation: name, result, ...(contenu && { untrusted_content: contenu }) };
    }
    // A page must never show a folder of the person who builds it.
    expect(!/toolset-docs-|AppData|[\\/]Users[\\/]/.test(JSON.stringify(response)), 'the result shows a real path');
    expect(JSON.stringify(response).length <= 2500, 'the result of the example is too long for a page');
  } catch (error) {
    problems.push(`${name}: the example fails: ${error.message}`);
  }

  const source = operation.source ? ['text', 'path', ...(operation.source === 'text2' ? ['text_b', 'path_b'] : [])] : [];
  const rows = Object.entries(allFields(operation)).map(([field, schema]) => {
    const need = operation.required.includes(field) ? 'Oui' : source.includes(field) ? 'L\'un des deux' : 'Non';
    return `| \`${field}\` | ${cell(typeText(schema))} | ${need} | ${cell(content.parametres[field] ?? COMMON[field])} |`;
  });
  return `---
title: ${JSON.stringify(content.titre)}
description: ${JSON.stringify(content.meta)}
lang: fr
---

# ${content.titre}

${content.reponse}

Outil \`${name}\` de [Toolset](../toolset.md), famille [${family.title}](../toolset.md#${anchor(family.title)}). Il fonctionne sur ton ordinateur, dans Claude Code.

## Quand utiliser \`${name}\` ?

${content.usages.map((usage) => `- ${usage}`).join('\n')}

## Comment lancer \`${name}\` dans Claude Code ?

Décris ce que tu veux, et Claude choisit l'outil :

\`\`\`text
${content.demandes.map((demand) => `/toolset ${demand}`).join('\n')}
\`\`\`

Ou appelle cet outil directement par son nom :

\`\`\`text
/toolset ${content.direct}
\`\`\`

## Quels paramètres donner à \`${name}\` ?

| Paramètre | Valeur | Obligatoire | Description |
|---|---|---|---|
${rows.join('\n')}

Tu n'as pas à écrire ces noms : Claude les remplit à partir de ta phrase. S'il manque une valeur obligatoire, il te la demande.

## Exemple avec \`${name}\`

${content.exemple.phrase}

Paramètres envoyés :

${json(content.exemple.args)}

Réponse de l'outil :

${json(response)}

${content.exemple.explication}

${content.limites.length ? `## À savoir\n\n${content.limites.map((limit) => `- ${limit}`).join('\n')}\n\n` : ''}## Questions fréquentes

${content.faq.map(({ q, r }) => `### ${q}\n\n${r}`).join('\n\n')}

## Outils proches

${related.map(([other, target]) => `- [${target?.titre ?? other}](${target?.file ?? ''}) : \`${other}\``).join('\n')}

---

Toolset ${version}, mis à jour le ${updated}. [Installer Toolset](../toolset.md#installer-toolset) · [Tous les outils](../toolset.md#liste-complète-des-${count}-outils)
`;
}

/** The anchor that GitHub gives to a heading. */
function anchor(heading) {
  return heading.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replaceAll(' ', '-');
}

const output = new Map();
try {
  for (const family of families) {
    if (wanted.length && !wanted.includes(family.id)) continue;
    const extra = Object.keys(contentOf.get(family.id)).filter((name) => !family.operations.some((operation) => operation.name === name));
    if (extra.length) problems.push(`docs-source/${family.id}.json names unknown tools: ${extra.join(', ')}`);
    for (const operation of family.operations) {
      const text = await toolPage(family, operation);
      if (text) output.set(`docs/outils/${page(operation.name).file}`, text);
    }
  }
} finally {
  rmSync(bundle, { recursive: true, force: true });
}

if (!wanted.length && !problems.length) {
  const link = (name, folder) => `[\`${name}\`](${folder}${page(name).file})`;
  const list = (folder) =>
    families
      .map(({ title, operations }) => `### ${title}\n\n| Outil | Ce qu'il fait | Exemple |\n|---|---|---|\n${operations.map(({ name, title: what }) => `| ${link(name, folder)} | ${cell(what)} | \`/toolset ${cell(page(name).demandes[0])}\` |`).join('\n')}`)
      .join('\n\n');
  const table = families.map(({ title, operations }) => `| [${title}](docs/toolset.md#${anchor(title)}) | ${operations.length} | ${operations.slice(0, 4).map(({ name }) => `\`${name}\``).join(', ')}${operations.length > 4 ? '…' : ''} |`).join('\n');
  const url = repository?.url?.replace(/^git\+/, '').replace(/\.git$/, '');
  const values = {
    NOMBRE: String(count),
    VERSION: version,
    DATE: updated,
    LISTE: list('outils/'),
    FAMILLES: table,
    RECUPERER: url ? `git clone ${url}.git\n   cd ${url.split('/').at(-1)}` : 'cd chemin/du/dossier/toolset',
    LIENS: families.map(({ title, operations }) => `## ${title}\n\n${operations.map(({ name }) => `- [${page(name).titre}](docs/outils/${page(name).file}): ${page(name).meta}`).join('\n')}`).join('\n\n')
  };
  for (const [template, target] of [['README.template.md', 'README.md'], ['toolset.template.md', 'docs/toolset.md'], ['llms.template.txt', 'llms.txt']]) {
    const text = readFileSync(at('docs-source', template), 'utf8').replaceAll('\r\n', '\n');
    output.set(target, text.replace(/\{\{([A-Z]+)\}\}/g, (_all, key) => values[key] ?? problems.push(`${template}: unknown {{${key}}}`)));
  }
}

// Every relative link must lead to a page, and to a heading of that page.
const read = (path) => output.get(path) ?? (existsSync(at(path)) ? readFileSync(at(path), 'utf8') : undefined);
if (!wanted.length && !problems.length) {
  for (const [path, text] of output) {
    for (const [, link] of text.replace(/```[\s\S]*?```/g, '').matchAll(/\]\(((?!https?:)[^)]*)\)/g)) {
      const [file, heading] = link.split('#');
      const target = file ? join(path, '..', decodeURI(file)).replaceAll('\\', '/') : path;
      const found = read(target);
      if (found === undefined) problems.push(`${path}: the link ${link} leads nowhere`);
      else if (heading && ![...found.matchAll(/^#+ (.+)$/gm)].some(([, title]) => anchor(title) === heading)) problems.push(`${path}: there is no heading ${link}`);
    }
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
const isCurrent = (path) => existsSync(at(path)) && readFileSync(at(path), 'utf8').replaceAll('\r\n', '\n') === output.get(path);
const old = wanted.length || !existsSync(at('docs/outils')) ? [] : readdirSync(at('docs/outils')).filter((file) => !output.has(`docs/outils/${file}`));
const stale = [...output.keys()].filter((path) => !isCurrent(path));
if (isCheck) {
  if (stale.length || old.length) {
    console.error(`Out of date: ${[...stale, ...old].join(', ')}. Run node scripts/build-docs.mjs`);
    process.exit(1);
  }
} else {
  mkdirSync(at('docs/outils'), { recursive: true });
  for (const path of stale) writeFileSync(at(path), output.get(path));
  for (const file of old) rmSync(at('docs/outils', file));
}
console.log(`${output.size} pages checked, ${isCheck ? 0 : stale.length} written`);
