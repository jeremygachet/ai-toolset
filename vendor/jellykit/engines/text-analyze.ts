export interface CharacterStats {
  total: number;
  withoutSpaces: number;
  utf16Length: number;
  bytes: number;
  letters: number;
  digits: number;
  punctuation: number;
  whitespace: number;
  nonAscii: number;
}

export interface WordStats {
  total: number;
  unique: number;
  avgLength: number;
  longestWord: string;
  longestLength: number;
  singleCharWords: number;
}

export interface SentenceStats {
  total: number;
  avgWords: number;
  avgChars: number;
  shortestWords: number;
  longestWords: number;
}

export interface ParagraphStats {
  total: number;
  avgWords: number;
  avgSentences: number;
  avgChars: number;
  longestParagraphWords: number;
}

export interface LineStats {
  total: number;
  nonEmpty: number;
  empty: number;
  whitespaceOnly: number;
  maxLength: number;
  avgLength: number;
  lineEnding: 'LF' | 'CRLF' | 'CR' | 'Mixed' | 'None';
  /** True when the text ends with a line break. It ends the last line and starts no new one. */
  trailingNewline: boolean;
}

export interface ReadingTimeOptions {
  readingWpm?: number;
  speakingWpm?: number;
}

export interface TextAnalysisOptions extends ReadingTimeOptions {
  /** Language tag such as "en" or "fr". Readability scores exist for English only. */
  language?: string;
}

export interface ReadingTimeStats {
  words: number;
  characters: number;
  readingWpm: number;
  speakingWpm: number;
  readingSeconds: number;
  speakingSeconds: number;
  readingFormatted: string;
  speakingFormatted: string;
  presets: {
    reading: Array<{ label: string; wpm: number; formatted: string }>;
    speaking: Array<{ label: string; wpm: number; formatted: string }>;
  };
}

export interface FrequencyEntry {
  label: string;
  count: number;
  percent: number;
}

export interface TextAnalysisResult {
  chars: CharacterStats;
  words: WordStats;
  sentences: SentenceStats;
  paragraphs: ParagraphStats;
  lines: LineStats;
  reading: ReadingTimeStats;
  lexicalDiversity: number;
  /** Null unless the language option is English and the text has words. */
  fleschReadingEase: number | null;
  fleschKincaidGrade: number | null;
  topWords: FrequencyEntry[];
  topChars: FrequencyEntry[];
}

export interface DuplicateWordOptions {
  caseSensitive?: boolean;
  minCount?: number;
  minLength?: number;
  ignoreStopWords?: boolean;
}

export interface DuplicateWordResult {
  totalWords: number;
  uniqueWords: number;
  duplicateTypes: number;
  duplicateOccurrences: number;
  items: FrequencyEntry[];
}

export interface RepeatedPhraseOptions {
  minN?: number;
  maxN?: number;
  minCount?: number;
  caseSensitive?: boolean;
  crossSentence?: boolean;
}

export interface RepeatedPhraseEntry {
  phrase: string;
  n: number;
  count: number;
  percent: number;
}

export interface RepeatedPhraseResult {
  totalCandidates: number;
  repeatedCount: number;
  items: RepeatedPhraseEntry[];
}

export interface WhitespaceOptions {
  showSpaces?: boolean;
  showTabs?: boolean;
  showLineBreaks?: boolean;
  showNbsp?: boolean;
  showZeroWidth?: boolean;
}

export type WhitespaceTokenKind =
  | 'text' | 'space' | 'tab' | 'lf' | 'crlf' | 'cr' | 'nbsp' | 'zw'
  | 'narrow-nbsp' | 'other-space' | 'soft-hyphen' | 'direction-mark';

export interface WhitespaceToken {
  kind: WhitespaceTokenKind;
  raw: string;
  display: string;
}

export interface WhitespaceStats {
  spaces: number;
  tabs: number;
  lf: number;
  crlf: number;
  cr: number;
  nbsp: number;
  zeroWidth: number;
  /** U+202F, common before French punctuation. */
  narrowNbsp: number;
  /** Any other Unicode space, such as the thin space U+2009. */
  otherSpaces: number;
  /** U+00AD. Not part of totalWhitespace, because it stands for a hyphen. */
  softHyphens: number;
  /** Invisible marks for left-to-right and right-to-left text. Not part of totalWhitespace. */
  directionMarks: number;
  trailingWhitespaceLines: number;
  totalWhitespace: number;
}

export interface WhitespaceVisualization {
  rendered: string;
  tokens: WhitespaceToken[];
  stats: WhitespaceStats;
}

export interface ExtractOptions {
  deduplicate?: boolean;
  sort?: 'appearance' | 'asc' | 'desc';
  caseSensitive?: boolean;
}

export interface ExtractResult {
  totalFound: number;
  uniqueCount: number;
  items: string[];
  counts: Record<string, number>;
  /** Uncertain items and items left out, for the caller to pass on. Set by every extractor. */
  notices?: string[];
}

export interface NumberExtractOptions extends ExtractOptions {
  includeDecimals?: boolean;
  includeNegatives?: boolean;
}

export interface NumberExtractResult extends ExtractResult {
  numericValues: number[];
  sum: number;
  min: number | null;
  max: number | null;
  average: number | null;
}

export interface UrlExtractOptions extends ExtractOptions {
  includeWww?: boolean;
}

type SegmenterLike = {
  segment(input: string): Iterable<{ segment: string; isWordLike?: boolean }>;
};

// Every count depends on it, and a simpler fallback would silently give other numbers.
if (typeof Intl.Segmenter !== 'function') {
  throw new Error('Text counting needs Intl.Segmenter. Use Node.js 24 or later with full ICU data.');
}

const segmenterCache = new Map<string, SegmenterLike>();

function getSegmenter(granularity: 'grapheme' | 'word' | 'sentence', locale = 'en'): SegmenterLike {
  const key = `${granularity}:${locale}`;
  let instance = segmenterCache.get(key);
  if (!instance) {
    instance = new Intl.Segmenter(locale, { granularity });
    segmenterCache.set(key, instance);
  }
  return instance;
}

/** A leading byte order mark is a file signature, not text. */
function withoutBom(text: string): string {
  return text.startsWith('\uFEFF') ? text.slice(1) : text;
}

export function segmentGraphemes(text: string): string[] {
  if (!text) return [];
  const out: string[] = [];
  for (const part of getSegmenter('grapheme').segment(text)) {
    out.push(part.segment);
  }
  return out;
}

export function countGraphemes(text: string): number {
  if (!text) return 0;
  let count = 0;
  for (const _part of getSegmenter('grapheme').segment(text)) {
    count++;
  }
  return count;
}

export function extractWordTokens(text: string, locale = 'en'): string[] {
  if (!text) return [];
  const words: string[] = [];
  for (const part of getSegmenter('word', locale).segment(text)) {
    if (part.isWordLike) {
      words.push(part.segment);
    }
  }
  return words;
}

export function extractSentences(text: string, locale = 'en'): string[] {
  if (!text.trim()) return [];
  const sentences: string[] = [];
  for (const part of getSegmenter('sentence', locale).segment(text)) {
    const trimmed = part.segment.trim();
    if (trimmed.length > 0) {
      sentences.push(trimmed);
    }
  }
  return sentences;
}

const textEncoder = new TextEncoder();

// A fixed language, so that ties come out in the same order on every machine.
const compareText = new Intl.Collator('en').compare;

function assertWholeInRange(label: string, value: number, min: number, max = Number.MAX_SAFE_INTEGER): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    const range = max === Number.MAX_SAFE_INTEGER ? `of at least ${min}` : `from ${min} to ${max}`;
    throw new Error(`The ${label} must be a whole number ${range}.`);
  }
}

/** Rounds half up. toFixed rounds 1.15 down, because it is stored as slightly less. */
function roundedRatio(sum: number, count: number, digits: number): number {
  const scale = 10 ** digits;
  return Math.round((sum * scale) / count) / scale;
}

export function countCharacters(text: string): CharacterStats {
  text = withoutBom(text);
  const graphemes = segmentGraphemes(text);
  let whitespace = 0;
  let letters = 0;
  let digits = 0;
  let punctuation = 0;
  let nonAscii = 0;

  for (const g of graphemes) {
    if (/^\s+$/u.test(g)) {
      whitespace++;
    } else if (/^\p{L}/u.test(g)) {
      letters++;
    } else if (/^\p{N}/u.test(g)) {
      digits++;
    } else if (/^\p{P}/u.test(g)) {
      punctuation++;
    }
    // The whole character, because an ASCII letter can carry a combining mark.
    if (/[^\u0000-\u007F]/.test(g)) {
      nonAscii++;
    }
  }

  return {
    total: graphemes.length,
    withoutSpaces: graphemes.length - whitespace,
    utf16Length: text.length,
    bytes: textEncoder.encode(text).length,
    letters,
    digits,
    punctuation,
    whitespace,
    nonAscii
  };
}

export function countWords(text: string): WordStats {
  const tokens = extractWordTokens(text);
  if (tokens.length === 0) {
    return {
      total: 0,
      unique: 0,
      avgLength: 0,
      longestWord: '',
      longestLength: 0,
      singleCharWords: 0
    };
  }

  const uniqueSet = new Set<string>();
  let totalLen = 0;
  let longestWord = '';
  let longestLength = 0;
  let singleCharWords = 0;

  for (const token of tokens) {
    uniqueSet.add(token.toLowerCase());
    const len = countGraphemes(token);
    totalLen += len;
    if (len === 1) singleCharWords++;
    if (len > longestLength) {
      longestLength = len;
      longestWord = token;
    }
  }

  return {
    total: tokens.length,
    unique: uniqueSet.size,
    avgLength: roundedRatio(totalLen, tokens.length, 2),
    longestWord,
    longestLength,
    singleCharWords
  };
}

