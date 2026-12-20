import { describe, expect, it } from 'vitest';
import { card } from '../../src/lib/operation';
import { math } from '../../src/tools/math';
import { call } from './helpers';

const result = async (operation: string, args: object) => {
  const answer = await call(operation, args);
  expect(answer.error, JSON.stringify(answer.error)).toBeUndefined();
  return answer.result as any;
};
const refusal = async (operation: string, args: object) => {
  const { error } = await call(operation, args);
  expect(error?.code).toBe('INVALID_INPUT');
  return `${error!.message} | ${error!.fix}`;
};

describe('the family', () => {
  it('has the 18 operations of the catalogue, and each example works', async () => {
    expect(math.operations.map(({ name }) => name).sort()).toEqual(
      ['aspect_ratio', 'check_prime_and_factor', 'evaluate_expression', 'factorial', 'fraction_arithmetic', 'gcd_lcm', 'logarithm', 'modulo', 'percentage', 'percentage_change', 'percentile', 'power', 'roman_numeral', 'simplify_or_split_ratio', 'solve_proportion', 'solve_quadratic', 'statistics', 'weighted_average']
    );
    for (const { name, example } of math.operations) await result(name, example);
  });
  it('keeps the cards short', () => {
    const lengths = math.operations.map((operation) => card(operation).length);
    expect(lengths.reduce((sum, length) => sum + length, 0) / lengths.length).toBeLessThanOrEqual(110);
  });
});

describe('evaluate_expression', () => {
  const value = async (expression: string, angle_mode?: string) => (await result('evaluate_expression', { expression, angle_mode })).value;
  it('computes the catalogue examples', async () => {
    expect(await value('2 + 3 * 4^2')).toBe(50);
    expect(await value('sin(30) + log10(1000)', 'degrees')).toBeCloseTo(3.5, 12);
  });
  it('keeps every digit of whole numbers, and shows no binary noise', async () => {
    expect(await value('123456789 * 987654321')).toBe('121932631112635269');
    expect(await value('0.1 + 0.2')).toBe(0.3);
    expect(await value('10^-20')).toBe(1e-20);
    expect(await value('1e21 + 1')).toBe('1000000000000000000001');
    expect((await call('evaluate_expression', { expression: '123456789 * 987654321' })).warnings).toBeUndefined();
    expect(await result('evaluate_expression', { expression: '1/3' })).toEqual({ value: 0.333333333333333, fraction: '1/3' });
  });
  it('says when digits are lost', async () => {
    expect((await call('evaluate_expression', { expression: '10^20/3' })).warnings).toEqual([expect.stringContaining('15 significant digits')]);
    expect((await call('evaluate_expression', { expression: 'exp(50)' })).warnings).toEqual([expect.stringContaining('not exact')]);
  });
  it('gives true zeros for angles, in both modes', async () => {
    expect(await value('sin(180)', 'degrees')).toBe(0);
    expect(await value('sin(pi)', 'radians')).toBe(0);
    expect(await value('sin(pi/2)', 'radians')).toBe(1);
    expect(await value('1e-15 * 1')).toBe(1e-15);
  });
  it('asks for the angle mode', async () => {
    for (const expression of ['sin(30)', '2cos(1)', 'ATAN (1)', 'atan(1)']) expect(await refusal('evaluate_expression', { expression })).toContain('angle_mode: degrees or radians');
    expect(await value('sinh(0)')).toBe(0);
  });
  it('refuses what could be read in two ways', async () => {
    expect(await refusal('evaluate_expression', { expression: '1 000 + 5' })).toContain('adjacent numbers');
    expect(await refusal('evaluate_expression', { expression: '12,5 * 2' })).toContain('comma');
    expect(await refusal('evaluate_expression', { expression: 'max(12,5)' })).toContain('decimal comma');
    expect(await value('max(12, 5)')).toBe(12);
    for (const expression of ['200 * 10%', '10% * 200', '(10%) * 200', '200 + 10% + 5']) expect(await refusal('evaluate_expression', { expression }), expression).toContain('modulo');
    expect(await refusal('evaluate_expression', { expression: 'ans + 1' })).toContain('ans');
    expect(await refusal('evaluate_expression', { expression: '1/0' })).toContain('zero');
    await refusal('evaluate_expression', { expression: 'ncr(1e15, 5e14)' });
    await refusal('evaluate_expression', { expression: '2^2000' });
  });
  it('says how it reads a point before three digits, which can be a thousands separator', async () => {
    const said = [expect.stringContaining('1.250 is one and a quarter')];
    expect(await call('evaluate_expression', { expression: '1.000 + 5' })).toMatchObject({ result: { value: 6 }, assumptions: said });
    expect(await call('modulo', { dividend: '1.000', divisor: 3 })).toMatchObject({ result: { remainder: 1 }, assumptions: said });
    expect(await call('fraction_arithmetic', { left: '12.500', operator: '+', right: '1' })).toMatchObject({ result: { decimal: 13.5 }, assumptions: said });
    for (const expression of ['0.125 * 8', '1.25 + 5', '1.2345 + 1', '1250.125 + 1']) expect((await call('evaluate_expression', { expression })).assumptions, expression).toBeUndefined();
  });
  it('states the conventions that the expression depends on, and no others', async () => {
    const conventions = async (expression: string, angle_mode?: string) => (await call('evaluate_expression', { expression, angle_mode })).assumptions;
    expect(await conventions('2 + 3 * 4^2')).toBeUndefined();
    expect(await conventions('5 - 2^2')).toBeUndefined();
    expect(await conventions('cos(60)', 'degrees')).toEqual(['Angles are in degrees.']);
    expect(await conventions('7 % 3')).toEqual([expect.stringContaining('not a percentage')]);
    expect(await conventions('log(100)')).toEqual([expect.stringContaining('base 10')]);
    expect(await conventions('round(2.5)')).toEqual([expect.stringContaining('away from zero')]);
    expect(await conventions('3 * -2^2')).toEqual([expect.stringContaining('-2^2 is -4')]);
    expect(await conventions('-sqrt(4)^2')).toEqual([expect.stringContaining('-2^2 is -4')]);
    expect(await conventions('2^3^2')).toEqual([expect.stringContaining('2^(3^2)')]);
    expect(await conventions('1/2pi')).toEqual([expect.stringContaining('(1/2)*pi')]);
    expect(await conventions('2pi')).toBeUndefined();
    expect(await value('-2^2')).toBe(-4);
    expect(await value('2^3^2')).toBe(512);
  });
});

