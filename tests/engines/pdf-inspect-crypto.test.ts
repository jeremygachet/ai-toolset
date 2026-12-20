import { encryptPDF } from '@pdfsmaller/pdf-encrypt-lite';
import { PDFDocument, PDFName, StandardFonts, degrees } from 'pdf-lib';
import { execFile } from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { promisify } from 'node:util';
import zlib, { deflateSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import * as engine from '../../vendor/jellykit/engines/pdf-inspect-crypto';

const bytesOf = (text: string) => new Uint8Array(Buffer.from(text, 'latin1'));
async function numbered(count: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let n = 1; n <= count; n++) doc.addPage([595.28, 841.89]).drawText(`Page ${n}`, { x: 50, y: 700, size: 12, font });
  return doc.save();
}

/**
 * A hand-written PDF with exact offsets. objects[0] is object 1, the catalog;
 * object 2 is the page tree. `stream` builds a stream object.
 */
const stream = (data: string, dict = '') => `<< ${dict} /Length ${data.length} >>\nstream\n${data}\nendstream`;
function rawPdf(objects: string[], options: { version?: string; trailer?: string } = {}): Uint8Array {
  let body = `%PDF-${options.version ?? '1.4'}\n`;
  const offsets = objects.map((object, i) => {
    const at = body.length;
    body += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return at;
  });
  const table = offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('');
  const size = objects.length + 1;
  return bytesOf(
    `${body}xref\n0 ${size}\n0000000000 65535 f \n${table}trailer\n<< /Size ${size} /Root 1 0 R ${options.trailer ?? ''} >>\nstartxref\n${body.length}\n%%EOF\n`
  );
}
const HELVETICA = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
/** One page per content string. Object 3 is Helvetica as /F1; `extra` objects start at number 4. */
function contentPdf(contents: string[], extra: string[] = [], resources = '', catalog = ''): Uint8Array {
  const firstPage = 4 + extra.length;
  const kids = contents.map((_, i) => `${firstPage + 2 * i} 0 R`).join(' ');
  return rawPdf([
    `<< /Type /Catalog /Pages 2 0 R ${catalog} >>`,
    `<< /Type /Pages /Count ${contents.length} /Kids [${kids}] >>`,
    HELVETICA,
    ...extra,
    ...contents.flatMap((content, i) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents ${firstPage + 2 * i + 1} 0 R /Resources << /Font << /F1 3 0 R >> ${resources} >> >>`,
      stream(content)
    ])
  ]);
}

describe('encrypted, damaged and empty input', () => {
  const everyInspector: Array<[string, (bytes: Uint8Array) => Promise<unknown>]> = [
    ['inspectPdfDimensions', engine.inspectPdfDimensions],
    ['inspectPdfFonts', engine.inspectPdfFonts],
    ['inspectPdfColorSpaces', (b) => engine.inspectPdfColorSpaces(b)],
    ['analyzePdfSize', engine.analyzePdfSize],
    ['inspectPdfStructure', engine.inspectPdfStructure],
    ['inspectPdfMetadata', engine.inspectPdfMetadata],
    ['inspectPdfAttachments', engine.inspectPdfAttachments],
    ['inspectPdfOverview', (b) => engine.inspectPdfOverview(b)]
  ];
  it.each(everyInspector)('%s refuses an encrypted file', async (_name, run) => {
    await expect(run(await encryptPDF(await numbered(1), '', { ownerPassword: 'owner' }))).rejects.toThrow(/encrypted/i);
  });
  it.each([...everyInspector, ['inspectPdfVersion', engine.inspectPdfVersion] as const])('%s refuses empty input and input that is not a PDF', async (_name, run) => {
    await expect(run(new Uint8Array(0))).rejects.toThrow(/empty/i);
    await expect(run(bytesOf('hello world'))).rejects.toThrow(/damaged|not a PDF/i);
  });
});

describe('inspectPdfVersion', () => {
  const page = ['<< /Type /Pages /Count 1 /Kids [3 0 R] >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] >>'];
  const versioned = (version: string, catalog = '') => rawPdf([`<< /Type /Catalog /Pages 2 0 R ${catalog} >>`, ...page], { version });

  it('reads a plain 1.4 file', async () => {
    expect(await engine.inspectPdfVersion(versioned('1.4'))).toMatchObject({
      headerVersion: '1.4', catalogVersion: null, effectiveVersion: '1.4', isEncrypted: false, hasXrefStream: false, hasEofMarker: true
    });
  });
  it.each([['1.7', '1.4', '1.7'], ['1.4', '1.7', '1.7'], ['1.7', '2.0', '2.0']])('uses the later of header %s and catalogue %s', async (header, catalog, expected) => {
    expect((await engine.inspectPdfVersion(versioned(header, `/Version /${catalog}`))).effectiveVersion).toBe(expected);
  });
  it('refuses a truncated file instead of calling it unencrypted', async () => {
    const whole = await numbered(3);
    await expect(engine.inspectPdfVersion(whole.slice(0, whole.length / 2))).rejects.toThrow(/damaged/i);
  });
  it('reports encryption, readable or not', async () => {
    expect((await engine.inspectPdfVersion(await encryptPDF(await numbered(1), 'secret', {}))).isEncrypted).toBe(true);
    const unreadable = bytesOf(
      '%PDF-1.5\n1 0 obj\n<< /Type /ObjStm /N 2 /First 10 /Filter /FlateDecode /Length 8 >>\nstream\n\x9c\x01\xff\x7f\x33\xee\x81\x02\nendstream\nendobj\n' +
        '9 0 obj\n<< /Type /XRef /Size 10 /W [1 2 1] /Root 2 0 R /Encrypt 8 0 R /Length 0 >>\nstream\n\nendstream\nendobj\nstartxref\n128\n%%EOF'
    );
    expect(await engine.inspectPdfVersion(unreadable)).toMatchObject({ isEncrypted: true, headerVersion: '1.5', effectiveVersion: 'Unknown' });
  });
  it('finds a cross-reference stream longer than the last 2,048 bytes', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([100, 100]);
    const saved = Buffer.from(await doc.save({ useObjectStreams: true })).toString('latin1');
    expect((await engine.inspectPdfVersion(bytesOf(saved))).hasXrefStream).toBe(true);
    const far = saved.replace(/startxref\n\d+\n%%EOF\s*$/, (end) => `%${' '.repeat(3000)}\n${end}`);
    expect((await engine.inspectPdfVersion(bytesOf(far))).hasXrefStream).toBe(true);
  });
  it('says unknown when the cross-reference pointer leads nowhere', async () => {
    const text = Buffer.from(versioned('1.4')).toString('latin1').replace(/startxref\n\d+/, 'startxref\n5');
    expect((await engine.inspectPdfVersion(bytesOf(text))).hasXrefStream).toBeNull();
  });
});

describe('inspectPdfDimensions', () => {
  const sheet = async (change: (page: ReturnType<PDFDocument['addPage']>, doc: PDFDocument) => void) => {
    const doc = await PDFDocument.create();
    change(doc.addPage([595.28, 841.89]), doc);
    return (await engine.inspectPdfDimensions(await doc.save()))[0];
  };
  it('measures A4', async () => {
    expect(await sheet(() => {})).toMatchObject({ widthPt: 595.28, heightPt: 841.89, widthMm: 210, heightMm: 297, paperFormat: 'A4', orientation: 'Portrait', rotation: 0 });
  });
  it.each([[-90, 270], [450, 90], [90, 90]])('treats rotation %s as a quarter turn', async (angle, rotation) => {
    expect(await sheet((p) => p.setRotation(degrees(angle)))).toMatchObject({ widthPt: 841.89, heightPt: 595.28, orientation: 'Landscape', rotation });
  });
  it('returns both the full page and the visible part of a cropped page', async () => {
    const item = await sheet((p) => p.setCropBox(0, 0, 360, 72));
    expect(item).toMatchObject({ widthPt: 595.28, heightPt: 841.89, paperFormat: 'A4' });
    expect(item.visible).toEqual({ widthPt: 360, heightPt: 72, widthMm: 127, heightMm: 25.4, widthIn: 5, heightIn: 1, orientation: 'Landscape', paperFormat: 'Custom' });
  });
  it('applies the user unit of very large pages', async () => {
    const item = await sheet((p, doc) => { p.setMediaBox(0, 0, 720, 720); p.node.set(PDFName.of('UserUnit'), doc.context.obj(10)); });
    expect(item).toMatchObject({ widthPt: 7200, widthIn: 100 });
  });
  const boxed = (box: string) => rawPdf(['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Count 1 /Kids [3 0 R] >>', `<< /Type /Page /Parent 2 0 R ${box} >>`]);
  it('reads the file once for the full report and gives the same answers as each inspector alone', async () => {
    // Boxes given by opposite corners are put right while the sizes are read: that must not show in the parts read after.
    const file = boxed('/MediaBox [595 842 0 0] /CropBox [500 700 10 10]');
    const load = vi.spyOn(PDFDocument, 'load');
    const report = await engine.inspectPdfOverview(file, 'a.pdf');
    expect(load).toHaveBeenCalledTimes(1);
    load.mockRestore();
    expect(report).toEqual({
      fileName: 'a.pdf',
      version: await engine.inspectPdfVersion(file),
      dimensions: await engine.inspectPdfDimensions(file),
      metadata: await engine.inspectPdfMetadata(file),
      fonts: await engine.inspectPdfFonts(file),
      colorSpaces: await engine.inspectPdfColorSpaces(file),
      sizeAnalysis: await engine.analyzePdfSize(file),
      structure: await engine.inspectPdfStructure(file),
      attachments: await engine.inspectPdfAttachments(file),
      warnings: []
    });
  });
  it('reads a page box given by any two opposite corners', async () => {
    const [page] = await engine.inspectPdfDimensions(boxed('/MediaBox [595 842 0 0] /CropBox [500 700 10 10]'));
    expect(page).toMatchObject({ widthPt: 595, heightPt: 842, paperFormat: 'A4', orientation: 'Portrait', visible: { widthPt: 490, heightPt: 690 } });
    expect((await engine.inspectPdfStructure(boxed('/MediaBox [595 842 0 0]'))).tree.children?.[0].children?.[0].detail).toMatch(/^595\u00d7842 pt/);
  });
  it('names the page that has no size', async () => {
    await expect(engine.inspectPdfDimensions(boxed(''))).rejects.toThrow(/page 1 .*size/i);
    await expect(engine.inspectPdfStructure(boxed(''))).rejects.toThrow(/page 1 .*size/i);
  });
  it('does not turn a page by an angle that is not a quarter turn', async () => {
    expect((await engine.inspectPdfDimensions(boxed('/MediaBox [0 0 595 842] /Rotate 45')))[0]).toMatchObject({ widthPt: 595, heightPt: 842, rotation: 45 });
  });
});

describe('text extraction', () => {
  const text = async (content: string) => (await engine.extractPdfPagesText(contentPdf([content])))[0].text;

  it('counts The quick brown fox jumps as 5 words, 25 characters, 21 without spaces', async () => {
    const report = await engine.inspectPdfWords(contentPdf(['BT /F1 12 Tf 50 700 Td (The quick brown fox jumps) Tj ET']));
    expect(report).toMatchObject({ totalWords: 5, totalCharacters: 25, totalCharactersNoSpaces: 21, pageCount: 1 });
  });
  // Helvetica widths per 1000: V 667, i 222, t 278, a 556. "Vita" at 12 pt is 20.7 pt wide.
  it('does not cut a word that is drawn in two pieces', async () => {
    expect(await text('BT /F1 12 Tf 50 700 Td (Vita) Tj ET BT /F1 12 Tf 70.7 702.5 Td (min) Tj ET')).toBe('Vitamin');
    expect(await text('BT /F1 12 Tf 50 700 Td (Vita) Tj /F1 11 Tf (min) Tj ET')).toBe('Vitamin');
  });
  it('separates words that only their position separates', async () => {
    expect(await text('BT /F1 12 Tf 50 700 Td (left) Tj ET BT /F1 12 Tf 300 700 Td (right) Tj ET')).toBe('left right');
    expect(await text('BT /F1 12 Tf 300 700 Td (right) Tj ET BT /F1 12 Tf 50 700 Td (left) Tj ET')).toBe('right left');
    expect(await text('BT /F1 12 Tf 50 700 Td (one) Tj 0 -14 Td (two) Tj ET')).toBe('one\ntwo');
  });
  it('keeps accents, compatibility characters and emoji as the file maps them', async () => {
    // A font whose ToUnicode map sends A, B, C, D to the micro sign, e + combining acute, an emoji and the fi ligature.
    const cmap = '/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /T def /CMapType 2 def 1 begincodespacerange <00> <FF> endcodespacerange 4 beginbfchar <41> <00B5> <42> <00650301> <43> <D83DDE00> <44> <FB01> endbfchar endcmap end end';
    const file = contentPdf(['BT /F2 12 Tf 50 700 Td (ABCD) Tj ET'], ['<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /ToUnicode 5 0 R >>', stream(cmap)]);
    const withFont = bytesOf(Buffer.from(file).toString('latin1').replace('/F1 3 0 R >>', '/F2 4 0 R >>'));
    const [page] = await engine.extractPdfPagesText(withFont);
    expect(page.text).toBe('\u00b5e\u0301\u{1f600}\ufb01');
    expect(page.characters).toBe(4);
  });
  it('joins a Hebrew word drawn in two pieces, and separates two Hebrew words', async () => {
    // A to D stand for alef, bet, gimel, dalet. Right to left, "BA" is drawn first and "DC" (17.3 pt wide) on its left.
    const cmap = '/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /T def /CMapType 2 def 1 begincodespacerange <00> <FF> endcodespacerange 4 beginbfchar <41> <05D0> <42> <05D1> <43> <05D2> <44> <05D3> endbfchar endcmap end end';
    const hebrew = async (x: number) => {
      const file = contentPdf([`BT /F2 12 Tf 100 700 Td (BA) Tj ET BT /F2 12 Tf ${x} 700 Td (DC) Tj ET`], ['<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /ToUnicode 5 0 R >>', stream(cmap)]);
      return (await engine.extractPdfPagesText(bytesOf(Buffer.from(file).toString('latin1').replace('/F1 3 0 R >>', '/F2 4 0 R >>'))))[0].text;
    };
    expect(await hebrew(82.67)).toBe('\u05d0\u05d1\u05d2\u05d3');
    expect(await hebrew(79)).toBe('\u05d0\u05d1 \u05d2\u05d3');
  });
  it('reads Japanese text that needs a character map from the local folder', async () => {
    // Python: '\u65e5\u672c'.encode('shift_jis').hex() is 93fa967b
    const file = contentPdf(['BT /F2 12 Tf 50 700 Td <93FA967B> Tj ET'], [
      '<< /Type /Font /Subtype /Type0 /BaseFont /Ryumin-Light /Encoding /90ms-RKSJ-H /DescendantFonts [5 0 R] >>',
      '<< /Type /Font /Subtype /CIDFontType0 /BaseFont /Ryumin-Light /CIDSystemInfo << /Registry (Adobe) /Ordering (Japan1) /Supplement 2 >> /FontDescriptor 6 0 R /DW 1000 >>',
      '<< /Type /FontDescriptor /FontName /Ryumin-Light /Flags 4 /FontBBox [0 -200 1000 900] /ItalicAngle 0 /Ascent 800 /Descent -200 /CapHeight 700 /StemV 80 >>'
    ]);
    const withFont = bytesOf(Buffer.from(file).toString('latin1').replace('/F1 3 0 R >>', '/F2 4 0 R >>'));
    expect((await engine.extractPdfPagesText(withFont))[0].text).toBe('\u65e5\u672c');
  });

  it('reads only the requested pages and gives the total', async () => {
    const pages = await engine.extractPdfPagesText(await numbered(5), undefined, { pages: '2' });
    expect(pages.map((p) => [p.pageNumber, p.text, p.pageCount])).toEqual([[2, 'Page 2', 5]]);
    expect(await engine.extractPdfPagesText(await numbered(3))).toHaveLength(3);
    await expect(engine.extractPdfPagesText(await numbered(5), undefined, { pages: '4-9' })).rejects.toThrow(/has 5 pages/);
  });
  it('names the pages without text', async () => {
    const report = await engine.inspectPdfWords(contentPdf(['BT /F1 12 Tf 50 700 Td (Text) Tj ET', '0 0 10 10 re f']));
    expect(report.pagesWithoutText).toEqual([2]);
  });
  it('refuses a file that needs a password, without asking for it', async () => {
    const file = await encryptPDF(await numbered(1), 'secret', {});
    const error = await engine.inspectPdfWords(file).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(engine.PdfPasswordError);
    expect((error as Error).message).toMatch(/unprotected copy/);
    expect((error as Error).message).not.toMatch(/enter the password/i);
  });
  it('refuses a page whose content is damaged, instead of calling it empty', async () => {
    const file = contentPdf(['BT /F1 12 Tf 50 700 Td (Text) Tj ET']);
    const damaged = bytesOf(Buffer.from(file).toString('latin1').replace('<<  /Length', '<< /Filter /FlateDecode /Length'));
    await expect(engine.extractPdfPagesText(damaged)).rejects.toThrow(/page 1 .*damaged/i);
    await expect(engine.extractPdfPagesText(new Uint8Array(0))).rejects.toThrow(/empty/i);
  });
  it('refuses a page whose content is missing', async () => {
    const file = Buffer.from(contentPdf(['BT /F1 12 Tf 50 700 Td (Text) Tj ET'])).toString('latin1').replace('/Contents 5 0 R', '/Contents 9 0 R');
    await expect(engine.extractPdfPagesText(bytesOf(file))).rejects.toThrow(/damaged/i);
  });
});

describe('text of damaged pages', () => {
  const lines = Array.from({ length: 60 }, (_, i) => `BT /F1 10 Tf 20 ${780 - 12 * i} Td (Line ${i} amount ${i * 99}.00 EUR) Tj ET`).join('\n');
  const packed = deflateSync(Buffer.from(lines));
  /** Page 1 is intact; the content of page 2 is the given packed data. */
  const withPage2 = (data: Uint8Array) => {
    const marker = 'X'.repeat(data.length);
    const text = Buffer.from(contentPdf(['BT /F1 12 Tf 50 700 Td (Intact) Tj ET', marker])).toString('latin1');
    return bytesOf(text.replace(stream(marker), () => stream(Buffer.from(data).toString('latin1'), '/Filter /FlateDecode')));
  };
  const changed = (at: number) => {
    const copy = Buffer.from(packed);
    copy[at] ^= 0x15;
    return copy;
  };
  // Both pages get the same resources; the first mention of /F2, on page 1, is blanked out.
  const twoFonts = bytesOf(Buffer.from(contentPdf(
    ['BT /F1 12 Tf 50 700 Td (Intact) Tj ET', 'BT /F1 12 Tf 50 700 Td (Total due:) Tj /F2 12 Tf 0 -20 Td (5000 EUR) Tj ET'],
    ['<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>'],
    '/Font << /F1 3 0 R /F2 4 0 R >>'
  )).toString('latin1').replace('/F2 4 0 R', '         '));
  // The object of the second font is taken out; its number stays free.
  const withoutFont = bytesOf(Buffer.from(twoFonts).toString('latin1').replace(/4 0 obj[\s\S]*?endobj/, (object) => '%'.padEnd(object.length, ' ')));

  it('reads the intact files', async () => {
    const [, second] = await engine.extractPdfPagesText(withPage2(packed));
    expect(second.text.split('\n')).toHaveLength(60);
    expect(second.text).toContain('Line 11 amount 1089.00 EUR');
    expect(second.integrityChecked).toBe(true);
    expect((await engine.extractPdfPagesText(twoFonts))[1].text).toBe('Total due:\n5000 EUR');
  });
  it('never returns the text of a page in which any single byte was changed', async () => {
    const accepted: number[] = [];
    for (let at = 0; at < packed.length; at++) {
      await engine.extractPdfPagesText(withPage2(changed(at))).then(
        () => accepted.push(at),
        (error: Error) => expect(error.message).toMatch(/page 2 .*damaged/i)
      );
    }
    expect(accepted).toEqual([]);
  }, 60_000);
  it('never returns the text of a page that uses a missing font', async () => {
    for (const run of [engine.extractPdfPagesText, engine.inspectPdfWords, engine.inspectPdfFonts, (b: Uint8Array) => engine.comparePdfText(b, twoFonts)]) {
      await expect(run(withoutFont)).rejects.toThrow(/page 2 .*damaged.*missing/i);
    }
  });
  it('reports the damaged page and returns the others when the caller asks', async () => {
    for (const file of [withoutFont, withPage2(changed(179)), withPage2(packed.subarray(0, 100))]) {
      const reported: Array<[number, string]> = [];
      const options = { onUnreadablePage: (page: number, message: string) => void reported.push([page, message]) };
      const pages = await engine.extractPdfPagesText(file, undefined, options);
      expect(pages.map((p) => [p.pageNumber, p.text, p.pageCount])).toEqual([[1, 'Intact', 2]]);
      expect(reported).toEqual([[2, expect.stringMatching(/page 2 .*damaged/i)]]);
      expect(await engine.inspectPdfWords(file, options)).toMatchObject({ pageCount: 2, totalWords: 1, unreadablePages: [2], pagesWithoutText: [] });
    }
    const pages: number[] = [];
    expect((await engine.inspectPdfFonts(withoutFont, { onUnreadablePage: (page) => pages.push(page) })).map((f) => [f.name, f.pages])).toEqual([['Helvetica', [1]]]);
    expect(pages).toEqual([2]);
  });
  it('reads page 1 alone, whatever the state of page 2', async () => {
    const text = Buffer.from(twoFonts).toString('latin1');
    for (const file of [withoutFont, withPage2(changed(179)), bytesOf(text.replace('/Contents 8 0 R', '/Contents 9 0 R'))]) {
      expect((await engine.extractPdfPagesText(file, undefined, { pages: '1' })).map((p) => p.text)).toEqual(['Intact']);
    }
  });
  it('says that an encrypted file could not be checked', async () => {
    const [page] = await engine.extractPdfPagesText(await encryptPDF(await numbered(1), '', { ownerPassword: 'owner' }));
    expect(page).toMatchObject({ text: 'Page 1', integrityChecked: false });
    expect((await engine.inspectPdfWords(await encryptPDF(await numbered(1), '', { ownerPassword: 'owner' }))).integrityChecked).toBe(false);
  });
  it('refuses a file whose page count leaves pages out', async () => {
    const file = bytesOf(Buffer.from(twoFonts).toString('latin1').replace('/Count 2', '/Count 1'));
    await expect(engine.extractPdfPagesText(file)).rejects.toThrow(/damaged.*1 page.*2/i);
  });
  it('gives no colour spaces of a damaged page', async () => {
    const colours = deflateSync(Buffer.from('1 0 0 rg 0 0 9 9 re f '.repeat(20)));
    for (let at = 0; at < colours.length; at++) {
      const copy = Buffer.from(colours);
      copy[at] ^= 0x15;
      await expect(engine.inspectPdfColorSpaces(withPage2(copy))).rejects.toThrow(/page 2 .*damaged/i);
    }
    const missing = contentPdf(['/C0 cs', '0 g'], [], '/ColorSpace << /C0 99 0 R >>');
    await expect(engine.inspectPdfColorSpaces(missing)).rejects.toThrow(/page 1 .*damaged.*missing/i);
    const image = contentPdf(['/Im0 Do'], [], '/XObject << /Im0 99 0 R >>');
    await expect(engine.inspectPdfColorSpaces(image)).rejects.toThrow(/page 1 .*damaged.*missing/i);
  });
  it('refuses a damaged or missing attachment instead of returning other bytes', async () => {
    const attached = (file: string) =>
      contentPdf([''], ['<< /Names [(a.txt) 5 0 R] >>', '<< /Type /Filespec /F (a.txt) /EF << /F 6 0 R >> >>', file], '', '/Names << /EmbeddedFiles 4 0 R >>');
    const wrap = (data: Uint8Array) => stream(Buffer.from(data).toString('latin1'), '/Type /EmbeddedFile /Filter /FlateDecode');
    expect(Buffer.from((await engine.inspectPdfAttachments(attached(wrap(packed))))[0].bytes).toString()).toBe(lines);
    await expect(engine.inspectPdfAttachments(attached(wrap(changed(179))))).rejects.toThrow(/a\.txt.*damaged/i);
    const gone = bytesOf(Buffer.from(attached(wrap(packed))).toString('latin1').replace('/F 6 0 R', '/F 99 0 R'));
    await expect(engine.inspectPdfAttachments(gone)).rejects.toThrow(/a\.txt.*damaged/i);
  });
});

describe('data that line-break rules or pictures make look damaged', () => {
  /** One page (object 4) whose content (object 5) gives its length in object 6, as many writers do. */
  const indirect = (data: string, dict = '', lineBreak = '\n', length = data.length) => rawPdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [4 0 R] >>',
    HELVETICA,
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 5 0 R /Resources << /Font << /F1 3 0 R >> >> >>',
    `<< ${dict} /Length 6 0 R >>\nstream\n${data}${lineBreak}endstream`,
    String(length)
  ]);
  const draw = (words: string) => `BT /F1 12 Tf 50 700 Td (${words}) Tj ET`;
  const readAll = async (file: Uint8Array) => (await engine.extractPdfPagesText(file))[0].text;

  it('reads packed data whose last byte is a line-break character', async () => {
    for (const last of [0x0d, 0x0a]) {
      // The last byte comes from the sum of the characters, so these words reach every value.
      const words = Array.from({ length: 2000 }, (_, n) => `Facture ${(n * 7919).toString(36)}`)
        .find((text) => deflateSync(Buffer.from(draw(text))).at(-1) === last)!;
      const data = deflateSync(Buffer.from(draw(words))).toString('latin1');
      for (const lineBreak of ['\n', '\r\n', '\r', '']) {
        const file = indirect(data, '/Filter /FlateDecode', lineBreak);
        expect(await readAll(file)).toBe(words);
        expect(await engine.inspectPdfColorSpaces(file)).toEqual([]);
      }
      // The same file with two bytes really gone.
      await expect(readAll(indirect(data.slice(0, -2), '/Filter /FlateDecode', '\n', data.length))).rejects.toThrow(/page 1 .*damaged/i);
    }
  });
  it('reads plain data that ends with a line break, or has none before endstream', async () => {
    for (const data of [draw('Total') + '\r', draw('Total') + '\n', draw('Total') + '\r\n']) {
      for (const lineBreak of ['\n', '']) expect(await readAll(indirect(data, '', lineBreak))).toBe('Total');
    }
  });
  it('returns every byte of an attachment that ends with a line break', async () => {
    for (const data of ['a;b\r\n', 'a;b\n', 'a;b\r']) {
      const file = rawPdf([
        '<< /Type /Catalog /Pages 2 0 R /Names << /EmbeddedFiles << /Names [(a.csv) 4 0 R] >> >> >>',
        '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] >>',
        '<< /Type /Filespec /F (a.csv) /EF << /F 5 0 R >> >>',
        `<< /Type /EmbeddedFile /Length 6 0 R >>\nstream\n${data}\nendstream`,
        String(data.length)
      ]);
      expect(Buffer.from((await engine.inspectPdfAttachments(file))[0].bytes).toString('latin1')).toBe(data);
    }
  });
  it('reads a blank page whose packed content has the length 0', async () => {
    const blank = bytesOf(Buffer.from(contentPdf([''])).toString('latin1').replace('<<  /Length', '<< /Filter /FlateDecode /Length'));
    expect(await engine.inspectPdfWords(blank)).toMatchObject({ totalWords: 0, pagesWithoutText: [1] });
    expect(await engine.inspectPdfColorSpaces(blank)).toEqual([]);
  });
  it('reads the text beside a damaged picture, but not without a form that may hold text', async () => {
    const picture = stream('\xff\xd8\xff\xda\x00\x02abc', '/Type /XObject /Subtype /Image /Width 1 /Height 1 /BitsPerComponent 8 /ColorSpace /DeviceGray /Filter /DCTDecode');
    const scan = contentPdf([draw('Texte du scan') + ' /Im0 Do'], [picture], '/XObject << /Im0 4 0 R >>');
    expect(await readAll(scan)).toBe('Texte du scan');
    const noted = Buffer.from(contentPdf([draw('Texte')], ['<< /Type /Annot /Subtype /Text /Rect [0 0 9 9] /AP << /N 99 0 R >> >>'])).toString('latin1');
    expect(await readAll(bytesOf(noted.replace('/Parent 2 0 R', '/Parent 2 0 R /Annots [4 0 R]')))).toBe('Texte');
    const gone = contentPdf([draw('Texte') + ' /Fm0 Do'], [], '/XObject << /Fm0 99 0 R >>');
    await expect(readAll(gone)).rejects.toThrow(/page 1 .*damaged.*missing/i);
    const form = stream('BT /F9 12 Tf (5000) Tj ET', '/Type /XObject /Subtype /Form /BBox [0 0 10 10] /Resources << /Font << /F9 99 0 R >> >>');
    await expect(readAll(contentPdf([draw('Total') + ' /Fm0 Do'], [form], '/XObject << /Fm0 4 0 R >>'))).rejects.toThrow(/page 1 .*damaged.*missing/i);
  });
  it('notices a missing font after an inline image that EI follows directly', async () => {
    const image = 'q BI /W 1 /H 1 /BPC 8 /CS /RGB ID \x10\x20\x30EI Q ';
    expect(await readAll(contentPdf([image + draw('Apres image')]))).toBe('Apres image');
    await expect(readAll(contentPdf([image + 'BT /F9 12 Tf 50 700 Td (Total) Tj ET']))).rejects.toThrow(/page 1 .*damaged.*missing/i);
  });
});

describe('right-to-left text stored from left to right', () => {
  // Letters of the Arabic word for "hello" in reading order: meem, reh, hah, beh, alef; the file draws the last one first.
  const cmap = '/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /T def /CMapType 2 def 1 begincodespacerange <00> <FF> endcodespacerange 6 beginbfchar <41> <0645> <42> <0631> <43> <062D> <44> <0628> <45> <0627> <46> <FEE3> endbfchar endcmap end end';
  const font = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding /ToUnicode 5 0 R >>';
  /** Each piece is drawn on its own, from left to right. Pieces in lower case use plain Helvetica. */
  const page = async (pieces: Array<[text: string, x: number]>) => {
    const content = pieces.map(([text, x], i) => `BT /${/^[A-F]+$/.test(text) ? 'F2' : 'F1'} ${12 + (i % 2) / 100} Tf ${x} 700 Td (${text}) Tj ET`).join(' ');
    const file = Buffer.from(contentPdf([content], [font, stream(cmap)])).toString('latin1').replace('/F1 3 0 R >>', '/F1 3 0 R /F2 4 0 R >>');
    return (await engine.extractPdfPagesText(bytesOf(file)))[0];
  };
  // Helvetica widths at 12 pt: A 8, B 8, C 8.66, D 8.66, E 8.
  const word = (x: number): Array<[string, number]> => [['E', x], ['D', x + 8], ['C', x + 16.67], ['B', x + 25.33], ['A', x + 33.34]];
  const HELLO = '\u0645\u0631\u062d\u0628\u0627';

  it('puts single letters back in reading order, with a warning', async () => {
    const result = await page(word(50));
    expect(result.text).toBe(HELLO);
    expect(result.warnings).toEqual([expect.stringMatching(/page 1 .*right-to-left/i)]);
  });
  it('keeps numbers and the left-to-right words around it', async () => {
    expect((await page([['abc ', 25], ...word(50), [' xyz', 92]])).text).toBe(`abc ${HELLO} xyz`);
    // On paper: second word, 12, 34, first word. Read from the right, the number is still 1234.
    expect((await page([...word(50), [' 12', 92], ['34 ', 108.7], ...word(125)])).text).toBe(`${HELLO} 1234 ${HELLO}`);
  });
  it('does not turn two columns round, and gives no warning for ordinary text', async () => {
    expect((await page([['AB', 50], ['CD', 300]])).text).toBe('\u0631\u0645 \u0628\u062d');
    expect((await page([['one ', 50], ['two', 72]])).warnings).toEqual([]);
  });
  it('says when letters are stored in their drawn form', async () => {
    const result = await page([['F', 50]]);
    expect(result.text).toBe('\ufee3');
    expect(result.warnings).toEqual([expect.stringMatching(/page 1 .*arabic.*form/i)]);
  });
});

describe('right-to-left text in single pieces', () => {
  const hex = (text: string) => [...text].map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('');
  /** Each piece is drawn on its own at x, in points; `size` is the size of the font. `widths` are per 1000; other characters are 500 wide. */
  const draw = async (pieces: Array<[text: string, x: number, y?: number]>, widths: Record<string, number> = {}, size = 12) => {
    const used = [...new Set(pieces.flatMap(([text]) => [...text]))];
    const code = (c: string) => (0x41 + used.indexOf(c)).toString(16);
    const cmap = `/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /T def /CMapType 2 def 1 begincodespacerange <00> <FF> endcodespacerange ${used.length} beginbfchar ${used.map((c) => `<${code(c)}> <${hex(c)}>`).join(' ')} endbfchar endcmap end end`;
    const font = `<< /Type /Font /Subtype /TrueType /BaseFont /Arial /Encoding /WinAnsiEncoding /FirstChar 65 /LastChar ${64 + used.length} /Widths [${used.map((c) => widths[c] ?? 500).join(' ')}] /ToUnicode 5 0 R >>`;
    // The size changes a little from piece to piece, so that pdf.js keeps the pieces apart.
    const content = pieces.map(([text, x, y = 700], i) => `BT /F2 ${size + (i % 2) / 100} Tf ${x.toFixed(3)} ${y} Td <${[...text].map(code).join('')}> Tj ET`).join(' ');
    const file = Buffer.from(contentPdf([content], [font, stream(cmap)])).toString('latin1').replace('/F1 3 0 R >>', '/F2 4 0 R >>');
    return (await engine.extractPdfPagesText(bytesOf(file)))[0];
  };
  /** Draws the pieces from left to right, as browsers do. */
  const fromLeft = (pieces: string[]) => {
    let x = 50;
    return draw(pieces.map((text) => [text, (x += 6 * text.length) - 6 * text.length]));
  };
  /** Draws each letter to the left of the one before it, in reading order. */
  const fromRight = (word: string, widths: Record<string, number>) => {
    let x = 400;
    return draw([...word].map((c) => [c, (x -= (widths[c] ?? 500) * 0.012)]), widths);
  };

  // Browsers mix the digits 0660-0669 and 06F0-06F9 in one number, because some look the same. Only the first count as right-to-left.
  it.each([
    ['a number', ['\u0661', '\u0662', '\u0663', '\u06f4']],
    ['a price', ['\u0661', '\u0662', '\u066c\u06f5', '\u0660', '\u0660']],
    ['a price in one piece', ['\u06f1\u06f2\u066c\u06f5\u06f0\u06f0']],
    ['a price with decimals', ['\u0661', '\u066c', '\u0662', '\u06f5', '\u0660', '\u066b', '\u06f5', '\u0660']],
    ['a date', ['\u0661', '\u06f4', '\u0660', '\u06f5/', '\u0660', '\u0669', '/', '\u0662', '\u0667']],
    ['a date whose signs come with the digits', ['\u0661\u0664\u0660\u0665/', '\u0660\u0669', '/\u0662\u0667']],
    ['a telephone number', ['\u0660', '\u0662', '\u0661', '\u0668', '\u0668', '\u0667', '\u0667', '\u06f6\u06f6\u06f5\u06f5']],
    ['a post code', ['\u0661', '\u0669', '\u0668', '\u0667', '\u06f6\u06f5\u06f4', '\u0663', '\u0662', '\u0661']],
    ['a number that starts with a digit of the other kind', ['\u06f4\u06f5\u06f6', '\u0661', '\u0662']]
  ])('keeps the digits of %s in order', async (_name, pieces) => {
    const number = pieces.join('');
    // "raqm" and "hna", each letter on its own, the last letter on the left.
    const [first, second] = ['\u0631\u0642\u0645', '\u0647\u0646\u0627'];
    const drawn = (word: string) => [...word].reverse();
    expect((await fromLeft([...pieces, ' ', ...drawn(first)])).text).toBe(`${first} ${number}`);
    expect((await fromLeft([...drawn(second), ' ', ...pieces])).text).toBe(`${number} ${second}`);
    expect((await fromLeft([...drawn(second), ' ', ...pieces, ' ', ...drawn(first)])).text).toBe(`${first} ${number} ${second}`);
    expect(await fromLeft(pieces)).toMatchObject({ text: number, warnings: [] });
  });
  it('warns when one piece holds a date with both kinds of digits, because pdf.js changes the order of its parts', async () => {
    const drawn = (date: string) => fromLeft([`${date} \u0645\u0642\u0631`]);
    expect((await drawn('\u0661\u06f4\u0660\u06f5/\u0660\u0669/\u0662\u0667')).warnings).toEqual([expect.stringMatching(/page 1 .*right-to-left.*numbers/i)]);
    expect(await drawn('\u0661\u0664\u0660\u0665/\u0660\u0669/\u0662\u0667')).toMatchObject({ text: '\u0631\u0642\u0645 \u0661\u0664\u0660\u0665/\u0660\u0669/\u0662\u0667', warnings: [] });
  });
  it('keeps a number together that continues in a piece with letters', async () => {
    // On paper: 4, 1, 2, space, meem. pdf.js gives the second piece in reading order.
    expect((await fromLeft(['\u06f4', '\u0661\u0662 \u0645\u0642', '\u0631'])).text).toBe('\u0631\u0642\u0645 \u06f4\u0661\u0662');
  });

  // Widths of the letters in the fonts of Windows: alef, initial lam, ain, qaf, dal; yod, vav, final mem.
  it.each([
    ['Arial', [207, 207, 526, 263, 337], [247, 247, 599]],
    ['Times New Roman', [207, 207, 526, 263, 337], [267, 279, 507]],
    ['Calibri', [190, 225, 484, 415, 493], [231, 231, 585]],
    ['Segoe UI', [250, 334, 585, 501, 501], [268, 268, 694]]
  ])('leaves narrow letters of %s that are drawn in reading order as they are', async (_font, arabic, hebrew) => {
    for (const [word, widths] of [['\u0627\u0644\u0639\u0642\u062f', arabic], ['\u05d9\u05d5\u05dd', hebrew]] as const) {
      const byLetter = Object.fromEntries([...word].map((c, i) => [c, widths[i]]));
      expect(await fromRight(word, byLetter)).toMatchObject({ text: word, warnings: [] });
    }
  });
  it('keeps a vowel mark with its letter, in both directions of drawing', async () => {
    // Shin with qamats, then lamed. A mark has no width and stands over its letter.
    const word = '\u05e9\u05b8\u05dc';
    const widths = { '\u05b8': 0 };
    for (const mark of [400, 403, 406]) {
      expect(await draw([['\u05e9', 400], ['\u05b8', mark], ['\u05dc', 394]], widths)).toMatchObject({ text: word, warnings: [] });
    }
    for (const mark of [55.96, 58, 62]) {
      const result = await draw([['\u05dc', 50], ['\u05b8', mark], ['\u05e9', 56]], widths);
      expect(result.text).toBe(word);
      expect(result.warnings).toHaveLength(1);
    }
  });
  it('keeps two columns apart when the first one drawn ends in an accent of its own', async () => {
    // The right column is drawn first. Its accent is a separate character without a width.
    expect((await draw([['abe', 300], ['\u0301', 318], ['xyz', 50]], { '\u0301': 0 })).text).toBe('abe\u0301 xyz');
  });
  it('keeps the words in order when a word ends in a vowel mark', async () => {
    // "tamma ad-daf" as Edge prints it in Times New Roman at 13 pt: the mark of the last letter, the space, the letter itself.
    const widths = { '\u0639': 487, '\u0641': 290, '\u062f': 366, '\u0644': 224, '\u0627': 224, ' ': 361, '\u0645': 366, '\u062a': 264, '\u0651': 0 };
    const result = await draw([
      ['\u0639', 548.34], ['\u0641', 554.19], ['\u062f', 557.67], ['\u0644', 562.05], ['\u0627', 564.74],
      ['\u0651', 571.19], [' ', 567.43], ['\u0645', 570.68], ['\u062a', 575.07]
    ], widths);
    expect(result.text).toBe('\u062a\u0645\u0651 \u0627\u0644\u062f\u0641\u0639');
    expect(result.warnings).toEqual([expect.stringMatching(/page 1 .*right-to-left/i)]);
  });
  // A shadda with a vowel is one character, FC5E to FC63. Unicode calls it a letter, so pdf.js puts a space on both sides of it.
  it.each([
    ['shadda and fatha, at 13 pt', '\ufc60', 1],
    ['shadda and damma, at 8 pt', '\ufc61', 8 / 13],
    ['shadda and kasra, at 24 pt', '\ufc62', 24 / 13],
    ['a fatha in the form that stands alone', '\ufe76', 1],
    ['a mark that the file gives no name', '\u0000', 1]
  ])('keeps the words in order when a word ends in %s', async (_name, mark, size) => {
    // "tamma ad-daf" as Edge prints it in Arial at 13 pt.
    const widths = { '\u0639': 450, '\u0641': 267, '\u062f': 337, '\u0644': 207, '\u0627': 207, '\u0645': 338, '\u062a': 244, [mark]: 0 };
    const line = (shift: number) => ([
      ['\u0639', 547.97], ['\u0641', 553.82], ['\u062f', 557.3], ['\u0644', 561.69], ['\u0627', 564.38],
      [mark, 571.19 + shift], ['\u0645', 570.68], ['\u062a', 575.07]
    ] as Array<[string, number]>).map(([text, x]): [string, number] => [text, (x - 500) * size]);
    for (const shift of [-1, 0, 2]) {
      const result = await draw(line(shift), widths, 13 * size);
      expect(result.text).toBe(`\u062a\u0645${mark} \u0627\u0644\u062f\u0641\u0639`);
      expect(result.words).toBe(2);
    }
  });
  it('does not cut a word at a shadda with a vowel inside it', async () => {
    // "muhammad", drawn from left to right: dal, the mark of the second meem, then that meem, hah, meem.
    const result = await draw([['\u062f', 50], ['\ufc60', 59], ['\u0645', 56], ['\u062d', 62], ['\u0645', 68]], { '\ufc60': 0 });
    expect(result).toMatchObject({ text: '\u0645\u062d\u0645\ufc60\u062f', words: 1 });
  });
  it('adds no space inside a word when the letter after a mark starts a hair further right', async () => {
    // "muhammad" at 24 pt as Edge prints it in Segoe UI: the mark of the first letter comes before that letter.
    const widths = { '\u062f': 501, '\u0645': 584.5, '\u062d': 584.5, '\u064b': 0 };
    const result = await draw([['\u062f', 100], ['\u0645', 112.024], ['\u062d', 126.052], ['\u064b', 140.91], ['\u0645', 140.1]], widths, 24);
    expect(result).toMatchObject({ text: '\u0645\u064b\u062d\u0645\u062f', words: 1 });
  });
  it('keeps a mark that stands in the gap between two words with the word it belongs to', async () => {
    // "kol" with holam, then "li", at 13 pt as Edge prints it in Tahoma: the holam stands left of its lamed, next to the lamed of the other word.
    const widths = { '\u05dc': 467, '\u05d9': 237, '\u05db': 507, '\u05b9': 0 };
    const result = await draw([['\u05d9', 508.76], ['\u05dc', 511.84], ['\u05b9', 518.29], ['\u05dc', 521.97], ['\u05db', 528.04]], widths, 13);
    expect(result.text).toBe('\u05db\u05dc\u05b9 \u05dc\u05d9');
  });
  it('keeps the first mark of a line on that line', async () => {
    // Two lines, "ams" and "taraf" with kasratan. The mark of the last letter is the first thing drawn on the second line.
    const result = await draw(
      [['\u0633', 50], ['\u0645', 56], ['\u0623', 62], ['\u064d', 52, 680], ['\u0641', 50, 680], ['\u0631', 56, 680], ['\u0637', 62, 680]],
      { '\u064d': 0 }
    );
    expect(result.text).toBe('\u0623\u0645\u0633\n\u0637\u0631\u0641\u064d');
  });
  it('keeps the last mark of a line on that line when the text is drawn in reading order', async () => {
    const result = await draw(
      [['\u0637', 62], ['\u0631', 56], ['\u0641', 50], ['\u064d', 52], ['\u0623', 62, 680], ['\u0645', 56, 680], ['\u0633', 50, 680]],
      { '\u064d': 0 }
    );
    expect(result).toMatchObject({ text: '\u0637\u0631\u0641\u064d\n\u0623\u0645\u0633', warnings: [] });
  });
  it('keeps two marks on one letter in the order in which they are written', async () => {
    // Beth with dagesh and qamats, then nun: from the left as browsers draw it, and in reading order.
    const widths = { '\u05bc': 0, '\u05b8': 0 };
    const word = '\u05d1\u05bc\u05b8\u05e0';
    expect((await draw([['\u05e0', 50], ['\u05b8', 58], ['\u05bc', 59], ['\u05d1', 56]], widths)).text).toBe(word);
    expect((await draw([['\u05d1', 400], ['\u05bc', 403], ['\u05b8', 402], ['\u05e0', 394]], widths)).text).toBe(word);
  });
  it('reads Hebrew letters that include their point from the right', async () => {
    // "shabbat": shin with its dot (FB2A), beth with dagesh (FB31), tav. pdf.js calls FB1D to FB4F left-to-right.
    const word = '\ufb2a\ufb31\u05ea';
    expect((await fromLeft(['\u05ea', '\ufb31', '\ufb2a'])).text).toBe(word);
    expect((await fromLeft(['\u05ea', '\ufb31\ufb2a'])).text).toBe(word);
    expect(await fromRight(word, {})).toMatchObject({ text: word, warnings: [] });
  });
  it('puts letters in order whose widths the file gives as zero', async () => {
    const widths = { '\u0645': 0, '\u0642': 0, '\u0631': 0 };
    expect((await draw([['\u0645', 50], ['\u0642', 53], ['\u0631', 56]], widths)).text.replace(/ /g, '')).toBe('\u0631\u0642\u0645');
  });
});

describe('letters that the file does not identify', () => {
  const descriptor = (name: string) => `<< /Type /FontDescriptor /FontName /${name} /Flags 4 /FontBBox [0 -200 1000 900] /ItalicAngle 0 /Ascent 800 /Descent -200 /CapHeight 700 /StemV 80 >>`;
  /** The second half of a font without a map to characters; `at` is the number of its descriptor. */
  const unmapped = (at: number) => `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /Arial /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${at} 0 R /DW 500 >>`;
  const hex = (text: string) => Buffer.from(text, 'utf16le').swap16().toString('hex');
  /**
   * One page per entry. Each piece is [font, text]: /T and /U are two fonts that map every
   * code to the character given here, /N is a font without such a map, /F1 is Helvetica.
   */
  const file = (pages: Array<Array<[font: 'T' | 'U' | 'N' | 'F1', text: string]>>) => {
    const used = [...new Set(pages.flat().flatMap(([font, text]) => (font === 'T' || font === 'U' ? [...text] : [])))];
    const code = (c: string) => (0x21 + used.indexOf(c)).toString(16);
    const cmap = `/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /T def /CMapType 2 def 1 begincodespacerange <00> <FF> endcodespacerange ${used.length} beginbfchar ${used.map((c) => `<${code(c)}> <${hex(c)}>`).join(' ')} endbfchar endcmap end end`;
    const mapped = '<< /Type /Font /Subtype /TrueType /BaseFont /Arial /Encoding /WinAnsiEncoding /ToUnicode 4 0 R >>';
    const contents = pages.map((pieces) => pieces.map(([font, text], i) =>
      `BT /${font} 12 Tf 50 ${700 - 20 * i} Td ${font === 'F1' ? `(${text})` : `<${font === 'N' ? text : [...text].map(code).join('')}>`} Tj ET`).join(' '));
    const raw = Buffer.from(contentPdf(contents, [
      stream(cmap), mapped, `${mapped} `,
      '<< /Type /Font /Subtype /Type0 /BaseFont /Arial /Encoding /Identity-H /DescendantFonts [8 0 R] >>',
      unmapped(9),
      descriptor('Arial')
    ], '/Font << /F1 3 0 R /T 5 0 R /U 6 0 R /N 7 0 R >>')).toString('latin1');
    return bytesOf(raw.replaceAll('/Font << /F1 3 0 R >>', ' '.repeat(21)));
  };
  const read = async (...pieces: Array<['T' | 'U' | 'N' | 'F1', string]>) => (await engine.extractPdfPagesText(file([pieces])))[0];
  const unidentified = (pages: string) => expect.stringMatching(new RegExp(`^The file does not say which characters some letters on ${pages} are\\b.*OCR`));

  it.each([
    // "in Hindi" as Edge prints it: no character for the glyph that joins n and d, and none for m with its vowel.
    ['U+0000 in Hindi', '\u093f\u0939\0\u0940 \u092e\0'],
    ['U+0000 in Thai', '\u0e17\u0e35\0\u0e19\u0e35\0'],
    ['U+FFFD', 'caf\ufffd'],
    ['a control character', 'to\u0002al'],
    ['a code that is no character', 'to\uffffal'],
    ['a private-use letter in a font of text', 'of\ue001ce'],
    ['a private-use letter at the start of a word', '\ue001rst'],
    ['a private-use letter beyond U+FFFF', 'of\u{f0001}ce'],
    // Fonts with their own character set put a letter at F000 plus its code; Adobe's old-style digits start at F730.
    ['a word in private-use letters', '\uf054\uf06f\uf074\uf061\uf06c'],
    ['a year in private-use digits', '\uf732\uf730\uf732\uf736'],
    ['a word in private-use codes without any order', '\ue001\ue002\ue003\ue004\ue005\ue006']
  ])('warns about %s, and leaves the text as it is', async (_name, text) => {
    expect(await read(['T', text])).toMatchObject({ text, hasUnidentifiedText: true, warnings: [unidentified('page 1')] });
  });
  it('warns when a font gives no characters at all, so that other letters come back', async () => {
    // "Total" in the glyph numbers of Arial: T 55, o 82, t 87, a 68, l 79. As characters, these numbers are 7RWDO.
    expect(await read(['N', '0037005200570044004f'])).toMatchObject({ text: '7RWDO', hasUnidentifiedText: true, warnings: [unidentified('page 1')] });
    const inForm = contentPdf(['/Fm0 Do'], [
      stream('BT /N 12 Tf 5 5 Td <00370052> Tj ET', '/Type /XObject /Subtype /Form /BBox [0 0 99 99] /Resources << /Font << /N 5 0 R >> >>'),
      '<< /Type /Font /Subtype /Type0 /BaseFont /Arial /Encoding /Identity-H /DescendantFonts [6 0 R] >>',
      unmapped(7),
      descriptor('Arial')
    ], '/XObject << /Fm0 4 0 R >>');
    expect((await engine.extractPdfPagesText(inForm))[0]).toMatchObject({ text: '7R', warnings: [unidentified('page 1')] });
  });
  it.each<[string, Array<['T' | 'U' | 'F1', string]>]>([
    ['bullets', [['U', '\uf0b7'], ['T', 'Livraison'], ['U', '\uf0a7'], ['T', 'Garantie']]],
    ['icons before a telephone number and an address', [['U', '\uf095'], ['T', '01 23 45'], ['U', '\uf041'], ['T', 'Namur']]],
    ['stars, a half star and an empty star', [['T', 'Service'], ['U', '\uf005\uf005\uf005\uf123\uf006']]],
    ['two icons side by side', [['U', '\uf040\uf1f8'], ['T', 'Ligne 1']]],
    ['a row of different icons without gaps', [['U', '\uf09a\uf099\uf0e1\uf16d']]],
    ['the signs and pieces of brackets of the font Symbol', [['T', 'Acme\uf6db \u03b1\uf8ee\uf8f0']]],
    ['ordinary text with accents, ligatures, emoji and Arabic', [['T', 'e\u0301t\u00e9 o\ufb03ce \u{1f600} \u0645\u0651 \u00a0\u200b']]],
    ['plain Helvetica', [['F1', 'Total 1 234,56']]]
  ])('gives no warning for %s', async (_name, pieces) => {
    expect(await read(...pieces)).toMatchObject({ hasUnidentifiedText: false, warnings: [] });
  });
  it('gives no warning for Japanese text without a map of its own, because its character set is known', async () => {
    const japanese = contentPdf(['BT /F2 12 Tf 50 700 Td <93FA967B> Tj ET'], [
      '<< /Type /Font /Subtype /Type0 /BaseFont /Ryumin-Light /Encoding /90ms-RKSJ-H /DescendantFonts [5 0 R] >>',
      '<< /Type /Font /Subtype /CIDFontType0 /BaseFont /Ryumin-Light /CIDSystemInfo << /Registry (Adobe) /Ordering (Japan1) /Supplement 2 >> /FontDescriptor 6 0 R /DW 1000 >>',
      descriptor('Ryumin-Light')
    ]);
    const withFont = bytesOf(Buffer.from(japanese).toString('latin1').replace('/F1 3 0 R >>', '/F2 4 0 R >>'));
    expect((await engine.extractPdfPagesText(withFont))[0]).toMatchObject({ text: '\u65e5\u672c', warnings: [] });
  });
  it('gives one warning that names the pages, in the word count and for each file of a comparison', async () => {
    const good: Array<['T', string]> = [['T', 'bon']];
    const bad: Array<['T', string]> = [['T', 'ma\0l']];
    const left = file([bad, bad, bad, good, bad, good, [['N', '0037']]]);
    expect((await engine.inspectPdfWords(left)).warnings).toEqual([unidentified('pages 1-3, 5 and 7')]);
    expect((await engine.comparePdfText(left, left)).warnings).toEqual([
      expect.stringMatching(/^First file: The file does not say .* on pages 1-3, 5 and 7 are/),
      expect.stringMatching(/^Second file: The file does not say .* on pages 1-3, 5 and 7 are/)
    ]);
    expect((await engine.comparePdfText(file([good, good]), file([good, bad]))).warnings).toEqual([expect.stringMatching(/^Second file: .* on page 2 are/)]);
    expect((await engine.extractPdfPagesText(left, undefined, { pages: '4-5' })).map((page) => page.warnings)).toEqual([[], [unidentified('page 5')]]);
  });
});

describe('simple fonts without a map to characters', () => {
  const latin = (data: number[] | Uint8Array) => Buffer.from(data).toString('latin1');
  const u16 = (...values: number[]) => values.flatMap((value) => [(value >> 8) & 255, value & 255]);
  const file = (data: number[]) => stream(latin(data), `/Length1 ${data.length}`);
  /** One page per content string, with the font as /F2. Object 4 is the font, 5 its descriptor, 6 its file or the drawing of its letters. */
  const pdf = (contents: string[], font: string, flags = 4, fontFile = '', data = stream('500 0 0 0 450 700 d1 0 0 450 700 re f'), resources = '/Font << /F2 4 0 R >>') =>
    contentPdf(contents, [
      font,
      `<< /Type /FontDescriptor /FontName /ABCDEF+Arial /Flags ${flags} /FontBBox [0 -200 1000 900] /ItalicAngle 0 /Ascent 800 /Descent -200 /CapHeight 700 /StemV 80 ${fontFile && `/${fontFile} 6 0 R`} >>`,
      data
    ], resources);
  const first = async (bytes: Uint8Array) => {
    const raw = Buffer.from(bytes).toString('latin1').replaceAll('/Font << /F1 3 0 R >>', ' '.repeat(21));
    return (await engine.extractPdfPagesText(bytesOf(raw)))[0];
  };
  const show = (hex: string) => `BT /F2 12 Tf 50 700 Td <${hex}> Tj ET`;
  const warned = { hasUnidentifiedText: true, warnings: [expect.stringMatching(/^The file does not say which characters some letters on page 1 are\b.*OCR/)] };
  const silent = { hasUnidentifiedText: false, warnings: [] };

  /** Words as LaTeX writes them with a bitmap font: no spaces, one drawing for ff, fi, fl, ffi and ffl, and the names /a11, /a12 and so on. */
  const tex = (text: string, name = (code: number) => `a${code}`) => {
    const words = text.split(' ').map((word) => word.replace(/ffi|ffl|ff|fi|fl/g, (letters) => ({ ff: '\x0b', fi: '\x0c', fl: '\x0d', ffi: '\x0e', ffl: '\x0f' })[letters]!));
    const codes = [...new Set(words.join(''))].map((c) => c.charCodeAt(0)).sort((a, b) => a - b);
    const font = `<< /Type /Font /Subtype /Type3 /FontBBox [0 0 500 700] /FontMatrix [0.001 0 0 0.001 0 0] /FirstChar 0 /LastChar 127 /Widths [${Array(128).fill(500).join(' ')}] /Resources << >> /CharProcs << ${codes.map((code) => `/${name(code)} 6 0 R`).join(' ')} >> /Encoding << /Type /Encoding /Differences [${codes.map((code) => `${code} /${name(code)}`).join(' ')}] >> >>`;
    let x = 50;
    const content = words.map((word) => {
      const line = `BT /F2 10 Tf 1 0 0 1 ${x} 700 Tm <${Buffer.from(word, 'latin1').toString('hex')}> Tj ET`;
      x += word.length * 5 + 3.3;
      return line;
    });
    return pdf([content.join(' ')], font);
  };
  it.each(['the first profit of the firm', 'a fixed flow rate', 'the different offer', 'our office staff'])('warns when letters of a LaTeX page are lost: %s', async (text) => {
    expect(await first(tex(text))).toMatchObject(warned);
  });
  it('warns when a dash, a quotation mark or an accented letter of a LaTeX page comes back as another sign', async () => {
    // Knuth's text fonts have an en dash at 7B, the opening quotation marks at 5C and a closing one at 22.
    expect(await first(tex('pages 9{17'))).toMatchObject({ text: 'pages 9{17', ...warned });
    expect(await first(tex('a \\real" case'))).toMatchObject(warned);
    // Cork encoding, the code FF: sharp s.
    expect(await first(tex('gro\xff', (code) => `x${code.toString(16).toUpperCase().padStart(2, '0')}`))).toMatchObject(warned);
  });
  it('gives no warning for a LaTeX page whose letters all have their usual codes', async () => {
    expect(await first(tex('Plain words only, 12 of them (or so); 3 + 4 = 7!'))).toMatchObject({ text: 'Plain words only, 12 of them (or so); 3 + 4 = 7!', ...silent });
    expect(await first(tex('!'))).toMatchObject({ text: '!', ...silent });
    // Names that pdf.js reads: /GE9 is the letter with the code E9.
    expect(await first(tex('\xe9t\xe9 {1}', (code) => `G${code.toString(16).toUpperCase()}`))).toMatchObject({ text: '\xe9t\xe9 {1}', ...silent });
  });

  /** The codes 21, 22 and so on for the letters of a text, in order of use. */
  const inOrder = (text: string, start = 0x21) => {
    const used = [...new Set(text)];
    return { codes: used.map((_, i) => start + i), hex: [...text].map((c) => (start + used.indexOf(c)).toString(16).padStart(2, '0')).join('') };
  };
  const usual = (text: string) => ({ codes: [...new Set(text)].map((c) => c.charCodeAt(0)), hex: Buffer.from(text, 'latin1').toString('hex') });
  /** A font file with only a character table, which gives the codes the glyphs 1, 2 and so on. */
  const trueType = (codes: number[], kind: 'mac' | 'mac-trimmed' | 'symbol' | 'other' | 'none' = 'mac') => {
    const glyphs = Array.from({ length: 256 }, (_, code) => codes.indexOf(code) + 1);
    const [low, high] = [Math.min(...codes), Math.max(...codes)];
    const sorted = [...codes].sort((a, b) => a - b);
    const table = {
      none: [],
      // Format 12, which holds codes of more than two bytes.
      other: [...u16(0, 1, 3, 10, 0, 12), ...u16(12, 0, 0, 28, 0, 0, 0, 1, 0, 0x20, 0, 0x7e, 0, 3)],
      mac: [...u16(0, 1, 1, 0, 0, 12), ...u16(0, 262, 0), ...glyphs],
      'mac-trimmed': [...u16(0, 1, 1, 0, 0, 12), ...u16(6, 10 + 2 * (high - low + 1), 0, low, high - low + 1, ...glyphs.slice(low, high + 1))],
      // One segment for each code, at F000 plus the code.
      symbol: [...u16(0, 1, 3, 0, 0, 12), ...u16(4, 16 + 8 * (codes.length + 1), 0, 2 * (codes.length + 1), 0, 0, 0,
        ...sorted.map((code) => 0xf000 + code), 0xffff, 0, ...sorted.map((code) => 0xf000 + code), 0xffff,
        ...sorted.map((code) => glyphs[code] - 0xf000 - code), 1, ...sorted.map(() => 0), 0)]
    }[kind];
    return file([0, 1, 0, 0, ...u16(1, 16, 0, 0), ...Buffer.from(kind === 'none' ? 'cvt ' : 'cmap'), ...u16(0, 0, 0, 28), ...u16(0, table.length), ...table]);
  };
  const simple = (type: string, encoding = '') => `<< /Type /Font /Subtype /${type} /BaseFont /ABCDEF+Arial /FirstChar 0 /LastChar 255 /Widths [${Array(256).fill(500).join(' ')}] ${encoding} /FontDescriptor 5 0 R >>`;

  it.each<[string, (code: number) => string]>([
    ['a33', (code) => `a${code}`],
    ['x21', (code) => `x${code.toString(16).toUpperCase()}`],
    ['char33', (code) => `char${code}`]
  ])('warns when a page shows only some letters of a bitmap font that numbers them in order of use (names such as /%s)', async (_, name) => {
    for (const [all, part] of [['Total price', 'price'], ['Invoice 2026', '2026'], ['Amount 1,250.00', '1,250.00']]) {
      for (const start of [0x20, 0x21]) {
        const letters = [...new Set(all)];
        const codes = letters.map((_letter, i) => start + i);
        const font = `<< /Type /Font /Subtype /Type3 /FontBBox [0 0 500 700] /FontMatrix [0.001 0 0 0.001 0 0] /FirstChar 0 /LastChar 255 /Widths [${Array(256).fill(500).join(' ')}] /Resources << >> /CharProcs << ${codes.map((code) => `/${name(code)} 6 0 R`).join(' ')} >> /Encoding << /Differences [${codes.map((code) => `${code} /${name(code)}`).join(' ')}] >> >>`;
        const bytes = pdf([show([...part].map((c) => (start + letters.indexOf(c)).toString(16)).join(''))], font);
        expect(await first(bytes)).toMatchObject(warned);
        expect((await engine.inspectPdfWords(bytes)).warnings).toHaveLength(1);
        expect((await engine.comparePdfText(bytes, bytes)).warnings).toHaveLength(2);
      }
    }
  });
  it.each(['mac', 'mac-trimmed', 'symbol'] as const)('warns when the letters of an embedded font are numbered in order of use (character table: %s)', async (kind) => {
    const { codes, hex } = inOrder('Invoice 2026');
    expect(await first(pdf([show(hex)], simple('TrueType'), 4, 'FontFile2', trueType(codes, kind)))).toMatchObject({ text: '!"#$%&\'()*)+', ...warned });
    // Also with an encoding, which a symbolic font does not use, and on a page that has only some of the letters.
    expect(await first(pdf([show(hex)], simple('TrueType', '/Encoding /WinAnsiEncoding'), 4, 'FontFile2', trueType(codes, kind)))).toMatchObject(warned);
    expect(await first(pdf([show('2729')], simple('TrueType'), 4, 'FontFile2', trueType(codes, kind)))).toMatchObject(warned);
  });
  it('warns when an embedded font has no character table at all', async () => {
    // "Total" in the glyph numbers of Arial.
    expect(await first(pdf([show('375257444f')], simple('TrueType'), 4, 'FontFile2', trueType([1], 'none')))).toMatchObject({ text: '7RWDO', ...warned });
  });
  it.each<[string, string, string, number, ReturnType<typeof usual>]>([
    ['a symbolic font without an encoding', 'Total 1 234,56', '', 4, usual('Total 1 234,56')],
    ['every sign of the keyboard', 'a!z', '', 4, { ...usual('a!z'), codes: Array.from({ length: 95 }, (_, i) => 0x20 + i) }],
    ['a complete font', 'a!z', '', 4, { ...usual('a!z'), codes: Array.from({ length: 256 }, (_, i) => i) }],
    ['an encoding with the name of every letter', 'Total', '/Encoding << /Differences [33 /T /o /t /a /l] >>', 4, inOrder('Total')],
    ['an encoding that a font of text uses', 'Total', '/Encoding /WinAnsiEncoding', 32, { ...usual('Total'), codes: [1, 2, 3, 4, 5] }]
  ])('gives no warning for %s', async (_name, text, encoding, flags, { codes, hex }) => {
    for (const kind of ['mac', 'mac-trimmed', 'symbol'] as const) {
      expect(await first(pdf([show(hex)], simple('TrueType', encoding), flags, 'FontFile2', trueType(codes, kind)))).toMatchObject({ text, ...silent });
    }
  });
  it.each([
    ['/g1', (i: number) => `g${i + 1}`],
    ['/a0', (i: number) => `a${i}`],
    ['/glyph1F', (i: number) => `glyph${(i + 26).toString(16).toUpperCase()}`]
  ])('warns when the names of the letters only number them, such as %s', async (_name, name) => {
    const { codes, hex } = inOrder('Invoice 2026');
    const encoding = `/Encoding << /Differences [33 ${codes.map((_, i) => `/${name(i)}`).join(' ')}] >>`;
    for (const flags of [4, 32]) {
      expect(await first(pdf([show(hex)], simple('TrueType', encoding), flags, 'FontFile2', trueType(codes)))).toMatchObject(warned);
    }
    expect(await first(pdf([show(hex)], simple('Type1', encoding)))).toMatchObject(warned);
  });

  /** A Type 1 font file with these names in its encoding. */
  const type1 = (names: Array<[number, string]>) =>
    stream(`%!PS-AdobeFont-1.0: X\n/Encoding 256 array\n0 1 255 {1 index exch /.notdef put} for\n${names.map(([code, name]) => `dup ${code} /${name} put`).join('\n')}\nreadonly def\ncurrentfile eexec\n`);
  /** The same as a compact font file (CFF). */
  const cff = (names: Array<[number, string]>) => {
    const index = (items: number[][]) => {
      let end = 1;
      return [...u16(items.length), 2, ...u16(1, ...items.map((item) => (end += item.length))), ...items.flat()];
    };
    const number = (value: number) => [29, 0, 0, ...u16(value)];
    const head = [1, 0, 4, 2, ...index([[...Buffer.from('X')]])];
    const strings = index(names.map(([, name]) => [...Buffer.from(name)]));
    const top = (at: number) => index([[...number(at), 15, ...number(at + 1 + 2 * names.length), 16, ...number(at + 3 + 3 * names.length), 17]]);
    const at = head.length + top(0).length + strings.length + 2;
    // The names that a file adds to the standard ones have the numbers 391, 392 and so on.
    return file([...head, ...top(at), ...strings, 0, 0, 0, ...u16(...names.map((_, i) => 391 + i)), 0, names.length, ...names.map(([code]) => code),
      ...index([[14], ...names.map(() => [14])])]);
  };
  it.each([['Type 1', 'FontFile', type1], ['compact', 'FontFile3 6 0 R /X', cff]] as const)('looks at the names inside an embedded %s font without an encoding', async (_name, key, program) => {
    const { codes, hex } = inOrder('Total');
    expect(await first(pdf([show(hex)], simple('Type1'), 4, key, program(codes.map((code, i) => [code, `G${i}`]))))).toMatchObject({ text: '!"#$%', ...warned });
    expect(await first(pdf([show('416c6c')], simple('Type1'), 4, key, program([[65, 'A'], [108, 'l']])))).toMatchObject({ text: 'All', ...silent });
    // The code decides only about the letters that the page shows.
    const mixed = program([[65, 'A'], [12, 'a12']]);
    expect(await first(pdf([show('41')], simple('Type1'), 4, key, mixed))).toMatchObject({ text: 'A', ...silent });
    expect(await first(pdf([show('410c41')], simple('Type1'), 4, key, mixed))).toMatchObject(warned);
  });
  it.each<[string, number, string]>([
    // The names and codes of Knuth's mathematics fonts: not equal, floor, maps to, epsilon, script l.
    ['negationslash', 0x36, '\u2260'],
    ['floorleft', 0x62, '\u230a'],
    ['mapsto', 0x37, '\u21a6'],
    ['epsilon1', 0x22, '\u03f5'],
    ['lscript', 0x60, '\u2113'],
    ['lscript1', 0x60, '\u2113'],
    ['mapsto.alt', 0x37, '\u21a6']
  ])('warns when pdf.js does not know the name /%s, so that its code comes back', async (name, code, printed) => {
    const hex = code.toString(16);
    const names: Array<[number, string]> = [[0x41, 'A'], [code, name]];
    const files = [
      pdf([show(`41${hex}`)], simple('Type1'), 4, 'FontFile', type1(names)),
      pdf([show(`41${hex}`)], simple('Type1'), 4, 'FontFile3 6 0 R /X', cff(names)),
      pdf([show(`41${hex}`)], simple('Type1', `/Encoding << /Differences [65 /A ${code} /${name}] >>`))
    ];
    for (const bytes of files) {
      const page = await first(bytes);
      expect(page.text).not.toContain(printed);
      expect(page).toMatchObject(warned);
      expect((await engine.inspectPdfWords(bytes)).warnings).toHaveLength(1);
    }
    // The code decides only about the signs that the page shows.
    expect(await first(pdf([show('41')], simple('Type1'), 4, 'FontFile', type1(names)))).toMatchObject({ text: 'A', ...silent });
  });
  it.each<[string, string, number, string, string]>([
    // MathematicalPi numbers its signs: H11005 is the equals sign, H11006 plus-minus, H11021 less than, H9262 mu.
    ['n = 12', 'H11005', 0x35, 'n 5 12', '='],
    ['12 \u00b1 4', 'H11006', 0x36, '12 6 4', '\u00b1'],
    ['P < 0.05', 'H11021', 0x2c, 'P , 0.05', '<'],
    ['5 \u00b5g', 'H9262', 0x6d, '5 mg', '\u00b5'],
    // The number ends in the code, but is not the code.
    ['1 < 2', 'H11021', 0x21, '1 ! 2', '<'],
    // Glyph numbers as codes: T has the number 55 in Arial.
    ['Two', 'g55', 0x37, '7wo', 'T'],
    // The code happens to be right, but the file looks the same as one with numbered signs.
    ['Two', 'g55', 0x54, 'Two', 'T'],
    // Elsevier's AdvP fonts: C0 is the minus sign.
    ['9 \u2212 5', 'C0', 0xc0, '9 \xc0 5', '\u2212']
  ])('warns when the sign in "%s" has the name /%s, which pdf.js does not know', async (printed, name, code, text, sign) => {
    const shown = [...printed].map((c) => (c === sign ? code : c.charCodeAt(0)));
    const letters = [...new Set(shown)].filter((c) => c !== code);
    const names: Array<[number, string]> = [...letters.map((c): [number, string] => [c, `uni${c.toString(16).toUpperCase().padStart(4, '0')}`]), [code, name]];
    const hex = Buffer.from(shown).toString('hex');
    const differences = `/Encoding << /Differences [${names.map(([c, n]) => `${c} /${n}`).join(' ')}] >>`;
    const drawings = `<< /Type /Font /Subtype /Type3 /FontBBox [0 0 500 700] /FontMatrix [0.001 0 0 0.001 0 0] /FirstChar 0 /LastChar 255 /Widths [${Array(256).fill(500).join(' ')}] /Resources << >> /CharProcs << ${names.map(([, n]) => `/${n} 6 0 R`).join(' ')} >> ${differences} >>`;
    const own = [pdf([show(hex)], simple('Type1', differences)), pdf([show(hex)], simple('TrueType', differences), 32, 'FontFile2', trueType([...letters, code]))];
    if (name !== 'g55') own.push(pdf([show(hex)], drawings));
    for (const bytes of own) expect(await first(bytes)).toMatchObject({ text, ...warned });
    for (const bytes of [pdf([show(hex)], simple('Type1'), 4, 'FontFile', type1(names)), pdf([show(hex)], simple('Type1'), 4, 'FontFile3 6 0 R /X', cff(names))]) {
      expect(await first(bytes)).toMatchObject(warned);
      expect((await engine.inspectPdfWords(bytes)).warnings).toHaveLength(1);
      expect((await engine.comparePdfText(bytes, bytes)).warnings).toHaveLength(2);
    }
  });
  it.each<[string, number, string]>([
    ['lessequal', 0x14, '\u2264'],
    ['infinity', 0x31, '\u221e'],
    ['theta1', 0x23, '\u03d1'],
    ['afii10017', 0x41, '\u0410'],
    ['uni2260', 0x36, '\u2260'],
    ['a.sc', 0x61, 'a'],
    ['one.oldstyle', 0x31, '1']
  ])('gives no warning for the name /%s, which says what the sign is', async (name, code, text) => {
    const hex = code.toString(16);
    for (const bytes of [
      pdf([show(hex)], simple('Type1'), 4, 'FontFile3 6 0 R /X', cff([[code, name]])),
      pdf([show(hex)], simple('Type1', `/Encoding << /Differences [${code} /${name}] >>`))
    ]) {
      expect(await first(bytes)).toMatchObject({ text, ...silent });
    }
  });
  it.each<[string, string, number, string]>([
    ['T_h', 'Th', 0x54, 'T'],
    // A script A. pdf.js cuts the number of the character to four digits here.
    ['u1D49C', '\u{1d49c}', 0x41, '\ud49c']
  ])('warns when pdf.js reads the name /%s in the PDF, but not inside the font file', async (name, text, code, wrong) => {
    const hex = code.toString(16);
    expect(await first(pdf([show(hex)], simple('Type1', `/Encoding << /Differences [${code} /${name}] >>`)))).toMatchObject({ text, ...silent });
    expect(await first(pdf([show(hex)], simple('Type1'), 4, 'FontFile3 6 0 R /X', cff([[code, name]])))).toMatchObject({ text: wrong, ...warned });
  });
  it('keeps the names of several fonts apart, and warns only about the page that shows an unknown one', async () => {
    const font = (name: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding << /Differences [54 /${name}] >> >>`;
    const doc = contentPdf(['BT /F2 12 Tf 50 700 Td (6) Tj ET', 'BT /F3 12 Tf 50 700 Td (6) Tj ET', 'BT /F4 12 Tf 50 700 Td (6) Tj ET'],
      [font('lessequal'), font('negationslash'), font('infinity')], '/Font << /F2 4 0 R /F3 5 0 R /F4 6 0 R >>');
    const raw = Buffer.from(doc).toString('latin1').replaceAll('/Font << /F1 3 0 R >>', ' '.repeat(21));
    const pages = await engine.extractPdfPagesText(bytesOf(raw));
    expect(pages.map((page) => [page.text, page.hasUnidentifiedText, page.warnings.length])).toEqual([['\u2264', false, 0], ['6', true, 1], ['\u221e', false, 0]]);
  });
  it('warns for a control code with any name that pdf.js does not know', async () => {
    const low = (code: number) => `x${code.toString(16).padStart(2, '0')}`;
    expect(await first(tex('the first profit of the firm', low))).toMatchObject(warned);
    expect(await first(tex('the different offer', low))).toMatchObject(warned);
    expect(await first(tex('plain words only', low))).toMatchObject({ text: 'plain words only', ...silent });
    expect(await first(tex('the first profit', (code) => (code < 32 ? 'ligature' : String.fromCharCode(code))))).toMatchObject(warned);
  });
  it('unpacks the map to characters of a font once, however often the pages choose the font', async () => {
    const map = deflateSync(Buffer.from('1 begincodespacerange <0000> <FFFF> endcodespacerange 1 beginbfchar <0001> <0041> endbfchar')).toString('latin1');
    const count = async (times: number) => {
      const piece = 'BT /F2 12 Tf 50 700 Td <0001> Tj ET ';
      const doc = contentPdf([piece.repeat(times), piece.repeat(times)], [
        '<< /Type /Font /Subtype /Type0 /BaseFont /Arial /Encoding /Identity-H /DescendantFonts [5 0 R] /ToUnicode 7 0 R >>',
        '<< /Type /Font /Subtype /CIDFontType2 /BaseFont /Arial /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 6 0 R /DW 500 >>',
        '<< /Type /FontDescriptor /FontName /Arial /Flags 4 /FontBBox [0 -200 1000 900] /ItalicAngle 0 /Ascent 800 /Descent -200 /CapHeight 700 /StemV 80 >>',
        stream(map, '/Filter /FlateDecode')
      ], '/Font << /F2 4 0 R >>');
      const inflate = vi.spyOn(zlib, 'inflateSync');
      syncBuiltinESMExports();
      try {
        expect((await engine.extractPdfPagesText(doc)).map((page) => page.warnings)).toEqual([[], []]);
        return inflate.mock.calls.length;
      } finally {
        inflate.mockRestore();
        syncBuiltinESMExports();
      }
    };
    expect(await count(50)).toBe(await count(1));
  });

  it('knows which font shows the text after q and Q, and inside a form', async () => {
    const font = simple('Type1', '/Encoding << /BaseEncoding /WinAnsiEncoding /Differences [12 /a12] >>');
    const form = stream('BT 50 600 Td (\\014) Tj ET', '/Type /XObject /Subtype /Form /BBox [0 0 600 800]');
    const page = (content: string) => first(pdf([content], font, 4, '', form, '/Font << /F1 3 0 R /F2 4 0 R >> /XObject << /X 6 0 R >>'));
    expect(await page('BT /F2 12 Tf 50 700 Td (f\\014rm) Tj ET')).toMatchObject(warned);
    expect(await page('BT /F2 12 Tf 50 700 Td [(f) -20 (\\014) 5 (rm)] TJ ET')).toMatchObject(warned);
    expect(await page('BT /F2 12 Tf 50 700 Td (firm) Tj ET')).toMatchObject({ text: 'firm', ...silent });
    expect(await page('/F1 12 Tf q /F2 12 Tf Q BT 50 700 Td (f\\014rm) Tj ET')).toMatchObject(silent);
    expect(await page('/F2 12 Tf q /F1 12 Tf Q BT 50 700 Td (f\\014rm) Tj ET')).toMatchObject(warned);
    expect(await page('BT 50 700 Td /F2 12 Tf (rm) Tj ET /X Do')).toMatchObject(warned);
  });
  it('reads on when it cannot work out the character table or the map to characters of a font', async () => {
    expect(await first(pdf([show(usual('Total').hex)], simple('TrueType'), 4, 'FontFile2', trueType([1], 'other')))).toMatchObject({ text: 'Total', ...silent });
    const map = '1 begincodespacerange <00> <FF> endcodespacerange 1 beginbfrange <20> <7E> <0020> endbfrange';
    // PNG prediction: each row of the map starts with the byte 0.
    const packed = deflateSync(Buffer.from(`\0${map}`, 'latin1')).toString('latin1');
    const doc = contentPdf([show(inOrder('Total').hex)], [
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding << /Differences [33 /g1 /g2 /g3 /g4 /g5] >> /ToUnicode 5 0 R >>',
      stream(packed, `/Filter /FlateDecode /DecodeParms << /Predictor 10 /Columns ${map.length} >>`)
    ], '/Font << /F2 4 0 R >>');
    expect(await first(doc)).toMatchObject({ text: '!"#$%', ...silent });
  });
  it('warns when the map to characters is empty', async () => {
    const empty = stream('/CIDInit /ProcSet findresource begin 12 dict begin begincmap 1 begincodespacerange <0000> <FFFF> endcodespacerange endcmap end end');
    const { codes, hex } = inOrder('Total');
    const doc = contentPdf([show(hex)], [
      simple('TrueType', '/ToUnicode 7 0 R'),
      '<< /Type /FontDescriptor /FontName /ABCDEF+Arial /Flags 4 /FontBBox [0 -200 1000 900] /ItalicAngle 0 /Ascent 800 /Descent -200 /CapHeight 700 /StemV 80 /FontFile2 6 0 R >>',
      trueType(codes),
      empty
    ], '/Font << /F2 4 0 R >>');
    expect(await first(doc)).toMatchObject(warned);
    const composite = contentPdf([show('00370052')], [
      '<< /Type /Font /Subtype /Type0 /BaseFont /Arial /Encoding /Identity-H /DescendantFonts [5 0 R] /ToUnicode 7 0 R >>',
      '<< /Type /Font /Subtype /CIDFontType2 /BaseFont /Arial /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 6 0 R /DW 500 >>',
      '<< /Type /FontDescriptor /FontName /Arial /Flags 4 /FontBBox [0 -200 1000 900] /ItalicAngle 0 /Ascent 800 /Descent -200 /CapHeight 700 /StemV 80 >>',
      empty
    ], '/Font << /F2 4 0 R >>');
    expect(await first(composite)).toMatchObject({ text: '7R', ...warned });
  });
});

