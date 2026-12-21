import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { readImage } from '../../src/lib/image';
import { buildCatalog } from '../../src/lib/catalog';
import { families } from '../../src/tools/index';
import { call, tempFolder } from './helpers';

const WARNING = 'Barcodes can be read wrong, most of all on damaged images. Check the text before you use it for stock, payment or health data.';

const create = (args: object, cwd: string) => call('create_barcode', args, { cwd, approved: true });
const read = (args: object) => call('read_barcode', args, { approved: true });

interface Made {
  folder: string;
  count: number;
  format: string;
  files: Array<{ file: string; text: string; width: number; height: number }>;
  texts?: string[];
}
/** Makes the codes and gives the answer, with the full path of each file. */
async function made(format: string, texts: string[], extra: object = {}) {
  const cwd = tempFolder();
  const answer = await create({ format, texts, output_dir: cwd, ...extra }, cwd);
  const result = answer.result as Made | undefined;
  return { cwd, answer, result, paths: answer.outputs ?? [] };
}

/** The codes of one read, as they come back after JSON. */
const codesOf = (answer: Awaited<ReturnType<typeof read>>) => (answer.untrusted_content as any[])[0].codes as Array<{ format: string; text: string; check: string; corners: Array<{ x: number; y: number }>; note?: string }>;

const chunk = (type: string, data: Uint8Array) => {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length);
  head.write(type, 4, 'latin1');
  // The reader does not check the sums.
  return Buffer.concat([head, data, Buffer.alloc(4)]);
};
/** A PNG of grey pixels, 8 bits each. */
function greyPng(width: number, height: number, grey: Uint8Array): Uint8Array {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header.set([8, 0, 0, 0, 0], 8);
  const rows = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y++) rows.set(grey.subarray(y * width, (y + 1) * width), y * (width + 1) + 1);
  return new Uint8Array(Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', new Uint8Array())]));
}
async function load(path: string) {
  return readImage(new Uint8Array(readFileSync(path)));
}
/** The image turned a quarter turn clockwise. */
function turn({ width, height, grey }: { width: number; height: number; grey: Uint8Array }) {
  const out = new Uint8Array(grey.length);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) out[x * height + (height - 1 - y)] = grey[y * width + x];
  return { width: height, height: width, grey: out };
}

const SAMPLES: Array<[format: string, text: string, encoded: string]> = [
  ['ean13', '590123412345', '5901234123457'],
  ['ean8', '9638507', '96385074'],
  ['upca', '01234567890', '012345678905'],
  ['upce', '0425261', '04252614'],
  ['code128', 'Jellykit 2026, a-z!', 'Jellykit 2026, a-z!'],
  ['code39', 'JELLY-KIT 123', 'JELLY-KIT 123'],
  ['code93', 'CODE 93 $/+%', 'CODE 93 $/+%'],
  ['itf', '12345678', '12345678'],
  ['codabar', 'A+12-3$4:5/6.7B', 'A+12-3$4:5/6.7B'],
  ['datamatrix', 'Hello, Data Matrix 123', 'Hello, Data Matrix 123'],
  ['pdf417', 'Hello, PDF417 with some more text 123456', 'Hello, PDF417 with some more text 123456'],
  ['aztec', 'Hello, Aztec 123', 'Hello, Aztec 123']
];
/** The check digit of an EAN-13 text of 12 digits, by the rule of the standard. */
const checkOf = (digits: string) => (10 - ([...digits].reduce((sum, digit, i) => sum + Number(digit) * (i % 2 ? 3 : 1), 0) % 10)) % 10;
const UNCHECKED = ['code39', 'itf', 'codabar'];

