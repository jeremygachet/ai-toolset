import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import { encryptPDF } from '@pdfsmaller/pdf-encrypt-lite';
import { degrees, PDFDocument, PDFHexString, PDFName, PDFString, StandardFonts } from 'pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import { pageList } from '../../src/tools/pdf-read';
import { call, tempFolder } from './helpers';

const folder = tempFolder();
const at = (name: string) => join(folder, name);
/** Reads in the folder of the files, so no approval is needed. */
const read = (operation: string, args: object) => call(operation, args, { cwd: folder });
const save = (name: string, bytes: Uint8Array) => {
  writeFileSync(at(name), bytes);
  return at(name);
};

const A4: [number, number] = [595.28, 841.89];

/** One A4 page for each text; a line break starts a new line. */
async function make(name: string, texts: string[], change: (doc: PDFDocument) => unknown = () => {}): Promise<string> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const text of texts) {
    const page = doc.addPage(A4);
    if (text) page.drawText(text, { x: 50, y: 700, size: 12, lineHeight: 20, font });
  }
  await change(doc);
  return save(name, await doc.save({ useObjectStreams: false }));
}
const five = await make('five-pages.pdf', [1, 2, 3, 4, 5].map((n) => `Page ${n}`));
const locked = save('locked.pdf', await encryptPDF(new Uint8Array(readFileSync(five)), 'secret', {}));
const half = save('half.pdf', new Uint8Array(readFileSync(five)).subarray(0, 900));
const scan = await make('scan.pdf', ['', '']);

/** A page whose font maps the sign "#" to the joined letters U+FB03, as browsers write "ffi". */
const joined = (name: string, line: string) =>
  make(name, [], (doc) => {
    const { context } = doc;
    const map = context.register(
      context.stream(
        `/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /T def /CMapType 2 def 1 begincodespacerange <00> <FF> endcodespacerange 2 beginbfrange <20> <22> <0020> <24> <7E> <0024> endbfrange 1 beginbfchar <23> <FB03> endbfchar endcmap end end`
      )
    );
    const page = doc.addPage(A4);
    page.node.setFontDictionary(PDFName.of('F1'), context.register(context.obj({ Type: 'Font', Subtype: 'Type1', BaseFont: 'Helvetica', ToUnicode: map })));
    page.node.set(PDFName.of('Contents'), context.register(context.stream(`BT /F1 12 Tf 50 700 Td (${line}) Tj ET`)));
  });

describe('pageList', () => {
  it('writes runs in both directions, keeps the order, and says when it cuts', () => {
    expect(pageList([1, 2, 3, 5, 8, 9])).toBe('1-3,5,8-9');
    expect(pageList([5, 1, 2, 3, 4])).toBe('5,1-4');
    expect(pageList([5, 4, 3])).toBe('5-3');
    expect(pageList([1, 1])).toBe('1,1');
    expect(pageList([])).toBe('');
    expect(pageList(Array.from({ length: 150 }, (_, i) => 2 * i + 1))).toMatch(/,199\.\.\. \(150 pages in all\)$/);
  });
});

describe('every reading tool', () => {
  const names = ['extract_text', 'count_words', 'page_sizes', 'list_fonts', 'list_color_spaces', 'analyze_file_size', 'show_structure', 'inspect_all'];
  it.each(names)('%s refuses a locked file without asking for the password, and a damaged one', async (name) => {
    const answer = await read(name, { path: locked });
    expect(answer.error).toMatchObject({ code: 'UNSUPPORTED', message: expect.stringContaining('locked.pdf'), fix: expect.stringContaining('Never ask for the password') });
    expect((await read(name, { path: half })).error).toMatchObject({ code: 'FILE_ERROR', message: expect.stringContaining('half.pdf') });
  });
  it('needs approval outside the current folder', async () => {
    expect((await call('page_sizes', { path: five })).error?.code).toBe('NEEDS_APPROVAL');
  });
});

