---
title: "Toolset: 129 local tools for Claude Code"
description: "Install and use Toolset in Claude Code: 129 local tools for calculations, finance, dates, CSV, JSON, PDF files, QR codes, barcodes and SQL, with examples."
lang: en
---

# Toolset: 129 local tools for Claude Code

[Français](fr/toolset.md)

Toolset adds 129 tools to Claude Code that run on your computer: calculations, finance, dates, units, text, CSV, JSON, PDF, QR codes, barcodes and SQL. You type `/toolset` followed by your request. Claude picks the right tool, a program does the calculation, and Claude answers from the exact result.

A language model can make mistakes when it counts days or sorts a table. Toolset hands these operations to a program, which gives the same result every time for the same values, except for random draws.

**On this page:** [Install](#install-toolset) · [Use](#use-toolset) · [Examples](#examples) · [Files and security](#files-and-security) · [All the tools](#complete-list-of-the-129-tools) · [Frequently asked questions](#frequently-asked-questions)

## At a glance

| Question | Answer |
|---|---|
| What is it? | A skill for Claude Code, with its local program |
| How do I start it? | `/toolset` followed by a request, or by the name of a tool |
| How many tools? | 129, in 16 families |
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
   git clone https://github.com/jeremygachet/ai-toolset.git
   cd ai-toolset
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

Each tool has a page with its parameters and a full example: follow the links in the [list](#complete-list-of-the-129-tools).

## Files and security

- **In the current folder**, Toolset can read a file without asking for permission.
- **Elsewhere, or to create a file**, Claude announces the file and goes through a separate command, which Toolset does not pre-authorise. Depending on your permission mode, Claude Code then asks for your approval; in automatic mode, it can continue without asking.
- **An existing file is never replaced.** The result always goes to a new file.
- **Refused:** hidden folders, files that look like keys or passwords (`.env`, `.pem`, `credentials.json`), and network paths.
- **Limits:** 100 MB per file, 10 seconds per calculation and 60 seconds for long operations.
- **Privacy:** calculations run on your computer. The result, and any text extracted from a file, enter your conversation with Claude like anything else Claude reads.

## Complete list of the 129 tools

Each tool name leads to its page: purpose, parameters, example with its result, limits and frequently asked questions.

### Calculations and statistics

| Tool | What it does | Example |
|---|---|---|
| [`evaluate_expression`](tools/evaluate-expression-math-formula-calculator.md) | Calculate a formula with + - * / ^, brackets, roots, logarithms and trigonometry | `/toolset calculate (1250 + 340) * 1.2 / 12` |
| [`percentage`](tools/percentage-percent-part-whole-calculator.md) | Calculate a percentage: 15% of 240, 36 as a share of 240, or the total of which 36 is 15% | `/toolset what is 15% of 240?` |
| [`percentage_change`](tools/percentage-change-increase-decrease-percent-calculator.md) | Calculate the percentage change between two values, with the difference and the multiplier | `/toolset from 48,000 to 54,000, what is the percentage change?` |
| [`aspect_ratio`](tools/aspect-ratio-image-screen-format-resize.md) | Calculate the aspect ratio of an image or screen, then the missing size to resize it without distortion | `/toolset what is the aspect ratio of a 4000 x 3000 image?` |
| [`simplify_or_split_ratio`](tools/simplify-or-split-ratio-reduce-and-divide-amount.md) | Simplify a ratio between two numbers, and split a total into shares that follow that ratio | `/toolset simplify the ratio 12:18` |
| [`solve_proportion`](tools/solve-proportion-rule-of-three-calculator.md) | Solve a rule of three a/b = c/d by finding the missing value from the other three | `/toolset 300 g of flour for 4 people, how much for 6?` |
| [`power`](tools/power-exponent-calculator-exact-digits.md) | Calculate a power, keeping every digit when possible, with a negative or decimal exponent | `/toolset what is 2 to the power of 64?` |
| [`factorial`](tools/factorial-count-possible-orderings.md) | Calculate the factorial of a whole number from 0 to 1000, with all its digits and trailing zeros | `/toolset calculate the factorial of 25` |
| [`fraction_arithmetic`](tools/fraction-arithmetic-add-subtract-multiply-divide-calculator.md) | Add, subtract, multiply or divide two fractions, mixed or decimal numbers, with a simplified result | `/toolset what is 3/4 + 2/3?` |
| [`gcd_lcm`](tools/gcd-lcm-greatest-common-divisor-multiple.md) | Calculate the GCD and LCM of a list of whole numbers, and say whether they are relatively prime | `/toolset what are the GCD and LCM of 126 and 90?` |
| [`logarithm`](tools/logarithm-log-ln-base-calculator.md) | Calculate the logarithm of a positive number in base 10, base 2, base e (ln) or any other base | `/toolset log of 1000 in base 10` |
| [`modulo`](tools/modulo-remainder-quotient-division.md) | Calculate the quotient and remainder of a division, including with decimals or negative numbers | `/toolset 250 bottles in boxes of 12, how many are left over?` |
| [`check_prime_and_factor`](tools/check-prime-and-factor-divisors-factorization-calculator.md) | Check whether a whole number is prime, and if not, break it into its prime factors | `/toolset is 97 a prime number?` |
| [`solve_quadratic`](tools/solve-quadratic-discriminant-roots-calculator.md) | Solve a quadratic equation ax² + bx + c = 0, giving the discriminant, the roots and the vertex | `/toolset solve 2x² - 4x - 6 = 0` |
| [`roman_numeral`](tools/roman-numeral-ancient-numbers-converter.md) | Convert Roman numerals into a number, or a number into Roman numerals, in either direction | `/toolset write 2026 in Roman numerals` |
| [`statistics`](tools/statistics-mean-median-standard-deviation.md) | Describe a list of numbers: mean, median, standard deviation, quartiles and outliers, in one call | `/toolset mean, median and standard deviation of 12, 15, 11, 14, 13 and 42` |
| [`percentile`](tools/percentile-rank-score-p90-p95.md) | Find the percentile of a list of numbers, or the rank of a value within that list | `/toolset 40th percentile of 15, 20, 35, 40, 50` |
| [`weighted_average`](tools/weighted-average-grade-coefficient-calculator.md) | Calculate a weighted average, where each value counts according to its coefficient or weight | `/toolset average of 14 with coefficient 4 and 11 with coefficient 2` |

### Money, loans and savings

| Tool | What it does | Example |
|---|---|---|
| [`loan`](tools/loan-monthly-repayment-amortisation-schedule.md) | Calculate the monthly payment, total interest and total cost of a fixed-rate loan, with an amortisation table | `/toolset What is the monthly payment on €15,000 at 4.5% over 48 months?` |
| [`mortgage`](tools/mortgage-home-loan-monthly-payment.md) | Calculate a mortgage's monthly payment from price, deposit, rate and term, with optional tax and charges | `/toolset monthly payment for a €250,000 home, €50,000 deposit, 3.5% over 20 years` |
| [`compound_interest`](tools/compound-interest-savings-growth-monthly-deposits.md) | Calculate the final amount of savings at compound interest, with or without end-of-month deposits | `/toolset €1,000 at 5% a year for 10 years, interest added each year` |
| [`simple_interest`](tools/simple-interest-principal-only-earnings-calculator.md) | Calculate simple interest on a sum, with no interest on interest: the amount owed and the yearly interest | `/toolset simple interest on €2,000 at 4% for 1 year and a half` |
| [`recurring_investment`](tools/recurring-investment-fixed-monthly-deposit-future-value.md) | Calculate what a fixed payment at the start of each month grows to, at an assumed constant return | `/toolset €100 paid in at the start of each month for 10 years at 5% a year` |
| [`savings_goal`](tools/savings-goal-how-much-to-save-monthly.md) | Work out the monthly deposit needed to reach a savings target by a set date, with any savings already held | `/toolset how much to save each month to have €5,000 in 24 months at 0%?` |
| [`cagr`](tools/cagr-compound-annual-growth-rate.md) | Calculate the average annual growth rate, or CAGR, between two values over a set number of years | `/toolset from €50,000 to €80,000 in 4 years, what is the average annual growth rate?` |
| [`inflation`](tools/inflation-purchasing-power-future-price.md) | Calculate a future price and the loss of purchasing power of a sum, at an assumed yearly inflation rate | `/toolset what will a €1,000 purchase cost in 10 years with 3% inflation?` |
| [`doubling_time`](tools/doubling-time-rule-of-72-double-money.md) | Find how many years a sum takes to double at a given rate, or the rate needed to double it in a set time | `/toolset how many years for a sum to double at 4% a year?` |
| [`discount`](tools/discount-sale-price-markdown-calculator.md) | Calculate the price after a discount and the amount saved, with a second discount and tax if needed | `/toolset €80 with a 25% discount, what is the price?` |
| [`vat`](tools/vat-tax-inclusive-exclusive-converter.md) | Add VAT to an amount excluding tax (HT), or remove it from one including tax (TTC), with all three values | `/toolset €1,250 excluding tax with 20% VAT, what is it including tax?` |
| [`tip`](tools/tip-gratuity-calculator-restaurant-bill.md) | Calculate a tip as a percentage of the bill, plus the total and each person's share, with optional tax | `/toolset 10% tip on €84 for 4 people` |
| [`split_bill`](tools/split-bill-equal-shares-expense-splitter.md) | Split a bill into equal shares, with tax, tip and fees, and round each share | `/toolset split €126 between 4 people` |
| [`compare_unit_prices`](tools/compare-unit-prices-best-value-per-kilo-litre.md) | Compare the price per kilo, litre, metre or piece of several products, and find the cheapest | `/toolset the cheapest: 500 g for €2.50 or 1 kg for €4?` |
| [`electricity_cost`](tools/electricity-cost-appliance-kwh-energy-usage.md) | Convert an appliance's watts and hours of use into kWh and cost per month and year, at your price per kWh | `/toolset cost of a 1500 W heater, 2 hours a day, 30 days a month, at €0.25/kWh` |
| [`fuel_cost`](tools/fuel-cost-road-trip-petrol-budget.md) | Calculate the fuel a car trip needs and its cost, from distance, fuel use and fuel price, one way or return | `/toolset fuel for 465 km, 6.5 litres per 100 km, €1.75 a litre, one way` |

### Units and screens

| Tool | What it does | Example |
|---|---|---|
| [`convert_unit`](tools/convert-unit-length-weight-temperature-bytes.md) | Convert a length, weight, volume, area, speed, temperature or byte value | `/toolset convert 26.2 miles to kilometres` |
| [`convert_number_base`](tools/convert-number-base-binary-decimal-hexadecimal-octal.md) | Convert a number to binary, decimal or hexadecimal, or any base from 2 to 36 | `/toolset convert 255 to hexadecimal` |
| [`screen_ppi`](tools/screen-ppi-pixel-density-monitor-diagonal.md) | Calculate the pixel density (PPI) of a screen from its resolution and diagonal | `/toolset what is the PPI of a 27-inch screen at 2560 x 1440?` |
| [`image_print_size`](tools/image-print-size-photo-dpi-resolution-inches-cm.md) | Calculate the print size of an image from its pixel dimensions | `/toolset what size can I print a 3000 x 2400 image at 300 DPI?` |

### Dates, durations and time zones

| Tool | What it does | Example |
|---|---|---|
| [`add_to_date`](tools/add-to-date-days-months-deadline-expiry.md) | Add or subtract years, months, weeks or days from a date | `/toolset what day will it be 30 days after 20 December 2026?` |
| [`calculate_age`](tools/calculate-age-exact-birthday-years-old.md) | Calculate the exact age at a date, and the next birthday | `/toolset what age is a person born on 17 June 1984 on 20 December 2026?` |
| [`date_difference`](tools/date-difference-days-between-weeks-months-count.md) | Work out the gap between two dates, in days, and in years, months and days | `/toolset how many days between 20 December 2026 and 14 July 2027?` |
| [`count_working_days`](tools/count-working-days-business-days-public-holidays.md) | Count working days between two dates, with public holidays deducted | `/toolset how many working days in December 2026, with 25 December 2026 a holiday?` |
| [`iso_week_info`](tools/iso-week-info-quarter-day-of-year-number.md) | Find the week number of a date, following the ISO standard | `/toolset what is the week number of 20 December 2026?` |
| [`duration_between`](tools/duration-between-hours-elapsed-overnight-clock-change.md) | Calculate the time between two times, even across two days | `/toolset how long from 22:15 on 18 December 2026 to 06:45 the next day in Paris?` |
| [`add_subtract_durations`](tools/add-subtract-durations-hours-minutes-total-decimal.md) | Add or subtract hours and minutes, with the total and decimal hours | `/toolset add 7:30, 8:15, 7:45, 8:00 and 6:30` |
| [`convert_time_zone`](tools/convert-time-zone-city-hour-difference-meeting.md) | Convert a date and time from one time zone to another | `/toolset 15:00 in Paris on 12 January 2027, what time is it in New York?` |
| [`time_in_zones`](tools/time-in-zones-world-clock-cities-now.md) | Show the time in several cities at once, now or at a given moment | `/toolset what time is it in Paris, Montreal and Réunion?` |
| [`format_datetime`](tools/format-datetime-iso-8601-unix-timestamp.md) | Write a date and time in ISO 8601, Unix time, week date and day of the year | `/toolset give the Unix timestamp of 15 January 2027 at 9:00, Paris time` |
| [`unix_timestamp_to_date`](tools/unix-timestamp-to-date-epoch-seconds-milliseconds-converter.md) | Convert a Unix timestamp into a readable date | `/toolset what date does the timestamp 1800000000 in seconds correspond to?` |
| [`relative_time`](tools/relative-time-how-long-ago-phrase.md) | Describe a time gap in words: "in 3 days", "2 hours ago" | `/toolset today is 20 December 2026: say in words when 4 January 2027 falls` |

### Random draws and identifiers

| Tool | What it does | Example |
|---|---|---|
| [`random_numbers`](tools/random-numbers-draw-values-range-unique.md) | Draw random numbers between two limits, as whole numbers or decimals, with or without repeats | `/toolset draw 5 different numbers between 1 and 200, sorted` |
| [`roll_dice`](tools/roll-dice-tabletop-rpg-notation-bonus.md) | Roll 1 to 200 dice of 2 to 10,000 sides in role-playing game notation, such as d20 or 3d6+2 | `/toolset roll 3d6+2` |
| [`pick_items`](tools/pick-items-draw-lots-shuffle-list.md) | Pick one or more items at random from a list you give, or shuffle the whole list to set an order | `/toolset pick one person at random from Alice, Bruno, Chloé and David` |
| [`random_colors`](tools/random-colors-colour-palette-hex-rgb-hsl.md) | Draw up to 24 random colours, each with its hex, RGB and HSL codes, in pastel, vivid, dark or one hue | `/toolset draw 3 random pastel colours` |
| [`uuid`](tools/uuid-unique-identifiers-v4-v7.md) | Create UUID identifiers, random (v4) or time-ordered (v7), up to 500 at once, in your chosen format | `/toolset create 2 v4 UUIDs` |
| [`nanoid`](tools/nanoid-short-unique-ids-url-safe.md) | Create short random identifiers for links or codes, 1 to 128 characters long, with a chosen alphabet | `/toolset create 3 codes of 10 characters with no look-alike characters` |

### Fake test data

| Tool | What it does | Example |
|---|---|---|
| [`fake_values`](tools/fake-values-fake-data-generator-columns.md) | Make up to 1,000 rows of fake test data from columns you describe: names, e-mails, addresses, dates, prices | `/toolset make 20 rows with id, full name and e-mail, in French` |
| [`fake_dataset`](tools/fake-dataset-fake-dataset-people-orders-logs.md) | Make up to 1,000 rows of a ready-made fake dataset: people, users, companies, orders, transactions, logs | `/toolset make 10 fake customers in French as a table` |

### Text hashes and encodings

| Tool | What it does | Example |
|---|---|---|
| [`convert_encoding`](tools/convert-encoding-base64-url-html-morse.md) | Encode or decode text in Base64, URL, HTML, hexadecimal, binary, Morse and more | `/toolset encode "café & thé" for a URL parameter` |
| [`hash_text`](tools/hash-text-sha256-md5-checksum-digest.md) | Calculate the hash of a text with SHA-256, MD5 and other algorithms | `/toolset calculate the SHA-256 of the text "Bonjour"` |
| [`decode_jwt`](tools/decode-jwt-json-web-token-payload.md) | Read a JWT token's contents without verifying its signature | `/toolset decode this test JWT: eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI0MiJ9.c2ln` |
| [`inspect_unicode`](tools/inspect-unicode-invisible-characters-code-point.md) | Break down each character of a short text, even invisible ones | `/toolset what is the Unicode code of the € sign?` |

### Counting and analysing text

| Tool | What it does | Example |
|---|---|---|
| [`count_text`](tools/count-text-characters-words-sentences-lines.md) | Count the words, characters, lines, sentences or paragraphs of a pasted text or a file | `/toolset how many words are in C:/Documents/compte-rendu.txt?` |
| [`estimate_reading_time`](tools/estimate-reading-time-speech-length-minutes-aloud.md) | Estimate how long a text takes to read silently or to say aloud | `/toolset how long to read C:/Documents/compte-rendu.txt?` |
| [`analyze_text`](tools/analyze-text-vocabulary-readability-frequent-words.md) | Analyse a text in one go: word, sentence and paragraph counts, vocabulary variety and top words | `/toolset analyse the French text C:/Documents/compte-rendu.txt` |
| [`find_duplicate_words`](tools/find-duplicate-words-repetition-check-style-writing.md) | List the words that appear several times in a text, with their count and share of the total | `/toolset which words of 4 letters or more repeat in C:/Documents/compte-rendu.txt?` |
| [`find_repeated_phrases`](tools/find-repeated-phrases-redundant-expressions-copied-passages.md) | Find word sequences of 2 to 10 words that recur in a text, such as stock phrases or pasted passages | `/toolset which phrases repeat in C:/Documents/compte-rendu.txt?` |
| [`extract_items`](tools/extract-items-emails-links-hashtags-mentions.md) | Pull the email addresses, links, hashtags or mentions out of a text or file, and save the list if asked | `/toolset pull the email addresses from C:/Documents/compte-rendu.txt, without duplicates` |
| [`show_whitespace`](tools/show-whitespace-invisible-characters-tabs-line-endings.md) | Make spaces, tabs, line breaks and hidden characters in a text or file visible, and count each type | `/toolset show the invisible characters in C:/Documents/compte-rendu.txt` |

### CSV tables

| Tool | What it does | Example |
|---|---|---|
| [`analyze_columns`](tools/analyze-columns-csv-statistics-mean-median.md) | Describe a CSV file: rows, column types, empty cells, minimum, maximum, mean and median | `/toolset analyse the columns of C:/Documents/ventes.csv` |
| [`validate_csv`](tools/validate-csv-check-file-errors-malformed-rows.md) | Check a CSV file's structure: field counts, quotes, duplicate headers and empty cells | `/toolset check that C:/Documents/contacts-a-verifier.csv is well formed` |
| [`clean_cells`](tools/clean-cells-remove-extra-spaces-empty-rows.md) | Clean a CSV: extra spaces, empty rows, null values, and upper or lower case text | `/toolset clean the spaces and empty rows of C:/Documents/contacts-a-nettoyer.csv` |
| [`change_delimiter`](tools/change-delimiter-convert-comma-semicolon-tsv.md) | Change a CSV file's separator: comma, semicolon, tab (TSV) and others | `/toolset convert C:/Documents/export-virgules.csv to a CSV with semicolons` |
| [`format_layout`](tools/format-layout-quotes-aligned-text-table.md) | Reformat a CSV: quote all cells, quote only where needed, or an aligned table to read | `/toolset show C:/Documents/ventes.csv as an aligned table` |
| [`handle_duplicates`](tools/handle-duplicates-remove-repeated-rows-csv.md) | Remove, isolate or mark duplicate rows in a CSV file | `/toolset remove the duplicate rows from C:/Documents/ventes.csv` |
| [`fill_or_drop_missing`](tools/fill-or-drop-missing-replace-empty-cells-csv.md) | Fill empty CSV cells with a value, mean, median or neighbouring cell, or drop those rows | `/toolset fill the empty hours in C:/Documents/heures-semaine.csv with the mean` |
| [`sort_filter`](tools/sort-filter-order-rows-by-condition-csv.md) | Filter and sort the rows of a CSV file | `/toolset keep the sales over €450 in C:/Documents/ventes.csv` |
| [`merge_columns`](tools/merge-columns-join-fields-full-name-date.md) | Merge several CSV columns into a new column | `/toolset join Client and Ville into Libellé, with a dash, in C:/Documents/ventes.csv` |
| [`split_column`](tools/split-column-divide-cell-into-parts-csv.md) | Split one CSV column into several new columns: name, date or reference parts | `/toolset split Date into Jour, Mois, Année in C:/Documents/factures-dates-francaises.csv` |
| [`transform_csv`](tools/transform-csv-csv-several-steps-one-pass.md) | Run several steps on one CSV table, which is read once and written once: clean, sort, merge, split, and more | `/toolset remove duplicates from C:/Documents/ventes.csv then sort by amount descending` |
| [`csv_to_json`](tools/csv-to-json-table-rows-as-objects-ndjson.md) | Convert a CSV file to JSON, keeping the leading zeros of codes | `/toolset convert C:/Documents/ventes.csv to JSON` |
| [`json_to_csv`](tools/json-to-csv-api-data-spreadsheet-excel.md) | Convert nested JSON to a CSV table, with one row per object and one column per field | `/toolset convert C:/Documents/commandes.json to CSV for French-language Excel` |

### JSON

| Tool | What it does | Example |
|---|---|---|
| [`format_json`](tools/format-json-indent-minify-sort-keys.md) | Format or compact JSON and sort its keys, without changing any values | `/toolset format C:/Documents/produit-ancien.json with 2 spaces` |
| [`validate_syntax`](tools/validate-syntax-json-error-line-column.md) | Check JSON syntax and locate the first error | `/toolset check that C:/Documents/commandes.json is valid JSON` |
| [`query_path`](tools/query-path-extract-values-jsonpath.md) | Extract values from JSON with a JSONPath expression, or with several | `/toolset list the cities in C:/Documents/commandes.json` |
| [`flatten_json`](tools/flatten-json-nested-keys-dot-paths.md) | Flatten nested JSON into single-level keys such as a.b.0 | `/toolset flatten C:/Documents/commandes.json` |
| [`unflatten_json`](tools/unflatten-json-dot-keys-to-nested-objects.md) | Rebuild nested JSON from flattened keys such as a.b.0 | `/toolset restore the structure of {"client.nom":"Durand","client.ville":"Lyon"}` |
| [`escape_string`](tools/escape-string-json-text-quotes-backslashes.md) | Escape text so it can sit inside a JSON string | `/toolset escape this text for JSON: He said "yes"` |
| [`unescape_string`](tools/unescape-string-decode-escaped-text-unicode.md) | Recover readable text from an escaped JSON string | `/toolset decode this JSON string: Bonjour\nvoici le caf\u00e9` |
| [`infer_typescript`](tools/infer-typescript-json-to-interfaces-types.md) | Create the TypeScript types of a sample JSON document | `/toolset create the TypeScript interfaces of C:/Documents/commandes.json` |
| [`compare_json`](tools/compare-json-diff-two-files-changes.md) | Compare two JSON documents and list the differences | `/toolset compare C:/Documents/produit-ancien.json and C:/Documents/produit-nouveau.json` |
| [`validate_schema`](tools/validate-schema-check-data-json-rules.md) | Check JSON data, one document or several, against a JSON Schema, draft-07 or 2020-12 | `/toolset validate C:/Documents/produit-nouveau.json with C:/Documents/produit-schema.json` |
| [`infer_schema`](tools/infer-schema-generate-from-sample-data.md) | Create a JSON Schema from a sample JSON document | `/toolset create a 2020-12 JSON Schema from C:/Documents/commandes.json` |

### PDF pages

| Tool | What it does | Example |
|---|---|---|
| [`merge_pdfs`](tools/merge-pdfs-combine-files-select-pages.md) | Merge two or more PDFs into a new file, in the order you give, with a page choice for each | `/toolset merge contrat.pdf and annexe.pdf from C:/Documents into C:/Documents/tout.pdf` |
| [`split_pdf`](tools/split-pdf-cut-into-separate-files.md) | Split a PDF into several new files, by page, every N pages or by page range | `/toolset split C:/Documents/contrat.pdf every 2 pages, into C:/Documents` |
| [`extract_pages`](tools/extract-pages-keep-selected-ranges-odd-even.md) | Copy chosen pages of a PDF into a new file, by number, range, or odd and even pages | `/toolset extract pages 3 and 4 of C:/Documents/contrat.pdf into C:/Documents/prix.pdf` |
| [`delete_pages`](tools/delete-pages-remove-unwanted-keep-original.md) | Remove one or more pages from a PDF and save the rest as a new file, leaving the original unchanged | `/toolset remove pages 5 and 6 from C:/Documents/contrat.pdf into C:/Documents/court.pdf` |
| [`reorder_pages`](tools/reorder-pages-change-order-reverse.md) | Put a PDF's pages in a new order, or reverse them, and save the result as a new file | `/toolset reverse the page order of C:/Documents/versos.pdf into C:/Documents/ordre.pdf` |
| [`arrange_pages`](tools/arrange-pages-rebuild-insert-blank-rotate.md) | Rebuild a PDF from a page plan: reorder, rotate, insert blank pages and drop others | `/toolset add a blank after page 1 of C:/Documents/annexe.pdf, into C:/Documents/a.pdf` |
| [`duplicate_pages`](tools/duplicate-pages-repeat-copies-whole-document.md) | Repeat a whole PDF, or chosen pages, a set number of times in one new file | `/toolset repeat C:/Documents/annexe.pdf 3 times into C:/Documents/annexe-x3.pdf` |
| [`rotate_pages`](tools/rotate-pages-turn-clockwise-degrees-save.md) | Turn one or all pages of a PDF by 90, 180 or 270 degrees and save the result as a new file | `/toolset turn page 2 of C:/Documents/contrat.pdf to the right into C:/Documents/p2.pdf` |
| [`interleave_pdfs`](tools/interleave-pdfs-scan-double-sided-alternate.md) | Alternate pages from two PDFs, one from each in turn, to rebuild a double-sided scan | `/toolset alternate C:/Documents/rectos.pdf, reversed versos.pdf into C:/Documents/r.pdf` |
| [`crop_pages`](tools/crop-pages-trim-edges-remove-borders.md) | Trim the edges of PDF pages by a set amount on each side, in mm, inches or points | `/toolset trim 10 mm from each edge of C:/Documents/contrat.pdf into C:/Documents/net.pdf` |
| [`add_margins`](tools/add-margins-binding-gutter-extra-space.md) | Add a separate margin on each side of PDF pages, in white or colour, keeping the content size | `/toolset add 15 mm to the left of C:/Documents/contrat.pdf into C:/Documents/relie.pdf` |
| [`resize_pages`](tools/resize-pages-change-paper-size-a4-letter.md) | Set every page of a PDF to one paper size, scaling the content without distortion | `/toolset convert C:/Documents/lettre-us.pdf to A4, saved as C:/Documents/lettre-a4.pdf` |
| [`tile_pages_on_sheets`](tools/tile-pages-on-sheets-n-up-printing-paper-saving.md) | Place 2, 4, 6 or 9 pages of a PDF on each A4 or Letter sheet, ready to print | `/toolset 2 pages per A4 sheet for C:/Documents/contrat.pdf, into C:/Documents/eco.pdf` |
| [`make_booklet`](tools/make-booklet-fold-print-double-sided-brochure.md) | Arrange a PDF's pages as a booklet, 2 per side of each A4 or Letter sheet, ready to fold | `/toolset make an A4 booklet with C:/Documents/contrat.pdf, into C:/Documents/livret.pdf` |
| [`flatten_form_fields`](tools/flatten-form-fields-lock-filled-answers-read-only.md) | Flatten a filled PDF form: answers become fixed page content and the fields are removed | `/toolset flatten the form C:/Documents/formulaire.pdf into C:/Documents/inscription.pdf` |

### Reading a PDF

| Tool | What it does | Example |
|---|---|---|
| [`extract_text`](tools/extract-text-read-pdf-pages.md) | Read the text of a PDF, or of some of its pages, with the page number of each page | `/toolset extract the text of page 4 of C:/Documents/contrat.pdf` |
| [`count_words`](tools/count-words-pdf-length-characters-per-page.md) | Count the words and characters of a PDF, with a word count for each page | `/toolset how many words are in C:/Documents/contrat.pdf?` |
| [`compare_text`](tools/compare-text-pdf-changed-lines-versions.md) | Compare the text of two PDFs and list the lines added and removed, with their page numbers | `/toolset compare C:/Documents/contrat.pdf and C:/Documents/contrat-v2.pdf` |
| [`page_sizes`](tools/page-sizes-pdf-count-format-orientation.md) | Find the number of pages of a PDF, with their paper format, orientation and rotation | `/toolset how many pages and what format for C:/Documents/rapport.pdf?` |
| [`list_fonts`](tools/list-fonts-pdf-typefaces-embedded-check.md) | List the fonts used in a PDF, with their type and pages, and whether each is embedded in the file | `/toolset which fonts are in C:/Documents/contrat.pdf, and are they embedded?` |
| [`list_color_spaces`](tools/list-color-spaces-pdf-colour-mode-cmyk-rgb.md) | Find the colour spaces of a PDF, page by page: RGB, CMYK, greyscale or spot colours | `/toolset is C:/Documents/rapport.pdf in CMYK or RGB?` |
| [`analyze_file_size`](tools/analyze-file-size-pdf-too-heavy-what-weighs.md) | Break down the weight of a PDF into images, fonts, attachments and page content, in bytes and percent | `/toolset what takes up space in C:/Documents/rapport.pdf?` |
| [`show_structure`](tools/show-structure-pdf-bookmarks-attachments-tags.md) | Show a PDF's bookmark titles, form fields, accessibility tagging and attached files, without changing it | `/toolset what are the bookmarks of C:/Documents/rapport.pdf?` |
| [`show_version`](tools/show-version-pdf-format-encryption-check.md) | Read the PDF format version (1.4, 1.7, 2.0) and check whether the file is encrypted or cut short | `/toolset what version is C:/Documents/contrat.pdf?` |
| [`inspect_all`](tools/inspect-all-pdf-metadata-author-dates.md) | Get a PDF's full details in one call: author, dates, pages, fonts, colours, size and attachments | `/toolset who is the author of C:/Documents/annexe.pdf, and when was it created?` |

### QR codes

| Tool | What it does | Example |
|---|---|---|
| [`create_qr`](tools/create-qr-qr-code-generator-png-svg.md) | Create one or more QR codes as PNG or SVG files, with the best settings chosen automatically | `/toolset make a QR code for https://example.com in C:/Documents/site.png` |
| [`read_qr`](tools/read-qr-read-qr-code-from-image.md) | Read the content of the QR codes in a PNG or JPEG image, from its pixels, without a browser | `/toolset read the QR code in C:/Documents/affiche-qr.png` |

### Barcodes

| Tool | What it does | Example |
|---|---|---|
| [`read_barcode`](tools/read-barcode-read-barcode-from-image.md) | Read the barcodes (EAN, UPC, Code 128, Data Matrix, PDF417, Aztec...) in PNG or JPEG images | `/toolset read the barcode in C:/Documents/etiquette-ean13.png` |
| [`create_barcode`](tools/create-barcode-barcode-generator-png-svg.md) | Create barcode images (EAN, UPC, Code 128, Data Matrix, PDF417, Aztec...) as PNG or SVG, one for each text | `/toolset make an EAN-13 barcode for 590123412345 in C:/Documents` |

### File checksums and duplicates

| Tool | What it does | Example |
|---|---|---|
| [`checksum_file`](tools/checksum-file-verify-download-hash-sha256-md5.md) | Calculate a file's checksum (SHA-256, MD5...) and compare it with the expected value | `/toolset calculate the SHA-256 of C:/Documents/contrat.pdf` |
| [`find_duplicate_files`](tools/find-duplicate-files-identical-content-folder-scan.md) | Find duplicate files in a folder and calculate the space the extra copies use | `/toolset find the duplicate files in C:/Documents/dossier` |

### SQL

| Tool | What it does | Example |
|---|---|---|
| [`format_sql`](tools/format-sql-sql-formatter-beautifier.md) | Format SQL text, one text or many, for reading or as one compact line, in 5 dialects, without running it | `/toolset format this SQL for PostgreSQL: select id,name from users where age>30` |
| [`check_sql`](tools/check-sql-sql-checker-syntax-risky-queries.md) | Check SQL text for syntax errors and risky or slow writing, with advice and safe fixes, without running it | `/toolset check this SQL: SELECT * FROM orders WHERE total = NULL` |
| [`parameterize_sql`](tools/parameterize-sql-sql-parameterize-placeholders.md) | Replace the values written in SQL text with placeholders and list the values, in the style of the dialect | `/toolset parameterize: SELECT * FROM users WHERE email = 'a@b.com'` |
| [`quote_sql`](tools/quote-sql-sql-quote-names-and-values.md) | Quote SQL names and values for a dialect, with the escapes that PostgreSQL, MySQL, SQLite and SQL Server need | `/toolset quote the names public.users and order for PostgreSQL` |
| [`data_to_sql`](tools/data-to-sql-csv-json-to-sql-insert.md) | Turn CSV or JSON rows into INSERT statements, or a list of values into an IN clause, for 5 SQL dialects | `/toolset turn C:/Documents/ventes.csv into INSERTs for the table sales` |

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

Toolset 2.3.0, updated on 21 December 2026. [Back to the project home page](../README.md)
