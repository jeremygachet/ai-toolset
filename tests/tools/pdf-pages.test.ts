import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { encryptPDF } from '@pdfsmaller/pdf-encrypt-lite';
import { degrees, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFString, StandardFonts } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it, vi } from 'vitest';
import { pdfPages } from '../../src/tools/pdf-pages';
import { call, tempFolder } from './helpers';

const folder = tempFolder();
const at = (name: string) => join(folder, name);
const save = (name: string, bytes: Uint8Array) => {
  writeFileSync(at(name), bytes);
  return at(name);
};
const A4: [number, number] = [595.28, 841.89];

/** A PDF whose pages hold the given texts. */
async function make(name: string, texts: string[], size: [number, number] = A4, change: (doc: PDFDocument) => unknown = () => {}): Promise<string> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const text of texts) {
    const page = doc.addPage(size);
    if (text) page.drawText(text, { x: 100, y: 200, size: 12, font });
  }
  await change(doc);
  return save(name, await doc.save());
}
const pagesOf = (letter: string, count: number) => Array.from({ length: count }, (_, i) => `${letter}${i + 1}`);

/** What stands on each page, with its place, read with pdf.js alone. */
async function readPages(path: string) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(path)), verbosity: 0 }).promise;
  const pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const { width, height } = page.getViewport({ scale: 1 });
    const { items } = await page.getTextContent();
    const texts = items.flatMap((item) => ('str' in item && item.str.trim() ? [{ text: item.str, x: item.transform[4] as number, y: item.transform[5] as number, scale: Math.hypot(item.transform[0], item.transform[1]) / 12 }] : []));
    pages.push({ width, height, rotate: page.rotate, texts, fields: (await page.getAnnotations()).filter(({ subtype }) => subtype === 'Widget').length });
  }
  await doc.destroy();
  return pages;
}
const order = async (path: string) => (await readPages(path)).map(({ texts }) => texts.map(({ text }) => text).join(' '));

let next = 0;
/** Runs an operation that makes one PDF. */
async function run(operation: string, args: object) {
  const output_path = at(`out-${++next}.pdf`);
  const answer = await call(operation, { ...args, output_path }, { approved: true });
  if (!answer.error) expect(answer.outputs).toEqual([output_path]);
  else expect(existsSync(output_path)).toBe(false);
  return { ...answer, out: output_path };
}

const five = await make('five-pages.pdf', pagesOf('p', 5));
const two = await make('two-pages.pdf', pagesOf('q', 2));
const one = await make('one.pdf', ['seul']);
const locked = save('locked.pdf', await encryptPDF(new Uint8Array(readFileSync(five)), 'secret', {}));
const half = save('half.pdf', new Uint8Array(readFileSync(five)).subarray(0, 700));

/** The smallest valid fields of each operation that takes one PDF. */
const minimal: Record<string, object> = {
  split_pdf: { split_mode: 'single_pages' },
  extract_pages: { pages: '1' },
  delete_pages: { pages: '1' },
  reorder_pages: { order: 'reverse' },
  arrange_pages: { page_plan: [{ page: 1 }] },
  duplicate_pages: { repeat_count: 2 },
  rotate_pages: { degrees: 90 },
  crop_pages: { top: 1, right: 1, bottom: 1, left: 1, unit: 'mm' },
  add_margins: { top: 1, right: 1, bottom: 1, left: 1, unit: 'mm' },
  resize_pages: { page_size: 'A5' },
  tile_pages_on_sheets: { pages_per_sheet: 2, sheet_size: 'A4' },
  make_booklet: { sheet_size: 'A4' },
  flatten_form_fields: {}
};

describe('every page tool', () => {
  it('is in this test', () => {
    expect([...Object.keys(minimal), 'merge_pdfs', 'interleave_pdfs'].sort()).toEqual(pdfPages.operations.map(({ name }) => name).sort());
  });
  it.each(Object.entries(minimal))('%s refuses locked and damaged files', async (name, args) => {
    const target = name === 'split_pdf' ? folder : at('never.pdf');
    expect((await call(name, { path: locked, ...args, output_path: target }, { approved: true })).error).toMatchObject({ code: 'UNSUPPORTED', message: expect.stringContaining('"locked.pdf"') });
    expect((await call(name, { path: half, ...args, output_path: target }, { approved: true })).error).toMatchObject({ code: 'FILE_ERROR', message: expect.stringContaining('"half.pdf"') });
    expect(readdirSync(folder).filter((file) => /^(never|locked-|half-)/.test(file))).toEqual([]);
  });
  it.each(Object.entries(minimal))('%s needs approval, also for a file in the current folder', async (name, args) => {
    const target = name === 'split_pdf' ? folder : at('never.pdf');
    expect((await call(name, { path: five, ...args, output_path: target }, { cwd: folder })).error?.code).toBe('NEEDS_APPROVAL');
  });
  it('never replaces a file, and wants a name that ends with .pdf', async () => {
    expect((await call('rotate_pages', { path: five, degrees: 90, output_path: two }, { approved: true })).error?.code).toBe('FILE_ERROR');
    expect(await order(two)).toEqual(['q1', 'q2']);
    expect((await call('rotate_pages', { path: five, degrees: 90, output_path: at('x.docx') }, { approved: true })).error?.message).toContain('.pdf');
  });
  it.each(['50-60', '6', '4-9', '0', '1,x', '', '1,,2'])('refuses the pages "%s" of a file with 5 pages', async (pages) => {
    for (const [name, args] of [['extract_pages', {}], ['delete_pages', {}], ['rotate_pages', { degrees: 90 }], ['crop_pages', minimal.crop_pages], ['add_margins', minimal.add_margins]] as const) {
      expect((await run(name, { path: five, ...args, pages })).error?.code, name).toBe('INVALID_INPUT');
    }
  });
  it('refuses a repeated page where the order does not matter', async () => {
    for (const [name, args] of [['delete_pages', {}], ['rotate_pages', { degrees: 90 }], ['crop_pages', minimal.crop_pages], ['add_margins', minimal.add_margins]] as const) {
      expect((await run(name, { path: five, ...args, pages: '1-3,2' })).error?.message, name).toContain('more than once');
    }
  });
  it('refuses a page with a rotation that is not a quarter turn, instead of drawing it wrongly', async () => {
    const path = await make('odd-angle.pdf', ['a', 'b'], A4, (doc) => doc.getPage(1).node.set(PDFName.of('Rotate'), PDFNumber.of(45)));
    for (const name of ['rotate_pages', 'crop_pages', 'add_margins', 'resize_pages', 'tile_pages_on_sheets', 'make_booklet']) {
      expect((await run(name, { path, ...minimal[name] })).error, name).toMatchObject({ code: 'UNSUPPORTED', message: expect.stringContaining('Page 2') });
    }
  });
});

