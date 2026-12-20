import { encryptPDF } from '@pdfsmaller/pdf-encrypt-lite';
import { deflateSync, inflateSync } from 'node:zlib';
import { PDFDict, PDFDocument, PDFName, PDFRawStream, PDFString, StandardFonts, degrees } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it, vi } from 'vitest';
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
const reverse = async (bytes: Uint8Array) => {
  const total = (await PDFDocument.load(bytes)).getPageCount();
  return engine.reorderPdfPages(bytes, Array.from({ length: total }, (_, i) => total - 1 - i));
};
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
    ['mergePdfs', (b) => engine.mergePdfs([{ bytes: b }])],
    ['splitPdf', (b) => engine.splitPdf(b, { mode: 'single' })],
    ['rotatePdfPages', (b) => engine.rotatePdfPages(b, 90)],
    ['organizePdfPages', (b) => engine.organizePdfPages(b, [{ sourceIndex: 0 }])],
    ['reorderPdfPages', (b) => engine.reorderPdfPages(b, [1, 0])],
    ['deletePdfPages', (b) => engine.deletePdfPages(b, [0])],
    ['extractPdfPages', (b) => engine.extractPdfPages(b, [0])],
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

// A stream object whose /Length matches its data, so that only the data itself can show the damage.
const latin1 = (data: Uint8Array) => Buffer.from(data).toString('latin1');
const stream = (data: Uint8Array | string, dict = '') => {
  const text = typeof data === 'string' ? data : latin1(data);
  return `<< ${dict} /Length ${text.length} >>\nstream\n${text}\nendstream`;
};
const flate = (text: string, dict = '') => stream(deflateSync(Buffer.from(text, 'latin1')), `/Filter /FlateDecode ${dict}`);
const IMAGE = '/Type /XObject /Subtype /Image /Width 1 /Height 1 /BitsPerComponent 8 /ColorSpace /DeviceGray';
/** Two pages. Page 1 (object 4) is intact. Page 2 (object 6) has the given content object and resources; `extra` starts at object 8. */
function secondPage(content: string, resources = '', extra: string[] = [], page = '', fonts = '/F1 3 0 R'): Uint8Array {
  return rawPdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 2 /Kids [4 0 R 6 0 R] >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 101 300] /Contents 5 0 R /Resources << /Font << /F1 3 0 R >> >> >>',
    flate('BT /F1 12 Tf 10 200 Td (Page 1) Tj ET'),
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 102 300] /Contents 7 0 R /Resources << /Font << ${fonts} >> ${resources} >> ${page} >>`,
    content,
    ...extra
  ]);
}

/** Everything stored in a file, whether a page uses it or not: plain objects, unpacked streams, and hexadecimal strings as text. */
async function everythingIn(bytes: Uint8Array): Promise<string> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  return doc.context
    .enumerateIndirectObjects()
    .map(([, object]) => {
      if (!(object instanceof PDFRawStream)) return object.toString();
      const packed = object.dict.lookup(PDFName.of('Filter')) === PDFName.of('FlateDecode');
      return object.dict.toString() + latin1(packed ? inflateSync(object.contents) : object.contents);
    })
    .join('\n')
    .replace(/<([0-9A-Fa-f]+)>/g, (_, hex: string) => `(${Buffer.from(hex, 'hex').toString('latin1')})`);
}

describe('damaged pages', () => {
  const merge = (bytes: Uint8Array, pageRange?: string) => engine.mergePdfs([{ bytes, pageRange }]);
  const lines = Array.from({ length: 60 }, (_, i) => `BT /F1 10 Tf 20 ${780 - 12 * i} Td (Line ${i} amount ${i * 99}.00 EUR) Tj ET`).join('\n');
  const packed = deflateSync(Buffer.from(lines));
  const form = (content: string, resources: string) => stream(content, `/Type /XObject /Subtype /Form /BBox [0 0 9 9] /Resources << ${resources} >>`);

  it.each([0.2, 0.4, 0.6, 0.8, 0.99])('refuses a page whose content stops at %s of its length', async (part) => {
    const cut = stream(packed.subarray(0, Math.floor(packed.length * part)), '/Filter /FlateDecode');
    await expect(merge(secondPage(cut))).rejects.toThrow(/damaged.*page 2/is);
  });
  it('refuses a page whose content fails its checksum', async () => {
    for (const at of [20, 70, packed.length >> 1, packed.length - 1]) {
      const changed = Buffer.from(packed);
      changed[at] ^= 0x15;
      await expect(merge(secondPage(stream(changed, '/Filter /FlateDecode')))).rejects.toThrow(/damaged.*page 2/is);
    }
  });
  // The 9 LZW bytes are the example in ISO 32000-1, 7.4.4.2. The others are worked out by hand.
  it.each([
    ['LZW', 'LZWDecode', '\x80\x0b\x60\x50\x22\x0c\x0c\x85\x01', 7],
    ['ASCII hexadecimal', 'ASCIIHexDecode', '30 20 67>', 8],
    ['ASCII base-85', 'ASCII85Decode', '0E;(~>', 4],
    ['run-length', 'RunLengthDecode', '\x020 g\x80', 4]
  ])('refuses %s content without its end mark, and accepts it with the mark', async (_name, filter, data, cut) => {
    expect(await order(await merge(secondPage(stream(data, `/Filter /${filter}`))))).toEqual([1, 2]);
    await expect(merge(secondPage(stream(data.slice(0, cut), `/Filter /${filter}`)))).rejects.toThrow(/damaged.*page 2/is);
  });
  it('refuses unpacked content that is shorter than the file says', async () => {
    await expect(merge(secondPage(stream('0 g 0 0 9 9 re f').replace('/Length 16', '/Length 60')))).rejects.toThrow(/damaged.*page 2/is);
  });
  it('refuses a cut JPEG image', async () => {
    const jpeg = '\xff\xd8\xff\xda\x00\x02\x11\x22\x33\xff\xd9';
    const page = (data: string) => secondPage(stream('/Im0 Do'), '/XObject << /Im0 8 0 R >>', [stream(data, `${IMAGE} /Filter /DCTDecode`)]);
    expect(await order(await merge(page(jpeg)))).toEqual([1, 2]);
    await expect(merge(page(jpeg.slice(0, 8)))).rejects.toThrow(/damaged.*page 2/is);
  });

  const missing: Array<[string, Uint8Array]> = [
    ['an image', secondPage(stream('/Im0 Do'), '/XObject << /Im0 99 0 R >>')],
    ['a font', secondPage(stream('BT /F2 9 Tf (x) Tj ET'), '', [], '', '/F2 99 0 R')],
    ['a font that is not even listed', secondPage(stream('BT /F2 9 Tf (x) Tj ET'))],
    ['the list of images', secondPage(stream('/Im0 Do'), '/XObject 99 0 R')],
    ['a graphics state', secondPage(stream('/G0 gs'), '/ExtGState << /G0 99 0 R >>')],
    ['a colour space', secondPage(stream('/C0 cs'), '/ColorSpace << /C0 [/ICCBased 99 0 R] >>')],
    ['a pattern', secondPage(stream('/Pattern cs /P0 scn'), '/Pattern << /P0 99 0 R >>')],
    ['a shading function', secondPage(stream('/S0 sh'), '/Shading << /S0 << /ShadingType 2 /ColorSpace /DeviceGray /Coords [0 0 1 1] /Function 99 0 R >> >>')],
    ['an image mask', secondPage(stream('/Im0 Do'), '/XObject << /Im0 8 0 R >>', [stream('a', `${IMAGE} /SMask 99 0 R`)])],
    ['a font inside a form', secondPage(stream('/Fm0 Do'), '/XObject << /Fm0 8 0 R >>', [form('/Fm1 Do', '/XObject << /Fm1 9 0 R >>'), form('BT /F9 9 Tf (x) Tj ET', '/Font << /F9 99 0 R >>')])],
    ['the picture of a comment', secondPage(stream('0 g'), '', [], '/Annots [<< /Type /Annot /Subtype /Stamp /Rect [0 0 9 9] /AP << /N 99 0 R >> >>]')],
    ['one part of the content', bytesOf(latin1(secondPage(stream('0 g'))).replace('/Contents 7 0 R', '/Contents [7 0 R 99 0 R]'))]
  ];
  it.each(missing)('refuses a page when %s is missing', async (_name, file) => {
    await expect(merge(file)).rejects.toThrow(/damaged.*page 2.*missing/is);
    await expect(engine.createNUpPdf(file, { nUp: 2, dropAnnotations: true })).rejects.toThrow(/damaged.*page 2.*missing/is);
  });
  it('finds damage inside a form, a font program and an image', async () => {
    const bad = (dict: string) => stream(packed.subarray(0, 100), `/Filter /FlateDecode ${dict}`);
    const font = '<< /Type /Font /Subtype /TrueType /BaseFont /ABCDEF+X /FontDescriptor << /Type /FontDescriptor /FontName /ABCDEF+X /FontFile2 9 0 R >> >>';
    for (const file of [
      secondPage(stream('/Fm0 Do'), '/XObject << /Fm0 8 0 R >>', [bad('/Type /XObject /Subtype /Form /BBox [0 0 9 9]')]),
      secondPage(stream('/Im0 Do'), '/XObject << /Im0 8 0 R >>', [bad(IMAGE)]),
      secondPage(stream('BT /F2 9 Tf (x) Tj ET'), '', [font, bad('')], '', '/F2 8 0 R')
    ]) await expect(merge(file)).rejects.toThrow(/damaged.*page 2/is);
  });

  const pageOperations: Array<[string, (bytes: Uint8Array) => Promise<unknown>]> = [
    ['splitPdf', (b) => engine.splitPdf(b, { mode: 'single' })],
    ['rotatePdfPages', (b) => engine.rotatePdfPages(b, 90)],
    ['reorderPdfPages', (b) => engine.reorderPdfPages(b, [1, 0])],
    ['duplicatePdfPages', (b) => engine.duplicatePdfPages(b, { mode: 'repeat-doc', repeatCount: 2 })],
    ['interleavePdfs', async (b) => engine.interleavePdfs(await numbered(2), b)],
    ['cropPdfPages', (b) => engine.cropPdfPages(b, { top: 1, right: 1, bottom: 1, left: 1 })],
    ['addPdfMargins', (b) => engine.addPdfMargins(b, { top: 1, right: 1, bottom: 1, left: 1 })],
    ['addPdfMargins on page 1', (b) => engine.addPdfMargins(b, { top: 1, right: 1, bottom: 1, left: 1, pageIndices: [0] })],
    ['resizePdfPages', (b) => engine.resizePdfPages(b, { preset: 'A4' })],
    ['createBookletPdf', (b) => engine.createBookletPdf(b)],
    ['flattenPdfForms', (b) => engine.flattenPdfForms(b)]
  ];
  it.each(pageOperations)('%s names the damaged page', async (_name, run) => {
    const cut = stream(packed.subarray(0, 100), '/Filter /FlateDecode');
    await expect(run(secondPage(cut))).rejects.toThrow(/damaged.*page 2/is);
    await expect(run(missing[0][1])).rejects.toThrow(/damaged.*page 2/is);
  });

  it('still copies the intact pages of a file with a damaged page', async () => {
    const cut = stream(packed.subarray(0, 100), '/Filter /FlateDecode');
    for (const file of [secondPage(cut), missing[0][1], bytesOf(latin1(secondPage(cut)).replace('/Contents 7 0 R', '/Contents 99 0 R'))]) {
      expect(await order(await merge(file, '1'))).toEqual([1]);
      expect(await order(await engine.deletePdfPages(file, [1]))).toEqual([1]);
    }
  });
  it('accepts harmless oddities of real files', async () => {
    for (const file of [
      // Bytes after the end of the packed data.
      secondPage(stream(Buffer.concat([packed, Buffer.from('\r\n\0\0')]), '/Filter /FlateDecode')),
      // A font and an image that are listed but not used, and a comment that was removed.
      secondPage(flate('0 g'), '/XObject << /Im0 99 0 R >>', [], '/Annots [99 0 R]'),
      // A hidden-layer list may name deleted layers (ISO 32000-1, 8.11.2.2).
      secondPage(stream('/Im0 Do'), '/XObject << /Im0 8 0 R >>', [stream('a', `${IMAGE} /OC << /Type /OCMD /OCGs [99 0 R] >>`)]),
      // Pillow writes the data of palette images as hexadecimal text without the end mark.
      secondPage(stream('/Im0 Do'), '/XObject << /Im0 8 0 R >>', [stream('7f', `${IMAGE} /Filter /ASCIIHexDecode`)]),
      // Packed data written as text.
      secondPage(stream(`${packed.toString('hex')}>`, '/Filter [/ASCIIHexDecode /FlateDecode]'))
    ]) expect(await order(await merge(file))).toEqual([1, 2]);
  });
  it('refuses a file whose compressed object group fails its checksum', async () => {
    const doc = await PDFDocument.create();
    for (let n = 1; n <= 3; n++) doc.addPage([100 + n, 300]);
    const saved = await doc.save({ useObjectStreams: true });
    const group = latin1(saved).indexOf('stream\n', latin1(saved).indexOf('/ObjStm')) + 7;
    const end = latin1(saved).indexOf('endstream', group) - 1;
    const accepted: number[] = [];
    for (let at = group; at < end; at++) {
      const changed = saved.slice();
      changed[at] ^= 0x15;
      await merge(changed).then(() => accepted.push(at - group), (error: Error) => expect(error.message).toMatch(/damaged/i));
    }
    expect(accepted).toEqual([]);
    expect(await order(await merge(saved))).toEqual([1, 2, 3]);
  });
});

describe('stream data with a length in another object', () => {
  // ISO 32000-1, 7.3.8.2: /Length counts the data exactly; the line break before endstream is not part of it.
  const indirect = (data: Uint8Array | string, dict = '', newline = '\n') => {
    const text = typeof data === 'string' ? data : latin1(data);
    return { object: `<< ${dict} /Length 8 0 R >>\nstream\n${text}${newline}endstream`, length: String(text.length) };
  };
  /** Packed content whose last byte is the given one. That byte depends on the sum of all bytes, so a comment can set it. */
  const endingIn = (last: number) => {
    for (let comment = '%'; ; comment += '!') {
      const data = deflateSync(Buffer.from(`BT /F1 12 Tf 10 200 Td (Total) Tj ET ${comment}`));
      if (data.at(-1) === last) return { data, text: 'Total' };
    }
  };
  const texts = async (bytes: Uint8Array) => (await positions(bytes)).map((items) => items.map((i) => i.text).join('|'));
  const everyOperation: Array<[string, (bytes: Uint8Array) => Promise<Uint8Array>]> = [
    ['mergePdfs', (b) => engine.mergePdfs([{ bytes: b }])],
    ['rotatePdfPages', (b) => engine.rotatePdfPages(b, 180)],
    ['addPdfMargins', (b) => engine.addPdfMargins(b, { top: 0, right: 0, bottom: 0, left: 0 })]
  ];

  it.each([
    ['0D', 0x0d, '\n'],
    ['0D', 0x0d, ''],
    ['0A', 0x0a, '']
  ])('keeps packed data that ends in %s (byte %i, line break %j)', async (_name, last, newline) => {
    const { data, text } = endingIn(last);
    const { object, length } = indirect(data, '/Filter /FlateDecode', newline);
    for (const [name, run] of everyOperation) expect(await texts(await run(secondPage(object, '', [length]))), name).toEqual(['Page 1', text]);
  });
  it.each(['\r', '\n', '\r\n'])('keeps plain data that ends in %j', async (end) => {
    const { object, length } = indirect(`BT /F1 12 Tf 10 200 Td (Total) Tj ET${end}`, '', '');
    const out = await PDFDocument.load(await engine.mergePdfs([{ bytes: secondPage(object, '', [length]) }]));
    const content = out.getPage(1).node.Contents() as unknown as PDFRawStream;
    expect(latin1(content.contents)).toBe(`BT /F1 12 Tf 10 200 Td (Total) Tj ET${end}`);
  });
  it('keeps the objects that follow plain data with the word stream in it', async () => {
    const { object, length } = indirect('BT /F2 12 Tf 10 200 Td (stream) Tj ET');
    const font = '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>';
    const out = await engine.mergePdfs([{ bytes: secondPage(object, '', [length, font, stream('x')], '', '/F2 9 0 R') }]);
    expect(await texts(out)).toEqual(['Page 1', 'stream']);
    expect(await everythingIn(out)).toContain('/Courier');
  });
  it('still refuses cut data whose length stands in another object', async () => {
    const { data } = endingIn(0x0d);
    const { object } = indirect(data.subarray(0, data.length - 9), '/Filter /FlateDecode');
    await expect(engine.mergePdfs([{ bytes: secondPage(object, '', [String(data.length)]) }])).rejects.toThrow(/damaged.*page 2/is);
  });
  it('treats packed data of 0 bytes as empty content, unless the file says that there is more', async () => {
    const empty = '<< /Filter /FlateDecode /Length 0 >>\nstream\n\nendstream';
    for (const [name, run] of everyOperation) expect(await texts(await run(secondPage(empty))), name).toEqual(['Page 1', '']);
    await expect(engine.mergePdfs([{ bytes: secondPage(empty.replace('/Length 0', '/Length 40')) }])).rejects.toThrow(/damaged.*page 2/is);
  });
  it('finds a font whose name has a byte from 80 to 9F', async () => {
    const file = secondPage(stream('BT /F\x9c 12 Tf 10 200 Td (Total) Tj ET'), '', [], '', '/F\x9c 3 0 R');
    expect(await texts(await engine.extractPdfPages(file, [1]))).toEqual(['Total']);
  });
});

describe('page lists', () => {
  const rotations = async (bytes: Uint8Array) => (await PDFDocument.load(bytes)).getPages().map((p) => p.getRotation().angle);

  it('keeps the requested order', async () => {
    const five = await numbered(5);
    expect(await order(await engine.reorderPdfPages(five, [4, 0, 1, 2, 3]))).toEqual([5, 1, 2, 3, 4]);
    expect(await order(await engine.deletePdfPages(five, [1, 3]))).toEqual([1, 3, 5]);
    expect(await order(await reverse(five))).toEqual([5, 4, 3, 2, 1]);
    expect(await order(await engine.extractPdfPages(five, engine.parsePageRange('even', 5).indices))).toEqual([2, 4]);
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

describe('content of pages that are left out', () => {
  // Page n holds SECRETn and is 100 + n points wide. `build` adds what ties the pages together; `catalog` goes into the catalog.
  type Build = (n: number) => { page?: string; content?: string; resources?: string };
  function linked(build: Build, extra: string[] = [], catalog = ''): Uint8Array {
    return rawPdf([
      `<< /Type /Catalog /Pages 2 0 R ${catalog} >>`,
      '<< /Type /Pages /Count 3 /Kids [4 0 R 5 0 R 6 0 R] >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      ...[1, 2, 3].map((n) => `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${100 + n} 300] /Contents ${6 + n} 0 R /Resources ${build(n).resources ?? '<< /Font << /F1 3 0 R >> >>'} ${build(n).page ?? ''} >>`),
      ...[1, 2, 3].map((n) => flate(`BT /F1 12 Tf 10 200 Td (SECRET${n}) Tj ET ${build(n).content ?? ''}`)),
      ...extra // from object 10
    ]);
  }
  const link = (target: string) => `<< /Type /Annot /Subtype /Link /Rect [0 0 9 9] ${target} >>`;
  const onFirst = (annotation: string): Build => (n) => ({ page: n === 1 ? `/Annots [${annotation}]` : '' });
  const widget = (more: string) => `/Type /Annot /Subtype /Widget /Rect [0 0 50 9] ${more}`;
  const image = (text: string) => stream(text, IMAGE.replace('/Width 1', `/Width ${text.length}`));

  const files: Array<[string, Uint8Array]> = [
    ['a link', linked(onFirst(link('/Dest [5 0 R /Fit]')))],
    ['a link action with a next step', linked(onFirst(link('/A << /S /GoTo /D [6 0 R /Fit] /Next << /S /GoTo /D [5 0 R /Fit] >> >>')))],
    ['a chain of links', linked((n) => ({ page: n < 3 ? `/Annots [${link(`/Dest [${4 + n} 0 R /Fit]`)}]` : '' }))],
    ['an article', linked((n) => ({ page: `/B [${9 + n} 0 R]` }), [10, 11, 12].map((o) => `<< /Type /Bead /P ${o - 6} 0 R /N ${o === 12 ? 10 : o + 1} 0 R /V ${o === 10 ? 12 : o - 1} 0 R /R [0 0 9 9] >>`))],
    ['a link to the structure tree', linked(onFirst(link('/A << /S /GoTo /SD [11 0 R /Fit] >>')), ['<< /Type /StructTreeRoot /K [11 0 R 12 0 R] >>', '<< /S /P /P 10 0 R >>', '<< /S /P /P 10 0 R /Pg 5 0 R /ActualText (SECRET2) >>'], '/StructTreeRoot 10 0 R')],
    ['form fields in one group', linked((n) => ({ page: n < 3 ? `/Annots [${10 + n} 0 R]` : '' }), ['<< /T (g) /FT /Tx /Kids [11 0 R 12 0 R] >>', `<< /T (a) /Parent 10 0 R /V (ONE) ${widget('')} >>`, `<< /T (b) /Parent 10 0 R /V (SECRET2) ${widget('')} >>`], '/AcroForm << /Fields [10 0 R] >>')],
    ['a group whose fields stand apart from their places', linked((n) => ({ page: n < 3 ? `/Annots [${11 + n} 0 R]` : '' }), ['<< /T (g) /FT /Tx /Kids [11 0 R 14 0 R] >>', '<< /T (a) /Parent 10 0 R /V (ONE) /Kids [12 0 R] >>', `<< /Parent 11 0 R ${widget('/P 4 0 R')} >>`, `<< /Parent 14 0 R ${widget('/P 5 0 R')} >>`, '<< /T (b) /Parent 10 0 R /V (SECRET2) /Kids [13 0 R] >>'], '/AcroForm << /Fields [10 0 R] >>')],
    ['a button that hides a field', linked((n) => ({ page: n === 1 ? `/Annots [${link('/A << /S /Hide /T 10 0 R >>')}]` : n === 2 ? '/Annots [10 0 R]' : '' }), [`<< /T (b) /FT /Tx /V (SECRET2) ${widget('')} >>`], '/AcroForm << /Fields [10 0 R] >>')],
    ['shared resources', linked((n) => ({ content: `/Im${n} Do`, resources: '10 0 R' }), ['<< /Font << /F1 3 0 R >> /XObject 11 0 R >>', '<< /Im1 12 0 R /Im2 13 0 R /Im3 14 0 R >>', image('ONE'), image('SECRET2'), image('SECRET3')])],
    ['resources inherited from the page tree', bytesOf(latin1(linked((n) => ({ content: `/Im${n} Do`, resources: 'null' }), ['<< /Font << /F1 3 0 R >> /XObject << /Im1 11 0 R /Im2 12 0 R /Im3 13 0 R >> >>', image('ONE'), image('SECRET2'), image('SECRET3')]))
      .replaceAll('/Resources null', '').replace('/Type /Pages', '/Type /Pages /Resources 10 0 R'))],
    ['resources shared with a form', linked((n) => ({ content: n === 1 ? '/Fm Do' : `/Im${n} Do`, resources: '10 0 R' }), ['<< /Font << /F1 3 0 R >> /XObject << /Fm 11 0 R /Im1 12 0 R /Im2 13 0 R /Im3 14 0 R >> >>', stream('/Im1 Do', '/Type /XObject /Subtype /Form /BBox [0 0 9 9] /Resources 10 0 R'), image('ONE'), image('SECRET2'), image('SECRET3')])]
  ];
  const operations: Array<[string, (bytes: Uint8Array) => Promise<Uint8Array>]> = [
    ['deletePdfPages', (b) => engine.deletePdfPages(b, [1, 2])],
    ['extractPdfPages', (b) => engine.extractPdfPages(b, [0])],
    ['organizePdfPages', (b) => engine.organizePdfPages(b, [{ sourceIndex: 0 }, { sourceIndex: null }])],
    ['mergePdfs', (b) => engine.mergePdfs([{ bytes: b, pageRange: '1' }])],
    ['splitPdf', async (b) => (await engine.splitPdf(b, { mode: 'single' }))[0].bytes]
  ];
  it.each(files)('is not stored in the output when the pages are tied by %s', async (_name, file) => {
    const before = await everythingIn(file);
    for (const text of ['SECRET1', 'SECRET2', 'SECRET3']) expect(before).toContain(text);
    for (const [name, run] of operations) {
      const stored = await everythingIn(await run(file));
      expect(stored, name).toContain('SECRET1');
      expect(stored, name).not.toMatch(/SECRET[23]/);
      if (before.includes('ONE')) expect(stored, name).toContain('ONE');
    }
  });

  it('keeps the resources that the remaining pages use, named or not', async () => {
    const file = linked(
      (n) => ({ content: n === 1 ? '/Fm Do /G gs /C cs /P scn /S sh /Tag /M BDC EMC BI /W 1 /H 1 /BPC 8 /CS /D ID x EI' : '', resources: '10 0 R' }),
      [
        '<< /Font << /F1 3 0 R >> /XObject << /Fm 11 0 R /Im 12 0 R >> /ExtGState << /G << /CA 0.11 >> >> /ColorSpace << /C [/Indexed /DeviceGray 0 <21>] /D [/Indexed /DeviceGray 0 <22>] /DefaultRGB [/CalRGB << /WhitePoint [0.95 1 1.08] >>] >> /Pattern << /P 13 0 R >> /Shading << /S << /ShadingType 2 /ColorSpace /DeviceGray /Coords [0 0 1 1] >> >> /Properties << /M << /Keep (PROPERTY) >> >> >>',
        // This form has no resources of its own, so it uses those of the page.
        stream('/Im Do', '/Type /XObject /Subtype /Form /BBox [0 0 9 9]'),
        image('NESTED'),
        stream('0 g % PATTERN', '/Type /Pattern /PatternType 1 /PaintType 1 /TilingType 1 /BBox [0 0 1 1] /XStep 1 /YStep 1 /Resources << >>')
      ]
    );
    const stored = await everythingIn(await engine.deletePdfPages(file, [1]));
    for (const part of ['NESTED', 'PATTERN', 'PROPERTY', '0.11', '/CalRGB', '/ShadingType', '/C [', '/D [']) expect(stored).toContain(part);
  });
  // After each picture, the content uses the font F2 and the image Logo. Both must stay.
  const raw = '\xaa\x55\xaa\x55\xaa\x55\xaa\x55';
  const zipped = latin1(deflateSync(Buffer.from(raw, 'latin1')));
  it.each([
    ['unfiltered data', '/CS /G', raw],
    ['unfiltered data that contains EI', '/CS /G', '\x01\x02 EI ab'],
    ['an image mask', '/IM true', raw],
    ['a colour table', '/CS [/I /RGB 1 <000000ffffff>]', raw],
    ['three colours', '/CS /RGB', raw.repeat(3)],
    ['hexadecimal data', '/CS /G /F /AHx', 'aa55aa55aa55aa55>'],
    ['ASCII85 data that contains EI', '/CS /G /F [/A85 /Fl]', 'Vc,\nEI\nhj~>'],
    ['Flate data', '/CS /G /F /Fl', zipped],
    ['data in a named colour space', '/CS /C', raw]
  ])('keeps the resources used after an inline image with %s, with or without a break before EI', async (_name, dict, data) => {
    for (const end of ['EI', '\nEI']) {
      const picture = `BI /W 8 /H 8 /BPC 1 ${dict} ID ${data}${end} Q`;
      // A second picture with a break before its EI must not be taken for the end of the first one.
      const content = `q ${picture} BT /F2 14 Tf 20 200 Td (Total) Tj ET /Logo Do q BI /W 8 /H 8 /BPC 1 /CS /G ID ${raw}\nEI Q`;
      const file = linked(
        (n) => ({ content: n === 1 ? content : '', resources: '10 0 R' }),
        ['<< /Font << /F1 3 0 R /F2 11 0 R >> /XObject << /Logo 12 0 R >> /ColorSpace << /C [/Indexed /DeviceGray 1 <00ff>] >> >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold >>', image('LOGO')]
      );
      const resources = (await PDFDocument.load(await engine.extractPdfPages(file, [0]))).getPage(0).node.Resources()!.toString();
      expect(resources, JSON.stringify(end)).toMatch(/\/F2 \d/);
      expect(resources, JSON.stringify(end)).toMatch(/\/Logo \d/);
    }
  });
  it('keeps every resource when the end of an inline image cannot be found', async () => {
    const file = linked((n) => ({ content: n === 1 ? 'BI /W 8 /H 8 /BPC 1 /CS /G ID abc /Logo Do' : '', resources: '10 0 R' }), ['<< /Font << /F1 3 0 R >> /XObject << /Logo 11 0 R >> >>', image('LOGO')]);
    expect(await everythingIn(await engine.extractPdfPages(file, [0]))).toContain('LOGO');
  });
  it('does not change the source while splitting: each file gets its own links and fields', async () => {
    const [, group] = files.find(([name]) => name === 'form fields in one group')!;
    const [one, both] = await engine.splitPdf(group, { mode: 'ranges', ranges: ['1', '1-2'] });
    expect(await everythingIn(one.bytes)).not.toContain('SECRET2');
    expect((await everythingIn(both.bytes)).match(/\(SECRET2\)/g)).toHaveLength(2);
  });
});

// Text positions read by pdf.js directly: x and y from the bottom left corner, and the text direction in degrees.
async function positions(bytes: Uint8Array): Promise<Array<Array<{ text: string; x: number; y: number; angle: number }>>> {
  const doc = await pdfjs.getDocument({ data: bytes.slice(0), verbosity: 0 }).promise;
  const pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const { items } = await (await doc.getPage(n)).getTextContent();
    pages.push(
      items.flatMap((i) =>
        'str' in i && i.str.trim()
          ? [{ text: i.str, x: Math.round(i.transform[4] * 10) / 10, y: Math.round(i.transform[5] * 10) / 10, angle: Math.round((Math.atan2(i.transform[1], i.transform[0]) * 180) / Math.PI) }]
          : []
      )
    );
  }
  return pages;
}
async function onePage(setup: { media: [number, number, number, number]; crop?: [number, number, number, number]; rotate?: number; text?: [number, number]; userUnit?: number }): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([100, 100]);
  page.setMediaBox(...setup.media);
  if (setup.crop) page.setCropBox(...setup.crop);
  if (setup.rotate) page.setRotation(degrees(setup.rotate));
  if (setup.userUnit) page.node.set(PDFName.of('UserUnit'), doc.context.obj(setup.userUnit));
  if (setup.text) page.drawText('X', { x: setup.text[0], y: setup.text[1], size: 10, font });
  return doc.save();
}
async function withLink(): Promise<Uint8Array> {
  const doc = await PDFDocument.load(await onePage({ media: [0, 0, 100, 100], text: [10, 10] }));
  const link = doc.context.register(doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [0, 0, 10, 10] }));
  doc.getPage(0).node.set(PDFName.of('Annots'), doc.context.obj([link]));
  return doc.save();
}
const size = async (bytes: Uint8Array) => {
  const { width, height } = (await PDFDocument.load(bytes)).getPage(0).getSize();
  return [Math.round(width * 100) / 100, Math.round(height * 100) / 100];
};
const sides = (top: number, right: number, bottom: number, left: number) => ({ top, right, bottom, left });

/** The text that pdf.js draws on each page: without the text on hidden layers, with the pictures of comments and fields. */
async function shownText(bytes: Uint8Array): Promise<string[]> {
  const doc = await pdfjs.getDocument({ data: bytes.slice(0), verbosity: 0 }).promise;
  const layers = await doc.getOptionalContentConfig();
  const pages: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const { fnArray, argsArray } = await (await doc.getPage(n)).getOperatorList();
    const shown: boolean[] = [];
    const words: string[] = [];
    fnArray.forEach((fn, i) => {
      if (fn === pdfjs.OPS.beginMarkedContent) shown.push(true);
      if (fn === pdfjs.OPS.beginMarkedContentProps) shown.push(argsArray[i][0] !== 'OC' || layers.isVisible(argsArray[i][1]));
      if (fn === pdfjs.OPS.endMarkedContent) shown.pop();
      if (fn !== pdfjs.OPS.showText || shown.includes(false)) return;
      words.push((argsArray[i][0] as Array<{ unicode?: string }>).map((glyph) => glyph?.unicode ?? '').join(''));
    });
    pages.push(words.join(' '));
  }
  return pages;
}

describe('hidden layers', () => {
  // Page n shows "Page n", and "Draft n" on the layer "Brouillon n" (object 10 + n). Layer 3 is on page 2 too, through a list.
  const layered = (state: string, more = '') =>
    rawPdf([
      `<< /Type /Catalog /Pages 2 0 R /OCProperties << /OCGs [11 0 R 12 0 R 13 0 R] /D << ${state} >> >> ${more} >>`,
      '<< /Type /Pages /Count 2 /Kids [4 0 R 5 0 R] >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      ...[1, 2].map((n) => `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${100 + n} 300] /Contents ${5 + n} 0 R /Resources << /Font << /F1 3 0 R >> /Properties << /MC0 ${10 + n} 0 R /MC1 10 0 R >> >> >>`),
      ...[1, 2].map((n) => flate(`BT /F1 12 Tf 10 200 Td (Page ${n}) Tj ET /OC /MC0 BDC BT /F1 12 Tf 10 100 Td (Draft ${n}) Tj ET EMC ${n === 2 ? "/OC /MC1 BDC BT /F1 12 Tf 10 50 Td (Third) Tj ET EMC" : ""}`)),
      'null',
      'null',
      '<< /Type /OCMD /OCGs [13 0 R] >>',
      ...[1, 2, 3].map((n) => `<< /Type /OCG /Name (Brouillon ${n}) >>`)
    ]);
  const margins = { top: 0, right: 0, bottom: 0, left: 0 };

  it.each([
    ['/OFF [11 0 R 13 0 R]', ['Page 1', 'Page 2 Draft 2']],
    ['/BaseState /OFF /ON [13 0 R]', ['Page 1', 'Page 2 Third']],
    ['', ['Page 1 Draft 1', 'Page 2 Draft 2 Third']]
  ])('stay hidden with the state "%s"', async (state, expected) => {
    const file = layered(state);
    expect(await shownText(file)).toEqual(expected);
    expect(await shownText(await engine.mergePdfs([{ bytes: file }]))).toEqual(expected);
    expect(await shownText(await reverse(file))).toEqual([...expected].reverse());
    expect(await shownText(await engine.extractPdfPages(file, [0]))).toEqual([expected[0]]);
    expect(await shownText(await engine.deletePdfPages(file, [0]))).toEqual([expected[1]]);
    expect(await shownText((await engine.splitPdf(file, { mode: 'single' }))[1].bytes)).toEqual([expected[1]]);
    expect(await shownText(await engine.createNUpPdf(file, { nUp: 2 }))).toEqual([expected.join(' ')]);
    expect(await shownText(await engine.addPdfMargins(file, { ...margins, pageIndices: [0] }))).toEqual(expected);
    expect(await shownText(await engine.resizePdfPages(file, { preset: 'A4' }))).toEqual(expected);
  });
  it('keep their own state when files are merged', async () => {
    const hidden = layered('/OFF [11 0 R 12 0 R]');
    const shown = layered('/BaseState /OFF /ON [11 0 R]');
    expect(await shownText(await engine.mergePdfs([{ bytes: hidden }, { bytes: shown }, { bytes: await numbered(1) }]))).toEqual(['Page 1', 'Page 2 Third', 'Page 1 Draft 1', 'Page 2', 'Page 1']);
    expect(await shownText(await engine.interleavePdfs(shown, hidden))).toEqual(['Page 1 Draft 1', 'Page 1', 'Page 2', 'Page 2 Third']);
  });
  it('lists only the layers of the kept pages', async () => {
    const stored = await everythingIn(await engine.extractPdfPages(layered('/OFF [11 0 R] /Order [11 0 R [12 0 R 13 0 R]] /RBGroups [[11 0 R 12 0 R 13 0 R]]'), [1]));
    expect(stored).toContain('Brouillon 2');
    expect(stored).toContain('Brouillon 3');
    expect(stored).not.toContain('Brouillon 1');
  });
});

/** A page of 300 x 400 with the given annotations as objects 6, 7 and so on, all of them fields. The font is object 3. */
function formPdf(fields: string[], objects: string[], form = '', page = ''): Uint8Array {
  const refs = fields.map((_, i) => `${6 + i} 0 R`).join(' ');
  return rawPdf([
    `<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [${refs}] ${form} >> >>`,
    '<< /Type /Pages /Count 1 /Kids [4 0 R] >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Contents 5 0 R /Resources << /Font << /F1 3 0 R >> >> /Annots [${refs}] ${page} >>`,
    flate('BT /F1 12 Tf 20 350 Td (Nom) Tj ET'),
    ...fields.map((field) => `<< /Type /Annot /Subtype /Widget /F 4 ${field} >>`),
    ...objects
  ]);
}
/** The stored picture of a field, which writes the text at the given place. */
const picture = (text: string, box = '[0 0 180 20]', at = '2 5', dict = '/Resources << /Font << /Helv 3 0 R >> >>') =>
  stream(`BT /Helv 10 Tf ${at} Td (${text}) Tj ET`, `/Type /XObject /Subtype /Form /BBox ${box} ${dict}`);
