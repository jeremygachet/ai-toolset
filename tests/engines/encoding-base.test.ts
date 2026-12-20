// Expected values: RFC 4648, the HTML standard, ITU-R M.1677-1 and Python 3.12
// (base64, html, hashlib, urllib). None were produced by the engine under test.
import { describe, expect, it } from 'vitest';
import { replaceCodePoint } from 'entities/decode';
import * as base from '../../vendor/jellykit/engines/encoding-base';
import * as html from '../../vendor/jellykit/engines/html-decode';

const { runM41Conversion: run } = base;
const enc = (slug: string, text: string, opts: Partial<base.M41RunOptions> = {}) => run(slug, text, { direction: 'encode', ...opts });
const dec = (slug: string, text: string, opts: Partial<base.M41RunOptions> = {}) => run(slug, text, { direction: 'decode', htmlDecoder: html, ...opts });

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

describe('HTML entities', () => {
  it('decodes the full HTML entity table', () => {
    expect(dec('html-decode', '&eacute; &amp; &lt;b&gt;')).toBe('é & <b>');
    expect(dec('html-decode', '&Eacute;&frac12;&hearts;&COPY;&apos;&NotEqualTilde;&fjlig;')).toBe("É½♥©'\u2242\u0338fj");
  });
  it('respects case in entity names', () => {
    expect(html.decodeHtmlEntities('&Larr;&larr;')).toBe('\u219e\u2190');
  });
  it('does not return JavaScript source for names such as &constructor;', () => {
    expect(html.decodeHtmlEntities('&constructor; &toString;')).toBe('&constructor; &toString;');
  });
  it('decodes numeric references as HTML does', () => {
    expect(html.decodeHtmlEntities('&#X41;&#x41;&#65;')).toBe('AAA');
    expect(html.decodeHtmlEntities('&#128;&#x85;')).toBe('€…');
  });
  it('leaves references that stand for no character', () => {
    expect(html.decodeHtmlEntities('&#0; &#xD800; &#1114112;')).toBe('&#0; &#xD800; &#1114112;');
  });
  it('decodes once only and leaves a name without ;', () => {
    expect(html.decodeHtmlEntities('&amp;eacute; ?a=1&copy=2')).toBe('&eacute; ?a=1&copy=2');
  });
});

describe('HTML entity encoding', () => {
  it('follows html_mode', () => {
    expect(enc('html-entities', '<b>é</b>')).toBe('&lt;b&gt;&#233;&lt;/b&gt;');
    expect(enc('html-entities', '<b>é</b>', { htmlMode: 'minimal' })).toBe('&lt;b&gt;é&lt;/b&gt;');
    expect(enc('html-entities', '<é', { htmlMode: 'numeric-dec' })).toBe('&#60;&#233;');
    expect(enc('html-entities', '<é', { htmlMode: 'numeric-hex' })).toBe('&#x3C;&#xE9;');
  });
  it('keeps U+0080 to U+009F as they are, because &#128; means € in HTML', () => {
    for (const htmlMode of ['named-and-non-ascii', 'numeric-dec', 'numeric-hex'] as const) {
      expect(enc('html-entities', '\u0080\u0085', { htmlMode })).toBe('\u0080\u0085');
    }
  });
});

