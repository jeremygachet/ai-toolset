// Expected digests: RFC 1321, FIPS 180-4 examples and Python 3.12 hashlib.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as crypto from '../../vendor/jellykit/engines/encoding-crypto';

const ABC = {
  md5: '900150983cd24fb0d6963f7d28e17f72',
  sha1: 'a9993e364706816aba3e25717850c26c9cd0d89d',
  sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  sha384: 'cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7',
  sha512: 'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f'
} as const;
const algorithms = Object.keys(ABC) as (keyof typeof ABC)[];

// Tokens are built with Node's own base64url, not with the engine.
const jwt = (payload: string | Buffer, header = '{"alg":"HS256","typ":"JWT"}', signature = 'c2ln') =>
  `${Buffer.from(header).toString('base64url')}.${Buffer.from(payload).toString('base64url')}.${signature}`;
const NOW = Date.UTC(2026, 0, 1);

describe('upstream hashes', () => {
  it('match the published vectors', async () => {
    expect((await crypto.computeAllHashes('abc')).map((h) => h.hex)).toEqual(algorithms.map((a) => ABC[a]));
    expect(crypto.md5Hex('')).toBe('d41d8cd98f00b204e9800998ecf8427e');
  });
  it('MD5 is right around the block size', () => {
    expect([55, 56, 64, 119, 120].map((n) => crypto.md5Hex('a'.repeat(n)))).toEqual([
      'ef1772b6dff9a122358552954ad0df65', '3b0c8ac703f828b04c6c197006d17218', '014842d480b571495a4a0363793f7367',
      '8a7bd0732ed6a28ce75f6dabc90e1613', '5f61c0ccad4cac44c75ff505e1f1e537'
    ]);
  });
});

describe('digestText', () => {
  it('matches the published vectors in hex and Base64', () => {
    for (const a of algorithms) expect(crypto.digestText('abc', a).digest).toBe(ABC[a]);
    expect(crypto.digestText('hello world', 'sha256').digest).toBe('b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9');
    expect(crypto.digestText('', 'sha256').digest).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(crypto.digestText('abc', 'md5', 'base64').digest).toBe('kAFQmDzST7DWlj99KOF/cg==');
  });
  it('hashes the exact UTF-8 bytes: accents, emoji, byte order mark and line ends', () => {
    const sha = (text: string) => crypto.digestText(text, 'sha256').digest;
    expect(sha('Café')).toBe('73473dcc12b763085904a5279d048c4d5b3b008c46f1f32443b99de04aa83a14');
    expect(sha('Cafe\u0301')).toBe('c42cc7a1ca08364b6fd859fa50d2454730a8236290a423373cc630da77c6d711');
    expect(sha('👩\u200d💻')).toBe('427274538f1f24ef137872891551ffb4263f6edd90c80c533534578e8a5a9893');
    expect(sha('\ufeffabc')).toBe('1c28dc3f1f804a1ad9c9b4b4cf5e2658d16ad4ed08e3020d04a8d2865018947c');
    expect(sha('a\r\nb')).toBe('18745f36a05e29072709042d6062ce54f1b08ff36c27ba80c39f81fb010c8ce2');
  });
  it('warns that MD5 and SHA-1 are not secure', () => {
    expect(algorithms.map((a) => crypto.digestText('abc', a).warnings.length)).toEqual([1, 1, 0, 0, 0]);
  });
  it('refuses an unknown algorithm or format', () => {
    expect(() => crypto.digestText('abc', 'sha3' as 'sha1')).toThrow(/md5, sha1, sha256, sha384, sha512/);
    expect(() => crypto.digestText('abc', 'constructor' as 'sha1')).toThrow(/md5, sha1/);
    expect(() => crypto.digestText('abc', 'sha1', 'latin1' as 'hex')).toThrow(/hex or base64/);
  });
});
describe('half surrogate pairs', () => {
  it('are refused, not hashed as U+FFFD', async () => {
    await expect(crypto.hashText('SHA-256', 'a\ud83c')).rejects.toThrow(/surrogate/);
    expect(() => crypto.digestText('a\ud83c', 'sha256')).toThrow(/surrogate/);
  });
});
