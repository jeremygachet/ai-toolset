// Expected digests: RFC 1321, FIPS 180-4 examples and Python 3.12 hashlib.
import { createHash } from 'node:crypto';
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

describe('hashes', () => {
  it('match the published vectors', () => {
    expect(algorithms.map((a) => crypto.digestText('abc', a).digest)).toEqual(algorithms.map((a) => ABC[a]));
    expect(crypto.digestText('', 'md5').digest).toBe('d41d8cd98f00b204e9800998ecf8427e');
  });
  it('MD5 is right around the block size', () => {
    expect([55, 56, 64, 119, 120].map((n) => crypto.digestText('a'.repeat(n), 'md5').digest)).toEqual([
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
  it('are refused, not hashed as U+FFFD', () => {
    for (const a of algorithms) expect(() => crypto.digestText('a\ud83c', a)).toThrow(/surrogate/);
  });
});

describe('checksumFile', () => {
  let dir: string;
  let abc: string;
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'jellykit-crypto-'));
    abc = join(dir, 'abc é.txt');
    writeFileSync(abc, 'abc');
  });
  afterAll(() => rmSync(dir, { recursive: true }));

  it('hashes the bytes of a file', async () => {
    for (const a of algorithms) expect(await crypto.checksumFile(abc, a)).toMatchObject({ algorithm: a, hex: ABC[a], bytes: 3, match: null });
  });
  it('streams a file larger than one chunk', async () => {
    const big = join(dir, 'million.txt');
    writeFileSync(big, 'a'.repeat(1_000_000));
    // FIPS 180-4 example: one million times "a"
    expect((await crypto.checksumFile(big, 'sha256')).hex).toBe('cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0');
  });
  it('reads a file once for several algorithms, and gives the same digests', async () => {
    const many = await crypto.hashFileWith(abc, algorithms);
    expect(many).toEqual({ hex: ABC, bytes: 3 });
    const big = join(dir, 'chunks.bin');
    // More than two chunks of 1 MiB, with a last part that is not full.
    writeFileSync(big, Buffer.alloc(2_500_000, 7));
    const both = await crypto.hashFileWith(big, ['md5', 'sha256']);
    expect(both.bytes).toBe(2_500_000);
    expect(both.hex.md5).toBe(createHash('md5').update(Buffer.alloc(2_500_000, 7)).digest('hex'));
    expect(both.hex.sha256).toBe(createHash('sha256').update(Buffer.alloc(2_500_000, 7)).digest('hex'));
    await expect(crypto.hashFileWith(abc, ['md5', 'crc32' as 'md5'])).rejects.toThrow(/md5, sha1/);
  });
  it('keeps the byte order mark and line ends', async () => {
    const windows = join(dir, 'windows.txt');
    writeFileSync(windows, '\ufeffabc');
    expect((await crypto.checksumFile(windows, 'sha256')).hex).toBe('1c28dc3f1f804a1ad9c9b4b4cf5e2658d16ad4ed08e3020d04a8d2865018947c');
  });
  it('compares with an expected hash, ignoring case and outer spaces', async () => {
    expect((await crypto.checksumFile(abc, 'sha256', `  ${ABC.sha256.toUpperCase()}\r\n`)).match).toBe(true);
    expect((await crypto.checksumFile(abc, 'sha256', ABC.sha256.replace(/^b/, 'c'))).match).toBe(false);
  });
  it('refuses an expected hash that cannot belong to the algorithm', async () => {
    await expect(crypto.checksumFile(abc, 'sha256', ABC.md5)).rejects.toThrow(/64 hex/);
    await expect(crypto.checksumFile(abc, 'md5', 'z'.repeat(32))).rejects.toThrow(/32 hex/);
    await expect(crypto.checksumFile(abc, 'md5', '')).rejects.toThrow(/32 hex/);
  });
  it('refuses a folder, a missing file and an unknown algorithm', async () => {
    await expect(crypto.checksumFile(dir, 'md5')).rejects.toThrow(/not a regular file/);
    await expect(crypto.checksumFile(join(dir, 'none'), 'md5')).rejects.toThrow(/ENOENT/);
    await expect(crypto.checksumFile(abc, 'crc32' as 'md5')).rejects.toThrow(/md5, sha1/);
  });
});

