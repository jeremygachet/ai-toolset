/** A small SQL lexer for the checks, the parameters and the compact form: it knows strings, names, comments and parameters of the five dialects, and nothing else. */

export const SQL_DIALECTS = ['standard', 'postgresql', 'mysql', 'sqlite', 'transactsql'] as const;
export type SqlDialect = (typeof SQL_DIALECTS)[number];

export interface Token {
  t: 'word' | 'string' | 'ident' | 'number' | 'param' | 'op' | 'punct' | 'comment' | 'openComment';
  /** The text, as written. */
  s: string;
  /** Start and end offsets. */
  i: number;
  e: number;
  /** A word in capital letters. */
  u: string;
  /** A string, a name or a comment that is not closed. */
  open?: boolean;
  /** The opening mark of a quoted name. */
  q?: string;
  /** A parameter that starts with @. */
  at?: boolean;
  /** Whitespace or a comment comes before the token. */
  gap: boolean;
  /** Depth of round brackets, set by the check. */
  pd: number;
}

const isSpace = (c: string) => c === ' ' || c === '\n' || c === '\t' || c === '\r' || c === '\f' || c === '\v' || /\s/.test(c);

/** Splits the text into tokens. Comments are left out, unless asked for; a comment that is not closed is always kept. */
export function lex(sql: string, dialect: SqlDialect = 'standard', keepComments = false): Token[] {
  const pg = dialect === 'postgresql';
  const my = dialect === 'mysql';
  const lite = dialect === 'sqlite';
  const ms = dialect === 'transactsql';
  const out: Token[] = [];
  const n = sql.length;
  let gap = false;
  let i = 0;
  const push = (t: Token['t'], s: number, e: number, extra: Partial<Token> = {}): Token => {
    const text = sql.slice(s, e);
    const token: Token = { t, s: text, i: s, e, u: t === 'word' ? text.toUpperCase() : '', gap, pd: 0, ...extra };
    out.push(token);
    gap = false;
    return token;
  };
  while (i < n) {
    const c = sql[i];
    const d = sql[i + 1];
    if (isSpace(c)) {
      gap = true;
      i++;
      continue;
    }
    if ((c === '-' && d === '-' && !(my && !isSpace(sql[i + 2] ?? ' '))) || (c === '#' && my)) {
      let j = i;
      while (j < n && sql[j] !== '\n') j++;
      push('comment', i, j);
      gap = true;
      i = j;
      continue;
    }
    if (c === '/' && d === '*') {
      let j = i + 2;
      let depth = 1;
      while (j < n && depth) {
        if (sql[j] === '/' && sql[j + 1] === '*' && pg) {
          depth++;
          j += 2;
        } else if (sql[j] === '*' && sql[j + 1] === '/') {
          depth--;
          j += 2;
        } else j++;
      }
      push('comment', i, j, depth ? { open: true } : {});
      gap = true;
      i = j;
      continue;
    }
    if (c === "'" || (/[EeNnXxBb]/.test(c) && d === "'" && !/\w/.test(sql[i - 1] ?? ' '))) {
      let j = i + (c === "'" ? 1 : 2);
      const backslash = my || /^[Ee]/.test(c);
      while (j < n) {
        if (backslash && sql[j] === '\\') {
          j += 2;
          continue;
        }
        if (sql[j] === "'") {
          if (sql[j + 1] === "'") {
            j += 2;
            continue;
          }
          break;
        }
        j++;
      }
      const open = j >= n;
      push('string', i, Math.min(j + 1, n), open ? { open } : {});
      i = j + 1;
      continue;
    }
    if (c === '"' || c === '`' || (c === '[' && (ms || lite))) {
      const close = c === '[' ? ']' : c;
      let j = i + 1;
      while (j < n) {
        if (my && c === '"' && sql[j] === '\\') {
          j += 2;
          continue;
        }
        if (sql[j] === close) {
          if (sql[j + 1] === close) {
            j += 2;
            continue;
          }
          break;
        }
        j++;
      }
      push(my && c === '"' ? 'string' : 'ident', i, Math.min(j + 1, n), { q: c, ...(j >= n && { open: true }) });
      i = j + 1;
      continue;
    }
    if (c === '$' && pg) {
      const m = /^\$([A-Za-z_]\w*)?\$/.exec(sql.slice(i, i + 80));
      if (m) {
        const end = sql.indexOf(m[0], i + m[0].length);
        const j = end < 0 ? n : end + m[0].length;
        push('string', i, j, end < 0 ? { open: true } : {});
        i = j;
        continue;
      }
    }
    if (/\d/.test(c) || (c === '.' && /\d/.test(d ?? ''))) {
      const m = /^(0x[0-9a-f]+|\d*\.?\d+(e[+-]?\d+)?|\d+\.)/i.exec(sql.slice(i, i + 400))!;
      push('number', i, i + m[0].length);
      i += m[0].length;
      continue;
    }
    if (c === '?' || (c === '$' && /\d/.test(d ?? ''))) {
      const m = /^(\?\d*|\$\d+)/.exec(sql.slice(i, i + 40))!;
      push('param', i, i + m[0].length);
      i += m[0].length;
      continue;
    }
    if ((c === ':' && /[A-Za-z_]/.test(d ?? '') && sql[i - 1] !== ':') || (c === '@' && /[@A-Za-z_]/.test(d ?? ''))) {
      const m = /^[:@]{1,2}\w+/.exec(sql.slice(i, i + 200))!;
      push('param', i, i + m[0].length, { at: c === '@' });
      i += m[0].length;
      continue;
    }
    if (/[A-Za-z_\u0080-\uffff]/.test(c) || (c === '#' && ms)) {
      let j = i + 1;
      while (j < n && /[\w$\u0080-\uffff#]/.test(sql[j])) j++;
      push('word', i, j);
      i = j;
      continue;
    }
    const three = sql.slice(i, i + 3);
    const two = sql.slice(i, i + 2);
    const op = ['<=>', '->>', '#>>', '!~*'].includes(three) ? three : ['<=', '>=', '<>', '!=', '||', '::', '->', '#>', '~*', '!~', '@>', '<@', '==', ':='].includes(two) ? two : c;
    push(/[(),;.]/.test(op) ? 'punct' : 'op', i, i + op.length);
    i += op.length;
  }
  return out.filter((t) => keepComments || t.t !== 'comment' || t.open).map((t) => (!keepComments && t.t === 'comment' ? { ...t, t: 'openComment' as const } : t));
}

/** Line and column (both from 1) of offsets in a text, found by bisection. */
export class LineIndex {
  private readonly starts: number[] = [0];
  constructor(sql: string) {
    for (let i = sql.indexOf('\n'); i >= 0; i = sql.indexOf('\n', i + 1)) this.starts.push(i + 1);
  }
  at(offset: number): { line: number; column: number } {
    let [low, high] = [0, this.starts.length - 1];
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (this.starts[middle] <= offset) low = middle;
      else high = middle - 1;
    }
    return { line: low + 1, column: offset - this.starts[low] + 1 };
  }
}

export const isKeyword = (token: Token | undefined, ...words: string[]): boolean => !!token && token.t === 'word' && words.includes(token.u);

/** Whether the word GO is alone on its line, which is how SQL Server tools cut a script into batches. */
function isBatchSeparator(sql: string, token: Token): boolean {
  if (token.u !== 'GO') return false;
  const start = sql.lastIndexOf('\n', token.i - 1) + 1;
  const end = sql.indexOf('\n', token.e);
  return /^[ \t]*$/.test(sql.slice(start, token.i)) && /^[ \t]*\d*[ \t]*\r?$/.test(sql.slice(token.e, end < 0 ? sql.length : end));
}

/** The statements: lists of tokens between semicolons, and for SQL Server between lines that hold only GO. */
export function splitStatements(sql: string, tokens: Token[], dialect: SqlDialect): Token[][] {
  const statements: Token[][] = [];
  let current: Token[] = [];
  for (const token of tokens) {
    if (token.t === 'punct' && token.s === ';') {
      if (current.length) statements.push(current);
      current = [];
    } else if (dialect === 'transactsql' && isBatchSeparator(sql, token)) {
      if (current.length) statements.push(current);
      current = [];
    } else current.push(token);
  }
  if (current.length) statements.push(current);
  return statements;
}

/** The first line of an error, and the message of a place in the text. */
export function placeOf(sql: string, offset: number): string {
  const { line, column } = new LineIndex(sql).at(offset);
  return `line ${line} column ${column}`;
}
