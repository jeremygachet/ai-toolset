import Papa from 'papaparse';
import type { KeywordCase, SqlLanguage } from 'sql-formatter';
import { parseJsonExact } from './json-core';
import { LineIndex, lex, type SqlDialect, type Token } from './sql-lexer';

/** The dialects of the SQL tools. */
export type SqlInsertDialect = SqlDialect;
export type SqlFormatLanguage =
  | 'sql'
  | 'postgresql'
  | 'mysql'
  | 'sqlite'
  | 'mariadb'
  | 'transactsql'
  | 'bigquery'
  | 'snowflake'
  | 'plsql'
  | 'duckdb'
  | 'redshift'
  | 'spark'
  | 'trino'
  | 'clickhouse'
  | 'hive';

/** Where the engine puts what the caller should read: what it assumed, and what it could not keep. */
interface Notes {
  /** Things that may surprise: a short row, a number that became text. */
  notes?: string[];
}

const shorten = (text: string, length = 60) => (text.length > length ? `${text.slice(0, length)}...` : text);

// ---------------------------------------------------------------------------
// Names and values
// ---------------------------------------------------------------------------

/** The longest name of each dialect: bytes in PostgreSQL, characters in the others. SQLite has no limit. */
const MAX_NAME: Record<SqlDialect, number | undefined> = { standard: 128, postgresql: 63, mysql: 64, sqlite: undefined, transactsql: 128 };

function quoteName(part: string, dialect: SqlDialect): string {
  if (!part.trim()) throw new Error('A name is empty.');
  if (part.includes('\0')) throw new Error('A name holds a NUL character, which no database accepts.');
  const limit = MAX_NAME[dialect];
  const size = dialect === 'postgresql' ? new TextEncoder().encode(part).length : [...part].length;
  if (limit !== undefined && size > limit) throw new Error(`The name "${shorten(part, 20)}" is ${size} ${dialect === 'postgresql' ? 'bytes' : 'characters'} long; ${dialect} allows ${limit}.`);
  if (dialect === 'mysql') return `\`${part.replace(/`/g, '``')}\``;
  if (dialect === 'transactsql') return `[${part.replace(/]/g, ']]')}]`;
  return `"${part.replace(/"/g, '""')}"`;
}

/** A name in quotes. With splitDots, schema.table is two names, each quoted. */
export function quoteSqlIdentifier(name: string, dialect: SqlDialect = 'standard', { splitDots = false }: { splitDots?: boolean } = {}): string {
  return (splitDots ? name.split('.') : [name]).map((part) => quoteName(part, dialect)).join('.');
}

/** Text in quotes. MySQL reads a backslash as an escape, SQL Server needs N for characters beyond ASCII, and NUL is refused. */
function quoteText(text: string, dialect: SqlDialect): string {
  let body = text;
  if (body.includes('\0')) {
    if (dialect !== 'mysql') throw new Error('A text holds a NUL character, which this database does not accept in text.');
    body = body.replaceAll('\0', '\\0');
  }
  if (dialect === 'mysql') body = body.replace(/\\(?!0)/g, '\\\\');
  body = body.replace(/'/g, "''");
  return `${dialect === 'transactsql' && /[^\x00-\x7f]/.test(text) ? 'N' : ''}'${body}'`;
}

export function formatSqlLiteral(value: unknown, dialect: SqlDialect = 'standard'): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`The number ${value} is not finite: SQL has no value for it.`);
    return String(value);
  }
  if (typeof value === 'bigint') return String(value);
  if (typeof value === 'boolean') return dialect === 'transactsql' || dialect === 'sqlite' ? (value ? '1' : '0') : value ? 'TRUE' : 'FALSE';
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) throw new Error('A date is not valid.');
    return quoteText(value.toISOString(), dialect);
  }
  if (typeof value === 'object') return quoteText(JSON.stringify(value), dialect);
  if (typeof value === 'string') return quoteText(value, dialect);
  throw new Error(`A value of type ${typeof value} cannot be written in SQL.`);
}

