import { createHash } from 'node:crypto';
import { linkSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as zip from '../../vendor/jellykit/engines/zip-binary-engine';

const file = (path: string, hash: string, size: number): zip.DuplicateFileInput => ({ id: path, name: path, path, size, lastModified: 0, hash });

describe('SHA-256', () => {
  it('matches the published vector and node:crypto around the block size', async () => {
    expect(zip.sha256HexBytes(new TextEncoder().encode('abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    for (const n of [0, 55, 56, 63, 64, 65, 1000]) {
      const bytes = new Uint8Array(n).fill(97);
      const expected = createHash('sha256').update(bytes).digest('hex');
      expect(zip.sha256HexBytes(bytes)).toBe(expected);
      expect(await zip.hashBlobSha256Chunked(new Blob([bytes]), 7)).toBe(expected);
    }
  });
});

describe('groupDuplicateFiles', () => {
  it('groups files with the same bytes', () => {
    const r = zip.groupDuplicateFiles([file('a.txt', 'h1', 5), file('copy.txt', 'h1', 5), file('b.txt', 'h2', 7)]);
    expect(r).toMatchObject({ totalFiles: 3, uniqueCount: 2, duplicateFileCount: 1, reclaimableBytes: 5 });
    expect(r.duplicateGroups.map((g) => g.files.map((f) => f.path))).toEqual([['a.txt', 'copy.txt']]);
  });
  it('does not count a file listed twice as its own duplicate', () => {
    const r = zip.groupDuplicateFiles([file('a.txt', 'h1', 5), file('a.txt', 'h1', 5)]);
    expect(r).toMatchObject({ totalFiles: 1, uniqueCount: 1, duplicateGroups: [], duplicateFileCount: 0, reclaimableBytes: 0, repeatedPaths: ['a.txt'] });
  });
  it('reports empty files apart from duplicates', () => {
    const r = zip.groupDuplicateFiles([file('e1', 'h0', 0), file('e2', 'h0', 0), file('b.txt', 'h2', 7)]);
    expect(r).toMatchObject({ totalFiles: 3, uniqueCount: 1, duplicateGroups: [], duplicateFileCount: 0 });
    expect(r.emptyFiles.map((f) => f.path)).toEqual(['e1', 'e2']);
  });
  it('refuses a file without a hash', () => {
    expect(() => zip.groupDuplicateFiles([file('a', '', 5), file('b', '', 9)])).toThrow(/hash/);
  });
});

describe('hashBlobSha256Chunked', () => {
  it('refuses a chunk size that would never end', async () => {
    let reads = 0;
    const blob = Object.defineProperty(new Blob(['abc']), 'size', {
      get: () => {
        if (++reads > 1000) throw new Error('endless loop');
        return 3;
      }
    });
    for (const size of [0, -1, Number.NaN]) await expect(zip.hashBlobSha256Chunked(blob, size)).rejects.toThrow(/chunk/i);
  });
});

describe('findDuplicateFiles', () => {
  let dir: string;
  const at = (...names: string[]) => join(dir, ...names);
  beforeAll(() => {
    dir = realpathSync.native(mkdtempSync(join(tmpdir(), 'jellykit-zip-')));
    mkdirSync(at('sub'));
    mkdirSync(at('links'));
    writeFileSync(at('a.txt'), 'same é');
    writeFileSync(at('b.txt'), 'other');
    writeFileSync(at('copy.txt'), 'same é');
    writeFileSync(at('empty1'), '');
    writeFileSync(at('empty2'), '');
    writeFileSync(at('sub', 'deep.txt'), 'same é');
    linkSync(at('b.txt'), at('links', 'hard.txt'));
    symlinkSync(at('sub'), at('links', 'junction'), 'junction');
  });
  afterAll(() => rmSync(dir, { recursive: true }));

  it('finds files with the same bytes', async () => {
    const r = await zip.findDuplicateFiles([at('a.txt'), at('copy.txt'), at('b.txt')]);
    expect(r).toMatchObject({ totalFiles: 3, duplicateFileCount: 1, reclaimableBytes: 7, unreadable: [] });
    expect(r.duplicateGroups[0].files.map((f) => f.path)).toEqual([at('a.txt'), at('copy.txt')]);
    expect(r.duplicateGroups[0].hash).toBe(createHash('sha256').update('same é').digest('hex'));
  });
  it('searches subfolders only when asked, and reports those it left out', async () => {
    const flat = await zip.findDuplicateFiles([dir]);
    expect(flat).toMatchObject({ totalFiles: 5, duplicateFileCount: 1, skippedFolders: [at('links'), at('sub')] });
    expect(flat.emptyFiles).toHaveLength(2);
    const deep = await zip.findDuplicateFiles([dir], { recursive: true });
    expect(deep).toMatchObject({ duplicateFileCount: 2, skippedFolders: [], skippedLinks: [at('links', 'junction')] });
  });
  it('does not report a folder as left out when it is searched as well', async () => {
    for (const paths of [[dir, at('sub')], [at('sub'), dir], [dir, dir, `${at('links')}/../sub`]]) {
      expect((await zip.findDuplicateFiles(paths)).skippedFolders, paths.join()).toEqual([at('links')]);
    }
  });
  it('counts one file once, however its path is written', async () => {
    const r = await zip.findDuplicateFiles([at('a.txt'), `${at('sub')}/../a.txt`, dir]);
    expect(r.repeatedPaths).toHaveLength(2);
    expect(r.duplicateGroups[0].files).toHaveLength(2);
  });
  it('does not call a hard link a duplicate, since deleting it frees nothing', async () => {
    const r = await zip.findDuplicateFiles([at('b.txt'), at('links', 'hard.txt')]);
    expect(r).toMatchObject({ totalFiles: 1, duplicateGroups: [], repeatedPaths: [at('links', 'hard.txt')] });
  });
  it('does not follow links, and reports what it cannot read', async () => {
    const r = await zip.findDuplicateFiles([at('links', 'junction'), at('none.txt'), at('a.txt')]);
    expect(r.skippedLinks).toEqual([at('links', 'junction')]);
    expect(r.unreadable).toEqual([{ path: at('none.txt'), reason: expect.stringMatching(/ENOENT/) }]);
    expect(r.totalFiles).toBe(1);
  });
  it('refuses an empty list', async () => {
    await expect(zip.findDuplicateFiles([])).rejects.toThrow(/at least one/);
  });
});
