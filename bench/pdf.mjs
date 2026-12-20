import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateSync, inflateSync } from 'node:zlib';
import { build } from 'esbuild';
import pdfLibMaker from 'pdf-lib';
import { cold, random, warm, weigh } from './lib.mjs';

const root = join(import.meta.dirname, '..');
const examples = join(root, 'docs', 'examples');
const work = mkdtempSync(join(tmpdir(), 'bench-pdf-'));
const q = JSON.stringify;
const squash = (text) => text.replace(/\s+/g, '');
const brief = (error) => String(error?.message ?? error).split('\n')[0].slice(0, 90);

// ---------------------------------------------------------------- test files
const { PDFDocument: Maker, StandardFonts, degrees, PDFName } = pdfLibMaker;
const rnd = random(7);
const turns = Array.from({ length: 20 }, () => [0, 90, 180, 270][rnd(4)]);

async function made(count, label, { rot = () => 0, objectStreams = true, accents = false, decorate } = {}) {
  const doc = await Maker.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = [];
  for (let i = 0; i < count; i++) {
    const page = doc.addPage([300, 200]);
    const text = `${label} page ${i + 1}${accents ? ' é ü n° 5' : ''}`;
    page.drawText(text, { x: 20, y: 100, size: 14, font });
    page.setRotation(degrees(rot(i)));
    decorate?.(doc, page, i, font);
    pages.push({ text: squash(text), rot: rot(i) });
  }
  return { bytes: new Uint8Array(await doc.save({ useObjectStreams: objectStreams })), pages };
}

function raw(objects, extra = '') {
  let out = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const table = offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${table}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R${extra} >>\nstartxref\n${out.length}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(out, 'latin1'));
}
const stream = (data, dict = '') => `<< ${dict} /Length ${data.length} >>\nstream\n${data}\nendstream`;
const helvetica = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
const small = (objects) => [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
  helvetica,
  stream('BT /F1 14 Tf 20 100 Td (Hostile) Tj ET'),
  ...objects
];
const hostile = () => {
  const fill = (n) => ' '.repeat(n);
  const objectStream = (n) => {
    const data = `6 0 ${fill(n)}null`;
    const packed = deflateSync(Buffer.from(data)).toString('latin1');
    return stream(packed, '/Type /ObjStm /N 1 /First 4 /Filter /FlateDecode');
  };
  const content = deflateSync(Buffer.from(`BT /F1 14 Tf 20 100 Td (Hostile) Tj ET\n${fill(64e6)}`)).toString('latin1');
  const prevLoop = raw(small([]));
  const where = /startxref\n(\d+)/.exec(Buffer.from(prevLoop).toString('latin1'))[1];
  const bombContent = small([]);
  bombContent[4] = stream(content, '/Filter /FlateDecode');
  const cycle = small([]);
  cycle[1] = '<< /Type /Pages /Kids [2 0 R 3 0 R] /Count 2 >>';
  const lie = small([]);
  lie[1] = '<< /Type /Pages /Kids [3 0 R] /Count 4000000000 >>';
  const deep = small([]);
  deep[2] = deep[2].replace(' >>', ` /X ${'['.repeat(20000)}${']'.repeat(20000)} >>`);
  const proto = small([]);
  proto[2] = proto[2].replace(' >>', ' /__proto__ << /polluted true >> /constructor << /prototype << /polluted true >> >> >>');
  proto[0] = '<< /Type /Catalog /Pages 2 0 R /__proto__ << /polluted true >> >>';
  return {
    'page tree that contains itself': raw(cycle),
    'xref /Prev pointing at itself': raw(small([]), ` /Prev ${where}`),
    'keys __proto__ and constructor': raw(proto, ' /Info << /__proto__ << /polluted true >> >>'),
    'arrays nested 20000 deep': raw(deep),
    '/Count of 4 billion': raw(lie),
    'object stream of 32 MB blanks': raw(small([objectStream(32e6)])),
    'page content of 64 MB blanks': raw(bombContent)
  };
};

function rawText(bytes) {
  const text = Buffer.from(bytes).toString('latin1');
  const unescape = (s) => s.replace(/\\([0-7]{1,3}|.)/g, (_, c) => (/^[0-7]+$/.test(c) ? String.fromCharCode(parseInt(c, 8)) : c));
  const found = [];
  for (const { 0: opening, index } of text.matchAll(/(?<!end)stream\r?\n/g)) {
    const head = text.slice(Math.max(0, index - 400), index).split(/\bobj\b/).pop();
    if (/\/Subtype\s*\/(Form|Image)/.test(head)) continue;
    const from = index + opening.length;
    const length = Number(/\/Length (\d+)(?! \d+ R)/.exec(head)?.[1]);
    const body = text.slice(from, length ? from + length : text.indexOf('endstream', from));
    let data = body;
    try { data = inflateSync(Buffer.from(body, 'latin1')).toString('latin1'); } catch { /* not packed */ }
    for (const { 1: shown } of data.matchAll(/(\[[^\]]*\]|\((?:\\.|[^\\)])*\)|<[0-9A-Fa-f\s]*>)\s*T[jJ]/g)) {
      for (const { 1: literal, 2: hex } of shown.matchAll(/\(((?:\\.|[^\\)])*)\)|<([0-9A-Fa-f\s]*)>/g)) found.push(literal === undefined ? Buffer.from(hex.replace(/\s/g, ''), 'hex').toString('latin1') : unescape(literal));
    }
  }
  return squash(found.join(''));
}