const VALUE_TYPES = ['auto', 'text', 'number', 'boolean', 'timestamp', 'bytes_hex'] as const;
export type SqlValueType = (typeof VALUE_TYPES)[number];
const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}(?::?\d{2})?)?)?$/;

/** A value written as SQL text, as the caller says it is. A text of digits stays exact. */
export function quoteSqlValue(value: unknown, dialect: SqlDialect = 'standard', type: SqlValueType = 'auto'): string {
  if (value === null || value === undefined) return 'NULL';
  const isNumber = (): string => {
    if (typeof value === 'number') return formatSqlLiteral(value, dialect);
    if (typeof value === 'string' && NUMBER.test(value.trim())) return value.trim();
    throw new Error('The value is not a number.');
  };
  switch (type) {
    case 'auto':
      return formatSqlLiteral(value, dialect);
    case 'text':
      return quoteText(typeof value === 'object' ? JSON.stringify(value) : String(value), dialect);
    case 'number':
      return isNumber();
    case 'boolean': {
      const flag = typeof value === 'boolean' ? value : typeof value === 'string' && /^(true|false)$/i.test(value.trim()) ? value.trim().toLowerCase() === 'true' : undefined;
      if (flag === undefined) throw new Error('The value is not true or false.');
      return formatSqlLiteral(flag, dialect);
    }
    case 'timestamp':
      if (typeof value !== 'string' || !ISO_DATE.test(value.trim())) throw new Error('The value is not a date or a date and time in ISO 8601 form (2024-05-17 or 2024-05-17T08:30:00Z).');
      return quoteText(value.trim(), dialect);
    case 'bytes_hex': {
      const hex = typeof value === 'string' ? value.trim().replace(/^0x/i, '') : '';
      if (!/^(?:[0-9a-f]{2})*$/i.test(hex)) throw new Error('The value is not an even number of hexadecimal digits.');
      if (dialect === 'transactsql') return `0x${hex}`;
      if (dialect === 'postgresql' || dialect === 'standard') return `'\\x${hex}'`;
      return `X'${hex}'`;
    }
  }
}

// ---------------------------------------------------------------------------
// INSERT
// ---------------------------------------------------------------------------

/** SQL Server refuses more rows than this in one VALUES. */
const MAX_VALUES_ROWS = 1000;
const INT_LIMIT = 2 ** 31;

function inferSqlColumnType(values: unknown[], dialect: SqlDialect): string {
  const nonNull = values.filter((v) => v !== null && v !== undefined);
  if (nonNull.length === 0) return 'TEXT';
  if (nonNull.every((v) => typeof v === 'boolean')) {
    return dialect === 'transactsql' ? 'BIT' : dialect === 'sqlite' ? 'INTEGER' : 'BOOLEAN';
  }
  if (nonNull.every((v) => (typeof v === 'number' && Number.isInteger(v)) || typeof v === 'bigint')) {
    return nonNull.every((v) => Math.abs(Number(v)) < INT_LIMIT) ? 'INTEGER' : 'BIGINT';
  }
  if (nonNull.every((v) => typeof v === 'number' || typeof v === 'bigint')) {
    return dialect === 'postgresql' ? 'DOUBLE PRECISION' : dialect === 'transactsql' ? 'FLOAT' : dialect === 'mysql' ? 'DOUBLE' : 'REAL';
  }
  return dialect === 'transactsql' ? 'NVARCHAR(MAX)' : 'TEXT';
}

function checkColumns(columns: string[]): void {
  const seen = new Set<string>();
  for (const column of columns) {
    if (seen.has(column)) throw new Error(`The column "${shorten(column)}" is given twice.`);
    seen.add(column);
  }
}

