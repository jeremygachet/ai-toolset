/** The part of node:zlib that the tools use, with pako, which pdf-lib already brings. */
import pako from 'pako';
import { Buffer } from './buffer';

const TABLE = Int32Array.from({ length: 256 }, (_, n) => {
  let value = n;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value;
});

export function crc32(bytes: Uint8Array): number {
  let crc = -1;
  for (const byte of bytes) crc = TABLE[(crc ^ byte) & 255] ^ (crc >>> 8);
  return ~crc >>> 0;
}

export const deflateSync = (bytes: Uint8Array): Uint8Array => pako.deflate(bytes);

/** The packing stream that bwip-js uses for its PNG images: all the data comes with end(), and goes out in one part. */
export function createDeflate() {
  const heard: Record<string, (value?: unknown) => void> = {};
  const stream = {
    on(event: string, listener: (value?: unknown) => void) {
      heard[event] = listener;
      return stream;
    },
    end(bytes: Uint8Array) {
      queueMicrotask(() => {
        try {
          heard.data?.(Buffer.from(deflateSync(bytes)));
        } catch (error) {
          heard.error?.(error);
          return;
        }
        heard.end?.();
      });
    }
  };
  return stream;
}

/** As in Node, data that is cut off has the code Z_BUF_ERROR, and more than maxOutputLength is refused before it fills the memory. */
export function inflateSync(bytes: Uint8Array, { maxOutputLength = Infinity } = {}): Uint8Array {
  const parts: Uint8Array[] = [];
  let length = 0;
  const inflator = new pako.Inflate({ windowBits: 15 });
  inflator.onData = (part: Uint8Array) => {
    length += part.length;
    if (length > maxOutputLength) throw Object.assign(new RangeError('The unpacked data is too long'), { code: 'ERR_BUFFER_TOO_LARGE' });
    parts.push(part);
  };
  inflator.push(bytes, false);
  if (inflator.err) throw Object.assign(new Error(inflator.msg || 'The data cannot be unpacked'), { code: inflator.err === -5 ? 'Z_BUF_ERROR' : 'Z_DATA_ERROR' });
  if (!inflator.ended) throw Object.assign(new Error('unexpected end of file'), { code: 'Z_BUF_ERROR' });
  const all = new Uint8Array(length);
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

export default { crc32, createDeflate, deflateSync, inflateSync, Z_DEFAULT_COMPRESSION: -1, Z_DEFAULT_STRATEGY: 0 };
