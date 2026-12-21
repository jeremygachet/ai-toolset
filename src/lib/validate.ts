/** Refusals of a wrong input, shared by the tools. No library here, so that the list stays fast. */
import { type Args, ToolError } from './operation';

export const invalid = (message: string, fix?: string): ToolError => new ToolError('INVALID_INPUT', message, fix);

export const refuse = (message: string, fix?: string): never => {
  throw invalid(message, fix);
};

export function check(isRight: boolean, message: string, fix?: string): void {
  if (!isRight) refuse(message, fix);
}

/** Fields that fit one choice only are refused for the others, because they would have no effect. */
export function onlyFor(args: Args, names: string[], fits: boolean, choice: string): void {
  const extra = names.find((name) => args[name] !== undefined);
  check(fits || extra === undefined, `${extra} is only for ${choice}`);
}

/** Two fields that say the same thing in two ways: one of them, not both. */
export function exactlyOne(a: unknown, b: unknown, nameA: string, nameB: string, fix?: string): void {
  check((a === undefined) !== (b === undefined), `Give exactly one of ${nameA} and ${nameB}`, fix);
}

/** One text, or a list: exactly one of text, path, texts and paths, and encoding only with a file. */
export function checkSingleSource(args: Args): void {
  const given = ['text', 'path', 'texts', 'paths'].filter((name) => args[name] !== undefined);
  check(given.length === 1, 'Give exactly one of text, path, texts and paths');
  check(args.texts === undefined || args.encoding === undefined, 'encoding is only for path and paths');
}