export function generateSqlInsert(
  tableName: string,
  columns: string[],
  rows: unknown[][],
  options: {
    dialect?: SqlDialect;
    batchSize?: number;
    includeCreateTable?: boolean;
  } & Notes = {}
): string {
  const dialect = options.dialect ?? 'postgresql';
  if (columns.length === 0) {
    throw new Error('At least one column is required to generate SQL INSERT statements.');
  }
  if (rows.length === 0) {
    throw new Error('At least one data row is required to generate SQL INSERT statements.');
  }
  checkColumns(columns);
  let batchSize = Math.max(1, Math.floor(options.batchSize ?? 100));
  if (dialect === 'transactsql' && batchSize > MAX_VALUES_ROWS) {
    batchSize = MAX_VALUES_ROWS;
    options.notes?.push(`SQL Server accepts at most ${MAX_VALUES_ROWS.toLocaleString('en-US')} rows in one VALUES, so the batch size was lowered to ${MAX_VALUES_ROWS.toLocaleString('en-US')}.`);
  }

  const quotedTable = quoteSqlIdentifier(tableName, dialect, { splitDots: true });
  const quotedCols = columns.map((c) => quoteSqlIdentifier(c, dialect));
  const statements: string[] = [];

  if (options.includeCreateTable) {
    const colDefs = columns.map((col, colIdx) => {
      const colValues = rows.map((r) => r[colIdx]);
      const sqlType = inferSqlColumnType(colValues, dialect);
      return `  ${quoteSqlIdentifier(col, dialect)} ${sqlType}`;
    });
    statements.push(`CREATE TABLE ${quotedTable} (\n${colDefs.join(',\n')}\n);`);
  }

  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize);
    const valueTuples = chunk.map((row) => {
      const cells = columns.map((_, idx) => formatSqlLiteral(row[idx], dialect));
      return `(${cells.join(', ')})`;
    });
    statements.push(`INSERT INTO ${quotedTable} (${quotedCols.join(', ')}) VALUES\n  ${valueTuples.join(',\n  ')};`);
  }

  return statements.join('\n\n');
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export interface Table {
  columns: string[];
  rows: unknown[][];
}

/** The rows of a JSON text: an object or a list of objects. A number that a JavaScript number cannot hold is refused. */
export function readJsonTable(input: string): Table {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('JSON input is empty.');
  }
  const parsed = parseJsonExact(trimmed);
  const records = Array.isArray(parsed) ? parsed : [parsed];
  if (records.length === 0) {
    throw new Error('JSON array is empty.');
  }
  if (!records.every((r) => isPlainObject(r))) {
    throw new Error('JSON input must be an object or an array of objects.');
  }
  const colSet = new Set<string>();
  for (const rec of records) {
    for (const k of Object.keys(rec)) colSet.add(k);
  }
  const columns = Array.from(colSet);
  const rows = records.map((rec) => columns.map((c) => (Object.hasOwn(rec, c) ? rec[c] : null)));
  return { columns, rows };
}

export function jsonToSqlInsert(
  input: string,
  options: {
    tableName?: string;
    dialect?: SqlDialect;
    batchSize?: number;
    includeCreateTable?: boolean;
  } & Notes = {}
): string {
  const { columns, rows } = readJsonTable(input);
  return generateSqlInsert(options.tableName || 'records', columns, rows, options);
}

/** A number that a JavaScript number keeps whole: at most 15 digits. */
function significantDigits(text: string): number {
  return text.replace(/^-/, '').replace('.', '').replace(/^0+/, '').length;
}

/** How cells of a CSV are read when types is auto: empty and null are NULL, true and false are booleans, plain numbers are numbers. */
function coerceTabularCell(raw: string, counts: { changed: number; long: number }): unknown {
  const trimmed = raw.trim();
  if (trimmed === '' || /^null$/i.test(trimmed)) {
    counts.changed++;
    return null;
  }
  if (/^(?:true|false)$/i.test(trimmed)) {
    counts.changed++;
    return /^true$/i.test(trimmed);
  }
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(trimmed)) {
    if (significantDigits(trimmed) <= 15) return Number(trimmed);
    counts.long++;
  }
  return raw;
}

