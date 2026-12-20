import { describe, expect, it } from 'vitest';
import { call } from './helpers';

const result = async (operation: string, args: object) => {
  const answer = await call(operation, args);
  expect(answer.error).toBeUndefined();
  return answer.result as Record<string, any>;
};
const error = async (operation: string, args: object) => {
  const answer = await call(operation, args);
  expect(answer.result, JSON.stringify(args)).toBeUndefined();
  return answer.error!;
};

describe('add_to_date', () => {
  it('moves to the month end and says so', async () => {
    expect(await call('add_to_date', { start_date: '2026-01-31', months: 1 })).toMatchObject({
      result: { date: '2026-02-28', weekday: 'Saturday', days_moved: 28 },
      assumptions: [expect.stringContaining('no day 31')]
    });
  });
  it('adds years and months first, and subtracts negative amounts', async () => {
    const answer = await call('add_to_date', { start_date: '2024-02-29', years: 1, days: 1 });
    // 2025-02-28, then one day.
    expect(answer.result).toMatchObject({ date: '2025-03-01' });
    expect(answer.assumptions).toEqual([expect.stringContaining('first'), expect.stringContaining('no day 29')]);
    expect(await result('add_to_date', { start_date: '2026-03-01', days: -1 })).toMatchObject({ date: '2026-02-28', days_moved: -1 });
    expect(await result('add_to_date', { start_date: '2026-03-10', weeks: 2 })).toMatchObject({ date: '2026-03-24' });
  });
  it('refuses fractions, no amount, unreal dates and results out of range', async () => {
    expect((await error('add_to_date', { start_date: '2026-01-31', days: 1.5 })).message).toContain('integer');
    expect((await error('add_to_date', { start_date: '2026-01-31' })).message).toContain('at least one');
    expect((await error('add_to_date', { start_date: '2026-02-30', days: 1 })).message).toContain('start_date');
    expect((await error('add_to_date', { start_date: '31/01/2026', days: 1 })).fix).toContain('YYYY-MM-DD');
    expect((await error('add_to_date', { start_date: '0026-01-31', days: 1 })).message).toContain('0100');
    expect((await error('add_to_date', { start_date: '2026-01-31', years: 9000 })).message).toContain('9999');
  });
});

describe('calculate_age', () => {
  it('counts with month ends', async () => {
    expect(await result('calculate_age', { birth_date: '1990-01-31', as_of_date: '2026-03-01' })).toEqual({
      years: 36,
      months: 1,
      days: 1,
      total_days: 13178,
      birth_weekday: 'Wednesday',
      next_birthday: '2027-01-31',
      days_until_next_birthday: 336
    });
  });
  it('explains 29 February and the birthday itself', async () => {
    const leap = await call('calculate_age', { birth_date: '2000-02-29', as_of_date: '2026-02-28' });
    expect(leap).toMatchObject({ result: { years: 26, months: 0, days: 0, next_birthday: '2027-02-28' } });
    expect(leap.assumptions!.join(' ')).toMatch(/28 February.*a year later/);
    expect((await call('calculate_age', { birth_date: '1990-05-12', as_of_date: '2026-06-01' })).assumptions).toBeUndefined();
  });
  it('refuses a birth after the date and years below 100', async () => {
    expect((await error('calculate_age', { birth_date: '2026-01-02', as_of_date: '2026-01-01' })).message).toContain('after');
    expect((await error('calculate_age', { birth_date: '0090-01-01', as_of_date: '2026-01-01' })).message).toContain('birth_date');
    expect((await error('calculate_age', { birth_date: '1990-01-01' })).message).toContain('as_of_date');
  });
});

