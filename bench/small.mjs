import { spawnSync } from 'node:child_process';
import { createHash, getRandomValues, hash, randomUUID } from 'node:crypto';
import { constants, isUtf8 } from 'node:buffer';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cold, random, warm, weigh } from './lib.mjs';

const engines = (name) => new URL(`../vendor/jellykit/engines/${name}.ts`, import.meta.url);
const base = await import(engines('encoding-base'));
const hashing = await import(engines('encoding-crypto'));
const dev = await import(engines('dev-utilities'));
const entities = await import('entities');
const decodeOnly = await import('entities/decode');
const nano = await import('nanoid');

const hex = (bytes) => Buffer.from(bytes).toString('hex');
const bytes = (...list) => Uint8Array.from(list);
const ascii = (text) => new TextEncoder().encode(text);
const ERROR = Symbol('error');
const outcome = async (run) => {
  try {
    return await run();
  } catch {
    return ERROR;
  }
};
const key = (value) => (value === ERROR ? 'error' : value instanceof Uint8Array ? `bytes ${hex(value)}` : typeof value === 'string' ? JSON.stringify(value) : String(value));

/** Facts of one candidate: for each operation, the cases and what a run gave. */
function tally() {
  const ops = new Map();
  return {
    ops,
    async check(op, label, expected, run) {
      const entry = ops.get(op) ?? { passed: 0, total: 0, failures: [] };
      ops.set(op, entry);
      const got = await outcome(run);
      entry.total++;
      if (key(got) === key(expected)) entry.passed++;
      else entry.failures.push(`${op}, ${label}: expected ${key(expected)}, got ${key(got)}`);
    },
    sum: () => [...ops.values()].reduce((sum, { passed, total }) => ({ passed: sum.passed + passed, total: sum.total + total }), { passed: 0, total: 0 })
  };
}

// --- Cases whose answer comes from a standard, or is built by the test ---

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const refBase64 = (data) => {
  let out = '';
  for (let i = 0; i < data.length; i += 3) {
    const [a, b = 0, c = 0] = [data[i], data[i + 1], data[i + 2]];
    const chunk = [a >> 2, ((a & 3) << 4) | (b >> 4), ((b & 15) << 2) | (c >> 6), c & 63].map((n) => B64[n]);
    out += chunk.slice(0, Math.min(4, 2 + (data.length - i > 1) + (data.length - i > 2))).join('') + '='.repeat(Math.max(0, 3 - (data.length - i)));
  }
  return out;
};
const refHex = (data) => Array.from(data, (b) => '0123456789abcdef'[b >> 4] + '0123456789abcdef'[b & 15]).join('');
const rfc = ['', 'f', 'fo', 'foo', 'foob', 'fooba', 'foobar'];
const rfcBase64 = ['', 'Zg==', 'Zm8=', 'Zm9v', 'Zm9vYg==', 'Zm9vYmE=', 'Zm9vYmFy'];
const md5Vectors = { '': 'd41d8cd98f00b204e9800998ecf8427e', a: '0cc175b9c0f1b6a831c399e269772661', abc: '900150983cd24fb0d6963f7d28e17f72', 'message digest': 'f96b697d7cb7938d525a2f31aaf161d0', abcdefghijklmnopqrstuvwxyz: 'c3fcd3d76192e4007dfb496cca67e13b', ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789: 'd174ab98d277d9f5a5611c2c9f419d9f', [`1234567890`.repeat(8)]: '57edf4a22be3c955ac49da2e2107b67a' };
const shaVectors = { 'SHA-1': ['sha1', 'a9993e364706816aba3e25717850c26c9cd0d89d'], 'SHA-256': ['sha256', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'] };
const nodeName = { 'SHA-1': 'sha1', 'SHA-256': 'sha256', 'SHA-512': 'sha512' };

/** The Unicode standard's table of well-formed UTF-8 (Table 3-7), as a pattern on bytes written as Latin-1 letters. */
const WELL_FORMED_UTF8 = /^(?:[\x00-\x7F]|[\xC2-\xDF][\x80-\xBF]|\xE0[\xA0-\xBF][\x80-\xBF]|[\xE1-\xEC\xEE\xEF][\x80-\xBF]{2}|\xED[\x80-\x9F][\x80-\xBF]|\xF0[\x90-\xBF][\x80-\xBF]{2}|[\xF1-\xF3][\x80-\xBF]{3}|\xF4[\x80-\x8F][\x80-\xBF]{2})*$/;
const refWellFormed = (text) => {
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    if (unit >= 0xdc00 && unit <= 0xdfff) return true;
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = text.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
      i++;
    }
  }
  return false;
};

/** The project's own code: the functions, as the tools call them. */
const hand = {
  base64Encode: ({ data, urlSafe, omitPadding }) => base.encodeBase64Bytes(data, { urlSafe, omitPadding }),
  base64Decode: (text) => base.decodeBase64ToBytes(text),
  hexEncode: (data) => hashing.bytesToHex(data),
  hexDecode: (text) => base.decodeHexToBytes(text),
  utf8Encode: (text) => base.utf8ToBytes(text),
  utf8Decode: (data) => base.bytesToUtf8(data),
  halfSurrogate: (text) => /\p{Surrogate}/u.test(text),
  md5: (data) => hex(hashing.md5Bytes(data)),
  sha: async (algorithm, data) => (await hashing.hashBytes(algorithm, data)).hex,
  uuid: () => dev.generateUuidV4()
};

