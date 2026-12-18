export type M53Mode =
  | 'amount-in-words'
  | 'cagr'
  | 'compound-interest'
  | 'discount'
  | 'electricity-cost'
  | 'emi'
  | 'fuel-cost'
  | 'inflation'
  | 'loan'
  | 'mortgage'
  | 'rule-of-72'
  | 'savings-goal'
  | 'simple-interest'
  | 'sip'
  | 'split-bill'
  | 'tip'
  | 'unit-price'
  | 'vat';

export interface M53ToolSpec {
  slug: string;
  mode: M53Mode;
  hasSchedule: boolean;
}

export const M53_TOOL_SPECS: Record<string, M53ToolSpec> = {
  'amount-in-words': { slug: 'amount-in-words', mode: 'amount-in-words', hasSchedule: false },
  'cagr-calculator': { slug: 'cagr-calculator', mode: 'cagr', hasSchedule: true },
  'compound-interest': { slug: 'compound-interest', mode: 'compound-interest', hasSchedule: true },
  'discount-calculator': { slug: 'discount-calculator', mode: 'discount', hasSchedule: false },
  'electricity-cost-calculator': { slug: 'electricity-cost-calculator', mode: 'electricity-cost', hasSchedule: false },
  'emi-calculator': { slug: 'emi-calculator', mode: 'emi', hasSchedule: true },
  'fuel-cost-calculator': { slug: 'fuel-cost-calculator', mode: 'fuel-cost', hasSchedule: false },
  'inflation-calculator': { slug: 'inflation-calculator', mode: 'inflation', hasSchedule: true },
  'loan-calculator': { slug: 'loan-calculator', mode: 'loan', hasSchedule: true },
  'mortgage-calculator': { slug: 'mortgage-calculator', mode: 'mortgage', hasSchedule: true },
  'rule-of-72': { slug: 'rule-of-72', mode: 'rule-of-72', hasSchedule: true },
  'savings-goal': { slug: 'savings-goal', mode: 'savings-goal', hasSchedule: true },
  'simple-interest': { slug: 'simple-interest', mode: 'simple-interest', hasSchedule: true },
  'sip-calculator': { slug: 'sip-calculator', mode: 'sip', hasSchedule: true },
  'split-bill': { slug: 'split-bill', mode: 'split-bill', hasSchedule: false },
  'tip-calculator': { slug: 'tip-calculator', mode: 'tip', hasSchedule: false },
  'unit-price': { slug: 'unit-price', mode: 'unit-price', hasSchedule: false },
  'vat-calculator': { slug: 'vat-calculator', mode: 'vat', hasSchedule: false }
};

export interface ScheduleRow {
  period: number;
  label: string;
  openingBalance: number;
  contributionOrPayment: number;
  principalPart: number;
  interestPart: number;
  endingBalance: number;
  cumulativeInterest: number;
  cumulativePrincipal: number;
}

/** A fraction of whole numbers (d > 0), so that everyday money sums carry no floating-point noise. */
interface Exact {
  n: bigint;
  d: bigint;
}

function toExact(value: number | string): Exact {
  const match = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]\d+))?$/.exec(String(value));
  if (!match) {
    throw new Error(`The amount is not a finite number (${value}). Use less extreme values.`);
  }
  const [, sign, int, frac = '', exponent = '0'] = match;
  const n = BigInt(`${sign}${int}${frac}`);
  const shift = Number(exponent) - frac.length;
  return shift >= 0 ? { n: n * 10n ** BigInt(shift), d: 1n } : { n, d: 10n ** BigInt(-shift) };
}

const plus = (a: Exact, b: Exact): Exact => ({ n: a.n * b.d + b.n * a.d, d: a.d * b.d });
const times = (a: Exact, b: Exact): Exact => ({ n: a.n * b.n, d: a.d * b.d });
/** The divisor must be greater than 0. */
const over = (a: Exact, b: Exact): Exact => ({ n: a.n * b.d, d: a.d * b.n });
const HUNDRED = toExact(100);

/**
 * Rounds half away from zero, or up for a positive amount. Throws when a number cannot hold that many digits:
 * give `tooLarge` when the value is not an amount in the decimals the caller chose.
 */
function roundExact(value: Exact, decimals: number, mode: 'nearest' | 'up' = 'nearest', tooLarge?: string): number {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 20) {
    throw new Error('decimals must be a whole number from 0 to 20.');
  }
  const negative = value.n < 0n;
  const scaled = (negative ? -value.n : value.n) * 10n ** BigInt(decimals);
  const units =
    mode === 'up' ? (scaled + value.d - 1n) / value.d : (2n * scaled + value.d) / (2n * value.d);
  if (units === 0n) return 0;
  const size = Number(`${units}e-${decimals}`);
  // Near the limit the nearest number can print as a neighbouring cent
  const shown = toExact(size);
  if (units > BigInt(Number.MAX_SAFE_INTEGER) || shown.n * 10n ** BigInt(decimals) !== units * shown.d) {
    const advice = decimals > 0 ? 'Use fewer decimals or smaller values.' : 'Use smaller values.';
    throw new Error(tooLarge ?? `The amount is too large to be exact to ${decimals} decimals. ${advice}`);
  }
  return negative ? -size : size;
}

/** Decimal rounding of the number as written, half away from zero: 10.075 gives 10.08. */
export function roundMoney(value: number, decimals = 2): number {
  return roundExact(toExact(value), decimals);
}

/** Exact sum of amounts, rounded once. */
function addMoney(decimals: number, ...amounts: number[]): number {
  return roundExact(amounts.map(toExact).reduce(plus), decimals);
}

// Growth over many periods has too many digits for fractions. It is computed on whole numbers scaled by 10^150
// ("fine" values), far more digits than any amount needs.
const ONE = 10n ** 150n;
/** More than the error of any fine result, and far less than any amount: a half that is off by less is a half. */
const FINE_NOISE = 10n ** 110n;

function toFine(value: Exact | number): bigint {
  const { n, d } = typeof value === 'number' ? toExact(value) : value;
  const fine = (n * ONE) / d;
  if (fine === 0n && n !== 0n) throw new Error('A value is too close to 0 to calculate with. Use less extreme values.');
  return fine;
}

const fineTimes = (a: bigint, b: bigint): bigint => (a * b) / ONE;
const fineOver = (a: bigint, b: bigint): bigint => (a * ONE) / b;

/** The fine value with its error moved past a possible half, away from zero. */
const settle = (value: bigint): Exact => ({
  n: value > 0n ? value + FINE_NOISE : value < 0n ? value - FINE_NOISE : 0n,
  d: ONE
});
const roundFine = (value: bigint, decimals: number, tooLarge?: string): number =>
  roundExact(settle(value), decimals, 'nearest', tooLarge);

/** e to the power x */
function fineExp(x: bigint): bigint {
  if (x > 709n * ONE) throw new Error('The result is not a finite number. Use less extreme values.');
  if (x < 0n) return x < -709n * ONE ? 0n : (ONE * ONE) / fineExp(-x);
  let sum = ONE;
  let term = ONE;
  for (let k = 1n; term > 0n; k++) {
    term = (term * x) / (k * ONE);
    sum += term;
  }
  return sum;
}

/** Natural logarithm of x > 0 */
function fineLn(x: bigint): bigint {
  const digits = x.toString();
  const start = digits.slice(0, 17);
  let y = toFine(Math.log(Number(start)) + (digits.length - start.length - 150) * Math.LN10);
  // Each step triples the number of right digits: 14, 42, 126, all
  for (let i = 0; i < 4; i++) {
    const power = fineExp(y);
    y += (2n * (x - power) * ONE) / (x + power);
  }
  return y;
}

export function formatMoney(value: number, symbol = '$', decimals = 2): string {
  const rounded = roundMoney(value, decimals);
  const sign = rounded < 0 ? '-' : '';
  const fixed = Math.abs(rounded).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
  return `${sign}${symbol}${fixed}`;
}

export function formatIndianNumber(value: number, symbol = '₹', decimals = 2): string {
  const rounded = roundMoney(value, decimals);
  const sign = rounded < 0 ? '-' : '';
  const formatted = Math.abs(rounded).toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
  return `${sign}${symbol}${formatted}`;
}

export function scheduleToCsv(rows: readonly ScheduleRow[], headers?: {
  period?: string;
  opening?: string;
  payment?: string;
  principal?: string;
  interest?: string;
  ending?: string;
}, decimals = 2): string {
  const h = {
    period: headers?.period ?? 'Period',
    opening: headers?.opening ?? 'Opening Balance',
    payment: headers?.payment ?? 'Payment / Contribution',
    principal: headers?.principal ?? 'Principal',
    interest: headers?.interest ?? 'Interest / Gain',
    ending: headers?.ending ?? 'Ending Balance'
  };
  const lines = [
    [
      h.period,
      h.opening,
      h.payment,
      h.principal,
      h.interest,
      h.ending,
      'Cumulative Principal',
      'Cumulative Interest'
    ].join(',')
  ];
  for (const r of rows) {
    lines.push(
      [
        `"${r.label.replace(/"/g, '""')}"`,
        r.openingBalance.toFixed(decimals),
        r.contributionOrPayment.toFixed(decimals),
        r.principalPart.toFixed(decimals),
        r.interestPart.toFixed(decimals),
        r.endingBalance.toFixed(decimals),
        r.cumulativePrincipal.toFixed(decimals),
        r.cumulativeInterest.toFixed(decimals)
      ].join(',')
    );
  }
  return lines.join('\n');
}