describe('comparePdfText', () => {
  const lines = (...words: string[]) => contentPdf([`BT /F1 12 Tf 50 700 Td ${words.map((w) => `(${w}) Tj 0 -20 Td`).join(' ')} ET`]);
  const scan = contentPdf(['0 0 10 10 re f']);

  it('finds no change in the same file', async () => {
    expect(await engine.comparePdfText(lines('a', 'b'), lines('a', 'b'))).toMatchObject({ addedLines: 0, removedLines: 0, unchangedLines: 2 });
  });
  it('counts one changed line as one removed and one added', async () => {
    expect(await engine.comparePdfText(lines('a', 'b', 'c'), lines('a', 'x', 'c'))).toMatchObject({ addedLines: 1, removedLines: 1, unchangedLines: 2 });
  });
  it('does not mark the previous last line when a line is added at the end', async () => {
    expect(await engine.comparePdfText(lines('a', 'b'), lines('a', 'b', 'c'))).toMatchObject({ addedLines: 1, removedLines: 0, unchangedLines: 2 });
  });
  it('refuses to call two scans identical', async () => {
    await expect(engine.comparePdfText(scan, scan)).rejects.toThrow(/no text to compare/i);
    await expect(engine.comparePdfText(lines('a'), scan)).rejects.toThrow(/second file has no text to compare/i);
  });
  it('gives the same answer from pages already read as from the files', async () => {
    const [left, right] = [lines('a', 'b', 'c'), lines('a', 'x', 'c')];
    const read = await Promise.all([engine.extractPdfPagesText(left), engine.extractPdfPagesText(right)]);
    expect(await engine.comparePdfText(read[0], read[1])).toEqual(await engine.comparePdfText(left, right));
  });
  it('names pages without text in files that have some', async () => {
    const mixed = contentPdf(['BT /F1 12 Tf 50 700 Td (a) Tj ET', '0 0 10 10 re f']);
    expect(await engine.comparePdfText(mixed, lines('a'))).toMatchObject({ leftPagesWithoutText: [2], rightPagesWithoutText: [] });
  });
  const pagesOf = (words: string[]) => contentPdf(Array.from({ length: Math.ceil(words.length / 60) }, (_, p) =>
    `BT /F1 10 Tf 50 780 Td ${words.slice(p * 60, p * 60 + 60).map((w) => `(${w}) Tj 0 -12 Td`).join(' ')} ET`));
  /** Lines that only have their number in common. */
  const numberedLines = (mark: string, count: number) => Array.from({ length: count }, (_, i) => `${mark} ${i} ligne`);
  const textOf = (words: string[]) => `${words.join('\n')}\n`;
  /** The two texts, put together again from the parts: what stays and what is removed make the first, what stays and what is added make the second. */
  const rebuilt = (parts: Array<{ value: string; added: boolean; removed: boolean }>) => ({
    left: parts.filter((part) => !part.added).map((part) => part.value).join(''),
    right: parts.filter((part) => !part.removed).map((part) => part.value).join('')
  });

  it('compares two long files that have no line in common', async () => {
    const [left, right] = [numberedLines('A', 6000), numberedLines('B', 6000)];
    const result = await engine.comparePdfText(pagesOf(left), pagesOf(right));
    expect(result).toMatchObject({ addedLines: 6000, removedLines: 6000, unchangedLines: 0 });
    expect(result.parts.map((part) => [part.removed, part.added, part.value])).toEqual([[true, false, textOf(left)], [false, true, textOf(right)]]);
    expect(rebuilt(result.parts)).toEqual({ left: textOf(left), right: textOf(right) });
  }, 30_000);
  it('finds the longest unchanged part when a long block moved', async () => {
    // 1,200 lines move behind the other 1,800, so at best those 1,800 stay. The repeated line fits anywhere.
    const lines = numberedLines('A', 3000).map((line, i) => (i % 50 === 0 ? 'page' : line));
    const moved = [...lines.slice(1200), ...lines.slice(0, 1200)];
    const result = await engine.comparePdfText(pagesOf(lines), pagesOf(moved));
    expect(result).toMatchObject({ addedLines: 1200, removedLines: 1200, unchangedLines: 1800 });
    expect(rebuilt(result.parts)).toEqual({ left: textOf(lines), right: textOf(moved) });
  }, 30_000);
  it('refuses long files that only repeat a few lines in another order, instead of running on', async () => {
    const repeated = (order: string) => pagesOf([...order.repeat(8000 / order.length)]);
    await expect(engine.comparePdfText(repeated('ab'), repeated('aabb'))).rejects.toThrow(/differ too much.*smaller/i);
  }, 30_000);
});