describe('date_difference', () => {
  it('counts days, and months with month ends', async () => {
    const answer = await call('date_difference', { start_date: '2025-01-31', end_date: '2025-03-01' });
    expect(answer.result).toMatchObject({ direction: 'forward', total_days: 29, total_days_inclusive: 30, years: 0, months: 1, days: 1 });
    expect(answer.assumptions!.join(' ')).toContain('not the later one');
  });
  it('says when the end is before the start', async () => {
    expect(await call('date_difference', { start_date: '2026-03-10', end_date: '2026-03-01' })).toMatchObject({ result: { direction: 'backward', total_days: 9 }, warnings: [expect.stringContaining('before')] });
  });
  it('counts weekdays from the start date, without the end date', async () => {
    // Friday 2026-03-06 to Monday 2026-03-09: Friday, Saturday and Sunday.
    expect(await result('date_difference', { start_date: '2026-03-06', end_date: '2026-03-09' })).toMatchObject({ weekdays: 1, weekend_days: 2 });
  });
  it('names the wrong date', async () => {
    expect((await error('date_difference', { start_date: '2026-01-01', end_date: '2026-13-01' })).message).toMatch(/^end_date/);
    expect((await error('date_difference', { start_date: '0099-01-01', end_date: '2026-01-01' })).message).toMatch(/^start_date/);
  });
});

describe('count_working_days', () => {
  const may = { start_date: '2026-05-01', end_date: '2026-05-31', include_end_date: true, weekend_days: ['saturday', 'sunday'] };
  it('counts May 2026 with and without the French holidays', async () => {
    expect(await result('count_working_days', { ...may, holidays: ['2026-05-01', '2026-05-08', '2026-05-14', '2026-05-25'] })).toMatchObject({ working_days: 17 });
    const bare = await call('count_working_days', { ...may, holidays: [] });
    expect(bare.result).toMatchObject({ working_days: 21 });
    expect(bare.assumptions!.join(' ')).toContain('none were given');
  });
  it('lists holidays that change nothing, and follows the weekend days given', async () => {
    const answer = await call('count_working_days', { ...may, holidays: ['2026-05-02', '2026-07-14', '2026-05-08', '2026-05-08'] });
    expect(answer.result).toMatchObject({ working_days: 20, holidays_left_out: ['2026-05-08'] });
    expect(answer.assumptions!.join(' ')).toContain('2026-05-02, 2026-07-14');
    // Five Sundays in May 2026.
    expect(await result('count_working_days', { ...may, weekend_days: ['sunday'], holidays: [] })).toMatchObject({ working_days: 26 });
  });
  it('states how the two ends count', async () => {
    const day = { ...may, start_date: '2026-05-04', end_date: '2026-05-05', holidays: [] };
    expect(await result('count_working_days', day)).toMatchObject({ working_days: 2 });
    expect(await call('count_working_days', { ...day, include_end_date: false })).toMatchObject({ result: { working_days: 1 }, assumptions: [expect.stringContaining('not counted'), expect.anything()] });
    expect(await call('count_working_days', { ...day, end_date: '2026-05-04', include_end_date: false })).toMatchObject({ result: { working_days: 0 }, assumptions: [expect.stringContaining('nothing to count'), expect.anything()] });
  });
  it('refuses a wrong holiday, reversed dates, unknown weekdays and missing choices', async () => {
    expect((await error('count_working_days', { ...may, holidays: ['2026-02-30'] })).message).toContain('2026-02-30');
    expect((await error('count_working_days', { ...may, end_date: '2026-04-01', holidays: [] })).message).toContain('before');
    expect((await error('count_working_days', { ...may, weekend_days: ['samedi'], holidays: [] })).message).toContain('saturday');
    expect((await error('count_working_days', may)).message).toContain('holidays');
  });
});

describe('iso_week_info', () => {
  it('gives the ISO week and its year', async () => {
    const answer = await call('iso_week_info', { date: '2027-01-01' });
    expect(answer.result).toMatchObject({ week: 53, week_year: 2026, weekday: 'Friday', week_start: '2026-12-28', week_end: '2027-01-03', day_of_year: 1, quarter: 1 });
    expect(answer.assumptions).toEqual([expect.stringContaining('Monday')]);
    expect((await error('iso_week_info', { date: '0050-01-01' })).message).toContain('0100');
  });
});