/** The same operations with what Node has, written as short as a tool would write them. */
const builtin = {
  base64Encode: ({ data, urlSafe, omitPadding }) => {
    let out = Buffer.from(data).toString(urlSafe ? 'base64url' : 'base64');
    if (urlSafe && !omitPadding) out += '='.repeat((4 - (out.length % 4)) % 4);
    return omitPadding ? out.replace(/=+$/, '') : out;
  },
  base64Decode: (text) => new Uint8Array(Buffer.from(text, 'base64')),
  hexEncode: (data) => Buffer.from(data).toString('hex'),
  hexDecode: (text) => new Uint8Array(Buffer.from(text, 'hex')),
  utf8Encode: (text) => {
    if (!text.isWellFormed()) throw new Error('half surrogate');
    return new Uint8Array(Buffer.from(text, 'utf8'));
  },
  utf8Decode: (data) => {
    if (!isUtf8(data)) throw new Error('not UTF-8');
    return Buffer.from(data).toString('utf8');
  },
  halfSurrogate: (text) => !text.isWellFormed(),
  md5: (data) => hash('md5', data),
  sha: (algorithm, data) => hash(nodeName[algorithm], data),
  uuid: () => randomUUID()
};

async function cases(t, impl) {
  const rnd = random(11);
  const randomBytesOf = (n) => Uint8Array.from({ length: n }, () => rnd(256));
  for (const [i, text] of rfc.entries()) {
    await t.check('base64 encode', `RFC 4648 "${text}"`, rfcBase64[i], () => impl.base64Encode({ data: ascii(text) }));
    await t.check('base64 decode', `RFC 4648 "${rfcBase64[i]}"`, ascii(text), () => impl.base64Decode(rfcBase64[i]));
    await t.check('hex encode', `RFC 4648 "${text}"`, refHex(ascii(text)), () => impl.hexEncode(ascii(text)));
  }
  await t.check('base64 encode', 'bytes fb ff fe, url-safe, padded', '-__-', () => impl.base64Encode({ data: bytes(0xfb, 0xff, 0xfe), urlSafe: true }));
  await t.check('base64 encode', 'byte 66, url-safe, no padding', 'Zg', () => impl.base64Encode({ data: bytes(0x66), urlSafe: true, omitPadding: true }));
  await t.check('base64 encode', 'byte 66, url-safe, with padding', 'Zg==', () => impl.base64Encode({ data: bytes(0x66), urlSafe: true }));
  for (let n = 0; n < 40; n++) {
    const data = randomBytesOf(rnd(300));
    await t.check('base64 encode', `random ${data.length} bytes ${hex(data).slice(0, 20)}`, refBase64(data), () => impl.base64Encode({ data }));
    await t.check('hex encode', `random ${data.length} bytes`, refHex(data), () => impl.hexEncode(data));
  }
  const big = randomBytesOf(1 << 20);
  await t.check('base64 encode', '1 MiB of random bytes', refBase64(big), () => impl.base64Encode({ data: big }));
  const decode = [
    ['Zg', bytes(0x66)], ['Zm8', ascii('fo')], ['Zm9vYg', ascii('foob')], ['Zm9v\nYmFy', ascii('foobar')], [' Zm9v YmFy ', ascii('foobar')], ['-_8=', bytes(0xfb, 0xff)], ['-_8', bytes(0xfb, 0xff)], ['+/8=', bytes(0xfb, 0xff)],
    ['Z', ERROR], ['Zm9vY', ERROR], ['Zg=', ERROR], ['Z===', ERROR], ['Zg===', ERROR], ['Zm9v!', ERROR], ['Zm9v€', ERROR], ['=Zg', ERROR], ['Zg==Zg==', ERROR], ['Zm=v', ERROR], ['*', ERROR], ['Zm9v\u0000', ERROR]
  ];
  for (const [text, expected] of decode) await t.check('base64 decode', JSON.stringify(text), expected, () => impl.base64Decode(text));
  const hexDecode = [['666f6f', ascii('foo')], ['66 6f 6f', ascii('foo')], ['66:6F:6f', ascii('foo')], ['0x66 0x6f', ascii('fo')], ['\\x66\\x6f', ascii('fo')], ['', bytes()], ['abc', ERROR], ['zz', ERROR], ['6g', ERROR], ['66 6', ERROR], ['0x6', ERROR], ['66 zz 6f', ERROR]];
  for (const [text, expected] of hexDecode) await t.check('hex decode', JSON.stringify(text), expected, () => impl.hexDecode(text));
  const utf8 = [['é', bytes(0xc3, 0xa9)], ['€', bytes(0xe2, 0x82, 0xac)], ['😀', bytes(0xf0, 0x9f, 0x98, 0x80)], ['', bytes()], ['a\u0000b', bytes(0x61, 0, 0x62)], ['\ufffe', bytes(0xef, 0xbf, 0xbe)], ['\ud800', ERROR], ['\udc00', ERROR], ['a\ud83d', ERROR], ['\ude00\ud83d', ERROR], ['\ud83d x \ude00', ERROR]];
  for (const [text, expected] of utf8) await t.check('UTF-8 encode', JSON.stringify(text), expected, () => impl.utf8Encode(text));
  const decodeUtf8 = [[bytes(0xc3, 0xa9), 'é'], [bytes(0xf0, 0x9f, 0x98, 0x80), '😀'], [bytes(), ''], [bytes(0xef, 0xbb, 0xbf, 0x61), '\ufeffa'], [bytes(0xc0, 0x80), ERROR], [bytes(0xed, 0xa0, 0x80), ERROR], [bytes(0xf4, 0x90, 0x80, 0x80), ERROR], [bytes(0xe2, 0x82), ERROR], [bytes(0x80), ERROR], [bytes(0xff), ERROR], [bytes(0xf0, 0x9f, 0x98), ERROR]];
  for (const [data, expected] of decodeUtf8) await t.check('UTF-8 decode', hex(data), expected, () => impl.utf8Decode(data));
  for (let n = 0; n < 3000; n++) {
    const data = Uint8Array.from({ length: 1 + rnd(5) }, () => (rnd(3) ? 0x80 + rnd(0x80) : rnd(0x100)));
    await t.check('UTF-8 decode', `random ${hex(data)}`, WELL_FORMED_UTF8.test(Buffer.from(data).toString('latin1')) ? new TextDecoder().decode(data) : ERROR, () => impl.utf8Decode(data));
  }
  const strings = [...Array.from({ length: 2048 }, (_, i) => String.fromCharCode(0xd800 + i)), ...Array.from({ length: 3000 }, () => String.fromCharCode(0xd800 + rnd(2048), 0xd800 + rnd(2048))), ...Array.from({ length: 3000 }, () => Array.from({ length: rnd(6) }, () => String.fromCharCode(rnd(3) ? 0xd800 + rnd(2048) : 32 + rnd(90))).join(''))];
  for (const text of strings) await t.check('half surrogate test', JSON.stringify(text), refWellFormed(text), () => impl.halfSurrogate(text));
  for (const [text, expected] of Object.entries(md5Vectors)) await t.check('MD5', `RFC 1321 "${text.slice(0, 20)}"`, expected, () => impl.md5(ascii(text)));
  for (let n = 0; n < 150; n++) {
    const data = randomBytesOf(n * 7);
    await t.check('MD5', `random ${data.length} bytes`, createHash('md5').update(data).digest('hex'), () => impl.md5(data));
  }
  for (const [name, [node, expected]] of Object.entries(shaVectors)) await t.check('SHA', `${name} "abc"`, expected, () => impl.sha(name, ascii('abc')));
  for (const [name, node] of Object.entries(nodeName)) for (const n of [0, 1, 55, 56, 64, 1000]) {
    const data = randomBytesOf(n);
    await t.check('SHA', `${name} random ${n} bytes`, createHash(node).update(data).digest('hex'), () => impl.sha(name, data));
  }
  const ids = Array.from({ length: 20000 }, () => impl.uuid());
  const free = ids.flatMap((id) => [...id.replace(/-/g, '')].filter((_, i) => i !== 12 && i !== 16));
  const counts = (items, symbols) => symbols.map((s) => items.filter((x) => x === s).length);
  await t.check('UUID v4', '20,000 ids match the v4 pattern', true, () => ids.every((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)));
  await t.check('UUID v4', 'no repeated id', 20000, () => new Set(ids).size);
  await t.check('UUID v4', 'hex digits uniform', true, () => chiP(chiSquare(counts(free, [...'0123456789abcdef']))) > ALPHA);
  await t.check('UUID v4', 'variant letter uniform', true, () => chiP(chiSquare(counts(ids.map((id) => id[19]), [...'89ab']))) > ALPHA);
}

