import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';
import {
  PDFArray,
  PDFBool,
  PDFCheckBox,
  PDFDict,
  PDFDocument,
  PDFDropdown,
  PDFHexString,
  PDFInvalidObject,
  PDFName,
  PDFNull,
  PDFNumber,
  PDFObjectCopier,
  PDFOptionList,
  PDFPage,
  PDFPageLeaf,
  PDFPageTree,
  PDFRadioGroup,
  PDFRawStream,
  PDFRef,
  PDFSignature,
  PDFStream,
  PDFString,
  PDFTextField,
  PageSizes,
  StandardFonts,
  concatTransformationMatrix,
  decodePDFRawStream,
  degrees,
  drawObject,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  type PDFField,
  type PDFFont
} from 'pdf-lib';
import { zipSync } from 'fflate';
import { resolveAssetUrl } from '../utils/assets';

/**
 * pdf.js, in the build meant for Node. While it loads, it writes warnings such as
 * a missing canvas package to standard output, where they would corrupt the
 * messages of a stdio server. They go to standard error instead.
 */
export const pdfjsLib = await (async () => {
  const log = console.log;
  console.log = console.error;
  try {
    return await import('pdfjs-dist/legacy/build/pdf.mjs');
  } finally {
    console.log = log;
  }
})();

export type PdfUnit = 'pt' | 'mm' | 'in';

export interface PdfPageInfo {
  pageNumber: number;
  index: number;
  width: number;
  height: number;
  rotation: number;
}

export interface PdfMetadataInfo {
  pageCount: number;
  title: string;
  author: string;
  formFieldCount: number;
  pages: PdfPageInfo[];
}

export interface PdfSplitOutput {
  name: string;
  bytes: Uint8Array;
  pageCount: number;
  pagesLabel: string;
}

export interface PdfBlankPageReport {
  pageNumber: number;
  index: number;
  textLength: number;
  variance: number;
  nonWhiteRatio: number;
  isBlank: boolean;
  reason: string;
}

export interface BookletSheetPlan {
  sheet: number;
  side: 'Front' | 'Back';
  leftPage: number | null;
  rightPage: number | null;
}

export interface PdfThumbnailItem {
  pageNumber: number;
  index: number;
  width: number;
  height: number;
  dataUrl: string;
}

/** True outside a browser: there is no site to fetch pdf.js files from, so the installed package is used. */
const isNodeNoWorker = typeof Worker === 'undefined';

export function getPdfjsAssetConfig() {
  const packageUrl = isNodeNoWorker
    ? new URL('.', pathToFileURL(createRequire(import.meta.url).resolve('pdfjs-dist/package.json')))
    : null;
  // pdf.js imports its worker by URL, but reads the other files by path.
  const folder = (name: string) =>
    packageUrl ? fileURLToPath(new URL(`${name}/`, packageUrl)).replaceAll('\\', '/') : resolveAssetUrl(`/pdfjs/${name}/`);
  return {
    workerSrc: packageUrl
      ? new URL('legacy/build/pdf.worker.mjs', packageUrl).href
      : resolveAssetUrl('/pdfjs/pdf.worker.min.mjs'),
    cMapUrl: folder('cmaps'),
    cMapPacked: true as const,
    standardFontDataUrl: folder('standard_fonts'),
    wasmUrl: folder('wasm'),
    // pdf.js writes its warnings to standard output. Errors are still thrown.
    ...(packageUrl ? { useWorkerFetch: false, verbosity: 0 } : {})
  };
}

export async function openPdfJsDocument(pdfBytes: Uint8Array) {
  const { workerSrc, ...config } = getPdfjsAssetConfig();
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;
  const initParams = { data: pdfBytes.slice(0), ...config } as Parameters<typeof pdfjsLib.getDocument>[0];
  return pdfjsLib.getDocument(initParams).promise;
}

/** One character per byte. TextDecoder is no help: its "latin1" turns the bytes 80 to 9F into other characters. */
const toLatin1 = (bytes: Uint8Array) => Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length).toString('latin1');

/** True when the raw file names an encryption dictionary, even if it cannot be parsed. */
export function namesEncryption(pdfBytes: Uint8Array): boolean {
  return /\/Encrypt\s*(?:\d+\s+\d+\s+R\b|<<)/.test(toLatin1(pdfBytes));
}

/** Unpacks zlib data. Unlike pdf-lib and pdf.js, this checks that it is complete and that its checksum is right. */
function inflate(bytes: Uint8Array): Uint8Array {
  try {
    return inflateSync(bytes);
  } catch (error) {
    const cut = (error as { code?: string }).code === 'Z_BUF_ERROR';
    throw new Error(cut ? 'its data is cut off' : 'its data was changed or is incomplete');
  }
}

const IMAGE_FILTERS = ['DCTDecode', 'JPXDecode', 'CCITTFaxDecode', 'JBIG2Decode'];

/** True when data without a checksum still has the mark that ends it. */
function hasEndMark(filter: string, bytes: Uint8Array, decoded: unknown, isImage: boolean): boolean {
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length);
  switch (filter) {
    case 'ASCII85Decode':
      return data.includes('~');
    case 'ASCIIHexDecode':
      // Pillow leaves the mark out of images, so there it proves nothing.
      return isImage || data.includes('>');
    case 'LZWDecode':
      // pdf-lib drops this state when it meets the end code.
      return !(decoded as { lzwState?: unknown }).lzwState;
    case 'RunLengthDecode': {
      let at = 0;
      while (at < data.length && data[at] !== 128) at += data[at] < 128 ? data[at] + 2 : 2;
      return at < data.length;
    }
    case 'DCTDecode':
    case 'JPXDecode':
      // The end marker FF D9 stands after the last FF DA, which starts the picture data.
      return data.lastIndexOf('\xff\xd9', undefined, 'latin1') > data.lastIndexOf('\xff\xda', undefined, 'latin1');
    default:
      return true;
  }
}

/** True when the file says that the stream has no data, and it has none. */
function isEmptyStream(stream: PDFStream): boolean {
  const length = stream.dict.lookup(PDFName.of('Length'));
  return stream.getContentsSize() === 0 && length instanceof PDFNumber && length.asNumber() === 0;
}

/**
 * Unpacks a stream, or throws if its data is cut off or fails its checksum: pdf-lib
 * and pdf.js return what they can from such data without a word. The data of
 * pictures is checked as far as possible and returned in its own format.
 */
export function readStream(stream: PDFStream): Uint8Array {
  if (!(stream instanceof PDFRawStream)) return stream.getContents();
  const { dict } = stream;
  const listOf = (key: string): unknown[] => {
    const value = dict.lookup(PDFName.of(key));
    return value instanceof PDFArray ? value.asArray().map((_, i) => value.lookup(i)) : [value];
  };
  const filters = listOf('Filter').flatMap((filter) => (filter instanceof PDFName ? [filter.decodeText()] : []));
  const parameters = listOf('DecodeParms');
  // The checksum of Flate data also covers what was packed around it.
  const hasChecksum = filters.includes('FlateDecode');
  const isImage = dict.lookup(PDFName.of('Subtype')) === PDFName.of('Image');
  let bytes = stream.contents;
  const length = dict.lookup(PDFName.of('Length'));
  // Nothing is missing when the file itself says that there are 0 bytes, as some programs write blank pages.
  if (isEmptyStream(stream)) return bytes;
  if (!hasChecksum && length instanceof PDFNumber && length.asNumber() > bytes.length) {
    throw new Error('its data is cut off');
  }
  for (const [i, filter] of filters.entries()) {
    const packed = bytes;
    let decoded: unknown;
    if (filter === 'FlateDecode') {
      bytes = inflate(packed);
    } else if (!IMAGE_FILTERS.includes(filter)) {
      const step = dict.context.obj({ Filter: filter });
      if (parameters[i] instanceof PDFDict) step.set(PDFName.of('DecodeParms'), parameters[i]);
      const decoder = decodePDFRawStream(PDFRawStream.of(step, packed));
      bytes = decoder.decode();
      decoded = decoder;
    }
    if (!hasChecksum && !hasEndMark(filter, packed, decoded, isImage)) throw new Error('its data is cut off');
    if (IMAGE_FILTERS.includes(filter)) break;
  }
  return bytes;
}

/** Unpacks drawing commands to text. */
export function readCommandStream(stream: PDFStream): string {
  const parameters = stream.dict.lookup(PDFName.of('DecodeParms'));
  const list = parameters instanceof PDFArray ? parameters.asArray().map((_, i) => parameters.lookup(i)) : [parameters];
  for (const item of list) {
    const predictor = item instanceof PDFDict ? item.lookup(PDFName.of('Predictor')) : undefined;
    if (predictor instanceof PDFNumber && predictor.asNumber() > 1) {
      throw new Error('it is packed in a way that is not supported (Predictor)');
    }
  }
  return toLatin1(readStream(stream));
}

const COMPONENTS: Record<string, number> = { G: 1, DeviceGray: 1, RGB: 3, DeviceRGB: 3, CMYK: 4, DeviceCMYK: 4, I: 1, Indexed: 1 };

/**
 * Finds the place after the EI that ends an inline image, or -1. White space before
 * EI is only recommended (ISO 32000-1, 8.9.7), and the data can contain the letters
 * EI. So the end of the data is worked out where that is possible.
 */
