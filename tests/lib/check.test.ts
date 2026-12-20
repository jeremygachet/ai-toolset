import Ajv from 'ajv';
import { describe, expect, it } from 'vitest';
import { check, checkFields, explain } from '../../src/lib/check';
import { allFields, type Args, type Field } from '../../src/lib/operation';
import { families } from '../../src/tools/index';

const operations = families.flatMap(({ operations: list }) => list);

/** What the program used before: Ajv, with the same options. */
function ajvErrors(fields: Record<string, Field>, required: string[]) {
  const ajv = new Ajv({ allErrors: true, strict: true, allowUnionTypes: true });
  ajv.addKeyword('card');
  const validate = ajv.compile({ type: 'object', properties: fields, required, additionalProperties: false });
  return (args: unknown) => (validate(args) ? [] : validate.errors!.map(({ instancePath, keyword, params, message }) => ({ instancePath, keyword, params, message })));
}

const OTHER_KINDS: unknown[] = [null, true, 'text', 12.5, -1, 0, [], {}, [1], { a: 1 }, '😀😀😀', 1e300];

/** A value that fits the field, for a field that the example does not give. */
function sample(field: Field): unknown {
  const type = [field.type].flat()[0];
  if (field.enum) return field.enum[0];
  if (type === 'number' || type === 'integer') return Math.max(field.minimum ?? 0, (field.exclusiveMinimum ?? -1) + 1, 1);
  if (type === 'boolean') return true;
  if (type === 'array') return [];
  if (type === 'object') return Object.fromEntries((field.required ?? []).map((name) => [name, sample(field.properties?.[name] ?? {})]));
  return 'x';
}

/** Values that the field refuses, each from the value that it accepts. */
function wrongValues(field: Field, value: unknown): unknown[] {
  const wrong: unknown[] = [...OTHER_KINDS];
  const { type, enum: allowed, minimum, maximum, exclusiveMinimum, minLength, maxLength, minItems, maxItems, pattern, items, properties, required = [] } = field;
  if (allowed) wrong.push('not in the list', -7, '');
  if (minimum !== undefined) wrong.push(minimum - 1, minimum - 0.5);
  if (maximum !== undefined) wrong.push(maximum + 1, maximum + 0.5);
  if (exclusiveMinimum !== undefined) wrong.push(exclusiveMinimum, exclusiveMinimum - 1);
  if (type === 'integer' || (Array.isArray(type) && type.includes('integer'))) wrong.push(1.5);
  if (minLength !== undefined) wrong.push('');
  if (maxLength !== undefined) wrong.push('x'.repeat(maxLength + 1), '😀'.repeat(maxLength + 1));
  // An emoji is one character for Ajv, and two for JavaScript.
  if (minLength !== undefined && minLength > 1) wrong.push('😀'.repeat(minLength - 1));
  if (pattern !== undefined) wrong.push('', '\u0000 no match \u0000');
  if (minItems !== undefined && minItems > 0) wrong.push(Array.from({ length: minItems - 1 }, () => (items ? sample(items) : 1)));
  if (maxItems !== undefined) wrong.push(Array.from({ length: maxItems + 1 }, () => (items ? sample(items) : 1)));
  if (Array.isArray(value) && items) {
    value.forEach((item, i) => {
      for (const bad of wrongValues(items, item)) wrong.push(value.map((other, j) => (i === j ? bad : other)));
    });
    wrong.push([...value, ...(items ? [sample(items)] : [])].map(() => OTHER_KINDS[2]));
  }
  if (value !== null && typeof value === 'object' && !Array.isArray(value) && properties) {
    const object = value as Record<string, unknown>;
    for (const name of required) wrong.push(Object.fromEntries(Object.entries(object).filter(([key]) => key !== name)));
    wrong.push({ ...object, unknown_field: 1 }, JSON.parse('{"__proto__":1,"x":2}'));
    for (const [name, part] of Object.entries(properties)) {
      for (const bad of wrongValues(part, object[name] ?? sample(part))) wrong.push({ ...object, [name]: bad });
    }
  }
  return wrong;
}

