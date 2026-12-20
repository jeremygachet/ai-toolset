import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import { Validator } from '@cfworker/json-schema';
import { validator } from '@exodus/schemasafe';
import { cold, random, warm, weigh } from './lib.mjs';
import { check as ownCheck } from './own-check.mjs';
import { codeFact, packageFact } from './pkg-facts.mjs';

const ROOT = new URL('../', import.meta.url);

async function loadProject() {
  const { outputFiles } = await build({
    stdin: { contents: "export { families } from './src/tools/index'; export { allFields } from './src/lib/operation'; export { validateJsonSchema } from './vendor/jellykit/engines/csv-json-engine';", resolveDir: fileURLToPath(ROOT), loader: 'ts' },
    bundle: true, write: false, platform: 'node', format: 'esm', logLevel: 'error', external: ['pdfjs-dist', 'pdfjs-dist/*'],
    banner: { js: `import { createRequire as makeRequireOfBench } from 'node:module'; const require = makeRequireOfBench(${JSON.stringify(import.meta.url)});` }
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
}

const attempt = (run, ...args) => {
  try {
    return run(...args);
  } catch (error) {
    return { threw: `${error.name}: ${String(error.message).slice(0, 80)}` };
  }
};
const show = (value) => JSON.stringify(value)?.slice(0, 150);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const countFunctionCalls = (run) => {
  const Real = globalThis.Function;
  let count = 0;
  globalThis.Function = new Proxy(Real, { construct: (target, args) => (count++, Reflect.construct(target, args)) });
  try { run(); } finally { globalThis.Function = Real; }
  return count;
};

// Job 1: the arguments of a call (src/lib/execute.ts checkArgs)

const argsSchema = (operation, allFields) => ({ type: 'object', properties: allFields(operation), required: operation.required, additionalProperties: false });

const escaped = (key) => key.replaceAll('~', '~0').replaceAll('/', '~1');
const decoded = (path) => { try { return decodeURIComponent(path.slice(1)); } catch { return path.slice(1); } };
const normalise = {
  ajv: (errors) => errors.map(({ instancePath, keyword, params }) => `${instancePath}${keyword === 'required' ? `/${escaped(params.missingProperty)}` : keyword === 'additionalProperties' ? `/${escaped(params.additionalProperty)}` : ''}|${keyword}`),
  cfworker: (errors) => errors.flatMap(({ instanceLocation, keyword, error }) => (['properties', 'items', 'additionalProperties'].includes(keyword) ? [] : [`${decoded(instanceLocation)}${keyword === 'required' ? `/${escaped(/"(.*)"/.exec(error)[1])}` : ''}|${keyword === 'false' ? 'additionalProperties' : keyword}`])),
  schemasafe: (errors) => errors.map(({ keywordLocation, instanceLocation }) => `${decoded(instanceLocation)}|${keywordLocation.split('/').at(-1)}`)
};

const checkers = {
  ajv: (schema) => {
    const ajv = new Ajv({ allErrors: true, strict: true, allowUnionTypes: true });
    ajv.addKeyword('card');
    const validate = ajv.compile(schema);
    return (args) => (validate(args) ? [] : validate.errors);
  },
  cfworker: (schema) => {
    const check = new Validator(schema, '7', false);
    return (args) => check.validate(args).errors;
  },
  schemasafe: (schema) => {
    const validate = validator(schema, { includeErrors: true, allErrors: true, allowUnusedKeywords: true });
    return (args) => (validate(args) ? [] : validate.errors);
  },
  own: (schema) => (args) => ownCheck(schema, args)
};
const asSet = (name, errors) => [...new Set(normalise[name === 'own' ? 'ajv' : name](errors))].sort();

const WRONG = [null, true, 'zz', 5, 1.5, [], {}];
const matches = (type, value) => (type === 'integer' ? Number.isInteger(value) : type === 'number' ? typeof value === 'number' : type === 'array' ? Array.isArray(value) : type === 'object' ? value !== null && typeof value === 'object' && !Array.isArray(value) : value !== null && typeof value === type);
const length = (text) => [...text].length;

/** What a field accepts, from its numbers and lengths alone: the answer is known before any library is asked. */
const numberOk = (f, x) => (f.minimum === undefined || x >= f.minimum) && (f.maximum === undefined || x <= f.maximum) && (f.exclusiveMinimum === undefined || x > f.exclusiveMinimum) && [].concat(f.type).some((t) => matches(t, x));
const textOk = (f, s) => (f.minLength === undefined || length(s) >= f.minLength) && (f.maxLength === undefined || length(s) <= f.maxLength) && (f.pattern === undefined || new RegExp(f.pattern, 'u').test(s));

function sample(f) {
  const type = [].concat(f.type ?? 'string')[0];
  if (f.enum) return f.enum[0];
  if (type === 'string') return f.pattern ? '#a1B2c3' : 'a'.repeat(Math.max(1, f.minLength ?? 1));
  if (type === 'number' || type === 'integer') return f.minimum ?? (f.exclusiveMinimum === undefined ? Math.min(1, f.maximum ?? 1) : f.exclusiveMinimum + 1);
  if (type === 'boolean') return true;
  if (type === 'array') return Array.from({ length: f.minItems ?? 0 }, () => (f.items ? sample(f.items) : 'a'));
  return Object.fromEntries((f.required ?? []).map((name) => [name, sample(f.properties[name])]));
}

const UNKNOWN = ['zz_unknown', '__proto__', 'constructor', 'toString', 'hasOwnProperty', '', 'valueOf', 'Text', ' ', 'a/b', 'zz_1', 'zz_2', 'zz_3', 'zz_4', 'zz_5', 'prototype'];
const withKey = (object, key) => JSON.parse(`{${JSON.stringify(key)}:1${Object.keys(object).length ? ',' : ''}${JSON.stringify(object).slice(1)}`);

/** Values built from a valid one, each with the verdict that its construction gives. */
function variants(f, value, at, top = false) {
  const out = [];
  const bad = (name, v) => out.push({ name: `${at} ${name}`, value: v, valid: false });
  const good = (name, v) => out.push({ name: `${at} ${name}`, value: v, valid: true });
  const types = [].concat(f.type ?? []);
  for (const wrong of WRONG.filter((w) => types.length && !types.some((t) => matches(t, w))).slice(0, top ? 0 : 3)) bad(`wrong type ${show(wrong)}`, wrong);
  if (f.enum) {
    bad('outside the enum', typeof f.enum[0] === 'number' ? 987654321 : 'zz_not_in_enum');
    if (Object.keys(f).every((k) => ['type', 'enum', 'description', 'card'].includes(k))) f.enum.slice(0, 3).forEach((m) => good(`enum member ${m}`, m));
  }
  if (typeof value === 'number') {
    if (f.minimum !== undefined) { bad('below minimum', f.minimum - 1); if (numberOk(f, f.minimum)) good('at minimum', f.minimum); }
    if (f.maximum !== undefined) { bad('above maximum', f.maximum + 1); if (numberOk(f, f.maximum)) good('at maximum', f.maximum); }
    if (f.exclusiveMinimum !== undefined) { bad('at the exclusive minimum', f.exclusiveMinimum); if (numberOk(f, f.exclusiveMinimum + 1)) good('just above the exclusive minimum', f.exclusiveMinimum + 1); }
    if (types.length && !types.includes('number')) bad('a fraction', 2.5);
  }
  if (typeof value === 'string') {
    if (f.minLength > 0) { bad('too short', 'a'.repeat(f.minLength - 1)); bad('too short, emoji', '😀'.repeat(f.minLength - 1)); if (textOk(f, '😀'.repeat(f.minLength)) && !f.enum) good('minimum length of emoji', '😀'.repeat(f.minLength)); }
    if (f.maxLength !== undefined) { bad('too long', 'a'.repeat(f.maxLength + 1)); bad('too long, emoji', '😀'.repeat(f.maxLength + 1)); if (textOk(f, '😀'.repeat(f.maxLength)) && !f.enum) good('maximum length of emoji', '😀'.repeat(f.maxLength)); }
    if (f.pattern) { bad('pattern', 'not-a-colour'); if (textOk(f, '#a1B2c3')) good('pattern met', '#a1B2c3'); }
  }
  if (Array.isArray(value)) {
    if (f.minItems > 0) { bad('too few items', value.slice(0, f.minItems - 1)); good('minimum items', value.slice(0, f.minItems)); }
    if (f.maxItems !== undefined && value.length) { bad('too many items', Array(f.maxItems + 1).fill(value[0])); if ((f.minItems ?? 0) <= f.maxItems) good('maximum items', Array(f.maxItems).fill(value[0])); }
    if (f.items && value.length) for (const v of variants(f.items, value[0], `${at}[0]`)) out.push({ ...v, value: [v.value, ...value.slice(1)] });
  }
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const name of f.required ?? []) if (name in value) bad(`without ${name}`, Object.fromEntries(Object.entries(value).filter(([k]) => k !== name)));
    for (const name of Object.keys(value)) if (!f.required?.includes(name)) good(`without optional ${name}`, Object.fromEntries(Object.entries(value).filter(([k]) => k !== name)));
    if (f.additionalProperties === false) for (const key of UNKNOWN.slice(0, top ? UNKNOWN.length : 3)) if (!Object.hasOwn(f.properties ?? {}, key)) bad(`unknown key ${show(key)}`, withKey(value, key));
    if (typeof f.additionalProperties === 'object') for (const wrong of WRONG.filter((w) => ![].concat(f.additionalProperties.type).some((t) => matches(t, w))).slice(0, 2)) bad(`extra key of wrong type ${show(wrong)}`, { ...value, zz_extra: wrong });
    for (const [name, field] of Object.entries(f.properties ?? {})) {
      if (!(name in value)) continue;
      for (const v of variants(field, value[name], `${at}.${name}`)) out.push({ ...v, value: { ...value, [name]: v.value } });
    }
  }
  return out;
}