describe('duration_between', () => {
  it('counts the hours of a night with a clock change', async () => {
    expect(await result('duration_between', { start_datetime: '2026-03-29T01:00:00', end_datetime: '2026-03-29T04:00:00', time_zone: 'Europe/Paris' })).toMatchObject({
      direction: 'forward',
      duration: '02:00:00',
      total_hours: 2,
      total_seconds: 7200
    });
  });
  it('keeps the direction and rounds without noise', async () => {
    expect(await call('duration_between', { start_datetime: '2026-03-29T01:00:00Z', end_datetime: '2026-03-28T04:00:00.5+00:00' })).toMatchObject({
      result: { direction: 'backward', duration: '20:59:59.500', total_seconds: 75599.5, total_hours: 20.999861 },
      warnings: [expect.stringContaining('before')]
    });
  });
  it('lets an offset win, and says so', async () => {
    const answer = await call('duration_between', { start_datetime: '2026-07-01T10:00:00Z', end_datetime: '2026-07-01T14:00:00', time_zone: 'Europe/Paris' });
    expect(answer.result).toMatchObject({ total_hours: 2 });
    expect(answer.assumptions!.join(' ')).toContain('offset');
  });
  it('refuses what is unclear', async () => {
    const run = (start_datetime: string, end_datetime: string, time_zone?: string) => error('duration_between', { start_datetime, end_datetime, time_zone });
    expect((await run('2026-03-29T01:00:00', '2026-03-29T04:00:00')).message).toContain('time zone');
    expect((await run('2026-03-29', '2026-03-30', 'Europe/Paris')).fix).toContain('date_difference');
    expect((await run('03/04/2026 10:00', '2026-03-30T10:00', 'Europe/Paris')).message).toContain('ISO 8601');
    expect((await run('2026-02-30T10:00', '2026-03-30T10:00', 'Europe/Paris')).message).toContain('calendar');
    // Skipped, then repeated at a clock change.
    expect((await run('2026-03-29T02:30', '2026-03-29T04:00', 'Europe/Paris')).message).toContain('skips');
    expect((await run('2026-10-25T02:30', '2026-10-25T04:00', 'Europe/Paris')).message).toContain('twice');
    expect((await run('2026-03-29T01:00Z', '2026-03-29T04:00Z', 'Europe/Paris')).message).toContain('no effect');
    expect((await run('2026-03-29T01:00', '2026-03-29T04:00', 'CET')).message).toContain('Region/City');
  });
});

describe('add_subtract_durations', () => {
  it('adds and subtracts', async () => {
    expect(await result('add_subtract_durations', { entries: [{ op: 'add', duration: '02:30:00' }, { op: 'add', duration: '01:45:30' }] })).toEqual({ total: '04:15:30', total_seconds: 15330, total_hours: 4.258333 });
    expect(await result('add_subtract_durations', { entries: [{ op: 'add', duration: '01:00:00' }, { op: 'subtract', duration: '01:30:00' }] })).toEqual({ total: '-00:30:00', total_seconds: -1800, total_hours: -0.5 });
    expect(await result('add_subtract_durations', { entries: [{ op: 'add', duration: '35:00:00' }, { op: 'add', duration: '04:00:00' }] })).toMatchObject({ total: '39:00:00' });
  });
  it('accepts HH:MM:SS only', async () => {
    for (const duration of ['02:30', '', '-01:00:00', '01:75:00', '1h30']) expect((await error('add_subtract_durations', { entries: [{ op: 'add', duration }] })).message, duration).toContain('HH:MM:SS');
    expect((await error('add_subtract_durations', { entries: [] })).code).toBe('INVALID_INPUT');
    expect((await error('add_subtract_durations', { entries: [{ op: 'sub', duration: '01:00:00' }] })).message).toContain('subtract');
  });
});

