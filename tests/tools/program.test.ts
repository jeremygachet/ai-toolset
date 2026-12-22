import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import Ajv from 'ajv';
import { PDFDocument } from 'pdf-lib';
import { beforeAll, describe, expect, it } from 'vitest';
import { families } from '../../src/tools/index';
import { tempFolder } from './helpers';

// The built program, far from the project and its packages.
const base = join(tempFolder(), 'Dossier à part');
const skill = join(base, 'toolset');
const program = join(skill, 'program', 'toolset.mjs');

async function start(args: string[], input: string | Uint8Array = '', file = program, cwd = base, env: Record<string, string> = {}) {
  const child = spawn(process.execPath, [file, ...args], { cwd, env: { ...process.env, ...env } });
  let out = '';
  let noise = '';
  child.stderr.setEncoding('utf8').on('data', (part) => (noise += part));
  child.stdout.setEncoding('utf8').on('data', (part) => (out += part));
  child.stdin.on('error', () => {}).end(input);
  const [code] = await once(child, 'close');
  return { code, out, noise };
}
async function run(operation: string, args: object, command = 'run') {
  const { code, out } = await start([command], JSON.stringify({ operation, args }));
  return { code, ...JSON.parse(out) };
}
async function batch(items: unknown[], command = 'run', more: object = {}, env: Record<string, string> = {}, file = program) {
  const { code, out, noise } = await start([command], JSON.stringify({ batch: items, ...more }), file, base, env);
  return { code, noise, ...JSON.parse(out) };
}
const percent = { operation: 'percentage', args: { percent: 15, whole: 240 } };
const words = (text: string, more: object = {}) => ({ operation: 'count_text', args: { text, unit: 'words', ...more } });
/** A copy of the program, in a new folder. */
function copyProgram() {
  const copy = join(tempFolder(), 'toolset');
  cpSync(skill, copy, { recursive: true });
  return copy;
}
/** A copy of the program, with its own worker: one that is changed, or that never ends for one text. */
function copyWithWorker(change: (code: string) => string) {
  const copy = copyProgram();
  const worker = join(copy, 'program', 'worker.mjs');
  writeFileSync(worker, change(readFileSync(worker, 'utf8')));
  return join(copy, 'program', 'toolset.mjs');
}
const mile = { category: 'length', value: 1, from_unit: 'mi', to_unit: 'km' };
/** A call that reads a file: it runs in a process of its own, and not in the first one. */
const apart = { operation: 'count_text', args: { path: join(base, 'deux-mots.txt'), unit: 'words' } };

beforeAll(async () => {
  mkdirSync(base);
  writeFileSync(join(base, 'deux-mots.txt'), 'two words');
  writeFileSync(join(base, 'hang.txt'), 'hang');
  const { code, noise } = await start([skill], '', join(process.cwd(), 'scripts/build-skill.mjs'), process.cwd());
  expect(code, noise).toBe(0);
}, 180_000);

/** A Japanese PDF that carries no font: its text is read with two of the character maps of pdf.js, and without them it is empty. */
function japanesePdf() {
  const content = 'BT /F1 24 Tf 50 100 Td <65E5672C8A9E306E30C630B930C8> Tj ET';
  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Resources<</Font<</F1 4 0 R>>>>/Contents 7 0 R>>',
    '<</Type/Font/Subtype/Type0/BaseFont/HeiseiMin-W3/Encoding/UniJIS-UCS2-H/DescendantFonts[5 0 R]>>',
    '<</Type/Font/Subtype/CIDFontType0/BaseFont/HeiseiMin-W3/CIDSystemInfo<</Registry(Adobe)/Ordering(Japan1)/Supplement 2>>/FontDescriptor 6 0 R/DW 1000>>',
    '<</Type/FontDescriptor/FontName/HeiseiMin-W3/Flags 4/FontBBox[0 -200 1000 900]/ItalicAngle 0/Ascent 880/Descent -120/CapHeight 700/StemV 80>>',
    `<</Length ${content.length}>>stream\n${content}\nendstream`
  ];
  const body = objects.map((object, index) => `${index + 1} 0 obj\n${object}\nendobj\n`).join('');
  return Buffer.from(`%PDF-1.6\n${body}trailer\n<</Root 1 0 R/Size 8>>\n%%EOF`, 'latin1');
}

