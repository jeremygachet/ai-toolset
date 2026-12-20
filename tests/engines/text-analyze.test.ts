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

describe('second review: averages, language, invisible characters', () => {
  it('rounds averages and percentages half up from whole numbers', () => {
    // 23 / 20 = 1.15 and 41 / 40 = 1.025.
    expect(engine.countSentences('Oui. '.repeat(17) + 'Il pleut. '.repeat(3))).toMatchObject({ total: 20, avgWords: 1.2 });
    expect(engine.countLines('a\n'.repeat(17) + 'bb\n'.repeat(3)).avgLength).toBe(1.2);
    expect(engine.countParagraphs('Oui\n\n'.repeat(17) + 'Il pleut\n\n'.repeat(3)).avgWords).toBe(1.2);
    expect(engine.countWords('a '.repeat(39) + 'bb').avgLength).toBe(1.03);
    // 23 / 2000 = 1.15 %.
    expect(engine.findDuplicateWords('a '.repeat(23) + 'b '.repeat(1977)).items[1]).toEqual({ label: 'a', count: 23, percent: 1.2 });
  });

  it('refuses the name of a language', () => {
    for (const language of ['English', 'english', 'anglais', '']) expect(() => engine.analyzeText('The cat sat.', { language }), language).toThrow(/language tag/);
    for (const language of ['EN', 'eng', 'en-US', 'en-Latn-GB']) expect(engine.analyzeText('The cat sat.', { language }).fleschReadingEase, language).toBe(119.2);
  });

  it('shows direction marks and the next-line character', () => {
    const { rendered, stats } = engine.visualizeWhitespace('\u202AC:\\a\u200E b\u0085c\u061Cd\u2067e\u2069\u200F');
    expect(rendered).toBe('[U+202A]C:\\a[U+200E]·b[U+0085]c[U+061C]d[U+2067]e[U+2069][U+200F]');
    expect(stats).toMatchObject({ spaces: 1, otherSpaces: 1, directionMarks: 6, totalWhitespace: 2 });
    const off = { showSpaces: false, showZeroWidth: false };
    expect(engine.visualizeWhitespace('a\u202Eb\u0085', off)).toMatchObject({ rendered: 'a\u202Eb\u0085', stats: { trailingWhitespaceLines: 1 } });
  });
});

describe('second review: e-mail addresses', () => {
  const emails = (text: string) => {
    const { items, notices } = engine.extractEmails(text, { deduplicate: false });
    return { items, notices: notices!.join('\n') };
  };

  it('separates addresses joined by a percent-encoded separator', () => {
    for (const text of ['mailto:ann@x.fr%2Cbob@y.fr', 'mailto:ann@x.fr%20bob@y.fr', 'mailto:ann@x.fr%3Bbob@y.fr?subject=a', 'mailto:ann@x.fr%2c%20bob@y.fr', 'ann@x.fr%0D%0Abob@y.fr', 'ann@x.fr%26bob@y.fr', 'ann@x.fr%3Fcc%3Dbob@y.fr']) {
      expect(emails(text), text).toEqual({ items: ['ann@x.fr', 'bob@y.fr'], notices: '' });
    }
  });

  it('says so when an address contains or follows a percent code', () => {
    expect(emails('mailto:%20bob@y.fr').items).toEqual(['bob@y.fr']);
    expect(emails('mailto:%20bob@y.fr').notices).toMatch(/percent.*bob@y\.fr/);
    expect(emails('jo%2Btag@x.fr').items).toEqual(['jo%2Btag@x.fr']);
    expect(emails('jo%2Btag@x.fr').notices).toMatch(/percent.*jo%2Btag@x\.fr/);
    // %c3%a9 is an accented letter and %2E a dot: the domain goes on.
    for (const text of ['jo@mail.ex%c3%a9.fr', 'jo@mail.co%2Efr', 'jo@mail.co%2dop.fr']) {
      expect(emails(text).items, text).toEqual([]);
      expect(emails(text).notices, text).toMatch(/left out/i);
    }
  });

  it('separates addresses at a zero-width space, and says when a word touches one', () => {
    expect(emails('a@x.fr\u200Bb@y.fr\u200Bc@z.fr')).toEqual({ items: ['a@x.fr', 'b@y.fr', 'c@z.fr'], notices: '' });
    expect(emails('\u200Bjo@x.fr\u200B')).toEqual({ items: ['jo@x.fr'], notices: '' });
    expect(emails('Email\u200Bjo@x.fr').items).toEqual(['jo@x.fr']);
    expect(emails('Email\u200Bjo@x.fr').notices).toMatch(/zero-width.*jo@x\.fr/);
    expect(emails('jo\u200B\u200Bhn@x.fr').notices).toMatch(/zero-width.*hn@x\.fr/);
    expect(emails('a@x.fr\u200B\u200Bb@y.fr')).toEqual({ items: ['a@x.fr', 'b@y.fr'], notices: '' });
    expect(emails('jo@x.co\u200B.jp').notices).toMatch(/zero-width.*jo@x\.co/);
    expect(emails('jo@exam\u200Bple.fr').items).toEqual([]);
    expect(emails('jo@exam\u200Bple.fr').notices).toMatch(/left out.*jo@exam/i);
    for (const ch of ['\u00AD', '\u2060', '\u200C', '\u200D']) expect(emails(`jo${ch}hn@x.fr`).items).toEqual([]);
  });

  it('does not shorten an address at a typographic hyphen', () => {
    for (const text of ['jean\u2011paul@x.fr', 'jean\u2010paul@x.fr', 'contact@mairie.saint\u2011denis.fr', 'jo@mon\u2011site.fr']) {
      expect(emails(text).items, text).toEqual([]);
      expect(emails(text).notices, text).toMatch(/left out/i);
      expect(emails(text).notices, text).toContain(text);
    }
    expect(emails('\u2010jo@x.fr\u2011')).toEqual({ items: ['jo@x.fr'], notices: '' });
  });

  it('says so when a dash joins an address to a word', () => {
    for (const [text, found] of [['anne\u2013marie@x.fr', 'marie@x.fr'], ['contact@mairie.saint\u2013denis.fr', 'contact@mairie.saint'], ['anne\u2014marie@x.fr', 'marie@x.fr']]) {
      expect(emails(text).items, text).toEqual([found]);
      expect(emails(text).notices, text).toMatch(/dash/);
      expect(emails(text).notices, text).toContain(found);
    }
    expect(emails('jo@mon\u2013site.fr').notices).toMatch(/left out.*jo@mon/i);
    expect(emails('Contact \u2013 jo@x.fr \u2013 Paris, a@x.fr\u2013b@y.fr')).toEqual({ items: ['jo@x.fr', 'a@x.fr', 'b@y.fr'], notices: '' });
  });

  it('handles the escapes of a JSON file', () => {
    expect(emails('{"to":"jo@x.fr\\nann@y.fr\\r\\nbob@z.fr"}')).toEqual({ items: ['jo@x.fr', 'ann@y.fr', 'bob@z.fr'], notices: '' });
    for (const text of ['Contact:\\njo@x.fr', 'CORP\\njo@x.fr']) {
      expect(emails(text).items, text).toEqual(['njo@x.fr']);
      expect(emails(text).notices, text).toMatch(/\\n.*njo@x\.fr/);
    }
    expect(emails('CORP\\jo@x.fr').notices).toBe('');
    expect(emails('Bob \\u003cbob@x.fr\\u003e')).toEqual({ items: ['bob@x.fr'], notices: expect.stringContaining('\\u003cbob@x.fr (read as a character)') });
    expect(emails('o\\u0027brien@x.ie').items).toEqual(["o'brien@x.ie"]);
    for (const text of ['zo\\u00e9-m@x.fr', 'jo@mail.exempl\\u00e9.fr']) {
      expect(emails(text).items, text).toEqual([]);
      expect(emails(text).notices, text).toMatch(/left out/i);
    }
  });

  it('names addresses in other scripts and with two @ signs', () => {
    for (const text of ['a@b@c.fr', '山田@example.co.jp', 'محمد@example.com', 'jo@例え.jp']) {
      expect(emails(text).items, text).toEqual([]);
      expect(emails(text).notices, text).toMatch(/left out/i);
      expect(emails(text).notices, text).toContain(text.slice(0, 5));
    }
    expect(emails('jo@x.fr@y.fr').notices.match(/jo@x\.fr/g)).toHaveLength(1);
  });
});

describe('second review: hashtags and mentions', () => {
  const all = { deduplicate: false };

  it('does not take the marks of an emoji for a tag', () => {
    expect(engine.extractHashtags('Suivez-nous #️⃣ #Paris2026', all)).toMatchObject({ totalFound: 1, items: ['#Paris2026'] });
    expect(engine.extractHashtags('Choix #1️⃣', all).items).toEqual(['#1']);
    expect(engine.extractHashtags('❤️#Paris 1️⃣#Lyon', all).items).toEqual(['#Paris', '#Lyon']);
  });

  it('does not cut a tag at a joiner inside a word', () => {
    // Persian "I want" is one word, written with a zero-width non-joiner.
    expect(engine.extractHashtags('#\u0645\u06CC\u200C\u062E\u0648\u0627\u0647\u0645 #a\u200D\u{1F469}', all).items).toEqual(['#\u0645\u06CC\u200C\u062E\u0648\u0627\u0647\u0645', '#a']);
  });

  it('finds a tag or a mention right after a link or an escaped line break', () => {
    expect(engine.extractHashtags('(https://x.com)#tag', all).items).toEqual(['#tag']);
    expect(engine.extractHashtags('"a\\n#tag"', all).items).toEqual(['#tag']);
    expect(engine.extractMentions('(https://x.com)@anna "a\\n@paul"', all).items).toEqual(['@anna', '@paul']);
  });

  it('does not take the domain of an address for a mention', () => {
    for (const text of ['用户@example.com', '山田@example.co.jp', 'محمد@example.com', 'משה@example.co.il', '用户@my-site.com', '山田@example.co.jpまで']) {
      const { items, notices } = engine.extractMentions(text, all);
      expect(items, text).toEqual([]);
      expect(notices?.join(), text).toMatch(/left out.*@(?:example|my-site)/i);
    }
    expect(engine.extractMentions('联系@anna 感谢@paul.r @example.com', all)).toMatchObject({ items: ['@anna', '@paul.r', '@example.com'], notices: [] });
  });
});

