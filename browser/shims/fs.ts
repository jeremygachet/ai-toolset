/**
 * node:fs and node:fs/promises with the files in memory: a page cannot read the disk.
 * The files that the visitor picked are under /in, and the new ones go to /out.
 */
import { dirname, resolve } from './path';

const files = new Map<string, Uint8Array>();
const folders = new Set<string>();

/** Forgets every file, then puts the given ones in place. */
export function mount(given: Record<string, Uint8Array>): void {
  files.clear();
  folders.clear();
  for (const folder of ['/', '/in', '/out']) folders.add(folder);
  for (const [path, bytes] of Object.entries(given)) {
    const full = resolve('/in', path);
    files.set(full, bytes);
    for (let folder = dirname(full); !folders.has(folder); folder = dirname(folder)) folders.add(folder);
  }
}
mount({});

function fail(code: string, path: string): never {
  throw Object.assign(new Error(`${code}: ${path}`), { code });
}

function info(path: string, big = false) {
  const full = resolve(path);
  const bytes = files.get(full);
  if (!bytes && !folders.has(full)) fail('ENOENT', path);
  const number = (value: number) => (big ? BigInt(value) : value);
  return {
    size: number(bytes?.length ?? 0),
    nlink: number(1),
    ino: number(0),
    dev: number(0),
    isFile: () => bytes !== undefined,
    isDirectory: () => bytes === undefined,
    isSymbolicLink: () => false
  };
}

/** pdf-assembly.ts asks whether the character maps are in one file: in a page they are not. */
export const existsSync = (path: string) => files.has(resolve(path));

export const stat = async (path: string, options?: { bigint?: boolean }) => info(path, options?.bigint);
export const lstat = stat;

export async function realpath(path: string): Promise<string> {
  info(path);
  return resolve(path);
}

export async function readFile(path: string): Promise<Uint8Array> {
  return files.get(resolve(path)) ?? fail('ENOENT', path);
}

export async function readdir(path: string): Promise<string[]> {
  const start = resolve(path) === '/' ? '/' : `${resolve(path)}/`;
  return [...files.keys(), ...folders].filter((one) => one !== start && one.startsWith(start) && !one.slice(start.length).includes('/')).map((one) => one.slice(start.length));
}

export async function unlink(path: string): Promise<void> {
  if (!files.delete(resolve(path))) fail('ENOENT', path);
}

/** Only for new files, as the program opens them ("wx"). */
export async function open(path: string, flags: string) {
  const full = resolve(path);
  if (flags !== 'wx') fail('EINVAL', path);
  if (files.has(full) || folders.has(full)) fail('EEXIST', path);
  files.set(full, new Uint8Array());
  return {
    writeFile: async (bytes: Uint8Array) => void files.set(full, bytes),
    close: async () => {}
  };
}

export async function* createReadStream(path: string, { highWaterMark = 1 << 20 } = {}) {
  const bytes = await readFile(path);
  for (let at = 0; at < bytes.length; at += highWaterMark) yield bytes.subarray(at, at + highWaterMark);
}

export default {};
