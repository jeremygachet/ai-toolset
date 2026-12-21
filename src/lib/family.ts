import { describeFailure, type Failure, perform, type Performed, registerFamily } from './core';
import { type Args, type Family, ToolError } from './operation';

const loaded = new Set<string>();

/** Loads the code of one family. The name comes from the catalog, never from the request. */
export async function loadFamily(id: string): Promise<void> {
  if (loaded.has(id)) return;
  if (!/^[a-z][a-z-]*$/.test(id)) throw new ToolError('INTERNAL', `"${id}" is not a family`);
  try {
    const { family } = (await import(new URL(`./tools/${id}.mjs`, import.meta.url).href)) as { family: Family };
    registerFamily(family);
  } catch (error) {
    throw new ToolError('INTERNAL', `The tools of the family "${id}" cannot be loaded: ${(error as Error).message}`);
  }
  loaded.add(id);
}

/** Loads the family, then runs the operation. Any error becomes the failure of the answer. */
export async function performLoaded(family: string, operation: string, args: Args, options: { cwd: string; approved: boolean }): Promise<Performed | { failure: Failure }> {
  try {
    await loadFamily(family);
    return await perform(operation, args, options);
  } catch (error) {
    return { failure: describeFailure(error, operation) };
  }
}
