import {
  decimalToFraction,
  fractionToDecimalString,
  fractionToNumber,
  numberToFraction,
  simplifyFraction,
  type FractionValue
} from './math-calculators';

export type UnitFamilyId =
  | 'length'
  | 'weight'
  | 'temperature'
  | 'area'
  | 'volume'
  | 'speed'
  | 'bytes';

export type BytesStandard = 'si' | 'iec' | 'all';

export interface UnitDefinition {
  id: string;
  symbol: string;
  label: string;
  family: UnitFamilyId;
  /** Factor relative to the family's base unit (1 unit = factor * baseUnit). Omitted for affine temperature units. */
  toBaseFactor?: number;
  /** Exact factor as [numerator, denominator] where toBaseFactor is a rounded quotient. */
  toBaseRatio?: readonly [number, number];
  standard?: 'si' | 'iec' | 'imperial' | 'metric' | 'scientific';
}

export interface UnitConversionRow {
  unit: UnitDefinition;
  value: number;
  formatted: string;
}

export interface UnitFamilySpec {
  id: UnitFamilyId;
  label: string;
  baseUnitId: string;
  defaultFrom: string;
  defaultTo: string;
  defaultInput: string;
  presets: readonly number[];
  units: readonly UnitDefinition[];
}

export const UNIT_FAMILIES: Record<UnitFamilyId, UnitFamilySpec> = {
  length: {
    id: 'length',
    label: 'Length',
    baseUnitId: 'm',
    defaultFrom: 'm',
    defaultTo: 'ft',
    defaultInput: '100',
    presets: [1, 10, 100, 1000, 42.195],
    units: [
      { id: 'nm', symbol: 'nm', label: 'Nanometer', family: 'length', toBaseFactor: 1e-9, standard: 'metric' },
      { id: 'um', symbol: 'µm', label: 'Micrometer', family: 'length', toBaseFactor: 1e-6, standard: 'metric' },
      { id: 'mm', symbol: 'mm', label: 'Millimeter', family: 'length', toBaseFactor: 0.001, standard: 'metric' },
      { id: 'cm', symbol: 'cm', label: 'Centimeter', family: 'length', toBaseFactor: 0.01, standard: 'metric' },
      { id: 'm', symbol: 'm', label: 'Meter', family: 'length', toBaseFactor: 1, standard: 'metric' },
      { id: 'km', symbol: 'km', label: 'Kilometer', family: 'length', toBaseFactor: 1000, standard: 'metric' },
      { id: 'in', symbol: 'in', label: 'Inch', family: 'length', toBaseFactor: 0.0254, standard: 'imperial' },
      { id: 'ft', symbol: 'ft', label: 'Foot', family: 'length', toBaseFactor: 0.3048, standard: 'imperial' },
      { id: 'yd', symbol: 'yd', label: 'Yard', family: 'length', toBaseFactor: 0.9144, standard: 'imperial' },
      { id: 'mi', symbol: 'mi', label: 'Mile', family: 'length', toBaseFactor: 1609.344, standard: 'imperial' },
      { id: 'nmi', symbol: 'nmi', label: 'Nautical Mile', family: 'length', toBaseFactor: 1852, standard: 'scientific' },
      { id: 'ly', symbol: 'ly', label: 'Light-Year', family: 'length', toBaseFactor: 9.4607304725808e15, standard: 'scientific' }
    ]
  },
  weight: {
    id: 'weight',
    label: 'Weight & Mass',
    baseUnitId: 'kg',
    defaultFrom: 'kg',
    defaultTo: 'lb',
    defaultInput: '70',
    presets: [1, 5, 50, 100, 1000],
    units: [
      { id: 'mcg', symbol: 'µg', label: 'Microgram', family: 'weight', toBaseFactor: 1e-9, standard: 'metric' },
      { id: 'mg', symbol: 'mg', label: 'Milligram', family: 'weight', toBaseFactor: 1e-6, standard: 'metric' },
      { id: 'g', symbol: 'g', label: 'Gram', family: 'weight', toBaseFactor: 0.001, standard: 'metric' },
      { id: 'kg', symbol: 'kg', label: 'Kilogram', family: 'weight', toBaseFactor: 1, standard: 'metric' },
      { id: 't', symbol: 't', label: 'Metric Tonne', family: 'weight', toBaseFactor: 1000, standard: 'metric' },
      { id: 'ct', symbol: 'ct', label: 'Carat', family: 'weight', toBaseFactor: 0.0002, standard: 'metric' },
      { id: 'oz', symbol: 'oz', label: 'Ounce', family: 'weight', toBaseFactor: 0.028349523125, standard: 'imperial' },
      { id: 'lb', symbol: 'lb', label: 'Pound', family: 'weight', toBaseFactor: 0.45359237, standard: 'imperial' },
      { id: 'st', symbol: 'st', label: 'Stone', family: 'weight', toBaseFactor: 6.35029318, standard: 'imperial' },
      { id: 'ton_us', symbol: 'ton (US)', label: 'US Short Ton', family: 'weight', toBaseFactor: 907.18474, standard: 'imperial' },
      { id: 'ton_uk', symbol: 'ton (UK)', label: 'UK Long Ton', family: 'weight', toBaseFactor: 1016.0469088, standard: 'imperial' }
    ]
  },
  temperature: {
    id: 'temperature',
    label: 'Temperature',
    baseUnitId: 'C',
    defaultFrom: 'C',
    defaultTo: 'F',
    defaultInput: '25',
    presets: [-40, 0, 20, 37, 100],
    units: [
      { id: 'C', symbol: '°C', label: 'Celsius', family: 'temperature', standard: 'metric' },
      { id: 'F', symbol: '°F', label: 'Fahrenheit', family: 'temperature', standard: 'imperial' },
      { id: 'K', symbol: 'K', label: 'Kelvin', family: 'temperature', standard: 'scientific' },
      { id: 'R', symbol: '°R', label: 'Rankine', family: 'temperature', standard: 'scientific' },
      { id: 'Re', symbol: '°Ré', label: 'Réaumur', family: 'temperature', standard: 'scientific' }
    ]
  },
  area: {
    id: 'area',
    label: 'Area',
    baseUnitId: 'm2',
    defaultFrom: 'm2',
    defaultTo: 'ft2',
    defaultInput: '100',
    presets: [1, 10, 100, 1000, 4046.8564],
    units: [
      { id: 'mm2', symbol: 'mm²', label: 'Square Millimeter', family: 'area', toBaseFactor: 1e-6, standard: 'metric' },
      { id: 'cm2', symbol: 'cm²', label: 'Square Centimeter', family: 'area', toBaseFactor: 1e-4, standard: 'metric' },
      { id: 'm2', symbol: 'm²', label: 'Square Meter', family: 'area', toBaseFactor: 1, standard: 'metric' },
      { id: 'ha', symbol: 'ha', label: 'Hectare', family: 'area', toBaseFactor: 10000, standard: 'metric' },
      { id: 'km2', symbol: 'km²', label: 'Square Kilometer', family: 'area', toBaseFactor: 1e6, standard: 'metric' },
      { id: 'in2', symbol: 'in²', label: 'Square Inch', family: 'area', toBaseFactor: 0.00064516, standard: 'imperial' },
      { id: 'ft2', symbol: 'ft²', label: 'Square Foot', family: 'area', toBaseFactor: 0.09290304, standard: 'imperial' },
      { id: 'yd2', symbol: 'yd²', label: 'Square Yard', family: 'area', toBaseFactor: 0.83612736, standard: 'imperial' },
      { id: 'ac', symbol: 'ac', label: 'Acre', family: 'area', toBaseFactor: 4046.8564224, standard: 'imperial' },
      { id: 'mi2', symbol: 'mi²', label: 'Square Mile', family: 'area', toBaseFactor: 2589988.110336, standard: 'imperial' }
    ]
  },
  volume: {
    id: 'volume',
    label: 'Volume',
    baseUnitId: 'l',
    defaultFrom: 'l',
    defaultTo: 'gal',
    defaultInput: '10',
    presets: [1, 3.78541, 10, 100, 1000],
    units: [
      { id: 'ml', symbol: 'mL', label: 'Milliliter', family: 'volume', toBaseFactor: 0.001, standard: 'metric' },
      { id: 'cl', symbol: 'cL', label: 'Centiliter', family: 'volume', toBaseFactor: 0.01, standard: 'metric' },
      { id: 'l', symbol: 'L', label: 'Liter', family: 'volume', toBaseFactor: 1, standard: 'metric' },
      { id: 'm3', symbol: 'm³', label: 'Cubic Meter', family: 'volume', toBaseFactor: 1000, standard: 'metric' },
      { id: 'tsp', symbol: 'tsp', label: 'US Teaspoon', family: 'volume', toBaseFactor: 0.00492892159375, standard: 'imperial' },
      { id: 'tbsp', symbol: 'tbsp', label: 'US Tablespoon', family: 'volume', toBaseFactor: 0.01478676478125, standard: 'imperial' },
      { id: 'fl_oz', symbol: 'fl oz', label: 'US Fluid Ounce', family: 'volume', toBaseFactor: 0.0295735295625, standard: 'imperial' },
      { id: 'cup', symbol: 'cup', label: 'US Cup', family: 'volume', toBaseFactor: 0.2365882365, standard: 'imperial' },
      { id: 'pt', symbol: 'pt', label: 'US Pint', family: 'volume', toBaseFactor: 0.473176473, standard: 'imperial' },
      { id: 'qt', symbol: 'qt', label: 'US Quart', family: 'volume', toBaseFactor: 0.946352946, standard: 'imperial' },
      { id: 'gal', symbol: 'gal', label: 'US Gallon', family: 'volume', toBaseFactor: 3.785411784, standard: 'imperial' },
      { id: 'imp_gal', symbol: 'imp gal', label: 'Imperial Gallon', family: 'volume', toBaseFactor: 4.54609, standard: 'imperial' },
      { id: 'in3', symbol: 'in³', label: 'Cubic Inch', family: 'volume', toBaseFactor: 0.016387064, standard: 'imperial' },
      { id: 'ft3', symbol: 'ft³', label: 'Cubic Foot', family: 'volume', toBaseFactor: 28.316846592, standard: 'imperial' }
    ]
  },
  speed: {
    id: 'speed',
    label: 'Speed',
    baseUnitId: 'mps',
    defaultFrom: 'kph',
    defaultTo: 'mph',
    defaultInput: '100',
    presets: [1, 10, 60, 100, 343],
    units: [
      { id: 'mps', symbol: 'm/s', label: 'Meters per Second', family: 'speed', toBaseFactor: 1, standard: 'metric' },
      { id: 'kph', symbol: 'km/h', label: 'Kilometers per Hour', family: 'speed', toBaseFactor: 1 / 3.6, toBaseRatio: [5, 18], standard: 'metric' },
      { id: 'mph', symbol: 'mph', label: 'Miles per Hour', family: 'speed', toBaseFactor: 0.44704, standard: 'imperial' },
      { id: 'fps', symbol: 'ft/s', label: 'Feet per Second', family: 'speed', toBaseFactor: 0.3048, standard: 'imperial' },
      { id: 'knot', symbol: 'kn', label: 'Knot', family: 'speed', toBaseFactor: 1852 / 3600, toBaseRatio: [463, 900], standard: 'scientific' },
      { id: 'mach', symbol: 'Ma', label: 'Mach (Sea Level)', family: 'speed', toBaseFactor: 343, standard: 'scientific' },
      { id: 'c', symbol: 'c', label: 'Speed of Light', family: 'speed', toBaseFactor: 299792458, standard: 'scientific' }
    ]
  },
  bytes: {
    id: 'bytes',
    label: 'Data & Bytes (SI / IEC)',
    baseUnitId: 'B',
    defaultFrom: 'GiB',
    defaultTo: 'GB',
    defaultInput: '1',
    presets: [1, 512, 1024, 1000000, 1048576],
    units: [
      { id: 'bit', symbol: 'b', label: 'Bit', family: 'bytes', toBaseFactor: 0.125, standard: 'si' },
      { id: 'Kbit', symbol: 'Kb', label: 'Kilobit (SI)', family: 'bytes', toBaseFactor: 125, standard: 'si' },
      { id: 'Mbit', symbol: 'Mb', label: 'Megabit (SI)', family: 'bytes', toBaseFactor: 125_000, standard: 'si' },
      { id: 'Gbit', symbol: 'Gb', label: 'Gigabit (SI)', family: 'bytes', toBaseFactor: 125_000_000, standard: 'si' },
      { id: 'Kibit', symbol: 'Kib', label: 'Kibibit (IEC)', family: 'bytes', toBaseFactor: 128, standard: 'iec' },
      { id: 'Mibit', symbol: 'Mib', label: 'Mebibit (IEC)', family: 'bytes', toBaseFactor: 131_072, standard: 'iec' },
      { id: 'Gibit', symbol: 'Gib', label: 'Gibibit (IEC)', family: 'bytes', toBaseFactor: 134_217_728, standard: 'iec' },
      { id: 'B', symbol: 'B', label: 'Byte', family: 'bytes', toBaseFactor: 1, standard: 'si' },
      { id: 'KB', symbol: 'KB', label: 'Kilobyte (10³ B)', family: 'bytes', toBaseFactor: 1000, standard: 'si' },
      { id: 'MB', symbol: 'MB', label: 'Megabyte (10⁶ B)', family: 'bytes', toBaseFactor: 1_000_000, standard: 'si' },
      { id: 'GB', symbol: 'GB', label: 'Gigabyte (10⁹ B)', family: 'bytes', toBaseFactor: 1_000_000_000, standard: 'si' },
      { id: 'TB', symbol: 'TB', label: 'Terabyte (10¹² B)', family: 'bytes', toBaseFactor: 1_000_000_000_000, standard: 'si' },
      { id: 'PB', symbol: 'PB', label: 'Petabyte (10¹⁵ B)', family: 'bytes', toBaseFactor: 1_000_000_000_000_000, standard: 'si' },
      { id: 'KiB', symbol: 'KiB', label: 'Kibibyte (2¹⁰ B)', family: 'bytes', toBaseFactor: 1024, standard: 'iec' },
      { id: 'MiB', symbol: 'MiB', label: 'Mebibyte (2²⁰ B)', family: 'bytes', toBaseFactor: 1_048_576, standard: 'iec' },
      { id: 'GiB', symbol: 'GiB', label: 'Gibibyte (2³⁰ B)', family: 'bytes', toBaseFactor: 1_073_741_824, standard: 'iec' },
      { id: 'TiB', symbol: 'TiB', label: 'Tebibyte (2⁴⁰ B)', family: 'bytes', toBaseFactor: 1_099_511_627_776, standard: 'iec' },
      { id: 'PiB', symbol: 'PiB', label: 'Pebibyte (2⁵⁰ B)', family: 'bytes', toBaseFactor: 1_125_899_906_842_624, standard: 'iec' }
    ]
  }
};

