import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { call, tempFolder } from './helpers';

const convert = (format: string, direction: string, text: string, more: object = {}) => call('convert_encoding', { format, direction, text, ...more });
const encode = async (format: string, text: string, more: object = {}) => (await convert(format, 'encode', text, more)).untrusted_content;
const decode = async (format: string, text: string, more: object = {}) => (await convert(format, 'decode', text, more)).untrusted_content;
const refusal = async (format: string, direction: string, text: string, more: object = {}) => {
  const answer = await convert(format, direction, text, more);
  expect(answer.untrusted_content, `${format} ${direction} ${text}`).toBeUndefined();
  return answer.error!.message;
};

describe('convert_encoding', () => {
  it('encodes and decodes the catalogue examples', async () => {
    expect(await encode('ascii', 'Hi', { number_base: 'decimal' })).toBe('72 105');
    expect(await encode('base32', 'foobar')).toBe('MZXW6YTBOI======');
    expect(await encode('base64', 'Café')).toBe('Q2Fmw6k=');
    expect(await decode('base64', 'Q2Fmw6k=')).toBe('Café');
    expect(await encode('binary', 'Hi')).toBe('01001000 01101001');
    expect(await encode('code_points', 'é€')).toBe('U+00E9 U+20AC');
    expect(await decode('hex', '43 61 66 c3 a9')).toBe('Café');
    expect(await encode('hex', 'Café', { separator: 'none' })).toBe('436166c3a9');
    expect(await decode('html_entities', '&eacute; &amp; &lt;b&gt;')).toBe('é & <b>');
    expect(await encode('html_entities', '<b>é</b>')).toBe('&lt;b&gt;&#233;&lt;/b&gt;');
    expect(await encode('morse', 'SOS')).toBe('... --- ...');
    expect(await encode('octal', 'Hi!')).toBe('110 151 041');
    expect(await encode('rot13', 'Hello')).toBe('Uryyb');
    expect(await encode('rot13', 'Uryyb')).toBe('Hello');
    expect(await encode('unicode_escapes', 'Café')).toBe('Caf\\u00E9');
    expect(await decode('url', 'a+b%20c%C3%A9')).toBe('a+b cé');
    expect(await encode('url', 'a b&c=é', { url_mode: 'component' })).toBe('a%20b%26c%3D%C3%A9');
  });
  it('comes back to the same text', async () => {
    const text = 'L’été à 5 € 🌍\n"a" & b';
    for (const format of ['base64', 'base32', 'hex', 'binary', 'octal', 'code_points', 'unicode_escapes', 'html_entities', 'rot13', 'rot47']) {
      expect(await decode(format, (await encode(format, text)) as string), format).toBe(text);
    }
  });
  it('follows the options', async () => {
    // Bytes FB EF BF: "+++/" in the usual alphabet.
    expect(await encode('base64', '>>>???', { url_safe: true })).toBe('Pj4-Pz8_');
    expect(await encode('base64', 'Café', { padding: false })).toBe('Q2Fmw6k');
    expect(await encode('base32', 'foobar', { padding: false, lowercase: true })).toBe('mzxw6ytboi');
    expect(await encode('hex', 'Hj', { separator: 'prefix', uppercase: true })).toBe('0x48 0x6A');
    expect(await encode('hex', 'Hj', { separator: 'colon' })).toBe('48:6a');
    expect(await encode('binary', 'Hi', { separator: 'none' })).toBe('0100100001101001');
    expect(await encode('html_entities', '<é>', { html_mode: 'minimal' })).toBe('&lt;é&gt;');
    expect(await encode('html_entities', 'é', { html_mode: 'numeric_hex' })).toBe('&#xE9;');
    expect(await encode('unicode_escapes', '🌍', { escape_style: 'js_utf16' })).toBe('\\uD83C\\uDF0D');
    expect(await encode('url', 'https://x.fr/a b?c=é', { url_mode: 'full' })).toBe('https://x.fr/a%20b?c=%C3%A9');
    expect(await encode('url', 'a b', { url_mode: 'component', plus_as_space: true })).toBe('a+b');
    expect(await decode('url', 'a+b', { plus_as_space: true })).toBe('a b');
    expect(await decode('code_points', '0041', { number_base: 'hex' })).toBe('A');
    expect(await decode('code_points', '65', { number_base: 'decimal' })).toBe('A');
    // In hex, 0B is the value 11 and not a prefix.
    expect(await decode('ascii', '0B 0x41', { number_base: 'hex' })).toBe('\u000bA');
  });
  it('refuses input that is wrong or can be read in two ways', async () => {
    expect(await refusal('ascii', 'decode', '101')).toContain('number_base');
    expect(await refusal('ascii', 'decode', '0x41', { number_base: 'decimal' })).toContain('0x41');
    expect(await refusal('ascii', 'encode', 'é', { number_base: 'hex' })).toContain('é');
    expect(await refusal('code_points', 'decode', '0041')).toContain('U+');
    expect(await refusal('code_points', 'decode', 'U+D800')).toContain('surrogate');
    expect(await refusal('code_points', 'encode', 'a', { number_base: 'octal' })).toContain('hex or decimal');
    expect(await refusal('base32', 'decode', 'A')).toContain('length');
    expect(await refusal('base64', 'decode', 'Q2Fmw6k==')).toContain('padding');
    for (const [format, bytes] of [['base64', '/w=='], ['base32', '74======'], ['hex', 'ff'], ['binary', '11111111'], ['octal', '377']]) expect(await refusal(format, 'decode', bytes)).toContain('UTF-8');
    expect(await refusal('hex', 'decode', '1 2')).toContain('even number');
    expect(await refusal('morse', 'encode', 'été')).toContain('é');
    expect(await refusal('morse', 'decode', '........')).toContain('Unknown');
    expect(await refusal('url', 'encode', 'a')).toContain('url_mode');
    expect(await refusal('url', 'encode', 'a+b c', { url_mode: 'full', plus_as_space: true })).toContain('"+"');
    expect(await refusal('url', 'decode', '100%')).toContain('%');
    expect(await refusal('base64', 'encode', '')).toContain('nothing');
    expect(await refusal('base64', 'decode', ' \n')).toContain('nothing');
    expect(await refusal('rot13', 'encode', 'a\ud800')).toContain('half');
  });
  it('says what to do with bytes that are not UTF-8 text', async () => {
    // The start of a PDF, then "é" in windows-1252.
    for (const text of ['JVBERi0xLjcKJeLjz9M=', '6Q==']) expect((await convert('base64', 'decode', text)).error).toMatchObject({ code: 'UNSUPPORTED', fix: expect.stringMatching(/PDF.*windows-1252.*another way/) });
    expect((await convert('hex', 'decode', 'ff')).error?.code).toBe('UNSUPPORTED');
    expect((await convert('url', 'decode', 'caf%E9')).error).toMatchObject({ code: 'INVALID_INPUT', fix: expect.stringContaining('%E9') });
    expect((await convert('base64', 'decode', 'data:text/plain;base64,Q2Fmw6k=')).error?.fix).toContain('data:');
  });
  it('refuses options without effect', async () => {
    expect(await refusal('base32', 'decode', 'MZXW6===', { padding: true })).toContain('padding is only for encoding');
    expect(await refusal('base64', 'decode', 'YQ==', { url_safe: true })).toContain('encoding base64');
    expect(await refusal('hex', 'encode', 'a', { number_base: 'hex' })).toContain('number_base is only for ascii and code_points');
    expect(await refusal('binary', 'encode', 'a', { separator: 'colon' })).toContain('space or none');
    expect(await refusal('rot13', 'encode', 'a', { plus_as_space: false })).toContain('only for url');
    expect((await convert('unicode_escapes', 'decode', '\\E9', { escape_style: 'css' })).error?.code).toBe('UNSUPPORTED');
    expect(await refusal('unicode_escapes', 'decode', '\\u00E9', { escape_style: 'js_es6' })).toContain('only for encoding');
    expect(await refusal('base64', 'both', 'a')).toContain('encode, decode');
  });
  it('states conventions and warns about what stayed as it was', async () => {
    expect((await convert('html_entities', 'encode', 'é')).assumptions!.join(' ')).toContain('named_and_non_ascii');
    expect((await convert('hex', 'encode', '255')).assumptions!.join(' ')).toContain('convert_number_base');
    expect((await convert('url', 'decode', 'a+b')).assumptions!.join(' ')).toContain('"+" stays "+"');
    expect((await convert('rot13', 'encode', 'a')).assumptions!.join(' ')).toContain('not encryption');
    expect((await convert('morse', 'decode', '... --- ...'))).toMatchObject({ untrusted_content: 'SOS', assumptions: [expect.stringContaining('capitals')] });
    expect((await convert('morse', 'encode', 'a\nb')).warnings).toEqual([expect.stringContaining('Line breaks')]);
    expect((await convert('url', 'encode', 'a%20b', { url_mode: 'component' }))).toMatchObject({ untrusted_content: 'a%2520b', warnings: [expect.stringContaining('"%20"')] });
    expect((await convert('url', 'decode', 'a%26b', { url_mode: 'full' }))).toMatchObject({ untrusted_content: 'a%26b', warnings: [expect.stringContaining('%26')] });
    expect((await convert('html_entities', 'decode', '&constructor; &#X41; &#128;'))).toMatchObject({ untrusted_content: '&constructor; A €', warnings: [expect.stringContaining('"&constructor;"')] });
    expect((await convert('unicode_escapes', 'decode', 'abc')).warnings).toEqual([expect.stringContaining('Nothing was decoded')]);
    expect((await convert('unicode_escapes', 'encode', '\\u0041 é')).warnings).toEqual([expect.stringContaining('already holds')]);
  });
  it('keeps quoted parts of the text short', async () => {
    expect((await convert('morse', 'decode', '.'.repeat(5000))).error!.message.length).toBeLessThan(500);
    expect((await convert('html_entities', 'decode', `&${'a'.repeat(5000)};`)).warnings![0].length).toBeLessThan(400);
  });
  it('reads a file and writes a new one', async () => {
    const cwd = tempFolder();
    const path = join(cwd, 'été.txt');
    const output_path = join(cwd, 'résultat.txt');
    writeFileSync(path, '\ufeffCafé\n');
    const answer = await call('convert_encoding', { path, format: 'base64', direction: 'encode', output_path }, { cwd, approved: true });
    expect(answer).toMatchObject({ outputs: [output_path], assumptions: expect.arrayContaining([expect.stringContaining('byte order mark'), expect.stringContaining('line break at the end')]) });
    expect(answer.untrusted_content).toBeUndefined();
    expect(readFileSync(output_path, 'utf8')).toBe(Buffer.from('Café\n').toString('base64'));
    expect((await call('convert_encoding', { path, format: 'base64', direction: 'encode', output_path: join(cwd, 'b.txt') }, { cwd })).error?.code).toBe('NEEDS_APPROVAL');
    writeFileSync(join(cwd, 'long.txt'), 'a'.repeat(20_000));
    expect((await call('convert_encoding', { path: join(cwd, 'long.txt'), format: 'hex', direction: 'encode' }, { cwd })).error).toMatchObject({ code: 'TOO_LARGE', fix: expect.stringContaining('output_path') });
  });
});