describe('extract_text', () => {
  it('reads only the pages asked for', async () => {
    const answer = await read('extract_text', { path: five, pages: '2' });
    expect(answer).toEqual({ operation: 'extract_text', result: { page_count: 5, pages_read: '2' }, untrusted_content: 'Page 2' });
  });
  it('separates several pages, and says so', async () => {
    const answer = await read('extract_text', { path: five, pages: '4-last' });
    expect(answer.untrusted_content).toBe('--- Page 4 ---\nPage 4\n\n--- Page 5 ---\nPage 5');
    expect(answer.assumptions).toHaveLength(1);
    expect((await read('extract_text', { path: five })).result).toEqual({ page_count: 5, pages_read: '1-5' });
  });
  it.each(['6', '4-9', '0', 'x', '', '1,,2'])('refuses the pages "%s"', async (pages) => {
    expect((await read('extract_text', { path: five, pages })).error?.code).toBe('INVALID_INPUT');
  });
  it('points to ocria-nano for pages without text', async () => {
    const mixed = await make('mixed.pdf', ['Text', '', '']);
    expect((await read('extract_text', { path: mixed })).warnings).toEqual([expect.stringMatching(/page 2-3: .*ocria-nano/)]);
  });
  it('does not cut a word that is drawn in pieces', async () => {
    const path = await make('pieces.pdf', [], async (doc) => {
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const page = doc.addPage(A4);
      page.drawText('Fac', { x: 50, y: 700, size: 12, font });
      page.drawText('ture', { x: 50 + font.widthOfTextAtSize('Fac', 12), y: 700, size: 12, font });
    });
    expect((await read('extract_text', { path })).untrusted_content).toBe('Facture');
  });
  it('writes joined letters as separate ones, so that a search finds the word, and says so', async () => {
    const answer = await read('extract_text', { path: await joined('joined.pdf', 'Tarif o#ciel') });
    expect(answer.untrusted_content).toBe('Tarif officiel');
    expect(answer.assumptions).toEqual([expect.stringContaining('Joined letters')]);
  });
  it('writes a long text to a new file, and refuses it otherwise', async () => {
    const line = 'mot '.repeat(20).trim();
    const path = await make('long.pdf', Array.from({ length: 10 }, () => Array(30).fill(line).join('\n')));
    expect((await read('extract_text', { path })).error).toMatchObject({ code: 'TOO_LARGE', fix: expect.stringContaining('output_path') });
    const answer = await call('extract_text', { path, output_path: at('long.txt') }, { cwd: folder, approved: true });
    expect(answer.outputs).toEqual([at('long.txt')]);
    expect(readFileSync(at('long.txt'), 'utf8').match(/mot/g)).toHaveLength(10 * 30 * 20);
  });
  it('reads a file that only restricts changes, with a warning', async () => {
    const path = save('restricted.pdf', await encryptPDF(new Uint8Array(readFileSync(five)), '', { ownerPassword: 'owner' }));
    const answer = await read('extract_text', { path, pages: '3' });
    expect(answer).toMatchObject({ untrusted_content: 'Page 3', warnings: [expect.stringContaining('encrypted')] });
  });
  it('gives a warning for many pages once', async () => {
    // A Type 0 font without a map to characters: the file does not say which letters these are.
    const path = await make('unmapped.pdf', [], (doc) => {
      const { context } = doc;
      const cid = context.register(context.obj({ Type: 'Font', Subtype: 'CIDFontType2', BaseFont: 'Own', CIDSystemInfo: { Registry: PDFString.of('Adobe'), Ordering: PDFString.of('Identity'), Supplement: 0 }, DW: 500 }));
      const font = context.register(context.obj({ Type: 'Font', Subtype: 'Type0', BaseFont: 'Own', Encoding: 'Identity-H', DescendantFonts: [cid] }));
      for (let i = 0; i < 3; i++) {
        const page = doc.addPage(A4);
        page.node.setFontDictionary(PDFName.of('F1'), font);
        page.node.set(PDFName.of('Contents'), context.register(context.stream('BT /F1 12 Tf 50 700 Td <00370052> Tj ET')));
      }
    });
    expect((await read('extract_text', { path })).warnings).toEqual([expect.stringContaining('some letters on pages 1-3 are')]);
  });
});

