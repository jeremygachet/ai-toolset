import { diffLines, createTwoFilesPatch } from 'diff';
import {
  AlreadyEncryptedError,
  PasswordEncodingError,
  encryptPDF,
  type EncryptPDFOptions
} from '@pdfsmaller/pdf-encrypt-lite';
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  PDFStream,
  PDFString,
  StandardFonts,
  rgb
} from 'pdf-lib';
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import {
  checkPages,
  getPdfjsAssetConfig,
  getVisiblePage,
  loadReadablePdf,
  namesEncryption,
  parsePageRange,
  pdfjsLib,
  readCommandStream,
  readCommands,
  readStream,
  requireObject
} from './pdf-assembly';

interface PromiseWithResolversPolyfill<T> {
  promise: Promise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
}

// Node 20 compatibility for pdfjs-dist v4.10.38 Promise.withResolvers usage
const promiseCtor = Promise as unknown as {
  withResolvers?: <T>() => PromiseWithResolversPolyfill<T>;
};
if (typeof promiseCtor.withResolvers !== 'function') {
  promiseCtor.withResolvers = <T>() => {
    let resolve!: (value: T | PromiseLike<T>) => void;
    let reject!: (reason?: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  };
}

export class PdfPasswordError extends Error {
  readonly code: 'NEED_PASSWORD' | 'INCORRECT_PASSWORD';

  constructor(code: 'NEED_PASSWORD' | 'INCORRECT_PASSWORD', message: string) {
    super(message);
    this.name = 'PdfPasswordError';
    this.code = code;
  }
}

export interface PdfPermissionsOptions {
  allowPrinting: boolean;
  allowHighQualityPrint: boolean;
  allowModifying: boolean;
  allowCopying: boolean;
  allowAnnotating: boolean;
  allowFillingForms: boolean;
  allowExtraction: boolean;
  allowAssembly: boolean;
}

export const DEFAULT_PDF_PERMISSIONS: PdfPermissionsOptions = {
  allowPrinting: true,
  allowHighQualityPrint: true,
  allowModifying: true,
  allowCopying: true,
  allowAnnotating: true,
  allowFillingForms: true,
  allowExtraction: true,
  allowAssembly: true
};

export function configurePdfJsWorker(): void {
  pdfjsLib.GlobalWorkerOptions.workerSrc = getPdfjsAssetConfig().workerSrc;
}

export async function openPdfJsDocument(
  pdfBytes: Uint8Array,
  password?: string
): Promise<PDFDocumentProxy> {
  if (pdfBytes.length === 0) throw new Error('The PDF file is empty (0 bytes). Give a complete PDF file.');
  configurePdfJsWorker();
  const { workerSrc: _set, ...config } = getPdfjsAssetConfig();
  const initParams: Record<string, unknown> = {
    data: pdfBytes.slice(0),
    ...config,
    // Without this, a damaged page comes back empty and looks like a page without text.
    stopAtErrors: true
  };
  if (password !== undefined) {
    initParams.password = password;
  }

  try {
    return await pdfjsLib.getDocument(initParams as Parameters<typeof pdfjsLib.getDocument>[0])
      .promise;
  } catch (err) {
    if (err && typeof err === 'object' && 'name' in err && err.name === 'PasswordException') {
      const codeNum = 'code' in err ? Number((err as { code?: unknown }).code) : 1;
      const isIncorrect = codeNum === 2;
      throw new PdfPasswordError(
        isIncorrect ? 'INCORRECT_PASSWORD' : 'NEED_PASSWORD',
        isIncorrect
          ? 'Incorrect PDF password. Please verify the password and try again.'
          : 'This PDF is protected by a password and cannot be read. Give an unprotected copy of the file.'
      );
    }
    if (err && typeof err === 'object' && 'name' in err && err.name === 'InvalidPDFException') {
      throw new Error('This file is damaged or not a PDF. Give an intact PDF file.');
    }
    throw err;
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** idx;
  return `${idx === 0 ? value : value.toFixed(value >= 100 ? 0 : 1)} ${units[idx]}`;
}

export function downloadBytes(
  bytes: Uint8Array,
  filename: string,
  mime = 'application/pdf'
): void {
  const blob = new Blob([new Uint8Array(bytes)], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function decodePdfText(obj: unknown): string {
  if (obj instanceof PDFString || obj instanceof PDFHexString) {
    const bytes = obj.asBytes();
    // PDF 2.0 allows UTF-8 behind this mark; pdf-lib would read it as Latin text.
    if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return new TextDecoder('utf-8').decode(bytes);
    return obj.decodeText();
  }
  if (obj instanceof PDFName) {
    return obj.decodeText();
  }
  return obj ? String(obj) : '';
}

function normalizeEncryptOptions(
  ownerPassword?: string | null,
  perms: Partial<PdfPermissionsOptions> = {}
): EncryptPDFOptions {
  return {
    ownerPassword: ownerPassword || undefined,
    allowPrinting: perms.allowPrinting ?? true,
    allowHighQualityPrint: perms.allowHighQualityPrint ?? true,
    allowModifying: perms.allowModifying ?? true,
    allowCopying: perms.allowCopying ?? true,
    allowAnnotating: perms.allowAnnotating ?? true,
    allowFillingForms: perms.allowFillingForms ?? true,
    allowExtraction: perms.allowExtraction ?? true,
    allowAssembly: perms.allowAssembly ?? true
  };
}

function mapEncryptError(err: unknown): Error {
  if (err instanceof AlreadyEncryptedError || (err instanceof Error && err.name === 'AlreadyEncryptedError')) {
    return new Error(
      'This PDF already has an /Encrypt dictionary. Unlock or remove its password first.'
    );
  }
  if (err instanceof PasswordEncodingError || (err instanceof Error && err.name === 'PasswordEncodingError')) {
    return new Error(
      'Password contains characters outside PDFDocEncoding. Use standard ASCII/Latin-1 characters.'
    );
  }
  return err instanceof Error ? err : new Error('Failed to encrypt PDF.');
}

// ---------------------------------------------------------------------------
// 1. Sample PDF Builders (Offline Fixtures)
// ---------------------------------------------------------------------------

export async function createSamplePdf(
  variant: 'report' | 'deck' | 'metadata' | 'modified' = 'report'
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(
    variant === 'deck'
      ? 'Jellykit Local Presentation Deck'
      : variant === 'modified'
        ? 'Jellykit Q4 Engineering Summary (Revised)'
        : 'Jellykit Q4 Engineering Summary'
  );
  doc.setAuthor('Vishal Arora');
  doc.setSubject('Offline Browser PDF Processing & Inspection');
  doc.setKeywords(['jellykit', 'offline', 'pdf', 'local']);
  doc.setCreator('Jellykit Site Local Engine');
  doc.setProducer('pdf-lib + Jellykit');

  const xmpPayload = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/">
      <dc:title><rdf:Alt><rdf:li xml:lang="x-default">Jellykit Local Sample PDF</rdf:li></rdf:Alt></dc:title>
      <dc:creator><rdf:Seq><rdf:li>Vishal Arora</rdf:li></rdf:Seq></dc:creator>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
  const xmpStream = doc.context.flateStream(new TextEncoder().encode(xmpPayload), {
    Type: PDFName.of('Metadata'),
    Subtype: PDFName.of('XML')
  });
  doc.catalog.set(PDFName.of('Metadata'), doc.context.register(xmpStream));

  const helvetica = await doc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const courier = await doc.embedFont(StandardFonts.Courier);
  const times = await doc.embedFont(StandardFonts.TimesRoman);

  if (variant === 'deck') {
    const slides: Array<{ title: string; subtitle: string; bullets: string[]; accent: [number, number, number] }> = [
      {
        title: 'Jellykit Site: Offline First',
        subtitle: 'Slide 1 — Zero-Upload Browser Architecture',
        bullets: [
          'Every PDF tool runs strictly in local browser memory',
          'Supports keyboard navigation: Left, Right, Space, F',
          'Built-in presenter timer for live talks and reviews'
        ],
        accent: [1, 0.85, 0.3]
      },
      {
        title: 'Inspect, Compress & Protect',
        subtitle: 'Slide 2 — Pure TypeScript + WebAssembly Engines',
        bullets: [
          'RC4 128-bit user & owner permission encryption',
          'Stream-level size breakdown across fonts & images',
          'Visual pixel diff + line-by-line text comparison'
        ],
        accent: [0.43, 0.91, 0.72]
      },
      {
        title: 'Ready for Production',
        subtitle: 'Slide 3 — Export & Share Safely',
        bullets: [
          'Strip XMP & Info dictionary metadata in one click',
          'Extract and manage /EmbeddedFiles attachments',
          'Works completely offline as a PWA & Chrome Extension'
        ],
        accent: [0.5, 0.85, 1]
      }
    ];

    for (let idx = 0; idx < slides.length; idx++) {
      const s = slides[idx];
      const page = doc.addPage([842, 474]); // 16:9 landscape slide
      page.drawRectangle({
        x: 0,
        y: 0,
        width: 842,
        height: 474,
        color: rgb(0.96, 0.94, 0.91)
      });
      page.drawRectangle({
        x: 36,
        y: 380,
        width: 770,
        height: 62,
        color: rgb(s.accent[0], s.accent[1], s.accent[2]),
        borderColor: rgb(0.07, 0.07, 0.07),
        borderWidth: 2
      });
      page.drawText(s.title, { x: 52, y: 402, size: 24, font: helveticaBold, color: rgb(0.07, 0.07, 0.07) });
      page.drawText(s.subtitle, { x: 40, y: 342, size: 15, font: helveticaBold, color: rgb(0.25, 0.25, 0.25) });
      s.bullets.forEach((b, bIdx) => {
        page.drawText(`•  ${b}`, {
          x: 52,
          y: 282 - bIdx * 42,
          size: 16,
          font: helvetica,
          color: rgb(0.07, 0.07, 0.07)
        });
      });
      page.drawText(`Slide ${idx + 1} of ${slides.length}`, {
        x: 710,
        y: 28,
        size: 11,
        font: courier,
        color: rgb(0.3, 0.3, 0.3)
      });
    }
    return doc.save();
  }

  // Page 1: A4 Portrait Report
  const p1 = doc.addPage([595.28, 841.89]);
  p1.drawRectangle({
    x: 42,
    y: 720,
    width: 511,
    height: 74,
    color: rgb(1, 0.85, 0.3),
    borderColor: rgb(0.07, 0.07, 0.07),
    borderWidth: 2
  });
  p1.drawText(
    variant === 'modified'
      ? 'JELLYKIT ENGINEERING REPORT (REV B)'
      : 'JELLYKIT ENGINEERING REPORT',
    { x: 58, y: 752, size: 18, font: helveticaBold, color: rgb(0.07, 0.07, 0.07) }
  );
  p1.drawText('Local Browser PDF Inspection & Encryption Fixture', {
    x: 58,
    y: 732,
    size: 11,
    font: courier,
    color: rgb(0.15, 0.15, 0.15)
  });

  const bodyLinesP1 =
    variant === 'modified'
      ? [
          '1. Executive Summary',
          'All document pipelines run 100% locally in browser memory.',
          'Latency dropped by 42% after enabling worker-based rendering.',
          'Compression presets include Screen 72dpi, Ebook 150dpi, and Lossless.',
          'Zero telemetry or server uploads occur during inspection.'
        ]
      : [
          '1. Executive Summary',
          'All document pipelines run 100% locally in browser memory.',
          'Compression presets include Screen 72dpi, Ebook 150dpi, and Lossless.',
          'Password protection uses RC4 128-bit permission flags.',
          'Zero telemetry or server uploads occur during inspection.'
        ];

  bodyLinesP1.forEach((line, i) => {
    p1.drawText(line, {
      x: 48,
      y: 668 - i * 26,
      size: i === 0 ? 14 : 11.5,
      font: i === 0 ? helveticaBold : times,
      color: rgb(0.08, 0.08, 0.08)
    });
  });

  // Page 2: US Letter Landscape (for page-dimensions & word-counter variety)
  const p2 = doc.addPage([792, 612]);
  p2.drawRectangle({
    x: 42,
    y: 520,
    width: 708,
    height: 48,
    color: rgb(0.43, 0.91, 0.72),
    borderColor: rgb(0.07, 0.07, 0.07),
    borderWidth: 2
  });
  p2.drawText('PAGE 2 — METRICS, FONTS & ATTACHMENTS', {
    x: 58,
    y: 538,
    size: 15,
    font: helveticaBold,
    color: rgb(0.07, 0.07, 0.07)
  });
  p2.drawText(
    variant === 'modified'
      ? 'Updated benchmark figures confirm offline rendering stability across desktop and extension targets.'
      : 'Benchmark figures confirm offline rendering stability across desktop and extension targets.',
    { x: 48, y: 472, size: 12, font: helvetica, color: rgb(0.1, 0.1, 0.1) }
  );
  p2.drawText('Monospace Audit Token: JK-M93-LOCAL-VERIFIED', {
    x: 48,
    y: 432,
    size: 11,
    font: courier,
    color: rgb(0.2, 0.2, 0.2)
  });

  await doc.attach(
    new TextEncoder().encode(
      JSON.stringify({ generatedBy: 'Jellykit Site', localOnly: true, variant }, null, 2)
    ),
    'manifest-sample.json',
    { mimeType: 'application/json', description: 'Sample JSON attachment' }
  );

  return doc.save();
}

export async function createSampleEncryptedPdf(
  userPassword = 'jellykit',
  ownerPassword = 'jellykit-owner'
): Promise<Uint8Array> {
  const base = await createSamplePdf('report');
  return encryptPDF(base, userPassword, {
    ownerPassword,
    allowPrinting: true,
    allowCopying: false,
    allowModifying: false
  });
}

// ---------------------------------------------------------------------------
// 2. Password & Permissions (pdf-protect, pdf-restrict, pdf-unlock, pdf-change-password)
// ---------------------------------------------------------------------------

export async function protectPdf(
  pdfBytes: Uint8Array,
  userPassword: string,
  options: {
    ownerPassword?: string | null;
    permissions?: Partial<PdfPermissionsOptions>;
  } = {}
): Promise<Uint8Array> {
  if (!userPassword) {
    throw new Error('User open password is required to password-protect a PDF.');
  }
  try {
    return await encryptPDF(
      pdfBytes,
      userPassword,
      normalizeEncryptOptions(options.ownerPassword, options.permissions)
    );
  } catch (err) {
    throw mapEncryptError(err);
  }
}

export async function restrictPdf(
  pdfBytes: Uint8Array,
  ownerPassword: string,
  permissions: Partial<PdfPermissionsOptions>
): Promise<Uint8Array> {
  if (!ownerPassword) {
    throw new Error('Owner password is required to enforce PDF permission restrictions.');
  }
  try {
    return await encryptPDF(pdfBytes, '', normalizeEncryptOptions(ownerPassword, permissions));
  } catch (err) {
    throw mapEncryptError(err);
  }
}

export type PageRasterizer = (
  page: PDFPageProxy,
  scale: number
) => Promise<{ bytes: Uint8Array; format: 'png' | 'jpeg'; widthPt: number; heightPt: number }>;

async function defaultBrowserRasterizer(
  page: PDFPageProxy,
  scale: number,
  jpegQuality?: number
): Promise<{ bytes: Uint8Array; format: 'png' | 'jpeg'; widthPt: number; heightPt: number }> {
  const baseVp = page.getViewport({ scale: 1 });
  const renderVp = page.getViewport({ scale });
  if (typeof document === 'undefined') {
    throw new Error('Canvas rendering requires a browser DOM context.');
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(renderVp.width));
  canvas.height = Math.max(1, Math.round(renderVp.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to acquire 2D canvas context for PDF rendering.');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: renderVp }).promise;

  const mime = jpegQuality !== undefined ? 'image/jpeg' : 'image/png';
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Canvas image encoding failed.'))),
      mime,
      jpegQuality
    );
  });
  return {
    bytes: new Uint8Array(await blob.arrayBuffer()),
    format: jpegQuality !== undefined ? 'jpeg' : 'png',
    widthPt: baseVp.width,
    heightPt: baseVp.height
  };
}

export async function unlockPdf(
  pdfBytes: Uint8Array,
  password: string,
  options: { scale?: number; rasterizer?: PageRasterizer } = {}
): Promise<{ bytes: Uint8Array; wasEncrypted: boolean; pageCount: number }> {
  // Fast path: if unencrypted, copy pages cleanly via pdf-lib without rasterizing
  try {
    const plain = await loadReadablePdf(pdfBytes, { pagesCheckedLater: true });
    checkPages(plain, plain.getPageIndices());
    const out = await PDFDocument.create();
    const pages = await out.copyPages(plain, plain.getPageIndices());
    for (const p of pages) out.addPage(p);
    const bytes = await out.save();
    return { bytes, wasEncrypted: false, pageCount: pages.length };
  } catch (error) {
    if (!namesEncryption(pdfBytes)) throw error;
    // Encrypted — authenticate via pdfjs-dist
  }

  const pdfDoc = await openPdfJsDocument(pdfBytes, password);
  const scale = options.scale ?? 2;
  const rasterize = options.rasterizer ?? ((p, s) => defaultBrowserRasterizer(p, s));

  try {
    const unlocked = await PDFDocument.create();
    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const rendered = await rasterize(page, scale);
      const pdfPage = unlocked.addPage([rendered.widthPt, rendered.heightPt]);
      const embedded =
        rendered.format === 'jpeg'
          ? await unlocked.embedJpg(rendered.bytes)
          : await unlocked.embedPng(rendered.bytes);
      pdfPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: rendered.widthPt,
        height: rendered.heightPt
      });
    }
    const bytes = await unlocked.save();
    return { bytes, wasEncrypted: true, pageCount: pdfDoc.numPages };
  } finally {
    await pdfDoc.destroy();
  }
}