describe('inspectPdfFonts', () => {
  it('reads Helvetica, not embedded', async () => {
    expect(await engine.inspectPdfFonts(contentPdf(['']))).toEqual([
      { name: 'Helvetica', baseName: 'Helvetica', subtype: 'Type1', encoding: 'WinAnsiEncoding', isSubset: false, isEmbedded: false, pages: [1] }
    ]);
  });
  it('lists every page that uses a font inside a shared object', async () => {
    const form = stream('BT /F9 12 Tf (x) Tj ET', '/Type /XObject /Subtype /Form /BBox [0 0 10 10] /Resources << /Font << /F9 5 0 R >> >>');
    const file = contentPdf(['/Fm0 Do', '/Fm0 Do'], [form, '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>'], '/XObject << /Fm0 4 0 R >>');
    expect((await engine.inspectPdfFonts(file)).find((f) => f.name === 'Courier')?.pages).toEqual([1, 2]);
  });
  it('calls a font embedded whose letters are drawings in the file', async () => {
    const type3 = '<< /Type /Font /Subtype /Type3 /FontBBox [0 0 1 1] /FontMatrix [1 0 0 1 0 0] /FirstChar 65 /LastChar 65 /Widths [1] /Encoding << /Differences [65 /A] >> /CharProcs << /A 5 0 R >> /Resources << >> >>';
    const file = Buffer.from(contentPdf([''], [type3, stream('1 0 d0 0 0 1 1 re f')])).toString('latin1').replace('/F1 3 0 R >>', '/F2 4 0 R >>');
    expect(await engine.inspectPdfFonts(bytesOf(file))).toMatchObject([{ name: 'F2', subtype: 'Type3', isEmbedded: true }]);
  });
  it('keeps an embedded and a not embedded font of the same name apart', async () => {
    const file = contentPdf([''], [
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding /FontDescriptor 5 0 R >>',
      '<< /Type /FontDescriptor /FontName /Helvetica /FontFile 6 0 R >>',
      stream('x')
    ], '/Properties << >>');
    const both = bytesOf(Buffer.from(file).toString('latin1').replace('/F1 3 0 R >>', '/F1 3 0 R /F2 4 0 R >>'));
    expect((await engine.inspectPdfFonts(both)).map((f) => f.isEmbedded).sort()).toEqual([false, true]);
  });
});