describe('Base64', () => {
  it('matches RFC 4648 and Python', () => {
    expect(['', 'f', 'fo', 'foo', 'foob', 'fooba', 'foobar'].map((t) => base.encodeBase64(t)))
      .toEqual(['', 'Zg==', 'Zm8=', 'Zm9v', 'Zm9vYg==', 'Zm9vYmE=', 'Zm9vYmFy']);
    expect(enc('base64', 'Café')).toBe('Q2Fmw6k=');
    expect(enc('base64', 'Cafe\u0301')).toBe('Q2FmZcyB');
    expect(dec('base64-decode', 'Q2Fmw6k=')).toBe('Café');
    expect(dec('base64-decode', 'Q2Fm\r\nw6k')).toBe('Café');
  });
  it('keeps padding in the URL-safe form unless told otherwise', () => {
    expect(enc('base64', 'a?>?', { base64UrlSafe: true })).toBe('YT8-Pw==');
    expect(enc('base64', 'a?>?', { base64UrlSafe: true, base64NoPad: true })).toBe('YT8-Pw');
  });
  it('reports wrong padding as invalid Base64, not as a text problem', () => {
    for (const bad of ['QQ=', 'QUI==', 'Zm9v=', '==', '=']) expect(() => dec('base64-decode', bad), bad).toThrow(/Invalid Base64.*padding/);
    expect(() => dec('base64-decode', 'Zm9vY')).toThrow(/Invalid Base64/);
  });
  it('says when the bytes are not UTF-8 text', () => {
    expect(() => dec('base64-decode', '/w==')).toThrow(/not valid UTF-8/);
  });
});

describe('Base32', () => {
  it('matches the RFC 4648 vectors both ways', () => {
    const vectors = { f: 'MY======', fo: 'MZXQ====', foo: 'MZXW6===', foob: 'MZXW6YQ=', fooba: 'MZXW6YTB', foobar: 'MZXW6YTBOI======' };
    for (const [text, code] of Object.entries(vectors)) {
      expect(enc('base32-encoder', text)).toBe(code);
      expect(dec('base32-encoder', code)).toBe(text);
      expect(dec('base32-encoder', code.replace(/=+$/, '').toLowerCase())).toBe(text);
    }
    expect(enc('base32-encoder', 'foobar', { base32Pad: false, base32Lower: true })).toBe('mzxw6ytboi');
  });
  it('refuses lengths and padding that cannot exist', () => {
    for (const bad of ['A', 'MZX', 'MZXW6Y', 'MY=', 'MZXW6YTB========', '====']) expect(() => dec('base32-encoder', bad), bad).toThrow(/Invalid Base32/);
  });
  it('checks long wrong padding in linear time', () => {
    const start = performance.now();
    expect(() => base.decodeBase32(`${'='.repeat(200_000)}A`)).toThrow(/Invalid Base32/);
    expect(performance.now() - start).toBeLessThan(1000);
  });
  it('does not turn other letters into Base32 letters', () => {
    expect(() => dec('base32-encoder', 'M\u017f')).toThrow(/Invalid Base32/);
  });
  it('says when the bytes are not UTF-8 text', () => {
    expect(() => dec('base32-encoder', '74======')).toThrow(/not valid UTF-8/);
  });
});

describe('Hex', () => {
  it('encodes with each separator', () => {
    expect(enc('hex-encoder', 'Café', { hexSep: 'none' })).toBe('436166c3a9');
    expect(enc('hex-encoder', 'Ca')).toBe('43 61');
    expect(enc('hex-encoder', 'Jo', { hexSep: 'colon', hexUpper: true })).toBe('4A:6F');
    expect(enc('hex-encoder', 'Ca', { hexSep: 'prefix' })).toBe('0x43 0x61');
  });
  it('decodes every layout it writes', () => {
    for (const code of ['43 61 66 c3 a9', '436166C3A9', '43:61:66:c3:a9', '0x43 0x61 0x66 0xc3 0xa9', '\\x43\\x61\\x66\\xc3\\xa9', '0x43,0x61,0x66,0xc3,0xa9', '4361 66c3 a9']) {
      expect(dec('hex-decoder', code), code).toBe('Café');
    }
  });
  it('does not join separate single digits into one byte', () => {
    for (const bad of ['1 2', '4 3', '436\n166', '0x4 0x1', '\\x4\\x1', '4:1']) expect(() => dec('hex-decoder', bad), bad).toThrow(/Invalid hexadecimal/);
  });
  it('refuses input without digits', () => {
    for (const bad of ['0x', '::', '-']) expect(() => dec('hex-decoder', bad), bad).toThrow(/Invalid hexadecimal/);
  });
  it('says when the bytes are not UTF-8 text', () => {
    expect(() => dec('hex-decoder', 'ff')).toThrow(/not valid UTF-8/);
  });
});