export function formatPrecisionNumber(value: number, decimals: number | 'auto' = 'auto'): string {
  if (!Number.isFinite(value)) return 'NaN';
  if (Object.is(value, -0) || value === 0) return '0';

  if (decimals !== 'auto') {
    const fixed = value.toFixed(decimals);
    return fixed;
  }

  if (Number.isSafeInteger(value)) return String(value);
  const abs = Math.abs(value);
  if (abs >= 1e15 || (abs > 0 && abs < 1e-8)) {
    return value.toExponential(6).replace(/(?:\.0+|(\.\d+?)0+)e/, '$1e');
  }

  // Round to 12 significant digits to eliminate IEEE-754 binary noise (e.g. 0.30000000000000004)
  const rounded = Number(value.toPrecision(12));
  const str = String(rounded);
  if (str.includes('e') || str.includes('E')) {
    return str;
  }
  return str;
}

export function getUnitDefinition(family: UnitFamilyId, unitId: string): UnitDefinition {
  if (!Object.hasOwn(UNIT_FAMILIES, family)) {
    throw new Error(`Unknown unit category "${family}". Use one of: ${Object.keys(UNIT_FAMILIES).join(', ')}.`);
  }
  const spec = UNIT_FAMILIES[family];
  const found = spec.units.find((u) => u.id === unitId);
  if (!found) {
    throw new Error(`Unknown unit "${unitId}" in family "${family}". Use one of: ${spec.units.map((u) => u.id).join(', ')}.`);
  }
  return found;
}

