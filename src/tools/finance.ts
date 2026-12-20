import type { ScheduleRow } from '../../vendor/jellykit/engines/finance-calculators';
import { type Family, type Field, ToolError } from '../lib/operation';

// Engines load only when an operation runs, so that the list stays fast.
const engine = () => import('../../vendor/jellykit/engines/finance-calculators');

const amount: Field = { type: 'number', minimum: 0 };
const positive: Field = { type: 'number', exclusiveMinimum: 0 };
const percent: Field = { type: 'number', minimum: 0, description: '5 means 5 %.' };
const people: Field = { type: 'integer', minimum: 1, maximum: 200 };
const decimals: Field = { type: 'integer', minimum: 0, maximum: 6, description: 'Decimals of the money amounts. Default 2.' };
const schedule: Field = { type: 'string', enum: ['none', 'yearly', 'per_period'], description: 'Table of the years or of every payment. Default none.' };

const ONE_BY_ONE = 'Each amount of the schedule is rounded on its own, so a row can be off by one cent.';
const MAX_SCHEDULE_LENGTH = 18_000;

/** The chosen schedule in compact rows. "moved" is what was paid or deposited in the period. */
function table(choice: string | undefined, found: { yearlySchedule: ScheduleRow[]; monthlySchedule: ScheduleRow[] }, moved: 'payment' | 'deposit') {
  if (!choice || choice === 'none') return undefined;
  const rows = (choice === 'yearly' ? found.yearlySchedule : found.monthlySchedule).map((row) =>
    moved === 'payment'
      ? [row.period, row.contributionOrPayment, row.interestPart, row.principalPart, row.endingBalance]
      : [row.period, row.contributionOrPayment, row.interestPart, row.endingBalance]
  );
  const { length } = JSON.stringify(rows);
  if (length > MAX_SCHEDULE_LENGTH) {
    throw new ToolError('TOO_LARGE', `The schedule has ${rows.length} rows, which is too long for one answer`, 'Use schedule: yearly.');
  }
  return { columns: [choice === 'yearly' ? 'year' : 'period', moved, 'interest', ...(moved === 'payment' ? ['principal'] : []), 'balance'], rows };
}

const PERIODS: Record<string, number> = { monthly: 12, biweekly: 26, weekly: 52 };
const TIP_ROUNDING: Record<string, 'none' | 'up' | 'nearest'> = { none: 'none', up_to_whole: 'up', nearest_whole: 'nearest' };
const SPLIT_ROUNDING: Record<string, 'none' | 'up-dollar' | 'up-half'> = { none: 'none', up_to_whole: 'up-dollar', up_to_half: 'up-half' };
/** The US measures carry their country in the name. */
const PRICE_UNITS: Record<string, string> = { fl_oz_us: 'fl_oz', gal_us: 'gal' };

/** What the shares together lack or exceed, in words. */
function shareWarning(difference: number, count: number): string[] {
  if (difference === 0) return [];
  return [`${count} equal shares come to ${Math.abs(difference)} ${difference < 0 ? 'less' : 'more'} than the total.`];
}

/** An amount given with more decimals than the result shows: it is rounded, and the result can move by a cent. */
function roundedFirst(given: Record<string, number | undefined>, places = 2): string[] {
  return Object.entries(given).flatMap(([field, value = 0]) => {
    const [digits, exponent = '0'] = String(value).split('e');
    const needed = (digits.split('.')[1]?.length ?? 0) - Number(exponent);
    if (needed <= places) return [];
    return [`${field} is rounded to ${places} decimals, which can change the last digit of the result.${places < 6 ? ` For a finer result, add decimals: ${Math.min(needed, 6)}.` : ''}`];
  });
}

const TAX_HINT = 'tax_percent is added on top: only if not included';
const TAX_ADDED = 'The tax is added to the given amount, which is taken as before tax.';

