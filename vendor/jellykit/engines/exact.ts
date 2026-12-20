/** Exact fractions of whole numbers, shared by the math and the unit engines. */

export interface FractionValue {
  numerator: bigint;
  denominator: bigint;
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

export function bitLength(n: bigint): number {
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

export function checkRange(value: number, isZero: boolean): number {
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

/** Exact sizes of the imperial units, as decimal text in grams, millilitres and metres. */
export const MEASURES = {
  ounce: '28.349523125',
  pound: '453.59237',
  fluidOunce: '29.5735295625',
  gallonUs: '3785.411784',
  gallonImperial: '4546.09',
  foot: '0.3048',
  mile: '1609.344'
} as const;

/** The decimal text times a power of ten, read at once so that no rounding noise comes in. */
export const scaleDecimal = (text: string, exponent: number): number => Number(`${text}e${exponent}`);
