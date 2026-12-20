import { Worker } from 'node:worker_threads';

/** What is running now, for the answer if it never ends. */
export interface Slot {
  operation: string;
  seconds: number;
  id?: string;
  index?: number;
}

export interface Job {
  /** The command of this process: run or run-approved. */
  command: string;
  /** The calls of a batch as they were sent, and its output_path: to run the ones that are left in a new process. */
  batch?: { items: unknown[]; outputPath?: string };
  /** The answers of the calls that are finished. */
  done?: unknown[];
}

/**
 * A thread that answers when the calculation never gives the hand back, as a loop that does not end does:
 * it writes the TIMEOUT answer and ends the process. The process is not otherwise guarded, so only calls that read no file run in it.
 * In a batch, it also answers for the calls that are left: a new process runs them, so one call that never ends stops no other.
 */
const CODE = `
const { parentPort, workerData } = require('node:worker_threads');
const { spawnSync } = require('node:child_process');
const { writeFileSync, writeSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { command, script, batch, done, slot: first } = workerData;
let timer;
const arm = (slot) => {
  clearTimeout(timer);
  if (slot) timer = setTimeout(() => fire(slot), slot.seconds * 1000);
};
function fire({ operation, seconds, id, index }) {
  const failure = { operation, error: { code: 'TIMEOUT', message: 'Stopped after ' + seconds + ' s without a result', fix: 'Try a smaller input.' } };
  let text = JSON.stringify(failure) + '\\n';
  if (batch) {
    const before = [...done, { ...(id !== undefined && { id }), index, ...failure }];
    const file = join(tmpdir(), 'toolset-' + process.pid + '-' + Date.now() + '.json');
    writeFileSync(file, JSON.stringify(before));
    const input = JSON.stringify({ batch: batch.items.slice(before.length), ...(batch.outputPath !== undefined && { output_path: batch.outputPath }) });
    const child = spawnSync(process.execPath, [script, command], { input, env: { ...process.env, TOOLSET_RESUME: file }, stdio: ['pipe', 'pipe', 'inherit'], maxBuffer: 1 << 29 });
    text = child.stdout ? child.stdout.toString('utf8') : text;
  }
  writeSync(1, text);
  process.kill(process.pid, 'SIGKILL');
}
parentPort.on('message', (message) => {
  if ('result' in message) done.push(message.result);
  if ('slot' in message) arm(message.slot);
});
arm(first);
`;

export class Watchdog {
  private readonly thread: Worker;

  constructor(job: Job, slot: Slot) {
    this.thread = new Worker(CODE, { eval: true, workerData: { command: job.command, script: process.argv[1], batch: job.batch, done: job.done ?? [], slot } });
    this.thread.unref();
  }

  /** The next call starts: the time limit counts from here. */
  start(slot: Slot): void {
    this.thread.postMessage({ slot });
  }

  /** The call is finished, with its answer. */
  finish(result?: unknown): void {
    this.thread.postMessage({ slot: null, ...(result !== undefined && { result }) });
  }
}
