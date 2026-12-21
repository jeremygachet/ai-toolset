/** The part of Node's Buffer that the tools and their packages use. The build puts it where the code says Buffer. */
type Encoding = 'utf8' | 'utf-8' | 'latin1' | 'binary' | 'ascii' | 'hex' | 'base64';

const fromBinary = (text: string) => Uint8Array.from(text, (sign) => sign.charCodeAt(0));

function encode(text: string, encoding: Encoding = 'utf8'): Uint8Array {
  if (encoding === 'utf8' || encoding === 'utf-8') return new TextEncoder().encode(text);
  if (encoding === 'hex') return Uint8Array.from(text.match(/../g) ?? [], (pair) => parseInt(pair, 16));
  return fromBinary(encoding === 'base64' ? atob(text) : text);
}

const view = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.length);

function find(all: Uint8Array, wanted: string | number | Uint8Array, encoding: Encoding | undefined, from: number, step: 1 | -1): number {
  const bytes = typeof wanted === 'number' ? [wanted] : typeof wanted === 'string' ? encode(wanted, encoding) : wanted;
  for (let at = from; at >= 0 && at + bytes.length <= all.length; at += step) {
    let same = 0;
    while (same < bytes.length && all[at + same] === bytes[same]) same++;
    if (same === bytes.length) return at;
  }
  return -1;
}

class BrowserBuffer extends Uint8Array {
  toString(encoding: Encoding = 'utf8'): string {
    if (encoding === 'utf8' || encoding === 'utf-8') return new TextDecoder('utf-8', { ignoreBOM: true }).decode(this);
    const parts: string[] = [];
    if (encoding === 'hex') {
      for (const byte of this) parts.push(byte.toString(16).padStart(2, '0'));
      return parts.join('');
    }
    // In parts: a function takes a limited number of arguments.
    for (let at = 0; at < this.length; at += 0x8000) parts.push(String.fromCharCode(...super.subarray(at, at + 0x8000)));
    return encoding === 'base64' ? btoa(parts.join('')) : parts.join('');
  }

  search(wanted: string | number | Uint8Array, from = 0, encoding?: Encoding): number {
    return find(this, wanted, encoding, from, 1);
  }

  searchLast(wanted: string | number | Uint8Array, from?: number, encoding?: Encoding): number {
    const length = typeof wanted === 'number' ? 1 : typeof wanted === 'string' ? encode(wanted, encoding).length : wanted.length;
    return find(this, wanted, encoding, Math.min(from ?? Infinity, this.length - length), -1);
  }

  write(text: string, at = 0, encoding: Encoding = 'utf8'): number {
    const bytes = encode(text, encoding).subarray(0, this.length - at);
    this.set(bytes, at);
    return bytes.length;
  }

  writeUInt32BE(value: number, at = 0): number {
    view(this).setUint32(at, value);
    return at + 4;
  }

  readUInt32BE(at = 0): number {
    return view(this).getUint32(at);
  }

  copy(target: Uint8Array, at = 0): number {
    const part = this.subarray(0, Math.max(0, target.length - at));
    target.set(part, at);
    return part.length;
  }

  repeat(pattern: Uint8Array): this {
    if (pattern.length) for (let at = 0; at < this.length; at += pattern.length) this.set(pattern.subarray(0, this.length - at), at);
    return this;
  }

  equals(other: Uint8Array): boolean {
    return compare(this, other) === 0;
  }
}
// The same names as Uint8Array, with text as well: TypeScript does not allow that in the class.
Object.assign(BrowserBuffer.prototype, {
  /** With bytes, they are repeated. Uint8Array would write zeros without a word. */
  fill(this: BrowserBuffer, value: number | Uint8Array, ...range: number[]) {
    return typeof value === 'number' ? Uint8Array.prototype.fill.call(this, value, ...range) : this.repeat(value);
  },
  indexOf: BrowserBuffer.prototype.search,
  lastIndexOf: BrowserBuffer.prototype.searchLast,
  includes(this: BrowserBuffer, ...args: Parameters<BrowserBuffer['search']>) {
    return this.search(...args) !== -1;
  }
});

function from(source: ArrayBufferLike | ArrayLike<number> | string, second?: number | Encoding, length?: number): BrowserBuffer {
  if (typeof source === 'string') return own(encode(source, second as Encoding));
  // Over an ArrayBuffer it is a view, as in Node; anything else is copied.
  if (source instanceof ArrayBuffer || (typeof SharedArrayBuffer !== 'undefined' && source instanceof SharedArrayBuffer)) return new BrowserBuffer(source as ArrayBuffer, second as number, length);
  return new BrowserBuffer(source as ArrayLike<number>);
}
const own = (bytes: Uint8Array) => new BrowserBuffer(bytes.buffer as ArrayBuffer, bytes.byteOffset, bytes.length);

function concat(parts: Uint8Array[]): BrowserBuffer {
  const all = new BrowserBuffer(parts.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

function compare(a: Uint8Array, b: Uint8Array): -1 | 0 | 1 {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  return Math.sign(a.length - b.length) as -1 | 0 | 1;
}

export const Buffer = {
  from,
  concat,
  compare,
  alloc: (size: number) => new BrowserBuffer(size),
  allocUnsafe: (size: number) => new BrowserBuffer(size),
  byteLength: (value: string | Uint8Array) => (typeof value === 'string' ? encode(value).length : value.length),
  isBuffer: (value: unknown) => value instanceof BrowserBuffer
};