export function readCsvTable(input: string, options: { delimiter?: string; hasHeader?: boolean; types?: 'auto' | 'text' } & Notes = {}): Table {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('CSV input is empty.');
  }

  const parsed = Papa.parse<string[]>(trimmed, {
    header: false,
    skipEmptyLines: 'greedy',
    delimiter: options.delimiter || undefined
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    throw new Error(`CSV parse error: ${parsed.errors[0].message}`);
  }

  const matrix = parsed.data;
  if (matrix.length === 0) {
    throw new Error('No rows found in CSV input.');
  }

  const hasHeader = options.hasHeader !== false;
  const maxCols = Math.max(...matrix.map((r) => r.length));

  let columns: string[];
  let dataRows: string[][];

  if (hasHeader) {
    const headerRow = matrix[0];
    let unnamed = 0;
    columns = Array.from({ length: maxCols }, (_, i) => {
      const rawName = (headerRow[i] ?? '').trim();
      if (!rawName) unnamed++;
      return rawName || `col_${i + 1}`;
    });
    if (unnamed && headerRow.length) options.notes?.push(`${unnamed} column${unnamed > 1 ? 's have' : ' has'} no name in the header and ${unnamed > 1 ? 'are' : 'is'} called col_N, with N the position.`);
    dataRows = matrix.slice(1);
    if (dataRows.length === 0) {
      throw new Error('CSV has a header row but no data rows.');
    }
  } else {
    columns = Array.from({ length: maxCols }, (_, i) => `col_${i + 1}`);
    dataRows = matrix;
  }
  checkColumns(columns);

  const headerWidth = hasHeader ? matrix[0].length : maxCols;
  const short = dataRows.filter((row) => row.length < headerWidth).length;
  const long = dataRows.filter((row) => row.length > headerWidth).length;
  if (short) options.notes?.push(`${short} row${short > 1 ? 's are' : ' is'} shorter than the header: the missing cells were set to NULL.`);
  if (long) options.notes?.push(`${long} row${long > 1 ? 's are' : ' is'} longer than the header: the extra cells went to new columns called col_N.`);

  const counts = { changed: 0, long: 0 };
  const isText = options.types === 'text';
  const rows = dataRows.map((row) => columns.map((_, idx) => (idx < row.length ? (isText ? row[idx] : coerceTabularCell(row[idx], counts)) : null)));
  if (counts.changed) options.notes?.push(`${counts.changed} cell${counts.changed > 1 ? 's were' : ' was'} read as NULL or as a boolean (empty cells and the words null, true and false). Use types text to keep every cell as text.`);
  if (counts.long) options.notes?.push(`${counts.long} cell${counts.long > 1 ? 's hold' : ' holds'} a number of more than 15 digits, kept as text so that no digit is lost.`);
  return { columns, rows };
}

export function csvToSql(
  input: string,
  options: {
    tableName?: string;
    dialect?: SqlDialect;
    delimiter?: string;
    hasHeader?: boolean;
    batchSize?: number;
    includeCreateTable?: boolean;
    types?: 'auto' | 'text';
  } & Notes = {}
): string {
  const { columns, rows } = readCsvTable(input, options);
  return generateSqlInsert(options.tableName || 'records', columns, rows, options);
}

export function generateSqlInsertFromText(
  input: string,
  options: {
    tableName?: string;
    dialect?: SqlDialect;
    batchSize?: number;
    includeCreateTable?: boolean;
    delimiter?: string;
    hasHeader?: boolean;
    types?: 'auto' | 'text';
  } & Notes = {}
): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Input is empty.');
  }
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return jsonToSqlInsert(trimmed, options);
  }
  return csvToSql(trimmed, options);
}

// ---------------------------------------------------------------------------
// Format, compact form, IN list
// ---------------------------------------------------------------------------

const unclosed = (sql: string, token: Token): Error => {
  const { line, column } = new LineIndex(sql).at(token.i);
  return new Error(`A ${token.t === 'string' ? 'string' : token.t === 'ident' ? 'quoted name' : 'comment'} is not closed at line ${line} column ${column}.`);
};

