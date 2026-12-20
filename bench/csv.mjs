import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { cold, random, warm, weigh } from './lib.mjs';
import { codeFact, packageFact } from './pkg-facts.mjs';
import Papa from 'papaparse';
import { parse as csvParse } from 'csv-parse/sync';
import { inferSchema, initParser } from 'udsv';

const ROOT = new URL('../', import.meta.url);

/** The project's own readCsvRecords (papaparse with its exact options, BOM and line-break handling around it). */
async function projectReader() {
  const file = new URL('vendor/jellykit/engines/csv-json-engine.ts', ROOT);
  const { readFileSync } = await import('node:fs');
  const { outputFiles } = await build({
    stdin: { contents: `${readFileSync(file, 'utf8')}\nexport { readCsvRecords };`, loader: 'ts', resolveDir: fileURLToPath(new URL('.', file)) },
    bundle: true, write: false, platform: 'node', format: 'esm', logLevel: 'error',
    banner: { js: `import { createRequire } from 'node:module'; const require = createRequire(${JSON.stringify(import.meta.url)});` }
  });
  const { readCsvRecords } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
  return (text, d) => {
    const { records, errors } = readCsvRecords(text.startsWith('\uFEFF') ? text.slice(1) : text, d);
    return { rows: records, errors: errors.length, codes: errors.map((e) => e.code) };
  };
}

const parsers = (project) => ({
  papaparse: project,
  'csv-parse': (text, d) => ({ rows: csvParse(text, { delimiter: d, bom: true, relax_column_count: true, skip_empty_lines: false }), errors: 0 }),
  udsv: (text, d) => ({ rows: initParser(inferSchema(/[\r\n]/.test(text) ? text : `${text}\n`, { col: d, row: null, header: () => [] })).stringArrs(text), errors: 0 })
});

