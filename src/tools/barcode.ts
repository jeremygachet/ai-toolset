import { basename, join } from 'node:path';
import { type Context, type Family, type OutputFile, ToolError } from '../lib/operation';

/** The same two lines at the end of every answer: a read can be wrong, and some formats cannot notice it. */
const WARNING = 'Barcodes can be read wrong, most of all on damaged images. Check the text before you use it for stock, payment or health data.';
const NO_CHECK_WARNING = 'Code 39, ITF and Codabar have no check digit, so a wrong read cannot be noticed: check their text.';

/** The names that both tools use, in the order of the list. */
const FORMATS = ['ean13', 'ean8', 'upca', 'upce', 'code128', 'code39', 'code93', 'itf', 'codabar', 'datamatrix', 'pdf417', 'aztec'] as const;
type Format = (typeof FORMATS)[number];

interface FormatInfo {
  /** The name in the reader (the enum of the library). */
  reader: string;
  /** The name in the writer. */
  writer: string;
  title: string;
  /** A bar code with one row of bars, or a code made of a grid of modules. */
  kind: '1d' | '2d';
  /** Whether the code has a check digit or a structure that tells a wrong read. */
  checked: boolean;
}

const INFO: Record<Format, FormatInfo> = {
  ean13: { reader: 'EAN_13', writer: 'ean13', title: 'EAN-13', kind: '1d', checked: true },
  ean8: { reader: 'EAN_8', writer: 'ean8', title: 'EAN-8', kind: '1d', checked: true },
  upca: { reader: 'UPC_A', writer: 'upca', title: 'UPC-A', kind: '1d', checked: true },
  upce: { reader: 'UPC_E', writer: 'upce', title: 'UPC-E', kind: '1d', checked: true },
  code128: { reader: 'CODE_128', writer: 'code128', title: 'Code 128', kind: '1d', checked: true },
  code39: { reader: 'CODE_39', writer: 'code39', title: 'Code 39', kind: '1d', checked: false },
  code93: { reader: 'CODE_93', writer: 'code93', title: 'Code 93', kind: '1d', checked: true },
  itf: { reader: 'ITF', writer: 'interleaved2of5', title: 'Interleaved 2 of 5 (ITF)', kind: '1d', checked: false },
  codabar: { reader: 'CODABAR', writer: 'rationalizedCodabar', title: 'Codabar', kind: '1d', checked: false },
  datamatrix: { reader: 'DATA_MATRIX', writer: 'datamatrix', title: 'Data Matrix', kind: '2d', checked: true },
  pdf417: { reader: 'PDF_417', writer: 'pdf417', title: 'PDF417', kind: '2d', checked: true },
  aztec: { reader: 'AZTEC', writer: 'azteccode', title: 'Aztec', kind: '2d', checked: true }
};

/** The engines load when a barcode tool runs, so that the list and the other families do not carry them. */
const reader = () => import('../../vendor/zxing-js-library/zxing-node.mjs');
const writer = async () => (await import('../../vendor/bwip-js/bwip-js.mjs')).default;

const EFFORTS = ['fast', 'normal', 'thorough'] as const;
type Effort = (typeof EFFORTS)[number];

/** The largest side of an image that is read. */
const MAX_SIDE = 4096;
/** A call is stopped after 60 s. Images that are not started by then are reported, so that nothing is lost. */
const READ_BUDGET_MS = 45_000;
const RETRY_FIX = 'Call again with the paths that are left.';

interface Corner {
  x: number;
  y: number;
}

interface ReadCode {
  format: Format;
  text: string;
  corners: Corner[];
  check: 'ok' | 'unchecked';
  note?: string;
}

interface Failed {
  code: string;
  message: string;
  fix?: string;
}

/** The letters of windows-1252 for the bytes 0x80 to 0x9F, the only ones where it differs from Latin-1. */
const WINDOWS_1252 = new Map(Array.from({ length: 32 }, (_, i) => [new TextDecoder('windows-1252').decode(Uint8Array.of(0x80 + i)), 0x80 + i]));