export function countSentences(text: string): SentenceStats {
  const sentences = extractSentences(text);
  if (sentences.length === 0) {
    return {
      total: 0,
      avgWords: 0,
      avgChars: 0,
      shortestWords: 0,
      longestWords: 0
    };
  }

  let wordSum = 0;
  let charSum = 0;
  let shortestWords = Infinity;
  let longestWords = 0;

  for (const s of sentences) {
    const wc = extractWordTokens(s).length;
    const cc = countGraphemes(s);
    wordSum += wc;
    charSum += cc;
    if (wc < shortestWords) shortestWords = wc;
    if (wc > longestWords) longestWords = wc;
  }

  return {
    total: sentences.length,
    avgWords: roundedRatio(wordSum, sentences.length, 1),
    avgChars: roundedRatio(charSum, sentences.length, 1),
    shortestWords: shortestWords === Infinity ? 0 : shortestWords,
    longestWords
  };
}

export function splitParagraphs(text: string, singleNewline = false): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const sep = singleNewline ? /[\r\n]+/ : /(?:(?:\r\n|\r(?!\n)|\n)[^\S\r\n]*){2,}/;
  return trimmed
    .split(sep)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function countParagraphs(text: string, singleNewline = false): ParagraphStats {
  const paragraphs = splitParagraphs(text, singleNewline);
  if (paragraphs.length === 0) {
    return {
      total: 0,
      avgWords: 0,
      avgSentences: 0,
      avgChars: 0,
      longestParagraphWords: 0
    };
  }

  let wordSum = 0;
  let sentenceSum = 0;
  let charSum = 0;
  let longestParagraphWords = 0;

  for (const p of paragraphs) {
    const wc = extractWordTokens(p).length;
    const sc = extractSentences(p).length;
    const cc = countGraphemes(p);
    wordSum += wc;
    sentenceSum += sc;
    charSum += cc;
    if (wc > longestParagraphWords) longestParagraphWords = wc;
  }

  return {
    total: paragraphs.length,
    avgWords: roundedRatio(wordSum, paragraphs.length, 1),
    avgSentences: roundedRatio(sentenceSum, paragraphs.length, 1),
    avgChars: roundedRatio(charSum, paragraphs.length, 1),
    longestParagraphWords
  };
}

export function countLines(text: string): LineStats {
  text = withoutBom(text);
  if (text.length === 0) {
    return {
      total: 0,
      nonEmpty: 0,
      empty: 0,
      whitespaceOnly: 0,
      maxLength: 0,
      avgLength: 0,
      lineEnding: 'None',
      trailingNewline: false
    };
  }

  const hasCrlf = /\r\n/.test(text);
  const withoutCrlf = text.replace(/\r\n/g, '');
  const hasLf = /\n/.test(withoutCrlf);
  const hasCr = /\r/.test(withoutCrlf);

  const endingFlags = [hasCrlf, hasLf, hasCr].filter(Boolean).length;
  let lineEnding: LineStats['lineEnding'] = 'None';
  if (endingFlags > 1) lineEnding = 'Mixed';
  else if (hasCrlf) lineEnding = 'CRLF';
  else if (hasLf) lineEnding = 'LF';
  else if (hasCr) lineEnding = 'CR';

  const lines = text.split(/\r\n|\r|\n/);
  const trailingNewline = lines[lines.length - 1] === '';
  if (trailingNewline) lines.pop();
  let nonEmpty = 0;
  let empty = 0;
  let whitespaceOnly = 0;
  let maxLength = 0;
  let sumLength = 0;

  for (const line of lines) {
    const len = countGraphemes(line);
    sumLength += len;
    if (len > maxLength) maxLength = len;
    if (line.length === 0) {
      empty++;
    } else if (line.trim().length === 0) {
      empty++;
      whitespaceOnly++;
    } else {
      nonEmpty++;
    }
  }

  return {
    total: lines.length,
    nonEmpty,
    empty,
    whitespaceOnly,
    maxLength,
    avgLength: roundedRatio(sumLength, lines.length, 1),
    lineEnding,
    trailingNewline
  };
}

export function formatDurationSeconds(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0 sec';
  const rounded = Math.ceil(totalSeconds);
  if (rounded < 60) return `${rounded} sec`;
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  if (secs === 0) return `${mins} min`;
  return `${mins} min ${secs} sec`;
}

function checkSpeed(label: string, wpm: number, max: number): number {
  if (!Number.isInteger(wpm) || wpm < 40 || wpm > max) {
    throw new Error(`The ${label} speed must be a whole number from 40 to ${max} words per minute.`);
  }
  return wpm;
}

/** Multiplies before dividing: words / wpm * 60 can land just above a whole second. */
function secondsAtSpeed(words: number, wpm: number): number {
  return Math.ceil((words * 60) / wpm);
}

export function estimateReadingTime(text: string, options: ReadingTimeOptions = {}): ReadingTimeStats {
  text = withoutBom(text);
  const readingWpm = checkSpeed('reading', options.readingWpm ?? 200, 1000);
  const speakingWpm = checkSpeed('speaking', options.speakingWpm ?? 130, 600);

  const words = extractWordTokens(text).length;
  const characters = countGraphemes(text);

  const readingSeconds = secondsAtSpeed(words, readingWpm);
  const speakingSeconds = secondsAtSpeed(words, speakingWpm);

  return {
    words,
    characters,
    readingWpm,
    speakingWpm,
    readingSeconds,
    speakingSeconds,
    readingFormatted: formatDurationSeconds(readingSeconds),
    speakingFormatted: formatDurationSeconds(speakingSeconds),
    presets: {
      reading: [
        { label: 'Slow', wpm: 150, formatted: formatDurationSeconds(secondsAtSpeed(words, 150)) },
        { label: 'Average', wpm: 200, formatted: formatDurationSeconds(secondsAtSpeed(words, 200)) },
        { label: 'Fast', wpm: 260, formatted: formatDurationSeconds(secondsAtSpeed(words, 260)) }
      ],
      speaking: [
        { label: 'Slow', wpm: 110, formatted: formatDurationSeconds(secondsAtSpeed(words, 110)) },
        { label: 'Average', wpm: 130, formatted: formatDurationSeconds(secondsAtSpeed(words, 130)) },
        { label: 'Fast', wpm: 160, formatted: formatDurationSeconds(secondsAtSpeed(words, 160)) }
      ]
    }
  };
}

export function estimateSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return 1;
  if (clean.length <= 3) return 1;
  const stripped = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const groups = stripped.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

function isEnglish(language: string | undefined): boolean {
  if (language === undefined) return false;
  try {
    // Intl.Locale takes any word of 5 to 8 letters for a language, "english" included.
    if (/^[a-z]{2,3}(?:-|$)/i.test(language)) return new Intl.Locale(language).language === 'en';
  } catch {
    // The error below.
  }
  throw new Error(`"${language}" is not a language tag. Use one such as "en" or "fr".`);
}

export function analyzeText(text: string, options: TextAnalysisOptions = {}): TextAnalysisResult {
  const english = isEnglish(options.language);
  const chars = countCharacters(text);
  const words = countWords(text);
  const sentences = countSentences(text);
  const paragraphs = countParagraphs(text);
  const lines = countLines(text);
  const reading = estimateReadingTime(text, options);

  const tokens = extractWordTokens(text);
  const wordFreq = new Map<string, number>();
  let totalSyllables = 0;

  for (const tok of tokens) {
    const lower = tok.toLowerCase();
    wordFreq.set(lower, (wordFreq.get(lower) ?? 0) + 1);
    totalSyllables += estimateSyllables(tok);
  }

  const topWords: FrequencyEntry[] = Array.from(wordFreq.entries())
    .sort((a, b) => b[1] - a[1] || compareText(a[0], b[0]))
    .slice(0, 20)
    .map(([label, count]) => ({
      label,
      count,
      percent: words.total > 0 ? roundedRatio(count * 100, words.total, 1) : 0
    }));

  const charFreq = new Map<string, number>();
  let nonWsChars = 0;
  for (const g of segmentGraphemes(text)) {
    if (/^\s+$/u.test(g)) continue;
    nonWsChars++;
    charFreq.set(g, (charFreq.get(g) ?? 0) + 1);
  }

  const topChars: FrequencyEntry[] = Array.from(charFreq.entries())
    .sort((a, b) => b[1] - a[1] || compareText(a[0], b[0]))
    .slice(0, 15)
    .map(([label, count]) => ({
      label,
      count,
      percent: nonWsChars > 0 ? roundedRatio(count * 100, nonWsChars, 1) : 0
    }));

  const lexicalDiversity =
    words.total > 0 ? roundedRatio(words.unique * 100, words.total, 1) : 0;

  let fleschReadingEase: number | null = null;
  let fleschKincaidGrade: number | null = null;
  if (english && words.total > 0 && sentences.total > 0) {
    const asl = words.total / sentences.total;
    const asw = totalSyllables / words.total;
    fleschReadingEase = Number((206.835 - 1.015 * asl - 84.6 * asw).toFixed(1));
    fleschKincaidGrade = Number((0.39 * asl + 11.8 * asw - 15.59).toFixed(1));
  }

  return {
    chars,
    words,
    sentences,
    paragraphs,
    lines,
    reading,
    lexicalDiversity,
    fleschReadingEase,
    fleschKincaidGrade,
    topWords,
    topChars
  };
}

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'but', 'by', 'can', 'could',
  'did', 'do', 'does', 'for', 'from', 'had', 'has', 'have', 'he', 'her', 'his',
  'i', 'in', 'into', 'is', 'it', 'its', 'me', 'my', 'not', 'of', 'on', 'or',
  'our', 'she', 'so', 'that', 'the', 'their', 'them', 'there', 'they', 'this',
  'to', 'us', 'was', 'we', 'were', 'what', 'when', 'where', 'which', 'who',
  'will', 'with', 'would', 'you', 'your'
]);

export function findDuplicateWords(
  text: string,
  options: DuplicateWordOptions = {}
): DuplicateWordResult {
  const caseSensitive = options.caseSensitive ?? false;
  const minCount = options.minCount ?? 2;
  const minLength = options.minLength ?? 1;
  assertWholeInRange('minimum count', minCount, 2);
  assertWholeInRange('minimum length', minLength, 1);
  const ignoreStopWords = options.ignoreStopWords ?? false;

  const tokens = extractWordTokens(text);
  const counts = new Map<string, number>();

  for (const raw of tokens) {
    const normalized = caseSensitive ? raw : raw.toLowerCase();
    if (countGraphemes(normalized) < minLength) continue;
    if (ignoreStopWords && STOP_WORDS.has(normalized.toLowerCase())) continue;
    counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
  }

  const items: FrequencyEntry[] = Array.from(counts.entries())
    .filter(([, c]) => c >= minCount)
    .sort((a, b) => b[1] - a[1] || compareText(a[0], b[0]))
    .map(([label, count]) => ({
      label,
      count,
      percent: tokens.length > 0 ? roundedRatio(count * 100, tokens.length, 1) : 0
    }));

  const duplicateOccurrences = items.reduce((sum, item) => sum + item.count, 0);

  return {
    totalWords: tokens.length,
    uniqueWords: counts.size,
    duplicateTypes: items.length,
    duplicateOccurrences,
    items
  };
}

