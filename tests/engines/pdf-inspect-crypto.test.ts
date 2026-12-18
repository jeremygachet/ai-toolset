import { encryptPDF } from '@pdfsmaller/pdf-encrypt-lite';
import { PDFDocument, PDFName, StandardFonts, degrees } from 'pdf-lib';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { deflateSync } from 'node:zlib';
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
  it('writes no new file from a damaged one', async () => {
    const file = withPage2(changed(179));
    for (const run of [
      () => engine.compressPdf(file, 'lossless'),
      () => engine.removePdfMetadata(file),
      () => engine.unlockPdf(file, ''),
      () => engine.addPdfAttachment(file, 'a.txt', new Uint8Array(1))
    ]) await expect(run()).rejects.toThrow(/damaged.*page 2/i);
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
    const sample = await assembly.generateSamplePdf('with-form');
    const thumbnails = await assembly.renderPdfThumbnails(sample);
    const { bytes } = await assembly.flattenPdfForms(sample);
    const pages = await inspect.extractPdfPagesText(await assembly.mergePdfs([{ bytes }, { bytes }]));
    await inspect.inspectPdfOverview(sample);
    const bad = Buffer.from(Buffer.from(sample).toString('latin1').replace(/startxref\\s+\\d+/, 'startxref 7'), 'latin1');
    await inspect.extractPdfPagesText(new Uint8Array(bad)).catch(() => {});
    await inspect.extractPdfPagesText(sample.slice(0, 900)).catch(() => {});
    console.error('READ ' + pages.length + ' ' + thumbnails.length + ' ' + pages[0].text.includes('Ada Lovelace'));
  `;
  it.each([['with', {}], ['without', { WITHOUT_CANVAS: '1' }]])('stays empty while both engines load and run, %s the optional canvas package', async (_name, env) => {
    const child = await promisify(execFile)(process.execPath, ['--input-type=module', '--eval', script], { env: { ...process.env, ...env } });
    expect(child.stderr).toContain('READ 4 2 true');
    expect(child.stdout).toBe('');
  }, 30_000);
});
