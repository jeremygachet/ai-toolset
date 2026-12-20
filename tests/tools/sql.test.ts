import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SQL_WARNING } from '../../src/tools/sql';
import { call, tempFolder } from './helpers';

const DIALECTS = ['standard', 'postgresql', 'mysql', 'sqlite', 'transactsql'] as const;
const content = (answer: { untrusted_content?: unknown }) => answer.untrusted_content as any;

describe('the warning of the family', () => {
  const calls: Array<[string, object]> = [
    ['format_sql', { text: 'select 1' }],
    ['format_sql', { text: 'select 1  -- c', layout: 'compact' }],
    ['check_sql', { text: 'select 1' }],
    ['check_sql', { text: 'select * from', apply: 'all' }],
    ['parameterize_sql', { text: "select 1 from t where a = 'x'" }],
    ['quote_sql', { identifiers: ['a'] }],
    ['quote_sql', { values: [1] }],
    ['data_to_sql', { kind: 'insert', text: 'a\n1' }],
    ['data_to_sql', { kind: 'in_list', text: '1,2' }],
    ['format_sql', { texts: ['select 1', 'select 2'] }],
    ['check_sql', { texts: ['select 1', 'select 2'] }],
    ['parameterize_sql', { texts: ['select 1 where a = 2', 'select 2'] }],
    ['data_to_sql', { kind: 'insert', texts: ['a\n1', 'a\n2'] }]
  ];
  it.each(calls)('is the first warning of every answer of %s %j', async (operation, args) => {
    const answer = await call(operation, args);
    expect(answer.error).toBeUndefined();
    expect(answer.warnings?.[0]).toBe(SQL_WARNING);
  });
  it('says what the tools do not do', () => {
    expect(SQL_WARNING).toMatch(/do not run the SQL/);
    expect(SQL_WARNING).toMatch(/do not see your database/);
    expect(SQL_WARNING).toMatch(/cannot prove/);
    expect(SQL_WARNING).toMatch(/parameters/);
    expect(SQL_WARNING).toMatch(/copy of the data/);
  });
  it('is not given with an error', async () => {
    const answer = await call('format_sql', { text: 'select', dialect: 'oracle' });
    expect(answer.error?.code).toBe('INVALID_INPUT');
    expect(answer.warnings).toBeUndefined();
  });
});

describe('format_sql', () => {
  it('puts a clause on each line, in upper case', async () => {
    const answer = await call('format_sql', { text: 'select a,b from t where x=1', dialect: 'postgresql' });
    expect(content(answer)).toBe('SELECT\n  a,\n  b\nFROM\n  t\nWHERE\n  x = 1');
    expect(answer.result).toEqual({ dialect: 'postgresql', layout: 'expanded', statements: 1, changed: true });
  });
  it('knows the case, the indent and tabs', async () => {
    expect(content(await call('format_sql', { text: 'SELECT A FROM T', keyword_case: 'lower', indent: 4 }))).toBe('select\n    A\nfrom\n    T');
    expect(content(await call('format_sql', { text: 'SELECT A FROM T', use_tabs: true }))).toBe('SELECT\n\tA\nFROM\n\tT');
    expect((await call('format_sql', { text: 'SELECT 1', use_tabs: true, indent: 2 })).error?.code).toBe('INVALID_INPUT');
  });
  it('writes one line with layout compact, keeping a hint and removing a comment', async () => {
    const answer = await call('format_sql', { text: 'SELECT /*+ INDEX(t i) */ a, b -- the columns\n  FROM t\n WHERE a = 1', layout: 'compact', dialect: 'mysql' });
    expect(content(answer)).toBe('SELECT /*+ INDEX(t i) */ a,b FROM t WHERE a = 1');
    expect(answer.warnings?.[1]).toMatch(/comments were removed/);
  });
  it('refuses the fields of the expanded layout in the compact one', async () => {
    expect((await call('format_sql', { text: 'select 1', layout: 'compact', indent: 4 })).error?.message).toMatch(/only for layout expanded/);
  });
  it.each(DIALECTS)('reads parameters and prefixes in %s', async (dialect) => {
    const answer = await call('format_sql', { text: "select a from t where b = :x and c = @y and d = ? and e = N'z'", dialect });
    expect(answer.error).toBeUndefined();
    expect(content(answer)).toContain("N'z'");
  });
  it('names the place of a string that is not closed', async () => {
    const answer = await call('format_sql', { text: "select 'abc from t" });
    expect(answer.error?.code).toBe('INVALID_INPUT');
    expect(answer.error?.message).toMatch(/string is not closed at line 1 column 8/);
  });
  it('counts the statements', async () => {
    expect((await call('format_sql', { text: 'select 1; select 2; update t set a = 1' })).result).toMatchObject({ statements: 3 });
    expect((await call('format_sql', { text: 'select 1\nGO\nselect 2', dialect: 'transactsql' })).result).toMatchObject({ statements: 2 });
  });
  it('refuses an empty text, two sources and none', async () => {
    expect((await call('format_sql', { text: '  ' })).error?.message).toMatch(/empty/);
    expect((await call('format_sql', {})).error?.message).toMatch(/exactly one of text, path, texts and paths/);
    expect((await call('format_sql', { text: 'select 1', texts: ['select 2'] })).error?.message).toMatch(/exactly one/);
  });
  it('refuses a text of more than a million characters', async () => {
    const answer = await call('format_sql', { text: `select ${'1,'.repeat(600_000)}1` });
    expect(answer.error?.code).toBe('TOO_LARGE');
  });
});

