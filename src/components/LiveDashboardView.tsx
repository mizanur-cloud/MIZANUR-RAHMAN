import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DayOfWeek,
  PeriodTiming,
  ProxyLogEntry,
  SchoolClass,
  SchoolSettings,
  Subject,
  Teacher,
  TimetableEntry,
} from '../types';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  DoorOpen,
  Home,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Search,
  Timer,
  UserCheck,
  Users,
} from 'lucide-react';
import { BENGALI_DAY_NAMES, isSlotDismissed } from '../services/scheduleTiers';
import { SchoolCrestLogo } from './SchoolCrestLogo';
import { useViewMode } from '../context/ViewModeContext';
import { TeacherQuickRoutineModal } from './TeacherQuickRoutineModal';

interface LiveDashboardViewProps {
  classes: SchoolClass[];
  teachers: Teacher[];
  subjects: Subject[];
  workingDays: DayOfWeek[];
  periodTimings: PeriodTiming[];
  entries: TimetableEntry[];
  proxyLogs?: ProxyLogEntry[];
  settings: SchoolSettings;
  onSelectClassSection: (classId: string, sectionId: string) => void;
  onSelectTeacher: (teacherId: string) => void;
}

const JS_DAY_TO_ENUM: DayOfWeek[] = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

interface ParsedPeriodWindow {
  period: PeriodTiming;
  startMinutes: number;
  endMinutes: number;
}

function parseTimeStringToMinutes(raw: string, minHintMinutes: number = 0): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().toUpperCase();
  const match = cleaned.match(/^(\d{1,2})[:.](\d{2})(?:\s*(AM|PM))?$/);
  if (!match) return null;

  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const meridiem = match[3];

  if (Number.isNaN(hours) || Number.isNaN(minutes) || minutes < 0 || minutes > 59) {
    return null;
  }

  if (meridiem) {
    if (hours === 12) hours = 0;
    if (meridiem === 'PM') hours += 12;
  } else {
    if (hours * 60 + minutes < minHintMinutes && hours < 12) {
      hours += 12;
    }
  }

  return hours * 60 + minutes;
}

