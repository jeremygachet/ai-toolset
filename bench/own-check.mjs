const escape = (key) => key.replaceAll('~', '~0').replaceAll('/', '~1');
const kindOf = (value) => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value);
const isType = (type, value) => (type === 'integer' ? Number.isInteger(value) : type === 'number' ? typeof value === 'number' && Number.isFinite(value) : kindOf(value) === type);
const size = (text) => { let n = 0; for (const _ of text) n++; return n; };
const patterns = new Map();

/** The keywords of Field (src/lib/operation.ts), with the errors of Ajv: same instancePath, keyword, params, message and order. */
export function check(schema, data, instancePath = '', errors = []) {
  const fail = (keyword, params, message, path = instancePath) => errors.push({ instancePath: path, keyword, params, message });
  const types = schema.type === undefined ? undefined : [].concat(schema.type);
  if (types && !types.some((type) => isType(type, data))) fail('type', { type: schema.type }, `must be ${types.join(',')}`);
  if (schema.enum && !schema.enum.some((item) => item === data)) fail('enum', { allowedValues: schema.enum }, 'must be equal to one of the allowed values');
  if (typeof data === 'number') {
    if (schema.maximum !== undefined && data > schema.maximum) fail('maximum', { comparison: '<=', limit: schema.maximum }, `must be <= ${schema.maximum}`);
    if (schema.minimum !== undefined && data < schema.minimum) fail('minimum', { comparison: '>=', limit: schema.minimum }, `must be >= ${schema.minimum}`);
    if (schema.exclusiveMinimum !== undefined && data <= schema.exclusiveMinimum) fail('exclusiveMinimum', { comparison: '>', limit: schema.exclusiveMinimum }, `must be > ${schema.exclusiveMinimum}`);
  } else if (typeof data === 'string') {
    if (schema.maxLength !== undefined && size(data) > schema.maxLength) fail('maxLength', { limit: schema.maxLength }, `must NOT have more than ${schema.maxLength} characters`);
    if (schema.minLength !== undefined && size(data) < schema.minLength) fail('minLength', { limit: schema.minLength }, `must NOT have fewer than ${schema.minLength} characters`);
    if (schema.pattern !== undefined && !(patterns.get(schema.pattern) ?? patterns.set(schema.pattern, new RegExp(schema.pattern, 'u')).get(schema.pattern)).test(data)) fail('pattern', { pattern: schema.pattern }, `must match pattern "${schema.pattern}"`);
  } else if (Array.isArray(data)) {
    if (schema.maxItems !== undefined && data.length > schema.maxItems) fail('maxItems', { limit: schema.maxItems }, `must NOT have more than ${schema.maxItems} items`);
    if (schema.minItems !== undefined && data.length < schema.minItems) fail('minItems', { limit: schema.minItems }, `must NOT have fewer than ${schema.minItems} items`);
    if (schema.items) data.forEach((item, i) => check(schema.items, item, `${instancePath}/${i}`, errors));
  } else if (kindOf(data) === 'object') {
    for (const missingProperty of schema.required ?? []) if (!Object.hasOwn(data, missingProperty)) fail('required', { missingProperty }, `must have required property '${missingProperty}'`);
    const known = schema.properties ?? {};
    const extra = schema.additionalProperties;
    for (const key of Object.keys(data)) {
      if (Object.hasOwn(known, key)) continue;
      if (extra === false) fail('additionalProperties', { additionalProperty: key }, 'must NOT have additional properties');
      else if (extra) check(extra, data[key], `${instancePath}/${escape(key)}`, errors);
    }
    for (const [key, field] of Object.entries(known)) if (Object.hasOwn(data, key)) check(field, data[key], `${instancePath}/${escape(key)}`, errors);
  }
  return errors;
}
