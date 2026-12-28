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
  viewPanelVariants,
} from './motionVariants';
import {
  AcademicCalendarDayOverride,
  AnnualSubjectPlan,
  DayOfWeek,
  SchoolClass,
  SchoolSettings,
  Subject,
  TimetableEntry,
} from '../types';
import {
  buildDefaultExamTermWindows,
  computeSubjectTermClassCounts,
  computeTermActiveCalendarStats,
  ExamTermId,
  ExamTermWindow,
  SubjectTermClassCounts,
} from '../services/annualPlanUtils';
import { isPlayOrNursery } from '../services/parallelSubjects';
import {
  resolveCalendarYearKey,
  SUPPORTED_CALENDAR_YEARS,
  SupportedCalendarYear,
} from '../data/academicCalendarRegistry';
import { BENGALI_DAY_NAMES } from '../services/scheduleTiers';
import { addWorksheetFromRecords } from '../services/exportExcel';
import { sortSubjectIdsForClass } from '../services/subjectCatalogNormalizer';
import {
  exportAllClassesTermChartDocx,
  exportAllClassesTermChartPdf,
  exportClassTermChartDocx,
  exportClassTermChartPdf,
} from '../services/exportTermChartDoc';
import {
  BarChart3,
  CalendarDays,
  CalendarRange,
  Download,
  FileDown,
  FileText,
  Printer,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';

interface TermClassChartViewProps {
  classes: SchoolClass[];
  subjects: Subject[];
  entries: TimetableEntry[];
  settings: SchoolSettings;
  selectedClassId: string;
  setSelectedClassId: (id: string) => void;
  annualPlans: AnnualSubjectPlan[];
  offDates?: string[];
  calendarOverrides?: Record<string, AcademicCalendarDayOverride>;
  onOpenAcademicCalendar?: () => void;
  selectedCalendarYear?: SupportedCalendarYear;
  onSelectCalendarYear?: (year: SupportedCalendarYear) => void;
}

function formatShortDateEn(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(n => Number.isNaN(n))) return isoDate;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  });
}

