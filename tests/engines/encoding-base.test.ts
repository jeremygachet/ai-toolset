// Expected values: RFC 4648, the HTML standard, ITU-R M.1677-1 and Python 3.12
// (base64, html, hashlib, urllib). None were produced by the engine under test.
import { describe, expect, it } from 'vitest';
import * as base from '../../vendor/jellykit/engines/encoding-base.ts';

const { runM41Conversion: run } = base;
const enc = (slug: string, text: string, opts: Partial<base.M41RunOptions> = {}) => run(slug, text, { direction: 'encode', ...opts });
const dec = (slug: string, text: string, opts: Partial<base.M41RunOptions> = {}) => run(slug, text, { direction: 'decode', ...opts });

// Decomposed accent, joined emoji, byte order mark, CRLF: nothing may normalise these.
const FAITHFUL = ['Café', 'Cafe\u0301', '👩\u200d💻 日本語', '\ufeffabc', 'a\r\nb\n', ' x '];

describe('URL', () => {
  it('keeps + unless spaces are asked for', () => {
    expect(base.decodeUrl('a+b')).toBe('a+b');
    expect(dec('url-decoder', 'a+b%20c%C3%A9')).toBe('a+b cé');
    expect(dec('url-decoder', 'a+b', { urlPlusSpace: true })).toBe('a b');
    expect(dec('url-decoder', 'a+b', { urlPlusSpace: false })).toBe('a+b');
  });
  it('decodes component and full modes', () => {
    expect(dec('url-decoder', 'a%26b%20c', { urlMode: 'component' })).toBe('a&b c');
    expect(dec('url-decoder', 'a%26b%20c', { urlMode: 'full' })).toBe('a%26b c');
    expect(() => dec('url-decoder', '%E9')).toThrow(/UTF-8/);
    expect(() => dec('url-decoder', '100%')).toThrow(/percent/);
  });
  it('encodes component and full modes', () => {
    expect(enc('url-encoder', 'a b&c=é', { urlMode: 'component' })).toBe('a%20b%26c%3D%C3%A9');
    expect(enc('url-encoder', 'https://x.test/a b?q=é&r=1', { urlMode: 'full' })).toBe('https://x.test/a%20b?q=%C3%A9&r=1');
    expect(enc('url-encoder', 'a b+c', { urlMode: 'component', urlPlusSpace: true })).toBe('a+b%2Bc');
  });
  it('refuses full mode with + for spaces when the text already holds a +', () => {
    expect(() => enc('url-encoder', 'https://x.test/?q=a+b c', { urlMode: 'full', urlPlusSpace: true })).toThrow(/\+/);
  });
});
