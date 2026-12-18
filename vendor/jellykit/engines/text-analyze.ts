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
  /** Uncertain items and items left out, for the caller to pass on. Set by extractEmails, extractMentions and extractUrls. */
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

const CLOSING_TO_OPENING: Record<string, string> = {
  ')': '(', ']': '[', '}': '{', '»': '«', '›': '‹', '”': '“', '）': '（', '】': '【', '」': '「', '』': '『', '》': '《'
};
const OPENING_MARKS = new Set(Object.values(CLOSING_TO_OPENING));
const CLOSING_QUOTE: Record<string, string> = { "'": "'", '‘': '’' };

/**
 * Decodes \u0026 and \/ as a JSON file writes them, also when that file is itself a string in JSON. The
 * escapes \n, \r and \t stay, because C:\new has the same form.
 */
function decodeJsonEscapes(text: string): string {
  return text.replace(/(?<!\\)\\+(?:u([0-9a-fA-F]{4})|\/)/g, (_, hex?: string) =>
    hex ? String.fromCharCode(parseInt(hex, 16)) : '/'
  );
}

interface FoundLink {
  start: number;
  end: number;
  /** The link was ended at a character that could also belong to it. */
  maybeCut: boolean;
}

/**
 * Links start with http://, https:// or www. A link ends at a character that is not allowed in one, at a
 * closing bracket that it did not open, or at a separator that another link follows.
 */
