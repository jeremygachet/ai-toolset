import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import jsQR from 'jsqr';
import { describe, expect, it } from 'vitest';
import { readImage } from '../../src/lib/image';
import { call, tempFolder } from './helpers';

const create = (args: object, cwd: string) => call('create_qr', args, { cwd, approved: true });
const read = (path: string, cwd: string) => call('read_qr', { path }, { cwd });

/** Another reader than the one of read_qr, so that one mistake cannot hide the other. */
async function otherReader(path: string) {
  const { width, height, grey } = await readImage(new Uint8Array(readFileSync(path)));
  return jsQR(Uint8ClampedArray.from({ length: grey.length * 4 }, (_, i) => (i % 4 === 3 ? 255 : grey[i >> 2])), width, height);
}
async function made(text: string, settings: object = {}) {
  const cwd = tempFolder();
  const output_path = join(cwd, 'code.png');
  const answer = await create({ codes: [{ text, output_path }], ...settings }, cwd);
  return { cwd, output_path, answer, code: (answer.result as any)?.codes[0] };
}

const chunk = (type: string, data: Uint8Array) => {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length);
  head.write(type, 4, 'latin1');
  // The reader does not check the sums.
  return Buffer.concat([head, data, Buffer.alloc(4)]);
};
/** A PNG with the given rows, each with its filter byte. */
function png(width: number, height: number, depth: number, colour: number, rows: Uint8Array, { interlace = 0, extra = [] as Buffer[] } = {}) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header.set([depth, colour, 0, 0, interlace], 8);
  return new Uint8Array(Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', header), ...extra, chunk('IDAT', deflateSync(rows)), chunk('IEND', new Uint8Array())]));
}

