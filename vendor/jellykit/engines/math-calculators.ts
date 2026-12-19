/**
 * M5.2 Math, Health & Scientific Calculators Engine
 * 100% client-side, deterministic, recursive-descent expression engine (zero dynamic code execution).
 */

export type AngleMode = 'DEG' | 'RAD';

export interface ExpressionEvalResult {
  expression: string;
  angleMode: AngleMode;
  value: number;
  formatted: string;
  scientific: string;
  tokens: string[];
  /** Exact result as a decimal or a fraction n/d; null when the result is rounded or the text would be long. */
  exact: string | null;
  warnings: string[];
}

export interface BmiResult {
  bmi: number;
  category: 'Underweight' | 'Normal weight' | 'Overweight' | 'Obesity Class I' | 'Obesity Class II' | 'Obesity Class III';
  healthyMinKg: number;
  healthyMaxKg: number;
  healthyMinLb: number;
  healthyMaxLb: number;
  bmiPrime: number;
  ponderalIndex: number;
  heightMeters: number;
  weightKg: number;
}

export type BiologicalSex = 'male' | 'female';
export type ActivityLevelId = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

export const ACTIVITY_LEVELS: readonly { id: ActivityLevelId; label: string; factor: number; desc: string }[] = [
  { id: 'sedentary', label: 'Sedentary', factor: 1.2, desc: 'Desk job, little or no formal exercise' },
  { id: 'light', label: 'Lightly Active', factor: 1.375, desc: 'Light exercise 1–3 days/week' },
  { id: 'moderate', label: 'Moderately Active', factor: 1.55, desc: 'Moderate exercise 3–5 days/week' },
  { id: 'active', label: 'Very Active', factor: 1.725, desc: 'Hard exercise 6–7 days/week' },
  { id: 'very_active', label: 'Extra Active', factor: 1.9, desc: 'Physical job or twice-daily training' }
] as const;

export interface CalorieResult {
  bmr: number;
  tdee: number;
  mildLoss: number;
  standardLoss: number;
  extremeLoss: number;
  mildGain: number;
  standardGain: number;
  macrosBalanced: { proteinG: number; carbsG: number; fatG: number };
}

export interface PaceResult {
  distanceKm: number;
  distanceMiles: number;
  totalSeconds: number;
  paceSecPerKm: number;
  paceSecPerMile: number;
  speedKph: number;
  speedMph: number;
  splits: Array<{ label: string; distanceKm: number; timeFormatted: string }>;
}

export interface PercentageResult {
  mode: 'percentOf' | 'whatPercent' | 'percentBase';
  primaryValue: number;
  summary: string;
  percentOfValue: number;
  addedValue: number;
  subtractedValue: number;
}

export interface PercentageChangeResult {
  from: number;
  to: number;
  absoluteChange: number;
  percentChange: number;
  symmetricDifference: number;
  /** to / from; null when from is negative, because it would contradict percentChange. */
  multiplier: number | null;
  direction: 'increase' | 'decrease' | 'no change';
  warnings: string[];
}

export interface AspectRatioResult {
  width: number;
  height: number;
  ratioW: number;
  ratioH: number;
  simplified: string;
  decimalRatio: number;
  orientation: 'Landscape' | 'Portrait' | 'Square';
  /** Nearest common format, within 0.015 of the ratio. */
  commonMatch: string;
  commonMatchIsExact: boolean;
  scaledWidth: number | null;
  scaledHeight: number | null;
}

export interface RatioResult {
  a: number;
  b: number;
  simplifiedA: number;
  simplifiedB: number;
  simplifiedLabel: string;
  decimalValue: number;
  percentA: number;
  percentB: number;
  equivalents: Array<{ factor: number; a: number; b: number }>;
  shareA: number | null;
  shareB: number | null;
}

export interface ProportionResult {
  target: 'A' | 'B' | 'C' | 'D';
  a: number;
  b: number;
  c: number;
  d: number;
  solvedValue: number;
  steps: string;
}

export interface ExponentResult {
  base: number;
  exponent: number;
  value: number;
  formatted: string;
  scientific: string;
  reciprocal: number | null;
  naturalExp: string;
  table: Array<{ exp: number; value: string }>;
  /** Every digit of the result, or null when it is rounded or the text would be long. */
  exact: string | null;
  warnings: string[];
}

export interface FactorialResult {
  n: number;
  exact: string;
  digitCount: number;
  trailingZeros: number;
  scientific: string;
  doubleFactorial: string;
}

export interface FractionValue {
  numerator: bigint;
  denominator: bigint;
}

export interface FractionCalcResult {
  op: '+' | '-' | '*' | '/';
  left: FractionValue;
  right: FractionValue;
  result: FractionValue;
  improper: string;
  mixed: string;
  decimal: string;
  percent: string;
  steps: string;
  warnings: string[];
}

export interface GcdLcmResult {
  values: bigint[];
  gcd: bigint;
  lcm: bigint;
  areCoprime: boolean;
  euclideanSteps: string[];
  /** True when the first pair needs more steps than the 25 listed. */
  euclideanStepsTruncated: boolean;
  factorizations: Array<{ value: string; factors: string }>;
}

export interface LogarithmResult {
  value: number;
  base: number;
  result: number;
  antilog: number;
  lnValue: number;
  log10Value: number;
  log2Value: number;
  changeOfBaseText: string;
}

export interface ModuloResult {
  dividend: string;
  divisor: string;
  isBigInt: boolean;
  quotientTrunc: string;
  remainderTrunc: string;
  quotientFloor: string;
  /** Remainder with the sign of the divisor, as in Python and Excel MOD. */
  remainderFloor: string;
  euclideanMod: string;
  divisible: boolean;
  modularInverse: string | null;
}

export interface PrimeFactorTerm {
  prime: bigint;
  power: number;
}

export interface PrimeCheckResult {
  value: bigint;
  isPrime: boolean;
  classification: 'Prime' | 'Composite' | 'Unit (neither prime nor composite)' | 'Zero / Negative';
  factors: PrimeFactorTerm[];
  factorizationText: string;
  previousPrime: string | null;
  nextPrime: string;
  divisorCount: number | null;
  divisorsSample: string[];
}

export interface QuadraticResult {
  a: number;
  b: number;
  c: number;
  isLinear: boolean;
  /** null when it is outside the range of a number; the roots are still right. */
  discriminant: number | null;
  nature: 'Two distinct real roots' | 'One repeated real root' | 'Two complex conjugate roots' | 'Linear equation (a = 0)';
  root1Text: string;
  root2Text: string;
  realRoots: number[];
  complexParts: { real: number; imag: number } | null;
  /** null for a linear equation, and when a coordinate is outside the range of a number. */
  vertex: { x: number; y: number } | null;
  yIntercept: number;
  warnings: string[];
}

export interface AverageStatsResult {
  count: number;
  sum: number;
  mean: number;
  median: number;
  modes: number[];
  min: number;
  max: number;
  range: number;
  geometricMean: number | null;
  harmonicMean: number | null;
  popStdDev: number;
  /** null for a single value, where it is undefined. */
  sampleStdDev: number | null;
  popVariance: number;
  sampleVariance: number | null;
  sorted: number[];
}

export interface WeightedAverageRow {
  label: string;
  value: number;
  weight: number;
}

export interface WeightedAverageResult {
  weightedMean: number;
  unweightedMean: number;
  totalWeight: number;
  weightedSum: number;
  rowCount: number;
  contributions: Array<{ label: string; value: number; weight: number; weightPct: number; contribution: number }>;
}

export interface NumberToWordsResult {
  input: string;
  cardinal: string;
  titleCase: string;
  ordinal: string | null;
  digitCount: number;
}

export interface RomanNumeralResult {
  direction: 'toRoman' | 'toArabic';
  arabic: number;
  roman: string;
  romanAscii: string;
  extendedUsed: boolean;
  isCanonicalInput: boolean;
  canonicalRoman: string;
  breakdown: Array<{ symbol: string; value: number }>;
}

// ============================================================================
// GENERAL FORMATTING & MATH UTILITIES
// ============================================================================