let fixtureSet;
async function fixtures() {
  fixtureSet ??= (async () => {
    const list = [];
    const add = (name, kind, made, extra = {}) => list.push({ name, kind, ...made, ...extra });
    const plain = await made(3, 'plain', { rot: (i) => [0, 90, 180][i], accents: true });
    const classic = await made(20, 'classic', { rot: (i) => turns[i], objectStreams: false });
    const big = await made(200, 'big', { rot: (i) => (i % 7 === 0 ? 90 : 0) });
    const form = await made(2, 'form', {
      decorate: (doc, page, i) => {
        const f = doc.getForm();
        f.createTextField(`name${i}`).addToPage(page, { x: 20, y: 40, width: 120, height: 20 });
        f.getTextField(`name${i}`).setText('Jean');
        f.createCheckBox(`ok${i}`).addToPage(page, { x: 160, y: 40, width: 15, height: 15 });
        const choice = f.createDropdown(`pick${i}`);
        choice.addOptions(['a', 'b']);
        choice.addToPage(page, { x: 190, y: 40, width: 60, height: 20 });
      }
    });
    const annots = await made(2, 'annots', {
      decorate: (doc, page) => {
        const { context } = doc;
        const link = context.register(context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [20, 90, 120, 120], Border: [0, 0, 1], A: { S: 'URI', URI: context.obj('https://example.com') } }));
        const note = context.register(context.obj({ Type: 'Annot', Subtype: 'Text', Rect: [200, 150, 220, 170], Contents: context.obj('note') }));
        page.node.set(PDFName.of('Annots'), context.obj([link, note]));
      }
    });
    const inherited = {
      bytes: raw([
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 /MediaBox [0 0 300 200] /Rotate 90 /Resources << /Font << /F1 5 0 R >> >> >>',
        '<< /Type /Page /Parent 2 0 R /Contents 6 0 R >>',
        '<< /Type /Page /Parent 2 0 R /Contents 7 0 R >>',
        helvetica,
        stream('BT /F1 18 Tf 20 100 Td (Inherited one) Tj ET'),
        stream('BT /F1 18 Tf 20 100 Td [(Inher) -15 (ited)] TJ 0 -20 Td (two \\351\\350) Tj ET')
      ]),
      pages: [{ text: 'Inheritedone', rot: 90 }, { text: 'Inheritedtwoéè', rot: 90 }]
    };
    for (const [name, found] of Object.entries({ plain, classic, big, form, annots, inherited })) add(name, 'good', found);
    for (const file of readdirSync(examples).filter((f) => f.endsWith('.pdf'))) add(file.replace('.pdf', ''), 'example', { bytes: new Uint8Array(readFileSync(join(examples, file))) });

    const latin = (bytes, change) => new Uint8Array(Buffer.from(change(Buffer.from(bytes).toString('latin1')), 'latin1'));
    add('damaged xref', 'bad', { bytes: latin(classic.bytes, (s) => s.replace(/startxref\s+\d+/, 'startxref\n99999')), pages: classic.pages });
    add('damaged object', 'bad', { bytes: latin(classic.bytes, (s) => { const at = [...s.matchAll(/endobj/g)][9].index; return `${s.slice(0, at)}endobx${s.slice(at + 6)}`; }), pages: classic.pages });
    add('truncated at 60%', 'bad', { bytes: big.bytes.slice(0, Math.floor(big.bytes.length * 0.6)), pages: big.pages });
    add('truncated classic at 70%', 'bad', { bytes: classic.bytes.slice(0, Math.floor(classic.bytes.length * 0.7)), pages: classic.pages });
    try {
      const { encryptPDF } = await import(pathToFileURL(join(root, 'node_modules/@pdfsmaller/pdf-encrypt-lite/dist/index.mjs')).href);
      add('encrypted, opens without password', 'bad', { bytes: new Uint8Array(await encryptPDF(plain.bytes, '', { ownerPassword: 'owner' })), pages: plain.pages });
      add('encrypted, password needed', 'locked', { bytes: new Uint8Array(await encryptPDF(plain.bytes, 'secret', { ownerPassword: 'owner' })), pages: plain.pages, password: 'secret' });
    } catch (error) {
      add('encryption not available', 'skip', { bytes: new Uint8Array(), pages: [], why: brief(error) });
    }
    return list.filter((f) => f.kind !== 'skip');
  })();
  return fixtureSet;
}

