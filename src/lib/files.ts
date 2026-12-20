import { lstat, open, readFile, realpath, stat, unlink } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { type Args, type Context, type OutputFile, ToolError } from './operation';

export const MAX_FILE_BYTES = 100 * 1024 * 1024;

const SECRET_FILE =
  /^(\.env(\..*)?|.*\.(pem|key|pfx|p12|ppk|kdbx|jks|keystore)|id_(rsa|dsa|ecdsa|ed25519)(\.pub)?|(.*[-_.])?credentials(\..*)?|secrets?\.(json|ya?ml|toml|txt|env))$/i;
const DEVICE = /^(con|prn|aux|nul|conin\$|conout\$|com[0-9\u00b9\u00b2\u00b3]|lpt[0-9\u00b9\u00b2\u00b3])(\..*)?$/i;

/** Refuses paths that this program must never touch, whoever asks. */
function checkShape(path: string): void {
  const refuse = (why: string): never => {
    throw new ToolError('REFUSED_PATH', `${why}: ${path}`, 'Use an ordinary local file.');
  };
  if (!path || path.includes('\0')) refuse('Not a file path');
  if (/^[\\/]{2}/.test(path)) refuse('Network and device paths are refused');
  if (!isAbsolute(path) || (process.platform === 'win32' && !/^[a-z]:[\\/]/i.test(path))) {
    throw new ToolError('INVALID_INPUT', `The path must be absolute: ${path}`, 'Give the whole path, such as C:/folder/file.csv.');
  }
  const parts = path.replace(/^[a-z]:/i, '').split(/[\\/]+/).filter((part) => part && part !== '.' && part !== '..');
  parts.forEach((part, i) => {
    if (part.includes(':')) refuse('A colon inside a path is refused');
    if (DEVICE.test(part)) refuse('Device names are refused');
    if (/[. ]$/.test(part)) refuse('A name that ends with a dot or a space is refused');
    const isWorktreeFolder = part === '.claude' && parts[i + 1] === 'worktrees' && i + 3 < parts.length;
    if (SECRET_FILE.test(part) || (part.startsWith('.') && !isWorktreeFolder)) refuse('Hidden folders and files that may hold passwords or keys are refused');
  });
}

function isInside(folder: string, path: string): boolean {
  const way = relative(folder, path);
  return way === '' || (!/^\.\.([\\/]|$)/.test(way) && !isAbsolute(way));
}

/**
 * File access for one call. Without approval, only files in the current folder can be read and
 * nothing can be written: the command for approved calls goes through the normal permission question.
 */
export function createContext(cwd: string, approved: boolean): Context {
  const real = async (path: string): Promise<string> => {
    checkShape(path);
    let found: string;
    try {
      found = await realpath(resolve(path));
    } catch (error) {
      const { code } = error as NodeJS.ErrnoException;
      throw new ToolError('FILE_ERROR', code === 'ENOENT' || code === 'ENOTDIR' ? `There is no file or folder at ${path}` : `${path} cannot be opened (${code})`);
    }
    // A link may lead to a place that is refused.
    checkShape(found);
    return found;
  };
  const readable = async (path: string): Promise<string> => {
    const found = await real(path);
    if (!approved && !isInside(await realpath(cwd), found)) {
      throw new ToolError('NEEDS_APPROVAL', `${path} is outside the current folder`, 'Send the same request with run-approved instead of run.');
    }
    return found;
  };
  const context: Context = {
    async checkInput(path) {
      const file = await readable(path);
      if (!(await stat(file)).isFile()) throw new ToolError('FILE_ERROR', `${path} is not a file`);
      return file;
    },
    async checkFolder(path) {
      const folder = await readable(path);
      if (!(await stat(folder)).isDirectory()) throw new ToolError('FILE_ERROR', `${path} is not a folder`);
      return folder;
    },
    async readFile(path) {
      const file = await context.checkInput(path);
      const { size } = await stat(file);
      if (size > MAX_FILE_BYTES) throw new ToolError('TOO_LARGE', `${path} has ${size} bytes; the limit is ${MAX_FILE_BYTES}`);
      return new Uint8Array(await readFile(file));
    },
    async checkOutput(path) {
      checkShape(path);
      if (!approved) throw new ToolError('NEEDS_APPROVAL', 'This call creates a file', 'Send the same request with run-approved instead of run.');
      const full = resolve(path);
      const folder = await real(dirname(full));
      if (!(await stat(folder)).isDirectory()) throw new ToolError('FILE_ERROR', `${dirname(full)} is not a folder`);
      const target = join(folder, basename(full));
      const exists = await lstat(target).then(() => true, () => false);
      if (exists) throw new ToolError('FILE_ERROR', `${path} already exists, and existing files are never replaced`, 'Choose another name.');
      return target;
    }
  };
  return context;
}

/** Writes new files: all of them or none. */
export async function writeNewFiles(files: OutputFile[]): Promise<void> {
  const written: string[] = [];
  try {
    for (const { path, bytes } of files) {
      const handle = await open(path, 'wx');
      written.push(path);
      try {
        await handle.writeFile(bytes);
      } finally {
        await handle.close();
      }
    }
  } catch (error) {
    await Promise.all(written.map((path) => unlink(path).catch(() => {})));
    const { code, message } = error as NodeJS.ErrnoException;
    throw new ToolError('FILE_ERROR', code === 'EEXIST' ? 'A file with this name already exists, and existing files are never replaced' : `The result cannot be written: ${message}`);
  }
}

/** Reads text strictly: a wrong encoding is an error, never replaced signs. */
export async function readText(context: Context, args: Args, suffix = ''): Promise<string> {
  const text: string | undefined = args[`text${suffix}`];
  const path: string | undefined = args[`path${suffix}`];
  const encoding: string | undefined = args[`encoding${suffix}`];
  if ((text === undefined) === (path === undefined)) throw new ToolError('INVALID_INPUT', `Give exactly one of text${suffix} and path${suffix}`);
  if (path === undefined) {
    if (encoding !== undefined) throw new ToolError('INVALID_INPUT', `encoding${suffix} is only for path${suffix}`);
    return text!;
  }
  const bytes = await context.readFile(path);
  try {
    return new TextDecoder(encoding ?? 'utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new ToolError('INVALID_INPUT', `${path} is not valid ${encoding ?? 'utf-8'} text`, `State encoding${suffix}: utf-8, utf-16le, utf-16be or windows-1252.`);
  }
}
