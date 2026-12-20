import { lstat, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { type Context, type Family, ToolError } from '../lib/operation';

/** Together with the short lists below, this stays under the limit of a result. */
const PAGE_LENGTH = 8_000;
const SHORT_LIST = 10;

const show = (path: string) => (process.platform === 'win32' ? path.replaceAll('\\', '/') : path);
const ALGORITHMS = ['md5', 'sha1', 'sha256', 'sha384', 'sha512'];
const isCode = (error: unknown, code: string) => error instanceof ToolError && error.code === code;

interface Found {
  files: Array<{ path: string; size: number }>;
  links: string[];
  subfolders: string[];
  refused: string[];
  unreadable: string[];
}

/** Lists the files to compare. Every path goes through the safety checks, also those found in folders. */
async function collect(paths: string[], recursive: boolean, context: Context): Promise<Found> {
  const found: Found = { files: [], links: [], subfolders: [], refused: [], unreadable: [] };
  const seen = new Set<string>();

  const visit = async (path: string, isGiven: boolean): Promise<void> => {
    const info = await lstat(path);
    if (info.isSymbolicLink()) {
      found.links.push(path);
      return;
    }
    const isFolder = info.isDirectory();
    if (isFolder && !isGiven && !recursive) {
      found.subfolders.push(path);
      return;
    }
    const real = isFolder ? await context.checkFolder(path) : await context.checkInput(path);
    // A path given twice is not a copy of itself.
    if (seen.has(real)) return;
    seen.add(real);
    if (!isFolder) {
      if (info.isFile()) found.files.push({ path: real, size: info.size });
      else found.unreadable.push(path);
      return;
    }
    for (const name of (await readdir(real)).sort()) {
      const inner = join(real, name);
      try {
        await visit(inner, false);
      } catch (error) {
        (isCode(error, 'REFUSED_PATH') ? found.refused : found.unreadable).push(inner);
      }
    }
  };

  for (const path of paths) {
    // Before anything else is read, so that a wrong path or a missing approval stops the call.
    await context.checkInput(path).catch((error) => {
      if (isCode(error, 'FILE_ERROR')) return context.checkFolder(path);
      throw error;
    });
    await visit(path, true);
  }
  found.subfolders = found.subfolders.filter((path) => !seen.has(path));
  return found;
}

interface Group {
  hash: string;
  size: number;
  wasted: number;
  files: string[];
}

/** Compares files by SHA-256. A hard link is another name of a file that was already counted, and an empty file is never a copy. */
async function compare(paths: string[]): Promise<{ groups: Group[]; empty: string[]; hardLinks: string[]; notRead: string[] }> {
  if (paths.length === 0) return { groups: [], empty: [], hardLinks: [], notRead: [] };
  const { hashFile } = await import('../../vendor/jellykit/engines/encoding-crypto');
  const byHash = new Map<string, Group>();
  const seen = new Set<string>();
  const empty: string[] = [];
  const hardLinks: string[] = [];
  const notRead: string[] = [];
  for (const path of paths) {
    try {
      const info = await stat(path, { bigint: true });
      const key = info.nlink > 1n && info.ino > 0n ? `${info.dev}:${info.ino}` : path;
      if (seen.has(key)) {
        hardLinks.push(path);
        continue;
      }
      seen.add(key);
      const { hex, bytes } = info.size === 0n ? { hex: '', bytes: 0 } : await hashFile(path, 'sha256');
      if (bytes === 0) {
        empty.push(path);
        continue;
      }
      const group = byHash.get(hex);
      if (group) {
        group.files.push(path);
        group.wasted += bytes;
      } else {
        byHash.set(hex, { hash: hex, size: bytes, wasted: 0, files: [path] });
      }
    } catch {
      notRead.push(path);
    }
  }
  const groups = [...byHash.values()].filter(({ files }) => files.length > 1).sort((a, b) => b.wasted - a.wasted);
  return { groups, empty, hardLinks, notRead };
}

export const hashFiles: Family = {
  id: 'files',
  title: 'File checksums and duplicates',
  operations: [
    {
      name: 'checksum_file',
      title: "Calculate a file's checksum (SHA-256, MD5...) and compare it with the expected value",
      fields: {
        path: { type: 'string', description: 'Absolute path of the file.' },
        algorithm: { type: 'string', enum: ALGORITHMS },
        algorithms: { type: 'array', items: { type: 'string', enum: ALGORITHMS }, minItems: 1, maxItems: 5, description: 'Several checksums from one read of the file. Instead of algorithm.' },
        expected_hash: { type: 'string', description: 'In hexadecimal. The result then says whether it matches. With algorithm only.' }
      },
      required: ['path'],
      hint: 'exactly one of algorithm, algorithms',
      slow: true,
      example: { path: 'C:/dossier/fichier.zip', algorithm: 'sha256' },
      async run({ path, algorithm, algorithms, expected_hash }, context) {
        if ((algorithm === undefined) === (algorithms === undefined)) throw new ToolError('INVALID_INPUT', 'Give exactly one of algorithm and algorithms');
        if (algorithms !== undefined && expected_hash !== undefined) throw new ToolError('INVALID_INPUT', 'expected_hash goes with algorithm, not with algorithms');
        const file = await context.checkInput(path);
        const engine = await import('../../vendor/jellykit/engines/encoding-crypto');
        if (algorithm !== undefined) {
          const { hex, bytes, match, warnings } = await engine.checksumFile(file, algorithm, expected_hash);
          return { result: { algorithm, hash: hex, bytes, ...(match !== null && { match }) }, warnings };
        }
        const unique: string[] = [...new Set<string>(algorithms)];
        if (unique.length !== algorithms.length) throw new ToolError('INVALID_INPUT', 'algorithms names an algorithm twice');
        const { hex, bytes } = await engine.hashFileWith(file, unique as Parameters<typeof engine.weakHashWarnings>[0][]);
        return {
          result: { bytes, hashes: hex },
          warnings: unique.flatMap((name) => engine.weakHashWarnings(name as Parameters<typeof engine.weakHashWarnings>[0]))
        };
      }
    },
    {
      name: 'find_duplicate_files',
      title: 'Find duplicate files in a folder and calculate the space the extra copies use',
      fields: {
        paths: { type: 'array', items: { type: 'string' }, minItems: 1, description: 'Absolute paths of files and folders.' },
        recursive: { type: 'boolean', description: 'Also searches subfolders. Default false.' },
        cursor: { type: 'integer', minimum: 1, description: 'For the next part of a long list: the next_cursor of the last answer.' }
      },
      required: ['paths'],
      slow: true,
      example: { paths: ['C:/dossier'], recursive: true },
      async run({ paths, recursive = false, cursor = 0 }, context) {
        const found = await collect(paths, recursive, context);
        const sizes = new Map<number, number>();
        for (const { size } of found.files) sizes.set(size, (sizes.get(size) ?? 0) + 1);
        // A file with a size of its own has no copy, so it does not have to be read.
        const candidates = found.files.filter(({ size }) => size === 0 || sizes.get(size)! > 1).map(({ path }) => path);
        const { groups, empty, hardLinks, notRead } = await compare(candidates);
        const unreadable = [...found.unreadable, ...notRead];

        // One entry for each file, so that even a group with thousands of copies can be cut into parts.
        const lines = groups.flatMap(({ files }, i) => files.map((path) => ({ group: i, path: show(path) })));
        if (cursor > 0 && cursor >= lines.length) throw new ToolError('INVALID_INPUT', `cursor ${cursor} is after the end of the list`, 'Use the next_cursor of the last answer, or leave cursor out.');
        const page: Array<{ group: number; copies: number; bytes_each: number; files: string[] }> = [];
        let next = cursor;
        for (let length = 0; next < lines.length && (length === 0 || length + lines[next].path.length < PAGE_LENGTH); next++) {
          const { group, path } = lines[next];
          if (page.at(-1)?.group !== group + 1) {
            page.push({ group: group + 1, copies: groups[group].files.length, bytes_each: groups[group].size, files: [] });
            length += 60;
          }
          page.at(-1)!.files.push(path);
          length += path.length + 3;
        }

        const others = Object.entries({
          empty_files: empty,
          hard_links: hardLinks,
          links_not_followed: found.links,
          subfolders_not_searched: found.subfolders,
          protected_not_read: found.refused,
          unreadable
        }).filter(([, list]) => list.length > 0);
        const warnings = [];
        if (unreadable.length) warnings.push(`${unreadable.length} file(s) or folder(s) could not be read, so copies among them are not found.`);
        if (found.refused.length) warnings.push(`${found.refused.length} hidden or protected file(s) or folder(s) were left out.`);
        if (found.subfolders.length) warnings.push(`${found.subfolders.length} subfolder(s) were not searched, because recursive is false.`);
        if (found.links.length) warnings.push(`${found.links.length} link(s) were not followed.`);
        if (next < lines.length) warnings.push('The list is not complete: send the same request with cursor set to next_cursor for the next part.');
        return {
          result: {
            files_compared: found.files.length - empty.length - hardLinks.length - notRead.length,
            groups_of_duplicates: groups.length,
            extra_copies: groups.reduce((total, { files }) => total + files.length - 1, 0),
            reclaimable_bytes: groups.reduce((total, { wasted }) => total + wasted, 0),
            ...Object.fromEntries(others.map(([name, list]) => [name, list.length])),
            ...(next < lines.length && { next_cursor: next })
          },
          data: {
            groups: page,
            ...Object.fromEntries(others.map(([name, list]) => [list.length > SHORT_LIST ? `${name}_first_${SHORT_LIST}` : name, list.slice(0, SHORT_LIST).map(show)]))
          },
          assumptions: [
            'Files are duplicates when their content is the same (size, then SHA-256). Names and dates do not count.',
            ...(empty.length ? ['Empty files are listed apart and are not counted as duplicates.'] : []),
            ...(hardLinks.length ? ['Hard links are other names of a file that was already counted; deleting them frees no space.'] : [])
          ],
          warnings
        };
      }
    }
  ]
};