/** Decimals for the money amounts of a result: 2 unless the caller asks otherwise. */
function moneyDecimals(decimals = 2): number {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 6) {
    throw new Error('decimals must be a whole number from 0 to 6.');
  }
  return decimals;
}

/** Rounds a quantity, unit price or percentage, but keeps at least 3 significant digits so that a small one never shows as 0. */
function roundSmall(
  value: Exact,
  decimals: number,
  tooLarge = 'A result is too large to show exactly. Use less extreme values.'
): number {
  const size = value.n < 0n ? -value.n : value.n;
  let places = decimals;
  while (size > 0n && places < 20 && size * 10n ** BigInt(places) < 100n * value.d) places++;
  return roundExact(value, places, 'nearest', tooLarge);
}

/** A fine ratio as a percentage */
const roundPercent = (ratio: bigint, decimals: number, tooLarge?: string): number =>
  roundSmall(settle(ratio * 100n), decimals, tooLarge);

/** percent % of amount, rounded from the exact product */
function percentOf(amount: number, percent: number, decimals: number): number {
  return roundExact(over(times(toExact(amount), toExact(percent)), HUNDRED), decimals);
}

function requireOneOf(field: string, value: string, allowed: readonly string[]): void {
  if (!allowed.includes(value)) {
    throw new Error(`Unknown ${field} "${value}". Use one of: ${allowed.join(', ')}.`);
  }
}

/** A schedule row before rounding */
type FineRow = { [K in keyof ScheduleRow]: K extends 'label' ? string : K extends 'period' ? number : bigint };

function roundSchedule(rows: readonly FineRow[], decimals: number, tooLarge?: string): ScheduleRow[] {
  const round = (value: bigint) => roundFine(value, decimals, tooLarge);
  return rows.map((row) => ({
    period: row.period,
    label: row.label,
    openingBalance: round(row.openingBalance),
    contributionOrPayment: round(row.contributionOrPayment),
    principalPart: round(row.principalPart),
    interestPart: round(row.interestPart),
    endingBalance: round(row.endingBalance),
    cumulativeInterest: round(row.cumulativeInterest),
    cumulativePrincipal: round(row.cumulativePrincipal)
  }));
}

/** Groups unrounded rows into years, so that the yearly sums carry no added rounding. */
function groupByYear(rows: readonly FineRow[], periodsPerYear: number): FineRow[] {
  const years: FineRow[] = [];
  for (let i = 0; i < rows.length; i += periodsPerYear) {
    const slice = rows.slice(i, i + periodsPerYear);
    const last = slice[slice.length - 1];
    const sum = (key: 'contributionOrPayment' | 'principalPart' | 'interestPart') =>
      slice.reduce((total, row) => total + row[key], 0n);
    years.push({
      ...last,
      period: years.length + 1,
      label: `Year ${years.length + 1}`,
      openingBalance: slice[0].openingBalance,
      contributionOrPayment: sum('contributionOrPayment'),
      principalPart: sum('principalPart'),
      interestPart: sum('interestPart')
    });
  }
  return years;
}

/** Growth of 1, and of a deposit of 1 at the end of every period */
function compound(rate: bigint, periods: number): { growth: bigint; annuity: bigint } {
  let growth = ONE;
  let annuity = 0n;
  for (let p = 0; p < periods; p++) {
    annuity += growth;
    growth += fineTimes(growth, rate);
  }
  return { growth, annuity };
}

function wholeMonths(years: number): number {
  const months = Math.max(1, Math.round(years * 12));
  if (Math.abs(years * 12 - months) > 1e-9) {
    const value = Number((months / 12).toFixed(10));
    throw new Error(
      `${years} years is not a whole number of months. For ${months} ${months === 1 ? 'month' : 'months'} use ${value} (months / 12, to 10 decimals).`
    );
  }
  return months;
}

// ============================================================================
// 1. AMOUNT IN WORDS (USD, EUR, GBP, INR lakh/crore, JPY)
// ============================================================================

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'JPY';
export type WordsCasing = 'title' | 'sentence' | 'upper' | 'lower';

export interface CurrencySpec {
  code: CurrencyCode;
  symbol: string;
  label: string;
  majorSingular: string;
  majorPlural: string;
  minorSingular: string;
  minorPlural: string;
  decimals: number;
  grouping: 'international' | 'indian';
}

export const CURRENCY_SPECS: Record<CurrencyCode, CurrencySpec> = {
  USD: {
    code: 'USD',
    symbol: '$',
    label: 'US Dollar (USD)',
    majorSingular: 'dollar',
    majorPlural: 'dollars',
    minorSingular: 'cent',
    minorPlural: 'cents',
    decimals: 2,
    grouping: 'international'
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    label: 'Euro (EUR)',
    majorSingular: 'euro',
    majorPlural: 'euros',
    minorSingular: 'cent',
    minorPlural: 'cents',
    decimals: 2,
    grouping: 'international'
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    label: 'British Pound (GBP)',
    majorSingular: 'pound',
    majorPlural: 'pounds',
    minorSingular: 'penny',
    minorPlural: 'pence',
    decimals: 2,
    grouping: 'international'
  },
  INR: {
    code: 'INR',
    symbol: '₹',
    label: 'Indian Rupee (INR · Lakh/Crore)',
    majorSingular: 'rupee',
    majorPlural: 'rupees',
    minorSingular: 'paisa',
    minorPlural: 'paise',
    decimals: 2,
    grouping: 'indian'
  },
  JPY: {
    code: 'JPY',
    symbol: '¥',
    label: 'Japanese Yen (JPY)',
    majorSingular: 'yen',
    majorPlural: 'yen',
    minorSingular: 'sen',
    minorPlural: 'sen',
    decimals: 0,
    grouping: 'international'
  }
};

const ONES = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen'
];

const TENS = [
  '',
  '',
  'twenty',
  'thirty',
  'forty',
  'fifty',
  'sixty',
  'seventy',
  'eighty',
  'ninety'
];

const INTL_SCALES = [
  '',
  'thousand',
  'million',
  'billion',
  'trillion',
  'quadrillion',
  'quintillion'
];

function twoDigitsToWords(n: number): string {
  if (n === 0) return '';
  if (n < 20) return ONES[n];
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one > 0 ? `${TENS[ten]}-${ONES[one]}` : TENS[ten];
}

function threeDigitsToWords(n: number): string {
  if (n === 0) return '';
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (hundreds > 0) parts.push(`${ONES[hundreds]} hundred`);
  if (rest > 0) parts.push(twoDigitsToWords(rest));
  return parts.join(' ');
}

function integerToInternationalWords(value: bigint): string {
  if (value === 0n) return 'zero';
  const chunks: number[] = [];
  let remaining = value;
  while (remaining > 0n) {
    chunks.push(Number(remaining % 1000n));
    remaining /= 1000n;
  }
  if (chunks.length > INTL_SCALES.length) {
    throw new Error('Number exceeds supported range (quintillions).');
  }
  const parts: string[] = [];
  for (let i = chunks.length - 1; i >= 0; i--) {
    const chunk = chunks[i];
    if (chunk === 0) continue;
    const words = threeDigitsToWords(chunk);
    const scale = INTL_SCALES[i];
    parts.push(scale ? `${words} ${scale}` : words);
  }
  return parts.join(' ');
}

function integerBelowCroreToIndianWords(value: number): string {
  if (value === 0) return '';
  const parts: string[] = [];
  const lakhs = Math.floor(value / 100000);
  const remAfterLakh = value % 100000;
  const thousands = Math.floor(remAfterLakh / 1000);
  const remAfterThousand = remAfterLakh % 1000;

  if (lakhs > 0) parts.push(`${twoDigitsToWords(lakhs)} lakh`);
  if (thousands > 0) parts.push(`${twoDigitsToWords(thousands)} thousand`);
  if (remAfterThousand > 0) parts.push(threeDigitsToWords(remAfterThousand));
  return parts.join(' ');
}

function integerToIndianWords(value: bigint): string {
  if (value === 0n) return 'zero';
  const croreDiv = 10000000n;
  if (value < croreDiv) {
    return integerBelowCroreToIndianWords(Number(value));
  }
  // Support arbitrary crores recursively (e.g. 1,234 crore, 1,00,000 crore)
  const crores = value / croreDiv;
  const rest = Number(value % croreDiv);
  const parts: string[] = [`${integerToIndianWords(crores)} crore`];
  if (rest > 0) {
    parts.push(integerBelowCroreToIndianWords(rest));
  }
  return parts.join(' ');
}