describe('what a new file loses', () => {
  it('names what the original has', async () => {
    const path = await make('rich.pdf', ['a', 'b'], A4, async (doc) => {
      const item = doc.context.nextRef();
      const root = doc.context.register(doc.context.obj({ Type: 'Outlines', First: item, Last: item, Count: 1 }));
      doc.context.assign(item, doc.context.obj({ Title: PDFHexString.fromText('Titre'), Parent: root }));
      doc.catalog.set(PDFName.of('Outlines'), root);
      doc.setTitle('Facture');
      await doc.attach(Buffer.from('x'), 'factur-x.xml');
    });
    const { warnings, out } = await run('extract_pages', { path, pages: '1' });
    expect(warnings).toEqual([expect.stringMatching(/does not keep bookmarks.*"rich\.pdf" has bookmarks, attached files, a title or author\./)]);
    const copy = await PDFDocument.load(readFileSync(out));
    expect([copy.getTitle(), copy.catalog.get(PDFName.of('Outlines')), copy.catalog.get(PDFName.of('Names'))]).toEqual([undefined, undefined, undefined]);
    // Turning pages keeps them.
    const turned = await run('rotate_pages', { path, degrees: 90 });
    expect(turned.warnings).toEqual([expect.stringContaining('Signatures')]);
    expect((await PDFDocument.load(readFileSync(turned.out))).getTitle()).toBe('Facture');
    // A file that is used twice is named once.
    expect((await run('merge_pdfs', { paths: [path, path] })).warnings?.[0].match(/"rich\.pdf" has/g)).toHaveLength(1);
  });
  it('gives only the general sentence for a plain file', async () => {
    expect((await run('extract_pages', { path: five, pages: '1' })).warnings).toEqual([expect.not.stringContaining(' has ')]);
  });
});

describe('merge_pdfs', () => {
  it('joins the chosen pages in order', async () => {
    const { result, out } = await run('merge_pdfs', { paths: [five, two], page_ranges: ['1-3', 'all'] });
    expect(result).toEqual({ page_count: 5, pages_from_each_file: [3, 2] });
    expect(await order(out)).toEqual(['p1', 'p2', 'p3', 'q1', 'q2']);
  });
  it('keeps order and repeats, reads "1 - 3" as a range, and runs backwards', async () => {
    expect(await order((await run('merge_pdfs', { paths: [five, two], page_ranges: ['5-4,1,1', 'last'] })).out)).toEqual(['p5', 'p4', 'p1', 'p1', 'q2']);
    expect(await order((await run('merge_pdfs', { paths: [five, two], page_ranges: ['1 - 3', 'odd'] })).out)).toEqual(['p1', 'p2', 'p3', 'q1']);
    expect(await order((await run('merge_pdfs', { paths: [two, five] })).out)).toEqual(['q1', 'q2', 'p1', 'p2', 'p3', 'p4', 'p5']);
  });
  it('refuses a bad range instead of taking the whole file, and names the file', async () => {
    expect((await run('merge_pdfs', { paths: [five, two], page_ranges: ['all', '3'] })).error).toMatchObject({ code: 'INVALID_INPUT', message: expect.stringContaining('"two-pages.pdf"') });
    expect((await run('merge_pdfs', { paths: [five, two], page_ranges: ['all'] })).error?.message).toContain('1 entries for 2 files');
    expect((await run('merge_pdfs', { paths: [five] })).error?.code).toBe('INVALID_INPUT');
    expect((await run('merge_pdfs', { paths: [five, locked] })).error).toMatchObject({ code: 'UNSUPPORTED', message: expect.stringContaining('"locked.pdf"') });
  });
});