/** base = (value + offset) * numerator / denominator, with kelvin as the base for temperatures. */
interface ExactScale {
  offset: FractionValue;
  numerator: bigint;
  denominator: bigint;
}

const KELVIN_SCALES: Record<string, { offset: string; numerator: bigint; denominator: bigint }> = {
  C: { offset: '273.15', numerator: 1n, denominator: 1n },
  F: { offset: '459.67', numerator: 5n, denominator: 9n },
  K: { offset: '0', numerator: 1n, denominator: 1n },
  R: { offset: '0', numerator: 5n, denominator: 9n },
  Re: { offset: '218.52', numerator: 5n, denominator: 4n }
};

function getExactScale(family: UnitFamilyId, unitId: string): ExactScale {
  const unit = getUnitDefinition(family, unitId);
  if (family === 'temperature') {
    const scale = KELVIN_SCALES[unit.id];
    return { ...scale, offset: decimalToFraction(scale.offset) };
  }
  const factor = unit.toBaseRatio
    ? { numerator: BigInt(unit.toBaseRatio[0]), denominator: BigInt(unit.toBaseRatio[1]) }
    : numberToFraction(unit.toBaseFactor!);
  return { offset: { numerator: 0n, denominator: 1n }, ...factor };
}

function toExactBase(value: FractionValue, { offset, numerator, denominator }: ExactScale): FractionValue {
  return simplifyFraction({
    numerator: (value.numerator * offset.denominator + offset.numerator * value.denominator) * numerator,
    denominator: value.denominator * offset.denominator * denominator
  });
}

