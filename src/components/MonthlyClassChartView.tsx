import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import {
  CARD_HOVER_SHADOW,
  gridCardVariants,
  gridContainerVariants,
  SLOT_SPRING,
  tableBodyVariants,
  tableRowSlideVariants,
  tableRowVariants,
  viewPanelVariants,
} from './motionVariants';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AcademicCalendarDayOverride,
  AnnualSubjectPlan,
  DayOfWeek,
  LessonPlanEntry,
  SchoolClass,
  SchoolSettings,
  Subject,
  TimetableEntry,
} from '../types';
import {
  CALENDAR_MONTHS,
  computeAllClassesMonthlySummary,
  computeClassMonthlySubjectMatrix,
  computeMonthlyCalendarStats,
  MonthlySubjectCellStats,
  SubjectMonthlyMatrixRow,
} from '../services/monthlyClassChart';
import {
  resolveCalendarYearKey,
  SUPPORTED_CALENDAR_YEARS,
  SupportedCalendarYear,
} from '../data/academicCalendarRegistry';
import { BENGALI_DAY_NAMES } from '../services/scheduleTiers';
import { addWorksheetFromRecords } from '../services/exportExcel';
import {
  exportMonthlyAllClassesBySubjectsPdf,
  exportMonthlyYearMatrixPdf,
} from '../services/exportMonthlyChartDoc';
import { useLanguage } from '../context/LanguageContext';
import { useViewMode } from '../context/ViewModeContext';
import {
  BarChart3,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileDown,
  Layers,
  Printer,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';

interface MonthlyClassChartViewProps {
  classes: SchoolClass[];
  subjects: Subject[];
  entries: TimetableEntry[];
  settings: SchoolSettings;
  selectedClassId: string;
  setSelectedClassId: (id: string) => void;
  annualPlans: AnnualSubjectPlan[];
  lessonPlans: LessonPlanEntry[];
  offDates?: string[];
  calendarOverrides?: Record<string, AcademicCalendarDayOverride>;
  onOpenAcademicCalendar?: () => void;
  selectedCalendarYear?: SupportedCalendarYear;
  onSelectCalendarYear?: (year: SupportedCalendarYear) => void;
}

const SHORT_EN_DAYS: Record<DayOfWeek, string> = {
  Sunday: 'Sun',
  Monday: 'Mon',
  Tuesday: 'Tue',
  Wednesday: 'Wed',
  Thursday: 'Thu',
  Friday: 'Fri',
  Saturday: 'Sat',
};

function formatDayShort(day: DayOfWeek, isBn: boolean): string {
  if (isBn) return (BENGALI_DAY_NAMES[day] || day).replace('বার', '');
  return SHORT_EN_DAYS[day] || day.slice(0, 3);
}

function formatDateChip(dateKey: string, isBn: boolean): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString(isBn ? 'bn-BD' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  });
}

