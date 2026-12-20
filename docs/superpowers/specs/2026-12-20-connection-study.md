# How to connect the tools to Claude: study and recommendation

> **Outcome.** The user chose the variant that runs only on request: the skill `/toolset`, without mod, matcher or server. See [the guide](../../toolset.md). The recommendation below was not built.

Date: 2026-12-20. Status: closed. It would replace the connection part of `2026-12-18-jellykit-plugin-design.md` (7 loaded tools and 42 deferred ones). The calculation engines do not change.

## Recommendation

One plugin. Nothing runs before the user's click, and one click is enough for a session.

1. One tool with `find` and `run`, deferred: Claude sees only its name until it is needed.
2. A matcher made of rules runs inside Claude Code (a "mod") and stays silent.
3. At the first request that it recognises, one question: use the local tools in this session? Yes / No / Always / Only when I ask.
4. Yes: Claude gets a note of about 120 tokens, once, and uses the tool for the rest of the session, also when the matcher misses a request. No: silence for the session. No answer: "not now", never stored.
5. The gate is in the tool-call handler, not only in the note: without a yes, the tool does not run.
6. Setting with three positions: on request only, one question per session (default), automatic. `/jk <request>` asks for the tools directly, `/jk off` stops everything, `/jk` shows the state and runs a self-test.
7. The calculations run in a separate program, started for one call, with JSON on standard input. No server stays in memory.
8. The same plugin holds a skill for the "on request only" scenario. It is the fallback when mods are off or fail the tests.

The session's answer survives a resume (`lasts: 'transcript'`) and is asked again after `/clear`. One reviewer wanted a new question after each resume; the user asked never to be asked twice, and release 1 writes no files.

## Approaches compared

Costs are estimates in input-token equivalents. A request with the usual 170,000 tokens of context costs about 8,500 of them when cached; a session has about 78 requests.

| | Session without tools | First use | Later use | Idle memory | Main weakness |
|---|---|---|---|---|---|
| **One question per session (recommended)** | ~60 | ~10,800 | ~2,600 | none | depends on young mod functions |
| On request only (skill) | 0 | 12,000-21,500 | 435-9,700 | none | the user must think of it |
| One tool always loaded | ~1,000 | 435-9,200 | ~2,500 | none | can run in every session |
| One MCP server | ~1,000 | 435-9,200 | ~2,500 | 38 MB or more per session | a process per session |
| Local model added to the matcher | no tokens | - | - | about 7 GB | slow, unreliable, more false alarms |

## Measured on this PC

Matcher and installed local models on 200 unseen prompts (80 that fit, 120 that must stay silent):

| Method | Right operation | False alarms |
|---|---|---|
| Rules | 62 of 80 | 3 of 120 (0 of 80 on ordinary requests) |
| Rules, then embeddings (nomic) | 70 | 10 |
| Rules, then gemma-3n | 70 | 30 |
| Rules, then both models agree | 66 | 3 |

- gemma-3n: 0.9 s median, 1.9 s at the 95th percentile. LM Studio left 9 requests without an answer in the last run; the cause is unknown.
- Starting a small Node program for each prompt: about 90 ms. Minimal MCP server: ready in 75 ms, 38 MB.
- The rules find something in 65 of 80 fitting prompts, and in 6 of 12 with pasted content.

Jev is a hosted, paid service. OpenJev has a non-commercial licence and its smallest file is 16.5 GB.

## Tests that decide, in order

| # | Test | Pass mark | If it fails |
|---|---|---|---|
| 1 | The mod loads in the Code tab and in the terminal; only the tool's name is in context | 5 of 5 sessions in each | on-request skill only |
| 2 | Tool refused without a yes; question at the tool call; question at the prompt | 10 of 10 each | if only the last fails: ask at the tool call |
| 3 | Claude uses the tool in approved sessions, after 30 turns or more | 18 of 20 with a hint, 14 of 20 without, 0 of 40 on ordinary requests | automatic mode keeps the tool loaded |
| 4 | `/compact`, resume, two sessions side by side | 5 of 5 each | correct before release |
| 5 | Matcher improved for pasted content, on a new blind set | something found for 68 of 80; 0 false alarms of 80 ordinary, at most 3 of 40 near misses; under 50 ms | on-request mode is the default |

## First release

102 operations that write no file. Left out: the 15 operations on PDF pages, every file write, MCP server, local model, saving pasted text.

## Not proven

- No mod was run here. Asking the question when the prompt is sent is not documented; asking at the tool call is.
- No Claude run was made, so nobody knows yet how often Claude follows the note.
- Program paths with accents are not documented for mods.