describe('create_barcode, then read_barcode', () => {
  it.each(SAMPLES)('makes a PNG %s that read_barcode reads back', async (format, text, encoded) => {
    const { answer, result, paths } = await made(format, [text]);
    expect(answer.outputs).toEqual(paths);
    expect(result?.files).toEqual([{ file: expect.stringMatching(new RegExp(`^${format}-1(-.*)?\\.png$`)), text: encoded, width: expect.any(Number), height: expect.any(Number) }]);
    const back = await read({ paths });
    expect(back.error).toBeUndefined();
    const [code, ...others] = codesOf(back);
    expect(others).toEqual([]);
    expect(code).toMatchObject({ format, text: encoded, check: UNCHECKED.includes(format) ? 'unchecked' : 'ok' });
    expect(code.corners.length).toBeGreaterThanOrEqual(2);
    expect(code.note).toBeUndefined();
    expect(back.warnings).toContain(WARNING);
    expect(back.warnings?.some((one) => /Code 39, ITF and Codabar have no check digit/.test(one))).toBe(true);
  });

  it.each(SAMPLES)('makes an SVG %s, and read_barcode says it reads only PNG and JPEG', async (format, text) => {
    const { result, paths } = await made(format, [text], { image: 'svg' });
    expect(paths[0]).toMatch(/\.svg$/);
    expect(readFileSync(paths[0], 'utf8')).toMatch(/^<svg /);
    // The size in the answer is the one of the picture.
    const [, width, height] = /viewBox="0 0 (\d+) (\d+)"/.exec(readFileSync(paths[0], 'utf8'))!;
    expect(result?.files[0]).toMatchObject({ width: Number(width), height: Number(height) });
    const back = await read({ paths });
    expect((back.untrusted_content as any[])[0]).toEqual({ path: paths[0], error: { code: 'UNSUPPORTED', message: expect.stringMatching(/SVG.*only PNG and JPEG/), fix: expect.any(String) } });
    expect(back.result).toEqual({ images: 1, codes: 0, failed: 1 });
  });

  it('always has a white background, so that a reader does not see black everywhere', async () => {
    const { paths } = await made('code128', ['white']);
    const { grey, hasClearPixels } = await load(paths[0]);
    expect(hasClearPixels).toBe(false);
    expect(grey[0]).toBe(255);
    expect(readFileSync(paths[0]).includes(Buffer.from('tRNS'))).toBe(false);
  });

  it('keeps the characters beyond ASCII in the 2D codes and in Code 128', async () => {
    for (const format of ['datamatrix', 'pdf417', 'aztec', 'code128']) {
      const { paths, answer } = await made(format, ['Café 5 € 日本']);
      expect(answer.warnings?.some((one) => /UTF-8/.test(one)), format).toBe(true);
      const [code] = codesOf(await read({ paths }));
      expect(code, format).toMatchObject({ format, text: 'Café 5 € 日本' });
      expect(code.note, format).toMatch(/UTF-8/);
    }
  });

  it('makes a long Data Matrix, PDF417 and Aztec', async () => {
    const text = 'The quick brown fox jumps over the lazy dog 0123456789. '.repeat(12);
    for (const [format, scale] of [['datamatrix', 3], ['pdf417', 2], ['aztec', 3]] as const) {
      const { paths } = await made(format, [text], { scale });
      expect(codesOf(await read({ paths, formats: [format] })), format).toMatchObject([{ format, text }]);
    }
  });
});

