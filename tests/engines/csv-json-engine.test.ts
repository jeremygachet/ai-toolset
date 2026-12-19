import { describe, expect, it, vi } from 'vitest';
import * as engine from '../../vendor/jellykit/engines/csv-json-engine';

/** The time limit of every stoppable run, in order. */
const timeLimits = vi.hoisted(() => [] as unknown[]);
vi.mock('node:vm', async (load) => {
  const vm = await load<typeof import('node:vm')>();
  class Script extends vm.Script {
    runInContext(...args: Parameters<InstanceType<typeof vm.Script>['runInContext']>) {
      timeLimits.push(args[1] && typeof args[1] === 'object' ? args[1].timeout : undefined);
      return super.runInContext(...args);
    }
  }
  return { ...vm, Script };
});

const { formatJson, validateJson } = engine;

describe('JSON guard and token-based formatter', () => {
  it('keeps every number as written', () => {
    const res = formatJson('{"b":12345678901234567890,"a":1.0}', { indent: '2' });
    expect(res.output).toBe('{\n  "b": 12345678901234567890,\n  "a": 1.0\n}');
    expect(formatJson('[1e400,-0,2.50,1E+2]', { indent: 'min' }).output).toBe('[1e400,-0,2.50,1E+2]');
  });

  it('keeps strings as written, number-like key order and __proto__ keys', () => {
    const input = '{"b":"\\u00e9\\/","2":1,"10":2,"__proto__":{"x":1},"e\u0301":"👩‍👩‍👧"}';
    expect(formatJson(input, { indent: 'min' }).output).toBe(input);
  });

  it('stops on duplicate keys and names where they are', () => {
    expect(() => formatJson('{"a":1,"a":2}')).toThrow(/Duplicate key "a" at line 1, column 8/);
    expect(() => formatJson('{"x":[{"a":1,"\\u0061":2}]}')).toThrow(/\$\.x\[0\]\.a/);
  });

  it('sorts by code unit, number-like keys included', () => {
    const input = '{"b":1,"é":0,"10":3,"2":2,"Z":4,"a":{"d":1,"c":2}}';
    expect(formatJson(input, { indent: 'min', sortKeys: true }).output).toBe(
      '{"10":3,"2":2,"Z":4,"a":{"c":2,"d":1},"b":1,"é":0}'
    );
  });

  it('offers descending and top-level sorting through formatJsonText', () => {
    const input = '{"b":1,"a":{"d":1,"c":2}}';
    expect(engine.formatJsonText(input, { indent: 'none', sortKeys: 'desc' })).toBe('{"b":1,"a":{"d":1,"c":2}}');
    expect(engine.formatJsonText(input, { indent: 'none', sortKeys: 'asc', sortDepth: 'top' })).toBe('{"a":{"d":1,"c":2},"b":1}');
    expect(() => engine.formatJsonText(input, { indent: 'none', sortDepth: 'top' })).toThrow(/sort/i);
    expect(() => engine.formatJsonText(input, { indent: '3' as never })).toThrow(/indent/);
    expect(() => engine.formatJsonText('{"a":1,}', { indent: '2' })).toThrow(/line 1, column 8/);
  });

  it('accepts a byte order mark, CRLF, empty containers and a trailing newline option', () => {
    expect(engine.formatJsonText('\uFEFF{\r\n"a":{},"b":[ ]}\r\n', { indent: 'tab', trailingNewline: true })).toBe(
      '{\n\t"a": {},\n\t"b": []\n}\n'
    );
  });

  it('matches JSON.parse on what is valid JSON', () => {
    const samples = [
      '1', '"x"', 'null', '[]', '{}', ' [1 , 2] ', '-0', '0.5e-3', '01', '-', '1.', '.5', '+1', 'tru', 'nulll', '[1,]',
      '[,1]', '{"a"}', '{"a":}', '{a:1}', "{'a':1}", '"\\x"', '"\\u12G4"', '"\t"', '"abc', '[1 2]', '{"a":1 "b":2}',
      '1 2', '', '\u00a0{}', '[[[]]]', '{"a":{"b":[true,false,null]}}', '"\\ud800"', '[NaN]', '// x\n1', '"\\'
    ];
    for (const s of samples) {
      let ok = true;
      try { JSON.parse(s); } catch { ok = false; }
      let mine = true;
      try { engine.formatJsonText(s, { indent: 'none' }); } catch { mine = false; }
      expect([s, mine]).toEqual([s, ok]);
    }
  });

  it('refuses numbers that a JavaScript number cannot hold exactly', () => {
    const { parseJsonExact } = engine;
    expect(parseJsonExact('{"a":[1.0,0.1,1e3,-0.5,9007199254740992]}')).toEqual({ a: [1, 0.1, 1000, -0.5, 9007199254740992] });
    for (const bad of ['9007199254740993', '1e400', '1e-400', '0.10000000000000000001', '12345678901234567890']) {
      expect(() => parseJsonExact(`{"n":${bad}}`)).toThrow(/cannot be kept exactly/);
    }
    expect(() => parseJsonExact('{"a":1,"a":2}')).toThrow(/Duplicate key/);
  });

  it('reports very deep nesting with a clear error', () => {
    const deep = '['.repeat(50000) + ']'.repeat(50000);
    expect(() => engine.formatJsonText(deep, { indent: 'none' })).toThrow(/nested/);
    expect(validateJson(deep).valid).toBe(true);
  });
});

describe('validateJson', () => {
  it('reports the original position of a trailing comma error', () => {
    const res = validateJson('{"a":1,}');
    expect(res.valid).toBe(false);
    expect([res.error?.line, res.error?.column]).toEqual([1, 8]);
  });

  it('does not take the position from text inside the document', () => {
    const res = validateJson('{"position 99": x}');
    expect([res.error?.line, res.error?.column, res.error?.offset]).toEqual([1, 17, 16]);
    expect([validateJson('[1,\n2,\nx]').error?.line, validateJson('[1,\n2,\nx]').error?.column]).toEqual([3, 1]);
  });

  it('allows trailing commas without touching strings', () => {
    const res = validateJson('{"a":",]","b":[1,],}', { allowTrailingCommas: true });
    expect(res.valid).toBe(true);
    expect(res.value).toEqual({ a: ',]', b: [1] });
    expect(validateJson('[,]', { allowTrailingCommas: true }).valid).toBe(false);
    expect(validateJson('[1,,]', { allowTrailingCommas: true }).valid).toBe(false);
  });

  it('keeps the two options separate', () => {
    expect(validateJson('[1,]', { allowComments: true }).valid).toBe(false);
    expect(validateJson('[1] // x', { allowTrailingCommas: true }).valid).toBe(false);
    expect(validateJson('[1, /* x */ ] // y', { allowTrailingCommas: true, allowComments: true }).valid).toBe(true);
    expect(validateJson('{"u":"http://x/*y*/"} // z', { allowComments: true }).value).toEqual({ u: 'http://x/*y*/' });
  });

  it('does not join tokens around a comment or accept an unclosed one', () => {
    expect(validateJson('[1/**/2]', { allowComments: true }).valid).toBe(false);
    expect(validateJson('{} /* x', { allowComments: true }).valid).toBe(false);
  });

  it('reports the column in the original text when comments are allowed', () => {
    const res = validateJson('[1, /* note */ x]', { allowComments: true });
    expect([res.error?.line, res.error?.column]).toEqual([1, 16]);
    expect(res.error?.snippet).toContain('/* note */ x');
  });

  it('warns about duplicate keys with their paths', () => {
    const res = validateJson('{"a":{"b":1,"b":2}}');
    expect(res.valid).toBe(true);
    expect(res.duplicateKeys).toEqual([{ key: 'b', path: '$.a.b', line: 1, column: 13 }]);
  });

  it('accepts a byte order mark and ignores the last line break when counting lines', () => {
    expect(validateJson('\uFEFF{"a":1}\r\n').valid).toBe(true);
    expect(validateJson('{"a":1}\r\n').metrics.lineCount).toBe(1);
    expect(validateJson('{\r\n"a":1}').metrics.lineCount).toBe(2);
  });
});

describe('diffJson', () => {
  const { diffJson } = engine;

  it('gives the two differences of the worked example', () => {
    const res = diffJson('{"a":1,"b":[1,2]}', '{"b":[1,3],"c":true,"a":1}');
    expect(res.items).toEqual([
      { path: '$.b[1]', kind: 'changed', leftValue: 2, rightValue: 3 },
      { path: '$.c', kind: 'added', rightValue: true }
    ]);
  });

  it('does not call two different large integers equal', () => {
    expect(() => diffJson('[9007199254740993]', '[9007199254740992]')).toThrow(/cannot be kept exactly/);
  });

  it('stops on duplicate keys', () => {
    expect(() => diffJson('{"a":1,"a":2}', '{"a":2}')).toThrow(/Left JSON.*Duplicate key "a"/);
    expect(() => diffJson('{"a":2}', '{"a":1,"a":2}')).toThrow(/Right JSON.*Duplicate key "a"/);
  });

  it('sees keys named like object members', () => {
    expect(diffJson('{}', '{"toString":1,"constructor":2}').counts).toMatchObject({ added: 2, total: 2 });
    expect(diffJson('{"valueOf":1}', '{}').items).toEqual([{ path: '$.valueOf', kind: 'removed', leftValue: 1 }]);
  });

  it('sees a changed __proto__ key', () => {
    expect(diffJson('{"__proto__":1}', '{"__proto__":2}').identical).toBe(false);
  });

  it('treats 0 and -0 as equal', () => {
    expect(diffJson('[0,{"a":-0.0}]', '[-0,{"a":0}]').identical).toBe(true);
  });

  it('ignores array order for strings that differ only in Unicode form', () => {
    const composed = '"\u00e9"';
    const decomposed = '"e\u0301"';
    const res = diffJson(`[${composed},${decomposed}]`, `[${decomposed},${composed}]`, { ignoreArrayOrder: true });
    expect(res.identical).toBe(true);
    expect(diffJson(`[${composed}]`, `[${decomposed}]`).identical).toBe(false);
  });

  it('ignores array order whatever the key order of the items', () => {
    const left = '[{"b":1,"a":2},{"a":1,"b":9}]';
    const right = '[{"b":9,"a":1},{"a":2,"b":1}]';
    expect(diffJson(left, right, { ignoreArrayOrder: true, ignoreKeyOrder: false }).identical).toBe(true);
  });

  it('can skip the line-by-line text', () => {
    expect(diffJson('[1]', '[2]', { includeUnifiedLines: false }).unifiedLines).toEqual([]);
  });
});