/** The prefixes N, X and B of a string, which the formatter cuts off from the string in some dialects. */
const prefixed = (tokens: Token[]) => tokens.filter((t) => t.t === 'string' && /^[NnXxBb]'/.test(t.s)).length;

/** The formatter (339 KB) is loaded here and nowhere else: the other tools never ask for it. */
export async function formatSqlQuery(
  input: string,
  options: {
    language?: SqlFormatLanguage;
    tabWidth?: number;
    useTabs?: boolean;
    keywordCase?: KeywordCase;
    /** The width in characters up to which a bracket stays on one line. */
    expressionWidth?: number;
  } = {}
): Promise<string> {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('SQL input is empty.');
  }
  const language = options.language ?? 'sql';
  const dialect: SqlDialect = language === 'postgresql' || language === 'mysql' || language === 'sqlite' || language === 'transactsql' ? language : 'standard';
  const before = lex(trimmed, dialect);
  const open = before.find((t) => t.open);
  if (open) throw unclosed(trimmed, open);
  let formatted: string;
  const { format: sqlFormatterLib } = await import('sql-formatter');
  try {
    formatted = sqlFormatterLib(trimmed, {
      language: language as SqlLanguage,
      tabWidth: options.tabWidth ?? 2,
      useTabs: options.useTabs ?? false,
      keywordCase: options.keywordCase ?? 'upper',
      ...(options.expressionWidth !== undefined && { expressionWidth: options.expressionWidth }),
      // Every style of parameter, in every dialect: without it, some dialects stop at :name or @name.
      paramTypes: { positional: true, named: [':', '@', '$'], numbered: ['$', '?'] }
    });
  } catch (error) {
    if (error instanceof RangeError) throw new Error('The text is nested too deeply to be formatted.');
    // The formatter explains at length which dialect it used. The first line holds the place.
    throw new Error(((error as Error).message.split('\n')[0] ?? 'The text could not be formatted.').replace(/\.$/, '').replace(/^Parse error: /, 'The text cannot be read: '));
  }
  // N'x', X'ff' and B'01' lose the join between the letter and the string.
  const count = prefixed(before);
  if (count) {
    const after = lex(formatted, dialect);
    const apart = after.filter((t, q) => t.t === 'word' && /^[NnXxBb]$/.test(t.s) && after[q + 1]?.t === 'string' && after[q + 1].i === t.e + 1 && formatted[t.e] === ' ');
    if (apart.length === count) for (const t of apart.reverse()) formatted = `${formatted.slice(0, t.e)}${formatted.slice(t.e + 1)}`;
  }
  return formatted;
}

/** The text on one line, without comments. Hints (/*+ ... *\/) and MySQL conditional comments (/*! ... *\/) are kept, because they change what runs. */
export function minifySqlQuery(input: string, options: { dialect?: SqlDialect } = {}): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('SQL input is empty.');
  }
  const tokens = lex(trimmed, options.dialect ?? 'standard', true);
  const open = tokens.find((t) => t.open);
  if (open) throw unclosed(trimmed, open);
  let out = '';
  let last: Token | undefined;
  for (const t of tokens) {
    if (t.t === 'comment' && !/^\/\*[!+]/.test(t.s)) continue;
    // A space stays where there was white space or a comment, except inside brackets, before a comma and around a dot.
    let space = !!last && t.gap;
    if (last && (/^[),;.]$/.test(t.s) || /^[(,;.]$/.test(last.s) || (t.s === '(' && /[=(,]$/.test(last.s)))) space = false;
    out += (space ? ' ' : '') + t.s;
    last = t;
  }
  return out;
}

const NUMERIC_ITEM = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;
/** Oracle stops here. */
const MAX_IN_ITEMS = 1000;

interface Item {
  text: string;
  quoted: boolean;
  isNull: boolean;
}