describe('count_words', () => {
  it('counts the words and characters of a sentence', async () => {
    const path = await make('one-sentence.pdf', ['The quick brown fox jumps']);
    const answer = await read('count_words', { path });
    expect(answer.result).toEqual({ page_count: 1, words: 5, characters: 25, characters_without_spaces: 21 });
    expect(answer.assumptions).toEqual([expect.stringContaining('line breaks')]);
  });
  it('counts joined letters one by one, and says how amounts count', async () => {
    const answer = await read('count_words', { path: await joined('joined-count.pdf', 'Tarif o#ciel 1 234,50') });
    expect(answer.result).toEqual({ page_count: 1, words: 4, characters: 23, characters_without_spaces: 20 });
    expect(answer.assumptions).toEqual([expect.stringContaining('"1 234,50" is two'), expect.stringContaining('Joined letters')]);
  });
  it('gives the words of each page, and never the text', async () => {
    const path = await make('words.pdf', ['un deux trois', '', 'quatre']);
    const answer = await read('count_words', { path });
    expect(answer.result).toMatchObject({ words: 4, words_by_page: [3, 0, 1] });
    expect(answer.warnings).toEqual([expect.stringContaining('page 2: ')]);
    expect(JSON.stringify(answer)).not.toContain('quatre');
  });
});

