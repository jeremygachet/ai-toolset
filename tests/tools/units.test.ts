import { describe, expect, it } from 'vitest';
import { call } from './helpers';

describe('units', () => {
  // Catalogue entries: area, bytes, length, speed, temperature, unit, volume, weight.
  it.each([
    ['area', 1, 'ha', 'm2', 10000],
    ['bytes', 1, 'GiB', 'MB', 1073.741824],
    ['length', 1, 'in', 'cm', 2.54],
    ['speed', 36, 'kph', 'mps', 10],
    ['temperature', 100, 'C', 'F', 212],
    ['length', 1, 'mi', 'km', 1.609344],
    ['volume', 1, 'gal_us', 'l', 3.785411784],
    ['volume', 1, 'gal_imp', 'l', 4.54609],
    ['length', 9007199254740991, 'm', 'm', 9007199254740991],
    ['weight', 1, 'lb', 'kg', 0.45359237]
  ])('converts %s: %d %s to %s', async (category, value, from_unit, to_unit, expected) => {
    expect((await call('convert_unit', { category, value, from_unit, to_unit })).result).toEqual({ value: expected, unit: to_unit });
  });
  it('states what the unit names mean', async () => {
    expect((await call('convert_unit', { category: 'bytes', value: 1, from_unit: 'KB', to_unit: 'KiB' })).assumptions).toEqual([expect.stringContaining('1,024')]);
    expect((await call('convert_unit', { category: 'temperature', value: 1, from_unit: 'C', to_unit: 'F' })).assumptions).toEqual([expect.stringContaining('not a difference')]);
  });
  it('refuses unknown units, also when both are the same, and temperatures below absolute zero', async () => {
    expect((await call('convert_unit', { category: 'length', value: 1, from_unit: 'xx', to_unit: 'xx' })).error).toMatchObject({ code: 'INVALID_INPUT', fix: expect.stringContaining('km') });
    // US or imperial gallon: the caller has to say which one.
    expect((await call('convert_unit', { category: 'volume', value: 1, from_unit: 'gal', to_unit: 'l' })).error?.fix).toMatch(/gal_us.*gal_imp/);
    expect((await call('convert_unit', { category: 'temperature', value: -300, from_unit: 'C', to_unit: 'F' })).error?.message).toContain('absolute zero');
  });
  it('changes the base of a number', async () => {
    expect((await call('convert_number_base', { number: '255', from_base: 10, to_base: 16 })).result).toEqual({ value: 'FF', base: 16 });
    expect((await call('convert_number_base', { number: '0.1', from_base: 10, to_base: 2 })).warnings).toHaveLength(1);
    expect((await call('convert_number_base', { number: '-5', from_base: 10, to_base: 2 }))).toMatchObject({ result: { value: '-101' }, assumptions: [expect.stringContaining('minus')] });
    expect((await call('convert_number_base', { number: '1 000', from_base: 10, to_base: 2 })).error?.code).toBe('INVALID_INPUT');
  });
  it('measures screens and prints', async () => {
    const screen = await call('screen_ppi', { width_px: 1920, height_px: 1080, diagonal_inches: 24 });
    expect((screen.result as { ppi: number }).ppi).toBeCloseTo(91.79, 2);
    expect((await call('image_print_size', { width_px: 3000, height_px: 2400, target_dpi: 300 })).result).toMatchObject({ width_in: 10, height_in: 8, megapixels: 7.2, aspect_ratio: '5:4' });
  });
});
