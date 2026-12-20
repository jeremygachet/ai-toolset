import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { csv } from '../../src/tools/csv';
import { call, tempFolder } from './helpers';

const COMMA = { delimiter: 'comma', has_header: true };
const content = async (operation: string, args: object) => (await call(operation, args)).untrusted_content;
const message = async (operation: string, args: object) => (await call(operation, args)).error?.message;

/** The fewest other fields for each operation that reads a CSV with the columns a and b. */
const READERS: Record<string, object> = {
  analyze_columns: { has_header: true, decimal_separator: 'point' },
  clean_cells: { has_header: true },
  change_delimiter: { has_header: true, to_delimiter: 'tab' },
  format_layout: { has_header: true, mode: 'minimal' },
  handle_duplicates: { has_header: true, mode: 'remove' },
  merge_columns: { columns: ['a', 'b'], separator: '', new_column: 'n' },
  fill_or_drop_missing: { strategy: 'fill_value', fill_value: 'x' },
  sort_filter: { filter_column: 'a', filter_operator: 'not_empty' },
  split_column: { column: 'a', split_by: '/' },
  csv_to_json: { has_header: true }
};

describe('csv', () => {
  it('runs every example of the list', async () => {
    for (const { name, example } of csv.operations) expect(await call(name, example), name).not.toHaveProperty('error');
  });

  describe.each(Object.entries(READERS))('%s', (name, extra) => {
    const run = (text: string, delimiter = 'comma') => call(name, { text, delimiter, ...extra });
    it('fails on broken quotes, an empty text and an unclear delimiter', async () => {
      expect((await run('a,b\n"x,1')).error?.message).toContain('quotes are broken in record 2');
      expect((await run(' \n')).error?.message).toContain('empty');
      expect((await run('a,b;c\n1,2;3', 'auto')).error?.message).toContain('several fit');
    });
    it('warns about changes to the table', async () => {
      const warnings = (await run('a,b,b\n1,2\n\n=1+1,x,y')).warnings?.join('\n');
      expect(warnings).toContain('"b" became "b_2"');
      expect(warnings).toMatch(/1 record\(s\) have fewer fields .*Records: 2\./);
      expect(warnings).toMatch(/formula in \d cell\(s\), for example "=1\+1"/);
      // clean_cells counts blank rows in its result.
      if (name !== 'clean_cells') expect(warnings).toMatch(/1 blank record\(s\) were left out\. Records: 3\./);
    });
    it('says which delimiter and header it used', async () => {
      const { assumptions, error } = await run('a;b\n1;2', 'auto');
      expect(error).toBeUndefined();
      expect(assumptions).toContain('The delimiter was found automatically: semicolon.');
      expect(assumptions?.includes('The first record was read as the column names.')).toBe(!('has_header' in extra));
    });
  });
  it('warns when there is only one column', async () => {
    expect((await call('change_delimiter', { text: 'a;b\n1;2', ...COMMA, to_delimiter: 'tab' })).warnings).toEqual([expect.stringContaining('Only one column')]);
    expect((await call('validate_csv', { text: 'a;b\n1;2', ...COMMA })).warnings).toEqual([expect.stringContaining('Only one column')]);
  });
  it('reads the line of Excel that names the delimiter', async () => {
    const answer = await call('change_delimiter', { text: 'sep=;\na;b\n1;2', delimiter: 'auto', has_header: true, to_delimiter: 'comma' });
    expect(answer).toMatchObject({ untrusted_content: 'a,b\n1,2', warnings: [expect.stringContaining('names the delimiter for Excel')] });
  });
  it('names the columns when one does not exist', async () => {
    const text = 'Nom,Prénom\nGay,Ada';
    const error = { message: 'There is no column "nom"', fix: 'Columns: "Nom", "Prénom".' };
    const calls: Array<[string, object]> = [
      ['handle_duplicates', { ...COMMA, mode: 'mark', columns: ['nom'] }],
      ['merge_columns', { delimiter: 'comma', columns: ['Nom', 'nom'], separator: '', new_column: 'x' }],
      ['fill_or_drop_missing', { delimiter: 'comma', strategy: 'drop_row', columns: ['nom'] }],
      ['sort_filter', { delimiter: 'comma', filter_column: 'nom', filter_operator: 'is_empty' }],
      ['sort_filter', { delimiter: 'comma', sort_column: 'nom', sort_direction: 'asc', sort_type: 'text' }],
      ['split_column', { delimiter: 'comma', column: 'nom', split_by: ' ' }],
      ['csv_to_json', { ...COMMA, layout: 'keyed_object', key_column: 'nom' }]
    ];
    for (const [name, args] of calls) expect((await call(name, { text, ...args })).error, name).toMatchObject(error);
  });

  // csv-analyzer
  it('analyzes columns', async () => {
    const answer = await call('analyze_columns', { text: 'name,score\nAda,1\nBob,2\nCy,3\nDi,4', ...COMMA, decimal_separator: 'point' });
    expect(answer.result).toEqual({ rows: 4, columns: 2, complete_percent: 100, empty_cells: 0, extra_copies_of_rows: 0, blank_rows_ignored: 0 });
    const { columns } = answer.untrusted_content as { columns: Array<Record<string, number>> };
    expect(columns[0]).toEqual({ name: 'name', type: 'text', filled: 4, empty: 0, distinct: 4, shortest: 2, longest: 3 });
    expect(columns[1]).toMatchObject({ name: 'score', type: 'integer', minimum: 1, maximum: 4, mean: 2.5, median: 2.5 });
    expect(columns[1].sample_standard_deviation).toBeCloseTo(1.290994, 6);
    expect(answer.assumptions).toContainEqual(expect.stringContaining('sample (n-1)'));
  });
  it('analyzes decimal commas, codes, gaps and thousands separators', async () => {
    const text = 'prix;cp;montant;vide\n0,1;02134;1 000;\n0,2;75001;2 000;\n\n0,2;75001;2 000;x';
    const answer = await call('analyze_columns', { text, delimiter: 'semicolon', has_header: true, decimal_separator: 'comma' });
    expect(answer.result).toEqual({ rows: 3, columns: 4, complete_percent: 83.33, empty_cells: 2, extra_copies_of_rows: 0, blank_rows_ignored: 1 });
    expect(answer.untrusted_content).toMatchObject({
      columns: [
        { type: 'number', minimum: 0.1, maximum: 0.2, median: 0.2, most_common: [{ value: '0,2', count: 2 }] },
        { type: 'text', distinct: 2 },
        { type: 'text' },
        { empty: 2 }
      ]
    });
    expect(answer.warnings).toContainEqual(expect.stringContaining('"montant" looks numeric'));
    // One value has no deviation, and one empty cell among many never gives 100 %.
    const single = (await content('analyze_columns', { text: 'a\n5', ...COMMA, decimal_separator: 'point' })) as { columns: object[] };
    expect(single.columns[0]).not.toHaveProperty('sample_standard_deviation');
    const many = `a,b\n${'1,1\n'.repeat(19_999)}1,`;
    expect((await call('analyze_columns', { text: many, ...COMMA, decimal_separator: 'point' })).result).toMatchObject({ complete_percent: 99.99, empty_cells: 1 });
  });

  // csv-validator
  it('validates', async () => {
    const answer = await call('validate_csv', { text: 'a,b\n1,2\n3', ...COMMA });
    expect(answer.result).toEqual({ valid: false, errors: 1, rows: 2, columns: 2, uneven_rows: 1, empty_cells: 0 });
    expect(answer.untrusted_content).toEqual({ errors: [{ record: 3, message: 'Record 3 has 1 field(s) where 2 are expected.' }] });
    expect(answer.assumptions).toEqual([expect.stringContaining('first record sets')]);
    expect(await call('validate_csv', { text: 'a,b\n1,2', ...COMMA })).toMatchObject({ result: { valid: true, errors: 0 }, untrusted_content: { errors: [] } });
    expect((await call('validate_csv', { text: 'a,a\n1,', ...COMMA })).result).toMatchObject({ valid: false, errors: 1, empty_cells: 1 });
    expect((await call('validate_csv', { text: 'a,a\n1,', ...COMMA, require_unique_headers: false })).result).toMatchObject({ valid: true });
    expect((await call('validate_csv', { text: 'a,a\n1,', ...COMMA, require_unique_headers: false, allow_empty_cells: false })).result).toMatchObject({ valid: false, errors: 1 });
    expect((await call('validate_csv', { text: 'a,b\n1,"2', ...COMMA })).result).toMatchObject({ valid: false });
    expect((await call('validate_csv', { text: 'a,b\n1,2', ...COMMA, min_columns: 3 })).result).toMatchObject({ valid: false });
    expect((await call('validate_csv', { text: 'a,b\n1,2', ...COMMA, max_columns: 1 })).result).toMatchObject({ valid: false });
    expect(await message('validate_csv', { text: 'a,b', ...COMMA, min_columns: 3, max_columns: 2 })).toContain('above the maximum');
    expect(await message('validate_csv', { text: 'a,b', delimiter: 'comma', has_header: false, require_unique_headers: true })).toContain('only for a table with a header');
    // Records, not file lines.
    expect(await content('validate_csv', { text: 'a,b\n"x\ny",2\n3', ...COMMA })).toMatchObject({ errors: [{ record: 3 }] });
  });

  // csv-cleaner
  it('cleans cells', async () => {
    const answer = await call('clean_cells', { text: 'name,city\n  Ada  ,Paris\n,\nNA,Lyon', ...COMMA });
    expect(answer).toMatchObject({
      result: { rows_in: 3, rows_out: 2, cells_trimmed: 1, empty_rows_removed: 1, cells_emptied: 0 },
      untrusted_content: 'name,city\nAda,Paris\nNA,Lyon'
    });
    expect((await call('clean_cells', { text: '\n\na,b\n\n1,2\n', ...COMMA })).result).toMatchObject({ rows_in: 4, rows_out: 1, empty_rows_removed: 3 });
    expect(await content('clean_cells', { text: "n\nélodie d'arc", ...COMMA, text_case: 'title' })).toBe("n\nÉlodie D'Arc");
    expect(await content('clean_cells', { text: 'n,m\nNA,n/a\n-,x', ...COMMA, normalize_nulls: true })).toBe('n,m\n,x');
    const family = '👩\u200D👩\u200D👧';
    expect(await content('clean_cells', { text: `n\n${family}`, ...COMMA })).toBe(`n\n${family}`);
    expect(await content('clean_cells', { text: 'n\na\u200Bb', ...COMMA, strip_zero_width: true })).toBe('n\nab');
    const raw = await call('clean_cells', {
      text: ' n ,m\n a  b ,\n,', ...COMMA, trim_cells: false, collapse_spaces: false, remove_empty_rows: false, quote_all: true, line_ending: 'crlf'
    });
    expect(raw.untrusted_content).toBe('"n","m"\r\n" a  b ",""\r\n"",""');
    expect(raw.assumptions).toEqual(['Cleaning done: none.', expect.stringContaining('even when trim_cells is false')]);
  });

  // csv-delimiter-converter, csv-to-tsv, tsv-to-csv
  it('changes the delimiter', async () => {
    expect(await call('change_delimiter', { text: 'name,note\nAda,"a;b"', ...COMMA, to_delimiter: 'semicolon' })).toMatchObject({
      result: { rows: 1, columns: 2, blank_rows_dropped: 0 },
      untrusted_content: 'name;note\nAda;"a;b"'
    });
    expect(await content('change_delimiter', { text: 'name,city\nAda,"Paris, FR"', ...COMMA, to_delimiter: 'tab' })).toBe('name\tcity\nAda\tParis, FR');
    expect(await content('change_delimiter', { text: 'name\tcity\nAda\tParis, FR', delimiter: 'tab', to_delimiter: 'comma', has_header: true })).toBe('name,city\nAda,"Paris, FR"');
    const windows = await call('change_delimiter', { text: 'a,b\r\n\r\né,"x\r\ny"\r\n', ...COMMA, to_delimiter: 'pipe', quote_all: true });
    expect(windows).toMatchObject({ result: { rows: 1, blank_rows_dropped: 1 }, untrusted_content: '"a"|"b"\n"é"|"x\r\ny"' });
    expect(windows.assumptions).toEqual([expect.stringContaining('are LF'), expect.stringContaining('65001')]);
    // Without a header nothing is renamed.
    expect(await content('change_delimiter', { text: '1,1\n,2', delimiter: 'comma', has_header: false, to_delimiter: 'semicolon' })).toBe('1;1\n;2');
    expect(await message('change_delimiter', { text: 'a,b', ...COMMA, to_delimiter: 'auto' })).toContain('to_delimiter must be one of');
    expect(await message('change_delimiter', { text: 'a,b', delimiter: ';', has_header: true, to_delimiter: 'tab' })).toContain('semicolon');
  });

  // csv-duplicates
  it('handles duplicates', async () => {
    const text = 'id,name\n1,Ada\n2,Bob\n1,Ada';
    expect(await call('handle_duplicates', { text, ...COMMA, mode: 'remove' })).toMatchObject({
      result: { rows_in: 3, rows_out: 2, rows_removed: 1, groups_of_duplicates: 1, rows_that_have_a_copy: 2, extra_copies: 1 },
      untrusted_content: 'id,name\n1,Ada\n2,Bob'
    });
    expect(await content('handle_duplicates', { text, ...COMMA, mode: 'only_duplicates' })).toBe('id,name\n1,Ada\n1,Ada');
    expect(await content('handle_duplicates', { text, ...COMMA, mode: 'mark' })).toBe('id,name,_is_duplicate,_occurrences\n1,Ada,false,2\n2,Bob,false,1\n1,Ada,true,2');
    expect(await content('handle_duplicates', { text: '1,x\n2,y\n1,z', delimiter: 'comma', has_header: false, mode: 'remove', columns: ['col_1'], keep: 'last' })).toBe('2,y\n1,z');
    expect(await content('handle_duplicates', { text: '1\n1', delimiter: 'comma', has_header: false, mode: 'remove' })).toBe('1');
    const folded = await call('handle_duplicates', { text: 'n\nAda\nADA', ...COMMA, mode: 'remove', case_sensitive: false });
    expect(folded).toMatchObject({ result: { rows_out: 1 }, assumptions: [expect.stringContaining('Capitals do not count'), expect.any(String)] });
    expect((await call('handle_duplicates', { text: 'n\nAda\nADA', ...COMMA, mode: 'remove' })).result).toMatchObject({ rows_out: 2 });
    expect((await call('handle_duplicates', { text: '_is_duplicate\n1', ...COMMA, mode: 'mark' })).assumptions).toContainEqual(expect.stringContaining('_is_duplicate_2'));
    expect(await message('handle_duplicates', { text, ...COMMA, mode: 'mark', keep: 'last' })).toBe('keep is only for the mode remove');
  });

  // csv-formatter
  it('formats the layout', async () => {
    const text = 'name,city\nAda,Paris';
    expect(await content('format_layout', { text, ...COMMA, mode: 'quote_all' })).toBe('"name","city"\n"Ada","Paris"');
    expect(await content('format_layout', { text: '"name","city"\n"Ada","a,b"', ...COMMA, mode: 'minimal', line_ending: 'crlf' })).toBe('name,city\r\nAda,"a,b"');
    const aligned = await call('format_layout', { text: 'n,city\nÉlodie,Paris', ...COMMA, mode: 'aligned_text', padding: 1 });
    expect(aligned.untrusted_content).toBe('n       | city\n--------+------\nÉlodie  | Paris');
    expect(aligned.assumptions).toEqual([expect.stringContaining('not a CSV')]);
    expect(await message('format_layout', { text: 'a,b\n"x\ny",1', ...COMMA, mode: 'aligned_text' })).toContain('line break');
    expect(await message('format_layout', { text, ...COMMA, mode: 'minimal', padding: 3 })).toContain('only for the mode aligned_text');
    expect(await message('format_layout', { text, ...COMMA, mode: 'aligned_text', padding: 9 })).toContain('padding');
    expect(await content('format_layout', { text: 'x,x\n,1', delimiter: 'comma', has_header: false, mode: 'minimal' })).toBe('x,x\n,1');
  });

  // csv-merge-columns
  it('merges columns', async () => {
    const base = { delimiter: 'comma', columns: ['first', 'last'], separator: ' ', new_column: 'full' };
    const text = 'first,last\nAda,Lovelace';
    expect(await call('merge_columns', { text, ...base })).toMatchObject({ result: { rows: 1, columns: 3 }, untrusted_content: 'first,last,full\nAda,Lovelace,Ada Lovelace' });
    expect(await content('merge_columns', { text, ...base, columns: ['last', 'first'], separator: ', ', drop_originals: true })).toBe('full\n"Lovelace, Ada"');
    expect(await content('merge_columns', { text: 'first,last\nAda,', ...base, separator: '-' })).toBe('first,last,full\nAda,,Ada');
    expect(await content('merge_columns', { text: 'first,last\nAda,', ...base, separator: '-', skip_empty: false })).toBe('first,last,full\nAda,,Ada-');
    expect(await message('merge_columns', { text, ...base, new_column: 'last' })).toContain('already a column');
    expect(await message('merge_columns', { text, ...base, new_column: ' full' })).toContain('spaces around it');
    expect(await message('merge_columns', { text, ...base, columns: ['first', 'first'] })).toContain('more than once');
    expect(await message('merge_columns', { text, ...base, columns: ['first'] })).toContain('columns');
  });

  // csv-missing
  it('fills or drops missing cells', async () => {
    const text = 'name,score\nAda,10\nBob,\nCy,20';
    const run = (args: object, source = text) => call('fill_or_drop_missing', { text: source, delimiter: 'comma', ...args });
    expect(await run({ strategy: 'fill_mean', columns: ['score'], decimal_separator: 'point' })).toMatchObject({
      result: { missing_cells_before: 1, missing_cells_after: 0, cells_filled: 1, rows_dropped: 0 },
      untrusted_content: 'name,score\nAda,10\nBob,15\nCy,20'
    });
    expect(await run({ strategy: 'drop_row' })).toMatchObject({ result: { rows_dropped: 1, cells_filled: 0 }, untrusted_content: 'name,score\nAda,10\nCy,20' });
    expect((await run({ strategy: 'fill_value', fill_value: 'n.c.' })).untrusted_content).toContain('Bob,n.c.');
    expect((await run({ strategy: 'fill_from_previous' })).untrusted_content).toContain('Bob,10');
    expect((await run({ strategy: 'fill_from_next' })).untrusted_content).toContain('Bob,20');
    expect(await run({ strategy: 'fill_mode' })).toMatchObject({ untrusted_content: expect.stringContaining('Bob,10'), warnings: [expect.stringContaining('equally common')] });
    // 1,5 2,5 2,7: the mean is 2,2333... and the median 2,5, written with the comma of the file.
    const french = 'v;w\n1,5;a\n;b\n2,5;c\n2,7;d';
    const semicolon = { delimiter: 'semicolon', columns: ['v'], decimal_separator: 'comma' };
    expect((await run({ ...semicolon, strategy: 'fill_mean', decimals: 2 }, french)).untrusted_content).toContain('\n2,23;b');
    expect((await run({ ...semicolon, strategy: 'fill_mean' }, french)).untrusted_content).toMatch(/\n2,23333333333\d*;b/);
    expect((await run({ ...semicolon, strategy: 'fill_median' }, french)).untrusted_content).toContain('\n2,5;b');
    // NA stays unless it is named, and empty cells stay missing then.
    const withNa = 'a,b\nNA,1\n,2';
    expect((await run({ strategy: 'drop_row' }, withNa)).untrusted_content).toBe('a,b\nNA,1');
    expect((await run({ strategy: 'fill_value', fill_value: '0', missing_markers: ['NA'] }, withNa)).untrusted_content).toBe('a,b\n0,1\n0,2');
    // Nothing above the first cell.
    expect(await run({ strategy: 'fill_from_previous' }, 'a,b\n,1')).toMatchObject({ result: { missing_cells_after: 1 }, warnings: [expect.stringContaining('still missing')] });
  });
  it('refuses to fill with wrong or useless fields', async () => {
    const run = (args: object) => message('fill_or_drop_missing', { text: 'name,score\nAda,10\n,\nCy,x', delimiter: 'comma', ...args });
    expect(await run({ strategy: 'fill_value' })).toContain('needs the field fill_value');
    expect(await run({ strategy: 'drop_row', fill_value: '0' })).toContain('only for the strategy fill_value');
    expect(await run({ strategy: 'fill_mean' })).toContain('needs decimal_separator');
    expect(await run({ strategy: 'fill_mode', decimals: 2 })).toContain('only for');
    expect(await run({ strategy: 'fill_mean', decimal_separator: 'point', columns: ['score'] })).toContain('"x" in column "score" is not a number');
  });

  // csv-sort-filter
  const table = 'name,score\nAda,10\nBob,9\nCy,30';
  const sortFilter = (args: object, text = table) => call('sort_filter', { text, delimiter: 'comma', ...args });
  const sort = (column: string, type: string, direction = 'asc') => ({ sort_column: column, sort_direction: direction, sort_type: type });
  it('filters and sorts', async () => {
    const both = { filter_column: 'score', filter_operator: 'gte', filter_value: '10', ...sort('score', 'number', 'desc'), decimal_separator: 'point' };
    expect(await sortFilter(both)).toMatchObject({ result: { rows_in: 3, rows_out: 2, cells_that_are_not_numbers: 0 }, untrusted_content: 'name,score\nCy,30\nAda,10' });
    const keep = async (filter_operator: string, filter_value?: string, more = {}) => {
      const answer = await sortFilter({ filter_column: 'n', filter_operator, filter_value, ...more }, 'n,x\nAda,1\nadam,2\nBob,3\n,4');
      return (answer.untrusted_content as string).split('\n').slice(1).map((row) => row.split(',')[1]).join('');
    };
    expect(await keep('contains', 'ada')).toBe('12');
    expect(await keep('not_contains', 'ada')).toBe('34');
    expect(await keep('equals', 'ADA')).toBe('1');
    expect(await keep('equals', 'ADA', { case_sensitive: true })).toBe('');
    expect(await keep('not_equals', 'ada')).toBe('234');
    expect(await keep('starts_with', 'AD')).toBe('12');
    expect(await keep('ends_with', 'b')).toBe('3');
    expect(await keep('is_empty')).toBe('4');
    expect(await keep('not_empty')).toBe('123');
    expect(await keep('regex', '^a.+m$')).toBe('2');
    const numeric = async (filter_operator: string) =>
      (await sortFilter({ filter_column: 'score', filter_operator, filter_value: '10.0', decimal_separator: 'point' })).result;
    expect(await numeric('gt')).toMatchObject({ rows_out: 1 });
    expect(await numeric('lt')).toMatchObject({ rows_out: 1 });
    expect(await numeric('lte')).toMatchObject({ rows_out: 2 });
  });
  it('compares decimals, and reports cells that are not numbers', async () => {
    const french = 'v;n\n1,5;a\n10,25;b\nx;c\n;d\n9;e';
    const answer = await sortFilter({ delimiter: 'semicolon', filter_column: 'v', filter_operator: 'gt', filter_value: '1,5', decimal_separator: 'comma' }, french);
    expect(answer).toMatchObject({
      result: { rows_in: 5, rows_out: 2, cells_that_are_not_numbers: 1 },
      untrusted_content: 'v;n\n10,25;b\n9;e',
      warnings: [expect.stringContaining('"x"')]
    });
    expect((await sortFilter({ delimiter: 'semicolon', ...sort('v', 'number'), decimal_separator: 'comma' }, french)).error?.message).toContain('"x" in record 4 is not a number');
  });
  it('sorts text and dates in one fixed way', async () => {
    const words = await sortFilter(sort('n', 'text'), 'n\nitem 10\nÉtage\nitem 2\nzoo\neau');
    expect(words.untrusted_content).toBe('n\neau\nÉtage\nitem 2\nitem 10\nzoo');
    expect(words.assumptions).toContainEqual(expect.stringContaining('item 2 comes before item 10'));
    const dates = await sortFilter(sort('d', 'date', 'desc'), 'd,n\n2025-01-31,a\n,b\n2025-02-01,c');
    expect(dates).toMatchObject({ untrusted_content: 'd,n\n2025-02-01,c\n2025-01-31,a\n,b', warnings: [expect.stringContaining('lowest')] });
    expect((await sortFilter(sort('d', 'date'), 'd\n31/01/2025')).error?.message).toContain('ISO date');
    expect((await sortFilter(sort('d', 'date'), 'd\n2025-01-31\n2025-01-31T10:00')).error?.message).toContain('mixes');
  });
  it('refuses half a filter, half a sort and fields without effect', async () => {
    const error = async (args: object) => (await sortFilter(args)).error?.message;
    expect(await error({})).toContain('Give a filter');
    expect(await error({ filter_value: '1' })).toContain('A filter needs');
    expect(await error({ filter_column: 'name' })).toContain('A filter needs');
    expect(await error({ filter_column: 'name', filter_operator: 'equals' })).toContain('needs filter_value');
    expect(await error({ filter_column: 'name', filter_operator: 'contains', filter_value: '' })).toContain('filter_value is empty');
    expect(await error({ filter_column: 'name', filter_operator: 'is_empty', filter_value: 'x' })).toContain('filter_value is only for');
    expect(await error({ sort_column: 'name', sort_direction: 'asc' })).toContain('A sort needs');
    expect(await error({ ...sort('name', 'text'), case_sensitive: true })).toContain('case_sensitive is only for');
    expect(await error({ ...sort('name', 'text'), decimal_separator: 'point' })).toContain('decimal_separator is only for');
    expect(await error(sort('score', 'number'))).toContain('needs decimal_separator');
    expect(await error({ filter_column: 'score', filter_operator: 'gt', filter_value: 'ten', decimal_separator: 'point' })).toContain('"ten" is not a number');
    expect(await error({ filter_column: 'name', filter_operator: 'regex', filter_value: '(' })).toContain('pattern is not valid');
    expect(await error({ filter_column: 'name', filter_operator: 'regex', filter_value: 'a'.repeat(201) })).toContain('limit is 200');
  });
  it('stops a pattern that never ends', async () => {
    const text = `n\n${'a'.repeat(40)}!`;
    expect((await sortFilter({ filter_column: 'n', filter_operator: 'regex', filter_value: '^(a+)+$' }, text)).error?.message).toContain('took too long');
    expect(await message('split_column', { text, delimiter: 'comma', column: 'n', split_by: '(?:a+)+$', use_regex: true })).toContain('took too long');
  });

  // csv-split-column
  it('splits a column', async () => {
    const run = (args: object, text = 'name\nAda Lovelace') => call('split_column', { text, delimiter: 'comma', column: 'name', split_by: ' ', ...args });
    expect((await run({ new_columns: ['first', 'last'], drop_original: true })).untrusted_content).toBe('first,last\nAda,Lovelace');
    expect((await run({}, 'name,x\nA B C,1')).untrusted_content).toBe('name,name_1,name_2,x\nA B C,A,B C,1');
    expect((await run({ new_columns: ['a', 'b', 'c'], split_by: '-' }, 'name\n1-2-3-4')).untrusted_content).toBe('name,a,b,c\n1-2-3-4,1,2,3-4');
    expect((await run({ split_by: '[,;]', use_regex: true, max_parts: 2, trim_parts: false, drop_original: true }, 'name\n"a, b;c"')).untrusted_content).toBe('name_1,name_2\na," b;c"');
    expect((await run({ split_by: '.' }, 'name\na.b')).untrusted_content).toBe('name,name_1,name_2\na.b,a,b');
    expect((await run({})).assumptions).toContainEqual(expect.stringContaining('at most 2 parts'));
    expect((await run({ split_by: '' })).error?.message).toContain('split_by');
    expect((await run({ max_parts: 13 })).error?.message).toContain('max_parts');
    expect((await run({ max_parts: 3, new_columns: ['a', 'b'] })).error?.message).toContain('must be equal');
    expect((await run({ new_columns: ['name', 'b'] })).error?.message).toContain('would occur twice');
    expect((await run({ split_by: '( )', use_regex: true })).error?.message).toContain('capture group');
    expect((await run({ split_by: '[', use_regex: true })).error?.message).toContain('pattern is not valid');
  });

  // csv-to-json
  it('converts to JSON', async () => {
    const run = (args: object, text = 'id,zip\n1,02134') => call('csv_to_json', { text, ...COMMA, ...args });
    expect(await run({ indent: 'none' })).toMatchObject({ result: { rows: 1 }, untrusted_content: '[{"id":"1","zip":"02134"}]', assumptions: [expect.stringContaining('stay text')] });
    expect((await run({ indent: 'tab' })).untrusted_content).toBe('[\n\t{\n\t\t"id": "1",\n\t\t"zip": "02134"\n\t}\n]');
    const typed = 'n,z,big,d,t,e\n1.50,02134,9007199254740993,"1,5",true,';
    expect((await run({ indent: 'none', parse_types: true }, typed)).untrusted_content).toBe('[{"n":1.50,"z":"02134","big":"9007199254740993","d":"1,5","t":true,"e":""}]');
    expect((await run({ indent: 'none', layout: 'rows' })).untrusted_content).toBe('[["id","zip"],["1","02134"]]');
    expect((await run({ layout: 'ndjson' }, 'a\n1\n2')).untrusted_content).toBe('{"a":"1"}\n{"a":"2"}');
    // The order of number-like keys is kept.
    expect((await run({ indent: 'none', layout: 'keyed_object', key_column: 'id' }, 'id,2,1\n9,a,b\n3,c,d')).untrusted_content).toBe(
      '{"9":{"id":"9","2":"a","1":"b"},"3":{"id":"3","2":"c","1":"d"}}'
    );
    expect((await run({ indent: 'none', has_header: false }, '1,2')).untrusted_content).toBe('[{"col_1":"1","col_2":"2"}]');
    expect((await run({ layout: 'keyed_object', key_column: 'id' }, 'id\n1\n1')).error?.message).toContain('occurs again in record 3');
    expect((await run({ layout: 'keyed_object' })).error?.message).toContain('needs key_column');
    expect((await run({ key_column: 'id' })).error?.message).toContain('only for the layout keyed_object');
    expect((await run({ layout: 'ndjson', indent: '2' })).error?.message).toContain('indent is only for');
  });

  // json-to-csv
  it('converts from JSON', async () => {
    const run = (text: string, args: object = {}) => call('json_to_csv', { text, to_delimiter: 'semicolon', ...args });
    const nested = '[{"id":1,"tags":["a","b"],"user":{"name":"Ada"}}]';
    expect(await run(nested)).toMatchObject({ result: { rows: 1, columns: 3 }, untrusted_content: 'id;tags;user.name\n1;"a; b";Ada' });
    expect((await run(nested, { array_mode: 'json', key_separator: '_' })).untrusted_content).toBe('id;tags;user_name\n1;"[""a"",""b""]";Ada');
    expect((await run(nested, { include_header: false })).untrusted_content).toBe('1;"a; b";Ada');
    expect((await run(nested, { flatten_nested: false })).untrusted_content).toBe('id;tags;user\n1;"[""a"",""b""]";"{""name"":""Ada""}"');
    expect(await run('[{"n":12345678901234567890,"d":1.50}]')).toMatchObject({ untrusted_content: 'n;d\n12345678901234567890;1.50', assumptions: [expect.stringContaining('Nested fields'), expect.stringContaining('keep their point')] });
    expect((await run('[{"a":null},{"b":"=1+1"}]')).warnings).toEqual([expect.stringContaining('empty cell'), expect.stringContaining('formula')]);
    expect((await run('{"total":2,"rows":[{"a":1}]}')).warnings?.join()).toContain('"total" next to the list');
    expect((await run('[{"a.b":1,"a":{"b":2}}]')).error?.message).toContain('Two different fields');
    expect((await run('[{"a":1,"a":2}]')).error?.message).toContain('Duplicate key');
    expect((await run('[{"a":1]')).error?.message).toContain('line 1, column 8');
    expect((await run('[]')).error?.message).toContain('list is empty');
    expect((await run(nested, { flatten_nested: false, array_mode: 'join' })).error?.message).toContain('array_mode is only for');
  });

  it('reads Windows-1252 only when told, and writes a new file', async () => {
    const cwd = tempFolder();
    const [path, output_path, report] = ['clients.csv', 'clients.tsv', 'report.json'].map((name) => join(cwd, name));
    writeFileSync(path, Buffer.from('prénom;ville\r\nÉlodie;Orléans\r\n', 'latin1'));
    const args = { path, delimiter: 'auto', to_delimiter: 'tab', has_header: true };
    expect((await call('change_delimiter', args, { cwd })).error?.fix).toContain('windows-1252');
    const answer = await call('change_delimiter', { ...args, encoding: 'windows-1252', output_path }, { cwd, approved: true });
    expect(answer).toMatchObject({ result: { rows: 1, columns: 2 }, outputs: [output_path] });
    expect(answer).not.toHaveProperty('untrusted_content');
    expect(readFileSync(output_path, 'utf8')).toBe('prénom\tville\nÉlodie\tOrléans');
    const analysis = { path: output_path, delimiter: 'tab', has_header: true, decimal_separator: 'comma', output_path: report };
    expect((await call('analyze_columns', analysis, { cwd, approved: true })).result).toMatchObject({ rows: 1 });
    expect(JSON.parse(readFileSync(report, 'utf8')).columns).toHaveLength(2);
  });
  it('offers a file when the result is too long', async () => {
    const answer = await call('change_delimiter', { text: `a,b\n${'xxxx,yyyy\n'.repeat(3000)}`, ...COMMA, to_delimiter: 'tab' });
    expect(answer.error).toMatchObject({ code: 'TOO_LARGE', fix: expect.stringContaining('output_path') });
  });
});