describe('percentages and ratios', () => {
  it('finds the third of percent, part and whole', async () => {
    const all = { percent: 15, part: 36, whole: 240, whole_plus_part: 276, whole_minus_part: 204 };
    expect(await result('percentage', { percent: 15, whole: 240 })).toEqual(all);
    expect(await result('percentage', { part: 36, whole: 240 })).toEqual(all);
    expect(await result('percentage', { percent: 15, part: 36 })).toEqual(all);
    expect((await result('percentage', { percent: 5.5, whole: 1.1 })).part).toBe(0.0605);
  });
  it('needs exactly two of them', async () => {
    for (const args of [{}, { percent: 15 }, { percent: 15, part: 36, whole: 240 }]) expect(await refusal('percentage', args)).toContain('exactly two');
    await refusal('percentage', { part: 1, whole: 0 });
    await refusal('percentage', { percent: 1e300, whole: 1e300 });
  });
  it('computes a change', async () => {
    expect(await result('percentage_change', { from: 80, to: 100 })).toEqual({ change_percent: 25, absolute_change: 20, multiplier: 1.25 });
    const negative = await call('percentage_change', { from: -50, to: 50 });
    expect(negative.result).toEqual({ change_percent: 200, absolute_change: 100 });
    expect(negative.warnings).toEqual([expect.stringContaining('negative')]);
    await refusal('percentage_change', { from: 0, to: 5 });
  });
  it('finds and scales a format', async () => {
    expect(await result('aspect_ratio', { width: 1920, height: 1080, target_width: 1280 })).toMatchObject({ ratio: '16:9', common_format: '16:9 Widescreen', scaled_width: 1280, scaled_height: 720 });
    expect(await result('aspect_ratio', { width: 1920, height: 1080, target_height: 720 })).toMatchObject({ scaled_width: 1280, scaled_height: 720 });
    const screen = await call('aspect_ratio', { width: 1366, height: 768, target_width: 1000 });
    expect(screen.result).toMatchObject({ ratio: '683:384', common_format: '16:9 Widescreen (approximate)' });
    expect((screen.result as any).scaled_height).toBeCloseTo(562.225475841874, 10);
    expect(screen.assumptions).toEqual([expect.stringContaining('whole pixels')]);
    expect(await result('aspect_ratio', { width: 100, height: 17 })).not.toHaveProperty('common_format');
  });
  it('refuses two targets, a target of 0 and too many decimals', async () => {
    expect(await refusal('aspect_ratio', { width: 16, height: 9, target_width: 4, target_height: 3 })).toContain('only one');
    await refusal('aspect_ratio', { width: 16, height: 9, target_width: 0 });
    expect(await refusal('aspect_ratio', { width: 1.23456, height: 1 })).toContain('decimals');
  });
  it('simplifies and splits a ratio', async () => {
    const split = await call('simplify_or_split_ratio', { a: 4, b: 6, total_to_split: 100 });
    expect(split.result).toEqual({ ratio: '2 : 3', a_divided_by_b: 0.666666666666667, percent_a: 40, percent_b: 60, share_a: 40, share_b: 60 });
    expect(split.assumptions).toEqual([expect.stringContaining('not rounded')]);
    expect(await result('simplify_or_split_ratio', { a: 0.3, b: 0.1 })).toMatchObject({ ratio: '3 : 1', a_divided_by_b: 3 });
    expect(await refusal('simplify_or_split_ratio', { a: 0.00001, b: 1 })).toContain('decimals');
    await refusal('simplify_or_split_ratio', { a: 1, b: 1, total_to_split: 0 });
  });
  it('solves a/b = c/d', async () => {
    expect(await result('solve_proportion', { solve_for: 'd', a: 3, b: 4, c: 9 })).toEqual({ d: 12, equation: '3 / 4 = 9 / 12' });
    expect(await result('solve_proportion', { solve_for: 'a', b: 4, c: 9, d: 12 })).toMatchObject({ a: 3 });
    expect(await result('solve_proportion', { solve_for: 'b', a: 3, c: 9, d: 12 })).toMatchObject({ b: 4 });
    expect(await result('solve_proportion', { solve_for: 'c', a: 3, b: 4, d: 12 })).toMatchObject({ c: 9 });
  });
  it('needs exactly the three other terms, and no zero below a line', async () => {
    expect(await refusal('solve_proportion', { solve_for: 'd', a: 3, b: 4 })).toContain('exactly a, b, c');
    expect(await refusal('solve_proportion', { solve_for: 'd', a: 3, b: 4, c: 9, d: 1 })).toContain('exactly a, b, c');
    await refusal('solve_proportion', { solve_for: 'a', b: 0, c: 1, d: 2 });
    await refusal('solve_proportion', { solve_for: 'd', a: 1, b: 2, c: 0 });
    await refusal('solve_proportion', { solve_for: 'D', a: 3, b: 4, c: 9 });
  });
});

