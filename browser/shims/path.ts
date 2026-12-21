/** node:path for the files in memory: every path starts with "/". */
export const isAbsolute = (path: string): boolean => path.startsWith('/');

export function resolve(...parts: string[]): string {
  const kept: string[] = [];
  const from = parts.findLastIndex(isAbsolute);
  for (const part of parts.slice(Math.max(from, 0)).join('/').split('/')) {
    if (part === '..') kept.pop();
    else if (part && part !== '.') kept.push(part);
  }
  return `/${kept.join('/')}`;
}

export const join = (...parts: string[]): string => resolve('/', parts.join('/'));
export const dirname = (path: string): string => resolve(path, '..');

export function basename(path: string, suffix = ''): string {
  const name = path.replace(/\/+$/, '').split('/').pop() ?? '';
  return suffix && name !== suffix && name.endsWith(suffix) ? name.slice(0, -suffix.length) : name;
}

export function extname(path: string): string {
  const name = basename(path);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot) : '';
}

export function relative(from: string, to: string): string {
  const [a, b] = [from, to].map((path) => resolve(path).split('/').filter(Boolean));
  let same = 0;
  while (same < a.length && a[same] === b[same]) same++;
  return [...a.slice(same).map(() => '..'), ...b.slice(same)].join('/');
}

export const sep = '/';
export default { basename, dirname, extname, isAbsolute, join, relative, resolve, sep };
