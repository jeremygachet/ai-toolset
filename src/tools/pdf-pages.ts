import { basename, join } from 'node:path';
import type { PDFDocument } from 'pdf-lib';
import { type Args, type Context, type Family, type Field, type Outcome, type OutputFile, ToolError } from '../lib/operation';
import { pageList, pagesField, pdfPath, withPdf } from './pdf-read';

const engine = () => import('../../vendor/jellykit/engines/pdf-assembly');
/** Through default: in the built program, a package in the older module format has no other exports. */
const pdfLib = async () => (await import('pdf-lib')).default;

const outputPath: Field = { type: 'string', description: 'Absolute path of the new PDF file.', card: 'new.pdf' };
const somePages: Field = { ...pagesField, description: 'Such as "1-3,5,8-last", or all, odd, even. Pages start at 1, both ends count, and each page is named once.' };
const unitField: Field = { type: 'string', enum: ['pt', 'mm', 'in'] };
const length: Field = { type: 'number', minimum: 0 };
const sheetSize: Field = { type: 'string', enum: ['A4', 'Letter'] };
const orientationField: Field = { type: 'string', enum: ['auto', 'portrait', 'landscape'] };
const MAX_FILES = 50;
/** For tools that make one new PDF from one PDF: the same work for 2 to 50 files. */
const severalFiles: Record<string, Field> = {
  paths: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: MAX_FILES, description: 'Instead of path and output_path: 2 to 50 PDF files, each made into its own new file with the same settings. Give exactly one of path and paths.', card: '[pdf]' },
  output_folder: { type: 'string', description: 'With paths: absolute path of an existing folder. Each new file has the name of its input plus suffix, and never replaces a file.', card: 'existing_folder' },
  suffix: { type: 'string', maxLength: 50, description: 'With paths: added to each name before .pdf. Default "-out".' }
};
const SEVERAL_HINT = 'path with output_path, or paths with output_folder';
const edges = { top: length, right: length, bottom: length, left: length, unit: unitField };

const COPIED =
  'The new file does not keep bookmarks, attached files, links between pages, or properties such as title and author. Form fields keep their look but can no longer be filled in. Signatures are no longer valid.';
const REDRAWN =
  'The new file does not keep bookmarks, attached files, or properties such as title and author, nor the links and comments of changed pages. Signatures are no longer valid.';
/** When some pages are drawn on new sheets and the others are copied. */
const PARTLY_REDRAWN = `${COPIED} The links and comments of the changed pages are not kept either.`;
const CHANGED = 'Signatures in the file are no longer valid.';

interface Pdf {
  path: string;
  bytes: Uint8Array;
  doc: PDFDocument;
  count: number;
}

async function openPdf(context: Context, path: string): Promise<Pdf> {
  const bytes = await context.readFile(path);
  const { loadReadablePdf } = await engine();
  const doc = await withPdf(path, () => loadReadablePdf(bytes, { updateMetadata: false, pagesCheckedLater: true }));
  return { path, bytes, doc, count: doc.getPageCount() };
}

async function newPdf(context: Context, path: string): Promise<string> {
  if (!/\.pdf$/i.test(path)) throw new ToolError('INVALID_INPUT', 'output_path must be a file name that ends with .pdf');
  return context.checkOutput(path);
}

/** The general sentence, and then what the files really have of the things that a copy loses. */
async function lossWarning(general: string, ...files: Pdf[]): Promise<string> {
  const { PDFArray, PDFDict, PDFName, PDFNumber } = await pdfLib();
  const inside = (dict: unknown, key: string) => (dict instanceof PDFDict ? dict.lookup(PDFName.of(key)) : undefined);
  const found = files.flatMap(({ path, doc }) => {
    const form = inside(doc.catalog, 'AcroForm');
    const fields = inside(form, 'Fields');
    const flags = inside(form, 'SigFlags');
    const info = doc.context.lookup(doc.context.trailerInfo.Info);
    const has = [
      inside(inside(doc.catalog, 'Outlines'), 'First') && 'bookmarks',
      (inside(inside(doc.catalog, 'Names'), 'EmbeddedFiles') ?? inside(doc.catalog, 'AF')) && 'attached files',
      (inside(info, 'Title') ?? inside(info, 'Author')) && 'a title or author',
      fields instanceof PDFArray && fields.size() > 0 && 'form fields',
      flags instanceof PDFNumber && flags.asNumber() & 1 && 'a signature'
    ].filter(Boolean);
    return has.length ? [`"${basename(path)}" has ${has.join(', ')}.`] : [];
  });
  return [general, ...new Set(found)].join(' ');
}

/**
 * Drawing pages on new sheets drops what lies on top of them. For links a warning is
 * enough, but the values of form fields would disappear, so such pages are refused.
 */