describe('parseJwtStructure', () => {
  it('reads header, payload and dates', () => {
    const r = crypto.parseJwtStructure('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.c2lnbmF0dXJl', NOW);
    expect(r.header).toEqual({ alg: 'HS256', typ: 'JWT' });
    expect(r.payload).toEqual({ sub: '1234567890', name: 'John Doe', iat: 1516239022 });
    expect(r.claims.find((c) => c.key === 'iat')?.formatted).toMatch(/^2018-01-18T01:30:22\.000Z/);
    expect(r.warnings).toEqual([]);
  });
  it('refuses bytes that are not UTF-8 instead of replacing them', () => {
    expect(() => crypto.parseJwtStructure(jwt(Buffer.from('{"name":"Caf\xe9"}', 'latin1')), NOW)).toThrow(/payload.*UTF-8/);
    expect(crypto.parseJwtStructure(jwt('{"name":"Cafe\u0301"}'), NOW).payload.name).toBe('Cafe\u0301');
  });
  it('ignores one byte order mark before the JSON, as RFC 8259 allows', () => {
    const r = crypto.parseJwtStructure(jwt('\ufeff{"sub":"\ufeff1"}', '\ufeff{"alg":"HS256"}'), NOW);
    expect(r.header).toEqual({ alg: 'HS256' });
    expect(r.payload).toEqual({ sub: '\ufeff1' });
    expect(JSON.parse(r.payloadJson)).toEqual({ sub: '\ufeff1' });
    expect(() => crypto.parseJwtStructure(jwt('\ufeff\ufeff{"sub":"1"}'), NOW)).toThrow(/not valid JSON/);
  });
  it('says so when the JSON is nested too deeply', () => {
    const nested = (levels: number) => `{"a":${'['.repeat(levels)}${']'.repeat(levels)}}`;
    expect(() => crypto.parseJwtStructure(jwt(nested(100_000)), NOW)).toThrow(/JWT payload is nested too deeply/);
    expect(() => crypto.parseJwtStructure(jwt('{}', nested(100_000)), NOW)).toThrow(/JWT header is nested too deeply/);
    expect(JSON.parse(crypto.parseJwtStructure(jwt(nested(100)), NOW).payloadJson)).toEqual(JSON.parse(nested(100)));
  });
  it('refuses wrong Base64URL padding', () => {
    expect(() => crypto.base64UrlToBytes('YQ=')).toThrow(/Invalid Base64URL/);
    expect(() => crypto.base64ToBytes('YQ=')).toThrow(/Invalid Base64/);
    expect(Array.from(crypto.base64UrlToBytes('YQ=='))).toEqual([97]);
    expect(Array.from(crypto.base64UrlToBytes('YQ'))).toEqual([97]);
  });
});

describe('JWT numbers and keys', () => {
  it('keeps every digit in payloadJson and warns about the rounded value', () => {
    const r = crypto.parseJwtStructure(jwt('{"id":12345678901234567890,"n":[9007199254740993],"a":1.0,"b":0.1,"c":1e3,"d":-0}'), NOW);
    expect(r.payloadJson).toContain('"id": 12345678901234567890');
    expect(r.payloadJson).toContain('9007199254740993');
    expect(r.payloadJson).toContain('"b": 0.1');
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toMatch(/12345678901234567890.*9007199254740993/);
    expect(r.warnings[0]).not.toMatch(/0\.1|1e3/);
  });
  it('compares long numbers in linear time', () => {
    const zeros = '0'.repeat(60_000);
    const start = performance.now();
    const r = crypto.parseJwtStructure(jwt(`{"a":1${zeros}1${zeros}1,"b":1${'0'.repeat(20)},"c":0.0}`), NOW);
    expect(performance.now() - start).toBeLessThan(1000);
    // b is 10^20, which a double holds exactly; a is not.
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toMatch(/are: a = 10/);
    expect(r.warnings[0]).not.toMatch(/, [bc] = /);
  });
  it('does not show a number beyond the range of doubles as null', () => {
    const r = crypto.parseJwtStructure(jwt('{"x":1e400}'), NOW);
    expect(r.payloadJson).toContain('1e400');
    expect(r.warnings.join()).toMatch(/1e400/);
  });
  it('warns about a repeated key, at the same level only', () => {
    expect(crypto.parseJwtStructure(jwt('{"sub":"a","x":{"sub":"c"},"s\\u0075b":"b"}'), NOW).warnings.join()).toMatch(/repeated.*sub/i);
    expect(crypto.parseJwtStructure(jwt('{"sub":"a:{","x":[{"sub":"c"},{"sub":"d"}]}'), NOW).warnings).toEqual([]);
  });
  it('labels a claim named constructor as custom', () => {
    expect(crypto.parseJwtStructure(jwt('{"constructor":"x"}'), NOW).claims[0].label).toBe('Custom Claim');
  });
});

describe('JWT dates', () => {
  it('warns, and does not throw, when a date is too large to show', () => {
    const r = crypto.parseJwtStructure(jwt('{"nbf":1e20}'), NOW);
    expect(r.isNotYetValid).toBe(true);
    expect(r.warnings.join()).toMatch(/nbf/);
    expect(crypto.parseJwtStructure(jwt('{"exp":1e20}'), NOW).warnings.join()).toMatch(/exp/);
  });
  it('warns when a date is not a number, so expiry was not checked', () => {
    const r = crypto.parseJwtStructure(jwt('{"exp":"1516239022"}'), NOW);
    expect(r.isExpired).toBe(false);
    expect(r.warnings.join()).toMatch(/exp.*not a number/);
  });
  it('compares fractions of a second', () => {
    expect(crypto.parseJwtStructure(jwt('{"exp":100.5}'), 100_900).isExpired).toBe(true);
    expect(crypto.parseJwtStructure(jwt('{"nbf":100.5}'), 100_900).isNotYetValid).toBe(false);
    expect(crypto.parseJwtStructure(jwt('{"exp":100}'), 100_000).warnings.join()).toMatch(/expired 0s ago/);
  });
  it('warns about a signature that is not Base64URL', () => {
    expect(crypto.parseJwtStructure(jwt('{}', undefined, '!!!'), NOW).warnings.join()).toMatch(/signature/i);
  });
});
