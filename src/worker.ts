import { describeFailure, perform, type Performed, type Failure } from './lib/execute';

// The program that started this one is gone: nobody waits for the answer.
process.once('disconnect', () => process.exit());
process.once('message', async ({ operation, args, cwd, approved }: { operation: string; args: object; cwd: string; approved: boolean }) => {
  let answer: Performed | { failure: Failure };
  try {
    answer = await perform(operation, args, { cwd, approved });
  } catch (error) {
    answer = { failure: describeFailure(error, operation) };
  }
  process.send!(answer);
});
