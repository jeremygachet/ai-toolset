import type { GreyImage } from '../lib/image';
import { type Context, type Family, type OutputFile, ToolError } from '../lib/operation';

type Level = 'L' | 'M' | 'Q' | 'H';
/** From the strongest to the weakest correction. */
const LEVELS: Level[] = ['H', 'Q', 'M', 'L'];
/** The empty edge that the standard asks for, in modules. */
const STANDARD_MARGIN = 4;

interface Settings {
  version?: number;
  error_correction?: Level;
  mask?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
}

/** Through default: in the built program, a package in the older module format has no other exports. */
const encoder = async () => (await import('qrcode/lib/core/qrcode.js')).default;
type Encoder = Awaited<ReturnType<typeof encoder>>;

/**
 * Makes one code. Without settings: the smallest version at level M, then the strongest correction that
 * keeps this size. Level L is only used when nothing else can hold the text.
 */
function encode({ create }: Encoder, text: string, { version, error_correction, mask }: Settings) {
  const attempt = (level: Level, size?: number, maskPattern: Settings['mask'] = 0) => {
    try {
      return create(text, { errorCorrectionLevel: level, version: size, maskPattern });
    } catch (error) {
      if (/amount of data/.test((error as Error).message)) return undefined;
      throw error;
    }
  };
  const first = error_correction ? attempt(error_correction, version) : version ? undefined : (attempt('M') ?? attempt('L'));
  const size = version ?? first?.version;
  const level = error_correction ?? (size && LEVELS.find((one) => attempt(one, size)));
  if (!size || !level || (error_correction && !first)) {
    const bytes = new TextEncoder().encode(text).length;
    const atLevel = error_correction ? ` at level ${error_correction}` : '';
    const lower = error_correction && error_correction !== 'L' ? ', or a lower error_correction' : '';
    if (attempt('L') === undefined || version === 40 || !version) {
      throw new ToolError('TOO_LARGE', `The text (${bytes} bytes) is too long for one QR code${atLevel}`, `Shorten the text or cut it into several codes${lower}. The most at level L is 7,089 digits, 4,296 capital letters and digits, or 2,953 bytes of other text.`);
    }
    throw new ToolError('INVALID_INPUT', `The text (${bytes} bytes) does not fit in version ${version}${atLevel}`, `Leave version out for the smallest one that fits, or give a larger one${lower}.`);
  }
  // With no mask given, the encoder compares all eight, which is the slow part.
  return create(text, { errorCorrectionLevel: level, version: size, ...(mask !== undefined && { maskPattern: mask }) });
}

function drawSvg(isDark: (column: number, row: number) => boolean, modules: number, scale: number): Uint8Array {
  let path = '';
  for (let row = 0; row < modules; row++) {
    for (let column = 0; column < modules; column++) {
      let end = column;
      while (end < modules && isDark(end, row)) end++;
      if (end > column) path += `M${column} ${row}h${end - column}v1h-${end - column}z`;
      column = end;
    }
  }
  const size = modules * scale;
  return new TextEncoder().encode(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${modules} ${modules}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${modules}v${modules}H0z"/><path d="${path}"/></svg>\n`
  );
}

/** Above this number of codes, the answer counts them by settings, so that a long list of files still fits. */
const SHORT_LIST = 20;

function summary(made: Array<{ version: number; error_correction: Level; mask: number; pixels: number }>) {
  if (made.length <= SHORT_LIST) return { count: made.length, codes: made };
  const sizes = new Map<string, { version: number; error_correction: Level; pixels: number; count: number }>();
  for (const { version, error_correction, pixels } of made) {
    const key = `${version}${error_correction}`;
    sizes.set(key, { version, error_correction, pixels, count: (sizes.get(key)?.count ?? 0) + 1 });
  }
  return { count: made.length, sizes: [...sizes.values()] };
}

/** The largest side that the reader takes. */
const MAX_SIDE = 4096;

/** Averages squares of pixels, or repeats each pixel when the factor is below 1. */
function resize({ width, height, grey }: GreyImage, factor: number): GreyImage {
  const [w, h] = [Math.max(1, Math.floor(width / factor)), Math.max(1, Math.floor(height / factor))];
  const out = new Uint8Array(w * h);
  const step = Math.max(1, Math.floor(factor));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [left, top] = [Math.floor(x * factor), Math.floor(y * factor)];
      let sum = 0;
      for (let j = 0; j < step; j++) for (let i = 0; i < step; i++) sum += grey[(top + j) * width + left + i];
      out[y * w + x] = sum / (step * step);
    }
  }
  return { width: w, height: h, grey: out, hasClearPixels: false };
}

