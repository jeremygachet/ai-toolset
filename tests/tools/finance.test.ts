import { describe, expect, it } from 'vitest';
import { card } from '../../src/lib/operation';
import { finance } from '../../src/tools/finance';
import { call } from './helpers';

// The expected amounts were worked out with Python's decimal module at 60 digits or more, or by hand.
const result = async (operation: string, args: object) => {
  const answer = await call(operation, args);
  expect(answer.error, JSON.stringify(answer.error)).toBeUndefined();
  return answer.result as any;
};
const refusal = async (operation: string, args: object) => {
  const { error } = await call(operation, args);
  expect(error?.code, operation).toBe('INVALID_INPUT');
  return `${error!.message} | ${error!.fix}`;
};

describe('the family', () => {
  it('has the 16 operations of the catalogue, and each example works', async () => {
    expect(finance.operations.map(({ name }) => name).sort()).toEqual(
      ['cagr', 'compare_unit_prices', 'compound_interest', 'discount', 'doubling_time', 'electricity_cost', 'fuel_cost', 'inflation', 'loan', 'mortgage', 'recurring_investment', 'savings_goal', 'simple_interest', 'split_bill', 'tip', 'vat']
    );
    for (const { name, example } of finance.operations) await result(name, example);
  });
  it('keeps the cards usable', () => {
    for (const operation of finance.operations) expect(card(operation).length, operation.name).toBeLessThanOrEqual(310);
  });
  it('refuses unknown and negative values, and wrong decimals', async () => {
    const vat = { amount: 10, vat_rate_percent: 20, mode: 'add' };
    await refusal('vat', { ...vat, mode: 'plus' });
    await refusal('vat', { ...vat, amount: -1 });
    await refusal('vat', { ...vat, decimals: 7 });
    await refusal('vat', { ...vat, currency: 'EUR' });
  });
});

describe('loan', () => {
  const loan = { principal: 10000, annual_rate_percent: 5, term_months: 60 };
  it('matches the references', async () => {
    const answer = await call('loan', { ...loan, payment_frequency: 'monthly' });
    expect(answer.result).toEqual({ payment: 188.71, payment_frequency: 'monthly', number_of_payments: 60, total_interest: 1322.74, total_cost: 11322.74 });
    expect(answer.assumptions!.join(' ')).toMatch(/divided by 12.*unrounded payment/);
    expect(await result('loan', { principal: 200000, annual_rate_percent: 6, term_months: 360 })).toMatchObject({ payment: 1199.1, total_interest: 231676.38 });
    expect(await result('loan', { principal: 1200, annual_rate_percent: 0, term_months: 12 })).toMatchObject({ payment: 100, total_interest: 0 });
  });
  it('counts extra payments, fees and other frequencies', async () => {
    expect(await result('loan', { ...loan, extra_payment_per_period: 50, origination_fee: 100 })).toMatchObject({
      payment: 188.71,
      payment_with_extra: 238.71,
      number_of_payments: 47,
      payments_saved: 13,
      total_interest: 1012.7,
      interest_saved: 310.04,
      origination_fee: 100,
      total_cost: 11112.7
    });
    const biweekly = await call('loan', { ...loan, payment_frequency: 'biweekly' });
    expect(biweekly.result).toMatchObject({ payment: 87.01, number_of_payments: 130, total_interest: 1311.59 });
    expect(biweekly.assumptions![0]).toContain('divided by 26');
  });
  it('does not add a payment through rounding', async () => {
    expect(await result('loan', { principal: 1e9, annual_rate_percent: 7, term_months: 360 })).toMatchObject({ number_of_payments: 360 });
  });
  it('gives compact schedules', async () => {
    const answer = await call('loan', { ...loan, schedule: 'per_period' });
    const { schedule } = answer.result as any;
    expect(schedule.columns).toEqual(['period', 'payment', 'interest', 'principal', 'balance']);
    expect(schedule.rows).toHaveLength(60);
    expect(schedule.rows[0]).toEqual([1, 188.71, 41.67, 147.05, 9852.95]);
    expect(schedule.rows[59]).toEqual([60, 188.71, 0.78, 187.93, 0]);
    expect(answer.assumptions!.join(' ')).toContain('off by one cent');
    const yearly = (await result('loan', { ...loan, schedule: 'yearly' })).schedule;
    expect(yearly.rows).toHaveLength(5);
    expect(yearly.rows[0][1]).toBe(2264.55);
    expect(yearly.rows.at(-1)[4]).toBe(0);
    expect(await result('loan', { ...loan, schedule: 'none' })).not.toHaveProperty('schedule');
  });
  it('gives 30 years of months, and points to yearly beyond', async () => {
    expect((await result('loan', { principal: 250000, annual_rate_percent: 3.6, term_months: 300, schedule: 'per_period' })).schedule.rows).toHaveLength(300);
    expect((await call('loan', { principal: 200000, annual_rate_percent: 6, term_months: 600, schedule: 'per_period' })).error).toMatchObject({ code: 'TOO_LARGE', fix: expect.stringContaining('yearly') });
  });
  it('refuses wrong input', async () => {
    for (const wrong of [{ term_months: 12.5 }, { term_months: 0 }, { principal: 0 }, { annual_rate_percent: -1 }, { annual_rate_percent: 201 }, { payment_frequency: 'daily' }, { schedule: 'monthly' }]) await refusal('loan', { ...loan, ...wrong });
    expect(await refusal('loan', { ...loan, term_months: 5, payment_frequency: 'weekly' })).toContain('multiple of 3');
  });
});