describe('second review: links', () => {
  const links = (text: string) => {
    const { items, notices } = engine.extractUrls(text, { deduplicate: false });
    return { items, notices: notices!.join('\n') };
  };

  it('separates links that touch', () => {
    const found: [string, string[]][] = [
      ['https://a.fr;https://b.fr', ['https://a.fr', 'https://b.fr']],
      ['www.a.fr,www.b.fr', ['www.a.fr', 'www.b.fr']],
      ['“https://a.fr”,“https://b.fr”', ['https://a.fr', 'https://b.fr']],
      ['https://a.fr，https://b.fr。', ['https://a.fr', 'https://b.fr']],
      ['[https://x.com/a](https://x.com/a)', ['https://x.com/a', 'https://x.com/a']],
      ['[a](https://a.fr)[b](https://b.fr)', ['https://a.fr', 'https://b.fr']],
      ['<https://x.com|Site>', ['https://x.com']],
      ['|https://x.com/a|b|', ['https://x.com/a']],
      ['\\href{https://x.com/a}{Site}', ['https://x.com/a']],
      ['<a href=\\"https://x.com/a\\">', ['https://x.com/a']],
      ['"https://x.com/a\\nhttps://x.com/b"', ['https://x.com/a', 'https://x.com/b']]
    ];
    for (const [text, items] of found) expect(links(text), text).toEqual({ items, notices: '' });
  });

  it('keeps characters that belong to a link', () => {
    for (const link of [
      'https://web.archive.org/web/2020/https://x.com/a',
      'https://fr.wikipedia.org/wiki/Paris_(Texas)',
      'https://fr.wikipedia.org/wiki/L\'Équipe',
      'https://x.com/d\'accueil.html?a=1',
      'https://x.com/d’accueil',
      'http://[::1]:80/a',
      'https://x.com/{id}/a_b*c',
      'https://x.com/?a=1&amp;b=2'
    ]) {
      for (const text of [link, `(${link}).`, `Voir ${link}, puis`]) expect(links(text), text).toEqual({ items: [link], notices: '' });
    }
  });

  it('ends a link at an apostrophe that closes a quotation', () => {
    for (const text of ["'https://x.com/a'", "href='https://x.com/a'>", "'https://x.com/a','b'", "'https://x.com/a'+b", '‘https://x.com/a’.']) expect(links(text), text).toEqual({ items: ['https://x.com/a'], notices: '' });
    expect(links("https://x.com's page")).toEqual({ items: ['https://x.com'], notices: '' });
    expect(links("'https://x.com/l'accueil'")).toMatchObject({ items: ['https://x.com/l'], notices: expect.stringMatching(/ended.*https:\/\/x\.com\/l/i) });
  });

  it('says where the end of a link is uncertain', () => {
    const tooLong: [string, string][] = [
      ['nom;https://x.com/a;12', 'https://x.com/a;12'],
      ['https://x.com/a?b=1,Paris', 'https://x.com/a?b=1,Paris'],
      ["https://x.com/McDonald's", "https://x.com/McDonald's"]
    ];
    for (const [text, item] of tooLong) {
      expect(links(text).items, text).toEqual([item]);
      expect(links(text).notices, text).toMatch(/may contain text that follows/);
      expect(links(text).notices, text).toContain(item);
    }
    const cut: [string, string[]][] = [
      ['https://f.com/css?family=A|B', ['https://f.com/css?family=A']],
      ['https://x.com/a)b', ['https://x.com/a']],
      ['https://x.com/a\\_b', ['https://x.com/a']],
      ['https://x.com/?u=https://a.fr,https://b.fr', ['https://x.com/?u=https://a.fr', 'https://b.fr']]
    ];
    for (const [text, items] of cut) {
      expect(links(text).items, text).toEqual(items);
      expect(links(text).notices, text).toMatch(/ended/);
      expect(links(text).notices, text).toContain(items[0]);
    }
  });
});