export function formatCleanNumber(value: number, maxDecimals = 10): string {
  if (!Number.isFinite(value)) {
    if (Number.isNaN(value)) return 'NaN';
    return value > 0 ? 'Infinity' : '-Infinity';
  }
  const normalized = value === 0 ? 0 : value;
  if (Number.isSafeInteger(normalized)) return String(normalized);
  const abs = Math.abs(normalized);
  if (abs >= 1e12 || abs < 1e-6) {
    return normalized.toExponential(Math.min(8, maxDecimals)).replace(/(\.\d*?[1-9])0+e/, '$1e').replace(/\.0+e/, 'e');
  }
  // Below 1, leading zeros do not count as kept digits
  if (abs < 1) return String(Number(normalized.toPrecision(Math.max(1, maxDecimals))));
  const fixed = Number(normalized.toPrecision(12));
  if (Number.isInteger(fixed)) return String(fixed);
  const rounded = Number(fixed.toFixed(maxDecimals));
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

export function formatDurationSeconds(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '00:00';
  const rounded = Math.round(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function gcdNumber(a: number, b: number): number {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b)) {
    throw new Error('gcdNumber requires whole numbers up to 2^53.');
  }
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

export function lcmBigInt(a: bigint, b: bigint): bigint {
  if (a === 0n || b === 0n) return 0n;
  const absA = a < 0n ? -a : a;
  const absB = b < 0n ? -b : b;
  return (absA / gcdBigInt(absA, absB)) * absB;
}

// ============================================================================
// EXACT DECIMAL ARITHMETIC (FractionValue holds an exact rational number)
// ============================================================================

const MAX_EXACT_BITS = 10_000;
const ROUNDED_VALUE_WARNING = '"value" is rounded to about 16 significant digits; "exact" holds every digit.';
const MAGNIFIED_ROUNDING_WARNING =
  'A step magnified the rounding of an earlier result, such as a difference of two nearly equal numbers: only the first digits may be reliable.';
const ROUNDED_STEP_WARNING =
  'A rounded number next to a whole step was given to floor, ceil, round or %: the result may be one step too high or too low.';
const ROUNDED_WHOLE_WARNING =
  'A rounded result was used as a whole number: if its true value is not exactly whole, the calculation is not valid.';
const INEXACT_VALUE_WARNING = 'The result is above 2^53 and not exact: only about 15 significant digits are reliable.';

function bitLength(n: bigint): number {
  const hex = (n < 0n ? -n : n).toString(16);
  return hex.length * 4 - 4 + (32 - Math.clz32(parseInt(hex[0], 16)));
}

/** Reads a decimal such as "-12.5" or "1.5e-3" without rounding. */
export function decimalToFraction(raw: string): FractionValue {
  const match = /^([+-]?)(\d*)\.?(\d*)(?:[eE]([+-]?\d+))?$/.exec(raw.trim());
  if (!match || !(match[2] || match[3])) throw new Error(`"${raw}" is not a valid decimal number.`);
  const exponent = Number(match[4] ?? 0);
  if (Math.abs(exponent) > 1000) throw new Error(`The exponent of "${raw}" is out of range.`);
  const digits = BigInt(match[2] + match[3]) * (match[1] === '-' ? -1n : 1n);
  const shift = exponent - match[3].length;
  return shift >= 0
    ? { numerator: digits * 10n ** BigInt(shift), denominator: 1n }
    : simplifyFraction({ numerator: digits, denominator: 10n ** BigInt(-shift) });
}

/** The decimal number as it is written, so 0.1 becomes 1/10. */
export function numberToFraction(value: number): FractionValue {
  if (!Number.isFinite(value)) throw new Error('Input must be a finite number.');
  return Number.isInteger(value) && Math.abs(value) < 1e21
    ? { numerator: BigInt(value), denominator: 1n }
    : decimalToFraction(String(value));
}

function checkRange(value: number, isZero: boolean): number {
  if (Number.isNaN(value)) throw new Error('The result is not a real number.');
  if (!Number.isFinite(value)) throw new Error('The result is too large for a number (limit about 1.8e308).');
  if (value === 0 && !isZero) throw new Error('The result is too small for a number (limit about 5e-324).');
  return value === 0 ? 0 : value;
}

/** Nearest double. Throws when the value is outside the range of a double. */
export function fractionToNumber({ numerator, denominator }: FractionValue): number {
  const n = numerator < 0n ? -numerator : numerator;
  // 66 or more quotient bits; the lowest one records a remainder so that rounding stays correct
  const shift = Math.max(0, 66 + bitLength(denominator) - bitLength(n));
  const scaled = n << BigInt(shift);
  const quotient = scaled / denominator;
  const rounded = Number(scaled % denominator === 0n ? quotient : quotient | 1n);
  const half = Math.floor(shift / 2);
  const value = rounded * 2 ** -half * 2 ** -(shift - half);
  return checkRange(numerator < 0n ? -value : value, numerator === 0n);
}

/** All digits of a fraction whose decimal form ends, otherwise null. */
export function fractionToDecimalString(fraction: FractionValue): string | null {
  const { numerator, denominator } = simplifyFraction(fraction);
  let rest = denominator;
  let twos = 0;
  let fives = 0;
  while (rest % 2n === 0n) {
    rest /= 2n;
    twos++;
  }
  while (rest % 5n === 0n) {
    rest /= 5n;
    fives++;
  }
  if (rest !== 1n) return null;
  const places = Math.max(twos, fives);
  const abs = numerator < 0n ? -numerator : numerator;
  const digits = ((abs * 10n ** BigInt(places)) / denominator).toString().padStart(places + 1, '0');
  const text = places === 0 ? digits : `${digits.slice(0, -places)}.${digits.slice(-places)}`;
  return numerator < 0n ? `-${text}` : text;
}

/** Whole numbers in full; decimals and fractions only while they stay readable. */
function shortExactText(fraction: FractionValue): string | null {
  const text = fractionToDecimalString(fraction) ?? `${fraction.numerator}/${fraction.denominator}`;
  return fraction.denominator === 1n || text.length <= 50 ? text : null;
}

const isExactInteger = (value: number, fraction: FractionValue): boolean =>
  fraction.denominator === 1n && BigInt(value) === fraction.numerator;

const wholeFraction = (n: bigint): FractionValue => ({ numerator: n, denominator: 1n });

function addFractions(a: FractionValue, b: FractionValue): FractionValue {
  return simplifyFraction({
    numerator: a.numerator * b.denominator + b.numerator * a.denominator,
    denominator: a.denominator * b.denominator
  });
}

const negateFraction = (a: FractionValue): FractionValue => ({ numerator: -a.numerator, denominator: a.denominator });

const subtractFractions = (a: FractionValue, b: FractionValue): FractionValue => addFractions(a, negateFraction(b));

function multiplyFractions(a: FractionValue, b: FractionValue): FractionValue {
  return simplifyFraction({ numerator: a.numerator * b.numerator, denominator: a.denominator * b.denominator });
}

function divideFractions(a: FractionValue, b: FractionValue): FractionValue {
  if (b.numerator === 0n) throw new Error('Division by zero.');
  return simplifyFraction({ numerator: a.numerator * b.denominator, denominator: a.denominator * b.numerator });
}

function floorFraction({ numerator, denominator }: FractionValue): bigint {
  const quotient = numerator / denominator;
  return numerator < 0n && quotient * denominator !== numerator ? quotient - 1n : quotient;
}

function bigIntSqrt(n: bigint): bigint {
  if (n < 2n) return n;
  let x = 1n << BigInt(Math.ceil(bitLength(n) / 2));
  while (true) {
    const next = (x + n / x) >> 1n;
    if (next >= x) return x;
    x = next;
  }
}

/** Square root of a fraction above 0, right to at least 38 digits */
function closeSqrt({ numerator, denominator }: FractionValue): FractionValue {
  const product = numerator * denominator;
  const shift = BigInt(Math.max(0, Math.ceil((256 - bitLength(product)) / 2)));
  return { numerator: bigIntSqrt(product << (2n * shift)), denominator: denominator << shift };
}

/** Square root when it is a rational number, otherwise null. */
function exactSqrt({ numerator, denominator }: FractionValue): FractionValue | null {
  if (numerator < 0n) return null;
  const n = bigIntSqrt(numerator);
  const d = bigIntSqrt(denominator);
  return n * n === numerator && d * d === denominator ? { numerator: n, denominator: d } : null;
}

/** Exact power for a whole exponent, or null when the result would be very long. */
function exactPower(base: FractionValue, exponent: bigint): FractionValue | null {
  if (base.numerator === 0n) {
    if (exponent < 0n) throw new Error('Division by zero: 0 raised to a negative power is undefined.');
    return wholeFraction(exponent === 0n ? 1n : 0n);
  }
  if (base.denominator === 1n && (base.numerator === 1n || base.numerator === -1n)) {
    return wholeFraction(exponent % 2n === 0n ? 1n : base.numerator);
  }
  const size = exponent < 0n ? -exponent : exponent;
  const bits = Math.max(bitLength(base.numerator), bitLength(base.denominator));
  if (size > BigInt(MAX_EXACT_BITS) || bits * Number(size) > MAX_EXACT_BITS) return null;
  const power = { numerator: base.numerator ** size, denominator: base.denominator ** size };
  return exponent < 0n ? divideFractions(wholeFraction(1n), power) : power;
}

/** The root of x >= 0 for a whole degree above 0 when it is a rational number, otherwise null. */
function exactRoot(x: FractionValue, degree: bigint): FractionValue | null {
  if (x.numerator < 0n) return null;
  if (degree === 2n) return exactSqrt(x);
  const wholeRoot = (n: bigint): bigint | null => {
    const nearest = Math.round(degree === 3n ? Math.cbrt(Number(n)) : Math.pow(Number(n), 1 / Number(degree)));
    if (!Number.isSafeInteger(nearest)) return null;
    return exactPower(wholeFraction(BigInt(nearest)), degree)?.numerator === n ? BigInt(nearest) : null;
  };
  const numerator = wholeRoot(x.numerator);
  const denominator = wholeRoot(x.denominator);
  return numerator === null || denominator === null ? null : { numerator, denominator };
}

/** The logarithm of x > 0 when it is a whole number, otherwise null. */
function exactLogarithm(x: FractionValue, base: 2n | 10n): FractionValue | null {
  const nearest = wholeFraction(BigInt(Math.round(logarithm(x, base === 2n ? Math.log2 : Math.log10))));
  const power = exactPower(wholeFraction(base), nearest.numerator);
  return power?.numerator === x.numerator && power.denominator === x.denominator ? nearest : null;
}

/** A number here is the rounded result of a floating-point step; a fraction is exact. */
type ExactOrRounded = number | FractionValue;

const toNumber = (v: ExactOrRounded): number => (typeof v === 'number' ? v : fractionToNumber(v));

function limitSize(v: FractionValue): ExactOrRounded {
  return Math.max(bitLength(v.numerator), bitLength(v.denominator)) > MAX_EXACT_BITS ? fractionToNumber(v) : v;
}

/** v - 1 when an exact v is within 0.1 of 1, otherwise null. Rounding v first would lose the digits after 1.000... */
function offsetFromOne(v: ExactOrRounded): number | null {
  if (typeof v === 'number') return null;
  const offset = subtractFractions(v, wholeFraction(1n));
  const size = offset.numerator < 0n ? -offset.numerator : offset.numerator;
  return 10n * size < offset.denominator ? fractionToNumber(offset) : null;
}

/** Math.log, Math.log10 or Math.log2 of v > 0, also accurate close to 1 */
function logarithm(v: ExactOrRounded, log: (x: number) => number = Math.log): number {
  const offset = offsetFromOne(v);
  if (offset === null) return log(toNumber(v));
  return Math.log1p(offset) / (log === Math.log10 ? Math.LN10 : log === Math.log2 ? Math.LN2 : 1);
}

function raiseToPower(base: ExactOrRounded, exponent: ExactOrRounded): ExactOrRounded {
  if (typeof base !== 'number' && typeof exponent !== 'number') {
    const root = exponent.denominator === 1n ? base : exactRoot(base, exponent.denominator);
    const exact = root && exactPower(root, exponent.numerator);
    if (exact) return exact;
  }
  const x = toNumber(base);
  const y = toNumber(exponent);
  if (x === 0 && y < 0) throw new Error('Division by zero: 0 raised to a negative power is undefined.');
  let sign = 1;
  if (x < 0) {
    // The exact exponent decides: beyond 2^53 its rounded value is always even
    if (typeof exponent === 'number' ? !Number.isInteger(y) : exponent.denominator !== 1n) {
      throw new Error('A negative base with a fractional exponent has no real result.');
    }
    if (typeof exponent === 'number' && !Number.isSafeInteger(y)) {
      throw new Error('A negative base needs an exact exponent, otherwise the sign is unknown.');
    }
    if ((typeof exponent === 'number' ? BigInt(y) : exponent.numerator) % 2n !== 0n) sign = -1;
  }
  const size = x < 0 && typeof base !== 'number' ? negateFraction(base) : base;
  const offset = offsetFromOne(size);
  const value = offset === null ? Math.pow(Math.abs(x), y) : Math.exp(y * Math.log1p(offset));
  return checkRange(sign * value, x === 0);
}

const MAX_EXPRESSION_FACTORIAL = 1000n;

function factorialBigInt(n: bigint): bigint {
  if (n < 0n) throw new Error('Factorial requires a non-negative integer.');
  if (n > MAX_EXPRESSION_FACTORIAL) throw new Error('The factorial is too large: the limit is 1000!.');
  let product = 1n;
  for (let i = 2n; i <= n; i++) product *= i;
  return product;
}

// Beyond these loop counts every result is above 1.8e308
function nCr(n: bigint, r: bigint): bigint {
  if (n < 0n || r < 0n || r > n) throw new Error('nCr requires integers with 0 <= r <= n.');
  const k = r < n - r ? r : n - r;
  if (k > 1000n) throw new Error('The nCr result is too large for a number.');
  let result = 1n;
  for (let i = 1n; i <= k; i++) result = (result * (n - k + i)) / i;
  return result;
}

function nPr(n: bigint, r: bigint): bigint {
  if (n < 0n || r < 0n || r > n) throw new Error('nPr requires integers with 0 <= r <= n.');
  if (r > 1000n) throw new Error('The nPr result is too large for a number.');
  let result = 1n;
  for (let i = 0n; i < r; i++) result *= n - i;
  return result;
}

// ============================================================================
// 1. SAFE RECURSIVE-DESCENT SCIENTIFIC EXPRESSION PARSER (NO eval / Function)
// ============================================================================

type ExprToken =
  /** thousandsGroup: exactly three digits after "1," to "999,", without a space */
  | { type: 'num'; value: number; raw: string; thousandsGroup?: boolean }
  | { type: 'ident'; name: string }
  | { type: 'op'; op: '+' | '-' | '*' | '/' | '%' | '^' | '!' }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma'; spaced?: boolean };

const EXPR_CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
  phi: (1 + Math.sqrt(5)) / 2
};

export function tokenizeExpression(input: string): ExprToken[] {
  const cleaned = input
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt')
    .trim();

  if (!cleaned) throw new Error('Enter a mathematical expression.');
  if (cleaned.length > 500) throw new Error('Expression exceeds 500 character limit.');
  if (/%\s*[+-]/.test(cleaned)) {
    throw new Error('"%" is modulo, not percent: write 10/100 for 10 percent, or 7 % (-3) for modulo with a signed number.');
  }

  const tokens: ExprToken[] = [];
  let i = 0;

  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Numbers (including scientific notation like 1.5e-3)
    if (/\d/.test(ch) || (ch === '.' && i + 1 < cleaned.length && /\d/.test(cleaned[i + 1]))) {
      const start = i;
      let hasDot = false;
      while (i < cleaned.length) {
        const c = cleaned[i];
        if (/\d/.test(c)) {
          i++;
        } else if (c === '.' && !hasDot) {
          hasDot = true;
          i++;
        } else {
          break;
        }
      }
      if (i < cleaned.length && (cleaned[i] === 'e' || cleaned[i] === 'E')) {
        const next = cleaned[i + 1];
        const afterNext = cleaned[i + 2];
        if (
          (next && /\d/.test(next)) ||
          ((next === '+' || next === '-') && afterNext && /\d/.test(afterNext))
        ) {
          i++;
          if (cleaned[i] === '+' || cleaned[i] === '-') i++;
          while (i < cleaned.length && /\d/.test(cleaned[i])) i++;
        }
      }
      const raw = cleaned.slice(start, i);
      const previous = tokens[tokens.length - 1];
      if (previous?.type === 'num') {
        throw new Error(
          `Two adjacent numbers, "${previous.raw}" and "${raw}": write the digits without spaces, or put an operator between them.`
        );
      }
      if (previous?.type === 'comma' && cleaned[start - 1] === ',' && /^0\d/.test(raw)) {
        throw new Error(`",${raw}" looks like a thousands separator: write the number without commas.`);
      }
      const value = Number(raw);
      if (!Number.isFinite(value) || (value === 0 && /[1-9]/.test(raw.split(/e/i)[0]))) {
        throw new Error(`Invalid number "${raw}": it is outside the range of a number.`);
      }
      const beforeComma = previous?.type === 'comma' && /\d,$/.test(cleaned.slice(0, start)) ? tokens[tokens.length - 2] : undefined;
      const thousandsGroup = /^\d{3}(\.\d+)?$/.test(raw) && beforeComma?.type === 'num' && /^[1-9]\d{0,2}$/.test(beforeComma.raw);
      tokens.push(thousandsGroup ? { type: 'num', value, raw, thousandsGroup } : { type: 'num', value, raw });
      continue;
    }

    // Identifiers (functions or constants)
    if (/[a-zA-Z_]/.test(ch)) {
      const start = i;
      while (i < cleaned.length && /[a-zA-Z0-9_]/.test(cleaned[i])) i++;
      tokens.push({ type: 'ident', name: cleaned.slice(start, i).toLowerCase() });
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', spaced: /\s/.test(cleaned[i - 1] ?? '') || /\s/.test(cleaned[i + 1] ?? '') });
      i++;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%' || ch === '^' || ch === '!') {
      tokens.push({ type: 'op', op: ch });
      i++;
      continue;
    }

    throw new Error(`Unexpected character "${ch}" at position ${i + 1}.`);
  }

  // Insert implicit multiplication tokens where mathematically standard:
  // e.g. 2pi, 2(3+4), (2)(3), pi(2), 5!2, 5!(2)
  const expanded: ExprToken[] = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const curr = tokens[idx];
    const prev = expanded[expanded.length - 1];
    if (prev) {
      const prevEndsValue =
        prev.type === 'num' ||
        prev.type === 'rparen' ||
        (prev.type === 'op' && prev.op === '!') ||
        (prev.type === 'ident' && Object.hasOwn(EXPR_CONSTANTS, prev.name)) ||
        (prev.type === 'ident' && prev.name === 'ans');
      const currStartsValue =
        curr.type === 'num' || curr.type === 'lparen' || curr.type === 'ident';
      if (prevEndsValue && currStartsValue) {
        expanded.push({ type: 'op', op: '*' });
      }
    }
    expanded.push(curr);
  }

  return expanded;
}

