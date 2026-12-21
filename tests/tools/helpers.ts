import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { expect } from 'vitest';
import { describeFailure, type Failure, parseRequest, perform, type Response } from '../../src/lib/execute';
import { writeNewFiles } from '../../src/lib/files';

/** A new empty folder, with its long name: Windows can give C:/Users/JRMYGA~1 for the folder of temporary files. */
export const tempFolder = () => realpathSync.native(mkdtempSync(join(tmpdir(), 'jellykit-test-')));

/** A new folder with the given files, each written once, and the full path of each in the order given. */
export function tempFiles(files: Record<string, string | Uint8Array>) {
  const cwd = tempFolder();
  const paths = Object.entries(files).map(([name, content]) => {
    const path = join(cwd, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
    return path;
  });
  return { cwd, paths };
}

interface Options {
  cwd?: string;
  approved?: boolean;
}

/** Runs a request as the program does, without the thread. Errors come back as { error }. */
export async function call(operation: string, args: object, { cwd = process.cwd(), approved = false }: Options = {}): Promise<Partial<Response> & Partial<Failure>> {
  try {
    const request = parseRequest(JSON.stringify({ operation, args }));
    const { response, files } = await perform(request.operation, request.args, { cwd, approved });
    await writeNewFiles(files);
    // As the caller sees it: after JSON.
    return JSON.parse(JSON.stringify(response));
  } catch (error) {
    return describeFailure(error, operation);
  }
}

/** The result of an operation that must succeed. */
export const callResult = async (operation: string, args: object) => {
  const answer = await call(operation, args);
  expect(answer.error, JSON.stringify(answer.error)).toBeUndefined();
  return answer.result as any;
};

/** The error of an operation that must fail. */
export const callError = async (operation: string, args: object) => {
  const answer = await call(operation, args);
  expect(answer.result, JSON.stringify(args)).toBeUndefined();
  return answer.error!;
};

/** The message and the fix of an operation that must refuse its input. */
export const callRefusal = async (operation: string, args: object) => {
  const { error } = await call(operation, args);
  expect(error?.code, operation).toBe('INVALID_INPUT');
  return `${error!.message} | ${error!.fix}`;
};

export const contentOf = async (operation: string, args: object) => (await call(operation, args)).untrusted_content;
export const messageOf = async (operation: string, args: object) => (await call(operation, args)).error?.message;
