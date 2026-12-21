import { describe, expect, it } from 'vitest';
import { readImage } from '../../src/lib/image';
import { BarcodeFormat, readBarcodes } from '../../vendor/zxing-js-library/zxing-node.mjs';
import bwip from '../../vendor/bwip-js/bwip-js.mjs';

// The reader (the fork of zxing-js) and the writer (the 12 formats of bwip-js) are vendored. A code made by one and
// read by the other shows that both load, and that the fixes of the fork are in: before them UPC-E was never read,
// and a Codabar with a plus sign neither.

/** The image of a code, as the program reads a PNG: white background, and some space round the code. */
async function draw(bcid: string, text: string, extra: object = {}) {
  const png = await bwip.toBuffer({ bcid, text, scale: 3, paddingwidth: 10, paddingheight: 10, backgroundcolor: 'FFFFFF', ...extra });
  return readImage(new Uint8Array(png));
}

describe('vendored barcode reader and writer', () => {
  it.each([
    ['an EAN-13', 'ean13', '590123412345', BarcodeFormat.EAN_13, '5901234123457'],
    ['a UPC-E', 'upce', '04252614', BarcodeFormat.UPC_E, '04252614'],
    ['a Codabar with a plus sign', 'rationalizedCodabar', 'A+12-3B', BarcodeFormat.CODABAR, 'A+12-3B'],
    ['a Data Matrix', 'datamatrix', 'Hello, Data Matrix 123', BarcodeFormat.DATA_MATRIX, 'Hello, Data Matrix 123']
  ])('reads %s that bwip-js made', async (_name, bcid, text, format, expected) => {
    const { codes, timedOut } = readBarcodes(await draw(bcid, text));
    expect(timedOut).toBe(false);
    expect(codes.map((code) => [code.format, code.text])).toEqual([[format, expected]]);
  });

  it('reads two codes of one image, and none from a blank one', async () => {
    const [one, two] = await Promise.all([draw('code128', 'First 123'), draw('code39', 'SECOND 456')]);
    const [width, height] = [Math.max(one.width, two.width) + 40, one.height + two.height + 60];
    const grey = new Uint8Array(width * height).fill(255);
    for (let y = 0; y < one.height; y++) grey.set(one.grey.subarray(y * one.width, (y + 1) * one.width), (20 + y) * width + 20);
    for (let y = 0; y < two.height; y++) grey.set(two.grey.subarray(y * two.width, (y + 1) * two.width), (one.height + 40 + y) * width + 20);
    expect(readBarcodes({ width, height, grey }).codes.map((code) => code.text).sort()).toEqual(['First 123', 'SECOND 456']);
    expect(readBarcodes({ width: 50, height: 50, grey: new Uint8Array(2500).fill(255) }).codes).toEqual([]);
  });

  it('makes an SVG file, and has only the 12 formats', async () => {
    expect(bwip.toSVG({ bcid: 'ean8', text: '9638507' })).toMatch(/^<svg /);
    expect(() => bwip.toSVG({ bcid: 'qrcode', text: 'x' })).toThrow(/unknownEncoder.*qrcode/);
  });
});
