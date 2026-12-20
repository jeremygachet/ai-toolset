import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { call, tempFolder } from './helpers';

const count = (unit: string, text: string, more: object = {}) => call('count_text', { unit, text, ...more });

describe('count_text', () => {
  it('counts characters as a reader sees them', async () => {
    expect((await count('characters', 'Café 🌍')).result).toMatchObject({ characters: 6, without_spaces: 5, utf8_bytes: 10, utf16_units: 7 });
    expect(await count('characters', 'a\r\nb')).toMatchObject({ result: { characters: 3 }, assumptions: [expect.stringContaining('Windows line break')] });
  });
  it('counts words and states the rule', async () => {
    const answer = await count('words', "Bonjour, l'été arrive.");
    expect(answer.result).toMatchObject({ words: 3 });
    expect(answer.assumptions).toEqual([expect.stringContaining('porte-monnaie')]);
    // The rule as stated.
    expect((await count('words', 'porte-monnaie')).result).toMatchObject({ words: 2 });
    expect((await count('words', "l'été")).result).toMatchObject({ words: 1 });
  });
  it('takes both apostrophes and both forms of an accent as the same word', async () => {
    const text = "L’été, l'été, l'e\u0301te\u0301";
    expect((await count('words', text)).result).toMatchObject({ words: 3, different_words: 1 });
    const answer = await call('analyze_text', { text, language: 'fr' });
    expect(answer.result).toMatchObject({ words: 3, different_words: 1 });
    expect(answer.untrusted_content).toMatchObject({ top_words: [{ word: "l'été", count: 3 }] });
    expect(answer.assumptions!.join(' ')).toContain('curved apostrophes');
  });
  it('counts lines without a last empty one', async () => {
    expect((await count('lines', 'one\ntwo\n\nthree\n')).result).toEqual({ lines: 4, non_empty: 3, empty: 1, longest_line: 5, average_length: 2.8, line_endings: 'lf', trailing_newline: true });
    expect((await count('lines', 'one\r\ntwo')).result).toMatchObject({ lines: 2, line_endings: 'crlf', trailing_newline: false });
  });
  it('counts sentences, as an estimate', async () => {
    expect(await count('sentences', 'Il pleut. Elle sort! Et toi?')).toMatchObject({ result: { sentences: 3 }, warnings: [expect.stringContaining('estimate')] });
  });
  it('counts paragraphs by the rule asked for', async () => {
    expect(await count('paragraphs', 'A b.\n\nC d e.\n\n\nF.')).toMatchObject({ result: { paragraphs: 3 }, assumptions: [expect.stringContaining('blank line')] });
    expect(await count('paragraphs', 'A.\nB.')).toMatchObject({ result: { paragraphs: 1 }, warnings: [expect.stringContaining('2 paragraphs')] });
    expect((await count('paragraphs', 'A.\nB.', { paragraph_break: 'newline' })).result).toMatchObject({ paragraphs: 2 });
    expect((await count('words', 'A.', { paragraph_break: 'newline' })).error?.message).toContain('paragraphs');
    expect((await count('pages', 'A.')).error?.message).toContain('characters');
  });
  it('counts several units of one text with units, as each unit alone', async () => {
    const text = 'A b.\n\nC d e. F!';
    const several = await call('count_text', { text, units: ['words', 'lines', 'paragraphs'] });
    const alone = await Promise.all(['words', 'lines', 'paragraphs'].map((unit) => count(unit, text)));
    expect(several.result).toEqual({ units: { words: alone[0].result, lines: alone[1].result, paragraphs: alone[2].result } });
    expect(several.assumptions).toEqual([...alone[0].assumptions!, ...alone[1].assumptions!, ...alone[2].assumptions!]);
  });
  it('gives the five units with all, and the warnings once', async () => {
    const answer = await call('count_text', { text: 'A.\nB.', units: ['all'], paragraph_break: 'blank_line' });
    expect(Object.keys((answer.result as { units: object }).units)).toEqual(['characters', 'words', 'lines', 'sentences', 'paragraphs']);
    expect(answer.warnings).toEqual([expect.stringContaining('estimate'), expect.stringContaining('2 paragraphs')]);
  });
  it('takes unit or units, never both and never neither, and checks the list', async () => {
    const message = async (args: object) => (await call('count_text', { text: 'A.', ...args })).error?.message;
    expect(await message({})).toContain('exactly one of unit and units');
    expect(await message({ unit: 'words', units: ['words'] })).toContain('exactly one of unit and units');
    expect(await message({ units: ['all', 'words'] })).toContain('all stands alone');
    expect(await message({ units: ['words', 'words'] })).toContain('names a unit twice');
    expect(await message({ units: ['pages'] })).toContain('characters');
    expect(await message({ units: ['words'], paragraph_break: 'newline' })).toContain('paragraphs');
    expect((await call('count_text', { text: 'A.\nB.', units: ['words', 'paragraphs'], paragraph_break: 'newline' })).result).toMatchObject({ units: { paragraphs: { paragraphs: 2 } } });
  });
  it('gives the paragraph warning only for one paragraph of several lines', async () => {
    expect((await count('paragraphs', 'A.\n\nB.\nC.')).warnings).toBeUndefined();
    expect((await count('paragraphs', 'A. B.')).warnings).toBeUndefined();
    expect((await count('paragraphs', 'A.\nB.\nC.')).warnings).toEqual([expect.stringContaining('3 paragraphs')]);
  });
  it('reads files strictly, without the byte order mark', async () => {
    const cwd = tempFolder();
    const path = join(cwd, 'texte é.txt');
    writeFileSync(path, '\ufeffCafé');
    expect((await call('count_text', { unit: 'characters', path }, { cwd })).result).toMatchObject({ characters: 4, utf8_bytes: 5 });
    writeFileSync(path, Buffer.from('Café', 'latin1'));
    expect((await call('count_text', { unit: 'characters', path }, { cwd })).error).toMatchObject({ code: 'INVALID_INPUT', fix: expect.stringContaining('windows-1252') });
    expect((await call('count_text', { unit: 'characters', path, encoding: 'windows-1252' }, { cwd })).result).toMatchObject({ characters: 4 });
    expect((await call('count_text', { unit: 'characters' })).error?.message).toContain('exactly one');
  });
});

