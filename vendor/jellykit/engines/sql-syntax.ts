/** The syntax check: node-sql-parser, with only the build of the chosen dialect loaded. It is right when it says a text is broken, not when it says a text is fine. */
import { isKeyword, lex, type SqlDialect, splitStatements, type Token } from './sql-lexer';

interface Parser {
  astify(sql: string, options: { database: string }): unknown;
}
type Build = { Parser: new () => Parser };

/** One literal import for each build, so that the bundler makes one file for each and loads only the one that is asked for. */
const BUILDS: Record<Exclude<SqlDialect, 'standard'>, () => Promise<{ default?: Build } & Partial<Build>>> = {
  postgresql: () => import('node-sql-parser/build/postgresql') as never,
  mysql: () => import('node-sql-parser/build/mysql') as never,
  sqlite: () => import('node-sql-parser/build/sqlite') as never,
  transactsql: () => import('node-sql-parser/build/transactsql') as never
};

const parsers = new Map<string, Promise<Parser>>();
function parserFor(dialect: Exclude<SqlDialect, 'standard'>): Promise<Parser> {
  let parser = parsers.get(dialect);
  if (!parser) {
    parser = BUILDS[dialect]().then((module) => {
      const { Parser } = (module.default ?? module) as Build;
      return new Parser();
    });
    parsers.set(dialect, parser);
  }
  return parser;
}

/** The input that the parser step takes. Above it, only the rules run. */
export const MAX_PARSED_LENGTH = 200_000;

export interface Syntax {
  status: 'ok' | 'error' | 'not-checked';
  /** Where the parser stopped, from 0. */
  offset?: number;
  /** For not-checked: why. */
  reason?: string;
}

const seq = (st: Token[], ...words: string[]) => st.some((_, q) => words.every((word, k) => isKeyword(st[q + k], word)));
const has = (st: Token[], ...words: string[]) => st.some((t) => isKeyword(t, ...words));

const STATEMENT_KINDS = new Set('CREATE ALTER DROP TRUNCATE EXPLAIN PRAGMA SET USE BEGIN COMMIT ROLLBACK START END DO EXEC EXECUTE MERGE CALL GRANT REVOKE VACUUM ANALYZE ANALYSE COPY LISTEN NOTIFY SAVEPOINT RELEASE ATTACH DETACH REINDEX DECLARE WHILE IF GO SHOW DESCRIBE DESC LOCK UNLOCK RENAME REPLACE COMMENT'.split(' '));

