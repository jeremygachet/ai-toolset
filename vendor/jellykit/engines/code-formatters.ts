import { XMLBuilder, XMLParser, XMLValidator } from 'fast-xml-parser';
import * as yaml from 'js-yaml';
import Papa from 'papaparse';
import { format as sqlFormatterLib, type KeywordCase, type SqlLanguage } from 'sql-formatter';
import {
  compilePattern,
  isExactNumber,
  parseJsonExact,
  parseJsonNodes,
  renderJsonNode,
  sortJsonNode,
  testPattern,
  type JsonEntry,
  type JsonNode
} from './csv-json-engine';

export type SqlInsertDialect = 'standard' | 'postgresql' | 'mysql' | 'sqlite' | 'sqlserver';
export type SqlFormatLanguage =
  | 'sql'
  | 'postgresql'
  | 'mysql'
  | 'sqlite'
  | 'mariadb'
  | 'transactsql'
  | 'bigquery'
  | 'snowflake'
  | 'plsql'
  | 'duckdb'
  | 'redshift'
  | 'spark'
  | 'trino'
  | 'clickhouse'
  | 'hive';

export type IndentOption = number | string;

function resolveIndent(indent: IndentOption = 2): string {
  if (typeof indent === 'string') return indent;
  return ' '.repeat(Math.max(0, Math.min(8, indent)));
}

function resolveIndentNumber(indent: IndentOption = 2): number {
  if (typeof indent === 'number') return Math.max(0, Math.min(8, indent));
  return indent === '\t' ? 2 : indent.length;
}

function parseJsonStrict(input: string): unknown {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('JSON input is empty.');
  }
  try {
    return JSON.parse(trimmed);
  } catch (err) {
    throw new Error(`Invalid JSON: ${err instanceof Error ? err.message : String(err)}`);
  }
}