describe('inspectPdfColorSpaces', () => {
  const names = async (file: Uint8Array) => (await engine.inspectPdfColorSpaces(file)).map((c) => c.colorSpace);
  const form = (content: string, resources = '') => stream(content, `/Type /XObject /Subtype /Form /BBox [0 0 10 10] /Resources << ${resources} >>`);

  it('does not read letters of the text, names or comments as colour commands', async () => {
    expect(await names(contentPdf(['0 g BT /F1 12 Tf 50 700 Td (Vitamin K \\) rg) Tj <6B> Tj ET % 1 0 0 RG\n/K /rg gs']))).toEqual(['DeviceGray']);
  });
  it('does not read the data of an inline image as commands, but reads its colour space', async () => {
    expect(await names(contentPdf(['BI /W 2 /H 1 /BPC 8 /CS /RGB ID \x01 k K \nEI Q']))).toEqual(['DeviceRGB']);
  });
  it('reads on after an inline image that EI follows directly', async () => {
    const after = 'EI Q 0 1 0 0 k 0 0 9 9 re f';
    for (const image of [
      'BI /W 1 /H 1 /BPC 8 /CS /G /F /AHx ID 7F>',
      'BI /W 1 /H 1 /BPC 8 /CS /G /F [/A85] ID 5l~>',
      // 24 bits and three letters that look like the end: the size decides.
      'BI /W 4 /H 1 /BPC 8 /CS /G ID \x10 EI ',
      'BI /W 6 /H 1 /BPC 8 /CS /G ID EI 0 g',
      'BI /Width 9 /Height 2 /ImageMask true ID \x01\x02\x03\x04',
      // Packed data: its size is not known, the commands after it show the end.
      'BI /W 1 /H 1 /BPC 8 /CS /G /F /Fl ID x\x9c\xab\x07\x00\x00\x80\x00\x80'
    ]) expect(await names(contentPdf([`q ${image}${after}`]))).toEqual(image.includes('Mask') ? ['DeviceCMYK'] : ['DeviceCMYK', 'DeviceGray']);
  });
  it('refuses an inline image without an end', async () => {
    await expect(names(contentPdf(['BI /W 9 /H 1 /BPC 8 /CS /G ID \x01\x02 0 0 0 1 k']))).rejects.toThrow(/page 1 .*damaged.*inline image/i);
  });
  it('refuses a page that draws something missing after an inline image', async () => {
    await expect(names(contentPdf(['BI /W 1 /H 1 /BPC 8 /CS /G ID \x10EI /Im0 Do'], [], '/XObject << /Im0 99 0 R >>'))).rejects.toThrow(/page 1 .*damaged.*missing/i);
  });
  it('reads the forms of soft masks and the drawings of letters', async () => {
    const mask = '<< /Type /ExtGState /SMask << /S /Luminosity /G 5 0 R >> >>';
    expect(await names(contentPdf(['/G0 gs 0 g f'], [mask, form('1 0 0 rg f')], '/ExtGState << /G0 4 0 R >>'))).toEqual(['DeviceGray', 'DeviceRGB']);
    // After d1, a letter takes the colour of the text and its own colour commands do not count.
    for (const [start, expected] of [['1 0 d0', ['DeviceRGB']], ['1 0 0 0 1 1 d1', []]] as const) {
      const type3 = '<< /Type /Font /Subtype /Type3 /FontBBox [0 0 1 1] /FontMatrix [1 0 0 1 0 0] /FirstChar 65 /LastChar 65 /Widths [1] /Encoding << /Differences [65 /A] >> /CharProcs << /A 5 0 R >> /Resources << >> >>';
      const file = Buffer.from(contentPdf(['BT /F2 12 Tf (A) Tj ET'], [type3, stream(`${start} 1 0 0 rg 0 0 1 1 re f`)])).toString('latin1').replace('/F1 3 0 R >>', '/F2 4 0 R >>');
      expect(await names(bytesOf(file))).toEqual(expected);
    }
  });
  it('unpacks the letters of a font once for a page, however often the page changes the font', async () => {
    const type3 = '<< /Type /Font /Subtype /Type3 /FontBBox [0 0 1 1] /FontMatrix [1 0 0 1 0 0] /FirstChar 65 /LastChar 65 /Widths [1] /Encoding << /Differences [65 /A] >> /CharProcs << /A 5 0 R >> /Resources << >> >>';
    const letter = stream(deflateSync(Buffer.from('1 0 0 0 1 1 d1 1 0 0 rg 0 0 1 1 re f')).toString('latin1'), '/Filter /FlateDecode');
    const unpacked = async (changes: number, pages: number) => {
      const content = 'BT 0 g /F2 12 Tf (A) Tj ET '.repeat(changes);
      const file = Buffer.from(contentPdf(Array(pages).fill(content), [type3, letter])).toString('latin1').replaceAll('/F1 3 0 R >>', '/F2 4 0 R >>');
      const inflate = vi.spyOn(zlib, 'inflateSync');
      syncBuiltinESMExports();
      try {
        expect(await names(bytesOf(file))).toEqual(['DeviceGray']);
        return inflate.mock.calls.length;
      } finally {
        inflate.mockRestore();
        syncBuiltinESMExports();
      }
    };
    const once = await unpacked(1, 1);
    expect(once).toBeGreaterThan(0);
    expect(await unpacked(50, 1)).toBe(once);
    // One more for each page, from the check for damage, which comes first.
    expect(await unpacked(50, 3)).toBe(once + 2);
  });
  it('reads colour spaces chosen with cs and CS', async () => {
    expect(await names(contentPdf(['/DeviceCMYK cs 0 0 0 1 sc']))).toEqual(['DeviceCMYK']);
    const spot = contentPdf(['/Spot CS 1 SCN'], ['[/Separation /Gold /DeviceCMYK 5 0 R]', '<< /FunctionType 2 /Domain [0 1] /N 1 >>'], '/ColorSpace << /Spot 4 0 R >>');
    expect(await names(spot)).toEqual(['Separation']);
    expect((await engine.inspectPdfColorSpaces(spot))[0].sources).toContain('Vector Operator');
  });
  it('reads nested form objects on every page that draws them', async () => {
    const file = contentPdf(['/Fm0 Do', '/Fm0 Do'], [form('/Fm1 Do', '/XObject << /Fm1 5 0 R >>'), form('0 0 0 1 k')], '/XObject << /Fm0 4 0 R >>');
    expect(await engine.inspectPdfColorSpaces(file)).toEqual([{ colorSpace: 'DeviceCMYK', sources: ['Vector Operator'], pages: [1, 2] }]);
  });
  it('ends on a form object that draws itself', async () => {
    expect(await names(contentPdf(['/Fm0 Do'], [form('1 g /Fm0 Do', '/XObject << /Fm0 4 0 R >>')], '/XObject << /Fm0 4 0 R >>'))).toEqual(['DeviceGray']);
  });
  it('reads images, patterns and shadings that the page draws', async () => {
    const image = stream('abc', '/Type /XObject /Subtype /Image /Width 1 /Height 1 /BitsPerComponent 8 /ColorSpace /DeviceRGB');
    expect(await names(contentPdf(['/Im0 Do'], [image], '/XObject << /Im0 4 0 R >>'))).toEqual(['DeviceRGB']);
    const pattern = stream('0 0 0 1 k', '/Type /Pattern /PatternType 1 /PaintType 1 /TilingType 1 /BBox [0 0 1 1] /XStep 1 /YStep 1 /Resources << >>');
    expect(await names(contentPdf(['/Pattern cs /P0 scn'], [pattern], '/Pattern << /P0 4 0 R >>'))).toEqual(['DeviceCMYK', 'Pattern']);
    expect(await names(contentPdf(['/Sh0 sh'], ['<< /ShadingType 2 /ColorSpace /DeviceRGB /Coords [0 0 1 1] >>'], '/Shading << /Sh0 4 0 R >>'))).toEqual(['DeviceRGB']);
  });
  it('refuses an unreadable page, or reports it when the caller asks', async () => {
    const file = bytesOf(Buffer.from(contentPdf(['0 0 0 1 k', '0 g'])).toString('latin1').replace('<<  /Length', '<< /Filter /FlateDecode /Length'));
    await expect(engine.inspectPdfColorSpaces(file)).rejects.toThrow(/page 1 .*damaged/i);
    const unreadable: number[] = [];
    const found = await engine.inspectPdfColorSpaces(file, { onUnreadablePage: (page) => unreadable.push(page) });
    expect(found.map((c) => c.colorSpace)).toEqual(['DeviceGray']);
    expect(unreadable).toEqual([1]);
  });
});

