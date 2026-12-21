/** The part of pako 1 that browser/shims/zlib.ts uses. */
declare module 'pako' {
  class Inflate {
    constructor(options?: { windowBits?: number });
    err: number;
    msg: string;
    ended: boolean;
    onData: (part: Uint8Array) => void;
    push(bytes: Uint8Array, end: boolean): boolean;
  }
  const pako: { Inflate: typeof Inflate; deflate(bytes: Uint8Array): Uint8Array };
  export default pako;
}