/** Pi / 2 to 80 decimals, enough for angles up to 1e40 radians */
const EXACT_QUARTER_TURN: FractionValue = {
  numerator: 314159265358979323846264338327950288419716939937510582097494459230781640628620899n,
  denominator: 2n * 10n ** 80n
};

const SINE_IN_DEGREES: Record<number, number> = { 0: 0, 30: 0.5, 90: 1, 150: 0.5, 180: 0, 210: -0.5, 270: -1, 330: -0.5 };
const TANGENT_IN_DEGREES: Record<number, number> = { 0: 0, 45: 1, 135: -1, 180: 0, 225: 1, 315: -1 };

/** Evaluates with exact fractions where possible. % is modulo (sign of the dividend) and log() is log10(). */
export function evaluateExpression(
  expression: string,
  options: { angleMode?: AngleMode; ans?: number } = {}
): ExpressionEvalResult {
  const angleMode: AngleMode = options.angleMode ?? 'DEG';
  if (angleMode !== 'DEG' && angleMode !== 'RAD') throw new Error('Angle mode must be DEG or RAD.');
  if (options.ans !== undefined && !Number.isFinite(options.ans)) throw new Error('"ans" must be a finite number.');
  const tokens = tokenizeExpression(expression);

  let pos = 0;
  let depth = 0;
  const MAX_DEPTH = 64;
  const warnings: string[] = [];

  const warnOnce = (text: string) => {
    if (!warnings.includes(text)) warnings.push(text);
  };

  /** factor: how many times larger the relative error of the result is than that of a rounded operand */
  const noteMagnification = (factor: number) => {
    if (factor > 1e5) warnOnce(MAGNIFIED_ROUNDING_WARNING);
  };

  /** distance: from the rounded number x to the point where the result jumps. 0 when the rounding itself may have reached it */
  const noteStep = (x: number, distance: number) => {
    if (Math.abs(distance) < Math.abs(x) * 1e-14) warnOnce(ROUNDED_STEP_WARNING);
  };

  /** Warns when a function result y depends strongly on its rounded argument x. Factor: |x f'(x) / f(x)| */
  function checkRoundedArgument(name: string, x: number, y: number): void {
    const size = Math.abs(y);
    const angle = Math.abs(x) * (angleMode === 'DEG' ? Math.PI / 180 : 1);
    switch (name) {
      case 'sin':
      case 'cos':
        return noteMagnification(size === 0 ? angle : angle / size);
      case 'tan':
        return noteMagnification(size === 0 ? angle : (angle * (1 + size * size)) / size);
      case 'ln':
      case 'log':
      case 'log10':
      case 'log2':
        return noteMagnification(1 / Math.abs(Math.log(x)));
      case 'asin':
      case 'acos':
        return noteMagnification(fromRad(Math.abs(x) / Math.sqrt(1 - x * x)) / size);
      case 'acosh':
        return noteMagnification(x / Math.sqrt(x * x - 1) / size);
      case 'atanh':
        return noteMagnification(Math.abs(x) / (1 - x * x) / size);
      case 'floor':
      case 'ceil':
        return noteStep(x, x - Math.round(x));
      case 'round':
        return noteStep(x, x - Math.floor(x) - 0.5);
    }
  }

  function sum(op: '+' | '-', a: ExactOrRounded, b: ExactOrRounded): ExactOrRounded {
    const result = arithmetic(op, a, b);
    if (typeof result === 'number' && (typeof a === 'number' || typeof b === 'number')) {
      noteMagnification(Math.max(Math.abs(toNumber(a)), Math.abs(toNumber(b))) / Math.abs(result));
    }
    return result;
  }

  function remainder(a: ExactOrRounded, b: ExactOrRounded): ExactOrRounded {
    const result = modulo(a, b);
    if (typeof result === 'number') {
      const x = Math.abs(toNumber(a));
      const divisor = Math.abs(toNumber(b));
      noteMagnification(x / (Math.abs(result) || divisor));
      noteStep(x, result === 0 ? 0 : divisor - Math.abs(result));
    }
    return result;
  }

  function power(base: ExactOrRounded, exponent: ExactOrRounded): ExactOrRounded {
    const result = raiseToPower(base, exponent);
    if (typeof exponent === 'number' && toNumber(base) < 0) warnOnce(ROUNDED_WHOLE_WARNING);
    if (typeof base === 'number') noteMagnification(Math.abs(toNumber(exponent)));
    return result;
  }

  const requireAngleMode = (name: string) => {
    if (!options.angleMode) throw new Error(`${name}() needs an angle mode: DEG or RAD.`);
  };

  function trig(name: 'sin' | 'cos' | 'tan', angle: ExactOrRounded): ExactOrRounded {
    requireAngleMode(name);
    let rad: number;
    if (angleMode === 'DEG') {
      const exactRest = modulo(angle, wholeFraction(360n));
      const rest = toNumber(exactRest);
      if (typeof exactRest === 'number' ? Number.isInteger(rest) : exactRest.denominator === 1n) {
        const turn = (rest + (name === 'cos' ? 450 : 360)) % 360;
        if (name === 'tan' && turn % 180 === 90) throw new Error('tan() is undefined at odd multiples of 90°.');
        const known = (name === 'tan' ? TANGENT_IN_DEGREES : SINE_IN_DEGREES)[turn];
        if (known !== undefined) return typeof angle === 'number' ? known : numberToFraction(known);
      }
      rad = (rest * Math.PI) / 180;
    } else {
      rad = toNumber(angle);
    }
    if (typeof angle !== 'number') return trigOfExactAngle(name, angle);
    // A rounded angle such as pi hides a true zero behind its own rounding error
    const size = Math.abs(angle) * (angleMode === 'DEG' ? Math.PI / 180 : 1);
    const noise = Math.min(size * 2 ** -52, 1e-10);
    if (name === 'tan' && Math.abs(Math.cos(rad)) <= noise) throw new Error('tan() is undefined at odd multiples of 90°.');
    const value = name === 'cos' ? Math.cos(rad) : Math.sin(rad);
    if (Math.abs(value) <= noise) return 0;
    return name === 'tan' ? Math.tan(rad) : value;
  }

  /** Starts from the exact distance to the nearest quarter turn, where rounding the angle would be magnified */
  function trigOfExactAngle(name: 'sin' | 'cos' | 'tan', angle: FractionValue): number {
    const quarter = angleMode === 'DEG' ? wholeFraction(90n) : EXACT_QUARTER_TURN;
    const turns = floorFraction(addFractions(divideFractions(angle, quarter), { numerator: 1n, denominator: 2n }));
    if (angleMode === 'RAD' && bitLength(turns) > 132) {
      throw new Error(`${name}() needs an angle below 1e40 radians: a larger one has no reliable position on the circle.`);
    }
    const rest = fractionToNumber(subtractFractions(angle, multiplyFractions(quarter, wholeFraction(turns))));
    const rad = angleMode === 'DEG' ? (rest * Math.PI) / 180 : rest;
    const quadrant = Number(((turns % 4n) + 4n) % 4n);
    if (name === 'tan') return quadrant % 2 === 0 ? Math.tan(rad) : -1 / Math.tan(rad);
    // cos(x) = sin(x + a quarter turn)
    const shifted = (quadrant + (name === 'cos' ? 1 : 0)) % 4;
    const size = shifted % 2 === 0 ? Math.sin(rad) : Math.cos(rad);
    return shifted < 2 ? size : -size;
  }

  /** The functions that magnify the rounding of their argument, from an exact argument; null for any other case */
  function sensitiveFunction(name: string, x: FractionValue): number | null {
    const one = wholeFraction(1n);
    const isNegative = x.numerator < 0n;
    const belowOne = subtractFractions(one, isNegative ? negateFraction(x) : x);
    switch (name) {
      case 'ln':
      case 'log':
      case 'log10':
      case 'log2':
        if (x.numerator <= 0n) return null;
        return logarithm(x, name === 'ln' ? Math.log : name === 'log2' ? Math.log2 : Math.log10);
      case 'acosh': {
        if (isNegative || belowOne.numerator > 0n) throw new Error('acosh() requires x >= 1.');
        const offset = offsetFromOne(x);
        return offset === null ? null : Math.log1p(offset + Math.sqrt(offset * (2 + offset)));
      }
      case 'atanh':
        if (belowOne.numerator <= 0n) throw new Error('atanh() requires -1 < x < 1.');
        return logarithm(divideFractions(addFractions(one, x), subtractFractions(one, x))) / 2;
      case 'asin':
      case 'acos': {
        if (belowOne.numerator < 0n) throw new Error(`${name}() domain is [-1, 1].`);
        const distance = fractionToNumber(belowOne);
        if (distance >= 0.5) return null;
        const fromOne = 2 * Math.asin(Math.sqrt(distance / 2));
        if (name === 'acos') return fromRad(isNegative ? Math.PI - fromOne : fromOne);
        return fromRad(isNegative ? fromOne - Math.PI / 2 : Math.PI / 2 - fromOne);
      }
      default:
        return null;
    }
  }

  function modulo(a: ExactOrRounded, b: ExactOrRounded): ExactOrRounded {
    if (typeof a === 'number' || typeof b === 'number') {
      if (toNumber(b) === 0) throw new Error('Modulo by zero.');
      return toNumber(a) % toNumber(b);
    }
    if (b.numerator === 0n) throw new Error('Modulo by zero.');
    const quotient = divideFractions(a, b);
    const whole = wholeFraction(quotient.numerator / quotient.denominator);
    return subtractFractions(a, multiplyFractions(b, whole));
  }

  function arithmetic(op: '+' | '-' | '*' | '/', a: ExactOrRounded, b: ExactOrRounded): ExactOrRounded {
    if (typeof a !== 'number' && typeof b !== 'number') {
      if (op === '+') return limitSize(addFractions(a, b));
      if (op === '-') return limitSize(subtractFractions(a, b));
      return limitSize(op === '*' ? multiplyFractions(a, b) : divideFractions(a, b));
    }
    const x = toNumber(a);
    const y = toNumber(b);
    if (op === '+') return checkRange(x + y, true);
    if (op === '-') return checkRange(x - y, true);
    if (op === '*') return checkRange(x * y, x === 0 || y === 0);
    if (y === 0) throw new Error('Division by zero.');
    return checkRange(x / y, x === 0);
  }

  function toWhole(v: ExactOrRounded, name: string): bigint {
    if (typeof v !== 'number' && v.denominator === 1n) return v.numerator;
    if (typeof v === 'number' && Number.isSafeInteger(v)) {
      warnOnce(ROUNDED_WHOLE_WARNING);
      return BigInt(v);
    }
    throw new Error(`${name} requires whole numbers.`);
  }

  function root(x: ExactOrRounded, degreeArg: ExactOrRounded): ExactOrRounded {
    const value = toNumber(x);
    const degree = toNumber(degreeArg);
    if (degree === 0) throw new Error('root() degree cannot be 0.');
    if (value < 0 && Math.abs(degree % 2) !== 1) throw new Error('Even root of a negative number is not real.');
    if (value === 0 && degree < 0) throw new Error('Division by zero.');
    if (value < 0 && typeof degreeArg === 'number') warnOnce(ROUNDED_WHOLE_WARNING);
    if (typeof x !== 'number' && typeof degreeArg !== 'number' && degreeArg.denominator === 1n && degree > 0) {
      const exact = exactRoot(value < 0 ? negateFraction(x) : x, degreeArg.numerator);
      if (exact) return value < 0 ? negateFraction(exact) : exact;
    }
    let size = degree === 3 ? Math.cbrt(Math.abs(value)) : Math.pow(Math.abs(value), 1 / degree);
    // A degree below 1 is a large power, which would magnify the rounding of x
    if (Math.abs(degree) < 1) {
      const exponent = typeof degreeArg === 'number' ? 1 / degree : divideFractions(wholeFraction(1n), degreeArg);
      size = toNumber(power(typeof x === 'number' ? Math.abs(x) : value < 0 ? negateFraction(x) : x, exponent));
    }
    return checkRange(value < 0 ? -size : size, value === 0);
  }

  function smallestOrLargest(sign: 1 | -1, args: ExactOrRounded[]): ExactOrRounded {
    return args.reduce((best, v) => {
      const difference = arithmetic('-', v, best);
      const order = typeof difference === 'number' ? difference : Number(difference.numerator > 0n) - Number(difference.numerator < 0n);
      return order * sign > 0 ? v : best;
    });
  }

  const fromRad = (x: number) => (angleMode === 'DEG' ? (x * 180) / Math.PI : x);

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function callFunction(name: string, exactArgs: ExactOrRounded[]): ExactOrRounded {
    const requireArgs = (count: number) => {
      if (exactArgs.length !== count) {
        throw new Error(`${name}() expects ${count} argument${count === 1 ? '' : 's'}, got ${exactArgs.length}.`);
      }
    };
    const first = exactArgs[0];
    switch (name) {
      case 'sin':
      case 'cos':
      case 'tan':
        requireArgs(1);
        {
          const result = trig(name, first);
          if (typeof first === 'number') checkRoundedArgument(name, first, toNumber(result));
          return result;
        }
      case 'asin':
      case 'acos':
      case 'atan':
        requireArgs(1);
        requireAngleMode(name);
        break;
      case 'sqrt': {
        requireArgs(1);
        const exact = typeof first === 'number' ? null : exactSqrt(first);
        if (exact) return exact;
        break;
      }
      case 'log':
      case 'log10':
      case 'log2': {
        requireArgs(1);
        const exact = typeof first === 'number' || first.numerator <= 0n ? null : exactLogarithm(first, name === 'log2' ? 2n : 10n);
        if (exact) return exact;
        break;
      }
      case 'cbrt':
        requireArgs(1);
        return root(first, wholeFraction(3n));
      case 'root':
        requireArgs(2);
        return root(first, exactArgs[1]);
      case 'pow':
        requireArgs(2);
        return power(first, exactArgs[1]);
      case 'fact':
        requireArgs(1);
        return wholeFraction(factorialBigInt(toWhole(first, 'Factorial')));
      case 'ncr':
        requireArgs(2);
        return wholeFraction(nCr(toWhole(first, 'nCr'), toWhole(exactArgs[1], 'nCr')));
      case 'npr':
        requireArgs(2);
        return wholeFraction(nPr(toWhole(first, 'nPr'), toWhole(exactArgs[1], 'nPr')));
      case 'min':
      case 'max':
        if (exactArgs.length === 0) throw new Error(`${name}() requires at least 1 argument.`);
        return smallestOrLargest(name === 'max' ? 1 : -1, exactArgs);
      case 'abs':
        requireArgs(1);
        if (typeof first !== 'number') return first.numerator < 0n ? negateFraction(first) : first;
        break;
      case 'sign':
        requireArgs(1);
        if (typeof first !== 'number') return wholeFraction(BigInt(Number(first.numerator > 0n) - Number(first.numerator < 0n)));
        break;
      case 'floor':
        requireArgs(1);
        if (typeof first !== 'number') return wholeFraction(floorFraction(first));
        break;
      case 'ceil':
        requireArgs(1);
        if (typeof first !== 'number') return wholeFraction(-floorFraction(negateFraction(first)));
        break;
      case 'round':
        requireArgs(1);
        // Halves are rounded away from zero
        if (typeof first !== 'number') {
          const half = { numerator: 1n, denominator: 2n };
          if (first.numerator >= 0n) return wholeFraction(floorFraction(addFractions(first, half)));
          return wholeFraction(-floorFraction(subtractFractions(half, first)));
        }
        break;
    }
    const sensitive = exactArgs.length === 1 && typeof first !== 'number' ? sensitiveFunction(name, first) : null;
    const result = checkRange(sensitive ?? callRealFunction(name, exactArgs.map(toNumber), requireArgs), true);
    if (typeof first === 'number') {
      checkRoundedArgument(name, first, result);
      // Away from a step the result is the true whole number
      if (['floor', 'ceil', 'round'].includes(name) && warnings.length === 0 && Number.isSafeInteger(result)) {
        return wholeFraction(BigInt(result));
      }
    }
    return result;
  }

  function callRealFunction(name: string, args: number[], requireArgs: (count: number) => void): number {
    switch (name) {
      case 'asin':
        requireArgs(1);
        if (args[0] < -1 || args[0] > 1) throw new Error('asin() domain is [-1, 1].');
        return fromRad(Math.asin(args[0]));
      case 'acos':
        requireArgs(1);
        if (args[0] < -1 || args[0] > 1) throw new Error('acos() domain is [-1, 1].');
        return fromRad(Math.acos(args[0]));
      case 'atan':
        requireArgs(1);
        return fromRad(Math.atan(args[0]));
      case 'sinh':
        requireArgs(1);
        return Math.sinh(args[0]);
      case 'cosh':
        requireArgs(1);
        return Math.cosh(args[0]);
      case 'tanh':
        requireArgs(1);
        return Math.tanh(args[0]);
      case 'asinh':
        requireArgs(1);
        return Math.asinh(args[0]);
      case 'acosh':
        requireArgs(1);
        if (args[0] < 1) throw new Error('acosh() requires x >= 1.');
        return Math.acosh(args[0]);
      case 'atanh':
        requireArgs(1);
        if (args[0] <= -1 || args[0] >= 1) throw new Error('atanh() requires -1 < x < 1.');
        return Math.atanh(args[0]);
      case 'sqrt':
        requireArgs(1);
        if (args[0] < 0) throw new Error('sqrt() requires a non-negative input.');
        return Math.sqrt(args[0]);
      case 'abs':
        requireArgs(1);
        return Math.abs(args[0]);
      case 'ln':
        requireArgs(1);
        if (args[0] <= 0) throw new Error('ln() requires x > 0.');
        return Math.log(args[0]);
      case 'log':
      case 'log10':
        requireArgs(1);
        if (args[0] <= 0) throw new Error(`${name}() requires x > 0.`);
        return Math.log10(args[0]);
      case 'log2':
        requireArgs(1);
        if (args[0] <= 0) throw new Error('log2() requires x > 0.');
        return Math.log2(args[0]);
      case 'exp':
        requireArgs(1);
        return checkRange(Math.exp(args[0]), false);
      case 'floor':
        requireArgs(1);
        return Math.floor(args[0]);
      case 'ceil':
        requireArgs(1);
        return Math.ceil(args[0]);
      case 'round':
        requireArgs(1);
        return Math.sign(args[0]) * Math.round(Math.abs(args[0]));
      case 'sign':
        requireArgs(1);
        return Math.sign(args[0]);
      default:
        throw new Error(`Unknown function "${name}".`);
    }
  }

  function parseExpression(): ExactOrRounded {
    depth++;
    if (depth > MAX_DEPTH) throw new Error('Expression nesting is too deep.');
    try {
      let left = parseTerm();
      while (true) {
        const t = peek();
        if (t?.type === 'op' && (t.op === '+' || t.op === '-')) {
          consume();
          const right = parseTerm();
          left = sum(t.op, left, right);
        } else {
          break;
        }
      }
      return left;
    } finally {
      depth--;
    }
  }

  function parseTerm(): ExactOrRounded {
    let left = parseUnary();
    while (true) {
      const t = peek();
      if (t?.type === 'op' && (t.op === '*' || t.op === '/' || t.op === '%')) {
        consume();
        const right = parseUnary();
        left = t.op === '%' ? remainder(left, right) : arithmetic(t.op, left, right);
      } else {
        break;
      }
    }
    return left;
  }

  function parseUnary(): ExactOrRounded {
    const t = peek();
    if (t?.type === 'op' && (t.op === '+' || t.op === '-')) {
      consume();
      const val = parseUnary();
      if (t.op === '+') return val;
      return typeof val === 'number' ? -val : negateFraction(val);
    }
    return parsePower();
  }

  function parsePower(): ExactOrRounded {
    const base = parsePostfix();
    const t = peek();
    if (t?.type === 'op' && t.op === '^') {
      consume();
      const exp = parseUnary();
      return power(base, exp);
    }
    return base;
  }

  function parsePostfix(): ExactOrRounded {
    let val = parsePrimary();
    while (true) {
      const t = peek();
      if (t?.type === 'op' && t.op === '!') {
        consume();
        const next = peek();
        if (next?.type === 'op' && next.op === '!') {
          throw new Error('"!!" is ambiguous: write (n!)! for the factorial of a factorial.');
        }
        val = wholeFraction(factorialBigInt(toWhole(val, 'Factorial')));
      } else {
        break;
      }
    }
    return val;
  }

  function parsePrimary(): ExactOrRounded {
    const t = peek();
    if (!t) throw new Error('Unexpected end of expression.');

    if (t.type === 'num') {
      consume();
      return decimalToFraction(t.raw);
    }

    if (t.type === 'ident') {
      consume();
      const next = peek();
      if (next?.type === 'lparen') {
        consume();
        const args: ExactOrRounded[] = [];
        let grouped = '';
        let possibleDecimal = '';
        let hasSpacedComma = false;
        if (peek()?.type !== 'rparen') {
          args.push(parseExpression());
          for (let comma = peek(); comma?.type === 'comma'; comma = peek()) {
            const before = tokens[pos - 1];
            consume();
            const after = peek();
            if (before.type === 'num' && after?.type === 'num') {
              if (after.thousandsGroup) grouped = `${before.raw},${after.raw}`;
              else if (!comma.spaced && couldBeOneNumber(before.raw, after.raw)) possibleDecimal = `${before.raw},${after.raw}`;
            }
            if (comma.spaced) hasSpacedComma = true;
            args.push(parseExpression());
          }
        }
        // Only min() and max() take any number of arguments: elsewhere the extra argument is an error
        if (grouped && (t.name === 'min' || t.name === 'max')) {
          if (hasSpacedComma) {
            throw new Error(`"${grouped}" looks like a thousands separator: write the number without commas, or put a space after every comma.`);
          }
          warnings.push(`"${grouped}" was read as two arguments: a comma never groups thousands.`);
        }
        if (possibleDecimal && hasSpacedComma && (t.name === 'min' || t.name === 'max')) {
          throw new Error(`"${possibleDecimal}" could be one number or two: write decimals with a decimal point, and put a space after every comma that separates arguments.`);
        }
        if (peek()?.type !== 'rparen') {
          throw new Error(`Missing closing ")" after ${t.name}(...).`);
        }
        consume();
        return callFunction(t.name, args);
      }
      if (t.name === 'ans') {
        if (options.ans === undefined) throw new Error('"ans" has no value: write the number itself.');
        return Number.isInteger(options.ans) && !Number.isSafeInteger(options.ans) ? options.ans : numberToFraction(options.ans);
      }
      if (Object.hasOwn(EXPR_CONSTANTS, t.name)) return EXPR_CONSTANTS[t.name];
      throw new Error(`Unknown identifier "${t.name}".`);
    }

    if (t.type === 'lparen') {
      consume();
      const val = parseExpression();
      if (peek()?.type !== 'rparen') {
        throw new Error('Missing closing parenthesis ")".');
      }
      consume();
      return val;
    }

    throw new Error('Unexpected token in expression.');
  }

  const result = parseExpression();
  if (peek()?.type === 'comma') {
    throw new Error('Unexpected comma: use a dot for decimals and no thousands separator.');
  }
  if (pos < tokens.length) {
    throw new Error('Unexpected trailing expression tokens.');
  }
  const normalized = checkRange(toNumber(result), true);
  const exact = typeof result === 'number' ? null : shortExactText(result);
  if (Math.abs(normalized) > Number.MAX_SAFE_INTEGER) {
    if (exact === null) warnings.push(INEXACT_VALUE_WARNING);
    else if (!isExactInteger(normalized, result as FractionValue)) warnings.push(ROUNDED_VALUE_WARNING);
  }
  return {
    expression,
    angleMode,
    value: normalized,
    formatted: exact !== null && !exact.includes('/') ? exact : formatCleanNumber(normalized, 10),
    scientific: normalized === 0 ? '0' : normalized.toExponential(6),
    exact,
    warnings,
    tokens: tokens.map((tok) =>
      tok.type === 'num'
        ? tok.raw
        : tok.type === 'ident'
          ? tok.name
          : tok.type === 'op'
            ? tok.op
            : tok.type === 'lparen'
              ? '('
              : tok.type === 'rparen'
                ? ')'
                : ','
    )
  };
}

