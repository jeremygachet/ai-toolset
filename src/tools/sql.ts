import { readText } from '../lib/files';
import { type Args, type Context, type Family, type Field, type Operation, type Outcome, type OutputFile, ToolError } from '../lib/operation';

// Engines load only when an operation runs, so that the list stays fast. The parser builds load one at a time, from the check.
const engine = () => import('../../vendor/jellykit/engines/sql-engine');
const checker = () => import('../../vendor/jellykit/engines/sql-check');
const lexer = () => import('../../vendor/jellykit/engines/sql-lexer');

/** The first line of every answer of this family. */
export const SQL_WARNING =
  'SQL tools only read and rewrite text. They do not run the SQL and do not see your database, so they cannot prove that a query is correct or safe. Read the result, send values as parameters from your program, and test on a copy of the data before you run it on real data.';

const DIALECTS = ['standard', 'postgresql', 'mysql', 'sqlite', 'transactsql'];
const ENCODINGS = ['utf-8', 'utf-16le', 'utf-16be', 'windows-1252'];
const LANGUAGES: Record<string, string> = { standard: 'sql', postgresql: 'postgresql', mysql: 'mysql', sqlite: 'sqlite', transactsql: 'transactsql' };
const NAMES: Record<string, string> = { standard: 'standard SQL', postgresql: 'PostgreSQL', mysql: 'MySQL', sqlite: 'SQLite', transactsql: 'SQL Server' };

/** One text for a tool of the family. Above it, the answer would be too slow or too long to be useful. */
const MAX_TEXT = 1_000_000;
const MAX_DATA = 20_000_000;
/** All the texts of one list together. */
const MAX_TOTAL = 8_000_000;

const dialect: Field = { type: 'string', enum: DIALECTS, description: 'The SQL dialect: standard (read like PostgreSQL), postgresql, mysql, sqlite or transactsql (SQL Server). Default standard.' };
const inputFields: Record<string, Field> = {
  text: { type: 'string', description: 'The SQL itself, for short text.' },
  path: { type: 'string', description: 'Absolute path of the file that holds the SQL.' },
  texts: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 100, card: '[str]', description: 'Instead of text: up to 100 texts, each with its own answer.' },
  paths: { type: 'array', items: { type: 'string', minLength: 1 }, minItems: 1, maxItems: 100, card: '[path]', description: 'Instead of path: up to 100 files, each with its own answer.' },
  encoding: { type: 'string', enum: ENCODINGS, description: 'Encoding of the file or files. Default utf-8.' }
};
const SOURCE_HINT = 'exactly one of text, path, texts, paths';

const fail = (message: string, fix?: string): never => {
  throw new ToolError('INVALID_INPUT', message, fix);
};
const check = (isRight: boolean, message: string, fix?: string): void => {
  if (!isRight) fail(message, fix);
};
/** Fields that fit one choice only are refused for the others, because they would have no effect. */
function onlyFor(args: Args, names: string[], fits: boolean, choice: string): void {
  const extra = names.find((name) => args[name] !== undefined);
  check(fits || extra === undefined, `${extra} is only for ${choice}`);
}
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

interface Source {
  /** For a list: where the text comes from. */
  item?: string;
  text?: string;
  failure?: string;
}

