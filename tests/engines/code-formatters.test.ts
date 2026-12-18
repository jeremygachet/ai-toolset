import { describe, expect, it } from 'vitest';
import * as engine from '../../vendor/jellykit/engines/code-formatters';

const { escapeJsonString, flattenJson, minifyJson, sortJsonKeys, unescapeJsonString, unflattenJson } = engine;

describe('minifyJson and sortJsonKeys', () => {
  it('keeps every number and string as written', () => {
    expect(minifyJson('{\n  "app": "x y",\n  "n": [1, 2.50]\n}')).toBe('{"app":"x y","n":[1,2.50]}');
    expect(minifyJson('{"b": 12345678901234567890, "2": 1e400}')).toBe('{"b":12345678901234567890,"2":1e400}');
    expect(() => minifyJson('{"a":1,"a":2}')).toThrow(/Duplicate key/);
  });

  it('sorts number-like keys by code unit and keeps __proto__', () => {
    expect(sortJsonKeys('{"b":1,"10":2,"2":3,"__proto__":4.0}', { indent: 0 })).toBe('{"10":2,"2":3,"__proto__":4.0,"b":1}');
    expect(sortJsonKeys('{"b":1,"10":2,"2":3}', { order: 'desc', indent: '\t' })).toBe('{\n\t"b": 1,\n\t"2": 3,\n\t"10": 2\n}');
    expect(sortJsonKeys('{"b":1,"a":{"d":1,"c":2}}', { indent: 0 })).toBe('{"a":{"c":2,"d":1},"b":1}');
    expect(sortJsonKeys('{"b":1,"a":{"d":1,"c":2}}', { indent: 0, deep: false })).toBe('{"a":{"d":1,"c":2},"b":1}');
  });
});

describe('escapeJsonString and unescapeJsonString', () => {
  it('gives the worked example and its reverse', () => {
    expect(escapeJsonString('She said "hi"\n\tBye')).toBe('She said \\"hi\\"\\n\\tBye');
    expect(unescapeJsonString('She said \\"hi\\"\\n\\tBye')).toBe('She said "hi"\n\tBye');
  });

  it('gives back blank and accented text unchanged', () => {
    for (const text of [' ', '\n', 'e\u0301 é 👩‍👧 \u2028', '\uFEFFx']) expect(unescapeJsonString(escapeJsonString(text))).toBe(text);
  });

  it('fails on half of a surrogate pair', () => {
    expect(() => unescapeJsonString('\\ud800')).toThrow(/surrogate/);
    expect(() => unescapeJsonString('"a\\udc00"')).toThrow(/surrogate/);
    expect(unescapeJsonString('\\ud83d\\ude00')).toBe('😀');
  });

  it('ignores one line break at the end of the input', () => {
    expect(unescapeJsonString('a\\tb\n')).toBe('a\tb');
    expect(unescapeJsonString('a\\tb\r\n')).toBe('a\tb');
    expect(() => unescapeJsonString('a\n\n')).toThrow();
    expect(() => unescapeJsonString('a\nb')).toThrow();
  });
});

describe('flattenJson', () => {
  const flat = (text: string, delimiter?: string) => flattenJson(text, { indent: 0, delimiter });

  it('gives the worked example', () => {
    expect(flat('{"a":{"b":[1,2]}}')).toBe('{"a.b.0":1,"a.b.1":2}');
  });

  it('keeps numbers, key order and empty containers', () => {
    expect(flat('{"b":{"2":12345678901234567890,"1":1.0},"1":{},"c":[]}')).toBe('{"b.2":12345678901234567890,"b.1":1.0,"1":{},"c":[]}');
    expect(() => flat('{"a":1,"a":2}')).toThrow(/Duplicate key/);
  });

  it('fails when a key contains the separator', () => {
    expect(() => flat('{"a.b":1,"a":{"b":2}}')).toThrow(/"a\.b".*separator/);
    expect(flat('{"a.b":1,"a":{"b":2}}', '/')).toBe('{"a.b":1,"a/b":2}');
  });

  it('keeps the prefix of an empty key', () => {
    expect(flat('{"":{"a":1},"a":2}')).toBe('{".a":1,"a":2}');
    expect(flat('{"":{}}')).toBe('{"":{}}');
  });

  it('fails on a value that has no keys, and on an empty separator', () => {
    for (const text of ['1', '"x"', 'null']) expect(() => flat(text)).toThrow(/object or an array/);
    expect(() => flat('{"a":1}', '')).toThrow(/empty/);
    expect([flat('{}'), flat('[]'), flat('[[],1]')]).toEqual(['{}', '[]', '{"0":[],"1":1}']);
  });
});

describe('unflattenJson', () => {
  const nest = (text: string, delimiter?: string) => unflattenJson(text, { indent: 0, delimiter });

  it('gives the worked example', () => {
    expect(nest('{"a.b.0":1,"a.b.1":2}')).toBe('{"a":{"b":[1,2]}}');
  });

  it('is the reverse of flattenJson', () => {
    for (const text of ['{"a":{"b":[{"c":1.0},[2,[]]],"":{"x":null}},"2024":12345678901234567890}', '[1,{"a":[]}]', '{"a":{"10":1,"9":2}}']) {
      expect(nest(flattenJson(text))).toBe(text);
    }
  });

  it('puts list items in index order', () => {
    expect(nest('{"a.1":"y","a.0":"x"}')).toBe('{"a":["x","y"]}');
  });

  it('fails on a gap in a list and never builds a huge one', () => {
    expect(() => nest('{"a.0":1,"a.2":3}')).toThrow(/"a".*missing.*1/);
    expect(nest('{"a.999999999":1}')).toBe('{"a":{"999999999":1}}');
  });

  it('keeps number keys that are not list positions as keys, and says so', () => {
    expect(nest('{"2024":1,"2025":2}')).toBe('{"2024":1,"2025":2}');
    const res = engine.unflattenJsonWithWarnings('{"y.2024":1}', { indent: 0 });
    expect(res.output).toBe('{"y":{"2024":1}}');
    expect(res.warnings.join()).toMatch(/"y".*object/);
    expect(engine.unflattenJsonWithWarnings('{"a.0":1}').warnings).toEqual([]);
  });

  it('fails when a key is both a value and a parent, in either order', () => {
    expect(() => nest('{"a":1,"a.b":2}')).toThrow(/"a"/);
    expect(() => nest('{"a.b":2,"a":1}')).toThrow(/"a"/);
    expect(() => nest('{"a":{},"a.b":2}')).toThrow(/"a"/);
  });

  it('fails on input that is not an object, duplicate keys and unsafe keys', () => {
    for (const text of ['[1]', '1', 'null']) expect(() => nest(text)).toThrow(/object/);
    expect(() => nest('{"a":1,"a":2}')).toThrow(/Duplicate key/);
    expect(() => nest('{"__proto__.x":1}')).toThrow(/Unsafe property key/);
  });
});
