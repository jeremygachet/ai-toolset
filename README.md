# Toolset: 120 local tools for Claude Code

[Français](README.fr.md)

Toolset is a skill for Claude Code. It gives Claude 120 exact tools to calculate, count days, convert units, clean a CSV, check JSON, split a PDF, or create and read QR codes. Calculations run on your computer, and only when you type `/toolset`.

```text
/toolset how many working days from 4 January to 26 March 2027, both days included, without public holidays?
/toolset sort C:/Documents/ventes.csv by amount, descending
/toolset vat 1200 20 add
```

**[Read the guide: installation, use and complete list](docs/toolset.md)**

## Install Toolset in three commands

You need Claude Code and Node.js 24 or later. In the project folder:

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

## What can Toolset do?

| Family | Tools | For example |
|---|---|---|
| [Calculations and statistics](docs/toolset.md#calculations-and-statistics) | 18 | `evaluate_expression`, `percentage`, `percentage_change`, `aspect_ratio`… |
| [Money, loans and savings](docs/toolset.md#money-loans-and-savings) | 16 | `loan`, `mortgage`, `compound_interest`, `simple_interest`… |
| [Units and screens](docs/toolset.md#units-and-screens) | 4 | `convert_unit`, `convert_number_base`, `screen_ppi`, `image_print_size` |
| [Dates, durations and time zones](docs/toolset.md#dates-durations-and-time-zones) | 12 | `add_to_date`, `calculate_age`, `date_difference`, `count_working_days`… |
| [Random draws and identifiers](docs/toolset.md#random-draws-and-identifiers) | 7 | `random_numbers`, `roll_dice`, `pick_items`, `random_names`… |
| [Text hashes and encodings](docs/toolset.md#text-hashes-and-encodings) | 4 | `convert_encoding`, `hash_text`, `decode_jwt`, `inspect_unicode` |
| [Counting and analysing text](docs/toolset.md#counting-and-analysing-text) | 7 | `count_text`, `estimate_reading_time`, `analyze_text`, `find_duplicate_words`… |
| [CSV tables](docs/toolset.md#csv-tables) | 12 | `analyze_columns`, `validate_csv`, `clean_cells`, `change_delimiter`… |
| [JSON](docs/toolset.md#json) | 11 | `format_json`, `validate_syntax`, `query_path`, `flatten_json`… |
| [PDF pages](docs/toolset.md#pdf-pages) | 15 | `merge_pdfs`, `split_pdf`, `extract_pages`, `delete_pages`… |
| [Reading a PDF](docs/toolset.md#reading-a-pdf) | 10 | `extract_text`, `count_words`, `compare_text`, `page_sizes`… |
| [QR codes](docs/toolset.md#qr-codes) | 2 | `create_qr`, `read_qr` |
| [File checksums and duplicates](docs/toolset.md#file-checksums-and-duplicates) | 2 | `checksum_file`, `find_duplicate_files` |

Each tool has [its page](docs/toolset.md#complete-list-of-the-120-tools), with its parameters, an example and its limits.

## What makes Toolset different

- **On request.** Claude never starts it on its own.
- **No silently wrong results.** A doubtful value gives an error that explains what to fix. A convention that changes the result is stated.
- **Your files stay intact.** An existing file is never replaced.

## Development

| Command | Effect |
|---|---|
| `npm test` | Runs all tests |
| `npm run typecheck` | Checks the types |
| `npm run build` | Builds the skill into `dist/toolset` |
| `npm run docs` | Rewrites this file, the guide, the tool pages and `llms.txt` |

- `src/tools` holds the tool definitions, `src/lib` the request parsing and file security, `vendor/jellykit` the engines.
- `docs-source` holds the documentation texts. Do not edit the generated pages directly: a test fails when they are out of date.
- History: [design](docs/superpowers/specs/2026-12-18-jellykit-plugin-design.md), [connection study](docs/superpowers/specs/2026-12-20-connection-study.md), [differences from JellyKit](docs/fix-ledger/upstream-differences.md).

## License and origin

Toolset is under the [Apache 2.0 license](LICENSE), © 2026 Jérémy Gachet (jaycreation).

The engines come from [JellyKit](https://github.com/jellykitsite/jellykitsite.github.io), under the [MIT license](vendor/jellykit/LICENSE), © 2026 Vishal Arora, with corrections. The QR code reader is [qr](https://github.com/paulmillr/qr), under the [MIT license](vendor/paulmillr-qr/LICENSE-MIT), © 2023 Paul Miller. Toolset is not affiliated with JellyKit or Anthropic.