/** The texts of a call: one, or a list. A list never stops for a text that cannot be read, except when a file is refused or needs approval. */
async function readSources(args: Args, context: Context, notes: string[], limit: number): Promise<{ many: boolean; sources: Source[] }> {
  const given = ['text', 'path', 'texts', 'paths'].filter((name) => args[name] !== undefined);
  check(given.length === 1, 'Give exactly one of text, path, texts and paths');
  check(args.texts === undefined || args.encoding === undefined, 'encoding is only for path and paths');
  const verify = (text: string): string | undefined => (!text.trim() ? 'The text is empty' : text.length > limit ? `The text has ${text.length} characters; the limit is ${limit.toLocaleString('en-US')}` : undefined);
  if (args.texts === undefined && args.paths === undefined) {
    const text = await readText(context, args, '', notes);
    const problem = verify(text);
    if (problem) throw new ToolError(text.trim() ? 'TOO_LARGE' : 'INVALID_INPUT', problem, text.trim() ? 'Cut the text in parts, or ask for a smaller file.' : 'Give the SQL in text or path.');
    return { many: false, sources: [{ text }] };
  }
  const own: string[] = [];
  let total = 0;
  const sources = await Promise.all(
    (args.paths ?? args.texts).map(async (entry: string, index: number): Promise<Source> => {
      const item = args.paths ? entry : `texts[${index}]`;
      let text = entry;
      if (args.paths) {
        try {
          text = await readText(context, { path: entry, encoding: args.encoding }, '', own);
        } catch (error) {
          if (!(error instanceof ToolError) || error.code === 'NEEDS_APPROVAL' || error.code === 'REFUSED_PATH') throw error;
          return { item, failure: error.message };
        }
      }
      return { item, text };
    })
  );
  for (const source of sources) {
    if (source.text === undefined) continue;
    total += source.text.length;
    const problem = verify(source.text) ?? (total > MAX_TOTAL ? `All the texts together have more than ${MAX_TOTAL.toLocaleString('en-US')} characters` : undefined);
    if (problem) {
      source.failure = problem;
      source.text = undefined;
    }
  }
  notes.push(...new Set(own));
  return { many: true, sources };
}