describe('compare_text', () => {
  const lines = ['Contrat', 'Prix : 100', 'Fin'];
  it('gives the changed lines with their page', async () => {
    const path = await make('report-v1.pdf', ['Debut', lines.join('\n')]);
    const path_b = await make('report-v2.pdf', ['Debut', lines.join('\n').replace('100', '120')]);
    const answer = await read('compare_text', { path, path_b });
    expect(answer.result).toEqual({ same_text: false, removed_lines: 1, added_lines: 1, page_count: 2, page_count_b: 2 });
    expect(answer.untrusted_content).toEqual({ changes: [{ page_a: 2, removed: ['Prix : 100'], page_b: 2, added: ['Prix : 120'] }] });
    expect(answer.assumptions).toEqual([expect.stringContaining('not layout')]);
  });
  it('reads each file once', async () => {
    const path = await make('once-v1.pdf', ['Debut', lines.join('\n')]);
    const path_b = await make('once-v2.pdf', ['Debut', lines.join('\n').replace('100', '120')]);
    const load = vi.spyOn(PDFDocument, 'load');
    const answer = await read('compare_text', { path, path_b });
    expect(load).toHaveBeenCalledTimes(2);
    load.mockRestore();
    expect(answer.untrusted_content).toEqual({ changes: [{ page_a: 2, removed: ['Prix : 100'], page_b: 2, added: ['Prix : 120'] }] });
  });
  it('finds no change in the same file', async () => {
    expect(await read('compare_text', { path: five, path_b: five })).toMatchObject({ result: { same_text: true, removed_lines: 0, added_lines: 0 }, untrusted_content: { changes: [] } });
  });
  it('counts a line added at the end as one change', async () => {
    const path = await make('end-v1.pdf', [lines.join('\n')]);
    const path_b = await make('end-v2.pdf', [[...lines, 'Annexe'].join('\n')]);
    expect(await read('compare_text', { path, path_b })).toMatchObject({ result: { removed_lines: 0, added_lines: 1 }, untrusted_content: { changes: [{ page_b: 1, added: ['Annexe'] }] } });
  });
  it('gives the right pages after pages without text', async () => {
    const path = await make('gap-v1.pdf', ['', 'Un', 'Deux']);
    const path_b = await make('gap-v2.pdf', ['', 'Un', '', 'Trois']);
    const { changes } = (await read('compare_text', { path, path_b })).untrusted_content as { changes: Array<Record<string, unknown>> };
    expect(changes.at(-1)).toMatchObject({ page_a: 3, removed: ['Deux'], added: expect.arrayContaining(['Trois']) });
  });
  it('finds no change where only letters are joined, and shows the other changes in separate letters', async () => {
    const path = await joined('joined-v1.pdf', 'Tarif o#ciel) Tj 0 -20 Td (E#cace : 10');
    const path_b = await make('joined-v2.pdf', ['Tarif officiel\nEfficace : 10']);
    expect(await read('compare_text', { path, path_b })).toMatchObject({ result: { same_text: true, removed_lines: 0, added_lines: 0 }, untrusted_content: { changes: [] } });
    const path_c = await make('joined-v3.pdf', ['Tarif officiel\nEfficace : 12']);
    expect(await read('compare_text', { path, path_b: path_c })).toMatchObject({
      result: { same_text: false, removed_lines: 1, added_lines: 1 },
      untrusted_content: { changes: [{ page_a: 1, removed: ['Efficace : 10'], page_b: 1, added: ['Efficace : 12'] }] }
    });
  });
  it('does not count a blank page as a changed line', async () => {
    const path = await make('blank-v1.pdf', ['Un', '', 'Deux', 'Trois']);
    const path_b = await make('blank-v2.pdf', ['Un', 'Deux', 'Quatre']);
    expect((await read('compare_text', { path, path_b: await make('blank-v3.pdf', ['Un', 'Deux', 'Trois']) })).result).toMatchObject({ same_text: true, removed_lines: 0 });
    expect((await read('compare_text', { path, path_b })).untrusted_content).toEqual({ changes: [{ page_a: 4, removed: ['Trois'], page_b: 3, added: ['Quatre'] }] });
  });
  it('does not call two scans identical, and names the file that is the problem', async () => {
    expect((await read('compare_text', { path: five, path_b: scan })).error).toMatchObject({ code: 'UNSUPPORTED', message: expect.stringMatching(/"scan\.pdf" has no text/), fix: expect.stringContaining('ocria-nano') });
    expect((await read('compare_text', { path: five, path_b: locked })).error?.message).toContain('"locked.pdf"');
  });
});

describe('page_sizes', () => {
  it('gives the page count and the size', async () => {
    const answer = await read('page_sizes', { path: five });
    expect(answer.result).toEqual({
      page_count: 5,
      sizes: [{ pages: '1-5', format: 'A4', orientation: 'portrait', width_mm: 210, height_mm: 297, width_pt: 595.28, height_pt: 841.89, rotation: 0 }]
    });
    expect(answer.assumptions).toEqual([expect.stringContaining('6 pt')]);
  });
  it('turns the size of a page that is stored with -90, and gives both sizes of a cropped page', async () => {
    const path = await make('turned.pdf', ['a', 'b'], (doc) => {
      doc.getPage(0).node.set(PDFName.of('Rotate'), doc.context.obj(-90));
      doc.getPage(1).setCropBox(0, 0, 300, 400);
    });
    const { sizes } = (await read('page_sizes', { path })).result as { sizes: object[] };
    expect(sizes).toEqual([
      expect.objectContaining({ pages: '1', rotation: 270, orientation: 'landscape', width_pt: 841.89, height_pt: 595.28 }),
      expect.objectContaining({ pages: '2', format: 'other', width_pt: 300, height_pt: 400, before_crop: { width_mm: 210, height_mm: 297, width_pt: 595.28, height_pt: 841.89 } })
    ]);
  });
  it('gives a part of a file with many sizes', async () => {
    const path = await make('many.pdf', [], (doc) => {
      for (let i = 0; i < 300; i++) doc.addPage([200 + i, 300]);
    });
    expect((await read('page_sizes', { path })).error?.code).toBe('TOO_LARGE');
    expect((await read('page_sizes', { path, pages: 'last' })).result).toMatchObject({ page_count: 300, sizes: [{ pages: '300', width_pt: 499 }] });
    expect((await read('page_sizes', { path, pages: '301' })).error?.code).toBe('INVALID_INPUT');
  });
});