/**
 * Converts with exact fractions and rounds once. Pass the value as a string to keep digits a number cannot hold.
 * "exact" has every digit, or is null when the decimal form does not end.
 */
export function convertUnitExact(
  value: number | string,
  family: UnitFamilyId,
  fromUnitId: string,
  toUnitId: string
): { value: number; exact: string | null } {
  const from = getExactScale(family, fromUnitId);
  const to = getExactScale(family, toUnitId);
  const base = toExactBase(typeof value === 'string' ? decimalToFraction(value) : numberToFraction(value), from);
  if (family === 'temperature' && base.numerator < 0n) {
    throw new Error(`${value} ${getUnitDefinition(family, fromUnitId).symbol} is below absolute zero (0 K = -273.15 °C = -459.67 °F).`);
  }
  // Inverse of toExactBase: base * denominator / numerator - offset
  const result = simplifyFraction({
    numerator: base.numerator * to.denominator * to.offset.denominator - to.offset.numerator * base.denominator * to.numerator,
    denominator: base.denominator * to.numerator * to.offset.denominator
  });
  return { value: fractionToNumber(result), exact: fractionToDecimalString(result) };
}

export function convertUnitValue(
  value: number,
  family: UnitFamilyId,
  fromUnitId: string,
  toUnitId: string
): number {
  return convertUnitExact(value, family, fromUnitId, toUnitId).value;
}

