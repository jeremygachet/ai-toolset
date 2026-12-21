import type { Faker } from '@faker-js/faker';
import { type Args, type Context, type Family, type Field, type Outcome, ToolError } from '../lib/operation';
import { invalid, onlyFor } from '../lib/validate';

// Faker is loaded only when a fake tool runs, and never at the top of a module that other tools load.
const library = () => import('../lib/faker-locales');
const csvEngine = () => import('../../vendor/jellykit/engines/csv-json-engine');
const sqlEngine = () => import('../../vendor/jellykit/engines/sql-engine');

const LOCALES = ['en', 'fr', 'de', 'es', 'it', 'nl', 'pt_BR'];
const FORMATS = ['json', 'csv', 'sql'];
const DEFAULT_REF_DATE = '2026-01-01T00:00:00Z';
const MAX_ROWS = 1000;
const MAX_COLUMNS = 30;
/** The limit of one answer, as the other tools that list values keep it. */
const ANSWER_BUDGET = 19_700;
/** Rows that reach this size are refused, even for a file: a few long values are enough to fill a disk. */
const MAX_TOTAL_CHARACTERS = 5_000_000;
/** How often a value is drawn again to be new, before a column is said to run out of values. */
const MAX_TRIES = 200;

/**
 * The only methods that a call can reach: data generators, by module. Anything else, such as helpers, seed or
 * the constructor, is refused by name. Methods that return a long binary or a list of values are left out.
 */
const ALLOWED: Record<string, string[]> = {
  person: ['firstName', 'lastName', 'middleName', 'fullName', 'gender', 'sex', 'sexType', 'bio', 'prefix', 'suffix', 'jobTitle', 'jobDescriptor', 'jobArea', 'jobType', 'zodiacSign'],
  internet: ['email', 'exampleEmail', 'username', 'displayName', 'protocol', 'httpMethod', 'httpStatusCode', 'url', 'domainName', 'domainSuffix', 'domainWord', 'ip', 'ipv4', 'ipv6', 'port', 'userAgent', 'mac', 'password', 'emoji', 'jwtAlgorithm', 'jwt'],
  location: ['zipCode', 'city', 'buildingNumber', 'street', 'streetAddress', 'secondaryAddress', 'county', 'country', 'continent', 'countryCode', 'state', 'direction', 'cardinalDirection', 'ordinalDirection', 'timeZone', 'language', 'latitude', 'longitude'],
  company: ['name', 'catchPhrase', 'buzzPhrase', 'catchPhraseAdjective', 'catchPhraseDescriptor', 'catchPhraseNoun', 'buzzAdjective', 'buzzVerb', 'buzzNoun'],
  finance: ['accountNumber', 'accountName', 'routingNumber', 'amount', 'transactionType', 'currency', 'currencyCode', 'currencyName', 'currencySymbol', 'currencyNumericCode', 'bitcoinAddress', 'litecoinAddress', 'creditCardNumber', 'creditCardCVV', 'creditCardIssuer', 'pin', 'ethereumAddress', 'iban', 'bic', 'transactionDescription'],
  commerce: ['department', 'productName', 'price', 'productAdjective', 'productMaterial', 'product', 'productDescription', 'isbn', 'upc'],
  date: ['month', 'weekday', 'timeZone', 'anytime', 'past', 'future', 'between', 'recent', 'soon', 'birthdate'],
  lorem: ['word', 'words', 'sentence', 'slug', 'sentences', 'paragraph', 'paragraphs', 'text', 'lines'],
  string: ['fromCharacters', 'alpha', 'alphanumeric', 'binary', 'octal', 'hexadecimal', 'numeric', 'sample', 'uuid', 'ulid', 'nanoid', 'symbol'],
  number: ['int', 'float', 'binary', 'octal', 'hex', 'bigInt', 'romanNumeral'],
  phone: ['number', 'imei'],
  color: ['human', 'space', 'cssSupportedFunction', 'cssSupportedSpace', 'rgb', 'cmyk', 'hsl', 'hwb', 'lab', 'lch'],
  database: ['column', 'type', 'collation', 'engine', 'mongodbObjectId'],
  git: ['branch', 'commitEntry', 'commitMessage', 'commitDate', 'commitSha'],
  hacker: ['abbreviation', 'adjective', 'noun', 'verb', 'ingverb', 'phrase'],
  system: ['fileName', 'commonFileName', 'mimeType', 'commonFileType', 'commonFileExt', 'fileType', 'fileExt', 'directoryPath', 'filePath', 'semver', 'networkInterface', 'cron'],
  vehicle: ['vehicle', 'manufacturer', 'model', 'type', 'fuel', 'vin', 'color', 'vrm', 'bicycle'],
  word: ['adjective', 'adverb', 'conjunction', 'interjection', 'noun', 'preposition', 'verb', 'sample', 'words'],
  airline: ['airport', 'airline', 'airplane', 'recordLocator', 'seat', 'aircraftType', 'flightNumber'],
  animal: ['dog', 'cat', 'snake', 'bear', 'lion', 'cetacean', 'horse', 'bird', 'cow', 'fish', 'crocodilia', 'insect', 'rabbit', 'rodent', 'type', 'petName'],
  book: ['author', 'format', 'genre', 'publisher', 'series', 'title'],
  food: ['adjective', 'description', 'dish', 'ethnicCategory', 'fruit', 'ingredient', 'meat', 'spice', 'vegetable'],
  music: ['album', 'artist', 'genre', 'songName'],
  science: ['chemicalElement', 'unit'],
  datatype: ['boolean'],
  image: ['avatar', 'avatarGitHub', 'personPortrait', 'url', 'urlLoremFlickr', 'urlPicsumPhotos']
};

