// Usage: node scripts/build-docs.mjs [--check] [family ...]
// Writes the README, llms.txt, the guide and one page for each tool, in English and in French.
// Names, types and required fields come from the program; the texts come from docs-source/en and docs-source/fr.
// The French pages take the values of the examples from the English files, unless the French file gives its own.
// Every example really runs, on a copy of docs/examples. With family names, only their pages are written.
// --check writes nothing and fails when a page is out of date.
// docs-source/releases.json gives the release notes: for each version, notes that name their tools, in both languages.
// In a family file, "_shared": { "parameters": {...} } gives a text to each field that a tool of the family has and does not describe itself; a tool's own text always wins.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { base as esbuildBase } from './esbuild-base.mjs';
import { languages } from './docs-wording.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const at = (...parts) => join(root, ...parts);
const isCheck = process.argv.includes('--check');
const wanted = process.argv.slice(2).filter((word) => word !== '--check');
const problems = [];
const untranslated = new Set();

// The folder is inside the project, so that the bundle finds pdfjs-dist.
mkdirSync(at('dist'), { recursive: true });
const bundle = mkdtempSync(at('dist', 'docs-'));
const { families, allFields, perform, writeNewFiles } = await (async () => {
  try {
    const entry = "export { perform } from './src/lib/execute'; export { writeNewFiles } from './src/lib/files'; export { allFields } from './src/lib/operation'; export { families } from './src/tools/index';";
    await build({
      ...esbuildBase,
      stdin: { contents: entry, resolveDir: root },
      outfile: join(bundle, 'program.mjs')
    });
    return await import(pathToFileURL(join(bundle, 'program.mjs')).href);
  } catch (error) {
    rmSync(bundle, { recursive: true, force: true });
    throw error;
  }
})();

const readJson = (...path) => JSON.parse(readFileSync(at(...path), 'utf8'));
const { version, repository } = readJson('package.json');
const count = families.reduce((sum, { operations }) => sum + operations.length, 0);
const releases = readJson('docs-source', 'releases.json');
const toolNames = new Set(families.flatMap(({ operations }) => operations.map(({ name }) => name)));
for (const { version: release, notes } of releases) for (const { tools } of notes) for (const tool of tools) if (!toolNames.has(tool)) problems.push(`docs-source/releases.json: ${release} names ${tool}, which is not a tool`);
/** The notes of one tool, newest version first, in one language. */
const releaseNotes = (name, lang) =>
  releases
    .map(({ version: release, date, notes }) => ({ version: release, date: date[lang], lines: notes.filter(({ tools }) => tools.includes(name)).map((note) => note[lang]) }))
    .filter(({ lines }) => lines.length);
const unknown = wanted.filter((id) => !families.some((family) => family.id === id));
if (unknown.length) throw new Error(`Unknown family ${unknown.join(', ')}. Families: ${families.map(({ id }) => id).join(', ')}`);

/** The texts of one language, by the name of the tool. */
const textsOf = (lang) =>
  Object.assign({}, ...families.map(({ id, operations }) => {
    if (!existsSync(at('docs-source', lang, `${id}.json`))) return {};
    const { _shared, ...texts } = readJson('docs-source', lang, `${id}.json`);
    for (const operation of operations) {
      const own = texts[operation.name];
      if (own) own.parameters = { ...Object.fromEntries(Object.keys(operation.fields).filter((field) => _shared?.parameters?.[field]).map((field) => [field, _shared.parameters[field]])), ...own.parameters };
    }
    const extra = Object.keys(texts).filter((name) => !operations.some((operation) => operation.name === name));
    if (extra.length) problems.push(`docs-source/${lang}/${id}.json names unknown tools: ${extra.join(', ')}`);
    return texts;
  }));
const english = textsOf('en');

for (const [lang, language] of Object.entries(languages)) {
  const { updated, families: titles } = readJson('docs-source', lang, 'info.json');
  const texts = lang === 'en' ? english : textsOf(lang);
  if (lang !== 'en') for (const [name, own] of Object.entries(texts)) if (own.example?.args !== undefined && JSON.stringify(own.example.args) === JSON.stringify(english[name]?.example?.args)) problems.push(`docs-source/${lang}: ${name} example.args is the same as in English, remove it`);
  Object.assign(language, {
    updated,
    familyTitle: ({ id, title }) => titles?.[id] ?? title,
    summary: ({ name, title }) => texts[name]?.summary ?? title,
    text(name) {
      const base = english[name];
      if (!base) return undefined;
      // A tool that has no text in this language yet, or a field that is not translated yet, shows the English one.
      const own = texts[name] ?? {};
      if (!texts[name]) untranslated.add(`${lang}:${name}`);
      return { ...base, ...own, parameters: { ...base.parameters, ...own.parameters }, example: { ...base.example, ...own.example }, file: `${name.replaceAll('_', '-')}-${own.slug ?? base.slug}.md` };
    }
  });
}