// ---------------------------------------------------------------- pdf.js, used here as the independent reader
const checkerMain = import.meta.resolve('pdfjs-4/legacy/build/pdf.mjs');
const checkerWorker = import.meta.resolve('pdfjs-4/legacy/build/pdf.worker.mjs');

const folder = (main, name) => fileURLToPath(new URL(`../../${name}/`, main)).replaceAll('\\', '/');
async function openPdf(main, worker, bytes, password, extra) {
  const lib = await import(main);
  delete globalThis.pdfjsWorker;
  lib.GlobalWorkerOptions.workerSrc = worker;
  const task = lib.getDocument({
    data: bytes.slice(), cMapUrl: folder(main, 'cmaps'), cMapPacked: true, standardFontDataUrl: folder(main, 'standard_fonts'),
    wasmUrl: folder(main, 'wasm'), useWorkerFetch: false, verbosity: 0, stopAtErrors: true, ...(password !== undefined && { password }), ...extra
  });
  try {
    return { lib, task, doc: await task.promise };
  } catch (error) {
    await task.destroy();
    throw error;
  }
}
async function pageText(page) {
  const content = await page.getTextContent({ disableNormalization: true });
  return content.items.filter((item) => 'str' in item).map((item) => item.str + (item.hasEOL ? '\n' : '')).join('');
}
async function readAll(main, worker, bytes, password) {
  const { task, doc } = await openPdf(main, worker, bytes, password);
  try {
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      pages.push({ text: squash(await pageText(page)), rot: page.rotate });
    }
    return pages;
  } finally {
    await task.destroy();
  }
}
const inspect = (bytes, password) => readAll(checkerMain, checkerWorker, bytes, password);

function mismatch(got, want, rotation = true) {
  if (got.length !== want.length) return `${got.length} pages, expected ${want.length}`;
  for (let i = 0; i < want.length; i++) {
    if (got[i].text !== want[i].text) return `page ${i + 1} text "${got[i].text.slice(0, 40)}", expected "${want[i].text.slice(0, 40)}"`;
    if (rotation && got[i].rot !== want[i].rot) return `page ${i + 1} rotation ${got[i].rot}, expected ${want[i].rot}`;
  }
  return null;
}

// ---------------------------------------------------------------- pdf-lib family: what the editing tools do
const open = (L, bytes) => L.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
async function copyRotate(L, bytes) {
  const source = await open(L, bytes);
  const out = await L.PDFDocument.create();
  for (const page of await out.copyPages(source, source.getPageIndices())) {
    page.setRotation(L.degrees((page.getRotation().angle + 90) % 360));
    out.addPage(page);
  }
  return out.save();
}
async function copyReversed(L, bytes) {
  const source = await open(L, bytes);
  const out = await L.PDFDocument.create();
  for (const page of await out.copyPages(source, source.getPageIndices().reverse())) out.addPage(page);
  return out.save();
}
async function rotateInPlace(L, bytes) {
  const doc = await open(L, bytes);
  for (const page of doc.getPages()) page.setRotation(L.degrees((page.getRotation().angle + 270) % 360));
  return doc.save();
}
async function merge(L, [first, second]) {
  const out = await L.PDFDocument.create();
  for (const bytes of [first, second]) {
    const source = await open(L, bytes);
    for (const page of await out.copyPages(source, source.getPageIndices())) out.addPage(page);
  }
  return out.save();
}
const operations = {
  'copy all pages, rotate 90, save': { run: copyRotate, want: (p) => p.map((x) => ({ ...x, rot: (x.rot + 90) % 360 })) },
  'copy pages in reverse order, save': { run: copyReversed, want: (p) => p.toReversed() },
  'rotate in place by -90, save': { run: rotateInPlace, want: (p) => p.map((x) => ({ ...x, rot: (x.rot + 270) % 360 })) }
};

const NAMES = 'PDFArray PDFBool PDFCheckBox PDFDict PDFDocument PDFDropdown PDFHexString PDFInvalidObject PDFName PDFNull PDFNumber PDFObjectCopier PDFOptionList PDFPage PDFPageLeaf PDFPageTree PDFRadioGroup PDFRawStream PDFRef PDFSignature PDFStream PDFString PDFTextField PageSizes StandardFonts concatTransformationMatrix decodePDFRawStream degrees drawObject popGraphicsState pushGraphicsState rgb'.split(' ');
const editors = [
  { name: 'pdf-lib 1.17.1, CommonJS main (bundled today)', from: 'pdf-lib' },
  { name: 'pdf-lib 1.17.1, ES build (es/index.js)', from: 'pdf-lib/es/index.js' },
  { name: '@cantoo/pdf-lib 2.11.1', from: '@cantoo/pdf-lib' }
];