/** Modules whose numbers set a length or a count: a large one would fill the memory before the answer is measured. */
const SIZED_MODULES = new Set(['lorem', 'string', 'word', 'internet', 'hacker']);
const MAX_SIZED_NUMBER = 1000;
const BANNED_NAMES = new Set(['__proto__', 'constructor', 'prototype']);

const allowedHint = (): string => `Allowed modules: ${Object.keys(ALLOWED).join(', ')}. Name a method as module.method, such as person.fullName.`;

/** Checks "module.method" against the list. The two names are the only way into Faker. */
function parseMethod(text: string, where: string): [string, string] {
  const parts = text.split('.');
  const [module, method] = parts;
  if (parts.length !== 2 || !module || !method) throw invalid(`${where}: "${text.slice(0, 60)}" is not a method name`, allowedHint());
  if (!Object.hasOwn(ALLOWED, module)) throw invalid(`${where}: the module "${module.slice(0, 40)}" is not allowed (${text.slice(0, 60)})`, allowedHint());
  if (!ALLOWED[module].includes(method)) {
    throw invalid(`${where}: the method "${text.slice(0, 60)}" is not allowed`, `The methods of ${module} are: ${ALLOWED[module].join(', ')}.`);
  }
  return [module, method];
}

/** A value of the options must be plain JSON: no function, no key that reaches the prototype. */
function checkOptions(value: unknown, module: string, where: string, depth = 0): void {
  if (depth > 4) throw invalid(`${where}: options are nested too deeply`);
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw invalid(`${where}: options hold a number that is not finite`);
    if (SIZED_MODULES.has(module) && Math.abs(value) > MAX_SIZED_NUMBER) throw invalid(`${where}: a number of the options is above ${MAX_SIZED_NUMBER}`, `Use at most ${MAX_SIZED_NUMBER} for the length or count of ${module} values.`);
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > 200) throw invalid(`${where}: a list of the options has more than 200 items`);
    for (const item of value) checkOptions(item, module, where, depth + 1);
    return;
  }
  if (typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (BANNED_NAMES.has(key)) throw invalid(`${where}: the option name "${key}" is not allowed`);
      checkOptions(item, module, where, depth + 1);
    }
    return;
  }
  throw invalid(`${where}: options must be plain JSON values`);
}

