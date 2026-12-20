import { type Args, type Family, type Field, type Outcome, ToolError } from '../lib/operation';

type Engine = typeof import('../../vendor/jellykit/engines/datetime-qr-random');
const engine = (): Promise<Engine> => import('../../vendor/jellykit/engines/datetime-qr-random');

const date: Field = { type: 'string', maxLength: 40, card: 'YYYY-MM-DD' };
const dateTime: Field = { type: 'string', maxLength: 40, card: 'ISO', description: 'ISO 8601, such as 2026-03-29T14:30:00, with Z or an offset such as +02:00 if it has one.' };
const zone: Field = { type: 'string', maxLength: 60, description: 'UTC or a Region/City name such as Europe/Paris.' };
const optionalZone: Field = { ...zone, description: `${zone.description} Needed for a value without offset.` };
const amount: Field = { type: 'integer', description: 'Negative to go back.' };

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const round = (value: number) => Number(value.toFixed(6));

/** Names the field in the error, because an operation can have several dates. */
function checkDates({ parseDateYmd }: Engine, args: Args, ...names: string[]): void {
  for (const name of names) {
    try {
      parseDateYmd(args[name]);
    } catch (error) {
      throw new ToolError('INVALID_INPUT', `${name}: ${(error as Error).message}`, 'Give a real date as YYYY-MM-DD, such as 2026-03-31.');
    }
  }
}

/** Reads ISO values strictly, and says what decided their instant. */
function readInstants({ parseIsoDateTime }: Engine, values: string[], timeZone?: string): { instants: Date[]; usedTimeZone: boolean; assumptions: string[] } {
  const read = values.map((value) => parseIsoDateTime(value, timeZone));
  const assumptions: string[] = [];
  if (read.some(({ hasTime }) => !hasTime)) assumptions.push(`A date without a time is read as 00:00 in ${timeZone}.`);
  if (timeZone !== undefined && read.some(({ usedTimeZone }) => !usedTimeZone)) assumptions.push('An offset in a value decides how it is read, not time_zone.');
  return { instants: read.map((value) => value.date), usedTimeZone: read.some((value) => value.usedTimeZone), assumptions };
}

const isDateAlone = (value: string) => /^\s*\d{4}-\d{2}-\d{2}\s*$/.test(value);