// ============================================================================
// 2. HEALTH & FITNESS CALCULATORS (BMI, CALORIE, PACE)
// ============================================================================

export function calculateBmi(weightKg: number, heightCm: number): BmiResult {
  if (!Number.isFinite(weightKg) || weightKg <= 0 || weightKg > 700) {
    throw new Error('Weight must be between 0.1 and 700 kg.');
  }
  if (!Number.isFinite(heightCm) || heightCm <= 30 || heightCm > 300) {
    throw new Error('Height must be between 30 and 300 cm.');
  }
  const heightMeters = heightCm / 100;
  const bmi = weightKg / (heightMeters * heightMeters);
  let category: BmiResult['category'] = 'Normal weight';
  if (bmi < 18.5) category = 'Underweight';
  else if (bmi < 25) category = 'Normal weight';
  else if (bmi < 30) category = 'Overweight';
  else if (bmi < 35) category = 'Obesity Class I';
  else if (bmi < 40) category = 'Obesity Class II';
  else category = 'Obesity Class III';

  const healthyMinKg = 18.5 * heightMeters * heightMeters;
  const healthyMaxKg = 24.9 * heightMeters * heightMeters;
  return {
    bmi,
    category,
    healthyMinKg,
    healthyMaxKg,
    healthyMinLb: healthyMinKg * 2.20462262185,
    healthyMaxLb: healthyMaxKg * 2.20462262185,
    bmiPrime: bmi / 25,
    ponderalIndex: weightKg / Math.pow(heightMeters, 3),
    heightMeters,
    weightKg
  };
}

export function calculateCalories(params: {
  sex: BiologicalSex;
  age: number;
  weightKg: number;
  heightCm: number;
  activity: ActivityLevelId;
}): CalorieResult {
  const { sex, age, weightKg, heightCm, activity } = params;
  if (!Number.isFinite(age) || age < 10 || age > 120) {
    throw new Error('Age must be between 10 and 120 years.');
  }
  if (!Number.isFinite(weightKg) || weightKg <= 0 || weightKg > 700) {
    throw new Error('Weight must be greater than 0.');
  }
  if (!Number.isFinite(heightCm) || heightCm <= 30 || heightCm > 300) {
    throw new Error('Height must be between 30 and 300 cm.');
  }
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  const bmr = sex === 'male' ? base + 5 : base - 161;
  const factor = ACTIVITY_LEVELS.find((a) => a.id === activity)?.factor ?? 1.55;
  const tdee = bmr * factor;

  const proteinCalories = tdee * 0.3;
  const carbsCalories = tdee * 0.4;
  const fatCalories = tdee * 0.3;

  return {
    bmr,
    tdee,
    mildLoss: Math.max(1200, tdee - 250),
    standardLoss: Math.max(1200, tdee - 500),
    extremeLoss: Math.max(1200, tdee - 1000),
    mildGain: tdee + 250,
    standardGain: tdee + 500,
    macrosBalanced: {
      proteinG: Math.round(proteinCalories / 4),
      carbsG: Math.round(carbsCalories / 4),
      fatG: Math.round(fatCalories / 9)
    }
  };
}

