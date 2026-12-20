import { buildCatalog } from './lib/catalog';
import { card } from './lib/operation';
import { families } from './tools/index';

export { toolDefinitions } from './lib/catalog';

/** The list of tools for SKILL.md: one line for each operation. */
export function cards(): string {
  return families.map(({ id, title, operations }) => `### ${title} [${id}]\n${operations.map(card).join('\n')}`).join('\n\n');
}

/** What the program reads at start-up instead of loading the tools. */
export const catalog = () => buildCatalog(families);