/** The values of a list: separated by commas, tabs or lines; a quoted value keeps its commas, and a doubled quote is one quote. */
function splitItems(input: string): Item[] {
  const items: Item[] = [];
  const isSeparator = (c: string) => c === ',' || c === '\n' || c === '\r' || c === '\t';
  let i = 0;
  while (i < input.length) {
    while (i < input.length && (isSeparator(input[i]) || input[i] === ' ')) i++;
    if (i >= input.length) break;
    const quote = input[i];
    if (quote === "'" || quote === '"') {
      let j = i + 1;
      let text = '';
      while (j < input.length) {
        if (input[j] === quote) {
          if (input[j + 1] === quote) {
            text += quote;
            j += 2;
            continue;
          }
          break;
        }
        text += input[j++];
      }
      let k = j + 1;
      while (input[k] === ' ') k++;
      if (j < input.length && (k >= input.length || isSeparator(input[k]))) {
        items.push({ text, quoted: true, isNull: false });
        i = k;
        continue;
      }
    }
    let j = i;
    while (j < input.length && !isSeparator(input[j])) j++;
    const text = input.slice(i, j).trim();
    if (text) items.push({ text, quoted: false, isNull: /^null$/i.test(text) });
    i = j;
  }
  return items;
}

export function generateSqlInClause(
  input: string,
  options: {
    column?: string;
    valueType?: 'auto' | 'string' | 'number';
    deduplicate?: boolean;
    multiline?: boolean;
    notIn?: boolean;
    dialect?: SqlDialect;
    /** Filled with the number of values in the list. */
    stats?: { items: number };
  } & Notes = {}
): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Provide at least one value to build an SQL IN clause.');
  }
  const dialect = options.dialect ?? 'standard';
  let items = splitItems(trimmed);
  if (options.deduplicate) {
    const seen = new Set<string>();
    items = items.filter((item) => {
      const key = `${item.quoted ? 'q' : item.isNull ? 'n' : 'u'}${item.text}`;
      return !seen.has(key) && seen.add(key);
    });
  }
  if (items.length === 0) {
    throw new Error('No non-empty values found.');
  }

  if (options.stats) options.stats.items = items.length;
  const mode = options.valueType ?? 'auto';
  const values = items.filter((item) => !item.isNull);
  const isNumeric = (item: Item) => !item.quoted && NUMERIC_ITEM.test(item.text);
  if (mode === 'number') {
    const wrong = values.findIndex((item) => !NUMERIC_ITEM.test(item.text));
    if (wrong >= 0) throw new Error(`Value ${items.indexOf(values[wrong]) + 1} is not a number, and value_type is number.`);
  }
  const treatAsNumber = mode === 'number' || (mode === 'auto' && values.length > 0 && values.every(isNumeric));
  if (mode === 'auto' && !treatAsNumber && values.some(isNumeric)) options.notes?.push('The list mixes numbers and text, so every value is written as text. Use value_type number or text to decide.');

  const formattedItems = items.map((item) => (item.isNull ? 'NULL' : treatAsNumber ? item.text : formatSqlLiteral(item.text, dialect)));
  const hasNull = items.some((item) => item.isNull);
  if (hasNull && options.notIn) options.notes?.push('NOT IN with NULL in the list will never match any row. Take the NULL out.');
  else if (hasNull) options.notes?.push('NULL in an IN list never matches: a NULL value is not equal to anything. Use IS NULL for it.');
  if (items.length > MAX_IN_ITEMS) options.notes?.push(`The list has ${items.length} values. Oracle accepts at most ${MAX_IN_ITEMS.toLocaleString('en-US')} in one IN list: cut it in several lists joined with OR.`);

  const op = options.notIn ? 'NOT IN' : 'IN';
  const body = options.multiline ? `(\n  ${formattedItems.join(',\n  ')}\n)` : `(${formattedItems.join(', ')})`;

  const col = options.column?.trim();
  return col ? `WHERE ${quoteSqlIdentifier(col, dialect, { splitDots: true })} ${op} ${body}` : `${op} ${body}`;
}

// ---------------------------------------------------------------------------
// Parameters in place of values
// ---------------------------------------------------------------------------

export type ParameterStyle = 'auto' | 'question' | 'numbered' | 'named' | 'at';
export type KeptNumbers = 'limit' | 'order_by' | 'types';

