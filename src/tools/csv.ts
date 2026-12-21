import { type Args, type Family, type Field, type Operation, type Outcome, ToolError } from '../lib/operation';
import { check, onlyFor } from '../lib/validate';
import { engineIndent, FROM_TEXT, indentField } from './json';

// Engines load only when an operation runs, so that the list stays fast.
const engine = () => import('../../vendor/jellykit/engines/csv-json-engine');
type Engine = Awaited<ReturnType<typeof engine>>;

const DELIMITERS: Record<string, string> = { comma: ',', semicolon: ';', tab: '\t', pipe: '|', colon: ':', space: ' ' };
const delimiter: Field = {
  type: 'string',
  enum: [...Object.keys(DELIMITERS), 'auto'],
  card: 'comma|semicolon|auto|..',
  description: 'What separates the cells in the input. auto finds it, and fails when several fit.'
};
const to_delimiter: Field = { type: 'string', enum: Object.keys(DELIMITERS), card: 'comma|semicolon|tab|..', description: 'French Excel expects semicolon.' };
const has_header: Field = { type: 'boolean', description: 'Whether the first record holds the column names. Without it the columns are called col_1, col_2...' };
const decimal_separator: Field = { type: 'string', enum: ['point', 'comma'], description: 'How decimal numbers are written in the cells.' };
const line_ending: Field = { type: 'string', enum: ['lf', 'crlf'], description: 'Default lf.' };
const flag: Field = { type: 'boolean' };
const columnName: Field = { type: 'string', minLength: 1 };

const newline = (ending?: string) => (ending === 'crlf' ? '\r\n' : '\n');
/** Removes the noise of binary fractions. */
const tidy = (value: number) => Number(value.toPrecision(15));

const MAX_MESSAGE_LENGTH = 600;
/** Messages quote cells and column names, which can be long. */
const shorten = (message: string) => (message.length > MAX_MESSAGE_LENGTH ? `${message.slice(0, MAX_MESSAGE_LENGTH)}... (shortened)` : message);

/** Keeps the messages short, also when the table goes to a file. */
function withShortMessages(operation: Operation): Operation {
  return {
    ...operation,
    async run(...input) {
      const outcome = await operation.run(...input);
      return { ...outcome, warnings: outcome.warnings?.map(shorten) };
    }
  };
}

/** What to give when the engine refuses a date or a number that is usual in France. */
function fixFor(message: string, args: Args): string | undefined {
  if (message.includes('is not an ISO date')) {
    return 'For dates like 31/01/2025: split_column by "/" into day, month and year, merge_columns year, month and day with "-", then sort on the new column. A text sort gives a wrong order.';
  }
  if (message.includes('is not a number')) {
    return `Numbers must look like 1200${args.decimal_separator === 'comma' ? ',' : '.'}50: no space between thousands, no currency or percent sign.`;
  }
}

/** Runs the engine with the delimiter that was given or found, and names the columns when one does not exist. */
async function onTable<T>(args: Args, text: string, named: string[], run: (csv: Engine, delimiter: string) => T): Promise<T & { assumptions: string[] }> {
  check(/[^\s\uFEFF]/.test(text), 'The text is empty, so there is no table');
  const csv = await engine();
  const hasHeader: boolean = args.has_header ?? true;
  const isAuto = args.delimiter === 'auto';
  const found = isAuto ? csv.parseCsvData(text, { delimiter: 'auto', hasHeader }) : undefined;
  const used = found?.delimiter ?? DELIMITERS[args.delimiter];
  const assumptions: string[] = [];
  if (found) {
    assumptions.push(
      found.colCount > 1
        ? `The delimiter was found automatically: ${Object.keys(DELIMITERS).find((name) => DELIMITERS[name] === used) ?? JSON.stringify(used)}.`
        : 'No comma, semicolon, tab or pipe separates cells here, so each record was read as one cell; auto does not look for a colon or a space.'
    );
  }
  if (args.has_header === undefined) assumptions.push('The first record was read as the column names.');
  try {
    return { ...run(csv, used), assumptions };
  } catch (error) {
    const { message } = error as Error;
    const fix = fixFor(message, args);
    if (fix) throw new ToolError('INVALID_INPUT', shorten(message), fix);
    if (!message.startsWith('Unknown column')) throw error;
    const { headers } = csv.parseCsvData(text, { delimiter: used, hasHeader });
    const missing = named.find((name) => !headers.includes(name));
    const known = headers.slice(0, 30).map((name) => JSON.stringify(name)).join(', ');
    throw new ToolError('INVALID_INPUT', `There is no column ${JSON.stringify(missing)}`, `Columns: ${known}${headers.length > 30 ? ` and ${headers.length - 30} more` : ''}.`);
  }
}

/** A CSV result, with what the reader has to know about the file. */
function csvOutcome(text: string, output: string, result: unknown, assumptions: string[], warnings: string[], ending?: string): Outcome {
  const notes = [...assumptions];
  if (text.includes('\r') && ending !== 'crlf') notes.push('Line breaks between records are LF in the result; the input had others.');
  if (/[^\x00-\x7f]/.test(output)) notes.push('A file saved with output_path is UTF-8 without BOM. In Excel, import it as "65001: Unicode (UTF-8)", or accents will be wrong.');
  return { result, content: output, assumptions: notes, warnings };
}