describe('convert_time_zone', () => {
  it('converts a local time', async () => {
    expect(await result('convert_time_zone', { datetime: '2026-07-01T14:30:00', from_time_zone: 'Europe/Paris', to_time_zone: 'America/New_York' })).toEqual({
      datetime: '2026-07-01 08:30:00',
      time_zone: 'America/New_York',
      utc_offset: 'UTC-04:00',
      from_utc_offset: 'UTC+02:00',
      difference_hours: -6
    });
    expect(await result('convert_time_zone', { datetime: '2026-01-01T20:00', from_time_zone: 'UTC', to_time_zone: 'Asia/Kolkata' })).toMatchObject({ datetime: '2026-01-02 01:30:00', difference_hours: 5.5 });
  });
  it('refuses wrong times, offsets, abbreviations and clock changes', async () => {
    const run = (datetime: string, from_time_zone = 'Europe/Paris', to_time_zone = 'UTC') => error('convert_time_zone', { datetime, from_time_zone, to_time_zone });
    expect((await run('2026-02-31T10:00')).message).toContain('calendar');
    expect((await run('2026-02-03T25:00')).message).toContain('00-23');
    expect((await run('2026-07-01T14:30:00Z')).message).toContain('"UTC"');
    expect((await run('2026-07-01T14:30', 'EST')).message).toContain('Region/City');
    expect((await run('2026-07-01T14:30', 'Europe/Paris', '+02:00')).message).toContain('Region/City');
    expect((await run('2026-03-29T02:30')).message).toMatch(/skips.*00:30:00.*01:30:00/);
    expect((await run('2026-10-25T02:30')).message).toMatch(/twice.*00:30:00.*01:30:00/);
  });
});

describe('time_in_zones', () => {
  it('gives the date and time of each zone', async () => {
    const { zones } = await result('time_in_zones', { time_zones: ['Europe/Paris', 'Asia/Tokyo', 'America/New_York'], at_datetime: '2026-01-15T12:00:00Z' });
    expect(zones.map(({ datetime }: { datetime: string }) => datetime)).toEqual(['2026-01-15T13:00:00+01:00', '2026-01-15T21:00:00+09:00', '2026-01-15T07:00:00-05:00']);
  });
  it('uses the current time by default and says so', async () => {
    const before = Date.now() - 1000;
    const answer = await call('time_in_zones', { time_zones: ['UTC'] });
    expect(Date.parse((answer.result as { at_utc: string }).at_utc)).toBeGreaterThanOrEqual(before);
    expect(answer.assumptions).toEqual([expect.stringContaining('current time')]);
  });
  it('refuses unknown zones and a time without offset', async () => {
    for (const time_zones of [[], [''], ['Paris'], ['EST']]) expect((await error('time_in_zones', { time_zones })).code).toBe('INVALID_INPUT');
    expect((await error('time_in_zones', { time_zones: ['UTC'], at_datetime: '2026-01-15T12:00:00' })).message).toContain('offset');
    expect((await error('time_in_zones', { time_zones: ['UTC'], at_datetime: '2026-01-15' })).message).toContain('offset');
  });
});

describe('format_datetime', () => {
  it('gives the usual forms', async () => {
    expect(await result('format_datetime', { datetime: '2026-12-07T15:30:00Z' })).toEqual({
      utc_iso: '2026-12-07T15:30:00.000Z',
      unix_seconds: 1796657400,
      unix_milliseconds: 1796657400000,
      week_date: '2026-W50-1',
      ordinal_date: '2026-341',
      rfc2822: 'Mon, 07 Dec 2026 15:30:00 GMT'
    });
  });
  it('takes week and day from the local date when a zone is given', async () => {
    // Midnight in Paris is still the Sunday before in UTC.
    const answer = await call('format_datetime', { datetime: '2026-12-07', time_zone: 'Europe/Paris' });
    expect(answer.result).toMatchObject({ utc_iso: '2026-12-06T23:00:00.000Z', local_iso: '2026-12-07T00:00:00+01:00', week_date: '2026-W50-1', ordinal_date: '2026-341' });
    expect(answer.assumptions!.join(' ')).toMatch(/00:00 in Europe\/Paris.*date in Europe\/Paris/);
  });
  it('lets an offset win, and refuses a time without zone or offset', async () => {
    const answer = await call('format_datetime', { datetime: '2026-07-01T12:00:00+05:00', time_zone: 'Europe/Paris' });
    expect(answer.result).toMatchObject({ local_iso: '2026-07-01T09:00:00+02:00' });
    expect(answer.assumptions!.join(' ')).toContain('offset');
    expect((await error('format_datetime', { datetime: '2026-07-01T12:00:00' })).message).toContain('time zone');
    expect((await error('format_datetime', { datetime: '2026-02-30T12:00:00Z' })).message).toContain('calendar');
    expect((await error('format_datetime', { datetime: '2026-03-29T02:30', time_zone: 'Europe/Paris' })).message).toContain('skips');
    expect((await error('format_datetime', { datetime: '9999-12-31T23:30:00Z', time_zone: 'Asia/Tokyo' })).message).toContain('9999');
  });
});