describe('check_sql', () => {
  const check = (args: object) => call('check_sql', args);
  it('finds a write without WHERE, with line, column, message and advice', async () => {
    const answer = await check({ text: 'select 1;\n  delete from users', dialect: 'postgresql' });
    expect(answer.result).toMatchObject({ dialect: 'postgresql', statements: 2, syntax: 'ok', counts: { error: 1, warning: 0, advice: 0 }, by_rule: { 'write-without-where': 1 }, corrected: false });
    const [finding] = (answer.result as any).findings;
    expect(finding).toMatchObject({ rule: 'write-without-where', severity: 'error', line: 2, column: 3 });
    expect(finding.message).toMatch(/no WHERE/);
    expect(finding.advice).toMatch(/WHERE/);
  });
  it('gives a syntax error with its place, from the parser of the dialect', async () => {
    for (const dialect of DIALECTS) {
      const answer = await check({ text: 'SELECT id FORM users', dialect });
      const [finding] = (answer.result as any).findings.filter((f: any) => f.rule === 'syntax-error');
      expect(finding, dialect).toMatchObject({ severity: 'error', line: 1, column: 16 });
      expect(finding.message).toMatch(/near here/);
      expect((answer.result as any).syntax).toBe('error');
    }
  });
  it('says that a text was not fully checked, and why', async () => {
    const answer = await check({ text: 'EXPLAIN SELECT 1', dialect: 'postgresql' });
    expect((answer.result as any).syntax).toBe('not-checked');
    expect(answer.assumptions?.join(' ')).toMatch(/not fully checked/);
  });
  it('finds string concatenation and dynamic SQL', async () => {
    const answer = await check({ text: `SELECT * FROM users WHERE name = '" + name + "'` });
    expect((answer.result as any).by_rule).toHaveProperty('concatenated-value');
    const dynamic = await check({ text: 'EXEC(@sql)', dialect: 'transactsql' });
    expect((dynamic.result as any).by_rule).toHaveProperty('dynamic-sql');
  });
  it('gives the corrected text with apply safe, and only the safe fixes', async () => {
    const text = 'SELECT id FROM (SELECT id FROM users) WHERE a = NULL';
    const safe = await check({ text, apply: 'safe' });
    expect(content(safe)).toBe('SELECT id FROM (SELECT id FROM users) AS sub1 WHERE a = NULL');
    expect(safe.result).toMatchObject({ corrected: true, applied: [{ rule: 'derived-table-alias-missing', kind: 'same-result' }] });
    const all = await check({ text, apply: 'all' });
    expect(content(all)).toBe('SELECT id FROM (SELECT id FROM users) AS sub1 WHERE a IS NULL');
    expect(all.warnings?.join(' ')).toMatch(/changes-result/);
  });
  it('does not give a text with apply none, or when nothing could be fixed', async () => {
    expect(content(await check({ text: 'SELECT a = NULL' }))).toBeUndefined();
    const none = await check({ text: 'select 1', apply: 'all' });
    expect(content(none)).toBeUndefined();
    expect(none.result).toMatchObject({ corrected: false });
  });
  it('picks the rules, skips some, and filters by severity', async () => {
    const text = 'SELECT * FROM t; DELETE FROM t';
    expect((await check({ text, rules: ['select-star'] })).result).toMatchObject({ by_rule: { 'select-star': 1 } });
    expect((await check({ text, skip: ['select-star'] })).result).toMatchObject({ by_rule: { 'write-without-where': 1 } });
    expect((await check({ text, min_severity: 'error' })).result).toMatchObject({ counts: { error: 1, advice: 0 } });
    expect((await check({ text, rules: ['select-star'], skip: ['x'] })).error?.message).toMatch(/rules or skip, not both/);
    const unknown = await check({ text, rules: ['no-such-rule'] });
    expect(unknown.error?.code).toBe('INVALID_INPUT');
    expect(unknown.error?.fix).toMatch(/select-star/);
  });
  it('gives the two hint rules only when asked', async () => {
    const text = 'SELECT a FROM t WHERE b = 5 UNION SELECT a FROM u';
    expect((await check({ text })).result).toMatchObject({ by_rule: {} });
    const hints = await check({ text, hints: true });
    expect(Object.keys((hints.result as any).by_rule)).toEqual(expect.arrayContaining(['literal-value', 'union-all-possible']));
  });
  it('keeps a finding free of the text of the user', async () => {
    const secret = 'zq_secret_value_7731';
    const answer = await check({ text: `SELECT * FROM t WHERE name = '${secret}' OR 1=1 -- ${secret}` });
    expect(JSON.stringify(answer.result)).not.toContain(secret);
  });
  it('cuts the findings that do not fit, and gives them all in a file', async () => {
    const text = Array.from({ length: 150 }, () => 'SELECT * FROM t').join(';\n');
    const answer = await check({ text });
    const result = answer.result as any;
    expect(result.truncated).toBe(true);
    expect(result.shown).toBeLessThan(result.counts.advice);
    expect(result.counts.advice).toBeGreaterThanOrEqual(150);
    const cwd = tempFolder();
    const output_path = join(cwd, 'report.json');
    const saved = await call('check_sql', { text, output_path }, { cwd, approved: true });
    expect(saved.outputs).toEqual([output_path]);
    const report = JSON.parse(readFileSync(output_path, 'utf8'));
    expect(report.findings.length).toBe(result.counts.advice);
    expect(saved.warnings?.[0]).toBe(SQL_WARNING);
  });
  it('writes the corrected SQL to a file', async () => {
    const cwd = tempFolder();
    const output_path = join(cwd, 'fixed.sql');
    const answer = await call('check_sql', { text: 'SELECT id FROM (SELECT id FROM users)', apply: 'safe', output_path }, { cwd, approved: true });
    expect(content(answer)).toBeUndefined();
    expect(readFileSync(output_path, 'utf8')).toBe('SELECT id FROM (SELECT id FROM users) AS sub1');
  });
  it('needs approval for the file, and never writes over one', async () => {
    const cwd = tempFolder();
    const output_path = join(cwd, 'report.json');
    expect((await call('check_sql', { text: 'select 1', output_path }, { cwd })).error?.code).toBe('NEEDS_APPROVAL');
    writeFileSync(output_path, 'x');
    expect((await call('check_sql', { text: 'select 1', output_path }, { cwd, approved: true })).error).toBeDefined();
    expect(readFileSync(output_path, 'utf8')).toBe('x');
  });
});

