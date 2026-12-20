import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { card } from '../../src/lib/operation';
import { json } from '../../src/tools/json';
import { call, tempFolder } from './helpers';

const content = async (operation: string, args: object) => (await call(operation, args)).untrusted_content;
const message = async (operation: string, args: object) => (await call(operation, args)).error?.message;

describe('json', () => {
  it('runs every example of the list', async () => {
    for (const { name, example } of json.operations) expect(await call(name, example), name).not.toHaveProperty('error');
  });

  // Catalogue entries: json-formatter, json-minifier, json-sort-keys.
  it('formats without changing a value', async () => {
    expect(await content('format_json', { text: '{"b":12345678901234567890,"a":1.0}', indent: '2' })).toBe('{\n  "b": 12345678901234567890,\n  "a": 1.0\n}');
    expect(await content('format_json', { text: '{\n  "app": "x y",\n  "n": [1, 2.50]\n}', indent: 'none' })).toBe('{"app":"x y","n":[1,2.50]}');
    expect(await content('format_json', { text: '{"b":1,"a":{"d":1,"c":2}}', indent: 'none', sort_keys: 'asc', sort_depth: 'all' })).toBe('{"a":{"c":2,"d":1},"b":1}');
    expect(await content('format_json', { text: '{"b":1,"a":{"d":1,"c":2}}', indent: 'none', sort_keys: 'asc', sort_depth: 'top' })).toBe('{"a":{"d":1,"c":2},"b":1}');
    // Number-like keys and __proto__ stay where the order puts them.
    expect(await content('format_json', { text: '{"b":1,"10":2,"9":3,"__proto__":4}', indent: 'none', sort_keys: 'desc' })).toBe('{"b":1,"__proto__":4,"9":3,"10":2}');
    expect(await content('format_json', { text: '[1]', indent: 'tab', trailing_newline: true })).toBe('[\n\t1\n]\n');
  });
  it('stops on duplicate keys, wrong JSON and a depth without a sort', async () => {
    expect(await message('format_json', { text: '{"a":1,"a":2}', indent: '2' })).toMatch(/Duplicate key "a" at line 1, column 8/);
    expect(await message('format_json', { text: '{"a":1', indent: '2' })).toMatch(/line 1, column 7/);
    expect(await message('format_json', { text: '{}', indent: '2', sort_depth: 'top' })).toContain('sort_keys');
    expect(await message('format_json', { text: '{}', indent: 2 })).toContain('indent');
  });

  // json-validator
  it('finds the first error', async () => {
    expect(await call('validate_syntax', { text: '{"a":1,}' })).toMatchObject({ result: { valid: false, line: 1, column: 8 }, untrusted_content: { near: '{"a":1,}' } });
    expect((await call('validate_syntax', { text: '\uFEFF{\n  "a": x\n}' })).result).toEqual({ valid: false, line: 2, column: 8 });
    expect((await call('validate_syntax', { text: '' })).result).toMatchObject({ valid: false });
    // One long line: only the part around the error comes back.
    const long = `[${'1,'.repeat(30_000)}x]`;
    expect((await call('validate_syntax', { text: long })).result).toEqual({ valid: false, line: 1, column: 60_002 });
  });
  it('keeps the two options apart and reports duplicate keys', async () => {
    expect((await call('validate_syntax', { text: '[1,] // x', allow_comments: true })).result).toEqual({ valid: false, line: 1, column: 4 });
    expect((await call('validate_syntax', { text: '[1,] // x', allow_trailing_commas: true })).result).toMatchObject({ valid: false, column: 6 });
    const both = await call('validate_syntax', { text: '[1,] // x', allow_comments: true, allow_trailing_commas: true });
    expect(both).toMatchObject({ result: { valid: true, type: 'array' }, assumptions: [expect.stringContaining('comments and trailing commas'), expect.stringContaining('levels')] });
    expect(await call('validate_syntax', { text: '{"x":{"a":1,"a":2}}' })).toMatchObject({
      result: { valid: true, keys: 3, levels: 3, duplicate_keys: 1 },
      warnings: [expect.stringContaining('occur twice')],
      untrusted_content: { duplicate_keys: [{ path: '$.x.a', line: 1, column: 13 }] }
    });
  });

  // json-path
  it('queries with a path', async () => {
    const text = '{"books":[{"t":"A","p":25},{"t":"B","p":42}]}';
    expect(await call('query_path', { text, json_path: '$.books[?(@.p < 30)].t', indent: 'none' })).toMatchObject({ result: { count: 1 }, untrusted_content: '["A"]' });
    expect(await call('query_path', { text, json_path: '$.Books' })).toMatchObject({ result: { count: 0 }, untrusted_content: '[]', warnings: [expect.stringContaining('Nothing matched')] });
    // RFC 9535: != is true for a missing field, null exists, text is not a number, $..* leaves out the root.
    expect(await content('query_path', { text: '[{"a":1},{"b":null}]', json_path: '$[?(@.a != 1)]', indent: 'none' })).toBe('[{"b":null}]');
    expect(await content('query_path', { text: '[{"a":1},{"b":null}]', json_path: '$[?(@.b)]', indent: 'none' })).toBe('[{"b":null}]');
    expect(await content('query_path', { text: '[{"a":"1"}]', json_path: '$[?(@.a == 1)]', indent: 'none' })).toBe('[]');
    expect(await content('query_path', { text: '{"a":[1]}', json_path: '$..*', indent: 'none' })).toBe('[[1],1]');
    expect((await call('query_path', { text: '{"a-b":1}', json_path: '$.a-b' })).assumptions).toContainEqual(expect.stringContaining('part of the name'));
    expect(await call('query_path', { text: '{"2":"b","1":"a"}', json_path: '$.*', indent: 'none' })).toMatchObject({ untrusted_content: '["a","b"]', assumptions: [expect.any(String), expect.stringContaining('ascending order')] });
  });
  it('refuses what it cannot query', async () => {
    for (const json_path of ['$.length()', '$[(@.length-1)]', '$[?(length(@.a) > 1)]', '$.a[', '$.a b']) {
      expect((await call('query_path', { text: '{"a":[1]}', json_path })).error, json_path).toMatchObject({ code: 'INVALID_INPUT' });
    }
    expect(await message('query_path', { text: '[9007199254740993]', json_path: '$[0]' })).toContain('9007199254740993');
    expect(await message('query_path', { text: '{"a":1,"a":2}', json_path: '$.a' })).toContain('Duplicate key');
  });

  // json-flatten, json-unflatten
  it('flattens and unflattens', async () => {
    expect(await content('flatten_json', { text: '{"a":{"b":[1,2]}}', indent: 'none' })).toBe('{"a.b.0":1,"a.b.1":2}');
    expect(await content('unflatten_json', { text: '{"a.b.0":1,"a.b.1":2}', indent: 'none' })).toBe('{"a":{"b":[1,2]}}');
    expect(await content('flatten_json', { text: '{"a.b":{"c":12345678901234567890}}', key_separator: '/', indent: 'none' })).toBe('{"a.b/c":12345678901234567890}');
    expect((await call('unflatten_json', { text: '{"a.0":1}' })).assumptions).toEqual([expect.stringContaining('"a"')]);
    expect((await call('unflatten_json', { text: '{"ca.2024":1}' })).warnings).toEqual([expect.stringContaining('an object and not a list')]);
  });
  it('refuses keys that would lose data', async () => {
    expect(await message('flatten_json', { text: '{"a.b":1,"a":{"b":2}}' })).toContain('Choose another separator');
    expect(await message('flatten_json', { text: '5' })).toMatch(/object or an array/);
    expect(await message('unflatten_json', { text: '[1]' })).toMatch(/Only an object/);
    expect(await message('unflatten_json', { text: '{"a":2,"a.b":1}' })).toMatch(/also as the parent/);
    expect(await message('unflatten_json', { text: '{"a.b":1,"a":2}' })).toMatch(/also as the parent/);
    expect(await message('unflatten_json', { text: '{"a.0":1,"a.999999999":2}' })).toMatch(/gap/);
    expect(await message('flatten_json', { text: '{}', key_separator: '' })).toContain('key_separator');
  });

  // json-escape, json-unescape
  it('escapes and unescapes', async () => {
    const plain = 'She said "hi"\n\tBye';
    const escaped = 'She said \\"hi\\"\\n\\tBye';
    expect(await content('escape_string', { text: plain })).toBe(escaped);
    expect(await content('unescape_string', { text: escaped })).toBe(plain);
    expect(await content('escape_string', { text: 'é"', wrap_quotes: true })).toBe('"é\\""');
    expect(await content('escape_string', { text: '   ' })).toBe('   ');
    expect((await call('escape_string', { text: 'a\n' }))).toMatchObject({ untrusted_content: 'a\\n', assumptions: [expect.stringContaining('escaped too')] });
    expect(await call('unescape_string', { text: '"a\\u00e9"\n' })).toMatchObject({ untrusted_content: 'aé', assumptions: [expect.stringContaining('line break'), expect.stringContaining('quotes')] });
    expect(await message('unescape_string', { text: '\\ud800' })).toContain('surrogate');
    expect(await message('unescape_string', { text: 'a"b' })).toContain('Invalid');
  });

  // json-to-typescript
  it('writes types that compile', async () => {
    const { untrusted_content, assumptions } = await call('infer_typescript', { text: '{"id":1,"name":"Ada","tags":["dev"]}', root_name: 'User' });
    expect(untrusted_content).toBe('export interface User {\n  id: number;\n  name: string;\n  tags: string[];\n}');
    expect(assumptions).toEqual([expect.stringContaining('this one sample')]);
    const nested = await content('infer_typescript', { text: '{"a":null,"list":[{"x":1},{"x":"y","z":true}]}', declaration_style: 'type', optional_nullables: true });
    expect(nested).toContain('export type Root = {');
    expect(nested).toContain('a?: null;');
    const folder = tempFolder();
    writeFileSync(join(folder, 'types.ts'), `${untrusted_content}\n${nested}\nexport const user: User = { id: 1, name: "Ada", tags: [] };\nexport const root: Root = { list: [{ x: "y" }] };\n`);
    execFileSync(process.execPath, [join(process.cwd(), 'node_modules/typescript/bin/tsc'), '--noEmit', '--strict', '--ignoreConfig', join(folder, 'types.ts')]);
    expect(await message('infer_typescript', { text: '{}', root_name: 'Ma société' })).toContain('cannot be the name');
    expect(await message('infer_typescript', { text: '{"a":1,"a":2}' })).toContain('Duplicate key');
  });

  // json-diff
  it('compares two documents', async () => {
    const answer = await call('compare_json', { text: '{"a":1,"b":[1,2]}', text_b: '{"b":[1,3],"c":true,"a":1}' });
    expect(answer.result).toEqual({ identical: false, differences: 2, added: 1, removed: 0, changed: 1 });
    expect(answer.untrusted_content).toEqual({ differences: [{ path: '$.b[1]', change: 'changed', old: 2, new: 3 }, { path: '$.c', change: 'added', new: true }] });
    expect(answer.assumptions).toContainEqual(expect.stringContaining('position by position'));
    expect((await call('compare_json', { text: '[2,1]', text_b: '[1,2]', ignore_array_order: true }))).toMatchObject({ result: { identical: true }, assumptions: [expect.any(String), expect.stringContaining('sorted')] });
    expect((await call('compare_json', { text: '[0]', text_b: '[-0]' })).result).toMatchObject({ identical: true });
    expect(await content('compare_json', { text: '{}', text_b: '{"toString":1}' })).toEqual({ differences: [{ path: '$.toString', change: 'added', new: 1 }] });
    expect(await content('compare_json', { text: '[1]', text_b: '["1"]' })).toEqual({ differences: [{ path: '$[0]', change: 'type_changed', old: 1, new: '1' }] });
  });
  it('says which document is wrong', async () => {
    expect(await message('compare_json', { text: '{"a":1}', text_b: '{"a":9007199254740993}' })).toMatch(/^The second document: .*9007199254740993/);
    expect(await message('compare_json', { text: '{', text_b: '{}' })).toMatch(/^The first document: /);
    expect(await message('compare_json', { text: '{}' })).toContain('text_b');
  });

  // json-schema
  it('checks data with a schema', async () => {
    const schema = '{"type":"object","properties":{"age":{"type":"integer"}}}';
    expect(await call('validate_schema', { text: '{"age":"x"}', text_b: schema, draft: '2020-12' })).toMatchObject({
      result: { valid: false, errors: 1, draft: '2020-12' },
      untrusted_content: { errors: [{ path: '/age', keyword: 'type' }] }
    });
    expect((await call('validate_schema', { text: '{"age":3}', text_b: schema, draft: 'draft-07' })).result).toEqual({ valid: true, errors: 0, draft: 'draft-07' });
    expect(await content('validate_schema', { text: '3', text_b: schema, draft: 'draft-07' })).toMatchObject({ errors: [{ path: '(top level)' }] });
    const stated = '{"$schema":"http://json-schema.org/draft-07/schema#","format":"email"}';
    expect(await call('validate_schema', { text: '"x"', text_b: stated })).toMatchObject({ result: { valid: false, draft: 'draft-07' }, assumptions: [expect.stringContaining('Formats')] });
    expect(await message('validate_schema', { text: '"x"', text_b: stated, draft: '2020-12' })).toContain('contradicts');
  });
  it('never says valid when the schema was not fully applied', async () => {
    expect((await call('validate_schema', { text: '1', text_b: '{}' })).error).toMatchObject({ message: expect.stringContaining('which draft'), fix: expect.stringContaining('2020-12') });
    for (const text_b of ['{"pattern":"("}', '{"typ":"object"}', '{"$ref":"https://example.org/a.json"}', '[]', '{"type":"object","type":"array"}']) {
      expect((await call('validate_schema', { text: '{}', text_b, draft: '2020-12' })).error, text_b).toBeDefined();
    }
    expect(await message('validate_schema', { text: '{', text_b: '{}', draft: '2020-12' })).toMatch(/^The data: /);
  });
  it('infers a schema that accepts its sample', async () => {
    const text = '[{"id":1,"tags":["a",2]},{"id":2,"more":{"x":null}}]';
    for (const draft of ['draft-07', '2020-12']) {
      const text_b = (await content('infer_schema', { text, draft })) as string;
      expect(text_b).not.toContain('additionalProperties');
      expect((await call('validate_schema', { text, text_b })).result).toEqual({ valid: true, errors: 0, draft });
      expect((await call('validate_schema', { text: '[{"id":"1"}]', text_b })).result).toMatchObject({ valid: false });
      expect((await call('validate_schema', { text: '[{"id":1,"tags":[true]}]', text_b })).result).toMatchObject({ valid: false });
    }
    expect(await message('infer_schema', { text: '{}' })).toContain('draft');
    expect(await message('infer_schema', { text: '{}', text_b: '{}', draft: '2020-12' })).toContain('unknown field "text_b"');
  });

  it('reads and writes files', async () => {
    const cwd = tempFolder();
    const [a, b, out] = ['a.json', 'b.json', 'out.json'].map((name) => join(cwd, name));
    writeFileSync(a, '\uFEFF{"é":1}', 'utf16le');
    writeFileSync(b, '{"é":2}');
    expect((await call('compare_json', { path: a, encoding: 'utf-16le', path_b: b }, { cwd })).untrusted_content).toEqual({ differences: [{ path: '$["é"]', change: 'changed', old: 1, new: 2 }] });
    expect((await call('format_json', { path: b, indent: '2', output_path: out }, { cwd })).error?.code).toBe('NEEDS_APPROVAL');
    const saved = await call('format_json', { path: b, indent: '2', output_path: out }, { cwd, approved: true });
    expect(saved).toEqual({ operation: 'format_json', outputs: [out] });
    expect(readFileSync(out, 'utf8')).toBe('{\n  "é": 2\n}');
    expect((await call('format_json', { path: b, indent: '2', output_path: out }, { cwd, approved: true })).error?.code).toBe('FILE_ERROR');
  });
});