/** Wrong calls for one operation: one thing wrong, or two. */
function wrongCalls(fields: Record<string, Field>, required: string[], example: Args): unknown[] {
  const good: Args = { ...Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, sample(field)])), ...example };
  const calls: unknown[] = [null, 'text', [example], 5, true];
  for (const name of required) calls.push(Object.fromEntries(Object.entries(good).filter(([key]) => key !== name)));
  calls.push({}, { ...good, extra: 1 }, { ...good, 'a/b': 1, 'c~d': 2 }, JSON.parse('{"__proto__":{"polluted":true}}'), { ...good, ...JSON.parse('{"__proto__":1}') }, { ...good, constructor: 1, toString: 2 });
  for (const [name, field] of Object.entries(fields)) {
    for (const bad of wrongValues(field, good[name])) calls.push({ ...good, [name]: bad });
  }
  const names = Object.keys(fields);
  // Two mistakes together: the order of the mistakes must be the same.
  names.slice(0, 6).forEach((first, i) => {
    for (const second of names.slice(i + 1, i + 3)) calls.push({ ...good, [first]: OTHER_KINDS[2], [second]: OTHER_KINDS[3], unknown_field: 1 });
    calls.push({ ...good, [first]: OTHER_KINDS[0], more: 1, [`${first}_2`]: 2 });
  });
  for (let i = 0; calls.length < 40; i++) calls.push({ ...good, [`unknown_${i}`]: i, ...JSON.parse('{"__proto__":2}') });
  return calls;
}

describe('the checker of arguments', () => {
  it('accepts the example of every operation, as Ajv does', () => {
    for (const operation of operations) {
      const fields = allFields(operation);
      expect(checkFields(fields, operation.required, operation.example), operation.name).toEqual([]);
      expect(ajvErrors(fields, operation.required)(operation.example), operation.name).toEqual([]);
    }
  });

  it('gives the same mistakes as Ajv, in the same order, for at least 20 wrong calls of every operation', () => {
    let total = 0;
    for (const operation of operations) {
      const fields = allFields(operation);
      const ajv = ajvErrors(fields, operation.required);
      const calls = wrongCalls(fields, operation.required, operation.example);
      expect(calls.length, operation.name).toBeGreaterThanOrEqual(20);
      let refused = 0;
      for (const call of calls) {
        const expected = ajv(call);
        expect(checkFields(fields, operation.required, call), `${operation.name} ${JSON.stringify(call)?.slice(0, 200)}`).toEqual(expected);
        if (expected.length) refused++;
      }
      expect(refused, operation.name).toBeGreaterThanOrEqual(20);
      total += calls.length;
    }
    expect(total).toBeGreaterThan(operations.length * 20);
  });

  it('counts an emoji as one character, and keeps a key named __proto__ as an unknown field', () => {
    const field: Field = { type: 'string', maxLength: 2, minLength: 2 };
    expect(check(field, '😀😀')).toEqual([]);
    expect(check(field, '😀')).toMatchObject([{ keyword: 'minLength' }]);
    expect(check(field, '😀😀😀')).toMatchObject([{ keyword: 'maxLength' }]);
    const bad = JSON.parse('{"__proto__":1}');
    expect(checkFields({}, [], bad)).toEqual([{ instancePath: '', keyword: 'additionalProperties', params: { additionalProperty: '__proto__' }, message: 'must NOT have additional properties' }]);
  });

  it('writes a mistake in a sentence', () => {
    const fields: Record<string, Field> = { mode: { type: 'string', enum: ['a', 'b'] }, list: { type: 'array', items: { type: 'object', properties: { n: { type: 'number' } }, required: ['n'] } } };
    expect(explain(checkFields(fields, ['mode'], { list: [{ n: 'x' }, {}], more: 1 }))).toBe('missing field "mode"; unknown field "more"; list.0.n must be number; missing field "list.1.n"');
    expect(explain(checkFields(fields, [], { mode: 'c' }))).toBe('mode must be one of a, b');
    expect(explain(checkFields(fields, [], []))).toBe('args must be object');
  });
});
