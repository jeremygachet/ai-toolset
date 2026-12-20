// ============================================================================
// 1. DATE / TIME / TIMEZONE ENGINE
// ============================================================================

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday'
] as const;

export function pad2(n: number): string {
  return String(Math.trunc(Math.abs(n))).padStart(2, '0');
}

export function pad4(n: number): string {
  const sign = n < 0 ? '-' : '';
  return `${sign}${String(Math.trunc(Math.abs(n))).padStart(4, '0')}`;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Like new Date(Date.UTC(...)), but years 0-99 stay as they are instead of becoming 1900-1999. */
function utcDate(year: number, monthIndex: number, day: number, hour = 0, minute = 0, second = 0, ms = 0): Date {
  const date = new Date(0);
  date.setUTCFullYear(year, monthIndex, day);
  date.setUTCHours(hour, minute, second, ms);
  return date;
}

export function daysInMonth(year: number, month1Based: number): number {
  return utcDate(year, month1Based, 0).getUTCDate();
}

export function parseDateYmd(value: string): { year: number; month: number; day: number } {
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    throw new Error('Date must use YYYY-MM-DD format.');
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new Error('Invalid calendar date.');
  }
  if (year < 100) {
    throw new Error('The year must be from 0100 to 9999. Write all four digits, for example 1950.');
  }
  return { year, month, day };
}

