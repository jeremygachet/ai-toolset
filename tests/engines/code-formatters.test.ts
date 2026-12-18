import { describe, expect, it } from 'vitest';
import * as engine from '../../vendor/jellykit/engines/code-formatters';

const { escapeJsonString, evaluateJsonPath, flattenJson, jsonToTypeScript, minifyJson, sortJsonKeys, unescapeJsonString, unflattenJson } = engine;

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

  it('says when number keys from 0 cannot be told apart from a list', () => {
    const { output, warnings } = engine.flattenJsonWithWarnings('{"a":{"1":"y","0":"x"},"b":[1],"c":{"0":1,"2":2},"d":{}}', { indent: 0 });
    expect(output).toBe('{"a.1":"y","a.0":"x","b.0":1,"c.0":1,"c.2":2,"d":{}}');
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/"a".*list/);
    expect(engine.flattenJsonWithWarnings('{"0":1}').warnings.join()).toMatch(/top level.*list/);
    expect(engine.flattenJsonWithWarnings('[{"x":[1]}]').warnings).toEqual([]);
    const back = engine.unflattenJsonWithWarnings(flattenJson('{"a":{"0":"x","1":"y"},"b":1}'), { indent: 0 });
    expect(back.output).toBe('{"a":["x","y"],"b":1}');
    expect(back.assumptions.join()).toMatch(/list: "a"/);
    expect(engine.unflattenJsonWithWarnings('{"a.b":1}').assumptions).toEqual([]);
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

describe('evaluateJsonPath', () => {
  const query = (doc: unknown, path: string) => evaluateJsonPath(JSON.stringify(doc), path).matches;
  const books = { books: [{ t: 'A', p: 25 }, { t: 'B', p: 42 }] };

  it('gives the worked example', () => {
    const res = evaluateJsonPath(JSON.stringify(books), '$.books[?(@.p < 30)].t');
    expect([res.matches, res.count]).toEqual([['A'], 1]);
  });

  it('stops on duplicate keys and inexact numbers', () => {
    expect(() => evaluateJsonPath('{"a":1,"a":2}', '$.a')).toThrow(/Duplicate key/);
    expect(() => evaluateJsonPath('{"a":9007199254740993}', '$.a')).toThrow(/exactly/);
    expect(() => query([{ a: 1 }], '$[?@.a == 9007199254740993]')).toThrow(/exactly/);
  });

  it('fails on syntax it does not support instead of matching nothing', () => {
    for (const path of [
      '$.books.length()', '$.books[?length(@.t) == 1]', "$.books[?match(@.t, 'A')]", '$.books[(@.length-1)]', '$.books[t]',
      '$[books]', '$.books[0,]', '$.books[,0]', '$.books[0 1]', '$.books[01]', '$.books[-0]', '$.books[1:2:3:4]', '$.a b', '$.', '$..', '$.books[',
      "$['a", '$.books[?]', '$.books[?(@.p <)]', '$.books[?@.p = 1]', '$.books[?@.p < 30 and @.t]', '$.books[?(@.p < 30]', '$.books[?true]',
      "$.books[?'x']", '$.books[?@.p == x]', '$.books[?!@.p == 1]', '$.books[?@[*] == 1]', "$['\\x']", '$.2024', 'books[]', '$x'
    ]) {
      expect(() => query({ empty: [] }, path), path).toThrow(/JSONPath/);
    }
  });

  it('follows RFC 9535 in comparisons', () => {
    // RFC 9535 section 2.3.5.3, table 11
    const doc = { obj: { x: 'y' }, arr: [2, 3] };
    const holds = (comparison: string) => query({ ...doc, probe: [1] }, `$.probe[?${comparison}]`).length === 1;
    for (const [comparison, expected] of [
      ['$.absent1 == $.absent2', true], ['$.absent1 <= $.absent2', true], ["$.absent == 'g'", false], ['$.absent1 != $.absent2', false],
      ["$.absent != 'g'", true], ['1 <= 2', true], ['1 > 2', false], ["13 == '13'", false], ["'a' <= 'b'", true], ["'a' > 'b'", false],
      ['$.obj == $.arr', false], ['$.obj != $.arr', true], ['$.obj == $.obj', true], ['$.obj != $.obj', false], ['$.arr == $.arr', true],
      ['$.obj == 17', false], ['$.obj != 17', true], ['$.obj <= $.arr', false], ['$.obj < $.arr', false], ['$.obj <= $.obj', true],
      ['$.arr <= $.arr', true], ["1 <= $.arr", false], ["1 >= $.arr", false], ['1 > $.arr', false], ['1 < $.arr', false], ['true <= true', true],
      ['true > true', false], ["2 < '10'", false], ['1.0 == 1', true], ['1e2 == 100', true], ["'\uFB01' < '\u{1F600}'", true]
    ] as const) {
      expect([comparison, holds(comparison)]).toEqual([comparison, expected]);
    }
  });

  it('counts a field that holds null or false as present', () => {
    const doc = [{ a: null }, { a: false }, { b: 1 }, { a: 0 }];
    expect(query(doc, '$[?@.a]')).toEqual([{ a: null }, { a: false }, { a: 0 }]);
    expect(query(doc, '$[?!@.a]')).toEqual([{ b: 1 }]);
    expect(query(doc, '$[?(@.a != 0)]')).toEqual([{ a: null }, { a: false }, { b: 1 }]);
  });

  it('gives the results of the RFC 9535 examples', () => {
    const seg = { o: { j: 1, k: 2 }, a: [5, 3, [{ j: 4 }, { k: 6 }]] }; // section 2.5.2.3
    expect(query(seg, '$..j')).toEqual([1, 4]);
    expect(query(seg, '$..[0]')).toEqual([5, { j: 4 }]);
    expect(query(seg, '$..*')).toEqual([{ j: 1, k: 2 }, [5, 3, [{ j: 4 }, { k: 6 }]], 1, 2, 5, 3, [{ j: 4 }, { k: 6 }], { j: 4 }, { k: 6 }, 4, 6]);
    expect(query(seg, '$..o')).toEqual([{ j: 1, k: 2 }]);
    expect(query(seg, '$.a..[0, 1]')).toEqual([5, 3, { j: 4 }, { k: 6 }]);
    const letters = ['a', 'b', 'c', 'd', 'e', 'f', 'g']; // section 2.3.4.3
    expect(query(letters, '$[1:3]')).toEqual(['b', 'c']);
    expect(query(letters, '$[5:]')).toEqual(['f', 'g']);
    expect(query(letters, '$[1:5:2]')).toEqual(['b', 'd']);
    expect(query(letters, '$[5:1:-2]')).toEqual(['f', 'd']);
    expect(query(letters, '$[::-1]')).toEqual([...letters].reverse());
    expect(query(letters, '$[0:2, 5]')).toEqual(['a', 'b', 'f']);
    expect(query(letters, '$[0, 0]')).toEqual(['a', 'a']);
    const names = { o: { 'j j': { 'k.k': 3 } }, "'": { '@': 2 } }; // section 2.3.1.3
    expect(query(names, "$.o['j j']['k.k']")).toEqual([3]);
    expect(query(names, '$["\'"]["@"]')).toEqual([2]);
    const filter = { a: [3, 5, 1, 2, 4, 6, { b: 'j' }, { b: 'k' }, { b: {} }, { b: 'kilo' }], o: { p: 1, q: 2, r: 3, s: 5, t: { u: 6 } }, e: 'f' };
    expect(query(filter, "$.a[?@.b == 'kilo']")).toEqual([{ b: 'kilo' }]); // section 2.3.5.3, table 12
    expect(query(filter, "$.a[?(@.b == 'kilo')]")).toEqual([{ b: 'kilo' }]);
    expect(query(filter, '$.a[?@>3.5]')).toEqual([5, 4, 6]);
    expect(query(filter, '$[?@.*]')).toEqual([filter.a, filter.o]);
    expect(query(filter, '$[?@[?@.b]]')).toEqual([filter.a]);
    expect(query(filter, '$.o[?@<3, ?@<3]')).toEqual([1, 2, 1, 2]);
    expect(query(filter, '$.a[?@<2 || @.b == "k"]')).toEqual([1, { b: 'k' }]);
    expect(query(filter, '$.o[?@>1 && @<4]')).toEqual([2, 3]);
    expect(query(filter, '$.o[?@.u || @.x]')).toEqual([{ u: 6 }]);
    expect(query(filter, '$.a[?@.b == $.x]')).toEqual([3, 5, 1, 2, 4, 6]);
    expect(query(filter, '$.a[?@ == @]')).toEqual(filter.a);
  });

  it('reads escapes and non-Latin names', () => {
    expect(query({ é: 1, 'a\tb': 2, 日本: { x: 3 }, 'first-name': 4 }, "$['\\u00e9','a\\tb']")).toEqual([1, 2]);
    expect(query({ 日本: { x: 3 }, 'first-name': 4 }, '$.日本.x')).toEqual([3]);
    expect(query({ 'first-name': 4 }, '$.first-name')).toEqual([4]);
    expect(query({ '😀': 5 }, "$['\\ud83d\\ude00']")).toEqual([5]);
  });

  it('matches regular expressions with brackets and stops runaway ones', () => {
    expect(query(books, '$.books[?(@.t =~ /^[A]$/)].p')).toEqual([25]);
    expect(query(books, '$.books[?(@.t =~ /^[^A,)]$/i)].p')).toEqual([42]);
    expect(query([5, '5'], '$[?@ =~ /5/]')).toEqual(['5']);
    expect(() => query(books, '$.books[?@.t =~ /(/]')).toThrow(/pattern/);
    expect(() => query(['a'.repeat(40) + '!'], '$[?@ =~ /^(a+)+$/]')).toThrow(/too long/);
  });

  it('matches whole characters in a regular expression', () => {
    expect(query(['élan', '123'], '$[?@ =~ /^\\p{L}+$/]')).toEqual(['élan']);
    expect(query(['😀', 'ab'], '$[?@ =~ /^.$/]')).toEqual(['😀']);
    expect(query(['😀', '😃'], '$[?@ =~ /^[😀]$/i]')).toEqual(['😀']);
    expect(query(['😀', '😃'], '$[?@ =~ /^[😀]$/u]')).toEqual(['😀']);
    expect(query(['😀', 'a'], '$[?@ =~ /^[\\p{L}--[b]]$/v]')).toEqual(['a']);
  });

  it('handles very long lists', () => {
    const long = Array.from({ length: 300000 }, (_, i) => i);
    expect(query({ a: long }, '$.a[*]')).toHaveLength(300000);
    expect(query({ a: long }, '$..*')).toHaveLength(300001);
  });
});

describe('jsonToTypeScript', () => {
  it('gives the worked example', () => {
    expect(jsonToTypeScript('{"id":1,"name":"Ada","tags":["dev"]}', { rootName: 'User' })).toBe(
      'export interface User {\n  id: number;\n  name: string;\n  tags: string[];\n}'
    );
  });

  it('fails on a root name TypeScript cannot use, and keeps a valid one as given', () => {
    for (const rootName of ['my-type', '2Fast', 'a b', '', 'string', 'class', 'any', 'User!']) {
      expect(() => jsonToTypeScript('{"a":1}', { rootName }), rootName).toThrow(/root name/i);
    }
    expect(jsonToTypeScript('{"a":1}', { rootName: 'Élève' })).toContain('interface Élève {');
    expect(jsonToTypeScript('{"a":1}', { rootName: 'user_v2' })).toContain('interface user_v2 {');
    expect(jsonToTypeScript('{"a":1}')).toContain('interface Root {');
  });

  it('keeps accents in the names of nested types', () => {
    const out = jsonToTypeScript('{"données":{"a":1},"日本":{"b":1}}');
    expect(out).toContain('interface RootDonnées {');
    expect(out).toContain('interface Root日本 {');
  });

  it('handles very long lists and stops on duplicate keys', () => {
    const long = JSON.stringify({ a: Array.from({ length: 300000 }, (_, i) => i) });
    expect(jsonToTypeScript(long)).toContain('a: number[];');
    expect(() => jsonToTypeScript('{"a":1,"a":"x"}')).toThrow(/Duplicate key/);
    expect(jsonToTypeScript('{"a":12345678901234567890}')).toContain('a: number;');
  });

  it('marks null fields optional only when asked', () => {
    expect(jsonToTypeScript('{"a":null}')).toContain('a: null;');
    expect(jsonToTypeScript('{"a":null}', { optionalNullables: true })).toContain('a?: null;');
  });
});

describe('runCodeFormatterTool', () => {
  it('still runs the JSON samples of the site', () => {
    const opts = {
      indentChoice: '2', jsonPathExpr: '$', delimiter: '.', sortOrder: 'asc', deepSort: true, wrapQuotes: false, tsRootName: 'Root', tsUseType: false
    } as unknown as engine.M42RunOptions;
    for (const slug of ['json-escape', 'json-unescape', 'json-flatten', 'json-unflatten', 'json-minifier', 'json-sort-keys', 'json-path', 'json-to-typescript']) {
      const spec = engine.M42_TOOL_SPECS[slug];
      const res = engine.runCodeFormatterTool(slug, spec.sample, { ...opts, jsonPathExpr: spec.samplePath ?? '$' });
      expect([slug, res.error]).toEqual([slug, null]);
      expect(res.output.length).toBeGreaterThan(0);
    }
  });
});