describe('csv, found in review', () => {
  const FRENCH = 'client;date;montant\r\nZoé;03/02/2025;1 200,50\r\nÉric;15/01/2025;99,9\r\n';
  const sort = (column: string, type: string, more = {}) => call('sort_filter', { text: FRENCH, delimiter: 'semicolon', sort_column: column, sort_direction: 'asc', sort_type: type, ...more });

  it('does not claim that a delimiter was found when there is none', async () => {
    const { assumptions } = await call('change_delimiter', { text: 'nom prénom\nAda Lovelace', delimiter: 'auto', to_delimiter: 'comma', has_header: true });
    expect(assumptions!.join()).not.toContain('was found automatically');
    expect(assumptions!.join()).toContain('auto does not look for a colon or a space');
  });
  it('says what to give for French dates and amounts', async () => {
    expect((await sort('date', 'date')).error).toMatchObject({ message: expect.stringContaining('"03/02/2025" in record 2'), fix: expect.stringContaining('split_column') });
    const number = expect.stringContaining('1200,50');
    expect((await sort('montant', 'number', { decimal_separator: 'comma' })).error?.fix).toEqual(number);
    expect((await call('fill_or_drop_missing', { text: 'a;b\n1 200,5;1\n;2', delimiter: 'semicolon', strategy: 'fill_mean', columns: ['a'], decimal_separator: 'comma' })).error?.fix).toEqual(number);
    expect((await call('sort_filter', { text: FRENCH, delimiter: 'semicolon', filter_column: 'montant', filter_operator: 'gt', filter_value: '50.5', decimal_separator: 'comma' })).error?.fix).toEqual(number);
  });
  it('gives a way to sort French dates that works', async () => {
    const parts = await content('split_column', { text: FRENCH, delimiter: 'semicolon', column: 'date', split_by: '/', new_columns: ['j', 'm', 'a'], drop_original: true });
    const iso = await content('merge_columns', { text: parts, delimiter: 'semicolon', columns: ['a', 'm', 'j'], separator: '-', new_column: 'iso', drop_originals: true });
    expect(await content('sort_filter', { text: iso, delimiter: 'semicolon', sort_column: 'iso', sort_direction: 'asc', sort_type: 'date' })).toBe(
      'client;montant;iso\nÉric;99,9;2025-01-15\nZoé;1 200,50;2025-02-03'
    );
  });
  it('says that a text sort is not the order of dates, decimals or negative numbers', async () => {
    expect((await sort('date', 'text')).assumptions!.join()).toMatch(/not the order of .*31\/01\/2025.*decimal.*negative/);
  });
  it('warns when a column was not split at all', async () => {
    const split = (split_by: string) => call('split_column', { text: 'nom;n\nJean Dupont;1\nLuc;2', delimiter: 'semicolon', column: 'nom', split_by });
    expect((await split(',')).warnings!.join()).toContain('No cell has a second part');
    expect(await split(' ')).not.toHaveProperty('warnings');
  });
  it('says which spaces are collapsed', async () => {
    const { untrusted_content, assumptions } = await call('clean_cells', { text: 'a;b\n1\u00a0\u00a0200;x  y', delimiter: 'semicolon', has_header: true });
    expect(untrusted_content).toBe('a;b\n1\u00a0\u00a0200;x y');
    expect(assumptions!.join()).toContain('non-breaking spaces inside a cell stay');
  });
  it('states how nested JSON becomes columns', async () => {
    const text = '[{"u":{"n":1},"t":[1,2]}]';
    expect((await call('json_to_csv', { text, to_delimiter: 'semicolon' })).assumptions!.join()).toMatch(/such as user\.name.*"; "/);
    expect((await call('json_to_csv', { text, to_delimiter: 'semicolon', key_separator: '_', array_mode: 'json' })).assumptions!.join()).toMatch(/such as user_name.*JSON text/);
  });
  it('shortens what messages quote, so that a long cell or many columns do not stop the call', async () => {
    const output_path = join(tempFolder(), 'out.csv');
    const filter = { delimiter: 'semicolon', filter_column: 'a', filter_operator: 'gt', filter_value: '1', decimal_separator: 'comma' };
    const long = `a;b\n${'x'.repeat(21_000)};1\n5;2`;
    const answer = await call('sort_filter', { text: long, ...filter });
    expect(answer).toMatchObject({ untrusted_content: 'a;b\n5;2', warnings: [expect.stringContaining('(shortened)')] });
    expect(answer.warnings![0].length).toBeLessThan(700);
    const failed = await call('sort_filter', { text: long, delimiter: 'semicolon', sort_column: 'a', sort_direction: 'asc', sort_type: 'number', decimal_separator: 'comma' });
    expect(failed.error!.message.length).toBeLessThan(700);
    const header = Array.from({ length: 700 }, (_, i) => ` colonne ${i} `).join(';');
    const wide = { text: `${header}\n1`, delimiter: 'semicolon', has_header: true, to_delimiter: 'tab', output_path };
    expect((await call('change_delimiter', wide, { approved: true })).outputs).toEqual([output_path]);
  });
});

