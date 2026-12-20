import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { describeFailure, parseRequest } from '../../src/lib/execute';
import { createContext, readText, writeNewFiles } from '../../src/lib/files';
import { card, ToolError } from '../../src/lib/operation';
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
  it('refuses a number that would be rounded, also to zero, and takes every way to write an exact one', () => {
    for (const n of ['1e-400', '4.9e-324', '0.12345678901234567', '9007199254740993', '1'.repeat(500), `1${'0'.repeat(200_000)}1`]) expect(() => parseRequest(`{"operation":"x","args":{"n":${n}}}`), n.slice(0, 30)).toThrow(/JSON number/);
    const exact = ['0', '-0.0', '0e5', '1200.50', '1.2005E+3', '0.30000000000000004', '1e-7', '5e-324', '1.7976931348623157e308', '100e0'];
    for (const n of exact) expect(parseRequest(`{"operation":"x","args":{"n":${n}}}`).args.n, n).toBe(Number(n));
  });
  it('refuses a field given twice, which JSON.parse drops without a word', () => {
    for (const args of ['{"a":1,"a":2}', '{"a":1,"\\u0061":2}', '{"l":[{"b":1},{"b":1,"c":[],"b":3}]}', '{"a{\\"":1,"a{\\"" :2}']) expect(() => parseRequest(`{"operation":"x","args":${args}}`), args).toThrow(/given twice/);
    expect(() => parseRequest('{"operation":"x","operation":"y"}')).toThrow(/given twice/);
    const fine = { a: 'a":1,"a":2 {[', b: [{ a: 1 }, { a: 2 }], c: { a: '\\', b: '}' } };
    expect(parseRequest(JSON.stringify({ operation: 'x', args: fine })).args).toEqual(fine);
  });
  it('refuses half of a character, which a file would change', () => {
    expect(() => parseRequest('{"operation":"x","args":{"t":"a\\ud800"}}')).toThrow(/half of a character/);
    expect(parseRequest('{"operation":"x","args":{"t":"\\ud83d\\ude00 é€"}}').args.t).toBe('😀 é€');
  });
  it('says that the request is missing', () => {
    expect(() => parseRequest(' \r\n')).toThrow('The request is missing');
  });
  it('tells a fault of the program from a fault in the request', () => {
    expect(describeFailure(new TypeError('x')).error.code).toBe('INTERNAL');
    expect(describeFailure(new RangeError('Maximum call stack size exceeded')).error.code).toBe('TOO_LARGE');
    expect(describeFailure(new RangeError('Invalid time zone specified: X')).error.code).toBe('INVALID_INPUT');
    expect(describeFailure(new ToolError('INTERNAL', 'x'), 'convert_unit').error.fix).toBeUndefined();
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
    for (const name of ['.env', '.env.local', 'server.pem', 'id_rsa', 'credentials.json', 'aws-credentials', '.git/config', 'a.txt:stream', 'NUL', 'com1.txt', 'nul .txt', 'a.txt.', 'prod.env', 'id_rsa.bak', 'credential.json', 'credentials-old.csv', '.claude/worktrees', '.claude/settings.json']) {
      await expect(createContext(inside, true).readFile(`${inside}\\${name}`), name).rejects.toMatchObject({ code: 'REFUSED_PATH' });
      await expect(createContext(inside, true).checkOutput(`${inside}\\${name}`), name).rejects.toMatchObject({ code: 'REFUSED_PATH' });
    }
    for (const path of ['\\\\server\\share\\a.txt', '//server/share/a.txt', '\\\\?\\C:\\a.txt', '\\\\.\\pipe\\x']) {
      await expect(createContext(inside, true).readFile(path), path).rejects.toMatchObject({ code: 'REFUSED_PATH' });
    }
    await expect(createContext(inside, true).readFile('a.txt')).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  });
  it('works at the top of a worktree, and not beside it', async () => {
    const { inside } = setUp();
    const worktree = join(inside, '.claude', 'worktrees', 'w1');
    mkdirSync(worktree, { recursive: true });
    writeFileSync(join(inside, '.claude', 'settings.json'), '{}');
    expect(await createContext(worktree, false).checkFolder(worktree)).toBe(worktree);
    expect(await createContext(worktree, true).checkOutput(join(worktree, 'new.txt'))).toBe(join(worktree, 'new.txt'));
    for (const path of ['worktrees/../settings.json', 'worktrees/../new.json', 'worktrees/new.json', 'worktrees/w1/../../new.json', 'worktrees/w1/.git/new']) {
      await expect(createContext(worktree, true).checkOutput(`${inside}/.claude/${path}`), path).rejects.toMatchObject({ code: 'REFUSED_PATH' });
    }
    await expect(createContext(worktree, true).readFile(`${inside}/.claude/worktrees/../settings.json`)).rejects.toMatchObject({ code: 'REFUSED_PATH' });
  });
  it.runIf(process.platform === 'win32')('says how to write a path from Git Bash, and refuses names that Windows does not allow', async () => {
    const { inside } = setUp();
    await expect(createContext(inside, true).readFile('/c/Users/Zoé/a b.csv')).rejects.toMatchObject({ code: 'INVALID_INPUT', fix: 'Give the whole path, such as C:/Users/Zoé/a b.csv.' });
    for (const name of ['a?.txt', 'a*.txt', 'a"b', 'a|b', 'a\nb']) await expect(createContext(inside, true).checkOutput(join(inside, name)), name).rejects.toMatchObject({ code: 'REFUSED_PATH' });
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
    const notes: string[] = [];
    const read = (bytes: number[], encoding?: string) => {
      writeFileSync(path, Buffer.from(bytes));
      return readText(context, { path, encoding }, '', notes);
    };
    // The mark at the start says something else than the request.
    await expect(read([0xff, 0xfe, 0x61, 0], 'windows-1252')).rejects.toMatchObject({ fix: 'Give encoding: utf-16le.' });
    await expect(read([0xff, 0xfe, 0x61, 0])).rejects.toMatchObject({ fix: 'Give encoding: utf-16le.' });
    await expect(read([0xfe, 0xff, 0, 0x61], 'utf-16le')).rejects.toMatchObject({ fix: 'Give encoding: utf-16be.' });
    await expect(read([0xef, 0xbb, 0xbf, 0x61], 'windows-1252')).rejects.toMatchObject({ fix: 'Give encoding: utf-8.' });
    // UTF-16 without a mark, a picture, UTF-8 that is called something else, bytes without a meaning.
    await expect(read([0x61, 0, 0x62, 0])).rejects.toThrow(/NUL/);
    await expect(read([0x89, 0x50, 0x4e, 0x47, 0, 0], 'windows-1252')).rejects.toThrow(/NUL/);
    await expect(read([0xc3, 0xa9], 'windows-1252')).rejects.toThrow(/is utf-8 text/);
    await expect(read([0x61, 0x62, 0x63, 0x64], 'utf-16le')).rejects.toThrow(/is utf-8 text/);
    await expect(read([0x61, 0x81], 'windows-1252')).rejects.toThrow(/not valid/);
    expect(notes).toEqual([]);
    expect(await read([0x61], 'windows-1252')).toBe('a');
    expect(await read([0x61, 0, 0xe9, 0], 'utf-16le')).toBe('aé');
    expect(await read([], 'utf-16le')).toBe('');
    expect(notes).toEqual([]);
    expect(await read([0xef, 0xbb, 0xbf, 0x61])).toBe('a');
    expect(notes).toEqual([expect.stringContaining('byte order mark')]);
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
  it('shows for each tool an example that its own fields accept', async () => {
    for (const { name, example } of all) {
      const { error } = await call(name, example);
      // An example may name a file that is not there, or need approval.
      expect(error === undefined || ['FILE_ERROR', 'NEEDS_APPROVAL'].includes(error.code), `${name}: ${JSON.stringify(error)}`).toBe(true);
    }
  });
  it('writes a card for a tool', () => {
    expect(card(all.find(({ name }) => name === 'convert_number_base')!)).toBe('convert_number_base number:str from_base:int to_base:int uppercase?:bool');
  });
});
