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

/** Makes sorting without a locale behave as on a Swedish machine, where z comes before ä. */
function pretendSwedishMachine(): void {
  const compare = new Intl.Collator('sv').compare;
  vi.spyOn(String.prototype, 'localeCompare').mockImplementation(function (this: string, other: string) {
    return compare(String(this), other);
  });
}

describe('duplicate words', () => {
  it('finds words repeated anywhere', () => {
    expect(engine.findDuplicateWords('the cat saw the dog and the bird')).toMatchObject({ totalWords: 8, items: [{ label: 'the', count: 3, percent: 37.5 }] });
  });

  it('rejects limits that are too low or not whole', () => {
    for (const minCount of [1, 0, -1, 2.5, NaN]) expect(() => engine.findDuplicateWords('a a', { minCount }), String(minCount)).toThrow(/minimum count/i);
    for (const minLength of [0, -1, 1.5, NaN]) expect(() => engine.findDuplicateWords('a a', { minLength }), String(minLength)).toThrow(/minimum length/i);
  });

  it('sorts ties the same on every machine', () => {
    pretendSwedishMachine();
    expect(engine.findDuplicateWords('zoo zoo äpple äpple').items.map((i) => i.label)).toEqual(['äpple', 'zoo']);
    expect(engine.findRepeatedPhrases('zoo x. zoo x. äpple x. äpple x.').items.map((i) => i.phrase)).toEqual(['äpple x', 'zoo x']);
    expect(engine.analyzeText('zoo äpple').topWords.map((i) => i.label)).toEqual(['äpple', 'zoo']);
    expect(engine.analyzeText('z ä').topChars.map((i) => i.label)).toEqual(['ä', 'z']);
    expect(engine.extractHashtags('#zoo #äpple', { sort: 'asc' }).items).toEqual(['#äpple', '#zoo']);
    expect(engine.extractHashtags('#zoo #äpple', { sort: 'desc' }).items).toEqual(['#zoo', '#äpple']);
  });
});

describe('repeated phrases', () => {
  it('finds the catalogue example', () => {
    expect(engine.findRepeatedPhrases('to be or not to be', { minN: 2, maxN: 2 }).items).toMatchObject([{ phrase: 'to be', n: 2, count: 2 }]);
  });

  it('rejects limits that are out of range or not whole', () => {
    for (const minN of [1, 9, 2.5, NaN]) expect(() => engine.findRepeatedPhrases('a b', { minN }), String(minN)).toThrow(/minimum words.*2.*8/i);
    for (const maxN of [11, 2.5, NaN]) expect(() => engine.findRepeatedPhrases('a b', { maxN }), String(maxN)).toThrow(/maximum words/i);
    expect(() => engine.findRepeatedPhrases('a b', { minN: 5, maxN: 4 })).toThrow(/maximum words/i);
    for (const minCount of [1, 2.5, NaN]) expect(() => engine.findRepeatedPhrases('a b', { minCount }), String(minCount)).toThrow(/minimum count/i);
  });

  it('uses the larger of 4 and the minimum when no maximum is given', () => {
    const six = 'a b c d e f';
    const sizes = (minN: number) => new Set(engine.findRepeatedPhrases(`${six}. ${six}.`, { minN }).items.map((i) => i.n));
    expect(sizes(2)).toEqual(new Set([2, 3, 4]));
    expect(sizes(6)).toEqual(new Set([6]));
  });

  it('ends a phrase at a line break or a dot unless crossSentence is set', () => {
    expect(engine.findRepeatedPhrases('a\nb a\nb').items).toEqual([]);
    expect(engine.findRepeatedPhrases('a\nb a\nb', { crossSentence: true, maxN: 2 }).items).toMatchObject([{ phrase: 'a b', count: 2 }]);
    expect(engine.findRepeatedPhrases('v 3.5 w v 3.5 w', { maxN: 2 }).items.map((i) => i.phrase)).not.toContain('v 3.5');
  });

  it('refuses a text with more phrases than fit in memory', () => {
    expect(() => engine.findRepeatedPhrases('a '.repeat(400_000))).toThrow(/too long/i);
  });
});

