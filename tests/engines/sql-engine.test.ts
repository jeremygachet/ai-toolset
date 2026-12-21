import { describe, expect, it } from 'vitest';
import {
  csvToSql,
  formatSqlLiteral,
  formatSqlQuery,
  generateSqlInClause,
  generateSqlInsert,
  generateSqlInsertFromText,
  jsonToSqlInsert,
  minifySqlQuery,
  parameterizeSql,
  quoteSqlValue,
  quoteSqlIdentifier
} from '../../vendor/jellykit/engines/sql-engine';

describe('quoteSqlIdentifier', () => {
  it('quotes each dialect in its own way and doubles the closing mark', () => {
    expect(quoteSqlIdentifier('a"b')).toBe('"a""b"');
    expect(quoteSqlIdentifier('a`b', 'mysql')).toBe('`a``b`');
    expect(quoteSqlIdentifier('a]b', 'transactsql')).toBe('[a]]b]');
  });
});

describe('formatSqlLiteral', () => {
  it('writes null, numbers, booleans, text and objects', () => {
    expect(formatSqlLiteral(null)).toBe('NULL');
    expect(formatSqlLiteral(undefined)).toBe('NULL');
    expect(formatSqlLiteral(12.5)).toBe('12.5');
    expect(formatSqlLiteral("O'Neil")).toBe("'O''Neil'");
    expect(formatSqlLiteral({ a: "x'y" })).toBe(`'{"a":"x''y"}'`);
  });
  it('writes booleans as 1 and 0 where the dialect has no boolean', () => {
    expect(formatSqlLiteral(true)).toBe('TRUE');
    expect(formatSqlLiteral(false, 'postgresql')).toBe('FALSE');
    expect(formatSqlLiteral(true, 'sqlite')).toBe('1');
    expect(formatSqlLiteral(false, 'transactsql')).toBe('0');
  });
});

describe('generateSqlInsert', () => {
  it('makes one INSERT for each batch and a CREATE TABLE when asked', () => {
    const sql = generateSqlInsert('t', ['id', 'name'], [[1, 'a'], [2, null], [3, 'c']], { dialect: 'postgresql', batchSize: 2, includeCreateTable: true });
    expect(sql).toBe(
      [
        'CREATE TABLE "t" (\n  "id" INTEGER,\n  "name" TEXT\n);',
        'INSERT INTO "t" ("id", "name") VALUES\n  (1, \'a\'),\n  (2, NULL);',
        'INSERT INTO "t" ("id", "name") VALUES\n  (3, \'c\');'
      ].join('\n\n')
    );
  });
  it('picks column types by dialect', () => {
    const sql = generateSqlInsert('t', ['f', 'b', 's'], [[1.5, true, 'x']], { dialect: 'transactsql', includeCreateTable: true });
    expect(sql).toContain('[f] FLOAT');
    expect(sql).toContain('[b] BIT');
    expect(sql).toContain('[s] NVARCHAR(MAX)');
  });
  it('fails without columns or rows', () => {
    expect(() => generateSqlInsert('t', [], [[1]])).toThrow(/column/);
    expect(() => generateSqlInsert('t', ['a'], [])).toThrow(/data row/);
  });
});

describe('jsonToSqlInsert', () => {
  it('takes the columns of all objects, and NULL where a key is missing', () => {
    expect(jsonToSqlInsert('[{"a":1},{"b":"x"}]', { tableName: 'T' })).toBe('INSERT INTO "T" ("a", "b") VALUES\n  (1, NULL),\n  (NULL, \'x\');');
  });
  it('accepts one object, and refuses other input', () => {
    expect(jsonToSqlInsert('{"a":1}')).toContain('INSERT INTO "records"');
    expect(() => jsonToSqlInsert('[1]')).toThrow(/array of objects/);
    expect(() => jsonToSqlInsert('[]')).toThrow(/empty/);
    expect(() => jsonToSqlInsert('{')).toThrow(/Invalid JSON/);
  });
});

describe('csvToSql', () => {
  it('reads types from the cells', () => {
    expect(csvToSql('id,ok,note\n1,true,hi\n2,,"a,b"', { tableName: 'T', dialect: 'standard' })).toBe(
      'INSERT INTO "T" ("id", "ok", "note") VALUES\n  (1, TRUE, \'hi\'),\n  (2, NULL, \'a,b\');'
    );
  });
  it('names the columns without a header, and fails on a header alone', () => {
    expect(csvToSql('1,2', { hasHeader: false })).toContain('("col_1", "col_2")');
    expect(() => csvToSql('a,b')).toThrow(/no data rows/);
    expect(() => csvToSql(' ')).toThrow(/empty/);
  });
});

