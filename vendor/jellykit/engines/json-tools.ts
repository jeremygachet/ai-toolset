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
} from './json-core';

export type IndentOption = number | string;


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

/** Several paths on one document, which is read once. A path that cannot be used gives its own failure and does not stop the others. */
export function evaluateJsonPaths(input: string, expressions: string[]): Array<{ matches: unknown[] } | { failure: string }> {
  const root = parseJsonExact(plainEdges(input));
  return expressions.map((expression) => {
    try {
      return { matches: runSegments(parseJsonPath(expression), [root], root)[0] };
    } catch (error) {
      return { failure: (error as Error).message };
    }
  });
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
