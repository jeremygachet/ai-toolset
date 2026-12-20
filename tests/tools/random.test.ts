import { describe, expect, it } from 'vitest';
import { call } from './helpers';

const result = async (operation: string, args: object) => {
  const answer = await call(operation, args);
  expect(answer.error).toBeUndefined();
  return answer.result as Record<string, any>;
};
const error = async (operation: string, args: object) => {
  const answer = await call(operation, args);
  expect(answer.result, JSON.stringify(args)).toBeUndefined();
  return answer.error!;
};

describe('random_numbers', () => {
  it('draws whole numbers with both bounds', async () => {
    const answer = await call('random_numbers', { min: 1, max: 6, count: 500 });
    const { numbers } = answer.result as { numbers: number[] };
    expect(numbers).toHaveLength(500);
    expect([...new Set(numbers)].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(answer.assumptions).toEqual([expect.stringContaining('1 and 6')]);
    expect((await result('random_numbers', { min: 3, max: 3 })).numbers).toEqual([3]);
  });
  it('draws decimals inside the range, unique and sorted on request', async () => {
    const { numbers } = await result('random_numbers', { min: 0.1, max: 0.5, decimals: 1, count: 5, unique: true, sort: 'asc' });
    expect(numbers).toEqual([0.1, 0.2, 0.3, 0.4, 0.5]);
    expect((await result('random_numbers', { min: 1, max: 4, count: 4, unique: true, sort: 'desc' })).numbers).toEqual([4, 3, 2, 1]);
  });
  it('ends for ranges above 2^32', async () => {
    const { numbers } = await result('random_numbers', { min: 0, max: 2 ** 40, count: 20 });
    for (const number of numbers) expect(Number.isInteger(number) && number >= 0 && number <= 2 ** 40).toBe(true);
  });
  it('refuses instead of adjusting', async () => {
    expect((await error('random_numbers', { min: 6, max: 1 })).message).toContain('minimum');
    expect((await error('random_numbers', { min: 1.5, max: 6 })).message).toContain('decimals');
    expect((await error('random_numbers', { min: 1, max: 3, count: 4, unique: true })).message).toContain('unique');
    expect((await error('random_numbers', { min: 0, max: 2 ** 50 })).message).toContain('apart');
    for (const wrong of [{ count: 0 }, { count: 501 }, { count: 1.5 }, { decimals: 7 }, { sort: 'up' }]) expect((await error('random_numbers', { min: 1, max: 6, ...wrong })).code).toBe('INVALID_INPUT');
  });
});

describe('roll_dice', () => {
  it('rolls and adds', async () => {
    for (let i = 0; i < 30; i++) {
      const { rolls, total, ...rest } = await result('roll_dice', { notation: '3d6+2' });
      expect(rolls).toHaveLength(3);
      for (const roll of rolls) expect([1, 2, 3, 4, 5, 6]).toContain(roll);
      expect(total).toBe(rolls[0] + rolls[1] + rolls[2] + 2);
      expect(rest).toEqual({ notation: '3d6+2', modifier: 2, lowest_possible: 5, highest_possible: 20 });
    }
    expect((await result('roll_dice', { notation: 'd20' })).rolls).toHaveLength(1);
  });
  it('refuses other notations', async () => {
    for (const notation of ['2d6+1d4', '6', '0d6', '2d1', '201d6', '1d6+99999999999999999999', '']) expect((await error('roll_dice', { notation })).code, notation).toBe('INVALID_INPUT');
  });
});

describe('pick_items', () => {
  const picked = (answer: Awaited<ReturnType<typeof call>>) => (answer.untrusted_content as { picked: string[] }).picked;
  it('shuffles, and picks one by default', async () => {
    expect(picked(await call('pick_items', { items: ['A', 'B', 'C'], count: 3 })).sort()).toEqual(['A', 'B', 'C']);
    const one = await call('pick_items', { items: [' Zoé '] });
    expect(one.result).toEqual({ drawn: 1, from: 1 });
    expect(picked(one)).toEqual([' Zoé ']);
    expect(picked(await call('pick_items', { items: ['A'], count: 3, allow_repeats: true }))).toEqual(['A', 'A', 'A']);
  });
  it('warns about an item that is there twice', async () => {
    expect((await call('pick_items', { items: ['A', 'A', 'B'] })).warnings).toEqual([expect.stringContaining('more than once')]);
  });
  it('refuses blank items, empty lists and too many draws', async () => {
    expect((await error('pick_items', { items: ['A', ' '] })).message).toContain('Item 2');
    expect((await error('pick_items', { items: [] })).code).toBe('INVALID_INPUT');
    expect((await error('pick_items', { items: ['A'], count: 2 })).message).toContain('2');
    expect((await error('pick_items', { items: ['A'], count: 201, allow_repeats: true })).code).toBe('INVALID_INPUT');
  });
});

describe('random_names', () => {
  const NEUTRAL = ['Avery', 'Rowan', 'Quinn', 'Jordan', 'Sage', 'Kai', 'Morgan', 'Ellis', 'Dakota', 'Reese', 'Taylor', 'Devon', 'Phoenix', 'River', 'Skyler', 'Emerson', 'Finley', 'Hayden', 'Remy', 'Blake'];
  it('makes names of the style asked for', async () => {
    const { names } = await result('random_names', { count: 5, style: 'neutral', include_last_name: false });
    expect(names).toHaveLength(5);
    for (const name of names) expect(NEUTRAL).toContain(name);
    expect((await result('random_names', {})).names).toEqual([expect.stringMatching(/^\S+ \S+$/)]);
    expect((await result('random_names', { include_handle: true })).names).toEqual([{ name: expect.any(String), handle: expect.stringMatching(/^@[a-z]+\.[a-z]+\d{2,3}$/) }]);
  });
  it('refuses an unknown style and a wrong count', async () => {
    for (const args of [{ style: 'french' }, { count: 101 }, { count: 2.5 }]) expect((await error('random_names', args)).code).toBe('INVALID_INPUT');
  });
});

describe('random_colors', () => {
  it('gives the same colour in each form', async () => {
    const { colors } = await result('random_colors', { count: 5, mode: 'pastel' });
    expect(colors).toHaveLength(5);
    for (const { hex, rgb, hsl } of colors) {
      expect(hex).toMatch(/^#[0-9A-F]{6}$/);
      expect(rgb).toBe(`rgb(${[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(', ')})`);
      const lightness = Number(/ (\d+)%\)$/.exec(hsl)![1]);
      expect(lightness).toBeGreaterThanOrEqual(75);
      expect(lightness).toBeLessThanOrEqual(90);
    }
    expect((await result('random_colors', {})).colors).toHaveLength(1);
  });
  it('refuses an unknown mode and more than 24', async () => {
    expect((await error('random_colors', { mode: 'neon' })).message).toContain('pastel');
    expect((await error('random_colors', { count: 25 })).code).toBe('INVALID_INPUT');
  });
});

describe('uuid', () => {
  it('makes v4 values', async () => {
    const { uuids } = await result('uuid', { version: 'v4', count: 3 });
    expect(new Set(uuids).size).toBe(3);
    for (const uuid of uuids) expect(uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect((await result('uuid', {})).uuids).toHaveLength(1);
  });
  it('makes v7 values in rising order, and other forms', async () => {
    const { uuids } = await result('uuid', { version: 'v7', count: 500 });
    expect(uuids).toEqual([...new Set<string>(uuids)].sort());
    expect(uuids[0]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7/);
    expect((await result('uuid', { format: 'no_hyphens' })).uuids[0]).toMatch(/^[0-9a-f]{32}$/);
    expect((await result('uuid', { format: 'urn' })).uuids[0]).toMatch(/^urn:uuid:[0-9a-f-]{36}$/);
  });
  it('refuses more than 500 instead of returning 500', async () => {
    expect((await error('uuid', { count: 501 })).message).toContain('500');
    expect((await error('uuid', { version: 'v1' })).message).toContain('v4');
  });
});

describe('values that are too long for one answer', () => {
  it('says how many fit', async () => {
    for (const [operation, args] of [['uuid', { format: 'urn' }], ['nanoid', { size: 128 }]] as const) {
      const { code, fix } = await error(operation, { ...args, count: 500 });
      expect(code).toBe('TOO_LARGE');
      const count = Number(/at most (\d+)/.exec(fix!)![1]);
      expect(Object.values(await result(operation, { ...args, count }))[0]).toHaveLength(count);
    }
  });
});

describe('nanoid', () => {
  it('makes values of the size and alphabet asked for', async () => {
    const { ids } = await result('nanoid', { count: 2, size: 21 });
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9_-]{21}$/);
    expect((await result('nanoid', { alphabet: 'hex_upper', size: 64 })).ids[0]).toMatch(/^[0-9A-F]{64}$/);
    expect((await result('nanoid', { alphabet: 'no_lookalikes', size: 128 })).ids[0]).not.toMatch(/[0O1Il]/);
    expect((await result('nanoid', { alphabet: 'custom', custom_alphabet: 'xy', size: 8 })).ids[0]).toMatch(/^[xy]{8}$/);
  });
  it('warns when values repeat because few are possible', async () => {
    expect((await call('nanoid', { alphabet: 'custom', custom_alphabet: 'ab', size: 1, count: 3 })).warnings).toEqual([expect.stringContaining('same')]);
  });
  it('refuses instead of adjusting', async () => {
    expect((await error('nanoid', { custom_alphabet: 'abc' })).message).toContain('go together');
    expect((await error('nanoid', { alphabet: 'custom' })).message).toContain('go together');
    expect((await error('nanoid', { alphabet: 'custom', custom_alphabet: 'aab' })).message).toContain('repeated');
    expect((await error('nanoid', { alphabet: 'custom', custom_alphabet: 'aé' })).message).toContain('ASCII');
    for (const args of [{ size: 129 }, { size: 0 }, { count: 501 }, { alphabet: 'emoji' }]) expect((await error('nanoid', args)).code).toBe('INVALID_INPUT');
  });
});
