import { existsSync, readFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname } from 'node:path';
import { MAX_RESULT_LENGTH, type BatchItem, describeFailure, type Failure, type Response } from './core';
import { writeNewFiles } from './files';
import { ToolError } from './operation';
import type { Caller } from './caller';

/** The answer to one call of a batch: the id that was sent, its place, and then the answer of a single call. */
export type ItemResult = ({ id?: string; index: number } & Partial<Response>) | ({ id?: string; index: number } & Failure);

export interface BatchAnswer {
  batch: number;
  ok: number;
  failed: number;
  results: ItemResult[];
  outputs?: string[];
}

/** The answers of the calls that a process that never ended could not finish, left for this one by the thread. */
export function readResumed(): ItemResult[] {
  const file = process.env.TOOLSET_RESUME;
  // Only the file that the thread makes, in the folder for temporary files.
  if (!file || dirname(file) !== tmpdir() || !/^toolset-\d+-\d+\.json$/.test(basename(file)) || !existsSync(file)) return [];
  const before = JSON.parse(readFileSync(file, 'utf8')) as ItemResult[];
  unlinkSync(file);
  return before;
}

/** Runs the calls one after the other. A call that fails stops no other. */
export async function runBatch(caller: Caller, items: BatchItem[], before: ItemResult[]): Promise<ItemResult[]> {
  const results = [...before];
  for (const { index: place, id, call, invalid } of items) {
    const index = before.length + place;
    const answer = call ? await caller.call(call.operation, call.args, { ...(id !== undefined && { id }), index }) : describeFailure(invalid);
    const result = { ...(id !== undefined && { id }), index, ...answer };
    results.push(result);
    caller.record(result);
  }
  return results;
}

export const failedOnes = (results: ItemResult[]): ItemResult[] => results.filter((result) => 'error' in result);

export function summarize(results: ItemResult[]): BatchAnswer {
  const failed = failedOnes(results).length;
  return { batch: results.length, ok: results.length - failed, failed, results };
}

/**
 * The answer that is printed. Over the limit of one answer, it is an error, or with output_path the whole answer goes
 * to the new file and only the counts and the errors are printed.
 */
export async function present(answer: BatchAnswer, target: string | undefined): Promise<BatchAnswer | Failure> {
  const whole = JSON.stringify(answer);
  const tooLarge = whole.length > MAX_RESULT_LENGTH;
  if (target === undefined) {
    if (!tooLarge) return answer;
    return describeFailure(new ToolError('TOO_LARGE', `The answer has ${whole.length} characters; the limit is ${MAX_RESULT_LENGTH}`, 'Add output_path to write it to a new file.'));
  }
  await writeNewFiles([{ path: target, bytes: new TextEncoder().encode(`${JSON.stringify(answer, null, 2)}\n`) }]);
  return { ...(tooLarge ? { ...answer, results: failedOnes(answer.results) } : answer), outputs: [target] };
}
