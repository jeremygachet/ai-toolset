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
  quoteSqlIdentifier
} from '../../vendor/jellykit/engines/sql-engine';

describe('quoteSqlIdentifier', () => {
  it('quotes each dialect in its own way and doubles the closing mark', () => {
    expect(quoteSqlIdentifier('a"b')).toBe('"a""b"');
    expect(quoteSqlIdentifier('a`b', 'mysql')).toBe('`a``b`');
    expect(quoteSqlIdentifier('a]b', 'sqlserver')).toBe('[a]]b]');
  });
  it('names an empty identifier column', () => {
    expect(quoteSqlIdentifier('  ')).toBe('"column"');
  });
});

describe('formatSqlLiteral', () => {
  it('writes null, numbers, booleans, text and objects', () => {
    expect(formatSqlLiteral(null)).toBe('NULL');
    expect(formatSqlLiteral(undefined)).toBe('NULL');
    expect(formatSqlLiteral(12.5)).toBe('12.5');
    expect(formatSqlLiteral(Infinity)).toBe('NULL');
    expect(formatSqlLiteral("O'Neil")).toBe("'O''Neil'");
    expect(formatSqlLiteral({ a: "x'y" })).toBe(`'{"a":"x''y"}'`);
  });
  it('writes booleans as 1 and 0 where the dialect has no boolean', () => {
    expect(formatSqlLiteral(true)).toBe('TRUE');
    expect(formatSqlLiteral(false, 'postgresql')).toBe('FALSE');
    expect(formatSqlLiteral(true, 'sqlite')).toBe('1');
    expect(formatSqlLiteral(false, 'sqlserver')).toBe('0');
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
    const sql = generateSqlInsert('t', ['f', 'b', 's'], [[1.5, true, 'x']], { dialect: 'sqlserver', includeCreateTable: true });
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
  it('puts the clauses on their own lines with upper case keywords', () => {
    expect(formatSqlQuery('select a,b from t where a=1')).toBe('SELECT\n  a,\n  b\nFROM\n  t\nWHERE\n  a = 1');
  });
  it('keeps the case when asked, and uses the language', () => {
    expect(formatSqlQuery('select 1', { keywordCase: 'lower' })).toBe('select\n  1');
    expect(formatSqlQuery('select [a] from t', { language: 'transactsql' })).toContain('[a]');
  });
  it('fails on empty input', () => {
    expect(() => formatSqlQuery(' ')).toThrow(/empty/);
  });
});

describe('minifySqlQuery', () => {
  it('removes comments and extra white space', () => {
    expect(minifySqlQuery('SELECT a , b -- note\nFROM /* x */ t\nWHERE a = 1;')).toBe('SELECT a,b FROM t WHERE a = 1;');
  });
  it('keeps what is inside quotes, brackets and dollar quotes', () => {
    expect(minifySqlQuery("select  'a  --b', \"c  d\", [e  f], $q$x  y$q$ from t")).toBe("select 'a  --b',\"c  d\",[e  f],$q$x  y$q$ from t");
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
    expect(generateSqlInClause("a, 'b', O'c", { column: 'x' })).toBe("WHERE x IN ('a', 'b', 'O''c')");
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