describe('split_pdf', () => {
  let count = 0;
  const split = async (args: object, path = five) => {
    const output_path = at(`split-${++count}`);
    mkdirSync(output_path);
    const answer = await call('split_pdf', { path, ...args, output_path }, { approved: true });
    return { ...answer, output_path, names: (answer.outputs ?? []).map((file) => basename(file)), made: readdirSync(output_path).sort() };
  };
  it('makes files with 2, 2 and 1 pages', async () => {
    const answer = await split({ split_mode: 'every_n', pages_per_file: 2 });
    expect(answer.result).toEqual({ file_count: 3, pages_in_each_file: [2, 2, 1] });
    expect(answer.names).toEqual(['five-pages-01-pages-1-2.pdf', 'five-pages-02-pages-3-4.pdf', 'five-pages-03-page-5.pdf']);
    expect(answer.made).toEqual(answer.names);
    expect(await Promise.all(answer.outputs!.map(order))).toEqual([['p1', 'p2'], ['p3', 'p4'], ['p5']]);
  });
  it('makes one file for each page', async () => {
    const answer = await split({ split_mode: 'single_pages' });
    expect(await Promise.all(answer.outputs!.map(order))).toEqual([['p1'], ['p2'], ['p3'], ['p4'], ['p5']]);
  });
  it('makes one file for each range, where a comma stays inside the file', async () => {
    const answer = await split({ split_mode: 'ranges', page_ranges: ['1,3', '3-2'] });
    expect(await Promise.all(answer.outputs!.map(order))).toEqual([['p1', 'p3'], ['p3', 'p2']]);
    expect(answer.warnings).toEqual([expect.stringContaining('Page 4-5 of the original is in none'), expect.stringContaining('Page 3 of the original is used more'), expect.stringContaining('does not keep')]);
  });
  it('refuses ranges outside the file, and fields that do not fit the mode', async () => {
    for (const args of [
      { split_mode: 'ranges', page_ranges: ['1-2', '7-9'] },
      { split_mode: 'ranges' },
      { split_mode: 'ranges', page_ranges: ['1'], pages_per_file: 1 },
      { split_mode: 'every_n' },
      { split_mode: 'every_n', pages_per_file: 0 },
      { split_mode: 'single_pages', pages_per_file: 1 }
    ]) {
      const answer = await split(args);
      expect(answer.error?.code, JSON.stringify(args)).toBe('INVALID_INPUT');
      expect(answer.made).toEqual([]);
    }
  });
  it('writes nothing when one of the names exists, or the folder does not', async () => {
    const output_path = at('taken');
    mkdirSync(output_path);
    writeFileSync(join(output_path, 'five-pages-03-page-5.pdf'), 'mine');
    const args = { path: five, split_mode: 'every_n', pages_per_file: 2 };
    expect((await call('split_pdf', { ...args, output_path }, { approved: true })).error?.code).toBe('FILE_ERROR');
    expect(readdirSync(output_path)).toEqual(['five-pages-03-page-5.pdf']);
    expect((await call('split_pdf', { ...args, output_path: at('absent') }, { approved: true })).error?.code).toBe('FILE_ERROR');
  });
  it('refuses more files than an answer can name, before the work', async () => {
    const path = await make('long.pdf', pagesOf('n', 400));
    expect((await split({ split_mode: 'single_pages' }, path)).error?.code).toBe('TOO_LARGE');
  });
});