describe('Binary and octal', () => {
  it('encodes the bytes of a text', () => {
    expect(enc('binary-converter', 'Hi')).toBe('01001000 01101001');
    expect(enc('binary-converter', 'Hi', { binarySpaced: false })).toBe('0100100001101001');
    expect(enc('octal-converter', 'Hi!')).toBe('110 151 041');
  });
  it('decodes whole bytes only', () => {
    expect(dec('binary-converter', '01001000 01101001')).toBe('Hi');
    expect(dec('binary-converter', '0100100001101001\r\n01001000')).toBe('HiH');
    for (const bad of ['0100 1000', '1 0', '1001000 1101001']) expect(() => dec('binary-converter', bad), bad).toThrow(/multiple of 8/);
    expect(() => dec('binary-converter', '01001002')).toThrow(/Invalid binary/);
  });
  it('refuses an octal escape that runs into another digit', () => {
    expect(dec('octal-converter', '\\110\\151')).toBe('Hi');
    expect(() => dec('octal-converter', '\\1101')).toThrow(/Invalid octal/);
    expect(() => dec('octal-converter', '400')).toThrow(/377/);
  });
  it('says when the bytes are not UTF-8 text', () => {
    expect(() => dec('binary-converter', '11111111')).toThrow(/not valid UTF-8/);
    expect(() => dec('octal-converter', '377')).toThrow(/not valid UTF-8/);
  });
});

describe('ASCII codes', () => {
  it('encodes in each number base and refuses characters above 127', () => {
    expect(enc('ascii-converter', 'Hi', { asciiFmt: 'dec' })).toBe('72 105');
    expect(enc('ascii-converter', 'Hi\v', { asciiFmt: 'hex' })).toBe('48 69 0B');
    expect(() => enc('ascii-converter', 'é', { asciiFmt: 'dec' })).toThrow(/U\+E9.*outside/);
  });
  it('accepts only the prefix of the stated base', () => {
    expect(dec('ascii-converter', '0x41 0X42', { asciiFmt: 'hex' })).toBe('AB');
    expect(dec('ascii-converter', '0b1000001', { asciiFmt: 'bin' })).toBe('A');
    expect(dec('ascii-converter', '0o101', { asciiFmt: 'oct' })).toBe('A');
    expect(() => dec('ascii-converter', '0x41', { asciiFmt: 'dec' })).toThrow(/Invalid DEC/);
    expect(() => dec('ascii-converter', '0b101', { asciiFmt: 'oct' })).toThrow(/Invalid OCT/);
    expect(() => dec('ascii-converter', '0o101', { asciiFmt: 'bin' })).toThrow(/Invalid BIN/);
  });
  it('reads 0B in hex as 11, not as a prefix', () => {
    expect(dec('ascii-converter', '48 69 0B', { asciiFmt: 'hex' })).toBe('Hi\v');
  });
});

describe('Code points', () => {
  it('encodes in hex or decimal', () => {
    expect(enc('code-point-converter', 'é€')).toBe('U+00E9 U+20AC');
    expect(enc('code-point-converter', 'é🌍', { codePointRadix: 10 })).toBe('233 127757');
  });
  it('needs a prefix or a number base for bare digits', () => {
    for (const bare of ['0041', '65', '00E9']) expect(() => dec('code-point-converter', bare), bare).toThrow(/U\+|number base/);
    expect(dec('code-point-converter', 'U+0041 0x42 \\u0043 \\u{1F30D}')).toBe('ABC🌍');
  });
  it('reads bare digits in the stated base', () => {
    expect(dec('code-point-converter', '0041 E9', { codePointRadix: 16 })).toBe('Aé');
    expect(dec('code-point-converter', '65 127757', { codePointRadix: 10 })).toBe('A🌍');
    expect(() => dec('code-point-converter', '00E9', { codePointRadix: 10 })).toThrow(/Invalid code point/);
    expect(() => dec('code-point-converter', 'U+0041', { codePointRadix: 10 })).toThrow(/Invalid code point/);
  });
  it('refuses surrogates and values above U+10FFFF', () => {
    for (const bad of ['U+D800', 'U+DFFF', 'U+D83C U+DF0D']) expect(() => dec('code-point-converter', bad), bad).toThrow(/surrogate/);
    expect(() => dec('code-point-converter', 'U+110000')).toThrow(/range/);
  });
});