const cell = (text) => text.replaceAll('|', '\\|').replaceAll('\n', ' ');
const words = (text) => text.split(/\s+/).filter(Boolean).length;
/** The anchor that GitHub gives to a heading. */
const anchor = (heading) => heading.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replaceAll(' ', '-');

function typeText(field, language) {
  const { types, or, listOf, optional, anyType } = language;
  if (field.enum) return field.enum.map((value) => `\`${value}\``).join(', ');
  if (Array.isArray(field.type)) return field.type.map((type) => types[type]).join(or);
  if (field.type === 'array' && field.items) return listOf(typeText(field.items, language));
  if (field.type === 'object' && field.properties) {
    return Object.entries(field.properties).map(([name, part]) => `\`${name}\`${field.required?.includes(name) ? '' : optional} ${typeText(part, language)}`).join(' ; ');
  }
  return types[field.type] ?? anyType;
}

/** Runs an example on a fresh copy of the sample files, which the page shows in C:/Documents. */
async function runExample(name, { args, result, content }) {
  const folder = realpathSync.native(mkdtempSync(join(tmpdir(), 'toolset-docs-')));
  try {
    cpSync(at('docs', 'examples'), folder, { recursive: true });
    const real = folder.replaceAll('\\', '/');
    const strings = (value, change) => {
      if (typeof value === 'string') return change(value);
      if (Array.isArray(value)) return value.map((part) => strings(part, change));
      return value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, part]) => [key, strings(part, change)])) : value;
    };
    const { response: raw, files } = await perform(name, strings(args, (text) => text.replaceAll('C:/Documents', real)), { cwd: folder, approved: true });
    await writeNewFiles(files);
    const response = strings(JSON.parse(JSON.stringify(raw)), (text) => (text.includes(folder) || text.includes(real) ? text.replaceAll('\\', '/').replaceAll(real, 'C:/Documents') : text));
    const shown = JSON.stringify(response);
    // A page must never show a folder of the person who builds it.
    if (/toolset-docs-|AppData|[\\/]Users[\\/]/.test(shown)) throw new Error('the result shows a real path');
    if (shown.length > 2500) throw new Error('the result is too long for a page');
    if (!result) return response;
    // Draws differ each time, so their page keeps one result, with the same fields as a real one.
    const isSame = (one, other) => Object.keys(one ?? {}).join() === Object.keys(other ?? {}).join();
    if (!isSame(response.result, result) || !isSame(response.untrusted_content, content)) throw new Error(`result or content has other fields than a real answer: ${shown}`);
    return { operation: name, result, ...(content && { untrusted_content: content }) };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

function checkText(name, operation, content, expect) {
  expect(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(content.slug), 'slug must be lower case words without accents, joined by hyphens');
  expect(content.title.length <= 65, `title has ${content.title.length} characters, at most 65`);
  expect(content.description.length >= 90 && content.description.length <= 160, `description has ${content.description.length} characters, between 90 and 160`);
  expect(words(content.answer) >= 30 && words(content.answer) <= 80, `answer has ${words(content.answer)} words, between 30 and 80`);
  expect(content.uses.length >= 2 && content.requests.length >= 2 && content.faq.length >= 2, 'give at least 2 uses, 2 requests and 2 faq');
  expect(content.requests[0].length <= 80, `the first of requests has ${content.requests[0].length} characters, at most 80`);
  expect(content.faq.every(({ q }) => q.trim().endsWith('?')), 'every q of faq must be a question');
  expect(content.direct.split(' ')[0] === name, 'direct must start with the name of the tool');
  const own = Object.keys(operation.fields);
  expect(own.every((field) => content.parameters[field]), `parameters lacks ${own.filter((field) => !content.parameters[field]).join(', ')}`);
  expect(Object.keys(content.parameters).every((field) => own.includes(field)), `parameters has unknown ${Object.keys(content.parameters).filter((field) => !own.includes(field)).join(', ')}`);
}

const output = new Map();
const pagePath = (language, name) => `${language.tools}/${language.text(name).file}`;