describe('mortgage', () => {
  const home = { home_price: 300000, down_payment_amount: 30000, annual_rate_percent: 6, term_years: 30 };
  it('adds no insurance unless given', async () => {
    const answer = await call('mortgage', home);
    expect(answer.result).toEqual({ loan_amount: 270000, down_payment_percent: 10, loan_to_value_percent: 90, monthly_payment: 1618.79, number_of_payments: 360, total_interest: 312763.11, loan_and_interest: 582763.11 });
    expect(answer.assumptions!.join(' ')).toContain('No insurance is included');
  });
  it('adds what is given', async () => {
    const answer = await call('mortgage', { ...home, annual_property_tax: 1200, annual_insurance: 600, monthly_hoa: 80, pmi_rate_percent: 0.5 });
    expect(answer.result).toMatchObject({ monthly_property_tax: 100, monthly_insurance: 50, monthly_hoa: 80, monthly_mortgage_insurance: 112.5, total_monthly_payment: 1961.29 });
    expect(answer.assumptions!.join(' ')).toContain('when it ends');
    expect(await call('mortgage', { ...home, down_payment_amount: 60000, pmi_rate_percent: 0.5 })).toMatchObject({ result: { monthly_mortgage_insurance: 0 }, assumptions: expect.arrayContaining([expect.stringContaining('not above 80 %')]) });
  });
  it('says what the totals leave out', async () => {
    expect((await call('mortgage', home)).assumptions!.join(' ')).toMatch(/unrounded payment.*notary/);
  });
  it('refuses wrong input', async () => {
    for (const wrong of [{ annual_property_tax: -1 }, { annual_insurance: -1 }, { monthly_hoa: -1 }, { pmi_rate_percent: -0.5 }, { down_payment_amount: 300000 }]) await refusal('mortgage', { ...home, ...wrong });
    expect(await refusal('mortgage', { ...home, term_years: 20.3 })).toContain('whole number of months');
  });
});