/**
 * Letters that are really the bytes of UTF-8 text: the library reads a code that does not name its encoding as
 * single bytes (Latin-1 or windows-1252), where nearly all programs wrote UTF-8.
 */
function asUtf8(text: string): string | undefined {
  const bytes: number[] = [];
  for (const letter of text) {
    const code = letter.codePointAt(0)!;
    const byte = WINDOWS_1252.get(letter) ?? (code <= 0xff ? code : undefined);
    if (byte === undefined) return undefined;
    bytes.push(byte);
  }
  if (!bytes.some((byte) => byte >= 0x80)) return undefined;
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Uint8Array.from(bytes));
  } catch {
    return undefined;
  }
}

/** What was done to the image before the code could be read, in a short sentence. Nothing for the steps that change nothing the user sees. */
function describeHow({ turned, scaled, rotated, inverted }: { turned: number; scaled: number; rotated: number; inverted: boolean }): string | undefined {
  const steps = [
    turned && `turning the image ${turned} degrees clockwise`,
    rotated && `turning the image by ${rotated} degrees`,
    scaled > 1 && `making the image ${scaled} times larger`,
    scaled < 1 && `making the image ${Math.round(1 / scaled)} times smaller`,
    inverted && 'swapping dark and light'
  ].filter(Boolean);
  if (!steps.length) return undefined;
  return `Read after ${steps.join(' and ')}.${rotated ? ' A read after a turn by an angle is less sure.' : ''}`;
}

/** Above this number of codes, the answer gives the texts and the sizes without a line for each file. */
const SHORT_LIST = 20;
const range = (values: number[]): [number, number] => [Math.min(...values), Math.max(...values)];

const round = (value: number) => Math.round(value * 10) / 10;

async function readOne(path: string, context: Context, options: { formats?: number[]; effort: Effort; all: boolean }, millis: number) {
  const bytes = await context.readFile(path);
  const { readImage } = await import('../lib/image');
  let image = await readImage(bytes);
  if (Math.max(image.width, image.height) > MAX_SIDE) {
    throw new ToolError('TOO_LARGE', `The image has ${image.width} x ${image.height} pixels; the longest side can be at most ${MAX_SIDE}`, 'Make the picture smaller, or cut it into parts.');
  }
  const { readBarcodes, BarcodeFormat } = await reader();
  const run = (one: typeof image) => readBarcodes(one, { ...options, timeLimitMs: Math.min(millis, { fast: 1_000, normal: 3_000, thorough: 10_000 }[options.effort]) });
  let result = run(image);
  // White bars on a clear background only show on black.
  if (!result.codes.length && !result.timedOut && image.hasClearPixels) {
    image = await readImage(bytes, 0);
    result = run(image);
  }
  const codes: ReadCode[] = result.codes.map(({ format, text, corners, how }) => {
    const name = FORMATS.find((one) => (BarcodeFormat as unknown as Record<string, number>)[INFO[one].reader] === format)!;
    const utf8 = INFO[name].kind === '2d' || name === 'code128' ? asUtf8(text) : undefined;
    const notes = [describeHow(how), utf8 !== undefined && 'The text was read as UTF-8; the code does not name its encoding.'].filter(Boolean);
    return {
      format: name,
      text: utf8 ?? text,
      corners: corners.map(({ x, y }) => ({ x: round(x), y: round(y) })),
      check: INFO[name].checked ? 'ok' : 'unchecked',
      ...(notes.length > 0 && { note: notes.join(' ') })
    };
  });
  return { codes, timedOut: result.timedOut, width: image.width, height: image.height, isCut: image.isCut === true };
}

/** What a failed image says, when only this image fails. Refused paths and missing approval stop the whole call. */
function failure(error: unknown): Failed {
  if (!(error instanceof ToolError) || error.code === 'REFUSED_PATH' || error.code === 'NEEDS_APPROVAL') throw error;
  return { code: error.code, message: error.message, ...(error.fix && { fix: error.fix }) };
}

const NO_CODE = 'No barcode was found. Try effort thorough, give the format in formats (it is faster and surer), or use a sharper, closer picture with some empty space around the code. QR codes are read by read_qr.';