const NAME_FIELD = '/FT /Tx /T (nom) /V (Dupont) /DA (/Helv 12 Tf 0 g) /Rect [20 300 200 320]';

describe('copying form fields', () => {
  const stale = '/NeedAppearances true /DA (/Helv 0 Tf 0 g) /DR << /Font << /Helv 3 0 R >> >>';
  it.each([
    ['an old value', '/AP << /N 7 0 R >>'],
    ['nothing', '']
  ])('shows the current value when the file says that its pictures are out of date, and the picture shows %s', async (_name, pictures) => {
    const file = formPdf([`${NAME_FIELD} ${pictures}`], [picture('Ancien')], stale);
    const operations: Array<(b: Uint8Array) => Promise<Uint8Array>> = [
      (b) => engine.mergePdfs([{ bytes: b }]),
      (b) => engine.extractPdfPages(b, [0]),
      async (b) => (await engine.splitPdf(b, { mode: 'single' }))[0].bytes,
      (b) => engine.interleavePdfs(b, b)
    ];
    for (const run of operations) for (const text of await shownText(await run(file))) expect(text).toBe('Nom Dupont');
  });
  it('shows the text of a choice, not its code', async () => {
    // ISO 32000-1, table 231: an option is a pair of the stored value and the text that is shown.
    const list = '/FT /Ch /Ff 131072 /T (ville) /V (75) /Opt [[(75) (Paris)] [(69) (Lyon)]] /DA (/Helv 12 Tf 0 g) /Rect [20 300 200 320] /AP << /N 7 0 R >>';
    const file = formPdf([list], [picture('Lyon')], stale);
    const merged = await engine.mergePdfs([{ bytes: file }]);
    expect(await shownText(merged)).toEqual(['Nom Paris']);
    expect((await PDFDocument.load(merged)).getPage(0).node.Annots()!.lookup(0, PDFDict).get(PDFName.of('V'))!.toString()).toBe('(75)');
    expect(await shownText((await engine.flattenPdfForms(file)).bytes)).toEqual(['Nom Paris']);
  });
  it('keeps the stored picture when the file does not say that it is out of date', async () => {
    const file = formPdf([`${NAME_FIELD} /AP << /N 7 0 R >>`], [picture('Dupont, Jean')]);
    expect(await shownText(await engine.mergePdfs([{ bytes: file }]))).toEqual(['Nom Dupont, Jean']);
  });
  it('refuses a value that it cannot draw, and says which field and what to do', async () => {
    const file = formPdf([`${NAME_FIELD.replace("(Dupont)", "<FEFF65E5672C>")} /AP << /N 7 0 R >>`], [picture('Ancien')], stale);
    await expect(engine.mergePdfs([{ bytes: file }])).rejects.toThrow(/"nom".*save/is);
  });
  it('does not write a password in clear', async () => {
    const file = formPdf([`${NAME_FIELD} /Ff 8192 /AP << /N 7 0 R >>`], [picture('***')], stale);
    expect(await shownText(await engine.mergePdfs([{ bytes: file }]))).toEqual(['Nom ***']);
  });
  it.each([
    ['no resource list', ''],
    ['an empty resource list', '/Resources << >>']
  ])('finds the font of a field picture with %s in the resources of the form', async (_name, dict) => {
    // ISO 32000-1, table 218: DR holds the resources of field pictures. The form is lost when a page is copied.
    const file = formPdf([`${NAME_FIELD} /AP << /N 7 0 R >>`], [picture('Dupont', '[0 0 180 20]', '2 5', dict), '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>'], '/DR << /Font << /Helv 8 0 R >> >>');
    for (const out of [await engine.mergePdfs([{ bytes: file }]), (await engine.flattenPdfForms(file)).bytes]) {
      expect(await shownText(out)).toEqual(['Nom Dupont']);
      expect(await everythingIn(out)).toContain('/Courier');
    }
    await expect(engine.mergePdfs([{ bytes: bytesOf(latin1(file).replace('/DR <<', '/XX <<')) }])).rejects.toThrow(/Font Helv is missing/);
  });
});