describe('unix_timestamp_to_date', () => {
  it('reads seconds, milliseconds and all digits of nanoseconds', async () => {
    expect(await result('unix_timestamp_to_date', { timestamp: '1700000000', unit: 'seconds' })).toEqual({ utc_iso: '2023-11-14T22:13:20.000Z', unix_seconds: 1700000000 });
    expect(await result('unix_timestamp_to_date', { timestamp: '1700000000000', unit: 'milliseconds' })).toEqual({ utc_iso: '2023-11-14T22:13:20.000Z', unix_seconds: 1700000000 });
    expect(await result('unix_timestamp_to_date', { timestamp: '1700000000123456789', unit: 'nanoseconds' })).toMatchObject({ utc_iso: '2023-11-14T22:13:20.123456789Z' });
    expect(await result('unix_timestamp_to_date', { timestamp: '-1', unit: 'seconds' })).toMatchObject({ utc_iso: '1969-12-31T23:59:59.000Z' });
  });
  it('refuses numbers, decimals, dates, no unit and the wrong unit', async () => {
    expect((await error('unix_timestamp_to_date', { timestamp: 1700000000, unit: 'seconds' })).message).toContain('string');
    for (const timestamp of ['1.5', '2026-01-01', '']) expect((await error('unix_timestamp_to_date', { timestamp, unit: 'seconds' })).message).toContain('digits');
    expect((await error('unix_timestamp_to_date', { timestamp: '1700000000' })).message).toContain('unit');
    expect((await error('unix_timestamp_to_date', { timestamp: '1700000000000', unit: 'seconds' })).message).toContain('milliseconds');
  });
});

describe('relative_time', () => {
  it('says the gap in words', async () => {
    expect(await result('relative_time', { target_datetime: '2026-12-31T00:00:00Z', reference_datetime: '2026-12-28T00:00:00Z', language: 'fr' })).toMatchObject({ wording: 'dans 3 jours', direction: 'future', diff_seconds: 259200 });
    // 26 hours is "in 1 day", never "tomorrow".
    expect(await call('relative_time', { target_datetime: '2026-12-29T02:00:00Z', reference_datetime: '2026-12-28T00:00:00Z', language: 'en' })).toMatchObject({ result: { wording: 'in 1 day', breakdown: '1d 2h' }, assumptions: [expect.stringContaining('rounded')] });
    expect(await result('relative_time', { target_datetime: '2026-12-28', reference_datetime: '2026-12-31', language: 'fr', time_zone: 'Europe/Paris' })).toMatchObject({ wording: 'il y a 3 jours', direction: 'past', diff_seconds: -259200 });
  });
  it('counts whole days between dates alone, also over a clock change', async () => {
    // Midnight to midnight in Paris is 23 hours that day.
    const days = { target_datetime: '2026-03-30', reference_datetime: '2026-03-29', language: 'fr' };
    const answer = await call('relative_time', { ...days, time_zone: 'Europe/Paris' });
    expect(answer).toMatchObject({ result: { wording: 'dans 1 jour', diff_seconds: 86400 }, assumptions: [expect.stringMatching(/whole days.*time_zone/)] });
    expect(await result('relative_time', days)).toMatchObject({ wording: 'dans 1 jour' });
    expect((await error('relative_time', { ...days, time_zone: 'Paris' })).message).toContain('Region/City');
    expect((await error('relative_time', { ...days, reference_datetime: '2026-03-29T12:00' })).message).toContain('time zone');
  });
  it('refuses an unknown language and a zone without use', async () => {
    const times = { target_datetime: '2026-12-31T00:00:00Z', reference_datetime: '2026-12-28T00:00:00Z' };
    for (const language of ['french', 'fr_FR', '']) expect((await error('relative_time', { ...times, language })).message).toContain('language');
    expect((await error('relative_time', { ...times, language: 'fr', time_zone: 'Europe/Paris' })).message).toContain('no effect');
    expect((await error('relative_time', { ...times, target_datetime: '2026-12-31T00:00:00', language: 'fr' })).message).toContain('time zone');
  });
});