describe('analyzePdfSize', () => {
  it('gives exact sizes for a plain file', async () => {
    const image = stream('x'.repeat(5000), '/Type /XObject /Subtype /Image /Width 50 /Height 100 /BitsPerComponent 8 /ColorSpace /DeviceGray');
    const file = contentPdf(['/Im0 Do'], [image], '/XObject << /Im0 4 0 R >>');
    const report = await engine.analyzePdfSize(file);
    expect(report).toMatchObject({ totalFileBytes: file.length, approximate: false, warnings: [] });
    expect(report.categories[0].category).toBe('Images');
  });
  it('warns when unpacked object groups add up to more than the file', async () => {
    const doc = await PDFDocument.create();
    for (let i = 0; i < 300; i++) doc.addPage([100, 100]);
    const report = await engine.analyzePdfSize(await doc.save({ useObjectStreams: true }));
    expect(report.totalObjectBytes).toBeGreaterThan(report.totalFileBytes);
    expect(report.approximate).toBe(true);
    expect(report.warnings.join()).toMatch(/more than the file/i);
  });
});

describe('inspectPdfStructure', () => {
  function outlined(count: number, options: { loop?: boolean; nested?: boolean } = {}): Uint8Array {
    const extra = [`<< /Type /Outlines /First 5 0 R /Last ${4 + count} 0 R /Count ${count} >>`];
    for (let i = 1; i <= count; i++) {
      const next = i < count ? `/Next ${5 + i} 0 R` : options.loop ? '/Next 5 0 R' : '';
      extra.push(`<< /Title (Chapter ${i}) /Parent 4 0 R ${next} ${options.nested && i === 1 ? `/First ${5 + count} 0 R` : ''} >>`);
    }
    if (options.nested) extra.push(`<< /Title ${6 + count} 0 R /Parent 5 0 R >>`, '(Section 1.1)');
    return contentPdf([''], extra, '', '/Outlines 4 0 R');
  }
  it('lists three bookmarks, no form, not tagged', async () => {
    expect(await engine.inspectPdfStructure(outlined(3))).toMatchObject({
      outlineCount: 3, outlineTitles: ['Chapter 1', 'Chapter 2', 'Chapter 3'], nestedOutlineCount: 0, hasAcroForm: false, isTagged: false, pageCount: 1
    });
  });
  it('reads more than 100 bookmarks and counts those on lower levels', async () => {
    expect((await engine.inspectPdfStructure(outlined(150))).outlineCount).toBe(150);
    expect(await engine.inspectPdfStructure(outlined(2, { nested: true }))).toMatchObject({ outlineCount: 2, nestedOutlineCount: 1 });
  });
  it('ends when the bookmarks form a loop', async () => {
    expect((await engine.inspectPdfStructure(outlined(3, { loop: true }))).outlineCount).toBe(3);
  });
  it('says when a missing object cuts the list of bookmarks or form fields short', async () => {
    const cut = bytesOf(Buffer.from(outlined(3)).toString('latin1').replace('/Next 6 0 R', '/Next 99 0 R'));
    const report = await engine.inspectPdfStructure(cut);
    expect(report.outlineTitles).toEqual(['Chapter 1']);
    expect(report.warnings).toEqual([expect.stringMatching(/bookmark.*missing/i)]);
    const fields = contentPdf([''], ['<< /Fields [5 0 R 99 0 R] >>', '<< /FT /Tx /T (a) >>'], '', '/AcroForm 4 0 R');
    expect((await engine.inspectPdfStructure(fields)).warnings).toEqual([expect.stringMatching(/field.*missing/i)]);
    expect((await engine.inspectPdfStructure(outlined(3))).warnings).toEqual([]);
  });
  it('reads a title stored as a separate object', async () => {
    const file = contentPdf([''], ['<< /Type /Outlines /First 5 0 R >>', '<< /Title 6 0 R /Parent 4 0 R >>', '(Separate)'], '', '/Outlines 4 0 R');
    expect((await engine.inspectPdfStructure(file)).outlineTitles).toEqual(['Separate']);
  });
  it('counts form fields inside groups, not only the groups', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([300, 300]);
    for (const name of ['person.first', 'person.last', 'agree']) doc.getForm().createTextField(name).addToPage(page);
    expect((await engine.inspectPdfStructure(await doc.save())).acroFormFieldCount).toBe(3);
  });
});

