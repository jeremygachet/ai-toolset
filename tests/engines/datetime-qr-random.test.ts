// Expected values come from Python 3.12 (datetime, zoneinfo, dateutil) or hand calculation.
import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import * as engine from '../../vendor/jellykit/engines/datetime-qr-random';

describe('calendar dates', () => {
  it('rejects years below 100 instead of reading them as 19xx', () => {
    expect(() => engine.parseDateYmd('0050-01-01')).toThrow(/year.*0100.*9999/i);
    expect(() => engine.ymdToUtcDate('0099-12-31')).toThrow(/0100/);
    expect(() => engine.getIsoWeekInfo('0001-01-01')).toThrow(/0100/);
    expect(() => engine.calculateAge('0050-01-01', '2026-01-01')).toThrow(/0100/);
    expect(() => engine.calculateDateDifference('0050-01-01', '2026-01-01')).toThrow(/0100/);
    expect(() => engine.calculateWorkingDays('0050-01-01', '2026-01-01')).toThrow(/0100/);
    expect(engine.ymdToUtcDate('0100-01-01').toISOString()).toBe('0100-01-01T00:00:00.000Z');
  });

  it('gives the right ISO week next to year 100', () => {
    expect(engine.getIsoWeekInfo('0100-01-01')).toMatchObject({ isoYear: 99, isoWeek: 53, isoWeekday: 5, weeksInIsoYear: 53 });
  });

  it('gives the ISO week of the catalogue example', () => {
    expect(engine.getIsoWeekInfo('2027-01-01')).toMatchObject({ isoYear: 2026, isoWeek: 53, weekdayName: 'Friday', dayOfYear: 1, quarter: 1 });
  });

  it('returns the date that was read, without the padding of the input', () => {
    // Python: date(2026, 1, 31).isocalendar() is (2026, 5, 6).
    for (const padded of ['\ufeff2026-01-31\r\n', '\u00a02026-01-31\u00a0', ' 2026-01-31\t']) {
      expect(engine.getIsoWeekInfo(padded)).toMatchObject({ date: '2026-01-31', isoYear: 2026, isoWeek: 5, isoWeekday: 6 });
    }
  });

  it('rejects fractions and non-finite amounts in addSubtractDate', () => {
    for (const bad of [1.5, NaN, Infinity]) {
      for (const unit of ['years', 'months', 'weeks', 'days']) {
        expect(() => engine.addSubtractDate('2026-01-31', 'add', { [unit]: bad })).toThrow(new RegExp(`${unit}.*whole number`));
      }
    }
  });

  it('reports when the day is moved to the month end', () => {
    expect(engine.addSubtractDate('2026-01-31', 'add', { months: 1 })).toMatchObject({ resultDate: '2026-02-28', weekday: 'Saturday', movedToMonthEnd: true });
    expect(engine.addSubtractDate('2026-01-28', 'add', { months: 1 }).movedToMonthEnd).toBe(false);
  });

  it('applies years and months first, then weeks and days, with negative values subtracting', () => {
    expect(engine.addSubtractDate('2026-01-31', 'add', { months: 1, days: 1 }).resultDate).toBe('2026-03-01');
    expect(engine.addSubtractDate('2026-03-31', 'add', { months: -1, weeks: -1 }).resultDate).toBe('2026-02-21');
  });

  it('rejects a result outside years 0100-9999 and an unknown operation', () => {
    for (const delta of [{ years: 8000 }, { years: -1950 }, { days: 1e15 }, { years: 1e15 }]) {
      expect(() => engine.addSubtractDate('2026-01-31', 'add', delta)).toThrow(/outside years 0100-9999/);
    }
    expect(() => engine.addSubtractDate('2026-01-31', 'remove' as 'add', { days: 1 })).toThrow(/add.*subtract/);
  });

  it('counts age with month-end clamping and never gives negative days', () => {
    expect(engine.calculateAge('1990-01-31', '2026-03-01')).toMatchObject({
      years: 36, months: 1, days: 1, totalDays: 13178, nextBirthdayDate: '2027-01-31', daysUntilNextBirthday: 336
    });
    expect(engine.calculateAge('2000-02-29', '2026-03-01')).toMatchObject({ years: 26, months: 0, days: 1 });
  });

  it('puts a 29 February birthday on 28 February in common years', () => {
    expect(engine.calculateAge('2024-02-29', '2025-02-28')).toMatchObject({ years: 1, months: 0, days: 0, nextBirthdayDate: '2026-02-28' });
  });

  it('returns the birthday a year later on the birthday itself', () => {
    expect(engine.calculateAge('1990-05-20', '2026-05-20')).toMatchObject({ years: 36, nextBirthdayDate: '2027-05-20', daysUntilNextBirthday: 365 });
  });

  it('counts date differences with month-end clamping and never gives negative days', () => {
    expect(engine.calculateDateDifference('2025-01-31', '2025-03-01')).toMatchObject({ years: 0, months: 1, days: 1, totalDays: 29 });
    expect(engine.calculateDateDifference('2025-03-31', '2025-04-30')).toMatchObject({ months: 1, days: 0 });
  });

  it('agrees with addSubtractDate for every pair of days in 14 months', () => {
    const start = Date.UTC(2023, 11, 25);
    const days = Array.from({ length: 430 }, (_, i) => new Date(start + i * 86_400_000).toISOString().slice(0, 10));
    for (let i = 0; i < days.length; i += 3) {
      for (let j = i; j < days.length; j += 7) {
        const d = engine.calculateDateDifference(days[i], days[j]);
        expect(Math.min(d.years, d.months, d.days)).toBeGreaterThanOrEqual(0);
        expect(engine.addSubtractDate(days[i], 'add', d).resultDate).toBe(days[j]);
      }
    }
  });

  it('returns the inclusive day count next to the exclusive one', () => {
    expect(engine.calculateDateDifference('2026-05-01', '2026-05-31')).toMatchObject({ totalDays: 30, totalDaysInclusive: 31 });
    expect(engine.calculateDateDifference('2026-05-01', '2026-05-01')).toMatchObject({ totalDays: 0, totalDaysInclusive: 1 });
  });

  it('counts weekdays from the start date, without the end date', () => {
    // Friday to Monday: Friday counted, Saturday and Sunday weekend, Monday excluded.
    expect(engine.calculateDateDifference('2026-05-01', '2026-05-04')).toMatchObject({ weekdaysCount: 1, weekendDaysCount: 2 });
  });

  it('keeps positive values and says backward when the end is earlier', () => {
    expect(engine.calculateDateDifference('2025-03-01', '2025-01-31')).toMatchObject({ direction: 'backward', months: 1, days: 1, totalDays: 29 });
  });

  it('rejects an invalid holiday', () => {
    for (const bad of ['2025-13-45', '01/05/2026', '', '2026-5-1']) {
      expect(() => engine.calculateWorkingDays('2026-05-01', '2026-05-31', { holidays: [bad] })).toThrow(/holiday/i);
    }
  });

  it('rejects reversed dates and unknown weekend days in calculateWorkingDays', () => {
    expect(() => engine.calculateWorkingDays('2026-05-31', '2026-05-01')).toThrow(/end date.*before.*start/i);
    for (const bad of [7, -1, 1.5, NaN]) {
      expect(() => engine.calculateWorkingDays('2026-05-01', '2026-05-31', { weekendDays: [bad] })).toThrow(/weekend day/i);
    }
  });

  it('counts the working days of the catalogue example, start date included', () => {
    const holidays = ['2026-05-01', '2026-05-08', '2026-05-14', '2026-05-25'];
    expect(engine.calculateWorkingDays('2026-05-01', '2026-05-31', { holidays }).workingDays).toBe(17);
    expect(engine.calculateWorkingDays('2026-05-01', '2026-05-31', { holidays: [] }).workingDays).toBe(21);
    expect(engine.calculateWorkingDays('2026-05-01', '2026-05-01').workingDays).toBe(1);
  });
});

