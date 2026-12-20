import { diffLines, formatPatch, type StructuredPatchHunk } from 'diff';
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
  PDFNull,
  PDFNumber,
  PDFPage,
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
  if (obj instanceof PDFHexString && /[\0\s]/.test(obj.asString())) {
    // White space between the digits does not count (ISO 32000-1, 7.3.4.3), but pdf-lib reads it as digits.
    return decodePdfText(PDFHexString.of(obj.asString().replace(/[\0\s]+/g, '')));
  }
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
  /** False for an encrypted file: damage that changes or shortens its text, and fonts without a map to characters, cannot be detected. */
  integrityChecked: boolean;
  /** True when the file does not say which characters some letters of the page are: `text` then differs from what a reader sees. */
  hasUnidentifiedText: boolean;
  /** Says when the order or the letters of the text may differ from what a reader sees. */
  warnings: string[];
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
  /** The warnings of all pages: see PageTextMetrics. Unidentified text has one warning for all its pages. */
  warnings: string[];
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
  fontName: string;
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

const MIRRORED: Record<string, string> = {
  '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<', '\u00ab': '\u00bb', '\u00bb': '\u00ab'
};

// A number with the signs that join its digits. 066B and 066C are the Arabic signs for decimals and thousands, 060C is the comma.
const DIGIT = '[\\p{N}\\u066b\\u066c]';
const NUMBER = `${DIGIT}(?:[\\p{N}\\u066b\\u066c\\u060c.,:/-]*${DIGIT})?`;
const NUMBERS_AND_SIGNS = new RegExp(`${NUMBER}|[^\\p{N}\\u066b\\u066c]`, 'gu');
const NUMBERS_AT_ENDS = new RegExp(`^(${NUMBER})?(.*?)(${NUMBER})?$`, 'su');

/** pdf.js calls the digits 0660-0669 right-to-left, but not 06F0-06F9. Browsers mix both in one number. */
function readsRightToLeft(piece: TextPiece): boolean {
  return piece.dir === 'rtl' || (/[\u06f0-\u06f9]/.test(piece.str) && !/\p{L}/u.test(piece.str));
}

/** pdf.js changes the order of the parts of such a number: 1405/09/27 becomes 09/27/1405. The original order cannot be known. */
function mixesDigits(piece: TextPiece): boolean {
  const numbers = piece.dir === 'rtl' ? (piece.str.match(NUMBERS_AND_SIGNS) ?? []) : [];
  return numbers.some((text) => /[\u0660-\u0669]/.test(text) && /[0-9\u06f0-\u06f9]/.test(text) && /[\u060c.,:/-]/.test(text));
}

