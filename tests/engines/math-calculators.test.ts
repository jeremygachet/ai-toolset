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
  convertNumberToWords,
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

  it('rejects thousands commas in min() and max() when other commas are followed by a space', () => {
    for (const bad of ['max(1,500, 2,300)', 'min(1,234, 2)', 'max(2, 1,500.5)', 'max(3, min(1,234, 2))']) {
      expect(() => evaluateExpression(bad), bad).toThrow(/thousands/i);
    }
  });

  it('rejects possible decimal commas in min() and max() when other commas are followed by a space', () => {
    // With decimal commas the first means 13.7
    for (const bad of ['max(12,5, 13,7)', 'min(12,5, 13)', 'max(13, 12,5)', 'max(2, -0,5)', 'max(1, min(2,5, 3))']) {
      expect(() => evaluateExpression(bad), bad).toThrow(/decimal point/);
    }
    for (const [expression, expected] of [
      ['max(12.5, 13.7)', 13.7], ['max(12,5,13,7)', 13], ['min(12, 5, 13, 7)', 5], ['max(1.5,2.5, 2)', 2.5], ['max(3,-5, 2)', 3], ['max(pow(2,3), 5)', 8], ['min(max(2,5), 7)', 5]
    ] as const) {
      expect(value(expression), expression).toBe(expected);
    }
  });

  it('does not take the exponent of a number for the start of grouped thousands', () => {
    for (const [expression, expected] of [['max(1e-3,500, 2)', 500], ['min(2.5e-3,100, 7)', 0.0025], ['max(1e+3,500, 2)', 1000]] as const) {
      expect(evaluateExpression(expression), expression).toMatchObject({ value: expected, warnings: [] });
    }
    expect(evaluateExpression('max(1e-3,500)').warnings).toEqual([]);
    // Here e is the constant, so 3,500 could be 3500
    expect(() => evaluateExpression('max(e-3,500, 2)')).toThrow(/thousands/i);
  });

  it('warns when a comma in min() or max() could group thousands', () => {
    expect(evaluateExpression('max(1,500)').warnings.join()).toMatch(/"1,500".*two arguments/);
    for (const fine of ['max(1, 500)', 'max(1500, 2300)', 'max(0,500)', 'max(1,50)', 'max(1000,500)', 'max(pow(2,100), 3)', 'ncr(10,2)']) {
      expect(evaluateExpression(fine).warnings.join(), fine).not.toMatch(/two arguments/);
    }
    expect(value('max(1, 500)')).toBe(500);
    expect(value('max(pow(2,100), 3)')).toBe(2 ** 100);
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

  it('stays accurate for a negative base close to -1, with the sign of the exact exponent', () => {
    // Python decimal, 80 digits
    expect(value('(-1.000000001)^1000000000') / 2.7182818270999043).toBeCloseTo(1, 12);
    expect(value('(-1.000000001)^1000000001') / -2.7182818298181861).toBeCloseTo(1, 12);
    expect(value('(-1.0000001)^10000000') / 2.718281692544966).toBeCloseTo(1, 12);
    // 9007199254740993 is odd; as a double it becomes the even 9007199254740992
    expect(value('(-0.9999999999999999)^9007199254740993') / -0.4062770652213174).toBeCloseTo(1, 12);
    expect(() => value('(-1.5)^(9007199254740993 + 1/2)')).toThrow(/negative base/i);
    expect(() => value('(-0.9999999999999999)^(9007199254740992.5)')).toThrow(/negative base/i);
    expect(value('(-8)^3')).toBe(-512);
  });

  it('stays accurate where a function magnifies the rounding of its argument', () => {
    // Python decimal, 80 digits
    const cases: Array<[string, number]> = [
      ['ln(1.000000001)', 9.9999999950000000033e-10],
      ['ln(0.999999999)', -1.0000000005000000003e-9],
      ['log10(1.000000001)', 4.3429448168610458e-10],
      ['log(0.999999999)', -4.3429448212039907e-10],
      ['log2(1.000000001)', 1.4426950401676159e-9],
      ['acosh(1.000000001)', 4.4721359546269014e-5],
      ['atanh(0.999999999999)', 14.162084148243997],
      ['atanh(-0.999999999999)', -14.162084148243997]
    ];
    for (const [expression, expected] of cases) expect(value(expression) / expected, expression).toBeCloseTo(1, 13);
    expect(value('ln(1)')).toBe(0);
    expect(value('acosh(1)')).toBe(0);
    expect(() => value('ln(0)')).toThrow(/x > 0/);
    expect(() => value('acosh(0.9999999999999999999)')).toThrow(/x >= 1/);
    expect(() => value('atanh(1)')).toThrow(/-1 < x < 1/);
    const angles: Array<[string, 'DEG' | 'RAD', number]> = [
      ['cos(89.9999999999)', 'DEG', 1.7453292519943296e-12],
      ['tan(89.9999999999)', 'DEG', 572957795130.8232],
      ['sin(180.0000000001)', 'DEG', -1.7453292519943296e-12],
      ['cos(-269.9999999999)', 'DEG', -1.7453292519943296e-12],
      ['sin(3.14159265358979)', 'RAD', 3.2384626433832795e-15],
      ['tan(1.5707963267948)', 'RAD', 10349906393588.6805],
      ['acos(0.9999999999999)', 'RAD', 4.4721359549996167e-7],
      ['acos(0.9999999999999)', 'DEG', 2.5623451563018588e-5]
    ];
    for (const [expression, mode, expected] of angles) expect(value(expression, mode) / expected, expression).toBeCloseTo(1, 13);
    expect(value('asin(1)', 'DEG')).toBe(90);
    expect(value('acos(0.5)', 'DEG')).toBeCloseTo(60, 12);
    expect(value('acos(-1)', 'DEG')).toBe(180);
  });

  it('returns whole roots as whole numbers', () => {
    expect(value('root(125, 3)')).toBe(5);
    expect(value('root(-125, 3)')).toBe(-5);
    expect(value('cbrt(-27)')).toBe(-3);
    expect(evaluateExpression('sqrt(10^40)').exact).toBe('100000000000000000000');
  });

  it('rounds halves away from zero, as Excel ROUND does', () => {
    const cases: Array<[string, number]> = [
      ['round(-2.5)', -3], ['round(2.5)', 3], ['round(-0.5)', -1], ['round(-2.4)', -2], ['round(-2.6)', -3],
      // exp(0) is a rounded number, so these use the floating-point branch
      ['round(-2.5 * exp(0))', -3], ['round(2.5 * exp(0))', 3], ['round(-2.4 * exp(0))', -2]
    ];
    for (const [expression, expected] of cases) expect(value(expression), expression).toBe(expected);
    expect(Object.is(value('round(-0.2 * exp(0))'), 0)).toBe(true);
  });

  it('warns when a step magnifies the rounding of an earlier one', () => {
    const cases: Array<[string, 'DEG' | 'RAD']> = [
      ['sqrt(10^10+1)-10^5', 'DEG'],
      ['-10^5+sqrt(10^10+1)', 'DEG'],
      ['sqrt(10^20+1)-10^10', 'DEG'],
      ['exp(1e-10)-1', 'DEG'],
      ['ln(sqrt(1.000000001))', 'DEG'],
      ['log(sqrt(1.000000001))', 'DEG'],
      ['sqrt(1.000000002)^1000000000', 'DEG'],
      ['pow(sqrt(1.000000002), 1000000000)', 'DEG'],
      ['root(sqrt(1.000000002), 0.000000001)', 'DEG'],
      ['acosh(sqrt(1.000000000001))', 'DEG'],
      ['atanh(sqrt(0.999999999999))', 'DEG'],
      ['acos(sqrt(0.999999999999))', 'DEG'],
      ['asin(sqrt(0.999999999999999))', 'DEG'],
      ['sin(pi * 1.0000001)', 'RAD'],
      ['tan(pi * 0.5000001)', 'RAD'],
      ['cos(pi * 10^9)', 'RAD'],
      ['pi * 10^10 % 1', 'DEG']
    ];
    for (const [expression, angleMode] of cases) {
      const { warnings } = evaluateExpression(expression, { angleMode });
      expect(warnings, expression).toHaveLength(1);
      expect(warnings[0], expression).toMatch(/first digits/);
    }
  });

  it('warns when floor, ceil, round or % gets a rounded number next to a step', () => {
    // sqrt(3)^2 is exactly 3, but 2.9999999999999996 in floating point
    for (const expression of ['floor(sqrt(3)^2)', 'ceil(sqrt(2)^2)', 'round(sqrt(3)^2 / 2)', 'sqrt(3)^2 % 3']) {
      expect(evaluateExpression(expression).warnings.join(), expression).toMatch(/one step/);
    }
  });

  it('warns when the rounding has already moved a number onto the step', () => {
    // Python: len(str(n)) 15, math.isqrt 999999999 and 10^9, int.bit_length 50; tanh(20) < 1; 10^9 - 5e-10 modulo 10 is almost 10
    for (const expression of [
      'floor(log(999999999999999)) + 1', 'floor(sqrt(10^18 - 1))', 'ceil(sqrt(10^18 + 1))', 'floor(log2(2^50 - 1)) + 1',
      'floor(cbrt(10^18 - 1))', 'floor((10^18 - 1)^0.5)', 'floor(tanh(20))', 'round(sqrt(10^18 - 1) / 10^9 / 2)', 'sqrt(10^18 - 1) % 10'
    ]) {
      expect(evaluateExpression(expression).warnings.join(), expression).toMatch(/one step/);
    }
  });

  it('warns when a rounded number is used where only a whole number is valid', () => {
    // log(999999999999999) is 14.9999999999999996: no factorial, combination, or real power of a negative number
    for (const expression of [
      'log(999999999999999)!', 'ncr(log(999999999999999), 2)', 'npr(20, log(999999999999999))',
      '(-2)^log(999999999999999)', 'pow(-2, log(999999999999999))', 'root(-8, log(999999999999999))'
    ]) {
      expect(evaluateExpression(expression).warnings.join(), expression).toMatch(/used as a whole number/);
    }
  });

  it('keeps whole logarithms, roots and powers exact, without a warning', () => {
    const cases: Array<[string, number]> = [
      ['floor(log(1000)) + 1', 4], ['floor(log10(10^15)) + 1', 16], ['ceil(log(0.001))', -3], ['floor(log2(2^50)) + 1', 51], ['ceil(log2(1/8))', -3],
      ['floor(ln(1))', 0], ['floor(sqrt(10^18))', 1e9], ['floor(cbrt(10^18))', 1e6], ['floor(100^0.5)', 10], ['floor(1000^(1/3))', 10],
      ['ceil(8^(-1/3) * 4)', 2], ['ceil(10 * cbrt(0.001))', 1], ['floor(root(-27, 3))', -3], ['32^0.4', 4], ['log(1000)!', 6], ['ncr(log2(32), 2)', 10],
      ['(-2)^log(1000)', -8], ['log(1000) % 3', 0], ['floor(floor(pi))', 3], ['floor(pi) % 3', 0], ['floor(pi)!', 6], ['ceil(round(100 * sqrt(2)))', 141]
    ];
    for (const [expression, expected] of cases) {
      const { value, warnings } = evaluateExpression(expression);
      expect(value, expression).toBe(expected);
      expect(warnings, expression).toEqual([]);
    }
  });

  it('gives no warning when the rounding stays small', () => {
    const fine = [
      'sqrt(2) * 3 + 1', 'pi * 10^6', 'sin(pi)', 'sin(100 * pi)', 'cos(pi / 2)', 'tan(pi / 4)', 'floor(pi * 10^6)', 'floor(log10(1000)) + 1',
      'round(100 * sqrt(2)) / 100', 'ln(10)', 'log2(pi)', 'asin(sqrt(0.5))', 'acos(sqrt(0.5))', 'exp(1)^20', '100 * 1.05^(1/12) - 100',
      'pi % 1', 'cosh(1) - sinh(1)', '1.000000001^1000000000', 'ln(1.000000001)', '1 / 3 - 0.3333333333', 'sqrt(16) - 4', 'max(pi, e)'
    ];
    for (const expression of fine) expect(evaluateExpression(expression, { angleMode: 'RAD' }).warnings, expression).toEqual([]);
  });

  it('stays accurate for a root of a number close to 1 with a degree below 1', () => {
    // Python decimal, 60 digits: 1.000000001^(10^9)
    expect(value('root(1.000000001, 0.000000001)') / 2.718281827099902).toBeCloseTo(1, 12);
    expect(value('root(3, 0.5)')).toBe(9);
    expect(value('root(0, 0.5)')).toBe(0);
    expect(value('root(1024, 10)')).toBe(2);
  });

  it('rejects a double factorial, which would be read as (n!)!', () => {
    expect(() => evaluateExpression('5!!')).toThrow(/!!/);
    expect(value('(3!)!')).toBe(720);
  });

  it('rejects a decimal comma and built-in object names', () => {
    expect(() => evaluateExpression('1,5 + 2')).toThrow(/comma/i);
    expect(() => evaluateExpression('constructor')).toThrow(/Unknown identifier/);
  });

  it('rejects a percentage in front of + or -, which would be read as modulo', () => {
    const spaced = ['200 * 10 % + 5', '200 * 10\u00a0% + 5', '200 * 10\u202f% + 5', '200 - 10 % - 5', '200 - 10 % \u2212 5', '7 % -3'];
    for (const bad of ['200 * 10% + 5', '50%-10', '(5)% - 1', ...spaced]) {
      expect(() => evaluateExpression(bad), bad).toThrow(/modulo/);
    }
    expect(value('7 % (-3)')).toBe(1);
    expect(value('-7 % 3 + 5')).toBe(4);
    expect(value('7%3')).toBe(1);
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

  it('keeps the digits of a small number', () => {
    expect(formatCleanNumber(1 / 3e8)).toBe('3.33333333e-9');
    expect(formatCleanNumber(1 / 3e5, 6)).toBe('0.00000333333');
    expect(formatCleanNumber(-1 / 3e5, 6)).toBe('-0.00000333333');
    expect(formatCleanNumber(0.1 + 0.2)).toBe('0.3');
    expect(formatCleanNumber(1 / 3)).toBe('0.3333333333');
    expect(formatCleanNumber(0.00005)).toBe('0.00005');
    expect(evaluateExpression('pi / 10^9').formatted).toBe('3.14159265e-9');
    // ln(1 + 1e-6) = 1e-6 - 5e-13 + 3.3e-19
    expect(evaluateExpression('ln(1.000001)').formatted).toBe('9.999995e-7');
    expect(calculateFractions('1/30000000', '1', '*').percent).toBe('0.00000333333%');
    expect(calculateFractions('1/300000000', '1', '*').decimal).toBe('3.33333333e-9');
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

describe('calculateAspectRatio', () => {
  it('rejects two targets and a target that is not above 0', () => {
    expect(() => calculateAspectRatio(1920, 1080, { targetWidth: 1280, targetHeight: 100 })).toThrow(/only one/i);
    expect(() => calculateAspectRatio(1920, 1080, { targetWidth: 0 })).toThrow(/above 0/);
    expect(() => calculateAspectRatio(1920, 1080, { targetHeight: -5 })).toThrow(/above 0/);
    expect(() => calculateAspectRatio(1920, 1080, { targetWidth: NaN })).toThrow(/above 0/);
  });

  it('rejects more than 3 decimals instead of rounding them', () => {
    expect(() => calculateAspectRatio(1.0004, 1)).toThrow(/3 decimals/);
    expect(() => calculateAspectRatio(1e-7, 1)).toThrow(/3 decimals/);
    expect(calculateAspectRatio(1.234, 1).simplified).toBe('617:500');
    expect(calculateAspectRatio(1.5, 1).simplified).toBe('3:2');
  });

  it('rejects a ratio with parts beyond 2^53', () => {
    expect(() => calculateAspectRatio(1e300, 7)).toThrow(/too large/i);
  });

  it('scales, and says whether the common ratio is exact', () => {
    expect(calculateAspectRatio(1920, 1080, { targetWidth: 1280 })).toMatchObject({
      simplified: '16:9', scaledWidth: 1280, scaledHeight: 720, commonMatchIsExact: true
    });
    expect(calculateAspectRatio(1366, 768)).toMatchObject({
      simplified: '683:384', commonMatch: '16:9 Widescreen', commonMatchIsExact: false
    });
    expect(calculateAspectRatio(1920, 1080, { targetWidth: null, targetHeight: 720 }).scaledWidth).toBe(1280);
    expect(calculateAspectRatio(1000, 37).commonMatchIsExact).toBe(false);
  });

  it('recognises an exact common ratio between decimal sizes', () => {
    const formats = [[16, 9], [16, 10], [4, 3], [3, 2], [21, 9], [1, 1], [9, 16], [4, 5]];
    for (const [w, h] of formats) {
      for (let k = 1; k <= 400; k++) {
        const result = calculateAspectRatio(Number(`${w * k}e-1`), Number(`${h * k}e-1`));
        expect(result.commonMatchIsExact, `${w * k}:${h * k} / 10`).toBe(true);
        expect(result.decimalRatio).toBe(w / h);
      }
    }
    // The two sides differ by 1, but their ratio rounds to 1
    expect(calculateAspectRatio(9007199254740991, 9007199254740990).commonMatchIsExact).toBe(false);
  });
});

describe('calculateRatio', () => {
  it('rejects more than 4 decimals instead of rounding them, even to 0', () => {
    expect(() => calculateRatio(0.00001, 1)).toThrow(/4 decimals/);
    expect(() => calculateRatio(1.23456, 1)).toThrow(/4 decimals/);
    expect(calculateRatio(0.0001, 1).simplifiedLabel).toBe('1 : 10000');
    expect(() => calculateRatio(1e300, 7)).toThrow(/too large/i);
  });

  it('divides the decimals as they are written', () => {
    expect(calculateRatio(0.3, 0.1)).toMatchObject({ simplifiedLabel: '3 : 1', decimalValue: 3 });
    expect(calculateRatio(0.7, 0.1).decimalValue).toBe(7);
    expect(calculateRatio(1, 3).decimalValue).toBe(1 / 3);
  });

  it('rejects a total that is not a number above 0', () => {
    for (const total of [0, -10, NaN, Infinity]) expect(() => calculateRatio(4, 6, total), String(total)).toThrow(/above 0/);
  });

  it('simplifies and splits without rounding the shares', () => {
    expect(calculateRatio(4, 6, 100)).toMatchObject({ simplifiedLabel: '2 : 3', shareA: 40, shareB: 60, percentA: 40, percentB: 60 });
    expect(calculateRatio(1, 2, 10).shareA).toBe(10 / 3);
    expect(calculateRatio(1, 2).shareA).toBeNull();
    expect(calculateRatio(0.1, 0.2, 0.3)).toMatchObject({ shareA: 0.1, shareB: 0.2 });
  });
});

describe('solveProportion', () => {
  it('rejects an unknown target instead of solving for D', () => {
    expect(() => solveProportion('d' as never, { a: 3, b: 4, c: 9, d: 5 })).toThrow(/A, B, C or D/);
  });

  it('rejects a zero denominator, given or solved', () => {
    expect(() => solveProportion('A', { a: 0, b: 0, c: 5, d: 3 })).toThrow(/B.*0/);
    expect(() => solveProportion('B', { a: 1, b: 0, c: 5, d: 0 })).toThrow(/D.*0/);
    expect(() => solveProportion('B', { a: 0, b: 0, c: 5, d: 3 })).toThrow(/B.*0/);
    expect(() => solveProportion('C', { a: 1, b: 2, c: 0, d: 0 })).toThrow(/D.*0/);
    expect(() => solveProportion('D', { a: 1, b: 0, c: 5, d: 0 })).toThrow(/B.*0/);
    expect(() => solveProportion('D', { a: 1, b: 2, c: 0, d: 0 })).toThrow(/D.*0/);
  });

  it('solves each term and ignores the value sent for the unknown', () => {
    expect(solveProportion('D', { a: 3, b: 4, c: 9, d: 0 }).solvedValue).toBe(12);
    expect(solveProportion('A', { a: NaN, b: 4, c: 9, d: 12 }).solvedValue).toBe(3);
    expect(solveProportion('B', { a: 3, b: 0, c: 9, d: 12 }).solvedValue).toBe(4);
    expect(solveProportion('C', { a: 3, b: 4, c: 0, d: 12 }).solvedValue).toBe(9);
    expect(solveProportion('A', { a: 1, b: 4, c: 0, d: 12 }).solvedValue).toBe(0);
    expect(() => solveProportion('D', { a: 1e-200, b: 1e200, c: 1, d: 0 })).toThrow(/too large/i);
  });
});

describe('gcdNumber', () => {
  it('rejects decimals instead of rounding them', () => {
    expect(() => gcdNumber(1.5, 3)).toThrow(/whole/i);
    expect(gcdNumber(48, 180)).toBe(12);
  });
});

describe('calculateExponent', () => {
  it('explains a negative base with a fractional exponent', () => {
    expect(() => calculateExponent(-8, 0.5)).toThrow(/negative base/i);
    expect(calculateExponent(-1.000000001, 1e9).value / 2.7182818270999043).toBeCloseTo(1, 12);
    expect(() => calculateExponent(10, 400)).toThrow(/too large/i);
  });

  it('returns every digit of a whole result', () => {
    expect(calculateExponent(3, 40)).toMatchObject({ exact: '12157665459056928801', formatted: '12157665459056928801', value: 3 ** 40 });
    expect(calculateExponent(-3, 41).exact).toBe('-36472996377170786403');
    expect(calculateExponent(2, 10)).toMatchObject({ value: 1024, exact: '1024', warnings: [] });
    expect(calculateExponent(3, 40).warnings).toHaveLength(1);
  });

  it('claims no exact result for a base that a number cannot hold exactly', () => {
    expect(calculateExponent(2 ** 60, 2)).toMatchObject({ exact: null, value: 2 ** 120 });
    expect(calculateExponent(2 ** 60, 2).warnings).toHaveLength(1);
    expect(() => calculateExponent(-1, 2 ** 53 + 2)).toThrow(/exponent/i);
  });

  it('reports underflow instead of 0', () => {
    expect(() => calculateExponent(10, -400)).toThrow(/too small/i);
    expect(() => calculateExponent(0.5, 1e6)).toThrow(/too small/i);
    expect(calculateExponent(0, 5).value).toBe(0);
  });

  it('gives the reciprocal of the exact power', () => {
    for (let n = 2; n <= 200; n++) expect(calculateExponent(n, -1).reciprocal, String(n)).toBe(n);
    expect(calculateExponent(4, 0.5).reciprocal).toBe(0.5);
  });

  it('computes decimal and negative powers without binary noise', () => {
    expect(calculateExponent(1.1, 2).value).toBe(1.21);
    expect(calculateExponent(2, -2).value).toBe(0.25);
    expect(calculateExponent(2, 0.5).value).toBe(Math.SQRT2);
    expect(calculateExponent(2, 0.5).exact).toBeNull();
    expect(calculateExponent(10, -323).reciprocal).toBeNull();
  });
});

describe('calculateFactorial', () => {
  it('rounds the scientific form instead of cutting it', () => {
    // 30! = 265252859812191058636308480000000, 22! = 1124000727777607680000
    expect(calculateFactorial(30).scientific).toBe('2.652529 × 10^32');
    expect(calculateFactorial(22).scientific).toBe('1.124001 × 10^21');
    expect(calculateFactorial(5).scientific).toBe('1.2 × 10^2');
    expect(calculateFactorial(10).scientific).toBe('3.6288 × 10^6');
  });

  it('gives the exact value, digits and trailing zeros', () => {
    expect(calculateFactorial(20)).toMatchObject({ exact: '2432902008176640000', digitCount: 19, trailingZeros: 4 });
  });
});

describe('calculateLogarithm', () => {
  it('returns whole results for exact powers', () => {
    for (let k = -300; k <= 300; k++) expect(calculateLogarithm(Number(`1e${k}`), 10).result, `1e${k}`).toBe(k);
    for (let k = -1000; k <= 1000; k++) expect(calculateLogarithm(2 ** k, 2).result, `2^${k}`).toBe(k);
    expect(calculateLogarithm(125, 5).result).toBe(3);
    expect(calculateLogarithm(0.008, 5).result).toBe(-3);
    expect(calculateLogarithm(243, 3).result).toBe(5);
    expect(calculateLogarithm(1000, 0.1).result).toBe(-3);
    expect(calculateLogarithm(1, 7).result).toBe(0);
  });

  it('computes other bases, including e', () => {
    // Python: math.log(50, 7) = 2.0103821378018543
    expect(calculateLogarithm(50, 7).result).toBeCloseTo(2.0103821378018543, 14);
    expect(calculateLogarithm(10, Math.E).result).toBe(2.302585092994046);
    expect(calculateLogarithm(1e300, 1.0000001).result).toBeGreaterThan(6.9e9);
  });
});

describe('calculateLogarithm close to 1', () => {
  it('uses the decimal value and base, not their rounded form', () => {
    // Python decimal, 80 digits
    expect(calculateLogarithm(2, 1.000000001).result / 693147180.9065189).toBeCloseTo(1, 13);
    expect(calculateLogarithm(1.0000001, 1.00000001).result / 9.99999955000003).toBeCloseTo(1, 13);
    const near = calculateLogarithm(1.000000001, 10);
    expect(near.result / 4.3429448168610458e-10).toBeCloseTo(1, 13);
    expect(near.lnValue / 9.9999999950000000033e-10).toBeCloseTo(1, 13);
    expect(near.log2Value / 1.4426950401676159e-9).toBeCloseTo(1, 13);
    expect(calculateLogarithm(2, 1.000000001).antilog).toBeCloseTo(2, 12);
    // 5e11 * ln(1.000000001) = 499.99999975; with the rounded base it was 500.000041
    expect(calculateExponent(1.000000001, 5e11).naturalExp).toBe('500');
  });
});

describe('calculateFractions', () => {
  it('rejects an unknown operator instead of dividing', () => {
    expect(() => calculateFractions('1/2', '1/3', 'x' as never)).toThrow(/operator/i);
  });

  it('shows every digit of a decimal result that ends', () => {
    expect(calculateFractions('123456789012345678901', '1', '*').decimal).toBe('123456789012345678901');
    expect(calculateFractions('0.00000000000000000001', '3', '*').decimal).toBe('0.00000000000000000003');
    expect(calculateFractions('1/2', '1/3', '+').decimal).toBe('0.8333333333');
  });

  it('gives a decimal for very long numerators and denominators', () => {
    const big = `1${'0'.repeat(400)}`;
    expect(calculateFractions(`${big}/3`, big, '/').decimal).toBe('0.3333333333');
  });

  it('computes mixed numbers, decimals and signs', () => {
    expect(calculateFractions('1/2', '1/3', '+').improper).toBe('5/6');
    expect(calculateFractions('1 1/2', '0.75', '+').mixed).toBe('2 1/4');
    expect(calculateFractions('-0 1/2', '1/4', '-').improper).toBe('-3/4');
    expect(calculateFractions('-7/3', '1', '*').mixed).toBe('-2 1/3');
  });

  it('rejects a space inside a numerator instead of reading a mixed number', () => {
    // Read as French numbers: 1000/3, 1500/4 and 10000/4
    for (const bad of ['1 000/3', '1\u00a0000/3', '1\u202f500/4', '10 000/4', '-1 000 / 3', '3 7/4', '1 3/3', '1 05/8']) {
      expect(() => calculateFractions(bad, '1', '*'), bad).toThrow(/ambiguous.*without spaces/);
      expect(() => calculateFractions('1', bad, '*'), bad).toThrow(/ambiguous/);
    }
    expect(calculateFractions('1 0/3', '1', '*').improper).toBe('1');
  });

  it('warns when a mixed number could also be a number with a thousands space', () => {
    // 1 + 200/365 = 565/365 = 113/73, while 1200/365 = 240/73
    const result = calculateFractions('1 200/365', '1', '*');
    expect(result.improper).toBe('113/73');
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toMatch(/1200\/365/);
    expect(calculateFractions('1', '2\u202f125/1000', '*').warnings).toHaveLength(1);
    expect(calculateFractions('1 1/2', '11 15/16', '+').warnings).toEqual([]);
    expect(calculateFractions('1234 125/256', '1200/365', '+').warnings).toEqual([]);
  });

  it('rejects a comma decimal and a zero denominator', () => {
    expect(() => calculateFractions('0,75', '1', '+')).toThrow(/Invalid fraction/);
    expect(() => calculateFractions('1/0', '1', '+')).toThrow(/Denominator/);
    expect(() => calculateFractions('1/2', '0', '/')).toThrow(/zero/);
  });
});

describe('calculateGcdLcm', () => {
  it('computes exact values beyond 2^53', () => {
    expect(calculateGcdLcm('48,180')).toMatchObject({ gcd: 12n, lcm: 720n });
    expect(calculateGcdLcm('9007199254740993,3')).toMatchObject({ gcd: 3n, lcm: 9007199254740993n });
    expect(calculateGcdLcm('-48,180').gcd).toBe(12n);
    expect(calculateGcdLcm('0,5')).toMatchObject({ gcd: 5n, lcm: 0n });
  });

  it('needs at least two integers', () => {
    expect(() => calculateGcdLcm('48')).toThrow(/two/);
    expect(() => calculateGcdLcm('48,1.5')).toThrow(/not a valid integer/);
  });

  it('rejects a thousands separator inside a list instead of splitting the number', () => {
    for (const bad of ['1 000, 500', '1,000 500', '1 000', '1 500, 300', '-1 500;300', '1,500, 300', '1\u00a0500 300', '1\u202f500', '1 500 000', '1,500,000']) {
      expect(() => calculateGcdLcm(bad), bad).toThrow(/one number or two/);
      expect(() => calculateAverageStats(bad), bad).toThrow(/one number or two/);
    }
    // A line break or a tab is another separator, so the space or comma could group thousands
    for (const bad of ['1,500\n2,300', '1 500\r\n2 300', '1,500\t2,300', '1 500\t2 300', '1,500\r2,300', '2\n1,500', '100,200\n300,400']) {
      expect(() => calculateGcdLcm(bad), bad).toThrow(/one number or two/);
      expect(() => calculateAverageStats(bad), bad).toThrow(/one number or two/);
    }
    for (const list of ['1500\n2300', '1500\r\n2300\r\n', '1500\t2300', '1500,\n2300', '1500, 2300\n']) {
      expect(calculateGcdLcm(list), list).toMatchObject({ values: [1500n, 2300n], gcd: 100n, lcm: 34500n });
      expect(calculateAverageStats(list).mean, list).toBe(1900);
    }
    for (const list of ['1 500 300', '1,500,300', '1, 500, 300', '1; 500; 300', '1\t500\n300', '1\n500, 300']) {
      expect(calculateGcdLcm(list).values, list).toEqual([1n, 500n, 300n]);
      expect(calculateAverageStats(list).sorted, list).toEqual([1, 300, 500]);
    }
    expect(calculateAverageStats('1.5 200, 1e5 300, 1e-5 400, 0 500').count).toBe(8);
  });

  it('rejects a comma between two digits when something else also separates the numbers', () => {
    // With decimal commas the first two lists mean 12.5 and 13.7, and 0.5 and 0.25
    for (const bad of [
      '12,5\n13,7', '0,500\n0,250', '12,5\r\n13,7\r\n', '12,5\r13,7', '12,5; 13,7', '12,5;13,7', '12,5\t13,7', '12,5 13,7', '12,5, 13,7',
      '12,5\u00a013,7', '-12,5\n-13,7', '12\n13,7', '12,5\n13', '2,3 5', '2, 3,5', '1,2\n3,4', '1234,5\n6789,1'
    ]) {
      expect(() => calculateGcdLcm(bad), bad).toThrow(/one number or two.*decimal point.*space after every comma/);
      expect(() => calculateAverageStats(bad), bad).toThrow(/one number or two.*decimal point.*space after every comma/);
    }
    expect(() => calculateAverageStats('12,5\n13,7')).toThrow(/"12,5"/);
    expect(() => calculateAverageStats('12\n-13,7')).toThrow(/"-13,7"/);
    expect(() => calculateAverageStats('1.234,56\n2.345,67')).toThrow(/one number or two/);

    for (const list of ['2,3,5', '2, 3, 5', '2 3 5', '2\n3\n5', '2; 3; 5', '2;3;5', '2,\n3,\n5', '2 ,3 ,5', ' 2,3,5\r\n', '2,3,5,', '2,3,5;']) {
      expect(calculateGcdLcm(list), list).toMatchObject({ values: [2n, 3n, 5n], gcd: 1n, lcm: 30n });
      expect(calculateAverageStats(list), list).toMatchObject({ count: 3, sum: 10, median: 3 });
    }
    expect(calculateGcdLcm('2, 3\n5, 7').values).toEqual([2n, 3n, 5n, 7n]);
    expect(calculateAverageStats('2, 3\n5, 7').mean).toBe(4.25);
    expect(calculateAverageStats('12.5\n13.7').mean).toBeCloseTo(13.1, 12);
    expect(calculateAverageStats('3,-5\n4,-6').sorted).toEqual([-6, -5, 3, 4]);
  });

  it('limits how many integers and digits it accepts', () => {
    expect(() => calculateGcdLcm(Array(101).fill('2').join(','))).toThrow(/100 integers/);
    expect(() => calculateGcdLcm(`${'9'.repeat(1001)},3`)).toThrow(/1000 digits/);
  });

  it('says when the list of Euclidean steps is cut', () => {
    // Consecutive Fibonacci numbers need the most steps: F(41) and F(40)
    const long = calculateGcdLcm('165580141,102334155');
    expect(long.euclideanSteps).toHaveLength(25);
    expect(long.euclideanStepsTruncated).toBe(true);
    expect(calculateGcdLcm('48,180').euclideanStepsTruncated).toBe(false);
  });
});

describe('calculateModulo', () => {
  const mod = (a: string, b: string) => {
    const r = calculateModulo(a, b);
    return [r.quotientTrunc, r.remainderTrunc, r.quotientFloor, r.remainderFloor, r.euclideanMod];
  };

  it('gives truncated, floored and Euclidean results for every sign', () => {
    // Floored columns from Python divmod
    expect(mod('7', '3')).toEqual(['2', '1', '2', '1', '1']);
    expect(mod('-7', '3')).toEqual(['-2', '-1', '-3', '2', '2']);
    expect(mod('7', '-3')).toEqual(['-2', '1', '-3', '-2', '1']);
    expect(mod('-7', '-3')).toEqual(['2', '-1', '2', '-1', '2']);
    expect(mod('6', '-3')).toEqual(['-2', '0', '-2', '0', '0']);
  });

  it('computes decimals exactly', () => {
    expect(mod('0.3', '0.1')).toEqual(['3', '0', '3', '0', '0']);
    expect(calculateModulo('0.3', '0.1').divisible).toBe(true);
    // Python fractions: 5.5 // -2 = -3, 5.5 % -2 = -0.5
    expect(mod('5.5', '-2')).toEqual(['-2', '1.5', '-3', '-0.5', '1.5']);
    expect(calculateModulo('0.0000000000000000001', '1')).toMatchObject({ remainderTrunc: '0.0000000000000000001', divisible: false });
    expect(calculateModulo('9007199254740993.5', '2').remainderTrunc).toBe('1.5');
  });

  it('accepts plain decimals only', () => {
    for (const bad of ['0x10', '1e3', 'Infinity', '1,5', '.', '1 000']) expect(() => calculateModulo(bad, '3'), bad).toThrow(/decimal/i);
    expect(() => calculateModulo('5', '0.0')).toThrow(/cannot be 0/);
    expect(calculateModulo('.5', '2').remainderTrunc).toBe('0.5');
  });

  it('keeps the modular inverse for whole numbers', () => {
    expect(calculateModulo('3', '11').modularInverse).toBe('4');
    expect(calculateModulo('0.5', '11').modularInverse).toBeNull();
  });
});

describe('prime numbers', () => {
  it('does not call a 24-digit pseudoprime prime', () => {
    // Strong pseudoprime to the bases 2 to 37 = 399165290221 x 798330580441
    expect(isPrimeBigInt(318665857834031151167461n)).toBe(false);
    const result = checkPrimeNumber('318665857834031151167461');
    expect(result).toMatchObject({ isPrime: false, divisorCount: 4, factorizationText: '399165290221 × 798330580441' });
  });

  it('splits products of two large primes', () => {
    expect(checkPrimeNumber('4611685975477714963')).toMatchObject({ divisorCount: 4, factorizationText: '2147483629 × 2147483647' });
    expect(checkPrimeNumber('999999999950000000000429').factorizationText).toBe('999999999961 × 999999999989');
    expect(checkPrimeNumber('999999999978000000000121')).toMatchObject({ divisorCount: 3, factorizationText: '999999999989^2' });
  }, 30_000);

  it('finds every factor of mixed numbers, in order', () => {
    expect(checkPrimeNumber('360')).toMatchObject({ factorizationText: '2^3 × 3^2 × 5', divisorCount: 24, previousPrime: '359', nextPrime: '367' });
    for (let n = 2n; n < 3000n; n++) {
      const terms = factorizeBigInt(n);
      expect(terms.reduce((product, t) => product * t.prime ** BigInt(t.power), 1n)).toBe(n);
      for (const { prime } of terms) {
        for (let d = 2n; d * d <= prime; d++) expect(prime % d).not.toBe(0n);
      }
    }
  });

  it('gives an error instead of an unfinished factorisation', () => {
    // Product of the Mersenne primes 2^89 - 1 and 2^107 - 1
    expect(() => factorizeBigInt((2n ** 89n - 1n) * (2n ** 107n - 1n))).toThrow(/factor/i);
  }, 60_000);

  it('recognises primes', () => {
    expect(checkPrimeNumber('2027')).toMatchObject({ isPrime: true, previousPrime: '2017', nextPrime: '2029' });
    expect(isPrimeBigInt(2n ** 61n - 1n)).toBe(true);
    expect(isPrimeBigInt(41n * 41n)).toBe(false);
  });
});

describe('solveQuadratic', () => {
  it('keeps two roots when the discriminant is small', () => {
    // sqrt(1e-13) = 3.1622776601683793e-7
    const { realRoots, discriminant } = solveQuadratic(1, 0, -1e-13);
    expect(discriminant).toBe(4e-13);
    expect(realRoots).toHaveLength(2);
    expect(realRoots[0] / 3.1622776601683793e-7).toBeCloseTo(1, 14);
    expect(realRoots[1]).toBe(-realRoots[0]);
    // (x - 1)(x - 1.0000000001)
    expect(solveQuadratic(1, -2.0000000001, 1.0000000001).realRoots).toEqual([1.0000000001, 1]);
  });

  it('finds a repeated root with decimal coefficients', () => {
    expect(solveQuadratic(0.1, 0.2, 0.1)).toMatchObject({ discriminant: 0, realRoots: [-1] });
    expect(solveQuadratic(1e6, 2e6, 1e6).realRoots).toEqual([-1]);
  });

  it('keeps the small root next to a large one', () => {
    // Python decimal: 99999999.99999999 and 1.0000000000000001e-8
    const { realRoots } = solveQuadratic(1, -1e8, 1);
    expect(realRoots[0]).toBeCloseTo(99999999.99999999, 7);
    expect(realRoots[1] / 1.0000000000000001e-8).toBeCloseTo(1, 14);
    // Python decimal: 1e-10 x^2 + x + 1e-10 has the roots -1e-10 and -1e10
    const other = solveQuadratic(1e-10, 1, 1e-10).realRoots;
    expect(other[0] / -1e-10).toBeCloseTo(1, 14);
    expect(other[1] / -1e10).toBeCloseTo(1, 14);
  });

  it('reports overflow and underflow', () => {
    expect(() => solveQuadratic(1e-200, 1e200, 1)).toThrow(/too large/i); // a root of -1e400
    expect(() => solveQuadratic(1e200, 1e-200, 0)).toThrow(/too small/i); // a root of -1e-400
  });

  it('solves equations whose discriminant is outside the number range', () => {
    const tiny = solveQuadratic(1, 1e-200, 0);
    expect(tiny.realRoots).toEqual([0, -1e-200]);
    expect(tiny).toMatchObject({ nature: 'Two distinct real roots', discriminant: null, vertex: null });
    expect(tiny.warnings.join(' ')).toMatch(/discriminant/);
    // x^2 + 1e200 x + 1 = 0: the roots are -1e-200 and -1e200
    const huge = solveQuadratic(1, 1e200, 1);
    expect(huge.realRoots).toEqual([-1e-200, -1e200]);
    // The same equation as x^2 + x + 0.1 = 0: (-1 +- sqrt(0.6)) / 2
    const scaled = solveQuadratic(1e-200, 1e-200, 1e-201).realRoots;
    expect(scaled[0]).toBeCloseTo(-0.1127016653792583, 15);
    expect(scaled[1]).toBeCloseTo(-0.8872983346207417, 15);
    // x^2 + 1e-400 = 0
    expect(solveQuadratic(1e200, 0, 1e-200)).toMatchObject({ complexParts: { real: 0, imag: 1e-200 }, discriminant: -4, warnings: [] });
    expect(solveQuadratic(1, -3, 2).warnings).toEqual([]);
  });

  it('solves the usual cases without a negative zero', () => {
    expect(solveQuadratic(1, -3, 2)).toMatchObject({ discriminant: 1, realRoots: [2, 1], vertex: { x: 1.5, y: -0.25 } });
    expect(solveQuadratic(1, 0, 4)).toMatchObject({ complexParts: { real: 0, imag: 2 }, root1Text: '2i', root2Text: '-2i' });
    expect(Object.is(solveQuadratic(1, 0, 4).vertex!.x, 0)).toBe(true);
    expect(solveQuadratic(1, 2, 5).complexParts).toEqual({ real: -1, imag: 2 });
    expect(Object.is(solveQuadratic(0, 5, 0).realRoots[0], 0)).toBe(true);
    expect(solveQuadratic(0, 2, -4).realRoots).toEqual([2]);
  });
});

describe('averages', () => {
  it('has no sample deviation for a single value', () => {
    expect(calculateAverageStats('5')).toMatchObject({ sampleStdDev: null, sampleVariance: null, popStdDev: 0 });
    expect(calculateAverageStats('2 4 4 4 5 5 7 9')).toMatchObject({ mean: 5, popStdDev: 2 });
    expect(calculateAverageStats('2 4 4 4 5 5 7 9').sampleStdDev).toBeCloseTo(Math.sqrt(32 / 7), 14);
  });

  it('rejects a list of commas only that could be decimal numbers', () => {
    // One comma: 12.5 alone or 12 and 5. The last three have a part that starts with 0, such as 12.05
    for (const bad of ['12,5', ' 12,5\n', '-0,5', '1,5e3', '1.234,56', '1,234.5', '12,5;', '12,05,13,07', '0,05,1', '7,3,0,05']) {
      expect(() => calculateAverageStats(bad), bad).toThrow(/one number or two/);
    }
    expect(calculateAverageStats('12, 5').mean).toBe(8.5);
    expect(calculateAverageStats('12.5').mean).toBe(12.5);
    // These cannot be one number
    expect(calculateAverageStats('1.5,2.5').mean).toBe(2);
    expect(calculateAverageStats('12.5,3').sum).toBe(15.5);
    expect(calculateAverageStats('3,-5').sum).toBe(-2);
    expect(calculateAverageStats('01,02,03').sum).toBe(6);
    // One integer is not a valid list, so only two integers can be meant
    expect(calculateGcdLcm('12,5').values).toEqual([12n, 5n]);
  });

  it('rejects a sum outside the number range', () => {
    expect(() => calculateAverageStats('1e308 1e308')).toThrow(/too large/i);
    const row = { label: '', value: 1e308, weight: 10 };
    expect(() => calculateWeightedAverage([row, row])).toThrow(/too large/i);
  });

  it('weights values, with weights that need not sum to 100', () => {
    const rows = [{ label: 'a', value: 80, weight: 3 }, { label: 'b', value: 90, weight: 1 }];
    expect(calculateWeightedAverage(rows).weightedMean).toBe(82.5);
    expect(() => calculateWeightedAverage([{ label: '', value: 1, weight: 0 }])).toThrow(/greater than 0/);
    // 0.1 + 0.2 is 0.30000000000000004 in binary
    const decimals = [{ label: '', value: 1, weight: 0.1 }, { label: '', value: 1, weight: 0.2 }];
    expect(calculateWeightedAverage(decimals)).toMatchObject({ weightedMean: 1, totalWeight: 0.3 });
  });
});

describe('convertNumberToWords', () => {
  it('accepts commas only between groups of three digits', () => {
    for (const bad of ['12,5', '0,500', '1234,567', '1,23', '1,234,5', '1.5,000', ',5', '1,,000']) {
      expect(() => convertNumberToWords(bad), bad).toThrow(/decimal point/);
    }
    for (const same of ['1234567', '1,234,567']) {
      expect(convertNumberToWords(same).cardinal).toBe(convertNumberToWords('+1234567').cardinal);
    }
    expect(convertNumberToWords('1,234').cardinal).toMatch(/^one thousand,? two hundred (and )?thirty-four$/);
    expect(convertNumberToWords('-1,234.5').cardinal).toMatch(/^negative one thousand,? two hundred (and )?thirty-four /);
  });
});

describe('Roman numerals', () => {
  it('converts both ways and is strict by default', () => {
    expect(romanToArabic('MCMXCIV').arabic).toBe(1994);
    expect(arabicToRoman(1994).roman).toBe('MCMXCIV');
    expect(() => romanToArabic('IIII')).toThrow(/"IV"/);
    expect(() => romanToArabic('VX')).toThrow(/Non-canonical/);
  });

  it('rejects text that is neither digits nor a Roman numeral', () => {
    for (const bad of ['12X', 'ABC', '', '3.5']) expect(() => romanToArabic(bad), bad).toThrow();
    for (const bad of [0, -1, 1.5, 4_000_000]) expect(() => arabicToRoman(bad), String(bad)).toThrow();
  });

  it('reads back every numeral it writes', () => {
    for (let n = 1; n <= 4100; n++) {
      expect(romanToArabic(arabicToRoman(n).roman).arabic).toBe(n);
      expect(romanToArabic(arabicToRoman(n).romanAscii).arabic).toBe(n);
    }
  });
});