describe('choosing pages', () => {
  it('extracts pages', async () => {
    const { result, out } = await run('extract_pages', { path: five, pages: '2-3' });
    expect(result).toEqual({ page_count: 2, original_pages: '2-3' });
    expect(await order(out)).toEqual(['p2', 'p3']);
    expect(await order((await run('extract_pages', { path: five, pages: '5-4,1,1' })).out)).toEqual(['p5', 'p4', 'p1', 'p1']);
  });
  it('extracts odd or even pages', async () => {
    expect(await order((await run('extract_pages', { path: five, pages: 'odd' })).out)).toEqual(['p1', 'p3', 'p5']);
    expect(await order((await run('extract_pages', { path: five, pages: 'even' })).out)).toEqual(['p2', 'p4']);
    expect((await run('extract_pages', { path: one, pages: 'even' })).error?.message).toContain('no even pages');
  });
  it('deletes pages, but not all', async () => {
    const { result, out } = await run('delete_pages', { path: five, pages: '2,4' });
    expect(result).toEqual({ page_count: 3, deleted_pages: '2,4' });
    expect(await order(out)).toEqual(['p1', 'p3', 'p5']);
    expect((await run('delete_pages', { path: five, pages: 'all' })).error?.message).toContain('Cannot delete all pages');
  });
  it('puts pages in another order', async () => {
    const { result, out } = await run('reorder_pages', { path: five, order: '5,1-4' });
    expect(result).toEqual({ page_count: 5, original_pages: '5,1-4' });
    expect(await order(out)).toEqual(['p5', 'p1', 'p2', 'p3', 'p4']);
  });
  it('reverses pages, and twice gives the first order', async () => {
    const { out } = await run('reorder_pages', { path: five, order: 'reverse' });
    expect(await order(out)).toEqual(['p5', 'p4', 'p3', 'p2', 'p1']);
    expect(await order((await run('reorder_pages', { path: out, order: 'reverse' })).out)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5']);
  });
  it('refuses an order that leaves out or repeats a page', async () => {
    expect((await run('reorder_pages', { path: five, order: '5,1-3' })).error).toMatchObject({ message: 'order leaves out page 4', fix: expect.stringContaining('extract_pages') });
    expect((await run('reorder_pages', { path: five, order: '1-5,1' })).error?.message).toContain('more than once');
    expect((await run('reorder_pages', { path: five, order: '1-6' })).error?.code).toBe('INVALID_INPUT');
  });
  it('arranges pages with a blank one and a turned one', async () => {
    const { result, out, assumptions } = await run('arrange_pages', { path: five, page_plan: [{ page: 3 }, { blank: true }, { page: 1, rotate: 90 }] });
    expect(result).toEqual({ page_count: 3, pages_left_out: '2,4-5', pages_used_more_than_once: 'none' });
    expect(assumptions).toEqual([expect.stringContaining('size of page 1')]);
    const pages = await readPages(out);
    expect(pages.map(({ texts, rotate }) => [texts[0]?.text, rotate])).toEqual([['p3', 0], [undefined, 0], ['p1', 90]]);
    expect([pages[1].width, pages[1].height]).toEqual([expect.closeTo(595.28), expect.closeTo(841.89)]);
  });
  it('refuses unclear items of the plan', async () => {
    for (const item of [{}, { blank: false }, { page: 1, blank: true }, { blank: true, rotate: 90 }, { page: 6 }, { page: 0 }, { page: 1, rotate: 45 }, { page: 1, rotate: 0 }]) {
      expect((await run('arrange_pages', { path: five, page_plan: [item] })).error?.code, JSON.stringify(item)).toBe('INVALID_INPUT');
    }
  });
  it('repeats the document or its pages', async () => {
    const { result, out } = await run('duplicate_pages', { path: two, repeat_count: 2 });
    expect(result).toEqual({ page_count: 4, original_page_count: 2 });
    expect(await order(out)).toEqual(['q1', 'q2', 'q1', 'q2']);
    expect(await order((await run('duplicate_pages', { path: two, page_copies: [2, 1] })).out)).toEqual(['q1', 'q1', 'q2']);
  });
  it('refuses numbers of copies that are unclear', async () => {
    for (const args of [{}, { repeat_count: 2, page_copies: [1, 1] }, { repeat_count: 1 }, { repeat_count: 21 }, { page_copies: [2] }, { page_copies: [0, 1] }, { page_copies: [1, 21] }]) {
      expect((await run('duplicate_pages', { path: two, ...args })).error?.code, JSON.stringify(args)).toBe('INVALID_INPUT');
    }
  });
});

describe('rotate_pages', () => {
  it('turns the chosen page', async () => {
    const { result, out } = await run('rotate_pages', { path: five, degrees: 90, pages: '1' });
    expect(result).toEqual({ page_count: 5, rotated_pages: '1' });
    expect((await readPages(out)).map(({ rotate }) => rotate)).toEqual([90, 0, 0, 0, 0]);
    const { sizes } = (await call('page_sizes', { path: out }, { cwd: folder })).result as { sizes: object[] };
    expect(sizes).toMatchObject([{ pages: '1', rotation: 90 }, { pages: '2-5', rotation: 0 }]);
  });
  it('adds to the current rotation, and says that every page turns', async () => {
    const path = await make('turned.pdf', ['a', 'b'], A4, (doc) => doc.getPage(0).setRotation(degrees(180)));
    const { assumptions, out } = await run('rotate_pages', { path, degrees: 270 });
    expect((await readPages(out)).map(({ rotate }) => rotate)).toEqual([90, 270]);
    expect(assumptions).toContainEqual(expect.stringContaining('Every page'));
    expect((await run('rotate_pages', { path, degrees: 45 })).error?.code).toBe('INVALID_INPUT');
  });
});

describe('interleave_pdfs', () => {
  it('puts fronts and backs together', async () => {
    const [path, path_b] = [await make('fronts-3-pages.pdf', pagesOf('A', 3)), await make('backs-3-pages.pdf', pagesOf('B', 3))];
    const { result, out, warnings } = await run('interleave_pdfs', { path, path_b, reverse_b: true });
    expect(result).toEqual({ page_count: 6, page_count_a: 3, page_count_b: 3 });
    expect(await order(out)).toEqual(['A1', 'B3', 'A2', 'B2', 'A3', 'B1']);
    expect(warnings).toHaveLength(1);
    expect(await order((await run('interleave_pdfs', { path, path_b, reverse_b: false })).out)).toEqual(['A1', 'B1', 'A2', 'B2', 'A3', 'B3']);
    expect((await run('interleave_pdfs', { path, path_b })).error?.message).toContain('reverse_b');
    expect((await run('interleave_pdfs', { path, path_b: locked, reverse_b: false })).error?.message).toContain('"locked.pdf"');
  });
  it('says when one file has more pages', async () => {
    const { out, warnings } = await run('interleave_pdfs', { path: two, path_b: five, reverse_b: false });
    expect(await order(out)).toEqual(['q1', 'p1', 'q2', 'p2', 'p3', 'p4', 'p5']);
    expect(warnings?.[0]).toContain('the second has 3 more');
  });
});

describe('crop_pages', () => {
  const ten = { top: 10, right: 10, bottom: 10, left: 10, unit: 'mm' };
  it('cuts 10 mm from each side', async () => {
    const { result, out, warnings, assumptions } = await run('crop_pages', { path: one, ...ten });
    expect(result).toEqual({ page_count: 1, cropped_pages: '1', page_sizes: [{ pages: '1', size: '190 x 277 mm' }] });
    const [page] = await readPages(out);
    // 190 mm and 277 mm in points.
    expect([page.width, page.height]).toEqual([expect.closeTo(538.58, 1), expect.closeTo(785.2, 1)]);
    expect(warnings?.[0]).toContain('stays in the file');
    expect(assumptions?.[0]).toContain('Every page');
  });
  it('keeps the full page box when asked to', async () => {
    const box = async (keep_page_box: boolean) => (await PDFDocument.load(readFileSync((await run('crop_pages', { path: one, ...ten, keep_page_box })).out))).getPage(0).getMediaBox().width;
    expect(await box(true)).toBeCloseTo(595.28, 1);
    expect(await box(false)).toBeCloseTo(538.58, 1);
  });
  it('cuts the edges of a turned page as it is shown', async () => {
    const path = await make('landscape.pdf', ['a'], [200, 300], (doc) => doc.getPage(0).setRotation(degrees(90)));
    const { result, out } = await run('crop_pages', { path, top: 50, right: 0, bottom: 0, left: 0, unit: 'pt' });
    // Shown as 300 x 200. Turned clockwise by 90, its top is the left edge of the stored page.
    expect(result).toMatchObject({ page_sizes: [{ size: '300 x 150 pt' }] });
    expect((await PDFDocument.load(readFileSync(out))).getPage(0).getCropBox()).toEqual({ x: 50, y: 0, width: 150, height: 300 });
  });
  it('refuses negative margins and margins that leave nothing', async () => {
    expect((await run('crop_pages', { path: one, ...ten, top: -1 })).error?.code).toBe('INVALID_INPUT');
    expect((await run('crop_pages', { path: one, ...ten, left: 200 })).error?.message).toContain('leaves nothing');
    expect((await run('crop_pages', { path: one, ...ten, unit: 'cm' })).error?.message).toContain('pt, mm, in');
  });
});

/** Adds a field with a value, a link and a stamp, each on its own page. */
const annotate = async (name: string) =>
  make(name, ['a', 'b', 'c'], A4, (doc) => {
    const field = doc.getForm().createTextField('nom');
    field.setText('Dupont');
    field.addToPage(doc.getPage(0), { x: 50, y: 500, width: 200, height: 20 });
    const add = (page: number, entry: object) => doc.getPage(page).node.addAnnot(doc.context.register(doc.context.obj({ Type: 'Annot', Rect: [10, 10, 60, 30], ...entry })));
    add(1, { Subtype: 'Link', A: { S: 'URI', URI: PDFString.of('https://example.com') } });
    add(2, { Subtype: 'Text', Contents: PDFString.of('note') });
  });

describe('pages that are drawn again', () => {
  const tools = ['add_margins', 'resize_pages', 'tile_pages_on_sheets', 'make_booklet'];
  it.each(tools)('%s refuses to lose the value of a form field, and works after flatten_form_fields', async (name) => {
    const path = await annotate(`form-${name}.pdf`);
    expect((await run(name, { path, ...minimal[name] })).error).toMatchObject({ code: 'UNSUPPORTED', message: expect.stringContaining('Page 1 has form fields'), fix: expect.stringContaining('flatten_form_fields') });
    const flat = await run('flatten_form_fields', { path });
    const answer = await run(name, { path: flat.out, ...minimal[name] });
    expect((await order(answer.out)).join(' ')).toContain('Dupont');
    expect(answer.warnings).toContainEqual(expect.stringMatching(/Comments.* page 3 are not/));
  });
  it.each(tools)('%s accepts a page without content, and keeps the rotation', async (name) => {
    const path = await make(`blank-${name}.pdf`, ['', 'b'], [300, 400], (doc) => doc.getPage(1).setRotation(degrees(90)));
    const { out } = await run(name, { path, ...minimal[name] });
    const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(out)), verbosity: 0 }).promise;
    const angles = [];
    for (let n = 1; n <= doc.numPages; n++) {
      for (const item of (await (await doc.getPage(n)).getTextContent()).items) if ('str' in item && item.str === 'b') angles.push(Math.round((Math.atan2(item.transform[1], item.transform[0]) * 180) / Math.PI));
    }
    await doc.destroy();
    // Turned clockwise by 90 degrees, as it was shown before.
    expect(angles).toEqual([-90]);
  });
  it('only looks at the pages that change', async () => {
    const { out } = await run('add_margins', { path: await annotate('part.pdf'), ...minimal.add_margins, pages: '2' });
    expect((await readPages(out)).map(({ fields }) => fields)).toEqual([1, 0, 0]);
  });
});

