import { basename } from 'node:path';
import type {
  PageTextMetrics,
  PdfColorSpaceEntry,
  PdfFontItem,
  PdfPageDimensionItem,
  PdfSizeAnalysis,
  PdfStructureReport,
  PdfVersionInfo
} from '../../vendor/jellykit/engines/pdf-inspect-crypto';
import { type Family, type Field, type Outcome, ToolError } from '../lib/operation';

const engine = () => import('../../vendor/jellykit/engines/pdf-inspect-crypto');

export const pdfPath: Field = { type: 'string', description: 'Absolute path of the PDF file.', card: 'pdf' };
export const pagesField: Field = {
  type: 'string',
  description: 'Such as "1-3,5,8-last", or all, odd, even. Pages start at 1 and both ends count. Default: all pages.',
  card: '"1-3,8-last"|odd|even'
};

/** Pages as "1-3,5", in the given order. A very long list is cut, and says so. */
export function pageList(pages: number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    const first = pages[i];
    const step = pages[i + 1] - first;
    if (Math.abs(step) === 1) while (pages[i + 1] === pages[i] + step) i++;
    parts.push(first === pages[i] ? `${first}` : `${first}-${pages[i]}`);
  }
  return parts.length > 100 ? `${parts.slice(0, 100).join(',')}... (${pages.length} pages in all)` : parts.join(',');
}

/** Runs a part that reads one file. Its errors name the file and say what can be done. */
export async function withPdf<T>(path: string, work: () => T | Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ToolError || !(error instanceof Error)) throw error;
    const message = `"${basename(path)}": ${error.message}`;
    if (/is encrypted|protected by a password/.test(error.message)) {
      throw new ToolError('UNSUPPORTED', message, 'Ask for an unprotected copy of the file. Never ask for the password.');
    }
    if (/damaged|empty \(0 bytes\)|missing from the file/.test(error.message)) throw new ToolError('FILE_ERROR', message, 'Ask for an intact copy of the file.');
    throw error;
  }
}

/** Letters drawn as one sign, such as "ffi" in U+FB03. They look the same, but a search for the word does not find it. */
const JOINED_LETTERS = /[\ufb00-\ufb06]/g;
const separateLetters = (text: string) => text.replace(JOINED_LETTERS, (sign) => sign.normalize('NFKC'));
const hasJoinedLetters = (pages: PageTextMetrics[]) => pages.some(({ text }) => text.search(JOINED_LETTERS) >= 0);
const SEPARATED = 'Joined letters, which some files store as one sign, are read as separate letters: "ffi" is three.';

/** The warnings of all pages. The same one for many pages is given once, with the list of pages. */
function textWarnings(pages: PageTextMetrics[]): string[] {
  const warnings: string[] = [];
  const empty = [...new Set(pages.filter(({ text }) => !text).map(({ pageNumber }) => pageNumber))];
  if (empty.length) {
    warnings.push(`No text was found on page ${pageList(empty)}: blank, or a scan or picture. Use ocria-nano to read scans.`);
  }
  const groups = new Map<string, { warning: string; on: Set<number> }>();
  for (const page of pages) {
    for (const warning of page.warnings) {
      const key = warning.replace(/\bpage \d+/i, '');
      const group = groups.get(key) ?? { warning, on: new Set() };
      groups.set(key, group);
      group.on.add(page.pageNumber);
    }
  }
  for (const { warning, on } of groups.values()) {
    const list = pageList([...on]);
    warnings.push(on.size === 1 ? warning : warning.replace(/\b(p)age \d+( stores)?/i, (_, p, stores) => `${p}ages ${list}${stores ? ' store' : ''}`));
  }
  if (pages.some(({ integrityChecked }) => !integrityChecked)) {
    warnings.push('The file is encrypted but opens without a password. Damage and wrongly coded letters cannot be detected in it.');
  }
  return warnings;
}