describe('check digits and completed texts', () => {
  it.each([
    ['ean13', '590123412345', '5901234123457'],
    ['ean13', '5901234123457', '5901234123457'],
    ['ean13', '000000000000', '0000000000000'],
    ['ean8', '9638507', '96385074'],
    ['ean8', '96385074', '96385074'],
    ['upca', '01234567890', '012345678905'],
    ['upca', '036000291452', '036000291452'],
    // UPC-E: the six digits of 042526 and the last one of them, 1, name the UPC-A code 04210000526.
    ['upce', '0425261', '04252614'],
    ['upce', '04252614', '04252614'],
    ['upce', '0123456', '01234565']
  ])('%s %s holds %s', async (format, text, encoded) => {
    const { result } = await made(format, [text]);
    expect(result?.files[0].text).toBe(encoded);
  });

  it('says in the assumptions that a digit was added, and not when none was', async () => {
    expect((await made('ean13', ['590123412345'])).answer.assumptions?.join(' ')).toMatch(/check digit/);
    expect((await made('ean13', ['5901234123457'])).answer.assumptions).toBeUndefined();
  });

  it('puts a 0 in front of an odd number of digits for ITF, and says so', async () => {
    const { result, answer } = await made('itf', ['1234567']);
    expect(result?.files[0].text).toBe('01234567');
    expect(answer.warnings?.join(' ')).toMatch(/0 was put in front: 01234567/);
    const [code] = codesOf(await read({ paths: [join(result!.folder, result!.files[0].file)] }));
    expect(code.text).toBe('01234567');
  });

  it('warns that a short ITF is not read by every reader, read_barcode included', async () => {
    const { result, answer, paths } = await made('itf', ['1234']);
    expect(result?.files[0].text).toBe('1234');
    expect(answer.warnings?.join(' ')).toMatch(/6 digits or more/);
    expect(codesOf(await read({ paths }))).toEqual([]);
  });

  it('refuses a wrong check digit, and says the right one', async () => {
    expect((await made('ean13', ['5901234123450'])).answer.error).toMatchObject({ code: 'INVALID_INPUT', message: 'The check digit is wrong: for 590123412345 it is 7, not 0', fix: 'Give 12 digits and it is added.' });
    expect((await made('ean8', ['96385075'])).answer.error?.message).toBe('The check digit is wrong: for 9638507 it is 4, not 5');
    expect((await made('upca', ['012345678900'])).answer.error?.message).toBe('The check digit is wrong: for 01234567890 it is 5, not 0');
    expect((await made('upce', ['04252610'])).answer.error?.message).toBe('The check digit is wrong: for 0425261 it is 4, not 0');
  });

  it('gives plain errors for the digit formats', async () => {
    expect((await made('ean13', ['123'])).answer.error?.message).toBe('EAN-13 needs 12 or 13 digits; the text has 3');
    expect((await made('ean13', ['59012341234a'])).answer.error?.message).toBe('EAN-13 takes digits only');
    expect((await made('upce', ['2425261'])).answer.error?.message).toMatch(/number system digit 0 or 1/);
    expect((await made('upce', ['042526'])).answer.error?.message).toMatch(/UPC-E needs 7 or 8 digits/);
    expect((await made('itf', ['12a4'])).answer.error?.message).toBe('Interleaved 2 of 5 (ITF) takes digits only');
  });

  it('refuses a Code 39 text with a character that it cannot write', async () => {
    const { answer } = await made('code39', ['abc']);
    expect(answer.error).toEqual({ code: 'INVALID_INPUT', message: 'Code 39 takes only digits, capital letters, space and - . $ / + %', fix: expect.any(String) });
    expect((await made('code93', ['a'])).answer.error?.message).toBe('Code 93 takes only digits, capital letters, space and - . $ / + %');
  });

  it('asks for the start and end letters of Codabar', async () => {
    expect((await made('codabar', ['12345'])).answer.error).toMatchObject({ code: 'INVALID_INPUT', message: expect.stringMatching(/start and an end letter/) });
  });

  it('says which text of a list is wrong', async () => {
    expect((await made('ean13', ['590123412345', '12'])).answer.error?.message).toBe('texts.1: EAN-13 needs 12 or 13 digits; the text has 2');
  });

  it('adds the two check characters of Code 93, so that it is read as a Code 93', async () => {
    const { paths } = await made('code93', ['ABC-123']);
    expect(codesOf(await read({ paths }))).toMatchObject([{ format: 'code93', text: 'ABC-123' }]);
  });
});

describe('too much data', () => {
  it.each([
    ['datamatrix', 'x'.repeat(2400), /3,116 digits.*1,556 bytes/],
    ['pdf417', 'x'.repeat(2000), /2,713 digits.*1,110 bytes/],
    ['aztec', 'x'.repeat(3200), /3,832 digits.*1,914 bytes/]
  ])('says the limits of %s', async (format, text, limits) => {
    const { answer } = await made(format, [text]);
    expect(answer.error).toMatchObject({ code: 'TOO_LARGE', message: expect.stringMatching(new RegExp(`^The text \\(${text.length} bytes\\) is too long for one`)), fix: expect.stringMatching(limits) });
  });

  it('holds what the limits say', async () => {
    expect((await made('datamatrix', ['1234567890'.repeat(300) + '123456'])).answer.error).toBeUndefined();
    expect((await made('pdf417', ['1234567890'.repeat(270)])).answer.error).toBeUndefined();
    expect((await made('aztec', ['1234567890'.repeat(380)])).answer.error).toBeUndefined();
  });
});