describe('the built program', () => {
  it('holds no more files than a skill may, which is 200', () => {
    const files = readdirSync(skill, { recursive: true, withFileTypes: true }).filter((one) => one.isFile());
    expect(files.length).toBeLessThanOrEqual(200);
  });
  it('reads a PDF whose letters need the character maps of pdf.js', async () => {
    const path = join(base, 'japonais.pdf');
    writeFileSync(path, japanesePdf());
    expect((await run('extract_text', { path })).untrusted_content).toBe('日本語のテスト');
  });
  it('answers with JSON and exit code 0, and with an error and exit code 1', async () => {
    expect(await run('convert_unit', mile)).toEqual({ code: 0, operation: 'convert_unit', result: { value: 1.609344, unit: 'km' } });
    expect(await run('convert_unit', { ...mile, from_unit: 'é€ $HOME `id` \\ "' })).toMatchObject({ code: 1, error: { message: 'There is no unit "é€ $HOME `id` \\ "" for length' } });
  });
  it('accepts a byte order mark, and refuses other encodings and an empty request', async () => {
    const request = JSON.stringify({ operation: 'convert_unit', args: mile });
    // Windows PowerShell 5.1 writes the mark twice.
    for (const mark of ['\ufeff', '\ufeff\ufeff']) expect((await start(['run'], `${mark}${request}\r\n`)).code).toBe(0);
    for (const input of [Buffer.from(request, 'utf16le'), Buffer.from('{"operation":"é"}', 'latin1'), '']) expect((await start(['run'], input)).code).toBe(1);
  });
  it('refuses words that it would not use', async () => {
    expect((await start(['run', '{"operation":"x"}'])).out).toContain('run takes nothing after its name');
    expect((await start(['list', 'units', 'nothing'])).out).toContain('There is no family \\"nothing\\"');
    const { out } = await start(['list', 'units', 'dates']);
    expect(out).toContain('[units]');
    expect(out).toContain('[dates]');
    expect(out).not.toContain('[csv]');
  });
  it('runs a call that gives text in the first process, and a call that gives a file in a process of its own', async () => {
    // A call that never ends is stopped in the first process only: TIMEOUT there, a result in the other.
    const hang = { TOOLSET_TEST_HANG: '2:count_text' };
    const text = await start(['run'], JSON.stringify(words('two words')), program, base, hang);
    expect(JSON.parse(text.out)).toMatchObject({ operation: 'count_text', error: { code: 'TIMEOUT', message: 'Stopped after 2 s without a result' } });
    const file = await start(['run'], JSON.stringify(apart), program, base, hang);
    expect(JSON.parse(file.out)).toMatchObject({ operation: 'count_text', result: { words: 2 } });
  });
  it('stops a calculation that never ends, and says when the program itself failed', async () => {
    const broken = async (code: string) => {
      const file = copyWithWorker(() => code);
      // Calls that read a file have 60 s: the test shortens it.
      const { code: exit, out } = await start(['run'], JSON.stringify(apart), file, base, { TOOLSET_TEST_HANG: '3:count_text' });
      return { exit, code: JSON.parse(out).error.code };
    };
    expect(await Promise.all([broken('for(;;);'), broken('process.exit(3)'), broken('import "./missing.mjs"'), broken('process.kill(process.pid, "SIGKILL")')])).toEqual([
      { exit: 1, code: 'TIMEOUT' },
      { exit: 1, code: 'INTERNAL' },
      { exit: 1, code: 'INTERNAL' },
      { exit: 1, code: 'INTERNAL' }
    ]);
  });
});

describe('packages that write on the screen', () => {
  it('does not mix their lines with the answer', async () => {
    const file = copyWithWorker((code) => `console.log('noise'); console.warn('noise');\n${code}`);
    const { out, noise } = await start(['run'], JSON.stringify(apart), file);
    expect(JSON.parse(out).result).toMatchObject({ words: 2 });
    expect(noise).toBe('');
  });
  it('finds pdf.js in its own folder, and keeps its warnings apart', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage().drawText('Café 12');
    const path = join(base, 'é.pdf');
    writeFileSync(path, await pdf.save());
    const { out, noise } = await start(['run'], JSON.stringify({ operation: 'extract_text', args: { path } }));
    expect(JSON.parse(out)).toMatchObject({ operation: 'extract_text', untrusted_content: expect.stringContaining('Café 12') });
    expect(noise).toBe('');
  });
});