export const finance: Family = {
  id: 'finance',
  title: 'Money, loans and savings',
  operations: [
    {
      name: 'loan',
      title: 'Calculate the monthly payment, total interest and total cost of a fixed-rate loan, with an amortisation table',
      fields: {
        principal: positive,
        annual_rate_percent: percent,
        term_months: { type: 'integer', minimum: 1, maximum: 1200 },
        extra_payment_per_period: { ...amount, description: 'Paid on top of each payment.' },
        payment_frequency: { type: 'string', enum: ['monthly', 'biweekly', 'weekly'], description: 'Default monthly. biweekly is every two weeks.' },
        origination_fee: { ...amount, description: 'An amount, added to the total cost and not to the loan.' },
        schedule,
        decimals
      },
      required: ['principal', 'annual_rate_percent', 'term_months'],
      example: { principal: 10000, annual_rate_percent: 5, term_months: 60, payment_frequency: 'monthly' },
      async run({ principal, annual_rate_percent, term_months, extra_payment_per_period, payment_frequency = 'monthly', origination_fee, schedule: choice, decimals: places }) {
        const found = (await engine()).calculateLoan({
          principal,
          annualRatePercent: annual_rate_percent,
          termMonths: term_months,
          extraPayment: extra_payment_per_period,
          frequency: payment_frequency,
          originationFee: origination_fee,
          decimals: places
        });
        const rows = table(choice, found, 'payment');
        return {
          result: {
            payment: found.basePeriodicPayment,
            ...(extra_payment_per_period && { payment_with_extra: found.periodicPayment }),
            payment_frequency,
            number_of_payments: found.actualPeriods,
            ...(extra_payment_per_period && { payments_saved: found.periodsSaved, interest_saved: found.interestSaved }),
            total_interest: found.totalInterest,
            ...(origination_fee && { origination_fee: found.originationFee }),
            total_cost: found.totalCost,
            schedule: rows
          },
          assumptions: [
            `The yearly rate is nominal: it is divided by ${PERIODS[payment_frequency]}. Payments are made at the end of each period.`,
            'Totals use the unrounded payment, so a bank that rounds each payment can differ by a few cents. Borrower insurance is not included.',
            ...(rows ? [ONE_BY_ONE] : [])
          ]
        };
      }
    },
    {
      name: 'mortgage',
      title: "Calculate a mortgage's monthly payment from price, deposit, rate and term, with optional tax and charges",
      fields: {
        home_price: positive,
        down_payment_amount: { ...amount, description: 'An amount, not a percentage.' },
        annual_rate_percent: percent,
        term_years: { type: 'number', exclusiveMinimum: 0, maximum: 50 },
        annual_property_tax: { ...amount, description: 'An amount per year.' },
        annual_insurance: { ...amount, description: 'Home or borrower insurance, an amount per year.' },
        monthly_hoa: { ...amount, description: 'Monthly charges of the building.' },
        pmi_rate_percent: { ...percent, description: 'US mortgage insurance, % of the loan per year. Counted only when the loan is above 80 % of the price.' },
        extra_monthly_payment: amount,
        schedule,
        decimals
      },
      required: ['home_price', 'down_payment_amount', 'annual_rate_percent', 'term_years'],
      example: { home_price: 300000, down_payment_amount: 30000, annual_rate_percent: 6, term_years: 30 },
      async run(args) {
        const { annual_property_tax, annual_insurance, monthly_hoa, pmi_rate_percent, extra_monthly_payment } = args;
        const found = (await engine()).calculateMortgage({
          homePrice: args.home_price,
          downPayment: args.down_payment_amount,
          annualRatePercent: args.annual_rate_percent,
          termYears: args.term_years,
          annualPropertyTax: annual_property_tax,
          annualInsurance: annual_insurance,
          monthlyHoa: monthly_hoa,
          pmiRatePercent: pmi_rate_percent,
          extraMonthlyPayment: extra_monthly_payment,
          decimals: args.decimals
        });
        const rows = table(args.schedule, found, 'payment');
        const hasExtras = annual_property_tax || annual_insurance || monthly_hoa || pmi_rate_percent || extra_monthly_payment;
        return {
          result: {
            loan_amount: found.loanAmount,
            down_payment_percent: found.downPaymentPercent,
            loan_to_value_percent: found.ltvPercent,
            monthly_payment: found.monthlyPrincipalAndInterest,
            ...(annual_property_tax && { monthly_property_tax: found.monthlyPropertyTax }),
            ...(annual_insurance && { monthly_insurance: found.monthlyInsurance }),
            ...(monthly_hoa && { monthly_hoa: found.monthlyHoa }),
            ...(pmi_rate_percent && { monthly_mortgage_insurance: found.monthlyPmi }),
            ...(hasExtras && { total_monthly_payment: found.totalMonthlyPayment }),
            number_of_payments: found.monthsToPayoff,
            total_interest: found.totalInterest,
            loan_and_interest: found.totalLoanCost,
            schedule: rows
          },
          assumptions: [
            'monthly_payment is loan and interest only. The yearly rate is nominal: it is divided by 12.',
            'Totals use the unrounded payment, so a bank that rounds each payment can differ by a few cents. Purchase costs such as notary fees are not included.',
            ...(annual_insurance || pmi_rate_percent ? [] : ['No insurance is included: none was given.']),
            ...(pmi_rate_percent
              ? [
                  found.monthlyPmi > 0
                    ? 'The mortgage insurance is the one of the first month; when it ends is not calculated.'
                    : 'No mortgage insurance is counted: the loan is not above 80 % of the price, or the amount rounds to 0.'
                ]
              : []),
            ...(rows ? [ONE_BY_ONE] : [])
          ]
        };
      }
    },
    {
      name: 'compound_interest',
      title: 'Calculate the final amount of savings at compound interest, with or without end-of-month deposits',
      fields: {
        principal: amount,
        annual_rate_percent: percent,
        years: { type: 'number', exclusiveMinimum: 0, maximum: 100, description: 'A whole number of months: 1.5 is 18 months.' },
        compounding: { type: 'string', enum: ['annually', 'semi_annually', 'quarterly', 'monthly', 'daily', 'continuous'] },
        monthly_contribution: { ...amount, description: 'Paid at the end of each month. For the start of the month, use recurring_investment.' },
        schedule: { ...schedule, description: 'Table of the years or of every month. Default none.' },
        decimals
      },
      required: ['principal', 'annual_rate_percent', 'years', 'compounding'],
      example: { principal: 1000, annual_rate_percent: 5, years: 10, compounding: 'annually' },
      async run({ principal, annual_rate_percent, years, compounding, monthly_contribution, schedule: choice, decimals: places }) {
        const found = (await engine()).calculateCompoundInterest({
          principal,
          annualRatePercent: annual_rate_percent,
          years,
          frequency: compounding.replace('_', '-'),
          monthlyContribution: monthly_contribution,
          decimals: places
        });
        const rows = table(choice, found, 'deposit');
        // Months that end between two interest dates are valued at the equivalent monthly rate.
        const perYear = { annually: 1, semi_annually: 2, quarterly: 4, monthly: 12, daily: 365 }[compounding as string];
        const isBetweenDates = perYear !== undefined && perYear < 12 && (monthly_contribution > 0 || choice === 'per_period' || !Number.isInteger(years * perYear));
        return {
          result: {
            final_balance: found.finalBalance,
            total_paid_in: found.totalContributions,
            total_interest: found.totalInterest,
            effective_annual_rate_percent: found.effectiveAnnualRatePercent,
            schedule: rows
          },
          assumptions: [
            ...(monthly_contribution ? ['Contributions are made at the end of each month. total_paid_in includes the principal.'] : []),
            ...(compounding === 'annually' ? [] : [`The yearly rate is nominal: ${perYear ? `it is divided by ${perYear}` : 'interest is added without pause'}, so a year brings the effective rate.`]),
            ...(isBetweenDates ? ['Between two interest dates, the money grows at the equivalent monthly rate.'] : []),
            ...(rows ? [ONE_BY_ONE] : [])
          ]
        };
      }
    },
    {
      name: 'simple_interest',
      title: 'Calculate simple interest on a sum, with no interest on interest: the amount owed and the yearly interest',
      fields: { principal: positive, annual_rate_percent: percent, years: { type: 'number', exclusiveMinimum: 0, maximum: 100 }, decimals },
      required: ['principal', 'annual_rate_percent', 'years'],
      example: { principal: 1000, annual_rate_percent: 5, years: 3 },
      async run({ principal, annual_rate_percent, years, decimals: places }) {
        const found = (await engine()).calculateSimpleInterest({ principal, annualRatePercent: annual_rate_percent, years, decimals: places });
        return { result: { interest: found.totalInterest, total: found.totalAmount, interest_per_year: found.annualInterest } };
      }
    },
    {
      name: 'recurring_investment',
      title: 'Calculate what a fixed payment at the start of each month grows to, at an assumed constant return',
      fields: {
        monthly_investment: positive,
        annual_return_percent: percent,
        years: { type: 'number', exclusiveMinimum: 0, maximum: 60, description: 'A whole number of months: 1.5 is 18 months.' },
        annual_step_up_percent: { ...percent, description: 'Yearly increase of the deposit. Default 0.' },
        schedule: { ...schedule, description: 'Table of the years or of every month. Default none.' },
        decimals
      },
      required: ['monthly_investment', 'annual_return_percent', 'years'],
      hint: 'month end or starting amount: compound_interest',
      example: { monthly_investment: 5000, annual_return_percent: 12, years: 10 },
      async run({ monthly_investment, annual_return_percent, years, annual_step_up_percent, schedule: choice, decimals: places }) {
        const found = (await engine()).calculateSip({
          monthlyInvestment: monthly_investment,
          annualReturnPercent: annual_return_percent,
          years,
          annualStepUpPercent: annual_step_up_percent,
          decimals: places
        });
        const rows = table(choice, found, 'deposit');
        return {
          result: {
            final_value: found.maturityValue,
            total_invested: found.totalInvested,
            gain: found.estimatedGain,
            gain_percent: found.absoluteReturnPercent,
            ...(annual_step_up_percent && { last_monthly_investment: found.finalMonthlySip }),
            schedule: rows
          },
          assumptions: ['Deposits are made at the start of each month, and the yearly rate is divided by 12. The return is assumed constant.', ...(rows ? [ONE_BY_ONE] : [])]
        };
      }
    },
    {
      name: 'savings_goal',
      title: 'Work out the monthly deposit needed to reach a savings target by a set date, with any savings already held',
      fields: {
        target_amount: positive,
        annual_return_percent: percent,
        months: { type: 'integer', minimum: 1, maximum: 1200 },
        current_savings: { ...amount, description: 'Default 0.' },
        schedule: { ...schedule, description: 'Table of the years or of every month. Default none.' },
        decimals
      },
      required: ['target_amount', 'annual_return_percent', 'months'],
      example: { target_amount: 12000, annual_return_percent: 0, months: 12 },
      async run({ target_amount, annual_return_percent, months, current_savings = 0, schedule: choice, decimals: places }) {
        const found = (await engine()).calculateSavingsGoal({
          targetAmount: target_amount,
          currentSavings: current_savings,
          annualReturnPercent: annual_return_percent,
          months,
          decimals: places
        });
        const rows = table(choice, found, 'deposit');
        return {
          result: {
            monthly_deposit: found.requiredMonthlyDeposit,
            final_balance: found.finalBalance,
            total_paid_in: found.totalPrincipalContributed,
            total_interest: found.totalInterestEarned,
            ...(found.alreadyFunded && { reached_without_deposits: true }),
            schedule: rows
          },
          assumptions: [
            'Deposits are made at the end of each month, and the yearly rate is divided by 12. The deposit is rounded up, so that the target is reached.',
            ...(current_savings > 0 ? ['total_paid_in includes the current savings.'] : []),
            ...(rows ? [ONE_BY_ONE] : [])
          ]
        };
      }
    },
    {
      name: 'cagr',
      title: 'Calculate the average annual growth rate, or CAGR, between two values over a set number of years',
      fields: { start_value: positive, end_value: positive, years: { type: 'number', exclusiveMinimum: 0, maximum: 200 }, decimals },
      required: ['start_value', 'end_value', 'years'],
      example: { start_value: 1000, end_value: 2000, years: 10 },
      async run({ start_value, end_value, years, decimals: places }) {
        const found = (await engine()).calculateCagr({ startValue: start_value, endValue: end_value, years, decimals: places });
        return {
          result: {
            cagr_percent: found.cagrPercent,
            total_growth_percent: found.totalGrowthPercent,
            gain: found.absoluteGain,
            ...(found.doublingYears !== null && { years_to_double: found.doublingYears })
          }
        };
      }
    },
    {
      name: 'inflation',
      title: 'Calculate a future price and the loss of purchasing power of a sum, at an assumed yearly inflation rate',
      fields: {
        amount: positive,
        annual_inflation_percent: { type: 'number', minimum: -50, maximum: 200, description: '3 means 3 %.' },
        years: { type: 'number', exclusiveMinimum: 0, maximum: 150 },
        decimals
      },
      required: ['amount', 'annual_inflation_percent', 'years'],
      example: { amount: 1000, annual_inflation_percent: 3, years: 10 },
      async run({ amount: value, annual_inflation_percent, years, decimals: places }) {
        const found = (await engine()).calculateInflation({
          amount: value,
          annualInflationPercent: annual_inflation_percent,
          years,
          // Only for a field that is left out here; both amounts are in the result.
          direction: 'future-cost',
          decimals: places
        });
        return {
          result: {
            future_cost: found.futureCostEquivalent,
            purchasing_power: found.purchasingPowerOfOriginal,
            cumulative_inflation_percent: found.cumulativeInflationPercent
          },
          assumptions: ["future_cost is what the same goods cost at the end; purchasing_power is what the amount is then worth in today's money. The rate is the same every year."]
        };
      }
    },
    {
      name: 'doubling_time',
      title: 'Find how many years a sum takes to double at a given rate, or the rate needed to double it in a set time',
      fields: {
        annual_rate_percent: { ...positive, maximum: 200, description: '8 means 8 %.' },
        target_years: { type: 'number', exclusiveMinimum: 0, maximum: 200 }
      },
      required: [],
      hint: 'exactly 1 of the 2',
      example: { annual_rate_percent: 8 },
      async run({ annual_rate_percent, target_years }) {
        if ((annual_rate_percent === undefined) === (target_years === undefined)) {
          throw new ToolError('INVALID_INPUT', 'Give exactly one of annual_rate_percent and target_years', 'The rate gives the years to double, and the years give the rate.');
        }
        const { calculateRuleOf72 } = await engine();
        const assumptions = ['Interest is added once a year.'];
        if (target_years !== undefined) {
          const found = calculateRuleOf72({ annualRatePercent: 0, solveFor: 'rate', targetYears: target_years });
          return { result: { exact_rate_percent: found.requiredRateExact, rule_of_72_rate_percent: found.requiredRateRule72 }, assumptions };
        }
        const found = calculateRuleOf72({ annualRatePercent: annual_rate_percent });
        return { result: { exact_years: found.exactDoublingYears, rule_of_72_years: found.rule72Years }, assumptions };
      }
    },
    {
      name: 'discount',
      title: 'Calculate the price after a discount and the amount saved, with a second discount and tax if needed',
      fields: {
        original_price: amount,
        discount_percent: percent,
        extra_discount_percent: { ...percent, description: 'Applied to the price already reduced.' },
        tax_percent: { ...percent, description: 'Added after the discounts. Leave it out when the price includes tax.' },
        decimals
      },
      required: ['original_price', 'discount_percent'],
      hint: TAX_HINT,
      example: { original_price: 80, discount_percent: 25 },
      async run({ original_price, discount_percent, extra_discount_percent, tax_percent, decimals: places }) {
        const found = (await engine()).calculateDiscount({
          originalPrice: original_price,
          discountPercent: discount_percent,
          extraDiscountPercent: extra_discount_percent,
          taxPercent: tax_percent,
          decimals: places
        });
        return {
          result: {
            final_price: found.finalPrice,
            saving: found.totalSavings,
            ...(extra_discount_percent && { price_after_first_discount: found.priceAfterFirst, total_discount_percent: found.effectiveDiscountPercent }),
            ...(tax_percent && { price_before_tax: found.subtotalAfterDiscounts, tax: found.taxAmount })
          },
          assumptions: [
            ...(extra_discount_percent ? ['The extra discount applies to the price already reduced.'] : []),
            ...(tax_percent ? ['The tax is added after the discounts; the saving is before tax.'] : [])
          ],
          warnings: roundedFirst({ original_price }, places)
        };
      }
    },
    {
      name: 'vat',
      title: 'Add VAT to an amount excluding tax (HT), or remove it from one including tax (TTC), with all three values',
      fields: { amount, vat_rate_percent: percent, mode: { type: 'string', enum: ['add', 'remove'] }, decimals },
      required: ['amount', 'vat_rate_percent', 'mode'],
      hint: 'add: amount is net/HT; remove: gross/TTC',
      example: { amount: 120, vat_rate_percent: 20, mode: 'remove' },
      async run({ amount: value, vat_rate_percent, mode, decimals: places }) {
        const found = (await engine()).calculateVat({ amount: value, vatRatePercent: vat_rate_percent, mode, decimals: places });
        return {
          result: { net: found.netAmount, vat: found.vatAmount, gross: found.grossAmount },
          assumptions: [`The given amount is ${mode === 'add' ? 'net (HT)' : 'gross (TTC)'}.`],
          warnings: roundedFirst({ amount: value }, places)
        };
      }
    },
    {
      name: 'tip',
      title: "Calculate a tip as a percentage of the bill, plus the total and each person's share, with optional tax",
      fields: {
        bill_amount: { ...amount, description: 'Before tax, when tax_percent is given.' },
        tip_percent: percent,
        people: { ...people, description: 'Default 1.' },
        tax_percent: { ...percent, description: 'Added to the bill. Leave it out when the bill includes tax.' },
        tip_on_pre_tax: { type: 'boolean', description: 'Only with tax_percent. Default true.' },
        round_per_person: { type: 'string', enum: ['none', 'up_to_whole', 'nearest_whole'], description: 'Rounds each share; the tip takes the difference. Default none.' },
        decimals
      },
      required: ['bill_amount', 'tip_percent'],
      hint: TAX_HINT,
      example: { bill_amount: 50, tip_percent: 20 },
      async run({ bill_amount, tip_percent, people: count = 1, tax_percent, tip_on_pre_tax, round_per_person = 'none', decimals: places }) {
        if (tip_on_pre_tax !== undefined && tax_percent === undefined) {
          throw new ToolError('INVALID_INPUT', 'tip_on_pre_tax needs tax_percent, with bill_amount before tax', 'Give both, or leave tip_on_pre_tax out: the tip is then on the whole bill_amount.');
        }
        const { calculateTip } = await engine();
        let found: ReturnType<typeof calculateTip>;
        try {
          found = calculateTip({
            billAmount: bill_amount,
            tipPercent: tip_percent,
            splitCount: count,
            taxPercent: tax_percent,
            tipOnPreTax: tip_on_pre_tax,
            roundPerPerson: TIP_ROUNDING[round_per_person],
            decimals: places
          });
        } catch (error) {
          // The engine names its own settings here.
          if (!/nearest whole amount/.test((error as Error).message)) throw error;
          throw new ToolError('INVALID_INPUT', 'Rounding each share to the nearest whole amount pays less than the bill', 'Use round_per_person: up_to_whole or none.');
        }
        return {
          result: {
            tip: found.tipAmount,
            ...(tax_percent && { tax: found.taxAmount }),
            total: found.totalBill,
            ...(count > 1 && { per_person: found.perPersonTotal, tip_per_person: found.perPersonTip }),
            ...(round_per_person !== 'none' && { actual_tip_percent: found.effectiveTipPercent })
          },
          assumptions: [
            ...(tax_percent ? [TAX_ADDED, `The tip is calculated on the bill ${tip_on_pre_tax === false ? 'with' : 'before'} tax.`] : []),
            ...(round_per_person === 'none' ? [] : ['Each share is rounded to a whole amount, and the tip takes the difference.'])
          ],
          warnings: [...roundedFirst({ bill_amount }, places), ...shareWarning(found.roundingAmount, count)]
        };
      }
    },
    {
      name: 'split_bill',
      title: 'Split a bill into equal shares, with tax, tip and fees, and round each share',
      fields: {
        subtotal: amount,
        people,
        tax_percent: { ...percent, description: 'Added to the subtotal. Default 0.' },
        tip_percent: { ...percent, description: 'On the subtotal before tax. Default 0.' },
        extra_fee: { ...amount, description: 'One amount for the whole bill.' },
        round_per_person: { type: 'string', enum: ['none', 'up_to_whole', 'up_to_half'], description: 'Default none.' },
        decimals
      },
      required: ['subtotal', 'people'],
      hint: `equal shares; ${TAX_HINT}`,
      example: { subtotal: 100, people: 4, tax_percent: 10, tip_percent: 20 },
      async run({ subtotal, people: count, tax_percent = 0, tip_percent = 0, extra_fee, round_per_person = 'none', decimals: places = 2 }) {
        if (round_per_person === 'up_to_half' && places === 0) {
          throw new ToolError('INVALID_INPUT', 'Shares rounded to a half need at least 1 decimal', 'Leave decimals out, or use round_per_person: up_to_whole.');
        }
        const { calculateSplitBill, roundMoney } = await engine();
        const found = calculateSplitBill({
          subtotal,
          taxPercent: tax_percent,
          tipPercent: tip_percent,
          people: count,
          extraFee: extra_fee,
          rounding: SPLIT_ROUNDING[round_per_person],
          decimals: places
        });
        const isRounded = round_per_person !== 'none';
        return {
          result: {
            total: isRounded ? roundMoney(found.grandTotal - found.roundingAmount, places) : found.grandTotal,
            per_person: found.perPersonTotal,
            ...(tax_percent > 0 && { tax: found.taxAmount }),
            ...(tip_percent > 0 && { tip: found.tipAmount }),
            ...(extra_fee && { extra_fee: found.extraFee }),
            ...(isRounded && { collected: found.grandTotal, rounding: found.roundingAmount })
          },
          assumptions: [...(tax_percent > 0 ? [TAX_ADDED] : []), ...(tip_percent > 0 && tax_percent > 0 ? ['The tip is calculated on the subtotal before tax.'] : [])],
          warnings: [...roundedFirst({ subtotal, extra_fee }, places), ...shareWarning(found.roundingAmount, count)]
        };
      }
    },
    {
      name: 'compare_unit_prices',
      title: 'Compare the price per kilo, litre, metre or piece of several products, and find the cheapest',
      fields: {
        items: {
          type: 'array',
          minItems: 2,
          maxItems: 50,
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', minLength: 1, maxLength: 200 },
              price: amount,
              quantity: positive,
              unit: { type: 'string', enum: ['mg', 'g', 'kg', 'oz', 'lb', 'ml', 'l', 'fl_oz_us', 'gal_us', 'pcs', 'dozen', 'cm', 'm', 'ft'] }
            },
            required: ['name', 'price', 'quantity', 'unit'],
            additionalProperties: false
          },
          card: '[{name,price,quantity,unit:mg|g|kg|oz|lb|ml|l|fl_oz_us|gal_us|pcs|dozen|cm|m|ft}]',
          description: 'All prices in one currency. price is for the whole quantity.'
        },
        decimals
      },
      required: ['items'],
      example: { items: [{ name: 'A', price: 2.5, quantity: 500, unit: 'g' }, { name: 'B', price: 4, quantity: 1, unit: 'kg' }] },
      async run({ items, decimals: places = 2 }) {
        const given = items as { name: string; price: number; quantity: number; unit: string }[];
        const found = (await engine()).compareUnitPrices(
          given.map((item, i) => ({ ...item, id: String(i + 1), unit: PRICE_UNITS[item.unit] ?? item.unit })),
          { decimals: places }
        );
        return {
          result: { prices_per: found.displayUnitLabel, best_item_numbers: found.bestIds.map(Number) },
          data: found.options.map((option) => ({
            number: Number(option.id),
            name: option.name,
            unit_price: option.pricePerDisplayUnit,
            is_best: option.isBest,
            percent_more_than_best: option.percentMoreThanBest
          })),
          assumptions: ['All prices are in the same currency.'],
          warnings: found.options.some((option) => option.percentMoreThanBest === null) ? ['The best price is 0, so there is no percentage for the others.'] : []
        };
      }
    },
    {
      name: 'electricity_cost',
      title: "Convert an appliance's watts and hours of use into kWh and cost per month and year, at your price per kWh",
      fields: {
        watts: positive,
        hours_per_day: { type: 'number', exclusiveMinimum: 0, maximum: 24 },
        days_per_month: { type: 'number', exclusiveMinimum: 0, maximum: 31 },
        rate_per_kwh: amount,
        decimals
      },
      required: ['watts', 'hours_per_day', 'days_per_month', 'rate_per_kwh'],
      example: { watts: 1000, hours_per_day: 1, days_per_month: 30, rate_per_kwh: 0.25 },
      async run({ watts, hours_per_day, days_per_month, rate_per_kwh, decimals: places }) {
        const found = (await engine()).calculateElectricityCost({
          watts,
          hoursPerDay: hours_per_day,
          daysPerMonth: days_per_month,
          ratePerKwh: rate_per_kwh,
          decimals: places
        });
        const costs = { cost_per_month: found.costPerMonth, cost_per_year: found.costPerYear, cost_per_day_of_use: found.costPerDay };
        const hidden = rate_per_kwh > 0 ? Object.entries(costs).flatMap(([name, cost]) => (cost === 0 ? [name] : [])) : [];
        return {
          result: { kwh_per_month: found.kwhPerMonth, kwh_per_year: found.kwhPerYear, ...costs },
          assumptions: ['A year is 12 times the given month. The fixed part of the bill is not included.'],
          warnings: hidden.length ? [`Too small to show, not free: ${hidden.join(', ')}. Use more decimals, at most 6.`] : []
        };
      }
    },
    {
      name: 'fuel_cost',
      title: 'Calculate the fuel a car trip needs and its cost, from distance, fuel use and fuel price, one way or return',
      fields: {
        distance: positive,
        distance_unit: { type: 'string', enum: ['km', 'mi'] },
        efficiency: positive,
        efficiency_unit: { type: 'string', enum: ['l_per_100km', 'km_per_l', 'mpg_us', 'mpg_uk'] },
        fuel_price: amount,
        fuel_price_unit: { type: 'string', enum: ['per_liter', 'per_gallon_us'] },
        round_trip: { type: 'boolean', description: 'Counts the distance twice. Default false.' },
        decimals
      },
      required: ['distance', 'distance_unit', 'efficiency', 'efficiency_unit', 'fuel_price', 'fuel_price_unit'],
      example: { distance: 100, distance_unit: 'km', efficiency: 6, efficiency_unit: 'l_per_100km', fuel_price: 1.8, fuel_price_unit: 'per_liter' },
      async run({ distance, distance_unit, efficiency, efficiency_unit, fuel_price, fuel_price_unit, round_trip, decimals: places }) {
        const found = (await engine()).calculateFuelCost({
          distance,
          distanceUnit: distance_unit,
          efficiency,
          efficiencyUnit: efficiency_unit,
          fuelPrice: fuel_price,
          fuelPriceUnit: fuel_price_unit,
          roundTrip: round_trip,
          decimals: places
        });
        return {
          result: {
            total_cost: found.totalCost,
            liters: found.litersNeeded,
            ...(fuel_price_unit === 'per_gallon_us' && { gallons_us: found.gallonsUsNeeded }),
            ...(distance_unit === 'km'
              ? { total_distance_km: found.totalDistanceKm, cost_per_km: found.costPerKm }
              : { total_distance_miles: found.totalDistanceMiles, cost_per_mile: found.costPerMile })
          },
          assumptions: round_trip ? ['The distance is counted twice, for the way there and back.'] : []
        };
      }
    }
  ]
};
