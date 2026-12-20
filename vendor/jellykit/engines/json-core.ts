import { createContext, Script } from 'node:vm';

export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function assertOneOf(name: string, value: string, allowed: readonly string[]): void {
  if (!allowed.includes(value)) {
    throw new Error(`Unknown ${name} "${value}". Use one of: ${allowed.join(', ')}.`);
  }
}


export const PATTERN_TIME_LIMIT_MS = 1000;
/** Characters, plus 10 for each text, that share one time limit. An ordinary pattern needs a small part of it. */
const PATTERN_BATCH_SIZE = 500_000;

/** Compiles a caller's pattern to work on whole characters (u flag), or says what is wrong with it. */
export function compilePattern(pattern: string, flags = ''): RegExp {
  if (pattern.length > 200) throw new Error(`The pattern has ${pattern.length} characters; the limit is 200.`);
  try {
    return new RegExp(pattern, /[uv]/.test(flags) ? flags : `${flags}u`);
  } catch (err) {
    throw new Error(
      `The pattern is not valid: ${(err as Error).message}. Escape the characters ^ $ \\ . * + ? ( ) [ ] { } | / with a backslash to match them literally, and no other punctuation.`
    );
  }
}

/** Runs a function that can be stopped, because some patterns practically never finish. The timeout of a script also stops what it calls. */
export function withTimeLimit<T>(run: () => T, tooLong: string, timeout = PATTERN_TIME_LIMIT_MS): T {
  try {
    return new Script('run()').runInContext(createContext({ run }), { timeout }) as T;
  } catch (err) {
    if ((err as { code?: string }).code !== 'ERR_SCRIPT_EXECUTION_TIMEOUT') throw err;
    throw new Error(tooLong);
  }
}

/** Applies a pattern to every text, with a time limit for each batch, so that a large file is not taken for a runaway pattern. */
export function mapWithPattern<T>(regex: RegExp, texts: string[], apply: (text: string) => T): T[] {
  const tooLong = `The pattern /${regex.source}/ took too long and was stopped. Simplify it, for example avoid (a+)+. If it is already simple, use a smaller file.`;
  const results: T[] = [];
  for (let next = 0; next < texts.length; ) {
    withTimeLimit(() => {
      for (let size = 0; next < texts.length && size < PATTERN_BATCH_SIZE; next++) {
        size += texts[next].length + 10;
        results.push(apply(texts[next]));
      }
    }, tooLong);
  }
  return results;
}

/** regex.test for every text, with a time limit. */
export function testPattern(regex: RegExp, texts: string[]): boolean[] {
  return mapWithPattern(regex, texts, (text) => {
    regex.lastIndex = 0;
    return regex.test(text);
  });
}


export interface JsonMetrics {
  valid: boolean;
  byteSize: number;
  charCount: number;
  lineCount: number;
  keyCount: number;
  maxDepth: number;
  nodeCount: number;
  objectCount: number;
  arrayCount: number;
  primitiveCount: number;
  rootType: string;
}

export interface JsonValidationResult {
  valid: boolean;
  value?: unknown;
  error?: {
    message: string;
    line: number;
    column: number;
    offset: number;
    snippet: string;
  };
  /** Keys that occur more than once in one object. JSON.parse keeps only the last value of each. */
  duplicateKeys: Array<{ key: string; path: string; line: number; column: number }>;
  metrics: JsonMetrics;
}

/** A parsed document that keeps numbers and strings as written, and every key in its place. */
export type JsonNode =
  | { kind: 'object'; entries: JsonEntry[] }
  | { kind: 'array'; items: JsonNode[] }
  | { kind: 'scalar'; raw: string; offset: number };

export interface JsonEntry {
  key: string;
  rawKey: string;
  value: JsonNode;
}

export interface JsonScan {
  text: string;
  root: JsonNode;
  duplicates: Array<{ key: string; path: string; offset: number }>;
  maxDepth: number;
  objectCount: number;
  arrayCount: number;
  keyCount: number;
  nodeCount: number;
}