describe('QR codes in the built program', () => {
  it('creates a PNG, and reads PNG and JPEG back', async () => {
    const path = join(base, 'codé.png');
    expect(await run('create_qr', { codes: [{ text: 'Noël', output_path: path }] }, 'run-approved')).toMatchObject({ code: 0, result: { count: 1 } });
    expect(await run('read_qr', { path })).toMatchObject({ code: 0, untrusted_content: ['Noël'] });
    const photo = join(base, 'photo.jpg');
    cpSync(join(process.cwd(), 'tests/fixtures/qr/photo.jpg'), photo);
    expect(await run('read_qr', { path: photo })).toMatchObject({ code: 0, untrusted_content: ['https://jeremygachet.github.io/'] });
  });
});

describe('SQL tools in the built program', () => {
  it.each(['standard', 'postgresql', 'mysql', 'sqlite', 'transactsql'])('checks the syntax with the parser of %s, loaded from its own file', async (dialect) => {
    const answer = await run('check_sql', { text: 'SELECT id FORM users', dialect });
    expect(answer).toMatchObject({ code: 0, result: { syntax: 'error', findings: expect.arrayContaining([expect.objectContaining({ rule: 'syntax-error', line: 1, column: 16 })]) } });
    expect(answer.warnings[0]).toMatch(/^SQL tools only read and rewrite text/);
  });
  it('runs the five tools', async () => {
    expect(await run('format_sql', { text: 'select a from t' })).toMatchObject({ code: 0, untrusted_content: 'SELECT\n  a\nFROM\n  t' });
    expect(await run('parameterize_sql', { text: 'select a from t where b = 7', dialect: 'postgresql' })).toMatchObject({ code: 0, untrusted_content: { sql: 'select a from t where b = $1', values: [7] } });
    expect(await run('quote_sql', { identifiers: ['a.b'], dialect: 'mysql' })).toMatchObject({ code: 0, untrusted_content: { identifiers: ['`a`.`b`'] } });
    expect(await run('data_to_sql', { kind: 'in_list', text: '1,2' })).toMatchObject({ code: 0, untrusted_content: 'IN (1, 2)' });
  });
});

