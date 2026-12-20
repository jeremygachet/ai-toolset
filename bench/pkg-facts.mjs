import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const modules = join(import.meta.dirname, 'node_modules');
const manifest = (name) => JSON.parse(readFileSync(join(modules, name, 'package.json'), 'utf8'));

/** The package and every package it needs when it runs. */
export function closure(name, seen = new Set()) {
  if (seen.has(name)) return seen;
  seen.add(name);
  for (const dependency of Object.keys(manifest(name).dependencies ?? {})) closure(dependency, seen);
  return seen;
}

const walk = (dir) => readdirSync(dir).flatMap((entry) => {
  const path = join(dir, entry);
  if (entry === 'node_modules') return [];
  return statSync(path).isDirectory() ? walk(path) : [path];
});

/** Counts the places where the JavaScript of the package and its dependencies builds code from text. */
export function dynamicCode(name) {
  const found = [];
  for (const pkg of closure(name)) {
    for (const file of walk(join(modules, pkg)).filter((path) => /\.(c|m)?js$/.test(path) && !/\.min\./.test(path))) {
      const code = readFileSync(file, 'utf8').split('\n').filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line)).join('\n');
      const count = (code.match(/\bnew Function\b|\beval\s*\(|(?<![.\w])Function\s*\(/g) ?? []).length;
      if (count) found.push(`${file.slice(modules.length + 1).replaceAll('\\', '/')} x${count}`);
    }
  }
  return found;
}

export const packageFact = (name) => `${closure(name).size} package(s) installed for it: ${[...closure(name)].join(', ')}`;
export const codeFact = (name) => {
  const found = dynamicCode(name);
  return found.length ? `new Function/eval in the source: ${found.length} file(s): ${found.slice(0, 6).join('; ')}` : 'no new Function, eval or Function() in the source (all .js files of the package and its dependencies, comment lines skipped)';
};