describe('metadata, attachments and the full report', () => {
  const described = (info: string) => {
    const text = Buffer.from(contentPdf([''], [`<< ${info} >>`])).toString('latin1');
    return bytesOf(text.replace('/Root 1 0 R', '/Root 1 0 R /Info 4 0 R'));
  };
  it('keeps the other fields when a date is badly formed', async () => {
    for (const date of ['yesterday', 'D:20251399', 'D:20250231']) {
      const meta = await engine.inspectPdfMetadata(described(`/Title (Report) /CreationDate (${date})`));
      expect(meta).toMatchObject({ title: 'Report', creationDate: '' });
      expect(meta.warnings.join()).toContain(date);
    }
  });
  it('converts dates to UTC and says when the file gives no time zone', async () => {
    const meta = await engine.inspectPdfMetadata(described("/CreationDate (D:20250601120000+02'00') /ModDate (D:20250601120000)"));
    expect(meta).toMatchObject({ creationDate: '2025-06-01T10:00:00.000Z', modificationDate: '2025-06-01T12:00:00.000Z' });
    expect(meta.warnings).toHaveLength(1);
    expect(meta.warnings[0]).toMatch(/ModDate.*time zone/);
  });
  it('reads a UTF-8 title', async () => {
    // EF BB BF is the UTF-8 mark of PDF 2.0; C3 A9 is e acute.
    expect((await engine.inspectPdfMetadata(described('/Title (\xef\xbb\xbf\xc3\xa9t\xc3\xa9)'))).title).toBe('\u00e9t\u00e9');
  });
  it('ignores white space inside a hexadecimal title', async () => {
    for (const [title, expected] of [['<FEFF 00E9 0074 00E9>', '\u00e9t\u00e9'], ['<FEFF00E9\n007400E9>', '\u00e9t\u00e9'], ['<41 42 43>', 'ABC']]) {
      expect((await engine.inspectPdfMetadata(described(`/Title ${title}`))).title).toBe(expected);
    }
  });
  it('lists a file attached to a page as a comment, once and with its page', async () => {
    const extra = [
      '<< /Type /Annot /Subtype /FileAttachment /Rect [0 0 9 9] /FS 5 0 R >>',
      '<< /Type /Filespec /F (devis.xlsx) /EF << /F 6 0 R >> >>',
      stream('data', '/Type /EmbeddedFile'),
      '<< /Names [(devis.xlsx) 5 0 R] >>'
    ];
    const attached = (catalog = '') => bytesOf(Buffer.from(contentPdf(['', ''], extra, '', catalog)).toString('latin1').replace('/Contents 11 0 R', '/Annots [99 0 R 4 0 R] /Contents 11 0 R'));
    for (const file of [attached(), attached('/Names << /EmbeddedFiles 7 0 R >>')]) {
      const items = await engine.inspectPdfAttachments(file);
      expect(items).toMatchObject([{ name: 'devis.xlsx', sizeBytes: 4, pages: [2] }]);
      expect(Buffer.from(items[0].bytes).toString()).toBe('data');
      expect((await engine.inspectPdfOverview(file)).attachments).toHaveLength(1);
      expect((await engine.inspectPdfStructure(file)).hasEmbeddedFiles).toBe(true);
    }
    const gone = bytesOf(Buffer.from(attached()).toString('latin1').replace('/F 6 0 R', '/F 99 0 R'));
    await expect(engine.inspectPdfAttachments(gone)).rejects.toThrow(/devis\.xlsx.*damaged/i);
  });
  it('ends when the attachment list refers to itself', async () => {
    const file = contentPdf([''], ['<< /Kids [4 0 R] >>'], '', '/Names << /EmbeddedFiles 4 0 R >>');
    expect(await engine.inspectPdfAttachments(file)).toEqual([]);
  });
  it('returns the other parts when one part fails', async () => {
    const file = bytesOf(Buffer.from(contentPdf(['0 g'])).toString('latin1').replace('<<  /Length', '<< /Filter /FlateDecode /Length'));
    const report = await engine.inspectPdfOverview(file);
    expect(report.dimensions).toHaveLength(1);
    expect(report.fonts).toHaveLength(1);
    expect(report.colorSpaces).toBeNull();
    expect(report.warnings.join()).toMatch(/colour spaces.*page 1/i);
  });
  it('matches the separate operations', async () => {
    const file = await numbered(5);
    const report = await engine.inspectPdfOverview(file);
    expect(report.structure?.pageCount).toBe(5);
    expect(report.dimensions).toEqual(await engine.inspectPdfDimensions(file));
    expect(report.attachments).toEqual([]);
    expect(report.warnings).toEqual([]);
  });
});