describe('whitespace', () => {
  it('shows the catalogue example', () => {
    const { rendered, stats } = engine.visualizeWhitespace('a b\t\n');
    expect(rendered).toBe('a·b→↵\n');
    expect(stats).toMatchObject({ spaces: 1, tabs: 1, lf: 1, trailingWhitespaceLines: 1 });
  });

  it('detects the narrow no-break space, the thin space, other spaces and the soft hyphen', () => {
    const { rendered, stats } = engine.visualizeWhitespace('12\u202F%\u2009a\u3000b co\u00ADop');
    expect(rendered).toBe('12[U+202F]%[U+2009]a[U+3000]b·co[U+00AD]op');
    expect(stats).toMatchObject({ spaces: 1, narrowNbsp: 1, otherSpaces: 2, softHyphens: 1, totalWhitespace: 4 });
    expect(engine.visualizeWhitespace('a\u202F\nb\u2009').stats.trailingWhitespaceLines).toBe(2);
  });

  it('keeps every character when its display is off', () => {
    const text = 'a \t\u00A0\u202F\u2009\u00AD\u200B\u200D\uFEFFb\r\n';
    const off = { showSpaces: false, showTabs: false, showLineBreaks: false, showNbsp: false, showZeroWidth: false };
    expect(engine.visualizeWhitespace(text, off).rendered).toBe(text);
    expect(engine.visualizeWhitespace(text).tokens.map((t) => t.raw).join('')).toBe(text);
  });

  it('counts Windows line ends once', () => {
    expect(engine.visualizeWhitespace('a \r\nb\r\n').stats).toMatchObject({ crlf: 2, lf: 0, cr: 0, trailingWhitespaceLines: 1 });
  });
});