function jsonIndent(indent: IndentOption = 2): string {
  const valid = typeof indent === 'number' ? Number.isInteger(indent) && indent >= 0 && indent <= 10 : /^[ \t]*$/.test(indent);
  if (!valid) throw new Error(`The indent must be a whole number from 0 to 10, or spaces or tabs, not ${JSON.stringify(indent)}.`);
  return typeof indent === 'number' ? ' '.repeat(indent) : indent;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/** Turns white space that JSON does not allow, such as a pasted no-break space, into spaces around the document. Positions stay the same. */
function plainEdges(input: string): string {
  const text = input.replace(/^\uFEFF/, '');
  const start = text.length - text.trimStart().length;
  const end = Math.max(start, text.trimEnd().length);
  const plain = (edge: string) => edge.replace(/[^ \t\r\n]/g, ' ');
  return plain(text.slice(0, start)) + text.slice(start, end) + plain(text.slice(end));
}

/** The first ten places, and how many more there are. */
function listPlaces(places: string[]): string {
  const more = places.length > 10 ? ` and ${places.length - 10} more` : '';
  return places.slice(0, 10).join(', ') + more;
}

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// ---------------------------------------------------------------------------
// 1. JSON Escape & Unescape
// ---------------------------------------------------------------------------

export function escapeJsonString(input: string, options: { wrapQuotes?: boolean } = {}): string {
  const serialized = JSON.stringify(input);
  return options.wrapQuotes ? serialized : serialized.slice(1, -1);
}

export function unescapeJsonString(input: string): string {
  // Editors end a file with a line break that is not part of the escaped text.
  const source = input.replace(/\r?\n$/, '');
  const trimmed = source.trim();
  const isLiteral = trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"');
  let text: string;
  try {
    text = JSON.parse(isLiteral ? trimmed : `"${source}"`) as string;
  } catch (err) {
    throw new Error(`Invalid escaped JSON string: ${err instanceof Error ? err.message : String(err)}`);
  }
  const half = /\p{Surrogate}/u.exec(text);
  if (half) {
    throw new Error(`The text holds half of a surrogate pair (\\u${half[0].charCodeAt(0).toString(16)}), which is not a character and cannot be saved.`);
  }
  return text;
}

// ---------------------------------------------------------------------------
// 2. JSON Flatten & Unflatten
// ---------------------------------------------------------------------------

const jsonEntry = (key: string, value: JsonNode): JsonEntry => ({ key, rawKey: JSON.stringify(key), value });

export function flattenJson(
  input: string,
  options: { delimiter?: string; indent?: IndentOption } = {}
): string {
  return flattenJsonWithWarnings(input, options).output;
}

export function flattenJsonWithWarnings(
  input: string,
  options: { delimiter?: string; indent?: IndentOption } = {}
): { output: string; warnings: string[] } {
  const delimiter = options.delimiter ?? '.';
  if (!delimiter) throw new Error('The separator cannot be empty.');
  const root = parseJsonNodes(plainEdges(input));
  if (root.kind === 'scalar') throw new Error('Only an object or an array can be flattened.');

  const entries: JsonEntry[] = [];
  const listLike: string[] = [];
  const walk = (node: JsonNode, path: string[]) => {
    let children: Array<[string, JsonNode]> = [];
    if (node.kind === 'object') {
      children = node.entries.map((e) => [e.key, e.value]);
      const keys = new Set(node.entries.map((e) => e.key));
      if (keys.size > 0 && node.entries.every((_, i) => keys.has(String(i)))) {
        listLike.push(path.length > 0 ? JSON.stringify(path.join(delimiter)) : 'the top level');
      }
    }
    else if (node.kind === 'array') children = node.items.map((item, i) => [String(i), item]);
    if (children.length === 0 && path.length > 0) {
      const name = path.join(delimiter);
      const back = name.split(delimiter);
      if (back.length !== path.length || back.some((part, i) => part !== path[i])) {
        const key = path.find((part) => part.includes(delimiter)) ?? name;
        throw new Error(
          `The key ${JSON.stringify(key)} clashes with the separator ${JSON.stringify(delimiter)}, so the result would be ambiguous. Choose another separator.`
        );
      }
      entries.push(jsonEntry(name, node));
      return;
    }
    for (const [key, child] of children) walk(child, [...path, key]);
  };
  walk(root, []);
  const warnings =
    listLike.length > 0
      ? [`The number keys of ${listPlaces(listLike)} run from 0 without a gap, so the flat keys look like those of a list and unflattening makes a list.`]
      : [];
  if (root.kind === 'array' && root.items.length === 0) return { output: '[]', warnings };
  return { output: renderJsonNode({ kind: 'object', entries }, jsonIndent(options.indent)), warnings };
}

type FlatBranch = Map<string, FlatBranch | JsonNode>;

export function unflattenJson(
  input: string,
  options: { delimiter?: string; indent?: IndentOption } = {}
): string {
  return unflattenJsonWithWarnings(input, options).output;
}

export function unflattenJsonWithWarnings(
  input: string,
  options: { delimiter?: string; indent?: IndentOption } = {}
): { output: string; warnings: string[]; assumptions: string[] } {
  const delimiter = options.delimiter ?? '.';
  if (!delimiter) throw new Error('The separator cannot be empty.');
  const flat = parseJsonNodes(plainEdges(input));
  if (flat.kind !== 'object') throw new Error('Only an object with flat keys can be unflattened.');

  const root: FlatBranch = new Map();
  for (const { key: flatKey, value } of flat.entries) {
    const parts = flatKey.split(delimiter);
    const unsafe = parts.find((part) => UNSAFE_KEYS.has(part));
    if (unsafe) throw new Error(`Unsafe property key "${unsafe}" is not allowed.`);
    let branch = root;
    parts.forEach((part, i) => {
      const existing = branch.get(part);
      const isLast = i === parts.length - 1;
      if (existing !== undefined && (isLast || !(existing instanceof Map))) {
        const name = JSON.stringify(parts.slice(0, i + 1).join(delimiter));
        throw new Error(`${name} is used as a value and also as the parent of other keys. Remove one of the two.`);
      }
      if (isLast) {
        branch.set(part, value);
      } else if (existing instanceof Map) {
        branch = existing;
      } else {
        const created: FlatBranch = new Map();
        branch.set(part, created);
        branch = created;
      }
    });
  }

  const notLists: string[] = [];
  const lists: string[] = [];
  const build = (branch: FlatBranch, path: string[]): JsonNode => {
    const children = new Map<string, JsonNode>();
    for (const [key, child] of branch) children.set(key, child instanceof Map ? build(child, [...path, key]) : child);
    const keys = Array.from(children.keys());
    if (keys.length > 0 && keys.every((key) => /^(0|[1-9]\d*)$/.test(key))) {
      const place = path.length > 0 ? JSON.stringify(path.join(delimiter)) : 'the top level';
      const missing = keys.findIndex((_, i) => !children.has(String(i)));
      if (missing < 0) {
        lists.push(place);
        return { kind: 'array', items: keys.map((_, i) => children.get(String(i)) as JsonNode) };
      }
      if (missing > 0) {
        throw new Error(`The list ${path.length > 0 ? place : 'at the top level'} has a gap: the missing position is ${missing}. Add it, or renumber the keys.`);
      }
      notLists.push(place);
    }
    return { kind: 'object', entries: Array.from(children, ([key, node]) => jsonEntry(key, node)) };
  };
  const output = renderJsonNode(build(root, []), jsonIndent(options.indent));
  const warnings =
    notLists.length > 0 ? [`The number keys of ${listPlaces(notLists)} do not start at 0, so they became an object and not a list.`] : [];
  const assumptions = lists.length > 0 ? [`Number keys from 0 without a gap were read as a list: ${listPlaces(lists)}.`] : [];
  return { output, warnings, assumptions };
}

// ---------------------------------------------------------------------------
// 3. JSON Minifier & Sort Keys
// ---------------------------------------------------------------------------

export function minifyJson(input: string): string {
  return renderJsonNode(parseJsonNodes(plainEdges(input)));
}

export function sortJsonKeys(
  input: string,
  options: { order?: 'asc' | 'desc'; deep?: boolean; indent?: IndentOption } = {}
): string {
  return renderJsonNode(sortJsonNode(parseJsonNodes(plainEdges(input)), options.order ?? 'asc', options.deep ?? true), jsonIndent(options.indent));
}

// ---------------------------------------------------------------------------
// 4. JSONPath Evaluator (RFC 9535 without function extensions)
// ---------------------------------------------------------------------------
// Beyond the RFC: the leading "$" may be left out, names after a dot may hold "-", "===" and "!==" mean
// "==" and "!=", and "=~ /pattern/flags" tests a string. Anything else that is not in the RFC is an error.

type Selector =
  | { kind: 'name'; name: string }
  | { kind: 'wildcard' }
  | { kind: 'index'; index: number }
  | { kind: 'slice'; start?: number; end?: number; step: number }
  | { kind: 'filter'; test: Logical };

interface PathSegment {
  descend: boolean;
  selectors: Selector[];
}

interface PathQuery {
  absolute: boolean;
  segments: PathSegment[];
}

type Operand = { literal: unknown } | { query: PathQuery };

type Logical =
  | { op: 'or' | 'and'; parts: Logical[] }
  | { op: 'not'; part: Logical }
  | { op: 'exists'; query: PathQuery }
  | { op: 'match'; query: PathQuery; regex: RegExp }
  | { op: 'compare'; operator: string; left: Operand; right: Operand };

/**
 * Characters that make a name after a dot an error. RFC 9535 forbids half characters (surrogates) there. It allows the
 * others, but then a pasted or mistyped character silently becomes part of a name that no object has:
 * - white space, and characters that show nothing
 * - punctuation and mathematical signs that all scripts share, such as ＞ ≥ 。 “ –, except those that belong to words
 *   (ID_Continue, as in col·legi), emoji, "-", and signs that do not look like an operator, a separator or a quote
 * - signs outside these classes that look like JSONPath: quotes, dots and bars, < > = : ~ ^ * and the full-width $
 */
const STRAY_IN_NAME = new RegExp(
  String.raw`(?<invisible>[\s\p{Cc}\p{Cs}\p{Default_Ignorable_Code_Point}\p{Noncharacter_Code_Point}\uFFF9-\uFFFC\u2800])|[[[\p{P}\p{Sm}]&&\p{Script=Common}]--[\p{ID_Continue}\p{Extended_Pictographic}\-§¶†‡•‣‰‱※¡¿∂∆∇∏∑√∞]]` +
    String.raw`|[´˂-˅˗˜˭˸꞉꞊＾｀￣￤￨¦\u2500-\u257F＄﹩\u0589\u05C0\u05C3\u066A-\u066D\u06D4\uFB29]`,
  'v'
);

/** Letters and marks of the scripts in which the joiners U+200C and U+200D change how a word is written. */
const JOINED = String.raw`[[\p{L}\p{M}]--[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Armenian}\p{Script=Georgian}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Bopomofo}\p{Script=Common}\p{Script=Inherited}]]`;
/** The places where such a character is a real part of a word or an emoji. */
const PART_OF_NAME = new RegExp(
  [
    String.raw`(?<=${JOINED}\p{M}*)[\u200C\u200D](?=[\p{L}\p{M}\p{N}])|(?<=[\p{L}\p{M}\p{N}])[\u200C\u200D](?=${JOINED})`,
    // After the sign that removes a vowel (virama), a joiner can also end a word.
    String.raw`(?<=[\u094D\u09CD\u0A4D\u0ACD\u0B4D\u0BCD\u0C4D\u0CCD\u0D4D\u0DCA])[\u200C\u200D]`,
    // Mongolian vowel separator, then the characters that choose the form of a letter.
    String.raw`(?<=[\p{Script=Mongolian}&&\p{L}][\u180B-\u180D\u180F]?)\u180E(?=[\p{Script=Mongolian}&&\p{L}])`,
    String.raw`(?<=[\p{Script=Mongolian}&&\p{L}])[\u180B-\u180D\u180F]`,
    String.raw`(?<=[\p{Script=Han}\p{Script=Myanmar}\p{Script=Phags_Pa}])[\uFE00-\uFE02\u{E0100}-\u{E01EF}]`,
    // Emoji: text or picture form, keycaps, groups, and flags of regions.
    String.raw`(?<=\p{Extended_Pictographic})[\uFE0E\uFE0F]|(?<=[0-9])\uFE0F(?=\u20E3)`,
    String.raw`(?<=[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])\u200D(?=\p{Extended_Pictographic})`,
    String.raw`(?<=\u{1F3F4}[\u{E0020}-\u{E007E}]{0,6})[\u{E0020}-\u{E007F}]`,
    // Apostrophe inside a word, as in об’єкт.
    String.raw`(?<=\p{L}\p{M}*)[‘’](?=\p{L})`
  ].join('|'),
  'gv'
);

/** The first character that does not belong in a name after a dot, with its position. */
function findStray(name: string): { index: number; label: string } | undefined {
  const stray = STRAY_IN_NAME.exec(name.replace(PART_OF_NAME, (part) => '_'.repeat(part.length)));
  if (!stray) return undefined;
  const code = `U+${stray[0].codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`;
  const label = /\p{Cs}/u.test(stray[0])
    ? `half of a character (${code})`
    : stray[0] === '\u00A0'
      ? `a no-break space (${code})`
      : stray.groups?.invisible
        ? `the invisible character ${code}`
        : `${stray[0]} (${code})`;
  return { index: stray.index, label };
}

function parseJsonPath(expression: string): PathSegment[] {
  let src = expression.trim();
  if (!src) throw new Error('The JSONPath expression cannot be empty.');
  if (!src.startsWith('$')) src = src.startsWith('.') || src.startsWith('[') ? `$${src}` : `$.${src}`;
  let i = 0;

  const fail = (expected: string): never => {
    const found = i < src.length ? `found ${JSON.stringify(src.slice(i, i + 12))}` : 'the expression ends';
    throw new Error(`JSONPath ${JSON.stringify(src)}, character ${i + 1}: expected ${expected}, but ${found}.`);
  };
  const skipWs = () => {
    while (i < src.length && ' \t\n\r'.includes(src[i])) i++;
  };
  const take = (text: string): boolean => {
    if (!src.startsWith(text, i)) return false;
    i += text.length;
    return true;
  };
  const takeRe = (re: RegExp): string | undefined => {
    re.lastIndex = i;
    const match = re.exec(src)?.[0];
    if (match) i += match.length;
    return match;
  };

  const quoted = (): string => {
    const quote = src[i++];
    const escapes: Record<string, string> = { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', '/': '/', '\\': '\\', [quote]: quote };
    let out = '';
    for (; i < src.length; i++) {
      if (src[i] === quote) {
        i++;
        return out;
      }
      if (src[i] !== '\\') {
        out += src[i];
        continue;
      }
      i++;
      const hex = /^u([0-9a-fA-F]{4})/.exec(src.slice(i, i + 5));
      if (hex) {
        out += String.fromCharCode(parseInt(hex[1], 16));
        i += 4;
      } else {
        out += escapes[src[i]] ?? fail('a valid escape');
      }
    }
    return fail(`a closing ${quote}`);
  };

  const integer = (): number | undefined => {
    const text = takeRe(/-?\d+/y);
    if (text === undefined) return undefined;
    const value = Number(text);
    if (!/^(?:0|-?[1-9]\d*)$/.test(text) || !Number.isSafeInteger(value)) {
      i -= text.length;
      fail('a whole number without leading zeros');
    }
    return value;
  };

  const selector = (): Selector => {
    if (take('*')) return { kind: 'wildcard' };
    if (src[i] === '"' || src[i] === "'") return { kind: 'name', name: quoted() };
    if (take('?')) return { kind: 'filter', test: logicalOr() };
    const start = integer();
    skipWs();
    if (!take(':')) {
      return start === undefined ? fail('a quoted name, a number, a slice, * or a ?filter') : { kind: 'index', index: start };
    }
    skipWs();
    const end = integer();
    skipWs();
    let step: number | undefined;
    if (take(':')) {
      skipWs();
      step = integer();
    }
    return { kind: 'slice', start, end, step: step ?? 1 };
  };

  const segments = (): PathSegment[] => {
    const out: PathSegment[] = [];
    for (;;) {
      skipWs();
      const descend = take('..');
      if (take('[')) {
        const selectors: Selector[] = [];
        do {
          skipWs();
          selectors.push(selector());
          skipWs();
        } while (take(','));
        if (!take(']')) fail('"," or "]"');
        out.push({ descend, selectors });
      } else if (descend || take('.')) {
        if (take('*')) {
          out.push({ descend, selectors: [{ kind: 'wildcard' }] });
          continue;
        }
        const name =
          takeRe(/[A-Za-z_\u0080-\u{10FFFF}][-\w\u0080-\u{10FFFF}]*/uy) ?? fail('a name or *; other names need brackets and quotes');
        const stray = findStray(name);
        if (stray) {
          throw new Error(
            `JSONPath ${JSON.stringify(src)}, character ${i - name.length + stray.index + 1}: the name after the dot contains ${stray.label}. ` +
              'Use plain signs such as . > != or a normal space, or put the name in brackets and quotes if the character belongs to it.'
          );
        }
        if (src[i] === '(') fail('no function, because functions such as length() are not supported');
        out.push({ descend, selectors: [{ kind: 'name', name }] });
      } else {
        return out;
      }
    }
  };

  const query = (): PathQuery | undefined => {
    if (src[i] !== '@' && src[i] !== '$') return undefined;
    const absolute = src[i++] === '$';
    return { absolute, segments: segments() };
  };

  const operand = (): Operand => {
    const path = query();
    if (path) return { query: path };
    if (src[i] === '"' || src[i] === "'") return { literal: quoted() };
    const word = takeRe(/(?:true|false|null)(?![\w(])/y) ?? takeRe(/-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y);
    if (word === undefined) return fail('@, $, a quoted text, a number, true, false or null; functions are not supported');
    if (/\d/.test(word) && !isExactNumber(word)) throw new Error(`The number ${word} in the JSONPath cannot be kept exactly.`);
    return { literal: JSON.parse(word) };
  };

  const isSingular = (value: Operand): boolean =>
    !('query' in value) ||
    value.query.segments.every((s) => !s.descend && s.selectors.length === 1 && ['name', 'index'].includes(s.selectors[0].kind));

  const basic = (): Logical => {
    skipWs();
    const negated = take('!');
    skipWs();
    if (take('(')) {
      const inner = logicalOr();
      if (!take(')')) fail('")"');
      return negated ? { op: 'not', part: inner } : inner;
    }
    const start = i;
    const left = operand();
    skipWs();
    const operator = takeRe(/=~|===|!==|==|!=|<=|>=|<|>/y);
    if (operator === undefined) {
      if (!('query' in left)) return fail('a comparison after the value');
      const exists: Logical = { op: 'exists', query: left.query };
      return negated ? { op: 'not', part: exists } : exists;
    }
    skipWs();
    if (operator === '=~') {
      const literal = takeRe(/\/(?:\\.|\[(?:\\.|[^\]\\])*\]|[^/\\[])+\/[a-z]*/y) ?? fail('a pattern between slashes');
      if (negated || !('query' in left) || !isSingular(left)) {
        i = start;
        return fail('a path to one value before =~, and parentheses after !');
      }
      const end = literal.lastIndexOf('/');
      return { op: 'match', query: left.query, regex: compilePattern(literal.slice(1, end), literal.slice(end + 1)) };
    }
    const right = operand();
    if (negated || !isSingular(left) || !isSingular(right)) {
      i = start;
      fail(negated ? 'parentheses around a comparison after !' : 'paths that give one value on both sides of a comparison');
    }
    return { op: 'compare', operator: operator.replace('===', '==').replace('!==', '!='), left, right };
  };

  const chain = (op: 'or' | 'and', sign: string, next: () => Logical) => (): Logical => {
    const parts = [next()];
    for (skipWs(); take(sign); skipWs()) parts.push(next());
    return parts.length === 1 ? parts[0] : { op, parts };
  };
  const logicalOr = chain('or', '||', chain('and', '&&', basic));

  i = 1; // after the "$"
  const result = segments();
  if (i < src.length) fail('".", ".." or "["');
  return result;
}

function childValues(node: unknown): unknown[] {
  if (Array.isArray(node)) return node;
  return isPlainObject(node) ? Object.values(node) : [];
}

function collectDescendants(node: unknown, out: unknown[]): void {
  out.push(node);
  for (const child of childValues(node)) collectDescendants(child, out);
}

/** RFC 9535 section 2.3.4.2.2 */
function sliceItems(items: unknown[], { start, end, step }: { start?: number; end?: number; step: number }): unknown[] {
  const length = items.length;
  const bound = (n: number, low: number, high: number) => Math.min(Math.max(n >= 0 ? n : length + n, low), high);
  const out: unknown[] = [];
  if (step > 0) {
    const last = bound(end ?? length, 0, length);
    for (let i = bound(start ?? 0, 0, length); i < last; i += step) out.push(items[i]);
  } else if (step < 0) {
    const last = end === undefined ? -1 : bound(end, -1, length - 1);
    for (let i = start === undefined ? length - 1 : bound(start, -1, length - 1); i > last; i += step) out.push(items[i]);
  }
  return out;
}

/** What the selector picks from each node. */
function applySelector(nodes: unknown[], selector: Selector, root: unknown): unknown[][] {
  switch (selector.kind) {
    case 'name':
      return nodes.map((node) => (isPlainObject(node) && Object.hasOwn(node, selector.name) ? [node[selector.name]] : []));
    case 'wildcard':
      return nodes.map(childValues);
    case 'index':
      return nodes.map((node) => {
        if (!Array.isArray(node)) return [];
        const index = selector.index < 0 ? node.length + selector.index : selector.index;
        return index >= 0 && index < node.length ? [node[index]] : [];
      });
    case 'slice':
      return nodes.map((node) => (Array.isArray(node) ? sliceItems(node, selector) : []));
    case 'filter': {
      const children = nodes.map(childValues);
      const keep = evaluateFilter(selector.test, children.flat(), root);
      let i = 0;
      return children.map((list) => list.filter(() => keep[i++]));
    }
  }
}

/** Follows the path from every start at once and gives one result list per start, so that each pattern runs only once. */
function runSegments(segments: PathSegment[], starts: unknown[], root: unknown): unknown[][] {
  let lists = starts.map((start) => [start]);
  for (const segment of segments) {
    const inputs = segment.descend
      ? lists.map((nodes) => {
          const all: unknown[] = [];
          for (const node of nodes) collectDescendants(node, all);
          return all;
        })
      : lists;
    const nodes = inputs.flat();
    const picked = segment.selectors.map((selector) => applySelector(nodes, selector, root));
    let i = 0;
    lists = inputs.map((list) => {
      const out: unknown[] = [];
      for (const end = i + list.length; i < end; i++) {
        for (const results of picked) for (const value of results[i]) out.push(value);
      }
      return out;
    });
  }
  return lists;
}

/** Judges all items at once, so that a pattern runs over them with one time limit. */
function evaluateFilter(test: Logical, items: unknown[], root: unknown): boolean[] {
  if (items.length === 0) return [];
  const run = ({ absolute, segments }: PathQuery): unknown[][] => {
    if (!absolute) return runSegments(segments, items, root);
    const [same] = runSegments(segments, [root], root);
    return items.map(() => same);
  };
  switch (test.op) {
    case 'or':
    case 'and': {
      const results = test.parts.map((part) => evaluateFilter(part, items, root));
      return items.map((_, i) => (test.op === 'or' ? results.some((r) => r[i]) : results.every((r) => r[i])));
    }
    case 'not':
      return evaluateFilter(test.part, items, root).map((value) => !value);
    case 'exists':
      return run(test.query).map((found) => found.length > 0);
    case 'match': {
      const values = run(test.query).map((found) => found[0]);
      const texts = values.filter((value) => typeof value === 'string');
      const matches = texts.length > 0 ? testPattern(test.regex, texts) : [];
      let i = 0;
      return values.map((value) => typeof value === 'string' && matches[i++]);
    }
    case 'compare': {
      const read = (operand: Operand): unknown[][] => ('query' in operand ? run(operand.query) : items.map(() => [operand.literal]));
      const [left, right] = [read(test.left), read(test.right)];
      return items.map((_, i) => compareNodes(test.operator, left[i], right[i]));
    }
  }
}

/** RFC 9535 section 2.3.5.2.2. An empty list stands for a path without a value. */
function compareNodes(operator: string, left: unknown[], right: unknown[]): boolean {
  const equal = left.length === right.length && (left.length === 0 || isSameJson(left[0], right[0]));
  if (operator === '==') return equal;
  if (operator === '!=') return !equal;
  if (operator.endsWith('=') && equal) return true;
  const [a, b] = operator.startsWith('<') ? [left[0], right[0]] : [right[0], left[0]];
  if (typeof a === 'number' && typeof b === 'number') return a < b;
  // UTF-8 bytes sort like characters; JavaScript's own comparison does not for emoji.
  return typeof a === 'string' && typeof b === 'string' && Buffer.compare(Buffer.from(a), Buffer.from(b)) < 0;
}

function isSameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => isSameJson(v, b[i]));
  if (!isPlainObject(a) || !isPlainObject(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && isSameJson(a[k], b[k]));
}

export function evaluateJsonPath(
  input: string,
  expression: string,
  options: { indent?: IndentOption } = {}
): { matches: unknown[]; formatted: string; count: number } {
  const segments = parseJsonPath(expression);
  const root = parseJsonExact(plainEdges(input));
  const [matches] = runSegments(segments, [root], root);
  return { matches, formatted: JSON.stringify(matches, null, jsonIndent(options.indent)), count: matches.length };
}

// ---------------------------------------------------------------------------
// 5. JSON to TypeScript Interface Inferrer
// ---------------------------------------------------------------------------

function toPascalCase(raw: string): string {
  const cleaned = raw
    .replace(/[\uFE0E\uFE0F]/g, '') // choose how an emoji looks, invisible in a name
    .replace(/(?:[^\p{L}\p{M}\p{Nd}]|\P{ID_Continue})+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
  return cleaned || 'GeneratedType';
}

// Names TypeScript has already taken: a declaration with one of them does not compile.
const TS_RESERVED_NAMES = new Set(
  (
    'any as unknown never void null undefined string number boolean symbol object bigint ' +
    'break case catch class const continue debugger default delete do else enum export extends false finally for function if import in ' +
    'instanceof new return super switch this throw true try typeof var while with implements interface let package private protected ' +
    'public static yield await'
  ).split(' ')
);

function formatTsPropertyKey(key: string): string {
  return /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key) ? key : JSON.stringify(key);
}

export function jsonToTypeScript(
  input: string,
  options: {
    rootName?: string;
    exportTypes?: boolean;
    useTypeAlias?: boolean;
    optionalNullables?: boolean;
  } = {}
): string {
  parseJsonNodes(plainEdges(input)); // stops on duplicate keys
  const root = parseJsonStrict(input);
  const rootName = options.rootName ?? 'Root';
  if (!/^[\p{ID_Start}$_][\p{ID_Continue}$]*$/u.test(rootName) || TS_RESERVED_NAMES.has(rootName)) {
    throw new Error(
      `The root name ${JSON.stringify(rootName)} cannot be the name of a TypeScript type. Use letters, digits and "_", and no reserved word.`
    );
  }
  const exportPrefix = options.exportTypes !== false ? 'export ' : '';
  const useTypeAlias = Boolean(options.useTypeAlias);
  const optionalNullables = Boolean(options.optionalNullables);

  const declarations: string[] = [];
  const usedNames = new Set<string>();
  const signatureToName = new Map<string, string>();

  function reserveName(candidate: string): string {
    if (!usedNames.has(candidate)) {
      usedNames.add(candidate);
      return candidate;
    }
    let idx = 2;
    while (usedNames.has(`${candidate}${idx}`)) idx++;
    const finalName = `${candidate}${idx}`;
    usedNames.add(finalName);
    return finalName;
  }

  function inferSamplesType(samples: unknown[], hintName: string): string {
    if (samples.length === 0) return 'unknown';

    const primitives = new Set<string>();
    const arraySamples: unknown[] = [];
    const objectSamples: Record<string, unknown>[] = [];

    for (const s of samples) {
      if (s === null) primitives.add('null');
      else if (typeof s === 'string') primitives.add('string');
      else if (typeof s === 'number') primitives.add('number');
      else if (typeof s === 'boolean') primitives.add('boolean');
      else if (Array.isArray(s)) for (const item of s) arraySamples.push(item); // a spread overflows the stack on long lists
      else if (isPlainObject(s)) objectSamples.push(s);
    }

    const parts: string[] = Array.from(primitives);

    if (samples.some((s) => Array.isArray(s))) {
      if (arraySamples.length === 0) {
        parts.push('unknown[]');
      } else {
        const elemType = inferSamplesType(arraySamples, `${hintName}Item`);
        const needsParens = elemType.includes(' | ');
        parts.push(needsParens ? `(${elemType})[]` : `${elemType}[]`);
      }
    }

    if (objectSamples.length > 0) {
      parts.push(buildObjectInterface(objectSamples, hintName));
    }

    const uniqueParts = Array.from(new Set(parts));
    return uniqueParts.length > 0 ? uniqueParts.join(' | ') : 'unknown';
  }

  function buildObjectInterface(objects: Record<string, unknown>[], preferredName: string): string {
    const keySet = new Set<string>();
    for (const obj of objects) {
      for (const k of Object.keys(obj)) keySet.add(k);
    }

    const fields: Array<{ key: string; optional: boolean; type: string }> = [];
    for (const key of keySet) {
      let presentCount = 0;
      const values: unknown[] = [];
      for (const obj of objects) {
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
          presentCount++;
          values.push(obj[key]);
        }
      }
      const fieldType = inferSamplesType(values, `${preferredName}${toPascalCase(key)}`);
      const isOptional =
        presentCount < objects.length || (optionalNullables && values.some((v) => v === null));
      fields.push({ key, optional: isOptional, type: fieldType });
    }

    const signature = JSON.stringify(fields);
    const existing = signatureToName.get(signature);
    if (existing) {
      return existing;
    }

    const name = reserveName(preferredName);
    signatureToName.set(signature, name);

    const bodyLines = fields.map(
      (f) => `  ${formatTsPropertyKey(f.key)}${f.optional ? '?' : ''}: ${f.type};`
    );

    const decl = useTypeAlias
      ? `${exportPrefix}type ${name} = {\n${bodyLines.join('\n')}\n};`
      : `${exportPrefix}interface ${name} {\n${bodyLines.join('\n')}\n}`;
    declarations.push(decl);
    return name;
  }

  if (isPlainObject(root)) {
    buildObjectInterface([root], rootName);
  } else if (Array.isArray(root)) {
    const elemType = inferSamplesType(root, `${rootName}Item`);
    const needsParens = elemType.includes(' | ');
    const arrExpr = needsParens ? `(${elemType})[]` : `${elemType}[]`;
    declarations.push(`${exportPrefix}type ${reserveName(rootName)} = ${arrExpr};`);
  } else {
    const primType = inferSamplesType([root], rootName);
    declarations.push(`${exportPrefix}type ${reserveName(rootName)} = ${primType};`);
  }

  return declarations.join('\n\n');
}

// ---------------------------------------------------------------------------
// 6. SQL Dialect Helpers, JSON-to-SQL, CSV-to-SQL, SQL INSERT & IN Generators
// ---------------------------------------------------------------------------

export function quoteSqlIdentifier(name: string, dialect: SqlInsertDialect = 'standard'): string {
  const clean = name.trim() || 'column';
  switch (dialect) {
    case 'mysql':
      return `\`${clean.replace(/`/g, '``')}\``;
    case 'sqlserver':
      return `[${clean.replace(/]/g, ']]')}]`;
    default:
      return `"${clean.replace(/"/g, '""')}"`;
  }
}