describe('json, found in review', () => {
  it('shows in the card that an indent is a text', () => {
    for (const operation of json.operations.filter(({ fields }) => fields.indent)) expect(card(operation), operation.name).toContain(':"2"|"4"|"tab"|"none"');
  });
  it('shows in the card when a schema needs a draft', () => {
    expect(card(json.operations.find(({ name }) => name === 'validate_schema')!)).toContain('draft needed if the schema does not name one');
  });
  it('says how levels are counted', async () => {
    expect(await call('validate_syntax', { text: '{"a":1}' })).toMatchObject({ result: { levels: 2 }, assumptions: [expect.stringContaining('{"a":1} has 2')] });
  });
  it('says that one item more or less changes later positions, also in sorted lists', async () => {
    const answer = await call('compare_json', { text: '[1,2,3]', text_b: '[3,2]', ignore_array_order: true });
    expect(answer.result).toMatchObject({ differences: 3 });
    expect(answer.assumptions!.join()).toContain('one item more or less changes every later position');
  });
});

/** How many times JSON.parse was given exactly this text while the call ran. */
async function parsesOf(texts: string[], run: () => Promise<unknown>): Promise<number[]> {
  const parse = vi.spyOn(JSON, 'parse');
  try {
    await run();
    return texts.map((text) => parse.mock.calls.filter(([argument]) => argument === text).length);
  } finally {
    parse.mockRestore();
  }
}