function makeMutants(operations, allFields) {
  const rnd = random(31);
  return operations.map((operation) => {
    const fields = allFields(operation);
    const schema = argsSchema(operation, allFields);
    const valid = checkers.ajv(schema);
    let rich = { ...operation.example };
    let dropped = 0;
    for (const [name, field] of Object.entries(fields)) {
      if (name in rich) continue;
      const next = { ...rich, [name]: sample(field) };
      if (valid(next).length === 0) rich = next;
      else dropped++;
    }
    const all = [{ name: 'the example', value: operation.example, valid: true }, { name: 'with every field', value: rich, valid: true }, ...variants(schema, rich, '', true)];
    const unique = [...new Map(all.map((m) => [JSON.stringify(m.value), m])).values()];
    const shuffled = unique.slice(1).map((m) => [rnd(1e6), m]).sort((a, b) => a[0] - b[0]).map(([, m]) => m);
    return { operation, schema, mutants: [unique[0], ...shuffled.slice(0, 69)], dropped, available: unique.length };
  });
}

function judgeArgs(project) {
  const operations = project.families.flatMap((family) => family.operations);
  const prepared = makeMutants(operations, project.allFields);
  const results = {};
  for (const name of Object.keys(checkers)) {
    const run = { passed: 0, total: 0, wrong: [], refusedWrongly: 0, acceptedWrongly: 0, compile: [] };
    results[name] = run;
    for (const { operation, schema, mutants } of prepared) {
      const check = attempt(checkers[name], schema);
      if (check.threw) { run.compile.push(`${operation.name}: ${check.threw}`); run.total += mutants.length; continue; }
      for (const m of mutants) {
        const errors = attempt(check, m.value);
        const accepted = !errors.threw && errors.length === 0;
        run.total++;
        if (accepted === m.valid) run.passed++;
        else {
          run[accepted ? 'acceptedWrongly' : 'refusedWrongly']++;
          if (run.wrong.length < 4) run.wrong.push(`${operation.name} ${m.name}: args ${show(m.value)} should be ${m.valid ? 'accepted' : 'refused'}, ${errors.threw ?? (accepted ? 'accepted' : `refused with ${show(errors)}`)}`);
        }
      }
    }
  }
  return { prepared, results };
}

