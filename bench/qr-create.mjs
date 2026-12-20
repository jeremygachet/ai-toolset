import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { cold, random, warm, weigh } from './lib.mjs';

const LEVELS = ['L', 'M', 'Q', 'H'];
const QR_LEVEL = { L: 'low', M: 'medium', Q: 'quartile', H: 'high' };
/** Table 7 of the standard (version 40): the most that any conforming encoder must take, by kind of text. */
const CAPACITY = { numeric: { L: 7089, M: 5596, Q: 3993, H: 3057 }, alphanumeric: { L: 4296, M: 3391, Q: 2420, H: 1852 }, byte: { L: 2953, M: 2331, Q: 1663, H: 1273 } };

const kindOf = (text) => (/^[0-9]*$/.test(text) ? 'numeric' : /^[0-9A-Z $%*+\-./:]*$/.test(text) ? 'alphanumeric' : 'byte');
const fits = (text, level) => text.length > 0 && (kindOf(text) === 'byte' ? new TextEncoder().encode(text).length : text.length) <= CAPACITY[kindOf(text)][level];

function makeTexts() {
  const rnd = random(20260101);
  const from = (chars, n) => Array.from({ length: n }, () => chars[rnd(chars.length)]).join('');
  const [DIGITS, UPPER, LOWER, ALNUM] = ['0123456789', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:'];
  const ACCENTS = 'àâäçéèêëîïôöùûüÿœæÉÈÀÇ€';
  const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
  const word = () => from(LOWER, 2 + rnd(9));
  const link = () => `https://${word()}.${['com', 'fr', 'org', 'io'][rnd(4)]}/${word()}/${word()}${rnd(2) ? `?id=${from(DIGITS, 1 + rnd(12))}&ref=${word()}` : ''}${rnd(4) ? '' : `#${from(UPPER + LOWER, 8)}`}`;
  const part = () => [() => from(DIGITS, 6 + rnd(50)), () => from(UPPER, 3 + rnd(20)), () => from(LOWER, 3 + rnd(15)), () => `${from(UPPER, 3)}-${from(DIGITS, 12 + rnd(30))}`, () => from(ALNUM, 5 + rnd(30))][rnd(5)]();
  const kinds = {
    digits: (i) => from(DIGITS, i < 20 ? 1000 + rnd(6000) : 1 + rnd(i < 150 ? 30 : 300)),
    upper: (i) => from(ALNUM, i < 10 ? 1500 + rnd(2500) : 1 + rnd(200)),
    links: () => link(),
    accents: (i) => Array.from({ length: 1 + rnd(i < 20 ? 100 : 12) }, () => from(LOWER + ACCENTS, 2 + rnd(9))).join(' ') + (i % 30 === 0 ? ' 日本語 😀' : ''),
    mixed: () => Array.from({ length: 2 + rnd(4) }, part).join(''),
    long: () => from(ASCII, 600 + rnd(2300))
  };
  const counts = { digits: 300, upper: 300, links: 300, accents: 300, mixed: 700, long: 100 };
  return Object.entries(counts).flatMap(([kind, n]) => Array.from({ length: n }, (_, i) => ({ kind, text: kinds[kind](i) })));
}

const texts = makeTexts();
const show = (text) => (text.length > 70 ? `${JSON.stringify(text.slice(0, 70))}...(${text.length} chars)` : JSON.stringify(text));

const candidates = [
  {
    name: 'qrcode 1.5.4 lib/core/qrcode.js (current)',
    pkg: 'qrcode',
    entry: "import q from 'qrcode/lib/core/qrcode.js'",
    load: async () => (await import('qrcode/lib/core/qrcode.js')).default,
    make: (lib, text, level, { version, mask } = {}) => {
      const { version: v, modules, maskPattern } = lib.create(text, { errorCorrectionLevel: level, version, maskPattern: mask });
      return { version: v, mask: maskPattern, bit: (x, y) => modules.data[y * modules.size + x] === 1, size: modules.size };
    },
    use: "globalThis.out = q.create('https://example.com', { errorCorrectionLevel: 'M' })",
    dynamic: "const q = (await import('qrcode/lib/core/qrcode.js')).default; globalThis.out = q.create('https://example.com', { errorCorrectionLevel: 'M' })",
    reader: 'qr decode'
  },
  {
    name: 'qr 0.7.2 encodeQR (also vendor/paulmillr-qr)',
    pkg: 'qr',
    entry: "import { encodeQR } from 'qr'",
    load: async () => (await import('qr')).encodeQR,
    make: (encodeQR, text, level, { version, mask } = {}) => {
      const grid = encodeQR(text, 'raw', { ecc: QR_LEVEL[level], version, mask, border: 1 });
      const size = grid.length - 2;
      return { version: (size - 17) / 4, mask: undefined, bit: (x, y) => grid[y + 1][x + 1], size };
    },
    use: "globalThis.out = encodeQR('https://example.com', 'raw', { ecc: 'medium', border: 1 })",
    dynamic: "const { encodeQR } = await import('qr'); globalThis.out = encodeQR('https://example.com', 'raw', { ecc: 'medium', border: 1 })",
    reader: 'jsqr'
  },
  {
    name: 'uqr 0.1.3 encode',
    pkg: 'uqr',
    entry: "import { encode } from 'uqr'",
    load: async () => (await import('uqr')).encode,
    make: (encode, text, level, { version, mask } = {}) => {
      const r = encode(text, { ecc: level, border: 0, ...(version && { minVersion: version, maxVersion: version }), ...(mask !== undefined && { maskPattern: mask }) });
      return { version: r.version, mask: r.maskPattern, bit: (x, y) => r.data[y][x], size: r.size };
    },
    use: "globalThis.out = encode('https://example.com', { ecc: 'M', border: 0 })",
    dynamic: "const { encode } = await import('uqr'); globalThis.out = encode('https://example.com', { ecc: 'M', border: 0 })",
    reader: 'qr decode'
  }
];

const picture = ({ size, bit }) => {
  const [scale, margin] = [size >= 100 ? 3 : 4, 4];
  const side = (size + 2 * margin) * scale;
  const grey = new Uint8Array(side * side).fill(255);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (bit(x, y)) for (let j = 0; j < scale; j++) grey.fill(0, ((y + margin) * scale + j) * side + (x + margin) * scale, ((y + margin) * scale + j) * side + (x + margin + 1) * scale);
  return { side, grey };
};

async function readers() {
  const { decodeQR } = await import('qr/decode.js');
  const { default: jsQR } = await import('jsqr');
  return {
    'qr decode': (code) => {
      const { side, grey } = picture(code);
      try {
        return decodeQR({ width: side, height: side, data: grey }, { format: 'I420' });
      } catch (error) {
        return `<${error.message}>`;
      }
    },
    jsqr: (code) => {
      const { side, grey } = picture(code);
      const pixels = new Uint8ClampedArray(grey.length * 4).fill(255);
      for (let i = 0; i < grey.length; i++) pixels.fill(grey[i], i * 4, i * 4 + 3);
      return jsQR(pixels, side, side, { inversionAttempts: 'dontInvert' })?.data ?? '<not found>';
    }
  };
}

const attempt = (run) => {
  try {
    return { ok: run() };
  } catch (error) {
    return { error: String(error?.message ?? error).trim().replace(/\s+/g, ' ').slice(0, 110) };
  }
};

/** Packages that one import line really loads, and the packages npm installs for it, from the lock file. */
async function packages({ entry, use, pkg }) {
  const { metafile } = await build({ stdin: { contents: `${entry};\n${use}`, resolveDir: import.meta.dirname }, bundle: true, write: false, metafile: true, platform: 'node', format: 'esm', logLevel: 'error' });
  const files = Object.keys(metafile.inputs).filter((file) => file.includes('node_modules'));
  const loaded = new Set(files.map((file) => file.replace(/\\/g, '/').match(/node_modules\/((?:@[^/]+\/)?[^/]+)/)[1]));
  const lock = JSON.parse(readFileSync(new URL('./package-lock.json', import.meta.url))).packages;
  const seen = new Set();
  const visit = (name) => {
    if (seen.has(name)) return;
    seen.add(name);
    for (const dep of Object.keys(lock[`node_modules/${name}`]?.dependencies ?? {})) visit(dep);
  };
  visit(pkg);
  const sources = files.map((file) => readFileSync(file, 'utf8')).join('\n');
  return { loaded: [...loaded], installed: seen.size, dynamicCode: (sources.match(/\bnew Function\b|\beval\s*\(|\bFunction\s*\(/g) ?? []).length, files: files.length };
}

/** A hostile input in a new process, with a limit of time, so that a hang is told and does not stop this file. */
function hostile(entry, code, seconds = 20) {
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', `${entry.dynamic}\n${code}`], { cwd: import.meta.dirname, encoding: 'utf8', timeout: seconds * 1000 });
  if (run.error?.code === 'ETIMEDOUT') return `no answer in ${seconds} s`;
  return run.status === 0 ? run.stdout.trim().slice(0, 80) : `crash: ${run.stderr.split('\n').find((line) => /Error/.test(line))?.slice(0, 80) ?? run.status}`;
}

async function check(candidate, read) {
  const lib = await candidate.load();
  const make = (text, level, options) => attempt(() => candidate.make(lib, text, level, options));
  const stats = { cases: 0, passed: 0, failedEncode: [], failedRead: [], wrong: [], otherReads: 0, beyond: { cases: 0, encoded: 0, readBack: 0 }, versions: new Map() };
  const own = read[candidate.reader];
  const other = read[candidate.reader === 'jsqr' ? 'qr decode' : 'jsqr'];
  for (const [index, { kind, text }] of texts.entries()) {
    for (const level of LEVELS) {
      const result = make(text, level);
      const key = `${index}|${level}`;
      if (!fits(text, level)) {
        stats.beyond.cases++;
        if (result.ok) {
          stats.beyond.encoded++;
          if (own(result.ok) === text) stats.beyond.readBack++;
        }
        continue;
      }
      stats.cases++;
      if (!result.ok) {
        stats.failedEncode.push({ text, level, error: result.error });
        continue;
      }
      stats.versions.set(key, { kind, level, text, version: result.ok.version, key });
      const got = own(result.ok);
      if (got === text) stats.passed++;
      else {
        (got.startsWith('<') ? stats.failedRead : stats.wrong).push({ text, level, got });
        if (other(result.ok) === text) stats.otherReads++;
      }
    }
  }
  return stats;
}

function options(candidate, lib, read) {
  const own = read[candidate.reader];
  const make = (text, level, extra) => attempt(() => candidate.make(lib, text, level, extra));
  const facts = [];
  const fixed = [1, 10, 40].map((version) => make('HELLO 123', 'M', { version }));
  facts.push(`fixed version 1/10/40 gives: ${fixed.map((r) => r.ok?.version ?? `error "${r.error}"`).join(' / ')}; read back ${fixed.map((r) => (r.ok && own(r.ok) === 'HELLO 123' ? 'ok' : 'FAIL')).join('/')}`);
  const small = make('1'.repeat(200), 'M', { version: 1 });
  facts.push(`200 digits in fixed version 1 at M: ${small.ok ? `accepted as version ${small.ok.version}` : `error "${small.error}"`}`);
  const masks = Array.from({ length: 8 }, (_, mask) => make('https://example.com/a?b=1', 'Q', { mask }));
  const grids = new Set(masks.map((r) => (r.ok ? Array.from({ length: r.ok.size * r.ok.size }, (_, i) => +r.ok.bit(i % r.ok.size, Math.floor(i / r.ok.size))).join('') : 'x')));
  facts.push(`fixed mask 0-7: ${masks.filter((r) => r.ok).length} accepted, ${grids.size} different pictures, reported mask ${masks.map((r) => r.ok?.mask ?? '-').join('')}, read back ${masks.filter((r) => r.ok && own(r.ok) === 'https://example.com/a?b=1').length}/8`);
  const badMask = make('A', 'M', { mask: 9 });
  facts.push(`mask 9: ${badMask.ok ? 'accepted' : `error "${badMask.error}"`}`);
  facts.push(`empty text: ${make('', 'M').ok ? 'accepted' : `error "${make('', 'M').error}"`}; half surrogate "\\ud800": ${make('\ud800', 'M').ok ? 'accepted (written as U+FFFD)' : `error "${make('\ud800', 'M').error}"`}`);
  const tooLong = make('x'.repeat(3000), 'L');
  facts.push(`3000 bytes at L: ${tooLong.ok ? 'accepted' : `error "${tooLong.error}"`}`);
  return facts;
}

const hostileTests = (candidate) => {
  const alternating = (n) => `'a1'.repeat(${n / 2})`;
  const run = (text, level = 'L') => `try { const r = ${candidate.name.startsWith('qrcode') ? `q.create(${text}, { errorCorrectionLevel: '${level}' }).version` : candidate.name.startsWith('qr 0') ? `encodeQR(${text}, 'raw', { ecc: 'low' }).length` : `encode(${text}, { ecc: 'L' }).version`}; console.log('ok', r) } catch (e) { console.log('error: ' + e.message) }`;
  return [
    `20,000 letters and digits alternating (a1a1...): ${hostile(candidate, run(alternating(20000)))}`,
    `200,000 alternating: ${hostile(candidate, run(alternating(200000)))}`,
    `1,000,000 'é': ${hostile(candidate, run("'é'.repeat(1000000)"))}`,
    `1,000,000 digits: ${hostile(candidate, run("'7'.repeat(1000000)"))}`
  ];
};

const pollution = (candidate, lib) => {
  const bad = JSON.parse('{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted2":"yes"}}}');
  const levelKey = candidate.name.startsWith('qr 0') ? 'ecc' : candidate.name.startsWith('uqr') ? 'ecc' : 'errorCorrectionLevel';
  const before = Object.keys(Object.prototype).length;
  attempt(() => {
    if (candidate.name.startsWith('qrcode')) lib.create('a', { [levelKey]: 'M', ...bad });
    else if (candidate.name.startsWith('qr 0')) lib('a', 'raw', { ...bad, border: 1 });
    else lib('a', { ...bad });
  });
  attempt(() => (candidate.name.startsWith('qrcode') ? lib.create('a', bad) : candidate.name.startsWith('qr 0') ? lib('a', 'raw', Object.assign(bad, { border: 1 })) : lib('a', bad)));
  return Object.keys(Object.prototype).length === before && !({}).polluted && !({}).polluted2 ? 'options with "__proto__" and "constructor.prototype" keys (JSON.parse, spread, and passed as they are): Object.prototype unchanged' : 'Object.prototype CHANGED by "__proto__" options';
};

function compare(all) {
  const winners = new Map();
  for (const [index, { versions }] of all.entries()) {
    for (const [key, { version }] of versions) {
      const best = winners.get(key);
      if (!best || version < best.version) winners.set(key, { version, by: candidates[index].name.split(' ')[0] });
    }
  }
  return winners;
}

export default async function ({ quick }) {
  const read = await readers();
  const all = [];
  for (const candidate of candidates) all.push(await check(candidate, read));
  const winners = compare(all);
  const out = [];
  for (const [index, candidate] of candidates.entries()) {
    const stats = all[index];
    const lib = await candidate.load();
    const worse = [...stats.versions].filter(([key, { version }]) => version > winners.get(key).version);
    const byKind = {};
    for (const [, { kind, version }] of worse) byKind[kind] = (byKind[kind] ?? 0) + 1;
    const sample = worse.sort((a, b) => a[1].text.length - b[1].text.length)[0]?.[1];
    const first = (list, text) => (list[0] ? `${text(list[0])}` : '');
    const smallest = [...stats.versions].filter(([key, { version }]) => all.every((other, i) => i === index || version < (other.versions.get(key)?.version ?? 99))).length;
    const loadInfo = await packages(candidate);
    const differences = [
      `${stats.versions.size} codes made; strictly the smallest in ${smallest}; larger version than the best candidate in ${worse.length} (+${worse.reduce((sum, [key, { version }]) => sum + version - winners.get(key).version, 0)} versions in all)${worse.length ? `, by kind ${JSON.stringify(byKind)}` : ''}${sample ? `; e.g. ${show(sample.text)} at ${sample.level}: version ${sample.version}, best ${winners.get(sample.key).version} (${winners.get(sample.key).by})` : ''}`,
      stats.failedEncode.length ? `${stats.failedEncode.length} texts within the capacity of the standard refused; e.g. ${show(stats.failedEncode[0].text)} at ${stats.failedEncode[0].level}: "${stats.failedEncode[0].error}"` : 'no text within the capacity of the standard was refused',
      stats.failedRead.length || stats.wrong.length
        ? `${candidate.reader} could not read ${stats.failedRead.length} and read another text for ${stats.wrong.length}; ${stats.otherReads} of them are read well by the other reader${stats.wrong[0] ? `; e.g. ${show(stats.wrong[0].text)} at ${stats.wrong[0].level} read as ${show(stats.wrong[0].got)}` : ''}${stats.failedRead[0] ? `; e.g. ${show(stats.failedRead[0].text)} at ${stats.failedRead[0].level} gave ${stats.failedRead[0].got}` : ''}`
        : `${candidate.reader} read back every code`,
      `beyond the standard minimum capacity (${stats.beyond.cases} cases): ${stats.beyond.encoded} accepted, ${stats.beyond.readBack} read back`,
      ...options(candidate, lib, read).slice(0, 6)
    ].slice(0, 10);
    const security = [
      `source of the ${loadInfo.files} files loaded: ${loadInfo.dynamicCode} uses of new Function or eval`,
      `packages loaded by this import: ${loadInfo.loaded.join(', ')}; packages npm installs for it: ${loadInfo.installed}`,
      pollution(candidate, lib),
      ...hostileTests(candidate)
    ];
    out.push({
      name: candidate.name,
      ...(quick ? {} : { weight: await weigh(`${candidate.entry};\n${candidate.use}`), cold: cold(candidate.dynamic), warm: await timings(candidate, lib) }),
      correct: { passed: stats.passed, total: stats.cases },
      differences,
      security
    });
  }
  return {
    title: 'QR code creation',
    job: `create_qr makes codes in batches: the smallest version at level M, then the strongest level that keeps it, then PNG or SVG from the module matrix (src/tools/qr.ts:17 load, :27 and :46 create with level, version and mask). Reader of read_qr: vendor/paulmillr-qr/decode.js (src/tools/qr.ts:139, :176) then jsqr (:194). ${texts.length} texts (digits, capitals, links, accents, mixed, long) at L, M, Q and H, read back by a reader of another author; the expected answer is the text itself, and only texts inside the capacity table of the standard count as due.`,
    candidates: out
  };
}

export const parts = { candidates, timings };

async function timings(candidate, lib, times) {
  const rnd = random(7);
  const batch = Array.from({ length: 100 }, () => `https://example.com/${rnd(1e6)}?id=${rnd(1e9)}&name=${'abcdef'.slice(rnd(4))}`);
  const big = Array.from({ length: 2300 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789 .-'[rnd(38)]).join('');
  if (candidate.make(lib, big, 'M').version !== 40) throw new Error('the large text must make version 40');
  return {
    'one short text': await warm(() => candidate.make(lib, 'https://example.com/a', 'M'), times ?? 15),
    '100 texts': await warm(() => batch.forEach((text) => candidate.make(lib, text, 'M')), times ?? 5),
    'one version-40 text': await warm(() => candidate.make(lib, big, 'M'), times ?? 5)
  };
}