describe('json, several at once', () => {
  const text = '{"books":[{"t":"A","p":25},{"t":"B","p":42}],"n":1}';

  it('queries several paths in one call, each with its own answer', async () => {
    const answer = await call('query_path', { text, json_paths: ['$.books[?(@.p < 30)].t', '$.n', '$.none', '$.a['] });
    expect(answer).toMatchObject({
      result: { paths: 4, with_matches: 2, failed: 1 },
      untrusted_content: {
        items: [
          { json_path: '$.books[?(@.p < 30)].t', count: 1, matches: ['A'] },
          { json_path: '$.n', count: 1, matches: [1] },
          { json_path: '$.none', count: 0, matches: [] },
          { json_path: '$.a[', failure: expect.any(String) }
        ]
      },
      warnings: [expect.stringContaining('"$.none"')]
    });
  });
  it('reads the document once for all the paths', async () => {
    const [times] = await parsesOf([text], () => call('query_path', { text, json_paths: ['$.n', '$.books', '$..t'] }));
    expect(times).toBe(1);
  });
  it('wants one of json_path and json_paths, and an indent only for one path', async () => {
    expect(await message('query_path', { text, json_path: '$.n', json_paths: ['$.n'] })).toContain('exactly one of json_path and json_paths');
    expect(await message('query_path', { text })).toContain('exactly one of json_path and json_paths');
    expect(await message('query_path', { text, json_paths: ['$.n'], indent: '4' })).toBe('indent is only for json_path');
    expect(await message('query_path', { text, json_paths: [] })).toContain('json_paths');
    expect(await message('query_path', { text: '{"a":1,"a":2}', json_paths: ['$.a'] })).toContain('Duplicate key');
  });

  const schema = '{"type":"object","properties":{"age":{"type":"integer"}}}';
  it('checks several texts against one schema, with one answer for each', async () => {
    const answer = await call('validate_schema', { texts: ['{"age":1}', '{"age":"x"}', '{', '{"age":2.5}'], text_b: schema, draft: '2020-12' });
    expect(answer.result).toEqual({ checked: 3, valid: 1, invalid: 2, could_not_check: 1, draft: '2020-12' });
    expect(answer.untrusted_content).toMatchObject({
      items: [
        { item: 'texts[0]', valid: true, errors: 0 },
        { item: 'texts[1]', valid: false, errors: 1, first_errors: [{ path: '/age', keyword: 'type' }] },
        { item: 'texts[2]', failure: expect.stringContaining('Data JSON error') },
        { item: 'texts[3]', valid: false }
      ]
    });
  });
  it('checks several files, and names the file that cannot be read', async () => {
    const cwd = tempFolder();
    const [good, bad, missing] = ['good.json', 'bad.json', 'missing.json'].map((name) => join(cwd, name));
    writeFileSync(good, '{"age":1}');
    writeFileSync(bad, '{"age":"x"}');
    const answer = await call('validate_schema', { paths: [good, bad, missing], text_b: schema, draft: '2020-12' }, { cwd });
    expect(answer.result).toEqual({ checked: 2, valid: 1, invalid: 1, could_not_check: 1, draft: '2020-12' });
    expect(answer.untrusted_content).toMatchObject({
      items: [{ item: good, valid: true }, { item: bad, valid: false }, { item: missing, failure: expect.stringContaining('no file') }]
    });
    const elsewhere = join(tempFolder(), 'x.json');
    writeFileSync(elsewhere, '{}');
    const outside = await call('validate_schema', { paths: [elsewhere], text_b: schema, draft: '2020-12' }, { cwd });
    expect(outside.error?.code).toBe('NEEDS_APPROVAL');
  });
  it('lists at most 20 errors of a document and says so', async () => {
    const answer = await call('validate_schema', { texts: [JSON.stringify(Array.from({ length: 30 }, () => 'x'))], text_b: '{"items":{"type":"integer"}}', draft: '2020-12' });
    expect(answer.untrusted_content).toMatchObject({ items: [{ errors: 30, first_errors: expect.any(Array) }] });
    expect((answer.untrusted_content as { items: Array<{ first_errors: unknown[] }> }).items[0].first_errors).toHaveLength(20);
    expect(answer.assumptions).toContainEqual(expect.stringContaining('first 20 errors'));
  });
  it('compiles the schema once and reads each document and the schema once', async () => {
    const texts = ['{"age":1}', '{"age":2}', '{"age":3}'];
    const [first, second, third, forSchema] = await parsesOf([...texts, schema], () => call('validate_schema', { texts, text_b: schema, draft: '2020-12' }));
    expect([first, second, third, forSchema]).toEqual([1, 1, 1, 1]);
  });
  it('reads the data and the schema once for one document', async () => {
    const data = '{"age":"x"}';
    expect(await parsesOf([data, schema], () => call('validate_schema', { text: data, text_b: schema, draft: '2020-12' }))).toEqual([1, 1]);
  });
  it('wants exactly one of text, path, texts and paths, and a draft', async () => {
    expect(await message('validate_schema', { text_b: schema, draft: '2020-12' })).toContain('exactly one of text, path, texts and paths');
    expect(await message('validate_schema', { text: '1', texts: ['1'], text_b: schema, draft: '2020-12' })).toContain('exactly one of text, path, texts and paths');
    expect(await message('validate_schema', { texts: ['1'], text_b: schema })).toContain('which draft');
    expect(await message('validate_schema', { texts: ['1'], encoding: 'utf-8', text_b: schema, draft: '2020-12' })).toContain('encoding is only for path and paths');
    expect(await message('validate_schema', { texts: ['1'], draft: '2020-12' })).toContain('exactly one of text_b and path_b');
    expect(await message('validate_schema', { texts: ['1'], text_b: '{', draft: '2020-12' })).toMatch(/^The schema: /);
  });
  it('writes a long answer to a file', async () => {
    const cwd = tempFolder();
    const out = join(cwd, 'checked.json');
    const texts = Array.from({ length: 100 }, (_, index) => JSON.stringify(index % 2 ? Array.from({ length: 25 }, () => 'x') : [index]));
    const arguments_ = { texts, text_b: '{"items":{"type":"integer"}}', draft: '2020-12' };
    expect((await call('validate_schema', arguments_)).error?.code).toBe('TOO_LARGE');
    const saved = await call('validate_schema', { ...arguments_, output_path: out }, { cwd, approved: true });
    expect(saved).toMatchObject({ result: { checked: 100, valid: 50, invalid: 50 }, outputs: [out] });
    expect(JSON.parse(readFileSync(out, 'utf8')).items).toHaveLength(100);
  });
});
