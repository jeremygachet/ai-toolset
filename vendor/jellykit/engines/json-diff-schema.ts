import type Ajv from 'ajv';
import type { Options as AjvOptions } from 'ajv';
import {
  assertOneOf,
  jsonPathSegment,
  parseJsonExact,
  parseJsonNodes,
  parseNamedJson,
  PATTERN_TIME_LIMIT_MS,
  scanDocument,
  withTimeLimit,
  type JsonNode,
  type ScannedJson
} from './json-core';
import { digitsAtScale, parseDecimal } from './stats';

export interface JsonDiffItem {
  path: string;
  kind: 'added' | 'removed' | 'changed' | 'type-changed';
  leftValue?: unknown;
  rightValue?: unknown;
}

export interface JsonDiffResult {
  valid: boolean;
  error?: string;
  identical: boolean;
  items: JsonDiffItem[];
  counts: { added: number; removed: number; changed: number; total: number };
}

function canonicalSortForDiff(value: unknown, sortKeys: boolean, sortArrays: boolean): unknown {
  if (Array.isArray(value)) {
    const mapped = value.map((v) => canonicalSortForDiff(v, sortKeys, sortArrays));
    if (!sortArrays) return mapped;
    // Compare by code unit: localeCompare calls some different strings equal and depends on the computer.
    return mapped
      .map((item) => ({ item, text: JSON.stringify(sortKeys ? item : canonicalSortForDiff(item, true, true)) }))
      .sort((a, b) => (a.text < b.text ? -1 : a.text > b.text ? 1 : 0))
      .map(({ item }) => item);
  }
  if (value !== null && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const keys = sortKeys ? Object.keys(obj).sort() : Object.keys(obj);
    return Object.fromEntries(keys.map((k) => [k, canonicalSortForDiff(obj[k], sortKeys, sortArrays)]));
  }
  return value;
}

function collectStructuralDiff(left: unknown, right: unknown, path: string, out: JsonDiffItem[]) {
  if (left === right) return;

  const leftType = Array.isArray(left) ? 'array' : left === null ? 'null' : typeof left;
  const rightType = Array.isArray(right) ? 'array' : right === null ? 'null' : typeof right;

  if (leftType !== rightType) {
    out.push({ path, kind: 'type-changed', leftValue: left, rightValue: right });
    return;
  }

  if (leftType === 'array') {
    const la = left as unknown[];
    const ra = right as unknown[];
    const maxLen = Math.max(la.length, ra.length);
    for (let i = 0; i < maxLen; i++) {
      const p = `${path}[${i}]`;
      if (i >= la.length) out.push({ path: p, kind: 'added', rightValue: ra[i] });
      else if (i >= ra.length) out.push({ path: p, kind: 'removed', leftValue: la[i] });
      else collectStructuralDiff(la[i], ra[i], p, out);
    }
    return;
  }

  if (leftType === 'object') {
    const lo = left as Record<string, unknown>;
    const ro = right as Record<string, unknown>;
    const keys = Array.from(new Set([...Object.keys(lo), ...Object.keys(ro)]));
    for (const k of keys) {
      const p = path + jsonPathSegment(k);
      if (!Object.hasOwn(lo, k)) out.push({ path: p, kind: 'added', rightValue: ro[k] });
      else if (!Object.hasOwn(ro, k)) out.push({ path: p, kind: 'removed', leftValue: lo[k] });
      else collectStructuralDiff(lo[k], ro[k], p, out);
    }
    return;
  }

  out.push({ path, kind: 'changed', leftValue: left, rightValue: right });
}

