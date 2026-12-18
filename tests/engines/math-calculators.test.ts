// Expected values come from Python 3.12 (int, fractions, decimal, math.comb) or hand calculation.
import { describe, expect, it } from 'vitest';
import {
  arabicToRoman,
  calculateAspectRatio,
  calculateAverageStats,
  calculateExponent,
  calculateFactorial,
  calculateFractions,
  calculateGcdLcm,
  calculateLogarithm,
  calculateModulo,
  calculatePercentage,
  calculatePercentageChange,
  calculateRatio,
  calculateWeightedAverage,
  checkPrimeNumber,
  evaluateExpression,
  factorizeBigInt,
  formatCleanNumber,
  gcdNumber,
  isPrimeBigInt,
  romanToArabic,
  solveProportion,
  solveQuadratic
} from '../../vendor/jellykit/engines/math-calculators';

describe('evaluateExpression', () => {
  const value = (expression: string, angleMode?: 'DEG' | 'RAD') => evaluateExpression(expression, { angleMode }).value;

  it('rejects two adjacent numbers instead of multiplying them', () => {
    for (const bad of ['1 000 + 5', '1\u00a0000 + 5', '1\u202f000', '1.2.3', '2 3']) {
      expect(() => evaluateExpression(bad), bad).toThrow(/adjacent numbers/i);
    }
  });

  it('rejects a thousands comma inside a function call', () => {
    expect(() => evaluateExpression('max(1,000, 5)')).toThrow(/thousands/i);
    expect(value('max(1, 0, 5)')).toBe(5);
  });

  it('keeps the standard implicit multiplications', () => {
    expect(value('2(3 + 4)')).toBe(14);
    expect(value('(2)(3)')).toBe(6);
    expect(value('2pi')).toBeCloseTo(6.283185307179586, 14);
  });

  it('computes integers beyond 2^53 exactly', () => {
    const cases: Array<[string, string]> = [
      ['123456789 * 987654321', '121932631112635269'],
      ['3^40', '12157665459056928801'],
      ['9007199254740992 + 1', '9007199254740993'],
      ['9007199254740993 - 1', '9007199254740992'],
      ['9007199254740993 % 10', '3'],
      ['25!', '15511210043330985984000000'],
      ['ncr(100, 50)', '100891344545564193334812497256'],
      ['npr(20, 15)', '20274183401472000'],
      ['200! / 198!', '39800'],
      ['sqrt(81) + 123456789 * 987654321', '121932631112635278'],
      ['(-1)^9007199254740993', '-1']
    ];
    for (const [expression, exact] of cases) {
      const result = evaluateExpression(expression);
      expect(result.exact, expression).toBe(exact);
      expect(result.formatted, expression).toBe(exact);
      expect(result.value, expression).toBe(Number(exact));
    }
  });

  it('warns when value cannot hold every digit', () => {
    expect(evaluateExpression('123456789 * 987654321').warnings).toHaveLength(1);
    expect(evaluateExpression('pi * 1e20').warnings).toHaveLength(1);
    expect(evaluateExpression('pi * 1e20').exact).toBeNull();
    expect(evaluateExpression('2 + 3').warnings).toEqual([]);
  });

  it('computes decimals without binary noise', () => {
    expect(value('0.1 + 0.2')).toBe(0.3);
    expect(value('0.3 % 0.1')).toBe(0);
    expect(value('1.1^2')).toBe(1.21);
    expect(evaluateExpression('1.000000000000001 * 1').formatted).toBe('1.000000000000001');
    expect(evaluateExpression('1 / 3').exact).toBe('1/3');
  });

  it('keeps small results and snaps only trigonometric noise', () => {
    expect(value('1e-20 * 3')).toBe(3e-20);
    expect(evaluateExpression('1e-20 * 3').formatted).not.toBe('0');
    expect(value('sin(180)', 'DEG')).toBe(0);
    expect(value('cos(90)', 'DEG')).toBe(0);
    expect(value('sin(pi)', 'RAD')).toBe(0);
    expect(value('sin(100 * pi)', 'RAD')).toBe(0);
    expect(value('cos(pi / 2)', 'RAD')).toBe(0);
    expect(value('sin(1e-20)', 'RAD')).toBe(1e-20);
    expect(value('sin(-1e-18)', 'DEG')).toBeCloseTo(-1.7453292519943295e-20, 34);
    // Python: math.sin(1e16) = 0.7796880066069787
    expect(value('sin(1e16)', 'RAD')).toBeCloseTo(0.7796880066069787, 14);
  });

  it('gives exact values at the usual angles in degrees', () => {
    expect(value('sin(30)', 'DEG')).toBe(0.5);
    expect(value('cos(60)', 'DEG')).toBe(0.5);
    expect(value('tan(45)', 'DEG')).toBe(1);
    expect(value('sin(-30)', 'DEG')).toBe(-0.5);
    expect(value('cos(120)', 'DEG')).toBe(-0.5);
    expect(value('sin(30) + log10(1000)', 'DEG')).toBeCloseTo(3.5, 12);
    for (const angle of ['90', '-90', '270', '450']) expect(() => value(`tan(${angle})`, 'DEG')).toThrow(/undefined/);
    expect(() => value('tan(pi / 2)', 'RAD')).toThrow(/undefined/);
  });

  it('needs an angle mode for trigonometry, and only DEG or RAD', () => {
    for (const name of ['sin(1)', 'cos(1)', 'tan(1)', 'asin(1)', 'acos(1)', 'atan(1)']) {
      expect(() => evaluateExpression(name), name).toThrow(/angle mode/i);
    }
    expect(() => evaluateExpression('sin(1)', { angleMode: 'degrees' as never })).toThrow(/DEG.*RAD/);
    expect(value('sinh(0) + sqrt(16)')).toBe(4);
  });

  it('rejects ans unless a previous answer is given', () => {
    expect(() => evaluateExpression('ans + 1')).toThrow(/ans/);
    expect(evaluateExpression('ans * 3 + 1', { ans: 10 }).value).toBe(31);
    expect(() => evaluateExpression('ans + 1', { ans: NaN })).toThrow(/ans/);
  });

  it('answers or refuses huge ncr and npr at once', () => {
    const start = performance.now();
    expect(() => evaluateExpression('ncr(4000000000, 2000000000)')).toThrow(/too large/i);
    expect(() => evaluateExpression('npr(4000000000, 4000000000)')).toThrow(/too large/i);
    expect(evaluateExpression('ncr(4000000000, 2)').exact).toBe('7999999998000000000');
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it('reports overflow and underflow of any step', () => {
    for (const bad of ['1e-400', '1 / 2000!', '10^-400', 'exp(-1000)', 'pi^-1000', '2^99999', '1e200 * 1e200', '10^400 / pi', '0e99999']) {
      expect(() => evaluateExpression(bad), bad).toThrow();
    }
    expect(() => evaluateExpression('(-8)^0.5')).toThrow(/negative base/i);
    expect(() => evaluateExpression('0^-1')).toThrow(/zero/i);
  });

  it('stays accurate for a base close to 1 and a large exponent', () => {
    // Python decimal with 60 digits: (1 + 1e-9)^(10^9) = 2.71828182710090...
    expect(value('1.000000001^1000000000') / 2.7182818271) .toBeCloseTo(1, 12);
  });

  it('returns whole roots as whole numbers', () => {
    expect(value('root(125, 3)')).toBe(5);
    expect(value('root(-125, 3)')).toBe(-5);
    expect(value('cbrt(-27)')).toBe(-3);
    expect(evaluateExpression('sqrt(10^40)').exact).toBe('100000000000000000000');
  });

  it('rejects a double factorial, which would be read as (n!)!', () => {
    expect(() => evaluateExpression('5!!')).toThrow(/!!/);
    expect(value('(3!)!')).toBe(720);
  });

  it('rejects a decimal comma and built-in object names', () => {
    expect(() => evaluateExpression('1,5 + 2')).toThrow(/comma/i);
    expect(() => evaluateExpression('constructor')).toThrow(/Unknown identifier/);
  });

  it('keeps precedence, rounding and comparison functions', () => {
    expect(value('2 + 3 * 4^2')).toBe(50);
    expect(value('2^3^2')).toBe(512);
    expect(value('-2^2')).toBe(-4);
    expect(value('floor(-2.5) + ceil(-2.5) + round(2.5) + abs(-3) + sign(-9)')).toBe(-3 - 2 + 3 + 3 - 1);
    expect(value('min(3, pi, 2.5) + max(1, 7, 3)')).toBe(9.5);
    expect(value('-7 % 3')).toBe(-1);
    expect(value('pow(2, 10)')).toBe(1024);
    for (let k = -300; k <= 300; k += 7) expect(value(`log10(1e${k})`)).toBe(k);
    expect(() => evaluateExpression('5 % 0')).toThrow(/zero/i);
  });
});

describe('formatCleanNumber', () => {
  it('never shows a non-zero number as 0', () => {
    expect(formatCleanNumber(1e-20)).toBe('1e-20');
    expect(formatCleanNumber(1.5e-9, 6)).toBe('1.5e-9');
    expect(formatCleanNumber(0)).toBe('0');
    expect(formatCleanNumber(-0)).toBe('0');
  });

  it('shows whole numbers up to 2^53 with all their digits', () => {
    expect(formatCleanNumber(1234567890123)).toBe('1234567890123');
    expect(formatCleanNumber(-9007199254740991)).toBe('-9007199254740991');
  });
});

describe('percentages', () => {
  it('rejects an unknown mode instead of using percentBase', () => {
    expect(() => calculatePercentage('percent' as never, 15, 240)).toThrow(/mode/);
  });

  it('computes the three modes, without binary noise', () => {
    expect(calculatePercentage('percentOf', 15, 240)).toMatchObject({ primaryValue: 36, addedValue: 276, subtractedValue: 204 });
    expect(calculatePercentage('percentOf', 7, 100).primaryValue).toBe(7);
    expect(calculatePercentage('whatPercent', 7, 100).primaryValue).toBe(7);
    expect(calculatePercentage('percentBase', 36, 15).primaryValue).toBe(240);
  });

  it('rejects results outside the number range', () => {
    expect(() => calculatePercentage('percentOf', 1e200, 1e200)).toThrow(/too large/i);
    expect(() => calculatePercentage('whatPercent', 1e300, 1e-300)).toThrow(/too large/i);
    expect(() => calculatePercentage('percentOf', 1e-200, 1e-200)).toThrow(/too small/i);
    expect(() => calculatePercentageChange(1e-300, 1e300)).toThrow(/too large/i);
  });

  it('gives no multiplier and a warning for a negative start value', () => {
    const negative = calculatePercentageChange(-50, 50);
    expect(negative.percentChange).toBe(200);
    expect(negative.multiplier).toBeNull();
    expect(negative.warnings).toHaveLength(1);
    expect(calculatePercentageChange(-50, -100).multiplier).toBeNull();
  });

  it('computes a change from a positive start value', () => {
    expect(calculatePercentageChange(80, 100)).toMatchObject({
      percentChange: 25, absoluteChange: 20, multiplier: 1.25, direction: 'increase', warnings: []
    });
    // 1.1 - 1 is 0.10000000000000009 in binary
    expect(calculatePercentageChange(1, 1.1)).toMatchObject({ absoluteChange: 0.1, percentChange: 10 });
  });
});