/** Same verdict and same error set as ajv, on every mutant of every operation. */
function against(prepared, name) {
  const verdict = [];
  const errorSet = [];
  let exact = 0;
  let refused = 0;
  let sameOrder = 0;
  let fewer = 0;
  for (const { operation, schema, mutants } of prepared) {
    const reference = checkers.ajv(schema);
    const check = attempt(checkers[name], schema);
    if (check.threw) continue;
    for (const m of mutants) {
      const a = reference(m.value);
      const b = attempt(check, m.value);
      if (b.threw) { verdict.push(`${operation.name} ${m.name}: threw ${b.threw}`); continue; }
      if ((a.length === 0) !== (b.length === 0)) verdict.push(`${operation.name} ${m.name}: args ${show(m.value)}: ajv ${a.length ? 'refuses' : 'accepts'}, ${name} ${b.length ? 'refuses' : 'accepts'}`);
      else if (a.length) {
        refused++;
        const sa = asSet('ajv', a);
        const sb = asSet(name, b);
        if (!same(sa, sb) && sb.every((key) => sa.includes(key))) fewer++;
        if (!same(sa, sb)) errorSet.push(`${operation.name} ${m.name}: args ${show(m.value)}: ajv ${show(sa)}, ${name} ${show(sb)}`);
        if (name === 'own') {
          if (same(a.map(({ instancePath, keyword, params, message }) => ({ instancePath, keyword, params, message })), b)) exact++;
          if (same(a.map((e) => [e.instancePath, e.keyword]), b.map((e) => [e.instancePath, e.keyword]))) sameOrder++;
        }
      }
    }
  }
  return { verdict, errorSet, exact, refused, sameOrder, fewer };
}

