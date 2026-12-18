// Expected values come from Python 3.12 (datetime, zoneinfo, dateutil) or hand calculation.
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
