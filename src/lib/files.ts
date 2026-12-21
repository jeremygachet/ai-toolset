import { lstat, open, readFile, realpath, stat, unlink } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { type Args, type Context, type OutputFile, perItem, ToolError } from './operation';
import { exactlyOne, invalid } from './validate';

export const MAX_FILE_BYTES = 100 * 1024 * 1024;

const SECRET_FILE =
  /^(.*\.(env|pem|key|pfx|p12|ppk|kdbx|jks|keystore)|id_(rsa|dsa|ecdsa|ed25519)(\..*)?|(.*[-_. ])?credentials?([-_. ].*)?|secrets?\.(json|ya?ml|toml|txt|env))$/i;
const DEVICE = /^(con|prn|aux|nul|conin\$|conout\$|com[0-9\u00b9\u00b2\u00b3]|lpt[0-9\u00b9\u00b2\u00b3]) *(\..*)?$/i;

/** Refuses paths that this program must never touch, whoever asks. */
function checkShape(path: string): void {
  const refuse = (why: string): never => {
    throw new ToolError('REFUSED_PATH', `${why}: ${path}`, 'Use an ordinary local file.');
  };
  if (!path || path.includes('\0')) refuse('Not a file path');
  if (/^[\\/]{2}/.test(path)) refuse('Network and device paths are refused');
  if (!isAbsolute(path) || (process.platform === 'win32' && !/^[a-z]:[\\/]/i.test(path))) {
    // Git Bash writes C:/folder as /c/folder, which Windows would look for in another place.
    const [, drive, rest = ''] = /^\/([a-z])(\/.*)?$/i.exec(path) ?? [];
    const example = drive && process.platform === 'win32' ? `${drive.toUpperCase()}:${rest || '/'}` : 'C:/folder/file.csv';
    throw invalid(`The path must be absolute, with its drive letter: ${path}`, `Give the whole path, such as ${example}.`);
  }
  const parts = path.replace(/^[a-z]:/i, '').split(/[\\/]+/).filter((part) => part && part !== '.' && part !== '..');
  parts.forEach((part, i) => {
    if (part.includes(':')) refuse('A colon inside a path is refused');
    if (process.platform === 'win32' && /[<>"|?*\x00-\x1f]/.test(part)) refuse('Windows does not allow < > " | ? * or a line break in a name');
    if (DEVICE.test(part)) refuse('Device names are refused');
    if (/[. ]$/.test(part)) refuse('A name that ends with a dot or a space is refused');
    const isWorktreeFolder = part === '.claude' && parts[i + 1] === 'worktrees' && i + 2 < parts.length;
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

/** The encoding that the first bytes of a file announce. */
function markedEncoding([a, b, c]: Uint8Array): string | undefined {
  if (a === 0xef && b === 0xbb && c === 0xbf) return 'utf-8';
  if (a === 0xff && b === 0xfe) return 'utf-16le';
  if (a === 0xfe && b === 0xff) return 'utf-16be';
}

function decode(bytes: Uint8Array, encoding: string): string | undefined {
  try {
    const text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
    // The decoder accepts the five bytes that windows-1252 leaves without a meaning.
    return encoding === 'windows-1252' && /[\x81\x8d\x8f\x90\x9d]/.test(text) ? undefined : text;
  } catch {
    return undefined;
  }
}

/** Reads text strictly: a wrong encoding is an error, never replaced or wrong signs. What was left out goes to notes. */
export async function readText(context: Context, args: Args, suffix = '', notes: string[] = []): Promise<string> {
  const text: string | undefined = args[`text${suffix}`];
  const path: string | undefined = args[`path${suffix}`];
  const encoding: string | undefined = args[`encoding${suffix}`];
  exactlyOne(text, path, `text${suffix}`, `path${suffix}`);
  if (path === undefined) {
    if (encoding !== undefined) throw invalid(`encoding${suffix} is only for path${suffix}`);
    return text!;
  }
  const bytes = await context.readFile(path);
  const used = encoding ?? 'utf-8';
  const marked = markedEncoding(bytes);
  if (marked && marked !== used) throw invalid(`${path} is not ${used}: its first bytes say ${marked}`, `Give encoding${suffix}: ${marked}.`);
  const decoded = decode(bytes, used);
  if (decoded === undefined) throw invalid(`${path} is not valid ${used} text`, `State encoding${suffix}: utf-8, utf-16le, utf-16be or windows-1252.`);
  if (decoded.includes('\0')) throw invalid(`${path} holds NUL signs: it is not a text file, or not ${used}`, `For a text file, state encoding${suffix}: utf-16le or utf-16be is likely.`);
  if (!marked && used !== 'utf-8') {
    // Bytes of another encoding are almost never valid UTF-8 by chance.
    const asUtf8 = decode(bytes, 'utf-8');
    if (asUtf8 !== undefined && asUtf8 !== decoded && !asUtf8.includes('\0')) throw invalid(`${path} is utf-8 text, not ${used}`, `Leave encoding${suffix} out.`);
  }
  if (marked) notes.push(`The byte order mark at the start of path${suffix} is not part of the text.`);
  return decoded;
}

/** The text of one file of a list, or why it cannot be read. A file that is refused or needs approval stops the whole call. */
export async function readTextOrFailure(context: Context, path: string, encoding: string | undefined, notes: string[]): Promise<string | { failure: string }> {
  try {
    return await readText(context, { path, encoding }, '', notes);
  } catch (error) {
    return { failure: perItem(error).message };
  }
}

/**
 * The text of each of several documents, or the reason why it cannot be read.
 * A file that is refused or needs approval stops the whole call; any other problem belongs to its document.
 */
export async function readEach(context: Context, args: Args, notes: string[]): Promise<Array<string | { failure: string }>> {
  const fromPaths: string[] | undefined = args.paths;
  const own: string[] = [];
  const documents = await Promise.all(
    (fromPaths ?? (args.texts as string[])).map(async (entry) => (fromPaths ? readTextOrFailure(context, entry, args.encoding, own) : entry))
  );
  notes.push(...new Set(own));
  return documents;
}