describe('generateSqlInsertFromText', () => {
  it('tells JSON from CSV by the first character', () => {
    expect(generateSqlInsertFromText('{"a":1}')).toContain('("a")');
    expect(generateSqlInsertFromText('a\n1')).toContain('("a")');
    expect(() => generateSqlInsertFromText('')).toThrow(/empty/);
  });
});

describe('formatSqlQuery', () => {
  it('puts the clauses on their own lines with upper case keywords', async () => {
    expect(await formatSqlQuery('select a,b from t where a=1')).toBe('SELECT\n  a,\n  b\nFROM\n  t\nWHERE\n  a = 1');
  });
  it('keeps the case when asked, and uses the language', async () => {
    expect(await formatSqlQuery('select 1', { keywordCase: 'lower' })).toBe('select\n  1');
    expect(await formatSqlQuery('select [a] from t', { language: 'transactsql' })).toContain('[a]');
  });
  it('fails on empty input', async () => {
    await expect(formatSqlQuery(' ')).rejects.toThrow(/empty/);
  });
});

describe('minifySqlQuery', () => {
  it('removes comments and extra white space', () => {
    expect(minifySqlQuery('SELECT a , b -- note\nFROM /* x */ t\nWHERE a = 1;')).toBe('SELECT a,b FROM t WHERE a = 1;');
  });
  it('keeps what is inside quotes, brackets and dollar quotes', () => {
    expect(minifySqlQuery("select  'a  --b', \"c  d\", [e  f] from t", { dialect: 'transactsql' })).toBe("select 'a  --b',\"c  d\",[e  f] from t");
    expect(minifySqlQuery('select  $q$x  y$q$ from t', { dialect: 'postgresql' })).toBe('select $q$x  y$q$ from t');
  });
  it('does not join two minus signs or two words', () => {
    expect(minifySqlQuery('select - -1')).toBe('select - -1');
    expect(minifySqlQuery('a\n\nb')).toBe('a b');
  });
  it('fails on empty input', () => {
    expect(() => minifySqlQuery('')).toThrow(/empty/);
  });
});

describe('generateSqlInClause', () => {
  it('writes numbers bare and text in quotes', () => {
    expect(generateSqlInClause('1, 2\n3')).toBe('IN (1, 2, 3)');
    expect(generateSqlInClause("a, 'b', O'c", { column: 'x' })).toBe(`WHERE "x" IN ('a', 'b', 'O''c')`);
  });
  it('removes duplicates, writes NOT IN and one value on each line', () => {
    expect(generateSqlInClause('1,1,2', { deduplicate: true, notIn: true, multiline: true })).toBe('NOT IN (\n  1,\n  2\n)');
  });
  it('can force text', () => {
    expect(generateSqlInClause('1,2', { valueType: 'string' })).toBe("IN ('1', '2')");
  });
  it('fails without values', () => {
    expect(() => generateSqlInClause(' ')).toThrow(/at least one value/);
    expect(() => generateSqlInClause(',,')).toThrow(/No non-empty/);
  });
});

// The bugs of the old SQL functions, each written to fail before its fix (the report of the SQL design lists them).
describe('engine bugs: literals', () => {
  it('doubles the backslash for MySQL, which reads it as an escape', () => {
    expect(formatSqlLiteral("a\\b'c", 'mysql')).toBe("'a\\\\b''c'");
    expect(formatSqlLiteral("a\\b'c", 'postgresql')).toBe("'a\\b''c'");
  });
  it('writes a date as plain text, and a bigint as a number', () => {
    expect(formatSqlLiteral(new Date(0), 'postgresql')).toBe("'1970-01-01T00:00:00.000Z'");
    expect(formatSqlLiteral(10n)).toBe('10');
  });
  it('refuses NUL, NaN and Infinity instead of changing them', () => {
    expect(() => formatSqlLiteral('a\0b', 'postgresql')).toThrow(/NUL/);
    expect(() => formatSqlLiteral('a\0b', 'transactsql')).toThrow(/NUL/);
    expect(() => formatSqlLiteral(Number.NaN)).toThrow(/finite/);
    expect(() => formatSqlLiteral(Infinity)).toThrow(/finite/);
  });
  it('writes SQL Server text with other than ASCII characters as N text, so that no character is lost', () => {
    expect(formatSqlLiteral('café', 'transactsql')).toBe("N'café'");
    expect(formatSqlLiteral('cafe', 'transactsql')).toBe("'cafe'");
    expect(formatSqlLiteral('café', 'postgresql')).toBe("'café'");
  });
});

