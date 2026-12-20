import { describe, expect, it } from 'vitest';
import { applyFixes, checkRules, checkSql, HINT_RULES, RULES } from '../../vendor/jellykit/engines/sql-check';
import type { SqlDialect } from '../../vendor/jellykit/engines/sql-lexer';
import { cases } from './sql-cases';
import { corpus } from './sql-corpus';

const DIALECT: Record<string, SqlDialect> = { std: 'standard', pg: 'postgresql', my: 'mysql', lite: 'sqlite', ms: 'transactsql' };
const rules = (sql: string, dialect: SqlDialect = 'standard', hints = true) => checkRules(sql, { dialect, hints }).map((f) => f.rule);

describe('the rules, on the 181 cases of the design', () => {
  it.each(cases.map(([d, sql, expected], i) => [i, d, sql, expected] as const))('case %i (%s): %j', (_i, d, sql, expected) => {
    expect(rules(sql, DIALECT[d]).sort()).toEqual((expected ? expected.split(' ') : []).sort());
  });
});

describe('the rules, on 457 valid statements', () => {
  const skip: Record<string, RegExp[]> = { transactsql: [/LIMIT/i, /\|\|/, /SELECT "id"/], mysql: [/\|\|/, /SELECT "id"/] };
  const fits = (d: string, c: { d: string; sql: string }) => c.d === d && !(skip[DIALECT[d]] ?? []).some((r) => r.test(c.sql));
  it('has the statements of every dialect', () => {
    expect(corpus).toHaveLength(457);
    expect(new Set(corpus.map(({ d }) => d))).toEqual(new Set(['std', 'pg', 'my', 'lite', 'ms']));
  });
  it('gives no error on any of them, in the dialect that they are written for', () => {
    const wrong: string[] = [];
    for (const c of corpus) {
      const dialects = c.d === 'std' ? (['standard', 'postgresql', 'mysql', 'sqlite', 'transactsql'] as const) : [DIALECT[c.d]];
      for (const dialect of dialects) {
        for (const f of checkRules(c.sql, { dialect, hints: true })) if (f.severity === 'error') wrong.push(`${dialect} ${f.rule} ${c.sql}`);
      }
    }
    // Four statements of the list are bad on purpose: UPDATE and DELETE without WHERE, a comparison with NULL and a sub-select without alias.
    expect([...new Set(wrong.map((line) => line.replace(/^\w+ /, '')))].sort()).toEqual([
      'derived-table-alias-missing SELECT id FROM (SELECT id FROM users)',
      'equals-null SELECT id FROM users WHERE email = NULL',
      'write-without-where DELETE FROM users',
      "write-without-where UPDATE users SET name = 'Bob'"
    ]);
  });
  it.each(['std', 'pg', 'my', 'lite', 'ms'])('has no finding of the dialect rules on the %s statements, other than the ones that are meant', (d) => {
    const found = corpus.filter((c) => fits(d, c)).flatMap((c) => checkRules(c.sql, { dialect: DIALECT[d], hints: true }).filter((f) => f.rule === 'dialect-feature').map(() => c.sql));
    expect(found).toEqual([]);
  });
});

describe('the syntax, from the parser of the dialect', () => {
  const skip: Record<string, RegExp[]> = { transactsql: [/LIMIT/i, /\|\|/, /SELECT "id"/], mysql: [/\|\|/, /SELECT "id"/] };
  it.each(['std', 'pg', 'my', 'lite', 'ms'])('gives no error on the valid %s statements: what the parser cannot read is not checked', async (d) => {
    const errors: string[] = [];
    const dialects = d === 'std' ? (['standard', 'postgresql', 'mysql', 'sqlite', 'transactsql'] as const) : [DIALECT[d]];
    for (const dialect of dialects) {
      for (const c of corpus.filter((one) => one.d === d && !(skip[dialect] ?? []).some((r) => r.test(one.sql)))) {
        const { findings } = await checkSql(c.sql, { dialect, hints: true });
        for (const f of findings) if (f.severity === 'error' && f.rule === 'syntax-error') errors.push(`${dialect}: ${c.sql}`);
      }
    }
    expect(errors).toEqual([]);
  }, 120_000);
});