async function redrawWarnings(pdf: Pdf, indices = pdf.doc.getPageIndices()): Promise<string[]> {
  const { PDFDict, PDFName } = await pdfLib();
  const pagesWith = (test: (type: string) => boolean) =>
    indices.filter((index) => {
      const list = pdf.doc.getPage(index).node.Annots();
      return list?.asArray().some((_, i) => {
        const item = list.lookup(i);
        return item instanceof PDFDict && test(String(item.lookup(PDFName.of('Subtype'))));
      });
    });
  const withFields = pagesWith((type) => type === '/Widget');
  if (withFields.length) {
    throw new ToolError(
      'UNSUPPORTED',
      `Page ${numbers(withFields)} has form fields or a signature, whose content would disappear`,
      'Run flatten_form_fields on the original file first, then use its result here.'
    );
  }
  const withComments = pagesWith((type) => !['/Link', '/Popup'].includes(type));
  return [
    await lossWarning(indices.length < pdf.count ? PARTLY_REDRAWN : REDRAWN, pdf),
    ...(withComments.length ? [`Comments, stamps or highlights on page ${numbers(withComments)} are not in the new file.`] : [])
  ];
}

/** Readers ignore an angle such as 45, but the engine would work with it. */
function refuseOddAngles({ doc }: Pdf, indices = doc.getPageIndices()): void {
  const odd = indices.filter((index) => doc.getPage(index).getRotation().angle % 90 !== 0);
  if (odd.length) throw new ToolError('UNSUPPORTED', `Page ${numbers(odd)} is stored with a rotation that is not a quarter turn`, 'Print the file to a new PDF, and use that one.');
}

/** The pages that a field names, each once, or all pages with a note that says so. */
async function choosePages(pdf: Pdf, pages: string | undefined): Promise<{ indices: number[]; assumptions: string[] }> {
  const { parsePageRange } = await engine();
  const { indices } = parsePageRange(pages ?? 'all', pdf.count, { rejectRepeats: true });
  return { indices: indices.sort((a, b) => a - b), assumptions: pages === undefined ? ['Every page changes, because pages was not given.'] : [] };
}

const numbers = (indices: number[]) => pageList(indices.map((index) => index + 1));

/** The different page sizes of a new file as readers show them, read from the file itself. */
async function sizesOf(doc: PDFDocument, unit: string, indices = doc.getPageIndices()): Promise<object> {
  const { getVisiblePage } = await engine();
  const [perPoint, digits] = { pt: [1, 2], mm: [25.4 / 72, 1], in: [1 / 72, 2] }[unit]!;
  const groups = new Map<string, number[]>();
  for (const index of indices) {
    const { width, height, rotation, userUnit } = getVisiblePage(doc.getPage(index));
    if (Math.max(width, height) > 14_400) throw new ToolError('INVALID_INPUT', 'A page would be larger than 200 inches (508 cm), which readers do not show');
    const [w, h] = (rotation % 180 ? [height, width] : [width, height]).map((side) => Number((side * userUnit * perPoint).toFixed(digits)));
    const size = `${w} x ${h} ${unit}`;
    groups.set(size, [...(groups.get(size) ?? []), index]);
  }
  const all = [...groups].map(([size, pages]) => ({ pages: numbers(pages), size }));
  return { page_sizes: all.slice(0, 20), ...(all.length > 20 && { more_sizes: all.length - 20 }) };
}

interface Change extends Outcome {
  bytes: Uint8Array;
  result?: object;
  /** Adds the sizes of these pages, in this unit. */
  sizes?: { unit: string; indices?: number[] };
}

/** Opens the new file again, so that its page count and sizes are those that it really has. */
async function finish(target: string, { bytes, result, sizes, ...rest }: Change): Promise<Outcome> {
  const { loadReadablePdf } = await engine();
  const doc = await loadReadablePdf(bytes, { updateMetadata: false, pagesCheckedLater: true });
  return {
    ...rest,
    result: { page_count: doc.getPageCount(), ...result, ...(sizes && (await sizesOf(doc, sizes.unit, sizes.indices))) },
    files: [{ path: target, bytes }]
  };
}

/** The calls that a tool refuses before any file is read, so that a wrong call does not give a half answer. */
function chooseFiles(args: Args): 'one' | 'several' {
  if ((args.path === undefined) === (args.paths === undefined)) throw new ToolError('INVALID_INPUT', 'Give exactly one of path and paths');
  return args.path === undefined ? 'several' : 'one';
}

function refuseMixedFiles(args: Args, names: string[], mode: string): void {
  for (const name of names) if (args[name] !== undefined) throw new ToolError('INVALID_INPUT', `${name} is only for ${mode}`);
}

/**
 * Runs the same work on each file. A file that cannot be done is reported in its own entry
 * and the others go on, but a missing approval stops the whole call. `claim` refuses a new
 * file whose name another file of the call already has: such a file would be written twice.
 */