describe('whole numbers and fractions', () => {
  it('raises to a power with every digit', async () => {
    expect(await result('power', { base: 2, exponent: 10 })).toEqual({ value: 1024 });
    expect(await result('power', { base: 3, exponent: 40 })).toEqual({ value: '12157665459056928801' });
    expect(await result('power', { base: 0.1, exponent: 3 })).toEqual({ value: 0.001 });
    expect(await result('power', { base: 3, exponent: -1 })).toEqual({ value: 0.333333333333333, fraction: '1/3' });
    expect(await refusal('power', { base: -8, exponent: 0.5 })).toContain('no real result');
    expect(await refusal('power', { base: 10, exponent: -400 })).toContain('too small');
    expect(await refusal('power', { base: 10, exponent: 400 })).toContain('too large');
  });
  it('computes factorials', async () => {
    expect(await result('factorial', { n: 20 })).toEqual({ value: '2432902008176640000', digits: 19, trailing_zeros: 4 });
    expect(await result('factorial', { n: 30 })).toMatchObject({ digits: 33, approximately: '2.652529 × 10^32' });
    expect(await result('factorial', { n: 0 })).toMatchObject({ value: 1 });
    for (const n of [-1, 1.5, 1001]) await refusal('factorial', { n });
  });
  it('computes with fractions', async () => {
    expect(await result('fraction_arithmetic', { left: '1/2', operator: '+', right: '1/3' })).toEqual({ fraction: '5/6', decimal: 0.833333333333333 });
    expect(await result('fraction_arithmetic', { left: '1 1/2', operator: '/', right: '0.75' })).toEqual({ fraction: '2', decimal: 2 });
    expect(await result('fraction_arithmetic', { left: '1/4', operator: '-', right: '2' })).toEqual({ fraction: '-7/4', mixed_number: '-1 3/4', decimal: -1.75 });
    expect((await call('fraction_arithmetic', { left: '1 200/365', operator: '*', right: '1' })).warnings).toEqual([expect.stringContaining('mixed number')]);
    for (const left of ['0,75', '1/0', '1 000/3', 'x']) await refusal('fraction_arithmetic', { left, operator: '+', right: '1' });
    await refusal('fraction_arithmetic', { left: '1', operator: 'x', right: '1' });
    await refusal('fraction_arithmetic', { left: '1', operator: '/', right: '0' });
  });
  it('finds divisors and multiples', async () => {
    expect(await result('gcd_lcm', { integers: [48, 180] })).toEqual({ gcd: 12, lcm: 720, coprime: false });
    expect(await result('gcd_lcm', { integers: [1, 500, '300'] })).toEqual({ gcd: 1, lcm: 1500, coprime: true });
    expect(await result('gcd_lcm', { integers: ['18446744073709551616', '1180591620717411303424'] })).toMatchObject({ gcd: '18446744073709551616', lcm: '1180591620717411303424' });
    for (const integers of [[4], ['1,000', 5], ['1 000', 5], [1.5, 3], [1e21, 5], ['', 5]]) await refusal('gcd_lcm', { integers });
  });
  it('divides with a remainder, and names the conventions when they differ', async () => {
    const negative = await call('modulo', { dividend: '-7', divisor: '3' });
    expect(negative.result).toEqual({ truncated: { quotient: -2, remainder: -1 }, floored: { quotient: -3, remainder: 2 }, euclidean_remainder: 2, divisible: false });
    expect(negative.assumptions).toEqual([expect.stringContaining('Excel MOD')]);
    expect(await result('modulo', { dividend: 7, divisor: -3 })).toMatchObject({ truncated: { quotient: -2, remainder: 1 }, floored: { quotient: -3, remainder: -2 }, euclidean_remainder: 1 });
    expect(await result('modulo', { dividend: 0.3, divisor: '0.1' })).toEqual({ quotient: 3, remainder: 0, divisible: true });
    expect(await result('modulo', { dividend: '100000000000000000003', divisor: 10 })).toMatchObject({ quotient: '10000000000000000000', remainder: 3 });
    for (const dividend of ['0x10', '1,5', '', '1e3']) await refusal('modulo', { dividend, divisor: 3 });
    await refusal('modulo', { dividend: 1, divisor: 0 });
  });
  it('factors numbers that the old code called prime', async () => {
    expect(await result('check_prime_and_factor', { integer: '318665857834031151167461' })).toMatchObject({
      is_prime: false,
      factors: [{ prime: 399165290221, power: 1 }, { prime: 798330580441, power: 1 }],
      divisor_count: 4
    });
    expect(await result('check_prime_and_factor', { integer: '4611685975477714963' })).toMatchObject({ factorization: '2147483629 × 2147483647' });
  });
  it('checks small and special numbers', async () => {
    expect(await result('check_prime_and_factor', { integer: 12 })).toEqual({
      is_prime: false,
      factorization: '2^2 × 3',
      factors: [{ prime: 2, power: 2 }, { prime: 3, power: 1 }],
      divisor_count: 6,
      divisors: [1, 2, 3, 4, 6, 12],
      previous_prime: 11,
      next_prime: 13
    });
    expect(await result('check_prime_and_factor', { integer: '7' })).toEqual({ is_prime: true, previous_prime: 5, next_prime: 11 });
    for (const integer of [1, 0, -7]) expect(await call('check_prime_and_factor', { integer })).toMatchObject({ result: { is_prime: false }, assumptions: [expect.stringContaining('from 2')] });
    for (const integer of [7.5, '1 000', 'x', '1'.repeat(25)]) await refusal('check_prime_and_factor', { integer });
  });
  it('converts Roman numerals', async () => {
    expect(await result('roman_numeral', { value: 'MCMXCIV' })).toEqual({ number: 1994 });
    expect(await result('roman_numeral', { value: 1994 })).toEqual({ roman: 'MCMXCIV' });
    expect(await result('roman_numeral', { value: '14' })).toEqual({ roman: 'XIV' });
    expect(await call('roman_numeral', { value: 5000 })).toMatchObject({ result: { roman: '(V)' }, assumptions: [expect.stringContaining('1,000')] });
    expect(await result('roman_numeral', { value: '(V)I' })).toEqual({ number: 5001 });
    expect(await refusal('roman_numeral', { value: 'IIII' })).toContain('IV');
    for (const value of ['12a', '1 994', '', 0, -5, 'ABC']) await refusal('roman_numeral', { value });
  });
});

