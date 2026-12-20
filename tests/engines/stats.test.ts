import { describe, expect, it } from 'vitest';
import * as engine from '../../vendor/jellykit/engines/stats';

describe('statistics', () => {
  const { computeDescriptiveStats, computePercentile, computePercentileRank } = engine;

  it('gives the worked examples', () => {
    expect(computeDescriptiveStats([1, 2, 3, 10])).toMatchObject({ mean: 4, median: 2.5 });
    const res = computeDescriptiveStats([2, 4, 4, 4, 5, 5, 7, 9])!;
    expect(res).toMatchObject({ mean: 5, median: 4.5, modes: [4], populationStdDev: 2, q1: 4, q3: 5.5 });
    expect(res.sampleStdDev).toBeCloseTo(2.138089935299395, 12); // Python statistics.stdev
    expect(res.skewness).toBeCloseTo(0.65625, 12); // population formulas, Python fractions
    expect(res.excessKurtosis).toBeCloseTo(-0.21875, 12);
  });

  it('adds without losing small values', () => {
    expect(computeDescriptiveStats([1e16, 1, -1e16])).toMatchObject({ sum: 1 });
    expect(computeDescriptiveStats([0.1, 0.2, 0.3])).toMatchObject({ sum: 0.6, mean: 0.2 });
  });

  it('rounds once, at the end, for values near and beyond 2^53', () => {
    // Expected values: Python fractions.Fraction and statistics.
    const big = computeDescriptiveStats([9007199254740992, 1])!;
    expect(big.sumText).toBe('9007199254740993'); // no JavaScript number holds this total
    const close = computeDescriptiveStats([4532015112830366, 4532015112830367, 4532015112830369])!;
    expect(close).toMatchObject({ sampleVariance: 2.3333333333333335, sumOfSquares: 4.666666666666667, sumText: '13596045338491102' });
    expect(close.populationVariance).toBe(1.5555555555555556);
    expect(close.skewness).toBeCloseTo(0.38180177, 7); // the same as for 0, 1, 3
    const pair = [9007199254740991, 9007199254740990];
    expect(computeDescriptiveStats(pair)).toMatchObject({ sampleVariance: 0.5, populationVariance: 0.25, sumText: '18014398509481981' });
  });

  it('gives decimal results without binary noise', () => {
    expect(computePercentile([0.1, 0.2], 50)).toBe(0.15);
    expect(computePercentile([0.1, 0.7], 30)).toBe(0.28);
    expect(computePercentile([0.1, 0.2], 50, 'midpoint')).toBe(0.15);
    expect(computeDescriptiveStats([0.1, 0.3])).toMatchObject({ sumText: '0.4', range: 0.2, midrange: 0.2, median: 0.2, q1: 0.15, q3: 0.25, iqr: 0.1, lowerFence: 0, upperFence: 0.4 });
  });

  it('decides from exact values what is an outlier', () => {
    // Python fractions: q1 = ...0.125, q3 = ...0.175, iqr = 0.05, fences at ...0.05 and ...0.25.
    expect(computeDescriptiveStats([1000000000000000.2, 1000000000000000.1])).toMatchObject({ iqr: 0.05, outliers: [] });
    // By hand: q1 = 2, q3 = 4, fences at -1 and 7. A value on the fence is inside.
    expect(computeDescriptiveStats([1, 2, 3, 4, 7])).toMatchObject({ lowerFence: -1, upperFence: 7, outliers: [] });
    expect(computeDescriptiveStats([1, 2, 3, 4, 7.000001])!.outliers).toEqual([7.000001]);
  });

  it('fails when a value or a total is not finite', () => {
    expect(() => computeDescriptiveStats([1, NaN])).toThrow(/finite/);
    expect(() => computeDescriptiveStats([1, Infinity])).toThrow(/finite/);
    expect(() => computeDescriptiveStats([1.7e308, 1.7e308])).toThrow(/too large/);
    expect(() => computeDescriptiveStats([1e200, -1e200])).toThrow(/too large/);
    expect(() => computeDescriptiveStats([1e-200, 2e-200])).toThrow(/too small/);
  });

  it('has no sample deviation for a single value', () => {
    expect(computeDescriptiveStats([5])).toMatchObject({ sampleStdDev: null, populationStdDev: 0 });
  });

  it('fails on a percentile outside 0 to 100', () => {
    for (const p of [-1, 100.5, NaN]) expect(() => computePercentile([1, 2], p)).toThrow(/0 to 100/);
    expect(() => computePercentile([1, 2], 50, 'nearest_position' as never)).toThrow(/nearest_position/);
    expect(() => computePercentile([], 50)).toThrow(/at least one/);
    expect(() => computePercentile([1, NaN], 50)).toThrow(/finite/);
  });

  it('interpolates exactly and does not slip to the next position', () => {
    const data = [15, 20, 35, 40, 50];
    expect(computePercentile(data, 40)).toBe(29);
    expect(computePercentile(data, 40, 'nearest')).toBe(35);
    const hundred = Array.from({ length: 101 }, (_, i) => i);
    for (const method of ['linear', 'nearest', 'lower', 'higher', 'midpoint'] as const) {
      expect(computePercentile(hundred, 28, method)).toBe(28);
    }
    expect(computePercentile([-1.7e308, 1.7e308], 50)).toBe(0);
  });

  it('ranks a score, and fails without values or score', () => {
    expect(computePercentileRank([15, 20, 35, 40, 50], 35)).toMatchObject({ rankInclusive: 50, rankExclusive: 40 });
    expect(() => computePercentileRank([], 1)).toThrow(/at least one/);
    expect(() => computePercentileRank([1], NaN)).toThrow(/finite/);
  });
});