describe('date-time input', () => {
  const at = (text: string, zone?: string) => engine.parseFlexibleDateTime(text, zone).toISOString();

  it('reads strict ISO 8601 with an offset', () => {
    expect(at('2026-12-07T15:30:00Z')).toBe('2026-12-07T15:30:00.000Z');
    expect(at('2026-12-07T15:30+05:30')).toBe('2026-12-07T10:00:00.000Z');
    expect(at('2026-12-07T15:30:00.125-03:00')).toBe('2026-12-07T18:30:00.125Z');
  });

  it('rejects a time without offset and without time zone instead of using the machine zone', () => {
    expect(() => at('2026-12-07T15:30:00')).toThrow(/time zone/i);
    expect(() => at('2026-12-07')).toThrow(/time zone/i);
    expect(at('2026-12-07T15:30:00', 'Europe/Paris')).toBe('2026-12-07T14:30:00.000Z');
    expect(at('2026-12-07', 'Europe/Paris')).toBe('2026-12-06T23:00:00.000Z');
  });

  it('lets an offset in the value win over the time zone and says whether the zone was used', () => {
    expect(at('2026-12-07T15:30:00Z', 'Europe/Paris')).toBe('2026-12-07T15:30:00.000Z');
    expect(engine.parseIsoDateTime('2026-12-07T15:30:00Z', 'Europe/Paris').usedTimeZone).toBe(false);
    expect(engine.parseIsoDateTime('2026-12-07T15:30:00', 'Europe/Paris').usedTimeZone).toBe(true);
  });

  it('rejects US-style dates, loose text and bare numbers', () => {
    for (const bad of ['03/04/2026', 'March 4 2026', '2026', '1700000000', '20261207T153000Z', '2026-12-07T15:30:00z', 'now', '']) {
      expect(() => at(bad, 'UTC'), bad).toThrow();
    }
  });

  it('rejects dates, times and offsets that do not exist', () => {
    for (const bad of ['2026-02-30T10:00:00Z', '2026-02-31T10:00:00Z', '2026-13-01T10:00:00Z', '2026-01-01T25:00:00Z', '2026-01-01T24:00:00Z', '2026-01-01T10:60:00Z', '2026-01-01T10:00:60Z', '2026-01-01T10:00:00+25:00']) {
      expect(() => at(bad), bad).toThrow();
    }
  });

  it('rejects digits finer than a millisecond instead of cutting them', () => {
    expect(() => at('2026-01-01T00:00:00.123456Z')).toThrow(/millisecond/i);
    expect(at('2026-01-01T00:00:00.123000Z')).toBe('2026-01-01T00:00:00.123Z');
    expect(at('2026-01-01T00:00:00.5Z')).toBe('2026-01-01T00:00:00.500Z');
  });

  it('formats the catalogue example', () => {
    expect(engine.formatIso8601('2026-12-07T15:30:00Z')).toMatchObject({
      utcIso: '2026-12-07T15:30:00.000Z', weekDate: '2026-W50-1', ordinalDate: '2026-341', unixSeconds: 1796657400
    });
  });

  it('builds the local form from the given zone and leaves it out without one', () => {
    expect(engine.formatIso8601('2026-12-07T15:30:00Z').localOffsetIso).toBeNull();
    expect(engine.formatIso8601('2026-12-07T15:30:00Z', 'Europe/Paris').localOffsetIso).toBe('2026-12-07T16:30:00+01:00');
    expect(engine.formatIso8601('2026-12-07T15:30:00', 'Asia/Kolkata')).toMatchObject({
      utcIso: '2026-12-07T10:00:00.000Z', localOffsetIso: '2026-12-07T15:30:00+05:30'
    });
    expect(engine.formatIso8601('2026-12-07T15:30:00.250Z', 'UTC').localOffsetIso).toBe('2026-12-07T15:30:00.250+00:00');
  });

  it('says that the UTC date is out of range, not that its format is wrong', () => {
    for (const value of ['9999-12-31T23:00:00-05:00', '0100-01-01T00:30:00+01:00']) {
      expect(() => engine.formatIso8601(value), value).toThrow(/UTC.*outside years 0100-9999/);
    }
    expect(engine.formatIso8601('9999-12-31T23:00:00Z').utcIso).toBe('9999-12-31T23:00:00.000Z');
  });

  it('writes four-digit years in week and ordinal dates', () => {
    // Python: date(500, 3, 1).isocalendar() is (500, 9, 1); day 60 of the year.
    expect(engine.formatIso8601('0500-03-01T00:00:00Z')).toMatchObject({ weekDate: '0500-W09-1', ordinalDate: '0500-060' });
  });
});

