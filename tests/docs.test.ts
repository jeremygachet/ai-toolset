import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';

// The script runs every example, checks every link, and compares the result with the pages in the repository.
it('has a current page for each tool, with examples that work', async () => {
  const { stdout } = await promisify(execFile)(process.execPath, ['scripts/build-docs.mjs', '--check']);
  expect(stdout).toContain('263 pages checked');
});