// --- Chi-square test of a count of each symbol, for the distribution of identifiers ---

const ALPHA = 1e-5;
const chiSquare = (counts) => {
  const expected = counts.reduce((a, b) => a + b, 0) / counts.length;
  return { value: counts.reduce((sum, c) => sum + (c - expected) ** 2 / expected, 0), df: counts.length - 1 };
};
/** Chance of a value this large or larger, with the regularised upper incomplete gamma function. */
function chiP({ value, df }) {
  const [a, x] = [df / 2, value / 2];
  const logGamma = (z) => {
    const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    let y = z, sum = 1.000000000190015;
    const t = z + 5.5 - (z + 0.5) * Math.log(z + 5.5);
    for (const k of c) sum += k / ++y;
    return -t + Math.log((2.5066282746310005 * sum) / z);
  };
  if (x <= 0) return 1;
  if (x < a + 1) {
    let [term, total, n] = [1 / a, 1 / a, a];
    while (Math.abs(term) > Math.abs(total) * 1e-14) total += (term *= x / ++n);
    return 1 - total * Math.exp(-x + a * Math.log(x) - logGamma(a));
  }
  let [b, c, d] = [x + 1 - a, 1e300, 1 / (x + 1 - a)];
  let h = d;
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    c = b + an / c;
    d = 1 / d;
    h *= d * c;
    if (Math.abs(d * c - 1) < 1e-14) break;
  }
  return Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
}

// --- Identifiers: nanoid against a loop of our own ---