function endOfInlineImage(content: string, dict: string, start: number): number {
  const find = (pattern: RegExp) => pattern.exec(dict)?.[1];
  const filter = find(/\/F(?:ilter)?[\0\t\n\f\r ]*\[?[\0\t\n\f\r ]*\/(\w+)/);
  let dataEnd = -1;
  if (filter === 'AHx' || filter === 'ASCIIHexDecode') {
    dataEnd = content.indexOf('>', start) + 1 || -1;
  } else if (filter === 'A85' || filter === 'ASCII85Decode') {
    dataEnd = content.indexOf('~>', start) + 2;
    if (dataEnd === 1) dataEnd = -1;
  } else if (!filter) {
    const isMask = find(/\/(?:IM|ImageMask)[\0\t\n\f\r ]+(true)/);
    const bits = isMask ? 1 : Number(find(/\/(?:BPC|BitsPerComponent)[\0\t\n\f\r ]+(\d+)/));
    const components = isMask ? 1 : COMPONENTS[find(/\/(?:CS|ColorSpace)[\0\t\n\f\r ]*\[?[\0\t\n\f\r ]*\/(\w+)/) ?? ''];
    const width = Number(find(/\/W(?:idth)?[\0\t\n\f\r ]+(\d+)/));
    const height = Number(find(/\/H(?:eight)?[\0\t\n\f\r ]+(\d+)/));
    const size = Math.ceil((width * components * bits) / 8) * height;
    // One white-space character stands between ID and the data.
    if (Number.isFinite(size)) dataEnd = start + 1 + size;
  }
  if (dataEnd >= 0) {
    const atEnd = /[\0\t\n\f\r ]*EI(?![^\0\t\n\f\r ()<>[\]{}/%])/y;
    atEnd.lastIndex = dataEnd;
    if (atEnd.exec(content)) return atEnd.lastIndex;
  }
  // In packed data, EI counts when white space stands before it or plain text after it.
  for (const { index } of content.slice(start).matchAll(/EI(?=[\0\t\n\f\r ]|$)/g)) {
    const end = start + index + 2;
    if (/[\0\t\n\f\r ]/.test(content[end - 3]) || /^[\0\t\n\f\r -~]*$/.test(content.slice(end, end + 15))) return end;
  }
  return -1;
}

/**
 * Calls `visit` for each drawing command with the names given to it, such as
 * ("cs", ["DeviceCMYK"]). Text, comments and image data are skipped. An inline
 * image is reported as "BI" with the names in its dictionary. Returns false when
 * the end of an inline image was not found, so that the commands after it are unknown.
 */
export function readCommands(content: string, visit: (command: string, names: string[]) => void): boolean {
  const token = /[\0\t\n\f\r ]+|%[^\r\n]*|<<|>>|<[^>]*>|[[\]{}>)]|\/([^\0\t\n\f\r ()<>[\]{}/%]*)|[^\0\t\n\f\r ()<>[\]{}/%]+/y;
  let names: string[] = [];
  let at = 0;
  let imageStart = 0;
  while (at < content.length) {
    if (content[at] === '(') {
      let depth = 0;
      do {
        if (content[at] === '\\') at++;
        else if (content[at] === '(') depth++;
        else if (content[at] === ')') depth--;
        at++;
      } while (depth > 0 && at < content.length);
      continue;
    }
    token.lastIndex = at;
    const match = token.exec(content);
    if (!match) {
      at++;
      continue;
    }
    at = token.lastIndex;
    const word = match[0];
    if (match[1] !== undefined) {
      names.push(match[1]);
    } else if (word === 'ID') {
      visit('BI', names);
      names = [];
      const end = endOfInlineImage(content, content.slice(imageStart, at), at);
      if (end < 0) return false;
      at = end;
    } else if (/^[A-Za-z'"]/.test(word) && !/^(?:true|false|null)$/.test(word)) {
      if (word === 'BI') imageStart = at;
      visit(word, names);
      names = [];
    }
  }
  return true;
}

/** The resources that drawing commands name, by the command that uses them. */
const RESOURCE_COMMANDS: Record<string, string> = {
  Tf: 'Font',
  Do: 'XObject',
  gs: 'ExtGState',
  cs: 'ColorSpace',
  CS: 'ColorSpace',
  scn: 'Pattern',
  SCN: 'Pattern',
  sh: 'Shading',
  BI: 'ColorSpace',
  BDC: 'Properties',
  DP: 'Properties'
};

/**
 * Entries that are not needed to show a page, or that lead away from it. A list of
 * hidden layers (OCGs) may name deleted layers (ISO 32000-1, 8.11.2.2).
 */
const NOT_NEEDED_TO_SHOW = new Set(['Parent', 'Metadata', 'PieceInfo', 'OPI', 'Alternates', 'OCGs', 'Length', 'Ref']);

/** Follows a reference, or throws when the object is not in the file. A direct null counts as missing too. */
export function requireObject(doc: PDFDocument, value: unknown, what: string): unknown {
  const found = value instanceof PDFRef ? doc.context.lookup(value) : value;
  if (found === undefined || found === PDFNull) throw new Error(`${what} is missing from the file`);
  if (found instanceof PDFInvalidObject) throw new Error(`${what} cannot be read`);
  return found;
}

/** The names that pages use from each of their resource lists, such as the list of fonts. */
type UsedResources = Map<PDFDict, Set<PDFName>>;

/**
 * Reads everything that is needed to show a page, and throws when an object is
 * missing or its data is damaged. `read` keeps the outcome for data that pages share.
 */
function checkPage(doc: PDFDocument, pageIndex: number, read: Map<PDFStream, Error | null>, used: UsedResources): void {
  const visited = new Set<unknown>();
  const namesUsedFrom = (list: PDFDict) => {
    if (!used.has(list)) used.set(list, new Set());
    return used.get(list)!;
  };
  const nameOf = (dict: PDFDict, key: string) => {
    const value = dict.lookup(PDFName.of(key));
    return value instanceof PDFName ? value.decodeText() : undefined;
  };
  const explain = (what: string, error: unknown) =>
    new Error(`${what} cannot be read, ${error instanceof Error ? error.message : String(error)}`);

  const checkCommands = (streams: PDFStream[], ownResources: unknown, what: string): void => {
    let content: string;
    try {
      content = streams.map(readCommandStream).join('\n');
    } catch (error) {
      throw explain(what, error);
    }
    const resources =
      ownResources === undefined ? undefined : requireObject(doc, ownResources, `the resource list of ${what}`);
    const lists = [...new Set(Object.values(RESOURCE_COMMANDS))]
      .map((category) => (resources instanceof PDFDict ? resources.lookup(PDFName.of(category)) : undefined))
      .filter((list) => list instanceof PDFDict);
    lists.forEach(namesUsedFrom);
    const isComplete = readCommands(content, (command, names) => {
      const category = Object.hasOwn(RESOURCE_COMMANDS, command) ? RESOURCE_COMMANDS[command] : undefined;
      if (!category) return;
      const entry = resources instanceof PDFDict ? resources.get(PDFName.of(category)) : undefined;
      if (category === 'Properties' && doc.context.lookup(entry) === undefined) return;
      const group = entry && requireObject(doc, entry, `the ${category} list of ${what}`);
      for (const name of command === 'BI' ? names : names.slice(-1)) {
        if (group instanceof PDFDict) namesUsedFrom(group).add(PDFName.of(name));
        // Properties describe the content; they are not needed to show it.
        if (category === 'Properties') continue;
        const value = group instanceof PDFDict ? group.get(PDFName.of(name)) : undefined;
        // Without its font, text disappears. Other names can be built in, such as DeviceRGB.
        if (value !== undefined || category === 'Font' || category === 'XObject') {
          check(value, `the ${category} ${name}`, ownResources);
        }
      }
    });
    // What the unread commands use is unknown, so every name counts as used.
    if (!isComplete) for (const list of lists) for (const name of list.keys()) namesUsedFrom(list).add(name);
  };

  const check = (value: unknown, what: string, resources: unknown): void => {
    const object = requireObject(doc, value, what);
    if (visited.has(object)) return;
    visited.add(object);
    if (object instanceof PDFArray) {
      for (const item of object.asArray()) {
        if (item !== PDFNull) check(item, what, resources);
      }
      return;
    }
    const dict = object instanceof PDFStream ? object.dict : object;
    if (!(dict instanceof PDFDict)) return;
    const own = dict.get(PDFName.of('Resources')) ?? resources;
    const isType3 = nameOf(dict, 'Subtype') === 'Type3';
    const isDrawn = nameOf(dict, 'Subtype') === 'Form' || dict.has(PDFName.of('PaintType'));
    if (object instanceof PDFStream) {
      if (isDrawn) {
        checkCommands([object], own, what);
      } else {
        if (!read.has(object)) {
          try {
            readStream(object);
            read.set(object, null);
          } catch (error) {
            read.set(object, error as Error);
          }
        }
        const error = read.get(object);
        if (error) throw explain(what, error);
      }
    }
    if (isType3) {
      const glyphs = requireObject(doc, dict.get(PDFName.of('CharProcs')), `the glyph list of ${what}`);
      for (const [, glyph] of glyphs instanceof PDFDict ? glyphs.entries() : []) {
        const drawing = requireObject(doc, glyph, `a glyph of ${what}`);
        if (drawing instanceof PDFStream) checkCommands([drawing], own, what);
      }
    }
    for (const [key, entry] of dict.entries()) {
      const name = key.decodeText();
      if (NOT_NEEDED_TO_SHOW.has(name) || entry === PDFNull) continue;
      // Of these, only what the commands use matters.
      if ((isDrawn || isType3) && (name === 'Resources' || name === 'CharProcs')) continue;
      check(entry, what, resources);
    }
  };

  const { node } = doc.getPage(pageIndex);
  const resources = node.getInheritableAttribute(PDFName.of('Resources'));
  const entry = node.get(PDFName.of('Contents'));
  const contents = entry && doc.context.lookup(entry) !== PDFNull ? requireObject(doc, entry, 'its content') : undefined;
  const parts = contents instanceof PDFArray ? contents.asArray() : contents ? [contents] : [];
  const streams = parts.map((part) => (doc.context.lookup(part as PDFRef) === PDFNull ? PDFNull : requireObject(doc, part, 'part of its content')));
  checkCommands(streams.filter((part) => part instanceof PDFStream), resources, 'its content');
  // Colour spaces that apply without being named.
  const spaces = resources && (doc.context.lookup(resources) as PDFDict | undefined)?.lookup(PDFName.of('ColorSpace'));
  for (const name of DEFAULT_COLOR_SPACES) {
    const value = spaces instanceof PDFDict ? spaces.get(PDFName.of(name)) : undefined;
    if (value === undefined) continue;
    namesUsedFrom(spaces as PDFDict).add(PDFName.of(name));
    check(value, `the ColorSpace ${name}`, resources);
  }
  // Removed comments and fields leave empty references behind, which readers skip.
  const annotations = node.Annots();
  for (let i = 0; i < (annotations?.size() ?? 0); i++) {
    const annotation = annotations!.lookup(i);
    const pictures = annotation instanceof PDFDict ? annotation.lookup(PDFName.of('AP')) : undefined;
    if (pictures) check(pictures, 'the picture of a comment, link or field', undefined);
  }
}

/** The comments, links and fields of a page. Removed ones leave empty references behind, which are skipped. */
function annotationsOf(page: PDFPageLeaf): PDFDict[] {
  const list = page.lookup(PDFName.of('Annots'));
  const all = list instanceof PDFArray ? list.asArray().map((_, i) => list.lookup(i)) : [];
  return all.filter((item) => item instanceof PDFDict);
}

/**
 * The picture of a field may use a font that only the form lists (ISO 32000-1,
 * table 218, DR). This lists such fonts in the picture itself, because copying and
 * flattening drop the form.
 */
function addFormFonts(doc: PDFDocument, pageIndex: number): void {
  const form = doc.catalog.lookup(PDFName.of('AcroForm'));
  const shared = form instanceof PDFDict ? form.lookup(PDFName.of('DR')) : undefined;
  const formFonts = shared instanceof PDFDict ? shared.lookup(PDFName.of('Font')) : undefined;
  if (!(formFonts instanceof PDFDict)) return;
  const { Resources, Font } = { Resources: PDFName.of('Resources'), Font: PDFName.of('Font') };
  for (const annotation of annotationsOf(doc.getPage(pageIndex).node)) {
    const pictures = annotation.lookup(PDFName.of('Subtype')) === PDFName.of('Widget') && annotation.lookup(PDFName.of('AP'));
    if (!(pictures instanceof PDFDict)) continue;
    const states = pictures.keys().flatMap((key) => {
      const entry = pictures.lookup(key);
      return entry instanceof PDFDict ? entry.keys().map((state) => entry.lookup(state)) : [entry];
    });
    for (const picture of states) {
      if (!(picture instanceof PDFStream)) continue;
      const resources = picture.dict.lookup(Resources) ?? doc.context.obj({});
      const fonts = resources instanceof PDFDict ? (resources.lookup(Font) ?? doc.context.obj({})) : undefined;
      if (!(resources instanceof PDFDict) || !(fonts instanceof PDFDict)) continue;
      let content: string;
      try {
        content = readCommandStream(picture);
      } catch {
        continue; // checkPage reports it.
      }
      readCommands(content, (command, names) => {
        const name = PDFName.of(names.at(-1) ?? '');
        const font = formFonts.get(name);
        if (command !== 'Tf' || !font || fonts.has(name)) return;
        fonts.set(name, font);
        if (!resources.has(Font)) resources.set(Font, fonts);
        if (!picture.dict.has(Resources)) picture.dict.set(Resources, resources);
      });
    }
  }
}

const DEFAULT_COLOR_SPACES = ['DefaultGray', 'DefaultRGB', 'DefaultCMYK'];

/** Calls `report` for each listed page that is damaged, or throws an error that names the first one. */
export function checkPages(
  doc: PDFDocument,
  pageIndices: Iterable<number>,
  report: (pageNumber: number, message: string) => void = (pageNumber, message) => {
    throw new Error(`This PDF is damaged: page ${pageNumber} cannot be used, ${message}. Give an intact PDF file.`);
  },
  used: UsedResources = new Map()
): void {
  const read = new Map<PDFStream, Error | null>();
  for (const index of new Set(pageIndices)) {
    let message: string;
    try {
      addFormFonts(doc, index);
      checkPage(doc, index, read, used);
      continue;
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    report(index + 1, message);
  }
}

/**
 * Throws when a compressed group of objects is cut off or fails its checksum. pdf-lib
 * reads such a group as far as it can, so sizes, names and whole pages can change.
 */
function checkObjectGroups(pdfBytes: Uint8Array): void {
  const text = toLatin1(pdfBytes);
  for (const { index } of text.matchAll(/\/Type\s*\/(?:ObjStm|XRef)\b/g)) {
    const start = text.indexOf('stream', index);
    const dict = text.slice(text.lastIndexOf('obj', index), start);
    if (start < 0 || !/\/Filter\s*\[?\s*\/FlateDecode\b/.test(dict)) continue;
    const data = start + 'stream'.length + (text.startsWith('\r\n', start + 'stream'.length) ? 2 : 1);
    try {
      inflate(pdfBytes.subarray(data));
    } catch (error) {
      throw new Error(`a compressed group of objects at byte ${data} cannot be read, ${(error as Error).message}`);
    }
  }
}

/**
 * pdf-lib only uses a /Length that stands in the stream itself. When it refers to
 * another object, pdf-lib looks for the word endstream: it drops a last byte that
 * looks like a line break, and it reads too far when the data holds the word
 * "stream". This writes such lengths into the streams, and returns null when pdf-lib
 * read all data right.
 */
function writeOutLengths(doc: PDFDocument, pdfBytes: Uint8Array): Uint8Array | null {
  const isMisread = (object: unknown) => {
    if (object instanceof PDFInvalidObject) return true;
    const length = object instanceof PDFRawStream ? object.dict.get(PDFName.of('Length')) : undefined;
    if (!(length instanceof PDFRef)) return false;
    const value = doc.context.lookup(length);
    return !(value instanceof PDFNumber) || value.asNumber() !== (object as PDFRawStream).contents.length;
  };
  if (!doc.context.enumerateIndirectObjects().some(([, object]) => isMisread(object))) return null;

  const text = toLatin1(pdfBytes);
  const numbers = new Map<string, number>();
  for (const [, id, generation, value] of text.matchAll(/(?<!\d)(\d+)[\0\s]+(\d+)[\0\s]+obj[\0\s]+(\d+)[\0\s]+endobj/g)) {
    numbers.set(`${Number(id)} ${Number(generation)}`, Number(value));
  }
  const parts: Uint8Array[] = [];
  let done = 0;
  for (const header of text.matchAll(/(?<!\d)(\d+)[\0\s]+(\d+)[\0\s]+obj\b/g)) {
    if (header.index < done || !isMisread(doc.context.lookup(PDFRef.of(Number(header[1]), Number(header[2]))))) continue;
    const opening = />>[\0\s]*stream(?: ?\r\n|\r|\n)?/g;
    opening.lastIndex = header.index;
    if (!opening.exec(text)) continue;
    const start = opening.lastIndex;
    const length = /\/Length[\0\s]+(\d+)[\0\s]+(\d+)[\0\s]+R/.exec(text.slice(header.index, start));
    if (!length) continue;
    const ref = PDFRef.of(Number(length[1]), Number(length[2]));
    const value = doc.context.lookup(ref);
    const size = value instanceof PDFNumber ? value.asNumber() : numbers.get(`${ref.objectNumber} ${ref.generationNumber}`);
    // The length is right only if the data really ends there.
    if (size === undefined || !/^[\0\s]*endstream/.test(text.slice(start + size, start + size + 20))) continue;
    const at = header.index + length.index;
    parts.push(pdfBytes.subarray(done, at), Buffer.from(`/Length ${size}`));
    done = at + length[0].length;
  }
  return done === 0 ? null : Buffer.concat([...parts, pdfBytes.subarray(done)]);
}

/**
 * Opens a PDF with pdf-lib, or throws an error that says what is wrong. pdf-lib
 * cannot decrypt, and it drops missing pages and content without a word.
 */
export async function loadReadablePdf(
  pdfBytes: Uint8Array,
  options: {
    updateMetadata?: boolean;
    /** Leave out pages without their content, because the caller runs checkPages on the pages it uses. */
    pagesCheckedLater?: boolean;
  } = {}
): Promise<PDFDocument> {
  if (pdfBytes.length === 0) throw new Error('The PDF file is empty (0 bytes). Give a complete PDF file.');
  const problems: string[] = [];
  let doc: PDFDocument;
  try {
    const load = (bytes: Uint8Array) =>
      PDFDocument.load(bytes, { updateMetadata: options.updateMetadata, ignoreEncryption: true });
    doc = await load(pdfBytes);
    if (!doc.isEncrypted) {
      // Again when objects appear that pdf-lib had taken for data. Each round writes out at least one more length.
      for (let bytes = writeOutLengths(doc, pdfBytes); bytes; bytes = writeOutLengths(doc, bytes)) doc = await load(bytes);
      checkObjectGroups(pdfBytes);
      let pageNumber = 0;
      const isMissing = (ref: unknown) => {
        const value = doc.context.lookup(ref as PDFRef);
        return !(value instanceof PDFStream || value === PDFNull);
      };
      doc.catalog.Pages().traverse((node, ref) => {
        if (node instanceof PDFPageTree) return;
        pageNumber++;
        if (!((node as unknown) instanceof PDFPageLeaf)) {
          problems.push(`page ${pageNumber} (object ${ref}) is missing`);
          return;
        }
        if (options.pagesCheckedLater) return;
        const entry = node.get(PDFName.of('Contents'));
        const contents = doc.context.lookup(entry);
        const parts = contents instanceof PDFArray ? contents.asArray() : entry ? [entry] : [];
        if (parts.some(isMissing)) problems.push(`the content of page ${pageNumber} is missing`);
      });
      if (pageNumber === 0) throw new Error('it has no pages');
    }
  } catch (error) {
    if (namesEncryption(pdfBytes)) throw new Error(ENCRYPTED_PDF_MESSAGE);
    throw new Error(
      `This file is damaged or not a PDF: ${error instanceof Error ? error.message : String(error)}. Give an intact PDF file.`
    );
  }
  if (doc.isEncrypted) throw new Error(ENCRYPTED_PDF_MESSAGE);
  if (problems.length > 0) {
    throw new Error(`This PDF is damaged: ${problems.slice(0, 5).join('; ')}. Give an intact PDF file.`);
  }
  return doc;
}

/** For operations on pages, which check the pages they use. */
const openForPages = (pdfBytes: Uint8Array) => loadReadablePdf(pdfBytes, { pagesCheckedLater: true });

/**
 * pdf-lib copies a page with everything that can be reached from it: the target of
 * a link, the other fields of a form, pictures that only other pages draw. This
 * cuts what leads to the content of pages that are not kept. The returned function
 * puts it all back, because the source can be used again.
 */
function cutOffOtherPages(doc: PDFDocument, keptIndices: number[], used: UsedResources): () => void {
  const pages = doc.getPages().map((page) => page.node as PDFDict);
  const kept = new Set(keptIndices.map((index) => pages[index]));
  const undo: Array<() => void> = [];
  if (kept.size === pages.length) return () => {};

  // Comments, links and fields of a page, with the groups of fields that they belong to.
  const collect = (page: PDFDict, into: Set<unknown>) => {
    const annotations = page.lookup(PDFName.of('Annots'));
    for (let i = 0; annotations instanceof PDFArray && i < annotations.size(); i++) {
      let item = annotations.lookup(i);
      while (item instanceof PDFDict && !into.has(item)) {
        into.add(item);
        item = item.lookup(PDFName.of('Parent'));
      }
    }
  };
  const ownParts = new Set<unknown>();
  for (const page of kept) collect(page, ownParts);
  const others = new Set<unknown>();
  for (const page of pages) {
    if (kept.has(page)) continue;
    others.add(page);
    collect(page, others);
  }
  const form = doc.catalog.lookup(PDFName.of('AcroForm'));
  const fieldLists = [form instanceof PDFDict ? form.lookup(PDFName.of('Fields')) : undefined];
  const seenLists = new Set<unknown>();
  for (let list = fieldLists.pop(); list; list = fieldLists.pop()) {
    if (!(list instanceof PDFArray) || seenLists.has(list)) continue;
    seenLists.add(list);
    for (let i = 0; i < list.size(); i++) {
      const field = list.lookup(i);
      if (!(field instanceof PDFDict)) continue;
      others.add(field);
      fieldLists.push(field.lookup(PDFName.of('Kids')));
    }
  }
  const leadsAway = (value: unknown) =>
    (others.has(value) && !ownParts.has(value)) || value instanceof PDFPageTree || value === doc.catalog;

  const seen = new Set<unknown>();
  const queue: unknown[] = [...kept];
  // pdf-lib also copies the resources that a page takes over from the page tree.
  for (const index of keptIndices) {
    queue.push(doc.context.lookup(doc.getPage(index).node.getInheritableAttribute(PDFName.of('Resources'))));
  }
  while (queue.length > 0) {
    const item = queue.pop();
    if (seen.has(item)) continue;
    seen.add(item);
    if (item instanceof PDFArray) {
      item.asArray().forEach((entry, i) => {
        const value = doc.context.lookup(entry);
        if (!leadsAway(value)) return void queue.push(value);
        item.set(i, PDFNull);
        undo.push(() => item.set(i, entry));
      });
      continue;
    }
    const dict = item instanceof PDFStream ? item.dict : item;
    if (!(dict instanceof PDFDict)) continue;
    const usedNames = used.get(dict);
    for (const [key, entry] of dict.entries()) {
      const name = key.decodeText();
      // pdf-lib does not follow this one.
      if (name === 'Parent' && kept.has(dict)) continue;
      let value: unknown = doc.context.lookup(entry);
      if (name === 'Kids' && ownParts.has(dict) && value instanceof PDFArray) {
        // A group of fields keeps only the fields that stand on the kept pages.
        const all = value;
        const rest = doc.context.obj(all.asArray().filter((_, i) => ownParts.has(all.lookup(i))));
        dict.set(key, rest);
        undo.push(() => dict.set(key, entry));
        value = rest;
      } else if (leadsAway(value) || (usedNames && !usedNames.has(key)) || (name === 'SD' && dict.lookup(PDFName.of('S')) === PDFName.of('GoTo'))) {
        // The SD of a link is a place in the structure tree, which holds the text of every page.
        dict.delete(key);
        undo.push(() => dict.set(key, entry));
        continue;
      }
      queue.push(value);
    }
  }
  return () => undo.reverse().forEach((put) => put());
}

/** Copies pages, after checking that they are intact, without the content of the other pages. */
async function copyIntactPages(out: PDFDocument, src: PDFDocument, pageIndices: number[]): Promise<PDFPage[]> {
  const used: UsedResources = new Map();
  checkPages(src, pageIndices, undefined, used);
  redrawStaleFields(src, pageIndices);
  await src.flush();
  const putBack = cutOffOtherPages(src, pageIndices, used);
  try {
    const nodes = pageIndices.map((index) => src.getPage(index).node);
    const copier = PDFObjectCopier.for(src.context, out.context);
    // As copyPages of pdf-lib, which does not say which copy belongs to which object.
    const copies = nodes.map((node) => {
      const copy = copier.copy(node);
      return PDFPage.of(copy, out.context.register(copy), out);
    });
    copyLayers(out, src, nodes, copier);
    return copies;
  } finally {
    putBack();
  }
}

/**
 * The catalogue says which layers are hidden, and copying pages leaves it behind.
 * This adds the layers of the given pages, each with its state, to the new file.
 */
function copyLayers(out: PDFDocument, src: PDFDocument, pages: PDFPageLeaf[], copier: PDFObjectCopier): void {
  const name = PDFName.of;
  const properties = src.catalog.lookup(name('OCProperties'));
  const config = properties instanceof PDFDict ? properties.lookup(name('D')) : undefined;
  const listOf = (dict: unknown, key: string): unknown[] => {
    const list = dict instanceof PDFDict ? dict.lookup(name(key)) : undefined;
    return list instanceof PDFArray ? list.asArray() : [];
  };
  const layers = new Set(listOf(properties, 'OCGs'));
  if (layers.size === 0) return;

  const used = new Set<PDFRef>();
  const seen = new Set<unknown>();
  const queue: unknown[] = pages.flatMap((page) => [page, page.getInheritableAttribute(name('Resources'))]);
  while (queue.length > 0) {
    const value = queue.pop();
    if (seen.has(value)) continue;
    seen.add(value);
    if (value instanceof PDFRef) {
      if (layers.has(value)) used.add(value);
      else queue.push(src.context.lookup(value));
    } else if (value instanceof PDFArray) {
      for (const item of value.asArray()) queue.push(item);
    } else if (value instanceof PDFStream) {
      queue.push(value.dict);
    } else if (value instanceof PDFDict && !(value instanceof PDFPageTree) && value !== src.catalog) {
      for (const [key, entry] of value.entries()) {
        if (!(value instanceof PDFPageLeaf && key === name('Parent'))) queue.push(entry);
      }
    }
  }
  if (used.size === 0) return;

  const lookupOrAdd = (dict: PDFDict, key: string, empty: PDFDict | PDFArray) => {
    if (!dict.has(name(key))) dict.set(name(key), empty);
    return dict.lookup(name(key));
  };
  const target = lookupOrAdd(out.catalog, 'OCProperties', out.context.obj({})) as PDFDict;
  const targetConfig = lookupOrAdd(target, 'D', out.context.obj({})) as PDFDict;
  const add = (dict: PDFDict, key: string, value: PDFRef | PDFDict | PDFArray) =>
    (lookupOrAdd(dict, key, out.context.obj([])) as PDFArray).push(value);
  const copiesOf = (refs: unknown[]) =>
    out.context.obj(refs.filter((ref): ref is PDFRef => used.has(ref as PDFRef)).map((ref) => copier.copy(ref)));

  const on = new Set(listOf(config, 'ON'));
  const off = new Set(listOf(config, 'OFF'));
  const isOffFirst = config instanceof PDFDict && config.lookup(name('BaseState')) === name('OFF');
  // In the order of the file, so that the list of layers in a reader stays familiar.
  for (const ref of layers as Set<PDFRef>) {
    if (!used.has(ref)) continue;
    const copy = copier.copy(ref);
    add(target, 'OCGs', copy);
    add(targetConfig, 'Order', copy);
    if (off.has(ref) || (isOffFirst && !on.has(ref))) add(targetConfig, 'OFF', copy);
  }
  for (const ref of copiesOf(listOf(config, 'Locked')).asArray()) add(targetConfig, 'Locked', ref as PDFRef);
  for (const group of listOf(config, 'RBGroups')) {
    const list = src.context.lookup(group as PDFRef);
    const members = copiesOf(list instanceof PDFArray ? list.asArray() : []);
    if (members.size() > 1) add(targetConfig, 'RBGroups', members);
  }
  // Rules that show or hide layers on screen or on paper.
  for (const item of listOf(config, 'AS')) {
    const rule = src.context.lookup(item as PDFRef);
    const members = copiesOf(listOf(rule, 'OCGs'));
    if (!(rule instanceof PDFDict) || members.size() === 0) continue;
    const copy = out.context.obj({ OCGs: members });
    for (const key of ['Event', 'Category']) {
      const value = rule.lookup(name(key));
      if (value) copy.set(name(key), copier.copy(value));
    }
    add(targetConfig, 'AS', copy);
  }
}

function assertPageIndices(indices: number[], totalPages: number): void {
  for (const index of indices) {
    if (!Number.isInteger(index) || index < 0 || index >= totalPages) {
      throw new Error(
        `Page ${index + 1} does not exist: the document has ${totalPages} page${totalPages === 1 ? '' : 's'}.`
      );
    }
  }
}

function assertQuarterTurn(angle: number): void {
  if (!Number.isInteger(angle) || angle % 90 !== 0) {
    throw new Error(`Cannot rotate by ${angle} degrees. Use 90, 180 or 270.`);
  }
}

/** The part of a page that readers show: its crop box inside its page box, and its rotation as 0, 90, 180 or 270. */
export function getVisiblePage(page: PDFPage): {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  /** Points per unit of the page: 1, except on very large pages. */
  userUnit: number;
} {
  const userUnit = page.node.lookupMaybe(PDFName.of('UserUnit'), PDFNumber)?.asNumber() ?? 1;
  // Two opposite corners give a box, in any order (ISO 32000-1, 7.9.5).
  const inOrder = ({ x, y, width, height }: { x: number; y: number; width: number; height: number }) => ({
    x: Math.min(x, x + width),
    y: Math.min(y, y + height),
    width: Math.abs(width),
    height: Math.abs(height)
  });
  const media = inOrder(page.getMediaBox());
  const crop = inOrder(page.getCropBox());
  const x = Math.max(media.x, crop.x);
  const y = Math.max(media.y, crop.y);
  const width = Math.min(media.x + media.width, crop.x + crop.width) - x;
  const height = Math.min(media.y + media.height, crop.y + crop.height) - y;
  const rotation = ((page.getRotation().angle % 360) + 360) % 360;
  // A crop box that misses the page is ignored by readers.
  return width > 0 && height > 0
    ? { x, y, width, height, rotation, userUnit }
    : { ...media, rotation, userUnit };
}

interface RedrawnPage {
  /** Size in points as the reader sees it, after rotation. */
  width: number;
  height: number;
  draw: (target: PDFPage, box: { x: number; y: number; width: number; height: number }) => void;
}

/**
 * Prepares pages to be drawn on new sheets as the reader sees them: visible part
 * only, rotation applied. Drawing keeps no links, comments or form fields, so
 * pages that have some are refused unless the caller accepts the loss.
 */
async function embedVisiblePages(
  out: PDFDocument,
  src: PDFDocument,
  pageIndices: number[],
  dropAnnotations = false
): Promise<RedrawnPage[]> {
  checkPages(src, pageIndices);
  const pages = pageIndices.map((index) => src.getPage(index));
  const annotated = pageIndices.filter((_, i) => {
    const annotations = pages[i].node.Annots();
    return annotations?.asArray().some((_, at) => annotations.lookup(at)) ?? false;
  });
  if (annotated.length > 0 && !dropAnnotations) {
    const list = annotated.map((index) => index + 1).join(', ');
    throw new Error(
      `Redrawing page ${list} would drop its links, comments or form fields. Set dropAnnotations to true to accept that.`
    );
  }
  // pdf-lib cannot embed a page without content: such a page is simply not drawn.
  const drawable = pages.filter((page) => page.node.Contents());
  for (const page of drawable) {
    const contents = page.node.Contents();
    for (const part of contents instanceof PDFArray ? contents.asArray().map((_, i) => contents.lookup(i)) : [contents]) {
      // pdf-lib cannot unpack 0 bytes.
      if (part instanceof PDFStream && isEmptyStream(part)) part.dict.delete(PDFName.of('Filter'));
    }
  }
  // Copied here rather than by embedPages, so that the layers can be matched with their copies.
  const copier = PDFObjectCopier.for(src.context, out.context);
  const copies = drawable.map((page) => PDFPage.of(copier.copy(page.node), page.ref, out));
  copyLayers(out, src, drawable.map((page) => page.node), copier);
  const embedded = await out.embedPages(
    copies,
    drawable.map((page) => {
      const { x, y, width, height } = getVisiblePage(page);
      return { left: x, bottom: y, right: x + width, top: y + height };
    })
  );
  return pages.map((page) => {
    const content = embedded[drawable.indexOf(page)];
    const { width: w, height: h, rotation, userUnit } = getVisiblePage(page);
    const sideways = rotation % 180 !== 0;
    return {
      width: (sideways ? h : w) * userUnit,
      height: (sideways ? w : h) * userUnit,
      draw: (target, box) => {
        if (!content) return;
        target.drawPage(content, {
          // The corner of the box that the page turns around.
          x: box.x + (rotation === 180 || rotation === 270 ? box.width : 0),
          y: box.y + (rotation === 90 || rotation === 180 ? box.height : 0),
          width: sideways ? box.height : box.width,
          height: sideways ? box.width : box.height,
          rotate: degrees(-rotation)
        });
      }
    };
  });
}

const ENCRYPTED_PDF_MESSAGE =
  'This PDF is encrypted, so its content cannot be read or copied correctly. Give an unprotected copy of the file.';

export function unitToPoints(value: number, unit: PdfUnit = 'pt'): number {
  if (!Number.isFinite(value)) throw new Error(`${value} is not a length. Give a number.`);
  if (unit === 'in') return value * 72;
  if (unit === 'mm') return (value * 72) / 25.4;
  if (unit === 'pt') return value;
  throw new Error(`Unknown unit "${unit}". Use pt, mm or in.`);
}

function readLength(name: string, value: number, unit: PdfUnit = 'pt'): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`The ${name} is ${value}. Give a number that is 0 or more.`);
  }
  return unitToPoints(value, unit);
}

function assertOneOf(name: string, value: string | number, allowed: ReadonlyArray<string | number>): void {
  if (!allowed.includes(value)) {
    throw new Error(`Unknown ${name} "${value}". Use ${allowed.slice(0, -1).join(', ')} or ${allowed.at(-1)}.`);
  }
}

/**
 * Reads "1-3,5,8-last", all, odd and even. Pages start at 1 and both ends count.
 * Order and repeats are kept, and 5-3 runs backwards. Anything unreadable or
 * outside the document throws, so `invalidTokens` is always empty; it is kept for
 * existing callers.
 */
export function parsePageRange(
  expr: string,
  totalPages: number,
  options: { unique?: boolean; rejectRepeats?: boolean } = {}
): { indices: number[]; invalidTokens: string[] } {
  const size = `the document has ${totalPages} page${totalPages === 1 ? '' : 's'}`;
  if (!Number.isInteger(totalPages) || totalPages < 1) {
    throw new Error('The document has no pages to choose from.');
  }
  const indices: number[] = [];
  const seen = new Set<number>();
  const pushPage = (page: number) => {
    if (seen.has(page)) {
      if (options.rejectRepeats) throw new Error(`Page ${page} is named more than once. Name each page once.`);
      if (options.unique) return;
    }
    seen.add(page);
    indices.push(page - 1);
  };
  const readPage = (word: string, part: string): number => {
    const page = /^first$/i.test(word) ? 1 : /^(last|end)$/i.test(word) ? totalPages : Number(word);
    if (page < 1 || page > totalPages) {
      throw new Error(`Page range "${part}" is outside the document: ${size}. Use pages 1 to ${totalPages}.`);
    }
    return page;
  };

  for (const raw of expr.split(/[,;]/)) {
    const part = raw.trim();
    const keyword = part.toLowerCase();
    if (keyword === 'all' || keyword === 'odd' || keyword === 'even') {
      const step = keyword === 'all' ? 1 : 2;
      const start = keyword === 'even' ? 2 : 1;
      if (start > totalPages) throw new Error(`There are no even pages: ${size}.`);
      for (let p = start; p <= totalPages; p += step) pushPage(p);
      continue;
    }
    const match = part.match(/^(\d+|first|last|end)(?:\s*-\s*(\d+|first|last|end))?$/i);
    if (!match) {
      throw new Error(
        `Cannot read "${part}" in the page range "${expr}". Use page numbers from 1, separated by commas, such as 1-3,5,8-last; or all, odd, even.`
      );
    }
    const start = readPage(match[1], part);
    const end = match[2] === undefined ? start : readPage(match[2], part);
    const step = start <= end ? 1 : -1;
    for (let p = start; p !== end + step; p += step) pushPage(p);
  }

  return { indices, invalidTokens: [] };
}

export async function inspectPdfMetadata(pdfBytes: Uint8Array): Promise<PdfMetadataInfo> {
  const doc = await loadReadablePdf(pdfBytes);
  const pages = doc.getPages().map((page, index) => {
    const { width, height } = page.getSize();
    return {
      pageNumber: index + 1,
      index,
      width: Math.round(Math.abs(width) * 100) / 100,
      height: Math.round(Math.abs(height) * 100) / 100,
      rotation: ((page.getRotation().angle % 360) + 360) % 360
    };
  });

  const formFieldCount = doc.getForm().getFields().length;

  return {
    pageCount: pages.length,
    title: doc.getTitle() ?? '',
    author: doc.getAuthor() ?? '',
    formFieldCount,
    pages
  };
}

export async function renderPdfThumbnails(
  pdfBytes: Uint8Array,
  options: { maxPages?: number; targetWidth?: number } = {}
): Promise<PdfThumbnailItem[]> {
  const pdfDoc = await openPdfJsDocument(pdfBytes);
  const limit = Math.min(pdfDoc.numPages, options.maxPages ?? 60);
  const targetWidth = options.targetWidth ?? 180;
  const items: PdfThumbnailItem[] = [];

  try {
    for (let pageNum = 1; pageNum <= limit; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.max(0.2, Math.min(1.5, targetWidth / Math.max(1, baseViewport.width)));
      const viewport = page.getViewport({ scale });

      let dataUrl = '';
      if (typeof document !== 'undefined') {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport }).promise;
          dataUrl = canvas.toDataURL('image/png');
        }
      }

      items.push({
        pageNumber: pageNum,
        index: pageNum - 1,
        width: Math.round(baseViewport.width),
        height: Math.round(baseViewport.height),
        dataUrl
      });
    }
  } finally {
    await pdfDoc.destroy();
  }

  return items;
}

