import type { Field } from '../lib/operation';

/** Removes the noise of binary fractions: 0.30000000000000004 becomes 0.3. Whole numbers up to 2^53 stay as they are. */
export const tidy = (value: number) => (Number.isSafeInteger(value) ? value : Number(value.toPrecision(15)));

export const positive: Field = { type: 'number', exclusiveMinimum: 0 };

/** The hashes that encoding and hash-files compute, in the order of their cards. */
export const HASH_ALGORITHMS = ['md5', 'sha1', 'sha256', 'sha384', 'sha512'];

/** The names of the delimiters of a table, in the order of their cards. */
export const DELIMITERS: Record<string, string> = { comma: ',', semicolon: ';', tab: '\t', pipe: '|', colon: ':', space: ' ' };