const TYPE_WORDS = /^(VARCHAR|CHAR|NVARCHAR|NCHAR|DECIMAL|DEC|NUMERIC|FLOAT|DOUBLE|TIMESTAMP|TIME|DATETIME2|DATETIMEOFFSET|VARBINARY|BINARY|BIT|INT|INTEGER|BIGINT|SMALLINT|TINYINT)$/;
const LIMIT_WORDS = ['LIMIT', 'OFFSET', 'TOP', 'FETCH', 'NEXT', 'FIRST'];
/** A minus sign is a sign, not a subtraction, only after one of these words. */
const SIGN_AFTER = new Set(['VALUES', 'WHERE', 'AND', 'OR', 'SET', 'BETWEEN', 'THEN', 'ELSE', 'WHEN', 'IN', 'LIKE', 'SELECT', 'HAVING', 'ON', 'NOT', 'RETURN', 'DEFAULT']);
/** A text after one of these words is a typed value or a name, which a placeholder cannot replace. */
const TYPED_LITERAL = new Set(['INTERVAL', 'DATE', 'TIME', 'TIMESTAMP', 'DATETIME', 'ESCAPE', 'TIMESTAMPTZ', 'UUID', 'JSON', 'JSONB']);
const DDL_START = new Set(['CREATE', 'ALTER', 'DROP', 'COMMENT', 'GRANT', 'REVOKE', 'SET']);
const BACKSLASH_ESCAPES: Record<string, string> = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', '0': '\0', Z: '\x1a', '\\': '\\', "'": "'", '"': '"' };

/** The text of a string literal, as the database reads it. */
function decodeString(literal: string, dialect: SqlDialect): string {
  const quote = literal.startsWith('"') ? '"' : "'";
  const body = literal.slice(literal.indexOf(quote) + 1, literal.endsWith(quote) ? -1 : undefined);
  const backslash = dialect === 'mysql' || /^[Ee]/.test(literal);
  let out = '';
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (backslash && c === '\\' && i + 1 < body.length) {
      const next = body[i + 1];
      if (next === 'x' && /^[0-9a-f]{2}$/i.test(body.slice(i + 2, i + 4))) {
        out += String.fromCharCode(parseInt(body.slice(i + 2, i + 4), 16));
        i += 3;
      } else if (next === 'u' && /^[0-9a-f]{4}$/i.test(body.slice(i + 2, i + 6))) {
        out += String.fromCharCode(parseInt(body.slice(i + 2, i + 6), 16));
        i += 5;
      } else {
        // MySQL keeps the backslash of \% and \_ because they are for LIKE.
        out += dialect === 'mysql' && (next === '%' || next === '_') ? `\\${next}` : (BACKSLASH_ESCAPES[next] ?? next);
        i++;
      }
    } else if (c === quote && body[i + 1] === quote) {
      out += quote;
      i++;
    } else out += c;
  }
  return out;
}

export interface Parameterized {
  sql: string;
  values: Array<string | number>;
  /** The literals that stayed in the text, as written. */
  kept: string[];
  style: Exclude<ParameterStyle, 'auto'>;
  /** Things the caller must know. */
  notes: string[];
}