describe('csv, a quote inside a cell', () => {
  it('warns in every operation that reads a table, and keeps the cell as written', async () => {
    const answer = await call('change_delimiter', { text: 'a,b\n1,x"y', delimiter: 'comma', to_delimiter: 'semicolon', has_header: true });
    expect(answer.untrusted_content).toBe('a;b\n1;"x""y"');
    expect(answer.warnings).toEqual([expect.stringMatching(/quote inside a cell.*Records: 2\./)]);
    expect((await call('validate_csv', { text: 'a,b\n1,x"y', delimiter: 'comma', has_header: true })).warnings).toEqual([expect.stringContaining('Records: 2.')]);
  });
});

describe('json_to_csv reads the document once', () => {
  it('scans the text one time, in the tool and in the engine together', async () => {
    const text = '[{"a":"x","b":"y"},{"a":"z","b":"w"}]';
    const parse = vi.spyOn(JSON, 'parse');
    try {
      const answer = await call('json_to_csv', { text, to_delimiter: 'comma' });
      expect(answer.untrusted_content).toBe('a,b\nx,y\nz,w');
      expect(parse.mock.calls.filter(([argument]) => argument === text)).toHaveLength(1);
    } finally {
      parse.mockRestore();
    }
  });
  it('still gives the position of an error and stops on duplicate keys', async () => {
    expect((await call('json_to_csv', { text: '[{"a":1,}]', to_delimiter: 'comma' })).error?.message).toMatch(/line 1, column 9/);
    expect((await call('json_to_csv', { text: '[{"a":1,"a":2}]', to_delimiter: 'comma' })).error?.message).toContain('Duplicate key');
  });
});