describe('engine bugs: identifiers', () => {
  it('splits schema.table into two names when asked', () => {
    expect(quoteSqlIdentifier('public.users', 'postgresql', { splitDots: true })).toBe('"public"."users"');
    expect(quoteSqlIdentifier('my db.order', 'mysql', { splitDots: true })).toBe('`my db`.`order`');
    expect(quoteSqlIdentifier('a.b', 'transactsql', { splitDots: true })).toBe('[a].[b]');
    expect(quoteSqlIdentifier('public.users', 'postgresql')).toBe('"public.users"');
  });
  it('refuses an empty name, a NUL and a name that is too long, instead of making one up', () => {
    expect(() => quoteSqlIdentifier('', 'postgresql')).toThrow(/empty/);
    expect(() => quoteSqlIdentifier('a..b', 'postgresql', { splitDots: true })).toThrow(/empty/);
    expect(() => quoteSqlIdentifier('a\0', 'postgresql')).toThrow(/NUL/);
    expect(() => quoteSqlIdentifier('x'.repeat(64), 'postgresql')).toThrow(/63/);
    expect(() => quoteSqlIdentifier('x'.repeat(65), 'mysql')).toThrow(/64/);
    expect(() => quoteSqlIdentifier('x'.repeat(129), 'transactsql')).toThrow(/128/);
    expect(quoteSqlIdentifier('x'.repeat(63), 'postgresql')).toHaveLength(65);
  });
});

describe('engine bugs: INSERT', () => {
  const rows = (count: number) => Array.from({ length: count }, (_, i) => [i]);
  const statements = (sql: string) => sql.split(/\n\n/).length;
  it('puts at most 1,000 rows in one VALUES for SQL Server, whatever the batch size', () => {
    expect(statements(generateSqlInsert('t', ['a'], rows(1001), { dialect: 'transactsql', batchSize: 5000 }))).toBe(2);
    expect(statements(generateSqlInsert('t', ['a'], rows(1001), { dialect: 'postgresql', batchSize: 5000 }))).toBe(1);
  });
  it('refuses two columns with the same name', () => {
    expect(() => generateSqlInsert('t', ['a', 'a'], [[1, 2]])).toThrow(/twice/);
  });
  it('uses BIGINT for whole numbers beyond 2^31', () => {
    const sql = generateSqlInsert('t', ['a', 'b'], [[1, 1], [2, 2 ** 31]], { includeCreateTable: true, dialect: 'postgresql' });
    expect(sql).toContain('"a" INTEGER');
    expect(sql).toContain('"b" BIGINT');
  });
  it('splits the schema from the table name', () => {
    expect(generateSqlInsert('public.users', ['a'], [[1]], { dialect: 'postgresql' })).toContain('INSERT INTO "public"."users"');
  });
  it('refuses a JSON number that a JavaScript number cannot hold, and keeps no digit', () => {
    expect(() => jsonToSqlInsert('[{"a":12345678901234567890}]')).toThrow(/12345678901234567890/);
    expect(jsonToSqlInsert('[{"a":"12345678901234567890"}]')).toContain("'12345678901234567890'");
  });
  it('says when a CSV row is short or long, and refuses two columns with one name', () => {
    const notes: string[] = [];
    expect(csvToSql('a,b\n1\n1,2,3', { notes })).toContain('"col_3"');
    expect(notes.join(' ')).toMatch(/shorter/);
    expect(notes.join(' ')).toMatch(/longer/);
    expect(() => csvToSql('a,a\n1,2')).toThrow(/twice/);
  });
  it('keeps true, false, null and empty cells as text when asked, and numbers beyond 15 digits as text', () => {
    expect(csvToSql('a,b\ntrue,\nnull,x', { types: 'text' })).toContain("('true', ''),\n  ('null', 'x')");
    expect(csvToSql('a\n0.12345678901234567890')).toContain("'0.12345678901234567890'");
    expect(csvToSql('a\n007')).toContain("'007'");
  });
});