describe('loading of pdf.js', () => {
  // Plain Node. The hook says every time the program asks for pdf.js.
  const script = `
    import { registerHooks } from 'node:module';
    registerHooks({ resolve(name, context, next) {
      if (name.startsWith('pdfjs-dist')) console.error('LOADS ' + name);
      try { return next(name, context); } catch (error) {
        if (!name.startsWith('.')) throw error;
        return next(name + '.ts', context);
      }
    } });
    const assembly = await import('./vendor/jellykit/engines/pdf-assembly.ts');
    const inspect = await import('./vendor/jellykit/engines/pdf-inspect-crypto.ts');
    const { PDFDocument, StandardFonts } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    doc.addPage([300, 300]).drawText('Page', { x: 20, y: 250, size: 12, font: await doc.embedFont(StandardFonts.Helvetica) });
    const file = await doc.save();
    await assembly.mergePdfs([{ bytes: file }, { bytes: file }]);
    await inspect.inspectPdfOverview(file);
    console.error('STEP-1');
    await inspect.extractPdfPagesText(file);
    await inspect.extractPdfPagesText(file);
    console.error('STEP-2');
  `;
  it('loads only for reading text, at the minified build, and once', async () => {
    const child = await promisify(execFile)(process.execPath, ['--input-type=module', '--eval', script]);
    const [before, after] = child.stderr.split('STEP-1');
    expect(before).not.toContain('LOADS');
    expect(after.match(/LOADS pdfjs-dist\/legacy\/build\/pdf\.min\.mjs/g)).toHaveLength(1);
  }, 30_000);
});

