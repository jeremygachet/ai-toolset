import { encryptPDF } from '@pdfsmaller/pdf-encrypt-lite';
import { PDFDocument, PDFName, StandardFonts, degrees } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import * as engine from '../../vendor/jellykit/engines/pdf-assembly';

// Fixtures. Page n is n points wider than 100, so its width says which page it is.
async function numbered(count: number, base = 100): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let n = 1; n <= count; n++) doc.addPage([base + n, 300]).drawText(`Page ${n}`, { x: 10, y: 200, size: 12, font });
  return doc.save();
}
async function order(bytes: Uint8Array): Promise<number[]> {
  return (await PDFDocument.load(bytes)).getPages().map((p) => Math.round(p.getWidth()) - 100);
}
const bytesOf = (text: string) => new Uint8Array(Buffer.from(text, 'latin1'));

describe('parsePageRange', () => {
  const pages = (expr: string, total: number) => engine.parsePageRange(expr, total).indices.map((i) => i + 1);

  it.each(['50-60', '11', '8-11', '0', '0-3', '1-99999999999999999999'])('refuses %s in a 10-page file', (expr) => {
    expect(() => engine.parsePageRange(expr, 10)).toThrow(/has 10 pages/);
  });
  it.each(['1,bad', '1-2-3', '1,,3', '1,', '-3', '1.5', '1 3', ''])('refuses the unreadable part in "%s"', (expr) => {
    expect(() => engine.parsePageRange(expr, 10)).toThrow(/page/i);
  });
  it('reads "1 - 3" as pages 1 to 3', () => {
    expect(pages('1 - 3', 10)).toEqual([1, 2, 3]);
  });
  it('accepts last, all, odd and even', () => {
    expect(pages('1-3,5,8-last', 10)).toEqual([1, 2, 3, 5, 8, 9, 10]);
    expect(pages('last', 10)).toEqual([10]);
    expect(pages('odd', 5)).toEqual([1, 3, 5]);
    expect(pages('even', 5)).toEqual([2, 4]);
    expect(pages('all', 3)).toEqual([1, 2, 3]);
  });
  it('refuses even on a 1-page file', () => {
    expect(() => engine.parsePageRange('even', 1)).toThrow(/no even pages/);
  });
  it('keeps order and repeats, and 5-3 runs backwards', () => {
    expect(pages('5-3,1,1', 10)).toEqual([5, 4, 3, 1, 1]);
    expect(pages('last-8', 10)).toEqual([10, 9, 8]);
  });
  it('refuses a repeated page when asked to', () => {
    expect(() => engine.parsePageRange('1-3,2', 10, { rejectRepeats: true })).toThrow(/page 2 .*more than once/i);
  });
});

