import { hash as nodeHash, createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';

/** Digests of text and files, and the reading of a JWT. Everything runs on this computer. */

export interface JwtClaimInfo {
  key: string;
  label: string;
  value: unknown;
  formatted?: string;
}

export interface JwtStructureResult {
  validFormat: boolean;
  strippedBearer: boolean;
  rawParts: [string, string, string];
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  /** Every number as written in the token; `header` and `payload` hold JavaScript numbers, which can be rounded. */
  headerJson: string;
  payloadJson: string;
  signingInput: string;
  signatureB64u: string;
  algorithm: string;
  claims: JwtClaimInfo[];
  isExpired: boolean;
  isNotYetValid: boolean;
  warnings: string[];
}

const textDecoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

export function bytesToUtf8(bytes: Uint8Array): string {
  try {
    return textDecoder.decode(bytes);
  } catch {
    throw new Error('The bytes are not valid UTF-8 text.');
  }
}

export function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 === 1 || (clean.includes('=') && clean.length % 4 !== 0)) {
    throw new Error('Invalid Base64 string.');
  }
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export function base64UrlToBytes(b64u: string): Uint8Array {
  const trimmed = b64u.trim();
  if (!/^[A-Za-z0-9_-]*={0,2}$/.test(trimmed) || trimmed.length % 4 === 1 || (trimmed.includes('=') && trimmed.length % 4 !== 0)) {
    throw new Error('Invalid Base64URL encoding.');
  }
  const normalized = trimmed.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return base64ToBytes(normalized + '='.repeat(padLen));
}

const DIGEST_HEX_LENGTH = { md5: 32, sha1: 40, sha256: 64, sha384: 96, sha512: 128 };
export type DigestAlgorithm = keyof typeof DIGEST_HEX_LENGTH;

function checkAlgorithm(algorithm: string): void {
  if (!Object.hasOwn(DIGEST_HEX_LENGTH, algorithm)) {
    throw new Error(`Unknown hash algorithm "${algorithm}". Use ${Object.keys(DIGEST_HEX_LENGTH).join(', ')}.`);
  }
}

export function weakHashWarnings(algorithm: DigestAlgorithm): string[] {
  return algorithm === 'md5' || algorithm === 'sha1'
    ? [`${algorithm} is not secure: use it to detect accidental changes only, not for passwords or signatures.`]
    : [];
}

/** Hashes exactly the UTF-8 bytes of `text` with node:crypto: no newline added, nothing normalised. */
export function digestText(
  text: string,
  algorithm: DigestAlgorithm,
  digestFormat: 'hex' | 'base64' = 'hex'
): { algorithm: DigestAlgorithm; digestFormat: 'hex' | 'base64'; digest: string; warnings: string[] } {
  checkAlgorithm(algorithm);
  if (digestFormat !== 'hex' && digestFormat !== 'base64') {
    throw new Error(`Unknown digest format "${digestFormat as string}". Use hex or base64.`);
  }
  // A half surrogate would be hashed as U+FFFD. The cast is because the TypeScript library is ES2023.
  if (!(text as string & { isWellFormed(): boolean }).isWellFormed()) {
    throw new Error('The text holds half of a surrogate pair, which is not a character and has no UTF-8 form.');
  }
  return { algorithm, digestFormat, digest: nodeHash(algorithm, text, digestFormat), warnings: weakHashWarnings(algorithm) };
}

/** Streams a file through node:crypto, so its size does not matter. One read serves all the algorithms. */
export async function hashFileWith(path: string, algorithms: DigestAlgorithm[]): Promise<{ hex: Record<string, string>; bytes: number }> {
  for (const algorithm of algorithms) checkAlgorithm(algorithm);
  if (!(await stat(path)).isFile()) {
    throw new Error(`"${path}" is not a regular file. Give the path of a file.`);
  }
  const hashes = algorithms.map((algorithm) => createHash(algorithm));
  let bytes = 0;
  for await (const chunk of createReadStream(path, { highWaterMark: 1 << 20 })) {
    for (const hash of hashes) hash.update(chunk as Buffer);
    bytes += (chunk as Buffer).length;
  }
  return { hex: Object.fromEntries(algorithms.map((algorithm, i) => [algorithm, hashes[i].digest('hex')])), bytes };
}

export async function hashFile(path: string, algorithm: DigestAlgorithm): Promise<{ hex: string; bytes: number }> {
  const { hex, bytes } = await hashFileWith(path, [algorithm]);
  return { hex: hex[algorithm], bytes };
}