describe('list_fonts', () => {
  it('lists a font that is not embedded, with its pages', async () => {
    const answer = await read('list_fonts', { path: five });
    expect(answer.result).toEqual({ font_count: 1, not_embedded_count: 1 });
    expect(answer.untrusted_content).toEqual({ fonts: [{ name: 'Helvetica', type: 'Type1', embedded: false, subset: false, pages: '1-5' }] });
    expect(answer.assumptions).toEqual([expect.stringContaining('form fields')]);
  });
  it('lists a font inside a shared form for every page that uses it', async () => {
    const path = await make('shared.pdf', [], (doc) => {
      const { context } = doc;
      const font = context.register(context.obj({ Type: 'Font', Subtype: 'Type1', BaseFont: 'Courier' }));
      const form = context.register(context.stream('BT /F1 9 Tf (x) Tj ET', { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 9, 9], Resources: { Font: { F1: font } } }));
      for (let i = 0; i < 2; i++) doc.addPage(A4).node.setXObject(PDFName.of('X1'), form);
    });
    expect((await read('list_fonts', { path })).untrusted_content).toEqual({ fonts: [expect.objectContaining({ name: 'Courier', pages: '1-2' })] });
  });
});

describe('list_color_spaces', () => {
  const draw = (name: string, content: string) =>
    make(name, [], (doc) => {
      const { context } = doc;
      const page = doc.addPage(A4);
      page.node.setFontDictionary(PDFName.of('G'), context.register(context.obj({ Type: 'Font', Subtype: 'Type1', BaseFont: 'Helvetica' })));
      page.node.set(PDFName.of('Contents'), context.register(context.stream(content)));
    });
  it('does not take letters of the text or of names for commands', async () => {
    const path = await draw('gray-text-vitamin-k.pdf', '0 g BT /G 12 Tf 50 700 Td (Vitamin K ) Tj ET');
    const answer = await read('list_color_spaces', { path });
    expect(answer.untrusted_content).toEqual({ color_spaces: [{ name: 'DeviceGray', found_in: ['Vector Operator'], pages: '1' }] });
    expect(answer.result).toEqual({ color_space_count: 1 });
  });
  it('finds colour spaces chosen with cs, and says that the usual black is not listed', async () => {
    expect((await read('list_color_spaces', { path: await draw('cs.pdf', '/DeviceCMYK cs 0 0 0 1 sc 0 0 9 9 re f') })).untrusted_content).toMatchObject({ color_spaces: [{ name: 'DeviceCMYK' }] });
    const none = await read('list_color_spaces', { path: await draw('none.pdf', 'BT /G 12 Tf 50 700 Td (a) Tj ET') });
    expect(none).toMatchObject({ result: { color_space_count: 0 }, assumptions: [expect.stringContaining('black in DeviceGray')] });
  });
});

