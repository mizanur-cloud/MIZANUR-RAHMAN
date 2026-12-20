import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion, type Variants } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Grid3X3,
  HelpCircle,
  Layers,
  LogIn,
  MessageSquare,
  Printer,
  Radio,
  Settings as SettingsIcon,
  Shield,
  ShieldCheck,
  UploadCloud,
  UserCheck,
  UserMinus,
  Users,
  Wand2,
} from 'lucide-react';
import {
  AcademicCalendarDayOverride,
  AnnualSubjectPlan,
  DailyAbsenceRecord,
  DayOfWeek,
  LessonPlanEntry,
  PeriodTiming,
  ProxyLogEntry,
  SchoolClass,
  SchoolSettings,
  Subject,
  Teacher,
  TimetableEntry,
} from '../types';
import { WorkspaceTab } from './Navbar';
import { SchoolCrestLogo } from './SchoolCrestLogo';
import { SingleLineFitText } from './SingleLineFitText';
import { useViewMode } from '../context/ViewModeContext';
import { useLanguage } from '../context/LanguageContext';
import { buildParsedWindows, JS_DAY_TO_ENUM } from '../services/livePeriodClock';
import { getLocalDateStr } from '../services/workloadService';
import { getCalendarSeedForDate } from '../data/academicCalendarRegistry';
import { resolveEffectiveCalendarDay } from '../data/academicCalendar2026';
import { isActiveAcademicClassDate } from '../services/annualPlanUtils';

interface HomeDashboardViewProps {
  classes: SchoolClass[];
  teachers: Teacher[];
  subjects: Subject[];
  entries: TimetableEntry[];
  settings: SchoolSettings;
  workingDays: DayOfWeek[];
  periodTimings: PeriodTiming[];
  proxyLogs: ProxyLogEntry[];
  dailyAbsences: Record<string, DailyAbsenceRecord>;
  annualPlans: AnnualSubjectPlan[];
  lessonPlans: LessonPlanEntry[];
  offDates: string[];
  calendarOverrides: Record<string, AcademicCalendarDayOverride>;
  selectedCalendarYear: string;
  errorCount: number;
  warningCount: number;
  canEdit: boolean;
  isSuperAdmin: boolean;
  isAuthenticated: boolean;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onOpenClassSection: (classId: string, sectionId: string) => void;
  onOpenAutoGenerate: () => void;
  onOpenExport: () => void;
  onOpenSettings: () => void;
  onOpenClassMgmt: () => void;
  onOpenTeacherMgmt: () => void;
  onOpenSubjectMgmt: () => void;
  onOpenSmartImport: () => void;
  onOpenHelpAndInstall: () => void;
  onOpenLogin: () => void;
}

type DayStatusMode = 'regular_class' | 'exam_day' | 'holiday' | 'event_day';

const EASE_CURVE = [0.22, 1, 0.36, 1] as const;

const createGridVariants = (
  staggerChildren = 0.06,
  delayChildren = 0.06
): Variants => ({
  hidden: {},
  visible: {
    transition: {
      staggerChildren,
      delayChildren,
    },
  },
});

const createSummaryCardVariants = (
  reduceMotion: boolean,
  yOffset = 16,
  duration = 0.42
): Variants => ({
  hidden: reduceMotion
    ? { opacity: 0 }
    : { opacity: 0, y: yOffset, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: reduceMotion ? 0.15 : duration,
      ease: EASE_CURVE,
    },
  },
});

const createStatRowVariants = (reduceMotion: boolean): Variants => ({
  hidden: {},
  visible: {
    transition: {
      staggerChildren: reduceMotion ? 0 : 0.05,
      delayChildren: reduceMotion ? 0 : 0.14,
    },
  },
});

const createStatItemVariants = (reduceMotion: boolean): Variants => ({
  hidden: reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: reduceMotion ? 0.12 : 0.3,
      ease: EASE_CURVE,
    },
  },
});

const BLOCK_SURFACE_BASE =
  'bg-white/88 dark:bg-[#0c1420]/86 backdrop-blur-md border border-stone-200/85 dark:border-emerald-500/15 rounded-2xl transition-colors duration-200';

const BLOCK_INTERACTIVE_HOVER =
  'hover:border-[#145343]/35 dark:hover:border-emerald-400/35 hover:bg-white dark:hover:bg-[#101a2a] cursor-pointer';

