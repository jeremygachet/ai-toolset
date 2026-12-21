/** The part of node:crypto that the tools use. */
import { Buffer } from './buffer';
import { Hash } from './hashes';

type Format = 'hex' | 'base64';

export const randomUUID = (): string => crypto.randomUUID();

/** A whole number from min to max - 1, each with the same chance: draws above the last full round are thrown away. */
export function randomInt(min: number, max?: number): number {
  const [from, to] = max === undefined ? [0, min] : [min, max];
  const range = to - from;
  if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || range <= 0 || range > 2 ** 48 - 1) throw new RangeError('The limits of randomInt are out of range');
  const limit = Math.floor(2 ** 48 / range) * range;
  for (;;) {
    const [a, b] = crypto.getRandomValues(new Uint32Array(2));
    const drawn = a * 2 ** 16 + (b & 0xffff);
    if (drawn < limit) return from + (drawn % range);
  }
}

export function createHash(algorithm: string) {
  const hash = new Hash(algorithm);
  const self = {
    update(data: Uint8Array | string) {
      hash.update(typeof data === 'string' ? new TextEncoder().encode(data) : data);
      return self;
    },
    digest: (format: Format) => Buffer.from(hash.digest()).toString(format)
  };
  return self;
}

export const hash = (algorithm: string, data: Uint8Array | string, format: Format = 'hex'): string => createHash(algorithm).update(data).digest(format);

export default {};
