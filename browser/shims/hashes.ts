/**
 * MD5, SHA-1 and SHA-2 without waiting. The browser has its own (crypto.subtle), but only with a promise and without MD5.
 * The constants of SHA-2 are parts of square and cube roots of prime numbers, so they are calculated here.
 */
const PRIMES: bigint[] = [];
for (let n = 2n; PRIMES.length < 80; n++) if (PRIMES.every((prime) => n % prime !== 0n)) PRIMES.push(n);

/** The first 64 bits after the point of the square (2) or cube (3) root. */
function rootBits(prime: bigint, power: bigint): bigint {
  const wanted = prime << (64n * power);
  let [low, high] = [0n, 1n << 70n];
  while (high - low > 1n) {
    const middle = (low + high) >> 1n;
    if (middle ** power <= wanted) low = middle;
    else high = middle;
  }
  return low & 0xffff_ffff_ffff_ffffn;
}

const high = (value: bigint) => Number(value >> 32n);
const low = (value: bigint) => Number(value & 0xffff_ffffn);
const cubes = PRIMES.map((prime) => rootBits(prime, 3n));
const squares = PRIMES.slice(0, 16).map((prime) => rootBits(prime, 2n));
const K_HIGH = Uint32Array.from(cubes, high);
const K_LOW = Uint32Array.from(cubes, low);
const START_256 = squares.slice(0, 8).map(high);
const START_512 = squares.slice(0, 8).flatMap((value) => [high(value), low(value)]);
const START_384 = squares.slice(8).flatMap((value) => [high(value), low(value)]);

const left = (x: number, n: number) => (x << n) | (x >>> (32 - n));
const right = (x: number, n: number) => (x >>> n) | (x << (32 - n));

const MD5_SHIFTS = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
const MD5_K = Int32Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32));

type Block = (state: Int32Array, view: DataView, at: number) => void;

const md5: Block = (state, view, at) => {
  let [a, b, c, d] = state;
  for (let i = 0; i < 64; i++) {
    const round = i >> 4;
    const mix = round === 0 ? (b & c) | (~b & d) : round === 1 ? (d & b) | (~d & c) : round === 2 ? b ^ c ^ d : c ^ (b | ~d);
    const word = round === 0 ? i : round === 1 ? (5 * i + 1) & 15 : round === 2 ? (3 * i + 5) & 15 : (7 * i) & 15;
    const sum = (a + mix + MD5_K[i] + view.getInt32(at + word * 4, true)) | 0;
    [a, d, c, b] = [d, c, b, (b + left(sum, MD5_SHIFTS[round * 4 + (i & 3)])) | 0];
  }
  [a, b, c, d].forEach((value, i) => (state[i] += value));
};

const words = new Int32Array(80);
const sha1: Block = (state, view, at) => {
  for (let i = 0; i < 80; i++) words[i] = i < 16 ? view.getInt32(at + i * 4) : left(words[i - 3] ^ words[i - 8] ^ words[i - 14] ^ words[i - 16], 1);
  let [a, b, c, d, e] = state;
  for (let i = 0; i < 80; i++) {
    const mix = i < 20 ? ((b & c) | (~b & d)) + 0x5a827999 : i < 40 ? (b ^ c ^ d) + 0x6ed9eba1 : i < 60 ? ((b & c) | (b & d) | (c & d)) + 0x8f1bbcdc : (b ^ c ^ d) + 0xca62c1d6;
    const next = (left(a, 5) + mix + e + words[i]) | 0;
    e = d;
    d = c;
    c = left(b, 30);
    b = a;
    a = next;
  }
  [a, b, c, d, e].forEach((value, i) => (state[i] += value));
};

