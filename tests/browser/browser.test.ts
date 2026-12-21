import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { crc32, deflateSync, inflateSync } from 'node:zlib';
import { PDFDocument } from 'pdf-lib';
import { beforeAll, describe, expect, it } from 'vitest';
import type { runCall as RunCall } from '../../browser/engine';
import { Buffer as BrowserBuffer } from '../../browser/shims/buffer';
import { randomInt } from '../../browser/shims/crypto';
import { Hash } from '../../browser/shims/hashes';
import * as path from '../../browser/shims/path';
import * as zlib from '../../browser/shims/zlib';
import { readImage } from '../../src/lib/image';
import { families } from '../../src/tools/index';
import { call, tempFolder } from '../tools/helpers';

const built = join(tempFolder(), 'browser');
const inputs: Record<string, Uint8Array> = {};
const familyOf = Object.fromEntries(families.flatMap(({ id, operations }) => operations.map(({ name }) => [name, id])));
let runCall: typeof RunCall;

const inBrowser = (operation: string, args: object, files = inputs) => runCall(familyOf, JSON.stringify({ operation, args }), files);

async function pdf(texts: string[], withField = false): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont('Helvetica');
  for (const text of texts) doc.addPage([400, 600]).drawText(text, { x: 40, y: 500, size: 18, font });
  if (withField) {
    const field = doc.getForm().createTextField('name');
    field.setText('Ada');
    field.addToPage(doc.getPage(0), { x: 40, y: 300, width: 200, height: 30 });
  }
  return doc.save();
}

beforeAll(async () => {
  execFileSync(process.execPath, ['scripts/build-browser.mjs', built]);
  ({ runCall } = await import(/* @vite-ignore */ pathToFileURL(join(built, 'engine.mjs')).href));
  const report = await pdf(['One café', 'Two', 'Three', 'Four', 'Five']);
  for (const name of ['a.pdf', 'b.pdf', 'rapport.pdf', 'rectos.pdf', 'versos.pdf', 'contrat-v1.pdf']) inputs[name] = report;
  inputs['contrat-v2.pdf'] = await pdf(['One cafe', 'Two', 'Three', 'Four', 'Six']);
  inputs['form.pdf'] = await pdf(['Name'], true);
  inputs['photo.jpg'] = readFileSync('tests/fixtures/qr/photo.jpg');
  inputs['fichier.zip'] = new TextEncoder().encode('not really a zip');
  const label = tempFolder();
  const { outputs } = await call('create_barcode', { format: 'ean13', texts: ['590123412345'], output_dir: label }, { cwd: label, approved: true });
  inputs['etiquette.png'] = readFileSync(outputs![0]);
}, 180_000);

describe('the replacements for Node', () => {
  it('hash as Node does, also in parts and at the edges of a block', () => {
    for (const algorithm of ['md5', 'sha1', 'sha256', 'sha384', 'sha512']) {
      for (const length of [0, 1, 55, 56, 63, 64, 65, 111, 112, 119, 127, 128, 129, 1000, 70_001]) {
        const bytes = Uint8Array.from({ length }, (_, i) => (i * 31 + length) & 255);
        const hash = new Hash(algorithm);
        for (let at = 0; at < length; at += 37) hash.update(bytes.subarray(at, at + 37));
        expect(Buffer.from(hash.digest()).toString('hex'), `${algorithm} ${length}`).toBe(createHash(algorithm).update(bytes).digest('hex'));
      }
    }
  });
  it('read and write bytes as Buffer does', () => {
    const bytes = Uint8Array.from({ length: 300 }, (_, i) => (i * 7) & 255);
    for (const encoding of ['latin1', 'hex', 'base64'] as const) {
      const text = Buffer.from(bytes).toString(encoding);
      expect(BrowserBuffer.from(bytes).toString(encoding)).toBe(text);
      expect([...BrowserBuffer.from(text, encoding)]).toEqual([...bytes]);
    }
    const one = BrowserBuffer.from('ffd8ffd900ffd9', 'hex');
    expect((one as unknown as Buffer).lastIndexOf('ffd9', undefined, 'hex')).toBe(5);
    expect((one as unknown as Buffer).indexOf('ffd9', 0, 'hex')).toBe(2);
    expect((one as unknown as Buffer).includes('~')).toBe(false);
    expect([...BrowserBuffer.alloc(5).fill(BrowserBuffer.from([1, 2]) as never)]).toEqual([1, 2, 1, 2, 1]);
    expect(BrowserBuffer.compare(BrowserBuffer.from('é'), BrowserBuffer.from('z'))).toBe(1);
  });
  it('unpack as zlib does, and tell data that is cut off from data that is wrong', () => {
    const bytes = new TextEncoder().encode('abc'.repeat(20_000));
    const packed = new Uint8Array(deflateSync(bytes));
    expect(Buffer.compare(zlib.inflateSync(packed), bytes)).toBe(0);
    expect(Buffer.compare(inflateSync(zlib.deflateSync(bytes)), bytes)).toBe(0);
    expect(zlib.crc32(bytes)).toBe(crc32(bytes));
    const codeOf = (run: () => unknown) => {
      try {
        run();
      } catch (error) {
        return (error as { code: string }).code;
      }
    };
    expect(codeOf(() => zlib.inflateSync(packed.subarray(0, -6)))).toBe('Z_BUF_ERROR');
    expect(codeOf(() => zlib.inflateSync(packed.map((byte, i) => (i === packed.length - 1 ? byte ^ 1 : byte))))).toBe('Z_DATA_ERROR');
    expect(codeOf(() => zlib.inflateSync(packed, { maxOutputLength: 100 }))).toBe('ERR_BUFFER_TOO_LARGE');
  });
  it('keep paths and draws inside their limits', () => {
    expect(path.resolve('/in', '../../x/./y')).toBe('/x/y');
    expect(path.basename('/in/a.pdf', '.pdf')).toBe('a');
    expect(path.relative('/in', '/out/a')).toBe('../out/a');
    const drawn = new Set(Array.from({ length: 500 }, () => randomInt(3, 6)));
    expect([...drawn].sort()).toEqual([3, 4, 5]);
  });
});