class JsonSyntaxError extends Error {
  offset: number;
  constructor(offset: number) {
    super(`Invalid JSON at offset ${offset}`);
    this.offset = offset;
  }
}

const MAX_JSON_DEPTH = 1000;

export function stripBom(text: string): string {
  return text.startsWith('\uFEFF') ? text.slice(1) : text;
}

function lineAndColumn(text: string, offset: number): { line: number; column: number } {
  let line = 1;
  let lineStart = 0;
  for (let i = text.indexOf('\n'); i >= 0 && i < offset; i = text.indexOf('\n', i + 1)) {
    line++;
    lineStart = i + 1;
  }
  return { line, column: offset - lineStart + 1 };
}

export function jsonPathSegment(key: string): string {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? `.${key}` : `[${JSON.stringify(key)}]`;
}

/** Strict RFC 8259 scan without recursion. Throws JsonSyntaxError at the first character that does not fit. */
function scanJson(text: string): JsonScan {
  const stack: Array<{ node: Extract<JsonNode, { kind: 'object' | 'array' }>; keys: Set<string> }> = [];
  const duplicates: JsonScan['duplicates'] = [];
  const numberRe = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
  let root: JsonNode | undefined;
  let pendingKey: { key: string; rawKey: string } = { key: '', rawKey: '""' };
  let maxDepth = 1;
  let objectCount = 0;
  let arrayCount = 0;
  let keyCount = 0;
  let nodeCount = 0;
  let i = 0;

  const skipWs = () => {
    while (text[i] === ' ' || text[i] === '\t' || text[i] === '\n' || text[i] === '\r') i++;
  };
  const readString = (): string => {
    const start = i;
    if (text[i] !== '"') throw new JsonSyntaxError(i);
    for (i++; ; i++) {
      const code = text.charCodeAt(i);
      if (code === 34) return text.slice(start, ++i);
      if (!(code >= 32)) throw new JsonSyntaxError(i); // control character or end of input
      if (code === 92) {
        i++;
        if (text[i] === 'u') {
          if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 1, i + 5))) throw new JsonSyntaxError(i);
          i += 4;
        } else if (i >= text.length || !'"\\/bfnrt'.includes(text[i])) {
          throw new JsonSyntaxError(i);
        }
      }
    }
  };
  const readKey = () => {
    skipWs();
    const offset = i;
    const rawKey = readString();
    const key = JSON.parse(rawKey) as string;
    const { keys } = stack[stack.length - 1];
    if (keys.has(key)) {
      let path = '$';
      for (const { node } of stack.slice(0, -1)) {
        path += node.kind === 'array' ? `[${node.items.length - 1}]` : jsonPathSegment(node.entries[node.entries.length - 1].key);
      }
      duplicates.push({ key, path: path + jsonPathSegment(key), offset });
    }
    keys.add(key);
    keyCount++;
    pendingKey = { key, rawKey };
    skipWs();
    if (text[i] !== ':') throw new JsonSyntaxError(i);
    i++;
  };
  const place = (node: JsonNode) => {
    nodeCount++;
    maxDepth = Math.max(maxDepth, stack.length + 1);
    const parent = stack[stack.length - 1]?.node;
    if (!parent) root = node;
    else if (parent.kind === 'array') parent.items.push(node);
    else parent.entries.push({ ...pendingKey, value: node });
  };

  for (;;) {
    skipWs();
    const ch = text[i];
    if (ch === '{' || ch === '[') {
      const node: JsonNode = ch === '{' ? { kind: 'object', entries: [] } : { kind: 'array', items: [] };
      if (ch === '{') objectCount++;
      else arrayCount++;
      place(node);
      stack.push({ node, keys: new Set() });
      i++;
      skipWs();
      if (text[i] !== (ch === '{' ? '}' : ']')) {
        if (ch === '{') readKey();
        continue;
      }
    } else {
      const offset = i;
      if (ch === '"') {
        readString();
      } else {
        numberRe.lastIndex = i;
        const literal = ['true', 'false', 'null'].find((word) => text.startsWith(word, offset)) ?? numberRe.exec(text)?.[0];
        if (!literal) throw new JsonSyntaxError(i);
        i += literal.length;
      }
      place({ kind: 'scalar', raw: text.slice(offset, i), offset });
    }

    // After a value: close containers until a comma asks for the next one.
    for (;;) {
      skipWs();
      const top = stack[stack.length - 1]?.node;
      if (!top) {
        if (i < text.length) throw new JsonSyntaxError(i);
        return { text, root: root as JsonNode, duplicates, maxDepth, objectCount, arrayCount, keyCount, nodeCount };
      }
      if (text[i] === (top.kind === 'object' ? '}' : ']')) {
        i++;
        stack.pop();
        continue;
      }
      if (text[i] !== ',') throw new JsonSyntaxError(i);
      i++;
      if (top.kind === 'object') readKey();
      break;
    }
  }
}