function checkArgsFacts(name, prepared) {
  const bySize = prepared.toSorted((a, b) => Object.keys(b.schema.properties).length - Object.keys(a.schema.properties).length);
  const largest = bySize[0];
  const find = (type) => prepared.flatMap(({ operation, schema }) => Object.entries(schema.properties).filter(([, f]) => f.type === type && (type === 'array' ? f.items : f.maxLength)).map(([key]) => ({ operation, schema, key })))[0];
  const stringField = find('string');
  const arrayField = find('array');
  const verdict = (target, args) => {
    const check = attempt(checkers[name], target.schema);
    const errors = check.threw ? check : attempt(check, args);
    return errors.threw ? `threw ${errors.threw}` : `${errors.length ? 'refused' : 'accepted'} (${errors.length} error(s))`;
  };
  const quirk = (schema, args) => {
    const check = attempt(checkers[name], schema);
    return check.threw ? `threw ${check.threw}` : attempt(check, args).length === 0 ? 'accepted' : 'refused';
  };
  const many = Object.fromEntries(Array.from({ length: 100000 }, (_, i) => [`k${i}`, 1]));
  const names = new Set(prepared.flatMap(({ schema }) => Object.keys(schema.properties)));
  const patterns = [...new Set(prepared.flatMap(({ schema }) => Object.values(schema.properties).flatMap((f) => (f.pattern ? [f.pattern] : []))))];
  const item = arrayField.schema.properties[arrayField.key].items.type === 'string' ? 'a' : 1;
  return [
    `a 5,000,000 character text in ${stringField.operation.name}.${stringField.key} (maxLength ${stringField.schema.properties[stringField.key].maxLength}): ${verdict(stringField, { ...stringField.operation.example, [stringField.key]: 'x'.repeat(5e6) })}`,
    `${arrayField.operation.name}.${arrayField.key} with 1,000,000 items: ${verdict(arrayField, { ...arrayField.operation.example, [arrayField.key]: Array(1e6).fill(item) })}`,
    `${largest.operation.name} with 100,000 unknown keys: ${verdict(largest, { ...largest.operation.example, ...many })}`,
    `a required name that exists only on Object.prototype (required ["toString"], args {}; correct answer: refused): ${quirk({ type: 'object', properties: { toString: { type: 'string' } }, required: ['toString'], additionalProperties: false }, {})}`,
    `a property named constructor in the schema, args {} (correct answer: accepted): ${quirk({ type: 'object', properties: { constructor: { type: 'string' } }, additionalProperties: false }, {})}`,
    `field names of the 120 operations that are also names on Object.prototype: ${[...names].filter((n) => n in Object.prototype).join(', ') || 'none'}; the only pattern keyword used: ${patterns.join(' ')}`
  ];
}

// Job 2: validate_schema for users

const D07 = ['draft-07'];
const D20 = ['2020-12'];
const BOTH = ['draft-07', '2020-12'];
const url = { 'draft-07': 'http://json-schema.org/draft-07/schema#', '2020-12': 'https://json-schema.org/draft/2020-12/schema' };
const proto = JSON.parse('{"__proto__":1}');
const defs = (draft) => (draft === 'draft-07' ? 'definitions' : '$defs');