describe('hash_text', () => {
  it('hashes the exact text', async () => {
    const answer = await call('hash_text', { text: 'hello world', algorithm: 'sha256' });
    expect(answer.result).toMatchObject({ digest: 'b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9' });
    expect(answer.warnings).toBeUndefined();
    for (const algorithm of ['md5', 'sha1', 'sha256', 'sha384', 'sha512']) {
      expect((await call('hash_text', { text: 'Café', algorithm })).result).toMatchObject({ digest: createHash(algorithm).update('Café', 'utf8').digest('hex') });
    }
    expect((await call('hash_text', { text: 'abc', algorithm: 'md5', digest_format: 'base64' })).result).toMatchObject({ digest: 'kAFQmDzST7DWlj99KOF/cg==' });
  });
  it('warns about weak hashes, spaces at the ends and empty text', async () => {
    expect((await call('hash_text', { text: 'a', algorithm: 'md5' })).warnings).toEqual([expect.stringContaining('not secure')]);
    expect((await call('hash_text', { text: 'a', algorithm: 'sha1' })).warnings).toEqual([expect.stringContaining('not secure')]);
    expect((await call('hash_text', { text: 'a\n', algorithm: 'sha256' })).warnings).toEqual([expect.stringContaining('line break')]);
    expect((await call('hash_text', { text: '', algorithm: 'sha256' })).warnings).toEqual([expect.stringContaining('empty')]);
  });
  it('gives several hashes of one text with algorithms', async () => {
    const algorithms = ['sha256', 'md5', 'sha512'];
    const answer = await call('hash_text', { text: 'Café', algorithms });
    expect(answer.result).toEqual({
      digest_format: 'hex',
      digests: Object.fromEntries(algorithms.map((name) => [name, createHash(name).update('Café', 'utf8').digest('hex')]))
    });
    expect(answer.warnings).toEqual([expect.stringContaining('md5 is not secure')]);
    expect((await call('hash_text', { text: 'abc', algorithms: ['md5'], digest_format: 'base64' })).result).toEqual({ digest_format: 'base64', digests: { md5: 'kAFQmDzST7DWlj99KOF/cg==' } });
    expect((await call('hash_text', { text: '', algorithms: ['sha1', 'md5'] })).warnings).toEqual([expect.stringContaining('sha1 is not secure'), expect.stringContaining('md5 is not secure'), expect.stringContaining('empty')]);
  });
  it('takes algorithm or algorithms, never both and never neither', async () => {
    const message = async (args: object) => (await call('hash_text', { text: 'a', ...args })).error?.message;
    expect(await message({ algorithm: 'md5', algorithms: ['md5'] })).toContain('exactly one of algorithm and algorithms');
    expect(await message({ algorithms: ['md5', 'md5'] })).toContain('names an algorithm twice');
    expect(await message({ algorithms: ['sha3'] })).toContain('sha256');
    expect(await message({ algorithms: [] })).toBeDefined();
  });
  it('refuses other algorithms and missing choices', async () => {
    expect((await call('hash_text', { text: 'a', algorithm: 'sha3' })).error?.message).toContain('sha256');
    expect((await call('hash_text', { text: 'a' })).error?.message).toContain('algorithm');
  });
});