describe('the path and list forms', () => {
  it('reads a file, with its encoding', async () => {
    const cwd = tempFolder();
    const path = join(cwd, 'q.sql');
    writeFileSync(path, 'select a,b from t', 'utf8');
    expect(content(await call('format_sql', { path }, { cwd }))).toBe('SELECT\n  a,\n  b\nFROM\n  t');
    const utf16 = join(cwd, 'u.sql');
    writeFileSync(utf16, Buffer.from('select é from t', 'utf16le'));
    expect(content(await call('format_sql', { path: utf16, encoding: 'utf-16le' }, { cwd }))).toContain('é');
  });
  it('answers for each text of a list, with a failure for the one that cannot be read', async () => {
    const answer = await call('check_sql', { texts: ['select 1', '  ', "select 'abc"], dialect: 'mysql' });
    const { count, failed, items } = answer.result as any;
    expect({ count, failed }).toEqual({ count: 3, failed: 1 });
    expect(items[0]).toMatchObject({ item: 'texts[0]', syntax: 'ok' });
    expect(items[1]).toMatchObject({ item: 'texts[1]', failure: expect.stringMatching(/empty/) });
    expect(items[2].findings.map((f: any) => f.rule)).toContain('unterminated');
  });
  it('reads a list of files and puts the one that is missing in its item', async () => {
    const cwd = tempFolder();
    const first = join(cwd, 'a.sql');
    writeFileSync(first, 'delete from t');
    const answer = await call('check_sql', { paths: [first, join(cwd, 'missing.sql')] }, { cwd });
    const { items } = answer.result as any;
    expect(items[0]).toMatchObject({ item: first, counts: { error: 1 } });
    expect(items[1]).toMatchObject({ item: join(cwd, 'missing.sql'), failure: expect.any(String) });
  });
  it('fails when no text of the list can be read', async () => {
    const answer = await call('format_sql', { texts: ['', ' '] });
    expect(answer.error?.code).toBe('INVALID_INPUT');
    expect(answer.error?.message).toMatch(/could not read any of the 2 texts/);
  });
  it('gives the formatted texts as data, each with its item', async () => {
    const answer = await call('format_sql', { texts: ['select 1', 'select 2'] });
    expect((answer.result as any).count).toBe(2);
    expect(content(answer)).toEqual([
      { item: 'texts[0]', sql: 'SELECT\n  1' },
      { item: 'texts[1]', sql: 'SELECT\n  2' }
    ]);
  });
  it('refuses more than 100 texts', async () => {
    expect((await call('format_sql', { texts: Array(101).fill('select 1') })).error?.code).toBe('INVALID_INPUT');
  });
  it('saves the answer of a list to a file', async () => {
    const cwd = tempFolder();
    const output_path = join(cwd, 'out.json');
    await call('format_sql', { texts: ['select 1'], output_path }, { cwd, approved: true });
    expect(JSON.parse(readFileSync(output_path, 'utf8'))).toEqual([{ item: 'texts[0]', sql: 'SELECT\n  1' }]);
  });
});