export type SamplePdfVariant = 'standard' | 'with-blanks' | 'with-form' | 'pair-a' | 'pair-b';

export async function generateSamplePdf(variant: SamplePdfVariant = 'standard'): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Jellykit Sample PDF (${variant})`);
  doc.setAuthor('Jellykit Site');
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await doc.embedFont(StandardFonts.Helvetica);

  const drawDecoratedPage = (
    label: string,
    subtitle: string,
    accent: [number, number, number],
    pageNum: number,
    total: number,
    fontB: PDFFont,
    fontR: PDFFont
  ) => {
    const page = doc.addPage(PageSizes.Letter);
    const { width, height } = page.getSize();
    const ink = rgb(0.07, 0.07, 0.07);
    page.drawRectangle({
      x: 42,
      y: height - 132,
      width: width - 84,
      height: 90,
      color: rgb(accent[0], accent[1], accent[2]),
      borderColor: ink,
      borderWidth: 2
    });
    page.drawText(label, { x: 60, y: height - 86, size: 26, font: fontB, color: ink });
    page.drawText(subtitle, { x: 60, y: height - 112, size: 12, font: fontR, color: ink });

    page.drawRectangle({
      x: 42,
      y: 120,
      width: width - 84,
      height: height - 280,
      color: rgb(0.98, 0.97, 0.94),
      borderColor: ink,
      borderWidth: 1.5
    });
    page.drawText(`Sample Document Block · Sheet ${pageNum} of ${total}`, {
      x: 62,
      y: height - 200,
      size: 14,
      font: fontB,
      color: ink
    });
    page.drawText(
      'Processed 100% locally in your browser with pdf-lib and pdfjs-dist. Zero uploads.',
      { x: 62, y: height - 228, size: 11, font: fontR, color: rgb(0.28, 0.26, 0.23) }
    );
    page.drawText(`Page ${pageNum} / ${total}`, {
      x: width - 110,
      y: 44,
      size: 10,
      font: fontB,
      color: ink
    });
    return page;
  };

  if (variant === 'with-blanks') {
    drawDecoratedPage('CONTENT PAGE 1', 'First active page', [1, 0.85, 0.3], 1, 4, fontBold, fontReg);
    doc.addPage(PageSizes.Letter); // Page 2: genuinely blank
    drawDecoratedPage('CONTENT PAGE 3', 'Second active page', [0.43, 0.91, 0.72], 3, 4, fontBold, fontReg);
    doc.addPage(PageSizes.Letter); // Page 4: genuinely blank
    return doc.save();
  }

  if (variant === 'with-form') {
    const p1 = drawDecoratedPage('INTERACTIVE FORM', 'Contains AcroForm fields', [0.5, 0.85, 1], 1, 2, fontBold, fontReg);
    const form = doc.getForm();
    p1.drawText('Applicant Name:', { x: 64, y: 480, size: 11, font: fontBold, color: rgb(0.07, 0.07, 0.07) });
    const nameField = form.createTextField('applicant_name');
    nameField.setText('Ada Lovelace');
    nameField.addToPage(p1, { x: 64, y: 442, width: 280, height: 28 });

    p1.drawText('Confirm Local Processing:', { x: 96, y: 404, size: 11, font: fontReg, color: rgb(0.07, 0.07, 0.07) });
    const agreeBox = form.createCheckBox('local_confirm');
    agreeBox.check();
    agreeBox.addToPage(p1, { x: 64, y: 398, width: 20, height: 20 });

    drawDecoratedPage('SUMMARY PAGE 2', 'Static confirmation page', [1, 0.85, 0.3], 2, 2, fontBold, fontReg);
    return doc.save();
  }

  if (variant === 'pair-a') {
    const accents: Array<[number, number, number]> = [[1, 0.85, 0.3], [0.43, 0.91, 0.72], [0.5, 0.85, 1]];
    for (let i = 0; i < 3; i++) {
      drawDecoratedPage(`DOC A · PAGE ${i + 1}`, 'Front-side scan stream', accents[i], i + 1, 3, fontBold, fontReg);
    }
    return doc.save();
  }

  if (variant === 'pair-b') {
    const accents: Array<[number, number, number]> = [[1, 0.42, 0.37], [0.77, 0.71, 0.99], [1, 0.66, 0.3]];
    // Reverse order B3, B2, B1 to demonstrate duplex scan interleave
    for (let i = 3; i >= 1; i--) {
      drawDecoratedPage(`DOC B · PAGE ${i}`, 'Reverse-side scan stream', accents[i - 1], 4 - i, 3, fontBold, fontReg);
    }
    return doc.save();
  }

  const accents: Array<[number, number, number]> = [
    [1, 0.85, 0.3],
    [0.43, 0.91, 0.72],
    [0.5, 0.85, 1],
    [0.77, 0.71, 0.99]
  ];
  for (let i = 0; i < 4; i++) {
    drawDecoratedPage(`JELLYKIT SAMPLE · PAGE ${i + 1}`, `Clean test sheet #${i + 1}`, accents[i], i + 1, 4, fontBold, fontReg);
  }
  return doc.save();
}