function findLinks(text: string, includeWww = true): FoundLink[] {
  const startRe = includeWww ? /https?:\/\/|(?:(?<![\w.])|(?<=\\[nrt]))www\./gi : /https?:\/\//gi;
  const nextLinkRe = /['“«‘([{]{0,3}(?:https?:\/\/|www\.)/iy;
  // Not the escapes \n, \r, \t and \", and not \' unless a word follows.
  const unknownEscapeRe = /\\+(?:[^\\\s"'nrt]|'[\p{L}\p{N}%/_-])/uy;
  const invisibleRe = /\p{Cf}+/uy;
  const links: FoundLink[] = [];
  for (let m = startRe.exec(text); m; m = startRe.exec(text)) {
    const start = m.index;
    const before = text[start - 1] ?? '';
    const open: Record<string, number> = {};
    let afterHost = false;
    let quoted = false;
    let maybeCut = false;
    let end = start + m[0].length;
    for (; end < text.length; end++) {
      const ch = text[end];
      const next = text[end + 1] ?? '';
      if (/[\s\p{Cc}<>"`]/u.test(ch)) break;
      if (ch === '\u200B' || DIRECTION_MARK_RE.test(ch)) {
        invisibleRe.lastIndex = end;
        invisibleRe.test(text);
        nextLinkRe.lastIndex = invisibleRe.lastIndex;
        maybeCut = /[\p{L}\p{N}%/?#=&_]/u.test(text[invisibleRe.lastIndex] ?? '') && !nextLinkRe.test(text);
        break;
      }
      if (ch === '|') {
        // A table cell, or a Slack link such as <https://example.com|Example>.
        maybeCut = !/[|<]/.test(before) && /\S/.test(next);
        break;
      }
      if (ch === '\\') {
        unknownEscapeRe.lastIndex = end;
        maybeCut = unknownEscapeRe.test(text) && !(next === before && text[start - 2] === '\\');
        break;
      }
      if (ch === "'" || ch === '’') {
        const inner = afterHost && /[\p{L}\p{N}%/_-]/u.test(next);
        if (CLOSING_QUOTE[before] === ch) {
          maybeCut = inner;
          break;
        }
        // A quoted value, as in Products('A1') or ?q='a'&p=2, is part of the link. L'Or has no quoted value.
        const last = text[end - 1];
        const afterWord = /[\p{L}\p{N}]/u.test(last) && !/%[0-9a-f]{2}$/i.test(text.slice(end - 3, end));
        if (afterHost && !afterWord && (inner || (next === ch && /[(=]/.test(last)))) quoted = true;
        else if (quoted && !(afterWord && /\p{L}/u.test(next))) quoted = false;
        else if (!inner) {
          maybeCut = afterHost && (/[^\s\p{C}.,;:!?…)\]}>"»”<|\\'’]/u.test(next) || Object.values(open).some((n) => n > 0));
          break;
        }
      } else if (ch === '‘') {
        quoted = afterHost;
      } else if (CLOSING_TO_OPENING[ch]) {
        const opening = CLOSING_TO_OPENING[ch];
        if (!open[opening]) {
          maybeCut = before !== opening && /[\p{L}\p{N}]/u.test(next);
          break;
        }
        open[opening]--;
      } else if (OPENING_MARKS.has(ch)) {
        open[ch] = (open[ch] ?? 0) + 1;
      } else if (/[;,，；、]/.test(ch)) {
        nextLinkRe.lastIndex = end + 1;
        if (nextLinkRe.test(text)) {
          maybeCut = text.slice(start, end).includes('?');
          break;
        }
      } else if (/[/?#]/.test(ch)) {
        afterHost = true;
      }
    }
    startRe.lastIndex = end;
    // Punctuation of the sentence, invisible characters, and the Markdown mark that also stands before the link.
    while (end > start && (/[.,;:!?…，。；、！？：“«‘\u00ad\u200c\u200d\u2060]/.test(text[end - 1]) || (/[*_~]/.test(before) && text[end - 1] === before))) end--;
    links.push({ start, end, maybeCut });
  }
  return links;
}

/** Matches of `regex` that are not part of a web link, such as https://example.com/#section. */
function matchesOutsideLinks(text: string, regex: RegExp): RegExpExecArray[] {
  const links = findLinks(text);
  let next = 0;
  return [...text.matchAll(regex)].filter((m) => {
    while (next < links.length && links[next].end <= m.index) next++;
    return next === links.length || m.index < links[next].start;
  });
}

/** One notice that names up to 10 of the items found, or none. */
function listNotice(message: string, found: string[]): string[] {
  const distinct = [...new Set(found)].map((item) => (item.length > 100 ? `${item.slice(0, 100)}…` : item));
  if (distinct.length === 0) return [];
  const more = distinct.length - 10;
  return [`${message}: ${distinct.slice(0, 10).join(', ')}${more > 0 ? ` and ${more} more` : ''}`];
}

/**
 * Letters that can belong to one word with ASCII letters, or look like them, with accents and digits.
 * Text in other scripts, such as Chinese or Thai, may touch an address or a mention without a space.
 */
const WORD_CHARS = String.raw`\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\u0300-\u036f0-9`;
/** The zero-width space U+200B is not one of them: it separates words. */
const INVISIBLE = String.raw`\u00ad\u200c\u200d\u2060\ufeff`;
/** Hyphens that Word and PDF files use in place of "-". */
const HYPHENS = String.raw`\u2010\u2011`;
/** These separate an address from a word, but they may also have replaced a "-" or been put inside it. */
const JOINERS = String.raw`\u200b\u2012-\u2015\u2212\ufe63\uff0d`;
/** A letter, mark, digit or underscore in any script, but not the marks that make an emoji of #, 1 or ❤. */
const ANY_WORD_CHAR = String.raw`(?![\ufe0e\ufe0f\u20e3])[\p{L}\p{M}\p{N}_]`;

/** A letter of a script that may touch an address, such as Chinese. */
const OTHER_LETTER = String.raw`(?![${WORD_CHARS}])[\p{L}\p{M}]`;

const LOCAL_CHARS = String.raw`${WORD_CHARS}${INVISIBLE}${HYPHENS}.!#$%&'’ʼ+^_~\-`;
const DOMAIN_CHARS = String.raw`${WORD_CHARS}${INVISIBLE}${HYPHENS}._~\-`;
/** Percent codes that continue a domain: a dot, hyphen, underscore, digit, letter, @ or a byte above 7F. */
const PERCENT_IN_DOMAIN = '%(?:[89A-Fa-f][0-9A-Fa-f]|2[DEde]|3[0-9]|[46][0-9A-Fa-f]|5[0-9AFaf]|7[0-9Aa])';

/**
 * Matches whole runs of characters, so that an invalid address is left out and never shortened, and
 * the scan stays linear. Group 1 is the domain. Group 2 is set when the domain goes on after the run:
 * a label in another script, a second @, or an escaped character. Group 3 is a domain whose @ follows
 * another script, or a domain that has an @ in it; its labels may be in another script too.
 */
const EMAIL_RUN_RE = new RegExp(
  String.raw`[${LOCAL_CHARS}\\]+(?:@([${DOMAIN_CHARS}]*)` +
    String.raw`(?:(?=((?<=[^.]\.)\p{L}|(?:(?!\p{Script=Latin})[\p{L}\p{M}])+\.[\p{L}\p{N}]|@[\p{L}\p{N}]|\\[._\-]+[\p{L}\p{N}]|\\u0(?:0[c-fC-F]|[1-5])|${PERCENT_IN_DOMAIN}))|))?` +
    `|(?<=${ANY_WORD_CHAR})@((?:[${DOMAIN_CHARS}]+|(?:${OTHER_LETTER})+(?=\.[\p{L}\p{N}])|(?<=[^.]\.)(?:${OTHER_LETTER})+(?![${LOCAL_CHARS}]*@))+)`,
  'gu'
);
const EMAIL_LOCAL_RE = /^(?!\.)(?!.*\.\.)[a-zA-Z0-9.!#$%&'’ʼ+^_~-]{1,64}(?<![.'’ʼ])$/;
const EMAIL_DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{0,58}[a-z0-9])$/i;
const DOMAIN_ENDING_RE = /\.[^.]*\p{L}{2}/u;
const DOMAIN_END_RE = new RegExp(String.raw`[${INVISIBLE}${HYPHENS}._~\-]`, 'u');
const OPENING_RE = new RegExp(`['’ʼ${INVISIBLE}${HYPHENS}]`, 'u');
const CLOSING_MARKS_RE = new RegExp(String.raw`^['’ʼ${INVISIBLE}${HYPHENS}._~*\-]*`, 'u');
const LOCAL_CHAR_RE = new RegExp(`[${LOCAL_CHARS}]`, 'u');
/** Group 1 is the joiner. */
const JOINED_BEFORE_RE = new RegExp(String.raw`[${WORD_CHARS}._\-]([${JOINERS}]+)$`, 'u');
/** Group 1 is the text behind the joiner, unless that is the start of another address. */
const JOINED_AFTER_RE = new RegExp(
  String.raw`^[${JOINERS}]+(?=\.?[${WORD_CHARS}])(?![${LOCAL_CHARS}]+@)([${DOMAIN_CHARS}]+)`,
  'u'
);
/** Percent codes of characters that end an address, such as a space, a comma or a bracket. */
const PERCENT_SEPARATOR_RE = /%(?:[01][0-9a-f]|2[0289acf]|3[a-f]|5[b-d]|60|7[bcdf])/i;

interface LocalPart {
  local: string;
  /** The text started with \n, \r or \t, or was cut at a percent code, and that may be wrong. */
  doubt?: 'escape' | 'percent';
}

/** Removes opening quotes, and Markdown marks that `after`, the text behind the domain, closes again. */
function cleanLocalPart(raw: string, after: string, followsAddress: boolean): LocalPart {
  let doubt: LocalPart['doubt'];
  // Escapes of a JSON file. Text that ends at a line break is cut there, below.
  let local = raw
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) => {
      const ch = String.fromCharCode(parseInt(hex, 16));
      return LOCAL_CHAR_RE.test(ch) ? ch : '\n';
    })
    .replace(/(?:\\[nrt]){2,}/g, '\n');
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
export function extractEmails(text: string, options: ExtractOptions = {}): ExtractResult {
  const matches: string[] = [];
  const leftOut: string[] = [];
  const joined: string[] = [];
  const doubtful = { escape: [] as string[], percent: [] as string[] };
  let previous = { run: '', end: -1, leftOut: false };
  for (const m of text.matchAll(EMAIL_RUN_RE)) {
    const [run, rawDomain, goesOn, lateDomain] = m;
    const followsAddress = m.index === previous.end;
    if (lateDomain !== undefined) {
      if (DOMAIN_ENDING_RE.test(lateDomain) && !(followsAddress && previous.leftOut)) {
        const word = /[\p{L}\p{M}\p{N}._-]*$/u.exec(text.slice(Math.max(0, m.index - 64), m.index))![0];
        leftOut.push((followsAddress ? previous.run : word) + run);
      }
      previous = { run, end: m.index + run.length, leftOut: true };
      continue;
    }
    if (!rawDomain && !goesOn) continue;

    const at = run.indexOf('@');
    let domain = rawDomain.split('...')[0];
    let end = domain.length;
    while (end > 0 && DOMAIN_END_RE.test(domain[end - 1])) end--;
    domain = domain.slice(0, end);
    const domainEnd = m.index + at + 1 + end;
    const after = text.slice(domainEnd, domainEnd + 70);
    const raw = run.slice(0, at);
    const { local, doubt } = cleanLocalPart(raw, after, followsAddress);
    const joinedAfter = JOINED_AFTER_RE.exec(after)?.[1];
    const email = `${local}@${domain}`;
    const valid = !goesOn && EMAIL_LOCAL_RE.test(local) && EMAIL_DOMAIN_RE.test(domain);
    let isLeftOut = false;
    if (valid) {
      matches.push(email);
      if (doubt) doubtful[doubt].push(email);
      const joiner = JOINED_BEFORE_RE.exec(text.slice(Math.max(0, m.index - 10), m.index))?.[1];
      const joinedBefore = joiner && raw.startsWith(local) && m.index - joiner.length !== previous.end;
      if (joinedBefore || joinedAfter) joined.push(email);
    } else if (local && (goesOn?.includes('.') || DOMAIN_ENDING_RE.test(domain + (joinedAfter ?? '')))) {
      isLeftOut = true;
      leftOut.push(goesOn ? `${local}@${rawDomain}${goesOn}…` : joinedAfter ? `${email}…` : email);
    }
    previous = { run, end: m.index + run.length, leftOut: isLeftOut };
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
      'The first letter of these addresses follows a backslash and may belong to a line break or tab written as \\n, \\r or \\t. Check',
      doubtful.escape
    ),
    ...listNotice('These addresses contain or follow a percent code such as %20, and may be wrong. Check', doubtful.percent),
    ...listNotice(
      'These addresses were ended at a long dash or a zero-width space that touches another word, and may be incomplete. Check',
      joined
    ),
    ...listNotice('Left out, because they are not valid e-mail addresses as written', leftOut)
  ];
  return { ...finalizeExtracted(matches, options), notices };
}

export function extractHashtags(text: string, options: ExtractOptions = {}): ExtractResult {
  const regex = new RegExp(
    String.raw`(?:(?<!${ANY_WORD_CHAR}|&)|(?<=\\[nrt]))#([\p{L}\p{N}_](?:${ANY_WORD_CHAR}|[\u200c\u200d](?=\p{L}))*)`,
    'gu'
  );
  // A zero-width joiner or non-joiner between two letters is part of a Persian or Hindi word.
  const matches: string[] = [];
  const decoded = decodeJsonEscapes(text);
  // NFC, so that a tag typed with separate accents equals the same tag typed with composed letters.
  for (const m of matchesOutsideLinks(decoded.normalize('NFC'), regex)) {
    matches.push(`#${m[1]}`);
  }
  return finalizeExtracted(matches, options);
}

export function extractMentions(text: string, options: ExtractOptions = {}): ExtractResult {
  // The end check drops "@zoé" instead of returning "@zo".
  const regex = new RegExp(
    String.raw`(?:(?<![${WORD_CHARS}_.])|(?<=\\[nrt]))@([a-zA-Z0-9_](?:[a-zA-Z0-9_.]*[a-zA-Z0-9_])?)(?!\.*[${WORD_CHARS}_])`,
    'gu'
  );
  // After a letter of another script, @example.com is the end of an address.
  const addressEndRe = new RegExp(
    String.raw`(?<=${ANY_WORD_CHAR})@(?:[a-zA-Z0-9_${HYPHENS}\-]+\.)+(?:[a-zA-Z]{2,}|(?:${OTHER_LETTER})+\.[\p{L}\p{N}]+)`,
    'uy'
  );
  const decoded = decodeJsonEscapes(text);
  const matches: string[] = [];
  const leftOut: string[] = [];
  for (const m of matchesOutsideLinks(decoded, regex)) {
    addressEndRe.lastIndex = m.index;
    const addressEnd = addressEndRe.exec(decoded);
    if (addressEnd) leftOut.push(addressEnd[0]);
    else matches.push(`@${m[1]}`);
  }
  const notices = listNotice('Left out, because the text before them makes them look like the end of an e-mail address', leftOut);
  return { ...finalizeExtracted(matches, options), notices };
}

export function extractNumbers(
  text: string,
  options: NumberExtractOptions = {}
): NumberExtractResult {
  const includeDecimals = options.includeDecimals ?? true;
  const includeNegatives = options.includeNegatives ?? true;

  const pattern = includeDecimals
    ? /(?<![\d.])(?:(?<![\p{L}\p{N}.])[-+])?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?![\d.])/gu
    : /(?<![\d.])(?:(?<![\p{L}\p{N}.])[-+])?(?:\d{1,3}(?:,\d{3})+|\d+)(?![\d.])/gu;

  const rawMatches: string[] = [];
  for (const m of text.matchAll(pattern)) {
    let valStr = m[0];
    if (!includeNegatives && valStr.startsWith('-')) {
      valStr = valStr.slice(1);
    }
    if (valStr.startsWith('+')) {
      valStr = valStr.slice(1);
    }
    rawMatches.push(valStr);
  }

  const base = finalizeExtracted(rawMatches, { ...options, caseSensitive: true });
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

export function extractPhoneNumbers(text: string, options: ExtractOptions = {}): ExtractResult {
  const regex =
    /(?<![\dA-Za-z])(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3,4}[\s.-]?\d{3,4}(?:[\s.-]?\d{1,4})?(?![\dA-Za-z])/g;

  const matches: string[] = [];
  for (const m of text.matchAll(regex)) {
    const candidate = m[0].trim();
    const digitsOnly = candidate.replace(/\D/g, '');
    if (digitsOnly.length < 7 || digitsOnly.length > 15) continue;
    // Skip dotted IPv4-like sequences (e.g. 192.168.100.1)
    if ((candidate.match(/\./g) ?? []).length >= 3) continue;
    matches.push(candidate);
  }
  return finalizeExtracted(matches, { ...options, caseSensitive: true });
}

export function extractUrls(text: string, options: UrlExtractOptions = {}): ExtractResult {
  const matches: string[] = [];
  const cut: string[] = [];
  const decoded = decodeJsonEscapes(text);
  for (const { start, end, maybeCut } of findLinks(decoded, options.includeWww ?? true)) {
    const link = decoded.slice(start, end);
    if (!/^(?:https?:\/\/|www\.)[^/?#]/i.test(link)) continue;
    matches.push(link);
    if (maybeCut) cut.push(link);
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
      'These links were ended at a bracket, quote, comma, semicolon, |, \\ or invisible character that may belong to them. Check',
      cut
    )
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
