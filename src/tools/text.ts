import { type Family, type Field, type Outcome, ToolError } from '../lib/operation';

const engine = () => import('../../vendor/jellykit/engines/text-analyze');

const WORDS = 'Words are cut as in the Unicode standard: "porte-monnaie" is 2 words, and "l\'été" is 1 that differs from "été". Microsoft Word can give another count.';
const SAME_WORDS = `${WORDS} Straight and curved apostrophes are taken as the same.`;

/** One spelling for each word: Word writes ’ where others write ', and an accent can be a mark of its own. No count of characters or words changes. */
const oneSpelling = (source: string) => source.normalize('NFC').replaceAll('’', "'");
const SENTENCES = 'The number of sentences is an estimate: the dot of "M. Dupont" and every line break also end one.';

const cursor: Field = { type: 'integer', minimum: 0, description: 'next_cursor of the previous answer, to read on.' };
const caseSensitive: Field = { type: 'boolean', description: 'Default false: "The" and "the" are the same.' };
const speed = (maximum: number, usual: number): Field => ({ type: 'integer', minimum: 40, maximum, description: `Words per minute, 40 to ${maximum}. Default ${usual}.` });
const speeds = { reading_wpm: speed(1000, 200), speaking_wpm: speed(600, 130) };

const PAGE_LENGTH = 14_000;

/** The entries from `start` that fit in one answer. */
function pageOf<T>(entries: T[], start: number, room = PAGE_LENGTH): { entries: T[]; next: { next_cursor?: number } } {
  if (start > 0 && start >= entries.length) throw new ToolError('INVALID_INPUT', `cursor is past the end: there are ${entries.length} entries`);
  if (start < entries.length && JSON.stringify(entries[start]).length > 18_000) {
    throw new ToolError('TOO_LARGE', `Entry ${start + 1} of ${entries.length} alone is too long for one answer`, `Read on without it with cursor ${start + 1}, and say so. extract_items can also write the whole list with output_path.`);
  }
  let end = start;
  for (let length = 0; end < entries.length; end++) {
    length += JSON.stringify(entries[end]).length + 1;
    if (length > room && end > start) break;
  }
  return { entries: entries.slice(start, end), next: end < entries.length ? { next_cursor: end } : {} };
}

const READ_ON = 'This is only a part of the list. Call again with cursor set to next_cursor for the rest.';

const speedNotes = (reading?: number, speaking?: number): string[] => {
  const usual = [...(reading === undefined ? ['200 words per minute to read'] : []), ...(speaking === undefined ? ['130 to speak'] : [])];
  return usual.length ? [`Usual speed used: ${usual.join(', ')}.`] : [];
};

const KINDS = ['emails', 'urls', 'hashtags', 'mentions'] as const;
type Kind = (typeof KINDS)[number];
const KIND_NOTES: Record<Kind, string> = {
  emails: 'An address is returned whole or left out, never shortened.',
  urls: 'Only links that start with http://, https:// or www. are found.',
  hashtags: 'Tags made of digits only, such as #123, are included. A # inside a link is not a tag.',
  mentions: 'The end of an e-mail address and an @ inside a link are not mentions.'
};

const UNITS = ['characters', 'words', 'lines', 'sentences', 'paragraphs'] as const;
type Unit = (typeof UNITS)[number];

/** "all" stands for the five units and cannot be mixed with others; a unit named twice is an error. */
function expandUnits(units: string[]): Unit[] {
  if (units.includes('all')) {
    if (units.length > 1) throw new ToolError('INVALID_INPUT', 'all stands alone in units: it already means the five units');
    return [...UNITS];
  }
  if (new Set(units).size !== units.length) throw new ToolError('INVALID_INPUT', 'units names a unit twice');
  return units as Unit[];
}

