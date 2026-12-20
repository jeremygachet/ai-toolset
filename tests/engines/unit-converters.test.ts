// Expected values come from Python 3.12 (int, fractions) or the international definitions of the units.
import { describe, expect, it } from 'vitest';
import {
  UNIT_FAMILIES,
  type UnitFamilyId,
  calculateDpiMetrics,
  calculateResolutionMetrics,
  computePrintSizes,
  convertNumberBase,
  convertUnitExact,
  formatAspectRatio,
  formatPrecisionNumber
} from '../../vendor/jellykit/engines/unit-converters';

const convertUnitValue = (value: number, family: UnitFamilyId, from: string, to: string) =>
  convertUnitExact(value, family, from, to).value;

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
    expect(() => convertUnitValue(-459.67, 'temperature', 'F', 'K')).not.toThrow();
    expect(() => convertUnitValue(-459.68, 'temperature', 'F', 'K')).toThrow(/below absolute zero/);
    expect(() => convertUnitValue(-218.52, 'temperature', 'Re', 'K')).not.toThrow();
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
      for (const unit of spec.units) {
        const value = convertUnitValue(7, spec.id, spec.baseUnitId, unit.id);
        expect(convertUnitValue(value, spec.id, unit.id, spec.baseUnitId) / 7, unit.id).toBeCloseTo(1, 13);
      }
    }
  });
});

describe('convertNumberBase', () => {
  it('converts fractions that end with all their digits', () => {
    // Python fractions: 0x0.0000000000001 = 2^-52
    expect(convertNumberBase('0.0000000000001', 16, 10)).toMatchObject({
      targetValue: '0.0000000000000002220446049250313080847263336181640625', truncated: false
    });
    expect(convertNumberBase('0.00001', 16, 2).targetValue).toBe('0.00000000000000000001');
    expect(convertNumberBase('0.123456789012345678901', 10, 10).targetValue).toBe('0.123456789012345678901');
    expect(convertNumberBase('10.5', 10, 2)).toMatchObject({ targetValue: '1010.1', truncated: false });
    expect(convertNumberBase('-A.8', 16, 10).targetValue).toBe('-10.5');
  });

  it('says when a fraction is cut', () => {
    expect(convertNumberBase('0.1', 10, 2)).toMatchObject({ targetValue: '0.0001100110011001100', truncated: true });
    expect(convertNumberBase('0.1', 3, 10)).toMatchObject({ targetValue: '0.3333333333333333', truncated: true });
    expect(convertNumberBase('0.1', 10, 2, { fractionPrecision: 4 })).toMatchObject({ targetValue: '0.0001', truncated: true });
    expect(convertNumberBase('0.5', 10, 2, { fractionPrecision: 4 }).truncated).toBe(false);
    const common = convertNumberBase('0.1', 10, 10).commonBases;
    expect(common.find((c) => c.base === 10)).toMatchObject({ value: '0.1', truncated: false });
    expect(common.find((c) => c.base === 2)).toMatchObject({ truncated: true });
  });

  it('never shows a non-zero fraction as 0 without saying so', () => {
    const tiny = convertNumberBase(`0.${'0'.repeat(30)}1`, 10, 2);
    expect(tiny.truncated).toBe(true);
    expect(tiny.hasFraction).toBe(true);
    expect(tiny.targetValue).toMatch(/1/);
  });

  it('rejects inner spaces', () => {
    expect(() => convertNumberBase('1 000', 10, 16)).toThrow(/spaces/);
    expect(() => convertNumberBase('FF\u00a0FF', 16, 10)).toThrow(/spaces/);
    expect(convertNumberBase(' 255 ', 10, 16).targetValue).toBe('FF');
    expect(convertNumberBase('1111_0000', 2, 16).targetValue).toBe('F0');
  });

  it('rejects letters that only become digits in upper case', () => {
    // The ligature U+FB06 becomes the two letters "ST"
    expect(() => convertNumberBase('\ufb06', 36, 10)).toThrow(/Invalid digit/);
    expect(() => convertNumberBase('\u0131', 36, 10)).toThrow(/Invalid digit/);
    expect(() => convertNumberBase('102', 2, 10)).toThrow(/Invalid digit/);
    expect(() => convertNumberBase('1,000', 10, 16)).toThrow(/Invalid digit/);
  });

  it('keeps whole numbers beyond 2^53 and the sign', () => {
    expect(convertNumberBase('255', 10, 16).targetValue).toBe('FF');
    expect(convertNumberBase('18446744073709551615', 10, 16)).toMatchObject({ targetValue: 'FFFFFFFFFFFFFFFF', bitLength: 64 });
    expect(convertNumberBase('-255', 10, 16)).toMatchObject({ targetValue: '-FF', isNegative: true });
    expect(convertNumberBase('255', 10, 16, { uppercase: false }).targetValue).toBe('ff');
  });
});