describe('decode_jwt', () => {
  const part = (value: string) => Buffer.from(value).toString('base64url');
  const token = (payload: string, header = '{"alg":"HS256"}') => `${part(header)}.${part(payload)}.c2lnbmF0dXJl`;
  it('reads a token and says that the signature is not verified', async () => {
    const example = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.c2lnbmF0dXJl';
    const answer = await call('decode_jwt', { token: example });
    expect(answer).toMatchObject({
      result: { signature_verified: false, issued_at: '2018-01-18T01:30:22.000Z' },
      warnings: [expect.stringMatching(/not verified/i)],
      untrusted_content: { header: { alg: 'HS256' }, payload: { sub: '1234567890', name: 'John Doe', iat: 1516239022 } }
    });
    for (const secret of example.split('.')) expect(JSON.stringify(answer)).not.toContain(secret);
  });
  it('keeps the exact digits of large numbers, and text of the token out of the warnings', async () => {
    const answer = await call('decode_jwt', { token: token('{"id":12345678901234567890}') });
    expect(answer.untrusted_content).toMatchObject({ notes: [expect.stringContaining('12345678901234567890')] });
    expect(answer.warnings!.join(' ')).not.toContain('12345678901234567890');
  });
  it('tells an expired token, and stands a date out of range', async () => {
    expect(await call('decode_jwt', { token: token('{"exp":1000000000}') })).toMatchObject({ result: { expires_at: '2001-09-09T01:46:40.000Z' }, warnings: [expect.anything(), expect.stringContaining('expired')] });
    const far = await call('decode_jwt', { token: token('{"nbf":1e300}') });
    expect(far.result).toEqual({ signature_verified: false });
    expect(far.warnings!.join(' ')).toContain('nbf');
  });
  it('refuses what is not a readable token, without repeating it', async () => {
    for (const wrong of ['abc.def', 'a.b.c', `${part('{"alg":"HS256"}')}.${Buffer.from([0x22, 0xff, 0x22]).toString('base64url')}.x`]) {
      const { error } = await call('decode_jwt', { token: wrong });
      expect(error?.code).toBe('INVALID_INPUT');
      expect(error?.message).not.toContain(wrong);
    }
  });
});

