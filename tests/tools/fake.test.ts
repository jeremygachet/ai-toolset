import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { call, callError as error, tempFolder } from './helpers';

type Row = Record<string, any>;
const rows = async (args: object): Promise<Row[]> => {
  const answer = await call('fake_values', args);
  expect(answer.error, JSON.stringify(answer.error)).toBeUndefined();
  return answer.untrusted_content as Row[];
};

const mod97 = (iban: string) => {
  const moved = `${iban.slice(4)}${iban.slice(0, 4)}`;
  const digits = [...moved].map((char) => (/\d/.test(char) ? char : String(char.charCodeAt(0) - 55))).join('');
  return [...digits].reduce((rest, digit) => (rest * 10 + Number(digit)) % 97, 0);
};
const luhn = (number: string) => {
  const digits = [...number].filter((char) => /\d/.test(char)).map(Number).reverse();
  return digits.reduce((sum, digit, at) => sum + (at % 2 ? (digit * 2 > 9 ? digit * 2 - 9 : digit * 2) : digit), 0) % 10 === 0;
};

describe('fake_values', () => {
  const columns = { id: 'string.uuid', name: 'person.fullName', city: 'location.city', born: { method: 'date.birthdate', options: { mode: 'age', min: 18, max: 30 } } };

  it('gives the same rows for the same seed, and others for another seed', async () => {
    const first = await rows({ columns, count: 5, seed: 7 });
    expect(first).toHaveLength(5);
    expect(Object.keys(first[0])).toEqual(['id', 'name', 'city', 'born']);
    expect(await rows({ columns, count: 5, seed: 7 })).toEqual(first);
    expect(await rows({ columns, count: 5, seed: 8 })).not.toEqual(first);
    const answer = await call('fake_values', { columns, seed: 7 });
    expect(answer.assumptions).toEqual(expect.arrayContaining([expect.stringContaining('2026-01-01T00:00:00Z')]));
    expect((await call('fake_values', { columns })).assumptions).toEqual(expect.arrayContaining([expect.stringContaining('random')]));
  });

  it('counts dates from ref_date', async () => {
    const dates = await rows({ columns: { at: { method: 'date.recent', options: { days: 5 } } }, count: 20, seed: 3, ref_date: '2020-06-15' });
    for (const { at } of dates) {
      const time = Date.parse(at);
      expect(time).toBeLessThanOrEqual(Date.parse('2020-06-15T00:00:00Z'));
      expect(time).toBeGreaterThan(Date.parse('2020-06-09T00:00:00Z'));
    }
    expect(await rows({ columns: { at: 'date.past' }, seed: 1, ref_date: '2020-06-15' })).toEqual(await rows({ columns: { at: 'date.past' }, seed: 1, ref_date: '2020-06-15' }));
  });

  it('changes names with the locale', async () => {
    const english = await rows({ columns: { name: 'person.firstName' }, count: 30, seed: 5 });
    const french = await rows({ columns: { name: 'person.firstName' }, count: 30, seed: 5, locale: 'fr' });
    const german = await rows({ columns: { name: 'person.firstName' }, count: 30, seed: 5, locale: 'de' });
    expect(french).not.toEqual(english);
    expect(german).not.toEqual(french);
    expect((await call('fake_values', { columns: { n: 'person.firstName' }, locale: 'fr' })).assumptions).toEqual(expect.arrayContaining([expect.stringContaining('fr')]));
  });

  it('keeps values unique, and fails clearly when it cannot', async () => {
    const made = await rows({ columns: { code: { pick: ['a', 'b', 'c', 'd', 'e'] } }, count: 5, unique: ['code'], seed: 2 });
    expect(new Set(made.map(({ code }) => code)).size).toBe(5);
    const names = await rows({ columns: { id: { template: '{{string.alpha}}' } }, count: 20, unique: ['id'], seed: 2 });
    expect(new Set(names.map(({ id }) => id)).size).toBe(20);
    const failure = await error('fake_values', { columns: { code: { pick: ['a', 'b', 'c'] } }, count: 5, unique: ['code'] });
    expect(failure.code).toBe('INVALID_INPUT');
    expect(failure.message).toContain('"code"');
    expect(failure.message).toContain('ran out after 3');
    expect((await error('fake_values', { columns: { code: 'string.uuid' }, unique: ['nope'] })).message).toContain('"nope"');
  });

  it('refuses any method that is not in the list', async () => {
    for (const method of ['helpers.fake', 'helpers.arrayElement', 'seed', 'constructor', '__proto__', '__proto__.toString', 'person.constructor', 'person.__proto__', 'person.seed', 'definitions.person', 'person', 'person.firstName.x', 'image.dataUri', 'fs.readFile', '']) {
      const failure = await error('fake_values', { columns: { x: method } });
      expect(failure.code, method).toBe('INVALID_INPUT');
    }
    const failure = await error('fake_values', { columns: { x: 'helpers.fake' } });
    expect(failure.message).toContain('helpers.fake');
    expect(failure.fix).toContain('Allowed modules');
    expect((await error('fake_values', { columns: { x: 'person.nope' } })).fix).toContain('firstName');
  });

  it('refuses a template that reaches a method outside the list', async () => {
    for (const template of ['{{helpers.arrayElement}}', '{{person.firstName}} {{seed}}', '{{ __proto__.x }}', '{{{{person.firstName}}}}', 'a {{ person.firstName', '{{person.firstName({"x":1})}}', '{{person.constructor}}']) {
      expect((await error('fake_values', { columns: { x: { template } } })).code, template).toBe('INVALID_INPUT');
    }
  });

  it('refuses bad column definitions, names and options', async () => {
    for (const columns of [{}, { x: 5 }, { x: {} }, { x: { method: 'person.firstName', template: 'a' } }, { x: { method: 'person.firstName', extra: 1 } }, { x: { pick: [] } }, { x: { pick: [{}] } }, { x: { weighted: [{ value: 'a', weight: 0 }] } }, { x: { template: 'a', options: {} } }, { ' x': 'person.firstName' }, { x: { method: 'lorem.words', options: 100000 } }, { x: { method: 'person.firstName', options: JSON.parse('{"__proto__":1}') } }]) {
      expect((await error('fake_values', { columns })).code, JSON.stringify(columns)).toBe('INVALID_INPUT');
    }
    expect((await error('fake_values', { columns: JSON.parse('{"__proto__":"person.firstName"}') })).code).toBe('INVALID_INPUT');
    const many = Object.fromEntries(Array.from({ length: 31 }, (_, at) => [`c${at}`, 'person.firstName']));
    expect((await error('fake_values', { columns: many })).code).toBe('INVALID_INPUT');
    for (const wrong of [{ count: 0 }, { count: 1001 }, { locale: 'xx' }, { format: 'xml' }, { seed: -1 }, { ref_date: 'tomorrow' }, { table: 'users' }]) {
      expect((await error('fake_values', { columns: { x: 'person.firstName' }, ...wrong })).code, JSON.stringify(wrong)).toBe('INVALID_INPUT');
    }
  });

  it('fills templates, pick and weighted', async () => {
    const made = await rows({ columns: { email: { template: '{{person.firstName}}.{{ person.lastName }}@example.com' }, size: { pick: ['S', 'M', 'L'] }, plan: { weighted: [{ value: 'free', weight: 9 }, { value: 'pro', weight: 1 }] } }, count: 200, seed: 4 });
    for (const row of made) {
      expect(row.email).toMatch(/^.+\..+@example\.com$/);
      expect(['S', 'M', 'L']).toContain(row.size);
      expect(['free', 'pro']).toContain(row.plan);
    }
    const free = made.filter(({ plan }) => plan === 'free').length;
    expect(free).toBeGreaterThan(150);
    expect(free).toBeLessThan(200);
  });

  it('makes IBAN and card numbers that pass their checksums, also in templates', async () => {
    const made = await rows({ columns: { iban: 'finance.iban', formatted: { method: 'finance.iban', options: { formatted: true } }, card: 'finance.creditCardNumber', viaTemplate: { template: '{{finance.iban}}' }, cardTemplate: { template: '{{finance.creditCardNumber}}' } }, count: 40, seed: 11, locale: 'fr' });
    for (const row of made) {
      expect(mod97(row.iban)).toBe(1);
      expect(mod97(row.formatted.replace(/ /g, ''))).toBe(1);
      expect(row.formatted).toMatch(/^[A-Z]{2}\d{2}( [A-Z0-9]{1,4})+$/);
      expect(mod97(row.viaTemplate)).toBe(1);
      expect(luhn(row.card)).toBe(true);
      expect(luhn(row.cardTemplate)).toBe(true);
    }
  });

  it('writes csv', async () => {
    const answer = await call('fake_values', { columns: { id: { method: 'number.int', options: { min: 1, max: 9 } }, name: 'person.firstName', note: { pick: ['a, b', 'say "hi"'] } }, count: 4, seed: 1, format: 'csv' });
    expect(answer.error).toBeUndefined();
    const lines = (answer.untrusted_content as string).split('\n');
    expect(lines[0]).toBe('id,name,note');
    expect(lines).toHaveLength(5);
    expect(lines.slice(1).every((line) => /^\d,[^,]+,("a, b"|"say ""hi""")$/.test(line))).toBe(true);
    expect((answer.result as any).rows).toBe(4);
  });

  it('writes sql with the table name', async () => {
    const columns = { id: { method: 'number.int', options: { min: 1, max: 9 } }, name: { pick: ["O'Neil"] }, active: 'datatype.boolean' };
    const answer = await call('fake_values', { columns, count: 3, seed: 1, format: 'sql', table: 'public.users' });
    expect(answer.error, JSON.stringify(answer.error)).toBeUndefined();
    const sql = answer.untrusted_content as string;
    expect(sql).toMatch(/^INSERT INTO .*users.* \(.*"?id"?.*\) VALUES/);
    expect(sql).toContain("'O''Neil'");
    expect(sql.match(/O''Neil/g)).toHaveLength(3);
    expect(sql.trimEnd().endsWith(';')).toBe(true);
    expect((await call('fake_values', { columns, count: 1, format: 'sql' })).untrusted_content).toContain('fake_data');
  });

  it('says how many rows fit in one answer, and writes a new file instead', async () => {
    const big = { columns: { id: 'string.uuid', text: { method: 'lorem.sentence', options: 12 } }, seed: 1 };
    for (const format of ['json', 'csv', 'sql']) {
      const failure = await error('fake_values', { ...big, count: 1000, format });
      expect(failure.code, format).toBe('TOO_LARGE');
      const fits = Number(/at most (\d+)/.exec(failure.fix!)![1]);
      expect(fits).toBeGreaterThan(10);
      expect(fits).toBeLessThan(1000);
      const ok = await call('fake_values', { ...big, count: fits, format });
      expect(ok.error, `${format} ${fits}`).toBeUndefined();
      expect((await error('fake_values', { ...big, count: fits + 1, format })).code).toBe('TOO_LARGE');
    }
    const folder = tempFolder();
    const path = join(folder, 'rows.json');
    const saved = await call('fake_values', { ...big, count: 1000, output_path: path }, { approved: true });
    expect(saved.error).toBeUndefined();
    expect(saved.untrusted_content).toBeUndefined();
    expect(JSON.parse(readFileSync(path, 'utf8'))).toHaveLength(1000);
    expect(existsSync(path)).toBe(true);
    expect((await call('fake_values', { ...big, count: 2, output_path: path }, { approved: true })).error).toBeDefined();
  });

  it('stops values that would fill the memory', async () => {
    const answer = await call('fake_values', { columns: { text: { method: 'lorem.paragraphs', options: 1000 } }, count: 1000, output_path: join(tempFolder(), 'big.json') }, { approved: true });
    expect(answer.error?.code).toBe('TOO_LARGE');
  });

  it('names the column when Faker refuses an option', async () => {
    const failure = await error('fake_values', { columns: { age: { method: 'number.int', options: { min: 10, max: 1 } } } });
    expect(failure.code).toBe('INVALID_INPUT');
    expect(failure.message).toContain('"age"');
  });
});

