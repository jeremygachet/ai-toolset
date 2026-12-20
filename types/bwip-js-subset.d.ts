// bwip-js 4.11.4 for Node, cut down to 12 formats (vendor/bwip-js). Only what the barcode tools call is typed here.
declare module '*/vendor/bwip-js/bwip-js.mjs' {
  /** The names of the 12 formats that this build knows. Another name gives the error bwipp.unknownEncoder. */
  export type Encoder =
    | 'ean13' | 'ean8' | 'upca' | 'upce' | 'code128' | 'code39' | 'code93' | 'interleaved2of5' | 'rationalizedCodabar'
    | 'datamatrix' | 'pdf417' | 'azteccode';

  export interface RenderOptions {
    bcid: Encoder | (string & {});
    text: string;
    /** Pixels for each module, horizontally and vertically. Default 2 in both. */
    scale?: number;
    scaleX?: number;
    scaleY?: number;
    /** Height of the bars in millimetres, for the one dimensional codes. */
    height?: number;
    width?: number;
    /** Space round the code, in pixels: the code has no quiet zone of its own. */
    paddingwidth?: number;
    paddingheight?: number;
    paddingleft?: number;
    paddingright?: number;
    paddingtop?: number;
    paddingbottom?: number;
    /** Without a background colour the PNG is transparent. */
    backgroundcolor?: string;
    barcolor?: string;
    /** Add the check character: Code 39, Code 93 (without it Code 93 has none), ITF. */
    includecheck?: boolean;
    includetext?: boolean;
    textxalign?: 'offleft' | 'left' | 'center' | 'right' | 'offright' | 'justify';
    textsize?: number;
    /** PDF417: 0 to 8. Aztec: percent. */
    eclevel?: number;
    /** PDF417: number of columns and height of a row. */
    columns?: number;
    rows?: number;
    rowheight?: number;
    /** Data Matrix: square or rectangle. Aztec: compact, full, rune. */
    format?: string;
    version?: string;
    rotate?: 'N' | 'R' | 'L' | 'I';
    parse?: boolean;
    [option: string]: string | number | boolean | undefined;
  }

  /** A PNG file. */
  export function toBuffer(options: RenderOptions): Promise<Buffer>;
  /** An SVG document. */
  export function toSVG(options: RenderOptions): string;
  export const BWIPJS_VERSION: string;
  export const BWIPP_VERSION: string;
  const bwipjs: { toBuffer: typeof toBuffer; toSVG: typeof toSVG; BWIPJS_VERSION: string; BWIPP_VERSION: string };
  export default bwipjs;
}