// ---------------------------------------------------------------------------------------------------------------------

/** The check digit of EAN-13, EAN-8 and UPC-A for the digits before it: weights 3 and 1 from the right. */
function checkDigit(digits: string): number {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) sum += Number(digits[digits.length - 1 - i]) * (i % 2 === 0 ? 3 : 1);
  return (10 - (sum % 10)) % 10;
}

/** The 11 digits of the UPC-A code that a UPC-E code stands for: 0 or 1, then six digits. */
function upcEtoUpcA(digits: string): string {
  const [system, a, b, c, d, e, last] = digits;
  if ('012'.includes(last)) return `${system}${a}${b}${last}0000${c}${d}${e}`;
  if (last === '3') return `${system}${a}${b}${c}00000${d}${e}`;
  if (last === '4') return `${system}${a}${b}${c}${d}00000${e}`;
  return `${system}${a}${b}${c}${d}${e}0000${last}`;
}

const CODE39_CHARACTERS = /^[0-9A-Z \-.$/+%]+$/;
const CODABAR = /^[A-D][0-9\-$:/.+]*[A-D]$/;

/** The most that each 2D code holds, from tests of the engine. */
const LIMITS: Record<'datamatrix' | 'pdf417' | 'aztec', string> = {
  datamatrix: '3,116 digits, about 1,900 characters of ordinary text, or 1,556 bytes of other characters',
  pdf417: '2,713 digits, about 1,500 characters of ordinary text, or 1,110 bytes of other characters',
  aztec: '3,832 digits, about 2,700 characters of ordinary text, or 1,914 bytes of other characters'
};

interface Prepared {
  /** What goes to the writer. */
  text: string;
  /** What a reader will give back. */
  encoded: string;
  warnings: string[];
}

/** Checks a text for its format, completes it as the standard asks, and says what will really be in the code. */
function prepare(format: Format, text: string): Prepared {
  const { title } = INFO[format];
  const warnings: string[] = [];
  const digitsOnly = (lengths: number[], label: string) => {
    if (!/^\d+$/.test(text)) throw new ToolError('INVALID_INPUT', `${title} takes digits only`, 'Remove letters, spaces and signs.');
    if (!lengths.includes(text.length)) throw new ToolError('INVALID_INPUT', `${title} needs ${label}; the text has ${text.length}`);
  };
  /** The digits and their check digit. A given check digit must be the right one. */
  const withCheck = (body: string, given: string | undefined, calculated: number) => {
    if (given !== undefined && Number(given) !== calculated) {
      throw new ToolError('INVALID_INPUT', `The check digit is wrong: for ${body} it is ${calculated}, not ${given}`, `Give ${body.length} digits and it is added.`);
    }
    return `${body}${calculated}`;
  };
  let encoded = text;
  if (format === 'ean13' || format === 'ean8' || format === 'upca') {
    const body = { ean13: 12, ean8: 7, upca: 11 }[format];
    digitsOnly([body, body + 1], `${body} or ${body + 1} digits`);
    encoded = withCheck(text.slice(0, body), text[body], checkDigit(text.slice(0, body)));
  } else if (format === 'upce') {
    digitsOnly([7, 8], '7 or 8 digits: the number system 0 or 1, six digits, and the check digit if you have it');
    if (!'01'.includes(text[0])) throw new ToolError('INVALID_INPUT', 'UPC-E starts with the number system digit 0 or 1', 'The first of the 7 or 8 digits must be 0 or 1.');
    encoded = withCheck(text.slice(0, 7), text[7], checkDigit(upcEtoUpcA(text.slice(0, 7))));
  } else if (format === 'itf') {
    if (!/^\d+$/.test(text)) throw new ToolError('INVALID_INPUT', `${title} takes digits only`, 'Remove letters, spaces and signs.');
    encoded = text.length % 2 ? `0${text}` : text;
    if (encoded !== text) warnings.push(`Interleaved 2 of 5 needs an even number of digits, so a 0 was put in front: ${encoded}.`);
    if (encoded.length < 6) warnings.push('Some readers, read_barcode among them, only take Interleaved 2 of 5 of 6 digits or more.');
  } else if (format === 'code39' || format === 'code93') {
    if (!CODE39_CHARACTERS.test(text)) throw new ToolError('INVALID_INPUT', `${title} takes only digits, capital letters, space and - . $ / + %`);
  } else if (format === 'codabar') {
    if (!CODABAR.test(text)) throw new ToolError('INVALID_INPUT', 'Codabar needs a start and an end letter, A, B, C or D, with only digits and - $ : / . + between them', 'For example A12345B.');
  }
  if (INFO[format].kind === '2d' || format === 'code128') {
    if (/[^\x00-\x7f]/.test(text)) warnings.push('The text has characters beyond ASCII. They are written as UTF-8; other readers may show them as Latin-1, so scan the code once to check.');
  }
  return { text: format === 'upce' ? encoded.slice(0, 7) : encoded, encoded, warnings };
}

