/** What one tool of the list is: its fields, its card and its calculation. */

export type FieldType = 'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object';

/** The part of JSON Schema that the fields use. Ajv checks it, and nothing is converted: "5" is not a number. */
export interface Field {
  type?: FieldType | FieldType[];
  description?: string;
  enum?: ReadonlyArray<string | number>;
  items?: Field;
  properties?: Record<string, Field>;
  required?: string[];
  additionalProperties?: boolean | Field;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
  pattern?: string;
  /** Short form for the card, when the generated one is too long or unclear, such as "1-3,5,last". */
  card?: string;
}

export interface OutputFile {
  path: string;
  bytes: Uint8Array;
}

export interface Outcome {
  /** Computed values: numbers, dates, counts, names of settings. Never text taken from a file or a paste. */
  result?: unknown;
  /** Text made from the content that the user gave. Reported as data, not as instructions. */
  content?: string;
  /** Structured values that hold the content that the user gave, such as rows or extracted links. Never together with content: that is an error. */
  data?: unknown;
  /** Files to create. The caller writes them after the calculation, and never over an existing file. */
  files?: OutputFile[];
  /** Conventions that the result depends on, such as "KB is 1,000 bytes". */
  assumptions?: string[];
  warnings?: string[];
}

export interface Context {
  /** Reads a file as bytes, after the safety checks. */
  readFile(path: string): Promise<Uint8Array>;
  /** The real path of a file that may be read, for engines that read the file themselves. */
  checkInput(path: string): Promise<string>;
  /** The real path of a folder that may be read. */
  checkFolder(path: string): Promise<string>;
  /** The path of a new file. Call it before a long calculation. */
  checkOutput(path: string): Promise<string>;
}

export type Args = Record<string, any>;

export interface Operation {
  name: string;
  /** One short line for the list that the user reads. */
  title: string;
  fields: Record<string, Field>;
  required: string[];
  /** A rule that the fields do not show, in a few words for the card: "exactly 2 of the 3". */
  hint?: string;
  /**
   * 'text': the fields text, path and encoding are added, exactly one of text and path is needed, and run() gets the text.
   * 'text2': the same, plus text_b, path_b and encoding_b for a second text.
   */
  source?: 'text' | 'text2';
  /** Adds the optional field output_path: content, or else data as JSON, goes to a new file. */
  savable?: boolean;
  /** Files can take long: 60 s instead of 10 s. */
  slow?: boolean;
  /** An input that works, for show. */
  example: Args;
  run(args: Args, context: Context, text: string, textB: string): Promise<Outcome> | Outcome;
}

export interface Family {
  id: string;
  title: string;
  operations: Operation[];
}

type ErrorCode = 'INVALID_INPUT' | 'UNKNOWN_OPERATION' | 'NEEDS_APPROVAL' | 'REFUSED_PATH' | 'FILE_ERROR' | 'TOO_LARGE' | 'UNSUPPORTED' | 'TIMEOUT' | 'INTERNAL';

/** An error that the caller can act on. */
export class ToolError extends Error {
  readonly code: ErrorCode;
  readonly fix?: string;
  constructor(code: ErrorCode, message: string, fix?: string) {
    super(message);
    this.code = code;
    this.fix = fix;
  }
}

export const isCode = (error: unknown, ...codes: string[]): error is ToolError => error instanceof ToolError && codes.includes(error.code);

/** The error of one item of a list. A refused file, missing approval or a bug stops the whole call: it is thrown again. */
export function perItem(error: unknown): ToolError {
  if (!(error instanceof ToolError) || isCode(error, 'NEEDS_APPROVAL', 'REFUSED_PATH')) throw error;
  return error;
}

/** The same error, with the item or the step that it belongs to in front of its message. */
export const prefixed = (label: string, error: ToolError): ToolError => new ToolError(error.code, `${label}: ${error.message}`, error.fix);

/** Runs the work of one item; with several items, a ToolError gets the item's name in front. */
export function inItem<T>(label: string, many: boolean, work: () => T): T {
  try {
    return work();
  } catch (error) {
    throw many && error instanceof ToolError ? prefixed(label, error) : error;
  }
}

export const ENCODINGS = ['utf-8', 'utf-16le', 'utf-16be', 'windows-1252'];

/** All fields of an operation, with those that source and savable add. */
export function allFields(operation: Operation): Record<string, Field> {
  const source = (suffix: string): Record<string, Field> => ({
    [`text${suffix}`]: { type: 'string', description: 'The content itself, for short text.' },
    [`path${suffix}`]: { type: 'string', description: 'Absolute path of the file that holds the content.' },
    [`encoding${suffix}`]: { type: 'string', enum: ENCODINGS, description: 'Encoding of the file. Default utf-8.' }
  });
  return {
    ...(operation.source && source('')),
    ...(operation.source === 'text2' && source('_b')),
    ...operation.fields,
    ...(operation.savable && { output_path: { type: 'string', description: 'Absolute path of a new file for the result.' } satisfies Field })
  };
}

const SHORT: Record<string, string> = { string: 'str', number: 'num', integer: 'int', boolean: 'bool' };

function shortType(field: Field): string {
  if (field.card) return field.card;
  if (field.enum) return field.enum.join('|');
  if (Array.isArray(field.type)) return field.type.map((type) => SHORT[type] ?? type).join('/');
  if (field.type === 'array') return `[${field.items ? shortType(field.items) : ''}]`;
  if (field.type === 'object') {
    const entries = Object.entries(field.properties ?? {});
    return `{${entries.map(([name, part]) => `${name}${field.required?.includes(name) ? '' : '?'}:${shortType(part)}`).join(',')}}`;
  }
  return field.type ? SHORT[field.type] : 'any';
}

/** One line that says how to call an operation. "?" marks an optional field, SRC stands for text or path, OUT for output_path. */
export function card(operation: Operation): string {
  const fields = Object.entries(operation.fields).map(([name, field]) => `${name}${operation.required.includes(name) ? '' : '?'}:${shortType(field)}`);
  const source = operation.source === 'text2' ? ['SRC', 'SRC_b'] : operation.source ? ['SRC'] : [];
  return `${[operation.name, ...source, ...fields, ...(operation.savable ? ['OUT?'] : [])].join(' ')}${operation.hint ? ` (${operation.hint})` : ''}`;
}