describe('jsonToCsv', () => {
  const { jsonToCsv } = engine;

  it('gives the worked example', () => {
    const res = jsonToCsv('[{"id":1,"tags":["a","b"],"user":{"name":"Ada"}}]', { delimiter: ';' });
    expect(res.output).toBe('id;tags;user.name\n1;"a; b";Ada');
  });

  it('keeps numbers as written', () => {
    expect(jsonToCsv('[{"id":12345678901234567890,"v":1.50,"a":[9007199254740993]}]').output).toBe(
      'id,v,a\n12345678901234567890,1.50,9007199254740993'
    );
  });

  it('keeps the column order when keys look like numbers', () => {
    expect(jsonToCsv('[{"name":"x","2024":1,"__proto__":3}]').output).toBe('name,2024,__proto__\nx,1,3');
  });

  it('stops on duplicate keys', () => {
    expect(() => jsonToCsv('[{"a":1,"a":2}]')).toThrow(/Duplicate key/);
  });

  it('names the fields that are lost when the rows come from a list inside an object', () => {
    const partial = jsonToCsv('{"total":2,"users":[{"id":1}]}');
    expect(partial.output).toBe('id\n1');
    expect(partial.warnings.join()).toMatch(/"total".*not in the CSV/);
    const only = jsonToCsv('{"users":[{"id":1}]}');
    expect(only.output).toBe('id\n1');
    expect(only.warnings.join()).toMatch(/users/);
    expect(jsonToCsv('{"id":1,"tags":["a"]}').output).toBe('id,tags\n1,a');
  });

  it('fails when two fields get the same column name', () => {
    expect(() => jsonToCsv('[{"a.b":1,"a":{"b":2}}]')).toThrow(/"a\.b"/);
    expect(() => jsonToCsv('[{"a.b":1},{"a":{"b":2}}]')).toThrow(/"a\.b"/);
    expect(jsonToCsv('[{"a.b":1,"a":{"b":2}}]', { flattenDelimiter: '/' }).output).toBe('a.b,a/b\n1,2');
    expect(() => jsonToCsv('[{"a":1}]', { flattenDelimiter: '' })).toThrow(/separator/);
  });

  it('keeps empty nested objects', () => {
    expect(jsonToCsv('[{"id":1,"meta":{}}]').output).toBe('id,meta\n1,{}');
  });

  it('warns when null, missing and empty values become the same empty cell', () => {
    expect(jsonToCsv('[{"a":null},{"b":""}]').warnings.join()).toMatch(/empty cell/);
    expect(jsonToCsv('[{"a":1}]').warnings).toEqual([]);
  });

  it('warns about cells a spreadsheet would run as formulas', () => {
    expect(jsonToCsv('[{"a":"=1+1","b":"-5"}]').warnings.join()).toMatch(/formula.*1 cell/i);
    expect(jsonToCsv('[{"a":-5,"b":"+33 6 12"}]').warnings).toEqual([]);
  });
});