const sha256: Block = (state, view, at) => {
  for (let i = 0; i < 64; i++) {
    if (i < 16) {
      words[i] = view.getInt32(at + i * 4);
      continue;
    }
    const [x, y] = [words[i - 15], words[i - 2]];
    words[i] = (words[i - 16] + (right(x, 7) ^ right(x, 18) ^ (x >>> 3)) + words[i - 7] + (right(y, 17) ^ right(y, 19) ^ (y >>> 10))) | 0;
  }
  let [a, b, c, d, e, f, g, h] = state;
  for (let i = 0; i < 64; i++) {
    const one = (h + (right(e, 6) ^ right(e, 11) ^ right(e, 25)) + ((e & f) ^ (~e & g)) + K_HIGH[i] + words[i]) | 0;
    const two = ((right(a, 2) ^ right(a, 13) ^ right(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    h = g;
    g = f;
    f = e;
    e = (d + one) | 0;
    d = c;
    c = b;
    b = a;
    a = (one + two) | 0;
  }
  [a, b, c, d, e, f, g, h].forEach((value, i) => (state[i] += value));
};

/** 64-bit words as two halves. */
const wh = new Uint32Array(80);
const wl = new Uint32Array(80);
const v = new Uint32Array(16);
const sha512: Block = (state, view, at) => {
  const HALF = 2 ** 32;
  /** The high half of a word turned to the right by n; the low half is the same with the halves swapped. */
  const turn = (h: number, l: number, n: number) => (n < 32 ? (h >>> n) | (l << (32 - n)) : (l >>> (n - 32)) | (h << (64 - n)));
  for (let i = 0; i < 80; i++) {
    if (i < 16) {
      wh[i] = view.getUint32(at + i * 8);
      wl[i] = view.getUint32(at + i * 8 + 4);
      continue;
    }
    const [ah, al, bh, bl] = [wh[i - 15], wl[i - 15], wh[i - 2], wl[i - 2]];
    const sah = turn(ah, al, 1) ^ turn(ah, al, 8) ^ (ah >>> 7);
    const sal = turn(al, ah, 1) ^ turn(al, ah, 8) ^ ((al >>> 7) | (ah << 25));
    const sbh = turn(bh, bl, 19) ^ turn(bh, bl, 61) ^ (bh >>> 6);
    const sbl = turn(bl, bh, 19) ^ turn(bl, bh, 61) ^ ((bl >>> 6) | (bh << 26));
    const sum = wl[i - 16] + (sal >>> 0) + wl[i - 7] + (sbl >>> 0);
    wl[i] = sum;
    wh[i] = wh[i - 16] + sah + wh[i - 7] + sbh + Math.floor(sum / HALF);
  }
  for (let i = 0; i < 16; i++) v[i] = state[i];
  for (let i = 0; i < 80; i++) {
    const [ah, al, bh, bl, ch, cl, , , eh, el, fh, fl, gh, gl, hh, hl] = v;
    const eSumH = turn(eh, el, 14) ^ turn(eh, el, 18) ^ turn(eh, el, 41);
    const eSumL = turn(el, eh, 14) ^ turn(el, eh, 18) ^ turn(el, eh, 41);
    const oneL = hl + (eSumL >>> 0) + (((el & fl) ^ (~el & gl)) >>> 0) + K_LOW[i] + wl[i];
    const oneH = (hh + eSumH + ((eh & fh) ^ (~eh & gh)) + K_HIGH[i] + wh[i] + Math.floor(oneL / HALF)) >>> 0;
    const aSumH = turn(ah, al, 28) ^ turn(ah, al, 34) ^ turn(ah, al, 39);
    const aSumL = turn(al, ah, 28) ^ turn(al, ah, 34) ^ turn(al, ah, 39);
    const twoL = (aSumL >>> 0) + (((al & bl) ^ (al & cl) ^ (bl & cl)) >>> 0);
    const twoH = aSumH + ((ah & bh) ^ (ah & ch) ^ (bh & ch)) + Math.floor(twoL / HALF);
    v.copyWithin(2, 0, 14);
    // The old d is now in place of e.
    const eL = v[9] + (oneL >>> 0);
    v[8] = v[8] + oneH + Math.floor(eL / HALF);
    v[9] = eL;
    const aL = (oneL >>> 0) + (twoL >>> 0);
    v[0] = oneH + twoH + Math.floor(aL / HALF);
    v[1] = aL;
  }
  for (let i = 0; i < 16; i += 2) {
    const sum = (state[i + 1] >>> 0) + v[i + 1];
    state[i + 1] = sum;
    state[i] = state[i] + v[i] + Math.floor(sum / HALF);
  }
};

const ALGORITHMS: Record<string, { block: Block; size: number; start: number[]; length: number; littleEndian?: boolean }> = {
  md5: { block: md5, size: 64, start: [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476], length: 16, littleEndian: true },
  sha1: { block: sha1, size: 64, start: [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0], length: 20 },
  sha256: { block: sha256, size: 64, start: START_256, length: 32 },
  sha384: { block: sha512, size: 128, start: START_384, length: 48 },
  sha512: { block: sha512, size: 128, start: START_512, length: 64 }
};

/** One digest that takes its data in parts. */
export class Hash {
  private readonly state: Int32Array;
  private readonly rest: Uint8Array;
  private readonly restView: DataView;
  private waiting = 0;
  private total = 0;
  private readonly kind: (typeof ALGORITHMS)[string];

  constructor(algorithm: string) {
    if (!Object.hasOwn(ALGORITHMS, algorithm)) throw new Error(`Unknown hash algorithm "${algorithm}"`);
    this.kind = ALGORITHMS[algorithm];
    this.state = Int32Array.from(this.kind.start, (value) => value | 0);
    this.rest = new Uint8Array(this.kind.size);
    this.restView = new DataView(this.rest.buffer);
  }

  update(bytes: Uint8Array): this {
    const { block, size } = this.kind;
    this.total += bytes.length;
    let at = 0;
    if (this.waiting) {
      at = Math.min(size - this.waiting, bytes.length);
      this.rest.set(bytes.subarray(0, at), this.waiting);
      this.waiting += at;
      if (this.waiting < size) return this;
      block(this.state, this.restView, 0);
      this.waiting = 0;
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    for (; at + size <= bytes.length; at += size) block(this.state, view, at);
    this.rest.set(bytes.subarray(at));
    this.waiting = bytes.length - at;
    return this;
  }

  digest(): Uint8Array {
    const { block, size, length, littleEndian } = this.kind;
    this.rest.fill(0, this.waiting);
    this.rest[this.waiting] = 0x80;
    if (this.waiting + 1 > size - size / 8) {
      block(this.state, this.restView, 0);
      this.rest.fill(0);
    }
    this.restView.setBigUint64(size - 8, BigInt(this.total) * 8n, littleEndian);
    block(this.state, this.restView, 0);
    const out = new DataView(new ArrayBuffer(this.state.length * 4));
    this.state.forEach((value, i) => out.setInt32(i * 4, value, littleEndian));
    return new Uint8Array(out.buffer, 0, length);
  }
}