/** One column: how to make its value, given the faker and the values already made in the same row. */
export interface Column {
  name: string;
  make(faker: Faker, row: Record<string, unknown>): unknown;
  /** The methods that the column calls, as module.method. */
  uses: string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

function compileTemplate(template: string, where: string): { text: string; uses: string[] } {
  if (template.length > 500) throw invalid(`${where}: the template has more than 500 characters`);
  const uses: string[] = [];
  const text = template.replace(/\{\{([^{}]*)\}\}/g, (_match, inside: string) => {
    const name = inside.trim();
    const [module, method] = parseMethod(name, where);
    uses.push(`${module}.${method}`);
    return `{{${module}.${method}}}`;
  });
  // A brace that is left belongs to no valid placeholder, and Faker could read it as one.
  if (/\{\{|\}\}/.test(template.replace(/\{\{([^{}]*)\}\}/g, ''))) throw invalid(`${where}: the template has "{{" or "}}" that is not a placeholder such as {{person.firstName}}`);
  return { text, uses };
}

function compileColumn(name: string, spec: unknown): Column {
  const where = `Column "${name.slice(0, 40)}"`;
  if (name.length === 0 || name.length > 64 || name.trim() !== name) throw invalid(`${where}: a column name has 1 to 64 characters, with no space around it`);
  if (BANNED_NAMES.has(name)) throw invalid(`${where}: this name is not allowed`);
  if (typeof spec === 'string') spec = { method: spec };
  if (!isRecord(spec)) throw invalid(`${where}: give "module.method" or an object with method, template, pick or weighted`);
  const kinds = ['method', 'template', 'pick', 'weighted'].filter((key) => spec[key] !== undefined);
  if (kinds.length !== 1) throw invalid(`${where}: give exactly one of method, template, pick and weighted`);
  const extra = Object.keys(spec).find((key) => ![...kinds, 'options'].includes(key));
  if (extra !== undefined) throw invalid(`${where}: "${extra.slice(0, 40)}" is not a field of a column`, 'A column has one of method, template, pick or weighted, and options with method.');
  if (spec.options !== undefined && kinds[0] !== 'method') throw invalid(`${where}: options go with method only`);

  if (kinds[0] === 'method') {
    if (typeof spec.method !== 'string') throw invalid(`${where}: method must be text such as person.fullName`);
    const [module, method] = parseMethod(spec.method, where);
    if (spec.options !== undefined) checkOptions(spec.options, module, where);
    let args: unknown[] = spec.options === undefined ? [] : [spec.options];
    if (module === 'string' && method === 'fromCharacters') {
      // This method takes the characters and the length as two values, not as one object.
      const given = spec.options;
      if (!isRecord(given) || (typeof given.characters !== 'string' && !Array.isArray(given.characters)) || given.characters.length === 0) {
        throw invalid(`${where}: string.fromCharacters needs options such as {"characters":"abc","length":8}`);
      }
      args = [given.characters, given.length ?? 1];
    }
    return {
      name,
      uses: [`${module}.${method}`],
      // module and method come from the list above, so this reaches a generator and nothing else.
      make: (faker) => (faker as unknown as Record<string, Record<string, (...given: unknown[]) => unknown>>)[module][method](...args)
    };
  }
  if (kinds[0] === 'template') {
    if (typeof spec.template !== 'string') throw invalid(`${where}: template must be text such as "{{person.firstName}} {{person.lastName}}"`);
    const { text, uses } = compileTemplate(spec.template, where);
    return { name, uses, make: (faker) => faker.helpers.fake(text) };
  }
  if (kinds[0] === 'pick') {
    const { pick } = spec;
    if (!Array.isArray(pick) || pick.length < 1 || pick.length > 200) throw invalid(`${where}: pick is a list of 1 to 200 values`);
    for (const item of pick) if (item !== null && !['string', 'number', 'boolean'].includes(typeof item)) throw invalid(`${where}: the values of pick are text, numbers, true, false or null`);
    return { name, uses: [], make: (faker) => faker.helpers.arrayElement(pick) };
  }
  const { weighted } = spec;
  if (!Array.isArray(weighted) || weighted.length < 1 || weighted.length > 200) throw invalid(`${where}: weighted is a list of 1 to 200 entries such as {"value":"a","weight":3}`);
  const entries = weighted.map((entry: unknown, at: number) => {
    if (!isRecord(entry) || !('value' in entry) || typeof entry.weight !== 'number' || !(entry.weight > 0) || !Number.isFinite(entry.weight)) {
      throw invalid(`${where}: entry ${at + 1} of weighted must be {"value":...,"weight": a number above 0}`);
    }
    if (entry.value !== null && !['string', 'number', 'boolean'].includes(typeof entry.value)) throw invalid(`${where}: the values of weighted are text, numbers, true, false or null`);
    return { value: entry.value, weight: entry.weight };
  });
  return { name, uses: [], make: (faker) => faker.helpers.weightedArrayElement(entries) };
}

/** The columns of a call, checked: 1 to 30 of them, each reaching only the methods of the list. */
export function compileColumns(columns: unknown): Column[] {
  if (!isRecord(columns)) throw invalid('columns must be an object such as {"name":"person.fullName"}');
  const names = Object.keys(columns);
  if (names.length < 1 || names.length > MAX_COLUMNS) throw invalid(`columns holds ${names.length} columns; give 1 to ${MAX_COLUMNS}`);
  return names.map((name) => compileColumn(name, columns[name]));
}

// Checksums. Faker makes them right, and they are computed again, so that a test value passes every check.

function mod97(text: string): number {
  let rest = 0;
  for (const char of text) {
    const digits = /\d/.test(char) ? char : String(char.charCodeAt(0) - 55);
    for (const digit of digits) rest = (rest * 10 + Number(digit)) % 97;
  }
  return rest;
}

/** The IBAN with the two check digits computed again (ISO 7064, mod 97-10). */
export function fixIban(iban: string): string {
  const compact = iban.replace(/\s/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(compact)) return iban;
  const check = String(98 - mod97(`${compact.slice(4)}${compact.slice(0, 2)}00`)).padStart(2, '0');
  const fixed = `${compact.slice(0, 2)}${check}${compact.slice(4)}`;
  return iban.includes(' ') ? (fixed.match(/.{1,4}/g) ?? []).join(' ') : fixed;
}

/** The card number with its last digit computed again (Luhn). Spaces and hyphens stay where they are. */
export function fixLuhn(number: string): string {
  const digits = [...number].filter((char) => /\d/.test(char));
  if (digits.length < 2) return number;
  let sum = 0;
  // The last digit is the check digit, so the digit before it is the first to double.
  for (let at = digits.length - 2, double = true; at >= 0; at--, double = !double) {
    let digit = Number(digits[at]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  const last = String((10 - (sum % 10)) % 10);
  const position = number.length - 1 - [...number].reverse().findIndex((char) => /\d/.test(char));
  return `${number.slice(0, position)}${last}${number.slice(position + 1)}`;
}

/** A faker for one call: the language, the seed and the reference date. IBAN and card methods give valid checksums, also in templates. */
export async function createFaker(locale: string, seed: number | undefined, refDate: string | undefined): Promise<Faker> {
  const lib = await library();
  const locales: Record<string, (typeof lib)['en']> = { en: lib.en, fr: lib.fr, de: lib.de, es: lib.es, it: lib.it, nl: lib.nl, pt_BR: lib.pt_BR };
  const faker = new lib.Faker({ locale: locale === 'en' ? [lib.en, lib.base] : [locales[locale], lib.en, lib.base] });
  if (seed !== undefined) faker.seed(seed);
  if (refDate !== undefined || seed !== undefined) faker.setDefaultRefDate(new Date(refDate ?? DEFAULT_REF_DATE));
  const finance = faker.finance as unknown as Record<string, (...given: unknown[]) => string>;
  const { iban, creditCardNumber } = finance;
  finance.iban = (...given) => fixIban(iban(...given));
  finance.creditCardNumber = (...given) => fixLuhn(creditCardNumber(...given));
  return faker;
}

/** A value as JSON can hold it: dates as ISO text, big numbers as text. */
function plain(value: unknown): unknown {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString();
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'number' && !Number.isFinite(value)) return String(value);
  if (value === undefined) return null;
  if (Array.isArray(value)) return value.map(plain);
  if (isRecord(value)) return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, plain(item)]));
  return value;
}

