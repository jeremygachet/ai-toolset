/** The worker: the page stays free while a tool works, and a tool that takes too long can be stopped. */
import { runCall } from './engine';

self.addEventListener('message', async ({ data: { families, json, files } }) => {
  const answer = await runCall(families, json, files);
  // As JSON, so that the page sees what the program for Claude would print.
  self.postMessage({ json: JSON.stringify(answer.response), files: answer.files });
});
