import { parentPort, workerData } from 'node:worker_threads';
import { describeFailure, perform } from './lib/execute';

const { operation, args, cwd, approved } = workerData;
try {
  parentPort!.postMessage(await perform(operation, args, { cwd, approved }));
} catch (error) {
  parentPort!.postMessage({ failure: describeFailure(error, operation) });
}