export const dates: Family = {
  id: 'dates',
  title: 'Dates, durées et fuseaux horaires',
  operations: [
    {
      name: 'add_to_date',
      title: 'Ajouter ou retirer des années, mois, semaines ou jours à une date',
      fields: { start_date: date, years: amount, months: amount, weeks: amount, days: amount },
      required: ['start_date'],
      hint: 'at least 1 amount, negative to subtract',
      example: { start_date: '2026-01-31', months: 1 },
      async run(args): Promise<Outcome> {
        const { start_date, years, months, weeks, days } = args;
        if ([years, months, weeks, days].every((value) => value === undefined)) throw new ToolError('INVALID_INPUT', 'Give at least one of years, months, weeks and days');
        const loaded = await engine();
        checkDates(loaded, args, 'start_date');
        const moved = loaded.addSubtractDate(start_date, 'add', { years, months, weeks, days });
        const assumptions = [];
        if ((years || months) && (weeks || days)) assumptions.push('Years and months are added first, then weeks and days.');
        if (moved.movedToMonthEnd) assumptions.push(`The month reached has no day ${Number(start_date.trim().slice(8))}, so its last day is used.`);
        return { result: { date: moved.resultDate, weekday: moved.weekday, days_moved: moved.totalDaysOffset }, assumptions };
      }
    },
    {
      name: 'calculate_age',
      title: 'Âge exact à une date, et prochain anniversaire',
      fields: { birth_date: date, as_of_date: date },
      required: ['birth_date', 'as_of_date'],
      example: { birth_date: '1990-01-31', as_of_date: '2026-03-01' },
      async run(args): Promise<Outcome> {
        const loaded = await engine();
        checkDates(loaded, args, 'birth_date', 'as_of_date');
        const birth: string = args.birth_date.trim();
        const age = loaded.calculateAge(birth, args.as_of_date);
        const assumptions = [];
        if (birth.endsWith('-02-29')) assumptions.push('In years without 29 February, the birthday is taken as 28 February.');
        if (Number(birth.slice(8)) > 28) assumptions.push('In a month without the day of birth, the month is complete on its last day.');
        if (age.years > 0 && age.months === 0 && age.days === 0) assumptions.push('as_of_date is the birthday itself; next_birthday is the one a year later.');
        return {
          result: {
            years: age.years,
            months: age.months,
            days: age.days,
            total_days: age.totalDays,
            birth_weekday: age.birthWeekday,
            next_birthday: age.nextBirthdayDate,
            days_until_next_birthday: age.daysUntilNextBirthday
          },
          assumptions
        };
      }
    },
    {
      name: 'date_difference',
      title: 'Écart entre deux dates, en jours et en années, mois et jours',
      fields: { start_date: date, end_date: date },
      required: ['start_date', 'end_date'],
      example: { start_date: '2025-01-31', end_date: '2025-03-01' },
      async run(args): Promise<Outcome> {
        const loaded = await engine();
        checkDates(loaded, args, 'start_date', 'end_date');
        const span = loaded.calculateDateDifference(args.start_date, args.end_date);
        const isBackward = span.direction === 'backward';
        const earlier: string = (isBackward ? args.end_date : args.start_date).trim();
        const assumptions = [
          'total_days, weekdays and weekend_days count the earlier date and not the later one; total_days_inclusive counts both.',
          'weekend_days are Saturdays and Sundays. Public holidays are not taken into account.'
        ];
        if (Number(earlier.slice(8)) > 28) assumptions.push('In a month without the day of the earlier date, the month is complete on its last day.');
        return {
          result: {
            direction: span.direction,
            total_days: span.totalDays,
            total_days_inclusive: span.totalDaysInclusive,
            years: span.years,
            months: span.months,
            days: span.days,
            full_weeks: span.totalWeeks,
            weekdays: span.weekdaysCount,
            weekend_days: span.weekendDaysCount
          },
          assumptions,
          warnings: isBackward ? ['end_date is before start_date. The values are positive; direction says "backward".'] : []
        };
      }
    },
    {
      name: 'count_working_days',
      title: 'Nombre de jours ouvrés entre deux dates, avec vos jours fériés',
      fields: {
        start_date: date,
        end_date: date,
        include_end_date: { type: 'boolean' },
        weekend_days: { type: 'array', items: { type: 'string', enum: WEEKDAYS }, card: '[saturday,sunday,..]', description: 'Weekdays that are not worked.' },
        holidays: { type: 'array', items: date, description: 'Public holidays to leave out. None are built in; [] for none.' }
      },
      required: ['start_date', 'end_date', 'include_end_date', 'weekend_days', 'holidays'],
      hint: 'no holidays built in',
      example: {
        start_date: '2026-05-01',
        end_date: '2026-05-31',
        include_end_date: true,
        weekend_days: ['saturday', 'sunday'],
        holidays: ['2026-05-01', '2026-05-08', '2026-05-14', '2026-05-25']
      },
      async run(args): Promise<Outcome> {
        const loaded = await engine();
        checkDates(loaded, args, 'start_date', 'end_date');
        const { start_date, end_date, include_end_date, weekend_days, holidays } = args;
        const count = loaded.calculateWorkingDays(start_date, end_date, {
          includeEndDate: include_end_date,
          weekendDays: weekend_days.map((day: string) => WEEKDAYS.indexOf(day)),
          holidays
        });
        const given = [...new Set<string>(holidays.map((day: string) => day.trim()))];
        const unused = given.filter((day) => !count.matchedHolidays.includes(day));
        return {
          result: {
            working_days: count.workingDays,
            calendar_days: count.totalCalendarDays,
            weekend_days: count.weekendDays,
            holidays_left_out: count.matchedHolidays
          },
          assumptions: [
            count.totalCalendarDays === 0
              ? 'Both dates are the same and the end date is not counted, so there is nothing to count.'
              : `The start date is counted, and the end date is ${include_end_date ? 'counted too' : 'not counted'}.`,
            given.length ? 'Only the holidays given are left out; none are built in.' : 'No public holidays are built in and none were given, so none are left out.',
            ...(unused.length ? [`Holidays given that change nothing, because they fall on a weekend day or outside the dates: ${unused.join(', ')}.`] : [])
          ]
        };
      }
    },
    {
      name: 'iso_week_info',
      title: "Numéro de semaine d'une date, jour de l'année et trimestre",
      fields: { date },
      required: ['date'],
      example: { date: '2027-01-01' },
      async run(args): Promise<Outcome> {
        const loaded = await engine();
        checkDates(loaded, args, 'date');
        const week = loaded.getIsoWeekInfo(args.date);
        return {
          result: {
            week: week.isoWeek,
            week_year: week.isoYear,
            weekday: week.weekdayName,
            week_start: week.weekStart,
            week_end: week.weekEnd,
            weeks_in_week_year: week.weeksInIsoYear,
            day_of_year: week.dayOfYear,
            days_in_year: week.daysInYear,
            quarter: week.quarter
          },
          assumptions: ['ISO weeks, as used in France: they start on Monday, and week 1 holds the first Thursday of the year. US week numbers differ.']
        };
      }
    },
    {
      name: 'duration_between',
      title: "Durée écoulée entre deux dates avec heures, changements d'heure compris",
      fields: { start_datetime: dateTime, end_datetime: dateTime, time_zone: optionalZone },
      required: ['start_datetime', 'end_datetime'],
      hint: 'time_zone if a value has no offset',
      example: { start_datetime: '2026-03-29T01:00:00', end_datetime: '2026-03-29T04:00:00', time_zone: 'Europe/Paris' },
      async run({ start_datetime, end_datetime, time_zone }): Promise<Outcome> {
        if ([start_datetime, end_datetime].some(isDateAlone)) throw new ToolError('INVALID_INPUT', 'Both values need a time', 'For dates alone, use date_difference.');
        const loaded = await engine();
        const { assumptions } = readInstants(loaded, [start_datetime, end_datetime], time_zone);
        const span = loaded.calculateDurationBetween(start_datetime, end_datetime, time_zone);
        return {
          result: {
            direction: span.direction,
            duration: span.formattedHms,
            total_seconds: span.totalSeconds,
            total_minutes: round(span.totalMinutes),
            total_hours: round(span.totalHours),
            total_days: round(span.totalDays)
          },
          assumptions: ['This is the real time elapsed, clock changes included; a day is 24 hours. duration is hours:minutes:seconds.', ...assumptions],
          warnings: span.direction === 'backward' ? ['end_datetime is before start_datetime. The values are positive; direction says "backward".'] : []
        };
      }
    },
    {
      name: 'add_subtract_durations',
      title: 'Additionner et soustraire des durées (heures, minutes, secondes)',
      fields: {
        entries: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            properties: {
              op: { type: 'string', enum: ['add', 'subtract'] },
              duration: { type: 'string', maxLength: 40, card: 'HH:MM:SS', description: 'HH:MM:SS without sign. Hours may exceed 23.' }
            },
            required: ['op', 'duration'],
            additionalProperties: false
          }
        }
      },
      required: ['entries'],
      example: { entries: [{ op: 'add', duration: '02:30:00' }, { op: 'add', duration: '01:45:30' }] },
      async run({ entries }): Promise<Outcome> {
        const total = (await engine()).calculateTimeArithmetic(entries.map(({ op, duration }: Args) => ({ op: op === 'subtract' ? 'sub' : 'add', value: duration })));
        return { result: { total: total.formattedHms, total_seconds: total.totalSeconds, total_hours: round(total.decimalHours) } };
      }
    },
    {
      name: 'convert_time_zone',
      title: "Convertir une date et une heure d'un fuseau horaire à un autre",
      fields: {
        datetime: { ...dateTime, description: 'Local time in from_time_zone, such as 2026-07-01T14:30:00, without offset. For a value ending in Z, remove the Z and use UTC.' },
        from_time_zone: zone,
        to_time_zone: zone
      },
      required: ['datetime', 'from_time_zone', 'to_time_zone'],
      hint: 'datetime without Z or offset; zones as Europe/Paris or UTC',
      example: { datetime: '2026-07-01T14:30:00', from_time_zone: 'Europe/Paris', to_time_zone: 'America/New_York' },
      async run({ datetime, from_time_zone, to_time_zone }): Promise<Outcome> {
        const converted = (await engine()).convertTimezone(datetime, from_time_zone, to_time_zone);
        return {
          result: {
            datetime: `${converted.toDateOnly} ${converted.toTime24}`,
            time_zone: to_time_zone,
            utc_offset: converted.toOffsetLabel,
            from_utc_offset: converted.fromOffsetLabel,
            difference_hours: round(converted.hourDifference)
          }
        };
      }
    },
    {
      name: 'time_in_zones',
      title: "L'heure dans plusieurs villes, maintenant ou à un moment donné",
      fields: {
        time_zones: { type: 'array', minItems: 1, items: zone, card: '[Region/City]' },
        at_datetime: { ...dateTime, description: 'With Z or an offset, such as 2026-01-15T12:00:00Z. Default: now.' }
      },
      required: ['time_zones'],
      hint: 'at_datetime with Z or offset, default now',
      example: { time_zones: ['Europe/Paris', 'Asia/Tokyo', 'America/New_York'], at_datetime: '2026-01-15T12:00:00Z' },
      async run({ time_zones, at_datetime }): Promise<Outcome> {
        const loaded = await engine();
        if (at_datetime !== undefined && !/(Z|[+-]\d{2}:\d{2})\s*$/.test(at_datetime)) {
          throw new ToolError('INVALID_INPUT', 'at_datetime needs a time with Z or an offset', 'Write 2026-01-15T12:00:00Z or 2026-01-15T13:00:00+01:00. For a local time, use convert_time_zone.');
        }
        const instant = at_datetime === undefined ? new Date(Math.floor(Date.now() / 1000) * 1000) : loaded.parseIsoDateTime(at_datetime).date;
        return {
          result: {
            at_utc: instant.toISOString(),
            zones: loaded.getWorldClockSnapshot(time_zones, instant).map(({ timeZone, isoDateTime }) => ({ time_zone: timeZone, datetime: isoDateTime }))
          },
          assumptions: at_datetime === undefined ? ['The current time of this computer is used.'] : []
        };
      }
    },
    {
      name: 'format_datetime',
      title: 'Écrire une date et heure en ISO 8601, heure Unix, date de semaine et jour de l’année',
      fields: { datetime: dateTime, time_zone: { ...zone, description: `${zone.description} Reads a value without offset, and adds the local form.` } },
      required: ['datetime'],
      hint: 'time_zone if no offset; also date to Unix time',
      example: { datetime: '2026-12-07T15:30:00Z' },
      async run({ datetime, time_zone }): Promise<Outcome> {
        const loaded = await engine();
        const { assumptions } = readInstants(loaded, [datetime], time_zone);
        const forms = loaded.formatIso8601(datetime, time_zone);
        // The engine takes week and day from the UTC date, which can be the day before the local one.
        const day = forms.localOffsetIso === null ? forms.dateOnly : forms.localOffsetIso.split('T')[0];
        if (!/^\d{4}-/.test(day) || day < '0100') throw new ToolError('INVALID_INPUT', `In ${time_zone}, this time falls outside years 0100-9999`);
        const { isoYear, isoWeek, isoWeekday, dayOfYear } = loaded.getIsoWeekInfo(day);
        return {
          result: {
            utc_iso: forms.utcIso,
            ...(forms.localOffsetIso !== null && { local_iso: forms.localOffsetIso }),
            unix_seconds: forms.unixSeconds,
            unix_milliseconds: forms.unixMilliseconds,
            week_date: `${loaded.pad4(isoYear)}-W${loaded.pad2(isoWeek)}-${isoWeekday}`,
            ordinal_date: `${day.slice(0, 4)}-${String(dayOfYear).padStart(3, '0')}`,
            rfc2822: forms.rfc2822
          },
          assumptions: [...assumptions, `week_date and ordinal_date are those of the date in ${time_zone ?? 'UTC'}.`]
        };
      }
    },
    {
      name: 'unix_timestamp_to_date',
      title: 'Lire une heure Unix (timestamp) comme une date',
      fields: {
        timestamp: { type: 'string', maxLength: 40, card: '"digits"', description: 'Digits as text, with a leading minus before 1970.' },
        unit: { type: 'string', enum: ['seconds', 'milliseconds', 'microseconds', 'nanoseconds'], description: 'A date of today has 10 digits in seconds and 13 in milliseconds.' }
      },
      required: ['timestamp', 'unit'],
      example: { timestamp: '1700000000', unit: 'seconds' },
      async run({ timestamp, unit }): Promise<Outcome> {
        // The engine also gives a local form and a relative one, which depend on this computer. They are left out.
        const { utcIsoExact, seconds } = (await engine()).convertUnixTimestamp(timestamp, unit);
        return { result: { utc_iso: utcIsoExact, unix_seconds: seconds } };
      }
    },
    {
      name: 'relative_time',
      title: 'Dire un écart de temps en mots : « dans 3 jours », « il y a 2 heures »',
      fields: {
        target_datetime: dateTime,
        reference_datetime: { ...dateTime, description: 'The moment that counts as now. ISO 8601, like target_datetime.' },
        language: { type: 'string', maxLength: 35, card: 'fr|en|..', description: 'Language tag.' },
        time_zone: optionalZone
      },
      required: ['target_datetime', 'reference_datetime', 'language'],
      hint: 'time_zone if a time has no offset',
      example: { target_datetime: '2026-12-31T00:00:00Z', reference_datetime: '2026-12-28T00:00:00Z', language: 'fr' },
      async run({ target_datetime, reference_datetime, language, time_zone }): Promise<Outcome> {
        const loaded = await engine();
        const values = [target_datetime, reference_datetime];
        // From midnight to midnight, the day of a clock change would give 23 or 25 hours.
        const areDates = values.every(isDateAlone);
        if (areDates && time_zone !== undefined) loaded.assertTimeZone(time_zone);
        const { instants, usedTimeZone, assumptions: conventions } = readInstants(loaded, values, areDates ? 'UTC' : time_zone);
        const assumptions = areDates ? ['Both values are dates alone, so whole days are counted, and time_zone changes nothing.'] : conventions;
        if (time_zone !== undefined && !usedTimeZone) throw new ToolError('INVALID_INPUT', 'Both values carry an offset, so time_zone has no effect. Leave it out.');
        const [target, reference] = instants.map((instant) => instant.getTime());
        const relative = loaded.formatRelativeTime(target, reference, language);
        if (relative.approximate) assumptions.push('The wording is rounded, with months of 30 days and years of 365 days. diff_seconds is exact.');
        return {
          result: { wording: relative.primary, direction: relative.direction, diff_seconds: (target - reference) / 1000, breakdown: relative.breakdown },
          assumptions
        };
      }
    }
  ]
};