const SYMBOLS = Array.from({ length: 100 }, (_, i) => String.fromCharCode(i < 95 ? 32 + i : 0xc0 + i));
/** Draws bytes and keeps only those below the largest multiple of the alphabet size, so that no letter is more likely. */
const ownGenerator = (alphabet, size) => {
  const n = alphabet.length;
  if (!(n >= 2 && n <= 256)) throw new RangeError('The alphabet needs 2 to 256 letters');
  const limit = 256 - (256 % n);
  return () => {
    let id = '';
    while (id.length < size) {
      const draw = getRandomValues(new Uint8Array(Math.ceil(((size - id.length) * 256) / limit) + 8));
      for (let i = 0; i < draw.length && id.length < size; i++) if (draw[i] < limit) id += alphabet[draw[i] % n];
    }
    return id;
  };
};
const biasedGenerator = (alphabet, size) => () => Array.from(getRandomValues(new Uint8Array(size)), (b) => alphabet[b % alphabet.length]).join('');

function distribution(generator, alphabet) {
  const [size, ids] = [128, Math.ceil((2000 * alphabet.length) / 128)];
  const made = generator(alphabet, size);
  const seen = new Map();
  let valid = true;
  for (let i = 0; i < ids; i++) {
    const id = made();
    valid &&= id.length === size;
    for (const letter of id) seen.set(letter, (seen.get(letter) ?? 0) + 1);
  }
  valid &&= [...seen.keys()].every((letter) => alphabet.includes(letter));
  const p = chiP(chiSquare([...alphabet].map((letter) => seen.get(letter) ?? 0)));
  return { valid, p };
}

async function identifiers(t, generator) {
  for (let n = 2; n <= 100; n++) {
    const { valid, p } = distribution(generator, SYMBOLS.slice(0, n).join(''));
    await t.check('letters uniform and in the alphabet', `${n} letters (chance ${p.toExponential(1)}${valid ? '' : ', wrong length or letter'})`, true, () => valid && p > ALPHA);
  }
}

const nanoidGenerator = (alphabet, size) => nano.customAlphabet(alphabet, size);

// --- Entities ---