describe('engine bugs: IN list', () => {
  it('quotes or refuses the column, so that it cannot hold SQL', () => {
    expect(generateSqlInClause('1', { column: 'id; DROP TABLE x' })).toBe('WHERE "id; DROP TABLE x" IN (1)');
    expect(generateSqlInClause('1', { column: 'u.id', dialect: 'mysql' })).toBe('WHERE `u`.`id` IN (1)');
  });
  it('keeps a quoted value with a comma as one value', () => {
    expect(generateSqlInClause("'a, b',c")).toBe("IN ('a, b', 'c')");
  });
  it('writes NULL as NULL, and says what NOT IN with NULL does', () => {
    const notes: string[] = [];
    expect(generateSqlInClause('1,NULL', { notIn: true, notes })).toBe('NOT IN (1, NULL)');
    expect(notes.join(' ')).toMatch(/never match/);
    expect(generateSqlInClause("'NULL'")).toBe("IN ('NULL')");
  });
  it('says that numbers become text when the list mixes numbers and text, and that Oracle stops at 1,000 items', () => {
    const notes: string[] = [];
    expect(generateSqlInClause('1,b', { notes })).toBe("IN ('1', 'b')");
    expect(notes.join(' ')).toMatch(/text/);
    const more: string[] = [];
    generateSqlInClause(Array.from({ length: 1001 }, (_, i) => i).join(','), { notes: more });
    expect(more.join(' ')).toMatch(/1,000/);
  });
  it('doubles the backslash for MySQL', () => {
    expect(generateSqlInClause("a\\b", { dialect: 'mysql' })).toBe("IN ('a\\\\b')");
  });
});

describe('engine bugs: compact text', () => {
  it('does not put a space inside E, N, X and B strings', () => {
    expect(minifySqlQuery("SELECT E'it''s' , N'x' , X'ff', B'01'")).toBe("SELECT E'it''s',N'x',X'ff',B'01'");
  });
  it('keeps MySQL conditional comments and optimizer hints', () => {
    expect(minifySqlQuery('SELECT /*+ NO_RANGE_OPTIMIZATION(t) */ /*! STRAIGHT_JOIN */ a  FROM t /* x */', { dialect: 'mysql' })).toBe('SELECT /*+ NO_RANGE_OPTIMIZATION(t) */ /*! STRAIGHT_JOIN */ a FROM t');
  });
  it('keeps an escaped bracket in a name, and a PostgreSQL nested comment as one comment', () => {
    expect(minifySqlQuery('SELECT [a]]b] FROM t', { dialect: 'transactsql' })).toBe('SELECT [a]]b] FROM t');
    expect(minifySqlQuery('SELECT a /* x /* y */ z */ FROM t', { dialect: 'postgresql' })).toBe('SELECT a FROM t');
  });
  it('refuses a string, a name or a comment that is not closed', () => {
    expect(() => minifySqlQuery("SELECT 'abc")).toThrow(/not closed/);
    expect(() => minifySqlQuery('SELECT a /* x')).toThrow(/not closed/);
  });
  it('knows that a--b is a comment in PostgreSQL and not in MySQL', () => {
    expect(minifySqlQuery('SELECT 1--2\n+ 3', { dialect: 'postgresql' })).toBe('SELECT 1 + 3');
    expect(minifySqlQuery('SELECT 1--2\n+ 3', { dialect: 'mysql' })).toBe('SELECT 1--2 + 3');
  });
});

describe('engine bugs: format', () => {
  it('accepts parameters of every style in every dialect, and does not change them', async () => {
    for (const language of ['sql', 'mysql', 'postgresql', 'sqlite', 'transactsql'] as const) {
      const sql = await formatSqlQuery('select a from t where b = ? and c = :x and d = @y and e = $1', { language });
      expect(sql, language).toMatch(/c = :x/);
      expect(sql, language).toMatch(/d = @y/);
    }
  });
  it('keeps N, E and X prefixes against the string in PostgreSQL', async () => {
    expect(await formatSqlQuery("select N'b', E'c'", { language: 'postgresql' })).toMatch(/N'b'/);
  });
  it('gives the first line of a parse error, with its line and column', async () => {
    let message = '';
    try {
      await formatSqlQuery("select 'abc", { language: 'postgresql' });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).not.toContain('\n');
    expect(message).toMatch(/line 1 column 8/);
  });
});