/** Every phrase is kept in memory until the end, so the number of phrases is limited. */
const MAX_PHRASES = 1_000_000;

export function findRepeatedPhrases(
  text: string,
  options: RepeatedPhraseOptions = {}
): RepeatedPhraseResult {
  const minN = options.minN ?? 2;
  assertWholeInRange('minimum words per phrase', minN, 2, 8);
  const maxN = options.maxN ?? Math.max(4, minN);
  assertWholeInRange('maximum words per phrase', maxN, minN, 10);
  const minCount = options.minCount ?? 2;
  assertWholeInRange('minimum count', minCount, 2);
  const caseSensitive = options.caseSensitive ?? false;
  const crossSentence = options.crossSentence ?? false;

  const clauses = crossSentence ? [text] : text.split(/[.!?;:\r\n]+/);
  const phraseCounts = new Map<string, { n: number; count: number }>();
  let totalCandidates = 0;

  for (const clause of clauses) {
    const rawWords = extractWordTokens(clause);
    if (rawWords.length < minN) continue;
    const words = caseSensitive ? rawWords : rawWords.map((w) => w.toLowerCase());

    for (let n = minN; n <= maxN; n++) {
      if (words.length < n) continue;
      for (let i = 0; i <= words.length - n; i++) {
        totalCandidates++;
        if (totalCandidates > MAX_PHRASES) {
          throw new Error(
            `The text is too long: it has more than ${MAX_PHRASES} phrases. Split it, or set a smaller range of words per phrase.`
          );
        }
        const phrase = words.slice(i, i + n).join(' ');
        const existing = phraseCounts.get(phrase);
        if (existing) {
          existing.count++;
        } else {
          phraseCounts.set(phrase, { n, count: 1 });
        }
      }
    }
  }

  const items: RepeatedPhraseEntry[] = Array.from(phraseCounts.entries())
    .filter(([, meta]) => meta.count >= minCount)
    .sort((a, b) => b[1].count - a[1].count || b[1].n - a[1].n || compareText(a[0], b[0]))
    .map(([phrase, meta]) => ({
      phrase,
      n: meta.n,
      count: meta.count,
      percent: totalCandidates > 0 ? roundedRatio(meta.count * 100, totalCandidates, 2) : 0
    }));

  return {
    totalCandidates,
    repeatedCount: items.length,
    items
  };
}

const ZERO_WIDTH_RE = /^[\u200B\u200C\u200D\u2060\uFEFF]$/;
const DIRECTION_MARK_RE = /^[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]$/;
const OTHER_SPACE_RE = /^[\u000B\u000C\u0085\u1680\u2000-\u200A\u2028\u2029\u205F\u3000]$/;

function codePointLabel(ch: string): string {
  return `[U+${ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}]`;
}

export function visualizeWhitespace(
  text: string,
  options: WhitespaceOptions = {}
): WhitespaceVisualization {
  const showSpaces = options.showSpaces ?? true;
  const showTabs = options.showTabs ?? true;
  const showLineBreaks = options.showLineBreaks ?? true;
  const showNbsp = options.showNbsp ?? true;
  const showZeroWidth = options.showZeroWidth ?? true;

  const tokens: WhitespaceToken[] = [];
  const stats: WhitespaceStats = {
    spaces: 0,
    tabs: 0,
    lf: 0,
    crlf: 0,
    cr: 0,
    nbsp: 0,
    zeroWidth: 0,
    narrowNbsp: 0,
    otherSpaces: 0,
    softHyphens: 0,
    directionMarks: 0,
    trailingWhitespaceLines: 0,
    totalWhitespace: 0
  };

  if (text.length > 0) {
    for (const line of text.split(/\r\n|\r|\n/)) {
      if (/(?:[^\S\uFEFF]|\u0085)$/.test(line)) {
        stats.trailingWhitespaceLines++;
      }
    }
  }

  let textBuffer = '';
  const flushText = () => {
    if (textBuffer.length > 0) {
      tokens.push({ kind: 'text', raw: textBuffer, display: textBuffer });
      textBuffer = '';
    }
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\r' && text[i + 1] === '\n') {
      flushText();
      stats.crlf++;
      stats.totalWhitespace++;
      tokens.push({ kind: 'crlf', raw: '\r\n', display: showLineBreaks ? '↵\n' : '\r\n' });
      i++;
    } else if (ch === '\n') {
      flushText();
      stats.lf++;
      stats.totalWhitespace++;
      tokens.push({ kind: 'lf', raw: '\n', display: showLineBreaks ? '↵\n' : '\n' });
    } else if (ch === '\r') {
      flushText();
      stats.cr++;
      stats.totalWhitespace++;
      tokens.push({ kind: 'cr', raw: '\r', display: showLineBreaks ? '↵\n' : '\r' });
    } else if (ch === ' ') {
      flushText();
      stats.spaces++;
      stats.totalWhitespace++;
      tokens.push({ kind: 'space', raw: ' ', display: showSpaces ? '·' : ' ' });
    } else if (ch === '\t') {
      flushText();
      stats.tabs++;
      stats.totalWhitespace++;
      tokens.push({ kind: 'tab', raw: '\t', display: showTabs ? '→' : '\t' });
    } else if (ch === '\u00A0') {
      flushText();
      stats.nbsp++;
      stats.totalWhitespace++;
      tokens.push({ kind: 'nbsp', raw: '\u00A0', display: showNbsp ? '⍽' : '\u00A0' });
    } else if (ch === '\u202F') {
      flushText();
      stats.narrowNbsp++;
      stats.totalWhitespace++;
      tokens.push({ kind: 'narrow-nbsp', raw: ch, display: showNbsp ? codePointLabel(ch) : ch });
    } else if (OTHER_SPACE_RE.test(ch)) {
      flushText();
      stats.otherSpaces++;
      stats.totalWhitespace++;
      tokens.push({ kind: 'other-space', raw: ch, display: showSpaces ? codePointLabel(ch) : ch });
    } else if (ch === '\u00AD') {
      flushText();
      stats.softHyphens++;
      tokens.push({ kind: 'soft-hyphen', raw: ch, display: showZeroWidth ? codePointLabel(ch) : ch });
    } else if (DIRECTION_MARK_RE.test(ch)) {
      flushText();
      stats.directionMarks++;
      tokens.push({ kind: 'direction-mark', raw: ch, display: showZeroWidth ? codePointLabel(ch) : ch });
    } else if (ZERO_WIDTH_RE.test(ch)) {
      flushText();
      stats.zeroWidth++;
      stats.totalWhitespace++;
      tokens.push({ kind: 'zw', raw: ch, display: showZeroWidth ? '␣' : ch });
    } else {
      textBuffer += ch;
    }
  }
  flushText();

  const rendered = tokens.map((t) => t.display).join('');
  return { rendered, tokens, stats };
}

function finalizeExtracted(rawMatches: string[], options: ExtractOptions = {}): ExtractResult {
  const deduplicate = options.deduplicate ?? true;
  const sort = options.sort ?? 'appearance';
  const caseSensitive = options.caseSensitive ?? false;
  if (!['appearance', 'asc', 'desc'].includes(sort)) {
    throw new Error(`The sort order must be "appearance", "asc" or "desc", not "${sort}".`);
  }

  const counts: Record<string, number> = {};
  const firstSeen = new Map<string, string>();
  const ordered: string[] = [];

  for (const item of rawMatches) {
    const key = caseSensitive ? item : item.toLowerCase();
    const known = firstSeen.get(key);
    if (known === undefined) firstSeen.set(key, item);
    if (known === undefined || !deduplicate) ordered.push(item);
    // Merged entries are counted together, under the spelling that is returned.
    const label = deduplicate ? (known ?? item) : item;
    counts[label] = (counts[label] ?? 0) + 1;
  }

  let items = ordered;
  if (sort === 'asc') {
    items = [...ordered].sort(compareText);
  } else if (sort === 'desc') {
    items = [...ordered].sort((a, b) => compareText(b, a));
  }

  return {
    totalFound: rawMatches.length,
    uniqueCount: firstSeen.size,
    items,
    counts
  };
}

/** Opening mark of each closing one. The quotes " ' ` open and close with the same character. */
const CLOSING_TO_OPENING: Record<string, string> = {
  ')': '(', ']': '[', '}': '{', '»': '«', '›': '‹', '”': '“', '）': '（', '】': '【', '」': '「', '』': '『', '》': '《',
  '>': '<', '’': '‘', '"': '"', "'": "'", '`': '`'
};
const OPENING_MARKS = new Set('([{«‹“（【「『《');

/**
 * Letters that can belong to one word with ASCII letters, or look like them, with accents and digits.
 * Text in other scripts, such as Chinese or Thai, may touch an address or a mention without a space.
 */
const WORD_CHARS = String.raw`\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\u0300-\u036f0-9`;
/** The zero-width space U+200B is not one of them: it separates words. */
const INVISIBLE = String.raw`\u00ad\u200c\u200d\u2060`;
/** Hyphens that Word and PDF files use in place of "-". */
const HYPHENS = String.raw`\u2010\u2011`;
/** These separate an address from a word, but they may also have replaced a "-" or been put inside it. */
const JOINERS = String.raw`\u200b\u2012-\u2015\u2212\ufe63\uff0d`;
/** A letter, mark, digit or underscore in any script, but not the marks that make an emoji of #, 1 or ❤. */
const ANY_WORD_CHAR = String.raw`(?![\ufe0e\ufe0f\u20e3])[\p{L}\p{M}\p{N}_]`;
/** A letter of a script that may touch an address, such as Chinese. */
const OTHER_LETTER = String.raw`(?![${WORD_CHARS}])[\p{L}\p{M}]`;