/** `match` is null when no expected hash is given. */
export async function checksumFile(
  path: string,
  algorithm: DigestAlgorithm,
  expectedHash?: string
): Promise<{ algorithm: DigestAlgorithm; hex: string; bytes: number; match: boolean | null; warnings: string[] }> {
  checkAlgorithm(algorithm);
  const expected = expectedHash?.trim().toLowerCase();
  if (expected !== undefined && (expected.length !== DIGEST_HEX_LENGTH[algorithm] || !/^[0-9a-f]+$/.test(expected))) {
    throw new Error(`The expected hash does not fit ${algorithm}: it must be ${DIGEST_HEX_LENGTH[algorithm]} hex digits.`);
  }
  const { hex, bytes } = await hashFile(path, algorithm);
  return { algorithm, hex, bytes, match: expected === undefined ? null : hex === expected, warnings: weakHashWarnings(algorithm) };
}

const REGISTERED_CLAIM_LABELS: Record<string, string> = {
  iss: 'Issuer',
  sub: 'Subject',
  aud: 'Audience',
  exp: 'Expiration Time',
  nbf: 'Not Before',
  iat: 'Issued At',
  jti: 'JWT ID'
};

function formatDeltaSeconds(deltaSec: number): string {
  const abs = Math.abs(Math.round(deltaSec));
  const units: Array<[string, number]> = [
    ['d', 86400],
    ['h', 3600],
    ['m', 60],
    ['s', 1]
  ];
  const parts: string[] = [];
  let rem = abs;
  for (const [label, size] of units) {
    if (rem >= size || (label === 's' && parts.length === 0)) {
      const val = Math.floor(rem / size);
      rem %= size;
      if (val > 0 || parts.length === 0) {
        parts.push(`${val}${label}`);
      }
      if (parts.length >= 2) break;
    }
  }
  const span = parts.join(' ');
  return deltaSec > 0 ? `in ${span}` : `${span} ago`;
}

function formatEpochClaim(val: unknown, nowSec: number): string | undefined {
  if (typeof val !== 'number' || !Number.isFinite(val)) return undefined;
  const date = new Date(val * 1000);
  if (Number.isNaN(date.getTime())) return undefined;
  return `${date.toISOString()} (${formatDeltaSeconds(val - nowSec)})`;
}

