import { describe, expect, it } from 'vitest';
import { buildCatalog, fileFields, readsFiles, toolDefinitions, touchesFiles } from '../../src/lib/catalog';
import type { Family, Field } from '../../src/lib/operation';
import { families } from '../../src/tools/index';

const catalog = buildCatalog(families);
const some = (name: string) => catalog.operations[name];

describe('the catalog', () => {
  it('has every operation once, in the order of the list, with its family', () => {
    expect(Object.keys(catalog.operations)).toEqual(families.flatMap(({ operations }) => operations.map(({ name }) => name)));
    expect(catalog.families).toEqual(families.map(({ id, title, operations }) => ({ id, title, operations: operations.map(({ name }) => name) })));
    for (const { id, operations } of families) for (const { name } of operations) expect(some(name).family, name).toBe(id);
  });

  it('keeps what the first process needs: the card, the fields, the example and the time limit', () => {
    expect(some('percentage')).toMatchObject({ card: 'percentage percent?:num part?:num whole?:num (exactly 2 of the 3)', hint: 'exactly 2 of the 3', required: [], example: { percent: 15, whole: 240 }, readsFiles: false });
    expect(some('percentage').slow).toBeUndefined();
    expect(some('check_prime_and_factor').slow).toBe(true);
    expect(Object.keys(some('count_text').fields).slice(0, 3)).toEqual(['text', 'path', 'encoding']);
    expect(some('format_json').fields.output_path).toMatchObject({ type: 'string' });
    // It goes through JSON as it is.
    expect(JSON.parse(JSON.stringify(catalog))).toEqual(catalog);
  });

  it('says that a call reads a file when it has a source, or a field that names a file, at any depth', () => {
    const field = (more: Field = {}): Record<string, Field> => ({ value: { type: 'string', ...more } });
    expect(readsFiles(field(), false)).toBe(false);
    expect(readsFiles(field(), true)).toBe(true);
    for (const name of ['path', 'path_b', 'paths', 'output_folder', 'output_path']) expect(readsFiles({ [name]: { type: 'string' } }, false), name).toBe(true);
    expect(readsFiles(field({ description: 'Absolute path of a file.' }), false)).toBe(true);
    expect(readsFiles(field({ description: 'Absolute paths.' }), false)).toBe(true);
    expect(readsFiles({ list: { type: 'array', items: { type: 'object', properties: { output_path: { type: 'string' } } } } }, false)).toBe(true);
    expect(readsFiles({ list: { type: 'array', items: { type: 'object', properties: { text: { type: 'string', description: 'The path of the tree is not a file' } } } } }, false)).toBe(true);
    expect(readsFiles({ list: { type: 'object', additionalProperties: { type: 'string', description: 'path' } } }, false)).toBe(true);
    expect(readsFiles({ pathology: { type: 'string', description: 'A word' } }, false)).toBe(false);
  });

  it('leaves out of the first process every operation that can name a file', () => {
    for (const [name, entry] of Object.entries(catalog.operations)) {
      const text = JSON.stringify(entry.fields);
      if (!entry.readsFiles) expect(text, name).not.toMatch(/\bpaths?\b|\bfolders?\b|output_|path_b/i);
    }
    const free = Object.values(catalog.operations).filter(({ readsFiles: reads }) => !reads).length;
    expect(free).toBeGreaterThan(40);
    expect(free).toBeLessThan(Object.keys(catalog.operations).length);
    for (const name of ['create_qr', 'read_qr', 'extract_text', 'merge_pdfs', 'checksum_file', 'find_duplicate_files', 'count_text', 'format_json']) expect(some(name).readsFiles, name).toBe(true);
  });
});

describe('the process of a call', () => {
  it('lists the fields that name a file, in doubt included', () => {
    expect(some('percentage').fileFields).toEqual([]);
    expect(some('count_text').fileFields).toEqual(['path']);
    expect(some('format_json').fileFields).toEqual(expect.arrayContaining(['path', 'output_path']));
    expect(fileFields({ text: { type: 'string' }, list: { type: 'array', items: { type: 'object', properties: { output_path: { type: 'string' } } } } })).toEqual(['list']);
    for (const [name, entry] of Object.entries(catalog.operations)) if (!entry.readsFiles) expect(entry.fileFields, name).toEqual([]);
  });
  it('sends a call to a process of its own only when it gives a file field', () => {
    expect(touchesFiles(some('percentage'), { percent: 15, whole: 240 })).toBe(false);
    expect(touchesFiles(some('count_text'), { text: 'two words' })).toBe(false);
    expect(touchesFiles(some('count_text'), { path: 'a.txt' })).toBe(true);
    expect(touchesFiles(some('format_json'), { text: '{}', output_path: 'a.json' })).toBe(true);
    expect(touchesFiles(some('create_qr'), some('create_qr').example)).toBe(true);
    // An operation that reads files and names no field of them always goes apart.
    expect(touchesFiles({ readsFiles: true, fileFields: [] }, { text: 'x' })).toBe(true);
  });
});

describe('the list of tools for other programs', () => {
  const tools = toolDefinitions(catalog);
  it('has a name, a description and the schema of the arguments for each operation', () => {
    expect(tools).toHaveLength(Object.keys(catalog.operations).length);
    const tool = tools.find(({ name }) => name === 'percentage')!;
    expect(tool).toEqual({
      name: 'percentage',
      description: expect.stringMatching(/^Calculate a percentage.* \(exactly 2 of the 3\)$/),
      input_schema: { type: 'object', properties: { percent: { type: 'number' }, part: { type: 'number' }, whole: { type: 'number' } }, additionalProperties: false }
    });
    expect(tools.find(({ name }) => name === 'convert_unit')!.input_schema.required).toEqual(['category', 'value', 'from_unit', 'to_unit']);
  });
  it('is JSON Schema only: no short form of the card, also inside lists and objects', () => {
    expect(JSON.stringify(tools)).not.toContain('"card"');
    const qr = tools.find(({ name }) => name === 'create_qr')!.input_schema.properties.codes as { items: { properties: object } };
    expect(Object.keys(qr.items.properties)).toEqual(['text', 'output_path']);
  });
  it('can be limited to some operations', () => {
    expect(toolDefinitions(catalog, ['vat', 'power']).map(({ name }) => name)).toEqual(['power', 'vat']);
  });
});

describe('a family of one operation', () => {
  it('builds', () => {
    const family: Family = { id: 'x', title: 'X', operations: [{ name: 'one', title: 'One', fields: { a: { type: 'string', card: 'short' } }, required: ['a'], example: { a: 'b' }, run: () => ({}) }] };
    expect(buildCatalog([family])).toEqual({
      families: [{ id: 'x', title: 'X', operations: ['one'] }],
      operations: { one: { family: 'x', title: 'One', card: 'one a:short', fields: { a: { type: 'string', card: 'short' } }, required: ['a'], example: { a: 'b' }, readsFiles: false, fileFields: [] } }
    });
    expect(toolDefinitions(buildCatalog([family]))[0].input_schema.properties).toEqual({ a: { type: 'string' } });
  });
});