async function bundled(editor) {
  const file = join(work, `${editor.from.replace(/\W+/g, '-')}.mjs`);
  if (!existsSync(file)) {
    await build({
      stdin: { contents: `export { ${NAMES.join(', ')} } from '${editor.from}';`, resolveDir: import.meta.dirname },
      bundle: true, outfile: file, platform: 'node', format: 'esm', minifySyntax: true, minifyWhitespace: true, logLevel: 'error',
      banner: { js: "import { createRequire as r } from 'node:module'; const require = r(import.meta.url);" }
    });
  }
  return pathToFileURL(file).href;
}

const sourcesOf = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sourcesOf(join(dir, e.name)) : /\.(c|m)?js$/.test(e.name) ? [join(dir, e.name)] : []));
const dynamicCode = (dir) => sourcesOf(dir).reduce((n, file) => n + (readFileSync(file, 'utf8').match(/\bnew Function\s*\(|\beval\s*\(/g)?.length ?? 0), 0);
function packageDir(name, from) {
  for (let dir = from; ; dir = dirname(dir)) {
    const found = join(dir, 'node_modules', name);
    if (existsSync(join(found, 'package.json'))) return found;
    if (dirname(dir) === dir) return null;
  }
}
function closure(name, from = import.meta.dirname, seen = new Map()) {
  const dir = packageDir(name, from);
  if (!dir || seen.has(dir)) return seen;
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  seen.set(dir, `${manifest.name}@${manifest.version}`);
  for (const dep of Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies })) closure(dep, dir, seen);
  return seen;
}
const optionalInstalled = (name) => Object.keys(JSON.parse(readFileSync(join(packageDir(name, import.meta.dirname), 'package.json'), 'utf8')).optionalDependencies ?? {}).filter((dep) => packageDir(dep, packageDir(name, import.meta.dirname)));

function runChild(code, ...args) {
  const started = performance.now();
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', code, ...args], { encoding: 'utf8', timeout: 25000, maxBuffer: 1 << 24 });
  const spent = Math.round(performance.now() - started);
  if (run.error?.code === 'ETIMEDOUT') return 'no answer after 25 s (killed)';
  if (run.status !== 0) return `process failed (exit ${run.status}): ${(run.stderr.split('\n').find((l) => /Error/.test(l)) ?? '').slice(0, 80)}`;
  const answer = JSON.parse(run.stdout.trim().split('\n').pop());
  return { ...answer, spent };
}
const guard = `const base = Object.getOwnPropertyNames(Object.prototype).length; const dirty = () => ({}).polluted !== undefined || Object.getOwnPropertyNames(Object.prototype).length !== base;`;

function editHostile(bundle, files) {
  const code = `import { readFileSync } from 'node:fs'; ${guard} const [bundle, file] = process.argv.slice(1); const L = await import(bundle); const open = ${open}; const copyRotate = ${copyRotate};
    let answer; try { const out = await copyRotate(L, new Uint8Array(readFileSync(file))); answer = { ok: true, pages: (await L.PDFDocument.load(out)).getPageCount() }; } catch (e) { answer = { ok: false, error: String(e.message).split('\\n')[0].slice(0, 70) }; }
    console.log(JSON.stringify({ ...answer, dirty: dirty() }));`;
  return Object.entries(files).map(([name, file]) => {
    const got = runChild(code, bundle, file);
    if (typeof got === 'string') return `${name}: ${got}`;
    return `${name}: ${got.ok ? `copied, ${got.pages} page(s)` : `refused ("${got.error}")`}${got.dirty ? ', OBJECT PROTOTYPE CHANGED' : ''}`;
  });
}

