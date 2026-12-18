import { describe, expect, it } from 'vitest';
import * as engine from '../../vendor/jellykit/engines/csv-json-engine';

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