async function toolPages(family, operation) {
  const { name } = operation;
  const written = Object.entries(languages).map(([lang, language]) => {
    const content = language.text(name);
    if (!content) problems.push(`${name} (${lang}): no text`);
    return { lang, language, content };
  });
  if (written.some(({ content }) => !content)) return;
  const responses = new Map();
  for (const { lang, language, content } of written) {
    const values = JSON.stringify(content.example.args);
    try {
      if (!responses.has(values)) responses.set(values, await runExample(name, content.example));
    } catch (error) {
      problems.push(`${name} (${lang}): the example fails: ${error.message}`);
    }
    const response = responses.get(values);
    const expect = (isTrue, message) => isTrue || problems.push(`${name} (${lang}): ${message}`);
    checkText(name, operation, content, expect);
    const related = content.related.map((tool) => ({ tool, title: tool, file: '', ...language.text(tool) }));
    for (const { tool, file } of related) expect(file, `related names ${tool}, which has no page`);
    const source = operation.source ? ['text', 'path', ...(operation.source === 'text2' ? ['text_b', 'path_b'] : [])] : [];
    const { needs, common } = language;
    const rows = Object.entries(allFields(operation)).map(([field, schema]) => {
      const need = operation.required.includes(field) ? needs.yes : source.includes(field) ? needs.oneOfTwo : needs.no;
      return `| \`${field}\` | ${cell(typeText(schema, language))} | ${need} | ${cell(content.parameters[field] ?? common[field])} |`;
    });
    const title = language.familyTitle(family);
    const other = written.find((one) => one.lang !== lang).language;
    output.set(pagePath(language, name), language.page({
      name, content, family: title, familyAnchor: anchor(title), rows: rows.join('\n'), response, related, version, updated: language.updated, count, releases: releaseNotes(name, lang),
      other: posix.relative(language.tools, pagePath(other, name))
    }));
  }
}

try {
  for (const family of families) {
    if (wanted.length && !wanted.includes(family.id)) continue;
    for (const operation of family.operations) await toolPages(family, operation);
  }
} finally {
  rmSync(bundle, { recursive: true, force: true });
}

if (!wanted.length && !problems.length) {
  const url = repository?.url?.replace(/^git\+/, '').replace(/\.git$/, '');
  for (const [lang, language] of Object.entries(languages)) {
    const { text, familyTitle, summary } = language;
    const folder = posix.relative(posix.dirname(language.guide), language.tools);
    const values = {
      COUNT: String(count),
      VERSION: version,
      DATE: language.updated,
      LIST: families
        .map((family) => {
          const lines = family.operations.map((operation) => `| [\`${operation.name}\`](${folder}/${text(operation.name).file}) | ${cell(summary(operation))} | \`/toolset ${cell(text(operation.name).requests[0])}\` |`);
          return `### ${familyTitle(family)}\n\n${language.listHead}\n|---|---|---|\n${lines.join('\n')}`;
        })
        .join('\n\n'),
      FAMILIES: families
        .map((family) => {
          const title = familyTitle(family);
          const names = family.operations.map(({ name }) => `\`${name}\``);
          return `| [${title}](${language.guide}#${anchor(title)}) | ${names.length} | ${names.slice(0, 4).join(', ')}${names.length > 4 ? '…' : ''} |`;
        })
        .join('\n'),
      GET: url ? `git clone ${url}.git\n   cd ${url.split('/').at(-1)}` : language.folder,
      LINKS: families
        .map((family) => `## ${familyTitle(family)}\n\n${family.operations.map(({ name }) => `- [${text(name).title}](${pagePath(language, name)}): ${text(name).description}`).join('\n')}`)
        .join('\n\n')
    };
    for (const [template, target] of language.templates) {
      // A page that is not translated yet is left out of this language, until its template exists.
      if (!existsSync(at('docs-source', lang, template))) continue;
      const source = readFileSync(at('docs-source', lang, template), 'utf8').replaceAll('\r\n', '\n');
      output.set(target, source.replace(/\{\{([A-Z]+)\}\}/g, (_all, key) => values[key] ?? problems.push(`${target}: unknown {{${key}}}`)));
    }
  }
}

// Every relative link must lead to a page, and to a heading of that page.
const read = (path) => output.get(path) ?? (existsSync(at(path)) ? readFileSync(at(path), 'utf8') : undefined);
if (!wanted.length && !problems.length) {
  for (const [path, text] of output) {
    for (const [, link] of text.replace(/```[\s\S]*?```/g, '').matchAll(/\]\(((?!https?:)[^)]*)\)/g)) {
      const [file, heading] = link.split('#');
      const target = file ? posix.join(posix.dirname(path), decodeURI(file)) : path;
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
const old = wanted.length
  ? []
  : Object.values(languages).flatMap(({ tools }) => (existsSync(at(tools)) ? readdirSync(at(tools)).map((file) => `${tools}/${file}`) : [])).filter((path) => !output.has(path));
const stale = [...output.keys()].filter((path) => !isCurrent(path));
if (isCheck) {
  if (stale.length || old.length) {
    console.error(`Out of date: ${[...stale, ...old].join(', ')}. Run node scripts/build-docs.mjs`);
    process.exit(1);
  }
} else {
  for (const path of stale) {
    mkdirSync(dirname(at(path)), { recursive: true });
    writeFileSync(at(path), output.get(path));
  }
  for (const path of old) rmSync(at(path));
}
console.log(`${output.size} pages checked, ${isCheck ? 0 : stale.length} written`);