async function editSide(quick) {
  const files = await fixtures();
  const merges = [['plain', 'classic'], ['form', 'annots'], ['contrat', 'contrat-v2'], ['inherited', 'rapport']].map(([a, b]) => [files.find((f) => f.name === a), files.find((f) => f.name === b)]);
  for (const f of files.filter((f) => f.kind === 'example')) f.pages = await inspect(f.bytes);
  const hostileFiles = Object.fromEntries(Object.entries(hostile()).map(([name, bytes]) => [name, (writeFileSync(join(work, `${name.replace(/\W+/g, '-')}.pdf`), bytes), join(work, `${name.replace(/\W+/g, '-')}.pdf`))]));

  const results = [];
  for (const editor of editors) {
    const url = await bundled(editor);
    const L = await import(url);
    const outcomes = new Map();
    const cases = [];
    const attempt = async (key, input, run, wanted, lenient) => {
      let outcome;
      try {
        const out = await run(L, input);
        const got = await inspect(out);
        const why = mismatch(got, wanted);
        outcome = why ? { kind: 'wrong', detail: why } : { kind: 'ok' };
      } catch (error) {
        outcome = { kind: 'error', detail: `threw "${brief(error)}"` };
      }
      outcome.pass = outcome.kind === 'ok' || (lenient && outcome.kind === 'error');
      outcomes.set(key, outcome);
      cases.push({ key, outcome });
    };
    for (const f of files) {
      for (const [opName, op] of Object.entries(operations)) {
        if (f.kind === 'locked') continue;
        await attempt(`${f.name} / ${opName}`, f.bytes, op.run, op.want(f.pages), f.kind === 'bad');
      }
    }
    for (const [a, b] of merges) await attempt(`${a.name} + ${b.name} / merge`, [a.bytes, b.bytes], merge, [...a.pages, ...b.pages]);
    for (const f of files.filter((x) => x.kind === 'locked')) {
      let outcome;
      try { await copyRotate(L, f.bytes); outcome = { kind: 'ok', detail: 'accepted without the password' }; } catch (error) { outcome = { kind: 'error', detail: `threw "${brief(error)}"` }; }
      const wrong = outcome.kind === 'ok';
      outcomes.set(`${f.name} / copy all pages, rotate 90, save`, { kind: wrong ? 'wrong' : 'error', detail: outcome.detail, pass: !wrong });
      cases.push({ key: `${f.name} / copy`, outcome: { kind: wrong ? 'wrong' : 'error', detail: outcome.detail, pass: !wrong } });
    }
    const passed = cases.filter((c) => c.outcome.pass).length;
    const result = { name: editor.name, correct: { passed, total: cases.length }, outcomes, failures: cases.filter((c) => !c.outcome.pass) };

    const withPassword = files.find((f) => f.kind === 'locked');
    result.passwordNote = await (async () => {
      try {
        const doc = await L.PDFDocument.load(withPassword.bytes, { password: 'secret', updateMetadata: false });
        const out = await doc.save();
        return `load with { password: "secret" } and no ignoreEncryption: opened, saved text ${mismatch(await inspect(out), withPassword.pages) ?? 'identical'}`;
      } catch (error) {
        return `load with { password: "secret" } and no ignoreEncryption: threw "${brief(error)}"`;
      }
    })();

    const sources = editor.from.startsWith('@cantoo') ? [join(packageDir('@cantoo/pdf-lib', import.meta.dirname), 'cjs'), join(packageDir('@cantoo/pdf-lib', import.meta.dirname), 'es')] : [join(packageDir('pdf-lib', import.meta.dirname), editor.from.includes('/es/') ? 'es' : 'cjs')];
    const installed = [...closure(editor.from.split('/es/')[0].replace(/\/es$/, ''), import.meta.dirname).values()];
    result.security = [
      `"new Function(" or "eval(" in ${sources.map((s) => s.split(/[\\/]node_modules[\\/]/)[1]).join(' and ')}: ${sources.reduce((n, s) => n + dynamicCode(s), 0)} (all files of the folder)`,
      `packages installed for it (dependencies and peers): ${installed.length}: ${installed.join(', ')}`,
      ...editHostile(url, hostileFiles),
      result.passwordNote
    ];
    results.push(result);
  }

  const reference = results[0];
  for (const result of results) {
    const grouped = new Map();
    for (const { key, outcome } of result.failures) {
      const [file, op] = key.split(' / ');
      const text = `${outcome.kind === 'error' ? '' : 'WRONG: '}${outcome.detail}`;
      const id = `${file}|${text}`;
      grouped.set(id, { file, ops: [...(grouped.get(id)?.ops ?? []), op], text });
    }
    const failing = [...grouped.values()].map(({ file, ops, text }) => `"${file}" (${ops.length > 2 ? 'all operations' : ops.join('; ')}): ${text}`);
    const disagree = result === reference ? [] : [...result.outcomes].filter(([key, o]) => (o.pass ? !reference.outcomes.get(key)?.pass : !reference.outcomes.get(key)?.pass && o.detail !== reference.outcomes.get(key)?.detail)).map(([key, o]) => `${key}: ${o.kind === 'ok' ? 'correct' : o.detail}; the first candidate: ${reference.outcomes.get(key)?.kind === 'ok' ? 'correct' : reference.outcomes.get(key)?.detail}`);
    result.differences = [...failing.slice(0, 6), ...disagree.slice(0, 10 - Math.min(6, failing.length))].slice(0, 10);
  }
  for (const result of results) {
    result.differences = (result.differences.length ? result.differences : ['no failing case']).slice(0, 10);
  }

  if (quick) return results.map(({ name, correct, differences, security }) => ({ name, correct, differences, security }));

  const rapport = files.find((f) => f.name === 'rapport').bytes;
  const big = files.find((f) => f.name === 'big').bytes;
  const contrat = files.find((f) => f.name === 'contrat').bytes;
  const contratV2 = files.find((f) => f.name === 'contrat-v2').bytes;
  const candidates = [];
  for (const [index, editor] of editors.entries()) {
    const url = await bundled(editor);
    const L = await import(url);
    const coldWith = (job, argument) => `const { readFileSync } = await import('node:fs'); const L = await import(${q(url)}); const open = ${open}; ${job ? `const run = ${job}; await run(L, ${argument});` : ''}`;
    const read = (file) => `new Uint8Array(readFileSync(${q(file)}))`;
    candidates.push({
      name: editor.name,
      weight: await weigh(`import { ${NAMES.join(', ')} } from '${editor.from}'; globalThis.keep = [${NAMES.join(', ')}];`),
      cold: { 'import only': cold(coldWith()), 'import, copy and rotate rapport.pdf (4 pages), save': cold(coldWith(copyRotate, read(join(examples, 'rapport.pdf')))) },
      warm: {
        'rapport.pdf (4 pages): copy, rotate, save': await warm(() => copyRotate(L, rapport)),
        '200 pages: copy, rotate, save': await warm(() => copyRotate(L, big), 7),
        'merge contrat.pdf and contrat-v2.pdf': await warm(() => merge(L, [contrat, contratV2]))
      },
      ...results[index],
      outcomes: undefined, failures: undefined, passwordNote: undefined
    });
  }
  return candidates;
}

