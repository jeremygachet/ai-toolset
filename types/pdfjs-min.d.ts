// The minified build of pdf.js has the same API as the full one, but no types of its own.
declare module 'pdfjs-dist/legacy/build/pdf.min.mjs' {
  export * from 'pdfjs-dist';
}