// The vowel marks of right-to-left scripts. Unicode calls FC5E-FC63, FCF2-FCF4 and FE70-FE7F letters, but they are marks in a form of their own.
const MARK = '(?:(?=\\p{M})[\\u0590-\\u08ff\\ufb1e]|[\\ufc5e-\\ufc63\\ufcf2-\\ufcf4\\ufe70-\\ufe72\\ufe74\\ufe76-\\ufe7f])';
const ONLY_MARKS = new RegExp(`^\\s*(?:${MARK}\\s*)+$`, 'u');
const FIRST_LETTER = new RegExp(`^\\s*.${MARK}*`, 'su');
const RIGHT_TO_LEFT_LETTER = /(?=\p{L})[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/u;

/** pdf.js calls the Hebrew letters that include their points (FB1D-FB4F) left-to-right, and gives them in the order from left to right. */
function readHebrewForms(piece: TextPiece): TextPiece {
  if (piece.dir === 'rtl' || !/[\ufb1d\ufb1f-\ufb4f]/.test(piece.str) || /[^\s\p{M}\ufb1d-\ufb4f]/u.test(piece.str)) return piece;
  return { ...piece, dir: 'rtl', str: [...piece.str].reverse().join('') };
}

/** Where `next` starts, measured from the start of `piece`: along its line and across it. */
function placeFrom(piece: TextPiece, next: TextPiece): { along: number; across: number; scale: number } {
  const [a, b, , , x, y] = piece.transform;
  const scale = Math.hypot(a, b);
  const dx = next.transform[4] - x;
  const dy = next.transform[5] - y;
  return { along: (dx * a + dy * b) / scale, across: (dy * a - dx * b) / scale, scale };
}

/** The transform of a piece, moved to where the piece ends. */
function endOf({ transform, width }: TextPiece): number[] {
  const [a, b, c, d, x, y] = transform;
  const scale = Math.hypot(a, b);
  return [a, b, c, d, x + (a * width) / scale, y + (b * width) / scale];
}

/** True for vowel marks alone, and for a glyph without a width that the file gives no character (pdf.js: U+0000). */
function isMark(piece: TextPiece): boolean {
  return ONLY_MARKS.test(piece.str) || (!piece.width && piece.str.includes('\0') && !/[^\s\0]/.test(piece.str));
}

/** How far a mark stands beside and above or below a piece, in font sizes. Infinity when it cannot belong to that piece. */
function distanceOfMark(mark: TextPiece, piece: TextPiece | undefined): { beside: number; above: number } {
  if (piece && RIGHT_TO_LEFT_LETTER.test(piece.str)) {
    const { along, across, scale } = placeFrom(piece, mark);
    const beside = Math.max(0, -along, along - piece.width) / scale;
    const above = Math.abs(across) / scale;
    if (beside <= 0.5 && above < 1) return { beside, above };
  }
  return { beside: Infinity, above: Infinity };
}

/**
 * Joins each piece that holds only vowel marks with the letter it stands over. Such a
 * piece has a place of its own, and pdf.js measures spaces and line ends from it as if it
 * were a letter: it must not count when the order of the letters and the gaps are read.
 */
function attachMarks(pieces: TextPiece[]): TextPiece[] {
  if (!pieces.some(isMark)) return pieces;
  const result: TextPiece[] = [];
  let i = 0;
  while (i < pieces.length) {
    // The marks and spaces between two other pieces. A line can also end in an empty piece.
    const group: TextPiece[] = [];
    while (i < pieces.length && !group.at(-1)?.hasEOL && (!pieces[i].str.trim() || isMark(pieces[i]))) group.push(pieces[i++]);
    const endsLine = group.at(-1)?.hasEOL ?? false;
    const before = result.at(-1)?.hasEOL ? undefined : result.at(-1);
    const next = pieces[i++] as TextPiece | undefined;
    const along = before && next ? placeFrom(before, next).along : 0;
    // Drawn from left to right, a mark comes before its letter; drawn in reading order, it comes after.
    const fromLeft = along >= 0;
    const onBefore: string[] = [];
    const onNext: string[] = [];
    const rest: TextPiece[] = [];
    let spaceInFile = false;
    for (const piece of group) {
      const toBefore = distanceOfMark(piece, before);
      const toNext = distanceOfMark(piece, next);
      if (!isMark(piece) || (toBefore.beside === Infinity && toNext.beside === Infinity)) {
        rest.push(piece);
        continue;
      }
      // The direction of drawing decides, because a mark near the edge of its letter can stand over both letters.
      const [usual, other] = fromLeft ? [toNext, toBefore] : [toBefore, toNext];
      const overOther = usual.beside === Infinity || (usual.beside > 0.25 && other.beside === 0);
      // The first mark of a line can carry the end of the line before it.
      const overNext = endsLine ? toNext.above < toBefore.above : fromLeft !== overOther;
      const marks = [...piece.str].filter((c) => c.trim());
      if (piece.dir === 'rtl') marks.reverse();
      (overNext ? onNext : onBefore).push(...marks);
      if (/\s/.test(piece.str)) spaceInFile = true;
    }
    if (onBefore.length) {
      const marks = onBefore.join('');
      const str = fromLeft && !endsLine ? before!.str.replace(FIRST_LETTER, (letter) => letter + marks) : before!.str.replace(/\s*$/, (end) => marks + end);
      result[result.length - 1] = { ...before!, str };
    }
    if (onBefore.length + onNext.length === 0 || rest.some(isMark)) {
      result.push(...rest);
    } else if (before && next && !endsLine) {
      // pdf.js measured the spaces in this group to a mark. Only the gap between the letters counts.
      const { scale } = placeFrom(before, next);
      const gap = fromLeft ? along - before.width : -along - next.width;
      if (spaceInFile || gap > 0.1 * scale) result.push({ ...group[0], str: ' ', dir: 'ltr', width: Math.max(0, gap), transform: endOf(fromLeft ? before : next) });
    }
    if (endsLine && result.length) result[result.length - 1] = { ...result[result.length - 1], hasEOL: true };
    if (next) result.push(onNext.length ? { ...next, str: next.str.replace(/\s*$/, (end) => onNext.reverse().join('') + end) } : next);
  }
  return result;
}

/** True when `next` stands directly to the right of `previous`, on the same line. pdf.js fills a wide gap with one wide space. */
function standsRightOf(previous: TextPiece, next: TextPiece): boolean {
  const { along, across, scale } = placeFrom(previous, next);
  const gap = along - previous.width;
  // The next piece must also end further right. Where both end at the same place, the start decides.
  const beyond = gap + next.width;
  if (Math.abs(beyond) < 0.05 * scale ? along <= 0 : beyond < 0) return false;
  return Math.abs(across) < 0.5 * scale && gap > -0.5 * scale && gap < 1.5 * scale && (next.str.trim() !== '' || next.width < 1.5 * scale);
}

/**
 * Some programs store right-to-left text from left to right, often letter by
 * letter. This puts such pieces in reading order; numbers between them keep their
 * own order. `doubtful` is true when that was done, when left-to-right words stand
 * between such pieces, because then the order of the parts is not known, and when
 * a number mixes two kinds of digits.
 */
function orderRightToLeft(stored: TextPiece[]): { pieces: TextPiece[]; doubtful: boolean } {
  const pieces = attachMarks(stored.map(readHebrewForms));
  const result: TextPiece[] = [];
  let doubtful = pieces.some(mixesDigits);
  let last: TextPiece | null = null;
  for (let i = 0; i < pieces.length; i++) {
    const first = pieces[i];
    if (!readsRightToLeft(first)) {
      result.push(first);
      if (first.hasEOL) last = null;
      continue;
    }
    if (last && first.transform[4] > last.transform[4] + last.width) doubtful = true;
    // The run ends with the last right-to-left piece that only numbers, signs and spaces separate from the first.
    let end = i;
    for (let at = i; at + 1 < pieces.length && !pieces[at].hasEOL; at++) {
      const next = pieces[at + 1];
      if (!next.str || !standsRightOf(pieces[at], next) || (next.dir !== 'rtl' && /\p{L}/u.test(next.str))) break;
      if (readsRightToLeft(next)) end = at + 1;
    }
    const right = pieces[end];
    if (right.hasEOL) last = null;
    else if (right.width) last = right;
    if (end === i) {
      result.push(first);
      continue;
    }
    const run = pieces.slice(i, end + 1);
    i = end;
    if (!run.some((piece) => piece.dir === 'rtl')) {
      result.push(...run);
      continue;
    }
    const parts: string[] = [];
    let between = '';
    const addBetween = () => {
      for (const [part] of between.matchAll(NUMBERS_AND_SIGNS)) parts.push(MIRRORED[part] ?? part);
      between = '';
    };
    for (const piece of run) {
      // A number at either end of a piece can go on in the next piece. pdf.js gives right-to-left pieces in reading order.
      const [, start = '', letters, rest = ''] = piece.dir === 'rtl' ? NUMBERS_AT_ENDS.exec(piece.str)! : ['', piece.str, ''];
      between += rest;
      if (/\p{L}/u.test(letters)) {
        addBetween();
        parts.push(letters);
      } else {
        between += (letters.match(NUMBERS_AND_SIGNS) ?? []).reverse().join('');
      }
      between += start;
    }
    addBetween();
    const [a, b, , , x, y] = first.transform;
    const width = ((right.transform[4] - x) * a + (right.transform[5] - y) * b) / Math.hypot(a, b) + right.width;
    result.push({ ...first, str: parts.reverse().join(''), width, hasEOL: right.hasEOL });
    // One number alone has only one order.
    if (parts.length > 1) doubtful = true;
  }
  return { pieces: result, doubtful };
}

function joinTextPieces(pieces: TextPiece[]): string {
  let text = '';
  let previous: TextPiece | null = null;
  for (const piece of pieces) {
    if (previous && piece.str && !/\s$/.test(text) && !/^\s/.test(piece.str) && jumpsBack(previous, piece)) {
      text += ' ';
    }
    text += piece.str;
    // A mark without a width does not say where the text before it ends.
    if (piece.str && (piece.width || !previous)) previous = piece;
    if (piece.hasEOL) {
      text += '\n';
      previous = null;
    }
  }
  return text;
}

// What pdf.js gives for a letter to which the file gives no character, or none that has a meaning.
const NO_CHARACTER = /[\0-\x08\x0e-\x1f\x7f-\x9f\ufffd]|\p{Noncharacter_Code_Point}/u;
// Private-use characters, without the trademark signs and the pieces of brackets of the font Symbol.
const PRIVATE_LETTER = /(?![\uf6d9-\uf6db\uf8e5-\uf8ff])\p{Co}/u;
// Where fonts with a character set of their own put digits and letters (F000 plus the usual code), and Adobe its old-style digits and small capitals.
const PRIVATE_WORD = /[\uf030-\uf039\uf041-\uf05a\uf061-\uf07a\uf730-\uf739\uf761-\uf77a]{3,}/g;

/**
 * True when the text holds characters that the file does not identify. Bullets and icons are
 * private-use characters too, and everyday pages are full of them. They come from a font that
 * gives no ordinary letters, and only a few different ones stand together.
 */
function holdsUnidentified(pieces: TextPiece[], text: string): boolean {
  if (NO_CHARACTER.test(text)) return true;
  if (!PRIVATE_LETTER.test(text)) return false;
  const textFonts = new Set(pieces.filter((piece) => /[\p{L}\p{N}]/u.test(piece.str)).map((piece) => piece.fontName));
  if (pieces.some((piece) => textFonts.has(piece.fontName) && PRIVATE_LETTER.test(piece.str))) return true;
  const words = (pattern: RegExp, different: number) => (text.match(pattern) ?? []).some((word) => new Set(word).size >= different);
  return words(PRIVATE_WORD, 3) || words(/\p{Co}{6,}/gu, 6);
}

function warnAboutUnidentified(pageNumbers: number[]): string {
  const ranges: string[] = [];
  for (let i = 0; i < pageNumbers.length; i++) {
    const first = pageNumbers[i];
    while (pageNumbers[i + 1] === pageNumbers[i] + 1) i++;
    ranges.push(first === pageNumbers[i] ? `${first}` : `${first}-${pageNumbers[i]}`);
  }
  const last = ranges.pop();
  const pages = `page${pageNumbers.length > 1 ? 's' : ''} ${ranges.length ? `${ranges.join(', ')} and ` : ''}${last}`;
  return `The file does not say which characters some letters on ${pages} are. They come back as signs without a meaning (such as U+0000, U+FFFD or private-use characters), as wrong letters or as spaces, so the text, its counts, and any search or comparison can be wrong there. Compare it with the page, or run text recognition (OCR) on it.`;
}

/** The warnings of all pages, with one for all pages that have unidentified text. */
function collectWarnings(pages: PageTextMetrics[]): string[] {
  const unidentified = pages.filter((page) => page.hasUnidentifiedText).map((page) => page.pageNumber);
  const others = pages.flatMap((page) => page.warnings.filter((warning) => warning !== warnAboutUnidentified([page.pageNumber])));
  return unidentified.length ? [...others, warnAboutUnidentified(unidentified)] : others;
}

/** Characters as a reader sees them: an accented letter or an emoji is one. */
function countCharacters(text: string): number {
  return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].length;
}

