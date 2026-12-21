---
title: "Fake data generator: the columns you choose, up to 1,000 rows"
description: "Make up to 1,000 rows of fake test data from columns you describe: names, e-mails, addresses, dates, prices. Same seed, same rows. As JSON, CSV or SQL."
lang: en
---

[Français](../fr/outils/fake-values-generateur-fausses-donnees-colonnes.md)

# Fake data generator: the columns you choose, up to 1,000 rows

`fake_values` makes up to 1,000 rows of fake data, with the columns you describe. Each column uses a Faker generator such as `person.fullName`, a template such as `{{person.firstName}}.{{person.lastName}}@example.com`, a list to pick from or weighted choices. With a `seed`, the rows are the same every time. The result is JSON, CSV or SQL.

`fake_values` is a tool of [Toolset](../toolset.md), in the [Fake test data](../toolset.md#fake-test-data) family. It runs on your computer, in Claude Code.

## When should you use `fake_values`?

- Fill a test database with rows that look real, in the language of your users.
- Prepare a demo spreadsheet or a mock API answer without using real customers.
- Make the same rows again for a bug report or a test, thanks to the seed.

## How do you run `fake_values` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset make 20 rows with id, full name and e-mail, in French
/toolset give me 50 test users as SQL INSERT statements for the table users
/toolset make 100 orders with a status that is paid 70% of the time, as CSV
```

Or call this tool directly by its name:

```text
/toolset fake_values '{"id":"string.uuid","name":"person.fullName","email":{"template":"{{person.firstName}}.{{person.lastName}}@example.com"}}' count=3 seed=1
```

## Which parameters does `fake_values` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `columns` | object | Yes | The columns, from 1 to 30, as `{"column name": how to fill it}`. A column is `"module.method"` such as `"internet.email"`, or `{"method": "number.int", "options": {"min": 1, "max": 9}}`, or `{"template": "{{person.firstName}} {{person.lastName}}"}`, or `{"pick": ["a", "b"]}`, or `{"weighted": [{"value": "paid", "weight": 7}, {"value": "open", "weight": 3}]}`. |
| `count` | whole number | No | How many rows, from 1 to 1,000. Default: 10. |
| `locale` | `en`, `fr`, `de`, `es`, `it`, `nl`, `pt_BR` | No | The language of names, places and phone numbers: `en`, `fr`, `de`, `es`, `it`, `nl` or `pt_BR`. Default: `en`. |
| `seed` | whole number | No | A whole number. The same seed, with the same other values, gives the same rows. Without it, the rows differ each time. |
| `ref_date` | text | No | The date that "in the past" and "in the future" are counted from, such as `2026-01-31`. With a `seed` and no `ref_date`, it is `2026-01-01`. |
| `format` | `json`, `csv`, `sql` | No | How the rows come back: `json` for a list of objects, `csv` for a table, `sql` for INSERT statements. Default: `json`. |
| `table` | text | No | Only with `format` set to `sql`: the name of the table, such as `public.users`. Default: `fake_data`. |
| `output_path` | text | No | The full path of a new file for the rows, when they do not fit in one answer. An existing file is never replaced. |
| `unique` | list: text | No | The names of columns whose values must all differ. If a column cannot give that many values, the tool says so instead of repeating one. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `fake_values`

You ask: "Make 3 rows with an id, a full name and an e-mail, with seed 1"

Parameters sent:

```json
{
  "columns": {
    "id": "string.uuid",
    "name": "person.fullName",
    "email": {
      "template": "{{person.firstName}}.{{person.lastName}}@example.com"
    }
  },
  "count": 3,
  "seed": 1
}
```

Answer of the tool:

```json
{
  "operation": "fake_values",
  "result": {
    "rows": 3,
    "columns": [
      "id",
      "name",
      "email"
    ],
    "format": "json",
    "locale": "en",
    "seed": 1
  },
  "assumptions": [
    "The same seed, locale, ref_date and columns give the same rows. Dates are relative to 2026-01-01T00:00:00Z, because ref_date was not given."
  ],
  "untrusted_content": [
    {
      "id": "6b042125-686a-43e0-8a68-23cf5bee102e",
      "name": "Kenyatta Halvorson",
      "email": "Olaf.Goyette@example.com"
    },
    {
      "id": "c17e4420-a347-4092-b9b1-6b608a8f9e22",
      "name": "Tess Rolfson",
      "email": "Ole.Tremblay@example.com"
    },
    {
      "id": "6fa91f79-63e9-4095-b8e5-e90ebf22eb1c",
      "name": "Buck Balistreri",
      "email": "Kiara.Casper@example.com"
    }
  ]
}
```

With the seed 1, a new call gives the same three rows.

## Good to know

- Only the generators of Faker for data are allowed, such as person, internet, location, company, finance, commerce, date, lorem, phone and number. Any other name is refused, and the answer says how to see the allowed ones.
- An answer holds about 19,700 characters. If the rows are too many, the tool says how many fit, or you give `output_path` to write them to a new file.
- The values are made up. A name, an e-mail or a phone number can happen to match a real one: do not use them as real data.
- IBANs and card numbers have correct check digits, but they are not real accounts.

## Frequently asked questions

### How do I get the same fake data every time?

Give a `seed`, a whole number. With the same seed, the same columns and the same `ref_date`, the rows are identical. Without `ref_date`, dates are counted from 1 January 2026.

### How is it different from fake_dataset?

`fake_dataset` gives a ready-made table, such as users or orders, with columns that agree with each other. `fake_values` is for a table of your own: you choose each column.

### Can I choose the language of the names?

Yes. `locale` accepts `en`, `fr`, `de`, `es`, `it`, `nl` and `pt_BR`. It changes names, streets, cities and phone numbers.

## Related tools

- [Ready-made fake datasets: people, users, orders, logs](fake-dataset-fake-dataset-people-orders-logs.md): `fake_dataset`
- [Turn CSV or JSON into SQL INSERT or IN lists](data-to-sql-csv-json-to-sql-insert.md): `data_to_sql`
- [Convert nested JSON to a CSV file for Excel](json-to-csv-api-data-spreadsheet-excel.md): `json_to_csv`
- [Random number generator between two limits](random-numbers-draw-values-range-unique.md): `random_numbers`

## Release notes

### Toolset 2.3, 21 December 2026

- Lighter: the program now carries only the 7 languages that the tool speaks.

### Toolset 2.2, 21 December 2026

- New tool.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
