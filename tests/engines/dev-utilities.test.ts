import { describe, expect, it } from 'vitest';
import { generateNanoids } from '../../vendor/jellykit/engines/dev-utilities';

const bad = (value: unknown) => value as never;

describe('generateNanoids', () => {
  it('gives distinct ids of the requested size and alphabet', () => {
    const r = generateNanoids({ count: 2, size: 21 });
    expect(new Set(r.ids).size).toBe(2);
    for (const id of r.ids) expect(id).toMatch(/^[A-Za-z0-9_-]{21}$/);
    const hex = generateNanoids({ count: 500, size: 128, preset: 'hex-lower' });
    expect(hex.ids).toHaveLength(500);
    for (const id of hex.ids) expect(id).toMatch(/^[0-9a-f]{128}$/);
  });

  it.each([129, 0, -1, 21.5, NaN])('refuses the size %d instead of changing it', (size) => {
    expect(() => generateNanoids({ size })).toThrow(/size must be a whole number from 1 to 128/);
  });

  it.each([501, 0, -1, 2.5, NaN])('refuses the count %d instead of changing it', (count) => {
    expect(() => generateNanoids({ count })).toThrow(/count must be a whole number from 1 to 500/);
  });

  it('uses a custom alphabet as given', () => {
    const r = generateNanoids({ preset: 'custom', customAlphabetStr: 'ABCD', size: 8, count: 3 });
    expect([r.alphabetLength, r.entropyBits]).toEqual([4, 16]);
    for (const id of r.ids) expect(id).toMatch(/^[ABCD]{8}$/);
  });

  it('refuses repeated characters instead of removing them', () => {
    expect(() => generateNanoids({ preset: 'custom', customAlphabetStr: 'AABC' })).toThrow(/repeated/i);
  });

  it.each(['abé', 'ab\u{1F600}', 'e\u0301ab', 'ab\r\n', '\uFEFFab'])('refuses the alphabet %j, which is not printable ASCII', (customAlphabetStr) => {
    expect(() => generateNanoids({ preset: 'custom', customAlphabetStr })).toThrow(/printable ASCII/);
  });

  it('refuses an alphabet that is missing, too short or would be ignored', () => {
    expect(() => generateNanoids({ preset: 'custom' })).toThrow(/at least 2/);
    expect(() => generateNanoids({ preset: 'custom', customAlphabetStr: 'A' })).toThrow(/at least 2/);
    expect(() => generateNanoids({ preset: 'hex-lower', customAlphabetStr: 'ABCD' })).toThrow(/preset 'custom'/);
    expect(() => generateNanoids({ customAlphabetStr: 'ABCD' })).toThrow(/preset 'custom'/);
  });

  it.each(['base58', 'constructor'])('names the unknown preset %s', (preset) => {
    expect(() => generateNanoids({ preset: bad(preset) })).toThrow(/Unknown preset/);
  });
});