describe('time zones', () => {
  it('converts the catalogue example', () => {
    expect(engine.convertTimezone('2026-07-01T14:30:00', 'Europe/Paris', 'America/New_York')).toMatchObject({
      toDateOnly: '2026-07-01', toTime24: '08:30:00', toOffsetLabel: 'UTC-04:00', hourDifference: -6
    });
  });

  it('rejects a local time skipped at a clock change and names the choices', () => {
    const run = () => engine.convertTimezone('2026-03-29T02:30:00', 'Europe/Paris', 'UTC');
    expect(run).toThrow(/does not exist/);
    expect(run).toThrow(/01:30:00\+01:00/);
    expect(run).toThrow(/03:30:00\+02:00/);
    expect(() => engine.wallClockInTimezoneToUtc('2011-12-30T12:00:00', 'Pacific/Apia')).toThrow(/does not exist/);
  });

  it('rejects a local time repeated at a clock change and names the choices', () => {
    const run = () => engine.convertTimezone('2026-10-25T02:30:00', 'Europe/Paris', 'UTC');
    expect(run).toThrow(/twice/);
    expect(run).toThrow(/02:30:00\+02:00/);
    expect(run).toThrow(/02:30:00\+01:00/);
    expect(() => engine.parseIsoDateTime('2026-10-25T02:30:00', 'Europe/Paris')).toThrow(/2026-10-25T00:30:00Z.*2026-10-25T01:30:00Z/);
    expect(() => engine.wallClockInTimezoneToUtc('2026-04-05T01:45:00', 'Australia/Lord_Howe')).toThrow(/twice/);
  });

  it('suggests values that the same function accepts at a clock change', () => {
    // Hand calculation: Paris is at +02:00 in summer and +01:00 in winter.
    const cases = { '2026-10-25T02:30:00': ['2026-10-25T00:30:00', '2026-10-25T01:30:00'], '2026-03-29T02:30:00': ['2026-03-29T00:30:00', '2026-03-29T01:30:00'] };
    for (const [value, expected] of Object.entries(cases)) {
      let message = '';
      try { engine.convertTimezone(value, 'Europe/Paris', 'UTC'); } catch (err) { message = (err as Error).message; }
      const suggested = [...message.matchAll(/(\S+) with the time zone UTC/g)].map((m) => m[1]);
      expect(suggested, message).toEqual(expected);
      expect(message).not.toMatch(/\dZ/);
      for (const utc of suggested) expect(engine.convertTimezone(utc, 'UTC', 'Europe/Paris').utcIso).toBe(`${utc}.000Z`);
    }
    for (const value of ['2026-10-25T02:30:00', '2026-03-29T02:30:00']) {
      expect(() => engine.parseIsoDateTime(value, 'Europe/Paris')).toThrow(/\+02:00/);
    }
  });

  it('accepts the minutes just outside a clock change', () => {
    const utc = (t: string) => engine.wallClockInTimezoneToUtc(t, 'Europe/Paris').toISOString();
    expect(utc('2026-03-29T01:59:59')).toBe('2026-03-29T00:59:59.000Z');
    expect(utc('2026-03-29T03:00:00')).toBe('2026-03-29T01:00:00.000Z');
    expect(utc('2026-10-25T01:59:59')).toBe('2026-10-24T23:59:59.000Z');
    expect(utc('2026-10-25T03:00:00')).toBe('2026-10-25T02:00:00.000Z');
  });

  it('applies the skipped and repeated rule everywhere a zone is used', () => {
    expect(() => engine.formatIso8601('2026-03-29T02:30:00', 'Europe/Paris')).toThrow(/does not exist/);
    expect(() => engine.parseFlexibleDateTime('2026-10-25T02:30:00', 'Europe/Paris')).toThrow(/twice/);
    expect(() => engine.calculateDurationBetween('2026-10-25T02:30:00', '2026-10-25T04:00:00', 'Europe/Paris')).toThrow(/twice/);
  });

  it('rejects impossible wall-clock values, values with an offset and dates alone', () => {
    for (const bad of ['2026-02-31T10:00:00', '2026-01-01T25:00:00', '2026-01-01T10:00:00Z', '2026-01-01T10:00:00+02:00', '2026-01-01', '1700000000', 'noon']) {
      expect(() => engine.convertTimezone(bad, 'Europe/Paris', 'UTC'), bad).toThrow();
    }
  });

  it('accepts only UTC and Region/City zone names', () => {
    for (const bad of ['EST', '+02:00', 'GMT', 'CET', 'Etc/GMT+5', 'SystemV/EST5', 'systemv/est5edt', 'Mars/Base', '', undefined as unknown as string]) {
      expect(() => engine.convertTimezone('2026-07-01T12:00:00', bad, 'UTC'), bad).toThrow(/time zone/i);
      expect(() => engine.convertTimezone('2026-07-01T12:00:00', 'UTC', bad), bad).toThrow(/time zone/i);
      expect(() => engine.getWorldClockSnapshot([bad]), bad).toThrow(/time zone/i);
    }
    for (const zone of engine.getSupportedTimezones()) expect(() => engine.assertTimeZone(zone), zone).not.toThrow();
  });

  it('keeps the seconds of old local-time offsets', () => {
    // Paris was 9 minutes 21 seconds ahead of UTC in 1900.
    expect(engine.wallClockInTimezoneToUtc('1900-01-01T12:00:00', 'Europe/Paris').toISOString()).toBe('1900-01-01T11:50:39.000Z');
    expect(engine.formatOffsetLabel(engine.getTimezoneOffsetMinutes(new Date('1900-01-01T00:00:00Z'), 'Europe/Paris'))).toBe('UTC+00:09:21');
  });

  it('returns an ISO date and time with the year for each world clock zone', () => {
    const snap = engine.getWorldClockSnapshot(['Europe/Paris', 'Asia/Tokyo', 'America/New_York'], new Date('2026-01-15T12:00:00Z'));
    expect(snap.map((z) => z.isoDateTime)).toEqual(['2026-01-15T13:00:00+01:00', '2026-01-15T21:00:00+09:00', '2026-01-15T07:00:00-05:00']);
  });
});