/** What one text gave. */
interface Answer {
  result: Record<string, unknown>;
  /** The text made from the SQL. In a list, it goes to data with the name of its item. */
  content?: string;
  /** Other texts made from the SQL: for one text, the data of the answer; for a list, added to the entry of the item. */
  data?: Record<string, unknown>;
  warnings?: string[];
  assumptions?: string[];
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Runs one function on the text of the call, or on each text of a list, and shapes the answer. */
async function perText(args: Args, context: Context, limit: number, name: string, run: (text: string, index: number) => Promise<Answer> | Answer): Promise<Outcome> {
  const notes: string[] = [];
  const { many, sources } = await readSources(args, context, notes, limit);
  if (!many) {
    const answer = await run(sources[0].text!, 0);
    return {
      result: answer.result,
      ...(answer.content !== undefined && { content: answer.content }),
      ...(answer.data !== undefined && { data: answer.data }),
      assumptions: [...notes, ...(answer.assumptions ?? [])],
      warnings: answer.warnings
    };
  }
  const entries: Array<Record<string, unknown>> = [];
  const data: Array<Record<string, unknown>> = [];
  const warnings = new Set<string>();
  const assumptions = new Set<string>();
  for (const [index, { item, text, failure }] of sources.entries()) {
    if (text === undefined) {
      entries.push({ item, failure });
      continue;
    }
    try {
      const answer = await run(text, index);
      entries.push({ item, ...answer.result });
      if (answer.content !== undefined || answer.data !== undefined) data.push({ item, ...(answer.content !== undefined && { sql: answer.content }), ...answer.data });
      for (const one of answer.warnings ?? []) warnings.add(one);
      for (const one of answer.assumptions ?? []) assumptions.add(one);
    } catch (error) {
      entries.push({ item, failure: message(error) });
    }
  }
  const failed = entries.filter((entry) => entry.failure !== undefined).length;
  if (failed === entries.length) throw new ToolError('INVALID_INPUT', `${name} could not read any of the ${plural(entries.length, 'text')}: ${entries[0].failure}`);
  return {
    result: { count: entries.length, failed, items: entries },
    ...(data.length > 0 && { data }),
    assumptions: [...notes, ...assumptions],
    warnings: [...warnings]
  };
}

/** Puts the warning of the family first in every answer. */
function withWarning(operation: Operation): Operation {
  return {
    ...operation,
    async run(...input) {
      const outcome = await operation.run(...input);
      return { ...outcome, warnings: [SQL_WARNING, ...(outcome.warnings ?? [])] };
    }
  };
}

const statementCount = async (text: string, dialect: string): Promise<number> => {
  const { lex, splitStatements } = await lexer();
  return splitStatements(text, lex(text, dialect as never).filter((t) => t.t !== 'openComment'), dialect as never).length;
};

// ---------------------------------------------------------------------------
// check_sql
// ---------------------------------------------------------------------------

/** What of the findings still fits in an answer, with the rest of it. */
const FINDINGS_BUDGET = 12_000;

interface Reported {
  rule: string;
  severity: string;
  line: number;
  column: number;
  message: string;
  advice: string;
  fix?: { kind: string; line: number; column: number; length: number; with: string };
}

const FIX_NOTES: Record<string, string> = {
  'equals-null': 'A fix of the kind changes-result was applied (= NULL became IS NULL): a query that worked now returns other rows. Read it before you run it.'
};

async function checkOne(text: string, args: Args, budget: { left: number }): Promise<{ answer: Answer; report: Record<string, unknown> }> {
  const { dialect: chosen = 'standard', apply = 'none', rules, skip, hints = false, min_severity: minimum = 'advice' } = args;
  const [{ checkSql, applyFixes, RULES }, { LineIndex }] = await Promise.all([checker(), lexer()]);
  for (const list of [rules, skip] as Array<string[] | undefined>) {
    const unknown = list?.find((id) => !(id in RULES));
    check(unknown === undefined, `There is no rule "${String(unknown).slice(0, 40)}"`, `The rules are: ${Object.keys(RULES).join(', ')}.`);
  }
  const checked = await checkSql(text, { dialect: chosen, hints });
  const order: Record<string, number> = { error: 0, warning: 1, advice: 2 };
  const wanted = checked.findings.filter((f) => order[f.severity] <= order[minimum] && (!rules || rules.includes(f.rule)) && !skip?.includes(f.rule));
  const counts = { error: 0, warning: 0, advice: 0 };
  const byRule: Record<string, number> = {};
  for (const f of wanted) {
    counts[f.severity]++;
    byRule[f.rule] = (byRule[f.rule] ?? 0) + 1;
  }
  const index = new LineIndex(text);
  const reported: Reported[] = [];
  let used = 0;
  for (const f of wanted) {
    const entry: Reported = {
      rule: f.rule,
      severity: f.severity,
      line: f.line,
      column: f.column,
      message: f.message,
      advice: f.advice,
      ...(f.fix && { fix: { kind: f.fix.kind, ...(({ line, column }) => ({ line, column }))(index.at(f.fix.at)), length: f.fix.end - f.fix.at, with: f.fix.to } })
    };
    const size = JSON.stringify(entry).length + 1;
    if (used + size > budget.left) break;
    used += size;
    reported.push(entry);
  }
  budget.left -= used;

  const warnings: string[] = [];
  const assumptions: string[] = [];
  let corrected: string | undefined;
  let applied: Array<{ rule: string; line: number; column: number; kind: string }> = [];
  if (apply !== 'none') {
    const done = applyFixes(text, wanted, apply);
    if (done.applied.length) {
      // A fix must not make a text that the parser read unreadable.
      const again = checked.syntax.status === 'ok' ? await checkSql(done.sql, { dialect: chosen }) : undefined;
      if (again && again.syntax.status !== 'ok') warnings.push('The fixes were not applied: they would have made the text fail the syntax check.');
      else {
        corrected = done.sql;
        applied = done.applied.map((f) => ({ rule: f.rule, line: f.line, column: f.column, kind: f.fix!.kind }));
        for (const rule of new Set(done.applied.filter((f) => f.fix!.kind === 'changes-result').map((f) => f.rule))) if (FIX_NOTES[rule]) warnings.push(FIX_NOTES[rule]);
      }
    }
  }
  const { syntax } = checked;
  if (syntax.status === 'not-checked' && syntax.reason) assumptions.push(`The syntax was not fully checked: ${syntax.reason}. The parser of ${NAMES[chosen]} does not know all of the language, so a text that it cannot read is not called wrong. The rules ran anyway.`);
  const result = {
    dialect: chosen,
    statements: checked.statements,
    syntax: syntax.status,
    counts,
    by_rule: byRule,
    findings: reported,
    ...(reported.length < wanted.length && { truncated: true, shown: reported.length }),
    corrected: corrected !== undefined,
    ...(applied.length > 0 && { applied })
  };
  return {
    answer: { result, ...(corrected !== undefined && { content: corrected }), warnings, assumptions },
    report: { ...result, findings: wanted.map((f) => ({ rule: f.rule, severity: f.severity, line: f.line, column: f.column, message: f.message, advice: f.advice, ...(f.fix && { fix: { kind: f.fix.kind, ...index.at(f.fix.at), length: f.fix.end - f.fix.at, with: f.fix.to } }) })), truncated: undefined, shown: undefined }
  };
}

// ---------------------------------------------------------------------------
// data_to_sql
// ---------------------------------------------------------------------------

const DELIMITERS: Record<string, string> = { comma: ',', semicolon: ';', tab: '\t', pipe: '|', colon: ':', space: ' ' };

/** The text of one input that is read as rows. */
function isJson(text: string): boolean {
  return /^[\s\uFEFF]*[[{]/.test(text);
}

const operations: Operation[] = [
    {
      name: 'format_sql',
      title: 'Format SQL text, one text or many, for reading or as one compact line, in 5 dialects, without running it',
      savable: true,
      slow: true,
      fields: {
        ...inputFields,
        dialect,
        keyword_case: { type: 'string', enum: ['upper', 'lower', 'preserve'], description: 'The case of keywords such as SELECT. Default upper. Names keep their case.' },
        indent: { type: 'integer', minimum: 1, maximum: 8, description: 'Spaces for each level. Default 2.' },
        use_tabs: { type: 'boolean', description: 'Indent with tabs instead of spaces.' },
        layout: { type: 'string', enum: ['expanded', 'compact'], description: 'expanded: one clause on each line (default). compact: one line, with the comments removed except hints and MySQL conditional comments.' },
        max_line: { type: 'integer', minimum: 20, maximum: 200, description: 'The width up to which a bracket stays on one line in the expanded layout. Default 50.' }
      },
      required: [],
      hint: SOURCE_HINT,
      example: { text: 'select a,b from t where x=1', dialect: 'postgresql' },
      async run(args, context) {
        const { dialect: chosen = 'standard', keyword_case, indent, use_tabs, layout = 'expanded', max_line } = args;
        onlyFor(args, ['keyword_case', 'indent', 'use_tabs', 'max_line'], layout === 'expanded', 'layout expanded');
        check(!(use_tabs && indent !== undefined), 'indent counts spaces, so it cannot go with use_tabs');
        const sqlEngine = await engine();
        return perText(args, context, MAX_TEXT, 'format_sql', async (text) => {
          const warnings: string[] = [];
          let formatted: string;
          try {
            if (layout === 'compact') {
              formatted = sqlEngine.minifySqlQuery(text, { dialect: chosen });
              const { lex } = await lexer();
              if (lex(text, chosen, true).some((t) => t.t === 'comment' && !/^\/\*[!+]/.test(t.s))) warnings.push('The comments were removed. Hints (/*+ ... */) and MySQL conditional comments (/*! ... */) stay, because they change what runs.');
            } else {
              formatted = sqlEngine.formatSqlQuery(text, { language: LANGUAGES[chosen] as never, tabWidth: indent, useTabs: use_tabs, keywordCase: keyword_case, expressionWidth: max_line });
            }
          } catch (error) {
            throw new ToolError('INVALID_INPUT', message(error), 'Close the string, name or bracket that it names, or check the dialect.');
          }
          return {
            result: { dialect: chosen, layout, statements: await statementCount(text, chosen), changed: formatted !== text.trim() },
            content: formatted,
            warnings
          };
        });
      }
    },
    {
      name: 'check_sql',
      title: 'Check SQL text for syntax errors and risky or slow writing, with advice and safe fixes, without running it',
      slow: true,
      fields: {
        ...inputFields,
        dialect,
        apply: { type: 'string', enum: ['none', 'safe', 'all'], description: 'none: only report (default). safe: also give the text with the fixes that cannot change what a working query returns. all: also the fixes that can, such as = NULL to IS NULL.' },
        rules: { type: 'array', items: { type: 'string' }, maxItems: 40, card: '[rule]', description: 'Only these rules, by id, such as write-without-where.' },
        skip: { type: 'array', items: { type: 'string' }, maxItems: 40, card: '[rule]', description: 'Leave these rules out, by id.' },
        hints: { type: 'boolean', description: 'Also give two rules that are often right but not always: literal-value and union-all-possible. Default false.' },
        min_severity: { type: 'string', enum: ['advice', 'warning', 'error'], description: 'The least severe finding to give. Default advice, which gives all.' },
        output_path: { type: 'string', description: 'Absolute path of a new file. With one text and apply safe or all: the corrected SQL. Otherwise: the whole report as JSON, with all the findings.' }
      },
      required: [],
      hint: `${SOURCE_HINT}; the findings carry rule, severity, line, column, message, advice`,
      example: { text: 'UPDATE users SET active = 0', dialect: 'postgresql' },
      async run(args, context) {
        check(!(args.rules && args.skip), 'Give rules or skip, not both');
        const target = args.output_path === undefined ? undefined : await context.checkOutput(args.output_path);
        const budget = { left: FINDINGS_BUDGET };
        const reports: Array<Record<string, unknown>> = [];
        const corrections: Array<{ item?: string; sql: string }> = [];
        let single: string | undefined;
        const outcome = await perText(args, context, MAX_TEXT, 'check_sql', async (text, index) => {
          const { answer, report } = await checkOne(text, args, budget);
          reports[index] = report;
          if (answer.content !== undefined) corrections.push({ sql: answer.content });
          return target === undefined ? answer : { ...answer, content: undefined };
        });
        if (target === undefined) return outcome;
        // To a file: the corrected text of one input, or else the whole report.
        const hasOne = args.texts === undefined && args.paths === undefined;
        single = hasOne && corrections.length === 1 ? corrections[0].sql : undefined;
        const bytes = new TextEncoder().encode(single ?? `${JSON.stringify(hasOne ? reports[0] : { items: reports }, null, 2)}\n`);
        const files: OutputFile[] = [{ path: target, bytes }];
        return { ...outcome, files };
      }
    },
    {
      name: 'parameterize_sql',
      title: 'Replace the values written in SQL text with placeholders and list the values, in the style of the dialect',
      savable: true,
      slow: true,
      fields: {
        ...inputFields,
        dialect,
        style: { type: 'string', enum: ['auto', 'question', 'numbered', 'named', 'at'], description: 'auto (default): $1 for PostgreSQL, ? for MySQL, SQLite and standard, @p1 for SQL Server. Or ?, $1 (?1 in SQLite), :p1 or @p1.' },
        keep_numbers_in: { type: 'array', items: { type: 'string', enum: ['limit', 'order_by', 'types'] }, maxItems: 3, card: '[limit|order_by|types]', description: 'Numbers that stay in the text because they shape the query. Default all three: after LIMIT, OFFSET, TOP and FETCH; positions in ORDER BY and GROUP BY; sizes of types such as VARCHAR(10). Give [] to move all numbers.' }
      },
      required: [],
      hint: SOURCE_HINT,
      example: { text: "SELECT id FROM users WHERE name = 'O''Brien' AND age > 18 LIMIT 10", dialect: 'postgresql' },
      async run(args, context) {
        const { dialect: chosen = 'standard', style = 'auto', keep_numbers_in } = args;
        const { parameterizeSql } = await engine();
        return perText(args, context, MAX_TEXT, 'parameterize_sql', (text) => {
          let done: ReturnType<typeof parameterizeSql>;
          try {
            done = parameterizeSql(text, { dialect: chosen, style, keep: keep_numbers_in });
          } catch (error) {
            throw new ToolError('INVALID_INPUT', message(error));
          }
          return {
            result: { dialect: chosen, style: done.style, count: done.values.length },
            data: { sql: done.sql, values: done.values, kept_in_text: done.kept },
            warnings: done.notes
          };
        });
      }
    },
    {
      name: 'quote_sql',
      title: 'Quote SQL names and values for a dialect, with the escapes that PostgreSQL, MySQL, SQLite and SQL Server need',
      savable: true,
      fields: {
        dialect,
        identifiers: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 1000, card: '[name]', description: 'Names of tables and columns, such as "public.users".' },
        values: { type: 'array', items: {}, minItems: 1, maxItems: 1000, card: '[any]', description: 'Values: text, numbers, booleans, null, objects and lists (written as JSON text).' },
        text: { type: 'string', description: 'Instead of identifiers or values: one name or value for each line. Needs lines_as.' },
        path: { type: 'string', description: 'Absolute path of a file with one name or value for each line. Needs lines_as.' },
        encoding: { type: 'string', enum: ENCODINGS, description: 'Encoding of the file. Default utf-8.' },
        lines_as: { type: 'string', enum: ['identifiers', 'values'], description: 'What the lines of text or path are.' },
        split_dots: { type: 'boolean', description: 'Quote schema.table as two names. Default true. Give false for a name that holds a dot.' },
        value_type: { type: 'string', enum: ['auto', 'text', 'number', 'boolean', 'timestamp', 'bytes_hex'], description: 'How to read every value. auto (default): by its type. A number as text stays exact. timestamp is ISO 8601 text. bytes_hex is hexadecimal text.' }
      },
      required: [],
      hint: 'identifiers or values, or text or path with lines_as',
      example: { dialect: 'mysql', identifiers: ['my db.order'], values: ["a\\b'c"] },
      async run(args, context) {
        const { dialect: chosen = 'standard', split_dots = true, value_type = 'auto', lines_as } = args;
        const hasLines = args.text !== undefined || args.path !== undefined;
        check(hasLines === (lines_as !== undefined), 'lines_as goes with text or path, and only with them');
        check(args.encoding === undefined || args.path !== undefined, 'encoding is only for path');
        check(hasLines || args.identifiers !== undefined || args.values !== undefined, 'Give identifiers or values, or text or path with lines_as');
        const notes: string[] = [];
        const lines = hasLines ? (await readText(context, args, '', notes)).split(/\r?\n/).filter((line) => line.length > 0) : [];
        const identifiers: string[] = [...(args.identifiers ?? []), ...(lines_as === 'identifiers' ? lines : [])];
        const values: unknown[] = [...(args.values ?? []), ...(lines_as === 'values' ? lines : [])];
        check(identifiers.length <= 1000 && values.length <= 1000, 'At most 1,000 names and 1,000 values in one call');
        check(identifiers.length + values.length > 0, 'There is nothing to quote');
        check(value_type === 'auto' || values.length > 0, 'value_type is only for values');
        const { quoteSqlIdentifier, quoteSqlValue } = await engine();
        const at = (list: string, i: number, error: unknown): never => fail(`${list}[${i}]: ${message(error)}`);
        const quotedNames = identifiers.map((name, i) => {
          try {
            return quoteSqlIdentifier(name, chosen, { splitDots: split_dots });
          } catch (error) {
            return at('identifiers', i, error);
          }
        });
        const quotedValues = values.map((value, i) => {
          try {
            return quoteSqlValue(value, chosen, value_type);
          } catch (error) {
            return at('values', i, error);
          }
        });
        const warnings: string[] = [];
        if (values.length) warnings.push('Writing values into the text by hand is the way that OWASP advises against: quoting can be done wrong, and one missed value is an injection. Send values as parameters (parameterize_sql shows how) and use this for names, which cannot be parameters.');
        if (chosen === 'mysql' && values.some((value) => typeof value === 'string' && value.includes('\\'))) warnings.push('MySQL reads a backslash as an escape, so it was doubled. If the server runs with NO_BACKSLASH_ESCAPES, a doubled backslash is wrong.');
        if (chosen === 'mysql' && value_type === 'timestamp' && values.some((value) => typeof value === 'string' && /(Z|[+-]\d{2}:?\d{2})$/.test(value))) warnings.push('MySQL before 8.0.19 does not read a time zone in a date: give the time in UTC without Z.');
        const assumptions = [...notes];
        if (values.some((value) => typeof value === 'object' && value !== null)) assumptions.push('Objects and lists are written as JSON text in quotes.');
        if (identifiers.length) assumptions.push(`Names are quoted the ${NAMES[chosen]} way${split_dots ? ', and a dot separates schema and table' : ''}. The longest name is ${({ postgresql: '63 bytes', mysql: '64 characters', transactsql: '128 characters', standard: '128 characters', sqlite: 'not limited' } as Record<string, string>)[chosen]}.`);
        return {
          result: { dialect: chosen, identifiers: quotedNames.length, values: quotedValues.length },
          data: { ...(quotedNames.length > 0 && { identifiers: quotedNames }), ...(quotedValues.length > 0 && { values: quotedValues }) },
          assumptions,
          warnings
        };
      }
    },
    {
      name: 'data_to_sql',
      title: 'Turn CSV or JSON rows into INSERT statements, or a list of values into an IN clause, for 5 SQL dialects',
      savable: true,
      slow: true,
      fields: {
        ...inputFields,
        kind: { type: 'string', enum: ['insert', 'in_list'], description: 'insert: INSERT statements from CSV or JSON rows. in_list: IN (...) from values separated by commas, tabs or lines.' },
        dialect,
        table: { type: 'string', minLength: 1, description: 'insert: the table, such as public.users. Default records.' },
        batch_size: { type: 'integer', minimum: 1, maximum: 1000, description: 'insert: rows in one INSERT. Default 100. SQL Server accepts at most 1,000.' },
        delimiter: { type: 'string', enum: [...Object.keys(DELIMITERS), 'auto'], card: 'comma|semicolon|auto|..', description: 'insert, CSV: what separates the cells. Default auto.' },
        has_header: { type: 'boolean', description: 'insert, CSV: whether the first row holds the column names. Default true. Without it the columns are called col_1, col_2...' },
        columns: { type: 'array', items: { type: 'string', minLength: 1 }, minItems: 1, maxItems: 500, card: '[name]', description: 'insert: only these columns, in this order.' },
        rename: { type: 'object', additionalProperties: { type: 'string', minLength: 1 }, card: '{old:new}', description: 'insert: new names for columns, as {"old":"new"}.' },
        types: { type: 'string', enum: ['auto', 'text'], description: 'insert, CSV: auto (default) reads numbers, true, false and empty cells; text keeps every cell as text.' },
        include_create_table: { type: 'boolean', description: 'insert: also write a CREATE TABLE with types guessed from the data.' },
        column: { type: 'string', minLength: 1, description: 'in_list: the column, to write WHERE column IN (...).' },
        not_in: { type: 'boolean', description: 'in_list: write NOT IN.' },
        value_type: { type: 'string', enum: ['auto', 'text', 'number'], description: 'in_list: auto (default) writes numbers bare when all values are numbers; text quotes all.' },
        unique: { type: 'boolean', description: 'in_list: drop repeated values.' },
        multiline: { type: 'boolean', description: 'in_list: one value on each line.' }
      },
      required: ['kind'],
      hint: `${SOURCE_HINT}; texts and paths only for insert, into one table`,
      example: { kind: 'insert', table: 'public.users', dialect: 'postgresql', text: 'id,name\n1,Ann\n2,' },
      async run(args, context) {
        const { kind, dialect: chosen = 'standard' } = args;
        const isInsert = kind === 'insert';
        onlyFor(args, ['table', 'batch_size', 'delimiter', 'has_header', 'columns', 'rename', 'types', 'include_create_table'], isInsert, 'kind insert');
        onlyFor(args, ['column', 'not_in', 'value_type', 'unique', 'multiline'], !isInsert, 'kind in_list');
        check(isInsert || (args.texts === undefined && args.paths === undefined), 'texts and paths are only for kind insert: an IN list is made from one text');
        const sqlEngine = await engine();
        const { readCsvTable, readJsonTable, generateSqlInsert } = sqlEngine;
        const notes: string[] = [];
        const { many, sources } = await readSources(args, context, notes, MAX_DATA);
        const assumptions: string[] = [...notes];
        const warnings: string[] = [];
        const guard = (error: unknown, item?: string): never => {
          throw new ToolError(error instanceof ToolError ? error.code : 'INVALID_INPUT', `${item ? `${item}: ` : ''}${message(error)}`, error instanceof ToolError ? error.fix : undefined);
        };

        if (!isInsert) {
          try {
            const stats = { items: 0 };
            const content = sqlEngine.generateSqlInClause(sources[0].text!, { stats, column: args.column, valueType: args.value_type === 'text' ? 'string' : args.value_type, deduplicate: args.unique, multiline: args.multiline, notIn: args.not_in, dialect: chosen, notes: warnings });
            return { result: { kind, dialect: chosen, values: stats.items }, content, warnings };
          } catch (error) {
            return guard(error);
          }
        }

        // One failing text stops the whole call: a script with a file missing is worse than no script.
        const table = args.table ?? 'records';
        if (args.table === undefined) assumptions.push('The table is called records, because table was not given.');
        const outputs: string[] = [];
        const entries: Array<Record<string, unknown>> = [];
        let totalRows = 0;
        let totalStatements = 0;
        for (const { item, text, failure } of sources) {
          if (text === undefined) return fail(`${item}: ${failure}`);
          try {
            let { columns, rows } = isJson(text) ? readJsonTable(text) : readCsvTable(text, { delimiter: args.delimiter === undefined || args.delimiter === 'auto' ? undefined : DELIMITERS[args.delimiter], hasHeader: args.has_header, types: args.types, notes: warnings });
            if (isJson(text)) onlyFor(args, ['delimiter', 'has_header', 'types'], false, 'CSV input');
            const wanted: string[] | undefined = args.columns;
            if (wanted) {
              const missing = wanted.find((name) => !columns.includes(name));
              check(missing === undefined, `${item ? `${item}: ` : ''}The column "${String(missing).slice(0, 40)}" is not in the data`, `The columns are: ${columns.slice(0, 20).map((name) => `"${name.slice(0, 30)}"`).join(', ')}.`);
              const positions = wanted.map((name) => columns.indexOf(name));
              rows = rows.map((row) => positions.map((position) => row[position]));
              columns = wanted;
            }
            const renames: Record<string, string> = args.rename ?? {};
            const unknown = Object.keys(renames).find((name) => !columns.includes(name));
            check(unknown === undefined, `${item ? `${item}: ` : ''}rename names the column "${String(unknown).slice(0, 40)}", which is not in the data`);
            columns = columns.map((name) => (Object.hasOwn(renames, name) ? renames[name] : name));
            const batch = Math.min(args.batch_size ?? 100, chosen === 'transactsql' ? 1000 : 1000);
            outputs.push(generateSqlInsert(table, columns, rows, { dialect: chosen, batchSize: batch, includeCreateTable: args.include_create_table && outputs.length === 0, notes: warnings }));
            const statements = Math.ceil(rows.length / batch) + (args.include_create_table && outputs.length === 1 ? 1 : 0);
            totalRows += rows.length;
            totalStatements += statements;
            entries.push({ ...(item !== undefined && { item }), rows: rows.length, statements, columns: columns.length });
          } catch (error) {
            return guard(error, item);
          }
        }
        if (sources.some((one) => one.text !== undefined && !isJson(one.text)) && args.types !== 'text') assumptions.push('In CSV, empty cells and the word null become NULL, true and false become booleans, whole and decimal numbers of up to 15 digits become numbers, and every other cell is text. Use types text to keep every cell as text.');
        if (args.include_create_table) assumptions.push('The types of CREATE TABLE are guessed from the data (INTEGER, BIGINT, a floating point type, a boolean type, or text): check them, and add keys and constraints, before you use the table.');
        if (args.include_create_table && many) assumptions.push('The CREATE TABLE is written once, from the first text.');
        const content = outputs.join('\n\n');
        return {
          result: { kind, dialect: chosen, rows: totalRows, statements: totalStatements, ...(many && { items: entries }) },
          content,
          assumptions: [...new Set(assumptions)],
          warnings: [...new Set(warnings)]
        };
      }
    }
];

export const sql: Family = { id: 'sql', title: 'SQL', operations: operations.map(withWarning) };