export async function changePdfPassword(
  pdfBytes: Uint8Array,
  options: {
    oldPassword?: string;
    newUserPassword: string;
    newOwnerPassword?: string;
    permissions?: Partial<PdfPermissionsOptions>;
    rasterizer?: PageRasterizer;
  }
): Promise<{ bytes: Uint8Array; wasEncrypted: boolean; pageCount: number }> {
  if (!options.newUserPassword && !options.newOwnerPassword) {
    throw new Error('Provide a new user password or owner password.');
  }
  const unlocked = await unlockPdf(pdfBytes, options.oldPassword ?? '', {
    scale: 2,
    rasterizer: options.rasterizer
  });
  try {
    const encrypted = await encryptPDF(
      unlocked.bytes,
      options.newUserPassword,
      normalizeEncryptOptions(options.newOwnerPassword, options.permissions)
    );
    return {
      bytes: encrypted,
      wasEncrypted: unlocked.wasEncrypted,
      pageCount: unlocked.pageCount
    };
  } catch (err) {
    throw mapEncryptError(err);
  }
}

// ---------------------------------------------------------------------------
// 3. Compression (pdf-compress)
// ---------------------------------------------------------------------------

export type CompressPreset = 'screen' | 'ebook' | 'lossless';

export interface CompressPdfResult {
  bytes: Uint8Array;
  originalBytes: number;
  compressedBytes: number;
  savingsPct: number;
  pageCount: number;
  mode: CompressPreset;
}

