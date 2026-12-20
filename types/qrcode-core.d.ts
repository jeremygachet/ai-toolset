// The part of qrcode that calculates a code, without its drawing and its PNG package.
declare module 'qrcode/lib/core/qrcode.js' {
  import type { QRCode, QRCodeOptions } from 'qrcode';
  export function create(text: string, options: QRCodeOptions): QRCode;
  const all: { create: typeof create };
  export default all;
}