/** What the parser does not know, from the failures on 457 valid statements and its own list of what it lacks. */
function gap(st: Token[], dialect: SqlDialect): string | undefined {
  const [first, second] = st;
  const kind = (st.find((t, q) => q > 0 && !isKeyword(t, 'TEMP', 'TEMPORARY', 'GLOBAL', 'LOCAL', 'UNLOGGED', 'UNIQUE', 'OR', 'REPLACE')) ?? second)?.u;
  const known = isKeyword(first, 'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'WITH', 'VALUES') || (isKeyword(first, 'CREATE', 'ALTER') && kind === 'TABLE') || (isKeyword(first, 'DROP') && kind === 'TABLE') || (isKeyword(first, 'TRUNCATE') && kind === 'TABLE') || (isKeyword(first, 'CREATE') && kind === 'INDEX' && dialect !== 'transactsql');
  if (!known) return STATEMENT_KINDS.has(first.u) ? `${first.u} statements` : 'statements that the parser does not know';
  const pg = dialect === 'postgresql' || dialect === 'standard';
  if (seq(st, 'FETCH', 'FIRST') || seq(st, 'FETCH', 'NEXT')) return 'FETCH FIRST';
  if (has(st, 'GENERATED')) return 'GENERATED columns';
  if (seq(st, 'FOR', 'UPDATE') || seq(st, 'FOR', 'SHARE') || seq(st, 'FOR', 'NO') || seq(st, 'FOR', 'KEY')) return 'FOR UPDATE';
  if (has(st, 'RENAME')) return 'RENAME';
  if (isKeyword(first, 'DELETE') && has(st, 'USING')) return 'DELETE ... USING';
  if (isKeyword(first, 'WITH') && st.some((t, q) => isKeyword(t, 'DELETE', 'INSERT', 'UPDATE') && st[q - 1]?.s === '(')) return 'a change inside WITH';
  if (st.some((t) => t.t === 'op' && t.s === '<=>')) return '<=>';
  if (st.some((t, q) => isKeyword(t, 'NULLS') && isKeyword(st[q + 1], 'FIRST', 'LAST'))) return 'NULLS FIRST';
  if (pg && has(st, 'MATERIALIZED')) return 'MATERIALIZED';
  if (dialect === 'mysql' && (seq(st, 'USE', 'INDEX') || seq(st, 'FORCE', 'INDEX') || seq(st, 'IGNORE', 'INDEX') || has(st, 'STRAIGHT_JOIN', 'PARTITION'))) return 'index hints';
  if (dialect === 'sqlite') {
    if (has(st, 'INTERSECT')) return 'INTERSECT';
    if (st.some((t, q) => isKeyword(t, 'OVER') && st[q + 1]?.s === '(')) return 'window functions';
    if (seq(st, 'ON', 'CONFLICT') || seq(st, 'DEFAULT', 'VALUES') || has(st, 'VIRTUAL', 'INDEXED', 'FILTER')) return 'SQLite clauses';
    if (isKeyword(first, 'UPDATE') && (isKeyword(second, 'OR') || has(st, 'FROM'))) return 'UPDATE OR or UPDATE ... FROM';
    if (st.some((t) => (t.t === 'param' && /^\?\d/.test(t.s)) || (t.t === 'ident' && t.q === '['))) return 'numbered parameters or bracket names';
  }
  if (dialect === 'transactsql') {
    if (has(st, 'INTERSECT', 'OPTION', 'MERGE', 'TRY_CAST', 'TRY_CONVERT', 'TRY_PARSE', 'COUNT_BIG')) return 'SQL Server features';
    if (seq(st, 'FOR', 'JSON') || seq(st, 'FOR', 'XML')) return 'FOR JSON';
    if (isKeyword(first, 'CREATE') && (has(st, 'FOREIGN') || has(st, 'REFERENCES'))) return 'foreign keys';
  }
  return undefined;
}

/** The text that the SQL Server parser can read: the lines that hold only GO become a semicolon of the same length. */
const forSqlServer = (sql: string) => sql.replace(/^([ \t]*)GO([ \t]*\d*[ \t]*)$/gim, (_, before: string, after: string) => `${before};${' '.repeat(after.length + 1)}`);

async function parse(sql: string, dialect: Exclude<SqlDialect, 'standard'>): Promise<{ offset: number } | undefined> {
  const parser = await parserFor(dialect);
  try {
    parser.astify(dialect === 'transactsql' ? forSqlServer(sql) : sql, { database: dialect });
    return undefined;
  } catch (error) {
    if (error instanceof RangeError) return { offset: -1 };
    const start = (error as { location?: { start?: { offset?: number } } }).location?.start?.offset;
    return { offset: typeof start === 'number' ? start : -1 };
  }
}

/** Checks the syntax of a text. A statement that the parser is known not to read gives not-checked, never ok. */
export async function checkSyntax(sql: string, dialect: SqlDialect): Promise<Syntax> {
  if (sql.length > MAX_PARSED_LENGTH) return { status: 'not-checked', reason: `the text is longer than ${MAX_PARSED_LENGTH} characters` };
  const tokens = lex(sql, dialect).filter((t) => t.t !== 'openComment');
  const statements = splitStatements(sql, tokens, dialect);
  if (!statements.length) return { status: 'not-checked', reason: 'there is no statement' };
  const own = dialect === 'standard' ? 'postgresql' : dialect;
  const failed = await parse(sql, own);
  if (!failed) return { status: 'ok' };
  if (failed.offset < 0) return { status: 'not-checked', reason: 'the parser could not read this text' };
  // The statement where the parser stopped: the first that ends after that place.
  const stopped = statements.find((st) => st.at(-1)!.e >= failed.offset) ?? statements.at(-1)!;
  const unknown = gap(stopped, dialect);
  if (unknown) return { status: 'not-checked', reason: unknown };
  return { status: 'error', offset: failed.offset };
}