describe('transform_csv', () => {
  const table = 'name,city,score\n  Ada  ,Paris,10\nBob,Lyon,\n  Ada  ,Paris,10\nCy,Nice,30\n';
  const steps = [
    { operation: 'clean_cells' },
    { operation: 'handle_duplicates', args: { mode: 'remove' } },
    { operation: 'fill_or_drop_missing', args: { strategy: 'fill_value', fill_value: '0', columns: ['score'] } },
    { operation: 'sort_filter', args: { sort_column: 'score', sort_direction: 'desc', sort_type: 'number', decimal_separator: 'point' } },
    { operation: 'merge_columns', args: { columns: ['name', 'city'], separator: ' - ', new_column: 'who', drop_originals: true } },
    { operation: 'change_delimiter', args: { to_delimiter: 'semicolon' } },
    { operation: 'format_layout', args: { mode: 'quote_all' } }
  ];

  it('gives what the same operations give one after the other, and counts after each step', async () => {
    let expected = table;
    let delimiter = 'comma';
    const one = async (name: string, args: object) => {
      expected = (await call(name, { text: expected, delimiter, ...args })).untrusted_content as string;
    };
    await one('clean_cells', { has_header: true });
    await one('handle_duplicates', { has_header: true, mode: 'remove' });
    await one('fill_or_drop_missing', { strategy: 'fill_value', fill_value: '0', columns: ['score'] });
    await one('sort_filter', { sort_column: 'score', sort_direction: 'desc', sort_type: 'number', decimal_separator: 'point' });
    await one('merge_columns', { columns: ['name', 'city'], separator: ' - ', new_column: 'who', drop_originals: true });
    await one('change_delimiter', { has_header: true, to_delimiter: 'semicolon' });
    delimiter = 'semicolon';
    await one('format_layout', { has_header: true, mode: 'quote_all' });
    expect(expected).toBe('"score";"who"\n"30";"Cy - Nice"\n"10";"Ada - Paris"\n"0";"Bob - Lyon"');

    const answer = await call('transform_csv', { text: table, delimiter: 'comma', steps });
    expect(answer.untrusted_content).toBe(expected);
    expect(answer.result).toEqual({
      rows: 3,
      columns: 2,
      steps: [
        { step: 1, operation: 'clean_cells', rows: 4, columns: 3 },
        { step: 2, operation: 'handle_duplicates', rows: 3, columns: 3 },
        { step: 3, operation: 'fill_or_drop_missing', rows: 3, columns: 3 },
        { step: 4, operation: 'sort_filter', rows: 3, columns: 3 },
        { step: 5, operation: 'merge_columns', rows: 3, columns: 2 },
        { step: 6, operation: 'change_delimiter', rows: 3, columns: 2 },
        { step: 7, operation: 'format_layout', rows: 3, columns: 2 }
      ]
    });
  });

  it('reads the table once and writes the result once, to a file', async () => {
    const cwd = tempFolder();
    const [input, output] = ['in.csv', 'out.csv'].map((name) => join(cwd, name));
    writeFileSync(input, table);
    const answer = await call('transform_csv', { path: input, delimiter: 'comma', steps: steps.slice(0, 2), output_path: output }, { cwd, approved: true });
    expect(answer).toMatchObject({ outputs: [output], result: { rows: 3, columns: 3 } });
    expect(answer).not.toHaveProperty('untrusted_content');
    expect(readFileSync(output, 'utf8')).toBe('name,city,score\nAda,Paris,10\nBob,Lyon,\nCy,Nice,30');
  });

  it('finds the delimiter once, and a step after change_delimiter works on the new one', async () => {
    const answer = await call('transform_csv', {
      text: 'a;b\n2;x\n1;y',
      delimiter: 'auto',
      steps: [{ operation: 'change_delimiter', args: { to_delimiter: 'tab' } }, { operation: 'sort_filter', args: { sort_column: 'a', sort_direction: 'asc', sort_type: 'number', decimal_separator: 'point' } }]
    });
    expect(answer.untrusted_content).toBe('a\tb\n1\ty\n2\tx');
    expect(answer.assumptions).toContain('The delimiter was found automatically: semicolon.');
    expect(answer.assumptions!.filter((note) => note.includes('found automatically'))).toHaveLength(1);
  });

  it('names the step of an error, with the help that the operation gives', async () => {
    const wrongColumn = await call('transform_csv', { text: table, delimiter: 'comma', steps: [{ operation: 'clean_cells' }, { operation: 'sort_filter', args: { sort_column: 'zzz', sort_direction: 'asc', sort_type: 'text' } }] });
    expect(wrongColumn.error).toMatchObject({ code: 'INVALID_INPUT', message: 'Step 2 (sort_filter): There is no column "zzz"', fix: expect.stringContaining('"name"') });
    const unknown = await call('transform_csv', { text: table, delimiter: 'comma', steps: [{ operation: 'clean_cells', args: { nope: 1 } }] });
    expect(unknown.error?.message).toBe('Step 1 (clean_cells): unknown field "nope"');
    const missing = await call('transform_csv', { text: table, delimiter: 'comma', steps: [{ operation: 'merge_columns', args: { columns: ['name', 'city'] } }] });
    expect(missing.error?.message).toBe('Step 1 (merge_columns): missing field "separator"');
    const wrongType = await call('transform_csv', { text: table, delimiter: 'comma', steps: [{ operation: 'handle_duplicates', args: { mode: 'keep' } }] });
    expect(wrongType.error?.message).toMatch(/^Step 1 \(handle_duplicates\): mode must be one of remove, only_duplicates, mark/);
    const combined = await call('transform_csv', { text: table, delimiter: 'comma', steps: [{ operation: 'fill_or_drop_missing', args: { strategy: 'fill_mean', decimal_separator: 'point' } }, { operation: 'sort_filter', args: { sort_column: 'name', sort_direction: 'asc', sort_type: 'number', decimal_separator: 'point' } }] });
    expect(combined.error?.message).toMatch(/^Step 2 \(sort_filter\): /);
  });

  it('refuses what a step may not do', async () => {
    const run = (stepList: object[], more: object = {}) => call('transform_csv', { text: table, delimiter: 'comma', steps: stepList, ...more });
    expect((await run([{ operation: 'clean_cells', args: { delimiter: 'comma' } }])).error?.message).toBe('Step 1 (clean_cells): delimiter is given once for the table, not in a step');
    expect((await run([{ operation: 'clean_cells', args: { has_header: true } }])).error?.message).toContain('has_header is given once');
    expect((await run([{ operation: 'format_layout', args: { mode: 'aligned_text' } }, { operation: 'clean_cells' }])).error?.message).toBe('Step 1 (format_layout): aligned_text gives text for reading, so it can only be the last step');
    expect((await run([{ operation: 'csv_to_json' }])).error?.message).toContain('operation');
    expect((await run([{ operation: 'sort_filter', args: { sort_column: 'name', sort_direction: 'asc', sort_type: 'text' } }], { has_header: false })).error?.message).toBe(
      'Step 1 (sort_filter): this step reads the first record as the column names, but has_header is false'
    );
    expect((await run([])).error?.message).toContain('steps');
    expect((await run(Array.from({ length: 21 }, () => ({ operation: 'clean_cells' })))).error?.message).toContain('steps');
    expect((await call('transform_csv', { text: ' ', delimiter: 'comma', steps: [{ operation: 'clean_cells' }] })).error?.message).toContain('empty');
    expect((await call('transform_csv', { text: table, delimiter: 'comma' })).error?.message).toContain('steps');
  });

  it('ends with aligned text for reading', async () => {
    const answer = await call('transform_csv', { text: 'a,b\n1,22', delimiter: 'comma', steps: [{ operation: 'clean_cells' }, { operation: 'format_layout', args: { mode: 'aligned_text' } }] });
    expect(answer.untrusted_content).toBe('a   | b\n----+---\n1   | 22');
    expect(answer.result).toMatchObject({ rows: 1, columns: 2 });
    expect(answer.assumptions).toContainEqual(expect.stringContaining('not a CSV file'));
  });

  it('puts the label of the step before its warnings, and does not repeat a warning', async () => {
    const answer = await call('transform_csv', {
      text: 'a,b,b\n1,2\n=1+1,x,y',
      delimiter: 'comma',
      steps: [{ operation: 'clean_cells' }, { operation: 'clean_cells' }]
    });
    expect(answer.warnings!.every((warning) => warning.startsWith('Step 1 (clean_cells): '))).toBe(true);
    expect(answer.warnings!.join()).toContain('"b" became "b_2"');
  });

  it('says once that line breaks and accents depend on the file', async () => {
    const answer = await call('transform_csv', { text: 'a,b\r\né,1\r\n', delimiter: 'comma', steps: [{ operation: 'clean_cells' }, { operation: 'format_layout', args: { mode: 'minimal' } }] });
    expect(answer.assumptions!.filter((note) => note.startsWith('Line breaks'))).toHaveLength(1);
    expect(answer.assumptions!.filter((note) => note.startsWith('A file saved'))).toHaveLength(1);
  });
});