describe('third review', () => {
  const all = { deduplicate: false };
  const links = (text: string) => {
    const { items, notices } = engine.extractUrls(text, all);
    return { items, notices: notices!.join('\n') };
  };

  it('decodes the JSON escapes inside a link', () => {
    for (const json of [
      '{"u":"https://x.com/search?q=a\\u0026page=2"}',
      '{"u":"https://www.youtube.com/watch?v\\u003dabc\\u0026t\\u003d10"}',
      '{"u":"https://x.com/caf\\u00e9/menu"}',
      '{"u":"https://x.com/\\ud83d\\ude00/a"}',
      '{"u":"https:\\/\\/x.com\\/a\\/b"}',
      '{"u":"www.x.com\\/a"}'
    ]) {
      // JSON.parse is the independent decoder.
      const expected = { items: [JSON.parse(json).u], notices: '' };
      expect(links(json), json).toEqual(expected);
      expect(links(JSON.stringify(json)), `${json} as a string in JSON`).toEqual(expected);
    }
  });

  it('ends a link at an escaped character that cannot belong to it', () => {
    for (const text of ['\\u003chttps://x.com/a\\u003e', '\\u0022https://x.com/a\\u0022b', '\\u0027https://x.com/a\\u0027b', 'https://x.com/a\\u000ab', 'https://x.com/a\\u0000b', 'https://x.com/a\\u0020b']) {
      expect(links(text).items, text).toEqual(['https://x.com/a']);
    }
    expect(links('\\u003cwww.x.com\\u003e')).toEqual({ items: ['www.x.com'], notices: expect.stringContaining('\\u003cwww.x.com (read as a character)') });
  });

  it('says so when a link ends at a backslash that is not a known escape', () => {
    for (const text of ['https://x.com/a\\x26b=2', 'https://x.com/a\\u{26}b', 'https://x.com/a\\\\b', "'https://x.com/a\\'b'"]) {
      expect(links(text).items, text).toEqual(['https://x.com/a']);
      expect(links(text).notices, text).toMatch(/ended.*https:\/\/x\.com\/a/);
    }
    for (const text of ['"https://x.com/a\\\\nb"', "\\'https://x.com/a\\'", 'https://x.com/a\\\\\nb', 'https://x.com/a\\']) {
      expect(links(text), text).toEqual({ items: ['https://x.com/a'], notices: '' });
    }
  });

  it('decodes JSON escapes before it looks for hashtags and mentions', () => {
    expect(engine.extractHashtags('{"u":"https://x.com/?a=1\\u0026b=2/#section"}', all).items).toEqual([]);
    expect(engine.extractHashtags('{"u":"https:\\/\\/x.com\\/#section"}', all).items).toEqual([]);
    expect(engine.extractHashtags('"#caf\\u00e9 #\\u00e9t\\u00e9"', all).items).toEqual(['#café', '#été']);
    expect(engine.extractMentions('"https:\\/\\/medium.com\\/@anna \\u003c@paul\\u003e @zo\\u00e9"', all).items).toEqual(['@paul']);
  });

  it('decodes long runs of backslashes in linear time', () => {
    const start = performance.now();
    links('\\'.repeat(200_000));
    links(`https://x.com/a${'\\'.repeat(200_000)}`);
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it('keeps a quoted value inside a link', () => {
    for (const link of [
      "https://contoso.sharepoint.com/_api/web/lists/getbytitle('Documents')/items",
      "https://services.odata.org/V4/Products('A1')",
      "https://x.com/search?q='a'&p=2",
      "https://x.com/search?q='a'",
      "https://x.com/search?q=''&p=2",
      "https://x.com/P?$filter=Name%20eq%20'Milk'&$top=2",
      "https://x.com/P?$filter=Name%20eq%20'O''Neil'%20or%20Name%20eq%20'L'Or'&$top=2",
      "https://x.com/P?$filter=startswith(Name,'Al')",
      'https://x.com/getbytitle(‘Documents’)/items',
      'https://x.com/getbytitle(’Documents’)/items'
    ]) {
      // A comma in a link has a notice of its own.
      const notices = link.includes(',') ? expect.stringMatching(/comma/) : '';
      for (const text of [link, `(${link}).`, `Voir ${link} puis`, `"${link}"`]) expect(links(text), text).toEqual({ items: [link], notices });
    }
  });

  it('says so when a link ends at an apostrophe that may belong to it', () => {
    for (const [text, item] of [
      ["'https://x.com/getbytitle('Documents')/items'", 'https://x.com/getbytitle('],
      ["https://x.com/a'&p=2", 'https://x.com/a'],
      ["https://x.com/(a')", 'https://x.com/(a']
    ]) {
      expect(links(text).items, text).toEqual([item]);
      expect(links(text).notices, text).toMatch(/ended/);
    }
    for (const text of ["'Voir https://x.com/a'", "('Voir https://x.com/a')", "'Voir https://x.com/a', puis", "''Voir https://x.com/a''"]) {
      expect(links(text), text).toEqual({ items: ['https://x.com/a'], notices: '' });
    }
  });

  it('ends a link at a zero-width space or a direction mark', () => {
    expect(links('https://a.fr\u200Bhttps://b.fr')).toEqual({ items: ['https://a.fr', 'https://b.fr'], notices: '' });
    expect(links('https://a.fr\u200B\u200Bwww.b.fr')).toEqual({ items: ['https://a.fr', 'www.b.fr'], notices: '' });
    expect(links('Voir https://a.fr/b\u200B.')).toEqual({ items: ['https://a.fr/b'], notices: '' });
    for (const text of ['\u202Ahttps://x.com/a\u202C', '\u2066https://x.com/a\u2069', 'https://x.com/a\u200E', 'https://x.com/a.\u200F', 'https://x.com/a\u2060', 'https://x.com/a\u00AD.']) {
      expect(links(text), text).toEqual({ items: ['https://x.com/a'], notices: '' });
    }
    for (const text of ['https://x.com/a\u200Bb', 'https://x.com/a\u200B/b', 'https://x.com/a\u200E\u200Bb']) {
      expect(links(text).items, text).toEqual(['https://x.com/a']);
      expect(links(text).notices, text).toMatch(/ended.*https:\/\/x\.com\/a/);
    }
  });

  it('names a link that has an invisible character inside', () => {
    for (const link of ['https://x.com/do\u00ADcument', 'https://x.com/do\u2060cument']) {
      expect(links(link).items).toEqual([link]);
      expect(links(link).notices).toMatch(/invisible/);
    }
  });

  it('names addresses with another script on both sides of the @', () => {
    const emails = (text: string) => engine.extractEmails(text, all);
    for (const text of ['用户@例え.jp', '用户@mail.例え.jp', '用户@例え.テスト', '用户@example.例え', 'משה@דוגמה.co.il']) {
      expect(emails(text).items, text).toEqual([]);
      expect(emails(text).notices!.join(), text).toMatch(/left out/i);
      expect(emails(text).notices!.join(), text).toContain(text);
    }
    for (const text of ['用户@例え.jp和jo@x.fr', '用户@example.com.谢谢jo@x.fr', '用户@例え.テストjo@x.fr']) expect(emails(text).items, text).toEqual(['jo@x.fr']);
    expect(emails('感谢@张三。谢谢')).toMatchObject({ items: [], notices: [] });
    const mentions = engine.extractMentions('用户@mail.例え.jp 感谢@paul.谢谢', all);
    expect(mentions.items).toEqual(['@paul']);
    expect(mentions.notices!.join()).toMatch(/left out.*@mail/i);
  });
});

describe('fourth review: the item and ordinary endings make up the whole run, or a notice says so', () => {
  type Kind = 'extractEmails' | 'extractHashtags' | 'extractMentions' | 'extractUrls';
  const run = (kind: Kind, text: string) => {
    const { items, notices } = engine[kind](text, { deduplicate: false });
    return { items, notices: (notices ?? []).join('\n') };
  };
  const ZWSP = '\u200B';

  it('says so when a link goes on behind an invisible character', () => {
    for (const [text, item] of [
      [`Voir https://docs${ZWSP}.example${ZWSP}.com/guide pour la suite`, 'https://docs'],
      [`https://x.com/long${ZWSP}-path`, 'https://x.com/long'],
      [`https://x.com/a${ZWSP}.html`, 'https://x.com/a'],
      [`https://x.com${ZWSP}:8080/a`, 'https://x.com'],
      ['https://x.com/a\u200E-b', 'https://x.com/a'],
      [`https://x.com/a${ZWSP}(b)`, 'https://x.com/a'],
      [`https://x.com/a${ZWSP}~b`, 'https://x.com/a']
    ]) {
      expect(run('extractUrls', text).items, text).toEqual([item]);
      expect(run('extractUrls', text).notices, text).toContain(item);
    }
    expect(run('extractUrls', `https://x.com/a${ZWSP}, puis`)).toEqual({ items: ['https://x.com/a'], notices: '' });
    expect(run('extractUrls', 'https://x.com/a\uFEFFb').notices).toMatch(/invisible/);
  });

  it('ignores an invisible character inside the start of an item', () => {
    for (const [kind, text, item] of [
      ['extractUrls', `Voir https://${ZWSP}x.com/a puis`, 'https://x.com/a'],
      ['extractUrls', 'https://\u200Ex.com/a', 'https://x.com/a'],
      ['extractUrls', `https:${ZWSP}//x.com/a`, 'https://x.com/a'],
      ['extractUrls', `www.${ZWSP}x.com`, 'www.x.com'],
      ['extractEmails', `jo@${ZWSP}x.fr`, 'jo@x.fr'],
      ['extractMentions', '@\u2060anna', '@anna'],
      ['extractHashtags', `#${ZWSP}Paris`, '#Paris']
    ] as [Kind, string, string][]) expect(run(kind, text), text).toEqual({ items: [item], notices: '' });
  });

  it('does not add a closing quotation mark to a link', () => {
    for (const [text, item] of [
      ["''voir https://x.com/a?t=YWI='' puis", 'https://x.com/a?t=YWI='],
      ["'''voir https://x.com/a?b=''' puis", 'https://x.com/a?b='],
      ["INSERT INTO t VALUES ('voir https://x.com/?t=YWI=''')", 'https://x.com/?t=YWI='],
      ["title='voir https://x.com/a'/>", 'https://x.com/a'],
      ["('voir https://x.com/a','b')", 'https://x.com/a'],
      ["f('voir https://x.com/?q='a'&p=2')", "https://x.com/?q='a'&p=2"],
      ["'voir https://x.com/Products('A1')/x' puis", "https://x.com/Products('A1')/x"]
    ]) expect(run('extractUrls', text), text).toEqual({ items: [item], notices: '' });
    expect(run('extractUrls', "Et https://x.com/a?t=YWI=','b'").items).toEqual(['https://x.com/a?t=YWI=']);
    expect(run('extractUrls', "'https://x.com/a's page'").notices).toMatch(/ended.*https:\/\/x\.com\/a/);
    const title = run('extractUrls', "'See https://en.wikipedia.org/wiki/'Til_Death' for more");
    expect(title.items).toEqual(["https://en.wikipedia.org/wiki/'Til_Death"]);
  });

  it('says so when a quoted value in a link may go on', () => {
    for (const [text, item] of [
      ["https://x.com/_api/web/lists/getbytitle('Site Pages')/items", "https://x.com/_api/web/lists/getbytitle('Site"],
      ["https://x.com/?q='Site Pages'", "https://x.com/?q='Site"],
      ['https://x.com/?q="Site Pages"&p=2', 'https://x.com/?q='],
      ["https://x.com/P?$filter=Id%20eq%20guid'1234-ab'", "https://x.com/P?$filter=Id%20eq%20guid'1234-ab"],
      ["https://x.com/P?$filter=d%20gt%20datetime'2024-01-01T00:00:00' puis", "https://x.com/P?$filter=d%20gt%20datetime'2024-01-01T00:00:00"]
    ]) {
      expect(run('extractUrls', text).items, text).toEqual([item]);
      expect(run('extractUrls', text).notices, text).toContain(item);
    }
  });

  it('ends a link at Markdown marks that were opened before it', () => {
    // Each mark may also belong to the link, so all of them are named.
    expect(run('extractUrls', '**voir https://x.com/a** et _voir https://x.com/b_, ~~www.x.com/c~~')).toEqual({ items: ['https://x.com/a', 'https://x.com/b', 'www.x.com/c'], notices: expect.stringMatching(/Check: https:\/\/x\.com\/a, https:\/\/x\.com\/b, www\.x\.com\/c$/) });
    expect(run('extractUrls', '_www.x.com_')).toEqual({ items: ['www.x.com'], notices: expect.stringContaining('www.x.com') });
    expect(run('extractUrls', '* https://x.com/a_ https://x.com/*').items).toEqual(['https://x.com/a_', 'https://x.com/*']);
  });

  it('separates links in a sed command, and names them', () => {
    const { items, notices } = run('extractUrls', 's/https:\\/\\/x.com\\/a/https:\\/\\/y.fr\\/b/g');
    expect(items).toEqual(['https://x.com/a', 'https://y.fr/b']);
    expect(notices).toMatch(/ended.*https:\/\/x\.com\/a, https:\/\/y\.fr\/b/);
  });

  it('does not lose an item in front of an escaped slash, after dots or behind a lone mark', () => {
    expect(run('extractUrls', 'https://x.com/a\\/b')).toEqual({ items: ['https://x.com/a/b'], notices: '' });
    expect(run('extractUrls', 'https:\\/\\/a.fr https://b.fr/c\\/')).toEqual({ items: ['https://a.fr', 'https://b.fr/c/'], notices: '' });
    expect(run('extractUrls', 'Voir...www.x.com')).toEqual({ items: ['www.x.com'], notices: '' });
    expect(run('extractUrls', 'mail.www.x.com').items).toEqual([]);
    expect(run('extractMentions', '.@anna says hi')).toEqual({ items: ['@anna'], notices: '' });
    expect(run('extractMentions', 'jo.@x.fr jo..@x.fr').items).toEqual([]);
    expect(run('extractEmails', '\u2019@jo@x.fr@').items).toEqual(['jo@x.fr']);
    expect(run('extractEmails', '\u2019@jo@x.fr@').notices).toMatch(/jo@x\.fr/);
  });

  it('decodes the HTML entities of brackets and quotes', () => {
    expect(run('extractUrls', '&lt;https://x.com/a&gt; &quot;https://x.com/?a=1&amp;b=2&quot;')).toEqual({ items: ['https://x.com/a', 'https://x.com/?a=1&amp;b=2'], notices: '' });
  });

  it('names an address with a Latin subdomain before a label in another script', () => {
    for (const [text, address] of [['jo@mail.例え.jp', 'jo@mail.例え.jp'], ['Contact: jo@shop.例え.jp, merci', 'jo@shop.例え.jp'], ['jo@mail.उदाहरण.भारत', 'jo@mail.उदाहरण.भारत']]) {
      expect(run('extractEmails', text).items, text).toEqual([]);
      expect(run('extractEmails', text).notices, text).toMatch(/left out/i);
      expect(run('extractEmails', text).notices, text).toContain(address);
    }
    expect(run('extractEmails', 'jo@x.fr.谢谢').items).toEqual([]);
  });

  it('reads the JSON escapes of an address as JSON.parse does', () => {
    for (const json of ['{"e":"\\u7528\\u6237@example.com"}', '{"e":"jo@caf\\u00e9.fr"}', '{"e":"jo\\u0040x.fr"}', '{"e":"jo@mail.\\u4f8b\\u3048.jp"}']) {
      const decoded = run('extractEmails', JSON.parse(json).e);
      expect(decoded.items.length + decoded.notices.length, json).toBeGreaterThan(0);
      expect(run('extractEmails', json), json).toEqual(decoded);
    }
  });

  it('names an address whose first part is not plain text', () => {
    for (const text of [`jo${ZWSP}@x.fr`, '"jo doe"@x.fr', '(jo)@x.fr']) {
      expect(run('extractEmails', text).items, text).toEqual([]);
      expect(run('extractEmails', text).notices, text).toMatch(/left out.*@x\.fr/i);
    }
    expect(run('extractEmails', '@anna@mastodon.social').notices).toMatch(/anna@mastodon\.social/);
    expect(run('extractEmails', '"@paul.fr" (@paul.fr) .@paul.fr https://medium.com/@paul.fr')).toEqual({ items: [], notices: '' });
  });

  it('says so when a mention or a hashtag may go on, or is left out', () => {
    for (const [kind, text, item] of [
      ['extractMentions', '@anna-b', '@anna'],
      ['extractMentions', '@types/node', '@types'],
      ['extractHashtags', "#aujourd'hui", '#aujourd'],
      ['extractHashtags', '#étudiant·e·s', '#étudiant'],
      ['extractHashtags', '#do\u00ADcument', '#do'],
      ['extractHashtags', `https://x.com/long${ZWSP}-path/#section`, '#section'],
      ['extractMentions', `https://x.com/long${ZWSP}-path/@anna`, '@anna']
    ] as [Kind, string, string][]) {
      expect(run(kind, text).items, text).toEqual([item]);
      expect(run(kind, text).notices, text).toMatch(new RegExp(`may.*${item}`));
    }
    for (const text of ['@zoé', '@élise', '@annaи']) {
      expect(run('extractMentions', text).items, text).toEqual([]);
      expect(run('extractMentions', text).notices, text).toContain(text);
    }
    for (const text of ["'@anna', (@paul), @zoe's, @leo: @lea. cc/@luc @max¹ @eva– jo@x.fr", '{"a":"@anna","b":["@paul"]}']) expect(run('extractMentions', text).notices, text).toBe('');
    for (const text of ["'#a', (#b), #c's, #d: #e. #f/#g **#h** #i😀 #j… #m- #n/", '<a href="#k">#l</a>']) expect(run('extractHashtags', text).notices, text).toBe('');
  });

  it('holds for generated runs: item + ordinary ending is silent, anything else has a notice', () => {
    const kinds: [Kind, string[]][] = [
      ['extractUrls', ['https://x.com/a', 'https://x.com', 'www.x.com/a?b=1', "https://x.com/L'Or", 'https://x.com/a_(b)', 'https://x.com/?t=YWI=']],
      ['extractEmails', ['jo@x.fr', 'a.b+c@mail.x.co.uk']],
      ['extractMentions', ['@anna', '@paul.r']],
      ['extractHashtags', ['#Paris2026', '#été']]
    ];
    // Text before the item that opens a mark, and the mark that closes it.
    const pairs = [['', ''], ['(', ')'], ['(voir ', ')'], ['«', '»'], ['“voir ', '”'], ['"', '"'], ['"voir ', '"'], ["'voir ", "'"], ["''voir ", "''"], ['**', '**'], ['**voir ', '**'], ['_', '_'], ['`', '`'], ['[', ']'], ['<b>', '</b>'], ['\u202A', '\u202C']];
    const endings = ['', '.', ',', ' !', '...', '…', ' ; puis', '\n', ZWSP, '. Puis'];
    // `ends` has the characters that always end an item of that kind.
    // Letters, digits and marks that may belong to the item but are not a listed ending.
    const ends: Partial<Record<Kind, string>> = { extractEmails: "'(/\u00B7", extractMentions: '(', extractHashtags: '(' };
    const unlisted = ['b', '-b', '.b2', "'b2'", '(b2', '\u2011b', '\u2013b', '/b2', '~b', '@b', '%41', '\u00B7e'];
    for (const [kind, items] of kinds) {
      for (const item of items) {
        for (const [open, close] of pairs) {
          for (const ending of endings) {
            // Markdown's _ is a letter of a hashtag and of a mention.
            if (close === '_' && kind !== 'extractUrls') continue;
            const text = `Et ${open}${item}${close}${ending}`;
            // The text cannot tell a Markdown mark from the last character of a link.
            const isNamed = kind === 'extractUrls' && /^[*_]/.test(close);
            expect(run(kind, text), text).toEqual({ items: [item], notices: isNamed ? expect.stringContaining(item) : expect.not.stringMatching(/ended|may be incomplete|left out/i) });
          }
        }
        for (const breaker of [ZWSP, '\u200E', '\u202C', '\u200B\u200E']) {
          for (const rest of unlisted) {
            // A mention behind a hashtag is the start of another item.
            if (ends[kind]?.includes(rest[0]) || (kind === 'extractHashtags' && rest === '@b')) continue;
            const text = `Et ${item}${breaker}${rest} puis`;
            const { items: found, notices } = run(kind, text);
            expect(found.join('') === item + rest || notices !== '', text).toBe(true);
          }
        }
        // Whatever follows directly: the whole run is returned, or a notice is given.
        for (const rest of unlisted) {
          if (ends[kind]?.includes(rest[0])) continue;
          const text = `Et ${item}${rest} puis`;
          const { items: found, notices } = run(kind, text);
          expect(found.join('') === (item + rest).normalize('NFC') || notices !== '', text).toBe(true);
        }
      }
    }
  });

  it('checks long runs in linear time', () => {
    const start = performance.now();
    for (const part of ['https://x.com/a)b', "https://x.com/('a", "https://x.com/?q='a", `https://x.com/a${ZWSP}b#c`, '@a@', 'a@x.fr\u2013', '@a-', '#a-', '(', "'a", '\\/a/', '@\u4F8B', '\u200B', '_', '&lt;', "jo'\"", '**a\n', '*a ', '(_a', '\\u0026', 'C:\\u1234', '\\"', '&#1', 'https://x.com/a**_']) {
      for (const kind of ['extractUrls', 'extractEmails', 'extractMentions', 'extractHashtags'] as Kind[]) run(kind, part.repeat(5_000));
    }
    expect(performance.now() - start).toBeLessThan(10_000);
  });
});

describe('fifth review: what stands around an item decides where it ends', () => {
  type Kind = 'extractEmails' | 'extractHashtags' | 'extractMentions' | 'extractNumbers' | 'extractUrls';
  const run = (kind: Kind, text: string) => {
    const { items, notices } = engine[kind](text, { deduplicate: false });
    return { items, notices: (notices ?? []).join('\n') };
  };
  const ZWSP = '\u200B';

  it('keeps the last character of a link that stands between delimiters of its own', () => {
    const texts: [string, string[]][] = [
      ['<a href="https://a.fr/1" target="_blank">x</a> <a href="https://x.com/t/abc_" target="_blank">y</a>', ['https://a.fr/1', 'https://x.com/t/abc_']],
      ['{"_id":"65a1","url":"https://x.com/t/abc_"}', ['https://x.com/t/abc_']],
      ['{\\"_id\\":1,\\"url\\":\\"https://x.com/t/abc_\\"}', ['https://x.com/t/abc_']],
      ['"host_permissions": [\n  "*://*/*",\n  "https://y.com/*"\n]', ['https://y.com/*']],
      ['["/api/*", "https://x.com/*"]', ['https://x.com/*']],
      ['<a target="_blank">https://x.com/t/abc_</a>', ['https://x.com/t/abc_']]
    ];
    for (const [text, items] of texts) expect(run('extractUrls', text), text).toEqual({ items, notices: '' });
  });

  it('says so when a mark at the end of a link may be Markdown', () => {
    for (const [text, item] of [
      ['CREATE TABLE _tmp;\nhttps://x.com/t/abc_', 'https://x.com/t/abc_'],
      ['var _x = 1; https://x.com/t/abc_', 'https://x.com/t/abc'],
      ['f(_x) https://x.com/t/abc_', 'https://x.com/t/abc'],
      ['_voir\nhttps://x.com/a_', 'https://x.com/a_'],
      ['**a=b https://x.com/a**', 'https://x.com/a'],
      ['https://x.com/a* (*) note', 'https://x.com/a*'],
      ['/*https://x.com/a*/', 'https://x.com/a*/'],
      ['詳細は**https://x.com/a**をご覧ください', 'https://x.com/a**をご覧ください']
    ]) {
      expect(run('extractUrls', text).items, text).toEqual([item]);
      expect(run('extractUrls', text).notices, text).toContain(item);
    }
  });

  it('removes the Markdown marks that stand before and after a link, and names the link', () => {
    const texts: [string, string[]][] = [
      ['请看**https://x.com/a**', ['https://x.com/a']],
      ['详情见**https://x.com/a**。', ['https://x.com/a']],
      ['看**https://x.com/a** 和 **https://y.com/b**', ['https://x.com/a', 'https://y.com/b']],
      ['Lien**https://x.com/a**', ['https://x.com/a']],
      ['点击*https://x.com/a*', ['https://x.com/a']],
      ['**_https://x.com/a_**', ['https://x.com/a']],
      ['**voir https://x.com/abc_**', ['https://x.com/abc_']],
      ['**Comparez https://a.fr et https://x.com/a**', ['https://a.fr', 'https://x.com/a']],
      ['**voir\nhttps://x.com/a**', ['https://x.com/a']],
      ['_https://x.com/a/_ puis https://x.com/t/abc_', ['https://x.com/a/', 'https://x.com/t/abc_']]
    ];
    for (const text of ['**_voir https://x.com/a_**', '_voir https://x.com/a_ puis']) texts.push([text, ['https://x.com/a']]);
    for (const [text, items] of texts) expect(run('extractUrls', text), text).toEqual({ items, notices: expect.stringContaining(items.at(-1)!) });
  });

  it('reads HTML entities in every spelling', () => {
    // Python's html.unescape turns each of them into a quotation mark, < or >.
    for (const text of [
      '&#x27;https://x.com/a&#x27;', '&#039;https://x.com/a&#039;', '{&#034;u&#034;:&#034;https://x.com/a&#034;}',
      '&#8220;https://x.com/a&#8221; puis', '&ldquo;https://x.com/a&rdquo;', '&lsquo;https://x.com/a&rsquo;',
      '&lt;a href=&#x27;https://x.com/a&#x27;&gt;x&lt;/a&gt;', '&#X22;https://x.com/a&#x22;', '&#60;https://x.com/a&#62;',
      '&#x3C;https://x.com/a&#x3E;', '&laquo;&nbsp;https://x.com/a&#160;&raquo;', 'https://x.com/a&hellip;'
    ]) expect(run('extractUrls', text), text).toEqual({ items: ['https://x.com/a'], notices: '' });
    for (const link of ['https://x.com/?a=1&#38;b=2', 'https://x.com/?a=1&#x26;b=2']) expect(run('extractUrls', link), link).toEqual({ items: [link], notices: '' });
    for (const text of ['&#39;#caf&#233;&#39;', '#caf&eacute;']) expect(run('extractHashtags', text), text).toEqual({ items: ['#café'], notices: '' });
    expect(run('extractHashtags', '#&Eacute;t&eacute; #gar&ccedil;on #s&oelig;ur').items).toEqual(['#Été', '#garçon', '#sœur']);
    expect(run('extractEmails', 'zo&eacute;-m@x.fr')).toEqual({ items: [], notices: expect.stringMatching(/left out.*zoé-m@x\.fr/i) });
    expect(run('extractEmails', 'jo&#64;x.fr')).toEqual({ items: ['jo@x.fr'], notices: '' });
  });

  it('says so when an HTML entity that is not decoded touches an item', () => {
    for (const [kind, text] of [
      ['extractUrls', 'https://x.com/a&rsaquo;'], ['extractUrls', 'https://x.com/a&aelig;b'], ['extractUrls', '&amp;lt;https://x.com/a&amp;gt;'],
      ['extractHashtags', '#l&aelig;ti'], ['extractHashtags', '#R&amp;D'], ['extractMentions', '@l&aelig;ti'], ['extractEmails', 'l&aelig;-m@x.fr']
    ] as [Kind, string][]) expect(run(kind, text).notices, text).toMatch(/may be (?:incomplete|wrong)/);
    expect(run('extractHashtags', '#a&amp; #b')).toEqual({ items: ['#a', '#b'], notices: '' });
  });

  it('names an address with a doubled dot in its domain', () => {
    for (const [text, items, address] of [
      ['anna@x.fr\njean.dupont@gmail..com\npaul@y.fr', ['anna@x.fr', 'paul@y.fr'], 'jean.dupont@gmail..com'],
      ['Contact : jean.dupont@gmail..com, merci', [], 'jean.dupont@gmail..com'],
      ['jo@mail..x.fr', [], 'jo@mail..x.fr']
    ] as [string, string[], string][]) {
      expect(run('extractEmails', text), text).toEqual({ items, notices: `Left out, because they are not valid e-mail addresses as written: ${address}` });
    }
    expect(run('extractEmails', 'jo@x.fr... jo@x.fr..')).toEqual({ items: ['jo@x.fr', 'jo@x.fr'], notices: '' });
  });

  it('says so when a word ends with a mark and an invisible character before an address', () => {
    for (const [text, item] of [
      [`Contact : jean-${ZWSP}pierre.martin@example.com`, 'pierre.martin@example.com'],
      [`jean.${ZWSP}pierre@x.fr`, 'pierre@x.fr'],
      [`jean_${ZWSP}pierre@x.fr`, 'pierre@x.fr'],
      [`jean\u2011${ZWSP}pierre@x.fr`, 'pierre@x.fr']
    ]) {
      expect(run('extractEmails', text).items, text).toEqual([item]);
      expect(run('extractEmails', text).notices, text).toMatch(new RegExp(`may be incomplete.*${item}`));
    }
    for (const text of ['Contact :\u2013jo@x.fr', `- ${ZWSP}jo@x.fr`, `-${ZWSP}jo@x.fr`]) expect(run('extractEmails', text), text).toEqual({ items: ['jo@x.fr'], notices: '' });
  });

  it('does not take a user name that starts with u for a JSON escape', () => {
    const home = '{"home":"C:\\\\Users\\\\u1234567\\\\Documents"}';
    // JSON.parse is the independent reader.
    expect(JSON.parse(home).home).toBe('C:\\Users\\u1234567\\Documents');
    for (const [text, items] of [
      ['C:\\Users\\u1234567\\Documents', ['1234567']], ['CORP\\u123456', ['123456']], [home, ['1234567']], ['\\\\srv\\home\\u2024001\\a 5', ['2024001', '5']], ['dir=C:\\Users\\u1212', ['1212']],
      ['{"p":"\\u548cC:\\\\Users\\\\u1234567"}', ['1234567']],
      ['{"t":"1990\\u20131995"}', ['1990', '1995']], ['{"t":"Covid\\u201319"}', ['19']], ['{"p":"C:\\\\Users\\\\caf\\u00e9 5"}', ['5']]
    ] as [string, string[]][]) expect(run('extractNumbers', text).items, text).toEqual(items);

    for (const [text, item] of [
      ['D:\\Mailboxes\\u1234567@corp.com.pst', 'u1234567@corp.com.pst'],
      ['C:\\mail\\ufacade@x.com', 'ufacade@x.com'],
      ['{"f":"D:\\\\Mailboxes\\\\u1234567@corp.com"}', 'u1234567@corp.com'],
      ['CORP\\u2024001@x.com', 'u2024001@x.com'],
      ['CORP\\ufacade@x.com', 'ufacade@x.com'],
      ['{"a":"CORP\\\\u2019001@x.com"}', 'u2019001@x.com'],
      ['C:\\u1a2b3c@x.com', 'u1a2b3c@x.com']
    ]) {
      const name = /u[^@]*/.exec(item)![0];
      expect(run('extractEmails', text), text).toEqual({ items: [item], notices: expect.stringContaining(`\\${name}@`) });
    }
    // Valid JSON that may also be a quoted Windows name.
    for (const text of ['"CORP\\ufacade@x.com"', '"C:\\u1a2b3c@x.com"', '"C:\\u2019001@x.com"']) expect(run('extractEmails', text).notices, text).toMatch(/\\u.*@x\.com \(read as a character\)/);
    expect(run('extractEmails', 'CORP\\jo@x.fr\\u00e9').notices).toMatch(/left out.*jo@x\.fré/i);
    expect(run('extractEmails', '{"t":"\\u611f\\u8c22jo@x.fr\\u548canna@y.fr"}')).toEqual({ items: ['jo@x.fr', 'anna@y.fr'], notices: '' });
  });

  it('reads a backslash or a line break in front of an item in JSON as JSON.parse does', () => {
    for (const [kind, json] of [['extractHashtags', '"#CORP\\\\\\u00e8"'], ['extractUrls', '"Voir\\n_www.x.com/a_"']] as [Kind, string][]) {
      const expected = run(kind, JSON.parse(json));
      expect(expected.items, json).toHaveLength(1);
      expect(run(kind, json), json).toEqual(expected);
    }
  });

  it('holds for generated surroundings: the link that was put in is returned, or a notice is given', () => {
    const links = ['https://x.com/a', 'https://x.com/t/abc_', 'https://x.com/*', 'https://x.com/~', 'https://x.com/foo*', 'https://x.com/a_b', 'https://x.com/?t=YWI=', "https://x.com/L'Or", 'https://x.com/w_(b)', 'www.x.com/a'];
    const before = [
      '', 'target="_blank" ', '{"_id":"1"}\n', '"*://*/*",\n', '/api/* ', '/* c */ ', 'var _x = 1;\n', '$_GET ', '__init__.py\n', '* puce ', '~/bin\n', '2*3 ', '*.js\n', 'a * b ',
      '**Note** ', '_foo_ ', 'DROP _tmp; ', 'f(_x) ', "'_id': ", '`_x` ', 'C:\\_x ', '\\_x ', "Les années '80 : ", '5" ', '(a (b ', '&quot;_id&quot; '
    ];
    const around = [
      ['', ''], ['voir ', ' puis'], ['voir ', '.'], ['(', ')'], ['(voir ', ').'], ['"', '"'], ['"voir ', '", "b"'], ["'", "'"], ["('", "')"], ['`', '`'], ['<', '>'], ['[t](', ')'], ['[', '](b)'],
      ['**', '**'], ['请看**', '**'], ['Lien**', '**。'], ['**voir ', '**'], ['_', '_'], ['_voir ', '_'], ['~~', '~~'], ['*', '*'], ['*voir ', '*.'], ['**_', '_**'], ['请看**重点 ', '**'], ['**voir\n', '**'],
      ['<b>', '</b>'], ['<a href="', '">x</a>'], ['&#x27;', '&#x27;'], ['&#8220;', '&#8221;'], ['&lsaquo;', '&rsaquo;'], ['&laquo; ', ' &raquo;'], ['{"u":"', '"}'], ['{\\"u\\":\\"', '\\"}'], ['\\u0022', '\\u0022'], [`${ZWSP}`, `${ZWSP}`],
      ['/*', '*/'], ['**', '**をご覧'], ['| ', ' |'], ['|', '|b|'], ['', '&hellip;'], ['', '&mdash;b']
    ];
    for (const first of before) {
      for (const [open, close] of around) {
        for (const link of links) {
          const text = first + open + link + close;
          const { items, notices } = run('extractUrls', text);
          expect((items.length === 1 && items[0] === link) || notices !== '', `${text} -> ${items}`).toBe(true);
        }
      }
    }
  });
});

describe('sixth review: an ending or a \\u code with two readings always has a notice', () => {
  type Kind = 'extractEmails' | 'extractHashtags' | 'extractMentions' | 'extractNumbers' | 'extractPhoneNumbers' | 'extractUrls';
  const run = (kind: Kind, text: string) => {
    const { items, notices } = engine[kind](text, { deduplicate: false });
    return { items, notices: (notices ?? []).join('\n') };
  };
  /** The items that were put into the text are returned, or a notice is given. */
  const isRightOrNamed = (kind: Kind, text: string, items: string[]) => {
    const found = run(kind, text);
    expect(found.notices !== '' || JSON.stringify(found.items) === JSON.stringify(items), `${kind}: ${text} -> ${found.items}`).toBe(true);
  };

  it('never removes the last _ of a link silently', () => {
    for (const [text, links] of [
      ['_jo\thttps://x.com/t/abc_\n_al\thttps://x.com/t/def_\n', ['https://x.com/t/abc_', 'https://x.com/t/def_']],
      ['user,url\n_jo,https://x.com/t/abc_\nanna,https://x.com/b', ['https://x.com/t/abc_', 'https://x.com/b']],
      ['Suivez @_marie sur https://x.com/t/abc_', ['https://x.com/t/abc_']],
      ['_url: https://x.com/t/abc_', ['https://x.com/t/abc_']],
      ['_config.yml https://x.com/t/abc_', ['https://x.com/t/abc_']],
      ['__init https://x.com/t/abc__', ['https://x.com/t/abc__']],
      ['*requis https://x.com/*', ['https://x.com/*']],
      ['*requis https://x.com/a*', ['https://x.com/a*']]
    ] as [string, string[]][]) {
      isRightOrNamed('extractUrls', text, links);
      expect(run('extractUrls', text).notices, text).toContain('https://x.com/');
    }
    for (const text of ['_voir https://x.com_', '_https://x.com_', '**_https://x.com_**']) expect(run('extractUrls', text), text).toEqual({ items: ['https://x.com'], notices: expect.stringContaining('https://x.com') });
  });

  it('holds for generated rows: a link that ends with _ behind a word that starts with _', () => {
    for (const word of ['_jo', '@_marie', '_url:', '_config.yml', '#_tag', '$_id', "l'_x", '(_x', '-_x', '__x', '«_x»', '_x_y', '*x', '**x']) {
      for (const separator of [' ', '\t', ',', ';', ':', ', ', ' | ', ' = ', '\n', ' voir ', '/', ' (', ' "']) {
        for (const link of ['https://x.com/t/abc_', 'https://x.com/t/abc__', 'https://x.com/*', 'https://x.com/a*', 'www.x.com/a_b_']) isRightOrNamed('extractUrls', `${word}${separator}${link}\nfin`, [link]);
      }
    }
  });

  it('keeps the whole number of an account name, whatever stands around the name', () => {
    for (const [text, item] of [
      ['Dupont;CORP\\u1234567;Paris', '1234567'],
      ['Dupont,CORP\\u2024001,Paris', '2024001'],
      ["Login failed for user 'CORP\\u1234567'.", '1234567'],
      ['user=CORP\\u1234567 status=ok', '1234567'],
      ['runas /user:CORP\\u7654321 cmd', '7654321'],
      ['Session (CORP\\u2024001) closed', '2024001'],
      ['[CORP\\u1234567] login', '1234567']
    ]) {
      const { items, sum } = engine.extractNumbers(text);
      expect({ items, sum }, text).toEqual({ items: [item], sum: Number(item) });
    }
  });

  it('finds a number in front of a full stop', () => {
    for (const [text, items] of [
      ['It costs 5.', ['5']], ['Total : 1,234.50.', ['1,234.50']], ['En 2024. Puis -3.5...', ['2024', '-3.5']], ['Compte CORP\\u1234567.', ['1234567']],
      ['v1.2.3, 192.168.1.1.', []]
    ] as [string, string[]][]) expect(run('extractNumbers', text).items, text).toEqual(items);
    expect(engine.extractNumbers('2024. 1234.5', { includeDecimals: false }).items).toEqual(['2024']);
  });

  it('names a number behind a code that has two readings', () => {
    for (const text of ['"CORP\\u2019001"', "'Covid\\u201319'", 'x=(a)\\u2019001', '\\u2024001', 'https://x.com/a;\\u1234567']) expect(run('extractNumbers', text).notices, text).toMatch(/\\u.*Check: /);
    // In valid JSON a code is a character.
    for (const [text, items] of [
      ['{"t":"1990\\u20131995"}', ['1990', '1995']], ['{"t":"\\u5468\\u57282024"}', ['2024']], ['{"t":"iPhone\\u5408\\u7ea6 5"}', ['5']], ['{"t":"caf\\u00e9 5 \\u20ac"}', ['5']]
    ] as [string, string[]][]) expect(run('extractNumbers', text), text).toEqual({ items, notices: '' });
    // With two backslashes it is text: a name, or an escape of JSON inside the string.
    for (const text of ['{"p":"C:\\\\Users\\\\u2019001"}', '{"p":"(a)\\\\u2019001"}']) expect(run('extractNumbers', text), text).toEqual({ items: ['2019001'], notices: expect.stringContaining('\\u2019001 (read as written)') });
    expect(run('extractPhoneNumbers', '"Tel\\u20130612345678"')).toEqual({ items: ['0612345678'], notices: expect.stringContaining('0612345678') });
    expect(run('extractPhoneNumbers', "('Tel\\u20130612345678')").notices).toContain('0612345678');
  });

  it('does not shorten an address behind a folder name with a space and a bracket', () => {
    const json = '{"p":"C:\\\\Archives (2024)\\\\u1234567@corp.com.pst"}';
    expect(JSON.parse(json).p).toBe('C:\\Archives (2024)\\u1234567@corp.com.pst');
    for (const [text, item] of [
      ['C:\\Archives (2024)\\u1234567@corp.com.pst', 'u1234567@corp.com.pst'],
      ['"C:\\Archives (2024)\\u1234567@corp.com.pst"', 'u1234567@corp.com.pst'],
      [json, 'u1234567@corp.com.pst'],
      ['Copie de D:\\Boites [fin]\\u2024001@corp.com.pst', 'u2024001@corp.com.pst']
    ]) expect(run('extractEmails', text).items, text).toEqual([item]);
    for (const text of ['D:\\Archives (2024)\\ufacade@x.com.pst', '\\u2024001@corp.com', '"\\u2024001@corp.com"', '[x]\\u2066123@corp.com', '(x)\\ue123ab@corp.com']) {
      expect(run('extractEmails', text).notices, text).toMatch(/\\u.*@.* \(read as/);
    }
  });

  it('holds for generated names: the item behind \\u is whole, or a notice is given', () => {
    const names = ['u1234567', 'u2024001', 'u7654321', 'u1234', 'u5468', 'u2019001', 'u0012345', 'u2066123', 'u0026123', 'ufacade', 'u1a2b3c', 'ue123ab', 'u00e9ab'];
    const folders = ['CORP\\', 'C:\\Users\\', 'D:\\Archives (2024)\\', 'D:\\Boites [fin]\\', "D:\\Mails d'Anna\\", 'D:\\Zoé (a)\\', '\\\\srv\\a b\\', '\\\\10.0.0.1\\', '(x)\\', '\\', 'D:\\2024\\', 'x.com\\', 'https://x.com/a;CORP\\', '.\\', '..\\'];
    const around = [
      ['', ''], ['a;', ';b'], ['a,', ',b'], ["'", "'"], ['(', ')'], ['[', ']'], ['x=', ''], ['/user:', ' b'], ['|', '|'], ['`', '`'], ['«', '»'], ['« ', ' »'], ['* ', ''], ['"', '"'], ['é ', ' .'], ['<', '>'], ['\t', '\t'], ['a/', '']
    ];
    for (const name of names) {
      for (const folder of folders) {
        for (const [open, close] of around) {
          // Four digits behind nothing but a bracket or quote are a code.
          if (name.length === 5 && /^(?:\(x\))?\\$/.test(folder)) continue;
          const address = `${open}${folder}${name}@corp.com${close}`;
          const account = `${open}${folder}${name}${close}`;
          const numbers = Array.from(account.matchAll(/\d+/g), (m) => m[0]);
          for (const [kind, text, items] of [['extractEmails', address, [`${name}@corp.com`]], ...(/^u\d+$/.test(name) && !folder.includes('10.0') ? [['extractNumbers', account, numbers]] : [])] as [Kind, string, string[]][]) {
            isRightOrNamed(kind, text, items);
            // JSON.stringify is the independent writer.
            isRightOrNamed(kind, JSON.stringify({ p: text }), items);
          }
        }
      }
    }
  });

  it('holds for generated JSON text: an item behind a code is what JSON.parse gives, or a notice is given', () => {
    const escape = (value: string) => JSON.stringify(value).replace(/[^\0-\x7f]/g, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`);
    for (const word of ['', 'Covid', 'a (b)', '1990', '感', '感谢', 'é', 'x;Tel', '#a', "l'"]) {
      for (const mark of ['–', '’', '\u00a0', '…', '在', '谢', '“', '•', 'é']) {
        for (const quote of ['"', "'"]) {
          for (const [kind, item] of [['extractNumbers', '2024'], ['extractEmails', 'jo@x.fr'], ['extractEmails', '12@x.fr']] as [Kind, string][]) {
            const json = escape(`${word}${mark}${item}`);
            const expected = run(kind, JSON.parse(json));
            if (expected.notices === '') isRightOrNamed(kind, quote + json.slice(1, -1) + quote, expected.items);
          }
        }
      }
    }
  });
});

describe('seventh review: JSON is read as JSON, and a \\u code or a last mark that may mean two things is always named', () => {
  type Kind = 'extractEmails' | 'extractHashtags' | 'extractMentions' | 'extractNumbers' | 'extractPhoneNumbers' | 'extractUrls';
  const run = (kind: Kind, text: string) => {
    const { items, notices } = engine[kind](text, { deduplicate: false });
    return { items, notices: (notices ?? []).join('\n') };
  };

  it('names the last mark of a link behind an earlier mark, also when a word with _ stands between them', () => {
    for (const [text, item] of [
      ['_Voir le fichier mon_rapport https://x.com/a_', 'https://x.com/a'],
      ['_voir @jo_b https://x.com/a/_ puis', 'https://x.com/a/'],
      ['_Le compte jo_martin est sur https://x.com_, merci', 'https://x.com']
    ]) expect(run('extractUrls', text), text).toEqual({ items: [item], notices: expect.stringContaining(`Check: ${item}`) });
  });

  it('is silent about the last mark of a link only without an earlier mark, or between delimiters of its own', () => {
    for (const mark of ['_', '*', '~', '__', '**', '~~', '***']) {
      for (const before of ['', 'Voir ', '(', 'x=', 'a b ', '« ', '“', '- ', '感谢', '$', '/']) {
        for (const between of ['', 'voir ', 'mon_rapport ', 'a) ', 'a; b = c | ', 'fin\nla ', `x${mark} `, 'https://y.fr/b ', '@jo_b ', "l'ami "]) {
          const text = `${before}${mark}${between}https://x.com/t/abc${mark}`;
          expect(run('extractUrls', text).notices, text).toContain('https://x.com/t/abc');
          // A blank line ends the paragraph.
          if (mark === '_') expect(run('extractUrls', `${before}_${between}fin\n\nhttps://x.com/t/abc_`), text).toEqual({ items: [...(between.includes('y.fr') ? ['https://y.fr/b'] : []), 'https://x.com/t/abc_'], notices: '' });
        }
      }
      for (const [open, close] of [['"', '"'], ['(', ')'], ['<', '>'], ["'", "'"], ['[', ']'], ['`', '`'], ['<b>', '</b>']]) {
        const text = `a ${mark}b c ${open}https://x.com/t/abc${mark}${close}`;
        expect(run('extractUrls', text), text).toEqual({ items: [`https://x.com/t/abc${mark}`], notices: '' });
      }
    }
    for (const text of ['https://x.com/t/abc_', 'mon_rapport https://x.com/t/abc_ puis', '* https://x.com/* fin', 'a _ b https://x.com/t/abc_']) expect(run('extractUrls', text).notices, text).toBe('');
  });

  it('finds or names every account and address with u and four digits', () => {
    for (let n = 0; n < 10_000; n++) {
      const id = String(n).padStart(4, '0');
      for (const [open, close] of [['CORP\\', ''], ["user 'CORP\\", "'."], ['Dupont;CORP\\', ';Paris'], ['C:\\Archives (2024)\\', '']]) {
        for (const [kind, account, item] of [['extractNumbers', `u${id}`, id], ['extractEmails', `u${id}@corp.com`, `u${id}@corp.com`], ['extractEmails', `u${id}ab@corp.com.pst`, `u${id}ab@corp.com.pst`]] as [Kind, string, string][]) {
          const text = open + account + close;
          if (!run(kind, text).notices.includes(`\\u${id}`)) expect.fail(`${kind}: ${text} has no notice`);
          // JSON.stringify doubles the backslash, so the item is sure. The code is still named.
          const inJson = run(kind, JSON.stringify({ p: text }));
          const items = kind === 'extractNumbers' && open.includes('2024') ? ['2024', item] : [item];
          if (!inJson.notices.includes(`\\u${id}`) || JSON.stringify(inJson.items) !== JSON.stringify(items)) expect.fail(`${kind}: ${text} in JSON gives ${inJson.items} ${inJson.notices}`);
        }
      }
    }
  });

  it('keeps whole addresses behind a path', () => {
    for (const [text, items] of [
      ['C:\\Archives (2024)\\u2555@corp.com.pst', ['u2555@corp.com.pst']],
      ['C:\\Users\\Anna Petit\\u2555@corp.com.pst', ['u2555@corp.com.pst']],
      ['C:\\Archives (2024)\\u2644@corp.com.pst et jo@corp.com', ['u2644@corp.com.pst', 'jo@corp.com']],
      ['C:\\Archives (2024)\\u2500ab@corp.com.pst', ['u2500ab@corp.com.pst']],
      ['Compte CORP\\u2644@corp.com', ['u2644@corp.com']]
    ] as [string, string[]][]) expect(run('extractEmails', text).items, text).toEqual(items);
    expect(run('extractNumbers', 'CORP\\u0123\nCORP\\u0124\nCORP\\u1024').notices).toMatch(/u0123 .*u0124 .*u1024 /);
  });

  it('gives one notice that says how each code near an item was read', () => {
    for (const [kind, item] of [['extractEmails', 'jo@x.fr'], ['extractHashtags', '#été'], ['extractMentions', '@anna'], ['extractNumbers', '12'], ['extractPhoneNumbers', '0612345678'], ['extractUrls', 'https://x.com/a']] as [Kind, string][]) {
      for (const [text, reading] of [[`var a='\\u00e0;${item}';`, '\\u00e0 (read as a character)'], [`CORP\\u1234567;${item}`, '\\u1234567 (read as written)']]) {
        const { notices } = engine[kind](text, { deduplicate: false });
        expect(notices!.filter((notice) => notice.includes('CORP\\u1234')), text).toEqual([expect.stringContaining(`Check: ${reading}`)]);
      }
    }
    // The code stands in another word, or there is none.
    for (const kind of ['extractEmails', 'extractHashtags', 'extractMentions', 'extractUrls'] as Kind[]) {
      expect(run(kind, "t('D\\u00e9j\\u00e0 vu : jo@x.fr #a @anna https://x.com/a')").notices, kind).toBe('');
    }
  });

  it('reads valid JSON exactly as JSON.parse does, at every depth', () => {
    const texts = [
      'CORP\\u0123', 'C:\\new\\u2019001@corp.com', 'a\n-5\n12', 'Tél\t0612345678', 'Intro\n\nhttps://x.com/a', 'voir "https://x.com/t/abc_"', 'é–2024', 'https://x.com/é?a=1&b=2', '#été\n@anna', '\\\\srv\\u2555@corp.com', 'jo@x.fr\\',
      '“https://x.com/a”', '{"a":"caf', '1990–1995', '\u00a012', 'Covid–19', '\\u00e9', 'https:\\/\\/x.com\\/a'
    ];
    const numbers = (text: string) => Array.from(text.matchAll(/(?<!\w)-?\d+|\d+/g), (m) => m[0]);
    for (const text of texts) {
      const escaped = JSON.stringify({ t: text, n: [1, 234] }).replace(/[^\0-\x7f]/g, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`);
      expect(JSON.parse(escaped).t).toBe(text);
      for (const json of [escaped, `\uFEFF${escaped}\r\n`, JSON.stringify(escaped), JSON.stringify([escaped])]) {
        expect(run('extractNumbers', json), json).toEqual({ items: [...numbers(text), '1', '234'], notices: text.includes('\\u') ? expect.stringContaining('(read as written)') : '' });
        // A text without \u codes reads the same inside and outside JSON.
        if (!text.includes('\\u')) for (const kind of ['extractEmails', 'extractHashtags', 'extractMentions', 'extractUrls'] as Kind[]) expect(run(kind, json), `${kind} ${json}`).toEqual(run(kind, text));
      }
    }
  });

  it('finds both numbers of a range with two or three dots', () => {
    for (const [text, items] of [
      ['Pages 5..10', ['5', '10']], ['Pages 5...10', ['5', '10']], ['for i in 1..10', ['1', '10']], ['-5..-1', ['-5', '-1']], ['1.5..2.5', ['1.5', '2.5']], ['Puis...3', ['3']],
      ['1.2.3', []], ['10.0.0.1.', []], ['12.05.2024.', []], ['.5', []]
    ] as [string, string[]][]) expect(run('extractNumbers', text), text).toEqual({ items, notices: '' });
  });
});

describe('eighth review: long strings in JSON, and text in JSON that has two readings', () => {
  type Kind = 'extractEmails' | 'extractHashtags' | 'extractMentions' | 'extractNumbers' | 'extractPhoneNumbers' | 'extractUrls';
  const run = (kind: Kind, text: string) => {
    const { items, notices } = engine[kind](text, { deduplicate: false });
    return { items, notices: (notices ?? []).join('\n') };
  };

  it('reads a JSON string with millions of escapes', () => {
    const json = JSON.stringify({ body: `${'\n'.repeat(4_000_000)}jo@x.fr #été @anna 0612345678 https://x.com/a \\` });
    for (const [kind, item] of [['extractEmails', 'jo@x.fr'], ['extractHashtags', '#été'], ['extractMentions', '@anna'], ['extractNumbers', '0612345678'], ['extractPhoneNumbers', '0612345678'], ['extractUrls', 'https://x.com/a']] as [Kind, string][]) {
      expect(run(kind, json), kind).toEqual({ items: [item], notices: '' });
    }
  });

  it('finds the end of every JSON string', () => {
    // The value of each string ends with quotes and backslashes.
    for (const value of ['', '"', '\\', '\\"', '"\\', '\\\\', '\\\\"', ',', '","']) {
      const json = JSON.stringify([`a ${value}`, '1,234', [5, 6], { 'k,"': `${value} 7` }]);
      expect(run('extractNumbers', json), json).toEqual({ items: ['1,234', '5', '6', '7'], notices: '' });
    }
  });

  it('names an address behind a backslash in a quoted Windows path that is also valid JSON', () => {
    for (const [text, name] of [
      ['"C:\\temp\\bob@x.fr"', 'bob@x.fr'], ['"C:\\backup\\nadia@corp.com.pst"', 'nadia@corp.com.pst'], ['"CORP\\bob@corp.com"', 'bob@corp.com'], ['"CORP\\fred@corp.com"', 'fred@corp.com'],
      ['"\\\\filesrv\\backup\\bob@corp.com.pst"', 'bob@corp.com.pst'], ['"CORP\\brian.o\'neil@x.fr"\r\n', "brian.o'neil@x.fr"], ['"CORP\\b@x.fr"', 'b@x.fr']
    ]) expect(run('extractEmails', text).notices, text).toContain(`\\${name} (read as a character)`);
  });

  it('holds for generated quoted paths: the address is whole, or a notice names it', () => {
    for (const folder of ['CORP\\', 'C:\\temp\\', 'C:\\backup\\new\\', 'C:\\Users\\', '\\\\srv\\files\\', 'D:\\', 'C:\\a b\\', '.\\']) {
      for (const name of ['bob', 'fred', 'nadia', 'rose', 'tom', 'anna', 'ugo', 'u1234', "b.o'neil", 'n', 'été', `b${'x'.repeat(60)}`]) {
        for (const end of ['@corp.com', '@corp.com.pst']) {
          const { items, notices } = run('extractEmails', `"${folder}${name}${end}"`);
          expect(notices !== '' || items.join() === name + end, `${folder}${name}${end} -> ${items}`).toBe(true);
        }
      }
    }
  });

  it('stays silent in a quoted string when the letter behind the backslash cannot change the item', () => {
    for (const [kind, text, items] of [
      ['extractUrls', '"Voir\\nhttps://x.com/a\\twww.x.com/b"', ['https://x.com/a', 'www.x.com/b']], ['extractHashtags', '"a\\n#b"', ['#b']], ['extractEmails', '"Bonjour,\\nvoir jo@x.fr\\nMerci"', ['jo@x.fr']], ['extractNumbers', '"Total 12\\nMerci"', ['12']]
    ] as [Kind, string, string[]][]) expect(run(kind, text), text).toEqual({ items, notices: '' });
  });

  it('names a code that a string of valid JSON still contains, also when it hides an item', () => {
    for (const [kind, inner, code] of [
      ['extractEmails', '{"to":"Jo \\u003cjo@x.fr, Anna"}', '\\u003cjo@x.fr'],
      ['extractEmails', '{"to":"jo\\u0040x.fr"}', '\\u0040x.fr'],
      ['extractNumbers', '{"city":"Orl\\u00e9ans","total":30}', '\\u00e9ans'],
      ['extractMentions', '{"text":"\\u003c@U024BE7LH\\u003e salut"}', '\\u003c@U024BE7LH'],
      ['extractHashtags', '{"text":"#\\u00e9t\\u00e9 ok"}', '\\u00e9t'],
      ['extractHashtags', '{"text":"\\u0023paris"}', '\\u0023paris'],
      ['extractPhoneNumbers', '{"tel":"T\\u00e9l\\u00a00612345678"}', '\\u00a00612345678'],
      ['extractUrls', '{"u":"https://x.com/?a=1\\u0026b=2"}', '\\u0026b'],
      ['extractUrls', '{"u":"https\\u003a\\/\\/x.com"}', '\\u003a'],
      ['extractUrls', "print('https\\u003a//x.com/a')", '\\u003a']
    ] as [Kind, string, string][]) {
      // JSON.stringify is the independent writer of a structured log.
      const log = JSON.stringify({ level: 'info', msg: `payload: ${inner}` });
      expect(run(kind, log).notices, log).toContain(`${code} (read as written)`);
    }
    // The code stands in another word.
    expect(run('extractEmails', JSON.stringify({ msg: 'payload: {"a":"D\\u00e9j\\u00e0 vu","b":"jo@x.fr"}' }))).toEqual({ items: ['jo@x.fr'], notices: '' });
  });

  it('says so when a mark that stands directly before a link also stands inside it', () => {
    for (const text of ['__https://x.com/a__(2)', '_https://x.com/a_(2)', '**https://x.com/a**(2)']) expect(run('extractUrls', text).notices, text).toContain('https://x.com/a');
  });
});

describe('ninth review: a code such as \\n directly before an item in text that is not JSON as a whole', () => {
  type Kind = 'extractEmails' | 'extractHashtags' | 'extractMentions' | 'extractNumbers' | 'extractPhoneNumbers' | 'extractUrls';
  const run = (kind: Kind, text: string) => {
    const { items, notices } = engine[kind](text, { deduplicate: false });
    return { items, notices: (notices ?? []).join('\n') };
  };

  it('names a number that loses its minus sign behind a code', () => {
    for (const [text, items, names] of [
      ['{"m":"Solde :\\n-120"}\n{"m":"Solde :\\n-30"}', ['120', '30'], '\\n-120, \\n-30'],
      ["f('\\t-5')", ['5'], '\\t-5'], ['x\\r\\n-1,234.5 y', ['1,234.5'], '\\n-1,234.5'], ['{"m":"a\\f-7"}\n{}', ['7'], '\\f-7'], ['{"m":"a\\b-7"}\n{}', ['7'], '\\b-7'],
      ['{"msg":"payload: {\\"t\\":\\"Solde :\\\\n-120\\"}"}', ['120'], '\\n-120'], ['"a" \\\\n-8', ['8'], '\\n-8']
    ] as [string, string[], string][]) expect(run('extractNumbers', text), text).toEqual({ items, notices: expect.stringContaining(`Check: ${names}`) });
    expect(engine.extractNumbers('{"m":"\\n-120"}\n{}', { includeNegatives: false })).toMatchObject({ items: ['120'], notices: [] });
  });

  it('names a phone number that is missing or cut behind a code', () => {
    for (const [text, items, name] of [
      ['{"m":"Appelez :\\n0612345678"}\n{"m":"ok"}', [], '\\n0612345678'],
      ["const s = 'Tel\\n0612345678';", [], '\\n0612345678'],
      ['{"msg":"payload: {\\"t\\":\\"Tel :\\\\n0612345678\\"}"}', [], '\\n0612345678'],
      ["s = 'Tel\\t+33612345678'", ['33612345678'], '\\t+33612345678'],
      ["s = 'Tel\\r\\n(01) 2345 6789'", [], '\\n(01) 2345 6789'],
      ["s = '2024\\n0612345678'", [], '\\n0612345678'], ["s = '123456\\n0612345678'", [], '\\n0612345678'],
      ["s = 'Tel 0612\\n345678'", [], '0612\\n345678'], ["s = '0612345678\\n0712345678'", ['0612345678'], '\\n0712345678']
    ] as [string, string[], string][]) expect(run('extractPhoneNumbers', text), text).toEqual({ items, notices: expect.stringContaining(name) });
  });

  it('stays silent when a code before a digit changes nothing', () => {
    for (const [kind, text, items] of [
      ['extractNumbers', '{"m":"Total :\\n120"}\n{"m":"\\n+5 et\\n1. Pain"}', ['120', '5', '1']], ['extractNumbers', 'C:\\new-12 et C:\\temp\\2024', ['12', '2024']], ['extractNumbers', 'Solde : -5 \\- -6', ['-5', '-6']],
      ['extractPhoneNumbers', '{"m":"Le :\\n2024-12-18 10:30\\n1. Pain\\n2. Lait"}\n{"m":"Tel : 0612345678\\nMerci"}', ['0612345678']],
      ['extractPhoneNumbers', 'C:\\temp\\2024 et C:\\new0612345678', []]
    ] as [Kind, string, string[]][]) expect(run(kind, text), text).toEqual({ items, notices: '' });
  });

  it('reads \\f and \\b before an item as it reads \\n', () => {
    for (const code of ['\\b', '\\f', '\\n', '\\r', '\\t']) {
      for (const [kind, item] of [['extractHashtags', '#tag'], ['extractMentions', '@anna'], ['extractUrls', 'www.x.com/a']] as [Kind, string][]) {
        expect(run(kind, `{"m":"Page 1${code}${item}"}\n{}`), code + item).toEqual({ items: [item], notices: '' });
      }
      expect(run('extractEmails', `{"m":"Page 1${code}jo@x.fr"}\n{}`).notices, code).toContain(`Check: ${code[1]}jo@x.fr`);
    }
  });

  it('holds for generated JSON Lines: the items are those of JSON.parse, or a notice says so', () => {
    const items: [Kind, string[]][] = [
      ['extractEmails', ['jo@x.fr', 'nina.b@corp.com']], ['extractHashtags', ['#tag', '#été']], ['extractMentions', ['@anna']], ['extractUrls', ['https://x.com/a', 'www.x.com/a']],
      ['extractNumbers', ['-120', '120', '+5', '-1,234.5', '-.5', '-1.2.3']], ['extractPhoneNumbers', ['0612345678', '+33612345678', '(01) 2345 6789', '061-234-5678', '2024-12-18']]
    ];
    for (const [kind, list] of items) {
      for (const item of list) for (const lead of ['', 'Voir :', 'a 12', '5.', '(', '-']) for (const gap of ['\b', '\f', '\n', '\r\n', '\t', '\n\n', '\n ', ' ', '']) for (const end of ['', '\n', '\tfin', '\n-3', '\n12']) {
        const value = { m: lead + gap + item + end };
        // Alone, the line is valid JSON and is read as JSON.parse reads it.
        const alone = run(kind, JSON.stringify(value));
        const lines = run(kind, `${JSON.stringify(value)}\n{}`);
        expect(lines.notices !== '' || lines.items.join('|') === alone.items.join('|'), `${JSON.stringify(value)} -> ${lines.items}, not ${alone.items}`).toBe(true);
      }
    }
  });
});

describe('tenth review: a wrong item behind a code such as \\n in text that is not JSON as a whole', () => {
  type Kind = 'extractMentions' | 'extractPhoneNumbers' | 'extractUrls';
  const run = (kind: Kind, text: string) => {
    const { items, notices } = engine[kind](text, { deduplicate: false });
    return { items, notices: (notices ?? []).join('\n') };
  };

  it('names a link that ends with _ when a _ directly behind a code could open italics', () => {
    for (const [text, link] of [
      ['{"user":"U1","text":"Bonjour,\\n_Source : https://x.com/doc/a_"}\n{"user":"U2","text":"ok"}', 'https://x.com/doc/a_'],
      ['const s = "Bonjour\\n_voir https://x.com/a_";', 'https://x.com/a_'],
      ['{"p":"x: {\\"m\\":\\"ok\\\\n_voir https://x.com/a_\\"}"}', 'https://x.com/a_'],
      ['s = "a\\f_voir https://x.com/a_"', 'https://x.com/a_'], ['s = "a\\b_voir https://x.com/a_"', 'https://x.com/a_'],
      ['s = "a\\r\\n__voir https://x.com/a__"', 'https://x.com/a__'], ['s = "a\\t_été https://x.com/a_"', 'https://x.com/a_']
    ]) expect(run('extractUrls', text), text).toEqual({ items: [link], notices: expect.stringMatching(/end with a Markdown mark.*Check: https/) });
    // A check mark written as a code is no letter either.
    for (const code of ['\\u2705', '\\u2192']) {
      const text = `{"text":"Bonjour,\\n${code}_Source : https://x.com/doc/a_"}\n{"text":"ok"}`;
      expect(run('extractUrls', text), text).toEqual({ items: ['https://x.com/doc/a_'], notices: expect.stringMatching(/end with a Markdown mark/) });
    }
    // No _ could open there, or none closes.
    for (const [text, link] of [
      ['{"m":"mon_rapport\\nhttps://x.com/a_"}\n{}', 'https://x.com/a_'], ['{"m":"ok\\n_voir https://x.com/a"}\n{}', 'https://x.com/a']
    ]) expect(run('extractUrls', text), text).toEqual({ items: [link], notices: '' });
  });

  it('names a returned phone number that is only a part of something else if the code is a line break', () => {
    for (const [text, items] of [
      ['{"m":"Host:\\t192.168.100.100"}\n{"m":"ok"}', ['168.100.100']],
      ['{"m":"Calls:\\n415-555-2671 2024-12-18"}\n{"m":"ok"}', ['555-2671 2024-12']],
      ['{"m":"Carte :\\n1234 5678 9012 3456"}\n{"m":"ok"}', ['5678 9012 3456']],
      ["const s = 'Host:\\t192.168.100.100';", ['168.100.100']],
      ['{"p":"x: {\\"m\\":\\"Host:\\\\t192.168.100.100\\"}"}', ['168.100.100']],
      // The card number goes on behind the line break.
      ['{"m":"Carte : 1234 5678 9012\\n3456 7890"}\n{"m":"ok"}', ['1234 5678 9012']]
    ] as [string, string[]][]) expect(run('extractPhoneNumbers', text), text).toEqual({ items, notices: expect.stringContaining(items[0]) });
    // JSON.parse settles the reading: no item, and no notice.
    for (const text of ['{"m":"Host:\\t192.168.100.100"}', '{"m":"Carte :\\n1234 5678 9012 3456"}', 'Host:\t192.168.100.100']) {
      expect(run('extractPhoneNumbers', text), text).toEqual({ items: [], notices: '' });
    }
  });

  it('finds a mention with a dot before it, as in .@anna, behind a code', () => {
    for (const code of ['\\b', '\\f', '\\n', '\\r', '\\t']) {
      for (const dots of ['.', '..']) expect(run('extractMentions', `{"m":"Merci${code}${dots}@anna"}\n{}`), code).toEqual({ items: ['@anna'], notices: '' });
    }
    // The end of an address, and no code.
    expect(run('extractMentions', 'jo.n.@anna').items).toEqual([]);
  });

  it('holds for generated JSON Lines with two items and marks: the items are those of JSON.parse, or a notice says so', () => {
    const items: [Kind, string[]][] = [
      ['extractUrls', ['https://x.com/a_', 'www.x.com/a', '_voir https://x.com/a_', '*voir https://x.com/a*', '__https://x.com/a__']], ['extractMentions', ['@anna', '.@anna', '(@anna)']],
      ['extractPhoneNumbers', ['0612345678', '192.168.100.100', '1234 5678 9012 3456', '415-555-2671 2024-12-18', '2024-12-18', '555 1234']]
    ];
    const gaps = ['\b', '\f', '\n', '\r\n', '\t', '\n\n', '\n ', ' '];
    for (const [kind, list] of items) {
      for (const first of ['', 'Voir :', '_note_', ...list]) for (const gap of gaps) for (const second of list) for (const end of ['', ...gaps.map((g) => g + 'fin'), '\n12', '\n1234']) {
        const value = { m: first + gap + second + end };
        const alone = run(kind, JSON.stringify(value));
        const lines = run(kind, `${JSON.stringify(value)}\n{}`);
        expect(lines.notices !== '' || lines.items.join('|') === alone.items.join('|'), `${JSON.stringify(value)} -> ${lines.items}, not ${alone.items}`).toBe(true);
      }
    }
  });
});