/** Entries of a font that its text does not need. */
const NOT_NEEDED_FOR_TEXT = new Set(['Parent', 'Metadata', 'PieceInfo', 'Length', 'Resources']);

/** Whether a map to characters holds anything. A page can choose the same font thousands of times. */
const filledMaps = new WeakMap<PDFStream, boolean>();

/** True when the font has a map from its codes to characters. pdf.js takes an empty one for none. */
function hasCharacterMap(font: PDFDict): boolean {
  const map = font.lookup(PDFName.of('ToUnicode'));
  if (!(map instanceof PDFStream)) return map !== undefined;
  let filled = filledMaps.get(map);
  if (filled === undefined) {
    try {
      filled = /\bbegin(?:bf|cid)(?:char|range)[\0\s]*<|\busecmap\b/.test(readCommandStream(map));
    } catch {
      filled = true; // Packed in a way that only pdf.js reads.
    }
    filledMaps.set(map, filled);
  }
  return filled;
}

/** False for a composite font without a map to characters, unless its character set is known. pdf.js then gives the numbers of its letters as characters. */
function identifiesCharacters(font: unknown): boolean {
  if (!(font instanceof PDFDict) || font.lookup(PDFName.of('Subtype')) !== PDFName.of('Type0') || hasCharacterMap(font)) return true;
  const encoding = font.lookup(PDFName.of('Encoding'));
  if (encoding instanceof PDFName && !/^Identity-[HV]$/.test(encoding.decodeText())) return true;
  const descendants = font.lookup(PDFName.of('DescendantFonts'));
  const descendant = descendants instanceof PDFArray ? descendants.lookup(0) : undefined;
  const system = descendant instanceof PDFDict ? descendant.lookup(PDFName.of('CIDSystemInfo')) : undefined;
  const ordering = system instanceof PDFDict ? system.lookup(PDFName.of('Ordering')) : undefined;
  return /^(GB1|CNS1|Japan1|Korea1)$/.test(decodePdfText(ordering));
}

/** The letters of a TrueType or OpenType file by code: code to glyph number. Empty when the file has no table for that. */
function readCharacterTable(data: DataView): Map<number, number> {
  const glyphs = new Map<number, number>();
  const u16 = (at: number) => data.getUint16(at);
  let table = 0;
  for (let i = 0; i < u16(4); i++) if (data.getUint32(12 + 16 * i) === 0x636d6170) table = data.getUint32(20 + 16 * i);
  if (!table) return glyphs;
  // Codes are looked up in the table for symbols, or else in the one for the Mac (ISO 32000-1, 9.6.6.4).
  const list = Array.from({ length: u16(table + 2) }, (_, i) => table + 4 + 8 * i);
  const find = (platform: number, encoding: number) => list.find((at) => u16(at) === platform && u16(at + 2) === encoding);
  const entry = find(3, 0) ?? find(1, 0) ?? list[0];
  if (entry === undefined) return glyphs;
  const at = table + data.getUint32(entry + 4);
  const add = (code: number, glyph: number) => {
    const byte = code >= 0xf000 && code <= 0xf0ff ? code - 0xf000 : code;
    if (glyph && byte < 256) glyphs.set(byte, glyph);
  };
  if (u16(at) === 0) {
    for (let code = 0; code < 256; code++) add(code, data.getUint8(at + 6 + code));
  } else if (u16(at) === 6) {
    for (let i = 0; i < u16(at + 8); i++) add(u16(at + 6) + i, u16(at + 10 + 2 * i));
  } else if (u16(at) === 4) {
    const size = u16(at + 6);
    for (let i = at + 14; i < at + 14 + size; i += 2) {
      const [last, first, delta, offset] = [u16(i), u16(i + size + 2), u16(i + 2 * size + 2), u16(i + 3 * size + 2)];
      for (let code = first; code <= last && code < 0xf100; code++) {
        if (code > 0xff && code < 0xf000) code = 0xf000;
        if (code > last) break;
        const glyph = offset ? u16(i + 3 * size + 2 + offset + 2 * (code - first)) : code;
        if (glyph || !offset) add(code, (glyph + delta) & 0xffff);
      }
    }
  } else {
    throw new Error('this kind of character table is not read');
  }
  return glyphs;
}

/** The names that a compact font file (CFF) adds to the standard ones, by code. Empty when it uses a standard encoding. */
function readCompactNames(data: DataView): Map<number, string> {
  const names = new Map<number, string>();
  const u8 = (at: number) => data.getUint8(at);
  const u16 = (at: number) => data.getUint16(at);
  const readIndex = (at: number) => {
    const count = u16(at);
    const size = count ? u8(at + 2) : 0;
    const offset = (i: number) => {
      let value = 0;
      for (let k = 0; k < size; k++) value = value * 256 + u8(at + 3 + i * size + k);
      return at + 2 + (count + 1) * size + value;
    };
    return { count, offset, end: count ? offset(count) : at + 2 };
  };
  const top = readIndex(readIndex(u8(2)).end);
  const strings = readIndex(top.end);
  // Only the places of the list of names (15), the encoding (16) and the letters (17) matter; they are whole numbers.
  const places = new Map<number, number>();
  let value = 0;
  for (let at = top.offset(0); at < top.offset(1); ) {
    const byte = u8(at++);
    if (byte === 12) at++;
    else if (byte < 22) places.set(byte, value);
    else if (byte === 28) value = u16((at += 2) - 2);
    else if (byte === 29) value = data.getInt32((at += 4) - 4);
    else if (byte === 30) while ((u8(at++) & 15) !== 15);
    else if (byte < 247) value = byte - 139;
    else value = byte < 251 ? (byte - 247) * 256 + u8(at++) + 108 : -(byte - 251) * 256 - u8(at++) - 108;
  }
  const [list, encoding, letters] = [15, 16, 17].map((key) => places.get(key) ?? 0);
  if (list < 3 || encoding < 2 || !letters) return names;
  const ids = [0];
  const { count } = readIndex(letters);
  if (u8(list) === 0) {
    for (let i = 1; i < count; i++) ids.push(u16(list + 2 * i - 1));
  } else {
    const wide = u8(list) === 2;
    for (let at = list + 1; ids.length < count; at += wide ? 4 : 3) {
      const left = wide ? u16(at + 2) : u8(at + 2);
      for (let i = 0; i <= left; i++) ids.push(u16(at) + i);
    }
  }
  const add = (code: number, id: number) => {
    const i = id - 391;
    if (i < 0 || i >= strings.count) return;
    names.set(code, Array.from({ length: strings.offset(i + 1) - strings.offset(i) }, (_, k) => String.fromCharCode(u8(strings.offset(i) + k))).join(''));
  };
  const format = u8(encoding);
  let at = encoding + 2;
  let glyph = 1;
  for (let i = 0; i < u8(encoding + 1); i++) {
    const first = u8(at++);
    const left = format & 127 ? u8(at++) : 0;
    for (let code = first; code <= first + left; code++) add(code, ids[glyph++]);
  }
  if (format & 128) for (let i = u8(at++); i > 0; i--, at += 3) add(u8(at), u16(at + 1));
  return names;
}