const detail = (error: unknown): string => (error instanceof Error ? error.message : String(error)).slice(0, 200);

/** Makes the rows. A column in `unique` draws again until its value is new, and says so clearly when it cannot. */
export function makeRows(faker: Faker, columns: Column[], count: number, unique: string[]): Array<Record<string, unknown>> {
  const seen = new Map(unique.map((name) => [name, new Set<string>()]));
  const rows: Array<Record<string, unknown>> = [];
  let characters = 0;
  for (let index = 0; index < count; index++) {
    const row: Record<string, unknown> = {};
    for (const column of columns) {
      const known = seen.get(column.name);
      let value: unknown;
      for (let tries = 1; ; tries++) {
        try {
          value = plain(column.make(faker, row));
        } catch (error) {
          if (error instanceof ToolError) throw error;
          throw invalid(`Column "${column.name.slice(0, 40)}": ${detail(error)}`, 'Check the method name and its options.');
        }
        if (!known) break;
        const key = JSON.stringify(value);
        if (!known.has(key)) {
          known.add(key);
          break;
        }
        if (tries >= MAX_TRIES) {
          throw invalid(
            `The column "${column.name.slice(0, 40)}" cannot give ${count} different values: it ran out after ${known.size}`,
            'Ask for fewer rows, or give the column a method or template with more variety, for example a template that ends with {{number.int}}.'
          );
        }
      }
      row[column.name] = value;
    }
    characters += JSON.stringify(row).length;
    if (characters > MAX_TOTAL_CHARACTERS) {
      throw new ToolError('TOO_LARGE', `The values are too long: the rows reach ${MAX_TOTAL_CHARACTERS.toLocaleString('en-US')} characters at row ${index + 1}`, 'Ask for fewer rows, or use options that make shorter values.');
    }
    rows.push(row);
  }
  return rows;
}

interface Written {
  content?: string;
  data?: unknown;
  warnings: string[];
  assumptions: string[];
}

