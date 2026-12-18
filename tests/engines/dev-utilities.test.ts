import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  formatUuidString,
  generateNanoids,
  generateUuidBatch,
  generateUuidV7,
  inspectUuid
} from '../../vendor/jellykit/engines/dev-utilities';

const bad = (value: unknown) => value as never;

afterEach(() => {
  vi.restoreAllMocks();
});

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

describe('generateUuidBatch', () => {
  it('gives distinct v4 values up to the limit', () => {
    const ids = generateUuidBatch({ version: 'v4', count: 500 });
    expect(new Set(ids).size).toBe(500);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it.each([501, 0, -1, 2.5, NaN])('refuses the count %d instead of changing it', (count) => {
    expect(() => generateUuidBatch({ count })).toThrow(/count must be a whole number from 1 to 500/);
  });

  it('refuses an unknown version or format instead of using v4 or standard', () => {
    expect(() => generateUuidBatch({ version: bad('v1') })).toThrow(/version/);
    expect(() => generateUuidBatch({ format: bad('base64') })).toThrow(/format/);
    expect(() => formatUuidString('0'.repeat(32), bad('constructor'))).toThrow(/format/);
  });
});

describe('generateUuidV7', () => {
  const timeOf = (uuid: string) => Number.parseInt(uuid.slice(0, 8) + uuid.slice(9, 13), 16);
  const expectRising = (ids: string[]) => {
    for (let i = 1; i < ids.length; i++) expect(ids[i] > ids[i - 1], `${ids[i - 1]} then ${ids[i]}`).toBe(true);
  };

  it('carries the time and version', () => {
    // RFC 9562 appendix A.6 uses the time 0x017F22E279B0 = 1645557742000
    const id = generateUuidV7(1645557742000);
    expect(id).toMatch(/^017f22e2-79b0-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(inspectUuid(id).timestampIso).toBe('2022-02-22T19:22:22.000Z');
  });

  it('stays in order when the counter runs out inside one millisecond', () => {
    const ids = Array.from({ length: 10000 }, () => generateUuidV7(1_700_000_000_000));
    expectRising(ids);
    // At most 3 wraps of the 4096-step counter, so at most 3 ms ahead
    expect(timeOf(ids[9999]) - 1_700_000_000_000).toBeLessThanOrEqual(3);
  });

  it('stays in order when the clock stands still or goes back', () => {
    const start = Date.now() + 1000;
    let calls = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => start - Math.floor(calls++ / 10));
    expectRising(Array.from({ length: 5000 }, () => generateUuidV7()));
  });

  it('a given time does not shift later clock-based values', () => {
    generateUuidV7(4_000_000_000_000);
    vi.spyOn(Date, 'now').mockReturnValue(2_000_000_000_000);
    expect(timeOf(generateUuidV7())).toBe(2_000_000_000_000);
  });

  it.each([NaN, -1, 1.5, 2 ** 48])('refuses the time %d, which 48 bits cannot hold', (time) => {
    expect(() => generateUuidV7(time)).toThrow(/nowMs/);
  });
});
