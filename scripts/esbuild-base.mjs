// The esbuild options the skill build and the docs build have in common.
export const base = {
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node24',
  logLevel: 'warning',
  // pdf.js is copied as it is: it is not bundled.
  external: ['pdfjs-dist', 'pdfjs-dist/*'],
  // Older packages call require, which a module does not have.
  banner: { js: "import { createRequire as createRequireHere } from 'node:module'; const require = createRequireHere(import.meta.url);" }
};
