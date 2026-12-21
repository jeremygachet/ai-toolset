import { crc32, deflateSync, inflateSync } from 'node:zlib';
import { ToolError } from './operation';
import { invalid } from './validate';

export interface GreyImage {
  width: number;
  height: number;
  /** One byte for each pixel, 0 is black. */
  grey: Uint8Array;
  /** Some pixels let the background through. */
  hasClearPixels: boolean;
  /** The end of the file is missing, so the lower part may be grey. */
  isCut?: boolean;
}

const MAX_PIXELS = 100_000_000;
const PNG_START = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const DEPTHS: Record<number, number[]> = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
/** First column, first row and steps of the seven passes of an interlaced PNG. */
const PASSES = [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]];

const damaged = (what: string) => invalid(`The image is damaged: ${what}`, 'Give another copy of the image.');

function checkSize(width: number, height: number): void {
  if (!width || !height) throw damaged('it has no size');
  if (width * height > MAX_PIXELS) throw new ToolError('TOO_LARGE', `The image has ${width} x ${height} pixels; the limit is ${MAX_PIXELS / 1_000_000} million pixels`, 'Give a smaller image.');
}

const luma = (red: number, green: number, blue: number) => (red + 2 * green + blue) >> 2;

/** Undoes the filters of the rows, in place. Every row starts with the number of its filter. */
function unfilter(data: Uint8Array, start: number, rowBytes: number, rows: number, step: number): void {
  for (let y = 0; y < rows; y++) {
    const row = start + y * (rowBytes + 1);
    const filter = data[row];
    if (filter > 4) throw damaged('a row has an unknown filter');
    if (filter === 0) continue;
    for (let i = row + 1; i <= row + rowBytes; i++) {
      const left = i - step > row ? data[i - step] : 0;
      const up = y ? data[i - rowBytes - 1] : 0;
      if (filter === 1) data[i] += left;
      else if (filter === 2) data[i] += up;
      else if (filter === 3) data[i] += (left + up) >> 1;
      else {
        const corner = y && i - step > row ? data[i - rowBytes - 1 - step] : 0;
        const [toLeft, toUp, toCorner] = [Math.abs(up - corner), Math.abs(left - corner), Math.abs(left + up - 2 * corner)];
        data[i] += toLeft <= toUp && toLeft <= toCorner ? left : toUp <= toCorner ? up : corner;
      }
    }
  }
}

function readPng(bytes: Uint8Array, background: number): GreyImage {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts: Uint8Array[] = [];
  let palette: Uint8Array | undefined;
  let clear: Uint8Array | undefined;
  for (let at = 8; at + 12 <= bytes.length; ) {
    const length = view.getUint32(at);
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    const data = bytes.subarray(at + 8, at + 8 + length);
    if (type === 'IDAT') parts.push(data);
    else if (type === 'PLTE') palette = data;
    else if (type === 'tRNS') clear = data;
    else if (type === 'IEND') break;
    at += 12 + length;
  }
  if (bytes.length < 33) throw damaged('it has no header');
  const [width, height] = [view.getUint32(16), view.getUint32(20)];
  const [depth, colour, , , interlace] = bytes.subarray(24, 29);
  checkSize(width, height);
  if (!DEPTHS[colour]?.includes(depth) || interlace > 1) throw damaged('its colour format does not exist');
  if (colour === 3 && !palette) throw damaged('its palette is missing');

  const channels = CHANNELS[colour];
  const rowLength = (columns: number) => Math.ceil((columns * channels * depth) / 8);
  const passes = (interlace ? PASSES : [[0, 0, 1, 1]])
    .map(([x, y, dx, dy]) => ({ x, y, dx, dy, columns: Math.ceil((width - x) / dx), rows: Math.ceil((height - y) / dy) }))
    .filter(({ columns, rows }) => columns > 0 && rows > 0);
  const size = passes.reduce((sum, { columns, rows }) => sum + rows * (rowLength(columns) + 1), 0);
  let data: Uint8Array;
  try {
    data = inflateSync(Buffer.concat(parts), { maxOutputLength: size });
  } catch {
    throw damaged('its pixels cannot be unpacked');
  }
  if (data.length < size) throw damaged('pixels are missing');

  const grey = new Uint8Array(width * height);
  let hasClearPixels = false;
  const over = (value: number, alpha: number) => {
    if (alpha < 255) hasClearPixels = true;
    return Math.round((value * alpha + background * (255 - alpha)) / 255);
  };
  // With 16 bits, the first byte is enough. The one clear colour of an image without alpha is compared the same way.
  const sampleBytes = depth === 16 ? 2 : 1;
  const step = channels * sampleBytes;
  const key = clear && (colour === 0 || colour === 2) && clear.length >= channels * 2 ? Array.from({ length: channels }, (_, i) => clear[i * 2 + (depth === 16 ? 0 : 1)]) : undefined;
  const isKey = (...samples: number[]) => key !== undefined && samples.every((sample, i) => sample === key[i]);
  const most = 2 ** Math.min(depth, 8) - 1;
  // All values of one sample are known in advance: the palette, or the shades of grey.
  const shades = colour === 3 || colour === 0 ? Uint8Array.from({ length: most + 1 }, (_, i) => {
    if (colour === 0) return isKey(i) ? over(0, 0) : (i * 255) / most;
    const [red = 0, green = 0, blue = 0] = palette!.subarray(i * 3, i * 3 + 3);
    return over(luma(red, green, blue), clear?.[i] ?? 255);
  }) : undefined;

  let start = 0;
  for (const { x, y, dx, dy, columns, rows } of passes) {
    const rowBytes = rowLength(columns);
    unfilter(data, start, rowBytes, rows, Math.max(1, step * (depth < 8 ? 0 : 1)));
    for (let row = 0; row < rows; row++, start += rowBytes + 1) {
      let to = (y + row * dy) * width + x;
      for (let column = 0, at = start + 1; column < columns; column++, to += dx, at += step) {
        if (shades) {
          if (depth < 8) {
            const bit = column * depth;
            grey[to] = shades[(data[start + 1 + (bit >> 3)] >> (8 - depth - (bit & 7))) & most];
          } else grey[to] = shades[data[at]];
        } else if (colour === 4) grey[to] = over(data[at], data[at + sampleBytes]);
        else {
          const [red, green, blue] = [data[at], data[at + sampleBytes], data[at + 2 * sampleBytes]];
          const value = luma(red, green, blue);
          grey[to] = colour === 6 ? over(value, data[at + 3 * sampleBytes]) : key && isKey(red, green, blue) ? over(0, 0) : value;
        }
      }
    }
  }
  return { width, height, grey, hasClearPixels };
}