const quote = (cell, d) => (/["\r\n]/.test(cell) || cell.includes(d) ? `"${cell.replaceAll('"', '""')}"` : cell);
const ownWrite = (rows, d, nl) => rows.map((cells) => (cells.length === 1 && cells[0] === '' ? '""' : cells.map((cell) => quote(cell, d)).join(d))).join(nl);
const OWN_SOURCE = `const quote = ${quote};\nconst ownWrite = ${ownWrite};`;
const writers = {
  'papaparse unparse, one row at a time': (rows, d, nl) => rows.map((cells) => (cells.length === 1 && cells[0] === '' ? '""' : Papa.unparse([cells], { delimiter: d, quotes: false, newline: nl }))).join(nl),
  'papaparse unparse, whole table': (rows, d, nl) => Papa.unparse(rows, { delimiter: d, quotes: false, newline: nl }),
  'own quoting function': ownWrite
};

/** A strict reader of RFC 4180 that the test writes itself, to judge what the writers produce. */
function refParse(text, d) {
  const rows = [];
  let row = [];
  let i = 0;
  while (i < text.length) {
    let cell = '';
    if (text[i] === '"') {
      i++;
      for (;;) {
        const close = text.indexOf('"', i);
        if (close < 0) throw new Error('open quote');
        cell += text.slice(i, close);
        i = close + 1;
        if (text[i] !== '"') break;
        cell += '"';
        i++;
      }
    } else {
      let end = i;
      while (end < text.length && text[end] !== '\n' && !text.startsWith(d, end)) end++;
      cell = text.slice(i, end).replace(/\r$/, '');
      i = end;
    }
    row.push(cell);
    if (text.startsWith(d, i)) {
      i += d.length;
      if (i >= text.length) row.push('');
    } else if (text.startsWith('\r\n', i) || text[i] === '\n' || i >= text.length) {
      i += text[i] === '\n' ? 1 : text.startsWith('\r\n', i) ? 2 : 0;
      rows.push(row);
      row = [];
    } else throw new Error('text after a closing quote');
    if (i >= text.length && row.length) rows.push(row);
  }
  return rows;
}

const DELIMITERS = [',', ';', '\t', '|', ' '];

function makeCases() {
  const rnd = random(2024);
  const pick = (list) => list[rnd(list.length)];
  const kinds = ['plain', 'special', 'spaces', 'empties', 'lone empty', 'one column', 'ragged', 'unicode', 'crlf', 'bom', 'mixed', 'long cells'];
  const cases = [];
  for (let n = 0; n < 20400; n++) {
    const kind = kinds[n % kinds.length];
    const d = kind === 'plain' || n % 3 ? pick(DELIMITERS) : ',';
    const pieces = {
      plain: ['a', 'b', 'x1', '42', 'abc'],
      special: ['a', '"', d, '\n', '\r\n', '\r', '""', 'b', "'", '\\'],
      spaces: ['a', ' ', '  ', 'b c', ' x'],
      empties: ['', '', '', 'a'],
      unicode: ['é', '日本', '😀', 'ñ', 'a', '\u00a0', '\u2028'],
      mixed: ['a', ' ', '"', d, '\n', '', 'é', '😀', '\r\n', '""']
    }[kind] ?? ['a', 'b', ' ', '"', d, '\n', '', 'é'];
    const cell = () => (kind === 'long cells' && !rnd(3) ? 'ab,"\n'.repeat(1 + rnd(400)).slice(0, 1 + rnd(2000)) : Array.from({ length: kind === 'plain' ? 1 + rnd(2) : rnd(6) }, () => pick(pieces)).join(''));
    const cols = kind === 'one column' || kind === 'lone empty' ? 1 : 1 + rnd(5);
    const rows = Array.from({ length: kind === 'lone empty' && !rnd(2) ? 1 : 1 + rnd(kind === 'long cells' ? 4 : 8) }, () => Array.from({ length: kind === 'ragged' ? 1 + rnd(5) : cols }, () => (kind === 'lone empty' && rnd(3) ? '' : cell())));
    const crlf = kind === 'crlf' || (kind === 'mixed' && !rnd(4));
    const nl = crlf ? '\r\n' : '\n';
    if (crlf) rows.forEach((cells, r) => (rows[r] = cells.map((c) => c.replaceAll('\r', ''))));
    const body = ownWrite(rows, d, nl) + (rnd(2) ? nl : '');
    cases.push({ kind, d, nl, rows, text: (kind === 'bom' || (kind === 'mixed' && !rnd(5)) ? '\uFEFF' : '') + body });
  }
  return cases;
}

function makeBroken() {
  const rnd = random(77);
  const cases = [];
  const kinds = {
    'quote opened and never closed': (c) => `"${c}`,
    'quote inside an unquoted cell': (c) => `${c}"${c}`,
    'text after the closing quote': (c) => `"${c}"x`,
    'space before the opening quote': (c) => ` "${c}"`
  };
  for (let n = 0; n < 3200; n++) {
    const [kind, damage] = Object.entries(kinds)[n % 4];
    const rows = Array.from({ length: 1 + rnd(5) }, () => Array.from({ length: 2 + rnd(3) }, () => `v${rnd(100)}`));
    const r = rnd(rows.length);
    const c = rnd(rows[r].length);
    const text = rows.map((cells, i) => cells.map((cell, j) => (i === r && j === c ? damage(cell) : cell)).join(',')).join('\n') + (rnd(2) ? '\n' : '');
    cases.push({ kind, text });
  }
  return cases;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const attempt = (run, ...args) => {
  try {
    return run(...args);
  } catch (error) {
    return { threw: `${error.code ?? error.name}: ${error.message.slice(0, 70)}` };
  }
};
const show = (value) => JSON.stringify(value)?.slice(0, 160);

const PROBES = [
  ['a\nb\n', ','], ['a\n\n\nb\n', ','], ['a,b\n1\n1,2,3\n', ','], ['a,b\r\n1,2\r\n', ','], ['"a\r\nb",c\r\n"d",e\r\n', ','], ['a,b"c,d', ','], ['"a"b,c\n', ','], ['a,"b', ','], ['a,b', ','], ['', ','], ['"x"', ',']
];

function countFunctionCalls(run) {
  const Real = globalThis.Function;
  let count = 0;
  globalThis.Function = new Proxy(Real, { construct: (target, args) => (count++, Reflect.construct(target, args)) });
  try {
    run();
  } finally {
    globalThis.Function = Real;
  }
  return count;
}

function hostileInputs() {
  return [
    ['200,000 quotes in a row, opened and never closed', `"${'"a'.repeat(100000)}`],
    ['one cell of 1,000,000 characters', 'x'.repeat(1e6)],
    ['one row of 100,000 empty cells', ','.repeat(1e5)],
    ['100,000 lines of one empty line', '\n'.repeat(1e5)],
    ['a quote opened, then 100,000 lines of text', `"${'line,with,commas\n'.repeat(1e5)}`],
    ['30,000 cells of doubled quotes', Array.from({ length: 30000 }, () => '"""a"""').join(',')]
  ];
}

export default async function ({ quick, times }) {
  const project = await projectReader();
  const readers = parsers(project);
  const valid = makeCases();
  const broken = makeBroken();
  const sources = { papaparse: 'papaparse', 'csv-parse': 'csv-parse', udsv: 'udsv' };
  const out = [];

  for (const [name, read] of Object.entries(readers)) {
    const failures = {};
    const examples = {};
    let passed = 0;
    for (const { kind, d, text, rows } of valid) {
      const got = attempt(read, text, d);
      if (!got.threw && !got.errors && same(got.rows, rows)) passed++;
      else {
        failures[kind] = (failures[kind] ?? 0) + 1;
        examples[kind] ??= `${kind}, delimiter ${show(d)}: input ${show(text)} expected ${show(rows)} got ${show(got.threw ?? (got.errors ? { errors: got.codes } : got.rows))}`;
      }
    }
    const silent = {};
    const accidental = {};
    const sample = {};
    for (const { kind, text } of broken) {
      const got = attempt(read, text, ',');
      const reported = got.threw || got.errors;
      if (reported) {
        passed++;
        if (got.threw && /^(TypeError|RangeError)/.test(got.threw)) accidental[kind] = (accidental[kind] ?? 0) + 1;
      } else {
        silent[kind] = (silent[kind] ?? 0) + 1;
        sample[kind] ??= `${kind}: input ${show(text)} accepted silently as ${show(got.rows)}`;
      }
    }
    const probes = PROBES.map(([text, d]) => {
      const got = attempt(read, text, d);
      return `${show(text)} -> ${show(got.threw ? `THROWS ${got.threw}` : got.errors ? { rows: got.rows, errors: got.codes } : got.rows)}`;
    });
    const list = (counts, total) => Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ') || 'none';
    const differences = [
      `valid tables wrong or refused, by kind (of ${valid.length / 12} each): ${list(failures)}`,
      ...Object.values(examples).slice(0, 3),
      `broken quotes accepted silently (of ${broken.length / 4} each): ${list(silent)}${Object.keys(accidental).length ? `; reported only by a crash (TypeError): ${list(accidental)}` : ''}`,
      ...Object.values(sample).slice(0, 2),
      `probes: ${probes.slice(0, 6).join(' | ')}`
    ].map((s) => s.slice(0, 900)).slice(0, 10);
    const probesRest = probes.slice(6).join(' | ');
    if (probesRest) differences[Math.min(differences.length, 9)] = `more probes: ${probesRest}`.slice(0, 900);

    const hostile = hostileInputs().map(([label, text]) => {
      const got = attempt(read, text, ',');
      return `${label}: ${got.threw ? `threw ${got.threw}` : `finished, ${got.rows.length} record(s), ${got.errors} error(s)`}`;
    });
    const proto = (() => {
      const text = '__proto__,constructor,a\n1,2,3\n';
      try {
        const rows = name === 'papaparse' ? Papa.parse(text, { header: true, delimiter: ',' }).data : name === 'csv-parse' ? csvParse(text, { columns: true }) : initParser(inferSchema(text)).stringObjs(text);
        const changed = Object.getPrototypeOf(rows[0]) !== Object.prototype;
        return `a header named __proto__ (header mode, which Toolset does not use): record prototype ${changed ? 'CHANGED' : 'unchanged'}, Object.prototype ${Object.keys(Object.prototype).length ? 'POLLUTED' : 'clean'}, own keys ${Object.keys(rows[0])}`;
      } catch (error) {
        return `a header named __proto__ (header mode): threw ${error.message.slice(0, 60)}`;
      }
    })();
    const nodeFunction = countFunctionCalls(() => valid.slice(0, 300).forEach(({ text, d }) => attempt(read, text, d)));
    out.push({
      name: `${name} (parse)`, key: name, passed, total: valid.length + broken.length, differences,
      security: [codeFact(sources[name]), `Function constructor called ${nodeFunction} time(s) while parsing 300 tables (stringArrs / default path)`, packageFact(sources[name]), ...hostile, proto, 'no size or depth limit in any of them: memory grows with the input'].map((s) => s.slice(0, 600))
    });
  }

  const sizes = { '1 KB': 1000, '1 MB': 1e6 };
  const rnd = random(11);
  const tableOf = (bytes) => {
    const rows = [];
    for (let size = 0; size < bytes; ) {
      const row = [`${rnd(1e6)}`, `name ${rnd(500)}`, `last, first ${rnd(99)}`, `say "hi" ${rnd(9)}`, '', `${rnd(1e4) / 100}`, `2026-0${1 + rnd(9)}-1${rnd(10)}`, `line one\nline ${rnd(9)}`];
      rows.push(row);
      size += row.join(',').length + 4;
    }
    return rows;
  };
  const tables = Object.fromEntries(Object.entries(sizes).map(([name, bytes]) => [name, tableOf(bytes)]));
  const texts = Object.fromEntries(Object.entries(tables).map(([name, rows]) => [name, ownWrite(rows, ',', '\n') + '\n']));
  const smallRows = tables['1 KB'];

  const result = out.map((entry) => ({ name: entry.name, correct: { passed: entry.passed, total: entry.total }, differences: entry.differences, security: entry.security }));
  const imports = { papaparse: ["import Papa from 'papaparse'; globalThis.use = Papa;", "Papa.parse(text, { delimiter: ',', newline: '\\n', header: false, skipEmptyLines: false })"], 'csv-parse': ["import { parse } from 'csv-parse/sync'; globalThis.use = parse;", "parse(text, { delimiter: ',', bom: true, relax_column_count: true })"], udsv: ["import { inferSchema, initParser } from 'udsv'; globalThis.use = initParser;", "initParser(inferSchema(text, { col: ',', row: null, header: () => [] })).stringArrs(text)"] };
  if (!quick) {
    for (const [i, entry] of out.entries()) {
      const [line, call] = imports[entry.key];
      result[i].weight = await weigh(line);
      result[i].cold = cold(`${line}\nconst text = ${JSON.stringify(texts['1 KB'])};\n${call};`, times);
      result[i].warm = {};
      for (const name of Object.keys(sizes)) result[i].warm[`parse ${name}`] = await warm(() => readers[entry.key](texts[name], ','), times);
    }
  }

  const wrote = [];
  const unparseLines = { 'papaparse unparse, one row at a time': ["import Papa from 'papaparse'; globalThis.use = Papa;", 'rows.map((cells) => Papa.unparse([cells], { delimiter: ",", quotes: false, newline: "\\n" })).join("\\n")'], 'papaparse unparse, whole table': ["import Papa from 'papaparse'; globalThis.use = Papa;", 'Papa.unparse(rows, { delimiter: ",", quotes: false, newline: "\\n" })'], 'own quoting function': [`${OWN_SOURCE}\nglobalThis.use = ownWrite;`, 'ownWrite(rows, ",", "\\n")'] };
  for (const [name, write] of Object.entries(writers)) {
    const wrong = {};
    const example = {};
    let passed = 0;
    let notMinimal = 0;
    let firstNotMinimal;
    for (const { kind, d, nl, rows } of valid) {
      const got = attempt(write, rows, d, nl);
      const back = got.threw ? got : attempt(refParse, got, d);
      if (!back.threw && same(back, rows)) {
        passed++;
        if (got !== ownWrite(rows, d, nl)) (notMinimal++, (firstNotMinimal ??= `${show(rows)} delimiter ${show(d)}: writes ${show(got)}, the reference writes ${show(ownWrite(rows, d, nl))}`));
      } else {
        wrong[kind] = (wrong[kind] ?? 0) + 1;
        example[kind] ??= `${kind}, delimiter ${show(d)}: table ${show(rows)} written as ${show(got)} which reads back as ${show(back.threw ?? back)}`;
      }
    }
    const escaped = attempt(write, [['=1+1', '@x', '+3', '-2', '\tcmd']], ',', '\n');
    const differences = [
      `tables that do not read back equal through a strict reader, by kind (of ${valid.length / 12} each): ${Object.entries(wrong).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}`,
      ...Object.values(example).slice(0, 4),
      `valid output that is not the minimal-quoting text (extra quotes): ${notMinimal} of ${valid.length}${firstNotMinimal ? `, e.g. ${firstNotMinimal}` : ''}`,
      `cells starting with = @ + - or a tab: ${show(escaped)} (no formula protection in any of them by default)`
    ].map((s) => s.slice(0, 900));
    const hostileRows = [Array.from({ length: 1e5 }, () => '"')];
    const hostile = attempt(write, hostileRows, ',', '\n');
    const entry = {
      name: `${name} (write)`, correct: { passed, total: valid.length }, differences,
      security: [name.startsWith('own') ? 'no dynamic code: a 3-line function (Function constructor not used)' : codeFact('papaparse'), name.startsWith('own') ? '0 packages' : packageFact('papaparse'), `one row of 100,000 cells of a single quote: ${hostile.threw ? `threw ${hostile.threw}` : `finished, ${hostile.length} characters`}`, 'writers only read cells as strings: no keys, no prototype involved']
    };
    if (!quick) {
      const [line, call] = unparseLines[name];
      entry.weight = await weigh(line);
      entry.cold = cold(`${line}\nconst rows = ${JSON.stringify(smallRows)};\n${call};`, times);
      entry.warm = {};
      for (const [size, rows] of Object.entries(tables)) entry.warm[`write ${size}`] = await warm(() => write(rows, ',', '\n'), times);
    }
    wrote.push(entry);
  }

  return {
    title: 'CSV: reading and writing',
    job: 'Reading: Papa.parse(source, { delimiter, newline: "\\n", header: false, skipEmptyLines: false }) at vendor/jellykit/engines/csv-json-engine.ts:291, after the project strips the BOM and normalises record breaks, then drops the last empty record and reports parsed.errors. Writing: Papa.unparse([cells], { delimiter, quotes, newline }) once per row at :454, with "" for a lone empty cell. The papaparse (parse) candidate is the real readCsvRecords of the project, bundled from the source file.',
    candidates: [...result, ...wrote]
  };
}
