import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { UNIT_PRICE_UNITS } from '../../vendor/jellykit/engines/finance-calculators';
import { UNIT_FAMILIES } from '../../vendor/jellykit/engines/unit-converters';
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

describe('one source for the imperial unit sizes', () => {
  const factor = (family: 'length' | 'weight' | 'volume', id: string) =>
    UNIT_FAMILIES[family].units.find((unit) => unit.id === id)!.toBaseFactor!;

  it('keeps the values the tools always had', () => {
    expect(factor('weight', 'oz')).toBe(0.028349523125);
    expect(factor('weight', 'lb')).toBe(0.45359237);
    expect(factor('volume', 'fl_oz')).toBe(0.0295735295625);
    expect(factor('volume', 'gal')).toBe(3.785411784);
    expect(factor('volume', 'imp_gal')).toBe(4.54609);
    expect(factor('length', 'ft')).toBe(0.3048);
    expect(factor('length', 'mi')).toBe(1609.344);
    expect(UNIT_FAMILIES.speed.units.find((unit) => unit.id === 'fps')!.toBaseFactor).toBe(0.3048);
    expect(UNIT_PRICE_UNITS.oz.toBase).toBe(28.349523125);
    expect(UNIT_PRICE_UNITS.lb.toBase).toBe(453.59237);
    expect(UNIT_PRICE_UNITS.fl_oz.toBase).toBe(29.5735295625);
    expect(UNIT_PRICE_UNITS.gal.toBase).toBe(3785.411784);
    expect(UNIT_PRICE_UNITS.ft.toBase).toBe(0.3048);
  });

  it('gives the unit price table and the unit table the same sizes', () => {
    const grams = (family: 'weight' | 'volume', id: string) => Number(`${factor(family, id)}e3`);
    expect(UNIT_PRICE_UNITS.oz.toBase).toBe(grams('weight', 'oz'));
    expect(UNIT_PRICE_UNITS.lb.toBase).toBe(grams('weight', 'lb'));
    expect(UNIT_PRICE_UNITS.fl_oz.toBase).toBe(grams('volume', 'fl_oz'));
    expect(UNIT_PRICE_UNITS.gal.toBase).toBe(grams('volume', 'gal'));
    expect(UNIT_PRICE_UNITS.ft.toBase).toBe(factor('length', 'ft'));
  });
});