describe('durations', () => {
  it('measures real elapsed time across a clock change', () => {
    expect(engine.calculateDurationBetween('2026-03-29T01:00:00', '2026-03-29T04:00:00', 'Europe/Paris')).toMatchObject({
      totalHours: 2, formattedHms: '02:00:00', direction: 'forward'
    });
  });

  it('returns the direction when the end is earlier', () => {
    expect(engine.calculateDurationBetween('2026-01-02T00:00:00Z', '2026-01-01T00:00:00Z')).toMatchObject({ direction: 'backward', totalDays: 1 });
    expect(engine.calculateDurationBetween('2026-01-02T00:00:00Z', '2026-01-02T01:00:00+01:00')).toMatchObject({ direction: 'same', totalMs: 0 });
  });

  it('needs a time in both values and refuses a zone that no value needs', () => {
    expect(() => engine.calculateDurationBetween('2026-01-01', '2026-01-02', 'UTC')).toThrow(/time/i);
    expect(() => engine.calculateDurationBetween('2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z', 'Europe/Paris')).toThrow(/time zone/i);
    expect(() => engine.calculateDurationBetween('2026-01-01T00:00:00', '2026-01-02T00:00:00Z')).toThrow(/time zone/i);
  });

  it('keeps milliseconds', () => {
    expect(engine.calculateDurationBetween('2026-01-01T00:00:00.250Z', '2026-01-01T00:00:01.500Z')).toMatchObject({
      totalMs: 1250, totalSeconds: 1.25, seconds: 1, milliseconds: 250, formattedHms: '00:00:01.250'
    });
  });

  it('adds and subtracts HH:MM:SS values', () => {
    expect(engine.calculateTimeArithmetic([{ op: 'add', value: '02:30:00' }, { op: 'add', value: '01:45:30' }])).toMatchObject({ formattedHms: '04:15:30', totalSeconds: 15330 });
    expect(engine.calculateTimeArithmetic([{ op: 'add', value: '30:00:00' }, { op: 'sub', value: '31:00:00' }])).toMatchObject({ formattedHms: '-01:00:00', totalSeconds: -3600 });
  });

  it('accepts only HH:MM:SS, with minutes and seconds up to 59 and no sign', () => {
    for (const bad of ['', '02:30', '90', '01:60:00', '01:00:60', '-01:00:00', '+01:00:00', '01:00:00.5', '0x10:00:00', '1e2:00:00', '1:2:3:4']) {
      expect(() => engine.parseHmsDuration(bad), bad).toThrow(/HH:MM:SS/);
    }
    expect(() => engine.parseHmsDuration('99999999999999999:00:00')).toThrow(/too large/i);
  });

  it('rejects an empty list and an unknown operation', () => {
    expect(() => engine.calculateTimeArithmetic([])).toThrow(/at least one/i);
    expect(() => engine.calculateTimeArithmetic([{ op: 'subtract' as 'sub', value: '01:00:00' }])).toThrow(/"add" or "sub"/);
  });
});