const spec = [
  ['&amp;', '&'], ['&lt;&gt;&quot;&apos;', '<>"\''], ['&copy; 2026', '© 2026'], ['&#65;&#x41;&#X41;', 'AAA'], ['&euro;', '€'], ['&#128;', '€'], ['&#x80;', '€'], ['&#x9F;', 'Ÿ'], ['&#x1F600;', '😀'], ['&#128512;', '😀'], ['&#1;', '\u0001'],
  ['&#0;', '&#0;'], ['&#xD800;', '&#xD800;'], ['&#x110000;', '&#x110000;'], ['&#99999999999999999999;', '&#99999999999999999999;'], ['&notit;', '&notit;'], ['&not;', '¬'], ['&copy', '&copy'], ['&amp;amp;', '&amp;'], ['&AMP;', '&'], ['&nbsp;', '\u00a0'],
  ['&hellip;', '…'], ['&Aacute;', 'Á'], ['&ThickSpace;', '\u205f\u200a'], ['&fjlig;', 'fj'], ['&NotEqualTilde;', '\u2242\u0338'], ['&bogus;', '&bogus;'], ['&;', '&;'], ['&#;', '&#;'], ['& amp;', '& amp;'], ['&#x;', '&#x;'], ['&__proto__;', '&__proto__;'],
  ['&constructor;', '&constructor;'], ['&#65', '&#65'], ['AT&T', 'AT&T'], ['&lt;script&gt;', '<script>']
];
const windows1252 = new TextDecoder('windows-1252');
/** Own test of what inspect-unicode asks: is the number a character that HTML keeps as it is? From the HTML standard: not 0, not a surrogate, not above 10FFFF, not one of the numbers 80 to 9F that HTML turns into another character. */
const isKeptByHtml = (cp) => cp !== 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff) && !(cp >= 0x80 && cp <= 0x9f && (cp === 0x80 || (cp >= 0x82 && cp <= 0x8c) || cp === 0x8e || (cp >= 0x91 && cp <= 0x9c) || cp === 0x9e || cp === 0x9f));
const decodeWith = (strict) => (input) =>
  input.replace(/&(?:#(?:[xX]([0-9a-fA-F]+)|([0-9]+))|[a-zA-Z][a-zA-Z0-9]+);/g, (full, hexa, dec) => {
    if (hexa ?? dec) {
      const cp = hexa ? parseInt(hexa, 16) : parseInt(dec, 10);
      if (cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return full;
    }
    return strict(full);
  });

async function entityChecks(t, decode, isKept) {
  for (const [input, expected] of spec) await t.check('decode references', JSON.stringify(input), expected, () => decode(input));
  const wrong = [];
  for (let cp = 0; cp <= 0x10ffff; cp++) {
    const expected = cp >= 0x80 && cp <= 0x9f ? windows1252.decode(Uint8Array.of(cp)).codePointAt(0) === cp : cp !== 0 && !(cp >= 0xd800 && cp <= 0xdfff);
    if (isKept(cp) !== expected) wrong.push(cp);
  }
  await t.check('kept code points', `all 1,114,112 code points${wrong.length ? `, different for U+${wrong[0].toString(16).toUpperCase()} and ${wrong.length - 1} more` : ''}`, 0, () => wrong.length);
}

// --- The file ---

const scan = (directory) => {
  const files = readdirSync(directory, { recursive: true, withFileTypes: true }).filter((file) => file.isFile() && /\.(js|mjs|cjs)$/.test(file.name));
  const found = files.filter((file) => /\bnew Function\b|\beval\s*\(|\bFunction\s*\(/.test(readFileSync(`${file.parentPath}/${file.name}`, 'utf8')));
  return `${files.length} files of ${directory.replace(/.*node_modules[\\/]/, '')}: ${found.length} with new Function or eval`;
};
const installed = (name, seen = new Set()) => {
  if (seen.has(name)) return seen;
  seen.add(name);
  for (const dep of Object.keys(JSON.parse(readFileSync(new URL(`../node_modules/${name}/package.json`, import.meta.url))).dependencies ?? {})) installed(dep, seen);
  return seen;
};
const root = (name) => fileURLToPath(new URL(`../node_modules/${name}/`, import.meta.url));

/** A hostile input in a new process, with a limit of time. */
function hostile(code, seconds = 15) {
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: import.meta.dirname, encoding: 'utf8', timeout: seconds * 1000 });
  if (run.error?.code === 'ETIMEDOUT') return `no answer in ${seconds} s`;
  return run.status === 0 ? run.stdout.trim().slice(0, 100) : `crash: ${run.stderr.split('\n').find((line) => /Error/.test(line))?.slice(0, 100) ?? run.status}`;
}
const loadProject = (name) => `const m = await import(${JSON.stringify(engines(name).href)});`;

const summary = (t, others = []) => {
  const lines = [...t.ops].map(([op, { passed, total }]) => `${op} ${passed}/${total}`);
  return `per operation: ${lines.join(', ')}`;
};
const failures = (t, limit) => [...t.ops.values()].filter(({ failures }) => failures.length).slice(0, limit).map(({ failures, total, passed }) => `${failures[0]} (${total - passed} failures in all)`);

export default async function ({ quick, times }) {
  const tallies = {};
  for (const [name, run] of Object.entries({
    entities: (t) => entityChecks(t, base.decodeHtmlEntities, (cp) => decodeOnly.replaceCodePoint(cp) === cp),
    ownCheck: (t) => entityChecks(t, decodeWith(decodeOnly.decodeHTMLStrict), isKeptByHtml),
    nanoid: (t) => identifiers(t, nanoidGenerator),
    own: (t) => identifiers(t, ownGenerator),
    hand: (t) => cases(t, hand),
    builtin: (t) => cases(t, builtin)
  })) {
    tallies[name] = tally();
    await run(tallies[name]);
  }

  // Where the two hand-written copies of base64 disagree
  const [bytesA, bytesB] = [hand.base64Decode, hashing.base64ToBytes];
  const copies = [];
  for (const text of ['Zg', '-_8=', 'Zm9v\nYmFy', 'Zg==', 'Zm9v!', 'Z']) {
    const [a, b] = await Promise.all([outcome(() => bytesA(text)), outcome(() => bytesB(text))]);
    if (key(a) !== key(b)) copies.push(`${JSON.stringify(text)}: encoding-base ${key(a)}, encoding-crypto ${key(b)}`);
  }

  const raw = [
    `TextEncoder on "\\ud800": ${key(new TextEncoder().encode('\ud800'))}; hash('md5', "\\ud800"): ${hash('md5', '\ud800')} (project: error)`,
    `Buffer.from(bytes c0 80).toString(): ${JSON.stringify(Buffer.from([0xc0, 0x80]).toString())} (project: error)`,
    `Buffer.from("Zm9v!", "base64"): ${key(new Uint8Array(Buffer.from('Zm9v!', 'base64')))}; Buffer.from("abc", "hex"): ${key(new Uint8Array(Buffer.from('abc', 'hex')))}; Buffer.from("66 6f", "hex"): ${key(new Uint8Array(Buffer.from('66 6f', 'hex')))}`,
    `Node ${process.version}: Uint8Array.prototype.toBase64 ${typeof Uint8Array.prototype.toBase64}, toHex ${typeof Uint8Array.prototype.toHex}, Uint8Array.fromBase64 ${typeof Uint8Array.fromBase64}, fromHex ${typeof Uint8Array.fromHex}`
  ];
  const replaceable = (t) => [...t.ops].filter(([, { passed, total }]) => passed === total).map(([op]) => op);
  const stuck = (t) => [...t.ops].filter(([, { passed, total }]) => passed !== total).map(([op]) => op);

  const sameDecode = '&lt;b&gt;&amp;&#x41;&copy;'.repeat(5000);
  const pollution = ['&__proto__;', '&constructor;', '&hasOwnProperty;', '&toString;'].map((text) => entities.decodeHTMLStrict(text)).join('|');
  const nanoidEdge = (generate) => [0, -1, 2.5, NaN, '5'].map((size) => `${String(size)} -> ${(() => { try { return JSON.stringify(generate(size)).slice(0, 12); } catch (e) { return e.constructor.name; } })()}`).join(', ');

  const candidates = [
    {
      name: 'entities 9.0.0: decodeHTML, decodeHTMLStrict, replaceCodePoint (current)',
      tally: tallies.entities,
      imports: "import { decodeHTML, decodeHTMLStrict } from 'entities';\nimport { replaceCodePoint } from 'entities/decode'",
      use: "globalThis.out = [decodeHTMLStrict('&lt;b&gt;&amp;'), decodeHTML('&copy'), replaceCodePoint(0x80)]",
      dynamic: "const { decodeHTML, decodeHTMLStrict } = await import('entities'); const { replaceCodePoint } = await import('entities/decode'); globalThis.out = [decodeHTMLStrict('&lt;b&gt;&amp;'), decodeHTML('&copy'), replaceCodePoint(0x80)]",
      warm: { 'one short text': () => base.decodeHtmlEntities('&lt;b&gt;&amp;'), 'text of 120,000 characters with 20,000 references': () => base.decodeHtmlEntities(sameDecode), '10,000 code points checked': () => { for (let cp = 0; cp < 10000; cp++) decodeOnly.replaceCodePoint(cp); } },
      differences: [
        'decode is entities decodeHTMLStrict behind the project regex (encoding-base.ts:586), which keeps the references that have no ";" or no valid character; no Node built-in decodes HTML',
        ...failures(tallies.entities, 3)
      ],
      security: [
        scan(root('entities')),
        `packages installed: ${installed('entities').size}`,
        `names of Object.prototype as references ("&__proto__;", "&constructor;", "&hasOwnProperty;", "&toString;"): ${JSON.stringify(pollution)}`,
        `"&" + 5,000,000 letters: ${hostile(`${loadProject('encoding-base')} console.log(m.decodeHtmlEntities('&' + 'a'.repeat(5e6)).length)`)}`,
        `"&#" + 5,000,000 digits + ";": ${hostile(`${loadProject('encoding-base')} console.log(m.decodeHtmlEntities('&#' + '9'.repeat(5e6) + ';').length)`)}`,
        `"&amp;" x 2,000,000: ${hostile(`${loadProject('encoding-base')} console.log(m.decodeHtmlEntities('&amp;'.repeat(2e6)).length)`)}`
      ]
    },
    {
      name: 'entities/decode with an own check for inspect-unicode (replaces replaceCodePoint)',
      tally: tallies.ownCheck,
      imports: "import { decodeHTML, decodeHTMLStrict } from 'entities/decode'",
      use: `const kept = ${isKeptByHtml};\nglobalThis.out = [decodeHTMLStrict('&lt;b&gt;&amp;'), decodeHTML('&copy'), kept(0x80)]`,
      dynamic: `const { decodeHTML, decodeHTMLStrict } = await import('entities/decode'); const kept = ${isKeptByHtml}; globalThis.out = [decodeHTMLStrict('&lt;b&gt;&amp;'), decodeHTML('&copy'), kept(0x80)]`,
      warm: { 'one short text': () => decodeWith(decodeOnly.decodeHTMLStrict)('&lt;b&gt;&amp;'), 'text of 120,000 characters with 20,000 references': () => decodeWith(decodeOnly.decodeHTMLStrict)(sameDecode), '10,000 code points checked': () => { for (let cp = 0; cp < 10000; cp++) isKeptByHtml(cp); } },
      differences: [
        `the 27 numbers 80 to 9F that HTML changes are written in the check (${[0x80, 0x81, 0x9f].map((cp) => `U+${cp.toString(16)}: ${isKeptByHtml(cp)}`).join(', ')}); compared with windows-1252 of the Encoding Standard and with replaceCodePoint on all code points`,
        `own check and replaceCodePoint disagree for ${Array.from({ length: 0x110000 }, (_, cp) => cp).filter((cp) => isKeptByHtml(cp) !== (decodeOnly.replaceCodePoint(cp) === cp)).length} code points`,
        ...failures(tallies.ownCheck, 3)
      ],
      security: [`same decoders from the same package (${installed('entities').size} package); the check is a few comparisons, with no regex and no loop`]
    },
    {
      name: 'nanoid 5.1.16: customAlphabet, nanoid (current)',
      tally: tallies.nanoid,
      imports: "import { customAlphabet, nanoid } from 'nanoid'",
      use: "globalThis.out = [nanoid(21), customAlphabet('0123456789abcdef', 21)()]",
      dynamic: "const { customAlphabet, nanoid } = await import('nanoid'); globalThis.out = [nanoid(21), customAlphabet('0123456789abcdef', 21)()]",
      warm: nanoidWarm(nano.customAlphabet, nano.nanoid),
      differences: [
        `edge sizes (size -> result): ${nanoidEdge((size) => nano.customAlphabet('abc', 5)(size))}`,
        `nanoid(size): ${[0, -1, 2.5, 2 ** 31].map((size) => `${size} -> ${(() => { try { return JSON.stringify(nano.nanoid(size)).slice(0, 12); } catch (e) { return `${e.constructor.name} ${e.message}`; } })()}`).join(', ')}`,
        `positive control, a generator that does byte % n: flagged for ${controlFlags()}`,
        ...failures(tallies.nanoid, 2)
      ],
      security: [
        scan(root('nanoid')),
        `packages installed: ${installed('nanoid').size}`,
        `randomness: node:crypto webcrypto getRandomValues, in a pool (nanoid/index.js:2, :8-:24)`,
        `alphabet of 257 letters: ${hostile("const { customAlphabet } = await import('nanoid'); console.log(customAlphabet('ab'.repeat(1) + Array.from({ length: 255 }, (_, i) => String.fromCharCode(0x100 + i)).join(''), 5)())", 5)}`,
        `empty alphabet: ${hostile("const { customAlphabet } = await import('nanoid'); console.log(JSON.stringify(customAlphabet('', 5)()))", 5)}`,
        `alphabet "__proto__": ${hostile("const { customAlphabet } = await import('nanoid'); console.log(customAlphabet('__proto__', 5)().length)", 5)}`
      ]
    },
    {
      name: 'own rejection-sampling loop on crypto.getRandomValues',
      tally: tallies.own,
      imports: "import { getRandomValues } from 'node:crypto'",
      use: `const own = ${ownGenerator};\nglobalThis.out = [own('0123456789abcdef', 21)(), own('_-0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', 21)()]`,
      dynamic: `const { getRandomValues } = await import('node:crypto'); const own = ${ownGenerator}; globalThis.out = [own('0123456789abcdef', 21)(), own('_-0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', 21)()]`,
      warm: nanoidWarm(ownGenerator, (size) => ownGenerator(URL_ALPHABET, size)()),
      differences: [
        `edge sizes (size -> result): ${nanoidEdge((size) => ownGenerator('abc', size)())}`,
        `alphabet of 1 letter or 257 letters: ${['a', 'ab'.repeat(1) + Array.from({ length: 255 }, (_, i) => String.fromCharCode(0x100 + i)).join('')].map((alphabet) => { try { ownGenerator(alphabet, 5); return 'accepted'; } catch (e) { return e.constructor.name; } }).join(' / ')}`,
        'draws one batch of bytes at a time and keeps those below 256 - 256 % n; for n = 2, 4, 8, 16, 32, 64, 128, 256 nothing is dropped',
        ...failures(tallies.own, 2)
      ],
      security: ['node built-in only, 0 packages', 'rejects an alphabet of fewer than 2 or more than 256 letters with a RangeError (nanoid loops without end above 256, see nanoid candidate)', 'the number of draws is bounded by the length asked for; no pool is kept between calls']
    },
    {
      name: 'hand-written base64, hex, UTF-8, MD5 and UUID of the project (encoding-base.ts, encoding-crypto.ts, dev-utilities.ts)',
      tally: tallies.hand,
      imports: "import { encodeBase64Bytes, decodeBase64ToBytes, encodeHexBytes, decodeHexToBytes, utf8ToBytes, bytesToUtf8 } from '../vendor/jellykit/engines/encoding-base.ts';\nimport { md5Bytes, bytesToHex } from '../vendor/jellykit/engines/encoding-crypto.ts'",
      use: "globalThis.out = [encodeBase64Bytes(utf8ToBytes('héllo')), decodeBase64ToBytes('aMOpbGxv'), encodeHexBytes(utf8ToBytes('héllo')), decodeHexToBytes('68 c3'), bytesToUtf8(utf8ToBytes('é')), bytesToHex(md5Bytes(utf8ToBytes('abc')))]",
      dynamic: "const b = await import('../vendor/jellykit/engines/encoding-base.ts'); const c = await import('../vendor/jellykit/engines/encoding-crypto.ts'); globalThis.out = [b.encodeBase64Bytes(b.utf8ToBytes('héllo')), b.decodeBase64ToBytes('aMOpbGxv'), b.decodeHexToBytes('68 c3'), b.bytesToUtf8(b.utf8ToBytes('é')), c.bytesToHex(c.md5Bytes(b.utf8ToBytes('abc')))]",
      warm: handWarm(hand),
      differences: [
        copies.length ? `two copies of base64 decode disagree: ${copies.slice(0, 3).join('; ')}` : 'the two copies of base64 decode (encoding-base.ts:85, encoding-crypto.ts:116) agree on the 6 probes',
        'the cold line loads the whole engine files, which also load entities (encoding-base.ts:1)',
        ...failures(tallies.hand, 7)
      ],
      security: [
        `Uint8Array and String.fromCharCode in chunks of 32768 (encoding-base.ts:64-69): no spread of a whole array`,
        `decodeBase64ToBytes on 10,000,000 spaces: ${hostile(`${loadProject('encoding-base')} try { console.log(m.decodeBase64ToBytes(' '.repeat(1e7)).length) } catch (e) { console.log('error: ' + e.message.slice(0, 50)) }`)}`,
        `decodeBase64ToBytes on 20,000,000 letters "A": ${hostile(`${loadProject('encoding-base')} try { console.log(m.decodeBase64ToBytes('A'.repeat(2e7)).length) } catch (e) { console.log('error: ' + e.message.slice(0, 50)) }`)}`,
        `decodeHexToBytes on 5,000,000 "0x": ${hostile(`${loadProject('encoding-base')} try { console.log(m.decodeHexToBytes('0x'.repeat(5e6)).length) } catch (e) { console.log('error: ' + e.message.slice(0, 50)) }`)}`,
        `md5Bytes on 50 MB: ${hostile(`${loadProject('encoding-crypto')} console.log(m.md5Bytes(new Uint8Array(5e7)).length)`, 30)}`,
        'packages installed: 0 (the engines import entities for HTML only)'
      ]
    },
    {
      name: 'Node built-ins: Buffer, isWellFormed, buffer.isUtf8, crypto.hash, crypto.randomUUID',
      tally: tallies.builtin,
      imports: "import { constants, isUtf8 } from 'node:buffer';\nimport { hash, randomUUID } from 'node:crypto'",
      use: "globalThis.out = [Buffer.from('héllo').toString('base64'), Buffer.from('aMOpbGxv', 'base64'), 'é'.isWellFormed(), isUtf8(Buffer.from('é')), hash('md5', 'abc'), randomUUID()]",
      dynamic: "const { isUtf8 } = await import('node:buffer'); const { hash, randomUUID } = await import('node:crypto'); globalThis.out = [Buffer.from('héllo').toString('base64'), Buffer.from('aMOpbGxv', 'base64'), 'é'.isWellFormed(), isUtf8(Buffer.from('é')), hash('md5', 'abc'), randomUUID()]",
      warm: handWarm(builtin),
      differences: [`replaceable with the same result on every case: ${replaceable(tallies.builtin).join(', ')}`, `not replaceable as written (cases differ): ${stuck(tallies.builtin).join(', ')}`, ...failures(tallies.builtin, 4), ...raw.slice(0, 3)],
      security: [
        `MAX_LENGTH ${constants.MAX_LENGTH}, MAX_STRING_LENGTH ${constants.MAX_STRING_LENGTH} (buffer.constants)`,
        `Buffer.from(text, "base64") on 20,000,000 letters: ${hostile("console.log(Buffer.from('A'.repeat(2e7), 'base64').length)")}`,
        `crypto.hash("md5") on 50 MB: ${hostile("const { hash } = await import('node:crypto'); console.log(hash('md5', new Uint8Array(5e7)).length)", 30)}`,
        '0 packages installed: part of Node',
        raw[3]
      ]
    }
  ];

  const out = [];
  for (const candidate of candidates) {
    out.push({
      name: candidate.name,
      ...(quick ? {} : { weight: await weigh(`${candidate.imports};\n${candidate.use}`), cold: cold(candidate.dynamic, times), warm: await timings(candidate.warm, times) }),
      correct: candidate.tally.sum(),
      differences: [summary(candidate.tally), ...candidate.differences].slice(0, 10),
      security: candidate.security
    });
  }
  return {
    title: 'Small libraries and hand-written code against Node built-ins',
    job: `entities: decodeHTMLStrict and decodeHTML for the html-entities decoder (vendor/jellykit/engines/encoding-base.ts:1, :586-:593, :1175) and replaceCodePoint to tell if a code point has an HTML reference (:2, :1004). nanoid: nanoid(size) and customAlphabet(alphabet, size) for the nanoid tool (dev-utilities.ts:8, :1202, :1218). Hand-written: base64 (encoding-base.ts:64, :85; encoding-crypto.ts:106, :116), hex (encoding-base.ts:212, :230; encoding-crypto.ts:98), UTF-8 and half-surrogate guard (encoding-base.ts:7, :12, :16; encoding-crypto.ts:83, :90), MD5 (encoding-crypto.ts:31), UUID v4 (dev-utilities.ts:1249). Expected answers: RFC 4648 and RFC 1321 vectors, the Unicode table of well-formed UTF-8, the Encoding Standard (windows-1252) for the code points 80 to 9F, a bit-by-bit encoder written in the test, OpenSSL for hashes, and a chi-square test (chance below ${ALPHA} fails) for the letters of identifiers.`,
    candidates: out
  };
}

const URL_ALPHABET = '_-0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

function controlFlags() {
  const missed = [];
  for (let n = 2; n <= 100; n++) if (chiP(chiSquare(counts(biasedGenerator, SYMBOLS.slice(0, n).join('')))) > ALPHA) missed.push(n);
  return `${99 - missed.length} of the 99 alphabets by the same test (the test cannot see it for ${missed.length}: ${missed.join(' ')})`;
}
function counts(generator, alphabet) {
  const seen = new Map();
  const made = generator(alphabet, 128);
  for (let i = 0; i < Math.ceil((2000 * alphabet.length) / 128); i++) for (const letter of made()) seen.set(letter, (seen.get(letter) ?? 0) + 1);
  return [...alphabet].map((letter) => seen.get(letter) ?? 0);
}

function nanoidWarm(custom, plain) {
  const hex16 = '0123456789abcdef';
  const letters = SYMBOLS.slice(0, 62).join('');
  return {
    'one id of 21 (url-safe)': () => plain(21),
    '100 ids of 21 with 16 letters': () => { const make = custom(hex16, 21); for (let i = 0; i < 100; i++) make(); },
    '500 ids of 128 with 62 letters': () => { const make = custom(letters, 128); for (let i = 0; i < 500; i++) make(); }
  };
}

function handWarm(impl) {
  const rnd = random(5);
  const data = Uint8Array.from({ length: 100_000 }, () => rnd(256));
  const small = ascii('héllo wörld');
  return {
    'small text through base64, hex and UTF-8': () => { impl.base64Decode(impl.base64Encode({ data: small })); impl.hexDecode(impl.hexEncode(small)); impl.utf8Decode(impl.utf8Encode('héllo')); },
    '100 KB through base64 and hex': () => { impl.base64Decode(impl.base64Encode({ data })); impl.hexDecode(impl.hexEncode(data)); },
    '100 KB through MD5': () => impl.md5(data),
    '1,000 UUID v4': () => { for (let i = 0; i < 1000; i++) impl.uuid(); }
  };
}

async function timings(cases, times) {
  const out = {};
  for (const [name, run] of Object.entries(cases)) out[name] = await warm(run, times);
  return out;
}