/** A picture of random dots, which cannot be packed. */
function noise(side: number): Uint8Array {
  const chunk = (type: string, data: Uint8Array) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
    size.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([size, body, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(side, 0);
  header.writeUInt32BE(side, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const rows = Buffer.concat(Array.from({ length: side }, () => Buffer.concat([Buffer.from([0]), randomBytes(side * 3)])));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

describe('analyze_file_size', () => {
  it('finds that a photo takes the most space', async () => {
    const path = await make('one-large-photo.pdf', ['Photo'], async (doc) => {
      doc.getPage(0).drawImage(await doc.embedPng(noise(100)), { x: 0, y: 0 });
    });
    const { result, assumptions } = await read('analyze_file_size', { path });
    const size = result as { total_file_bytes: number; is_approximate: boolean; categories: Array<{ category: string; bytes: number }> };
    expect(size.total_file_bytes).toBe(statSync(path).size);
    expect(size.categories[0].category).toBe('Images');
    expect(size.categories[0].bytes).toBeGreaterThan(30_000);
    expect(size.is_approximate).toBe(false);
    expect(assumptions).toBeUndefined();
  });
  it('says when the parts are approximate, and when they add up to more than the file', async () => {
    const doc = await PDFDocument.create();
    for (let i = 0; i < 200; i++) doc.addPage(A4);
    const answer = await read('analyze_file_size', { path: save('packed.pdf', await doc.save()) });
    expect(answer).toMatchObject({ result: { is_approximate: true }, assumptions: [expect.stringContaining('approximate')], warnings: [expect.stringContaining('more than the file')] });
  });
});

/** Bookmarks on the first page, with one below the first. */
function addBookmarks(doc: PDFDocument, titles: string[]): void {
  const { context } = doc;
  const root = context.nextRef();
  const refs = titles.map(() => context.nextRef());
  const child = context.register(context.obj({ Title: PDFHexString.fromText('Dessous'), Parent: refs[0] }));
  titles.forEach((title, i) =>
    context.assign(
      refs[i],
      context.obj({ Title: PDFHexString.fromText(title), Parent: root, ...(refs[i + 1] && { Next: refs[i + 1] }), ...(i === 0 && { First: child, Last: child, Count: -1 }) })
    )
  );
  context.assign(root, context.obj({ Type: 'Outlines', First: refs[0], Last: refs.at(-1)!, Count: titles.length }));
  doc.catalog.set(PDFName.of('Outlines'), root);
}

describe('show_structure', () => {
  it('gives the titles of the bookmarks', async () => {
    const titles = ['Résumé', 'Détail', 'Annexe'];
    const answer = await read('show_structure', { path: await make('three-bookmarks.pdf', ['a'], (doc) => addBookmarks(doc, titles)) });
    expect(answer.result).toEqual({ page_count: 1, top_level_bookmark_count: 3, lower_bookmark_count: 1, form_field_count: 0, is_tagged: false, has_attached_files: false });
    expect(answer.untrusted_content).toEqual({ bookmarks: titles });
    expect(answer.assumptions).toEqual([expect.stringContaining('top-level')]);
  });
  it('gives more than 100 bookmarks', async () => {
    const path = await make('bookmarks.pdf', ['a'], (doc) => addBookmarks(doc, Array.from({ length: 130 }, (_, i) => `T${i}`)));
    expect((await read('show_structure', { path })).result).toMatchObject({ top_level_bookmark_count: 130 });
  });
});

describe('show_version', () => {
  const version = async (header: string, catalog?: string) => {
    const path = await make('v.pdf', ['a'], (doc) => catalog && doc.catalog.set(PDFName.of('Version'), PDFName.of(catalog)));
    return save('header.pdf', Buffer.from(readFileSync(path, 'latin1').replace('%PDF-1.7', `%PDF-${header}`), 'latin1'));
  };
  it('reads the header', async () => {
    expect((await read('show_version', { path: await version('1.4') })).result).toMatchObject({ header_version: '1.4', effective_version: '1.4', is_encrypted: false, has_eof_marker: true, has_xref_stream: false });
  });
  it('takes the later of two versions, and ignores one that is no version', async () => {
    expect((await read('show_version', { path: await version('1.4', '1.6') })).result).toMatchObject({ effective_version: '1.6' });
    expect((await read('show_version', { path: await version('1.7', '1.3') })).result).toMatchObject({ effective_version: '1.7' });
    const odd = await read('show_version', { path: await version('1.4', 'Ignore') });
    expect(odd).toMatchObject({ result: { effective_version: '1.4' }, warnings: [expect.stringContaining('ignored')] });
    expect(JSON.stringify(odd)).not.toContain('Ignore"');
  });
  it('says that a file is encrypted, and does not call an unreadable file unencrypted', async () => {
    expect((await read('show_version', { path: locked })).result).toMatchObject({ is_encrypted: true });
    expect((await read('show_version', { path: half })).error?.code).toBe('FILE_ERROR');
    expect((await read('show_version', { path: save('text.pdf', Buffer.from('hello')) })).error?.code).toBe('FILE_ERROR');
  });
});

describe('inspect_all', () => {
  it('matches the separate tools', async () => {
    const answer = await read('inspect_all', { path: five });
    const result = async (name: string) => (await read(name, { path: five })).result;
    const data = async (name: string) => (await read(name, { path: five })).untrusted_content as object;
    expect(answer.result).toMatchObject({
      page_count: 5,
      page_sizes: ((await result('page_sizes')) as { sizes: object[] }).sizes,
      version: await result('show_version'),
      structure: await result('show_structure'),
      fonts: await result('list_fonts'),
      color_spaces: await result('list_color_spaces'),
      file_size: await result('analyze_file_size'),
      attached_file_count: 0
    });
    expect(answer.untrusted_content).toMatchObject({ ...(await data('list_fonts')), ...(await data('list_color_spaces')), ...(await data('show_structure')), attached_files: [] });
    expect(answer.assumptions).toContain('Dates are given in UTC.');
  });
  it('gives properties, dates in UTC, and attached files without their content', async () => {
    const path = await make('full.pdf', ['a'], async (doc) => {
      doc.setTitle('Offre é');
      doc.setCreationDate(new Date('2026-03-01T10:00:00Z'));
      await doc.attach(Buffer.from('<SECRET/>'), 'factur-x.xml', { mimeType: 'text/xml' });
    });
    const answer = await read('inspect_all', { path });
    expect(answer.result).toMatchObject({ created: '2026-03-01T10:00:00.000Z', attached_file_count: 1 });
    expect(answer.untrusted_content).toMatchObject({ properties: { title: 'Offre é' }, attached_files: [{ name: 'factur-x.xml', type: 'text/xml', size_bytes: 9 }] });
    expect(JSON.stringify(answer)).not.toContain('SECRET');
  });
  it('gives the other parts when a date cannot be read', async () => {
    const path = await make('bad-date.pdf', ['a'], (doc) => {
      const info = doc.context.lookup(doc.context.trailerInfo.Info) as ReturnType<typeof doc.context.obj> & { set: (key: PDFName, value: PDFString) => void };
      info.set(PDFName.of('CreationDate'), PDFString.of('hier\nsoir'));
    });
    const answer = await read('inspect_all', { path });
    expect(answer.result).toMatchObject({ page_count: 1, attached_file_count: 0 });
    expect(answer.result).not.toHaveProperty('created');
    // What the file says is data. A warning could be taken for a word of the program.
    expect(answer.warnings).toEqual([expect.stringContaining('CreationDate is not a valid date')]);
    expect(JSON.stringify(answer.warnings)).not.toContain('hier');
    expect(answer.untrusted_content).toMatchObject({ quoted_in_warnings: [expect.stringContaining('"hier\nsoir"')] });
  });
  it('writes nothing without output_path', () => {
    expect(existsSync(at('inspect_all.json'))).toBe(false);
  });
  it('limits the list of sizes', async () => {
    const answer = await read('inspect_all', { path: at('many.pdf') });
    expect((answer.result as { page_sizes: object[] }).page_sizes).toHaveLength(20);
    expect(answer.warnings).toContainEqual(expect.stringContaining('280 more page sizes'));
  });
  it('turns pages as readers do', async () => {
    const path = await make('r.pdf', ['a'], (doc) => doc.getPage(0).setRotation(degrees(90)));
    expect((await read('inspect_all', { path })).result).toMatchObject({ page_sizes: [{ rotation: 90, orientation: 'landscape' }] });
  });
});
