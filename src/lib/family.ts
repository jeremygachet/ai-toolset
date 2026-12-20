import { type Family } from './operation';
import { registerFamily } from './core';

const loaded = new Set<string>();

/** Loads the code of one family. The name comes from the catalog, never from the request. */
export async function loadFamily(id: string): Promise<void> {
  if (loaded.has(id)) return;
  if (!/^[a-z][a-z-]*$/.test(id)) throw new Error(`"${id}" is not a family`);
  const { family } = (await import(new URL(`./tools/${id}.mjs`, import.meta.url).href)) as { family: Family };
  registerFamily(family);
  loaded.add(id);
}