export async function mergePdfs(
  items: Array<{ bytes: Uint8Array; pageRange?: string }>
): Promise<Uint8Array> {
  if (items.length === 0) {
    throw new Error('Provide at least one PDF document to merge.');
  }
  const merged = await PDFDocument.create();
  for (const item of items) {
    const src = await openForPages(item.bytes);
    const count = src.getPageCount();
    const { indices } = parsePageRange(item.pageRange ?? 'all', count);
    const copied = await copyIntactPages(merged, src, indices);
    for (const p of copied) merged.addPage(p);
  }
  if (merged.getPageCount() === 0) {
    throw new Error('No pages remained after applying page ranges.');
  }
  return merged.save();
}

export async function splitPdf(
  bytes: Uint8Array,
  options: {
    mode: 'ranges' | 'every-n' | 'single';
    /** One output file per comma-separated part. */
    rangesText?: string;
    /** One output file per entry; a comma inside an entry stays in that file. */
    ranges?: string[];
    everyN?: number;
    baseName?: string;
  }
): Promise<PdfSplitOutput[]> {
  const src = await openForPages(bytes);
  const total = src.getPageCount();
  const base =
    (options.baseName || '')
      .replace(/\.pdf$/i, '')
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
      .replace(/^[.\s]+/, '') || 'document';
  const groups: Array<{ indices: number[]; label: string }> = [];

  if (options.mode === 'single') {
    for (let i = 0; i < total; i++) {
      groups.push({ indices: [i], label: `page-${i + 1}` });
    }
  } else if (options.mode === 'every-n') {
    const step = options.everyN ?? NaN;
    if (!Number.isInteger(step) || step < 1) {
      throw new Error('Pages per file (everyN) must be a whole number of at least 1.');
    }
    for (let start = 0; start < total; start += step) {
      const end = Math.min(total, start + step);
      const indices = Array.from({ length: end - start }, (_, k) => start + k);
      const label = start + 1 === end ? `page-${start + 1}` : `pages-${start + 1}-${end}`;
      groups.push({ indices, label });
    }
  } else {
    const rawGroups = options.ranges ?? (options.rangesText?.trim() ? options.rangesText.split(/[,;]/) : []);
    if (rawGroups.length === 0) {
      throw new Error('Enter at least one page range (e.g. 1-2, 3-4).');
    }
    for (const part of rawGroups) {
      groups.push({ indices: parsePageRange(part, total).indices, label: part.replace(/\s+/g, '').replace(/;/g, ',') });
    }
  }

  const outputs: PdfSplitOutput[] = [];
  const digits = Math.max(2, String(groups.length).length);
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    const outDoc = await PDFDocument.create();
    const copied = await copyIntactPages(outDoc, src, g.indices);
    for (const page of copied) outDoc.addPage(page);
    const outBytes = await outDoc.save();
    outputs.push({
      name: `${base}-${String(i + 1).padStart(digits, '0')}-${g.label}.pdf`,
      bytes: outBytes,
      pageCount: g.indices.length,
      pagesLabel: g.label
    });
  }
  return outputs;
}

