import Ajv, { type Options as AjvOptions } from 'ajv';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import Papa from 'papaparse';
import { diffJson as diffJsonLib, diffLines } from 'diff';
import { dump as yamlDump, load as yamlLoad } from 'js-yaml';
import { createContext, Script } from 'node:vm';

// ============================================================================
// Common Helpers
// ============================================================================

export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

const DELIMITER_NAMES: Record<string, string> = {
  '\\t': '\t',
  '\\n': '\n',
  tab: '\t',
  space: ' ',
  comma: ',',
  semicolon: ';',
  pipe: '|',
  colon: ':'
};

export function decodeDelimiterToken(token: string): string {
  const name = token.toLowerCase();
  return Object.hasOwn(DELIMITER_NAMES, name) ? DELIMITER_NAMES[name] : token;
}

/** Papa silently falls back to a comma for these, so they have to be refused first. */
function requireDelimiter(token: string): string {
  const delimiter = decodeDelimiterToken(token);
  if (!delimiter || /["\r\n\uFEFF]/.test(delimiter)) {
    throw new Error(`${JSON.stringify(token)} cannot be a delimiter. Use comma, semicolon, tab, pipe, colon or space.`);
  }
  return delimiter;
}

function assertOneOf(name: string, value: string, allowed: readonly string[]): void {
  if (!allowed.includes(value)) {
    throw new Error(`Unknown ${name} "${value}". Use one of: ${allowed.join(', ')}.`);
  }
}

/** Positions of the named columns. An unknown name fails instead of being left out. */
function columnIndices(headers: string[], names: string[]): number[] {
  if (headers.length === 0 && names.length > 0) throw new Error('The CSV is empty, so it has no columns.');
  return names.map((name) => {
    const index = headers.indexOf(name);
    if (index < 0) {
      const known = headers.slice(0, 30).join(', ') + (headers.length > 30 ? ', ...' : '');
      throw new Error(`Unknown column ${JSON.stringify(name)}. The columns are: ${known}.`);
    }
    return index;
  });
}

const PATTERN_TIME_LIMIT_MS = 1000;
/** Characters, plus 10 for each text, that share one time limit. An ordinary pattern needs a small part of it. */
const PATTERN_BATCH_SIZE = 500_000;

/** Compiles a caller's pattern to work on whole characters (u flag), or says what is wrong with it. */
export function compilePattern(pattern: string, flags = ''): RegExp {
  if (pattern.length > 200) throw new Error(`The pattern has ${pattern.length} characters; the limit is 200.`);
  try {
    return new RegExp(pattern, /[uv]/.test(flags) ? flags : `${flags}u`);
  } catch (err) {
    throw new Error(
      `The pattern is not valid: ${(err as Error).message}. Escape the characters ^ $ \\ . * + ? ( ) [ ] { } | / with a backslash to match them literally, and no other punctuation.`
    );
  }
}

/** Runs a function that can be stopped, because some patterns practically never finish. The timeout of a script also stops what it calls. */
function withTimeLimit<T>(run: () => T, tooLong: string, timeout = PATTERN_TIME_LIMIT_MS): T {
  try {
    return new Script('run()').runInContext(createContext({ run }), { timeout }) as T;
  } catch (err) {
    if ((err as { code?: string }).code !== 'ERR_SCRIPT_EXECUTION_TIMEOUT') throw err;
    throw new Error(tooLong);
  }
}

/** Applies a pattern to every text, with a time limit for each batch, so that a large file is not taken for a runaway pattern. */
function mapWithPattern<T>(regex: RegExp, texts: string[], apply: (text: string) => T): T[] {
  const tooLong = `The pattern /${regex.source}/ took too long and was stopped. Simplify it, for example avoid (a+)+. If it is already simple, use a smaller file.`;
  const results: T[] = [];
  for (let next = 0; next < texts.length; ) {
    withTimeLimit(() => {
      for (let size = 0; next < texts.length && size < PATTERN_BATCH_SIZE; next++) {
        size += texts[next].length + 10;
        results.push(apply(texts[next]));
      }
    }, tooLong);
  }
  return results;
}

/** regex.test for every text, with a time limit. */
export function testPattern(regex: RegExp, texts: string[]): boolean[] {
  return mapWithPattern(regex, texts, (text) => {
    regex.lastIndex = 0;
    return regex.test(text);
  });
}

/** Cuts a text at the first maxParts - 1 matches; the last part keeps the rest exactly as written. */
function patternSplitter(regex: RegExp, maxParts: number): (text: string) => string[] {
  const re = new RegExp(regex.source, `${regex.flags}g`);
  return (text) => {
    const parts: string[] = [];
    let start = 0;
    for (const match of text.matchAll(re)) {
      if (parts.length === maxParts - 1) break;
      if (match[0] === '' && (match.index === start || match.index === text.length)) continue;
      parts.push(text.slice(start, match.index));
      start = match.index + match[0].length;
    }
    return [...parts, text.slice(start)];
  };
}

/** The name itself, or the name with the first free number. */
function freeColumnName(name: string, taken: string[]): string {
  let free = name;
  for (let n = 2; taken.includes(free); n++) free = `${name}_${n}`;
  return free;
}

export function encodeDelimiterLabel(delim: string): string {
  if (delim === '\t') return 'TAB (\\t)';
  if (delim === ',') return 'Comma (,)';
  if (delim === ';') return 'Semicolon (;)';
  if (delim === '|') return 'Pipe (|)';
  if (delim === ':') return 'Colon (:)';
  if (delim === ' ') return 'Space ( )';
  return `Custom (${delim})`;
}

// ============================================================================
// CSV / TSV Engine (PapaParse RFC 4180)
// ============================================================================

export interface CsvParseOptions {
  delimiter?: string;
  hasHeader?: boolean;
  /**
   * true leaves out every record without a value. 'lines' leaves out empty lines only: records such as "," or ""
   * stay, and so does an empty line between the values of a one-column file, where it is an empty cell.
   */
  skipEmptyLines?: boolean | 'lines';
  trimHeaders?: boolean;
}

export interface CsvParseIssue {
  row?: number;
  code: string;
  message: string;
}

export interface CsvParsedTable {
  headers: string[];
  rows: string[][];
  records: Record<string, string>[];
  delimiter: string;
  hasHeader: boolean;
  rowCount: number;
  colCount: number;
  errors: CsvParseIssue[];
  jaggedRows: number[];
  /** Record numbers of blank records, whether or not they were skipped. */
  emptyRowIndices: number[];
  hasBom: boolean;
  /** The record number in the file of each row. */
  rowNumbers: number[];
  /** Blank records left out of the rows. */
  blankRowsSkipped: number;
  /** Everything that was changed or guessed while reading, in words for the caller. */
  warnings: string[];
}

function normalizeHeaderNames(rawHeaders: string[], trimHeaders: boolean): string[] {
  const bases = rawHeaders.map((h, idx) => (trimHeaders ? h.trim() : h) || `col_${idx + 1}`);
  const written = new Set(rawHeaders.map((h) => (trimHeaders ? h.trim() : h)));
  const used = new Set<string>();
  return bases.map((base, idx) => {
    const isWritten = (trimHeaders ? rawHeaders[idx].trim() : rawHeaders[idx]) !== '';
    let name = base;
    for (let n = 2; used.has(name) || (written.has(name) && !(isWritten && name === base)); n++) name = `${base}_${n}`;
    used.add(name);
    return name;
  });
}

/**
 * Turns the line breaks between records into \\n and leaves those inside quoted cells alone.
 * Papa picks one kind of line break for the whole file, which merges records when a file mixes them.
 */
function normalizeRecordBreaks(text: string, delimiter: string): string {
  if (!text.includes('\r')) return text;
  const convert = (loneCrIsBreak: boolean): { out: string; hasLf: boolean } => {
    let out = '';
    let copied = 0;
    let hasLf = false;
    let fieldStart = true;
    for (let i = 0; i < text.length; ) {
      if (fieldStart && text[i] === '"') {
        i++;
        for (;;) {
          const close = text.indexOf('"', i);
          if (close < 0) return { out: out + text.slice(copied), hasLf };
          i = close + 1;
          if (text[i] !== '"') break;
          i++;
        }
        fieldStart = false;
      } else if (text.startsWith(delimiter, i)) {
        i += delimiter.length;
        fieldStart = true;
      } else if (text[i] === '\n') {
        i++;
        hasLf = true;
        fieldStart = true;
      } else if (text[i] === '\r' && (text[i + 1] === '\n' || loneCrIsBreak)) {
        out += `${text.slice(copied, i)}\n`;
        i += text[i + 1] === '\n' ? 2 : 1;
        copied = i;
        hasLf = true;
        fieldStart = true;
      } else {
        i++;
        fieldStart = false;
      }
    }
    return { out: out + text.slice(copied), hasLf };
  };
  const result = convert(false);
  return result.hasLf ? result.out : convert(true).out;
}

interface CsvRecords {
  records: string[][];
  delimiter: string;
  errors: CsvParseIssue[];
}

/** Excel takes the delimiter from a first line such as "sep=;" and does not show that line. */
function readSepLine(text: string, delimiter?: string) {
  const match = /^sep=([^\p{L}\p{N}"\r\n])(?:\r\n?|\n|$)/u.exec(text);
  if (!match) return { body: text, delimiter, linesBefore: 0, warnings: [] as string[] };
  const line = JSON.stringify(`sep=${match[1]}`);
  if (delimiter && delimiter !== 'auto' && requireDelimiter(delimiter) !== match[1]) {
    throw new Error(
      `The first line of the file is ${line}, but the delimiter given is ${encodeDelimiterLabel(requireDelimiter(delimiter))}. Give the one that the records use, or remove that line.`
    );
  }
  return {
    body: text.slice(match[0].length),
    delimiter: match[1],
    linesBefore: 1,
    warnings: [`The first line, ${line}, only names the delimiter for Excel and was not read as data.`]
  };
}

const isBlankRecord = (record: string[]) => record.every((cell) => cell.trim() === '');
const isEmptyLine = (record: string[]) => record.length === 1 && isBlankRecord(record);

function readCsvRecords(text: string, delimiter: string): CsvRecords {
  const source = normalizeRecordBreaks(text, delimiter);
  const parsed = Papa.parse<string[]>(source, { delimiter, newline: '\n', header: false, skipEmptyLines: false });
  const records = parsed.data;
  // The line break at the end of the file does not start another record.
  const last = records[records.length - 1];
  if (records.length > 1 && last.length === 1 && last[0] === '' && source.endsWith('\n')) records.pop();
  return {
    records,
    delimiter,
    errors: parsed.errors.map((err) => ({
      row: typeof err.row === 'number' ? err.row + 1 : undefined,
      code: err.code || 'ParseError',
      message: err.message
    }))
  };
}

/** Finds the delimiter, or fails: a wrong guess silently changes every cell. The colon is left out, because times and URLs hold it. */
function detectCsvRecords(text: string): CsvRecords {
  const present = [',', ';', '\t', '|']
    .map((delimiter) => readCsvRecords(text, delimiter))
    .filter(({ records }) => records.some((record) => record.length > 1));
  if (present.length === 0) return readCsvRecords(text, ',');
  const labels = (list: CsvRecords[]) => list.map(({ delimiter }) => encodeDelimiterLabel(delimiter).toLowerCase()).join(', ');
  const regular = present.filter(({ records }) => {
    const filled = records.filter((record) => !isEmptyLine(record));
    return filled[0].length > 1 && filled.every((record) => record.length === filled[0].length);
  });
  if (regular.length === 0) {
    throw new Error(
      `The delimiter is not clear: the text contains ${labels(present)}, but none of them gives every record the same number of fields. State the delimiter.`
    );
  }
  // Broken quotes count only when nothing else fits; the caller then reports them.
  const clean = regular.filter(({ errors }) => errors.length === 0);
  const candidates = clean.length > 0 ? clean : regular;
  if (candidates.length > 1) throw new Error(`The delimiter is not clear, because several fit: ${labels(candidates)}. State which one it is.`);
  return candidates[0];
}

function readWithDelimiter(text: string, delimiter: string | undefined, linesBefore: number): CsvRecords {
  const read = !delimiter || delimiter === 'auto' ? detectCsvRecords(text) : readCsvRecords(text, requireDelimiter(delimiter));
  return { ...read, errors: read.errors.map((err) => ({ ...err, row: err.row === undefined ? undefined : err.row + linesBefore })) };
}

function listNumbers(numbers: number[]): string {
  return numbers.slice(0, 10).join(', ') + (numbers.length > 10 ? ` and ${numbers.length - 10} more` : '');
}

export function parseCsvData(input: string, opts: CsvParseOptions = {}): CsvParsedTable {
  const hasBom = input.startsWith('\uFEFF');
  const { body: cleanText, delimiter: askedDelimiter, linesBefore, warnings } = readSepLine(hasBom ? input.slice(1) : input, opts.delimiter);
  const hasHeader = opts.hasHeader ?? true;
  const trimHeaders = opts.trimHeaders ?? true;
  const skipEmptyLines = opts.skipEmptyLines ?? false;

  if (!cleanText.trim()) {
    return {
      headers: [],
      rows: [],
      records: [],
      delimiter: askedDelimiter && askedDelimiter !== 'auto' ? requireDelimiter(askedDelimiter) : ',',
      hasHeader,
      rowCount: 0,
      colCount: 0,
      errors: [],
      jaggedRows: [],
      emptyRowIndices: [],
      hasBom,
      rowNumbers: [],
      blankRowsSkipped: 0,
      warnings
    };
  }

  const { records: allRecords, delimiter, errors } = readWithDelimiter(cleanText, askedDelimiter, linesBefore);
  const numbered = allRecords.map((cells, idx) => ({ cells, number: linesBefore + idx + 1, blank: isBlankRecord(cells) }));
  const emptyRowIndices = numbered.filter((r) => r.blank).map((r) => r.number);
  // Blank lines above the header are never the header.
  const firstFilled = numbered.findIndex((r) => !r.blank);
  const oneColumn = allRecords.every((cells) => cells.length === 1);
  const end = cleanText.slice(cleanText.trimEnd().length);
  const emptyLinesAtEnd = end.split(/\r\n?|\n/).length - (/[\r\n]$/.test(end) ? 2 : 1);
  const isSkipped = (cells: string[], idx: number): boolean => {
    if (hasHeader && idx < firstFilled) return true;
    if (skipEmptyLines !== 'lines') return skipEmptyLines;
    return isEmptyLine(cells) && (!oneColumn || idx >= allRecords.length - emptyLinesAtEnd);
  };
  const kept = numbered.filter((r, idx) => !r.blank || !isSkipped(r.cells, idx));
  const keptNumbers = new Set(kept.map((r) => r.number));
  const skippedBlank = emptyRowIndices.filter((n) => !keptNumbers.has(n));

  const colCount = kept.reduce((m, r) => Math.max(m, r.cells.length), 0);
  const rawHeader = hasHeader ? (kept[0]?.cells ?? []) : [];
  const headers = hasHeader
    ? normalizeHeaderNames(Array.from({ length: colCount }, (_, i) => rawHeader[i] ?? ''), trimHeaders)
    : Array.from({ length: colCount }, (_, i) => `col_${i + 1}`);
  const dataRows = hasHeader ? kept.slice(1) : kept;

  // The first record sets the expected width. Empty lines are counted separately.
  const expected = kept[0]?.cells.length ?? 0;
  const short = dataRows.filter((r) => !isEmptyLine(r.cells) && r.cells.length < expected).map((r) => r.number);
  const long = dataRows.filter((r) => r.cells.length > expected).map((r) => r.number);
  const rows = dataRows.map(({ cells }) => Array.from({ length: colCount }, (_, i) => cells[i] ?? ''));
  // fromEntries also keeps a column called __proto__.
  const records = rows.map((row) => Object.fromEntries(headers.map((h, i) => [h, row[i]])) as Record<string, string>);

  const renamed = rawHeader
    .map((raw, i) => (raw === headers[i] ? '' : `column ${i + 1} ${JSON.stringify(raw)} became ${JSON.stringify(headers[i])}`))
    .filter(Boolean);
  if (renamed.length > 0) warnings.push(`Header names were changed: ${renamed.join('; ')}.`);
  if (short.length > 0) {
    warnings.push(`${short.length} record(s) have fewer fields than the ${expected} of the first record and were filled with empty cells. Records: ${listNumbers(short)}.`);
  }
  if (long.length > 0) {
    warnings.push(`${long.length} record(s) have more fields than the ${expected} of the first record, so ${headers.slice(expected).join(', ')} was added. Records: ${listNumbers(long)}.`);
  }
  if (skippedBlank.length > 0) {
    warnings.push(`${skippedBlank.length} blank record(s) were left out. Records: ${listNumbers(skippedBlank)}.`);
  }
  if (colCount === 1) warnings.push('Only one column was found. If the data has more, the delimiter is wrong.');

  return {
    headers,
    rows,
    records,
    delimiter,
    hasHeader,
    rowCount: rows.length,
    colCount,
    errors,
    jaggedRows: [...short, ...long].sort((a, b) => a - b),
    emptyRowIndices,
    hasBom,
    rowNumbers: dataRows.map((r) => r.number),
    blankRowsSkipped: skippedBlank.length,
    warnings
  };
}

/** parseCsvData for the functions that produce a result from the table: broken quotes stop the call. */
function readCsvTable(input: string, opts: CsvParseOptions): CsvParsedTable {
  const parsed = parseCsvData(input, opts);
  if (parsed.errors.length > 0) {
    const { row, message } = parsed.errors[0];
    const more = parsed.errors.length > 1 ? ` ${parsed.errors.length - 1} more problem(s) follow.` : '';
    throw new Error(`The quotes are broken in record ${row ?? '?'}: ${message}. Fix the quotes, or check the delimiter.${more}`);
  }
  return parsed;
}

export function unparseCsvData(
  headers: string[],
  rows: string[][],
  opts: { delimiter?: string; quotes?: boolean; newline?: '\n' | '\r\n'; header?: boolean } = {}
): string {
  const delimiter = requireDelimiter(opts.delimiter ?? ',');
  const newline = opts.newline ?? '\n';
  const quotes = opts.quotes ?? false;
  const includeHeader = opts.header ?? true;

  const lines = includeHeader ? [headers, ...rows] : rows;
  // An empty cell alone on its line would read back as no record at all.
  return lines
    .map((cells) => (cells.length === 1 && cells[0] === '' ? '""' : Papa.unparse([cells], { delimiter, quotes, newline })))
    .join(newline);
}

/** Excel and LibreOffice run a cell that starts with one of these, unless it is a plain signed number. */
function isFormulaCell(cell: string): boolean {
  return /^[=@\t\r]/.test(cell) || (/^[+-]./.test(cell) && !/^[+-][\d.,\s]+(?:[eE][+-]?\d+)?%?$/.test(cell));
}

function formulaWarnings(headers: string[], rows: string[][]): string[] {
  let count = 0;
  let first = '';
  for (const row of [headers, ...rows]) {
    for (const cell of row) {
      if (isFormulaCell(cell) && count++ === 0) first = cell;
    }
  }
  if (count === 0) return [];
  const sample = JSON.stringify(first.length > 40 ? `${first.slice(0, 40)}...` : first);
  return [`A spreadsheet would run text as a formula in ${count} cell(s), for example ${sample}. The text is unchanged.`];
}

/** Without a header record the column names are made up here and are not in the file. */
function tableFormulaWarnings(parsed: CsvParsedTable, rows: string[][], headers = parsed.headers): string[] {
  return formulaWarnings(parsed.hasHeader ? headers : [], rows);
}

export type CsvColumnType = 'integer' | 'number' | 'boolean' | 'date' | 'email' | 'url' | 'string' | 'empty';

export interface CsvColumnProfile {
  name: string;
  index: number;
  inferredType: CsvColumnType;
  nonNullCount: number;
  nullCount: number;
  nullPct: number;
  uniqueCount: number;
  minLength: number;
  maxLength: number;
  numericMin?: number;
  numericMax?: number;
  numericMean?: number;
  numericMedian?: number;
  /** Sample standard deviation (n - 1); missing for a single value. */
  numericStdDev?: number;
  topValues: Array<{ value: string; count: number }>;
}

export interface CsvAnalysisReport {
  rowCount: number;
  colCount: number;
  totalCells: number;
  nonNullCells: number;
  nullCells: number;
  completenessPct: number;
  /** Extra copies only: the first of a group of equal rows is not counted. */
  duplicateRowCount: number;
  /** Blank records, which are in none of the other counts. */
  blankRowsIgnored: number;
  byteSize: number;
  delimiter: string;
  columns: CsvColumnProfile[];
  warnings: string[];
}

const STRICT_NUM_RE = /^[+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
const INT_RE = /^[+-]?\d+$/;
const EMAIL_RE = /^[^\s@]+@[^\s@][^\s@.]*\.[^\s@]+$/; // [^\s@]+\. would take quadratic time on long cells
const URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

interface IsoMoment {
  /** date: no time; local: a time without offset; offset: a fixed moment. */
  kind: 'date' | 'local' | 'offset';
  /** Nanoseconds since 1970. For date and local this is the clock reading, not a moment. */
  order: bigint;
}

/** Reads an ISO 8601 date or date-time. Returns null for other notations and for days that do not exist. */
function parseIsoMoment(text: string): IsoMoment | null {
  const match = ISO_RE.exec(text.trim());
  if (!match) return null;
  const [year, month, day, hour, minute, second] = match.slice(1, 7).map((part) => Number(part ?? 0));
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || hour > 23 || minute > 59 || second > 59) return null;
  const zone = match[8];
  let offsetMinutes = 0;
  if (zone && zone !== 'Z') {
    const [h, m] = [Number(zone.slice(1, 3)), Number(zone.slice(-2))];
    if (h > 23 || m > 59) return null;
    offsetMinutes = (zone.startsWith('-') ? -1 : 1) * (h * 60 + m);
  }
  const seconds = date.getTime() / 1000 + hour * 3600 + (minute - offsetMinutes) * 60 + second;
  return {
    kind: match[4] === undefined ? 'date' : zone ? 'offset' : 'local',
    order: BigInt(seconds) * 1_000_000_000n + BigInt((match[7] ?? '').padEnd(9, '0'))
  };
}

export type CsvDecimalSeparator = 'point' | 'comma';

/** The exact value of a cell, or null when it is not a plain number with this decimal separator. */
function parseCellNumber(cell: string, separator: CsvDecimalSeparator): Decimal | null {
  if (separator === 'comma' && cell.includes('.')) return null;
  const normal = normalNumberText(cell, separator);
  return STRICT_NUM_RE.test(normal) ? parseDecimal(normal) : null;
}

/** With a decimal point, and .5 as 0.5. */
const normalNumberText = (cell: string, separator: CsvDecimalSeparator) =>
  (separator === 'comma' ? cell.trim().replace(',', '.') : cell.trim()).replace(/^[+-]?(?=\.\d)/, (sign) => `${sign}0`);

/** A number written with thousands separators or the other decimal separator. */
const SEPARATED_NUMBER_RE = /^[+-]?\d{1,3}(?:[ .,'\u00a0\u202f\u2019]\d{3})*(?:[.,]\d+)?$|^[+-]?\d+[.,]\d+$/;

function inferCsvColumnType(nonNullValues: string[], separator: CsvDecimalSeparator): CsvColumnType {
  if (nonNullValues.length === 0) return 'empty';
  // 02134 is a code, not the number 2134, and +33612345678 is a phone number.
  const isCode = nonNullValues.some((v) => /^[+-]?0\d|^\+\d{7,}$/.test(v.trim()));
  if (!isCode && nonNullValues.every((v) => INT_RE.test(v.trim()))) return 'integer';
  if (!isCode && nonNullValues.every((v) => parseCellNumber(v, separator) !== null)) return 'number';
  if (nonNullValues.every((v) => /^(true|false|yes|no|0|1)$/i.test(v.trim()))) return 'boolean';
  if (nonNullValues.every((v) => EMAIL_RE.test(v.trim()))) return 'email';
  if (nonNullValues.every((v) => URL_RE.test(v.trim()))) return 'url';
  if (nonNullValues.every((v) => parseIsoMoment(v) !== null)) return 'date';
  return 'string';
}

export function analyzeCsv(
  input: string,
  opts: { delimiter?: string; hasHeader?: boolean; decimalSeparator?: CsvDecimalSeparator } = {}
): CsvAnalysisReport {
  const separator = opts.decimalSeparator ?? 'point';
  assertOneOf('decimal separator', separator, ['point', 'comma']);
  const parsed = readCsvTable(input, { delimiter: opts.delimiter, hasHeader: opts.hasHeader, skipEmptyLines: true });
  const warnings = [...parsed.warnings, ...tableFormulaWarnings(parsed, parsed.rows)];
  const totalCells = parsed.rowCount * parsed.colCount;
  let nonNullCells = 0;

  const rowHashes = new Set<string>();
  let duplicateRowCount = 0;
  for (const row of parsed.rows) {
    const key = JSON.stringify(row);
    if (rowHashes.has(key)) duplicateRowCount++;
    else rowHashes.add(key);
  }

  const columns: CsvColumnProfile[] = parsed.headers.map((name, colIdx) => {
    const colValues = parsed.rows.map((r) => r[colIdx] ?? '');
    const nonNull = colValues.filter((v) => v.trim() !== '');
    nonNullCells += nonNull.length;
    const nullCount = colValues.length - nonNull.length;
    const nullPct = colValues.length === 0 ? 0 : (nullCount / colValues.length) * 100;

    const freq = new Map<string, number>();
    let minLen = nonNull.length ? Infinity : 0;
    let maxLen = 0;
    for (const v of nonNull) {
      freq.set(v, (freq.get(v) ?? 0) + 1);
      const length = [...v].length;
      if (length < minLen) minLen = length;
      if (length > maxLen) maxLen = length;
    }

    const inferredType = inferCsvColumnType(nonNull, separator);
    const topValues = Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .slice(0, 5)
      .map(([value, count]) => ({ value, count }));

    const profile: CsvColumnProfile = {
      name,
      index: colIdx,
      inferredType,
      nonNullCount: nonNull.length,
      nullCount,
      nullPct,
      uniqueCount: freq.size,
      minLength: minLen,
      maxLength: maxLen,
      topValues
    };

    if (inferredType === 'integer' || inferredType === 'number') {
      const texts = nonNull.map((v) => normalNumberText(v, separator));
      const inexact = texts.find((t) => !isExactNumber(t));
      if (inexact !== undefined) {
        warnings.push(`Column ${JSON.stringify(name)} has no minimum, maximum or mean, because ${inexact} cannot be kept exactly.`);
        return profile;
      }
      const nums = texts.map(Number);
      const sorted = [...nums].sort((a, b) => a - b);
      profile.numericMin = sorted[0];
      profile.numericMax = sorted[sorted.length - 1];
      profile.numericMedian = computePercentile(sorted, 50);
      try {
        const { mean, sampleVariance } = exactMoments(nums);
        profile.numericMean = mean;
        if (sampleVariance !== null) profile.numericStdDev = Math.sqrt(sampleVariance);
      } catch (err) {
        warnings.push(`Column ${JSON.stringify(name)} has no mean and no standard deviation. ${(err as Error).message}`);
      }
    } else if (inferredType === 'string') {
      const separated = nonNull.find((v) => parseCellNumber(v, separator) === null);
      if (separated && nonNull.every((v) => parseCellNumber(v, separator) !== null || SEPARATED_NUMBER_RE.test(v.trim()))) {
        warnings.push(
          `Column ${JSON.stringify(name)} looks numeric, but ${JSON.stringify(separated.trim())} has a thousands separator or another decimal separator, so the column was read as text.`
        );
      }
    }

    return profile;
  });

  const nullCells = totalCells - nonNullCells;
  const completenessPct = totalCells === 0 ? 100 : (nonNullCells / totalCells) * 100;

  return {
    rowCount: parsed.rowCount,
    colCount: parsed.colCount,
    totalCells,
    nonNullCells,
    nullCells,
    completenessPct,
    duplicateRowCount,
    blankRowsIgnored: parsed.blankRowsSkipped,
    byteSize: utf8ByteLength(input),
    delimiter: parsed.delimiter,
    columns,
    warnings
  };
}

export interface CsvCleanOptions {
  delimiter?: string;
  hasHeader?: boolean;
  trimCells?: boolean;
  collapseSpaces?: boolean;
  removeEmptyRows?: boolean;
  stripZeroWidth?: boolean;
  normalizeNulls?: boolean;
  textCase?: 'none' | 'lower' | 'upper' | 'title';
  quoteAll?: boolean;
  lineEnding?: '\n' | '\r\n';
}

// A short ending after an apostrophe belongs to the word (don't), a longer one is a word of its own (l'école),
// except in the French words that hold an apostrophe themselves: aujourd'hui, prud'homme, quelqu'une, presqu'île, entr'ouvert.
const TITLE_WORD_RE =
  /(?:aujourd['’]hui|prud['’]hom\p{L}*|quelqu['’]unes?|presqu['’](?:î|i\u0302)les?|entr['’]\p{L}[\p{L}\p{M}]*)(?![\p{L}\p{M}\p{N}_])|[\p{L}\p{N}_][\p{L}\p{M}\p{N}_]*(?:['’][\p{L}\p{M}]{1,2}(?![\p{L}\p{M}\p{N}_]))?/giu;

export function cleanCsv(input: string, opts: CsvCleanOptions = {}) {
  const parsed = readCsvTable(input, { delimiter: opts.delimiter, hasHeader: opts.hasHeader ?? true, skipEmptyLines: false });
  if (parsed.colCount === 0) {
    return {
      output: '',
      rowsBefore: 0,
      rowsAfter: 0,
      cellsTrimmed: 0,
      cellsCollapsed: 0,
      emptyRowsRemoved: 0,
      nullsNormalized: 0,
      warnings: parsed.warnings
    };
  }

  const trimCells = opts.trimCells ?? true;
  const collapseSpaces = opts.collapseSpaces ?? true;
  const removeEmptyRows = opts.removeEmptyRows ?? true;
  const stripZeroWidth = opts.stripZeroWidth ?? false;
  const normalizeNulls = opts.normalizeNulls ?? false;
  const textCase = opts.textCase ?? 'none';
  assertOneOf('text case', textCase, ['none', 'lower', 'upper', 'title']);

  const nullTokens = new Set(['null', 'na', 'n/a', 'nan', 'none', 'nil', '-']);
  let cellsTrimmed = 0;
  let cellsCollapsed = 0;
  let nullsNormalized = 0;

  const cleanCell = (raw: string, isHeader: boolean): string => {
    let val = raw;
    if (stripZeroWidth) {
      val = val.replace(/[\u200B-\u200D\uFEFF]/g, '');
    }
    if (trimCells) {
      const trimmed = val.trim();
      if (trimmed !== val && !isHeader) cellsTrimmed++;
      val = trimmed;
    }
    if (collapseSpaces) {
      const collapsed = val.replace(/[ \t]{2,}/g, ' ');
      if (collapsed !== val && !isHeader) cellsCollapsed++;
      val = collapsed;
    }
    if (!isHeader && normalizeNulls && nullTokens.has(val.toLowerCase())) {
      val = '';
      nullsNormalized++;
    }
    if (!isHeader && val) {
      if (textCase === 'lower') val = val.toLowerCase();
      else if (textCase === 'upper') val = val.toUpperCase();
      else if (textCase === 'title') {
        val = val.replace(TITLE_WORD_RE, (word) => {
          const [first] = word;
          return first.toUpperCase() + word.slice(first.length).toLowerCase();
        });
      }
    }
    return val;
  };

  const plainHeaders = parsed.headers.map((h) => cleanCell(h, true));
  const cleanedHeaders = normalizeHeaderNames(plainHeaders, false);
  const warnings = [...parsed.warnings];
  cleanedHeaders.forEach((name, i) => {
    if (name !== plainHeaders[i]) warnings.push(`After cleaning, column ${i + 1} ${JSON.stringify(plainHeaders[i])} became ${JSON.stringify(name)}.`);
  });
  const cleanedRowsAll = parsed.rows.map((row) => row.map((c) => cleanCell(c, false)));
  const cleanedRows = removeEmptyRows
    ? cleanedRowsAll.filter((row) => row.some((cell) => cell.trim() !== ''))
    : cleanedRowsAll;

  const output = unparseCsvData(cleanedHeaders, cleanedRows, {
    delimiter: parsed.delimiter,
    quotes: opts.quoteAll ?? false,
    newline: opts.lineEnding ?? '\n',
    header: parsed.hasHeader
  });

  return {
    output,
    rowsBefore: parsed.rowCount,
    rowsAfter: cleanedRows.length,
    cellsTrimmed,
    cellsCollapsed,
    emptyRowsRemoved: cleanedRowsAll.length - cleanedRows.length + parsed.blankRowsSkipped,
    nullsNormalized,
    warnings: [...warnings, ...tableFormulaWarnings(parsed, cleanedRows, cleanedHeaders)]
  };
}

export function convertCsvDelimiter(
  input: string,
  opts: { fromDelimiter?: string; toDelimiter: string; quoteAll?: boolean; hasHeader?: boolean }
) {
  const toDelimiter = requireDelimiter(opts.toDelimiter);
  const parsed = readCsvTable(input, {
    delimiter: opts.fromDelimiter,
    hasHeader: opts.hasHeader ?? true,
    skipEmptyLines: true
  });
  if (parsed.colCount === 0) {
    return { output: '', fromDelimiter: parsed.delimiter, toDelimiter, rowCount: 0, colCount: 0, blankRowsDropped: 0, warnings: parsed.warnings };
  }
  const output = unparseCsvData(parsed.headers, parsed.rows, {
    delimiter: toDelimiter,
    quotes: opts.quoteAll ?? false,
    header: parsed.hasHeader
  });
  return {
    output,
    fromDelimiter: parsed.delimiter,
    toDelimiter,
    rowCount: parsed.rowCount,
    colCount: parsed.colCount,
    blankRowsDropped: parsed.blankRowsSkipped,
    warnings: [...parsed.warnings, ...tableFormulaWarnings(parsed, parsed.rows)]
  };
}

export function csvToTsv(input: string, opts: { fromDelimiter?: string; quoteAll?: boolean } = {}) {
  return convertCsvDelimiter(input, { fromDelimiter: opts.fromDelimiter, toDelimiter: '\t', quoteAll: opts.quoteAll });
}

export function tsvToCsv(input: string, opts: { toDelimiter?: string; quoteAll?: boolean } = {}) {
  return convertCsvDelimiter(input, { fromDelimiter: '\t', toDelimiter: opts.toDelimiter || ',', quoteAll: opts.quoteAll });
}

export function processCsvDuplicates(
  input: string,
  opts: {
    mode: 'remove' | 'only-duplicates' | 'mark';
    columns?: string[];
    caseSensitive?: boolean;
    keep?: 'first' | 'last';
    delimiter?: string;
    hasHeader?: boolean;
  }
) {
  assertOneOf('mode', opts.mode, ['remove', 'only-duplicates', 'mark']);
  if (opts.keep !== undefined) {
    if (opts.mode !== 'remove') throw new Error('"keep" only works with the mode "remove".');
    assertOneOf('value for "keep"', opts.keep, ['first', 'last']);
  }
  const parsed = readCsvTable(input, { delimiter: opts.delimiter, hasHeader: opts.hasHeader ?? true, skipEmptyLines: true });

  const caseSensitive = opts.caseSensitive ?? true;
  const keep = opts.keep ?? 'first';
  const activeIndices = columnIndices(parsed.headers, opts.columns?.length ? opts.columns : parsed.headers);

  const keyForRow = (row: string[]) =>
    JSON.stringify(
      activeIndices.map((idx) => {
        const val = row[idx] ?? '';
        return caseSensitive ? val : val.toLowerCase();
      })
    );

  const counts = new Map<string, number>();
  const keys = parsed.rows.map(keyForRow);
  for (const k of keys) counts.set(k, (counts.get(k) ?? 0) + 1);

  const duplicateGroupCount = Array.from(counts.values()).filter((c) => c > 1).length;
  const duplicateRowCount = keys.filter((k) => (counts.get(k) ?? 0) > 1).length;

  let outHeaders = [...parsed.headers];
  let outRows: string[][] = [];
  const addedColumns: string[] = [];

  if (opts.mode === 'mark') {
    for (const name of ['_is_duplicate', '_occurrences']) addedColumns.push(freeColumnName(name, parsed.headers));
    outHeaders = [...parsed.headers, ...addedColumns];
    const seen = new Set<string>();
    outRows = parsed.rows.map((row, idx) => {
      const k = keys[idx];
      const occ = counts.get(k) ?? 1;
      const isDup = seen.has(k) ? 'true' : 'false';
      seen.add(k);
      return [...row, isDup, String(occ)];
    });
  } else if (opts.mode === 'only-duplicates') {
    outRows = parsed.rows.filter((_, idx) => (counts.get(keys[idx]) ?? 0) > 1);
  } else {
    if (keep === 'first') {
      const seen = new Set<string>();
      outRows = parsed.rows.filter((_, idx) => {
        const k = keys[idx];
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    } else {
      const seen = new Set<string>();
      const keptRev: string[][] = [];
      for (let i = parsed.rows.length - 1; i >= 0; i--) {
        const k = keys[i];
        if (!seen.has(k)) {
          seen.add(k);
          keptRev.push(parsed.rows[i]);
        }
      }
      outRows = keptRev.reverse();
    }
  }

  return {
    output: unparseCsvData(outHeaders, outRows, { delimiter: parsed.delimiter, header: parsed.hasHeader }),
    totalRows: parsed.rowCount,
    uniqueRows: counts.size,
    /** Every row that has a copy, the first one included. */
    duplicateRowCount,
    /** Copies after the first one. */
    extraCopyCount: parsed.rowCount - counts.size,
    duplicateGroupCount,
    rowsOut: outRows.length,
    rowsRemoved: parsed.rowCount - outRows.length,
    addedColumns,
    warnings: [...parsed.warnings, ...tableFormulaWarnings(parsed, outRows, outHeaders)]
  };
}

export function formatCsv(
  input: string,
  opts: {
    mode: 'rfc4180' | 'align-table' | 'quote-all' | 'minimal';
    delimiter?: string;
    hasHeader?: boolean;
    padding?: number;
    lineEnding?: '\n' | '\r\n';
  }
) {
  assertOneOf('mode', opts.mode, ['rfc4180', 'align-table', 'quote-all', 'minimal']);
  if (opts.padding !== undefined) {
    if (opts.mode !== 'align-table') throw new Error('"padding" only works with an aligned table.');
    if (!Number.isInteger(opts.padding) || opts.padding < 1 || opts.padding > 6) {
      throw new Error(`The padding must be a whole number from 1 to 6, not ${opts.padding}.`);
    }
  }
  const parsed = readCsvTable(input, { delimiter: opts.delimiter, hasHeader: opts.hasHeader ?? true, skipEmptyLines: true });
  if (parsed.colCount === 0) return { output: '', rowCount: 0, colCount: 0, warnings: parsed.warnings };
  const counts = { rowCount: parsed.rowCount, colCount: parsed.colCount };
  const newline = opts.lineEnding ?? '\n';

  if (opts.mode === 'align-table') {
    const pad = opts.padding ?? 2;
    const lines = parsed.hasHeader ? [parsed.headers, ...parsed.rows] : parsed.rows;
    const widths = parsed.headers.map(() => 0);
    lines.forEach((cells, row) => {
      cells.forEach((cell, i) => {
        if (/[\r\n]/.test(cell)) {
          throw new Error(`An aligned table cannot show a line break: line ${row + 1}, column ${JSON.stringify(parsed.headers[i])}. Use another mode.`);
        }
        widths[i] = Math.max(widths[i], visibleLength(cell));
      });
    });
    const last = widths.length - 1;
    const output = lines.map((cells) =>
      cells.map((c, i) => (i === last ? c : c + ' '.repeat(widths[i] + pad - visibleLength(c)))).join(' | ')
    );
    if (parsed.hasHeader) output.splice(1, 0, widths.map((w, i) => '-'.repeat(i === last ? w : w + pad)).join('-+-'));
    return { output: output.join(newline), ...counts, warnings: parsed.warnings };
  }

  const output = unparseCsvData(parsed.headers, parsed.rows, {
    delimiter: parsed.delimiter,
    quotes: opts.mode === 'quote-all',
    newline,
    header: parsed.hasHeader
  });
  return { output, ...counts, warnings: [...parsed.warnings, ...tableFormulaWarnings(parsed, parsed.rows)] };
}

const GRAPHEMES = new Intl.Segmenter('en', { granularity: 'grapheme' });

/** Characters as a reader sees them: an accent or a joined emoji adds nothing. */
function visibleLength(text: string): number {
  if (/^[\x20-\x7e]*$/.test(text)) return text.length;
  return Array.from(GRAPHEMES.segment(text)).length;
}

export function mergeCsvColumns(
  input: string,
  opts: {
    columns: string[];
    separator: string;
    newColumnName: string;
    dropOriginals?: boolean;
    skipEmpty?: boolean;
    delimiter?: string;
  }
) {
  if (opts.columns.length < 2) throw new Error('Name at least two columns to merge.');
  const repeated = opts.columns.find((name, i) => opts.columns.indexOf(name) !== i);
  if (repeated !== undefined) throw new Error(`The column ${JSON.stringify(repeated)} is listed more than once.`);
  const newColName = opts.newColumnName.trim();
  if (!newColName) throw new Error('Give the new column a name.');

  const parsed = readCsvTable(input, { delimiter: opts.delimiter, hasHeader: true, skipEmptyLines: true });
  const targetIndices = columnIndices(parsed.headers, opts.columns);
  if (parsed.headers.includes(newColName)) {
    throw new Error(`There is already a column ${JSON.stringify(newColName)}. Choose another name for the new column.`);
  }

  const dropSet = new Set(opts.dropOriginals ? targetIndices : []);
  const keepIndices = parsed.headers.map((_, i) => i).filter((i) => !dropSet.has(i));
  const outHeaders = [...keepIndices.map((i) => parsed.headers[i]), newColName];

  const outRows = parsed.rows.map((row) => {
    const parts = targetIndices.map((i) => row[i] ?? '');
    const filtered = opts.skipEmpty ? parts.filter((p) => p.trim() !== '') : parts;
    const mergedVal = filtered.join(opts.separator);
    return [...keepIndices.map((i) => row[i] ?? ''), mergedVal];
  });

  return {
    output: unparseCsvData(outHeaders, outRows, { delimiter: parsed.delimiter }),
    headers: outHeaders,
    mergedRows: outRows.length,
    warnings: [...parsed.warnings, ...tableFormulaWarnings(parsed, outRows, outHeaders)]
  };
}

export function handleCsvMissing(
  input: string,
  opts: {
    strategy: 'drop-row' | 'fill-value' | 'fill-mean' | 'fill-median' | 'fill-mode' | 'ffill' | 'bfill';
    fillValue?: string;
    targetColumns?: string[];
    treatAsMissing?: string[];
    delimiter?: string;
    /** For the mean and the median: how numbers are written in the file. */
    decimalSeparator?: CsvDecimalSeparator;
    /** Rounds the mean or median, 0 to 10. Without it the full precision is kept. */
    decimals?: number;
  }
) {
  const { strategy, decimals } = opts;
  assertOneOf('strategy', strategy, ['drop-row', 'fill-value', 'fill-mean', 'fill-median', 'fill-mode', 'ffill', 'bfill']);
  if ((strategy === 'fill-value') !== (opts.fillValue !== undefined)) {
    throw new Error('Give a fill value with the strategy "fill-value", and only with that one.');
  }
  const isAverage = strategy === 'fill-mean' || strategy === 'fill-median';
  if (decimals !== undefined && !isAverage) throw new Error('"decimals" only works with the strategies fill-mean and fill-median.');
  if (decimals !== undefined && (!Number.isInteger(decimals) || decimals < 0 || decimals > 10)) {
    throw new Error(`"decimals" must be a whole number from 0 to 10, not ${decimals}.`);
  }
  const separator = opts.decimalSeparator ?? 'point';
  assertOneOf('decimal separator', separator, ['point', 'comma']);

  const parsed = readCsvTable(input, { delimiter: opts.delimiter, hasHeader: true, skipEmptyLines: 'lines' });
  const warnings = [...parsed.warnings];

  // Only empty cells are missing unless the caller names other markers; NA can be a real value.
  const missingSet = new Set(['', ...(opts.treatAsMissing ?? []).map((t) => t.trim().toLowerCase())]);
  const isMissing = (v: string) => missingSet.has(v.trim().toLowerCase());

  const targetIndices = new Set(columnIndices(parsed.headers, opts.targetColumns?.length ? opts.targetColumns : parsed.headers));

  const beforePerCol = parsed.headers.map((_, cIdx) => parsed.rows.filter((r) => isMissing(r[cIdx] ?? '')).length);
  const missingBefore = beforePerCol.reduce((a, b) => a + b, 0);

  let outRows = parsed.rows.map((r) => [...r]);
  let rowsDropped = 0;
  let cellsFilled = 0;

  if (opts.strategy === 'drop-row') {
    const kept = outRows.filter((row) => {
      for (const cIdx of targetIndices) {
        if (isMissing(row[cIdx] ?? '')) return false;
      }
      return true;
    });
    rowsDropped = outRows.length - kept.length;
    outRows = kept;
  } else {
    for (const cIdx of targetIndices) {
      const nonMissing = outRows.map((r) => r[cIdx] ?? '').filter((v) => !isMissing(v));
      let fillConst: string | null = null;

      const column = JSON.stringify(parsed.headers[cIdx]);
      if (nonMissing.length === outRows.length) continue;
      if (strategy === 'fill-value') {
        fillConst = opts.fillValue as string;
      } else if (isAverage) {
        const numbers = nonMissing.map((cell) => {
          const number = parseCellNumber(cell, separator);
          if (!number) throw new Error(`${JSON.stringify(cell)} in column ${column} is not a number. Choose only numeric columns, or check the decimal separator.`);
          return number;
        });
        if (numbers.length === 0) throw new Error(`Column ${column} has no numbers to take the ${strategy === 'fill-mean' ? 'mean' : 'median'} of.`);
        const sorted = numbers.sort(compareDecimals);
        const middle = sorted.slice(Math.ceil(sorted.length / 2) - 1, Math.floor(sorted.length / 2) + 1);
        const used = strategy === 'fill-mean' ? sorted : middle;
        const sum = sumDecimals(used);
        const text = divideDecimal(sum, used.length, decimals ?? sum.scale + 15);
        fillConst = separator === 'comma' ? text.replace('.', ',') : text;
      } else if (strategy === 'fill-mode') {
        const freq = new Map<string, number>();
        for (const v of nonMissing) freq.set(v, (freq.get(v) ?? 0) + 1);
        const bestCount = Array.from(freq.values()).reduce((a, b) => Math.max(a, b), 0);
        const best = Array.from(freq.keys()).filter((v) => freq.get(v) === bestCount);
        if (best.length === 0) throw new Error(`Column ${column} has no values to take the most common one of.`);
        fillConst = best[0];
        if (best.length > 1) {
          warnings.push(
            `Column ${column}: ${best.length} values are equally common (${best.slice(0, 5).map((v) => JSON.stringify(v)).join(', ')}); the one seen first was used.`
          );
        }
      }

      if (fillConst !== null) {
        for (const row of outRows) {
          if (isMissing(row[cIdx] ?? '')) {
            row[cIdx] = fillConst;
            cellsFilled++;
          }
        }
      } else if (opts.strategy === 'ffill') {
        let lastValid = '';
        let hasValid = false;
        for (const row of outRows) {
          if (!isMissing(row[cIdx] ?? '')) {
            lastValid = row[cIdx];
            hasValid = true;
          } else if (hasValid) {
            row[cIdx] = lastValid;
            cellsFilled++;
          }
        }
      } else if (opts.strategy === 'bfill') {
        let nextValid = '';
        let hasValid = false;
        for (let i = outRows.length - 1; i >= 0; i--) {
          if (!isMissing(outRows[i][cIdx] ?? '')) {
            nextValid = outRows[i][cIdx];
            hasValid = true;
          } else if (hasValid) {
            outRows[i][cIdx] = nextValid;
            cellsFilled++;
          }
        }
      }
    }
  }

  const afterPerCol = parsed.headers.map((_, cIdx) => outRows.filter((r) => isMissing(r[cIdx] ?? '')).length);
  const missingAfter = afterPerCol.reduce((a, b) => a + b, 0);
  const unfilled = Array.from(targetIndices).reduce((sum, i) => sum + afterPerCol[i], 0);
  if (strategy === 'ffill' || strategy === 'bfill') {
    if (unfilled > 0) warnings.push(`${unfilled} cell(s) are still missing, because there is no value ${strategy === 'ffill' ? 'above' : 'below'} them.`);
  }

  return {
    output: unparseCsvData(parsed.headers, outRows, { delimiter: parsed.delimiter }),
    missingBefore,
    missingAfter,
    rowsDropped,
    /** Empty lines left out while reading, which are not in rowsDropped. */
    blankRowsDropped: parsed.blankRowsSkipped,
    cellsFilled,
    perColumnMissing: parsed.headers.map((column, idx) => ({
      column,
      before: beforePerCol[idx],
      after: afterPerCol[idx]
    })),
    warnings: [...warnings, ...tableFormulaWarnings(parsed, outRows)]
  };
}

export type CsvFilterOperator =
  | 'none'
  | 'contains'
  | 'not-contains'
  | 'equals'
  | 'not-equals'
  | 'starts-with'
  | 'ends-with'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'is-empty'
  | 'not-empty'
  | 'regex';

export interface CsvSortFilterOptions {
  delimiter?: string;
  filterColumn?: string;
  filterOp?: CsvFilterOperator;
  filterValue?: string;
  caseSensitive?: boolean;
  sortColumn?: string;
  sortDir?: 'none' | 'asc' | 'desc';
  sortType?: 'auto' | 'text' | 'number' | 'date';
  /** How numbers are written in the file and in filterValue. */
  decimalSeparator?: CsvDecimalSeparator;
}

// One fixed collation, so that the order does not depend on the computer: case and accents are ignored, digits count by value.
const TEXT_COLLATOR = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

const FILTER_OPERATORS: readonly CsvFilterOperator[] = [
  'none', 'contains', 'not-contains', 'equals', 'not-equals', 'starts-with', 'ends-with',
  'gt', 'gte', 'lt', 'lte', 'is-empty', 'not-empty', 'regex'
];

export function sortFilterCsv(input: string, opts: CsvSortFilterOptions = {}) {
  const filterOp = opts.filterOp ?? 'none';
  const sortDir = opts.sortDir ?? 'none';
  const separator = opts.decimalSeparator ?? 'point';
  assertOneOf('filter operator', filterOp, FILTER_OPERATORS);
  assertOneOf('sort direction', sortDir, ['none', 'asc', 'desc']);
  assertOneOf('sort type', opts.sortType ?? 'auto', ['auto', 'text', 'number', 'date']);
  assertOneOf('decimal separator', separator, ['point', 'comma']);
  if ((filterOp !== 'none') !== Boolean(opts.filterColumn)) throw new Error('A filter needs both a filter column and a filter operator.');
  if ((sortDir !== 'none') !== Boolean(opts.sortColumn)) throw new Error('A sort needs both a sort column and a sort direction.');
  if (opts.filterValue === undefined && !['none', 'is-empty', 'not-empty'].includes(filterOp)) {
    throw new Error(`The filter operator "${filterOp}" needs a filter value.`);
  }

  const parsed = readCsvTable(input, { delimiter: opts.delimiter, hasHeader: true, skipEmptyLines: true });
  const warnings = [...parsed.warnings];
  let table = parsed.rows.map((row, i) => ({ row, number: parsed.rowNumbers[i] }));
  let nonNumericCells = 0;
  let textCollation: string | undefined;

  if (filterOp !== 'none') {
    const [colIdx] = columnIndices(parsed.headers, [opts.filterColumn as string]);
    const cells = parsed.rows.map((row) => row[colIdx]);
    const keep = filterCells(cells, filterOp, opts.filterValue ?? '', opts.caseSensitive ?? false, separator);
    table = table.filter((_, i) => keep[i]);
    if (['gt', 'gte', 'lt', 'lte'].includes(filterOp)) {
      const bad = cells.filter((cell) => cell.trim() !== '' && !parseCellNumber(cell, separator));
      nonNumericCells = bad.length;
      if (bad.length > 0) {
        warnings.push(`${bad.length} cell(s) in column ${JSON.stringify(opts.filterColumn)} are not numbers, for example ${JSON.stringify(bad[0])}, and did not match.`);
      }
    }
  }

  if (sortDir !== 'none') {
    const [colIdx] = columnIndices(parsed.headers, [opts.sortColumn as string]);
    const entries = table.map((entry) => ({ ...entry, cell: entry.row[colIdx].trim() }));
    const filled = entries.filter((entry) => entry.cell !== '');
    const allNumbers = filled.length > 0 && filled.every((entry) => parseCellNumber(entry.cell, separator));
    const sortType = opts.sortType && opts.sortType !== 'auto' ? opts.sortType : allNumbers ? 'number' : 'text';
    let compare: (a: string, b: string) => number;

    if (sortType === 'text') {
      compare = TEXT_COLLATOR.compare;
      textCollation = 'en, ignoring case and accents, digits by value';
    } else {
      const order = new Map<string, Decimal>();
      const kinds = new Map<string, string>();
      for (const { cell, number } of filled) {
        const moment = sortType === 'date' ? parseIsoMoment(cell) : null;
        const value = sortType === 'date' ? moment && { digits: moment.order, scale: 0 } : parseCellNumber(cell, separator);
        if (!value) {
          const wanted = sortType === 'date' ? 'an ISO date such as 2025-01-31' : 'a number';
          throw new Error(`${JSON.stringify(cell)} in record ${number} is not ${wanted}, so the column ${JSON.stringify(opts.sortColumn)} cannot be sorted as ${sortType}.`);
        }
        order.set(cell, value);
        if (moment) kinds.set(moment.kind, cell);
      }
      if (kinds.size > 1) {
        throw new Error(`The column mixes dates, times without an offset and times with one (${Array.from(kinds.values()).join(', ')}), which have no common order.`);
      }
      if (filled.length < entries.length) {
        warnings.push(`${entries.length - filled.length} empty cell(s) were sorted as the lowest value.`);
      }
      compare = (a, b) => {
        const [x, y] = [order.get(a), order.get(b)];
        return x && y ? compareDecimals(x, y) : Number(Boolean(x)) - Number(Boolean(y));
      };
    }
    const direction = sortDir === 'desc' ? -1 : 1;
    table = entries.sort((a, b) => direction * compare(a.cell, b.cell));
  }

  const rows = table.map((entry) => entry.row);
  return {
    output: unparseCsvData(parsed.headers, rows, { delimiter: parsed.delimiter }),
    totalRows: parsed.rowCount,
    matchedRows: rows.length,
    headers: parsed.headers,
    rows,
    nonNumericCells,
    textCollation,
    warnings: [...warnings, ...tableFormulaWarnings(parsed, rows)]
  };
}

function filterCells(
  cells: string[],
  operator: CsvFilterOperator,
  wanted: string,
  caseSensitive: boolean,
  separator: CsvDecimalSeparator
): boolean[] {
  const fold = (text: string) => (caseSensitive ? text : text.toLowerCase());
  const needle = fold(wanted);
  switch (operator) {
    case 'contains':
      return cells.map((cell) => fold(cell).includes(needle));
    case 'not-contains':
      return cells.map((cell) => !fold(cell).includes(needle));
    case 'equals':
      return cells.map((cell) => fold(cell) === needle);
    case 'not-equals':
      return cells.map((cell) => fold(cell) !== needle);
    case 'starts-with':
      return cells.map((cell) => fold(cell).startsWith(needle));
    case 'ends-with':
      return cells.map((cell) => fold(cell).endsWith(needle));
    case 'is-empty':
      return cells.map((cell) => cell.trim() === '');
    case 'not-empty':
      return cells.map((cell) => cell.trim() !== '');
    case 'regex':
      return testPattern(compilePattern(wanted, caseSensitive ? '' : 'i'), cells);
    case 'gt':
    case 'gte':
    case 'lt':
    case 'lte': {
      const limit = parseCellNumber(wanted, separator);
      if (!limit) throw new Error(`The filter value ${JSON.stringify(wanted)} is not a number with a decimal ${separator}.`);
      return cells.map((cell) => {
        const value = parseCellNumber(cell, separator);
        if (!value) return false;
        const order = compareDecimals(value, limit);
        return operator.startsWith('g') ? order > 0 || (operator === 'gte' && order === 0) : order < 0 || (operator === 'lte' && order === 0);
      });
    }
    default:
      return cells.map(() => true);
  }
}

export function splitCsvColumn(
  input: string,
  opts: {
    column: string;
    splitBy: string;
    useRegex?: boolean;
    newColumns?: string[];
    maxParts?: number;
    dropOriginal?: boolean;
    trimParts?: boolean;
    delimiter?: string;
  }
) {
  if (!opts.splitBy) throw new Error('Give the separator to split by; it cannot be empty.');
  const newColumns = opts.newColumns?.length ? opts.newColumns.map((name) => name.trim()) : undefined;
  if (newColumns?.includes('')) throw new Error('Every new column needs a name.');
  const maxParts = opts.maxParts ?? newColumns?.length ?? 2;
  if (!Number.isInteger(maxParts) || maxParts < 2 || maxParts > 12) {
    throw new Error(`The number of parts must be a whole number from 2 to 12, not ${maxParts}.`);
  }
  if (newColumns && newColumns.length !== maxParts) {
    throw new Error(`There are ${newColumns.length} new column names but the number of parts is ${maxParts}. They must be equal.`);
  }
  const pattern = opts.useRegex ? compilePattern(opts.splitBy) : new RegExp(opts.splitBy.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&'), 'u');
  if (opts.useRegex && (new RegExp(`${opts.splitBy}|`, 'u').exec('')?.length ?? 1) > 1) {
    throw new Error('The pattern has a capture group, which would add the matched text as a part. Write (?:...) instead of (...).');
  }

  const parsed = readCsvTable(input, { delimiter: opts.delimiter, hasHeader: true, skipEmptyLines: true });
  const [colIdx] = columnIndices(parsed.headers, [opts.column]);
  const trimParts = opts.trimParts ?? true;
  const cells = parsed.rows.map((row) => row[colIdx]);
  const split = patternSplitter(pattern, maxParts);
  // A plain separator cannot run away, so it needs no time limit.
  const splitRows = (opts.useRegex ? mapWithPattern(pattern, cells, split) : cells.map(split)).map((parts) =>
    trimParts ? parts.map((part) => part.trim()) : parts
  );

  const actualPartCount = newColumns?.length ?? splitRows.reduce((m, p) => Math.max(m, p.length), 2);
  const generatedColumns = newColumns ?? Array.from({ length: actualPartCount }, (_, i) => `${opts.column}_${i + 1}`);
  const otherHeaders = parsed.headers.filter((_, i) => i !== colIdx || !opts.dropOriginal);
  const clash = generatedColumns.find((name, i) => otherHeaders.includes(name) || generatedColumns.indexOf(name) !== i);
  if (clash !== undefined) throw new Error(`The column name ${JSON.stringify(clash)} would occur twice. Choose other names for the new columns.`);

  const outHeaders: string[] = [];
  parsed.headers.forEach((h, i) => {
    if (i === colIdx) {
      if (!opts.dropOriginal) outHeaders.push(h);
      outHeaders.push(...generatedColumns);
    } else {
      outHeaders.push(h);
    }
  });

  const outRows = parsed.rows.map((row, rIdx) => {
    const outRow: string[] = [];
    row.forEach((cell, i) => {
      if (i === colIdx) {
        if (!opts.dropOriginal) outRow.push(cell);
        for (let p = 0; p < actualPartCount; p++) {
          outRow.push(splitRows[rIdx][p] ?? '');
        }
      } else {
        outRow.push(cell);
      }
    });
    return outRow;
  });

  return {
    output: unparseCsvData(outHeaders, outRows, { delimiter: parsed.delimiter }),
    headers: outHeaders,
    generatedColumns,
    rowCount: outRows.length,
    warnings: [...parsed.warnings, ...tableFormulaWarnings(parsed, outRows, outHeaders)]
  };
}

const textNode = (text: string): JsonNode => ({ kind: 'scalar', raw: JSON.stringify(text), offset: 0 });

/** null, true, false and numbers become JSON values; a number that would lose digits stays text. */
function typedCellNode(cell: string): JsonNode {
  const text = cell.trim();
  const isNumber = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(text) && isExactNumber(text);
  return isNumber || ['null', 'true', 'false'].includes(text) ? { kind: 'scalar', raw: text, offset: 0 } : textNode(cell);
}

/** The result is written from nodes, because JavaScript objects move number-like names to the front. */
export function csvToJson(
  input: string,
  opts: {
    delimiter?: string;
    hasHeader?: boolean;
    format?: 'array-of-objects' | '2d-array' | 'keyed-object' | 'ndjson';
    keyColumn?: string;
    /** Off by default: values stay text, so 02134 and 1.50 survive. */
    parseTypes?: boolean;
    /** Spaces (0 to 10) or the indent text itself. */
    indent?: number | string;
  } = {}
) {
  const format = opts.format ?? 'array-of-objects';
  assertOneOf('format', format, ['array-of-objects', '2d-array', 'keyed-object', 'ndjson']);
  if ((format === 'keyed-object') !== Boolean(opts.keyColumn)) {
    throw new Error('Give a key column with the format "keyed-object", and only with that one.');
  }
  if (format === 'ndjson' && opts.indent !== undefined) throw new Error('"ndjson" has one record per line, so it takes no indent.');
  const { indent = 2 } = opts;
  if (typeof indent === 'number' ? !Number.isInteger(indent) || indent < 0 || indent > 10 : !/^[ \t]*$/.test(indent)) {
    throw new Error(`The indent must be a whole number from 0 to 10, or spaces or tabs, not ${JSON.stringify(indent)}.`);
  }
  const indentText = typeof indent === 'number' ? ' '.repeat(indent) : indent;

  const parsed = readCsvTable(input, { delimiter: opts.delimiter, hasHeader: opts.hasHeader ?? true, skipEmptyLines: true });
  const warnings = [...parsed.warnings, ...tableFormulaWarnings(parsed, parsed.rows)];
  const cellNode = opts.parseTypes ? typedCellNode : textNode;
  const entry = (key: string, value: JsonNode): JsonEntry => ({ key, rawKey: JSON.stringify(key), value });
  const result = (node: JsonNode) => ({ output: renderJsonNode(node, indentText), recordCount: parsed.rowCount, warnings });

  if (format === '2d-array') {
    const lines = parsed.rows.map((row): JsonNode => ({ kind: 'array', items: row.map(cellNode) }));
    if (parsed.hasHeader && parsed.colCount > 0) lines.unshift({ kind: 'array', items: parsed.headers.map(textNode) });
    return result({ kind: 'array', items: lines });
  }

  const objects = parsed.rows.map((row): JsonNode => ({
    kind: 'object',
    entries: parsed.headers.map((name, i) => entry(name, cellNode(row[i])))
  }));

  if (format === 'ndjson') {
    return { output: objects.map((node) => renderJsonNode(node)).join('\n'), recordCount: objects.length, warnings };
  }

  if (format === 'keyed-object') {
    const keyIdx = parsed.colCount === 0 ? 0 : columnIndices(parsed.headers, [opts.keyColumn as string])[0];
    const seen = new Set<string>();
    const entries = objects.map((node, i) => {
      const key = parsed.rows[i][keyIdx];
      if (seen.has(key)) {
        throw new Error(`The key ${JSON.stringify(key)} occurs again in record ${parsed.rowNumbers[i]}, and would replace the earlier record. Choose a key column without repeats.`);
      }
      seen.add(key);
      return entry(key, node);
    });
    return result({ kind: 'object', entries });
  }

  return result({ kind: 'array', items: objects });
}

export interface CsvValidationIssue {
  severity: 'error' | 'warning';
  /** Record number. A quoted cell with line breaks makes it differ from the line number in the file. */
  row?: number;
  column?: string;
  message: string;
}

export interface CsvValidationResult {
  valid: boolean;
  errors: CsvValidationIssue[];
  warnings: CsvValidationIssue[];
  summary: {
    rowCount: number;
    colCount: number;
    delimiter: string;
    hasBom: boolean;
    jaggedRowCount: number;
    emptyCellCount: number;
  };
}

export function validateCsv(
  input: string,
  opts: {
    delimiter?: string;
    hasHeader?: boolean;
    requireUniqueHeaders?: boolean;
    allowEmptyCells?: boolean;
    minColumns?: number;
    maxColumns?: number;
  } = {}
): CsvValidationResult {
  for (const [name, count] of [['minimum', opts.minColumns], ['maximum', opts.maxColumns]] as const) {
    if (count !== undefined && (!Number.isInteger(count) || count < 1)) {
      throw new Error(`The ${name} number of columns must be a whole number of at least 1, not ${count}.`);
    }
  }
  if (opts.minColumns !== undefined && opts.maxColumns !== undefined && opts.minColumns > opts.maxColumns) {
    throw new Error(`The minimum of ${opts.minColumns} columns is above the maximum of ${opts.maxColumns}.`);
  }
  const errors: CsvValidationIssue[] = [];
  const warnings: CsvValidationIssue[] = [];

  const hasBom = input.startsWith('\uFEFF');
  const { body: cleanText, delimiter: askedDelimiter, linesBefore, warnings: sepWarnings } = readSepLine(hasBom ? input.slice(1) : input, opts.delimiter);
  for (const message of sepWarnings) warnings.push({ severity: 'warning', row: 1, message });

  if (!cleanText.trim()) {
    errors.push({ severity: 'error', message: 'CSV input is empty.' });
    return {
      valid: false,
      errors,
      warnings,
      summary: { rowCount: 0, colCount: 0, delimiter: ',', hasBom: false, jaggedRowCount: 0, emptyCellCount: 0 }
    };
  }

  const hasHeader = opts.hasHeader ?? true;
  const { records: rows, delimiter, errors: parseErrors } = readWithDelimiter(cleanText, askedDelimiter, linesBefore);
  const expectedCols = rows[0]?.length ?? 0;

  for (const { row, code, message } of parseErrors) errors.push({ severity: 'error', row, message: `${code}: ${message}` });
  if (rows.every((record) => record.length === 1)) {
    warnings.push({ severity: 'warning', message: 'Only one column was found. If the data has more, the delimiter is wrong.' });
  }

  if (hasBom) {
    warnings.push({ severity: 'warning', row: 1, message: 'UTF-8 BOM detected at start of file.' });
  }

  if (hasHeader && rows.length > 0) {
    const headerRow = linesBefore + 1;
    const hdr = rows[0];
    const seen = new Map<string, number>();
    hdr.forEach((colName, idx) => {
      const trimmed = colName.trim();
      if (!trimmed) {
        errors.push({ severity: 'error', row: headerRow, message: `Header column #${idx + 1} is empty.` });
      }
      if (opts.requireUniqueHeaders ?? true) {
        const prev = seen.get(trimmed);
        if (prev !== undefined && trimmed) {
          errors.push({ severity: 'error', row: headerRow, column: trimmed, message: `Duplicate header "${trimmed}" (first seen at column #${prev + 1}).` });
        } else {
          seen.set(trimmed, idx);
        }
      }
    });
  }

  if (opts.minColumns && expectedCols < opts.minColumns) {
    errors.push({ severity: 'error', message: `Expected at least ${opts.minColumns} columns, found ${expectedCols}.` });
  }
  if (opts.maxColumns && expectedCols > opts.maxColumns) {
    errors.push({ severity: 'error', message: `Expected at most ${opts.maxColumns} columns, found ${expectedCols}.` });
  }

  let jaggedRowCount = 0;
  let emptyCellCount = 0;
  const startRow = hasHeader ? 1 : 0;

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    const number = linesBefore + r + 1;
    if (row.length !== expectedCols) {
      jaggedRowCount++;
      errors.push({
        severity: 'error',
        row: number,
        message: `Record ${number} has ${row.length} field(s) where ${expectedCols} are expected${isBlankRecord(row) ? ' (blank line)' : ''}.`
      });
    }
    row.forEach((cell, cIdx) => {
      if (String(cell ?? '').trim() === '') {
        emptyCellCount++;
        if (opts.allowEmptyCells === false) {
          errors.push({
            severity: 'error',
            row: number,
            column: rows[0]?.[cIdx] || `col_${cIdx + 1}`,
            message: `Empty cell in record ${number}, column "${rows[0]?.[cIdx] || `col_${cIdx + 1}`}".`
          });
        }
      }
    });
  }

  if (emptyCellCount > 0 && opts.allowEmptyCells !== false) {
    warnings.push({ severity: 'warning', message: `${emptyCellCount} empty cell(s) detected across dataset.` });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    summary: {
      rowCount: Math.max(0, rows.length - startRow),
      colCount: expectedCols,
      delimiter,
      hasBom,
      jaggedRowCount,
      emptyCellCount
    }
  };
}

export type ChartKind = 'bar' | 'line' | 'pie' | 'scatter';
export type ChartAggregation = 'none' | 'sum' | 'avg' | 'count';

export interface CsvChartSeries {
  name: string;
  values: number[];
}

export interface CsvChartDataset {
  labels: string[];
  xNumeric?: number[];
  series: CsvChartSeries[];
  minValue: number;
  maxValue: number;
}

export function buildChartDataFromCsv(
  input: string,
  opts: {
    xColumn: string;
    yColumns: string[];
    chartType: ChartKind;
    aggregation?: ChartAggregation;
    maxPoints?: number;
    delimiter?: string;
  }
): CsvChartDataset {
  const parsed = parseCsvData(input, { delimiter: opts.delimiter, hasHeader: true, skipEmptyLines: true });
  if (parsed.colCount === 0 || parsed.rowCount === 0) {
    return { labels: [], series: [], minValue: 0, maxValue: 0 };
  }

  const xIdx = parsed.headers.indexOf(opts.xColumn);
  const resolvedXIdx = xIdx >= 0 ? xIdx : 0;
  const yIndices = opts.yColumns
    .map((c) => ({ name: c, idx: parsed.headers.indexOf(c) }))
    .filter((entry) => entry.idx >= 0);

  if (yIndices.length === 0) {
    const fallbackIdx = parsed.headers.findIndex((_, i) => i !== resolvedXIdx);
    if (fallbackIdx >= 0) yIndices.push({ name: parsed.headers[fallbackIdx], idx: fallbackIdx });
    else yIndices.push({ name: parsed.headers[0], idx: 0 });
  }

  const agg = opts.aggregation ?? 'none';
  const maxPoints = opts.maxPoints ?? 60;

  let labels: string[] = [];
  let series: CsvChartSeries[] = [];
  let xNumeric: number[] | undefined;

  if (agg !== 'none' && opts.chartType !== 'scatter') {
    const groups = new Map<string, number[][]>();
    for (const row of parsed.rows) {
      const label = (row[resolvedXIdx] ?? '').trim() || '(empty)';
      if (!groups.has(label)) groups.set(label, yIndices.map(() => []));
      const bucket = groups.get(label)!;
      yIndices.forEach((y, sIdx) => {
        const num = Number((row[y.idx] ?? '').trim());
        if (Number.isFinite(num) && (row[y.idx] ?? '').trim() !== '') {
          bucket[sIdx].push(num);
        } else if (agg === 'count') {
          bucket[sIdx].push(1);
        }
      });
    }
    const entries = Array.from(groups.entries()).slice(0, maxPoints);
    labels = entries.map(([k]) => k);
    series = yIndices.map((y, sIdx) => ({
      name: agg === 'count' ? `${y.name} (count)` : y.name,
      values: entries.map(([, bucket]) => {
        const arr = bucket[sIdx];
        if (agg === 'count') return arr.length;
        if (arr.length === 0) return 0;
        const sum = arr.reduce((a, b) => a + b, 0);
        return agg === 'avg' ? Number((sum / arr.length).toFixed(4)) : Number(sum.toFixed(4));
      })
    }));
  } else {
    const slice = parsed.rows.slice(0, maxPoints);
    labels = slice.map((r, i) => (r[resolvedXIdx] ?? '').trim() || `Row ${i + 1}`);
    if (opts.chartType === 'scatter') {
      xNumeric = slice.map((r, i) => {
        const n = Number((r[resolvedXIdx] ?? '').trim());
        return Number.isFinite(n) && (r[resolvedXIdx] ?? '').trim() !== '' ? n : i + 1;
      });
    }
    series = yIndices.map((y) => ({
      name: y.name,
      values: slice.map((r) => {
        const n = Number((r[y.idx] ?? '').trim());
        return Number.isFinite(n) ? n : 0;
      })
    }));
  }

  const allVals = series.flatMap((s) => s.values);
  const minValue = allVals.length ? Math.min(0, ...allVals) : 0;
  const maxValue = allVals.length ? Math.max(...allVals) : 0;

  return { labels, xNumeric, series, minValue, maxValue };
}

// ============================================================================
// JSON Engine (Formatting, Validation, YAML/CSV, Diff, Schema Draft-07/2020-12)
// ============================================================================

export interface JsonMetrics {
  valid: boolean;
  byteSize: number;
  charCount: number;
  lineCount: number;
  keyCount: number;
  maxDepth: number;
  nodeCount: number;
  objectCount: number;
  arrayCount: number;
  primitiveCount: number;
  rootType: string;
}

export interface JsonValidationResult {
  valid: boolean;
  value?: unknown;
  error?: {
    message: string;
    line: number;
    column: number;
    offset: number;
    snippet: string;
  };
  /** Keys that occur more than once in one object. JSON.parse keeps only the last value of each. */
  duplicateKeys: Array<{ key: string; path: string; line: number; column: number }>;
  metrics: JsonMetrics;
}

/** A parsed document that keeps numbers and strings as written, and every key in its place. */
export type JsonNode =
  | { kind: 'object'; entries: JsonEntry[] }
  | { kind: 'array'; items: JsonNode[] }
  | { kind: 'scalar'; raw: string; offset: number };

export interface JsonEntry {
  key: string;
  rawKey: string;
  value: JsonNode;
}

interface JsonScan {
  text: string;
  root: JsonNode;
  duplicates: Array<{ key: string; path: string; offset: number }>;
  maxDepth: number;
  objectCount: number;
  arrayCount: number;
  keyCount: number;
  nodeCount: number;
}

class JsonSyntaxError extends Error {
  offset: number;
  constructor(offset: number) {
    super(`Invalid JSON at offset ${offset}`);
    this.offset = offset;
  }
}

const MAX_JSON_DEPTH = 1000;

function stripBom(text: string): string {
  return text.startsWith('\uFEFF') ? text.slice(1) : text;
}

function lineAndColumn(text: string, offset: number): { line: number; column: number } {
  let line = 1;
  let lineStart = 0;
  for (let i = text.indexOf('\n'); i >= 0 && i < offset; i = text.indexOf('\n', i + 1)) {
    line++;
    lineStart = i + 1;
  }
  return { line, column: offset - lineStart + 1 };
}

function jsonPathSegment(key: string): string {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? `.${key}` : `[${JSON.stringify(key)}]`;
}

/** Strict RFC 8259 scan without recursion. Throws JsonSyntaxError at the first character that does not fit. */
function scanJson(text: string): JsonScan {
  const stack: Array<{ node: Extract<JsonNode, { kind: 'object' | 'array' }>; keys: Set<string> }> = [];
  const duplicates: JsonScan['duplicates'] = [];
  const numberRe = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
  let root: JsonNode | undefined;
  let pendingKey: { key: string; rawKey: string } = { key: '', rawKey: '""' };
  let maxDepth = 1;
  let objectCount = 0;
  let arrayCount = 0;
  let keyCount = 0;
  let nodeCount = 0;
  let i = 0;

  const skipWs = () => {
    while (text[i] === ' ' || text[i] === '\t' || text[i] === '\n' || text[i] === '\r') i++;
  };
  const readString = (): string => {
    const start = i;
    if (text[i] !== '"') throw new JsonSyntaxError(i);
    for (i++; ; i++) {
      const code = text.charCodeAt(i);
      if (code === 34) return text.slice(start, ++i);
      if (!(code >= 32)) throw new JsonSyntaxError(i); // control character or end of input
      if (code === 92) {
        i++;
        if (text[i] === 'u') {
          if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 1, i + 5))) throw new JsonSyntaxError(i);
          i += 4;
        } else if (i >= text.length || !'"\\/bfnrt'.includes(text[i])) {
          throw new JsonSyntaxError(i);
        }
      }
    }
  };
  const readKey = () => {
    skipWs();
    const offset = i;
    const rawKey = readString();
    const key = JSON.parse(rawKey) as string;
    const { keys } = stack[stack.length - 1];
    if (keys.has(key)) {
      let path = '$';
      for (const { node } of stack.slice(0, -1)) {
        path += node.kind === 'array' ? `[${node.items.length - 1}]` : jsonPathSegment(node.entries[node.entries.length - 1].key);
      }
      duplicates.push({ key, path: path + jsonPathSegment(key), offset });
    }
    keys.add(key);
    keyCount++;
    pendingKey = { key, rawKey };
    skipWs();
    if (text[i] !== ':') throw new JsonSyntaxError(i);
    i++;
  };
  const place = (node: JsonNode) => {
    nodeCount++;
    maxDepth = Math.max(maxDepth, stack.length + 1);
    const parent = stack[stack.length - 1]?.node;
    if (!parent) root = node;
    else if (parent.kind === 'array') parent.items.push(node);
    else parent.entries.push({ ...pendingKey, value: node });
  };

  for (;;) {
    skipWs();
    const ch = text[i];
    if (ch === '{' || ch === '[') {
      const node: JsonNode = ch === '{' ? { kind: 'object', entries: [] } : { kind: 'array', items: [] };
      if (ch === '{') objectCount++;
      else arrayCount++;
      place(node);
      stack.push({ node, keys: new Set() });
      i++;
      skipWs();
      if (text[i] !== (ch === '{' ? '}' : ']')) {
        if (ch === '{') readKey();
        continue;
      }
    } else {
      const offset = i;
      if (ch === '"') {
        readString();
      } else {
        numberRe.lastIndex = i;
        const literal = ['true', 'false', 'null'].find((word) => text.startsWith(word, offset)) ?? numberRe.exec(text)?.[0];
        if (!literal) throw new JsonSyntaxError(i);
        i += literal.length;
      }
      place({ kind: 'scalar', raw: text.slice(offset, i), offset });
    }

    // After a value: close containers until a comma asks for the next one.
    for (;;) {
      skipWs();
      const top = stack[stack.length - 1]?.node;
      if (!top) {
        if (i < text.length) throw new JsonSyntaxError(i);
        return { text, root: root as JsonNode, duplicates, maxDepth, objectCount, arrayCount, keyCount, nodeCount };
      }
      if (text[i] === (top.kind === 'object' ? '}' : ']')) {
        i++;
        stack.pop();
        continue;
      }
      if (text[i] !== ',') throw new JsonSyntaxError(i);
      i++;
      if (top.kind === 'object') readKey();
      break;
    }
  }
}

/** Parses JSON into nodes. Throws on invalid JSON, duplicate keys and extreme nesting. */
export function parseJsonNodes(input: string): JsonNode {
  return scanJsonStrict(input).root;
}

function scanJsonStrict(input: string): JsonScan {
  const check = validateJson(input);
  if (check.error) {
    throw new Error(`Invalid JSON at line ${check.error.line}, column ${check.error.column}: ${check.error.message}`);
  }
  if (check.duplicateKeys.length > 0) {
    const { key, path, line, column } = check.duplicateKeys[0];
    const more = check.duplicateKeys.length > 1 ? ` ${check.duplicateKeys.length - 1} more duplicate key(s) follow.` : '';
    throw new Error(`Duplicate key ${JSON.stringify(key)} at line ${line}, column ${column} (${path}). Remove or rename one of them.${more}`);
  }
  const scan = scanJson(stripBom(input));
  if (scan.maxDepth > MAX_JSON_DEPTH) {
    throw new Error(`The JSON is nested ${scan.maxDepth} levels deep; the limit is ${MAX_JSON_DEPTH}.`);
  }
  return scan;
}

/**
 * JSON.parse that never changes data: duplicate keys are an error, and so is a number
 * that a JavaScript number cannot hold exactly (9007199254740993, 1e400).
 */
export function parseJsonExact(input: string): unknown {
  const { text, root } = scanJsonStrict(input);
  const visit = (node: JsonNode) => {
    if (node.kind === 'array') node.items.forEach(visit);
    else if (node.kind === 'object') node.entries.forEach((entry) => visit(entry.value));
    else if (/^[-\d]/.test(node.raw) && !isExactNumber(node.raw)) {
      const { line, column } = lineAndColumn(text, node.offset);
      throw new Error(
        `The number ${node.raw} at line ${line}, column ${column} cannot be kept exactly (it would become ${Number(node.raw)}). Write it as a string.`
      );
    }
  };
  visit(root);
  return JSON.parse(text);
}

function parseNamedJson(name: string, input: string): unknown {
  try {
    return parseJsonExact(input);
  } catch (err) {
    throw new Error(`${name} JSON: ${(err as Error).message}`);
  }
}

/** One spelling per value: sign, significant digits, exponent. 1.0, 1 and 10e-1 give the same text. */
function canonicalNumber(text: string): string {
  const match = /^([+-]?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(text);
  if (!match) return text;
  const digits = (match[2] + (match[3] ?? '')).replace(/^0+/, '');
  const significant = digits.replace(/0+$/, '');
  if (!significant) return '0';
  const exponent = Number(match[4] ?? 0) - (match[3]?.length ?? 0) + digits.length - significant.length;
  return `${match[1] === '-' ? '-' : ''}${significant}e${exponent}`;
}

/** True when the decimal text survives a round trip through a JavaScript number. */
export function isExactNumber(text: string): boolean {
  const n = Number(text);
  return Number.isFinite(n) && canonicalNumber(text) === canonicalNumber(String(n));
}

/** An exact decimal: digits x 10^-scale. */
export interface Decimal {
  digits: bigint;
  scale: number;
}

/** Reads a plain decimal or scientific number exactly. Returns null for anything else, or an exponent beyond +/-400. */
export function parseDecimal(text: string): Decimal | null {
  const match = /^([+-]?\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(text);
  const exponent = Number(match?.[3] ?? 0);
  if (!match || Math.abs(exponent) > 400) return null;
  const fraction = match[2] ?? '';
  const scale = fraction.length - exponent;
  const digits = BigInt(match[1] + fraction);
  return scale >= 0 ? { digits, scale } : { digits: digits * 10n ** BigInt(-scale), scale: 0 };
}

function digitsAtScale(value: Decimal, scale: number): bigint {
  return value.digits * 10n ** BigInt(scale - value.scale);
}

function compareDecimals(a: Decimal, b: Decimal): number {
  const scale = Math.max(a.scale, b.scale);
  const [x, y] = [digitsAtScale(a, scale), digitsAtScale(b, scale)];
  return x < y ? -1 : x > y ? 1 : 0;
}

function sumDecimals(values: Decimal[]): Decimal {
  const scale = values.reduce((m, v) => Math.max(m, v.scale), 0);
  return { digits: values.reduce((sum, v) => sum + digitsAtScale(v, scale), 0n), scale };
}

/** value / divisor as decimal text, rounded half away from zero, without trailing zeros. */
function divideDecimal(value: Decimal, divisor: number | bigint, decimals: number): string {
  const negative = value.digits < 0n;
  const numerator = (negative ? -value.digits : value.digits) * 10n ** BigInt(decimals);
  const denominator = BigInt(divisor) * 10n ** BigInt(value.scale);
  const rounded = (2n * numerator + denominator) / (2n * denominator);
  const digits = rounded.toString().padStart(decimals + 1, '0');
  const text = decimals === 0 ? digits : `${digits.slice(0, -decimals)}.${digits.slice(-decimals)}`.replace(/\.?0+$/, '');
  return negative && rounded !== 0n ? `-${text}` : text;
}

const exactDecimal = (value: number) => parseDecimal(String(value)) as Decimal;

/** The JavaScript number nearest to value / divisor, rounded once. */
function toNumber(value: Decimal, divisor: number | bigint = 1): number {
  return Number(divideDecimal(value, divisor, value.scale + 25 + String(divisor).length));
}

/** The exact total of weight x value. */
function combine(...terms: Array<[weight: number | bigint, value: number]>): Decimal {
  return sumDecimals(
    terms.map(([weight, value]) => {
      const { digits, scale } = exactDecimal(value);
      return { digits: BigInt(weight) * digits, scale };
    })
  );
}

/** Writes nodes back as JSON. An empty indent gives one line without spaces. */
export function renderJsonNode(node: JsonNode, indent = '', lineStart = '\n'): string {
  if (node.kind === 'scalar') return node.raw;
  const isObject = node.kind === 'object';
  const inner = indent ? lineStart + indent : '';
  const parts = isObject
    ? node.entries.map((e) => `${e.rawKey}:${indent ? ' ' : ''}${renderJsonNode(e.value, indent, inner)}`)
    : node.items.map((item) => renderJsonNode(item, indent, inner));
  const [open, close] = isObject ? '{}' : '[]';
  if (parts.length === 0) return open + close;
  return `${open}${inner}${parts.join(`,${inner}`)}${indent ? lineStart : ''}${close}`;
}

/** Compares keys by code unit, so number-like keys are sorted as text too. */
export function sortJsonNode(node: JsonNode, order: 'asc' | 'desc', deep: boolean): JsonNode {
  if (node.kind === 'scalar') return node;
  if (node.kind === 'array') {
    return deep ? { kind: 'array', items: node.items.map((item) => sortJsonNode(item, order, deep)) } : node;
  }
  const direction = order === 'desc' ? -1 : 1;
  const entries = [...node.entries].sort((a, b) => (a.key < b.key ? -direction : direction));
  return { kind: 'object', entries: deep ? entries.map((e) => ({ ...e, value: sortJsonNode(e.value, order, deep) })) : entries };
}

/** Changes only whitespace and key order; numbers and strings stay exactly as written. */
export function formatJsonText(
  input: string,
  opts: { indent: '2' | '4' | 'tab' | 'none'; sortKeys?: 'asc' | 'desc'; sortDepth?: 'all' | 'top'; trailingNewline?: boolean }
): string {
  assertOneOf('indent', opts.indent, ['2', '4', 'tab', 'none']);
  if (opts.sortKeys !== undefined) assertOneOf('sort order', opts.sortKeys, ['asc', 'desc']);
  if (opts.sortDepth !== undefined) {
    assertOneOf('sort depth', opts.sortDepth, ['all', 'top']);
    if (!opts.sortKeys) throw new Error('A sort depth needs a sort order: give "asc" or "desc" as well.');
  }
  let root = parseJsonNodes(input);
  if (opts.sortKeys) root = sortJsonNode(root, opts.sortKeys, opts.sortDepth !== 'top');
  const indent = opts.indent === 'none' ? '' : opts.indent === 'tab' ? '\t' : ' '.repeat(Number(opts.indent));
  return renderJsonNode(root, indent) + (opts.trailingNewline ? '\n' : '');
}

/** Blanks out comments and trailing commas, so that every other character keeps its position. */
function maskRelaxedJson(raw: string, allowComments: boolean, allowTrailingCommas: boolean): string {
  const out = raw.split('');
  let last = ''; // last characters that are neither space nor comment
  let beforeLast = '';
  let lastIndex = -1;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (/\s/.test(ch)) continue;
    if (allowComments && ch === '/' && (raw[i + 1] === '/' || raw[i + 1] === '*')) {
      const isLine = raw[i + 1] === '/';
      const close = isLine ? raw.slice(i).search(/[\r\n]/) : raw.indexOf('*/', i + 2);
      if (!isLine && close < 0) break; // an unclosed comment stays, and is reported as the error
      const end = isLine ? (close < 0 ? raw.length : i + close) : close + 2;
      for (; i < end; i++) if (raw[i] !== '\n' && raw[i] !== '\r') out[i] = ' ';
      i--;
      continue;
    }
    if (allowTrailingCommas && (ch === ']' || ch === '}') && last === ',' && beforeLast && !'[{,:'.includes(beforeLast)) {
      out[lastIndex] = ' ';
    }
    beforeLast = last;
    last = ch;
    lastIndex = i;
    if (ch === '"') {
      for (i++; i < raw.length && raw[i] !== '"'; i++) if (raw[i] === '\\') i++;
    }
  }
  return out.join('');
}

function computeJsonMetrics(raw: string, scan: JsonScan | null): JsonMetrics {
  return {
    valid: scan !== null,
    byteSize: utf8ByteLength(raw),
    charCount: raw.length,
    // A final line break ends the last line; it does not start another one.
    lineCount: raw ? raw.replace(/\r?\n$/, '').split(/\r?\n/).length : 0,
    keyCount: scan?.keyCount ?? 0,
    maxDepth: scan?.maxDepth ?? 0,
    nodeCount: scan?.nodeCount ?? 0,
    objectCount: scan?.objectCount ?? 0,
    arrayCount: scan?.arrayCount ?? 0,
    primitiveCount: scan ? scan.nodeCount - scan.objectCount - scan.arrayCount : 0,
    rootType: scan ? jsonNodeType(scan.root) : 'invalid'
  };
}

function jsonNodeType(node: JsonNode | undefined): string {
  if (!node) return 'missing';
  if (node.kind !== 'scalar') return node.kind;
  const value: unknown = JSON.parse(node.raw);
  return value === null ? 'null' : typeof value;
}

function locateJsonError(raw: string, message: string, offset: number) {
  const { line, column } = lineAndColumn(raw, offset);
  const targetLine = raw.split(/\r?\n/)[line - 1] ?? '';
  const pointer = `${' '.repeat(column - 1)}^`;
  const snippet = `${line} | ${targetLine}\n${' '.repeat(String(line).length)} | ${pointer}`;
  return { message, line, column, offset, snippet };
}

export function validateJson(
  input: string,
  opts: { allowComments?: boolean; allowTrailingCommas?: boolean } = {}
): JsonValidationResult {
  if (!input.trim()) {
    return {
      valid: false,
      error: { message: 'JSON input is empty.', line: 1, column: 1, offset: 0, snippet: '1 | ' },
      duplicateKeys: [],
      metrics: computeJsonMetrics(input, null)
    };
  }

  const text = stripBom(input);
  const source =
    opts.allowComments || opts.allowTrailingCommas
      ? maskRelaxedJson(text, opts.allowComments ?? false, opts.allowTrailingCommas ?? false)
      : text;
  let scan: JsonScan;
  try {
    scan = scanJson(source);
  } catch (err) {
    if (!(err instanceof JsonSyntaxError)) throw err;
    let message = err.message;
    try {
      JSON.parse(source);
    } catch (nativeError) {
      message = (nativeError as Error).message;
    }
    return {
      valid: false,
      error: locateJsonError(text, message, err.offset),
      duplicateKeys: [],
      metrics: computeJsonMetrics(input, null)
    };
  }
  return {
    valid: true,
    value: JSON.parse(source),
    duplicateKeys: scan.duplicates.map(({ key, path, offset }) => ({ key, path, ...lineAndColumn(text, offset) })),
    metrics: computeJsonMetrics(input, scan)
  };
}

export function sortObjectKeysDeep(value: unknown, order: 'asc' | 'desc' = 'asc'): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sortObjectKeysDeep(item, order));
  }
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    const keys = Object.keys(value as Record<string, unknown>).sort((a, b) =>
      order === 'asc' ? a.localeCompare(b) : b.localeCompare(a)
    );
    for (const k of keys) {
      sorted[k] = sortObjectKeysDeep((value as Record<string, unknown>)[k], order);
    }
    return sorted;
  }
  return value;
}

export function formatJson(
  input: string,
  opts: {
    indent?: '2' | '4' | 'tab' | 'min';
    sortKeys?: boolean | 'asc' | 'desc';
    sortDepth?: 'all' | 'top';
    trailingNewline?: boolean;
  } = {}
) {
  const check = validateJson(input);
  if (!check.valid) {
    return {
      output: '',
      error: check.error ? `Line ${check.error.line}, Col ${check.error.column}: ${check.error.message}` : 'Invalid JSON',
      metrics: check.metrics
    };
  }
  const indent = opts.indent ?? '2';
  const output = formatJsonText(input, {
    indent: indent === 'min' ? 'none' : indent,
    sortKeys: opts.sortKeys === true ? 'asc' : opts.sortKeys || undefined,
    sortDepth: opts.sortDepth,
    trailingNewline: opts.trailingNewline
  });
  return { output, metrics: computeJsonMetrics(output, scanJson(output)) };
}

export function jsonToYaml(input: string, opts: { indent?: number; sortKeys?: boolean } = {}) {
  const check = validateJson(input);
  if (!check.valid) {
    return { output: '', error: check.error?.message ?? 'Invalid JSON' };
  }
  const output = yamlDump(check.value, {
    indent: opts.indent ?? 2,
    sortKeys: opts.sortKeys ?? false,
    lineWidth: -1,
    noRefs: true
  });
  return { output };
}

export function yamlToJson(input: string, opts: { indent?: number } = {}) {
  if (!input.trim()) return { output: '', error: 'Input is empty.' };
  try {
    const loaded = yamlLoad(input);
    return { output: JSON.stringify(loaded, null, opts.indent ?? 2) };
  } catch (err) {
    return { output: '', error: err instanceof Error ? err.message : 'Invalid YAML' };
  }
}

interface FlatCell {
  /** Identifies the source field, so that two fields with the same column name are noticed. */
  source: string;
  text: string;
}

function nodeToCellText(node: JsonNode): string {
  if (node.kind !== 'scalar') return renderJsonNode(node);
  if (node.raw === 'null') return '';
  return node.raw.startsWith('"') ? (JSON.parse(node.raw) as string) : node.raw;
}

export function jsonToCsv(
  input: string,
  opts: { delimiter?: string; flattenNested?: boolean; flattenDelimiter?: string; includeHeader?: boolean; arrayMode?: 'join' | 'json' } = {}
) {
  const check = validateJson(input);
  if (!check.valid) {
    return {
      output: '',
      headers: [] as string[],
      rows: [] as string[][],
      warnings: [] as string[],
      error: check.error?.message ?? 'Invalid JSON'
    };
  }

  const flatten = opts.flattenNested ?? true;
  const flatSep = opts.flattenDelimiter ?? '.';
  const arrayMode = opts.arrayMode ?? 'join';
  assertOneOf('array mode', arrayMode, ['join', 'json']);
  if (!flatSep) throw new Error('The key separator cannot be empty.');

  const warnings: string[] = [];
  const root = parseJsonNodes(input);
  let items: JsonNode[] = [root];
  if (root.kind === 'array') {
    items = root.items;
  } else if (root.kind === 'object') {
    const list = root.entries.find(({ value }) => value.kind === 'array' && ['object', 'array', 'null'].includes(jsonNodeType(value.items[0])));
    if (list && list.value.kind === 'array') {
      const others = root.entries.filter((entry) => entry !== list).map((entry) => JSON.stringify(entry.key));
      items = list.value.items;
      warnings.push(`The rows come from the list ${JSON.stringify(list.key)}; that name is not in the CSV.`);
      if (others.length > 0) {
        warnings.push(`The fields ${others.join(', ')} next to the list are not in the CSV. Put the object in an array to get one row with every field.`);
      }
    }
  }

  if (items.length === 0) {
    return { output: '', headers: [] as string[], rows: [] as string[][], warnings };
  }

  let hasBlank = false; // null, a missing key or an empty list, all written as an empty cell
  let hasAmbiguousJoin = false;
  const cellText = (node: JsonNode): string => {
    if (flatten && arrayMode === 'join' && node.kind === 'array' && node.items.every((item) => item.kind === 'scalar')) {
      const parts = node.items.map(nodeToCellText);
      if (parts.length === 0 || node.items.some((item) => jsonNodeType(item) === 'null')) hasBlank = true;
      if (parts.some((part) => part.includes('; '))) hasAmbiguousJoin = true;
      return parts.join('; ');
    }
    if (jsonNodeType(node) === 'null') hasBlank = true;
    return nodeToCellText(node);
  };

  const flatRows = items.map((item) => {
    const record = new Map<string, FlatCell>();
    const add = (node: JsonNode, path: string[]) => {
      if (node.kind === 'object' && (path.length === 0 || (flatten && node.entries.length > 0))) {
        for (const { key, value } of node.entries) add(value, [...path, key]);
        return;
      }
      const name = path.join(flatSep);
      const source = JSON.stringify(path);
      if (record.has(name)) throw columnClash(name);
      record.set(name, { source, text: cellText(node) });
    };
    add(item, item.kind === 'object' ? [] : ['value']);
    return record;
  });

  const sources = new Map<string, string>();
  for (const record of flatRows) {
    for (const [name, { source }] of record) {
      if ((sources.get(name) ?? source) !== source) throw columnClash(name);
      sources.set(name, source);
    }
  }
  const headers = Array.from(sources.keys());
  if (headers.length === 0) throw new Error('The objects have no fields, so there are no columns to write.');
  const rows = flatRows.map((record) =>
    headers.map((name) => {
      const cell = record.get(name);
      if (!cell) hasBlank = true;
      return cell?.text ?? '';
    })
  );
  const output = unparseCsvData(headers, rows, {
    delimiter: opts.delimiter ?? ',',
    header: opts.includeHeader ?? true
  });

  if (hasBlank) warnings.push('null, missing keys, empty lists and empty text all become an empty cell.');
  if (hasAmbiguousJoin) warnings.push('A joined list has an item that contains "; ", so the list cannot be split back. Use array mode json to keep it.');
  warnings.push(...formulaWarnings(headers, rows));
  return { output, headers, rows, warnings };
}

function columnClash(name: string): Error {
  return new Error(`Two different fields would both become the column ${JSON.stringify(name)}. Choose another key separator.`);
}

export interface JsonDiffItem {
  path: string;
  kind: 'added' | 'removed' | 'changed' | 'type-changed';
  leftValue?: unknown;
  rightValue?: unknown;
}

export interface JsonDiffResult {
  valid: boolean;
  error?: string;
  identical: boolean;
  items: JsonDiffItem[];
  counts: { added: number; removed: number; changed: number; total: number };
  unifiedLines: Array<{ type: 'added' | 'removed' | 'context'; text: string }>;
}

function canonicalSortForDiff(value: unknown, sortKeys: boolean, sortArrays: boolean): unknown {
  if (Array.isArray(value)) {
    const mapped = value.map((v) => canonicalSortForDiff(v, sortKeys, sortArrays));
    if (!sortArrays) return mapped;
    // Compare by code unit: localeCompare calls some different strings equal and depends on the computer.
    return mapped
      .map((item) => ({ item, text: JSON.stringify(sortKeys ? item : canonicalSortForDiff(item, true, true)) }))
      .sort((a, b) => (a.text < b.text ? -1 : a.text > b.text ? 1 : 0))
      .map(({ item }) => item);
  }
  if (value !== null && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const keys = sortKeys ? Object.keys(obj).sort() : Object.keys(obj);
    return Object.fromEntries(keys.map((k) => [k, canonicalSortForDiff(obj[k], sortKeys, sortArrays)]));
  }
  return value;
}

function collectStructuralDiff(left: unknown, right: unknown, path: string, out: JsonDiffItem[]) {
  if (left === right) return;

  const leftType = Array.isArray(left) ? 'array' : left === null ? 'null' : typeof left;
  const rightType = Array.isArray(right) ? 'array' : right === null ? 'null' : typeof right;

  if (leftType !== rightType) {
    out.push({ path, kind: 'type-changed', leftValue: left, rightValue: right });
    return;
  }

  if (leftType === 'array') {
    const la = left as unknown[];
    const ra = right as unknown[];
    const maxLen = Math.max(la.length, ra.length);
    for (let i = 0; i < maxLen; i++) {
      const p = `${path}[${i}]`;
      if (i >= la.length) out.push({ path: p, kind: 'added', rightValue: ra[i] });
      else if (i >= ra.length) out.push({ path: p, kind: 'removed', leftValue: la[i] });
      else collectStructuralDiff(la[i], ra[i], p, out);
    }
    return;
  }

  if (leftType === 'object') {
    const lo = left as Record<string, unknown>;
    const ro = right as Record<string, unknown>;
    const keys = Array.from(new Set([...Object.keys(lo), ...Object.keys(ro)]));
    for (const k of keys) {
      const p = path + jsonPathSegment(k);
      if (!Object.hasOwn(lo, k)) out.push({ path: p, kind: 'added', rightValue: ro[k] });
      else if (!Object.hasOwn(ro, k)) out.push({ path: p, kind: 'removed', leftValue: lo[k] });
      else collectStructuralDiff(lo[k], ro[k], p, out);
    }
    return;
  }

  out.push({ path, kind: 'changed', leftValue: left, rightValue: right });
}

export function diffJson(
  leftRaw: string,
  rightRaw: string,
  opts: { ignoreKeyOrder?: boolean; ignoreArrayOrder?: boolean; includeUnifiedLines?: boolean } = {}
): JsonDiffResult {
  const leftVal = validateJson(leftRaw);
  const rightVal = validateJson(rightRaw);

  if (!leftVal.valid || !rightVal.valid) {
    const errParts: string[] = [];
    if (!leftVal.valid) errParts.push(`Left JSON error (L${leftVal.error?.line}:${leftVal.error?.column}): ${leftVal.error?.message}`);
    if (!rightVal.valid) errParts.push(`Right JSON error (L${rightVal.error?.line}:${rightVal.error?.column}): ${rightVal.error?.message}`);
    return {
      valid: false,
      error: errParts.join(' | '),
      identical: false,
      items: [],
      counts: { added: 0, removed: 0, changed: 0, total: 0 },
      unifiedLines: []
    };
  }

  const ignoreKeyOrder = opts.ignoreKeyOrder ?? true;
  const ignoreArrayOrder = opts.ignoreArrayOrder ?? false;
  const normLeft = canonicalSortForDiff(parseNamedJson('Left', leftRaw), ignoreKeyOrder, ignoreArrayOrder);
  const normRight = canonicalSortForDiff(parseNamedJson('Right', rightRaw), ignoreKeyOrder, ignoreArrayOrder);

  const items: JsonDiffItem[] = [];
  collectStructuralDiff(normLeft, normRight, '$', items);

  const counts = {
    added: items.filter((i) => i.kind === 'added').length,
    removed: items.filter((i) => i.kind === 'removed').length,
    changed: items.filter((i) => i.kind === 'changed' || i.kind === 'type-changed').length,
    total: items.length
  };

  const parts = opts.includeUnifiedLines === false
    ? []
    : ignoreKeyOrder
    ? diffJsonLib(normLeft as object, normRight as object)
    : diffLines(JSON.stringify(normLeft, null, 2), JSON.stringify(normRight, null, 2));

  const unifiedLines: Array<{ type: 'added' | 'removed' | 'context'; text: string }> = [];
  for (const part of parts) {
    const type: 'added' | 'removed' | 'context' = part.added ? 'added' : part.removed ? 'removed' : 'context';
    const lines = part.value.replace(/\n$/, '').split('\n');
    for (const line of lines) unifiedLines.push({ type, text: line });
  }

  return {
    valid: true,
    identical: items.length === 0,
    items,
    counts,
    unifiedLines
  };
}

// ============================================================================
// JSON Schema Draft-07 & 2020-12 Validator + Inferencer
// ============================================================================

export interface SchemaValidationError {
  instancePath: string;
  schemaPath: string;
  keyword: string;
  message: string;
}

export interface JsonSchemaValidationResult {
  valid: boolean;
  errors: SchemaValidationError[];
  checkedNodes: number;
  /** The draft whose rules were applied. */
  draft?: JsonSchemaDraft;
  /** Parts of the schema that the draft tells a validator to ignore. */
  warnings?: string[];
  error?: string;
}

export type JsonSchemaDraft = 'draft-07' | '2020-12';

function resolveSchemaDraft(schema: unknown, asked?: JsonSchemaDraft): JsonSchemaDraft {
  if (asked !== undefined) assertOneOf('draft', asked, ['draft-07', '2020-12']);
  const declared = typeof schema === 'object' && schema !== null ? (schema as Record<string, unknown>).$schema : undefined;
  if (declared === undefined) return asked ?? '2020-12';
  const match = /^https?:\/\/json-schema\.org\/(?:(draft-07)\/schema|draft\/(2020-12)\/schema)#?$/.exec(String(declared));
  if (!match) throw new Error(`The $schema ${JSON.stringify(declared)} is not supported. Use draft-07 or 2020-12.`);
  const found = (match[1] ?? match[2]) as JsonSchemaDraft;
  if (asked && asked !== found) throw new Error(`The draft ${asked} contradicts the $schema of the document, which says ${found}.`);
  return found;
}

function createSchemaValidator(draft: JsonSchemaDraft, warnings: string[]): Ajv {
  // Strict mode also refuses parts that the draft says to ignore. Only those become warnings; anything unknown still fails.
  const report = (message: unknown) => {
    const text = String(message);
    if (text.startsWith('strict mode: ') && (text.includes('unknown keyword') || !text.includes('ignored'))) throw new Error(text);
    warnings.push(text);
  };
  const options: AjvOptions = {
    allErrors: true,
    ownProperties: true,
    strict: true,
    strictSchema: 'log',
    allowMatchingProperties: true,
    strictTypes: false,
    strictTuples: false,
    strictRequired: false,
    // Draft-07 says that everything next to $ref is ignored; 2020-12 applies it.
    ...(draft === 'draft-07' && { ignoreKeywordsWithRef: true }),
    logger: { log: () => {}, warn: report, error: report }
  };
  const ajv = draft === 'draft-07' ? new Ajv(options) : new Ajv2020(options);
  addFormats(ajv as Ajv);
  // "nullable" is OpenAPI, not JSON Schema: without it the strict mode reports the word as unknown.
  ajv.removeKeyword('nullable');
  // Ajv divides binary fractions, so 0.3 would not be a multiple of 0.1.
  ajv.removeKeyword('multipleOf');
  ajv.addKeyword({
    keyword: 'multipleOf',
    type: 'number',
    schemaType: 'number',
    error: { message: 'must be a multiple of the number in "multipleOf"' },
    validate: (step: number, value: number) => {
      const a = parseDecimal(String(value));
      const b = parseDecimal(String(step));
      if (!a || !b) return false;
      const scale = Math.max(a.scale, b.scale);
      return digitsAtScale(a, scale) % digitsAtScale(b, scale) === 0n;
    }
  });
  // Ajv resolves $anchor but does not list it as a keyword.
  if (draft === '2020-12') ajv.addKeyword('$anchor');
  warnings.length = 0; // notices about the options above, not about the schema
  return ajv as Ajv;
}

function hasProtoKey(node: JsonNode): boolean {
  if (node.kind === 'array') return node.items.some(hasProtoKey);
  return node.kind === 'object' && node.entries.some((entry) => entry.key === '__proto__' || hasProtoKey(entry.value));
}

/** Keywords whose value maps names of the caller to schemas. */
const SCHEMA_MAPS = new Set(['properties', 'patternProperties', '$defs', 'definitions', 'dependentSchemas', 'dependencies']);
/** Keywords whose value holds names or data, never a schema. */
const SCHEMA_DATA = new Set(['dependentRequired', 'const', 'enum', 'default', 'examples']);

/** True when the word is used as a keyword somewhere in the schema, not only as the name of a property or definition. */
function usesKeyword(schema: unknown, word: string): boolean {
  if (typeof schema !== 'object' || schema === null) return false;
  return Object.entries(schema).some(([key, value]) => {
    if (key === word) return true;
    if (SCHEMA_DATA.has(key)) return false;
    if (SCHEMA_MAPS.has(key) && typeof value === 'object' && value !== null) {
      return Object.values(value).some((part) => usesKeyword(part, word));
    }
    return usesKeyword(value, word);
  });
}

/**
 * Validates with Ajv in strict mode. Anything in the schema that could not be applied (an unknown keyword
 * or format, a bad pattern, a remote $ref) throws, so "valid" always means that the whole schema was checked.
 */
export function validateJsonSchema(
  dataRaw: string,
  schemaRaw: string,
  opts: { draft?: JsonSchemaDraft } = {}
): JsonSchemaValidationResult {
  // The size of the document is not the fault of the schema, so a large one gets more time.
  return checkJsonSchema(dataRaw, schemaRaw, opts, PATTERN_TIME_LIMIT_MS * Math.ceil(dataRaw.length / 1_000_000));
}

function checkJsonSchema(
  dataRaw: string,
  schemaRaw: string,
  opts: { draft?: JsonSchemaDraft },
  timeLimit: number | null
): JsonSchemaValidationResult {
  const dataParsed = validateJson(dataRaw);
  const schemaParsed = validateJson(schemaRaw);
  if (!dataParsed.valid || !schemaParsed.valid) {
    const msgs: string[] = [];
    if (!dataParsed.valid) msgs.push(`Data JSON error: ${dataParsed.error?.message}`);
    if (!schemaParsed.valid) msgs.push(`Schema JSON error: ${schemaParsed.error?.message}`);
    return { valid: false, errors: [], checkedNodes: 0, error: msgs.join(' | ') };
  }

  const data = parseNamedJson('Data', dataRaw);
  const schema = parseNamedJson('Schema', schemaRaw);
  if (typeof schema !== 'boolean' && (schema === null || typeof schema !== 'object' || Array.isArray(schema))) {
    return { valid: false, errors: [], checkedNodes: 0, error: 'Root schema must be a JSON object or boolean.' };
  }
  if (hasProtoKey(parseJsonNodes(schemaRaw))) {
    throw new Error('The schema uses the key "__proto__", which the validator would ignore. Rename it.');
  }

  const draft = resolveSchemaDraft(schema, opts.draft);
  if (usesKeyword(schema, 'contains') && usesKeyword(schema, 'unevaluatedItems')) {
    throw new Error('The schema uses "contains" together with "unevaluatedItems", which the validator does not support. Check the two in separate schemas.');
  }
  const warnings: string[] = [];
  const ajv = createSchemaValidator(draft, warnings);
  if (typeof schema === 'object') delete (schema as Record<string, unknown>).$schema; // already applied as the draft
  let validate;
  try {
    validate = ajv.compile(schema as Record<string, unknown> | boolean);
  } catch (err) {
    throw new Error(`The schema cannot be applied as ${draft}: ${(err as Error).message}`);
  }
  const run = () => validate(data) as boolean;
  const valid =
    timeLimit === null
      ? run()
      : withTimeLimit(
          run,
          `The validation took longer than ${timeLimit / 1000} second(s) and was stopped. Simplify the patterns in the schema, for example avoid (a+)+, or check a smaller document.`,
          timeLimit
        );
  const errors = (validate.errors ?? []).map(({ instancePath, schemaPath, keyword, message, params }) => ({
    instancePath,
    schemaPath,
    keyword,
    message: `${message ?? keyword}${keyword === 'additionalProperties' ? ` (found ${JSON.stringify(params.additionalProperty)})` : ''}`
  }));
  return { valid, errors, checkedNodes: dataParsed.metrics.nodeCount, draft, warnings };
}

/** The first of these formats that every text passes, judged by the same checks validateJsonSchema uses. */
function commonStringFormat(texts: string[]): string | undefined {
  const passes = (name: 'email' | 'uri' | 'uuid' | 'date-time' | 'date', text: string): boolean => {
    const format = addFormats.get(name);
    if (format instanceof RegExp) return format.test(text);
    if (typeof format === 'function') return format(text);
    const check = typeof format === 'object' && 'validate' in format ? format.validate : undefined;
    return check instanceof RegExp ? check.test(text) : typeof check === 'function' && Boolean((check as (t: string) => unknown)(text));
  };
  return (['email', 'uri', 'uuid', 'date-time', 'date'] as const).find((name) =>
    texts.every((text) => (name !== 'uri' || URL_RE.test(text)) && passes(name, text))
  );
}

/** One schema for all samples: each keyword only concerns its own type, so mixed types can share it. */
function inferSchemaNode(samples: unknown[]): Record<string, unknown> {
  if (samples.length === 0) return {};
  const texts = samples.filter((v) => typeof v === 'string');
  const lists = samples.filter((v) => Array.isArray(v));
  const objects = samples.filter((v): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v));
  const allIntegers = samples.every((v) => typeof v !== 'number' || Number.isInteger(v));
  const types = Array.from(
    new Set(
      samples.map((v) => {
        if (v === null) return 'null';
        if (Array.isArray(v)) return 'array';
        if (typeof v === 'number') return allIntegers ? 'integer' : 'number';
        return typeof v;
      })
    )
  );
  const schema: Record<string, unknown> = { type: types.length === 1 ? types[0] : types };
  if (texts.length > 0) {
    const format = commonStringFormat(texts);
    if (format) schema.format = format;
  }
  if (objects.length > 0) {
    const byKey = new Map<string, unknown[]>();
    for (const object of objects) {
      for (const [key, value] of Object.entries(object)) {
        const values = byKey.get(key);
        if (values) values.push(value);
        else byKey.set(key, [value]);
      }
    }
    schema.properties = Object.fromEntries(Array.from(byKey, ([key, values]) => [key, inferSchemaNode(values)]));
    schema.required = Array.from(byKey).filter(([, values]) => values.length === objects.length).map(([key]) => key);
  }
  if (lists.length > 0) schema.items = inferSchemaNode(lists.flat());
  return schema;
}