export function formatSqlLiteral(value: unknown, dialect: SqlInsertDialect = 'standard'): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : 'NULL';
  }
  if (typeof value === 'boolean') {
    if (dialect === 'sqlserver' || dialect === 'sqlite') {
      return value ? '1' : '0';
    }
    return value ? 'TRUE' : 'FALSE';
  }
  if (typeof value === 'object') {
    const json = JSON.stringify(value);
    return `'${json.replace(/'/g, "''")}'`;
  }
  return `'${String(value).replace(/'/g, "''")}'`;
}

function inferSqlColumnType(values: unknown[], dialect: SqlInsertDialect): string {
  const nonNull = values.filter((v) => v !== null && v !== undefined);
  if (nonNull.length === 0) return 'TEXT';
  if (nonNull.every((v) => typeof v === 'boolean')) {
    return dialect === 'sqlserver' ? 'BIT' : dialect === 'sqlite' ? 'INTEGER' : 'BOOLEAN';
  }
  if (nonNull.every((v) => typeof v === 'number' && Number.isInteger(v))) {
    return 'INTEGER';
  }
  if (nonNull.every((v) => typeof v === 'number')) {
    return dialect === 'postgresql' ? 'DOUBLE PRECISION' : dialect === 'sqlserver' ? 'FLOAT' : 'REAL';
  }
  return dialect === 'sqlserver' ? 'NVARCHAR(MAX)' : 'TEXT';
}

