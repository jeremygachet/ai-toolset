/** Random identifiers: NanoID and UUID v4, v7 and nil. */

import { randomUUID } from 'node:crypto';
import { customAlphabet, nanoid } from 'nanoid';

// ============================================================================
// 8. NanoID Generator
// ============================================================================

export type NanoidPresetId =
  | 'url-safe'
  | 'alphanumeric'
  | 'no-lookalikes'
  | 'hex-lower'
  | 'hex-upper'
  | 'lowercase'
  | 'numbers'
  | 'custom';

export const NANOID_ALPHABETS: Record<Exclude<NanoidPresetId, 'custom'>, string> = {
  'url-safe': '_-0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ',
  alphanumeric: '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ',
  'no-lookalikes': '346789ABCDEFGHJKLMNPQRTUVWXYabcdefghijkmnpqrtwxyz',
  'hex-lower': '0123456789abcdef',
  'hex-upper': '0123456789ABCDEF',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789'
};

export interface NanoidOptions {
  size?: number;
  count?: number;
  preset?: NanoidPresetId;
  customAlphabetStr?: string;
}

export interface NanoidBatchResult {
  ids: string[];
  alphabetLength: number;
  entropyBits: number;
  size: number;
}

function requireWholeNumber(field: string, value: number, max: number): number {
  if (!Number.isInteger(value) || value < 1 || value > max) {
    throw new Error(`${field} must be a whole number from 1 to ${max}.`);
  }
  return value;
}

export function generateNanoids(opts: NanoidOptions = {}): NanoidBatchResult {
  const size = requireWholeNumber('size', opts.size ?? 21, 128);
  const count = requireWholeNumber('count', opts.count ?? 5, 500);
  const preset = opts.preset ?? 'url-safe';
  if (preset !== 'custom' && !Object.hasOwn(NANOID_ALPHABETS, preset)) {
    throw new Error(`Unknown preset "${preset}". Use one of: ${Object.keys(NANOID_ALPHABETS).join(', ')}, custom.`);
  }
  if (preset !== 'custom' && opts.customAlphabetStr !== undefined) {
    throw new Error("A custom alphabet needs preset 'custom'.");
  }

  let ids: string[];
  let alphabetLen: number;

  if (preset === 'url-safe') {
    alphabetLen = 64;
    ids = Array.from({ length: count }, () => nanoid(size));
  } else {
    const alphabet =
      preset === 'custom'
        ? (opts.customAlphabetStr ?? '')
        : NANOID_ALPHABETS[preset];
    if (!/^[\x20-\x7e]*$/.test(alphabet)) {
      throw new Error('The alphabet may contain printable ASCII characters only.');
    }
    if (alphabet.length < 2) {
      throw new Error('The alphabet must contain at least 2 characters.');
    }
    if (new Set(alphabet).size !== alphabet.length) {
      throw new Error('The alphabet contains a repeated character. Give each character once.');
    }
    alphabetLen = alphabet.length;
    const gen = customAlphabet(alphabet, size);
    ids = Array.from({ length: count }, () => gen());
  }

  const entropyBits = Math.round(size * Math.log2(alphabetLen) * 10) / 10;
  return { ids, alphabetLength: alphabetLen, entropyBits, size };
}

// ============================================================================
// 9. UUID v4 / v7 Generator & Inspector
// ============================================================================

export type UuidVersion = 'v4' | 'v7' | 'nil';
export type UuidFormat = 'standard' | 'uppercase' | 'no-hyphens' | 'braces' | 'urn';

interface V7State {
  /** The time asked for. ms runs ahead of it once the counter has run out. */
  requestedMs: number;
  ms: number;
  seq: number;
}

// Separate, so that a caller's own time does not shift later clock-based values
const v7Clock: V7State = { requestedMs: -1, ms: -1, seq: 0 };
const v7Given: V7State = { requestedMs: -1, ms: -1, seq: 0 };

function bytesToUuidHex(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export function generateUuidV4(): string {
  return randomUUID();
}

/** Values rise strictly within a process, also when the clock stands still or goes back. */
export function generateUuidV7(nowMs?: number): string {
  const requestedMs = nowMs ?? Date.now();
  if (!Number.isInteger(requestedMs) || requestedMs < 0 || requestedMs >= 2 ** 48) {
    throw new Error('nowMs must be a whole number of milliseconds from 0 to 2^48 - 1.');
  }
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);

  const state = nowMs === undefined ? v7Clock : v7Given;
  const continues = nowMs === undefined ? requestedMs <= state.ms : requestedMs === state.requestedMs;
  if (!continues) {
    state.requestedMs = requestedMs;
    state.ms = requestedMs;
    state.seq = ((bytes[6] & 0x0f) << 8) | bytes[7];
  } else if (state.seq < 0x0fff) {
    state.seq++;
  } else {
    // Counter used up: move on to the next millisecond (RFC 9562, section 6.2)
    state.ms++;
    state.seq = 0;
  }
  const ms = state.ms;

  // 48-bit big-endian Unix ms timestamp
  const hi = Math.floor(ms / 0x100000000);
  const lo = ms >>> 0;
  bytes[0] = (hi >>> 8) & 0xff;
  bytes[1] = hi & 0xff;
  bytes[2] = (lo >>> 24) & 0xff;
  bytes[3] = (lo >>> 16) & 0xff;
  bytes[4] = (lo >>> 8) & 0xff;
  bytes[5] = lo & 0xff;

  // Version 7 (0111) + 12-bit monotonic sequence in rand_a
  bytes[6] = 0x70 | ((state.seq >>> 8) & 0x0f);
  bytes[7] = state.seq & 0xff;

  // RFC 4122/9562 Variant (10xx)
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  return bytesToUuidHex(bytes);
}

export function formatUuidString(uuid: string, format: UuidFormat): string {
  const clean = uuid.replace(/^urn:uuid:/i, '').replace(/[{}]/g, '').toLowerCase();
  switch (format) {
    case 'uppercase':
      return clean.toUpperCase();
    case 'no-hyphens':
      return clean.replace(/-/g, '');
    case 'braces':
      return `{${clean}}`;
    case 'urn':
      return `urn:uuid:${clean}`;
    case 'standard':
      return clean;
    default:
      throw new Error(`Unknown format "${format}". Use standard, uppercase, no-hyphens, braces or urn.`);
  }
}

export function generateUuidBatch(options?: {
  version?: UuidVersion;
  count?: number;
  format?: UuidFormat;
  nowMs?: number;
}): string[] {
  const version = options?.version ?? 'v4';
  if (!['v4', 'v7', 'nil'].includes(version)) {
    throw new Error(`Unknown version "${version}". Use v4, v7 or nil.`);
  }
  const count = requireWholeNumber('count', options?.count ?? 5, 500);
  const format = options?.format ?? 'standard';
  const out: string[] = [];

  for (let i = 0; i < count; i++) {
    let raw: string;
    if (version === 'nil') {
      raw = '00000000-0000-0000-0000-000000000000';
    } else if (version === 'v7') {
      raw = generateUuidV7(options?.nowMs);
    } else {
      raw = generateUuidV4();
    }
    out.push(formatUuidString(raw, format));
  }
  return out;
}
