import { describe, expect, it } from 'vitest';
import { MAX_BATCH, parseInput, registerCards, describeFailure, unknownOperation } from '../../src/lib/core';
import { checkArgs } from '../../src/lib/core';

const call = { operation: 'percentage', args: { percent: 15, whole: 240 } };
const parse = (value: unknown) => parseInput(JSON.stringify(value));

describe('what is sent on standard input', () => {
  it('is one call, as before', () => {
    expect(parse(call)).toEqual({ kind: 'call', ...call });
    expect(parse({ operation: 'uuid' })).toEqual({ kind: 'call', operation: 'uuid', args: {} });
    expect(() => parse({ operation: 'uuid', more: 1 })).toThrow('nothing else');
  });

  it('is a batch of 1 to 100 calls, with an id for each if wanted, and output_path', () => {
    const input = parse({ batch: [{ id: 'a', ...call }, { operation: 'uuid' }], output_path: 'C:/x.json' });
    expect(input).toEqual({
      kind: 'batch',
      outputPath: 'C:/x.json',
      items: [
        { index: 0, id: 'a', raw: { id: 'a', ...call }, call },
        { index: 1, raw: { operation: 'uuid' }, call: { operation: 'uuid', args: {} } }
      ]
    });
    expect(parse({ batch: Array.from({ length: MAX_BATCH }, () => call) })).toMatchObject({ kind: 'batch' });
  });

  it('refuses a batch of no call, of more than 100, or with other words', () => {
    for (const body of [{ batch: [] }, { batch: {} }, { batch: null }, { batch: Array.from({ length: MAX_BATCH + 1 }, () => call) }, { batch: [call], extra: 1 }, { batch: [call], output_path: 1 }, { batch: [call], operation: 'uuid' }]) {
      expect(() => parse(body), JSON.stringify(body).slice(0, 50)).toThrow();
    }
    expect(parseInput('{"batch":[]}', true)).toEqual({ kind: 'batch', items: [] });
  });

  it('keeps a call that is not well formed with its error, so that the others run', () => {
    const { items } = parse({ batch: [{ id: 'x' }, null, [call], { id: 5, ...call }, { ...call, args: [] }, { id: 'ok', ...call }] }) as { items: any[] };
    expect(items.map((item) => [item.index, item.id, item.call?.operation, item.invalid?.message])).toEqual([
      [0, 'x', undefined, expect.stringContaining('The request must be')],
      [1, undefined, undefined, expect.stringContaining('The request must be')],
      [2, undefined, undefined, expect.stringContaining('The request must be')],
      [3, undefined, undefined, 'id must be text'],
      [4, undefined, undefined, expect.stringContaining('The request must be')],
      [5, 'ok', 'percentage', undefined]
    ]);
  });

  it('refuses a field given twice also inside a batch, and half of a character', () => {
    expect(() => parseInput('{"batch":[{"operation":"a","args":{"x":1,"x":2}}]}')).toThrow(/given twice/);
    expect(() => parseInput('{"batch":[{"operation":"a","args":{"t":"\\ud800"}}]}')).toThrow(/half of a character/);
  });
});

describe('names that are known without their code', () => {
  registerCards({ percentage: { card: 'percentage percent?:num' } });
  it('gives the fields in the fix, and the close names for an unknown operation', () => {
    expect(describeFailure(new Error('x'), 'percentage')).toEqual({ operation: 'percentage', error: { code: 'INVALID_INPUT', message: 'x', fix: 'Fields: percentage percent?:num' } });
    expect(describeFailure(new Error('x'), 'other')).toEqual({ error: { code: 'INVALID_INPUT', message: 'x' } });
    expect(unknownOperation('percent_age').fix).toBe('Close names: percentage.');
  });
  it('checks the arguments against the fields of the catalog', () => {
    const fields = { percent: { type: 'number' } } as const;
    expect(() => checkArgs({ ...fields }, [], { percent: '1' })).toThrow('percent must be number');
    expect(() => checkArgs({ ...fields }, ['percent'], {})).toThrow('missing field "percent"');
    expect(() => checkArgs({ ...fields }, [], { percent: 1 })).not.toThrow();
  });
});