export function generateSqlInsert(
  tableName: string,
  columns: string[],
  rows: unknown[][],
  options: {
    dialect?: SqlInsertDialect;
    batchSize?: number;
    includeCreateTable?: boolean;
  } = {}
): string {
  const dialect = options.dialect ?? 'postgresql';
  const cleanTable = tableName.trim() || 'records';
  const batchSize = Math.max(1, options.batchSize ?? 100);
  if (columns.length === 0) {
    throw new Error('At least one column is required to generate SQL INSERT statements.');
  }
  if (rows.length === 0) {
    throw new Error('At least one data row is required to generate SQL INSERT statements.');
  }

  const quotedTable = quoteSqlIdentifier(cleanTable, dialect);
  const quotedCols = columns.map((c) => quoteSqlIdentifier(c, dialect));
  const statements: string[] = [];

  if (options.includeCreateTable) {
    const colDefs = columns.map((col, colIdx) => {
      const colValues = rows.map((r) => r[colIdx]);
      const sqlType = inferSqlColumnType(colValues, dialect);
      return `  ${quoteSqlIdentifier(col, dialect)} ${sqlType}`;
    });
    statements.push(`CREATE TABLE ${quotedTable} (\n${colDefs.join(',\n')}\n);`);
  }

  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize);
    const valueTuples = chunk.map((row) => {
      const cells = columns.map((_, idx) => formatSqlLiteral(row[idx], dialect));
      return `(${cells.join(', ')})`;
    });
    statements.push(
      `INSERT INTO ${quotedTable} (${quotedCols.join(', ')}) VALUES\n  ${valueTuples.join(',\n  ')};`
    );
  }

  return statements.join('\n\n');
}

export function jsonToSqlInsert(
  input: string,
  options: {
    tableName?: string;
    dialect?: SqlInsertDialect;
    batchSize?: number;
    includeCreateTable?: boolean;
  } = {}
): string {
  const parsed = parseJsonStrict(input);
  const records = Array.isArray(parsed) ? parsed : [parsed];
  if (records.length === 0) {
    throw new Error('JSON array is empty.');
  }
  if (!records.every((r) => isPlainObject(r))) {
    throw new Error('JSON input must be an object or an array of objects.');
  }

  const colSet = new Set<string>();
  for (const rec of records) {
    for (const k of Object.keys(rec)) colSet.add(k);
  }
  const columns = Array.from(colSet);
  const rows = records.map((rec) => columns.map((c) => (Object.prototype.hasOwnProperty.call(rec, c) ? rec[c] : null)));

  return generateSqlInsert(options.tableName || 'records', columns, rows, options);
}

function coerceTabularCell(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed === '' || /^null$/i.test(trimmed)) return null;
  if (/^true$/i.test(trimmed)) return true;
  if (/^false$/i.test(trimmed)) return false;
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isSafeInteger(num) || !Number.isInteger(num)) {
      return num;
    }
  }
  return raw;
}

export function csvToSql(
  input: string,
  options: {
    tableName?: string;
    dialect?: SqlInsertDialect;
    delimiter?: string;
    hasHeader?: boolean;
    batchSize?: number;
    includeCreateTable?: boolean;
  } = {}
): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('CSV input is empty.');
  }

  const parsed = Papa.parse<string[]>(trimmed, {
    header: false,
    skipEmptyLines: 'greedy',
    delimiter: options.delimiter || undefined
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    throw new Error(`CSV parse error: ${parsed.errors[0].message}`);
  }

  const matrix = parsed.data;
  if (matrix.length === 0) {
    throw new Error('No rows found in CSV input.');
  }

  const hasHeader = options.hasHeader !== false;
  const maxCols = Math.max(...matrix.map((r) => r.length));

  let columns: string[];
  let dataRows: string[][];

  if (hasHeader) {
    const headerRow = matrix[0];
    columns = Array.from({ length: maxCols }, (_, i) => {
      const rawName = (headerRow[i] ?? '').trim();
      return rawName || `col_${i + 1}`;
    });
    dataRows = matrix.slice(1);
    if (dataRows.length === 0) {
      throw new Error('CSV has a header row but no data rows.');
    }
  } else {
    columns = Array.from({ length: maxCols }, (_, i) => `col_${i + 1}`);
    dataRows = matrix;
  }

  const typedRows = dataRows.map((row) =>
    columns.map((_, idx) => (idx < row.length ? coerceTabularCell(row[idx]) : null))
  );

  return generateSqlInsert(options.tableName || 'records', columns, typedRows, {
    dialect: options.dialect,
    batchSize: options.batchSize,
    includeCreateTable: options.includeCreateTable
  });
}

export function generateSqlInsertFromText(
  input: string,
  options: {
    tableName?: string;
    dialect?: SqlInsertDialect;
    batchSize?: number;
    includeCreateTable?: boolean;
    delimiter?: string;
    hasHeader?: boolean;
  } = {}
): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Input is empty.');
  }
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return jsonToSqlInsert(trimmed, options);
  }
  return csvToSql(trimmed, options);
}

// ---------------------------------------------------------------------------
// 7. SQL Formatter, SQL Minifier, SQL IN Clause
// ---------------------------------------------------------------------------

export function formatSqlQuery(
  input: string,
  options: {
    language?: SqlFormatLanguage;
    tabWidth?: number;
    useTabs?: boolean;
    keywordCase?: KeywordCase;
  } = {}
): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('SQL input is empty.');
  }
  return sqlFormatterLib(trimmed, {
    language: (options.language ?? 'sql') as SqlLanguage,
    tabWidth: options.tabWidth ?? 2,
    useTabs: options.useTabs ?? false,
    keywordCase: options.keywordCase ?? 'upper'
  });
}

export function minifySqlQuery(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('SQL input is empty.');
  }

  const tokens: Array<{ type: 'word' | 'string' | 'punct' | 'space'; text: string }> = [];
  let i = 0;
  const len = trimmed.length;

  while (i < len) {
    const ch = trimmed[i];

    // Whitespace
    if (/\s/.test(ch)) {
      while (i < len && /\s/.test(trimmed[i])) i++;
      tokens.push({ type: 'space', text: ' ' });
      continue;
    }

    // Line comment --
    if (ch === '-' && trimmed[i + 1] === '-') {
      i += 2;
      while (i < len && trimmed[i] !== '\n') i++;
      tokens.push({ type: 'space', text: ' ' });
      continue;
    }

    // Block comment /* ... */
    if (ch === '/' && trimmed[i + 1] === '*') {
      i += 2;
      while (i < len && !(trimmed[i] === '*' && trimmed[i + 1] === '/')) i++;
      i += 2;
      tokens.push({ type: 'space', text: ' ' });
      continue;
    }

    // Single / double / backtick quoted strings or identifiers
    if (ch === '\'' || ch === '"' || ch === '`') {
      const q = ch;
      let start = i;
      i++;
      while (i < len) {
        if (trimmed[i] === '\\' && i + 1 < len) {
          i += 2;
          continue;
        }
        if (trimmed[i] === q) {
          if (trimmed[i + 1] === q) {
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      tokens.push({ type: 'string', text: trimmed.slice(start, i) });
      continue;
    }

    // Bracketed identifier [col name]
    if (ch === '[') {
      const start = i;
      i++;
      while (i < len && trimmed[i] !== ']') i++;
      if (i < len) i++;
      tokens.push({ type: 'string', text: trimmed.slice(start, i) });
      continue;
    }

    // Dollar-quoted Postgres string $tag$...$tag$
    if (ch === '$') {
      const m = trimmed.slice(i).match(/^\$([A-Za-z0-9_]*)\$/);
      if (m) {
        const tag = m[0];
        const endIdx = trimmed.indexOf(tag, i + tag.length);
        if (endIdx !== -1) {
          tokens.push({ type: 'string', text: trimmed.slice(i, endIdx + tag.length) });
          i = endIdx + tag.length;
          continue;
        }
      }
    }

    // Punctuation delimiters
    if ('(),;.'.includes(ch)) {
      tokens.push({ type: 'punct', text: ch });
      i++;
      continue;
    }

    // Multi-char operators or word tokens
    if (/[A-Za-z0-9_@$]/.test(ch)) {
      const start = i;
      while (i < len && /[A-Za-z0-9_@$]/.test(trimmed[i])) i++;
      tokens.push({ type: 'word', text: trimmed.slice(start, i) });
      continue;
    }

    tokens.push({ type: 'punct', text: ch });
    i++;
  }

  const noSpaceAround = new Set(['(', ')', ',', ';', '.']);
  let out = '';
  let pendingSpace = false;
  let prevChar = '';

  for (let idx = 0; idx < tokens.length; idx++) {
    const tok = tokens[idx];
    if (tok.type === 'space') {
      pendingSpace = true;
      continue;
    }

    const firstChar = tok.text[0];
    const lastChar = tok.text[tok.text.length - 1];
    const suppressSpace =
      !out ||
      (tok.type === 'punct' && noSpaceAround.has(tok.text) && tok.text !== '(') ||
      (tok.type === 'punct' && tok.text === '(' && /[=(,]/.test(prevChar)) ||
      (noSpaceAround.has(prevChar) && prevChar !== ')');

    const hazardCommentJoin =
      (prevChar === '-' && firstChar === '-') || (prevChar === '/' && firstChar === '*');

    const needsWordSep =
      /[A-Za-z0-9_$'"`\]]/.test(prevChar) && /[A-Za-z0-9_$'"`\[]/.test(firstChar);

    if ((pendingSpace && !suppressSpace) || hazardCommentJoin || needsWordSep) {
      out += ' ';
    }

    out += tok.text;
    prevChar = lastChar;
    pendingSpace = false;
  }

  return out.trim();
}

export function generateSqlInClause(
  input: string,
  options: {
    column?: string;
    valueType?: 'auto' | 'string' | 'number';
    deduplicate?: boolean;
    multiline?: boolean;
    notIn?: boolean;
  } = {}
): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Provide at least one value to build an SQL IN clause.');
  }

  let items = trimmed
    .split(/\r?\n|\t|,/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .map((s) => {
      if ((s.startsWith('\'') && s.endsWith('\'')) || (s.startsWith('"') && s.endsWith('"'))) {
        return s.slice(1, -1);
      }
      return s;
    });

  if (options.deduplicate) {
    items = Array.from(new Set(items));
  }
  if (items.length === 0) {
    throw new Error('No non-empty values found.');
  }

  const mode = options.valueType ?? 'auto';
  const isNumericAll = items.every((item) => /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(item));
  const treatAsNumber = mode === 'number' || (mode === 'auto' && isNumericAll);

  const formattedItems = items.map((item) => {
    if (treatAsNumber && /^-?\d+(?:\.\d+)?$/.test(item)) {
      return item;
    }
    return `'${item.replace(/'/g, "''")}'`;
  });

  const op = options.notIn ? 'NOT IN' : 'IN';
  const body = options.multiline
    ? `(\n  ${formattedItems.join(',\n  ')}\n)`
    : `(${formattedItems.join(', ')})`;

  const col = options.column?.trim();
  return col ? `WHERE ${col} ${op} ${body}` : `${op} ${body}`;
}

// ---------------------------------------------------------------------------
// 8. YAML Formatter & YAML <-> JSON Converter
// ---------------------------------------------------------------------------

export function formatYaml(
  input: string,
  options: { indent?: IndentOption; sortKeys?: boolean; lineWidth?: number } = {}
): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('YAML input is empty.');
  }
  try {
    const docs = yaml.loadAll(input);
    const indent = resolveIndentNumber(options.indent ?? 2);
    const dumpOpts: yaml.DumpOptions = {
      indent,
      sortKeys: Boolean(options.sortKeys),
      lineWidth: options.lineWidth ?? 100,
      noRefs: true
    };
    const formattedDocs = docs.map((doc) => yaml.dump(doc, dumpOpts).trimEnd());
    return formattedDocs.join('\n---\n');
  } catch (err) {
    throw new Error(`Invalid YAML: ${err instanceof Error ? err.message : String(err)}`);
  }
}

export function convertYamlJson(
  input: string,
  options: {
    direction?: 'auto' | 'yaml-to-json' | 'json-to-yaml';
    indent?: IndentOption;
    sortKeys?: boolean;
  } = {}
): { output: string; detectedInput: 'json' | 'yaml'; outputFormat: 'json' | 'yaml' } {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Input is empty.');
  }

  let direction = options.direction ?? 'auto';
  if (direction === 'auto') {
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        JSON.parse(trimmed);
        direction = 'json-to-yaml';
      } catch {
        direction = 'yaml-to-json';
      }
    } else {
      direction = 'yaml-to-json';
    }
  }

  if (direction === 'json-to-yaml') {
    const parsed = parseJsonStrict(trimmed);
    const out = yaml
      .dump(parsed, {
        indent: resolveIndentNumber(options.indent ?? 2),
        sortKeys: Boolean(options.sortKeys),
        noRefs: true,
        lineWidth: 100
      })
      .trimEnd();
    return { output: out, detectedInput: 'json', outputFormat: 'yaml' };
  }

  try {
    const docs = yaml.loadAll(input);
    const value = docs.length <= 1 ? (docs[0] ?? null) : docs;
    const indent = options.indent ?? 2;
    const out = options.sortKeys
      ? sortJsonKeys(JSON.stringify(value), { indent })
      : JSON.stringify(value, null, indent);
    return { output: out, detectedInput: 'yaml', outputFormat: 'json' };
  } catch (err) {
    throw new Error(`Invalid YAML: ${err instanceof Error ? err.message : String(err)}`);
  }
}