export function inferJsonSchema(dataRaw: string, draft: JsonSchemaDraft = '2020-12') {
  assertOneOf('draft', draft, ['draft-07', '2020-12']);
  const check = validateJson(dataRaw);
  if (!check.valid) {
    return { schemaText: '', schema: {} as Record<string, unknown>, error: check.error?.message ?? 'Invalid JSON' };
  }
  const schema: Record<string, unknown> = {
    $schema:
      draft === 'draft-07'
        ? 'http://json-schema.org/draft-07/schema#'
        : 'https://json-schema.org/draft/2020-12/schema',
    ...inferSchemaNode([parseJsonExact(dataRaw)])
  };
  const schemaText = JSON.stringify(schema, null, 2);
  // No time limit: the schema holds no pattern of the caller, only formats that these texts have already passed.
  const proof = checkJsonSchema(dataRaw, schemaText, {}, null);
  if (!proof.valid) {
    throw new Error(`The inferred schema does not accept its own sample: ${proof.errors[0]?.instancePath} ${proof.errors[0]?.message}`);
  }
  return { schema, schemaText };
}

export type JsonTokenType = 'plain' | 'key' | 'string' | 'number' | 'boolean' | 'null' | 'punct';

export function tokenizeJsonLine(line: string): Array<{ type: JsonTokenType; text: string }> {
  const tokens: Array<{ type: JsonTokenType; text: string }> = [];
  const re = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false)\b|\b(null)\b|([{}\[\],:])|(\s+)|([^\s{}\[\],:"]+)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(line)) !== null) {
    if (match[1]) {
      tokens.push({ type: match[2] ? 'key' : 'string', text: match[1] });
      if (match[2]) tokens.push({ type: 'punct', text: match[2] });
    } else if (match[3]) {
      tokens.push({ type: 'number', text: match[3] });
    } else if (match[4]) {
      tokens.push({ type: 'boolean', text: match[4] });
    } else if (match[5]) {
      tokens.push({ type: 'null', text: match[5] });
    } else if (match[6]) {
      tokens.push({ type: 'punct', text: match[6] });
    } else {
      tokens.push({ type: 'plain', text: match[0] });
    }
  }
  return tokens;
}