function applyWordsCasing(text: string, casing: WordsCasing): string {
  if (casing === 'upper') return text.toUpperCase();
  if (casing === 'lower') return text.toLowerCase();
  if (casing === 'sentence') {
    return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
  }
  // Title case (preserve hyphenated words like Twenty-Three)
  return text.replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

export function formatNumberWithGrouping(intStr: string, grouping: 'international' | 'indian'): string {
  const clean = intStr.replace(/^0+(?=\d)/, '') || '0';
  if (clean.length <= 3) return clean;
  if (grouping === 'international') {
    return clean.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  const lastThree = clean.slice(-3);
  const rest = clean.slice(0, -3);
  return `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${lastThree}`;
}

export interface AmountInWordsOptions {
  currency: CurrencyCode;
  casing?: WordsCasing;
  appendOnly?: boolean;
}

export interface AmountInWordsResult {
  words: string;
  majorWords: string;
  minorWords: string;
  formattedNumeric: string;
  currency: CurrencySpec;
  majorValue: string;
  minorValue: number;
  isNegative: boolean;
}

export function convertAmountToWords(
  rawInput: string,
  options: AmountInWordsOptions
): AmountInWordsResult {
  const spec = CURRENCY_SPECS[options.currency];
  const cleaned = rawInput.trim().replace(/[\s,$€£₹¥]/g, '');
  if (!cleaned) {
    throw new Error('Enter an amount to convert.');
  }
  const match = /^([+-])?(?:(\d+)(?:\.(\d*))?|\.(\d+))$/.exec(cleaned);
  if (!match) {
    throw new Error('Enter a valid numeric amount (e.g., 125430.75).');
  }

  const isNegative = match[1] === '-';
  const intRaw = match[2] ?? '0';
  const fracRaw = match[3] ?? match[4] ?? '';

  let majorBig = BigInt(intRaw);
  let minorNum = 0;

  if (spec.decimals === 0) {
    // Round half-up to nearest integer yen
    if (fracRaw.length > 0 && Number(fracRaw[0]) >= 5) {
      majorBig += 1n;
    }
  } else {
    const padded = fracRaw.padEnd(spec.decimals + 1, '0');
    const kept = Number(padded.slice(0, spec.decimals));
    const roundDigit = Number(padded[spec.decimals] ?? '0');
    minorNum = roundDigit >= 5 ? kept + 1 : kept;
    if (minorNum >= 10 ** spec.decimals) {
      majorBig += 1n;
      minorNum = 0;
    }
  }

  if (majorBig.toString().length > 21) {
    throw new Error('Amount exceeds 21 integer digits.');
  }

  const majorNumberWords =
    spec.grouping === 'indian'
      ? integerToIndianWords(majorBig)
      : integerToInternationalWords(majorBig);

  const majorUnit = majorBig === 1n ? spec.majorSingular : spec.majorPlural;
  const majorWords = `${majorNumberWords} ${majorUnit}`;

  let minorWords = '';
  if (spec.decimals > 0 && minorNum > 0) {
    const minorUnit = minorNum === 1 ? spec.minorSingular : spec.minorPlural;
    minorWords = `${twoDigitsToWords(minorNum)} ${minorUnit}`;
  }

  const parts: string[] = [];
  if (isNegative && (majorBig > 0n || minorNum > 0)) {
    parts.push('minus');
  }
  if (majorBig > 0n || minorNum === 0) {
    parts.push(majorWords);
  }
  if (minorWords) {
    if (majorBig > 0n) {
      parts.push(`and ${minorWords}`);
    } else {
      parts.push(minorWords);
    }
  }
  if (options.appendOnly) {
    parts.push('only');
  }

  const rawPhrase = parts.join(' ');
  const words = applyWordsCasing(rawPhrase, options.casing ?? 'title');

  const groupedInt = formatNumberWithGrouping(majorBig.toString(), spec.grouping);
  const decimalPart =
    spec.decimals > 0 ? `.${String(minorNum).padStart(spec.decimals, '0')}` : '';
  const signPrefix = isNegative && (majorBig > 0n || minorNum > 0) ? '-' : '';
  const formattedNumeric = `${signPrefix}${spec.symbol}${groupedInt}${decimalPart}`;

  return {
    words,
    majorWords: applyWordsCasing(majorWords, options.casing ?? 'title'),
    minorWords: minorWords ? applyWordsCasing(minorWords, options.casing ?? 'title') : '',
    formattedNumeric,
    currency: spec,
    majorValue: majorBig.toString(),
    minorValue: minorNum,
    isNegative
  };
}

// ============================================================================
// 2. LOAN, MORTGAGE & EMI CALCULATORS (WITH AMORTIZATION SCHEDULES)
// ============================================================================

export type PaymentFrequency = 'monthly' | 'biweekly' | 'weekly';

export interface LoanInput {
  principal: number;
  annualRatePercent: number;
  termMonths: number;
  extraPayment?: number;
  frequency?: PaymentFrequency;
  originationFee?: number;
  decimals?: number;
}

export interface LoanResult {
  periodicPayment: number;
  basePeriodicPayment: number;
  totalInterest: number;
  totalPrincipal: number;
  totalCost: number;
  originationFee: number;
  actualPeriods: number;
  scheduledPeriods: number;
  periodsSaved: number;
  interestSaved: number;
  periodsPerYear: number;
  monthlySchedule: ScheduleRow[];
  yearlySchedule: ScheduleRow[];
}

function getPeriodsPerYear(freq: PaymentFrequency = 'monthly'): number {
  requireOneOf('payment frequency', freq, ['monthly', 'biweekly', 'weekly']);
  if (freq === 'biweekly') return 26;
  if (freq === 'weekly') return 52;
  return 12;
}

export function calculateLoan(input: LoanInput): LoanResult {
  const { principal, annualRatePercent, termMonths } = input;
  const extraPayment = input.extraPayment ?? 0;
  const freq = input.frequency ?? 'monthly';
  const originationFee = input.originationFee ?? 0;
  const decimals = moneyDecimals(input.decimals);

  if (!Number.isFinite(principal) || principal <= 0) {
    throw new Error('Loan principal must be greater than 0.');
  }
  if (!Number.isFinite(annualRatePercent) || annualRatePercent < 0 || annualRatePercent > 200) {
    throw new Error('Annual interest rate must be between 0% and 200%.');
  }
  if (!Number.isFinite(termMonths) || termMonths <= 0 || termMonths > 1200) {
    throw new Error('Loan term must be between 1 and 1,200 months.');
  }
  if (!Number.isInteger(termMonths)) {
    throw new Error('Loan term must be a whole number of months.');
  }
  if (!Number.isFinite(extraPayment) || extraPayment < 0) {
    throw new Error('Extra payment cannot be negative.');
  }
  if (!Number.isFinite(originationFee) || originationFee < 0) {
    throw new Error('Origination fee cannot be negative.');
  }

  const periodsPerYear = getPeriodsPerYear(freq);
  if ((termMonths * periodsPerYear) % 12 !== 0) {
    throw new Error(
      `${termMonths} months is not a whole number of ${freq} payments. Use a multiple of ${freq === 'weekly' ? 3 : 6} months.`
    );
  }
  const scheduledPeriods = (termMonths * periodsPerYear) / 12;
  const periodRate = toFine(annualRatePercent) / BigInt(100 * periodsPerYear);
  const loan = toFine(principal);
  const extra = toFine(extraPayment);

  const { growth, annuity } = compound(periodRate, scheduledPeriods);
  const basePayment = (loan * growth) / annuity;
  const payment = basePayment + extra;

  // Baseline interest without extra payment
  const baselineTotalInterest = basePayment * BigInt(scheduledPeriods) - loan;

  const schedule: FineRow[] = [];
  let balance = loan;
  let cumulativeInterest = 0n;
  let cumulativePrincipal = 0n;
  const periodPrefix = freq === 'monthly' ? 'Month' : freq === 'biweekly' ? 'Biweek' : 'Week';

  for (let p = 1; balance > 0n; p++) {
    const opening = balance;
    const interest = fineTimes(opening, periodRate);
    // The last payment clears the balance, rounding error included
    const isLast = p === scheduledPeriods || opening + interest <= payment + FINE_NOISE;
    const principalPaid = isLast ? opening : payment - interest;
    balance = opening - principalPaid;
    cumulativeInterest += interest;
    cumulativePrincipal += principalPaid;

    schedule.push({
      period: p,
      label: `${periodPrefix} ${p}`,
      openingBalance: opening,
      contributionOrPayment: principalPaid + interest,
      principalPart: principalPaid,
      interestPart: interest,
      endingBalance: balance,
      cumulativeInterest,
      cumulativePrincipal
    });
  }

  const totalPrincipal = roundMoney(principal, decimals);
  const totalInterest = roundFine(cumulativeInterest, decimals);
  const fee = roundMoney(originationFee, decimals);
  const actualPeriods = schedule.length;

  return {
    periodicPayment: roundFine(payment, decimals),
    basePeriodicPayment: roundFine(basePayment, decimals),
    totalInterest,
    totalPrincipal,
    totalCost: addMoney(decimals, totalPrincipal, totalInterest, fee),
    originationFee: fee,
    actualPeriods,
    scheduledPeriods,
    periodsSaved: scheduledPeriods - actualPeriods,
    interestSaved: roundFine(baselineTotalInterest - cumulativeInterest, decimals),
    periodsPerYear,
    monthlySchedule: roundSchedule(schedule, decimals),
    yearlySchedule: roundSchedule(groupByYear(schedule, periodsPerYear), decimals)
  };
}

export interface MortgageInput {
  homePrice: number;
  downPayment: number;
  annualRatePercent: number;
  termYears: number;
  annualPropertyTax?: number;
  annualInsurance?: number;
  monthlyHoa?: number;
  /** Yearly mortgage insurance in percent of the loan. None unless given; applies above 80 % loan to value. */
  pmiRatePercent?: number;
  extraMonthlyPayment?: number;
  decimals?: number;
}

export interface MortgageResult {
  loanAmount: number;
  downPaymentPercent: number;
  ltvPercent: number;
  monthlyPrincipalAndInterest: number;
  monthlyPropertyTax: number;
  monthlyInsurance: number;
  monthlyPmi: number;
  monthlyHoa: number;
  totalMonthlyPayment: number;
  totalInterest: number;
  totalLoanCost: number;
  totalWithEscrow: number;
  monthsToPayoff: number;
  monthlySchedule: ScheduleRow[];
  yearlySchedule: ScheduleRow[];
}

export function calculateMortgage(input: MortgageInput): MortgageResult {
  const {
    homePrice,
    downPayment,
    annualRatePercent,
    termYears,
    annualPropertyTax = 0,
    annualInsurance = 0,
    monthlyHoa = 0,
    pmiRatePercent = 0,
    extraMonthlyPayment = 0
  } = input;
  const decimals = moneyDecimals(input.decimals);

  if (!Number.isFinite(homePrice) || homePrice <= 0) {
    throw new Error('Home price must be greater than 0.');
  }
  if (!Number.isFinite(downPayment) || downPayment < 0 || downPayment >= homePrice) {
    throw new Error('Down payment must be at least 0 and less than the home price.');
  }
  if (!Number.isFinite(termYears) || termYears <= 0 || termYears > 50) {
    throw new Error('Mortgage term must be more than 0 and at most 50 years.');
  }
  const extras = { annualPropertyTax, annualInsurance, monthlyHoa, pmiRatePercent, extraMonthlyPayment };
  for (const [field, value] of Object.entries(extras)) {
    if (!Number.isFinite(value) || value < 0) {
      throw new Error(`${field} cannot be negative and must be a finite number.`);
    }
  }

  const price = toExact(homePrice);
  const down = toExact(downPayment);
  const borrowed = plus(price, { n: -down.n, d: down.d });
  // d is a power of 10, so this is the exact difference as a number
  const loanAmount = Number(`${borrowed.n}e-${borrowed.d.toString().length - 1}`);

  const loan = calculateLoan({
    principal: loanAmount,
    annualRatePercent,
    termMonths: wholeMonths(termYears),
    extraPayment: extraMonthlyPayment,
    frequency: 'monthly',
    decimals
  });

  const perMonth = (yearly: Exact) => roundExact(over(yearly, toExact(12)), decimals);
  const monthlyPropertyTax = perMonth(toExact(annualPropertyTax));
  const monthlyInsurance = perMonth(toExact(annualInsurance));
  // More than 80 % loan to value means less than one fifth paid down
  const aboveEightyPercent = 5n * down.n * price.d < price.n * down.d;
  const monthlyPmi = aboveEightyPercent ? perMonth(over(times(borrowed, toExact(pmiRatePercent)), HUNDRED)) : 0;
  const hoa = roundMoney(monthlyHoa, decimals);

  // A guess: insurance is counted for half the term. Do not present it as a result.
  const escrowOverTerm = plus(
    times([monthlyPropertyTax, monthlyInsurance, hoa].map(toExact).reduce(plus), toExact(loan.actualPeriods)),
    times(toExact(monthlyPmi), toExact(Math.ceil(loan.actualPeriods * 0.5)))
  );

  return {
    loanAmount: roundMoney(loanAmount, decimals),
    downPaymentPercent: roundSmall(over(times(down, HUNDRED), price), 2),
    ltvPercent: roundSmall(over(times(borrowed, HUNDRED), price), 2),
    monthlyPrincipalAndInterest: loan.basePeriodicPayment,
    monthlyPropertyTax,
    monthlyInsurance,
    monthlyPmi,
    monthlyHoa: hoa,
    totalMonthlyPayment: addMoney(
      decimals,
      loan.basePeriodicPayment,
      roundMoney(extraMonthlyPayment, decimals),
      monthlyPropertyTax,
      monthlyInsurance,
      monthlyPmi,
      hoa
    ),
    totalInterest: loan.totalInterest,
    totalLoanCost: loan.totalCost,
    totalWithEscrow: roundExact(plus(toExact(loan.totalCost), escrowOverTerm), decimals),
    monthsToPayoff: loan.actualPeriods,
    monthlySchedule: loan.monthlySchedule,
    yearlySchedule: loan.yearlySchedule
  };
}

// ============================================================================
// 3. COMPOUND INTEREST, SIMPLE INTEREST, SIP, SAVINGS GOAL, CAGR, INFLATION, RULE OF 72
// ============================================================================

export type CompoundingFrequency =
  | 'annually'
  | 'semi-annually'
  | 'quarterly'
  | 'monthly'
  | 'daily'
  | 'continuous';

export interface CompoundInterestInput {
  principal: number;
  annualRatePercent: number;
  years: number;
  frequency: CompoundingFrequency;
  /** Paid at the end of each month. */
  monthlyContribution?: number;
  decimals?: number;
}

export interface CompoundInterestResult {
  finalBalance: number;
  totalContributions: number;
  totalInterest: number;
  effectiveAnnualRatePercent: number;
  yearlySchedule: ScheduleRow[];
  monthlySchedule: ScheduleRow[];
}

function getCompoundingPeriods(freq: CompoundingFrequency): number {
  requireOneOf('compounding frequency', freq, [
    'annually',
    'semi-annually',
    'quarterly',
    'monthly',
    'daily',
    'continuous'
  ]);
  switch (freq) {
    case 'annually':
      return 1;
    case 'semi-annually':
      return 2;
    case 'quarterly':
      return 4;
    case 'monthly':
      return 12;
    case 'daily':
      return 365;
    case 'continuous':
      return Infinity;
  }
}

export function calculateCompoundInterest(input: CompoundInterestInput): CompoundInterestResult {
  const { principal, annualRatePercent, years, frequency, monthlyContribution = 0 } = input;
  const decimals = moneyDecimals(input.decimals);
  if (!Number.isFinite(principal) || principal < 0) {
    throw new Error('Principal must be 0 or greater.');
  }
  if (!Number.isFinite(annualRatePercent) || annualRatePercent < 0 || annualRatePercent > 200) {
    throw new Error('Annual interest rate must be between 0% and 200%.');
  }
  if (!Number.isFinite(years) || years <= 0 || years > 100) {
    throw new Error('Time period must be more than 0 and at most 100 years.');
  }
  if (!Number.isFinite(monthlyContribution) || monthlyContribution < 0) {
    throw new Error('Monthly contribution cannot be negative.');
  }
  if (principal === 0 && monthlyContribution === 0) {
    throw new Error('Enter a starting principal or monthly contribution.');
  }

  const r = toFine(annualRatePercent) / 100n;
  const n = getCompoundingPeriods(frequency);
  const yearlyLogGrowth = n === Infinity ? r : BigInt(n) * fineLn(ONE + r / BigInt(n));
  const monthlyRate = fineExp(yearlyLogGrowth / 12n) - ONE;

  const totalMonths = wholeMonths(years);
  const start = toFine(principal);
  const contribution = toFine(monthlyContribution);
  const schedule: FineRow[] = [];
  let balance = start;
  let cumulativePrincipal = start;

  for (let m = 1; m <= totalMonths; m++) {
    const opening = balance;
    const interest = fineTimes(opening, monthlyRate);
    balance = opening + interest + contribution;
    cumulativePrincipal += contribution;

    schedule.push({
      period: m,
      label: `Month ${m}`,
      openingBalance: opening,
      contributionOrPayment: contribution,
      principalPart: contribution,
      interestPart: interest,
      endingBalance: balance,
      cumulativeInterest: balance - cumulativePrincipal,
      cumulativePrincipal
    });
  }

  const finalBalance = roundFine(balance, decimals);
  const totalContributions = roundFine(cumulativePrincipal, decimals);

  return {
    finalBalance,
    totalContributions,
    totalInterest: addMoney(decimals, finalBalance, -totalContributions),
    effectiveAnnualRatePercent: roundPercent(fineExp(yearlyLogGrowth) - ONE, 3),
    yearlySchedule: roundSchedule(groupByYear(schedule, 12), decimals),
    monthlySchedule: roundSchedule(schedule, decimals)
  };
}

export interface SimpleInterestInput {
  principal: number;
  annualRatePercent: number;
  years: number;
  decimals?: number;
}

export interface SimpleInterestResult {
  totalInterest: number;
  totalAmount: number;
  annualInterest: number;
  monthlyInterest: number;
  dailyInterest: number;
  yearlySchedule: ScheduleRow[];
}

export function calculateSimpleInterest(input: SimpleInterestInput): SimpleInterestResult {
  const { principal, annualRatePercent, years } = input;
  const decimals = moneyDecimals(input.decimals);
  if (!Number.isFinite(principal) || principal <= 0) {
    throw new Error('Principal must be greater than 0.');
  }
  if (!Number.isFinite(annualRatePercent) || annualRatePercent < 0 || annualRatePercent > 500) {
    throw new Error('Annual rate must be between 0% and 500%.');
  }
  if (!Number.isFinite(years) || years <= 0 || years > 100) {
    throw new Error('Time period must be more than 0 and at most 100 years.');
  }

  const start = toFine(principal);
  const duration = toFine(years);
  const annualInterest = fineTimes(start, toFine(annualRatePercent)) / 100n;
  const totalInterest = roundFine(fineTimes(annualInterest, duration), decimals);

  const fullYears = Math.ceil(years);
  const yearlySchedule: FineRow[] = [];
  let cumulativeInterest = 0n;

  for (let y = 1; y <= fullYears; y++) {
    const fraction = y <= years ? ONE : duration - BigInt(y - 1) * ONE;
    const opening = start + cumulativeInterest;
    const interest = fineTimes(annualInterest, fraction);
    cumulativeInterest += interest;
    yearlySchedule.push({
      period: y,
      label: fraction < ONE ? `Year ${y} (${roundSmall(settle(fraction), 2)} yr)` : `Year ${y}`,
      openingBalance: opening,
      contributionOrPayment: 0n,
      principalPart: 0n,
      interestPart: interest,
      endingBalance: start + cumulativeInterest,
      cumulativeInterest,
      cumulativePrincipal: start
    });
  }

  return {
    totalInterest,
    totalAmount: addMoney(decimals, principal, totalInterest),
    annualInterest: roundFine(annualInterest, decimals),
    monthlyInterest: roundFine(annualInterest / 12n, decimals),
    dailyInterest: roundFine(annualInterest / 365n, decimals),
    yearlySchedule: roundSchedule(yearlySchedule, decimals)
  };
}

export interface SipInput {
  monthlyInvestment: number;
  annualReturnPercent: number;
  years: number;
  annualStepUpPercent?: number;
  decimals?: number;
}

export interface SipResult {
  maturityValue: number;
  totalInvested: number;
  estimatedGain: number;
  absoluteReturnPercent: number;
  finalMonthlySip: number;
  yearlySchedule: ScheduleRow[];
  monthlySchedule: ScheduleRow[];
}

export function calculateSip(input: SipInput): SipResult {
  const { monthlyInvestment, annualReturnPercent, years, annualStepUpPercent = 0 } = input;
  const decimals = moneyDecimals(input.decimals);
  if (!Number.isFinite(monthlyInvestment) || monthlyInvestment <= 0) {
    throw new Error('Monthly SIP investment must be greater than 0.');
  }
  if (!Number.isFinite(annualReturnPercent) || annualReturnPercent < 0 || annualReturnPercent > 100) {
    throw new Error('Expected annual return must be between 0% and 100%.');
  }
  if (!Number.isFinite(years) || years <= 0 || years > 60) {
    throw new Error('Investment duration must be more than 0 and at most 60 years.');
  }
  if (!Number.isFinite(annualStepUpPercent) || annualStepUpPercent < 0 || annualStepUpPercent > 100) {
    throw new Error('Annual step-up must be between 0% and 100%.');
  }

  const monthlyRate = toFine(annualReturnPercent) / 1200n;
  const stepUp = toFine(annualStepUpPercent) / 100n;
  const totalMonths = wholeMonths(years);
  const schedule: FineRow[] = [];

  let balance = 0n;
  let totalInvested = 0n;
  let totalGain = 0n;
  let currentMonthlySip = toFine(monthlyInvestment);

  for (let m = 1; m <= totalMonths; m++) {
    if (m > 1 && (m - 1) % 12 === 0) currentMonthlySip += fineTimes(currentMonthlySip, stepUp);
    const opening = balance;
    const afterDeposit = opening + currentMonthlySip;
    const gain = fineTimes(afterDeposit, monthlyRate);
    balance = afterDeposit + gain;
    totalInvested += currentMonthlySip;
    totalGain += gain;

    schedule.push({
      period: m,
      label: `Month ${m}`,
      openingBalance: opening,
      contributionOrPayment: currentMonthlySip,
      principalPart: currentMonthlySip,
      interestPart: gain,
      endingBalance: balance,
      cumulativeInterest: totalGain,
      cumulativePrincipal: totalInvested
    });
  }

  const maturityValue = roundFine(balance, decimals);
  const invested = roundFine(totalInvested, decimals);

  return {
    maturityValue,
    totalInvested: invested,
    estimatedGain: addMoney(decimals, maturityValue, -invested),
    absoluteReturnPercent: roundPercent(fineOver(totalGain, totalInvested), 2),
    finalMonthlySip: roundFine(currentMonthlySip, decimals),
    yearlySchedule: roundSchedule(groupByYear(schedule, 12), decimals),
    monthlySchedule: roundSchedule(schedule, decimals)
  };
}

export interface SavingsGoalInput {
  targetAmount: number;
  currentSavings: number;
  annualReturnPercent: number;
  months: number;
  decimals?: number;
}

export interface SavingsGoalResult {
  /** Paid at the end of each month, rounded up so that the target is reached. */
  requiredMonthlyDeposit: number;
  requiredWeeklyDeposit: number;
  totalPrincipalContributed: number;
  totalInterestEarned: number;
  finalBalance: number;
  alreadyFunded: boolean;
  monthlySchedule: ScheduleRow[];
  yearlySchedule: ScheduleRow[];
}

export function calculateSavingsGoal(input: SavingsGoalInput): SavingsGoalResult {
  const { targetAmount, currentSavings, annualReturnPercent, months } = input;
  const decimals = moneyDecimals(input.decimals);
  if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
    throw new Error('Target savings goal must be greater than 0.');
  }
  if (!Number.isFinite(currentSavings) || currentSavings < 0) {
    throw new Error('Current savings cannot be negative.');
  }
  if (!Number.isFinite(annualReturnPercent) || annualReturnPercent < 0 || annualReturnPercent > 100) {
    throw new Error('Annual APY must be between 0% and 100%.');
  }
  if (!Number.isFinite(months) || months <= 0 || months > 1200) {
    throw new Error('Timeframe must be between 1 and 1,200 months.');
  }
  if (!Number.isInteger(months)) {
    throw new Error('Timeframe must be a whole number of months.');
  }

  const r = toFine(annualReturnPercent) / 1200n;
  const start = toFine(currentSavings);
  const { growth, annuity } = compound(r, months);
  const shortfall = toFine(targetAmount) - fineTimes(start, growth);
  const alreadyFunded = shortfall <= FINE_NOISE;
  // The noise is taken off first, so that a deposit that fits exactly is not rounded up
  const monthlyDeposit = alreadyFunded
    ? 0
    : roundExact({ n: fineOver(shortfall, annuity) - FINE_NOISE, d: ONE }, decimals, 'up');

  const deposit = toFine(monthlyDeposit);
  const schedule: FineRow[] = [];
  let balance = start;
  let cumulativeInterest = 0n;
  let cumulativePrincipal = start;

  for (let m = 1; m <= months; m++) {
    const opening = balance;
    const interest = fineTimes(opening, r);
    balance = opening + interest + deposit;
    cumulativeInterest += interest;
    cumulativePrincipal += deposit;

    schedule.push({
      period: m,
      label: `Month ${m}`,
      openingBalance: opening,
      contributionOrPayment: deposit,
      principalPart: deposit,
      interestPart: interest,
      endingBalance: balance,
      cumulativeInterest,
      cumulativePrincipal
    });
  }

  const finalBalance = roundFine(balance, decimals);
  const totalPrincipal = roundFine(cumulativePrincipal, decimals);

  return {
    requiredMonthlyDeposit: monthlyDeposit,
    // Does not reach the target exactly: 12 / 52 of a monthly deposit. Do not present it as a result.
    requiredWeeklyDeposit: roundFine((deposit * 12n) / 52n, decimals),
    totalPrincipalContributed: totalPrincipal,
    totalInterestEarned: addMoney(decimals, finalBalance, -totalPrincipal),
    finalBalance,
    alreadyFunded,
    monthlySchedule: roundSchedule(schedule, decimals),
    yearlySchedule: roundSchedule(groupByYear(schedule, 12), decimals)
  };
}

export interface CagrInput {
  startValue: number;
  endValue: number;
  years: number;
  decimals?: number;
}

export interface CagrResult {
  cagrPercent: number;
  totalGrowthPercent: number;
  absoluteGain: number;
  doublingYears: number | null;
  yearlySchedule: ScheduleRow[];
}

export function calculateCagr(input: CagrInput): CagrResult {
  const { startValue, endValue, years } = input;
  const decimals = moneyDecimals(input.decimals);
  if (!Number.isFinite(startValue) || startValue <= 0) {
    throw new Error('Beginning value must be greater than 0.');
  }
  if (!Number.isFinite(endValue) || endValue <= 0) {
    throw new Error('Ending value must be greater than 0.');
  }
  if (!Number.isFinite(years) || years <= 0 || years > 200) {
    throw new Error('Number of years must be greater than 0 and at most 200.');
  }

  const start = toFine(startValue);
  const end = toFine(endValue);
  const duration = toFine(years);
  const logGrowth = fineLn(fineOver(end, start));
  const cagr = fineExp(fineOver(logGrowth, duration)) - ONE;

  const fullYears = Math.ceil(years);
  const yearlySchedule: FineRow[] = [];
  let prev = start;

  for (let y = 1; y <= fullYears; y++) {
    const isLast = y === fullYears;
    const value = isLast ? end : fineTimes(start, fineExp(fineOver(logGrowth * BigInt(y), duration)));
    yearlySchedule.push({
      period: y,
      label: `Year ${isLast ? roundMoney(years, 2) : y}`,
      openingBalance: prev,
      contributionOrPayment: 0n,
      principalPart: 0n,
      interestPart: value - prev,
      endingBalance: value,
      cumulativeInterest: value - start,
      cumulativePrincipal: start
    });
    prev = value;
  }

  return {
    cagrPercent: roundPercent(
      cagr,
      3,
      'The yearly growth rate is too large to show exactly. Use a longer period or closer start and end values.'
    ),
    totalGrowthPercent: roundPercent(
      fineOver(end - start, start),
      2,
      'The total growth is too large to show exactly. Use closer start and end values.'
    ),
    absoluteGain: addMoney(decimals, endValue, -startValue),
    doublingYears: logGrowth > 0n ? roundSmall(settle((fineLn(2n * ONE) * duration) / logGrowth), 2) : null,
    yearlySchedule: roundSchedule(yearlySchedule, decimals)
  };
}

export interface InflationInput {
  amount: number;
  annualInflationPercent: number;
  years: number;
  direction: 'future-cost' | 'purchasing-power';
  decimals?: number;
}

export interface InflationResult {
  adjustedAmount: number;
  purchasingPowerOfOriginal: number;
  futureCostEquivalent: number;
  cumulativeInflationPercent: number;
  valueLost: number;
  yearlySchedule: ScheduleRow[];
}

export function calculateInflation(input: InflationInput): InflationResult {
  const { amount, annualInflationPercent, years, direction } = input;
  const decimals = moneyDecimals(input.decimals);
  requireOneOf('direction', direction, ['future-cost', 'purchasing-power']);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Amount must be greater than 0.');
  }
  if (!Number.isFinite(annualInflationPercent) || annualInflationPercent < -50 || annualInflationPercent > 200) {
    throw new Error('Inflation rate must be between -50% and 200%.');
  }
  if (!Number.isFinite(years) || years <= 0 || years > 150) {
    throw new Error('Years must be more than 0 and at most 150.');
  }

  const start = toFine(amount);
  const logGrowth = fineLn(ONE + toFine(annualInflationPercent) / 100n);
  const growthAfter = (t: number) => fineExp(fineTimes(logGrowth, toFine(t)));
  const factor = growthAfter(years);
  const futureCostEquivalent = roundFine(fineTimes(start, factor), decimals);
  const purchasingPower = fineOver(start, factor);
  const purchasingPowerOfOriginal = roundFine(purchasingPower, decimals);

  const fullYears = Math.ceil(years);
  const yearlySchedule: FineRow[] = [];
  let prev = start;

  for (let y = 1; y <= fullYears; y++) {
    const t = Math.min(y, years);
    const f = growthAfter(t);
    const current = direction === 'future-cost' ? fineTimes(start, f) : fineOver(start, f);
    yearlySchedule.push({
      period: y,
      label: t < y ? `Year ${roundMoney(t, 2)}` : `Year ${y}`,
      openingBalance: prev,
      contributionOrPayment: 0n,
      principalPart: 0n,
      interestPart: current - prev,
      endingBalance: current,
      cumulativeInterest: current - start,
      cumulativePrincipal: start
    });
    prev = current;
  }

  return {
    adjustedAmount: direction === 'future-cost' ? futureCostEquivalent : purchasingPowerOfOriginal,
    purchasingPowerOfOriginal,
    futureCostEquivalent,
    cumulativeInflationPercent: roundPercent(
      factor - ONE,
      2,
      'The cumulative inflation is too large to show exactly. Use a lower rate or a shorter period.'
    ),
    valueLost: roundFine(start - purchasingPower, decimals),
    yearlySchedule: roundSchedule(yearlySchedule, decimals)
  };
}

