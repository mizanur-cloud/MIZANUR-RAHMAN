import {
  AcademicCalendarDayOverride,
  AnnualSubjectPlan,
  AnnualTopicItem,
  DayOfWeek,
  LessonPlanEntry,
  SchoolClass,
  Subject,
  TimetableEntry,
} from '../types';
import { resolveEffectiveCalendarDay } from '../data/academicCalendar2026';
import {
  getCalendarSeedForDate,
  resolveCalendarYearKey,
} from '../data/academicCalendarRegistry';
import {
  getRoutinePeriodsByDayForClassSubject,
  getWeeklyPeriodsForClassSubject,
} from './annualPlanUtils';
import { isPlayOrNursery } from './parallelSubjects';
import { sortSubjectIdsForClass } from './subjectCatalogNormalizer';

export interface MonthDefinition {
  index: number; // 0-based (0 = Jan, 11 = Dec)
  number: number; // 1-based (1 = Jan, 12 = Dec)
  key: string; // '01'..'12'
  nameEn: string;
  shortEn: string;
  nameBn: string;
  shortBn: string;
  matchTokens: string[];
}

export const CALENDAR_MONTHS: MonthDefinition[] = [
  {
    index: 0,
    number: 1,
    key: '01',
    nameEn: 'January',
    shortEn: 'Jan',
    nameBn: 'জানুয়ারি',
    shortBn: 'জানু',
    matchTokens: ['january', 'jan', 'জানুয়ারি', 'জানুয়ারি', 'জানু'],
  },
  {
    index: 1,
    number: 2,
    key: '02',
    nameEn: 'February',
    shortEn: 'Feb',
    nameBn: 'ফেব্রুয়ারি',
    shortBn: 'ফেব্রু',
    matchTokens: ['february', 'feb', 'ফেব্রুয়ারি', 'ফেব্রুয়ারি', 'ফেব্রু'],
  },
  {
    index: 2,
    number: 3,
    key: '03',
    nameEn: 'March',
    shortEn: 'Mar',
    nameBn: 'মার্চ',
    shortBn: 'মার্চ',
    matchTokens: ['march', 'mar', 'মার্চ'],
  },
  {
    index: 3,
    number: 4,
    key: '04',
    nameEn: 'April',
    shortEn: 'Apr',
    nameBn: 'এপ্রিল',
    shortBn: 'এপ্রিল',
    matchTokens: ['april', 'apr', 'এপ্রিল'],
  },
  {
    index: 4,
    number: 5,
    key: '05',
    nameEn: 'May',
    shortEn: 'May',
    nameBn: 'মে',
    shortBn: 'মে',
    matchTokens: ['may', 'মে'],
  },
  {
    index: 5,
    number: 6,
    key: '06',
    nameEn: 'June',
    shortEn: 'Jun',
    nameBn: 'জুন',
    shortBn: 'জুন',
    matchTokens: ['june', 'jun', 'জুন'],
  },
  {
    index: 6,
    number: 7,
    key: '07',
    nameEn: 'July',
    shortEn: 'Jul',
    nameBn: 'জুলাই',
    shortBn: 'জুলাই',
    matchTokens: ['july', 'jul', 'জুলাই'],
  },
  {
    index: 7,
    number: 8,
    key: '08',
    nameEn: 'August',
    shortEn: 'Aug',
    nameBn: 'আগস্ট',
    shortBn: 'আগস্ট',
    matchTokens: ['august', 'aug', 'আগস্ট'],
  },
  {
    index: 8,
    number: 9,
    key: '09',
    nameEn: 'September',
    shortEn: 'Sep',
    nameBn: 'সেপ্টেম্বর',
    shortBn: 'সেপ্টে',
    matchTokens: ['september', 'sept', 'sep', 'সেপ্টেম্বর', 'সেপ্টে'],
  },
  {
    index: 9,
    number: 10,
    key: '10',
    nameEn: 'October',
    shortEn: 'Oct',
    nameBn: 'অক্টোবর',
    shortBn: 'অক্টো',
    matchTokens: ['october', 'oct', 'অক্টোবর', 'অক্টো'],
  },
  {
    index: 10,
    number: 11,
    key: '11',
    nameEn: 'November',
    shortEn: 'Nov',
    nameBn: 'নভেম্বর',
    shortBn: 'নভে',
    matchTokens: ['november', 'nov', 'নভেম্বর', 'নভে'],
  },
  {
    index: 11,
    number: 12,
    key: '12',
    nameEn: 'December',
    shortEn: 'Dec',
    nameBn: 'ডিসেম্বর',
    shortBn: 'ডিসে',
    matchTokens: ['december', 'dec', 'ডিসেম্বর', 'ডিসে'],
  },
];

