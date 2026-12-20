import { type ChildProcess, fork } from 'node:child_process';
import { checkArgs, describeFailure, type Failure, perform, type Performed, type Response, unknownOperation } from './core';
import type { Catalog, CatalogOperation } from './catalog';
import { loadFamily } from './family';
import { writeNewFiles } from './files';
import { type Args, ToolError } from './operation';
import { type Job, type Slot, Watchdog } from './watchdog';

/** A request this long, or longer, goes to a process of its own, whatever it asks for. */
export const SMALL_REQUEST = 1_000_000;

type Apart = Performed | { failure: Failure };

export interface Options {
  catalog: Catalog;
  approved: boolean;
  cwd: string;
  /** The request is short enough to run in this process. */
  small: boolean;
  job: Job;
  /** The folder of the program, where worker.mjs is. */
  program: URL;
}

/** Set by tests only, as "seconds:operation": the time limit of that operation, and a call in this process that never ends. Not in the documents. */
const hang = (operation: string): number | undefined => {
  const [seconds, name] = (process.env.TOOLSET_TEST_HANG ?? '').split(':');
  return name === operation ? Number(seconds) : undefined;
};

/**
 * Runs the calls of one request. A call that reads no file runs here, guarded by a thread.
 * The others run in a process of their own, which is reused for the next one: an endless calculation can be stopped,
 * and a crash cannot take the answer with it. In a thread, Windows ended the whole program without a word
 * in up to 8 of 100 calls that read a PDF, so a thread guards only the calls that read nothing.
 */
export class Caller {
  private child?: ChildProcess;
  private watchdog?: Watchdog;
  private noise = '';

  constructor(private readonly options: Options) {}

  /** Checks one call with the catalog, runs it, writes its files, and answers as one call does. */
  async call(operation: string, args: Args, slot?: Pick<Slot, 'id' | 'index'>): Promise<Response | Failure> {
    try {
      const entry = this.entry(operation);
      checkArgs(entry.fields, entry.required, args);
      const seconds = hang(operation) ?? (entry.slow ? 60 : 10);
      const answer = this.options.small && !entry.readsFiles ? await this.here(operation, entry, args, { ...slot, operation, seconds }) : await this.apart(operation, entry, args, seconds);
      if ('failure' in answer) return answer.failure;
      await writeNewFiles(answer.files);
      return answer.response;
    } catch (error) {
      return describeFailure(error, operation);
    }
  }

  /** After an answer of a batch: the thread keeps it, for the calls that are left. */
  record(result: unknown): void {
    this.watchdog?.finish(result);
    this.options.job.done?.push(result);
  }

  private entry(operation: string): CatalogOperation {
    const { operations } = this.options.catalog;
    if (!Object.hasOwn(operations, operation)) throw unknownOperation(operation);
    return operations[operation];
  }

  private async here(operation: string, entry: CatalogOperation, args: Args, slot: Slot): Promise<Apart> {
    if (this.watchdog) this.watchdog.start(slot);
    else this.watchdog = new Watchdog(this.options.job, slot);
    // Until its answer, nothing else may run: the time limit is of this call.
    if (hang(operation) !== undefined) for (;;);
    try {
      await loadFamily(entry.family);
      return await perform(operation, args, { cwd: this.options.cwd, approved: this.options.approved });
    } catch (error) {
      return { failure: describeFailure(error, operation) };
    } finally {
      this.watchdog.finish();
    }
  }

  private start(): ChildProcess {
    // What a package writes on the screen, as pdf.js does, must not mix with the answer.
    const child = fork(new URL('./worker.mjs', this.options.program), { serialization: 'advanced', stdio: ['ignore', 'ignore', 'pipe', 'ipc'] });
    child.stderr!.setEncoding('utf8').on('data', (part: string) => (this.noise = (this.noise + part).slice(-5000)));
    child.once('close', () => {
      if (this.child === child) this.child = undefined;
    });
    this.noise = '';
    return child;
  }

  private async apart(operation: string, entry: CatalogOperation, args: Args, seconds: number): Promise<Apart> {
    const child = (this.child ??= this.start());
    let timer: NodeJS.Timeout | undefined;
    const listeners: Array<[string, (...values: any[]) => void]> = [];
    try {
      return await new Promise<Apart>((resolve, reject) => {
        const on = (event: string, listener: (...values: any[]) => void) => {
          child.on(event, listener);
          listeners.push([event, listener]);
        };
        timer = setTimeout(() => reject(new ToolError('TIMEOUT', `Stopped after ${seconds} s without a result`, 'Try a smaller input.')), seconds * 1000);
        on('message', (answer: Apart) => resolve(answer));
        // Errors of a tool come as a message. These two mean that the program itself failed.
        on('error', (error: Error) => reject(new ToolError('INTERNAL', `The calculation failed: ${error.message}`)));
        on('close', (code: number) =>
          reject(/heap out of memory/i.test(this.noise) ? new ToolError('TOO_LARGE', 'The calculation needs too much memory', 'Try a smaller input.') : new ToolError('INTERNAL', `The calculation stopped without a result (exit ${code})`)));
        child.send({ family: entry.family, operation, args, approved: this.options.approved, cwd: this.options.cwd }, (error) => error && reject(new ToolError('INTERNAL', `The calculation failed: ${error.message}`)));
      });
    } catch (error) {
      // A process that failed or ran too long is ended: the next call starts a new one.
      this.stop();
      throw error;
    } finally {
      clearTimeout(timer);
      for (const [event, listener] of listeners) child.off(event, listener);
    }
  }

  stop(): void {
    this.child?.kill('SIGKILL');
    this.child = undefined;
  }
}
