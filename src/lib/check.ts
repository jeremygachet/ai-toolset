import type { Field } from './operation';

/** One mistake in the arguments. It has the shape of an Ajv error, and the same text, so that a person sees what Ajv said before. */
export interface Mistake {
  instancePath: string;
  keyword: string;
  params: Record<string, any>;
  message: string;
}

const escape = (key: string): string => key.replaceAll('~', '~0').replaceAll('/', '~1');
const kindOf = (value: unknown): string => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value);
/** A plain object: not null, not a list. */
export const isRecord = (value: unknown): value is Record<string, unknown> => kindOf(value) === 'object';
const isType = (type: string, value: unknown): boolean => (type === 'integer' ? Number.isInteger(value) : type === 'number' ? typeof value === 'number' && Number.isFinite(value) : kindOf(value) === type);
/** Length in characters, as Ajv counts: an emoji is one. */
const length = (text: string): number => {
  let count = 0;
  for (const _ of text) count++;
  return count;
};
const patterns = new Map<string, RegExp>();

/** Checks a value against the keywords of Field. The mistakes come in the order that Ajv gives them. */
export function check(schema: Field, data: unknown, instancePath = '', mistakes: Mistake[] = []): Mistake[] {
  const fail = (keyword: string, params: Mistake['params'], message: string) => mistakes.push({ instancePath, keyword, params, message });
  const types = schema.type === undefined ? undefined : [schema.type].flat();
  if (types && !types.some((type) => isType(type, data))) fail('type', { type: schema.type }, `must be ${types.join(',')}`);
  if (schema.enum && !schema.enum.some((item) => item === data)) fail('enum', { allowedValues: schema.enum }, 'must be equal to one of the allowed values');
  if (typeof data === 'number') {
    if (schema.maximum !== undefined && data > schema.maximum) fail('maximum', { comparison: '<=', limit: schema.maximum }, `must be <= ${schema.maximum}`);
    if (schema.minimum !== undefined && data < schema.minimum) fail('minimum', { comparison: '>=', limit: schema.minimum }, `must be >= ${schema.minimum}`);
    if (schema.exclusiveMinimum !== undefined && data <= schema.exclusiveMinimum) fail('exclusiveMinimum', { comparison: '>', limit: schema.exclusiveMinimum }, `must be > ${schema.exclusiveMinimum}`);
  } else if (typeof data === 'string') {
    if (schema.maxLength !== undefined && length(data) > schema.maxLength) fail('maxLength', { limit: schema.maxLength }, `must NOT have more than ${schema.maxLength} characters`);
    if (schema.minLength !== undefined && length(data) < schema.minLength) fail('minLength', { limit: schema.minLength }, `must NOT have fewer than ${schema.minLength} characters`);
    if (schema.pattern !== undefined) {
      const pattern = patterns.get(schema.pattern) ?? patterns.set(schema.pattern, new RegExp(schema.pattern, 'u')).get(schema.pattern)!;
      if (!pattern.test(data)) fail('pattern', { pattern: schema.pattern }, `must match pattern "${schema.pattern}"`);
    }
  } else if (Array.isArray(data)) {
    if (schema.maxItems !== undefined && data.length > schema.maxItems) fail('maxItems', { limit: schema.maxItems }, `must NOT have more than ${schema.maxItems} items`);
    if (schema.minItems !== undefined && data.length < schema.minItems) fail('minItems', { limit: schema.minItems }, `must NOT have fewer than ${schema.minItems} items`);
    if (schema.items) data.forEach((item, i) => check(schema.items!, item, `${instancePath}/${i}`, mistakes));
  } else if (isRecord(data)) {
    const object = data;
    for (const missingProperty of schema.required ?? []) if (!Object.hasOwn(object, missingProperty)) fail('required', { missingProperty }, `must have required property '${missingProperty}'`);
    const known = schema.properties ?? {};
    const extra = schema.additionalProperties;
    for (const key of Object.keys(object)) {
      if (Object.hasOwn(known, key)) continue;
      if (extra === false) mistakes.push({ instancePath, keyword: 'additionalProperties', params: { additionalProperty: key }, message: 'must NOT have additional properties' });
      else if (extra && extra !== true) check(extra, object[key], `${instancePath}/${escape(key)}`, mistakes);
    }
    for (const [key, field] of Object.entries(known)) if (Object.hasOwn(object, key)) check(field, object[key], `${instancePath}/${escape(key)}`, mistakes);
  }
  return mistakes;
}

/** The mistakes of the arguments of one operation: only the listed fields, the required ones present. */
export function checkFields(fields: Record<string, Field>, required: string[], args: unknown): Mistake[] {
  return check({ type: 'object', properties: fields, required, additionalProperties: false }, args);
}

/** The first four mistakes in one sentence. */
export function explain(mistakes: Mistake[]): string {
  return mistakes
    .slice(0, 4)
    .map(({ instancePath, keyword, params, message }) => {
      const where = instancePath.slice(1).replaceAll('/', '.');
      const inner = (name: string) => [where, name].filter(Boolean).join('.');
      if (keyword === 'additionalProperties') return `unknown field "${inner(params.additionalProperty)}"`;
      if (keyword === 'required') return `missing field "${inner(params.missingProperty)}"`;
      if (keyword === 'enum') return `${where} must be one of ${params.allowedValues.join(', ')}`;
      return `${where || 'args'} ${message}`;
    })
    .join('; ');
}