export function convertToAllUnits(
  value: number,
  family: UnitFamilyId,
  fromUnitId: string,
  decimals: number | 'auto' = 'auto'
): UnitConversionRow[] {
  const spec = UNIT_FAMILIES[family];
  return spec.units.map((unit) => {
    const converted = convertUnitValue(value, family, fromUnitId, unit.id);
    return {
      unit,
      value: converted,
      formatted: formatPrecisionNumber(converted, decimals)
    };
  });
}

export function describeUnitFormula(family: UnitFamilyId, fromUnitId: string, toUnitId: string): string {
  const fromUnit = getUnitDefinition(family, fromUnitId);
  const toUnit = getUnitDefinition(family, toUnitId);
  if (fromUnitId === toUnitId) {
    return `1 ${fromUnit.symbol} = 1 ${toUnit.symbol}`;
  }
  if (family === 'temperature') {
    if (fromUnitId === 'C' && toUnitId === 'F') return '°F = (°C × 9/5) + 32';
    if (fromUnitId === 'F' && toUnitId === 'C') return '°C = (°F − 32) × 5/9';
    if (fromUnitId === 'C' && toUnitId === 'K') return 'K = °C + 273.15';
    if (fromUnitId === 'K' && toUnitId === 'C') return '°C = K − 273.15';
    const sample = convertUnitValue(0, 'temperature', fromUnitId, toUnitId);
    return `0 ${fromUnit.symbol} = ${formatPrecisionNumber(sample)} ${toUnit.symbol}`;
  }
  const ratio = convertUnitValue(1, family, fromUnitId, toUnitId);
  return `1 ${fromUnit.symbol} = ${formatPrecisionNumber(ratio)} ${toUnit.symbol}`;
}

export function isBelowAbsoluteZero(value: number, unitId: string): boolean {
  if (!Number.isFinite(value)) return false;
  return toExactBase(numberToFraction(value), getExactScale('temperature', unitId)).numerator < 0n;
}

// ============================================================================
// Number Base Converter (Arbitrary Base 2..36 with BigInt + Fractional Support)
// ============================================================================

const BASE_DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export interface BaseConversionResult {
  normalizedInput: string;
  targetValue: string;
  isNegative: boolean;
  hasFraction: boolean;
  bitLength: number | null;
  byteLength: number | null;
  commonBases: Array<{
    base: number;
    label: string;
    value: string;
    truncated: boolean;
  }>;
  /** True when targetValue leaves out fraction digits. */
  truncated: boolean;
}

function stripBasePrefix(raw: string, fromBase: number): { negative: boolean; body: string } {
  let s = raw.trim().replace(/_/g, '');
  if (!s) {
    throw new Error('Enter a number to convert.');
  }
  if (/\s/.test(s)) {
    throw new Error('The number contains spaces: write its digits together.');
  }
  let negative = false;
  if (s.startsWith('-')) {
    negative = true;
    s = s.slice(1);
  } else if (s.startsWith('+')) {
    s = s.slice(1);
  }
  const lower = s.toLowerCase();
  if (fromBase === 16 && lower.startsWith('0x')) {
    s = s.slice(2);
  } else if (fromBase === 2 && lower.startsWith('0b')) {
    s = s.slice(2);
  } else if (fromBase === 8 && lower.startsWith('0o')) {
    s = s.slice(2);
  }
  if (!s) {
    throw new Error('Enter digits after sign/prefix.');
  }
  return { negative, body: s };
}

function digitValue(ch: string): number {
  return /^[0-9A-Za-z]$/.test(ch) ? BASE_DIGITS.indexOf(ch.toUpperCase()) : -1;
}

function parseBigIntInBase(digits: string, base: number): bigint {
  const b = BigInt(base);
  let acc = 0n;
  for (let i = 0; i < digits.length; i++) {
    const val = digitValue(digits[i]);
    if (val < 0 || val >= base) {
      throw new Error(`Invalid digit "${digits[i]}" for base ${base}. Allowed: 0–${BASE_DIGITS[base - 1]}.`);
    }
    acc = acc * b + BigInt(val);
  }
  return acc;
}

function formatBigIntInBase(value: bigint, base: number, uppercase: boolean): string {
  if (value === 0n) return '0';
  const b = BigInt(base);
  let n = value < 0n ? -value : value;
  const chars: string[] = [];
  while (n > 0n) {
    const rem = Number(n % b);
    chars.push(BASE_DIGITS[rem]);
    n = n / b;
  }
  const out = chars.reverse().join('');
  return uppercase ? out : out.toLowerCase();
}

const MAX_FRACTION_DIGITS = 1000;
const DEFAULT_CUT_DIGITS = 16;