export function calculatePace(params: {
  mode: 'pace' | 'time' | 'distance';
  distanceKm?: number;
  totalSeconds?: number;
  paceSecPerKm?: number;
}): PaceResult {
  let distanceKm = params.distanceKm ?? 0;
  let totalSeconds = params.totalSeconds ?? 0;
  let paceSecPerKm = params.paceSecPerKm ?? 0;

  if (params.mode === 'pace') {
    if (!Number.isFinite(distanceKm) || distanceKm <= 0) throw new Error('Distance must be greater than 0.');
    if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) throw new Error('Duration must be greater than 0.');
    paceSecPerKm = totalSeconds / distanceKm;
  } else if (params.mode === 'time') {
    if (!Number.isFinite(distanceKm) || distanceKm <= 0) throw new Error('Distance must be greater than 0.');
    if (!Number.isFinite(paceSecPerKm) || paceSecPerKm <= 0) throw new Error('Pace must be greater than 0.');
    totalSeconds = distanceKm * paceSecPerKm;
  } else {
    if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) throw new Error('Duration must be greater than 0.');
    if (!Number.isFinite(paceSecPerKm) || paceSecPerKm <= 0) throw new Error('Pace must be greater than 0.');
    distanceKm = totalSeconds / paceSecPerKm;
  }

  const distanceMiles = distanceKm * 0.621371192237;
  const paceSecPerMile = paceSecPerKm * 1.609344;
  const speedKph = 3600 / paceSecPerKm;
  const speedMph = speedKph * 0.621371192237;

  const raceTargets = [
    { label: '1 km', distanceKm: 1 },
    { label: '1 mile', distanceKm: 1.609344 },
    { label: '5K', distanceKm: 5 },
    { label: '10K', distanceKm: 10 },
    { label: 'Half Marathon (21.1 km)', distanceKm: 21.0975 },
    { label: 'Marathon (42.2 km)', distanceKm: 42.195 }
  ];

  return {
    distanceKm,
    distanceMiles,
    totalSeconds,
    paceSecPerKm,
    paceSecPerMile,
    speedKph,
    speedMph,
    splits: raceTargets.map((r) => ({
      label: r.label,
      distanceKm: r.distanceKm,
      timeFormatted: formatDurationSeconds(r.distanceKm * paceSecPerKm)
    }))
  };
}

// ============================================================================
// 3. PERCENTAGE, RATIO, ASPECT RATIO & PROPORTION
// ============================================================================

export function calculatePercentage(
  mode: 'percentOf' | 'whatPercent' | 'percentBase',
  a: number,
  b: number
): PercentageResult {
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    throw new Error('Both inputs must be valid numbers.');
  }
  const exactA = numberToFraction(a);
  const exactB = numberToFraction(b);
  const hundred = wholeFraction(100n);
  if (mode === 'percentOf') {
    const part = divideFractions(multiplyFractions(exactA, exactB), hundred);
    const val = fractionToNumber(part);
    return {
      mode,
      primaryValue: val,
      summary: `${formatCleanNumber(a)}% of ${formatCleanNumber(b)} = ${formatCleanNumber(val)}`,
      percentOfValue: val,
      addedValue: fractionToNumber(addFractions(exactB, part)),
      subtractedValue: fractionToNumber(subtractFractions(exactB, part))
    };
  }
  if (mode === 'whatPercent') {
    if (b === 0) throw new Error('Total value cannot be 0.');
    const pct = fractionToNumber(divideFractions(multiplyFractions(exactA, hundred), exactB));
    return {
      mode,
      primaryValue: pct,
      summary: `${formatCleanNumber(a)} is ${formatCleanNumber(pct)}% of ${formatCleanNumber(b)}`,
      percentOfValue: pct,
      addedValue: fractionToNumber(addFractions(exactB, exactA)),
      subtractedValue: fractionToNumber(subtractFractions(exactB, exactA))
    };
  }
  if (mode !== 'percentBase') {
    throw new Error(`Unknown percentage mode "${mode}": use percentOf, whatPercent or percentBase.`);
  }
  if (b === 0) throw new Error('Percentage cannot be 0.');
  const exactWhole = divideFractions(multiplyFractions(exactA, hundred), exactB);
  const whole = fractionToNumber(exactWhole);
  return {
    mode,
    primaryValue: whole,
    summary: `${formatCleanNumber(a)} is ${formatCleanNumber(b)}% of ${formatCleanNumber(whole)}`,
    percentOfValue: a,
    addedValue: fractionToNumber(addFractions(exactWhole, exactA)),
    subtractedValue: fractionToNumber(subtractFractions(exactWhole, exactA))
  };
}

export function calculatePercentageChange(from: number, to: number): PercentageChangeResult {
  if (!Number.isFinite(from) || !Number.isFinite(to)) {
    throw new Error('Both values must be finite numbers.');
  }
  if (from === 0) {
    throw new Error('Initial value cannot be 0 when computing percentage change.');
  }
  const exactFrom = numberToFraction(from);
  const exactTo = numberToFraction(to);
  const size = numberToFraction(Math.abs(from));
  const change = subtractFractions(exactTo, exactFrom);
  const distance = change.numerator < 0n ? negateFraction(change) : change;
  const absoluteChange = fractionToNumber(change);
  const percentChange = fractionToNumber(divideFractions(multiplyFractions(change, wholeFraction(100n)), size));
  const symmetricDifference = fractionToNumber(
    divideFractions(multiplyFractions(distance, wholeFraction(200n)), addFractions(size, numberToFraction(Math.abs(to))))
  );
  const direction = absoluteChange > 0 ? 'increase' : absoluteChange < 0 ? 'decrease' : 'no change';
  return {
    from,
    to,
    absoluteChange,
    percentChange,
    symmetricDifference,
    multiplier: from < 0 ? null : fractionToNumber(divideFractions(exactTo, exactFrom)),
    direction,
    warnings:
      from < 0 ? ['The start value is negative: the percentage is relative to its absolute value, and no multiplier is given.'] : []
  };
}

/** Simplified whole-number ratio. Throws instead of rounding when an input has too many decimals. */
function simplifyDecimalRatio(a: number, b: number, maxDecimals: number): [number, number] {
  for (const value of [a, b]) {
    if (10n ** BigInt(maxDecimals) % numberToFraction(value).denominator !== 0n) {
      throw new Error(`${value} has more than ${maxDecimals} decimals: scale both values up, or round them yourself.`);
    }
  }
  const { numerator, denominator } = divideFractions(numberToFraction(a), numberToFraction(b));
  const parts: [number, number] = [Number(numerator), Number(denominator)];
  if (!parts.every(Number.isSafeInteger)) throw new Error('The simplified ratio is too large to show exactly (limit 2^53).');
  return parts;
}

/** a x b / c, rounded once. */
function multiplyDivide(a: number, b: number, c: number): number {
  return fractionToNumber(divideFractions(multiplyFractions(numberToFraction(a), numberToFraction(b)), numberToFraction(c)));
}

export function calculateAspectRatio(
  width: number,
  height: number,
  scaleTarget?: { targetWidth?: number | null; targetHeight?: number | null }
): AspectRatioResult {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error('Width and height must be positive numbers.');
  }
  const targetWidth = scaleTarget?.targetWidth ?? null;
  const targetHeight = scaleTarget?.targetHeight ?? null;
  if (targetWidth !== null && targetHeight !== null) {
    throw new Error('Give only one of target width and target height.');
  }
  for (const target of [targetWidth, targetHeight]) {
    if (target !== null && !(Number.isFinite(target) && target > 0)) throw new Error('The target size must be a number above 0.');
  }
  const [ratioW, ratioH] = simplifyDecimalRatio(width, height, 3);
  const simplified = `${ratioW}:${ratioH}`;
  const decimalRatio = multiplyDivide(1, width, height);

  const orientation: AspectRatioResult['orientation'] =
    width === height ? 'Square' : width > height ? 'Landscape' : 'Portrait';

  const known: Array<[number, number, string]> = [
    [16, 9, '16:9 Widescreen'],
    [16, 10, '16:10 Display'],
    [4, 3, '4:3 Classic'],
    [3, 2, '3:2 DSLR Photo'],
    [21, 9, '21:9 Ultrawide'],
    [1, 1, '1:1 Square'],
    [9, 16, '9:16 Vertical Video'],
    [4, 5, '4:5 Portrait Post']
  ];
  let commonMatch = 'Custom ratio';
  let commonMatchIsExact = false;
  for (const [w, h, label] of known) {
    if (Math.abs(decimalRatio - w / h) < 0.015) {
      commonMatch = label;
      commonMatchIsExact = BigInt(ratioW) * BigInt(h) === BigInt(ratioH) * BigInt(w);
      break;
    }
  }

  const scaledWidth = targetHeight === null ? targetWidth : multiplyDivide(targetHeight, width, height);
  const scaledHeight = targetWidth === null ? targetHeight : multiplyDivide(targetWidth, height, width);

  return {
    width,
    height,
    ratioW,
    ratioH,
    simplified,
    decimalRatio,
    orientation,
    commonMatch,
    commonMatchIsExact,
    scaledWidth,
    scaledHeight
  };
}

export function calculateRatio(a: number, b: number, totalToSplit?: number | null): RatioResult {
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) {
    throw new Error('Both ratio parts must be positive numbers.');
  }
  const total = totalToSplit ?? null;
  if (total !== null && !(Number.isFinite(total) && total > 0)) throw new Error('The total to split must be a number above 0.');
  const [simplifiedA, simplifiedB] = simplifyDecimalRatio(a, b, 4);
  const exactSum = addFractions(numberToFraction(a), numberToFraction(b));
  const share = (amount: number, part: number) =>
    fractionToNumber(divideFractions(multiplyFractions(numberToFraction(amount), numberToFraction(part)), exactSum));

  return {
    a,
    b,
    simplifiedA,
    simplifiedB,
    simplifiedLabel: `${simplifiedA} : ${simplifiedB}`,
    decimalValue: multiplyDivide(1, a, b),
    percentA: share(100, a),
    percentB: share(100, b),
    equivalents: [2, 3, 4, 5, 10].map((factor) => ({
      factor,
      a: simplifiedA * factor,
      b: simplifiedB * factor
    })),
    shareA: total === null ? null : share(total, a),
    shareB: total === null ? null : share(total, b)
  };
}

export function solveProportion(
  target: 'A' | 'B' | 'C' | 'D',
  values: { a: number; b: number; c: number; d: number }
): ProportionResult {
  let { a, b, c, d } = values;
  let solvedValue = 0;
  let steps = '';
  if (!['A', 'B', 'C', 'D'].includes(target)) throw new Error('The unknown must be A, B, C or D.');
  if (target !== 'B' && b === 0) throw new Error('B is a denominator and cannot be 0.');
  if (target !== 'D' && d === 0) throw new Error('D is a denominator and cannot be 0.');

  if (target === 'A') {
    if (!Number.isFinite(b) || !Number.isFinite(c) || !Number.isFinite(d) || d === 0) {
      throw new Error('B, C, and non-zero D are required to solve for A.');
    }
    solvedValue = multiplyDivide(b, c, d);
    a = solvedValue;
    steps = `A = (B × C) / D = (${formatCleanNumber(b)} × ${formatCleanNumber(c)}) / ${formatCleanNumber(d)} = ${formatCleanNumber(a)}`;
  } else if (target === 'B') {
    if (!Number.isFinite(a) || !Number.isFinite(c) || !Number.isFinite(d) || c === 0) {
      throw new Error('A, D, and non-zero C are required to solve for B.');
    }
    solvedValue = multiplyDivide(a, d, c);
    b = solvedValue;
    steps = `B = (A × D) / C = (${formatCleanNumber(a)} × ${formatCleanNumber(d)}) / ${formatCleanNumber(c)} = ${formatCleanNumber(b)}`;
  } else if (target === 'C') {
    if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(d) || b === 0) {
      throw new Error('A, D, and non-zero B are required to solve for C.');
    }
    solvedValue = multiplyDivide(a, d, b);
    c = solvedValue;
    steps = `C = (A × D) / B = (${formatCleanNumber(a)} × ${formatCleanNumber(d)}) / ${formatCleanNumber(b)} = ${formatCleanNumber(c)}`;
  } else {
    if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c) || a === 0) {
      throw new Error('B, C, and non-zero A are required to solve for D.');
    }
    solvedValue = multiplyDivide(b, c, a);
    d = solvedValue;
    steps = `D = (B × C) / A = (${formatCleanNumber(b)} × ${formatCleanNumber(c)}) / ${formatCleanNumber(a)} = ${formatCleanNumber(d)}`;
  }

  if (b === 0 || d === 0) throw new Error(`No solution: ${target} would be 0, and a denominator cannot be 0.`);
  return { target, a, b, c, d, solvedValue, steps };
}

// ============================================================================
// 4. NUMBER THEORY & ALGEBRA
// ============================================================================

