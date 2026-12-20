// Usage: node vendor/bwip-js/build.mjs <folder of the full bwip-js 4.11.4 package> [--no-check]
// Makes vendor/bwip-js/bwip-js.mjs: bwip-js 4.11.4 for Node, cut down to the 12 formats of the barcode tools
// (EAN-13, EAN-8, UPC-A, UPC-E, Code 128, Code 39, Code 93, ITF, Codabar, Data Matrix, PDF417, Aztec).
// Nothing of the library is rewritten: the table of the formats and the list of exports are cut, and the bundler then
// leaves out the other 117 encoders. Then 192 renders are made with the full library and with this one, and the PNG
// and SVG files must be the same bytes.
// To upgrade: install the new full bwip-js in a folder outside this project, run this script on it, change the
// version below and in UPSTREAM.md, and read the diff of the output.
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const VERSION = '4.11.4';
/** Name of the format in the Toolset tools, the name of its encoder in bwip-js, and texts for the comparison. */
const FORMATS = {
  ean13: ['ean13', ['590123412345', '400638133393', '978020137962', '0012345678905']],
  ean8: ['ean8', ['9638507', '1234567', '5512345', '96385074']],
  upca: ['upca', ['01234567890', '03600029145', '78742000123', '036000291452']],
  upce: ['upce', ['0425261', '0123456', '0671088', '04252614']],
  code128: ['code128', ['Hello 123', 'ABC-abc-0123456789', 'Ünïcode é', '12345678901234']],
  code39: ['code39', ['CODE-39 123', 'ABC.DEF$/+%', 'HELLO', '0123456789']],
  code93: ['code93', ['CODE93 123', 'ABC-0123', 'TEST $/+%', 'X']],
  itf: ['interleaved2of5', ['1234567890', '00123456', '98765432109876', '55']],
  codabar: ['rationalizedCodabar', ['A0123456789B', 'A+12-3B', 'C$/:.D', 'A1B']],
  datamatrix: ['datamatrix', ['Hello, Data Matrix 123', '1234567890', 'https://example.com/a?b=c', 'Ünïcode é 日本']],
  pdf417: ['pdf417', ['Hello, PDF417 123', '1234567890', 'https://example.com/a?b=c&d=e', 'A'.repeat(300)]],
  aztec: ['azteccode', ['Hello, Aztec 123', '1234567890', 'https://example.com/a?b=c', 'Ünïcode é 日本']]
};

const [source, flag] = process.argv.slice(2);
if (!source) throw new Error('Give the folder of the full bwip-js package.');
const full = resolve(source);
const here = dirname(fileURLToPath(import.meta.url));
const { version } = JSON.parse(readFileSync(join(full, 'package.json'), 'utf8'));
if (version !== VERSION) throw new Error(`Found bwip-js ${version}, this script is for ${VERSION}. Read the diff of the output, then change VERSION.`);

/** Replaces text once. Anything else than exactly one place is an error: the library changed. */
function replaceOnce(text, pattern, to, what) {
  const found = typeof pattern === 'string' ? text.split(pattern).length - 1 : [...text.matchAll(new RegExp(pattern.source, `${pattern.flags}g`))].length;
  if (found !== 1) throw new Error(`${what}: found ${found} places, expected 1. Is this bwip-js ${VERSION}?`);
  return text.replace(pattern, typeof to === 'function' ? to : () => to);
}