/** Their results are drawn at random or depend on the time. */
const CHANGING = new Set(['random_numbers', 'roll_dice', 'pick_items', 'random_colors', 'uuid', 'nanoid']);

describe('the browser version', () => {
  it.each(families.flatMap(({ operations }) => operations.map(({ name, example }) => [name, example] as const)))('%s gives the answer of the program for Claude', async (name, example) => {
    const folder = tempFolder().replaceAll('\\', '/');
    for (const [file, bytes] of Object.entries(inputs)) writeFileSync(join(folder, file), bytes);
    const input = name === 'flatten_form_fields' ? { ...example, path: 'C:/dossier/form.pdf' } : example;
    const args = (place: string) => JSON.parse(JSON.stringify(input).replaceAll('C:/dossier', place));
    const expected = await call(name, args(folder), { cwd: folder, approved: true });
    const { response, files } = await inBrowser(name, args('/in'));
    expect(expected.error, JSON.stringify(expected.error)).toBeUndefined();
    const plain = (value: unknown, place: string) => JSON.parse(JSON.stringify(value).replaceAll('\\\\', '/').replaceAll(place, 'PLACE'));
    if (CHANGING.has(name)) expect(Object.keys(response)).toEqual(Object.keys(expected));
    else expect(plain(response, '/in')).toEqual(plain(expected, folder));
    expect(Object.keys(files).length).toBe(expected.outputs?.length ?? 0);
    for (const [at, bytes] of Object.entries(files)) {
      const other = readFileSync(join(folder, at.replace('/in/', '')));
      if (at.endsWith('.png')) expect(await readImage(bytes)).toEqual(await readImage(other));
      else if (at.endsWith('.pdf')) expect((await PDFDocument.load(bytes)).getPages().map((page) => page.getSize())).toEqual((await PDFDocument.load(other)).getPages().map((page) => page.getSize()));
      else expect(Buffer.compare(bytes, other)).toBe(0);
    }
  });
  it('flattens a form, finds duplicates in folders and saves a long result', async () => {
    const flat = await inBrowser('flatten_form_fields', { path: '/in/form.pdf', output_path: '/out/flat.pdf' });
    expect((await PDFDocument.load(flat.files['/out/flat.pdf'])).getForm().getFields()).toHaveLength(0);
    const same = new Uint8Array([1, 2, 3]);
    const twins = await inBrowser('find_duplicate_files', { paths: ['/in'], recursive: true }, { 'a/x.bin': same, 'b/y.bin': same });
    expect(twins.response).toMatchObject({ result: { groups_of_duplicates: 1 } });
    const long = await inBrowser('fake_dataset', { preset: 'people', count: 1000, seed: 1, output_path: '/out/people.json' });
    expect(JSON.parse(new TextDecoder().decode(long.files['/out/people.json']))).toHaveLength(1000);
  });
  it('refuses a wrong call, and keeps no file from one call to the next', async () => {
    const { response } = await inBrowser('page_sizes', { path: '/in/a.pdf' });
    expect(response).not.toHaveProperty('error');
    expect((await inBrowser('page_sizes', { path: '/in/a.pdf' }, {})).response).toMatchObject({ error: { code: 'FILE_ERROR' } });
    expect((await runCall(familyOf, '{"operation":"constructor","args":{}}', {})).response).toMatchObject({ error: { code: 'UNKNOWN_OPERATION' } });
    expect((await runCall(familyOf, '{"operation":"percentage","args":{"x":1}}', {})).response).toMatchObject({ error: { code: 'INVALID_INPUT' } });
  });
});

describe('the installation for Claude', () => {
  it('holds nothing of the browser version', () => {
    const skill = join(tempFolder(), 'toolset');
    execFileSync(process.execPath, ['scripts/build-skill.mjs', skill]);
    const all = readdirSync(skill, { recursive: true, encoding: 'utf8' });
    expect(all.filter((name) => /browser|index\.html|engine\.mjs|pako/i.test(name))).toEqual([]);
    for (const name of all.filter((one) => /^program[\\/][^\\/]+\.mjs$/.test(one))) expect(readFileSync(join(skill, name), 'utf8')).not.toContain('BrowserBuffer');
    expect(existsSync(join(built, 'SKILL.md'))).toBe(false);
  });
});
