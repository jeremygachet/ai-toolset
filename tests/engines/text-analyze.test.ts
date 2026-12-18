// Expected values are counted by hand, or computed with Python 3.12 (len, encode, unicodedata).
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as engine from '../../vendor/jellykit/engines/text-analyze';

const BOM = '\uFEFF';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('counts', () => {
  it('fails at load when Intl.Segmenter is missing instead of changing the counts', async () => {
    vi.stubGlobal('Intl', Object.create(Intl, { Segmenter: { value: undefined } }));
    vi.resetModules();
    await expect(import('../../vendor/jellykit/engines/text-analyze')).rejects.toThrow(/Intl\.Segmenter/);
    vi.resetModules();
  });

  it('counts characters, bytes and UTF-16 units', () => {
    expect(engine.countCharacters('Café 🌍')).toMatchObject({ total: 6, withoutSpaces: 5, bytes: 10, utf16Length: 7 });
  });

  it('counts a Windows line break as one character', () => {
    expect(engine.countCharacters('a\r\nb')).toMatchObject({ total: 3, whitespace: 1, bytes: 4 });
  });

  it('does not normalise combining marks, and counts them as non-ASCII', () => {
    // 'e' + U+0301 is one character but three bytes; the composed letter is two bytes.
    expect(engine.countCharacters('e\u0301')).toMatchObject({ total: 1, letters: 1, bytes: 3, utf16Length: 2, nonAscii: 1 });
    expect(engine.countCharacters('\u00E9')).toMatchObject({ total: 1, letters: 1, bytes: 2, utf16Length: 1, nonAscii: 1 });
  });

  it('gives the same counts with and without a byte order mark', () => {
    const text = 'un deux\r\ntrois.\r\n\r\nquatre\r\n';
    expect(engine.countCharacters(BOM + text)).toEqual(engine.countCharacters(text));
    expect(engine.countWords(BOM + text)).toEqual(engine.countWords(text));
    expect(engine.countLines(BOM + text)).toEqual(engine.countLines(text));
    expect(engine.countSentences(BOM + text)).toEqual(engine.countSentences(text));
    expect(engine.countParagraphs(BOM + text)).toEqual(engine.countParagraphs(text));
    expect(engine.estimateReadingTime(BOM + text)).toEqual(engine.estimateReadingTime(text));
    expect(engine.analyzeText(BOM + text)).toEqual(engine.analyzeText(text));
    expect(engine.countLines(BOM).total).toBe(0);
  });

  it('counts words by Unicode word boundaries', () => {
    expect(engine.extractWordTokens("Bonjour, l'été arrive.")).toEqual(['Bonjour', "l'été", 'arrive']);
    expect(engine.countWords('porte-monnaie').total).toBe(2);
    expect(engine.countWords('l’été').total).toBe(1);
  });

  it('counts sentences', () => {
    expect(engine.countSentences('Il pleut. Elle sort! Et toi?').total).toBe(3);
  });

  it('does not count an extra empty line after a final line break', () => {
    expect(engine.countLines('one\ntwo\n\nthree\n')).toMatchObject({ total: 4, nonEmpty: 3, empty: 1, lineEnding: 'LF', trailingNewline: true });
    // 3 + 3 + 0 + 5 characters on 4 lines.
    expect(engine.countLines('one\ntwo\n\nthree\n').avgLength).toBe(2.8);
    expect(engine.countLines('one\r\ntwo\r\n')).toMatchObject({ total: 2, empty: 0, lineEnding: 'CRLF', trailingNewline: true });
    expect(engine.countLines('one\ntwo')).toMatchObject({ total: 2, trailingNewline: false });
    expect(engine.countLines('\n')).toMatchObject({ total: 1, empty: 1, trailingNewline: true });
    expect(engine.countLines('')).toMatchObject({ total: 0, trailingNewline: false });
  });

  it('counts paragraphs by blank line or by line break, for every kind of line end', () => {
    expect(engine.countParagraphs('A b.\n\nC d e.\n\n\nF.').total).toBe(3);
    for (const eol of ['\n', '\r\n', '\r']) {
      const text = ['A b.', 'still A.', '', 'C d.', '  ', 'E.', ''].join(eol);
      expect(engine.countParagraphs(text).total, JSON.stringify(eol)).toBe(3);
      expect(engine.countParagraphs(text, true).total, JSON.stringify(eol)).toBe(4);
    }
  });
});