// ============================================================================
// Statistical Data Engine (Descriptive Stats, StdDev, Percentiles, Histogram)
// ============================================================================

export function parseNumberSeries(input: string): { values: number[]; invalidTokens: string[]; totalTokens: number } {
  const tokens = input
    .split(/[\s,;\t|\n\r]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const values: number[] = [];
  const invalidTokens: string[] = [];
  for (const tok of tokens) {
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(tok)) {
      const n = Number(tok);
      if (Number.isFinite(n)) values.push(n);
      else invalidTokens.push(tok);
    } else {
      invalidTokens.push(tok);
    }
  }
  return { values, invalidTokens, totalTokens: tokens.length };
}

export type PercentileMethod = 'linear' | 'nearest' | 'lower' | 'higher' | 'midpoint';

function requireFinite(values: number[], what = 'value'): void {
  const index = values.findIndex((v) => !Number.isFinite(v));
  if (index >= 0) throw new Error(`Every ${what} must be a finite number; number ${index + 1} is ${values[index]}.`);
}

const TOO_LARGE = 'The values are too large or too far apart to add up as JavaScript numbers. Divide them by a constant first.';

/** Totals, mean and variances of the decimal values. Each is computed in whole numbers and rounded once at the end. */
function exactMoments(values: number[]) {
  const decimals = values.map(exactDecimal);
  const scale = decimals.reduce((m, d) => Math.max(m, d.scale), 0);
  const digits = decimals.map((d) => digitsAtScale(d, scale));
  const n = BigInt(values.length);
  const total = digits.reduce((sum, d) => sum + d, 0n);
  // n x (sum of squares) - total^2 is n times the sum of squared deviations.
  const spread = n * digits.reduce((sum, d) => sum + d * d, 0n) - total * total;
  const spreadOver = (divisor: bigint) => toNumber({ digits: spread, scale: 2 * scale }, divisor);
  const sumText = divideDecimal({ digits: total, scale }, 1, scale);
  const sum = Number(sumText);
  const sumOfSquares = spreadOver(n);
  if (!Number.isFinite(sum) || !Number.isFinite(sumOfSquares)) throw new Error(TOO_LARGE);
  if (spread > 0n && sumOfSquares < 2 ** -1022) {
    throw new Error('The differences between the values are too small to square as JavaScript numbers. Multiply the values by a constant first.');
  }
  return {
    sum,
    sumText,
    mean: toNumber({ digits: total, scale }, n),
    sumOfSquares,
    populationVariance: spreadOver(n * n),
    sampleVariance: n > 1n ? spreadOver(n * (n - 1n)) : null,
    /** How many values are at most k standard deviations from the mean. Compares the exact squares, because a rounded deviation can miss the edge. */
    countWithin: (k: bigint, mode: 'sample' | 'population') => {
      const limit = k * k * spread * n;
      const divisor = mode === 'sample' ? n - 1n : n;
      return digits.filter((d) => (n * d - total) ** 2n * divisor <= limit).length;
    },
    deviations: () => digits.map((d) => toNumber({ digits: n * d - total, scale }, n))
  };
}

