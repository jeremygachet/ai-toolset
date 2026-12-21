/** Advice on SQL text, from its tokens. It reads the text only: it never runs it and knows no table. */
import { isKeyword, LineIndex, lex, type SqlDialect, splitStatements, type Token } from './sql-lexer';
import { checkSyntax, type Syntax } from './sql-syntax';

export type Severity = 'error' | 'warning' | 'advice';

/** A change to the text. kind says whether a query that works returns the same rows after it. */
export interface Fix {
  kind: 'same-result' | 'changes-result';
  /** The characters from at to end are replaced by to. For an insertion, at and end are equal. */
  at: number;
  end: number;
  to: string;
}

export interface Finding {
  rule: string;
  severity: Severity;
  offset: number;
  line: number;
  column: number;
  /** What is wrong, in a sentence of ours. Never text of the query. */
  message: string;
  /** A better way to write it. */
  advice: string;
  fix?: Fix;
}

/** Every rule, with the severity it has most of the time. */
export const RULES: Record<string, Severity> = {
  'syntax-error': 'error',
  unterminated: 'error',
  'write-without-where': 'error',
  'equals-null': 'error',
  'null-in-list': 'error',
  'derived-table-alias-missing': 'error',
  'not-in-subquery': 'warning',
  'cartesian-join': 'warning',
  'insert-without-columns': 'warning',
  'reserved-word-name': 'warning',
  'destructive-statement': 'warning',
  'injection-pattern': 'warning',
  'concatenated-value': 'warning',
  'dynamic-sql': 'warning',
  'dialect-feature': 'warning',
  'nolock-hint': 'warning',
  'varchar-without-length': 'warning',
  'float-for-money': 'warning',
  'select-star': 'advice',
  'implicit-join': 'advice',
  'order-by-position': 'advice',
  'leading-wildcard-like': 'advice',
  'like-without-wildcard': 'advice',
  'function-on-column': 'advice',
  'limit-without-order': 'advice',
  'order-by-random': 'advice',
  'having-without-group-by': 'advice',
  'distinct-with-join': 'advice',
  'union-all-possible': 'advice',
  'unqualified-column': 'advice',
  'table-without-primary-key': 'advice',
  'mixed-quoting': 'advice',
  'literal-value': 'advice'
};

/** The rules that only speak when hints are asked for: they are right too often to be shown always. */
export const HINT_RULES = new Set(['literal-value', 'union-all-possible']);