const ALL_WEEKDAYS: DayOfWeek[] = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const JS_DAY_TO_ENUM: Record<number, DayOfWeek> = {
  0: 'Sunday',
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
};

function createEmptyWeekdayCounts(): Record<DayOfWeek, number> {
  return {
    Sunday: 0,
    Monday: 0,
    Tuesday: 0,
    Wednesday: 0,
    Thursday: 0,
    Friday: 0,
    Saturday: 0,
  };
}

export interface MonthlyActiveDateEntry {
  dateKey: string; // YYYY-MM-DD
  dayOfMonth: number;
  dayEnum: DayOfWeek;
}

export interface MonthlyCalendarStats {
  monthIndex: number;
  monthNumber: number;
  monthKey: string; // '01'..'12'
  yearNum: number;
  totalDaysInMonth: number;
  activeClassDays: number;
  offDays: number;
  examOnlyDays: number;
  eventOnlyDays: number;
  activeDates: MonthlyActiveDateEntry[];
  weekdayCounts: Record<DayOfWeek, number>;
}

export function computeMonthlyCalendarStats(params: {
  academicYear?: string;
  offDates?: Iterable<string>;
  calendarOverrides?: Record<string, AcademicCalendarDayOverride>;
  workingDays?: DayOfWeek[];
  includeSplitExamClassDays?: boolean;
}): MonthlyCalendarStats[] {
  const {
    academicYear = '2027',
    offDates,
    calendarOverrides,
    workingDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
    includeSplitExamClassDays = true,
  } = params;

  const yearKey = resolveCalendarYearKey(academicYear);
  const yearMatch = academicYear.trim().match(/^(\d{4})/);
  const yearNum =
    academicYear.trim() === '2026-2027'
      ? 2027
      : yearMatch
      ? Number(yearMatch[1])
      : Number(yearKey);
  const offDateSet = new Set(offDates || []);

  const stats: MonthlyCalendarStats[] = CALENDAR_MONTHS.map(m => {
    const totalDaysInMonth = new Date(Date.UTC(yearNum, m.index + 1, 0)).getUTCDate();
    const weekdayCounts = createEmptyWeekdayCounts();
    const activeDates: MonthlyActiveDateEntry[] = [];
    let offDays = 0;
    let examOnlyDays = 0;
    let eventOnlyDays = 0;

    for (let day = 1; day <= totalDaysInMonth; day++) {
      const dateKey = `${yearNum}-${m.key}-${String(day).padStart(2, '0')}`;
      const dayEnum = JS_DAY_TO_ENUM[new Date(Date.UTC(yearNum, m.index, day)).getUTCDay()];

      if (offDateSet.has(dateKey)) {
        offDays++;
        continue;
      }

      const seed = getCalendarSeedForDate(dateKey);
      if (seed) {
        const eff = resolveEffectiveCalendarDay(seed, calendarOverrides?.[dateKey]);
        const hasBlue = eff.primary.color === 'blue' || eff.secondary?.color === 'blue';
        const hasOlive = eff.primary.color === 'olive' || eff.secondary?.color === 'olive';
        const isActive = includeSplitExamClassDays ? hasBlue : hasBlue && !hasOlive;

        if (isActive) {
          activeDates.push({ dateKey, dayOfMonth: day, dayEnum });
          weekdayCounts[dayEnum] = (weekdayCounts[dayEnum] || 0) + 1;
        } else if (hasOlive) {
          examOnlyDays++;
        } else if (eff.primary.color === 'red' || eff.secondary?.color === 'red') {
          offDays++;
        } else {
          eventOnlyDays++;
        }
      } else if (workingDays.includes(dayEnum)) {
        activeDates.push({ dateKey, dayOfMonth: day, dayEnum });
        weekdayCounts[dayEnum] = (weekdayCounts[dayEnum] || 0) + 1;
      } else {
        offDays++;
      }
    }

    return {
      monthIndex: m.index,
      monthNumber: m.number,
      monthKey: m.key,
      yearNum,
      totalDaysInMonth,
      activeClassDays: activeDates.length,
      offDays,
      examOnlyDays,
      eventOnlyDays,
      activeDates,
      weekdayCounts,
    };
  });

  return stats;
}