/** Digits and exponent of a JSON number, so that 1.0, 1 and 10e-1 compare equal. */
function significantDigits(number: string): string {
  const parts = /^-?(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(number);
  if (!parts) return number;
  const [, whole, fraction = '', exponent = '0'] = parts;
  const digits = (whole + fraction).replace(/^0+/, '');
  // Not /0+$/, which takes quadratic time on long runs of zeros that are not at the end.
  let end = digits.length;
  while (digits[end - 1] === '0') end--;
  const kept = digits.slice(0, end);
  return kept ? `${kept}e${Number(exponent) - fraction.length + digits.length - kept.length}` : '0';
}

/** Formats JSON with every number as written, and reports what JSON.parse changes: rounded numbers, repeated keys. */
function inspectJson(raw: string, name: string): { json: string; warnings: string[] } {
  const rounded: string[] = [];
  // JSON.rawJSON and the reviver's third argument are in Node 22+, but not yet in TypeScript's library.
  const { rawJSON } = JSON as unknown as { rawJSON(source: string): unknown };
  const keepDigits = (key: string, value: unknown, context?: { source?: string }): unknown => {
    if (typeof value !== 'number' || !context?.source) return value;
    if (significantDigits(context.source) === significantDigits(String(value))) return value;
    rounded.push(`${key} = ${context.source}`);
    return rawJSON(context.source);
  };
  let json: string;
  try {
    json = JSON.stringify(JSON.parse(raw, keepDigits), null, 2);
  } catch (error) {
    // JSON.parse with a reviver and JSON.stringify call themselves once per level.
    if (error instanceof RangeError) throw new Error(`The JWT ${name} is nested too deeply, or is too large, to read.`);
    throw error;
  }

  const repeated = new Set<string>();
  const openObjects: Set<string>[] = [];
  let lastString = '';
  for (const [token] of raw.matchAll(/"[^"\\]*(?:\\.[^"\\]*)*"|[{}:]/g)) {
    if (token === '{') openObjects.push(new Set());
    else if (token === '}') openObjects.pop();
    else if (token === ':') {
      const keys = openObjects.at(-1)!;
      if (keys.has(lastString)) repeated.add(lastString);
      keys.add(lastString);
    } else lastString = JSON.parse(token) as string;
  }

  const warnings: string[] = [];
  if (rounded.length > 0) {
    warnings.push(`The ${name} holds numbers that JavaScript rounds. The exact values are: ${rounded.join(', ')}.`);
  }
  if (repeated.size > 0) {
    warnings.push(`The ${name} holds repeated keys, and only the last value is kept: ${[...repeated].join(', ')}.`);
  }
  return { json, warnings };
}

export function parseJwtStructure(rawToken: string, nowMs = Date.now()): JwtStructureResult {
  const trimmed = rawToken.trim();
  if (!trimmed) {
    throw new Error('Paste a JWT token to decode.');
  }

  let strippedBearer = false;
  let token = trimmed;
  if (/^bearer\s+/i.test(token)) {
    token = token.replace(/^bearer\s+/i, '').trim();
    strippedBearer = true;
  }

  const parts = token.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1]) {
    throw new Error('Invalid JWT format. Expected 3 dot-separated segments (header.payload.signature).');
  }

  const [headerB64, payloadB64, sigB64] = parts;

  const decodeSegment = (segment: string, name: string): string => {
    let bytes: Uint8Array;
    try {
      bytes = base64UrlToBytes(segment);
    } catch {
      throw new Error(`Invalid Base64URL encoding in JWT ${name}.`);
    }
    try {
      // RFC 8259 lets a reader ignore a byte order mark, which JSON.parse refuses.
      return bytesToUtf8(bytes).replace(/^\uFEFF/, '');
    } catch {
      throw new Error(`The JWT ${name} is not valid UTF-8 text, so it cannot be read exactly.`);
    }
  };
  const headerRaw = decodeSegment(headerB64, 'header');
  const payloadRaw = decodeSegment(payloadB64, 'payload');

  let headerParsed: unknown;
  let payloadParsed: unknown;
  try {
    headerParsed = JSON.parse(headerRaw);
  } catch {
    throw new Error('JWT header is not valid JSON.');
  }
  try {
    payloadParsed = JSON.parse(payloadRaw);
  } catch {
    throw new Error('JWT payload is not valid JSON.');
  }

  if (!headerParsed || typeof headerParsed !== 'object' || Array.isArray(headerParsed)) {
    throw new Error('JWT header must be a JSON object.');
  }
  if (!payloadParsed || typeof payloadParsed !== 'object' || Array.isArray(payloadParsed)) {
    throw new Error('JWT payload must be a JSON object.');
  }

  const header = headerParsed as Record<string, unknown>;
  const payload = payloadParsed as Record<string, unknown>;
  const algorithm = typeof header.alg === 'string' ? header.alg : 'unknown';
  const nowSec = nowMs / 1000;

  const headerText = inspectJson(headerRaw, 'header');
  const payloadText = inspectJson(payloadRaw, 'payload');
  const warnings: string[] = [...headerText.warnings, ...payloadText.warnings];
  if (algorithm.toLowerCase() === 'none') {
    warnings.push('Unsecured JWT: alg is "none". Do not trust unverified tokens in production.');
  }
  if (!sigB64 && algorithm.toLowerCase() !== 'none') {
    warnings.push('JWT has an empty signature segment.');
  }
  try {
    base64UrlToBytes(sigB64);
  } catch {
    warnings.push('The signature segment is not valid Base64URL.');
  }
  for (const key of ['exp', 'nbf', 'iat']) {
    if (!Object.hasOwn(payload, key)) continue;
    const value = payload[key];
    if (typeof value !== 'number') {
      warnings.push(`${key} is not a number, so this date was not checked.`);
    } else if (Number.isNaN(new Date(value * 1000).getTime())) {
      warnings.push(`${key} is outside the range of dates that can be shown.`);
    }
  }

  const exp = typeof payload.exp === 'number' ? payload.exp : undefined;
  const nbf = typeof payload.nbf === 'number' ? payload.nbf : undefined;
  const isExpired = exp !== undefined && nowSec >= exp;
  const isNotYetValid = nbf !== undefined && nowSec < nbf;

  if (isExpired) {
    warnings.push(`Token expired ${formatDeltaSeconds(exp - nowSec)}.`);
  }
  if (isNotYetValid) {
    const start = new Date(nbf * 1000);
    warnings.push(Number.isNaN(start.getTime()) ? 'Token not valid yet (nbf).' : `Token not valid until ${start.toISOString()}.`);
  }

  const claims: JwtClaimInfo[] = Object.entries(payload).map(([key, value]) => {
    const label = Object.hasOwn(REGISTERED_CLAIM_LABELS, key) ? REGISTERED_CLAIM_LABELS[key] : 'Custom Claim';
    const formatted =
      key === 'exp' || key === 'iat' || key === 'nbf' ? formatEpochClaim(value, nowSec) : undefined;
    return { key, label, value, formatted };
  });

  return {
    validFormat: true,
    strippedBearer,
    rawParts: [headerB64, payloadB64, sigB64],
    header,
    payload,
    headerJson: headerText.json,
    payloadJson: payloadText.json,
    signingInput: `${headerB64}.${payloadB64}`,
    signatureB64u: sigB64,
    algorithm,
    claims,
    isExpired,
    isNotYetValid,
    warnings
  };
}