describe('create_barcode: the files and the settings', () => {
  it('writes one file for each text, with a name of its own, and never over a file', async () => {
    const cwd = tempFolder();
    const first = await create({ format: 'code128', texts: ['A1', 'B2', 'C 3'], output_dir: cwd }, cwd);
    expect((first.result as Made).files.map(({ file }) => file)).toEqual(['code128-1-A1.png', 'code128-2-B2.png', 'code128-3-C_3.png']);
    expect(readdirSync(cwd).sort()).toEqual(['code128-1-A1.png', 'code128-2-B2.png', 'code128-3-C_3.png']);
    const second = await create({ format: 'code128', texts: ['A1'], output_dir: cwd }, cwd);
    expect(second.error).toMatchObject({ code: 'FILE_ERROR', message: expect.stringMatching(/already exists/) });
    expect(readdirSync(cwd)).toHaveLength(3);
  });

  it('writes nothing, and asks for run-approved, without approval', async () => {
    const cwd = tempFolder();
    const answer = await call('create_barcode', { format: 'code128', texts: ['A'], output_dir: cwd }, { cwd });
    expect(answer.error?.code).toBe('NEEDS_APPROVAL');
    expect(readdirSync(cwd)).toEqual([]);
  });

  it('writes nothing when one text of the list is wrong', async () => {
    const cwd = tempFolder();
    const answer = await create({ format: 'ean8', texts: ['1234567', 'abc'], output_dir: cwd }, cwd);
    expect(answer.error?.code).toBe('INVALID_INPUT');
    expect(readdirSync(cwd)).toEqual([]);
  });

  it('refuses a folder that does not exist', async () => {
    const cwd = tempFolder();
    expect((await create({ format: 'ean8', texts: ['1234567'], output_dir: join(cwd, 'nothing') }, cwd)).error?.code).toMatch(/FILE_ERROR|REFUSED_PATH/);
  });

  it('makes 100 codes in one call, each of which reads back', async () => {
    const texts = Array.from({ length: 100 }, (_, i) => `${100000000000 + i * 7919}`);
    const { result, answer, paths } = await made('ean13', texts);
    expect(answer.error).toBeUndefined();
    expect(result?.count).toBe(100);
    expect(JSON.stringify(answer).length).toBeLessThan(20_000);
    // From 21 codes on, the answer holds the texts, in the order of the files.
    expect(result?.files).toBeUndefined();
    expect(result?.texts?.[3]).toBe(`${texts[3]}${checkOf(texts[3])}`);
    expect(basename(paths[3])).toBe(`ean13-004-${result!.texts![3]}.png`);
    expect(new Set(paths).size).toBe(100);
    expect(paths.every((path) => existsSync(path))).toBe(true);
    const back = await read({ paths: [paths[0], paths[57], paths[99]] });
    expect((back.untrusted_content as any[]).map(({ codes }) => codes[0].text)).toEqual([0, 57, 99].map((i) => result!.texts![i]));
    expect((await create({ format: 'ean13', texts: [...texts, '1'], output_dir: tempFolder() }, process.cwd())).error?.code).toBe('INVALID_INPUT');
  });

  it('scales the picture, and adds the margin on every side', async () => {
    const at = async (extra: object) => (await made('code128', ['SIZE'], extra)).result!.files[0];
    const base = await at({ scale: 1, margin: 0, height: 20 });
    const wide = await at({ scale: 2, margin: 0, height: 20 });
    expect(wide.width).toBe(base.width * 2);
    expect(wide.height).toBeGreaterThanOrEqual(base.height * 2 - 2);
    expect(wide.height).toBeLessThanOrEqual(base.height * 2 + 2);
    const margin = await at({ scale: 1, margin: 10, height: 20 });
    expect(margin.width).toBe(base.width + 20);
    expect(margin.height).toBe(base.height + 20);
    expect(base.height).toBeGreaterThanOrEqual(19);
    expect(base.height).toBeLessThanOrEqual(21);
  });

  it('writes the text under the bars on request', async () => {
    const plain = (await made('code128', ['TEXT'], { height: 30 })).result!.files[0];
    const withText = (await made('code128', ['TEXT'], { height: 30, include_text: true })).result!.files[0];
    expect(withText.height).toBeGreaterThan(plain.height);
    expect(withText.width).toBe(plain.width);
  });

  it('uses the error correction of PDF417 and Aztec, and the size of a Data Matrix', async () => {
    const text = 'Error correction 123456789';
    const at = async (format: string, extra: object) => (await made(format, [text], { scale: 2, ...extra })).result!.files[0].width;
    expect(await at('pdf417', { error_correction: 8 })).toBeGreaterThan(await at('pdf417', { error_correction: 0 }));
    expect(await at('aztec', { error_correction: 80 })).toBeGreaterThan(await at('aztec', { error_correction: 10 }));
    const small = await made('datamatrix', ['ABC']);
    const big = await made('datamatrix', ['ABC'], { size: '32x32' });
    expect(big.result!.files[0].width).toBeGreaterThan(small.result!.files[0].width);
    expect(codesOf(await read({ paths: big.paths }))).toMatchObject([{ text: 'ABC' }]);
    expect((await made('pdf417', [text], { error_correction: 9 })).answer.error?.message).toBe('For PDF417, error_correction goes from 0 to 8');
  });

  it('says when a setting is not used by the format, and still makes the code', async () => {
    const { answer } = await made('datamatrix', ['ABC'], { height: 30, include_text: true, error_correction: 3 });
    expect(answer.error).toBeUndefined();
    expect(answer.warnings).toEqual([WARNING, 'height is not used by Data Matrix, so it was ignored.', 'include_text is not used by Data Matrix, so it was ignored.', 'error_correction is not used by Data Matrix, so it was ignored.']);
    expect((await made('ean13', ['590123412345'], { size: '20x20' })).answer.warnings).toContain('size is not used by EAN-13, so it was ignored.');
  });

  it('has the warning in every answer', async () => {
    expect((await made('ean13', ['590123412345'])).answer.warnings).toEqual([WARNING]);
  });
});