export function toYmdUtc(date: Date): string {
  return `${pad4(date.getUTCFullYear())}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

export function ymdToUtcDate(ymd: string): Date {
  const { year, month, day } = parseDateYmd(ymd);
  return utcDate(year, month - 1, day);
}

export interface IsoDateTime {
  date: Date;
  /** False for a date alone, which is read as midnight in the given time zone. */
  hasTime: boolean;
  /** True when the value has no offset, so the given time zone decided the instant. */
  usedTimeZone: boolean;
}

const ISO_DATE_TIME =
  /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|[+-]\d{2}:\d{2})?)?$/;

/** Splits a strict ISO 8601 value. `localMs` is its clock reading, written as if it were UTC. */
function readIsoDateTime(input: string): { localMs: number; hasTime: boolean; offset: string | undefined } {
  const match = ISO_DATE_TIME.exec(input.trim());
  if (!match) {
    throw new Error(
      `"${input}" is not an ISO 8601 date and time. Use YYYY-MM-DDTHH:MM:SS, with Z or an offset such as +02:00 if it has one.`
    );
  }
  const { year, month, day } = parseDateYmd(match[1]);
  const [hour, minute, second] = [match[2], match[3], match[4]].map((part) => Number(part ?? '0'));
  if (hour > 23 || minute > 59 || second > 59) {
    throw new Error('Hours must be 00-23, minutes and seconds 00-59. For 24:00 use 00:00 of the next day.');
  }
  const fraction = match[5] ?? '';
  if (/[^0]/.test(fraction.slice(3))) {
    throw new Error('Times are exact to the millisecond. Give at most 3 digits after the seconds.');
  }
  const ms = Number(fraction.slice(0, 3).padEnd(3, '0'));
  return {
    localMs: utcDate(year, month - 1, day, hour, minute, second, ms).getTime(),
    hasTime: match[2] !== undefined,
    offset: match[6]
  };
}

/**
 * Reads strict ISO 8601. An offset in the value wins; without one, `timeZone` is needed.
 * Nothing is taken from the time zone of the machine.
 */
export function parseIsoDateTime(input: string, timeZone?: string): IsoDateTime {
  const { localMs, hasTime, offset } = readIsoDateTime(input);
  if (offset === undefined) {
    if (timeZone === undefined) {
      throw new Error(`"${input}" has no UTC offset. Give a time zone, or write a time with Z or an offset such as +02:00.`);
    }
    return { date: localToUtc(localMs, timeZone), hasTime, usedTimeZone: true };
  }
  let offsetMinutes = 0;
  if (offset !== 'Z') {
    const hours = Number(offset.slice(1, 3));
    const minutes = Number(offset.slice(4));
    if (hours > 23 || minutes > 59) throw new Error(`The UTC offset ${offset} does not exist.`);
    offsetMinutes = (hours * 60 + minutes) * (offset[0] === '-' ? -1 : 1);
  }
  return { date: new Date(localMs - offsetMinutes * 60_000), hasTime, usedTimeZone: false };
}

export function parseFlexibleDateTime(input: string, timeZone?: string): Date {
  return parseIsoDateTime(input, timeZone).date;
}

export interface AddDaysResult {
  resultDate: string;
  resultIso: string;
  weekday: string;
  isoWeek: number;
  isoYear: number;
  dayOfYear: number;
  totalDaysOffset: number;
  /** True when the start day does not exist in the target month and its last day was used. */
  movedToMonthEnd: boolean;
}

export function addSubtractDate(
  startYmd: string,
  operation: 'add' | 'subtract',
  delta: { years?: number; months?: number; weeks?: number; days?: number }
): AddDaysResult {
  const { year, month, day } = parseDateYmd(startYmd);
  if (operation !== 'add' && operation !== 'subtract') {
    throw new Error('The operation must be "add" or "subtract".');
  }
  const mult = operation === 'subtract' ? -1 : 1;
  const amount = (unit: 'years' | 'months' | 'weeks' | 'days'): number => {
    const value = delta[unit] ?? 0;
    if (!Number.isSafeInteger(value)) throw new Error(`${unit} must be a whole number.`);
    return value * mult;
  };
  const years = amount('years');
  const months = amount('months');
  const weeks = amount('weeks');
  const days = amount('days');

  const targetMonthIndex = year * 12 + (month - 1) + years * 12 + months;
  const targetYear = Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12 + 1;
  const clampedDay = Math.min(day, daysInMonth(targetYear, targetMonth));

  const baseUtc = utcDate(targetYear, targetMonth - 1, clampedDay);
  baseUtc.setUTCDate(baseUtc.getUTCDate() + weeks * 7 + days);
  const resultYear = baseUtc.getUTCFullYear();
  if (!(resultYear >= 100 && resultYear <= 9999)) {
    throw new Error('The result falls outside years 0100-9999. Use smaller amounts.');
  }

  const startUtc = ymdToUtcDate(startYmd);
  const totalDaysOffset = Math.round((baseUtc.getTime() - startUtc.getTime()) / 86_400_000);
  const weekInfo = getIsoWeekInfo(toYmdUtc(baseUtc));

  return {
    resultDate: toYmdUtc(baseUtc),
    resultIso: baseUtc.toISOString(),
    weekday: WEEKDAY_NAMES[baseUtc.getUTCDay()],
    isoWeek: weekInfo.isoWeek,
    isoYear: weekInfo.isoYear,
    dayOfYear: weekInfo.dayOfYear,
    totalDaysOffset,
    movedToMonthEnd: clampedDay !== day
  };
}

/** Whole years and months from the earlier date, with month-end clamping, then the remaining days. */
function calendarSpan(earlierYmd: string, laterYmd: string): { years: number; months: number; days: number } {
  const e = parseDateYmd(earlierYmd);
  const l = parseDateYmd(laterYmd);
  let total = (l.year - e.year) * 12 + l.month - e.month;
  const anchor = (): Date => {
    const monthIndex = e.year * 12 + e.month - 1 + total;
    const y = Math.floor(monthIndex / 12);
    const m = monthIndex % 12;
    return utcDate(y, m, Math.min(e.day, daysInMonth(y, m + 1)));
  };
  const end = ymdToUtcDate(laterYmd).getTime();
  if (anchor().getTime() > end) total -= 1;
  return {
    years: Math.floor(total / 12),
    months: total % 12,
    days: Math.round((end - anchor().getTime()) / 86_400_000)
  };
}

export interface AgeResult {
  years: number;
  months: number;
  days: number;
  totalDays: number;
  totalWeeks: number;
  totalHours: number;
  totalMinutes: number;
  birthWeekday: string;
  nextBirthdayDate: string;
  daysUntilNextBirthday: number;
}

export function calculateAge(birthYmd: string, asOfYmd: string): AgeResult {
  const birth = parseDateYmd(birthYmd);
  const asOf = parseDateYmd(asOfYmd);
  const birthUtc = ymdToUtcDate(birthYmd);
  const asOfUtc = ymdToUtcDate(asOfYmd);

  if (birthUtc.getTime() > asOfUtc.getTime()) {
    throw new Error('Birth date cannot be after the target reference date.');
  }

  const { years, months, days } = calendarSpan(birthYmd, asOfYmd);

  const totalDays = Math.round((asOfUtc.getTime() - birthUtc.getTime()) / 86_400_000);

  let nextBdayYear = asOf.year;
  const makeBday = (yr: number): Date => {
    const bDay = birth.month === 2 && birth.day === 29 && !isLeapYear(yr) ? 28 : birth.day;
    return utcDate(yr, birth.month - 1, bDay);
  };
  let nextBdayUtc = makeBday(nextBdayYear);
  if (nextBdayUtc.getTime() <= asOfUtc.getTime()) {
    nextBdayYear += 1;
    nextBdayUtc = makeBday(nextBdayYear);
  }

  const daysUntilNextBirthday = Math.round(
    (nextBdayUtc.getTime() - asOfUtc.getTime()) / 86_400_000
  );

  return {
    years,
    months,
    days,
    totalDays,
    totalWeeks: Math.floor(totalDays / 7),
    totalHours: totalDays * 24,
    totalMinutes: totalDays * 1440,
    birthWeekday: WEEKDAY_NAMES[birthUtc.getUTCDay()],
    nextBirthdayDate: toYmdUtc(nextBdayUtc),
    daysUntilNextBirthday
  };
}

export interface DateDifferenceResult {
  direction: 'forward' | 'backward' | 'same';
  years: number;
  months: number;
  days: number;
  /** Days from start to end, without the end date. */
  totalDays: number;
  /** The same count with the end date included. */
  totalDaysInclusive: number;
  totalWeeks: number;
  remainderDays: number;
  totalHours: number;
  totalMinutes: number;
  totalSeconds: number;
  weekdaysCount: number;
  weekendDaysCount: number;
}

export function calculateDateDifference(startYmd: string, endYmd: string): DateDifferenceResult {
  const startUtc = ymdToUtcDate(startYmd);
  const endUtc = ymdToUtcDate(endYmd);
  const diffMs = endUtc.getTime() - startUtc.getTime();
  const direction: DateDifferenceResult['direction'] =
    diffMs > 0 ? 'forward' : diffMs < 0 ? 'backward' : 'same';

  const earlierYmd = diffMs >= 0 ? startYmd : endYmd;
  const laterYmd = diffMs >= 0 ? endYmd : startYmd;
  const { years, months, days } = calendarSpan(earlierYmd, laterYmd);

  const totalDays = Math.round(Math.abs(diffMs) / 86_400_000);
  const totalWeeks = Math.floor(totalDays / 7);
  const remainderDays = totalDays % 7;

  // Compute weekday/weekend counts mathematically without slow long-range loops
  const startDow = ymdToUtcDate(earlierYmd).getUTCDay();
  const fullWeeks = Math.floor(totalDays / 7);
  let weekendDaysCount = fullWeeks * 2;
  let weekdaysCount = fullWeeks * 5;
  for (let i = 0; i < totalDays % 7; i++) {
    const dow = (startDow + i) % 7;
    if (dow === 0 || dow === 6) weekendDaysCount += 1;
    else weekdaysCount += 1;
  }

  return {
    direction,
    years,
    months,
    days,
    totalDays,
    totalDaysInclusive: totalDays + 1,
    totalWeeks,
    remainderDays,
    totalHours: totalDays * 24,
    totalMinutes: totalDays * 1440,
    totalSeconds: totalDays * 86400,
    weekdaysCount,
    weekendDaysCount
  };
}

export interface WorkingDaysResult {
  workingDays: number;
  totalCalendarDays: number;
  weekendDays: number;
  holidayDaysExcluded: number;
  matchedHolidays: string[];
}

export function calculateWorkingDays(
  startYmd: string,
  endYmd: string,
  options?: {
    weekendDays?: number[]; // 0=Sun..6=Sat, default [0, 6]
    holidays?: string[];
    includeEndDate?: boolean;
  }
): WorkingDaysResult {
  const startUtc = ymdToUtcDate(startYmd);
  const endUtc = ymdToUtcDate(endYmd);
  if (endUtc.getTime() < startUtc.getTime()) {
    throw new Error('The end date is before the start date. Swap the two dates.');
  }
  const earlier = startUtc;
  const later = endUtc;

  const weekendSet = new Set(options?.weekendDays ?? [0, 6]);
  for (const weekday of weekendSet) {
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
      throw new Error(`Unknown weekend day ${weekday}. Use 0 (Sunday) to 6 (Saturday).`);
    }
  }
  const includeEndDate = options?.includeEndDate ?? true;

  const holidaySet = new Set<string>();
  for (const h of options?.holidays ?? []) {
    try {
      holidaySet.add(toYmdUtc(ymdToUtcDate(h)));
    } catch {
      throw new Error(`Invalid holiday "${h}". Use a real date as YYYY-MM-DD.`);
    }
  }

  const totalCalendarDays =
    Math.round((later.getTime() - earlier.getTime()) / 86_400_000) + (includeEndDate ? 1 : 0);

  if (totalCalendarDays <= 0) {
    return {
      workingDays: 0,
      totalCalendarDays: 0,
      weekendDays: 0,
      holidayDaysExcluded: 0,
      matchedHolidays: []
    };
  }

  const startDow = earlier.getUTCDay();
  const fullWeeks = Math.floor(totalCalendarDays / 7);
  let weekendDays = fullWeeks * weekendSet.size;
  for (let i = 0; i < totalCalendarDays % 7; i++) {
    if (weekendSet.has((startDow + i) % 7)) {
      weekendDays += 1;
    }
  }

  const earlierMs = earlier.getTime();
  const limitMs = later.getTime() + (includeEndDate ? 0 : -86_400_000);
  const matchedHolidays: string[] = [];

  for (const h of holidaySet) {
    const hUtc = ymdToUtcDate(h);
    const ms = hUtc.getTime();
    if (ms >= earlierMs && ms <= limitMs && !weekendSet.has(hUtc.getUTCDay())) {
      matchedHolidays.push(h);
    }
  }
  matchedHolidays.sort();

  const workingDays = Math.max(0, totalCalendarDays - weekendDays - matchedHolidays.length);

  return {
    workingDays,
    totalCalendarDays,
    weekendDays,
    holidayDaysExcluded: matchedHolidays.length,
    matchedHolidays
  };
}

export interface IsoWeekInfo {
  date: string;
  isoWeek: number;
  isoYear: number;
  isoWeekday: number; // 1=Mon..7=Sun
  weekdayName: string;
  dayOfYear: number;
  daysInYear: number;
  quarter: number;
  leapYear: boolean;
  weekStart: string;
  weekEnd: string;
  weeksInIsoYear: number;
}

export function getIsoWeeksInYear(isoYear: number): number {
  const jan1 = utcDate(isoYear, 0, 1).getUTCDay();
  const dec31 = utcDate(isoYear, 11, 31).getUTCDay();
  // ISO year has 53 weeks if Jan 1 or Dec 31 is Thursday (4)
  return jan1 === 4 || dec31 === 4 ? 53 : 52;
}

export function getIsoWeekInfo(ymd: string): IsoWeekInfo {
  const { year, month, day } = parseDateYmd(ymd);
  const utc = utcDate(year, month - 1, day);
  const isoWeekday = utc.getUTCDay() === 0 ? 7 : utc.getUTCDay();

  // Move to Thursday of current ISO week
  const thursday = new Date(utc.getTime());
  thursday.setUTCDate(utc.getUTCDate() + (4 - isoWeekday));
  const isoYear = thursday.getUTCFullYear();
  const yearStart = utcDate(isoYear, 0, 1);
  const isoWeek = Math.ceil(((thursday.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);

  const calYearStart = utcDate(year, 0, 1);
  const dayOfYear = Math.floor((utc.getTime() - calYearStart.getTime()) / 86_400_000) + 1;

  const weekStart = new Date(utc.getTime());
  weekStart.setUTCDate(utc.getUTCDate() - (isoWeekday - 1));
  const weekEnd = new Date(weekStart.getTime());
  weekEnd.setUTCDate(weekStart.getUTCDate() + 6);

  return {
    date: toYmdUtc(utc),
    isoWeek,
    isoYear,
    isoWeekday,
    weekdayName: WEEKDAY_NAMES[utc.getUTCDay()],
    dayOfYear,
    daysInYear: isLeapYear(year) ? 366 : 365,
    quarter: Math.floor((month - 1) / 3) + 1,
    leapYear: isLeapYear(year),
    weekStart: toYmdUtc(weekStart),
    weekEnd: toYmdUtc(weekEnd),
    weeksInIsoYear: getIsoWeeksInYear(isoYear)
  };
}

export interface Iso8601Result {
  utcIso: string;
  utcNoMs: string;
  utcBasic: string;
  /** Local form in the given time zone; null when no zone is given. */
  localOffsetIso: string | null;
  dateOnly: string;
  timeOnlyUtc: string;
  weekDate: string;
  ordinalDate: string;
  rfc2822: string;
  unixSeconds: number;
  unixMilliseconds: number;
}

/** `timeZone` reads a value without offset and sets the zone of the local form. */
export function formatIso8601(input: Date | string, timeZone?: string): Iso8601Result {
  const d = typeof input === 'string' ? parseFlexibleDateTime(input, timeZone) : input;
  if (!Number.isFinite(d.getTime())) {
    throw new Error('Invalid date provided.');
  }
  if (d.getUTCFullYear() < 100 || d.getUTCFullYear() > 9999) {
    throw new Error('In UTC, this time falls outside years 0100-9999, so it has no week or ordinal date. Use a time inside these years.');
  }

  const utcIso = d.toISOString();
  const utcNoMs = utcIso.replace(/\.\d{3}Z$/, 'Z');
  const utcBasic = utcNoMs.replace(/[-:]/g, '');

  const localOffsetIso = timeZone === undefined ? null : localIsoInZone(d, timeZone);

  const dateOnly = toYmdUtc(d);
  const timeOnlyUtc = utcNoMs.slice(11, 19);
  const weekInfo = getIsoWeekInfo(dateOnly);
  const weekDate = `${pad4(weekInfo.isoYear)}-W${pad2(weekInfo.isoWeek)}-${weekInfo.isoWeekday}`;
  const ordinalDate = `${pad4(d.getUTCFullYear())}-${String(weekInfo.dayOfYear).padStart(3, '0')}`;

  return {
    utcIso,
    utcNoMs,
    utcBasic,
    localOffsetIso,
    dateOnly,
    timeOnlyUtc,
    weekDate,
    ordinalDate,
    rfc2822: d.toUTCString(),
    unixSeconds: Math.floor(d.getTime() / 1000),
    unixMilliseconds: d.getTime()
  };
}

export type TimestampUnit = 'auto' | 'seconds' | 'milliseconds' | 'microseconds' | 'nanoseconds';

export interface UnixTimestampResult {
  detectedUnit: Exclude<TimestampUnit, 'auto'>;
  seconds: number;
  milliseconds: number;
  microseconds: string;
  nanoseconds: string;
  utcIso: string;
  /** Like utcIso, with all digits of a microsecond or nanosecond value. */
  utcIsoExact: string;
  utcFormatted: string;
  localFormatted: string;
  relative: string;
}

const NANOSECONDS_PER_UNIT = {
  seconds: 1_000_000_000n,
  milliseconds: 1_000_000n,
  microseconds: 1000n,
  nanoseconds: 1n
} as const;

const FIRST_TIMESTAMP_NS = BigInt(utcDate(1, 0, 1).getTime()) * 1_000_000n;
const END_TIMESTAMP_NS = BigInt(Date.UTC(10000, 0, 1)) * 1_000_000n;

function isInTimestampRange(ns: bigint): boolean {
  return ns >= FIRST_TIMESTAMP_NS && ns < END_TIMESTAMP_NS;
}

/** BigInt division rounded down, also for negative values. */
function floorDivide(value: bigint, divisor: bigint): bigint {
  const quotient = value / divisor;
  return value % divisor < 0n ? quotient - 1n : quotient;
}

export function convertUnixTimestamp(
  rawValue: string,
  unit: TimestampUnit = 'auto',
  referenceNowMs = Date.now()
): UnixTimestampResult {
  const trimmed = rawValue.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    throw new Error('A Unix timestamp is digits only, with an optional leading minus. To convert a date, format it instead.');
  }
  const value = BigInt(trimmed);

  let detectedUnit: Exclude<TimestampUnit, 'auto'>;
  if (unit === 'auto') {
    const abs = value < 0n ? -value : value;
    if (abs >= 10n ** 17n) detectedUnit = 'nanoseconds';
    else if (abs >= 10n ** 14n) detectedUnit = 'microseconds';
    else if (abs >= 10n ** 11n) detectedUnit = 'milliseconds';
    else detectedUnit = 'seconds';
  } else if (Object.hasOwn(NANOSECONDS_PER_UNIT, unit)) {
    detectedUnit = unit;
  } else {
    throw new Error(`Unknown unit "${unit}". Use seconds, milliseconds, microseconds or nanoseconds.`);
  }

  const ns = value * NANOSECONDS_PER_UNIT[detectedUnit];
  if (!isInTimestampRange(ns)) {
    const fitting = Object.entries(NANOSECONDS_PER_UNIT)
      .filter(([, factor]) => isInTimestampRange(value * factor))
      .map(([name, factor]) => {
        const date = new Date(Number(floorDivide(value * factor, 1_000_000n)));
        return `${name} would give ${toYmdUtc(date)}`;
      });
    throw new Error(
      `Read as ${detectedUnit}, this timestamp falls outside years 0001-9999. ${
        fitting.length > 0 ? `Check the unit: ${fitting.join(', ')}.` : 'Check the number of digits.'
      }`
    );
  }
  const ms = Number(floorDivide(ns, 1_000_000n));
  const subMs = ns - BigInt(ms) * 1_000_000n;
  const d = new Date(ms);

  const utcFormatted = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    dateStyle: 'full',
    timeStyle: 'long'
  }).format(d);

  const localFormatted = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'full',
    timeStyle: 'long'
  }).format(d);

  const rel = formatRelativeTime(d.getTime(), referenceNowMs, 'en');

  return {
    detectedUnit,
    seconds: Math.floor(ms / 1000),
    milliseconds: ms,
    microseconds: `${floorDivide(ns, 1000n)}`,
    nanoseconds: `${ns}`,
    utcIso: d.toISOString(),
    utcIsoExact: subMs === 0n ? d.toISOString() : d.toISOString().replace('Z', `${String(subMs).padStart(6, '0')}Z`),
    utcFormatted,
    localFormatted,
    relative: rel.primary
  };
}

export interface RelativeTimeResult {
  primary: string;
  short: string;
  narrow: string;
  direction: 'past' | 'future' | 'now';
  diffSeconds: number;
  /** True when the wording is rounded. Months count as 30 days and years as 365, so they always are. */
  approximate: boolean;
  breakdown: string;
}

export function formatRelativeTime(
  targetMs: number,
  referenceMs = Date.now(),
  locale = 'en'
): RelativeTimeResult {
  const diffMs = targetMs - referenceMs;
  // Rounds the size, not the signed value, so that past and future agree. "+ 0" avoids -0.
  const roundSigned = (n: number): number => Math.sign(n) * Math.round(Math.abs(n)) + 0;
  const diffSeconds = roundSigned(diffMs / 1000);
  const absSeconds = Math.abs(diffSeconds);

  let supported: string[] = [];
  try {
    supported = Intl.RelativeTimeFormat.supportedLocalesOf(locale);
  } catch {
    // Malformed tag: reported below.
  }
  if (supported.length === 0) {
    throw new Error(`The language "${locale}" is not supported. Use a language tag such as "en" or "fr".`);
  }
  // "always", because "auto" calls 24 to 36 hours "tomorrow" whatever the calendar day is.
  const rtfLong = new Intl.RelativeTimeFormat(locale, { numeric: 'always', style: 'long' });
  const rtfShort = new Intl.RelativeTimeFormat(locale, { numeric: 'always', style: 'short' });
  const rtfNarrow = new Intl.RelativeTimeFormat(locale, { numeric: 'always', style: 'narrow' });

  let value: number;
  let unit: Intl.RelativeTimeFormatUnit;
  let unitSeconds = 1;

  if (absSeconds < 60) {
    value = diffSeconds;
    unit = 'second';
  } else if (absSeconds < 3600) {
    unitSeconds = 60;
    value = roundSigned(diffSeconds / unitSeconds);
    unit = 'minute';
  } else if (absSeconds < 86400) {
    unitSeconds = 3600;
    value = roundSigned(diffSeconds / unitSeconds);
    unit = 'hour';
  } else if (absSeconds < 86400 * 30) {
    unitSeconds = 86400;
    value = roundSigned(diffSeconds / unitSeconds);
    unit = 'day';
  } else if (absSeconds < 86400 * 365) {
    unitSeconds = 86400 * 30;
    value = roundSigned(diffSeconds / unitSeconds);
    unit = 'month';
  } else {
    unitSeconds = 86400 * 365;
    value = roundSigned(diffSeconds / unitSeconds);
    unit = 'year';
  }

  const days = Math.floor(absSeconds / 86400);
  const hours = Math.floor((absSeconds % 86400) / 3600);
  const mins = Math.floor((absSeconds % 3600) / 60);
  const secs = absSeconds % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (mins) parts.push(`${mins}m`);
  if (secs || parts.length === 0) parts.push(`${secs}s`);

  return {
    primary: rtfLong.format(value, unit),
    short: rtfShort.format(value, unit),
    narrow: rtfNarrow.format(value, unit),
    direction: diffSeconds === 0 ? 'now' : diffSeconds > 0 ? 'future' : 'past',
    diffSeconds,
    approximate: unit === 'month' || unit === 'year' || value * unitSeconds * 1000 !== diffMs,
    breakdown: parts.join(' ')
  };
}

export interface TimeArithmeticResult {
  totalSeconds: number;
  sign: '' | '-';
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  formattedHms: string;
  formattedDaysHms: string;
  decimalHours: number;
}

export function parseHmsDuration(text: string): number {
  const match = /^(\d{2,}):([0-5]\d):([0-5]\d)$/.exec(text.trim());
  if (!match) {
    throw new Error(
      `"${text}" is not a duration. Use HH:MM:SS without a sign, with minutes and seconds 00-59, for example 02:30:00.`
    );
  }
  const secs = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
  if (!Number.isSafeInteger(secs)) throw new Error('The duration is too large to add exactly.');
  return secs;
}

export function formatSecondsBreakdown(totalSeconds: number): TimeArithmeticResult {
  const rounded = Math.round(totalSeconds);
  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded);
  const totalHours = Math.floor(abs / 3600);
  const days = Math.floor(abs / 86400);
  const hours = Math.floor((abs % 86400) / 3600);
  const minutes = Math.floor((abs % 3600) / 60);
  const seconds = abs % 60;

  return {
    totalSeconds: rounded,
    sign,
    days,
    hours,
    minutes,
    seconds,
    formattedHms: `${sign}${String(totalHours).padStart(2, '0')}:${pad2(minutes)}:${pad2(seconds)}`,
    formattedDaysHms:
      days > 0
        ? `${sign}${days}d ${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`
        : `${sign}${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`,
    decimalHours: rounded / 3600
  };
}

export function calculateTimeArithmetic(
  entries: Array<{ op: 'add' | 'sub'; value: string }>
): TimeArithmeticResult {
  if (entries.length === 0) throw new Error('Give at least one duration.');
  let total = 0;
  for (const entry of entries) {
    if (entry.op !== 'add' && entry.op !== 'sub') throw new Error('Each entry needs op "add" or "sub".');
    const secs = parseHmsDuration(entry.value);
    total += entry.op === 'sub' ? -secs : secs;
    if (!Number.isSafeInteger(total)) throw new Error('The total is too large to add exactly.');
  }
  return formatSecondsBreakdown(total);
}

export interface DurationCalcResult {
  /** The amounts are never negative: "backward" means the end is before the start. */
  direction: 'forward' | 'backward' | 'same';
  totalMs: number;
  totalSeconds: number;
  totalMinutes: number;
  totalHours: number;
  totalDays: number;
  weeks: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  milliseconds: number;
  formattedHms: string;
}

export function calculateDurationBetween(
  startIso: string,
  endIso: string,
  timeZone?: string
): DurationCalcResult {
  const start = parseIsoDateTime(startIso, timeZone);
  const end = parseIsoDateTime(endIso, timeZone);
  if (!start.hasTime || !end.hasTime) {
    throw new Error('Both values need a time. For dates alone, use the date difference.');
  }
  if (timeZone !== undefined && !start.usedTimeZone && !end.usedTimeZone) {
    throw new Error('Both values carry an offset, so the time zone has no effect. Leave it out.');
  }
  const diffMs = end.date.getTime() - start.date.getTime();
  const totalMs = Math.abs(diffMs);
  const totalSeconds = Math.floor(totalMs / 1000);
  const milliseconds = totalMs % 1000;
  const weeks = Math.floor(totalSeconds / (7 * 86400));
  const days = Math.floor((totalSeconds % (7 * 86400)) / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const totalHoursInt = Math.floor(totalSeconds / 3600);

  return {
    direction: diffMs > 0 ? 'forward' : diffMs < 0 ? 'backward' : 'same',
    totalMs,
    totalSeconds: totalMs / 1000,
    totalMinutes: totalMs / 60_000,
    totalHours: totalMs / 3_600_000,
    totalDays: totalMs / 86_400_000,
    weeks,
    days,
    hours,
    minutes,
    seconds,
    milliseconds,
    formattedHms: `${String(totalHoursInt).padStart(2, '0')}:${pad2(minutes)}:${pad2(seconds)}${fractionLabel(milliseconds)}`
  };
}


const zoneFormats = new Map<string, Intl.DateTimeFormat>();

/**
 * Accepts "UTC" and Region/City names only. Intl also takes "EST" (fixed at UTC-05:00, also in
 * summer), "+02:00", "Etc/GMT+5" (which means UTC-05:00) and "SystemV/EST5" (fixed as well).
 */
export function assertTimeZone(timeZone: string): void {
  zoneFormat(timeZone);
}

function zoneFormat(timeZone: string): Intl.DateTimeFormat {
  const cached = zoneFormats.get(timeZone);
  if (cached) return cached;
  try {
    if (timeZone !== 'UTC' && !/^(?!(?:Etc|SystemV)\/)[A-Za-z_]+\//i.test(timeZone)) throw new Error('not a region name');
    const format = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    });
    zoneFormats.set(timeZone, format);
    return format;
  } catch {
    throw new Error(`Unknown time zone "${timeZone}". Use "UTC" or a Region/City name such as Europe/Paris.`);
  }
}

function getZoneParts(date: Date, timeZone: string) {
  const dtf = zoneFormat(timeZone);
  const map: Record<string, string> = {};
  for (const part of dtf.formatToParts(date)) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour),
    minute: Number(map.minute),
    second: Number(map.second)
  };
}

export function getTimezoneOffsetMinutes(date: Date, timeZone: string): number {
  const p = getZoneParts(date, timeZone);
  const asUtc = utcDate(p.year, p.month - 1, p.day, p.hour, p.minute, p.second).getTime();
  const cleanUtc = Math.floor(date.getTime() / 1000) * 1000;
  // Not rounded: local times before about 1910 often have an offset with seconds.
  return (asUtc - cleanUtc) / 60_000;
}

function offsetSuffix(offsetMinutes: number): string {
  const abs = Math.abs(Math.round(offsetMinutes * 60));
  const seconds = abs % 60;
  return `${offsetMinutes >= 0 ? '+' : '-'}${pad2(Math.floor(abs / 3600))}:${pad2(Math.floor((abs % 3600) / 60))}${
    seconds ? `:${pad2(seconds)}` : ''
  }`;
}

function fractionLabel(ms: number): string {
  return ms ? `.${String(ms).padStart(3, '0')}` : '';
}

function localIsoInZone(instant: Date, timeZone: string): string {
  const offsetMinutes = getTimezoneOffsetMinutes(instant, timeZone);
  const local = new Date(instant.getTime() + Math.round(offsetMinutes * 60) * 1000);
  return `${isoWithoutZone(local)}${offsetSuffix(offsetMinutes)}`;
}

function isoWithoutZone(date: Date): string {
  return date.toISOString().replace(/(\.000)?Z$/, '');
}

/**
 * Turns a clock reading in `timeZone` into an instant. Skipped and repeated readings are errors that
 * suggest values with an offset, or UTC clock times where the caller accepts no offset.
 */
function localToUtc(localMs: number, timeZone: string, acceptsOffset = true): Date {
  // Offsets stay below 16 hours, so the instant and any clock change that matters lie within a day.
  const offsets = new Set<number>();
  for (let hours = -24; hours <= 24; hours += 6) {
    const probe = new Date(localMs + hours * 3_600_000);
    offsets.add(Math.round(getTimezoneOffsetMinutes(probe, timeZone) * 60) * 1000);
  }
  const instants = [...offsets].map((offsetMs) => new Date(localMs - offsetMs)).sort((a, b) => a.getTime() - b.getTime());
  const exact = instants.filter(
    (instant) => instant.getTime() + Math.round(getTimezoneOffsetMinutes(instant, timeZone) * 60) * 1000 === localMs
  );
  if (exact.length === 1) return exact[0];
  const shown = isoWithoutZone(new Date(localMs));
  const inUtc = (i: Date): string => `${isoWithoutZone(i)} with the time zone UTC (${localIsoInZone(i, timeZone)} in ${timeZone})`;
  if (exact.length === 0) {
    throw new Error(
      `${shown} does not exist in ${timeZone}: the clock skips it. Use ${instants
        .map((i) => (acceptsOffset ? localIsoInZone(i, timeZone) : inUtc(i)))
        .join(' or ')}.`
    );
  }
  throw new Error(
    `${shown} happens twice in ${timeZone}, at a clock change. Use ${exact
      .map((i) => (acceptsOffset ? `${isoWithoutZone(i)}Z (${localIsoInZone(i, timeZone)})` : inUtc(i)))
      .join(' or ')}.`
  );
}

export function formatOffsetLabel(offsetMinutes: number): string {
  return `UTC${offsetSuffix(offsetMinutes)}`;
}

/**
 * Converts a wall-clock datetime string (`YYYY-MM-DDTHH:mm` or `YYYY-MM-DD HH:mm:ss`)
 * interpreted in `fromTimeZone` into an exact UTC Date. A reading that a clock change skips or
 * repeats is an error, and so is a value with an offset, which would ignore `fromTimeZone`.
 */
export function wallClockInTimezoneToUtc(wallClock: string, fromTimeZone: string): Date {
  const { localMs, hasTime, offset } = readIsoDateTime(wallClock);
  if (offset !== undefined) {
    throw new Error(
      `"${wallClock}" carries an offset, so ${fromTimeZone} would be ignored. Remove it; for a value ending in Z, use "UTC" as the time zone.`
    );
  }
  if (!hasTime) throw new Error('Give a time as well, as YYYY-MM-DDTHH:MM:SS.');
  return localToUtc(localMs, fromTimeZone, false);
}

export interface TimezoneConversionResult {
  utcIso: string;
  fromFormatted: string;
  toFormatted: string;
  toDateOnly: string;
  toTime24: string;
  fromOffsetLabel: string;
  toOffsetLabel: string;
  hourDifference: number;
  toZoneShortName: string;
}

export function convertTimezone(
  wallClockOrIso: string,
  fromTimeZone: string,
  toTimeZone: string
): TimezoneConversionResult {
  const instant = wallClockInTimezoneToUtc(wallClockOrIso, fromTimeZone);

  const fmtFull = (tz: string) =>
    new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).format(instant);

  const toParts = getZoneParts(instant, toTimeZone);
  const fromOffset = getTimezoneOffsetMinutes(instant, fromTimeZone);
  const toOffset = getTimezoneOffsetMinutes(instant, toTimeZone);

  let toZoneShortName = toTimeZone;
  try {
    const tzNamePart = new Intl.DateTimeFormat('en-US', {
      timeZone: toTimeZone,
      timeZoneName: 'short'
    })
      .formatToParts(instant)
      .find((p) => p.type === 'timeZoneName');
    if (tzNamePart?.value) toZoneShortName = tzNamePart.value;
  } catch {
    // Keep zone ID
  }

  return {
    utcIso: instant.toISOString(),
    fromFormatted: fmtFull(fromTimeZone),
    toFormatted: fmtFull(toTimeZone),
    toDateOnly: `${pad4(toParts.year)}-${pad2(toParts.month)}-${pad2(toParts.day)}`,
    toTime24: `${pad2(toParts.hour)}:${pad2(toParts.minute)}:${pad2(toParts.second)}${fractionLabel(instant.getUTCMilliseconds())}`,
    fromOffsetLabel: formatOffsetLabel(fromOffset),
    toOffsetLabel: formatOffsetLabel(toOffset),
    hourDifference: (toOffset - fromOffset) / 60,
    toZoneShortName
  };
}

export interface WorldClockEntry {
  timeZone: string;
  city: string;
  /** Local date, time and offset, for example 2026-01-15T13:00:00+01:00. */
  isoDateTime: string;
  time24: string;
  time12: string;
  dateLabel: string;
  offsetLabel: string;
  isDaytime: boolean;
}

export function getWorldClockSnapshot(
  timeZones: readonly string[],
  now = new Date()
): WorldClockEntry[] {
  return timeZones.map((tz) => {
    const parts = getZoneParts(now, tz);
    const offsetMin = getTimezoneOffsetMinutes(now, tz);
    const time12 = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    }).format(now);
    const dateLabel = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      weekday: 'short',
      month: 'short',
      day: '2-digit'
    }).format(now);
    const city = (tz.split('/').pop() ?? tz).replace(/_/g, ' ');
    return {
      timeZone: tz,
      city,
      isoDateTime: localIsoInZone(now, tz),
      time24: `${pad2(parts.hour)}:${pad2(parts.minute)}:${pad2(parts.second)}`,
      time12,
      dateLabel,
      offsetLabel: formatOffsetLabel(offsetMin),
      isDaytime: parts.hour >= 6 && parts.hour < 19
    };
  });
}