async function overFiles(paths: string[], one: (path: string, claim: (targets: string[]) => void) => Promise<Outcome>): Promise<Outcome> {
  const taken = new Set<string>();
  const claim = (targets: string[]) => {
    const keys = targets.map((target) => target.toLowerCase());
    const twice = keys.find((key, i) => taken.has(key) || keys.indexOf(key) !== i);
    if (twice !== undefined) throw new ToolError('INVALID_INPUT', `The new file ${basename(targets[keys.indexOf(twice)])} has the name of the new file of another input`, 'Give files with different names, or use two calls.');
    for (const key of keys) taken.add(key);
  };
  const entries: object[] = [];
  const files: OutputFile[] = [];
  const notes = { assumptions: new Set<string>(), warnings: new Set<string>() };
  const content: object[] = [];
  let failed = 0;
  for (const path of paths) {
    try {
      const outcome = await one(path, claim);
      const made = outcome.files ?? [];
      files.push(...made);
      outcome.assumptions?.forEach((note) => notes.assumptions.add(note));
      outcome.warnings?.forEach((note) => notes.warnings.add(note));
      if (outcome.data !== undefined) content.push({ input: path, ...(outcome.data as object) });
      entries.push({ input: path, ...(made.length === 1 ? { output: made[0].path } : { outputs: made.map((file) => file.path) }), ...(outcome.result as object) });
    } catch (error) {
      if (error instanceof TypeError || error instanceof ReferenceError || !(error instanceof Error)) throw error;
      if (error instanceof ToolError && error.code === 'NEEDS_APPROVAL') throw error;
      failed++;
      entries.push({ input: path, error: error instanceof ToolError ? error.code : 'INVALID_INPUT', message: error.message, ...(error instanceof ToolError && error.fix && { fix: error.fix }) });
    }
  }
  return {
    result: { file_count: paths.length, done_count: paths.length - failed, failed_count: failed, files: entries },
    ...(content.length > 0 && { data: { files: content } }),
    files,
    assumptions: [...notes.assumptions],
    warnings: [...(failed ? [`${failed} of ${paths.length} files could not be done: see the entry of each in files. The others are done.`] : []), ...notes.warnings]
  };
}