/**
 * Digits of a fraction below 1. Without a precision, a fraction that ends is given in full and
 * any other is cut 16 digits after its leading zeros.
 */
function formatFractionInBase(
  frac: FractionValue,
  base: number,
  precision: number | undefined,
  uppercase: boolean
): { digits: string; truncated: boolean } {
  const b = BigInt(base);
  let rem = frac.numerator;
  let out = '';
  while (rem > 0n && out.length < (precision ?? MAX_FRACTION_DIGITS)) {
    rem *= b;
    out += BASE_DIGITS[Number(rem / frac.denominator)];
    rem %= frac.denominator;
  }
  const truncated = rem > 0n;
  if (truncated && precision === undefined) {
    const leadingZeros = out.length - out.replace(/^0+/, '').length;
    out = out.slice(0, leadingZeros + DEFAULT_CUT_DIGITS);
  }
  return { digits: uppercase ? out : out.toLowerCase(), truncated };
}

export function groupDigits(str: string, base: number): string {
  const [intPart, fracPart] = str.split('.');
  const isNeg = intPart.startsWith('-');
  const digits = isNeg ? intPart.slice(1) : intPart;
  const groupSize = base === 2 ? 4 : base === 16 ? 4 : base === 10 ? 3 : 4;
  const sep = base === 10 ? ',' : ' ';
  const grouped = digits.replace(new RegExp(`\\B(?=(.{${groupSize}})+(?!.))`, 'g'), sep);
  const signed = isNeg ? `-${grouped}` : grouped;
  return fracPart !== undefined ? `${signed}.${fracPart}` : signed;
}

export function convertNumberBase(
  input: string,
  fromBase: number,
  toBase: number,
  options: { uppercase?: boolean; fractionPrecision?: number; group?: boolean } = {}
): BaseConversionResult {
  if (!Number.isInteger(fromBase) || fromBase < 2 || fromBase > 36) {
    throw new Error('Source base must be an integer between 2 and 36.');
  }
  if (!Number.isInteger(toBase) || toBase < 2 || toBase > 36) {
    throw new Error('Target base must be an integer between 2 and 36.');
  }

  const uppercase = options.uppercase ?? true;
  const group = options.group ?? false;

  const { negative, body } = stripBasePrefix(input, fromBase);
  const parts = body.split('.');
  if (parts.length > 2) {
    throw new Error('Input contains multiple radix points.');
  }

  const intStr = parts[0] || '0';
  const fracStr = parts[1] ?? '';
  if (parts.length === 2 && !parts[0] && !parts[1]) {
    throw new Error('Enter at least one digit.');
  }

  const intBig = parseBigIntInBase(intStr, fromBase);
  const fracVal = simplifyFraction({
    numerator: parseBigIntInBase(fracStr, fromBase),
    denominator: BigInt(fromBase) ** BigInt(fracStr.length)
  });
  const hasFraction = fracVal.numerator > 0n;
  const isZero = intBig === 0n && !hasFraction;
  const isNegative = negative && !isZero;

  const renderForBase = (base: number): { value: string; truncated: boolean } => {
    const intFormatted = formatBigIntInBase(intBig, base, uppercase);
    const { digits, truncated } = formatFractionInBase(fracVal, base, options.fractionPrecision, uppercase);
    const combined = `${isNegative ? '-' : ''}${intFormatted}${digits ? `.${digits}` : ''}`;
    return { value: group ? groupDigits(combined, base) : combined, truncated };
  };
  const target = renderForBase(toBase);

  const bitLength = hasFraction ? null : intBig === 0n ? 1 : intBig.toString(2).length;
  const byteLength = bitLength !== null ? Math.ceil(bitLength / 8) : null;

  const commonList: Array<{ base: number; label: string }> = [
    { base: 2, label: 'Binary (Base 2)' },
    { base: 8, label: 'Octal (Base 8)' },
    { base: 10, label: 'Decimal (Base 10)' },
    { base: 16, label: 'Hexadecimal (Base 16)' },
    { base: 32, label: 'Base 32' },
    { base: 36, label: 'Base 36' }
  ];

  return {
    normalizedInput: `${isNegative ? '-' : ''}${intStr}${fracStr ? `.${fracStr}` : ''}`,
    targetValue: target.value,
    truncated: target.truncated,
    isNegative,
    hasFraction,
    bitLength,
    byteLength,
    commonBases: commonList.map((item) => ({
      base: item.base,
      label: item.label,
      ...renderForBase(item.base)
    }))
  };
}

// ============================================================================
// DPI & Resolution Calculators
// ============================================================================

export interface PrintSizeRow {
  dpi: number;
  label: string;
  widthIn: number;
  heightIn: number;
  widthCm: number;
  heightCm: number;
  formattedInches: string;
  formattedCm: string;
}