/** Parses JSON into nodes. Throws on invalid JSON, duplicate keys and extreme nesting. */
export function parseJsonNodes(input: string): JsonNode {
  return scanJsonStrict(input).scan.root;
}

/** A document that was scanned once: what validateJson says, and the nodes when it is valid. */
export interface ScannedJson {
  check: JsonValidationResult;
  scan?: JsonScan;
}

/** Scans a document, once. */
export function scanDocument(input: string): ScannedJson {
  return scanWithOptions(input, {});
}

/** Throws on duplicate keys and extreme nesting, as parseJsonNodes does, without scanning again. */
export function scanJsonStrict(input: string, scanned: ScannedJson = scanDocument(input)): { scan: JsonScan; value: unknown } {
  const { check, scan } = scanned;
  if (check.error) {
    throw new Error(`Invalid JSON at line ${check.error.line}, column ${check.error.column}: ${check.error.message}`);
  }
  if (check.duplicateKeys.length > 0) {
    const { key, path, line, column } = check.duplicateKeys[0];
    const more = check.duplicateKeys.length > 1 ? ` ${check.duplicateKeys.length - 1} more duplicate key(s) follow.` : '';
    throw new Error(`Duplicate key ${JSON.stringify(key)} at line ${line}, column ${column} (${path}). Remove or rename one of them.${more}`);
  }
  if (scan!.maxDepth > MAX_JSON_DEPTH) {
    throw new Error(`The JSON is nested ${scan!.maxDepth} levels deep; the limit is ${MAX_JSON_DEPTH}.`);
  }
  return { scan: scan!, value: check.value };
}

/**
 * JSON.parse that never changes data: duplicate keys are an error, and so is a number
 * that a JavaScript number cannot hold exactly (9007199254740993, 1e400).
 */
export function parseJsonExact(input: string, scanned?: ScannedJson): unknown {
  const {
    scan: { text, root },
    value
  } = scanJsonStrict(input, scanned);
  const visit = (node: JsonNode) => {
    if (node.kind === 'array') node.items.forEach(visit);
    else if (node.kind === 'object') node.entries.forEach((entry) => visit(entry.value));
    else if (/^[-\d]/.test(node.raw) && !isExactNumber(node.raw)) {
      const { line, column } = lineAndColumn(text, node.offset);
      throw new Error(
        `The number ${node.raw} at line ${line}, column ${column} cannot be kept exactly (it would become ${Number(node.raw)}). Write it as a string.`
      );
    }
  };
  visit(root);
  return value;
}

export function parseNamedJson(name: string, input: string, scanned?: ScannedJson): unknown {
  try {
    return parseJsonExact(input, scanned);
  } catch (err) {
    throw new Error(`${name} JSON: ${(err as Error).message}`);
  }
}