describe('Morse', () => {
  it('matches ITU-R M.1677-1', () => {
    expect(enc('morse-code', 'SOS')).toBe('... --- ...');
    expect(enc('morse-code', 'Paris 73?')).toBe('.--. .- .-. .. ... / --... ...-- ..--..');
    expect(dec('morse-code', '.--. .- .-. .. ... / --... ...-- ..--..')).toBe('PARIS 73?');
  });
  it('lists characters that have no Morse code', () => {
    expect(() => enc('morse-code', 'Café #1')).toThrow(/é.*#/);
    expect(() => enc('morse-code', 'Cafe\u0301')).toThrow(/U\+0301/);
    expect(() => enc('morse-code', 'Straße')).toThrow(/ß/);
  });
  it('lists codes that stand for no character instead of writing ?', () => {
    expect(() => dec('morse-code', '... ........ ...')).toThrow(/\.{8}/);
    expect(() => dec('morse-code', 'constructor')).toThrow(/constructor/);
    expect(dec('morse-code', '..--..')).toBe('?');
  });
  it('reads Windows and Unix line ends the same way', () => {
    expect(dec('morse-code', '...\r\n ---')).toBe('SO');
    expect(dec('morse-code', '...\n ---')).toBe('SO');
  });
});

describe('Unicode escapes', () => {
  it('encodes in each style', () => {
    expect(enc('unicode-converter', 'Café')).toBe('Caf\\u00E9');
    expect(enc('unicode-converter', '🌍')).toBe('\\u{1F30D}');
    expect(enc('unicode-converter', '🌍', { unicodeStyle: 'js-utf16' })).toBe('\\uD83C\\uDF0D');
    expect(enc('unicode-converter', 'éa', { unicodeStyle: 'css' })).toBe('\\E9 a');
  });
  it('keeps spaces at the end of the text in CSS style', () => {
    expect(enc('unicode-converter', 'abc  ', { unicodeStyle: 'css' })).toBe('abc  ');
    expect(enc('unicode-converter', 'é ', { unicodeStyle: 'css' })).toBe('\\E9  ');
    expect(enc('unicode-converter', 'aé', { unicodeStyle: 'css' })).toBe('a\\E9');
  });
  it('decodes both JavaScript styles', () => {
    expect(dec('unicode-converter', 'Caf\\u00E9 \\u{1F30D} \\uD83C\\uDF0D')).toBe('Café 🌍 🌍');
  });
  it('decodes once only', () => {
    expect(dec('unicode-converter', '\\u{5C}u0041')).toBe('\\u0041');
    expect(dec('unicode-converter', '\\u0055+0041')).toBe('U+0041');
  });
  it('leaves U+ notation in the text alone unless asked', () => {
    const text = 'U+0041 is é';
    expect(dec('unicode-converter', enc('unicode-converter', text))).toBe(text);
    expect(dec('unicode-converter', 'U+0041', { unicodeStyle: 'u-plus' })).toBe('A');
  });
  it('refuses CSS decoding, half a surrogate pair and values above 10FFFF', () => {
    expect(() => dec('unicode-converter', '\\E9 a', { unicodeStyle: 'css' })).toThrow(expect.objectContaining({ code: 'UNSUPPORTED' }));
    expect(() => dec('unicode-converter', '\\uD83C')).toThrow(/surrogate/);
    expect(() => dec('unicode-converter', '\\u{110000}')).toThrow(/10FFFF/);
  });
});

describe('inspectUnicode', () => {
  it('describes each code point', () => {
    const list = base.inspectUnicode('é€');
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ index: 0, char: 'é', hex: 'U+00E9', utf8Bytes: 'C3 A9', block: 'Latin-1 Supplement' });
    expect(list[1]).toMatchObject({ index: 1, char: '€', hex: 'U+20AC', utf8Bytes: 'E2 82 AC', block: 'Currency Symbols' });
    expect(base.inspectUnicode('Cafe\u0301')).toHaveLength(5);
  });
  it('gives null, not a middle dot, for control characters', () => {
    expect(base.inspectUnicode('\n\u007f\u0085·').map((c) => c.char)).toEqual([null, null, null, '·']);
  });
  it('gives no HTML entity where HTML would read another character', () => {
    expect(base.inspectUnicode('\u0080\u0000A').map((c) => c.htmlEntity)).toEqual([null, null, '&#65;']);
  });
  it('does not show the bytes of U+FFFD for half a surrogate pair', () => {
    expect(base.inspectUnicode('\ud83c')[0]).toMatchObject({ char: null, hex: 'U+D83C', utf8Bytes: '', htmlEntity: null });
  });
});