describe('parameterize_sql', () => {
  const run = (args: object) => call('parameterize_sql', args);
  it('moves the values out and lists them', async () => {
    const answer = await run({ text: "SELECT id FROM users WHERE name = 'O''Brien' AND age > 18 LIMIT 10", dialect: 'postgresql' });
    expect(answer.result).toEqual({ dialect: 'postgresql', style: 'numbered', count: 2 });
    expect(content(answer)).toEqual({ sql: 'SELECT id FROM users WHERE name = $1 AND age > $2 LIMIT 10', values: ["O'Brien", 18], kept_in_text: ['10'] });
  });
  it.each([
    ['standard', '?'],
    ['postgresql', '$1'],
    ['mysql', '?'],
    ['sqlite', '?'],
    ['transactsql', '@p1']
  ])('writes the style of %s', async (dialect, first) => {
    expect(content(await run({ text: 'select a from t where b = 7', dialect })).sql).toBe(`select a from t where b = ${first}`);
  });
  it('takes a style, and refuses numbered placeholders for MySQL', async () => {
    expect(content(await run({ text: 'select a from t where b = 7', style: 'named' })).sql).toBe('select a from t where b = :p1');
    expect(content(await run({ text: 'select a from t where b = 7', dialect: 'sqlite', style: 'numbered' })).sql).toBe('select a from t where b = ?1');
    expect((await run({ text: 'select a from t where b = 7', dialect: 'mysql', style: 'numbered' })).error?.message).toMatch(/no numbered/);
  });
  it('moves the numbers that shape the query only when asked', async () => {
    expect(content(await run({ text: 'select a from t where b = 7 limit 5', dialect: 'mysql', keep_numbers_in: [] })).sql).toBe('select a from t where b = ? limit ?');
  });
  it('refuses text with placeholders already, and text with an open string', async () => {
    expect((await run({ text: 'select a from t where b = ?' })).error?.message).toMatch(/placeholders already/);
    expect((await run({ text: "select 'a from t" })).error?.message).toMatch(/not closed/);
  });
  it('works on a list, and saves the data', async () => {
    const cwd = tempFolder();
    const output_path = join(cwd, 'p.json');
    const answer = await call('parameterize_sql', { texts: ['select 1 from t where a = 2', 'select 1 from t where a = 3'], dialect: 'postgresql', output_path }, { cwd, approved: true });
    expect((answer.result as any).items.map((i: any) => i.count)).toEqual([1, 1]);
    expect(JSON.parse(readFileSync(output_path, 'utf8'))[1].values).toEqual([3]);
  });
});