describe('estimate_reading_time', () => {
  it('uses the speeds given', async () => {
    const answer = await call('estimate_reading_time', { text: 'one two three four five six seven eight nine ten', reading_wpm: 60, speaking_wpm: 120 });
    expect(answer.result).toMatchObject({ words: 10, reading_seconds: 10, speaking_seconds: 5 });
    expect(answer.assumptions!.join(' ')).not.toContain('Usual');
    expect(answer.assumptions!.join(' ')).toContain('porte-monnaie');
  });
  it('names the usual speeds, and does not add a second by rounding', async () => {
    // 1079 * 60 / 130 = 498 exactly.
    const answer = await call('estimate_reading_time', { text: 'mot '.repeat(1079) });
    expect(answer.result).toMatchObject({ words: 1079, speaking_seconds: 498, reading_seconds: 324 });
    expect(answer.assumptions!.join(' ')).toMatch(/200.*130/);
  });
  it('refuses speeds out of range', async () => {
    for (const speeds of [{ reading_wpm: 39 }, { reading_wpm: 1001 }, { speaking_wpm: 601 }, { reading_wpm: 200.5 }]) expect((await call('estimate_reading_time', { text: 'a', ...speeds })).error?.code).toBe('INVALID_INPUT');
  });
});

describe('analyze_text', () => {
  it('sums up an English text', async () => {
    const answer = await call('analyze_text', { text: 'The cat sat. The dog ran.', language: 'en' });
    // 206.835 - 1.015 * 3 - 84.6 * 1 = 119.19
    expect(answer.result).toMatchObject({ words: 6, different_words: 5, sentences: 2, lexical_diversity_percent: 83.3, flesch_reading_ease: 119.2 });
    expect(answer.untrusted_content).toMatchObject({ top_words: expect.arrayContaining([{ word: 'the', count: 2, percent: 33.3 }]) });
    expect(answer.assumptions!.join(' ')).toMatch(/20 most.*15 most/);
  });
  it('gives no readability score for other languages', async () => {
    const answer = await call('analyze_text', { text: 'Le chat dort.\n', language: 'fr' });
    expect(answer.result).toMatchObject({ lines: 1, flesch_reading_ease: null, flesch_kincaid_grade: null });
    expect(answer.warnings!.join(' ')).toMatch(/estimate.*English only/);
    for (const language of ['eng', 'en-GB']) {
      const english = await call('analyze_text', { text: 'The cat sat.', language });
      expect((english.result as { flesch_reading_ease: number }).flesch_reading_ease).toBeGreaterThan(100);
      expect(english.warnings).toHaveLength(1);
    }
  });
  it('refuses a wrong language and speeds out of range', async () => {
    for (const args of [{}, { language: 'english' }, { language: 'fr_FR' }, { language: 'fr', reading_wpm: 5 }]) expect((await call('analyze_text', { text: 'a', ...args })).error?.code).toBe('INVALID_INPUT');
  });
});