function truncateLabel(text: string, maxLen = 14): string {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

interface MonthBarTooltipItem {
  name: string;
  fullName: string;
  classDays: number;
  routinePeriods: number;
  planCount: number;
  completedTopics: number;
  weeklyPeriods: number;
  activeDaysLabel: string;
  isEstimated: boolean;
  subjectColor: string;
}

const SubjectBarTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{ payload?: MonthBarTooltipItem }>;
  isBn: boolean;
  monthLabel: string;
}> = ({ active, payload, isBn, monthLabel }) => {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) return null;
  const item = payload[0].payload;
  const diff = item.planCount - item.routinePeriods;

  return (
    <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-xl shadow-lg p-3 max-w-[260px] text-xs space-y-1.5">
      <div className="flex items-center gap-1.5">
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: item.subjectColor }}
        />
        <span className="font-bold text-stone-900 dark:text-white truncate">{item.fullName}</span>
      </div>
      <div className="text-[11px] text-stone-500 dark:text-slate-400">
        {monthLabel} · {item.activeDaysLabel}
        {item.isEstimated ? (isBn ? ' (আনুমানিক)' : ' (Estimated)') : ''}
      </div>

      <div className="pt-1 border-t border-stone-100 dark:border-slate-800 space-y-1 font-mono tabular-nums text-[11px]">
        <div className="flex items-center justify-between gap-4">
          <span className="font-sans text-sky-700 dark:text-sky-400">
            {isBn ? 'ক্লাস ডে (দিন)' : 'Class Days'}
          </span>
          <span className="font-bold text-stone-900 dark:text-white">{item.classDays}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="font-sans text-[#145343] dark:text-emerald-400">
            {isBn ? 'রুটিন পিরিয়ড' : 'Routine Periods'}
          </span>
          <span className="font-bold text-stone-900 dark:text-white">{item.routinePeriods}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="font-sans text-amber-700 dark:text-amber-400">
            {isBn ? 'লেসন প্ল্যান টপিক' : 'Lesson Plan Topics'}
          </span>
          <span className="font-bold text-stone-900 dark:text-white">{item.planCount}</span>
        </div>
        {item.completedTopics > 0 && (
          <div className="flex items-center justify-between gap-4">
            <span className="font-sans text-emerald-700 dark:text-emerald-300">
              {isBn ? 'সম্পন্ন টপিক' : 'Completed'}
            </span>
            <span className="font-bold text-emerald-700 dark:text-emerald-300">
              {item.completedTopics}
            </span>
          </div>
        )}
      </div>

      {item.planCount > 0 && (
        <div className="pt-1 border-t border-stone-100 dark:border-slate-800 text-[10px] font-semibold">
          {diff === 0 ? (
            <span className="text-emerald-700 dark:text-emerald-400">
              {isBn ? 'রুটিন ও লেসন প্ল্যান পুরোপুরি মিল আছে' : 'Routine & Lesson Plan match'}
            </span>
          ) : diff > 0 ? (
            <span className="text-amber-700 dark:text-amber-400">
              {isBn
                ? `রুটিনের তুলনায় ${diff}টি টপিক বেশি`
                : `${diff} more planned than routine slots`}
            </span>
          ) : (
            <span className="text-sky-700 dark:text-sky-400">
              {isBn
                ? `আরও ${Math.abs(diff)}টি ক্লাস স্লট ফাঁকা আছে`
                : `${Math.abs(diff)} open routine slots available`}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export const MonthlyClassChartView: React.FC<MonthlyClassChartViewProps> = ({
  classes,
  subjects,
  entries,
  settings,
  selectedClassId,
  setSelectedClassId,
  annualPlans,
  lessonPlans,
  offDates = [],
  calendarOverrides = {},
  onOpenAcademicCalendar,
  selectedCalendarYear,
  onSelectCalendarYear,
}) => {
  const { isBn, t } = useLanguage();
  const { isMobileView } = useViewMode();
  const academicYear = resolveCalendarYearKey(selectedCalendarYear || settings.academicYear);
  const workingDays = (settings.workingDays || [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
  ]) as DayOfWeek[];

  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number>(0); // Default January!
  const [isAnnualView, setIsAnnualView] = useState<boolean>(false);
  const [scopeView, setScopeView] = useState<'single_class' | 'all_classes'>('single_class');
  const [tableView, setTableView] = useState<'month_detail' | 'year_matrix'>('month_detail');
  const [includeSplitExamClassDays, setIncludeSplitExamClassDays] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [trendSubjectId, setTrendSubjectId] = useState<string>('ALL');
  const [inspectedSubjectRow, setInspectedSubjectRow] = useState<SubjectMonthlyMatrixRow | null>(null);
  const [exportingFormat, setExportingFormat] = useState<'excel' | 'pdf' | null>(null);
  const isExporting = exportingFormat !== null;
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains('dark'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const activeClass = classes.find(c => c.id === selectedClassId) || classes[0];
  const subjectMap = useMemo(() => new Map(subjects.map(s => [s.id, s])), [subjects]);
  const selectedMonthDef = CALENDAR_MONTHS[selectedMonthIndex] || CALENDAR_MONTHS[0];

  const monthlyCalendarStats = useMemo(
    () =>
      computeMonthlyCalendarStats({
        academicYear,
        offDates,
        calendarOverrides,
        workingDays,
        includeSplitExamClassDays,
      }),
    [academicYear, offDates, calendarOverrides, workingDays, includeSplitExamClassDays]
  );

  const activeMonthCalendar = monthlyCalendarStats[selectedMonthIndex] || monthlyCalendarStats[0];

  const annualCalendarTotals = useMemo(() => {
    const weekdayCounts: Record<DayOfWeek, number> = {
      Sunday: 0,
      Monday: 0,
      Tuesday: 0,
      Wednesday: 0,
      Thursday: 0,
      Friday: 0,
      Saturday: 0,
    };
    let totalDaysInYear = 0;
    let activeClassDays = 0;
    let offDays = 0;
    let examOnlyDays = 0;
    monthlyCalendarStats.forEach(st => {
      totalDaysInYear += st.totalDaysInMonth;
      activeClassDays += st.activeClassDays;
      offDays += st.offDays;
      examOnlyDays += st.examOnlyDays;
      (Object.keys(weekdayCounts) as DayOfWeek[]).forEach(day => {
        weekdayCounts[day] += st.weekdayCounts[day] || 0;
      });
    });
    return { totalDaysInYear, activeClassDays, offDays, examOnlyDays, weekdayCounts };
  }, [monthlyCalendarStats]);

  const subjectMatrix = useMemo(() => {
    if (!activeClass) return [];
    return computeClassMonthlySubjectMatrix({
      cls: activeClass,
      subjects,
      subjectMap,
      entries,
      workingDays,
      monthlyCalendarStats,
      annualPlans,
      lessonPlans,
      academicYear,
    });
  }, [
    activeClass,
    subjects,
    subjectMap,
    entries,
    workingDays,
    monthlyCalendarStats,
    annualPlans,
    lessonPlans,
    academicYear,
  ]);

  // Reset trend subject if switching class invalidates it
  useEffect(() => {
    if (trendSubjectId !== 'ALL' && !subjectMatrix.some(r => r.subject.id === trendSubjectId)) {
      setTrendSubjectId('ALL');
    }
  }, [subjectMatrix, trendSubjectId]);

  const filteredSubjectMatrix = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return subjectMatrix;
    return subjectMatrix.filter(
      r =>
        r.subject.name.toLowerCase().includes(q) ||
        (r.subject.code || '').toLowerCase().includes(q)
    );
  }, [subjectMatrix, searchQuery]);

  const allClassesSummary = useMemo(
    () =>
      computeAllClassesMonthlySummary({
        classes,
        subjects,
        subjectMap,
        entries,
        workingDays,
        monthlyCalendarStats,
        annualPlans,
        lessonPlans,
        academicYear,
      }),
    [
      classes,
      subjects,
      subjectMap,
      entries,
      workingDays,
      monthlyCalendarStats,
      annualPlans,
      lessonPlans,
      academicYear,
    ]
  );

  const filteredAllClasses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allClassesSummary;
    return allClassesSummary.filter(r => r.cls.name.toLowerCase().includes(q));
  }, [allClassesSummary, searchQuery]);

  // Selected Month or Annual KPI Summary
  const monthKpis = useMemo(() => {
    if (scopeView === 'all_classes') {
      const totalPeriods = filteredAllClasses.reduce(
        (sum, r) =>
          sum + (isAnnualView ? r.yearlyPeriods : r.byMonthPeriods[selectedMonthIndex] || 0),
        0
      );
      const totalPlan = filteredAllClasses.reduce(
        (sum, r) =>
          sum + (isAnnualView ? r.yearlyPlanTopics : r.byMonthPlanTopics[selectedMonthIndex] || 0),
        0
      );
      const topClass = [...filteredAllClasses].sort(
        (a, b) =>
          (isAnnualView ? b.yearlyPeriods : b.byMonthPeriods[selectedMonthIndex] || 0) -
          (isAnnualView ? a.yearlyPeriods : a.byMonthPeriods[selectedMonthIndex] || 0)
      )[0];
      return {
        totalPeriods,
        totalPlan,
        totalCompleted: 0,
        totalClassDaysSum: 0,
        topLabel: topClass ? topClass.cls.name : '—',
        topCount: topClass
          ? isAnnualView
            ? topClass.yearlyPeriods
            : topClass.byMonthPeriods[selectedMonthIndex] || 0
          : 0,
      };
    }

    let totalPeriods = 0;
    let totalPlan = 0;
    let totalCompleted = 0;
    let totalClassDaysSum = 0;
    let topSubject: SubjectMonthlyMatrixRow | undefined;

    filteredSubjectMatrix.forEach(row => {
      if (isAnnualView) {
        totalPeriods += row.yearlyRoutinePeriods;
        totalPlan +=
          row.yearlyPlannedTopics > 0 ? row.yearlyPlannedTopics : row.yearlySyllabusClasses;
        totalCompleted += row.yearlyCompletedTopics;
        totalClassDaysSum += row.yearlyRoutineDays;
        if (!topSubject || row.yearlyRoutinePeriods > topSubject.yearlyRoutinePeriods) {
          topSubject = row;
        }
      } else {
        const cell = row.byMonth[selectedMonthIndex];
        if (!cell) return;
        totalPeriods += cell.routinePeriods;
        totalPlan += cell.combinedPlanCount;
        totalCompleted += cell.completedTopics;
        totalClassDaysSum += cell.routineClassDays;
        if (
          !topSubject ||
          cell.routinePeriods > (topSubject.byMonth[selectedMonthIndex]?.routinePeriods || 0)
        ) {
          topSubject = row;
        }
      }
    });

    return {
      totalPeriods,
      totalPlan,
      totalCompleted,
      totalClassDaysSum,
      topLabel: topSubject ? topSubject.subject.name : '—',
      topCount: topSubject
        ? isAnnualView
          ? topSubject.yearlyRoutinePeriods
          : topSubject.byMonth[selectedMonthIndex]?.routinePeriods || 0
        : 0,
    };
  }, [scopeView, isAnnualView, filteredAllClasses, filteredSubjectMatrix, selectedMonthIndex]);

  // Main Bar Chart Data (Selected Month or Full Year Annual)
  const mainChartData = useMemo<MonthBarTooltipItem[]>(() => {
    if (scopeView === 'all_classes') {
      return filteredAllClasses.map(r => ({
        name: truncateLabel(r.cls.name, 12),
        fullName: r.cls.name,
        classDays: isAnnualView
          ? annualCalendarTotals.activeClassDays
          : activeMonthCalendar.activeClassDays,
        routinePeriods: isAnnualView
          ? r.yearlyPeriods
          : r.byMonthPeriods[selectedMonthIndex] || 0,
        planCount: isAnnualView
          ? r.yearlyPlanTopics
          : r.byMonthPlanTopics[selectedMonthIndex] || 0,
        completedTopics: 0,
        weeklyPeriods: 0,
        activeDaysLabel: t(
          `${r.subjectCount} subjects`,
          `${r.subjectCount}টি বিষয়`
        ),
        isEstimated: false,
        subjectColor: '#145343',
      }));
    }

    return filteredSubjectMatrix.map(row => {
      const cell = row.byMonth[selectedMonthIndex];
      const activeDaysLabel = row.activeDays
        .map(d => `${formatDayShort(d, isBn)}(${row.periodsByDay[d] || 1})`)
        .join(', ');
      return {
        name: truncateLabel(row.subject.code || row.subject.name, isMobileView ? 8 : 13),
        fullName: row.subject.name,
        classDays: isAnnualView ? row.yearlyRoutineDays : cell?.routineClassDays || 0,
        routinePeriods: isAnnualView ? row.yearlyRoutinePeriods : cell?.routinePeriods || 0,
        planCount: isAnnualView
          ? row.yearlyPlannedTopics > 0
            ? row.yearlyPlannedTopics
            : row.yearlySyllabusClasses
          : cell?.combinedPlanCount || 0,
        completedTopics: isAnnualView ? row.yearlyCompletedTopics : cell?.completedTopics || 0,
        weeklyPeriods: row.weeklyPeriods,
        activeDaysLabel: activeDaysLabel || t('Weekly estimate', 'সাপ্তাহিক আনুমানিক'),
        isEstimated: !row.hasExplicitRoutineEntries,
        subjectColor: row.subject.color || '#145343',
      };
    });
  }, [
    scopeView,
    isAnnualView,
    filteredAllClasses,
    filteredSubjectMatrix,
    annualCalendarTotals.activeClassDays,
    activeMonthCalendar.activeClassDays,
    selectedMonthIndex,
    isBn,
    isMobileView,
    t,
  ]);

  // 12-Month Trend Data (Jan - Dec)
  const trendChartData = useMemo(() => {
    const targetSubjectRow =
      scopeView === 'single_class' && trendSubjectId !== 'ALL'
        ? subjectMatrix.find(r => r.subject.id === trendSubjectId)
        : undefined;

    return CALENDAR_MONTHS.map(m => {
      const mStat = monthlyCalendarStats[m.index];
      let routinePeriods = 0;
      let classDays = 0;
      let planTopics = 0;

      if (scopeView === 'all_classes') {
        filteredAllClasses.forEach(r => {
          routinePeriods += r.byMonthPeriods[m.index] || 0;
          planTopics += r.byMonthPlanTopics[m.index] || 0;
        });
        classDays = mStat?.activeClassDays || 0;
      } else if (targetSubjectRow) {
        const cell = targetSubjectRow.byMonth[m.index];
        routinePeriods = cell?.routinePeriods || 0;
        classDays = cell?.routineClassDays || 0;
        planTopics = cell?.combinedPlanCount || 0;
      } else {
        filteredSubjectMatrix.forEach(r => {
          const cell = r.byMonth[m.index];
          routinePeriods += cell?.routinePeriods || 0;
          planTopics += cell?.combinedPlanCount || 0;
        });
        classDays = mStat?.activeClassDays || 0;
      }

      return {
        monthIndex: m.index,
        monthLabel: isBn ? m.shortBn : m.shortEn,
        fullMonthLabel: isBn ? m.nameBn : m.nameEn,
        activeCalendarDays: mStat?.activeClassDays || 0,
        routinePeriods,
        classDays,
        planTopics,
      };
    });
  }, [
    scopeView,
    trendSubjectId,
    subjectMatrix,
    filteredAllClasses,
    filteredSubjectMatrix,
    monthlyCalendarStats,
    isBn,
  ]);

  const monthLabelFull = isBn ? selectedMonthDef.nameBn : selectedMonthDef.nameEn;
  const gridStroke = isDark ? '#1e293b' : '#e7e5e4';
  const axisTickColor = isDark ? '#94a3b8' : '#57534e';

  const handleExportExcel = async () => {
    if (isExporting) return;
    setExportingFormat('excel');
    try {
      const wb = new ExcelJS.Workbook();
      wb.creator = settings.schoolName || 'Smart Routine';
      wb.created = new Date();

      // Sheet 1: Selected Month Subject Breakdown for Active Class
      if (activeClass) {
        const monthRecords = subjectMatrix.map((row, idx) => {
          const cell = row.byMonth[selectedMonthIndex];
          return {
            'SL': idx + 1,
            'Class': activeClass.name,
            'Subject': row.subject.name,
            'Code': row.subject.code || '',
            'Weekly Periods': row.weeklyPeriods,
            'Routine Days': row.activeDays.join(', '),
            [`${selectedMonthDef.nameEn} Class Days`]: cell?.routineClassDays || 0,
            [`${selectedMonthDef.nameEn} Routine Periods`]: cell?.routinePeriods || 0,
            [`${selectedMonthDef.nameEn} Lesson Plan`]: cell?.combinedPlanCount || 0,
            [`${selectedMonthDef.nameEn} Completed`]: cell?.completedTopics || 0,
            'Gap (Plan - Routine)': cell?.varianceVsRoutine || 0,
            'Source': row.hasExplicitRoutineEntries ? 'Routine + Calendar' : 'Estimated',
          };
        });
        addWorksheetFromRecords(
          wb,
          `${selectedMonthDef.shortEn} ${activeClass.name}`.slice(0, 31),
          monthRecords
        );

        // Sheet 2: Full 12-Month Matrix for Active Class
        const matrixRecords = subjectMatrix.map((row, idx) => {
          const rec: Record<string, string | number> = {
            'SL': idx + 1,
            'Subject': row.subject.name,
            'Weekly': row.weeklyPeriods,
          };
          CALENDAR_MONTHS.forEach(m => {
            rec[m.shortEn] = row.byMonth[m.index]?.routinePeriods || 0;
          });
          rec['Yearly Periods'] = row.yearlyRoutinePeriods;
          rec['Yearly Class Days'] = row.yearlyRoutineDays;
          rec['Yearly Plan Topics'] =
            row.yearlyPlannedTopics > 0 ? row.yearlyPlannedTopics : row.yearlySyllabusClasses;
          return rec;
        });
        addWorksheetFromRecords(
          wb,
          `12M Matrix ${activeClass.name}`.slice(0, 31),
          matrixRecords
        );
      }

      // Sheet 3: All Classes x 12 Months Summary
      const allClsRecords = allClassesSummary.map((r, idx) => {
        const rec: Record<string, string | number> = {
          'SL': idx + 1,
          'Class': r.cls.name,
          'Subjects': r.subjectCount,
        };
        CALENDAR_MONTHS.forEach(m => {
          rec[m.shortEn] = r.byMonthPeriods[m.index] || 0;
        });
        rec['Yearly Total'] = r.yearlyPeriods;
        rec['Yearly Lesson Plan'] = r.yearlyPlanTopics;
        return rec;
      });
      addWorksheetFromRecords(wb, 'All Classes Monthly', allClsRecords);

      // Sheet 4: Monthly Calendar Active Days Summary
      const calRecords = monthlyCalendarStats.map(st => ({
        'Month': CALENDAR_MONTHS[st.monthIndex].nameEn,
        'Total Days': st.totalDaysInMonth,
        'Active Class Days': st.activeClassDays,
        'Off / Holidays': st.offDays,
        'Exam Only Days': st.examOnlyDays,
        'Sun': st.weekdayCounts.Sunday,
        'Mon': st.weekdayCounts.Monday,
        'Tue': st.weekdayCounts.Tuesday,
        'Wed': st.weekdayCounts.Wednesday,
        'Thu': st.weekdayCounts.Thursday,
      }));
      addWorksheetFromRecords(wb, `Calendar Days ${academicYear}`, calRecords);

      const buffer = await wb.xlsx.writeBuffer();
      saveAs(
        new Blob([buffer], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }),
        `Monthly_Class_Plan_Chart_${academicYear}_${selectedMonthDef.shortEn}.xlsx`
      );
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportPdfA4 = async () => {
    if (isExporting) return;
    setExportingFormat('pdf');
    try {
      if (tableView === 'year_matrix' || isAnnualView) {
        await exportMonthlyYearMatrixPdf({
          scopeView,
          cls: activeClass,
          subjectRows: filteredSubjectMatrix,
          classRows: filteredAllClasses,
          monthlyCalendarStats,
          academicYear,
          settings,
          isBn,
        });
      } else {
        const targetClasses =
          scopeView === 'all_classes' && searchQuery.trim()
            ? filteredAllClasses.map(r => r.cls)
            : classes;
        await exportMonthlyAllClassesBySubjectsPdf({
          classes: targetClasses,
          subjects,
          subjectMap,
          entries,
          workingDays,
          monthlyCalendarStats,
          annualPlans,
          lessonPlans,
          monthDef: selectedMonthDef,
          monthCalendar: activeMonthCalendar,
          academicYear,
          settings,
          isBn,
        });
      }
    } finally {
      setExportingFormat(null);
    }
  };

  const renderVarianceBadge = (cell: MonthlySubjectCellStats) => {
    if (cell.combinedPlanCount === 0) {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-stone-100 dark:bg-slate-800 text-stone-500 dark:text-slate-400">
          {t('No plan', 'প্ল্যান নেই')}
        </span>
      );
    }
    if (cell.varianceVsRoutine === 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#eef5f2] dark:bg-emerald-950/60 text-[#145343] dark:text-emerald-300 border border-[#bfd5cc] dark:border-emerald-800/70">
          <CheckCircle2 className="w-3 h-3" />
          <span>{t('Exact match', 'সঠিক মিল')}</span>
        </span>
      );
    }
    if (cell.varianceVsRoutine > 0) {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70 tabular-nums">
          +{cell.varianceVsRoutine} {t('extra', 'বেশি')}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800/70 tabular-nums">
        {Math.abs(cell.varianceVsRoutine)} {t('open', 'ফাঁকা')}
      </span>
    );
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="space-y-4">
      {/* Main Header & Filters Card */}
      <div className="bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-2xl border border-stone-200/85 dark:border-emerald-500/15 p-4 space-y-3.5 shadow-[0_8px_28px_-18px_rgba(15,23,42,0.12)] dark:shadow-[0_14px_36px_-18px_rgba(0,0,0,0.65)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-stone-900 dark:text-white flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-[#145343] dark:text-emerald-400 shrink-0" />
              <span>
                {t(
                  'Monthly Class & Lesson Plan Chart',
                  'মাসভিত্তিক ক্লাস ও লেসন প্ল্যান চার্ট'
                )}
              </span>
            </h2>
            <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
              {t(
                `Session ${academicYear} · Combines Academic Calendar active class days, Class Routine, and Lesson Plan to show exact classes per subject each month.`,
                `সেশন ${academicYear} · একাডেমিক ক্যালেন্ডারের ক্লাস ডে, ক্লাস রুটিন ও লেসন প্ল্যানের সমন্বয়ে প্রতি মাসে কোন বিষয়ে কতদিন ও কতটি ক্লাস হবে তা দেখুন।`
              )}
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
            {/* Scope Toggle */}
            <div className="inline-flex items-center bg-[#f7f5f0] dark:bg-slate-800/90 border border-stone-200 dark:border-slate-700 rounded-xl p-0.5">
              <button
                type="button"
                onClick={() => setScopeView('single_class')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  scopeView === 'single_class'
                    ? 'bg-[#145343] dark:bg-emerald-600 text-white'
                    : 'text-stone-600 dark:text-slate-300'
                }`}
              >
                {t('Single Class', 'একটি শ্রেণি')}
              </button>
              <button
                type="button"
                onClick={() => setScopeView('all_classes')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  scopeView === 'all_classes'
                    ? 'bg-[#145343] dark:bg-emerald-600 text-white'
                    : 'text-stone-600 dark:text-slate-300'
                }`}
              >
                {t('All Classes', 'সকল শ্রেণি')}
              </button>
            </div>

            {onOpenAcademicCalendar && (
              <button
                type="button"
                onClick={onOpenAcademicCalendar}
                className="px-2.5 py-1.5 text-xs font-semibold text-[#145343] dark:text-emerald-300 bg-[#eef5f2] dark:bg-emerald-950/50 hover:bg-[#dfece6] dark:hover:bg-emerald-900/50 border border-[#bfd5cc] dark:border-emerald-800/80 rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>{t('Calendar', 'ক্যালেন্ডার')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleExportPdfA4()}
              disabled={
                isExporting ||
                (scopeView === 'single_class'
                  ? filteredSubjectMatrix.length === 0
                  : filteredAllClasses.length === 0)
              }
              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#145343] hover:bg-[#0f4034] dark:bg-emerald-600 dark:hover:bg-emerald-700 rounded-xl flex items-center gap-1.5 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5 shrink-0" />
              <span>
                {exportingFormat === 'pdf'
                  ? t('Creating PDF…', 'PDF তৈরি হচ্ছে…')
                  : 'PDF (A4)'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleExportExcel()}
              disabled={isExporting}
              className="px-2.5 py-1.5 text-xs font-semibold text-[#145343] dark:text-emerald-300 bg-[#eef5f2] dark:bg-emerald-950/50 hover:bg-[#dfece6] dark:hover:bg-emerald-900/50 border border-[#bfd5cc] dark:border-emerald-800/80 rounded-xl flex items-center gap-1.5 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>
                {exportingFormat === 'excel'
                  ? t('Exporting…', 'Excel তৈরি হচ্ছে…')
                  : 'Excel (.xlsx)'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-2.5 py-1.5 text-xs font-semibold text-stone-700 dark:text-slate-200 bg-stone-100 dark:bg-slate-800 hover:bg-stone-200 dark:hover:bg-slate-700 border border-stone-200 dark:border-slate-700 rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t('Print', 'প্রিন্ট')}</span>
            </button>
          </div>
        </div>

        {/* 12-Month Selector Strip (with Active Class Day counts) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-stone-500 dark:text-slate-400">
            <span>{t('Select Month (Active class days shown)', 'মাস নির্বাচন করুন (প্রতি মাসের ক্লাস ডে সহ)')}</span>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setIsAnnualView(true);
                  setTableView('year_matrix');
                }}
                className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  isAnnualView
                    ? 'bg-[#145343] dark:bg-emerald-600 text-white shadow-xs'
                    : 'bg-[#eef5f2] dark:bg-emerald-950/50 text-[#145343] dark:text-emerald-300 border border-[#bfd5cc] dark:border-emerald-800/70 hover:bg-[#dfece6]'
                }`}
              >
                {t(
                  `Annual Full Year (${annualCalendarTotals.activeClassDays}d)`,
                  `বার্ষিক পূর্ণ বছর (${annualCalendarTotals.activeClassDays} দিন)`
                )}
              </button>
              {onSelectCalendarYear && (
                <div className="inline-flex items-center gap-1">
                  {SUPPORTED_CALENDAR_YEARS.map(yr => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => onSelectCalendarYear(yr)}
                      className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold transition-colors cursor-pointer ${
                        academicYear === yr
                          ? 'bg-[#145343] dark:bg-emerald-600 text-white'
                          : 'bg-stone-100 dark:bg-slate-800 text-stone-600 dark:text-slate-400 hover:bg-stone-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {yr}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1.5">
            {CALENDAR_MONTHS.map(m => {
              const st = monthlyCalendarStats[m.index];
              const isSelected = !isAnnualView && m.index === selectedMonthIndex;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => {
                    setIsAnnualView(false);
                    setSelectedMonthIndex(m.index);
                  }}
                  className={`px-2 py-1.5 rounded-xl border text-center transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#145343] dark:bg-emerald-600 text-white border-[#145343] dark:border-emerald-500 shadow-sm'
                      : 'bg-[#f7f5f0] dark:bg-slate-800/80 text-stone-700 dark:text-slate-200 border-stone-200/80 dark:border-slate-700/80 hover:border-[#145343]/50 dark:hover:border-emerald-500/50'
                  }`}
                >
                  <div className="text-[11px] font-bold leading-tight truncate">
                    {isBn ? m.shortBn : m.shortEn}
                  </div>
                  <div
                    className={`text-[10px] font-mono tabular-nums leading-tight mt-0.5 ${
                      isSelected
                        ? 'text-emerald-100'
                        : 'text-stone-500 dark:text-slate-400'
                    }`}
                  >
                    {st?.activeClassDays || 0} {t('d', 'দিন')}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Class Selector Strip + Search + Split Day Toggle */}
        <div className="pt-2.5 border-t border-stone-100 dark:border-slate-800/80 flex flex-col gap-2.5">
          {scopeView === 'single_class' && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
              {classes.map(cls => {
                const isSelected = cls.id === activeClass?.id;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => setSelectedClassId(cls.id)}
                    className={`px-3 py-1.5 text-xs rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-[#145343] dark:bg-emerald-600 text-white font-bold'
                        : 'bg-[#f7f5f0] dark:bg-slate-800 text-stone-700 dark:text-slate-200 hover:bg-stone-200/70 dark:hover:bg-slate-700 font-medium'
                    }`}
                  >
                    {cls.name}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={
                  scopeView === 'single_class'
                    ? t('Search subject…', 'বিষয় খুঁজুন…')
                    : t('Search class…', 'শ্রেণি খুঁজুন…')
                }
                className="w-full pl-8 pr-8 py-1.5 text-xs bg-[#f7f5f0] dark:bg-slate-800/90 border border-stone-200 dark:border-slate-700 rounded-xl text-stone-900 dark:text-white placeholder:text-stone-400 dark:placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#145343] dark:focus:ring-emerald-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-stone-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeSplitExamClassDays}
                onChange={e => setIncludeSplitExamClassDays(e.target.checked)}
                className="rounded border-stone-300 text-[#145343] focus:ring-[#145343]"
              />
              <span>
                {t(
                  'Include split exam + class days',
                  'পরীক্ষা ও ক্লাস একসাথে থাকা দিন যুক্ত করুন'
                )}
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* 4-Metric KPI Strip */}
      <motion.div
        key={`kpi-${scopeView}-${isAnnualView ? 'yr' : selectedMonthIndex}-${activeClass?.id}-${academicYear}`}
        variants={gridContainerVariants}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <motion.div
          variants={gridCardVariants}
          whileHover={{ y: -2, scale: 1.012, boxShadow: CARD_HOVER_SHADOW }}
          transition={SLOT_SPRING}
          className="bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-2xl border border-stone-200/85 dark:border-emerald-500/15 p-3.5 transition-colors hover:border-[#145343]/35 dark:hover:border-emerald-500/35"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-stone-500 dark:text-slate-400">
            <span>
              {isAnnualView
                ? t(`Annual ${academicYear} Class Days`, `বার্ষিক ${academicYear} ক্লাস ডে`)
                : t(`${monthLabelFull} Class Days`, `${monthLabelFull}-এ ক্লাস ডে`)}
            </span>
            <CalendarDays className="w-4 h-4 text-[#145343] dark:text-emerald-400 shrink-0" />
          </div>
          <div className="mt-1.5 text-2xl font-mono font-extrabold text-[#145343] dark:text-emerald-300 tabular-nums">
            {isAnnualView ? annualCalendarTotals.activeClassDays : activeMonthCalendar.activeClassDays}{' '}
            <span className="text-xs font-sans font-semibold text-stone-500 dark:text-slate-400">
              / {isAnnualView ? annualCalendarTotals.totalDaysInYear : activeMonthCalendar.totalDaysInMonth} {t('days', 'দিন')}
            </span>
          </div>
          <div className="mt-1 text-[10px] text-stone-500 dark:text-slate-400 font-mono tabular-nums">
            {t('Off:', 'বন্ধ:')}{' '}
            {isAnnualView ? annualCalendarTotals.offDays : activeMonthCalendar.offDays} ·{' '}
            {t('Exam:', 'পরীক্ষা:')}{' '}
            {isAnnualView ? annualCalendarTotals.examOnlyDays : activeMonthCalendar.examOnlyDays}
          </div>
        </motion.div>

        <motion.div
          variants={gridCardVariants}
          whileHover={{ y: -2, scale: 1.012, boxShadow: CARD_HOVER_SHADOW }}
          transition={SLOT_SPRING}
          className="bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-2xl border border-stone-200/85 dark:border-emerald-500/15 p-3.5 transition-colors hover:border-[#145343]/35 dark:hover:border-emerald-500/35"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-stone-500 dark:text-slate-400">
            <span>
              {isAnnualView
                ? t('Annual Routine Periods', 'বার্ষিক রুটিন পিরিয়ড')
                : t('Total Routine Periods', 'মোট রুটিন পিরিয়ড')}
            </span>
            <Layers className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
          </div>
          <div className="mt-1.5 text-2xl font-mono font-extrabold text-stone-900 dark:text-white tabular-nums">
            {monthKpis.totalPeriods}
          </div>
          <div className="mt-1 text-[10px] text-stone-500 dark:text-slate-400 truncate">
            {scopeView === 'single_class'
              ? `${activeClass?.name || ''} · ${filteredSubjectMatrix.length} ${t('subjects', 'বিষয়')}`
              : `${filteredAllClasses.length} ${t('classes total', 'টি শ্রেণির মোট')}`}
          </div>
        </motion.div>

        <motion.div
          variants={gridCardVariants}
          whileHover={{ y: -2, scale: 1.012, boxShadow: CARD_HOVER_SHADOW }}
          transition={SLOT_SPRING}
          className="bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-2xl border border-stone-200/85 dark:border-emerald-500/15 p-3.5 transition-colors hover:border-[#145343]/35 dark:hover:border-emerald-500/35"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-stone-500 dark:text-slate-400">
            <span>
              {isAnnualView
                ? t('Annual Lesson Plan', 'বার্ষিক লেসন প্ল্যান')
                : t('Lesson Plan Topics', 'লেসন প্ল্যান টপিক')}
            </span>
            <BookOpen className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          </div>
          <div className="mt-1.5 text-2xl font-mono font-extrabold text-amber-700 dark:text-amber-300 tabular-nums">
            {monthKpis.totalPlan}
          </div>
          <div className="mt-1 text-[10px] text-stone-500 dark:text-slate-400 font-mono tabular-nums">
            {monthKpis.totalCompleted > 0
              ? t(
                  `${monthKpis.totalCompleted} completed`,
                  `${monthKpis.totalCompleted}টি সম্পন্ন`
                )
              : monthKpis.totalPeriods > 0
              ? t(
                  `${Math.round((monthKpis.totalPlan / monthKpis.totalPeriods) * 100)}% of routine slots`,
                  `রুটিনের ${Math.round((monthKpis.totalPlan / monthKpis.totalPeriods) * 100)}% প্ল্যানড`
                )
              : t('No routine slots', 'কোনো স্লট নেই')}
          </div>
        </motion.div>

        <motion.div
          variants={gridCardVariants}
          whileHover={{ y: -2, scale: 1.012, boxShadow: CARD_HOVER_SHADOW }}
          transition={SLOT_SPRING}
          className="bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-2xl border border-stone-200/85 dark:border-emerald-500/15 p-3.5 transition-colors hover:border-[#145343]/35 dark:hover:border-emerald-500/35"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-stone-500 dark:text-slate-400">
            <span>
              {scopeView === 'single_class'
                ? isAnnualView
                  ? t('Top Subject (Annual)', 'সর্বোচ্চ ক্লাস (বার্ষিক)')
                  : t('Top Subject This Month', 'সর্বোচ্চ ক্লাস প্রাপ্ত বিষয়')
                : t('Highest Load Class', 'সর্বোচ্চ ক্লাস যুক্ত শ্রেণি')}
            </span>
            <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </div>
          <div className="mt-1.5 text-base font-bold text-stone-900 dark:text-white truncate">
            {monthKpis.topLabel}
          </div>
          <div className="mt-1 text-[10px] text-[#145343] dark:text-emerald-400 font-mono font-semibold tabular-nums">
            {monthKpis.topCount}{' '}
            {isAnnualView
              ? t(`periods in ${academicYear}`, `টি পিরিয়ড (${academicYear})`)
              : `${t('periods in', 'টি পিরিয়ড')} ${selectedMonthDef[isBn ? 'shortBn' : 'shortEn']}`}
          </div>
        </motion.div>
      </motion.div>

      {/* Weekday Breakdown Strip for Selected Month / Full Year */}
      <div className="bg-white/80 dark:bg-[#0c1420]/80 backdrop-blur-md rounded-xl border border-stone-200/80 dark:border-emerald-500/15 px-3.5 py-2.5 flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-stone-600 dark:text-slate-300 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-[#145343] dark:text-emerald-400" />
          <span>
            {isAnnualView
              ? t(
                  `${academicYear} Full-Year Active Days by Weekday:`,
                  `${academicYear} সালের বারভিত্তিক মোট ক্লাস ডে:`
                )
              : t(
                  `${monthLabelFull} Active Days by Weekday:`,
                  `${monthLabelFull}-এ বারভিত্তিক ক্লাস ডে:`
                )}
          </span>
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {workingDays.map(day => (
            <span
              key={day}
              className="px-2 py-0.5 rounded-lg bg-[#eef5f2] dark:bg-emerald-950/50 border border-[#bfd5cc] dark:border-emerald-800/70 text-[#145343] dark:text-emerald-300 font-mono text-[11px] font-bold tabular-nums"
            >
              {formatDayShort(day, isBn)}:{' '}
              {isAnnualView
                ? annualCalendarTotals.weekdayCounts[day] || 0
                : activeMonthCalendar.weekdayCounts[day] || 0}
            </span>
          ))}
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Chart 1: Selected Month or Annual Subject / Class Bar Chart */}
        <div className="xl:col-span-7 bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-2xl border border-stone-200/85 dark:border-emerald-500/15 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-white flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-[#145343] dark:text-emerald-400 shrink-0" />
                <span>
                  {scopeView === 'single_class'
                    ? isAnnualView
                      ? t(
                          `${activeClass?.name} — Annual ${academicYear} Subject Classes`,
                          `${activeClass?.name} — বার্ষিক (${academicYear}) বিষয়ভিত্তিক ক্লাস`
                        )
                      : t(
                          `${activeClass?.name} — ${monthLabelFull} Subject Classes`,
                          `${activeClass?.name} — ${monthLabelFull} মাসের বিষয়ভিত্তিক ক্লাস`
                        )
                    : isAnnualView
                    ? t(
                        `All Classes — Annual ${academicYear} Comparison`,
                        `সকল শ্রেণি — বার্ষিক (${academicYear}) তুলনা`
                      )
                    : t(
                        `All Classes — ${monthLabelFull} Comparison`,
                        `সকল শ্রেণি — ${monthLabelFull} মাসের তুলনা`
                      )}
                </span>
              </h3>
              <p className="text-[11px] text-stone-500 dark:text-slate-400">
                {scopeView === 'single_class'
                  ? t(
                      'Click any subject bar to inspect exact calendar dates & lesson plan topics.',
                      'যেকোনো বিষয়ের বারে ক্লিক করে ওই মাসের নির্দিষ্ট তারিখ ও লেসন প্ল্যান দেখুন।'
                    )
                  : t(
                      'Routine periods versus planned lesson topics across all classes.',
                      'সকল শ্রেণির রুটিন পিরিয়ড বনাম লেসন প্ল্যান টপিক।'
                    )}
              </p>
            </div>
          </div>

          {mainChartData.length === 0 ? (
            <div className="h-[290px] flex items-center justify-center text-xs text-stone-400 dark:text-slate-500">
              {t('No matching data found.', 'কোনো তথ্য পাওয়া যায়নি।')}
            </div>
          ) : (
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={mainChartData}
                  margin={{ top: 10, right: 8, left: -14, bottom: 24 }}
                  onClick={state => {
                    if (scopeView !== 'single_class') return;
                    const idx =
                      typeof state?.activeTooltipIndex === 'number'
                        ? state.activeTooltipIndex
                        : -1;
                    if (idx >= 0 && filteredSubjectMatrix[idx]) {
                      setInspectedSubjectRow(filteredSubjectMatrix[idx]);
                    }
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: axisTickColor, fontSize: 10 }}
                    angle={-25}
                    textAnchor="end"
                    height={52}
                    interval={0}
                  />
                  <YAxis
                    tick={{ fill: axisTickColor, fontSize: 10 }}
                    allowDecimals={false}
                  />
                  <Tooltip
                    content={
                      <SubjectBarTooltip
                        isBn={isBn}
                        monthLabel={
                          isAnnualView
                            ? t(`Annual ${academicYear}`, `বার্ষিক ${academicYear}`)
                            : `${monthLabelFull} ${academicYear}`
                        }
                      />
                    }
                    cursor={{ fill: isDark ? 'rgba(16,185,129,0.08)' : 'rgba(20,83,67,0.06)' }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }}
                  />
                  {scopeView === 'single_class' && (
                    <Bar
                      dataKey="classDays"
                      name={t('Class Days', 'ক্লাস ডে')}
                      fill={isDark ? '#38bdf8' : '#0284c7'}
                      radius={[4, 4, 0, 0]}
                      className="cursor-pointer"
                    />
                  )}
                  <Bar
                    dataKey="routinePeriods"
                    name={t('Routine Periods', 'রুটিন পিরিয়ড')}
                    fill={isDark ? '#10b981' : '#145343'}
                    radius={[4, 4, 0, 0]}
                    className={scopeView === 'single_class' ? 'cursor-pointer' : undefined}
                  />
                  <Bar
                    dataKey="planCount"
                    name={t('Lesson Plan Topics', 'লেসন প্ল্যান')}
                    fill={isDark ? '#fbbf24' : '#d97706'}
                    radius={[4, 4, 0, 0]}
                    className={scopeView === 'single_class' ? 'cursor-pointer' : undefined}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Chart 2: Full-Year Jan–Dec Monthly Trend Chart */}
        <div className="xl:col-span-5 bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-2xl border border-stone-200/85 dark:border-emerald-500/15 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-white flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-[#145343] dark:text-emerald-400 shrink-0" />
                <span>{t('12-Month Trend (Jan–Dec)', '১২ মাসের ধারা (জানু–ডিসে)')}</span>
              </h3>
              <p className="text-[11px] text-stone-500 dark:text-slate-400">
                {t(
                  'Click any month bar to switch dashboard month.',
                  'যেকোনো মাসের বারে ক্লিক করে সেই মাসে যান।'
                )}
              </p>
            </div>

            {scopeView === 'single_class' && (
              <select
                aria-label="Filter trend subject"
                value={trendSubjectId}
                onChange={e => setTrendSubjectId(e.target.value)}
                className="px-2.5 py-1 text-[11px] font-semibold bg-[#f7f5f0] dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-800 dark:text-slate-100 max-w-[160px] focus:outline-none focus:ring-1 focus:ring-[#145343]"
              >
                <option value="ALL">
                  {t(`All ${activeClass?.name || ''} Subjects`, 'সকল বিষয় (মোট)')}
                </option>
                {subjectMatrix.map(row => (
                  <option key={row.subject.id} value={row.subject.id}>
                    {row.subject.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={trendChartData}
                margin={{ top: 10, right: 6, left: -14, bottom: 16 }}
                onClick={state => {
                  const idx =
                    typeof state?.activeTooltipIndex === 'number'
                      ? state.activeTooltipIndex
                      : -1;
                  if (idx >= 0 && idx < 12) {
                    setIsAnnualView(false);
                    setSelectedMonthIndex(idx);
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fill: axisTickColor, fontSize: 10 }}
                  interval={0}
                />
                <YAxis
                  tick={{ fill: axisTickColor, fontSize: 10 }}
                  allowDecimals={false}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    String(value ?? 0),
                    String(name ?? ''),
                  ]}
                  contentStyle={{
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    borderColor: isDark ? '#334155' : '#e7e5e4',
                    borderRadius: '12px',
                    fontSize: '11px',
                    color: isDark ? '#f8fafc' : '#1c1917',
                  }}
                />
                <Bar
                  dataKey="routinePeriods"
                  name={t('Routine Periods', 'রুটিন পিরিয়ড')}
                  radius={[4, 4, 0, 0]}
                  className="cursor-pointer"
                >
                  {trendChartData.map(entry => (
                    <Cell
                      key={`trend-${entry.monthIndex}`}
                      fill={
                        isAnnualView || entry.monthIndex === selectedMonthIndex
                          ? isDark
                            ? '#10b981'
                            : '#145343'
                          : isDark
                          ? '#334155'
                          : '#cbd5e1'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Detailed Table Card */}
      <div className="bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-2xl border border-stone-200/85 dark:border-emerald-500/15 overflow-hidden">
        <div className="p-4 border-b border-stone-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-stone-900 dark:text-white">
              {tableView === 'month_detail'
                ? scopeView === 'single_class'
                  ? t(
                      `${activeClass?.name} · ${monthLabelFull} ${academicYear} Detailed Breakdown`,
                      `${activeClass?.name} · ${monthLabelFull} ${academicYear}-এর বিস্তারিত হিসাব`
                    )
                  : t(
                      `All Classes · ${monthLabelFull} ${academicYear} Summary`,
                      `সকল শ্রেণি · ${monthLabelFull} ${academicYear}-এর সারসংক্ষেপ`
                    )
                : t(
                    `Full 12-Month Matrix (${academicYear})`,
                    `১২ মাসের পূর্ণ ক্লাস ম্যাট্রিক্স (${academicYear})`
                  )}
            </h3>
            <p className="text-[11px] text-stone-500 dark:text-slate-400">
              {t(
                'Synced directly with Academic Calendar off-days, class routine periods, and lesson plan topics.',
                'একাডেমিক ক্যালেন্ডারের ছুটি, ক্লাস রুটিন ও লেসন প্ল্যান টপিকের সাথে সরাসরি সমন্বিত।'
              )}
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleExportPdfA4()}
              disabled={
                isExporting ||
                (scopeView === 'single_class'
                  ? filteredSubjectMatrix.length === 0
                  : filteredAllClasses.length === 0)
              }
              className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#145343] hover:bg-[#0f3f33] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>
                {exportingFormat === 'pdf'
                  ? t('Creating PDF…', 'তৈরি হচ্ছে…')
                  : 'PDF (A4)'}
              </span>
            </button>

            <div className="inline-flex items-center bg-[#f7f5f0] dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-xl p-0.5">
              <button
                type="button"
                onClick={() => setTableView('month_detail')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  tableView === 'month_detail'
                    ? 'bg-[#145343] dark:bg-emerald-600 text-white'
                    : 'text-stone-600 dark:text-slate-300'
                }`}
              >
                {t('Selected Month', 'নির্বাচিত মাস')}
              </button>
              <button
                type="button"
                onClick={() => setTableView('year_matrix')}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  tableView === 'year_matrix'
                    ? 'bg-[#145343] dark:bg-emerald-600 text-white'
                    : 'text-stone-600 dark:text-slate-300'
                }`}
              >
                {t('12-Month Matrix', '১২ মাসের চার্ট')}
              </button>
            </div>
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
        {/* Single Class — Selected Month Detail Table */}
        {scopeView === 'single_class' && tableView === 'month_detail' && (
          <motion.div
            key={`monthly-single-${activeClass?.id}-${selectedMonthIndex}-${academicYear}`}
            variants={viewPanelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="overflow-x-auto mobile-scroll-smooth"
          >
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead>
                <tr className="bg-stone-50/90 dark:bg-slate-800/70 border-b border-stone-200 dark:border-slate-700 text-[11px] font-bold text-stone-600 dark:text-slate-300">
                  <th className="py-2.5 px-3 w-10 text-center">#</th>
                  <th className="py-2.5 px-3">{t('Subject', 'বিষয়')}</th>
                  <th className="py-2.5 px-3">{t('Routine Pattern', 'রুটিনের দিন')}</th>
                  <th className="py-2.5 px-3 text-center text-sky-700 dark:text-sky-400">
                    {t('Class Days', 'ক্লাস ডে')}
                  </th>
                  <th className="py-2.5 px-3 text-center text-[#145343] dark:text-emerald-400">
                    {t('Periods', 'মোট পিরিয়ড')}
                  </th>
                  <th className="py-2.5 px-3 text-center text-amber-700 dark:text-amber-400">
                    {t('Lesson Plan', 'লেসন প্ল্যান')}
                  </th>
                  <th className="py-2.5 px-3 text-center">{t('Completed', 'সম্পন্ন')}</th>
                  <th className="py-2.5 px-3 text-center">{t('Status', 'সামঞ্জস্য')}</th>
                  <th className="py-2.5 px-3 text-right no-print">{t('Dates', 'তারিখ')}</th>
                </tr>
              </thead>
              <motion.tbody
                variants={tableBodyVariants}
                initial="hidden"
                animate="visible"
                className="divide-y divide-stone-100 dark:divide-slate-800/70 text-xs"
              >
                {filteredSubjectMatrix.map((row, idx) => {
                  const cell = row.byMonth[selectedMonthIndex];
                  return (
                    <motion.tr
                      key={row.subject.id}
                      variants={tableRowSlideVariants}
                      onClick={() => setInspectedSubjectRow(row)}
                      className="hover:bg-[#eef5f2]/50 dark:hover:bg-emerald-950/20 transition-colors cursor-pointer"
                    >
                      <td className="py-2.5 px-3 text-center font-mono text-stone-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: row.subject.color || '#145343' }}
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-stone-900 dark:text-white truncate">
                              {row.subject.name}
                            </div>
                            {!row.hasExplicitRoutineEntries && (
                              <div className="text-[10px] text-amber-600 dark:text-amber-400">
                                {t('Estimated from weekly quota', 'সাপ্তাহিক কোটা থেকে আনুমানিক')}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-stone-600 dark:text-slate-300">
                        <span className="font-mono font-semibold text-stone-800 dark:text-slate-100 tabular-nums mr-1.5">
                          {row.weeklyPeriods}/wk
                        </span>
                        <span className="text-stone-500 dark:text-slate-400">
                          {row.hasExplicitRoutineEntries
                            ? row.activeDays
                                .map(d => `${formatDayShort(d, isBn)}(${row.periodsByDay[d] || 1})`)
                                .join(', ')
                            : t('No placed slots yet', 'রুটিনে এখনো বসানো হয়নি')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-extrabold text-sky-700 dark:text-sky-300 tabular-nums">
                        {cell?.routineClassDays || 0}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-extrabold text-[#145343] dark:text-emerald-300 tabular-nums">
                        {cell?.routinePeriods || 0}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                        {cell?.combinedPlanCount || 0}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-stone-600 dark:text-slate-300 tabular-nums">
                        {cell?.completedTopics || 0}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {cell ? renderVarianceBadge(cell) : null}
                      </td>
                      <td className="py-2.5 px-3 text-right no-print">
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            setInspectedSubjectRow(row);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#145343] dark:text-emerald-300 bg-[#eef5f2] dark:bg-emerald-950/50 hover:bg-[#dfece6] rounded-lg border border-[#bfd5cc] dark:border-emerald-800/70"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{t('View', 'দেখুন')}</span>
                        </button>
                      </td>
                    </motion.tr>
                  );
                })}
              </motion.tbody>
              <tfoot>
                <tr className="bg-stone-50 dark:bg-slate-800/80 border-t border-stone-200 dark:border-slate-700 text-xs font-extrabold">
                  <td colSpan={3} className="py-2.5 px-3 text-stone-800 dark:text-white">
                    {t('Total', 'মোট')} ({filteredSubjectMatrix.length}{' '}
                    {t('subjects', 'বিষয়')})
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono text-sky-700 dark:text-sky-300 tabular-nums">
                    {monthKpis.totalClassDaysSum}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono text-[#145343] dark:text-emerald-300 tabular-nums">
                    {monthKpis.totalPeriods}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono text-amber-700 dark:text-amber-300 tabular-nums">
                    {monthKpis.totalPlan}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono text-stone-700 dark:text-slate-200 tabular-nums">
                    {monthKpis.totalCompleted}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </motion.div>
        )}

        {/* All Classes — Selected Month Summary Table */}
        {scopeView === 'all_classes' && tableView === 'month_detail' && (
          <motion.div
            key={`monthly-all-${selectedMonthIndex}-${academicYear}`}
            variants={viewPanelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="overflow-x-auto mobile-scroll-smooth"
          >
            <table className="w-full min-w-[640px] text-left border-collapse">
              <thead>
                <tr className="bg-stone-50/90 dark:bg-slate-800/70 border-b border-stone-200 dark:border-slate-700 text-[11px] font-bold text-stone-600 dark:text-slate-300">
                  <th className="py-2.5 px-3 w-10 text-center">#</th>
                  <th className="py-2.5 px-3">{t('Class', 'শ্রেণি')}</th>
                  <th className="py-2.5 px-3 text-center">{t('Subjects', 'বিষয় সংখ্যা')}</th>
                  <th className="py-2.5 px-3 text-center text-[#145343] dark:text-emerald-400">
                    {monthLabelFull} {t('Periods', 'পিরিয়ড')}
                  </th>
                  <th className="py-2.5 px-3 text-center text-amber-700 dark:text-amber-400">
                    {monthLabelFull} {t('Plan Topics', 'প্ল্যান টপিক')}
                  </th>
                  <th className="py-2.5 px-3 text-center">{t('Yearly Periods', 'বার্ষিক মোট')}</th>
                  <th className="py-2.5 px-3 text-right no-print">{t('Action', 'দেখুন')}</th>
                </tr>
              </thead>
              <motion.tbody
                variants={tableBodyVariants}
                initial="hidden"
                animate="visible"
                className="divide-y divide-stone-100 dark:divide-slate-800/70 text-xs"
              >
                {filteredAllClasses.map((r, idx) => (
                  <motion.tr
                    key={r.cls.id}
                    variants={tableRowSlideVariants}
                    className="hover:bg-[#eef5f2]/50 dark:hover:bg-emerald-950/20 transition-colors"
                  >
                    <td className="py-2.5 px-3 text-center font-mono text-stone-400 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-stone-900 dark:text-white">
                      {r.cls.name}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums text-stone-600 dark:text-slate-300">
                      {r.subjectCount}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-extrabold text-[#145343] dark:text-emerald-300 tabular-nums">
                      {r.byMonthPeriods[selectedMonthIndex] || 0}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                      {r.byMonthPlanTopics[selectedMonthIndex] || 0}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-semibold text-stone-700 dark:text-slate-200 tabular-nums">
                      {r.yearlyPeriods}
                    </td>
                    <td className="py-2.5 px-3 text-right no-print">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedClassId(r.cls.id);
                          setScopeView('single_class');
                        }}
                        className="px-2.5 py-1 text-[11px] font-semibold text-[#145343] dark:text-emerald-300 bg-[#eef5f2] dark:bg-emerald-950/50 hover:bg-[#dfece6] rounded-lg border border-[#bfd5cc] dark:border-emerald-800/70"
                      >
                        {t('View Subjects', 'বিষয় দেখুন')}
                      </button>
                    </td>
                  </motion.tr>
                ))}
              </motion.tbody>
            </table>
          </motion.div>
        )}

        {/* 12-Month Matrix Table (Single Class OR All Classes) */}
        {tableView === 'year_matrix' && (
          <motion.div
            key={`monthly-matrix-${scopeView}-${scopeView === 'single_class' ? activeClass?.id : 'all'}-${academicYear}`}
            variants={viewPanelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="overflow-x-auto mobile-scroll-smooth"
          >
            <table className="w-full min-w-[920px] text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-stone-50/90 dark:bg-slate-800/70 border-b border-stone-200 dark:border-slate-700 font-bold text-stone-600 dark:text-slate-300">
                  <th className="sticky left-0 z-10 py-2.5 px-3 bg-stone-50 dark:bg-slate-800 min-w-[160px] border-r border-stone-200 dark:border-slate-700">
                    {scopeView === 'single_class'
                      ? t('Subject', 'বিষয়')
                      : t('Class', 'শ্রেণি')}
                  </th>
                  {CALENDAR_MONTHS.map(m => {
                    const isActiveCol = !isAnnualView && m.index === selectedMonthIndex;
                    return (
                      <th
                        key={m.key}
                        onClick={() => {
                          setIsAnnualView(false);
                          setSelectedMonthIndex(m.index);
                        }}
                        className={`py-2 px-1.5 text-center cursor-pointer transition-colors ${
                          isActiveCol
                            ? 'bg-[#145343] dark:bg-emerald-600 text-white'
                            : 'hover:bg-stone-200/70 dark:hover:bg-slate-700/70'
                        }`}
                      >
                        <div>{isBn ? m.shortBn : m.shortEn}</div>
                        <div
                          className={`text-[9px] font-mono font-normal ${
                            isActiveCol ? 'text-emerald-100' : 'opacity-70'
                          }`}
                        >
                          {monthlyCalendarStats[m.index]?.activeClassDays || 0}d
                        </div>
                      </th>
                    );
                  })}
                  <th className="py-2.5 px-2.5 text-center bg-stone-100 dark:bg-slate-800/90 border-l border-stone-200 dark:border-slate-700">
                    {t('Yearly', 'মোট')}
                  </th>
                </tr>
              </thead>
              <motion.tbody
                variants={tableBodyVariants}
                initial="hidden"
                animate="visible"
                className="divide-y divide-stone-100 dark:divide-slate-800/70 font-mono tabular-nums"
              >
                {scopeView === 'single_class'
                  ? filteredSubjectMatrix.map(row => (
                      <motion.tr
                        key={row.subject.id}
                        variants={tableRowVariants}
                        className="hover:bg-stone-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="sticky left-0 z-10 py-2 px-3 bg-white dark:bg-[#0c1420] font-sans font-bold text-stone-900 dark:text-white border-r border-stone-200 dark:border-slate-700">
                          <div className="flex items-center gap-1.5 truncate max-w-[180px]">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: row.subject.color || '#145343' }}
                            />
                            <span className="truncate">{row.subject.name}</span>
                          </div>
                        </td>
                        {CALENDAR_MONTHS.map(m => {
                          const cell = row.byMonth[m.index];
                          const isActiveCol = !isAnnualView && m.index === selectedMonthIndex;
                          return (
                            <td
                              key={m.key}
                              onClick={() => {
                                setIsAnnualView(false);
                                setSelectedMonthIndex(m.index);
                                setInspectedSubjectRow(row);
                              }}
                              className={`py-2 px-1.5 text-center cursor-pointer transition-colors ${
                                isActiveCol
                                  ? 'bg-[#eef5f2]/90 dark:bg-emerald-950/45 font-extrabold text-[#145343] dark:text-emerald-300'
                                  : 'text-stone-700 dark:text-slate-300 hover:bg-[#eef5f2]/50 dark:hover:bg-emerald-950/25'
                              }`}
                              title={`${row.subject.name} · ${isBn ? m.nameBn : m.nameEn}: ${cell?.routinePeriods || 0} periods / ${cell?.routineClassDays || 0} days / ${cell?.combinedPlanCount || 0} plan topics`}
                            >
                              <div>{cell?.routinePeriods || 0}</div>
                              {cell && cell.combinedPlanCount > 0 && (
                                <div className="text-[9px] text-amber-700 dark:text-amber-400">
                                  P:{cell.combinedPlanCount}
                                </div>
                              )}
                            </td>
                          );
                        })}
                        <td className="py-2 px-2.5 text-center font-extrabold text-stone-900 dark:text-white bg-stone-50/70 dark:bg-slate-800/40 border-l border-stone-200 dark:border-slate-700">
                          {row.yearlyRoutinePeriods}
                        </td>
                      </motion.tr>
                    ))
                  : filteredAllClasses.map(r => (
                      <motion.tr
                        key={r.cls.id}
                        variants={tableRowVariants}
                        className="hover:bg-stone-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="sticky left-0 z-10 py-2 px-3 bg-white dark:bg-[#0c1420] font-sans font-bold text-stone-900 dark:text-white border-r border-stone-200 dark:border-slate-700">
                          {r.cls.name}
                        </td>
                        {CALENDAR_MONTHS.map(m => {
                          const isActiveCol = !isAnnualView && m.index === selectedMonthIndex;
                          return (
                            <td
                              key={m.key}
                              onClick={() => {
                                setIsAnnualView(false);
                                setSelectedMonthIndex(m.index);
                              }}
                              className={`py-2 px-1.5 text-center cursor-pointer ${
                                isActiveCol
                                  ? 'bg-[#eef5f2]/90 dark:bg-emerald-950/45 font-extrabold text-[#145343] dark:text-emerald-300'
                                  : 'text-stone-700 dark:text-slate-300'
                              }`}
                            >
                              {r.byMonthPeriods[m.index] || 0}
                            </td>
                          );
                        })}
                        <td className="py-2 px-2.5 text-center font-extrabold text-stone-900 dark:text-white bg-stone-50/70 dark:bg-slate-800/40 border-l border-stone-200 dark:border-slate-700">
                          {r.yearlyPeriods}
                        </td>
                      </motion.tr>
                    ))}
              </motion.tbody>
            </table>
          </motion.div>
        )}
        </AnimatePresence>
      </div>

      {/* Exact Dates & Lesson Plan Modal for Selected Subject + Month */}
      {inspectedSubjectRow && (() => {
        const cell = inspectedSubjectRow.byMonth[selectedMonthIndex];
        return (
          <div
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setInspectedSubjectRow(null)}
          >
            <div
              onClick={e => e.stopPropagation()}
              className="bg-white dark:bg-[#0c1420] rounded-2xl border border-stone-200 dark:border-slate-700 w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl"
            >
              <div className="p-4 border-b border-stone-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: inspectedSubjectRow.subject.color || '#145343' }}
                    />
                    <h3 className="text-base font-bold text-stone-900 dark:text-white truncate">
                      {activeClass?.name} · {inspectedSubjectRow.subject.name}
                    </h3>
                  </div>
                  <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                    {monthLabelFull} {academicYear} — {cell?.routineClassDays || 0}{' '}
                    {t('class days', 'ক্লাস ডে')} · {cell?.routinePeriods || 0}{' '}
                    {t('routine periods', 'রুটিন পিরিয়ড')} · {cell?.combinedPlanCount || 0}{' '}
                    {t('lesson plan items', 'লেসন প্ল্যান টপিক')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedSubjectRow(null)}
                  aria-label="Close modal"
                  className="p-1.5 rounded-xl bg-stone-100 dark:bg-slate-800 text-stone-600 dark:text-slate-300 hover:bg-stone-200 dark:hover:bg-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 overflow-y-auto space-y-4">
                {/* Summary Bar */}
                {cell && (
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-900/60">
                      <div className="text-[10px] font-semibold text-sky-700 dark:text-sky-400">
                        {t('Class Days', 'ক্লাস ডে')}
                      </div>
                      <div className="text-xl font-mono font-extrabold text-sky-800 dark:text-sky-200 tabular-nums">
                        {cell.routineClassDays}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#eef5f2] dark:bg-emerald-950/40 border border-[#bfd5cc] dark:border-emerald-900/60">
                      <div className="text-[10px] font-semibold text-[#145343] dark:text-emerald-400">
                        {t('Routine Periods', 'রুটিন পিরিয়ড')}
                      </div>
                      <div className="text-xl font-mono font-extrabold text-[#145343] dark:text-emerald-200 tabular-nums">
                        {cell.routinePeriods}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/60">
                      <div className="text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                        {t('Lesson Plan', 'লেসন প্ল্যান')}
                      </div>
                      <div className="text-xl font-mono font-extrabold text-amber-800 dark:text-amber-200 tabular-nums">
                        {cell.combinedPlanCount}
                      </div>
                    </div>
                  </div>
                )}

                {/* Exact Scheduled Dates List */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-stone-700 dark:text-slate-200">
                    {t(
                      `Scheduled Class Dates in ${monthLabelFull}`,
                      `${monthLabelFull} মাসে নির্ধারিত ক্লাসের তারিখসমূহ`
                    )}
                  </div>
                  {!cell || cell.scheduledDates.length === 0 ? (
                    <div className="p-4 rounded-xl bg-stone-50 dark:bg-slate-800/50 text-xs text-stone-500 dark:text-slate-400 text-center">
                      {t(
                        'No explicit routine dates found for this subject in this month. Assign it in Class Routines to see exact dates.',
                        'এই মাসে রুটিন অনুযায়ী কোনো নির্দিষ্ট তারিখ পাওয়া যায়নি। রুটিনে বিষয়টি বসালে নির্দিষ্ট তারিখ দেখা যাবে।'
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {cell.scheduledDates.map(sd => (
                        <div
                          key={sd.dateKey}
                          className="p-2.5 rounded-xl border border-stone-200/85 dark:border-slate-700/80 bg-stone-50/70 dark:bg-slate-800/55 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-stone-900 dark:text-white font-mono">
                              {formatDateChip(sd.dateKey, isBn)} ({formatDayShort(sd.dayEnum, isBn)})
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-[#eef5f2] dark:bg-emerald-950/60 text-[#145343] dark:text-emerald-300 text-[10px] font-mono font-bold tabular-nums">
                              {sd.periodsOnDay > 0
                                ? `${sd.periodsOnDay} ${t('p', 'পি.')}`
                                : t('Topic only', 'টপিক')}
                            </span>
                          </div>
                          {sd.topics.length > 0 ? (
                            <div className="space-y-0.5">
                              {sd.topics.map(tp => (
                                <div
                                  key={tp.id}
                                  className="text-[11px] text-stone-700 dark:text-slate-300 flex items-start gap-1.5"
                                >
                                  <CheckCircle2
                                    className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                      tp.isCompleted
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : 'text-stone-300 dark:text-slate-600'
                                    }`}
                                  />
                                  <span className="line-clamp-2">
                                    #{tp.classNumber} {tp.topic || t('Untitled topic', 'শিরোনামহীন টপিক')}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="text-[10px] text-stone-400 dark:text-slate-500">
                              {t('No lesson topic mapped yet', 'এই তারিখে এখনো কোনো টপিক বসানো হয়নি')}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Matching Syllabus Entries for this Month */}
                {cell && cell.syllabusEntries.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-slate-800">
                    <div className="text-xs font-bold text-stone-700 dark:text-slate-200">
                      {t('Matched Syllabus Plan Chapters', 'সমন্বিত সিলেবাস / অধ্যায়সমূহ')}
                    </div>
                    <div className="space-y-1.5">
                      {cell.syllabusEntries.map(se => (
                        <div
                          key={se.id}
                          className="p-2.5 rounded-xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/25 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-stone-900 dark:text-white truncate">
                              {se.chapterTitle}
                            </div>
                            <div className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
                              {se.monthOrTerm} · {se.topics}
                            </div>
                          </div>
                          <span className="font-mono font-bold text-amber-800 dark:text-amber-300 shrink-0 tabular-nums">
                            {se.plannedClasses} {t('cls', 'ক্লাস')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
    </MotionConfig>
  );
};