export interface DpiMetrics {
  widthPx: number;
  heightPx: number;
  diagonalInches: number;
  ppi: number;
  dotPitchMm: number;
  diagonalPx: number;
  totalPixels: number;
  megapixels: number;
  aspectRatio: string;
  aspectDecimal: number;
  physicalWidthIn: number;
  physicalHeightIn: number;
  physicalWidthCm: number;
  physicalHeightCm: number;
  pixelsPerSqIn: number;
  printSizes: PrintSizeRow[];
}

export interface ResolutionMetrics {
  widthPx: number;
  heightPx: number;
  totalPixels: number;
  megapixels: number;
  diagonalPx: number;
  aspectRatio: string;
  aspectDecimal: number;
  orientation: 'Landscape' | 'Portrait' | 'Square';
  tierLabel: string;
  targetDpi: number;
  printWidthIn: number;
  printHeightIn: number;
  printWidthCm: number;
  printHeightCm: number;
  rawRgbBytes: number;
  rawRgbaBytes: number;
  printSizes: PrintSizeRow[];
  scaledSizes: Array<{
    scale: number;
    label: string;
    widthPx: number;
    heightPx: number;
    megapixels: number;
  }>;
}

function requireWholePixels(...sizes: number[]): void {
  if (!sizes.every(Number.isSafeInteger)) throw new Error('Width and height must be whole numbers of pixels.');
}

/** Exact pixel count. Refuses a size whose count, or its RGBA byte count, is beyond 2^53. */
function countPixels(widthPx: number, heightPx: number): number {
  const total = widthPx * heightPx;
  if (!Number.isSafeInteger(total * 4)) {
    throw new Error('Too many pixels for an exact count: width x height must be below 2^51 (about 2.25e15). Use a smaller size.');
  }
  return total;
}

/** Refuses results that overflow, become 0, or are so small that a double loses digits (below about 2.2e-308). */
function requireNormalNumbers(input: string, ...results: number[]): void {
  if (!results.every((n) => Number.isFinite(n) && n >= 2 ** -1022)) {
    throw new Error(`${input} is too small or too large: a number cannot hold the results. Use a realistic value.`);
  }
}

export function gcdInt(a: number, b: number): number {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b)) throw new Error('gcdInt requires whole numbers.');
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function formatAspectRatio(width: number, height: number): string {
  requireWholePixels(width, height);
  if (width <= 0 || height <= 0) return '0:0';
  const g = gcdInt(width, height);
  return `${width / g}:${height / g}`;
}

export function classifyResolutionTier(widthPx: number, heightPx: number): string {
  const longSide = Math.max(widthPx, heightPx);
  const shortSide = Math.min(widthPx, heightPx);
  if (longSide >= 7680 && shortSide >= 4320) return '8K UHD+';
  if (longSide >= 5120 && shortSide >= 2880) return '5K Retina';
  if (longSide >= 3840 && shortSide >= 2160) return '4K UHD';
  if (longSide >= 2560 && shortSide >= 1440) return 'QHD / 1440p';
  if (longSide >= 1920 && shortSide >= 1080) return 'Full HD / 1080p';
  if (longSide >= 1280 && shortSide >= 720) return 'HD / 720p';
  return 'Custom / SD';
}

export function computePrintSizes(widthPx: number, heightPx: number, extraDpi?: number): PrintSizeRow[] {
  const dpis = [72, 96, 150, 300, 600];
  if (extraDpi && extraDpi > 0 && !dpis.includes(extraDpi)) {
    dpis.push(extraDpi);
    dpis.sort((a, b) => a - b);
  }
  return dpis.map((dpi) => {
    const widthIn = widthPx / dpi;
    const heightIn = heightPx / dpi;
    const widthCm = widthIn * 2.54;
    const heightCm = heightIn * 2.54;
    const label =
      dpi === 72
        ? '72 DPI (Web / Screen)'
        : dpi === 96
          ? '96 DPI (CSS Reference)'
          : dpi === 150
            ? '150 DPI (Draft Print)'
            : dpi === 300
              ? '300 DPI (Photo / Offset)'
              : dpi === 600
                ? '600 DPI (Fine Art)'
                : `${Number(dpi.toFixed(2))} DPI (Custom)`;
    return {
      dpi,
      label,
      widthIn,
      heightIn,
      widthCm,
      heightCm,
      formattedInches: `${formatPrecisionNumber(widthIn, 2)} × ${formatPrecisionNumber(heightIn, 2)} in`,
      formattedCm: `${formatPrecisionNumber(widthCm, 2)} × ${formatPrecisionNumber(heightCm, 2)} cm`
    };
  });
}