export function zipSplitOutputs(outputs: PdfSplitOutput[]): Uint8Array {
  const entries: Record<string, Uint8Array> = {};
  for (const out of outputs) {
    entries[out.name] = out.bytes;
  }
  return zipSync(entries);
}

export async function rotatePdfPages(
  bytes: Uint8Array,
  perPageDelta: Record<number, number> | number
): Promise<Uint8Array> {
  const doc = await openForPages(bytes);
  const pages = doc.getPages();
  if (typeof perPageDelta === 'number') {
    assertQuarterTurn(perPageDelta);
  } else {
    assertPageIndices(Object.keys(perPageDelta).map(Number), pages.length);
    Object.values(perPageDelta).forEach(assertQuarterTurn);
  }
  checkPages(doc, doc.getPageIndices());
  pages.forEach((page, idx) => {
    const delta = typeof perPageDelta === 'number' ? perPageDelta : (perPageDelta[idx] ?? 0);
    if (delta === 0) return;
    const current = page.getRotation().angle;
    const next = (((current + delta) % 360) + 360) % 360;
    page.setRotation(degrees(next));
  });
  return doc.save();
}

export interface OrganizePageItem {
  sourceIndex: number | null;
  rotateDelta?: number;
}

export async function organizePdfPages(
  bytes: Uint8Array,
  items: OrganizePageItem[]
): Promise<Uint8Array> {
  if (items.length === 0) {
    throw new Error('At least one page must remain in the output PDF.');
  }
  const src = await openForPages(bytes);
  const total = src.getPageCount();
  const sourceIndices = items.flatMap((item) => (item.sourceIndex === null ? [] : [item.sourceIndex]));
  assertPageIndices(sourceIndices, total);
  for (const item of items) {
    assertQuarterTurn(item.rotateDelta ?? 0);
    if (item.sourceIndex === null && item.rotateDelta) {
      throw new Error('A blank page cannot be rotated. Leave out its rotation.');
    }
  }
  const first = getVisiblePage(src.getPage(0));
  const blankSize: [number, number] =
    first.rotation % 180 === 0 ? [first.width, first.height] : [first.height, first.width];

  const out = await PDFDocument.create();
  // One call for all pages, so that shared fonts and images are stored once.
  const copies = await copyIntactPages(out, src, sourceIndices);
  let next = 0;
  for (const item of items) {
    if (item.sourceIndex === null) {
      out.addPage(blankSize);
      continue;
    }
    const copied = copies[next++];
    if (item.rotateDelta) {
      const current = copied.getRotation().angle;
      copied.setRotation(degrees((((current + item.rotateDelta) % 360) + 360) % 360));
    }
    out.addPage(copied);
  }
  return out.save();
}

export async function reorderPdfPages(bytes: Uint8Array, order0Based: number[]): Promise<Uint8Array> {
  return organizePdfPages(
    bytes,
    order0Based.map((sourceIndex) => ({ sourceIndex }))
  );
}

export async function deletePdfPages(bytes: Uint8Array, deleteIndices0Based: number[]): Promise<Uint8Array> {
  const src = await openForPages(bytes);
  const total = src.getPageCount();
  if (deleteIndices0Based.length === 0) {
    throw new Error('Select at least one page to delete.');
  }
  assertPageIndices(deleteIndices0Based, total);
  const removeSet = new Set(deleteIndices0Based);
  const kept = Array.from({ length: total }, (_, i) => i).filter((i) => !removeSet.has(i));
  if (kept.length === 0) {
    throw new Error('Cannot delete all pages from a PDF. Keep at least 1 page.');
  }
  return reorderPdfPages(bytes, kept);
}

export async function extractPdfPages(bytes: Uint8Array, extractIndices0Based: number[]): Promise<Uint8Array> {
  if (extractIndices0Based.length === 0) {
    throw new Error('Select at least one page to extract.');
  }
  return reorderPdfPages(bytes, extractIndices0Based);
}

