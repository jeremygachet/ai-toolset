import { type Args, type Family, type Field, ToolError } from '../lib/operation';

// Engines load only when an operation runs, so that the list stays fast.
const engine = () => import('../../vendor/jellykit/engines/csv-json-engine');
const formatters = () => import('../../vendor/jellykit/engines/code-formatters');

const flag: Field = { type: 'boolean' };
/** Everything here reads a document and can write its result to a file. */
export const FROM_TEXT = { source: 'text', savable: true, slow: true } as const;

export const indentField: Field = { type: 'string', enum: ['2', '4', 'tab', 'none'], card: '"2"|"4"|"tab"|"none"', description: 'Spaces, a tab, or none for one line. Default 2.' };
const INDENTS: Record<string, number | string> = { 2: 2, 4: 4, tab: '\t', none: '' };
export const engineIndent = (indent = '2') => INDENTS[indent];

const keySeparator: Field = { type: 'string', minLength: 1, description: 'Goes between the names of a nested key. Default ".".' };
const draftField: Field = { type: 'string', enum: ['draft-07', '2020-12'] };

export function check(isRight: boolean, message: string, fix?: string): void {
  if (!isRight) throw new ToolError('INVALID_INPUT', message, fix);
}

/** Fields that fit one choice only are refused for the others, because they would have no effect. */
export function onlyFor(args: Args, names: string[], fits: boolean, choice: string): void {
  const extra = names.find((name) => args[name] !== undefined);
  check(fits || extra === undefined, `${extra} is only for ${choice}`);
}

/** Says which of two documents is wrong. */
function readNamed(name: string, text: string, parse: (text: string) => unknown): unknown {
  try {
    return parse(text);
  } catch (error) {
    throw new ToolError('INVALID_INPUT', `${name}: ${(error as Error).message}`);
  }
}

