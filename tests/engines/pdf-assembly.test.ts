import { encryptPDF } from '@pdfsmaller/pdf-encrypt-lite';
import { PDFDocument, StandardFonts } from 'pdf-lib';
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

void encryptPDF;
void bytesOf;