export interface RuleOf72Input {
  annualRatePercent: number;
  principal?: number;
  solveFor?: 'years' | 'rate';
  /** Required with solveFor 'rate'. */
  targetYears?: number;
}

export interface RuleOf72Result {
  rule72Years: number;
  rule70Years: number;
  rule693Years: number;
  exactDoublingYears: number;
  exactTriplingYears: number;
  requiredRateExact: number | null;
  requiredRateRule72: number | null;
  differenceYears: number;
  yearlySchedule: ScheduleRow[];
}

function growthSchedule(principal: number, rate: bigint, years: number): ScheduleRow[] {
  const start = toFine(principal);
  const rows: FineRow[] = [];
  let balance = start;
  for (let y = 1; y <= years; y++) {
    const opening = balance;
    const interest = fineTimes(opening, rate);
    balance = opening + interest;
    rows.push({
      period: y,
      label: `Year ${y}`,
      openingBalance: opening,
      contributionOrPayment: 0n,
      principalPart: 0n,
      interestPart: interest,
      endingBalance: balance,
      cumulativeInterest: balance - start,
      cumulativePrincipal: start
    });
  }
  return roundSchedule(rows, 2, 'The growth is too large to show exactly. Use a smaller principal or a lower rate (a longer target).');
}

export function calculateRuleOf72(input: RuleOf72Input): RuleOf72Result {
  const { annualRatePercent, principal = 10000, solveFor = 'years', targetYears } = input;
  requireOneOf('solveFor', solveFor, ['years', 'rate']);
  if (!Number.isFinite(principal) || principal <= 0) {
    throw new Error('The principal must be greater than 0.');
  }

  if (solveFor === 'rate') {
    if (targetYears === undefined || !Number.isFinite(targetYears) || targetYears <= 0 || targetYears > 200) {
      throw new Error('Give the target doubling years: more than 0 and at most 200.');
    }
    const target = toFine(targetYears);
    const rate = fineExp(fineOver(fineLn(2n * ONE), target)) - ONE;
    const ratePercent = 100n * rate;

    return {
      rule72Years: roundMoney(targetYears, 2),
      rule70Years: roundSmall(settle(fineOver(70n * ONE, ratePercent)), 2),
      rule693Years: roundSmall(settle(fineOver(toFine(69.3), ratePercent)), 2),
      exactDoublingYears: roundMoney(targetYears, 2),
      exactTriplingYears: roundSmall(settle(fineOver(fineLn(3n * ONE), fineLn(ONE + rate))), 2),
      requiredRateExact: roundPercent(rate, 3, 'The required rate is too large to show exactly. Use a longer target.'),
      requiredRateRule72: roundSmall(settle(fineOver(72n * ONE, target)), 3),
      differenceYears: 0,
      yearlySchedule: growthSchedule(principal, rate, Math.min(40, Math.ceil(targetYears)))
    };
  }

  if (!Number.isFinite(annualRatePercent) || annualRatePercent <= 0 || annualRatePercent > 200) {
    throw new Error('Annual return rate must be greater than 0% and at most 200%.');
  }

  const percent = toFine(annualRatePercent);
  const rate = percent / 100n;
  const logGrowth = fineLn(ONE + rate);
  const rule72Years = fineOver(72n * ONE, percent);
  const doublingYears = fineOver(fineLn(2n * ONE), logGrowth);
  const exactDoublingYears = roundSmall(
    settle(doublingYears),
    2,
    'The doubling time is too large to show exactly. Use a higher rate.'
  );
  const difference = rule72Years - doublingYears;

  return {
    rule72Years: roundSmall(settle(rule72Years), 2),
    rule70Years: roundSmall(settle(fineOver(70n * ONE, percent)), 2),
    rule693Years: roundSmall(settle(fineOver(toFine(69.3), percent)), 2),
    exactDoublingYears,
    exactTriplingYears: roundSmall(settle(fineOver(fineLn(3n * ONE), logGrowth)), 2),
    requiredRateExact: null,
    requiredRateRule72: null,
    differenceYears: roundSmall(settle(difference < 0n ? -difference : difference), 2),
    yearlySchedule: growthSchedule(principal, rate, Math.min(50, Math.max(5, Math.ceil(exactDoublingYears * 2))))
  };
}