function buildParsedWindows(periodTimings: PeriodTiming[]): ParsedPeriodWindow[] {
  const sorted = [...periodTimings].sort((a, b) => a.periodIndex - b.periodIndex);
  let lastEnd = 7 * 60;
  const result: ParsedPeriodWindow[] = [];

  for (const period of sorted) {
    const start = parseTimeStringToMinutes(period.startTime, lastEnd);
    const end = parseTimeStringToMinutes(period.endTime, start ?? lastEnd);
    if (start !== null && end !== null && end > start) {
      result.push({ period, startMinutes: start, endMinutes: end });
      lastEnd = end;
    }
  }
  return result;
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function toLocalDateKey(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function extractNumericClassLevel(cls: SchoolClass): number | null {
  const bnToEn = cls.name
    .replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .trim();
  const match = bnToEn.match(/^(?:class|শ্রেণি|শ্রেণী)?\s*[-:]?\s*(10|[1-9])\b/i);
  if (!match) return null;
  const level = parseInt(match[1], 10);
  return level >= 1 && level <= 10 ? level : null;
}

interface ResolvedSlotItem {
  entry: TimetableEntry;
  subject?: Subject;
  regularTeacher?: Teacher;
  proxyMatch?: ProxyLogEntry;
  effectiveTeacher?: Teacher;
}

interface SpotlightPlaylistItem {
  key: string;
  classId: string;
  sectionId: string;
  classLevel: number | null;
}

interface SpotlightSummary {
  key: string;
  cls: SchoolClass;
  section: SchoolClass['sections'][number];
  classTeacher?: Teacher;
  isBreak: boolean;
  isDismissed: boolean;
  isHolidayOrOff: boolean;
  currentResolved: ResolvedSlotItem[];
  nextPeriod: PeriodTiming | null;
  nextDismissed: boolean;
  nextResolved: ResolvedSlotItem[];
}

export const LiveDashboardView: React.FC<LiveDashboardViewProps> = ({
  classes,
  teachers,
  subjects,
  workingDays,
  periodTimings,
  entries,
  proxyLogs = [],
  settings,
  onSelectClassSection,
  onSelectTeacher,
}) => {
  const { isMobileView } = useViewMode();
  const [now, setNow] = useState<Date>(() => new Date());
  const [inspectMode, setInspectMode] = useState<'live' | 'manual'>('live');
  const [manualDay, setManualDay] = useState<DayOfWeek>(() => {
    const today = JS_DAY_TO_ENUM[new Date().getDay()];
    return workingDays.includes(today) ? today : workingDays[0] || 'Sunday';
  });
  const [manualPeriodIndex, setManualPeriodIndex] = useState<number>(() => {
    return periodTimings[0]?.periodIndex ?? 1;
  });

  const [viewScope, setViewScope] = useState<'classes' | 'teachers'>('classes');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('all');

  // Interactive teacher quick routine modal
  const [modalTeacherId, setModalTeacherId] = useState<string | null>(null);
  const modalTeacher = useMemo(
    () => (modalTeacherId ? teachers.find(t => t.id === modalTeacherId) || null : null),
    [modalTeacherId, teachers]
  );

  // Build ordered Class 1 -> Class 10 Spotlight playlist (all sections sequentially)
  const spotlightPlaylist = useMemo<SpotlightPlaylistItem[]>(() => {
    const classOneToTen = classes
      .map(cls => ({ cls, level: extractNumericClassLevel(cls) }))
      .filter((item): item is { cls: SchoolClass; level: number } => item.level !== null)
      .sort((a, b) => a.level - b.level);

    const sourceList =
      classOneToTen.length > 0
        ? classOneToTen
        : classes.map(cls => ({ cls, level: null as number | null }));

    const items: SpotlightPlaylistItem[] = [];
    for (const { cls, level } of sourceList) {
      for (const sec of cls.sections) {
        items.push({
          key: `${cls.id}_${sec.id}`,
          classId: cls.id,
          sectionId: sec.id,
          classLevel: level,
        });
      }
    }
    return items;
  }, [classes]);

  // Unique class levels present in Class 1 -> 10 for quick visual step strip
  const classOneToTenTabs = useMemo(() => {
    const map = new Map<number, { level: number; classId: string; firstSectionId: string }>();
    for (const item of spotlightPlaylist) {
      if (item.classLevel !== null && !map.has(item.classLevel)) {
        map.set(item.classLevel, {
          level: item.classLevel,
          classId: item.classId,
          firstSectionId: item.sectionId,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.level - b.level);
  }, [spotlightPlaylist]);

  const [isAutoRotating, setIsAutoRotating] = useState<boolean>(true);
  const [manualJumpToken, setManualJumpToken] = useState<number>(0);

  const [focusTarget, setFocusTarget] = useState<{ classId: string; sectionId: string }>(() => {
    const first = spotlightPlaylist[0];
    if (first) {
      return { classId: first.classId, sectionId: first.sectionId };
    }
    const c = classes[0];
    return {
      classId: c?.id || '',
      sectionId: c?.sections[0]?.id || '',
    };
  });

  // 1-second running clock tick
  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Stable 5-second interval timer that switches between precomputed class summaries smoothly
  useEffect(() => {
    if (!isAutoRotating || spotlightPlaylist.length <= 1 || modalTeacherId !== null) return;

    const rotationTimer = window.setInterval(() => {
      setFocusTarget(prev => {
        const idx = spotlightPlaylist.findIndex(
          item => item.classId === prev.classId && item.sectionId === prev.sectionId
        );
        const nextIdx = idx >= 0 ? (idx + 1) % spotlightPlaylist.length : 0;
        const nextItem = spotlightPlaylist[nextIdx];
        return { classId: nextItem.classId, sectionId: nextItem.sectionId };
      });
    }, 5000);

    return () => window.clearInterval(rotationTimer);
  }, [isAutoRotating, spotlightPlaylist, modalTeacherId, manualJumpToken]);

  const parsedWindows = useMemo(() => buildParsedWindows(periodTimings), [periodTimings]);
  const subjectMap = useMemo(() => new Map(subjects.map(s => [s.id, s])), [subjects]);
  const teacherMap = useMemo(() => new Map(teachers.map(t => [t.id, t])), [teachers]);
  const classMap = useMemo(() => new Map(classes.map(c => [c.id, c])), [classes]);

  const currentDayEnum = JS_DAY_TO_ENUM[now.getDay()];
  const todayDateKey = toLocalDateKey(now);
  const isTodayWorkingDay = workingDays.includes(currentDayEnum);
  const nowSecondsSinceMidnight =
    now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const nowMinutesFloat = nowSecondsSinceMidnight / 60;

  const liveWindow = useMemo(() => {
    if (!isTodayWorkingDay) return null;
    return (
      parsedWindows.find(
        w => nowMinutesFloat >= w.startMinutes && nowMinutesFloat < w.endMinutes
      ) || null
    );
  }, [isTodayWorkingDay, parsedWindows, nowMinutesFloat]);

  const nextUpcomingWindow = useMemo(() => {
    if (!isTodayWorkingDay) return null;
    return parsedWindows.find(w => w.startMinutes > nowMinutesFloat) || null;
  }, [isTodayWorkingDay, parsedWindows, nowMinutesFloat]);

  const activeDay: DayOfWeek = inspectMode === 'live' ? currentDayEnum : manualDay;
  const activePeriod: PeriodTiming | null = useMemo(() => {
    if (inspectMode === 'manual') {
      return periodTimings.find(p => p.periodIndex === manualPeriodIndex) || periodTimings[0] || null;
    }
    return liveWindow?.period || null;
  }, [inspectMode, liveWindow, manualPeriodIndex, periodTimings]);

  const activeWindow = useMemo(() => {
    if (inspectMode === 'manual') {
      return parsedWindows.find(w => w.period.periodIndex === manualPeriodIndex) || null;
    }
    return liveWindow;
  }, [inspectMode, manualPeriodIndex, parsedWindows, liveWindow]);

  const nextPeriodCandidate = useMemo(() => {
    if (activePeriod) {
      return (
        periodTimings.find(
          p => p.periodIndex > activePeriod.periodIndex && !p.isBreak && !p.isLocked
        ) || null
      );
    }
    if (inspectMode === 'live' && nextUpcomingWindow) {
      if (nextUpcomingWindow.period.isBreak || nextUpcomingWindow.period.isLocked) {
        return (
          periodTimings.find(
            p =>
              p.periodIndex > nextUpcomingWindow.period.periodIndex &&
              !p.isBreak &&
              !p.isLocked
          ) || nextUpcomingWindow.period
        );
      }
      return nextUpcomingWindow.period;
    }
    return null;
  }, [activePeriod, inspectMode, nextUpcomingWindow, periodTimings]);

  const isGlobalBreak = Boolean(activePeriod && (activePeriod.isBreak || activePeriod.isLocked));
  const isSchoolOffline = inspectMode === 'live' && (!isTodayWorkingDay || !activePeriod);

  const timingTelemetry = useMemo(() => {
    if (inspectMode === 'manual') {
      return {
        state: activePeriod
          ? activePeriod.isBreak || activePeriod.isLocked
            ? ('break' as const)
            : ('preview' as const)
          : ('off_hours' as const),
        progressPercent: activePeriod ? 100 : 0,
        countdownFormatted: activeWindow
          ? `${Math.round(activeWindow.endMinutes - activeWindow.startMinutes)} মি.`
          : '--:--',
        subLabel: activePeriod ? `${activePeriod.startTime} – ${activePeriod.endTime}` : '',
      };
    }

    if (!isTodayWorkingDay) {
      return {
        state: 'holiday' as const,
        progressPercent: 0,
        countdownFormatted: 'OFF',
        subLabel: 'সাপ্তাহিক ছুটি',
      };
    }

    if (liveWindow) {
      const startSec = liveWindow.startMinutes * 60;
      const endSec = liveWindow.endMinutes * 60;
      const totalSec = Math.max(1, endSec - startSec);
      const elapsedSec = Math.max(0, Math.min(totalSec, nowSecondsSinceMidnight - startSec));
      const remainingSec = Math.max(0, endSec - nowSecondsSinceMidnight);
      const pct = Math.min(100, Math.max(0, (elapsedSec / totalSec) * 100));
      const isBreak = Boolean(liveWindow.period.isBreak || liveWindow.period.isLocked);

      return {
        state: isBreak ? ('break' as const) : ('live' as const),
        progressPercent: pct,
        countdownFormatted: formatCountdown(remainingSec),
        subLabel: isBreak ? 'বিরতি শেষ হতে বাকি' : 'পিরিয়ড শেষ হতে বাকি',
      };
    }

    if (nextUpcomingWindow) {
      const startSec = nextUpcomingWindow.startMinutes * 60;
      const remainingToStart = Math.max(0, startSec - nowSecondsSinceMidnight);
      return {
        state: 'upcoming' as const,
        progressPercent: 0,
        countdownFormatted: formatCountdown(remainingToStart),
        subLabel: `${nextUpcomingWindow.period.label} শুরু হতে বাকি`,
      };
    }

    return {
      state: 'off_hours' as const,
      progressPercent: 0,
      countdownFormatted: 'DONE',
      subLabel: 'বিদ্যালয় সময় সমাপ্ত',
    };
  }, [
    inspectMode,
    activePeriod,
    activeWindow,
    isTodayWorkingDay,
    liveWindow,
    nextUpcomingWindow,
    nowSecondsSinceMidnight,
  ]);

  // Precompute ALL class/section Spotlight summaries ONCE per period/day/data update
  // so 5-second rotation switches between pre-cached summaries with ZERO data reload
  const activePeriodIndexValue = activePeriod?.periodIndex ?? null;
  const nextPeriodIndexValue = nextPeriodCandidate?.periodIndex ?? null;
  const telemetryStateKey = timingTelemetry.state;

  const spotlightSummaryMap = useMemo(() => {
    const activeDayProxies =
      inspectMode === 'live' && activeDay === currentDayEnum
        ? proxyLogs.filter(p => p.date === todayDateKey && p.status !== 'cancelled')
        : [];

    const resolveEntries = (slotEntries: TimetableEntry[]): ResolvedSlotItem[] =>
      slotEntries.map(entry => {
        const sub = subjectMap.get(entry.subjectId);
        const regularTeacher = teacherMap.get(entry.teacherId);
        const proxyMatch = activeDayProxies.find(
          p =>
            p.classId === entry.classId &&
            p.sectionId === entry.sectionId &&
            p.periodIndex === entry.periodIndex &&
            p.subjectId === entry.subjectId
        );
        const proxyTeacher = proxyMatch ? teacherMap.get(proxyMatch.proxyTeacherId) : undefined;
        return {
          entry,
          subject: sub,
          regularTeacher,
          proxyMatch,
          effectiveTeacher: proxyTeacher || regularTeacher,
        };
      });

    const isHolidayOrOff =
      activePeriodIndexValue === null &&
      (telemetryStateKey === 'holiday' ||
        telemetryStateKey === 'off_hours' ||
        telemetryStateKey === 'upcoming');
    const isBreak = Boolean(
      activePeriod && (activePeriod.isBreak || activePeriod.isLocked)
    );

    const map = new Map<string, SpotlightSummary>();

    for (const cls of classes) {
      for (const sec of cls.sections) {
        const key = `${cls.id}_${sec.id}`;
        const classTeacher = sec.classTeacherId
          ? teacherMap.get(sec.classTeacherId)
          : undefined;

        const isDismissed = Boolean(
          activePeriod &&
            !isBreak &&
            isSlotDismissed(cls, activeDay, activePeriod.periodIndex, sec.id, workingDays)
        );

        const currentEntries =
          activePeriod && !isBreak && !isDismissed && !isHolidayOrOff
            ? entries.filter(
                e =>
                  e.classId === cls.id &&
                  e.sectionId === sec.id &&
                  e.day === activeDay &&
                  e.periodIndex === activePeriod.periodIndex
              )
            : [];

        const nextDismissed = Boolean(
          nextPeriodCandidate &&
            isSlotDismissed(cls, activeDay, nextPeriodCandidate.periodIndex, sec.id, workingDays)
        );

        const nextEntries =
          nextPeriodCandidate && !nextDismissed
            ? entries.filter(
                e =>
                  e.classId === cls.id &&
                  e.sectionId === sec.id &&
                  e.day === activeDay &&
                  e.periodIndex === nextPeriodCandidate.periodIndex
              )
            : [];

        map.set(key, {
          key,
          cls,
          section: sec,
          classTeacher,
          isBreak,
          isDismissed,
          isHolidayOrOff,
          currentResolved: resolveEntries(currentEntries),
          nextPeriod: nextPeriodCandidate,
          nextDismissed,
          nextResolved: resolveEntries(nextEntries),
        });
      }
    }

    return map;
  }, [
    classes,
    entries,
    workingDays,
    activeDay,
    activePeriod,
    activePeriodIndexValue,
    nextPeriodCandidate,
    nextPeriodIndexValue,
    telemetryStateKey,
    inspectMode,
    currentDayEnum,
    todayDateKey,
    proxyLogs,
    subjectMap,
    teacherMap,
  ]);

  const activePlaylistIndex = useMemo(
    () =>
      spotlightPlaylist.findIndex(
        item => item.classId === focusTarget.classId && item.sectionId === focusTarget.sectionId
      ),
    [spotlightPlaylist, focusTarget]
  );

  const focusClass = useMemo(
    () => classes.find(c => c.id === focusTarget.classId) || classes[0],
    [classes, focusTarget.classId]
  );
  const focusSection = useMemo(
    () => focusClass?.sections.find(s => s.id === focusTarget.sectionId) || focusClass?.sections[0],
    [focusClass, focusTarget.sectionId]
  );

  const spotlightData: SpotlightSummary | null = useMemo(() => {
    if (!focusClass || !focusSection) return null;
    return spotlightSummaryMap.get(`${focusClass.id}_${focusSection.id}`) || null;
  }, [spotlightSummaryMap, focusClass, focusSection]);

  // Smooth dual-layer slide+fade transition buffer (keeps Spotlight shell & timer ring 100% mounted)
  const [exitingSummary, setExitingSummary] = useState<SpotlightSummary | null>(null);
  const prevSpotlightKeyRef = useRef<string | null>(null);
  const prevSpotlightObjRef = useRef<SpotlightSummary | null>(null);

  useEffect(() => {
    if (!spotlightData) return;
    const prevKey = prevSpotlightKeyRef.current;
    const prevObj = prevSpotlightObjRef.current;

    if (prevKey && prevKey !== spotlightData.key && prevObj) {
      setExitingSummary(prevObj);
      const cleanupTimer = window.setTimeout(() => {
        setExitingSummary(null);
      }, 380);
      prevSpotlightKeyRef.current = spotlightData.key;
      prevSpotlightObjRef.current = spotlightData;
      return () => window.clearTimeout(cleanupTimer);
    }

    prevSpotlightKeyRef.current = spotlightData.key;
    prevSpotlightObjRef.current = spotlightData;
  }, [spotlightData]);

  const jumpToSpotlight = (classId: string, sectionId: string, preserveAuto?: boolean) => {
    setFocusTarget({ classId, sectionId });
    setManualJumpToken(t => t + 1);
    if (!preserveAuto) {
      const targetCls = classMap.get(classId);
      if (targetCls && extractNumericClassLevel(targetCls) === null) {
        setIsAutoRotating(false);
      }
    }
  };

  const stepSpotlight = (direction: -1 | 1) => {
    if (spotlightPlaylist.length === 0) return;
    const baseIdx = activePlaylistIndex >= 0 ? activePlaylistIndex : 0;
    const targetIdx =
      (baseIdx + direction + spotlightPlaylist.length) % spotlightPlaylist.length;
    const nextItem = spotlightPlaylist[targetIdx];
    jumpToSpotlight(nextItem.classId, nextItem.sectionId, true);
  };

  // Build section snapshots for the unified campus board below
  const sectionSnapshots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list: {
      cls: SchoolClass;
      sectionId: string;
      sectionName: string;
      room?: string;
      classTeacher?: Teacher;
      status: 'offline' | 'break' | 'dismissed' | 'active' | 'free';
      currentResolved: ResolvedSlotItem[];
      nextPeriod: PeriodTiming | null;
      nextDismissed: boolean;
      nextResolved: ResolvedSlotItem[];
    }[] = [];

    for (const cls of classes) {
      if (selectedClassFilter !== 'all' && cls.id !== selectedClassFilter) continue;

      for (const sec of cls.sections) {
        const cached = spotlightSummaryMap.get(`${cls.id}_${sec.id}`);
        if (!cached) continue;

        let status: 'offline' | 'break' | 'dismissed' | 'active' | 'free' = 'free';
        if (isSchoolOffline || !activePeriod) {
          status = 'offline';
        } else if (cached.isBreak) {
          status = 'break';
        } else if (cached.isDismissed) {
          status = 'dismissed';
        } else if (cached.currentResolved.length > 0) {
          status = 'active';
        } else {
          status = 'free';
        }

        if (statusFilter === 'active' && status !== 'active') continue;

        if (q) {
          const matchesText =
            cls.name.toLowerCase().includes(q) ||
            sec.name.toLowerCase().includes(q) ||
            (sec.roomNumber || '').toLowerCase().includes(q) ||
            (cached.classTeacher?.name || '').toLowerCase().includes(q) ||
            cached.currentResolved.some(
              r =>
                (r.subject?.name || '').toLowerCase().includes(q) ||
                (r.effectiveTeacher?.name || '').toLowerCase().includes(q) ||
                (r.effectiveTeacher?.initials || '').toLowerCase().includes(q)
            ) ||
            cached.nextResolved.some(
              r =>
                (r.subject?.name || '').toLowerCase().includes(q) ||
                (r.effectiveTeacher?.name || '').toLowerCase().includes(q)
            );
          if (!matchesText) continue;
        }

        list.push({
          cls,
          sectionId: sec.id,
          sectionName: sec.name,
          room: sec.roomNumber,
          classTeacher: cached.classTeacher,
          status,
          currentResolved: cached.currentResolved,
          nextPeriod: cached.nextPeriod,
          nextDismissed: cached.nextDismissed,
          nextResolved: cached.nextResolved,
        });
      }
    }

    return list;
  }, [
    classes,
    selectedClassFilter,
    statusFilter,
    searchQuery,
    spotlightSummaryMap,
    isSchoolOffline,
    activePeriod,
  ]);

  // Campus-wide metrics (unfiltered)
  const metrics = useMemo(() => {
    let totalSections = 0;
    let runningSections = 0;
    let dismissedSections = 0;
    const activeTeacherIds = new Set<string>();

    for (const cls of classes) {
      for (const sec of cls.sections) {
        totalSections += 1;
        const cached = spotlightSummaryMap.get(`${cls.id}_${sec.id}`);
        if (!cached || isSchoolOffline || !activePeriod || cached.isBreak) continue;
        if (cached.isDismissed) {
          dismissedSections += 1;
          continue;
        }
        if (cached.currentResolved.length > 0) {
          runningSections += 1;
          cached.currentResolved.forEach(item => {
            if (item.effectiveTeacher?.id) activeTeacherIds.add(item.effectiveTeacher.id);
          });
        }
      }
    }

    return {
      totalSections,
      runningSections,
      dismissedSections,
      teachersInClass: activeTeacherIds.size,
      freeTeachers: Math.max(0, teachers.length - activeTeacherIds.size),
    };
  }, [classes, teachers.length, spotlightSummaryMap, isSchoolOffline, activePeriod]);

  // Group class sections by SchoolClass for clean hierarchy
  const groupedByClass = useMemo(() => {
    const map = new Map<
      string,
      { cls: SchoolClass; items: typeof sectionSnapshots }
    >();
    for (const item of sectionSnapshots) {
      const existing = map.get(item.cls.id);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(item.cls.id, { cls: item.cls, items: [item] });
      }
    }
    return Array.from(map.values());
  }, [sectionSnapshots]);

  // Teacher directory split into In Class vs Standby/Free (accounts for active proxy swaps too)
  const teacherSnapshots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const activeAssignmentsByTeacher = new Map<
      string,
      {
        id: string;
        classId: string;
        sectionId: string;
        subjectId: string;
        room?: string;
        isProxy?: boolean;
      }[]
    >();

    if (activePeriod && !isSchoolOffline && !isGlobalBreak) {
      spotlightSummaryMap.forEach(summary => {
        if (summary.isDismissed) return;
        for (const item of summary.currentResolved) {
          const effId = item.effectiveTeacher?.id;
          if (!effId) continue;
          const existing = activeAssignmentsByTeacher.get(effId) || [];
          existing.push({
            id: item.entry.id,
            classId: item.entry.classId,
            sectionId: item.entry.sectionId,
            subjectId: item.entry.subjectId,
            room: item.entry.room,
            isProxy: Boolean(item.proxyMatch),
          });
          activeAssignmentsByTeacher.set(effId, existing);
        }
      });
    }

    const inClass: {
      teacher: Teacher;
      assignments: NonNullable<ReturnType<typeof activeAssignmentsByTeacher.get>>;
    }[] = [];
    const standby: Teacher[] = [];

    for (const teacher of teachers) {
      const currentAssignments = activeAssignmentsByTeacher.get(teacher.id) || [];

      if (q) {
        const hitTeacher =
          teacher.name.toLowerCase().includes(q) ||
          teacher.initials.toLowerCase().includes(q) ||
          teacher.designation.toLowerCase().includes(q);
        const hitAssignment = currentAssignments.some(a => {
          const c = classMap.get(a.classId);
          const s = subjectMap.get(a.subjectId);
          return (
            (c?.name || '').toLowerCase().includes(q) ||
            (s?.name || '').toLowerCase().includes(q)
          );
        });
        if (!hitTeacher && !hitAssignment) continue;
      }

      if (currentAssignments.length > 0) {
        inClass.push({ teacher, assignments: currentAssignments });
      } else {
        standby.push(teacher);
      }
    }

    return { inClass, standby };
  }, [
    teachers,
    activePeriod,
    isSchoolOffline,
    isGlobalBreak,
    spotlightSummaryMap,
    searchQuery,
    classMap,
    subjectMap,
  ]);

  const liveClockFormatted = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const liveDateFormatted = now.toLocaleDateString('bn-BD', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const liveDateEnFormatted = now.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const liveRemainingText = useMemo(() => {
    if (inspectMode !== 'live') return null;
    if (liveWindow) {
      const endSec = liveWindow.endMinutes * 60;
      const diff = Math.max(0, endSec - nowSecondsSinceMidnight);
      return `পিরিয়ড শেষ হতে বাকি ${formatCountdown(diff)}`;
    }
    if (nextUpcomingWindow) {
      const startSec = nextUpcomingWindow.startMinutes * 60;
      const diff = Math.max(0, startSec - nowSecondsSinceMidnight);
      return `${nextUpcomingWindow.period.label} শুরু হতে বাকি ${formatCountdown(diff)}`;
    }
    return null;
  }, [inspectMode, liveWindow, nextUpcomingWindow, nowSecondsSinceMidnight]);

  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (timingTelemetry.progressPercent / 100) * ringCircumference;

  const activeFocusLevel = focusClass ? extractNumericClassLevel(focusClass) : null;

  const renderSpotlightSummaryCards = (summary: SpotlightSummary, interactive: boolean) => (
    <div
      className={`grid gap-5 items-stretch ${
        isMobileView ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'
      }`}
    >
      {/* Left 8 cols: Current Class + Current Subject + Current Teacher */}
      <div
        className={`${
          isMobileView ? '' : 'lg:col-span-8'
        } grid grid-cols-1 sm:grid-cols-3 gap-4`}
      >
        {/* Current Class */}
        <div className="p-4 rounded-xl bg-[#f7f5f0]/85 dark:bg-slate-900/65 border border-stone-200/80 dark:border-slate-800 space-y-1.5 flex flex-col justify-between">
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400 flex items-center gap-1.5">
              <DoorOpen className="w-3.5 h-3.5 text-[#145343] dark:text-emerald-400" />
              <span>Current Class</span>
            </div>
            <div className="text-lg font-extrabold text-stone-900 dark:text-white">
              {summary.cls.name}
            </div>
            <div className="text-xs font-semibold text-[#145343] dark:text-emerald-400">
              {summary.section.name}
              {summary.section.roomNumber ? ` · রুম ${summary.section.roomNumber}` : ''}
            </div>
          </div>

          {summary.classTeacher && (
            <div className="text-[11px] text-stone-500 dark:text-slate-400 pt-2 border-t border-stone-200/60 dark:border-slate-800">
              শ্রেণি শিক্ষক:{' '}
              {interactive ? (
                <button
                  type="button"
                  onClick={() => setModalTeacherId(summary.classTeacher!.id)}
                  className="font-semibold text-[#145343] dark:text-emerald-400 hover:underline cursor-pointer"
                  title="শিক্ষকের সাপ্তাহিক রুটিন ও যোগাযোগ দেখুন"
                >
                  {summary.classTeacher.name} ({summary.classTeacher.initials})
                </button>
              ) : (
                <span className="font-semibold text-[#145343] dark:text-emerald-400">
                  {summary.classTeacher.name} ({summary.classTeacher.initials})
                </span>
              )}
            </div>
          )}
        </div>

        {/* Current Subject */}
        <div className="p-4 rounded-xl bg-[#f7f5f0]/85 dark:bg-slate-900/65 border border-stone-200/80 dark:border-slate-800 space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-[#145343] dark:text-emerald-400" />
            <span>Current Subject</span>
          </div>

          {summary.isBreak ? (
            <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-bold text-base pt-1">
              <Coffee className="w-5 h-5 shrink-0" />
              <span>টিফিন বিরতি</span>
            </div>
          ) : summary.isDismissed ? (
            <div className="flex items-center gap-2 text-stone-500 dark:text-slate-400 font-bold text-base pt-1">
              <Home className="w-5 h-5 shrink-0" />
              <span>শ্রেণি ছুটি</span>
            </div>
          ) : summary.isHolidayOrOff ? (
            <div className="text-sm font-semibold text-stone-500 dark:text-slate-400 pt-1">
              বর্তমানে চলমান ক্লাস নেই
            </div>
          ) : summary.currentResolved.length > 0 ? (
            <div className="space-y-1.5">
              {summary.currentResolved.map(item => (
                <div key={item.entry.id}>
                  <div className="text-base font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.subject?.color || '#145343' }}
                    />
                    <span className="truncate">{item.subject?.name || 'Subject'}</span>
                  </div>
                  <div className="text-[11px] font-mono text-stone-500 dark:text-slate-400 pl-4.5">
                    Code: {item.subject?.code || 'N/A'}
                    {item.entry.room ? ` · Room ${item.entry.room}` : ''}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-sm font-semibold text-stone-500 dark:text-slate-400 pt-1">
              ফাঁকা পিরিয়ড (No Subject)
            </div>
          )}
        </div>

        {/* Current Teacher */}
        <div className="p-4 rounded-xl bg-[#f7f5f0]/85 dark:bg-slate-900/65 border border-stone-200/80 dark:border-slate-800 space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400 flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-[#145343] dark:text-emerald-400" />
            <span>Current Teacher</span>
          </div>

          {summary.currentResolved.length > 0 ? (
            <div className="space-y-2">
              {summary.currentResolved.map(item => (
                <div key={item.entry.id}>
                  {item.effectiveTeacher ? (
                    <div>
                      {interactive ? (
                        <button
                          type="button"
                          onClick={() => setModalTeacherId(item.effectiveTeacher!.id)}
                          className="text-left group cursor-pointer"
                          title="শিক্ষকের সাপ্তাহিক রুটিন ও যোগাযোগ দেখুন"
                        >
                          <div className="text-base font-extrabold text-[#145343] dark:text-emerald-400 group-hover:underline">
                            {item.effectiveTeacher.name}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-slate-400">
                            {item.effectiveTeacher.initials} · {item.effectiveTeacher.designation}
                          </div>
                        </button>
                      ) : (
                        <div>
                          <div className="text-base font-extrabold text-[#145343] dark:text-emerald-400">
                            {item.effectiveTeacher.name}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-slate-400">
                            {item.effectiveTeacher.initials} · {item.effectiveTeacher.designation}
                          </div>
                        </div>
                      )}
                      {item.proxyMatch && (
                        <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 mt-0.5">
                          বদলি (Proxy):{' '}
                          {interactive && item.regularTeacher ? (
                            <button
                              type="button"
                              onClick={() => setModalTeacherId(item.regularTeacher!.id)}
                              className="underline hover:text-rose-700 dark:hover:text-rose-300 cursor-pointer"
                            >
                              {item.regularTeacher.name}
                            </button>
                          ) : (
                            item.regularTeacher?.name || item.proxyMatch.absentTeacherName
                          )}
                          -এর পরিবর্তে
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-stone-500">শিক্ষক নির্ধারিত নয়</span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-sm font-semibold text-stone-500 dark:text-slate-400 pt-1">
              {summary.isBreak
                ? 'বিরতি সময়'
                : summary.isDismissed
                ? 'ছুটি'
                : 'নির্ধারিত শিক্ষক নেই'}
            </div>
          )}
        </div>
      </div>

      {/* Right 4 cols: Next Period Card */}
      <div
        className={`${
          isMobileView ? '' : 'lg:col-span-4'
        } rounded-xl border border-stone-200 dark:border-slate-800 bg-[#f7f5f0] dark:bg-slate-900/70 p-4 flex flex-col justify-between gap-3`}
      >
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#145343] dark:text-emerald-400 flex items-center gap-1.5">
              <ArrowRight className="w-3.5 h-3.5" />
              <span>Next Period · পরবর্তী পিরিয়ড</span>
            </span>
            {summary.nextPeriod && (
              <span className="text-[11px] font-mono text-stone-500 dark:text-slate-400 tabular-nums">
                {summary.nextPeriod.startTime}
              </span>
            )}
          </div>

          {!summary.nextPeriod ? (
            <div className="py-2 space-y-1">
              <div className="text-sm font-bold text-stone-900 dark:text-white">
                আজ আর কোনো পিরিয়ড নেই
              </div>
              <p className="text-xs text-stone-500 dark:text-slate-400">
                এটিই আজকের শেষ পিরিয়ড বা বিদ্যালয় সময় শেষ হয়েছে।
              </p>
            </div>
          ) : summary.nextDismissed ? (
            <div className="py-2 space-y-1">
              <div className="text-sm font-bold text-stone-900 dark:text-white">
                {summary.nextPeriod.label} — শ্রেণি ছুটি
              </div>
              <p className="text-xs text-stone-500 dark:text-slate-400">
                এই পিরিয়ডে {summary.cls.name} ({summary.section.name}) ছুটি থাকবে।
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <div>
                <div className="text-base font-extrabold text-stone-900 dark:text-white">
                  {summary.nextPeriod.label}
                </div>
                <div className="text-[11px] font-mono text-stone-500 dark:text-slate-400 tabular-nums">
                  {summary.nextPeriod.startTime} – {summary.nextPeriod.endTime}
                </div>
              </div>

              {summary.nextResolved.length > 0 ? (
                <div className="space-y-2 pt-2 border-t border-stone-200/80 dark:border-slate-800">
                  {summary.nextResolved.map(nextItem => (
                    <div key={nextItem.entry.id} className="space-y-0.5">
                      <div className="flex items-center gap-2 text-xs font-bold text-stone-900 dark:text-white">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: nextItem.subject?.color || '#145343' }}
                        />
                        <span className="truncate">{nextItem.subject?.name || 'Subject'}</span>
                      </div>
                      <div className="text-[11px] text-stone-600 dark:text-slate-300 pl-4">
                        শিক্ষক:{' '}
                        {interactive && nextItem.effectiveTeacher ? (
                          <button
                            type="button"
                            onClick={() => setModalTeacherId(nextItem.effectiveTeacher!.id)}
                            className="font-semibold text-[#145343] dark:text-emerald-400 hover:underline cursor-pointer"
                            title="শিক্ষকের সাপ্তাহিক রুটিন ও যোগাযোগ দেখুন"
                          >
                            {nextItem.effectiveTeacher.name}
                            {nextItem.effectiveTeacher.initials
                              ? ` (${nextItem.effectiveTeacher.initials})`
                              : ''}
                          </button>
                        ) : (
                          <span className="font-semibold text-[#145343] dark:text-emerald-400">
                            {nextItem.effectiveTeacher?.name || 'নির্ধারিত নয়'}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="pt-2 border-t border-stone-200/80 dark:border-slate-800 text-xs text-stone-500 dark:text-slate-400">
                  পরবর্তী পিরিয়ডে কোনো বিষয় নির্ধারিত নেই।
                </div>
              )}
            </div>
          )}
        </div>

        <div className="pt-2.5 border-t border-stone-200/80 dark:border-slate-800 flex items-center justify-between text-[11px] text-stone-500 dark:text-slate-400">
          <span>চলমান ক্লাস: {metrics.runningSections} টি</span>
          <span className="font-mono tabular-nums">{activeDay}</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* 1. Smart Live Telemetry Header */}
      <section className="bg-white dark:bg-[#141a20] rounded-2xl border border-stone-200 dark:border-slate-800 p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-stone-200/80 dark:border-slate-800">
          <div className="flex items-start gap-3.5 min-w-0">
            <SchoolCrestLogo className="w-11 h-11 shrink-0 hidden sm:block mt-0.5" />
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="inline-flex items-center gap-2 text-xs font-extrabold tracking-wide uppercase text-[#145343] dark:text-emerald-400">
                  <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                    {inspectMode === 'live' &&
                      (timingTelemetry.state === 'live' ||
                        timingTelemetry.state === 'break' ||
                        timingTelemetry.state === 'upcoming') && (
                        <span
                          className={`absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping ${
                            timingTelemetry.state === 'live'
                              ? 'bg-emerald-500'
                              : timingTelemetry.state === 'break'
                              ? 'bg-amber-500'
                              : 'bg-teal-500'
                          }`}
                        />
                      )}
                    <span
                      className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                        inspectMode === 'manual'
                          ? 'bg-sky-500'
                          : timingTelemetry.state === 'live'
                          ? 'bg-emerald-500'
                          : timingTelemetry.state === 'break'
                          ? 'bg-amber-500'
                          : timingTelemetry.state === 'upcoming'
                          ? 'bg-teal-500'
                          : 'bg-stone-400 dark:bg-slate-600'
                      }`}
                    />
                  </span>
                  <span>
                    {inspectMode === 'live'
                      ? 'SMART LIVE DASHBOARD · রিয়েল-টাইম সম্প্রচার'
                      : 'SMART LIVE · পিরিয়ড ইন্সপেক্টর'}
                  </span>
                </span>
                <span className="text-stone-300 dark:text-slate-700">|</span>
                <span className="text-xs text-stone-600 dark:text-slate-400 font-medium truncate">
                  {settings.schoolName}
                </span>
              </div>

              <h1 className="text-lg sm:text-2xl font-extrabold text-stone-900 dark:text-white tracking-tight">
                {isSchoolOffline ? (
                  !isTodayWorkingDay ? (
                    `আজ ${BENGALI_DAY_NAMES[currentDayEnum] || currentDayEnum} — সাপ্তাহিক ছুটি`
                  ) : (
                    'বর্তমানে শ্রেণি কার্যক্রম চলমান নেই (বিদ্যালয় সময়ের বাইরে)'
                  )
                ) : isGlobalBreak ? (
                  `টিফিন বিরতি চলমান · ${activePeriod?.label || '4th Period'} (${activePeriod?.startTime} – ${activePeriod?.endTime})`
                ) : (
                  `${BENGALI_DAY_NAMES[activeDay] || activeDay} · ${activePeriod?.label || ''} (${activePeriod?.startTime || ''} – ${activePeriod?.endTime || ''})`
                )}
              </h1>

              <div className="flex items-center gap-2.5 flex-wrap text-xs text-stone-500 dark:text-slate-400">
                <Calendar className="w-3.5 h-3.5 text-[#145343] dark:text-emerald-400 shrink-0" />
                <span className="font-semibold text-stone-700 dark:text-slate-200">
                  {liveDateFormatted}
                </span>
                <span className="text-stone-300 dark:text-slate-700">/</span>
                <span className="font-mono text-[11px] tabular-nums">{liveDateEnFormatted}</span>
                {liveRemainingText && (
                  <>
                    <span>·</span>
                    <span className="font-mono font-semibold text-[#145343] dark:text-emerald-400 tabular-nums">
                      {liveRemainingText}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right: Running Digital Clock + Live/Inspector Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
            <div className="px-4 py-2 rounded-xl bg-[#0f2922] dark:bg-slate-900 border border-[#1d4b3e] dark:border-slate-700 text-white min-w-[180px]">
              <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-emerald-200/80">
                <span className="flex items-center gap-1.5">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"
                    aria-hidden="true"
                  />
                  <span>Running Clock</span>
                </span>
                <span className="font-mono text-[#d4a34a]">BD</span>
              </div>
              <div className="text-lg sm:text-xl font-mono font-bold text-white tabular-nums leading-tight mt-0.5">
                {liveClockFormatted}
              </div>
            </div>

            <div className="flex items-center p-1 rounded-lg bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setInspectMode('live')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  inspectMode === 'live'
                    ? 'bg-[#145343] text-white'
                    : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                Live এখন
              </button>
              <button
                type="button"
                onClick={() => setInspectMode('manual')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap flex items-center gap-1 ${
                  inspectMode === 'manual'
                    ? 'bg-[#145343] text-white'
                    : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                <CalendarClock className="w-3.5 h-3.5" />
                <span>অন্য সময় দেখুন</span>
              </button>
            </div>
          </div>
        </div>

        {/* Interactive Bell Period Timeline Strip */}
        <div className="py-3.5 border-b border-stone-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-semibold text-stone-600 dark:text-slate-300">
              <Activity className="w-3.5 h-3.5 text-[#145343] dark:text-emerald-400" />
              <span>আজকের পিরিয়ড টাইমলাইন ({BENGALI_DAY_NAMES[activeDay] || activeDay})</span>
            </div>
            {inspectMode === 'manual' ? (
              <button
                type="button"
                onClick={() => setInspectMode('live')}
                className="text-[11px] font-bold text-[#145343] dark:text-emerald-400 hover:underline flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>লাইভ সময়ে ফিরুন</span>
              </button>
            ) : (
              <span className="text-[11px] text-stone-500 dark:text-slate-400">
                যেকোনো পিরিয়ডে ক্লিক করে প্রিভিউ করতে পারেন
              </span>
            )}
          </div>

          <div className="flex items-stretch gap-2 overflow-x-auto scrollbar-none pb-1">
            {periodTimings.map(p => {
              const win = parsedWindows.find(w => w.period.periodIndex === p.periodIndex);
              const isLiveSlot =
                inspectMode === 'live' && liveWindow?.period.periodIndex === p.periodIndex;
              const isSelectedSlot = activePeriod?.periodIndex === p.periodIndex;
              const isPassed =
                inspectMode === 'live' &&
                isTodayWorkingDay &&
                win !== undefined &&
                nowMinutesFloat >= win.endMinutes;
              const isBreakSlot = Boolean(p.isBreak || p.isLocked);

              return (
                <button
                  key={p.periodIndex}
                  type="button"
                  onClick={() => {
                    if (inspectMode === 'manual' && manualPeriodIndex === p.periodIndex) {
                      setInspectMode('live');
                    } else {
                      setInspectMode('manual');
                      setManualDay(isTodayWorkingDay ? currentDayEnum : workingDays[0] || 'Sunday');
                      setManualPeriodIndex(p.periodIndex);
                    }
                  }}
                  className={`relative min-w-[122px] flex-1 px-3 py-2 rounded-xl border text-left transition-all shrink-0 ${
                    isLiveSlot
                      ? 'bg-[#eef5f2] dark:bg-emerald-950/50 border-[#145343] dark:border-emerald-500 ring-1 ring-[#145343]/30'
                      : isSelectedSlot
                      ? 'bg-sky-50/80 dark:bg-sky-950/40 border-sky-500 dark:border-sky-500'
                      : isBreakSlot
                      ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50 hover:border-amber-400'
                      : isPassed
                      ? 'bg-stone-50 dark:bg-slate-900/50 border-stone-200/80 dark:border-slate-800 opacity-75 hover:opacity-100'
                      : 'bg-white dark:bg-slate-900 border-stone-200 dark:border-slate-800 hover:border-[#145343]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`text-[11px] font-bold truncate ${
                        isLiveSlot
                          ? 'text-[#145343] dark:text-emerald-300'
                          : isBreakSlot
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-stone-800 dark:text-slate-100'
                      }`}
                    >
                      {isBreakSlot ? 'টিফিন বিরতি' : p.label}
                    </span>
                    {isLiveSlot ? (
                      <span className="flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                        <span>NOW</span>
                      </span>
                    ) : isPassed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-stone-400 dark:text-slate-500 shrink-0" />
                    ) : null}
                  </div>

                  <div className="text-[10px] font-mono text-stone-500 dark:text-slate-400 tabular-nums mt-0.5 whitespace-nowrap">
                    {p.startTime} – {p.endTime}
                  </div>

                  {isLiveSlot && (
                    <div className="mt-1.5 h-1 w-full bg-stone-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full w-full bg-[#145343] dark:bg-emerald-400 origin-left transition-transform duration-700 ease-out"
                        style={{
                          transform: `scaleX(${Math.max(0.03, timingTelemetry.progressPercent / 100)})`,
                        }}
                      />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Manual Day/Period Picker */}
        {inspectMode === 'manual' && (
          <div className="pt-4 pb-1 flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-stone-200/70 dark:border-slate-800">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-semibold text-stone-500 dark:text-slate-400 mr-1">দিন:</span>
              {workingDays.map(day => (
                <button
                  key={day}
                  type="button"
                  onClick={() => setManualDay(day)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                    manualDay === day
                      ? 'bg-[#145343] text-white'
                      : 'bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-300 hover:bg-stone-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap pb-3 md:pb-0">
              <span className="text-xs font-semibold text-stone-500 dark:text-slate-400 mr-1">পিরিয়ড:</span>
              {periodTimings.map(p => (
                <button
                  key={p.periodIndex}
                  type="button"
                  onClick={() => setManualPeriodIndex(p.periodIndex)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                    manualPeriodIndex === p.periodIndex
                      ? p.isBreak || p.isLocked
                        ? 'bg-amber-600 text-white'
                        : 'bg-[#145343] text-white'
                      : 'bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-300 hover:bg-stone-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {p.isBreak || p.isLocked ? 'টিফিন' : `P${p.periodIndex}`}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Crisp 4-Column Tabular Metrics Strip */}
        <div className={`grid gap-4 pt-4 ${isMobileView ? 'grid-cols-2' : 'grid-cols-2 lg:grid-cols-4'}`}>
          <div className="border-r border-stone-200/80 dark:border-slate-800 pr-4 last:border-r-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
              চলমান সেকশন
            </div>
            <div className="text-2xl font-mono font-bold text-[#145343] dark:text-emerald-400 tabular-nums mt-0.5">
              {metrics.runningSections}
              <span className="text-xs font-normal text-stone-400 ml-1">/ {metrics.totalSections}</span>
            </div>
          </div>

          <div className="lg:border-r border-stone-200/80 dark:border-slate-800 pr-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
              ক্লাসরুমে শিক্ষক
            </div>
            <div className="text-2xl font-mono font-bold text-stone-900 dark:text-white tabular-nums mt-0.5">
              {metrics.teachersInClass}
              <span className="text-xs font-normal text-stone-400 ml-1">জন</span>
            </div>
          </div>

          <div className="border-r border-stone-200/80 dark:border-slate-800 pr-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
              ফ্রি / স্ট্যান্ডবাই শিক্ষক
            </div>
            <div className="text-2xl font-mono font-bold text-amber-700 dark:text-amber-400 tabular-nums mt-0.5">
              {metrics.freeTeachers}
              <span className="text-xs font-normal text-stone-400 ml-1">জন</span>
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
              ছুটিপ্রাপ্ত সেকশন
            </div>
            <div className="text-2xl font-mono font-bold text-stone-600 dark:text-slate-300 tabular-nums mt-0.5">
              {metrics.dismissedSections}
              <span className="text-xs font-normal text-stone-400 ml-1">টি</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Dominant Animated Spotlight Stage (Auto-Cycles Classes 1-10 every 5s without reloading data) */}
      {spotlightData && (
        <section className="bg-white dark:bg-[#141a20] rounded-2xl border border-stone-200 dark:border-slate-800 overflow-hidden">
          {/* Spotlight Header & Controls */}
          <div className="px-4 sm:px-6 py-3.5 bg-[#f7f5f0] dark:bg-slate-900/70 border-b border-stone-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                <Radio
                  className={`w-4 h-4 shrink-0 ${
                    timingTelemetry.state === 'live'
                      ? 'text-emerald-600 dark:text-emerald-400 animate-pulse'
                      : 'text-[#145343] dark:text-emerald-400'
                  }`}
                />
                <h2 className="text-sm font-bold text-stone-900 dark:text-white truncate">
                  Spotlight: চলমান ক্লাস ও পরবর্তী পিরিয়ড
                </h2>
                <span className="text-[11px] font-mono font-semibold text-[#145343] dark:text-emerald-400 tabular-nums whitespace-nowrap">
                  {isAutoRotating
                    ? `Class 1 → 10 · ৫ সেকেন্ড অটো (${
                        activePlaylistIndex >= 0 ? activePlaylistIndex + 1 : 1
                      }/${spotlightPlaylist.length})`
                    : 'অটো-রোটেশন বিরতি'}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center border border-stone-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 p-0.5">
                  <button
                    type="button"
                    onClick={() => stepSpotlight(-1)}
                    title="পূর্ববর্তী শ্রেণি"
                    aria-label="Previous Class"
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md text-stone-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-700 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isAutoRotating && activePlaylistIndex < 0 && spotlightPlaylist[0]) {
                        jumpToSpotlight(
                          spotlightPlaylist[0].classId,
                          spotlightPlaylist[0].sectionId,
                          true
                        );
                      }
                      setIsAutoRotating(prev => !prev);
                    }}
                    title={isAutoRotating ? 'অটো-রোটেশন বিরতি দিন' : 'Class 1–10 অটো-রোটেশন চালু করুন'}
                    className={`min-h-[34px] px-2.5 rounded-md text-[11px] font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      isAutoRotating
                        ? 'bg-[#145343] text-white dark:bg-emerald-600'
                        : 'text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {isAutoRotating ? (
                      <>
                        <Pause className="w-3.5 h-3.5 shrink-0" />
                        <span>বিরতি</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 shrink-0" />
                        <span>অটো (5s)</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => stepSpotlight(1)}
                    title="পরবর্তী শ্রেণি"
                    aria-label="Next Class"
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md text-stone-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-700 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <select
                  aria-label="Select Spotlight Class"
                  value={focusClass?.id || ''}
                  onChange={e => {
                    const nextCls = classes.find(c => c.id === e.target.value);
                    if (!nextCls) return;
                    jumpToSpotlight(nextCls.id, nextCls.sections[0]?.id || '');
                  }}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                >
                  {classes.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Select Spotlight Section"
                  value={focusSection?.id || ''}
                  onChange={e => jumpToSpotlight(focusClass.id, e.target.value)}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                >
                  {focusClass?.sections.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {s.roomNumber ? ` (Room ${s.roomNumber})` : ''}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => onSelectClassSection(spotlightData.cls.id, spotlightData.section.id)}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-[#145343] dark:text-emerald-300 bg-white dark:bg-slate-800 hover:bg-[#eef5f2] dark:hover:bg-emerald-950/60 border border-[#bfd5cc] dark:border-emerald-800 rounded-lg flex items-center gap-1 transition-colors whitespace-nowrap"
                >
                  <span>পূর্ণ রুটিন</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Class 1 -> 10 Quick Progress Indicator Strip */}
            {classOneToTenTabs.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pt-0.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-slate-500 mr-1 whitespace-nowrap shrink-0">
                  Class 1–10:
                </span>
                {classOneToTenTabs.map(tab => {
                  const isCurrentLevel = activeFocusLevel === tab.level;
                  return (
                    <button
                      key={tab.level}
                      type="button"
                      onClick={() => jumpToSpotlight(tab.classId, tab.firstSectionId, true)}
                      title={`Class ${tab.level} দেখুন`}
                      className={`min-w-[30px] h-7 px-2 rounded-md text-[11px] font-mono font-bold tabular-nums transition-all shrink-0 ${
                        isCurrentLevel
                          ? 'bg-[#145343] text-white dark:bg-emerald-600 shadow-2xs'
                          : 'bg-white dark:bg-slate-800 text-stone-600 dark:text-slate-300 border border-stone-200 dark:border-slate-700 hover:border-[#145343]/60'
                      }`}
                    >
                      {tab.level}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 5-Second Animated Cycle Progress Sweep Bar */}
          <div className="h-1 w-full bg-stone-100 dark:bg-slate-800 overflow-hidden" aria-hidden="true">
            {isAutoRotating && spotlightPlaylist.length > 1 && modalTeacherId === null ? (
              <div
                key={`${spotlightData.key}-${manualJumpToken}-sweep`}
                className="h-full w-full bg-[#145343] dark:bg-emerald-400 origin-left animate-spotlight-progress"
              />
            ) : (
              <div className="h-full w-full bg-stone-300 dark:bg-slate-700 origin-left scale-x-100" />
            )}
          </div>

          {/* Continuously Mounted Spotlight Shell (Period & Countdown stay mounted; Summary crossfades cleanly) */}
          <div className="p-4 sm:p-6 space-y-5">
            {/* Top Row: Current Period + Circular Remaining Time Gauge (Continuously mounted) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-100 dark:border-slate-800">
              <div className="space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#145343] dark:text-emerald-400" />
                  <span>Current Period · বর্তমান পিরিয়ড</span>
                </div>
                <div className="text-xl sm:text-2xl font-extrabold text-stone-900 dark:text-white flex items-center gap-2.5 flex-wrap">
                  <span>
                    {activePeriod
                      ? activePeriod.label
                      : timingTelemetry.state === 'upcoming' && nextUpcomingWindow
                      ? `${nextUpcomingWindow.period.label} (আসন্ন)`
                      : 'এখন কোনো পিরিয়ড নেই'}
                  </span>
                  {activePeriod && (
                    <span className="text-xs sm:text-sm font-mono font-semibold text-stone-500 dark:text-slate-400 tabular-nums">
                      ({activePeriod.startTime} – {activePeriod.endTime})
                    </span>
                  )}
                </div>
              </div>

              {/* Animated Circular Remaining Time Indicator */}
              <div className="flex items-center gap-3.5 bg-[#f7f5f0] dark:bg-slate-900/80 border border-stone-200 dark:border-slate-800 rounded-2xl px-4 py-2.5 shrink-0">
                <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
                  <svg className="w-14 h-14 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
                    <circle
                      cx="48"
                      cy="48"
                      r={ringRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="7"
                      className="text-stone-200 dark:text-slate-800"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r={ringRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={
                        timingTelemetry.state === 'live' || timingTelemetry.state === 'break'
                          ? ringOffset
                          : ringCircumference
                      }
                      className={`transition-[stroke-dashoffset] duration-700 ease-out ${
                        timingTelemetry.state === 'break'
                          ? 'text-amber-500'
                          : 'text-[#145343] dark:text-emerald-400'
                      }`}
                    />
                  </svg>
                  <Timer className="w-4 h-4 text-[#145343] dark:text-emerald-400 absolute" />
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                    Remaining Time · অবশিষ্ট সময়
                  </div>
                  <div className="text-xl font-mono font-extrabold text-[#145343] dark:text-emerald-400 tabular-nums leading-tight">
                    {timingTelemetry.countdownFormatted}
                  </div>
                  <div className="text-[11px] text-stone-500 dark:text-slate-400">
                    {timingTelemetry.subLabel || 'রুটিন সিঙ্কড'}
                  </div>
                </div>
              </div>
            </div>

            {/* Dual-Layer Smooth Slide+Fade Animated Class Summary Deck */}
            <div className="relative overflow-hidden">
              {exitingSummary && exitingSummary.key !== spotlightData.key && (
                <div
                  key={`exit-${exitingSummary.key}`}
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none animate-spotlight-exit"
                >
                  {renderSpotlightSummaryCards(exitingSummary, false)}
                </div>
              )}

              <div key={`enter-${spotlightData.key}`} className="animate-spotlight-enter">
                {renderSpotlightSummaryCards(spotlightData, true)}
              </div>
            </div>

            {/* Continuously Mounted Full-Width Elapsed Progress Bar */}
            {(timingTelemetry.state === 'live' || timingTelemetry.state === 'break') && (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[11px] font-medium text-stone-500 dark:text-slate-400">
                  <span>পিরিয়ড অগ্রগতি (Real-Time Elapsed Progress)</span>
                  <span className="font-mono font-bold text-[#145343] dark:text-emerald-400 tabular-nums">
                    {Math.round(timingTelemetry.progressPercent)}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-stone-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full w-full origin-left transition-transform duration-700 ease-out ${
                      timingTelemetry.state === 'break'
                        ? 'bg-amber-500'
                        : 'bg-[#145343] dark:bg-emerald-500'
                    }`}
                    style={{
                      transform: `scaleX(${Math.max(0.02, timingTelemetry.progressPercent / 100)})`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Offline Notice Banner (Live mode outside school hours) */}
      {isSchoolOffline && (
        <div className="bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
          <div>
            <strong>এখন লাইভ ক্লাস চলাকালীন সময় নয়</strong> ({BENGALI_DAY_NAMES[currentDayEnum]},{' '}
            {liveClockFormatted})। নিচে যেকোনো দিনের নির্দিষ্ট পিরিয়ডে কোন শ্রেণিতে কে ক্লাস নিচ্ছেন তা পরীক্ষা করতে পারেন।
          </div>
          <button
            type="button"
            onClick={() => setInspectMode('manual')}
            className="px-3 py-1.5 rounded-lg bg-[#145343] hover:bg-[#0f3f33] text-white font-semibold shrink-0 transition-colors"
          >
            নির্দিষ্ট পিরিয়ড দেখুন
          </button>
        </div>
      )}

      {/* 3. Unified Sub-navigation & Filters */}
      <div className="bg-white dark:bg-[#141a20] rounded-xl border border-stone-200 dark:border-slate-800 px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-5 border-b md:border-b-0 border-stone-100 dark:border-slate-800 pb-2 md:pb-0 flex-wrap">
          <button
            type="button"
            onClick={() => setViewScope('classes')}
            className={`pb-1.5 md:pb-0.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
              viewScope === 'classes'
                ? 'border-[#145343] text-[#145343] dark:border-emerald-400 dark:text-emerald-400'
                : 'border-transparent text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>শ্রেণি ও সেকশন লাইভ বোর্ড ({sectionSnapshots.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setViewScope('teachers')}
            className={`pb-1.5 md:pb-0.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
              viewScope === 'teachers'
                ? 'border-[#145343] text-[#145343] dark:border-emerald-400 dark:text-emerald-400'
                : 'border-transparent text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>শিক্ষক অবস্থান ({teachers.length})</span>
          </button>

          {viewScope === 'classes' && (
            <div className="flex items-center p-0.5 rounded-lg bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === 'all'
                    ? 'bg-white dark:bg-slate-800 text-[#145343] dark:text-emerald-300 shadow-2xs'
                    : 'text-stone-600 dark:text-slate-400'
                }`}
              >
                সব সেকশন
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('active')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === 'active'
                    ? 'bg-white dark:bg-slate-800 text-[#145343] dark:text-emerald-300 shadow-2xs'
                    : 'text-stone-600 dark:text-slate-400'
                }`}
              >
                শুধু চলমান ({metrics.runningSections})
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {viewScope === 'classes' && (
            <select
              aria-label="Filter by Class"
              value={selectedClassFilter}
              onChange={e => setSelectedClassFilter(e.target.value)}
              className="min-h-[38px] py-1.5 px-2.5 text-xs bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-800 dark:text-slate-200 font-medium focus:outline-none"
            >
              <option value="all">সকল শ্রেণি (Play – 10)</option>
              {classes.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          <div className="relative flex-1 min-w-[200px] sm:w-64">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="শ্রেণি, শিক্ষক বা বিষয় খুঁজুন..."
              className="w-full min-h-[38px] pl-8 pr-3 py-1.5 text-xs bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#145343]"
            />
          </div>
        </div>
      </div>

      {/* 4. Main Unified Campus Live Board */}
      {viewScope === 'classes' ? (
        <div className="space-y-4">
          {groupedByClass.length === 0 ? (
            <div className="bg-white dark:bg-[#141a20] rounded-xl border border-stone-200 dark:border-slate-800 p-10 text-center text-xs text-stone-500">
              অনুসন্ধানের সাথে মিলে এমন কোনো সেকশন পাওয়া যায়নি।
            </div>
          ) : (
            groupedByClass.map(({ cls, items }) => (
              <div
                key={cls.id}
                className="bg-white dark:bg-[#141a20] rounded-xl border border-stone-200 dark:border-slate-800 overflow-hidden"
              >
                <div className="px-4 py-2.5 bg-[#f7f5f0] dark:bg-slate-900/70 border-b border-stone-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="text-xs font-bold text-stone-900 dark:text-white">
                    {cls.name}
                  </div>
                  <div className="text-[11px] font-mono text-stone-500 dark:text-slate-400">
                    {items.length} টি সেকশন
                  </div>
                </div>

                <div
                  className={
                    isMobileView
                      ? 'grid grid-cols-1 divide-y divide-stone-200/70 dark:divide-slate-800 bg-white dark:bg-[#141a20]'
                      : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px bg-stone-200/70 dark:bg-slate-800'
                  }
                >
                  {items.map(item => {
                    const isSpotlighted =
                      spotlightData?.cls.id === cls.id &&
                      spotlightData?.section.id === item.sectionId;

                    return (
                      <div
                        key={`${cls.id}-${item.sectionId}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => jumpToSpotlight(cls.id, item.sectionId)}
                        onKeyDown={e => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            jumpToSpotlight(cls.id, item.sectionId);
                          }
                        }}
                        className={`cursor-pointer text-left p-4 transition-colors flex flex-col justify-between gap-2.5 group ${
                          isSpotlighted
                            ? 'bg-[#f4faf7] dark:bg-emerald-950/25 ring-1 ring-inset ring-[#145343]/50'
                            : 'bg-white dark:bg-[#141a20] hover:bg-stone-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-bold text-sm text-stone-900 dark:text-white truncate">
                                {item.sectionName}
                              </span>
                              {item.room && (
                                <span className="text-[11px] font-mono text-stone-500 dark:text-slate-400 shrink-0">
                                  রুম {item.room}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {item.status === 'active' ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-400">
                                  <span className="relative flex h-2 w-2" aria-hidden="true">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                                  </span>
                                  <span>ONGOING</span>
                                </span>
                              ) : item.status === 'break' ? (
                                <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400">
                                  TIFFIN
                                </span>
                              ) : item.status === 'dismissed' ? (
                                <span className="text-[10px] font-semibold text-stone-400 dark:text-slate-500">
                                  ছুটি
                                </span>
                              ) : item.status === 'offline' ? (
                                <span className="text-[10px] font-semibold text-stone-400 dark:text-slate-500">
                                  অফ
                                </span>
                              ) : (
                                <span className="text-[10px] font-semibold text-stone-400 dark:text-slate-500">
                                  ফ্রি
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation();
                                  onSelectClassSection(cls.id, item.sectionId);
                                }}
                                title="পূর্ণ ক্লাস রুটিন দেখুন"
                                aria-label={`Open full routine for ${cls.name} ${item.sectionName}`}
                                className="p-1 rounded-md text-stone-400 hover:text-[#145343] dark:hover:text-emerald-400 hover:bg-stone-200/60 dark:hover:bg-slate-700 transition-colors"
                              >
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {item.classTeacher && (
                            <div className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
                              শ্রেণি শিক্ষক:{' '}
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation();
                                  setModalTeacherId(item.classTeacher!.id);
                                }}
                                className="font-semibold text-[#145343] dark:text-emerald-400 hover:underline cursor-pointer"
                              >
                                {item.classTeacher.name} ({item.classTeacher.initials})
                              </button>
                            </div>
                          )}
                        </div>

                        {item.status === 'active' ? (
                          <div className="space-y-1.5">
                            {item.currentResolved.map(resolved => (
                              <div key={resolved.entry.id} className="space-y-0.5">
                                <div className="flex items-center gap-1.5 text-xs font-bold text-[#145343] dark:text-emerald-400">
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: resolved.subject?.color || '#145343' }}
                                  />
                                  <span className="truncate">{resolved.subject?.name || 'Subject'}</span>
                                  {resolved.entry.room && resolved.entry.room !== item.room && (
                                    <span className="text-[10px] font-mono text-stone-500 dark:text-slate-400">
                                      [{resolved.entry.room}]
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-stone-700 dark:text-slate-200 font-medium pl-3.5 truncate">
                                  শিক্ষক:{' '}
                                  {resolved.effectiveTeacher ? (
                                    <button
                                      type="button"
                                      onClick={e => {
                                        e.stopPropagation();
                                        setModalTeacherId(resolved.effectiveTeacher!.id);
                                      }}
                                      className="font-semibold text-stone-900 dark:text-white hover:text-[#145343] dark:hover:text-emerald-400 hover:underline cursor-pointer"
                                      title="শিক্ষকের সাপ্তাহিক রুটিন ও যোগাযোগ দেখুন"
                                    >
                                      {resolved.effectiveTeacher.name}
                                      {resolved.effectiveTeacher.initials
                                        ? ` (${resolved.effectiveTeacher.initials})`
                                        : ''}
                                    </button>
                                  ) : (
                                    <span>নির্ধারিত নয়</span>
                                  )}
                                  {resolved.proxyMatch ? ' · বদলি' : ''}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : item.status === 'break' ? (
                          <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300 font-semibold py-1">
                            <Coffee className="w-4 h-4 shrink-0" />
                            <span>টিফিন বিরতি চলমান</span>
                          </div>
                        ) : item.status === 'dismissed' ? (
                          <div className="flex items-center gap-2 text-xs text-stone-400 dark:text-slate-500 font-medium py-1">
                            <Home className="w-4 h-4 shrink-0" />
                            <span>এই পিরিয়ডে শ্রেণি ছুটি</span>
                          </div>
                        ) : item.status === 'offline' ? (
                          <div className="text-xs text-stone-400 dark:text-slate-500 py-1">
                            বর্তমানে চলমান কোনো পিরিয়ড নেই
                          </div>
                        ) : (
                          <div className="text-xs text-stone-400 dark:text-slate-500 py-1">
                            এই পিরিয়ডে কোনো ক্লাস নির্ধারিত নেই
                          </div>
                        )}

                        <div className="pt-2 border-t border-stone-100 dark:border-slate-800/80 flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-slate-400">
                          <span className="truncate">
                            {item.nextPeriod &&
                            !item.nextDismissed &&
                            item.nextResolved.length > 0 ? (
                              <>
                                পরবর্তী ({item.nextPeriod.label}):{' '}
                                <span className="font-semibold text-stone-700 dark:text-slate-300">
                                  {item.nextResolved
                                    .map(ne => ne.subject?.name || '')
                                    .filter(Boolean)
                                    .join(' / ')}
                                </span>
                              </>
                            ) : item.nextPeriod && item.nextDismissed ? (
                              'পরবর্তী: শ্রেণি ছুটি'
                            ) : (
                              'শেষ পিরিয়ড'
                            )}
                          </span>

                          {item.status === 'active' && timingTelemetry.state === 'live' && (
                            <span className="font-mono font-bold text-[#145343] dark:text-emerald-400 tabular-nums shrink-0">
                              {timingTelemetry.countdownFormatted}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className={`grid gap-5 ${isMobileView ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}`}>
          {/* Active In Class Teachers */}
          <div className="bg-white dark:bg-[#141a20] rounded-xl border border-stone-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 py-3 bg-[#f7f5f0] dark:bg-slate-900/70 border-b border-stone-200 dark:border-slate-800 flex items-center justify-between">
              <div className="text-xs font-bold text-[#145343] dark:text-emerald-400">
                বর্তমানে ক্লাসরুমে আছেন ({teacherSnapshots.inClass.length} জন)
              </div>
              <div className="text-[11px] text-stone-500 dark:text-slate-400">
                নামে ক্লিক করে রুটিন ও যোগাযোগ দেখুন
              </div>
            </div>

            {teacherSnapshots.inClass.length === 0 ? (
              <div className="p-8 text-center text-xs text-stone-500">
                এই মুহূর্তে কোনো শিক্ষক ক্লাসরুমে নেই।
              </div>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-slate-800">
                {teacherSnapshots.inClass.map(({ teacher, assignments }) => (
                  <button
                    key={teacher.id}
                    type="button"
                    onClick={() => setModalTeacherId(teacher.id)}
                    className="w-full text-left px-4 py-3 hover:bg-stone-50 dark:hover:bg-slate-800/50 transition-colors flex items-start justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-stone-900 dark:text-white truncate hover:text-[#145343] dark:hover:text-emerald-400">
                        {teacher.name} ({teacher.initials})
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5">
                        {teacher.designation}
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-0.5">
                      {assignments.map(a => {
                        const cls = classMap.get(a.classId);
                        const sec = cls?.sections.find(s => s.id === a.sectionId);
                        const sub = subjectMap.get(a.subjectId);
                        return (
                          <div key={a.id} className="text-xs">
                            <span className="font-bold text-[#145343] dark:text-emerald-400">
                              {cls?.name} · {sec?.name}
                            </span>
                            <div className="text-[11px] text-stone-600 dark:text-slate-300">
                              {sub?.name}
                              {(a.room || sec?.roomNumber) ? ` · রুম ${a.room || sec?.roomNumber}` : ''}
                              {a.isProxy ? ' · বদলি' : ''}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Free / Standby Teachers */}
          <div className="bg-white dark:bg-[#141a20] rounded-xl border border-stone-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 py-3 bg-[#f7f5f0] dark:bg-slate-900/70 border-b border-stone-200 dark:border-slate-800 flex items-center justify-between">
              <div className="text-xs font-bold text-stone-800 dark:text-slate-200">
                ফ্রি / স্ট্যান্ডবাই শিক্ষক ({teacherSnapshots.standby.length} জন)
              </div>
              <div className="text-[11px] text-stone-500 dark:text-slate-400">
                নামে ক্লিক করে রুটিন ও যোগাযোগ দেখুন
              </div>
            </div>

            {teacherSnapshots.standby.length === 0 ? (
              <div className="p-8 text-center text-xs text-stone-500">
                সকল শিক্ষকই বর্তমানে ব্যস্ত আছেন।
              </div>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-slate-800">
                {teacherSnapshots.standby.map(teacher => {
                  const notes: string[] = [];
                  if (teacher.isBlockTeacher) notes.push('ব্লক শিক্ষক');
                  if (teacher.isCoordinator) notes.push('কো-অর্ডিনেটর');
                  if (teacher.noProxy) notes.push('প্রক্সি-মুক্ত');
                  return (
                    <button
                      key={teacher.id}
                      type="button"
                      onClick={() => setModalTeacherId(teacher.id)}
                      className="w-full text-left px-4 py-3 hover:bg-stone-50 dark:hover:bg-slate-800/50 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-stone-900 dark:text-white truncate hover:text-[#145343] dark:hover:text-emerald-400">
                          {teacher.name} ({teacher.initials})
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 truncate">
                          {teacher.designation}
                          {notes.length > 0 ? ` · ${notes.join(', ')}` : ''}
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 shrink-0">
                        {isGlobalBreak ? 'বিরতি' : isSchoolOffline ? 'অফ-আওয়ার' : 'ফ্রি'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Interactive Teacher Weekly Routine & Contact Modal */}
      <TeacherQuickRoutineModal
        teacher={modalTeacher}
        classes={classes}
        subjects={subjects}
        workingDays={workingDays}
        periodTimings={periodTimings}
        entries={entries}
        proxyLogs={proxyLogs}
        activeDay={activeDay}
        activePeriodIndex={activePeriod?.periodIndex ?? null}
        todayDateKey={todayDateKey}
        onClose={() => setModalTeacherId(null)}
        onOpenFullTeacherView={onSelectTeacher}
      />
    </div>
  );
};