describe('logarithms and equations', () => {
  it('gives whole logarithms without noise', async () => {
    expect(await result('logarithm', { value: 1000, base: 10 })).toEqual({ logarithm: 3, base: 10 });
    expect(await result('logarithm', { value: 125, base: 5 })).toMatchObject({ logarithm: 3 });
    expect((await result('logarithm', { value: 2, base: 'e' })).logarithm).toBeCloseTo(0.693147180559945, 14);
    expect((await result('logarithm', { value: 7, base: 3 })).logarithm).toBeCloseTo(1.77124374916142, 13);
    for (const args of [{ value: 0, base: 10 }, { value: 5, base: 1 }, { value: 5, base: '10' }, { value: 5, base: -2 }]) await refusal('logarithm', args);
  });
  it('solves quadratic equations', async () => {
    expect(await call('solve_quadratic', { a: 1, b: -3, c: 2 })).toMatchObject({ result: { kind: 'two real roots', roots: [2, 1], discriminant: 1, vertex: { x: 1.5, y: -0.25 } }, assumptions: [expect.stringContaining('ax^2')] });
    expect(await result('solve_quadratic', { a: 1, b: 2, c: 1 })).toMatchObject({ kind: 'one double root', roots: [-1] });
    expect(await result('solve_quadratic', { a: 1, b: 2, c: 5 })).toMatchObject({ roots: [], complex_roots: [{ real: -1, imaginary: 2 }, { real: -1, imaginary: -2 }] });
    expect(await call('solve_quadratic', { a: 0, b: 2, c: -4 })).toMatchObject({ result: { kind: 'linear equation', roots: [2] }, assumptions: [expect.stringContaining('bx + c')] });
    await refusal('solve_quadratic', { a: 0, b: 0, c: 1 });
  });
  it('keeps small roots', async () => {
    const tiny = (await result('solve_quadratic', { a: 1, b: 0, c: -1e-13 })).roots.sort((x: number, y: number) => x - y);
    expect(tiny[1] / Math.sqrt(1e-13)).toBeCloseTo(1, 12);
    expect(tiny[0]).toBe(-tiny[1]);
    expect((await result('solve_quadratic', { a: 1, b: -1e8, c: 1 })).roots).toEqual([100000000, 1e-8]);
  });
});