export function calculateDpiMetrics(widthPx: number, heightPx: number, diagonalInches: number): DpiMetrics {
  if (!Number.isFinite(widthPx) || widthPx <= 0 || !Number.isFinite(heightPx) || heightPx <= 0) {
    throw new Error('Width and height must be positive numbers.');
  }
  requireWholePixels(widthPx, heightPx);
  if (!Number.isFinite(diagonalInches) || diagonalInches <= 0) {
    throw new Error('Diagonal size in inches must be a positive number.');
  }

  const diagonalPx = Math.hypot(widthPx, heightPx);
  const ppi = diagonalPx / diagonalInches;
  const dotPitchMm = 25.4 / ppi;
  const totalPixels = countPixels(widthPx, heightPx);
  const megapixels = totalPixels / 1_000_000;
  const physicalWidthIn = widthPx / ppi;
  const physicalHeightIn = heightPx / ppi;
  const physicalWidthCm = physicalWidthIn * 2.54;
  const physicalHeightCm = physicalHeightIn * 2.54;
  const pixelsPerSqIn = ppi * ppi;
  requireNormalNumbers(
    'The diagonal', ppi, dotPitchMm, physicalWidthIn, physicalHeightIn, physicalWidthCm, physicalHeightCm, pixelsPerSqIn
  );

  return {
    widthPx,
    heightPx,
    diagonalInches,
    ppi,
    dotPitchMm,
    diagonalPx,
    totalPixels,
    megapixels,
    aspectRatio: formatAspectRatio(widthPx, heightPx),
    aspectDecimal: widthPx / heightPx,
    physicalWidthIn,
    physicalHeightIn,
    physicalWidthCm,
    physicalHeightCm,
    pixelsPerSqIn,
    printSizes: computePrintSizes(widthPx, heightPx, ppi)
  };
}

export function calculateResolutionMetrics(
  widthPx: number,
  heightPx: number,
  targetDpi = 300
): ResolutionMetrics {
  if (!Number.isFinite(widthPx) || widthPx <= 0 || !Number.isFinite(heightPx) || heightPx <= 0) {
    throw new Error('Width and height must be positive numbers.');
  }
  requireWholePixels(widthPx, heightPx);
  if (!Number.isFinite(targetDpi) || targetDpi <= 0) {
    throw new Error('Target DPI must be a positive number.');
  }

  const totalPixels = countPixels(widthPx, heightPx);
  const megapixels = totalPixels / 1_000_000;
  const diagonalPx = Math.hypot(widthPx, heightPx);
  const printWidthIn = widthPx / targetDpi;
  const printHeightIn = heightPx / targetDpi;
  const printWidthCm = printWidthIn * 2.54;
  const printHeightCm = printHeightIn * 2.54;
  requireNormalNumbers('The target DPI', printWidthIn, printHeightIn, printWidthCm, printHeightCm);
  const orientation =
    widthPx > heightPx ? 'Landscape' : widthPx < heightPx ? 'Portrait' : 'Square';

  const scales = [0.5, 1, 1.5, 2, 3, 4];

  return {
    widthPx,
    heightPx,
    totalPixels,
    megapixels,
    diagonalPx,
    aspectRatio: formatAspectRatio(widthPx, heightPx),
    aspectDecimal: widthPx / heightPx,
    orientation,
    tierLabel: classifyResolutionTier(widthPx, heightPx),
    targetDpi,
    printWidthIn,
    printHeightIn,
    printWidthCm,
    printHeightCm,
    rawRgbBytes: totalPixels * 3,
    rawRgbaBytes: totalPixels * 4,
    printSizes: computePrintSizes(widthPx, heightPx, targetDpi),
    scaledSizes: scales.map((scale) => {
      const w = Math.round(widthPx * scale);
      const h = Math.round(heightPx * scale);
      return {
        scale,
        label: `${scale}×`,
        widthPx: w,
        heightPx: h,
        megapixels: (w * h) / 1_000_000
      };
    })
  };
}

export interface M51ToolSpec {
  slug: string;
  mode: 'unit' | 'base' | 'dpi' | 'resolution';
  family?: UnitFamilyId;
  allowFamilySwitch?: boolean;
}

export const M51_TOOL_SPECS: Record<string, M51ToolSpec> = {
  'unit-converter': { slug: 'unit-converter', mode: 'unit', family: 'length', allowFamilySwitch: true },
  'length-converter': { slug: 'length-converter', mode: 'unit', family: 'length' },
  'weight-converter': { slug: 'weight-converter', mode: 'unit', family: 'weight' },
  'temperature-converter': { slug: 'temperature-converter', mode: 'unit', family: 'temperature' },
  'area-converter': { slug: 'area-converter', mode: 'unit', family: 'area' },
  'volume-converter': { slug: 'volume-converter', mode: 'unit', family: 'volume' },
  'speed-converter': { slug: 'speed-converter', mode: 'unit', family: 'speed' },
  'bytes-converter': { slug: 'bytes-converter', mode: 'unit', family: 'bytes' },
  'number-base-converter': { slug: 'number-base-converter', mode: 'base' },
  'dpi-calculator': { slug: 'dpi-calculator', mode: 'dpi' },
  'resolution-calculator': { slug: 'resolution-calculator', mode: 'resolution' }
};