describe('create_qr', () => {
  it.each([
    'https://jeremygachet.github.io',
    '0123456789',
    'ÉTÉ à Noël, 12 € 😀 日本語',
    'BEGIN:VCARD\nVERSION:3.0\nN:Dupont;Zoé\nTEL:+33 1 23 45 67 89\nEND:VCARD',
    ' spaces and a line break\r\n'
  ])('makes a code that two different readers read: %j', async (text) => {
    const { cwd, output_path, answer } = await made(text);
    expect(answer.outputs).toEqual([output_path]);
    expect((await read(output_path, cwd)).untrusted_content).toEqual([text]);
    expect((await otherReader(output_path))?.data).toBe(text);
  });
  it('makes version 1 from the example of the standard', async () => {
    // ISO/IEC 18004: 01234567 at level M fits in version 1. At the same size, level H also fits.
    expect((await made('01234567')).code).toEqual({ version: 1, error_correction: 'H', mask: expect.any(Number), pixels: 290 });
  });
  it('takes the smallest version at level M, and then the highest level that keeps this size', async () => {
    // Bytes that fit in version 1: 17 at L, 14 at M, 11 at Q, 7 at H (table 7 of the standard).
    const at = async (bytes: number) => (({ version, error_correction }) => `${version}${error_correction}`)((await made('a'.repeat(bytes))).code);
    expect(await Promise.all([7, 8, 11, 12, 14, 15].map(at))).toEqual(['1H', '1Q', '1Q', '1M', '1M', '2Q']);
    // Too long for level M in the largest version: level L.
    expect(await at(2331)).toBe('40M');
    expect(await at(2953)).toBe('40L');
  });
  it('keeps the version, level and mask that were given', async () => {
    const { code, output_path } = await made('hello', { version: 7, error_correction: 'Q', mask: 3 });
    expect(code).toMatchObject({ version: 7, error_correction: 'Q', mask: 3 });
    expect(await otherReader(output_path)).toMatchObject({ version: 7, data: 'hello' });
    expect((await made('hello', { version: 2 })).code).toMatchObject({ version: 2, error_correction: 'H' });
    expect((await made('hello', { error_correction: 'L' })).code).toMatchObject({ version: 1, error_correction: 'L' });
    for (let mask = 0; mask < 8; mask++) {
      const one = await made('hello', { mask });
      expect(one.code.mask).toBe(mask);
      expect((await read(one.output_path, one.cwd)).untrusted_content).toEqual(['hello']);
    }
  });
  it('says what to change when the text does not fit', async () => {
    expect((await made('a'.repeat(2954))).answer.error).toMatchObject({ code: 'TOO_LARGE', message: expect.stringContaining('too long for one QR code') });
    expect((await made('a'.repeat(18), { version: 1 })).answer.error).toMatchObject({ code: 'INVALID_INPUT', message: expect.stringContaining('version 1') });
    expect((await made('a'.repeat(15), { version: 1, error_correction: 'M' })).answer.error?.message).toContain('level M');
    expect((await made('a'.repeat(1274), { error_correction: 'H' })).answer.error).toMatchObject({ code: 'TOO_LARGE', message: expect.stringContaining('level H') });
    for (const settings of [{ version: 0 }, { version: 41 }, { error_correction: 'm' }, { mask: 8 }, { module_size: 0 }]) expect((await made('a', settings)).answer.error?.code).toBe('INVALID_INPUT');
    expect((await made('')).answer.error?.code).toBe('INVALID_INPUT');
  });
  it('makes several codes in one call, in PNG or SVG, all of them or none', async () => {
    const cwd = tempFolder();
    const codes = Array.from({ length: 30 }, (_, i) => ({ text: `https://example.com/${i}`, output_path: join(cwd, `${i}.png`) }));
    const answer = await create({ codes: [...codes, { text: 'vector', output_path: join(cwd, 'a.svg') }] }, cwd);
    expect(answer.outputs).toHaveLength(31);
    // 21 and 22 bytes: version 2 holds 26 at level M and 20 at level Q (table 7 of the standard).
    expect(answer.result).toEqual({ count: 31, sizes: [{ version: 2, error_correction: 'M', pixels: 330, count: 30 }, { version: 1, error_correction: 'H', pixels: 290, count: 1 }] });
    expect(await Promise.all(codes.map(async ({ output_path }) => (await read(output_path, cwd)).untrusted_content))).toEqual(codes.map(({ text }) => [text]));

    const fresh = join(cwd, 'new.png');
    for (const bad of [{ text: 'x', output_path: join(cwd, '0.png') }, { text: 'a'.repeat(3000), output_path: join(cwd, 'long.png') }, { text: 'x', output_path: join(cwd, 'x.jpg') }, { text: 'x', output_path: join(cwd, 'sub', 'x.png') }]) {
      expect((await create({ codes: [{ text: 'x', output_path: fresh }, bad] }, cwd)).error).toBeDefined();
      expect(() => readFileSync(fresh)).toThrow();
    }
    expect((await create({ codes: [{ text: 'x', output_path: fresh }, { text: 'y', output_path: fresh }] }, cwd)).error?.message).toContain('twice');
    expect((await create({ codes: [{ text: 'x', output_path: fresh }, { text: 'a'.repeat(3000), output_path: join(cwd, 'long.png') }] }, cwd)).error?.message).toContain('codes.1');
  });
  it('draws the same squares in SVG as in PNG', async () => {
    const cwd = tempFolder();
    const [png, svg] = ['a.png', 'a.svg'].map((name) => join(cwd, name));
    await create({ codes: [{ text: 'same', output_path: png }, { text: 'same', output_path: svg }], module_size: 1, margin: 4 }, cwd);
    const { width, height, grey } = await readImage(new Uint8Array(readFileSync(png)));
    const text = readFileSync(svg, 'utf8');
    expect(text).toContain(`viewBox="0 0 ${width} ${height}"`);
    const drawn = new Uint8Array(width * height).fill(255);
    for (const [, x, y, length] of text.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) drawn.fill(0, +y * width + +x, +y * width + +x + +length);
    expect(Buffer.from(drawn).equals(Buffer.from(grey))).toBe(true);
  });
  it('sets the size and the margin, and warns when the margin is smaller than the standard', async () => {
    expect((await made('a', { module_size: 3 })).code.pixels).toBe((21 + 8) * 3);
    const small = await made('a', { module_size: 3, margin: 1 });
    expect(small.code.pixels).toBe((21 + 2) * 3);
    expect(small.answer.warnings).toEqual([expect.stringContaining('margin')]);
    expect((await made('a')).answer.warnings).toBeUndefined();
  });
  it('gives advice that can be followed when the text is too long', async () => {
    const failure = async (text: string, settings: object) => (await made(text, settings)).answer.error!;
    const atMost = await failure('a'.repeat(3000), { version: 40 });
    expect(atMost).toMatchObject({ code: 'TOO_LARGE', fix: expect.not.stringContaining('larger') });
    expect((await failure('a'.repeat(3000), { error_correction: 'L' })).fix).not.toContain('lower');
    expect((await failure('a'.repeat(1300), { version: 40, error_correction: 'H' })).fix).toContain('lower');
    expect((await failure('a'.repeat(30), { version: 1 })).fix).not.toContain('lower');
    expect((await made('1'.repeat(7089))).code).toMatchObject({ version: 40, error_correction: 'L' });
    expect((await failure('1'.repeat(7090), {})).fix).toContain('7,089 digits');
  });
  it('needs approval to create a file', async () => {
    const cwd = tempFolder();
    expect((await call('create_qr', { codes: [{ text: 'a', output_path: join(cwd, 'a.png') }] }, { cwd })).error?.code).toBe('NEEDS_APPROVAL');
  });
});