export function calculateExponent(base: number, exponent: number): ExponentResult {
  if (!Number.isFinite(base) || !Number.isFinite(exponent)) {
    throw new Error('Base and exponent must be finite numbers.');
  }
  if (base < 0 && Number.isInteger(exponent) && !Number.isSafeInteger(exponent)) {
    throw new Error('A negative base needs an exponent up to 2^53, otherwise the sign is unknown.');
  }
  const power = raiseToPower(numberToFraction(base), numberToFraction(exponent));
  const value = toNumber(power);
  const baseIsExact = !Number.isInteger(base) || Number.isSafeInteger(base);
  const exact = typeof power === 'number' || !baseIsExact ? null : shortExactText(power);
  const exactDecimal = exact?.includes('/') ? null : exact;
  const warnings: string[] = [];
  if (Math.abs(value) > Number.MAX_SAFE_INTEGER) {
    if (exactDecimal === null) warnings.push(INEXACT_VALUE_WARNING);
    else if (!isExactInteger(value, power as FractionValue)) warnings.push(ROUNDED_VALUE_WARNING);
  }

  let reciprocal = value !== 0 && Number.isFinite(1 / value) ? 1 / value : null;
  if (reciprocal !== null && typeof power !== 'number') reciprocal = fractionToNumber(divideFractions(wholeFraction(1n), power));

  const table: Array<{ exp: number; value: string }> = [];
  for (let p = 0; p <= 8; p++) {
    const pv = Math.pow(base, p);
    table.push({ exp: p, value: Number.isFinite(pv) ? formatCleanNumber(pv, 8) : 'Overflow' });
  }

  return {
    base,
    exponent,
    value,
    formatted: exactDecimal ?? formatCleanNumber(value, 10),
    scientific: value === 0 ? '0' : value.toExponential(6),
    reciprocal,
    naturalExp: base > 0 ? formatCleanNumber(exponent * logarithm(numberToFraction(base)), 6) : 'N/A',
    table,
    exact,
    warnings
  };
}

export function calculateFactorial(n: number): FactorialResult {
  if (!Number.isInteger(n) || n < 0 || n > 1000) {
    throw new Error('Enter an integer from 0 to 1000.');
  }
  let exactVal = 1n;
  for (let i = 2n; i <= BigInt(n); i++) {
    exactVal *= i;
  }
  const exact = exactVal.toString();

  let trailingZeros = 0;
  for (let div = 5; div <= n; div *= 5) {
    trailingZeros += Math.floor(n / div);
  }

  // Scientific notation, rounded to 7 digits
  let scientific = exact;
  if (exact.length > 1) {
    const dropped = 10n ** BigInt(Math.max(0, exact.length - 7));
    const rounded = (((exactVal + dropped / 2n) / dropped) * dropped).toString();
    const lead = rounded[0];
    const frac = rounded.slice(1, 7).replace(/0+$/, '');
    const exp = rounded.length - 1;
    scientific = `${lead}${frac ? `.${frac}` : ''} × 10^${exp}`;
  }

  let doubleFact = 1n;
  for (let i = n; i > 0; i -= 2) {
    doubleFact *= BigInt(i);
  }

  return {
    n,
    exact,
    digitCount: exact.length,
    trailingZeros,
    scientific,
    doubleFactorial: doubleFact.toString()
  };
}

export function parseFractionString(raw: string): FractionValue {
  const s = raw.trim();
  if (!s) throw new Error('Enter a fraction (e.g. 3/4, 1 1/2, or 0.75).');

  // Mixed number: "-1 2/3"
  const mixedMatch = s.match(/^([+-]?\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixedMatch) {
    const whole = BigInt(mixedMatch[1]);
    const num = BigInt(mixedMatch[2]);
    const den = BigInt(mixedMatch[3]);
    if (den === 0n) throw new Error('Denominator cannot be 0.');
    if (num >= den || /^0\d/.test(mixedMatch[2])) {
      throw new Error(
        `"${s}" is ambiguous: write ${mixedMatch[1]}${mixedMatch[2]}/${mixedMatch[3]} without spaces, or a mixed number such as 1 1/2, with a numerator below the denominator.`
      );
    }
    const sign = whole < 0n || mixedMatch[1].startsWith('-') ? -1n : 1n;
    const absWhole = whole < 0n ? -whole : whole;
    return simplifyFraction({ numerator: sign * (absWhole * den + num), denominator: den });
  }

  // Simple fraction: "a/b"
  const fracMatch = s.match(/^([+-]?\d+)\s*\/\s*([+-]?\d+)$/);
  if (fracMatch) {
    const num = BigInt(fracMatch[1]);
    const den = BigInt(fracMatch[2]);
    if (den === 0n) throw new Error('Denominator cannot be 0.');
    return simplifyFraction({ numerator: num, denominator: den });
  }

  // Integer or decimal string
  const decMatch = s.match(/^([+-]?)(\d+)(?:\.(\d+))?$/);
  if (decMatch) {
    const sign = decMatch[1] === '-' ? -1n : 1n;
    const intPart = decMatch[2];
    const fracPart = decMatch[3] ?? '';
    const den = 10n ** BigInt(fracPart.length);
    const num = BigInt(intPart + fracPart) * sign;
    return simplifyFraction({ numerator: num, denominator: den });
  }

  throw new Error(`Invalid fraction format "${s}". Use a/b, w a/b, or decimal.`);
}

export function simplifyFraction(frac: FractionValue): FractionValue {
  if (frac.denominator === 0n) throw new Error('Denominator cannot be 0.');
  let num = frac.numerator;
  let den = frac.denominator;
  if (den < 0n) {
    num = -num;
    den = -den;
  }
  const g = gcdBigInt(num, den);
  return { numerator: num / g, denominator: den / g };
}

export function formatMixedFraction(frac: FractionValue): string {
  const s = simplifyFraction(frac);
  if (s.denominator === 1n) return s.numerator.toString();
  const absNum = s.numerator < 0n ? -s.numerator : s.numerator;
  if (absNum < s.denominator) return `${s.numerator}/${s.denominator}`;
  const whole = s.numerator / s.denominator;
  const rem = absNum % s.denominator;
  return rem === 0n ? whole.toString() : `${whole} ${rem}/${s.denominator}`;
}

export function calculateFractions(
  leftInput: string,
  rightInput: string,
  op: '+' | '-' | '*' | '/'
): FractionCalcResult {
  if (!['+', '-', '*', '/'].includes(op)) throw new Error(`Unknown operator "${op}": use +, -, * or /.`);
  const left = parseFractionString(leftInput);
  const right = parseFractionString(rightInput);
  const warnings: string[] = [];
  for (const input of [leftInput, rightInput]) {
    const match = /^([+-]?[1-9]\d{0,2})\s+(\d{3})\s*\/\s*(\d+)$/.exec(input.trim());
    if (match) {
      const [, whole, num, den] = match;
      warnings.push(`"${input.trim()}" was read as a mixed number, ${whole} and ${num}/${den}: for ${whole}${num}/${den}, write it without spaces.`);
    }
  }
  let raw: FractionValue;
  let steps = '';

  if (op === '+' || op === '-') {
    const commonDen = lcmBigInt(left.denominator, right.denominator);
    const leftScaled = left.numerator * (commonDen / left.denominator);
    const rightScaled = right.numerator * (commonDen / right.denominator);
    const num = op === '+' ? leftScaled + rightScaled : leftScaled - rightScaled;
    raw = { numerator: num, denominator: commonDen };
    steps = `Common denominator ${commonDen}: (${leftScaled} ${op} ${rightScaled}) / ${commonDen} = ${num}/${commonDen}`;
  } else if (op === '*') {
    raw = {
      numerator: left.numerator * right.numerator,
      denominator: left.denominator * right.denominator
    };
    steps = `Multiply numerators & denominators: (${left.numerator} × ${right.numerator}) / (${left.denominator} × ${right.denominator}) = ${raw.numerator}/${raw.denominator}`;
  } else {
    if (right.numerator === 0n) throw new Error('Cannot divide by a zero fraction.');
    raw = {
      numerator: left.numerator * right.denominator,
      denominator: left.denominator * right.numerator
    };
    steps = `Multiply by reciprocal: (${left.numerator}/${left.denominator}) × (${right.denominator}/${right.numerator}) = ${raw.numerator}/${raw.denominator}`;
  }

  const result = simplifyFraction(raw);
  const improper = result.denominator === 1n ? result.numerator.toString() : `${result.numerator}/${result.denominator}`;
  const mixed = formatMixedFraction(result);
  const exactDecimal = fractionToDecimalString(result);
  const decimal = exactDecimal ?? formatCleanNumber(fractionToNumber(result), 10);
  const hundredfold = multiplyFractions(result, wholeFraction(100n));
  const percent = `${exactDecimal === null ? formatCleanNumber(fractionToNumber(hundredfold), 6) : fractionToDecimalString(hundredfold)}%`;

  return { op, left, right, result, improper, mixed, decimal, percent, steps, warnings };
}

/** Whether "left,right" can be one number with a decimal comma, such as 12,5 or 1.234,56, or with a thousands comma, such as 1,234.5 */
function couldBeOneNumber(left: string, right: string): boolean {
  return /^[+-]?(\d+(\.\d{3})*,\d+|\d{1,3},\d{3}\.\d*)([eE][+-]?\d+)?$/.test(`${left},${right}`);
}

/**
 * Splits at spaces, commas and semicolons. Throws when a comma or a space could also be part of a number.
 * allowsDecimals: one number such as "12,5" would be a valid list too, so a list with commas only can be ambiguous.
 */
function splitNumberList(raw: string, allowsDecimals: boolean): string[] {
  const text = raw.trim();
  // Any other white space counts too: one number per line, as pasted from a spreadsheet
  const hasMoreThanSpaces = /[,;]|[^\S ]/.test(text);
  const hasMoreThanCommas = /[;\s]/.test(text);
  for (const [start, separator, digits] of text.matchAll(/(?<![\w.]|[eE][+-])[1-9]\d{0,2}([, \u00a0\u2009\u202f])(?=(\d{3})(?!\d))/g)) {
    // A no-break or thin space always counts as grouping
    const isMixed = separator === ' ' ? hasMoreThanSpaces : separator === ',' ? hasMoreThanCommas : true;
    if (digits.startsWith('0') || isMixed) {
      throw new Error(`"${start}${digits}" could be one number or two: write numbers without thousands separators, and separate them all in the same way.`);
    }
  }
  const pieces = text.split(/[\s;]+/).filter((piece) => /[^,]/.test(piece));
  for (const piece of pieces) {
    const parts = piece.split(',');
    const hasOneComma = parts.filter(Boolean).length === 2;
    for (let i = 1; i < parts.length; i++) {
      const [left, right] = [parts[i - 1], parts[i]];
      if (!/\d$/.test(left) || !/^\d/.test(right)) continue;
      // In 12,05 the 0 shows a decimal comma, unless all numbers are padded: 01,02,03
      const isDecimal = hasOneComma ? couldBeOneNumber(left, right) : /^0\d/.test(right) && !/^[+-]?0\d/.test(left);
      if (pieces.length > 1 || (allowsDecimals && isDecimal)) {
        throw new Error(`"${left},${right}" could be one number or two: write decimals with a decimal point, and put a space after every comma that separates numbers.`);
      }
    }
  }
  return text.split(/[\s,;]+/).filter(Boolean);
}

export function parseBigIntList(raw: string): bigint[] {
  const tokens = splitNumberList(raw, false);
  if (tokens.length === 0) throw new Error('Enter at least two integers.');
  const values: bigint[] = [];
  for (const t of tokens) {
    if (!/^[+-]?\d+$/.test(t)) {
      throw new Error(`"${t}" is not a valid integer.`);
    }
    values.push(BigInt(t));
  }
  return values;
}

export function calculateGcdLcm(rawInput: string): GcdLcmResult {
  const values = parseBigIntList(rawInput);
  if (values.length < 2) throw new Error('Enter at least two integers separated by spaces or commas.');
  if (values.length > 100) throw new Error('Enter at most 100 integers.');
  if (values.some((v) => bitLength(v) > 3322)) throw new Error('Each integer can have at most 1000 digits.');

  let g = values[0] < 0n ? -values[0] : values[0];
  let l = values[0] < 0n ? -values[0] : values[0];
  for (let i = 1; i < values.length; i++) {
    g = gcdBigInt(g, values[i]);
    l = lcmBigInt(l, values[i]);
  }

  // Euclidean steps for first pair
  const euclideanSteps: string[] = [];
  let x = values[0] < 0n ? -values[0] : values[0];
  let y = values[1] < 0n ? -values[1] : values[1];
  if (x < y) [x, y] = [y, x];
  while (y !== 0n && euclideanSteps.length < 25) {
    const q = x / y;
    const r = x % y;
    euclideanSteps.push(`${x} = ${q} × ${y} + ${r}`);
    x = y;
    y = r;
  }

  const factorizations = values.slice(0, 12).map((val) => {
    const abs = val < 0n ? -val : val;
    if (abs < 2n) return { value: val.toString(), factors: abs.toString() };
    if (abs > 10n ** 15n) return { value: val.toString(), factors: 'Large integer (>10^15)' };
    const terms = factorizeBigInt(abs);
    return {
      value: val.toString(),
      factors: terms.map((t) => (t.power > 1 ? `${t.prime}^${t.power}` : `${t.prime}`)).join(' × ')
    };
  });

  return {
    values,
    gcd: g,
    lcm: l,
    areCoprime: g === 1n,
    euclideanSteps,
    euclideanStepsTruncated: y !== 0n,
    factorizations
  };
}

export function calculateLogarithm(value: number, base: number): LogarithmResult {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error('Argument x must be greater than 0.');
  }
  if (!Number.isFinite(base) || base <= 0 || base === 1) {
    throw new Error('Base b must be greater than 0 and not equal to 1.');
  }
  const exactValue = numberToFraction(value);
  const lnValue = logarithm(exactValue);
  const log10Value = logarithm(exactValue, Math.log10);
  const log2Value = logarithm(exactValue, Math.log2);
  const lnBase = logarithm(numberToFraction(base));
  let result = base === 10 ? log10Value : base === 2 ? log2Value : lnValue / lnBase;
  // ln(125) / ln(5) is 3.0000000000000004: take the whole number when it gives the value back
  const nearest = Math.round(result);
  if (nearest !== result && Math.abs(nearest - result) < 1e-9 * Math.max(1, Math.abs(result))) {
    const power = exactPower(numberToFraction(base), BigInt(nearest));
    if (power?.numerator === exactValue.numerator && power.denominator === exactValue.denominator) result = nearest;
  }
  const antilog = Math.abs(base - 1) < 0.1 ? Math.exp(result * lnBase) : Math.pow(base, result);

  return {
    value,
    base,
    result,
    antilog,
    lnValue,
    log10Value,
    log2Value,
    changeOfBaseText: `log_${formatCleanNumber(base)}(${formatCleanNumber(value)}) = ln(${formatCleanNumber(value)}) / ln(${formatCleanNumber(base)}) = ${formatCleanNumber(result, 8)}`
  };
}