describe('savings', () => {
  const savings = { principal: 1000, annual_rate_percent: 5, years: 10, compounding: 'annually' };
  it('compounds interest', async () => {
    const answer = await call('compound_interest', savings);
    expect(answer.result).toEqual({ final_balance: 1628.89, total_paid_in: 1000, total_interest: 628.89, effective_annual_rate_percent: 5 });
    expect(answer.assumptions).toBeUndefined();
    for (const [compounding, expected] of [['semi_annually', 1050.63], ['daily', 1051.27], ['continuous', 1051.27]]) {
      expect(await result('compound_interest', { ...savings, years: 1, compounding })).toMatchObject({ final_balance: expected });
    }
  });
  it('adds contributions at month end', async () => {
    const answer = await call('compound_interest', { principal: 1000, annual_rate_percent: 6, years: 1, compounding: 'monthly', monthly_contribution: 100, schedule: 'per_period' });
    expect(answer.result).toMatchObject({ final_balance: 2295.23, total_paid_in: 2200, total_interest: 95.23, effective_annual_rate_percent: 6.168 });
    expect(answer.assumptions![0]).toContain('end of each month');
    expect((answer.result as any).schedule).toMatchObject({ columns: ['period', 'deposit', 'interest', 'balance'], rows: expect.arrayContaining([[1, 100, 5, 1105]]) });
  });
  it('says that the yearly rate is nominal when interest is added more than once a year', async () => {
    const said = async (compounding: string) => (await call('compound_interest', { ...savings, compounding })).assumptions?.join(' ');
    expect(await said('monthly')).toMatch(/nominal.*divided by 12/);
    expect(await said('semi_annually')).toMatch(/nominal.*divided by 2\b/);
    expect(await said('daily')).toMatch(/nominal.*divided by 365/);
    expect(await said('continuous')).toContain('nominal');
    expect(await said('annually')).toBeUndefined();
  });
  it('says how interest grows between two dates', async () => {
    // 1000 x 1.05^1.5
    expect(await call('compound_interest', { ...savings, years: 1.5 })).toMatchObject({ result: { final_balance: 1075.93 }, assumptions: [expect.stringContaining('equivalent monthly rate')] });
  });
  it('refuses wrong input', async () => {
    for (const wrong of [{ years: 1.03 }, { compounding: 'yearly' }, { compounding: undefined }, { monthly_contribution: -1 }, { principal: 0 }]) await refusal('compound_interest', { ...savings, ...wrong });
    expect((await call('compound_interest', { ...savings, years: 100, schedule: 'per_period' })).error).toMatchObject({ code: 'TOO_LARGE', fix: expect.stringContaining('yearly') });
  });
  it('computes simple interest', async () => {
    expect(await result('simple_interest', { principal: 1000, annual_rate_percent: 5, years: 3 })).toEqual({ interest: 150, total: 1150, interest_per_year: 50 });
  });
  it('invests at the start of each month', async () => {
    const answer = await call('recurring_investment', { monthly_investment: 5000, annual_return_percent: 12, years: 10 });
    expect(answer.result).toMatchObject({ final_value: 1161695.38, total_invested: 600000, gain: 561695.38 });
    expect(answer.assumptions![0]).toContain('start of each month');
    expect(await result('recurring_investment', { monthly_investment: 100, annual_return_percent: 12, years: 2, annual_step_up_percent: 10, schedule: 'yearly' })).toMatchObject({
      final_value: 2852.41,
      total_invested: 2520,
      last_monthly_investment: 110,
      schedule: { rows: [[1, 1200, expect.any(Number), expect.any(Number)], [2, 1320, expect.any(Number), 2852.41]] }
    });
    await refusal('recurring_investment', { monthly_investment: 100, annual_return_percent: 5, years: 1.01 });
  });
  it('finds the deposit for a goal, rounded up', async () => {
    const answer = await call('savings_goal', { target_amount: 12000, annual_return_percent: 0, months: 12 });
    expect(answer.result).toEqual({ monthly_deposit: 1000, final_balance: 12000, total_paid_in: 12000, total_interest: 0 });
    expect(answer.assumptions![0]).toMatch(/end of each month.*rounded up/);
    const goal = await result('savings_goal', { target_amount: 10000, annual_return_percent: 3, months: 24, current_savings: 1000 });
    expect(goal.monthly_deposit).toBe(361.84);
    expect(goal.final_balance).toBeGreaterThanOrEqual(10000);
    expect(await result('savings_goal', { target_amount: 100, annual_return_percent: 0, months: 3, current_savings: 100 })).toMatchObject({ monthly_deposit: 0, reached_without_deposits: true });
    await refusal('savings_goal', { target_amount: 100, annual_return_percent: 0, months: 1.5 });
  });
  it('computes growth, inflation and doubling', async () => {
    expect(await result('cagr', { start_value: 1000, end_value: 2000, years: 10 })).toEqual({ cagr_percent: 7.177, total_growth_percent: 100, gain: 1000, years_to_double: 10 });
    expect(await result('cagr', { start_value: 2000, end_value: 1000, years: 10 })).not.toHaveProperty('years_to_double');
    const inflation = await call('inflation', { amount: 1000, annual_inflation_percent: 3, years: 10 });
    expect(inflation.result).toEqual({ future_cost: 1343.92, purchasing_power: 744.09, cumulative_inflation_percent: 34.39 });
    expect(inflation.assumptions![0]).toContain("today's money");
    expect(await result('doubling_time', { annual_rate_percent: 8 })).toEqual({ exact_years: 9.01, rule_of_72_years: 9 });
    expect(await result('doubling_time', { target_years: 10 })).toEqual({ exact_rate_percent: 7.177, rule_of_72_rate_percent: 7.2 });
    for (const args of [{}, { annual_rate_percent: 8, target_years: 9 }]) expect(await refusal('doubling_time', args)).toContain('exactly one');
    await refusal('doubling_time', { annual_rate_percent: 0 });
  });
});