async function write(rows: Array<Record<string, unknown>>, names: string[], format: string, table: string | undefined): Promise<Written> {
  if (format === 'json') return { data: rows, warnings: [], assumptions: [] };
  if (format === 'csv') {
    const { jsonToCsv } = await csvEngine();
    const { output, warnings } = jsonToCsv(JSON.stringify(rows), { flattenNested: false, arrayMode: 'json' });
    return { content: output, warnings, assumptions: [] };
  }
  const { generateSqlInsert } = await sqlEngine();
  const cells = rows.map((row) => names.map((name) => row[name]));
  const notes: string[] = [];
  const content = generateSqlInsert(table ?? 'fake_data', names, cells, { dialect: 'standard', batchSize: 100, notes });
  return { content, warnings: notes, assumptions: [`Standard SQL INSERT statements of 100 rows, into ${table ?? 'fake_data'}${table === undefined ? ' (the default name)' : ''}; the table is not created.`] };
}

/**
 * The whole job of the fake tools: checks the shared fields, makes the rows from the columns and writes them in the
 * format asked for. A preset is a list of columns given here.
 */
export async function fakeRows(args: Args, context: Context, columns: Column[], operation: string): Promise<Outcome> {
  const { count = 10, locale = 'en', seed, ref_date: refDate, unique = [], format = 'json', table, output_path: outputPath } = args;
  onlyFor(args, ['table'], format === 'sql', 'format sql');
  // The path is checked first, as every file tool does, so that a refused path costs no work. The file is written by the caller, never over another.
  const target = outputPath === undefined ? undefined : await context.checkOutput(outputPath);
  const names = columns.map(({ name }) => name);
  for (const name of unique as string[]) if (!names.includes(name)) throw invalid(`unique names the column "${String(name).slice(0, 40)}", which is not in the columns`, `The columns are: ${names.join(', ')}.`);
  let date: string | undefined;
  if (refDate !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(refDate)) throw invalid('ref_date must be an ISO date such as 2026-01-31, or with a time such as 2026-01-31T12:00:00Z');
    // A time without a zone would depend on the computer, so it is read as UTC.
    const read: string = refDate.includes('T') && !/(?:Z|[+-]\d{2}:\d{2})$/.test(refDate) ? `${refDate}Z` : refDate;
    date = read;
    // A day such as 2026-02-30 would be moved to March by the Date, so the day is read back.
    const day = refDate.slice(0, 10);
    if (Number.isNaN(new Date(read).getTime()) || new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) !== day) throw invalid(`ref_date "${refDate}" is not a real date`);
  }

  const faker = await createFaker(locale, seed, date);
  const rows = makeRows(faker, columns, count, unique);

  const assumptions: string[] = [];
  if (seed === undefined) assumptions.push('The values are random: give seed to get the same rows again.');
  else assumptions.push(`The same seed, locale, ref_date and columns give the same rows.${refDate === undefined ? ` Dates are relative to ${DEFAULT_REF_DATE}, because ref_date was not given.` : ''}`);
  if (locale !== 'en') assumptions.push(`Names and places come from the ${locale} locale; what it does not have comes from English.`);
  const used = new Set(columns.flatMap((column) => column.uses));
  if (used.has('finance.iban') || used.has('finance.creditCardNumber')) assumptions.push('IBAN check digits (mod 97) and card numbers (Luhn) are valid, but they are made up: no account or card exists behind them.');
  if (used.has('internet.password') || used.has('internet.jwt')) assumptions.push('Passwords and tokens are random text for tests, not secrets.');

  const written = await write(rows, names, format, table);
  assumptions.push(...written.assumptions);
  const result = { rows: rows.length, columns: names, format, locale, ...(seed !== undefined && { seed }) };
  const outcome: Outcome = { result, assumptions, warnings: written.warnings };
  if (target !== undefined) {
    const text = written.content ?? `${JSON.stringify(written.data, null, 2)}\n`;
    return { ...outcome, files: [{ path: target, bytes: new TextEncoder().encode(text) }] };
  }
  if (written.content !== undefined) outcome.content = written.content;
  else outcome.data = written.data;

  // An answer over the limit would be refused with no hint, so say how many rows fit. A file has no such limit, and returned above.
  const envelope = JSON.stringify({ operation, result, assumptions, warnings: written.warnings }).length + 120;
  const budget = ANSWER_BUDGET - envelope;
  const measure = async (take: number): Promise<number> => JSON.stringify(format === 'json' ? rows.slice(0, take) : (await write(rows.slice(0, take), names, format, table)).content).length;
  if ((await measure(rows.length)) > budget) {
    let low = 0;
    let high = rows.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if ((await measure(middle)) <= budget) low = middle;
      else high = middle - 1;
    }
    const fits = low > 0 || (await measure(1)) <= budget ? low : 0;
    throw new ToolError(
      'TOO_LARGE',
      `${rows.length} rows of these columns do not fit in one answer`,
      fits > 0 ? `Ask for at most ${fits} rows at a time, or add output_path to write them to a new file.` : 'Add output_path to write them to a new file, or use fewer or shorter columns.'
    );
  }
  return outcome;
}