/** The encodings that a code can name (ECI numbers of the standard). Without a name, the reader gives 26. */
const ENCODINGS: Record<number, string> = {
  1: 'iso-8859-1', 2: 'ibm437', 3: 'iso-8859-1', 4: 'iso-8859-2', 5: 'iso-8859-3', 6: 'iso-8859-4', 7: 'iso-8859-5', 8: 'iso-8859-6', 9: 'iso-8859-7', 10: 'iso-8859-8', 11: 'iso-8859-9', 13: 'iso-8859-11',
  15: 'iso-8859-13', 16: 'iso-8859-14', 17: 'iso-8859-15', 18: 'iso-8859-16', 20: 'shift_jis', 21: 'windows-1250', 22: 'windows-1251', 23: 'windows-1252', 24: 'windows-1256', 25: 'utf-16be', 26: 'utf-8', 28: 'big5', 29: 'gbk', 30: 'euc-kr'
};

interface Point {
  x: number;
  y: number;
}

/** Paints a square with four corners white, so that the next pass finds the other codes. */
function erase({ width, height, grey }: GreyImage, corners: Point[]): void {
  const top = Math.max(0, Math.floor(Math.min(...corners.map(({ y }) => y))));
  const bottom = Math.min(height - 1, Math.ceil(Math.max(...corners.map(({ y }) => y))));
  for (let y = top; y <= bottom; y++) {
    let [from, to] = [Infinity, -Infinity];
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % corners.length];
      if (Math.min(a.y, b.y) > y + 1 || Math.max(a.y, b.y) < y - 1) return;
      const part = a.y === b.y ? 0 : Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y)));
      const xs = a.y === b.y ? [a.x, b.x] : [a.x + part * (b.x - a.x)];
      from = Math.min(from, ...xs);
      to = Math.max(to, ...xs);
    });
    if (from <= to) grey.fill(255, y * width + Math.max(0, Math.floor(from)), y * width + Math.min(width, Math.max(0, Math.ceil(to) + 1)));
  }
}

/** Whether three corner squares look like those of one real code: the same size, at the same distance, at a right angle. */
function looksReal({ tl, tr, bl }: Record<'tl' | 'tr' | 'bl', Point & { moduleSize: number }>): boolean {
  const sizes = [tl, tr, bl].map(({ moduleSize }) => moduleSize);
  const [right, down] = [tr, bl].map(({ x, y }) => ({ x: x - tl.x, y: y - tl.y }));
  const [across, along] = [Math.hypot(right.x, right.y), Math.hypot(down.x, down.y)];
  return Math.max(...sizes) < 1.3 * Math.min(...sizes) && Math.max(across, along) < 1.3 * Math.min(across, along) && Math.abs(right.x * down.x + right.y * down.y) < 0.3 * across * along;
}

/** A crowded sheet takes many passes. After this time, what was found is given with a warning. */
const MAX_SEARCH_MS = 20_000;