// ---------------------------------------------------------------------------
// 9. XML Formatter & XML Validator
// ---------------------------------------------------------------------------

export interface XmlValidationResult {
  valid: boolean;
  error?: {
    code: string;
    message: string;
    line: number;
    col: number;
  };
  summary?: {
    rootTag: string;
    elementCount: number;
    attributeCount: number;
  };
}

export function validateXml(
  input: string,
  options: { allowBooleanAttributes?: boolean } = {}
): XmlValidationResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      valid: false,
      error: {
        code: 'EmptyXml',
        message: 'XML input is empty.',
        line: 1,
        col: 1
      }
    };
  }

  const res = XMLValidator.validate(trimmed, {
    allowBooleanAttributes: Boolean(options.allowBooleanAttributes)
  });

  if (res !== true) {
    return {
      valid: false,
      error: {
        code: res.err.code,
        message: res.err.msg,
        line: res.err.line,
        col: res.err.col ?? 1
      }
    };
  }

  const parser = new XMLParser({
    preserveOrder: true,
    ignoreAttributes: false,
    commentPropName: '#comment',
    cdataPropName: '#cdata',
    allowBooleanAttributes: Boolean(options.allowBooleanAttributes)
  });
  const nodes = parser.parse(trimmed) as Array<Record<string, unknown>>;

  let rootTag = '';
  let elementCount = 0;
  let attributeCount = 0;

  function walk(list: unknown): void {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      if (!isPlainObject(item)) continue;
      for (const [key, val] of Object.entries(item)) {
        if (key === ':@' && isPlainObject(val)) {
          attributeCount += Object.keys(val).length;
        } else if (!key.startsWith('#') && !key.startsWith('?')) {
          if (!rootTag) rootTag = key;
          elementCount++;
          walk(val);
        }
      }
    }
  }
  walk(nodes);

  return {
    valid: true,
    summary: {
      rootTag: rootTag || 'root',
      elementCount,
      attributeCount
    }
  };
}

export function formatXml(
  input: string,
  options: { indent?: IndentOption; minify?: boolean } = {}
): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('XML input is empty.');
  }
  const check = XMLValidator.validate(trimmed, { allowBooleanAttributes: true });
  if (check !== true) {
    throw new Error(`Invalid XML (line ${check.err.line}, col ${check.err.col ?? 1}): ${check.err.msg}`);
  }

  const parser = new XMLParser({
    preserveOrder: true,
    ignoreAttributes: false,
    commentPropName: '#comment',
    cdataPropName: '#cdata',
    parseTagValue: false,
    parseAttributeValue: false,
    trimValues: true,
    allowBooleanAttributes: true
  });
  const parsed = parser.parse(trimmed);
  const builder = new XMLBuilder({
    preserveOrder: true,
    ignoreAttributes: false,
    commentPropName: '#comment',
    cdataPropName: '#cdata',
    format: !options.minify,
    indentBy: resolveIndent(options.indent ?? 2),
    suppressEmptyNode: true,
    suppressBooleanAttributes: false
  });
  return builder.build(parsed).trim();
}

// ---------------------------------------------------------------------------
// 10. Tokenizer-based HTML Formatter & HTML Minifier
// ---------------------------------------------------------------------------

type HtmlToken =
  | { type: 'doctype'; raw: string }
  | { type: 'comment'; raw: string }
  | { type: 'cdata'; raw: string }
  | { type: 'raw'; tag: string; openTag: string; body: string; closeTag: string }
  | { type: 'open'; tag: string; raw: string; selfClosing: boolean }
  | { type: 'close'; tag: string; raw: string }
  | { type: 'text'; raw: string };

const HTML_VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr'
]);

const HTML_RAW_TAGS = new Set(['script', 'style', 'pre', 'textarea']);

const HTML_INLINE_TAGS = new Set([
  'a',
  'abbr',
  'b',
  'bdi',
  'bdo',
  'br',
  'cite',
  'code',
  'data',
  'del',
  'dfn',
  'em',
  'i',
  'img',
  'ins',
  'kbd',
  'label',
  'mark',
  'q',
  's',
  'samp',
  'small',
  'span',
  'strong',
  'sub',
  'sup',
  'time',
  'u',
  'var',
  'wbr'
]);

function findTagEnd(src: string, start: number): number {
  let quote: string | null = null;
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === '\'') {
      quote = ch;
      continue;
    }
    if (ch === '>') return i;
  }
  return -1;
}

function tokenizeHtml(input: string): HtmlToken[] {
  const tokens: HtmlToken[] = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const lt = input.indexOf('<', i);
    if (lt === -1) {
      tokens.push({ type: 'text', raw: input.slice(i) });
      break;
    }
    if (lt > i) {
      tokens.push({ type: 'text', raw: input.slice(i, lt) });
      i = lt;
    }

    // Comment
    if (input.startsWith('<!--', i)) {
      const end = input.indexOf('-->', i + 4);
      const stop = end === -1 ? len : end + 3;
      tokens.push({ type: 'comment', raw: input.slice(i, stop) });
      i = stop;
      continue;
    }

    // CDATA
    if (input.startsWith('<![CDATA[', i)) {
      const end = input.indexOf(']]>', i + 9);
      const stop = end === -1 ? len : end + 3;
      tokens.push({ type: 'cdata', raw: input.slice(i, stop) });
      i = stop;
      continue;
    }

    // DOCTYPE
    if (/^<!doctype\b/i.test(input.slice(i, i + 12))) {
      const end = findTagEnd(input, i + 2);
      const stop = end === -1 ? len : end + 1;
      tokens.push({ type: 'doctype', raw: input.slice(i, stop) });
      i = stop;
      continue;
    }

    // Closing tag
    if (input[i + 1] === '/') {
      const end = findTagEnd(input, i + 2);
      if (end === -1) {
        tokens.push({ type: 'text', raw: input.slice(i) });
        break;
      }
      const raw = input.slice(i, end + 1);
      const nameMatch = raw.match(/^<\/\s*([a-zA-Z0-9:-]+)/);
      const tag = nameMatch ? nameMatch[1].toLowerCase() : '';
      tokens.push({ type: 'close', tag, raw });
      i = end + 1;
      continue;
    }

    // Opening or self-closing tag
    const tagMatch = input.slice(i).match(/^<([a-zA-Z][a-zA-Z0-9:-]*)/);
    if (!tagMatch) {
      tokens.push({ type: 'text', raw: '<' });
      i++;
      continue;
    }

    const end = findTagEnd(input, i + 1);
    if (end === -1) {
      tokens.push({ type: 'text', raw: input.slice(i) });
      break;
    }

    const tag = tagMatch[1].toLowerCase();
    const rawTag = input.slice(i, end + 1);
    const selfClosing = rawTag.endsWith('/>') || HTML_VOID_TAGS.has(tag);

    if (!selfClosing && HTML_RAW_TAGS.has(tag)) {
      const closeRe = new RegExp(`</\\s*${tag}\\s*>`, 'i');
      const rest = input.slice(end + 1);
      const closeMatch = closeRe.exec(rest);
      if (closeMatch) {
        const body = rest.slice(0, closeMatch.index);
        const closeTag = closeMatch[0];
        tokens.push({ type: 'raw', tag, openTag: rawTag, body, closeTag });
        i = end + 1 + closeMatch.index + closeTag.length;
        continue;
      }
    }

    tokens.push({ type: 'open', tag, raw: rawTag, selfClosing });
    i = end + 1;
  }

  return tokens;
}

export function formatHtml(input: string, options: { indent?: IndentOption } = {}): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('HTML input is empty.');
  }

  const indentUnit = resolveIndent(options.indent ?? 2);
  const tokens = tokenizeHtml(trimmed);
  const lines: string[] = [];
  let depth = 0;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const pad = indentUnit.repeat(depth);

    if (tok.type === 'text') {
      const collapsed = tok.raw.replace(/\s+/g, ' ').trim();
      if (collapsed) {
        lines.push(`${pad}${collapsed}`);
      }
      continue;
    }

    if (tok.type === 'doctype' || tok.type === 'comment' || tok.type === 'cdata') {
      lines.push(`${pad}${tok.raw.trim()}`);
      continue;
    }

    if (tok.type === 'raw') {
      if (tok.tag === 'pre' || tok.tag === 'textarea') {
        lines.push(`${pad}${tok.openTag}${tok.body}${tok.closeTag}`);
      } else {
        const bodyTrimmed = tok.body.trim();
        if (!bodyTrimmed) {
          lines.push(`${pad}${tok.openTag}${tok.closeTag}`);
        } else if (!bodyTrimmed.includes('\n') && bodyTrimmed.length <= 72) {
          lines.push(`${pad}${tok.openTag}${bodyTrimmed}${tok.closeTag}`);
        } else {
          const innerPad = indentUnit.repeat(depth + 1);
          const bodyLines = bodyTrimmed.split(/\r?\n/).map((l) => `${innerPad}${l.trimEnd()}`);
          lines.push(`${pad}${tok.openTag}`);
          lines.push(...bodyLines);
          lines.push(`${pad}${tok.closeTag}`);
        }
      }
      continue;
    }

    if (tok.type === 'open') {
      // Compact single-line leaf element: <tag>short text</tag>
      const next = tokens[i + 1];
      const afterNext = tokens[i + 2];
      if (
        !tok.selfClosing &&
        next?.type === 'text' &&
        afterNext?.type === 'close' &&
        afterNext.tag === tok.tag
      ) {
        const textClean = next.raw.replace(/\s+/g, ' ').trim();
        if (textClean.length <= 80) {
          lines.push(`${pad}${tok.raw}${textClean}${afterNext.raw}`);
          i += 2;
          continue;
        }
      }
      if (!tok.selfClosing && next?.type === 'close' && next.tag === tok.tag) {
        lines.push(`${pad}${tok.raw}${next.raw}`);
        i += 1;
        continue;
      }

      lines.push(`${pad}${tok.raw}`);
      if (!tok.selfClosing) {
        depth++;
      }
      continue;
    }

    if (tok.type === 'close') {
      depth = Math.max(0, depth - 1);
      lines.push(`${indentUnit.repeat(depth)}${tok.raw}`);
    }
  }

  return lines.join('\n');
}