describe('add_margins', () => {
  it('says what the pages that do not change lose, and that the margins are white', async () => {
    const path = await make('part-form.pdf', ['a', 'b'], A4, (doc) => {
      const field = doc.getForm().createTextField('nom');
      field.setText('Dupont');
      field.addToPage(doc.getPage(1), { x: 100, y: 400 });
    });
    const part = await run('add_margins', { path, ...minimal.add_margins, pages: '1' });
    expect(part.warnings?.[0]).toMatch(/links between pages.*no longer be filled in.*comments of the changed pages.*"part-form\.pdf" has form fields/);
    expect(part.assumptions).toContainEqual(expect.stringContaining('white'));
    const all = await run('add_margins', { path: one, ...minimal.add_margins, background_color: '#FF0000' });
    expect(all.warnings?.[0]).not.toContain('filled in');
    expect(JSON.stringify(all.assumptions)).not.toContain('white');
  });
  it('adds an inch on the left of a Letter page', async () => {
    const path = await make('letter-one-page.pdf', ['texte'], [612, 792]);
    const { result, out, assumptions } = await run('add_margins', { path, top: 0, right: 0, bottom: 0, left: 1, unit: 'in' });
    expect(result).toEqual({ page_count: 1, changed_pages: '1', page_sizes: [{ pages: '1', size: '9.5 x 11 in' }] });
    const [page] = await readPages(out);
    expect([page.width, page.height]).toEqual([684, 792]);
    expect(page.texts).toEqual([{ text: 'texte', x: expect.closeTo(172), y: expect.closeTo(200), scale: expect.closeTo(1) }]);
    expect(assumptions?.[0]).toContain('Every page');
  });
  it('places a page whose box does not start at 0', async () => {
    const path = await make('offset.pdf', ['texte'], [300, 400], (doc) => doc.getPage(0).setMediaBox(50, 100, 300, 400));
    const [page] = await readPages((await run('add_margins', { path, top: 0, right: 0, bottom: 10, left: 20, unit: 'pt' })).out);
    expect(page).toMatchObject({ width: 320, height: 410, texts: [{ x: expect.closeTo(70), y: expect.closeTo(110) }] });
  });
  it('refuses a bad colour, negative margins and pages that are too large', async () => {
    for (const bad of [{ background_color: 'red' }, { top: -1 }, { top: 6000 }]) {
      expect((await run('add_margins', { path: one, ...minimal.add_margins, ...bad })).error?.code, JSON.stringify(bad)).toBe('INVALID_INPUT');
    }
    expect((await run('add_margins', { path: one, ...minimal.add_margins, background_color: '#FF0000' })).error).toBeUndefined();
  });
});

