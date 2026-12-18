# Where upstream's own tests disagree with the fixed engines

Upstream's 294 unit tests were run in a separate copy with the fixed engines in place: 288 pass and 6 fail. On the unchanged code, 293 pass and 1 fails.

| Upstream test | What it expects | Why we differ |
|---|---|---|
| `m1_1` stages BusyTeX MV3 worker | Generated LaTeX files | Not related: also fails on the unchanged code; LaTeX is left out of the design |
| `m4_1` converts Unicode escapes, code points | Bare `72` read as a decimal code point | `72` can be decimal or hexadecimal, so the number base must be given |
| `m4_1` dispatches all 16 converter slugs | Morse silently drops characters without a code | Characters without a Morse code are an error that lists them |
| `m5_4` calculates chronological age | 2000-02-29 to 2026-03-01 is 26 years, 0 days | The birthday is counted on 28 February in common years, so 1 March is 1 day later (same as Python `dateutil`) |
| `m9_1` parses complex page range expressions | `1, 99, bad` returns the pages it can read | A page that does not exist, or text that is not a page, is an error |
| `m9_1` rotates, reorders, ... duplicates pages | 0 copies deletes the page | The number of copies is the total and starts at 1; deleting is its own operation |