describe('fake_dataset', () => {
  const dataset = async (preset: string, extra: object = {}): Promise<Row[]> => {
    const answer = await call('fake_dataset', { preset, count: 25, seed: 11, ...extra });
    expect(answer.error, JSON.stringify(answer.error)).toBeUndefined();
    return answer.untrusted_content as Row[];
  };
  const documented: Record<string, string[]> = {
    people: ['id', 'first_name', 'last_name', 'email', 'gender', 'birth_date', 'phone', 'job_title'],
    customers: ['id', 'first_name', 'last_name', 'email', 'phone', 'street', 'zip_code', 'city', 'country', 'created_at'],
    users: ['id', 'first_name', 'last_name', 'username', 'email', 'password_hash', 'role', 'created_at'],
    companies: ['id', 'name', 'industry', 'website', 'email', 'phone', 'street', 'zip_code', 'city', 'country', 'employees', 'founded_year'],
    addresses: ['id', 'street', 'zip_code', 'city', 'state', 'country', 'latitude', 'longitude'],
    products: ['id', 'sku', 'name', 'category', 'description', 'price', 'stock', 'created_at'],
    orders: ['id', 'customer_name', 'customer_email', 'status', 'ordered_at', 'product', 'quantity', 'unit_price', 'total'],
    transactions: ['id', 'booked_at', 'account_iban', 'card_number', 'type', 'counterparty', 'reference', 'amount', 'currency'],
    blog_posts: ['id', 'title', 'slug', 'author', 'published_at', 'status', 'tags', 'excerpt', 'body'],
    log_lines: ['timestamp', 'level', 'service', 'host', 'ip', 'method', 'path', 'status', 'duration_ms', 'message']
  };

  it('gives the documented columns for every preset, the same for the same seed', async () => {
    for (const [preset, names] of Object.entries(documented)) {
      const made = await dataset(preset, { count: 5 });
      expect(made, preset).toHaveLength(5);
      expect(Object.keys(made[0]), preset).toEqual(names);
      expect(await dataset(preset, { count: 5 }), preset).toEqual(made);
    }
  });

  it('builds the e-mail from the names, in any language', async () => {
    for (const locale of ['en', 'fr', 'de']) {
      for (const { first_name, last_name, email } of await dataset('people', { locale })) {
        const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
        expect(email).toMatch(/^[a-z0-9.]+@example\.(com|org|net)$/);
        expect(email.split('@')[0]).toBe(`${fold(first_name)}.${fold(last_name)}`);
      }
    }
    for (const { username, email, first_name, password_hash } of await dataset('users')) {
      expect(username.startsWith(first_name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ''))).toBe(true);
      expect(email).toContain('@example.');
      expect(password_hash).toMatch(/^\$2b\$10\$.{53}$/);
    }
    for (const { customer_name, customer_email } of await dataset('orders')) {
      const [first] = customer_name.split(' ');
      expect(customer_email.startsWith(first.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ''))).toBe(true);
    }
  });

  it('makes the order total the quantity times the unit price', async () => {
    for (const { quantity, unit_price, total } of await dataset('orders')) expect(total).toBeCloseTo(quantity * unit_price, 2);
  });

  it('gives valid IBAN and card numbers, and statuses that follow the level', async () => {
    for (const { account_iban, card_number } of await dataset('transactions', { count: 60 })) {
      expect(mod97(account_iban.replace(/\s/g, ''))).toBe(1);
      expect(luhn(card_number)).toBe(true);
    }
    for (const { level, status } of await dataset('log_lines', { count: 80 })) {
      if (level === 'ERROR') expect(status).toBeGreaterThanOrEqual(500);
      else if (level === 'WARN') expect(status).toBeGreaterThanOrEqual(400);
      else expect(status).toBeLessThan(400);
    }
  });

  it('follows the locale and the formats, and refuses an unknown preset', async () => {
    expect(await dataset('people', { locale: 'fr' })).not.toEqual(await dataset('people'));
    const csv = await call('fake_dataset', { preset: 'products', count: 3, seed: 1, format: 'csv' });
    expect(csv.error).toBeUndefined();
    expect(JSON.stringify(csv)).toContain('sku');
    const sql = await call('fake_dataset', { preset: 'products', count: 3, seed: 1, format: 'sql', table: 'shop.items' });
    expect(JSON.stringify(sql)).toContain('INSERT INTO');
    const failure = await error('fake_dataset', { preset: 'nope' });
    expect(failure.code).toBe('INVALID_INPUT');
    expect(failure.fix ?? failure.message).toContain('people');
  });

  it('takes the characters and the length of string.fromCharacters, and a ref_date that exists', async () => {
    const made = await rows({ columns: { code: { method: 'string.fromCharacters', options: { characters: 'ab', length: 6 } } }, count: 3, seed: 1 });
    for (const { code } of made) expect(code).toMatch(/^[ab]{6}$/);
    expect((await error('fake_values', { columns: { code: { method: 'string.fromCharacters', options: { length: 6 } } } })).code).toBe('INVALID_INPUT');
    expect((await error('fake_values', { columns: { at: 'date.past' }, ref_date: '2026-02-30' })).code).toBe('INVALID_INPUT');
  });
});
