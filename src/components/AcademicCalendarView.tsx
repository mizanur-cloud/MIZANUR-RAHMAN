import React, { useMemo, useState } from 'react';
import {
  AcademicCalendarDayOverride,
  AcademicCalendarDoc,
  AnnualSubjectPlan,
  CalendarTrackColor,
  DayOfWeek,
  LessonPlanEntry,
  ProxyLogEntry,
  SchoolClass,
  SchoolSettings,
  Subject,
  Teacher,
  TimetableEntry,
  WhatsAppMessageTemplates,
} from '../types';
import {
  AcademicCalendarDaySeed,
  CALENDAR_LEGEND_ITEMS,
  resolveEffectiveCalendarDay,
} from '../data/academicCalendar2026';
import {
  getCalendarDaysForYear,
  getCalendarMonthsForYear,
  getDefaultOffDatesForYear,
  resolveCalendarYearKey,
  SUPPORTED_CALENDAR_YEARS,
  SupportedCalendarYear,
} from '../data/academicCalendarRegistry';
import {
  computeYearlyClassCountForClassSubject,
  getCalendarActiveClassStats,
  isActiveAcademicClassDate,
} from '../services/annualPlanUtils';
import { isPlayOrNursery } from '../services/parallelSubjects';
import { BENGALI_DAY_NAMES } from '../services/scheduleTiers';
import { useViewMode } from '../context/ViewModeContext';
import { useLanguage } from '../context/LanguageContext';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar,
  CalendarDays,
  CalendarOff,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  FileSpreadsheet,
  Loader2,
  MessageCircle,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { exportAcademicCalendarPdf } from '../services/exportCalendarPdf';
import {
  applyParsedCalendarEntries,
  downloadAcademicCalendarTemplateExcel,
  parseAcademicCalendarFile,
  ParsedCalendarDayEntry,
} from '../services/academicCalendarParser';
import { getFreshIdToken } from '../services/rbacService';
import { WhatsAppNoticeModal } from './WhatsAppNoticeModal';
import { MonthlyClassChartView } from './MonthlyClassChartView';
import { TermClassChartView } from './TermClassChartView';
import { UndoRedoControls } from './UndoRedoControls';

interface AcademicCalendarViewProps {
  calendar: AcademicCalendarDoc;
  annualPlans: AnnualSubjectPlan[];
  lessonPlans?: LessonPlanEntry[];
  classes: SchoolClass[];
  subjects: Subject[];
  selectedClassId?: string;
  setSelectedClassId?: (id: string) => void;
  teachers?: Teacher[];
  proxyLogs?: ProxyLogEntry[];
  entries?: TimetableEntry[];
  settings: SchoolSettings;
  actorUid?: string;
  actorName: string;
  readOnly?: boolean;
  onSaveCalendar: (next: AcademicCalendarDoc, summary: string) => Promise<void>;
  onSyncAnnualPlansWithOffDays?: (
    offDates: string[],
    calendarOverrides?: Record<string, AcademicCalendarDayOverride>
  ) => Promise<number>;
  onApplyYearlyCountsToAnnualPlans?: (
    calendarOverride?: AcademicCalendarDoc,
    linkToLatestCalendarUndo?: boolean
  ) => Promise<number>;
  onOpenAnnualPlan?: () => void;
  onUpdateWhatsAppTemplates?: (cleanedTemplates: WhatsAppMessageTemplates) => void;
  selectedCalendarYear?: SupportedCalendarYear;
  onSelectCalendarYear?: (year: SupportedCalendarYear) => void;
  undoRedo?: {
    canUndo: boolean;
    canRedo: boolean;
    undoCount: number;
    redoCount: number;
    undoLabel?: string;
    redoLabel?: string;
    isBusy?: boolean;
    onUndo: () => void;
    onRedo: () => void;
  };
}

const TRACK_LIGHT_CLASSES: Record<CalendarTrackColor, string> = {
  blue: 'bg-[#00a6eb] text-[#061826]',
  olive: 'bg-[#4f5d2f] text-white',
  red: 'bg-[#dc2626] text-white',
  yellow: 'bg-[#fff200] text-stone-950',
  purple: 'bg-[#b91c8f] text-white',
  green: 'bg-[#16a34a] text-white',
  lavender: 'bg-[#c7d3ec] text-slate-900',
  neutral: 'bg-white text-stone-900',
};

const TRACK_DARK_CLASSES: Record<CalendarTrackColor, string> = {
  blue: 'dark:bg-sky-700/90 dark:text-sky-50',
  olive: 'dark:bg-[#445229] dark:text-lime-50',
  red: 'dark:bg-rose-700/90 dark:text-rose-50',
  yellow: 'dark:bg-amber-400 dark:text-stone-950',
  purple: 'dark:bg-fuchsia-800/90 dark:text-fuchsia-50',
  green: 'dark:bg-emerald-700/90 dark:text-emerald-50',
  lavender: 'dark:bg-indigo-950/90 dark:text-indigo-100',
  neutral: 'dark:bg-slate-900 dark:text-slate-100',
};

const COLOR_OPTIONS: { value: CalendarTrackColor; label: string }[] = [
  { value: 'blue', label: 'নিয়মিত ক্লাস / একাডেমিক (Blue)' },
  { value: 'olive', label: 'পরীক্ষা / মডেল টেস্ট (Olive)' },
  { value: 'red', label: 'সাপ্তাহিক / সরকারি ছুটি (Red)' },
  { value: 'yellow', label: 'দীর্ঘ অবকাশ / ভ্যাকেশন (Yellow)' },
  { value: 'purple', label: 'সহশিক্ষা / ক্রীড়া / অলিম্পিয়াড (Purple)' },
  { value: 'green', label: 'জাতীয় / ধর্মীয় দিবস (Green)' },
  { value: 'lavender', label: 'কাউন্সিল / জিবি / অভিভাবক সভা (Lavender)' },
  { value: 'neutral', label: 'সাধারণ / সাদা (Neutral)' },
];