/** Names whose number pdf.js takes for the character, such as /G41 and /c65. It does so only for names in the PDF, not for those inside a font file. */
const NUMBER_READ_BY_PDFJS = /^[CGcg][0-9A-F]{2,4}$/i;
/** A name that ends in a number, such as /a12, /x0c and /glyph1F, and what stands before the number. */
const NAME_WITH_NUMBER = /^(\D*)(\d[0-9A-F]*)$/i;

/**
 * True when letters were given the numbers 33, 34, 35 and so on (or numbers from a
 * lower start) as the text used them. Ordinary text leaves gaps in the codes of
 * its letters; a complete font ends at the last sign of the keyboard or at 255.
 */
function areNumberedInOrder(codes: number[]): boolean {
  const used = new Set(codes.filter((code) => code !== 0x20));
  const first = Math.min(...used);
  const last = Math.max(...used);
  const gaps = last - first + 1 - used.size - (first < 0x20 && last > 0x20 ? 1 : 0);
  return first <= 0x21 && gaps === 0 && last !== 0x7e && last !== 0x7f && last < 0xfa;
}

interface SimpleFont {
  isType3: boolean;
  /** Codes that the font file itself shows to be unidentified. */
  unidentified: Set<number>;
  /** The names of the letters by code: from the PDF, or else from inside the font file. */
  names: Map<number, string>;
  /** The codes whose name is in the PDF. */
  ownNames: Set<number>;
  baseEncoding?: PDFName;
}

const simpleFonts = new WeakMap<PDFDict, SimpleFont | null>();

/** What a simple font says about its codes. Null when there is nothing to check: a composite font, a map to characters, or no names and no doubt. */
function readSimpleFont(font: unknown): SimpleFont | null {
  if (!(font instanceof PDFDict) || font.lookup(PDFName.of('Subtype')) === PDFName.of('Type0')) return null;
  const known = simpleFonts.get(font);
  if (known !== undefined) return known;
  simpleFonts.set(font, null);
  if (hasCharacterMap(font)) return null;

  const found = new Set<number>();
  const isType3 = font.lookup(PDFName.of('Subtype')) === PDFName.of('Type3');
  const drawings = isType3 ? font.lookup(PDFName.of('CharProcs')) : undefined;
  const encoding = font.lookup(PDFName.of('Encoding'));
  const base = encoding instanceof PDFDict ? encoding.lookup(PDFName.of('BaseEncoding')) : encoding;
  const differences = encoding instanceof PDFDict ? encoding.lookup(PDFName.of('Differences')) : undefined;
  const names = new Map<number, string>();
  let next = 0;
  for (let i = 0; differences instanceof PDFArray && i < differences.size(); i++) {
    const item = differences.lookup(i);
    if (item instanceof PDFNumber) next = item.asNumber();
    else if (item instanceof PDFName) names.set(next++, item.decodeText());
  }
  const ownNames = new Set(names.keys());

  const descriptor = font.lookup(PDFName.of('FontDescriptor'));
  if (descriptor instanceof PDFDict && !isType3) {
    const file = ['FontFile', 'FontFile2', 'FontFile3'].map((key) => descriptor.lookup(PDFName.of(key))).find((entry) => entry instanceof PDFStream);
    const bytes = file ? readStream(file) : new Uint8Array();
    const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const start = bytes.length > 12 ? data.getUint32(0) : 0;
    try {
      if ([0x00010000, 0x74727565, 0x4f54544f].includes(start)) {
        const flags = descriptor.lookup(PDFName.of('Flags'));
        // A symbolic font does not use its encoding to find the letters, so the encoding can be wrong.
        if (!encoding || (flags instanceof PDFNumber && flags.asNumber() & 4)) {
          const codes = [...readCharacterTable(data).keys()];
          if (codes.length === 0 && !encoding) for (let code = 0; code < 256; code++) found.add(code);
          if (areNumberedInOrder(codes)) for (const code of codes) if (!names.has(code)) found.add(code);
        }
      } else if (start && !base) {
        const inside = start >>> 24 === 1
          ? readCompactNames(data)
          : new Map([...Buffer.from(bytes).toString('latin1').split('eexec', 1)[0].matchAll(/\bdup\s+(\d+)\s*\/([^\s()<>[\]{}/%]+)\s+put\b/g)].map(([, code, name]) => [Number(code), name] as const));
        for (const [code, name] of inside) if (!names.has(code)) names.set(code, name);
      }
    } catch {
      // pdf.js reads such a font file differently or not at all; then only the names in the PDF count.
    }
  }

  for (const [code, name] of names) {
    if (name === '.notdef' || (drawings instanceof PDFDict && !drawings.has(PDFName.of(name)))) names.delete(code);
  }
  const result = names.size || found.size ? { isType3, unidentified: found, names, ownNames, baseEncoding: base instanceof PDFName ? base : undefined } : null;
  simpleFonts.set(font, result);
  return result;
}

/**
 * Asks pdf.js which characters it gives for glyph names. Its list of names is not
 * exported, so it reads a small PDF whose fonts have these names in their encodings.
 * A name without an entry in the answer gives no character: pdf.js then shows its code.
 */
async function askCharacters(encodings: Array<{ names: Map<number, string>; baseEncoding?: PDFName }>): Promise<Array<Map<number, string>>> {
  const doc = await PDFDocument.create();
  const { context } = doc;
  const fonts = encodings.map(({ names, baseEncoding }) =>
    context.register(context.obj({
      Type: 'Font', Subtype: 'Type3', FontBBox: [0, 0, 1, 1], FontMatrix: [1, 0, 0, 1, 0, 0], FirstChar: 0, LastChar: 0, Widths: [0], CharProcs: {}, Resources: {},
      Encoding: { ...(baseEncoding && { BaseEncoding: baseEncoding }), Differences: [...names].flatMap(([code, name]) => [code, PDFName.of(name)]) }
    }))
  );
  const { node } = doc.addPage();
  node.set(PDFName.of('Resources'), context.obj({ Font: Object.fromEntries(fonts.map((font, i) => [`F${i}`, font])) }));
  node.set(PDFName.of('Contents'), context.register(context.stream(fonts.map((_, i) => `/F${i} 1 Tf`).join('\n'))));
  const { workerSrc: _set, ...config } = getPdfjsAssetConfig();
  const task = pdfjsLib.getDocument({ data: await doc.save(), ...config, stopAtErrors: true, fontExtraProperties: true } as Parameters<typeof pdfjsLib.getDocument>[0]);
  try {
    const page = await (await task.promise).getPage(1);
    const { fnArray, argsArray } = await page.getOperatorList();
    const ids = argsArray.filter((_, i) => fnArray[i] === pdfjsLib.OPS.setFont).map(([id]) => id as string);
    const answers = await Promise.all(ids.map((id) => new Promise<{ toUnicode?: { _map?: string[] } }>((resolve) => page.commonObjs.get(id, resolve))));
    return encodings.map(({ names }, i) => {
      const map = answers[i]?.toUnicode?._map;
      if (!map) throw new Error('pdf.js does not say which characters it gives for the names of letters. Use the pinned version of pdfjs-dist.');
      return new Map([...names.keys()].flatMap((code) => (map[code] === undefined ? [] : [[code, map[code]] as const])));
    });
  } finally {
    await task.destroy();
  }
}

