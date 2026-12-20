import { lstat, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { type Context, type Family, ToolError } from '../lib/operation';

/** Together with the short lists below, this stays under the limit of a result. */
const PAGE_LENGTH = 8_000;
const SHORT_LIST = 10;

const show = (path: string) => (process.platform === 'win32' ? path.replaceAll('\\', '/') : path);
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
      found.files.push({ path: real, size: info.size });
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

export const hashFiles: Family = {
  id: 'fichiers',
  title: 'Empreintes et doublons de fichiers',
  operations: [
    {
      name: 'checksum_file',
      title: "Calculer l'empreinte d'un fichier (SHA-256, MD5...) et la comparer à celle attendue",
      fields: {
        path: { type: 'string', description: 'Absolute path of the file.' },
        algorithm: { type: 'string', enum: ['md5', 'sha1', 'sha256', 'sha384', 'sha512'] },
        expected_hash: { type: 'string', description: 'In hexadecimal. The result then says whether it matches.' }
      },
      required: ['path', 'algorithm'],
      slow: true,
      example: { path: 'C:/dossier/fichier.zip', algorithm: 'sha256' },
      async run({ path, algorithm, expected_hash }, context) {
        const file = await context.checkInput(path);
        const { checksumFile } = await import('../../vendor/jellykit/engines/encoding-crypto');
        const { hex, bytes, match, warnings } = await checksumFile(file, algorithm, expected_hash);
        return { result: { algorithm, hash: hex, bytes, ...(match !== null && { match }) }, warnings };
      }
    },
    {
      name: 'find_duplicate_files',
      title: 'Trouver les fichiers au contenu identique dans des dossiers ou une liste de fichiers',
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
        const { findDuplicateFiles } = await import('../../vendor/jellykit/engines/zip-binary-engine');
        const analysis = candidates.length ? await findDuplicateFiles(candidates) : undefined;
        const groups = analysis?.duplicateGroups ?? [];
        const empty = analysis?.emptyFiles.map(({ path }) => path) ?? [];
        const hardLinks = analysis?.repeatedPaths ?? [];
        const notRead = analysis?.unreadable.map(({ path }) => path) ?? [];
        const unreadable = [...found.unreadable, ...notRead];

        // One entry for each file, so that even a group with thousands of copies can be cut into parts.
        const lines = groups.flatMap(({ files }, i) => files.map(({ path }) => ({ group: i, path: show(path) })));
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
            extra_copies: analysis?.duplicateFileCount ?? 0,
            reclaimable_bytes: analysis?.reclaimableBytes ?? 0,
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