const upTo = (maximum: number): Field => ({ type: 'integer', minimum: 1, maximum, description: `1 to ${maximum}. Default 10.` });

/** The fields that every fake tool shares. */
export const SHARED_FIELDS: Record<string, Field> = {
  count: upTo(MAX_ROWS),
  locale: { type: 'string', enum: LOCALES, description: 'Language of names, places and phone numbers. Default en.' },
  seed: { type: 'integer', minimum: 0, maximum: 4_294_967_295, description: 'The same seed gives the same rows. Without it the rows are random.' },
  ref_date: { type: 'string', description: 'The date that "past" and "future" are counted from, such as 2026-01-31. With a seed and no ref_date it is 2026-01-01.' },
  format: { type: 'string', enum: FORMATS, description: 'json (default, a list of objects), csv or sql (INSERT statements).' },
  table: { type: 'string', minLength: 1, maxLength: 128, description: 'Only with format sql: the table, such as public.users. Default fake_data.' },
  output_path: { type: 'string', description: 'Absolute path of a new file for the rows, when they do not fit in one answer. Never replaces a file.' }
};

// Ready-made datasets. Each preset is a fixed list of columns run through the same engine as fake_values, and a
// column may read the values already made in its row, so that an e-mail uses the person's names and a total adds up.

const column = (name: string, make: Column['make'], uses: string[] = []): Column => ({ name, make, uses });
const via = (name: string, module: string, method: string, options?: unknown): Column => ({
  name,
  uses: [`${module}.${method}`],
  make: (faker) => (faker as unknown as Record<string, Record<string, (...given: unknown[]) => unknown>>)[module][method](...(options === undefined ? [] : [options]))
});
const day = (value: Date): string => value.toISOString().slice(0, 10);
/** Lower-case letters and digits only, accents removed, so that a name can sit in an e-mail or a domain. */
const ascii = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const text = (row: Record<string, unknown>, name: string): string => String(row[name] ?? '');
const cents = (value: number): number => Math.round(value * 100) / 100;
const mailOf = (faker: Faker, row: Record<string, unknown>): string => `${ascii(text(row, 'first_name'))}.${ascii(text(row, 'last_name'))}@${faker.helpers.arrayElement(['example.com', 'example.org', 'example.net'])}`;
const names = [via('first_name', 'person', 'firstName'), via('last_name', 'person', 'lastName')];
const id = via('id', 'string', 'uuid');
const postal = [via('street', 'location', 'streetAddress'), via('zip_code', 'location', 'zipCode'), via('city', 'location', 'city'), via('country', 'location', 'country')];