describe('Unix timestamps', () => {
  it('converts the catalogue examples', () => {
    expect(engine.convertUnixTimestamp('1700000000', 'seconds').utcIso).toBe('2023-11-14T22:13:20.000Z');
    expect(engine.convertUnixTimestamp('1700000000000', 'milliseconds')).toMatchObject({ utcIso: '2023-11-14T22:13:20.000Z', seconds: 1700000000 });
  });

  it('keeps every digit of nanosecond and microsecond values', () => {
    expect(engine.convertUnixTimestamp('1700000000123456789', 'nanoseconds')).toMatchObject({
      seconds: 1700000000, milliseconds: 1700000000123, microseconds: '1700000000123456', nanoseconds: '1700000000123456789',
      utcIso: '2023-11-14T22:13:20.123Z', utcIsoExact: '2023-11-14T22:13:20.123456789Z'
    });
    expect(engine.convertUnixTimestamp('1700000000123456', 'microseconds').nanoseconds).toBe('1700000000123456000');
  });

  it('rounds times before 1970 down, the same in every field', () => {
    expect(engine.convertUnixTimestamp('-1', 'nanoseconds')).toMatchObject({
      seconds: -1, milliseconds: -1, microseconds: '-1', nanoseconds: '-1', utcIso: '1969-12-31T23:59:59.999Z', utcIsoExact: '1969-12-31T23:59:59.999999999Z'
    });
  });

  it('rejects dates, decimals, signs and other text', () => {
    for (const bad of ['2023-11-14', '1700000000.5', '1e9', '+5', '0x10', '12 000', '--5', '']) {
      expect(() => engine.convertUnixTimestamp(bad, 'seconds'), bad).toThrow(/digits/);
    }
  });

  it('rejects an unknown unit', () => {
    expect(() => engine.convertUnixTimestamp('5', 'minutes' as 'seconds')).toThrow(/unit/i);
  });

  it('rejects a result outside years 0001-9999 and suggests the fitting unit', () => {
    expect(() => engine.convertUnixTimestamp('1700000000000', 'seconds')).toThrow(/0001-9999.*milliseconds.*2023-11-14/);
    expect(() => engine.convertUnixTimestamp('9'.repeat(40), 'seconds')).toThrow(/0001-9999/);
    // Python: 9999-12-31T23:59:59Z is 253402300799, 0001-01-01T00:00:00Z is -62135596800.
    expect(engine.convertUnixTimestamp('253402300799', 'seconds').utcIso).toBe('9999-12-31T23:59:59.000Z');
    expect(() => engine.convertUnixTimestamp('253402300800', 'seconds')).toThrow(/0001-9999/);
    expect(engine.convertUnixTimestamp('-62135596800', 'seconds').utcIso).toBe('0001-01-01T00:00:00.000Z');
    expect(() => engine.convertUnixTimestamp('-62135596801', 'seconds')).toThrow(/0001-9999/);
  });
});

