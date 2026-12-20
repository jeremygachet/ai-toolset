import { linkSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { call, tempFolder } from './helpers';

const shown = (path: string) => path.replaceAll('\\', '/');
function folderWith(files: Record<string, string>) {
  const cwd = tempFolder();
  const paths = Object.entries(files).map(([name, text]) => {
    const path = join(cwd, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
    return path;
  });
  return { cwd, paths };
}

describe('checksum_file', () => {
  // Published test vectors for "abc" (RFC 1321, FIPS 180).
  it.each([
    ['md5', '900150983cd24fb0d6963f7d28e17f72'],
    ['sha1', 'a9993e364706816aba3e25717850c26c9cd0d89d'],
    ['sha256', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
    ['sha384', 'cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7'],
    ['sha512', 'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f']
  ])('gives the %s', async (algorithm, hash) => {
    const { cwd, paths: [path] } = folderWith({ 'abc.txt': 'abc' });
    expect((await call('checksum_file', { path, algorithm }, { cwd })).result).toEqual({ algorithm, hash, bytes: 3 });
  });
  it('compares with an expected hash', async () => {
    const { cwd, paths: [path] } = folderWith({ 'abc.txt': 'abc' });
    const good = ' 900150983CD24FB0D6963F7D28E17F72 ';
    expect(await call('checksum_file', { path, algorithm: 'md5', expected_hash: good }, { cwd })).toMatchObject({ result: { match: true }, warnings: [expect.stringContaining('not secure')] });
    expect((await call('checksum_file', { path, algorithm: 'md5', expected_hash: '0'.repeat(32) }, { cwd })).result).toMatchObject({ match: false });
    for (const expected_hash of ['', '0'.repeat(40), 'g'.repeat(32)]) {
      expect((await call('checksum_file', { path, algorithm: 'md5', expected_hash }, { cwd })).error?.message).toContain('32 hex digits');
    }
  });
  it('gives several checksums from one call with algorithms', async () => {
    const { cwd, paths: [path] } = folderWith({ 'abc.txt': 'abc' });
    const answer = await call('checksum_file', { path, algorithms: ['sha256', 'md5'] }, { cwd });
    expect(answer.result).toEqual({
      bytes: 3,
      hashes: { sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', md5: '900150983cd24fb0d6963f7d28e17f72' }
    });
    expect(answer.warnings).toEqual([expect.stringContaining('md5 is not secure')]);
  });
  it('takes algorithm or algorithms, never both and never neither', async () => {
    const { cwd, paths: [path] } = folderWith({ 'abc.txt': 'abc' });
    const message = async (args: object) => (await call('checksum_file', { path, ...args }, { cwd })).error?.message;
    expect(await message({})).toContain('exactly one of algorithm and algorithms');
    expect(await message({ algorithm: 'md5', algorithms: ['md5'] })).toContain('exactly one of algorithm and algorithms');
    expect(await message({ algorithms: ['md5'], expected_hash: '0'.repeat(32) })).toContain('expected_hash goes with algorithm');
    expect(await message({ algorithms: ['md5', 'md5'] })).toContain('names an algorithm twice');
    expect(await message({ algorithms: ['crc32'] })).toContain('sha512');
    expect(await message({ algorithms: [] })).toBeDefined();
  });
  it('needs approval outside the folder, and a file', async () => {
    const { cwd, paths: [path] } = folderWith({ 'a/abc.txt': 'abc', 'b/x.txt': '' });
    expect((await call('checksum_file', { path, algorithm: 'sha256' }, { cwd: join(cwd, 'b') })).error?.code).toBe('NEEDS_APPROVAL');
    expect((await call('checksum_file', { path, algorithm: 'sha256' }, { cwd: join(cwd, 'b'), approved: true })).error).toBeUndefined();
    expect((await call('checksum_file', { path: join(cwd, 'a'), algorithm: 'sha256' }, { cwd })).error?.message).toContain('is not a file');
    expect((await call('checksum_file', { path, algorithm: 'crc32' }, { cwd })).error?.message).toContain('sha512');
  });
});

describe('find_duplicate_files', () => {
  it('finds the copies', async () => {
    const { cwd, paths } = folderWith({ 'a.txt': 'same content', 'copy-of-a.txt': 'same content', 'b.txt': 'other words!' });
    expect(await call('find_duplicate_files', { paths }, { cwd })).toEqual({
      operation: 'find_duplicate_files',
      result: { files_compared: 3, groups_of_duplicates: 1, extra_copies: 1, reclaimable_bytes: 12 },
      assumptions: [expect.stringContaining('content is the same')],
      untrusted_content: { groups: [{ group: 1, copies: 2, bytes_each: 12, files: [shown(paths[0]), shown(paths[1])] }] }
    });
  });
  it('does not take a file for a copy of itself, and lists empty files apart', async () => {
    const { cwd, paths } = folderWith({ 'a.txt': 'a', 'e1.txt': '', 'e2.txt': '' });
    linkSync(paths[0], join(cwd, 'z-hard-link.txt'));
    const answer = await call('find_duplicate_files', { paths: [cwd, paths[0], paths[0]] }, { cwd });
    expect(answer.result).toEqual({ files_compared: 1, groups_of_duplicates: 0, extra_copies: 0, reclaimable_bytes: 0, empty_files: 2, hard_links: 1 });
    expect(answer.untrusted_content).toEqual({ groups: [], empty_files: paths.slice(1).map(shown), hard_links: [shown(join(cwd, 'z-hard-link.txt'))] });
  });
  it('says what it did not search', async () => {
    const { cwd } = folderWith({ 'a.txt': 'same', 'sub/b.txt': 'same', '.git/c.txt': 'same', '.env': 'same' });
    symlinkSync(join(cwd, 'sub'), join(cwd, 'link'), 'junction');
    const flat = await call('find_duplicate_files', { paths: [cwd] }, { cwd });
    expect(flat.result).toEqual({ files_compared: 1, groups_of_duplicates: 0, extra_copies: 0, reclaimable_bytes: 0, links_not_followed: 1, subfolders_not_searched: 2, protected_not_read: 1 });
    expect(flat.warnings).toContainEqual(expect.stringContaining('recursive is false'));
    const deep = await call('find_duplicate_files', { paths: [cwd], recursive: true }, { cwd });
    expect(deep.result).toEqual({ files_compared: 2, groups_of_duplicates: 1, extra_copies: 1, reclaimable_bytes: 4, links_not_followed: 1, protected_not_read: 2 });
    expect(deep.untrusted_content).toMatchObject({ protected_not_read: [shown(join(cwd, '.env')), shown(join(cwd, '.git'))] });
  });
  it('gives a long list in parts', async () => {
    const files = Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`${'long-name-'.repeat(6)}${String(i).padStart(3, '0')}.txt`, i < 200 ? 'big group' : `pair ${Math.floor(i / 2)}`]));
    const { cwd, paths } = folderWith(files);
    const found: string[] = [];
    let cursor: number | undefined;
    let parts = 0;
    do {
      const answer = await call('find_duplicate_files', { paths: [cwd], ...(cursor && { cursor }) }, { cwd });
      expect(answer.result).toMatchObject({ groups_of_duplicates: 51, extra_copies: 249 });
      for (const { files } of (answer.untrusted_content as { groups: Array<{ files: string[] }> }).groups) found.push(...files);
      cursor = (answer.result as { next_cursor?: number }).next_cursor;
      parts++;
    } while (cursor);
    expect(parts).toBeGreaterThan(1);
    expect(found.sort()).toEqual(paths.map(shown).sort());
    expect((await call('find_duplicate_files', { paths: [cwd], cursor: 300 }, { cwd })).error?.message).toContain('after the end');
  });
  it('refuses wrong, secret and outside paths', async () => {
    const { cwd, paths } = folderWith({ 'a/a.txt': 'x', 'b/.env': 'x' });
    const run = async (path: string, folder = cwd) => (await call('find_duplicate_files', { paths: [path] }, { cwd: folder })).error?.code;
    expect(await run(join(cwd, 'none.txt'))).toBe('FILE_ERROR');
    expect(await run(paths[1])).toBe('REFUSED_PATH');
    expect(await run(paths[0], join(cwd, 'b'))).toBe('NEEDS_APPROVAL');
    expect((await call('find_duplicate_files', { paths: [] }, { cwd })).error?.message).toContain('paths');
  });
});
