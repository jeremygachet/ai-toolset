import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseRequest } from '../../src/lib/execute';
import { createContext, readText, writeNewFiles } from '../../src/lib/files';
import { card } from '../../src/lib/operation';
import { families } from '../../src/tools/index';
import { call, tempFolder } from './helpers';

describe('requests', () => {
  it('refuses unknown fields, missing fields and wrong types, and gives the fields', async () => {
    const good = { category: 'length', value: 1, from_unit: 'mi', to_unit: 'km' };
    expect((await call('convert_unit', { ...good, extra: 1 })).error).toMatchObject({ code: 'INVALID_INPUT', message: 'unknown field "extra"', fix: expect.stringContaining('from_unit:str') });
    expect((await call('convert_unit', { ...good, value: '1' })).error?.message).toBe('value must be number');
    expect((await call('convert_unit', {})).error?.message).toContain('missing field "category"');
  });
  it('names close operations when there is none with this name', async () => {
    expect((await call('convert_units', {})).error).toMatchObject({ code: 'UNKNOWN_OPERATION', fix: expect.stringContaining('convert_unit') });
  });
  it('refuses numbers that JavaScript would change', () => {
    expect(() => parseRequest('{"operation":"x","args":{"n":12345678901234567890}}')).toThrow(/too many digits/);
    expect(() => parseRequest('{"operation":"x","args":{"n":0.12345678901234567890123}}')).toThrow(/too many digits/);
    expect(() => parseRequest('{"operation":"x","args":{"n":1e999}}')).toThrow(/too large/);
    expect(parseRequest('{"operation":"x","args":{"n":[0.1,1e21,-9007199254740991,1000000]}}').args).toEqual({ n: [0.1, 1e21, -9007199254740991, 1000000] });
  });
  it('refuses what is not a request', () => {
    for (const text of ['', 'null', '[]', '{"operation":1}', '{"operation":"x","args":[]}', '{"operation":"x","more":1}']) expect(() => parseRequest(text)).toThrow();
  });
});

describe('files', () => {
  const setUp = () => {
    const folder = tempFolder();
    const inside = join(folder, 'projet é');
    mkdirSync(inside);
    writeFileSync(join(inside, 'a.txt'), 'é');
    writeFileSync(join(folder, 'outside.txt'), 'x');
    return { folder, inside };
  };
  it('reads in the current folder, and elsewhere only when approved', async () => {
    const { folder, inside } = setUp();
    expect(await readText(createContext(inside, false), { path: join(inside, 'a.txt') })).toBe('é');
    await expect(createContext(inside, false).readFile(join(folder, 'outside.txt'))).rejects.toMatchObject({ code: 'NEEDS_APPROVAL' });
    await expect(createContext(inside, false).readFile(join(inside, '..', 'outside.txt'))).rejects.toMatchObject({ code: 'NEEDS_APPROVAL' });
    expect(await createContext(inside, true).readFile(join(folder, 'outside.txt'))).toHaveLength(1);
  });
  it('follows links before it decides', async () => {
    const { folder, inside } = setUp();
    symlinkSync(folder, join(inside, 'link'), 'junction');
    await expect(createContext(inside, false).readFile(join(inside, 'link', 'outside.txt'))).rejects.toMatchObject({ code: 'NEEDS_APPROVAL' });
  });
  it('refuses secrets, hidden folders, network paths, devices and streams, also when approved', async () => {
    const { inside } = setUp();
    for (const name of ['.env', '.env.local', 'server.pem', 'id_rsa', 'credentials.json', 'aws-credentials', '.git/config', 'a.txt:stream', 'NUL', 'com1.txt', 'a.txt.']) {
      await expect(createContext(inside, true).readFile(`${inside}\\${name}`), name).rejects.toMatchObject({ code: 'REFUSED_PATH' });
      await expect(createContext(inside, true).checkOutput(`${inside}\\${name}`), name).rejects.toMatchObject({ code: 'REFUSED_PATH' });
    }
    for (const path of ['\\\\server\\share\\a.txt', '//server/share/a.txt', '\\\\?\\C:\\a.txt', '\\\\.\\pipe\\x']) {
      await expect(createContext(inside, true).readFile(path), path).rejects.toMatchObject({ code: 'REFUSED_PATH' });
    }
    await expect(createContext(inside, true).readFile('a.txt')).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  });
  it('creates files only when approved and never replaces one', async () => {
    const { inside } = setUp();
    await expect(createContext(inside, false).checkOutput(join(inside, 'new.txt'))).rejects.toMatchObject({ code: 'NEEDS_APPROVAL' });
    await expect(createContext(inside, true).checkOutput(join(inside, 'a.txt'))).rejects.toMatchObject({ code: 'FILE_ERROR' });
    await expect(createContext(inside, true).checkOutput(join(inside, 'none', 'b.txt'))).rejects.toMatchObject({ code: 'FILE_ERROR' });
    const path = await createContext(inside, true).checkOutput(join(inside, 'new.txt'));
    // All or none: the second file exists already.
    await expect(writeNewFiles([{ path, bytes: new Uint8Array(1) }, { path: join(inside, 'a.txt'), bytes: new Uint8Array(1) }])).rejects.toMatchObject({ code: 'FILE_ERROR' });
    expect(() => readFileSync(path)).toThrow();
    expect(readFileSync(join(inside, 'a.txt'), 'utf8')).toBe('é');
  });
  it('reads text strictly', async () => {
    const { inside } = setUp();
    const path = join(inside, 'old.txt');
    writeFileSync(path, Buffer.from([0x63, 0x61, 0x66, 0xe9]));
    const context = createContext(inside, false);
    await expect(readText(context, { path })).rejects.toMatchObject({ code: 'INVALID_INPUT', fix: expect.stringContaining('windows-1252') });
    expect(await readText(context, { path, encoding: 'windows-1252' })).toBe('café');
    await expect(readText(context, {})).rejects.toThrow(/exactly one/);
    await expect(readText(context, { path, text: 'a' })).rejects.toThrow(/exactly one/);
    expect(await readText(context, { text: '' })).toBe('');
  });
});

describe('the list', () => {
  const all = families.flatMap(({ operations }) => operations);
  it('has no name twice, and a short French title for each tool', () => {
    expect(new Set(all.map(({ name }) => name)).size).toBe(all.length);
    for (const { name, title, required, fields } of all) {
      expect(title.length, name).toBeLessThanOrEqual(110);
      expect(Object.keys(fields), name).toEqual(expect.arrayContaining(required));
    }
  });
  it('writes a card for a tool', () => {
    expect(card(all.find(({ name }) => name === 'convert_number_base')!)).toBe('convert_number_base number:str from_base:int to_base:int uppercase?:bool');
  });
});