describe('resize_pages', () => {
  it('makes a Letter page of an A4 page, scaled evenly and centred', async () => {
    const { result, out, assumptions } = await run('resize_pages', { path: one, page_size: 'Letter', orientation: 'portrait' });
    expect(result).toEqual({ page_count: 1, page_sizes: [{ pages: '1', size: '215.9 x 279.4 mm' }] });
    const [page] = await readPages(out);
    const scale = 792 / 841.89;
    expect(page).toMatchObject({ width: 612, height: 792, texts: [{ x: expect.closeTo((612 - 595.28 * scale) / 2 + 100 * scale), y: expect.closeTo(200 * scale), scale: expect.closeTo(scale, 3) }] });
    expect(assumptions).toEqual([expect.stringContaining('scaled evenly')]);
  });
  it('accepts a custom size, and only then width, height and unit', async () => {
    const custom = { page_size: 'custom', width: 100, height: 50, unit: 'mm' };
    expect((await run('resize_pages', { path: one, ...custom })).result).toMatchObject({ page_sizes: [{ size: '100 x 50 mm' }] });
    for (const bad of [{ page_size: 'custom', width: 100, unit: 'mm' }, { ...custom, width: 10 }, { page_size: 'A4', unit: 'mm' }, { page_size: 'A4', width: 100 }, { page_size: 'B5' }]) {
      expect((await run('resize_pages', { path: one, ...bad })).error?.code, JSON.stringify(bad)).toBe('INVALID_INPUT');
    }
  });
  it('follows the orientation of each page, and warns when the content is cut', async () => {
    const path = await make('wide.pdf', ['a'], [500, 300]);
    const { result, warnings } = await run('resize_pages', { path, page_size: 'A4', fit: 'cover' });
    expect(result).toMatchObject({ page_sizes: [{ size: '297 x 210 mm' }] });
    expect(warnings?.[0]).toContain('cuts off');
  });
});

describe('resize_pages, orientation', () => {
  it('says that each page keeps its orientation, only when that is so', async () => {
    const stays = expect.stringContaining('portrait or landscape, as it was');
    expect((await run('resize_pages', { path: one, page_size: 'A5' })).assumptions).toContainEqual(stays);
    for (const args of [{ page_size: 'A5', orientation: 'landscape' }, { page_size: 'custom', width: 10, height: 20, unit: 'in' }]) {
      const { error, assumptions } = await run('resize_pages', { path: one, ...args });
      expect(error).toBeUndefined();
      expect(assumptions).not.toContainEqual(stays);
    }
  });
});

describe('tile_pages_on_sheets', () => {
  it('states the margins that it uses', async () => {
    expect((await run('tile_pages_on_sheets', { path: five, ...minimal.tile_pages_on_sheets })).assumptions).toContainEqual(expect.stringMatching(/margin of 18 pt.*10 pt between/));
    expect((await run('tile_pages_on_sheets', { path: five, ...minimal.tile_pages_on_sheets, margin_pt: 0, gutter_pt: 5 })).assumptions).toContainEqual(expect.stringMatching(/margin of 0 pt.*5 pt between/));
  });
  it('puts 4 pages on a sheet, from left to right, then down', async () => {
    const { result, out } = await run('tile_pages_on_sheets', { path: five, pages_per_sheet: 4, sheet_size: 'A4' });
    expect(result).toEqual({ page_count: 2, original_page_count: 5, empty_places_on_last_sheet: 3, page_sizes: [{ pages: '1-2', size: '210 x 297 mm' }] });
    const [first, second] = await readPages(out);
    const place = (name: string) => {
      const { x, y } = first.texts.find(({ text }) => text === name)!;
      return [x < 297 ? 'left' : 'right', y > 421 ? 'top' : 'bottom'];
    };
    expect(['p1', 'p2', 'p3', 'p4'].map(place)).toEqual([['left', 'top'], ['right', 'top'], ['left', 'bottom'], ['right', 'bottom']]);
    expect(second.texts.map(({ text }) => text)).toEqual(['p5']);
  });
  it('refuses other numbers, a missing sheet size, and margins that are negative or too large', async () => {
    for (const args of [{ pages_per_sheet: 3, sheet_size: 'A4' }, { pages_per_sheet: 4 }, { ...minimal.tile_pages_on_sheets, margin_pt: -1 }, { ...minimal.tile_pages_on_sheets, margin_pt: 400 }, { ...minimal.tile_pages_on_sheets, gutter_pt: 900 }]) {
      expect((await run('tile_pages_on_sheets', { path: five, ...args })).error?.code, JSON.stringify(args)).toBe('INVALID_INPUT');
    }
  });
});

describe('make_booklet', () => {
  it('puts 8 pages on 4 sides', async () => {
    const path = await make('eight-pages.pdf', pagesOf('', 8));
    const { result, out, assumptions } = await run('make_booklet', { path, sheet_size: 'A4' });
    const sides = ['8|1', '2|7', '6|3', '4|5'];
    expect(result).toEqual({ page_count: 4, original_page_count: 8, paper_sheets: 2, blank_pages_added: 0, sides_left_right: sides });
    const pages = await readPages(out);
    expect(pages.map(({ texts }) => texts.sort((a, b) => a.x - b.x).map(({ text }) => text).join('|'))).toEqual(sides);
    expect(pages[0].width).toBeGreaterThan(pages[0].height);
    expect(assumptions).toEqual([expect.stringMatching(/short edge.*left to right/), expect.stringContaining('margin of 12 pt')]);
  });
  it('reports blank pages, and refuses bad margins and a missing sheet size', async () => {
    expect((await run('make_booklet', { path: five, sheet_size: 'Letter' })).result).toMatchObject({ blank_pages_added: 3, sides_left_right: ['blank|1', '2|blank', 'blank|3', '4|5'] });
    for (const args of [{}, { sheet_size: 'A4', margin_pt: -1 }, { sheet_size: 'A4', margin_pt: 300 }, { sheet_size: 'A3' }]) {
      expect((await run('make_booklet', { path: five, ...args })).error?.code, JSON.stringify(args)).toBe('INVALID_INPUT');
    }
  });
});