export function computePercentile(sortedOrRaw: number[], p: number, method: PercentileMethod = 'linear'): number {
  assertOneOf('percentile method', method, ['linear', 'nearest', 'lower', 'higher', 'midpoint']);
  if (!(p >= 0 && p <= 100)) throw new Error(`The percentile must be from 0 to 100, not ${p}.`);
  if (sortedOrRaw.length === 0) throw new Error('A percentile needs at least one value.');
  requireFinite(sortedOrRaw);
  const sorted = [...sortedOrRaw].sort((a, b) => a - b);

  // In whole numbers, because 28 / 100 * 100 is 28.000000000000004 in binary fractions.
  const { digits, scale } = parseDecimal(String(p)) as Decimal;
  const numerator = digits * BigInt(sorted.length - 1);
  const denominator = 100n * 10n ** BigInt(scale);
  const lo = Number(numerator / denominator);
  const rest = numerator % denominator;
  const low = sorted[lo];
  const high = rest > 0n ? sorted[lo + 1] : low;
  const between = (part: bigint, whole: bigint) =>
    low === high ? low : toNumber(combine([whole - part, low], [part, high]), whole);

  switch (method) {
    case 'nearest':
      return 2n * rest >= denominator ? high : low;
    case 'lower':
      return low;
    case 'higher':
      return high;
    case 'midpoint':
      return between(1n, 2n);
    case 'linear':
    default:
      return between(rest, denominator);
  }
}

