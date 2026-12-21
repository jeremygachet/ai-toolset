---
title: "Show invisible characters, tabs and non-breaking spaces"
description: "Make the spaces, tabs, line breaks and hidden characters of a text or file visible, and count each type."
lang: en
---

[Français](../fr/outils/show-whitespace-afficher-espaces-insecables-tabulations.md)

# Show invisible characters, tabs and non-breaking spaces

`show_whitespace` replaces the invisible characters of a text with visible symbols: · for a space, → for a tab, ↵ for a line break, ⍽ for a non-breaking space. Two references "Réf. A12" that look identical become Réf.·A12 and Réf.⍽A12, so the difference shows. It also counts each type.

`show_whitespace` is a tool of [Toolset](../toolset.md), in the [Counting and analysing text](../toolset.md#counting-and-analysing-text) family. It runs on your computer, in Claude Code.

## When should you use `show_whitespace`?

- Understand why a search or spreadsheet formula does not find a value that looks present.
- Find trailing spaces at the end of lines in a configuration or code file.
- See whether a file mixes Windows and Linux line endings.

## How do you run `show_whitespace` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset show the invisible characters in C:/Documents/compte-rendu.txt
/toolset are there non-breaking spaces in C:/Documents/ventes.csv?
```

Or call this tool directly by its name:

```text
/toolset show_whitespace C:/Documents/compte-rendu.txt
```

## Which parameters does `show_whitespace` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `text` | text | One of the two | The content itself, if it is short. Give `text` or `path`, not both. |
| `path` | text | One of the two | The full path of the file to read, instead of `text`. |
| `encoding` | `utf-8`, `utf-16le`, `utf-16be`, `windows-1252` | No | The encoding of the file, only with `path`. Default: `utf-8`. |
| `show_spaces` | `true` or `false` | No | `false` to leave ordinary spaces unmarked. Default: `true`. |
| `show_tabs` | `true` or `false` | No | `false` to leave tabs unmarked. Default: `true`. |
| `show_line_breaks` | `true` or `false` | No | `false` to leave line breaks unmarked. Default: `true`. |
| `show_nbsp` | `true` or `false` | No | `false` to leave non-breaking spaces unmarked. Default: `true`. |
| `show_zero_width` | `true` or `false` | No | `false` to leave zero-width characters unmarked. Default: `true`. |
| `cursor` | whole number | No | The position to resume a long text from: the `next_cursor` value of the previous answer. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `show_whitespace`

You ask: "Why are these two lines different?" with two "Réf. A12" references copied from a spreadsheet.

Parameters sent:

```json
{
  "text": "Réf. A12 \nRéf. A12"
}
```

Answer of the tool:

```json
{
  "operation": "show_whitespace",
  "result": {
    "spaces": 2,
    "tabs": 0,
    "line_breaks": 1,
    "line_breaks_lf": 1,
    "line_breaks_crlf": 0,
    "line_breaks_cr": 0,
    "no_break_spaces": 1,
    "narrow_no_break_spaces": 0,
    "other_spaces": 0,
    "zero_width": 0,
    "soft_hyphens": 0,
    "direction_marks": 0,
    "lines_with_trailing_space": 1
  },
  "assumptions": [
    "· is a space, → a tab, ↵ a line break, ⍽ a no-break space, ␣ a zero-width character. Others are shown as [U+202F].",
    "The counts are for the whole text."
  ],
  "untrusted_content": "Réf.·A12·↵\nRéf.⍽A12"
}
```

The first line has an ordinary space and one space too many at the end. The second has a non-breaking space, marked ⍽. To a computer, the two texts are different.

## Good to know

- The tool shows the characters, it does not correct anything. The file read is not changed.
- Other hidden characters are shown with their code, such as [U+202F] for the narrow no-break space.
- If the text already contains a symbol such as ·, the tool warns of the risk of confusion.

## Frequently asked questions

### Why do two identical-looking cells not match in Excel?

Often because of an extra space or a non-breaking space copied from a web page. Paste both values into a request to `show_whitespace` to see the difference, then replace the character responsible.

### How do I tell whether a file uses Windows or Linux line endings?

Check the counters: `line_breaks_crlf` counts Windows line endings and `line_breaks_lf` those of Linux and macOS. If both are above zero, the file mixes the two types.

### What is a zero-width character?

It is a character that takes up no space on screen, such as U+200B. It often comes from copying and pasting, and can break a search, an identifier or a link. The tool marks it with the symbol ␣.

## Related tools

- [Identify any Unicode character, even invisible ones](inspect-unicode-invisible-characters-code-point.md): `inspect_unicode`
- [Count words, characters, lines or paragraphs in text](count-text-characters-words-sentences-lines.md): `count_text`
- [Clean a CSV file: extra spaces, empty rows, N/A values](clean-cells-remove-extra-spaces-empty-rows.md): `clean_cells`

## Release notes

### Toolset 2.1, 21 December 2026

- Faster when you give text instead of a file: the call now runs in the first process, in about 130 ms instead of 220 ms.

---

Toolset 2.2.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
