import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';

/**
 * Plain Node: the hook says every time a module of the SQL family or a package of it is asked for.
 * The tools run through perform(), the way a request does, one process for each group of calls.
 */
const script = (calls: Array<[string, object]>) => `
  import { registerHooks } from 'node:module';
  registerHooks({ resolve(name, context, next) {
    if (/sql-formatter|node-sql-parser|sql-engine|sql-check|sql-syntax/.test(name)) console.error('LOADS ' + name);
    try { return next(name, context); } catch (error) {
      // A bundler adds .ts to our own files, and .js to the build files of the parser package.
      return next(name + (name.startsWith('.') ? '.ts' : '.js'), context);
    }
  } });
  const { perform, parseRequest } = await import('./src/lib/execute.ts');
  for (const [operation, args] of ${JSON.stringify(calls)}) {
    const request = parseRequest(JSON.stringify({ operation, args }));
    await perform(request.operation, request.args, { cwd: process.cwd(), approved: false });
    console.error('DONE ' + operation);
  }
`;

async function loaded(calls: Array<[string, object]>): Promise<string[]> {
  const child = await promisify(execFile)(process.execPath, ['--input-type=module', '--eval', script(calls)], { cwd: process.cwd() });
  return [...child.stderr.matchAll(/^LOADS (.*)$/gm)].map(([, name]) => name);
}

describe('what the SQL tools load', () => {
  it('keeps sql-formatter out of quote_sql, parameterize_sql, data_to_sql and check_sql', async () => {
    const names = await loaded([
      ['quote_sql', { identifiers: ['a'], values: ['x'] }],
      ['parameterize_sql', { text: "select 1 from t where a = 'x'" }],
      ['data_to_sql', { kind: 'insert', text: 'a\n1' }],
      ['data_to_sql', { kind: 'in_list', text: '1,2' }],
      ['check_sql', { text: 'select * from t', dialect: 'postgresql', apply: 'all' }]
    ]);
    expect(names.some((name) => name.includes('sql-formatter'))).toBe(false);
    // The tools did load their own code, so that the hook is known to see it.
    expect(names.some((name) => name.includes('sql-engine'))).toBe(true);
    expect(names.some((name) => name.includes('sql-check'))).toBe(true);
  }, 60_000);
  it('loads sql-formatter for format_sql, and only for the expanded layout', async () => {
    expect((await loaded([['format_sql', { text: 'select 1', layout: 'compact' }]])).some((name) => name.includes('sql-formatter'))).toBe(false);
    expect((await loaded([['format_sql', { text: 'select 1' }]])).some((name) => name.includes('sql-formatter'))).toBe(true);
  }, 60_000);
  it.each(['postgresql', 'mysql', 'sqlite', 'transactsql'])('loads only the parser build of the dialect %s in check_sql', async (dialect) => {
    const names = await loaded([['check_sql', { text: 'select a from t where b = 1', dialect }]]);
    const parsers = names.filter((name) => name.startsWith('node-sql-parser'));
    expect(parsers).toEqual([`node-sql-parser/build/${dialect}`]);
    expect(names.some((name) => name.includes('sql-formatter'))).toBe(false);
  }, 60_000);
  it('reads the standard dialect with the PostgreSQL build only', async () => {
    const names = await loaded([['check_sql', { text: 'select a from t' }]]);
    expect(names.filter((name) => name.startsWith('node-sql-parser'))).toEqual(['node-sql-parser/build/postgresql']);
  }, 60_000);
});