export interface ScheduledDateDetail {
  dateKey: string;
  dayOfMonth: number;
  dayEnum: DayOfWeek;
  periodsOnDay: number;
  topics: AnnualTopicItem[];
}

export interface MonthlySubjectCellStats {
  monthIndex: number;
  routinePeriods: number; // Total periods of this subject in this month
  routineClassDays: number; // Distinct calendar dates in this month with this subject
  plannedTopics: number; // Topics from AnnualSubjectPlan dated in this month
  completedTopics: number; // Completed topics dated in this month
  syllabusPlannedClasses: number; // Sum of plannedClasses from LessonPlanEntry matching this month
  combinedPlanCount: number; // plannedTopics if > 0, else syllabusPlannedClasses
  varianceVsRoutine: number; // combinedPlanCount - routinePeriods
  scheduledDates: ScheduledDateDetail[];
  syllabusEntries: LessonPlanEntry[];
}

export interface SubjectMonthlyMatrixRow {
  subject: Subject;
  weeklyPeriods: number;
  activeDays: DayOfWeek[];
  periodsByDay: Record<DayOfWeek, number>;
  hasExplicitRoutineEntries: boolean;
  byMonth: MonthlySubjectCellStats[]; // length 12 (0=Jan..11=Dec)
  yearlyRoutinePeriods: number;
  yearlyRoutineDays: number;
  yearlyPlannedTopics: number;
  yearlyCompletedTopics: number;
  yearlySyllabusClasses: number;
}

export function resolveClassSubjectIds(params: {
  cls: SchoolClass;
  entries: TimetableEntry[];
  subjectMap: Map<string, Subject>;
  subjects: Subject[];
  annualPlans: AnnualSubjectPlan[];
  academicYear: string;
}): string[] {
  const { cls, entries, subjectMap, subjects, annualPlans, academicYear } = params;
  const ids: string[] = [];
  const pushUnique = (id: string) => {
    if (id && subjectMap.has(id) && !ids.includes(id)) {
      ids.push(id);
    }
  };

  if (isPlayOrNursery(cls)) {
    pushUnique('sub-block-play-nur');
  }
  entries.forEach(e => {
    if (e.classId === cls.id) pushUnique(e.subjectId);
  });
  cls.subjectRequirements.forEach(req => pushUnique(req.subjectId));
  cls.sections.forEach(sec => {
    sec.selectedSubjectIds?.forEach(id => pushUnique(id));
    if (sec.subjectConfigs) {
      Object.keys(sec.subjectConfigs).forEach(subId => pushUnique(subId));
    }
  });
  annualPlans.forEach(p => {
    if (
      p.classId === cls.id &&
      p.academicYear === academicYear &&
      ((p.topics && p.topics.length > 0) || (p.fileRefs && p.fileRefs.length > 0))
    ) {
      pushUnique(p.subjectId);
    }
  });

  return sortSubjectIdsForClass(cls, ids, subjects);
}

function doesSyllabusMatchMonth(monthOrTerm: string, month: MonthDefinition): boolean {
  if (!monthOrTerm) return false;
  const lower = monthOrTerm.toLowerCase();
  return month.matchTokens.some(token => {
    if (/^[a-z]+$/.test(token)) {
      const re = new RegExp(`\\b${token}\\b`, 'i');
      return re.test(lower);
    }
    return lower.includes(token.toLowerCase());
  });
}