export function computePercentileRank(values: number[], score: number) {
  const n = values.length;
  if (n === 0) throw new Error('A percentile rank needs at least one value.');
  requireFinite(values);
  requireFinite([score], 'score');
  let belowCount = 0;
  let equalCount = 0;
  for (const v of values) {
    if (v < score) belowCount++;
    else if (v === score) equalCount++;
  }
  return {
    /** Mid-rank: values equal to the score count half. */
    rankInclusive: ((belowCount + 0.5 * equalCount) / n) * 100,
    rankExclusive: (belowCount / n) * 100,
    belowCount,
    equalCount,
    totalCount: n
  };
}

export interface HistogramBin {
  start: number;
  end: number;
  count: number;
  label: string;
}

export interface DescriptiveStatsResult {
  count: number;
  /** The JavaScript number nearest to the total; sumText is the exact total. */
  sum: number;
  sumText: string;
  mean: number;
  geometricMean: number | null;
  harmonicMean: number | null;
  median: number;
  modes: number[];
  modeFrequency: number;
  min: number;
  max: number;
  range: number;
  midrange: number;
  sumOfSquares: number;
  sampleVariance: number | null;
  populationVariance: number;
  sampleStdDev: number | null;
  populationStdDev: number;
  sem: number | null;
  cv: number | null;
  skewness: number | null;
  excessKurtosis: number | null;
  q1: number;
  q2: number;
  q3: number;
  iqr: number;
  lowerFence: number;
  upperFence: number;
  outliers: number[];
  sorted: number[];
  percentiles: Record<number, number>;
  histogram: HistogramBin[];
}