describe('read_barcode', () => {
  /** A PNG of the grey pixels of a code that bwip-js made, moved on a larger white sheet. */
  async function sheet(parts: Array<{ path: string; x: number; y: number }>, width: number, height: number) {
    const grey = new Uint8Array(width * height).fill(255);
    for (const { path, x, y } of parts) {
      const part = await load(path);
      for (let row = 0; row < part.height; row++) grey.set(part.grey.subarray(row * part.width, (row + 1) * part.width), (y + row) * width + x);
    }
    return { width, height, grey };
  }

  it('reads several codes of one image, and only the first with all false', async () => {
    const cwd = tempFolder();
    const one = (await made('code128', ['First 123'], { scale: 2 })).paths[0];
    const two = (await made('code39', ['SECOND 456'], { scale: 2 })).paths[0];
    const three = (await made('aztec', ['Third 789'], { scale: 6 })).paths[0];
    const four = (await made('datamatrix', ['Fourth 012'], { scale: 6 })).paths[0];
    const image = await sheet([{ path: one, x: 20, y: 20 }, { path: two, x: 20, y: 300 }, { path: three, x: 892, y: 20 }, { path: four, x: 560, y: 380 }], 1200, 700);
    const path = join(cwd, 'sheet.png');
    writeFileSync(path, greyPng(image.width, image.height, image.grey));
    const all = await read({ paths: [path] });
    expect(codesOf(all).map(({ format, text }) => `${format}:${text}`).sort()).toEqual(['aztec:Third 789', 'code128:First 123', 'code39:SECOND 456', 'datamatrix:Fourth 012']);
    expect(all.result).toEqual({ images: 1, codes: 4, failed: 0 });
    const first = await read({ paths: [path], all: false });
    expect(codesOf(first)).toHaveLength(1);
  });

  it('reads a Data Matrix on a larger white page, wherever it is, and every code of a sheet of three with a Data Matrix', async () => {
    const cwd = tempFolder();
    const code = (await made('datamatrix', ['Third 789'], { scale: 4 })).paths[0];
    const one = (await made('code128', ['First 123'], { scale: 2 })).paths[0];
    const two = (await made('code39', ['SECOND 456'], { scale: 2 })).paths[0];
    const three = (await made('datamatrix', ['Third 789'], { scale: 6 })).paths[0];
    // A page of 700 x 640 pixels and the code in a corner, at the middle of a half, and at some other places: before, only the places
    // in the middle of a half or a quarter of the page were read (16 of 64 on a grid).
    for (const [x, y] of [[0, 0], [508, 448], [305, 0], [0, 305], [250, 100], [431, 211], [97, 380]]) {
      const image = await sheet([{ path: code, x, y }], 700, 640);
      const path = join(cwd, `page-${x}-${y}.png`);
      writeFileSync(path, greyPng(image.width, image.height, image.grey));
      expect(codesOf(await read({ paths: [path] })).map(({ format, text }) => `${format}:${text}`)).toEqual(['datamatrix:Third 789']);
    }
    const image = await sheet([{ path: one, x: 20, y: 20 }, { path: two, x: 20, y: 300 }, { path: three, x: 700, y: 400 }], 1200, 700);
    const path = join(cwd, 'sheet3.png');
    writeFileSync(path, greyPng(image.width, image.height, image.grey));
    expect(codesOf(await read({ paths: [path] })).map(({ format, text }) => `${format}:${text}`).sort()).toEqual(['code128:First 123', 'code39:SECOND 456', 'datamatrix:Third 789']);
  });

  it('gives an empty list and a note for an image with no code, not an error', async () => {
    const cwd = tempFolder();
    const path = join(cwd, 'blank.png');
    writeFileSync(path, greyPng(80, 60, new Uint8Array(80 * 60).fill(255)));
    const answer = await read({ paths: [path] });
    expect(answer.error).toBeUndefined();
    expect(answer.untrusted_content).toEqual([{ path, width: 80, height: 60, codes: [], note: expect.stringMatching(/^No barcode was found\..*read_qr/) }]);
    expect(answer.warnings).toContain(WARNING);
  });

  it('keeps a failing image from stopping the others, and says why it failed', async () => {
    const cwd = tempFolder();
    const good = (await made('ean13', ['590123412345'])).paths[0];
    const wide = join(cwd, 'wide.png');
    writeFileSync(wide, greyPng(4097, 1, new Uint8Array(4097).fill(255)));
    const text = join(cwd, 'notes.png');
    writeFileSync(text, 'not an image');
    const answer = await read({ paths: [good, join(cwd, 'missing.png'), wide, text, good] });
    const [a, missing, tooWide, notImage, b] = answer.untrusted_content as any[];
    expect(a.codes[0].text).toBe('5901234123457');
    expect(b.codes[0].text).toBe('5901234123457');
    expect(missing.error.code).toBe('FILE_ERROR');
    expect(tooWide.error).toMatchObject({ code: 'TOO_LARGE', message: expect.stringMatching(/4097 x 1 pixels.*at most 4096/) });
    expect(notImage.error.code).toBe('UNSUPPORTED');
    expect(answer.result).toEqual({ images: 5, codes: 2, failed: 3 });
  });

  it('refuses an unknown format name, and an empty list of paths', async () => {
    const { paths } = await made('code128', ['ABC']);
    const answer = await read({ paths, formats: ['qrcode'] });
    expect(answer.error).toMatchObject({ code: 'INVALID_INPUT' });
    expect(answer.error?.message).toMatch(/formats/);
    expect((await read({ paths, effort: 'extreme' })).error?.code).toBe('INVALID_INPUT');
    expect((await read({ paths: [] })).error?.code).toBe('INVALID_INPUT');
    expect((await read({ paths: Array(101).fill(paths[0]) })).error?.code).toBe('INVALID_INPUT');
  });

  it('looks only for the formats that it is asked for', async () => {
    const { paths } = await made('code128', ['ABC']);
    expect(codesOf(await read({ paths, formats: ['code39', 'ean13'] }))).toEqual([]);
    expect(codesOf(await read({ paths, formats: ['code128'] }))).toMatchObject([{ format: 'code128', text: 'ABC' }]);
  });

  /** A small bar code turned a quarter turn: only the retry ladder reads it. */
  async function hard(format = 'ean13', text = '590123412345') {
    const { paths } = await made(format, [text], { scale: 1, margin: 8, height: 40 });
    const turned = turn(await load(paths[0]));
    const path = join(tempFolder(), 'turned.png');
    writeFileSync(path, greyPng(turned.width, turned.height, turned.grey));
    return path;
  }

  it('reads a turned small code with effort normal, which says what it did, and not with fast', async () => {
    const path = await hard();
    expect(codesOf(await read({ paths: [path], effort: 'fast' }))).toEqual([]);
    const [code] = codesOf(await read({ paths: [path], effort: 'normal' }));
    expect(code).toMatchObject({ format: 'ean13', text: '5901234123457', check: 'ok' });
    expect(code.note).toMatch(/^Read after turning the image (90|270) degrees clockwise/);
    // Normal is the default.
    expect(codesOf(await read({ paths: [path] }))[0].text).toBe('5901234123457');
  });

  it('reads a code with modules of 1.2 pixels by making the image larger, and says so', async () => {
    // A code of 12 pixels for each module, shrunk by 10 as a far photo would: the bars are blurred and 1.2 pixels wide.
    const { paths } = await made('code128', ['SMALL ONE'], { scale: 12, height: 20 });
    const { width, height, grey } = await load(paths[0]);
    const [w, h] = [Math.floor(width / 10), Math.floor(height / 10)];
    const small = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sum = 0;
        for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) sum += grey[Math.min(height - 1, y * 10 - 1 + j) * width + Math.min(width - 1, x * 10 - 1 + i)] ?? 255;
        small[y * w + x] = sum / 144;
      }
    }
    const path = join(tempFolder(), 'far.png');
    writeFileSync(path, greyPng(w, h, small));
    expect(codesOf(await read({ paths: [path], effort: 'fast' }))).toEqual([]);
    expect(codesOf(await read({ paths: [path] }))).toMatchObject([{ format: 'code128', text: 'SMALL ONE', note: 'Read after making the image 2 times larger.' }]);
  });

  it('keeps the time of effort normal under its limit of 3 seconds, on an image that has no code', async () => {
    // Noise that looks a little like bars, in an image of 1500 x 1000 pixels.
    const [width, height] = [1500, 1000];
    const grey = new Uint8Array(width * height);
    let seed = 12345;
    for (let i = 0; i < grey.length; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      grey[i] = (seed >> 16) & 1 ? 20 : 235;
    }
    const path = join(tempFolder(), 'noise.png');
    writeFileSync(path, greyPng(width, height, grey));
    const start = Date.now();
    const answer = await read({ paths: [path], effort: 'normal' });
    const seconds = (Date.now() - start) / 1000;
    expect(answer.error).toBeUndefined();
    // 3 s and the end of the last step, and some room for a busy machine.
    expect(seconds).toBeLessThan(6);
    expect(codesOf(answer)).toEqual([]);
    const fast = Date.now();
    await read({ paths: [path], effort: 'fast' });
    expect((Date.now() - fast) / 1000).toBeLessThan(3);
  });

  it('reads white bars on a clear background', async () => {
    const { paths } = await made('code128', ['CLEAR 1']);
    const image = await load(paths[0]);
    // Colour type 4: grey and alpha. The paper is clear, the bars are white.
    const [width, height] = [image.width, image.height];
    const rows = Buffer.alloc((width * 2 + 1) * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const dark = image.grey[y * width + x] < 128;
        rows[y * (width * 2 + 1) + 1 + x * 2] = 255;
        rows[y * (width * 2 + 1) + 2 + x * 2] = dark ? 255 : 0;
      }
    }
    const header = Buffer.alloc(13);
    header.writeUInt32BE(width);
    header.writeUInt32BE(height, 4);
    header.set([8, 4, 0, 0, 0], 8);
    const path = join(tempFolder(), 'clear.png');
    writeFileSync(path, Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', new Uint8Array())]));
    expect(codesOf(await read({ paths: [path] }))).toMatchObject([{ text: 'CLEAR 1' }]);
  });

  it('gives the result of 20 images in one answer, one for each path in order', async () => {
    const texts = Array.from({ length: 20 }, (_, i) => `ITEM-${i}`);
    const { paths } = await made('code128', texts);
    const answer = await read({ paths });
    expect((answer.untrusted_content as any[]).map(({ path, codes }) => [path, codes[0].text])).toEqual(paths.map((path, i) => [path, texts[i]]));
  });

  it('writes the answer to a new file with output_path', async () => {
    const { paths, cwd } = await made('code128', ['TO FILE']);
    const output_path = join(cwd, 'answer.json');
    const answer = await call('read_barcode', { paths, output_path }, { cwd, approved: true });
    expect(answer.outputs).toEqual([output_path]);
    expect(JSON.parse(readFileSync(output_path, 'utf8'))[0].codes[0].text).toBe('TO FILE');
  });
});

describe('the barcode family in the catalog', () => {
  const { operations } = buildCatalog(families);
  it('has titles under 110 characters, examples, and marks both tools as reading files', () => {
    for (const name of ['read_barcode', 'create_barcode']) {
      expect(operations[name].family).toBe('barcode');
      expect(operations[name].title.length, name).toBeLessThan(110);
      expect(operations[name].readsFiles, name).toBe(true);
      expect(operations[name].example, name).toBeTruthy();
    }
  });
});