const PRESETS: Record<string, { about: string; columns: () => Column[] }> = {
  people: {
    about: 'id, first_name, last_name, email, gender, birth_date, phone, job_title',
    columns: () => [id, ...names, column('email', (faker, row) => mailOf(faker, row)), via('gender', 'person', 'sex'), column('birth_date', (faker) => day(faker.date.birthdate({ mode: 'age', min: 18, max: 80 }))), via('phone', 'phone', 'number'), via('job_title', 'person', 'jobTitle')]
  },
  customers: {
    about: 'id, first_name, last_name, email, phone, street, zip_code, city, country, created_at',
    columns: () => [id, ...names, column('email', (faker, row) => mailOf(faker, row)), via('phone', 'phone', 'number'), ...postal, column('created_at', (faker) => faker.date.past({ years: 3 }))]
  },
  users: {
    about: 'id, first_name, last_name, username, email, password_hash, role, created_at',
    columns: () => [
      id,
      ...names,
      column('username', (faker, row) => `${ascii(text(row, 'first_name'))}${faker.helpers.arrayElement(['.', '_', ''])}${ascii(text(row, 'last_name'))}${faker.number.int({ min: 1, max: 99 })}`),
      column('email', (faker, row) => mailOf(faker, row)),
      // The shape of a bcrypt hash, made of random characters: it matches no password.
      column('password_hash', (faker) => `$2b$10$${faker.string.fromCharacters('./ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', 53)}`),
      column('role', (faker) => faker.helpers.weightedArrayElement([{ value: 'user', weight: 80 }, { value: 'editor', weight: 15 }, { value: 'admin', weight: 5 }])),
      column('created_at', (faker) => faker.date.past({ years: 3 }))
    ]
  },
  companies: {
    about: 'id, name, industry, website, email, phone, street, zip_code, city, country, employees, founded_year',
    columns: () => [
      id,
      via('name', 'company', 'name'),
      via('industry', 'commerce', 'department'),
      // The domain ends in .example, which is reserved: it never reaches a real site.
      column('website', (_faker, row) => `https://www.${ascii(text(row, 'name'))}.example`),
      column('email', (_faker, row) => `contact@${ascii(text(row, 'name'))}.example`),
      via('phone', 'phone', 'number'),
      ...postal,
      via('employees', 'number', 'int', { min: 1, max: 5000 }),
      via('founded_year', 'number', 'int', { min: 1950, max: 2024 })
    ]
  },
  addresses: {
    about: 'id, street, zip_code, city, state, country, latitude, longitude',
    columns: () => [id, via('street', 'location', 'streetAddress'), via('zip_code', 'location', 'zipCode'), via('city', 'location', 'city'), via('state', 'location', 'state'), via('country', 'location', 'country'), via('latitude', 'location', 'latitude'), via('longitude', 'location', 'longitude')]
  },
  products: {
    about: 'id, sku, name, category, description, price, stock, created_at',
    columns: () => [
      id,
      column('sku', (faker) => faker.string.alphanumeric({ length: 8, casing: 'upper' })),
      via('name', 'commerce', 'productName'),
      via('category', 'commerce', 'department'),
      via('description', 'commerce', 'productDescription'),
      column('price', (faker) => faker.number.float({ min: 1, max: 999, fractionDigits: 2 })),
      via('stock', 'number', 'int', { min: 0, max: 500 }),
      column('created_at', (faker) => faker.date.past({ years: 2 }))
    ]
  },
  orders: {
    about: 'id, customer_name, customer_email, status, ordered_at, product, quantity, unit_price, total',
    // One line per order, so the total is the quantity times the unit price.
    columns: () => [
      id,
      // The names stay out of the output (not enumerable), and the e-mail of the same row reads them.
      column('customer_name', (faker, row) => {
        const first = faker.person.firstName();
        const last = faker.person.lastName();
        Object.defineProperty(row, 'first_name', { value: first, enumerable: false });
        Object.defineProperty(row, 'last_name', { value: last, enumerable: false });
        return `${first} ${last}`;
      }, ['person.firstName', 'person.lastName']),
      column('customer_email', (faker, row) => mailOf(faker, row)),
      column('status', (faker) => faker.helpers.weightedArrayElement([{ value: 'delivered', weight: 55 }, { value: 'shipped', weight: 20 }, { value: 'paid', weight: 15 }, { value: 'pending', weight: 7 }, { value: 'cancelled', weight: 3 }])),
      column('ordered_at', (faker) => faker.date.recent({ days: 120 })),
      via('product', 'commerce', 'productName'),
      via('quantity', 'number', 'int', { min: 1, max: 8 }),
      column('unit_price', (faker) => faker.number.float({ min: 1, max: 500, fractionDigits: 2 })),
      column('total', (_faker, row) => cents(Number(row.quantity) * Number(row.unit_price)))
    ]
  },
  transactions: {
    about: 'id, booked_at, account_iban, card_number, type, counterparty, reference, amount, currency',
    columns: () => [
      id,
      column('booked_at', (faker) => faker.date.recent({ days: 180 })),
      via('account_iban', 'finance', 'iban'),
      via('card_number', 'finance', 'creditCardNumber'),
      via('type', 'finance', 'transactionType'),
      via('counterparty', 'company', 'name'),
      column('reference', (faker) => `REF-${faker.string.numeric(8)}`),
      column('amount', (faker) => faker.number.float({ min: -2000, max: 3000, fractionDigits: 2 })),
      via('currency', 'finance', 'currencyCode')
    ]
  },
  blog_posts: {
    about: 'id, title, slug, author, published_at, status, tags, excerpt, body',
    columns: () => [
      id,
      column('title', (faker) => {
        const words = faker.lorem.words({ min: 3, max: 8 });
        return words.charAt(0).toUpperCase() + words.slice(1);
      }),
      column('slug', (_faker, row) => text(row, 'title').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')),
      via('author', 'person', 'fullName'),
      column('published_at', (faker) => faker.date.past({ years: 2 })),
      column('status', (faker) => faker.helpers.weightedArrayElement([{ value: 'published', weight: 80 }, { value: 'draft', weight: 15 }, { value: 'archived', weight: 5 }])),
      column('tags', (faker) => faker.helpers.uniqueArray(() => faker.word.noun(), 3).join(', ')),
      via('excerpt', 'lorem', 'sentences', 2),
      via('body', 'lorem', 'paragraphs', 3)
    ]
  },
  log_lines: {
    about: 'timestamp, level, service, host, ip, method, path, status, duration_ms, message',
    columns: () => {
      const level = (row: Record<string, unknown>) => text(row, 'level');
      return [
        column('timestamp', (faker) => faker.date.recent({ days: 1 })),
        column('level', (faker) => faker.helpers.weightedArrayElement([{ value: 'INFO', weight: 70 }, { value: 'DEBUG', weight: 10 }, { value: 'WARN', weight: 12 }, { value: 'ERROR', weight: 8 }])),
        column('service', (faker) => faker.helpers.arrayElement(['api', 'auth', 'billing', 'search', 'worker'])),
        column('host', (faker) => `app-${faker.string.numeric(2)}.internal`),
        via('ip', 'internet', 'ipv4'),
        column('method', (faker) => faker.helpers.weightedArrayElement([{ value: 'GET', weight: 70 }, { value: 'POST', weight: 20 }, { value: 'PUT', weight: 5 }, { value: 'DELETE', weight: 5 }])),
        column('path', (faker) => `/${faker.helpers.arrayElement(['users', 'orders', 'products', 'login', 'search'])}${faker.datatype.boolean() ? `/${faker.number.int({ min: 1, max: 9999 })}` : ''}`),
        // The status follows the level: an error is a 5xx, a warning a 4xx, the rest a success.
        column('status', (faker, row) => faker.helpers.arrayElement(level(row) === 'ERROR' ? [500, 502, 503] : level(row) === 'WARN' ? [400, 401, 404, 429] : [200, 200, 201, 204, 304])),
        via('duration_ms', 'number', 'int', { min: 1, max: 2500 }),
        column('message', (_faker, row) => `${text(row, 'method')} ${text(row, 'path')} ${text(row, 'status')}`)
      ];
    }
  }
};

export const PRESET_NAMES = Object.keys(PRESETS);

const COLUMN_HINT = 'Each column is "module.method", or {method, options}, {template}, {pick:[..]} or {weighted:[{value,weight}]}.';

export const fake: Family = {
  id: 'fake',
  title: 'Fake test data',
  operations: [
    {
      name: 'fake_values',
      title: 'Make up to 1,000 rows of fake test data from columns you describe: names, e-mails, addresses, dates, prices',
      fields: {
        columns: {
          type: 'object',
          additionalProperties: { type: ['string', 'object'] },
          card: '{col:"module.method"|{..}}',
          description: `1 to ${MAX_COLUMNS} columns, as {"column name": how to fill it}. ${COLUMN_HINT} A template is text with placeholders such as "{{person.firstName}}.{{person.lastName}}@example.com".`
        },
        ...SHARED_FIELDS,
        unique: { type: 'array', items: { type: 'string', minLength: 1 }, maxItems: MAX_COLUMNS, card: '[column]', description: 'Columns whose values must all be different. Fails clearly when a column cannot give that many.' }
      },
      required: ['columns'],
      example: { columns: { id: 'string.uuid', name: 'person.fullName', email: { template: '{{person.firstName}}.{{person.lastName}}@example.com' } }, count: 3, seed: 1 },
      async run(args, context): Promise<Outcome> {
        const columns = compileColumns(args.columns);
        return fakeRows(args, context, columns, 'fake_values');
      }
    }
    ,
    {
      name: 'fake_dataset',
      title: 'Make up to 1,000 rows of a ready-made fake dataset: people, users, companies, orders, transactions, logs',
      fields: {
        preset: {
          type: 'string',
          enum: PRESET_NAMES,
          description: `The dataset. ${PRESET_NAMES.map((name) => `${name}: ${PRESETS[name].about}`).join('. ')}.`
        },
        ...SHARED_FIELDS
      },
      required: ['preset'],
      example: { preset: 'people', count: 5, locale: 'fr', seed: 1 },
      async run(args, context): Promise<Outcome> {
        const { preset } = args;
        if (typeof preset !== 'string' || !Object.hasOwn(PRESETS, preset)) throw invalid(`preset "${String(preset).slice(0, 40)}" does not exist`, `The presets are: ${PRESET_NAMES.join(', ')}.`);
        return fakeRows(args, context, PRESETS[preset].columns(), 'fake_dataset');
      }
    }
  ]
};