describe('find_duplicate_words', () => {
  const items = (answer: Awaited<ReturnType<typeof call>>) => (answer.untrusted_content as { items: { word: string; count: number }[] }).items;
  it('counts repeated words', async () => {
    const answer = await call('find_duplicate_words', { text: 'the cat saw the dog and the bird' });
    expect(answer.result).toEqual({ total_words: 8, repeated_words: 1 });
    expect(items(answer)).toEqual([{ word: 'the', count: 3, percent: 37.5 }]);
    expect(answer.assumptions!.join(' ')).toContain('anywhere');
  });
  it('follows the options', async () => {
    const text = 'The the a a of of Été été';
    expect(items(await call('find_duplicate_words', { text })).map(({ word }) => word)).toEqual(['a', 'été', 'of', 'the']);
    expect(items(await call('find_duplicate_words', { text, case_sensitive: true })).map(({ word }) => word)).toEqual(['a', 'of']);
    expect(items(await call('find_duplicate_words', { text, min_length: 3 })).map(({ word }) => word)).toEqual(['été', 'the']);
    expect(items(await call('find_duplicate_words', { text, ignore_english_stop_words: true })).map(({ word }) => word)).toEqual(['été']);
    expect(items(await call('find_duplicate_words', { text, min_count: 3 }))).toEqual([]);
  });
  it('gives a long list in parts', async () => {
    const words = Array.from({ length: 1500 }, (_, i) => `mot${i}`);
    const text = [...words, ...words].join(' ');
    const seen: string[] = [];
    for (let cursor: number | undefined = 0, calls = 0; cursor !== undefined && calls < 20; calls++) {
      const answer = await call('find_duplicate_words', { text, cursor });
      expect(answer.error).toBeUndefined();
      seen.push(...items(answer).map(({ word }) => word));
      cursor = (answer.result as { next_cursor?: number }).next_cursor;
      expect(answer.warnings === undefined).toBe(cursor === undefined);
    }
    expect(seen).toHaveLength(1500);
    expect(new Set(seen)).toEqual(new Set(words));
    expect((await call('find_duplicate_words', { text, cursor: 1500 })).error?.message).toContain('past the end');
  });
  it('counts French words with either apostrophe, and says that "l\'été" is not "été"', async () => {
    const answer = await call('find_duplicate_words', { text: "L’entreprise paie. L'entreprise vend. Une entreprise." });
    expect(items(answer)).toEqual([{ word: "l'entreprise", count: 2, percent: 33.3 }]);
    expect(answer.assumptions!.join(' ')).toMatch(/differs from "été".*curved apostrophes/);
  });
  it('refuses values below the minimum', async () => {
    for (const args of [{ min_count: 1 }, { min_length: 0 }, { min_count: 2.5 }]) expect((await call('find_duplicate_words', { text: 'a a', ...args })).error?.code).toBe('INVALID_INPUT');
  });
});

describe('find_repeated_phrases', () => {
  const phrases = (answer: Awaited<ReturnType<typeof call>>) => (answer.untrusted_content as { items: { phrase: string }[] }).items;
  it('finds phrases', async () => {
    expect(phrases(await call('find_repeated_phrases', { text: 'to be or not to be', min_words: 2, max_words: 2 }))).toEqual([{ phrase: 'to be', words: 2, count: 2 }]);
    expect((await call('find_repeated_phrases', { text: 'a' })).result).toEqual({ repeated_phrases: 0, min_words: 2, max_words: 4 });
    expect((await call('find_repeated_phrases', { text: 'a', min_words: 6 })).result).toMatchObject({ max_words: 6 });
  });
  it('finds a phrase written with either apostrophe', async () => {
    const answer = await call('find_repeated_phrases', { text: "L’été dernier et l'été dernier" });
    expect(phrases(answer)).toEqual([{ phrase: "l'été dernier", words: 2, count: 2 }]);
    expect(answer.assumptions!.join(' ')).toContain('curved apostrophes');
  });
  it('stops at the end of a sentence unless asked', async () => {
    const text = 'chat noir. chat\nnoir';
    const answer = await call('find_repeated_phrases', { text });
    expect(phrases(answer)).toEqual([]);
    expect(answer.assumptions!.join(' ')).toContain('3.5');
    expect(phrases(await call('find_repeated_phrases', { text, cross_sentence: true }))).toMatchObject([{ phrase: 'chat noir', count: 2 }]);
  });
  it('refuses values out of range and texts that are too long', async () => {
    for (const args of [{ min_words: 1 }, { min_words: 9 }, { max_words: 11 }, { min_words: 5, max_words: 3 }, { min_words: 2, max_words: 1 }, { min_count: 1 }]) {
      expect((await call('find_repeated_phrases', { text: 'a b a b', ...args })).error?.code, JSON.stringify(args)).toBe('INVALID_INPUT');
    }
    expect((await call('find_repeated_phrases', { text: 'a b '.repeat(200_000) })).error?.message).toContain('too long');
  });
});