/** The answer for one unit. The same for a call with unit and for each unit of a call with units. */
async function measurer(byNewline: boolean): Promise<(unit: Unit, source: string) => Outcome> {
  const { countCharacters, countLines, countParagraphs, countSentences, countWords } = await engine();
  return (unit, source) => {
    if (unit === 'characters') {
      const count = countCharacters(source);
      return {
        result: {
          characters: count.total,
          without_spaces: count.withoutSpaces,
          letters: count.letters,
          digits: count.digits,
          punctuation: count.punctuation,
          utf8_bytes: count.bytes,
          utf16_units: count.utf16Length
        },
        assumptions: ['Characters are those that a reader sees: an emoji counts as 1, and so does a Windows line break. without_spaces also leaves out tabs and line breaks.']
      };
    }
    if (unit === 'words') {
      const count = countWords(oneSpelling(source));
      return { result: { words: count.total, different_words: count.unique, average_length: count.avgLength }, assumptions: [SAME_WORDS] };
    }
    if (unit === 'lines') {
      const count = countLines(source);
      return {
        result: {
          lines: count.total,
          non_empty: count.nonEmpty,
          empty: count.empty,
          longest_line: count.maxLength,
          average_length: count.avgLength,
          line_endings: count.lineEnding.toLowerCase(),
          trailing_newline: count.trailingNewline
        },
        assumptions: ['A line break at the very end does not start another line. Lines with only spaces count as empty.']
      };
    }
    if (unit === 'sentences') {
      const count = countSentences(source);
      return { result: { sentences: count.total, average_words: count.avgWords }, warnings: [SENTENCES] };
    }
    const count = countParagraphs(source, byNewline);
    // The second reading is only for the warning, which applies to one paragraph that holds several lines.
    const lines = byNewline || count.total !== 1 ? count.total : countParagraphs(source, true).total;
    return {
      result: { paragraphs: count.total, average_words: count.avgWords, longest_paragraph_words: count.longestParagraphWords },
      assumptions: [byNewline ? 'Every line break ends a paragraph.' : 'A blank line ends a paragraph; a single line break does not.'],
      warnings: count.total === 1 && lines > 1 ? [`The text has no blank line. With paragraph_break newline there are ${lines} paragraphs.`] : []
    };
  };
}