describe('cropPdfPages', () => {
  it('takes 10 mm off each side of A4', async () => {
    const out = await engine.cropPdfPages(await onePage({ media: [0, 0, 595.28, 841.89] }), { ...sides(10, 10, 10, 10), unit: 'mm' });
    const [width, height] = await size(out);
    expect([Math.round((width / 72) * 25.4), Math.round((height / 72) * 25.4)]).toEqual([190, 277]);
  });
  it.each([-1, NaN, Infinity])('refuses a margin of %s', async (value) => {
    await expect(engine.cropPdfPages(await numbered(1), sides(value, 0, 0, 0))).rejects.toThrow(/top/);
  });
  it('refuses to crop everything away', async () => {
    await expect(engine.cropPdfPages(await numbered(1), sides(0, 60, 0, 60))).rejects.toThrow(/leaves nothing/);
  });
  it('refuses a page that does not exist', async () => {
    await expect(engine.cropPdfPages(await numbered(1), { ...sides(1, 1, 1, 1), pageIndices: [1] })).rejects.toThrow(/has 1 page/);
  });
  it('accepts a page box given by its other two corners', async () => {
    // ISO 32000-1, 7.9.5: a rectangle is given by any pair of diagonally opposite corners.
    const file = secondPage(stream('0 g'), '', [], '/MediaBox [300 400 0 0]');
    const reversed = bytesOf(latin1(file).replace('/MediaBox [0 0 102 300] ', ''));
    const crop = async (margin: number) => (await PDFDocument.load(await engine.cropPdfPages(reversed, sides(margin, margin, margin, margin)))).getPage(1).getCropBox();
    expect(await crop(10)).toEqual({ x: 10, y: 10, width: 280, height: 380 });
    expect(await crop(0)).toEqual({ x: 0, y: 0, width: 300, height: 400 });
    const { width, height } = (await engine.loadReadablePdf(reversed)).getPage(1).getSize();
    expect([Math.abs(width), Math.abs(height)]).toEqual([300, 400]);
    expect((await PDFDocument.load(await engine.organizePdfPages(await engine.extractPdfPages(reversed, [1]), [{ sourceIndex: null }]))).getPage(0).getSize()).toEqual({ width: 300, height: 400 });
  });
  // Boxes worked out by hand for a 300 x 400 page: after a clockwise quarter turn, its left edge is on top.
  it.each([
    [0, { x: 40, y: 30, width: 240, height: 360 }],
    [90, { x: 10, y: 40, width: 260, height: 340 }],
    [180, { x: 20, y: 10, width: 240, height: 360 }],
    [270, { x: 30, y: 20, width: 260, height: 340 }],
    [-90, { x: 30, y: 20, width: 260, height: 340 }]
  ])('crops the edges the reader sees on a page turned by %s degrees', async (rotate, box) => {
    const out = await engine.cropPdfPages(await onePage({ media: [0, 0, 300, 400], rotate }), sides(10, 20, 30, 40));
    expect((await PDFDocument.load(out)).getPage(0).getCropBox()).toEqual(box);
  });
  it('starts from an existing crop, and can keep the full page box', async () => {
    const source = await onePage({ media: [0, 0, 300, 400], crop: [50, 50, 200, 200] });
    const page = (await PDFDocument.load(await engine.cropPdfPages(source, { ...sides(10, 10, 10, 10), syncMediaBox: false }))).getPage(0);
    expect(page.getCropBox()).toEqual({ x: 60, y: 60, width: 180, height: 180 });
    expect(page.getMediaBox()).toEqual({ x: 0, y: 0, width: 300, height: 400 });
  });
  it('measures in real points on a page with a user unit', async () => {
    const out = await engine.cropPdfPages(await onePage({ media: [0, 0, 100, 100], userUnit: 2 }), sides(0, 0, 0, 20));
    expect((await PDFDocument.load(out)).getPage(0).getCropBox()).toEqual({ x: 10, y: 0, width: 90, height: 100 });
  });
});