export function diffJson(
  leftRaw: string,
  rightRaw: string,
  opts: { ignoreKeyOrder?: boolean; ignoreArrayOrder?: boolean } = {}
): JsonDiffResult {
  const leftScan = scanDocument(leftRaw);
  const rightScan = scanDocument(rightRaw);
  const leftVal = leftScan.check;
  const rightVal = rightScan.check;

  if (!leftVal.valid || !rightVal.valid) {
    const errParts: string[] = [];
    if (!leftVal.valid) errParts.push(`Left JSON error (L${leftVal.error?.line}:${leftVal.error?.column}): ${leftVal.error?.message}`);
    if (!rightVal.valid) errParts.push(`Right JSON error (L${rightVal.error?.line}:${rightVal.error?.column}): ${rightVal.error?.message}`);
    return {
      valid: false,
      error: errParts.join(' | '),
      identical: false,
      items: [],
      counts: { added: 0, removed: 0, changed: 0, total: 0 }
    };
  }

  const ignoreKeyOrder = opts.ignoreKeyOrder ?? true;
  const ignoreArrayOrder = opts.ignoreArrayOrder ?? false;
  const normLeft = canonicalSortForDiff(parseNamedJson('Left', leftRaw, leftScan), ignoreKeyOrder, ignoreArrayOrder);
  const normRight = canonicalSortForDiff(parseNamedJson('Right', rightRaw, rightScan), ignoreKeyOrder, ignoreArrayOrder);

  const items: JsonDiffItem[] = [];
  collectStructuralDiff(normLeft, normRight, '$', items);

  const counts = {
    added: items.filter((i) => i.kind === 'added').length,
    removed: items.filter((i) => i.kind === 'removed').length,
    changed: items.filter((i) => i.kind === 'changed' || i.kind === 'type-changed').length,
    total: items.length
  };

  return {
    valid: true,
    identical: items.length === 0,
    items,
    counts
  };
}

// ============================================================================
// JSON Schema Draft-07 & 2020-12 Validator + Inferencer
// ============================================================================

export interface SchemaValidationError {
  instancePath: string;
  schemaPath: string;
  keyword: string;
  message: string;
}

export interface JsonSchemaValidationResult {
  valid: boolean;
  errors: SchemaValidationError[];
  checkedNodes: number;
  /** The draft whose rules were applied. */
  draft?: JsonSchemaDraft;
  /** Parts of the schema that the draft tells a validator to ignore. */
  warnings?: string[];
  error?: string;
}

export type JsonSchemaDraft = 'draft-07' | '2020-12';

function resolveSchemaDraft(schema: unknown, asked?: JsonSchemaDraft): JsonSchemaDraft {
  if (asked !== undefined) assertOneOf('draft', asked, ['draft-07', '2020-12']);
  const declared = typeof schema === 'object' && schema !== null ? (schema as Record<string, unknown>).$schema : undefined;
  if (declared === undefined) return asked ?? '2020-12';
  const match = /^https?:\/\/json-schema\.org\/(?:(draft-07)\/schema|draft\/(2020-12)\/schema)#?$/.exec(String(declared));
  if (!match) throw new Error(`The $schema ${JSON.stringify(declared)} is not supported. Use draft-07 or 2020-12.`);
  const found = (match[1] ?? match[2]) as JsonSchemaDraft;
  if (asked && asked !== found) throw new Error(`The draft ${asked} contradicts the $schema of the document, which says ${found}.`);
  return found;
}

interface AjvModules {
  Ajv: typeof import('ajv').default;
  Ajv2020: typeof import('ajv/dist/2020.js').default;
  addFormats: typeof import('ajv-formats').default;
}

let ajvModules: Promise<AjvModules> | undefined;

/** Ajv is large, so it loads when the first schema is used, and only then. */
function loadAjv(): Promise<AjvModules> {
  ajvModules ??= Promise.all([import('ajv'), import('ajv/dist/2020.js'), import('ajv-formats')]).then(([plain, recent, formats]) => ({
    Ajv: plain.default,
    Ajv2020: recent.default,
    addFormats: formats.default
  }));
  return ajvModules;
}