const RESERVED_CORE = new Set('ADD ALL ALTER AND ANY AS ASC BETWEEN BY CASE CHECK COLUMN CONSTRAINT CREATE CROSS CURRENT_DATE CURRENT_TIME CURRENT_TIMESTAMP CURRENT_USER DEFAULT DELETE DESC DISTINCT DROP ELSE END EXCEPT EXISTS FALSE FOR FOREIGN FROM FULL GRANT GROUP HAVING IN INDEX INNER INSERT INTERSECT INTO IS JOIN KEY LEFT LIKE LIMIT NOT NULL OFFSET ON OR ORDER OUTER PRIMARY REFERENCES RIGHT SELECT SET SOME TABLE THEN TO TRUE UNION UNIQUE UPDATE USER USING VALUES VIEW WHEN WHERE WITH'.split(' '));
const CLAUSE_STOP = new Set('WHERE GROUP HAVING ORDER LIMIT OFFSET FETCH UNION INTERSECT EXCEPT JOIN INNER LEFT RIGHT FULL CROSS NATURAL ON USING SET VALUES RETURNING WINDOW FOR OUTER OPTION WITH SELECT FROM'.split(' '));
const NOT_COLUMN = new Set('STRAIGHT_JOIN SQL_CALC_FOUND_ROWS SKIP LOCKED NOWAIT SELECT FROM WHERE AND OR NOT IN IS NULL LIKE ILIKE BETWEEN AS ON USING JOIN INNER LEFT RIGHT FULL OUTER CROSS NATURAL GROUP BY ORDER HAVING LIMIT OFFSET UNION ALL INTERSECT EXCEPT DISTINCT CASE WHEN THEN ELSE END EXISTS ASC DESC TOP INTO VALUES SET UPDATE DELETE INSERT WITH RECURSIVE OVER PARTITION ROWS RANGE UNBOUNDED PRECEDING FOLLOWING CURRENT ROW FETCH FIRST NEXT ONLY TRUE FALSE ANY SOME LATERAL FILTER WITHIN INTERVAL CAST NULLS LAST ESCAPE COLLATE RETURNING FOR PERCENT TIES DAY MONTH YEAR HOUR MINUTE SECOND DATE TIME TIMESTAMP INT INTEGER VARCHAR TEXT CHAR DECIMAL NUMERIC BOOLEAN FLOAT REAL BIGINT SMALLINT NVARCHAR DATETIME'.split(' '));
const NON_SARGABLE = new Set('UPPER LOWER DATE YEAR MONTH DAY TRIM LTRIM RTRIM SUBSTR SUBSTRING LEFT RIGHT LENGTH LEN COALESCE ISNULL IFNULL CONVERT DATE_FORMAT TO_CHAR DATE_TRUNC ABS ROUND FLOOR CEIL CEILING CAST STRFTIME CONCAT REPLACE'.split(' '));
const COMPARISONS = ['=', '<>', '!=', '<', '>', '<=', '>='];
const unquote = (text: string) => text.replace(/^["`[]|["`\]]$/g, '');
const SQL_WORDS = /\b(?:select|insert|update|delete|from|where|values|exec|execute|union|drop)\b/i;

interface Block {
  id: number;
  parent: Block | null;
  toks: Token[];
  kids: Block[];
  joins: Array<{ j: number; t: Token; kind: string; cond: boolean }>;
  tables: Array<{ name: string | null; alias: string | null; fn?: boolean }>;
  derived: Array<{ open: Token; alias: Token | null | undefined; kid: Block }>;
  open?: number;
  close?: number;
  savedPd?: number;
  clauseOf: Map<Token, string>;
  kind: string | null;
  hasWhere: boolean;
  hasGroup: boolean;
  hasOrder: boolean;
  setOps: Array<{ j: number; all: boolean; t: Token }>;
}

const newBlock = (id: number, parent: Block | null): Block => ({ id, parent, toks: [], kids: [], joins: [], tables: [], derived: [], clauseOf: new Map(), kind: null, hasWhere: false, hasGroup: false, hasOrder: false, setOps: [] });

/** Groups the tokens of a statement by sub-select, and sets the depth of round brackets of each token. */
function buildBlocks(toks: Token[]): Block[] {
  const root = newBlock(0, null);
  const all = [root];
  const stack: Array<{ b: Block; block: boolean; nb?: Block }> = [{ b: root, block: true }];
  let cur = root;
  let depth = 0;
  for (let k = 0; k < toks.length; k++) {
    const t = toks[k];
    if (t.t === 'punct' && t.s === '(') {
      const next = toks[k + 1];
      const isBlock = next && next.t === 'word' && (next.u === 'SELECT' || next.u === 'WITH');
      t.pd = depth;
      cur.toks.push(t);
      if (isBlock) {
        const nb = newBlock(all.length, cur);
        nb.open = k;
        nb.savedPd = depth;
        all.push(nb);
        cur.kids.push(nb);
        stack.push({ b: cur, block: true, nb });
        cur = nb;
        depth = 0;
      } else {
        stack.push({ b: cur, block: false });
        depth++;
      }
      continue;
    }
    if (t.t === 'punct' && t.s === ')') {
      const frame = stack.length > 1 ? stack.pop() : undefined;
      if (frame?.block) {
        cur.close = k;
        cur = frame.b;
        depth = frame.nb!.savedPd!;
        t.pd = depth;
        cur.toks.push(t);
        continue;
      }
      if (frame) depth--;
    }
    t.pd = depth;
    cur.toks.push(t);
  }
  return all;
}

const KINDS = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'WITH', 'CREATE', 'ALTER', 'DROP', 'TRUNCATE', 'MERGE', 'REPLACE', 'EXEC', 'EXECUTE', 'VALUES'];

/** Finds the clause of every token, the joins, the tables and the sub-selects without alias of one block. */
function analyseBlock(b: Block, st: Token[]): void {
  let clause = 'start';
  const bt = b.toks;
  let join: Block['joins'][number] | null = null;
  for (let j = 0; j < bt.length; j++) {
    const t = bt[j];
    const nx = bt[j + 1];
    if (t.pd === 0 && t.t === 'word') {
      const u = t.u;
      if (!b.kind && KINDS.includes(u)) b.kind = u;
      if (u === 'SELECT') clause = 'select';
      else if (u === 'FROM') clause = 'from';
      else if (u === 'DELETE') clause = 'delete';
      else if (u === 'UPDATE') clause = 'update';
      else if (u === 'WHERE') {
        clause = 'where';
        b.hasWhere = true;
      } else if (u === 'GROUP' && isKeyword(nx, 'BY')) {
        clause = 'groupby';
        b.hasGroup = true;
      } else if (u === 'HAVING') clause = 'having';
      else if (u === 'ORDER' && isKeyword(nx, 'BY')) {
        clause = 'orderby';
        b.hasOrder = true;
      } else if (u === 'LIMIT' || u === 'FETCH' || u === 'OFFSET') clause = 'limit';
      else if (u === 'SET' && (b.kind === 'UPDATE' || b.kind === 'REPLACE' || clause === 'update' || clause === 'from' || clause === 'on')) clause = 'set';
      else if (u === 'VALUES') clause = 'values';
      else if (u === 'RETURNING' || u === 'OUTPUT') clause = 'returning';
      else if (u === 'INTO' && clause !== 'select') clause = 'into';
      else if (['UNION', 'INTERSECT', 'EXCEPT'].includes(u)) {
        clause = 'setop';
        b.setOps.push({ j, all: isKeyword(nx, 'ALL'), t });
      } else if (u === 'JOIN') {
        const p1 = bt[j - 1];
        const p2 = bt[j - 2];
        const kind = p1 && ['CROSS', 'NATURAL', 'INNER', 'LEFT', 'RIGHT', 'FULL'].includes(p1.u) ? p1.u : p1 && p1.u === 'OUTER' && p2 ? p2.u : 'INNER';
        join = { j, t, kind, cond: false };
        b.joins.push(join);
        clause = 'from';
      } else if ((u === 'ON' && clause === 'from') || (u === 'USING' && clause === 'from' && join)) {
        clause = 'on';
        if (join) join.cond = true;
      } else if (u === 'WINDOW') clause = 'window';
      else if (u === 'OPTION' || (u === 'FOR' && clause !== 'select')) clause = 'tail';
    }
    b.clauseOf.set(t, clause);
  }
  for (let j = 0; j < bt.length; j++) {
    const t = bt[j];
    if (t.pd !== 0) continue;
    const cl = b.clauseOf.get(t);
    const prev = bt[j - 1];
    const startsRef = (isKeyword(prev, 'FROM', 'JOIN', 'UPDATE') && !(isKeyword(prev, 'UPDATE') && isKeyword(bt[j - 2], 'FOR'))) || (prev && prev.t === 'punct' && prev.s === ',' && cl === 'from' && prev.pd === 0);
    if (!startsRef || !(cl === 'from' || cl === 'update')) continue;
    if (isKeyword(prev, 'FROM') && isKeyword(bt[j - 2], 'DISTINCT')) continue;
    if (t.t === 'punct' && t.s === '(') {
      const kid = b.kids.find((kb) => st[kb.open!] === t);
      if (!kid) continue;
      const after = st[kid.close! + 1];
      let alias: Token | null | undefined = null;
      if (after) {
        if (isKeyword(after, 'AS')) alias = st[kid.close! + 2];
        else if ((after.t === 'word' && !CLAUSE_STOP.has(after.u) && !NOT_COLUMN.has(after.u)) || after.t === 'ident') alias = after;
      }
      b.derived.push({ open: t, alias, kid });
      if (alias) b.tables.push({ name: null, alias: unquote(alias.s) });
      continue;
    }
    if (t.t === 'word' || t.t === 'ident') {
      let m = j;
      const name = [unquote(t.s)];
      while (bt[m + 1] && bt[m + 1].s === '.' && bt[m + 2] && (bt[m + 2].t === 'word' || bt[m + 2].t === 'ident')) {
        name.push(unquote(bt[m + 2].s));
        m += 2;
      }
      if (bt[m + 1] && bt[m + 1].s === '(' && bt[m + 1].pd === 0) {
        b.tables.push({ name: name.join('.'), alias: null, fn: true });
        continue;
      }
      const a = bt[m + 1];
      let alias: Token | undefined;
      if (isKeyword(a, 'AS')) alias = bt[m + 2];
      else if (a && ((a.t === 'word' && !CLAUSE_STOP.has(a.u) && !NOT_COLUMN.has(a.u) && a.u !== 'TABLESAMPLE') || a.t === 'ident')) alias = a;
      b.tables.push({ name: name.join('.'), alias: alias ? unquote(alias.s) : null });
    }
  }
}

/** The select items of a block as lists of tokens, or undefined when a * or a TOP makes the numbers of positions unsafe. */
function selectItems(b: Block): Token[][] | undefined {
  const items: Token[][] = [[]];
  let started = false;
  for (const [j, t] of b.toks.entries()) {
    if (b.clauseOf.get(t) !== 'select' || t.pd !== 0) continue;
    if (!started) {
      if (isKeyword(t, 'SELECT')) started = true;
      continue;
    }
    if (isKeyword(t, 'DISTINCT', 'ALL') && !items[0].length) continue;
    if (isKeyword(t, 'TOP') && !items[0].length) return undefined;
    if (t.t === 'op' && t.s === '*') return undefined;
    if (t.t === 'punct' && t.s === ',') items.push([]);
    else items.at(-1)!.push(t);
    void j;
  }
  return items;
}

/** The text that a position in ORDER BY or GROUP BY stands for, when it is a plain column: undefined otherwise. */
function columnAt(b: Block, position: number, forOrder: boolean, sql: string): string | undefined {
  const items = selectItems(b);
  const item = items?.[position - 1];
  if (!item?.length) return undefined;
  let k = 0;
  const isName = (t?: Token) => !!t && (t.t === 'ident' || (t.t === 'word' && !NOT_COLUMN.has(t.u)));
  if (!isName(item[0])) return undefined;
  while (isName(item[k]) && item[k + 1]?.s === '.' && isName(item[k + 2])) k += 2;
  const column = sql.slice(item[0].i, item[k].e);
  const rest = item.slice(k + 1);
  if (!rest.length) return column;
  const alias = isKeyword(rest[0], 'AS') ? rest[1] : rest[0];
  if (rest.length !== (isKeyword(rest[0], 'AS') ? 2 : 1) || !isName(alias)) return undefined;
  return forOrder ? alias.s : column;
}

interface Options {
  dialect: SqlDialect;
  /** Also gives the rules that are right only some of the time. */
  hints?: boolean;
}

interface DialectNote {
  test: boolean;
  token: Token;
  message: string;
  advice: string;
}

/** Tokens that belong to another dialect than the one chosen. */
function dialectFeatures(st: Token[], dialect: SqlDialect): DialectNote[] {
  const notes: DialectNote[] = [];
  st.forEach((t, q) => {
    const next = st[q + 1];
    const prev = st[q - 1];
    const u = t.u;
    const isCall = next && next.s === '(';
    const isTop = isKeyword(t, 'TOP') && isKeyword(prev, 'SELECT', 'DISTINCT') && next && (next.t === 'number' || next.s === '(');
    const f = (test: boolean, message: string, advice: string) => {
      if (test) notes.push({ test, token: t, message, advice });
    };
    if (dialect === 'postgresql') {
      f(t.t === 'ident' && t.q === '`', 'Backtick names are MySQL.', 'PostgreSQL quotes names with "double quotes".');
      f(t.t === 'ident' && t.q === '[', 'Bracket names are SQL Server or SQLite.', 'PostgreSQL quotes names with "double quotes".');
      f(!!isTop, 'TOP is SQL Server.', 'Use LIMIT or FETCH FIRST.');
      f(isKeyword(t, 'ISNULL', 'IFNULL', 'GETDATE', 'NVL') && !!isCall, `${u}() does not exist in PostgreSQL.`, 'Use COALESCE, or now() for the date.');
      f(isKeyword(t, 'AUTO_INCREMENT', 'AUTOINCREMENT'), 'AUTO_INCREMENT is not PostgreSQL.', 'Use GENERATED ... AS IDENTITY, or SERIAL.');
      f(isKeyword(t, 'DUPLICATE') && isKeyword(prev, 'ON'), 'ON DUPLICATE KEY UPDATE is MySQL.', 'Use ON CONFLICT ... DO UPDATE.');
      f(isKeyword(t, 'GROUP_CONCAT', 'DATE_FORMAT', 'STRAIGHT_JOIN'), `${u} is MySQL.`, 'Use string_agg, to_char or a plain JOIN.');
      f(t.t === 'param' && !!t.at && !t.s.startsWith('@@'), '@name is a SQL Server variable.', 'PostgreSQL parameters are $1, $2, ...');
      f(isKeyword(t, 'IGNORE') && isKeyword(prev, 'INSERT'), 'INSERT IGNORE is MySQL.', 'Use ON CONFLICT DO NOTHING.');
    } else if (dialect === 'mysql') {
      f(isKeyword(t, 'ILIKE'), 'ILIKE is PostgreSQL.', 'In MySQL, LIKE ignores case with most collations.');
      f(t.t === 'op' && t.s === '::', ':: casts are PostgreSQL.', 'Use CAST(x AS type).');
      f(!!isTop, 'TOP is SQL Server.', 'Use LIMIT.');
      f(isKeyword(t, 'GETDATE', 'NVL') && !!isCall, `${u}() does not exist in MySQL.`, 'Use NOW() or IFNULL().');
      f(t.t === 'ident' && t.q === '[', 'Bracket names are SQL Server or SQLite.', 'MySQL quotes names with `backticks`.');
      f(isKeyword(t, 'CONFLICT') && isKeyword(prev, 'ON'), 'ON CONFLICT is PostgreSQL or SQLite.', 'Use ON DUPLICATE KEY UPDATE.');
      f(isKeyword(t, 'SERIAL', 'BIGSERIAL', 'IDENTITY'), `${u} is not a MySQL column type.`, 'Use AUTO_INCREMENT.');
      f(t.t === 'op' && t.s === '||', '|| is OR in MySQL unless PIPES_AS_CONCAT is on.', 'Use CONCAT().');
      f(isKeyword(t, 'RETURNING'), 'RETURNING is not in MySQL (MariaDB 10.5 and later only).', 'Read the row again with a SELECT.');
    } else if (dialect === 'sqlite') {
      f(isKeyword(t, 'ILIKE'), 'ILIKE does not exist in SQLite.', 'LIKE ignores case for ASCII letters.');
      f(!!isTop, 'TOP is SQL Server.', 'Use LIMIT.');
      f(isKeyword(t, 'AUTO_INCREMENT'), 'AUTO_INCREMENT is MySQL.', 'SQLite uses INTEGER PRIMARY KEY AUTOINCREMENT.');
      f(isKeyword(t, 'TRUNCATE') && !prev, 'SQLite has no TRUNCATE.', 'Use DELETE FROM.');
      f(isKeyword(t, 'NOW', 'GETDATE') && !!isCall, `${u}() does not exist in SQLite.`, "Use datetime('now').");
      f(isKeyword(t, 'ALTER') && st.some((x, i) => isKeyword(x, 'ALTER') && isKeyword(st[i + 1], 'COLUMN')), 'SQLite cannot ALTER COLUMN.', 'Make a new table, copy the rows and rename it.');
      f(t.t === 'op' && t.s === '::', ':: casts are PostgreSQL.', 'Use CAST(x AS type).');
    } else if (dialect === 'transactsql') {
      f(isKeyword(t, 'LIMIT') && !!next && next.t === 'number', 'LIMIT is not SQL Server.', 'Use TOP, or OFFSET ... FETCH.');
      f(isKeyword(t, 'ILIKE'), 'ILIKE is PostgreSQL.', 'Use LIKE.');
      f(t.t === 'op' && t.s === '||', '|| is not string concatenation in SQL Server.', 'Use + or CONCAT().');
      f(isKeyword(t, 'NOW', 'IFNULL', 'LENGTH', 'SUBSTR') && !!isCall, `${u}() does not exist in SQL Server.`, 'Use GETDATE(), ISNULL(), LEN() or SUBSTRING().');
      f(t.t === 'ident' && t.q === '`', 'Backtick names are MySQL.', 'SQL Server quotes names with [brackets].');
      f(t.t === 'op' && t.s === '::', ':: casts are PostgreSQL.', 'Use CAST(x AS type).');
      f(isKeyword(t, 'AUTO_INCREMENT'), 'AUTO_INCREMENT is MySQL.', 'Use IDENTITY(1,1).');
      f(isKeyword(t, 'RETURNING'), 'RETURNING is not in SQL Server.', 'Use OUTPUT.');
      f(isKeyword(t, 'CONFLICT') && isKeyword(prev, 'ON'), 'ON CONFLICT is not in SQL Server.', 'Use MERGE.');
      f(isKeyword(t, 'TRUE', 'FALSE'), 'TRUE and FALSE do not exist in SQL Server.', 'Use 1 and 0.');
    }
  });
  return notes;
}