function showSizes(items: PdfPageDimensionItem[]): Outcome & { sizes: object[] } {
  const groups = new Map<string, { size: object; pages: number[] }>();
  for (const { pageNumber, rotation, visible, widthPt, heightPt, widthMm, heightMm } of items) {
    const isCropped = visible.widthPt !== widthPt || visible.heightPt !== heightPt;
    const size = {
      format: visible.paperFormat === 'Custom' ? 'other' : visible.paperFormat,
      orientation: visible.orientation.toLowerCase(),
      width_mm: visible.widthMm,
      height_mm: visible.heightMm,
      width_pt: visible.widthPt,
      height_pt: visible.heightPt,
      rotation,
      ...(isCropped && { before_crop: { width_mm: widthMm, height_mm: heightMm, width_pt: widthPt, height_pt: heightPt } })
    };
    const key = JSON.stringify(size);
    const group = groups.get(key) ?? { size, pages: [] };
    groups.set(key, group);
    group.pages.push(pageNumber);
  }
  return {
    sizes: [...groups.values()].map(({ size, pages }) => ({ pages: pageList(pages), ...size })),
    assumptions: ['Sizes are those of the page as readers show it, turned and cropped. Names such as A4 allow a difference of 6 pt (2 mm).']
  };
}

function showVersion(version: PdfVersionInfo): Outcome {
  const isVersion = (value: string | null) => /^\d\.\d{1,2}$/.test(value ?? '');
  const header = isVersion(version.headerVersion) ? version.headerVersion : 'unknown';
  // The second version number is text from the file: only a real number counts.
  const isBad = version.catalogVersion !== null && !isVersion(version.catalogVersion);
  return {
    result: {
      header_version: header,
      effective_version: isBad ? header : isVersion(version.effectiveVersion) ? version.effectiveVersion : 'unknown',
      is_encrypted: version.isEncrypted,
      has_eof_marker: version.hasEofMarker,
      is_linearized: version.isLinearized,
      has_xref_stream: version.hasXrefStream ?? 'unknown',
      file_size_bytes: version.fileSizeBytes
    },
    warnings: [
      ...(isBad ? ['The file also states a version that is not a number. It is ignored.'] : []),
      ...(version.hasEofMarker ? [] : ['The end mark of the file is missing: it may be cut off.'])
    ]
  };
}

function showFonts(items: PdfFontItem[]): Outcome {
  const fonts = new Map<string, { name: string; type: string; embedded: boolean; subset: boolean; on: Set<number> }>();
  for (const { baseName, subtype, isEmbedded, isSubset, pages } of items) {
    // The engine also tells encodings and subsets of one font apart, which only looks like a repetition.
    const key = JSON.stringify([baseName, subtype, isEmbedded, isSubset]);
    const font = fonts.get(key) ?? { name: baseName, type: subtype, embedded: isEmbedded, subset: isSubset, on: new Set() };
    fonts.set(key, font);
    for (const page of pages) font.on.add(page);
  }
  const list = [...fonts.values()].map(({ on, ...font }) => ({ ...font, pages: pageList([...on].sort((a, b) => a - b)) }));
  return {
    result: { font_count: list.length, not_embedded_count: list.filter(({ embedded }) => !embedded).length },
    data: { fonts: list },
    assumptions: ['Fonts that only form fields or comments use are not listed.']
  };
}

function showColorSpaces(items: PdfColorSpaceEntry[]): Outcome {
  return {
    result: { color_space_count: items.length },
    data: { color_spaces: items.map(({ colorSpace, sources, pages }) => ({ name: colorSpace, found_in: sources, pages: pageList(pages) })) },
    assumptions: [
      'What a page draws without choosing a colour is black in DeviceGray, and is not listed. Comments and form fields are not read. "Page Resource" means that the page declares the colour space, used or not.'
    ]
  };
}

function showFileSize(size: PdfSizeAnalysis): Outcome {
  return {
    result: {
      total_file_bytes: size.totalFileBytes,
      is_approximate: size.approximate,
      categories: size.categories.map(({ category, bytes, percent }) => ({ category, bytes, percent }))
    },
    assumptions: size.approximate ? ['The parts are approximate: some objects are packed in groups in the file, and are measured unpacked.'] : [],
    warnings: size.warnings
  };
}

function showStructure(structure: PdfStructureReport): Outcome {
  const { outlineCount, nestedOutlineCount, outlineTitles } = structure;
  return {
    result: {
      page_count: structure.pageCount,
      top_level_bookmark_count: outlineCount,
      lower_bookmark_count: nestedOutlineCount,
      form_field_count: structure.acroFormFieldCount,
      is_tagged: structure.isTagged,
      has_attached_files: structure.hasEmbeddedFiles
    },
    data: { bookmarks: outlineTitles },
    assumptions: nestedOutlineCount ? ['Only the titles of top-level bookmarks are given; those below them are counted.'] : [],
    warnings: structure.warnings
  };
}