function resolveSubjectIdsForClass(
  cls: SchoolClass,
  entries: TimetableEntry[],
  subjectMap: Map<string, Subject>,
  subjects: Subject[],
  annualPlans: AnnualSubjectPlan[],
  academicYear: string
): string[] {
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

const TERM_ORDER: ExamTermId[] = [
  'first_monthly',
  'second_monthly',
  'half_yearly',
  'third_monthly',
  'fourth_monthly',
  'final_exam',
];

export const TermClassChartView: React.FC<TermClassChartViewProps> = ({
  classes,
  subjects,
  entries,
  settings,
  selectedClassId,
  setSelectedClassId,
  annualPlans,
  offDates = [],
  calendarOverrides = {},
  onOpenAcademicCalendar,
  selectedCalendarYear,
  onSelectCalendarYear,
}) => {
  const academicYear = resolveCalendarYearKey(selectedCalendarYear || settings.academicYear);
  const workingDays = (settings.workingDays || [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
  ]) as DayOfWeek[];

  const defaultTerms = useMemo(
    () => buildDefaultExamTermWindows(academicYear),
    [academicYear]
  );

  const [terms, setTerms] = useState<ExamTermWindow[]>(defaultTerms);
  const [showDateEditor, setShowDateEditor] = useState(false);
  const [includeSplitExamClassDays, setIncludeSplitExamClassDays] = useState(true);
  const [scopeView, setScopeView] = useState<'single_class' | 'all_classes'>('single_class');
  const [subjectSearch, setSubjectSearch] = useState('');
  const [exportingFormat, setExportingFormat] = useState<'excel' | 'word' | 'pdf' | null>(null);
  const isExporting = exportingFormat !== null;

  useEffect(() => {
    setTerms(buildDefaultExamTermWindows(academicYear));
  }, [academicYear]);

  const activeClass = classes.find(c => c.id === selectedClassId) || classes[0];
  const subjectMap = useMemo(() => new Map(subjects.map(s => [s.id, s])), [subjects]);

  const termCalendarStats = useMemo(
    () =>
      computeTermActiveCalendarStats({
        terms,
        academicYear,
        offDates,
        calendarOverrides,
        workingDays,
        includeSplitExamClassDays,
      }),
    [terms, academicYear, offDates, calendarOverrides, workingDays, includeSplitExamClassDays]
  );

  const activeClassSubjectRows = useMemo(() => {
    if (!activeClass) return [];
    const subIds = resolveSubjectIdsForClass(
      activeClass,
      entries,
      subjectMap,
      subjects,
      annualPlans,
      academicYear
    );

    return subIds
      .map(subId => {
        const subject = subjectMap.get(subId);
        if (!subject) return null;
        const counts = computeSubjectTermClassCounts({
          cls: activeClass,
          subjectId: subId,
          entries,
          workingDays,
          terms,
          termCalendarStats,
        });
        return {
          subject,
          counts,
        };
      })
      .filter((row): row is { subject: Subject; counts: SubjectTermClassCounts } => Boolean(row));
  }, [activeClass, entries, subjectMap, subjects, annualPlans, academicYear, workingDays, terms, termCalendarStats]);

  const filteredSubjectRows = useMemo(() => {
    const q = subjectSearch.trim().toLowerCase();
    if (!q) return activeClassSubjectRows;
    return activeClassSubjectRows.filter(
      r =>
        r.subject.name.toLowerCase().includes(q) ||
        (r.subject.code || '').toLowerCase().includes(q)
    );
  }, [activeClassSubjectRows, subjectSearch]);

  const activeClassTotals = useMemo(() => {
    const byTerm: Record<ExamTermId, number> = {
      first_monthly: 0,
      second_monthly: 0,
      half_yearly: 0,
      third_monthly: 0,
      fourth_monthly: 0,
      final_exam: 0,
    };
    let weeklyPeriods = 0;
    let halfYearlyCumulative = 0;
    let yearlyTotal = 0;

    filteredSubjectRows.forEach(r => {
      weeklyPeriods += r.counts.weeklyPeriods;
      halfYearlyCumulative += r.counts.halfYearlyCumulative;
      yearlyTotal += r.counts.yearlyTotal;
      TERM_ORDER.forEach(tId => {
        byTerm[tId] += r.counts.byTerm[tId];
      });
    });

    return {
      weeklyPeriods,
      byTerm,
      halfYearlyCumulative,
      yearlyTotal,
    };
  }, [filteredSubjectRows]);

  const maxSubjectYearlyTotal = useMemo(() => {
    const maxVal = filteredSubjectRows.reduce((m, r) => Math.max(m, r.counts.yearlyTotal), 0);
    return Math.max(1, maxVal);
  }, [filteredSubjectRows]);

  // All-classes summary rows (summed across subjects in each class)
  const allClassesSummaryRows = useMemo(() => {
    return classes.map(cls => {
      const subIds = resolveSubjectIdsForClass(
        cls,
        entries,
        subjectMap,
        subjects,
        annualPlans,
        academicYear
      );
      const byTerm: Record<ExamTermId, number> = {
        first_monthly: 0,
        second_monthly: 0,
        half_yearly: 0,
        third_monthly: 0,
        fourth_monthly: 0,
        final_exam: 0,
      };
      let weeklyTotal = 0;
      let halfYearlyCumulative = 0;
      let yearlyTotal = 0;

      subIds.forEach(subId => {
        const res = computeSubjectTermClassCounts({
          cls,
          subjectId: subId,
          entries,
          workingDays,
          terms,
          termCalendarStats,
        });
        weeklyTotal += res.weeklyPeriods;
        halfYearlyCumulative += res.halfYearlyCumulative;
        yearlyTotal += res.yearlyTotal;
        TERM_ORDER.forEach(tId => {
          byTerm[tId] += res.byTerm[tId];
        });
      });

      return {
        cls,
        subjectCount: subIds.length,
        weeklyTotal,
        byTerm,
        halfYearlyCumulative,
        yearlyTotal,
      };
    });
  }, [classes, entries, subjectMap, subjects, annualPlans, academicYear, workingDays, terms, termCalendarStats]);

  const totalCalendarDaysAcrossTerms = useMemo(
    () => TERM_ORDER.reduce((sum, id) => sum + (termCalendarStats[id]?.activeClassDays || 0), 0),
    [termCalendarStats]
  );

  const halfYearlyCalendarDaysTotal = useMemo(
    () =>
      (termCalendarStats.first_monthly?.activeClassDays || 0) +
      (termCalendarStats.second_monthly?.activeClassDays || 0) +
      (termCalendarStats.half_yearly?.activeClassDays || 0),
    [termCalendarStats]
  );

  const isCustomTermDates = useMemo(
    () =>
      terms.some(
        (t, idx) =>
          t.startDate !== defaultTerms[idx]?.startDate ||
          t.endDate !== defaultTerms[idx]?.endDate
      ),
    [terms, defaultTerms]
  );

  const handleUpdateTermDate = (
    termId: ExamTermId,
    field: 'startDate' | 'endDate',
    value: string
  ) => {
    if (!value) return;
    setTerms(prev =>
      prev.map(t => (t.id === termId ? { ...t, [field]: value } : t))
    );
  };

  const handleResetTermDates = () => {
    setTerms(buildDefaultExamTermWindows(academicYear));
  };

  const handleExportExcel = async () => {
    if (isExporting) return;
    setExportingFormat('excel');
    try {
      const wb = new ExcelJS.Workbook();
      wb.creator = settings.schoolName || 'Smart School Routine';
      wb.created = new Date();

      // Sheet 1: Active Class Subject-Wise Term Chart
      if (activeClass) {
        const classRecords = activeClassSubjectRows.map((row, idx) => ({
          '#': idx + 1,
          Subject: row.subject.name,
          'Periods / Week': row.counts.weeklyPeriods,
          '1st Monthly (03 Jan–21 Feb)': row.counts.byTerm.first_monthly,
          '2nd Monthly (05 Mar–15 May)': row.counts.byTerm.second_monthly,
          'Half Yearly Gap (22 May–23 Jun)': row.counts.byTerm.half_yearly,
          'Half Yearly Cumulative Total': row.counts.halfYearlyCumulative,
          '3rd Monthly (08 Jul–23 Aug)': row.counts.byTerm.third_monthly,
          '4th Monthly (08 Sep–05 Oct)': row.counts.byTerm.fourth_monthly,
          'Final Exam (16 Oct–28 Nov)': row.counts.byTerm.final_exam,
          'Yearly Total Classes': row.counts.yearlyTotal,
          Source: row.counts.hasExplicitRoutineEntries ? 'Class Routine' : 'Weekly Quota Est.',
        }));
        if (classRecords.length > 0) {
          addWorksheetFromRecords(
            wb,
            `${activeClass.name.slice(0, 22)}_Term_Chart`,
            classRecords
          );
        }
      }

      // Sheet 2: All Classes Subject-by-Term Matrix
      const allSubjectRecords: Record<string, string | number>[] = [];
      classes.forEach(cls => {
        const subIds = resolveSubjectIdsForClass(
          cls,
          entries,
          subjectMap,
          subjects,
          annualPlans,
          academicYear
        );
        subIds.forEach(subId => {
          const subject = subjectMap.get(subId);
          if (!subject) return;
          const res = computeSubjectTermClassCounts({
            cls,
            subjectId: subId,
            entries,
            workingDays,
            terms,
            termCalendarStats,
          });
          allSubjectRecords.push({
            Class: cls.name,
            Subject: subject.name,
            'Periods / Week': res.weeklyPeriods,
            '1st Monthly': res.byTerm.first_monthly,
            '2nd Monthly': res.byTerm.second_monthly,
            'Half Yearly (Gap)': res.byTerm.half_yearly,
            'Half Yearly Total': res.halfYearlyCumulative,
            '3rd Monthly': res.byTerm.third_monthly,
            '4th Monthly': res.byTerm.fourth_monthly,
            'Final Exam': res.byTerm.final_exam,
            'Yearly Total': res.yearlyTotal,
          });
        });
      });

      if (allSubjectRecords.length > 0) {
        addWorksheetFromRecords(wb, 'All_Classes_Subjects', allSubjectRecords);
      }

      // Sheet 3: Term Date Windows & Active School Days
      const termWindowRecords = terms.map(t => ({
        Term: `${t.labelEn} (${t.labelBn})`,
        'Class Start Date': t.startDate,
        'Class End Date': t.endDate,
        'Exam Window': t.examPeriodLabel,
        'Active School Days': termCalendarStats[t.id]?.activeClassDays || 0,
      }));
      addWorksheetFromRecords(wb, 'Term_Date_Windows', termWindowRecords);

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const safeName = (activeClass?.name || 'School').replace(/[^a-zA-Z0-9_-]+/g, '_');
      saveAs(blob, `${safeName}_Term_Class_Chart_${academicYear}.xlsx`);
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportWordA4 = async (forceMode?: 'single_class' | 'all_classes') => {
    if (isExporting) return;
    const mode = forceMode || scopeView;
    setExportingFormat('word');
    try {
      if (mode === 'all_classes') {
        await exportAllClassesTermChartDocx({
          rows: allClassesSummaryRows,
          terms,
          termCalendarStats,
          academicYear,
          settings,
        });
      } else if (activeClass) {
        await exportClassTermChartDocx({
          cls: activeClass,
          rows: filteredSubjectRows,
          totals: activeClassTotals,
          terms,
          termCalendarStats,
          academicYear,
          settings,
        });
      }
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportPdfA4 = async (forceMode?: 'single_class' | 'all_classes') => {
    if (isExporting) return;
    const mode = forceMode || scopeView;
    setExportingFormat('pdf');
    try {
      if (mode === 'all_classes') {
        await exportAllClassesTermChartPdf({
          rows: allClassesSummaryRows,
          terms,
          termCalendarStats,
          academicYear,
          settings,
        });
      } else if (activeClass) {
        await exportClassTermChartPdf({
          cls: activeClass,
          rows: filteredSubjectRows,
          totals: activeClassTotals,
          terms,
          termCalendarStats,
          academicYear,
          settings,
        });
      }
    } finally {
      setExportingFormat(null);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="space-y-4">
      {/* Header & Controls Card */}
      <div className="bg-white/90 dark:bg-[#0c1420]/90 rounded-2xl border border-stone-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#145343] dark:text-emerald-400 shrink-0" />
              <span>পরীক্ষা ও টার্ম ভিত্তিক ক্লাস চার্ট (Term-wise Class Chart)</span>
            </h2>
            <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 leading-relaxed">
              সেশন {academicYear} · Academic Calendar-এর ছুটি ও রুটিন অনুযায়ী প্রতিটি বিষয়ের{' '}
              <span className="font-semibold text-stone-700 dark:text-slate-200">
                1st Monthly, 2nd Monthly, Half Yearly, 3rd Monthly, 4th Monthly ও Final Exam
              </span>{' '}
              পর্যন্ত মোট প্রাপ্য ক্লাস সংখ্যা।
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
            {onSelectCalendarYear && (
              <div className="inline-flex items-center gap-1 bg-[#f7f5f0] dark:bg-[#08101a] p-1 rounded-xl border border-stone-200 dark:border-slate-700/80">
                {SUPPORTED_CALENDAR_YEARS.map(yearOpt => (
                  <button
                    key={yearOpt}
                    type="button"
                    onClick={() => onSelectCalendarYear(yearOpt)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      academicYear === yearOpt
                        ? 'bg-[#145343] dark:bg-emerald-600 text-white'
                        : 'text-stone-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                    }`}
                  >
                    {yearOpt}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowDateEditor(v => !v)}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                showDateEditor
                  ? 'bg-stone-900 text-white border-stone-900 dark:bg-slate-200 dark:text-slate-900 dark:border-slate-200'
                  : 'bg-[#f7f5f0] dark:bg-slate-900 text-stone-700 dark:text-slate-200 border-stone-200 dark:border-slate-700 hover:border-stone-400'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>তারিখ সমন্বয়</span>
            </button>

            <button
              type="button"
              onClick={() => void handleExportWordA4()}
              disabled={isExporting || (scopeView === 'single_class' && filteredSubjectRows.length === 0)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{exportingFormat === 'word' ? 'Word তৈরি হচ্ছে...' : 'Word (A4)'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleExportPdfA4()}
              disabled={isExporting || (scopeView === 'single_class' && filteredSubjectRows.length === 0)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#145343] hover:bg-[#0f3f33] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 transition-colors"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{exportingFormat === 'pdf' ? 'PDF তৈরি হচ্ছে...' : 'PDF (A4)'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleExportExcel()}
              disabled={isExporting}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#bfd5cc] dark:border-emerald-800 bg-[#eef5f2] dark:bg-emerald-950/50 text-[#145343] dark:text-emerald-300 hover:bg-[#dfece6] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exportingFormat === 'excel' ? 'Excel তৈরি হচ্ছে...' : 'Excel (.xlsx)'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-stone-200 dark:border-slate-700 bg-[#f7f5f0] dark:bg-slate-900 text-stone-700 dark:text-slate-200 hover:border-stone-400 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>প্রিন্ট</span>
            </button>
          </div>
        </div>

        {/* Scope & Class Selector Row */}
        <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-stone-200/80 dark:border-slate-800">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-800 w-fit">
            <button
              type="button"
              onClick={() => setScopeView('single_class')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                scopeView === 'single_class'
                  ? 'bg-[#145343] text-white dark:bg-emerald-600'
                  : 'text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              নির্বাচিত শ্রেণির বিষয়ভিত্তিক চার্ট
            </button>
            <button
              type="button"
              onClick={() => setScopeView('all_classes')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                scopeView === 'all_classes'
                  ? 'bg-[#145343] text-white dark:bg-emerald-600'
                  : 'text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              সকল শ্রেণির সারসংক্ষেপ ({classes.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-stone-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeSplitExamClassDays}
                onChange={e => setIncludeSplitExamClassDays(e.target.checked)}
                className="rounded border-stone-300 text-[#145343] focus:ring-[#145343]"
              />
              <span>মডেল/বৃত্তি/টেস্ট পরীক্ষার দিনগুলোর নিয়মিত ক্লাস ধরুন</span>
            </label>

            {onOpenAcademicCalendar && (
              <button
                type="button"
                onClick={onOpenAcademicCalendar}
                className="text-xs font-bold text-[#145343] dark:text-emerald-400 hover:underline flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <CalendarDays className="w-3.5 h-3.5" />
                <span>ক্যালেন্ডার দেখুন</span>
              </button>
            )}
          </div>
        </div>

        {/* Class Filter Strip (in Single Class mode) */}
        {scopeView === 'single_class' && (
          <div className="no-print flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              {classes.map(cls => {
                const isActive = cls.id === activeClass?.id;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => setSelectedClassId(cls.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-stone-900 text-white border-stone-900 dark:bg-slate-200 dark:text-slate-900 dark:border-slate-200'
                        : 'bg-[#f7f5f0] dark:bg-slate-900 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-800 hover:border-emerald-500/60'
                    }`}
                  >
                    {cls.name}
                  </button>
                );
              })}
            </div>

            <div className="relative min-w-[200px] sm:w-56">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={subjectSearch}
                onChange={e => setSubjectSearch(e.target.value)}
                placeholder="বিষয় খুঁজুন..."
                className="w-full min-h-[36px] pl-8 pr-3 py-1.5 text-xs bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>
          </div>
        )}

        {/* Collapsible Term Date Window Editor */}
        {showDateEditor && (
          <div className="no-print p-3.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-[#f7f5f0] dark:bg-slate-900/70 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-bold text-stone-800 dark:text-slate-200 flex items-center gap-1.5">
                <CalendarRange className="w-4 h-4 text-[#145343] dark:text-emerald-400" />
                <span>প্রতিটি পরীক্ষার ক্লাস চলমান তারিখ সীমা পরিবর্তন করুন</span>
              </div>
              {isCustomTermDates && (
                <button
                  type="button"
                  onClick={handleResetTermDates}
                  className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>ক্যালেন্ডার ডিফল্ট তারিখ ফিরিয়ে আনুন</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {terms.map(term => (
                <div
                  key={term.id}
                  className="p-2.5 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-stone-900 dark:text-white">
                      {term.labelEn} · {term.labelBn}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                      {termCalendarStats[term.id]?.activeClassDays || 0} দিন
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <span className="block text-[10px] text-stone-500 dark:text-slate-400 mb-0.5">
                        ক্লাস শুরু
                      </span>
                      <input
                        type="date"
                        value={term.startDate}
                        onChange={e => handleUpdateTermDate(term.id, 'startDate', e.target.value)}
                        className="w-full min-h-[32px] px-2 py-1 text-[11px] font-mono bg-[#f7f5f0] dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded text-stone-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] text-stone-500 dark:text-slate-400 mb-0.5">
                        পরীক্ষার আগে শেষ
                      </span>
                      <input
                        type="date"
                        value={term.endDate}
                        onChange={e => handleUpdateTermDate(term.id, 'endDate', e.target.value)}
                        className="w-full min-h-[32px] px-2 py-1 text-[11px] font-mono bg-[#f7f5f0] dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded text-stone-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 6-Term Calendar Active Days Summary Strip */}
      <motion.div
        key={`term-summary-${academicYear}-${includeSplitExamClassDays}`}
        variants={gridContainerVariants}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5"
      >
        {terms.map(term => {
          const stats = termCalendarStats[term.id];
          return (
            <motion.div
              key={term.id}
              variants={gridCardVariants}
              whileHover={{ y: -2, scale: 1.015, boxShadow: CARD_HOVER_SHADOW }}
              transition={SLOT_SPRING}
              className="bg-white/90 dark:bg-[#0c1420]/90 rounded-xl border border-stone-200 dark:border-slate-800 p-3 space-y-1 transition-colors hover:border-[#145343]/40 dark:hover:border-emerald-500/40"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-extrabold text-stone-900 dark:text-white truncate">
                  {term.shortLabel}
                </span>
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: term.barHex }}
                  aria-hidden="true"
                />
              </div>
              <div className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
                {term.labelBn}
              </div>
              <div className="text-lg font-extrabold font-mono tabular-nums text-[#145343] dark:text-emerald-400 pt-0.5">
                {stats?.activeClassDays || 0}{' '}
                <span className="text-[11px] font-sans font-semibold text-stone-500 dark:text-slate-400">
                  কর্মদিবস
                </span>
              </div>
              <div className="text-[10px] font-mono tabular-nums text-stone-500 dark:text-slate-400 truncate">
                {formatShortDateEn(term.startDate)} – {formatShortDateEn(term.endDate)}
              </div>
              <div className="text-[10px] text-stone-400 dark:text-slate-500 truncate">
                Exam: {term.examPeriodLabel}
              </div>
            </motion.div>
          );
        })}
      </motion.div>

      <AnimatePresence mode="wait" initial={false}>
      {scopeView === 'single_class' ? (
        <motion.div
          key={`term-single-${activeClass?.id}-${academicYear}`}
          variants={viewPanelVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="space-y-4"
        >
          {/* Visual Stacked Distribution Bar Chart */}
          <div className="bg-white/90 dark:bg-[#0c1420]/90 rounded-2xl border border-stone-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-stone-900 dark:text-white">
                  {activeClass?.name || 'Class'} — বিষয় ও মান্থলি অনুযায়ী ক্লাস ডিস্ট্রিবিউশন চার্ট
                </h3>
                <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5">
                  অর্ধবার্ষিক পর্যন্ত মোট স্কুল কর্মদিবস: {halfYearlyCalendarDaysTotal} দিন · বার্ষিক মোট: {totalCalendarDaysAcrossTerms} দিন
                </p>
              </div>

              {/* Chart Legend */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-600 dark:text-slate-300">
                {terms.map(term => (
                  <div key={term.id} className="flex items-center gap-1.5 whitespace-nowrap">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: term.barHex }}
                      aria-hidden="true"
                    />
                    <span>{term.shortLabel}</span>
                  </div>
                ))}
              </div>
            </div>

            {filteredSubjectRows.length === 0 ? (
              <div className="p-8 text-center text-xs text-stone-500 dark:text-slate-400 border border-dashed border-stone-200 dark:border-slate-800 rounded-xl">
                নির্বাচিত শ্রেণি বা অনুসন্ধানের জন্য কোনো বিষয় পাওয়া যায়নি।
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredSubjectRows.map(({ subject, counts }) => {
                  const rowRatio = counts.yearlyTotal / maxSubjectYearlyTotal;
                  return (
                    <div key={subject.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0 flex items-center gap-2">
                          <span className="font-bold text-stone-900 dark:text-slate-100 truncate">
                            {subject.name}
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-slate-400 shrink-0">
                            {counts.weeklyPeriods}/wk
                          </span>
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-stone-600 dark:text-slate-300 shrink-0">
                          Half Yearly: <strong className="text-indigo-700 dark:text-indigo-300">{counts.halfYearlyCumulative}</strong>
                          <span aria-hidden="true"> · </span>
                          Year: <strong className="text-stone-900 dark:text-white">{counts.yearlyTotal}</strong>
                        </div>
                      </div>

                      <div className="w-full h-6 rounded-lg bg-stone-100 dark:bg-slate-800/80 overflow-hidden flex items-center">
                        <div
                          className="h-full flex items-stretch overflow-hidden rounded-lg transition-all duration-200"
                          style={{ width: `${Math.max(4, Math.round(rowRatio * 100))}%` }}
                        >
                          {terms.map(term => {
                            const val = counts.byTerm[term.id];
                            if (val <= 0 || counts.yearlyTotal <= 0) return null;
                            const pct = (val / counts.yearlyTotal) * 100;
                            return (
                              <div
                                key={term.id}
                                title={`${term.labelEn} (${term.labelBn}): ${val}টি ক্লাস`}
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: term.barHex,
                                }}
                                className="h-full flex items-center justify-center text-[10px] font-mono font-bold tabular-nums text-white border-r border-white/25 last:border-r-0 select-none"
                              >
                                {pct >= 9 ? val : ''}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Complete Subject-Wise Matrix Table */}
          <div className="bg-white/90 dark:bg-[#0c1420]/90 rounded-2xl border border-stone-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-stone-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <div>
                <h3 className="text-sm font-extrabold text-stone-900 dark:text-white">
                  {activeClass?.name || 'Class'} — পরীক্ষাভিত্তিক ক্লাস সংখ্যা তালিকা (Subject-Term Table)
                </h3>
                <p className="text-[11px] text-stone-500 dark:text-slate-400">
                  প্রতিটি পরীক্ষার মধ্যবর্তী কর্মদিবস ও ক্লাস রুটিনের নির্ধারিত বার অনুযায়ী হিসাবকৃত।
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="text-xs font-mono tabular-nums text-stone-600 dark:text-slate-300 mr-1">
                  মোট বিষয়: {filteredSubjectRows.length} · বার্ষিক মোট ক্লাস: {activeClassTotals.yearlyTotal}
                </div>
                <button
                  type="button"
                  onClick={() => void handleExportWordA4('single_class')}
                  disabled={isExporting || filteredSubjectRows.length === 0}
                  className="no-print min-h-[34px] px-3 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{exportingFormat === 'word' ? 'তৈরি হচ্ছে...' : 'Word (A4)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportPdfA4('single_class')}
                  disabled={isExporting || filteredSubjectRows.length === 0}
                  className="no-print min-h-[34px] px-3 py-1.5 rounded-lg bg-[#145343] hover:bg-[#0f3f33] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>{exportingFormat === 'pdf' ? 'তৈরি হচ্ছে...' : 'PDF (A4)'}</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f7f5f0] dark:bg-slate-900 border-b border-stone-200 dark:border-slate-800 text-stone-700 dark:text-slate-200">
                    <th className="py-3 px-3.5 font-bold whitespace-nowrap">#</th>
                    <th className="py-3 px-3.5 font-bold min-w-[180px]">বিষয় ও সাপ্তাহিক রুটিন</th>
                    <th className="py-3 px-3 font-bold text-right whitespace-nowrap">
                      <div>1st Monthly</div>
                      <div className="text-[10px] font-normal font-mono text-stone-500 dark:text-slate-400">
                        {formatShortDateEn(terms[0].startDate)}–{formatShortDateEn(terms[0].endDate)}
                      </div>
                    </th>
                    <th className="py-3 px-3 font-bold text-right whitespace-nowrap">
                      <div>2nd Monthly</div>
                      <div className="text-[10px] font-normal font-mono text-stone-500 dark:text-slate-400">
                        {formatShortDateEn(terms[1].startDate)}–{formatShortDateEn(terms[1].endDate)}
                      </div>
                    </th>
                    <th className="py-3 px-3 font-bold text-right whitespace-nowrap">
                      <div>Half Yearly</div>
                      <div className="text-[10px] font-normal font-mono text-stone-500 dark:text-slate-400">
                        {formatShortDateEn(terms[2].startDate)}–{formatShortDateEn(terms[2].endDate)}
                      </div>
                    </th>
                    <th className="py-3 px-3 font-bold text-right whitespace-nowrap bg-indigo-50/70 dark:bg-indigo-950/35 text-indigo-900 dark:text-indigo-200">
                      <div>Half Yearly মোট</div>
                      <div className="text-[10px] font-normal text-indigo-700 dark:text-indigo-300">
                        ১ম + ২য় + অর্ধবার্ষিক
                      </div>
                    </th>
                    <th className="py-3 px-3 font-bold text-right whitespace-nowrap">
                      <div>3rd Monthly</div>
                      <div className="text-[10px] font-normal font-mono text-stone-500 dark:text-slate-400">
                        {formatShortDateEn(terms[3].startDate)}–{formatShortDateEn(terms[3].endDate)}
                      </div>
                    </th>
                    <th className="py-3 px-3 font-bold text-right whitespace-nowrap">
                      <div>4th Monthly</div>
                      <div className="text-[10px] font-normal font-mono text-stone-500 dark:text-slate-400">
                        {formatShortDateEn(terms[4].startDate)}–{formatShortDateEn(terms[4].endDate)}
                      </div>
                    </th>
                    <th className="py-3 px-3 font-bold text-right whitespace-nowrap">
                      <div>Final Exam</div>
                      <div className="text-[10px] font-normal font-mono text-stone-500 dark:text-slate-400">
                        {formatShortDateEn(terms[5].startDate)}–{formatShortDateEn(terms[5].endDate)}
                      </div>
                    </th>
                    <th className="py-3 px-3.5 font-extrabold text-right whitespace-nowrap bg-emerald-50/70 dark:bg-emerald-950/35 text-[#145343] dark:text-emerald-300">
                      <div>বার্ষিক মোট</div>
                      <div className="text-[10px] font-normal">All 6 Terms</div>
                    </th>
                  </tr>
                </thead>
                <motion.tbody
                  variants={tableBodyVariants}
                  initial="hidden"
                  animate="visible"
                  className="divide-y divide-stone-100 dark:divide-slate-800/80"
                >
                  {filteredSubjectRows.map(({ subject, counts }, idx) => {
                    const daysBn = counts.activeDays
                      .map(d => BENGALI_DAY_NAMES[d]?.slice(0, 3) || d.slice(0, 3))
                      .join(', ');
                    return (
                      <motion.tr
                        key={subject.id}
                        variants={tableRowSlideVariants}
                        className="hover:bg-stone-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-2.5 px-3.5 font-mono tabular-nums text-stone-400 dark:text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3.5">
                          <div className="font-bold text-stone-900 dark:text-white">
                            {subject.name}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-slate-400">
                            <span className="font-mono tabular-nums">{counts.weeklyPeriods}/সপ্তাহ</span>
                            <span aria-hidden="true"> · </span>
                            <span>{daysBn}</span>
                            {!counts.hasExplicitRoutineEntries && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span className="text-amber-600 dark:text-amber-400">অনুমিত</span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-stone-800 dark:text-slate-200">
                          {counts.byTerm.first_monthly}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-stone-800 dark:text-slate-200">
                          {counts.byTerm.second_monthly}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-stone-800 dark:text-slate-200">
                          {counts.byTerm.half_yearly}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-extrabold tabular-nums bg-indigo-50/40 dark:bg-indigo-950/20 text-indigo-800 dark:text-indigo-300">
                          {counts.halfYearlyCumulative}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-stone-800 dark:text-slate-200">
                          {counts.byTerm.third_monthly}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-stone-800 dark:text-slate-200">
                          {counts.byTerm.fourth_monthly}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-stone-800 dark:text-slate-200">
                          {counts.byTerm.final_exam}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-mono font-extrabold tabular-nums bg-emerald-50/40 dark:bg-emerald-950/20 text-[#145343] dark:text-emerald-300">
                          {counts.yearlyTotal}
                        </td>
                      </motion.tr>
                    );
                  })}
                </motion.tbody>
                {filteredSubjectRows.length > 0 && (
                  <tfoot>
                    <tr className="bg-[#f7f5f0] dark:bg-slate-900 border-t-2 border-stone-200 dark:border-slate-700 font-extrabold text-stone-900 dark:text-white">
                      <td className="py-3 px-3.5" colSpan={2}>
                        <span>{activeClass?.name} সর্বমোট ক্লাস</span>
                        <span className="ml-2 text-[11px] font-mono font-semibold tabular-nums text-stone-500 dark:text-slate-400">
                          ({activeClassTotals.weeklyPeriods} পিরিয়ড/সপ্তাহ)
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {activeClassTotals.byTerm.first_monthly}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {activeClassTotals.byTerm.second_monthly}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {activeClassTotals.byTerm.half_yearly}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums bg-indigo-50/70 dark:bg-indigo-950/35 text-indigo-900 dark:text-indigo-200">
                        {activeClassTotals.halfYearlyCumulative}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {activeClassTotals.byTerm.third_monthly}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {activeClassTotals.byTerm.fourth_monthly}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {activeClassTotals.byTerm.final_exam}
                      </td>
                      <td className="py-3 px-3.5 text-right font-mono tabular-nums bg-emerald-50/70 dark:bg-emerald-950/35 text-[#145343] dark:text-emerald-300">
                        {activeClassTotals.yearlyTotal}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </motion.div>
      ) : (
        /* All Classes Comparison Matrix */
        <motion.div
          key={`term-all-${academicYear}`}
          variants={viewPanelVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="bg-white/90 dark:bg-[#0c1420]/90 rounded-2xl border border-stone-200 dark:border-slate-800 overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-3.5 border-b border-stone-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-stone-900 dark:text-white">
                সকল শ্রেণির পরীক্ষা ও টার্ম ভিত্তিক মোট ক্লাস তুলনামূলক চার্ট
              </h3>
              <p className="text-[11px] text-stone-500 dark:text-slate-400">
                যেকোনো শ্রেণির নাম ক্লিক করলে ঐ শ্রেণির প্রতিটি বিষয়ের আলাদা চার্ট খুলবে।
              </p>
            </div>
            <div className="no-print flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleExportWordA4('all_classes')}
                disabled={isExporting || allClassesSummaryRows.length === 0}
                className="min-h-[34px] px-3 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{exportingFormat === 'word' ? 'তৈরি হচ্ছে...' : 'Word (A4)'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleExportPdfA4('all_classes')}
                disabled={isExporting || allClassesSummaryRows.length === 0}
                className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#145343] hover:bg-[#0f3f33] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>{exportingFormat === 'pdf' ? 'তৈরি হচ্ছে...' : 'PDF (A4)'}</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#f7f5f0] dark:bg-slate-900 border-b border-stone-200 dark:border-slate-800 text-stone-700 dark:text-slate-200">
                  <th className="py-3 px-4 font-bold">শ্রেণি (Class)</th>
                  <th className="py-3 px-3 font-bold text-right whitespace-nowrap">বিষয়</th>
                  <th className="py-3 px-3 font-bold text-right whitespace-nowrap">1st Monthly</th>
                  <th className="py-3 px-3 font-bold text-right whitespace-nowrap">2nd Monthly</th>
                  <th className="py-3 px-3 font-bold text-right whitespace-nowrap">Half Yearly</th>
                  <th className="py-3 px-3 font-bold text-right whitespace-nowrap bg-indigo-50/70 dark:bg-indigo-950/35 text-indigo-900 dark:text-indigo-200">
                    Half Yearly মোট
                  </th>
                  <th className="py-3 px-3 font-bold text-right whitespace-nowrap">3rd Monthly</th>
                  <th className="py-3 px-3 font-bold text-right whitespace-nowrap">4th Monthly</th>
                  <th className="py-3 px-3 font-bold text-right whitespace-nowrap">Final Exam</th>
                  <th className="py-3 px-4 font-extrabold text-right whitespace-nowrap bg-emerald-50/70 dark:bg-emerald-950/35 text-[#145343] dark:text-emerald-300">
                    বার্ষিক মোট
                  </th>
                </tr>
              </thead>
              <motion.tbody
                variants={tableBodyVariants}
                initial="hidden"
                animate="visible"
                className="divide-y divide-stone-100 dark:divide-slate-800/80"
              >
                {allClassesSummaryRows.map(row => (
                  <motion.tr
                    key={row.cls.id}
                    variants={tableRowSlideVariants}
                    className="hover:bg-stone-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedClassId(row.cls.id);
                          setScopeView('single_class');
                        }}
                        className="font-bold text-[#145343] dark:text-emerald-400 hover:underline text-left cursor-pointer"
                      >
                        {row.cls.name}
                      </button>
                      <div className="text-[10px] font-mono tabular-nums text-stone-500 dark:text-slate-400">
                        {row.weeklyTotal} পিরিয়ড/সপ্তাহ
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-stone-600 dark:text-slate-300">
                      {row.subjectCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-stone-800 dark:text-slate-200">
                      {row.byTerm.first_monthly}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-stone-800 dark:text-slate-200">
                      {row.byTerm.second_monthly}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-stone-800 dark:text-slate-200">
                      {row.byTerm.half_yearly}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-extrabold tabular-nums bg-indigo-50/40 dark:bg-indigo-950/20 text-indigo-800 dark:text-indigo-300">
                      {row.halfYearlyCumulative}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-stone-800 dark:text-slate-200">
                      {row.byTerm.third_monthly}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-stone-800 dark:text-slate-200">
                      {row.byTerm.fourth_monthly}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-stone-800 dark:text-slate-200">
                      {row.byTerm.final_exam}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-extrabold tabular-nums bg-emerald-50/40 dark:bg-emerald-950/20 text-[#145343] dark:text-emerald-300">
                      {row.yearlyTotal}
                    </td>
                  </motion.tr>
                ))}
              </motion.tbody>
            </table>
          </div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
};