const ENTITIES: Record<string, string> = {
  lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', laquo: '«', raquo: '»', hellip: '…', oelig: 'œ', OElig: 'Œ'
};
/** The second part of names such as &eacute;, as a combining mark. */
const ACCENTS: Record<string, string> = { grave: '\u0300', acute: '\u0301', circ: '\u0302', tilde: '\u0303', uml: '\u0308', ring: '\u030a', cedil: '\u0327' };

/** HTML entities by name or number. &amp; and its numbers stay as written, as names that are not listed do. */
function decodeEntity(found: string, name: string): string {
  if (!name.startsWith('#')) return ENTITIES[name] ?? (ACCENTS[name.slice(1)] ? (name[0] + ACCENTS[name.slice(1)]).normalize('NFC') : found);
  const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1));
  return code === 38 || !(code <= 0x10ffff) || /[^\P{C}\p{Cf}\s]/u.test(String.fromCodePoint(code)) ? found : String.fromCodePoint(code);
}

/** Backslashes in front of a letter that is no JSON escape, such as \U or \D. They belong to a Windows path. */
const PATH_RE = /(?<!\\)(\\+)(?:[ac-eg-mo-qsvwyzA-Z]|x(?![0-9a-fA-F]{2})|u(?![0-9a-fA-F]{4}|\{))/g;
/** What stands directly before a \u code, if it has the form of a name or path. */
const NAME_BEFORE_RE = /(?<=([\p{L}\p{M}\p{N}_.%~$:\\-]{0,300}))/uy;
/** Characters that programs do not write as an escape, or hardly ever. CORP\u123456 is an account name. */
const NOT_ESCAPED_RE = /[0-9A-Za-z\0-\x08\x0e-\x1f\u1000-\u1dff\u2023-\u2025\p{Cn}\p{Co}]/u;
const OTHER_LETTER_RE = new RegExp(OTHER_LETTER, 'u');

interface PreparedText {
  text: string;
  /**
   * Whether the item at this index starts at or directly behind a \u code that has two readings: \u2019001 is ’001 or
   * the name u2019001. "digits" when a number would differ, "letters" when only a name would.
   */
  doubtAt: (start: number) => 'digits' | 'letters' | undefined;
  /** Codes of four digits that were decoded but may be a name such as u1234. */
  codes: string[];
}

/** A run of zero-width spaces and direction marks becomes one U+200B. */
function joinInvisible(text: string): string {
  return text.replace(/\ufeff/g, '\u2060').replace(/[\u061c\u180e\u200b\u200e\u200f\u202a-\u202e\u2061-\u206f]+/g, '\u200b');
}

/**
 * The one step that every extractor reads its text through.
 * - JSON escapes \u0026 and \/ are decoded, also when a JSON file is itself a string in JSON, but not in a path or
 *   account name such as CORP\u123456. \n, \r and \t stay, because C:\new has the same form.
 * - HTML entities of brackets, quotes, spaces and accented letters are decoded, and every entity written as a number.
 * - A run of zero-width spaces and direction marks becomes one U+200B. None stays inside the start of an item.
 */
function prepareText(source: string): PreparedText {
  const doubts = new Map<string, 'digits' | 'letters'>();
  const codes: string[] = [];
  // The quotation marks that are open on this line, each as the number of backslashes before it: \" inside "…" is 1.
  let quotes: number[] = [];
  // Whether a path started earlier on this line or in this quoted string, and whether all of it can be JSON.
  let hasPath = false;
  let isJson = true;
  const decoded = source.replace(/[^\s"<>]+|["\n]/g, (run, start: number) => {
    if (run === '\n' || run === '"') {
      hasPath = false;
      isJson = true;
    }
    if (run === '\n') quotes = [];
    if (run === '"') {
      let slashes = 0;
      while (source[start - 1 - slashes] === '\\') slashes++;
      const closes = quotes.findLastIndex((n) => slashes % (2 * n + 2) === n);
      if (closes < 0) quotes.push(slashes);
      else quotes.length = closes;
    }
    if (!run.includes('\\')) return run;
    // JSON escapes every slash or none. Behind https:\/\/, as in s/https:\/\/a.fr/b/, a bare slash separates.
    const separates = /:\\+\/\\+\//.test(run);
    // In a JSON string an escape has an odd number of backslashes and a path an even one, or multiples when nested.
    const path = Array.from(run.matchAll(PATH_RE));
    isJson &&= path.every((m) => quotes.some((n) => m[1].length % (2 * n + 2) === 0));
    const linkAt = run.search(/https?:|www\./i);
    let decodedEnd = -1;
    const result = run.replace(/(?<!\\)(?:(\\+)u([0-9a-fA-F]{4})|\\+\/|(?<!:\/?)\/)/g, (found, slashes: string, hex: string | undefined, at: number) => {
      if (!hex) return separates && found === '/' ? '\\/' : '/';
      const ch = String.fromCharCode(parseInt(hex, 16));
      const next = run[at + found.length] ?? '';
      const hasDigits = /^\d{5}$/.test(hex + next);
      const isRare = NOT_ESCAPED_RE.test(ch);
      const isOtherLetter = OTHER_LETTER_RE.test(ch);
      const isEscape = isJson && quotes.some((n) => slashes.length % (2 * n + 2) === n + 1);
      const isEscapedSlash = quotes.length > 0 && slashes.length % (2 * quotes[quotes.length - 1] + 2) === 0;
      const isInPath = path[0]?.index < at;
      const isBehindPath = isInPath || (hasPath && at > 0);
      NAME_BEFORE_RE.lastIndex = at;
      const before = NAME_BEFORE_RE.exec(run)![1];
      // Text that has escapes, and links, have no names with a backslash.
      const isName = /[\p{L}\\]|^\.{1,2}$/u.test(before) && decodedEnd < 0 && !(linkAt >= 0 && linkAt < at);
      // 1990\u20131995
      const isRange = hasDigits && /[\u2010-\u2015]/.test(ch) && /^\d[\d.]*$/.test(before);

      let isLiteral: boolean;
      // \u0026 and other ASCII marks are hardly ever the start of a name.
      if (/[!-/:-@[-`{-~]/.test(ch)) isLiteral = hasDigits && isInPath && !isEscape;
      else if (isEscape) isLiteral = isName && hasDigits && isRare;
      else if (isInPath) isLiteral = true;
      else if ((hasDigits || isRare) && !isRange && (isBehindPath || isEscapedSlash)) isLiteral = true;
      else isLiteral = isName && (hasDigits || (before.length === at && (isRare || isOtherLetter)));

      // Silence needs a reason for the reading: a path, the two backslashes of JSON, a code next to another one, a
      // range, or the end of an address, as in jo@x.fr\u548canna@y.fr.
      const isSure = isLiteral
        ? isBehindPath || isEscapedSlash || !hasDigits || (isRare && !isEscape)
        : decodedEnd === at || (isRange && !isBehindPath) || !(hasDigits || isRare || (isOtherLetter && run[at - before.length - 1] !== '@'));
      if (!isSure) {
        const key = isLiteral ? `\\u${hex}` : joinInvisible(ch) + next;
        if (doubts.get(key) !== 'digits') doubts.set(key, hasDigits ? 'digits' : 'letters');
      }
      if (isLiteral) return found;
      // Another code directly behind it shows that the text has escapes.
      if ((before || isBehindPath) && decodedEnd < 0 && /^\d{4}$/.test(hex) && !/^(?:\d|\\+u)/.test(run.slice(at + found.length, at + found.length + 9)) && ch > '\x7f' && (isRare || isOtherLetter)) codes.push(hex);
      decodedEnd = at + found.length;
      // In JSON \\\u00e9 is a backslash and a letter.
      return (slashes.length % 2 === 1 ? '\\'.repeat((slashes.length - 1) / 2) : '') + ch;
    });
    hasPath ||= path.length > 0;
    return result;
  });
  const text = joinInvisible(decoded.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, decodeEntity))
    .replace(/https?\p{Cf}*:\p{Cf}*\/\p{Cf}*\/\p{Cf}*|www\p{Cf}*\.\p{Cf}*|[@#]\p{Cf}+/giu, (m) => m.replace(/\p{Cf}/gu, ''));
  const doubtAt = (start: number) => {
    // Behind a decoded character, or in a name such as u2019001 or its number.
    for (const [from, length] of [[start - 1, 2], [start - 1, 6], [start - 2, 6]]) {
      const doubt = from >= 0 ? doubts.get(text.slice(from, from + length)) : undefined;
      if (doubt) return doubt;
    }
    return undefined;
  };
  return { text, doubtAt, codes };
}

/**
 * The one check of what follows an item. Silence needs a listed ending: sentence punctuation, Markdown marks and
 * invisible characters up to a space, the end of the text or one of `stops`. Anything else gets a notice.
 */
function ordinaryEnding(stops: string, skipped = ''): RegExp {
  return new RegExp(String.raw`[.,;:!?…，。；、！？：*_~\u200b${INVISIBLE}${skipped}]*(?:$|[\s\p{Cc}]|${stops})`, 'uy');
}

function matchesAt(regex: RegExp, text: string, index: number): boolean {
  regex.lastIndex = index;
  return regex.test(text);
}

/** The character at `index`. The \" of a JSON text inside a JSON string is a mark of its own, with its own pairs. */
function markAt(text: string, index: number): string {
  return /["`]/.test(text[index]) && text[index - 1] === '\\' ? `\\${text[index]}` : text[index];
}

interface FoundLink {
  start: number;
  end: number;
  /** What follows the link, or a mark left open in it, says that it may go on. */
  uncertain: boolean;
}

const NEXT_LINK = String.raw`['“«‘(\[{]{0,3}(?:https?:\/\/|www\.)`;
const NEXT_LINK_RE = new RegExp(NEXT_LINK, 'iy');
/** Also an HTML tag, a table cell and an escaped line break. A closing bracket or quote is checked in findLinks. */
const LINK_END_RE = ordinaryEnding(String.raw`${NEXT_LINK}|<[a-zA-Z\/!]|\|\s|\|$|\\+(?:[nrt\s]|$)`);
const SKIPPED_RE = new RegExp(String.raw`[.,;:!?…，。；、！？：*_~\u200b${INVISIBLE}\\]*`, 'uy');
const CLOSED_QUOTE_RE = /['’]+(?:$|\/>|[\s\p{Cc}\u200b"+,;:.!?…)\]}>»”|&\\<*_~])/uy;
const POSSESSIVE_RE = /['’]s(?![\p{L}\p{N}])/uy;
/** A quoted value inside a link, as in Products('A1') or ?q='a'&p=2. */
const QUOTED_VALUE_RE =
  /(?<=[(=,]|%[0-9a-f]{2})(?:['‘’](?![,&+)])(?:[^\s\p{Cc}<>"`|\\\u200b'’]|['’]{2}|['’](?=\p{L})){1,200}['’](?!['’\p{L}])|''(?=[)&,]))/iuy;

/** An HTML entity that prepareText did not decode, other than &amp;. It may be the end of the link. */
const ENTITY_RE = /&(?!(?:amp|#0*38|#x0*26);(?!#?\w+;))#?\w+;/i;
const WORD_CHAR_RE = new RegExp(`[${WORD_CHARS}]`, 'u');

/**
 * Links start with http://, https:// or www. A link ends at a character that is not allowed in one, at a
 * closing bracket or quote that it did not open, or at a separator that another link follows.
 */
function findLinks(text: string, includeWww = true): FoundLink[] {
  const startRe = includeWww
    ? /https?:\/\/|www\.(?:(?<!(?:[a-z0-9]|[a-z0-9_-]\.)_*www\.)|(?<=\\[nrt]_*www\.))/gi
    : /https?:\/\//gi;
  const links: FoundLink[] = [];
  /** Brackets and quotes that are open in the text before the link, counted from the last blank line. */
  let open: Record<string, number> = {};
  const depth = () => Object.values(open).reduce((sum, n) => sum + n, 0);
  /** Markdown marks such as ** that are open there, each with the brackets and quotes around it. */
  let marks: { run: string; depth: number }[] = [];
  /** * _ or ~ when it may be open, also where other text makes Markdown unlikely. */
  const maybeOpen = new Set<string>();
  let readTo = 0;
  for (let m = startRe.exec(text); m; m = startRe.exec(text)) {
    const start = m.index;
    for (const token of text.slice(readTo, start).matchAll(/\n[^\S\n]*\n|[\n;=\\|"`]|'+|\*+|_+|~+|[‘’()[\]{}<>«»‹›“”（）【】「」『』《》]/g)) {
      const at = readTo + token.index;
      const run = token[0];
      const ch = markAt(text, at);
      const last = text[at - 1] ?? ' ';
      const next = text[at + run.length] ?? ' ';
      if (run.length > 1 && ch === '\n') {
        open = {};
        marks = [];
        maybeOpen.clear();
      } else if (ch === '\n') marks = marks.filter((mark) => mark.run.length > 1).slice(-4);
      else if (/[;=\\|]/.test(ch)) marks = [];
      else if (/[*_~]/.test(ch)) {
        const touchesLink = at + run.length === start;
        const inWord = WORD_CHAR_RE.test(last);
        if (!touchesLink && marks.at(-1)?.run === run && !/\s/.test(last)) {
          marks.pop();
          maybeOpen.delete(ch);
        } else if (touchesLink || (/[\p{L}\p{N}([{«“‘"'*_~]/u.test(next) && !/[/$\\]/.test(last) && !(inWord && run.length === 1))) {
          maybeOpen.add(ch);
          if (touchesLink || (!inWord && run !== '~')) marks.push({ run, depth: depth() });
        } else if (!inWord || !WORD_CHAR_RE.test(next)) maybeOpen.delete(ch);
      } else {
        if (/["`]/.test(ch)) open[ch] = open[ch] ? 0 : 1;
        else if (/['’]/.test(ch) && /[\p{L}\p{N}]/u.test(last) && /[\p{L}\p{N}]/u.test(next)) continue;
        else if (ch === "'") open[ch] = !/[\p{L}\p{N}]/u.test(last) && !/[\s)\]}>.,;:!?»”]/.test(next) ? 1 : 0;
        else if (CLOSING_TO_OPENING[ch]) open[CLOSING_TO_OPENING[ch]] = Math.max(0, (open[CLOSING_TO_OPENING[ch]] ?? 0) - 1);
        else open[ch] = (open[ch] ?? 0) + 1;
        // Closing a bracket or quote ends the marks inside it.
        while (marks.length > 0 && marks[marks.length - 1].depth > depth()) maybeOpen.delete(marks.pop()!.run[0]);
      }
    }

    const before = text[start - 1] ?? '';
    const inside: Record<string, number> = {};
    let uncertain = false;
    let afterHost = false;
    let end = start + m[0].length;
    for (; end < text.length; end++) {
      const ch = text[end];
      if (/[\s\p{Cc}<>"`|\\\u200b]/u.test(ch)) break;
      const opening = CLOSING_TO_OPENING[ch];
      if (/['‘’]/.test(ch)) {
        const last = text[end - 1];
        if (opening === before) break;
        // Inside a quotation, =' is more likely the end of both, unless & follows the value.
        if (matchesAt(QUOTED_VALUE_RE, text, end) && !(open["'"] && /[=,]/.test(last) && text[QUOTED_VALUE_RE.lastIndex] !== '&')) {
          end = QUOTED_VALUE_RE.lastIndex - 1;
          continue;
        }
        if (!afterHost || !/^(?!\/>)[\p{L}\p{N}%/_-]/u.test(text.slice(end + 1, end + 3))) break;
        // L'Or has an apostrophe, guid'12 has a quote.
        uncertain ||= !/\p{L}/u.test(last) || !/\p{L}/u.test(text[end + 1]);
      } else if (opening) {
        if (!inside[opening]) break;
        inside[opening]--;
      } else if (OPENING_MARKS.has(ch)) {
        inside[ch] = (inside[ch] ?? 0) + 1;
      } else if (/[;,，；、]/.test(ch) && matchesAt(NEXT_LINK_RE, text, end + 1)) {
        uncertain ||= text.slice(start, end).includes('?');
        break;
      } else if (/[/?#]/.test(ch)) {
        afterHost = true;
      }
    }
    startRe.lastIndex = end;
    uncertain ||= Object.values(inside).some((n) => n > 0) || ENTITY_RE.test(text.slice(start, end));

    // Punctuation of the sentence and invisible characters do not belong to the link. Nor do Markdown marks that
    // are open before it, unless brackets or quotes directly around the link say where it ends.
    const after = text[end] === '\\' ? text[end + 1] : text[end];
    const isDelimited = /["'`)\]}>»›”’|]/.test(before + after) && (CLOSING_TO_OPENING[after] ?? (after === '<' ? '>' : after)) === before;
    let tail = end;
    while (tail > start && /[.,;:!?…，。；、！？：“«‘\u00ad\u200c\u200d\u2060*_~]/.test(text[tail - 1])) tail--;
    const touching = /[*_~]*$/.exec(text.slice(Math.max(0, start - 20), start))![0].length;
    let closed = 0;
    let closedLength = 0;
    let linkEnd = tail;
    for (const { 0: run, index } of text.slice(tail, end).matchAll(/\*+|_+|~+/g)) {
      const mark = marks[marks.length - 1 - closed];
      if (!isDelimited && mark?.run === run && mark.depth === depth()) {
        closed++;
        closedLength += run.length;
        // "_jo https://example.com/abc_" may have a name and an ID. Only a mark that touches the link is surely Markdown.
        uncertain ||= afterHost && closedLength > touching && (run[0] === '_' || run.length === 1);
        continue;
      }
      // IDs may end with _ and patterns with /*. Other marks at the end are more likely Markdown or a footnote.
      const isPlain = run === '_' || text[tail + index - 1] === '/';
      const mayClose = maybeOpen.has(run[0]);
      if (isDelimited || (closed === 0 && (isPlain || !mayClose))) linkEnd = tail + index + run.length;
      uncertain ||= !isDelimited && (closed > 0 || !isPlain || mayClose);
    }
    end = linkEnd;
    readTo = end;
    // The closing mark may stand inside, as in **https://example.com**text.
    if (!isDelimited && /[*_~]/.test(before) && marks.at(-1)!.run !== '_') uncertain ||= text.slice(start, end).includes(marks.at(-1)!.run);

    const left = { ...open };
    for (let i = end; !uncertain && !matchesAt(LINK_END_RE, text, i); i++) {
      matchesAt(SKIPPED_RE, text, i);
      i = SKIPPED_RE.lastIndex;
      const ch = text[i];
      const opening = CLOSING_TO_OPENING[ch];
      // A table cell, or a Slack link such as <https://example.com|Example>.
      if (ch === '|' && /[|<]/.test(before)) break;
      const isOpen = left[/["`]/.test(ch) ? markAt(text, i) : opening] > 0 || opening === before;
      if (/['’]/.test(ch)) uncertain = !matchesAt(isOpen ? CLOSED_QUOTE_RE : POSSESSIVE_RE, text, i);
      else if (!opening || !isOpen) uncertain = true;
      if (/["`'’>]/.test(ch) || opening === before) break;
      left[opening]--;
    }
    links.push({ start, end, uncertain });
  }
  return links;
}

/** Matches of `regex` that are not part of a web link, such as https://example.com/#section. */
function matchesOutsideLinks(text: string, regex: RegExp): { match: RegExpExecArray; maybeInLink: boolean }[] {
  const links = findLinks(text);
  const found: { match: RegExpExecArray; maybeInLink: boolean }[] = [];
  let next = 0;
  let runEnd = 0;
  for (const match of text.matchAll(regex)) {
    while (next < links.length && links[next].end <= match.index) next++;
    if (next < links.length && match.index >= links[next].start) continue;
    const last = links[next - 1];
    // An uncertain link may go on up to the next space.
    if (last?.uncertain && last.end > runEnd) {
      const space = /\s|$/g;
      space.lastIndex = last.end;
      runEnd = space.exec(text)!.index;
    }
    found.push({ match, maybeInLink: last?.uncertain === true && match.index < runEnd });
  }
  return found;
}

/** One notice that names up to 10 of the items found, or none. */
function listNotice(message: string, found: string[]): string[] {
  const distinct = [...new Set(found)].map((item) => (item.length > 100 ? `${item.slice(0, 100)}…` : item));
  if (distinct.length === 0) return [];
  const more = distinct.length - 10;
  return [`${message}: ${distinct.slice(0, 10).join(', ')}${more > 0 ? ` and ${more} more` : ''}`];
}

const LOCAL_CHARS = String.raw`${WORD_CHARS}${INVISIBLE}${HYPHENS}.!#$%&'’ʼ+^_~\-`;
const DOMAIN_CHARS = String.raw`${WORD_CHARS}${INVISIBLE}${HYPHENS}._~\-`;
/** Percent codes that continue a domain: a dot, hyphen, underscore, digit, letter, @ or a byte above 7F. */
const PERCENT_IN_DOMAIN = '%(?:[89A-Fa-f][0-9A-Fa-f]|2[DEde]|3[0-9]|[46][0-9A-Fa-f]|5[0-9AFaf]|7[0-9Aa])';
/** Percent codes of characters that end an address, such as a space, a comma or a bracket. */
const PERCENT_SEPARATOR = '%(?:[01][0-9A-Fa-f]|2[0289ACFacf]|3[A-Fa-f]|5[B-Db-d]|60|7[BCDFbcdf])';
const PERCENT_SEPARATOR_RE = new RegExp(PERCENT_SEPARATOR);

/**
 * Matches whole runs of characters, so that an invalid address is left out and never shortened, and
 * the scan stays linear. Group 1 is the domain. Group 2 is a domain without a local part in front.
 */
const EMAIL_RUN_RE = new RegExp(
  String.raw`[${LOCAL_CHARS}\\]+(?:@([${DOMAIN_CHARS}]*))?|@(?![${LOCAL_CHARS}]+@)([${DOMAIN_CHARS}]*)`,
  'gu'
);
const EMAIL_LOCAL_RE = /^(?!\.)(?!.*\.\.)[a-zA-Z0-9.!#$%&'’ʼ+^_~-]{1,64}(?<![.'’ʼ])$/;
const EMAIL_DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{0,58}[a-z0-9])$/i;
/** The domain goes on: a label in another script, a second @, or an escaped character. */
const DOMAIN_GOES_ON_RE = new RegExp(
  String.raw`^(?:\.${OTHER_LETTER}|[${INVISIBLE}${HYPHENS}._~\-]*(?:(?:${OTHER_LETTER})+\.[\p{L}\p{N}]|@[\p{L}\p{N}]|\\+[._\-]+[\p{L}\p{N}]|${PERCENT_IN_DOMAIN}))`,
  'u'
);
/** Also text in another script, a symbol or punctuation that no domain has, or the next address. */
const EMAIL_END_RE = ordinaryEnding(
  String.raw`\.{2}|${OTHER_LETTER}|(?![@%._~\-${HYPHENS}${JOINERS}]|\\+u[0-9a-fA-F]{4})[\p{P}\p{S}\p{No}]|${PERCENT_SEPARATOR}|[${LOCAL_CHARS}]{1,64}@`,
  `${HYPHENS}${JOINERS}\\-`
);
/** Marks of a local part, such as the hyphen in front of a zero-width space, must not touch a word. */
const EMAIL_START_RE = new RegExp(
  String.raw`(?:^|[\s\p{Cc}]|${OTHER_LETTER}|(?![@${LOCAL_CHARS}${JOINERS}])[\p{P}\p{S}\p{No}](?<!&\w+;))(?:(?![${WORD_CHARS}])[${LOCAL_CHARS}${JOINERS}])*$`,
  'u'
);
/** The text that seems to go on behind a domain, up to its last letter or digit. */
const DOMAIN_TAIL_RE = new RegExp(String.raw`^(?:[\p{L}\p{M}\p{N}@%\\._~\-${INVISIBLE}${HYPHENS}${JOINERS}]*[\p{L}\p{M}\p{N}])?`, 'u');
/** A word that touches the @, perhaps with a closing quote or bracket between them. */
const WORD_BEFORE_AT_RE = new RegExp(String.raw`[\p{L}\p{M}\p{N}._-]*${ANY_WORD_CHAR}["'’)\]}»”*${'`'}${JOINERS}]*$`, 'u');
const DOMAIN_ENDING_RE = /\.[^.]*\p{L}{2}/u;
const DOMAIN_END_RE = new RegExp(String.raw`[${INVISIBLE}${HYPHENS}._~\-]`, 'u');
const OPENING_RE = new RegExp(`['’ʼ${INVISIBLE}${HYPHENS}]`, 'u');
const CLOSING_MARKS_RE = new RegExp(String.raw`^['’ʼ${INVISIBLE}${HYPHENS}._~*\-]*`, 'u');

interface LocalPart {
  local: string;
  /** The text started with \n, \r or \t, or was cut at a percent code, and that may be wrong. */
  doubt?: 'escape' | 'percent';
}

/** Removes opening quotes, and Markdown marks that `after`, the text behind the domain, closes again. */
function cleanLocalPart(raw: string, after: string, followsAddress: boolean): LocalPart {
  let doubt: LocalPart['doubt'];
  // Line breaks as a JSON file writes them. The text is cut there, below.
  let local = raw.replace(/(?:\\[nrt]){2,}/g, '\n');
  if (followsAddress) local = local.replace(/^(?:\\[nrt]|%[0-9a-fA-F]{2})+/, '');

  const decoded = local.split(PERCENT_SEPARATOR_RE);
  if (decoded.length > 1 && !followsAddress) doubt = 'percent';
  local = decoded.pop()!;

  // A backslash before a letter belongs to a path or to \n; before a mark it is a Markdown escape.
  const head = /^[^]*(?:\n|\\(?=[\p{L}\p{N}]))/u.exec(local)?.[0] ?? '';
  local = local.slice(head.length);
  if (head.endsWith('\\') && /^[nrt]/.test(local)) doubt = 'escape';

  const closing = CLOSING_MARKS_RE.exec(after)![0];
  const closed: Record<string, number> = { _: closing.split('_').length - 1, '~': closing.split('~').length - 1 };
  let start = 0;
  for (; start < local.length; start++) {
    const ch = local[start];
    if (OPENING_RE.test(ch)) continue;
    if (closed[ch] > 0) closed[ch]--;
    else if (!followsAddress || !/[!#$%&+^]/.test(ch)) break;
  }
  local = local.slice(start).replace(/\\/g, '');
  if (/%[0-9a-f]{2}/i.test(local)) doubt ??= 'percent';
  return { local, doubt };
}

/** An address is returned whole or left out. `notices` names uncertain addresses and those left out. */
export function extractEmails(source: string, options: ExtractOptions = {}): ExtractResult {
  const { text, doubtAt } = prepareText(source);
  const matches: string[] = [];
  const leftOut: string[] = [];
  const joined: string[] = [];
  const doubtful = { escape: [] as string[], percent: [] as string[] };
  let previous = { end: -1, leftOut: false };
  const runRe = new RegExp(EMAIL_RUN_RE);
  for (let m = runRe.exec(text); m; m = runRe.exec(text)) {
    const run = m[0];
    const at = run.indexOf('@');
    if (at < 0) continue;
    const runEnd = m.index + run.length;
    // The rest of a@b@c.fr, which was left out as a whole.
    if (previous.leftOut && text.indexOf('@', previous.end) === previous.end && m.index <= previous.end + 1) {
      previous = { end: runEnd, leftOut: true };
      continue;
    }

    let domain = (m[1] ?? m[2]).split('...')[0];
    let end = domain.length;
    while (end > 0 && DOMAIN_END_RE.test(domain[end - 1])) end--;
    domain = domain.slice(0, end);
    const domainEnd = m.index + at + 1 + end;
    const after = text.slice(domainEnd, domainEnd + 70);
    const raw = run.slice(0, at);
    if (raw && !/[\p{L}\p{N}]/u.test(raw)) {
      // Only marks before the @: what follows may be an address of its own.
      runRe.lastIndex = m.index + at + 1;
      continue;
    }
    const { local, doubt } = cleanLocalPart(raw, after, m.index === previous.end);
    const email = `${local}@${domain}`;
    let isLeftOut = false;
    if (EMAIL_LOCAL_RE.test(local) && EMAIL_DOMAIN_RE.test(domain) && !DOMAIN_GOES_ON_RE.test(after)) {
      matches.push(email);
      const lead = text.slice(Math.max(previous.end, m.index - 64, 0), m.index);
      const localStart = m.index + at - local.length;
      if (Array.from(local).some((_, i) => (i === 0 ? doubtAt(localStart) : doubtAt(localStart + i) === 'digits'))) doubtful.escape.push(email);
      else if (doubt) doubtful[doubt].push(email);
      const startsCleanly = !raw.startsWith(local) || EMAIL_START_RE.test(lead);
      if (!startsCleanly || !matchesAt(EMAIL_END_RE, after, 0)) joined.push(email);
    } else {
      const tail = DOMAIN_TAIL_RE.exec(after)![0];
      // The dots of a sentence end the domain. Those of gmail..com are an error in the address.
      if (DOMAIN_ENDING_RE.test((domain + tail).split(/\.{3}|\.\.(?![\p{L}\p{N}])/u)[0])) {
        const word = raw ? local : (WORD_BEFORE_AT_RE.exec(text.slice(Math.max(0, m.index - 64), m.index))?.[0] ?? '');
        isLeftOut = /[\p{L}\p{N}]/u.test(word);
        if (isLeftOut) leftOut.push(`${word}@${domain}${tail}`);
      }
    }
    previous = { end: runEnd, leftOut: isLeftOut };
  }

  const notices = [
    ...listNotice(
      "Addresses with an apostrophe are returned as written, but the part before it may be a word: in French text, d'anna@x.fr may mean anna@x.fr. Check",
      matches.filter((email) => /['’ʼ]/.test(email))
    ),
    ...listNotice(
      'Addresses that start with _ or ~ are returned as written, but the mark may be Markdown. Check',
      matches.filter((email) => /^[_~]/.test(email))
    ),
    ...listNotice(
      'The start of these addresses follows a backslash and may belong to a code such as \\n, \\r, \\t or \\u00e9. Check',
      doubtful.escape
    ),
    ...listNotice('These addresses contain or follow a percent code such as %20, and may be wrong. Check', doubtful.percent),
    ...listNotice(
      'These addresses touch a long dash, a zero-width space or another character that may belong to them, and may be incomplete. Check',
      joined
    ),
    ...listNotice('Left out, because they are not valid e-mail addresses as written', leftOut)
  ];
  return { ...finalizeExtracted(matches, options), notices };
}

/** Also brackets, quotes and marks that no tag or name has, an emoji, or the next tag or mention. */
const TAG_STOPS =
  String.raw`["${'`'}(){}\[\]<>«»“”‘|=!?,;…，。；、！？：（）「」『』【】《》\p{So}\p{No}]|\.{2}|&amp;(?!\w)|\\+[nrt"'\s]` +
  String.raw`|['’](?:s(?![\p{L}\p{N}])|(?![\p{L}\p{N}]))|(?<!${ANY_WORD_CHAR})[#@]${ANY_WORD_CHAR}`;
const TAG_DASHES = String.raw`\/\-\u2012-\u2015`;
const HASHTAG_END_RE = ordinaryEnding(TAG_STOPS, TAG_DASHES);
const MENTION_END_RE = ordinaryEnding(`${TAG_STOPS}|${OTHER_LETTER}`, TAG_DASHES);
const TAG_NOTICE = 'These may be incomplete, or part of a link, because of the characters that touch them. Check';

export function extractHashtags(source: string, options: ExtractOptions = {}): ExtractResult {
  // A zero-width joiner or non-joiner between two letters is part of a Persian or Hindi word.
  const regex = new RegExp(
    String.raw`(?:(?<!${ANY_WORD_CHAR}|&)|(?<=\\[nrt]))#([\p{L}\p{N}_](?:${ANY_WORD_CHAR}|[\u200c\u200d](?=\p{L}))*)`,
    'gu'
  );
  // NFC, so that a tag typed with separate accents equals the same tag typed with composed letters.
  const text = prepareText(source).text.normalize('NFC');
  const matches: string[] = [];
  const uncertain: string[] = [];
  for (const { match, maybeInLink } of matchesOutsideLinks(text, regex)) {
    matches.push(match[0]);
    if (maybeInLink || !matchesAt(HASHTAG_END_RE, text, match.index + match[0].length)) uncertain.push(match[0]);
  }
  return { ...finalizeExtracted(matches, options), notices: listNotice(TAG_NOTICE, uncertain) };
}

export function extractMentions(source: string, options: ExtractOptions = {}): ExtractResult {
  // Group 1 is missing when the name starts with a letter that is not allowed, as in "@élise".
  const regex = new RegExp(
    String.raw`@(?:(?<![${WORD_CHARS}_]\.*@)|(?<=\\[nrt]@))(?=${ANY_WORD_CHAR})([a-zA-Z0-9_](?:[a-zA-Z0-9_.]*[a-zA-Z0-9_])?)?`,
    'gu'
  );
  const goesOnRe = new RegExp(String.raw`\.*[${WORD_CHARS}_]`, 'uy');
  // After a letter of another script, @example.com is the end of an address.
  const addressEndRe = new RegExp(
    String.raw`(?<=${ANY_WORD_CHAR}\u200b?)@(?:[a-zA-Z0-9_${HYPHENS}\-]+\.)+(?:[a-zA-Z]{2,}|(?:${OTHER_LETTER})+\.[\p{L}\p{N}]+)`,
    'uy'
  );
  const { text } = prepareText(source);
  const matches: string[] = [];
  const uncertain: string[] = [];
  const addressEnds: string[] = [];
  const otherNames: string[] = [];
  for (const { match, maybeInLink } of matchesOutsideLinks(text, regex)) {
    const end = match.index + match[0].length;
    addressEndRe.lastIndex = match.index;
    const addressEnd = addressEndRe.exec(text);
    if (addressEnd) addressEnds.push(addressEnd[0]);
    else if (!match[1] || matchesAt(goesOnRe, text, end)) {
      // "@zoé" is dropped instead of returned as "@zo".
      otherNames.push(/^@[\p{L}\p{M}\p{N}_.]*[\p{L}\p{M}\p{N}_]/u.exec(text.slice(match.index, end + 100))![0]);
    } else {
      matches.push(match[0]);
      if (maybeInLink || !matchesAt(MENTION_END_RE, text, end)) uncertain.push(match[0]);
    }
  }
  const notices = [
    ...listNotice(TAG_NOTICE, uncertain),
    ...listNotice('Left out, because the text before them makes them look like the end of an e-mail address', addressEnds),
    ...listNotice('Left out, because a name may only have the letters a to z, digits, _ and dots', otherNames)
  ];
  return { ...finalizeExtracted(matches, options), notices };
}

const CODE_NOTICE =
  'These stand behind \\u, so that their first four digits, or the four digits before them, may be a character code such as \\u2013 or part of a name. Check';

export function extractNumbers(
  source: string,
  options: NumberExtractOptions = {}
): NumberExtractResult {
  const includeDecimals = options.includeDecimals ?? true;
  const includeNegatives = options.includeNegatives ?? true;

  const pattern = includeDecimals
    ? /(?<![\d.])(?:(?<![\p{L}\p{N}.])[-+])?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?!\.?\d)/gu
    : /(?<![\d.])(?:(?<![\p{L}\p{N}.])[-+])?(?:\d{1,3}(?:,\d{3})+|\d+)(?!\.?\d)/gu;

  const { text, doubtAt, codes } = prepareText(source);
  const rawMatches: string[] = [];
  const doubtful: string[] = [];
  for (const m of text.matchAll(pattern)) {
    let valStr = m[0];
    if (!includeNegatives && valStr.startsWith('-')) {
      valStr = valStr.slice(1);
    }
    if (valStr.startsWith('+')) {
      valStr = valStr.slice(1);
    }
    rawMatches.push(valStr);
    if (doubtAt(m.index) === 'digits') doubtful.push(valStr);
  }

  const notices = [...listNotice(CODE_NOTICE, doubtful), ...listNotice('Left out, because \\u and four digits were read as a character code, but they may be a name. Check', codes)];
  const base = { ...finalizeExtracted(rawMatches, { ...options, caseSensitive: true }), notices };
  const numericValues = base.items
    .map((s) => Number(s.replace(/,/g, '')))
    .filter((n) => Number.isFinite(n));

  if (numericValues.length === 0) {
    return { ...base, numericValues: [], sum: 0, min: null, max: null, average: null };
  }

  let sum = 0;
  let min = Infinity;
  let max = -Infinity;
  for (const n of numericValues) {
    sum += n;
    if (n < min) min = n;
    if (n > max) max = n;
  }

  return {
    ...base,
    numericValues,
    sum: Number(sum.toFixed(6)),
    min,
    max,
    average: Number((sum / numericValues.length).toFixed(4))
  };
}

export function extractPhoneNumbers(source: string, options: ExtractOptions = {}): ExtractResult {
  const regex =
    /(?<![\dA-Za-z])(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3,4}[\s.-]?\d{3,4}(?:[\s.-]?\d{1,4})?(?![\dA-Za-z])/g;

  const { text, doubtAt } = prepareText(source);
  const matches: string[] = [];
  // A number behind a code that was read as a name is not found.
  const doubtful = Array.from(text.matchAll(/(?<=\\)u\d{4}([\d\s.()-]{7,20})/g))
    .filter((m) => doubtAt(m.index) && m[1].replace(/\D/g, '').length >= 7)
    .map((m) => m[1].trim());
  for (const m of text.matchAll(regex)) {
    const candidate = m[0].trim();
    const digitsOnly = candidate.replace(/\D/g, '');
    if (digitsOnly.length < 7 || digitsOnly.length > 15) continue;
    // Skip dotted IPv4-like sequences (e.g. 192.168.100.1)
    if ((candidate.match(/\./g) ?? []).length >= 3) continue;
    matches.push(candidate);
    if (doubtAt(m.index)) doubtful.push(candidate);
  }
  return { ...finalizeExtracted(matches, { ...options, caseSensitive: true }), notices: listNotice(CODE_NOTICE, doubtful) };
}

export function extractUrls(source: string, options: UrlExtractOptions = {}): ExtractResult {
  const matches: string[] = [];
  const cut: string[] = [];
  const leftOut: string[] = [];
  const { text } = prepareText(source);
  for (const { start, end, uncertain } of findLinks(text, options.includeWww ?? true)) {
    const link = text.slice(start, end);
    if (!/^(?:https?:\/\/|www\.)[^/?#]/i.test(link)) {
      if (uncertain) leftOut.push(text.slice(start, end + 30).split(/\s/)[0]);
      continue;
    }
    matches.push(link);
    if (uncertain) cut.push(link);
  }
  const notices = [
    ...listNotice(
      "These links contain a comma or semicolon, or end with 's, and may contain text that follows them, such as the next column of a CSV file. Check",
      // Without HTML entities such as &amp;.
      matches.filter((link) => /[;,，。；、]|['’]s$/.test(link.replace(/&#?\w+;/g, '')))
    ),
    ...listNotice(
      'These links contain an invisible character, such as a soft hyphen, that is probably not part of them. Check',
      matches.filter((link) => /[\u00ad\u2060]/.test(link))
    ),
    ...listNotice(
      'These links may be incomplete, or end with a Markdown mark: they were ended at a space, bracket, quote or other character, and it is uncertain what belongs to them. Check',
      cut
    ),
    ...listNotice('Left out, because no host name follows the start of the link', leftOut)
  ];
  // Paths are case-sensitive: /Ab and /ab are two links.
  return { ...finalizeExtracted(matches, { ...options, caseSensitive: true }), notices };
}

function csvEscape(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatListAsTxt(items: string[]): string {
  return items.join('\n');
}

export function formatListAsCsv(
  items: string[],
  counts: Record<string, number>,
  header = 'value'
): string {
  const lines = [`${csvEscape(header)},count`];
  for (const item of items) {
    lines.push(`${csvEscape(item)},${csvEscape(counts[item] ?? 1)}`);
  }
  return lines.join('\n');
}

export function formatFrequencyAsCsv(
  rows: Array<{ label: string; count: number; percent: number; n?: number }>,
  labelHeader = 'item',
  includeN = false
): string {
  const header = includeN ? `${csvEscape(labelHeader)},words,count,percent` : `${csvEscape(labelHeader)},count,percent`;
  const lines = [header];
  for (const row of rows) {
    if (includeN) {
      lines.push(`${csvEscape(row.label)},${csvEscape(row.n ?? 0)},${csvEscape(row.count)},${csvEscape(`${row.percent}%`)}`);
    } else {
      lines.push(`${csvEscape(row.label)},${csvEscape(row.count)},${csvEscape(`${row.percent}%`)}`);
    }
  }
  return lines.join('\n');
}

export const M32_EXTRACTOR_SLUGS = new Set([
  'extract-emails',
  'extract-hashtags',
  'extract-mentions',
  'extract-numbers',
  'extract-phone-numbers',
  'extract-urls'
]);

export interface CounterCardSpec {
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
}

export interface CounterReport {
  cards: CounterCardSpec[];
  cols?: 2 | 3;
  previewList: string[];
  previewPrefix: string;
  summary: string;
  status: string;
}

export function buildCounterReport(
  slug: string,
  text: string,
  opts: { singleNewlinePara?: boolean; readingWpm?: number } = {}
): CounterReport | null {
  if (slug === 'character-counter') {
    const c = countCharacters(text);
    return {
      cols: 3,
      previewList: [],
      previewPrefix: '',
      cards: [
        { label: 'Characters (Graphemes)', value: c.total, accent: 'var(--accent-yellow)' },
        { label: 'Without Whitespace', value: c.withoutSpaces, accent: 'var(--accent-mint)' },
        { label: 'UTF-8 Bytes', value: c.bytes },
        { label: 'UTF-16 Units', value: c.utf16Length },
        { label: 'Letters', value: c.letters },
        { label: 'Digits', value: c.digits },
        { label: 'Punctuation', value: c.punctuation },
        { label: 'Whitespace', value: c.whitespace },
        { label: 'Non-ASCII', value: c.nonAscii }
      ],
      summary: `Characters: ${c.total}\nWithout whitespace: ${c.withoutSpaces}\nUTF-8 bytes: ${c.bytes}\nLetters: ${c.letters}\nDigits: ${c.digits}\nPunctuation: ${c.punctuation}`,
      status: `${c.total} chars · ${c.withoutSpaces} no spaces · ${c.bytes} bytes`
    };
  }
  if (slug === 'word-counter') {
    const c = countCharacters(text);
    const w = countWords(text);
    const r = estimateReadingTime(text, { readingWpm: opts.readingWpm });
    return {
      cols: 2,
      previewList: [],
      previewPrefix: '',
      cards: [
        { label: 'Total Words', value: w.total, accent: 'var(--accent-yellow)' },
        { label: 'Unique Words', value: w.unique, accent: 'var(--accent-mint)' },
        { label: 'Characters', value: c.total, sub: `${c.withoutSpaces} no spaces` },
        { label: 'Avg Word Length', value: w.avgLength, sub: 'graphemes/word' },
        { label: 'Longest Word', value: w.longestWord || '—', sub: `${w.longestLength} chars` },
        { label: 'Reading Time', value: r.readingFormatted, sub: `${r.readingWpm} WPM` }
      ],
      summary: `Words: ${w.total}\nUnique words: ${w.unique}\nCharacters: ${c.total}\nAvg word length: ${w.avgLength}\nLongest word: ${w.longestWord || '-'}`,
      status: `${w.total} words · ${w.unique} unique · ${c.total} chars`
    };
  }
  if (slug === 'sentence-counter') {
    const s = countSentences(text);
    return {
      cols: 2,
      previewList: extractSentences(text).slice(0, 50),
      previewPrefix: '#',
      cards: [
        { label: 'Sentences', value: s.total, accent: 'var(--accent-yellow)' },
        { label: 'Avg Words / Sentence', value: s.avgWords, accent: 'var(--accent-mint)' },
        { label: 'Avg Chars / Sentence', value: s.avgChars },
        { label: 'Min / Max Words', value: `${s.shortestWords} / ${s.longestWords}` }
      ],
      summary: `Sentences: ${s.total}\nAvg words/sentence: ${s.avgWords}\nAvg chars/sentence: ${s.avgChars}\nMin/Max words: ${s.shortestWords}/${s.longestWords}`,
      status: `${s.total} sentences · avg ${s.avgWords} words/sentence`
    };
  }
  if (slug === 'paragraph-counter') {
    const single = Boolean(opts.singleNewlinePara);
    const p = countParagraphs(text, single);
    return {
      cols: 2,
      previewList: splitParagraphs(text, single).slice(0, 40),
      previewPrefix: '¶',
      cards: [
        { label: 'Paragraphs', value: p.total, accent: 'var(--accent-yellow)' },
        { label: 'Avg Words / Para', value: p.avgWords, accent: 'var(--accent-mint)' },
        { label: 'Avg Sentences / Para', value: p.avgSentences },
        { label: 'Longest Para (Words)', value: p.longestParagraphWords }
      ],
      summary: `Paragraphs: ${p.total}\nAvg words/paragraph: ${p.avgWords}\nAvg sentences/paragraph: ${p.avgSentences}\nLongest paragraph: ${p.longestParagraphWords} words`,
      status: `${p.total} paragraphs · avg ${p.avgWords} words/paragraph`
    };
  }
  if (slug === 'line-counter') {
    const l = countLines(text);
    const w = countWords(text);
    return {
      cols: 2,
      previewList: [],
      previewPrefix: '',
      cards: [
        { label: 'Total Lines', value: l.total, accent: 'var(--accent-yellow)' },
        { label: 'Non-Empty Lines', value: l.nonEmpty, accent: 'var(--accent-mint)' },
        { label: 'Empty Lines', value: l.empty, sub: `${l.whitespaceOnly} whitespace-only` },
        { label: 'Max Line Length', value: l.maxLength, sub: `avg ${l.avgLength}` },
        { label: 'Line Endings', value: l.lineEnding },
        { label: 'Words', value: w.total }
      ],
      summary: `Total lines: ${l.total}\nNon-empty: ${l.nonEmpty}\nEmpty: ${l.empty}\nMax length: ${l.maxLength}\nLine ending: ${l.lineEnding}`,
      status: `${l.total} lines · ${l.nonEmpty} non-empty · ${l.lineEnding}`
    };
  }
  return null;
}

export function runExtractorBySlug(
  slug: string,
  text: string,
  opts: NumberExtractOptions & UrlExtractOptions
): ExtractResult | NumberExtractResult | null {
  switch (slug) {
    case 'extract-emails':
      return extractEmails(text, opts);
    case 'extract-hashtags':
      return extractHashtags(text, opts);
    case 'extract-mentions':
      return extractMentions(text, opts);
    case 'extract-numbers':
      return extractNumbers(text, opts);
    case 'extract-phone-numbers':
      return extractPhoneNumbers(text, opts);
    case 'extract-urls':
      return extractUrls(text, opts);
    default:
      return null;
  }
}

export const M32_SAMPLE_TEXTS: Record<string, string> = {
  'word-counter':
    'Jellykit Site processes every document locally inside your browser tab. No server uploads, no analytics, and instant word counting across multilingual Unicode text like café and 🚀.',
  'character-counter':
    'Count characters with grapheme precision: café, naïve, emojis like 👨‍👩‍👧‍👦, and line breaks!\nCheck UTF-8 bytes and non-whitespace length in real time.',
  'sentence-counter':
    'Short sentences improve clarity. Longer sentences let you explain nuanced details, compare alternatives, and connect ideas smoothly! How readable is your draft?',
  'paragraph-counter':
    'First paragraph introduces the core idea with clear, concise wording.\n\nSecond paragraph expands on details and provides concrete examples. It includes two sentences.\n\nThird paragraph wraps up with an actionable takeaway.',
  'line-counter':
    'alpha\nbeta\n\ngamma delta epsilon\n   \nzeta',
  'reading-time':
    'Estimating reading and speaking duration helps writers pace blog posts, newsletters, and keynote scripts. Most adults read around 200 words per minute silently, while comfortable presentation speech averages roughly 130 words per minute. Adjust the WPM sliders to match your audience and delivery style.',
  'text-analyzer':
    'Clean-room local software puts privacy first. Local software avoids network latency, protects sensitive documents, and works offline anywhere. Write clearly, measure lexical diversity, and inspect word and character frequencies right inside your browser.',
  'duplicate-word-finder':
    'The quick brown fox jumps over the lazy dog, while the quick fox watches the dog from the quiet hill. Quiet mornings make quiet paths.',
  'repeated-phrase-finder':
    'Client-side processing keeps user data private. Because client-side processing runs locally in the browser, client-side processing avoids server latency. In the browser, offline tools remain fast and reliable in the browser.',
  'whitespace-visualizer':
    'const greet = (name) => {\n\treturn "Hello,\u00A0" + name + "!";  \n};\n',
  'extract-emails':
    'Contact support@jellykit.example or sales.team+eu@acme.co.uk for billing. Duplicate: support@jellykit.example and dev-ops@sub.domain.org.',
  'extract-hashtags':
    'Building #LocalFirst tools with #WebAssembly and #TypeScript! Follow #localfirst updates or explore #CleanRoom2026.',
  'extract-mentions':
    'Shoutout to @arorabuilds and @design_team for shipping v2! Note: alice@example.com is an email, not a mention, unlike @dev.ops.',
  'extract-numbers':
    'Q1 revenue reached $12,450.75 across 38 orders, with a -4.2% dip in returns and an average basket of 327.65.',
  'extract-phone-numbers':
    'US Office: +1 (415) 555-0199\nUK Desk: +44 20 7946 0958\nSupport: 800-555-0144 (repeat: +1 (415) 555-0199)\nDate 2026-12-06 ignored.',
  'extract-urls':
    'Docs: https://jellykit.example/docs/getting-started?tab=offline#top, API: http://localhost:4179/health, and www.mozilla.org/en-US/ (also https://jellykit.example/docs/getting-started?tab=offline#top).'
};