describe('Nothing is normalised or replaced', () => {
  it.each(['base64', 'base32-encoder', 'hex-encoder', 'binary-converter', 'octal-converter', 'html-entities', 'url-encoder', 'rot13', 'unicode-converter', 'code-point-converter'])('%s gives the same text back', (slug) => {
    for (const text of FAITHFUL) expect(dec(slug, enc(slug, text))).toBe(text);
  });
  it('keeps a byte order mark when decoding bytes', () => {
    expect(dec('base64-decode', '77u/YWJj')).toBe('\ufeffabc');
    expect(dec('hex-decoder', 'efbbbf616263')).toBe('\ufeffabc');
  });
  it('refuses half a surrogate pair instead of writing U+FFFD', () => {
    for (const slug of ['base64', 'base32-encoder', 'hex-encoder', 'binary-converter', 'octal-converter', 'html-entities', 'url-encoder', 'unicode-converter', 'code-point-converter']) {
      expect(() => enc(slug, 'a\ud83c'), slug).toThrow(/surrogate/);
    }
  });
  it('rotates ASCII letters only', () => {
    expect(enc('rot13', 'Hello é')).toBe('Uryyb é');
    expect(dec('rot13', 'Uryyb')).toBe('Hello');
    expect(enc('rot13', 'Hello 1', { rotVariant: 'rot47' })).toBe('w6==@ `');
  });
});

describe('option values', () => {
  const cases: [string, 'encode' | 'decode', string, unknown, RegExp][] = [
    ['ascii-converter', 'encode', 'asciiFmt', 'decimal', /"dec", "hex", "oct", "bin"/],
    ['ascii-converter', 'decode', 'asciiFmt', 'decimal', /"dec"/],
    ['html-entities', 'encode', 'htmlMode', 'named_and_non_ascii', /"named-and-non-ascii"/],
    ['unicode-converter', 'encode', 'unicodeStyle', 'js_es6', /"js-es6"/],
    ['unicode-converter', 'decode', 'unicodeStyle', 'CSS', /"css"/],
    ['rot13', 'encode', 'rotVariant', 'ROT13', /"rot13", "rot47"/],
    ['url-encoder', 'encode', 'urlMode', 'Full', /"component", "full"/],
    ['url-decoder', 'decode', 'urlMode', 'Full', /"full"/],
    ['hex-encoder', 'encode', 'hexSep', 'dash', /"space", "none", "colon", "prefix"/],
    ['code-point-converter', 'encode', 'codePointRadix', 'hex', /16, 10/],
    ['base64', 'encode', 'base64UrlSafe', 'false', /true, false/],
    ['base64', 'encode', 'direction', 'Encode', /"encode", "decode"/]
  ];
  it('refuses an unknown value and names the allowed ones, also for empty text', () => {
    for (const [slug, direction, name, value, allowed] of cases) {
      const opts = { direction, [name]: value } as unknown as base.M41RunOptions;
      for (const call of [() => run(slug, '1', opts), () => run(slug, '', opts), () => base.conversionWarnings(slug, '1', opts)]) {
        expect(call, name).toThrow(new RegExp(name));
        expect(call, name).toThrow(allowed);
      }
    }
    expect(() => run('base64', 'a', {} as base.M41RunOptions)).toThrow(/direction/);
  });
  it('refuses it in the functions behind runM41Conversion as well', () => {
    const bad = 'x' as never;
    for (const call of [
      () => base.textToAsciiCodes('A', bad), () => base.asciiCodesToText('1', bad), () => base.encodeHex('A', { separator: bad }),
      () => base.encodeHtmlEntities('A', bad), () => base.encodeUrl('A', { mode: bad }), () => base.decodeUrl('A', { mode: bad }),
      () => base.encodeUnicodeEscapes('é', bad), () => base.textToCodePoints('A', bad), () => base.codePointsToText('U+41', bad)
    ]) expect(call, String(call)).toThrow(/must be one of/);
  });
});