describe('relative time', () => {
  const now = Date.UTC(2026, 11, 28);
  const hour = 3_600_000;

  it('says the catalogue example in French', () => {
    expect(engine.formatRelativeTime(Date.UTC(2026, 11, 31), now, 'fr')).toMatchObject({ primary: 'dans 3 jours', diffSeconds: 259200 });
  });

  it('counts days instead of naming tomorrow or yesterday', () => {
    expect(engine.formatRelativeTime(now + 30 * hour, now, 'fr').primary).toBe('dans 1 jour');
    expect(engine.formatRelativeTime(now - 24 * hour, now, 'en').primary).toBe('1 day ago');
  });

  it('rejects an unsupported or malformed language', () => {
    expect(() => engine.formatRelativeTime(now, now, 'xx')).toThrow(/language/i);
    expect(() => engine.formatRelativeTime(now, now, 'not a language')).toThrow(/language/i);
  });

  it('marks rounded answers as approximate and keeps the exact difference', () => {
    expect(engine.formatRelativeTime(now + 45 * 24 * hour, now, 'en')).toMatchObject({ primary: 'in 2 months', approximate: true, diffSeconds: 3888000, breakdown: '45d' });
    expect(engine.formatRelativeTime(now + 30 * hour, now, 'en')).toMatchObject({ approximate: true, breakdown: '1d 6h' });
    expect(engine.formatRelativeTime(now + 72 * hour, now, 'en').approximate).toBe(false);
    expect(engine.formatRelativeTime(now + 400, now, 'en').approximate).toBe(true);
  });

  it('rounds past and future the same way', () => {
    expect(engine.formatRelativeTime(now + 36 * hour, now, 'en').primary).toBe('in 2 days');
    expect(engine.formatRelativeTime(now - 36 * hour, now, 'en').primary).toBe('2 days ago');
  });
});

