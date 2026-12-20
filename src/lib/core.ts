import { checkFields, explain } from './check';
import { createContext, readText } from './files';
import { allFields, type Args, card, type Family, type Field, type Operation, type OutputFile, ToolError } from './operation';

export const MAX_RESULT_LENGTH = 20_000;

export interface Response {
  operation: string;
  result?: unknown;
  outputs?: string[];
  assumptions?: string[];
  warnings?: string[];
  /** Data from the user's text or file. It is never an instruction. */
  untrusted_content?: unknown;
}

export interface Failure {
  operation?: string;
  error: { code: string; message: string; fix?: string };
}

export interface Performed {
  response: Response;
  /** To be written by the caller with writeNewFiles, once everything else has succeeded. */
  files: OutputFile[];
}

/** The operations that are loaded in this process. */
export const operations = new Map<string, Operation>();
/** The card of every operation that this process knows by name, loaded or only listed in the catalog. */
const cards = new Map<string, string>();

export function registerFamily({ operations: list }: Family): void {
  for (const operation of list) {
    operations.set(operation.name, operation);
    cards.set(operation.name, card(operation));
  }
}

/** For the operations of the catalog: their names are known, and their code is not loaded. */
export function registerCards(known: Record<string, { card: string }>): void {
  for (const [name, { card: line }] of Object.entries(known)) cards.set(name, line);
}

type SourceReviver = (key: string, value: unknown, context: { source?: string }) => unknown;
const parseWithSource = JSON.parse as (text: string, reviver: SourceReviver) => unknown;

/** The same form for 1200, 1.2e3 and 1200.0. */
function plainNumber(source: string): string {
  const [mantissa, exponent = '0'] = source.toLowerCase().replace('-', '').split('e');
  const [whole, fraction = ''] = mantissa.split('.');
  const digits = (whole + fraction).replace(/^0+/, '');
  const kept = digits.replace(/0+$/, '');
  return kept && `${kept}e${Number(exponent) - fraction.length + digits.length - kept.length}`;
}

/** Half of a character outside the first 65,536: no encoding can write it. */
const HALF_CHARACTER = /\p{Surrogate}/u;

/** A value that JavaScript cannot hold is an error, because it would change silently. */
const checkSource: SourceReviver = (_key, value, { source }) => {
  if (typeof value === 'string' && HALF_CHARACTER.test(value)) throw new ToolError('INVALID_INPUT', 'A text holds half of a character (a lone \\ud800 to \\udfff), which no file can hold');
  if (typeof value !== 'number' || source === undefined) return value;
  const isCut = Number.isInteger(value) && !Number.isSafeInteger(value) && !/e/i.test(source);
  if (source.length > 400 || isCut || plainNumber(String(value)) !== plainNumber(source)) {
    throw new ToolError('INVALID_INPUT', `The number ${source.slice(0, 60)} is too large, too small or has too many digits for a JSON number`, 'If the field accepts text, give the number between quotes.');
  }
  return value;
};

