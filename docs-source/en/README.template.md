# Toolset: {{COUNT}} local tools for Claude Code

[Français](README.fr.md)

Toolset is a skill for Claude Code. It gives Claude {{COUNT}} exact tools to calculate, count days, convert units, clean a CSV, check JSON, split a PDF, or create and read QR codes. Calculations run on your computer, and only when you type `/toolset`.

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
{{FAMILIES}}

Each tool has [its page](docs/toolset.md#complete-list-of-the-{{COUNT}}-tools), with its parameters, an example and its limits.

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