describe('unitToPoints', () => {
  it('refuses a value or unit it cannot convert', () => {
    expect(engine.unitToPoints(25.4, 'mm')).toBe(72);
    expect(() => engine.unitToPoints(NaN, 'mm')).toThrow(/number/);
    expect(() => engine.unitToPoints(1, 'cm' as 'mm')).toThrow(/pt, mm or in/);
  });
});

describe('pages redrawn on new sheets', () => {
  const layouts: Array<[string, (bytes: Uint8Array, dropAnnotations?: boolean) => Promise<Uint8Array>]> = [
    ['addPdfMargins', (b, dropAnnotations) => engine.addPdfMargins(b, { ...sides(0, 0, 0, 0), dropAnnotations })],
    ['resizePdfPages', (b, dropAnnotations) => engine.resizePdfPages(b, { preset: 'A4', dropAnnotations })],
    ['createNUpPdf', (b, dropAnnotations) => engine.createNUpPdf(b, { nUp: 2, dropAnnotations })],
    ['createBookletPdf', async (b, dropAnnotations) => (await engine.createBookletPdf(b, { dropAnnotations })).bytes]
  ];
  it.each(layouts)('%s accepts a page without content', async (_name, run) => {
    expect((await PDFDocument.load(await run(await onePage({ media: [0, 0, 100, 100] })))).getPageCount()).toBeGreaterThan(0);
  });
  it.each(layouts)('%s refuses to drop links, comments or form fields unless told to', async (_name, run) => {
    await expect(run(await withLink())).rejects.toThrow(/page 1 .*links, comments or form fields/i);
    expect((await positions(await run(await withLink(), true))).flat()).toHaveLength(1);
  });

  it('adds 1 inch on the left of a Letter page', async () => {
    const out = await engine.addPdfMargins(await onePage({ media: [0, 0, 612, 792], text: [10, 20] }), { ...sides(0, 0, 0, 1), unit: 'in' });
    expect(await size(out)).toEqual([684, 792]);
    expect(await positions(out)).toEqual([[{ text: 'X', x: 82, y: 20, angle: 0 }]]);
  });
  it('places a page whose box does not start at 0, and leaves out what its crop hides', async () => {
    const source = await onePage({ media: [100, 200, 300, 400], crop: [110, 210, 200, 300], text: [120, 230] });
    const out = await engine.addPdfMargins(source, sides(0, 0, 5, 7));
    expect(await size(out)).toEqual([207, 305]);
    expect(await positions(out)).toEqual([[{ text: 'X', x: 17, y: 25, angle: 0 }]]);
  });
  // A 300 x 400 page with text at (20, 30). By hand: turned 90 degrees clockwise, (u, v) becomes (v, 300 - u).
  it.each([
    [90, [410, 305], { x: 40, y: 285, angle: -90 }],
    [180, [310, 405], { x: 290, y: 375, angle: 180 }],
    [270, [410, 305], { x: 380, y: 25, angle: 90 }]
  ])('keeps a page turned by %s degrees turned', async (rotate, expectedSize, at) => {
    const out = await engine.addPdfMargins(await onePage({ media: [0, 0, 300, 400], rotate, text: [20, 30] }), sides(0, 0, 5, 10));
    expect(await size(out)).toEqual(expectedSize);
    const [[item]] = await positions(out);
    expect({ ...item, angle: Math.abs(item.angle) === 180 ? 180 : item.angle }).toEqual({ text: 'X', ...at });
  });
  it('gives a page with a user unit its real size', async () => {
    expect(await size(await engine.addPdfMargins(await onePage({ media: [0, 0, 100, 100], userUnit: 2 }), sides(0, 0, 0, 0)))).toEqual([200, 200]);
  });
  it('refuses bad margins, colours and pages', async () => {
    const one = await numbered(1);
    await expect(engine.addPdfMargins(one, sides(0, -1, 0, 0))).rejects.toThrow(/right/);
    await expect(engine.addPdfMargins(one, { ...sides(0, 0, 0, 0), backgroundHex: 'red' })).rejects.toThrow(/#RRGGBB/);
    await expect(engine.addPdfMargins(one, { ...sides(0, 0, 0, 0), backgroundHex: '#fff' })).rejects.toThrow(/#RRGGBB/);
    await expect(engine.addPdfMargins(one, { ...sides(0, 0, 0, 0), pageIndices: [3] })).rejects.toThrow(/has 1 page/);
  });

  it('resizes A4 to Letter, scaled evenly and centred', async () => {
    const out = await engine.resizePdfPages(await onePage({ media: [0, 0, 595.28, 841.89], text: [0.01, 0.01] }), { preset: 'Letter', orientation: 'portrait' });
    expect(await size(out)).toEqual([612, 792]);
    // 792 / 841.89 = 0.94074; (612 - 595.28 x 0.94074) / 2 = 26.0
    expect(await positions(out)).toEqual([[{ text: 'X', x: 26, y: 0, angle: 0 }]]);
  });
  it('treats a portrait page turned by 90 degrees as landscape', async () => {
    expect(await size(await engine.resizePdfPages(await onePage({ media: [0, 0, 300, 400], rotate: 90 }), { preset: 'Letter' }))).toEqual([792, 612]);
  });
  it.each([[35, 100], [100, 35], [undefined, 100], [100, undefined], [NaN, 100], [Infinity, 100]])('refuses the custom size %s x %s', async (customWidthPt, customHeightPt) => {
    await expect(engine.resizePdfPages(await numbered(1), { preset: 'Custom', customWidthPt, customHeightPt })).rejects.toThrow(/36/);
  });
  it('refuses an unknown size, orientation or fit', async () => {
    const one = await numbered(1);
    await expect(engine.resizePdfPages(one, { preset: 'B4' as 'A4' })).rejects.toThrow(/page size/i);
    await expect(engine.resizePdfPages(one, { preset: 'A4', orientation: 'wide' as 'auto' })).rejects.toThrow(/orientation/i);
    await expect(engine.resizePdfPages(one, { preset: 'A4', fit: 'fill' as 'cover' })).rejects.toThrow(/fit/i);
  });

  it('puts 4 pages on a portrait A4 sheet, left to right then down', async () => {
    const out = await engine.createNUpPdf(await numbered(5), { nUp: 4, sheetPreset: 'A4' });
    expect(await size(out)).toEqual([595.28, 841.89]);
    const [first, second] = await positions(out);
    const readingOrder = [...first].sort((a, b) => (Math.abs(a.y - b.y) > 20 ? b.y - a.y : a.x - b.x)).map((i) => i.text);
    expect(readingOrder).toEqual(['Page 1', 'Page 2', 'Page 3', 'Page 4']);
    expect(second.map((i) => i.text)).toEqual(['Page 5']);
  });
  it.each([3, 1, 16, 0])('refuses %s pages per sheet', async (nUp) => {
    await expect(engine.createNUpPdf(await numbered(1), { nUp: nUp as 4 })).rejects.toThrow(/2, 4, 6 or 9/);
  });
  it('refuses margins that are negative or leave no room', async () => {
    const one = await numbered(1);
    await expect(engine.createNUpPdf(one, { nUp: 4, marginPt: -1 })).rejects.toThrow(/margin/i);
    await expect(engine.createNUpPdf(one, { nUp: 4, gutterPt: -1 })).rejects.toThrow(/gutter/i);
    await expect(engine.createNUpPdf(one, { nUp: 4, marginPt: 290 })).rejects.toThrow(/no room/i);
    await expect(engine.createBookletPdf(one, { marginPt: -1 })).rejects.toThrow(/margin/i);
    await expect(engine.createBookletPdf(one, { marginPt: 305 })).rejects.toThrow(/no room/i);
  });

  it('orders an 8-page booklet 8|1, 2|7, 6|3, 4|5', async () => {
    const out = await engine.createBookletPdf(await numbered(8), { sheetPreset: 'A4' });
    expect(out.blankPagesAdded).toBe(0);
    const sheets = (await positions(out.bytes)).map((s) => [...s].sort((a, b) => a.x - b.x).map((i) => Number(i.text.slice(5))));
    expect(sheets).toEqual([[8, 1], [2, 7], [6, 3], [4, 5]]);
    expect(await size(out.bytes)).toEqual([841.89, 595.28]);
  });
  it('reports the blank pages added to a booklet', async () => {
    expect((await engine.createBookletPdf(await numbered(5), { sheetPreset: 'A4' })).blankPagesAdded).toBe(3);
    expect(() => engine.computeBookletImposition(0)).toThrow(/at least 1/);
    expect(() => engine.computeBookletImposition(2.5)).toThrow(/whole number/);
  });
});

describe('flattenPdfForms', () => {
  async function form(build: (form: ReturnType<PDFDocument['getForm']>, page: ReturnType<PDFDocument['addPage']>, doc: PDFDocument) => void): Promise<Uint8Array> {
    const doc = await PDFDocument.create();
    const page = doc.addPage([400, 400]);
    build(doc.getForm(), page, doc);
    return doc.save({ updateFieldAppearances: false });
  }
  const textField = (value: string, needAppearances = false) =>
    form((f, page, doc) => {
      const field = f.createTextField('person.name');
      field.addToPage(page, { x: 10, y: 10, width: 200, height: 20 });
      field.setText(value);
      if (needAppearances) doc.catalog.lookup(PDFName.of('AcroForm'), PDFDict).set(PDFName.of('NeedAppearances'), doc.context.obj(true));
    });

  it('flattens three fields, keeps the values visible and leaves no field behind', async () => {
    const out = await engine.flattenPdfForms(
      await form((f, page) => {
        ['Ada', 'Lovelace'].forEach((value, i) => {
          const field = f.createTextField(`t${i}`);
          field.setText(value);
          field.addToPage(page, { x: 10, y: 10 + 30 * i, width: 200, height: 20 });
        });
        f.createCheckBox('c').addToPage(page, { x: 10, y: 100, width: 20, height: 20 });
      })
    );
    expect(out.flattenedFieldCount).toBe(3);
    expect((await positions(out.bytes)).flat().map((i) => i.text).sort()).toEqual(['Ada', 'Lovelace']);
    const page = (await PDFDocument.load(out.bytes)).getPage(0);
    expect(page.node.Annots()?.size() ?? 0).toBe(0);
  });
  it('draws the current value when the file says its field pictures are out of date', async () => {
    expect((await positions((await engine.flattenPdfForms(await textField('Ada', true))).bytes)).flat().map((i) => i.text)).toEqual(['Ada']);
  });
  it('refuses a value it cannot draw, instead of losing it', async () => {
    await expect(engine.flattenPdfForms(await textField('日本', true))).rejects.toThrow(/cannot be flattened/i);
  });
  it('refuses a form it cannot flatten, instead of reporting no form', async () => {
    const signed = await form((f, page, doc) => {
      const ref = doc.context.register(doc.context.obj({ Type: 'Annot', Subtype: 'Widget', FT: 'Sig', V: {}, T: PDFString.of('S'), Rect: [10, 10, 100, 50], P: page.ref }));
      page.node.set(PDFName.of('Annots'), doc.context.obj([ref]));
      f.acroForm.addField(ref);
    });
    await expect(engine.flattenPdfForms(signed)).rejects.toThrow(/cannot be flattened.*"S"/i);
  });
  it('leaves out hidden and password values, says which, and stores them nowhere', async () => {
    const source = await form((f, page, doc) => {
      const add = (name: string, value: string, options = {}) => {
        const field = f.createTextField(name);
        field.setText(value);
        field.addToPage(page, { x: 10, y: 10 + 30 * f.getFields().length, width: 200, height: 20, ...options });
        return field;
      };
      add('a.shown', 'SHOWN');
      add('a.hidden', 'HIDDENVAL', { hidden: true });
      const setFlag = (field: ReturnType<typeof add>, flag: number) =>
        field.acroField.getWidgets()[0].dict.set(PDFName.of('F'), doc.context.obj(flag));
      // ISO 32000-1, table 165: bit 6 (32) is NoView, bit 3 (4) is Print.
      setFlag(add('noview', 'NOVIEWVAL'), 36);
      add('secret', 'hunter2').enablePassword();
    });
    expect(await everythingIn(source)).toMatch(/HIDDENVAL[\s\S]*hunter2|hunter2[\s\S]*HIDDENVAL/);
    const out = await engine.flattenPdfForms(source);
    expect((await positions(out.bytes)).flat().map((i) => i.text)).toEqual(['SHOWN']);
    expect(out.flattenedFieldCount).toBe(1);
    expect(out.fieldsLeftOut).toEqual([
      { name: 'a.hidden', reason: 'hidden', shownElsewhere: false },
      { name: 'noview', reason: 'hidden', shownElsewhere: false },
      { name: 'secret', reason: 'password', shownElsewhere: false }
    ]);
    const stored = await everythingIn(out.bytes);
    expect(stored).toContain('SHOWN');
    for (const value of ['HIDDENVAL', 'NOVIEWVAL', 'hunter2']) expect(stored).not.toContain(value);
    expect((await PDFDocument.load(out.bytes)).getPage(0).node.Annots()?.size() ?? 0).toBe(0);
  });
  it('draws a field in the place where it shows, and leaves out its hidden copy', async () => {
    const out = await engine.flattenPdfForms(
      await form((f, page) => {
        const field = f.createTextField('twice');
        field.setText('Ada');
        field.addToPage(page, { x: 10, y: 10, width: 200, height: 20 });
        field.addToPage(page, { x: 10, y: 200, width: 200, height: 20, hidden: true });
      })
    );
    const [texts] = await positions(out.bytes);
    expect(texts.map((i) => i.text)).toEqual(['Ada']);
    expect(texts[0].y).toBeLessThan(30);
    expect(out).toMatchObject({ flattenedFieldCount: 1, fieldsLeftOut: [{ name: 'twice', reason: 'hidden', shownElsewhere: true }] });
  });
  it('leaves out a hidden field that has no picture, and reads flags and passwords that a group passes on', async () => {
    const source = secondPage(stream('0 g'), '', [
      '<< /T (group) /FT /Tx /Ff 8192 /Kids [9 0 R] >>',
      '<< /T (pin) /Parent 8 0 R /V (4711) /Type /Annot /Subtype /Widget /Rect [0 0 50 9] >>',
      '<< /T (bare) /FT /Tx /V (BAREVAL) /Type /Annot /Subtype /Widget /F 2 /Rect [0 0 50 9] >>'
    ], '/Annots [9 0 R 10 0 R]');
    const withForm = bytesOf(latin1(source).replace('/Type /Catalog', '/Type /Catalog /AcroForm << /Fields [8 0 R 10 0 R] >>'));
    const out = await engine.flattenPdfForms(withForm);
    expect(out.fieldsLeftOut.map((f) => [f.name, f.reason])).toEqual([['group.pin', 'password'], ['bare', 'hidden']]);
    expect(await everythingIn(out.bytes)).not.toMatch(/4711|BAREVAL/);
  });
  const tickBox = (state: string) => formPdf([`/FT /Btn /T (accord) /Rect [20 260 35 275] /AP << /N << /Oui 7 0 R /Off 8 0 R >> >> ${state}`], [picture('TICK'), picture('EMPTY')]);
  // ISO 32000-1, 12.5.5: /AS names the picture that is shown.
  it.each([
    ['/AS /Oui', 'TICK'],
    ['/AS /Oui /V (Oui)', 'TICK'],
    ['/AS /Oui /V /Oui', 'TICK'],
    ['/AS /Off /V /Oui', 'EMPTY'],
    ['/AS /Off', 'EMPTY'],
    ['/V /Oui', 'TICK']
  ])('draws a tick box with %s as readers show it', async (state, expected) => {
    const out = await engine.flattenPdfForms(tickBox(state));
    expect(await shownText(out.bytes)).toEqual([`Nom ${expected}`]);
    expect(out).toMatchObject({ flattenedFieldCount: 1, fieldsLeftOut: [] });
  });
  it('draws the chosen radio button only', async () => {
    const kid = (name: string, state: string, x: number, n: number) => `<< /Type /Annot /Subtype /Widget /F 4 /Parent 6 0 R /AS /${state} /Rect [${x} 100 ${x + 20} 120] /AP << /N << /${name} ${n} 0 R >> >> >>`;
    const group = rawPdf([
      '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [6 0 R] >> >>',
      '<< /Type /Pages /Count 1 /Kids [4 0 R] >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Annots [7 0 R 8 0 R] >>',
      'null',
      '<< /FT /Btn /Ff 32768 /T (choix) /V /B /Kids [7 0 R 8 0 R] >>',
      kid('A', 'Off', 20, 9),
      kid('B', 'B', 60, 10),
      picture('A'),
      picture('B')
    ]);
    expect(await shownText((await engine.flattenPdfForms(group)).bytes)).toEqual(['B']);
  });
  it('refuses a tick box whose value and picture differ when the file says that its pictures are out of date', async () => {
    const file = bytesOf(latin1(tickBox('/AS /Off /V /Oui')).replace('/AcroForm <<', '/AcroForm << /NeedAppearances true'));
    await expect(engine.flattenPdfForms(file)).rejects.toThrow(/"accord"/);
    await expect(engine.mergePdfs([{ bytes: file }])).rejects.toThrow(/"accord"/);
  });

  /** One field with several boxes, in a file that says that its pictures are out of date. A box is [name of its picture, its state, page]; without a name it has no picture. */
  type Box = [name: string | null, state: string | null, page?: number];
  function boxes(field: string, list: Box[]): Uint8Array {
    const kids = list.map((_, i) => `${7 + 2 * i} 0 R`);
    const on = (page: number) => kids.filter((_, i) => (list[i][2] ?? 1) === page).join(' ');
    const page = (n: number) => `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Annots [${on(n)}] >>`;
    return rawPdf([
      '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [6 0 R] /NeedAppearances true >> >>',
      '<< /Type /Pages /Count 2 /Kids [4 0 R 5 0 R] >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      page(1),
      page(2),
      `<< /FT /Btn /T (choix) ${field} /Kids [${kids.join(' ')}] >>`,
      ...list.flatMap(([name, state], i) => [
        `<< /Type /Annot /Subtype /Widget /F 4 /Parent 6 0 R /Rect [20 ${300 - 40 * i} 80 ${320 - 40 * i}] ${state ? `/AS /${state}` : ''} ${name ? `/AP << /N << /${name} ${8 + 2 * i} 0 R /Off ${7 + 2 * list.length} 0 R >> >>` : ''} >>`,
        picture(name ?? 'unused')
      ]),
      stream('0 0 60 20 re S', '/Type /XObject /Subtype /Form /BBox [0 0 60 20]')
    ]);
  }
  // ISO 32000-1, 12.7.4.2.3 and 12.7.4.2.4: the value is the name of the picture of the box that is on. So a box with another name is off.
  // Flag 32768 makes radio buttons; with 33554432 as well, buttons with the same name go on and off together (table 226).
  it.each<[string, string, Box[], string[]]>([
    ['Oui of Oui and Non', '/V /Oui', [['Oui', 'Oui'], ['Non', 'Off']], ['Oui', '']],
    ['Oui as text', '/V (Oui)', [['Oui', 'Oui'], ['Non', 'Off']], ['Oui', '']],
    ['the second of three boxes', '/V /Mme', [['Mr', 'Off'], ['Mme', 'Mme'], ['Autre', 'Off']], ['Mme', '']],
    ['Oui on page 1, Non on page 2', '/V /Oui', [['Oui', 'Oui'], ['Non', 'Off', 2]], ['Oui', '']],
    ['Non on page 2, Oui on page 1', '/V /Non', [['Oui', 'Off'], ['Non', 'Non', 2]], ['', 'Non']],
    ['no box', '/V /Off', [['Oui', 'Off'], ['Non', 'Off']], ['', '']],
    ['one box twice', '/V /Oui', [['Oui', 'Oui'], ['Oui', 'Oui', 2]], ['Oui', 'Oui']],
    ['a state without a picture', '/V /Oui', [['Oui', 'Oui'], ['Non', 'Oui']], ['Oui', '']],
    ['a radio button', '/Ff 32768 /V /B', [['A', 'Off'], ['B', 'B']], ['B', '']],
    ['no radio button', '/Ff 32768 /V /Off', [['A', 'Off'], ['B', 'Off']], ['', '']],
    ['no box, with an empty value', '/V ()', [['Oui', 'Off']], ['', '']],
    // ISO 32000-1, 7.3.5: #E9 and #e9 are the same byte of a name.
    ['a name in two spellings', '/Ff 32768 /V /Mari#E9', [['Mari#E9', 'Mari#e9'], ['Seul', 'Off']], ['Mari#E9', '']]
  ])('keeps a group of boxes as it is shown when its pictures are said to be out of date: %s', async (_name, field, list, expected) => {
    const file = boxes(field, list);
    expect(await shownText(file)).toEqual(expected);
    expect(await shownText((await engine.flattenPdfForms(file)).bytes)).toEqual(expected);
    expect(await shownText(await engine.mergePdfs([{ bytes: file }]))).toEqual(expected);
    expect(await shownText(await reverse(file))).toEqual([...expected].reverse());
    for (const i of [0, 1]) expect(await shownText(await engine.extractPdfPages(file, [i]))).toEqual([expected[i]]);
  });
  it('keeps one radio button on when another one has the same name', async () => {
    const file = boxes('/Ff 32768 /V /A', [['A', 'A'], ['B', 'Off'], ['A', 'Off', 2]]);
    expect(await shownText((await engine.flattenPdfForms(file)).bytes)).toEqual(['A', '']);
    // pdf.js shows both buttons with the name of the value as on, also in the original. So the stored states are compared.
    const merged = await PDFDocument.load(await engine.mergePdfs([{ bytes: file }]));
    const states = merged.getPages().flatMap((page) => page.node.Annots()!.asArray().map((ref) => merged.context.lookup(ref, PDFDict).get(PDFName.of('AS'))!.toString()));
    expect(states).toEqual(['/A', '/Off', '/Off']);
  });
  it.each<[string, string, Box[]]>([
    ['the chosen box is empty', '/V /Oui', [['Oui', 'Off'], ['Non', 'Off']]],
    ['another box is ticked', '/V /Oui', [['Oui', 'Off'], ['Non', 'Non']]],
    ['another box is ticked too', '/V /Oui', [['Oui', 'Oui'], ['Non', 'Non']]],
    ['the value is Off and a box is ticked', '/V /Off', [['Oui', 'Off'], ['Non', 'Non']]],
    ['one of two boxes with the same name is empty', '/V /Oui', [['Oui', 'Oui'], ['Oui', 'Off']]],
    ['the only box has no picture', '/V /Oui', [[null, 'Off']]],
    ['another radio button is on', '/Ff 32768 /V /A', [['A', 'A'], ['B', 'B']]],
    ['no radio button is on', '/Ff 32768 /V /A', [['A', 'Off'], ['A', 'Off'], ['B', 'Off']]],
    ['radio buttons that go together differ', '/Ff 33587200 /V /A', [['A', 'A'], ['A', 'Off']]]
  ])('refuses a group of boxes whose value and pictures differ: %s', async (_name, field, list) => {
    const file = boxes(field, list);
    await expect(engine.flattenPdfForms(file)).rejects.toThrow(/"choix" has the value/);
    await expect(engine.mergePdfs([{ bytes: file }])).rejects.toThrow(/"choix" has the value/);
  });
  // The box without a picture makes the engine draw the group again, as crosses without text: the picture that a box shows is found by its size.
  it.each<[string, Box[], boolean[]]>([
    ['the other box says nothing', [['Non', null], [null, 'Oui']], [false, true]],
    ['the other box has a state that is not its own', [['Non', 'Oui'], [null, 'Oui']], [false, true]],
    ['the box without a picture is the other one', [['Oui', null], [null, null]], [true, false]],
    ['the box without a picture is off, and the other one says nothing', [['Oui', null], [null, 'Off']], [true, false]]
  ])('ticks only the box with the value when it has to draw a group: %s', async (_name, list, expected) => {
    const merged = await PDFDocument.load(await engine.mergePdfs([{ bytes: boxes('/V /Oui', list) }]));
    const annotations = merged.getPage(0).node.Annots()!;
    const ticked = list.map((_, i) => {
      const widget = annotations.lookup(i, PDFDict);
      const pictures = widget.lookup(PDFName.of('AP'), PDFDict).lookup(PDFName.of('N'), PDFDict);
      const state = widget.lookup(PDFName.of('AS'), PDFName);
      return state !== PDFName.of('Off') && pictures.has(state);
    });
    expect(ticked).toEqual(expected);
  });

  // Worked out by hand with ISO 32000-1, 12.5.5, algorithm 8.1: the picture box is moved and scaled onto [20 300 200 320].
  it.each([
    ['in page coordinates', '[20 300 200 320]', '22 305', '', { x: 22, y: 305, angle: 0 }],
    ['half as large', '[0 0 90 10]', '2 2', '', { x: 24, y: 304, angle: 0 }],
    ['at 0', '[0 0 180 20]', '2 5', '', { x: 22, y: 305, angle: 0 }],
    ['given by its other corners', '[180 20 0 0]', '2 5', '', { x: 22, y: 305, angle: 0 }],
    // The matrix turns the box [0 0 20 180] by 90 degrees to [-180 0 0 20]; (5, 2) becomes (-2, 5).
    ['turned by its matrix', '[0 0 20 180]', '5 2', '/Matrix [0 1 -1 0 0 0]', { x: 198, y: 305, angle: 90 }]
  ])('places a picture whose box is %s', async (_name, box, at, matrix, expected) => {
    const file = formPdf([`${NAME_FIELD} /AP << /N 7 0 R >>`], [picture('Dupont', box, at, `${matrix} /Resources << /Font << /Helv 3 0 R >> >>`)]);
    const [items] = await positions((await engine.flattenPdfForms(file)).bytes);
    expect(items.find((i) => i.text === 'Dupont')).toEqual({ text: 'Dupont', ...expected });
  });
  it('keeps a field on a hidden layer hidden', async () => {
    const file = formPdf([`${NAME_FIELD} /AP << /N 7 0 R >> /OC 8 0 R`], [picture('Dupont'), '<< /Type /OCG /Name (L) >>']);
    const layered = bytesOf(latin1(file).replace('/AcroForm', '/OCProperties << /OCGs [8 0 R] /D << /OFF [8 0 R] >> >> /AcroForm'));
    expect(await shownText((await engine.flattenPdfForms(layered)).bytes)).toEqual(['Nom']);
  });
  it('leaves out a signature field that is not signed, and says so', async () => {
    const file = formPdf([`${NAME_FIELD} /AP << /N 8 0 R >>`, '/FT /Sig /T (Signature1) /Rect [20 200 200 240]'], [picture('Dupont')]);
    const out = await engine.flattenPdfForms(file);
    expect(await shownText(out.bytes)).toEqual(['Nom Dupont']);
    expect(out.flattenedFieldCount).toBe(1);
    expect(out.fieldsLeftOut).toEqual([{ name: 'Signature1', reason: 'unsigned', shownElsewhere: false }]);
    expect(await everythingIn(out.bytes)).not.toContain('Signature1');
  });
  it('removes field values that other parts of the file still refer to', async () => {
    const file = formPdf([`${NAME_FIELD} /AP << /N 8 0 R >>`, '/FT /Tx /T (cache) /V (HIDDENVAL) /Rect [20 200 200 240] /F 2'], [picture('Dupont')], '/CO [6 0 R 7 0 R]');
    const tagged = bytesOf(latin1(file).replace('/AcroForm', '/StructTreeRoot << /K [<< /Type /OBJR /Obj 7 0 R >>] >> /AcroForm').replace('/F 4 /FT /Tx /T (cache)', '/FT /Tx /T (cache)'));
    const stored = await everythingIn((await engine.flattenPdfForms(tagged)).bytes);
    expect(stored).not.toMatch(/HIDDENVAL|\(nom\)/);
  });
  it('lists no field when every field is drawn', async () => {
    expect((await engine.flattenPdfForms(await textField('Ada', true))).fieldsLeftOut).toEqual([]);
  });
  it('refuses a file without form fields', async () => {
    await expect(engine.flattenPdfForms(await numbered(1))).rejects.toThrow(/no form fields/i);
  });
});

describe('a file opened by the caller', () => {
  /** Five pages, a title and a form field on page 1: what a copy has to leave out or keep. */
  async function withForm(): Promise<Uint8Array> {
    const doc = await PDFDocument.create();
    doc.setTitle('Report');
    const font = await doc.embedFont(StandardFonts.Helvetica);
    for (let n = 1; n <= 5; n++) doc.addPage([100 + n, 300]).drawText(`Page ${n}`, { x: 10, y: 200, size: 12, font });
    const field = doc.getForm().createTextField('name');
    field.setText('Ada');
    field.addToPage(doc.getPage(0), { x: 10, y: 100, width: 80, height: 20 });
    return doc.save();
  }
  const open = (bytes: Uint8Array) => engine.loadReadablePdf(bytes, { updateMetadata: false, pagesCheckedLater: true });
  const keep = { top: 5, right: 5, bottom: 5, left: 5, unit: 'pt' as const, dropAnnotations: true };

  // The clock stands still, so that the dates written in a new file are the same for both.
  const sameFile = async (make: (bytes: Uint8Array, source?: PDFDocument) => Promise<Uint8Array | { bytes: Uint8Array } | Uint8Array[]>) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-01-02T03:04:05Z'));
    try {
      const file = await withForm();
      const bytesOf = (result: Awaited<ReturnType<typeof make>>) => (result instanceof Uint8Array ? result : 'bytes' in result ? result.bytes : result[0]);
      const alone = bytesOf(await make(file));
      const shared = bytesOf(await make(file, await open(file)));
      expect(Buffer.from(shared).equals(Buffer.from(alone))).toBe(true);
      expect(alone.length).toBeGreaterThan(500);
    } finally {
      vi.useRealTimers();
    }
  };

  it('gives the same file from reorderPdfPages', () => sameFile((b, s) => engine.reorderPdfPages(b, [4, 0, 1, 2, 3], s)));
  it('gives the same file from organizePdfPages', () => sameFile((b, s) => engine.organizePdfPages(b, [{ sourceIndex: 2, rotateDelta: 90 }, { sourceIndex: null }, { sourceIndex: 0 }], s)));
  it('gives the same file from extractPdfPages', () => sameFile((b, s) => engine.extractPdfPages(b, [3, 1], s)));
  it('gives the same file from deletePdfPages', () => sameFile((b, s) => engine.deletePdfPages(b, [1, 2], s)));
  it('gives the same file from duplicatePdfPages', () => sameFile((b, s) => engine.duplicatePdfPages(b, { mode: 'repeat-doc', repeatCount: 2 }, s)));
  it('gives the same file from splitPdf', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-01-02T03:04:05Z'));
    try {
      const file = await withForm();
      const alone = await engine.splitPdf(file, { mode: 'every-n', everyN: 2 });
      const shared = await engine.splitPdf(file, { mode: 'every-n', everyN: 2 }, await open(file));
      expect(shared.map((part) => [part.name, Buffer.from(part.bytes).toString('base64')])).toEqual(alone.map((part) => [part.name, Buffer.from(part.bytes).toString('base64')]));
      expect(alone).toHaveLength(3);
    } finally {
      vi.useRealTimers();
    }
  });
  it('gives the same file from addPdfMargins', () => sameFile((b, s) => engine.addPdfMargins(b, { ...keep, pageIndices: [0, 2] }, s)));
  it('gives the same file from resizePdfPages', () => sameFile((b, s) => engine.resizePdfPages(b, { preset: 'A4', dropAnnotations: true }, s)));
  it('gives the same file from createNUpPdf', () => sameFile((b, s) => engine.createNUpPdf(b, { nUp: 4, dropAnnotations: true }, s)));
  it('gives the same file from createBookletPdf', () => sameFile((b, s) => engine.createBookletPdf(b, { dropAnnotations: true }, s)));
  it('gives the same file from mergePdfs and interleavePdfs', async () => {
    await sameFile((b, s) => engine.mergePdfs([{ bytes: b, pageRange: '2-4', source: s }, { bytes: b, source: s }]));
    await sameFile((b, s) => engine.interleavePdfs(b, b, { reverseB: true, sourceA: s, sourceB: s }));
  });
  it('leaves the page count, the title and the form of the opened file as they were', async () => {
    const file = await withForm();
    const source = await open(file);
    await engine.extractPdfPages(file, [0, 1], source);
    await engine.createNUpPdf(file, { nUp: 2, dropAnnotations: true }, source);
    expect(source.getPageCount()).toBe(5);
    expect(source.getTitle()).toBe('Report');
    expect(source.getForm().getFields().map((field) => field.getName())).toEqual(['name']);
  });
});