describe('read_qr', () => {
  const fixture = (name: string) => join(process.cwd(), 'tests/fixtures/qr', name);
  const here = process.cwd();

  it('reads photos in JPEG, turned, dim and blurred', async () => {
    expect(await read(fixture('photo.jpg'), here)).toMatchObject({ result: { count: 1 }, untrusted_content: ['https://jeremygachet.github.io/'] });
  });
  it('reads a dense code turned by 45 degrees, which the first reader misses', async () => {
    expect((await read(fixture('turned.jpg'), here)).untrusted_content).toEqual([expect.stringMatching(/^(0123456789abcdef)+/)]);
  });
  it('reads every code of an image', async () => {
    const answer = await read(fixture('three.png'), here);
    expect(answer.result).toMatchObject({ count: 3 });
    expect([...(answer.untrusted_content as string[])].sort()).toEqual(['one', 'three', 'two']);
  });
  it('reads Japanese text in Kanji mode, and old codes that are not UTF-8', async () => {
    expect((await read(fixture('kanji.png'), here)).untrusted_content).toEqual(['点茗']);
    const latin = await read(fixture('latin1.png'), here);
    expect(latin).toMatchObject({ untrusted_content: ['Café Noël'], warnings: [expect.stringContaining('windows-1252')] });
  });
  it('keeps a byte order mark', async () => {
    const { cwd, output_path } = await made('\ufeffhé');
    expect((await read(output_path, cwd)).untrusted_content).toEqual(['\ufeffhé']);
  });
  /** Several codes on one image, each with its own size. */
  async function sheet(codes: Array<{ path: string; scale: number }>, columns: number) {
    const images = await Promise.all(codes.map(async ({ path, scale }) => ({ ...(await readImage(new Uint8Array(readFileSync(path)))), scale })));
    const cell = Math.max(...images.map(({ width, scale }) => width * scale)) + 8;
    const [width, height] = [cell * columns, cell * Math.ceil(codes.length / columns)];
    const rows = new Uint8Array((width + 1) * height).fill(255);
    for (let y = 0; y < height; y++) rows[y * (width + 1)] = 0;
    images.forEach((image, i) => {
      for (let y = 0; y < image.height * image.scale; y++) for (let x = 0; x < image.width * image.scale; x++) rows[(Math.floor(i / columns) * cell + y) * (width + 1) + 1 + (i % columns) * cell + x] = image.grey[Math.floor(y / image.scale) * image.width + Math.floor(x / image.scale)];
    });
    return png(width, height, 8, 0, rows);
  }
  it('reads all codes of a crowded sheet, also those with the same text', async () => {
    const { cwd, output_path } = await made('same', { module_size: 1 });
    const path = join(cwd, 'sheet.png');
    writeFileSync(path, await sheet(Array.from({ length: 100 }, () => ({ path: output_path, scale: 3 })), 10));
    expect(await read(path, cwd)).toMatchObject({ result: { count: 100 }, untrusted_content: Array(100).fill('same') });
  });
  it('reads a Kanji code and a small code next to others', async () => {
    const { cwd, output_path } = await made('small one', { module_size: 1 });
    const path = join(cwd, 'mixed.png');
    writeFileSync(path, await sheet([{ path: fixture('kanji.png'), scale: 1 }, { path: fixture('latin1.png'), scale: 1 }, { path: output_path, scale: 1 }, { path: output_path, scale: 6 }], 2));
    expect([...((await read(path, cwd)).untrusted_content as string[])].sort()).toEqual(['Café Noël', 'small one', 'small one', '点茗']);
  });
  it('says when not all texts fit in the answer', async () => {
    const { cwd, output_path } = await made('b'.repeat(2500), { module_size: 1 });
    const path = join(cwd, 'long.png');
    writeFileSync(path, await sheet(Array.from({ length: 8 }, () => ({ path: output_path, scale: 3 })), 4));
    const answer = await read(path, cwd);
    expect(answer.result).toMatchObject({ count: 8 });
    expect(answer.untrusted_content).toHaveLength(6);
    expect(answer.warnings).toEqual([expect.stringContaining('6 of the 8')]);
  });
  it('says that a web address was not opened', async () => {
    const { cwd, output_path } = await made('https://example.com');
    expect((await read(output_path, cwd)).warnings).toEqual([expect.stringContaining('not opened')]);
  });
  it('reads all forms of PNG', async () => {
    const { output_path, cwd } = await made('forms', { module_size: 2 });
    const { width, height, grey } = await readImage(new Uint8Array(readFileSync(output_path)));
    const dark = (x: number, y: number) => grey[y * width + x] < 128;
    const rows = (bytesPerRow: number, pixel: (row: Uint8Array, x: number, isDark: boolean) => void, w = width, h = height, at = dark) => {
      const all = new Uint8Array((bytesPerRow + 1) * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) pixel(all.subarray(y * (bytesPerRow + 1) + 1, (y + 1) * (bytesPerRow + 1)), x, at(x, y));
      return all;
    };
    const palette = [chunk('PLTE', Uint8Array.of(255, 255, 255, 0, 0, 90))];
    const forms: Record<string, Uint8Array> = {
      grey8: png(width, height, 8, 0, rows(width, (row, x, d) => void (row[x] = d ? 0 : 255))),
      grey16: png(width, height, 16, 0, rows(width * 2, (row, x, d) => void (row[x * 2] = d ? 10 : 250))),
      rgb: png(width, height, 8, 2, rows(width * 3, (row, x, d) => row.set(d ? [20, 0, 80] : [255, 250, 220], x * 3))),
      greyAlpha: png(width, height, 8, 4, rows(width * 2, (row, x, d) => row.set(d ? [0, 255] : [0, 0], x * 2))),
      rgbaWhiteOnNothing: png(width, height, 8, 6, rows(width * 4, (row, x, d) => row.set(d ? [0, 0, 0, 0] : [255, 255, 255, 255], x * 4))),
      palette1: png(width, height, 1, 3, rows(Math.ceil(width / 8), (row, x, d) => void (row[x >> 3] |= (d ? 1 : 0) << (7 - (x & 7)))), { extra: palette }),
      palette4: png(width, height, 4, 3, rows(Math.ceil(width / 2), (row, x, d) => void (row[x >> 1] |= (d ? 1 : 0) << (x & 1 ? 0 : 4))), { extra: palette }),
      paletteClear: png(width, height, 8, 3, rows(width, (row, x, d) => void (row[x] = d ? 1 : 0)), { extra: [chunk('PLTE', Uint8Array.of(0, 0, 0, 0, 0, 0)), chunk('tRNS', Uint8Array.of(0, 255))] }),
      interlaced: png(width, height, 8, 0, Buffer.concat([[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]].map(([x0, y0, dx, dy]) => {
        const [w, h] = [Math.ceil((width - x0) / dx), Math.ceil((height - y0) / dy)];
        return rows(w, (row, x, d) => void (row[x] = d ? 0 : 255), w, h, (x, y) => dark(x0 + x * dx, y0 + y * dy));
      })), { interlace: 1 })
    };
    const found: Record<string, unknown> = {};
    for (const [name, bytes] of Object.entries(forms)) {
      const path = join(cwd, `${name}.png`);
      writeFileSync(path, bytes);
      found[name] = (await read(path, cwd)).untrusted_content;
    }
    expect(found).toEqual(Object.fromEntries(Object.keys(forms).map((name) => [name, ['forms']])));
  });
  it('undoes the five filters of PNG', async () => {
    // The rows 10 20 30 / 13 25 31 written with each filter, by hand.
    const forms = { none: [0, 13, 25, 31], sub: [1, 13, 12, 6], up: [2, 3, 5, 1], average: [3, 8, 9, 4], paeth: [4, 3, 5, 1] };
    for (const [name, second] of Object.entries(forms)) {
      const { grey } = await readImage(png(3, 2, 8, 0, Uint8Array.of(0, 10, 20, 30, ...second)));
      expect([...grey], name).toEqual([10, 20, 30, 13, 25, 31]);
    }
  });
  it('reads a code with one pixel for each square', async () => {
    const { cwd, output_path } = await made('tiny', { module_size: 1 });
    expect((await read(output_path, cwd)).untrusted_content).toEqual(['tiny']);
  });
  it('reads a very large image', async () => {
    const { cwd, output_path } = await made('a'.repeat(200), { module_size: 40, margin: 20 });
    const answer = await read(output_path, cwd);
    expect((answer.result as any).width).toBeGreaterThan(3500);
    expect(answer.untrusted_content).toEqual(['a'.repeat(200)]);
  });
  it('explains what is wrong with the file', async () => {
    const cwd = tempFolder();
    const failure = async (bytes: Uint8Array | string) => {
      const path = join(cwd, 'file.png');
      writeFileSync(path, bytes);
      return (await read(path, cwd)).error;
    };
    const white = new Uint8Array(101 * 100).fill(255);
    for (let y = 0; y < 100; y++) white[y * 101] = 0;
    expect(await failure(png(100, 100, 8, 0, white))).toMatchObject({ code: 'INVALID_INPUT', message: expect.stringContaining('No QR code') });
    expect(await failure('GIF89a....')).toMatchObject({ code: 'UNSUPPORTED', message: expect.stringContaining('GIF') });
    expect(await failure('RIFF....WEBPVP8 ')).toMatchObject({ code: 'UNSUPPORTED', message: expect.stringContaining('WebP') });
    expect(await failure('<svg xmlns="http://www.w3.org/2000/svg"/>')).toMatchObject({ code: 'UNSUPPORTED', message: expect.stringContaining('SVG') });
    expect(await failure('%PDF-1.7')).toMatchObject({ code: 'UNSUPPORTED', message: expect.stringContaining('PDF') });
    expect(await failure('hello')).toMatchObject({ code: 'UNSUPPORTED' });
    expect(await failure('')).toMatchObject({ code: 'UNSUPPORTED' });
    // Damaged files, and one that says it is enormous.
    const good = new Uint8Array(readFileSync(fixture('three.png')));
    const photo = new Uint8Array(readFileSync(fixture('photo.jpg')));
    for (const bytes of [good.slice(0, 20), good.slice(0, 60), png(100, 100, 8, 0, white.slice(0, 500)), png(100, 100, 3, 0, white), png(0, 5, 8, 0, white), png(100, 100, 8, 3, white), photo.slice(0, 40)]) {
      expect((await failure(bytes))?.message).toContain('damaged');
    }
    expect((await failure(photo.slice(0, photo.length / 3)))?.message).toContain('end of this image file is missing');
    expect(await failure(png(60_000, 60_000, 8, 2, new Uint8Array(10)))).toMatchObject({ code: 'TOO_LARGE' });
  });
});