export async function compressPdf(
  pdfBytes: Uint8Array,
  preset: CompressPreset = 'ebook',
  options: { dpi?: number; jpegQuality?: number; pruneMetadata?: boolean; rasterizer?: PageRasterizer } = {}
): Promise<CompressPdfResult> {
  const originalBytes = pdfBytes.byteLength;

  if (preset === 'lossless') {
    const doc = await loadReadablePdf(pdfBytes, { updateMetadata: false, pagesCheckedLater: true });
    checkPages(doc, doc.getPageIndices());
    if (options.pruneMetadata !== false && doc.catalog.has(PDFName.of('Metadata'))) {
      const ref = doc.catalog.get(PDFName.of('Metadata'));
      doc.catalog.delete(PDFName.of('Metadata'));
      if (ref instanceof PDFRef) doc.context.delete(ref);
    }
    const bytes = await doc.save({ useObjectStreams: true, addDefaultPage: false });
    const compressedBytes = bytes.byteLength;
    const savingsPct =
      originalBytes > 0 ? Math.round(((originalBytes - compressedBytes) / originalBytes) * 1000) / 10 : 0;
    return {
      bytes,
      originalBytes,
      compressedBytes,
      savingsPct,
      pageCount: doc.getPageCount(),
      mode: preset
    };
  }

  const targetDpi = options.dpi ?? (preset === 'screen' ? 72 : 150);
  const quality = options.jpegQuality ?? (preset === 'screen' ? 0.62 : 0.8);
  const scale = targetDpi / 72;
  const pdfDoc = await openPdfJsDocument(pdfBytes);

  try {
    const out = await PDFDocument.create();
    const rasterize =
      options.rasterizer ?? ((p, s) => defaultBrowserRasterizer(p, s, quality));
    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const rendered = await rasterize(page, scale);
      const pdfPage = out.addPage([rendered.widthPt, rendered.heightPt]);
      const img =
        rendered.format === 'jpeg'
          ? await out.embedJpg(rendered.bytes)
          : await out.embedPng(rendered.bytes);
      pdfPage.drawImage(img, {
        x: 0,
        y: 0,
        width: rendered.widthPt,
        height: rendered.heightPt
      });
    }
    const bytes = await out.save({ useObjectStreams: true });
    const compressedBytes = bytes.byteLength;
    const savingsPct =
      originalBytes > 0 ? Math.round(((originalBytes - compressedBytes) / originalBytes) * 1000) / 10 : 0;
    return {
      bytes,
      originalBytes,
      compressedBytes,
      savingsPct,
      pageCount: pdfDoc.numPages,
      mode: preset
    };
  } finally {
    await pdfDoc.destroy();
  }
}

// ---------------------------------------------------------------------------
// 4. Text Extraction, Word Counter, Viewer Search & Compare
// ---------------------------------------------------------------------------

export interface PageTextMetrics {
  pageNumber: number;
  /** Number of pages in the document, whichever pages were read. */
  pageCount: number;
  text: string;
  words: number;
  characters: number;
  charactersNoSpaces: number;
  lines: number;
  readingTimeSec: number;
  /** False for an encrypted file: damage that changes or shortens its text cannot be detected. */
  integrityChecked: boolean;
}

/** An unreadable page is an error, unless `onUnreadablePage` is given: then it is reported there and left out of the result. */
export interface UnreadablePageOptions {
  onUnreadablePage?: (pageNumber: number, message: string) => void;
}

export interface PdfWordCountReport {
  pageCount: number;
  totalWords: number;
  totalCharacters: number;
  totalCharactersNoSpaces: number;
  totalLines: number;
  readingTimeLabel: string;
  pages: PageTextMetrics[];
  /** Pages on which no text was found, such as scans. */
  pagesWithoutText: number[];
  /** Pages left out of every count because they are damaged. */
  unreadablePages: number[];
  integrityChecked: boolean;
  fullText: string;
}

function formatReadingTime(totalWords: number): string {
  const seconds = totalWords === 0 ? 0 : Math.max(1, Math.round((totalWords / 200) * 60));
  if (seconds < 60) return `${seconds} sec`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem === 0 ? `${mins} min` : `${mins}m ${rem}s`;
}

interface TextPiece {
  str: string;
  dir: string;
  transform: number[];
  width: number;
  height: number;
  hasEOL: boolean;
}

/**
 * pdf.js already turns gaps into spaces from the positions of the characters.
 * What it leaves open is a jump back to a place before the previous piece.
 */
function jumpsBack(previous: TextPiece, next: TextPiece): boolean {
  const [a, b, , , x, y] = previous.transform;
  const scale = Math.hypot(a, b);
  if (!scale || !previous.width || !next.width) return false;
  const start = ((next.transform[4] - x) * a + (next.transform[5] - y) * b) / scale;
  const gap = -(start + next.width);
  if (gap < -0.1 * scale) return false;
  // In right-to-left text, the next piece of the same word is on the left.
  return !(previous.dir === 'rtl' && next.dir === 'rtl' && gap < 0.15 * scale);
}

function joinTextPieces(pieces: TextPiece[]): string {
  let text = '';
  let previous: TextPiece | null = null;
  for (const piece of pieces) {
    if (previous && piece.str && !/\s$/.test(text) && !/^\s/.test(piece.str) && jumpsBack(previous, piece)) {
      text += ' ';
    }
    text += piece.str;
    if (piece.str) previous = piece;
    if (piece.hasEOL) {
      text += '\n';
      previous = null;
    }
  }
  return text;
}

/** Characters as a reader sees them: an accented letter or an emoji is one. */
function countCharacters(text: string): number {
  return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].length;
}

export async function extractPdfPagesText(
  pdfBytes: Uint8Array,
  password?: string,
  options: { pages?: string } & UnreadablePageOptions = {}
): Promise<PageTextMetrics[]> {
  const pdfDoc = await openPdfJsDocument(pdfBytes, password);
  try {
    // pdf.js leaves out text it cannot show and reads damaged data as far as it can. Only an unencrypted file can be checked.
    let checked: PDFDocument | null = null;
    try {
      checked = await loadReadablePdf(pdfBytes, { updateMetadata: false, pagesCheckedLater: true });
    } catch (error) {
      if (!namesEncryption(pdfBytes)) throw error;
    }
    if (checked && checked.getPageCount() !== pdfDoc.numPages) {
      throw new Error(
        `This PDF is damaged: it says that it has ${pdfDoc.numPages} page(s), but ${checked.getPageCount()} were found. Give an intact PDF file.`
      );
    }
    const { indices } = parsePageRange(options.pages ?? 'all', pdfDoc.numPages);
    const damaged = new Map<number, string>();
    if (checked) checkPages(checked, indices, (pageNumber, message) => damaged.set(pageNumber, message));
    const pages: PageTextMetrics[] = [];
    for (const index of indices) {
      const pageNum = index + 1;
      let pieces: TextPiece[];
      try {
        if (damaged.has(pageNum)) throw new Error(damaged.get(pageNum));
        const page = await pdfDoc.getPage(pageNum);
        const content = await page.getTextContent({ disableNormalization: true } as Parameters<typeof page.getTextContent>[0]);
        pieces = content.items.filter((item) => 'str' in item);
      } catch (error) {
        reportUnreadablePage(
          options,
          pageNum,
          `The text of page ${pageNum} cannot be read: the file is damaged (${error instanceof Error ? error.message : String(error)}). Give an intact PDF file.`
        );
        continue;
      }
      const text = joinTextPieces(pieces)
        .replace(/[ \t]+\n/g, '\n')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();
      const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
      const characters = countCharacters(text);
      const charactersNoSpaces = countCharacters(text.replace(/\s+/g, ''));
      const lines = text ? text.split(/\r?\n/).length : 0;
      pages.push({
        pageNumber: pageNum,
        pageCount: pdfDoc.numPages,
        text,
        words,
        characters,
        charactersNoSpaces,
        lines,
        readingTimeSec: Math.round((words / 200) * 60),
        integrityChecked: checked !== null
      });
    }
    return pages;
  } finally {
    await pdfDoc.destroy();
  }
}