/** The engine would remove these spaces without saying so. */
function checkNewNames(names: string[]): void {
  const bad = names.find((name) => name.trim() !== name);
  check(bad === undefined, `The new column name ${JSON.stringify(bad)} has spaces around it`);
}

const STRATEGIES = {
  drop_row: 'drop-row',
  fill_value: 'fill-value',
  fill_mean: 'fill-mean',
  fill_median: 'fill-median',
  fill_mode: 'fill-mode',
  fill_from_previous: 'ffill',
  fill_from_next: 'bfill'
} as const;
const LAYOUTS = { array_of_objects: 'array-of-objects', rows: '2d-array', keyed_object: 'keyed-object', ndjson: 'ndjson' } as const;
const TEXT_OPERATORS = ['contains', 'not_contains', 'equals', 'not_equals', 'starts_with', 'ends_with', 'regex'];
const NUMBER_OPERATORS = ['gt', 'gte', 'lt', 'lte'];
const EMPTY_OPERATORS = ['is_empty', 'not_empty'];

/** The steps of transform_csv, which are operations of this family that give a table. */
const STEPS = ['clean_cells', 'handle_duplicates', 'fill_or_drop_missing', 'sort_filter', 'merge_columns', 'split_column', 'change_delimiter', 'format_layout'];
const MAX_STEPS = 20;
const SAME_FOR_THE_TABLE = ['delimiter', 'has_header'];
/** These notes are about the whole file, so they are written once, at the end. */
const FILE_NOTES = ['Line breaks between records are LF', 'A file saved with output_path is UTF-8'];

function isOfType(value: unknown, type: string): boolean {
  if (type === 'array') return Array.isArray(value);
  if (type === 'object') return typeof value === 'object' && value !== null && !Array.isArray(value);
  if (type === 'integer') return Number.isInteger(value);
  if (type === 'number') return typeof value === 'number' && Number.isFinite(value);
  return typeof value === type;
}

/** The first thing wrong with a value, for the keywords that the fields of this family use. */
function problemWith(value: unknown, field: Field, where: string): string | undefined {
  const types = field.type === undefined ? [] : Array.isArray(field.type) ? field.type : [field.type];
  if (types.length > 0 && !types.some((type) => isOfType(value, type))) return `${where} must be ${types.join(' or ')}`;
  if (field.enum && !field.enum.includes(value as string)) return `${where} must be one of ${field.enum.join(', ')}`;
  if (typeof value === 'string' && field.minLength !== undefined && value.length < field.minLength) return `${where} must have at least ${field.minLength} character(s)`;
  if (typeof value === 'number') {
    if (field.minimum !== undefined && value < field.minimum) return `${where} must be at least ${field.minimum}`;
    if (field.maximum !== undefined && value > field.maximum) return `${where} must be at most ${field.maximum}`;
  }
  if (Array.isArray(value)) {
    if (field.minItems !== undefined && value.length < field.minItems) return `${where} must have at least ${field.minItems} item(s)`;
    if (field.maxItems !== undefined && value.length > field.maxItems) return `${where} must have at most ${field.maxItems} item(s)`;
    if (field.items) {
      for (const [index, item] of value.entries()) {
        const problem = problemWith(item, field.items, `${where}[${index}]`);
        if (problem) return problem;
      }
    }
  }
}

/** Checks the fields of one step as the program checks the fields of a call. */
function checkStepArgs(operation: Operation, args: Args): void {
  const unknown = Object.keys(args).find((name) => !Object.hasOwn(operation.fields, name));
  check(unknown === undefined, `unknown field "${unknown}"`, `Fields: ${Object.keys(operation.fields).filter((name) => !SAME_FOR_THE_TABLE.includes(name)).join(', ')}.`);
  const missing = operation.required.find((name) => args[name] === undefined);
  check(missing === undefined, `missing field "${missing}"`);
  for (const [name, value] of Object.entries(args)) {
    const problem = problemWith(value, operation.fields[name], name);
    check(problem === undefined, problem ?? '');
  }
}