/** [name, drafts, schema (or a function of the draft), data, expected: true, false, or "error" for a schema that must be refused] */
const CASES = [
  ['integer accepts 3', BOTH, { type: 'integer' }, 3, true],
  ['integer refuses 1.5', BOTH, { type: 'integer' }, 1.5, false],
  ['integer accepts 1e300, a whole number', BOTH, { type: 'integer' }, 1e300, true],
  ['a list of types accepts null', BOTH, { type: ['string', 'null'] }, null, true],
  ['number refuses the text "5"', BOTH, { type: 'number' }, '5', false],
  ['schema true accepts anything', BOTH, true, { a: 1 }, true],
  ['schema false refuses anything', BOTH, false, 1, false],
  ['enum compares objects deeply', BOTH, { enum: [{ a: [1, 2] }] }, { a: [1, 2] }, true],
  ['enum: true is not 1', BOTH, { enum: [1] }, true, false],
  ['enum: false is not 0', BOTH, { enum: [0] }, false, false],
  ['enum: the order of an array matters', BOTH, { enum: [[1, 2]] }, [2, 1], false],
  ['const null accepts null', BOTH, { const: null }, null, true],
  ['const ignores the order of keys', BOTH, { const: { a: 1, b: 2 } }, { b: 2, a: 1 }, true],
  ['minimum is inclusive', BOTH, { minimum: 5 }, 5, true],
  ['exclusiveMinimum refuses its bound', BOTH, { exclusiveMinimum: 5 }, 5, false],
  ['exclusiveMaximum accepts a smaller number', BOTH, { exclusiveMaximum: 5 }, 4.9, true],
  ['exclusiveMaximum refuses its bound', BOTH, { exclusiveMaximum: 5 }, 5, false],
  ['multipleOf 0.1 accepts 0.3', BOTH, { multipleOf: 0.1 }, 0.3, true],
  ['multipleOf 0.01 accepts 0.07', BOTH, { multipleOf: 0.01 }, 0.07, true],
  ['multipleOf 0.0001 accepts 19.99', BOTH, { multipleOf: 0.0001 }, 19.99, true],
  ['multipleOf 3 refuses 7', BOTH, { multipleOf: 3 }, 7, false],
  ['maxLength counts characters, not UTF-16 units', BOTH, { maxLength: 1 }, '😀', true],
  ['minLength counts characters, not UTF-16 units', BOTH, { minLength: 2 }, '😀', false],
  ['maxLength 2 refuses 3 characters', BOTH, { maxLength: 2 }, 'a😀b', false],
  ['pattern is not anchored', BOTH, { pattern: 'a' }, 'bab', true],
  ['an anchored pattern refuses', BOTH, { pattern: '^a$' }, 'ab', false],
  ['uniqueItems refuses two equal numbers', BOTH, { uniqueItems: true }, [1, 1], false],
  ['uniqueItems: 1 and "1" differ', BOTH, { uniqueItems: true }, [1, '1'], true],
  ['uniqueItems: 1 and true differ', BOTH, { uniqueItems: true }, [1, true], true],
  ['uniqueItems compares objects whatever the key order', BOTH, { uniqueItems: true }, [{ a: 1, b: 2 }, { b: 2, a: 1 }], false],
  ['contains refuses an empty array', BOTH, { contains: { type: 'string' } }, [], false],
  ['contains accepts one match', BOTH, { contains: { type: 'string' } }, [1, 'a'], true],
  ['minItems 2 refuses one item', BOTH, { minItems: 2 }, [1], false],
  ['items as a list checks by position', D07, { items: [{ type: 'string' }, { type: 'number' }] }, ['a', 'b'], false],
  ['items as a list lets extra items pass', D07, { items: [{ type: 'string' }] }, ['a', 1, 2], true],
  ['additionalItems false refuses extra items', D07, { items: [{ type: 'string' }], additionalItems: false }, ['a', 1], false],
  ['prefixItems checks by position', D20, { prefixItems: [{ type: 'string' }, { type: 'number' }] }, ['a', 'b'], false],
  ['items false refuses what follows prefixItems', D20, { prefixItems: [{ type: 'string' }], items: false }, ['a', 1], false],
  ['items false accepts exactly the prefix', D20, { prefixItems: [{ type: 'string' }], items: false }, ['a'], true],
  ['items as a list is not a schema in 2020-12', D20, { items: [{ type: 'string' }] }, ['a'], 'error'],
  ['minContains 2 refuses one match', D20, { contains: { type: 'string' }, minContains: 2 }, ['a', 1], false],
  ['maxContains 1 refuses two matches', D20, { contains: { type: 'string' }, maxContains: 1 }, ['a', 'b'], false],
  ['minContains 0 accepts no match', D20, { contains: { type: 'string' }, minContains: 0 }, [1], true],
  ['required refuses a missing property', BOTH, { required: ['a'] }, {}, false],
  ['required accepts a property set to null', BOTH, { required: ['a'] }, { a: null }, true],
  ['patternProperties applies to matching names', BOTH, { patternProperties: { '^x': { type: 'integer' } } }, { xa: 's' }, false],
  ['additionalProperties false counts patternProperties as known', BOTH, { patternProperties: { '^x': {} }, additionalProperties: false }, { xa: 1, y: 1 }, false],
  ['additionalProperties as a schema', BOTH, { properties: { a: {} }, additionalProperties: { type: 'integer' } }, { a: 's', b: 1 }, true],
  ['propertyNames refuses a name', BOTH, { propertyNames: { pattern: '^[a-z]+$' } }, { Ab: 1 }, false],
  ['minProperties 1 refuses {}', BOTH, { minProperties: 1 }, {}, false],
  ['dependencies with a list', D07, { dependencies: { a: ['b'] } }, { a: 1 }, false],
  ['dependentRequired', D20, { dependentRequired: { a: ['b'] } }, { a: 1 }, false],
  ['dependentSchemas', D20, { dependentSchemas: { a: { required: ['b'] } } }, { a: 1 }, false],
  ['unevaluatedProperties false refuses an unknown property', D20, { properties: { a: {} }, unevaluatedProperties: false }, { a: 1, b: 2 }, false],
  ['unevaluatedProperties sees what allOf evaluated', D20, { allOf: [{ properties: { a: {} } }], unevaluatedProperties: false }, { a: 1 }, true],
  ['unevaluatedItems false refuses items after prefixItems', D20, { prefixItems: [{}], unevaluatedItems: false }, [1, 2], false],
  ['a "__proto__" key counts as an extra property', BOTH, { additionalProperties: false }, proto, false],
  ['allOf needs every schema', BOTH, { allOf: [{ type: 'integer' }, { minimum: 5 }] }, 3, false],
  ['anyOf needs one schema', BOTH, { anyOf: [{ type: 'integer' }, { type: 'string' }] }, 'x', true],
  ['oneOf refuses two matches', BOTH, { oneOf: [{ type: 'integer' }, { minimum: 2 }] }, 3, false],
  ['oneOf refuses no match', BOTH, { oneOf: [{ type: 'integer' }, { type: 'string' }] }, true, false],
  ['not refuses a match', BOTH, { not: { type: 'string' } }, 'x', false],
  ['if passes, then applies', BOTH, { if: { properties: { a: { const: 1 } } }, then: { required: ['b'] } }, { a: 1 }, false],
  ['if fails, else applies', BOTH, { if: { properties: { a: { const: 1 } }, required: ['a'] }, else: { required: ['c'] } }, { a: 2 }, false],
  ['if alone changes nothing', BOTH, { if: { type: 'string' } }, 5, true],
  ['$ref to a definition', BOTH, (d) => ({ [defs(d)]: { pos: { type: 'integer', minimum: 1 } }, properties: { a: { $ref: `#/${defs(d)}/pos` } } }), { a: 0 }, false],
  ['$ref: keywords beside it are ignored in draft-07', D07, { definitions: { i: { type: 'integer' } }, properties: { a: { $ref: '#/definitions/i', maximum: 5 } } }, { a: 10 }, true],
  ['$ref: keywords beside it apply in 2020-12', D20, { $defs: { i: { type: 'integer' } }, properties: { a: { $ref: '#/$defs/i', maximum: 5 } } }, { a: 10 }, false],
  ['$ref to the root (recursion)', BOTH, { type: 'object', properties: { next: { $ref: '#' }, v: { type: 'integer' } } }, { v: 1, next: { v: 'x' } }, false],
  ['$anchor', D20, { $defs: { s: { $anchor: 'str', type: 'string' } }, properties: { a: { $ref: '#str' } } }, { a: 1 }, false],
  ['a $ref to a remote document cannot be applied', BOTH, { properties: { a: { $ref: 'http://example.invalid/x.json' } } }, { a: 1 }, 'error'],
  ['a $ref to a missing definition cannot be applied', BOTH, { $ref: '#/definitions/nope' }, 1, 'error'],
  ['the type "foo" does not exist', BOTH, { type: 'foo' }, 1, 'error'],
  ['a pattern that is not a regular expression', BOTH, { pattern: '[' }, 'a', 'error'],
  ['minimum must be a number', BOTH, { minimum: '5' }, 1, 'error'],
  ['required must be a list', BOTH, { required: 'a' }, {}, 'error'],
  ['format email accepts an address', BOTH, { format: 'email' }, 'ada@example.org', true],
  ['format email refuses a word', BOTH, { format: 'email' }, 'ada', false],
  ['format date accepts 2024-02-29', BOTH, { format: 'date' }, '2024-02-29', true],
  ['format date refuses 2023-02-29', BOTH, { format: 'date' }, '2023-02-29', false],
  ['format date-time refuses a space instead of T', BOTH, { format: 'date-time' }, '2024-01-01 10:00:00', false],
  ['format date-time accepts Z', BOTH, { format: 'date-time' }, '2024-01-01T10:00:00Z', true],
  ['format uuid refuses a word', D20, { format: 'uuid' }, 'x', false],
  ['format uuid accepts a uuid', D20, { format: 'uuid' }, '123e4567-e89b-12d3-a456-426614174000', true],
  ['format ipv4 refuses 256.1.1.1', BOTH, { format: 'ipv4' }, '256.1.1.1', false],
  ['format ipv6 accepts ::1', BOTH, { format: 'ipv6' }, '::1', true],
  ['format uri refuses a relative path', BOTH, { format: 'uri' }, 'a/b', false],
  ['format uri accepts https', BOTH, { format: 'uri' }, 'https://example.org/a?b=c', true],
  ['format regex refuses (', BOTH, { format: 'regex' }, '(', false],
  ['format hostname refuses an underscore', BOTH, { format: 'hostname' }, 'a_b.example', false],
  ['format time refuses 25:00:00Z', BOTH, { format: 'time' }, '25:00:00Z', false]
];