function normalizeName(v?: string): string {
  return (v || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function computeClassMonthlySubjectMatrix(params: {
  cls: SchoolClass;
  subjects: Subject[];
  subjectMap: Map<string, Subject>;
  entries: TimetableEntry[];
  workingDays: DayOfWeek[];
  monthlyCalendarStats: MonthlyCalendarStats[];
  annualPlans: AnnualSubjectPlan[];
  lessonPlans: LessonPlanEntry[];
  academicYear: string;
}): SubjectMonthlyMatrixRow[] {
  const {
    cls,
    subjects,
    subjectMap,
    entries,
    workingDays,
    monthlyCalendarStats,
    annualPlans,
    lessonPlans,
    academicYear,
  } = params;

  const yearKey = resolveCalendarYearKey(academicYear);
  const subIds = resolveClassSubjectIds({
    cls,
    entries,
    subjectMap,
    subjects,
    annualPlans,
    academicYear: yearKey,
  });

  const clsNormName = normalizeName(cls.name);

  return subIds
    .map(subId => {
      const subject = subjectMap.get(subId);
      if (!subject) return null;

      const { periodsByDay, hasExplicitRoutineEntries } = getRoutinePeriodsByDayForClassSubject({
        entries,
        classId: cls.id,
        subjectId: subId,
        cls,
      });

      const activeDays = ALL_WEEKDAYS.filter(d => periodsByDay[d] > 0);
      const weeklyPeriods = hasExplicitRoutineEntries
        ? ALL_WEEKDAYS.reduce((sum, d) => sum + (periodsByDay[d] || 0), 0)
        : getWeeklyPeriodsForClassSubject(cls, subId, entries);

      // Matching AnnualSubjectPlan (prefer exact academic year, fallback to same class+subject)
      const matchedAnnualPlan =
        annualPlans.find(
          p => p.classId === cls.id && p.subjectId === subId && p.academicYear === yearKey
        ) ||
        annualPlans.find(
          p => p.classId === cls.id && p.subjectId === subId
        );

      const topicsByDate = new Map<string, AnnualTopicItem[]>();
      const topicsByMonth = Array.from({ length: 12 }, () => [] as AnnualTopicItem[]);

      (matchedAnnualPlan?.topics || []).forEach(topic => {
        if (!topic.date || !/^\d{4}-\d{2}-\d{2}$/.test(topic.date)) return;
        const mNum = Number(topic.date.slice(5, 7));
        if (mNum >= 1 && mNum <= 12) {
          topicsByMonth[mNum - 1].push(topic);
        }
        const existing = topicsByDate.get(topic.date);
        if (existing) existing.push(topic);
        else topicsByDate.set(topic.date, [topic]);
      });

      // Matching LessonPlanEntry syllabus rows for this class + subject
      const subNormName = normalizeName(subject.name);
      const subNormCode = normalizeName(subject.code);
      const matchingSyllabus = lessonPlans.filter(lp => {
        if (lp.academicYear && resolveCalendarYearKey(lp.academicYear) !== yearKey) return false;
        const lpCls = normalizeName(lp.className);
        if (lpCls !== clsNormName && !lpCls.includes(clsNormName) && !clsNormName.includes(lpCls)) {
          return false;
        }
        const lpSub = normalizeName(lp.subject);
        return (
          lpSub === subNormName ||
          (subNormCode.length > 0 && lpSub === subNormCode)
        );
      });

      let yearlyRoutinePeriods = 0;
      let yearlyRoutineDays = 0;
      let yearlyPlannedTopics = 0;
      let yearlyCompletedTopics = 0;
      let yearlySyllabusClasses = 0;

      const byMonth: MonthlySubjectCellStats[] = CALENDAR_MONTHS.map(m => {
        const mStats = monthlyCalendarStats[m.index];
        let routinePeriods = 0;
        let routineClassDays = 0;
        const scheduledDates: ScheduledDateDetail[] = [];

        if (hasExplicitRoutineEntries && mStats) {
          for (const dEntry of mStats.activeDates) {
            const pCount = periodsByDay[dEntry.dayEnum] || 0;
            if (pCount > 0) {
              routinePeriods += pCount;
              routineClassDays += 1;
              scheduledDates.push({
                dateKey: dEntry.dateKey,
                dayOfMonth: dEntry.dayOfMonth,
                dayEnum: dEntry.dayEnum,
                periodsOnDay: pCount,
                topics: topicsByDate.get(dEntry.dateKey) || [],
              });
            }
          }
        } else if (mStats && mStats.activeClassDays > 0) {
          const estimatedPeriods = Math.round(
            (weeklyPeriods / Math.max(1, workingDays.length)) * mStats.activeClassDays
          );
          routinePeriods = estimatedPeriods;
          routineClassDays = Math.min(mStats.activeClassDays, estimatedPeriods);
        }

        const monthTopics = topicsByMonth[m.index];
        const plannedTopics = monthTopics.length;
        const completedTopics = monthTopics.filter(t => t.isCompleted).length;

        const syllabusEntries = matchingSyllabus.filter(lp =>
          doesSyllabusMatchMonth(lp.monthOrTerm, m)
        );
        const syllabusPlannedClasses = syllabusEntries.reduce(
          (sum, lp) => sum + Math.max(0, Number(lp.plannedClasses) || 0),
          0
        );

        const combinedPlanCount = plannedTopics > 0 ? plannedTopics : syllabusPlannedClasses;

        // Also surface dated topics that may fall on a non-routine day (so nothing is hidden!)
        const seenDateKeys = new Set(scheduledDates.map(sd => sd.dateKey));
        monthTopics.forEach(t => {
          if (t.date && !seenDateKeys.has(t.date)) {
            const dayNum = Number(t.date.slice(8, 10)) || 1;
            const [yy, mm, dd] = t.date.split('-').map(Number);
            const dayEnum = JS_DAY_TO_ENUM[new Date(Date.UTC(yy || mStats.yearNum, (mm || 1) - 1, dd || 1)).getUTCDay()];
            scheduledDates.push({
              dateKey: t.date,
              dayOfMonth: dayNum,
              dayEnum,
              periodsOnDay: 0,
              topics: topicsByDate.get(t.date) || [t],
            });
            seenDateKeys.add(t.date);
          }
        });
        scheduledDates.sort((a, b) => a.dateKey.localeCompare(b.dateKey));

        yearlyRoutinePeriods += routinePeriods;
        yearlyRoutineDays += routineClassDays;
        yearlyPlannedTopics += plannedTopics;
        yearlyCompletedTopics += completedTopics;
        yearlySyllabusClasses += syllabusPlannedClasses;

        return {
          monthIndex: m.index,
          routinePeriods,
          routineClassDays,
          plannedTopics,
          completedTopics,
          syllabusPlannedClasses,
          combinedPlanCount,
          varianceVsRoutine: combinedPlanCount - routinePeriods,
          scheduledDates,
          syllabusEntries,
        };
      });

      return {
        subject,
        weeklyPeriods,
        activeDays: activeDays.length > 0 ? activeDays : workingDays,
        periodsByDay,
        hasExplicitRoutineEntries,
        byMonth,
        yearlyRoutinePeriods,
        yearlyRoutineDays,
        yearlyPlannedTopics,
        yearlyCompletedTopics,
        yearlySyllabusClasses,
      };
    })
    .filter((row): row is SubjectMonthlyMatrixRow => Boolean(row));
}

export interface ClassMonthlySummaryRow {
  cls: SchoolClass;
  subjectCount: number;
  byMonthPeriods: number[];
  byMonthPlanTopics: number[];
  yearlyPeriods: number;
  yearlyPlanTopics: number;
}

export function computeAllClassesMonthlySummary(params: {
  classes: SchoolClass[];
  subjects: Subject[];
  subjectMap: Map<string, Subject>;
  entries: TimetableEntry[];
  workingDays: DayOfWeek[];
  monthlyCalendarStats: MonthlyCalendarStats[];
  annualPlans: AnnualSubjectPlan[];
  lessonPlans: LessonPlanEntry[];
  academicYear: string;
}): ClassMonthlySummaryRow[] {
  const { classes, ...rest } = params;

  return classes.map(cls => {
    const matrix = computeClassMonthlySubjectMatrix({ cls, ...rest });
    const byMonthPeriods = Array(12).fill(0) as number[];
    const byMonthPlanTopics = Array(12).fill(0) as number[];
    let yearlyPeriods = 0;
    let yearlyPlanTopics = 0;

    matrix.forEach(row => {
      row.byMonth.forEach((mCell, idx) => {
        byMonthPeriods[idx] += mCell.routinePeriods;
        byMonthPlanTopics[idx] += mCell.combinedPlanCount;
      });
      yearlyPeriods += row.yearlyRoutinePeriods;
      yearlyPlanTopics +=
        row.yearlyPlannedTopics > 0 ? row.yearlyPlannedTopics : row.yearlySyllabusClasses;
    });

    return {
      cls,
      subjectCount: matrix.length,
      byMonthPeriods,
      byMonthPlanTopics,
      yearlyPeriods,
      yearlyPlanTopics,
    };
  });
}