describe('quote_sql', () => {
  const run = (args: object) => call('quote_sql', args);
  it.each([
    ['standard', '"my db"."order"'],
    ['postgresql', '"my db"."order"'],
    ['mysql', '`my db`.`order`'],
    ['sqlite', '"my db"."order"'],
    ['transactsql', '[my db].[order]']
  ])('quotes a name in %s', async (dialect, expected) => {
    expect(content(await run({ dialect, identifiers: ['my db.order'] })).identifiers).toEqual([expected]);
  });
  it('keeps a dot in the name with split_dots false, and doubles the quote', async () => {
    expect(content(await run({ dialect: 'postgresql', identifiers: ['a.b"c'], split_dots: false })).identifiers).toEqual(['"a.b""c"']);
    expect(content(await run({ dialect: 'transactsql', identifiers: ['a]b'] })).identifiers).toEqual(['[a]]b]']);
  });
  it('refuses a name that is empty, long or holds NUL, and says which', async () => {
    expect((await run({ identifiers: ['ok', ''] })).error?.message).toMatch(/identifiers\[1\].*empty/);
    expect((await run({ dialect: 'postgresql', identifiers: ['x'.repeat(64)] })).error?.message).toMatch(/63/);
    expect((await run({ dialect: 'mysql', identifiers: ['x'.repeat(65)] })).error?.message).toMatch(/64/);
    expect((await run({ dialect: 'sqlite', identifiers: ['x'.repeat(500)] })).error).toBeUndefined();
    expect((await run({ identifiers: ['a\0b'] })).error?.message).toMatch(/NUL/);
  });
  it('quotes values of every type', async () => {
    const answer = await run({ dialect: 'mysql', values: ["a\\b'c", 12, true, null, { a: 1 }] });
    expect(content(answer).values).toEqual(["'a\\\\b''c'", '12', 'TRUE', 'NULL', `'{"a":1}'`]);
    expect(answer.warnings?.join(' ')).toMatch(/NO_BACKSLASH_ESCAPES/);
    expect(answer.warnings?.join(' ')).toMatch(/OWASP/);
  });
  it('writes N before a text beyond ASCII for SQL Server, and 1 and 0 for booleans', async () => {
    expect(content(await run({ dialect: 'transactsql', values: ['café', true, false] })).values).toEqual(["N'café'", '1', '0']);
  });
  it('reads value_type', async () => {
    expect(content(await run({ dialect: 'postgresql', values: ['12345678901234567890'], value_type: 'number' })).values).toEqual(['12345678901234567890']);
    expect((await run({ values: ['1; DROP TABLE x'], value_type: 'number' })).error?.message).toMatch(/values\[0\].*not a number/);
    expect(content(await run({ dialect: 'postgresql', values: ['ff00'], value_type: 'bytes_hex' })).values).toEqual(["'\\xff00'"]);
    expect(content(await run({ dialect: 'transactsql', values: ['ff00'], value_type: 'bytes_hex' })).values).toEqual(['0xff00']);
    expect(content(await run({ values: ['2024-05-17'], value_type: 'timestamp' })).values).toEqual(["'2024-05-17'"]);
    expect((await run({ values: ['yes'], value_type: 'boolean' })).error?.message).toMatch(/true or false/);
    expect((await run({ identifiers: ['a'], value_type: 'text' })).error?.message).toMatch(/only for values/);
  });
  it('reads one name or value for each line from text or a file', async () => {
    expect(content(await run({ text: 'a\r\nb.c\n\nd', lines_as: 'identifiers', dialect: 'mysql' })).identifiers).toEqual(['`a`', '`b`.`c`', '`d`']);
    const cwd = tempFolder();
    const path = join(cwd, 'v.txt');
    writeFileSync(path, "it's\nfine");
    expect(content(await call('quote_sql', { path, lines_as: 'values' }, { cwd })).values).toEqual(["'it''s'", "'fine'"]);
    expect((await run({ text: 'a' })).error?.message).toMatch(/lines_as/);
    expect((await run({ identifiers: ['a'], lines_as: 'values' })).error?.message).toMatch(/lines_as goes with/);
    expect((await run({})).error?.code).toBe('INVALID_INPUT');
  });
  it('refuses more than 1,000 names', async () => {
    expect((await run({ identifiers: Array(1001).fill('a') })).error?.code).toBe('INVALID_INPUT');
  });
});