export const AcademicCalendarView: React.FC<AcademicCalendarViewProps> = ({
  calendar,
  annualPlans,
  lessonPlans = [],
  classes,
  subjects,
  selectedClassId,
  setSelectedClassId,
  teachers = [],
  proxyLogs = [],
  entries = [],
  settings,
  actorUid = '',
  actorName,
  readOnly = false,
  onSaveCalendar,
  onSyncAnnualPlansWithOffDays,
  onApplyYearlyCountsToAnnualPlans,
  onOpenAnnualPlan,
  onUpdateWhatsAppTemplates,
  selectedCalendarYear,
  onSelectCalendarYear,
  undoRedo,
}) => {
  const { isMobileView } = useViewMode();
  const { t } = useLanguage();
  const [activeSubTab, setActiveSubTab] = useState<'calendar' | 'monthly_chart' | 'term_chart'>('calendar');
  const [internalSelectedClassId, setInternalSelectedClassId] = useState<string>(() => classes[0]?.id || '');
  const resolvedSelectedClassId = selectedClassId || internalSelectedClassId || classes[0]?.id || '';
  const handleSelectClassId = setSelectedClassId || setInternalSelectedClassId;
  const [selectedQuarter, setSelectedQuarter] = useState<'all' | 1 | 2 | 3 | 4>(() => {
    const m = new Date().getMonth() + 1;
    if (m <= 3) return 1;
    if (m <= 6) return 2;
    if (m <= 9) return 3;
    return 4;
  });
  const [mobileMonth, setMobileMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [searchQuery, setSearchQuery] = useState('');
  const [showOffOnly, setShowOffOnly] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncingPlans, setIsSyncingPlans] = useState(false);
  const [isApplyingYearlyCounts, setIsApplyingYearlyCounts] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [noticeText, setNoticeText] = useState<string | null>(null);

  // Academic Calendar File Upload (PDF / Word / Excel) State
  const calendarFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [isParsingCalendarFile, setIsParsingCalendarFile] = useState(false);
  const [isApplyingCalendarImport, setIsApplyingCalendarImport] = useState(false);
  const [calendarImportError, setCalendarImportError] = useState<string | null>(null);
  const [pendingCalendarImport, setPendingCalendarImport] = useState<{
    fileName: string;
    source: 'excel' | 'csv' | 'word' | 'pdf' | 'ai';
    items: ParsedCalendarDayEntry[];
    warnings: string[];
    detectedInstitutionTitle?: string;
    applyInstitutionTitle: boolean;
    mergeMode: 'merge' | 'replace';
    applyOffDays: boolean;
    includeWeekendsInReplace: boolean;
    autoSyncLessonPlans: boolean;
    filter: 'all' | 'off' | 'exam' | 'event';
  } | null>(null);

  // Yearly Subject Class Count Panel Controls
  const [showYearlySubjectMatrix, setShowYearlySubjectMatrix] = useState(true);
  const [yearlyClassFilterId, setYearlyClassFilterId] = useState<string>('all');
  const [yearlySubjectSearch, setYearlySubjectSearch] = useState('');

  // Day Event Override Editor Modal State (Admin only)
  const [editingDaySeed, setEditingDaySeed] = useState<AcademicCalendarDaySeed | null>(null);
  const [editPrimaryColor, setEditPrimaryColor] = useState<CalendarTrackColor>('blue');
  const [editPrimaryLabel, setEditPrimaryLabel] = useState('');
  const [editHasSecondary, setEditHasSecondary] = useState(false);
  const [editSecondaryColor, setEditSecondaryColor] = useState<CalendarTrackColor>('olive');
  const [editSecondaryLabel, setEditSecondaryLabel] = useState('');
  const [editDateRed, setEditDateRed] = useState(false);
  const [editIsOffDay, setEditIsOffDay] = useState(false);
  const [whatsAppExamModal, setWhatsAppExamModal] = useState<{
    open: boolean;
    dateKey?: string;
    examTitle?: string;
  }>({ open: false });

  const offDateSet = useMemo(() => new Set(calendar.offDates || []), [calendar.offDates]);
  const activeCalendarYearKey = resolveCalendarYearKey(
    selectedCalendarYear || calendar.academicYear || settings.academicYear
  );
  const activeAcademicYear = activeCalendarYearKey;
  const yearMonths = useMemo(
    () => getCalendarMonthsForYear(activeCalendarYearKey),
    [activeCalendarYearKey]
  );
  const yearDays = useMemo(
    () => getCalendarDaysForYear(activeCalendarYearKey),
    [activeCalendarYearKey]
  );
  const defaultOffDatesForYear = useMemo(
    () => getDefaultOffDatesForYear(activeCalendarYearKey),
    [activeCalendarYearKey]
  );

  const calendarStats = useMemo(
    () =>
      getCalendarActiveClassStats({
        academicYear: activeAcademicYear,
        offDates: calendar.offDates || [],
        calendarOverrides: calendar.customOverrides,
        workingDays: settings.workingDays as DayOfWeek[],
      }),
    [activeAcademicYear, calendar.offDates, calendar.customOverrides, settings.workingDays]
  );

  const effectiveDaysByMonth = useMemo(() => {
    const byMonth = new Map<number, Map<number, AcademicCalendarDaySeed>>();
    for (let m = 1; m <= 12; m++) {
      byMonth.set(m, new Map());
    }
    for (const seed of yearDays) {
      const effective = resolveEffectiveCalendarDay(
        seed,
        calendar.customOverrides?.[seed.dateKey]
      );
      byMonth.get(seed.month)?.set(seed.dayOfMonth, effective);
    }
    return byMonth;
  }, [yearDays, calendar.customOverrides]);

  // Compute how many lesson/annual plan topic dates fall on Off-Days or Non-Active class days
  const planConflictSummary = useMemo(() => {
    let conflictingSlots = 0;
    let conflictingPlans = 0;
    for (const plan of annualPlans) {
      let planHit = false;
      for (const topic of plan.topics || []) {
        if (
          topic.date &&
          !isActiveAcademicClassDate({
            dateKey: topic.date,
            offDateSet,
            calendarOverrides: calendar.customOverrides,
            workingDays: settings.workingDays as DayOfWeek[],
          })
        ) {
          conflictingSlots++;
          planHit = true;
        }
      }
      if (planHit) conflictingPlans++;
    }
    return { conflictingSlots, conflictingPlans };
  }, [annualPlans, offDateSet, calendar.customOverrides, settings.workingDays]);

  // Compute yearly total classes for ALL classes & ALL routine subjects coordinated with Academic Calendar Active Days
  const yearlyClassSubjectMatrix = useMemo(() => {
    const subjectMap = new Map(subjects.map(s => [s.id, s]));
    const planByKey = new Map<string, AnnualSubjectPlan>();
    annualPlans.forEach(p => {
      if (p.academicYear === activeAcademicYear) {
        planByKey.set(`${p.classId}__${p.subjectId}`, p);
      }
    });

    const orderedDays: DayOfWeek[] = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    const rows: {
      rowKey: string;
      cls: SchoolClass;
      subject: Subject;
      yearlyTotal: number;
      weeklyPeriods: number;
      routineDaysSummary: string;
      source: 'routine_calendar' | 'estimated_calendar';
      savedTotal?: number;
      outOfSync: boolean;
    }[] = [];

    for (const cls of classes) {
      const subjectIds: string[] = [];
      const pushSub = (id: string) => {
        if (id && subjectMap.has(id) && !subjectIds.includes(id)) {
          subjectIds.push(id);
        }
      };

      if (isPlayOrNursery(cls)) {
        pushSub('sub-block-play-nur');
      }

      entries.forEach(e => {
        if (e.classId === cls.id) pushSub(e.subjectId);
      });
      cls.subjectRequirements.forEach(req => pushSub(req.subjectId));
      cls.sections.forEach(sec => {
        sec.selectedSubjectIds?.forEach(id => pushSub(id));
        if (sec.subjectConfigs) {
          Object.keys(sec.subjectConfigs).forEach(subId => pushSub(subId));
        }
      });

      for (const subId of subjectIds) {
        const subject = subjectMap.get(subId)!;
        const calc = computeYearlyClassCountForClassSubject({
          cls,
          subjectId: subId,
          entries,
          workingDays: settings.workingDays as DayOfWeek[],
          academicYear: activeAcademicYear,
          offDates: calendar.offDates || [],
          calendarOverrides: calendar.customOverrides,
          calendarStats,
        });

        const routineDaysSummary = calc.hasExplicitRoutineEntries
          ? orderedDays
              .filter(d => (calc.periodsByDay[d] || 0) > 0)
              .map(d => {
                const bn = (BENGALI_DAY_NAMES[d] || d).replace('বার', '');
                const cnt = calc.periodsByDay[d];
                return cnt > 1 ? `${bn}(${cnt})` : bn;
              })
              .join(', ')
          : 'রুটিন এন্ট্রি নেই';

        const savedPlan = planByKey.get(`${cls.id}__${subId}`);
        const savedTotal = savedPlan?.totalClassesPlanned;
        const outOfSync =
          savedTotal !== undefined && calc.yearlyTotal > 0 && savedTotal !== calc.yearlyTotal;

        rows.push({
          rowKey: `${cls.id}__${subId}`,
          cls,
          subject,
          yearlyTotal: calc.yearlyTotal,
          weeklyPeriods: calc.weeklyPeriods,
          routineDaysSummary,
          source: calc.source,
          savedTotal,
          outOfSync,
        });
      }
    }

    const q = yearlySubjectSearch.trim().toLowerCase();
    const filteredRows = rows.filter(r => {
      if (yearlyClassFilterId !== 'all' && r.cls.id !== yearlyClassFilterId) return false;
      if (!q) return true;
      return (
        r.cls.name.toLowerCase().includes(q) ||
        r.subject.name.toLowerCase().includes(q) ||
        (r.subject.code || '').toLowerCase().includes(q)
      );
    });

    const totalYearlyClassesAcrossFiltered = filteredRows.reduce((acc, r) => acc + r.yearlyTotal, 0);
    const outOfSyncCount = rows.filter(r => r.outOfSync).length;

    return {
      allRowsCount: rows.length,
      filteredRows,
      totalYearlyClassesAcrossFiltered,
      outOfSyncCount,
    };
  }, [
    classes,
    subjects,
    entries,
    annualPlans,
    activeAcademicYear,
    settings.workingDays,
    calendar.offDates,
    calendar.customOverrides,
    calendarStats,
    yearlyClassFilterId,
    yearlySubjectSearch,
  ]);

  const examDatesSet = useMemo(() => {
    const set = new Set<string>();
    for (const seed of yearDays) {
      const eff = resolveEffectiveCalendarDay(seed, calendar.customOverrides?.[seed.dateKey]);
      if (eff.primary.color === 'olive' && !eff.secondary) {
        set.add(eff.dateKey);
      }
    }
    return set;
  }, [yearDays, calendar.customOverrides]);

  const allExamDaysCurrentlyOff = useMemo(() => {
    if (examDatesSet.size === 0) return false;
    for (const d of examDatesSet) {
      if (!offDateSet.has(d)) return false;
    }
    return true;
  }, [examDatesSet, offDateSet]);

  const commitCalendar = async (
    nextOffDates: string[],
    nextOverrides: Record<string, AcademicCalendarDayOverride>,
    summary: string,
    toast?: string
  ) => {
    if (readOnly) return;
    const cleanOff = Array.from(new Set(nextOffDates)).sort();
    const nextDoc: AcademicCalendarDoc = {
      ...calendar,
      id: activeAcademicYear,
      academicYear: activeAcademicYear,
      institutionTitle: calendar.institutionTitle || 'Icon Dreams School & College, Rangpur',
      offDates: cleanOff,
      customOverrides: nextOverrides,
      updatedAt: new Date().toISOString(),
      updatedByUid: actorUid || 'admin',
      updatedByName: actorName || 'Admin',
    };
    setIsSaving(true);
    try {
      await onSaveCalendar(nextDoc, summary);
      if (toast) setNoticeText(toast);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleOffDay = async (dateKey: string) => {
    if (readOnly) return;
    const next = new Set(offDateSet);
    const willBeOff = !next.has(dateKey);
    if (willBeOff) {
      next.add(dateKey);
    } else {
      next.delete(dateKey);
    }
    await commitCalendar(
      Array.from(next),
      calendar.customOverrides || {},
      `অফ-ডে পরিবর্তন: ${dateKey} → ${willBeOff ? 'Off Day (ছুটি)' : 'Active Class Day'}`,
      `${dateKey} ${willBeOff ? 'অফ-ডে হিসেবে সিলেক্ট' : 'সক্রিয় পাঠদিবস হিসেবে নির্ধারিত'} হয়েছে।`
    );
  };

  const handleBulkRestoreDefaults = async () => {
    await commitCalendar(
      [...defaultOffDatesForYear],
      calendar.customOverrides || {},
      `একাডেমিক ক্যালেন্ডার ${activeAcademicYear} অনুযায়ী সব সরকারি/সাপ্তাহিক/অবকাশ ছুটি রিস্টোর`,
      `ক্যালেন্ডার (${activeAcademicYear}) অনুযায়ী ${defaultOffDatesForYear.length}টি অফ-ডে রিস্টোর হয়েছে।`
    );
  };

  const handleBulkSelectWeekends = async () => {
    const next = new Set(offDateSet);
    yearDays.forEach(d => {
      if (d.weekdayShort === 'Fri' || d.weekdayShort === 'Sat') {
        next.add(d.dateKey);
      }
    });
    await commitCalendar(
      Array.from(next),
      calendar.customOverrides || {},
      `সকল শুক্রবার ও শনিবার অফ-ডে হিসেবে সিলেক্ট (${activeAcademicYear})`,
      'সকল শুক্রবার ও শনিবার অফ-ডে তালিকায় যুক্ত হয়েছে।'
    );
  };

  const handleToggleExamDaysAsOff = async () => {
    const next = new Set(offDateSet);
    if (allExamDaysCurrentlyOff) {
      examDatesSet.forEach(d => {
        const seed = yearDays.find(x => x.dateKey === d);
        if (seed && !seed.defaultOffDay) {
          next.delete(d);
        }
      });
    } else {
      examDatesSet.forEach(d => next.add(d));
    }
    await commitCalendar(
      Array.from(next),
      calendar.customOverrides || {},
      allExamDaysCurrentlyOff
        ? 'পরীক্ষার দিনগুলো অফ-ডে থেকে বাদ দেওয়া হয়েছে'
        : 'পরীক্ষার দিনগুলো অফ-ডে হিসেবে সিলেক্ট করা হয়েছে',
      allExamDaysCurrentlyOff
        ? 'পরীক্ষার দিনগুলো অফ-ডে তালিকা থেকে সরানো হয়েছে।'
        : 'সব পরীক্ষার দিন (Olive) অফ-ডে হিসেবে সিলেক্ট করা হয়েছে।'
    );
  };

  const handleBulkKeepOnlyFriSat = async () => {
    const friSatOnly = yearDays.filter(
      d => d.weekdayShort === 'Fri' || d.weekdayShort === 'Sat'
    ).map(d => d.dateKey);
    await commitCalendar(
      friSatOnly,
      calendar.customOverrides || {},
      `শুধুমাত্র শুক্র ও শনিবার রেখে অতিরিক্ত অফ-ডে রিসেট (${activeAcademicYear})`,
      'শুধুমাত্র শুক্র ও শনিবার অফ-ডে হিসেবে রাখা হয়েছে।'
    );
  };

  const handleSyncLessonPlans = async () => {
    if (!onSyncAnnualPlansWithOffDays || readOnly) return;
    setIsSyncingPlans(true);
    try {
      const updatedPlans = await onSyncAnnualPlansWithOffDays(Array.from(offDateSet));
      if (updatedPlans > 0) {
        setNoticeText(
          `${updatedPlans}টি বিষয়ের লেসন প্ল্যানের বার্ষিক ক্লাস সংখ্যা ও তারিখ ক্যালেন্ডারের সক্রিয় পাঠদিবস অনুযায়ী সিঙ্ক হয়েছে!`
        );
      } else {
        setNoticeText('সকল লেসন প্ল্যান ইতোমধ্যেই একাডেমিক ক্যালেন্ডারের সক্রিয় পাঠদিবসের সাথে সিঙ্ক করা আছে।');
      }
    } finally {
      setIsSyncingPlans(false);
    }
  };

  const handleApplyYearlyCounts = async () => {
    if (!onApplyYearlyCountsToAnnualPlans || readOnly) return;
    setIsApplyingYearlyCounts(true);
    try {
      const updatedCount = await onApplyYearlyCountsToAnnualPlans();
      if (updatedCount > 0) {
        setNoticeText(
          `${updatedCount}টি বিষয়ের বার্ষিক মোট ক্লাস সংখ্যা ও তারিখ ক্যালেন্ডার ও রুটিন অনুযায়ী সংরক্ষিত হয়েছে।`
        );
      } else {
        setNoticeText('সকল বিষয়ের বার্ষিক মোট ক্লাস সংখ্যা ইতোমধ্যেই হালনাগাদ রয়েছে।');
      }
    } finally {
      setIsApplyingYearlyCounts(false);
    }
  };

  const handleDownloadCalendarPdf = async (quarters: (1 | 2 | 3 | 4)[]) => {
    setIsExportingPdf(true);
    try {
      await exportAcademicCalendarPdf({
        calendar,
        quarters,
        institutionTitle: calendar.institutionTitle || settings.schoolName || 'Icon Dreams School & College, Rangpur',
        academicYear: activeAcademicYear,
        schoolEiin: settings.schoolEiin,
        schoolCode: settings.schoolCode,
        principalName: settings.principalName,
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleCalendarFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || readOnly) return;

    setCalendarImportError(null);
    setNoticeText(null);
    setIsParsingCalendarFile(true);

    try {
      const idToken = await getFreshIdToken();
      const result = await parseAcademicCalendarFile(file, {
        academicYear: activeAcademicYear,
        idToken,
      });

      if (result.items.length === 0) {
        setCalendarImportError(
          result.warnings[0] ||
            t(
              'No valid calendar dates found in this file. Try PDF, Word (.docx), or Excel (.xlsx/.csv) with Date & Event columns.',
              'এই ফাইল থেকে কোনো বৈধ তারিখ বা ইভেন্ট পাওয়া যায়নি। Date এবং Event কলামসহ PDF, Word (.docx) বা Excel (.xlsx/.csv) আপলোড করুন।'
            )
        );
        return;
      }

      setPendingCalendarImport({
        fileName: file.name,
        source: result.source,
        items: result.items,
        warnings: result.warnings,
        detectedInstitutionTitle: result.detectedInstitutionTitle,
        applyInstitutionTitle: Boolean(result.detectedInstitutionTitle),
        mergeMode: 'merge',
        applyOffDays: true,
        includeWeekendsInReplace: true,
        autoSyncLessonPlans: true,
        filter: 'all',
      });
    } catch (err: any) {
      setCalendarImportError(
        err?.message ||
          t(
            'Failed to read the uploaded calendar file.',
            'আপলোড করা ক্যালেন্ডার ফাইলটি পড়তে সমস্যা হয়েছে।'
          )
      );
    } finally {
      setIsParsingCalendarFile(false);
    }
  };

  const handleUpdatePendingCalendarRow = (
    dateKey: string,
    patch: Partial<ParsedCalendarDayEntry>
  ) => {
    setPendingCalendarImport(prev => {
      if (!prev) return null;
      return {
        ...prev,
        items: prev.items.map(item =>
          item.date === dateKey ? { ...item, ...patch } : item
        ),
      };
    });
  };

  const handleRemovePendingCalendarRow = (dateKey: string) => {
    setPendingCalendarImport(prev => {
      if (!prev) return null;
      return {
        ...prev,
        items: prev.items.filter(item => item.date !== dateKey),
      };
    });
  };

  const handleConfirmApplyCalendarImport = async () => {
    if (!pendingCalendarImport || readOnly) return;
    if (pendingCalendarImport.items.length === 0) return;

    setIsApplyingCalendarImport(true);
    setCalendarImportError(null);
    try {
      const { nextOffDates, nextOverrides } = applyParsedCalendarEntries({
        existingOffDates: calendar.offDates || [],
        existingOverrides: calendar.customOverrides || {},
        parsedItems: pendingCalendarImport.items,
        mode: pendingCalendarImport.mergeMode,
        applyOffDays: pendingCalendarImport.applyOffDays,
        includeWeekendsInReplace: pendingCalendarImport.includeWeekendsInReplace,
        academicYear: activeAcademicYear,
      });

      const nextDoc: AcademicCalendarDoc = {
        ...calendar,
        id: activeAcademicYear,
        academicYear: activeAcademicYear,
        institutionTitle:
          pendingCalendarImport.applyInstitutionTitle && pendingCalendarImport.detectedInstitutionTitle
            ? pendingCalendarImport.detectedInstitutionTitle.slice(0, 160)
            : calendar.institutionTitle || 'Icon Dreams School & College, Rangpur',
        offDates: nextOffDates,
        customOverrides: nextOverrides,
        updatedAt: new Date().toISOString(),
        updatedByUid: actorUid || 'admin',
        updatedByName: actorName || 'Admin',
      };

      const importedCount = pendingCalendarImport.items.length;
      const importedFileName = pendingCalendarImport.fileName;
      const shouldSyncPlans = pendingCalendarImport.autoSyncLessonPlans;

      await onSaveCalendar(
        nextDoc,
        `একাডেমিক ক্যালেন্ডার ফাইল ইমপোর্ট (${importedFileName}): ${importedCount}টি তারিখ আপডেট`
      );

      let syncedPlansCount = 0;
      if (shouldSyncPlans) {
        if (onApplyYearlyCountsToAnnualPlans) {
          syncedPlansCount = await onApplyYearlyCountsToAnnualPlans(nextDoc, true);
        } else if (onSyncAnnualPlansWithOffDays) {
          syncedPlansCount = await onSyncAnnualPlansWithOffDays(nextOffDates, nextOverrides);
        }
      }

      setPendingCalendarImport(null);
      setNoticeText(
        shouldSyncPlans && syncedPlansCount > 0
          ? t(
              `Imported ${importedCount} calendar dates from "${importedFileName}" and auto-synced ${syncedPlansCount} Lesson Plans & Class Charts across the app.`,
              `"${importedFileName}" থেকে ${importedCount}টি তারিখ সফলভাবে ইমপোর্ট হয়েছে এবং ${syncedPlansCount}টি লেসন প্ল্যান ও সব ক্লাস চার্ট স্বয়ংক্রিয়ভাবে আপডেট হয়েছে।`
            )
          : t(
              `Imported ${importedCount} calendar dates from "${importedFileName}". Calendar, Monthly/Annual Chart, Term Chart, and KPIs are now updated.`,
              `"${importedFileName}" থেকে ${importedCount}টি তারিখ সফলভাবে ইমপোর্ট হয়েছে। ক্যালেন্ডার, মাসিক/বার্ষিক চার্ট, টার্ম চার্ট ও সব হিসাব স্বয়ংক্রিয়ভাবে আপডেট হয়েছে।`
            )
      );
    } catch (err: any) {
      setCalendarImportError(
        err?.message ||
          t(
            'Could not save the imported calendar.',
            'ইমপোর্ট করা ক্যালেন্ডার সংরক্ষণ করতে সমস্যা হয়েছে।'
          )
      );
    } finally {
      setIsApplyingCalendarImport(false);
    }
  };

  const openDayEditor = (effective: AcademicCalendarDaySeed) => {
    if (readOnly) return;
    setEditingDaySeed(effective);
    setEditPrimaryColor(effective.primary.color);
    setEditPrimaryLabel(effective.primary.label || '');
    setEditHasSecondary(Boolean(effective.secondary));
    setEditSecondaryColor(effective.secondary?.color || 'olive');
    setEditSecondaryLabel(effective.secondary?.label || '');
    setEditDateRed(effective.dateCellRed);
    setEditIsOffDay(offDateSet.has(effective.dateKey));
  };

  const handleSaveDayEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDaySeed || readOnly) return;
    const dateKey = editingDaySeed.dateKey;
    const overrideEntry: AcademicCalendarDayOverride = {
      color: editPrimaryColor,
      label: editPrimaryLabel.trim(),
      ...(editHasSecondary
        ? {
            secondaryColor: editSecondaryColor,
            secondaryLabel: editSecondaryLabel.trim(),
          }
        : {}),
      dateCellRed: editDateRed,
    };
    const nextOverrides: Record<string, AcademicCalendarDayOverride> = {
      ...(calendar.customOverrides || {}),
      [dateKey]: overrideEntry,
    };
    const nextOff = new Set(offDateSet);
    if (editIsOffDay) nextOff.add(dateKey);
    else nextOff.delete(dateKey);

    setEditingDaySeed(null);
    await commitCalendar(
      Array.from(nextOff),
      nextOverrides,
      `ক্যালেন্ডার ইভেন্ট আপডেট: ${dateKey}`,
      `${dateKey} তারিখের ক্যালেন্ডার তথ্য সংরক্ষিত হয়েছে।`
    );
  };

  const handleResetDayToDefault = async () => {
    if (!editingDaySeed || readOnly) return;
    const dateKey = editingDaySeed.dateKey;
    const nextOverrides = { ...(calendar.customOverrides || {}) };
    delete nextOverrides[dateKey];
    const baseSeed = yearDays.find(d => d.dateKey === dateKey);
    const nextOff = new Set(offDateSet);
    if (baseSeed?.defaultOffDay) nextOff.add(dateKey);
    else nextOff.delete(dateKey);

    setEditingDaySeed(null);
    await commitCalendar(
      Array.from(nextOff),
      nextOverrides,
      `ডিফল্ট ক্যালেন্ডারে রিসেট: ${dateKey}`,
      `${dateKey} তারিখের তথ্য ${activeAcademicYear} মূল ক্যালেন্ডার অনুযায়ী রিসেট হয়েছে।`
    );
  };

  const quartersToRender: (1 | 2 | 3 | 4)[] =
    selectedQuarter === 'all' ? [1, 2, 3, 4] : [selectedQuarter];

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesFilter = (day: AcademicCalendarDaySeed | undefined): boolean => {
    if (!day) return false;
    const isOff = offDateSet.has(day.dateKey);
    if (showOffOnly && !isOff) return false;
    if (!normalizedQuery) return true;
    const hay = [
      day.dateKey,
      String(day.dayOfMonth),
      day.weekdayShort,
      day.primary.label || '',
      day.secondary?.label || '',
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(normalizedQuery);
  };

  const renderTrackContent = (day: AcademicCalendarDaySeed, isOff: boolean) => {
    const primaryCls = `${TRACK_LIGHT_CLASSES[day.primary.color]} ${TRACK_DARK_CLASSES[day.primary.color]}`;
    const showManualOffBadge =
      isOff &&
      day.primary.color !== 'red' &&
      day.primary.color !== 'yellow' &&
      day.primary.color !== 'green';

    if (day.secondary) {
      const secCls = `${TRACK_LIGHT_CLASSES[day.secondary.color]} ${TRACK_DARK_CLASSES[day.secondary.color]}`;
      return (
        <div className="grid grid-cols-2 h-full min-h-[26px] divide-x divide-stone-900/35 dark:divide-slate-950/60">
          <div
            className={`px-1 py-0.5 flex items-center justify-center text-center leading-[1.15] text-[10px] font-medium ${primaryCls} ${
              showManualOffBadge ? 'opacity-75' : ''
            }`}
          >
            <span className="line-clamp-2 break-words">{day.primary.label || ''}</span>
          </div>
          <div
            className={`px-1 py-0.5 flex items-center justify-center text-center leading-[1.15] text-[10px] font-medium ${secCls} ${
              showManualOffBadge ? 'opacity-75' : ''
            }`}
          >
            <span className="line-clamp-2 break-words">{day.secondary.label || ''}</span>
          </div>
        </div>
      );
    }

    return (
      <div
        className={`relative px-1.5 py-0.5 h-full min-h-[26px] flex items-center justify-center text-center leading-[1.15] text-[10px] font-medium ${primaryCls} ${
          showManualOffBadge ? 'ring-1 ring-inset ring-rose-600/70' : ''
        }`}
      >
        <span className="line-clamp-2 break-words">{day.primary.label || ''}</span>
        {showManualOffBadge && (
          <span className="ml-1 shrink-0 px-1 py-0.2 rounded bg-rose-700 text-white text-[8px] font-mono font-bold uppercase tracking-tight">
            OFF
          </span>
        )}
      </div>
    );
  };

  const totalDays = calendarStats.totalCalendarDays;
  const totalOffDays = calendarStats.totalOffDays;
  const totalActiveDays = calendarStats.totalActiveClassDays;

  const selectedMobileMonthMeta =
    yearMonths.find(m => m.month === mobileMonth) ||
    yearMonths[0];

  return (
    <div className="space-y-4">
      {/* Sub-module Switcher inside Academic Calendar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div className="bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-2xl border border-stone-200/85 dark:border-emerald-500/15 p-1.5 inline-flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveSubTab('calendar')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeSubTab === 'calendar'
                ? 'bg-[#145343] dark:bg-emerald-600 text-white'
                : 'text-stone-600 dark:text-slate-300 hover:bg-[#f7f5f0] dark:hover:bg-slate-800/70'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 shrink-0" />
            <span>{t('Academic Calendar', 'একাডেমিক ক্যালেন্ডার')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('monthly_chart')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeSubTab === 'monthly_chart'
                ? 'bg-[#145343] dark:bg-emerald-600 text-white'
                : 'text-stone-600 dark:text-slate-300 hover:bg-[#f7f5f0] dark:hover:bg-slate-800/70'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5 shrink-0" />
            <span>{t('Annual & Monthly Class Chart', 'মাসিক ও বার্ষিক ক্লাস চার্ট (Annual)')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('term_chart')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeSubTab === 'term_chart'
                ? 'bg-[#145343] dark:bg-emerald-600 text-white'
                : 'text-stone-600 dark:text-slate-300 hover:bg-[#f7f5f0] dark:hover:bg-slate-800/70'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 shrink-0" />
            <span>{t('Exam / Term Class Chart', 'পরীক্ষা / টার্ম ভিত্তিক ক্লাস চার্ট (Term Chart)')}</span>
          </button>
        </div>

        {onSelectCalendarYear && activeSubTab !== 'calendar' && (
          <div className="bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-2xl border border-stone-200/85 dark:border-emerald-500/15 p-1.5 inline-flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-stone-500 dark:text-slate-400 px-2 whitespace-nowrap">
              {t('Calendar Session:', 'ক্যালেন্ডার সেশন:')}
            </span>
            {SUPPORTED_CALENDAR_YEARS.map(yearOpt => (
              <button
                key={yearOpt}
                type="button"
                onClick={() => onSelectCalendarYear(yearOpt)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  activeCalendarYearKey === yearOpt
                    ? 'bg-[#145343] dark:bg-emerald-600 text-white'
                    : 'text-stone-600 dark:text-slate-300 hover:bg-[#f7f5f0] dark:hover:bg-slate-800/70'
                }`}
              >
                {yearOpt} Calendar
              </button>
            ))}
          </div>
        )}
      </div>

      {activeSubTab === 'monthly_chart' ? (
        <MonthlyClassChartView
          classes={classes}
          subjects={subjects}
          entries={entries}
          settings={{ ...settings, academicYear: activeAcademicYear }}
          selectedClassId={resolvedSelectedClassId}
          setSelectedClassId={handleSelectClassId}
          annualPlans={annualPlans}
          lessonPlans={lessonPlans}
          offDates={calendar.offDates}
          calendarOverrides={calendar.customOverrides}
          onOpenAcademicCalendar={() => setActiveSubTab('calendar')}
          selectedCalendarYear={activeCalendarYearKey}
          onSelectCalendarYear={onSelectCalendarYear}
        />
      ) : activeSubTab === 'term_chart' ? (
        <TermClassChartView
          classes={classes}
          subjects={subjects}
          entries={entries}
          settings={{ ...settings, academicYear: activeAcademicYear }}
          selectedClassId={resolvedSelectedClassId}
          setSelectedClassId={handleSelectClassId}
          annualPlans={annualPlans}
          offDates={calendar.offDates}
          calendarOverrides={calendar.customOverrides}
          onOpenAcademicCalendar={() => setActiveSubTab('calendar')}
          selectedCalendarYear={activeCalendarYearKey}
          onSelectCalendarYear={onSelectCalendarYear}
        />
      ) : (
        <>
      {/* Header Card — Institutional Banner, Action Toolbar & KPI Strip */}
      <div className="bg-white/88 dark:bg-[#0c1420]/88 backdrop-blur-md rounded-2xl border border-stone-200/90 dark:border-emerald-500/20 p-4 sm:p-5 space-y-4 shadow-[0_8px_28px_-18px_rgba(15,23,42,0.12)] dark:shadow-[0_14px_36px_-18px_rgba(0,0,0,0.65)] min-w-0">
        {/* Top Row: School Identity + Year Slot Selector */}
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3.5 min-w-0">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-11 h-11 rounded-xl bg-[#eef5f2] dark:bg-emerald-950/65 border border-[#bfd5cc] dark:border-emerald-600/40 flex items-center justify-center shrink-0 mt-0.5">
              <Calendar className="w-5 h-5 text-[#145343] dark:text-emerald-400" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <h1 className="text-lg sm:text-xl lg:text-[22px] font-extrabold text-stone-900 dark:text-white tracking-tight leading-snug break-words">
                {calendar.institutionTitle || 'Icon Dreams School & College, Rangpur'}
              </h1>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-[#145343] dark:text-emerald-400">
                <span>Academic Calendar {activeAcademicYear}</span>
                <span aria-hidden="true" className="text-stone-300 dark:text-slate-600">·</span>
                <span className="text-stone-600 dark:text-slate-300 font-medium tabular-nums">
                  {t(`${totalActiveDays} active days`, `${totalActiveDays}টি সক্রিয় পাঠদিবস`)}
                </span>
                <span aria-hidden="true" className="text-stone-300 dark:text-slate-600">·</span>
                <span className="text-rose-600 dark:text-rose-400 font-medium tabular-nums">
                  {t(`${totalOffDays} off days`, `${totalOffDays}টি ছুটি`)}
                </span>
              </div>
              <p className="text-xs text-stone-500 dark:text-slate-400 leading-relaxed max-w-4xl pt-0.5">
                ক্যালেন্ডারের <strong className="text-[#0077b6] dark:text-sky-400">নিয়মিত ও একাডেমিক কার্যক্রম (Blue)</strong> দিন অনুযায়ী সক্রিয় পাঠদিবস হিসাব হয় এবং <strong className="text-rose-700 dark:text-rose-400">SELECT</strong> ঘরে টিক দেওয়া ছুটি বাদ দিয়ে রুটিনের সাথে সমন্বয় করে সকল বিষয়ের বার্ষিক মোট ক্লাস সংখ্যা নির্ধারিত হয়।
              </p>
            </div>
          </div>

          {onSelectCalendarYear && (
            <div className="no-print shrink-0 flex flex-col items-start md:items-end gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                {t('Academic Session', 'ক্যালেন্ডার সেশন')}
              </span>
              <div className="inline-flex items-center gap-1 bg-[#f7f5f0] dark:bg-[#08101a] p-1 rounded-xl border border-stone-200 dark:border-slate-700/80">
                {SUPPORTED_CALENDAR_YEARS.map(yearOpt => {
                  const isSelected = activeCalendarYearKey === yearOpt;
                  return (
                    <button
                      key={yearOpt}
                      type="button"
                      onClick={() => onSelectCalendarYear(yearOpt)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                        isSelected
                          ? 'bg-[#145343] dark:bg-emerald-600 text-white shadow-xs'
                          : 'text-stone-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                      }`}
                    >
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      <span>{yearOpt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Action Toolbar — Full-width, cleanly grouped, wraps gracefully without overflow */}
        <div className="no-print pt-3 border-t border-stone-200/80 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2.5 min-w-0">
          {/* Left Group: History & File Import */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {!readOnly && undoRedo && (
              <UndoRedoControls
                canUndo={undoRedo.canUndo}
                canRedo={undoRedo.canRedo}
                undoCount={undoRedo.undoCount}
                redoCount={undoRedo.redoCount}
                undoTitle={undoRedo.undoLabel}
                redoTitle={undoRedo.redoLabel}
                isBusy={undoRedo.isBusy || isSaving}
                onUndo={undoRedo.onUndo}
                onRedo={undoRedo.onRedo}
              />
            )}
            {!readOnly && (
              <>
                <input
                  ref={calendarFileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                  onChange={e => void handleCalendarFileSelected(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isParsingCalendarFile || isSaving}
                  onClick={() => calendarFileInputRef.current?.click()}
                  title={t(
                    'Upload PDF, Word (.docx/.doc), or Excel (.xlsx/.csv) Academic Calendar to auto-update everywhere',
                    'PDF, Word (.docx/.doc) বা Excel (.xlsx/.csv) একাডেমিক ক্যালেন্ডার আপলোড করে সব জায়গায় স্বয়ংক্রিয়ভাবে আপডেট করুন'
                  )}
                  className="h-9 px-3 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 dark:bg-amber-600 dark:hover:bg-amber-500 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60 cursor-pointer shadow-xs transition-colors"
                >
                  {isParsingCalendarFile ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    {isParsingCalendarFile
                      ? t('Reading File...', 'ফাইল পড়া হচ্ছে...')
                      : t('Upload File (PDF/Word/Excel)', 'ফাইল আপলোড (PDF/Word/Excel)')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void downloadAcademicCalendarTemplateExcel(activeAcademicYear)}
                  title={t('Download sample Excel template', 'নমুনা Excel টেমপ্লেট ডাউনলোড করুন')}
                  className="h-9 px-3 text-xs font-semibold text-stone-700 dark:text-slate-200 bg-[#f7f5f0] dark:bg-slate-800 hover:bg-stone-200/70 dark:hover:bg-slate-700 border border-stone-200 dark:border-slate-700 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span>{t('Template', 'টেমপ্লেট')}</span>
                </button>
              </>
            )}
          </div>

          {/* Right Group: Navigation, PDF Exports, WhatsApp Notice & Print */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {onOpenAnnualPlan && (
              <button
                type="button"
                onClick={onOpenAnnualPlan}
                className="h-9 px-3 text-xs font-bold text-[#145343] dark:text-emerald-300 bg-[#eef5f2] dark:bg-emerald-950/60 hover:bg-[#dfece6] dark:hover:bg-emerald-900/60 border border-[#bfd5cc] dark:border-emerald-800 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Annual Lesson Plan</span>
              </button>
            )}
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={() => void handleDownloadCalendarPdf([1, 2, 3, 4])}
              className="h-9 px-3 text-xs font-bold text-white bg-indigo-700 hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60 cursor-pointer transition-colors"
            >
              {isExportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Download className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{selectedQuarter === 'all' ? 'PDF ডাউনলোড (A4)' : 'পূর্ণ বছর PDF (A4)'}</span>
            </button>
            {selectedQuarter !== 'all' && (
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={() => void handleDownloadCalendarPdf([selectedQuarter])}
                className="h-9 px-3 text-xs font-bold text-indigo-800 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 border border-indigo-200 dark:border-indigo-800 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60 cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Q{selectedQuarter} PDF (A4)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setWhatsAppExamModal({ open: true })}
              className="h-9 px-3 text-xs font-bold text-white bg-[#16a34a] hover:bg-[#15803d] rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Exam Notice</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-3 text-xs font-bold text-white bg-[#145343] hover:bg-[#0f3f33] dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>প্রিন্ট করুন</span>
            </button>
          </div>
        </div>

        {/* 4-Column Tabular KPI Strip */}
        <div className={`grid gap-3 min-w-0 ${isMobileView ? 'grid-cols-2' : 'grid-cols-2 lg:grid-cols-4'}`}>
          <div className="min-w-0 rounded-xl bg-[#f7f5f0] dark:bg-[#08101a] border border-stone-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-1">
            <div className="text-[11px] font-semibold text-stone-500 dark:text-slate-400">
              মোট ক্যালেন্ডার দিন ({activeAcademicYear})
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-stone-900 dark:text-white leading-tight">
              {totalDays} দিন
            </div>
            <div className="text-[10.5px] font-mono tabular-nums text-stone-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="whitespace-nowrap">পরীক্ষা: {calendarStats.totalExamOnlyDays}</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">বিশেষ/অনুষ্ঠান: {calendarStats.totalEventOnlyDays} দিন</span>
            </div>
          </div>

          <div className="min-w-0 rounded-xl bg-rose-50/80 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900/60 p-3.5 flex flex-col justify-between gap-1">
            <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
              সিলেক্টেড অফ-ডে (Off Days)
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-300 leading-tight">
                {totalOffDays} দিন
              </span>
              <span className="text-[10.5px] font-semibold text-rose-600/85 dark:text-rose-400 whitespace-nowrap">
                লেসন প্ল্যানে বাদ
              </span>
            </div>
            <div className="text-[10.5px] text-rose-600/75 dark:text-rose-400/80">
              মোট দিনের {totalDays > 0 ? Math.round((totalOffDays / totalDays) * 100) : 0}% ছুটি
            </div>
          </div>

          <div className="min-w-0 rounded-xl bg-[#eef5f2] dark:bg-emerald-950/30 border border-[#bfd5cc] dark:border-emerald-800/60 p-3.5 flex flex-col justify-between gap-1">
            <div className="text-[11px] font-semibold text-[#145343] dark:text-emerald-300">
              সক্রিয় পাঠদিবস (নিয়মিত ও একাডেমিক)
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#145343] dark:text-emerald-300 leading-tight">
                {totalActiveDays} দিন
              </span>
              <span className="text-[10.5px] font-semibold text-sky-700 dark:text-sky-300 whitespace-nowrap">
                Blue ট্র্যাক
              </span>
            </div>
            <div className="text-[10.5px] font-mono tabular-nums text-stone-600 dark:text-slate-300 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-tight">
              <span className="whitespace-nowrap">রবি {calendarStats.weekdayCounts.Sunday}</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">সোম {calendarStats.weekdayCounts.Monday}</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">মঙ্গল {calendarStats.weekdayCounts.Tuesday}</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">বুধ {calendarStats.weekdayCounts.Wednesday}</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">বৃহঃ {calendarStats.weekdayCounts.Thursday}</span>
            </div>
          </div>

          <div
            className={`min-w-0 rounded-xl border p-3.5 flex flex-col justify-between gap-1 ${
              planConflictSummary.conflictingSlots > 0
                ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800'
                : 'bg-[#f7f5f0] dark:bg-[#08101a] border-stone-200/80 dark:border-slate-800'
            }`}
          >
            <div className="text-[11px] font-semibold text-stone-600 dark:text-slate-300">
              লেসন প্ল্যান তারিখ সিঙ্ক স্ট্যাটাস
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {planConflictSummary.conflictingSlots > 0 ? (
                <>
                  <span className="text-sm font-bold font-mono tabular-nums text-amber-800 dark:text-amber-300">
                    {planConflictSummary.conflictingSlots}টি ক্লাস ছুটির দিনে পড়েছে
                  </span>
                  {!readOnly && onSyncAnnualPlansWithOffDays && (
                    <button
                      type="button"
                      disabled={isSyncingPlans}
                      onClick={() => void handleSyncLessonPlans()}
                      className="px-2.5 py-1 text-[11px] font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {isSyncingPlans ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3 h-3" />
                      )}
                      <span>সিঙ্ক</span>
                    </button>
                  )}
                </>
              ) : (
                <span className="text-base font-bold text-[#145343] dark:text-emerald-400">
                  সব তারিখ অফ-ডে মুক্ত
                </span>
              )}
            </div>
            <div className="text-[10.5px] text-stone-500 dark:text-slate-400">
              {planConflictSummary.conflictingSlots > 0
                ? 'সিঙ্ক করলে স্বয়ংক্রিয়ভাবে পরবর্তী ক্লাস দিনে সরে যাবে'
                : 'রুটিন ও ক্যালেন্ডার সম্পূর্ণ সমন্বিত'}
            </div>
          </div>
        </div>

        {/* Calendar Import Error Banner */}
        {calendarImportError && !pendingCalendarImport && (
          <div className="no-print px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2 font-semibold">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{calendarImportError}</span>
            </div>
            <button
              type="button"
              onClick={() => setCalendarImportError(null)}
              className="p-1 rounded hover:bg-black/10"
              aria-label="Close error"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Notice Alert */}
        {noticeText && (
          <div className="no-print px-3.5 py-2 rounded-xl bg-[#eef5f2] dark:bg-emerald-950/50 border border-[#bfd5cc] dark:border-emerald-800 text-xs text-[#145343] dark:text-emerald-200 flex items-center justify-between gap-2 font-semibold">
            <span>{noticeText}</span>
            <button
              type="button"
              onClick={() => setNoticeText(null)}
              className="p-1 rounded hover:bg-black/10"
              aria-label="Close notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Conflict CTA Banner if existing lesson plan dates overlap newly selected Off Days */}
        {!readOnly && planConflictSummary.conflictingSlots > 0 && onSyncAnnualPlansWithOffDays && (
          <div className="no-print p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start sm:items-center gap-2 text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                সিলেক্ট করা অফ-ডেগুলোর সাথে বর্তমানে <strong>{planConflictSummary.conflictingPlans}টি বিষয়ের {planConflictSummary.conflictingSlots}টি ক্লাসের তারিখ</strong> মিলে গেছে। এক ক্লিকেই ঐ তারিখগুলো বাদ দিয়ে পরবর্তী সক্রিয় ক্লাস দিনে তারিখ বসাতে পারেন।
              </span>
            </div>
            <button
              type="button"
              disabled={isSyncingPlans}
              onClick={() => void handleSyncLessonPlans()}
              className="px-3.5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
            >
              {isSyncingPlans ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>সব লেসন প্ল্যান অফ-ডে অনুযায়ী সিঙ্ক করুন</span>
            </button>
          </div>
        )}
      </div>

      {/* Controls Bar: Quarter Switcher + Search + Bulk Off-Day Actions */}
      <div className="no-print bg-white/88 dark:bg-[#0c1420]/88 backdrop-blur-md rounded-2xl border border-stone-200/90 dark:border-emerald-500/20 p-3.5 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Quarter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 1, label: 'Jan – Mar (Q1)' },
                { id: 2, label: 'Apr – Jun (Q2)' },
                { id: 3, label: 'Jul – Sep (Q3)' },
                { id: 4, label: 'Oct – Dec (Q4)' },
                { id: 'all', label: 'সম্পূর্ণ বছর (১২ মাস)' },
              ] as const
            ).map(q => (
              <button
                key={String(q.id)}
                type="button"
                onClick={() => {
                  setSelectedQuarter(q.id);
                  if (q.id !== 'all') {
                    setMobileMonth((q.id - 1) * 3 + 1);
                  }
                }}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                  selectedQuarter === q.id
                    ? 'bg-[#145343] text-white dark:bg-emerald-600'
                    : 'bg-[#f7f5f0] dark:bg-slate-800 text-stone-700 dark:text-slate-200 hover:bg-stone-200/70 dark:hover:bg-slate-700'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>

          {/* Search & Off-Day Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-none sm:w-64">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="ছুটি, পরীক্ষা বা ইভেন্ট খুঁজুন..."
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowOffOnly(prev => !prev)}
              className={`px-2.5 py-1.5 text-xs font-bold rounded-lg border flex items-center gap-1.5 transition-colors ${
                showOffOnly
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-[#f7f5f0] dark:bg-slate-800 text-stone-700 dark:text-slate-200 border-stone-200 dark:border-slate-700'
              }`}
            >
              <CalendarOff className="w-3.5 h-3.5" />
              <span>শুধু Off-Days দেখুন</span>
            </button>
          </div>
        </div>

        {/* Admin Bulk Quick Off-Day Selection Helpers */}
        {!readOnly && (
          <div className="pt-2.5 border-t border-stone-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-bold text-stone-600 dark:text-slate-300 mr-1">
                দ্রুত অফ-ডে নির্বাচন:
              </span>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleBulkRestoreDefaults()}
                className="px-2.5 py-1 rounded-lg bg-[#eef5f2] dark:bg-emerald-950/60 text-[#145343] dark:text-emerald-300 border border-[#bfd5cc] dark:border-emerald-800 font-semibold hover:bg-[#dfece6] disabled:opacity-50"
              >
                ক্যালেন্ডার অনুযায়ী সব ছুটি ({defaultOffDatesForYear.length})
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleBulkSelectWeekends()}
                className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-semibold hover:bg-rose-100 disabled:opacity-50"
              >
                + সব শুক্র ও শনিবার
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleToggleExamDaysAsOff()}
                className={`px-2.5 py-1 rounded-lg border font-semibold disabled:opacity-50 ${
                  allExamDaysCurrentlyOff
                    ? 'bg-[#4f5d2f] text-white border-[#4f5d2f]'
                    : 'bg-[#f7f5f0] dark:bg-slate-800 text-stone-700 dark:text-slate-200 border-stone-200 dark:border-slate-700'
                }`}
              >
                {allExamDaysCurrentlyOff
                  ? '✓ পরীক্ষার দিনগুলো অফ-ডে (বাদ দিন)'
                  : '+ পরীক্ষার দিনগুলো অফ-ডে ধরুন'}
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleBulkKeepOnlyFriSat()}
                className="px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-300 border border-stone-200 dark:border-slate-700 font-semibold hover:bg-stone-200 disabled:opacity-50"
              >
                শুধু শুক্র+শনি রাখুন
              </button>
            </div>

            {isSaving && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#145343] dark:text-emerald-400">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>ক্লাউডে সংরক্ষণ হচ্ছে...</span>
              </span>
            )}
          </div>
        )}

        {/* Color Legend matching the attached school calendar sheets */}
        <div className="pt-2 border-t border-stone-100 dark:border-slate-800 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px]">
          {CALENDAR_LEGEND_ITEMS.map(item => (
            <div key={item.color} className="inline-flex items-center gap-1.5">
              <span
                className={`w-3.5 h-3.5 rounded-xs border border-black/25 dark:border-white/20 shrink-0 ${TRACK_LIGHT_CLASSES[item.color]} ${TRACK_DARK_CLASSES[item.color]}`}
              />
              <span className="text-stone-700 dark:text-slate-300 font-medium">
                {item.labelBn}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Yearly Total Class Count Coordinated with Class Routine & Active Calendar Days */}
      <section
        aria-label="বার্ষিক বিষয়ভিত্তিক মোট ক্লাস হিসাব"
        className="no-print bg-white/88 dark:bg-[#0c1420]/88 backdrop-blur-md rounded-2xl border border-stone-200/90 dark:border-emerald-500/20 overflow-hidden shadow-[0_8px_28px_-18px_rgba(15,23,42,0.12)] dark:shadow-[0_14px_36px_-18px_rgba(0,0,0,0.65)]"
      >
        <div className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-stone-200/80 dark:border-slate-800">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#eef5f2] dark:bg-emerald-950/60 border border-[#bfd5cc] dark:border-emerald-800/70 flex items-center justify-center text-[#145343] dark:text-emerald-300 shrink-0 mt-0.5">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-stone-900 dark:text-white">
                রুটিন ও ক্যালেন্ডার সমন্বয়ে সকল বিষয়ের বাৎসরিক মোট ক্লাস হিসাব ({activeAcademicYear})
              </h2>
              <p className="text-[11px] sm:text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                ক্যালেন্ডারের <strong className="font-mono tabular-nums text-[#145343] dark:text-emerald-300">{totalActiveDays}টি</strong> সক্রিয় পাঠদিবস (রবি {calendarStats.weekdayCounts.Sunday}, সোম {calendarStats.weekdayCounts.Monday}, মঙ্গল {calendarStats.weekdayCounts.Tuesday}, বুধ {calendarStats.weekdayCounts.Wednesday}, বৃহঃ {calendarStats.weekdayCounts.Thursday}) এবং শ্রেণি রুটিনের সাপ্তাহিক পিরিয়ড অনুযায়ী স্বয়ংক্রিয় হিসাব।
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!readOnly && onApplyYearlyCountsToAnnualPlans && (
              <button
                type="button"
                disabled={isApplyingYearlyCounts}
                onClick={() => void handleApplyYearlyCounts()}
                className="px-3 py-1.5 text-xs font-bold text-white bg-[#145343] hover:bg-[#0f3f33] dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-xl flex items-center gap-1.5 disabled:opacity-50"
              >
                {isApplyingYearlyCounts ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>
                  Annual Lesson Plan-এ মোট ক্লাস সিঙ্ক করুন
                  {yearlyClassSubjectMatrix.outOfSyncCount > 0
                    ? ` (${yearlyClassSubjectMatrix.outOfSyncCount})`
                    : ''}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowYearlySubjectMatrix(v => !v)}
              className="px-3 py-1.5 text-xs font-semibold text-stone-700 dark:text-slate-200 bg-[#f7f5f0] dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-xl flex items-center gap-1"
            >
              <span>{showYearlySubjectMatrix ? 'সংকুচিত করুন' : 'তালিকা দেখুন'}</span>
              {showYearlySubjectMatrix ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {showYearlySubjectMatrix && (
          <div>
            {/* Class Tabs + Search */}
            <div className="px-4 sm:px-5 py-2.5 bg-[#f7f5f0]/75 dark:bg-[#08101a]/75 border-b border-stone-200/80 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pb-0.5">
                <button
                  type="button"
                  onClick={() => setYearlyClassFilterId('all')}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    yearlyClassFilterId === 'all'
                      ? 'bg-[#145343] text-white'
                      : 'bg-white dark:bg-slate-900 text-stone-700 dark:text-slate-300 border border-stone-200 dark:border-slate-700'
                  }`}
                >
                  সব শ্রেণি ({classes.length})
                </button>
                {classes.map(cls => (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => setYearlyClassFilterId(cls.id)}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                      yearlyClassFilterId === cls.id
                        ? 'bg-[#145343] text-white'
                        : 'bg-white dark:bg-slate-900 text-stone-700 dark:text-slate-300 border border-stone-200 dark:border-slate-700'
                    }`}
                  >
                    {cls.name}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={yearlySubjectSearch}
                    onChange={e => setYearlySubjectSearch(e.target.value)}
                    placeholder="বিষয় বা শ্রেণি খুঁজুন..."
                    className="w-full pl-8 pr-6 py-1 text-xs bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                  />
                  {yearlySubjectSearch && (
                    <button
                      type="button"
                      onClick={() => setYearlySubjectSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                      aria-label="Clear subject search"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-stone-600 dark:text-slate-300 whitespace-nowrap">
                  মোট বিষয়: <strong>{yearlyClassSubjectMatrix.filteredRows.length}</strong> · সর্বমোট ক্লাস:{' '}
                  <strong className="text-[#145343] dark:text-emerald-400">
                    {yearlyClassSubjectMatrix.totalYearlyClassesAcrossFiltered}
                  </strong>
                </div>
              </div>
            </div>

            {/* Clean Hairline Subject Table */}
            {yearlyClassSubjectMatrix.filteredRows.length === 0 ? (
              <div className="py-8 text-center text-xs text-stone-500 dark:text-slate-400">
                খোঁজার শর্ত অনুযায়ী কোনো শ্রেণি বা বিষয় পাওয়া যায়নি।
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 z-10 bg-[#f7f5f0] dark:bg-slate-900 text-[11px] text-stone-600 dark:text-slate-300 border-b border-stone-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2 px-3 font-bold">শ্রেণি</th>
                      <th className="py-2 px-3 font-bold">বিষয়</th>
                      <th className="py-2 px-3 font-bold">রুটিনের দিন ও পিরিয়ড</th>
                      <th className="py-2 px-3 font-bold text-right w-24">সপ্তাহে</th>
                      <th className="py-2 px-3 font-bold text-right w-36">বার্ষিক মোট ক্লাস</th>
                      <th className="py-2 px-3 font-bold text-right w-28">প্ল্যানে সেট</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
                    {yearlyClassSubjectMatrix.filteredRows.map(row => (
                      <tr
                        key={row.rowKey}
                        className="hover:bg-stone-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-2 px-3 font-semibold text-stone-800 dark:text-slate-200 whitespace-nowrap">
                          {row.cls.name}
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: row.subject.color || '#145343' }}
                            />
                            <span className="font-bold text-stone-900 dark:text-white">
                              {row.subject.name}
                            </span>
                            {row.source === 'estimated_calendar' && (
                              <span className="text-[10px] text-amber-700 dark:text-amber-300">
                                (সম্ভাব্য)
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2 px-3 text-[11px] text-stone-600 dark:text-slate-300">
                          {row.routineDaysSummary}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-stone-700 dark:text-slate-300">
                          {row.weeklyPeriods}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-extrabold tabular-nums text-sm text-[#145343] dark:text-emerald-400">
                          {row.yearlyTotal}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {row.savedTotal !== undefined ? (
                            <span
                              className={
                                row.outOfSync
                                  ? 'font-bold text-amber-700 dark:text-amber-300'
                                  : 'font-semibold text-stone-600 dark:text-slate-300'
                              }
                            >
                              {row.savedTotal}
                            </span>
                          ) : (
                            <span className="text-stone-400 dark:text-slate-500">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Mobile View (1-Month Focus Sheet for Touch Ergonomics) */}
      {isMobileView ? (
        <div className="bg-white/92 dark:bg-[#0c1420]/92 rounded-2xl border border-stone-300 dark:border-emerald-500/20 overflow-hidden shadow-sm">
          {/* Month Horizontal Selector */}
          <div className="p-2.5 border-b border-stone-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto scrollbar-none bg-[#f7f5f0] dark:bg-[#08101a]">
            {yearMonths.map(m => (
              <button
                key={m.month}
                type="button"
                onClick={() => setMobileMonth(m.month)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
                  mobileMonth === m.month
                    ? 'bg-[#145343] text-white'
                    : 'bg-white dark:bg-slate-800 text-stone-700 dark:text-slate-300 border border-stone-200 dark:border-slate-700'
                }`}
              >
                {m.title}
              </button>
            ))}
          </div>

          {/* Mobile Single-Month Authentic Table */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-stone-100 dark:bg-slate-900 border-b border-stone-400 dark:border-slate-700">
                  <th colSpan={4} className="py-2 px-3 text-center font-bold text-stone-900 dark:text-white text-sm">
                    {selectedMobileMonthMeta.title}
                  </th>
                </tr>
                <tr className="bg-[#f7f5f0] dark:bg-slate-800/80 text-[10px] uppercase tracking-wider text-stone-700 dark:text-slate-300 border-b border-stone-400 dark:border-slate-700">
                  <th className="py-1.5 px-2 border-r border-stone-300 dark:border-slate-700 w-10 text-center">Date</th>
                  <th className="py-1.5 px-2 border-r border-stone-300 dark:border-slate-700 w-11 text-center">Day</th>
                  <th className="py-1.5 px-2 border-r border-stone-300 dark:border-slate-700 w-14 text-center text-rose-700 dark:text-rose-300">
                    SELECT
                  </th>
                  <th className="py-1.5 px-2 text-center">Program / Event</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: selectedMobileMonthMeta.daysInMonth }, (_, idx) => idx + 1).map(dayNum => {
                  const day = effectiveDaysByMonth.get(selectedMobileMonthMeta.month)?.get(dayNum);
                  if (!day) return null;
                  if ((normalizedQuery || showOffOnly) && !matchesFilter(day)) return null;
                  const isOff = offDateSet.has(day.dateKey);
                  return (
                    <tr
                      key={day.dateKey}
                      className="border-b border-stone-400 dark:border-slate-700"
                    >
                      <td
                        className={`py-1 px-1.5 text-center font-mono font-bold tabular-nums border-r border-stone-400 dark:border-slate-700 ${
                          day.dateCellRed
                            ? 'bg-[#dc2626] text-white'
                            : 'bg-white dark:bg-slate-900 text-stone-900 dark:text-slate-100'
                        }`}
                      >
                        {day.dayOfMonth}
                      </td>
                      <td
                        className={`py-1 px-1.5 text-center font-medium border-r border-stone-400 dark:border-slate-700 ${
                          day.dateCellRed
                            ? 'bg-[#dc2626] text-white'
                            : 'bg-white dark:bg-slate-900 text-stone-800 dark:text-slate-200'
                        }`}
                      >
                        {day.weekdayShort}
                      </td>
                      <td className="p-0.5 text-center border-r border-stone-400 dark:border-slate-700 bg-white dark:bg-slate-900">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isOff}
                          disabled={readOnly || isSaving}
                          onClick={() => void handleToggleOffDay(day.dateKey)}
                          className={`w-full min-h-[36px] rounded flex items-center justify-center gap-0.5 text-[9px] font-bold transition-colors ${
                            isOff
                              ? 'bg-rose-600 text-white'
                              : 'bg-stone-100 dark:bg-slate-800 text-stone-500 dark:text-slate-400 hover:bg-rose-50 hover:text-rose-700'
                          } disabled:opacity-80`}
                        >
                          {isOff ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                          <span>{isOff ? 'OFF' : ''}</span>
                        </button>
                      </td>
                      <td
                        onClick={() => !readOnly && openDayEditor(day)}
                        className={`p-0 align-stretch ${!readOnly ? 'cursor-pointer' : ''}`}
                      >
                        {renderTrackContent(day, isOff)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Desktop & Print Authentic 3-Month Horizontal Sheet View (Matches the 4 Attached School Calendar Images) */
        <div className="space-y-6">
          {quartersToRender.map(quarterNum => {
            const quarterMonths = yearMonths.filter(
              m => m.quarter === quarterNum
            );
            return (
              <section
                key={`quarter-${quarterNum}`}
                className="academic-calendar-print-sheet bg-white dark:bg-[#0c1420] rounded-2xl border-2 border-stone-800/80 dark:border-emerald-500/30 overflow-hidden shadow-sm"
              >
                {/* Authentic School Header inside sheet */}
                <div className="px-4 py-2.5 bg-white dark:bg-[#08101a] border-b-2 border-stone-800 dark:border-slate-700 flex items-center justify-between gap-3">
                  <div className="text-xs font-bold text-stone-500 dark:text-slate-400 font-mono">
                    Q{quarterNum} · {activeAcademicYear}
                    {settings.schoolEiin ? ` · EIIN: ${settings.schoolEiin}` : ''}
                    {settings.schoolCode ? ` · Code: ${settings.schoolCode}` : ''}
                  </div>
                  <div className="text-sm sm:text-base font-extrabold text-stone-950 dark:text-white text-center tracking-tight">
                    {calendar.institutionTitle || 'Icon Dreams School & College, Rangpur'}
                  </div>
                  <div className="text-[11px] font-semibold text-[#145343] dark:text-emerald-400">
                    {quarterMonths.map(m => m.title.replace(/'\d{2}$/, '')).join(' · ')}
                  </div>
                </div>

                <div className="academic-calendar-scroll overflow-x-auto">
                  <table className="academic-calendar-table w-full min-w-[1060px] border-collapse table-fixed">
                    <thead>
                      {/* Row 1: Three Month Titles */}
                      <tr className="bg-white dark:bg-[#09121e] border-b-2 border-stone-900 dark:border-slate-600">
                        {quarterMonths.map((monthMeta, mIdx) => (
                          <th
                            key={`head-${monthMeta.month}`}
                            colSpan={4}
                            className={`py-2 px-2 text-center text-sm font-extrabold text-stone-950 dark:text-white ${
                              mIdx < quarterMonths.length - 1
                                ? 'border-r-2 border-stone-900 dark:border-slate-500'
                                : ''
                            }`}
                          >
                            {monthMeta.title}
                          </th>
                        ))}
                      </tr>

                      {/* Row 2: Sub-headers Date | Day | SELECT | Program */}
                      <tr className="bg-[#f7f5f0] dark:bg-slate-900 text-[10px] font-bold uppercase tracking-wider text-stone-700 dark:text-slate-300 border-b border-stone-700 dark:border-slate-600">
                        {quarterMonths.map((monthMeta, mIdx) => (
                          <React.Fragment key={`subhead-${monthMeta.month}`}>
                            <th className="w-[34px] py-1 text-center border-r border-stone-400 dark:border-slate-700">
                              Date
                            </th>
                            <th className="w-[40px] py-1 text-center border-r border-stone-400 dark:border-slate-700">
                              Day
                            </th>
                            <th
                              className="w-[56px] py-1 text-center border-r border-stone-400 dark:border-slate-700 text-rose-700 dark:text-rose-300"
                              title="অফ-ডে (Off Day) সিলেক্ট করলে লেসন প্ল্যানের ক্লাস ঐ দিনে বসবে না"
                            >
                              SELECT
                            </th>
                            <th
                              className={`py-1 px-1.5 text-center ${
                                mIdx < quarterMonths.length - 1
                                  ? 'border-r-2 border-stone-900 dark:border-slate-500'
                                  : ''
                              }`}
                            >
                              Academic Program / Holiday
                            </th>
                          </React.Fragment>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {Array.from({ length: 31 }, (_, idx) => idx + 1).map(rowDay => {
                        const rowDays = quarterMonths.map(m =>
                          effectiveDaysByMonth.get(m.month)?.get(rowDay)
                        );
                        if (
                          (normalizedQuery || showOffOnly) &&
                          !rowDays.some(d => matchesFilter(d))
                        ) {
                          return null;
                        }

                        return (
                          <tr
                            key={`q-${quarterNum}-row-${rowDay}`}
                            className="border-b border-stone-800/75 dark:border-slate-700 h-[28px]"
                          >
                            {quarterMonths.map((monthMeta, mIdx) => {
                              const day = effectiveDaysByMonth.get(monthMeta.month)?.get(rowDay);
                              const isLastMonthInQuarter = mIdx === quarterMonths.length - 1;
                              const rightMonthBorder = !isLastMonthInQuarter
                                ? 'border-r-2 border-stone-900 dark:border-slate-500'
                                : '';

                              if (!day) {
                                return (
                                  <React.Fragment key={`empty-${monthMeta.month}-${rowDay}`}>
                                    <td className="border-r border-stone-400 dark:border-slate-800 bg-stone-50/70 dark:bg-slate-950/60" />
                                    <td className="border-r border-stone-400 dark:border-slate-800 bg-stone-50/70 dark:bg-slate-950/60" />
                                    <td className="border-r border-stone-400 dark:border-slate-800 bg-stone-50/70 dark:bg-slate-950/60" />
                                    <td className={`bg-stone-50/70 dark:bg-slate-950/60 ${rightMonthBorder}`} />
                                  </React.Fragment>
                                );
                              }

                              const isOff = offDateSet.has(day.dateKey);
                              const dimmedBySearch =
                                (normalizedQuery || showOffOnly) && !matchesFilter(day);

                              return (
                                <React.Fragment key={day.dateKey}>
                                  {/* Date Cell (1..31) */}
                                  <td
                                    className={`text-center text-[11px] font-mono font-bold tabular-nums border-r border-stone-700/80 dark:border-slate-700 transition-opacity ${
                                      day.dateCellRed
                                        ? 'bg-[#dc2626] text-white'
                                        : 'bg-white dark:bg-slate-900 text-stone-900 dark:text-slate-100'
                                    } ${dimmedBySearch ? 'opacity-25' : ''}`}
                                  >
                                    {day.dayOfMonth}
                                  </td>

                                  {/* Day Cell (Sun..Sat) */}
                                  <td
                                    className={`text-center text-[11px] font-semibold border-r border-stone-700/80 dark:border-slate-700 transition-opacity ${
                                      day.dateCellRed
                                        ? 'bg-[#dc2626] text-white'
                                        : 'bg-white dark:bg-slate-900 text-stone-900 dark:text-slate-200'
                                    } ${dimmedBySearch ? 'opacity-25' : ''}`}
                                  >
                                    {day.weekdayShort}
                                  </td>

                                  {/* Interactive SELECT (Off-Day Toggle) Cell */}
                                  <td
                                    className={`p-0.5 text-center border-r border-stone-700/80 dark:border-slate-700 bg-white dark:bg-slate-900 ${
                                      dimmedBySearch ? 'opacity-25' : ''
                                    }`}
                                  >
                                    <button
                                      type="button"
                                      role="checkbox"
                                      aria-checked={isOff}
                                      aria-label={`${day.dateKey} Off Day Select`}
                                      disabled={readOnly || isSaving}
                                      onClick={() => void handleToggleOffDay(day.dateKey)}
                                      title={
                                        readOnly
                                          ? isOff
                                            ? `${day.dateKey}: Off Day (ছুটি)`
                                            : `${day.dateKey}: সক্রিয় পাঠদিবস`
                                          : isOff
                                          ? `${day.dateKey}: অফ-ডে হিসেবে সিলেক্ট করা আছে (ক্লিক করলে সক্রিয় ক্লাস দিন হবে)`
                                          : `${day.dateKey}: অফ-ডে হিসেবে সিলেক্ট করতে ক্লিক করুন`
                                      }
                                      className={`w-full h-[22px] rounded-xs flex items-center justify-center gap-0.5 text-[9px] font-mono font-bold transition-colors ${
                                        isOff
                                          ? 'bg-rose-600 text-white hover:bg-rose-700'
                                          : 'bg-stone-100 dark:bg-slate-800 text-stone-500 dark:text-slate-400 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-300'
                                      } ${readOnly ? 'cursor-default' : 'cursor-pointer'}`}
                                    >
                                      {isOff ? (
                                        <>
                                          <Check className="w-3 h-3 stroke-[3]" />
                                          <span>OFF</span>
                                        </>
                                      ) : (
                                        <span className="w-2.5 h-2.5 rounded-[2px] border border-stone-400 dark:border-slate-500" />
                                      )}
                                    </button>
                                  </td>

                                  {/* Color-Coded Program / Event Cell */}
                                  <td
                                    onClick={() => !readOnly && openDayEditor(day)}
                                    title={
                                      readOnly
                                        ? `${day.dateKey}${day.primary.label ? ` — ${day.primary.label}` : ''}`
                                        : `${day.dateKey} ইভেন্ট এডিট করতে ক্লিক করুন`
                                    }
                                    className={`p-0 align-stretch ${rightMonthBorder} ${
                                      !readOnly ? 'cursor-pointer hover:brightness-95' : ''
                                    } ${dimmedBySearch ? 'opacity-25' : ''}`}
                                  >
                                    {renderTrackContent(day, isOff)}
                                  </td>
                                </React.Fragment>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Print-only Institutional Attribution Footer on every Quarter Sheet */}
                <div className="hidden print:flex items-center justify-between gap-4 px-4 py-1.5 bg-white border-t border-stone-400 text-[9px] text-slate-700">
                  <span className="font-bold text-slate-900">
                    Generated by MizanSoftIT
                    {settings.schoolEiin ? ` · EIIN: ${settings.schoolEiin}` : ''}
                    {settings.schoolCode ? ` · School Code: ${settings.schoolCode}` : ''}
                  </span>
                  <span className="font-semibold text-slate-900">
                    Prepared By: Md. Mizanur Rahman
                  </span>
                  <span className="font-semibold text-slate-900">
                    {settings.principalName || 'Principal'} · Principal
                  </span>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Admin Day Editor Modal */}
      {!readOnly && editingDaySeed && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setEditingDaySeed(null)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-lg bg-white dark:bg-[#0c1420] rounded-2xl border border-stone-200 dark:border-emerald-500/25 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-stone-200 dark:border-slate-800 flex items-center justify-between bg-[#f7f5f0] dark:bg-[#08101a]">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[#145343] dark:text-emerald-400" />
                <div>
                  <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                    তারিখ সম্পাদনা — {editingDaySeed.dateKey} ({editingDaySeed.weekdayShort})
                  </h3>
                  <p className="text-[11px] text-stone-500 dark:text-slate-400">
                    রঙ, ইভেন্ট বিবরণ এবং Off-Day স্ট্যাটাস পরিবর্তন করুন
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingDaySeed(null)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={e => void handleSaveDayEdit(e)} className="p-5 space-y-4 text-xs">
              {/* Off Day Checkbox */}
              <div className="p-3 rounded-xl bg-rose-50/75 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900/60 flex items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-rose-900 dark:text-rose-200">
                    Off Day হিসেবে চিহ্নিত করুন (SELECT)
                  </div>
                  <div className="text-[11px] text-rose-700/80 dark:text-rose-300/80">
                    চালু থাকলে লেসন প্ল্যান ও বার্ষিক ক্লাস সূচি এই তারিখটি বাদ দিয়ে পরবর্তী দিনে বসবে।
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={editIsOffDay}
                  onChange={e => setEditIsOffDay(e.target.checked)}
                  className="w-5 h-5 accent-rose-600 rounded shrink-0 cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-slate-300 mb-1">
                    প্রাথমিক ঘর রঙ (Primary Track)
                  </label>
                  <select
                    value={editPrimaryColor}
                    onChange={e => setEditPrimaryColor(e.target.value as CalendarTrackColor)}
                    className="w-full px-2.5 py-2 bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                  >
                    {COLOR_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end">
                  <label className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-[#f7f5f0] dark:bg-slate-900 flex items-center justify-between gap-2 cursor-pointer">
                    <span className="font-semibold text-stone-700 dark:text-slate-200">
                      Date/Day ঘর লাল (Red) দেখান
                    </span>
                    <input
                      type="checkbox"
                      checked={editDateRed}
                      onChange={e => setEditDateRed(e.target.checked)}
                      className="w-4 h-4 accent-rose-600"
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 dark:text-slate-300 mb-1">
                  ইভেন্ট / ছুটির শিরোনাম (Primary Label)
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={editPrimaryLabel}
                  onChange={e => setEditPrimaryLabel(e.target.value)}
                  placeholder="যেমন: Monthly Test Starts / Independence Day"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-stone-300 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                />
              </div>

              {/* Optional Split Second Column */}
              <div className="pt-1 border-t border-stone-100 dark:border-slate-800 space-y-2.5">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-stone-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={editHasSecondary}
                    onChange={e => setEditHasSecondary(e.target.checked)}
                    className="w-4 h-4 accent-[#145343]"
                  />
                  <span>পাশাপাশি দুইটি কলাম (Split Track) ব্যবহার করুন</span>
                </label>

                {editHasSecondary && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-800">
                    <div>
                      <label className="block font-semibold text-stone-700 dark:text-slate-300 mb-1">
                        ডান পাশের রঙ
                      </label>
                      <select
                        value={editSecondaryColor}
                        onChange={e => setEditSecondaryColor(e.target.value as CalendarTrackColor)}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-stone-300 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                      >
                        {COLOR_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-stone-700 dark:text-slate-300 mb-1">
                        ডান পাশের লেখা
                      </label>
                      <input
                        type="text"
                        maxLength={160}
                        value={editSecondaryLabel}
                        onChange={e => setEditSecondaryLabel(e.target.value)}
                        placeholder="যেমন: 3rd Monthly Test Starts"
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-stone-300 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 dark:border-slate-800">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => void handleResetDayToDefault()}
                    className="px-3 py-2 text-xs font-semibold text-stone-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800 rounded-lg flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>ডিফল্টে রিসেট</span>
                  </button>

                  {(editPrimaryColor === 'olive' || editSecondaryColor === 'olive') && editingDaySeed && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetDate = editingDaySeed.dateKey;
                        const targetTitle =
                          (editHasSecondary && editSecondaryColor === 'olive'
                            ? editSecondaryLabel
                            : editPrimaryLabel) || undefined;
                        setEditingDaySeed(null);
                        setWhatsAppExamModal({
                          open: true,
                          dateKey: targetDate,
                          examTitle: targetTitle,
                        });
                      }}
                      className="px-3 py-2 text-xs font-bold text-white bg-[#16a34a] hover:bg-[#15803d] rounded-lg flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp Exam Notice</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingDaySeed(null)}
                    className="px-4 py-2 text-xs font-semibold text-stone-700 dark:text-slate-300 bg-stone-100 dark:bg-slate-800 rounded-lg"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-4 py-2 text-xs font-bold text-white bg-[#145343] hover:bg-[#0f3f33] dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-lg flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>সংরক্ষণ করুন</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      <WhatsAppNoticeModal
        isOpen={whatsAppExamModal.open}
        onClose={() => setWhatsAppExamModal({ open: false })}
        settings={{ ...settings, academicYear: activeAcademicYear }}
        classes={classes}
        teachers={teachers}
        periodTimings={settings.periodTimings}
        proxyLogs={proxyLogs}
        calendarOverrides={calendar.customOverrides}
        initialMode="exam"
        initialAudience="guardians"
        initialDate={whatsAppExamModal.dateKey}
        initialExamTitle={whatsAppExamModal.examTitle}
        onSaveTemplates={!readOnly ? onUpdateWhatsAppTemplates : undefined}
      />

      {/* Uploaded Academic Calendar File Review & Auto-Import Modal */}
      {!readOnly && pendingCalendarImport && (() => {
        const offCount = pendingCalendarImport.items.filter(i => i.isOffDay).length;
        const examCount = pendingCalendarImport.items.filter(i => i.color === 'olive').length;
        const activeCount = pendingCalendarImport.items.filter(i => !i.isOffDay).length;
        const visibleRows = pendingCalendarImport.items.filter(item => {
          if (pendingCalendarImport.filter === 'off') return item.isOffDay;
          if (pendingCalendarImport.filter === 'exam') return item.color === 'olive';
          if (pendingCalendarImport.filter === 'event') return !item.isOffDay && item.color !== 'olive';
          return true;
        });

        const sourceBadgeLabel: Record<typeof pendingCalendarImport.source, string> = {
          excel: 'Excel (.xlsx)',
          csv: 'CSV',
          word: 'Word (.docx)',
          pdf: 'PDF',
          ai: 'AI Smart Parser',
        };

        return (
          <div
            className="no-print fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-xs"
            onClick={() => !isApplyingCalendarImport && setPendingCalendarImport(null)}
          >
            <div
              onClick={e => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-white dark:bg-[#0c1420] rounded-2xl border border-stone-200 dark:border-emerald-500/25 shadow-2xl overflow-hidden"
            >
              {/* Modal Header */}
              <div className="px-5 py-3.5 border-b border-stone-200 dark:border-slate-800 bg-[#f7f5f0] dark:bg-[#08101a] flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Upload className="w-4 h-4 text-amber-600 shrink-0" />
                    <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-white truncate">
                      {t('Review Imported Academic Calendar', 'আপলোড করা একাডেমিক ক্যালেন্ডার যাচাই ও ইমপোর্ট')}
                    </h3>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/80 text-[#145343] dark:text-emerald-300 text-[10px] font-bold">
                      {sourceBadgeLabel[pendingCalendarImport.source]}
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 truncate">
                    {pendingCalendarImport.fileName} · {t('Session', 'সেশন')} {activeAcademicYear}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isApplyingCalendarImport}
                  onClick={() => setPendingCalendarImport(null)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-slate-200 shrink-0"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 text-xs">
                {/* Summary Counters */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-xl bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-800 p-2.5">
                    <div className="text-[10px] font-semibold text-stone-500 dark:text-slate-400">
                      {t('Total Dates Found', 'মোট তারিখ পাওয়া গেছে')}
                    </div>
                    <div className="text-lg font-extrabold font-mono text-stone-900 dark:text-white">
                      {pendingCalendarImport.items.length}
                    </div>
                  </div>
                  <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 p-2.5">
                    <div className="text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                      {t('Off-Days / Holidays', 'অফ-ডে / ছুটি')}
                    </div>
                    <div className="text-lg font-extrabold font-mono text-rose-700 dark:text-rose-300">
                      {offCount}
                    </div>
                  </div>
                  <div className="rounded-xl bg-lime-50 dark:bg-lime-950/25 border border-lime-300 dark:border-lime-900/60 p-2.5">
                    <div className="text-[10px] font-semibold text-lime-800 dark:text-lime-300">
                      {t('Exam / Test Days', 'পরীক্ষা / মূল্যায়ন')}
                    </div>
                    <div className="text-lg font-extrabold font-mono text-lime-800 dark:text-lime-300">
                      {examCount}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#eef5f2] dark:bg-emerald-950/30 border border-[#bfd5cc] dark:border-emerald-800/60 p-2.5">
                    <div className="text-[10px] font-semibold text-[#145343] dark:text-emerald-300">
                      {t('Active / Open Entries', 'সক্রিয় / খোলা দিন')}
                    </div>
                    <div className="text-lg font-extrabold font-mono text-[#145343] dark:text-emerald-300">
                      {activeCount}
                    </div>
                  </div>
                </div>

                {/* Warnings if any */}
                {pendingCalendarImport.warnings.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200 space-y-1">
                    {pendingCalendarImport.warnings.map((w, i) => (
                      <div key={i} className="flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Import Mode & Auto-Sync Options */}
                <div className="p-3.5 rounded-xl bg-[#f7f5f0]/80 dark:bg-[#08101a] border border-stone-200 dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-stone-700 dark:text-slate-300 mr-1">
                      {t('Import Mode:', 'ইমপোর্ট পদ্ধতি:')}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingCalendarImport(prev => (prev ? { ...prev, mergeMode: 'merge' } : null))
                      }
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        pendingCalendarImport.mergeMode === 'merge'
                          ? 'bg-[#145343] text-white border-[#145343]'
                          : 'bg-white dark:bg-slate-900 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700'
                      }`}
                    >
                      {t('Merge with existing calendar', 'বিদ্যমান ক্যালেন্ডারের সাথে মার্জ')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingCalendarImport(prev => (prev ? { ...prev, mergeMode: 'replace' } : null))
                      }
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        pendingCalendarImport.mergeMode === 'replace'
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-white dark:bg-slate-900 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700'
                      }`}
                    >
                      {t(`Replace entire ${activeAcademicYear} calendar`, `সম্পূর্ণ ${activeAcademicYear} ক্যালেন্ডার রিপ্লেস`)}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <label className="flex items-start gap-2 cursor-pointer text-[11px] text-stone-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={pendingCalendarImport.applyOffDays}
                        onChange={e =>
                          setPendingCalendarImport(prev =>
                            prev ? { ...prev, applyOffDays: e.target.checked } : null
                          )
                        }
                        className="mt-0.5 accent-[#145343]"
                      />
                      <span>
                        <strong>{t('Update Off-Days automatically', 'অফ-ডে স্বয়ংক্রিয়ভাবে আপডেট')}</strong>
                        <span className="block text-[10px] text-stone-500 dark:text-slate-400">
                          {t('Recalculates Active Class Days, Monthly/Annual & Term Charts immediately.', 'সক্রিয় পাঠদিবস, মাসিক/বার্ষিক ও টার্ম চার্ট সাথে সাথে আপডেট হবে।')}
                        </span>
                      </span>
                    </label>

                    <label className="flex items-start gap-2 cursor-pointer text-[11px] text-stone-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={pendingCalendarImport.autoSyncLessonPlans}
                        onChange={e =>
                          setPendingCalendarImport(prev =>
                            prev ? { ...prev, autoSyncLessonPlans: e.target.checked } : null
                          )
                        }
                        className="mt-0.5 accent-[#145343]"
                      />
                      <span>
                        <strong>{t('Auto-sync all Annual Lesson Plans', 'সব Annual Lesson Plan স্বয়ংক্রিয়ভাবে সিঙ্ক')}</strong>
                        <span className="block text-[10px] text-stone-500 dark:text-slate-400">
                          {t('Shifts off-day conflicts & updates yearly class counts everywhere.', 'ছুটির দিনে পড়া ক্লাসের তারিখ সরে যাবে এবং মোট ক্লাস সংখ্যা আপডেট হবে।')}
                        </span>
                      </span>
                    </label>

                    {pendingCalendarImport.mergeMode === 'replace' && pendingCalendarImport.applyOffDays && (
                      <label className="flex items-center gap-2 cursor-pointer text-[11px] text-stone-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={pendingCalendarImport.includeWeekendsInReplace}
                          onChange={e =>
                            setPendingCalendarImport(prev =>
                              prev ? { ...prev, includeWeekendsInReplace: e.target.checked } : null
                            )
                          }
                          className="accent-rose-600"
                        />
                        <span>{t('Auto-mark all Fridays & Saturdays as Off-Days', 'সব শুক্রবার ও শনিবার স্বয়ংক্রিয়ভাবে অফ-ডে রাখুন')}</span>
                      </label>
                    )}

                    {pendingCalendarImport.detectedInstitutionTitle && (
                      <label className="flex items-center gap-2 cursor-pointer text-[11px] text-stone-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={pendingCalendarImport.applyInstitutionTitle}
                          onChange={e =>
                            setPendingCalendarImport(prev =>
                              prev ? { ...prev, applyInstitutionTitle: e.target.checked } : null
                            )
                          }
                          className="accent-[#145343]"
                        />
                        <span className="truncate">
                          {t('Update title:', 'প্রতিষ্ঠানের নাম আপডেট:')}{' '}
                          <strong>{pendingCalendarImport.detectedInstitutionTitle}</strong>
                        </span>
                      </label>
                    )}
                  </div>
                </div>

                {/* Filter Tabs */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: t(`All (${pendingCalendarImport.items.length})`, `সব (${pendingCalendarImport.items.length})`) },
                        { id: 'off', label: t(`Off-Days (${offCount})`, `অফ-ডে (${offCount})`) },
                        { id: 'exam', label: t(`Exams (${examCount})`, `পরীক্ষা (${examCount})`) },
                        { id: 'event', label: t('Events / Regular', 'ইভেন্ট / নিয়মিত') },
                      ] as const
                    ).map(tab => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() =>
                          setPendingCalendarImport(prev => (prev ? { ...prev, filter: tab.id } : null))
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          pendingCalendarImport.filter === tab.id
                            ? 'bg-[#145343] text-white'
                            : 'bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-300'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] text-stone-500 dark:text-slate-400">
                    {t('You can edit any label, color, or Off-Day before importing.', 'ইমপোর্টের আগে যেকোনো বিবরণ, রঙ বা অফ-ডে বদলাতে পারবেন।')}
                  </span>
                </div>

                {calendarImportError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 font-semibold">
                    {calendarImportError}
                  </div>
                )}

                {/* Editable Preview Table */}
                <div className="border border-stone-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead className="sticky top-0 z-10 bg-[#f7f5f0] dark:bg-slate-900 border-b border-stone-200 dark:border-slate-800 text-stone-600 dark:text-slate-300">
                        <tr>
                          <th className="py-2 px-2.5 font-bold w-28">{t('Date', 'তারিখ')}</th>
                          <th className="py-2 px-2.5 font-bold">{t('Event / Holiday / Program', 'ইভেন্ট / ছুটি / কার্যক্রম')}</th>
                          <th className="py-2 px-2.5 font-bold w-36">{t('Color Track', 'রঙের ধরন')}</th>
                          <th className="py-2 px-2.5 font-bold text-center w-20">{t('Off-Day', 'অফ-ডে')}</th>
                          <th className="py-2 px-2 font-bold text-center w-10" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 dark:divide-slate-800">
                        {visibleRows.map(item => (
                          <tr key={item.date} className="hover:bg-stone-50/70 dark:hover:bg-slate-800/40">
                            <td className="py-1.5 px-2.5 font-mono font-bold tabular-nums text-stone-800 dark:text-slate-200 whitespace-nowrap">
                              {item.date}
                            </td>
                            <td className="py-1.5 px-2.5">
                              <input
                                type="text"
                                value={item.label}
                                maxLength={180}
                                onChange={e =>
                                  handleUpdatePendingCalendarRow(item.date, { label: e.target.value })
                                }
                                className="w-full px-2 py-1 rounded border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-stone-900 dark:text-white text-[11px]"
                              />
                            </td>
                            <td className="py-1.5 px-2.5">
                              <select
                                value={item.color}
                                onChange={e => {
                                  const nextColor = e.target.value as CalendarTrackColor;
                                  handleUpdatePendingCalendarRow(item.date, {
                                    color: nextColor,
                                    dateCellRed:
                                      nextColor === 'red' || nextColor === 'yellow'
                                        ? true
                                        : item.dateCellRed,
                                  });
                                }}
                                className="w-full px-1.5 py-1 rounded border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-stone-900 dark:text-white text-[11px]"
                              >
                                {COLOR_OPTIONS.map(opt => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.value.toUpperCase()}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-1.5 px-2.5 text-center">
                              <input
                                type="checkbox"
                                checked={item.isOffDay}
                                onChange={e =>
                                  handleUpdatePendingCalendarRow(item.date, {
                                    isOffDay: e.target.checked,
                                  })
                                }
                                className="w-4 h-4 accent-rose-600 cursor-pointer"
                              />
                            </td>
                            <td className="py-1.5 px-2 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemovePendingCalendarRow(item.date)}
                                className="p-1 text-stone-400 hover:text-rose-600 rounded cursor-pointer"
                                title={t('Remove row', 'সারি বাদ দিন')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                        {visibleRows.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-6 text-center text-stone-400 dark:text-slate-500">
                              {t('No matching rows in this filter.', 'এই ফিল্টারে কোনো তথ্য নেই।')}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-5 py-3 border-t border-stone-200 dark:border-slate-800 bg-[#f7f5f0] dark:bg-[#08101a] flex flex-wrap items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void downloadAcademicCalendarTemplateExcel(activeAcademicYear)}
                  className="px-3 py-2 text-xs font-semibold text-stone-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-xl flex items-center gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>{t('Download Excel Template', 'Excel টেমপ্লেট ডাউনলোড')}</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isApplyingCalendarImport}
                    onClick={() => setPendingCalendarImport(null)}
                    className="px-4 py-2 text-xs font-semibold text-stone-700 dark:text-slate-300 bg-stone-200/70 dark:bg-slate-800 rounded-xl cursor-pointer"
                  >
                    {t('Cancel', 'বাতিল')}
                  </button>
                  <button
                    type="button"
                    disabled={isApplyingCalendarImport || pendingCalendarImport.items.length === 0}
                    onClick={() => void handleConfirmApplyCalendarImport()}
                    className="px-4 py-2 text-xs font-bold text-white bg-[#145343] hover:bg-[#0f3f33] dark:bg-emerald-600 dark:hover:bg-emerald-500 rounded-xl flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {isApplyingCalendarImport ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isApplyingCalendarImport
                        ? t('Importing & Syncing...', 'ইমপোর্ট ও সিঙ্ক হচ্ছে...')
                        : t(
                            `Import ${pendingCalendarImport.items.length} Dates & Sync Everywhere`,
                            `${pendingCalendarImport.items.length}টি তারিখ ইমপোর্ট ও সব জায়গায় সিঙ্ক করুন`
                          )}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
        </>
      )}
    </div>
  );
};