function createSchemaValidator({ Ajv, Ajv2020, addFormats }: AjvModules, draft: JsonSchemaDraft, warnings: string[]): Ajv {
  // Strict mode also refuses parts that the draft says to ignore. Only those become warnings; anything unknown still fails.
  const report = (message: unknown) => {
    const text = String(message);
    if (text.startsWith('strict mode: ') && (text.includes('unknown keyword') || !text.includes('ignored'))) throw new Error(text);
    warnings.push(text);
  };
  const options: AjvOptions = {
    allErrors: true,
    ownProperties: true,
    strict: true,
    strictSchema: 'log',
    allowMatchingProperties: true,
    strictTypes: false,
    strictTuples: false,
    strictRequired: false,
    // Draft-07 says that everything next to $ref is ignored; 2020-12 applies it.
    ...(draft === 'draft-07' && { ignoreKeywordsWithRef: true }),
    logger: { log: () => {}, warn: report, error: report }
  };
  const ajv = draft === 'draft-07' ? new Ajv(options) : new Ajv2020(options);
  addFormats(ajv as Ajv);
  // "nullable" is OpenAPI, not JSON Schema: without it the strict mode reports the word as unknown.
  ajv.removeKeyword('nullable');
  // Ajv divides binary fractions, so 0.3 would not be a multiple of 0.1.
  ajv.removeKeyword('multipleOf');
  ajv.addKeyword({
    keyword: 'multipleOf',
    type: 'number',
    schemaType: 'number',
    error: { message: 'must be a multiple of the number in "multipleOf"' },
    validate: (step: number, value: number) => {
      const a = parseDecimal(String(value));
      const b = parseDecimal(String(step));
      if (!a || !b) return false;
      const scale = Math.max(a.scale, b.scale);
      return digitsAtScale(a, scale) % digitsAtScale(b, scale) === 0n;
    }
  });
  // Ajv resolves $anchor but does not list it as a keyword.
  if (draft === '2020-12') ajv.addKeyword('$anchor');
  warnings.length = 0; // notices about the options above, not about the schema
  return ajv as Ajv;
}

function hasProtoKey(node: JsonNode): boolean {
  if (node.kind === 'array') return node.items.some(hasProtoKey);
  return node.kind === 'object' && node.entries.some((entry) => entry.key === '__proto__' || hasProtoKey(entry.value));
}

/** Keywords whose value maps names of the caller to schemas. */
const SCHEMA_MAPS = new Set(['properties', 'patternProperties', '$defs', 'definitions', 'dependentSchemas', 'dependencies']);
/** Keywords whose value holds names or data, never a schema. */
const SCHEMA_DATA = new Set(['dependentRequired', 'const', 'enum', 'default', 'examples']);

/** True when the word is used as a keyword somewhere in the schema, not only as the name of a property or definition. */
function usesKeyword(schema: unknown, word: string): boolean {
  if (typeof schema !== 'object' || schema === null) return false;
  return Object.entries(schema).some(([key, value]) => {
    if (key === word) return true;
    if (SCHEMA_DATA.has(key)) return false;
    if (SCHEMA_MAPS.has(key) && typeof value === 'object' && value !== null) {
      return Object.values(value).some((part) => usesKeyword(part, word));
    }
    return usesKeyword(value, word);
  });
}

/**
 * Validates with Ajv in strict mode. Anything in the schema that could not be applied (an unknown keyword
 * or format, a bad pattern, a remote $ref) throws, so "valid" always means that the whole schema was checked.
 */
export async function validateJsonSchema(
  dataRaw: string,
  schemaRaw: string,
  opts: SchemaOptions = {}
): Promise<JsonSchemaValidationResult> {
  // The size of the document is not the fault of the schema, so a large one gets more time.
  return checkJsonSchema(dataRaw, schemaRaw, opts, PATTERN_TIME_LIMIT_MS * Math.ceil(dataRaw.length / 1_000_000));
}

/** Documents that the caller has scanned already are not scanned again. */
export interface SchemaOptions {
  draft?: JsonSchemaDraft;
  dataScan?: ScannedJson;
  schemaScan?: ScannedJson;
}

