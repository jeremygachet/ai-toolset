/**
 * What a page imports. Nothing else loads until the first call.
 *
 *   import { createToolset } from './toolset.mjs';
 *   const toolset = createToolset();
 *   const { response } = await toolset.run({ operation: 'percentage', args: { ... } });
 */
import type { Failure, Response } from '../src/lib/core';
import type { Catalog, CatalogOperation } from '../src/lib/catalog';

export type { Catalog, CatalogOperation, Failure, Response };

export interface Result {
  response: Partial<Response> & Partial<Failure>;
  /** The new files, by path, such as /out/result.pdf. */
  files: Record<string, Uint8Array<ArrayBuffer>>;
}

const LIMIT_MS = 10_000;
/** For tools that read files, and for the first call, which loads code. */
const SLOW_LIMIT_MS = 60_000;

export function createToolset(base: URL | string = new URL('./', import.meta.url)) {
  const at = (name: string) => new URL(name, new URL(base, import.meta.url));
  let known: Promise<Catalog> | undefined;
  let worker: Worker | undefined;
  let isWarm = new Set<string>();
  let last: Promise<unknown> = Promise.resolve();
  let abort: ((code: string, message: string) => void) | undefined;

  /** The tools, their fields and their examples. */
  function catalog(): Promise<Catalog> {
    known ??= fetch(at('catalog.json')).then((answer) => {
      if (!answer.ok) throw new Error(`catalog.json cannot be loaded (${answer.status})`);
      return answer.json() as Promise<Catalog>;
    });
    known.catch(() => (known = undefined));
    return known;
  }

  function stop(): void {
    worker?.terminate();
    worker = undefined;
    isWarm = new Set();
  }

  async function start(request: { operation: string; args?: object } | string, files: Record<string, Blob | Uint8Array>): Promise<Result> {
    const { operations } = await catalog();
    const json = typeof request === 'string' ? request : JSON.stringify(request);
    const bytes = Object.fromEntries(await Promise.all(Object.entries(files).map(async ([name, file]) => [name, file instanceof Blob ? new Uint8Array(await file.arrayBuffer()) : file])));
    const name = /"operation"\s*:\s*"(\w+)"/.exec(json)?.[1] ?? '';
    const entry = Object.hasOwn(operations, name) ? operations[name] : undefined;
    const limit = entry && !entry.slow && isWarm.has(entry.family) ? LIMIT_MS : SLOW_LIMIT_MS;
    worker ??= new Worker(at('worker.mjs'), { type: 'module' });
    const current = worker;
    return new Promise<Result>((done) => {
      const finish = (result: Result) => {
        clearTimeout(timer);
        abort = undefined;
        done(result);
      };
      abort = (code, message) => {
        stop();
        finish({ response: { ...(entry && { operation: name }), error: { code, message } }, files: {} });
      };
      const timer = setTimeout(() => abort?.('TIMEOUT', `The calculation took more than ${limit / 1000} seconds and was stopped`), limit);
      current.onmessage = ({ data }) => {
        if (entry) isWarm.add(entry.family);
        finish({ response: JSON.parse(data.json), files: data.files });
      };
      current.onerror = (event) => abort?.('INTERNAL', event.message || 'The tools cannot be loaded');
      current.postMessage({ families: Object.fromEntries(Object.entries(operations).map(([key, { family }]) => [key, family])), json, files: bytes });
    });
  }

  return {
    catalog,
    /** Runs one call. files: what the visitor picked, by name; the args then say /in/<name>. Calls run one after the other. */
    run(request: { operation: string; args?: object } | string, files: Record<string, Blob | Uint8Array> = {}): Promise<Result> {
      const next = last.then(() => start(request, files));
      last = next.catch(() => {});
      return next;
    },
    /** Stops the call that is running. */
    cancel: () => abort?.('CANCELLED', 'The calculation was stopped'),
    /** Ends the worker. The next call starts a new one. */
    close: () => (abort ? abort('CANCELLED', 'The calculation was stopped') : stop())
  };
}