describe('flatten_form_fields', () => {
  it('draws the values of 3 fields, and leaves no field', async () => {
    const path = await make('form-three-fields.pdf', ['Formulaire'], A4, (doc) => {
      ['Dupont', 'Marie', 'Lyon'].forEach((value, i) => {
        const field = doc.getForm().createTextField(`champ${i}`);
        field.setText(value);
        field.addToPage(doc.getPage(0), { x: 50, y: 500 - 40 * i, width: 200, height: 20 });
      });
    });
    expect((await readPages(path))[0].fields).toBe(3);
    const { result, out, assumptions } = await run('flatten_form_fields', { path });
    expect(result).toEqual({ page_count: 1, flattened_field_count: 3, left_out_count: 0 });
    const [page] = await readPages(out);
    expect(page.fields).toBe(0);
    expect(page.texts.map(({ text }) => text)).toEqual(expect.arrayContaining(['Dupont', 'Marie', 'Lyon']));
    expect((await PDFDocument.load(readFileSync(out))).getForm().getFields()).toEqual([]);
    expect(assumptions).toEqual([expect.stringContaining('Comments are not flattened')]);
  });
  it('names the fields that it leaves out, such as a password', async () => {
    const path = await make('password.pdf', ['a'], A4, (doc) => {
      const field = doc.getForm().createTextField('code secret');
      field.setText('1234');
      field.enablePassword();
      field.addToPage(doc.getPage(0), { x: 50, y: 500, width: 200, height: 20 });
    });
    const answer = await run('flatten_form_fields', { path });
    expect(answer).toMatchObject({ result: { flattened_field_count: 0, left_out_count: 1 }, untrusted_content: { fields_left_out: [{ name: 'code secret', reason: 'password' }] } });
    expect(answer.warnings?.[0]).toContain('left out');
    expect(await order(answer.out)).toEqual(['a']);
  });
  it('refuses a file without a form', async () => {
    expect((await run('flatten_form_fields', { path: five })).error?.message).toContain('no form fields');
  });
});

describe('several files in one call', () => {
  let count = 0;
  /** A new empty folder for the new files. */
  const newFolder = () => {
    const path = at(`several-${++count}`);
    mkdirSync(path);
    return path;
  };
  const several = async (operation: string, args: object, paths: string[], extra: object = {}) => {
    const output_folder = newFolder();
    const answer = await call(operation, { paths, ...args, output_folder, ...extra }, { approved: true });
    return { ...answer, output_folder, made: readdirSync(output_folder).sort() };
  };
  const entries = (answer: { result?: unknown }) => (answer.result as { files: Array<Record<string, unknown>> }).files;

  it.each(Object.entries(minimal).filter(([name]) => name !== 'split_pdf' && name !== 'flatten_form_fields'))(
    '%s gives for each file what it gives for that file alone',
    async (name, args) => {
      const answer = await several(name, args, [five, two]);
      expect(answer.error).toBeUndefined();
      expect(answer.result).toMatchObject({ file_count: 2, done_count: 2, failed_count: 0 });
      expect(answer.made).toEqual(['five-pages-out.pdf', 'two-pages-out.pdf']);
      expect(answer.outputs).toEqual([join(answer.output_folder, 'five-pages-out.pdf'), join(answer.output_folder, 'two-pages-out.pdf')]);
      for (const [i, input] of [five, two].entries()) {
        const alone = await run(name, { path: input, ...args });
        const { input: shown, output, ...result } = entries(answer)[i];
        expect(shown).toBe(input);
        expect(output).toBe(answer.outputs![i]);
        expect(result).toEqual(alone.result);
        expect(await readPages(answer.outputs![i])).toEqual(await readPages(alone.out));
      }
    }
  );
  it('names each new file as its input plus the suffix', async () => {
    const answer = await several('rotate_pages', { degrees: 90 }, [five, join(folder, 'one.pdf')], { suffix: '-turned' });
    expect(answer.made).toEqual(['five-pages-turned.pdf', 'one-turned.pdf']);
  });
  it('lets the others go on when one file cannot be done, and says why', async () => {
    const answer = await several('delete_pages', { pages: '4' }, [five, locked, two, half]);
    expect(answer.result).toMatchObject({ file_count: 4, done_count: 1, failed_count: 3 });
    expect(entries(answer).map(({ input, error }) => [basename(input as string), error])).toEqual([
      ['five-pages.pdf', undefined],
      ['locked.pdf', 'UNSUPPORTED'],
      ['two-pages.pdf', 'INVALID_INPUT'],
      ['half.pdf', 'FILE_ERROR']
    ]);
    expect(entries(answer)[1]).toMatchObject({ message: expect.stringContaining('"locked.pdf"'), fix: expect.stringContaining('Never ask for the password') });
    expect(entries(answer)[2].message).toContain('has 2 pages');
    expect(answer.warnings![0]).toContain('3 of 4 files could not be done');
    expect(answer.made).toEqual(['five-pages-out.pdf']);
  });
  it('makes no file when none can be done, and still answers', async () => {
    const answer = await several('delete_pages', { pages: '1' }, [locked, half]);
    expect(answer.result).toMatchObject({ done_count: 0, failed_count: 2 });
    expect(answer.outputs).toBeUndefined();
    expect(answer.made).toEqual([]);
  });
  it('never replaces a file: that file is reported and the others are done', async () => {
    const output_folder = newFolder();
    writeFileSync(join(output_folder, 'five-pages-out.pdf'), 'mine');
    const answer = await call('rotate_pages', { paths: [five, two], degrees: 90, output_folder }, { approved: true });
    expect(entries(answer)[0]).toMatchObject({ error: 'FILE_ERROR', message: expect.stringContaining('already exists') });
    expect(entries(answer)[1].output).toBe(join(output_folder, 'two-pages-out.pdf'));
    expect(readFileSync(join(output_folder, 'five-pages-out.pdf'), 'utf8')).toBe('mine');
  });
  it('does not write one name twice', async () => {
    const other = at('other');
    mkdirSync(other, { recursive: true });
    const same = save('other/five-pages.pdf', new Uint8Array(readFileSync(five)));
    const answer = await several('rotate_pages', { degrees: 90 }, [five, same, five]);
    expect(entries(answer).map((entry) => entry.error)).toEqual([undefined, 'INVALID_INPUT', 'INVALID_INPUT']);
    expect(entries(answer)[1].message).toContain('name of the new file of another input');
    expect(answer.made).toEqual(['five-pages-out.pdf']);
  });
  it('keeps the data of a file under its own input', async () => {
    const form = await make('form.pdf', ['a'], A4, (doc) => {
      const field = doc.getForm().createTextField('nom');
      field.setText('Ada');
      field.addToPage(doc.getPage(0), { x: 50, y: 50, width: 100, height: 20 });
    });
    const answer = await several('flatten_form_fields', {}, [form, two]);
    expect(answer.result).toMatchObject({ done_count: 1, failed_count: 1 });
    expect(entries(answer).map((entry) => entry.error)).toEqual([undefined, 'INVALID_INPUT']);
    expect(entries(answer)[0]).toMatchObject({ flattened_field_count: 1 });
    expect(entries(answer)[1].message).toMatch(/no form fields/);
  });
  it('splits each file into its own parts, in one folder', async () => {
    const output_folder = newFolder();
    const answer = await call('split_pdf', { paths: [five, two], split_mode: 'every_n', pages_per_file: 2, output_path: output_folder }, { approved: true });
    expect(answer.result).toMatchObject({ file_count: 2, done_count: 2, failed_count: 0 });
    expect(entries(answer).map(({ file_count, pages_in_each_file }) => [file_count, pages_in_each_file])).toEqual([[3, [2, 2, 1]], [1, [2]]]);
    expect(readdirSync(output_folder)).toEqual(['five-pages-01-pages-1-2.pdf', 'five-pages-02-pages-3-4.pdf', 'five-pages-03-page-5.pdf', 'two-pages-01-pages-1-2.pdf']);
    expect(entries(answer)[1].output).toBe(join(output_folder, 'two-pages-01-pages-1-2.pdf'));
  });
  it('refuses calls that mix the two forms or lack a part, before any file is read', async () => {
    const output_folder = newFolder();
    const calls: Array<[object, RegExp]> = [
      [{ path: five, paths: [five, two], degrees: 90, output_folder }, /exactly one of path and paths/],
      [{ degrees: 90, output_path: at('never.pdf') }, /exactly one of path and paths/],
      [{ paths: [five, two], degrees: 90 }, /paths needs output_folder/],
      [{ paths: [five, two], degrees: 90, output_folder, output_path: at('never.pdf') }, /output_path is only for path/],
      [{ path: five, degrees: 90 }, /path needs output_path/],
      [{ path: five, degrees: 90, output_path: at('never.pdf'), output_folder }, /output_folder is only for paths/],
      [{ path: five, degrees: 90, output_path: at('never.pdf'), suffix: '-x' }, /suffix is only for paths/],
      [{ paths: [five, two], degrees: 90, output_folder, suffix: '/x' }, /suffix cannot hold/]
    ];
    for (const [args, message] of calls) {
      const answer = await call('rotate_pages', args, { approved: true });
      expect(answer.error, JSON.stringify(args)).toMatchObject({ code: 'INVALID_INPUT', message: expect.stringMatching(message) });
    }
    expect(readdirSync(output_folder)).toEqual([]);
    expect((await call('split_pdf', { split_mode: 'single_pages', output_path: output_folder }, { approved: true })).error?.message).toMatch(/exactly one of path and paths/);
  });
  it('needs approval for the whole call, and a folder that exists', async () => {
    const output_folder = newFolder();
    expect((await call('rotate_pages', { paths: [five, two], degrees: 90, output_folder }, { cwd: folder })).error?.code).toBe('NEEDS_APPROVAL');
    expect((await call('rotate_pages', { paths: [five, two], degrees: 90, output_folder: at('absent') }, { approved: true })).error?.code).toBe('FILE_ERROR');
  });
  it('takes 2 to 50 files', async () => {
    const output_folder = newFolder();
    for (const paths of [[five], Array(51).fill(five)]) {
      expect((await call('rotate_pages', { paths, degrees: 90, output_folder }, { approved: true })).error?.code).toBe('INVALID_INPUT');
    }
  });
});

