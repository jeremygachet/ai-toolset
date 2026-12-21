# Toolset in the browser

The browser version runs the same tools as the version for Claude, in a web page. Everything runs on the visitor's device: no text and no file is sent to a server.

It is separate from the version for Claude. Installing the skill for Claude never includes it, and the browser version never includes the skill.

## Build

```powershell
npm run build:browser
```

This writes the folder `dist/browser`. Serve that folder over http to use it.

## Use it in a page

```js
import { createToolset } from './toolset.mjs';

const toolset = createToolset();
const { operations } = await toolset.catalog();

// A call without file. Each tool has an example of its args in the catalogue.
const { response } = await toolset.run({ operation: 'percentage', args: operations.percentage.example });
console.log(response.result);

// A call on a file that the visitor picked (fileInput is an <input type="file">).
// The file is named /in/<name> in the args; the new files come back under /out.
const picked = { 'sales.csv': fileInput.files[0] };
const { response: answer, files } = await toolset.run(
  { operation: 'csv_to_json', args: { path: '/in/sales.csv', delimiter: 'auto', has_header: true, output_path: '/out/sales.json' } },
  picked
);
for (const [path, bytes] of Object.entries(files)) {
  const link = URL.createObjectURL(new Blob([bytes])); // a link to download /out/<name>
}

// Stop the call that is running; close ends the worker.
toolset.cancel();
toolset.close();
```

- `run` takes `{ operation, args }`, or the same JSON as a string. Calls run one after the other.
- `run` gives `{ response, files }`. `response` has `result`, `outputs`, `assumptions`, `warnings` and `untrusted_content`. On a problem it has `error` with `code`, `message` and `fix`.
- `catalog()` gives the tools, their fields and their examples.

## What is in the folder

- `toolset.ts`: what a page imports (`createToolset`).
- `worker.ts`: runs a call in a web worker, so the page stays free.
- `engine.ts`: runs one call on files in memory. The worker and the tests both use it.
- `shims/`: replacements for the Node modules that the tools use.
- `index.html`: a test page. Pick a tool, pick files, run it.

## Differences from the version for Claude

- Files live in memory, not on the disk. The visitor's files are read as `/in/<name>`, and new files go to `/out/<name>`.
- A call is stopped after 10 seconds. The limit is 60 seconds for the first call of a family and for the tools that are marked slow. When a call is stopped, the worker is ended and the next call starts a new one.
- An answer over 20,000 characters is an error, unless the call has `output_path`. With `output_path`, the whole answer goes to a new file under `/out`.

## Try the test page

The page loads its files with `fetch` and runs a worker, so it must be served over http on localhost. Opening `index.html` as a file does not work.

Serve the folder `dist/browser` with any static http server on localhost, then open `http://localhost:<port>/index.html` (use the port of your server).
