import Ajv, { type ErrorObject } from 'ajv';
import { families } from '../tools/index';
import { createContext, readText } from './files';
import { allFields, type Args, card, type Operation, type OutputFile, ToolError } from './operation';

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

export const operations = new Map(families.flatMap((family) => family.operations.map((operation) => [operation.name, operation] as const)));

type SourceReviver = (key: string, value: unknown, context: { source?: string }) => unknown;
const parseWithSource = JSON.parse as (text: string, reviver: SourceReviver) => unknown;

/** A number that JavaScript cannot hold is an error, because it would change silently. */
const checkNumberSource: SourceReviver = (_key, value, { source }) => {
  if (typeof value !== 'number' || source === undefined) return value;
  const digits = source.replace(/e.*$/i, '').replace(/[-.]/g, '').replace(/^0+/, '');
  const isCut = Number.isInteger(value) && !Number.isSafeInteger(value) && !/e/i.test(source);
  if (!Number.isFinite(value) || isCut || digits.replace(/0+$/, '').length > 17) {
    throw new ToolError('INVALID_INPUT', `The number ${source.slice(0, 60)} is too large or has too many digits for a JSON number`, 'If the field accepts text, give the number between quotes.');
  }
  return value;
};

export function parseRequest(json: string): { operation: string; args: Args } {
  let request: unknown;
  try {
    request = parseWithSource(json, checkNumberSource);
  } catch (error) {
    if (error instanceof ToolError) throw error;
    throw new ToolError('INVALID_INPUT', `The request is not valid JSON: ${(error as Error).message}`, 'Send {"operation":"...","args":{...}}. In JSON, write \\\\ for a backslash, or use / in paths.');
  }
  const { operation, args = {}, ...rest } = (request ?? {}) as Record<string, unknown>;
  if (typeof operation !== 'string' || typeof args !== 'object' || args === null || Array.isArray(args) || Object.keys(rest).length) {
    throw new ToolError('INVALID_INPUT', 'The request must be {"operation":"...","args":{...}} and nothing else');
  }
  return { operation, args: args as Args };
}

export function findOperation(name: string): Operation {
  const operation = operations.get(name);
  if (operation) return operation;
  const words = name.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 2);
  const near = [...operations.keys()].filter((known) => words.some((word) => known.includes(word))).slice(0, 8);
  throw new ToolError('UNKNOWN_OPERATION', `There is no operation "${name.slice(0, 80)}"`, near.length ? `Close names: ${near.join(', ')}.` : 'Use a name from the list.');
}

function explain(errors: ErrorObject[]): string {
  return errors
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

function checkArgs(operation: Operation, args: Args): void {
  const ajv = new Ajv({ allErrors: true, strict: true, allowUnionTypes: true });
  ajv.addKeyword('card');
  const validate = ajv.compile({ type: 'object', properties: allFields(operation), required: operation.required, additionalProperties: false });
  if (!validate(args)) throw new ToolError('INVALID_INPUT', explain(validate.errors!));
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
  checkArgs(operation, args);
  const context = createContext(options.cwd, options.approved);
  // Operations that declare output_path themselves handle it themselves.
  const { output_path: outputPath, ...withoutOutput } = args;
  const own = operation.savable ? withoutOutput : args;
  const target = operation.savable && outputPath !== undefined ? await context.checkOutput(outputPath) : undefined;
  const text = operation.source ? await readText(context, args) : '';
  const textB = operation.source === 'text2' ? await readText(context, args, '_b') : '';

  const { result, content, data, files = [], assumptions = [], warnings = [] } = await operation.run(own, context, text, textB);
  const toWrite = [...files];
  let untrusted = content ?? data;
  if (target !== undefined) {
    if (untrusted === undefined) throw new Error(`${name} gave nothing to save`);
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
  const code = known?.code ?? (isBug ? 'INTERNAL' : 'INVALID_INPUT');
  const operation = name === undefined ? undefined : operations.get(name);
  const fix = known?.fix ?? (code === 'INVALID_INPUT' && operation ? `Fields: ${card(operation)}` : undefined);
  const message = error instanceof Error ? error.message : String(error);
  return { ...(operation && { operation: operation.name }), error: { code, message, ...(fix && { fix }) } };
}
