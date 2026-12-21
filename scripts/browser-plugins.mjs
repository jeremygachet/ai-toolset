// What the browser build changes on the way: modules of Node become the files of browser/shims. No tool is changed.
import { fileURLToPath } from 'node:url';

const shims = new URL('../browser/shims/', import.meta.url);
export const SHIMS = { crypto: 'crypto', fs: 'fs', 'fs/promises': 'fs', module: 'pdfjs-files', path: 'path', url: 'pdfjs-files', vm: 'vm', zlib: 'zlib' };

export const nodeShims = {
  name: 'node-shims',
  setup(builder) {
    builder.onResolve({ filter: new RegExp(`^(node:.*|${Object.keys(SHIMS).join('|')})$`) }, ({ path, importer }) => {
      const name = path.replace(/^node:/, '');
      if (!Object.hasOwn(SHIMS, name)) return { errors: [{ text: `${importer} needs ${path}, which has no replacement in browser/shims` }] };
      return { path: fileURLToPath(new URL(`${SHIMS[name]}.ts`, shims)) };
    });
    // pdf.js is copied as it is, next to the program.
    builder.onResolve({ filter: /^pdfjs-dist\// }, ({ path }) => ({ path: path.replace(/^pdfjs-dist\//, './pdfjs/'), external: true }));
  }
};