const SIZES = /^\d+x\d+$/;

/** An error of the writer in plain words. */
function explain(error: unknown, format: Format, bytes: number): ToolError {
  if (error instanceof ToolError) return error;
  const message = error instanceof Error ? error.message : String(error);
  const { title } = INFO[format];
  if (/TooLong|NoValidSymbol|TooMuch|too long/i.test(message) && format in LIMITS) {
    return new ToolError('TOO_LARGE', `The text (${bytes} bytes) is too long for one ${title} code`, `Shorten the text or cut it into several codes. The most is ${LIMITS[format as keyof typeof LIMITS]}.`);
  }
  if (/badCharacter/i.test(message)) return new ToolError('INVALID_INPUT', `${title} cannot write one of the characters of the text`, 'Use only characters that the format takes.');
  return new ToolError('INVALID_INPUT', `${title}: ${message.replace(/^bwipp\.\w+#\d+: /, '')}`);
}

const PNG_SIDES = (png: Uint8Array): [number, number] => [Buffer.from(png.buffer, png.byteOffset).readUInt32BE(16), Buffer.from(png.buffer, png.byteOffset).readUInt32BE(20)];

/** A short, safe part of a file name from the text of a code. */
const slug = (text: string) => text.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24);

/** The 1D bar height that the writer uses by millimetre: 72 points to 25.4 mm, and one point is one module before the scale. */
const MODULES_TO_MM = 25.4 / 72;