function reportUnreadablePage(options: UnreadablePageOptions, pageNumber: number, message: string): void {
  if (!options.onUnreadablePage) throw new Error(message);
  options.onUnreadablePage(pageNumber, message);
}

function listPagesWithoutText(pages: PageTextMetrics[]): number[] {
  return pages.filter((page) => !page.text).map((page) => page.pageNumber);
}

export async function inspectPdfWords(
  pdfBytes: Uint8Array,
  options: UnreadablePageOptions = {}
): Promise<PdfWordCountReport> {
  const unreadablePages: number[] = [];
  const pages = await extractPdfPagesText(pdfBytes, undefined, {
    onUnreadablePage: (pageNumber, message) => {
      reportUnreadablePage(options, pageNumber, message);
      unreadablePages.push(pageNumber);
    }
  });
  const totalWords = pages.reduce((s, p) => s + p.words, 0);
  const totalCharacters = pages.reduce((s, p) => s + p.characters, 0);
  const totalCharactersNoSpaces = pages.reduce((s, p) => s + p.charactersNoSpaces, 0);
  const totalLines = pages.reduce((s, p) => s + p.lines, 0);
  const fullText = pages.map((p) => `--- Page ${p.pageNumber} ---\n${p.text}`).join('\n\n');
  return {
    pageCount: pages.length + unreadablePages.length,
    totalWords,
    totalCharacters,
    totalCharactersNoSpaces,
    totalLines,
    readingTimeLabel: formatReadingTime(totalWords),
    pages,
    pagesWithoutText: listPagesWithoutText(pages),
    unreadablePages,
    integrityChecked: pages.every((page) => page.integrityChecked),
    fullText
  };
}

export interface PdfTextDiffPart {
  value: string;
  added: boolean;
  removed: boolean;
}

export interface PdfTextCompareResult {
  leftPages: number;
  rightPages: number;
  parts: PdfTextDiffPart[];
  addedLines: number;
  removedLines: number;
  unchangedLines: number;
  leftPagesWithoutText: number[];
  rightPagesWithoutText: number[];
  /** False when one of the files is encrypted: see PageTextMetrics. */
  integrityChecked: boolean;
  patch: string;
}

export async function comparePdfText(
  leftBytes: Uint8Array,
  rightBytes: Uint8Array
): Promise<PdfTextCompareResult> {
  const [left, right] = await Promise.all([
    extractPdfPagesText(leftBytes),
    extractPdfPagesText(rightBytes)
  ]);
  const empty = [left, right].flatMap((pages, i) => (pages.some((p) => p.text) ? [] : [i === 0 ? 'first' : 'second']));
  if (empty.length > 0) {
    throw new Error(
      `The ${empty.join(' and the ')} file ${empty.length > 1 ? 'have' : 'has'} no text to compare; it may be a scan. Run text recognition (OCR) on it first.`
    );
  }
  // Both texts end with a line break, so that an added line does not change the one before it.
  const leftText = `${left.map((p) => p.text).join('\n')}\n`;
  const rightText = `${right.map((p) => p.text).join('\n')}\n`;
  const raw = diffLines(leftText, rightText);

  let addedLines = 0;
  let removedLines = 0;
  let unchangedLines = 0;
  const parts: PdfTextDiffPart[] = raw.map((part) => {
    const count =
      part.count ??
      part.value.replace(/\n$/, '').split('\n').filter((l) => l.length > 0).length;
    if (part.added) addedLines += count;
    else if (part.removed) removedLines += count;
    else unchangedLines += count;
    return {
      value: part.value,
      added: Boolean(part.added),
      removed: Boolean(part.removed)
    };
  });

  return {
    leftPages: left.length,
    rightPages: right.length,
    parts,
    addedLines,
    removedLines,
    unchangedLines,
    leftPagesWithoutText: listPagesWithoutText(left),
    rightPagesWithoutText: listPagesWithoutText(right),
    integrityChecked: [...left, ...right].every((page) => page.integrityChecked),
    patch: createTwoFilesPatch('left.pdf.txt', 'right.pdf.txt', leftText, rightText, '', '')
  };
}

export interface PixelDiffResult {
  diffData: Uint8ClampedArray;
  changedPixels: number;
  totalPixels: number;
  diffPercent: number;
}

export function computePixelDiffImageData(
  dataA: Uint8ClampedArray,
  dataB: Uint8ClampedArray,
  width: number,
  height: number,
  threshold = 18
): PixelDiffResult {
  const totalPixels = Math.max(1, width * height);
  const diffData = new Uint8ClampedArray(totalPixels * 4);
  let changedPixels = 0;

  for (let i = 0; i < totalPixels; i++) {
    const idx = i * 4;
    const dr = Math.abs((dataA[idx] ?? 255) - (dataB[idx] ?? 255));
    const dg = Math.abs((dataA[idx + 1] ?? 255) - (dataB[idx + 1] ?? 255));
    const db = Math.abs((dataA[idx + 2] ?? 255) - (dataB[idx + 2] ?? 255));
    const delta = (dr + dg + db) / 3;
    if (delta > threshold) {
      changedPixels++;
      diffData[idx] = 255;
      diffData[idx + 1] = 68;
      diffData[idx + 2] = 94;
      diffData[idx + 3] = 255;
    } else {
      const luma = Math.round(
        0.299 * (dataA[idx] ?? 255) + 0.587 * (dataA[idx + 1] ?? 255) + 0.114 * (dataA[idx + 2] ?? 255)
      );
      const faded = Math.round(255 - (255 - luma) * 0.25);
      diffData[idx] = faded;
      diffData[idx + 1] = faded;
      diffData[idx + 2] = faded;
      diffData[idx + 3] = 255;
    }
  }

  return {
    diffData,
    changedPixels,
    totalPixels,
    diffPercent: Math.round((changedPixels / totalPixels) * 10000) / 100
  };
}

// ---------------------------------------------------------------------------
// 5. Structural, Version, Dimension, Font, Color Space & Size Inspectors
// ---------------------------------------------------------------------------

export interface PdfVersionInfo {
  headerVersion: string;
  catalogVersion: string | null;
  effectiveVersion: string;
  isEncrypted: boolean;
  isLinearized: boolean;
  /** null when the file's cross-reference pointer leads nowhere, so the answer is unknown. */
  hasXrefStream: boolean | null;
  hasEofMarker: boolean;
  fileSizeBytes: number;
}

function findXrefStream(pdfBytes: Uint8Array): boolean | null {
  const text = new TextDecoder('latin1').decode(pdfBytes);
  const pointer = [...text.matchAll(/startxref\s+(\d+)/g)].at(-1);
  if (!pointer) return null;
  // Offsets count from the header, which may follow other bytes.
  const section = text.slice(Number(pointer[1]) + Math.max(0, text.indexOf('%PDF-')));
  if (/^\s*\d+\s+\d+\s+obj\b/.test(section)) return true;
  if (!/^\s*xref\b/.test(section)) return null;
  return /\/XRefStm\b/.test(section.slice(section.indexOf('trailer')));
}