// ============================================================================
// 4. EVERYDAY MONEY: DISCOUNT, VAT, TIP, SPLIT BILL, UNIT PRICE, ELECTRICITY, FUEL
// ============================================================================

export interface DiscountInput {
  originalPrice: number;
  discountPercent: number;
  /** Applied to the price already reduced by discountPercent. */
  extraDiscountPercent?: number;
  taxPercent?: number;
  decimals?: number;
}

export interface DiscountResult {
  firstDiscountAmount: number;
  priceAfterFirst: number;
  extraDiscountAmount: number;
  subtotalAfterDiscounts: number;
  totalSavings: number;
  effectiveDiscountPercent: number;
  taxAmount: number;
  finalPrice: number;
}

export function calculateDiscount(input: DiscountInput): DiscountResult {
  const {
    originalPrice,
    discountPercent,
    extraDiscountPercent = 0,
    taxPercent = 0
  } = input;
  const decimals = moneyDecimals(input.decimals);

  if (!Number.isFinite(originalPrice) || originalPrice < 0) {
    throw new Error('Original price must be 0 or greater.');
  }
  if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
    throw new Error('Discount percentage must be between 0% and 100%.');
  }
  if (!Number.isFinite(extraDiscountPercent) || extraDiscountPercent < 0 || extraDiscountPercent > 100) {
    throw new Error('Extra discount percentage must be between 0% and 100%.');
  }
  if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100) {
    throw new Error('Tax percentage must be between 0% and 100%.');
  }

  // Each step starts from the rounded amount before it, so the printed parts add up
  const price = roundMoney(originalPrice, decimals);
  const firstDiscountAmount = percentOf(price, discountPercent, decimals);
  const priceAfterFirst = addMoney(decimals, price, -firstDiscountAmount);
  const extraDiscountAmount = percentOf(priceAfterFirst, extraDiscountPercent, decimals);
  const subtotalAfterDiscounts = addMoney(decimals, priceAfterFirst, -extraDiscountAmount);
  const taxAmount = percentOf(subtotalAfterDiscounts, taxPercent, decimals);

  return {
    firstDiscountAmount,
    priceAfterFirst,
    extraDiscountAmount,
    subtotalAfterDiscounts,
    totalSavings: addMoney(decimals, firstDiscountAmount, extraDiscountAmount),
    effectiveDiscountPercent: roundSmall(
      plus(
        plus(toExact(discountPercent), toExact(extraDiscountPercent)),
        over(times(toExact(-discountPercent), toExact(extraDiscountPercent)), HUNDRED)
      ),
      2
    ),
    taxAmount,
    finalPrice: addMoney(decimals, subtotalAfterDiscounts, taxAmount)
  };
}