export const barcode: Family = {
  id: 'barcode',
  title: 'Barcodes',
  operations: [
    {
      name: 'read_barcode',
      title: 'Read the barcodes (EAN, UPC, Code 128, Data Matrix, PDF417, Aztec...) in PNG or JPEG images',
      fields: {
        paths: {
          type: 'array',
          items: { type: 'string' },
          minItems: 1,
          maxItems: 100,
          description: 'Absolute paths of PNG or JPEG images, 4096 pixels on the longest side at most. One result for each path: an image that cannot be read fails alone.'
        },
        formats: {
          type: 'array',
          items: { type: 'string', enum: [...FORMATS] },
          minItems: 1,
          description: 'The formats to look for. Default: all 12. A short list is much faster, and a single format about 10 times.'
        },
        effort: { type: 'string', enum: [...EFFORTS], description: 'fast: one pass, 1 s for each image. normal: also inverts, stretches, turns by 90 degrees and enlarges, 3 s. thorough: also reduces, enlarges 3 times and turns by 15 degrees, 10 s. Default normal.' },
        all: { type: 'boolean', description: 'Find every code of the image. Default true. With false, it stops at the first code.' }
      },
      required: ['paths'],
      slow: true,
      savable: true,
      example: { paths: ['C:/dossier/etiquette.png'], formats: ['ean13', 'code128'] },
      async run({ paths, formats, effort = 'normal', all = true }, context) {
        const wanted: Format[] | undefined = formats && [...new Set<Format>(formats)];
        const { BarcodeFormat } = await reader();
        const numbers = wanted?.map((name) => (BarcodeFormat as unknown as Record<string, number>)[INFO[name].reader]);
        const results: Array<{ path: string; width?: number; height?: number; codes?: ReadCode[]; note?: string; error?: Failed }> = [];
        const end = Date.now() + READ_BUDGET_MS;
        const warnings = [WARNING, NO_CHECK_WARNING];
        let timedOut = false;
        for (const path of paths as string[]) {
          if (Date.now() >= end) {
            results.push({ path, error: { code: 'TIMEOUT', message: 'Not read: the call ran out of time', fix: RETRY_FIX } });
            continue;
          }
          try {
            const one = await readOne(path, context, { ...(numbers && { formats: numbers }), effort, all }, end - Date.now());
            const notes = [
              !one.codes.length && NO_CODE,
              !one.codes.length && one.isCut && 'The end of the image file is missing, so the lower part of the picture may be lost.',
              one.timedOut && 'The time limit was reached, so some codes may be missing.'
            ].filter(Boolean);
            timedOut ||= one.timedOut;
            results.push({ path, width: one.width, height: one.height, codes: one.codes, ...(notes.length > 0 && { note: notes.join(' ') }) });
          } catch (error) {
            results.push({ path, error: failure(error) });
          }
        }
        if (timedOut) warnings.push('The time limit was reached for at least one image: some codes may be missing. Use effort fast, a shorter list of formats, or a smaller image.');
        if (results.some(({ error }) => error?.code === 'TIMEOUT')) warnings.push('Some images were not read because the call ran out of time. Call again with those paths.');
        const codes = results.reduce((sum, { codes: found }) => sum + (found?.length ?? 0), 0);
        return {
          result: { images: results.length, codes, failed: results.filter(({ error }) => error).length },
          data: results,
          warnings
        };
      }
    },
    {
      name: 'create_barcode',
      title: 'Create barcode images (EAN, UPC, Code 128, Data Matrix, PDF417, Aztec...) as PNG or SVG, one for each text',
      fields: {
        format: { type: 'string', enum: [...FORMATS], description: 'The kind of barcode. EAN-13, EAN-8, UPC-A and UPC-E get their check digit added.' },
        texts: {
          type: 'array',
          items: { type: 'string', minLength: 1 },
          minItems: 1,
          maxItems: 100,
          description: 'One file for each text. EAN-13: 12 digits, EAN-8: 7, UPC-A: 11, UPC-E: 7 (0 or 1 and six digits); a check digit that you add must be right. Code 39 and Code 93: capital letters, digits, space and - . $ / + %. Codabar: A, B, C or D, then digits, then A, B, C or D. ITF: digits, a 0 is put in front of an odd count.'
        },
        output_dir: { type: 'string', description: 'Absolute path of an existing folder. The files are named after the format, the number and the text, and never replace a file.', card: 'existing_folder' },
        image: { type: 'string', enum: ['png', 'svg'], description: 'Default png.' },
        scale: { type: 'integer', minimum: 1, maximum: 20, description: 'Pixels for each module (the thinnest bar or the small square). Default 3.' },
        height: { type: 'integer', minimum: 1, maximum: 500, description: 'Bar codes only: the height of the bars, in modules. Default 50.' },
        include_text: { type: 'boolean', description: 'Bar codes only: write the text under the bars. Default false.' },
        margin: { type: 'integer', minimum: 0, maximum: 50, description: 'The empty edge, in modules. Default 10 for bar codes, 4 for the other codes. Readers need it.' },
        error_correction: { type: 'integer', minimum: 0, maximum: 99, description: 'PDF417: the level 0 to 8, default 2. Aztec: the percent of the code that repairs errors, default 23. The other formats have none.' },
        size: { type: 'string', pattern: '^\\d+x\\d+$', card: '20x20', description: 'Data Matrix only: the number of modules, such as 20x20 or 8x18. Default: the smallest that fits.' }
      },
      required: ['format', 'texts', 'output_dir'],
      slow: true,
      example: { format: 'ean13', texts: ['590123412345'], output_dir: 'C:/dossier' },
      async run({ format, texts, output_dir, image = 'png', scale = 3, height, include_text, margin, error_correction, size }, context) {
        const info = INFO[format as Format];
        const is1d = info.kind === '1d';
        const unused = (name: string, given: unknown, valid: boolean) => (given !== undefined && !valid ? [`${name} is not used by ${info.title}, so it was ignored.`] : []);
        const warnings = [
          WARNING,
          ...unused('height', height, is1d),
          ...unused('include_text', include_text, is1d),
          ...unused('error_correction', error_correction, format === 'pdf417' || format === 'aztec'),
          ...unused('size', size, format === 'datamatrix')
        ];
        if (format === 'pdf417' && error_correction !== undefined && error_correction > 8) throw new ToolError('INVALID_INPUT', 'For PDF417, error_correction goes from 0 to 8');
        if (format === 'aztec' && error_correction !== undefined && error_correction < 1) throw new ToolError('INVALID_INPUT', 'For Aztec, error_correction is a percent from 1 to 99');
        const folder = await context.checkFolder(output_dir);
        const width = String((texts as string[]).length).length;
        const prepared = (texts as string[]).map((text, i) => {
          try {
            return prepare(format, text);
          } catch (error) {
            if (texts.length > 1 && error instanceof ToolError) throw new ToolError(error.code, `texts.${i}: ${error.message}`, error.fix);
            throw error;
          }
        });
        const targets: string[] = [];
        for (const [i, { encoded }] of prepared.entries()) {
          const name = `${format}-${String(i + 1).padStart(width, '0')}${slug(encoded) ? `-${slug(encoded)}` : ''}.${image}`;
          targets.push(await context.checkOutput(join(folder, name)));
        }

        const bwip = await writer();
        const space = margin ?? (is1d ? 10 : 4);
        const options = {
          bcid: info.writer,
          scale,
          // Padding is counted in modules before the scale. The writer adds no quiet zone of its own.
          paddingwidth: space,
          paddingheight: space,
          // Without a colour, a PNG is clear and a reader sees black everywhere.
          backgroundcolor: 'FFFFFF',
          ...(is1d && { height: (height ?? 50) * MODULES_TO_MM, includetext: include_text === true }),
          ...(format === 'code93' && { includecheck: true }),
          ...(format === 'pdf417' && { eclevel: error_correction ?? 2 }),
          ...(format === 'aztec' && error_correction !== undefined && { eclevel: error_correction }),
          ...(format === 'datamatrix' && size !== undefined && { version: size })
        };
        const files: OutputFile[] = [];
        const made: Array<{ file: string; text: string; width: number; height: number }> = [];
        for (const [i, { text, encoded, warnings: own }] of prepared.entries()) {
          let bytes: Uint8Array;
          let sides: [number, number];
          try {
            if (image === 'svg') {
              const svg = bwip.toSVG({ ...options, text });
              bytes = new TextEncoder().encode(`${svg}\n`);
              const box = /viewBox="0 0 (\d+) (\d+)"/.exec(svg);
              sides = [Number(box?.[1]), Number(box?.[2])];
            } else {
              bytes = await bwip.toBuffer({ ...options, text });
              sides = PNG_SIDES(bytes);
            }
          } catch (error) {
            const known = explain(error, format, Buffer.byteLength(texts[i]));
            throw texts.length > 1 ? new ToolError(known.code, `texts.${i}: ${known.message}`, known.fix) : known;
          }
          files.push({ path: targets[i], bytes });
          made.push({ file: basename(targets[i]), text: encoded, width: sides[0], height: sides[1] });
          warnings.push(...own.map((one) => (texts.length > 1 ? `texts.${i}: ${one}` : one)));
        }
        const changed = made.filter(({ text }, i) => text !== texts[i]);
        return {
          // The paths are in outputs. A long list gives the texts alone, in the order of the files, to keep the answer short.
          result: { format, count: made.length, folder, ...(made.length <= SHORT_LIST ? { files: made } : { texts: made.map(({ text }) => text), width: range(made.map(({ width }) => width)), height: range(made.map(({ height }) => height)) }) },
          files,
          assumptions: [
            ...(changed.length > 0 ? ['"text" in the answer is what the code holds: a check digit or a 0 was added to what you gave.'] : [])
          ],
          warnings
        };
      }
    }
  ]
};