export async function extractOddEvenPdf(bytes: Uint8Array, mode: 'odd' | 'even'): Promise<Uint8Array> {
  const src = await openForPages(bytes);
  const total = src.getPageCount();
  const indices: number[] = [];
  for (let i = 0; i < total; i++) {
    const pageNum = i + 1;
    if (mode === 'odd' && pageNum % 2 === 1) indices.push(i);
    if (mode === 'even' && pageNum % 2 === 0) indices.push(i);
  }
  if (indices.length === 0) {
    throw new Error(`Document has no ${mode} pages to extract.`);
  }
  return reorderPdfPages(bytes, indices);
}

export async function reversePdfPages(bytes: Uint8Array): Promise<Uint8Array> {
  const src = await openForPages(bytes);
  const total = src.getPageCount();
  const reversed = Array.from({ length: total }, (_, i) => total - 1 - i);
  return reorderPdfPages(bytes, reversed);
}

export async function duplicatePdfPages(
  bytes: Uint8Array,
  options: {
    mode: 'repeat-doc' | 'per-page-counts';
    repeatCount?: number;
    pageCopies?: number[];
  }
): Promise<Uint8Array> {
  const src = await openForPages(bytes);
  const total = src.getPageCount();
  const indices: number[] = [];
  const readCopies = (value: number | undefined, what: string): number => {
    if (value === undefined || !Number.isInteger(value) || value < 1 || value > 20) {
      throw new Error(`${what} must be a whole number from 1 to 20.`);
    }
    return value;
  };

  if (options.mode === 'repeat-doc') {
    const reps = readCopies(options.repeatCount, 'The number of copies (repeatCount)');
    for (let r = 0; r < reps; r++) {
      for (let i = 0; i < total; i++) indices.push(i);
    }
  } else {
    const counts = options.pageCopies ?? [];
    if (counts.length !== total) {
      throw new Error(`Give one number of copies per page: the document has ${total} pages, but ${counts.length} were given.`);
    }
    for (let i = 0; i < total; i++) {
      const copies = readCopies(counts[i], `The number of copies of page ${i + 1}`);
      for (let c = 0; c < copies; c++) indices.push(i);
    }
  }

  return reorderPdfPages(bytes, indices);
}

export async function interleavePdfs(
  bytesA: Uint8Array,
  bytesB: Uint8Array,
  options: { reverseB?: boolean } = {}
): Promise<Uint8Array> {
  const docA = await openForPages(bytesA);
  const docB = await openForPages(bytesB);
  const countA = docA.getPageCount();
  const countB = docB.getPageCount();

  const indicesB = Array.from({ length: countB }, (_, i) => i);
  if (options.reverseB) {
    indicesB.reverse();
  }

  const out = await PDFDocument.create();
  const maxLen = Math.max(countA, countB);
  const copiesA = await copyIntactPages(out, docA, docA.getPageIndices());
  const copiesB = await copyIntactPages(out, docB, indicesB);
  for (let i = 0; i < maxLen; i++) {
    if (i < countA) out.addPage(copiesA[i]);
    if (i < countB) out.addPage(copiesB[i]);
  }
  return out.save();
}

export async function cropPdfPages(
  bytes: Uint8Array,
  options: {
    top: number;
    right: number;
    bottom: number;
    left: number;
    unit?: PdfUnit;
    pageIndices?: number[];
    syncMediaBox?: boolean;
  }
): Promise<Uint8Array> {
  const doc = await openForPages(bytes);
  const topPt = readLength('top margin', options.top, options.unit);
  const rightPt = readLength('right margin', options.right, options.unit);
  const bottomPt = readLength('bottom margin', options.bottom, options.unit);
  const leftPt = readLength('left margin', options.left, options.unit);

  const pages = doc.getPages();
  assertPageIndices(options.pageIndices ?? [], pages.length);
  const targetSet = options.pageIndices ? new Set(options.pageIndices) : null;

  checkPages(doc, doc.getPageIndices());
  pages.forEach((page, idx) => {
    if (targetSet && !targetSet.has(idx)) return;
    const box = getVisiblePage(page);
    // The margins are those of the page as shown. Turn them back to the page's own edges.
    const shown = [topPt, rightPt, bottomPt, leftPt].map((margin) => margin / box.userUnit);
    const [top, right, bottom, left] = shown.map((_, edge) => shown[(edge + box.rotation / 90) % 4]);
    const newX = box.x + left;
    const newY = box.y + bottom;
    const newW = box.width - left - right;
    const newH = box.height - top - bottom;
    // 3 units is the smallest page that readers support (ISO 32000-1, annex C).
    if (newW < 3 || newH < 3) {
      throw new Error(`Cropping page ${idx + 1} by these margins leaves nothing to show. Use smaller margins.`);
    }
    page.setCropBox(newX, newY, newW, newH);
    if (options.syncMediaBox !== false) {
      page.setMediaBox(newX, newY, newW, newH);
    }
  });

  return doc.save();
}

function parseHexRgb(hex?: string): [number, number, number] {
  const clean = (hex ?? '#ffffff').trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`"${hex}" is not a colour. Use the form #RRGGBB, such as #ffffff.`);
  }
  return [
    parseInt(clean.slice(0, 2), 16) / 255,
    parseInt(clean.slice(2, 4), 16) / 255,
    parseInt(clean.slice(4, 6), 16) / 255
  ];
}

export async function addPdfMargins(
  bytes: Uint8Array,
  options: {
    top: number;
    right: number;
    bottom: number;
    left: number;
    unit?: PdfUnit;
    backgroundHex?: string;
    pageIndices?: number[];
    /** Accept that links, comments and form fields of the changed pages are lost. */
    dropAnnotations?: boolean;
  }
): Promise<Uint8Array> {
  const src = await openForPages(bytes);
  const out = await PDFDocument.create();
  const topPt = readLength('top margin', options.top, options.unit);
  const rightPt = readLength('right margin', options.right, options.unit);
  const bottomPt = readLength('bottom margin', options.bottom, options.unit);
  const leftPt = readLength('left margin', options.left, options.unit);
  const [br, bg, bb] = parseHexRgb(options.backgroundHex);
  const targetSet = options.pageIndices ? new Set(options.pageIndices) : null;

  const total = src.getPageCount();
  assertPageIndices(options.pageIndices ?? [], total);
  const changed = src.getPageIndices().filter((i) => !targetSet || targetSet.has(i));
  const unchanged = src.getPageIndices().filter((i) => targetSet && !targetSet.has(i));
  const redrawn = await embedVisiblePages(out, src, changed, options.dropAnnotations);
  const copies = await copyIntactPages(out, src, unchanged);
  for (let i = 0; i < total; i++) {
    if (targetSet && !targetSet.has(i)) {
      out.addPage(copies[unchanged.indexOf(i)]);
      continue;
    }
    const page = redrawn[changed.indexOf(i)];
    const newW = page.width + leftPt + rightPt;
    const newH = page.height + topPt + bottomPt;
    const outPage = out.addPage([newW, newH]);
    outPage.drawRectangle({ x: 0, y: 0, width: newW, height: newH, color: rgb(br, bg, bb) });
    page.draw(outPage, { x: leftPt, y: bottomPt, width: page.width, height: page.height });
  }

  return out.save();
}

export type PageSizePreset = 'A4' | 'Letter' | 'Legal' | 'A3' | 'A5' | 'Tabloid' | 'Custom';

export function resolvePageSizeDimensions(
  preset: PageSizePreset,
  customWidthPt?: number,
  customHeightPt?: number
): [number, number] {
  switch (preset) {
    case 'A4':
      return [...PageSizes.A4];
    case 'Letter':
      return [...PageSizes.Letter];
    case 'Legal':
      return [...PageSizes.Legal];
    case 'A3':
      return [...PageSizes.A3];
    case 'A5':
      return [...PageSizes.A5];
    case 'Tabloid':
      return [...PageSizes.Tabloid];
    case 'Custom': {
      const isUsable = (value?: number): value is number => Number.isFinite(value) && value! >= 36;
      if (!isUsable(customWidthPt) || !isUsable(customHeightPt)) {
        throw new Error('A custom page size needs a width and a height of at least 36 pt (0.5 in, 12.7 mm).');
      }
      return [customWidthPt, customHeightPt];
    }
    default:
      throw new Error(`Unknown page size "${preset}". Use A4, Letter, Legal, A3, A5, Tabloid or Custom.`);
  }
}

export async function resizePdfPages(
  bytes: Uint8Array,
  options: {
    preset: PageSizePreset;
    customWidthPt?: number;
    customHeightPt?: number;
    orientation?: 'auto' | 'portrait' | 'landscape';
    fit?: 'contain' | 'cover' | 'stretch';
    /** Accept that links, comments and form fields are lost. */
    dropAnnotations?: boolean;
  }
): Promise<Uint8Array> {
  const src = await openForPages(bytes);
  const out = await PDFDocument.create();
  const [baseW, baseH] = resolvePageSizeDimensions(
    options.preset,
    options.customWidthPt,
    options.customHeightPt
  );
  const orient = options.orientation ?? 'auto';
  const fit = options.fit ?? 'contain';
  assertOneOf('orientation', orient, ['auto', 'portrait', 'landscape']);
  assertOneOf('fit', fit, ['contain', 'cover', 'stretch']);

  for (const page of await embedVisiblePages(out, src, src.getPageIndices(), options.dropAnnotations)) {
    const { width: srcW, height: srcH } = page;
    const isSrcLandscape = srcW > srcH;

    let targetW = Math.min(baseW, baseH);
    let targetH = Math.max(baseW, baseH);
    if (options.preset === 'Custom' && orient === 'auto') {
      targetW = baseW;
      targetH = baseH;
    } else if (orient === 'landscape' || (orient === 'auto' && isSrcLandscape)) {
      targetW = Math.max(baseW, baseH);
      targetH = Math.min(baseW, baseH);
    }

    const outPage = out.addPage([targetW, targetH]);
    outPage.drawRectangle({ x: 0, y: 0, width: targetW, height: targetH, color: rgb(1, 1, 1) });

    let drawW = targetW;
    let drawH = targetH;
    if (fit === 'contain') {
      const scale = Math.min(targetW / Math.max(1, srcW), targetH / Math.max(1, srcH));
      drawW = srcW * scale;
      drawH = srcH * scale;
    } else if (fit === 'cover') {
      const scale = Math.max(targetW / Math.max(1, srcW), targetH / Math.max(1, srcH));
      drawW = srcW * scale;
      drawH = srcH * scale;
    }

    page.draw(outPage, {
      x: (targetW - drawW) / 2,
      y: (targetH - drawH) / 2,
      width: drawW,
      height: drawH
    });
  }

  return out.save();
}