interface Line {
  text: string;
  page: number;
}
interface LineChange {
  removed: Line[];
  added: Line[];
}

/** Changed lines that stand next to each other. Each part says how many lines of the two lists it covers. */
function groupChanges(parts: Array<{ count: number; added: boolean; removed: boolean }>, first: Line[], second: Line[]): LineChange[] {
  const changes: LineChange[] = [];
  let change: LineChange | undefined;
  let [a, b] = [0, 0];
  for (const { count, added, removed } of parts) {
    if (added || removed) {
      if (!change) changes.push((change = { removed: [], added: [] }));
      if (added) change.added = change.added.concat(second.slice(b, b + count));
      else change.removed = change.removed.concat(first.slice(a, a + count));
    } else change = undefined;
    if (!added) a += count;
    if (!removed) b += count;
  }
  return changes;
}

/** The changes that a reader can see: without empty lines, which blank pages give, and without lines that only join their letters. */
async function listChanges(parts: Array<{ value: string; added: boolean; removed: boolean }>, first: PageTextMetrics[], second: PageTextMetrics[]): Promise<LineChange[]> {
  const { diffArrays } = await import('diff');
  const linesOf = (pages: PageTextMetrics[]) => pages.flatMap(({ text, pageNumber }) => text.split('\n').map((line) => ({ text: separateLetters(line), page: pageNumber })));
  // Every line of a part ends with a line break.
  const counted = parts.map(({ value, added, removed }) => ({ count: value.split('\n').length - 1, added, removed }));
  const changes = groupChanges(counted, linesOf(first), linesOf(second)).map(({ removed, added }) => ({ removed: removed.filter(({ text }) => text), added: added.filter(({ text }) => text) }));
  const isJoined = hasJoinedLetters([...first, ...second]);
  return changes
    .flatMap((change) => {
      const texts = (lines: Line[]) => lines.map(({ text }) => text);
      const again = isJoined && diffArrays(texts(change.removed), texts(change.added), { maxEditLength: 1000 });
      return again ? groupChanges(again, change.removed, change.added) : [change];
    })
    .filter(({ removed, added }) => removed.length + added.length > 0);
}

const example = { path: 'C:/dossier/rapport.pdf' };
const onlyPath = { fields: { path: pdfPath }, required: ['path'], example, slow: true };

