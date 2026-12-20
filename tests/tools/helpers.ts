import { mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describeFailure, type Failure, parseRequest, perform, type Response } from '../../src/lib/execute';
import { writeNewFiles } from '../../src/lib/files';

/** A new empty folder, with its long name: Windows can give C:/Users/JRMYGA~1 for the folder of temporary files. */
export const tempFolder = () => realpathSync.native(mkdtempSync(join(tmpdir(), 'jellykit-test-')));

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