describe('extractors', () => {
  const all = { deduplicate: false };

  it('extracts the e-mail addresses of the catalogue example', () => {
    const text = 'Write to a.b@example.com or Info@Example.org, not to a.b@example.com.';
    expect(engine.extractEmails(text, all)).toMatchObject({ totalFound: 3, uniqueCount: 2, items: ['a.b@example.com', 'Info@Example.org', 'a.b@example.com'] });
    expect(engine.extractEmails(text)).toMatchObject({ items: ['a.b@example.com', 'Info@Example.org'], counts: { 'a.b@example.com': 2, 'Info@Example.org': 1 } });
  });

  it('rejects an accented address instead of shortening it', () => {
    for (const text of ['zoé-m@x.fr', 'zoe\u0301-m@x.fr', 'zoém@x.fr', 'jo@mail.exemplé.fr']) expect(engine.extractEmails(text, all).items, text).toEqual([]);
  });

  it('leaves out quotes and names that stick to an address', () => {
    for (const text of ["'jo@x.fr'", 'email=jo@x.fr', '`jo@x.fr`', '*jo@x.fr*', 'a/jo@x.fr', '?jo@x.fr', '{jo@x.fr}', '|jo@x.fr|', '<jo@x.fr>', 'mailto:jo@x.fr', 'jo@x.fr-', 'jo@x.fr.']) {
      expect(engine.extractEmails(text, all).items, text).toEqual(['jo@x.fr']);
    }
  });

  it('returns an address whole or not at all, whatever follows the domain', () => {
    const found: [string, string[]][] = [
      ['jo@x.co.jpまで', ['jo@x.co.jp']],
      ['联系方式 jo@sina.com.cn或电话', ['jo@sina.com.cn']],
      ['jo@www.info.münchen.de', []],
      ['jo@mail.corp.exemplé.fr', []],
      ['jo@mail.corp.пример.рф', []],
      ['jo@mail.corp.例え.jp', []],
      ['jo@mail.co例え.jp', []],
      ['jo@mail.corp_old.fr', []],
      ['jo@mail.corp-.fr', []],
      ['jo@mail.ex\u00ADample.fr', []],
      ['jo@mail.corp\\.fr', []],
      ['jo@mail.ex%C3%A9.fr', []],
      ['jo@x.fr@y.fr', []],
      ['jo@x.fr...merci', ['jo@x.fr']],
      ['jo@x.fr²', ['jo@x.fr']]
    ];
    for (const [text, items] of found) expect(engine.extractEmails(text, all).items, text).toEqual(items);
  });

  it('finds addresses that touch text in scripts written without spaces', () => {
    expect(engine.extractEmails('Mail: jo@x.fr和ann@y.fr', all).items).toEqual(['jo@x.fr', 'ann@y.fr']);
    // Thai vowel signs are combining marks; the envelope ends with a variation selector.
    for (const text of ['请联系jo@x.fr。', 'メールはjo@x.frまで', 'jo@x.fr로 보내', 'อีเมลที่jo@x.frนะ', '✉️jo@x.fr', '①jo@x.fr', '\uFEFFjo@x.fr\u200B']) {
      expect(engine.extractEmails(text, all).items, text).toEqual(['jo@x.fr']);
    }
  });

  it('finds addresses inside Markdown marks', () => {
    for (const text of ['_jo@x.fr_', '__jo@x.fr__', '**_jo@x.fr_**', '_**jo@x.fr**_', '~~jo@x.fr~~', "_'jo@x.fr'_", '_Write to jo@x.fr._', '[jo@x.fr]']) {
      expect(engine.extractEmails(text, all), text).toMatchObject({ items: ['jo@x.fr'], notices: [] });
    }
    expect(engine.extractEmails('jo\\_b@x.fr', all).items).toEqual(['jo_b@x.fr']);
    expect(engine.extractEmails('CORP\\jo@x.fr', all).items).toEqual(['jo@x.fr']);
  });

  it('keeps a leading underscore that nothing closes, and says so', () => {
    const { items, notices } = engine.extractEmails('_jo@x.fr or ann@y.fr_', all);
    expect(items).toEqual(['_jo@x.fr', 'ann@y.fr']);
    expect(notices?.join()).toMatch(/Markdown.*_jo@x\.fr/);
  });

  it('returns an address with an inner apostrophe as written, with a notice', () => {
    for (const email of ["o'brien@x.ie", 'o’brien@x.ie', "d'anna@x.fr"]) {
      for (const text of [email, `Write to ${email}.`, `'${email}'`]) {
        const { items, notices } = engine.extractEmails(text, all);
        expect(items, text).toEqual([email]);
        expect(notices, text).toHaveLength(1);
        expect(notices?.[0]).toMatch(/apostrophe/);
        expect(notices?.[0]).toContain(email);
      }
    }
    expect(engine.extractEmails("'jo@x.fr','ann@y.fr' jo@x.fr's", all)).toMatchObject({ items: ['jo@x.fr', 'ann@y.fr', 'jo@x.fr'], notices: [] });
  });

  it('names what looks like an address but is left out', () => {
    for (const text of ['zoé-m@x.fr', 'jo@x.fr_old', 'jo@mail.exemplé.fr', 'иванp@x.ru', 'jo\u00ADhn@x.fr']) {
      const { items, notices } = engine.extractEmails(text, all);
      expect(items, text).toEqual([]);
      expect(notices?.join(), text).toMatch(/left out/i);
      expect(notices?.join(), text).toContain(text);
    }
    expect(engine.extractEmails('@paul.fr npm i foo@1.2.3 root@localhost jo@x.fr', all)).toMatchObject({ items: ['jo@x.fr'], notices: [] });
  });

  it('separates addresses joined by & or +', () => {
    expect(engine.extractEmails('a@x.fr&b@y.fr+c@z.fr', all).items).toEqual(['a@x.fr', 'b@y.fr', 'c@z.fr']);
    expect(engine.extractEmails('a+b&c@x.fr', all).items).toEqual(['a+b&c@x.fr']);
  });

  it('limits the local part to 64 characters without returning a shortened address', () => {
    expect(engine.extractEmails(`${'a'.repeat(64)}@x.fr`, all).totalFound).toBe(1);
    expect(engine.extractEmails(`${'a'.repeat(65)}@x.fr`, all).totalFound).toBe(0);
  });

  it('scans long text without @ in linear time', () => {
    const start = performance.now();
    expect(engine.extractEmails('a'.repeat(40_000), all).totalFound).toBe(0);
    for (const long of [`a@x.${'-'.repeat(40_000)}a`, `${'_'.repeat(40_000)}a@x.fr`, `a@x.fr${'漢'.repeat(40_000)}`, 'a@x.fr+'.repeat(10_000), '\\a'.repeat(20_000) + '@x.fr']) engine.extractEmails(long, all);
    expect(performance.now() - start).toBeLessThan(2000);
  });

  it('adds up the counts of entries merged by de-duplication', () => {
    expect(engine.extractEmails('Jo@x.fr jo@x.fr').counts).toEqual({ 'Jo@x.fr': 2 });
    expect(engine.extractEmails('Jo@x.fr jo@x.fr', { caseSensitive: true }).counts).toEqual({ 'Jo@x.fr': 1, 'jo@x.fr': 1 });
  });

  it('extracts hashtags, number-only ones included', () => {
    expect(engine.extractHashtags('Vive #été et #Paris2026 ! #123', all).items).toEqual(['#été', '#Paris2026', '#123']);
  });

  it('keeps whole hashtags with combining marks', () => {
    expect(engine.extractHashtags('#e\u0301te\u0301', all).items).toEqual(['#\u00E9t\u00E9']);
    expect(engine.extractHashtags('#हिन्दी', all).items).toEqual(['#हिन्दी']);
  });

  it('does not cut a long hashtag', () => {
    expect(engine.extractHashtags(`#${'a'.repeat(150)}`, all).items).toEqual([`#${'a'.repeat(150)}`]);
  });

  it('skips hashtags and mentions inside links', () => {
    const text = 'https://x.com/#section www.x.com/#top https://medium.com/@anna #tag @paul';
    expect(engine.extractHashtags(text, all).items).toEqual(['#tag']);
    expect(engine.extractMentions(text, all).items).toEqual(['@paul']);
  });

  it('extracts mentions and rejects accented handles instead of cutting them', () => {
    expect(engine.extractMentions('Merci @anna_b et @paul.r !', all).items).toEqual(['@anna_b', '@paul.r']);
    expect(engine.extractMentions('Merci @paul.', all).items).toEqual(['@paul']);
    for (const text of ['@zoé', '@zoe\u0301', '@anna.élise', 'zoe\u0301@x.fr']) expect(engine.extractMentions(text, all).items, text).toEqual([]);
  });

  it('finds mentions that touch text in scripts written without spaces', () => {
    expect(engine.extractMentions('感谢@anna和@paul。', all).items).toEqual(['@anna', '@paul']);
    expect(engine.extractMentions('ที่@annaนะ', all).items).toEqual(['@anna']);
    for (const text of ['@annaи', 'é@anna']) expect(engine.extractMentions(text, all).items, text).toEqual([]);
  });

  it('rejects an unknown sort order', () => {
    const sort = 'ascending' as 'asc';
    for (const run of [engine.extractEmails, engine.extractHashtags, engine.extractMentions, engine.extractUrls, engine.extractNumbers, engine.extractPhoneNumbers]) {
      expect(() => run('', { sort }), run.name).toThrow(/sort.*"appearance", "asc" or "desc"/);
    }
  });

  it('extracts links without the punctuation around them', () => {
    expect(engine.extractUrls('See https://example.com/a?b=1, and (www.example.org).', all).items).toEqual(['https://example.com/a?b=1', 'www.example.org']);
    for (const text of ['«https://x.com/a»', '“https://x.com/a”', '‘https://x.com/a’', 'https://x.com/a…', '«https://x.com/a».']) {
      expect(engine.extractUrls(text, all).items, text).toEqual(['https://x.com/a']);
    }
    expect(engine.extractUrls('https:// and https://.', all).items).toEqual([]);
  });

  it('cleans a link with many closing brackets in linear time', () => {
    const start = performance.now();
    expect(engine.extractUrls(`https://x.com/(a)${')]'.repeat(20_000)}`, all).items).toEqual(['https://x.com/(a)']);
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it('does not merge links whose paths differ by case', () => {
    expect(engine.extractUrls('https://x.com/Ab https://x.com/ab https://x.com/ab')).toMatchObject({ uniqueCount: 2, items: ['https://x.com/Ab', 'https://x.com/ab'] });
  });

  it('leaves www links out when asked', () => {
    expect(engine.extractUrls('www.a.org https://b.org', { deduplicate: false, includeWww: false }).items).toEqual(['https://b.org']);
  });
});
