// Expected values come from Python 3.12 (int, fractions) or the international definitions of the units.
import { describe, expect, it } from 'vitest';
import {
  UNIT_FAMILIES,
  calculateDpiMetrics,
  calculateResolutionMetrics,
  computePrintSizes,
  convertNumberBase,
  convertToAllUnits,
  convertUnitExact,
  convertUnitValue,
  formatAspectRatio,
  formatPrecisionNumber,
  gcdInt,
  isBelowAbsoluteZero
} from '../../vendor/jellykit/engines/unit-converters';

describe('convertUnitValue', () => {
  it('rejects unknown units and categories, also when both units are the same', () => {
    expect(() => convertUnitValue(5, 'length', 'banana', 'banana')).toThrow(/Unknown unit "banana"/);
    expect(() => convertUnitValue(5, 'temperature', 'X', 'X')).toThrow(/Unknown unit "X"/);
    expect(() => convertUnitValue(5, 'length', 'm', 'kg')).toThrow(/Unknown unit "kg"/);
    expect(() => convertUnitValue(5, 'time' as never, 's', 's')).toThrow(/Unknown unit category/);
    expect(() => convertUnitValue(5, 'constructor' as never, 's', 's')).toThrow(/Unknown unit category/);
  });

  it('rejects temperatures below absolute zero', () => {
    expect(() => convertUnitValue(-300, 'temperature', 'C', 'F')).toThrow(/absolute zero/);
    expect(() => convertUnitValue(-1, 'temperature', 'K', 'K')).toThrow(/absolute zero/);
    expect(() => convertUnitValue(-273.1500000005, 'temperature', 'C', 'K')).toThrow(/absolute zero/);
    expect(convertUnitValue(-273.15, 'temperature', 'C', 'K')).toBe(0);
    expect(convertUnitValue(-459.67, 'temperature', 'F', 'K')).toBe(0);
    expect(isBelowAbsoluteZero(-459.67, 'F')).toBe(false);
    expect(isBelowAbsoluteZero(-459.68, 'F')).toBe(true);
    expect(isBelowAbsoluteZero(-218.52, 'Re')).toBe(false);
  });

  it('converts without binary noise', () => {
    const cases: Array<[number, Parameters<typeof convertUnitValue>[1], string, string, number]> = [
      [1, 'area', 'ha', 'm2', 10000],
      [1, 'length', 'in', 'cm', 2.54],
      [1, 'length', 'mi', 'km', 1.609344],
      [1, 'length', 'm', 'nm', 1e9],
      [3, 'length', 'mm', 'm', 0.003],
      [1, 'weight', 'lb', 'kg', 0.45359237],
      [1, 'weight', 'lb', 'oz', 16],
      [1, 'weight', 'ton_uk', 'lb', 2240],
      [1, 'weight', 'ton_us', 'lb', 2000],
      [1, 'weight', 'st', 'lb', 14],
      [1, 'volume', 'gal', 'l', 3.785411784],
      [1, 'volume', 'gal', 'fl_oz', 128],
      [1, 'volume', 'cup', 'tbsp', 16],
      [1, 'volume', 'tbsp', 'tsp', 3],
      [1, 'volume', 'imp_gal', 'l', 4.54609],
      [1, 'volume', 'ft3', 'in3', 1728],
      [1, 'area', 'mi2', 'ac', 640],
      [36, 'speed', 'kph', 'mps', 10],
      [1, 'speed', 'knot', 'kph', 1.852],
      [1, 'speed', 'mph', 'kph', 1.609344],
      [1, 'bytes', 'GiB', 'MB', 1073.741824],
      [100, 'temperature', 'C', 'F', 212],
      [98.6, 'temperature', 'F', 'C', 37],
      [0.1, 'temperature', 'C', 'K', 273.25],
      [80, 'temperature', 'Re', 'C', 100],
      [212, 'temperature', 'F', 'R', 671.67]
    ];
    for (const [value, family, from, to, expected] of cases) {
      expect(convertUnitValue(value, family, from, to), `${value} ${from} to ${to}`).toBe(expected);
    }
  });

  it('keeps whole numbers of bytes above 10^15 exact', () => {
    // Python: 12345678 * 2**30
    expect(convertUnitValue(12345678, 'bytes', 'GiB', 'B')).toBe(13256070814236672);
    expect(convertUnitExact('9007199254740993', 'bytes', 'B', 'bit')).toEqual({ value: 72057594037927944, exact: '72057594037927944' });
    expect(convertUnitExact('1.000000000000000000001', 'length', 'km', 'm').exact).toBe('1000.000000000000000001');
    expect(convertUnitExact(1, 'length', 'm', 'ft')).toEqual({ value: 10000 / 3048, exact: null });
    expect(formatPrecisionNumber(1125899906842624)).toBe('1125899906842624');
  });

  it('reports overflow and underflow', () => {
    expect(() => convertUnitValue(1e300, 'length', 'ly', 'nm')).toThrow(/too large/i);
    expect(() => convertUnitValue(1e-310, 'length', 'nm', 'ly')).toThrow(/too small/i);
    expect(() => convertUnitValue(NaN, 'length', 'm', 'ft')).toThrow(/finite/);
  });

  it('gives back the value for every unit in both directions', () => {
    for (const spec of Object.values(UNIT_FAMILIES)) {
      for (const { unit, value } of convertToAllUnits(7, spec.id, spec.baseUnitId)) {
        expect(convertUnitValue(value, spec.id, unit.id, spec.baseUnitId) / 7, unit.id).toBeCloseTo(1, 13);
      }
    }
  });
});
