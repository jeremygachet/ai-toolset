import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import * as engine from '../../vendor/jellykit/engines/random-engine';

describe('random values', () => {
  const numbers = (options: Partial<Parameters<typeof engine.generateRandomNumbers>[0]>) =>
    engine.generateRandomNumbers({ min: 1, max: 6, allowDuplicates: true, ...options });

  it('returns for a range above 2^32, within the range', () => {
    // In a child process, because the unfixed code never returns.
    const url = new URL('../../vendor/jellykit/engines/random-engine.ts', import.meta.url).href;
    const code = `const e = await import(${JSON.stringify(url)}); console.log(JSON.stringify(Array.from({ length: 50 }, () => e.cryptoRandomInt(0, 2 ** 40))));`;
    const out = execFileSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', timeout: 10_000 });
    const drawn: number[] = JSON.parse(out);
    expect(drawn.every((n) => Number.isInteger(n) && n >= 0 && n <= 2 ** 40)).toBe(true);
    // The chance that 50 draws all stay below 2^32 is (1/256)^50.
    expect(Math.max(...drawn)).toBeGreaterThan(2 ** 32);
  }, 15_000);

  it('includes both ends and nothing outside', () => {
    expect([...new Set(Array.from({ length: 500 }, () => engine.cryptoRandomInt(1, 6)))].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(engine.cryptoRandomInt(5, 5)).toBe(5);
    expect(engine.cryptoRandomInt(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER)).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('rejects reversed, fractional, unsafe and too wide bounds', () => {
    expect(() => engine.cryptoRandomInt(6, 1)).toThrow(/minimum.*maximum/i);
    expect(() => engine.cryptoRandomInt(1.5, 6)).toThrow(/whole/i);
    expect(() => engine.cryptoRandomInt(0, 2 ** 53)).toThrow(/whole/i);
    expect(() => engine.cryptoRandomInt(0, 2 ** 48 - 1)).toThrow(/apart/i);
    expect(engine.cryptoRandomInt(0, 2 ** 48 - 2)).toBeLessThanOrEqual(2 ** 48 - 2);
  });

  it('defaults to one whole number', () => {
    const drawn = numbers({});
    expect(drawn).toHaveLength(1);
    expect(Number.isInteger(drawn[0])).toBe(true);
  });

  it('rejects a minimum above the maximum', () => {
    expect(() => numbers({ min: 6, max: 1 })).toThrow(/minimum.*maximum/i);
  });

  it('rejects bounds with more decimals than asked for', () => {
    expect(() => numbers({ min: 1.5 })).toThrow(/decimals/i);
    expect(() => numbers({ min: 0.15, max: 1, decimals: 1 })).toThrow(/decimals/i);
    expect(() => numbers({ min: 0, max: 2 ** 53, decimals: 0 })).toThrow(/large/i);
    expect(() => numbers({ min: 0, max: 1e12, decimals: 6 })).toThrow(/large|apart/i);
  });

  it('names the decimals when they make the range too wide', () => {
    for (const allowDuplicates of [true, false]) {
      // 2^48 - 1 = 281474976710655, divided by 10^6.
      expect(() => numbers({ min: 0, max: 300_000_000, decimals: 6, allowDuplicates })).toThrow(/6 decimals.*281474976\.710655 apart.*fewer decimals/);
      expect(numbers({ min: 0, max: 281_474_976, decimals: 6, allowDuplicates })).toHaveLength(1);
    }
    expect(() => numbers({ min: 0, max: 2 ** 48 })).toThrow(/281474976710655 apart.*smaller range/);
  });

  it('rejects counts and decimals that are out of range or not whole', () => {
    for (const count of [0, 501, 2.5, NaN]) expect(() => numbers({ count }), String(count)).toThrow(/count/i);
    for (const decimals of [-1, 7, 1.5, NaN]) expect(() => numbers({ decimals }), String(decimals)).toThrow(/decimals/i);
    expect(() => numbers({ sortOrder: 'up' as 'asc' })).toThrow(/sort/i);
  });

  it('keeps decimal draws inside the range and on the asked decimals', () => {
    const drawn = numbers({ min: 0.07, max: 0.11, decimals: 2, count: 500 });
    expect([...new Set(drawn)].sort()).toEqual([0.07, 0.08, 0.09, 0.1, 0.11]);
  });

  it('gives every unique decimal, or an error when there are too few', () => {
    for (let i = 0; i < 20; i++) {
      expect(numbers({ min: 0, max: 1, decimals: 1, count: 11, allowDuplicates: false, sortOrder: 'asc' })).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]);
    }
    expect(() => numbers({ min: 0, max: 1, decimals: 1, count: 12, allowDuplicates: false })).toThrow(/12.*11/);
  });

  it('gives unique numbers from a wide range', () => {
    expect(new Set(numbers({ min: -1e12, max: 1e12, count: 500, allowDuplicates: false })).size).toBe(500);
  });

  it('rolls the catalogue example', () => {
    const roll = engine.rollDiceExpression('3d6+2');
    expect(roll.rolls).toHaveLength(3);
    expect(roll.rolls.every((r) => r >= 1 && r <= 6)).toBe(true);
    expect(roll).toMatchObject({ minPossible: 5, maxPossible: 20, total: roll.rolls.reduce((a, b) => a + b, 2) });
  });

  it('rejects a dice modifier that cannot be added exactly', () => {
    expect(() => engine.rollDiceExpression('1d6+9007199254740993')).toThrow(/modifier/i);
    expect(() => engine.rollDiceExpression('1d6+9007199254740991')).toThrow(/modifier/i);
    expect(() => engine.rollDiceExpression('1d6-9007199254740993')).toThrow(/modifier/i);
  });

  it('rejects several dice groups and digits separated by a space', () => {
    expect(() => engine.rollDiceExpression('2d6+1d4')).toThrow(/dice notation/);
    expect(() => engine.rollDiceExpression('1 2d6')).toThrow(/dice notation/);
    expect(() => engine.rollDiceExpression('2d1 0')).toThrow(/dice notation/);
    expect(engine.rollDiceExpression(' 2D6 + 1 ').expression).toBe('2d6+1');
  });

  it('rejects blank items and returns the others untrimmed', () => {
    for (const items of [['A', '  '], ['', 'B'], []]) expect(() => engine.pickRandomItems(items, 1)).toThrow(/item/i);
    expect(engine.pickRandomItems([' A '], 1)).toEqual([' A ']);
  });

  it('picks one item by default, shuffles the whole list, and rejects bad counts', () => {
    expect(engine.pickRandomItems(['A', 'B', 'C'])).toHaveLength(1);
    expect(engine.pickRandomItems(['A', 'B', 'C'], 3).sort()).toEqual(['A', 'B', 'C']);
    expect(engine.pickRandomItems(['A', 'B'], 200, true)).toHaveLength(200);
    for (const count of [0, 201, 1.5, NaN]) expect(() => engine.pickRandomItems(['A', 'B', 'C'], count, true), String(count)).toThrow(/count/i);
    expect(() => engine.pickRandomItems(['A', 'B'], 3)).toThrow(/3 unique/);
  });

  it('gives one name by default and rejects bad counts and styles', () => {
    // FIRST_NAMES_NEUTRAL, copied from the source list.
    const neutral = ['Avery', 'Rowan', 'Quinn', 'Jordan', 'Sage', 'Kai', 'Morgan', 'Ellis', 'Dakota', 'Reese', 'Taylor', 'Devon', 'Phoenix', 'River', 'Skyler', 'Emerson', 'Finley', 'Hayden', 'Remy', 'Blake'];
    expect(engine.generateRandomNames({})).toHaveLength(1);
    const names = engine.generateRandomNames({ count: 100, style: 'neutral', includeLastName: false });
    expect(names.every((n) => neutral.includes(n.fullName))).toBe(true);
    for (const count of [0, 101, 2.5, NaN]) expect(() => engine.generateRandomNames({ count }), String(count)).toThrow(/count/i);
    for (const style of ['female', 'toString']) expect(() => engine.generateRandomNames({ count: 1, style: style as 'any' })).toThrow(/style/i);
  });

  it('rejects bad colour counts and modes', () => {
    for (const count of [0, 25, 2.5, NaN]) expect(() => engine.generateRandomColors(count), String(count)).toThrow(/count/i);
    expect(() => engine.generateRandomColors(1, 'neon' as 'random')).toThrow(/mode/i);
  });

  it('gives pastel colours whose hex equals the rgb value', () => {
    for (const c of engine.generateRandomColors(24, 'pastel')) {
      expect(c.hex).toMatch(/^#[0-9A-F]{6}$/);
      expect([1, 3, 5].map((i) => parseInt(c.hex.slice(i, i + 2), 16))).toEqual([c.r, c.g, c.b]);
      expect(c.l).toBeGreaterThanOrEqual(75);
      expect(c.l).toBeLessThanOrEqual(90);
    }
  });
});