/** The texts of all codes in an image. The codes are erased from the image as they are found. */
async function find(image: GreyImage): Promise<{ texts: string[]; guessed: boolean; stopped: boolean }> {
  const { decodeQRBatch } = await import('../../vendor/paulmillr-qr/decode.js');
  const longest = Math.max(image.width, image.height);
  const found: Array<{ text: string; corners: Point[] }> = [];
  const end = Date.now() + MAX_SEARCH_MS;
  let guessed = false;
  let hasUnreadCode = false;

  /** Keeps a code and erases it. False when it is the same one again. */
  const keep = (text: string, corners: Point[]): boolean => {
    const centre = (points: Point[]) => [points.reduce((sum, { x }) => sum + x / 4, 0), points.reduce((sum, { y }) => sum + y / 4, 0)];
    const [x, y] = centre(corners);
    const isAgain = found.some((one) => {
      const [otherX, otherY] = centre(one.corners);
      return one.text === text && Math.hypot(x - otherX, y - otherY) < Math.hypot(one.corners[0].x - one.corners[1].x, one.corners[0].y - one.corners[1].y) / 2;
    });
    erase(image, corners);
    if (!isAgain) found.push({ text, corners });
    return !isAgain;
  };
  const textDecoder = (bytes: Uint8Array, eci = 26) => {
    try {
      return new TextDecoder(ENCODINGS[eci], { fatal: eci === 26, ignoreBOM: true }).decode(bytes);
    } catch {
      // Not UTF-8, and the code does not name its encoding: many old programs wrote Western European text.
      guessed = true;
      return new TextDecoder('windows-1252').decode(bytes);
    }
  };

  // The whole image first, then larger for small codes, and smaller for noisy photos.
  const larger = Math.min(3, MAX_SIDE / longest);
  const factors = [Math.max(1, Math.ceil(longest / MAX_SIDE)), ...(larger >= 1.5 ? [1 / larger] : []), ...(longest > 1_000 ? [Math.ceil(longest / 1_000)] : [])];
  for (const factor of new Set(factors)) {
    for (let isNew = true; isNew && Date.now() < end; ) {
      isNew = false;
      const { width, height, grey } = factor === 1 ? image : resize(image, factor);
      const places: Array<{ text: string; corners: Point[] }> = [];
      await decodeQRBatch([{ width, height, data: grey }], {
        format: 'I420',
        effort: Infinity,
        // Extra attempts are worth more while nothing is found.
        timeLimit: found.length ? 150 : 600,
        maxSize: { width, height },
        textDecoder,
        pointsOnDetect: (points, text) => {
          if (typeof text === 'string') places.push({ text, corners: points.outline.map(({ x, y }) => ({ x: x * factor, y: y * factor })) });
          else hasUnreadCode ||= looksReal(points);
        }
      });
      for (const { text, corners } of places) if (keep(text, corners)) isNew = true;
    }
  }

  // A second reader, slower, which also knows the Kanji mode and reads some turned codes better.
  if (!found.length || hasUnreadCode) {
    const { default: jsQR } = await import('jsqr');
    // It is very slow on noise, so it only gets a large image when nothing was read but something looks like a code.
    const most = hasUnreadCode && !found.length ? 1_400 : 800;
    const factor = longest > most ? longest / most : longest > 500 ? 1 : 1 / 3;
    for (let isNew = true; isNew && Date.now() < end; ) {
      isNew = false;
      const { width, height, grey } = factor === 1 ? image : resize(image, factor);
      const pixels = new Uint8ClampedArray(grey.length * 4).fill(255);
      for (let i = 0; i < grey.length; i++) pixels.fill(grey[i], i * 4, i * 4 + 3);
      const one = jsQR(pixels, width, height, { inversionAttempts: 'attemptBoth' });
      if (one?.data) {
        const { topLeftCorner, topRightCorner, bottomRightCorner, bottomLeftCorner } = one.location;
        isNew = keep(one.data, [topLeftCorner, topRightCorner, bottomRightCorner, bottomLeftCorner].map(({ x, y }) => ({ x: x * factor, y: y * factor })));
      }
    }
  }
  return { texts: found.map(({ text }) => text), guessed, stopped: Date.now() >= end };
}

/** What still fits in an answer, with the quotes and the rest of it. */
const MAX_TEXT_LENGTH = 17_000;

async function outputs(codes: Array<{ output_path: string }>, context: Context): Promise<string[]> {
  const targets: string[] = [];
  for (const { output_path } of codes) {
    if (!/\.(png|svg)$/i.test(output_path)) throw new ToolError('INVALID_INPUT', `output_path must be a file name that ends with .png or .svg: ${output_path}`);
    const target = await context.checkOutput(output_path);
    if (targets.some((one) => one.toLowerCase() === target.toLowerCase())) throw new ToolError('INVALID_INPUT', `${output_path} is given twice`, 'Give each code its own file name.');
    targets.push(target);
  }
  return targets;
}

