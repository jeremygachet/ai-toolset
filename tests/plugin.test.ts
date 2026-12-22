import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The marketplace of this repository, and the plugin that it offers: Claude Code installs what is committed.
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

describe('the marketplace of the repository', () => {
  it('offers the plugin of the folder plugins/toolset, under the same name, at the version of the project', () => {
    const market = json('.claude-plugin/marketplace.json');
    expect(market).toMatchObject({ name: 'jaycreation', owner: { name: 'jaycreation' } });
    expect(market.plugins).toMatchObject([{ name: 'toolset', source: './plugins/toolset' }]);
    expect(json('plugins/toolset/.claude-plugin/plugin.json')).toMatchObject({ name: 'toolset', version: json('package.json').version });
  });
  it('holds the built skill, with no more files than a skill may have, and git takes each of them', () => {
    const skill = 'plugins/toolset/skills/toolset';
    for (const file of ['SKILL.md', 'program/toolset.mjs', 'program/node_modules/pdfjs-dist/cmaps.bin']) expect(existsSync(`${skill}/${file}`), file).toBe(true);
    expect(readdirSync(skill, { recursive: true, withFileTypes: true }).filter((one) => one.isFile()).length).toBeLessThanOrEqual(200);
    // An ignored file would be missing from every install: the rule for node_modules of .gitignore must not reach the plugin.
    expect(execFileSync('git', ['ls-files', '--others', '--ignored', '--exclude-standard', 'plugins'], { encoding: 'utf8' })).toBe('');
  });
});