describe('screen and print sizes', () => {
  it('rejects pixel counts that are not whole', () => {
    expect(() => calculateDpiMetrics(1920.4, 1080, 24)).toThrow(/whole/);
    expect(() => calculateResolutionMetrics(3000, 2400.5, 300)).toThrow(/whole/);
    expect(() => formatAspectRatio(1920.4, 1080)).toThrow(/whole/);
    expect(formatAspectRatio(1080, 1920)).toBe('9:16');
  });

  it('refuses sizes whose pixel or byte count a number cannot hold', () => {
    // 123456789 x 987654321 = 121932631112635269 is above 2^53 = 9007199254740992
    expect(() => calculateResolutionMetrics(123456789, 987654321, 300)).toThrow(/too many pixels/i);
    expect(() => calculateDpiMetrics(123456789, 987654321, 24)).toThrow(/too many pixels/i);
    // 47453133^2 = 2251799831515689 is above 2^51, so 4 bytes per pixel do not fit
    expect(() => calculateResolutionMetrics(47453133, 47453133, 300)).toThrow(/too many pixels/i);
    expect(calculateResolutionMetrics(47453132, 47453132, 300)).toMatchObject({
      totalPixels: 2251799736609424, rawRgbBytes: 6755399209828272, rawRgbaBytes: 9007198946437696
    });
  });

  it('uses the exact PPI in its print sizes', () => {
    // sqrt(1920^2 + 1080^2) / 24 = 91.7877987534291
    const screen = calculateDpiMetrics(1920, 1080, 24);
    expect(screen.ppi).toBeCloseTo(91.7877987534291, 10);
    expect(screen.aspectRatio).toBe('16:9');
    const own = screen.printSizes.find((p) => p.label.includes('Custom'))!;
    expect(own.dpi).toBe(screen.ppi);
    expect(own.label).toBe('91.79 DPI (Custom)');
    expect(own.widthIn).toBeCloseTo(screen.physicalWidthIn, 12);
    expect(computePrintSizes(100, 100, 0.4).every((p) => Number.isFinite(p.widthIn))).toBe(true);
    expect(computePrintSizes(100, 100, 300)).toHaveLength(5);
  });

  it('refuses a diagonal or DPI whose results a number cannot hold', () => {
    // 1920 / 1e-320 = 1.9e323, above the largest double, 1.8e308
    expect(() => calculateResolutionMetrics(1920, 1080, 1e-320)).toThrow(/DPI is too small or too large/);
    expect(() => calculateDpiMetrics(1920, 1080, 1e-320)).toThrow(/diagonal is too small or too large/i);
    // The PPI fits, its square does not: 2203 / 1e-160 squared = 4.9e326, 2203 / 1e165 squared = 4.9e-324
    expect(() => calculateDpiMetrics(1920, 1080, 1e-160)).toThrow(/diagonal is too small or too large/i);
    expect(() => calculateDpiMetrics(1920, 1080, 1e165)).toThrow(/diagonal is too small or too large/i);
    // 1 / 1e308 = 1e-308 is below 2.2e-308, where doubles lose digits
    expect(() => calculateResolutionMetrics(1, 1, 1e308)).toThrow(/DPI is too small or too large/);
    // Unusual but exact enough: 1920 / 0.001 = 1920000
    expect(calculateResolutionMetrics(1920, 1080, 0.001).printWidthIn).toBeCloseTo(1920000, 6);
    expect(calculateDpiMetrics(3, 4, 0.001).ppi).toBeCloseTo(5000, 8);
  });

  it('computes the print size of an image', () => {
    expect(calculateResolutionMetrics(3000, 2400, 300)).toMatchObject({
      printWidthIn: 10, printHeightIn: 8, printWidthCm: 25.4, megapixels: 7.2, aspectRatio: '5:4'
    });
    expect(() => calculateResolutionMetrics(3000, 2400, 0)).toThrow(/DPI/);
  });
});
