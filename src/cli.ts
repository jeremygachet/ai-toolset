import { Worker } from 'node:worker_threads';
import { describeFailure, type Failure, findOperation, parseRequest, type Performed, type Response } from './lib/execute';
import { writeNewFiles } from './lib/files';
import { allFields, card, ToolError } from './lib/operation';
import { families } from './tools/index';

const USAGE = `Usage:
  list [family ...]            the tools, in French
  show <operation> [...]       fields and an example
  run < request.json           {"operation":"...","args":{...}}; reads only in the current folder, creates no file
  run-approved < request.json  the same, also for files elsewhere and for new files`;

async function readRequest(): Promise<string> {
  if (process.stdin.isTTY) throw new ToolError('INVALID_INPUT', 'The request is missing', 'Send the JSON on standard input.');
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  try {
    // Windows PowerShell 5.1 writes the byte order mark twice, and the decoder leaves out one.
    return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)).replace(/^\ufeff/, '');
  } catch {
    throw new ToolError('INVALID_INPUT', 'The request is not UTF-8 text', 'Use the Bash tool with a quoted heredoc.');
  }
}

/** Runs the calculation in a thread of its own, so that an endless one can be stopped. */
async function runInWorker(operation: string, args: object, approved: boolean, seconds: number): Promise<Performed | { failure: Failure }> {
  // stdout and stderr: what a package writes on the screen, as pdf.js does, must not mix with the answer.
  const worker = new Worker(new URL('./worker.mjs', import.meta.url), { workerData: { operation, args, approved, cwd: process.cwd() }, stdout: true, stderr: true });
  let timer: NodeJS.Timeout | undefined;
  try {
    return await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new ToolError('TIMEOUT', `Stopped after ${seconds} s without a result`, 'Try a smaller input.')), seconds * 1000);
      worker.once('message', resolve);
      // Errors of a tool come as a message. These two mean that the program itself failed.
      worker.once('error', (error: NodeJS.ErrnoException) =>
        reject(error.code === 'ERR_WORKER_OUT_OF_MEMORY' ? new ToolError('TOO_LARGE', 'The calculation needs too much memory', 'Try a smaller input.') : new ToolError('INTERNAL', `The calculation failed: ${error.message}`)));
      worker.once('exit', (code) => reject(new ToolError('INTERNAL', `The calculation stopped without a result (exit ${code})`)));
    });
  } finally {
    clearTimeout(timer);
    await worker.terminate();
  }
}

async function run(approved: boolean): Promise<Response | Failure> {
  let name: string | undefined;
  try {
    const request = parseRequest(await readRequest());
    name = request.operation;
    const answer = await runInWorker(name, request.args, approved, findOperation(name).slow ? 60 : 10);
    if ('failure' in answer) return answer.failure;
    await writeNewFiles(answer.files);
    return answer.response;
  } catch (error) {
    return describeFailure(error, name);
  }
}

function list(wanted: string[]): string {
  const chosen = wanted.length ? families.filter(({ id }) => wanted.includes(id)) : families;
  const unknown = wanted.find((name) => !families.some(({ id }) => id === name));
  if (unknown !== undefined) throw new ToolError('INVALID_INPUT', `There is no family "${unknown}"`, `Families: ${families.map(({ id }) => id).join(', ')}.`);
  return chosen.map(({ id, title, operations }) => `${title} [${id}]\n${operations.map((operation) => `  ${operation.name}: ${operation.title}`).join('\n')}`).join('\n\n');
}

function show(names: string[]): string {
  if (!names.length) throw new ToolError('INVALID_INPUT', 'Name at least one operation');
  return names
    .map((name) => {
      const operation = findOperation(name);
      const details = Object.entries(allFields(operation)).map(([field, { card: _short, ...schema }]) => `  ${field}${operation.required.includes(field) ? ' (required)' : ''}: ${JSON.stringify(schema)}`);
      return [card(operation), operation.title, ...details, `  example: ${JSON.stringify({ operation: name, args: operation.example })}`].join('\n');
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
    const answer = await run(command === 'run-approved');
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
