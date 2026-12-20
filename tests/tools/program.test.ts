import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { beforeAll, describe, expect, it } from 'vitest';
import { families } from '../../src/tools/index';
import { tempFolder } from './helpers';

// The built program, far from the project and its packages.
const base = join(tempFolder(), 'Dossier à part');
const skill = join(base, 'toolset');
const program = join(skill, 'program', 'toolset.mjs');

async function start(args: string[], input: string | Uint8Array = '', file = program, cwd = base) {
  const child = spawn(process.execPath, [file, ...args], { cwd });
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
const mile = { category: 'length', value: 1, from_unit: 'mi', to_unit: 'km' };

beforeAll(async () => {
  mkdirSync(base);
  const { code, noise } = await start([skill], '', join(process.cwd(), 'scripts/build-skill.mjs'), process.cwd());
  expect(code, noise).toBe(0);
});

describe('the built program', () => {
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
  it('stops a calculation that never ends, and says when the program itself failed', async () => {
    const broken = async (code: string) => {
      const copy = join(tempFolder(), 'toolset');
      cpSync(skill, copy, { recursive: true });
      writeFileSync(join(copy, 'program', 'worker.mjs'), code);
      const { code: exit, out } = await start(['run'], JSON.stringify({ operation: 'convert_unit', args: mile }), join(copy, 'program', 'toolset.mjs'));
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
    const copy = join(tempFolder(), 'toolset');
    cpSync(skill, copy, { recursive: true });
    const worker = join(copy, 'program', 'worker.mjs');
    writeFileSync(worker, `console.log('noise'); console.warn('noise');\n${readFileSync(worker, 'utf8')}`);
    const { out, noise } = await start(['run'], JSON.stringify({ operation: 'convert_unit', args: mile }), join(copy, 'program', 'toolset.mjs'));
    expect(JSON.parse(out).result.value).toBe(1.609344);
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

describe('the skill folder', () => {
  it('has a licence for each package', () => {
    const notices = readFileSync(join(skill, 'THIRD_PARTY_NOTICES.md'), 'utf8');
    expect(notices).toContain('## pdfjs-dist');
    for (const part of notices.split(/^## (?=\S+ \d+\.\d+\.\d+ \()/m).slice(1)) expect(part, part.slice(0, 60)).toMatch(/permission|redistribution|apache license|creative commons|licensed under/i);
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