describe('random values', () => {
  const numbers = (options: Partial<Parameters<typeof engine.generateRandomNumbers>[0]>) =>
    engine.generateRandomNumbers({ min: 1, max: 6, allowDuplicates: true, ...options });

  it('returns for a range above 2^32, within the range', () => {
    // In a child process, because the unfixed code never returns.
    const url = new URL('../../vendor/jellykit/engines/datetime-qr-random.ts', import.meta.url).href;
    const code = `const e = await import(${JSON.stringify(url)}); console.log(JSON.stringify(Array.from({ length: 50 }, () => e.cryptoRandomInt(0, 2 ** 40))));`;
    const out = execFileSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', timeout: 10_000 });
    const drawn: number[] = JSON.parse(out);
    expect(drawn.every((n) => Number.isInteger(n) && n >= 0 && n <= 2 ** 40)).toBe(true);
    // The chance that 50 draws all stay below 2^32 is (1/256)^50.
    expect(Math.max(...drawn)).toBeGreaterThan(2 ** 32);
  }, 15_000);

  it('includes both ends and nothing outside', () => {
    expect([...new Set(Array.from({ length: 500 }, () => engine.cryptoRandomInt(1, 6)))].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(engine.cryptoRandomInt(5, 5)).toBe(5);
    expect(engine.cryptoRandomInt(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER)).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('rejects reversed, fractional, unsafe and too wide bounds', () => {
    expect(() => engine.cryptoRandomInt(6, 1)).toThrow(/minimum.*maximum/i);
    expect(() => engine.cryptoRandomInt(1.5, 6)).toThrow(/whole/i);
    expect(() => engine.cryptoRandomInt(0, 2 ** 53)).toThrow(/whole/i);
    expect(() => engine.cryptoRandomInt(0, 2 ** 48 - 1)).toThrow(/apart/i);
    expect(engine.cryptoRandomInt(0, 2 ** 48 - 2)).toBeLessThanOrEqual(2 ** 48 - 2);
  });

  it('defaults to one whole number', () => {
    const drawn = numbers({});
    expect(drawn).toHaveLength(1);
    expect(Number.isInteger(drawn[0])).toBe(true);
  });

  it('rejects a minimum above the maximum', () => {
    expect(() => numbers({ min: 6, max: 1 })).toThrow(/minimum.*maximum/i);
  });

  it('rejects bounds with more decimals than asked for', () => {
    expect(() => numbers({ min: 1.5 })).toThrow(/decimals/i);
    expect(() => numbers({ min: 0.15, max: 1, decimals: 1 })).toThrow(/decimals/i);
    expect(() => numbers({ min: 0, max: 2 ** 53, decimals: 0 })).toThrow(/large/i);
    expect(() => numbers({ min: 0, max: 1e12, decimals: 6 })).toThrow(/large|apart/i);
  });

  it('names the decimals when they make the range too wide', () => {
    for (const allowDuplicates of [true, false]) {
      // 2^48 - 1 = 281474976710655, divided by 10^6.
      expect(() => numbers({ min: 0, max: 300_000_000, decimals: 6, allowDuplicates })).toThrow(/6 decimals.*281474976\.710655 apart.*fewer decimals/);
      expect(numbers({ min: 0, max: 281_474_976, decimals: 6, allowDuplicates })).toHaveLength(1);
    }
    expect(() => numbers({ min: 0, max: 2 ** 48 })).toThrow(/281474976710655 apart.*smaller range/);
  });

  it('rejects counts and decimals that are out of range or not whole', () => {
    for (const count of [0, 501, 2.5, NaN]) expect(() => numbers({ count }), String(count)).toThrow(/count/i);
    for (const decimals of [-1, 7, 1.5, NaN]) expect(() => numbers({ decimals }), String(decimals)).toThrow(/decimals/i);
    expect(() => numbers({ sortOrder: 'up' as 'asc' })).toThrow(/sort/i);
  });

  it('keeps decimal draws inside the range and on the asked decimals', () => {
    const drawn = numbers({ min: 0.07, max: 0.11, decimals: 2, count: 500 });
    expect([...new Set(drawn)].sort()).toEqual([0.07, 0.08, 0.09, 0.1, 0.11]);
  });

  it('gives every unique decimal, or an error when there are too few', () => {
    for (let i = 0; i < 20; i++) {
      expect(numbers({ min: 0, max: 1, decimals: 1, count: 11, allowDuplicates: false, sortOrder: 'asc' })).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]);
    }
    expect(() => numbers({ min: 0, max: 1, decimals: 1, count: 12, allowDuplicates: false })).toThrow(/12.*11/);
  });

  it('gives unique numbers from a wide range', () => {
    expect(new Set(numbers({ min: -1e12, max: 1e12, count: 500, allowDuplicates: false })).size).toBe(500);
  });

  it('rolls the catalogue example', () => {
    const roll = engine.rollDiceExpression('3d6+2');
    expect(roll.rolls).toHaveLength(3);
    expect(roll.rolls.every((r) => r >= 1 && r <= 6)).toBe(true);
    expect(roll).toMatchObject({ minPossible: 5, maxPossible: 20, total: roll.rolls.reduce((a, b) => a + b, 2) });
  });

  it('rejects a dice modifier that cannot be added exactly', () => {
    expect(() => engine.rollDiceExpression('1d6+9007199254740993')).toThrow(/modifier/i);
    expect(() => engine.rollDiceExpression('1d6+9007199254740991')).toThrow(/modifier/i);
    expect(() => engine.rollDiceExpression('1d6-9007199254740993')).toThrow(/modifier/i);
  });

  it('rejects several dice groups and digits separated by a space', () => {
    expect(() => engine.rollDiceExpression('2d6+1d4')).toThrow(/dice notation/);
    expect(() => engine.rollDiceExpression('1 2d6')).toThrow(/dice notation/);
    expect(() => engine.rollDiceExpression('2d1 0')).toThrow(/dice notation/);
    expect(engine.rollDiceExpression(' 2D6 + 1 ').expression).toBe('2d6+1');
  });

  it('rejects blank items and returns the others untrimmed', () => {
    for (const items of [['A', '  '], ['', 'B'], []]) expect(() => engine.pickRandomItems(items, 1)).toThrow(/item/i);
    expect(engine.pickRandomItems([' A '], 1)).toEqual([' A ']);
  });

  it('picks one item by default, shuffles the whole list, and rejects bad counts', () => {
    expect(engine.pickRandomItems(['A', 'B', 'C'])).toHaveLength(1);
    expect(engine.pickRandomItems(['A', 'B', 'C'], 3).sort()).toEqual(['A', 'B', 'C']);
    expect(engine.pickRandomItems(['A', 'B'], 200, true)).toHaveLength(200);
    for (const count of [0, 201, 1.5, NaN]) expect(() => engine.pickRandomItems(['A', 'B', 'C'], count, true), String(count)).toThrow(/count/i);
    expect(() => engine.pickRandomItems(['A', 'B'], 3)).toThrow(/3 unique/);
  });

  it('gives one name by default and rejects bad counts and styles', () => {
    // FIRST_NAMES_NEUTRAL, copied from the source list.
    const neutral = ['Avery', 'Rowan', 'Quinn', 'Jordan', 'Sage', 'Kai', 'Morgan', 'Ellis', 'Dakota', 'Reese', 'Taylor', 'Devon', 'Phoenix', 'River', 'Skyler', 'Emerson', 'Finley', 'Hayden', 'Remy', 'Blake'];
    expect(engine.generateRandomNames({})).toHaveLength(1);
    const names = engine.generateRandomNames({ count: 100, style: 'neutral', includeLastName: false });
    expect(names.every((n) => neutral.includes(n.fullName))).toBe(true);
    for (const count of [0, 101, 2.5, NaN]) expect(() => engine.generateRandomNames({ count }), String(count)).toThrow(/count/i);
    for (const style of ['female', 'toString']) expect(() => engine.generateRandomNames({ count: 1, style: style as 'any' })).toThrow(/style/i);
  });

  it('rejects bad colour counts and modes', () => {
    for (const count of [0, 25, 2.5, NaN]) expect(() => engine.generateRandomColors(count), String(count)).toThrow(/count/i);
    expect(() => engine.generateRandomColors(1, 'neon' as 'random')).toThrow(/mode/i);
  });

  it('gives pastel colours whose hex equals the rgb value', () => {
    for (const c of engine.generateRandomColors(24, 'pastel')) {
      expect(c.hex).toMatch(/^#[0-9A-F]{6}$/);
      expect([1, 3, 5].map((i) => parseInt(c.hex.slice(i, i + 2), 16))).toEqual([c.r, c.g, c.b]);
      expect(c.l).toBeGreaterThanOrEqual(75);
      expect(c.l).toBeLessThanOrEqual(90);
    }
  });
});