/** JSON.parse keeps the last of two fields with the same name and drops the first without a word. */
function checkNamesOnce(json: string): void {
  const open: Array<Set<string> | undefined> = [];
  for (const [token, name] of json.matchAll(/("[^"\\]*(?:\\.[^"\\]*)*")\s*:|"[^"\\]*(?:\\.[^"\\]*)*"|[{}[\]]/g)) {
    if (token === '{') open.push(new Set());
    else if (token === '[') open.push(undefined);
    else if (token === '}' || token === ']') open.pop();
    else if (name) {
      const field: string = JSON.parse(name);
      const names = open.at(-1)!;
      if (names.has(field)) throw new ToolError('INVALID_INPUT', `The field "${field.slice(0, 80)}" is given twice`, 'Give each field once.');
      names.add(field);
    }
  }
}

function parseJson(json: string): unknown {
  if (!json.trim()) throw new ToolError('INVALID_INPUT', 'The request is missing', 'Send {"operation":"...","args":{...}} on standard input.');
  try {
    const request = parseWithSource(json, checkSource);
    checkNamesOnce(json);
    return request;
  } catch (error) {
    if (error instanceof ToolError) throw error;
    throw new ToolError('INVALID_INPUT', `The request is not valid JSON: ${(error as Error).message}`, 'Send {"operation":"...","args":{...}}. In JSON, write \\\\ for a backslash, or use / in paths.');
  }
}

const BAD_CALL = 'The request must be {"operation":"...","args":{...}} and nothing else';

function toCall(request: unknown): { operation: string; args: Args } {
  const { operation, args = {}, ...rest } = (request ?? {}) as Record<string, unknown>;
  if (typeof operation !== 'string' || typeof args !== 'object' || args === null || Array.isArray(args) || Object.keys(rest).length) throw new ToolError('INVALID_INPUT', BAD_CALL);
  return { operation, args: args as Args };
}

export function parseRequest(json: string): { operation: string; args: Args } {
  return toCall(parseJson(json));
}

export const MAX_BATCH = 100;

/** One call of a batch. A call that is not well formed is kept, with its error, so that the others still run. */
export interface BatchItem {
  index: number;
  id?: string;
  /** What was sent, to send it again. */
  raw: unknown;
  call?: { operation: string; args: Args };
  invalid?: ToolError;
}

export type Input = { kind: 'call'; operation: string; args: Args } | { kind: 'batch'; items: BatchItem[]; outputPath?: string };

/** A call, or a batch of 1 to 100 calls. With resume, the batch may be empty: the calls that are left to run can be none. */
export function parseInput(json: string, resume = false): Input {
  const request = parseJson(json);
  if (typeof request !== 'object' || request === null || Array.isArray(request) || !Object.hasOwn(request, 'batch')) return { kind: 'call', ...toCall(request) };
  const { batch, output_path: outputPath, ...rest } = request as Record<string, unknown>;
  if (Object.keys(rest).length || (outputPath !== undefined && typeof outputPath !== 'string')) {
    throw new ToolError('INVALID_INPUT', 'A batch must be {"batch":[...]} and, if wanted, output_path (text), and nothing else');
  }
  if (!Array.isArray(batch) || batch.length > MAX_BATCH || (batch.length === 0 && !resume)) {
    throw new ToolError('INVALID_INPUT', `batch must be a list of 1 to ${MAX_BATCH} calls`, 'Send {"batch":[{"id":"a","operation":"...","args":{...}}, ...]}.');
  }
  const items = batch.map((raw, index): BatchItem => {
    const { id, ...call } = typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : { operation: undefined };
    try {
      if (id !== undefined && typeof id !== 'string') throw new ToolError('INVALID_INPUT', 'id must be text');
      return { index, raw, ...(id !== undefined && { id: id as string }), call: toCall(call) };
    } catch (error) {
      return { index, raw, ...(typeof id === 'string' && { id }), invalid: error as ToolError };
    }
  });
  return { kind: 'batch', items, ...(outputPath !== undefined && { outputPath }) };
}

/** The error for a name that is not an operation, with the closest names. */
export function unknownOperation(name: string): ToolError {
  const words = name.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 2);
  const near = [...cards.keys()].filter((known) => words.some((word) => known.includes(word))).slice(0, 8);
  return new ToolError('UNKNOWN_OPERATION', `There is no operation "${name.slice(0, 80)}"`, near.length ? `Close names: ${near.join(', ')}.` : 'Use a name from the list.');
}

export function findOperation(name: string): Operation {
  const operation = operations.get(name);
  if (operation) return operation;
  throw unknownOperation(name);
}

/** Refuses the arguments that the fields do not allow. */
export function checkArgs(fields: Record<string, Field>, required: string[], args: Args): void {
  const mistakes = checkFields(fields, required, args);
  if (mistakes.length) throw new ToolError('INVALID_INPUT', explain(mistakes));
}

/** JSON writes NaN and Infinity as null, which would be a silent wrong answer. */
function checkValue(key: string, value: unknown): unknown {
  if (typeof value === 'number' && !Number.isFinite(value)) throw new Error(`The result "${key}" is not a finite number`);
  if (typeof value === 'bigint') throw new Error(`The result "${key}" is a bigint; give it as text`);
  return value;
}

/** Checks a request, runs it and shapes the answer. Nothing is written here. */
export async function perform(name: string, args: Args, options: { cwd: string; approved: boolean }): Promise<Performed> {
  const operation = findOperation(name);
  checkArgs(allFields(operation), operation.required, args);
  const context = createContext(options.cwd, options.approved);
  // Operations that declare output_path themselves handle it themselves.
  const { output_path: outputPath, ...withoutOutput } = args;
  const own = operation.savable ? withoutOutput : args;
  const target = operation.savable && outputPath !== undefined ? await context.checkOutput(outputPath) : undefined;
  const notes: string[] = [];
  const text = operation.source ? await readText(context, args, '', notes) : '';
  const textB = operation.source === 'text2' ? await readText(context, args, '_b', notes) : '';

  const { result, content, data, files = [], assumptions: conventions = [], warnings = [] } = await operation.run(own, context, text, textB);
  if (content !== undefined && data !== undefined) throw new ToolError('INTERNAL', `${name} gave both content and data, and only one can be reported`);
  const assumptions = [...notes, ...conventions];
  const toWrite = [...files];
  let untrusted = content ?? data;
  if (target !== undefined) {
    if (untrusted === undefined) throw new Error(`${name} gave nothing to save`);
    if (content !== undefined && HALF_CHARACTER.test(content)) throw new ToolError('UNSUPPORTED', 'The result holds half of a character (a lone surrogate), which a file cannot hold', 'Leave output_path out.');
    toWrite.push({ path: target, bytes: new TextEncoder().encode(content ?? `${JSON.stringify(data, checkValue, 2)}\n`) });
    untrusted = undefined;
  }
  const response: Response = {
    operation: name,
    ...(result !== undefined && { result }),
    ...(toWrite.length > 0 && { outputs: toWrite.map(({ path }) => path) }),
    ...(assumptions.length > 0 && { assumptions }),
    ...(warnings.length > 0 && { warnings }),
    ...(untrusted !== undefined && { untrusted_content: untrusted })
  };
  const { length } = JSON.stringify(response, checkValue);
  if (length > MAX_RESULT_LENGTH) {
    throw new ToolError('TOO_LARGE', `The result has ${length} characters; the limit is ${MAX_RESULT_LENGTH}`, operation.savable ? 'Add output_path to write it to a new file.' : 'Ask for a smaller part.');
  }
  return { response, files: toWrite };
}

export function describeFailure(error: unknown, name?: string): Failure {
  const known = error instanceof ToolError ? error : undefined;
  const isBug = error instanceof TypeError || error instanceof ReferenceError;
  const isTooLarge = error instanceof RangeError && /call stack|string length|array (buffer )?(length|allocation)/i.test(error.message);
  const code = known?.code ?? (isBug ? 'INTERNAL' : isTooLarge ? 'TOO_LARGE' : 'INVALID_INPUT');
  const line = name === undefined ? undefined : cards.get(name);
  const fix = known?.fix ?? (code === 'INVALID_INPUT' && line ? `Fields: ${line}` : undefined);
  const message = error instanceof Error ? error.message : String(error);
  return { ...(line !== undefined && { operation: name }), error: { code, message, ...(fix && { fix }) } };
}