export interface VatInput {
  amount: number;
  vatRatePercent: number;
  mode: 'add' | 'remove';
  decimals?: number;
}

export interface VatResult {
  netAmount: number;
  vatAmount: number;
  grossAmount: number;
  effectiveVatPercent: number;
}

export function calculateVat(input: VatInput): VatResult {
  const { amount, vatRatePercent, mode } = input;
  const decimals = moneyDecimals(input.decimals);
  requireOneOf('mode', mode, ['add', 'remove']);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('Amount must be 0 or greater.');
  }
  if (!Number.isFinite(vatRatePercent) || vatRatePercent < 0 || vatRatePercent > 100) {
    throw new Error('VAT / GST rate must be between 0% and 100%.');
  }

  let netAmount: number;
  let vatAmount: number;
  let grossAmount: number;

  if (mode === 'add') {
    netAmount = roundMoney(amount, decimals);
    vatAmount = percentOf(amount, vatRatePercent, decimals);
    grossAmount = addMoney(decimals, netAmount, vatAmount);
  } else {
    grossAmount = roundMoney(amount, decimals);
    const divisor = plus(HUNDRED, toExact(vatRatePercent));
    netAmount = roundExact(over(times(toExact(amount), HUNDRED), divisor), decimals);
    vatAmount = addMoney(decimals, grossAmount, -netAmount);
  }

  return { netAmount, vatAmount, grossAmount, effectiveVatPercent: vatRatePercent };
}

