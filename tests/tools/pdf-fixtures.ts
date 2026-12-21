import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tempFolder } from './helpers';

export const A4: [number, number] = [595.28, 841.89];

/** A folder of its own for the PDF files of one test file, with the path of a name and a way to save bytes under it. */
export function pdfFolder() {
  const folder = tempFolder();
  const at = (name: string) => join(folder, name);
  const save = (name: string, bytes: Uint8Array) => {
    writeFileSync(at(name), bytes);
    return at(name);
  };
  return { folder, at, save };
}
