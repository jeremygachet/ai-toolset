import { type BatchAnswer, present, readResumed, runBatch, summarize } from './lib/batch';
import { Caller, SMALL_REQUEST } from './lib/caller';
import { type Catalog, readCatalog, toolDefinitions } from './lib/catalog';
import { describeFailure, type Failure, parseInput, registerCards, type Response, unknownOperation } from './lib/core';
import { createContext } from './lib/files';
import { ToolError } from './lib/operation';

const USAGE = `Usage:
  list [family ...]            the tools
  list --json [family ...]     the same, as JSON, in the format that AI programs read
  show <operation> [...]       fields and an example
  run < request.json           {"operation":"...","args":{...}} or {"batch":[...]}; reads only in the current folder, creates no file
  run-approved < request.json  the same, also for files elsewhere and for new files`;

const catalog: Catalog = readCatalog(new URL('./catalog.json', import.meta.url));
registerCards(catalog.operations);

async function readRequest(): Promise<{ text: string; bytes: number }> {
  if (process.stdin.isTTY) throw new ToolError('INVALID_INPUT', 'The request is missing', 'Send the JSON on standard input.');
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const all = Buffer.concat(chunks);
  try {
    // Windows PowerShell 5.1 writes the byte order mark twice, and the decoder leaves out one.
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(all).replace(/^\ufeff/, ''), bytes: all.length };
  } catch {
    throw new ToolError('INVALID_INPUT', 'The request is not UTF-8 text', 'Use the Bash tool with a quoted heredoc.');
  }
}

async function run(command: string): Promise<Response | Failure | BatchAnswer> {
  const approved = command === 'run-approved';
  const { text, bytes } = await readRequest();
  const input = parseInput(text, process.env.TOOLSET_RESUME !== undefined);
  const job = { command };
  const options = { catalog, approved, cwd: process.cwd(), small: bytes < SMALL_REQUEST, job, program: new URL('./', import.meta.url) };
  if (input.kind === 'call') {
    const caller = new Caller(options);
    try {
      return await caller.call(input.operation, input.args);
    } finally {
      caller.stop();
    }
  }
  const before = readResumed();
  // A new file for the whole answer is checked first: nothing runs if it cannot be made.
  const target = input.outputPath === undefined ? undefined : await createContext(options.cwd, approved).checkOutput(input.outputPath);
  // The thread needs the calls as they were sent, in the places of the answers.
  const sent = [...before.map(() => null), ...input.items.map(({ raw }) => raw)];
  const caller = new Caller({ ...options, job: { command, batch: { items: sent, ...(input.outputPath !== undefined && { outputPath: input.outputPath }) }, done: [...before] } });
  try {
    return await present(summarize(await runBatch(caller, input.items, before)), target);
  } finally {
    caller.stop();
  }
}

function list(args: string[]): string {
  const json = args.includes('--json');
  const wanted = args.filter((name) => name !== '--json');
  const unknown = wanted.find((name) => !catalog.families.some(({ id }) => id === name));
  if (unknown !== undefined) throw new ToolError('INVALID_INPUT', `There is no family "${unknown}"`, `Families: ${catalog.families.map(({ id }) => id).join(', ')}.`);
  const chosen = wanted.length ? catalog.families.filter(({ id }) => wanted.includes(id)) : catalog.families;
  if (json) return JSON.stringify(toolDefinitions(catalog, chosen.flatMap(({ operations }) => operations)), null, 2);
  return chosen.map(({ id, title, operations }) => `${title} [${id}]\n${operations.map((name) => `  ${name}: ${catalog.operations[name].title}`).join('\n')}`).join('\n\n');
}

function show(names: string[]): string {
  if (!names.length) throw new ToolError('INVALID_INPUT', 'Name at least one operation');
  return names
    .map((name) => {
      if (!Object.hasOwn(catalog.operations, name)) throw unknownOperation(name);
      const { card, title, fields, required, example } = catalog.operations[name];
      const details = Object.entries(fields).map(([field, { card: _short, ...schema }]) => `  ${field}${required.includes(field) ? ' (required)' : ''}: ${JSON.stringify(schema)}`);
      return [card, title, ...details, `  example: ${JSON.stringify({ operation: name, args: example })}`].join('\n');
    })
    .join('\n\n');
}

const [command, ...rest] = process.argv.slice(2);
let output: string;
try {
  if (command === 'list') output = list(rest);
  else if (command === 'show') output = show(rest);
  else if (command === 'run' || command === 'run-approved') {
    if (rest.length) throw new ToolError('INVALID_INPUT', `${command} takes nothing after its name`, 'Send the JSON on standard input.');
    const answer = await run(command);
    output = JSON.stringify(answer);
    if ('error' in answer) process.exitCode = 1;
  } else {
    output = USAGE;
    process.exitCode = 1;
  }
} catch (error) {
  output = JSON.stringify(describeFailure(error));
  process.exitCode = 1;
}
process.stdout.write(`${output}\n`);