describe('extract_items', () => {
  const extract = (kind: string, text: string, more: object = {}) => call('extract_items', { kind, text, ...more });
  const items = (answer: Awaited<ReturnType<typeof call>>) => (answer.untrusted_content as { items: unknown[] }).items;
  it('finds e-mail addresses', async () => {
    const text = 'Write to a.b@example.com or Info@Example.org, not to a.b@example.com.';
    const answer = await extract('emails', text);
    expect(answer.result).toEqual({ found: 3, unique: 2 });
    expect(items(answer)).toEqual(['a.b@example.com', 'Info@Example.org', 'a.b@example.com']);
    expect(items(await extract('emails', text, { deduplicate: true }))).toEqual([{ item: 'a.b@example.com', count: 2 }, { item: 'Info@Example.org', count: 1 }]);
    expect(items(await extract('emails', "'jo@x.fr' email=al@x.fr"))).toEqual(['jo@x.fr', 'al@x.fr']);
  });
  it('never shortens an address, and names it only in the data', async () => {
    const answer = await extract('emails', 'zoé-m@x.fr');
    expect(answer.untrusted_content).toEqual({ items: [], notes: [expect.stringContaining('zoé-m@x.fr')] });
    expect(answer.warnings).toEqual([expect.not.stringContaining('zoé')]);
  });
  it('finds links', async () => {
    const text = 'See https://example.com/a?b=1, and (www.example.org).';
    expect(await extract('urls', text)).toMatchObject({ result: { found: 2, unique: 2 }, untrusted_content: { items: ['https://example.com/a?b=1', 'www.example.org'] }, assumptions: [expect.stringContaining('www.')] });
    expect(items(await extract('urls', text, { include_www: false }))).toEqual(['https://example.com/a?b=1']);
    expect(items(await extract('urls', '« https://x.fr/Ab » https://x.fr/ab', { deduplicate: true }))).toEqual([{ item: 'https://x.fr/Ab', count: 1 }, { item: 'https://x.fr/ab', count: 1 }]);
  });
  it('finds hashtags and mentions', async () => {
    expect(items(await extract('hashtags', 'Vive #été et #Paris2026 !'))).toEqual(['#été', '#Paris2026']);
    expect(items(await extract('hashtags', 'https://x.com/#section #123 #e\u0301te\u0301'))).toEqual(['#123', '#été']);
    expect(items(await extract('mentions', 'Merci @anna_b et @paul.r !'))).toEqual(['@anna_b', '@paul.r']);
    expect(items(await extract('mentions', '@zoé x@y.fr @ok'))).toEqual(['@ok']);
  });
  it('sorts in a fixed order', async () => {
    const text = '#zoo #été #eau';
    expect(items(await extract('hashtags', text, { sort: 'asc' }))).toEqual(['#eau', '#été', '#zoo']);
    expect(items(await extract('hashtags', text, { sort: 'desc' }))).toEqual(['#zoo', '#été', '#eau']);
    expect((await extract('hashtags', '#Eau #eau')).result).toEqual({ found: 2, unique: 1 });
    expect((await extract('hashtags', '#Eau #eau', { case_sensitive: true })).result).toEqual({ found: 2, unique: 2 });
  });
  it('refuses fields of another kind', async () => {
    expect((await extract('urls', 'a', { case_sensitive: false })).error?.message).toContain('urls');
    expect((await extract('emails', 'a', { include_www: true })).error?.message).toContain('urls');
    expect((await extract('phones', 'a')).error?.message).toContain('hashtags');
    expect((await call('extract_items', { text: 'a' })).error?.message).toContain('kind');
  });
  it('leaves room for long notes next to a full part of the list', async () => {
    const long = 'x'.repeat(50);
    const kinds = (i: number) => [`d'${long}${i}@${long}-a.fr`, `_${long}${i}@${long}-b.fr`, `zoé${long}${i}@${long}-c.fr`, `\\n${long}${i}@${long}-d.fr`, `%20${long}${i}@${long}-e.fr`, `\u2014${long}${i}@${long}-f.fr`];
    const text = Array.from({ length: 100 }, (_, i) => kinds(i).join(' ')).join(' ');
    const seen: unknown[] = [];
    let found = 0;
    for (let cursor: number | undefined = 0, calls = 0; cursor !== undefined && calls < 50; calls++) {
      const answer = await extract('emails', text, { cursor });
      expect(answer.error).toBeUndefined();
      seen.push(...items(answer));
      ({ found, next_cursor: cursor } = answer.result as { found: number; next_cursor?: number });
    }
    expect(found).toBeGreaterThan(400);
    expect(seen).toHaveLength(found);
  });
  it('names an item that is too long for one answer, and how to go on', async () => {
    const text = `https://a.fr/${'x'.repeat(21_000)} https://b.fr`;
    expect((await extract('urls', text)).error).toMatchObject({ code: 'TOO_LARGE', message: expect.stringContaining('Entry 1'), fix: expect.stringMatching(/cursor 1.*output_path/) });
    expect(items(await extract('urls', text, { cursor: 1 }))).toEqual(['https://b.fr']);
  });
  it('gives a long list in parts, or whole in a new file', async () => {
    const cwd = tempFolder();
    const path = join(cwd, 'liste.txt');
    const output_path = join(cwd, 'adresses.txt');
    const all = Array.from({ length: 2000 }, (_, i) => `contact${i}@example.com`);
    writeFileSync(path, all.join('\n'));
    const first = await call('extract_items', { kind: 'emails', path }, { cwd });
    const { next_cursor } = first.result as { next_cursor: number };
    expect(items(first)).toHaveLength(next_cursor);
    expect(items(await call('extract_items', { kind: 'emails', path, cursor: next_cursor }, { cwd }))[0]).toBe(`contact${next_cursor}@example.com`);
    const saved = await call('extract_items', { kind: 'emails', path, output_path }, { cwd, approved: true });
    expect(saved).toMatchObject({ result: { found: 2000 }, outputs: [output_path] });
    expect(saved.warnings).toBeUndefined();
    expect(readFileSync(output_path, 'utf8')).toBe(`${all.join('\n')}\n`);
    expect((await call('extract_items', { kind: 'emails', path, output_path }, { cwd, approved: true })).error?.code).toBe('FILE_ERROR');
    expect((await call('extract_items', { kind: 'emails', path, output_path: join(cwd, 'b.txt') }, { cwd })).error?.code).toBe('NEEDS_APPROVAL');
    expect((await call('extract_items', { kind: 'emails', path, output_path: join(cwd, 'b.txt'), cursor: 5 }, { cwd, approved: true })).error?.message).toContain('cursor');
    const none = await call('extract_items', { kind: 'emails', text: 'rien', output_path: join(cwd, 'c.txt') }, { cwd, approved: true });
    expect(none.outputs).toBeUndefined();
    expect(none.warnings).toEqual([expect.stringContaining('no file')]);
  });
});

