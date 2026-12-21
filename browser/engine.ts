/** Runs one call on files in memory. The worker and the tests both use it. */
import { describeFailure, type Failure, parseRequest, type Response } from '../src/lib/core';
import { performLoaded } from '../src/lib/family';
import { ToolError } from '../src/lib/operation';
import { mount } from './shims/fs';

export type Files = Record<string, Uint8Array>;
export interface Answer {
  response: Response | Failure;
  /** The new files, by path. */
  files: Files;
}

/** families: the family of each operation. json: {"operation":"...","args":{...}}. files: what is under /in. */
export async function runCall(families: Record<string, string>, json: string, files: Files): Promise<Answer> {
  try {
    const { operation, args } = parseRequest(json);
    if (!Object.hasOwn(families, operation)) throw new ToolError('UNKNOWN_OPERATION', `There is no operation "${operation.slice(0, 80)}"`);
    mount(files);
    // Approval protects the disk of a computer. Here the only files are those that the visitor picked.
    const done = await performLoaded(families[operation], operation, args, { cwd: '/', approved: true });
    mount({});
    if ('failure' in done) return { response: done.failure, files: {} };
    return { response: done.response, files: Object.fromEntries(done.files.map(({ path, bytes }) => [path, bytes])) };
  } catch (error) {
    return { response: describeFailure(error), files: {} };
  }
}
