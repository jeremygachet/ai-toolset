import type { Args } from './lib/operation';
import { performLoaded } from './lib/family';

// The program that started this one is gone: nobody waits for the answer.
process.once('disconnect', () => process.exit());
process.on('message', async ({ family, operation, args, cwd, approved }: { family: string; operation: string; args: object; cwd: string; approved: boolean }) => {
  process.send!(await performLoaded(family, operation, args as Args, { cwd, approved }));
});