/** One spelling per value: sign, significant digits, exponent. 1.0, 1 and 10e-1 give the same text. */
function canonicalNumber(text: string): string {
  const match = /^([+-]?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(text);
  if (!match) return text;
  const digits = (match[2] + (match[3] ?? '')).replace(/^0+/, '');
  const significant = digits.replace(/0+$/, '');
  if (!significant) return '0';
  const exponent = Number(match[4] ?? 0) - (match[3]?.length ?? 0) + digits.length - significant.length;
  return `${match[1] === '-' ? '-' : ''}${significant}e${exponent}`;
}

/** True when the decimal text survives a round trip through a JavaScript number. */
export function isExactNumber(text: string): boolean {
  const n = Number(text);
  return Number.isFinite(n) && canonicalNumber(text) === canonicalNumber(String(n));
}


/** Writes nodes back as JSON. An empty indent gives one line without spaces. */
export function renderJsonNode(node: JsonNode, indent = '', lineStart = '\n'): string {
  if (node.kind === 'scalar') return node.raw;
  const isObject = node.kind === 'object';
  const inner = indent ? lineStart + indent : '';
  const parts = isObject
    ? node.entries.map((e) => `${e.rawKey}:${indent ? ' ' : ''}${renderJsonNode(e.value, indent, inner)}`)
    : node.items.map((item) => renderJsonNode(item, indent, inner));
  const [open, close] = isObject ? '{}' : '[]';
  if (parts.length === 0) return open + close;
  return `${open}${inner}${parts.join(`,${inner}`)}${indent ? lineStart : ''}${close}`;
}

/** Compares keys by code unit, so number-like keys are sorted as text too. */
export function sortJsonNode(node: JsonNode, order: 'asc' | 'desc', deep: boolean): JsonNode {
  if (node.kind === 'scalar') return node;
  if (node.kind === 'array') {
    return deep ? { kind: 'array', items: node.items.map((item) => sortJsonNode(item, order, deep)) } : node;
  }
  const direction = order === 'desc' ? -1 : 1;
  const entries = [...node.entries].sort((a, b) => (a.key < b.key ? -direction : direction));
  return { kind: 'object', entries: deep ? entries.map((e) => ({ ...e, value: sortJsonNode(e.value, order, deep) })) : entries };
}

/** Changes only whitespace and key order; numbers and strings stay exactly as written. */
export function formatJsonText(
  input: string,
  opts: { indent: '2' | '4' | 'tab' | 'none'; sortKeys?: 'asc' | 'desc'; sortDepth?: 'all' | 'top'; trailingNewline?: boolean }
): string {
  assertOneOf('indent', opts.indent, ['2', '4', 'tab', 'none']);
  if (opts.sortKeys !== undefined) assertOneOf('sort order', opts.sortKeys, ['asc', 'desc']);
  if (opts.sortDepth !== undefined) {
    assertOneOf('sort depth', opts.sortDepth, ['all', 'top']);
    if (!opts.sortKeys) throw new Error('A sort depth needs a sort order: give "asc" or "desc" as well.');
  }
  let root = parseJsonNodes(input);
  if (opts.sortKeys) root = sortJsonNode(root, opts.sortKeys, opts.sortDepth !== 'top');
  const indent = opts.indent === 'none' ? '' : opts.indent === 'tab' ? '\t' : ' '.repeat(Number(opts.indent));
  return renderJsonNode(root, indent) + (opts.trailingNewline ? '\n' : '');
}

/** Blanks out comments and trailing commas, so that every other character keeps its position. */
function maskRelaxedJson(raw: string, allowComments: boolean, allowTrailingCommas: boolean): string {
  const out = raw.split('');
  let last = ''; // last characters that are neither space nor comment
  let beforeLast = '';
  let lastIndex = -1;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (/\s/.test(ch)) continue;
    if (allowComments && ch === '/' && (raw[i + 1] === '/' || raw[i + 1] === '*')) {
      const isLine = raw[i + 1] === '/';
      const close = isLine ? raw.slice(i).search(/[\r\n]/) : raw.indexOf('*/', i + 2);
      if (!isLine && close < 0) break; // an unclosed comment stays, and is reported as the error
      const end = isLine ? (close < 0 ? raw.length : i + close) : close + 2;
      for (; i < end; i++) if (raw[i] !== '\n' && raw[i] !== '\r') out[i] = ' ';
      i--;
      continue;
    }
    if (allowTrailingCommas && (ch === ']' || ch === '}') && last === ',' && beforeLast && !'[{,:'.includes(beforeLast)) {
      out[lastIndex] = ' ';
    }
    beforeLast = last;
    last = ch;
    lastIndex = i;
    if (ch === '"') {
      for (i++; i < raw.length && raw[i] !== '"'; i++) if (raw[i] === '\\') i++;
    }
  }
  return out.join('');
}