export async function createNUpPdf(
  bytes: Uint8Array,
  options: {
    nUp: 2 | 4 | 6 | 9;
    sheetPreset?: 'A4' | 'Letter';
    orientation?: 'auto' | 'portrait' | 'landscape';
    marginPt?: number;
    gutterPt?: number;
    drawBorders?: boolean;
    /** Accept that links, comments and form fields are lost. */
    dropAnnotations?: boolean;
  }
): Promise<Uint8Array> {
  const src = await openForPages(bytes);
  const out = await PDFDocument.create();
  const [baseW, baseH] = resolvePageSizeDimensions(options.sheetPreset ?? 'A4');

  const nUp = options.nUp;
  // Any other number gets a layout that does not fit, and 0 never ends.
  assertOneOf('number of pages per sheet', nUp, [2, 4, 6, 9]);
  let cols = 2;
  let rows = 1;
  let autoLandscape = true;
  if (nUp === 4) {
    cols = 2;
    rows = 2;
    autoLandscape = false;
  } else if (nUp === 6) {
    cols = 3;
    rows = 2;
    autoLandscape = true;
  } else if (nUp === 9) {
    cols = 3;
    rows = 3;
    autoLandscape = false;
  }

  const orient = options.orientation ?? 'auto';
  assertOneOf('orientation', orient, ['auto', 'portrait', 'landscape']);
  const useLandscape = orient === 'landscape' || (orient === 'auto' && autoLandscape);
  const sheetW = useLandscape ? Math.max(baseW, baseH) : Math.min(baseW, baseH);
  const sheetH = useLandscape ? Math.min(baseW, baseH) : Math.max(baseW, baseH);
  if (useLandscape && nUp === 4) {
    cols = 2;
    rows = 2;
  } else if (!useLandscape && nUp === 2) {
    cols = 1;
    rows = 2;
  } else if (!useLandscape && nUp === 6) {
    cols = 2;
    rows = 3;
  }

  const margin = readLength('margin', options.marginPt ?? 18);
  const gutter = readLength('gutter', options.gutterPt ?? 10);
  const cellW = (sheetW - margin * 2 - gutter * (cols - 1)) / cols;
  const cellH = (sheetH - margin * 2 - gutter * (rows - 1)) / rows;
  if (cellW < 10 || cellH < 10) {
    throw new Error('The margin and gutter leave no room for the pages. Use smaller values.');
  }
  const pages = await embedVisiblePages(out, src, src.getPageIndices(), options.dropAnnotations);

  const total = src.getPageCount();
  for (let start = 0; start < total; start += nUp) {
    const sheet = out.addPage([sheetW, sheetH]);
    sheet.drawRectangle({ x: 0, y: 0, width: sheetW, height: sheetH, color: rgb(1, 1, 1) });

    for (let slot = 0; slot < nUp && start + slot < total; slot++) {
      const page = pages[start + slot];
      const { width: srcW, height: srcH } = page;

      const col = slot % cols;
      const rowFromTop = Math.floor(slot / cols);
      const cellX = margin + col * (cellW + gutter);
      const cellY = sheetH - margin - (rowFromTop + 1) * cellH - rowFromTop * gutter;

      const scale = Math.min(cellW / Math.max(1, srcW), cellH / Math.max(1, srcH));
      const drawW = srcW * scale;
      const drawH = srcH * scale;

      page.draw(sheet, {
        x: cellX + (cellW - drawW) / 2,
        y: cellY + (cellH - drawH) / 2,
        width: drawW,
        height: drawH
      });

      if (options.drawBorders) {
        sheet.drawRectangle({
          x: cellX,
          y: cellY,
          width: cellW,
          height: cellH,
          borderColor: rgb(0.7, 0.7, 0.7),
          borderWidth: 0.75
        });
      }
    }
  }

  return out.save();
}

export function computeBookletImposition(sourcePageCount: number): {
  paddedCount: number;
  sheetCount: number;
  sides: BookletSheetPlan[];
} {
  if (!Number.isInteger(sourcePageCount) || sourcePageCount < 1) {
    throw new Error('The page count must be a whole number of at least 1.');
  }
  const paddedCount = Math.ceil(sourcePageCount / 4) * 4;
  const sheetCount = paddedCount / 4;
  const sides: BookletSheetPlan[] = [];

  for (let s = 0; s < sheetCount; s++) {
    const frontLeft = paddedCount - 2 * s;
    const frontRight = 2 * s + 1;
    const backLeft = 2 * s + 2;
    const backRight = paddedCount - 2 * s - 1;

    sides.push({
      sheet: s + 1,
      side: 'Front',
      leftPage: frontLeft <= sourcePageCount ? frontLeft : null,
      rightPage: frontRight <= sourcePageCount ? frontRight : null
    });
    sides.push({
      sheet: s + 1,
      side: 'Back',
      leftPage: backLeft <= sourcePageCount ? backLeft : null,
      rightPage: backRight <= sourcePageCount ? backRight : null
    });
  }

  return { paddedCount, sheetCount, sides };
}

export async function createBookletPdf(
  bytes: Uint8Array,
  options: {
    sheetPreset?: 'A4' | 'Letter';
    marginPt?: number;
    drawFoldLine?: boolean;
    /** Accept that links, comments and form fields are lost. */
    dropAnnotations?: boolean;
  } = {}
): Promise<{ bytes: Uint8Array; plan: BookletSheetPlan[]; paddedCount: number; blankPagesAdded: number }> {
  const src = await openForPages(bytes);
  const sourceCount = src.getPageCount();
  const { paddedCount, sides } = computeBookletImposition(sourceCount);
  const out = await PDFDocument.create();

  const [baseW, baseH] = resolvePageSizeDimensions(options.sheetPreset ?? 'Letter');
  const sheetW = Math.max(baseW, baseH);
  const sheetH = Math.min(baseW, baseH);
  const margin = readLength('margin', options.marginPt ?? 12);
  const halfW = (sheetW - margin * 2) / 2;
  const slotH = sheetH - margin * 2;
  if (halfW < 10 || slotH < 10) {
    throw new Error('The margin leaves no room for the pages. Use a smaller value.');
  }
  const pages = await embedVisiblePages(out, src, src.getPageIndices(), options.dropAnnotations);

  const drawHalf = (
    outPage: ReturnType<PDFDocument['addPage']>,
    pageOneBased: number | null,
    xOrigin: number
  ) => {
    if (!pageOneBased) return;
    const page = pages[pageOneBased - 1];
    const { width: srcW, height: srcH } = page;
    const scale = Math.min(halfW / Math.max(1, srcW), slotH / Math.max(1, srcH));
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    page.draw(outPage, {
      x: xOrigin + (halfW - drawW) / 2,
      y: margin + (slotH - drawH) / 2,
      width: drawW,
      height: drawH
    });
  };

  for (const side of sides) {
    const outPage = out.addPage([sheetW, sheetH]);
    outPage.drawRectangle({ x: 0, y: 0, width: sheetW, height: sheetH, color: rgb(1, 1, 1) });
    drawHalf(outPage, side.leftPage, margin);
    drawHalf(outPage, side.rightPage, margin + halfW);

    if (options.drawFoldLine) {
      outPage.drawLine({
        start: { x: sheetW / 2, y: 8 },
        end: { x: sheetW / 2, y: sheetH - 8 },
        thickness: 0.6,
        color: rgb(0.78, 0.78, 0.78)
      });
    }
  }

  return {
    bytes: await out.save(),
    plan: sides,
    paddedCount,
    blankPagesAdded: paddedCount - sourceCount
  };
}

/** Removes every object that nothing in the file refers to any more, so that its content is not stored in the output. */
async function dropUnusedObjects(doc: PDFDocument): Promise<void> {
  // New fonts are only written on request; until then, references to them lead nowhere.
  await doc.flush();
  const { context } = doc;
  const used = new Set<unknown>();
  const queue: unknown[] = Object.values(context.trailerInfo);
  while (queue.length > 0) {
    const value = queue.pop();
    if (used.has(value)) continue;
    used.add(value);
    if (value instanceof PDFRef) queue.push(context.lookup(value));
    else if (value instanceof PDFArray) for (const item of value.asArray()) queue.push(item);
    else if (value instanceof PDFStream) queue.push(value.dict);
    else if (value instanceof PDFDict) for (const [, entry] of value.entries()) queue.push(entry);
  }
  for (const [ref] of context.enumerateIndirectObjects()) {
    if (!used.has(ref)) context.delete(ref);
  }
}

export interface FieldLeftOut {
  name: string;
  /** hidden: readers do not show it on screen. password: readers show it masked. unsigned: an empty signature field. */
  reason: 'hidden' | 'password' | 'unsigned';
  /** True when the same field is also drawn in another place, where it was visible. */
  shownElsewhere: boolean;
}

/** Annotation flags Hidden (bit 2) and NoView (bit 6), ISO 32000-1, table 165. */
const NOT_ON_SCREEN = 2 | 32;

/** The stored picture or pictures of a field in one place, or undefined. */
const storedPicture = (widget: PDFDict): unknown => {
  const pictures = widget.lookup(PDFName.of('AP'));
  return pictures instanceof PDFDict ? pictures.lookup(PDFName.of('N')) : undefined;
};

/** The value of a tick box or radio button as a name, or undefined when it has none. Some programs write it as text. */
function tickValue(field: PDFField): PDFName | undefined {
  const value = field.acroField.dict.context.lookup(field.acroField.getInheritableAttribute(PDFName.of('V')));
  const isText = value instanceof PDFString || value instanceof PDFHexString;
  const name = isText ? PDFName.of(value.decodeText()) : value;
  return name instanceof PDFName && name.decodeText() !== '' ? name : undefined;
}

/** The text of a name. pdf-lib reads #E9 as one byte, but #e9 as three characters. */
const nameText = (name: PDFName | undefined) =>
  name?.decodeText().replace(/#([\da-f]{2})/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));

/** True for the same name, also in two spellings, such as /Mari#E9 and /Mari#e9. */
const isSameName = (a: PDFName | undefined, b: PDFName | undefined): boolean => nameText(a) === nameText(b);

/** The entry with the given name, in any spelling. */
const entryNamed = (dict: PDFDict, name: PDFName) => dict.entries().find(([key]) => isSameName(key, name))?.[1];

const OFF = PDFName.of('Off');

/** Draws the pictures of a field again. Of a choice, pdf-lib draws the stored code, but readers show the text that belongs to it. */
function drawCurrentValue(doc: PDFDocument, field: PDFField): void {
  const { dict } = field.acroField;
  const key = PDFName.of('V');
  const stored = dict.get(key);
  if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
    const options = field.acroField.getOptions();
    const texts = field.acroField.getValues().map((code) => {
      const option = options.find(({ value }) => value.decodeText() === code.decodeText());
      return PDFHexString.fromText((option?.display ?? code).decodeText());
    });
    if (texts.length > 0) dict.set(key, dict.context.obj(texts));
  }
  try {
    field.defaultUpdateAppearances(doc.getForm().getDefaultFont());
  } finally {
    if (stored) dict.set(key, stored);
    else dict.delete(key);
  }
}

/**
 * Throws when the value of tick boxes or radio buttons is not what they show. The
 * boxes of one field can stand for different choices, such as Oui and Non: the
 * value is the name of the picture of the box that is on.
 */
function checkTicks(field: PDFField): void {
  const value = tickValue(field);
  if (!value) return;
  const isTickBox = field instanceof PDFCheckBox;
  const boxes = field.acroField.getWidgets().flatMap((widget) => {
    const state = widget.getAppearanceState() ?? value;
    const pictures = storedPicture(widget.dict);
    // A tick box without pictures is drawn later, with the name of its state.
    if (pictures ? !(pictures instanceof PDFDict) : !isTickBox) return [];
    const has = (name: PDFName) => (pictures instanceof PDFDict ? !!entryNamed(pictures, name) : isSameName(name, state));
    return [{ state, hasState: isSameName(state, value), hasValue: has(value), isOn: state !== OFF && has(state) }];
  });
  // Of radio buttons with the same name, one can be on alone.
  const oneIsEnough =
    field instanceof PDFRadioGroup && field.isMutuallyExclusive() && boxes.some(({ hasState, hasValue }) => hasState && hasValue);
  const wrong =
    value === OFF
      ? boxes.find(({ isOn }) => isOn)
      : boxes.some(({ hasValue }) => hasValue)
        ? boxes.find(({ hasState, hasValue, isOn }) => !hasState && (isOn || (hasValue && !oneIsEnough)))
        : // No picture has the name of the value. A tick box still shows whether it is on.
          boxes.find(({ state, isOn }) => (isTickBox ? state === OFF : isOn));
  if (wrong) {
    throw new Error(`the tick box or button "${field.getName()}" has the value ${nameText(value)}, but is shown as ${nameText(wrong.state)}`);
  }
}

/**
 * Draws new pictures for the fields that have none, and for all texts when the file
 * says that its pictures are out of date (NeedAppearances). Throws when a value
 * cannot be drawn. A password is never drawn.
 */