describe('mergePdfs and splitPdf ranges', () => {
  it('merges the pages asked for, in order', async () => {
    const out = await engine.mergePdfs([{ bytes: await numbered(5), pageRange: '1 - 3' }, { bytes: await numbered(2) }]);
    expect(await order(out)).toEqual([1, 2, 3, 1, 2]);
  });
  it.each(['50-60', 'bad', '1,9', ' '])('refuses the merge range "%s" instead of merging everything', async (pageRange) => {
    await expect(engine.mergePdfs([{ bytes: await numbered(5), pageRange }])).rejects.toThrow(/page/i);
  });
  it('refuses to skip an invalid split range', async () => {
    await expect(engine.splitPdf(await numbered(5), { mode: 'ranges', rangesText: '1-2, 7-9' })).rejects.toThrow(/has 5 pages/);
  });
  it('splits into one file per entry of ranges, where a comma stays inside the file', async () => {
    const out = await engine.splitPdf(await numbered(5), { mode: 'ranges', ranges: ['1,3', '5-4'] });
    expect(await Promise.all(out.map((o) => order(o.bytes)))).toEqual([[1, 3], [5, 4]]);
  });
  it.each([undefined, 0, -1, 1.5, NaN])('refuses everyN %s', async (everyN) => {
    await expect(engine.splitPdf(await numbered(5), { mode: 'every-n', everyN })).rejects.toThrow(/whole number/);
  });
  it('splits 5 pages by 2 into 2, 2 and 1 pages', async () => {
    const out = await engine.splitPdf(await numbered(5), { mode: 'every-n', everyN: 2 });
    expect(await Promise.all(out.map((o) => order(o.bytes)))).toEqual([[1, 2], [3, 4], [5]]);
  });
  it('gives file names that Windows accepts', async () => {
    const [out] = await engine.splitPdf(await numbered(1), { mode: 'single', baseName: '../a:b?\\c*.pdf' });
    expect(out.name).toMatch(/^[^<>:"/\\|?*]+\.pdf$/);
    expect(out.name).not.toMatch(/^\./);
  });
  it('gives names that sort in page order beyond 99 files', async () => {
    const names = (await engine.splitPdf(await numbered(101), { mode: 'single' })).map((o) => o.name);
    expect([...names].sort()).toEqual(names);
  });
});

// A hand-written PDF: objects[0] is object 1, the catalog. Offsets are left to the reader's repair.
function rawPdf(objects: string[], trailer = ''): Uint8Array {
  const body = objects.map((o, i) => `${i + 1} 0 obj\n${o}\nendobj\n`).join('');
  return bytesOf(`%PDF-1.4\n${body}trailer\n<< /Root 1 0 R /Size ${objects.length + 1} ${trailer} >>\nstartxref\n0\n%%EOF\n`);
}

describe('encrypted, damaged and empty input', () => {
  const box = { top: 0, right: 0, bottom: 0, left: 0 };
  const everyFunction: Array<[string, (bytes: Uint8Array) => Promise<unknown>]> = [
    ['inspectPdfMetadata', (b) => engine.inspectPdfMetadata(b)],
    ['mergePdfs', (b) => engine.mergePdfs([{ bytes: b }])],
    ['splitPdf', (b) => engine.splitPdf(b, { mode: 'single' })],
    ['rotatePdfPages', (b) => engine.rotatePdfPages(b, 90)],
    ['organizePdfPages', (b) => engine.organizePdfPages(b, [{ sourceIndex: 0 }])],
    ['reorderPdfPages', (b) => engine.reorderPdfPages(b, [1, 0])],
    ['deletePdfPages', (b) => engine.deletePdfPages(b, [0])],
    ['extractPdfPages', (b) => engine.extractPdfPages(b, [0])],
    ['extractOddEvenPdf', (b) => engine.extractOddEvenPdf(b, 'odd')],
    ['reversePdfPages', (b) => engine.reversePdfPages(b)],
    ['duplicatePdfPages', (b) => engine.duplicatePdfPages(b, { mode: 'repeat-doc', repeatCount: 2 })],
    ['interleavePdfs', async (b) => engine.interleavePdfs(await numbered(2), b)],
    ['cropPdfPages', (b) => engine.cropPdfPages(b, box)],
    ['addPdfMargins', (b) => engine.addPdfMargins(b, box)],
    ['resizePdfPages', (b) => engine.resizePdfPages(b, { preset: 'A4' })],
    ['createNUpPdf', (b) => engine.createNUpPdf(b, { nUp: 2 })],
    ['createBookletPdf', (b) => engine.createBookletPdf(b)],
    ['flattenPdfForms', (b) => engine.flattenPdfForms(b)]
  ];

  it.each(everyFunction)('%s refuses an encrypted file', async (_name, run) => {
    await expect(run(await encryptPDF(await numbered(2), 'secret', {}))).rejects.toThrow(/encrypted/i);
    // Owner password only: the file opens freely, but its content is still encrypted.
    await expect(run(await encryptPDF(await numbered(2), '', { ownerPassword: 'owner' }))).rejects.toThrow(/encrypted/i);
  });
  it.each(everyFunction)('%s refuses empty input and input that is not a PDF', async (_name, run) => {
    await expect(run(new Uint8Array(0))).rejects.toThrow(/empty/i);
    await expect(run(bytesOf('hello world'))).rejects.toThrow(/damaged|not a PDF/i);
  });
  it('names encryption even when the encrypted object groups cannot be read', async () => {
    // Object 1 stands for the compressed, encrypted group that holds the catalog.
    const noise = '\x9c\x01\xff\x7f\x33\xee\x81\x02';
    const file = bytesOf(
      `%PDF-1.5\n1 0 obj\n<< /Type /ObjStm /N 2 /First 10 /Filter /FlateDecode /Length 8 >>\nstream\n${noise}\nendstream\nendobj\n` +
        `9 0 obj\n<< /Type /XRef /Size 10 /W [1 2 1] /Root 2 0 R /Encrypt 8 0 R /Length 0 >>\nstream\n\nendstream\nendobj\nstartxref\n0\n%%EOF`
    );
    await expect(engine.mergePdfs([{ bytes: file }])).rejects.toThrow(/encrypted/i);
  });
  it('refuses a truncated file', async () => {
    const whole = await numbered(5);
    for (const part of [0.3, 0.6, 0.9]) {
      await expect(engine.mergePdfs([{ bytes: whole.slice(0, whole.length * part) }])).rejects.toThrow(/damaged/i);
    }
  });
  it('refuses a file whose page list names a missing page', async () => {
    const file = rawPdf(['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Count 2 /Kids [3 0 R 7 0 R] >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] >>']);
    await expect(engine.mergePdfs([{ bytes: file }])).rejects.toThrow(/damaged.*page 2/is);
  });
  it('refuses a page whose content is missing, instead of copying a blank page', async () => {
    const file = rawPdf(['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Count 1 /Kids [3 0 R] >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Contents 9 0 R >>']);
    await expect(engine.extractPdfPages(file, [0])).rejects.toThrow(/damaged.*page 1/is);
  });
  it('refuses a file with no pages', async () => {
    const file = rawPdf(['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Count 0 /Kids [] >>']);
    await expect(engine.rotatePdfPages(file, 90)).rejects.toThrow(/no pages/i);
  });
  it('still reads a valid page that has no content', async () => {
    const file = rawPdf(['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Count 1 /Kids [3 0 R] >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 101 100] >>']);
    expect(await order(await engine.mergePdfs([{ bytes: file }]))).toEqual([1]);
  });
});

describe('page lists', () => {
  const rotations = async (bytes: Uint8Array) => (await PDFDocument.load(bytes)).getPages().map((p) => p.getRotation().angle);

  it('keeps the requested order', async () => {
    const five = await numbered(5);
    expect(await order(await engine.reorderPdfPages(five, [4, 0, 1, 2, 3]))).toEqual([5, 1, 2, 3, 4]);
    expect(await order(await engine.deletePdfPages(five, [1, 3]))).toEqual([1, 3, 5]);
    expect(await order(await engine.reversePdfPages(five))).toEqual([5, 4, 3, 2, 1]);
    expect(await order(await engine.extractOddEvenPdf(five, 'even'))).toEqual([2, 4]);
    expect(await order(await engine.interleavePdfs(await numbered(3), await numbered(3, 110), { reverseB: true }))).toEqual([1, 13, 2, 12, 3, 11]);
  });
  it.each([[5], [-1], [1.5], [NaN]])('refuses page index %s of a 5-page file', async (index) => {
    const five = await numbered(5);
    for (const run of [
      () => engine.reorderPdfPages(five, [0, index]),
      () => engine.extractPdfPages(five, [0, index]),
      () => engine.deletePdfPages(five, [0, index]),
      () => engine.rotatePdfPages(five, { 0: 90, [index]: 90 }),
      () => engine.organizePdfPages(five, [{ sourceIndex: 0 }, { sourceIndex: index }])
    ]) await expect(run()).rejects.toThrow(/has 5 pages/);
  });
  it('refuses an empty delete list', async () => {
    await expect(engine.deletePdfPages(await numbered(2), [])).rejects.toThrow(/at least one page/);
  });
  it.each([45, 1.5, NaN])('refuses to rotate by %s degrees', async (angle) => {
    await expect(engine.rotatePdfPages(await numbered(1), angle)).rejects.toThrow(/90, 180 or 270/);
    await expect(engine.organizePdfPages(await numbered(1), [{ sourceIndex: 0, rotateDelta: angle }])).rejects.toThrow(/90, 180 or 270/);
  });
  it('adds the rotation to the current one', async () => {
    const turned = await engine.rotatePdfPages(await numbered(2), { 0: 270 });
    expect(await rotations(turned)).toEqual([270, 0]);
    expect(await rotations(await engine.rotatePdfPages(turned, 180))).toEqual([90, 180]);
  });
  it('refuses to rotate a blank page instead of ignoring it', async () => {
    await expect(engine.organizePdfPages(await numbered(1), [{ sourceIndex: null, rotateDelta: 90 }])).rejects.toThrow(/blank/i);
  });
  it('gives a blank page the visible size of page 1', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([400, 300]);
    page.setCropBox(10, 10, 200, 100);
    page.setRotation(degrees(90));
    const out = await PDFDocument.load(await engine.organizePdfPages(await doc.save(), [{ sourceIndex: null }]));
    expect(out.getPage(0).getSize()).toEqual({ width: 100, height: 200 });
  });

  it('repeats the document or single pages', async () => {
    const two = await numbered(2);
    expect(await order(await engine.duplicatePdfPages(two, { mode: 'repeat-doc', repeatCount: 2 }))).toEqual([1, 2, 1, 2]);
    expect(await order(await engine.duplicatePdfPages(two, { mode: 'per-page-counts', pageCopies: [2, 1] }))).toEqual([1, 1, 2]);
  });
  it.each([undefined, 0, 21, -1, 1.5])('refuses repeatCount %s', async (repeatCount) => {
    await expect(engine.duplicatePdfPages(await numbered(2), { mode: 'repeat-doc', repeatCount })).rejects.toThrow(/from 1 to 20/);
  });
  it.each([[[21, 1]], [[0, 1]], [[1.5, 1]], [[2]], [[1, 1, 1]], [undefined]])('refuses pageCopies %j for 2 pages', async (pageCopies) => {
    await expect(engine.duplicatePdfPages(await numbered(2), { mode: 'per-page-counts', pageCopies })).rejects.toThrow(/2 pages|from 1 to 20/);
  });

  it('stores a shared resource once, however many pages are copied', async () => {
    const doc = await PDFDocument.create();
    const attachment = doc.context.register(doc.context.stream(new Uint8Array(50_000).map((_, i) => (i * 7919) % 251)));
    for (let i = 0; i < 4; i++) doc.addPage([100, 100]).node.set(PDFName.of('Resources'), doc.context.obj({ Properties: { Shared: attachment } }));
    const four = await doc.save();
    expect((await engine.reorderPdfPages(four, [3, 2, 1, 0])).length).toBeLessThan(60_000);
    expect((await engine.interleavePdfs(four, four)).length).toBeLessThan(110_000);
  });
});