const tests = CASES.flatMap(([name, drafts, schema, data, expected]) => drafts.map((draft) => ({ name: `${name} (${draft})`, draft, schema: typeof schema === 'function' ? schema(draft) : schema, data, expected })));

const userCheckers = (project) => ({
  ajv: (draft, schema, data) => {
    const result = project.validateJsonSchema(JSON.stringify(data), JSON.stringify(schema), { draft });
    return result.error ? 'error' : result.valid;
  },
  cfworker: (draft, schema, data) => new Validator(schema, draft === 'draft-07' ? '7' : '2020-12', false).validate(data).valid,
  schemasafe: (draft, schema, data) => validator(typeof schema === 'boolean' ? schema : { $schema: url[draft], ...schema }, { includeErrors: true, allErrors: true })(data)
});

function userFacts(project, name) {
  const run = userCheckers(project)[name];
  const nested = (n) => { let value = {}; for (let i = 0; i < n; i++) value = { a: value }; return value; };
  const recursive = { type: 'object', properties: { a: { $ref: '#' } } };
  const verdict = (schema, data) => {
    const got = attempt(run, '2020-12', schema, data);
    return got?.threw ? `threw ${got.threw}` : got === 'error' ? 'refused the schema or stopped' : `finished, valid: ${got}`;
  };
  return [
    `pattern ^(a+)+$ on 22 "a" and a "b" (exponential): ${verdict({ pattern: '^(a+)+$' }, `${'a'.repeat(22)}b`)}`,
    ...(name === 'ajv' ? [`the project's call with the same pattern and 40 "a": ${verdict({ pattern: '^(a+)+$' }, `${'a'.repeat(40)}b`)} (the 1 second limit comes from the vm wrapper of the project, which any library could sit in)`] : []),
    `data nested 3,000 levels against a schema that refers to itself: ${verdict(recursive, nested(3000))}`,
    `data nested 20,000 levels, same schema: ${verdict(recursive, nested(20000))}`,
    `a schema that is only {"$ref":"#"}, data 1: ${verdict({ $ref: '#' }, 1)}`,
    `a 5,000,000 character text against maxLength 10: ${verdict({ maxLength: 10 }, 'x'.repeat(5e6))}`,
    `data with a "__proto__" key against additionalProperties false: ${verdict({ additionalProperties: false }, proto)}`,
    `a schema with a "__proto__" property: ${verdict({ properties: JSON.parse('{"__proto__":{"type":"string"}}') }, { a: 1 })}`
  ];
}