/** Runs the rules on the text. The findings come in the order of the text. */
export function checkRules(sql: string, { dialect, hints = false }: Options): Finding[] {
  const index = new LineIndex(sql);
  const all = lex(sql, dialect);
  const findings: Finding[] = [];
  const add = (rule: string, severity: Severity, tok: Token, message: string, advice: string, fix?: Fix) => {
    findings.push({ rule, severity, offset: tok.i, ...index.at(tok.i), message, advice, ...(fix && { fix }) });
  };
  for (const t of all) {
    if (!t.open) continue;
    const what = t.t === 'string' ? 'string' : t.t === 'ident' ? 'quoted name' : 'comment';
    add('unterminated', 'error', t, `A ${what} is not closed.`, `Add the closing mark. Everything after this place is read as part of the ${what}.`);
  }
  const statements = splitStatements(sql, all.filter((t) => t.t !== 'openComment'), dialect);
  const styles = new Map<string, number>();

  for (const st of statements) {
    const blocks = buildBlocks(st);
    blocks.forEach((b) => analyseBlock(b, st));
    const first = st[0];

    for (const b of blocks) {
      const write = b.toks.find((t) => t.pd === 0 && isKeyword(t, 'UPDATE', 'DELETE') && b.clauseOf.get(t) !== undefined && (b.kind === t.u || b.kind === 'WITH') && !isKeyword(st[st.indexOf(t) - 1], 'ON', 'FOR', 'BEFORE', 'AFTER'));
      if (write && !b.hasWhere && !b.joins.length && !st.some((t) => isKeyword(t, 'CURRENT', 'TOP', 'LIMIT')) && !isKeyword(first, 'CREATE')) {
        add('write-without-where', 'error', write, `${write.u} has no WHERE: it changes every row of the table.`, 'Add a WHERE with the condition that picks the rows. If every row is meant, run it in a transaction that you can roll back.');
      }
    }

    for (const b of blocks) {
      const bt = b.toks;
      for (let j = 0; j < bt.length; j++) {
        const t = bt[j];
        const nx = bt[j + 1];
        const nx2 = bt[j + 2];
        const pv = bt[j - 1];
        const cl = b.clauseOf.get(t);
        if (t.t === 'op' && ['=', '<>', '!=', '=='].includes(t.s) && isKeyword(nx, 'NULL') && cl !== 'set' && cl !== 'values') {
          const equal = t.s === '=' || t.s === '==';
          add('equals-null', 'error', t, `${t.s} NULL is never true: a comparison with NULL gives unknown.`, `Write ${equal ? 'IS NULL' : 'IS NOT NULL'}.`, { kind: 'changes-result', at: t.i, end: nx.e, to: equal ? 'IS NULL' : 'IS NOT NULL' });
        }
        if (isKeyword(t, 'NULL') && nx && nx.t === 'op' && ['=', '<>', '!='].includes(nx.s) && !isKeyword(pv, 'IS', 'SET', 'THEN', 'ELSE', 'DEFAULT') && !(pv && pv.t === 'op')) {
          add('equals-null', 'error', nx, `NULL ${nx.s} is never true: a comparison with NULL gives unknown.`, 'Write the value first and use IS NULL or IS NOT NULL.');
        }
        if (isKeyword(t, 'NOT') && isKeyword(nx, 'IN') && nx2 && nx2.s === '(') {
          const kid = b.kids.find((kb) => st[kb.open!] === nx2);
          if (kid) {
            const inner = kid.toks;
            const hasFilter = inner.some((x, q) => isKeyword(x, 'IS') && isKeyword(inner[q + 1], 'NOT') && isKeyword(inner[q + 2], 'NULL'));
            if (!hasFilter) add('not-in-subquery', 'warning', t, 'NOT IN with a subquery returns no row at all if the subquery gives one NULL.', 'Use NOT EXISTS, or add IS NOT NULL to the subquery.');
          } else {
            let q = j + 3;
            let depth = 0;
            while (bt[q] && !(bt[q].s === ')' && depth === 0)) {
              if (bt[q].s === '(') depth++;
              if (bt[q].s === ')') depth--;
              if (isKeyword(bt[q], 'NULL')) {
                add('null-in-list', 'error', bt[q], 'NOT IN with NULL in the list never matches any row.', 'Take NULL out of the list.');
                break;
              }
              q++;
            }
          }
        }
        if (isKeyword(t, 'IN') && !isKeyword(pv, 'NOT') && nx && nx.s === '(' && isKeyword(nx2, 'NULL') && bt[j + 3] && bt[j + 3].s === ')') add('null-in-list', 'warning', nx2, 'IN (NULL) never matches.', 'Use IS NULL.');
        if ((cl === 'orderby' || cl === 'groupby') && t.t === 'number' && t.pd === 0 && /^\d+$/.test(t.s) && (isKeyword(pv, 'BY') || (pv && pv.s === ',')) && !b.setOps.length) {
          const clause = cl === 'orderby' ? 'ORDER' : 'GROUP';
          const column = columnAt(b, Number(t.s), cl === 'orderby', sql);
          add('order-by-position', 'advice', t, `${clause} BY ${t.s} uses a column position: it breaks without a word when the select list changes.`, 'Name the column or the alias.', column ? { kind: 'same-result', at: t.i, end: t.e, to: column } : undefined);
        }
        if (isKeyword(t, 'LIKE', 'ILIKE') && nx && nx.t === 'string' && /^[NnEe]?'[%_]/.test(nx.s)) add('leading-wildcard-like', 'advice', nx, `${t.u} with a pattern that starts with a wildcard cannot use an index on the column.`, 'Search from the start of the text (LIKE \'abc%\') or use a full-text index.');
        else if (isKeyword(t, 'LIKE', 'ILIKE') && nx && nx.t === 'string' && !/[%_\\]/.test(nx.s)) add('like-without-wildcard', 'advice', nx, 'LIKE with no wildcard does what = does.', 'Use = (first check how your database treats trailing spaces and case).');
        if ((cl === 'where' || cl === 'on' || cl === 'having') && t.t === 'word' && NON_SARGABLE.has(t.u) && nx && nx.s === '(' && pv && pv.s !== '.' && !isKeyword(pv, 'AS')) {
          const a1 = bt[j + 2];
          const isCol = a1 && (a1.t === 'word' || a1.t === 'ident') && !NOT_COLUMN.has(a1.u);
          let q = j + 2;
          let depth = 0;
          while (bt[q] && !(bt[q].s === ')' && depth === 0)) {
            if (bt[q].s === '(') depth++;
            if (bt[q].s === ')') depth--;
            q++;
          }
          const after = bt[q + 1];
          if (isCol && after && ((after.t === 'op' && COMPARISONS.includes(after.s)) || isKeyword(after, 'LIKE', 'IN', 'BETWEEN', 'ILIKE'))) {
            add('function-on-column', 'advice', t, `${t.u}() around a column in a filter stops the database from using an index on that column.`, 'Compare the bare column with a computed value, or index the same expression.');
          }
        }
        if (cl === 'select' && t.t === 'op' && t.s === '*' && t.pd === 0 && (isKeyword(pv, 'SELECT', 'DISTINCT', 'ALL') || (pv && (pv.s === ',' || pv.s === '.')))) {
          const inExists = b.parent && isKeyword(st[b.open! - 1], 'EXISTS');
          if (!inExists) add('select-star', isKeyword(first, 'INSERT', 'CREATE') ? 'warning' : 'advice', t, 'SELECT * reads every column, also the ones that are added later.', 'List the columns that you need.');
        }
        if (t.pd === 0 && ((isKeyword(t, 'LIMIT') && cl === 'limit') || (isKeyword(t, 'FETCH') && isKeyword(nx, 'FIRST', 'NEXT')) || (isKeyword(t, 'TOP') && cl === 'select')) && !b.hasOrder && !b.setOps.length && (b.kind === 'SELECT' || b.kind === 'WITH')) {
          const inExists = b.parent && isKeyword(st[b.open! - 1], 'EXISTS');
          if (!inExists) add('limit-without-order', 'advice', t, 'A row limit without ORDER BY returns rows in no fixed order.', 'Add ORDER BY, with a column that makes the order the same every time.');
        }
        if (cl === 'orderby' && t.t === 'word' && ['RAND', 'RANDOM', 'NEWID'].includes(t.u) && nx && nx.s === '(') add('order-by-random', 'advice', t, 'ORDER BY a random value sorts the whole table, which is slow on a big one.', 'Pick random keys in a smaller query, or sample with the features of your database.');
        if (isKeyword(t, 'HAVING') && t.pd === 0 && !b.hasGroup) add('having-without-group-by', 'advice', t, 'HAVING without GROUP BY filters plain rows.', 'Filter plain rows in WHERE, and keep HAVING for totals.');
        if (isKeyword(t, 'DISTINCT') && isKeyword(pv, 'SELECT') && t.pd === 0 && !isKeyword(nx, 'ON') && (b.joins.length || b.tables.length > 1)) add('distinct-with-join', 'advice', t, 'DISTINCT on a join often hides duplicate rows that a join which is too wide makes.', 'Find why the rows repeat, and fix the join or the condition.');
        if (j === 0 && hints) b.setOps.forEach((s) => {
          if (isKeyword(s.t, 'UNION') && !s.all && !isKeyword(bt[s.j + 1], 'DISTINCT')) add('union-all-possible', 'advice', s.t, 'UNION removes duplicate rows, which costs a sort.', 'If the parts cannot share rows, or duplicates do not matter, use UNION ALL.');
        });
        if (isKeyword(t, 'INTO') && t.pd === 0 && (b.kind === 'INSERT' || b.kind === 'REPLACE')) {
          let q = j + 1;
          if (bt[q] && (bt[q].t === 'word' || bt[q].t === 'ident')) {
            while (bt[q + 1] && bt[q + 1].s === '.' && bt[q + 2]) q += 2;
            const a = bt[q + 1];
            if (a && (isKeyword(a, 'VALUES', 'SELECT', 'WITH') || (a.s === '(' && isKeyword(bt[q + 2], 'SELECT', 'WITH')))) add('insert-without-columns', 'warning', bt[j + 1], 'INSERT without a column list depends on the order of the columns of the table.', 'Name the columns: INSERT INTO t (a, b) ...');
          }
        }
        if (isKeyword(t, 'AS') && nx && nx.t === 'word' && RESERVED_CORE.has(nx.u) && t.pd === 0 && !isKeyword(nx, 'SELECT', 'NULL')) add('reserved-word-name', 'warning', nx, `${nx.u} is a reserved word.`, 'Choose another name, or quote it.');
        if (isKeyword(t, 'EXEC', 'EXECUTE') && j === 0) {
          const rest = bt.slice(j + 1);
          if (rest[0] && (rest[0].s === '(' || (rest[0].t === 'param' && rest[0].at) || isKeyword(rest[0], 'IMMEDIATE')) && rest.some((x) => (x.t === 'op' && ['+', '||'].includes(x.s)) || (x.t === 'param' && x.at))) {
            add('dynamic-sql', 'warning', t, 'This runs SQL that is built as text.', 'Pass values as parameters (sp_executesql with @params, EXECUTE ... USING). Names and sort directions cannot be parameters: choose them from a fixed list in your program.');
          }
        }
      }
      const commas = bt.filter((t) => t.pd === 0 && b.clauseOf.get(t) === 'from' && t.t === 'punct' && t.s === ',');
      if (commas.length && ['SELECT', 'WITH', 'DELETE'].includes(b.kind ?? '')) {
        add('implicit-join', 'advice', commas[0], 'Tables listed with commas are joined in WHERE, where the join condition is easy to forget.', 'Use JOIN ... ON.');
        if (!b.hasWhere) add('cartesian-join', 'warning', commas[0], 'Several tables and no WHERE: every row of one table is paired with every row of the others.', 'Add the join condition with JOIN ... ON.');
        else {
          const whereTokens = bt.filter((t) => b.clauseOf.get(t) === 'where');
          const names = new Set<string>();
          whereTokens.forEach((t, q) => {
            if ((t.t === 'word' || t.t === 'ident') && whereTokens[q + 1] && whereTokens[q + 1].s === '.') names.add(unquote(t.s).toLowerCase());
          });
          const missing = b.tables.filter((tb) => !tb.fn && !(tb.alias && names.has(tb.alias.toLowerCase())) && !(tb.name && names.has(tb.name.split('.').pop()!.toLowerCase())));
          if (names.size && missing.length && missing.length < b.tables.length) {
            add('cartesian-join', 'warning', commas[0], `The WHERE never mentions ${missing.length} of the ${b.tables.length} tables, so their rows are paired with every other row.`, 'Add the join condition with JOIN ... ON.');
          }
        }
      }
      for (const jn of b.joins) {
        if (jn.cond || jn.kind === 'NATURAL' || b.tables.some((x) => x.fn) || isKeyword(bt[jn.j - 1], 'APPLY')) continue;
        if (jn.kind === 'CROSS') add('cartesian-join', 'advice', jn.t, 'CROSS JOIN pairs every row with every row.', 'Make sure that is what you want.');
        else add('cartesian-join', 'warning', jn.t, 'JOIN without ON or USING pairs every row with every row.', 'Add ON with the join condition.');
      }
      if (dialect !== 'sqlite') {
        const used = new Set(b.tables.map((x) => x.alias?.toLowerCase()));
        let counter = 0;
        for (const d of b.derived) {
          if (d.alias) continue;
          let name: string;
          do name = `sub${++counter}`;
          while (used.has(name));
          used.add(name);
          const at = st[d.kid.close!].e;
          add('derived-table-alias-missing', 'error', d.open, 'A sub-select in FROM needs an alias in this database (PostgreSQL before 16, MySQL, SQL Server).', 'Give it a name: (SELECT ...) AS name.', { kind: 'same-result', at, end: at, to: ` AS ${name}` });
        }
      }
      if (b.tables.length > 1 && !b.setOps.length && !b.joins.some((x) => x.kind === 'NATURAL') && (b.kind === 'SELECT' || b.kind === 'WITH')) {
        const names = new Set(b.tables.flatMap((x) => [x.alias, x.name && x.name.split('.').pop()].filter((s): s is string => !!s).map((s) => s.toLowerCase())));
        const selectAliases = new Set<string>();
        b.toks.forEach((t, q) => {
          if (isKeyword(t, 'AS') && b.clauseOf.get(t) === 'select' && b.toks[q + 1]) selectAliases.add(unquote(b.toks[q + 1].s).toLowerCase());
        });
        const seen = new Set<string>();
        b.toks.forEach((t, q) => {
          if (!(t.t === 'word' || t.t === 'ident')) return;
          const cl = b.clauseOf.get(t) ?? '';
          if (!['select', 'where', 'on', 'groupby', 'having', 'orderby'].includes(cl)) return;
          const nx = b.toks[q + 1];
          const pv = b.toks[q - 1];
          if (t.t === 'word' && (NOT_COLUMN.has(t.u) || ['CURRENT_DATE', 'CURRENT_TIMESTAMP', 'CURRENT_TIME', 'CURRENT_USER', 'SYSDATE'].includes(t.u))) return;
          if (nx && (nx.s === '(' || nx.s === '.')) return;
          if (pv && (pv.s === '.' || isKeyword(pv, 'AS', 'USING', 'INTERVAL', 'CAST', 'INTO', 'FROM', 'JOIN'))) return;
          if (pv && pv.s === '(' && isKeyword(b.toks[q - 2], 'USING')) return;
          const key = unquote(t.s).toLowerCase();
          if (names.has(key) || selectAliases.has(key) || seen.has(key)) return;
          seen.add(key);
          add('unqualified-column', 'advice', t, `A column has no table name in a query on ${b.tables.length} tables.`, 'Put the table name or alias before it, so that a column with the same name added to another table cannot break the query.');
        });
      }
    }

    if (isKeyword(first, 'DROP', 'TRUNCATE') || (isKeyword(first, 'ALTER') && st.some((t, q) => isKeyword(t, 'DROP') && isKeyword(st[q + 1], 'COLUMN', 'CONSTRAINT')))) {
      add('destructive-statement', 'warning', first, `${first.u} removes data or structure, and a later statement cannot undo it.`, 'Check the target, take a backup, and run it in a transaction where the database allows it.');
    }
    if (isKeyword(first, 'CREATE') && st.some((t) => isKeyword(t, 'TABLE')) && !st.some((t) => isKeyword(t, 'AS', 'LIKE', 'VIRTUAL', 'TEMP', 'TEMPORARY'))) {
      if (!st.some((t, q) => isKeyword(t, 'PRIMARY') && isKeyword(st[q + 1], 'KEY')) && !st.some((t) => t.s.startsWith('#') || isKeyword(t, 'UNLOGGED', 'STRICT'))) add('table-without-primary-key', 'advice', first, 'This table has no primary key.', 'Add a PRIMARY KEY: it names each row, and many tools and replication need it.');
      st.forEach((t, q) => {
        if (isKeyword(t, 'FLOAT', 'REAL', 'DOUBLE') && /^(price|amount|total|cost|balance|salary|tax|fee|rate)/i.test(unquote(st[q - 1]?.s ?? ''))) add('float-for-money', 'warning', t, 'A floating point type gives rounding errors on money.', 'Use DECIMAL or NUMERIC, or whole cents.');
        if (t.pd === 1 && t.t === 'word' && RESERVED_CORE.has(t.u) && st[q - 1] && (st[q - 1].s === '(' || st[q - 1].s === ',') && !['PRIMARY', 'FOREIGN', 'UNIQUE', 'CHECK', 'CONSTRAINT', 'KEY', 'INDEX'].includes(t.u)) add('reserved-word-name', 'warning', t, `${t.u} is a reserved word.`, 'Choose another name, or quote it.');
      });
    }
    if (dialect === 'transactsql') {
      st.forEach((t, q) => {
        if (isKeyword(t, 'VARCHAR', 'NVARCHAR', 'CHAR', 'NCHAR') && !(st[q + 1] && st[q + 1].s === '(')) add('varchar-without-length', 'warning', t, `${t.u} with no length is 1 character in a column and 30 in CAST.`, 'Give the length: VARCHAR(100), or VARCHAR(MAX).');
        if (isKeyword(t, 'NOLOCK', 'READUNCOMMITTED')) add('nolock-hint', 'warning', t, `${t.u} reads rows that are not saved yet: rows can be missing, doubled or never saved.`, 'Use READ COMMITTED SNAPSHOT isolation, or accept locks.');
      });
    }
    st.forEach((t, q) => {
      if (isKeyword(t, 'OR') && st[q + 3]) {
        const a = st[q + 1];
        const op = st[q + 2];
        const c = st[q + 3];
        if (op.s === '=' && a.s.toLowerCase() === c.s.toLowerCase() && (a.t === 'number' || a.t === 'string')) add('injection-pattern', 'warning', t, 'OR with a condition that is always true (OR 1=1) is a typical injection.', 'If this text was built from user input, send the values as parameters.');
      }
      if (t.t === 'string' && /(''|")\s*(;|--)|\bunion\b\s+(all\s+)?select\b|;\s*(drop|delete|update|insert)\b/i.test(t.s)) add('injection-pattern', 'warning', t, 'This string holds SQL words or a comment mark: a typical injection payload.', 'If it came from user input, send it as a parameter and never put it into the text.');
      // A value glued into the text by code: "... = '" + name + "'", ${name}, #{name} or {{name}}.
      if ((t.t === 'string' || t.t === 'ident') && (/["'`]\s*(?:\+|\|\||\.|&)\s*[$@]?[A-Za-z_][\w.$[\]()>-]*\s*(?:\+|\|\||\.|&)\s*["'`]/.test(t.s) || /\$\{[^}]+\}|#\{[^}]+\}|\{\{[^}]+\}\}|%\(\w+\)s/.test(t.s))) {
        add('concatenated-value', 'warning', t, 'A value is joined into the text of the query by the program that built it.', 'Use a placeholder and send the value as a parameter: the database then never reads it as SQL.');
      }
      const next = st[q + 1];
      const after = st[q + 2];
      if (!isKeyword(first, 'EXEC', 'EXECUTE') && (t.t === 'string' || t.t === 'ident') && SQL_WORDS.test(t.s) && next && next.t === 'op' && (next.s === '+' || next.s === '||') && after && (after.t === 'param' || after.t === 'word' || after.t === 'ident')) {
        add('concatenated-value', 'warning', t, 'SQL text is joined with a variable.', 'Use a placeholder and send the value as a parameter, as in sp_executesql with @params or EXECUTE ... USING.');
      }
    });
    if (statements.length > 1 && isKeyword(statements[0][0], 'SELECT') && st !== statements[0] && isKeyword(first, 'DROP', 'DELETE', 'UPDATE', 'INSERT', 'TRUNCATE', 'ALTER', 'EXEC', 'EXECUTE', 'GRANT', 'SHUTDOWN') && st === statements.at(-1) && /^\s*;?\s*(--|#|\/\*)/.test(sql.slice(st.at(-1)!.e))) {
      add('injection-pattern', 'warning', first, 'A SELECT is followed by a change and then a comment mark: the shape of a stacked injection.', 'If this text was built from user input, send the values as parameters, and let the database account have no right to change or drop tables.');
    }
    for (const note of dialectFeatures(st, dialect)) add('dialect-feature', 'warning', note.token, note.message, note.advice);
    for (const t of st) if (t.t === 'ident') styles.set(t.q!, (styles.get(t.q!) || 0) + 1);
    if (hints) {
      let count = 0;
      let firstLiteral: Token | undefined;
      for (const b of blocks) {
        b.toks.forEach((t, q) => {
          const cl = b.clauseOf.get(t) ?? '';
          if ((t.t === 'string' || (t.t === 'number' && !/^[01]$/.test(t.s))) && ['where', 'on', 'having'].includes(cl)) {
            const pv = b.toks[q - 1];
            if (pv && ((pv.t === 'op' && COMPARISONS.includes(pv.s)) || isKeyword(pv, 'LIKE', 'ILIKE'))) {
              count++;
              firstLiteral ??= t;
            }
          }
        });
      }
      if (firstLiteral) add('literal-value', 'advice', firstLiteral, `${count} value${count > 1 ? 's are' : ' is'} written in the text.`, 'If one comes from a program variable or user input, send it as a parameter (parameterize_sql does it).');
    }
  }
  if (styles.size > 1) {
    const top = [...styles.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const t = all.find((x) => x.t === 'ident' && x.q !== top);
    if (t) add('mixed-quoting', 'advice', t, 'Names are quoted in more than one way in the same text.', 'Quote names one way only.');
  }
  return findings.sort((a, b) => a.offset - b.offset);
}

/** The text after the fixes. safe applies the fixes that cannot change what a working query returns; all adds the others. */
export function applyFixes(sql: string, findings: Finding[], mode: 'safe' | 'all'): { sql: string; applied: Finding[] } {
  const wanted = findings.filter((f) => f.fix && (mode === 'all' || f.fix.kind === 'same-result')).sort((a, b) => b.fix!.at - a.fix!.at || b.offset - a.offset);
  const applied: Finding[] = [];
  let text = sql;
  let limit = Infinity;
  for (const finding of wanted) {
    const { at, end, to } = finding.fix!;
    // Two fixes never touch the same place.
    if (end > limit) continue;
    text = text.slice(0, at) + to + text.slice(end);
    limit = at;
    applied.push(finding);
  }
  return { sql: text, applied: applied.reverse() };
}

export interface Checked {
  findings: Finding[];
  syntax: Syntax;
  statements: number;
}

const NAMES: Record<SqlDialect, string> = { standard: 'standard', postgresql: 'PostgreSQL', mysql: 'MySQL', sqlite: 'SQLite', transactsql: 'SQL Server' };

/** The rules, and the syntax by the parser of the dialect. A text with a string or a comment that is not closed is not given to the parser. */
export async function checkSql(sql: string, { dialect, hints = false, syntax = true }: Options & { syntax?: boolean }): Promise<Checked> {
  const findings = checkRules(sql, { dialect, hints });
  const statements = splitStatements(sql, lex(sql, dialect).filter((t) => t.t !== 'openComment'), dialect).length;
  const hasOpen = findings.some((f) => f.rule === 'unterminated');
  const result: Syntax = syntax && !hasOpen ? await checkSyntax(sql, dialect) : { status: 'not-checked', reason: hasOpen ? 'a string, name or comment is not closed' : undefined };
  const at = (offset: number) => new LineIndex(sql).at(offset);
  if (result.status === 'error') {
    findings.push({ rule: 'syntax-error', severity: 'error', offset: result.offset!, ...at(result.offset!), message: `The text does not follow ${NAMES[dialect]} syntax near here.`, advice: 'Read this place and the word just before it: the parser stops at the first thing it cannot read, which is often the word after the mistake.' });
  }
  return { findings: findings.sort((a, b) => a.offset - b.offset), syntax: result, statements };
}
