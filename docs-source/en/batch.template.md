---
title: "Run many Toolset calls at once: batch and tool list"
description: "Send 1 to 100 Toolset calls in one request, get one answer for each, and read the full tool list as JSON with list --json or tools.json."
lang: en
---

# Run many Toolset calls at once

[Toolset](toolset.md) runs 1 to 100 calls in a single request. This is the **batch**. Each call is checked and run alone, in order, and one that fails stops no other. The same page explains how other programs can read the list of the {{COUNT}} tools.

**On this page:** [The batch form](#the-batch-form) · [The answer](#the-answer) · [Time limits](#time-limits) · [Long answers](#long-answers-and-output_path) · [The tool list as JSON](#the-tool-list-as-json)

## When should you use a batch?

- You have many small calls: a VAT for 40 amounts, the words of 30 texts, the checksum of 20 files.
- You want one answer and one start-up of the program, not 40.
- You want the failures reported item by item, without stopping at the first.

For one table, one document or one text, a tool often takes several values itself: `transform_csv` (steps on one table), `query_path` (`json_paths`), `count_text` (`units`), `hash_text` (`algorithms`), the page tools of PDF files (`paths`) and others. These read the content once. Use a batch to chain different tools.

## The batch form

The request is a JSON object with a `batch` list. It replaces the single `{"operation": ..., "args": ...}`:

```json
{
  "batch": [
    { "id": "vat", "operation": "percentage", "args": { "percent": 15, "whole": 240 } },
    { "operation": "count_text", "args": { "text": "one two three", "unit": "words" } },
    { "operation": "nope", "args": {} }
  ],
  "output_path": "C:/Documents/answers.json"
}
```

| Field | Required | Meaning |
|---|---|---|
| `batch` | Yes | The list of calls, from 1 to 100. |
| `batch[].operation` | Yes | The name of the tool. |
| `batch[].args` | Yes | The fields of that tool, exactly as in a single call. |
| `batch[].id` | No | A text of your choice, given back with the answer, to find a call again. |
| `output_path` | No | The full path of a new file for the whole answer. See [long answers](#long-answers-and-output_path). |

Nothing else is allowed in the request. In Claude Code, you do not write this yourself: ask for the work, and Claude sends one batch when it helps. A batch goes through the same commands as a single call. It reads files in the current folder, and a file elsewhere or a new file needs your approval, as usual.

## The answer

The answer counts the calls and gives one result for each, in the order of the request, with its `index` (from 0) and its `id` if you gave one. A result is the answer of a single call, or its error. This is the real answer to the request above, without `output_path`:

```json
{
  "batch": 3,
  "ok": 2,
  "failed": 1,
  "results": [
    {
      "id": "vat",
      "index": 0,
      "operation": "percentage",
      "result": { "percent": 15, "part": 36, "whole": 240, "whole_plus_part": 276, "whole_minus_part": 204 }
    },
    {
      "index": 1,
      "operation": "count_text",
      "result": { "words": 3, "different_words": 3, "average_length": 3.67 },
      "assumptions": ["Words are cut as in the Unicode standard: \"porte-monnaie\" is 2 words, and \"l'été\" is 1 that differs from \"été\". Microsoft Word can give another count. Straight and curved apostrophes are taken as the same."]
    },
    {
      "index": 2,
      "error": { "code": "UNKNOWN_OPERATION", "message": "There is no operation \"nope\"", "fix": "Use a name from the list." }
    }
  ]
}
```

- `batch` is the number of calls, `ok` the number that worked and `failed` the number that gave an error.
- A call that is not well formed, such as a missing `operation`, fails alone with its own error.
- `assumptions` and `warnings` stay with the call that gave them. Read them: they can change the meaning of a result.
- If the request itself is wrong (more than 100 calls, an empty `batch`, another field than `batch` and `output_path`), there is a single error and nothing runs.

## Time limits

Each call has its own time limit: 10 seconds, and 60 seconds for the tools that can take long, such as those for files, images, PDF documents and large tables. A call that runs too long is stopped alone, and its result is an error with the code `TIMEOUT`. The other calls go on, and the next call starts a fresh program. Send the call again with a smaller input.

## Long answers and output_path

One answer is limited to 20,000 characters. If the answer of a batch is longer, it is refused with the error `TOO_LARGE` and the advice to add `output_path`:

```json
{ "error": { "code": "TOO_LARGE", "message": "The answer has 34225 characters; the limit is 20000", "fix": "Add output_path to write it to a new file." } }
```

With `output_path`, the whole answer is written to that new file, which must not exist. If it is longer than the limit, the printed answer keeps the counts and the failed results only, and `outputs` names the file:

```json
{ "batch": 100, "ok": 100, "failed": 0, "results": [], "outputs": ["C:\\Documents\\answers.json"] }
```

Read the file for the results. An existing file is never replaced, so choose a new name for each batch.

## The tool list as JSON

Other programs, such as an AI agent, can read the tools and their fields without parsing text. Two ways give the same format, which is the one that AI programs read: a list of `name`, `description` and `input_schema`, a JSON Schema of the fields.

| Way | What you get |
|---|---|
| `toolset.mjs list --json` | The {{COUNT}} tools as JSON, on the standard output. |
| `toolset.mjs list --json finance` | Only the tools of one family, named by its identifier. |
| `program/tools.json` | The same list as a file, in the folder of the installed skill. |

```powershell
node "$HOME/.claude/skills/toolset/program/toolset.mjs" list --json math
```

`list` alone gives the readable list. The pages of the tools are linked from the [complete list](toolset.md#complete-list-of-the-{{COUNT}}-tools).

---

Toolset {{VERSION}}, updated on {{DATE}}. [Back to the guide](toolset.md) · [Back to the project home page](../README.md)