export interface TipInput {
  billAmount: number;
  tipPercent: number;
  splitCount: number;
  taxPercent?: number;
  tipOnPreTax?: boolean;
  /** Rounds each share to a whole unit; the tip takes the difference. */
  roundPerPerson?: 'none' | 'up' | 'nearest';
  decimals?: number;
}

export interface TipResult {
  subtotal: number;
  taxAmount: number;
  tipAmount: number;
  totalBill: number;
  perPersonTotal: number;
  perPersonTip: number;
  effectiveTipPercent: number;
  /** What all shares together come to, minus totalBill: 3 shares of 100 give 99.99, so -0.01. */
  roundingAmount: number;
}

export function calculateTip(input: TipInput): TipResult {
  const {
    billAmount,
    tipPercent,
    splitCount,
    taxPercent = 0,
    tipOnPreTax = true,
    roundPerPerson = 'none'
  } = input;
  const decimals = moneyDecimals(input.decimals);
  requireOneOf('roundPerPerson', roundPerPerson, ['none', 'up', 'nearest']);

  if (!Number.isFinite(billAmount) || billAmount < 0) {
    throw new Error('Bill amount must be 0 or greater.');
  }
  if (!Number.isFinite(tipPercent) || tipPercent < 0 || tipPercent > 200) {
    throw new Error('Tip percentage must be between 0% and 200%.');
  }
  if (!Number.isFinite(splitCount) || splitCount < 1 || splitCount > 200) {
    throw new Error('Split count must be between 1 and 200 people.');
  }
  if (!Number.isInteger(splitCount)) {
    throw new Error('Split count must be a whole number of people.');
  }
  if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100) {
    throw new Error('Tax percentage must be between 0% and 100%.');
  }

  const bill = roundMoney(billAmount, decimals);
  const taxAmount = percentOf(bill, taxPercent, decimals);
  const tipBase = tipOnPreTax ? bill : addMoney(decimals, bill, taxAmount);
  let tipAmount = percentOf(tipBase, tipPercent, decimals);
  let totalBill = addMoney(decimals, bill, taxAmount, tipAmount);
  const allShares = (each: number) => times(toExact(each), toExact(splitCount));
  const share = over(toExact(totalBill), toExact(splitCount));
  let perPersonTotal = roundExact(share, decimals);

  if (roundPerPerson !== 'none') {
    perPersonTotal = roundExact(share, 0, roundPerPerson);
    totalBill = roundExact(allShares(perPersonTotal), decimals);
    tipAmount = addMoney(decimals, totalBill, -bill, -taxAmount);
    if (tipAmount < 0) {
      throw new Error("Rounding each share to the nearest whole amount pays less than the bill. Use 'up' or 'none'.");
    }
  }

  return {
    subtotal: bill,
    taxAmount,
    tipAmount,
    totalBill,
    perPersonTotal,
    perPersonTip: roundExact(over(toExact(tipAmount), toExact(splitCount)), decimals),
    effectiveTipPercent: tipBase > 0 ? roundSmall(over(times(toExact(tipAmount), HUNDRED), toExact(tipBase)), 1) : 0,
    roundingAmount: roundExact(plus(allShares(perPersonTotal), toExact(-totalBill)), decimals)
  };
}

export interface SplitBillInput {
  subtotal: number;
  taxPercent: number;
  tipPercent: number;
  people: number;
  extraFee?: number;
  rounding?: 'none' | 'up-dollar' | 'up-half';
  decimals?: number;
}

export interface SplitBillResult {
  subtotal: number;
  taxAmount: number;
  tipAmount: number;
  extraFee: number;
  grandTotal: number;
  perPersonBase: number;
  perPersonTax: number;
  perPersonTip: number;
  perPersonTotal: number;
  /** What all shares together come to, minus subtotal + tax + tip + fee. */
  roundingAmount: number;
  /** perPersonTotal minus the three rounded parts of a share. */
  perPersonRounding: number;
}

export function calculateSplitBill(input: SplitBillInput): SplitBillResult {
  const {
    subtotal,
    taxPercent,
    tipPercent,
    people,
    extraFee = 0,
    rounding = 'none'
  } = input;
  const decimals = moneyDecimals(input.decimals);
  requireOneOf('rounding', rounding, ['none', 'up-dollar', 'up-half']);
  if (rounding === 'up-half' && decimals === 0) {
    throw new Error("Rounding 'up-half' needs decimals of at least 1.");
  }

  if (!Number.isFinite(subtotal) || subtotal < 0) {
    throw new Error('Subtotal must be 0 or greater.');
  }
  if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100) {
    throw new Error('Tax percentage must be between 0% and 100%.');
  }
  if (!Number.isFinite(tipPercent) || tipPercent < 0 || tipPercent > 200) {
    throw new Error('Tip percentage must be between 0% and 200%.');
  }
  if (!Number.isFinite(people) || people < 1 || people > 200) {
    throw new Error('Number of people must be between 1 and 200.');
  }
  if (!Number.isInteger(people)) {
    throw new Error('Number of people must be a whole number.');
  }
  if (!Number.isFinite(extraFee) || extraFee < 0) {
    throw new Error('Extra fee cannot be negative.');
  }

  const count = toExact(people);
  const base = roundMoney(subtotal, decimals);
  const fee = roundMoney(extraFee, decimals);
  const taxAmount = percentOf(base, taxPercent, decimals);
  const tipAmount = percentOf(base, tipPercent, decimals);
  const sumOfParts = addMoney(decimals, base, taxAmount, tipAmount, fee);
  const share = over(toExact(sumOfParts), count);

  let perPersonTotal = roundExact(share, decimals);
  if (rounding === 'up-dollar') {
    perPersonTotal = roundExact(share, 0, 'up');
  } else if (rounding === 'up-half') {
    perPersonTotal = roundExact(times(share, toExact(2)), 0, 'up') / 2;
  }
  const collected = roundExact(times(toExact(perPersonTotal), count), decimals);

  const perPersonBase = roundExact(over(plus(toExact(base), toExact(fee)), count), decimals);
  const perPersonTax = roundExact(over(toExact(taxAmount), count), decimals);
  const perPersonTip = roundExact(over(toExact(tipAmount), count), decimals);

  return {
    subtotal: base,
    taxAmount,
    tipAmount,
    extraFee: fee,
    grandTotal: rounding === 'none' ? sumOfParts : collected,
    perPersonBase,
    perPersonTax,
    perPersonTip,
    perPersonTotal,
    roundingAmount: addMoney(decimals, collected, -sumOfParts),
    perPersonRounding: addMoney(decimals, perPersonTotal, -perPersonBase, -perPersonTax, -perPersonTip)
  };
}

export type UnitPriceFamily = 'weight' | 'volume' | 'count' | 'length';

export interface UnitPriceUnitSpec {
  id: string;
  label: string;
  family: UnitPriceFamily;
  toBase: number;
}

export const UNIT_PRICE_UNITS: Record<string, UnitPriceUnitSpec> = {
  mg: { id: 'mg', label: 'mg', family: 'weight', toBase: 0.001 },
  g: { id: 'g', label: 'g', family: 'weight', toBase: 1 },
  kg: { id: 'kg', label: 'kg', family: 'weight', toBase: 1000 },
  oz: { id: 'oz', label: 'oz', family: 'weight', toBase: 28.349523125 },
  lb: { id: 'lb', label: 'lb', family: 'weight', toBase: 453.59237 },
  ml: { id: 'ml', label: 'mL', family: 'volume', toBase: 1 },
  l: { id: 'l', label: 'L', family: 'volume', toBase: 1000 },
  fl_oz: { id: 'fl_oz', label: 'fl oz', family: 'volume', toBase: 29.5735295625 },
  gal: { id: 'gal', label: 'gal (US)', family: 'volume', toBase: 3785.411784 },
  pcs: { id: 'pcs', label: 'items', family: 'count', toBase: 1 },
  dozen: { id: 'dozen', label: 'dozen (12)', family: 'count', toBase: 12 },
  cm: { id: 'cm', label: 'cm', family: 'length', toBase: 0.01 },
  m: { id: 'm', label: 'm', family: 'length', toBase: 1 },
  ft: { id: 'ft', label: 'ft', family: 'length', toBase: 0.3048 }
};

export interface UnitPriceOptionInput {
  id: string;
  name: string;
  price: number;
  quantity: number;
  unit: string;
}

export interface UnitPriceEvaluatedOption extends UnitPriceOptionInput {
  pricePerDisplayUnit: number;
  displayUnitLabel: string;
  isBest: boolean;
  /** null when the best price is 0 and this one is not. */
  percentMoreThanBest: number | null;
  savingsVsWorstPercent: number;
}