// ---------------------------------------------------------------- reading text with pdf.js
const readers = [
  { name: 'pdfjs-dist 4.10.38, legacy pdf.mjs (current)', main: 'pdfjs-4/legacy/build/pdf.mjs', worker: 'pdfjs-4/legacy/build/pdf.worker.mjs' },
  { name: 'pdfjs-dist 4.10.38, legacy pdf.min.mjs', main: 'pdfjs-4/legacy/build/pdf.min.mjs', worker: 'pdfjs-4/legacy/build/pdf.worker.min.mjs' },
  { name: 'pdfjs-dist 6.5.438, legacy pdf.mjs', main: 'pdfjs-6/legacy/build/pdf.mjs', worker: 'pdfjs-6/legacy/build/pdf.worker.mjs' },
  { name: 'pdfjs-dist 6.5.438, legacy pdf.min.mjs', main: 'pdfjs-6/legacy/build/pdf.min.mjs', worker: 'pdfjs-6/legacy/build/pdf.worker.min.mjs' }
];
const names = new Map([[65, 'A'], [66, 'eacute'], [67, 'ffi'], [68, 'fi'], [70, 'uni00E9']]);
const typeThree = async () => {
  const doc = await Maker.create();
  const { context } = doc;
  const font = context.register(context.obj({
    Type: 'Font', Subtype: 'Type3', FontBBox: [0, 0, 1, 1], FontMatrix: [1, 0, 0, 1, 0, 0], FirstChar: 0, LastChar: 0, Widths: [0], CharProcs: {}, Resources: {},
    Encoding: { Differences: [...names].flatMap(([code, name]) => [code, PDFName.of(name)]) }
  }));
  const { node } = doc.addPage();
  node.set(PDFName.of('Resources'), context.obj({ Font: { F0: font } }));
  node.set(PDFName.of('Contents'), context.register(context.stream('BT /F0 12 Tf 10 10 Td (ABCDF) Tj ET')));
  return new Uint8Array(await doc.save());
};

async function privateMap(reader) {
  const main = import.meta.resolve(reader.main);
  const worker = import.meta.resolve(reader.worker);
  const bytes = await typeThree();
  const { lib, task, doc } = await openPdf(main, worker, bytes, undefined, { fontExtraProperties: true });
  try {
    const page = await doc.getPage(1);
    const { fnArray, argsArray } = await page.getOperatorList();
    const ids = argsArray.filter((_, i) => fnArray[i] === lib.OPS.setFont).map(([id]) => id);
    const font = await new Promise((resolve) => page.commonObjs.get(ids[0], resolve));
    return { map: font.toUnicode?._map, keys: Object.keys(font), text: squash(await pageText(page)) };
  } finally {
    await task.destroy();
  }
}

async function evalFacts(reader) {
  const main = import.meta.resolve(reader.main);
  const worker = import.meta.resolve(reader.worker);
  const shading = raw([
    '<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Resources << /Shading << /S1 5 0 R >> >> /Contents 4 0 R >>',
    stream('/S1 sh'), '<< /ShadingType 2 /ColorSpace /DeviceRGB /Coords [0 0 100 0] /Function 6 0 R /Extend [true true] >>',
    stream('{ dup dup }', '/FunctionType 4 /Domain [0 1] /Range [0 1 0 1 0 1]')
  ]);
  const answers = [];
  for (const option of [undefined, false]) {
    const original = globalThis.Function;
    let built = 0;
    globalThis.Function = new Proxy(original, { construct(target, args) { if (args.length > 1) built++; return Reflect.construct(target, args); } });
    try {
      delete globalThis.pdfjsWorker;
      const lib = await import(main);
      lib.GlobalWorkerOptions.workerSrc = worker;
      const task = lib.getDocument({ data: shading.slice(), verbosity: 0, useWorkerFetch: false, ...(option === undefined ? {} : { isEvalSupported: option }) });
      const doc = await task.promise;
      await (await doc.getPage(1)).getOperatorList();
      await task.destroy();
      answers.push(`isEvalSupported ${option ?? 'not given'}: ${built} function(s) built with new Function`);
    } catch (error) {
      answers.push(`isEvalSupported ${option ?? 'not given'}: threw "${brief(error)}"`);
    } finally {
      globalThis.Function = original;
    }
  }
  return answers.join('; ');
}