describe('extract_items with kinds', () => {
  const text = 'Mail a@x.fr, see https://x.com/a and #tag with @anna, a@x.fr again.';
  const several = (more: object = {}) => call('extract_items', { text, ...more });
  it('gives each kind as it gives it alone', async () => {
    const kinds = ['emails', 'urls', 'hashtags', 'mentions'];
    const answer = await several({ kinds });
    for (const kind of kinds) {
      const alone = await call('extract_items', { text, kind });
      expect((answer.result as { kinds: Record<string, unknown> }).kinds[kind]).toEqual(alone.result);
      expect((answer.untrusted_content as Record<string, { items: unknown[] }>)[kind].items).toEqual((alone.untrusted_content as { items: unknown[] }).items);
    }
  });
  it('keeps the options of the call, and leaves capitals in links alone', async () => {
    const answer = await several({ kinds: ['emails', 'urls'], deduplicate: true, case_sensitive: true });
    expect((answer.untrusted_content as { emails: { items: unknown[] } }).emails.items).toEqual([{ item: 'a@x.fr', count: 2 }]);
    expect((await several({ kinds: ['urls'], include_www: false })).result).toMatchObject({ kinds: { urls: { found: 1 } } });
  });
  it('takes kind or kinds, never both and never neither, and checks the options', async () => {
    const message = async (args: object) => (await several(args)).error?.message;
    expect(await message({})).toContain('exactly one of kind and kinds');
    expect(await message({ kind: 'emails', kinds: ['emails'] })).toContain('exactly one of kind and kinds');
    expect(await message({ kinds: ['emails', 'emails'] })).toContain('names a kind twice');
    expect(await message({ kinds: ['urls'], case_sensitive: true })).toContain('not for urls');
    expect(await message({ kinds: ['emails'], include_www: true })).toContain('only for urls');
    expect(await message({ kinds: ['emails'], cursor: 1 })).toContain('cursor');
    expect(await message({ kinds: ['phones'] })).toContain('emails');
  });
  it('writes the lists in one file with a line for each kind, and refuses lists that do not fit', async () => {
    const cwd = tempFolder();
    const output_path = join(cwd, 'all.txt');
    const saved = await call('extract_items', { text, kinds: ['emails', 'hashtags', 'mentions'], output_path }, { cwd, approved: true });
    expect(saved.outputs).toEqual([output_path]);
    expect(readFileSync(output_path, 'utf8')).toBe('[emails]\na@x.fr\na@x.fr\n\n[hashtags]\n#tag\n\n[mentions]\n@anna\n');
    expect(saved.untrusted_content).toBeUndefined();
    const many = Array.from({ length: 2000 }, (_, i) => `contact${i}@example.com #tag${i}`).join('\n');
    expect((await call('extract_items', { text: many, kinds: ['emails', 'hashtags'] })).error).toMatchObject({ code: 'TOO_LARGE', fix: expect.stringContaining('output_path') });
    const none = await call('extract_items', { text: 'rien', kinds: ['emails', 'urls'], output_path: join(cwd, 'none.txt') }, { cwd, approved: true });
    expect(none.outputs).toBeUndefined();
    expect(none.warnings).toEqual([expect.stringContaining('no file')]);
  });
});

