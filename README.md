# Toolset: 129 local tools for Claude Code

[Français](README.fr.md)

✨ Inspired by [JellyKit](https://jellykit.dev/). Go and visit their website, it is worth the trip!

Toolset is a skill for Claude Code. It gives Claude 129 exact tools to calculate, count days, convert units, clean a CSV, check JSON, split a PDF, create and read QR codes and barcodes, or check and format SQL. Calculations run on your computer, and only when you type `/toolset`.

```text
/toolset how many working days from 4 January to 26 March 2027, both days included, without public holidays?
/toolset sort C:/Documents/ventes.csv by amount, descending
/toolset vat 1200 20 add
/toolset read the barcode in C:/Documents/etiquette-ean13.png
/toolset check this SQL: SELECT * FROM orders WHERE total = NULL
```

**[Read the guide: installation, use and complete list](docs/toolset.md)**

## Install Toolset in one command

This repository is a plugin marketplace for Claude Code. You need Node.js 24 or later. In Claude Code:

```text
/plugin install toolset --marketplace jeremygachet/ai-toolset
```

Before version 2.1.275 of Claude Code, use two commands:

```text
/plugin marketplace add jeremygachet/ai-toolset
/plugin install toolset@jaycreation
```

Then type `/toolset list`. The full name of the command is `/toolset:toolset`. To get a new version: `claude plugin update toolset@jaycreation`.

### Or build it yourself

In the project folder:

```powershell
npm ci --ignore-scripts
```

```powershell
node scripts/build-skill.mjs "$HOME/.claude/skills/toolset"
```

Then, in Claude Code:

```text
/toolset list
```

## What is new in v2.3

- **The tools in your browser.** Every tool page of [the site](https://jeremygachet.github.io/toolset/) can now run its tool, on your device: nothing you type or pick is sent.
- **A separate browser version.** The same 129 tools, for your own web pages: see [its guide](browser/README.md). Installing the skill for Claude never includes it.
- **A lighter skill.** The program goes from 12 MB to 9.5 MB: `fake_dataset` and `fake_values` now carry only the 7 languages they speak.

## What is new in v2.2

- **Fake test data.** [`fake_dataset`](docs/tools/fake-dataset-fake-dataset-people-orders-logs.md) makes up to 1,000 rows of a ready-made table: people, customers, users, companies, addresses, products, orders, transactions, blog posts or log lines. [`fake_values`](docs/tools/fake-values-fake-data-generator-columns.md) makes rows from the columns you describe. Both use Faker, speak 7 languages, give JSON, CSV or SQL, and give the same rows again with a `seed`.
- **`random_names` is gone.** `fake_dataset` with the `people` dataset replaces it.

## What is new in v2.1

- **Faster calls with text.** A tool that can read a file, but is given only text, now runs in the first process. For the 38 tools concerned (CSV, JSON, text, SQL and others), a call takes about 131 ms instead of 223 ms.
- **The same answers.** Shared code for checks and error messages replaces many copies. The 320 reference calls give exactly the same answers as in v2.
- **Security audit.** OSV-Scanner, Trivy, Gitleaks and Semgrep found no vulnerability in the code or the packages.

## What is new in v2

- **Faster start.** Most calls run in one process, which reads a catalog and loads only the family of the tool.
- **[Batch](docs/batch.md).** One request can run 1 to 100 calls, with one answer for each.
- **Bulk fields.** One call can take several values: `paths` for PDF files, `json_paths`, `units`, `kinds`, `algorithms`, `texts` for several documents.
- **Barcode tools.** [`read_barcode`](docs/tools/read-barcode-read-barcode-from-image.md) and [`create_barcode`](docs/tools/create-barcode-barcode-generator-png-svg.md) handle 12 formats, in PNG and SVG.
- **SQL tools.** Format, check, parameterize, quote and turn data into SQL. They only read and rewrite text, and never run it.
- **[`transform_csv`](docs/tools/transform-csv-csv-several-steps-one-pass.md).** Up to 20 CSV steps, with one read and one write.
- **A smaller program and fewer packages.** Unused code and packages such as js-yaml, fast-xml-parser, jsbarcode and fflate are gone.

## What can Toolset do?

| Family | Tools | For example |
|---|---|---|
| [Calculations and statistics](docs/toolset.md#calculations-and-statistics) | 18 | `evaluate_expression`, `percentage`, `percentage_change`, `aspect_ratio`… |
| [Money, loans and savings](docs/toolset.md#money-loans-and-savings) | 16 | `loan`, `mortgage`, `compound_interest`, `simple_interest`… |
| [Units and screens](docs/toolset.md#units-and-screens) | 4 | `convert_unit`, `convert_number_base`, `screen_ppi`, `image_print_size` |
| [Dates, durations and time zones](docs/toolset.md#dates-durations-and-time-zones) | 12 | `add_to_date`, `calculate_age`, `date_difference`, `count_working_days`… |
| [Random draws and identifiers](docs/toolset.md#random-draws-and-identifiers) | 6 | `random_numbers`, `roll_dice`, `pick_items`, `random_colors`… |
| [Fake test data](docs/toolset.md#fake-test-data) | 2 | `fake_values`, `fake_dataset` |
| [Text hashes and encodings](docs/toolset.md#text-hashes-and-encodings) | 4 | `convert_encoding`, `hash_text`, `decode_jwt`, `inspect_unicode` |
| [Counting and analysing text](docs/toolset.md#counting-and-analysing-text) | 7 | `count_text`, `estimate_reading_time`, `analyze_text`, `find_duplicate_words`… |
| [CSV tables](docs/toolset.md#csv-tables) | 13 | `analyze_columns`, `validate_csv`, `clean_cells`, `change_delimiter`… |
| [JSON](docs/toolset.md#json) | 11 | `format_json`, `validate_syntax`, `query_path`, `flatten_json`… |
| [PDF pages](docs/toolset.md#pdf-pages) | 15 | `merge_pdfs`, `split_pdf`, `extract_pages`, `delete_pages`… |
| [Reading a PDF](docs/toolset.md#reading-a-pdf) | 10 | `extract_text`, `count_words`, `compare_text`, `page_sizes`… |
| [QR codes](docs/toolset.md#qr-codes) | 2 | `create_qr`, `read_qr` |
| [Barcodes](docs/toolset.md#barcodes) | 2 | `read_barcode`, `create_barcode` |
| [File checksums and duplicates](docs/toolset.md#file-checksums-and-duplicates) | 2 | `checksum_file`, `find_duplicate_files` |
| [SQL](docs/toolset.md#sql) | 5 | `format_sql`, `check_sql`, `parameterize_sql`, `quote_sql`… |

Each tool has [its page](docs/toolset.md#complete-list-of-the-129-tools), with its parameters, an example and its limits.

## What makes Toolset different

- **On request.** Claude never starts it on its own.
- **No silently wrong results.** A doubtful value gives an error that explains what to fix. A convention that changes the result is stated.
- **Your files stay intact.** An existing file is never replaced.

## Use it in a web page

The same tools also run in a web page, on the visitor's device: no text and no file is sent to a server. This is a separate version, built with `npm run build:browser`; installing the skill for Claude never includes it. See [the guide for the browser version](browser/README.md).

## Development

| Command | Effect |
|---|---|
| `npm test` | Runs all tests |
| `npm run typecheck` | Checks the types |
| `npm run build` | Builds the skill into `dist/toolset` |
| `npm run build:plugin` | Rebuilds the skill of the marketplace, in `plugins/toolset`, which is committed: do it at each new version |
| `npm run docs` | Rewrites this file, the guide, the tool pages and `llms.txt` |

- `src/tools` holds the tool definitions, `src/lib` the request parsing and file security, `vendor/jellykit` the engines.
- `docs-source` holds the documentation texts. Do not edit the generated pages directly: a test fails when they are out of date.
- History: [design](docs/superpowers/specs/2026-12-18-jellykit-plugin-design.md), [connection study](docs/superpowers/specs/2026-12-20-connection-study.md), [differences from JellyKit](docs/fix-ledger/upstream-differences.md).

## License and origin

Toolset is under the [Apache 2.0 license](LICENSE), © 2026 Jérémy Gachet (jaycreation).

The engines come from [JellyKit](https://github.com/jellykitsite/jellykitsite.github.io), under the [MIT license](vendor/jellykit/LICENSE), © 2026 Vishal Arora, with corrections. The QR code reader is [qr](https://github.com/paulmillr/qr), under the [MIT license](vendor/paulmillr-qr/LICENSE-MIT), © 2023 Paul Miller. The barcode reader is a fork of [@zxing/library](https://github.com/zxing-js/library), under the [Apache 2.0 license](vendor/zxing-js-library/LICENSE), and the barcode writer is [bwip-js](https://github.com/metafloor/bwip-js), under the [MIT license](vendor/bwip-js/LICENSE), © 2011-2026 Mark Warren. Toolset is not affiliated with JellyKit or Anthropic.
