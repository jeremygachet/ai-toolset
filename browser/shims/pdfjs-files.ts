/** node:module and node:url, as pdf-assembly.ts uses them: to find the files of pdf.js, which the build puts in the folder pdfjs. */
const folder = new URL('./pdfjs/', import.meta.url).href;

export const createRequire = () => ({ resolve: (name: string) => name.replace(/^pdfjs-dist\//, folder) });
export const pathToFileURL = (url: string) => new URL(url);
export const fileURLToPath = (url: URL | string) => String(url);
export default { createRequire, fileURLToPath, pathToFileURL };
