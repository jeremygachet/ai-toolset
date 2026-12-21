import { crc32, deflateSync } from 'node:zlib';

/** One PNG chunk. The sums are zero unless asked for: the reader under test does not check them. */
export const pngChunk = (type: string, data: Uint8Array, crc = false) => {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length);
  head.write(type, 4, 'latin1');
  const sum = Buffer.alloc(4);
  if (crc) sum.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type), data])));
  return Buffer.concat([head, data, sum]);
};

/** A PNG with the given rows, each with its filter byte. */
export function makePng(width: number, height: number, depth: number, colour: number, rows: Uint8Array, { interlace = 0, extra = [] as Buffer[], crc = false } = {}): Uint8Array {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header.set([depth, colour, 0, 0, interlace], 8);
  return new Uint8Array(Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), pngChunk('IHDR', header, crc), ...extra, pngChunk('IDAT', deflateSync(rows), crc), pngChunk('IEND', new Uint8Array(), crc)]));
}