export async function inspectPdfVersion(pdfBytes: Uint8Array): Promise<PdfVersionInfo> {
  const headText = new TextDecoder('latin1').decode(pdfBytes.subarray(0, 2048));
  const tailText = new TextDecoder('latin1').decode(
    pdfBytes.subarray(Math.max(0, pdfBytes.byteLength - 2048))
  );
  const headerMatch = headText.match(/%PDF-(\d+\.\d+)/);
  const headerVersion = headerMatch ? headerMatch[1] : 'Unknown';
  const isLinearized = /\/Linearized\b/.test(headText);
  const hasXrefStream = findXrefStream(pdfBytes);
  const hasEofMarker = /%%EOF/.test(tailText);

  let catalogVersion: string | null = null;
  let isEncrypted = false;
  let doc: PDFDocument | null;
  try {
    doc = await loadReadablePdf(pdfBytes, { updateMetadata: false });
  } catch (error) {
    if (!namesEncryption(pdfBytes)) throw error;
    isEncrypted = true;
    // The version is not encrypted itself, but it can be inside an encrypted group.
    doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true, updateMetadata: false }).catch(() => null);
  }
  const catalog = doc?.catalog as PDFDict | undefined;
  const verObj = catalog?.lookup(PDFName.of('Version'));
  if (verObj instanceof PDFName) {
    catalogVersion = verObj.decodeText().replace(/^\//, '');
  }
  const effectiveVersion = !catalog
    ? 'Unknown'
    : catalogVersion && !(Number(headerVersion) > Number(catalogVersion))
      ? catalogVersion
      : headerVersion;

  return {
    headerVersion,
    catalogVersion,
    effectiveVersion,
    isEncrypted,
    isLinearized,
    hasXrefStream,
    hasEofMarker,
    fileSizeBytes: pdfBytes.byteLength
  };
}

export interface PdfPageSize {
  widthPt: number;
  heightPt: number;
  widthMm: number;
  heightMm: number;
  widthIn: number;
  heightIn: number;
  orientation: 'Portrait' | 'Landscape' | 'Square';
  paperFormat: string;
}

/** The size of the full page box, with the part that readers show in `visible`. */
export interface PdfPageDimensionItem extends PdfPageSize {
  pageNumber: number;
  rotation: number;
  visible: PdfPageSize;
}

function matchPaperFormat(widthPt: number, heightPt: number): string {
  const minDim = Math.min(widthPt, heightPt);
  const maxDim = Math.max(widthPt, heightPt);
  const presets: Array<{ name: string; w: number; h: number }> = [
    { name: 'A4', w: 595.28, h: 841.89 },
    { name: 'US Letter', w: 612, h: 792 },
    { name: 'US Legal', w: 612, h: 1008 },
    { name: 'A3', w: 841.89, h: 1190.55 },
    { name: 'A5', w: 419.53, h: 595.28 },
    { name: 'Tabloid', w: 792, h: 1224 },
    { name: '16:9 Slide', w: 474, h: 842 }
  ];
  for (const p of presets) {
    if (Math.abs(minDim - p.w) <= 6 && Math.abs(maxDim - p.h) <= 6) {
      return p.name;
    }
  }
  return 'Custom';
}

export async function inspectPdfDimensions(pdfBytes: Uint8Array): Promise<PdfPageDimensionItem[]> {
  const doc = await loadReadablePdf(pdfBytes, { updateMetadata: false });
  return doc.getPages().map((page, idx) => {
    const visible = getVisiblePage(page);
    const measure = (width: number, height: number): PdfPageSize => {
      const sideways = visible.rotation % 180 !== 0;
      const w = (sideways ? height : width) * visible.userUnit;
      const h = (sideways ? width : height) * visible.userUnit;
      return {
        widthPt: Math.round(w * 100) / 100,
        heightPt: Math.round(h * 100) / 100,
        widthMm: Math.round((w / 72) * 25.4 * 10) / 10,
        heightMm: Math.round((h / 72) * 25.4 * 10) / 10,
        widthIn: Math.round((w / 72) * 100) / 100,
        heightIn: Math.round((h / 72) * 100) / 100,
        orientation: Math.abs(w - h) < 1 ? 'Square' : w > h ? 'Landscape' : 'Portrait',
        paperFormat: matchPaperFormat(w, h)
      };
    };
    const full = page.getSize();
    return {
      pageNumber: idx + 1,
      ...measure(full.width, full.height),
      rotation: visible.rotation,
      visible: measure(visible.width, visible.height)
    };
  });
}

export interface PdfFontItem {
  name: string;
  baseName: string;
  subtype: string;
  encoding: string;
  isSubset: boolean;
  isEmbedded: boolean;
  pages: number[];
}