describe('parameterizeSql', () => {
  it('moves strings and numbers out, and decodes what the database would read', () => {
    expect(parameterizeSql("SELECT id FROM users WHERE name = 'O''Brien' AND age > 18 LIMIT 10", { dialect: 'postgresql' })).toMatchObject({
      sql: 'SELECT id FROM users WHERE name = $1 AND age > $2 LIMIT 10',
      values: ["O'Brien", 18],
      kept: ['10']
    });
  });
  it('knows a sign from a subtraction', () => {
    expect(parameterizeSql('SELECT a - 1, b FROM t WHERE c = 2 - 1 AND d = -5 AND e IN (1, -2)', { dialect: 'postgresql' })).toMatchObject({
      sql: 'SELECT a - $1, b FROM t WHERE c = $2 - $3 AND d = $4 AND e IN ($5, $6)',
      values: [1, 2, 1, -5, 1, -2]
    });
  });
  it('decodes backslash escapes with the real table, in MySQL strings and E strings', () => {
    expect(parameterizeSql("SELECT * FROM t WHERE a = 'it\\'s\\n' AND b = 'x\\\\y\\%'", { dialect: 'mysql' }).values).toEqual(["it's\n", 'x\\y\\%']);
    expect(parameterizeSql("SELECT * FROM t WHERE c = E'a\\nb\\t\\x41\\u00e9' AND d = 'a\\nb'", { dialect: 'postgresql' }).values).toEqual(['a\nb\tAé', 'a\\nb']);
  });
  it('leaves in the text what shapes the query: limits, type sizes, positions, ESCAPE, typed values and all DDL', () => {
    const kept = (sql: string, dialect: 'postgresql' | 'mysql' | 'transactsql' = 'postgresql') => parameterizeSql(sql, { dialect });
    expect(kept('SELECT a FROM t WHERE b = 5 ORDER BY 1 LIMIT 3 OFFSET 6').sql).toBe('SELECT a FROM t WHERE b = $1 ORDER BY 1 LIMIT 3 OFFSET 6');
    expect(kept('SELECT a FROM t WHERE b = 5 LIMIT 3, 6', 'mysql').sql).toBe('SELECT a FROM t WHERE b = ? LIMIT 3, 6');
    expect(kept("SELECT TOP 5 a FROM t WHERE b = 'x'", 'transactsql').sql).toBe('SELECT TOP 5 a FROM t WHERE b = @p1');
    expect(kept('SELECT CAST(a AS DECIMAL(10, 2)) FROM t WHERE b = 7').sql).toBe('SELECT CAST(a AS DECIMAL(10, 2)) FROM t WHERE b = $1');
    expect(kept("SELECT a FROM t WHERE b LIKE '%x' ESCAPE '!' AND c > DATE '2020-01-01'").sql).toBe("SELECT a FROM t WHERE b LIKE $1 ESCAPE '!' AND c > DATE '2020-01-01'");
    expect(kept("CREATE TABLE t (a VARCHAR(10) DEFAULT 'x')")).toMatchObject({ sql: "CREATE TABLE t (a VARCHAR(10) DEFAULT 'x')", values: [], kept: ['10', "'x'"] });
    expect(kept('SELECT 1 FROM t WHERE EXISTS (SELECT 1 FROM u WHERE u.a = 2)').sql).toBe('SELECT 1 FROM t WHERE EXISTS (SELECT 1 FROM u WHERE u.a = $1)');
  });
  it('moves the limits too when asked, and puts TOP in brackets', () => {
    expect(parameterizeSql('SELECT a FROM t WHERE b = 1 LIMIT 10', { dialect: 'mysql', keep: ['types', 'order_by'] }).sql).toBe('SELECT a FROM t WHERE b = ? LIMIT ?');
    expect(parameterizeSql('SELECT TOP 5 a FROM t', { dialect: 'transactsql', keep: [] }).sql).toBe('SELECT TOP (@p1) a FROM t');
    expect(parameterizeSql('SELECT TOP 5 a FROM t WHERE b = 1', { dialect: 'transactsql', keep: ['types'] }).sql).toBe('SELECT TOP (@p1) a FROM t WHERE b = @p2');
    expect(parameterizeSql('SELECT TOP 5 a FROM t WHERE b = 1', { dialect: 'transactsql' }).sql).toBe('SELECT TOP 5 a FROM t WHERE b = @p1');
  });
  it('writes the style of each dialect, or the style that is asked for', () => {
    const sql = "SELECT a FROM t WHERE b = 'x' AND c = 2";
    expect(parameterizeSql(sql, { dialect: 'postgresql' }).sql).toBe('SELECT a FROM t WHERE b = $1 AND c = $2');
    expect(parameterizeSql(sql, { dialect: 'mysql' }).sql).toBe('SELECT a FROM t WHERE b = ? AND c = ?');
    expect(parameterizeSql(sql, { dialect: 'sqlite' }).sql).toBe('SELECT a FROM t WHERE b = ? AND c = ?');
    expect(parameterizeSql(sql, { dialect: 'transactsql' }).sql).toBe('SELECT a FROM t WHERE b = @p1 AND c = @p2');
    expect(parameterizeSql(sql, { dialect: 'sqlite', style: 'numbered' }).sql).toBe('SELECT a FROM t WHERE b = ?1 AND c = ?2');
    expect(parameterizeSql(sql, { dialect: 'mysql', style: 'named' }).sql).toBe('SELECT a FROM t WHERE b = :p1 AND c = :p2');
    expect(() => parameterizeSql(sql, { dialect: 'mysql', style: 'numbered' })).toThrow(/no numbered/);
  });
  it('does not touch comments, and refuses text that has placeholders already or a string that is not closed', () => {
    expect(parameterizeSql("SELECT a FROM t WHERE b = 1 -- 'x' 2\n", { dialect: 'postgresql' }).sql).toBe("SELECT a FROM t WHERE b = $1 -- 'x' 2\n");
    expect(() => parameterizeSql('SELECT a FROM t WHERE b = ? AND c = 2')).toThrow(/placeholders/);
    expect(() => parameterizeSql("SELECT a FROM t WHERE b = 'x")).toThrow(/not closed/);
    // A variable of SQL Server is not a placeholder.
    expect(parameterizeSql('SELECT a FROM t WHERE b = @id AND c = 2', { dialect: 'transactsql' }).sql).toBe('SELECT a FROM t WHERE b = @id AND c = @p1');
  });
  it('gives a number of more than 15 digits as text, and warns that PostgreSQL may want a cast', () => {
    const answer = parameterizeSql('SELECT a FROM t WHERE b = 12345678901234567890 AND c = $$x$$ AND d + 1 > 2', { dialect: 'postgresql' });
    expect(answer.values).toEqual(['12345678901234567890', 1, 2]);
    expect(answer.notes.join(' ')).toMatch(/15 digits/);
    expect(answer.notes.join(' ')).toMatch(/cast/);
  });
});