export function minifyHtml(
  input: string,
  options: { removeComments?: boolean; minifyInlineCss?: boolean } = {}
): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('HTML input is empty.');
  }

  const removeComments = options.removeComments !== false;
  const minifyInlineCss = options.minifyInlineCss !== false;
  const tokens = tokenizeHtml(trimmed);
  const out: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.type === 'comment') {
      if (!removeComments || tok.raw.startsWith('<!--!') || tok.raw.startsWith('<!--[')) {
        out.push(tok.raw);
      }
      continue;
    }

    if (tok.type === 'raw') {
      if (tok.tag === 'style' && minifyInlineCss && tok.body.trim()) {
        const minCss = minifyCss(tok.body, { removeComments });
        out.push(`${tok.openTag}${minCss}${tok.closeTag}`);
      } else {
        out.push(`${tok.openTag}${tok.body}${tok.closeTag}`);
      }
      continue;
    }

    if (tok.type === 'text') {
      const collapsed = tok.raw.replace(/\s+/g, ' ');
      if (collapsed === ' ') {
        const prev = tokens[i - 1];
        const next = tokens[i + 1];
        const prevInline =
          prev && ((prev.type === 'open' || prev.type === 'close') && HTML_INLINE_TAGS.has(prev.tag));
        const nextInline =
          next && ((next.type === 'open' || next.type === 'close') && HTML_INLINE_TAGS.has(next.tag));
        if (prevInline && nextInline) {
          out.push(' ');
        }
      } else {
        const prev = tokens[i - 1];
        const next = tokens[i + 1];
        let text = collapsed;
        if (!prev || ((prev.type === 'open' || prev.type === 'close') && !HTML_INLINE_TAGS.has(prev.tag))) {
          text = text.replace(/^ /, '');
        }
        if (!next || ((next.type === 'open' || next.type === 'close') && !HTML_INLINE_TAGS.has(next.tag))) {
          text = text.replace(/ $/, '');
        }
        if (text) out.push(text);
      }
      continue;
    }

    // Normalize whitespace inside tag opening/closing brackets
    if (tok.type === 'open' || tok.type === 'close' || tok.type === 'doctype') {
      out.push(tok.raw.replace(/\s+/g, ' ').replace(/\s*>$/, '>'));
    } else {
      out.push(tok.raw);
    }
  }

  return out.join('').trim();
}

// ---------------------------------------------------------------------------
// 11. Tokenizer-based CSS Formatter & CSS Minifier
// ---------------------------------------------------------------------------

interface CssToken {
  type: 'comment' | 'string' | 'punct' | 'word' | 'space';
  value: string;
}

function tokenizeCss(input: string): CssToken[] {
  const tokens: CssToken[] = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      while (i < len && /\s/.test(input[i])) i++;
      tokens.push({ type: 'space', value: ' ' });
      continue;
    }

    if (ch === '/' && input[i + 1] === '*') {
      const start = i;
      i += 2;
      while (i < len && !(input[i] === '*' && input[i + 1] === '/')) i++;
      i = Math.min(len, i + 2);
      tokens.push({ type: 'comment', value: input.slice(start, i) });
      continue;
    }

    if (ch === '"' || ch === '\'') {
      const q = ch;
      const start = i;
      i++;
      while (i < len) {
        if (input[i] === '\\' && i + 1 < len) {
          i += 2;
          continue;
        }
        if (input[i] === q) {
          i++;
          break;
        }
        i++;
      }
      tokens.push({ type: 'string', value: input.slice(start, i) });
      continue;
    }

    if ('{};:,()+>~'.includes(ch)) {
      tokens.push({ type: 'punct', value: ch });
      i++;
      continue;
    }

    const start = i;
    while (
      i < len &&
      !/\s/.test(input[i]) &&
      !'{};:,()+>~"\''.includes(input[i]) &&
      !(input[i] === '/' && input[i + 1] === '*')
    ) {
      i++;
    }
    tokens.push({ type: 'word', value: input.slice(start, i) });
  }

  return tokens;
}

function renderCssHeaderOrDecl(slice: CssToken[], isDeclaration: boolean): string {
  let out = '';
  let prev: CssToken | null = null;
  let seenColonInDecl = false;
  let parenDepth = 0;
  const firstNonSpace = slice.find((t) => t.type !== 'space');
  const isAtRuleHeader =
    !isDeclaration && firstNonSpace?.type === 'word' && firstNonSpace.value.startsWith('@');

  for (let i = 0; i < slice.length; i++) {
    const tok = slice[i];
    if (tok.type === 'space') {
      const next = slice[i + 1];
      if (!prev || !next) continue;
      if (prev.value === '(' || next.value === ')' || prev.value === ':') continue;
      if (next.value === ',' || next.value === ';') continue;
      if (!isDeclaration && next.value === ':') continue;
      if (out && !out.endsWith(' ')) out += ' ';
      continue;
    }

    if (tok.type === 'punct' && tok.value === '(') parenDepth++;
    else if (tok.type === 'punct' && tok.value === ')') parenDepth = Math.max(0, parenDepth - 1);

    if (tok.type === 'punct' && tok.value === ':') {
      if ((isDeclaration && !seenColonInDecl) || (isAtRuleHeader && parenDepth > 0)) {
        out += ': ';
        seenColonInDecl = true;
      } else {
        out += ':';
      }
      prev = tok;
      continue;
    }

    if (tok.type === 'punct' && tok.value === ',') {
      out += isDeclaration ? ', ' : ', ';
      prev = tok;
      continue;
    }

    if (tok.type === 'punct' && (tok.value === '>' || tok.value === '+' || tok.value === '~')) {
      if (out && !out.endsWith(' ')) out += ' ';
      out += `${tok.value} `;
      prev = tok;
      continue;
    }

    out += tok.value;
    prev = tok;
  }

  return out.trim();
}

export function formatCss(
  input: string,
  options: { indent?: IndentOption; newlineBetweenRules?: boolean } = {}
): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('CSS input is empty.');
  }

  const indentUnit = resolveIndent(options.indent ?? 2);
  const newlineBetween = options.newlineBetweenRules !== false;
  const tokens = tokenizeCss(trimmed);
  const lines: string[] = [];
  let depth = 0;
  let buffer: CssToken[] = [];
  let parenDepth = 0;

  const flushDeclaration = () => {
    const text = renderCssHeaderOrDecl(buffer, true);
    buffer = [];
    if (text) {
      lines.push(`${indentUnit.repeat(depth)}${text};`);
    }
  };

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];

    if (tok.type === 'comment') {
      if (buffer.some((b) => b.type !== 'space')) {
        buffer.push(tok);
      } else {
        buffer = [];
        lines.push(`${indentUnit.repeat(depth)}${tok.value}`);
      }
      continue;
    }

    if (tok.type === 'punct' && tok.value === '(') parenDepth++;
    else if (tok.type === 'punct' && tok.value === ')') parenDepth = Math.max(0, parenDepth - 1);

    if (parenDepth === 0 && tok.type === 'punct' && tok.value === '{') {
      const header = renderCssHeaderOrDecl(buffer, false);
      buffer = [];
      lines.push(`${indentUnit.repeat(depth)}${header ? `${header} ` : ''}{`);
      depth++;
      continue;
    }

    if (parenDepth === 0 && tok.type === 'punct' && tok.value === ';') {
      const text = renderCssHeaderOrDecl(buffer, true);
      buffer = [];
      if (text) {
        lines.push(`${indentUnit.repeat(depth)}${text};`);
      }
      continue;
    }

    if (parenDepth === 0 && tok.type === 'punct' && tok.value === '}') {
      flushDeclaration();
      depth = Math.max(0, depth - 1);
      lines.push(`${indentUnit.repeat(depth)}}`);
      if (newlineBetween && depth === 0 && i < tokens.length - 1) {
        lines.push('');
      }
      continue;
    }

    buffer.push(tok);
  }

  const trailing = renderCssHeaderOrDecl(buffer, false);
  if (trailing) {
    lines.push(`${indentUnit.repeat(depth)}${trailing}`);
  }

  return lines.join('\n').trim();
}

export function minifyCss(input: string, options: { removeComments?: boolean } = {}): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('CSS input is empty.');
  }

  const removeComments = options.removeComments !== false;
  const tokens = tokenizeCss(trimmed);
  let out = '';
  let pendingSpace = false;
  let parenDepth = 0;
  let inCalcExpr = false;
  let calcParenStart = 0;
  let prevToken: CssToken | null = null;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];

    if (tok.type === 'comment') {
      if (!removeComments || tok.value.startsWith('/*!')) {
        out += tok.value;
      }
      continue;
    }

    if (tok.type === 'space') {
      pendingSpace = true;
      continue;
    }

    if (tok.type === 'punct' && tok.value === '(') {
      parenDepth++;
      if (
        prevToken?.type === 'word' &&
        /^(?:calc|clamp|min|max)$/i.test(prevToken.value) &&
        !inCalcExpr
      ) {
        inCalcExpr = true;
        calcParenStart = parenDepth;
      }
    } else if (tok.type === 'punct' && tok.value === ')') {
      if (inCalcExpr && parenDepth === calcParenStart) {
        inCalcExpr = false;
      }
      parenDepth = Math.max(0, parenDepth - 1);
    }

    // Drop redundant semicolon immediately before '}'
    if (tok.type === 'punct' && tok.value === ';') {
      let nextIdx = i + 1;
      while (nextIdx < tokens.length && (tokens[nextIdx].type === 'space' || (tokens[nextIdx].type === 'comment' && removeComments))) {
        nextIdx++;
      }
      if (tokens[nextIdx]?.type === 'punct' && tokens[nextIdx].value === '}') {
        pendingSpace = false;
        continue;
      }
    }

    const noSpacePunct = '{};:,()';
    const isCalcOp = inCalcExpr && (tok.value === '+' || tok.value === '-');
    const prevWasCalcOp = inCalcExpr && prevToken && (prevToken.value === '+' || prevToken.value === '-');

    const prevIsNoSpace =
      prevToken &&
      prevToken.type === 'punct' &&
      (noSpacePunct.includes(prevToken.value) || (!inCalcExpr && '>+~'.includes(prevToken.value)));
    const currIsNoSpace =
      tok.type === 'punct' &&
      (noSpacePunct.includes(tok.value) || (!inCalcExpr && '>+~'.includes(tok.value)));

    if (
      out &&
      pendingSpace &&
      (isCalcOp || prevWasCalcOp || (!prevIsNoSpace && !currIsNoSpace) || (prevToken?.value === ')' && tok.type === 'word'))
    ) {
      // Keep space between ':hover' / '@media' etc. and pseudo vs descendant selectors
      out += ' ';
    } else if (
      out &&
      pendingSpace &&
      prevToken?.type === 'punct' &&
      prevToken.value === ':' &&
      tok.type === 'word'
    ) {
      // Preserve descendant space if needed? No, 'color:red' is valid; 'div :first-child' has space before ':'
    }

    // Preserve descendant selector space before '(' e.g. '@media screen and (min-width: 768px)'
    if (
      out &&
      pendingSpace &&
      tok.type === 'punct' &&
      tok.value === '(' &&
      prevToken?.type === 'word' &&
      /^(?:and|or|not|only)$/i.test(prevToken.value)
    ) {
      out += ' ';
    }

    // Preserve space before ':' when preceded by a word in selector vs property? Actually in CSS,
    // `div :hover` differs from `div:hover`! Keep space before `:` only if `pendingSpace` and not inside declaration.
    // Wait: `color : red` should minify to `color:red`, whereas `div :first-child` is rare; standard CSS minifiers strip space before `:`.

    out += tok.value;
    prevToken = tok;
    pendingSpace = false;
  }

  return out.trim();
}

// ---------------------------------------------------------------------------
// 12. Lightweight Clean-Room Syntax Highlighter (for React JSX rendering)
// ---------------------------------------------------------------------------