function readHostile(reader, files) {
  const main = import.meta.resolve(reader.main);
  const worker = import.meta.resolve(reader.worker);
  const code = `import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; ${guard} const [main, worker, file] = process.argv.slice(1);
    const folder = ${folder}; const openPdf = ${openPdf}; const pageText = ${pageText};
    let answer; try { const { task, doc } = await openPdf(main, worker, new Uint8Array(readFileSync(file))); const text = await pageText(await doc.getPage(1)); answer = { ok: true, pages: doc.numPages, text: text.trim().slice(0, 20) }; await task.destroy(); } catch (e) { answer = { ok: false, error: String(e.message).split('\\n')[0].slice(0, 70) }; }
    console.log(JSON.stringify({ ...answer, dirty: dirty() })); process.exit(0);`;
  return Object.entries(files).map(([name, file]) => {
    const got = runChild(code, main, worker, file);
    if (typeof got === 'string') return `${name}: ${got}`;
    return `${name}: ${got.ok ? `page 1 read ("${got.text}"), says ${got.pages} page(s)` : `refused ("${got.error}")`}${got.dirty ? ', OBJECT PROTOTYPE CHANGED' : ''}`;
  });
}

async function readSide(quick) {
  const files = await fixtures();
  const hostileFiles = Object.fromEntries(Object.entries(hostile()).map(([name, bytes]) => [name, (writeFileSync(join(work, `r-${name.replace(/\W+/g, '-')}.pdf`), bytes), join(work, `r-${name.replace(/\W+/g, '-')}.pdf`))]));
  const results = [];
  for (const reader of readers) {
    const main = import.meta.resolve(reader.main);
    const worker = import.meta.resolve(reader.worker);
    const outcomes = new Map();
    let passed = 0;
    const record = (key, pass, kind, detail) => { passed += pass ? 1 : 0; outcomes.set(key, { pass, kind, detail }); };
    for (const f of files) {
      let got, failure;
      try { got = await readAll(main, worker, f.bytes, f.password); } catch (error) { failure = error; }
      if (f.kind === 'example') {
        const want = rawText(f.bytes);
        const have = got?.map((p) => p.text).join('');
        record(f.name, have === want, failure ? 'error' : 'wrong', failure ? `threw "${brief(failure)}"` : `text "${have?.slice(0, 40)}", expected "${want.slice(0, 40)}"`);
      } else {
        const why = failure ? null : mismatch(got, f.pages, false);
        record(f.name, f.kind === 'bad' ? Boolean(failure) || !why : !why && !failure, failure ? 'error' : 'wrong', failure ? `threw "${brief(failure)}"` : why);
      }
    }
    const locked = files.find((f) => f.kind === 'locked');
    try { await readAll(main, worker, locked.bytes); record('no password given', false, 'wrong', 'opened without password'); } catch (error) { record('no password given', error?.name === 'PasswordException', 'error', `threw ${error?.name}`); }
    const type3 = await typeThree();
    try {
      const got = (await readAll(main, worker, type3))[0].text;
      record('Type3 font, names from Differences (text of the page)', got === 'Aéﬃﬁé', 'wrong', `text "${got}", expected "Aéﬃﬁé"`);
    } catch (error) { record('Type3 font, names from Differences (text of the page)', false, 'error', `threw "${brief(error)}"`); }
    const priv = await privateMap(reader).catch((error) => ({ failed: brief(error) }));
    const wanted = ['A', 'é', 'ﬃ', 'ﬁ', 'é'];
    const gotMap = [65, 66, 67, 68, 70].map((code) => priv.map?.[code]);
    record('private font.toUnicode._map (pdf-inspect-crypto.ts:1271)', gotMap.join('') === wanted.join(''), 'wrong', priv.failed ?? (priv.map ? `_map gives ${q(gotMap)}` : 'font object has no toUnicode'));

    const failing = [...outcomes].filter(([, o]) => !o.pass);
    const eval_ = await evalFacts(reader);
    results.push({
      name: reader.name, outcomes, correct: { passed, total: outcomes.size },
      failing: failing.map(([key, o]) => `"${key}": ${o.kind === 'wrong' ? 'WRONG: ' : ''}${o.detail}`),
      security: [
        `"new Function(" or "eval(" in the main file and the worker: ${[main, worker].map((u) => (readFileSync(fileURLToPath(u), 'utf8').match(/\bnew Function\s*\(|\beval\s*\(/g) ?? []).length).join(' and ')}`,
        `type 4 PostScript function in a shading: ${eval_}`,
        `packages installed: ${closure(reader.main.split('/')[0]).size}; optional installed: ${optionalInstalled(reader.main.split('/')[0]).join(', ') || 'none'}`,
        ...readHostile(reader, hostileFiles)
      ]
    });
  }
  const reference = results[0];
  for (const result of results) {
    const disagree = result === reference ? [] : [...result.outcomes].filter(([key, o]) => (o.pass ? !reference.outcomes.get(key)?.pass : !reference.outcomes.get(key)?.pass && o.detail !== reference.outcomes.get(key)?.detail)).map(([key, o]) => `"${key}": ${o.pass ? 'correct' : o.detail}; the first candidate: ${reference.outcomes.get(key).pass ? 'correct' : reference.outcomes.get(key).detail}`);
    result.differences = [...result.failing.slice(0, 5), ...disagree.slice(0, 5)].slice(0, 10);
    if (!result.differences.length) result.differences = ['no failing case, no difference from the first candidate'];
  }
  if (quick) return results.map(({ name, correct, differences, security }) => ({ name, correct, differences, security }));

  const rapport = files.find((f) => f.name === 'rapport');
  const big = files.find((f) => f.name === 'big');
  const candidates = [];
  for (const [index, reader] of readers.entries()) {
    const main = import.meta.resolve(reader.main);
    const worker = import.meta.resolve(reader.worker);
    const coldCode = (use) => `const { fileURLToPath } = await import('node:url'); const { readFileSync } = await import('node:fs'); const folder = ${folder}; const openPdf = ${openPdf}; const pageText = ${pageText};
      ${use ? `const { task, doc } = await openPdf(${q(main)}, ${q(worker)}, new Uint8Array(readFileSync(${q(join(examples, 'rapport.pdf'))}))); await pageText(await doc.getPage(1)); await task.destroy();` : `await import(${q(main)});`}`;
    const weighed = [await weigh(`import * as pdfjs from '${reader.main}'; globalThis.keep = pdfjs;`), await weigh(`import * as worker from '${reader.worker}'; globalThis.keep = worker;`)];
    candidates.push({
      name: reader.name,
      weight: { kb: Math.round((weighed[0].kb + weighed[1].kb) * 10) / 10, gzipKb: Math.round((weighed[0].gzipKb + weighed[1].gzipKb) * 10) / 10 },
      cold: { 'import only (main file)': cold(coldCode(false)), 'import, open rapport.pdf, text of page 1 (loads the worker too)': cold(coldCode(true)) },
      warm: {
        'rapport.pdf: open, text of 4 pages': await warm(() => readAll(main, worker, rapport.bytes)),
        '200 pages: open, text of all': await warm(() => readAll(main, worker, big.bytes), 7)
      },
      ...results[index],
      outcomes: undefined, failing: undefined
    });
  }
  return candidates;
}