export const text: Family = {
  id: 'text',
  title: 'Counting and analysing text',
  operations: [
    {
      name: 'count_text',
      title: 'Count the words, characters, lines, sentences or paragraphs of a pasted text or a file',
      source: 'text',
      slow: true,
      fields: {
        unit: { type: 'string', enum: UNITS },
        units: { type: 'array', items: { type: 'string', enum: [...UNITS, 'all'] }, minItems: 1, maxItems: 5, description: 'Several units from one reading of the text, or ["all"] for the five. Instead of unit.' },
        paragraph_break: { type: 'string', enum: ['blank_line', 'newline'], description: 'Only for paragraphs: what ends one. Default blank_line.' }
      },
      required: [],
      hint: 'exactly one of unit, units',
      example: { text: "Bonjour, l'été arrive.", unit: 'words' },
      async run({ unit, units, paragraph_break }, _context, source): Promise<Outcome> {
        if ((unit === undefined) === (units === undefined)) throw new ToolError('INVALID_INPUT', 'Give exactly one of unit and units');
        const chosen: Unit[] = units === undefined ? [unit] : expandUnits(units);
        if (paragraph_break !== undefined && !chosen.includes('paragraphs')) throw new ToolError('INVALID_INPUT', 'paragraph_break is only for unit paragraphs');
        const measure = await measurer(paragraph_break === 'newline');
        if (units === undefined) return measure(unit, source);
        const parts = chosen.map((name) => [name, measure(name, source)] as const);
        return {
          result: { units: Object.fromEntries(parts.map(([name, { result }]) => [name, result])) },
          assumptions: [...new Set(parts.flatMap(([, { assumptions }]) => assumptions ?? []))],
          warnings: [...new Set(parts.flatMap(([, { warnings }]) => warnings ?? []))]
        };
      }
    },
    {
      name: 'estimate_reading_time',
      title: 'Estimate how long a text takes to read silently or to say aloud',
      source: 'text',
      slow: true,
      fields: speeds,
      required: [],
      example: { text: 'one two three four five six seven eight nine ten', reading_wpm: 60, speaking_wpm: 120 },
      async run({ reading_wpm, speaking_wpm }, _context, source): Promise<Outcome> {
        const time = (await engine()).estimateReadingTime(source, { readingWpm: reading_wpm, speakingWpm: speaking_wpm });
        return {
          result: {
            words: time.words,
            reading_time: time.readingFormatted,
            reading_seconds: time.readingSeconds,
            speaking_time: time.speakingFormatted,
            speaking_seconds: time.speakingSeconds,
            reading_wpm: time.readingWpm,
            speaking_wpm: time.speakingWpm
          },
          assumptions: [WORDS, ...speedNotes(reading_wpm, speaking_wpm), 'Times are rounded up to a whole second.']
        };
      }
    },
    {
      name: 'analyze_text',
      title: 'Analyse a text in one go: word, sentence and paragraph counts, vocabulary variety and top words',
      source: 'text',
      slow: true,
      fields: { language: { type: 'string', maxLength: 35, card: 'fr|en|..', description: 'Language tag of the text. Readability scores exist for en only.' }, ...speeds },
      required: ['language'],
      example: { text: 'The cat sat. The dog ran.', language: 'en' },
      async run({ language, reading_wpm, speaking_wpm }, _context, source): Promise<Outcome> {
        const all = (await engine()).analyzeText(oneSpelling(source), { language, readingWpm: reading_wpm, speakingWpm: speaking_wpm });
        // As the engine decides it: "eng" is English too.
        const isEnglish = new Intl.Locale(language).language === 'en';
        return {
          result: {
            characters: all.chars.total,
            words: all.words.total,
            different_words: all.words.unique,
            lexical_diversity_percent: all.lexicalDiversity,
            sentences: all.sentences.total,
            average_words_per_sentence: all.sentences.avgWords,
            paragraphs: all.paragraphs.total,
            lines: all.lines.total,
            reading_time: all.reading.readingFormatted,
            speaking_time: all.reading.speakingFormatted,
            flesch_reading_ease: all.fleschReadingEase,
            flesch_kincaid_grade: all.fleschKincaidGrade
          },
          data: {
            top_words: all.topWords.map(({ label, count, percent }) => ({ word: label, count, percent })),
            top_characters: all.topChars.map(({ label, count, percent }) => ({ character: label, count, percent }))
          },
          assumptions: [
            SAME_WORDS,
            'The lists stop at the 20 most frequent words and 15 most frequent characters. Capital letters make no difference for words.',
            'A blank line ends a paragraph. A line break at the very end does not start another line.',
            ...speedNotes(reading_wpm, speaking_wpm)
          ],
          warnings: [SENTENCES, ...(isEnglish ? [] : ['The readability scores exist for English only, so they are null.'])]
        };
      }
    },
    {
      name: 'find_duplicate_words',
      title: 'List the words that appear several times in a text, with their count and share of the total',
      source: 'text',
      slow: true,
      fields: {
        case_sensitive: caseSensitive,
        min_count: { type: 'integer', minimum: 2, description: 'Default 2.' },
        min_length: { type: 'integer', minimum: 1, description: 'Letters in the word. Default 1.' },
        ignore_english_stop_words: { type: 'boolean', description: 'Leaves out words such as the and of. English only. Default false.' },
        cursor
      },
      required: [],
      example: { text: 'the cat saw the dog and the bird' },
      async run({ case_sensitive, min_count, min_length, ignore_english_stop_words, cursor: start = 0 }, _context, source): Promise<Outcome> {
        const found = (await engine()).findDuplicateWords(oneSpelling(source), {
          caseSensitive: case_sensitive,
          minCount: min_count,
          minLength: min_length,
          ignoreStopWords: ignore_english_stop_words
        });
        const { entries, next } = pageOf(found.items, start);
        return {
          result: { total_words: found.totalWords, repeated_words: found.duplicateTypes, ...next },
          data: { items: entries.map(({ label, count, percent }) => ({ word: label, count, percent })) },
          assumptions: [
            SAME_WORDS,
            'Words repeated anywhere in the text are counted, not only words that follow each other. percent is the share of all words.',
            ...(case_sensitive ? [] : ['Capital letters make no difference.'])
          ],
          warnings: 'next_cursor' in next ? [READ_ON] : []
        };
      }
    },
    {
      name: 'find_repeated_phrases',
      title: 'Find word sequences of 2 to 10 words that recur in a text, such as stock phrases or pasted passages',
      source: 'text',
      slow: true,
      fields: {
        min_words: { type: 'integer', minimum: 2, maximum: 8, description: '2 to 8. Default 2.' },
        max_words: { type: 'integer', minimum: 2, maximum: 10, description: 'Up to 10, not below min_words. Default 4, or min_words if that is more.' },
        min_count: { type: 'integer', minimum: 2, description: 'Default 2.' },
        case_sensitive: caseSensitive,
        cross_sentence: { type: 'boolean', description: 'A phrase may go on over the end of a sentence or line. Default false.' },
        cursor
      },
      required: [],
      example: { text: 'to be or not to be', min_words: 2, max_words: 2 },
      async run({ min_words, max_words, min_count, case_sensitive, cross_sentence, cursor: start = 0 }, _context, source): Promise<Outcome> {
        const longest = max_words ?? Math.max(4, min_words ?? 2);
        if (longest < (min_words ?? 2)) throw new ToolError('INVALID_INPUT', 'max_words is below min_words');
        const found = (await engine()).findRepeatedPhrases(oneSpelling(source), { minN: min_words, maxN: longest, minCount: min_count, caseSensitive: case_sensitive, crossSentence: cross_sentence });
        const { entries, next } = pageOf(found.items, start);
        return {
          result: { repeated_phrases: found.repeatedCount, min_words: min_words ?? 2, max_words: longest, ...next },
          data: { items: entries.map(({ phrase, n, count }) => ({ phrase, words: n, count })) },
          assumptions: [
            SAME_WORDS,
            cross_sentence ? 'Phrases may go on over the end of a sentence or line.' : 'A phrase ends at . ! ? ; : and at a line break. The dot in 3.5 ends it too.',
            'The parts of a longer repeated phrase are listed as well.',
            ...(case_sensitive ? [] : ['Capital letters make no difference.'])
          ],
          warnings: 'next_cursor' in next ? [READ_ON] : []
        };
      }
    },
    {
      name: 'extract_items',
      title: 'Pull the email addresses, links, hashtags or mentions out of a text or file, and save the list if asked',
      source: 'text',
      slow: true,
      fields: {
        kind: { type: 'string', enum: KINDS },
        kinds: { type: 'array', items: { type: 'string', enum: KINDS }, minItems: 1, maxItems: 4, description: 'Several kinds from one reading of the text. Instead of kind. No cursor: use output_path for long lists.' },
        deduplicate: { type: 'boolean', description: 'Each item once, with its count. Default false.' },
        sort: { type: 'string', enum: ['appearance', 'asc', 'desc'], description: 'Default appearance.' },
        case_sensitive: { type: 'boolean', description: 'Not for urls, where capitals always matter. Default false.' },
        include_www: { type: 'boolean', description: 'Only for urls: also links without http. Default true.' },
        cursor,
        output_path: { type: 'string', card: 'new .txt', description: 'Absolute path of a new text file for the whole list, one item per line. With kinds, a line [kind] comes before the items of each kind.' }
      },
      required: [],
      hint: 'exactly one of kind, kinds',
      example: { text: 'Write to a.b@example.com or Info@Example.org, not to a.b@example.com.', kind: 'emails' },
      async run({ kind, kinds, deduplicate = false, sort, case_sensitive, include_www, cursor: start, output_path }, context, source): Promise<Outcome> {
        if ((kind === undefined) === (kinds === undefined)) throw new ToolError('INVALID_INPUT', 'Give exactly one of kind and kinds');
        const chosen: Kind[] = kinds ?? [kind];
        if (new Set(chosen).size !== chosen.length) throw new ToolError('INVALID_INPUT', 'kinds names a kind twice');
        if (case_sensitive !== undefined && chosen.every((name) => name === 'urls')) throw new ToolError('INVALID_INPUT', 'case_sensitive is not for urls: capitals in a link always matter');
        if (include_www !== undefined && !chosen.includes('urls')) throw new ToolError('INVALID_INPUT', 'include_www is only for urls');
        if (output_path !== undefined && start !== undefined) throw new ToolError('INVALID_INPUT', 'output_path writes the whole list, so leave cursor out');
        if (kinds !== undefined && start !== undefined) throw new ToolError('INVALID_INPUT', 'cursor reads the list of one kind in parts, so use kind, or leave cursor out');
        const target = output_path === undefined ? undefined : await context.checkOutput(output_path);

        const { extractEmails, extractHashtags, extractMentions, extractUrls } = await engine();
        const extractors = { emails: extractEmails, urls: extractUrls, hashtags: extractHashtags, mentions: extractMentions };
        const options = { deduplicate, sort, caseSensitive: case_sensitive };
        const found = chosen.map((name) => ({
          name,
          // capitals in a link always matter, so case_sensitive does not reach urls
          found: name === 'urls' ? extractUrls(source, { ...options, caseSensitive: undefined, includeWww: include_www }) : extractors[name](source, options)
        }));
        const noteOf = (name: Kind) => (name === 'urls' && include_www === false ? 'Only links that start with http:// or https:// are found.' : KIND_NOTES[name]);
        const isCaseFree = (name: Kind) => name !== 'urls' && !case_sensitive;
        const listOf = (one: (typeof found)[number]) => (deduplicate ? one.found.items.map((item) => ({ item, count: one.found.counts[item] })) : one.found.items);
        const anyNotices = found.some(({ found: { notices } }) => (notices ?? []).length > 0);
        const noItems = found.every(({ found: { items } }) => !items.length);
        const assumptions = [...found.map(({ name }) => noteOf(name)), ...(found.some(({ name }) => isCaseFree(name)) ? ['For unique and deduplicate, capital letters make no difference.'] : [])];
        const fileFor = (text: string) => (target === undefined || noItems ? [] : [{ path: target, bytes: new TextEncoder().encode(text) }]);
        const common = [
          ...(anyNotices ? ['Some items are uncertain or were left out. The notes in untrusted_content name them.'] : []),
          ...(target !== undefined && noItems ? ['Nothing was found, so no file was created.'] : [])
        ];

        if (kinds === undefined) {
          const one = found[0];
          const notices = one.found.notices ?? [];
          // The notes come with every part, and can take a third of an answer.
          const room = PAGE_LENGTH - JSON.stringify(notices).length;
          const { entries, next } = target === undefined ? pageOf<unknown>(listOf(one), start ?? 0, room) : { entries: undefined, next: {} };
          return {
            result: { found: one.found.totalFound, unique: one.found.uniqueCount, ...next },
            data: entries || notices.length ? { ...(entries && { items: entries }), ...(notices.length > 0 && { notes: notices }) } : undefined,
            files: fileFor(one.found.items.map((item) => `${item}\n`).join('')),
            assumptions,
            warnings: [...common, ...('next_cursor' in next ? [READ_ON] : [])]
          };
        }

        const data = Object.fromEntries(
          found.map((one) => [one.name, { ...(target === undefined && { items: listOf(one) }), ...((one.found.notices ?? []).length > 0 && { notes: one.found.notices }) }]).filter(([, part]) => Object.keys(part as object).length > 0)
        );
        if (JSON.stringify(data).length > PAGE_LENGTH) {
          throw new ToolError('TOO_LARGE', 'The lists of these kinds do not fit in one answer', 'Ask again with output_path for the whole lists, or with kind for one list that can be read in parts with cursor.');
        }
        return {
          result: { kinds: Object.fromEntries(found.map(({ name, found: { totalFound, uniqueCount } }) => [name, { found: totalFound, unique: uniqueCount }])) },
          data: Object.keys(data).length > 0 ? data : undefined,
          files: fileFor(found.filter(({ found: { items } }) => items.length).map(({ name, found: { items } }) => `[${name}]\n${items.map((item) => `${item}\n`).join('')}`).join('\n')),
          assumptions,
          warnings: common
        };
      }
    },
    {
      name: 'show_whitespace',
      title: 'Make spaces, tabs, line breaks and hidden characters in a text or file visible, and count each type',
      source: 'text',
      slow: true,
      fields: {
        show_spaces: { type: 'boolean', description: 'Each of the show_ fields is true by default; false leaves the characters unmarked.' },
        show_tabs: { type: 'boolean' },
        show_line_breaks: { type: 'boolean' },
        show_nbsp: { type: 'boolean', description: 'No-break spaces.' },
        show_zero_width: { type: 'boolean', description: 'Invisible characters.' },
        cursor
      },
      required: [],
      example: { text: 'a b\t\n' },
      async run({ show_spaces, show_tabs, show_line_breaks, show_nbsp, show_zero_width, cursor: start = 0 }, _context, source): Promise<Outcome> {
        const { rendered, stats } = (await engine()).visualizeWhitespace(source, {
          showSpaces: show_spaces,
          showTabs: show_tabs,
          showLineBreaks: show_line_breaks,
          showNbsp: show_nbsp,
          showZeroWidth: show_zero_width
        });
        if (start > 0 && start >= rendered.length) throw new ToolError('INVALID_INPUT', 'cursor is past the end of the text');
        // Escapes in the answer take room too, such as \n for a line break.
        let end = Math.min(rendered.length, start + PAGE_LENGTH);
        while (JSON.stringify(rendered.slice(start, end)).length > PAGE_LENGTH + 2_000) end = start + Math.floor((end - start) / 2);
        if (end < rendered.length) {
          const part = rendered.slice(start, end);
          const cut = part.lastIndexOf('\n') + 1 || Math.max(part.lastIndexOf('·'), part.lastIndexOf(' ')) + 1;
          if (cut > 0) end = start + cut;
          else if (/[\ud800-\udbff]$/.test(part)) end--;
        }
        const marks = [...'·→↵⍽␣'].filter((mark) => source.includes(mark));
        const next = end < rendered.length ? { next_cursor: end } : {};
        return {
          result: {
            spaces: stats.spaces,
            tabs: stats.tabs,
            line_breaks: stats.lf + stats.crlf + stats.cr,
            line_breaks_lf: stats.lf,
            line_breaks_crlf: stats.crlf,
            line_breaks_cr: stats.cr,
            no_break_spaces: stats.nbsp,
            narrow_no_break_spaces: stats.narrowNbsp,
            other_spaces: stats.otherSpaces,
            zero_width: stats.zeroWidth,
            soft_hyphens: stats.softHyphens,
            direction_marks: stats.directionMarks,
            lines_with_trailing_space: stats.trailingWhitespaceLines,
            ...next
          },
          content: rendered.slice(start, end),
          assumptions: [
            '· is a space, → a tab, ↵ a line break, ⍽ a no-break space, ␣ a zero-width character. Others are shown as [U+202F].',
            'The counts are for the whole text.'
          ],
          warnings: [
            ...(marks.length ? [`The text itself holds ${marks.join(' ')}, which look like the marks.`] : []),
            ...('next_cursor' in next ? ['This is only a part of the text. Call again with cursor set to next_cursor for the rest.'] : [])
          ]
        };
      }
    }
  ]
};
