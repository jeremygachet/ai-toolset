import Papa from 'papaparse';
import { format as sqlFormatterLib, type KeywordCase, type SqlLanguage } from 'sql-formatter';

export type SqlInsertDialect = 'standard' | 'postgresql' | 'mysql' | 'sqlite' | 'sqlserver';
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

function parseJsonStrict(input: string): unknown {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('JSON input is empty.');
  }
  try {
    return JSON.parse(trimmed);
  } catch (err) {
    throw new Error(`Invalid JSON: ${err instanceof Error ? err.message : String(err)}`);
  }
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

// ---------------------------------------------------------------------------
// 6. SQL Dialect Helpers, JSON-to-SQL, CSV-to-SQL, SQL INSERT & IN Generators
// ---------------------------------------------------------------------------

export function quoteSqlIdentifier(name: string, dialect: SqlInsertDialect = 'standard'): string {
  const clean = name.trim() || 'column';
  switch (dialect) {
    case 'mysql':
      return `\`${clean.replace(/`/g, '``')}\``;
    case 'sqlserver':
      return `[${clean.replace(/]/g, ']]')}]`;
    default:
      return `"${clean.replace(/"/g, '""')}"`;
  }
}

export function formatSqlLiteral(value: unknown, dialect: SqlInsertDialect = 'standard'): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : 'NULL';
  }
  if (typeof value === 'boolean') {
    if (dialect === 'sqlserver' || dialect === 'sqlite') {
      return value ? '1' : '0';
    }
    return value ? 'TRUE' : 'FALSE';
  }
  if (typeof value === 'object') {
    const json = JSON.stringify(value);
    return `'${json.replace(/'/g, "''")}'`;
  }
  return `'${String(value).replace(/'/g, "''")}'`;
}

function inferSqlColumnType(values: unknown[], dialect: SqlInsertDialect): string {
  const nonNull = values.filter((v) => v !== null && v !== undefined);
  if (nonNull.length === 0) return 'TEXT';
  if (nonNull.every((v) => typeof v === 'boolean')) {
    return dialect === 'sqlserver' ? 'BIT' : dialect === 'sqlite' ? 'INTEGER' : 'BOOLEAN';
  }
  if (nonNull.every((v) => typeof v === 'number' && Number.isInteger(v))) {
    return 'INTEGER';
  }
  if (nonNull.every((v) => typeof v === 'number')) {
    return dialect === 'postgresql' ? 'DOUBLE PRECISION' : dialect === 'sqlserver' ? 'FLOAT' : 'REAL';
  }
  return dialect === 'sqlserver' ? 'NVARCHAR(MAX)' : 'TEXT';
}

export function generateSqlInsert(
  tableName: string,
  columns: string[],
  rows: unknown[][],
  options: {
    dialect?: SqlInsertDialect;
    batchSize?: number;
    includeCreateTable?: boolean;
  } = {}
): string {
  const dialect = options.dialect ?? 'postgresql';
  const cleanTable = tableName.trim() || 'records';
  const batchSize = Math.max(1, options.batchSize ?? 100);
  if (columns.length === 0) {
    throw new Error('At least one column is required to generate SQL INSERT statements.');
  }
  if (rows.length === 0) {
    throw new Error('At least one data row is required to generate SQL INSERT statements.');
  }

  const quotedTable = quoteSqlIdentifier(cleanTable, dialect);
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
    statements.push(
      `INSERT INTO ${quotedTable} (${quotedCols.join(', ')}) VALUES\n  ${valueTuples.join(',\n  ')};`
    );
  }

  return statements.join('\n\n');
}

export function jsonToSqlInsert(
  input: string,
  options: {
    tableName?: string;
    dialect?: SqlInsertDialect;
    batchSize?: number;
    includeCreateTable?: boolean;
  } = {}
): string {
  const parsed = parseJsonStrict(input);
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
  const rows = records.map((rec) => columns.map((c) => (Object.prototype.hasOwnProperty.call(rec, c) ? rec[c] : null)));

  return generateSqlInsert(options.tableName || 'records', columns, rows, options);
}