export const qr: Family = {
  id: 'qr',
  title: 'QR codes',
  operations: [
    {
      name: 'create_qr',
      title: 'Create one or more QR codes as PNG or SVG files, with the best settings chosen automatically',
      fields: {
        codes: {
          type: 'array',
          minItems: 1,
          maxItems: 100,
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['text', 'output_path'],
            properties: { text: { type: 'string', minLength: 1 }, output_path: { type: 'string', card: 'new.png|svg' } }
          },
          description: 'One entry for each code. text is a web address or any text; for Wi-Fi: WIFI:T:WPA;S:name;P:password;; with \\ before \\ ; , : and ". output_path is the absolute path of a new .png or .svg file.'
        },
        version: { type: 'integer', minimum: 1, maximum: 40, card: '1-40', description: 'The size of the code: 21 modules for version 1, 177 for version 40. Default: the smallest that fits.' },
        error_correction: { type: 'string', enum: ['L', 'M', 'Q', 'H'], description: 'How much damage the code survives: about 7, 15, 25 or 30%. Default: at least M when the text fits, and more when it costs no space.' },
        mask: { type: 'integer', minimum: 0, maximum: 7, card: '0-7', description: 'The pattern over the modules. Default: the best one by the rules of the standard.' },
        module_size: { type: 'integer', minimum: 1, maximum: 40, description: 'Pixels for each small square. Default 10.' },
        margin: { type: 'integer', minimum: 0, maximum: 20, description: 'Empty edge, in modules. Default 4, as the standard asks.' }
      },
      required: ['codes'],
      hint: 'settings automatic by default',
      slow: true,
      example: { codes: [{ text: 'https://example.com', output_path: 'C:/dossier/code.png' }] },
      async run({ codes, module_size = 10, margin = STANDARD_MARGIN, ...settings }, context) {
        const targets = await outputs(codes, context);
        const [make, { writePng }] = await Promise.all([encoder(), import('../lib/image')]);
        const files: OutputFile[] = [];
        const made = codes.map(({ text }: { text: string }, i: number) => {
          let code: ReturnType<typeof encode>;
          try {
            code = encode(make, text, settings);
          } catch (error) {
            if (codes.length > 1 && error instanceof ToolError) throw new ToolError(error.code, `codes.${i}: ${error.message}`, error.fix);
            throw error;
          }
          const { size, data } = code.modules;
          const isDark = (column: number, row: number) => {
            const [x, y] = [column - margin, row - margin];
            return x >= 0 && y >= 0 && x < size && y < size && data[y * size + x] === 1;
          };
          const modules = size + 2 * margin;
          files.push({ path: targets[i], bytes: (/svg$/i.test(targets[i]) ? drawSvg : writePng)(isDark, modules, module_size) });
          return { version: code.version, error_correction: LEVELS.find((level) => ({ L: 1, M: 0, Q: 3, H: 2 })[level] === code.errorCorrectionLevel.bit)!, mask: code.maskPattern, pixels: modules * module_size };
        });
        return {
          result: summary(made),
          files,
          warnings: margin < STANDARD_MARGIN ? [`The margin is smaller than the ${STANDARD_MARGIN} modules of the standard: some readers may not find the code on a dark or busy background.`] : []
        };
      }
    },
    {
      name: 'read_qr',
      title: 'Read the content of the QR codes in a PNG or JPEG image, from its pixels, without a browser',
      fields: { path: { type: 'string', description: 'Absolute path of a PNG or JPEG image: a screenshot, a scan or a photo.' } },
      required: ['path'],
      slow: true,
      example: { path: 'C:/dossier/photo.jpg' },
      async run({ path }, context) {
        const bytes = await context.readFile(path);
        const { readImage } = await import('../lib/image');
        const image = await readImage(bytes);
        let { texts, guessed, stopped } = await find(image);
        // White squares on a clear background only show on black.
        if (!texts.length && image.hasClearPixels) ({ texts, guessed, stopped } = await find(await readImage(bytes, 0)));
        if (!texts.length && image.isCut) throw new ToolError('INVALID_INPUT', 'No QR code could be read, and the end of this image file is missing', 'Give another copy of the image.');
        if (!texts.length) {
          throw new ToolError('INVALID_INPUT', 'No QR code could be read in this image', 'Give a sharper or closer picture, with the whole code and some empty space around it. Micro QR, Data Matrix, Aztec and bar codes are not read.');
        }
        let length = 0;
        const shown = texts.filter((text) => (length += JSON.stringify(text).length + 1) <= MAX_TEXT_LENGTH);
        return {
          result: { count: texts.length, width: image.width, height: image.height },
          data: shown,
          warnings: [
            ...(shown.length < texts.length ? [`Only ${shown.length} of the ${texts.length} texts fit in this answer. Cut the image into parts to read the others.`] : []),
            ...(stopped ? ['The search took too long and was stopped: some codes may be missing. Cut the image into parts.'] : []),
            ...(guessed ? ['The text is not UTF-8 and the code does not name its encoding: it was read as windows-1252, so accents may be wrong.'] : []),
            ...(texts.some((text) => /^\s*https?:/i.test(text)) ? ['The web address was not opened. Check it before you do.'] : [])
          ]
        };
      }
    }
  ]
};