export type HighlightLang =
  | 'json'
  | 'sql'
  | 'yaml'
  | 'xml'
  | 'html'
  | 'css'
  | 'typescript'
  | 'text';

export type HighlightTokenType =
  | 'plain'
  | 'keyword'
  | 'string'
  | 'number'
  | 'key'
  | 'comment'
  | 'tag'
  | 'punct'
  | 'boolean';

export interface CodeToken {
  type: HighlightTokenType;
  text: string;
}

const SQL_KEYWORDS = new Set([
  'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'CREATE', 'TABLE', 'UPDATE', 'SET',
  'DELETE', 'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'ON', 'AS', 'AND', 'OR', 'NOT', 'IN',
  'IS', 'NULL', 'TRUE', 'FALSE', 'ORDER', 'BY', 'GROUP', 'HAVING', 'LIMIT', 'OFFSET', 'UNION',
  'DISTINCT', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'INTEGER', 'TEXT', 'REAL', 'BOOLEAN',
  'VARCHAR', 'NVARCHAR', 'BIT', 'FLOAT', 'DOUBLE', 'PRECISION', 'PRIMARY', 'KEY', 'DEFAULT'
]);

const TS_KEYWORDS = new Set([
  'export', 'interface', 'type', 'string', 'number', 'boolean', 'unknown', 'null', 'undefined',
  'true', 'false', 'readonly', 'Record', 'Array'
]);