function coerceTabularCell(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed === '' || /^null$/i.test(trimmed)) return null;
  if (/^true$/i.test(trimmed)) return true;
  if (/^false$/i.test(trimmed)) return false;
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isSafeInteger(num) || !Number.isInteger(num)) {
      return num;
    }
  }
  return raw;
}

export function csvToSql(
  input: string,
  options: {
    tableName?: string;
    dialect?: SqlInsertDialect;
    delimiter?: string;
    hasHeader?: boolean;
    batchSize?: number;
    includeCreateTable?: boolean;
  } = {}
): string {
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
    columns = Array.from({ length: maxCols }, (_, i) => {
      const rawName = (headerRow[i] ?? '').trim();
      return rawName || `col_${i + 1}`;
    });
    dataRows = matrix.slice(1);
    if (dataRows.length === 0) {
      throw new Error('CSV has a header row but no data rows.');
    }
  } else {
    columns = Array.from({ length: maxCols }, (_, i) => `col_${i + 1}`);
    dataRows = matrix;
  }

  const typedRows = dataRows.map((row) =>
    columns.map((_, idx) => (idx < row.length ? coerceTabularCell(row[idx]) : null))
  );

  return generateSqlInsert(options.tableName || 'records', columns, typedRows, {
    dialect: options.dialect,
    batchSize: options.batchSize,
    includeCreateTable: options.includeCreateTable
  });
}

export function generateSqlInsertFromText(
  input: string,
  options: {
    tableName?: string;
    dialect?: SqlInsertDialect;
    batchSize?: number;
    includeCreateTable?: boolean;
    delimiter?: string;
    hasHeader?: boolean;
  } = {}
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
// 7. SQL Formatter, SQL Minifier, SQL IN Clause
// ---------------------------------------------------------------------------

export function formatSqlQuery(
  input: string,
  options: {
    language?: SqlFormatLanguage;
    tabWidth?: number;
    useTabs?: boolean;
    keywordCase?: KeywordCase;
  } = {}
): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('SQL input is empty.');
  }
  return sqlFormatterLib(trimmed, {
    language: (options.language ?? 'sql') as SqlLanguage,
    tabWidth: options.tabWidth ?? 2,
    useTabs: options.useTabs ?? false,
    keywordCase: options.keywordCase ?? 'upper'
  });
}