// The file with the encoders: the table of formats is cut to the 12, and the list of examples is emptied.
let encoders = readFileSync(join(full, 'dist/bwipp.mjs'), 'utf8');
const wanted = Object.values(FORMATS).map(([encoder]) => encoder);
const table = wanted.map((name) => `        case "${name}":\n            return bwipp_${name};\n`).join('');
encoders = replaceOnce(
  encoders,
  /(function bwipp_lookup\(symbol\) \{[^]*?switch \(symbol\.replace\(\/-\/g, "_"\)\) \{\n)[^]*?(    \}\n    throw new Error\("bwipp\.unknownEncoder)/,
  (all, head, tail) => head + table + tail,
  'the table of formats'
);
encoders = replaceOnce(encoders, /var bwipp_symlist = \[[^]*?\n\];?\nvar BWIPP_VERSION/, 'var bwipp_symlist = [];\nvar BWIPP_VERSION', 'the list of examples');
encoders = replaceOnce(encoders, /\nexport \{ [^\n]*bwipp_lookup,bwipp_symlist,bwipp_encode,BWIPP_VERSION \};\s*$/, `\nexport { ${wanted.map((name) => `bwipp_${name}`).join(',')},bwipp_lookup,bwipp_symlist,bwipp_encode,BWIPP_VERSION };\n`, 'the exports of the encoders');

// The file with the drawing: it imports every encoder, and exports a function for each. Only the functions of
// ToBuffer, ToSVG and Render remain, and they look the format up by name.
let node = readFileSync(join(full, 'dist/bwip-js-node.mjs'), 'utf8');
node = replaceOnce(node, /^import \{ bwipp_auspost[^\n]*\} from '\.\/bwipp\.mjs';$/m, "import { bwipp_lookup,bwipp_symlist,bwipp_encode,BWIPP_VERSION } from './bwipp.mjs';", 'the import of the encoders');
// Only pharmacode2 takes its height in millimetres already; it is not in this subset.
node = replaceOnce(node, 'encoder != bwipp_pharmacode2', 'true', 'the test of pharmacode2');
const before = node.length;
node = node.replace(/^export function \w+\(opts,dwg\) \{ return _ToAny\(bwipp_\w+,opts,dwg\); \};\n/gm, '');
if (node.length === before) throw new Error('No export of an encoder was found.');

const work = await mkdtemp(join(tmpdir(), 'bwip-subset-'));
try {
  await writeFile(join(work, 'bwipp.mjs'), encoders);
  await writeFile(join(work, 'bwip-js-node.mjs'), node);
  const out = join(here, 'bwip-js.mjs');
  await build({
    entryPoints: [join(work, 'bwip-js-node.mjs')],
    outfile: out,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node24',
    minify: true,
    legalComments: 'none',
    banner: { js: `/*! bwip-js ${VERSION}, 12 formats (see UPSTREAM.md). MIT, Copyright (c) 2011-2026 Mark Warren; the encoders come from Barcode Writer in Pure PostScript, Copyright (c) 2004-2024 Terry Burton. See LICENSE. */` },
    logLevel: 'warning'
  });
  console.log(`${out}: ${readFileSync(out).length} bytes`);

  if (flag !== '--no-check') {
    const [original, subset] = await Promise.all([
      import(pathToFileURL(join(full, 'dist/bwip-js-node.mjs')).href),
      import(pathToFileURL(out).href)
    ]);
    const different = [];
    let [png, svg] = [0, 0];
    // An error is a result too: both libraries must give the same one.
    const attempt = async (make) => {
      try {
        return await make();
      } catch (error) {
        return new Error(error.message);
      }
    };
    for (const [name, [bcid, texts]] of Object.entries(FORMATS)) {
      for (const text of texts) {
        for (const extra of [{ scale: 2 }, { scale: 3, includetext: true, textxalign: 'center' }]) {
          // Code 93 has no check characters unless it is asked for them, and a reader needs them.
          const options = { bcid, text, backgroundcolor: 'FFFFFF', ...(name === 'code93' && { includecheck: true }), ...extra };
          const [a, c] = await Promise.all([original, subset].map((module) => attempt(() => module.toBuffer(options))));
          const [b, d] = await Promise.all([original, subset].map((module) => attempt(() => module.toSVG(options))));
          png += a instanceof Error ? 0 : 1;
          svg += b instanceof Error ? 0 : 1;
          if (a instanceof Error || c instanceof Error ? String(a) !== String(c) : Buffer.compare(a, c) !== 0) different.push(`${name} ${JSON.stringify(text)} png`);
          if (b instanceof Error || d instanceof Error ? String(b) !== String(d) : b !== d) different.push(`${name} ${JSON.stringify(text)} svg`);
        }
      }
    }
    if (png + svg < 100) throw new Error(`Only ${png + svg} renders worked: the texts of the comparison are wrong.`);
    if (different.length) throw new Error(`The output is not the same as the full library for:\n${different.join('\n')}`);
    console.log(`${png} PNG and ${svg} SVG renders: the same bytes as the full library`);
  }
} finally {
  await rm(work, { recursive: true, force: true });
}