describe('data_to_sql', () => {
  const run = (args: object) => call('data_to_sql', args);
  it('makes INSERT statements from CSV, with NULL and numbers', async () => {
    const answer = await run({ kind: 'insert', table: 'public.users', dialect: 'postgresql', text: 'id,name\n1,Ann\n2,' });
    expect(content(answer)).toBe('INSERT INTO "public"."users" ("id", "name") VALUES\n  (1, \'Ann\'),\n  (2, NULL);');
    expect(answer.result).toEqual({ kind: 'insert', dialect: 'postgresql', rows: 2, statements: 1 });
    expect(answer.assumptions?.join(' ')).toMatch(/up to 15 digits/);
  });
  it('makes INSERT statements from JSON, and refuses a number that loses digits', async () => {
    expect(content(await run({ kind: 'insert', text: '[{"a":1,"b":"x"},{"a":2}]', dialect: 'mysql' }))).toBe("INSERT INTO `records` (`a`, `b`) VALUES\n  (1, 'x'),\n  (2, NULL);");
    expect((await run({ kind: 'insert', text: '{"a":12345678901234567890}' })).error?.message).toBeDefined();
  });
  it.each(DIALECTS)('writes for %s with a CREATE TABLE', async (dialect) => {
    const answer = await run({ kind: 'insert', table: 't', dialect, text: 'a,b\n1,x', include_create_table: true });
    expect(answer.error).toBeUndefined();
    expect(content(answer)).toMatch(/^CREATE TABLE/);
    expect(content(answer)).toContain('INSERT INTO');
    expect(answer.assumptions?.join(' ')).toMatch(/guessed/);
  });
  it('cuts the rows in batches, at most 1,000 for SQL Server', async () => {
    const rows = Array.from({ length: 2500 }, (_, i) => String(i)).join('\n');
    const cwd = tempFolder();
    const save = (dialect: string, batch_size: number) => call('data_to_sql', { kind: 'insert', dialect, batch_size, text: `a\n${rows}`, output_path: join(cwd, `${dialect}-${batch_size}.sql`) }, { cwd, approved: true });
    expect((await save('transactsql', 1000)).result).toMatchObject({ rows: 2500, statements: 3 });
    expect((await save('postgresql', 100)).result).toMatchObject({ statements: 25 });
    expect((await run({ kind: 'insert', batch_size: 1001, text: 'a\n1' })).error?.code).toBe('INVALID_INPUT');
  });
  it('picks, orders and renames columns', async () => {
    const answer = await run({ kind: 'insert', text: 'a,b,c\n1,2,3', columns: ['c', 'a'], rename: { c: 'z' } });
    expect(content(answer)).toBe('INSERT INTO "records" ("z", "a") VALUES\n  (3, 1);');
    expect((await run({ kind: 'insert', text: 'a\n1', columns: ['x'] })).error?.message).toMatch(/"x" is not in the data/);
    expect((await run({ kind: 'insert', text: 'a\n1', rename: { x: 'y' } })).error?.message).toMatch(/not in the data/);
  });
  it('keeps every cell as text with types text, and reads a delimiter and a missing header', async () => {
    expect(content(await run({ kind: 'insert', text: 'a;b\ntrue;007', delimiter: 'semicolon', types: 'text' }))).toContain("('true', '007')");
    expect(content(await run({ kind: 'insert', text: '1,2', has_header: false }))).toContain('("col_1", "col_2")');
  });
  it('notes rows that are too short or too long', async () => {
    const answer = await run({ kind: 'insert', text: 'a,b\n1\n1,2,3' });
    expect(answer.warnings?.join(' ')).toMatch(/shorter than the header/);
    expect(answer.warnings?.join(' ')).toMatch(/longer than the header/);
  });
  it('refuses duplicate columns and an empty input', async () => {
    expect((await run({ kind: 'insert', text: 'a,a\n1,2' })).error?.message).toMatch(/twice/);
    expect((await run({ kind: 'insert', text: ' ' })).error?.message).toMatch(/empty/);
  });
  it('joins a list of files into one script', async () => {
    const cwd = tempFolder();
    const [one, two] = ['one.csv', 'two.csv'].map((name) => join(cwd, name));
    writeFileSync(one, 'a\n1');
    writeFileSync(two, 'a\n2');
    const answer = await call('data_to_sql', { kind: 'insert', paths: [one, two], table: 't' }, { cwd });
    expect(content(answer)).toBe('INSERT INTO "t" ("a") VALUES\n  (1);\n\nINSERT INTO "t" ("a") VALUES\n  (2);');
    expect(answer.result).toMatchObject({ rows: 2, statements: 2, items: [{ item: one }, { item: two }] });
    const missing = await call('data_to_sql', { kind: 'insert', paths: [one, join(cwd, 'gone.csv')] }, { cwd });
    expect(missing.error?.message).toMatch(/gone\.csv/);
  });
  it('makes an IN clause', async () => {
    const answer = await run({ kind: 'in_list', column: 'users.id', text: '1, 2\n3' });
    expect(content(answer)).toBe('WHERE "users"."id" IN (1, 2, 3)');
    expect(answer.result).toEqual({ kind: 'in_list', dialect: 'standard', values: 3 });
  });
  it('quotes the values of an IN list, keeps a quoted comma, and takes NOT IN, unique and multiline', async () => {
    expect(content(await run({ kind: 'in_list', text: "'a, b',c,c", unique: true, not_in: true, dialect: 'mysql' }))).toBe("NOT IN ('a, b', 'c')");
    expect(content(await run({ kind: 'in_list', text: '1,2', multiline: true }))).toBe('IN (\n  1,\n  2\n)');
    expect(content(await run({ kind: 'in_list', text: '1,2', value_type: 'text' }))).toBe("IN ('1', '2')");
  });
  it('warns about NULL and long lists, and refuses text where a number is asked', async () => {
    expect((await run({ kind: 'in_list', text: '1,NULL', not_in: true })).warnings?.join(' ')).toMatch(/never match/);
    expect((await run({ kind: 'in_list', text: Array.from({ length: 1001 }, (_, i) => i).join(',') })).warnings?.join(' ')).toMatch(/1,000/);
    expect((await run({ kind: 'in_list', text: '1,a', value_type: 'number' })).error?.message).toMatch(/not a number/);
  });
  it('refuses the fields of the other kind, and a list for an IN clause', async () => {
    expect((await run({ kind: 'in_list', text: '1', table: 't' })).error?.message).toMatch(/only for kind insert/);
    expect((await run({ kind: 'insert', text: 'a\n1', not_in: true })).error?.message).toMatch(/only for kind in_list/);
    expect((await run({ kind: 'in_list', texts: ['1'] })).error?.message).toMatch(/only for kind insert/);
    expect((await run({ text: 'a\n1' })).error?.code).toBe('INVALID_INPUT');
  });
  it('saves the script to a new file', async () => {
    const cwd = tempFolder();
    const output_path = join(cwd, 'out.sql');
    const answer = await call('data_to_sql', { kind: 'insert', text: 'a\n1', output_path }, { cwd, approved: true });
    expect(answer.outputs).toEqual([output_path]);
    expect(readFileSync(output_path, 'utf8')).toBe('INSERT INTO "records" ("a") VALUES\n  (1);');
  });
});