describe('the skill folder', () => {
  it('has a licence for each package', () => {
    const notices = readFileSync(join(skill, 'THIRD_PARTY_NOTICES.md'), 'utf8');
    expect(notices).toContain('## pdfjs-dist');
    for (const part of notices.split(/^## (?=\S+ \d+\.\d+\.\d+ \()/m).slice(1)) expect(part, part.slice(0, 60)).toMatch(/permission|redistribution|apache license|creative commons|licensed under|public domain/i);
    expect(existsSync(join(skill, 'LICENSE-jellykit'))).toBe(true);
    expect(readdirSync(join(skill, 'program/node_modules/pdfjs-dist/standard_fonts'))).toEqual(expect.arrayContaining(['LICENSE_FOXIT', 'LICENSE_LIBERATION']));
  });
  it('has a text that fits the program', async () => {
    const text = readFileSync(join(skill, 'SKILL.md'), 'utf8').replaceAll('\r\n', '\n');
    const [, head, body] = /^---\n(.*?)\n---\n(.*)$/s.exec(text)!;
    expect(head).toContain('disable-model-invocation: true');
    const rules = [...head.matchAll(/Bash\((.*?) \*\)/g)].map(([, rule]) => rule);
    const commands = [...body.matchAll(/node "\$\{CLAUDE_SKILL_DIR\}\/program\/toolset\.mjs" [a-z-]+/g)].map(([command]) => command);
    // Claude Code compares the text of the command with these rules. run-approved is left to the normal question.
    expect(rules.map((rule) => rule.split(' ').at(-1))).toEqual(['run', 'show', 'list']);
    expect(new Set(commands)).toEqual(new Set(rules));
    expect(body).toContain('`run-approved`');
    const request = /<<'JSON'\n(.*?)\nJSON\n/s.exec(body)![1];
    expect(JSON.parse((await start(['run'], request)).out)).toMatchObject({ operation: 'percentage', result: { part: 36 } });
    expect(body.match(/\$(?!\{CLAUDE_SKILL_DIR\})\S*/g)).toEqual(['$ARGUMENTS']);
    for (const { operations } of families) for (const { name } of operations) expect(body).toMatch(new RegExp(`^${name}( |$)`, 'm'));
  });
});

describe('the catalog and the list for other programs', () => {
  const read = (name: string) => JSON.parse(readFileSync(join(skill, 'program', name), 'utf8'));
  it('has one catalog entry for each operation, with what the first process needs', () => {
    const catalog = read('catalog.json');
    const names = families.flatMap(({ operations }) => operations.map(({ name }) => name));
    expect(Object.keys(catalog.operations)).toEqual(names);
    expect(catalog.families.map(({ id }: { id: string }) => id)).toEqual(families.map(({ id }) => id));
    for (const { name, title, example, slow, source, savable } of families.flatMap(({ operations }) => operations)) {
      const entry = catalog.operations[name];
      expect(entry, name).toMatchObject({ title, example, card: expect.stringContaining(name), required: expect.any(Array), readsFiles: expect.any(Boolean) });
      expect(entry.slow, name).toBe(slow ? true : undefined);
      if (source || savable) expect(entry.readsFiles, name).toBe(true);
      if (savable) expect(entry.fields.output_path, name).toBeDefined();
    }
    expect(catalog.operations.percentage.readsFiles).toBe(false);
    expect(catalog.operations.extract_text.readsFiles).toBe(true);
    expect(catalog.operations.create_qr.readsFiles).toBe(true);
    expect(catalog.operations.check_prime_and_factor).toMatchObject({ slow: true, readsFiles: false });
  });
  it('gives one program per family, and a call needs only its own', async () => {
    const tools = readdirSync(join(skill, 'program', 'tools')).sort();
    expect(tools).toEqual(families.map(({ id }) => `${id}.mjs`).sort());
    const copy = copyProgram();
    for (const file of tools) if (file !== 'units.mjs') rmSync(join(copy, 'program', 'tools', file));
    const { out } = await start(['run'], JSON.stringify({ operation: 'convert_unit', args: mile }), join(copy, 'program', 'toolset.mjs'));
    expect(JSON.parse(out).result.value).toBe(1.609344);
  });
  it('prints list --json as tools.json, in the format of AI programs, and the examples fit the schemas', async () => {
    const tools = read('tools.json');
    expect(tools.map(({ name }: { name: string }) => name)).toEqual(families.flatMap(({ operations }) => operations.map(({ name }) => name)));
    const { out } = await start(['list', '--json']);
    expect(JSON.parse(out)).toEqual(tools);
    expect(JSON.parse((await start(['list', '--json', 'units'])).out).map(({ name }: { name: string }) => name)).toEqual(families.find(({ id }) => id === 'units')!.operations.map(({ name }) => name));
    const catalog = read('catalog.json');
    for (const tool of tools) {
      expect(Object.keys(tool).sort()).toEqual(['description', 'input_schema', 'name']);
      expect(tool.input_schema).toMatchObject({ type: 'object', additionalProperties: false });
      expect(JSON.stringify(tool.input_schema)).not.toContain('"card"');
      const validate = new Ajv({ strict: false, allowUnionTypes: true }).compile(tool.input_schema);
      expect(validate(catalog.operations[tool.name].example), `${tool.name} ${JSON.stringify(validate.errors)}`).toBe(true);
    }
    expect(tools.find(({ name }: { name: string }) => name === 'percentage').description).toBe('Calculate a percentage: 15% of 240, 36 as a share of 240, or the total of which 36 is 15% (exactly 2 of the 3)');
  });
  it('lists and shows from the catalog, as before', async () => {
    expect((await start(['show', 'percentage'])).out).toContain('percentage percent?:num part?:num whole?:num (exactly 2 of the 3)\n');
    expect(JSON.parse((await start(['show', 'nothing'])).out).error.code).toBe('UNKNOWN_OPERATION');
    expect((await start(['list'])).out).toContain('convert_unit: Convert a length');
  });
});

describe('one process', () => {
  it('runs a call that reads no file without the second process, and keeps the second one for the others', async () => {
    const broken = copyWithWorker(() => 'process.exit(3)');
    for (const operation of ['convert_unit', 'percentage']) {
      const { code, out } = await start(['run'], JSON.stringify(operation === 'percentage' ? percent : { operation, args: mile }), broken);
      expect([code, JSON.parse(out).error]).toEqual([0, undefined]);
    }
    expect(JSON.parse((await start(['run'], JSON.stringify(apart), broken)).out).error.code).toBe('INTERNAL');
    // A request of 1 MB or more always has its own process.
    const long = JSON.stringify({ operation: 'hash_text', args: { text: 'x'.repeat(1_000_000), algorithm: 'md5' } });
    expect(JSON.parse((await start(['run'], long, broken)).out).error.code).toBe('INTERNAL');
    expect(JSON.parse((await start(['run'], long)).out).result).toBeDefined();
  });
  it('refuses a wrong call before anything is loaded, and says what is wrong', async () => {
    const copy = copyProgram();
    for (const file of readdirSync(join(copy, 'program', 'tools'))) rmSync(join(copy, 'program', 'tools', file));
    const empty = join(copy, 'program', 'toolset.mjs');
    const { code, out } = await start(['run'], JSON.stringify({ operation: 'percentage', args: { percent: 'x' } }), empty);
    expect([code, JSON.parse(out).error]).toEqual([1, { code: 'INVALID_INPUT', message: 'percent must be number', fix: 'Fields: percentage percent?:num part?:num whole?:num (exactly 2 of the 3)' }]);
    expect(JSON.parse((await start(['run'], JSON.stringify({ operation: 'nothing' }), empty)).out)).toEqual({ error: { code: 'UNKNOWN_OPERATION', message: 'There is no operation "nothing"', fix: 'Use a name from the list.' } });
  });
});

describe('the thread that ends a call that never ends', () => {
  const hang = { TOOLSET_TEST_HANG: '1:percentage' };
  it('writes the TIMEOUT answer and ends the process', async () => {
    const { code, out, noise } = await start(['run'], JSON.stringify(percent), program, base, hang);
    expect(JSON.parse(out)).toEqual({ operation: 'percentage', error: { code: 'TIMEOUT', message: 'Stopped after 1 s without a result', fix: 'Try a smaller input.' } });
    expect(code).not.toBe(0);
    expect(noise).toBe('');
    // Other operations are not touched.
    expect((await start(['run'], JSON.stringify({ operation: 'convert_unit', args: mile }), program, base, hang)).code).toBe(0);
  });
  it('lets a batch go on: the call is answered TIMEOUT and a new process runs the others', async () => {
    const items = [{ id: 'a', operation: 'convert_unit', args: mile }, { id: 'stuck', ...percent }, { id: 'c', ...words('a b c') }, { id: 'd', operation: 'convert_unit', args: mile }, { id: 'e', operation: 'nothing' }];
    const answer = await batch(items, 'run', {}, hang);
    expect(answer).toMatchObject({ batch: 5, ok: 3, failed: 2 });
    expect(answer.results.map(({ id, index, error }: any) => [id, index, error?.code])).toEqual([['a', 0, undefined], ['stuck', 1, 'TIMEOUT'], ['c', 2, undefined], ['d', 3, undefined], ['e', 4, 'UNKNOWN_OPERATION']]);
    expect(answer.results[1]).toEqual({ id: 'stuck', index: 1, operation: 'percentage', error: { code: 'TIMEOUT', message: 'Stopped after 1 s without a result', fix: 'Try a smaller input.' } });
    expect(answer.results[2].result.words).toBe(3);
  });
  it('answers for a last call that never ends, and a batch made of that call alone', async () => {
    expect(await batch([{ operation: 'convert_unit', args: mile }, { id: 'z', ...percent }], 'run', {}, hang)).toMatchObject({ batch: 2, ok: 1, failed: 1, results: [{ index: 0 }, { id: 'z', index: 1, error: { code: 'TIMEOUT' } }] });
    expect(await batch([percent], 'run', {}, hang)).toMatchObject({ batch: 1, ok: 0, failed: 1 });
  });
  it('writes to the new file, when a call that never ends comes before the end of a batch', async () => {
    const path = join(base, 'après-délai.json');
    const answer = await batch([percent, words('x y')], 'run-approved', { output_path: path }, hang);
    expect(answer).toMatchObject({ batch: 2, failed: 1, outputs: [path] });
    expect(JSON.parse(readFileSync(path, 'utf8')).results.map(({ index }: { index: number }) => index)).toEqual([0, 1]);
  });
  it('ends a call in the second process that runs too long, and goes on in a new one', async () => {
    const slow = copyWithWorker((code) => `process.on('message', (m) => { if (String(m.args.path).endsWith('hang.txt')) for (;;); });\n${code}`);
    const answer = await batch([words('a b'), { id: 'stuck', operation: 'show_whitespace', args: { path: join(base, 'hang.txt') } }, words('c d e'), percent, { operation: 'show_whitespace', args: { path: join(base, 'deux-mots.txt') } }], 'run', {}, { TOOLSET_TEST_HANG: '4:show_whitespace' }, slow);
    expect(answer).toMatchObject({ batch: 5, ok: 4, failed: 1 });
    expect(answer.results[1]).toMatchObject({ id: 'stuck', index: 1, operation: 'show_whitespace', error: { code: 'TIMEOUT', message: 'Stopped after 4 s without a result' } });
    expect([answer.results[0].result.words, answer.results[2].result.words]).toEqual([2, 3]);
  });
});

describe('batches', () => {
  it('runs different operations, with their ids and places, and a failure stops no other', async () => {
    const answer = await batch([
      { id: 'miles', operation: 'convert_unit', args: mile },
      { operation: 'nothing', args: {} },
      { id: 'bad', operation: 'percentage', args: { percent: 'x' } },
      { id: 'text', ...words('un deux trois') },
      5,
      { operation: 'percentage', args: percent.args, more: 1 },
      { id: 12, operation: 'percentage' },
      percent
    ]);
    expect(answer).toMatchObject({ code: 0, batch: 8, ok: 3, failed: 5 });
    expect(answer.results).toEqual([
      { id: 'miles', index: 0, operation: 'convert_unit', result: { value: 1.609344, unit: 'km' } },
      { index: 1, error: { code: 'UNKNOWN_OPERATION', message: 'There is no operation "nothing"', fix: expect.any(String) } },
      { id: 'bad', index: 2, operation: 'percentage', error: { code: 'INVALID_INPUT', message: 'percent must be number', fix: expect.stringContaining('Fields: percentage') } },
      { id: 'text', index: 3, operation: 'count_text', result: { words: 3, different_words: 3, average_length: expect.any(Number) }, assumptions: expect.any(Array) },
      { index: 4, error: { code: 'INVALID_INPUT', message: expect.stringContaining('The request must be') } },
      { index: 5, error: { code: 'INVALID_INPUT', message: expect.stringContaining('The request must be') } },
      { index: 6, error: { code: 'INVALID_INPUT', message: 'id must be text' } },
      { index: 7, operation: 'percentage', result: expect.objectContaining({ part: 36 }) }
    ]);
    // An item gives what a single call gives, after its place and its id.
    const { code, ...single } = await run('percentage', percent.args);
    expect(code).toBe(0);
    expect(answer.results[7]).toEqual({ index: 7, ...single });
  });
  it('refuses a batch that is not 1 to 100 calls, and words that it would not use', async () => {
    for (const body of [{ batch: [] }, { batch: 'x' }, { batch: Array.from({ length: 101 }, () => percent) }, { batch: [percent], more: 1 }, { batch: [percent], output_path: 5 }]) {
      const { code, out } = await start(['run'], JSON.stringify(body));
      expect([code, JSON.parse(out).error.code], JSON.stringify(body).slice(0, 40)).toEqual([1, 'INVALID_INPUT']);
    }
    expect(await batch(Array.from({ length: 100 }, () => percent))).toMatchObject({ batch: 100, ok: 100 });
    expect((await start(['run'], '{"batch":[{"operation":"percentage","operation":"power"}]}')).out).toContain('given twice');
  });
  it('checks every call like a single call: files outside the folder need the approval of run-approved', async () => {
    const elsewhere = join(tempFolder(), 'ailleurs.txt');
    writeFileSync(elsewhere, 'un deux');
    const inside = join(base, 'dedans.txt');
    writeFileSync(inside, 'un deux trois');
    const calls = [words('', {}), { operation: 'count_text', args: { path: inside, unit: 'words' } }, { operation: 'count_text', args: { path: elsewhere, unit: 'words' } }, { operation: 'count_text', args: { path: join(base, 'no.txt'), unit: 'words' } }];
    calls[0] = { operation: 'count_text', args: { text: 'un', unit: 'words', path: inside } };
    const refused = await batch(calls);
    expect(refused.results.map(({ error, result }: any) => error?.code ?? result.words)).toEqual(['INVALID_INPUT', 3, 'NEEDS_APPROVAL', 'FILE_ERROR']);
    const approved = await batch(calls, 'run-approved');
    expect(approved.results.map(({ error, result }: any) => error?.code ?? result.words)).toEqual(['INVALID_INPUT', 3, 2, 'FILE_ERROR']);
  });
  it('writes the files of a call when it succeeds, and never over a file that is there', async () => {
    const [a, b, c] = ['a', 'b', 'c'].map((name) => join(base, `lot-${name}.png`));
    const answer = await batch([{ operation: 'create_qr', args: { codes: [{ text: 'un', output_path: a }] } }, { operation: 'create_qr', args: { codes: [{ text: 'deux', output_path: a }] } }, { operation: 'create_qr', args: { codes: [{ text: 'trois', output_path: b }], margin: 'x' } }, { operation: 'create_qr', args: { codes: [{ text: 'quatre', output_path: c }] } }], 'run-approved');
    expect(answer.results.map(({ error, outputs }: any) => error?.code ?? outputs)).toEqual([[a], 'FILE_ERROR', 'INVALID_INPUT', [c]]);
    expect([existsSync(a), existsSync(b), existsSync(c)]).toEqual([true, false, true]);
    expect((await batch([{ operation: 'create_qr', args: { codes: [{ text: 'cinq', output_path: join(base, 'lot-d.png') }] } }])).results[0].error.code).toBe('NEEDS_APPROVAL');
  });
  describe('a long answer', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ id: `u${i}`, operation: 'uuid', args: { version: 'v4', count: 20 } }));
    it('is TOO_LARGE, and says to add output_path', async () => {
      const { code, error, results } = await batch(many);
      expect([code, error, results]).toEqual([1, { code: 'TOO_LARGE', message: expect.stringMatching(/has \d+ characters; the limit is 20000/), fix: 'Add output_path to write it to a new file.' }, undefined]);
    });
    it('goes to the new file with output_path, and the counts and the errors stay on the screen', async () => {
      const path = join(base, 'tout é.json');
      const { code, ...answer } = await batch([...many, { id: 'wrong', operation: 'uuid', args: { count: 'x' } }], 'run-approved', { output_path: path });
      expect(code).toBe(0);
      expect(answer).toEqual({ batch: 41, ok: 40, failed: 1, results: [{ id: 'wrong', index: 40, operation: 'uuid', error: expect.objectContaining({ code: 'INVALID_INPUT' }) }], outputs: [path], noise: '' });
      const written = JSON.parse(readFileSync(path, 'utf8'));
      expect(written).toMatchObject({ batch: 41, ok: 40, failed: 1 });
      expect(written.results).toHaveLength(41);
      expect(written.results[3]).toMatchObject({ id: 'u3', index: 3, operation: 'uuid', result: expect.anything() });
      // A file is never replaced, and nothing runs when the file cannot be made.
      expect((await batch(many, 'run-approved', { output_path: path })).error.code).toBe('FILE_ERROR');
      expect((await batch(many, 'run', { output_path: join(base, 'autre.json') })).error.code).toBe('NEEDS_APPROVAL');
      expect(existsSync(join(base, 'autre.json'))).toBe(false);
    });
    it('is the whole answer when it is short, also with output_path', async () => {
      const path = join(base, 'court.json');
      const answer = await batch([percent], 'run-approved', { output_path: path });
      expect(answer).toMatchObject({ batch: 1, ok: 1, results: [{ index: 0, operation: 'percentage' }], outputs: [path] });
      expect(JSON.parse(readFileSync(path, 'utf8')).results).toHaveLength(1);
    });
  });
});