describe('conversionWarnings', () => {
  const warn = (slug: string, text: string, opts: Partial<base.M41RunOptions>) => base.conversionWarnings(slug, text, { direction: 'encode', htmlDecoder: html, ...opts }).join('\n');
  it('lists HTML entities left undecoded', () => {
    expect(warn('html-decode', '&eacute; &nosuch; &#0; &copy 2026 &amp;x;', { direction: 'decode' })).toMatch(/&nosuch;, &#0;, &copy$/);
    expect(warn('html-decode', '&eacute; AT&T a & b', { direction: 'decode' })).toBe('');
  });
  it('says when the text to encode already holds percent codes or escapes', () => {
    expect(warn('url-encoder', 'a%20b', {})).toMatch(/%20/);
    expect(warn('url-encoder', '100% sure', {})).toBe('');
    expect(warn('unicode-converter', 'x\\u00E9', {})).toMatch(/\\u00E9/);
    expect(warn('unicode-converter', 'C:\\temp', { unicodeStyle: 'css' })).toMatch(/\\/);
  });
  it('says when full URL decoding leaves codes', () => {
    expect(warn('url-decoder', 'a%26b', { direction: 'decode', urlMode: 'full' })).toMatch(/%26/);
    expect(warn('url-decoder', 'a%26b', { direction: 'decode' })).toBe('');
  });
  it('says when no escape was decoded', () => {
    expect(warn('unicode-converter', '\\E9 a', { direction: 'decode' })).toMatch(/nothing was decoded/i);
    expect(warn('unicode-converter', '\\u00E9', { direction: 'decode' })).toBe('');
  });
  it('lists escapes left undecoded next to decoded ones', () => {
    expect(warn('unicode-converter', '\\u00E9 \\u00e', { direction: 'decode' })).toMatch(/undecoded.*: \\u00e$/);
    expect(warn('unicode-converter', '\\u00E9 \\U0001F30D \\xE9 \\u{110000', { direction: 'decode' })).toMatch(/: \\U0001F30D, \\xE9, \\u\{110000$/);
    expect(warn('unicode-converter', '\\u00E9 U+E9', { direction: 'decode', unicodeStyle: 'u-plus' })).toMatch(/: U\+E9$/);
    // \u005C is a backslash: what it starts was not an escape in the input.
    expect(warn('unicode-converter', '\\u005Cu0041 \\u{1F30D}', { direction: 'decode' })).toBe('');
  });
  // Python json.loads reads these as a line break, a single backslash and a literal \u0041.
  it('lists other backslash sequences left next to decoded escapes', () => {
    const left = (text: string) => warn('unicode-converter', text, { direction: 'decode' });
    expect(left('R\\u00e9sum\\u00e9\\nLigne 2')).toMatch(/undecoded.*: \\n$/);
    expect(left('C:\\\\Donn\\u00e9es\\\\\\u00e9t\\u00e9')).toMatch(/undecoded.*: \\\\$/);
    expect(left('\\u00E9 \\E9 a')).toMatch(/undecoded.*: \\E9$/);
    expect(left('\\u00E9 \\\\u0041')).toMatch(/undecoded.*: \\$/);
    expect(left('\\u00E9 a/b')).toBe('');
  });
  // Node reads the js-es6 output for this path as C:Données, a literal \u00E9, té, a line break, otes.
  it('says when the text to escape for JavaScript already holds backslashes', () => {
    const path = 'C:\\Données\\été\\notes';
    expect(enc('unicode-converter', path)).toBe('C:\\Donn\\u00E9es\\\\u00E9t\\u00E9\\notes');
    for (const unicodeStyle of [undefined, 'js-es6', 'js-utf16'] as const) {
      expect(warn('unicode-converter', path, { unicodeStyle })).toMatch(/backslashes.*not escaped.*: \\D, \\é, \\n$/);
    }
    expect(warn('unicode-converter', 'C:\\temp', {})).toMatch(/: \\t$/);
    expect(warn('unicode-converter', 'x\\u00E9', {})).not.toMatch(/backslashes/);
    expect(warn('unicode-converter', 'Café / 日本語', {})).toBe('');
  });
  it('says when Morse loses line breaks', () => {
    expect(warn('morse-code', 'SOS\r\nSOS', {})).toMatch(/line break/i);
    expect(warn('morse-code', '...\n---', { direction: 'decode' })).toMatch(/line break/i);
    expect(warn('morse-code', 'SOS SOS', {})).toBe('');
  });
});

describe('the HTML table', () => {
  it('is needed only to decode, and is asked for when it is missing', () => {
    expect(enc('html-entities', '<é>')).toBe('&lt;&#233;&gt;');
    expect(() => run('html-decode', '&amp;', { direction: 'decode' })).toThrow(/htmlDecoder/);
    expect(() => base.conversionWarnings('html-decode', '&amp;', { direction: 'decode' })).toThrow(/htmlDecoder/);
  });
});

describe('inspectUnicode htmlEntity', () => {
  it('is null exactly where HTML replaces the numeric reference', () => {
    // The start, the edges of the half surrogates and the end of Unicode.
    const edges = [...Array(0x3001).keys(), ...Array.from({ length: 0x21 }, (_, i) => 0xd7f0 + i), ...Array.from({ length: 0x21 }, (_, i) => 0xdff0 + i), ...Array.from({ length: 0x100 }, (_, i) => 0x10ff00 + i)];
    for (const cp of edges) {
      const info = base.inspectUnicode(String.fromCodePoint(cp))[0];
      expect(info.htmlEntity === null, `U+${cp.toString(16)}`).toBe(replaceCodePoint(cp) !== cp);
    }
  });
});

describe('large input', () => {
  const bytes = Uint8Array.from({ length: 200_003 }, (_, i) => (i * 31 + (i >> 8)) & 255);
  it('gives back the same bytes through Base64 in its four forms', () => {
    for (const options of [{}, { urlSafe: true }, { omitPadding: true }, { urlSafe: true, omitPadding: true }]) {
      const text = base.encodeBase64Bytes(bytes, options);
      expect(text, JSON.stringify(options)).toMatch(options.urlSafe ? /^[A-Za-z0-9_-]+=*$/ : /^[A-Za-z0-9+/]+=*$/);
      expect(text.endsWith('='), JSON.stringify(options)).toBe(!options.omitPadding && bytes.length % 3 !== 0);
      expect(Buffer.compare(base.decodeBase64ToBytes(text), bytes)).toBe(0);
    }
  });
  it('gives back the same bytes through hexadecimal in every separator', () => {
    for (const separator of ['space', 'none', 'colon', 'prefix'] as const) {
      const text = base.encodeHexBytes(bytes, { separator, uppercase: true });
      expect(text.replaceAll('0x', '')).toBe(text.replaceAll('0x', '').toUpperCase());
      expect(Buffer.compare(base.decodeHexToBytes(text), bytes), separator).toBe(0);
    }
    expect(base.encodeHexBytes(new Uint8Array(0))).toBe('');
    expect(base.encodeHexBytes(Uint8Array.of(1, 171), { separator: 'prefix' })).toBe('0x01 0xab');
  });
});