describe('series of numbers', () => {
  const series = [2, 4, 4, 4, 5, 5, 7, 9];
  it('describes a series', async () => {
    expect(await result('statistics', { values: [1, 2, 3, 10] })).toMatchObject({ mean: 4, median: 2.5 });
    const found = await result('statistics', { values: series });
    expect(found).toMatchObject({ count: 8, sum: 40, mean: 5, median: 4.5, modes: [4], min: 2, max: 9, range: 7, population_std_dev: 2, population_variance: 4, q1: 4, q3: 5.5, outliers: [9], skewness: 0.65625, excess_kurtosis: -0.21875 });
    expect(found.sample_std_dev).toBeCloseTo(Math.sqrt(32 / 7), 12);
    expect(found.sample_variance).toBeCloseTo(32 / 7, 12);
    expect(found.geometric_mean).toBeCloseTo((2 * 4 * 4 * 4 * 5 * 5 * 7 * 9) ** (1 / 8), 9);
    expect(found).not.toHaveProperty('histogram');
  });
  it('names its conventions', async () => {
    const { assumptions } = await call('statistics', { values: series });
    expect(assumptions!.join(' ')).toMatch(/n - 1.*linear interpolation.*population values/);
  });
  it('shows exact sums, and no sample deviation for one value', async () => {
    expect(await result('statistics', { values: [0.1, 0.2] })).toMatchObject({ sum: 0.3, mean: 0.15 });
    expect(await result('statistics', { values: [9.5, 0.5] })).toMatchObject({ sum: 10 });
    expect(await result('statistics', { values: [9007199254740991, 9007199254740990] })).toMatchObject({ sum: '18014398509481981', max: 9007199254740991 });
    expect((await result('statistics', { values: Array(30).fill(1 / 7) })).sum).toBe(4.28571428571429);
    const single = await result('statistics', { values: [5] });
    expect(single).toMatchObject({ mean: 5, population_std_dev: 0, modes: [] });
    expect(single).not.toHaveProperty('sample_std_dev');
  });
  it('refuses texts, empty lists and sums out of range', async () => {
    for (const values of [[], ['1,5'], [1, null], [1e308, 1e308]]) await refusal('statistics', { values });
  });
  it('cuts long lists of modes and says so', async () => {
    const pairs = Array.from({ length: 60 }, (_, i) => [i, i]).flat();
    const answer = await call('statistics', { values: pairs });
    expect((answer.result as any).modes).toHaveLength(20);
    expect(answer.warnings).toEqual(['Only the first 20 of 60 modes are shown.']);
  });
  it('finds percentiles', async () => {
    const values = [15, 20, 35, 40, 50];
    expect(await call('percentile', { values, percentile: 40 })).toMatchObject({ result: { value: 29, percentile: 40, method: 'linear' }, assumptions: [expect.stringContaining('PERCENTILE.INC')] });
    expect(await call('percentile', { values, percentile: 40, method: 'nearest_position' })).toMatchObject({ result: { value: 35 }, assumptions: [expect.stringContaining('nearest-rank')] });
    expect(await result('percentile', { values, percentile: 40, method: 'lower' })).toMatchObject({ value: 20 });
    expect(await result('percentile', { values, percentile: 40, method: 'higher' })).toMatchObject({ value: 35 });
    expect(await result('percentile', { values, percentile: 40, method: 'midpoint' })).toMatchObject({ value: 27.5 });
  });
  it('ranks a score', async () => {
    const answer = await call('percentile', { values: [1, 2, 2, 3], score: 2 });
    expect(answer.result).toEqual({ percentile_rank: 50, percent_below: 25, count_below: 1, count_equal: 2, count: 4 });
    expect(answer.assumptions).toEqual([expect.stringContaining('mid-rank')]);
  });
  it('refuses unclear percentile requests', async () => {
    const values = [1, 2];
    for (const args of [{ values }, { values, percentile: 5, score: 1 }, { values, score: 1, method: 'linear' }, { values, percentile: 101 }, { values, percentile: 5, method: 'nearest' }, { values: [], percentile: 5 }]) {
      await refusal('percentile', args);
    }
  });
  it('weights an average', async () => {
    const items = [{ value: 80, weight: 3 }, { value: 90, weight: 1 }];
    const plain = await call('weighted_average', { items });
    expect(plain.result).toEqual({ weighted_average: 82.5, unweighted_average: 85, total_weight: 4, count: 2 });
    expect(plain).not.toHaveProperty('untrusted_content');
    expect((await call('weighted_average', { items: [{ ...items[0], label: 'Maths' }, items[1]] })).untrusted_content).toEqual([
      { label: 'Maths', value: 80, weight: 3, weight_percent: 75, contribution: 60 },
      { label: '', value: 90, weight: 1, weight_percent: 25, contribution: 22.5 }
    ]);
    for (const wrong of [[], [{ value: 1 }], [{ value: 1, weight: -1 }], [{ value: 1, weight: 0 }], [{ value: 1, weight: 1, coef: 2 }]]) await refusal('weighted_average', { items: wrong });
  });
});