const family: Family = {
  id: 'csv',
  title: 'CSV tables',
  operations: [
    {
      name: 'analyze_columns',
      title: 'Describe a CSV file: rows, column types, empty cells, minimum, maximum, mean and median',
      ...FROM_TEXT,
      fields: { delimiter, has_header, decimal_separator },
      required: ['delimiter', 'has_header', 'decimal_separator'],
      example: { text: 'name,score\nAda,1\nBob,2\nCy,3\nDi,4', delimiter: 'comma', has_header: true, decimal_separator: 'point' },
      async run(args, _context, text) {
        const report = await onTable(args, text, [], (csv, delimiter) =>
          csv.analyzeCsv(text, { delimiter, hasHeader: args.has_header, decimalSeparator: args.decimal_separator })
        );
        const columns = report.columns.map((column) => {
          const isText = column.inferredType === 'string';
          const common = column.topValues.filter(({ count }) => count > 1);
          return {
            name: column.name,
            type: isText ? 'text' : column.inferredType,
            filled: column.nonNullCount,
            empty: column.nullCount,
            distinct: column.uniqueCount,
            ...(isText && { shortest: column.minLength, longest: column.maxLength }),
            ...(column.numericMin !== undefined && {
              minimum: column.numericMin,
              maximum: column.numericMax,
              mean: column.numericMean,
              median: column.numericMedian,
              sample_standard_deviation: column.numericStdDev === undefined ? undefined : tidy(column.numericStdDev)
            }),
            ...(common.length > 0 && { most_common: common })
          };
        });
        const assumptions = [...report.assumptions];
        if (columns.some((column) => 'minimum' in column)) assumptions.push('The standard deviation is that of a sample (n-1).');
        if (columns.some(({ type }) => type === 'text')) assumptions.push('Codes with a leading zero count as text, and so do dates that are not written like 2025-01-31.');
        return {
          result: {
            rows: report.rowCount,
            columns: report.colCount,
            // Rounded down, so that 100 always means that nothing is empty.
            complete_percent: report.totalCells ? Math.floor((report.nonNullCells * 10_000) / report.totalCells) / 100 : 100,
            empty_cells: report.nullCells,
            extra_copies_of_rows: report.duplicateRowCount,
            blank_rows_ignored: report.blankRowsIgnored
          },
          data: { columns },
          assumptions,
          warnings: report.warnings
        };
      }
    },
    {
      name: 'validate_csv',
      title: "Check a CSV file's structure: field counts, quotes, duplicate headers and empty cells",
      ...FROM_TEXT,
      fields: {
        delimiter,
        has_header,
        require_unique_headers: { ...flag, description: 'Default true.' },
        allow_empty_cells: { ...flag, description: 'Default true.' },
        min_columns: { type: 'integer', minimum: 1 },
        max_columns: { type: 'integer', minimum: 1 }
      },
      required: ['delimiter', 'has_header'],
      example: { text: 'a,b\n1,2\n3', delimiter: 'comma', has_header: true },
      async run(args, _context, text) {
        onlyFor(args, ['require_unique_headers'], args.has_header, 'a table with a header');
        const { valid, errors, warnings, summary, assumptions } = await onTable(args, text, [], (csv, delimiter) =>
          csv.validateCsv(text, {
            delimiter,
            hasHeader: args.has_header,
            requireUniqueHeaders: args.require_unique_headers,
            allowEmptyCells: args.allow_empty_cells,
            minColumns: args.min_columns,
            maxColumns: args.max_columns
          })
        );
        return {
          result: {
            valid,
            errors: errors.length,
            rows: summary.rowCount,
            columns: summary.colCount,
            uneven_rows: summary.jaggedRowCount,
            empty_cells: summary.emptyCellCount
          },
          data: { errors: errors.map(({ row, message }) => ({ record: row, message })) },
          assumptions: [
            ...assumptions,
            'The first record sets how many fields are expected. Records are counted from 1, header included; a cell with line breaks makes them differ from file lines.'
          ],
          warnings: warnings.map(({ message }) => message)
        };
      }
    },
    {
      name: 'clean_cells',
      title: 'Clean a CSV: extra spaces, empty rows, null values, and upper or lower case text',
      ...FROM_TEXT,
      fields: {
        delimiter,
        has_header,
        trim_cells: { ...flag, description: 'Default true.' },
        collapse_spaces: { ...flag, description: 'Several spaces become one. Default true.' },
        remove_empty_rows: { ...flag, description: 'Default true.' },
        normalize_nulls: { ...flag, description: 'Empties cells that say null, na, n/a, nan, none, nil or -. Default false.' },
        strip_zero_width: { ...flag, description: 'Removes invisible characters; breaks some emoji and Persian words. Default false.' },
        text_case: { type: 'string', enum: ['none', 'lower', 'upper', 'title'], description: 'Default none. Not applied to column names.' },
        quote_all: { ...flag, description: 'Default false.' },
        line_ending
      },
      required: ['delimiter', 'has_header'],
      example: { text: 'name,city\n  Ada  ,Paris\n,\nNA,Lyon', delimiter: 'comma', has_header: true },
      async run(args, _context, text) {
        const { trim_cells = true, collapse_spaces = true, remove_empty_rows = true, normalize_nulls = false, strip_zero_width = false, text_case = 'none' } = args;
        const cleaned = await onTable(args, text, [], (csv, delimiter) =>
          csv.cleanCsv(text, {
            delimiter,
            hasHeader: args.has_header,
            trimCells: trim_cells,
            collapseSpaces: collapse_spaces,
            removeEmptyRows: remove_empty_rows,
            normalizeNulls: normalize_nulls,
            stripZeroWidth: strip_zero_width,
            textCase: text_case,
            quoteAll: args.quote_all,
            lineEnding: newline(args.line_ending)
          })
        );
        const steps = [
          trim_cells && 'spaces around cells removed',
          collapse_spaces && 'several spaces or tabs made one (non-breaking spaces inside a cell stay)',
          remove_empty_rows && 'empty rows removed',
          normalize_nulls && 'null, na, n/a, nan, none, nil and - emptied',
          strip_zero_width && 'invisible characters removed',
          text_case !== 'none' && `cells set to ${text_case} case`
        ].filter(Boolean);
        const assumptions = [...cleaned.assumptions, `Cleaning done: ${steps.join('; ') || 'none'}.`];
        if (!trim_cells && args.has_header) assumptions.push('Spaces around column names are removed even when trim_cells is false.');
        if (text_case === 'title') assumptions.push('Title case makes the other letters small, so SNCF becomes Sncf.');
        return csvOutcome(
          text,
          cleaned.output,
          {
            // With the blank rows that the engine leaves out while reading.
            rows_in: cleaned.rowsAfter + cleaned.emptyRowsRemoved,
            rows_out: cleaned.rowsAfter,
            cells_trimmed: cleaned.cellsTrimmed,
            cells_with_spaces_collapsed: cleaned.cellsCollapsed,
            empty_rows_removed: cleaned.emptyRowsRemoved,
            cells_emptied: cleaned.nullsNormalized
          },
          assumptions,
          cleaned.warnings,
          args.line_ending
        );
      }
    },
    {
      name: 'change_delimiter',
      title: "Change a CSV file's separator: comma, semicolon, tab (TSV) and others",
      ...FROM_TEXT,
      fields: { delimiter, to_delimiter, has_header, quote_all: { ...flag, description: 'Default false: only the cells that need quotes get them.' } },
      required: ['delimiter', 'to_delimiter', 'has_header'],
      example: { text: 'name,note\nAda,"a;b"', delimiter: 'comma', to_delimiter: 'semicolon', has_header: true },
      async run(args, _context, text) {
        const { output, rowCount, colCount, blankRowsDropped, warnings, assumptions } = await onTable(args, text, [], (csv, fromDelimiter) =>
          csv.convertCsvDelimiter(text, { fromDelimiter, toDelimiter: DELIMITERS[args.to_delimiter], hasHeader: args.has_header, quoteAll: args.quote_all })
        );
        return csvOutcome(text, output, { rows: rowCount, columns: colCount, blank_rows_dropped: blankRowsDropped }, assumptions, warnings);
      }
    },
    {
      name: 'format_layout',
      title: 'Reformat a CSV: quote all cells, quote only where needed, or an aligned table to read',
      ...FROM_TEXT,
      fields: {
        delimiter,
        has_header,
        mode: { type: 'string', enum: ['minimal', 'quote_all', 'aligned_text'], description: 'aligned_text is for reading; it is no longer a CSV.' },
        padding: { type: 'integer', minimum: 1, maximum: 6, description: 'For aligned_text: spaces after each column. Default 2.' },
        line_ending
      },
      required: ['delimiter', 'has_header', 'mode'],
      example: { text: 'name,city\nAda,Paris', delimiter: 'comma', mode: 'quote_all', has_header: true },
      async run(args, _context, text) {
        const isAligned = args.mode === 'aligned_text';
        onlyFor(args, ['padding'], isAligned, 'the mode aligned_text');
        const { output, rowCount, colCount, warnings, assumptions } = await onTable(args, text, [], (csv, delimiter) =>
          csv.formatCsv(text, {
            delimiter,
            hasHeader: args.has_header,
            mode: isAligned ? 'align-table' : args.mode === 'quote_all' ? 'quote-all' : 'minimal',
            padding: args.padding,
            lineEnding: newline(args.line_ending)
          })
        );
        const result = { rows: rowCount, columns: colCount };
        if (isAligned) return { result, content: output, assumptions: [...assumptions, 'This table is for reading; it is not a CSV file.'], warnings };
        return csvOutcome(text, output, result, assumptions, warnings, args.line_ending);
      }
    },
    {
      name: 'handle_duplicates',
      title: 'Remove, isolate or mark duplicate rows in a CSV file',
      ...FROM_TEXT,
      fields: {
        delimiter,
        has_header,
        mode: {
          type: 'string',
          enum: ['remove', 'only_duplicates', 'mark'],
          description: 'remove keeps one row of each group; only_duplicates returns every row that has a copy; mark adds two columns.'
        },
        columns: { type: 'array', items: columnName, minItems: 1, description: 'Columns to compare. Default: all.' },
        keep: { type: 'string', enum: ['first', 'last'], description: 'With mode remove. Default first.' },
        case_sensitive: { ...flag, description: 'Default true.' }
      },
      required: ['delimiter', 'has_header', 'mode'],
      example: { text: 'id,name\n1,Ada\n2,Bob\n1,Ada', delimiter: 'comma', mode: 'remove', has_header: true },
      async run(args, _context, text) {
        const { mode, columns = [], case_sensitive = true } = args;
        onlyFor(args, ['keep'], mode === 'remove', 'the mode remove');
        const done = await onTable(args, text, columns, (csv, delimiter) =>
          csv.processCsvDuplicates(text, {
            delimiter,
            hasHeader: args.has_header,
            mode: mode === 'only_duplicates' ? 'only-duplicates' : mode,
            columns,
            keep: args.keep,
            caseSensitive: case_sensitive
          })
        );
        const assumptions = [
          ...done.assumptions,
          `Rows are duplicates when ${columns.length ? 'the chosen columns' : 'all columns'} are the same. Capitals ${case_sensitive ? 'count' : 'do not count'}; accents and spaces count.`
        ];
        if (mode === 'remove') assumptions.push(`The ${args.keep ?? 'first'} row of each group is kept.`);
        if (mode === 'only_duplicates') assumptions.push('Every row that has a copy is returned, the first one included.');
        if (mode === 'mark') {
          const names = args.has_header ? `, ${done.addedColumns.join(' and ')},` : '';
          assumptions.push(`The last two columns${names} say whether the row repeats an earlier one, and how often it occurs. The first row of a group says false.`);
        }
        return csvOutcome(
          text,
          done.output,
          {
            rows_in: done.totalRows,
            rows_out: done.rowsOut,
            ...(mode === 'remove' && { rows_removed: done.rowsRemoved }),
            groups_of_duplicates: done.duplicateGroupCount,
            rows_that_have_a_copy: done.duplicateRowCount,
            extra_copies: done.extraCopyCount
          },
          assumptions,
          done.warnings
        );
      }
    },
    {
      name: 'fill_or_drop_missing',
      title: 'Fill empty CSV cells with a value, mean, median or neighbouring cell, or drop those rows',
      ...FROM_TEXT,
      fields: {
        delimiter,
        strategy: { type: 'string', enum: Object.keys(STRATEGIES), card: 'drop_row|fill_[value|mean|median|mode|from_previous|from_next]', description: 'fill_mode uses the most common value.' },
        columns: { type: 'array', items: columnName, minItems: 1, description: 'Columns to look at. Default: all.' },
        fill_value: { type: 'string', minLength: 1, description: 'Required with the strategy fill_value.' },
        missing_markers: { type: 'array', items: { type: 'string', minLength: 1 }, minItems: 1, description: 'Texts that also count as missing, such as NA. Default: only empty cells.' },
        decimal_separator: { ...decimal_separator, description: 'Required with fill_mean and fill_median.' },
        decimals: { type: 'integer', minimum: 0, maximum: 10, description: 'Rounds the mean or median. Default: full precision.' }
      },
      required: ['delimiter', 'strategy'],
      hint: 'mean and median need decimal_separator',
      example: { text: 'name,score\nAda,10\nBob,\nCy,20', delimiter: 'comma', strategy: 'fill_mean', columns: ['score'], decimal_separator: 'point' },
      async run(args, _context, text) {
        const { strategy, columns = [], missing_markers } = args;
        const isAverage = strategy === 'fill_mean' || strategy === 'fill_median';
        onlyFor(args, ['fill_value'], strategy === 'fill_value', 'the strategy fill_value');
        onlyFor(args, ['decimal_separator', 'decimals'], isAverage, 'the strategies fill_mean and fill_median');
        check(strategy !== 'fill_value' || args.fill_value !== undefined, 'The strategy fill_value needs the field fill_value');
        check(!isAverage || args.decimal_separator !== undefined, `The strategy ${strategy} needs decimal_separator: point or comma`);
        const done = await onTable(args, text, columns, (csv, delimiter) =>
          csv.handleCsvMissing(text, {
            delimiter,
            strategy: STRATEGIES[strategy as keyof typeof STRATEGIES],
            targetColumns: columns,
            fillValue: args.fill_value,
            treatAsMissing: missing_markers,
            decimalSeparator: args.decimal_separator,
            decimals: args.decimals
          })
        );
        const assumptions = [
          ...done.assumptions,
          missing_markers
            ? 'Empty cells and the given markers count as missing; capitals and outer spaces in them do not matter.'
            : 'Only empty cells count as missing, so texts such as NA are kept.'
        ];
        if (!columns.length) assumptions.push('All columns were looked at.');
        if (isAverage) assumptions.push('The mean or median is taken from the filled cells of the same column.');
        return csvOutcome(
          text,
          done.output,
          {
            missing_cells_before: done.missingBefore,
            missing_cells_after: done.missingAfter,
            cells_filled: done.cellsFilled,
            rows_dropped: done.rowsDropped,
            blank_lines_dropped: done.blankRowsDropped
          },
          assumptions,
          done.warnings
        );
      }
    },
    {
      name: 'sort_filter',
      title: 'Filter and sort the rows of a CSV file',
      ...FROM_TEXT,
      fields: {
        delimiter,
        filter_column: columnName,
        filter_operator: {
          type: 'string',
          enum: [...TEXT_OPERATORS, ...NUMBER_OPERATORS, ...EMPTY_OPERATORS],
          card: '[not_]contains|[not_]equals|starts_with|ends_with|regex|gt|gte|lt|lte|is_empty|not_empty',
          description: 'gt, gte, lt and lte compare numbers.'
        },
        filter_value: { type: 'string', description: 'Not for is_empty and not_empty.' },
        case_sensitive: { ...flag, description: 'For text filters. Default false.' },
        sort_column: columnName,
        sort_direction: { type: 'string', enum: ['asc', 'desc'] },
        sort_type: { type: 'string', enum: ['text', 'number', 'date'], description: 'date reads only dates like 2025-01-31.' },
        decimal_separator: { ...decimal_separator, description: 'Required to compare or sort numbers.' }
      },
      required: ['delimiter'],
      hint: 'whole filter and/or whole sort; numbers need decimal_separator',
      example: {
        text: 'name,score\nAda,10\nBob,9\nCy,30',
        delimiter: 'comma',
        filter_column: 'score',
        filter_operator: 'gte',
        filter_value: '10',
        sort_column: 'score',
        sort_direction: 'desc',
        sort_type: 'number',
        decimal_separator: 'point'
      },
      async run(args, _context, text) {
        const { filter_column, filter_operator, filter_value, case_sensitive = false, sort_column, sort_direction, sort_type } = args;
        const given = (...fields: unknown[]) => fields.filter((field) => field !== undefined).length;
        const isText = TEXT_OPERATORS.includes(filter_operator);
        const isNumeric = NUMBER_OPERATORS.includes(filter_operator);
        const hasFilter = given(filter_column, filter_operator, filter_value) > 0;
        const sortFields = given(sort_column, sort_direction, sort_type);
        check(hasFilter || sortFields > 0, 'Give a filter (filter_column, filter_operator, filter_value), a sort (sort_column, sort_direction, sort_type) or both');
        check(!hasFilter || given(filter_column, filter_operator) === 2, 'A filter needs filter_column and filter_operator');
        check(sortFields === 0 || sortFields === 3, 'A sort needs sort_column, sort_direction and sort_type');
        onlyFor(args, ['filter_value'], isText || isNumeric, 'operators other than is_empty and not_empty');
        check(!(isText || isNumeric) || filter_value !== undefined, `The operator ${filter_operator} needs filter_value`);
        // Every text contains the empty one, so such a filter would keep or drop all rows.
        check(filter_value !== '' || ['equals', 'not_equals'].includes(filter_operator), 'filter_value is empty', 'To find empty cells, use is_empty or not_empty.');
        onlyFor(args, ['case_sensitive'], isText, 'a text filter; sorting always ignores capitals');
        const needsSeparator = isNumeric || sort_type === 'number';
        onlyFor(args, ['decimal_separator'], needsSeparator, 'number filters and number sorts');
        check(!needsSeparator || args.decimal_separator !== undefined, 'Comparing or sorting numbers needs decimal_separator: point or comma');

        const done = await onTable(args, text, [filter_column, sort_column].filter((name) => name !== undefined), (csv, delimiter) =>
          csv.sortFilterCsv(text, {
            delimiter,
            filterColumn: filter_column,
            filterOp: filter_operator?.replace('_', '-'),
            filterValue: filter_value,
            caseSensitive: case_sensitive,
            sortColumn: sort_column,
            sortDir: sort_direction,
            sortType: sort_type,
            decimalSeparator: args.decimal_separator
          })
        );
        const assumptions = [...done.assumptions];
        if (isText) assumptions.push(`In the filter, capitals ${case_sensitive ? 'count' : 'do not count'}; accents and spaces count, and numbers are compared as text.`);
        if (isNumeric) assumptions.push('Empty cells never match a number filter.');
        if (done.textCollation) assumptions.push('Text is sorted without regard to capitals and accents, and whole numbers inside it by value: item 2 comes before item 10. This is not the order of dates like 31/01/2025, decimal numbers or negative numbers.');
        return csvOutcome(
          text,
          done.output,
          { rows_in: done.totalRows, rows_out: done.matchedRows, ...(isNumeric && { cells_that_are_not_numbers: done.nonNumericCells }) },
          assumptions,
          done.warnings
        );
      }
    },
    {
      name: 'merge_columns',
      title: 'Merge several CSV columns into a new column',
      ...FROM_TEXT,
      fields: {
        delimiter,
        columns: { type: 'array', items: columnName, minItems: 2, description: 'At least 2, joined in this order.' },
        separator: { type: 'string', description: 'Text between the values; can be empty.' },
        new_column: { type: 'string', minLength: 1 },
        drop_originals: { ...flag, description: 'Default false.' },
        skip_empty: { ...flag, description: 'Leaves out empty values, so there is no double separator. Default true.' }
      },
      required: ['delimiter', 'columns', 'separator', 'new_column'],
      example: { text: 'first,last\nAda,Lovelace', delimiter: 'comma', columns: ['first', 'last'], separator: ' ', new_column: 'full' },
      async run(args, _context, text) {
        const { columns, skip_empty = true } = args;
        checkNewNames([args.new_column]);
        const { output, headers, mergedRows, warnings, assumptions } = await onTable(args, text, columns, (csv, delimiter) =>
          csv.mergeCsvColumns(text, {
            delimiter,
            columns,
            separator: args.separator,
            newColumnName: args.new_column,
            dropOriginals: args.drop_originals,
            skipEmpty: skip_empty
          })
        );
        const notes = [...assumptions, skip_empty ? 'Empty values are left out together with their separator.' : 'Empty values are joined too, so separators can follow each other.'];
        return csvOutcome(text, output, { rows: mergedRows, columns: headers.length }, notes, warnings);
      }
    },
    {
      name: 'split_column',
      title: 'Split one CSV column into several new columns: name, date or reference parts',
      ...FROM_TEXT,
      fields: {
        delimiter,
        column: columnName,
        split_by: { type: 'string', minLength: 1, description: 'Text between the parts, or a pattern with use_regex.' },
        use_regex: { ...flag, description: 'Default false.' },
        new_columns: { type: 'array', items: { type: 'string', minLength: 1 }, minItems: 2, maxItems: 12, description: 'Names of the parts, 2 to 12. Default: the old name with _1, _2...' },
        max_parts: { type: 'integer', minimum: 2, maximum: 12, description: 'Default: the number of new_columns, or else 2.' },
        drop_original: { ...flag, description: 'Default false.' },
        trim_parts: { ...flag, description: 'Default true.' }
      },
      required: ['delimiter', 'column', 'split_by'],
      example: { text: 'name\nAda Lovelace', delimiter: 'comma', column: 'name', split_by: ' ', new_columns: ['first', 'last'], drop_original: true },
      async run(args, _context, text) {
        const { new_columns, trim_parts = true } = args;
        checkNewNames(new_columns ?? []);
        const { output, headers, rowCount, isSplit, warnings, assumptions } = await onTable(args, text, [args.column], (csv, delimiter) => {
          const split = csv.splitCsvColumn(text, {
            delimiter,
            column: args.column,
            splitBy: args.split_by,
            useRegex: args.use_regex,
            newColumns: new_columns,
            maxParts: args.max_parts,
            dropOriginal: args.drop_original,
            trimParts: trim_parts
          });
          const second = split.headers.indexOf(split.generatedColumns[1]);
          return { ...split, isSplit: csv.parseCsvData(split.output, { delimiter }).rows.some((row) => row[second] !== '') };
        });
        if (rowCount > 0 && !isSplit) warnings.push('No cell has a second part: check split_by against the cells.');
        const parts = args.max_parts ?? new_columns?.length ?? 2;
        const notes = [...assumptions, `A cell gives at most ${parts} parts, and the last one keeps the rest of the text.${trim_parts ? ' Spaces around the parts are removed.' : ''}`];
        return csvOutcome(text, output, { rows: rowCount, columns: headers.length }, notes, warnings);
      }
    },
    {
      name: 'transform_csv',
      title: 'Run several steps on one CSV table, which is read once and written once: clean, sort, merge, split, and more',
      ...FROM_TEXT,
      fields: {
        delimiter,
        has_header: { ...has_header, description: 'Whether the first record holds the column names. Default true. Steps that name columns need it.' },
        steps: {
          type: 'array',
          minItems: 1,
          maxItems: MAX_STEPS,
          items: {
            type: 'object',
            properties: { operation: { type: 'string', enum: STEPS }, args: { type: 'object' } },
            required: ['operation'],
            additionalProperties: false
          },
          card: '[{operation, args?}]',
          description: `1 to ${MAX_STEPS} steps in order, each on the table that the one before gave. operation is one of ${STEPS.join(', ')}; args holds its fields, without delimiter and has_header.`
        }
      },
      required: ['delimiter', 'steps'],
      hint: 'steps: the fields of each operation, except delimiter and has_header',
      example: {
        text: 'name,city\n  Ada  ,Paris\nBob,Lyon\n  Ada  ,Paris',
        delimiter: 'comma',
        steps: [{ operation: 'clean_cells' }, { operation: 'handle_duplicates', args: { mode: 'remove' } }, { operation: 'sort_filter', args: { sort_column: 'name', sort_direction: 'asc', sort_type: 'text' } }]
      },
      async run(args, context, text) {
        const steps: Array<{ operation: string; args?: Args }> = args.steps;
        const operations = steps.map(({ operation }, index) => {
          const found = family.operations.find(({ name }) => name === operation);
          check(found !== undefined, `Step ${index + 1} (${operation}): this operation cannot be a step`, `Steps: ${STEPS.join(', ')}.`);
          return found!;
        });
        check(/[^\s\uFEFF]/.test(text), 'The text is empty, so there is no table');
        const csv = await engine();
        const hasHeader: boolean = args.has_header ?? true;
        const assumptions: string[] = [];
        const warnings: string[] = [];
        if (args.has_header === undefined) assumptions.push('The first record was read as the column names.');
        // The delimiter is found once, so that every step gets the same one.
        let current: string = args.delimiter;
        if (current === 'auto') {
          const found = csv.parseCsvData(text, { delimiter: 'auto', hasHeader });
          const name = Object.keys(DELIMITERS).find((key) => DELIMITERS[key] === found.delimiter);
          check(name !== undefined, `The delimiter found is ${JSON.stringify(found.delimiter)}, which a step cannot take`, 'State the delimiter.');
          current = name!;
          assumptions.push(`The delimiter was found automatically: ${current}.`);
        }
        const said = new Set<string>();
        let table = text;
        let aligned = false;
        const counts: Array<{ step: number; operation: string; rows: number; columns: number }> = [];
        for (const [index, operation] of operations.entries()) {
          const label = `Step ${index + 1} (${operation.name})`;
          try {
            const own: Args = steps[index].args ?? {};
            const shared = SAME_FOR_THE_TABLE.find((name) => own[name] !== undefined);
            check(shared === undefined, `${shared} is given once for the table, not in a step`);
            check(!aligned, 'There is nothing to do after the aligned text, which is not a table');
            const takesHeader = Object.hasOwn(operation.fields, 'has_header');
            check(hasHeader || takesHeader, `this step reads the first record as the column names, but has_header is false`);
            const stepArgs: Args = { ...own, delimiter: current, ...(takesHeader && { has_header: hasHeader }) };
            checkStepArgs(operation, stepArgs);
            aligned = operation.name === 'format_layout' && stepArgs.mode === 'aligned_text';
            check(!aligned || index === operations.length - 1, 'aligned_text gives text for reading, so it can only be the last step');
            const outcome = await operation.run(stepArgs, context, table, '');
            table = outcome.content ?? '';
            // The same note or warning from a later step is not said again.
            for (const note of outcome.assumptions ?? []) {
              if (!FILE_NOTES.some((start) => note.startsWith(start)) && !/^(The delimiter was found automatically|The first record was read as the column names)/.test(note) && !said.has(note)) assumptions.push(`${label}: ${note}`);
              said.add(note);
            }
            for (const warning of outcome.warnings ?? []) {
              if (!said.has(warning)) warnings.push(`${label}: ${warning}`);
              said.add(warning);
            }
            if (operation.name === 'change_delimiter') current = stepArgs.to_delimiter;
            const { rows, columns } = aligned
              ? (outcome.result as { rows: number; columns: number })
              : (({ rowCount, colCount }) => ({ rows: rowCount, columns: colCount }))(csv.parseCsvData(table, { delimiter: DELIMITERS[current], hasHeader }));
            counts.push({ step: index + 1, operation: operation.name, rows, columns });
          } catch (error) {
            if (error instanceof ToolError) throw new ToolError(error.code, `${label}: ${error.message}`, error.fix);
            if (error instanceof TypeError || error instanceof ReferenceError || error instanceof RangeError || !(error instanceof Error)) throw error;
            throw new ToolError('INVALID_INPUT', `${label}: ${error.message}`);
          }
        }
        if (!aligned) {
          if (text.includes('\r') && !/\r\n/.test(table)) assumptions.push('Line breaks between records are LF in the result; the input had others.');
          if (/[^\x00-\x7f]/.test(table)) assumptions.push('A file saved with output_path is UTF-8 without BOM. In Excel, import it as "65001: Unicode (UTF-8)", or accents will be wrong.');
        }
        const { rows, columns } = counts[counts.length - 1];
        assumptions.push('rows does not count the header. The steps run in order, and each one reads the table that the step before gave.');
        return { result: { rows, columns, steps: counts }, content: table, assumptions, warnings };
      }
    },
    {
      name: 'csv_to_json',
      title: 'Convert a CSV file to JSON, keeping the leading zeros of codes',
      ...FROM_TEXT,
      fields: {
        delimiter,
        has_header,
        layout: { type: 'string', enum: Object.keys(LAYOUTS), description: 'Default array_of_objects. rows gives lists, names first; ndjson gives one object per line.' },
        key_column: { ...columnName, description: 'Required with keyed_object: its values become the keys.' },
        parse_types: { ...flag, description: 'Numbers, true, false and null become JSON values. Default false: everything stays text.' },
        indent: indentField
      },
      required: ['delimiter', 'has_header'],
      example: { text: 'id,zip\n1,02134', delimiter: 'comma', has_header: true, indent: 'none' },
      async run(args, _context, text) {
        const { layout = 'array_of_objects', key_column, parse_types = false } = args;
        onlyFor(args, ['key_column'], layout === 'keyed_object', 'the layout keyed_object');
        onlyFor(args, ['indent'], layout !== 'ndjson', 'layouts other than ndjson');
        check(layout !== 'keyed_object' || key_column !== undefined, 'The layout keyed_object needs key_column');
        const { output, recordCount, warnings, assumptions } = await onTable(args, text, [key_column], (csv, delimiter) =>
          csv.csvToJson(text, {
            delimiter,
            hasHeader: args.has_header,
            format: LAYOUTS[layout as keyof typeof LAYOUTS],
            keyColumn: key_column,
            parseTypes: parse_types,
            indent: layout === 'ndjson' ? undefined : engineIndent(args.indent)
          })
        );
        const types = parse_types
          ? 'Numbers with a decimal point, true, false and null became JSON values. Codes with a leading zero, decimal commas and numbers that would lose digits stay text.'
          : 'All values stay text, numbers too, so codes keep their leading zeros.';
        return { result: { rows: recordCount }, content: output, assumptions: [...assumptions, types], warnings };
      }
    },
    {
      name: 'json_to_csv',
      title: 'Convert nested JSON to a CSV table, with one row per object and one column per field',
      ...FROM_TEXT,
      fields: {
        to_delimiter,
        flatten_nested: { ...flag, description: 'Gives nested fields their own columns, such as user.name. Default true.' },
        key_separator: { type: 'string', minLength: 1, description: 'Between the names of a nested field. Default ".".' },
        array_mode: { type: 'string', enum: ['join', 'json'], description: 'Lists of simple values: joined with "; " (default) or written as JSON.' },
        include_header: { ...flag, description: 'Default true.' }
      },
      required: ['to_delimiter'],
      example: { text: '[{"id":1,"tags":["a","b"],"user":{"name":"Ada"}}]', to_delimiter: 'semicolon' },
      async run(args, _context, text) {
        const { flatten_nested = true } = args;
        onlyFor(args, ['key_separator', 'array_mode'], flatten_nested, 'flatten_nested true');
        const { jsonToCsv, scanDocument, scanJsonStrict } = await engine();
        const scanned = scanDocument(text);
        scanJsonStrict(text, scanned); // says where an error is
        const { output, headers, rows, warnings } = jsonToCsv(text, {
          scanned,
          delimiter: DELIMITERS[args.to_delimiter],
          flattenNested: flatten_nested,
          flattenDelimiter: args.key_separator,
          arrayMode: args.array_mode,
          includeHeader: args.include_header
        });
        check(rows.length > 0, 'The list is empty, so there are no rows to write');
        const assumptions = [
          flatten_nested
            ? `Nested fields become columns such as user${args.key_separator ?? '.'}name. ${args.array_mode === 'json' ? 'Lists are written as JSON text.' : 'Lists of simple values are joined with "; ".'}`
            : 'Nested objects and lists are written as JSON text in one cell.'
        ];
        if (/\d\.\d/.test(output)) assumptions.push('Decimal numbers keep their point; French Excel expects a comma.');
        return csvOutcome('', output, { rows: rows.length, columns: headers.length }, assumptions, warnings);
      }
    }
  ]
};

export const csv: Family = { ...family, operations: family.operations.map(withShortMessages) };
