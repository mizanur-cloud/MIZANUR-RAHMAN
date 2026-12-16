import {
  ACADEMIC_CALENDAR_2026_DAYS,
  ACADEMIC_CALENDAR_2026_MAP,
  ACADEMIC_CALENDAR_2026_MONTHS,
  AcademicCalendarDaySeed,
  AcademicCalendarMonthMeta,
  DEFAULT_OFF_DATES_2026,
} from './academicCalendar2026';
import {
  ACADEMIC_CALENDAR_2027_DAYS,
  ACADEMIC_CALENDAR_2027_MAP,
  ACADEMIC_CALENDAR_2027_MONTHS,
  DEFAULT_OFF_DATES_2027,
} from './academicCalendar2027';

export type SupportedCalendarYear = '2026' | '2027';

export const SUPPORTED_CALENDAR_YEARS: SupportedCalendarYear[] = ['2026', '2027'];
export const DEFAULT_ACTIVE_CALENDAR_YEAR: SupportedCalendarYear = '2027';

export function resolveCalendarYearKey(academicYear?: string): SupportedCalendarYear {
  const raw = (academicYear || '').trim();
  if (!raw) return DEFAULT_ACTIVE_CALENDAR_YEAR;
  if (raw === '2026' || (raw.startsWith('2026') && raw !== '2026-2027')) return '2026';
  if (raw.includes('2027')) return '2027';
  if (raw.includes('2026')) return '2026';
  return DEFAULT_ACTIVE_CALENDAR_YEAR;
}

export function getCalendarMonthsForYear(
  academicYear?: string
): AcademicCalendarMonthMeta[] {
  return resolveCalendarYearKey(academicYear) === '2027'
    ? ACADEMIC_CALENDAR_2027_MONTHS
    : ACADEMIC_CALENDAR_2026_MONTHS;
}

export function getCalendarDaysForYear(
  academicYear?: string
): AcademicCalendarDaySeed[] {
  return resolveCalendarYearKey(academicYear) === '2027'
    ? ACADEMIC_CALENDAR_2027_DAYS
    : ACADEMIC_CALENDAR_2026_DAYS;
}

export function getCalendarMapForYear(
  academicYear?: string
): Record<string, AcademicCalendarDaySeed> {
  return resolveCalendarYearKey(academicYear) === '2027'
    ? ACADEMIC_CALENDAR_2027_MAP
    : ACADEMIC_CALENDAR_2026_MAP;
}

export function getDefaultOffDatesForYear(academicYear?: string): string[] {
  return resolveCalendarYearKey(academicYear) === '2027'
    ? DEFAULT_OFF_DATES_2027
    : DEFAULT_OFF_DATES_2026;
}

export function getCalendarSeedForDate(
  dateKey: string
): AcademicCalendarDaySeed | undefined {
  if (dateKey.startsWith('2027-')) return ACADEMIC_CALENDAR_2027_MAP[dateKey];
  if (dateKey.startsWith('2026-')) return ACADEMIC_CALENDAR_2026_MAP[dateKey];
  return ACADEMIC_CALENDAR_2027_MAP[dateKey] || ACADEMIC_CALENDAR_2026_MAP[dateKey];
}

export function hasBuiltInCalendarForYear(yearNum: number): boolean {
  return yearNum === 2026 || yearNum === 2027;
}
