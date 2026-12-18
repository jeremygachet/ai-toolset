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

describe('calculateLoan', () => {
  it('matches the reference payments and interest', () => {
    const a = calculateLoan({ principal: 10000, annualRatePercent: 5, termMonths: 60 });
    expect([a.periodicPayment, a.totalInterest, a.actualPeriods]).toEqual([188.71, 1322.74, 60]);
    const b = calculateLoan({ principal: 200000, annualRatePercent: 6, termMonths: 360 });
    expect([b.periodicPayment, b.totalInterest, b.actualPeriods]).toEqual([1199.1, 231676.38, 360]);
    expect(b.yearlySchedule[0].interestPart).toBe(11933.19);
    expect(b.monthlySchedule[359].principalPart).toBe(1193.14);
    const weekly = calculateLoan({ principal: 52000, annualRatePercent: 5, termMonths: 6, frequency: 'weekly' });
    expect(weekly.scheduledPeriods).toBe(26);
  });

  it('does not add a period through rounding error', () => {
    const loan = calculateLoan({ principal: 1e9, annualRatePercent: 7, termMonths: 360 });
    expect(loan.actualPeriods).toBe(360);
    expect(loan.monthlySchedule).toHaveLength(360);
    expect(loan.yearlySchedule).toHaveLength(30);
    expect(loan.monthlySchedule[359].endingBalance).toBe(0);
    expect(loan.totalInterest).toBe(1395088982.65);
  });

  it('pays off a loan whose first payments are almost only interest', () => {
    // payment = 100000 / 6 up to 1e-80, so interest = 1200 * 100000 / 6 - 100000
    const loan = calculateLoan({ principal: 100000, annualRatePercent: 200, termMonths: 1200 });
    expect([loan.periodicPayment, loan.actualPeriods, loan.totalInterest]).toEqual([16666.67, 1200, 19900000]);
    expect(loan.monthlySchedule[1199].endingBalance).toBe(0);
    expect(loan.monthlySchedule[1199].principalPart).toBe(14285.71);
  });

  it('keeps the payment right at a rate close to zero', () => {
    const loan = calculateLoan({ principal: 100000, annualRatePercent: 1e-12, termMonths: 120 });
    expect([loan.periodicPayment, loan.totalInterest, loan.actualPeriods]).toEqual([833.33, 0, 120]);
  });

  it('applies an extra payment and counts the saved periods', () => {
    const loan = calculateLoan({ principal: 100000, annualRatePercent: 6, termMonths: 120, extraPayment: 250 });
    expect([loan.actualPeriods, loan.periodsSaved, loan.totalInterest, loan.interestSaved]).toEqual([92, 28, 24966.37, 8258.23]);
  });

  it('totals add up to the cent', () => {
    const loan = calculateLoan({ principal: 1000.006, annualRatePercent: 0.4, termMonths: 1, originationFee: 0.004 });
    // principal 1000.01, interest 0.333 -> 0.33, fee 0.00
    expect([loan.totalPrincipal, loan.totalInterest, loan.originationFee, loan.totalCost]).toEqual([1000.01, 0.33, 0, 1000.34]);
  });

  it('refuses a part month, a part payment period and an unknown frequency', () => {
    const base = { principal: 1000, annualRatePercent: 5 };
    expect(() => calculateLoan({ ...base, termMonths: 12.5 })).toThrow(/whole number of months/);
    expect(() => calculateLoan({ ...base, termMonths: 5, frequency: 'weekly' })).toThrow(/whole number of weekly payments/);
    expect(() => calculateLoan({ ...base, termMonths: 12, frequency: bad('quarterly') })).toThrow(/frequency/i);
    expect(calculateLoan({ ...base, termMonths: 6, frequency: 'biweekly' }).scheduledPeriods).toBe(13);
  });

  it('rounds amounts to the requested decimals', () => {
    const loan = { principal: 10000, annualRatePercent: 5, termMonths: 60 };
    expect(calculateLoan({ ...loan, decimals: 0 }).periodicPayment).toBe(189);
    expect(calculateLoan({ ...loan, decimals: 0 }).totalInterest).toBe(1323);
    const four = calculateLoan({ ...loan, decimals: 4 });
    expect(four.periodicPayment).toBe(188.7123);
    expect(scheduleToCsv(four.monthlySchedule, undefined, 4).split('\n')[1]).toContain('188.7123');
    expect(() => calculateLoan({ ...loan, decimals: 7 })).toThrow(/decimals/);
  });
});

describe('calculateMortgage', () => {
  const base = { homePrice: 300000, downPayment: 30000, annualRatePercent: 6, termYears: 30 };

  it('adds no mortgage insurance unless a rate is given', () => {
    const m = calculateMortgage(base);
    expect([m.loanAmount, m.monthlyPrincipalAndInterest, m.monthlyPmi, m.totalMonthlyPayment]).toEqual([270000, 1618.79, 0, 1618.79]);
    expect(m.totalInterest).toBe(312763.11);
  });

  it('applies a given insurance rate only above 80 % loan to value', () => {
    expect(calculateMortgage({ ...base, pmiRatePercent: 0.5 }).monthlyPmi).toBe(112.5);
    expect(calculateMortgage({ ...base, downPayment: 60000, pmiRatePercent: 0.5 }).monthlyPmi).toBe(0);
    expect(calculateMortgage({ ...base, downPayment: 59999.99, pmiRatePercent: 0.5 }).monthlyPmi).toBe(100);
  });

  it.each(['annualPropertyTax', 'annualInsurance', 'monthlyHoa', 'pmiRatePercent', 'extraMonthlyPayment'])(
    'refuses a negative or non-finite %s',
    (field) => {
      expect(() => calculateMortgage({ ...base, [field]: -1 })).toThrow(/negative/);
      expect(() => calculateMortgage({ ...base, [field]: NaN })).toThrow(/negative/);
    }
  );

  it('refuses a term that is not a whole number of months', () => {
    expect(() => calculateMortgage({ ...base, termYears: 10.3 })).toThrow(/whole number of months/);
    expect(calculateMortgage({ ...base, termYears: 2.5 }).monthsToPayoff).toBe(30);
    expect(calculateMortgage({ ...base, termYears: 7 / 12 }).monthsToPayoff).toBe(7);
  });

  it('the monthly parts add up to the monthly total', () => {
    // 100 / 12 = 8.333 -> 8.33 twice, so 1618.79 + 8.33 + 8.33 + 0.33 = 1635.78
    const m = calculateMortgage({ ...base, annualPropertyTax: 100, annualInsurance: 100, monthlyHoa: 0.334 });
    expect([m.monthlyPropertyTax, m.monthlyInsurance, m.monthlyHoa, m.totalMonthlyPayment]).toEqual([8.33, 8.33, 0.33, 1635.78]);
  });

  it('does not add a month through rounding error', () => {
    expect(calculateMortgage({ homePrice: 1e9, downPayment: 0, annualRatePercent: 7, termYears: 30 }).monthsToPayoff).toBe(360);
  });
});