describe('prices', () => {
  it('says when a given amount is rounded before the calculation', async () => {
    const said = (field: string, decimals: number) => [expect.stringMatching(new RegExp(`${field}.*rounded to 2 decimals.*decimals: ${decimals}`))];
    expect((await call('discount', { original_price: 0.2516, discount_percent: 10 })).warnings).toEqual(said('original_price', 4));
    expect(await call('discount', { original_price: 0.2516, discount_percent: 10, decimals: 4 })).toMatchObject({ result: { final_price: 0.2264 } });
    expect((await call('vat', { amount: 1.0149, vat_rate_percent: 20, mode: 'add' })).warnings).toEqual(said('amount', 4));
    expect((await call('tip', { bill_amount: 33.335, tip_percent: 0 })).warnings).toEqual(said('bill_amount', 3));
    expect((await call('split_bill', { subtotal: 10, extra_fee: 1.005, people: 1 })).warnings).toEqual(said('extra_fee', 3));
    // Beyond 6 decimals there is no finer setting to point to.
    expect((await call('vat', { amount: 1e-7, vat_rate_percent: 20, mode: 'add' })).warnings).toEqual([expect.stringContaining('decimals: 6')]);
    for (const args of [{ amount: 1200.5 }, { amount: 1.0149, decimals: 4 }]) expect((await call('vat', { ...args, vat_rate_percent: 20, mode: 'add' })).warnings).toBeUndefined();
  });
  it('says that a tax is added to the bill, and needs it for a tip before or after tax', async () => {
    for (const [name, args] of [['tip', { bill_amount: 110, tip_percent: 10, tax_percent: 10 }], ['split_bill', { subtotal: 110, people: 4, tax_percent: 10 }]] as const) {
      expect((await call(name, args)).assumptions!.join(' ')).toContain('tax is added to the given amount');
    }
    for (const name of ['tip', 'split_bill', 'discount']) expect(card(finance.operations.find((operation) => operation.name === name)!)).toContain('only if not included');
    for (const tip_on_pre_tax of [true, false]) expect(await refusal('tip', { bill_amount: 110, tip_percent: 10, tip_on_pre_tax })).toContain('tax_percent');
  });
  it('says when a cost is too small to show', async () => {
    const lamp = { watts: 5, hours_per_day: 1, days_per_month: 30, rate_per_kwh: 0.2516 };
    expect((await call('electricity_cost', lamp)).warnings).toEqual([expect.stringMatching(/cost_per_day_of_use.*decimals/)]);
    expect((await call('electricity_cost', { ...lamp, decimals: 4 })).warnings).toBeUndefined();
    expect((await call('electricity_cost', { ...lamp, rate_per_kwh: 0 })).warnings).toBeUndefined();
  });
  it('applies discounts', async () => {
    expect(await result('discount', { original_price: 80, discount_percent: 25 })).toEqual({ final_price: 60, saving: 20 });
    const answer = await call('discount', { original_price: 100, discount_percent: 20, extra_discount_percent: 10, tax_percent: 20 });
    expect(answer.result).toEqual({ final_price: 86.4, saving: 28, price_after_first_discount: 80, total_discount_percent: 28, price_before_tax: 72, tax: 14.4 });
    expect(answer.assumptions![0]).toContain('already reduced');
    await refusal('discount', { original_price: 100, discount_percent: 101 });
  });
  it('adds and removes VAT, with parts that add up', async () => {
    expect(await call('vat', { amount: 120, vat_rate_percent: 20, mode: 'remove' })).toMatchObject({ result: { net: 100, vat: 20, gross: 120 }, assumptions: [expect.stringContaining('TTC')] });
    expect(await call('vat', { amount: 1200, vat_rate_percent: 20, mode: 'add' })).toMatchObject({ result: { net: 1200, vat: 240, gross: 1440 }, assumptions: [expect.stringContaining('HT')] });
    expect(await result('vat', { amount: 0.21, vat_rate_percent: 20, mode: 'remove' })).toEqual({ net: 0.18, vat: 0.03, gross: 0.21 });
    expect(await result('vat', { amount: 3.65, vat_rate_percent: 10, mode: 'add' })).toEqual({ net: 3.65, vat: 0.37, gross: 4.02 });
    // 10.075 is a little less in binary; as written it rounds up.
    expect(await result('vat', { amount: 10.075, vat_rate_percent: 0, mode: 'add' })).toMatchObject({ net: 10.08 });
    expect(await result('vat', { amount: 100, vat_rate_percent: 5.5, mode: 'remove', decimals: 4 })).toEqual({ net: 94.7867, vat: 5.2133, gross: 100 });
    await refusal('vat', { amount: 1e300, vat_rate_percent: 20, mode: 'add' });
  });
  it('computes tips', async () => {
    expect(await result('tip', { bill_amount: 50, tip_percent: 20 })).toEqual({ tip: 10, total: 60 });
    expect(await call('tip', { bill_amount: 100, tip_percent: 0, people: 3 })).toMatchObject({ result: { per_person: 33.33 }, warnings: ['3 equal shares come to 0.01 less than the total.'] });
    expect(await result('tip', { bill_amount: 100, tip_percent: 10, tax_percent: 10 })).toMatchObject({ tip: 10, total: 120 });
    expect(await call('tip', { bill_amount: 100, tip_percent: 10, tax_percent: 10, tip_on_pre_tax: false })).toMatchObject({ result: { tip: 11, total: 121 }, assumptions: expect.arrayContaining(['The tip is calculated on the bill with tax.']) });
    expect(await result('tip', { bill_amount: 50, tip_percent: 10, people: 4, round_per_person: 'up_to_whole' })).toMatchObject({ per_person: 14, total: 56, tip: 6, actual_tip_percent: 12 });
    expect(await refusal('tip', { bill_amount: 100, tip_percent: 0, people: 3, round_per_person: 'nearest_whole' })).toMatch(/less than the bill.*up_to_whole/);
    expect(await result('tip', { bill_amount: 100, tip_percent: 10, people: 4, round_per_person: 'nearest_whole' })).toMatchObject({ per_person: 28, total: 112, tip: 12 });
    await refusal('tip', { bill_amount: 100, tip_percent: 10, people: 1.5 });
  });
  it('splits a bill', async () => {
    expect(await result('split_bill', { subtotal: 100, people: 4, tax_percent: 10, tip_percent: 20 })).toEqual({ total: 130, per_person: 32.5, tax: 10, tip: 20 });
    expect(await call('split_bill', { subtotal: 100, people: 4, tax_percent: 10, tip_percent: 20, round_per_person: 'up_to_whole' })).toMatchObject({
      result: { total: 130, per_person: 33, collected: 132, rounding: 2 },
      warnings: ['4 equal shares come to 2 more than the total.']
    });
    expect(await result('split_bill', { subtotal: 100, people: 3, round_per_person: 'up_to_half' })).toEqual({ total: 100, per_person: 33.5, collected: 100.5, rounding: 0.5 });
    expect(await result('split_bill', { subtotal: 10, people: 2, extra_fee: 3 })).toEqual({ total: 13, per_person: 6.5, extra_fee: 3 });
    expect(await refusal('split_bill', { subtotal: 100, people: 3, round_per_person: 'up_to_half', decimals: 0 })).toContain('at least 1 decimal');
    for (const wrong of [{ people: 2.5 }, { people: 0 }, { round_per_person: 'nearest_whole' }]) await refusal('split_bill', { subtotal: 100, people: 4, ...wrong });
  });
  it('compares unit prices, with names as data', async () => {
    const a = { name: 'A', price: 2.5, quantity: 500, unit: 'g' };
    const answer = await call('compare_unit_prices', { items: [a, { name: 'B', price: 4, quantity: 1, unit: 'kg' }] });
    expect(answer.result).toEqual({ prices_per: '100 g', best_item_numbers: [2] });
    expect(answer.untrusted_content).toEqual([
      { number: 1, name: 'A', unit_price: 0.5, is_best: false, percent_more_than_best: 25 },
      { number: 2, name: 'B', unit_price: 0.4, is_best: true, percent_more_than_best: 0 }
    ]);
  });
  it('reports ties, free items and US measures', async () => {
    const kilo = (price: number, quantity: number) => ({ name: 'x', price, quantity, unit: 'kg' });
    expect(await result('compare_unit_prices', { items: [kilo(1.1, 1), kilo(3.3, 3), kilo(5, 1)] })).toMatchObject({ best_item_numbers: [1, 2] });
    const free = await call('compare_unit_prices', { items: [kilo(0, 1), kilo(5, 1)] });
    expect((free.untrusted_content as any)[1].percent_more_than_best).toBeNull();
    expect(free.warnings).toHaveLength(1);
    // A US gallon is 3.785411784 litres.
    expect((await call('compare_unit_prices', { items: [{ name: 'g', price: 3.785411784, quantity: 1, unit: 'gal_us' }, { name: 'l', price: 2, quantity: 1, unit: 'l' }] })).untrusted_content).toMatchObject([{ unit_price: 1 }, { unit_price: 2 }]);
    await refusal('compare_unit_prices', { items: [kilo(1, 1)] });
    await refusal('compare_unit_prices', { items: [kilo(1, 1), { ...kilo(1, 1), unit: 'l' }] });
    await refusal('compare_unit_prices', { items: [kilo(1, 1), { ...kilo(1, 1), unit: 'gal' }] });
    await refusal('compare_unit_prices', { items: [kilo(1, 1), { ...kilo(1, 1), currency: 'EUR' }] });
  });
  it('computes electricity, with a year of 12 such months', async () => {
    const device = { watts: 1000, hours_per_day: 1, days_per_month: 30, rate_per_kwh: 0.25 };
    expect(await result('electricity_cost', device)).toEqual({ kwh_per_month: 30, cost_per_month: 7.5, kwh_per_year: 360, cost_per_year: 90, cost_per_day_of_use: 0.25 });
    expect(await call('electricity_cost', { ...device, days_per_month: 20 })).toMatchObject({ result: { kwh_per_year: 240 }, assumptions: [expect.stringContaining('12 times')] });
    await refusal('electricity_cost', { ...device, hours_per_day: 25 });
  });
  it('computes fuel in every unit', async () => {
    const trip = { distance: 100, distance_unit: 'km', efficiency: 6, efficiency_unit: 'l_per_100km', fuel_price: 1.8, fuel_price_unit: 'per_liter' };
    expect(await result('fuel_cost', trip)).toEqual({ total_cost: 10.8, liters: 6, total_distance_km: 100, cost_per_km: 0.108 });
    expect(await call('fuel_cost', { ...trip, round_trip: true })).toMatchObject({ result: { total_cost: 21.6, total_distance_km: 200 }, assumptions: [expect.stringContaining('twice')] });
    const miles = { ...trip, distance_unit: 'mi' };
    expect(await result('fuel_cost', miles)).toMatchObject({ liters: 9.66, total_distance_miles: 100 });
    expect(await result('fuel_cost', { ...miles, efficiency: 30, efficiency_unit: 'mpg_us', fuel_price: 3.5, fuel_price_unit: 'per_gallon_us' })).toMatchObject({ liters: 12.62, gallons_us: 3.33, total_cost: 11.67 });
    expect(await result('fuel_cost', { ...miles, efficiency: 30, efficiency_unit: 'mpg_uk' })).toMatchObject({ liters: 15.15 });
    expect(await result('fuel_cost', { ...trip, efficiency: 20, efficiency_unit: 'km_per_l' })).toMatchObject({ liters: 5 });
    await refusal('fuel_cost', { ...trip, fuel_price_unit: 'per_gallon_uk' });
    await refusal('fuel_cost', { ...trip, efficiency_unit: 'mpg' });
  });
});