function redrawFields(doc: PDFDocument, fields: PDFField[]): void {
  const form = doc.catalog.lookup(PDFName.of('AcroForm'), PDFDict);
  const isStale = form.lookup(PDFName.of('NeedAppearances')) === PDFBool.True;
  for (const field of fields) {
    if (field instanceof PDFSignature || (field instanceof PDFTextField && field.isPassword())) continue;
    const widgets = field.acroField.getWidgets();
    const isTick = field instanceof PDFCheckBox || field instanceof PDFRadioGroup;
    const holdsText = field instanceof PDFTextField || field instanceof PDFDropdown || field instanceof PDFOptionList;
    if (isStale && isTick) checkTicks(field);
    if ((isStale && holdsText) || !widgets.every((widget) => storedPicture(widget.dict))) {
      const value = isTick ? tickValue(field) : undefined;
      const names = isTick ? widgets.map((widget) => widget.getOnValue()) : [];
      try {
        drawCurrentValue(doc, field);
      } catch (error) {
        throw new Error(`the field "${field.getName()}" cannot be drawn, ${error instanceof Error ? error.message : String(error)}`);
      }
      names.forEach((name, i) => {
        const widget = widgets[i];
        // A box with a name is on only when that is the value. A box without one is on unless the value names another box.
        const isChosen = name ? isSameName(name, value) : !names.some((other) => isSameName(other, value));
        const state = widget.getAppearanceState() ?? (field instanceof PDFCheckBox ? (isChosen ? value : OFF) : undefined);
        // A picture that is new has another name than the state.
        if (state) widget.setAppearanceState(state === OFF || name ? state : widget.getOnValue() ?? state);
      });
    }
  }
}

/** Before pages are copied: makes the pictures of their fields show the current values. */
function redrawStaleFields(doc: PDFDocument, pageIndices: number[]): void {
  const form = doc.catalog.lookup(PDFName.of('AcroForm'));
  if (!(form instanceof PDFDict) || form.lookup(PDFName.of('NeedAppearances')) !== PDFBool.True) return;
  const shown = new Set(pageIndices.flatMap((index) => annotationsOf(doc.getPage(index).node)));
  try {
    const fields = doc.getForm().getFields();
    redrawFields(
      doc,
      fields.filter((field) =>
        field.acroField.getWidgets().some((widget) => shown.has(widget.dict) && !(widget.getFlags() & NOT_ON_SCREEN))
      )
    );
  } catch (error) {
    throw new Error(
      `The file says that the pictures of its form fields are out of date, and ${error instanceof Error ? error.message : String(error)}. Open the file in a PDF reader, save it there, and try again.`
    );
  }
}

/** The picture that readers show for a field in one place, or undefined when they show nothing. */
function shownPicture(field: PDFField, widget: PDFDict): PDFRef | undefined {
  const stored = storedPicture(widget);
  if (!stored) throw new Error(`the field "${field.getName()}" has no picture`);
  if (stored instanceof PDFStream) return widget.lookup(PDFName.of('AP'), PDFDict).get(PDFName.of('N')) as PDFRef;
  // Of several pictures, /AS names the one that is shown (ISO 32000-1, 12.5.5). /V is only the value.
  const state = widget.lookup(PDFName.of('AS')) ?? tickValue(field) ?? OFF;
  const picture = stored instanceof PDFDict && state instanceof PDFName ? entryNamed(stored, state) : undefined;
  return picture instanceof PDFRef && widget.context.lookup(picture) instanceof PDFStream ? picture : undefined;
}

/** Draws the picture of a field on the page where readers show it: ISO 32000-1, 12.5.5, algorithm 8.1. */
function drawPicture(page: PDFPage, widget: PDFDict, picture: PDFRef): void {
  const { context } = widget;
  let stream = context.lookup(picture, PDFStream);
  let ref = picture;
  const numbers = (dict: PDFDict, key: string) => {
    const list = dict.lookup(PDFName.of(key));
    return list instanceof PDFArray ? list.asArray().map((_, i) => list.lookup(i, PDFNumber).asNumber()) : undefined;
  };
  const [x1, y1, x2, y2] = numbers(widget, 'Rect')!;
  const [left, bottom, width, height] = [Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)];
  const box = numbers(stream.dict, 'BBox') ?? [0, 0, width, height];
  const [a, b, c, d, e, f] = numbers(stream.dict, 'Matrix') ?? [1, 0, 0, 1, 0, 0];
  const corners = [0, 2].flatMap((i) => [1, 3].map((j) => [a * box[i] + c * box[j] + e, b * box[i] + d * box[j] + f]));
  const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
  const [boxLeft, boxBottom] = [Math.min(...xs), Math.min(...ys)];
  const scaleX = width / (Math.max(...xs) - boxLeft || width);
  const scaleY = height / (Math.max(...ys) - boxBottom || height);

  const layer = widget.get(PDFName.of('OC'));
  if (layer) {
    stream = stream.clone(context);
    stream.dict.set(PDFName.of('OC'), layer);
    ref = context.register(stream);
  }
  page.pushOperators(
    pushGraphicsState(),
    concatTransformationMatrix(scaleX, 0, 0, scaleY, left - boxLeft * scaleX, bottom - boxBottom * scaleY),
    drawObject(page.node.newXObject('FlatWidget', ref)),
    popGraphicsState()
  );
}

export async function flattenPdfForms(bytes: Uint8Array): Promise<{
  bytes: Uint8Array;
  /** Fields that are now drawn on the page in at least one place. */
  flattenedFieldCount: number;
  hadForms: boolean;
  /** Fields that were not drawn, in at least one place, because readers do not show their value. */
  fieldsLeftOut: FieldLeftOut[];
}> {
  const doc = await openForPages(bytes);
  checkPages(doc, doc.getPageIndices());
  let flattenedFieldCount = 0;
  const fieldsLeftOut: FieldLeftOut[] = [];
  try {
    const pagesOf = new Map<PDFDict, PDFPage[]>();
    for (const page of doc.getPages()) {
      for (const annotation of annotationsOf(page.node)) {
        pagesOf.set(annotation, [...(pagesOf.get(annotation) ?? []), page]);
      }
    }
    const form = doc.getForm();
    const fields = form.getFields();
    const places = new Set<PDFDict>();
    for (const field of fields) {
      const widgets = field.acroField.getWidgets();
      widgets.forEach((widget) => places.add(widget.dict));
      const isPassword = field instanceof PDFTextField && field.isPassword();
      const isUnsigned =
        field instanceof PDFSignature &&
        !field.acroField.getInheritableAttribute(PDFName.of('V')) &&
        !widgets.some((widget) => storedPicture(widget.dict));
      const shown = widgets.filter((widget) => {
        if (isPassword || isUnsigned || widget.getFlags() & NOT_ON_SCREEN || !pagesOf.has(widget.dict)) return false;
        const { width, height } = widget.getRectangle();
        return width !== 0 && height !== 0;
      });
      if (shown.length < widgets.length) {
        const reason = isPassword ? 'password' : isUnsigned ? 'unsigned' : 'hidden';
        fieldsLeftOut.push({ name: field.getName(), reason, shownElsewhere: shown.length > 0 });
      }
      if (shown.length === 0) continue;
      flattenedFieldCount++;
      redrawFields(doc, [field]);
      for (const { dict } of shown) {
        const picture = shownPicture(field, dict);
        if (picture) pagesOf.get(dict)!.forEach((page) => drawPicture(page, dict, picture));
      }
    }

    // Other parts of the file, such as its structure, may still refer to the fields. So the fields themselves are deleted.
    const removed = fields.map((field) => field.ref);
    for (const page of doc.getPages()) {
      const annotations = page.node.Annots();
      for (let i = (annotations?.size() ?? 0) - 1; i >= 0; i--) {
        const annotation = annotations!.lookup(i);
        if (annotation && !places.has(annotation as PDFDict)) continue;
        const ref = annotations!.get(i);
        if (ref instanceof PDFRef) removed.push(ref);
        annotations!.remove(i);
      }
    }
    fields.forEach((field) => form.acroForm.removeField(field.acroField));
    removed.forEach((ref) => doc.context.delete(ref));
  } catch (error) {
    throw new Error(
      `This form cannot be flattened: ${error instanceof Error ? error.message : String(error)}. Nothing was changed.`
    );
  }
  if (flattenedFieldCount === 0 && fieldsLeftOut.length === 0) {
    throw new Error('This PDF has no form fields to flatten.');
  }
  await dropUnusedObjects(doc);
  return {
    bytes: await doc.save(),
    flattenedFieldCount,
    hadForms: true,
    fieldsLeftOut
  };
}

export async function rasterizeFlattenPdf(
  bytes: Uint8Array,
  options: { dpi?: number } = {}
): Promise<Uint8Array> {
  if (typeof document === 'undefined') {
    throw new Error('Rasterized flatten requires a browser canvas environment.');
  }
  const dpi = Math.max(72, Math.min(300, options.dpi ?? 150));
  const scale = dpi / 72;
  const pdfDoc = await openPdfJsDocument(bytes);
  const out = await PDFDocument.create();

  try {
    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const baseVp = page.getViewport({ scale: 1 });
      const renderVp = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(renderVp.width));
      canvas.height = Math.max(1, Math.floor(renderVp.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Unable to acquire 2D canvas context.');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: renderVp }).promise;

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (!blob) throw new Error('Failed to encode flattened page bitmap.');
      const pngBytes = new Uint8Array(await blob.arrayBuffer());
      const embeddedImg = await out.embedPng(pngBytes);
      const outPage = out.addPage([baseVp.width, baseVp.height]);
      outPage.drawImage(embeddedImg, {
        x: 0,
        y: 0,
        width: baseVp.width,
        height: baseVp.height
      });
    }
  } finally {
    await pdfDoc.destroy();
  }

  return out.save();
}

export function analyzeCanvasBlankness(
  rgba: Uint8ClampedArray,
  options: {
    whiteCutoff?: number;
    varianceThreshold?: number;
    nonWhiteRatioThreshold?: number;
  } = {}
): { variance: number; nonWhiteRatio: number; isLikelyBlank: boolean } {
  const pixelCount = Math.floor(rgba.length / 4);
  if (pixelCount === 0) {
    return { variance: 0, nonWhiteRatio: 0, isLikelyBlank: true };
  }

  const whiteCutoff = options.whiteCutoff ?? 245;
  const varianceThreshold = options.varianceThreshold ?? 4.0;
  const nonWhiteRatioThreshold = options.nonWhiteRatioThreshold ?? 0.002;

  let sum = 0;
  let sumSq = 0;
  let nonWhite = 0;

  for (let i = 0; i < pixelCount; i++) {
    const idx = i * 4;
    const lum = 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
    sum += lum;
    sumSq += lum * lum;
    if (lum < whiteCutoff) {
      nonWhite++;
    }
  }

  const mean = sum / pixelCount;
  const variance = Math.max(0, sumSq / pixelCount - mean * mean);
  const nonWhiteRatio = nonWhite / pixelCount;
  const isLikelyBlank =
    variance <= varianceThreshold && nonWhiteRatio <= nonWhiteRatioThreshold;

  return {
    variance: Math.round(variance * 1000) / 1000,
    nonWhiteRatio: Math.round(nonWhiteRatio * 100000) / 100000,
    isLikelyBlank
  };
}

export async function detectBlankPdfPages(
  bytes: Uint8Array,
  options: {
    varianceThreshold?: number;
    nonWhiteRatioThreshold?: number;
    renderScale?: number;
  } = {}
): Promise<PdfBlankPageReport[]> {
  if (typeof document === 'undefined') {
    throw new Error('Finding blank pages requires a browser canvas: without it, a scanned page looks blank.');
  }
  const pdfDoc = await openPdfJsDocument(bytes);
  const reports: PdfBlankPageReport[] = [];
  const scale = options.renderScale ?? 0.5;

  try {
    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const textLength = textContent.items
        .map((item) => ('str' in item ? String(item.str) : ''))
        .join('')
        .trim().length;

      let variance = 0;
      let nonWhiteRatio = 0;
      let pixelBlank = true;

      if (typeof document !== 'undefined') {
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport }).promise;
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const stats = analyzeCanvasBlankness(imgData.data, {
            varianceThreshold: options.varianceThreshold,
            nonWhiteRatioThreshold: options.nonWhiteRatioThreshold
          });
          variance = stats.variance;
          nonWhiteRatio = stats.nonWhiteRatio;
          pixelBlank = stats.isLikelyBlank;
        }
      }

      const isBlank = textLength === 0 && pixelBlank;
      const reason = isBlank
        ? 'No text & uniform blank canvas'
        : textLength > 0
          ? `${textLength} text chars`
          : `Visual content (${(nonWhiteRatio * 100).toFixed(2)}% ink)`;

      reports.push({
        pageNumber: pageNum,
        index: pageNum - 1,
        textLength,
        variance,
        nonWhiteRatio,
        isBlank,
        reason
      });
    }
  } finally {
    await pdfDoc.destroy();
  }

  return reports;
}