describe('the fixes', () => {
  it('adds an alias to a sub-select, which is the same query', () => {
    const sql = 'SELECT id FROM (SELECT id FROM t) WHERE id = 1';
    const found = checkRules(sql, { dialect: 'postgresql' });
    expect(found[0]).toMatchObject({ rule: 'derived-table-alias-missing', fix: { kind: 'same-result', to: ' AS sub1' } });
    expect(applyFixes(sql, found, 'safe').sql).toBe('SELECT id FROM (SELECT id FROM t) AS sub1 WHERE id = 1');
  });
  it('chooses an alias that is not used', () => {
    const sql = 'SELECT 1 FROM (SELECT 1) sub1, (SELECT 2)';
    expect(applyFixes(sql, checkRules(sql, { dialect: 'mysql' }), 'safe').sql).toBe('SELECT 1 FROM (SELECT 1) sub1, (SELECT 2) AS sub2');
  });
  it('replaces a column position by the column, or by its alias in ORDER BY', () => {
    const sql = 'SELECT a.id, name AS n, COUNT(*) FROM a GROUP BY 1, 2 ORDER BY 2 DESC, 1';
    const found = checkRules(sql, { dialect: 'standard' }).filter((f) => f.rule === 'order-by-position');
    expect(found.map((f) => f.fix?.to)).toEqual(['a.id', 'name', 'n', 'a.id']);
    expect(applyFixes(sql, found, 'safe').sql).toBe('SELECT a.id, name AS n, COUNT(*) FROM a GROUP BY a.id, name ORDER BY n DESC, a.id');
  });
  it('gives no fix for a position that is not a plain column', () => {
    for (const sql of ['SELECT COUNT(*) FROM t ORDER BY 1', 'SELECT * FROM t ORDER BY 1', 'SELECT a + 1 FROM t ORDER BY 1', 'SELECT TOP 5 a FROM t ORDER BY 1']) {
      expect(checkRules(sql, { dialect: 'transactsql' }).find((f) => f.rule === 'order-by-position')?.fix, sql).toBeUndefined();
    }
  });
  it('writes IS NULL only when all fixes are asked for', () => {
    const sql = 'SELECT a.id FROM a WHERE a.x = NULL AND a.y <> NULL';
    const found = checkRules(sql, { dialect: 'standard' });
    expect(applyFixes(sql, found, 'safe')).toEqual({ sql, applied: [] });
    expect(applyFixes(sql, found, 'all').sql).toBe('SELECT a.id FROM a WHERE a.x IS NULL AND a.y IS NOT NULL');
  });
});

describe('positions and messages', () => {
  it('gives the line and column of the start of the wrong token', () => {
    const [finding] = checkRules('SELECT 1;\n  UPDATE users SET a = 1', { dialect: 'standard' });
    expect(finding).toMatchObject({ rule: 'write-without-where', line: 2, column: 3 });
  });
  it('never puts text of the query in a message, an advice or a fix', () => {
    const sql = "SELECT secret_name FROM tab_one, tab_two WHERE xyz_col = NULL AND upper(zz_col) = 'hidden_value' ORDER BY 1";
    for (const f of checkRules(sql, { dialect: 'standard', hints: true })) for (const text of [f.message, f.advice]) expect(text).not.toMatch(/secret_name|tab_one|tab_two|xyz_col|zz_col|hidden_value/);
  });
  it('knows every rule that it gives, and the severity of each', () => {
    const all = new Set(cases.flatMap(([d, sql]) => checkRules(sql, { dialect: DIALECT[d], hints: true })));
    for (const f of all) expect(Object.keys(RULES), f.rule).toContain(f.rule);
    expect(Object.keys(RULES).length).toBeGreaterThanOrEqual(33);
    expect([...HINT_RULES].every((rule) => rule in RULES)).toBe(true);
  });
  it('leaves out the hints unless they are asked for', () => {
    expect(rules('SELECT a.id FROM a WHERE a.x = 5 UNION SELECT b.id FROM b', 'standard', false)).toEqual([]);
    expect(rules('SELECT a.id FROM a WHERE a.x = 5 UNION SELECT b.id FROM b', 'standard', true).sort()).toEqual(['literal-value', 'union-all-possible']);
  });
});

describe('what OWASP asks to find', () => {
  const found = (sql: string, dialect: SqlDialect = 'standard') => rules(sql, dialect);
  it('finds a value joined into the text by the program', () => {
    expect(found(`SELECT * FROM users WHERE name = '" + name + "'`)).toContain('concatenated-value');
    expect(found(`SELECT * FROM users WHERE id = '\${userId}'`)).toContain('concatenated-value');
    expect(found("SELECT * FROM users WHERE name = '#{name}'")).toContain('concatenated-value');
    expect(found("SET @sql = 'SELECT * FROM users WHERE name = ''' + @name + ''''", 'transactsql')).toContain('concatenated-value');
    expect(found("SELECT * FROM users WHERE name LIKE '%' + @name + '%'", 'transactsql')).not.toContain('concatenated-value');
    expect(found("SELECT a || 'x' FROM t WHERE b = ?")).not.toContain('concatenated-value');
  });
  it('finds dynamic SQL, missing WHERE, SELECT * and always-true conditions', () => {
    expect(found("EXEC('SELECT * FROM t WHERE a = ' + @a)", 'transactsql')).toContain('dynamic-sql');
    expect(found('DELETE FROM users')).toContain('write-without-where');
    expect(found('SELECT * FROM users')).toContain('select-star');
    expect(found("SELECT id FROM users WHERE name = 'x' OR 1=1")).toContain('injection-pattern');
    expect(found("SELECT a.id FROM a WHERE a.n = 'x'; DROP TABLE a; --'")).toContain('injection-pattern');
  });
  it('does not call a normal list separator an injection', () => {
    expect(found("SELECT STRING_AGG(name, ';') FROM t", 'postgresql')).not.toContain('injection-pattern');
    expect(found("SELECT STRING_AGG(name, ',') FROM t", 'postgresql')).not.toContain('injection-pattern');
  });
});