function highlightLine(line: string, lang: HighlightLang): CodeToken[] {
  if (!line) return [{ type: 'plain', text: '' }];
  if (lang === 'text') return [{ type: 'plain', text: line }];

  const tokens: CodeToken[] = [];
  let i = 0;
  const len = line.length;

  while (i < len) {
    const ch = line[i];

    // Comments
    if ((lang === 'sql' && line.startsWith('--', i)) || (lang === 'yaml' && ch === '#') || (lang === 'typescript' && line.startsWith('//', i))) {
      tokens.push({ type: 'comment', text: line.slice(i) });
      break;
    }
    if ((lang === 'css' || lang === 'sql') && line.startsWith('/*', i)) {
      const end = line.indexOf('*/', i + 2);
      const stop = end === -1 ? len : end + 2;
      tokens.push({ type: 'comment', text: line.slice(i, stop) });
      i = stop;
      continue;
    }
    if ((lang === 'html' || lang === 'xml') && line.startsWith('<!--', i)) {
      const end = line.indexOf('-->', i + 4);
      const stop = end === -1 ? len : end + 3;
      tokens.push({ type: 'comment', text: line.slice(i, stop) });
      i = stop;
      continue;
    }

    // Strings
    if (ch === '"' || ch === '\'') {
      const q = ch;
      let j = i + 1;
      while (j < len) {
        if (line[j] === '\\' && j + 1 < len) {
          j += 2;
          continue;
        }
        if (line[j] === q) {
          j++;
          break;
        }
        j++;
      }
      const raw = line.slice(i, j);
      const isJsonKey = lang === 'json' && /^\s*:/.test(line.slice(j));
      tokens.push({ type: isJsonKey ? 'key' : 'string', text: raw });
      i = j;
      continue;
    }

    // HTML / XML tags
    if ((lang === 'html' || lang === 'xml') && ch === '<') {
      const m = line.slice(i).match(/^<\/?[!?]?[A-Za-z0-9:_-]+/);
      if (m) {
        tokens.push({ type: 'tag', text: m[0] });
        i += m[0].length;
        continue;
      }
    }
    if ((lang === 'html' || lang === 'xml') && (ch === '>' || line.startsWith('/>', i))) {
      const s = line.startsWith('/>', i) ? '/>' : '>';
      tokens.push({ type: 'tag', text: s });
      i += s.length;
      continue;
    }

    // YAML key
    if (lang === 'yaml' && i === line.search(/\S/)) {
      const keyMatch = line.slice(i).match(/^([A-Za-z0-9_.-]+)(\s*:)/);
      if (keyMatch) {
        tokens.push({ type: 'key', text: keyMatch[1] });
        tokens.push({ type: 'punct', text: keyMatch[2] });
        i += keyMatch[0].length;
        continue;
      }
    }

    // Numbers
    if (/[0-9]/.test(ch) || (ch === '-' && /[0-9]/.test(line[i + 1] ?? ''))) {
      const numMatch = line.slice(i).match(/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/);
      if (numMatch) {
        tokens.push({ type: 'number', text: numMatch[0] });
        i += numMatch[0].length;
        continue;
      }
    }

    // Identifiers / keywords
    if (/[A-Za-z_@]/.test(ch)) {
      const wordMatch = line.slice(i).match(/^[@A-Za-z_][A-Za-z0-9_-]*/);
      if (wordMatch) {
        const w = wordMatch[0];
        let type: HighlightTokenType = 'plain';
        if (lang === 'json' && (w === 'true' || w === 'false' || w === 'null')) {
          type = 'boolean';
        } else if (lang === 'sql' && SQL_KEYWORDS.has(w.toUpperCase())) {
          type = 'keyword';
        } else if (lang === 'typescript' && TS_KEYWORDS.has(w)) {
          type = 'keyword';
        } else if (lang === 'yaml' && (w === 'true' || w === 'false' || w === 'null')) {
          type = 'boolean';
        } else if (lang === 'css' && (w.startsWith('@') || /^\s*:/.test(line.slice(i + w.length)))) {
          type = 'key';
        }
        tokens.push({ type, text: w });
        i += w.length;
        continue;
      }
    }

    // Punctuation
    if ('{}[]():;,='.includes(ch)) {
      tokens.push({ type: 'punct', text: ch });
      i++;
      continue;
    }

    // Plain run
    let j = i + 1;
    while (j < len && !'"{}[]:;,=<>\'-0123456789'.includes(line[j]) && !/[A-Za-z_@/#]/.test(line[j])) {
      j++;
    }
    tokens.push({ type: 'plain', text: line.slice(i, j) });
    i = j;
  }

  return tokens;
}

export function tokenizeCode(code: string, lang: HighlightLang): CodeToken[][] {
  if (!code) return [];
  return code.split(/\r?\n/).map((line) => highlightLine(line, lang));
}

// ---------------------------------------------------------------------------
// 13. M4.2 Tool Specs & Unified Runner
// ---------------------------------------------------------------------------

export type M42Control =
  | 'indent'
  | 'sqlLang'
  | 'keywordCase'
  | 'insertDialect'
  | 'tableName'
  | 'createTable'
  | 'jsonPath'
  | 'delimiter'
  | 'sortOrder'
  | 'deepSort'
  | 'sortKeys'
  | 'wrapQuotes'
  | 'tsOptions'
  | 'sqlIn'
  | 'csvHeader'
  | 'yamlDir'
  | 'removeComments'
  | 'xmlBoolAttrs';

export interface M42ToolSpec {
  inputLabel: string;
  outputLabel: string;
  outputLang: HighlightLang;
  ext: string;
  mime: string;
  sample: string;
  samplePath?: string;
  controls: M42Control[];
}

export const M42_TOOL_SPECS: Record<string, M42ToolSpec> = {
  'css-formatter': {
    inputLabel: 'Input CSS',
    outputLabel: 'Formatted CSS',
    outputLang: 'css',
    ext: 'css',
    mime: 'text/css',
    sample: 'body{margin:0;color:#111;background:#f4f0e8}.card{padding:16px;border:2px solid #111}@media (min-width:768px){.card{padding:24px}}',
    controls: ['indent']
  },
  'css-minifier': {
    inputLabel: 'Input CSS',
    outputLabel: 'Minified CSS',
    outputLang: 'css',
    ext: 'min.css',
    mime: 'text/css',
    sample: '/* Main layout */\n.panel {\n  width: calc(100% - 24px);\n  padding: 12px 16px;\n  border: 2px solid #111111;\n}',
    controls: ['removeComments']
  },
  'csv-to-sql': {
    inputLabel: 'Input CSV / TSV',
    outputLabel: 'Generated SQL',
    outputLang: 'sql',
    ext: 'sql',
    mime: 'application/sql',
    sample: 'id,name,role,active\n1,"Alice, M.",engineer,true\n2,Bob,designer,false',
    controls: ['insertDialect', 'tableName', 'createTable', 'csvHeader']
  },
  'html-formatter': {
    inputLabel: 'Input HTML',
    outputLabel: 'Formatted HTML',
    outputLang: 'html',
    ext: 'html',
    mime: 'text/html',
    sample: '<!DOCTYPE html><html><head><title>Demo</title></head><body><main class="wrap"><h1>Hello</h1><p>Offline tool</p><pre>  keep   spaces  </pre></main></body></html>',
    controls: ['indent']
  },
  'html-minifier': {
    inputLabel: 'Input HTML',
    outputLabel: 'Minified HTML',
    outputLang: 'html',
    ext: 'min.html',
    mime: 'text/html',
    sample: '<!-- Header comment -->\n<div class="box">\n  <span>Hello</span> <strong>World</strong>\n  <style>\n    .box { color: #111111; }\n  </style>\n</div>',
    controls: ['removeComments']
  },
  'json-escape': {
    inputLabel: 'Plain Text Input',
    outputLabel: 'JSON-Escaped String',
    outputLang: 'text',
    ext: 'txt',
    mime: 'text/plain',
    sample: 'Line 1: "Hello, world"\nLine 2:\tTab & slash \\',
    controls: ['wrapQuotes']
  },
  'json-unescape': {
    inputLabel: 'Escaped JSON String',
    outputLabel: 'Unescaped Text',
    outputLang: 'text',
    ext: 'txt',
    mime: 'text/plain',
    sample: 'Line 1: \\"Hello, world\\"\\nLine 2:\\tTab & slash \\\\',
    controls: []
  },
  'json-flatten': {
    inputLabel: 'Nested JSON',
    outputLabel: 'Flattened JSON',
    outputLang: 'json',
    ext: 'json',
    mime: 'application/json',
    sample: '{"user":{"name":"Ada","roles":["admin","editor"]},"meta":{"active":true}}',
    controls: ['delimiter', 'indent']
  },
  'json-unflatten': {
    inputLabel: 'Flattened JSON',
    outputLabel: 'Nested JSON',
    outputLang: 'json',
    ext: 'json',
    mime: 'application/json',
    sample: '{"user.name":"Ada","user.roles.0":"admin","user.roles.1":"editor","meta.active":true}',
    controls: ['delimiter', 'indent']
  },
  'json-minifier': {
    inputLabel: 'Formatted JSON',
    outputLabel: 'Minified JSON',
    outputLang: 'json',
    ext: 'min.json',
    mime: 'application/json',
    sample: '{\n  "app": "Jellykit",\n  "offline": true,\n  "tools": [1, 2, 3]\n}',
    controls: []
  },
  'json-sort-keys': {
    inputLabel: 'Input JSON',
    outputLabel: 'Key-Sorted JSON',
    outputLang: 'json',
    ext: 'json',
    mime: 'application/json',
    sample: '{"zebra":1,"alpha":{"delta":4,"beta":2},"middle":[{"z":9,"a":1}]}',
    controls: ['sortOrder', 'deepSort', 'indent']
  },
  'json-path': {
    inputLabel: 'Input JSON Document',
    outputLabel: 'JSONPath Matches',
    outputLang: 'json',
    ext: 'json',
    mime: 'application/json',
    sample: '{"store":{"book":[{"title":"Clean Code","price":25},{"title":"Refactoring","price":18},{"title":"Algorithms","price":42}]}}',
    samplePath: '$.store.book[?(@.price < 30)].title',
    controls: ['jsonPath', 'indent']
  },
  'json-to-typescript': {
    inputLabel: 'Sample JSON',
    outputLabel: 'TypeScript Interfaces',
    outputLang: 'typescript',
    ext: 'd.ts',
    mime: 'text/typescript',
    sample: '{"id":1,"name":"Ada","tags":["dev","oss"],"profile":{"city":"London","zip":null}}',
    controls: ['tsOptions']
  },
  'json-to-sql': {
    inputLabel: 'JSON Object or Array',
    outputLabel: 'SQL INSERT Statements',
    outputLang: 'sql',
    ext: 'sql',
    mime: 'application/sql',
    sample: '[{"id":1,"name":"Ada","active":true},{"id":2,"name":"Linus","active":false}]',
    controls: ['insertDialect', 'tableName', 'createTable']
  },
  'sql-formatter': {
    inputLabel: 'Raw SQL Query',
    outputLabel: 'Formatted SQL',
    outputLang: 'sql',
    ext: 'sql',
    mime: 'application/sql',
    sample: 'select u.id,u.name,count(o.id) as total from users u left join orders o on o.user_id=u.id where u.active=1 group by u.id,u.name order by total desc;',
    controls: ['sqlLang', 'keywordCase', 'indent']
  },
  'sql-minifier': {
    inputLabel: 'Formatted SQL Query',
    outputLabel: 'Minified SQL',
    outputLang: 'sql',
    ext: 'min.sql',
    mime: 'application/sql',
    sample: "-- Fetch active users\nSELECT id, name\nFROM users\nWHERE status = 'active -- keep'\nORDER BY id ASC;",
    controls: []
  },
  'sql-in-clause': {
    inputLabel: 'Values (newline, comma, or tab separated)',
    outputLabel: 'SQL IN Clause',
    outputLang: 'sql',
    ext: 'sql',
    mime: 'application/sql',
    sample: '101\n102\n103\n102',
    controls: ['sqlIn']
  },
  'sql-insert-generator': {
    inputLabel: 'CSV, TSV, or JSON Rows',
    outputLabel: 'SQL INSERT Output',
    outputLang: 'sql',
    ext: 'sql',
    mime: 'application/sql',
    sample: 'id,email,plan\n1,ada@example.com,pro\n2,grace@example.com,free',
    controls: ['insertDialect', 'tableName', 'createTable']
  },
  'xml-formatter': {
    inputLabel: 'Input XML',
    outputLabel: 'Formatted XML',
    outputLang: 'xml',
    ext: 'xml',
    mime: 'application/xml',
    sample: '<?xml version="1.0"?><catalog><book id="b1"><title>XML Guide</title><year>2026</year></book></catalog>',
    controls: ['indent']
  },
  'xml-validator': {
    inputLabel: 'Input XML',
    outputLabel: 'Validation Report',
    outputLang: 'json',
    ext: 'json',
    mime: 'application/json',
    sample: '<?xml version="1.0"?><config env="prod"><port>8080</port></config>',
    controls: ['xmlBoolAttrs']
  },
  'yaml-formatter': {
    inputLabel: 'Input YAML',
    outputLabel: 'Formatted YAML',
    outputLang: 'yaml',
    ext: 'yaml',
    mime: 'application/yaml',
    sample: 'service:   jellykit\nports:\n- 8080\n- 8443\nenv:\n  mode: offline',
    controls: ['indent', 'sortKeys']
  },
  'yaml-json': {
    inputLabel: 'YAML or JSON Input',
    outputLabel: 'Converted Output',
    outputLang: 'json',
    ext: 'json',
    mime: 'application/json',
    sample: 'name: jellykit\nversion: 2\nfeatures:\n  - offline\n  - private',
    controls: ['yamlDir', 'indent', 'sortKeys']
  }
};

export interface M42RunOptions {
  indentChoice: '2' | '4' | 'tab';
  sqlLang: SqlFormatLanguage;
  keywordCase: 'upper' | 'lower' | 'preserve';
  insertDialect: SqlInsertDialect;
  tableName: string;
  includeCreateTable: boolean;
  jsonPathExpr: string;
  delimiter: string;
  sortOrder: 'asc' | 'desc';
  deepSort: boolean;
  sortKeys: boolean;
  wrapQuotes: boolean;
  tsRootName: string;
  tsUseType: boolean;
  sqlInColumn: string;
  sqlInValueType: 'auto' | 'string' | 'number';
  sqlInDedup: boolean;
  sqlInNotIn: boolean;
  sqlInMultiline: boolean;
  csvHasHeader: boolean;
  yamlDir: 'auto' | 'yaml-to-json' | 'json-to-yaml';
  removeComments: boolean;
  xmlBoolAttrs: boolean;
}

export interface M42RunResult {
  output: string;
  error: string | null;
  lang: HighlightLang;
  ext: string;
  mime: string;
  status: string;
  xmlResult?: XmlValidationResult;
  savingsPct?: number;
}

export function runCodeFormatterTool(slug: string, input: string, opts: M42RunOptions): M42RunResult {
  const spec = M42_TOOL_SPECS[slug] ?? M42_TOOL_SPECS['json-minifier'];
  if (!input.trim()) {
    return {
      output: '',
      error: null,
      lang: spec.outputLang,
      ext: spec.ext,
      mime: spec.mime,
      status: 'Ready · paste text or upload a file'
    };
  }

  const indentVal: IndentOption = opts.indentChoice === 'tab' ? '\t' : Number(opts.indentChoice);

  try {
    let output = '';
    let lang = spec.outputLang;
    let ext = spec.ext;
    let mime = spec.mime;
    let status = 'Processed locally';
    let xmlResult: XmlValidationResult | undefined;
    let savingsPct: number | undefined;

    switch (slug) {
      case 'css-formatter':
        output = formatCss(input, { indent: indentVal });
        status = `Formatted CSS · ${output.split('\n').length} lines`;
        break;
      case 'css-minifier':
        output = minifyCss(input, { removeComments: opts.removeComments });
        savingsPct = Math.round(((input.length - output.length) / Math.max(1, input.length)) * 100);
        status = `Minified CSS · ${input.length} → ${output.length} chars (${savingsPct}%)`;
        break;
      case 'csv-to-sql':
        output = csvToSql(input, {
          tableName: opts.tableName,
          dialect: opts.insertDialect,
          hasHeader: opts.csvHasHeader,
          includeCreateTable: opts.includeCreateTable
        });
        status = `Generated ${opts.insertDialect.toUpperCase()} SQL from CSV`;
        break;
      case 'html-formatter':
        output = formatHtml(input, { indent: indentVal });
        status = `Formatted HTML · ${output.split('\n').length} lines`;
        break;
      case 'html-minifier':
        output = minifyHtml(input, { removeComments: opts.removeComments });
        savingsPct = Math.round(((input.length - output.length) / Math.max(1, input.length)) * 100);
        status = `Minified HTML · ${input.length} → ${output.length} chars (${savingsPct}%)`;
        break;
      case 'json-escape':
        output = escapeJsonString(input, { wrapQuotes: opts.wrapQuotes });
        status = `Escaped JSON string · ${output.length} chars`;
        break;
      case 'json-unescape':
        output = unescapeJsonString(input);
        status = `Unescaped string · ${output.length} chars`;
        break;
      case 'json-flatten':
        output = flattenJson(input, { delimiter: opts.delimiter, indent: indentVal });
        status = `Flattened JSON (${Object.keys(JSON.parse(output)).length} keys)`;
        break;
      case 'json-unflatten':
        output = unflattenJson(input, { delimiter: opts.delimiter, indent: indentVal });
        status = 'Unflattened JSON';
        break;
      case 'json-minifier':
        output = minifyJson(input);
        savingsPct = Math.round(((input.length - output.length) / Math.max(1, input.length)) * 100);
        status = `Minified JSON · ${input.length} → ${output.length} chars (${savingsPct}%)`;
        break;
      case 'json-sort-keys':
        output = sortJsonKeys(input, { order: opts.sortOrder, deep: opts.deepSort, indent: indentVal });
        status = `Sorted JSON keys (${opts.sortOrder.toUpperCase()})`;
        break;
      case 'json-path': {
        const res = evaluateJsonPath(input, opts.jsonPathExpr, { indent: indentVal });
        output = res.formatted;
        status = `JSONPath matched ${res.count} item${res.count === 1 ? '' : 's'}`;
        break;
      }
      case 'json-to-typescript':
        output = jsonToTypeScript(input, { rootName: opts.tsRootName, useTypeAlias: opts.tsUseType });
        status = `Inferred TypeScript definitions for ${opts.tsRootName || 'Root'}`;
        break;
      case 'json-to-sql':
        output = jsonToSqlInsert(input, {
          tableName: opts.tableName,
          dialect: opts.insertDialect,
          includeCreateTable: opts.includeCreateTable
        });
        status = `Generated ${opts.insertDialect.toUpperCase()} SQL from JSON`;
        break;
      case 'sql-formatter':
        output = formatSqlQuery(input, {
          language: opts.sqlLang,
          tabWidth: opts.indentChoice === 'tab' ? 2 : Number(opts.indentChoice),
          useTabs: opts.indentChoice === 'tab',
          keywordCase: opts.keywordCase
        });
        status = `Formatted ${opts.sqlLang.toUpperCase()} query`;
        break;
      case 'sql-minifier':
        output = minifySqlQuery(input);
        savingsPct = Math.round(((input.length - output.length) / Math.max(1, input.length)) * 100);
        status = `Minified SQL · ${input.length} → ${output.length} chars (${savingsPct}%)`;
        break;
      case 'sql-in-clause':
        output = generateSqlInClause(input, {
          column: opts.sqlInColumn,
          valueType: opts.sqlInValueType,
          deduplicate: opts.sqlInDedup,
          notIn: opts.sqlInNotIn,
          multiline: opts.sqlInMultiline
        });
        status = `Generated SQL ${opts.sqlInNotIn ? 'NOT IN' : 'IN'} clause`;
        break;
      case 'sql-insert-generator':
        output = generateSqlInsertFromText(input, {
          tableName: opts.tableName,
          dialect: opts.insertDialect,
          includeCreateTable: opts.includeCreateTable
        });
        status = `Generated ${opts.insertDialect.toUpperCase()} INSERT statements`;
        break;
      case 'xml-formatter':
        output = formatXml(input, { indent: indentVal });
        status = `Formatted XML · ${output.split('\n').length} lines`;
        break;
      case 'xml-validator':
        xmlResult = validateXml(input, { allowBooleanAttributes: opts.xmlBoolAttrs });
        output = JSON.stringify(xmlResult, null, 2);
        status = xmlResult.valid
          ? `Valid XML · <${xmlResult.summary?.rootTag}> (${xmlResult.summary?.elementCount} elements)`
          : `Invalid XML · line ${xmlResult.error?.line}, col ${xmlResult.error?.col}`;
        break;
      case 'yaml-formatter':
        output = formatYaml(input, { indent: indentVal, sortKeys: opts.sortKeys });
        status = `Formatted YAML · ${output.split('\n').length} lines`;
        break;
      case 'yaml-json': {
        const conv = convertYamlJson(input, {
          direction: opts.yamlDir,
          indent: indentVal,
          sortKeys: opts.sortKeys
        });
        output = conv.output;
        lang = conv.outputFormat;
        ext = conv.outputFormat === 'yaml' ? 'yaml' : 'json';
        mime = conv.outputFormat === 'yaml' ? 'application/yaml' : 'application/json';
        status = `Converted ${conv.detectedInput.toUpperCase()} → ${conv.outputFormat.toUpperCase()}`;
        break;
      }
      default:
        throw new Error(`Unsupported tool slug: ${slug}`);
    }

    return { output, error: null, lang, ext, mime, status, xmlResult, savingsPct };
  } catch (err) {
    return {
      output: '',
      error: err instanceof Error ? err.message : String(err),
      lang: spec.outputLang,
      ext: spec.ext,
      mime: spec.mime,
      status: 'Validation error'
    };
  }
}
