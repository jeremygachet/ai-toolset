import { encryptPDF } from '@pdfsmaller/pdf-encrypt-lite';
import { PDFDocument, PDFName, StandardFonts, degrees } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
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
    ['removePdfMetadata', engine.removePdfMetadata],
    ['inspectPdfAttachments', engine.inspectPdfAttachments],
    ['compressPdf', (b) => engine.compressPdf(b, 'lossless')],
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
  it('gives an empty file no reading time', async () => {
    expect((await engine.inspectPdfWords(contentPdf(['0 0 10 10 re f']))).readingTimeLabel).toBe('0 sec');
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
  it('names pages without text in files that have some', async () => {
    const mixed = contentPdf(['BT /F1 12 Tf 50 700 Td (a) Tj ET', '0 0 10 10 re f']);
    expect(await engine.comparePdfText(mixed, lines('a'))).toMatchObject({ leftPagesWithoutText: [2], rightPagesWithoutText: [] });
  });
});
