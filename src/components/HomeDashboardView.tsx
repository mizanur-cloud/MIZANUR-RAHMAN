import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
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
import { useViewMode } from '../context/ViewModeContext';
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

const EASE_CURVE = [0.16, 1, 0.3, 1] as const;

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

function formatEnglishDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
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

function findNextActiveClassDate(params: {
  fromDate: Date;
  offDateSet: Set<string>;
  calendarOverrides?: Record<string, AcademicCalendarDayOverride>;
  workingDays: DayOfWeek[];
}): { dateKey: string; dayEnum: DayOfWeek; formattedEn: string } | null {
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
  const [now, setNow] = useState<Date>(() => new Date());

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

    if (!isTodayWorkingDay) {
      return {
        mode: 'holiday',
        reasonLabel: rawEventLabel
          ? toEnglishText(rawEventLabel, `${currentDayEnum} · Weekly Off`)
          : `${currentDayEnum} · Weekly Off`,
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
            reasonLabel: toEnglishText(rawEventLabel, 'Scheduled Exam Day (Regular Classes Off)'),
            rawEventNote: null,
          };
        }
        return {
          mode: 'holiday',
          reasonLabel: toEnglishText(rawEventLabel, 'Academic Calendar Holiday (Class Off)'),
          rawEventNote: null,
        };
      }

      if (hasBlue) {
        return {
          mode: 'regular_class',
          reasonLabel: null,
          rawEventNote: rawEventLabel ? toEnglishText(rawEventLabel, '') || null : null,
        };
      }

      if (isOliveExam) {
        return {
          mode: 'exam_day',
          reasonLabel: toEnglishText(rawEventLabel, 'Scheduled Exam Day (Regular Classes Off)'),
          rawEventNote: null,
        };
      }

      if (isHolidayColor) {
        return {
          mode: 'holiday',
          reasonLabel: toEnglishText(rawEventLabel, 'Academic Calendar Holiday (Class Off)'),
          rawEventNote: null,
        };
      }

      return {
        mode: 'event_day',
        reasonLabel: toEnglishText(rawEventLabel, 'Campus Event (Regular Classes Off)'),
        rawEventNote: null,
      };
    }

    if (isTodayCalendarOffDay) {
      return {
        mode: 'holiday',
        reasonLabel: 'Academic Calendar Holiday (Class Off)',
        rawEventNote: null,
      };
    }

    return {
      mode: 'regular_class',
      reasonLabel: null,
      rawEventNote: null,
    };
  }, [todayStr, calendarOverrides, isTodayWorkingDay, isTodayCalendarOffDay, currentDayEnum]);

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

  const currentPeriodLabelEn = useMemo(
    () =>
      liveWindow
        ? toEnglishText(
            liveWindow.period.label,
            liveWindow.period.isBreak ? 'Tiffin Break' : `Period ${liveWindow.period.periodIndex}`
          )
        : null,
    [liveWindow]
  );

  const nextPeriodLabelEn = useMemo(
    () =>
      nextUpcomingWindow
        ? toEnglishText(
            nextUpcomingWindow.period.label,
            `Period ${nextUpcomingWindow.period.periodIndex}`
          )
        : null,
    [nextUpcomingWindow]
  );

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
      return { label: 'Exam Day', value: 'Active', tone: 'text-amber-300' };
    }
    if (todayDayStatus.mode === 'holiday') {
      return { label: 'Holiday', value: 'Off Day', tone: 'text-rose-300' };
    }
    if (todayDayStatus.mode === 'event_day') {
      return { label: 'Event Day', value: 'No Class', tone: 'text-sky-300' };
    }
    if (liveWindow) {
      const remainSec = Math.max(0, liveWindow.endMinutes * 60 - nowSecondsSinceMidnight);
      return {
        label: liveWindow.period.isBreak ? 'Break Left' : 'Remaining',
        value: formatCountdown(remainSec),
        tone: liveWindow.period.isBreak ? 'text-amber-300' : 'text-[#e5b95c]',
      };
    }
    if (nextUpcomingWindow) {
      const startSec = Math.max(0, nextUpcomingWindow.startMinutes * 60 - nowSecondsSinceMidnight);
      return {
        label: 'Starts In',
        value: formatCountdown(startSec),
        tone: 'text-[#e5b95c]',
      };
    }
    return {
      label: 'Today',
      value: `${liveMetrics.todayTotalPeriods} slots`,
      tone: 'text-emerald-300',
    };
  }, [todayDayStatus.mode, liveWindow, nextUpcomingWindow, nowSecondsSinceMidnight, liveMetrics.todayTotalPeriods]);

  // Concise status strip sentence strictly reflecting Academic Calendar & Routine
  const statusText = useMemo(() => {
    if (!isSchoolOpenToday) {
      const reason = todayDayStatus.reasonLabel || 'Classes Off';
      return nextRegularClassInfo
        ? `${reason} · Next Class: ${nextRegularClassInfo.formattedEn} (${liveMetrics.nextClassEntriesCount} periods)`
        : reason;
    }
    if (liveWindow) {
      const remainSec = Math.max(0, liveWindow.endMinutes * 60 - nowSecondsSinceMidnight);
      const base = `${currentPeriodLabelEn} (${liveWindow.period.startTime} – ${liveWindow.period.endTime}) · ${formatCountdown(remainSec)} left`;
      return todayDayStatus.rawEventNote ? `${base} · ${todayDayStatus.rawEventNote}` : base;
    }
    if (nextUpcomingWindow) {
      return `Next: ${nextPeriodLabelEn} at ${nextUpcomingWindow.period.startTime} · ${liveMetrics.todayTotalPeriods} periods scheduled today`;
    }
    return `Classes finished for today · ${liveMetrics.todayTotalPeriods} periods in ${currentDayEnum} routine`;
  }, [
    isSchoolOpenToday,
    todayDayStatus,
    nextRegularClassInfo,
    liveMetrics.nextClassEntriesCount,
    liveMetrics.todayTotalPeriods,
    liveWindow,
    currentPeriodLabelEn,
    nextUpcomingWindow,
    nextPeriodLabelEn,
    nowSecondsSinceMidnight,
    currentDayEnum,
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
          label: 'Auto-Fill Routine',
          sub: 'Smart generator',
          icon: Wand2,
          iconCls: 'text-[#145343] dark:text-emerald-400',
          onClick: onOpenAutoGenerate,
        },
        {
          id: 'classes-mgmt',
          label: 'Classes & Sections',
          sub: `${classes.length} classes`,
          icon: BookOpen,
          iconCls: 'text-teal-700 dark:text-teal-400',
          onClick: onOpenClassMgmt,
        },
        {
          id: 'teachers-mgmt',
          label: 'Teachers List',
          sub: `${teachers.length} faculty`,
          icon: UserCheck,
          iconCls: 'text-[#145343] dark:text-emerald-400',
          onClick: onOpenTeacherMgmt,
        },
        {
          id: 'subjects-mgmt',
          label: 'Subjects & Quotas',
          sub: `${subjects.length} subjects`,
          icon: Layers,
          iconCls: 'text-amber-700 dark:text-amber-400',
          onClick: onOpenSubjectMgmt,
        },
        {
          id: 'import',
          label: 'Smart Import',
          sub: 'File or photo',
          icon: UploadCloud,
          iconCls: 'text-emerald-700 dark:text-emerald-400',
          onClick: onOpenSmartImport,
        },
        {
          id: 'export',
          label: 'Export Center',
          sub: 'PDF / Word / Excel',
          icon: Download,
          iconCls: 'text-[#145343] dark:text-emerald-400',
          onClick: onOpenExport,
        },
        {
          id: 'settings',
          label: 'Bell & Backup',
          sub: 'Schedule settings',
          icon: SettingsIcon,
          iconCls: 'text-stone-600 dark:text-slate-300',
          onClick: onOpenSettings,
        },
      ];
    }

    return [
      {
        id: 'export',
        label: 'Download Routine',
        sub: 'PDF / Word / Excel',
        icon: Download,
        iconCls: 'text-[#145343] dark:text-emerald-400',
        onClick: onOpenExport,
      },
      {
        id: 'print',
        label: 'Print View',
        sub: 'A4 print ready',
        icon: Printer,
        iconCls: 'text-stone-600 dark:text-slate-300',
        onClick: () => window.print(),
      },
      {
        id: 'help',
        label: 'Install App & Guide',
        sub: 'PWA & help docs',
        icon: HelpCircle,
        iconCls: 'text-teal-700 dark:text-teal-400',
        onClick: onOpenHelpAndInstall,
      },
      ...(!isAuthenticated
        ? [
            {
              id: 'login',
              label: 'Admin Login',
              sub: 'Edit & proxy access',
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
    if (todayDayStatus.mode === 'exam_day') return 'Exam Day Today';
    if (todayDayStatus.mode === 'holiday') return 'Closed Today';
    if (todayDayStatus.mode === 'event_day') return 'Event Today';
    return 'Classes Open Today';
  }, [todayDayStatus.mode]);

  return (
    <div className="space-y-5">
      {/* Row 1: Institutional School Header matching Live Monitor Style */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, ease: EASE_CURVE }}
        className={`${BLOCK_SURFACE_BASE} overflow-hidden shadow-[0_12px_34px_-18px_rgba(15,23,42,0.14)] dark:shadow-[0_18px_44px_-20px_rgba(0,0,0,0.68)]`}
      >
        <div
          className={`px-4 sm:px-5 py-3.5 sm:py-4 border-b border-stone-200/80 dark:border-slate-800/85 flex justify-between gap-3.5 ${
            isMobileView ? 'flex-col' : 'flex-col lg:flex-row lg:items-center'
          }`}
        >
          {/* Left: Crest Logo + Highlighted School Name & Institutional Information */}
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <SchoolCrestLogo className="w-11 h-11 sm:w-13 sm:h-13 shrink-0" />
            <div className="min-w-0 flex-1">
              <h1 className="text-base sm:text-xl lg:text-[23px] font-extrabold text-stone-900 dark:text-white tracking-tight leading-snug break-words">
                {englishSchoolName}
              </h1>
              <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                <span className="font-bold text-[#145343] dark:text-emerald-400">
                  Academic Portal
                </span>
                <span className="text-stone-300 dark:text-slate-700" aria-hidden="true">
                  ·
                </span>
                <span className="font-medium text-stone-600 dark:text-slate-300">
                  Session {selectedCalendarYear}
                </span>
                {settings.schoolEiin && (
                  <>
                    <span className="text-stone-300 dark:text-slate-700" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-[11px] tabular-nums">
                      EIIN: {settings.schoolEiin}
                    </span>
                  </>
                )}
                {settings.schoolCode && (
                  <>
                    <span className="text-stone-300 dark:text-slate-700" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-[11px] tabular-nums">
                      Code: {settings.schoolCode}
                    </span>
                  </>
                )}
              </div>
              {(settings.schoolAddress || settings.principalName) && (
                <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-stone-500 dark:text-slate-400 mt-0.5">
                  {settings.schoolAddress && (
                    <span className="truncate max-w-full">{settings.schoolAddress}</span>
                  )}
                  {settings.schoolAddress && settings.principalName && (
                    <span className="text-stone-300 dark:text-slate-700" aria-hidden="true">
                      ·
                    </span>
                  )}
                  {settings.principalName && (
                    <span className="font-medium text-stone-600 dark:text-slate-300">
                      Principal: {settings.principalName}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Unified Digital Clock (with Seconds) & Status Pod */}
          <div className="px-3.5 py-2.5 rounded-xl bg-gradient-to-br from-[#0e2d24] to-[#081a15] dark:from-[#09211a] dark:to-[#061118] border border-[#1f5143]/80 dark:border-emerald-500/30 text-white flex items-center justify-between sm:justify-start gap-3.5 shrink-0 shadow-xs">
            <div>
              <div className="text-[10px] font-mono text-emerald-200/80 tabular-nums whitespace-nowrap">
                BDT · {formatEnglishDate(now)}
              </div>
              <div className="text-lg sm:text-xl font-mono font-bold text-white tabular-nums tracking-tight leading-tight mt-0.5 whitespace-nowrap">
                {formatClockWithSeconds(now)}
              </div>
            </div>
            <div className="w-px h-8 bg-emerald-400/20 shrink-0" aria-hidden="true" />
            <div className="text-right sm:text-left">
              <div className="text-[10px] font-semibold text-emerald-200/80 whitespace-nowrap">
                {podStatus.label}
              </div>
              <div
                className={`text-base sm:text-lg font-mono font-extrabold tabular-nums leading-tight mt-0.5 whitespace-nowrap ${podStatus.tone}`}
              >
                {podStatus.value}
              </div>
            </div>
          </div>
        </div>

        {/* Academic Calendar & Routine Status Strip */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#f7f5f0]/75 dark:bg-[#08101a]/70 flex items-center justify-between gap-3 flex-wrap text-xs">
          <div className="flex items-center gap-1.5 text-stone-700 dark:text-slate-200 font-medium min-w-0">
            <Clock className="w-3.5 h-3.5 text-[#145343] dark:text-emerald-400 shrink-0" />
            <span className="truncate">{statusText}</span>
          </div>
          <div className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-slate-400 font-medium shrink-0">
            {currentDayEnum} · {todayStr}
          </div>
        </div>
      </motion.section>

      {/* Row 2: Priority Focus Bento Grid */}
      <section aria-label="Core Features">
        <div className="flex items-center justify-between px-0.5 mb-2.5">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
            Core Features
          </h2>
          <span className="text-[11px] text-stone-500 dark:text-slate-400 font-mono tabular-nums">
            {classes.length} classes · {teachers.length} teachers · {entries.length} periods
          </span>
        </div>

        <div
          className={`grid gap-4 ${
            isMobileView ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-12'
          }`}
        >
          {/* Hero Focus Block: Live Monitor */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, delay: 0.05, ease: EASE_CURVE }}
            whileHover={{ y: -2 }}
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
              isMobileView ? '' : 'md:col-span-2 lg:col-span-6'
            } group rounded-2xl border border-[#bfd5cc] dark:border-emerald-500/28 bg-[#eef5f2]/92 dark:bg-[#0d1d1c]/88 backdrop-blur-md p-5 sm:p-6 flex flex-col justify-between gap-5 transition-colors duration-200 hover:border-[#145343]/60 dark:hover:border-emerald-400/50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#145343] dark:focus-visible:ring-emerald-400`}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#145343] dark:bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Radio className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg font-extrabold text-stone-900 dark:text-white leading-tight truncate">
                      Smart Live Monitor
                    </h3>
                    <p className="text-xs text-[#145343] dark:text-emerald-300/90 font-medium mt-0.5 truncate">
                      {isSchoolOpenToday
                        ? liveWindow
                          ? `Now: ${currentPeriodLabelEn}`
                          : 'Synced with Academic Calendar & Routine'
                        : todayDayStatus.reasonLabel || 'Academic Calendar Off Day'}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#145343] dark:text-emerald-400 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
              </div>

              <p className="text-xs text-stone-700 dark:text-slate-300 leading-relaxed max-w-xl">
                {isSchoolOpenToday
                  ? 'Track running classes, assigned subjects, substitute coverage, and available teachers in real time.'
                  : nextRegularClassInfo
                  ? `Regular classes are suspended today according to the Academic Calendar. Next scheduled routine day is ${nextRegularClassInfo.formattedEn}.`
                  : 'View the live classroom board, daily exam schedule, and campus announcements synced with the calendar.'}
              </p>

              {/* Progress hairline for active bell window */}
              {liveWindow && isSchoolOpenToday && (
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex items-center justify-between text-[11px] font-medium text-stone-600 dark:text-slate-300">
                    <span>{currentPeriodLabelEn}</span>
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
              <div className="grid grid-cols-3 gap-3 pt-4 border-t border-[#145343]/12 dark:border-emerald-400/15">
                <div>
                  <div className="text-[11px] text-stone-600 dark:text-slate-400">
                    {!isSchoolOpenToday
                      ? 'Next Day Slots'
                      : liveMetrics.activePeriodIndex !== null
                      ? 'Running Now'
                      : "Today's Slots"}
                  </div>
                  <div className="font-mono text-xl sm:text-2xl font-bold text-stone-900 dark:text-white tabular-nums mt-0.5">
                    {!isSchoolOpenToday
                      ? liveMetrics.nextClassEntriesCount
                      : liveMetrics.activePeriodIndex !== null
                      ? liveMetrics.ongoingCount
                      : liveMetrics.todayTotalPeriods}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-stone-600 dark:text-slate-400">
                    {isSchoolOpenToday ? 'Free Teachers' : 'Active Faculty'}
                  </div>
                  <div className="font-mono text-xl sm:text-2xl font-bold text-[#145343] dark:text-emerald-400 tabular-nums mt-0.5">
                    {isSchoolOpenToday
                      ? liveMetrics.availableTeachersCount
                      : routineStats.teachersWithSlots}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-stone-600 dark:text-slate-400">
                    Absent Today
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
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 flex-wrap">
                <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#145343] group-hover:bg-[#0f3f33] dark:bg-emerald-600 dark:group-hover:bg-emerald-500 text-white text-xs font-bold transition-colors">
                  <span>Open Live Monitor</span>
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
                  View Master Matrix →
                </button>
              </div>
            </div>
          </motion.div>

          {/* Secondary Focus Block: Class Routines */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, delay: 0.1, ease: EASE_CURVE }}
            whileHover={{ y: -2 }}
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
                  Class Routines
                </h3>
                <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Weekly timetables for Play to Class 10 with drag-and-drop period swapping.
                </p>
              </div>
            </div>

            <div className="space-y-3.5">
              <div className="flex items-baseline justify-between gap-2 pt-3 border-t border-stone-100 dark:border-slate-800">
                <div>
                  <span className="font-mono text-xl font-bold text-stone-900 dark:text-white tabular-nums">
                    {classes.length}
                  </span>
                  <span className="text-[11px] text-stone-500 dark:text-slate-400 ml-1">classes</span>
                </div>
                <div>
                  <span className="font-mono text-sm font-bold text-stone-700 dark:text-slate-200 tabular-nums">
                    {routineStats.totalSections}
                  </span>
                  <span className="text-[11px] text-stone-500 dark:text-slate-400 ml-1">sections</span>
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
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, delay: 0.14, ease: EASE_CURVE }}
              whileHover={{ y: -2 }}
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
                    Proxy & Dispatch
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Assign substitute teachers, track acceptance status, and dispatch via WhatsApp.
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
                      assigned today
                    </span>
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                    {proxyMetrics.accepted} accepted
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-slate-400">
                  <span className="flex items-center gap-1">
                    <MessageSquare className="w-3 h-3 shrink-0" />
                    <span className="font-mono tabular-nums">{proxyMetrics.unsentWa}</span> unsent
                  </span>
                  <span className="font-mono tabular-nums">{proxyMetrics.pending} pending</span>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, delay: 0.14, ease: EASE_CURVE }}
              whileHover={{ y: -2 }}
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
                    Teacher Routines
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Browse weekly periods, assigned rooms, and workload for every teacher.
                  </p>
                </div>
              </div>

              <div className="flex items-baseline justify-between gap-2 pt-3 border-t border-stone-100 dark:border-slate-800">
                <div>
                  <span className="font-mono text-xl font-bold text-stone-900 dark:text-white tabular-nums">
                    {teachers.length}
                  </span>
                  <span className="text-[11px] text-stone-500 dark:text-slate-400 ml-1">teachers</span>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-slate-400">
                  {routineStats.teachersWithSlots} active
                </span>
              </div>
            </motion.div>
          )}
        </div>
      </section>

      {/* Row 3: Workspace Modules */}
      <section aria-label="Workspace Modules">
        <div className="flex items-center justify-between px-0.5 mb-2.5">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
            Workspace Modules
          </h2>
        </div>

        <div
          className={`grid gap-3.5 ${
            isMobileView ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'
          }`}
        >
          {/* Teacher Routines (Editors) */}
          {canEdit && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.16, ease: EASE_CURVE }}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.99 }}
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
                  Teacher Routines
                </h3>
                <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 leading-snug">
                  Personal schedules, daily load & QR cards
                </p>
              </div>
              <div className="pt-2.5 border-t border-stone-100 dark:border-slate-800 flex items-center justify-between text-[11px] w-full">
                <span className="text-stone-500 dark:text-slate-400">Active faculty</span>
                <span className="font-mono font-bold text-stone-900 dark:text-white tabular-nums">
                  {routineStats.teachersWithSlots} / {teachers.length}
                </span>
              </div>
            </motion.button>
          )}

          {/* Master Matrix */}
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.19, ease: EASE_CURVE }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.99 }}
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
              <h3 className="text-sm font-bold text-stone-900 dark:text-white">Master Matrix</h3>
              <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 leading-snug">
                Unified campus-wide timetable overview
              </p>
            </div>
            <div className="pt-2.5 border-t border-stone-100 dark:border-slate-800 flex items-center justify-between text-[11px] w-full">
              <span className="text-stone-500 dark:text-slate-400">Working days</span>
              <span className="font-mono font-bold text-stone-900 dark:text-white tabular-nums">
                {workingDays.length} days · {routineStats.totalRooms} rooms
              </span>
            </div>
          </motion.button>

          {/* Annual Lesson Plan */}
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.22, ease: EASE_CURVE }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.99 }}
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
                Annual Lesson Plan
              </h3>
              <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 leading-snug">
                Subject-term class chart & syllabus progress
              </p>
            </div>
            <div className="pt-2.5 border-t border-stone-100 dark:border-slate-800 space-y-1.5 w-full">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-stone-500 dark:text-slate-400">
                  {annualStats.planCount} subject plans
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
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.25, ease: EASE_CURVE }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.99 }}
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
                Academic Calendar {selectedCalendarYear}
              </h3>
              <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 leading-snug">
                Holidays, exam dates & campus schedule
              </p>
            </div>
            <div className="pt-2.5 border-t border-stone-100 dark:border-slate-800 flex items-center justify-between text-[11px] w-full">
              <span className="text-stone-500 dark:text-slate-400 truncate max-w-[140px]">
                {calendarCardStatusText}
              </span>
              <span className="font-mono font-bold text-stone-900 dark:text-white tabular-nums shrink-0">
                {activeYearOffDaysCount} off days
              </span>
            </div>
          </motion.button>

          {/* Viewers get Export Center card here to keep 4-col balance */}
          {!canEdit && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.28, ease: EASE_CURVE }}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.99 }}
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
                <h3 className="text-sm font-bold text-stone-900 dark:text-white">Export Center</h3>
                <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 leading-snug">
                  Download A4 PDF, Word & Excel files
                </p>
              </div>
              <div className="pt-2.5 border-t border-stone-100 dark:border-slate-800 flex items-center justify-between text-[11px] w-full">
                <span className="text-stone-500 dark:text-slate-400">Optimized size</span>
                <span className="font-mono font-bold text-[#145343] dark:text-emerald-400">
                  PDF · DOC
                </span>
              </div>
            </motion.button>
          )}
        </div>

        {/* Admin Governance Row (Audit + Control Panel) */}
        {canEdit && (
          <div
            className={`grid gap-3.5 mt-3.5 ${
              isSuperAdmin && !isMobileView ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.28, ease: EASE_CURVE }}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.99 }}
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
                    Routine Audit & Conflicts
                  </h3>
                  <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 truncate">
                    {errorCount > 0
                      ? `${errorCount} critical conflict${errorCount > 1 ? 's' : ''} and ${warningCount} warning${warningCount === 1 ? '' : 's'} detected`
                      : warningCount > 0
                      ? `${warningCount} pacing warning${warningCount > 1 ? 's' : ''} to review`
                      : 'All scheduling rules verified — zero conflicts'}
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
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.3, ease: EASE_CURVE }}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => onNavigateTab('control-panel')}
                className={`${BLOCK_SURFACE_BASE} ${BLOCK_INTERACTIVE_HOVER} group p-4 flex items-center justify-between gap-4 text-left`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#145343] dark:bg-emerald-700 text-white flex items-center justify-center shrink-0">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-stone-900 dark:text-white truncate">
                      Super Admin Control Panel
                    </h3>
                    <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 truncate">
                      Manage admin roles, access status & audit logs
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-[#145343] dark:group-hover:text-emerald-400 transition-transform group-hover:translate-x-0.5 shrink-0" />
              </motion.button>
            )}
          </div>
        )}
      </section>

      {/* Row 4: Quick Actions & Tools */}
      <section aria-label="Quick Actions & Tools">
        <div className="flex items-center justify-between px-0.5 mb-2.5">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
            {canEdit ? 'Quick Actions & Setup' : 'Quick Tools & Support'}
          </h2>
        </div>

        <div
          className={`grid gap-2.5 ${
            isMobileView
              ? 'grid-cols-2'
              : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7'
          }`}
        >
          {quickActions.map((action, idx) => {
            const Icon = action.icon;
            return (
              <motion.button
                key={action.id}
                type="button"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.26, delay: 0.22 + idx * 0.025, ease: EASE_CURVE }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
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
        </div>
      </section>
    </div>
  );
};