describe('validateJsonSchema', () => {
  const check = (data: unknown, schema: unknown, draft?: 'draft-07' | '2020-12') =>
    engine.validateJsonSchema(JSON.stringify(data), JSON.stringify(schema), draft ? { draft } : {});

  it('gives the worked example', () => {
    const res = check({ age: 'x' }, { type: 'object', properties: { age: { type: 'integer' } } }, '2020-12');
    expect(res.valid).toBe(false);
    expect(res.errors.map((e) => [e.instancePath, e.keyword])).toEqual([['/age', 'type']]);
    expect(res.draft).toBe('2020-12');
  });

  it('fails on a bad pattern instead of ignoring it', () => {
    expect(() => check('abc', { pattern: '(' })).toThrow(/schema/i);
    expect(() => check({ a: 1 }, { patternProperties: { '(': {} } })).toThrow(/schema/i);
  });

  it('fails on keywords and formats it does not know', () => {
    expect(() => check(1, { minimun: 5 })).toThrow(/minimun/);
    expect(() => check(null, { type: 'string', nullable: true })).toThrow(/nullable/);
    expect(() => check('x', { format: 'colour' })).toThrow(/colour/);
    expect(() => check('x', { type: 'strin' })).toThrow(/schema/i);
  });

  it('checks values nested deeper than 40 levels', () => {
    let data: unknown = 'not a number';
    let schema: unknown = { type: 'number' };
    for (let i = 0; i < 60; i++) {
      data = { a: data };
      schema = { properties: { a: schema } };
    }
    expect(check(data, schema).valid).toBe(false);
  });

  it('uses the rules of the chosen draft', () => {
    const tuple = { prefixItems: [{ type: 'string' }], items: false };
    expect(check(['a', 1], tuple, '2020-12').valid).toBe(false);
    expect(() => check(['a', 1], tuple, 'draft-07')).toThrow(/prefixItems/);
    expect(check({ a: 1, b: 2 }, { properties: { a: true }, unevaluatedProperties: false }, '2020-12').valid).toBe(false);
    // Draft-07 ignores everything next to $ref.
    const ref = { definitions: { s: { type: 'string' } }, properties: { x: { $ref: '#/definitions/s', maxLength: 1 } } };
    expect(check({ x: 'abc' }, ref, 'draft-07').valid).toBe(true);
  });

  it('takes the draft from $schema and refuses a contradiction or another draft', () => {
    const d7 = 'http://json-schema.org/draft-07/schema#';
    expect(check(1, { $schema: d7, type: 'integer' }).draft).toBe('draft-07');
    expect(() => check(1, { $schema: d7 }, '2020-12')).toThrow(/draft/);
    expect(() => check(1, { $schema: 'http://json-schema.org/draft-04/schema#' })).toThrow(/draft-04/);
  });

  it('does not fetch a remote reference', () => {
    expect(() => check(1, { $ref: 'https://example.com/x.json' })).toThrow(/example\.com/);
  });

  it('requires own properties, also for names every object inherits', () => {
    expect(check({}, { required: ['toString'] }).valid).toBe(false);
    expect(() => engine.validateJsonSchema('{"__proto__":1}', '{"properties":{"__proto__":{"type":"string"}}}')).toThrow(/__proto__/);
  });

  it('computes multipleOf in decimals', () => {
    expect(check(0.3, { multipleOf: 0.1 }).valid).toBe(true);
    expect(check(19.99, { multipleOf: 0.01 }).valid).toBe(true);
    expect(check(1.0000000001, { multipleOf: 1 }).valid).toBe(false);
  });

  it('refuses inexact numbers and duplicate keys in either document', () => {
    expect(() => engine.validateJsonSchema('9007199254740993', '{"maximum":9007199254740992}')).toThrow(/Data JSON.*exactly/);
    expect(() => engine.validateJsonSchema('1', '{"type":"string","type":"integer"}')).toThrow(/Schema JSON.*Duplicate/);
  });

  it('stops runaway patterns wherever the schema uses them', () => {
    const text = `${'a'.repeat(28)}!`;
    for (const [data, schema] of [
      [text, { type: 'string', pattern: '^(a+)+$' }],
      [{ [text]: 1 }, { patternProperties: { '^(a+)+$': true } }],
      [{ [text]: 1 }, { propertyNames: { pattern: '^(a+)+$' } }],
      [{}, { properties: { [text]: true }, patternProperties: { '^(a+)+$': true } }]
    ] as const) {
      const started = Date.now();
      if (Object.keys(data).length === 0) expect(check(data, schema).valid).toBe(true);
      else expect(() => check(data, schema)).toThrow(/took longer than 1 second.*pattern/);
      expect(Date.now() - started).toBeLessThan(5000); // the limit is 1 second; the rest is room for a busy computer
    }
  }, 30000);

  it('applies properties and patternProperties to the same key', () => {
    const schema = { properties: { foo: { type: 'integer' } }, patternProperties: { '^f': { minimum: 5 } } };
    expect([check({ foo: 5 }, schema).valid, check({ foo: 1 }, schema).valid, check({ foo: 'x' }, schema).valid]).toEqual([true, false, false]);
  });

  it('gives no warnings for a schema without ignored parts', () => {
    for (const draft of ['draft-07', '2020-12'] as const) {
      expect(check({ age: 'x' }, { type: 'object', properties: { age: { type: 'integer' } } }, draft).warnings).toEqual([]);
      expect(check('a', { type: 'string', pattern: '^a', format: 'uri-reference' }, draft).warnings).toEqual([]);
    }
  });

  it('accepts $anchor in 2020-12 and applies what it points to', () => {
    const schema = { $defs: { p: { $anchor: 'p', type: 'string' } }, $ref: '#p' };
    expect([check('x', schema).valid, check(1, schema).valid]).toEqual([true, false]);
    expect(() => check(1, { ...schema, $ref: '#q' })).toThrow(/#q/);
    expect(() => check(1, { $anchor: 'p' }, 'draft-07')).toThrow(/\$anchor/);
  });

  it('warns about parts that the draft itself ignores', () => {
    const contains = check([1], { contains: { const: 3 }, minContains: 0 });
    expect([contains.valid, contains.warnings?.join()]).toEqual([true, expect.stringMatching(/contains.*ignored/)]);
    const then = check(5, { then: { maximum: 4 } });
    expect([then.valid, then.warnings?.join()]).toEqual([true, expect.stringMatching(/then.*ignored/)]);
    expect(check([1], { items: { type: 'integer' }, additionalItems: false }, 'draft-07').warnings?.join()).toMatch(/additionalItems.*ignored/);
    expect(() => check(1, { ignored: 1 })).toThrow(/unknown keyword.*ignored/);
  });

  it('refuses contains together with unevaluatedItems, which the validator gets wrong', () => {
    // 2020-12 core, section 11.2: only the items that match "contains" count as evaluated, so [3, 4] is invalid.
    expect(() => check([3, 4], { contains: { const: 3 }, unevaluatedItems: false })).toThrow(/contains.*unevaluatedItems/);
  });

  it('looks for contains and unevaluatedItems as keywords, not as names', () => {
    const names = { contains: {}, unevaluatedItems: {} };
    expect(check(5, { properties: names }).valid).toBe(true);
    expect(check({ contains: 1 }, { properties: { contains: { type: 'string' }, unevaluatedItems: {} } }).valid).toBe(false);
    expect(check(5, { $defs: names, patternProperties: names, dependentSchemas: names }).valid).toBe(true);
    expect(check({ a: 1 }, { dependentRequired: { contains: ['a'], unevaluatedItems: ['a'] } }).valid).toBe(true);
    // Values that only describe or compare data hold no keywords either.
    expect(check(names, { const: names }).valid).toBe(true);
    expect(check(5, { enum: [names, 5], default: names, examples: [names] }).valid).toBe(true);
    // Real keywords below such names are still found.
    const both = { contains: { const: 3 }, unevaluatedItems: false };
    for (const schema of [{ properties: { contains: both } }, { $defs: { properties: both } }, { allOf: [{ contains: {} }], unevaluatedItems: false }]) {
      expect(() => check(5, schema)).toThrow(/contains.*unevaluatedItems/);
    }
  });

  it('gives a large document more time than a small one', () => {
    timeLimits.length = 0;
    check('x', { type: 'string' });
    check('x'.repeat(5_000_000), { type: 'string' });
    expect(timeLimits[0]).toBeLessThan(1100);
    expect(timeLimits[1]).toBeGreaterThanOrEqual(5000);
  });

  it('counts string length in characters', () => {
    expect(check('👍', { maxLength: 1 }).valid).toBe(true);
  });
});

describe('inferJsonSchema', () => {
  const infer = (data: unknown) => engine.inferJsonSchema(JSON.stringify(data)).schema;

  it('keeps every item type of a list', () => {
    const { $schema, ...body } = infer({ a: [[1], ['x']] });
    expect($schema).toBe('https://json-schema.org/draft/2020-12/schema');
    expect(body).toEqual({
      type: 'object',
      properties: { a: { type: 'array', items: { type: 'array', items: { type: ['integer', 'string'] } } } },
      required: ['a']
    });
  });

  it('keeps the properties when objects are mixed with other types', () => {
    expect(infer([{ id: 1 }, null, { id: 2.5, n: 'x' }, 'text'])).toMatchObject({
      type: 'array',
      items: {
        type: ['object', 'null', 'string'],
        properties: { id: { type: 'number' }, n: { type: 'string' } },
        required: ['id']
      }
    });
  });

  it('names a format only when every value passes it', () => {
    expect(infer(['2025-01-31', '2025-02-28']).items).toEqual({ type: 'string', format: 'date' });
    expect(infer(['2025-13-45']).items).toEqual({ type: 'string' });
    expect(infer(['a@x.com', 'b']).items).toEqual({ type: 'string' });
  });

  it('accepts its own sample in both drafts', () => {
    const samples: unknown[] = [
      [1, 2.5, null, { a: [] }, { a: [[], [{}]] }, 'x', true],
      { date: '2025-01-31T10:00:00', url: 'https://exa mple.com', mail: 'a@b.c', when: '2025-01-31T10:00:00Z' },
      [], {}, 'x', null, { constructor: 1, '2': 3 }
    ];
    for (const draft of ['draft-07', '2020-12'] as const) {
      for (const sample of samples) {
        const text = JSON.stringify(sample);
        expect(engine.validateJsonSchema(text, engine.inferJsonSchema(text, draft).schemaText).errors).toEqual([]);
      }
    }
  });

  it('sets no time limit for its own schema, which holds no pattern of the caller', () => {
    timeLimits.length = 0;
    infer([{ id: 1, mail: 'a@b.fr' }]);
    expect(timeLimits).toEqual([]);
  });

  it('takes "contains" and "unevaluatedItems" as property names', () => {
    expect(infer({ contains: 1, unevaluatedItems: 2 })).toMatchObject({
      properties: { contains: { type: 'integer' }, unevaluatedItems: { type: 'integer' } },
      required: ['contains', 'unevaluatedItems']
    });
  });

  it('refuses a number it cannot hold and duplicate keys', () => {
    expect(() => engine.inferJsonSchema('[9007199254740992.5]')).toThrow(/exactly/);
    expect(() => engine.inferJsonSchema('{"a":1,"a":"x"}')).toThrow(/Duplicate/);
  });
});

describe('reading CSV', () => {
  const { parseCsvData, convertCsvDelimiter } = engine;
  const toSemicolon = (input: string, fromDelimiter: string | undefined = ',') =>
    convertCsvDelimiter(input, { fromDelimiter, toDelimiter: ';' });

  it('fails on broken quotes instead of returning a damaged table', () => {
    expect(() => toSemicolon('a,b\n1,"2\n3,4')).toThrow(/quote.*record 2/i);
    expect(() => toSemicolon('a,b\n"1"x,2')).toThrow(/quote.*record 2/i);
    for (const run of [
      (t: string) => engine.analyzeCsv(t, { delimiter: ',' }),
      (t: string) => engine.cleanCsv(t, { delimiter: ',' }),
      (t: string) => engine.processCsvDuplicates(t, { mode: 'remove', delimiter: ',' }),
      (t: string) => engine.formatCsv(t, { mode: 'minimal', delimiter: ',' }),
      (t: string) => engine.mergeCsvColumns(t, { columns: ['a', 'b'], separator: ' ', newColumnName: 'c', delimiter: ',' }),
      (t: string) => engine.handleCsvMissing(t, { strategy: 'drop-row', delimiter: ',' }),
      (t: string) => engine.sortFilterCsv(t, { sortColumn: 'a', sortDir: 'asc', delimiter: ',' }),
      (t: string) => engine.splitCsvColumn(t, { column: 'a', splitBy: ' ', delimiter: ',' }),
      (t: string) => engine.csvToJson(t, { delimiter: ',' })
    ]) {
      expect(() => run('a,b\n1,"2\n3,4')).toThrow(/quote/i);
    }
  });

  it('reads files that mix line ends', () => {
    expect(parseCsvData('a,b\r\n1,2\n3,4\r\n', { delimiter: ',' }).rows).toEqual([['1', '2'], ['3', '4']]);
    expect(parseCsvData('a,b\n1,2\r\n3,4\r\n', { delimiter: ',' }).rows).toEqual([['1', '2'], ['3', '4']]);
    expect(parseCsvData('a,b\r1,2\r3,4', { delimiter: ',' }).rows).toEqual([['1', '2'], ['3', '4']]);
    expect(parseCsvData('a,b\r\n1,"x\r\ny"\n2,"p""\nq"\r\n', { delimiter: ',' }).rows).toEqual([['1', 'x\r\ny'], ['2', 'p"\nq']]);
  });

  it('gives the same table with CRLF, a byte order mark and a final line break', () => {
    const plain = parseCsvData('a,b\n1,2', { delimiter: ',' });
    const windows = parseCsvData('\uFEFFa,b\r\n1,2\r\n', { delimiter: ',' });
    expect([windows.headers, windows.rows, windows.warnings]).toEqual([plain.headers, plain.rows, []]);
  });

  it('gives every column its own name', () => {
    expect(parseCsvData('a,a,a_2\n1,2,3', { delimiter: ',' }).headers).toEqual(['a', 'a_3', 'a_2']);
    expect(parseCsvData(',col_1\n1,2', { delimiter: ',' }).headers).toEqual(['col_1_2', 'col_1']);
    expect(parseCsvData('__proto__,b\n1,2', { delimiter: ',' }).records).toEqual([JSON.parse('{"__proto__":"1","b":"2"}')]);
  });

  it('warns about renamed headers, short and long records, and blank lines, by record number', () => {
    const { warnings } = toSemicolon(' a,a\n\n1\n1,2,3\n1,2');
    expect(warnings.find((w) => /Header/.test(w))).toMatch(/" a" became "a".*"a" became "a_2"/);
    expect(warnings.find((w) => /fewer/.test(w))).toMatch(/: 3\b/);
    expect(warnings.find((w) => /more fields/.test(w))).toMatch(/col_3.*: 4\b/);
    expect(warnings.find((w) => /blank/.test(w))).toMatch(/1 blank record.*: 2\b/);
    expect(toSemicolon(' a,a\n\n1\n1,2,3\n1,2').blankRowsDropped).toBe(1);
    expect(toSemicolon('a,b\n1,2').warnings).toEqual([]);
  });

  it('warns when only one column is found and about formula cells', () => {
    expect(toSemicolon('a|b\n1|2').warnings.join()).toMatch(/one column/);
    expect(toSemicolon('a,b\n"=HYPERLINK(1)",-5').warnings.join()).toMatch(/formula in 1 cell/);
  });

  it('detects the delimiter only when one fits', () => {
    const auto = (text: string) => parseCsvData(text).delimiter;
    expect(auto('a;b\n1,5;2,5\n3,5;4,5')).toBe(';');
    expect(auto('name,at\nAda,10:30\nBob,11:45')).toBe(',');
    expect(auto('name\nAda')).toBe(',');
    expect(() => auto('a,b;c\n1,2;3')).toThrow(/comma.*semicolon|semicolon.*comma/);
    expect(() => auto('a,b;c\n1\n2,3;4;5')).toThrow(/delimiter/i);
  });

  it('never cuts a one-column file at a character inside its values', () => {
    const json = (text: string) => engine.csvToJson(text, { delimiter: 'auto', indent: 0 });
    expect(json('url\nhttps://a.example/x\nhttps://b.example/y\n').output).toBe('[{"url":"https://a.example/x"},{"url":"https://b.example/y"}]');
    expect(json('time\r\n10:30\r\n11:30\r\n').output).toBe('[{"time":"10:30"},{"time":"11:30"}]');
    expect(json('note\n"Hello, world"\nfoo\n').output).toBe('[{"note":"Hello, world"},{"note":"foo"}]');
    expect(json('time\n10:30').warnings.join()).toMatch(/one column/);
    expect(json('time:zone\n10:30').output).toBe('[{"time:zone":"10:30"}]');
    expect(engine.validateCsv('url\nhttps://a.example/x\n').valid).toBe(true);
    expect(engine.sortFilterCsv('url\nhttps://a.example/x\n', { filterColumn: 'url', filterOp: 'contains', filterValue: 'a.' }).headers).toEqual(['url']);
  });

  it('asks for the delimiter when the records do not all have the same number of fields', () => {
    for (const text of ['note\nHello, world\nfoo\n', 'a,b\n1,2\n3', 'a;b\n1;2;3', 'a|b\n1|2\n||\n']) {
      expect(() => parseCsvData(text, { delimiter: 'auto' }), text).toThrow(/same number of fields.*State the delimiter/);
      expect(() => engine.validateCsv(text), text).toThrow(/State the delimiter/);
    }
    expect(parseCsvData('a,b\n1,2\n\n3,4\n\n').delimiter).toBe(',');
    expect(parseCsvData('a;b\n;\n1;2').delimiter).toBe(';');
    expect(() => engine.csvToJson('a,b\n1,"2\n3,4')).toThrow(/quote.*record 2/i);
  });

  it('reads the line "sep=;" as the delimiter, as Excel does', () => {
    const text = 'sep=;\r\nnom;prix\r\nCafé;1,50\r\n\r\nThé;2\r\n';
    for (const input of [text, `\uFEFF${text}`, text.replaceAll('\r\n', '\n'), text.replaceAll('\r\n', '\r')]) {
      for (const delimiter of [';', 'semicolon', 'auto', undefined]) {
        const res = engine.parseCsvData(input, { delimiter, skipEmptyLines: true });
        expect([res.headers, res.rows, res.delimiter]).toEqual([['nom', 'prix'], [['Café', '1,50'], ['Thé', '2']], ';']);
        expect(res.rowNumbers).toEqual([3, 5]); // counted in the file, with the line "sep=;"
        expect(res.warnings.join()).toMatch(/"sep=;".*Records: 4/);
      }
    }
    expect(engine.csvToJson(text, { delimiter: ';', indent: 0 }).output).toBe('[{"nom":"Café","prix":"1,50"},{"nom":"Thé","prix":"2"}]');
    expect(engine.convertCsvDelimiter(text, { fromDelimiter: ';', toDelimiter: ',' }).output).toBe('nom,prix\nCafé,"1,50"\nThé,2');
    expect(engine.parseCsvData('sep=\t\na\tb\n1\t2').rows).toEqual([['1', '2']]);
    expect(engine.parseCsvData('sep=;\r\n')).toMatchObject({ headers: [], rows: [] });
  });

  it('fails when the delimiter contradicts the line "sep=;", and keeps other text that starts with sep=', () => {
    expect(() => engine.parseCsvData('sep=;\na;b\n1;2', { delimiter: ',' })).toThrow(/"sep=;".*comma/i);
    expect(engine.parseCsvData('sep=x\n1', { delimiter: ',' }).headers).toEqual(['sep=x']);
    expect(engine.parseCsvData('sep=;b\n1;2', { delimiter: ';' }).headers).toEqual(['sep=', 'b']);
  });

  it('understands delimiter names and refuses characters CSV needs for itself', () => {
    expect(convertCsvDelimiter('a,b\n1,2', { fromDelimiter: 'comma', toDelimiter: 'pipe' }).output).toBe('a|b\n1|2');
    expect(convertCsvDelimiter('a,b\n1,2', { fromDelimiter: 'auto', toDelimiter: 'semicolon' }).output).toBe('a;b\n1;2');
    expect(() => convertCsvDelimiter('a,b', { fromDelimiter: ',', toDelimiter: '"' })).toThrow(/delimiter/i);
    expect(() => convertCsvDelimiter('a,b', { fromDelimiter: '\n', toDelimiter: ';' })).toThrow(/delimiter/i);
    expect(() => convertCsvDelimiter('a,b', { fromDelimiter: ',', toDelimiter: '' })).toThrow(/delimiter/i);
  });

  it('gives the worked conversion examples', () => {
    expect(toSemicolon('name,note\nAda,"a;b"').output).toBe('name;note\nAda;"a;b"');
    expect(convertCsvDelimiter('name\tcity\nAda\tParis, FR', { fromDelimiter: 'tab', toDelimiter: 'comma' }).output).toBe(
      'name,city\nAda,"Paris, FR"'
    );
    expect(convertCsvDelimiter('1,1\n2,2', { fromDelimiter: ',', toDelimiter: ';', hasHeader: false }).output).toBe('1;1\n2;2');
  });

  it('keeps an empty cell of a one-column table visible', () => {
    expect(engine.unparseCsvData(['a'], [['1'], [''], ['2']])).toBe('a\n1\n""\n2');
  });
});

describe('analyzeCsv', () => {
  const analyze = (text: string, opts: Parameters<typeof engine.analyzeCsv>[1] = {}) => engine.analyzeCsv(text, { delimiter: ',', ...opts });

  it('gives the worked example', () => {
    const res = analyze('name,score\nAda,1\nBob,2\nCy,3\nDi,4');
    const score = res.columns[1];
    expect([res.rowCount, res.colCount, res.completenessPct]).toEqual([4, 2, 100]);
    expect([score.numericMin, score.numericMax, score.numericMean, score.numericMedian]).toEqual([1, 4, 2.5, 2.5]);
    expect(score.numericStdDev).toBeCloseTo(1.2909944487358056, 12); // Python statistics.stdev
  });

  it('types codes with leading zeros as text', () => {
    const [zip, zero] = analyze('zip,n\n02134,0\n10001,0.5').columns;
    expect([zip.inferredType, zip.numericMean]).toEqual(['string', undefined]);
    expect(zero.inferredType).toBe('number');
  });

  it('reads decimal commas when told so', () => {
    const text = 'v;w\n1,5;1.5\n2,5;2';
    const comma = engine.analyzeCsv(text, { delimiter: ';', decimalSeparator: 'comma' });
    expect([comma.columns[0].inferredType, comma.columns[0].numericMean]).toEqual(['number', 2]);
    expect(comma.columns[1].inferredType).toBe('string');
    const point = engine.analyzeCsv(text, { delimiter: ';' });
    expect(point.columns[0].inferredType).toBe('string');
    expect(point.warnings.join()).toMatch(/"v".*"1,5".*text/);
  });

  it('says when thousands separators keep a column from being numeric', () => {
    expect(analyze('v,n\n"1,234",1\n12,2').warnings.join()).toMatch(/"v".*"1,234"/);
  });

  it('reads a plus sign and a missing leading zero as numbers, but not a phone number', () => {
    const res = engine.analyzeCsv('a;b;phone\n+5;.5;+33612345678\n-1;2;+33698765432\n', { delimiter: 'semicolon' });
    expect(res.columns.map((c) => c.inferredType)).toEqual(['integer', 'number', 'string']);
    expect(res.columns.map((c) => c.numericMean)).toEqual([2, 1.25, undefined]);
    expect(res.warnings).toEqual([]);
    const comma = engine.analyzeCsv('a;b\n,5;x\n-,25;y\n', { delimiter: ';', decimalSeparator: 'comma' });
    expect([comma.columns[0].numericMin, comma.columns[0].numericMax]).toEqual([-0.25, 0.5]);
    const sorted = engine.sortFilterCsv('n\n+5\n.5\n-.5\n2', { delimiter: ',', sortColumn: 'n', sortDir: 'asc', sortType: 'number' });
    expect(sorted.rows.flat()).toEqual(['-.5', '.5', '2', '+5']);
    expect(analyze('v,n\n"+1,234",1\n12,2').warnings.join()).toMatch(/"v".*thousands/);
  });

  it('does not round integers beyond 2^53 in the figures', () => {
    const res = analyze('id,n\n9007199254740993,1\n9007199254740995,2');
    expect(res.columns[0].inferredType).toBe('integer');
    expect(res.columns[0].numericMax).toBeUndefined();
    expect(res.warnings.join()).toMatch(/"id".*exactly/);
  });

  it('has no standard deviation for one value', () => {
    expect(analyze('a,b\n1,2').columns[0].numericStdDev).toBeUndefined();
  });

  it('reads a very long cell in linear time', () => {
    const started = Date.now();
    expect(analyze(`a,b\na@${'.'.repeat(60000)}@,x@y.co`).columns.map((c) => c.inferredType)).toEqual(['string', 'email']);
    expect(Date.now() - started).toBeLessThan(3000);
    expect(analyze('a,b,c,d\na@.b.c,a@b.,a@.b,a@b..c').columns.map((c) => c.inferredType)).toEqual(['email', 'string', 'string', 'email']);
  }, 60000);

  it('does not call an impossible day a date', () => {
    expect(analyze('a,b\n2025-13-45,2025-02-28').columns.map((c) => c.inferredType)).toEqual(['string', 'date']);
  });

  it('reports blank records and counts characters, not code units', () => {
    const res = analyze('a,b\n\n👍,2\n,\n');
    expect(res.blankRowsIgnored).toBe(2);
    expect(res.columns[0].maxLength).toBe(1);
  });
});

describe('cleanCsv', () => {
  const clean = (text: string, opts: Parameters<typeof engine.cleanCsv>[1] = {}) => engine.cleanCsv(text, { delimiter: ',', ...opts });

  it('gives the worked example', () => {
    const res = clean('name,city\n  Ada  ,Paris\n,\nNA,Lyon');
    expect(res.output).toBe('name,city\nAda,Paris\nNA,Lyon');
    expect([res.cellsTrimmed, res.emptyRowsRemoved, res.nullsNormalized]).toEqual([1, 1, 0]);
  });

  it('writes title case with accents, combining marks and contractions', () => {
    const out = clean("a,b\nélodie ÖZIL,don't l'école\ne\u0301lodie,o'neil 3d", { textCase: 'title' }).output;
    expect(out).toBe("a,b\nÉlodie Özil,Don't L'École\nE\u0301lodie,O'Neil 3d");
  });

  it('keeps French words with an apostrophe inside in one piece', () => {
    const out = clean("a,b\naujourd'hui,AUJOURD’HUI\nconseil de prud'hommes,d'aujourd'hui\naujourd'huit,l’école", { textCase: 'title' }).output;
    expect(out).toBe("a,b\nAujourd'hui,Aujourd’hui\nConseil De Prud'hommes,D'Aujourd'hui\nAujourd'Huit,L’École");
    const more = clean("a,b\nquelqu'une,QUELQU’UNES\nla presqu'île,PRESQU'I\u0302LE\nentr'ouvert,qu'une école", { textCase: 'title' }).output;
    expect(more).toBe("a,b\nQuelqu'une,Quelqu’unes\nLa Presqu'île,Presqu'i\u0302le\nEntr'ouvert,Qu'Une École");
  });

  it('keeps the notice about the line "sep=;" when nothing follows it', () => {
    expect(engine.cleanCsv('sep=;\r\n', { delimiter: ';' }).warnings.join()).toMatch(/"sep=;"/);
    expect(engine.convertCsvDelimiter('sep=;\r\n', { fromDelimiter: ';', toDelimiter: ',' }).warnings.join()).toMatch(/"sep=;"/);
  });

  it('keeps joiners in emoji and Persian unless asked', () => {
    const text = 'a,b\n👩\u200d👧,می\u200cخواهم';
    expect(clean(text).output).toBe(text);
    expect(clean('a,b\nx\u200by,1', { stripZeroWidth: true }).output).toBe('a,b\nxy,1');
  });

  it('finds the header below blank lines', () => {
    const res = clean('\n\na,b\n1,2');
    expect([res.output, res.emptyRowsRemoved]).toEqual(['a,b\n1,2', 2]);
    expect(clean('\na,b\n\n1,2', { removeEmptyRows: false }).output).toBe('a,b\n,\n1,2');
  });

  it('names a record of empty cells that is longer than the header', () => {
    expect(clean('a,b\n1,2\n,,,\n', { removeEmptyRows: false }).warnings.join()).toMatch(/more fields.*: 3\b/);
  });

  it('counts collapsed spaces and keeps cleaned headers distinct', () => {
    const res = clean('a  b,a b\nx  y,2');
    expect(res.output).toBe('a b,a b_2\nx y,2');
    expect(res.cellsCollapsed).toBe(1);
    expect(res.warnings.join()).toMatch(/a b_2/);
  });

  it('writes no header for a file without one, and refuses an unknown case', () => {
    expect(clean('1, 2\n3,4', { hasHeader: false }).output).toBe('1,2\n3,4');
    expect(() => clean('a,b', { textCase: 'camel' as never })).toThrow(/camel/);
  });
});

describe('processCsvDuplicates', () => {
  const run = (text: string, opts: Partial<Parameters<typeof engine.processCsvDuplicates>[1]> = {}) =>
    engine.processCsvDuplicates(text, { mode: 'remove', delimiter: ',', ...opts });

  it('gives the worked example with clearly named counts', () => {
    const res = run('id,name\n1,Ada\n2,Bob\n1,Ada');
    expect(res.output).toBe('id,name\n1,Ada\n2,Bob');
    expect(res).toMatchObject({ totalRows: 3, rowsOut: 2, rowsRemoved: 1, extraCopyCount: 1, duplicateRowCount: 2 });
  });

  it('fails on an unknown column', () => {
    expect(() => run('id,name\n1,Ada\n1,Bob', { columns: ['nam'] })).toThrow(/"nam".*id, name/);
    expect(() => run('id,name\n1,Ada\n1,Bob', { columns: ['id', 'nam'] })).toThrow(/"nam"/);
  });

  it('treats record 1 as data when there is no header', () => {
    const res = run('1,1\n1,1\n2,2', { hasHeader: false });
    expect([res.output, res.totalRows]).toEqual(['1,1\n2,2', 3]);
  });

  it('gives the added columns names that are free', () => {
    const once = run('id,v\n1,a\n1,a', { mode: 'mark' });
    expect(once.output).toBe('id,v,_is_duplicate,_occurrences\n1,a,false,2\n1,a,true,2');
    const twice = run(once.output, { mode: 'mark', columns: ['id'] });
    expect(twice.addedColumns).toEqual(['_is_duplicate_2', '_occurrences_2']);
  });

  it('refuses keep outside remove, and unknown modes', () => {
    expect(() => run('a,b\n1,2', { mode: 'mark', keep: 'last' })).toThrow(/keep/);
    expect(() => run('a,b\n1,2', { mode: 'only_duplicates' as never })).toThrow(/only_duplicates/);
    expect(run('id,v\n1,a\n1,b', { columns: ['id'], keep: 'last' }).output).toBe('id,v\n1,b');
  });

  it('keeps strings apart that differ only in Unicode form', () => {
    expect(run('a,b\n\u00e9,1\ne\u0301,1').rowsRemoved).toBe(0);
  });
});

describe('formatCsv', () => {
  const run = (text: string, opts: Partial<Parameters<typeof engine.formatCsv>[1]> = {}) =>
    engine.formatCsv(text, { mode: 'minimal', delimiter: ',', ...opts });

  it('gives the worked example', () => {
    expect(run('name,city\nAda,Paris', { mode: 'quote-all' }).output).toBe('"name","city"\n"Ada","Paris"');
  });

  it('treats record 1 as data when there is no header', () => {
    expect(run('1,1\n,2', { hasHeader: false }).output).toBe('1,1\n,2');
    expect(run('1,1\n22,2', { hasHeader: false, mode: 'align-table', padding: 1 }).output).toBe('1   | 1\n22  | 2');
  });

  it('fails on a padding out of range or without effect', () => {
    expect(() => run('a,b\n1,2', { mode: 'align-table', padding: 7 })).toThrow(/1 to 6/);
    expect(() => run('a,b\n1,2', { mode: 'align-table', padding: 1.5 })).toThrow(/1 to 6/);
    expect(() => run('a,b\n1,2', { padding: 2 })).toThrow(/padding/i);
  });

  it('fails on line breaks in an aligned table', () => {
    expect(() => run('a,b\n"x\ny",2', { mode: 'align-table' })).toThrow(/line break/);
  });

  it('aligns accents and emoji by visible characters', () => {
    expect(run('a,b\ne\u0301,1\n👍,2\nxy,3', { mode: 'align-table', padding: 1 }).output.split('\n')).toEqual([
      'a   | b', '----+--', 'e\u0301   | 1', '👍   | 2', 'xy  | 3'
    ]);
  });
});

describe('mergeCsvColumns', () => {
  const run = (text: string, opts: Partial<Parameters<typeof engine.mergeCsvColumns>[1]> = {}) =>
    engine.mergeCsvColumns(text, { columns: ['first', 'last'], separator: ' ', newColumnName: 'full', delimiter: ',', ...opts });
  const people = 'first,last\nAda,Lovelace';

  it('gives the worked example and joins in the order given', () => {
    expect(run(people).output).toBe('first,last,full\nAda,Lovelace,Ada Lovelace');
    expect(run(people, { columns: ['last', 'first'], separator: ', ' }).output).toBe('first,last,full\nAda,Lovelace,"Lovelace, Ada"');
  });

  it('fails on unknown, repeated or single columns', () => {
    expect(() => run(people, { columns: ['first', 'lst'] })).toThrow(/"lst"/);
    expect(() => run(people, { columns: ['x', 'y'] })).toThrow(/"x"/);
    expect(() => run(people, { columns: ['first'] })).toThrow(/two/);
    expect(() => run(people, { columns: ['first', 'first'] })).toThrow(/more than once/);
  });

  it('fails on an empty or existing new name', () => {
    expect(() => run(people, { newColumnName: ' ' })).toThrow(/name/);
    expect(() => run(people, { newColumnName: 'last' })).toThrow(/"last"/);
  });

  it('warns when merging creates a formula', () => {
    expect(run('first,last\n=1,2').warnings.join()).toMatch(/formula in 2 cell/);
  });
});

describe('handleCsvMissing', () => {
  const run = (text: string, opts: Partial<Parameters<typeof engine.handleCsvMissing>[1]> = {}) =>
    engine.handleCsvMissing(text, { strategy: 'fill-mean', delimiter: ',', ...opts });

  it('gives the worked example', () => {
    const res = run('name,score\nAda,10\nBob,\nCy,20', { targetColumns: ['score'] });
    expect(res.output).toBe('name,score\nAda,10\nBob,15\nCy,20');
    expect([res.cellsFilled, res.rowsDropped]).toEqual([1, 0]);
  });

  it('keeps NA unless it is named as missing, and always counts the empty cell', () => {
    const text = 'n,v\na,NA\nb,\nc,x';
    expect(run(text, { strategy: 'drop-row' }).output).toBe('n,v\na,NA\nc,x');
    expect(run(text, { strategy: 'drop-row', treatAsMissing: ['na'] }).output).toBe('n,v\nc,x');
  });

  it('fails on an unknown column and on a fill without a value', () => {
    expect(() => run('a,b\n1,', { strategy: 'drop-row', targetColumns: ['c'] })).toThrow(/"c"/);
    expect(() => run('a,b\n1,', { strategy: 'fill-value' })).toThrow(/fill value/i);
    expect(() => run('a,b\n1,', { strategy: 'drop-row', fillValue: '0' })).toThrow(/fill value/i);
    expect(() => run('a,b\n1,', { strategy: 'fill_mean' as never })).toThrow(/fill_mean/);
  });

  it('fails on text in a mean instead of skipping it', () => {
    expect(() => run('n,v\na,10\nb,ten\nc,', { targetColumns: ['v'] })).toThrow(/"ten".*"v"/);
    expect(() => run('n,v\na,\nb,', { targetColumns: ['v'] })).toThrow(/no numbers/i);
  });

  it('keeps full precision, or rounds in decimals when asked', () => {
    const fill = (a: string, b: string, opts = {}) => run(`n,v\nx,${a}\ny,${b}\nz,`, { targetColumns: ['v'], ...opts }).output.split('z,')[1];
    expect(fill('0.00001', '0.00002')).toBe('0.000015');
    expect(fill('0.1', '0.2')).toBe('0.15');
    expect(fill('9007199254740993', '9007199254740995')).toBe('9007199254740994');
    expect(fill('1.005', '1.005', { decimals: 2 })).toBe('1.01');
    expect(fill('-1.005', '-1.005', { decimals: 2 })).toBe('-1.01');
    expect(fill('1', '2', { strategy: 'fill-median' })).toBe('1.5');
    expect(() => fill('1', '2', { decimals: 11 })).toThrow(/0 to 10/);
    expect(() => run('a,b\n1,', { strategy: 'ffill', decimals: 2 })).toThrow(/decimals/);
  });

  it('reads and writes decimal commas', () => {
    const res = engine.handleCsvMissing('n;v\na;1,5\nb;2\nc;', { strategy: 'fill-mean', targetColumns: ['v'], delimiter: ';', decimalSeparator: 'comma' });
    expect(res.output.endsWith('c;1,75')).toBe(true);
  });

  it('warns about a tie and about cells that stay empty', () => {
    const tie = run('n,v\na,x\nb,y\nc,', { strategy: 'fill-mode', targetColumns: ['v'] });
    expect(tie.output.endsWith('c,x')).toBe(true);
    expect(tie.warnings.join()).toMatch(/"v".*"x".*"y"/);
    const first = run('n,v\na,\nb,y', { strategy: 'ffill', targetColumns: ['v'] });
    expect(first.missingAfter).toBe(1);
    expect(first.warnings.join()).toMatch(/1 cell.*still/);
  });

  it('fills records that hold only empty cells', () => {
    const fill = (text: string) => run(text, { strategy: 'fill-value', fillValue: '0' });
    const one = fill('score\n1\n""\n3\n');
    expect([one.output, one.missingBefore, one.cellsFilled, one.blankRowsDropped]).toEqual(['score\n1\n0\n3', 1, 1, 0]);
    expect(fill('score\r\n1\r\n""\r\n').output).toBe('score\n1\n0');
    const two = fill('a,b\n1,2\n,\n3,4\n');
    expect([two.output, two.missingBefore, two.cellsFilled]).toEqual(['a,b\n1,2\n0,0\n3,4', 2, 2]);
    expect(run('a,b\n1,2\n,\n', { strategy: 'drop-row' })).toMatchObject({ output: 'a,b\n1,2', rowsDropped: 1 });
    expect(fill('a,b,c\n1,2,3\n,\n').warnings.join()).toMatch(/fewer fields.*: 3\b/);
  });

  it('reads an empty line as a cell only inside a one-column file', () => {
    const fill = (text: string) => run(text, { strategy: 'fill-value', fillValue: '0' });
    expect(fill('score\n1\n\n3\n\n\n')).toMatchObject({ output: 'score\n1\n0\n3', cellsFilled: 1, blankRowsDropped: 2 });
    expect(fill('a,b\n1,\n\n3,4\n')).toMatchObject({ output: 'a,b\n1,0\n3,4', cellsFilled: 1, blankRowsDropped: 1 });
  });
});

describe('sortFilterCsv', () => {
  const run = (text: string, opts: Parameters<typeof engine.sortFilterCsv>[1]) => engine.sortFilterCsv(text, { delimiter: ',', ...opts });
  const scores = 'name,score\nAda,10\nBob,9\nCy,30';
  const firstColumn = (res: { rows: string[][] }) => res.rows.map((r) => r[0]);

  it('gives the worked example', () => {
    const res = run(scores, { filterColumn: 'score', filterOp: 'gte', filterValue: '10', sortColumn: 'score', sortDir: 'desc', sortType: 'number' });
    expect(res.output).toBe('name,score\nCy,30\nAda,10');
    expect([res.matchedRows, res.totalRows]).toEqual([2, 3]);
  });

  it('fails on an unknown column', () => {
    expect(() => run(scores, { filterColumn: 'scor', filterOp: 'gte', filterValue: '10' })).toThrow(/"scor"/);
    expect(() => run(scores, { sortColumn: 'scor', sortDir: 'asc' })).toThrow(/"scor"/);
  });

  it('fails on half a filter or half a sort', () => {
    expect(() => run(scores, { filterColumn: 'score' })).toThrow(/filter/);
    expect(() => run(scores, { filterOp: 'gt', filterValue: '1' })).toThrow(/filter/);
    expect(() => run(scores, { filterColumn: 'score', filterOp: 'contains' })).toThrow(/value/);
    expect(() => run(scores, { sortColumn: 'score' })).toThrow(/sort/);
    expect(() => run(scores, { sortDir: 'asc' })).toThrow(/sort/);
    expect(() => run(scores, { filterColumn: 'score', filterOp: 'not_empty' as never })).toThrow(/not_empty/);
    expect(firstColumn(run(scores, { filterColumn: 'score', filterOp: 'not-empty' }))).toHaveLength(3);
  });

  it('fails on a bad, over-long or runaway pattern', () => {
    const regex = (filterValue: string, text = scores) => run(text, { filterColumn: 'name', filterOp: 'regex', filterValue });
    expect(firstColumn(regex('^[ab]'))).toEqual(['Ada', 'Bob']);
    expect(() => regex('(')).toThrow(/pattern/);
    expect(() => regex('a'.repeat(201))).toThrow(/200/);
    expect(() => regex('^(a+)+$', `name,x\n${'a'.repeat(40)}!,1`)).toThrow(/too long/);
  });

  it('matches whole characters in a pattern', () => {
    const regex = (filterValue: string, text: string, caseSensitive?: boolean) =>
      run(text, { filterColumn: 'n', filterOp: 'regex', filterValue, caseSensitive }).rows;
    expect(regex('^\\p{L}+$', 'n\nélan\n123\n')).toEqual([['élan']]);
    expect(regex('^.$', 'n\n😀\nab\n')).toEqual([['😀']]);
    expect(regex('^[😀|]$', 'n\n😀\n😃\n')).toEqual([['😀']]);
    expect(regex('^\\u{1F600}$', 'n\n😀\n', true)).toEqual([['😀']]);
    // Without the u flag these are read as something else or accepted by accident, so the error says how to write them.
    for (const bad of ['a\\-b', 'a{', '\\p{Nope}']) expect(() => regex(bad, 'n\na-b\n'), bad).toThrow(/not valid.*Escape/);
  });

  it('compares numbers exactly and reports cells that are not numbers', () => {
    const big = 'id,v\n9007199254740993,1\n9007199254740992,2';
    expect(firstColumn(run(big, { filterColumn: 'id', filterOp: 'gt', filterValue: '9007199254740992' }))).toEqual(['9007199254740993']);
    expect(firstColumn(run(big, { sortColumn: 'id', sortDir: 'asc', sortType: 'number' }))).toEqual(['9007199254740992', '9007199254740993']);
    const mixed = run('n,v\na,5\nb,n/a\nc,', { filterColumn: 'v', filterOp: 'gt', filterValue: '1' });
    expect(mixed.nonNumericCells).toBe(1);
    expect(mixed.warnings.join()).toMatch(/1 cell.*"n\/a"/);
    expect(() => run(scores, { filterColumn: 'score', filterOp: 'gt', filterValue: 'ten' })).toThrow(/"ten"/);
  });

  it('reads decimal commas when told so', () => {
    const opts = { delimiter: ';', filterColumn: 'v', filterOp: 'gt', filterValue: '1,5', decimalSeparator: 'comma' } as const;
    expect(firstColumn(engine.sortFilterCsv('n;v\na;1,4\nb;1,6', opts))).toEqual(['b']);
  });

  it('fails on text in a number sort and puts empty cells lowest', () => {
    expect(() => run('n,v\na,10\nb,x\nc,2', { sortColumn: 'v', sortDir: 'asc', sortType: 'number' })).toThrow(/"x".*record 3/);
    const res = run('n,v\na,10\nb,\nc,-2', { sortColumn: 'v', sortDir: 'asc', sortType: 'number' });
    expect(firstColumn(res)).toEqual(['b', 'c', 'a']);
    expect(res.warnings.join()).toMatch(/empty/);
  });

  it('sorts ISO dates and refuses anything else', () => {
    const sort = (...cells: string[]) =>
      firstColumn(run(`d,n\n${cells.map((c) => `${c},1`).join('\n')}`, { sortColumn: 'd', sortDir: 'asc', sortType: 'date' }));
    expect(sort('2025-03-01', '1969-12-31', '0099-01-01')).toEqual(['0099-01-01', '1969-12-31', '2025-03-01']);
    expect(sort('2025-01-01T10:00:00+02:00', '2025-01-01T09:30:00Z', '2025-01-01T03:00:00.000001-05:00')).toEqual([
      '2025-01-01T10:00:00+02:00', '2025-01-01T03:00:00.000001-05:00', '2025-01-01T09:30:00Z'
    ]);
    expect(() => sort('2025-03-01', '31/12/2024')).toThrow(/"31\/12\/2024"/);
    expect(() => sort('2025-03-01', '2025-02-30')).toThrow(/2025-02-30/);
    expect(() => sort('2025-03-01', '2025-03-01T10:00')).toThrow(/mix/);
    expect(() => sort('2025-03-01T10:00', '2025-03-01T10:00Z')).toThrow(/mix/);
  });

  it('sorts text with one fixed collation and names it', () => {
    const res = run('t,n\nitem10,1\nÉlan,2\nitem2,3\neagle,4', { sortColumn: 't', sortDir: 'asc', sortType: 'text' });
    expect(firstColumn(res)).toEqual(['eagle', 'Élan', 'item2', 'item10']);
    expect(res.textCollation).toMatch(/^en/);
  });
});

describe('splitCsvColumn', () => {
  const run = (text: string, opts: Partial<Parameters<typeof engine.splitCsvColumn>[1]> = {}) =>
    engine.splitCsvColumn(text, { column: 'name', splitBy: ' ', delimiter: ',', ...opts });

  it('gives the worked example', () => {
    const res = run('name\nAda Lovelace', { newColumns: ['first', 'last'], dropOriginal: true });
    expect(res.output).toBe('first,last\nAda,Lovelace');
  });

  it('fails on an unknown column, an empty separator and a part count out of range', () => {
    expect(() => run('name\nx', { column: 'nme' })).toThrow(/"nme"/);
    expect(() => run('name\nx', { splitBy: '' })).toThrow(/separator/);
    for (const maxParts of [1, 13, 2.5]) expect(() => run('name\nx', { maxParts })).toThrow(/2 to 12/);
  });

  it('takes the part count from the new names', () => {
    const res = run('name\na b c d', { newColumns: ['x', 'y', 'z'], dropOriginal: true });
    expect(res.output).toBe('x,y,z\na,b,c d');
    expect(() => run('name\na b', { newColumns: ['x', 'y', 'z'], maxParts: 2 })).toThrow(/3.*2/);
    expect(() => run('name\na b', { newColumns: ['x', ''] })).toThrow(/name/);
  });

  it('keeps the rest of the text as written when a pattern splits', () => {
    expect(run('name\n"a, b;c"', { splitBy: '[,;]\\s*', useRegex: true, dropOriginal: true }).output).toBe('name_1,name_2\na,b;c');
    expect(run('name\ncamelCaseName', { splitBy: '(?=[A-Z])', useRegex: true, maxParts: 3, dropOriginal: true }).output).toBe(
      'name_1,name_2,name_3\ncamel,Case,Name'
    );
  });

  it('fails on bad, over-long, capturing and runaway patterns', () => {
    const regex = (splitBy: string, text = 'name\na-b') => run(text, { splitBy, useRegex: true });
    expect(() => regex('(')).toThrow(/pattern/);
    expect(() => regex('-'.repeat(201))).toThrow(/200/);
    expect(() => regex('(-)')).toThrow(/group/);
    expect(regex('(?:-)').generatedColumns).toEqual(['name_1', 'name_2']);
    expect(() => regex('(?:a+)+$', `name\n${'a'.repeat(40)}!`)).toThrow(/too long/);
  });

  it('splits a large file, with no time limit for a plain separator and several for a pattern', () => {
    const rows = 100_000;
    const text = `id;nom\n${Array.from({ length: rows }, (_, i) => `${i};Zoé Lefèvre ${i}`).join('\n')}`;
    for (const useRegex of [false, true]) {
      timeLimits.length = 0;
      const res = run(text, { delimiter: ';', column: 'nom', newColumns: ['p', 'n'], dropOriginal: true, useRegex });
      expect(res.rowCount).toBe(rows);
      expect(res.output.startsWith('id;p;n\n0;Zoé;Lefèvre 0\n1;Zoé;Lefèvre 1\n')).toBe(true);
      expect(res.output.endsWith('\n99999;Zoé;Lefèvre 99999')).toBe(true);
      if (useRegex) expect(timeLimits.length).toBeGreaterThan(1);
      else expect(timeLimits).toEqual([]);
    }
  });

  it('puts a time limit on patterns only, and names the file size as a possible cause', () => {
    timeLimits.length = 0;
    run('name\na b');
    expect(timeLimits).toEqual([]);
    run('name\na b', { useRegex: true });
    expect(timeLimits).toEqual([1000]);
    const runaway = `name\n${'a'.repeat(40)}!${'\nb'.repeat(200_000)}`;
    expect(() => run(runaway, { splitBy: '(?:a+)+$', useRegex: true })).toThrow(/too long.*smaller file/);
    expect(timeLimits).toEqual([1000, 1000]); // stopped in the first batch of rows
  });

  it('never cuts a character in half', () => {
    const split = (text: string, splitBy: string, opts = {}) => {
      const { output } = run(text, { splitBy, dropOriginal: true, ...opts });
      expect(output).not.toMatch(/\p{Surrogate}/u);
      return output.split('\n')[1];
    };
    expect(split('name\na😃b', '[😀|]', { useRegex: true })).toBe('a😃b,');
    expect(split('name\nx😀y', '(?:)', { useRegex: true, maxParts: 4 })).toBe('x,😀,y');
    expect(split('name\na😃b', '\ud83d')).toBe('a😃b,');
    expect(split('name\na😃b😃c', '😃', { maxParts: 3 })).toBe('a,b,c');
    expect(split('name\na.b', '.')).toBe('a,b');
  });


  it('fails when a new name is already a column', () => {
    expect(() => run('name,last\nAda L,x', { newColumns: ['first', 'last'] })).toThrow(/"last"/);
    expect(() => run('name\nAda L', { newColumns: ['a', 'a'] })).toThrow(/"a"/);
    expect(run('name\nAda L', { newColumns: ['name', 'last'], dropOriginal: true }).output).toBe('name,last\nAda,L');
  });
});

describe('csvToJson', () => {
  const run = (text: string, opts: Parameters<typeof engine.csvToJson>[1] = {}) => engine.csvToJson(text, { delimiter: ',', ...opts });

  it('gives the worked example: values stay text by default', () => {
    expect(run('id,zip\n1,02134', { indent: 0 }).output).toBe('[{"id":"1","zip":"02134"}]');
  });

  it('keeps numbers that would lose digits as text', () => {
    const cells = ['12345678901234567890', '0.12345678901234567890', '1e400', '007', '1.5', '-3', 'true', 'null', ' '];
    const res = run(`v,n\n${cells.map((c) => `${c},1`).join('\n')}`, { parseTypes: true, format: '2d-array' });
    expect(JSON.parse(res.output).slice(1).map((r: unknown[]) => r[0])).toEqual([
      '12345678901234567890', '0.12345678901234567890', '1e400', '007', 1.5, -3, true, null, ' '
    ]);
  });

  it('keeps column and record order when names look like numbers', () => {
    expect(run('name,2024,__proto__\nx,1,2', { indent: 0 }).output).toBe('[{"name":"x","2024":"1","__proto__":"2"}]');
    expect(run('id,v\n10,a\n2,b', { format: 'keyed-object', keyColumn: 'id', indent: 0 }).output).toBe(
      '{"10":{"id":"10","v":"a"},"2":{"id":"2","v":"b"}}'
    );
    expect(run('b,1\nx,y', { format: 'ndjson' }).output).toBe('{"b":"x","1":"y"}');
  });

  it('fails on a missing, unknown or repeated key', () => {
    expect(() => run('id,v\n1,a', { format: 'keyed-object' })).toThrow(/key column/);
    expect(() => run('id,v\n1,a', { format: 'keyed-object', keyColumn: 'di' })).toThrow(/"di"/);
    expect(() => run('id,v\n1,a\n1,b', { format: 'keyed-object', keyColumn: 'id' })).toThrow(/"1".*record 3/);
    expect(() => run('id,v\n1,a', { keyColumn: 'id' })).toThrow(/key column/);
  });

  it('takes a tab indent and refuses options without effect', () => {
    expect(run('a\n1', { indent: '\t' }).output).toBe('[\n\t{\n\t\t"a": "1"\n\t}\n]');
    expect(() => run('a\n1', { indent: 11 })).toThrow(/indent/);
    expect(() => run('a\n1', { format: 'ndjson', indent: 2 })).toThrow(/indent/);
    expect(() => run('a\n1', { format: 'rows' as never })).toThrow(/rows/);
  });

  it('names columns col_1, col_2 without a header, and gives empty results the right shape', () => {
    expect(run('1,2', { hasHeader: false, indent: 0 }).output).toBe('[{"col_1":"1","col_2":"2"}]');
    expect(run('', { format: 'keyed-object', keyColumn: 'id' }).output).toBe('{}');
    expect(run('', { format: 'ndjson' }).output).toBe('');
  });
});

describe('validateCsv', () => {
  const run = (text: string, opts: Parameters<typeof engine.validateCsv>[1] = {}) => engine.validateCsv(text, { delimiter: ',', ...opts });

  it('gives the worked example', () => {
    const res = run('a,b\n1,2\n3');
    expect(res.valid).toBe(false);
    expect(res.errors).toHaveLength(1);
    expect(res.errors[0]).toMatchObject({ row: 3 });
    expect(res.errors[0].message).toMatch(/^Record 3 has 1 field\(s\).*2/);
  });

  it('counts records, not lines', () => {
    expect(run('a,b\n"x\ny",2\n3').errors[0].row).toBe(3);
  });

  it('fails when the minimum is above the maximum or is not a count', () => {
    expect(() => run('a,b', { minColumns: 3, maxColumns: 2 })).toThrow(/3.*2/);
    expect(() => run('a,b', { minColumns: -1 })).toThrow(/minimum/);
    expect(() => run('a,b', { maxColumns: 0 })).toThrow(/maximum/);
  });

  it('warns when only one column is found, and fails when two delimiters fit', () => {
    expect(run('a;b\n1;2').warnings.map((w) => w.message).join()).toMatch(/one column/);
    expect(() => engine.validateCsv('a,b;c\n1,2;3')).toThrow(/delimiter/);
  });

  it('does not check the line "sep=;" as a record', () => {
    const res = engine.validateCsv('sep=;\r\na;b\r\n1;2\r\n3\r\n', { delimiter: ';' });
    expect(res.summary).toMatchObject({ rowCount: 2, colCount: 2, delimiter: ';' });
    expect(res.errors.map((e) => e.row)).toEqual([4]);
    expect(res.errors[0].message).toMatch(/Record 4 has 1/);
    expect(res.warnings.map((w) => w.message).join()).toMatch(/"sep=;"/);
    expect(engine.validateCsv('sep=;\r\n').errors[0].message).toMatch(/empty/);
    expect(engine.validateCsv('sep=;\na;"b', { delimiter: ';' }).errors[0].row).toBe(2);
  });

  it('reports broken quotes and accepts mixed line ends', () => {
    expect(run('a,b\n1,"2').errors[0]).toMatchObject({ row: 2 });
    expect(run('a,b\r\n1,2\n3,4\r\n').valid).toBe(true);
  });
});

describe('statistics', () => {
  const { computeDescriptiveStats, computePercentile, computePercentileRank, computeStdDevDetails } = engine;

  it('gives the worked examples', () => {
    expect(computeDescriptiveStats([1, 2, 3, 10])).toMatchObject({ mean: 4, median: 2.5 });
    const res = computeDescriptiveStats([2, 4, 4, 4, 5, 5, 7, 9])!;
    expect(res).toMatchObject({ mean: 5, median: 4.5, modes: [4], populationStdDev: 2, q1: 4, q3: 5.5 });
    expect(res.sampleStdDev).toBeCloseTo(2.138089935299395, 12); // Python statistics.stdev
    expect(res.skewness).toBeCloseTo(0.65625, 12); // population formulas, Python fractions
    expect(res.excessKurtosis).toBeCloseTo(-0.21875, 12);
  });

  it('adds without losing small values', () => {
    expect(computeDescriptiveStats([1e16, 1, -1e16])).toMatchObject({ sum: 1 });
    expect(computeDescriptiveStats([0.1, 0.2, 0.3])).toMatchObject({ sum: 0.6, mean: 0.2 });
  });

  it('rounds once, at the end, for values near and beyond 2^53', () => {
    // Expected values: Python fractions.Fraction and statistics.
    const big = computeDescriptiveStats([9007199254740992, 1])!;
    expect(big.sumText).toBe('9007199254740993'); // no JavaScript number holds this total
    const close = computeDescriptiveStats([4532015112830366, 4532015112830367, 4532015112830369])!;
    expect(close).toMatchObject({ sampleVariance: 2.3333333333333335, sumOfSquares: 4.666666666666667, sumText: '13596045338491102' });
    expect(close.populationVariance).toBe(1.5555555555555556);
    expect(close.skewness).toBeCloseTo(0.38180177, 7); // the same as for 0, 1, 3
    const pair = [9007199254740991, 9007199254740990];
    expect(computeDescriptiveStats(pair)).toMatchObject({ sampleVariance: 0.5, populationVariance: 0.25, sumText: '18014398509481981' });
    const details = computeStdDevDetails(pair)!;
    expect(details).toMatchObject({ sumOfSquares: 0.5, variance: 0.5, stdDev: 0.7071067811865476 });
    expect(details.rows.map((r) => r.deviation)).toEqual([0.5, -0.5]);
    const [column] = engine.analyzeCsv('n,m\n9007199254740991,0.1\n9007199254740990,0.2', { delimiter: ',' }).columns;
    expect(column.numericStdDev).toBe(0.7071067811865476);
  });

  it('gives decimal results without binary noise', () => {
    expect(computePercentile([0.1, 0.2], 50)).toBe(0.15);
    expect(computePercentile([0.1, 0.7], 30)).toBe(0.28);
    expect(computePercentile([0.1, 0.2], 50, 'midpoint')).toBe(0.15);
    expect(computeDescriptiveStats([0.1, 0.3])).toMatchObject({ sumText: '0.4', range: 0.2, midrange: 0.2, median: 0.2, q1: 0.15, q3: 0.25, iqr: 0.1, lowerFence: 0, upperFence: 0.4 });
    expect(engine.analyzeCsv('a,b\n0.1,x\n0.2,y', { delimiter: ',' }).columns[0].numericMedian).toBe(0.15);
  });

  it('decides from exact values what is an outlier or within a number of deviations', () => {
    // Python fractions: q1 = ...0.125, q3 = ...0.175, iqr = 0.05, fences at ...0.05 and ...0.25.
    expect(computeDescriptiveStats([1000000000000000.2, 1000000000000000.1])).toMatchObject({ iqr: 0.05, outliers: [] });
    // By hand: q1 = 2, q3 = 4, fences at -1 and 7. A value on the fence is inside.
    expect(computeDescriptiveStats([1, 2, 3, 4, 7])).toMatchObject({ lowerFence: -1, upperFence: 7, outliers: [] });
    expect(computeDescriptiveStats([1, 2, 3, 4, 7.000001])!.outliers).toEqual([7.000001]);
    // Two values are always exactly one population deviation from their mean.
    for (const pair of [[0, 0.07], [0.1, 0.4], [1000000000000000.2, 1000000000000000.1]]) {
      expect(computeStdDevDetails(pair, { mode: 'population' })).toMatchObject({ within1SigmaPct: 100, within2SigmaPct: 100 });
    }
    // Mean 0, sample variance 1: the outer two are exactly on the first band.
    expect(computeStdDevDetails([-0.1, 0, 0.1])).toMatchObject({ within1SigmaPct: 100 });
    expect(computeStdDevDetails([1, 2, 3, 4, 100])).toMatchObject({ within1SigmaPct: 80, within2SigmaPct: 100 });
    expect(computeStdDevDetails([5, 5])).toMatchObject({ within1SigmaPct: 100 });
  });

  it('fails when a value or a total is not finite', () => {
    expect(() => computeDescriptiveStats([1, NaN])).toThrow(/finite/);
    expect(() => computeDescriptiveStats([1, Infinity])).toThrow(/finite/);
    expect(() => computeDescriptiveStats([1.7e308, 1.7e308])).toThrow(/too large/);
    expect(() => computeDescriptiveStats([1e200, -1e200])).toThrow(/too large/);
    expect(() => computeDescriptiveStats([1e-200, 2e-200])).toThrow(/too small/);
  });

  it('has no sample deviation for a single value', () => {
    expect(computeDescriptiveStats([5])).toMatchObject({ sampleStdDev: null, populationStdDev: 0 });
    expect(() => computeStdDevDetails([5])).toThrow(/two values/);
    expect(computeStdDevDetails([5], { mode: 'population' })!.stdDev).toBe(0);
  });

  it('fails on a percentile outside 0 to 100', () => {
    for (const p of [-1, 100.5, NaN]) expect(() => computePercentile([1, 2], p)).toThrow(/0 to 100/);
    expect(() => computePercentile([1, 2], 50, 'nearest_position' as never)).toThrow(/nearest_position/);
    expect(() => computePercentile([], 50)).toThrow(/at least one/);
    expect(() => computePercentile([1, NaN], 50)).toThrow(/finite/);
  });

  it('interpolates exactly and does not slip to the next position', () => {
    const data = [15, 20, 35, 40, 50];
    expect(computePercentile(data, 40)).toBe(29);
    expect(computePercentile(data, 40, 'nearest')).toBe(35);
    const hundred = Array.from({ length: 101 }, (_, i) => i);
    for (const method of ['linear', 'nearest', 'lower', 'higher', 'midpoint'] as const) {
      expect(computePercentile(hundred, 28, method)).toBe(28);
    }
    expect(computePercentile([-1.7e308, 1.7e308], 50)).toBe(0);
  });

  it('ranks a score, and fails without values or score', () => {
    expect(computePercentileRank([15, 20, 35, 40, 50], 35)).toMatchObject({ rankInclusive: 50, rankExclusive: 40 });
    expect(() => computePercentileRank([], 1)).toThrow(/at least one/);
    expect(() => computePercentileRank([1], NaN)).toThrow(/finite/);
  });
});

describe('empty tables', () => {
  it('says that the CSV is empty when a column is asked for', () => {
    expect(() => engine.sortFilterCsv('', { sortColumn: 'a', sortDir: 'asc' })).toThrow(/CSV is empty/);
    expect(() => engine.splitCsvColumn('\n', { column: 'a', splitBy: ' ' })).toThrow(/CSV is empty/);
  });

  it('fails on JSON rows without any field instead of writing blank lines', () => {
    expect(() => engine.jsonToCsv('[{},{}]')).toThrow(/no fields/);
    expect(engine.jsonToCsv('[]')).toMatchObject({ output: '', rows: [] });
  });
});