function computeJsonMetrics(raw: string, scan: JsonScan | null): JsonMetrics {
  return {
    valid: scan !== null,
    byteSize: utf8ByteLength(raw),
    charCount: raw.length,
    // A final line break ends the last line; it does not start another one.
    lineCount: raw ? raw.replace(/\r?\n$/, '').split(/\r?\n/).length : 0,
    keyCount: scan?.keyCount ?? 0,
    maxDepth: scan?.maxDepth ?? 0,
    nodeCount: scan?.nodeCount ?? 0,
    objectCount: scan?.objectCount ?? 0,
    arrayCount: scan?.arrayCount ?? 0,
    primitiveCount: scan ? scan.nodeCount - scan.objectCount - scan.arrayCount : 0,
    rootType: scan ? jsonNodeType(scan.root) : 'invalid'
  };
}

export function jsonNodeType(node: JsonNode | undefined): string {
  if (!node) return 'missing';
  if (node.kind !== 'scalar') return node.kind;
  const value: unknown = JSON.parse(node.raw);
  return value === null ? 'null' : typeof value;
}

function locateJsonError(raw: string, message: string, offset: number) {
  const { line, column } = lineAndColumn(raw, offset);
  const targetLine = raw.split(/\r?\n/)[line - 1] ?? '';
  const pointer = `${' '.repeat(column - 1)}^`;
  const snippet = `${line} | ${targetLine}\n${' '.repeat(String(line).length)} | ${pointer}`;
  return { message, line, column, offset, snippet };
}

export function validateJson(
  input: string,
  opts: { allowComments?: boolean; allowTrailingCommas?: boolean } = {}
): JsonValidationResult {
  return scanWithOptions(input, opts).check;
}

function scanWithOptions(input: string, opts: { allowComments?: boolean; allowTrailingCommas?: boolean }): ScannedJson {
  if (!input.trim()) {
    return {
      check: {
        valid: false,
        error: { message: 'JSON input is empty.', line: 1, column: 1, offset: 0, snippet: '1 | ' },
        duplicateKeys: [],
        metrics: computeJsonMetrics(input, null)
      }
    };
  }

  const text = stripBom(input);
  const source =
    opts.allowComments || opts.allowTrailingCommas
      ? maskRelaxedJson(text, opts.allowComments ?? false, opts.allowTrailingCommas ?? false)
      : text;
  let scan: JsonScan;
  try {
    scan = scanJson(source);
  } catch (err) {
    if (!(err instanceof JsonSyntaxError)) throw err;
    let message = err.message;
    try {
      JSON.parse(source);
    } catch (nativeError) {
      message = (nativeError as Error).message;
    }
    return {
      check: {
        valid: false,
        error: locateJsonError(text, message, err.offset),
        duplicateKeys: [],
        metrics: computeJsonMetrics(input, null)
      }
    };
  }
  return {
    check: {
      valid: true,
      value: JSON.parse(source),
      duplicateKeys: scan.duplicates.map(({ key, path, offset }) => ({ key, path, ...lineAndColumn(text, offset) })),
      metrics: computeJsonMetrics(input, scan)
    },
    scan
  };
}