describe('reading time', () => {
  const ten = 'one two three four five six seven eight nine ten';
  const words = (n: number) => Array(n).fill('word').join(' ');

  it('computes the catalogue example', () => {
    expect(engine.estimateReadingTime(ten, { readingWpm: 60, speakingWpm: 120 })).toMatchObject({ words: 10, readingSeconds: 10, speakingSeconds: 5 });
  });

  it('does not add a second through rounding', () => {
    // 1079 * 60 / 130 is exactly 498.
    const result = engine.estimateReadingTime(words(1079), { speakingWpm: 130 });
    expect(result.speakingSeconds).toBe(498);
    expect(result.speakingFormatted).toBe('8 min 18 sec');
    expect(result.presets.speaking[1]).toMatchObject({ wpm: 130, formatted: '8 min 18 sec' });
  });

  it('rounds up to a whole second and returns the default speeds', () => {
    // 10 words: 3 s at 200 per minute, 4.6 s at 130 per minute.
    expect(engine.estimateReadingTime(ten)).toMatchObject({ readingWpm: 200, speakingWpm: 130, readingSeconds: 3, speakingSeconds: 5 });
  });

  it('rejects speeds that are out of range or not whole', () => {
    for (const readingWpm of [39, 1001, 200.5, NaN]) expect(() => engine.estimateReadingTime(ten, { readingWpm }), String(readingWpm)).toThrow(/reading speed.*40.*1000/i);
    for (const speakingWpm of [39, 601, 130.5, NaN]) expect(() => engine.estimateReadingTime(ten, { speakingWpm }), String(speakingWpm)).toThrow(/speaking speed.*40.*600/i);
    expect(() => engine.analyzeText(ten, { readingWpm: 5000 })).toThrow(/reading speed/i);
  });
});

describe('text analysis', () => {
  const text = 'The cat sat. The dog ran.';

  it('analyses the catalogue example', () => {
    const result = engine.analyzeText(text, { language: 'en' });
    expect(result).toMatchObject({ words: { total: 6, unique: 5 }, sentences: { total: 2 }, lexicalDiversity: 83.3 });
    expect(result.topWords[0]).toEqual({ label: 'the', count: 2, percent: 33.3 });
  });

  it('gives readability scores for English only', () => {
    // 3 words per sentence, 1 syllable per word: 206.835 - 1.015 * 3 - 84.6 = 119.19.
    expect(engine.analyzeText(text, { language: 'en' }).fleschReadingEase).toBe(119.2);
    expect(engine.analyzeText(text, { language: 'en-GB' }).fleschReadingEase).toBe(119.2);
    for (const language of ['fr', undefined]) {
      expect(engine.analyzeText('Le chat dort. Il pleut.', { language })).toMatchObject({ fleschReadingEase: null, fleschKincaidGrade: null });
    }
    expect(() => engine.analyzeText(text, { language: 'not a language' })).toThrow(/language/i);
  });

  it('gives no readability score for a text without words', () => {
    expect(engine.analyzeText('...', { language: 'en' })).toMatchObject({ fleschReadingEase: null, fleschKincaidGrade: null });
  });

  it('does not raise a negative grade to zero', () => {
    // 0.39 * 3 + 11.8 * 1 - 15.59 = -2.62.
    expect(engine.analyzeText(text, { language: 'en' }).fleschKincaidGrade).toBe(-2.6);
  });

  it('uses the corrected line count', () => {
    expect(engine.analyzeText('one\ntwo\n').lines.total).toBe(2);
  });

  it('stops the top lists at 20 words and 15 characters', () => {
    const many = Array.from({ length: 26 }, (_, i) => String.fromCharCode(97 + i).repeat(2)).join(' ');
    const result = engine.analyzeText(many);
    expect(result.topWords).toHaveLength(20);
    expect(result.topChars).toHaveLength(15);
  });
});