export default async function ({ quick, times }) {
  const project = await loadProject();
  const { prepared, results } = judgeArgs(project);
  const perOperation = prepared.map((p) => p.mutants.length);
  const protoMutants = prepared.flatMap(({ mutants }) => mutants).filter((m) => m.name.includes('"__proto__"')).length;
  const candidates = [];

  const argsInfo = {
    ajv: { label: 'ajv, compiled at each call (as today)', line: "import Ajv from 'ajv'; globalThis.use = Ajv;", call: "const ajv = new Ajv({ allErrors: true, strict: true, allowUnionTypes: true }); ajv.addKeyword('card'); const validate = ajv.compile(schema); validate(args);", pkg: 'ajv' },
    cfworker: { label: '@cfworker/json-schema', line: "import { Validator } from '@cfworker/json-schema'; globalThis.use = Validator;", call: "new Validator(schema, '7', false).validate(args);", pkg: '@cfworker/json-schema' },
    schemasafe: { label: '@exodus/schemasafe', line: "import { validator } from '@exodus/schemasafe'; globalThis.use = validator;", call: 'validator(schema, { includeErrors: true, allErrors: true, allowUnusedKeywords: true })(args);', pkg: '@exodus/schemasafe' },
    own: { label: 'own checker (bench/own-check.mjs)', line: "import { check } from './own-check.mjs'; globalThis.use = check;", call: 'check(schema, args);', pkg: undefined }
  };
  const bySize = prepared.toSorted((a, b) => Object.keys(a.schema.properties).length - Object.keys(b.schema.properties).length);
  const typical = bySize[bySize.length >> 1];
  const largest = bySize.at(-1);

  for (const [name, info] of Object.entries(argsInfo)) {
    const run = results[name];
    const diff = name === 'ajv' ? undefined : against(prepared, name);
    const differences = [
      `${run.total} mutants over ${prepared.length} operations (${Math.min(...perOperation)} to ${Math.max(...perOperation)} each, ${protoMutants} with a "__proto__" key): accepted wrongly ${run.acceptedWrongly}, refused wrongly ${run.refusedWrongly}${run.compile.length ? `, schemas it could not compile: ${run.compile.length} (${run.compile[0]})` : ''}`,
      ...run.wrong.slice(0, 3)
    ];
    if (diff) {
      differences.push(`against ajv: different accept/refuse ${diff.verdict.length}, different set of (path, keyword) among ${diff.refused} refusals ${diff.errorSet.length} (of which ${diff.fewer} report only some of the errors of ajv)${name === 'own' ? `, identical errors with params, message and order ${diff.exact}, same path and keyword in the same order ${diff.sameOrder}` : ''}`);
      if (name === 'cfworker' || name === 'schemasafe') differences.push(name === 'cfworker' ? 'errors have no params: only keyword, instanceLocation and an English message, plus extra wrapper entries for properties, items and additionalProperties; a missing property is found only in the message' : 'errors have no params and no message: only keywordLocation and instanceLocation; a missing property is the last part of instanceLocation, not escaped as a JSON pointer');
      differences.push(...diff.verdict.slice(0, 2), ...diff.errorSet.slice(0, 3));
    }
    const compiled = attempt(checkers[name], typical.schema);
    const calls = compiled.threw ? 'n/a' : countFunctionCalls(() => checkers[name](typical.schema));
    const entry = {
      name: `${info.label} (call arguments)`,
      correct: { passed: run.passed, total: run.total },
      differences: differences.map((s) => s.slice(0, 700)).slice(0, 10),
      security: [info.pkg ? codeFact(info.pkg) : 'no dynamic code: plain recursion over the schema', `Function constructor called ${calls} time(s) to compile one operation (${typical.operation.name})`, info.pkg ? packageFact(info.pkg) : '0 packages', ...checkArgsFacts(name, prepared)].map((s) => s.slice(0, 500))
    };
    if (!quick) {
      entry.weight = await weigh(info.line);
      const setup = `const schema = ${JSON.stringify(typical.schema)}; const args = ${JSON.stringify(typical.operation.example)};\n`;
      entry.cold = cold(`${info.line}\n${setup}${info.call}`, times);
      entry.warm = {};
      for (const [label, target] of [['typical operation', typical], ['operation with most fields', largest]]) {
        entry.warm[`compile and check, ${label}`] = await warm(() => checkers[name](target.schema)(target.operation.example), times);
      }
    }
    candidates.push(entry);
  }

  const runners = userCheckers(project);
  const user = Object.fromEntries(Object.entries(runners).map(([name, run]) => [name, tests.map((t) => {
    const got = attempt(run, t.draft, t.schema, t.data);
    return got?.threw ? 'error' : got;
  })]));
  const userInfo = {
    ajv: { label: 'ajv with ajv-formats, as validate_schema', line: "import Ajv from 'ajv'; import Ajv2020 from 'ajv/dist/2020.js'; import addFormats from 'ajv-formats'; globalThis.use = [Ajv, Ajv2020, addFormats];", call: 'const ajv = new Ajv2020({ allErrors: true, ownProperties: true, strict: true, strictSchema: "log", allowMatchingProperties: true, strictTypes: false, strictTuples: false, strictRequired: false, logger: false }); addFormats(ajv); ajv.compile(schema)(data);', pkg: 'ajv-formats' },
    cfworker: { label: '@cfworker/json-schema', line: "import { Validator } from '@cfworker/json-schema'; globalThis.use = Validator;", call: "new Validator(schema, '2020-12', false).validate(data);", pkg: '@cfworker/json-schema' },
    schemasafe: { label: '@exodus/schemasafe', line: "import { validator } from '@exodus/schemasafe'; globalThis.use = validator;", call: "validator({ $schema: 'https://json-schema.org/draft/2020-12/schema', ...schema }, { includeErrors: true, allErrors: true })(data);", pkg: '@exodus/schemasafe' }
  };
  for (const [name, info] of Object.entries(userInfo)) {
    const got = user[name];
    const wrong = tests.flatMap((t, i) => (got[i] === t.expected ? [] : [`${t.name}: schema ${show(t.schema)} data ${show(t.data)}: the standard says ${t.expected}, ${name} says ${got[i]}`]));
    const apart = name === 'ajv' ? [] : tests.flatMap((t, i) => (got[i] !== user.ajv[i] ? [`${t.name}: ajv ${user.ajv[i]}, ${name} ${got[i]}`] : []));
    const entry = {
      name: `${info.label} (validate_schema)`,
      correct: { passed: tests.length - wrong.length, total: tests.length },
      differences: [`${tests.length} tests from ${CASES.length} cases of the rules of draft-07 and 2020-12, each run in the drafts it belongs to: wrong ${wrong.length}`, ...wrong.slice(0, 6), ...(name === 'ajv' ? [] : [`differs from the ajv of the project in ${apart.length} test(s)`, ...apart.slice(0, 2)])].map((s) => s.slice(0, 600)).slice(0, 10),
      security: [codeFact(info.pkg), packageFact(info.pkg), ...userFacts(project, name)].map((s) => s.slice(0, 500))
    };
    if (!quick) {
      entry.weight = await weigh(info.line);
      const example = tests.find((t) => t.name.startsWith('$ref to a definition') && t.draft === '2020-12');
      entry.cold = cold(`${info.line}\nconst schema = ${JSON.stringify(example.schema)}; const data = ${JSON.stringify(example.data)};\n${info.call}`, times);
      entry.warm = { 'compile and check, small schema': await warm(() => runners[name]('2020-12', example.schema, example.data), times) };
    }
    candidates.push(entry);
  }

  return {
    title: 'JSON Schema: call arguments and validate_schema',
    job: 'Two jobs. (1) src/lib/execute.ts:103-108 checkArgs: new Ajv({ allErrors, strict, allowUnionTypes }) + addKeyword("card") + compile({ type: "object", properties: allFields(operation), required, additionalProperties: false }) at each call, on the keywords of Field in src/lib/operation.ts:6-24 (type, enum, items, properties, required, additionalProperties, minimum, maximum, exclusiveMinimum, minLength, maxLength, minItems, maxItems, pattern, card); errors are read at execute.ts:88-100 (instancePath, keyword, params, message). The ajv candidate of validate_schema is the real validateJsonSchema of the project (vendor/jellykit/engines/csv-json-engine.ts:2638, createSchemaValidator at :2566, Ajv or Ajv2020 plus ajv-formats). (2) validate_schema for users, draft-07 and 2020-12, formats asserted.',
    candidates
  };
}