describe('show_whitespace', () => {
  it('marks spaces, tabs and line breaks', async () => {
    const answer = await call('show_whitespace', { text: 'a b\t\n' });
    expect(answer.untrusted_content).toBe('a·b→↵\n');
    expect(answer.result).toMatchObject({ spaces: 1, tabs: 1, line_breaks: 1, line_breaks_lf: 1, lines_with_trailing_space: 1 });
  });
  it('shows the narrow space of French text and invisible characters', async () => {
    const answer = await call('show_whitespace', { text: 'Oui\u202f!\u00a0a\u00adb\u200bc' });
    expect(answer.untrusted_content).toBe('Oui[U+202F]!⍽a[U+00AD]b␣c');
    expect(answer.result).toMatchObject({ narrow_no_break_spaces: 1, no_break_spaces: 1, soft_hyphens: 1, zero_width: 1 });
  });
  it('keeps characters that are not to be marked', async () => {
    expect((await call('show_whitespace', { text: 'a\u200bb c', show_zero_width: false, show_spaces: false })).untrusted_content).toBe('a\u200bb c');
  });
  it('warns when the text holds the marks itself', async () => {
    expect((await call('show_whitespace', { text: 'a·b' })).warnings).toEqual([expect.stringContaining('·')]);
  });
  it.each([
    ['lines', 'une ligne de texte 🌍\t\n'.repeat(3000)],
    ['one long word', '🌍'.repeat(20_000)],
    ['line breaks only', '\n'.repeat(20_000)]
  ])('gives a long text in parts that fit together: %s', async (_name, text) => {
    let shown = '';
    for (let cursor: number | undefined = 0, calls = 0; cursor !== undefined && calls < 60; calls++) {
      const answer = await call('show_whitespace', { text, cursor });
      expect(answer.error).toBeUndefined();
      const part = answer.untrusted_content as string;
      expect(/^[\udc00-\udfff]|[\ud800-\udbff]$/.test(part)).toBe(false);
      shown += part;
      cursor = (answer.result as { next_cursor?: number }).next_cursor;
    }
    expect(shown).toBe(text.replaceAll(' ', '·').replaceAll('\t', '→').replaceAll('\n', '↵\n'));
  });
});