/** The size of a JPEG stands in its frame header. It is checked before the memory is taken. */
function jpegSize(bytes: Uint8Array): [width: number, height: number] {
  for (let at = 2; at + 9 < bytes.length; ) {
    if (bytes[at] !== 0xff) at++;
    else {
      const marker = bytes[at + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return [(bytes[at + 7] << 8) | bytes[at + 8], (bytes[at + 5] << 8) | bytes[at + 6]];
      at += marker === 0xff ? 1 : marker === 0 || marker === 1 || (marker >= 0xd0 && marker <= 0xd8) ? 2 : 2 + ((bytes[at + 2] << 8) | bytes[at + 3]);
    }
  }
  throw damaged('it has no header');
}

async function readJpeg(bytes: Uint8Array): Promise<GreyImage> {
  checkSize(...jpegSize(bytes));
  const { JpegImage } = await import('pdfjs-dist/legacy/image_decoders/pdf.image_decoders.min.mjs');
  try {
    const image = new JpegImage();
    image.parse(bytes);
    const { width, height } = image;
    const colours = image.getData({ width, height, forceRGB: true });
    const grey = new Uint8Array(width * height);
    for (let i = 0, at = 0; i < grey.length; i++, at += 3) grey[i] = luma(colours[at], colours[at + 1], colours[at + 2]);
    // The last part starts with FF DA and the file ends with FF D9.
    const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length);
    return { width, height, grey, hasClearPixels: false, isCut: data.lastIndexOf('ffd9', undefined, 'hex') < data.lastIndexOf('ffda', undefined, 'hex') };
  } catch (error) {
    throw damaged((error as Error).message);
  }
}

/** The name of a format that is not read, from the first bytes of the file. */
function otherFormat(bytes: Uint8Array): string {
  const start = String.fromCharCode(...bytes.subarray(0, 400));
  const found = [
    [/^GIF8/, 'a GIF image'],
    [/^RIFF[^]{4}WEBP/, 'a WebP image'],
    [/^BM/, 'a BMP image'],
    [/^(II\*\0|MM\0\*)/, 'a TIFF image'],
    [/^[^]{4}ftyp(hei|hev|mif|msf)/, 'a HEIC image'],
    [/^[^]{4}ftypavi/, 'an AVIF image'],
    [/^%PDF/, 'a PDF file'],
    [/<svg[\s>]/i, 'an SVG drawing']
  ].find(([pattern]) => (pattern as RegExp).test(start));
  return (found?.[1] as string) ?? 'not an image that is known here';
}

/** The pixels of a PNG or JPEG file, as shades of grey. Clear pixels are drawn over the background: 255 is white. */
export async function readImage(bytes: Uint8Array, background = 255): Promise<GreyImage> {
  if (PNG_START.every((byte, i) => bytes[i] === byte)) return readPng(bytes, background);
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return readJpeg(bytes);
  throw new ToolError('UNSUPPORTED', `The file is ${otherFormat(bytes)}; only PNG and JPEG images are read`, 'Save the image as PNG or JPEG, or take a screenshot of it.');
}

/** A black and white PNG with square modules: one bit for each pixel. */
export function writePng(isDark: (column: number, row: number) => boolean, modules: number, scale: number): Uint8Array {
  const pixels = modules * scale;
  const rowBytes = Math.ceil(pixels / 8) + 1;
  // Filter 2 says "the same as the row above" with zeros, which leaves almost nothing to pack.
  const rows = new Uint8Array(rowBytes * pixels).fill(0);
  let above = new Uint8Array(rowBytes);
  for (let row = 0; row < modules; row++) {
    const line = new Uint8Array(rowBytes);
    for (let x = 0; x < pixels; x++) if (!isDark(Math.floor(x / scale), row)) line[1 + (x >> 3)] |= 128 >> (x & 7);
    for (let i = 1; i < rowBytes; i++) rows[row * scale * rowBytes + i] = line[i] - above[i];
    for (let y = row * scale; y < (row + 1) * scale; y++) rows[y * rowBytes] = 2;
    above = line;
  }
  const chunk = (type: string, data: Uint8Array) => {
    const part = Buffer.alloc(data.length + 12);
    part.writeUInt32BE(data.length);
    part.write(type, 4, 'latin1');
    part.set(data, 8);
    part.writeUInt32BE(crc32(part.subarray(4, data.length + 8)), data.length + 8);
    return part;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(pixels);
  header.writeUInt32BE(pixels, 4);
  header[8] = 1;
  return new Uint8Array(Buffer.concat([Uint8Array.from(PNG_START), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', new Uint8Array())]));
}