function extendedGcdBigInt(a: bigint, b: bigint): { g: bigint; x: bigint; y: bigint } {
  let oldR = a;
  let r = b;
  let oldS = 1n;
  let s = 0n;
  let oldT = 0n;
  let t = 1n;
  while (r !== 0n) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
    [oldT, t] = [t, oldT - q * t];
  }
  return { g: oldR, x: oldS, y: oldT };
}

export function calculateModulo(dividendRaw: string, divisorRaw: string): ModuloResult {
  const aStr = dividendRaw.trim();
  const bStr = divisorRaw.trim();
  if (!aStr || !bStr) throw new Error('Enter both dividend and divisor.');

  const plainDecimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
  if (!plainDecimal.test(aStr) || !plainDecimal.test(bStr)) {
    throw new Error('Dividend and divisor must be plain decimal numbers such as -7 or 0.25.');
  }
  const isBigInt = /^[+-]?\d+$/.test(aStr) && /^[+-]?\d+$/.test(bStr);
  const dividend = decimalToFraction(aStr);
  const divisor = decimalToFraction(bStr);
  if (divisor.numerator === 0n) throw new Error('Divisor cannot be 0.');

  // Both as whole multiples of 1 / scale
  const scale = lcmBigInt(dividend.denominator, divisor.denominator);
  const a = dividend.numerator * (scale / dividend.denominator);
  const b = divisor.numerator * (scale / divisor.denominator);
  const absB = b < 0n ? -b : b;
  const rTrunc = a % b;
  const rFloor = rTrunc !== 0n && rTrunc < 0n !== b < 0n ? rTrunc + b : rTrunc;
  const eucMod = rTrunc < 0n ? rTrunc + absB : rTrunc;
  const unscale = (n: bigint) => fractionToDecimalString({ numerator: n, denominator: scale })!;

  let modularInverse: string | null = null;
  if (isBigInt && absB > 1n) {
    const { g, x } = extendedGcdBigInt(eucMod, absB);
    if (g === 1n) {
      modularInverse = (((x % absB) + absB) % absB).toString();
    }
  }

  return {
    dividend: unscale(a),
    divisor: unscale(b),
    isBigInt,
    quotientTrunc: (a / b).toString(),
    remainderTrunc: unscale(rTrunc),
    quotientFloor: ((a - rFloor) / b).toString(),
    remainderFloor: unscale(rFloor),
    euclideanMod: unscale(eucMod),
    divisible: rTrunc === 0n,
    modularInverse
  };
}

function modPowBigInt(base: bigint, exp: bigint, mod: bigint): bigint {
  let result = 1n;
  let b = base % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % mod;
    e >>= 1n;
    b = (b * b) % mod;
  }
  return result;
}

export function isPrimeBigInt(n: bigint): boolean {
  if (n < 2n) return false;
  const bases = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n];
  for (const p of bases) {
    if (n === p) return true;
    if (n % p === 0n) return false;
  }
  if (n < 1849n) return true; // 43^2 = 1849

  // Miller-Rabin: these 13 bases are proven up to 3,317,044,064,679,887,385,961,981 (25 digits); a probable test beyond
  let d = n - 1n;
  let s = 0n;
  while ((d & 1n) === 0n) {
    d >>= 1n;
    s++;
  }
  for (const a of bases) {
    let x = modPowBigInt(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    let composite = true;
    for (let r = 1n; r < s; r++) {
      x = (x * x) % n;
      if (x === n - 1n) {
        composite = false;
        break;
      }
    }
    if (composite) return false;
  }
  return true;
}

// Enough for two 12-digit primes, the hardest case up to 24 digits
const MAX_RHO_STEPS = 2 ** 24;
// Larger numbers may be out of reach: give up after a few seconds
const MAX_RHO_STEPS_LARGE = 2 ** 21;

/** Pollard rho in Brent's form: a proper factor of an odd composite number. */
function findFactor(n: bigint): bigint {
  const maxSteps = n < 10n ** 24n ? MAX_RHO_STEPS : MAX_RHO_STEPS_LARGE;
  let steps = 0;
  for (let c = 1n; ; c++) {
    let y = 2n;
    let x = y;
    let batchStart = y;
    let product = 1n;
    let g = 1n;
    for (let length = 1; g === 1n; length *= 2) {
      x = y;
      for (let i = 0; i < length; i++) y = (y * y + c) % n;
      for (let done = 0; done < length && g === 1n; done += 128) {
        batchStart = y;
        for (let i = Math.min(128, length - done); i > 0; i--) {
          y = (y * y + c) % n;
          product = (product * (x > y ? x - y : y - x)) % n;
        }
        g = gcdBigInt(product, n);
      }
      steps += 2 * length;
      if (g === 1n && steps > maxSteps) {
        throw new Error(`Could not factor ${n}: its prime factors are too large.`);
      }
    }
    if (g === n) {
      // The batch met every factor at once: repeat it one step at a time
      do {
        batchStart = (batchStart * batchStart + c) % n;
        g = gcdBigInt(x > batchStart ? x - batchStart : batchStart - x, n);
      } while (g === 1n);
    }
    if (g !== n) return g;
  }
}

/** Complete prime factorisation in ascending order; throws when the factors are too large to find. */
export function factorizeBigInt(n: bigint): PrimeFactorTerm[] {
  if (n < 2n) return [];
  const powers = new Map<bigint, number>();
  const addPrime = (p: bigint) => powers.set(p, (powers.get(p) ?? 0) + 1);

  let rest = n;
  for (let p = 2n; p < 1000n && p * p <= rest; p += p === 2n ? 1n : 2n) {
    while (rest % p === 0n) {
      addPrime(p);
      rest /= p;
    }
  }
  const pending = rest > 1n ? [rest] : [];
  while (pending.length > 0) {
    const part = pending.pop()!;
    if (isPrimeBigInt(part)) {
      addPrime(part);
    } else {
      const factor = findFactor(part);
      pending.push(factor, part / factor);
    }
  }
  return [...powers].map(([prime, power]) => ({ prime, power })).sort((a, b) => (a.prime < b.prime ? -1 : 1));
}

export function checkPrimeNumber(raw: string): PrimeCheckResult {
  const s = raw.trim();
  if (!/^[+-]?\d+$/.test(s)) {
    throw new Error('Enter a valid integer.');
  }
  if (s.replace(/^[+-]/, '').length > 24) {
    throw new Error('Enter an integer up to 24 digits long.');
  }
  const value = BigInt(s);

  if (value <= 0n) {
    return {
      value,
      isPrime: false,
      classification: 'Zero / Negative',
      factors: [],
      factorizationText: 'Prime factorization applies to integers >= 2.',
      previousPrime: null,
      nextPrime: '2',
      divisorCount: null,
      divisorsSample: []
    };
  }
  if (value === 1n) {
    return {
      value,
      isPrime: false,
      classification: 'Unit (neither prime nor composite)',
      factors: [],
      factorizationText: '1 has no prime factors.',
      previousPrime: null,
      nextPrime: '2',
      divisorCount: 1,
      divisorsSample: ['1']
    };
  }

  const prime = isPrimeBigInt(value);
  const factors = prime ? [{ prime: value, power: 1 }] : factorizeBigInt(value);
  const factorizationText = factors
    .map((f) => (f.power > 1 ? `${f.prime}^${f.power}` : `${f.prime}`))
    .join(' × ');

  let prev: string | null = null;
  if (value > 2n) {
    let candidate = value - 1n;
    while (candidate >= 2n && !isPrimeBigInt(candidate)) candidate--;
    if (candidate >= 2n) prev = candidate.toString();
  }

  let nextCand = value + 1n;
  while (!isPrimeBigInt(nextCand)) nextCand++;

  // Compute divisor count and sample divisors when small enough
  let divisorCount: number | null = 1;
  for (const f of factors) {
    divisorCount *= f.power + 1;
  }

  let divisorsSample: string[] = [];
  if (divisorCount <= 128 && value <= 10_000_000n) {
    let divs: bigint[] = [1n];
    for (const f of factors) {
      const nextDivs: bigint[] = [];
      let pPow = 1n;
      for (let e = 0; e <= f.power; e++) {
        for (const d of divs) nextDivs.push(d * pPow);
        pPow *= f.prime;
      }
      divs = nextDivs;
    }
    divs.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    divisorsSample = divs.map((d) => d.toString());
  }

  return {
    value,
    isPrime: prime,
    classification: prime ? 'Prime' : 'Composite',
    factors,
    factorizationText,
    previousPrime: prev,
    nextPrime: nextCand.toString(),
    divisorCount,
    divisorsSample
  };
}

/** Solves ax^2 + bx + c = 0. The discriminant is exact for the coefficients as written. */
export function solveQuadratic(a: number, b: number, c: number): QuadraticResult {
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c)) {
    throw new Error('Coefficients a, b, and c must be finite numbers.');
  }

  if (a === 0) {
    if (b === 0) {
      throw new Error(c === 0 ? 'Infinite solutions (0 = 0).' : 'No solution (contradiction).');
    }
    const root = fractionToNumber(divideFractions(negateFraction(numberToFraction(c)), numberToFraction(b)));
    const fmt = formatCleanNumber(root, 8);
    return {
      a,
      b,
      c,
      isLinear: true,
      discriminant: 0,
      nature: 'Linear equation (a = 0)',
      root1Text: `x = ${fmt}`,
      root2Text: 'N/A (linear)',
      realRoots: [root],
      complexParts: null,
      vertex: null,
      yIntercept: c,
      warnings: []
    };
  }

  const exactB = numberToFraction(b);
  const fourA = multiplyFractions(wholeFraction(4n), numberToFraction(a));
  const twoA = multiplyFractions(wholeFraction(2n), numberToFraction(a));
  const exactDiscriminant = subtractFractions(
    multiplyFractions(exactB, exactB),
    multiplyFractions(fourA, numberToFraction(c))
  );
  const inRange = (value: FractionValue): number | null => {
    try {
      return fractionToNumber(value);
    } catch {
      return null;
    }
  };
  const exactVertexX = divideFractions(negateFraction(exactB), twoA);
  const vx = inRange(exactVertexX);
  const vy = inRange(divideFractions(negateFraction(exactDiscriminant), fourA));
  const discriminant = inRange(exactDiscriminant);
  const common = {
    a,
    b,
    c,
    isLinear: false,
    discriminant,
    vertex: vx === null || vy === null ? null : { x: vx, y: vy },
    yIntercept: c,
    warnings:
      discriminant === null || vx === null || vy === null
        ? ['The discriminant or the vertex is outside the range of a number (5e-324 to 1.8e308) and is left out; the roots are right.']
        : []
  };

  if (exactDiscriminant.numerator === 0n) {
    const r = fractionToNumber(exactVertexX);
    const fmt = formatCleanNumber(r, 8);
    return { ...common, nature: 'One repeated real root', root1Text: fmt, root2Text: fmt, realRoots: [r], complexParts: null };
  }

  if (exactDiscriminant.numerator > 0n) {
    const rootOfD = exactSqrt(exactDiscriminant) ?? closeSqrt(exactDiscriminant);
    // Add numbers of the same sign only; the other root follows from r1 * r2 = c / a
    const sum = negateFraction(b < 0 ? subtractFractions(exactB, rootOfD) : addFractions(exactB, rootOfD));
    const large = fractionToNumber(divideFractions(sum, twoA));
    const small = fractionToNumber(divideFractions(multiplyFractions(wholeFraction(2n), numberToFraction(c)), sum));
    const [r1, r2] = b < 0 ? [large, small] : [small, large];
    return {
      ...common,
      nature: 'Two distinct real roots',
      root1Text: formatCleanNumber(r1, 8),
      root2Text: formatCleanNumber(r2, 8),
      realRoots: [r1, r2],
      complexParts: null
    };
  }

  const real = fractionToNumber(exactVertexX);
  const imag = Math.abs(fractionToNumber(divideFractions(closeSqrt(negateFraction(exactDiscriminant)), twoA)));
  const realStr = formatCleanNumber(real, 6);
  const imagStr = formatCleanNumber(imag, 6);

  return {
    ...common,
    nature: 'Two complex conjugate roots',
    root1Text: real === 0 ? `${imagStr}i` : `${realStr} + ${imagStr}i`,
    root2Text: real === 0 ? `-${imagStr}i` : `${realStr} - ${imagStr}i`,
    realRoots: [],
    complexParts: { real, imag }
  };
}

// ============================================================================
// 5. STATISTICS: AVERAGE & WEIGHTED AVERAGE
// ============================================================================

