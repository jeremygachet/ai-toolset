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
