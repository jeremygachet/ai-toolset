// Usage: node scripts/build-plugin.mjs [--check]
// Builds the skill of the plugin that the marketplace of this repository offers, in plugins/toolset. It is committed:
// Claude Code installs the files of the repository. --check writes nothing, and fails when they are not what the sources build.
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const plugin = join(root, 'plugins', 'toolset');
const skill = join(plugin, 'skills', 'toolset');
const manifest = join(plugin, '.claude-plugin', 'plugin.json');
const check = process.argv.includes('--check');
const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const written = JSON.parse(await readFile(manifest, 'utf8'));

const files = async (folder) => (await readdir(folder, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map((entry) => relative(folder, join(entry.parentPath, entry.name)))
  .sort();

const temporary = await mkdtemp(join(tmpdir(), 'toolset-plugin-'));
try {
  const built = join(temporary, 'toolset');
  execFileSync(process.execPath, [join(root, 'scripts', 'build-skill.mjs'), built], { stdio: ['ignore', 'ignore', 'inherit'] });
  if (check) {
    const now = await files(skill);
    const wanted = await files(built);
    const wrong = [...new Set([...now, ...wanted])].filter((file) => !now.includes(file) || !wanted.includes(file));
    for (const file of wanted.filter((one) => now.includes(one))) {
      if (!(await readFile(join(skill, file))).equals(await readFile(join(built, file)))) wrong.push(file);
    }
    if (written.version !== version) wrong.push(`the version ${written.version} of plugin.json, when package.json says ${version}`);
    if (wrong.length) throw new Error(`The plugin is not up to date, run node scripts/build-plugin.mjs:\n${wrong.join('\n')}`);
    console.log(`The plugin ${version} is up to date: ${wanted.length} files.`);
  } else {
    await rm(skill, { recursive: true, force: true });
    await cp(built, skill, { recursive: true });
    // Users get a new version of the plugin only when this number changes.
    await writeFile(manifest, `${JSON.stringify({ ...written, version }, null, 2)}\n`);
    console.log(`The plugin ${version} is built: ${(await files(skill)).length} files in ${skill}`);
  }
} finally {
  await rm(temporary, { recursive: true, force: true });
}
