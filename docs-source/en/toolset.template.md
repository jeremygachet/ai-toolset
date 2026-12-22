---
title: "Toolset: {{COUNT}} local tools for Claude Code"
description: "Install and use Toolset in Claude Code: {{COUNT}} local tools for calculations, finance, dates, CSV, JSON, PDF files, QR codes, barcodes and SQL, with examples."
lang: en
---

# Toolset: {{COUNT}} local tools for Claude Code

[Français](fr/toolset.md)

Toolset adds {{COUNT}} tools to Claude Code that run on your computer: calculations, finance, dates, units, text, CSV, JSON, PDF, QR codes, barcodes and SQL. You type `/toolset` followed by your request. Claude picks the right tool, a program does the calculation, and Claude answers from the exact result.

A language model can make mistakes when it counts days or sorts a table. Toolset hands these operations to a program, which gives the same result every time for the same values, except for random draws.

**On this page:** [Install](#install-toolset) · [Use](#use-toolset) · [Examples](#examples) · [Files and security](#files-and-security) · [All the tools](#complete-list-of-the-{{COUNT}}-tools) · [Frequently asked questions](#frequently-asked-questions)

## At a glance

| Question | Answer |
|---|---|
| What is it? | A skill for Claude Code, with its local program |
| How do I start it? | `/toolset` followed by a request, or by the name of a tool |
| How many tools? | {{COUNT}}, in 16 families |
| What do I need? | Claude Code and Node.js 24 or later |
| Does it start on its own? | No, only when you type `/toolset` |
| Where are the calculations done? | On your computer |

## Install Toolset

### From the marketplace

You need [Claude Code](https://code.claude.com/docs) and [Node.js](https://nodejs.org) 24 or later. In Claude Code:

```text
/plugin install toolset --marketplace jeremygachet/ai-toolset
```

Before version 2.1.275 of Claude Code, use two commands:

```text
/plugin marketplace add jeremygachet/ai-toolset
/plugin install toolset@jaycreation
```

To update, run `claude plugin update toolset@jaycreation`. To uninstall, run `claude plugin uninstall toolset@jaycreation`. Keep only one of the two installs: a plugin and a personal skill would both answer to `/toolset`.

### From the sources

You need [Claude Code](https://code.claude.com/docs) and [Node.js](https://nodejs.org) 24 or later. `node --version` shows the installed version.

1. Get the project and open a terminal in its folder:

   ```powershell
   {{GET}}
   ```

2. Install what the build needs:

   ```powershell
   npm ci --ignore-scripts
   ```

3. Build Toolset in your personal skills folder:

   ```powershell
   node scripts/build-skill.mjs "$HOME/.claude/skills/toolset"
   ```

4. In Claude Code, type `/toolset list`. If the command does not appear, restart Claude Code.

These commands work in PowerShell, on macOS and on Linux. The installed folder is about 8 MB and no longer needs the project.

### Install Toolset for a single project

Build it in the `.claude/skills` folder of that project, in place of step 3:

```powershell
node scripts/build-skill.mjs "path/to/the/project/.claude/skills/toolset"
```

### Update or uninstall

To uninstall, delete the `.claude/skills/toolset` folder in your home folder. To update, delete it, get the new version of the project, then repeat steps 2 and 3. The build refuses to write into a folder that already exists.

## Use Toolset

| You type | What happens |
|---|---|
| `/toolset` followed by a request | Claude picks one or more tools, runs them and says which ones were used |
| `/toolset vat 1200 20 add` | Only the named tool runs, with your values |
| `/toolset list` | The list of tools appears, by family |
| `/toolset list finance` | The list of one family appears |
| `/toolset` | Claude picks up your last request |

- **One request at a time.** Each `/toolset` covers one request. Run the command again for the next one.
- **No guessing.** If a value is missing, Claude asks you for it. For example, `vat 1500 20` does not say whether the amount is excluding or including VAT.
- **Numbers and dates.** Write them as you usually do: `1,234.56`, `1 234,56` or `4 January 2027`. Claude converts them for the program, and asks when a date such as `4/1/2027` can be read in two ways.
- **No tool fits?** Claude says so, then answers normally.
- **Any language.** The list of tools is in English, but you can write your request in French or another language: Claude answers in yours.

## Examples

### Calculate VAT, a loan or growth

```text
/toolset add 20% VAT to €1,234.56
/toolset monthly payment and total interest for €210,000 over 20 years at 3.6%
/toolset my revenue went from €120,000 to €184,000 in 3 years, how much per year?
```

Results: €1,481.47 incl. VAT; €1,228.73 a month and €84,896.18 in interest, excluding insurance; about 15.3% a year.

### Count working days

```text
/toolset how many working days from 4 January to 26 March 2027, both days included, without public holidays?
```

Result: 60 working days. The tool does not know public holidays: give their dates to remove them.

### Clean and sort a CSV table

```text
/toolset remove duplicates from C:/Documents/ventes.csv, sort by amount descending and save to C:/Documents/ventes-triees.csv
```

Claude chains [two tools](#csv-tables), `handle_duplicates` then `sort_filter`, or runs both as steps of `transform_csv`, which reads and writes the table once. The original file does not change.

### Read, split or compare PDFs

```text
/toolset what is the notice period in C:/Documents/contrat.pdf?
/toolset keep pages 2 to 4 of C:/Documents/contrat.pdf in C:/Documents/extrait.pdf
/toolset what changed between C:/Documents/contrat.pdf and C:/Documents/contrat-v2.pdf?
```

### Create and read QR codes

```text
/toolset make a QR code for https://example.com in C:/Documents/site.png
/toolset make one QR code for each line of C:/Documents/links.txt, as PNG files in C:/Documents/codes
/toolset what does the QR code in C:/Documents/photo.jpg say?
```

Version, error correction and mask are chosen automatically. You can fix them: "version 5, level H".

### Create and read barcodes

```text
/toolset make an EAN-13 barcode for 590123412345 in C:/Documents
/toolset read the barcode in C:/Documents/etiquette-ean13.png
/toolset make Code 128 labels as SVG for REF-001 and REF-002 in C:/Documents/codes
```

12 formats are known, including EAN, UPC, Code 128, Data Matrix, PDF417 and Aztec. A barcode can be read wrong: check the text before you use it for stock or payment.

### Format and check SQL

```text
/toolset check this SQL: SELECT * FROM orders WHERE total = NULL
/toolset format C:/Documents/rapport.sql for PostgreSQL
/toolset turn C:/Documents/ventes.csv into INSERT statements for the table sales
```

The [SQL tools](#sql) only read and rewrite SQL text. They never run it, do not see your database and cannot prove that a query is safe. Test on a copy of the data.

### Run many calls at once

One request can hold from 1 to 100 calls: `{"batch":[{"id":"a","operation":"percentage","args":{"percent":15,"whole":240}}, ...]}`. The answer has `ok`, `failed` and `results`, with one result for each call, in order. A call that fails stops no other, and each call has its own time limit. If the answer is longer than 20,000 characters, add `output_path` to write it to a new file, or the answer is refused with `TOO_LARGE`. Claude uses it by itself when it helps. The [batch page](batch.md) gives the form and a real answer.

Other programs can read the list of tools as JSON with `list --json`, or from the file `program/tools.json` of the installed skill.

### Call a tool by name

```text
/toolset convert_unit length 26.2 mi km
/toolset roll_dice 3d6+2
/toolset calculate_age 1981-03-14 2026-12-20
```

Each tool has a page with its parameters and a full example: follow the links in the [list](#complete-list-of-the-{{COUNT}}-tools).

## Files and security

- **In the current folder**, Toolset can read a file without asking for permission.
- **Elsewhere, or to create a file**, Claude announces the file and goes through a separate command, which Toolset does not pre-authorise. Depending on your permission mode, Claude Code then asks for your approval; in automatic mode, it can continue without asking.
- **An existing file is never replaced.** The result always goes to a new file.
- **Refused:** hidden folders, files that look like keys or passwords (`.env`, `.pem`, `credentials.json`), and network paths.
- **Limits:** 100 MB per file, 10 seconds per calculation and 60 seconds for long operations.
- **Privacy:** calculations run on your computer. The result, and any text extracted from a file, enter your conversation with Claude like anything else Claude reads.

## Complete list of the {{COUNT}} tools

Each tool name leads to its page: purpose, parameters, example with its result, limits and frequently asked questions.

{{LIST}}

## Frequently asked questions

### Why use Toolset rather than asking Claude directly?

For operations that need an exact result: counting, calculating, sorting, converting, comparing or splitting a file. The program always applies the same rule and reports its conventions, such as an amount taken before tax. For writing, summarising or translating, Claude is enough.

### Does Toolset start on its own?

No. Claude cannot start Toolset itself: you must type `/toolset`. The rest of the time, it adds nothing to the conversation.

### How many tokens does Toolset use?

About 5,000 tokens per call, based on an estimate from the length of the text, plus the request and the result. Between calls, none.

### Does Toolset read scanned PDFs?

No. `extract_text` reads the text contained in a PDF. A scanned page is an image: it first needs character recognition (OCR).

### Does Toolset open Excel files?

No. First save the sheet as CSV from Excel, then give that file to the [CSV tools](#csv-tables). To keep accents when you bring it back, import the CSV into Excel and choose the UTF-8 encoding.

### Why is an amount like "1 200,50" not sorted in a CSV?

Because the space between thousands is not read as part of the number, any more than the € sign is. Write `1200,50` in the file. A numeric sort stops with an explanation; it does not give a wrong order.

### Where do the calculations come from?

The engines come from [JellyKit](https://github.com/jellykitsite/jellykitsite.github.io), an open-source project under the MIT license, © 2026 Vishal Arora. The QR code reader is [qr](https://github.com/paulmillr/qr) by Paul Miller, under the MIT or Apache 2.0 license. The engines of JellyKit were corrected and tested in this project; the differences from the original are [documented](fix-ledger/upstream-differences.md). Toolset itself is under the Apache 2.0 license. It is not a product of Anthropic or JellyKit.

---

Toolset {{VERSION}}, updated on {{DATE}}. [Back to the project home page](../README.md)