describe('the syntax error position, on 10 broken statements for each dialect', () => {
  // The parser stops at the first thing that it cannot read, which is the word after a typo: FORM is read, and users is where it stops.
  const common: Array<[string, number]> = [
    ['SELECT id FORM users', 15],
    ['SELECT id, FROM users', 16],
    ['SELECT (id FROM users', 11],
    ['SELECT id FROM users)', 20],
    ['SELECT id FROM users GROUP id', 27],
    ['SELECT id FROM users LEFT orders ON a = b', 26],
    ['INSERT INTO users (id, name VALUES (1, 2)', 28],
    ['CREATE TABLE t (a INTEGER,, b INTEGER)', 26]
  ];
  const broken: Record<'postgresql' | 'mysql' | 'sqlite' | 'transactsql', Array<[string, number]>> = {
    postgresql: [...common, ['SELECT "id" FORM "users"', 17], ['SELECT a FROM t WHERE b = $1 AND', 32]],
    mysql: [...common, ['SELECT `id` FORM `users`', 17], ['SELECT id FROM users LIMIT', 26]],
    sqlite: [...common, ['SELECT "id" FORM "users"', 17], ['UPDATE users SET a = 1 WHERE', 28]],
    transactsql: [...common, ['SELECT [id] FORM [users]', 17], ['DELETE FROM WHERE id = 1', 21]]
  };
  for (const [dialect, list] of Object.entries(broken)) {
    it.each(list)(`${dialect}: %j stops at offset %i`, async (sql, offset) => {
      const { findings, syntax } = await checkSql(sql, { dialect: dialect as SqlDialect });
      const found = findings.filter((f) => f.rule === 'syntax-error');
      expect(syntax.status).toBe('error');
      expect(found).toHaveLength(1);
      expect(found[0]).toMatchObject({ severity: 'error', offset, line: 1, column: offset + 1 });
      expect(found[0].message).toContain('near');
    });
  }
  it('gives the line and the column in a text of several lines', async () => {
    const { findings } = await checkSql('SELECT id FROM users\nWHERE a = 1\nAND OR b = 2', { dialect: 'postgresql' });
    expect(findings.find((f) => f.rule === 'syntax-error')).toMatchObject({ line: 3, column: 8, offset: 40 });
  });
  it('says what it did not check: statements that the parser does not know are not called wrong', async () => {
    for (const [sql, dialect] of [['EXPLAIN SELECT 1', 'postgresql'], ['PRAGMA foreign_keys = ON', 'sqlite'], ['SELECT id FROM t FOR UPDATE', 'postgresql'], ['EXEC p 1', 'transactsql']] as const) {
      const { syntax, findings } = await checkSql(sql, { dialect });
      expect(syntax.status, sql).toBe('not-checked');
      expect(findings.filter((f) => f.severity === 'error'), sql).toEqual([]);
    }
  });
  it('does not give an unclosed string to the parser', async () => {
    const { syntax, findings } = await checkSql("SELECT 'abc", { dialect: 'postgresql' });
    expect(syntax.status).toBe('not-checked');
    expect(findings.map((f) => f.rule)).toEqual(['unterminated']);
  });
  it('stops at a text that is too long for the parser, and one that is too deep', async () => {
    expect((await checkSql(`SELECT ${'1,'.repeat(100_000)}1`, { dialect: 'mysql' })).syntax.status).toBe('not-checked');
    expect((await checkSql(`SELECT ${'('.repeat(3000)}1${')'.repeat(3000)}`, { dialect: 'postgresql' })).syntax.status).toBe('not-checked');
  });
  it('reads GO lines of SQL Server as separators', async () => {
    const { syntax } = await checkSql('SELECT 1\nGO\nSELECT 2\nGO', { dialect: 'transactsql' });
    expect(syntax.status).toBe('ok');
  });
});