/** Moves the values out of the text. Numbers that shape the query (LIMIT, TOP, type sizes, ORDER BY 1) and everything in DDL stay. */
export function parameterizeSql(sql: string, options: { dialect?: SqlDialect; style?: ParameterStyle; keep?: KeptNumbers[] } = {}): Parameterized {
  const dialect = options.dialect ?? 'standard';
  const keep = new Set<KeptNumbers>(options.keep ?? ['limit', 'order_by', 'types']);
  const style: Parameterized['style'] = !options.style || options.style === 'auto' ? (dialect === 'postgresql' ? 'numbered' : dialect === 'transactsql' ? 'at' : 'question') : options.style;
  if (style === 'numbered' && (dialect === 'mysql' || dialect === 'transactsql')) throw new Error(`${dialect === 'mysql' ? 'MySQL' : 'SQL Server'} has no numbered placeholders. Use style question${dialect === 'mysql' ? '' : ', named or at'}.`);
  const tokens = lex(sql, dialect);
  const open = tokens.find((t) => t.open);
  if (open) throw unclosed(sql, open);
  const existing = tokens.find((t) => t.t === 'param' && !t.at);
  if (existing) throw new Error('The text has placeholders already (?, $1 or :name). New ones would clash with them.');
  const values: Parameterized['values'] = [];
  const kept: string[] = [];
  const notes: string[] = [];
  const first = tokens[0];
  const isDdl = !!first && first.t === 'word' && DDL_START.has(first.u);
  const placeholder = (n: number) => (style === 'question' ? '?' : style === 'numbered' ? (dialect === 'sqlite' ? `?${n}` : `$${n}`) : style === 'named' ? `:p${n}` : `@p${n}`);
  let out = '';
  let last = 0;
  let lastKeyword = '';
  // For each open bracket: whether it holds the size of a type.
  const brackets: boolean[] = [];
  let arithmetic = false;
  tokens.forEach((t, k) => {
    const p = tokens[k - 1];
    if (t.t === 'word') lastKeyword = t.u;
    if (t.t === 'punct' && t.s === '(') brackets.push(!!p && p.t === 'word' && TYPE_WORDS.test(p.u));
    if (t.t === 'punct' && t.s === ')') brackets.pop();
    if (!(t.t === 'string' || t.t === 'number')) return;
    const prevKeyword = p && p.t === 'word' ? p.u : '';
    const keepIt = () => kept.push(t.s);
    // What is selected without a table, such as SELECT 1, is a constant of the query, and a placeholder there has no type.
    if (isDdl || lastKeyword === 'SELECT' || (t.t === 'string' && (/^[XxBb]'/.test(t.s) || t.s.startsWith('$') || TYPED_LITERAL.has(prevKeyword)))) return keepIt();
    if (t.t === 'number') {
      const isLimit = (LIMIT_WORDS.includes(prevKeyword) || ((lastKeyword === 'LIMIT' || lastKeyword === 'OFFSET') && p?.s === ',')) && keep.has('limit');
      const isType = brackets.at(-1) === true && keep.has('types');
      const isPosition = lastKeyword === 'BY' && (prevKeyword === 'BY' || p?.s === ',') && keep.has('order_by');
      if (isLimit || isType || isPosition || prevKeyword === 'INTERVAL') return keepIt();
      if (!/^\d+(\.\d+)?$/.test(t.s)) return keepIt();
    }
    // A minus belongs to the number after an operator, a bracket, a comma or some words, and not after a name or a value.
    const before = tokens[k - 2];
    const isNegative = t.t === 'number' && p?.t === 'op' && p.s === '-' && (!before || before.t === 'op' || before.t === 'punct' ? before?.s !== ')' : before.t === 'word' && SIGN_AFTER.has(before.u));
    let value: string | number;
    if (t.t === 'number') {
      value = (isNegative ? -1 : 1) * Number(t.s);
      if (significantDigits(t.s) > 15) {
        value = (isNegative ? '-' : '') + t.s;
        notes.push('A number with more than 15 digits is given as text, so that no digit is lost.');
      }
    } else value = decodeString(t.s, dialect);
    values.push(value);
    const from = isNegative ? p!.i : t.i;
    const text = placeholder(values.length);
    const neighbour = [tokens[k - 1], tokens[k + 1]].some((x) => x?.t === 'op' && /^[-+*/%]$/.test(x.s) && x !== (isNegative ? p : undefined));
    if (neighbour) arithmetic = true;
    out += sql.slice(last, from) + (prevKeyword === 'TOP' && t.t === 'number' ? `(${text})` : text);
    last = t.e;
  });
  if (isDdl) notes.push('This statement defines a structure: a placeholder cannot replace a value in it, so nothing was moved.');
  if (values.length) {
    notes.push('A placeholder replaces one value. It cannot replace a table or column name, a sort direction (ASC or DESC) or a whole IN list: write one placeholder for each item, and choose names and directions from a fixed list in your program.');
    if (dialect === 'postgresql' && arithmetic) notes.push('PostgreSQL may need a cast for a placeholder next to an operator, as in $2::int - $3::int, where it cannot guess the type.');
  }
  return { sql: out + sql.slice(last), values, kept, style, notes };
}