function resolveEnglishSchoolName(raw?: string): string {
  const cleaned = (raw || '').trim();
  if (!cleaned) return 'Icon Dreams School and College';
  if (/[\u0980-\u09FF]/.test(cleaned)) {
    const asciiOnly = cleaned
      .replace(/[\u0980-\u09FF]+/g, ' ')
      .replace(/[()[\]·—–-]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return asciiOnly.length >= 4 ? asciiOnly : 'Icon Dreams School and College';
  }
  return cleaned;
}

function toEnglishText(raw: string | null | undefined, fallback: string): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  // Preserve English labels; if text contains Bengali characters, strip them or fall back cleanly to English
  if (/[\u0980-\u09FF]/.test(trimmed)) {
    const asciiOnly = trimmed
      .replace(/[\u0980-\u09FF]+/g, ' ')
      .replace(/[()[\]·—–,:-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return asciiOnly.length >= 3 ? asciiOnly : fallback;
  }
  return trimmed;
}

function formatClockWithSeconds(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

function formatDisplayDate(date: Date, isBn: boolean): string {
  return date.toLocaleDateString(isBn ? 'bn-BD' : 'en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

const BN_DAY_MAP: Record<DayOfWeek, string> = {
  Sunday: 'রবিবার',
  Monday: 'সোমবার',
  Tuesday: 'মঙ্গলবার',
  Wednesday: 'বুধবার',
  Thursday: 'বৃহস্পতিবার',
  Friday: 'শুক্রবার',
  Saturday: 'শনিবার',
};

function findNextActiveClassDate(params: {
  fromDate: Date;
  offDateSet: Set<string>;
  calendarOverrides?: Record<string, AcademicCalendarDayOverride>;
  workingDays: DayOfWeek[];
}): { dateKey: string; dayEnum: DayOfWeek; formattedEn: string; formattedBn: string } | null {
  const cursor = new Date(
    params.fromDate.getFullYear(),
    params.fromDate.getMonth(),
    params.fromDate.getDate()
  );
  for (let offset = 1; offset <= 90; offset++) {
    cursor.setDate(cursor.getDate() + 1);
    const key = getLocalDateStr(cursor);
    if (
      isActiveAcademicClassDate({
        dateKey: key,
        offDateSet: params.offDateSet,
        calendarOverrides: params.calendarOverrides,
        workingDays: params.workingDays,
      })
    ) {
      return {
        dateKey: key,
        dayEnum: JS_DAY_TO_ENUM[cursor.getDay()],
        formattedEn: cursor.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        }),
        formattedBn: cursor.toLocaleDateString('bn-BD', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        }),
      };
    }
  }
  return null;
}

export const HomeDashboardView: React.FC<HomeDashboardViewProps> = ({
  classes,
  teachers,
  subjects,
  entries,
  settings,
  workingDays,
  periodTimings,
  proxyLogs,
  dailyAbsences,
  annualPlans,
  lessonPlans,
  offDates,
  calendarOverrides,
  selectedCalendarYear,
  errorCount,
  warningCount,
  canEdit,
  isSuperAdmin,
  isAuthenticated,
  onNavigateTab,
  onOpenClassSection,
  onOpenAutoGenerate,
  onOpenExport,
  onOpenSettings,
  onOpenClassMgmt,
  onOpenTeacherMgmt,
  onOpenSubjectMgmt,
  onOpenSmartImport,
  onOpenHelpAndInstall,
  onOpenLogin,
}) => {
  const { isMobileView } = useViewMode();
  const { isBn, t } = useLanguage();
  const prefersReducedMotion = useReducedMotion() ?? false;
  const [now, setNow] = useState<Date>(() => new Date());

  const coreGridVariants = useMemo(
    () => createGridVariants(prefersReducedMotion ? 0 : 0.065, prefersReducedMotion ? 0 : 0.06),
    [prefersReducedMotion]
  );
  const modulesGridVariants = useMemo(
    () => createGridVariants(prefersReducedMotion ? 0 : 0.05, prefersReducedMotion ? 0 : 0.12),
    [prefersReducedMotion]
  );
  const governanceGridVariants = useMemo(
    () => createGridVariants(prefersReducedMotion ? 0 : 0.06, prefersReducedMotion ? 0 : 0.2),
    [prefersReducedMotion]
  );
  const quickActionsGridVariants = useMemo(
    () => createGridVariants(prefersReducedMotion ? 0 : 0.032, prefersReducedMotion ? 0 : 0.16),
    [prefersReducedMotion]
  );
  const summaryCardVariants = useMemo(
    () => createSummaryCardVariants(prefersReducedMotion, 16, 0.42),
    [prefersReducedMotion]
  );
  const compactCardVariants = useMemo(
    () => createSummaryCardVariants(prefersReducedMotion, 12, 0.34),
    [prefersReducedMotion]
  );
  const statRowVariants = useMemo(
    () => createStatRowVariants(prefersReducedMotion),
    [prefersReducedMotion]
  );
  const statItemVariants = useMemo(
    () => createStatItemVariants(prefersReducedMotion),
    [prefersReducedMotion]
  );

  // Tick every second so live clock seconds and countdown remain exact
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const todayStr = getLocalDateStr(now);
  const currentDayEnum = JS_DAY_TO_ENUM[now.getDay()];
  const isTodayWorkingDay = workingDays.includes(currentDayEnum);

  const offDateSet = useMemo(() => new Set(offDates), [offDates]);
  const isTodayCalendarOffDay = offDateSet.has(todayStr);

  // Academic Calendar off-day count scoped strictly to the active calendar year
  const activeYearOffDaysCount = useMemo(
    () => offDates.filter(d => d.startsWith(`${selectedCalendarYear}-`)).length,
    [offDates, selectedCalendarYear]
  );

  // Resolve exact Academic Calendar + Weekly Schedule day status (matches Live Monitor)
  const todayDayStatus = useMemo<{
    mode: DayStatusMode;
    reasonLabel: string | null;
    rawEventNote: string | null;
  }>(() => {
    const seed = getCalendarSeedForDate(todayStr);
    const eff = seed ? resolveEffectiveCalendarDay(seed, calendarOverrides?.[todayStr]) : null;
    const rawEventLabel = eff ? eff.secondary?.label || eff.primary.label || null : null;

    const displayEventLabel = (fallbackEn: string, fallbackBn: string) => {
      if (!rawEventLabel) return t(fallbackEn, fallbackBn);
      return isBn ? rawEventLabel : toEnglishText(rawEventLabel, fallbackEn);
    };

    if (!isTodayWorkingDay) {
      const bnDay = BN_DAY_MAP[currentDayEnum];
      return {
        mode: 'holiday',
        reasonLabel: rawEventLabel
          ? displayEventLabel(`${currentDayEnum} · Weekly Off`, `${bnDay} · সাপ্তাহিক ছুটি`)
          : t(`${currentDayEnum} · Weekly Off`, `${bnDay} · সাপ্তাহিক ছুটি`),
        rawEventNote: null,
      };
    }

    if (eff) {
      const hasBlue = eff.primary.color === 'blue' || eff.secondary?.color === 'blue';
      const isOliveExam = eff.primary.color === 'olive' || eff.secondary?.color === 'olive';
      const isHolidayColor =
        eff.primary.color === 'red' ||
        eff.primary.color === 'yellow' ||
        eff.primary.color === 'green';

      if (isTodayCalendarOffDay) {
        if (isOliveExam && !isHolidayColor) {
          return {
            mode: 'exam_day',
            reasonLabel: displayEventLabel(
              'Scheduled Exam Day (Regular Classes Off)',
              'নির্ধারিত পরীক্ষার দিন (নিয়মিত ক্লাস বন্ধ)'
            ),
            rawEventNote: null,
          };
        }
        return {
          mode: 'holiday',
          reasonLabel: displayEventLabel(
            'Academic Calendar Holiday (Class Off)',
            'একাডেমিক ক্যালেন্ডার ছুটি (ক্লাস বন্ধ)'
          ),
          rawEventNote: null,
        };
      }

      if (hasBlue) {
        return {
          mode: 'regular_class',
          reasonLabel: null,
          rawEventNote: rawEventLabel
            ? isBn
              ? rawEventLabel
              : toEnglishText(rawEventLabel, '') || null
            : null,
        };
      }

      if (isOliveExam) {
        return {
          mode: 'exam_day',
          reasonLabel: displayEventLabel(
            'Scheduled Exam Day (Regular Classes Off)',
            'নির্ধারিত পরীক্ষার দিন (নিয়মিত ক্লাস বন্ধ)'
          ),
          rawEventNote: null,
        };
      }

      if (isHolidayColor) {
        return {
          mode: 'holiday',
          reasonLabel: displayEventLabel(
            'Academic Calendar Holiday (Class Off)',
            'একাডেমিক ক্যালেন্ডার ছুটি (ক্লাস বন্ধ)'
          ),
          rawEventNote: null,
        };
      }

      return {
        mode: 'event_day',
        reasonLabel: displayEventLabel(
          'Campus Event (Regular Classes Off)',
          'ক্যাম্পাস ইভেন্ট (নিয়মিত ক্লাস বন্ধ)'
        ),
        rawEventNote: null,
      };
    }

    if (isTodayCalendarOffDay) {
      return {
        mode: 'holiday',
        reasonLabel: t(
          'Academic Calendar Holiday (Class Off)',
          'একাডেমিক ক্যালেন্ডার ছুটি (ক্লাস বন্ধ)'
        ),
        rawEventNote: null,
      };
    }

    return {
      mode: 'regular_class',
      reasonLabel: null,
      rawEventNote: null,
    };
  }, [todayStr, calendarOverrides, isTodayWorkingDay, isTodayCalendarOffDay, currentDayEnum, isBn, t]);

  const isSchoolOpenToday = todayDayStatus.mode === 'regular_class';

  const nextRegularClassInfo = useMemo(() => {
    if (isSchoolOpenToday) return null;
    return findNextActiveClassDate({
      fromDate: now,
      offDateSet,
      calendarOverrides,
      workingDays,
    });
  }, [isSchoolOpenToday, todayStr, offDateSet, calendarOverrides, workingDays]);

  // Parsed bell windows & second-accurate live timing
  const parsedWindows = useMemo(() => buildParsedWindows(periodTimings), [periodTimings]);
  const nowSecondsSinceMidnight =
    now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const nowMinutesFloat = nowSecondsSinceMidnight / 60;

  const liveWindow = useMemo(() => {
    if (!isSchoolOpenToday) return null;
    return (
      parsedWindows.find(
        w => nowMinutesFloat >= w.startMinutes && nowMinutesFloat < w.endMinutes
      ) || null
    );
  }, [isSchoolOpenToday, parsedWindows, nowMinutesFloat]);

  const nextUpcomingWindow = useMemo(() => {
    if (!isSchoolOpenToday) return null;
    if (liveWindow) {
      const idx = parsedWindows.indexOf(liveWindow);
      return (
        parsedWindows
          .slice(idx + 1)
          .find(w => !w.period.isBreak && !w.period.isLocked) || null
      );
    }
    return (
      parsedWindows.find(
        w => nowMinutesFloat < w.startMinutes && !w.period.isBreak && !w.period.isLocked
      ) || null
    );
  }, [isSchoolOpenToday, parsedWindows, liveWindow, nowMinutesFloat]);

  const currentPeriodLabel = useMemo(() => {
    if (!liveWindow) return null;
    if (isBn) {
      return (
        liveWindow.period.label ||
        (liveWindow.period.isBreak ? 'টিফিন বিরতি' : `পিরিয়ড ${liveWindow.period.periodIndex}`)
      );
    }
    return toEnglishText(
      liveWindow.period.label,
      liveWindow.period.isBreak ? 'Tiffin Break' : `Period ${liveWindow.period.periodIndex}`
    );
  }, [liveWindow, isBn]);

  const nextPeriodLabel = useMemo(() => {
    if (!nextUpcomingWindow) return null;
    if (isBn) {
      return nextUpcomingWindow.period.label || `পিরিয়ড ${nextUpcomingWindow.period.periodIndex}`;
    }
    return toEnglishText(
      nextUpcomingWindow.period.label,
      `Period ${nextUpcomingWindow.period.periodIndex}`
    );
  }, [nextUpcomingWindow, isBn]);

  // Live class & teacher snapshot derived strictly from Routine + Calendar + Absence records
  const liveMetrics = useMemo(() => {
    const todayEntries = isSchoolOpenToday
      ? entries.filter(e => e.day === currentDayEnum)
      : [];
    const nextClassEntriesCount =
      !isSchoolOpenToday && nextRegularClassInfo
        ? entries.filter(e => e.day === nextRegularClassInfo.dayEnum).length
        : 0;

    const absentSet = new Set(dailyAbsences[todayStr]?.absentTeacherIds || []);

    const activePeriodIndex =
      isSchoolOpenToday &&
      liveWindow &&
      !liveWindow.period.isBreak &&
      !liveWindow.period.isLocked
        ? liveWindow.period.periodIndex
        : null;

    const ongoingEntries =
      activePeriodIndex !== null
        ? todayEntries.filter(e => e.periodIndex === activePeriodIndex)
        : [];

    const busyTeacherIds = new Set(ongoingEntries.map(e => e.teacherId).filter(Boolean));
    const availableTeachersCount = teachers.filter(
      t => !busyTeacherIds.has(t.id) && !absentSet.has(t.id)
    ).length;

    const progressPct = liveWindow
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              ((nowSecondsSinceMidnight - liveWindow.startMinutes * 60) /
                Math.max(60, (liveWindow.endMinutes - liveWindow.startMinutes) * 60)) *
                100
            )
          )
        )
      : 0;

    return {
      todayTotalPeriods: todayEntries.length,
      nextClassEntriesCount,
      activePeriodIndex,
      ongoingCount: ongoingEntries.length,
      availableTeachersCount,
      absentTeachersCount: absentSet.size,
      progressPct,
    };
  }, [
    isSchoolOpenToday,
    entries,
    currentDayEnum,
    nextRegularClassInfo,
    dailyAbsences,
    todayStr,
    liveWindow,
    teachers,
    nowSecondsSinceMidnight,
  ]);

  // Today's proxy & WhatsApp tracking metrics strictly from proxyLogs
  const proxyMetrics = useMemo(() => {
    const activeToday = proxyLogs.filter(p => p.date === todayStr && p.status !== 'cancelled');
    const accepted = activeToday.filter(p => p.acceptanceStatus === 'accepted').length;
    const declined = activeToday.filter(p => p.acceptanceStatus === 'declined').length;
    const pending = activeToday.length - accepted - declined;
    const unsentWa = activeToday.filter(p => !p.whatsappSentAt).length;
    return { total: activeToday.length, accepted, declined, pending, unsentWa };
  }, [proxyLogs, todayStr]);

  // Routine structural metrics
  const routineStats = useMemo(() => {
    const totalSections = classes.reduce((sum, c) => sum + c.sections.length, 0);
    const uniqueRooms = new Set(
      classes.flatMap(c => c.sections.map(s => (s.roomNumber || '').trim())).filter(Boolean)
    );
    const teachersWithSlots = new Set(entries.map(e => e.teacherId).filter(Boolean)).size;
    return { totalSections, totalRooms: uniqueRooms.size, teachersWithSlots };
  }, [classes, entries]);

  // Annual lesson plan completion metrics
  const annualStats = useMemo(() => {
    const yearPlans = annualPlans.filter(p => p.academicYear === selectedCalendarYear);
    const effectivePlans = yearPlans.length > 0 ? yearPlans : annualPlans;
    const plannedTotal = effectivePlans.reduce((sum, p) => sum + (p.totalClassesPlanned || 0), 0);
    const completedTotal = effectivePlans.reduce((sum, p) => sum + (p.completedClasses || 0), 0);
    const completionPct =
      plannedTotal > 0 ? Math.min(100, Math.round((completedTotal / plannedTotal) * 100)) : 0;

    return {
      planCount: effectivePlans.length,
      chapterCount: lessonPlans.length,
      plannedTotal,
      completedTotal,
      completionPct,
    };
  }, [annualPlans, lessonPlans.length, selectedCalendarYear]);

  // Quick class jump shortcuts
  const quickClasses = useMemo(() => {
    if (classes.length <= 4) return classes;
    const picks: SchoolClass[] = [];
    for (const g of [-2, 6, 9, 10]) {
      const found = classes.find(c => c.numericGrade === g);
      if (found && !picks.some(p => p.id === found.id)) picks.push(found);
    }
    for (const c of classes) {
      if (picks.length >= 4) break;
      if (!picks.some(p => p.id === c.id)) picks.push(c);
    }
    return picks.slice(0, 4);
  }, [classes]);

  // Status pod synced to Academic Calendar + live bell seconds countdown
  const podStatus = useMemo(() => {
    if (todayDayStatus.mode === 'exam_day') {
      return {
        label: t('Exam Day', 'পরীক্ষার দিন'),
        value: t('Active', 'চলমান'),
        tone: 'text-amber-300',
      };
    }
    if (todayDayStatus.mode === 'holiday') {
      return {
        label: t('Holiday', 'ছুটি'),
        value: t('Off Day', 'বন্ধ'),
        tone: 'text-rose-300',
      };
    }
    if (todayDayStatus.mode === 'event_day') {
      return {
        label: t('Event Day', 'ক্যাম্পাস ইভেন্ট'),
        value: t('No Class', 'ক্লাস বন্ধ'),
        tone: 'text-sky-300',
      };
    }
    if (liveWindow) {
      const remainSec = Math.max(0, liveWindow.endMinutes * 60 - nowSecondsSinceMidnight);
      return {
        label: liveWindow.period.isBreak
          ? t('Break Left', 'বিরতি বাকি')
          : t('Remaining', 'বাকি সময়'),
        value: formatCountdown(remainSec),
        tone: liveWindow.period.isBreak ? 'text-amber-300' : 'text-[#e5b95c]',
      };
    }
    if (nextUpcomingWindow) {
      const startSec = Math.max(0, nextUpcomingWindow.startMinutes * 60 - nowSecondsSinceMidnight);
      return {
        label: t('Starts In', 'শুরু হবে'),
        value: formatCountdown(startSec),
        tone: 'text-[#e5b95c]',
      };
    }
    return {
      label: t('Today', 'আজ'),
      value: isBn
        ? `${liveMetrics.todayTotalPeriods} টি ক্লাস`
        : `${liveMetrics.todayTotalPeriods} slots`,
      tone: 'text-emerald-300',
    };
  }, [
    todayDayStatus.mode,
    liveWindow,
    nextUpcomingWindow,
    nowSecondsSinceMidnight,
    liveMetrics.todayTotalPeriods,
    isBn,
    t,
  ]);

  // Concise status strip sentence strictly reflecting Academic Calendar & Routine
  const statusText = useMemo(() => {
    if (!isSchoolOpenToday) {
      const reason = todayDayStatus.reasonLabel || t('Classes Off', 'ক্লাস বন্ধ');
      if (!nextRegularClassInfo) return reason;
      return isBn
        ? `${reason} · পরবর্তী ক্লাস: ${nextRegularClassInfo.formattedBn} (${liveMetrics.nextClassEntriesCount}টি পিরিয়ড)`
        : `${reason} · Next Class: ${nextRegularClassInfo.formattedEn} (${liveMetrics.nextClassEntriesCount} periods)`;
    }
    if (liveWindow) {
      const remainSec = Math.max(0, liveWindow.endMinutes * 60 - nowSecondsSinceMidnight);
      const base = isBn
        ? `${currentPeriodLabel} (${liveWindow.period.startTime} – ${liveWindow.period.endTime}) · বাকি ${formatCountdown(remainSec)}`
        : `${currentPeriodLabel} (${liveWindow.period.startTime} – ${liveWindow.period.endTime}) · ${formatCountdown(remainSec)} left`;
      return todayDayStatus.rawEventNote ? `${base} · ${todayDayStatus.rawEventNote}` : base;
    }
    if (nextUpcomingWindow) {
      return isBn
        ? `পরবর্তী: ${nextPeriodLabel} (${nextUpcomingWindow.period.startTime}) · আজ মোট ${liveMetrics.todayTotalPeriods}টি পিরিয়ড`
        : `Next: ${nextPeriodLabel} at ${nextUpcomingWindow.period.startTime} · ${liveMetrics.todayTotalPeriods} periods scheduled today`;
    }
    return isBn
      ? `আজকের ক্লাস শেষ · ${BN_DAY_MAP[currentDayEnum]} রুটিনে মোট ${liveMetrics.todayTotalPeriods}টি পিরিয়ড`
      : `Classes finished for today · ${liveMetrics.todayTotalPeriods} periods in ${currentDayEnum} routine`;
  }, [
    isSchoolOpenToday,
    todayDayStatus,
    nextRegularClassInfo,
    liveMetrics.nextClassEntriesCount,
    liveMetrics.todayTotalPeriods,
    liveWindow,
    currentPeriodLabel,
    nextUpcomingWindow,
    nextPeriodLabel,
    nowSecondsSinceMidnight,
    currentDayEnum,
    isBn,
    t,
  ]);

  const totalIssues = errorCount + warningCount;
  const englishSchoolName = useMemo(
    () => resolveEnglishSchoolName(settings.schoolName),
    [settings.schoolName]
  );

  const quickActions = useMemo(() => {
    if (canEdit) {
      return [
        {
          id: 'auto-gen',
          label: t('Auto-Fill Routine', 'অটো রুটিন তৈরি'),
          sub: t('Smart generator', 'স্মার্ট জেনারেটর'),
          icon: Wand2,
          iconCls: 'text-[#145343] dark:text-emerald-400',
          onClick: onOpenAutoGenerate,
        },
        {
          id: 'classes-mgmt',
          label: t('Classes & Sections', 'শ্রেণি ও শাখা'),
          sub: isBn ? `${classes.length}টি শ্রেণি` : `${classes.length} classes`,
          icon: BookOpen,
          iconCls: 'text-teal-700 dark:text-teal-400',
          onClick: onOpenClassMgmt,
        },
        {
          id: 'teachers-mgmt',
          label: t('Teachers List', 'শিক্ষক তালিকা'),
          sub: isBn ? `${teachers.length} জন শিক্ষক` : `${teachers.length} faculty`,
          icon: UserCheck,
          iconCls: 'text-[#145343] dark:text-emerald-400',
          onClick: onOpenTeacherMgmt,
        },
        {
          id: 'subjects-mgmt',
          label: t('Subjects & Quotas', 'বিষয় ও কোটা'),
          sub: isBn ? `${subjects.length}টি বিষয়` : `${subjects.length} subjects`,
          icon: Layers,
          iconCls: 'text-amber-700 dark:text-amber-400',
          onClick: onOpenSubjectMgmt,
        },
        {
          id: 'import',
          label: t('Smart Import', 'স্মার্ট ইম্পোর্ট'),
          sub: t('File or photo', 'ফাইল বা ছবি'),
          icon: UploadCloud,
          iconCls: 'text-emerald-700 dark:text-emerald-400',
          onClick: onOpenSmartImport,
        },
        {
          id: 'export',
          label: t('Export Center', 'এক্সপোর্ট সেন্টার'),
          sub: 'PDF / Word / Excel',
          icon: Download,
          iconCls: 'text-[#145343] dark:text-emerald-400',
          onClick: onOpenExport,
        },
        {
          id: 'settings',
          label: t('Bell & Backup', 'ঘণ্টা ও ব্যাকআপ'),
          sub: t('Schedule settings', 'সময়সূচি সেটিংস'),
          icon: SettingsIcon,
          iconCls: 'text-stone-600 dark:text-slate-300',
          onClick: onOpenSettings,
        },
      ];
    }

    return [
      {
        id: 'export',
        label: t('Download Routine', 'রুটিন ডাউনলোড'),
        sub: 'PDF / Word / Excel',
        icon: Download,
        iconCls: 'text-[#145343] dark:text-emerald-400',
        onClick: onOpenExport,
      },
      {
        id: 'print',
        label: t('Print View', 'প্রিন্ট ভিউ'),
        sub: t('A4 print ready', 'A4 প্রিন্ট রেডি'),
        icon: Printer,
        iconCls: 'text-stone-600 dark:text-slate-300',
        onClick: () => window.print(),
      },
      {
        id: 'help',
        label: t('Install App & Guide', 'অ্যাপ ও সহায়িকা'),
        sub: t('PWA & help docs', 'PWA ও গাইডলাইন'),
        icon: HelpCircle,
        iconCls: 'text-teal-700 dark:text-teal-400',
        onClick: onOpenHelpAndInstall,
      },
      ...(!isAuthenticated
        ? [
            {
              id: 'login',
              label: t('Admin Login', 'এডমিন লগইন'),
              sub: t('Edit & proxy access', 'এডিট ও প্রক্সি অ্যাক্সেস'),
              icon: LogIn,
              iconCls: 'text-amber-700 dark:text-amber-400',
              onClick: onOpenLogin,
            },
          ]
        : []),
    ];
  }, [
    canEdit,
    isAuthenticated,
    isBn,
    t,
    classes.length,
    teachers.length,
    subjects.length,
    onOpenAutoGenerate,
    onOpenClassMgmt,
    onOpenTeacherMgmt,
    onOpenSubjectMgmt,
    onOpenSmartImport,
    onOpenExport,
    onOpenSettings,
    onOpenHelpAndInstall,
    onOpenLogin,
  ]);

  const calendarCardStatusText = useMemo(() => {
    if (todayDayStatus.mode === 'exam_day') return t('Exam Day Today', 'আজ পরীক্ষার দিন');
    if (todayDayStatus.mode === 'holiday') return t('Closed Today', 'আজ ছুটি');
    if (todayDayStatus.mode === 'event_day') return t('Event Today', 'আজ ক্যাম্পাস ইভেন্ট');
    return t('Classes Open Today', 'আজ ক্লাস চালু');
  }, [todayDayStatus.mode, t]);

  return (
    <div className={isMobileView ? 'space-y-4' : 'space-y-5'}>
      {/* Row 1: Institutional School Header matching Live Monitor Style */}
      <motion.section
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReducedMotion ? 0.15 : 0.42, ease: EASE_CURVE }}
        className={`${BLOCK_SURFACE_BASE} overflow-hidden shadow-[0_12px_34px_-18px_rgba(15,23,42,0.14)] dark:shadow-[0_18px_44px_-20px_rgba(0,0,0,0.68)]`}
      >
        <div
          className={`border-b border-stone-200/80 dark:border-slate-800/85 flex justify-between ${
            isMobileView
              ? 'px-3.5 py-3 flex-col gap-3'
              : 'px-4 sm:px-5 py-3.5 sm:py-4 flex-col lg:flex-row lg:items-center gap-3.5'
          }`}
        >
          {/* Left: Crest Logo + Highlighted Single-Line School Name & Institutional Information */}
          <div className={`flex items-center min-w-0 ${isMobileView ? 'gap-2.5' : 'gap-3 sm:gap-3.5'}`}>
            <SchoolCrestLogo
              className={
                isMobileView
                  ? 'w-10 h-10 shrink-0'
                  : 'w-10 h-10 sm:w-12 sm:h-12 lg:w-13 lg:h-13 shrink-0'
              }
            />
            <div className="min-w-0 flex-1">
              <SingleLineFitText
                text={englishSchoolName}
                as="h1"
                minPx={10}
                maxPx={isMobileView ? 15.5 : 22.5}
                className="font-extrabold text-stone-900 dark:text-white tracking-[-0.025em]"
              />
              <div
                className={`flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-stone-500 dark:text-slate-400 mt-0.5 ${
                  isMobileView ? 'text-[10.5px]' : 'text-[10.5px] sm:text-xs sm:gap-x-2'
                }`}
              >
                <span className="font-bold text-[#145343] dark:text-emerald-400">
                  {t('Academic Portal', 'একাডেমিক পোর্টাল')}
                </span>
                <span className="text-stone-300 dark:text-slate-700" aria-hidden="true">
                  ·
                </span>
                <span className="font-medium text-stone-600 dark:text-slate-300">
                  {t(`Session ${selectedCalendarYear}`, `শিক্ষাবর্ষ ${selectedCalendarYear}`)}
                </span>
                {settings.schoolEiin && (
                  <>
                    <span className="text-stone-300 dark:text-slate-700" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-[10px] sm:text-[11px] tabular-nums">
                      EIIN: {settings.schoolEiin}
                    </span>
                  </>
                )}
                {settings.schoolCode && (
                  <>
                    <span className="text-stone-300 dark:text-slate-700" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-[10px] sm:text-[11px] tabular-nums">
                      Code: {settings.schoolCode}
                    </span>
                  </>
                )}
              </div>
              {(settings.schoolAddress || settings.principalName) && (
                <div
                  className={`flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-stone-500 dark:text-slate-400 mt-0.5 ${
                    isMobileView ? 'text-[10px]' : 'text-[10.5px] sm:text-[11px] sm:gap-x-2'
                  }`}
                >
                  {settings.schoolAddress && (
                    <span className="truncate max-w-full">{settings.schoolAddress}</span>
                  )}
                  {settings.schoolAddress && settings.principalName && (
                    <span className="text-stone-300 dark:text-slate-700" aria-hidden="true">
                      ·
                    </span>
                  )}
                  {settings.principalName && (
                    <span className="font-medium text-stone-600 dark:text-slate-300 truncate max-w-full">
                      {t('Principal', 'অধ্যক্ষ')}: {settings.principalName}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Unified Digital Clock (with Seconds) & Status Pod */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0.15 : 0.42,
              delay: prefersReducedMotion ? 0 : 0.08,
              ease: EASE_CURVE,
            }}
            className={`rounded-xl bg-gradient-to-br from-[#0e2d24] to-[#081a15] dark:from-[#09211a] dark:to-[#061118] border border-[#1f5143]/80 dark:border-emerald-500/30 text-white flex items-center justify-between sm:justify-start shrink-0 shadow-xs ${
              isMobileView ? 'px-3 py-2 gap-3' : 'px-3.5 py-2.5 gap-3.5'
            }`}
          >
            <div className="min-w-0">
              <div className="text-[10px] font-mono text-emerald-200/80 tabular-nums whitespace-nowrap">
                BDT · {formatDisplayDate(now, isBn)}
              </div>
              <div
                className={`font-mono font-bold text-white tabular-nums tracking-tight leading-tight mt-0.5 whitespace-nowrap ${
                  isMobileView ? 'text-[17px]' : 'text-lg sm:text-xl'
                }`}
              >
                {formatClockWithSeconds(now)}
              </div>
            </div>
            <div className="w-px h-7 sm:h-8 bg-emerald-400/20 shrink-0" aria-hidden="true" />
            <div className="text-right sm:text-left shrink-0">
              <div className="text-[10px] font-semibold text-emerald-200/80 whitespace-nowrap">
                {podStatus.label}
              </div>
              <div
                className={`font-mono font-extrabold tabular-nums leading-tight mt-0.5 whitespace-nowrap ${
                  isMobileView ? 'text-[15px]' : 'text-base sm:text-lg'
                } ${podStatus.tone}`}
              >
                {podStatus.value}
              </div>
            </div>
          </motion.div>
        </div>

        {/* Academic Calendar & Routine Status Strip */}
        <motion.div
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0.12 : 0.34,
            delay: prefersReducedMotion ? 0 : 0.12,
            ease: EASE_CURVE,
          }}
          className={`bg-[#f7f5f0]/75 dark:bg-[#08101a]/70 flex items-center justify-between gap-2.5 ${
            isMobileView
              ? 'px-3.5 py-2 text-[11px]'
              : 'px-4 sm:px-5 py-2.5 text-xs flex-wrap'
          }`}
        >
          <div className="flex items-center gap-1.5 text-stone-700 dark:text-slate-200 font-medium min-w-0 flex-1">
            <Clock className="w-3.5 h-3.5 text-[#145343] dark:text-emerald-400 shrink-0" />
            <span className="truncate">{statusText}</span>
          </div>
          <div
            className={`font-mono tabular-nums text-stone-500 dark:text-slate-400 font-medium shrink-0 ${
              isMobileView ? 'text-[10px]' : 'text-[11px]'
            }`}
          >
            {isMobileView
              ? todayStr
              : `${isBn ? BN_DAY_MAP[currentDayEnum] : currentDayEnum} · ${todayStr}`}
          </div>
        </motion.div>
      </motion.section>

      {/* Row 2: Priority Focus Bento Grid */}
      <section aria-label={t('Core Features', 'প্রধান ফিচারসমূহ')}>
        <motion.div
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0.12 : 0.32,
            delay: prefersReducedMotion ? 0 : 0.04,
            ease: EASE_CURVE,
          }}
          className="flex items-center justify-between px-0.5 mb-2.5"
        >
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
            {t('Core Features', 'প্রধান ফিচারসমূহ')}
          </h2>
          <span className="text-[11px] text-stone-500 dark:text-slate-400 font-mono tabular-nums">
            {isBn
              ? `${classes.length}টি শ্রেণি · ${teachers.length} জন শিক্ষক · ${entries.length}টি পিরিয়ড`
              : `${classes.length} classes · ${teachers.length} teachers · ${entries.length} periods`}
          </span>
        </motion.div>

        <motion.div
          variants={coreGridVariants}
          initial="hidden"
          animate="visible"
          className={`grid ${
            isMobileView ? 'grid-cols-1 gap-3' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4'
          }`}
        >
          {/* Hero Focus Block: Live Monitor */}
          <motion.div
            variants={summaryCardVariants}
            whileHover={prefersReducedMotion ? undefined : { y: -2 }}
            onClick={() => onNavigateTab('live')}
            role="button"
            tabIndex={0}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onNavigateTab('live');
              }
            }}
            className={`${
              isMobileView ? 'p-4 gap-4' : 'md:col-span-2 lg:col-span-6 p-5 sm:p-6 gap-5'
            } group rounded-2xl border border-[#bfd5cc] dark:border-emerald-500/28 bg-[#eef5f2]/92 dark:bg-[#0d1d1c]/88 backdrop-blur-md flex flex-col justify-between transition-colors duration-200 hover:border-[#145343]/60 dark:hover:border-emerald-400/50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#145343] dark:focus-visible:ring-emerald-400`}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative w-10 h-10 shrink-0">
                    {/* Soft pulsing glow halo */}
                    <motion.span
                      aria-hidden="true"
                      animate={{
                        scale: [1, 1.24, 1],
                        opacity: [0.45, 0.12, 0.45],
                      }}
                      transition={{
                        duration: 2.2,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className={`absolute -inset-1 rounded-2xl blur-[4px] pointer-events-none ${
                        todayDayStatus.mode === 'exam_day' || liveWindow?.period.isBreak
                          ? 'bg-amber-400/70 dark:bg-amber-400/55'
                          : todayDayStatus.mode === 'holiday'
                          ? 'bg-rose-400/65 dark:bg-rose-400/50'
                          : todayDayStatus.mode === 'event_day'
                          ? 'bg-sky-400/70 dark:bg-sky-400/55'
                          : 'bg-emerald-500/70 dark:bg-emerald-400/60'
                      }`}
                    />
                    <div
                      className={`relative w-10 h-10 rounded-xl text-white flex items-center justify-center shadow-[0_0_16px_rgba(20,83,67,0.35)] dark:shadow-[0_0_18px_rgba(52,211,153,0.32)] ${
                        todayDayStatus.mode === 'exam_day'
                          ? 'bg-amber-600 dark:bg-amber-500 shadow-[0_0_16px_rgba(217,119,6,0.35)]'
                          : todayDayStatus.mode === 'holiday'
                          ? 'bg-rose-600 dark:bg-rose-500 shadow-[0_0_16px_rgba(225,29,72,0.3)]'
                          : todayDayStatus.mode === 'event_day'
                          ? 'bg-sky-600 dark:bg-sky-500 shadow-[0_0_16px_rgba(2,132,199,0.35)]'
                          : 'bg-[#145343] dark:bg-emerald-600'
                      }`}
                    >
                      <Radio className="w-5 h-5" />
                    </div>
                    {/* Crisp pulsing indicator dot */}
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5"
                    >
                      <span
                        className={`motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                          todayDayStatus.mode === 'exam_day' || liveWindow?.period.isBreak
                            ? 'bg-amber-400'
                            : todayDayStatus.mode === 'holiday'
                            ? 'bg-rose-400'
                            : todayDayStatus.mode === 'event_day'
                            ? 'bg-sky-400'
                            : 'bg-emerald-400'
                        }`}
                      />
                      <span
                        className={`relative inline-flex rounded-full h-2.5 w-2.5 ring-2 ring-[#eef5f2] dark:ring-[#0d1d1c] ${
                          todayDayStatus.mode === 'exam_day' || liveWindow?.period.isBreak
                            ? 'bg-amber-400'
                            : todayDayStatus.mode === 'holiday'
                            ? 'bg-rose-400'
                            : todayDayStatus.mode === 'event_day'
                            ? 'bg-sky-400'
                            : 'bg-emerald-400'
                        }`}
                      />
                    </span>
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg font-extrabold text-stone-900 dark:text-white leading-tight truncate">
                      Smart Live Monitor
                    </h3>
                    <p className="text-xs text-[#145343] dark:text-emerald-300/90 font-medium mt-0.5 truncate">
                      {isSchoolOpenToday
                        ? liveWindow
                          ? `${t('Now', 'এখন')}: ${currentPeriodLabel}`
                          : t(
                              'Synced with Academic Calendar & Routine',
                              'একাডেমিক ক্যালেন্ডার ও রুটিনের সাথে সংযুক্ত'
                            )
                        : todayDayStatus.reasonLabel ||
                          t('Academic Calendar Off Day', 'একাডেমিক ক্যালেন্ডার বন্ধ')}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#145343] dark:text-emerald-400 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
              </div>

              <p className="text-xs text-stone-700 dark:text-slate-300 leading-relaxed max-w-xl">
                {isSchoolOpenToday
                  ? t(
                      'Track running classes, assigned subjects, substitute coverage, and available teachers in real time.',
                      'চলমান ক্লাস, নির্ধারিত বিষয়, প্রক্সি শিক্ষক ও ফ্রি শিক্ষকদের তালিকা লাইভ পর্যবেক্ষণ করুন।'
                    )
                  : nextRegularClassInfo
                  ? isBn
                    ? `একাডেমিক ক্যালেন্ডার অনুযায়ী আজ নিয়মিত ক্লাস বন্ধ। পরবর্তী নির্ধারিত ক্লাস: ${nextRegularClassInfo.formattedBn}।`
                    : `Regular classes are suspended today according to the Academic Calendar. Next scheduled routine day is ${nextRegularClassInfo.formattedEn}.`
                  : t(
                      'View the live classroom board, daily exam schedule, and campus announcements synced with the calendar.',
                      'ক্যালেন্ডারের সাথে সংযুক্ত লাইভ ক্লাসরুম বোর্ড, পরীক্ষার সময়সূচি ও ক্যাম্পাস নোটিশ দেখুন।'
                    )}
              </p>

              {/* Progress hairline for active bell window */}
              {liveWindow && isSchoolOpenToday && (
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex items-center justify-between text-[11px] font-medium text-stone-600 dark:text-slate-300">
                    <span>{currentPeriodLabel}</span>
                    <span className="font-mono tabular-nums">
                      {liveWindow.period.startTime} – {liveWindow.period.endTime}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-stone-900/10 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#145343] dark:bg-emerald-400 transition-all duration-500"
                      style={{ width: `${liveMetrics.progressPct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <motion.div
                variants={statRowVariants}
                className="grid grid-cols-3 gap-3 pt-4 border-t border-[#145343]/12 dark:border-emerald-400/15"
              >
                <motion.div variants={statItemVariants}>
                  <div className="text-[11px] text-stone-600 dark:text-slate-400">
                    {!isSchoolOpenToday
                      ? t('Next Day Slots', 'পরবর্তী দিনের ক্লাস')
                      : liveMetrics.activePeriodIndex !== null
                      ? t('Running Now', 'এখন চলছে')
                      : t("Today's Slots", 'আজকের ক্লাস')}
                  </div>
                  <div className="font-mono text-xl sm:text-2xl font-bold text-stone-900 dark:text-white tabular-nums mt-0.5">
                    {!isSchoolOpenToday
                      ? liveMetrics.nextClassEntriesCount
                      : liveMetrics.activePeriodIndex !== null
                      ? liveMetrics.ongoingCount
                      : liveMetrics.todayTotalPeriods}
                  </div>
                </motion.div>
                <motion.div variants={statItemVariants}>
                  <div className="text-[11px] text-stone-600 dark:text-slate-400">
                    {isSchoolOpenToday
                      ? t('Free Teachers', 'ফ্রি শিক্ষক')
                      : t('Active Faculty', 'সক্রিয় শিক্ষক')}
                  </div>
                  <div className="font-mono text-xl sm:text-2xl font-bold text-[#145343] dark:text-emerald-400 tabular-nums mt-0.5">
                    {isSchoolOpenToday
                      ? liveMetrics.availableTeachersCount
                      : routineStats.teachersWithSlots}
                  </div>
                </motion.div>
                <motion.div variants={statItemVariants}>
                  <div className="text-[11px] text-stone-600 dark:text-slate-400">
                    {t('Absent Today', 'আজ অনুপস্থিত')}
                  </div>
                  <div
                    className={`font-mono text-xl sm:text-2xl font-bold tabular-nums mt-0.5 ${
                      liveMetrics.absentTeachersCount > 0
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-stone-900 dark:text-white'
                    }`}
                  >
                    {liveMetrics.absentTeachersCount}
                  </div>
                </motion.div>
              </motion.div>

              <div className="flex items-center justify-between gap-3 flex-wrap">
                <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#145343] group-hover:bg-[#0f3f33] dark:bg-emerald-600 dark:group-hover:bg-emerald-500 text-white text-xs font-bold transition-colors">
                  <span>{t('Open Live Monitor', 'লাইভ মনিটর খুলুন')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    onNavigateTab('master');
                  }}
                  className="text-xs font-semibold text-[#145343] dark:text-emerald-300 hover:underline cursor-pointer"
                >
                  {t('View Master Matrix →', 'মাস্টার ম্যাট্রিক্স দেখুন →')}
                </button>
              </div>
            </div>
          </motion.div>

          {/* Secondary Focus Block: Class Routines */}
          <motion.div
            variants={summaryCardVariants}
            whileHover={prefersReducedMotion ? undefined : { y: -2 }}
            onClick={() => onNavigateTab('classes')}
            role="button"
            tabIndex={0}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onNavigateTab('classes');
              }
            }}
            className={`${
              isMobileView ? '' : 'lg:col-span-3'
            } ${BLOCK_SURFACE_BASE} ${BLOCK_INTERACTIVE_HOVER} group p-5 flex flex-col justify-between gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#145343] dark:focus-visible:ring-emerald-400`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="w-9 h-9 rounded-xl bg-[#eef5f2] dark:bg-emerald-950/70 text-[#145343] dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4" />
                </div>
                <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-[#145343] dark:group-hover:text-emerald-400 transition-all group-hover:translate-x-0.5" />
              </div>

              <div>
                <h3 className="text-sm sm:text-[15px] font-bold text-stone-900 dark:text-white">
                  {t('Class Routines', 'শ্রেণি রুটিন')}
                </h3>
                <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {t(
                    'Weekly timetables for Play to Class 10 with drag-and-drop period swapping.',
                    'Play থেকে Class 10 পর্যন্ত সাপ্তাহিক রুটিন ও ড্র্যাগ-অ্যান্ড-ড্রপ পিরিয়ড পরিবর্তন।'
                  )}
                </p>
              </div>
            </div>

            <div className="space-y-3.5">
              <div className="flex items-baseline justify-between gap-2 pt-3 border-t border-stone-100 dark:border-slate-800">
                <div>
                  <span className="font-mono text-xl font-bold text-stone-900 dark:text-white tabular-nums">
                    {classes.length}
                  </span>
                  <span className="text-[11px] text-stone-500 dark:text-slate-400 ml-1">
                    {t('classes', 'শ্রেণি')}
                  </span>
                </div>
                <div>
                  <span className="font-mono text-sm font-bold text-stone-700 dark:text-slate-200 tabular-nums">
                    {routineStats.totalSections}
                  </span>
                  <span className="text-[11px] text-stone-500 dark:text-slate-400 ml-1">
                    {t('sections', 'শাখা')}
                  </span>
                </div>
              </div>

              {quickClasses.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {quickClasses.map(cls => {
                    const firstSec = cls.sections[0];
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          if (firstSec) {
                            onOpenClassSection(cls.id, firstSec.id);
                          } else {
                            onNavigateTab('classes');
                          }
                        }}
                        className="px-2 py-1 text-[11px] font-semibold text-stone-700 dark:text-slate-200 bg-stone-100 dark:bg-slate-800/80 hover:bg-[#eef5f2] hover:text-[#145343] dark:hover:bg-emerald-950/70 dark:hover:text-emerald-300 rounded-md transition-colors cursor-pointer"
                      >
                        {cls.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>

          {/* Secondary Focus Block #2: Proxy & WhatsApp (Editors) OR Teacher Routines (Viewers) */}
          {canEdit ? (
            <motion.div
              variants={summaryCardVariants}
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              onClick={() => onNavigateTab('proxy')}
              role="button"
              tabIndex={0}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onNavigateTab('proxy');
                }
              }}
              className={`${
                isMobileView ? '' : 'lg:col-span-3'
              } ${BLOCK_SURFACE_BASE} ${BLOCK_INTERACTIVE_HOVER} group p-5 flex flex-col justify-between gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <UserMinus className="w-4 h-4" />
                  </div>
                  <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-all group-hover:translate-x-0.5" />
                </div>

                <div>
                  <h3 className="text-sm sm:text-[15px] font-bold text-stone-900 dark:text-white">
                    {t('Proxy & Dispatch', 'প্রক্সি ও WhatsApp ডিসপ্যাচ')}
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {t(
                      'Assign substitute teachers, track acceptance status, and dispatch via WhatsApp.',
                      'বদলি শিক্ষক নির্ধারণ, সম্মতির অবস্থা ও WhatsApp এ তাৎক্ষণিক বার্তা পাঠান।'
                    )}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-stone-100 dark:border-slate-800">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="font-mono text-xl font-bold text-stone-900 dark:text-white tabular-nums">
                      {proxyMetrics.total}
                    </span>
                    <span className="text-[11px] text-stone-500 dark:text-slate-400 ml-1">
                      {t('assigned today', 'আজ নির্ধারিত')}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                    {isBn ? `${proxyMetrics.accepted} গৃহীত` : `${proxyMetrics.accepted} accepted`}
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-slate-400">
                  <span className="flex items-center gap-1">
                    <MessageSquare className="w-3 h-3 shrink-0" />
                    <span className="font-mono tabular-nums">{proxyMetrics.unsentWa}</span>{' '}
                    {t('unsent', 'বাকি')}
                  </span>
                  <span className="font-mono tabular-nums">
                    {isBn ? `${proxyMetrics.pending} অপেক্ষমাণ` : `${proxyMetrics.pending} pending`}
                  </span>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              variants={summaryCardVariants}
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              onClick={() => onNavigateTab('teachers')}
              role="button"
              tabIndex={0}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onNavigateTab('teachers');
                }
              }}
              className={`${
                isMobileView ? '' : 'lg:col-span-3'
              } ${BLOCK_SURFACE_BASE} ${BLOCK_INTERACTIVE_HOVER} group p-5 flex flex-col justify-between gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#145343] dark:focus-visible:ring-emerald-400`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-[#145343] dark:group-hover:text-emerald-400 transition-all group-hover:translate-x-0.5" />
                </div>

                <div>
                  <h3 className="text-sm sm:text-[15px] font-bold text-stone-900 dark:text-white">
                    {t('Teacher Routines', 'শিক্ষক রুটিন')}
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {t(
                      'Browse weekly periods, assigned rooms, and workload for every teacher.',
                      'সকল শিক্ষকের সাপ্তাহিক পিরিয়ড, কক্ষ নম্বর ও কাজের চাপ দেখুন।'
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-baseline justify-between gap-2 pt-3 border-t border-stone-100 dark:border-slate-800">
                <div>
                  <span className="font-mono text-xl font-bold text-stone-900 dark:text-white tabular-nums">
                    {teachers.length}
                  </span>
                  <span className="text-[11px] text-stone-500 dark:text-slate-400 ml-1">
                    {t('teachers', 'শিক্ষক')}
                  </span>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-slate-400">
                  {isBn
                    ? `${routineStats.teachersWithSlots} সক্রিয়`
                    : `${routineStats.teachersWithSlots} active`}
                </span>
              </div>
            </motion.div>
          )}
        </motion.div>
      </section>

      {/* Row 3: Workspace Modules */}
      <section aria-label={t('Workspace Modules', 'ওয়ার্কস্পেস মডিউলসমূহ')}>
        <motion.div
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0.12 : 0.32,
            delay: prefersReducedMotion ? 0 : 0.1,
            ease: EASE_CURVE,
          }}
          className="flex items-center justify-between px-0.5 mb-2.5"
        >
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
            {t('Workspace Modules', 'ওয়ার্কস্পেস মডিউলসমূহ')}
          </h2>
        </motion.div>

        <motion.div
          variants={modulesGridVariants}
          initial="hidden"
          animate="visible"
          className={`grid gap-3.5 ${
            isMobileView ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'
          }`}
        >
          {/* Teacher Routines (Editors) */}
          {canEdit && (
            <motion.button
              type="button"
              variants={summaryCardVariants}
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
              onClick={() => onNavigateTab('teachers')}
              className={`${BLOCK_SURFACE_BASE} ${BLOCK_INTERACTIVE_HOVER} group p-4 text-left flex flex-col justify-between gap-3.5`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-[#145343] dark:group-hover:text-emerald-400 transition-transform group-hover:translate-x-0.5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                  {t('Teacher Routines', 'শিক্ষক রুটিন')}
                </h3>
                <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 leading-snug">
                  {t(
                    'Personal schedules, daily load & QR cards',
                    'ব্যক্তিগত সময়সূচি, দৈনিক ক্লাস ও QR কার্ড'
                  )}
                </p>
              </div>
              <div className="pt-2.5 border-t border-stone-100 dark:border-slate-800 flex items-center justify-between text-[11px] w-full">
                <span className="text-stone-500 dark:text-slate-400">
                  {t('Active faculty', 'সক্রিয় শিক্ষক')}
                </span>
                <span className="font-mono font-bold text-stone-900 dark:text-white tabular-nums">
                  {routineStats.teachersWithSlots} / {teachers.length}
                </span>
              </div>
            </motion.button>
          )}

          {/* Master Matrix */}
          <motion.button
            type="button"
            variants={summaryCardVariants}
            whileHover={prefersReducedMotion ? undefined : { y: -2 }}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
            onClick={() => onNavigateTab('master')}
            className={`${BLOCK_SURFACE_BASE} ${BLOCK_INTERACTIVE_HOVER} group p-4 text-left flex flex-col justify-between gap-3.5`}
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <div className="w-8 h-8 rounded-lg bg-[#eef5f2] dark:bg-emerald-950/60 text-[#145343] dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Grid3X3 className="w-4 h-4" />
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-[#145343] dark:group-hover:text-emerald-400 transition-transform group-hover:translate-x-0.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                {t('Master Matrix', 'মাস্টার ম্যাট্রিক্স')}
              </h3>
              <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 leading-snug">
                {t(
                  'Unified campus-wide timetable overview',
                  'সম্পূর্ণ প্রতিষ্ঠানের সমন্বিত রুটিন ভিউ'
                )}
              </p>
            </div>
            <div className="pt-2.5 border-t border-stone-100 dark:border-slate-800 flex items-center justify-between text-[11px] w-full">
              <span className="text-stone-500 dark:text-slate-400">
                {t('Working days', 'কর্মদিবস')}
              </span>
              <span className="font-mono font-bold text-stone-900 dark:text-white tabular-nums">
                {isBn
                  ? `${workingDays.length} দিন · ${routineStats.totalRooms} কক্ষ`
                  : `${workingDays.length} days · ${routineStats.totalRooms} rooms`}
              </span>
            </div>
          </motion.button>

          {/* Annual Lesson Plan */}
          <motion.button
            type="button"
            variants={summaryCardVariants}
            whileHover={prefersReducedMotion ? undefined : { y: -2 }}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
            onClick={() => onNavigateTab('annual-plan')}
            className={`${BLOCK_SURFACE_BASE} ${BLOCK_INTERACTIVE_HOVER} group p-4 text-left flex flex-col justify-between gap-3.5`}
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                <ClipboardList className="w-4 h-4" />
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-[#145343] dark:group-hover:text-emerald-400 transition-transform group-hover:translate-x-0.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                {t('Annual Lesson Plan', 'বার্ষিক লেসন প্ল্যান')}
              </h3>
              <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 leading-snug">
                {t(
                  'Subject-term class chart & syllabus progress',
                  'বিষয়ভিত্তিক ক্লাস চার্ট ও সিলেবাস অগ্রগতি'
                )}
              </p>
            </div>
            <div className="pt-2.5 border-t border-stone-100 dark:border-slate-800 space-y-1.5 w-full">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-stone-500 dark:text-slate-400">
                  {isBn
                    ? `${annualStats.planCount}টি বিষয় পরিকল্পনা`
                    : `${annualStats.planCount} subject plans`}
                </span>
                <span className="font-mono font-bold text-stone-900 dark:text-white tabular-nums">
                  {annualStats.completionPct}%
                </span>
              </div>
              <div className="h-1 w-full rounded-full bg-stone-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-600 dark:bg-amber-400 transition-all"
                  style={{ width: `${annualStats.completionPct}%` }}
                />
              </div>
            </div>
          </motion.button>

          {/* Academic Calendar */}
          <motion.button
            type="button"
            variants={summaryCardVariants}
            whileHover={prefersReducedMotion ? undefined : { y: -2 }}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
            onClick={() => onNavigateTab('academic-calendar')}
            className={`${BLOCK_SURFACE_BASE} ${BLOCK_INTERACTIVE_HOVER} group p-4 text-left flex flex-col justify-between gap-3.5`}
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <div className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <CalendarDays className="w-4 h-4" />
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-[#145343] dark:group-hover:text-emerald-400 transition-transform group-hover:translate-x-0.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                {t(
                  `Academic Calendar ${selectedCalendarYear}`,
                  `একাডেমিক ক্যালেন্ডার ${selectedCalendarYear}`
                )}
              </h3>
              <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 leading-snug">
                {t(
                  'Holidays, exam dates & campus schedule',
                  'ছুটি, পরীক্ষার তারিখ ও ক্যাম্পাস সময়সূচি'
                )}
              </p>
            </div>
            <div className="pt-2.5 border-t border-stone-100 dark:border-slate-800 flex items-center justify-between text-[11px] w-full">
              <span className="text-stone-500 dark:text-slate-400 truncate max-w-[140px]">
                {calendarCardStatusText}
              </span>
              <span className="font-mono font-bold text-stone-900 dark:text-white tabular-nums shrink-0">
                {isBn
                  ? `${activeYearOffDaysCount} দিন ছুটি`
                  : `${activeYearOffDaysCount} off days`}
              </span>
            </div>
          </motion.button>

          {/* Viewers get Export Center card here to keep 4-col balance */}
          {!canEdit && (
            <motion.button
              type="button"
              variants={summaryCardVariants}
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
              onClick={onOpenExport}
              className={`${BLOCK_SURFACE_BASE} ${BLOCK_INTERACTIVE_HOVER} group p-4 text-left flex flex-col justify-between gap-3.5`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <div className="w-8 h-8 rounded-lg bg-[#eef5f2] dark:bg-emerald-950/60 text-[#145343] dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Download className="w-4 h-4" />
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-[#145343] dark:group-hover:text-emerald-400 transition-transform group-hover:translate-x-0.5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                  {t('Export Center', 'এক্সপোর্ট সেন্টার')}
                </h3>
                <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 leading-snug">
                  {t(
                    'Download A4 PDF, Word & Excel files',
                    'A4 PDF, Word ও Excel ফাইল ডাউনলোড করুন'
                  )}
                </p>
              </div>
              <div className="pt-2.5 border-t border-stone-100 dark:border-slate-800 flex items-center justify-between text-[11px] w-full">
                <span className="text-stone-500 dark:text-slate-400">
                  {t('Optimized size', 'অপ্টিমাইজড সাইজ')}
                </span>
                <span className="font-mono font-bold text-[#145343] dark:text-emerald-400">
                  PDF · DOC
                </span>
              </div>
            </motion.button>
          )}
        </motion.div>

        {/* Admin Governance Row (Audit + Control Panel) */}
        {canEdit && (
          <motion.div
            variants={governanceGridVariants}
            initial="hidden"
            animate="visible"
            className={`grid gap-3.5 mt-3.5 ${
              isSuperAdmin && !isMobileView ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            <motion.button
              type="button"
              variants={summaryCardVariants}
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
              onClick={() => onNavigateTab('conflicts')}
              className={`${BLOCK_SURFACE_BASE} ${BLOCK_INTERACTIVE_HOVER} group p-4 flex items-center justify-between gap-4 text-left`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    errorCount > 0
                      ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
                      : warningCount > 0
                      ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400'
                      : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {totalIssues > 0 ? (
                    <AlertTriangle className="w-4 h-4" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-stone-900 dark:text-white truncate">
                    {t('Routine Audit & Conflicts', 'রুটিন অডিট ও সংঘর্ষ')}
                  </h3>
                  <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 truncate">
                    {errorCount > 0
                      ? isBn
                        ? `${errorCount}টি গুরুতর সংঘর্ষ ও ${warningCount}টি সতর্কতা পাওয়া গেছে`
                        : `${errorCount} critical conflict${errorCount > 1 ? 's' : ''} and ${warningCount} warning${warningCount === 1 ? '' : 's'} detected`
                      : warningCount > 0
                      ? isBn
                        ? `${warningCount}টি সতর্কতা পর্যালোচনা করা প্রয়োজন`
                        : `${warningCount} pacing warning${warningCount > 1 ? 's' : ''} to review`
                      : t(
                          'All scheduling rules verified — zero conflicts',
                          'সকল রুটিন নিয়ম যাচাইকৃত — কোনো সংঘর্ষ নেই'
                        )}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {totalIssues > 0 ? (
                  <span
                    className={`font-mono text-sm font-bold tabular-nums ${
                      errorCount > 0
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {totalIssues}
                  </span>
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                )}
                <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-[#145343] dark:group-hover:text-emerald-400 transition-transform group-hover:translate-x-0.5" />
              </div>
            </motion.button>

            {isSuperAdmin && (
              <motion.button
                type="button"
                variants={summaryCardVariants}
                whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
                onClick={() => onNavigateTab('control-panel')}
                className={`${BLOCK_SURFACE_BASE} ${BLOCK_INTERACTIVE_HOVER} group p-4 flex items-center justify-between gap-4 text-left`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#145343] dark:bg-emerald-700 text-white flex items-center justify-center shrink-0">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-stone-900 dark:text-white truncate">
                      {t('Super Admin Control Panel', 'Super Admin কন্ট্রোল প্যানেল')}
                    </h3>
                    <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 truncate">
                      {t(
                        'Manage admin roles, access status & audit logs',
                        'এডমিন ভূমিকা, অ্যাক্সেস স্ট্যাটাস ও অডিট লগ পরিচালনা করুন'
                      )}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-[#145343] dark:group-hover:text-emerald-400 transition-transform group-hover:translate-x-0.5 shrink-0" />
              </motion.button>
            )}
          </motion.div>
        )}
      </section>

      {/* Row 4: Quick Actions & Tools */}
      <section aria-label={t('Quick Actions & Tools', 'দ্রুত টুলস ও সহায়তা')}>
        <motion.div
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0.12 : 0.32,
            delay: prefersReducedMotion ? 0 : 0.14,
            ease: EASE_CURVE,
          }}
          className="flex items-center justify-between px-0.5 mb-2.5"
        >
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
            {canEdit
              ? t('Quick Actions & Setup', 'দ্রুত টুলস ও সেটআপ')
              : t('Quick Tools & Support', 'দ্রুত টুলস ও সহায়তা')}
          </h2>
        </motion.div>

        <motion.div
          variants={quickActionsGridVariants}
          initial="hidden"
          animate="visible"
          className={`grid gap-2.5 ${
            isMobileView
              ? 'grid-cols-2'
              : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7'
          }`}
        >
          {quickActions.map(action => {
            const Icon = action.icon;
            return (
              <motion.button
                key={action.id}
                type="button"
                variants={compactCardVariants}
                whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                onClick={action.onClick}
                className={`${BLOCK_SURFACE_BASE} ${BLOCK_INTERACTIVE_HOVER} p-3 text-left flex flex-col gap-2 min-h-[78px]`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${action.iconCls}`} />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-stone-900 dark:text-white leading-tight truncate">
                    {action.label}
                  </div>
                  <div className="text-[10px] text-stone-500 dark:text-slate-400 mt-0.5 truncate">
                    {action.sub}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </motion.div>
      </section>
    </div>
  );
};
