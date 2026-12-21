import { readFileSync } from 'node:fs';
import { allFields, type Args, card, type Family, type Field } from './operation';

/** What the first process needs to know of an operation without loading any tool. */
export interface CatalogOperation {
  family: string;
  title: string;
  hint?: string;
  /** Files can take long: 60 s instead of 10 s. */
  slow?: true;
  /** The line of the list: how to call it. */
  card: string;
  /** All fields, with those that source and savable add. */
  fields: Record<string, Field>;
  required: string[];
  example: Args;
  /** The operation can read or write a file. */
  readsFiles: boolean;
  /** The fields that name a file, at any depth: a call that gives one of them runs in a process of its own. */
  fileFields: string[];
}

export interface Catalog {
  families: Array<{ id: string; title: string; operations: string[] }>;
  operations: Record<string, CatalogOperation>;
}

/** The tool format that AI programs read. */
export interface ToolDefinition {
  name: string;
  description: string;
  input_schema: { type: 'object'; properties: Record<string, unknown>; required?: string[]; additionalProperties: false };
}

const FILE_FIELDS = new Set(['path', 'path_b', 'paths', 'output_folder', 'output_path']);

/** A field, at any depth, is a file when it is named like one or when its description says path. */
function mentionsFile(field: Field): boolean {
  const named = Object.entries(field.properties ?? {}).some(([name, part]) => FILE_FIELDS.has(name) || mentionsFile(part));
  const inside = [field.items, typeof field.additionalProperties === 'object' ? field.additionalProperties : undefined].some((part) => part && mentionsFile(part));
  return named || inside || /\bpaths?\b/i.test(field.description ?? '');
}

/** The fields that name a file, or may do: in doubt, a field counts as a file. */
export function fileFields(fields: Record<string, Field>): string[] {
  return Object.entries(fields)
    .filter(([name, field]) => FILE_FIELDS.has(name) || mentionsFile(field))
    .map(([name]) => name);
}

export function readsFiles(fields: Record<string, Field>, hasSource: boolean): boolean {
  return hasSource || fileFields(fields).length > 0;
}

/**
 * The call reads or writes a file, or may do. An operation that can read a file but is given only text
 * runs in the first process, as the operations that never read one do.
 */
export function touchesFiles(entry: Pick<CatalogOperation, 'readsFiles' | 'fileFields'>, args: Args): boolean {
  if (!entry.readsFiles) return false;
  return entry.fileFields.length === 0 || entry.fileFields.some((name) => args[name] !== undefined);
}

/** Made by the build, from the real definitions. */
export function buildCatalog(families: Family[]): Catalog {
  const catalog: Catalog = { families: [], operations: {} };
  for (const { id, title, operations } of families) {
    catalog.families.push({ id, title, operations: operations.map(({ name }) => name) });
    for (const operation of operations) {
      const fields = allFields(operation);
      catalog.operations[operation.name] = {
        family: id,
        title: operation.title,
        ...(operation.hint && { hint: operation.hint }),
        ...(operation.slow && { slow: true as const }),
        card: card(operation),
        fields,
        required: operation.required,
        example: operation.example,
        readsFiles: readsFiles(fields, operation.source !== undefined),
        fileFields: fileFields(fields)
      };
    }
  }
  return catalog;
}

export function readCatalog(url: URL): Catalog {
  return JSON.parse(readFileSync(url, 'utf8')) as Catalog;
}

/** JSON Schema without the short form that only the list of tools uses. */
function plain(field: Field): unknown {
  const { card: _short, properties, items, additionalProperties, ...rest } = field;
  return {
    ...rest,
    ...(properties && { properties: Object.fromEntries(Object.entries(properties).map(([name, part]) => [name, plain(part)])) }),
    ...(items && { items: plain(items) }),
    ...(additionalProperties !== undefined && { additionalProperties: typeof additionalProperties === 'boolean' ? additionalProperties : plain(additionalProperties) })
  };
}

/** The tools in the format that AI programs read: a name, a description and the JSON Schema of the args. */
export function toolDefinitions(catalog: Catalog, wanted?: string[]): ToolDefinition[] {
  return Object.entries(catalog.operations)
    .filter(([name]) => !wanted || wanted.includes(name))
    .map(([name, { title, hint, fields, required }]) => ({
      name,
      description: hint ? `${title} (${hint})` : title,
      input_schema: {
        type: 'object',
        properties: Object.fromEntries(Object.entries(fields).map(([field, schema]) => [field, plain(schema)])),
        ...(required.length > 0 && { required }),
        additionalProperties: false
      }
    }));
}