export interface UnitPriceComparisonResult {
  family: UnitPriceFamily;
  displayUnitLabel: string;
  /** The first of bestIds. */
  bestId: string;
  /** Every option with the lowest unit price. */
  bestIds: string[];
  options: UnitPriceEvaluatedOption[];
}

function getDisplayScale(family: UnitPriceFamily): { factor: number; label: string } {
  switch (family) {
    case 'weight':
      return { factor: 100, label: '100 g' };
    case 'volume':
      return { factor: 1000, label: '1 L' };
    case 'count':
      return { factor: 1, label: '1 item' };
    case 'length':
      return { factor: 1, label: '1 m' };
  }
}

export function compareUnitPrices(
  options: readonly UnitPriceOptionInput[],
  settings: { decimals?: number } = {}
): UnitPriceComparisonResult {
  const decimals = moneyDecimals(settings.decimals ?? 4);
  if (options.length < 2) {
    throw new Error('Provide at least 2 options to compare.');
  }
  const unitOf = (option: UnitPriceOptionInput): UnitPriceUnitSpec => {
    if (!Object.hasOwn(UNIT_PRICE_UNITS, option.unit)) throw new Error(`Unsupported unit: ${option.unit}`);
    return UNIT_PRICE_UNITS[option.unit];
  };
  const family = unitOf(options[0]).family;
  const display = getDisplayScale(family);

  const computed = options.map((opt) => {
    const u = unitOf(opt);
    if (u.family !== family) {
      throw new Error(`All options must use the same unit family (${family}).`);
    }
    if (!Number.isFinite(opt.price) || opt.price < 0) {
      throw new Error(`Price for "${opt.name}" must be 0 or greater.`);
    }
    if (!Number.isFinite(opt.quantity) || opt.quantity <= 0) {
      throw new Error(`Quantity for "${opt.name}" must be greater than 0.`);
    }
    const baseQuantity = times(toExact(opt.quantity), toExact(u.toBase));
    return { opt, unitPrice: over(times(toExact(opt.price), toExact(display.factor)), baseQuantity) };
  });

  // Exact comparison: 1.10 for 1 kg and 3.30 for 3 kg are the same price
  const isLess = (a: Exact, b: Exact) => a.n * b.d < b.n * a.d;
  const min = computed.reduce((best, { unitPrice }) => (isLess(unitPrice, best) ? unitPrice : best), computed[0].unitPrice);
  const max = computed.reduce((worst, { unitPrice }) => (isLess(worst, unitPrice) ? unitPrice : worst), computed[0].unitPrice);
  const shareOf = (part: Exact, whole: Exact) => roundSmall(over(times(part, HUNDRED), whole), 1);
  const minus = (a: Exact, b: Exact) => plus(a, { n: -b.n, d: b.d });

  const evaluated = computed.map(({ opt, unitPrice }) => {
    const isBest = !isLess(min, unitPrice);
    return {
      ...opt,
      pricePerDisplayUnit: roundSmall(unitPrice, decimals),
      displayUnitLabel: display.label,
      isBest,
      percentMoreThanBest: isBest ? 0 : min.n === 0n ? null : shareOf(minus(unitPrice, min), min),
      savingsVsWorstPercent: max.n === 0n ? 0 : shareOf(minus(max, unitPrice), max)
    };
  });
  const bestIds = evaluated.filter((o) => o.isBest).map((o) => o.id);

  return { family, displayUnitLabel: display.label, bestId: bestIds[0], bestIds, options: evaluated };
}

export interface ElectricityCostInput {
  watts: number;
  hoursPerDay: number;
  daysPerMonth: number;
  ratePerKwh: number;
  decimals?: number;
}

export interface ElectricityCostResult {
  kwhPerHour: number;
  kwhPerDay: number;
  kwhPerMonth: number;
  /** 12 times the month as given, not 365 days. */
  kwhPerYear: number;
  costPerHour: number;
  costPerDay: number;
  costPerWeek: number;
  costPerMonth: number;
  costPerYear: number;
  estimatedCo2KgPerYear: number;
}

export function calculateElectricityCost(input: ElectricityCostInput): ElectricityCostResult {
  const { watts, hoursPerDay, daysPerMonth, ratePerKwh } = input;
  const decimals = moneyDecimals(input.decimals);
  if (!Number.isFinite(watts) || watts <= 0) {
    throw new Error('Power consumption (Watts) must be greater than 0.');
  }
  if (!Number.isFinite(hoursPerDay) || hoursPerDay <= 0 || hoursPerDay > 24) {
    throw new Error('Hours per day must be more than 0 and at most 24.');
  }
  if (!Number.isFinite(daysPerMonth) || daysPerMonth <= 0 || daysPerMonth > 31) {
    throw new Error('Days per month must be more than 0 and at most 31.');
  }
  if (!Number.isFinite(ratePerKwh) || ratePerKwh < 0) {
    throw new Error('Electricity rate per kWh cannot be negative.');
  }

  const rate = toExact(ratePerKwh);
  const kw = over(toExact(watts), toExact(1000));
  const kwhPerDay = times(kw, toExact(hoursPerDay));
  const kwhPerMonth = times(kwhPerDay, toExact(daysPerMonth));
  const kwhPerYear = times(kwhPerMonth, toExact(12));
  const cost = (kwh: Exact) => roundExact(times(kwh, rate), decimals);

  return {
    kwhPerHour: roundSmall(kw, 4),
    kwhPerDay: roundSmall(kwhPerDay, 3),
    kwhPerMonth: roundSmall(kwhPerMonth, 2),
    kwhPerYear: roundSmall(kwhPerYear, 2),
    costPerHour: roundSmall(times(kw, rate), Math.max(4, decimals)),
    costPerDay: cost(kwhPerDay),
    // Assumes use on all 7 days. Do not present it next to fewer days per month.
    costPerWeek: cost(times(kwhPerDay, toExact(7))),
    costPerMonth: cost(kwhPerMonth),
    costPerYear: cost(kwhPerYear),
    // A fixed guess of 0.4 kg per kWh. Do not present it as a result.
    estimatedCo2KgPerYear: roundSmall(times(kwhPerYear, toExact(0.4)), 1)
  };
}

export type DistanceUnit = 'km' | 'mi';
export type EfficiencyUnit = 'l_per_100km' | 'km_per_l' | 'mpg_us' | 'mpg_uk';
export type FuelPriceUnit = 'per_liter' | 'per_gallon_us';

export interface FuelCostInput {
  distance: number;
  distanceUnit: DistanceUnit;
  efficiency: number;
  efficiencyUnit: EfficiencyUnit;
  fuelPrice: number;
  fuelPriceUnit: FuelPriceUnit;
  roundTrip?: boolean;
  decimals?: number;
}

export interface FuelCostResult {
  totalDistanceKm: number;
  totalDistanceMiles: number;
  litersNeeded: number;
  gallonsUsNeeded: number;
  totalCost: number;
  costPerKm: number;
  costPerMile: number;
}

const KM_PER_MILE = toExact(1.609344);
const LITERS_PER_GALLON_US = toExact(3.785411784);
const LITERS_PER_GALLON_UK = toExact(4.54609);

export function calculateFuelCost(input: FuelCostInput): FuelCostResult {
  const {
    distance,
    distanceUnit,
    efficiency,
    efficiencyUnit,
    fuelPrice,
    fuelPriceUnit,
    roundTrip = false
  } = input;
  const decimals = moneyDecimals(input.decimals);
  requireOneOf('distanceUnit', distanceUnit, ['km', 'mi']);
  requireOneOf('efficiencyUnit', efficiencyUnit, ['l_per_100km', 'km_per_l', 'mpg_us', 'mpg_uk']);
  requireOneOf('fuelPriceUnit', fuelPriceUnit, ['per_liter', 'per_gallon_us']);

  if (!Number.isFinite(distance) || distance <= 0) {
    throw new Error('Trip distance must be greater than 0.');
  }
  if (!Number.isFinite(efficiency) || efficiency <= 0) {
    throw new Error('Fuel efficiency must be greater than 0.');
  }
  if (!Number.isFinite(fuelPrice) || fuelPrice < 0) {
    throw new Error('Fuel price cannot be negative.');
  }

  const oneWay = toExact(distance);
  const trips = toExact(roundTrip ? 2 : 1);
  const distKm = times(distanceUnit === 'mi' ? times(oneWay, KM_PER_MILE) : oneWay, trips);
  const distMiles = over(distKm, KM_PER_MILE);
  const rating = toExact(efficiency);

  let liters: Exact;
  switch (efficiencyUnit) {
    case 'l_per_100km':
      liters = over(times(distKm, rating), HUNDRED);
      break;
    case 'km_per_l':
      liters = over(distKm, rating);
      break;
    case 'mpg_us':
      liters = times(over(distMiles, rating), LITERS_PER_GALLON_US);
      break;
    case 'mpg_uk':
      liters = times(over(distMiles, rating), LITERS_PER_GALLON_UK);
      break;
  }

  const gallonsUs = over(liters, LITERS_PER_GALLON_US);
  const totalCost = times(fuelPriceUnit === 'per_gallon_us' ? gallonsUs : liters, toExact(fuelPrice));

  return {
    totalDistanceKm: roundSmall(distKm, 2),
    totalDistanceMiles: roundSmall(distMiles, 2),
    litersNeeded: roundSmall(liters, 2),
    gallonsUsNeeded: roundSmall(gallonsUs, 2),
    totalCost: roundExact(totalCost, decimals),
    costPerKm: roundSmall(over(totalCost, distKm), Math.max(4, decimals)),
    costPerMile: roundSmall(over(totalCost, distMiles), Math.max(4, decimals))
  };
}