describe('standard output in Node', () => {
  // Plain Node, as a server runs it. The hook only adds the .ts that a bundler would resolve.
  const script = `
    import { registerHooks } from 'node:module';
    registerHooks({ resolve(name, context, next) {
      if (process.env.WITHOUT_CANVAS && name === '@napi-rs/canvas') throw new Error('not installed');
      try { return next(name, context); } catch (error) {
        if (!name.startsWith('.')) throw error;
        return next(name + '.ts', context);
      }
    } });
    const assembly = await import('./vendor/jellykit/engines/pdf-assembly.ts');
    const inspect = await import('./vendor/jellykit/engines/pdf-inspect-crypto.ts');
    const { PDFDocument, StandardFonts } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    for (const n of [1, 2]) doc.addPage([300, 300]).drawText('Page ' + n, { x: 20, y: 250, size: 12, font });
    const field = doc.getForm().createTextField('name');
    field.setText('Ada Lovelace');
    field.addToPage(doc.getPage(0), { x: 20, y: 150, width: 150, height: 20 });
    const sample = await doc.save();
    const { bytes } = await assembly.flattenPdfForms(sample);
    const pages = await inspect.extractPdfPagesText(await assembly.mergePdfs([{ bytes }, { bytes }]));
    await inspect.inspectPdfOverview(sample);
    const bad = Buffer.from(Buffer.from(sample).toString('latin1').replace(/startxref\\s+\\d+/, 'startxref 7'), 'latin1');
    await inspect.extractPdfPagesText(new Uint8Array(bad)).catch(() => {});
    await inspect.extractPdfPagesText(sample.slice(0, 900)).catch(() => {});
    console.error('READ ' + pages.length + ' ' + pages[0].text.includes('Ada Lovelace'));
  `;
  it.each([['with', {}], ['without', { WITHOUT_CANVAS: '1' }]])('stays empty while both engines load and run, %s the optional canvas package', async (_name, env) => {
    const child = await promisify(execFile)(process.execPath, ['--input-type=module', '--eval', script], { env: { ...process.env, ...env } });
    expect(child.stderr).toContain('READ 4 true');
    expect(child.stdout).toBe('');
  }, 30_000);
});