export const json: Family = {
  id: 'json',
  title: 'JSON',
  operations: [
    {
      name: 'format_json',
      title: 'Mettre en forme ou compacter un JSON, et trier ses clés, sans changer les valeurs',
      ...FROM_TEXT,
      fields: {
        indent: { ...indentField, description: 'Spaces, a tab, or none for one line without spaces.' },
        sort_keys: { type: 'string', enum: ['asc', 'desc'] },
        sort_depth: { type: 'string', enum: ['all', 'top'], description: 'With sort_keys: every level (default) or the first one only.' },
        trailing_newline: { ...flag, description: 'Ends with a line break. Default false.' }
      },
      required: ['indent'],
      example: { text: '{"b":1,"a":2.50}', indent: '2', sort_keys: 'asc' },
      async run(args, _context, text) {
        onlyFor(args, ['sort_depth'], args.sort_keys !== undefined, 'a sort: give sort_keys as well');
        const content = (await engine()).formatJsonText(text, {
          indent: args.indent,
          sortKeys: args.sort_keys,
          sortDepth: args.sort_depth,
          trailingNewline: args.trailing_newline
        });
        return { content, assumptions: args.sort_keys ? ['Keys are sorted by character code: capitals come before small letters, and accented letters after z.'] : [] };
      }
    },
    {
      name: 'validate_syntax',
      title: 'Vérifier un JSON et situer la première erreur',
      ...FROM_TEXT,
      fields: {
        allow_comments: { ...flag, description: 'Accepts // and /* */. Default false.' },
        allow_trailing_commas: { ...flag, description: 'Default false.' }
      },
      required: [],
      example: { text: '{"a":1,}' },
      async run({ allow_comments, allow_trailing_commas }, _context, text) {
        const source = text.replace(/^\uFEFF/, '');
        const { valid, error, duplicateKeys, metrics } = (await engine()).validateJson(source, {
          allowComments: allow_comments,
          allowTrailingCommas: allow_trailing_commas
        });
        const allowed = [allow_comments && 'comments', allow_trailing_commas && 'trailing commas'].filter(Boolean).join(' and ');
        return {
          result: error
            ? { valid, line: error.line, column: error.column }
            : { valid, type: metrics.rootType, keys: metrics.keyCount, levels: metrics.maxDepth, duplicate_keys: duplicateKeys.length },
          data: error
            ? { error: error.message, near: source.slice(Math.max(0, error.offset - 40), error.offset + 40) }
            : { duplicate_keys: duplicateKeys.map(({ path, line, column }) => ({ path, line, column })) },
          assumptions: [
            ...(allowed ? [`This check allows ${allowed}, which standard JSON does not.`] : []),
            ...(error ? [] : ['levels also counts the values in the deepest object or list: {"a":1} has 2.'])
          ],
          warnings: duplicateKeys.length ? ['Some keys occur twice in the same object. Most programs keep only the last value.'] : []
        };
      }
    },
    {
      name: 'query_path',
      title: "Extraire des valeurs d'un JSON avec une expression JSONPath",
      ...FROM_TEXT,
      fields: {
        json_path: { type: 'string', minLength: 1, description: 'Such as $.books[?(@.price < 30)].title. Functions such as length() are not supported.' },
        indent: indentField
      },
      required: ['json_path'],
      example: { text: '{"books":[{"t":"A","p":25},{"t":"B","p":42}]}', json_path: '$.books[?(@.p < 30)].t' },
      async run({ json_path, indent }, _context, text) {
        const { formatted, count } = (await formatters()).evaluateJsonPath(text, json_path, { indent: engineIndent(indent) });
        const assumptions = ['The path follows RFC 9535: a text never equals a number, and != is also true when the field is missing.'];
        // "-" in a name is an extension; "@.total-5" would otherwise look like a subtraction.
        if (/\.[\p{L}_][\p{L}\p{N}_]*-/u.test(json_path)) assumptions.push('A "-" after a dot is part of the name, not a subtraction.');
        // JavaScript objects keep such keys in their own order.
        if (/"\d+"\s*:/.test(text)) assumptions.push('Keys that are whole numbers come first in their object, in ascending order, not in the order of the input.');
        return { result: { count }, content: formatted, assumptions, warnings: count ? [] : ['Nothing matched. Capitals and accents in names count.'] };
      }
    },
    {
      name: 'flatten_json',
      title: 'Aplatir un JSON imbriqué en un seul niveau de clés, comme a.b.0',
      ...FROM_TEXT,
      fields: { key_separator: keySeparator, indent: indentField },
      required: [],
      example: { text: '{"a":{"b":[1,2]}}' },
      async run({ key_separator, indent }, _context, text) {
        const { output, warnings } = (await formatters()).flattenJsonWithWarnings(text, { delimiter: key_separator, indent: engineIndent(indent) });
        return { content: output, warnings };
      }
    },
    {
      name: 'unflatten_json',
      title: 'Rétablir un JSON imbriqué à partir de clés aplaties, comme a.b.0',
      ...FROM_TEXT,
      fields: { key_separator: keySeparator, indent: indentField },
      required: [],
      example: { text: '{"a.b.0":1,"a.b.1":2}' },
      async run({ key_separator, indent }, _context, text) {
        const { output, warnings, assumptions } = (await formatters()).unflattenJsonWithWarnings(text, { delimiter: key_separator, indent: engineIndent(indent) });
        return { content: output, warnings, assumptions };
      }
    },
    {
      name: 'escape_string',
      title: 'Échapper un texte pour le placer dans une chaîne JSON',
      ...FROM_TEXT,
      fields: { wrap_quotes: { ...flag, description: 'Adds the quotes around the text. Default false.' } },
      required: [],
      example: { text: 'She said "hi"\n\tBye' },
      async run({ wrap_quotes }, _context, text) {
        const content = (await formatters()).escapeJsonString(text, { wrapQuotes: wrap_quotes });
        return { content, assumptions: /[\r\n]$/.test(text) ? ['The line break at the end of the text is escaped too.'] : [] };
      }
    },
    {
      name: 'unescape_string',
      title: "Retrouver le texte d'une chaîne JSON échappée",
      ...FROM_TEXT,
      fields: {},
      required: [],
      example: { text: 'She said \\"hi\\"\\n\\tBye' },
      async run(_args, _context, text) {
        const content = (await formatters()).unescapeJsonString(text);
        const assumptions = [];
        if (/\n$/.test(text)) assumptions.push('The line break at the end of the input is not part of the text.');
        if (/^\s*"/.test(text)) assumptions.push('The quotes around the input are not part of the text.');
        return { content, assumptions };
      }
    },
    {
      name: 'infer_typescript',
      title: "Créer les types TypeScript d'un exemple JSON",
      ...FROM_TEXT,
      fields: {
        root_name: { type: 'string', description: 'Name of the main type. Default Root.' },
        declaration_style: { type: 'string', enum: ['interface', 'type'], description: 'Default interface.' },
        optional_nullables: { ...flag, description: 'Also marks fields that can be null with "?". Default false.' }
      },
      required: [],
      example: { text: '{"id":1,"name":"Ada","tags":["dev"]}', root_name: 'User' },
      async run({ root_name, declaration_style, optional_nullables }, _context, text) {
        const content = (await formatters()).jsonToTypeScript(text, {
          rootName: root_name,
          useTypeAlias: declaration_style === 'type',
          optionalNullables: optional_nullables
        });
        return { content, assumptions: ['The types come from this one sample; other data may have other fields or types.'] };
      }
    },
    {
      name: 'compare_json',
      title: 'Comparer deux JSON et lister les différences',
      ...FROM_TEXT,
      source: 'text2',
      fields: { ignore_array_order: { ...flag, description: 'Default false: lists are compared position by position.' } },
      required: [],
      hint: 'SRC = old version, SRC_b = new one',
      example: { text: '{"a":1,"b":[1,2]}', text_b: '{"b":[1,3],"c":true,"a":1}' },
      async run({ ignore_array_order }, _context, text, textB) {
        const { diffJson, parseJsonExact } = await engine();
        readNamed('The first document', text, parseJsonExact);
        readNamed('The second document', textB, parseJsonExact);
        const { identical, items, counts } = diffJson(text, textB, { ignoreArrayOrder: ignore_array_order, includeUnifiedLines: false });
        return {
          result: { identical, differences: counts.total, added: counts.added, removed: counts.removed, changed: counts.changed },
          data: { differences: items.map(({ path, kind, leftValue, rightValue }) => ({ path, change: kind.replace('-', '_'), old: leftValue, new: rightValue })) },
          assumptions: [
            'The order of keys and the way a number is written (1.0 or 1) do not count as differences.',
            ignore_array_order
              ? 'Lists were sorted before comparing, so the positions in the paths are those of the sorted lists, not of the input. There too, one item more or less changes every later position, so more differences can be listed than items that differ.'
              : 'Lists are compared position by position, so one item added at the start changes every later position.'
          ]
        };
      }
    },
    {
      name: 'validate_schema',
      title: 'Vérifier des données JSON avec un schéma JSON Schema',
      ...FROM_TEXT,
      source: 'text2',
      fields: { draft: { ...draftField, description: 'Required when the schema has no $schema.' } },
      required: [],
      hint: 'SRC = data, SRC_b = schema; draft needed if the schema does not name one',
      example: { text: '{"age":"x"}', text_b: '{"type":"object","properties":{"age":{"type":"integer"}}}', draft: '2020-12' },
      async run({ draft }, _context, text, textB) {
        const { parseJsonExact, validateJsonSchema } = await engine();
        readNamed('The data', text, parseJsonExact);
        const schema = readNamed('The schema', textB, parseJsonExact);
        const isStated = typeof schema === 'object' && schema !== null && Object.hasOwn(schema, '$schema');
        check(draft !== undefined || isStated, 'The schema does not say which draft it follows', 'Give draft: 2020-12 for a recent schema, draft-07 for an older one.');
        const { valid, errors, error, draft: used, warnings } = validateJsonSchema(text, textB, { draft });
        check(error === undefined, error ?? '');
        return {
          result: { valid, errors: errors.length, draft: used },
          data: { errors: errors.map(({ instancePath, keyword, message }) => ({ path: instancePath || '(top level)', keyword, message })) },
          assumptions: /"format"\s*:/.test(textB) ? ['Formats such as email or date are checked, not only noted.'] : [],
          warnings
        };
      }
    },
    {
      name: 'infer_schema',
      title: "Créer un schéma JSON Schema à partir d'un exemple JSON",
      ...FROM_TEXT,
      fields: { draft: { ...draftField, description: '2020-12 is the recent one.' } },
      required: ['draft'],
      example: { text: '{"id":1,"email":"ada@example.org"}', draft: '2020-12' },
      async run({ draft }, _context, text) {
        const { inferJsonSchema, parseJsonExact } = await engine();
        parseJsonExact(text); // says where an error is
        return {
          content: inferJsonSchema(text, draft).schemaText,
          assumptions: ['The schema comes from this one sample: a field that is always present is required, and other fields are allowed.']
        };
      }
    }
  ]
};