export function parseNumberList(raw: string): number[] {
  const tokens = splitNumberList(raw, true);
  if (tokens.length === 0) throw new Error('Enter at least one number.');
  const nums: number[] = [];
  for (const t of tokens) {
    const n = Number(t);
    if (!Number.isFinite(n)) throw new Error(`"${t}" is not a valid number.`);
    nums.push(n);
  }
  return nums;
}

export function calculateAverageStats(rawInput: string): AverageStatsResult {
  const nums = parseNumberList(rawInput);
  const sorted = [...nums].sort((a, b) => a - b);
  const count = nums.length;
  const sum = nums.reduce((acc, v) => acc + v, 0);
  const mean = sum / count;

  const mid = Math.floor(count / 2);
  const median = count % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];

  const freq = new Map<number, number>();
  let maxFreq = 0;
  for (const n of nums) {
    const next = (freq.get(n) ?? 0) + 1;
    freq.set(n, next);
    if (next > maxFreq) maxFreq = next;
  }
  const modes =
    maxFreq > 1
      ? Array.from(freq.entries())
          .filter(([, f]) => f === maxFreq)
          .map(([val]) => val)
          .sort((a, b) => a - b)
      : [];

  const min = sorted[0];
  const max = sorted[count - 1];
  const range = max - min;

  const geometricMean = nums.every((n) => n > 0)
    ? Math.exp(nums.reduce((acc, n) => acc + Math.log(n), 0) / count)
    : null;

  const harmonicMean = nums.every((n) => n > 0)
    ? count / nums.reduce((acc, n) => acc + 1 / n, 0)
    : null;

  const sqDiffSum = nums.reduce((acc, n) => acc + Math.pow(n - mean, 2), 0);
  const popVariance = sqDiffSum / count;
  checkRange(sum, true);
  checkRange(sqDiffSum, true);
  const sampleVariance = count > 1 ? sqDiffSum / (count - 1) : null;

  return {
    count,
    sum,
    mean,
    median,
    modes,
    min,
    max,
    range,
    geometricMean,
    harmonicMean,
    popStdDev: Math.sqrt(popVariance),
    sampleStdDev: sampleVariance === null ? null : Math.sqrt(sampleVariance),
    popVariance,
    sampleVariance,
    sorted
  };
}

export function calculateWeightedAverage(rows: WeightedAverageRow[]): WeightedAverageResult {
  if (rows.length === 0) throw new Error('Add at least one value and weight row.');
  let exactWeight = wholeFraction(0n);
  let exactWeightedSum = wholeFraction(0n);
  let exactSum = wholeFraction(0n);

  for (const row of rows) {
    if (!Number.isFinite(row.value) || !Number.isFinite(row.weight)) {
      throw new Error('All values and weights must be valid numbers.');
    }
    if (row.weight < 0) {
      throw new Error('Weights cannot be negative.');
    }
    const value = numberToFraction(row.value);
    const weight = numberToFraction(row.weight);
    exactWeight = addFractions(exactWeight, weight);
    exactWeightedSum = addFractions(exactWeightedSum, multiplyFractions(value, weight));
    exactSum = addFractions(exactSum, value);
  }

  const totalWeight = fractionToNumber(exactWeight);
  if (totalWeight <= 0) {
    throw new Error('Total weight must be greater than 0.');
  }

  const weightedSum = fractionToNumber(exactWeightedSum);
  const weightedMean = fractionToNumber(divideFractions(exactWeightedSum, exactWeight));
  const unweightedMean = fractionToNumber(divideFractions(exactSum, wholeFraction(BigInt(rows.length))));

  return {
    weightedMean,
    unweightedMean,
    totalWeight,
    weightedSum,
    rowCount: rows.length,
    contributions: rows.map((r) => ({
      label: r.label,
      value: r.value,
      weight: r.weight,
      weightPct: (r.weight / totalWeight) * 100,
      contribution: (r.value * r.weight) / totalWeight
    }))
  };
}

// ============================================================================
// 6. NUMBER TO WORDS & ROMAN NUMERALS
// ============================================================================

const ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALE_WORDS = [
  '', 'thousand', 'million', 'billion', 'trillion', 'quadrillion',
  'quintillion', 'sextillion', 'septillion', 'octillion', 'nonillion', 'decillion'
];

const ORDINAL_MAP: Record<string, string> = {
  zero: 'zeroth',
  one: 'first',
  two: 'second',
  three: 'third',
  four: 'fourth',
  five: 'fifth',
  six: 'sixth',
  seven: 'seventh',
  eight: 'eighth',
  nine: 'ninth',
  ten: 'tenth',
  eleven: 'eleventh',
  twelve: 'twelfth',
  twenty: 'twentieth',
  thirty: 'thirtieth',
  forty: 'fortieth',
  fifty: 'fiftieth',
  sixty: 'sixtieth',
  seventy: 'seventieth',
  eighty: 'eightieth',
  ninety: 'ninetieth'
};

function threeDigitsToWords(n: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const rem = n % 100;
  if (hundreds > 0) {
    parts.push(`${ONES[hundreds]} hundred`);
  }
  if (rem > 0) {
    if (rem < 20) {
      parts.push(ONES[rem]);
    } else {
      const ten = Math.floor(rem / 10);
      const unit = rem % 10;
      parts.push(unit > 0 ? `${TENS[ten]}-${ONES[unit]}` : TENS[ten]);
    }
  }
  return parts.join(' ');
}

function integerDigitsToWords(digits: string): string {
  const clean = digits.replace(/^0+/, '') || '0';
  if (clean === '0') return 'zero';

  const groups: string[] = [];
  for (let end = clean.length; end > 0; end -= 3) {
    const start = Math.max(0, end - 3);
    groups.push(clean.slice(start, end));
  }
  if (groups.length > SCALE_WORDS.length) {
    throw new Error(`Number exceeds supported scale (${SCALE_WORDS[SCALE_WORDS.length - 1]}).`);
  }

  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const num = Number(groups[i]);
    if (num === 0) continue;
    const chunk = threeDigitsToWords(num);
    const scale = SCALE_WORDS[i];
    parts.push(scale ? `${chunk} ${scale}` : chunk);
  }
  return parts.join(' ');
}

function toOrdinalWords(cardinal: string): string {
  const tokens = cardinal.split(' ');
  const last = tokens[tokens.length - 1];
  if (last.includes('-')) {
    const [prefix, unit] = last.split('-');
    tokens[tokens.length - 1] = `${prefix}-${ORDINAL_MAP[unit] ?? `${unit}th`}`;
    return tokens.join(' ');
  }
  if (ORDINAL_MAP[last]) {
    tokens[tokens.length - 1] = ORDINAL_MAP[last];
    return tokens.join(' ');
  }
  if (last.endsWith('y')) {
    tokens[tokens.length - 1] = `${last.slice(0, -1)}ieth`;
    return tokens.join(' ');
  }
  tokens[tokens.length - 1] = `${last}th`;
  return tokens.join(' ');
}

export function convertNumberToWords(rawInput: string): NumberToWordsResult {
  const input = rawInput.trim();
  if (input.includes(',') && !/^[+-]?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(input)) {
    throw new Error(`"${input}": a comma can only group thousands, such as 1,234,567. Write decimals with a decimal point.`);
  }
  const trimmed = input.replace(/,/g, '');
  if (!trimmed) throw new Error('Enter a number to convert to words.');
  const match = trimmed.match(/^([+-]?)(\d+)(?:\.(\d+))?$/);
  if (!match) {
    throw new Error('Enter a valid integer or decimal number (e.g. 1234 or -42.5).');
  }

  const isNegative = match[1] === '-';
  const intDigits = match[2];
  const decDigits = match[3] ?? '';

  const intWords = integerDigitsToWords(intDigits);
  const signPrefix = isNegative && (intWords !== 'zero' || decDigits.replace(/0/g, '') !== '') ? 'negative ' : '';

  let cardinal = `${signPrefix}${intWords}`;
  if (decDigits.length > 0) {
    const decWords = decDigits
      .split('')
      .map((d) => ONES[Number(d)])
      .join(' ');
    cardinal += ` point ${decWords}`;
  }

  const ordinal = decDigits.length === 0 && !isNegative ? toOrdinalWords(intWords) : null;
  const titleCase = cardinal.replace(/\b\w/g, (c) => c.toUpperCase());

  return {
    input: trimmed,
    cardinal,
    titleCase,
    ordinal,
    digitCount: intDigits.length + decDigits.length
  };
}

const STANDARD_ROMAN_PAIRS: ReadonlyArray<[number, string]> = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I']
];

const ROMAN_DIGIT_VALUES: Record<string, number> = {
  I: 1,
  V: 5,
  X: 10,
  L: 50,
  C: 100,
  D: 500,
  M: 1000
};

function encodeStandardRoman(n: number): string {
  let rem = n;
  let out = '';
  for (const [val, sym] of STANDARD_ROMAN_PAIRS) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

export function arabicToRoman(num: number): RomanNumeralResult {
  if (!Number.isInteger(num) || num < 1 || num > 3_999_999) {
    throw new Error('Enter an integer from 1 to 3,999,999 (standard 1–3,999; extended 4,000–3,999,999).');
  }

  let roman = '';
  let romanAscii = '';
  let extendedUsed = false;

  if (num <= 3999) {
    roman = encodeStandardRoman(num);
    romanAscii = roman;
  } else {
    extendedUsed = true;
    const thousands = Math.floor(num / 1000);
    const remainder = num % 1000;
    const high = encodeStandardRoman(thousands);
    const low = remainder > 0 ? encodeStandardRoman(remainder) : '';
    romanAscii = `(${high})${low}`;
    roman = high.split('').map((c) => `${c}\u0304`).join('') + low;
  }

  const breakdown = extractRomanBreakdown(romanAscii);

  return {
    direction: 'toRoman',
    arabic: num,
    roman,
    romanAscii,
    extendedUsed,
    isCanonicalInput: true,
    canonicalRoman: roman,
    breakdown
  };
}

function parseRomanSegment(seg: string): number {
  if (!seg) return 0;
  let total = 0;
  for (let i = 0; i < seg.length; i++) {
    const curr = ROMAN_DIGIT_VALUES[seg[i]];
    if (!curr) throw new Error(`Invalid Roman numeral symbol "${seg[i]}".`);
    const next = i + 1 < seg.length ? ROMAN_DIGIT_VALUES[seg[i + 1]] : 0;
    if (next > curr) {
      total -= curr;
    } else {
      total += curr;
    }
  }
  return total;
}

function extractRomanBreakdown(asciiRoman: string): Array<{ symbol: string; value: number }> {
  const result: Array<{ symbol: string; value: number }> = [];
  let idx = 0;
  while (idx < asciiRoman.length) {
    if (asciiRoman[idx] === '(') {
      const closeIdx = asciiRoman.indexOf(')', idx);
      const inner = asciiRoman.slice(idx + 1, closeIdx);
      const val = parseRomanSegment(inner) * 1000;
      result.push({ symbol: `(${inner})`, value: val });
      idx = closeIdx + 1;
      continue;
    }
    const two = asciiRoman.slice(idx, idx + 2);
    if (two in { CM: 1, CD: 1, XC: 1, XL: 1, IX: 1, IV: 1 }) {
      const val = ROMAN_DIGIT_VALUES[two[1]] - ROMAN_DIGIT_VALUES[two[0]];
      result.push({ symbol: two, value: val });
      idx += 2;
    } else {
      const one = asciiRoman[idx];
      result.push({ symbol: one, value: ROMAN_DIGIT_VALUES[one] ?? 0 });
      idx += 1;
    }
  }
  return result;
}

export function romanToArabic(rawInput: string, options: { strict?: boolean } = {}): RomanNumeralResult {
  const strict = options.strict ?? true;
  const trimmed = rawInput.trim().toUpperCase();
  if (!trimmed) throw new Error('Enter a Roman numeral (e.g. XIV, MCMXCIV, or (V)M).');

  // Normalize combining overline (\u0304) runs into parenthesized thousands groups
  let normalized = '';
  let overlineBuf = '';
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (i + 1 < trimmed.length && trimmed[i + 1] === '\u0304') {
      overlineBuf += ch;
      i++;
    } else {
      if (overlineBuf) {
        normalized += `(${overlineBuf})`;
        overlineBuf = '';
      }
      normalized += ch;
    }
  }
  if (overlineBuf) normalized += `(${overlineBuf})`;

  let total = 0;
  let extendedUsed = false;
  const parenMatch = normalized.match(/^\(([IVXLCDM]+)\)([IVXLCDM]*)$/);

  if (parenMatch) {
    extendedUsed = true;
    const high = parseRomanSegment(parenMatch[1]);
    const low = parseRomanSegment(parenMatch[2]);
    total = high * 1000 + low;
  } else if (/^[IVXLCDM]+$/.test(normalized)) {
    total = parseRomanSegment(normalized);
  } else {
    throw new Error('Invalid Roman numeral syntax. Use I, V, X, L, C, D, M or (X) for thousands.');
  }

  if (total < 1 || total > 3_999_999) {
    throw new Error('Roman numeral value must be between 1 and 3,999,999.');
  }

  const canonical = arabicToRoman(total);
  const isCanonicalInput =
    normalized === canonical.romanAscii || normalized === canonical.roman;

  if (strict && !isCanonicalInput) {
    throw new Error(
      `Non-canonical Roman numeral "${rawInput.trim()}". Canonical form for ${total} is "${canonical.romanAscii}".`
    );
  }

  return {
    direction: 'toArabic',
    arabic: total,
    roman: canonical.roman,
    romanAscii: canonical.romanAscii,
    extendedUsed,
    isCanonicalInput,
    canonicalRoman: canonical.roman,
    breakdown: canonical.breakdown
  };
}