export function minifySqlQuery(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('SQL input is empty.');
  }

  const tokens: Array<{ type: 'word' | 'string' | 'punct' | 'space'; text: string }> = [];
  let i = 0;
  const len = trimmed.length;

  while (i < len) {
    const ch = trimmed[i];

    // Whitespace
    if (/\s/.test(ch)) {
      while (i < len && /\s/.test(trimmed[i])) i++;
      tokens.push({ type: 'space', text: ' ' });
      continue;
    }

    // Line comment --
    if (ch === '-' && trimmed[i + 1] === '-') {
      i += 2;
      while (i < len && trimmed[i] !== '\n') i++;
      tokens.push({ type: 'space', text: ' ' });
      continue;
    }

    // Block comment /* ... */
    if (ch === '/' && trimmed[i + 1] === '*') {
      i += 2;
      while (i < len && !(trimmed[i] === '*' && trimmed[i + 1] === '/')) i++;
      i += 2;
      tokens.push({ type: 'space', text: ' ' });
      continue;
    }

    // Single / double / backtick quoted strings or identifiers
    if (ch === '\'' || ch === '"' || ch === '`') {
      const q = ch;
      let start = i;
      i++;
      while (i < len) {
        if (trimmed[i] === '\\' && i + 1 < len) {
          i += 2;
          continue;
        }
        if (trimmed[i] === q) {
          if (trimmed[i + 1] === q) {
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      tokens.push({ type: 'string', text: trimmed.slice(start, i) });
      continue;
    }

    // Bracketed identifier [col name]
    if (ch === '[') {
      const start = i;
      i++;
      while (i < len && trimmed[i] !== ']') i++;
      if (i < len) i++;
      tokens.push({ type: 'string', text: trimmed.slice(start, i) });
      continue;
    }

    // Dollar-quoted Postgres string $tag$...$tag$
    if (ch === '$') {
      const m = trimmed.slice(i).match(/^\$([A-Za-z0-9_]*)\$/);
      if (m) {
        const tag = m[0];
        const endIdx = trimmed.indexOf(tag, i + tag.length);
        if (endIdx !== -1) {
          tokens.push({ type: 'string', text: trimmed.slice(i, endIdx + tag.length) });
          i = endIdx + tag.length;
          continue;
        }
      }
    }

    // Punctuation delimiters
    if ('(),;.'.includes(ch)) {
      tokens.push({ type: 'punct', text: ch });
      i++;
      continue;
    }

    // Multi-char operators or word tokens
    if (/[A-Za-z0-9_@$]/.test(ch)) {
      const start = i;
      while (i < len && /[A-Za-z0-9_@$]/.test(trimmed[i])) i++;
      tokens.push({ type: 'word', text: trimmed.slice(start, i) });
      continue;
    }

    tokens.push({ type: 'punct', text: ch });
    i++;
  }

  const noSpaceAround = new Set(['(', ')', ',', ';', '.']);
  let out = '';
  let pendingSpace = false;
  let prevChar = '';

  for (let idx = 0; idx < tokens.length; idx++) {
    const tok = tokens[idx];
    if (tok.type === 'space') {
      pendingSpace = true;
      continue;
    }

    const firstChar = tok.text[0];
    const lastChar = tok.text[tok.text.length - 1];
    const suppressSpace =
      !out ||
      (tok.type === 'punct' && noSpaceAround.has(tok.text) && tok.text !== '(') ||
      (tok.type === 'punct' && tok.text === '(' && /[=(,]/.test(prevChar)) ||
      (noSpaceAround.has(prevChar) && prevChar !== ')');

    const hazardCommentJoin =
      (prevChar === '-' && firstChar === '-') || (prevChar === '/' && firstChar === '*');

    const needsWordSep =
      /[A-Za-z0-9_$'"`\]]/.test(prevChar) && /[A-Za-z0-9_$'"`\[]/.test(firstChar);

    if ((pendingSpace && !suppressSpace) || hazardCommentJoin || needsWordSep) {
      out += ' ';
    }

    out += tok.text;
    prevChar = lastChar;
    pendingSpace = false;
  }

  return out.trim();
}

export function generateSqlInClause(
  input: string,
  options: {
    column?: string;
    valueType?: 'auto' | 'string' | 'number';
    deduplicate?: boolean;
    multiline?: boolean;
    notIn?: boolean;
  } = {}
): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Provide at least one value to build an SQL IN clause.');
  }

  let items = trimmed
    .split(/\r?\n|\t|,/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .map((s) => {
      if ((s.startsWith('\'') && s.endsWith('\'')) || (s.startsWith('"') && s.endsWith('"'))) {
        return s.slice(1, -1);
      }
      return s;
    });

  if (options.deduplicate) {
    items = Array.from(new Set(items));
  }
  if (items.length === 0) {
    throw new Error('No non-empty values found.');
  }

  const mode = options.valueType ?? 'auto';
  const isNumericAll = items.every((item) => /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(item));
  const treatAsNumber = mode === 'number' || (mode === 'auto' && isNumericAll);

  const formattedItems = items.map((item) => {
    if (treatAsNumber && /^-?\d+(?:\.\d+)?$/.test(item)) {
      return item;
    }
    return `'${item.replace(/'/g, "''")}'`;
  });

  const op = options.notIn ? 'NOT IN' : 'IN';
  const body = options.multiline
    ? `(\n  ${formattedItems.join(',\n  ')}\n)`
    : `(${formattedItems.join(', ')})`;

  const col = options.column?.trim();
  return col ? `WHERE ${col} ${op} ${body}` : `${op} ${body}`;
}