describe('quoteSqlValue', () => {
  it('quotes text, numbers, booleans and null by dialect', () => {
    expect(quoteSqlValue("a\\b'c", 'mysql')).toBe("'a\\\\b''c'");
    expect(quoteSqlValue(true, 'transactsql')).toBe('1');
    expect(quoteSqlValue(null, 'sqlite')).toBe('NULL');
    expect(quoteSqlValue({ a: 1 }, 'postgresql')).toBe(`'{"a":1}'`);
    expect(quoteSqlValue('é', 'transactsql')).toBe("N'é'");
  });
  it('keeps a number given as text exact, and refuses what is not a number', () => {
    expect(quoteSqlValue('12345678901234567890.5', 'postgresql', 'number')).toBe('12345678901234567890.5');
    expect(() => quoteSqlValue('1; DROP TABLE x', 'postgresql', 'number')).toThrow(/not a number/);
    expect(quoteSqlValue(12, 'postgresql', 'text')).toBe("'12'");
  });
  it('reads booleans, dates and bytes', () => {
    expect(quoteSqlValue('TRUE', 'postgresql', 'boolean')).toBe('TRUE');
    expect(() => quoteSqlValue('yes', 'postgresql', 'boolean')).toThrow(/true or false/);
    expect(quoteSqlValue('2024-05-17T08:30:00Z', 'postgresql', 'timestamp')).toBe("'2024-05-17T08:30:00Z'");
    expect(() => quoteSqlValue('17/05/2024', 'postgresql', 'timestamp')).toThrow(/ISO 8601/);
    expect(quoteSqlValue('ff00', 'postgresql', 'bytes_hex')).toBe("'\\xff00'");
    expect(quoteSqlValue('ff00', 'mysql', 'bytes_hex')).toBe("X'ff00'");
    expect(quoteSqlValue('0xff00', 'transactsql', 'bytes_hex')).toBe('0xff00');
    expect(() => quoteSqlValue('fff', 'mysql', 'bytes_hex')).toThrow(/even/);
  });
});