/** For operations that make one PDF from one PDF, or one new PDF from each of 2 to 50 PDFs. */
const fromOne = (work: (pdf: Pdf, args: Args) => Promise<Change>) => async (args: Args, context: Context) => {
  if (chooseFiles(args) === 'one') {
    refuseMixedFiles(args, ['output_folder', 'suffix'], 'paths');
    if (args.output_path === undefined) throw new ToolError('INVALID_INPUT', 'path needs output_path');
    const target = await newPdf(context, args.output_path);
    const pdf = await openPdf(context, args.path);
    return finish(target, await withPdf(args.path, () => work(pdf, args)));
  }
  refuseMixedFiles(args, ['output_path'], 'path: with paths, give output_folder');
  if (args.output_folder === undefined) throw new ToolError('INVALID_INPUT', 'paths needs output_folder');
  const suffix: string = args.suffix ?? '-out';
  if (/[\\/:*?"<>|\x00-\x1f]/.test(suffix)) throw new ToolError('INVALID_INPUT', 'suffix cannot hold \\ / : * ? " < > | or a line break');
  const folder = await context.checkFolder(args.output_folder);
  return overFiles(args.paths, async (path, claim) => {
    const target = await context.checkOutput(join(folder, `${basename(path).replace(/\.pdf$/i, '')}${suffix}.pdf`));
    claim([target]);
    const pdf = await openPdf(context, path);
    return finish(target, await withPdf(path, () => work(pdf, args)));
  });
};

/** Pages of the original that are missing from a selection, and those that it has more than once. */
function compareSelection(indices: number[], count: number): { leftOut: number[]; repeated: number[] } {
  const uses = new Map<number, number>();
  for (const index of indices) uses.set(index, (uses.get(index) ?? 0) + 1);
  return {
    leftOut: Array.from({ length: count }, (_, index) => index).filter((index) => !uses.has(index)),
    repeated: [...uses].filter(([, times]) => times > 1).map(([index]) => index)
  };
}

/** Page numbers as a part of a file name, if they are short enough. */
function fileLabel(range: string): string {
  const text = range.replace(/\s+/g, '').replaceAll(';', ',').toLowerCase();
  if (text.length > 40) return '';
  return /^(\d+|first|last|end)$/.test(text) ? `-page-${text}` : `-pages-${text}`;
}

const example = { path: 'C:/dossier/rapport.pdf', output_path: 'C:/dossier/resultat.pdf' };

export const pdfPages: Family = {
  id: 'pdf-pages',
  title: 'PDF pages',
  operations: [
    {
      name: 'merge_pdfs',
      title: 'Merge two or more PDFs into a new file, in the order you give, with a page choice for each',
      fields: {
        paths: { type: 'array', items: { type: 'string' }, minItems: 2, description: 'Absolute paths of the PDF files, in order.', card: '[pdf]' },
        page_ranges: {
          type: 'array',
          items: { type: 'string' },
          description: 'One entry per path, such as "1-3,5", "last-1", "all", "odd" or "even". Order and repeats are kept.',
          card: '["1-3",...]'
        },
        output_path: outputPath
      },
      required: ['paths', 'output_path'],
      hint: 'one page_ranges entry per path, or "all"',
      slow: true,
      example: { paths: ['C:/dossier/a.pdf', 'C:/dossier/b.pdf'], page_ranges: ['1-3', 'all'], output_path: 'C:/dossier/tout.pdf' },
      async run({ paths, page_ranges, output_path }, context) {
        if (page_ranges && page_ranges.length !== paths.length) {
          throw new ToolError('INVALID_INPUT', `page_ranges has ${page_ranges.length} entries for ${paths.length} files`, 'Give one entry per path, with "all" for a whole file.');
        }
        const target = await newPdf(context, output_path);
        const { checkPages, mergePdfs, parsePageRange } = await engine();
        const files: Pdf[] = [];
        const counts: number[] = [];
        for (const [i, path] of paths.entries()) {
          const pdf = await openPdf(context, path);
          let indices: number[];
          try {
            ({ indices } = parsePageRange(page_ranges?.[i] ?? 'all', pdf.count));
          } catch (error) {
            throw new ToolError('INVALID_INPUT', `"${basename(path)}": ${(error as Error).message}`);
          }
          // Checked here too, because the error can still name the file.
          await withPdf(path, () => checkPages(pdf.doc, indices));
          files.push(pdf);
          counts.push(indices.length);
        }
        const bytes = await mergePdfs(files.map((pdf, i) => ({ bytes: pdf.bytes, pageRange: page_ranges?.[i], source: pdf.doc })));
        return finish(target, { bytes, result: { pages_from_each_file: counts }, warnings: [await lossWarning(COPIED, ...files)] });
      }
    },
    {
      name: 'split_pdf',
      title: 'Split a PDF into several new files, by page, every N pages or by page range',
      fields: {
        path: pdfPath,
        paths: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: MAX_FILES, description: 'Instead of path: 2 to 50 PDF files, each split with the same settings into the same folder. Give exactly one of path and paths.', card: '[pdf]' },
        split_mode: { type: 'string', enum: ['ranges', 'every_n', 'single_pages'] },
        page_ranges: {
          type: 'array',
          items: { type: 'string' },
          minItems: 1,
          description: 'For ranges: one entry per new file, such as ["1-2","3,5-last"]. A comma stays inside the same file.',
          card: '["1-2","3,5-last"]'
        },
        pages_per_file: { type: 'integer', minimum: 1, description: 'For every_n.' },
        output_path: { type: 'string', description: 'Absolute path of an existing folder for the new files.', card: 'existing_folder' }
      },
      required: ['split_mode', 'output_path'],
      hint: 'ranges: page_ranges; every_n: pages_per_file; path or paths',
      slow: true,
      example: { path: example.path, split_mode: 'every_n', pages_per_file: 2, output_path: 'C:/dossier' },
      async run({ path, paths, split_mode, page_ranges, pages_per_file, output_path }, context) {
        chooseFiles({ path, paths });
        for (const [name, value, mode] of [['page_ranges', page_ranges, 'ranges'], ['pages_per_file', pages_per_file, 'every_n']]) {
          if (mode === split_mode && value === undefined) throw new ToolError('INVALID_INPUT', `split_mode ${mode} needs ${name}`);
          if (mode !== split_mode && value !== undefined) throw new ToolError('INVALID_INPUT', `${name} is only for split_mode ${mode}`);
        }
        const folder = await context.checkFolder(output_path);
        const split = async (file: string, claim?: (targets: string[]) => void): Promise<Outcome> => {
          const pdf = await openPdf(context, file);
          const { parsePageRange, splitPdf } = await engine();
          const step: number = pages_per_file ?? 1;
          const ranges: string[] =
            page_ranges ??
            Array.from({ length: Math.ceil(pdf.count / step) }, (_, i) => {
              const [first, last] = [i * step + 1, Math.min(pdf.count, (i + 1) * step)];
              return first === last ? `${first}` : `${first}-${last}`;
            });
          const chosen = ranges.flatMap((range) => parsePageRange(range, pdf.count).indices);

          // All names are checked before the work.
          const base = basename(file).replace(/\.pdf$/i, '').slice(0, 120).trim();
          const digits = Math.max(2, String(ranges.length).length);
          const names = ranges.map((range, i) => join(folder, `${base}-${String(i + 1).padStart(digits, '0')}${fileLabel(range)}.pdf`));
          if (JSON.stringify(names).length > 16_000) {
            throw new ToolError('TOO_LARGE', `This makes ${names.length} files, too many for one call`, 'Put more pages in each file, or use split_mode ranges in several calls.');
          }
          const targets: string[] = [];
          for (const name of names) targets.push(await context.checkOutput(name));
          claim?.(targets);

          const parts = await withPdf(file, () => splitPdf(pdf.bytes, { mode: 'ranges', ranges }, pdf.doc));
          const { leftOut, repeated } = compareSelection(chosen, pdf.count);
          return {
            result: { file_count: parts.length, pages_in_each_file: parts.map(({ pageCount }) => pageCount) },
            files: parts.map(({ bytes }, i) => ({ path: targets[i], bytes })),
            warnings: [
              ...(leftOut.length ? [`Page ${numbers(leftOut)} of the original is in none of the new files.`] : []),
              ...(repeated.length ? [`Page ${numbers(repeated)} of the original is used more than once.`] : []),
              await lossWarning(COPIED, pdf)
            ]
          };
        };
        return path === undefined ? overFiles(paths, split) : split(path);
      }
    },
    {
      name: 'extract_pages',
      title: 'Copy chosen pages of a PDF into a new file, by number, range, or odd and even pages',
      fields: {
        path: pdfPath,
        pages: { ...pagesField, description: 'Such as "1-3,5,8-last", or all, odd, even. Pages start at 1 and both ends count. Order and repeats are kept, and 5-3 runs backwards.' },
        output_path: outputPath,
        ...severalFiles
      },
      required: ['pages'],
      hint: SEVERAL_HINT,
      slow: true,
      example: { ...example, pages: '2-3' },
      run: fromOne(async (pdf, { pages }) => {
        const { extractPdfPages, parsePageRange } = await engine();
        const { indices } = parsePageRange(pages, pdf.count);
        return { bytes: await extractPdfPages(pdf.bytes, indices, pdf.doc), result: { original_pages: numbers(indices) }, warnings: [await lossWarning(COPIED, pdf)] };
      })
    },
    {
      name: 'delete_pages',
      title: 'Remove one or more pages from a PDF and save the rest as a new file, leaving the original unchanged',
      fields: { path: pdfPath, pages: somePages, output_path: outputPath, ...severalFiles },
      required: ['pages'],
      hint: SEVERAL_HINT,
      slow: true,
      example: { ...example, pages: '2,4' },
      run: fromOne(async (pdf, { pages }) => {
        const { deletePdfPages } = await engine();
        const { indices } = await choosePages(pdf, pages);
        return { bytes: await deletePdfPages(pdf.bytes, indices, pdf.doc), result: { deleted_pages: numbers(indices) }, warnings: [await lossWarning(COPIED, pdf)] };
      })
    },
    {
      name: 'reorder_pages',
      title: "Put a PDF's pages in a new order, or reverse them, and save the result as a new file",
      fields: {
        path: pdfPath,
        order: { type: 'string', description: 'Every page exactly once, such as "5,1-4", or reverse. 5-3 runs backwards.', card: '"5,1-4"|reverse' },
        output_path: outputPath,
        ...severalFiles
      },
      required: ['order'],
      hint: 'order names every page once; ' + SEVERAL_HINT,
      slow: true,
      example: { ...example, order: '5,1-4' },
      run: fromOne(async (pdf, { order }) => {
        const { parsePageRange, reorderPdfPages } = await engine();
        const isReverse = order.trim().toLowerCase() === 'reverse';
        const { indices } = parsePageRange(isReverse ? 'last-1' : order, pdf.count, { rejectRepeats: true });
        const { leftOut } = compareSelection(indices, pdf.count);
        if (leftOut.length) {
          throw new ToolError('INVALID_INPUT', `order leaves out page ${numbers(leftOut)}`, 'Name every page once. To keep only some pages, use extract_pages.');
        }
        return { bytes: await reorderPdfPages(pdf.bytes, indices, pdf.doc), result: { original_pages: numbers(indices) }, warnings: [await lossWarning(COPIED, pdf)] };
      })
    },
    {
      name: 'arrange_pages',
      title: 'Rebuild a PDF from a page plan: reorder, rotate, insert blank pages and drop others',
      fields: {
        path: pdfPath,
        page_plan: {
          type: 'array',
          minItems: 1,
          description: 'The new pages in order. Each is a page of the original, turned clockwise by rotate if given, or a blank page.',
          items: {
            type: 'object',
            properties: { page: { type: 'integer', minimum: 1 }, rotate: { type: 'integer', enum: [90, 180, 270] }, blank: { type: 'boolean' } },
            additionalProperties: false
          },
          card: '[{page,rotate?:90|180|270}|{blank:true}]'
        },
        output_path: outputPath,
        ...severalFiles
      },
      required: ['page_plan'],
      hint: SEVERAL_HINT,
      slow: true,
      example: { ...example, page_plan: [{ page: 3 }, { blank: true }, { page: 1, rotate: 90 }] },
      run: fromOne(async (pdf, { page_plan }) => {
        const { organizePdfPages } = await engine();
        const plan = (page_plan as Array<{ page?: number; rotate?: number; blank?: boolean }>).map(({ page, rotate, blank }, i) => {
          if ((page === undefined) !== (blank === true) || (blank && rotate !== undefined)) {
            throw new ToolError('INVALID_INPUT', `Item ${i + 1} of page_plan must be either page, with an optional rotate, or blank: true alone`);
          }
          return { sourceIndex: page === undefined ? null : page - 1, rotateDelta: rotate };
        });
        const used = plan.flatMap(({ sourceIndex }) => (sourceIndex === null ? [] : [sourceIndex]));
        const missing = used.find((index) => index >= pdf.count);
        if (missing !== undefined) throw new ToolError('INVALID_INPUT', `Page ${missing + 1} does not exist: the last page of the file is ${pdf.count}`);
        refuseOddAngles(pdf, used);
        const { leftOut, repeated } = compareSelection(used, pdf.count);
        return {
          bytes: await organizePdfPages(pdf.bytes, plan, pdf.doc),
          result: { pages_left_out: numbers(leftOut) || 'none', pages_used_more_than_once: numbers(repeated) || 'none' },
          assumptions: used.length < plan.length ? ['Blank pages have the size of page 1 of the original.'] : [],
          warnings: [await lossWarning(COPIED, pdf)]
        };
      })
    },
    {
      name: 'duplicate_pages',
      title: 'Repeat a whole PDF, or chosen pages, a set number of times in one new file',
      fields: {
        path: pdfPath,
        repeat_count: { type: 'integer', minimum: 2, maximum: 20, description: 'How many times the whole document is in the new file, the first time included.' },
        page_copies: {
          type: 'array',
          items: { type: 'integer', minimum: 1, maximum: 20 },
          description: 'For each page in order, how many times it is in the new file, such as [2,1,1].'
        },
        output_path: outputPath,
        ...severalFiles
      },
      required: [],
      hint: 'exactly one: repeat_count, or page_copies for every page; totals, not additions; ' + SEVERAL_HINT,
      slow: true,
      example: { ...example, repeat_count: 2 },
      run: fromOne(async (pdf, { repeat_count, page_copies }) => {
        if ((repeat_count === undefined) === (page_copies === undefined)) throw new ToolError('INVALID_INPUT', 'Give exactly one of repeat_count and page_copies');
        if (page_copies && page_copies.length !== pdf.count) {
          throw new ToolError('INVALID_INPUT', `page_copies needs one number for each page: ${pdf.count}, not ${page_copies.length}`, 'Give 1 for a page that is not repeated.');
        }
        const { duplicatePdfPages } = await engine();
        return {
          bytes: await duplicatePdfPages(pdf.bytes, page_copies ? { mode: 'per-page-counts', pageCopies: page_copies } : { mode: 'repeat-doc', repeatCount: repeat_count }, pdf.doc),
          result: { original_page_count: pdf.count },
          assumptions: ['The numbers of copies are totals, with the original included.'],
          warnings: [await lossWarning(COPIED, pdf)]
        };
      })
    },
    {
      name: 'rotate_pages',
      title: 'Turn one or all pages of a PDF by 90, 180 or 270 degrees and save the result as a new file',
      fields: {
        path: pdfPath,
        degrees: { type: 'integer', enum: [90, 180, 270], description: 'Clockwise, added to the current rotation.' },
        pages: somePages,
        output_path: outputPath,
        ...severalFiles
      },
      required: ['degrees'],
      hint: 'clockwise; ' + SEVERAL_HINT,
      slow: true,
      example: { ...example, degrees: 90, pages: '1' },
      run: fromOne(async (pdf, { degrees, pages }) => {
        const { rotatePdfPages } = await engine();
        const { indices, assumptions } = await choosePages(pdf, pages);
        refuseOddAngles(pdf, indices);
        return {
          bytes: await rotatePdfPages(pdf.bytes, Object.fromEntries(indices.map((index) => [index, degrees]))),
          result: { rotated_pages: numbers(indices) },
          assumptions: [...assumptions, 'Pages turn clockwise from the way they are shown now.'],
          warnings: [CHANGED]
        };
      })
    },
    {
      name: 'interleave_pdfs',
      title: 'Alternate pages from two PDFs, one from each in turn, to rebuild a double-sided scan',
      fields: {
        path: { ...pdfPath, description: 'Absolute path of the PDF whose page comes first, such as the fronts.' },
        path_b: { ...pdfPath, description: 'Absolute path of the second PDF, such as the backs.' },
        reverse_b: { type: 'boolean', description: 'True when the second PDF runs from its last page to the first, as when a stack is turned over to scan the backs.' },
        output_path: outputPath
      },
      required: ['path', 'path_b', 'reverse_b', 'output_path'],
      hint: 'reverse_b: path_b was scanned last page first',
      slow: true,
      example: { path: 'C:/dossier/rectos.pdf', path_b: 'C:/dossier/versos.pdf', reverse_b: true, output_path: 'C:/dossier/complet.pdf' },
      async run({ path, path_b, reverse_b, output_path }, context) {
        const target = await newPdf(context, output_path);
        const [a, b] = [await openPdf(context, path), await openPdf(context, path_b)];
        const { checkPages, interleavePdfs } = await engine();
        for (const { path: file, doc } of [a, b]) await withPdf(file, () => checkPages(doc, doc.getPageIndices()));
        const extra = Math.abs(a.count - b.count);
        return finish(target, {
          bytes: await interleavePdfs(a.bytes, b.bytes, { reverseB: reverse_b, sourceA: a.doc, sourceB: b.doc }),
          result: { page_count_a: a.count, page_count_b: b.count },
          warnings: [
            ...(extra ? [`The files do not have the same number of pages: the ${a.count > b.count ? 'first' : 'second'} has ${extra} more, which come at the end without a partner.`] : []),
            await lossWarning(COPIED, a, b)
          ]
        });
      }
    },
    {
      name: 'crop_pages',
      title: 'Trim the edges of PDF pages by a set amount on each side, in mm, inches or points',
      fields: {
        path: pdfPath,
        ...edges,
        pages: somePages,
        keep_page_box: { type: 'boolean', description: 'True changes only the visible part and keeps the full page box. Default false: both shrink.' },
        output_path: outputPath,
        ...severalFiles
      },
      required: ['top', 'right', 'bottom', 'left', 'unit'],
      hint: SEVERAL_HINT,
      slow: true,
      example: { ...example, top: 10, right: 10, bottom: 10, left: 10, unit: 'mm' },
      run: fromOne(async (pdf, { top, right, bottom, left, unit, pages, keep_page_box = false }) => {
        const { cropPdfPages } = await engine();
        const { indices, assumptions } = await choosePages(pdf, pages);
        refuseOddAngles(pdf, indices);
        return {
          bytes: await cropPdfPages(pdf.bytes, { top, right, bottom, left, unit, pageIndices: indices, syncMediaBox: !keep_page_box }),
          result: { cropped_pages: numbers(indices) },
          sizes: { unit, indices },
          assumptions: [...assumptions, 'Top, right, bottom and left are those of the page as it is shown.'],
          warnings: ['What is cut off is hidden, not removed: it stays in the file. Do not crop to hide confidential content.', CHANGED]
        };
      })
    },
    {
      name: 'add_margins',
      title: 'Add a separate margin on each side of PDF pages, in white or colour, keeping the content size',
      fields: {
        path: pdfPath,
        ...edges,
        pages: somePages,
        background_color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'Colour of the margins as #RRGGBB. Default white.', card: '#RRGGBB' },
        output_path: outputPath,
        ...severalFiles
      },
      required: ['top', 'right', 'bottom', 'left', 'unit'],
      hint: SEVERAL_HINT,
      slow: true,
      example: { ...example, top: 0, right: 0, bottom: 0, left: 1, unit: 'in' },
      run: fromOne(async (pdf, { top, right, bottom, left, unit, pages, background_color }) => {
        const { addPdfMargins } = await engine();
        const { indices, assumptions } = await choosePages(pdf, pages);
        refuseOddAngles(pdf, indices);
        const warnings = await redrawWarnings(pdf, indices);
        return {
          bytes: await addPdfMargins(pdf.bytes, { top, right, bottom, left, unit, pageIndices: indices, backgroundHex: background_color, dropAnnotations: true }, pdf.doc),
          result: { changed_pages: numbers(indices) },
          sizes: { unit, indices },
          assumptions: [...assumptions, 'The pages grow: their content keeps its size.', ...(background_color === undefined ? ['The new margins are white.'] : [])],
          warnings
        };
      })
    },
    {
      name: 'resize_pages',
      title: 'Set every page of a PDF to one paper size, scaling the content without distortion',
      fields: {
        path: pdfPath,
        page_size: { type: 'string', enum: ['A3', 'A4', 'A5', 'Letter', 'Legal', 'Tabloid', 'custom'] },
        width: { type: 'number', exclusiveMinimum: 0, description: 'Only for custom, as are height and unit.' },
        height: { type: 'number', exclusiveMinimum: 0 },
        unit: unitField,
        orientation: { ...orientationField, description: 'Default auto: each page keeps its own; custom keeps width x height.' },
        fit: {
          type: 'string',
          enum: ['contain', 'cover', 'stretch'],
          description: 'Default contain: the whole page stays visible. cover cuts off what does not fit, stretch changes the proportions.'
        },
        output_path: outputPath,
        ...severalFiles
      },
      required: ['page_size'],
      hint: 'width, height, unit: all for custom only; ' + SEVERAL_HINT,
      slow: true,
      example: { ...example, page_size: 'A4' },
      run: fromOne(async (pdf, { page_size, width, height, unit, orientation = 'auto', fit = 'contain' }) => {
        const isCustom = page_size === 'custom';
        for (const [name, value] of Object.entries({ width, height, unit })) {
          if (isCustom && value === undefined) throw new ToolError('INVALID_INPUT', `page_size custom needs ${name}`);
          if (!isCustom && value !== undefined) throw new ToolError('INVALID_INPUT', `${name} is only for page_size custom`);
        }
        const { resizePdfPages, unitToPoints } = await engine();
        refuseOddAngles(pdf);
        const warnings = await redrawWarnings(pdf);
        return {
          bytes: await resizePdfPages(pdf.bytes, {
            preset: isCustom ? 'Custom' : page_size,
            ...(isCustom && { customWidthPt: unitToPoints(width, unit), customHeightPt: unitToPoints(height, unit) }),
            orientation,
            fit,
            dropAnnotations: true
          }, pdf.doc),
          sizes: { unit: unit ?? 'mm' },
          assumptions: [
            ...(fit === 'contain' ? ['The content is scaled evenly and centred, with white borders where the proportions differ.'] : []),
            ...(orientation === 'auto' && !isCustom ? ['Each page stays portrait or landscape, as it was.'] : [])
          ],
          warnings: [...(fit === 'cover' ? ['fit cover cuts off the edges of pages that have other proportions.'] : []), ...warnings]
        };
      })
    },
    {
      name: 'tile_pages_on_sheets',
      title: 'Place 2, 4, 6 or 9 pages of a PDF on each A4 or Letter sheet, ready to print',
      fields: {
        path: pdfPath,
        pages_per_sheet: { type: 'integer', enum: [2, 4, 6, 9] },
        sheet_size: sheetSize,
        orientation: { ...orientationField, description: 'Of the sheet. Default auto: landscape for 2 and 6, portrait for 4 and 9.' },
        margin_pt: { ...length, description: 'Default 18.' },
        gutter_pt: { ...length, description: 'Space between the pages. Default 10.' },
        draw_borders: { type: 'boolean', description: 'Default false.' },
        output_path: outputPath,
        ...severalFiles
      },
      required: ['pages_per_sheet', 'sheet_size'],
      hint: SEVERAL_HINT,
      slow: true,
      example: { ...example, pages_per_sheet: 4, sheet_size: 'A4' },
      run: fromOne(async (pdf, { pages_per_sheet, sheet_size, orientation, margin_pt = 18, gutter_pt = 10, draw_borders }) => {
        const { createNUpPdf } = await engine();
        refuseOddAngles(pdf);
        const warnings = await redrawWarnings(pdf);
        return {
          bytes: await createNUpPdf(pdf.bytes, {
            nUp: pages_per_sheet,
            sheetPreset: sheet_size,
            orientation,
            marginPt: margin_pt,
            gutterPt: gutter_pt,
            drawBorders: draw_borders,
            dropAnnotations: true
          }, pdf.doc),
          result: { original_page_count: pdf.count, empty_places_on_last_sheet: (pages_per_sheet - (pdf.count % pages_per_sheet)) % pages_per_sheet },
          sizes: { unit: 'mm' },
          assumptions: ['Pages run from left to right, then down. Each page of the new file is one side of a sheet.', `The sheet has a margin of ${margin_pt} pt, and ${gutter_pt} pt between the pages.`],
          warnings
        };
      })
    },
    {
      name: 'make_booklet',
      title: "Arrange a PDF's pages as a booklet, 2 per side of each A4 or Letter sheet, ready to fold",
      fields: {
        path: pdfPath,
        sheet_size: { ...sheetSize, description: 'Of the sheet before it is folded.' },
        margin_pt: { ...length, description: 'Default 12.' },
        draw_fold_line: { type: 'boolean', description: 'Default false.' },
        output_path: outputPath,
        ...severalFiles
      },
      required: ['sheet_size'],
      hint: SEVERAL_HINT,
      slow: true,
      example: { ...example, sheet_size: 'A4' },
      run: fromOne(async (pdf, { sheet_size, margin_pt = 12, draw_fold_line }) => {
        const { createBookletPdf } = await engine();
        refuseOddAngles(pdf);
        const warnings = await redrawWarnings(pdf);
        const { bytes, plan, blankPagesAdded } = await createBookletPdf(pdf.bytes, {
          sheetPreset: sheet_size,
          marginPt: margin_pt,
          drawFoldLine: draw_fold_line,
          dropAnnotations: true
        }, pdf.doc);
        const order = plan.map(({ leftPage, rightPage }) => `${leftPage ?? 'blank'}|${rightPage ?? 'blank'}`);
        return {
          bytes,
          result: {
            original_page_count: pdf.count,
            paper_sheets: plan.length / 2,
            blank_pages_added: blankPagesAdded,
            sides_left_right: order.slice(0, 40),
            ...(order.length > 40 && { more_sides: order.length - 40 })
          },
          assumptions: ['Print double-sided and flip on the short edge. The order is for reading from left to right.', `The sheet has a margin of ${margin_pt} pt.`],
          warnings
        };
      })
    },
    {
      name: 'flatten_form_fields',
      title: 'Flatten a filled PDF form: answers become fixed page content and the fields are removed',
      fields: { path: pdfPath, output_path: outputPath, ...severalFiles },
      required: [],
      hint: SEVERAL_HINT,
      slow: true,
      example,
      run: fromOne(async (pdf) => {
        const { flattenPdfForms } = await engine();
        const { bytes, flattenedFieldCount, fieldsLeftOut } = await flattenPdfForms(pdf.bytes);
        // Names of fields are text from the file.
        const leftOut = fieldsLeftOut.slice(0, 50).map(({ name, reason, shownElsewhere }) => ({ name: name.slice(0, 100), reason, shown_elsewhere: shownElsewhere }));
        return {
          bytes,
          result: { flattened_field_count: flattenedFieldCount, left_out_count: fieldsLeftOut.length },
          ...(leftOut.length > 0 && { data: { fields_left_out: leftOut } }),
          assumptions: ['Comments are not flattened: they stay as they are.'],
          warnings: [
            ...(leftOut.length ? [`Some fields were left out in at least one place (${fieldsLeftOut.length}), because readers do not show their value there: hidden, password and unsigned signature fields.`] : []),
            CHANGED
          ]
        };
      })
    }
  ]
};
