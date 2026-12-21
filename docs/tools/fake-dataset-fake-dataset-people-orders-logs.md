---
title: "Ready-made fake datasets: people, users, orders, logs"
description: "Make up to 1,000 rows of a ready-made fake dataset: people, customers, users, companies, orders, transactions or logs. Same seed, same rows. JSON, CSV or SQL."
lang: en
---

[Français](../fr/outils/fake-dataset-faux-jeux-de-donnees-clients-commandes.md)

# Ready-made fake datasets: people, users, orders, logs

`fake_dataset` makes up to 1,000 rows of a ready-made table: people, customers, users, companies, addresses, products, orders, transactions, blog posts or log lines. The columns agree with each other: an e-mail uses the person's names and an order total adds up. You choose the language, and a `seed` gives the same rows again.

`fake_dataset` is a tool of [Toolset](../toolset.md), in the [Fake test data](../toolset.md#fake-test-data) family. It runs on your computer, in Claude Code.

## When should you use `fake_dataset`?

- Fill a development or demo database in one request.
- Get a customer list in French, German or Spanish to test a screen or an import.
- Write fake web server logs to try a log tool.

## How do you run `fake_dataset` in Claude Code?

Describe what you want, and Claude picks the tool:

```text
/toolset make 10 fake customers in French as a table
/toolset make 50 users as SQL for the table app_users
/toolset make 40 log lines for a web server, with seed 7
```

Or call this tool directly by its name:

```text
/toolset fake_dataset people count=5 locale=fr seed=1
```

## Which parameters does `fake_dataset` take?

| Parameter | Value | Required | Description |
|---|---|---|---|
| `preset` | `people`, `customers`, `users`, `companies`, `addresses`, `products`, `orders`, `transactions`, `blog_posts`, `log_lines` | Yes | The dataset. `people`: id, first_name, last_name, email, gender, birth_date, phone, job_title. `customers`: people with a postal address and a creation date. `users`: username, e-mail, password hash, role and creation date. `companies`: name, industry, website, e-mail, phone, address, employees, founded_year. `addresses`: street, zip_code, city, state, country, latitude, longitude. `products`: sku, name, category, description, price, stock. `orders`: customer, status, date, product, quantity, unit_price, total. `transactions`: date, IBAN, card number, type, counterparty, amount, currency. `blog_posts`: title, slug, author, date, status, tags, excerpt, body. `log_lines`: timestamp, level, service, host, ip, method, path, status, duration_ms, message. |
| `count` | whole number | No | How many rows, from 1 to 1,000. Default: 10. |
| `locale` | `en`, `fr`, `de`, `es`, `it`, `nl`, `pt_BR` | No | The language of names, places and phone numbers: `en`, `fr`, `de`, `es`, `it`, `nl` or `pt_BR`. Default: `en`. |
| `seed` | whole number | No | A whole number. The same seed, with the same other values, gives the same rows. Without it, the rows differ each time. |
| `ref_date` | text | No | The date that "in the past" and "in the future" are counted from, such as `2026-01-31`. With a `seed` and no `ref_date`, it is `2026-01-01`. |
| `format` | `json`, `csv`, `sql` | No | How the rows come back: `json` for a list of objects, `csv` for a table, `sql` for INSERT statements. Default: `json`. |
| `table` | text | No | Only with `format` set to `sql`: the name of the table, such as `public.users`. Default: `fake_data`. |
| `output_path` | text | No | The full path of a new file for the rows, when they do not fit in one answer. An existing file is never replaced. |

You do not have to write these names: Claude fills them in from your sentence. If a required value is missing, it asks you for it.

## Example with `fake_dataset`

You ask: "Make 5 fake people in French, with seed 1"

Parameters sent:

```json
{
  "preset": "people",
  "count": 5,
  "locale": "fr",
  "seed": 1
}
```

Answer of the tool:

```json
{
  "operation": "fake_dataset",
  "result": {
    "rows": 5,
    "columns": [
      "id",
      "first_name",
      "last_name",
      "email",
      "gender",
      "birth_date",
      "phone",
      "job_title"
    ],
    "format": "json",
    "locale": "fr",
    "seed": 1
  },
  "assumptions": [
    "The same seed, locale, ref_date and columns give the same rows. Dates are relative to 2026-01-01T00:00:00Z, because ref_date was not given.",
    "Names and places come from the fr locale; what it does not have comes from English."
  ],
  "untrusted_content": [
    {
      "id": "6b042125-686a-43e0-8a68-23cf5bee102e",
      "first_name": "Constance",
      "last_name": "Michel",
      "email": "constance.michel@example.net",
      "gender": "Femme",
      "birth_date": "1992-04-05",
      "phone": "0772714922",
      "job_title": "Manager de configuration mondial"
    },
    {
      "id": "3470929b-16b6-408a-b8f9-e22c62e5cbe9",
      "first_name": "Sophie",
      "last_name": "Mercier",
      "email": "sophie.mercier@example.org",
      "gender": "Femme",
      "birth_date": "2004-10-25",
      "phone": "+33 754295063",
      "job_title": "Analyste de l'identité futur"
    },
    {
      "id": "e90ebf22-eb1c-4ceb-b100-03d88d149f80",
      "first_name": "Christelle",
      "last_name": "Lemoine",
      "email": "christelle.lemoine@example.com",
      "gender": "Femme",
      "birth_date": "1952-08-24",
      "phone": "+33 112750095",
      "job_title": "Ingenieur de la réponse national"
    },
    {
      "id": "39fd379d-2017-4995-8f96-8ba415a3c14c",
      "first_name": "Turold",
      "last_name": "Noel",
      "email": "turold.noel@example.net",
      "gender": "Homme",
      "birth_date": "2003-09-18",
      "phone": "+33 126995963",
      "job_title": "Architecte des fonctionnalités interne"
    },
    {
      "id": "ee6f2228-0fd0-4252-9c5f-9ede78c47909",
      "first_name": "Thibert",
      "last_name": "Philippe",
      "email": "thibert.philippe@example.org",
      "gender": "Femme",
      "birth_date": "1971-06-23",
      "phone": "0390939685",
      "job_title": "Technicien de la responsabilité interne"
    }
  ]
}
```

With the seed 1, a new call gives the same five people.

## Good to know

- The 10 datasets and their columns are fixed. For other columns, use `fake_values`.
- An answer holds about 19,700 characters. Some datasets are long, such as `blog_posts` and `log_lines`: the tool says how many rows fit, or you give `output_path`.
- The values are made up and do not point to real people. E-mails end in `example.com`, `example.org` or `example.net`.
- IBANs and card numbers have correct check digits, but they are not real accounts.

## Frequently asked questions

### Does fake_dataset replace random_names?

Yes. `random_names` is gone. Ask for the `people` dataset to get first names, last names, e-mails and more, in the language you choose.

### Are the columns of a row consistent?

Yes. An e-mail is built from the first and last name, a blog slug from its title, an order total is the quantity times the unit price, and the status of a log line follows its level.

### Can I get the rows as SQL?

Yes. Set `format` to `sql`, and give a `table` name if you want one. Without it, the table is `fake_data`.

## Related tools

- [Fake data generator: the columns you choose, up to 1,000 rows](fake-values-fake-data-generator-columns.md): `fake_values`
- [Turn CSV or JSON into SQL INSERT or IN lists](data-to-sql-csv-json-to-sql-insert.md): `data_to_sql`
- [Convert nested JSON to a CSV file for Excel](json-to-csv-api-data-spreadsheet-excel.md): `json_to_csv`
- [UUID generator for v4 and v7 unique identifiers](uuid-unique-identifiers-v4-v7.md): `uuid`

## Release notes

### Toolset 2.3, 21 December 2026

- Lighter: the program now carries only the 7 languages that the tool speaks.

### Toolset 2.2, 21 December 2026

- New tool.

---

Toolset 2.3.0, updated on 21 December 2026. [Install Toolset](../toolset.md#install-toolset) · [All tools](../toolset.md#complete-list-of-the-129-tools)
