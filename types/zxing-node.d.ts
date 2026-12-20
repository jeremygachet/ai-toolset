// The Node build of zxing-js-library (vendor/zxing-js-library), the fork https://github.com/jeremygachet/zxing-js-library.
// Only what the barcode tools call is typed here.
declare module '*/vendor/zxing-js-library/zxing-node.mjs' {
  /** The numbers of the library. Names of the formats that the Node build reads. */
  export enum BarcodeFormat {
    AZTEC = 0,
    CODABAR = 1,
    CODE_39 = 2,
    CODE_93 = 3,
    CODE_128 = 4,
    DATA_MATRIX = 5,
    EAN_8 = 6,
    EAN_13 = 7,
    ITF = 8,
    PDF_417 = 10,
    UPC_A = 14,
    UPC_E = 15
  }

  export type Effort = 'fast' | 'normal' | 'thorough';

  /** An image in grey levels, one byte for each pixel, 0 is black, row after row. */
  export interface GreyImage {
    width: number;
    height: number;
    grey: Uint8Array | Uint8ClampedArray;
  }

  export interface Point {
    x: number;
    y: number;
  }

  export interface ReadOptions {
    /** Default: all 12 formats. A short list makes the read much faster. */
    formats?: BarcodeFormat[];
    /** fast: one pass. normal: also inverted, stretched, quarter turns, 2x. thorough: also 0.5x, 3x, turns by 15 degrees. Default normal. */
    effort?: Effort;
    /** Find every code of the image. Default true. */
    all?: boolean;
    /** The most time for one image, in milliseconds. Default 1000 for fast, 3000 for normal, 10000 for thorough. */
    timeLimitMs?: number;
    /** The most codes in one answer. Default 100. */
    maxCodes?: number;
  }

  /** What was done to the image before the code could be read. */
  export interface How {
    inverted: boolean;
    stretched: boolean;
    /** The binarizer of the whole image was used, not the local one. */
    histogram: boolean;
    /** A quarter turn clockwise, in degrees, that the image needed. */
    turned: 0 | 90 | 270;
    /** The image was made larger or smaller by this factor: 1 when not. */
    scaled: number;
    /** The image was turned by this angle, in degrees, with interpolation: 0 when not. Reads found this way are less sure. */
    rotated: number;
  }

  export interface FoundCode {
    format: BarcodeFormat;
    text: string;
    /** Corners, or for a one dimensional code the middle of the two ends, in pixels of the image given. */
    corners: Point[];
    how: How;
  }

  export interface ReadResult {
    codes: FoundCode[];
    /** The time limit was reached: codes may be missing. */
    timedOut: boolean;
  }

  export function readBarcodes(image: GreyImage, options?: ReadOptions): ReadResult;
}
