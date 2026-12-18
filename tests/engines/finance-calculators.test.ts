// Expected values come from Python (fractions, 60+ digit decimals) or hand calculation, never from the engine.
import { describe, expect, it } from 'vitest';
import {
  calculateCagr,
  calculateCompoundInterest,
  calculateDiscount,
  calculateElectricityCost,
  calculateFuelCost,
  calculateInflation,
  calculateLoan,
  calculateMortgage,
  calculateRuleOf72,
  calculateSavingsGoal,
  calculateSimpleInterest,
  calculateSip,
  calculateSplitBill,
  calculateTip,
  calculateVat,
  compareUnitPrices,
  formatIndianNumber,
  formatMoney,
  roundMoney,
  scheduleToCsv
} from '../../vendor/jellykit/engines/finance-calculators.ts';

const bad = (value: string) => value as never;

describe('roundMoney', () => {
  it.each([
    [10.075, 2, 10.08],
    [1.005, 2, 1.01],
    [-10.075, 2, -10.08],
    [-2.5, 0, -3],
    [101.50499999999998, 2, 101.51], // 101.505 plus floating-point noise
    [101.504999, 2, 101.5],
    [0.1 + 0.2, 2, 0.3],
    [12345678901.235, 2, 12345678901.24],
    [99999999999.99, 2, 99999999999.99],
    [1e-9, 2, 0],
    [1234.5678915, 6, 1234.567892]
  ])('rounds %d to %d decimals as %d, half away from zero', (value, decimals, expected) => {
    expect(roundMoney(value, decimals)).toBe(expected);
  });

  it.each([NaN, Infinity, -Infinity])('refuses %d instead of returning 0', (value) => {
    expect(() => roundMoney(value)).toThrow(/not a finite number/);
    expect(() => formatMoney(value)).toThrow(/not a finite number/);
    expect(() => formatIndianNumber(value)).toThrow(/not a finite number/);
  });

  it('formatting rounds the same way and never shows a negative zero', () => {
    expect(formatMoney(10.075)).toBe('$10.08');
    expect(formatMoney(-0.001)).toBe('$0.00');
    expect(formatIndianNumber(1234567.075)).toBe('\u20b912,34,567.08');
  });

  it('refuses an amount too large to hold the requested decimals', () => {
    expect(() => roundMoney(123456789012345678, 2)).toThrow(/too large/);
    expect(roundMoney(9007199254740991, 0)).toBe(9007199254740991);
    expect(() => roundMoney(9007199254740992, 0)).toThrow(/too large/);
  });

  it('refuses a decimals value that is not a whole number', () => {
    expect(() => roundMoney(1.234, 1.5)).toThrow(/decimals/);
    expect(() => roundMoney(1.234, -1)).toThrow(/decimals/);
  });
});