describe('inspect_unicode', () => {
  it('describes each character', async () => {
    const answer = await call('inspect_unicode', { text: 'é€' });
    expect(answer.untrusted_content).toEqual({
      characters: [
        { index: 0, char: 'é', code_point: 'U+00E9', utf8_bytes: 'C3 A9', html_entity: '&#233;', block: 'Latin-1 Supplement' },
        { index: 1, char: '€', code_point: 'U+20AC', utf8_bytes: 'E2 82 AC', html_entity: '&#8364;', block: 'Currency Symbols' }
      ]
    });
    expect(answer.assumptions!.join(' ')).toContain('code points');
  });
  it('does not show a control character as a dot', async () => {
    expect((await call('inspect_unicode', { text: '\u0007·' })).untrusted_content).toMatchObject({ characters: [{ char: null, code_point: 'U+0007' }, { char: '·', code_point: 'U+00B7' }] });
  });
  it('says how much text fits', async () => {
    expect((await call('inspect_unicode', { text: '🌍'.repeat(120) })).untrusted_content).toMatchObject({ characters: expect.any(Array) });
    expect((await call('inspect_unicode', { text: 'a'.repeat(121) })).error).toMatchObject({ code: 'TOO_LARGE', message: expect.stringContaining('120') });
    expect((await call('inspect_unicode', { text: '' })).error?.code).toBe('INVALID_INPUT');
  });
});