export function computeDescriptiveStats(
  values: number[],
  opts: { histogramBins?: number } = {}
): DescriptiveStatsResult | null {
  if (values.length === 0) return null;
  requireFinite(values);
  const n = values.length;
  const sorted = [...values].sort((a, b) => a - b);
  const { sum, sumText, mean, sumOfSquares: sumSq, populationVariance, sampleVariance, deviations } = exactMoments(values);
  const min = sorted[0];
  const max = sorted[n - 1];
  const range = toNumber(combine([1, max], [-1, min]));
  const midrange = toNumber(combine([1, min], [1, max]), 2);
  const median = computePercentile(sorted, 50, 'linear');

  let geometricMean: number | null = null;
  let harmonicMean: number | null = null;
  if (values.every((v) => v > 0)) {
    const logSum = values.reduce((acc, v) => acc + Math.log(v), 0);
    geometricMean = Math.exp(logSum / n);
    const invSum = values.reduce((acc, v) => acc + 1 / v, 0);
    harmonicMean = n / invSum;
  }

  const freq = new Map<number, number>();
  let maxFreq = 0;
  for (const v of sorted) {
    const c = (freq.get(v) ?? 0) + 1;
    freq.set(v, c);
    if (c > maxFreq) maxFreq = c;
  }
  const modes = maxFreq > 1 ? Array.from(freq.entries()).filter(([, c]) => c === maxFreq).map(([v]) => v) : [];

  if (harmonicMean === 0) throw new Error(TOO_LARGE);

  const populationStdDev = Math.sqrt(populationVariance);
  let z3 = 0;
  let z4 = 0;
  for (const deviation of deviations()) {
    const z = populationStdDev > 0 ? deviation / populationStdDev : 0;
    z3 += z ** 3;
    z4 += z ** 4;
  }
  const sampleStdDev = sampleVariance !== null ? Math.sqrt(sampleVariance) : null;
  const sem = sampleStdDev !== null ? sampleStdDev / Math.sqrt(n) : null;
  const cv = mean !== 0 && sampleStdDev !== null ? (sampleStdDev / Math.abs(mean)) * 100 : null;

  const skewness = populationStdDev > 0 && n > 2 ? z3 / n : null;
  const excessKurtosis = populationStdDev > 0 && n > 3 ? z4 / n - 3 : null;

  const q1 = computePercentile(sorted, 25, 'linear');
  const q2 = median;
  const q3 = computePercentile(sorted, 75, 'linear');
  // Four times the exact quartiles: the range, the fences and the outliers must not depend on the rounding of q1 and q3.
  const fourTimesQuartile = (quarter: number): Decimal => {
    const position = quarter * (n - 1);
    const below = Math.floor(position / 4);
    const part = position % 4;
    return combine([4 - part, sorted[below]], [part, sorted[Math.min(below + 1, n - 1)]]);
  };
  const [low, high] = [fourTimesQuartile(1), fourTimesQuartile(3)];
  const weigh = (lowWeight: bigint, highWeight: bigint) =>
    sumDecimals([{ ...low, digits: lowWeight * low.digits }, { ...high, digits: highWeight * high.digits }]);
  const iqr = toNumber(weigh(-1n, 1n), 4);
  // q1 - 1.5 x (q3 - q1) and q3 + 1.5 x (q3 - q1), times 8.
  const [lowerLimit, upperLimit] = [weigh(5n, -3n), weigh(-3n, 5n)];
  const lowerFence = toNumber(lowerLimit, 8);
  const upperFence = toNumber(upperLimit, 8);
  const outliers = sorted.filter((v) => {
    const value = combine([8, v]);
    return compareDecimals(value, lowerLimit) < 0 || compareDecimals(value, upperLimit) > 0;
  });

  const percentileMarks = [1, 5, 10, 25, 50, 75, 90, 95, 99];
  const percentiles: Record<number, number> = {};
  for (const p of percentileMarks) {
    percentiles[p] = computePercentile(sorted, p, 'linear');
  }

  const binCount = opts.histogramBins ?? Math.max(4, Math.min(14, Math.ceil(Math.sqrt(n))));
  const histogram: HistogramBin[] = [];
  if (range === 0) {
    histogram.push({ start: min, end: max, count: n, label: `${Number(min.toFixed(2))}` });
  } else {
    const step = range / binCount;
    for (let i = 0; i < binCount; i++) {
      const start = min + i * step;
      const end = i === binCount - 1 ? max : min + (i + 1) * step;
      histogram.push({
        start,
        end,
        count: 0,
        label: `${Number(start.toFixed(2))}–${Number(end.toFixed(2))}`
      });
    }
    for (const v of sorted) {
      let idx = Math.floor((v - min) / step);
      if (idx >= binCount) idx = binCount - 1;
      if (idx < 0) idx = 0;
      histogram[idx].count++;
    }
  }

  return {
    count: n,
    sum,
    sumText,
    mean,
    geometricMean,
    harmonicMean,
    median,
    modes,
    modeFrequency: maxFreq,
    min,
    max,
    range,
    midrange,
    sumOfSquares: sumSq,
    sampleVariance,
    populationVariance,
    sampleStdDev,
    populationStdDev,
    sem,
    cv,
    skewness,
    excessKurtosis,
    q1,
    q2,
    q3,
    iqr,
    lowerFence,
    upperFence,
    outliers,
    sorted,
    percentiles,
    histogram
  };
}

