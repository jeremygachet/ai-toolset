import { card } from './lib/operation';
import { families } from './tools/index';

/** The list of tools for SKILL.md: one line for each operation. */
export function cards(): string {
  return families.map(({ id, title, operations }) => `### ${title} [${id}]\n${operations.map(card).join('\n')}`).join('\n\n');
}