export const pdfRead: Family = {
  id: 'pdf-read',
  title: 'Reading a PDF',
  operations: [
    {
      name: 'extract_text',
      title: 'Read the text of a PDF, or of some of its pages, with the page number of each page',
      fields: { path: pdfPath, pages: pagesField },
      required: ['path'],
      savable: true,
      slow: true,
      example: { ...example, pages: '1-3' },
      async run({ path, pages }, context) {
        const bytes = await context.readFile(path);
        const { extractPdfPagesText } = await engine();
        const read = await withPdf(path, () => extractPdfPagesText(bytes, undefined, { pages }));
        const isMany = read.length > 1;
        return {
          result: { page_count: read[0].pageCount, pages_read: pageList(read.map(({ pageNumber }) => pageNumber)) },
          content: separateLetters(isMany ? read.map(({ pageNumber, text }) => `--- Page ${pageNumber} ---\n${text}`).join('\n\n') : read[0].text),
          assumptions: [...(isMany ? ['The lines "--- Page 1 ---" are added to separate the pages.'] : []), ...(hasJoinedLetters(read) ? [SEPARATED] : [])],
          warnings: textWarnings(read)
        };
      }
    },
    {
      name: 'count_words',
      title: 'Count the words and characters of a PDF, with a word count for each page',
      ...onlyPath,
      async run({ path }, context) {
        const bytes = await context.readFile(path);
        const { inspectPdfWords } = await engine();
        const count = await withPdf(path, () => inspectPdfWords(bytes));
        const isShort = count.pageCount <= 1000;
        const extra = count.pages.reduce((sum, { text }) => sum + separateLetters(text).length - text.length, 0);
        return {
          result: {
            page_count: count.pageCount,
            words: count.totalWords,
            characters: count.totalCharacters + extra,
            characters_without_spaces: count.totalCharactersNoSpaces + extra,
            ...(isShort && count.pageCount > 1 && { words_by_page: count.pages.map(({ words }) => words) })
          },
          assumptions: [
            'All text counts, also headers, footers and page numbers. A word is what stands between two spaces, so a "?" or "»" after a space is one, and "1 234,50" is two. Characters include spaces and line breaks.',
            ...(extra ? [SEPARATED] : []),
            ...(isShort ? [] : ['The words of each page are left out above 1,000 pages.'])
          ],
          warnings: textWarnings(count.pages)
        };
      }
    },
    {
      name: 'compare_text',
      title: 'Compare the text of two PDFs and list the lines added and removed, with their page numbers',
      fields: { path: { ...pdfPath, description: 'Absolute path of the first or older PDF.' }, path_b: { ...pdfPath, description: 'Absolute path of the second or newer PDF.' } },
      required: ['path', 'path_b'],
      savable: true,
      slow: true,
      example: { path: 'C:/dossier/contrat-v1.pdf', path_b: 'C:/dossier/contrat-v2.pdf' },
      async run({ path, path_b }, context) {
        const [bytesA, bytesB] = [await context.readFile(path), await context.readFile(path_b)];
        const { comparePdfText, extractPdfPagesText } = await engine();
        // Read here too: errors then name the file, and changes their page.
        const first = await withPdf(path, () => extractPdfPagesText(bytesA));
        const second = await withPdf(path_b, () => extractPdfPagesText(bytesB));
        for (const [file, pages] of [[path, first], [path_b, second]] as const) {
          if (pages.every(({ text }) => !text)) {
            throw new ToolError('UNSUPPORTED', `"${basename(file)}" has no text to compare; it may be a scan`, 'Use ocria-nano to read scans.');
          }
        }
        const changes = await listChanges((await comparePdfText(bytesA, bytesB)).parts, first, second);
        const total = (key: keyof LineChange) => changes.reduce((sum, change) => sum + change[key].length, 0);
        const show = (lines: Line[]) => lines.map(({ text }) => text);
        return {
          result: { same_text: changes.length === 0, removed_lines: total('removed'), added_lines: total('added'), page_count: first.length, page_count_b: second.length },
          data: {
            changes: changes.map(({ removed, added }) => ({
              ...(removed.length > 0 && { page_a: removed[0].page, removed: show(removed) }),
              ...(added.length > 0 && { page_b: added[0].page, added: show(added) })
            }))
          },
          assumptions: [
            'Only text is compared, line by line: not layout, pictures, page breaks or empty lines. A changed line counts as one removed and one added.',
            ...(hasJoinedLetters([...first, ...second]) ? [SEPARATED] : [])
          ],
          warnings: [...textWarnings(first).map((warning) => `First file: ${warning}`), ...textWarnings(second).map((warning) => `Second file: ${warning}`)]
        };
      }
    },
    {
      name: 'page_sizes',
      title: 'Find the number of pages of a PDF, with their paper format, orientation and rotation',
      fields: { path: pdfPath, pages: pagesField },
      required: ['path'],
      slow: true,
      example,
      async run({ path, pages = 'all' }, context) {
        const bytes = await context.readFile(path);
        const [{ inspectPdfDimensions }, { parsePageRange }] = [await engine(), await import('../../vendor/jellykit/engines/pdf-assembly')];
        const items = await withPdf(path, () => inspectPdfDimensions(bytes));
        const { indices } = parsePageRange(pages, items.length, { unique: true });
        const { sizes, assumptions } = showSizes(indices.map((index) => items[index]));
        return { result: { page_count: items.length, sizes }, assumptions };
      }
    },
    {
      name: 'list_fonts',
      title: 'List the fonts used in a PDF, with their type and pages, and whether each is embedded in the file',
      ...onlyPath,
      savable: true,
      async run({ path }, context) {
        const bytes = await context.readFile(path);
        const { inspectPdfFonts } = await engine();
        return showFonts(await withPdf(path, () => inspectPdfFonts(bytes)));
      }
    },
    {
      name: 'list_color_spaces',
      title: 'Find the colour spaces of a PDF, page by page: RGB, CMYK, greyscale or spot colours',
      ...onlyPath,
      savable: true,
      async run({ path }, context) {
        const bytes = await context.readFile(path);
        const { inspectPdfColorSpaces } = await engine();
        return showColorSpaces(await withPdf(path, () => inspectPdfColorSpaces(bytes)));
      }
    },
    {
      name: 'analyze_file_size',
      title: 'Break down the weight of a PDF into images, fonts, attachments and page content, in bytes and percent',
      ...onlyPath,
      async run({ path }, context) {
        const bytes = await context.readFile(path);
        const { analyzePdfSize } = await engine();
        return showFileSize(await withPdf(path, () => analyzePdfSize(bytes)));
      }
    },
    {
      name: 'show_structure',
      title: "Show a PDF's bookmark titles, form fields, accessibility tagging and attached files, without changing it",
      ...onlyPath,
      savable: true,
      async run({ path }, context) {
        const bytes = await context.readFile(path);
        const { inspectPdfStructure } = await engine();
        return showStructure(await withPdf(path, () => inspectPdfStructure(bytes)));
      }
    },
    {
      name: 'show_version',
      title: 'Read the PDF format version (1.4, 1.7, 2.0) and check whether the file is encrypted or cut short',
      ...onlyPath,
      async run({ path }, context) {
        const bytes = await context.readFile(path);
        const { inspectPdfVersion } = await engine();
        return showVersion(await withPdf(path, () => inspectPdfVersion(bytes)));
      }
    },
    {
      name: 'inspect_all',
      title: "Get a PDF's full details in one call: author, dates, pages, fonts, colours, size and attachments",
      ...onlyPath,
      savable: true,
      async run({ path }, context) {
        const bytes = await context.readFile(path);
        const { inspectPdfOverview } = await engine();
        const all = await withPdf(path, () => inspectPdfOverview(bytes));
        const { metadata, attachments } = all;
        const sizes = all.dimensions && showSizes(all.dimensions);
        const version = all.version && showVersion(all.version);
        const fonts = all.fonts && showFonts(all.fonts);
        const colors = all.colorSpaces && showColorSpaces(all.colorSpaces);
        const weight = all.sizeAnalysis && showFileSize(all.sizeAnalysis);
        const structure = all.structure && showStructure(all.structure);
        const { creationDate, modificationDate, title, author, subject, keywords, creator, producer } = metadata ?? {};
        const properties = Object.fromEntries(Object.entries({ title, author, subject, keywords, creator, producer }).filter(([, value]) => value));
        const shown = [sizes, version, fonts, colors, weight, structure].filter((part) => part !== null);
        const hiddenSizes = (sizes?.sizes.length ?? 0) - 20;
        // What they quote is text from the file, so it goes with the data.
        const readWarnings = [...all.warnings, ...(metadata?.warnings ?? [])];
        const quoting = readWarnings.filter((warning) => warning.includes('"'));
        return {
          result: {
            page_count: all.dimensions?.length ?? all.structure?.pageCount,
            page_sizes: sizes?.sizes.slice(0, 20),
            version: version?.result,
            ...(creationDate && { created: creationDate }),
            ...(modificationDate && { modified: modificationDate }),
            structure: structure?.result,
            fonts: fonts?.result,
            color_spaces: colors?.result,
            file_size: weight?.result,
            attached_file_count: attachments?.length
          },
          data: {
            ...(metadata && { properties }),
            ...(fonts?.data as object),
            ...(colors?.data as object),
            ...(structure?.data as object),
            // Never the content of an attached file.
            ...(attachments && {
              attached_files: attachments.map(({ name, description, mimeType, sizeBytes, pages }) => ({
                name,
                type: mimeType,
                size_bytes: sizeBytes,
                ...(description && { description }),
                ...(pages && { pages: pageList(pages) })
              }))
            }),
            ...(quoting.length > 0 && { quoted_in_warnings: quoting.map((warning) => warning.slice(0, 300)) })
          },
          assumptions: [...shown.flatMap(({ assumptions = [] }) => assumptions), ...(creationDate || modificationDate ? ['Dates are given in UTC.'] : [])],
          warnings: [
            ...readWarnings.map((warning) => warning.replace(/"[^]*"/, '"..."').replace(/\s+/g, ' ').slice(0, 300)),
            ...shown.flatMap(({ warnings = [] }) => warnings),
            ...(hiddenSizes > 0 ? [`${hiddenSizes} more page sizes are left out: use page_sizes.`] : [])
          ]
        };
      }
    }
  ]
};