export interface StdDevRowDetail {
  index: number;
  value: number;
  deviation: number;
  squaredDeviation: number;
  zScore: number;
}

export interface StdDevDetailsResult {
  mode: 'sample' | 'population';
  count: number;
  mean: number;
  sumOfSquares: number;
  variance: number;
  stdDev: number;
  sem: number;
  within1SigmaPct: number;
  within2SigmaPct: number;
  within3SigmaPct: number;
  rows: StdDevRowDetail[];
}

export function computeStdDevDetails(
  values: number[],
  opts: { mode?: 'sample' | 'population' } = {}
): StdDevDetailsResult | null {
  if (values.length === 0) return null;
  const mode = opts.mode ?? 'sample';
  assertOneOf('mode', mode, ['sample', 'population']);
  requireFinite(values);
  const n = values.length;
  if (mode === 'sample' && n < 2) throw new Error('A sample standard deviation needs at least two values.');
  const { mean, sumOfSquares, populationVariance, sampleVariance, deviations, countWithin } = exactMoments(values);
  const variance = mode === 'sample' ? (sampleVariance as number) : populationVariance;
  const stdDev = Math.sqrt(variance);
  const sem = stdDev / Math.sqrt(n);

  const exactDeviations = deviations();
  const rows: StdDevRowDetail[] = values.map((v, i) => {
    const deviation = exactDeviations[i];
    const squaredDeviation = deviation * deviation;
    const zScore = stdDev > 0 ? deviation / stdDev : 0;
    return { index: i + 1, value: v, deviation, squaredDeviation, zScore };
  });

  return {
    mode,
    count: n,
    mean,
    sumOfSquares,
    variance,
    stdDev,
    sem,
    within1SigmaPct: (countWithin(1n, mode) / n) * 100,
    within2SigmaPct: (countWithin(2n, mode) / n) * 100,
    within3SigmaPct: (countWithin(3n, mode) / n) * 100,
    rows
  };
}