function collectFontsFromResources(
  doc: PDFDocument,
  resources: PDFDict | undefined,
  pageNum: number,
  fontMap: Map<string, PdfFontItem>,
  visited: Set<PDFRef>
): void {
  if (!resources) return;
  // A missing object would leave fonts out of the list, or call them not embedded.
  const present = (dict: PDFDict, key: PDFName, what: string) => {
    if (dict.has(key)) requireObject(doc, dict.get(key), what);
  };

  present(resources, PDFName.of('Font'), 'the list of fonts');
  const fontsDict = resources.lookupMaybe(PDFName.of('Font'), PDFDict);
  if (fontsDict) {
    for (const key of fontsDict.keys()) {
      present(fontsDict, key, `the font ${key.decodeText()}`);
      const fontObj = fontsDict.lookupMaybe(key, PDFDict);
      if (!fontObj) continue;
      const baseFontObj = fontObj.lookup(PDFName.of('BaseFont'));
      const rawName =
        baseFontObj instanceof PDFName
          ? baseFontObj.decodeText().replace(/^\//, '')
          : key.decodeText().replace(/^\//, '');
      const subsetMatch = rawName.match(/^[A-Z]{6}\+(.+)$/);
      const isSubset = Boolean(subsetMatch);
      const baseName = subsetMatch ? subsetMatch[1] : rawName;
      const subtypeObj = fontObj.lookup(PDFName.of('Subtype'));
      const subtype = subtypeObj instanceof PDFName ? subtypeObj.decodeText().replace(/^\//, '') : 'Unknown';

      const encObj = fontObj.lookup(PDFName.of('Encoding'));
      const encoding =
        encObj instanceof PDFName
          ? encObj.decodeText().replace(/^\//, '')
          : encObj
            ? 'Custom'
            : 'Default';

      let isEmbedded = false;
      present(fontObj, PDFName.of('FontDescriptor'), `the description of the font ${rawName}`);
      present(fontObj, PDFName.of('DescendantFonts'), `a part of the font ${rawName}`);
      const desc = fontObj.lookupMaybe(PDFName.of('FontDescriptor'), PDFDict);
      if (
        desc &&
        (desc.has(PDFName.of('FontFile')) ||
          desc.has(PDFName.of('FontFile2')) ||
          desc.has(PDFName.of('FontFile3')))
      ) {
        isEmbedded = true;
      }
      const descendants = fontObj.lookupMaybe(PDFName.of('DescendantFonts'), PDFArray);
      if (!isEmbedded && descendants && descendants.size() > 0) {
        const cidFont = requireObject(doc, descendants.get(0), `a part of the font ${rawName}`);
        if (cidFont instanceof PDFDict) {
          present(cidFont, PDFName.of('FontDescriptor'), `the description of the font ${rawName}`);
          const cidDesc = cidFont.lookupMaybe(PDFName.of('FontDescriptor'), PDFDict);
          if (
            cidDesc &&
            (cidDesc.has(PDFName.of('FontFile')) ||
              cidDesc.has(PDFName.of('FontFile2')) ||
              cidDesc.has(PDFName.of('FontFile3')))
          ) {
            isEmbedded = true;
          }
        }
      }

      const mapKey = [rawName, subtype, encoding, isEmbedded].join('::');
      const existing = fontMap.get(mapKey);
      if (existing) {
        if (!existing.pages.includes(pageNum)) existing.pages.push(pageNum);
      } else {
        fontMap.set(mapKey, {
          name: rawName,
          baseName,
          subtype,
          encoding,
          isSubset,
          isEmbedded,
          pages: [pageNum]
        });
      }
    }
  }

  present(resources, PDFName.of('XObject'), 'the list of images and forms');
  const xobjDict = resources.lookupMaybe(PDFName.of('XObject'), PDFDict);
  if (xobjDict) {
    for (const key of xobjDict.keys()) {
      const rawVal = xobjDict.get(key);
      if (rawVal instanceof PDFRef) {
        if (visited.has(rawVal)) continue;
        visited.add(rawVal);
      }
      const xobj = requireObject(doc, rawVal, `the image or form ${key.decodeText()}`);
      if (xobj instanceof PDFStream) {
        present(xobj.dict, PDFName.of('Resources'), `the resource list of the form ${key.decodeText()}`);
        const subRes = xobj.dict.lookupMaybe(PDFName.of('Resources'), PDFDict);
        if (subRes) {
          collectFontsFromResources(doc, subRes, pageNum, fontMap, visited);
        }
      }
    }
  }
}

export async function inspectPdfFonts(
  pdfBytes: Uint8Array,
  options: UnreadablePageOptions = {}
): Promise<PdfFontItem[]> {
  const doc = await loadReadablePdf(pdfBytes, { updateMetadata: false });
  const fontMap = new Map<string, PdfFontItem>();
  doc.getPages().forEach((page, idx) => {
    try {
      const entry = page.node.getInheritableAttribute(PDFName.of('Resources'));
      const res = entry && requireObject(doc, entry, 'the resource list');
      // A new set for each page: shared objects count for every page that uses them.
      if (res instanceof PDFDict) collectFontsFromResources(doc, res, idx + 1, fontMap, new Set<PDFRef>());
    } catch (error) {
      reportUnreadablePage(
        options,
        idx + 1,
        `The fonts of page ${idx + 1} cannot be listed: the file is damaged (${(error as Error).message}). Give an intact PDF file.`
      );
      // Without this, the list would give some of the fonts of this page.
      for (const [key, font] of fontMap) {
        font.pages = font.pages.filter((pageNumber) => pageNumber !== idx + 1);
        if (font.pages.length === 0) fontMap.delete(key);
      }
    }
  });
  return Array.from(fontMap.values()).sort((a, b) => a.baseName.localeCompare(b.baseName));
}

export interface PdfColorSpaceEntry {
  colorSpace: string;
  sources: string[];
  pages: number[];
}

function recordColorSpace(
  map: Map<string, PdfColorSpaceEntry>,
  name: string,
  source: string,
  pageNum: number
): void {
  const clean = name.replace(/^\//, '') || 'Unknown';
  const entry = map.get(clean);
  if (entry) {
    if (!entry.sources.includes(source)) entry.sources.push(source);
    if (!entry.pages.includes(pageNum)) entry.pages.push(pageNum);
  } else {
    map.set(clean, { colorSpace: clean, sources: [source], pages: [pageNum] });
  }
}

function extractColorSpaceName(doc: PDFDocument, val: unknown): string {
  const resolved = requireObject(doc, val, 'a colour space');
  if (resolved instanceof PDFName) return resolved.decodeText();
  if (resolved instanceof PDFArray && resolved.size() > 0) {
    const first = doc.context.lookup(resolved.get(0));
    if (first instanceof PDFName) return first.decodeText();
  }
  return 'Custom';
}

function damagedPageError(pageNumber: number, error: unknown): Error {
  return new Error(
    `The content of page ${pageNumber} cannot be read: the file is damaged (${error instanceof Error ? error.message : String(error)}). Give an intact PDF file.`
  );
}

/** The drawing commands of a page whose content was found to be intact. */
function readPageContent(doc: PDFDocument, pageNumber: number): string {
  const contents = doc.getPage(pageNumber - 1).node.Contents();
  const streams = contents instanceof PDFArray ? contents.asArray().map((ref) => doc.context.lookup(ref)) : [contents];
  return streams.map((item) => (item instanceof PDFStream ? readCommandStream(item) : '')).join('\n');
}

const COMMAND_COLOR_SPACES: Record<string, string> = {
  rg: 'DeviceRGB',
  RG: 'DeviceRGB',
  k: 'DeviceCMYK',
  K: 'DeviceCMYK',
  g: 'DeviceGray',
  G: 'DeviceGray'
};
const INLINE_COLOR_SPACES: Record<string, string> = {
  RGB: 'DeviceRGB',
  CMYK: 'DeviceCMYK',
  G: 'DeviceGray',
  I: 'Indexed'
};

/** Follows the drawing commands of a page into the forms, images, patterns and shadings they use. */
function collectUsedColorSpaces(
  doc: PDFDocument,
  content: string,
  resources: PDFDict | undefined,
  record: (name: string, source: string) => void,
  visited: Set<unknown>
): void {
  const find = (category: string, name: string) =>
    resources?.lookupMaybe(PDFName.of(category), PDFDict)?.lookup(PDFName.of(name));
  const named = (name: string) => {
    if (/^(?:Device(?:Gray|RGB|CMYK)|Pattern)$/.test(name)) return name;
    const value = find('ColorSpace', name) ?? (name in INLINE_COLOR_SPACES ? undefined : PDFName.of(name));
    return value ? extractColorSpaceName(doc, value) : INLINE_COLOR_SPACES[name];
  };
  const enter = (stream: PDFStream) => {
    if (visited.has(stream)) return;
    visited.add(stream);
    const own = stream.dict.lookupMaybe(PDFName.of('Resources'), PDFDict) ?? resources;
    collectUsedColorSpaces(doc, readCommandStream(stream), own, record, visited);
  };
  const recordShading = (shading: unknown) => {
    const dict = shading instanceof PDFStream ? shading.dict : shading;
    const space = dict instanceof PDFDict ? dict.get(PDFName.of('ColorSpace')) : undefined;
    if (space) record(extractColorSpaceName(doc, space), 'Shading');
  };

  readCommands(content, (command, names) => {
    const name = names.at(-1);
    if (Object.hasOwn(COMMAND_COLOR_SPACES, command)) {
      record(COMMAND_COLOR_SPACES[command], 'Vector Operator');
    } else if (command === 'BI') {
      const key = names.findIndex((entry) => entry === 'CS' || entry === 'ColorSpace');
      if (key >= 0 && names[key + 1]) record(named(names[key + 1]), 'Inline Image');
    } else if (name === undefined) {
      return;
    } else if (command === 'cs' || command === 'CS') {
      record(named(name), 'Vector Operator');
    } else if (command === 'sh') {
      recordShading(find('Shading', name));
    } else if (command === 'scn' || command === 'SCN') {
      const pattern = find('Pattern', name);
      if (pattern instanceof PDFStream) enter(pattern);
      else if (pattern instanceof PDFDict) recordShading(pattern.lookup(PDFName.of('Shading')));
    } else if (command === 'Do') {
      const xobj = find('XObject', name);
      if (!(xobj instanceof PDFStream)) return;
      const subtype = xobj.dict.lookup(PDFName.of('Subtype'));
      if (subtype === PDFName.of('Form')) enter(xobj);
      const cs = xobj.dict.get(PDFName.of('ColorSpace'));
      if (subtype === PDFName.of('Image') && cs) record(extractColorSpaceName(doc, cs), 'Image XObject');
    }
  });
}

/**
 * Lists the colour spaces each page uses. An unreadable page is an error, unless
 * `onUnreadablePage` is given: then it is reported there and the rest is returned.
 */
export async function inspectPdfColorSpaces(
  pdfBytes: Uint8Array,
  options: UnreadablePageOptions = {}
): Promise<PdfColorSpaceEntry[]> {
  const doc = await loadReadablePdf(pdfBytes, { updateMetadata: false });
  const map = new Map<string, PdfColorSpaceEntry>();

  doc.getPages().forEach((page, idx) => {
    const pageNum = idx + 1;
    const found: Array<[name: string, source: string]> = [];
    try {
      checkPages(doc, [idx], (_, message) => {
        throw new Error(message);
      });
      const res = page.node.Resources();
      const csDict = res?.lookupMaybe(PDFName.of('ColorSpace'), PDFDict);
      for (const k of csDict?.keys() ?? []) found.push([extractColorSpaceName(doc, csDict!.get(k)), 'Page Resource']);
      const content = readPageContent(doc, pageNum);
      collectUsedColorSpaces(doc, content, res, (name, source) => found.push([name, source]), new Set());
    } catch (error) {
      reportUnreadablePage(options, pageNum, damagedPageError(pageNum, error).message);
      return;
    }
    for (const [name, source] of found) recordColorSpace(map, name, source, pageNum);
  });

  return Array.from(map.values()).sort((a, b) => a.colorSpace.localeCompare(b.colorSpace));
}

export interface PdfSizeCategory {
  category: string;
  bytes: number;
  objectCount: number;
  percent: number;
}

export interface PdfSizeAnalysis {
  totalFileBytes: number;
  totalObjectBytes: number;
  overheadBytes: number;
  objectCount: number;
  categories: PdfSizeCategory[];
  /** True when the file holds compressed object groups, which are measured unpacked. */
  approximate: boolean;
  warnings: string[];
}

export async function analyzePdfSize(pdfBytes: Uint8Array): Promise<PdfSizeAnalysis> {
  const doc = await loadReadablePdf(pdfBytes, { updateMetadata: false });
  const buckets = new Map<string, { bytes: number; count: number }>();
  const addBucket = (cat: string, bytes: number) => {
    const cur = buckets.get(cat) ?? { bytes: 0, count: 0 };
    cur.bytes += bytes;
    cur.count += 1;
    buckets.set(cat, cur);
  };

  const indirect = doc.context.enumerateIndirectObjects();
  let totalObjectBytes = 0;

  for (const [, obj] of indirect) {
    const size = obj.sizeInBytes();
    totalObjectBytes += size;
    if (obj instanceof PDFStream) {
      const type = obj.dict.get(PDFName.of('Type'));
      const subtype = obj.dict.get(PDFName.of('Subtype'));
      const typeStr = type instanceof PDFName ? type.asString() : '';
      const subStr = subtype instanceof PDFName ? subtype.asString() : '';
      if (subStr === '/Image') addBucket('Images', size);
      else if (typeStr === '/Metadata') addBucket('Metadata & XMP', size);
      else if (typeStr === '/EmbeddedFile') addBucket('Embedded Files', size);
      else if (
        obj.dict.has(PDFName.of('Length1')) ||
        subStr === '/Type1C' ||
        subStr === '/CIDFontType0C' ||
        subStr === '/OpenType'
      ) {
        addBucket('Fonts', size);
      } else {
        addBucket('Page Content & Streams', size);
      }
    } else if (obj instanceof PDFDict) {
      const type = obj.get(PDFName.of('Type'));
      const typeStr = type instanceof PDFName ? type.asString() : '';
      if (typeStr === '/Font' || typeStr === '/FontDescriptor') addBucket('Fonts', size);
      else if (typeStr === '/Catalog' || typeStr === '/Pages' || typeStr === '/Page') {
        addBucket('Structure & Pages', size);
      } else {
        addBucket('Other Objects', size);
      }
    } else {
      addBucket('Other Objects', size);
    }
  }

  const totalFileBytes = pdfBytes.byteLength;
  const overheadBytes = Math.max(0, totalFileBytes - totalObjectBytes);
  if (overheadBytes > 0) {
    buckets.set('Header, XRef & Trailer', { bytes: overheadBytes, count: 1 });
  }

  const denom = Math.max(1, totalFileBytes);
  const categories: PdfSizeCategory[] = Array.from(buckets.entries())
    .map(([category, info]) => ({
      category,
      bytes: info.bytes,
      objectCount: info.count,
      percent: Math.round((info.bytes / denom) * 1000) / 10
    }))
    .sort((a, b) => b.bytes - a.bytes);

  return {
    totalFileBytes,
    totalObjectBytes,
    overheadBytes,
    objectCount: indirect.length,
    categories,
    approximate: /\/Type\s*\/ObjStm\b/.test(new TextDecoder('latin1').decode(pdfBytes)),
    warnings:
      totalObjectBytes > totalFileBytes
        ? [
            `Compressed object groups are measured unpacked, so the parts add up to more than the file: ${totalObjectBytes} bytes against ${totalFileBytes}.`
          ]
        : []
  };
}

export interface PdfStructureNode {
  label: string;
  detail: string;
  children?: PdfStructureNode[];
}

export interface PdfStructureReport {
  pageCount: number;
  objectCount: number;
  hasOutlines: boolean;
  /** Bookmarks of the top level; those below them are in nestedOutlineCount. */
  outlineCount: number;
  outlineTitles: string[];
  nestedOutlineCount: number;
  hasAcroForm: boolean;
  acroFormFieldCount: number;
  isTagged: boolean;
  hasXmpMetadata: boolean;
  hasEmbeddedFiles: boolean;
  tree: PdfStructureNode;
  /** Says when an object is missing, so that bookmarks or form fields are left out. */
  warnings: string[];
}

/** Counts the fields that hold a value: a group counts as the fields inside it. */
function countFormFields(fields: PDFArray, onMissing: () => void, visited = new Set<PDFDict>()): number {
  let count = 0;
  for (let i = 0; i < fields.size(); i++) {
    const field = fields.lookup(i);
    if (field === undefined) onMissing();
    if (!(field instanceof PDFDict) || visited.has(field)) continue;
    visited.add(field);
    const kids = field.lookupMaybe(PDFName.of('Kids'), PDFArray);
    // Kids without a name are the places where the same field is shown.
    const isGroup = kids?.asArray().some((_, at) => {
      const kid = kids.lookup(at);
      return kid instanceof PDFDict && kid.has(PDFName.of('T'));
    });
    count += isGroup ? countFormFields(kids!, onMissing, visited) : 1;
  }
  return count;
}

export async function inspectPdfStructure(pdfBytes: Uint8Array): Promise<PdfStructureReport> {
  const doc = await loadReadablePdf(pdfBytes, { updateMetadata: false });
  const catalog = doc.catalog;
  const indirect = doc.context.enumerateIndirectObjects();

  const outlinesDict = catalog.lookupMaybe(PDFName.of('Outlines'), PDFDict);
  const outlineTitles: string[] = [];
  let nestedOutlineCount = 0;
  const missing = new Set<string>();
  const follow = (dict: PDFDict, key: string): PDFDict | undefined => {
    const name = PDFName.of(key);
    if (dict.has(name) && dict.lookup(name) === undefined) missing.add('bookmarks');
    return dict.lookupMaybe(name, PDFDict);
  };
  // Each bookmark is read once, so a damaged list that loops still ends.
  const seenOutlines = new Set<PDFDict>();
  const levels: Array<{ parent: PDFDict; top: boolean }> = outlinesDict ? [{ parent: outlinesDict, top: true }] : [];
  for (let level = levels.pop(); level; level = levels.pop()) {
    let curr = follow(level.parent, 'First');
    while (curr && !seenOutlines.has(curr)) {
      seenOutlines.add(curr);
      if (level.top) outlineTitles.push(decodePdfText(curr.lookup(PDFName.of('Title'))));
      else nestedOutlineCount++;
      levels.push({ parent: curr, top: false });
      curr = follow(curr, 'Next');
    }
  }

  const acroDict = catalog.lookupMaybe(PDFName.of('AcroForm'), PDFDict);
  const acroFields = acroDict?.lookupMaybe(PDFName.of('Fields'), PDFArray);
  const acroFormFieldCount = acroFields ? countFormFields(acroFields, () => missing.add('form fields')) : 0;

  const isTagged = catalog.has(PDFName.of('StructTreeRoot'));
  const hasXmpMetadata = catalog.has(PDFName.of('Metadata'));
  const namesDict = catalog.lookupMaybe(PDFName.of('Names'), PDFDict);
  const hasEmbeddedFiles = Boolean(namesDict?.has(PDFName.of('EmbeddedFiles')));

  const pagesChildren: PdfStructureNode[] = doc.getPages().map((p, idx) => {
    const { width, height } = p.getSize();
    const annots = p.node.lookupMaybe(PDFName.of('Annots'), PDFArray);
    return {
      label: `Page ${idx + 1}`,
      detail: `${Math.round(width)}×${Math.round(height)} pt · ${annots ? annots.size() : 0} annotations`
    };
  });

  const tree: PdfStructureNode = {
    label: 'PDF Catalog (/Root)',
    detail: `${doc.getPageCount()} pages · ${indirect.length} indirect objects`,
    children: [
      {
        label: '/Pages Tree',
        detail: `${doc.getPageCount()} leaf page(s)`,
        children: pagesChildren
      },
      {
        label: '/Outlines (Bookmarks)',
        detail: outlinesDict ? `${outlineTitles.length} top-level item(s)` : 'None',
        children: outlineTitles.map((t) => ({ label: t, detail: 'Bookmark' }))
      },
      {
        label: '/AcroForm',
        detail: acroDict ? `${acroFormFieldCount} field(s)` : 'None'
      },
      {
        label: '/StructTreeRoot (Tagged PDF)',
        detail: isTagged ? 'Present' : 'Not tagged'
      },
      {
        label: '/Metadata (XMP)',
        detail: hasXmpMetadata ? 'XML stream present' : 'None'
      },
      {
        label: '/Names /EmbeddedFiles',
        detail: hasEmbeddedFiles ? 'Present' : 'None'
      }
    ]
  };

  return {
    pageCount: doc.getPageCount(),
    objectCount: indirect.length,
    hasOutlines: Boolean(outlinesDict),
    outlineCount: outlineTitles.length,
    outlineTitles,
    nestedOutlineCount,
    hasAcroForm: Boolean(acroDict),
    acroFormFieldCount,
    isTagged,
    hasXmpMetadata,
    hasEmbeddedFiles,
    tree,
    warnings: [...missing].map((what) => `Some ${what} are missing from the file, so the list of ${what} is incomplete.`)
  };
}

// ---------------------------------------------------------------------------
// 6. Metadata & Attachments (pdf-remove-metadata, pdf-attachments, pdf-inspector)
// ---------------------------------------------------------------------------

export interface PdfMetadataSnapshot {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate: string;
  modificationDate: string;
  hasXmpMetadata: boolean;
  xmpBytes: number;
  infoEntryCount: number;
  /** Dates that cannot be read, or that give no time zone. */
  warnings: string[];
}

export async function inspectPdfMetadata(pdfBytes: Uint8Array): Promise<PdfMetadataSnapshot> {
  const doc = await loadReadablePdf(pdfBytes, { updateMetadata: false });
  const xmpObj = doc.catalog.lookup(PDFName.of('Metadata'));
  const hasXmpMetadata = doc.catalog.has(PDFName.of('Metadata'));
  const xmpBytes = xmpObj instanceof PDFStream ? xmpObj.sizeInBytes() : 0;

  let infoEntryCount = 0;
  const infoRef = doc.context.trailerInfo.Info;
  const infoObj = infoRef ? doc.context.lookup(infoRef) : undefined;
  if (infoObj instanceof PDFDict) {
    infoEntryCount = infoObj.keys().length;
  }

  const warnings: string[] = [];
  const readText = (key: string) =>
    infoObj instanceof PDFDict ? decodePdfText(infoObj.lookup(PDFName.of(key))) : '';
  const readDate = (key: string): string => {
    const raw = readText(key);
    if (!raw) return '';
    let date: Date | undefined;
    try {
      date = PDFString.of(raw).decodeDate();
    } catch {
      // Reported below.
    }
    const day = Number(raw.match(/^D:\d{6}(\d{2})/)?.[1] ?? 1);
    const lastDay = new Date(Date.UTC(Number(raw.slice(2, 6)), Number(raw.slice(6, 8) || 1), 0)).getUTCDate();
    if (!date || Number.isNaN(date.getTime()) || day > lastDay) {
      warnings.push(`${key} is not a valid date: "${raw}".`);
      return '';
    }
    if (!/\d[Z+-]/.test(raw)) warnings.push(`${key} gives no time zone and is read as UTC: "${raw}".`);
    return date.toISOString();
  };

  return {
    title: readText('Title'),
    author: readText('Author'),
    subject: readText('Subject'),
    keywords: readText('Keywords'),
    creator: readText('Creator'),
    producer: readText('Producer'),
    creationDate: readDate('CreationDate'),
    modificationDate: readDate('ModDate'),
    hasXmpMetadata,
    xmpBytes,
    infoEntryCount,
    warnings
  };
}

export async function removePdfMetadata(pdfBytes: Uint8Array): Promise<{
  bytes: Uint8Array;
  before: PdfMetadataSnapshot;
  after: PdfMetadataSnapshot;
  removedFields: string[];
}> {
  const before = await inspectPdfMetadata(pdfBytes);
  const doc = await loadReadablePdf(pdfBytes, { updateMetadata: false });
  checkPages(doc, doc.getPageIndices());
  const removedFields: string[] = [];

  if (doc.catalog.has(PDFName.of('Metadata'))) {
    const metaRef = doc.catalog.get(PDFName.of('Metadata'));
    doc.catalog.delete(PDFName.of('Metadata'));
    if (metaRef instanceof PDFRef) doc.context.delete(metaRef);
    removedFields.push('XMP /Metadata');
  }

  const infoRef = doc.context.trailerInfo.Info;
  const infoObj = infoRef ? doc.context.lookup(infoRef) : undefined;
  if (infoObj instanceof PDFDict) {
    for (const k of [...infoObj.keys()]) {
      removedFields.push(k.decodeText().replace(/^\//, ''));
      infoObj.delete(k);
    }
  }
  if (infoRef instanceof PDFRef) {
    doc.context.delete(infoRef);
  }
  doc.context.trailerInfo.Info = undefined;

  const bytes = await doc.save({ useObjectStreams: false });
  const after = await inspectPdfMetadata(bytes);
  return { bytes, before, after, removedFields };
}

export interface PdfAttachmentItem {
  name: string;
  description: string;
  mimeType: string;
  sizeBytes: number;
  bytes: Uint8Array;
}

function collectNameTreeAttachments(
  doc: PDFDocument,
  node: PDFDict,
  out: PdfAttachmentItem[],
  visited = new Set<PDFDict>()
): void {
  if (visited.has(node)) return;
  visited.add(node);
  const namesArr = node.lookupMaybe(PDFName.of('Names'), PDFArray);
  if (namesArr) {
    for (let i = 0; i + 1 < namesArr.size(); i += 2) {
      const nameObj = doc.context.lookup(namesArr.get(i));
      const fileSpec = requireObject(doc, namesArr.get(i + 1), `the attachment "${decodePdfText(nameObj)}"`);
      if (!(fileSpec instanceof PDFDict)) continue;
      const efDict = fileSpec.lookupMaybe(PDFName.of('EF'), PDFDict);
      const ufName = fileSpec.lookup(PDFName.of('UF')) ?? fileSpec.lookup(PDFName.of('F'));
      const fileName = decodePdfText(ufName) || decodePdfText(nameObj) || `attachment-${out.length + 1}`;
      const entry = efDict?.get(PDFName.of('F')) ?? efDict?.get(PDFName.of('UF'));
      let bytes: Uint8Array = new Uint8Array(0);
      let mimeType = 'application/octet-stream';
      if (entry) {
        try {
          const streamObj = requireObject(doc, entry, 'its content');
          if (!(streamObj instanceof PDFStream)) throw new Error('it has no content');
          bytes = readStream(streamObj);
          const sub = streamObj.dict.get(PDFName.of('Subtype'));
          if (sub instanceof PDFName) {
            mimeType = sub.decodeText().replace(/^\//, '').replace(/#2F/gi, '/');
          }
        } catch (error) {
          throw new Error(`The attachment "${fileName}" is damaged: ${(error as Error).message}. Give an intact PDF file.`);
        }
      }
      const desc = decodePdfText(fileSpec.lookup(PDFName.of('Desc')));
      out.push({
        name: fileName,
        description: desc,
        mimeType,
        sizeBytes: bytes.byteLength,
        bytes
      });
    }
  }

  const kidsArr = node.lookupMaybe(PDFName.of('Kids'), PDFArray);
  if (kidsArr) {
    for (let i = 0; i < kidsArr.size(); i++) {
      const kid = doc.context.lookup(kidsArr.get(i));
      if (kid instanceof PDFDict) {
        collectNameTreeAttachments(doc, kid, out, visited);
      }
    }
  }
}

export async function inspectPdfAttachments(pdfBytes: Uint8Array): Promise<PdfAttachmentItem[]> {
  const doc = await loadReadablePdf(pdfBytes, { updateMetadata: false });
  const names = doc.catalog.lookupMaybe(PDFName.of('Names'), PDFDict);
  const ef = names?.lookupMaybe(PDFName.of('EmbeddedFiles'), PDFDict);
  if (!ef) return [];
  const items: PdfAttachmentItem[] = [];
  collectNameTreeAttachments(doc, ef, items);
  return items;
}

export async function addPdfAttachment(
  pdfBytes: Uint8Array,
  filename: string,
  fileBytes: Uint8Array,
  options: { mimeType?: string; description?: string } = {}
): Promise<Uint8Array> {
  const doc = await loadReadablePdf(pdfBytes, { updateMetadata: false, pagesCheckedLater: true });
  checkPages(doc, doc.getPageIndices());
  await doc.attach(fileBytes, filename, {
    mimeType: options.mimeType || 'application/octet-stream',
    description: options.description || ''
  });
  return doc.save();
}

/** A part that could not be read is null, and `warnings` says why. */
export interface PdfFullInspection {
  fileName: string;
  version: PdfVersionInfo | null;
  dimensions: PdfPageDimensionItem[] | null;
  metadata: PdfMetadataSnapshot | null;
  fonts: PdfFontItem[] | null;
  colorSpaces: PdfColorSpaceEntry[] | null;
  sizeAnalysis: PdfSizeAnalysis | null;
  structure: PdfStructureReport | null;
  attachments: PdfAttachmentItem[] | null;
  warnings: string[];
}

export async function inspectPdfOverview(
  pdfBytes: Uint8Array,
  fileName = 'document.pdf'
): Promise<PdfFullInspection> {
  // An encrypted, damaged or empty file is an error for the whole report.
  await loadReadablePdf(pdfBytes, { updateMetadata: false });
  const warnings: string[] = [];
  const read = async <T>(name: string, part: Promise<T>): Promise<T | null> => {
    try {
      return await part;
    } catch (error) {
      warnings.push(`The ${name} could not be read: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  };
  return {
    fileName,
    version: await read('version', inspectPdfVersion(pdfBytes)),
    dimensions: await read('page sizes', inspectPdfDimensions(pdfBytes)),
    metadata: await read('metadata', inspectPdfMetadata(pdfBytes)),
    fonts: await read('fonts', inspectPdfFonts(pdfBytes)),
    colorSpaces: await read('colour spaces', inspectPdfColorSpaces(pdfBytes)),
    sizeAnalysis: await read('file size analysis', analyzePdfSize(pdfBytes)),
    structure: await read('structure', inspectPdfStructure(pdfBytes)),
    attachments: await read('attachments', inspectPdfAttachments(pdfBytes)),
    warnings
  };
}

export { PDFNumber };