export default async function ({ quick }) {
  const edit = await editSide(quick);
  const read = await readSide(quick);
  return [
    {
      title: 'PDF editing: load, copy pages, rotate, save, merge',
      job: 'Opens a file with PDFDocument.load({ ignoreEncryption: true, updateMetadata: false }) (vendor/jellykit/engines/pdf-assembly.ts:638), copies pages into a new document (copyIntactPages, :774, with PDFObjectCopier; here the public copyPages), sets rotation (:1369-1373, :1413), merges (:1267-1278) and saves (:1278). The code is imported as in src/tools/pdf-pages.ts:8 and pdf-assembly.ts:2-39 (named imports from pdf-lib, bundled by scripts/build-skill.mjs). A damaged, truncated or encrypted file passes when the library refuses it with an error or gives the correct pages; it fails when it gives anything else without a word. Checked by pdf.js 4.10.38 on the output: page count, text and rotation of each page, against what the test built (or, for docs/examples, what pdf.js reads from the original).',
      candidates: edit
    },
    {
      title: 'PDF reading: text of the pages with pdf.js',
      job: 'Imports pdf.js from node_modules (not bundled: build-skill.mjs:32), vendor/jellykit/engines/pdf-assembly.ts:48-52 (legacy/build/pdf.mjs), opens with getDocument({ data, cMapUrl, standardFontDataUrl, wasmUrl, useWorkerFetch: false, verbosity: 0, stopAtErrors: true }) (pdf-inspect-crypto.ts:113, 1263), reads getTextContent({ disableNormalization: true }) per page (:1455) and the private font.toUnicode._map (:1270). Weight is the main file plus the worker. Expected text: built by the test, or read from the content streams of docs/examples with a small parser that does not use pdf.js. White space is ignored in the comparison.',
      candidates: read
    }
  ];
}