/** One schema, compiled once, for any number of documents. A bad document gives its own error and does not stop the others. */
export async function validateManyAgainstSchema(
  dataRaws: string[],
  schemaRaw: string,
  opts: { draft?: JsonSchemaDraft; schemaScan?: ScannedJson } = {}
): Promise<Array<JsonSchemaValidationResult | { failure: string }>> {
  const schemaScan = opts.schemaScan ?? scanDocument(schemaRaw);
  if (!schemaScan.check.valid) throw new Error(`Schema JSON error: ${schemaScan.check.error?.message}`);
  const ajv = await loadAjv();
  const compiled = compileSchema(ajv, schemaRaw, schemaScan, opts.draft);
  if ('error' in compiled) throw new Error(compiled.error);
  return dataRaws.map((dataRaw) => {
    try {
      const dataScan = scanDocument(dataRaw);
      if (!dataScan.check.valid) return { valid: false, errors: [], checkedNodes: 0, error: `Data JSON error: ${dataScan.check.error?.message}` };
      const data = parseNamedJson('Data', dataRaw, dataScan);
      return runSchema(compiled, data, dataScan.check.metrics.nodeCount, PATTERN_TIME_LIMIT_MS * Math.ceil(dataRaw.length / 1_000_000));
    } catch (error) {
      return { failure: (error as Error).message };
    }
  });
}

interface CompiledSchema {
  validate: ReturnType<Ajv['compile']>;
  draft: JsonSchemaDraft;
  warnings: string[];
}

/** Reads the schema and compiles it. The result is an error when the schema is not an object or a boolean. */
function compileSchema(ajvModules: AjvModules, schemaRaw: string, schemaScan: ScannedJson, askedDraft?: JsonSchemaDraft): CompiledSchema | { error: string } {
  const schema = parseNamedJson('Schema', schemaRaw, schemaScan);
  if (typeof schema !== 'boolean' && (schema === null || typeof schema !== 'object' || Array.isArray(schema))) {
    return { error: 'Root schema must be a JSON object or boolean.' };
  }
  if (hasProtoKey(schemaScan.scan!.root)) {
    throw new Error('The schema uses the key "__proto__", which the validator would ignore. Rename it.');
  }

  const draft = resolveSchemaDraft(schema, askedDraft);
  if (usesKeyword(schema, 'contains') && usesKeyword(schema, 'unevaluatedItems')) {
    throw new Error('The schema uses "contains" together with "unevaluatedItems", which the validator does not support. Check the two in separate schemas.');
  }
  const warnings: string[] = [];
  const ajv = createSchemaValidator(ajvModules, draft, warnings);
  if (typeof schema === 'object') delete (schema as Record<string, unknown>).$schema; // already applied as the draft
  try {
    return { validate: ajv.compile(schema as Record<string, unknown> | boolean), draft, warnings };
  } catch (err) {
    throw new Error(`The schema cannot be applied as ${draft}: ${(err as Error).message}`);
  }
}

function runSchema({ validate, draft, warnings }: CompiledSchema, data: unknown, checkedNodes: number, timeLimit: number | null): JsonSchemaValidationResult {
  const run = () => validate(data) as boolean;
  const valid =
    timeLimit === null
      ? run()
      : withTimeLimit(
          run,
          `The validation took longer than ${timeLimit / 1000} second(s) and was stopped. Simplify the patterns in the schema, for example avoid (a+)+, or check a smaller document.`,
          timeLimit
        );
  const errors = (validate.errors ?? []).map(({ instancePath, schemaPath, keyword, message, params }) => ({
    instancePath,
    schemaPath,
    keyword,
    message: `${message ?? keyword}${keyword === 'additionalProperties' ? ` (found ${JSON.stringify(params.additionalProperty)})` : ''}`
  }));
  return { valid, errors, checkedNodes, draft, warnings };
}

async function checkJsonSchema(
  dataRaw: string,
  schemaRaw: string,
  opts: SchemaOptions,
  timeLimit: number | null
): Promise<JsonSchemaValidationResult> {
  const dataScan = opts.dataScan ?? scanDocument(dataRaw);
  const schemaScan = opts.schemaScan ?? scanDocument(schemaRaw);
  if (!dataScan.check.valid || !schemaScan.check.valid) {
    const msgs: string[] = [];
    if (!dataScan.check.valid) msgs.push(`Data JSON error: ${dataScan.check.error?.message}`);
    if (!schemaScan.check.valid) msgs.push(`Schema JSON error: ${schemaScan.check.error?.message}`);
    return { valid: false, errors: [], checkedNodes: 0, error: msgs.join(' | ') };
  }

  const data = parseNamedJson('Data', dataRaw, dataScan);
  const compiled = compileSchema(await loadAjv(), schemaRaw, schemaScan, opts.draft);
  if ('error' in compiled) return { valid: false, errors: [], checkedNodes: 0, error: compiled.error };
  return runSchema(compiled, data, dataScan.check.metrics.nodeCount, timeLimit);
}

const URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

/** The first of these formats that every text passes, judged by the same checks validateJsonSchema uses. */
function commonStringFormat(addFormats: AjvModules['addFormats'], texts: string[]): string | undefined {
  const passes = (name: 'email' | 'uri' | 'uuid' | 'date-time' | 'date', text: string): boolean => {
    const format = addFormats.get(name);
    if (format instanceof RegExp) return format.test(text);
    if (typeof format === 'function') return format(text);
    const check = typeof format === 'object' && 'validate' in format ? format.validate : undefined;
    return check instanceof RegExp ? check.test(text) : typeof check === 'function' && Boolean((check as (t: string) => unknown)(text));
  };
  return (['email', 'uri', 'uuid', 'date-time', 'date'] as const).find((name) =>
    texts.every((text) => (name !== 'uri' || URL_RE.test(text)) && passes(name, text))
  );
}

/** One schema for all samples: each keyword only concerns its own type, so mixed types can share it. */
function inferSchemaNode(addFormats: AjvModules['addFormats'], samples: unknown[]): Record<string, unknown> {
  if (samples.length === 0) return {};
  const texts = samples.filter((v) => typeof v === 'string');
  const lists = samples.filter((v) => Array.isArray(v));
  const objects = samples.filter((v): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v));
  const allIntegers = samples.every((v) => typeof v !== 'number' || Number.isInteger(v));
  const types = Array.from(
    new Set(
      samples.map((v) => {
        if (v === null) return 'null';
        if (Array.isArray(v)) return 'array';
        if (typeof v === 'number') return allIntegers ? 'integer' : 'number';
        return typeof v;
      })
    )
  );
  const schema: Record<string, unknown> = { type: types.length === 1 ? types[0] : types };
  if (texts.length > 0) {
    const format = commonStringFormat(addFormats, texts);
    if (format) schema.format = format;
  }
  if (objects.length > 0) {
    const byKey = new Map<string, unknown[]>();
    for (const object of objects) {
      for (const [key, value] of Object.entries(object)) {
        const values = byKey.get(key);
        if (values) values.push(value);
        else byKey.set(key, [value]);
      }
    }
    schema.properties = Object.fromEntries(Array.from(byKey, ([key, values]) => [key, inferSchemaNode(addFormats, values)]));
    schema.required = Array.from(byKey).filter(([, values]) => values.length === objects.length).map(([key]) => key);
  }
  if (lists.length > 0) schema.items = inferSchemaNode(addFormats, lists.flat());
  return schema;
}

export async function inferJsonSchema(dataRaw: string, draft: JsonSchemaDraft = '2020-12') {
  assertOneOf('draft', draft, ['draft-07', '2020-12']);
  const scanned = scanDocument(dataRaw);
  if (!scanned.check.valid) {
    return { schemaText: '', schema: {} as Record<string, unknown>, error: scanned.check.error?.message ?? 'Invalid JSON' };
  }
  const schema: Record<string, unknown> = {
    $schema:
      draft === 'draft-07'
        ? 'http://json-schema.org/draft-07/schema#'
        : 'https://json-schema.org/draft/2020-12/schema',
    ...inferSchemaNode((await loadAjv()).addFormats, [parseJsonExact(dataRaw, scanned)])
  };
  const schemaText = JSON.stringify(schema, null, 2);
  // No time limit: the schema holds no pattern of the caller, only formats that these texts have already passed.
  const proof = await checkJsonSchema(dataRaw, schemaText, {}, null);
  if (!proof.valid) {
    throw new Error(`The inferred schema does not accept its own sample: ${proof.errors[0]?.instancePath} ${proof.errors[0]?.message}`);
  }
  return { schema, schemaText };
}
