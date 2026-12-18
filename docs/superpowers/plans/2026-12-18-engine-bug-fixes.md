# First-Batch Engine Bug Fixes: Implementation Plan

> **For agentic workers:** Implement task by task. Tasks 2-7 touch separate files and can run at the same time. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Correct the known bugs in the 13 upstream engine files behind the first 12 tools, each proven by a test that failed first.

**Architecture:** `vendor/jellykit/` holds unchanged upstream copies in the first commit. Fixes are made in place, one commit per bug or tightly linked group. Catalogue clauses that describe the tool's contract rather than an engine bug wait for the tool layer and are recorded as such.

**Tech Stack:** Node 24, TypeScript 7.0.2, Vitest 5.1.2, pinned packages from `package.json`.

**Spec:** `docs/superpowers/specs/2026-12-18-jellykit-plugin-design.md`; required fixes per entry: the `fix` fields in `docs/superpowers/specs/2026-12-18-jellykit-catalog.json`.

**Order.** The user asked for the bug fixes first, so this comes before the phase 0 probes and the routing stand-ins. It needs no Claude runs. The routing gate still applies before any tool beyond the first 12.

## Global Constraints

- Never a silent wrong answer: out-of-range or invalid input throws an `Error` whose message says what to change. No silent clamping.
- A fix starts with a test that fails for the stated reason on the unchanged code.
- Expected values come from an independent source (standard test vectors, Python, hand calculation), never from the engine itself.
- Keep exported names and existing parameters. New options are added as optional fields. Result fields may be added, not removed.
- If correct behaviour needs a choice from the caller, the engine accepts the option and the tool layer makes it required.
- No new package beyond those in `package.json`. No network. No `eval`.
- Comments and tests in English. Commit with `node scripts/commit.mjs "<message>" <paths>`, which adds the attribution line.

## Review Focus

1. Accented and non-Latin text, including combining marks and emoji: counts, hashes and encodings are unchanged by normalisation the caller did not ask for.
2. Clock changes: a local time that is skipped or repeated is an error, not a guess.
3. Values beyond 2^53 and very small decimals: exact, or an error; never rounded silently.
4. Windows files: CRLF line ends, byte order marks and trailing newlines do not change counts, rows or keys.
5. Damaged, encrypted or empty PDF input: a clear error, never an empty or complete-looking result.

## Files

- `vendor/jellykit/engines/*.ts`: the engines, fixed in place
- `tests/engines/<engine>.test.ts`: one test file per engine
- `docs/fix-ledger/<group>.json`: one record per clause of each catalogue `fix`

Ledger record: `{"slug", "clause", "status": "engine-fixed" | "tool-layer" | "already-correct" | "not-reproduced", "test": "<test name or null>", "note"}`

## Task 1: Project and unchanged import

- [x] Create the repository, commit the approved documents on `main`, branch `fix/first-batch-engines`
- [x] Copy the 13 engines, `utils/assets.ts` and the licence unchanged; record the commit in `UPSTREAM.md`
- [x] Install pinned packages without install scripts; `npx tsc --noEmit` is clean, `npm audit` reports 0
- [x] Baseline: upstream's own suite, run in a separate copy, passes 293 of 294 (the failure concerns LaTeX files left out of the design)

## Tasks 2-7: Fix the engines

Each task takes its engines, every first-batch catalogue entry whose `upstreamFile` is one of them, and the seed tests below.

Steps for each bug:
- [ ] Write the test with the independent expected value
- [ ] Run `npx vitest run tests/engines/<engine>.test.ts` and confirm it fails for the stated reason
- [ ] Fix the engine with the smallest change
- [ ] Run the same file again: all pass; `npx tsc --noEmit` is clean for the files touched
- [ ] Commit the engine and its test together, then update the ledger

| Task | Group | Engines | Seed tests (input, required result) |
|---|---|---|---|
| 2 | `math-units` | math-calculators, unit-converters | `1 000 + 5` throws; `123456789 * 987654321` is exactly 121932631112635269; a 24-digit composite is not prime |
| 3 | `finance-ids` | finance-calculators, dev-utilities | Mortgage without an insurance rate adds none; tax plus net equals gross; 501 UUIDs throws; a 129-character NanoID throws |
| 4 | `dates-text` | datetime-qr-random, text-analyze | 2025-01-31 to 2025-03-01 gives no negative days; holiday `2025-13-45` throws; random range of 2^40 returns within it |
| 5 | `encoding-files` | encoding-base, encoding-crypto, zip-binary-engine | URL-decoding `a+b` gives `a+b` by default; `&eacute;` decodes to `é`; SHA-256 and MD5 match the published vectors |
| 6 | `csv-json` | csv-json-engine, code-formatters (JSON functions) | Filtering on an unknown column throws; `{"a":1,"a":2}` is an error; `12345678901234567890` survives formatting |
| 7 | `pdf` | pdf-assembly, pdf-inspect-crypto | Pages `50-60` of 10 throws; an invalid merge range throws; an encrypted file throws; `1 - 3` means pages 1 to 3 |

## Task 8: Review and regression

- [ ] Fresh reviewers check every fix, ledger and test, and look for wrong results still present
- [ ] Confirmed findings are fixed the same way, failing test first
- [ ] Full suite, type check, and upstream's own unit tests run against the fixed engines. An upstream test that fails is accepted only if it asserts the old wrong behaviour, and is listed in `docs/fix-ledger/upstream-differences.md`
