import { describeFailure, perform, type Performed, type Failure } from './lib/core';
import { loadFamily } from './lib/family';

// The program that started this one is gone: nobody waits for the answer.
process.once('disconnect', () => process.exit());
process.on('message', async ({ family, operation, args, cwd, approved }: { family: string; operation: string; args: object; cwd: string; approved: boolean }) => {
  let answer: Performed | { failure: Failure };
  try {
    await loadFamily(family);
    answer = await perform(operation, args, { cwd, approved });
  } catch (error) {
    answer = { failure: describeFailure(error, operation) };
  }
  process.send!(answer);
});