describe('reading each file once', () => {
  /** How many times pdf-lib read a file while the call ran. */
  async function reads(operation: string, args: object): Promise<number> {
    const load = vi.spyOn(PDFDocument, 'load');
    try {
      const answer = await run(operation, args);
      expect(answer.error).toBeUndefined();
      return load.mock.calls.length;
    } finally {
      load.mockRestore();
    }
  }
  // One read of the input, and one of the new file, which is a check of the result.
  it.each([
    ['extract_pages', { path: five, pages: '1-2' }],
    ['delete_pages', { path: five, pages: '1' }],
    ['reorder_pages', { path: five, order: 'reverse' }],
    ['arrange_pages', { path: five, page_plan: [{ page: 2 }, { blank: true }] }],
    ['duplicate_pages', { path: five, repeat_count: 2 }],
    ['add_margins', { path: five, ...minimal.add_margins }],
    ['resize_pages', { path: five, page_size: 'A5' }],
    ['tile_pages_on_sheets', { path: five, ...minimal.tile_pages_on_sheets }],
    ['make_booklet', { path: five, ...minimal.make_booklet }]
  ])('%s reads its input once', async (name, args) => {
    expect(await reads(name, args)).toBe(2);
  });
  it('merge_pdfs and interleave_pdfs read each input once', async () => {
    expect(await reads('merge_pdfs', { paths: [five, two] })).toBe(3);
    expect(await reads('interleave_pdfs', { path: five, path_b: two, reverse_b: false })).toBe(3);
  });
  it('split_pdf reads its input once, and each part once', async () => {
    const output_path = at('split-once');
    mkdirSync(output_path);
    const load = vi.spyOn(PDFDocument, 'load');
    try {
      expect((await call('split_pdf', { path: five, split_mode: 'single_pages', output_path }, { approved: true })).error).toBeUndefined();
      expect(load.mock.calls.length).toBe(1);
    } finally {
      load.mockRestore();
    }
  });
});