/**
 * The codes of simple fonts for which nothing in the file says which character
 * they are, although pdf.js gives one: the code itself, or white space for 9 to 13.
 */
async function findUnidentifiedCodes(fonts: SimpleFont[]): Promise<Map<SimpleFont, Set<number>>> {
  const named = fonts.filter((font) => font.names.size);
  // What a longer name begins with: /a in /a.sc, /epsilon in /epsilon1.
  const stems = named.map(({ names }) => new Map([...names].map(([code, name]) => [code, name.split('.')[0] === name ? name.replace(/\d.*$/, '') : name.split('.')[0]])));
  const answers = named.length ? await askCharacters([...named, ...stems.map((names) => ({ names }))]) : [];
  const result = new Map(fonts.map((font) => [font, new Set(font.unidentified)]));
  named.forEach((font, index) => {
    const found = result.get(font)!;
    const [characters, stemCharacters] = [answers[index], answers[named.length + index]];
    const shared = new Map<string, number>();
    for (const name of font.names.values()) {
      const before = NAME_WITH_NUMBER.exec(name)?.[1];
      if (before !== undefined) shared.set(before, (shared.get(before) ?? 0) + 1);
    }
    const numbered: Array<{ code: number; value: number; repeatsCode: boolean }> = [];
    for (const [code, name] of font.names) {
      const own = font.ownNames.has(code);
      const takesNumber = NUMBER_READ_BY_PDFJS.test(name);
      const character = takesNumber && !own ? undefined : characters.get(code);
      if (character !== undefined && !takesNumber) {
        // Inside a font file pdf.js does not read names for two letters (/T_h), and it cuts long character numbers (/u1D49C).
        if (!own && character.length > 1) found.add(code);
        continue;
      }

      const isPrintable = (value: number) => value >= 0x20 && (value < 0x7f || (value > 0xa0 && own));
      const stem = stemCharacters.get(code);
      if (character === undefined && stem !== undefined && name.includes('.')) {
        // A variant such as /a.sc or /one.oldstyle: pdf.js gives the code, which is right when it is the usual one.
        if (!isPrintable(code) || stem.toLowerCase() !== String.fromCharCode(code).toLowerCase()) found.add(code);
        continue;
      }
      const [, before = '', number = ''] = NAME_WITH_NUMBER.exec(name) ?? [];
      const repeatsCode = Number(number || NaN) === code || parseInt(number, 16) === code || name.endsWith(code.toString(16).toUpperCase().padStart(2, '0'));
      // A name that only numbers the letter does not speak against its code. Any other name means a sign that pdf.js does not know.
      const onlyNumbers = number !== '' && (before.length < 2 || (stem === undefined && shared.get(before)! > 1));
      if (character === undefined && !onlyNumbers && !repeatsCode) {
        found.add(code);
        continue;
      }
      const value = character?.codePointAt(0) ?? code;
      numbered.push({ code, value, repeatsCode });
      // TeX draws its letters in fonts of this kind. Only these signs have their usual codes in all its encodings.
      const isUsual = character === undefined && font.isType3 ? /[ !#-&(-;=?-[\]a-z'`]/.test(String.fromCharCode(value)) : isPrintable(value);
      if (!isUsual) found.add(code);
    }
    if (areNumberedInOrder(numbered.map(({ value }) => value)) && (numbered.length > 2 || numbered.some((entry) => !entry.repeatsCode))) {
      for (const { code } of numbered) found.add(code);
    }
  });
  return result;
}

/** The codes in a text of the drawing commands, such as (Total) or <546F74616C>. */
function readCodes(text: string): Uint8Array {
  return text[0] === '(' ? PDFString.of(text.slice(1, -1)).asBytes() : PDFHexString.of(text.slice(1, -1).replace(/[\0\s]+/g, '')).asBytes();
}

interface PageCodes {
  identified: boolean;
  shown: Map<SimpleFont, Set<number>>;
}

/**
 * Throws when something that holds the text of a page is missing or damaged: its
 * content, its fonts, and the forms it draws. Pictures do not matter here.
 * `intact` keeps what was already read, because pages share fonts.
 * Returns the codes that the page shows in simple fonts, as far as they need a closer
 * look, and false when a composite font does not say which characters its letters are.
 */
function checkPageText(doc: PDFDocument, pageNumber: number, intact: Set<unknown>): PageCodes {
  let identified = true;
  const shown = new Map<SimpleFont, Set<number>>();
  const readable = <T>(what: string, read: () => T): T => {
    try {
      return read();
    } catch (error) {
      throw new Error(`${what} cannot be read, ${(error as Error).message}`);
    }
  };
  const checkFont = (value: unknown, what: string): void => {
    const object = requireObject(doc, value, what);
    if (intact.has(object)) return;
    if (object instanceof PDFStream) readable(what, () => readStream(object));
    intact.add(object);
    const dict = object instanceof PDFStream ? object.dict : object;
    let parts: unknown[] = [];
    if (object instanceof PDFArray) parts = object.asArray();
    else if (dict instanceof PDFDict) {
      parts = dict.entries().flatMap(([key, entry]) => (NOT_NEEDED_FOR_TEXT.has(key.decodeText()) ? [] : [entry]));
    }
    try {
      for (const part of parts) if (part !== PDFNull) checkFont(part, what);
    } catch (error) {
      // The next page that uses this font must fail too.
      intact.delete(object);
      throw error;
    }
  };
  const checkUsedFont = (value: unknown, what: string): SimpleFont | null => {
    checkFont(value, what);
    const font = requireObject(doc, value, what);
    identified &&= identifiesCharacters(font);
    return readSimpleFont(font);
  };
  const drawn = new Set<unknown>();
  const checkContent = (content: string, resources: unknown, what: string, outside: SimpleFont | null = null): void => {
    // The font in use, when its codes need a closer look. A form starts with the font in use outside.
    let used = outside;
    const saved: Array<SimpleFont | null> = [];
    const lists = resources === undefined ? undefined : requireObject(doc, resources, `the resource list of ${what}`);
    const find = (category: string, name: string) => {
      const entry = lists instanceof PDFDict ? lists.get(PDFName.of(category)) : undefined;
      const list = entry && requireObject(doc, entry, `the ${category} list of ${what}`);
      return list instanceof PDFDict ? list.get(PDFName.of(name)) : undefined;
    };
    readCommands(content, (command, names, texts) => {
      if (command === 'q') saved.push(used);
      else if (command === 'Q') used = saved.length ? saved.pop()! : used;
      else if (used && /^(?:T[jJ]|['"])$/.test(command)) {
        let codes = shown.get(used);
        if (!codes) shown.set(used, (codes = new Set()));
        for (const text of texts) for (const code of readCodes(text)) codes.add(code);
      }
      const name = names.at(-1);
      if (name === undefined) return;
      if (command === 'Tf') {
        used = checkUsedFont(find('Font', name), `the Font ${name}`);
      } else if (command === 'gs') {
        const entry = find('ExtGState', name);
        const state = entry && requireObject(doc, entry, `the ExtGState ${name}`);
        const font = state instanceof PDFDict ? state.lookup(PDFName.of('Font')) : undefined;
        if (font instanceof PDFArray) used = checkUsedFont(font.get(0), `the font of the ExtGState ${name}`);
      } else if (command === 'Do') {
        const form = requireObject(doc, find('XObject', name), `the XObject ${name}`);
        if (!(form instanceof PDFStream) || form.dict.lookup(PDFName.of('Subtype')) !== PDFName.of('Form')) return;
        if (drawn.has(form)) return;
        drawn.add(form);
        const commands = readable(`the XObject ${name}`, () => readCommandStream(form));
        checkContent(commands, form.dict.get(PDFName.of('Resources')) ?? resources, `the XObject ${name}`, used);
      }
    });
  };
  const { node } = doc.getPage(pageNumber - 1);
  const entry = node.get(PDFName.of('Contents'));
  const contents = entry && doc.context.lookup(entry) !== PDFNull ? requireObject(doc, entry, 'its content') : undefined;
  for (const part of contents instanceof PDFArray ? contents.asArray() : []) {
    if (doc.context.lookup(part) !== PDFNull) requireObject(doc, part, 'part of its content');
  }
  const content = readable('its content', () => readPageContent(doc, pageNumber));
  checkContent(content, node.getInheritableAttribute(PDFName.of('Resources')), 'its content');
  return { identified, shown };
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
    const intact = new Set<unknown>();
    const pages: PageTextMetrics[] = [];
    const shown: Array<[PageTextMetrics, PageCodes['shown']]> = [];
    for (const index of indices) {
      const pageNum = index + 1;
      let pieces: TextPiece[];
      let codes: PageCodes = { identified: true, shown: new Map() };
      try {
        if (checked) codes = checkPageText(checked, pageNum, intact);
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
      const ordered = orderRightToLeft(pieces);
      const text = joinTextPieces(ordered.pieces)
        .replace(/[ \t]+\n/g, '\n')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();
      const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
      const characters = countCharacters(text);
      const charactersNoSpaces = countCharacters(text.replace(/\s+/g, ''));
      const lines = text ? text.split(/\r?\n/).length : 0;
      const warnings: string[] = [];
      if (ordered.doubtful) {
        warnings.push(
          `Page ${pageNum} stores right-to-left text from left to right. Its order was worked out from the positions and can be wrong next to numbers, brackets and left-to-right words: compare it with the page.`
        );
      }
      if (/[\ufb50-\ufd3d\ufd50-\ufdfb\ufe70-\ufefc]/.test(text)) {
        warnings.push(
          `Page ${pageNum} stores Arabic letters in the form in which they are drawn. They look the same, but a search for the ordinary letters does not find them.`
        );
      }
      pages.push({
        pageNumber: pageNum,
        pageCount: pdfDoc.numPages,
        text,
        words,
        characters,
        charactersNoSpaces,
        lines,
        readingTimeSec: Math.round((words / 200) * 60),
        integrityChecked: checked !== null,
        hasUnidentifiedText: text !== '' && (!codes.identified || holdsUnidentified(pieces, text)),
        warnings
      });
      if (text !== '' && codes.shown.size) shown.push([pages.at(-1)!, codes.shown]);
    }
    // pdf.js is asked once about the fonts of all pages.
    const unidentified = await findUnidentifiedCodes([...new Set(shown.flatMap(([, codes]) => [...codes.keys()]))]);
    for (const [page, codes] of shown) {
      page.hasUnidentifiedText ||= [...codes].some(([font, used]) => [...used].some((code) => unidentified.get(font)!.has(code)));
    }
    for (const page of pages) if (page.hasUnidentifiedText) page.warnings.push(warnAboutUnidentified([page.pageNumber]));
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
    warnings: collectWarnings(pages),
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
  /** The warnings of both files: see PageTextMetrics. */
  warnings: string[];
  patch: string;
}

/**
 * The changes between two texts, as diffLines gives them. Its time grows with the
 * square of the number of changes. Beyond a limit, the longest common part is
 * worked out from the places at which the same line stands in both texts.
 */
function compareLines(leftText: string, rightText: string): PdfTextDiffPart[] {
  const similar = diffLines(leftText, rightText, { maxEditLength: 1000 });
  if (similar) return similar.map(({ value, added, removed }) => ({ value, added, removed }));

  const split = (text: string) => text.match(/[^\n]*\n/g) ?? [];
  const left = split(leftText);
  const right = split(rightText);
  const places = new Map<string, number[]>();
  right.forEach((line, j) => {
    const list = places.get(line);
    if (list) list.push(j);
    else places.set(line, [j]);
  });
  const pairs = left.reduce((sum, line) => sum + (places.get(line)?.length ?? 0), 0);
  if (pairs > 20_000_000) {
    throw new Error(
      'These files differ too much to compare line by line: they repeat the same lines very often, in another order. Compare smaller files, such as a few pages of each.'
    );
  }
  // Hunt and Szymanski: ends[k] is the first line on the right at which k + 1 common lines can end.
  const ends: number[] = [];
  const newest: number[] = [];
  const steps: Array<{ i: number; j: number; before: number }> = [];
  left.forEach((line, i) => {
    const list = places.get(line) ?? [];
    // From the last place to the first, so that this line is used only once.
    for (let at = list.length - 1; at >= 0; at--) {
      const j = list[at];
      let k = 0;
      for (let high = ends.length; k < high; ) {
        const middle = (k + high) >> 1;
        if (ends[middle] < j) k = middle + 1;
        else high = middle;
      }
      if (ends[k] === j) continue;
      ends[k] = j;
      newest[k] = steps.push({ i, j, before: k > 0 ? newest[k - 1] : -1 }) - 1;
    }
  });
  const common = [{ i: left.length, j: right.length }];
  for (let at = newest.at(-1) ?? -1; at >= 0; at = steps[at].before) common.push(steps[at]);

  const parts: PdfTextDiffPart[] = [];
  const put = (lines: string[], added: boolean, removed: boolean) => {
    const previous = parts.at(-1);
    if (lines.length === 0) return;
    if (previous && previous.added === added && previous.removed === removed) previous.value += lines.join('');
    else parts.push({ value: lines.join(''), added, removed });
  };
  let i = 0;
  let j = 0;
  for (const next of common.reverse()) {
    put(left.slice(i, next.i), false, true);
    put(right.slice(j, next.j), true, false);
    put(left.slice(next.i, next.i + 1), false, false);
    i = next.i + 1;
    j = next.j + 1;
  }
  return parts;
}

const PATCH_CONTEXT = 4;

/** Writes the changes as a patch with four lines around them, like createTwoFilesPatch, without comparing again. */
function formatChanges(parts: PdfTextDiffPart[]): string {
  const hunks: StructuredPatchHunk[] = [];
  let hunk: StructuredPatchHunk | null = null;
  let oldLine = 1;
  let newLine = 1;
  let previous: string[] = [];
  for (const [index, part] of parts.entries()) {
    const lines = part.value.replace(/\n$/, '').split('\n');
    if (part.added || part.removed) {
      if (!hunk) {
        const context = previous.slice(-PATCH_CONTEXT);
        hunk = {
          oldStart: oldLine - context.length,
          oldLines: context.length,
          newStart: newLine - context.length,
          newLines: context.length,
          lines: context.map((line) => ` ${line}`)
        };
        hunks.push(hunk);
      }
      for (const line of lines) hunk.lines.push(`${part.added ? '+' : '-'}${line}`);
      if (part.added) hunk.newLines += lines.length;
      else hunk.oldLines += lines.length;
    } else if (hunk) {
      const joins = lines.length <= 2 * PATCH_CONTEXT && index < parts.length - 1;
      const context = joins ? lines : lines.slice(0, PATCH_CONTEXT);
      for (const line of context) hunk.lines.push(` ${line}`);
      hunk.oldLines += context.length;
      hunk.newLines += context.length;
      if (!joins) hunk = null;
    }
    if (!part.added) oldLine += lines.length;
    if (!part.removed) newLine += lines.length;
    previous = lines;
  }
  return formatPatch({ oldFileName: 'left.pdf.txt', newFileName: 'right.pdf.txt', oldHeader: '', newHeader: '', hunks });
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
  const parts = compareLines(leftText, rightText);

  let addedLines = 0;
  let removedLines = 0;
  let unchangedLines = 0;
  for (const part of parts) {
    // Every line ends with a line break.
    const count = part.value.split('\n').length - 1;
    if (part.added) addedLines += count;
    else if (part.removed) removedLines += count;
    else unchangedLines += count;
  }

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
    warnings: [
      ...collectWarnings(left).map((warning) => `First file: ${warning}`),
      ...collectWarnings(right).map((warning) => `Second file: ${warning}`)
    ],
    patch: formatChanges(parts)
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

/** Throws when a page has no size, and puts its boxes in order: a box may be given by any two opposite corners. */
function settlePageBoxes(page: PDFPage, pageNumber: number): void {
  const box = page.node.getInheritableAttribute(PDFName.of('MediaBox'));
  if (!(page.doc.context.lookup(box) instanceof PDFArray)) {
    throw new Error(
      `Page ${pageNumber} has no size: its MediaBox is missing from the file. Give a file in which every page has a size.`
    );
  }
  const settle = (corners: { x: number; y: number; width: number; height: number }) =>
    [
      Math.min(corners.x, corners.x + corners.width),
      Math.min(corners.y, corners.y + corners.height),
      Math.abs(corners.width),
      Math.abs(corners.height)
    ] as const;
  const media = page.getMediaBox();
  const crop = page.getCropBox();
  if (media.width < 0 || media.height < 0) page.setMediaBox(...settle(media));
  if (crop.width < 0 || crop.height < 0) page.setCropBox(...settle(crop));
}

export async function inspectPdfDimensions(pdfBytes: Uint8Array): Promise<PdfPageDimensionItem[]> {
  const doc = await loadReadablePdf(pdfBytes, { updateMetadata: false });
  return doc.getPages().map((page, idx) => {
    settlePageBoxes(page, idx + 1);
    const visible = getVisiblePage(page);
    const measure = (width: number, height: number): PdfPageSize => {
      // Readers ignore an angle that is not a quarter turn.
      const sideways = visible.rotation % 180 === 90;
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

      // The letters of a Type 3 font are drawings in the file itself (ISO 32000-1, 9.6.5).
      let isEmbedded = subtype === 'Type3' && fontObj.has(PDFName.of('CharProcs'));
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

const COLORS_PER_PIXEL: Record<string, number> = {
  G: 1, DeviceGray: 1, RGB: 3, DeviceRGB: 3, CMYK: 4, DeviceCMYK: 4, I: 1, Indexed: 1
};

/**
 * Finds the place after the EI that ends an inline image. `start` is the place
 * after ID, `header` the text between BI and ID.
 */
function endOfInlineImage(content: string, start: number, header: string): number {
  const entry = (names: string) =>
    header.match(new RegExp(`/(?:${names})(?![A-Za-z])[\\0\\s]*\\[?[\\0\\s]*/?([^\\0\\s()<>[\\]{}/%]+)`))?.[1];
  const filter = entry('F|Filter');
  let end = NaN;
  if (filter === undefined) {
    const isMask = entry('IM|ImageMask') === 'true';
    const bits = isMask ? 1 : Number(entry('BPC|BitsPerComponent')) * COLORS_PER_PIXEL[entry('CS|ColorSpace') ?? ''];
    // One white-space character separates ID from the data.
    end = start + 1 + Number(entry('H|Height')) * Math.ceil((Number(entry('W|Width')) * bits) / 8);
  } else if (/^(?:AHx|ASCIIHexDecode)$/.test(filter)) {
    end = content.indexOf('>', start) + 1;
  } else if (/^(?:A85|ASCII85Decode)$/.test(filter)) {
    end = content.indexOf('~>', start) + 2;
  }
  const mark = /[\0\s]*EI(?=[\0\s()<>[\]{}/%]|$)/y;
  mark.lastIndex = end;
  if (end > start && mark.test(content)) return mark.lastIndex;
  // Otherwise the surroundings decide: white space before EI, or only readable text after it.
  const likely = /[\0\s]EI(?=[\0\s]|$)|EI(?=$|[\0\s](?:[\0\s -~]{15}|[\0\s -~]{0,14}$))/g;
  likely.lastIndex = start;
  if (likely.test(content)) return likely.lastIndex;
  throw new Error('the end of an inline image is missing');
}

/**
 * Calls `visit` for each drawing command with the names given to it, such as
 * ("cs", ["DeviceCMYK"]), and the texts as they are written, such as "(Total)".
 * Comments and image data are skipped. An inline
 * image is reported as "BI" with the names in its dictionary. Unlike readCommands
 * in pdf-assembly, this also reads on when EI directly follows the image data.
 */
function readCommands(content: string, visit: (command: string, names: string[], texts: string[]) => void): void {
  const token = /[\0\s]+|%[^\r\n]*|<<|>>|<[^>]*>|[[\]{}>)]|\/([^\0\s()<>[\]{}/%]*)|[^\0\s()<>[\]{}/%]+/y;
  let names: string[] = [];
  let texts: string[] = [];
  let imageStart = -1;
  let at = 0;
  while (at < content.length) {
    if (content[at] === '(') {
      const start = at;
      let depth = 0;
      do {
        if (content[at] === '\\') at++;
        else if (content[at] === '(') depth++;
        else if (content[at] === ')') depth--;
        at++;
      } while (depth > 0 && at < content.length);
      texts.push(content.slice(start, at));
      continue;
    }
    token.lastIndex = at;
    const match = token.exec(content);
    if (!match) {
      at++;
      continue;
    }
    const word = match[0];
    at = token.lastIndex;
    if (match[1] !== undefined) {
      names.push(match[1]);
    } else if (word[0] === '<' && word !== '<<') {
      texts.push(word);
    } else if (word === 'BI') {
      imageStart = at;
      names = [];
      texts = [];
    } else if (word === 'ID' && imageStart >= 0) {
      visit('BI', names, texts);
      names = [];
      texts = [];
      at = endOfInlineImage(content, at, content.slice(imageStart, match.index));
      imageStart = -1;
    } else if (/^[A-Za-z'"]/.test(word) && !/^(?:true|false|null)$/.test(word)) {
      visit(word, names, texts);
      names = [];
      texts = [];
    }
  }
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

/** Letters of Type 3 fonts that take the colour of the text: pages share fonts, so each letter is read once. */
const colorlessLetters = new WeakSet<PDFStream>();

/** Follows the drawing commands of a page into the forms, images, patterns and shadings they use. */
function collectUsedColorSpaces(
  doc: PDFDocument,
  content: string,
  resources: PDFDict | undefined,
  record: (name: string, source: string) => void,
  visited: Set<unknown>
): void {
  const find = (category: string, name: string) => {
    const value = resources?.lookupMaybe(PDFName.of(category), PDFDict)?.get(PDFName.of(name));
    return value && requireObject(doc, value, `the ${category} ${name}`);
  };
  const named = (name: string) => {
    if (/^(?:Device(?:Gray|RGB|CMYK)|Pattern)$/.test(name)) return name;
    const value = find('ColorSpace', name) ?? (name in INLINE_COLOR_SPACES ? undefined : PDFName.of(name));
    return value ? extractColorSpaceName(doc, value) : INLINE_COLOR_SPACES[name];
  };
  const enter = (stream: PDFStream, inherited = resources) => {
    if (visited.has(stream)) return;
    visited.add(stream);
    const own = stream.dict.lookupMaybe(PDFName.of('Resources'), PDFDict) ?? inherited;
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
    } else if (command === 'gs') {
      const state = find('ExtGState', name);
      const mask = state instanceof PDFDict ? state.lookup(PDFName.of('SMask')) : undefined;
      const form = mask instanceof PDFDict ? mask.lookup(PDFName.of('G')) : undefined;
      if (form instanceof PDFStream) enter(form);
    } else if (command === 'Tf') {
      // The letters of a Type 3 font are drawings. After d1, a letter takes the colour of the text instead.
      const font = find('Font', name);
      if (visited.has(font)) return;
      visited.add(font);
      const letters = font instanceof PDFDict ? font.lookup(PDFName.of('CharProcs')) : undefined;
      if (!(font instanceof PDFDict) || !(letters instanceof PDFDict)) return;
      const own = font.lookupMaybe(PDFName.of('Resources'), PDFDict) ?? resources;
      for (const key of letters.keys()) {
        const letter = letters.lookup(key);
        if (!(letter instanceof PDFStream) || visited.has(letter) || colorlessLetters.has(letter)) continue;
        if (/\bd1\b/.test(readCommandStream(letter))) colorlessLetters.add(letter);
        else enter(letter, own);
      }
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
  // Every object is measured as it stands in the file.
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
  const hasNamedFiles = Boolean(namesDict?.has(PDFName.of('EmbeddedFiles')));
  const hasEmbeddedFiles = hasNamedFiles || listCommentFiles(doc).length > 0;

  const pagesChildren: PdfStructureNode[] = doc.getPages().map((p, idx) => {
    settlePageBoxes(p, idx + 1);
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
        detail: hasNamedFiles ? 'Present' : 'None'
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
  /** The pages that carry the file as a comment. Without it, the file belongs to the whole document. */
  pages?: number[];
}

function readAttachment(doc: PDFDocument, fileSpec: PDFDict, fallbackName: string): PdfAttachmentItem {
  const efDict = fileSpec.lookupMaybe(PDFName.of('EF'), PDFDict);
  const ufName = fileSpec.lookup(PDFName.of('UF')) ?? fileSpec.lookup(PDFName.of('F'));
  const name = decodePdfText(ufName) || fallbackName;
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
      throw new Error(`The attachment "${name}" is damaged: ${(error as Error).message}. Give an intact PDF file.`);
    }
  }
  const description = decodePdfText(fileSpec.lookup(PDFName.of('Desc')));
  return { name, description, mimeType, sizeBytes: bytes.byteLength, bytes };
}

/** The files attached to pages as comments (ISO 32000-1, 12.5.6.15). */
function listCommentFiles(doc: PDFDocument): Array<{ fileSpec: PDFDict; pageNumber: number }> {
  return doc.getPages().flatMap((page, idx) => {
    const comments = page.node.lookupMaybe(PDFName.of('Annots'), PDFArray);
    return (comments?.asArray() ?? []).flatMap((_, i) => {
      // Removed comments leave empty references behind.
      const comment = comments!.lookup(i);
      if (!(comment instanceof PDFDict) || comment.lookup(PDFName.of('Subtype')) !== PDFName.of('FileAttachment')) return [];
      const entry = comment.get(PDFName.of('FS'));
      const fileSpec = entry && requireObject(doc, entry, `the file attached to page ${idx + 1}`);
      // Without EF, the comment only names a file elsewhere.
      return fileSpec instanceof PDFDict && fileSpec.has(PDFName.of('EF')) ? [{ fileSpec, pageNumber: idx + 1 }] : [];
    });
  });
}

function collectNameTreeAttachments(
  doc: PDFDocument,
  node: PDFDict,
  out: PdfAttachmentItem[],
  byFile: Map<PDFDict, PdfAttachmentItem>,
  visited = new Set<PDFDict>()
): void {
  if (visited.has(node)) return;
  visited.add(node);
  const namesArr = node.lookupMaybe(PDFName.of('Names'), PDFArray);
  if (namesArr) {
    for (let i = 0; i + 1 < namesArr.size(); i += 2) {
      const name = decodePdfText(doc.context.lookup(namesArr.get(i)));
      const fileSpec = requireObject(doc, namesArr.get(i + 1), `the attachment "${name}"`);
      if (!(fileSpec instanceof PDFDict)) continue;
      const item = readAttachment(doc, fileSpec, name || `attachment-${out.length + 1}`);
      out.push(item);
      byFile.set(fileSpec, item);
    }
  }

  const kidsArr = node.lookupMaybe(PDFName.of('Kids'), PDFArray);
  if (kidsArr) {
    for (let i = 0; i < kidsArr.size(); i++) {
      const kid = doc.context.lookup(kidsArr.get(i));
      if (kid instanceof PDFDict) {
        collectNameTreeAttachments(doc, kid, out, byFile, visited);
      }
    }
  }
}

export async function inspectPdfAttachments(pdfBytes: Uint8Array): Promise<PdfAttachmentItem[]> {
  const doc = await loadReadablePdf(pdfBytes, { updateMetadata: false });
  const names = doc.catalog.lookupMaybe(PDFName.of('Names'), PDFDict);
  const ef = names?.lookupMaybe(PDFName.of('EmbeddedFiles'), PDFDict);
  const items: PdfAttachmentItem[] = [];
  const byFile = new Map<PDFDict, PdfAttachmentItem>();
  if (ef) collectNameTreeAttachments(doc, ef, items, byFile);
  for (const { fileSpec, pageNumber } of listCommentFiles(doc)) {
    let item = byFile.get(fileSpec);
    if (!item) {
      item = readAttachment(doc, fileSpec, `attachment-${items.length + 1}`);
      items.push(item);
      byFile.set(fileSpec, item);
    }
    if (!item.pages?.includes(pageNumber)) item.pages = [...(item.pages ?? []), pageNumber];
  }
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
