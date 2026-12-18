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
} from '../../vendor/jellykit/engines/finance-calculators';

const bad = (value: string) => value as never;

describe('roundMoney', () => {
  it.each([
    [10.075, 2, 10.08],
    [1.005, 2, 1.01],
    [-10.075, 2, -10.08],
    [-2.5, 0, -3],
    [101.50499999999998, 2, 101.5], // the calculators work with exact amounts, so nothing here is noise
    [123456789012.0046, 2, 123456789012],
    [1234567890.004996, 2, 1234567890],
    [12345678.00000046, 6, 12345678],
    [-123456789012.0046, 2, -123456789012],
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

  it('refuses a result that a number cannot show to the cent', () => {
    // Above 2^46 numbers are 1/64 apart: the exact gross 75000000000000.63 would print as 75000000000000.62
    expect(() => calculateVat({ amount: 75000000000000, vatRatePercent: 0.63 / 750000000000, mode: 'add' })).toThrow(/too large/);
    expect(calculateVat({ amount: 75000000000000, vatRatePercent: 0.5 / 750000000000, mode: 'add' }).grossAmount).toBe(75000000000000.5);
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

  it('is right to the cent for large amounts', () => {
    // Python Decimal: payment 727375240.527144, interest 127439246512.064592
    const loan = calculateLoan({ principal: 47130811214.45, annualRatePercent: 18, termMonths: 240 });
    expect([loan.periodicPayment, loan.totalInterest, loan.totalCost]).toEqual([727375240.53, 127439246512.06, 174570057726.51]);
    expect(loan.monthlySchedule[239].endingBalance).toBe(0);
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

  it('takes the down payment off exactly', () => {
    // 1000000.1 - 999999.3 is 0.7999999999301508 in binary
    const m = calculateMortgage({ homePrice: 1000000.1, downPayment: 999999.3, annualRatePercent: 0, termYears: 1 / 12, decimals: 6 });
    expect([m.loanAmount, m.monthlyPrincipalAndInterest, m.totalInterest]).toEqual([0.8, 0.8, 0]);
  });

  it('does not show a small share as 0 %', () => {
    // 40 of 1000000 = 0.004 %
    expect(calculateMortgage({ ...base, homePrice: 1000000, downPayment: 40 }).downPaymentPercent).toBe(0.004);
  });

  it('does not add a month through rounding error', () => {
    expect(calculateMortgage({ homePrice: 1e9, downPayment: 0, annualRatePercent: 7, termYears: 30 }).monthsToPayoff).toBe(360);
  });
});

describe('calculateCompoundInterest', () => {
  const base = { principal: 1000, annualRatePercent: 5, years: 10 };
  it.each([
    [{ ...base, frequency: 'annually' }, 1628.89],
    [{ ...base, years: 3, frequency: 'annually' }, 1157.63], // exactly 1157.625
    [{ ...base, principal: 100.5, annualRatePercent: 1, years: 1, frequency: 'annually' }, 101.51], // exactly 101.505
    [{ ...base, frequency: 'semi-annually' }, 1638.62], // 1000 * 1.025 ** 20
    [{ ...base, frequency: 'daily' }, 1648.66],
    [{ ...base, frequency: 'continuous' }, 1648.72],
    [{ ...base, frequency: 'monthly', monthlyContribution: 100 }, 17175.24]
  ] as const)('%o gives %d', (input, expected) => {
    const r = calculateCompoundInterest(input);
    expect(r.finalBalance).toBe(expected);
    expect(roundMoney(r.totalContributions + r.totalInterest)).toBe(expected);
  });

  it('is right to the cent for large amounts', () => {
    // Python Decimal: 143942187425.404946 and, with interest only, 143210655566.964946
    const r = calculateCompoundInterest({ principal: 731531858.44, annualRatePercent: 18, years: 30, frequency: 'quarterly' });
    expect([r.finalBalance, r.totalInterest]).toEqual([143942187425.4, 143210655566.96]);
  });

  it('does not show a small effective rate as 0 %', () => {
    // (1 + 0.000001 / 12)^12 - 1 = 1.0000004583e-6
    expect(calculateCompoundInterest({ ...base, annualRatePercent: 0.0001, frequency: 'monthly' }).effectiveAnnualRatePercent).toBe(0.0001);
  });

  it('refuses an unknown compounding frequency instead of returning 0', () => {
    expect(() => calculateCompoundInterest({ ...base, frequency: bad('yearly') })).toThrow(/frequency/i);
  });

  it('refuses a duration that is not a whole number of months', () => {
    expect(() => calculateCompoundInterest({ ...base, years: 0.01, frequency: 'annually' })).toThrow(/whole number of months/);
    expect(() => calculateCompoundInterest({ ...base, years: 1.3, frequency: 'annually' })).toThrow(/whole number of months/);
  });

  it('refuses a result that cannot be exact to the cent', () => {
    expect(() => calculateCompoundInterest({ ...base, annualRatePercent: 200, years: 100, frequency: 'annually' })).toThrow(/too large/);
  });
});

describe('calculateSimpleInterest', () => {
  it('matches the reference and adds up', () => {
    const r = calculateSimpleInterest({ principal: 1000, annualRatePercent: 5, years: 3 });
    expect([r.totalInterest, r.totalAmount]).toEqual([150, 1150]);
    const s = calculateSimpleInterest({ principal: 201.5, annualRatePercent: 1, years: 1 });
    expect([s.totalInterest, s.totalAmount]).toEqual([2.02, 203.52]); // exactly 2.015
    const u = calculateSimpleInterest({ principal: 10.004, annualRatePercent: 10, years: 0.044 });
    expect([u.totalInterest, u.totalAmount]).toEqual([0.04, 10.04]); // separately: 0.04 and 10.048 -> 10.05
  });

  it('is right to the cent for large amounts', () => {
    // exactly 441157490015.034750
    const r = calculateSimpleInterest({ principal: 202831029891.97, annualRatePercent: 7.25, years: 30 });
    expect([r.totalInterest, r.totalAmount]).toEqual([441157490015.03, 643988519907]);
    // exactly 45000000000000.01 * 0.05 = 2250000000000.0005; the sum needs all 16 digits
    const s = calculateSimpleInterest({ principal: 45000000000000.01, annualRatePercent: 5, years: 1 });
    expect([s.totalInterest, s.totalAmount]).toEqual([2250000000000, 47250000000000.01]);
  });
});

describe('calculateSip', () => {
  it('matches the reference', () => {
    const r = calculateSip({ monthlyInvestment: 5000, annualReturnPercent: 12, years: 10 });
    expect([r.maturityValue, r.totalInvested, r.estimatedGain]).toEqual([1161695.38, 600000, 561695.38]);
    expect(calculateSip({ monthlyInvestment: 1000, annualReturnPercent: 12, years: 10, annualStepUpPercent: 10 }).maturityValue).toBe(337432.63);
  });

  it('invested plus gain equals the final value', () => {
    const r = calculateSip({ monthlyInvestment: 1000.5, annualReturnPercent: 7, years: 5, annualStepUpPercent: 3 });
    expect([r.maturityValue, r.totalInvested, r.estimatedGain]).toEqual([76186.32, 63741.48, 12444.84]);
  });

  it('refuses a duration that is not a whole number of months', () => {
    expect(() => calculateSip({ monthlyInvestment: 100, annualReturnPercent: 5, years: 1.3 })).toThrow(/whole number of months/);
  });
});

describe('durations in years', () => {
  it.each([
    [0.583333333, 7, 0.5833333333], // 7 / 12 = 0.58333...
    [0.5833, 7, 0.5833333333],
    [0.58, 7, 0.5833333333],
    [0.0833, 1, 0.0833333333],
    [0.01, 1, 0.0833333333], // nearer to 0 months, but 1 is the least
    [1.3, 16, 1.3333333333],
    [49.99, 600, 50]
  ])('%d years: the error names the nearest whole month, and its value works', (years, months, value) => {
    const advice = `For ${months} month${months === 1 ? '' : 's'} use ${value} (`;
    const run = [
      (y: number) => calculateSip({ monthlyInvestment: 100, annualReturnPercent: 5, years: y }),
      (y: number) => calculateCompoundInterest({ principal: 1000, annualRatePercent: 5, years: y, frequency: 'monthly' }),
      (y: number) => calculateMortgage({ homePrice: 1000, downPayment: 0, annualRatePercent: 5, termYears: y })
    ];
    for (const calculate of run) {
      expect(() => calculate(years)).toThrow(advice);
      expect(calculate(value).monthlySchedule).toHaveLength(months);
    }
  });
});

describe('calculateSavingsGoal', () => {
  const goal = (targetAmount: number, currentSavings: number, annualReturnPercent: number, months: number) =>
    calculateSavingsGoal({ targetAmount, currentSavings, annualReturnPercent, months });

  it('matches the reference when the deposit is a round amount', () => {
    const r = goal(12000, 0, 0, 12);
    expect([r.requiredMonthlyDeposit, r.finalBalance]).toEqual([1000, 12000]);
  });

  it('rounds the deposit up so the target is reached, and reports what that deposit gives', () => {
    const a = goal(1000, 0, 0, 12);
    expect([a.requiredMonthlyDeposit, a.finalBalance, a.totalPrincipalContributed]).toEqual([83.34, 1000.08, 1000.08]);
    const b = goal(20000, 5000, 6, 24);
    expect([b.requiredMonthlyDeposit, b.finalBalance, b.totalPrincipalContributed, b.totalInterestEarned]).toEqual([564.81, 20000.02, 18555.44, 1444.58]);
    const c = goal(50000, 0, 4, 60);
    expect([c.requiredMonthlyDeposit, c.finalBalance]).toEqual([754.16, 50000.04]);
  });

  it.each([
    // Python Decimal: 1e11 / 7 = 14285714285.714, x 7 = 100000000000.04
    [[1e11, 0, 0, 7, 2], [14285714285.72, 100000000000.04]],
    // 323183098.110216, final 12212359905.609720
    [[12212359905.24, 0, 3.3, 36, 2], [323183098.12, 12212359905.61]],
    [[3000000, 0, 0, 7, 6], [428571.428572, 3000000.000004]],
    // 3 cents short: 0.0025 a month, rounded up
    [[5e10, 49999999999.97, 0, 12, 2], [0.01, 50000000000.09]]
  ])('reaches large and precise targets: %j', ([targetAmount, currentSavings, annualReturnPercent, months, decimals], expected) => {
    const r = calculateSavingsGoal({ targetAmount, currentSavings, annualReturnPercent, months, decimals });
    expect([r.requiredMonthlyDeposit, r.finalBalance]).toEqual(expected);
    expect(r.alreadyFunded).toBe(false);
  });

  it('does not round up a deposit that already fits exactly', () => {
    // At 4 % a year, 2 months: 300 * (1 + 1/300) + 300 = 601, and 1/300 has no exact decimal
    const r = goal(601, 0, 4, 2);
    expect([r.requiredMonthlyDeposit, r.finalBalance]).toEqual([300, 601]);
    // 300 * (1 + 1/300) = 301: funded without a deposit
    expect(goal(301, 300, 4, 1)).toMatchObject({ alreadyFunded: true, requiredMonthlyDeposit: 0, finalBalance: 301 });
  });

  it('keeps the deposit right at a rate close to zero', () => {
    expect(goal(10000, 0, 1e-12, 120).requiredMonthlyDeposit).toBe(83.34);
  });

  it('asks for nothing when the savings already reach the target', () => {
    const r = goal(1000, 1000, 0, 12);
    expect([r.alreadyFunded, r.requiredMonthlyDeposit, r.finalBalance]).toEqual([true, 0, 1000]);
  });

  it('refuses a part month', () => {
    expect(() => goal(1000, 0, 0, 2.4)).toThrow(/whole number of months/);
  });
});

describe('calculateCagr, calculateInflation and calculateRuleOf72', () => {
  it('match the reference values', () => {
    expect(calculateCagr({ startValue: 1000, endValue: 2000, years: 10 }).cagrPercent).toBe(7.177);
    const i = calculateInflation({ amount: 1000, annualInflationPercent: 3, years: 10, direction: 'future-cost' });
    expect([i.futureCostEquivalent, i.purchasingPowerOfOriginal]).toEqual([1343.92, 744.09]);
    const r = calculateRuleOf72({ annualRatePercent: 8 });
    expect([r.rule72Years, r.exactDoublingYears]).toEqual([9, 9.01]);
    const rate = calculateRuleOf72({ annualRatePercent: 8, solveFor: 'rate', targetYears: 9 });
    expect([rate.requiredRateRule72, rate.requiredRateExact]).toEqual([8, 8.006]);
  });

  it('do not show a small change as 0 %', () => {
    // Python Decimal: 0.00039999280 % a year, 0.004 % in total; down: -0.00040000720 %
    expect(calculateCagr({ startValue: 1000000, endValue: 1000040, years: 10 })).toMatchObject({
      cagrPercent: 0.0004, totalGrowthPercent: 0.004, absoluteGain: 40, doublingYears: 173290.26
    });
    expect(calculateCagr({ startValue: 1000000, endValue: 999960, years: 10 })).toMatchObject({
      cagrPercent: -0.0004, totalGrowthPercent: -0.004, absoluteGain: -40, doublingYears: null
    });
    expect(calculateCagr({ startValue: 1000000, endValue: 1000000, years: 10 })).toMatchObject({ cagrPercent: 0, totalGrowthPercent: 0 });
    const inflation = { amount: 1000, years: 1, direction: 'future-cost' } as const;
    expect(calculateInflation({ ...inflation, annualInflationPercent: 0.001 }).cumulativeInflationPercent).toBe(0.001);
    expect(calculateInflation({ ...inflation, annualInflationPercent: -0.001 }).cumulativeInflationPercent).toBe(-0.001);
  });

  it('round an exact half up', () => {
    // 100.5 * 1.01 = 101.505
    expect(calculateInflation({ amount: 100.5, annualInflationPercent: 1, years: 1, direction: 'future-cost' }).adjustedAmount).toBe(101.51);
    expect(calculateRuleOf72({ annualRatePercent: 1, principal: 100.5 }).yearlySchedule[0].endingBalance).toBe(101.51);
  });

  it('refuse an overflowing result instead of returning 0', () => {
    expect(() => calculateCagr({ startValue: 1, endValue: 1e10, years: 0.01 })).toThrow(/not a finite number/);
  });

  it('name a percentage or a time that is too large, with advice that works', () => {
    // Python: 2 ** 100 * 100 = 1.27e32 %; 1.6 ** 60 * 100 = 1.77e14 %; 1e15 * 100 = 1e17 %
    const cagr = { startValue: 1000, endValue: 2000, years: 0.01 };
    const inflation = { amount: 1, annualInflationPercent: 60, years: 60, direction: 'purchasing-power' } as const;
    for (const decimals of [0, 2]) {
      expect(() => calculateCagr({ ...cagr, decimals })).toThrow(/^The yearly growth rate is too large.*longer period/);
      expect(() => calculateCagr({ startValue: 0.01, endValue: 1e13, years: 10, decimals })).toThrow(/^The total growth is too large.*closer/);
      expect(() => calculateInflation({ ...inflation, decimals })).toThrow(/^The cumulative inflation is too large.*lower rate/);
    }
    expect(calculateCagr({ ...cagr, years: 1 }).cagrPercent).toBe(100);
    expect(() => calculateRuleOf72({ annualRatePercent: 1e-14 })).toThrow(/^The doubling time is too large.*higher rate/);
    // 2 ** 100 * 100 %; 2 ** (1 / 0.03) * 10000 = 1.08e14, more than 2 decimals can hold
    expect(() => calculateRuleOf72({ annualRatePercent: 8, solveFor: 'rate', targetYears: 0.01 })).toThrow(/^The required rate is too large.*longer target/);
    expect(() => calculateRuleOf72({ annualRatePercent: 8, solveFor: 'rate', targetYears: 0.03 })).toThrow(/^The growth is too large.*smaller principal/);
  });

  it('do not advise fewer decimals when there are none', () => {
    expect(() => roundMoney(1e17, 0)).toThrow(/Use smaller values/);
    expect(() => roundMoney(1e17, 2)).toThrow(/Use fewer decimals or smaller values/);
  });

  it('refuse an unknown direction or solveFor instead of picking one', () => {
    const inflation = { amount: 1000, annualInflationPercent: 3, years: 10 };
    expect(() => calculateInflation({ ...inflation, direction: bad('future') })).toThrow(/direction/);
    expect(() => calculateRuleOf72({ annualRatePercent: 8, solveFor: bad('target') })).toThrow(/solveFor/);
  });

  it('refuse a missing target and an invalid principal instead of assuming values', () => {
    expect(() => calculateRuleOf72({ annualRatePercent: 8, solveFor: 'rate' })).toThrow(/target/i);
    expect(() => calculateRuleOf72({ annualRatePercent: 8, principal: -5 })).toThrow(/principal/i);
    expect(() => calculateRuleOf72({ annualRatePercent: 8, principal: NaN })).toThrow(/principal/i);
  });
});

describe('calculateDiscount', () => {
  it('matches the reference', () => {
    const d = calculateDiscount({ originalPrice: 80, discountPercent: 25 });
    expect([d.finalPrice, d.totalSavings]).toEqual([60, 20]);
  });

  it('derives the final price from the rounded parts', () => {
    // 9.99 - 1.50 = 8.49; - 0.85 = 7.64; tax 0.53; total 8.17 (upstream printed 8.18)
    const d = calculateDiscount({ originalPrice: 9.99, discountPercent: 15, extraDiscountPercent: 10, taxPercent: 7 });
    expect([d.firstDiscountAmount, d.priceAfterFirst, d.extraDiscountAmount, d.subtotalAfterDiscounts, d.totalSavings, d.taxAmount, d.finalPrice])
      .toEqual([1.5, 8.49, 0.85, 7.64, 2.35, 0.53, 8.17]);
    expect(d.effectiveDiscountPercent).toBe(23.5);
  });

  it('follows the decimals option', () => {
    const d = calculateDiscount({ originalPrice: 999, discountPercent: 15, taxPercent: 10, decimals: 0 });
    expect([d.firstDiscountAmount, d.subtotalAfterDiscounts, d.taxAmount, d.finalPrice]).toEqual([150, 849, 85, 934]);
  });
});

describe('calculateVat', () => {
  const vat = (amount: number, vatRatePercent: number, mode: 'add' | 'remove', decimals?: number) => {
    const r = calculateVat({ amount, vatRatePercent, mode, decimals });
    return [r.netAmount, r.vatAmount, r.grossAmount];
  };

  it('net plus tax equals gross', () => {
    expect(vat(120, 20, 'remove')).toEqual([100, 20, 120]);
    expect(vat(0.21, 20, 'remove')).toEqual([0.18, 0.03, 0.21]);
    expect(vat(3.65, 10, 'add')).toEqual([3.65, 0.37, 4.02]);
    expect(vat(1001, 8, 'add', 0)).toEqual([1001, 80, 1081]);
  });

  it('net plus tax equals gross, and tax is right, for every price from 0.01 to 30.00', () => {
    for (let cents = 1; cents <= 3000; cents++) {
      for (const rate of [5.5, 7, 20]) {
        // whole-number arithmetic: rate * 10 is whole
        const [net, tax, gross] = vat(cents / 100, rate, 'add').map((v) => Math.round(v * 100));
        expect([net, tax, gross]).toEqual([cents, Math.floor((cents * rate * 10 + 500) / 1000), cents + tax]);
        const [net2, tax2, gross2] = vat(cents / 100, rate, 'remove').map((v) => Math.round(v * 100));
        const divisor = 1000 + rate * 10;
        expect([net2, gross2]).toEqual([Math.floor((2 * cents * 1000 + divisor) / (2 * divisor)), cents]);
        expect(net2 + tax2).toBe(gross2);
      }
    }
  });

  it('refuses an unknown mode instead of removing the tax', () => {
    expect(() => calculateVat({ amount: 100, vatRatePercent: 20, mode: bad('ADD') })).toThrow(/mode/);
  });
});

describe('calculateTip', () => {
  it('matches the reference', () => {
    const t = calculateTip({ billAmount: 50, tipPercent: 20, splitCount: 1 });
    expect([t.tipAmount, t.totalBill, t.roundingAmount]).toEqual([10, 60, 0]);
  });

  it('refuses a part person and an unknown rounding', () => {
    expect(() => calculateTip({ billAmount: 50, tipPercent: 20, splitCount: 2.4 })).toThrow(/whole number/);
    expect(() => calculateTip({ billAmount: 50, tipPercent: 20, splitCount: 2, roundPerPerson: bad('down') })).toThrow(/roundPerPerson/);
  });

  it('refuses rounding that would pay less than the bill', () => {
    expect(() => calculateTip({ billAmount: 100.4, tipPercent: 0, splitCount: 1, roundPerPerson: 'nearest' })).toThrow(/less than the bill/);
    const t = calculateTip({ billAmount: 100.4, tipPercent: 10, splitCount: 1, roundPerPerson: 'nearest' });
    expect([t.totalBill, t.tipAmount]).toEqual([110, 9.6]);
  });

  it('reports the cents lost or gained in the split', () => {
    const lost = calculateTip({ billAmount: 100, tipPercent: 0, splitCount: 3 });
    expect([lost.perPersonTotal, lost.roundingAmount]).toEqual([33.33, -0.01]);
    const gained = calculateTip({ billAmount: 200, tipPercent: 0, splitCount: 3 });
    expect([gained.perPersonTotal, gained.roundingAmount]).toEqual([66.67, 0.01]);
  });

  it('does not round a whole share up by one', () => {
    // 8.80 + 15 % + 10 % = 11.00 exactly
    expect(calculateTip({ billAmount: 8.8, tipPercent: 15, taxPercent: 10, splitCount: 1, roundPerPerson: 'up' }).perPersonTotal).toBe(11);
  });

  it('takes the tip on the bill before or after tax', () => {
    // tax 10: 15 % of 100 = 15, or 15 % of 110 = 16.50
    const tip = { billAmount: 100, taxPercent: 10, tipPercent: 15, splitCount: 1 };
    const tipAndTotal = (tipOnPreTax?: boolean) => {
      const t = calculateTip({ ...tip, tipOnPreTax });
      return [t.tipAmount, t.totalBill];
    };
    expect(tipAndTotal(false)).toEqual([16.5, 126.5]);
    expect(tipAndTotal(true)).toEqual([15, 125]);
    expect(tipAndTotal()).toEqual([15, 125]);
  });

  it('bill plus tax plus tip equals the total', () => {
    // 1.45 + 0.07 (5 %, 0.0725) + 0.15 (10 %, 0.145) = 1.67
    const t = calculateTip({ billAmount: 1.45, tipPercent: 10, taxPercent: 5, splitCount: 1 });
    expect([t.taxAmount, t.tipAmount, t.totalBill]).toEqual([0.07, 0.15, 1.67]);
  });
});

describe('calculateSplitBill', () => {
  it('matches the reference', () => {
    const s = calculateSplitBill({ subtotal: 100, people: 4, taxPercent: 10, tipPercent: 20 });
    expect([s.grandTotal, s.perPersonTotal, s.roundingAmount]).toEqual([130, 32.5, 0]);
  });

  it('reports the rounding amount so the parts add up', () => {
    const up = calculateSplitBill({ subtotal: 100, people: 3, taxPercent: 0, tipPercent: 0, extraFee: 1, rounding: 'up-dollar' });
    expect([up.perPersonTotal, up.grandTotal, up.roundingAmount]).toEqual([34, 102, 1]);
    const none = calculateSplitBill({ subtotal: 100, people: 3, taxPercent: 0, tipPercent: 0 });
    expect([none.perPersonTotal, none.grandTotal, none.roundingAmount]).toEqual([33.33, 100, -0.01]);
    // per person: 33.33 + 3.33 + 5.00 = 41.66, share 125 / 3 = 41.67
    const parts = calculateSplitBill({ subtotal: 100, people: 3, taxPercent: 10, tipPercent: 15 });
    expect([parts.perPersonBase, parts.perPersonTax, parts.perPersonTip, parts.perPersonTotal, parts.perPersonRounding])
      .toEqual([33.33, 3.33, 5, 41.67, 0.01]);
  });

  it('does not round an exact half up by another half', () => {
    // 4.40 + 10 % + 15 % = 5.50 exactly
    expect(calculateSplitBill({ subtotal: 4.4, people: 1, taxPercent: 10, tipPercent: 15, rounding: 'up-half' }).perPersonTotal).toBe(5.5);
  });

  it('refuses a part person, an unknown rounding and half units without decimals', () => {
    const base = { subtotal: 100, taxPercent: 0, tipPercent: 0 };
    expect(() => calculateSplitBill({ ...base, people: 2.4 })).toThrow(/whole number/);
    expect(() => calculateSplitBill({ ...base, people: 3, rounding: bad('up') })).toThrow(/rounding/);
    expect(() => calculateSplitBill({ ...base, people: 3, rounding: 'up-half', decimals: 0 })).toThrow(/decimals/);
  });
});

describe('compareUnitPrices', () => {
  const item = (id: string, price: number, quantity: number, unit: string) => ({ id, name: id.toUpperCase(), price, quantity, unit });

  it('matches the reference', () => {
    const r = compareUnitPrices([item('a', 2.5, 500, 'g'), item('b', 4, 1, 'kg')]);
    expect(r.bestIds).toEqual(['b']);
    expect(r.options.map((o) => [o.pricePerDisplayUnit, o.percentMoreThanBest])).toEqual([[0.5, 25], [0.4, 0]]);
  });

  it('reports every tied item as best', () => {
    // 1.10 for 1 kg and 3.30 for 3 kg are the same price; floating point made the second look cheaper
    const r = compareUnitPrices([item('a', 1.1, 1, 'kg'), item('b', 3.3, 3, 'kg'), item('c', 2, 1, 'kg')]);
    expect(r.bestIds).toEqual(['a', 'b']);
    expect(r.bestId).toBe('a');
    expect(r.options.map((o) => o.isBest)).toEqual([true, true, false]);
  });

  it('gives null, not 0 %, when the best price is 0', () => {
    const r = compareUnitPrices([item('a', 0, 1, 'kg'), item('b', 5, 1, 'kg')]);
    expect(r.options.map((o) => o.percentMoreThanBest)).toEqual([0, null]);
  });

  it('keeps a very small unit price visible', () => {
    // 0.01 per 1,000,000 g = 0.000001 per 100 g
    const r = compareUnitPrices([item('a', 0.01, 1000, 'kg'), item('b', 0.02, 1000, 'kg')]);
    expect(r.options.map((o) => o.pricePerDisplayUnit)).toEqual([0.000001, 0.000002]);
  });

  it('names an unsupported unit', () => {
    expect(() => compareUnitPrices([item('a', 1, 1, 'constructor'), item('b', 1, 1, 'constructor')])).toThrow(/Unsupported unit: constructor/);
    expect(() => compareUnitPrices([item('a', 1, 1, 'g')])).toThrow(/at least 2/);
  });
});

describe('calculateElectricityCost', () => {
  it('matches the reference', () => {
    const r = calculateElectricityCost({ watts: 1000, hoursPerDay: 1, daysPerMonth: 30, ratePerKwh: 0.25 });
    expect([r.kwhPerMonth, r.costPerMonth]).toEqual([30, 7.5]);
  });

  it('a year is 12 of the given months, not 365 days', () => {
    const r = calculateElectricityCost({ watts: 1000, hoursPerDay: 1, daysPerMonth: 20, ratePerKwh: 0.25 });
    expect([r.kwhPerMonth, r.kwhPerYear, r.costPerMonth, r.costPerYear]).toEqual([20, 240, 5, 60]);
  });

  it('does not round a small consumption to 0', () => {
    // 0.03 W * 0.1 h = 0.000003 kWh a day, 0.00009 a month
    const r = calculateElectricityCost({ watts: 0.03, hoursPerDay: 0.1, daysPerMonth: 30, ratePerKwh: 0.25 });
    expect([r.kwhPerHour, r.kwhPerDay, r.kwhPerMonth]).toEqual([0.00003, 0.000003, 0.00009]);
  });
});

describe('calculateFuelCost', () => {
  const base = {
    distance: 100, distanceUnit: 'km', efficiency: 6, efficiencyUnit: 'l_per_100km', fuelPrice: 1.8, fuelPriceUnit: 'per_liter'
  } as const;

  it('matches the reference', () => {
    const r = calculateFuelCost(base);
    expect([r.litersNeeded, r.totalCost]).toEqual([6, 10.8]);
  });

  it('doubles a round trip', () => {
    // 930 km * 6.5 / 100 = 60.45 L; * 1.789 = 108.14505
    const r = calculateFuelCost({ ...base, distance: 465, efficiency: 6.5, fuelPrice: 1.789, roundTrip: true });
    expect([r.totalDistanceKm, r.litersNeeded, r.totalCost]).toEqual([930, 60.45, 108.15]);
  });

  it('divides the distance by kilometres per litre', () => {
    // 100 / 15 = 6.67 L; * 1.80 = 12.00
    const r = calculateFuelCost({ ...base, efficiency: 15, efficiencyUnit: 'km_per_l' });
    expect([r.litersNeeded, r.totalCost]).toEqual([6.67, 12]);
  });

  it('keeps US and UK gallons apart', () => {
    // 100 mi at 40 mpg = 2.5 gallons: 9.4635 L (US) or 11.3652 L (UK); 2.5 US gallons at 4.00 = 10.00
    const us = calculateFuelCost({ ...base, distanceUnit: 'mi', efficiency: 40, efficiencyUnit: 'mpg_us', fuelPrice: 4, fuelPriceUnit: 'per_gallon_us' });
    expect([us.litersNeeded, us.totalCost]).toEqual([9.46, 10]);
    expect(calculateFuelCost({ ...base, distanceUnit: 'mi', efficiency: 40, efficiencyUnit: 'mpg_uk' }).litersNeeded).toBe(11.37);
  });

  it.each([
    ['distanceUnit', 'miles'],
    ['efficiencyUnit', 'mpg'],
    ['fuelPriceUnit', 'per_gallon_uk']
  ])('refuses the unknown %s %s', (field, value) => {
    expect(() => calculateFuelCost({ ...base, [field]: value })).toThrow(new RegExp(field));
  });
});
