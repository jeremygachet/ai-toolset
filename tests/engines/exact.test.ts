import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  decimalToFraction,
  fractionToDecimalString,
  fractionToNumber,
  gcdBigInt,
  numberToFraction,
  simplifyFraction
} from '../../vendor/jellykit/engines/exact';

describe('exact fractions', () => {
  it('reads decimals without rounding', () => {
    expect(decimalToFraction('0.1')).toEqual({ numerator: 1n, denominator: 10n });
    expect(decimalToFraction('1.5e-3')).toEqual({ numerator: 3n, denominator: 2000n });
    expect(numberToFraction(0.1)).toEqual({ numerator: 1n, denominator: 10n });
    expect(() => decimalToFraction('1e2000')).toThrow(/out of range/);
  });

  it('simplifies, and writes the digits of fractions that end', () => {
    expect(simplifyFraction({ numerator: 6n, denominator: -8n })).toEqual({ numerator: -3n, denominator: 4n });
    expect(() => simplifyFraction({ numerator: 1n, denominator: 0n })).toThrow(/Denominator/);
    expect(fractionToDecimalString({ numerator: -3n, denominator: 8n })).toBe('-0.375');
    expect(fractionToDecimalString({ numerator: 1n, denominator: 3n })).toBeNull();
    expect(fractionToNumber({ numerator: 1n, denominator: 3n })).toBe(1 / 3);
    expect(gcdBigInt(-48n, 180n)).toBe(12n);
  });

  it('is the only home of the exact helpers, so the units engine does not load the math engine', () => {
    const units = readFileSync('vendor/jellykit/engines/unit-converters.ts', 'utf8');
    expect(units).not.toMatch(/from '\.\/math-calculators'/);
    expect(units).toMatch(/from '\.\/exact'/);
  });
});
