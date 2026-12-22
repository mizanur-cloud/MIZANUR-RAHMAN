/**
 * Smart School Routine Management System
 * Class-wise & Teacher-wise routine generator with bidirectional synchronization,
 * conflict prevention, Play–10 management, and DOCX/PDF/Excel exports.
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { saveAs } from 'file-saver';
import {
  AcademicCalendarDayOverride,
  AcademicCalendarDoc,
  AdminAccount,
  AnnualSubjectPlan,
  AuditActionType,
  AuditLogEntry,
  DailyAbsenceRecord,
  DayOfWeek,
  LessonPlanEntry,
  LessonPlanFileMeta,
  LessonPlanStatus,
  ProxyAcceptanceStatus,
  ProxyLogEntry,
  ProxyLogStatus,
  RoutineConflict,
  RoutineSnapshot,
  SchoolClass,
  Subject,
  Teacher,
  ThemeMood,
  TimetableEntry,
  WhatsAppMessageTemplates,
} from './types';
import {
  AppState,
  clearSensitiveOfflineCaches,
  createDefaultAcademicCalendar,
  loadStoredAcademicCalendar,
  loadStoredActiveCalendarYear,
  loadStoredAnnualPlans,
  loadStoredDailyAbsences,
  loadStoredData,
  loadStoredLessonPlans,
  loadStoredProxyLogs,
  resetToDefaults,
  saveRoutineSnapshot,
  saveStoredAcademicCalendar,
  saveStoredActiveCalendarYear,
  saveStoredAnnualPlans,
  saveStoredDailyAbsences,
  saveStoredData,
  saveStoredLessonPlans,
  saveStoredProxyLogs,
} from './services/storage';
import {
  resolveCalendarYearKey,
  SUPPORTED_CALENDAR_YEARS,
  SupportedCalendarYear,
} from './data/academicCalendarRegistry';
import { isLegacyDraft2027Calendar } from './data/academicCalendar2027';
import { detectAllConflicts } from './services/conflictDetector';
import { generateSmartTimetable, autoFixRoutine, GenerationOptions, GenerationResult } from './services/routineGenerator';
import { syncTeacherAssignmentsToClasses, syncClassesToTeachers } from './services/teacherSubjectSync';
import {
  normalizeSubjectCatalogAndOrder,
  sortClassRequirementsForClass,
  sortSubjectIdsForClass,
} from './services/subjectCatalogNormalizer';
import { useAuth } from './context/AuthContext';
import {
  bulkImportLessonPlansToCloud,
  deleteLessonPlanFileFromCloud,
  deleteLessonPlanFromCloud,
  deleteProxyLogFromCloud,
  fetchLessonPlanFileFromCloud,
  PublishedRoutineMetadata,
  PublishedRoutineSchedule,
  saveAcademicCalendarToCloud,
  saveAnnualPlanToCloud,
  saveDailyAbsenceToCloud,
  saveLessonPlanToCloud,
  saveProxyLogToCloud,
  saveRoutineToCloud,
  StaffContactMap,
  subscribeAcademicCalendar,
  subscribeAllAdmins,
  subscribeAnnualPlans,
  subscribeAuditLogs,
  subscribeDailyAbsences,
  subscribeLessonPlans,
  subscribeProxyLogs,
  subscribePublishedRoutine,
  subscribeStaffContacts,
  markProxyWhatsAppDispatchedInCloud,
  updateLessonPlanStatusInCloud,
  updateProxyAcceptanceBatchInCloud,
  updateProxyLogStatusInCloud,
  uploadLessonPlanFileToCloud,
} from './services/rbacService';
import {
  assignDatesToTopicsSkippingOffDays,
  base64ToUint8Array,
  buildAnnualPlanId,
  computeYearlyClassCountForClassSubject,
  getCalendarActiveClassStats,
  getDefaultAcademicStartDate,
  getFirstClassStartDateForSubject,
  isActiveAcademicClassDate,
  MAX_ANNUAL_CLASSES,
  shiftConflictingTopicDates,
  syncAnnualPlanDatesWithRoutine,
} from './services/annualPlanUtils';
import {
  AGRICULTURE_ROOM,
  areParallelSubjects,
  isAgricultureSubject,
  isHinduReligionRoom,
  isHinduReligionSubject,
  isPlayOrNursery,
  isSubjectSelectedForSection,
} from './services/parallelSubjects';
import { isSlotDismissed } from './services/scheduleTiers';
import { validateSectionSlotSwap } from './services/slotSwapValidator';

// Components
import { AmbientCrestBackground } from './components/AmbientCrestBackground';
import { Navbar, WorkspaceTab } from './components/Navbar';
import { WorkspaceSidebar } from './components/WorkspaceSidebar';
import { ComplianceAuditPanel } from './components/ComplianceAuditPanel';
import { ClassRoutineView } from './components/ClassRoutineView';
import { TeacherRoutineView } from './components/TeacherRoutineView';
import { MasterTimetableView } from './components/MasterTimetableView';
import { EditEntryModal } from './components/EditEntryModal';
import { AutoGenerateModal } from './components/AutoGenerateModal';
import { ExportModal } from './components/ExportModal';
import { ClassManagementModal } from './components/ClassManagementModal';
import { TeacherManagementModal } from './components/TeacherManagementModal';
import { SettingsModal } from './components/SettingsModal';
import { ConflictModal } from './components/ConflictModal';
import { ProxyRoutineView } from './components/ProxyRoutineView';
import { SmartImportModal } from './components/SmartImportModal';
import { SubjectManagementModal } from './components/SubjectManagementModal';
import { HelpAndInstallModal } from './components/HelpAndInstallModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { LoginModal } from './components/LoginModal';
import { ControlPanelView } from './components/ControlPanelView';
import { LiveDashboardView } from './components/LiveDashboardView';
import { HomeDashboardView } from './components/HomeDashboardView';
import { AnnualPlanDashboardView } from './components/AnnualPlanDashboardView';
import { AcademicCalendarView } from './components/AcademicCalendarView';
import { SchoolCrestLogo } from './components/SchoolCrestLogo';
import { MobileNavigationDock } from './components/MobileNavigationDock';
import { useViewMode } from './context/ViewModeContext';
import { useLanguage } from './context/LanguageContext';

import {
  AlertTriangle,
  ArrowRight,
  Undo2,
  CheckCircle2,
  X,
  ShieldAlert,
  Lock,
  LogIn,
} from 'lucide-react';

const MAX_HISTORY = 25;

function isSecretControlRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const hash = window.location.hash.toLowerCase();
  return (
    pathname === '/control-panel' ||
    pathname === '/admin' ||
    hash === '#control-panel' ||
    hash === '#admin'
  );
}

function getTeacherDeepLinkFromUrl(): { tab?: WorkspaceTab; teacherId?: string } {
  if (typeof window === 'undefined') return {};
  try {
    const params = new URLSearchParams(window.location.search);
    const rawTeacherId = (params.get('teacherId') || params.get('teacher') || '').trim();
    const rawTab = (params.get('tab') || '').trim();
    if (rawTeacherId) {
      return { tab: 'teachers', teacherId: rawTeacherId };
    }
    if (rawTab === 'teachers') {
      return { tab: 'teachers' };
    }
  } catch {
    // Ignore malformed URL query parameters
  }
  return {};
}

const WORKSPACE_TAB_ORDER: WorkspaceTab[] = [
  'home',
  'live',
  'classes',
  'teachers',
  'master',
  'annual-plan',
  'academic-calendar',
  'proxy',
  'conflicts',
  'control-panel',
];

const TAB_PANEL_VARIANTS = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir * 10,
    y: 4,
  }),
  center: {
    opacity: 1,
    x: 0,
    y: 0,
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir * -8,
    y: -2,
  }),
};

export default function App() {
  const {
    firebaseUser,
    authReady,
    role,
    adminStatus,
    canEdit,
    isSuperAdmin,
    displayName,
    email,
    statusAlert,
    dismissStatusAlert,
    logout,
  } = useAuth();

  // Primary application state + Undo/Redo stacks
  const [data, setData] = useState<AppState>(() => loadStoredData());
  const [past, setPast] = useState<AppState[]>([]);
  const [future, setFuture] = useState<AppState[]>([]);
  const latestDataRef = useRef<AppState>(data);
  const pastRef = useRef<AppState[]>(past);
  const futureRef = useRef<AppState[]>(future);

  // Super Admin Control Panel data (only subscribed when isSuperAdmin)
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [proxyLogs, setProxyLogs] = useState<ProxyLogEntry[]>([]);
  const [dailyAbsences, setDailyAbsences] = useState<Record<string, DailyAbsenceRecord>>({});
  const [annualPlans, setAnnualPlans] = useState<AnnualSubjectPlan[]>(() => loadStoredAnnualPlans());
  const [lessonPlans, setLessonPlans] = useState<LessonPlanEntry[]>(() => loadStoredLessonPlans());

  // Undo / Redo History Stacks for File Uploads & Edits across Annual Plans, Syllabus, and Academic Calendar
  type AnnualPlanHistoryEntry = {
    label: string;
    at: number;
    before: AnnualSubjectPlan[];
    after: AnnualSubjectPlan[];
    createdIds: string[];
  };
  type LessonPlanHistoryEntry = {
    label: string;
    at: number;
    before: LessonPlanEntry[];
    after: LessonPlanEntry[];
  };
  type CalendarHistoryEntry = {
    label: string;
    at: number;
    yearKey: SupportedCalendarYear;
    beforeCal: AcademicCalendarDoc;
    afterCal: AcademicCalendarDoc;
    beforePlans?: AnnualSubjectPlan[];
    afterPlans?: AnnualSubjectPlan[];
    createdPlanIds?: string[];
  };

  const MAX_MODULE_HISTORY = 15;
  const [annualPlanPast, setAnnualPlanPast] = useState<AnnualPlanHistoryEntry[]>([]);
  const [annualPlanFuture, setAnnualPlanFuture] = useState<AnnualPlanHistoryEntry[]>([]);
  const annualPlanPastRef = useRef<AnnualPlanHistoryEntry[]>([]);
  const annualPlanFutureRef = useRef<AnnualPlanHistoryEntry[]>([]);

  const [lessonPlanPast, setLessonPlanPast] = useState<LessonPlanHistoryEntry[]>([]);
  const [lessonPlanFuture, setLessonPlanFuture] = useState<LessonPlanHistoryEntry[]>([]);
  const lessonPlanPastRef = useRef<LessonPlanHistoryEntry[]>([]);
  const lessonPlanFutureRef = useRef<LessonPlanHistoryEntry[]>([]);

  const [calendarPast, setCalendarPast] = useState<CalendarHistoryEntry[]>([]);
  const [calendarFuture, setCalendarFuture] = useState<CalendarHistoryEntry[]>([]);
  const calendarPastRef = useRef<CalendarHistoryEntry[]>([]);
  const calendarFutureRef = useRef<CalendarHistoryEntry[]>([]);

  const [isModuleUndoRedoBusy, setIsModuleUndoRedoBusy] = useState(false);

  const [selectedCalendarYear, setSelectedCalendarYear] = useState<SupportedCalendarYear>(() =>
    loadStoredActiveCalendarYear()
  );
  const [academicCalendarsByYear, setAcademicCalendarsByYear] = useState<
    Record<SupportedCalendarYear, AcademicCalendarDoc>
  >(() => ({
    '2026': loadStoredAcademicCalendar('2026'),
    '2027': loadStoredAcademicCalendar('2027'),
  }));
  const academicCalendar = academicCalendarsByYear[selectedCalendarYear];
  const calendarScopedSettings = useMemo(
    () => ({
      ...data.settings,
      academicYear: selectedCalendarYear,
    }),
    [data.settings, selectedCalendarYear]
  );
  const combinedCalendarOffDates = useMemo(
    () => [
      ...(academicCalendarsByYear['2026'].offDates || []),
      ...(academicCalendarsByYear['2027'].offDates || []),
    ],
    [academicCalendarsByYear]
  );
  const combinedCalendarOverrides = useMemo(
    () => ({
      ...(academicCalendarsByYear['2026'].customOverrides || {}),
      ...(academicCalendarsByYear['2027'].customOverrides || {}),
    }),
    [academicCalendarsByYear]
  );
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [secretRouteRequested, setSecretRouteRequested] = useState<boolean>(() => isSecretControlRoute());
  const { isMobileView, isDesktopView } = useViewMode();
  const { isBn, t } = useLanguage();

  // 3-Mood Theme State: 'night' (Premium Obsidian), 'icon' (Icon Dreams Crest Glass), 'classic' (Clean Academic Daylight)
  const [themeMood, setThemeMood] = useState<ThemeMood>(() => {
    try {
      const savedMood = localStorage.getItem('idsc_theme_mood');
      if (savedMood === 'night' || savedMood === 'icon' || savedMood === 'classic') {
        return savedMood;
      }
      return localStorage.getItem('idsc_theme') === 'dark' ? 'night' : 'icon';
    } catch {
      return typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
        ? 'night'
        : 'icon';
    }
  });

  // Non-blocking feedback toast
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((message: string) => {
    setActionNotice(message);
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setActionNotice(null);
    }, 3600);
  }, []);

  const handleSelectCalendarYear = useCallback(
    (year: SupportedCalendarYear) => {
      setSelectedCalendarYear(year);
      saveStoredActiveCalendarYear(year);
      showNotice(`Academic Calendar ${year} সক্রিয় করা হয়েছে।`);
    },
    [showNotice]
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', themeMood === 'night');
    document.documentElement.dataset.themeMood = themeMood;
    try {
      localStorage.setItem('idsc_theme_mood', themeMood);
      localStorage.setItem('idsc_theme', themeMood === 'night' ? 'dark' : 'light');
    } catch {
      // Ignore storage quota errors
    }
  }, [themeMood]);

  const initialDeepLink = useMemo(() => getTeacherDeepLinkFromUrl(), []);

  // Active workspace tab with directional transition tracking
  const [{ tab: activeTab, dir: tabDirection }, setActiveTabState] = useState<{
    tab: WorkspaceTab;
    dir: number;
  }>(() => ({
    tab: initialDeepLink.tab || 'home',
    dir: 1,
  }));

  const setActiveTab = useCallback(
    (nextOrUpdater: WorkspaceTab | ((prev: WorkspaceTab) => WorkspaceTab)) => {
      setActiveTabState(prev => {
        const nextTab =
          typeof nextOrUpdater === 'function' ? nextOrUpdater(prev.tab) : nextOrUpdater;
        if (nextTab === prev.tab) return prev;
        const prevIdx = WORKSPACE_TAB_ORDER.indexOf(prev.tab);
        const nextIdx = WORKSPACE_TAB_ORDER.indexOf(nextTab);
        return {
          tab: nextTab,
          dir: nextIdx >= prevIdx ? 1 : -1,
        };
      });
    },
    []
  );

  // Selected class and section
  const [selectedClassId, setSelectedClassId] = useState<string>(() => data.classes[0]?.id || 'cls-play');
  const [selectedSectionId, setSelectedSectionId] = useState<string>(() => {
    const cls = data.classes[0];
    return cls?.sections[0]?.id || 'sec-play-a';
  });

  // Selected teacher
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(
    () => initialDeepLink.teacherId || data.teachers[0]?.id || 'tch-rahman'
  );

  // Modals state
  const [isAutoGenerateOpen, setIsAutoGenerateOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isSmartImportOpen, setIsSmartImportOpen] = useState(false);
  const [isClassMgmtOpen, setIsClassMgmtOpen] = useState(false);
  const [isTeacherMgmtOpen, setIsTeacherMgmtOpen] = useState(false);
  const [isSubjectMgmtOpen, setIsSubjectMgmtOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isConflictModalOpen, setIsConflictModalOpen] = useState(false);
  const [isHelpAndInstallOpen, setIsHelpAndInstallOpen] = useState(false);

  // Edit slot modal
  const [editSlot, setEditSlot] = useState<{
    classId: string;
    sectionId: string;
    day: DayOfWeek;
    periodIndex: number;
  } | null>(null);

  // Keep synchronous refs synced
  useEffect(() => {
    latestDataRef.current = data;
    saveStoredData(data);
  }, [data]);

  useEffect(() => {
    pastRef.current = past;
  }, [past]);

  useEffect(() => {
    futureRef.current = future;
  }, [future]);

  // Listen to browser navigation changes for secret routes (/control-panel, /admin) & teacher QR deep links
  useEffect(() => {
    const handleNav = () => {
      setSecretRouteRequested(isSecretControlRoute());
      const deepLink = getTeacherDeepLinkFromUrl();
      if (deepLink.teacherId) {
        setActiveTab('teachers');
        setSelectedTeacherId(deepLink.teacherId);
      } else if (deepLink.tab) {
        setActiveTab(deepLink.tab);
      }
    };
    window.addEventListener('popstate', handleNav);
    window.addEventListener('hashchange', handleNav);
    return () => {
      window.removeEventListener('popstate', handleNav);
      window.removeEventListener('hashchange', handleNav);
    };
  }, []);

  // Auto-open Control Panel if Super Admin navigates directly to secret URL
  useEffect(() => {
    if (authReady && secretRouteRequested && isSuperAdmin) {
      setActiveTab('control-panel');
    }
  }, [authReady, secretRouteRequested, isSuperAdmin]);

  const handleReturnFromBlockedRoute = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '/');
    }
    setSecretRouteRequested(false);
    setActiveTab('home');
  }, []);

  // Cloud Firestore real-time synchronization (Single Source of Truth + PII isolation)
  const canEditRef = useRef(canEdit);
  useEffect(() => {
    canEditRef.current = canEdit;
  }, [canEdit]);

  const cloudMetaRef = useRef<PublishedRoutineMetadata | null>(null);
  const cloudSchedRef = useRef<PublishedRoutineSchedule | null>(null);
  const staffContactsRef = useRef<StaffContactMap>({});
  const metaReceivedRef = useRef(false);
  const schedReceivedRef = useRef(false);
  const initialCloudSeededRef = useRef(false);
  const [routineCloudSettled, setRoutineCloudSettled] = useState(false);

  // Keep selectedTeacherId synced to valid teacher records when cloud/local list changes
  useEffect(() => {
    if (data.teachers.length === 0) return;
    if (data.teachers.some(t => t.id === selectedTeacherId)) return;
    const lower = selectedTeacherId.trim().toLowerCase();
    const matched =
      data.teachers.find(t => t.id.toLowerCase() === lower) ||
      data.teachers.find(t => t.initials.toLowerCase() === lower);
    if (matched) {
      setSelectedTeacherId(matched.id);
    } else if (routineCloudSettled) {
      setSelectedTeacherId(data.teachers[0].id);
    }
  }, [data.teachers, selectedTeacherId, routineCloudSettled]);

  // Sync URL query params for direct teacher routine links without disrupting secret admin routes
  useEffect(() => {
    if (typeof window === 'undefined' || secretRouteRequested) return;
    try {
      const url = new URL(window.location.href);
      if (activeTab === 'teachers' && selectedTeacherId) {
        if (
          url.searchParams.get('tab') !== 'teachers' ||
          url.searchParams.get('teacherId') !== selectedTeacherId
        ) {
          url.searchParams.set('tab', 'teachers');
          url.searchParams.set('teacherId', selectedTeacherId);
          const qs = url.searchParams.toString();
          window.history.replaceState(null, '', `${url.pathname}${qs ? `?${qs}` : ''}${url.hash}`);
        }
      } else if (
        url.searchParams.has('tab') ||
        url.searchParams.has('teacherId') ||
        url.searchParams.has('teacher')
      ) {
        url.searchParams.delete('tab');
        url.searchParams.delete('teacherId');
        url.searchParams.delete('teacher');
        const qs = url.searchParams.toString();
        window.history.replaceState(null, '', `${url.pathname}${qs ? `?${qs}` : ''}${url.hash}`);
      }
    } catch {
      // Ignore history sync restrictions
    }
  }, [activeTab, selectedTeacherId, secretRouteRequested]);

  const subjectCatalogCloudSyncedRef = useRef(false);
  const [needsSubjectCatalogCloudSync, setNeedsSubjectCatalogCloudSync] = useState(false);

  const applyMergedCloudState = useCallback(() => {
    const meta = cloudMetaRef.current;
    const sched = cloudSchedRef.current;
    if (!meta && !sched) return;

    setData(prev => {
      const sourceTeachers = meta?.teachers && meta.teachers.length > 0 ? meta.teachers : prev.teachers;
      const mergedTeachers = sourceTeachers.map(t => {
        if (canEditRef.current) {
          const contact = staffContactsRef.current[t.id];
          return contact ? { ...t, ...contact } : t;
        }
        const { email: _e, phone: _p, ...publicOnly } = t;
        return publicOnly as Teacher;
      });

      const rawClasses = meta?.classes && meta.classes.length > 0 ? meta.classes : prev.classes;
      const rawSubjects = meta?.subjects && meta.subjects.length > 0 ? meta.subjects : prev.subjects;
      const rawEntries = sched?.entries ? sched.entries : prev.entries;

      const normalizedCatalog = normalizeSubjectCatalogAndOrder({
        subjects: rawSubjects,
        classes: rawClasses,
        teachers: mergedTeachers,
        entries: rawEntries,
      });

      if (normalizedCatalog.didChange && !subjectCatalogCloudSyncedRef.current) {
        setNeedsSubjectCatalogCloudSync(true);
      }

      const next: AppState = {
        classes: normalizedCatalog.classes,
        teachers: normalizedCatalog.teachers,
        subjects: normalizedCatalog.subjects,
        settings: meta?.settings
          ? {
              schoolEiin: '140715',
              schoolCode: '5333',
              ...meta.settings,
            }
          : prev.settings,
        entries: normalizedCatalog.entries,
      };
      latestDataRef.current = next;
      saveStoredData(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const settleTimer = window.setTimeout(() => {
      setRoutineCloudSettled(true);
    }, 2500);
    const unsub = subscribePublishedRoutine(
      meta => {
        metaReceivedRef.current = true;
        cloudMetaRef.current = meta;
        applyMergedCloudState();
      },
      sched => {
        schedReceivedRef.current = true;
        cloudSchedRef.current = sched;
        applyMergedCloudState();
        setRoutineCloudSettled(true);
      },
      msg => {
        setRoutineCloudSettled(true);
        showNotice(msg);
      }
    );
    return () => {
      window.clearTimeout(settleTimer);
      unsub();
    };
  }, [applyMergedCloudState, showNotice]);

  useEffect(() => {
    const unsub = subscribeAnnualPlans(
      plans => {
        setAnnualPlans(plans);
        saveStoredAnnualPlans(plans);
      },
      msg => showNotice(msg)
    );
    return () => unsub();
  }, [showNotice]);

  useEffect(() => {
    const unsub = subscribeLessonPlans(
      plans => {
        setLessonPlans(plans);
        saveStoredLessonPlans(plans);
      },
      msg => showNotice(msg)
    );
    return () => unsub();
  }, [showNotice]);

  const legacy2027CloudReplacedRef = useRef(false);
  const [needsLegacy2027CloudSync, setNeedsLegacy2027CloudSync] = useState(false);

  useEffect(() => {
    const unsubs = SUPPORTED_CALENDAR_YEARS.map(yearKey =>
      subscribeAcademicCalendar(
        yearKey,
        cloudCal => {
          if (cloudCal) {
            if (
              yearKey === '2027' &&
              isLegacyDraft2027Calendar(cloudCal.offDates, cloudCal.customOverrides)
            ) {
              const fresh2027 = createDefaultAcademicCalendar('2027');
              setAcademicCalendarsByYear(prev => ({
                ...prev,
                '2027': fresh2027,
              }));
              saveStoredAcademicCalendar(fresh2027);
              setNeedsLegacy2027CloudSync(true);
              return;
            }
            const normalized: AcademicCalendarDoc = {
              ...cloudCal,
              id: yearKey,
              academicYear: yearKey,
            };
            setAcademicCalendarsByYear(prev => ({
              ...prev,
              [yearKey]: normalized,
            }));
            saveStoredAcademicCalendar(normalized);
          }
        },
        msg => showNotice(msg)
      )
    );
    return () => {
      unsubs.forEach(unsub => unsub());
    };
  }, [showNotice]);

  useEffect(() => {
    if (
      !needsLegacy2027CloudSync ||
      legacy2027CloudReplacedRef.current ||
      !authReady ||
      !canEdit ||
      !email ||
      !firebaseUser
    ) {
      return;
    }
    legacy2027CloudReplacedRef.current = true;
    const fresh2027 = createDefaultAcademicCalendar('2027');
    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    void saveAcademicCalendarToCloud({
      calendar: fresh2027,
      actorUid: firebaseUser.uid,
      actorEmail: email,
      actorName: displayName,
      actorRole,
      summary: 'ছবি অনুযায়ী ২০২৭ একাডেমিক ক্যালেন্ডার (সকল মাস ও পরীক্ষার সময়সূচি) আপডেট',
    })
      .then(() => {
        setNeedsLegacy2027CloudSync(false);
      })
      .catch(err => {
        legacy2027CloudReplacedRef.current = false;
        console.error('Failed to auto-update 2027 academic calendar in cloud:', err);
      });
  }, [needsLegacy2027CloudSync, authReady, canEdit, email, firebaseUser, displayName, isSuperAdmin]);

  useEffect(() => {
    if (
      !needsSubjectCatalogCloudSync ||
      subjectCatalogCloudSyncedRef.current ||
      !authReady ||
      !canEdit ||
      !email ||
      !metaReceivedRef.current ||
      !schedReceivedRef.current
    ) {
      return;
    }
    subjectCatalogCloudSyncedRef.current = true;
    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    void saveRoutineToCloud({
      state: latestDataRef.current,
      actorEmail: email,
      actorName: displayName,
      actorRole,
      auditAction: 'subject_update',
      auditSummary: 'বিষয়গুলোর বানান সংশোধন, ডুপ্লিকেট মার্জ ও শ্রেণি অনুযায়ী বিন্যাস আপডেট',
    })
      .then(() => {
        setNeedsSubjectCatalogCloudSync(false);
      })
      .catch(err => {
        subjectCatalogCloudSyncedRef.current = false;
        console.error('Failed to auto-sync normalized subject catalog to cloud:', err);
      });
  }, [needsSubjectCatalogCloudSync, authReady, canEdit, email, displayName, isSuperAdmin]);

  useEffect(() => {
    if (!canEdit) {
      staffContactsRef.current = {};
      setData(prev => {
        const hasAnyPii = prev.teachers.some(t => Boolean(t.email || t.phone));
        if (!hasAnyPii) return prev;
        const stripped = prev.teachers.map(({ email: _e, phone: _p, ...rest }) => rest as Teacher);
        const next = { ...prev, teachers: stripped };
        latestDataRef.current = next;
        return next;
      });
      return;
    }

    const unsub = subscribeStaffContacts(true, contacts => {
      staffContactsRef.current = contacts;
      applyMergedCloudState();
    });
    return () => unsub();
  }, [canEdit, applyMergedCloudState]);

  // Seed Firestore once if an active Admin / Super Admin signs in and cloud docs are still empty
  useEffect(() => {
    if (!authReady || !canEdit || !email || initialCloudSeededRef.current) return;
    const trySeed = () => {
      if (
        metaReceivedRef.current &&
        schedReceivedRef.current &&
        !cloudMetaRef.current &&
        !cloudSchedRef.current &&
        !initialCloudSeededRef.current
      ) {
        initialCloudSeededRef.current = true;
        const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
        void saveRoutineToCloud({
          state: latestDataRef.current,
          actorEmail: email,
          actorName: displayName,
          actorRole,
          auditAction: 'routine_update',
          auditSummary: 'প্রাথমিক রুটিন ক্লাউড ডেটাবেসে প্রকাশিত হয়েছে',
        }).catch(err => {
          console.error('Initial cloud seed error:', err);
        });
      }
    };
    trySeed();
    const timer = window.setTimeout(trySeed, 1500);
    return () => window.clearTimeout(timer);
  }, [authReady, canEdit, email, displayName, isSuperAdmin]);

  // Subscribe Admin list & Audit Logs exclusively when Super Admin
  useEffect(() => {
    return subscribeAllAdmins(isSuperAdmin, setAdmins);
  }, [isSuperAdmin]);

  useEffect(() => {
    return subscribeAuditLogs(isSuperAdmin, setAuditLogs);
  }, [isSuperAdmin]);

  // Subscribe Proxy Logs & Daily Absences strictly when Active Admin / Super Admin
  useEffect(() => {
    if (!canEdit) {
      setProxyLogs([]);
      setDailyAbsences({});
      if (authReady) {
        clearSensitiveOfflineCaches();
      }
      return;
    }

    const cachedLogs = loadStoredProxyLogs();
    if (cachedLogs.length > 0) setProxyLogs(cachedLogs);
    const cachedAbsences = loadStoredDailyAbsences();
    if (Object.keys(cachedAbsences).length > 0) setDailyAbsences(cachedAbsences);

    const unsubLogs = subscribeProxyLogs(true, cloudLogs => {
      setProxyLogs(cloudLogs);
      saveStoredProxyLogs(cloudLogs);
    });
    const unsubAbs = subscribeDailyAbsences(true, cloudAbsences => {
      setDailyAbsences(cloudAbsences);
      saveStoredDailyAbsences(cloudAbsences);
    });
    return () => {
      unsubLogs();
      unsubAbs();
    };
  }, [canEdit, authReady]);

  // Instant Action Effect: Immediately revoke open editing modals & restricted tabs if access drops
  useEffect(() => {
    if (!canEdit) {
      setEditSlot(null);
      setIsAutoGenerateOpen(false);
      setIsClassMgmtOpen(false);
      setIsTeacherMgmtOpen(false);
      setIsSubjectMgmtOpen(false);
      setIsSettingsOpen(false);
      setIsSmartImportOpen(false);
      setIsConflictModalOpen(false);
      setActiveTab(prev => (prev === 'proxy' || prev === 'conflicts' ? 'home' : prev));
    }
    if (!isSuperAdmin) {
      setActiveTab(prev => (prev === 'control-panel' ? 'home' : prev));
    }
  }, [canEdit, isSuperAdmin]);

  // Helper to commit state with Undo history snapshot + RBAC guard + Cloud Sync + Audit Log
  const commitData = useCallback(
    (
      updater: (prev: AppState) => AppState,
      noticeLabel?: string,
      auditAction: AuditActionType = 'routine_update',
      auditSummary?: string
    ) => {
      if (!canEdit || !email) {
        showNotice('অনুমতি নেই: শুধুমাত্র অনুমোদিত Active Admin বা Super Admin পরিবর্তন করতে পারবেন।');
        return;
      }

      const prev = latestDataRef.current;
      const next = updater(prev);
      if (next === prev) return;

      latestDataRef.current = next;
      const nextPast = [...pastRef.current.slice(-(MAX_HISTORY - 1)), prev];
      pastRef.current = nextPast;
      futureRef.current = [];

      setData(next);
      setPast(nextPast);
      setFuture([]);
      saveStoredData(next);

      if (noticeLabel) {
        showNotice(noticeLabel);
      }

      const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
      void saveRoutineToCloud({
        state: next,
        actorEmail: email,
        actorName: displayName,
        actorRole,
        auditAction,
        auditSummary: auditSummary || noticeLabel || 'রুটিন বা একাডেমিক তথ্য আপডেট',
      }).catch(err => {
        console.error('Cloud sync failed:', err);
        showNotice('ক্লাউড সিঙ্ক ব্যর্থ হয়েছে: আপনার এডমিন অ্যাক্সেস যাচাই করুন।');
      });
    },
    [canEdit, email, displayName, isSuperAdmin, showNotice]
  );

  const handleUpdateWhatsAppTemplates = useCallback(
    (cleanedTemplates: WhatsAppMessageTemplates) => {
      commitData(
        prev => {
          const nextSettings = { ...prev.settings };
          if (Object.keys(cleanedTemplates).length > 0) {
            nextSettings.whatsappTemplates = cleanedTemplates;
          } else {
            delete nextSettings.whatsappTemplates;
          }
          return { ...prev, settings: nextSettings };
        },
        'WhatsApp নোটিশ টেমপ্লেট সংরক্ষিত হয়েছে।',
        'settings_update',
        'WhatsApp মেসেজ টেমপ্লেট কাস্টমাইজেশন আপডেট'
      );
    },
    [commitData]
  );

  const handleUndo = useCallback(() => {
    if (!canEdit || !email) return;
    const prevPast = pastRef.current;
    if (prevPast.length === 0) return;

    const previousState = prevPast[prevPast.length - 1];
    const currentData = latestDataRef.current;
    const nextPast = prevPast.slice(0, -1);
    const nextFuture = [currentData, ...futureRef.current.slice(0, MAX_HISTORY - 1)];

    latestDataRef.current = previousState;
    pastRef.current = nextPast;
    futureRef.current = nextFuture;

    setData(previousState);
    setPast(nextPast);
    setFuture(nextFuture);
    saveStoredData(previousState);
    showNotice('পূর্বের অবস্থায় ফিরে যাওয়া হয়েছে (Undo)।');

    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    void saveRoutineToCloud({
      state: previousState,
      actorEmail: email,
      actorName: displayName,
      actorRole,
      auditAction: 'routine_update',
      auditSummary: 'রুটিন পূর্বের অবস্থায় ফিরিয়ে নেওয়া হয়েছে (Undo)',
    }).catch(err => {
      console.error('Undo cloud sync failed:', err);
    });
  }, [canEdit, email, displayName, isSuperAdmin, showNotice]);

  const handleRedo = useCallback(() => {
    if (!canEdit || !email) return;
    const prevFuture = futureRef.current;
    if (prevFuture.length === 0) return;

    const [nextState, ...restFuture] = prevFuture;
    const currentData = latestDataRef.current;
    const nextPast = [...pastRef.current.slice(-(MAX_HISTORY - 1)), currentData];

    latestDataRef.current = nextState;
    pastRef.current = nextPast;
    futureRef.current = restFuture;

    setData(nextState);
    setPast(nextPast);
    setFuture(restFuture);
    saveStoredData(nextState);
    showNotice('পরিবর্তনটি পুনরায় প্রয়োগ করা হয়েছে (Redo)।');

    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    void saveRoutineToCloud({
      state: nextState,
      actorEmail: email,
      actorName: displayName,
      actorRole,
      auditAction: 'routine_update',
      auditSummary: 'রুটিন পরিবর্তন পুনরায় প্রয়োগ করা হয়েছে (Redo)',
    }).catch(err => {
      console.error('Redo cloud sync failed:', err);
    });
  }, [canEdit, email, displayName, isSuperAdmin, showNotice]);

  const pushAnnualPlanHistory = useCallback(
    (label: string, before: AnnualSubjectPlan[], after: AnnualSubjectPlan[], createdIds: string[] = []) => {
      const entry: AnnualPlanHistoryEntry = { label, at: Date.now(), before, after, createdIds };
      const nextPast = [...annualPlanPastRef.current.slice(-(MAX_MODULE_HISTORY - 1)), entry];
      annualPlanPastRef.current = nextPast;
      annualPlanFutureRef.current = [];
      setAnnualPlanPast(nextPast);
      setAnnualPlanFuture([]);
    },
    []
  );

  const pushLessonPlanHistory = useCallback(
    (label: string, before: LessonPlanEntry[], after: LessonPlanEntry[]) => {
      const entry: LessonPlanHistoryEntry = { label, at: Date.now(), before, after };
      const nextPast = [...lessonPlanPastRef.current.slice(-(MAX_MODULE_HISTORY - 1)), entry];
      lessonPlanPastRef.current = nextPast;
      lessonPlanFutureRef.current = [];
      setLessonPlanPast(nextPast);
      setLessonPlanFuture([]);
    },
    []
  );

  const pushCalendarHistory = useCallback(
    (yearKey: SupportedCalendarYear, label: string, beforeCal: AcademicCalendarDoc, afterCal: AcademicCalendarDoc) => {
      const entry: CalendarHistoryEntry = { label, at: Date.now(), yearKey, beforeCal, afterCal };
      const nextPast = [...calendarPastRef.current.slice(-(MAX_MODULE_HISTORY - 1)), entry];
      calendarPastRef.current = nextPast;
      calendarFutureRef.current = [];
      setCalendarPast(nextPast);
      setCalendarFuture([]);
    },
    []
  );

  const applyAnnualPlanSnapshot = useCallback(
    async (
      targets: AnnualSubjectPlan[],
      clearIds: string[],
      summary: string
    ) => {
      if (!email || !firebaseUser) return;
      const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
      const nowIso = new Date().toISOString();
      const normalizedToSave: AnnualSubjectPlan[] = targets.map(p => ({
        ...p,
        updatedAt: nowIso,
        updatedByUid: firebaseUser.uid,
        updatedByName: displayName,
      }));
      const clearSet = new Set(clearIds);

      setAnnualPlans(prev => {
        const byId = new Map(prev.map(p => [p.id, p]));
        normalizedToSave.forEach(p => byId.set(p.id, p));
        clearIds.forEach(id => {
          const cur = byId.get(id);
          if (cur) {
            byId.set(id, {
              ...cur,
              topics: [],
              fileRefs: [],
              completedClasses: 0,
              updatedAt: nowIso,
              updatedByUid: firebaseUser.uid,
              updatedByName: displayName,
            });
          }
        });
        const next = Array.from(byId.values());
        saveStoredAnnualPlans(next);
        return next;
      });

      const cloudWrites: Promise<unknown>[] = normalizedToSave.map(plan =>
        saveAnnualPlanToCloud({
          plan,
          actorUid: firebaseUser.uid,
          actorEmail: email,
          actorName: displayName,
          actorRole,
          summary,
        }).catch(err => console.error('Annual plan undo/redo cloud sync failed:', err))
      );

      clearSet.forEach(id => {
        const existing = annualPlans.find(p => p.id === id);
        if (existing) {
          cloudWrites.push(
            saveAnnualPlanToCloud({
              plan: {
                ...existing,
                topics: [],
                fileRefs: [],
                completedClasses: 0,
                updatedAt: nowIso,
                updatedByUid: firebaseUser.uid,
                updatedByName: displayName,
              },
              actorUid: firebaseUser.uid,
              actorEmail: email,
              actorName: displayName,
              actorRole,
              summary,
            }).catch(err => console.error('Annual plan undo clear cloud sync failed:', err))
          );
        }
      });

      await Promise.all(cloudWrites);
    },
    [email, firebaseUser, isSuperAdmin, displayName, annualPlans]
  );

  const handleUndoAnnualPlan = useCallback(async () => {
    if (!canEdit || !email || !firebaseUser || isModuleUndoRedoBusy) return;
    const prevPast = annualPlanPastRef.current;
    if (prevPast.length === 0) return;

    const entry = prevPast[prevPast.length - 1];
    const nextPast = prevPast.slice(0, -1);
    const nextFuture = [entry, ...annualPlanFutureRef.current.slice(0, MAX_MODULE_HISTORY - 1)];
    annualPlanPastRef.current = nextPast;
    annualPlanFutureRef.current = nextFuture;
    setAnnualPlanPast(nextPast);
    setAnnualPlanFuture(nextFuture);

    setIsModuleUndoRedoBusy(true);
    try {
      await applyAnnualPlanSnapshot(
        entry.before,
        entry.createdIds,
        `Annual Lesson Plan Undo: ${entry.label}`
      );
      showNotice(`পূর্বের অবস্থায় ফিরে যাওয়া হয়েছে (Undo): ${entry.label}`);
    } finally {
      setIsModuleUndoRedoBusy(false);
    }
  }, [canEdit, email, firebaseUser, isModuleUndoRedoBusy, applyAnnualPlanSnapshot, showNotice]);

  const handleRedoAnnualPlan = useCallback(async () => {
    if (!canEdit || !email || !firebaseUser || isModuleUndoRedoBusy) return;
    const prevFuture = annualPlanFutureRef.current;
    if (prevFuture.length === 0) return;

    const [entry, ...restFuture] = prevFuture;
    const nextPast = [...annualPlanPastRef.current.slice(-(MAX_MODULE_HISTORY - 1)), entry];
    annualPlanPastRef.current = nextPast;
    annualPlanFutureRef.current = restFuture;
    setAnnualPlanPast(nextPast);
    setAnnualPlanFuture(restFuture);

    setIsModuleUndoRedoBusy(true);
    try {
      await applyAnnualPlanSnapshot(
        entry.after,
        [],
        `Annual Lesson Plan Redo: ${entry.label}`
      );
      showNotice(`পুনরায় প্রয়োগ করা হয়েছে (Redo): ${entry.label}`);
    } finally {
      setIsModuleUndoRedoBusy(false);
    }
  }, [canEdit, email, firebaseUser, isModuleUndoRedoBusy, applyAnnualPlanSnapshot, showNotice]);

  const applyLessonPlanListSnapshot = useCallback(
    async (
      targetList: LessonPlanEntry[],
      currentList: LessonPlanEntry[],
      summary: string
    ) => {
      if (!email || !firebaseUser) return;
      const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
      const targetById = new Map(targetList.map(p => [p.id, p]));
      const currentById = new Map(currentList.map(p => [p.id, p]));
      const toDeleteIds = Array.from(currentById.keys()).filter(id => !targetById.has(id));
      const toUpsert = targetList.filter(p => {
        const cur = currentById.get(p.id);
        return !cur || JSON.stringify(cur) !== JSON.stringify(p);
      });

      setLessonPlans(targetList);
      saveStoredLessonPlans(targetList);

      const writes: Promise<unknown>[] = [];
      if (toUpsert.length > 0) {
        writes.push(
          bulkImportLessonPlansToCloud({
            plans: toUpsert,
            actorUid: firebaseUser.uid,
            actorEmail: email,
            actorName: displayName,
            actorRole,
          }).catch(err => console.error('Lesson plan undo/redo upsert failed:', err))
        );
      }
      toDeleteIds.forEach(planId => {
        writes.push(
          deleteLessonPlanFromCloud({
            planId,
            actorEmail: email,
            actorName: displayName,
            actorRole,
            summary,
          }).catch(err => console.error('Lesson plan undo/redo delete failed:', err))
        );
      });
      await Promise.all(writes);
    },
    [email, firebaseUser, isSuperAdmin, displayName]
  );

  const handleUndoLessonPlan = useCallback(async () => {
    if (!canEdit || !email || !firebaseUser || isModuleUndoRedoBusy) return;
    const prevPast = lessonPlanPastRef.current;
    if (prevPast.length === 0) return;

    const entry = prevPast[prevPast.length - 1];
    const nextPast = prevPast.slice(0, -1);
    const nextFuture = [entry, ...lessonPlanFutureRef.current.slice(0, MAX_MODULE_HISTORY - 1)];
    lessonPlanPastRef.current = nextPast;
    lessonPlanFutureRef.current = nextFuture;
    setLessonPlanPast(nextPast);
    setLessonPlanFuture(nextFuture);

    setIsModuleUndoRedoBusy(true);
    try {
      await applyLessonPlanListSnapshot(
        entry.before,
        entry.after,
        `Syllabus Undo: ${entry.label}`
      );
      showNotice(`পূর্বের অবস্থায় ফিরে যাওয়া হয়েছে (Undo): ${entry.label}`);
    } finally {
      setIsModuleUndoRedoBusy(false);
    }
  }, [canEdit, email, firebaseUser, isModuleUndoRedoBusy, applyLessonPlanListSnapshot, showNotice]);

  const handleRedoLessonPlan = useCallback(async () => {
    if (!canEdit || !email || !firebaseUser || isModuleUndoRedoBusy) return;
    const prevFuture = lessonPlanFutureRef.current;
    if (prevFuture.length === 0) return;

    const [entry, ...restFuture] = prevFuture;
    const nextPast = [...lessonPlanPastRef.current.slice(-(MAX_MODULE_HISTORY - 1)), entry];
    lessonPlanPastRef.current = nextPast;
    lessonPlanFutureRef.current = restFuture;
    setLessonPlanPast(nextPast);
    setLessonPlanFuture(restFuture);

    setIsModuleUndoRedoBusy(true);
    try {
      await applyLessonPlanListSnapshot(
        entry.after,
        entry.before,
        `Syllabus Redo: ${entry.label}`
      );
      showNotice(`পুনরায় প্রয়োগ করা হয়েছে (Redo): ${entry.label}`);
    } finally {
      setIsModuleUndoRedoBusy(false);
    }
  }, [canEdit, email, firebaseUser, isModuleUndoRedoBusy, applyLessonPlanListSnapshot, showNotice]);

  const handleUndoCalendar = useCallback(async () => {
    if (!canEdit || !email || !firebaseUser || isModuleUndoRedoBusy) return;
    const prevPast = calendarPastRef.current;
    if (prevPast.length === 0) return;

    const entry = prevPast[prevPast.length - 1];
    const nextPast = prevPast.slice(0, -1);
    const nextFuture = [entry, ...calendarFutureRef.current.slice(0, MAX_MODULE_HISTORY - 1)];
    calendarPastRef.current = nextPast;
    calendarFutureRef.current = nextFuture;
    setCalendarPast(nextPast);
    setCalendarFuture(nextFuture);

    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    setIsModuleUndoRedoBusy(true);
    try {
      setAcademicCalendarsByYear(prev => ({
        ...prev,
        [entry.yearKey]: entry.beforeCal,
      }));
      saveStoredAcademicCalendar(entry.beforeCal);
      await saveAcademicCalendarToCloud({
        calendar: entry.beforeCal,
        actorUid: firebaseUser.uid,
        actorEmail: email,
        actorName: displayName,
        actorRole,
        summary: `Academic Calendar Undo: ${entry.label}`,
      }).catch(err => console.error('Calendar undo cloud sync failed:', err));

      if (entry.beforePlans || entry.createdPlanIds?.length) {
        await applyAnnualPlanSnapshot(
          entry.beforePlans || [],
          entry.createdPlanIds || [],
          `Calendar Import Undo (Linked Plans): ${entry.label}`
        );
      }

      showNotice(`ক্যালেন্ডার পূর্বের অবস্থায় ফিরে গেছে (Undo): ${entry.label}`);
    } finally {
      setIsModuleUndoRedoBusy(false);
    }
  }, [canEdit, email, firebaseUser, isSuperAdmin, displayName, isModuleUndoRedoBusy, applyAnnualPlanSnapshot, showNotice]);

  const handleRedoCalendar = useCallback(async () => {
    if (!canEdit || !email || !firebaseUser || isModuleUndoRedoBusy) return;
    const prevFuture = calendarFutureRef.current;
    if (prevFuture.length === 0) return;

    const [entry, ...restFuture] = prevFuture;
    const nextPast = [...calendarPastRef.current.slice(-(MAX_MODULE_HISTORY - 1)), entry];
    calendarPastRef.current = nextPast;
    calendarFutureRef.current = restFuture;
    setCalendarPast(nextPast);
    setCalendarFuture(restFuture);

    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    setIsModuleUndoRedoBusy(true);
    try {
      setAcademicCalendarsByYear(prev => ({
        ...prev,
        [entry.yearKey]: entry.afterCal,
      }));
      saveStoredAcademicCalendar(entry.afterCal);
      await saveAcademicCalendarToCloud({
        calendar: entry.afterCal,
        actorUid: firebaseUser.uid,
        actorEmail: email,
        actorName: displayName,
        actorRole,
        summary: `Academic Calendar Redo: ${entry.label}`,
      }).catch(err => console.error('Calendar redo cloud sync failed:', err));

      if (entry.afterPlans?.length) {
        await applyAnnualPlanSnapshot(
          entry.afterPlans,
          [],
          `Calendar Import Redo (Linked Plans): ${entry.label}`
        );
      }

      showNotice(`ক্যালেন্ডার পরিবর্তন পুনরায় প্রয়োগ হয়েছে (Redo): ${entry.label}`);
    } finally {
      setIsModuleUndoRedoBusy(false);
    }
  }, [canEdit, email, firebaseUser, isSuperAdmin, displayName, isModuleUndoRedoBusy, applyAnnualPlanSnapshot, showNotice]);

  // Context-aware Undo/Redo dispatcher for Navbar buttons, Toast button & Ctrl+Z / Ctrl+Y shortcuts
  const resolveActiveUndoRedo = useCallback(() => {
    if (activeTab === 'academic-calendar') {
      return {
        canUndo: canEdit && calendarPast.length > 0,
        canRedo: canEdit && calendarFuture.length > 0,
        onUndo: () => void handleUndoCalendar(),
        onRedo: () => void handleRedoCalendar(),
      };
    }
    if (activeTab === 'annual-plan') {
      const topAnnualAt = annualPlanPast[annualPlanPast.length - 1]?.at ?? 0;
      const topLessonAt = lessonPlanPast[lessonPlanPast.length - 1]?.at ?? 0;
      const topAnnualRedoAt = annualPlanFuture[0]?.at ?? 0;
      const topLessonRedoAt = lessonPlanFuture[0]?.at ?? 0;
      const undoLesson = topLessonAt > topAnnualAt;
      const redoLesson = topLessonRedoAt > topAnnualRedoAt;
      return {
        canUndo: canEdit && (annualPlanPast.length > 0 || lessonPlanPast.length > 0),
        canRedo: canEdit && (annualPlanFuture.length > 0 || lessonPlanFuture.length > 0),
        onUndo: () => void (undoLesson ? handleUndoLessonPlan() : handleUndoAnnualPlan()),
        onRedo: () => void (redoLesson ? handleRedoLessonPlan() : handleRedoAnnualPlan()),
      };
    }
    return {
      canUndo: canEdit && past.length > 0,
      canRedo: canEdit && future.length > 0,
      onUndo: handleUndo,
      onRedo: handleRedo,
    };
  }, [
    activeTab,
    canEdit,
    calendarPast,
    calendarFuture,
    annualPlanPast,
    annualPlanFuture,
    lessonPlanPast,
    lessonPlanFuture,
    past.length,
    future.length,
    handleUndoCalendar,
    handleRedoCalendar,
    handleUndoAnnualPlan,
    handleRedoAnnualPlan,
    handleUndoLessonPlan,
    handleRedoLessonPlan,
    handleUndo,
    handleRedo,
  ]);

  const activeUndoRedo = resolveActiveUndoRedo();

  // Global keyboard shortcuts: Ctrl+Z (Undo) / Ctrl+Shift+Z or Ctrl+Y (Redo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const key = e.key.toLowerCase();
        if (key === 'z' && !e.shiftKey) {
          e.preventDefault();
          activeUndoRedo.onUndo();
        } else if ((key === 'z' && e.shiftKey) || key === 'y') {
          e.preventDefault();
          activeUndoRedo.onRedo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeUndoRedo]);

  // Compute live conflicts across the entire school timetable
  const activeTeachingPeriodIndices = useMemo(() => {
    return data.settings.periodTimings.filter(p => !p.isBreak).map(p => p.periodIndex);
  }, [data.settings.periodTimings]);

  const conflicts: RoutineConflict[] = useMemo(() => {
    return detectAllConflicts(
      data.entries,
      data.teachers,
      data.classes,
      data.settings.workingDays,
      activeTeachingPeriodIndices,
      data.subjects,
      data.settings
    );
  }, [
    data.entries,
    data.teachers,
    data.classes,
    data.settings,
    activeTeachingPeriodIndices,
    data.subjects,
  ]);

  const errorCount = useMemo(() => conflicts.filter(c => c.severity === 'error').length, [conflicts]);
  const warningCount = useMemo(() => conflicts.filter(c => c.severity === 'warning').length, [conflicts]);

  // Update entry in central database (enforces 100% bidirectional sync & parallel slots)
  const handleSaveEntry = (newEntry: TimetableEntry, partnerEntry?: TimetableEntry) => {
    commitData(
      prev => {
        const cls = prev.classes.find(c => c.id === newEntry.classId);
        const filtered = prev.entries.filter(e => {
          if (e.id === newEntry.id || (partnerEntry && e.id === partnerEntry.id)) return false;
          const isSameSlot =
            e.classId === newEntry.classId &&
            e.sectionId === newEntry.sectionId &&
            e.day === newEntry.day &&
            e.periodIndex === newEntry.periodIndex;
          if (!isSameSlot) return true;
          if (e.subjectId === newEntry.subjectId) return false;
          if (partnerEntry && e.subjectId === partnerEntry.subjectId) return false;
          if (areParallelSubjects(e.subjectId, newEntry.subjectId, prev.subjects, cls?.numericGrade)) {
            return true;
          }
          return false;
        });
        return {
          ...prev,
          entries: partnerEntry ? [...filtered, newEntry, partnerEntry] : [...filtered, newEntry],
        };
      },
      partnerEntry ? 'সমান্তরাল পিরিয়ডসহ রুটিন সংরক্ষিত হয়েছে।' : 'পিরিয়ড আপডেট সংরক্ষিত হয়েছে।',
      'routine_update',
      `স্লট আপডেট: ${newEntry.day} পিরিয়ড ${newEntry.periodIndex}`
    );
  };

  const handleClearSlot = (entryId: string) => {
    commitData(
      prev => ({
        ...prev,
        entries: prev.entries.filter(e => e.id !== entryId),
      }),
      'স্লটটি রুটিন থেকে সরানো হয়েছে।',
      'routine_update',
      'রুটিন থেকে একটি পিরিয়ড স্লট মুছে ফেলা হয়েছে'
    );
  };

  const handleClearSection = (classId: string, sectionId: string) => {
    if (!canEdit) return;
    saveRoutineSnapshot(`সেকশন খালি করার পূর্বে (${classId})`, latestDataRef.current);
    commitData(
      prev => ({
        ...prev,
        entries: prev.entries.filter(e => !(e.classId === classId && e.sectionId === sectionId)),
      }),
      'সেকশনের রুটিন খালি করা হয়েছে।',
      'routine_update',
      `সেকশন রুটিন খালি করা হয়েছে (${classId})`
    );
  };

  // Safe Slot Swap inside a section (validates teacher collision & Hindu room collision)
  const handleSwapSectionSlots = (
    classId: string,
    sectionId: string,
    dayA: DayOfWeek,
    periodA: number,
    dayB: DayOfWeek,
    periodB: number
  ): { ok: boolean; reason?: string } => {
    if (!canEdit) {
      return { ok: false, reason: 'অনুমতি নেই: শুধুমাত্র Active Admin রুটিন বদল করতে পারবেন।' };
    }
    const cls = data.classes.find(c => c.id === classId);
    if (!cls) return { ok: false, reason: 'শ্রেণি পাওয়া যায়নি।' };

    const validation = validateSectionSlotSwap({
      classes: data.classes,
      teachers: data.teachers,
      subjects: data.subjects,
      settings: data.settings,
      entries: data.entries,
      classId,
      sectionId,
      dayA,
      periodA,
      dayB,
      periodB,
    });
    if (!validation.ok) return validation;

    commitData(
      prev => {
        const updated = prev.entries.map(e => {
          if (e.classId === classId && e.sectionId === sectionId) {
            if (e.day === dayA && e.periodIndex === periodA) {
              return { ...e, day: dayB, periodIndex: periodB };
            }
            if (e.day === dayB && e.periodIndex === periodB) {
              return { ...e, day: dayA, periodIndex: periodA };
            }
          }
          return e;
        });
        return { ...prev, entries: updated };
      },
      `${dayA} (P${periodA}) ও ${dayB} (P${periodB}) সফলভাবে বদল হয়েছে।`,
      'routine_update',
      `স্লট বদল: ${cls.name} — ${dayA}(P${periodA}) ↔ ${dayB}(P${periodB})`
    );

    return { ok: true };
  };

  const handleUpdateTeachers = (updatedTeachers: Teacher[]) => {
    commitData(
      prev => {
        const syncedClasses = syncTeacherAssignmentsToClasses(
          prev.classes,
          updatedTeachers,
          prev.subjects,
          prev.teachers
        );
        return {
          ...prev,
          teachers: updatedTeachers,
          classes: syncedClasses,
        };
      },
      'শিক্ষকের তথ্য আপডেট হয়েছে।',
      'teacher_update',
      `শিক্ষক তালিকা আপডেট (${updatedTeachers.length} জন)`
    );
    if (updatedTeachers.length > 0 && !updatedTeachers.some(t => t.id === selectedTeacherId)) {
      setSelectedTeacherId(updatedTeachers[0].id);
    }
  };

  const handleUpdateClasses = (updatedClasses: SchoolClass[]) => {
    commitData(
      prev => {
        const syncedTeachers = syncClassesToTeachers(updatedClasses, prev.teachers);
        const classLookup = new Map(updatedClasses.map(c => [c.id, c]));

        // Track sections whose roomNumber changed so regular timetable entries stay synced
        const roomChangeMap = new Map<string, { oldRoom: string; newRoom: string | undefined }>();
        prev.classes.forEach(oldCls => {
          const newCls = classLookup.get(oldCls.id);
          if (!newCls) return;
          oldCls.sections.forEach(oldSec => {
            const newSec = newCls.sections.find(s => s.id === oldSec.id);
            if (!newSec) return;
            const oldR = (oldSec.roomNumber || '').trim();
            const newR = (newSec.roomNumber || '').trim();
            if (oldR !== newR) {
              roomChangeMap.set(`${oldCls.id}__${oldSec.id}`, {
                oldRoom: oldR,
                newRoom: newR || undefined,
              });
            }
          });
        });

        const filteredEntries = prev.entries
          .filter(e => {
            const cls = classLookup.get(e.classId);
            if (!cls) return false;
            if (!cls.sections.some(s => s.id === e.sectionId)) return false;
            if (!isSubjectSelectedForSection(cls, e.sectionId, e.subjectId)) return false;
            if (isSlotDismissed(cls, e.day, e.periodIndex, e.sectionId, prev.settings.workingDays)) return false;
            return true;
          })
          .map(e => {
            const roomChange = roomChangeMap.get(`${e.classId}__${e.sectionId}`);
            if (!roomChange) return e;
            // Preserve dedicated special rooms (Hindu combined Room 307 / Agriculture Room / custom lab)
            if (isHinduReligionSubject(e.subjectId, prev.subjects) && isHinduReligionRoom(e.room, prev.settings)) {
              return e;
            }
            if (isAgricultureSubject(e.subjectId, prev.subjects) && e.room === AGRICULTURE_ROOM) {
              return e;
            }
            const curRoom = (e.room || '').trim();
            if (!curRoom || curRoom === roomChange.oldRoom) {
              return { ...e, room: roomChange.newRoom };
            }
            return e;
          });

        const orderedClasses = updatedClasses.map(cls =>
          cls.numericGrade <= -1 || cls.id === 'cls-play' || cls.id === 'cls-nursery'
            ? cls
            : {
                ...cls,
                subjectRequirements: sortClassRequirementsForClass(cls, cls.subjectRequirements, prev.subjects),
                sections: cls.sections.map(sec =>
                  sec.selectedSubjectIds
                    ? { ...sec, selectedSubjectIds: sortSubjectIdsForClass(cls, sec.selectedSubjectIds, prev.subjects) }
                    : sec
                ),
              }
        );

        return {
          ...prev,
          classes: orderedClasses,
          teachers: syncedTeachers,
          entries: filteredEntries,
        };
      },
      'শ্রেণি ও সেকশন কনফিগারেশন আপডেট হয়েছে।',
      'class_update',
      `শ্রেণি ও সেকশন কনফিগারেশন আপডেট (${updatedClasses.length}টি শ্রেণি)`
    );
  };

  const handleUpdateSectionRoom = (classId: string, sectionId: string, roomNumber: string) => {
    const cleanRoom = roomNumber.trim().slice(0, 40);
    commitData(
      prev => {
        let oldRoom = '';
        const updatedClasses = prev.classes.map(cls => {
          if (cls.id !== classId) return cls;
          return {
            ...cls,
            sections: cls.sections.map(sec => {
              if (sec.id !== sectionId) return sec;
              oldRoom = (sec.roomNumber || '').trim();
              return { ...sec, roomNumber: cleanRoom || undefined };
            }),
          };
        });
        if (oldRoom === cleanRoom) return prev;
        const nextEntries = prev.entries.map(e => {
          if (e.classId !== classId || e.sectionId !== sectionId) return e;
          if (isHinduReligionSubject(e.subjectId, prev.subjects) && isHinduReligionRoom(e.room, prev.settings)) {
            return e;
          }
          if (isAgricultureSubject(e.subjectId, prev.subjects) && e.room === AGRICULTURE_ROOM) {
            return e;
          }
          const curRoom = (e.room || '').trim();
          if (!curRoom || curRoom === oldRoom) {
            return { ...e, room: cleanRoom || undefined };
          }
          return e;
        });
        return {
          ...prev,
          classes: updatedClasses,
          entries: nextEntries,
        };
      },
      cleanRoom ? `রুম নম্বর "${cleanRoom}" সংরক্ষিত হয়েছে।` : 'সেকশন রুম নম্বর আপডেট হয়েছে।',
      'class_update',
      `সেকশন রুম নম্বর আপডেট (${classId}/${sectionId} → ${cleanRoom || 'Standard'})`
    );
  };

  const handleUpdateSectionClassTeacher = (classId: string, sectionId: string, teacherId: string) => {
    const cleanTeacherId = teacherId.trim();
    commitData(
      prev => {
        let changed = false;
        const updatedClasses = prev.classes.map(cls => {
          if (cls.id !== classId) return cls;
          return {
            ...cls,
            sections: cls.sections.map(sec => {
              if (sec.id !== sectionId) return sec;
              const prevId = sec.classTeacherId || '';
              if (prevId === cleanTeacherId) return sec;
              changed = true;
              return { ...sec, classTeacherId: cleanTeacherId || undefined };
            }),
          };
        });
        if (!changed) return prev;
        return {
          ...prev,
          classes: updatedClasses,
        };
      },
      cleanTeacherId ? 'শ্রেণি শিক্ষক নির্ধারিত হয়েছে।' : 'শ্রেণি শিক্ষক অপসারণ করা হয়েছে।',
      'class_update',
      `শ্রেণি শিক্ষক নির্ধারণ (${classId}/${sectionId})`
    );
  };

  const handleUpdateSectionSubjects = (
    classId: string,
    sectionId: string,
    selectedSubjectIds: string[] | undefined,
    extraClassRequirements?: { subjectId: string; periodsPerWeek: number; assignedTeacherId?: string }[]
  ) => {
    commitData(prev => {
      const updatedClasses = prev.classes.map(cls => {
        if (cls.id !== classId) return cls;
        let nextReqs = [...cls.subjectRequirements];
        let siblingSeedIds: string[] | undefined;

        if (extraClassRequirements && extraClassRequirements.length > 0) {
          const existingIds = cls.subjectRequirements.map(r => r.subjectId);
          extraClassRequirements.forEach(extra => {
            if (!nextReqs.some(r => r.subjectId === extra.subjectId)) {
              nextReqs.push(extra);
              siblingSeedIds = existingIds;
            }
          });
        }

        const nextSections = cls.sections.map(sec => {
          if (sec.id === sectionId) {
            const activeIdsToEnable =
              selectedSubjectIds !== undefined
                ? selectedSubjectIds
                : nextReqs.map(r => r.subjectId);
            let nextConfigs = sec.subjectConfigs ? { ...sec.subjectConfigs } : undefined;
            let configsChanged = false;
            activeIdsToEnable.forEach(subId => {
              const cfg = nextConfigs?.[subId];
              const baseReq = nextReqs.find(r => r.subjectId === subId);
              const effPeriods =
                cfg?.periodsPerWeek !== undefined
                  ? cfg.periodsPerWeek
                  : baseReq?.periodsPerWeek ?? 0;
              if (effPeriods <= 0) {
                const restored =
                  baseReq && baseReq.periodsPerWeek > 0 ? baseReq.periodsPerWeek : 2;
                nextConfigs = {
                  ...(nextConfigs || {}),
                  [subId]: {
                    ...(cfg || {}),
                    periodsPerWeek: restored,
                  },
                };
                configsChanged = true;
              }
            });
            return {
              ...sec,
              selectedSubjectIds,
              ...(configsChanged && nextConfigs ? { subjectConfigs: nextConfigs } : {}),
            };
          }
          // Preserve sibling sections' previous default subjects when a new subject is added exclusively for another section
          if (siblingSeedIds && sec.selectedSubjectIds === undefined) {
            return { ...sec, selectedSubjectIds: [...siblingSeedIds] };
          }
          return sec;
        });

        return {
          ...cls,
          subjectRequirements: sortClassRequirementsForClass(cls, nextReqs, prev.subjects),
          sections: nextSections.map(sec =>
            sec.selectedSubjectIds
              ? { ...sec, selectedSubjectIds: sortSubjectIdsForClass(cls, sec.selectedSubjectIds, prev.subjects) }
              : sec
          ),
        };
      });

      const classLookup = new Map(updatedClasses.map(c => [c.id, c]));
      const filteredEntries = prev.entries.filter(e => {
        const cls = classLookup.get(e.classId);
        if (!cls) return false;
        return isSubjectSelectedForSection(cls, e.sectionId, e.subjectId);
      });

      const syncedTeachers = syncClassesToTeachers(updatedClasses, prev.teachers);

      return {
        ...prev,
        classes: updatedClasses,
        teachers: syncedTeachers,
        entries: filteredEntries,
      };
    }, 'সেকশন-ভিত্তিক বিষয় নির্বাচন সংরক্ষিত হয়েছে।', 'class_update', `সেকশন বিষয় নির্বাচন আপডেট (${classId})`);
  };

  // Strictly isolated section-level quota, teacher & fixed-period config updater (NEVER copies to sibling sections)
  const handleUpdateSectionSubjectConfig = (
    classId: string,
    sectionId: string,
    subjectId: string,
    patch: { periodsPerWeek?: number; assignedTeacherId?: string; fixedPeriodIndices?: number[] }
  ) => {
    commitData(prev => {
      const updatedClasses = prev.classes.map(cls => {
        if (cls.id !== classId) return cls;
        const baseReq = cls.subjectRequirements.find(r => r.subjectId === subjectId);
        return {
          ...cls,
          sections: cls.sections.map(sec => {
            if (sec.id !== sectionId) return sec;
            const prevConfigs = sec.subjectConfigs || {};
            const curCfg = prevConfigs[subjectId] || {};
            const nextPeriods =
              patch.periodsPerWeek !== undefined && Number.isFinite(patch.periodsPerWeek)
                ? Math.max(1, Math.min(12, Math.floor(patch.periodsPerWeek)))
                : curCfg.periodsPerWeek && curCfg.periodsPerWeek > 0
                ? curCfg.periodsPerWeek
                : baseReq?.periodsPerWeek && baseReq.periodsPerWeek > 0
                ? baseReq.periodsPerWeek
                : 4;
            const nextTeacherId =
              patch.assignedTeacherId !== undefined
                ? patch.assignedTeacherId
                : curCfg.assignedTeacherId;
            const hasFixedPatch = 'fixedPeriodIndices' in patch;
            const nextFixedPeriods = hasFixedPatch
              ? patch.fixedPeriodIndices
              : curCfg.fixedPeriodIndices;
            return {
              ...sec,
              subjectConfigs: {
                ...prevConfigs,
                [subjectId]: {
                  periodsPerWeek: nextPeriods,
                  assignedTeacherId: nextTeacherId,
                  ...(nextFixedPeriods !== undefined ? { fixedPeriodIndices: nextFixedPeriods } : {}),
                },
              },
            };
          }),
        };
      });

      const syncedTeachers = syncClassesToTeachers(updatedClasses, prev.teachers);
      return {
        ...prev,
        classes: updatedClasses,
        teachers: syncedTeachers,
      };
    }, 'সেকশন-ভিত্তিক বিষয়, শিক্ষক ও পিরিয়ড কনফিগারেশন সংরক্ষিত হয়েছে।', 'class_update', `সেকশন বিষয় কোটা/শিক্ষক/পিরিয়ড নির্ধারণ (${classId})`);
  };

  const handleDeleteGlobalSubject = (subjectId: string) => {
    commitData(prev => {
      const updatedSubjects = prev.subjects.filter(s => s.id !== subjectId);
      const updatedClasses = prev.classes.map(c => ({
        ...c,
        subjectRequirements: c.subjectRequirements.filter(r => r.subjectId !== subjectId),
      }));
      const updatedTeachers = prev.teachers.map(t => ({
        ...t,
        subjectIds: t.subjectIds.filter(id => id !== subjectId),
        assignedClassSections: t.assignedClassSections?.filter(a => a.subjectId !== subjectId),
      }));
      const updatedEntries = prev.entries.filter(e => e.subjectId !== subjectId);

      return {
        ...prev,
        subjects: updatedSubjects,
        classes: updatedClasses,
        teachers: updatedTeachers,
        entries: updatedEntries,
      };
    }, 'বিষয়টি সম্পূর্ণ ডেটাবেস থেকে মুছে ফেলা হয়েছে।', 'subject_update', `বিষয় অপসারণ (${subjectId})`);
  };

  const handleRemoveSubjectFromClass = (classId: string, subjectId: string) => {
    commitData(prev => {
      const updatedClasses = prev.classes.map(c => {
        if (c.id === classId) {
          return {
            ...c,
            subjectRequirements: c.subjectRequirements.filter(r => r.subjectId !== subjectId),
          };
        }
        return c;
      });
      const updatedTeachers = prev.teachers.map(t => ({
        ...t,
        assignedClassSections: t.assignedClassSections?.filter(
          a => !(a.classId === classId && a.subjectId === subjectId)
        ),
      }));
      const updatedEntries = prev.entries.filter(
        e => !(e.classId === classId && e.subjectId === subjectId)
      );

      return {
        ...prev,
        classes: updatedClasses,
        teachers: updatedTeachers,
        entries: updatedEntries,
      };
    }, 'শ্রেণি থেকে বিষয়টি সরানো হয়েছে।', 'subject_update', `শ্রেণি থেকে বিষয় সরানো হয়েছে (${classId})`);
  };

  const handleDeleteTeacher = (teacherId: string, removeAssignedEntries: boolean = true) => {
    if (!canEdit) return;
    saveRoutineSnapshot('শিক্ষক অপসারণের পূর্বে', latestDataRef.current);
    const remainingIds = latestDataRef.current.teachers
      .filter(t => t.id !== teacherId)
      .map(t => t.id);

    commitData(prev => {
      const remainingTeachers = prev.teachers.filter(t => t.id !== teacherId);
      const remainingEntries = removeAssignedEntries
        ? prev.entries.filter(e => e.teacherId !== teacherId)
        : prev.entries.map(e => (e.teacherId === teacherId ? { ...e, teacherId: '' } : e));
      const updatedClasses = prev.classes.map(c => ({
        ...c,
        blockTeacherIds: c.blockTeacherIds ? c.blockTeacherIds.filter(id => id !== teacherId) : undefined,
        sections: c.sections.map(sec =>
          sec.classTeacherId === teacherId ? { ...sec, classTeacherId: undefined } : sec
        ),
        subjectRequirements: c.subjectRequirements.map(req =>
          req.assignedTeacherId === teacherId ? { ...req, assignedTeacherId: undefined } : req
        ),
      }));
      return {
        ...prev,
        teachers: remainingTeachers,
        entries: remainingEntries,
        classes: updatedClasses,
      };
    }, 'শিক্ষকের তথ্য তালিকা থেকে সরানো হয়েছে।', 'teacher_update', `শিক্ষক তালিকা থেকে অপসারণ (${teacherId})`);

    setSelectedTeacherId(currentId => {
      if (currentId === teacherId) {
        return remainingIds[0] || '';
      }
      return currentId;
    });
  };

  const handleAutoGenerateSection = (classId: string, sectionId: string) => {
    if (!canEdit) return;
    saveRoutineSnapshot(`সেকশন অটো-রুটিনের পূর্বে (${classId})`, latestDataRef.current);
    const result = generateSmartTimetable(
      data.classes,
      data.teachers,
      data.settings.workingDays,
      data.settings.periodTimings,
      data.entries,
      {
        scope: 'section',
        targetClassId: classId,
        targetSectionId: sectionId,
        preserveLockedEntries: false,
        maxConsecutiveLimit: 2,
      },
      data.subjects,
      data.settings
    );
    const notice =
      result.stats.unassignedPeriods > 0
        ? `সতর্কতা: সেকশন রুটিনে ${result.stats.unassignedPeriods}টি পিরিয়ড বরাদ্দ করা যায়নি (Audit দেখুন)।`
        : 'সেকশন রুটিন শতভাগ পূর্ণভাবে অটো-ফিল সম্পন্ন হয়েছে।';
    commitData(
      prev => ({ ...prev, entries: result.entries }),
      notice,
      'routine_generate',
      `সেকশন অটো-রুটিন তৈরি (${classId})`
    );
  };

  const handleAutoGenerateClass = (classId: string) => {
    if (!canEdit) return;
    saveRoutineSnapshot(`শ্রেণি অটো-রুটিনের পূর্বে (${classId})`, latestDataRef.current);
    const result = generateSmartTimetable(
      data.classes,
      data.teachers,
      data.settings.workingDays,
      data.settings.periodTimings,
      data.entries,
      {
        scope: 'class',
        targetClassId: classId,
        preserveLockedEntries: false,
        maxConsecutiveLimit: 2,
      },
      data.subjects,
      data.settings
    );
    const notice =
      result.stats.unassignedPeriods > 0
        ? `সতর্কতা: এই শ্রেণিতে ${result.stats.unassignedPeriods}টি পিরিয়ড বরাদ্দ বাকি রয়েছে (Audit দেখুন)।`
        : 'সম্পূর্ণ শ্রেণির রুটিন শতভাগ পূর্ণভাবে অটো-ফিল সম্পন্ন হয়েছে।';
    commitData(
      prev => ({ ...prev, entries: result.entries }),
      notice,
      'routine_generate',
      `শ্রেণি অটো-রুটিন তৈরি (${classId})`
    );
  };

  const handleExecuteGenerate = (options: GenerationOptions): GenerationResult => {
    if (!canEdit) {
      throw new Error('অনুমতি নেই: শুধুমাত্র Active Admin বা Super Admin রুটিন তৈরি করতে পারবেন।');
    }
    saveRoutineSnapshot(`অটো-জেনারেশনের পূর্বে (${options.scope})`, latestDataRef.current);
    const result = generateSmartTimetable(
      data.classes,
      data.teachers,
      data.settings.workingDays,
      data.settings.periodTimings,
      data.entries,
      options,
      data.subjects,
      data.settings
    );
    const notice =
      result.verification?.finalCompletionStatus === 'complete'
        ? 'Routine Successfully Generated — শূন্য কনফ্লিক্ট ও শূন্য বাকি ক্লাস।'
        : `অটো-জেনারেটর সম্পন্ন (${result.stats.unassignedPeriods}টি অনির্ধারিত পিরিয়ড/নোটিশ রয়েছে)।`;
    commitData(
      prev => ({ ...prev, entries: result.entries }),
      notice,
      'routine_generate',
      `অটো-জেনারেটর চালানো হয়েছে (${options.scope})`
    );
    return result;
  };

  const handleAutoFixRoutine = (): GenerationResult => {
    if (!canEdit) {
      throw new Error('অনুমতি নেই: শুধুমাত্র Active Admin বা Super Admin Auto Fix চালাতে পারবেন।');
    }
    saveRoutineSnapshot('Auto Fix-এর পূর্বে ব্যাকআপ', latestDataRef.current);
    const result = autoFixRoutine(
      data.classes,
      data.teachers,
      data.settings.workingDays,
      data.settings.periodTimings,
      data.entries,
      data.settings,
      data.subjects
    );
    const allPass = result.verification?.finalValidation?.allPassed ?? result.success;
    const notice = allPass
      ? 'Auto Fix সফল: সকল কনফ্লিক্ট, শিক্ষক/রুম সমস্যা ও বাকি ক্লাস সমাধান হয়েছে!'
      : `Auto Fix সম্পন্ন (${result.stats.unassignedPeriods}টি অনির্ধারিত ক্লাস/সতর্কতা বাকি — বিস্তারিত Audit-এ দেখুন)।`;
    commitData(
      prev => ({ ...prev, entries: result.entries }),
      notice,
      'routine_autofix',
      'রুটিন কনফ্লিক্ট Auto Fix সম্পন্ন'
    );
    return result;
  };

  const handleResetToDefaults = () => {
    if (!canEdit) return;
    saveRoutineSnapshot('ফ্যাক্টরি রিসেটের পূর্বে ব্যাকআপ', latestDataRef.current);
    const fresh = resetToDefaults();
    commitData(() => fresh, 'ডিফল্ট রুটিন পুনরায় লোড হয়েছে।', 'routine_reset', 'রুটিন ডিফল্ট অবস্থায় রিসেট করা হয়েছে');
    setSelectedClassId(fresh.classes[7]?.id || fresh.classes[0].id);
    setSelectedSectionId(fresh.classes[7]?.sections[0]?.id || fresh.classes[0].sections[0].id);
    setSelectedTeacherId(fresh.teachers[0].id);
  };

  const handleApplyImport = (
    importedClasses: SchoolClass[],
    importedTeachers: Teacher[],
    importedSubjects: Subject[],
    importedEntries: TimetableEntry[],
    mode: 'merge' | 'replace',
    newSchoolName?: string
  ) => {
    if (!canEdit) return;
    saveRoutineSnapshot(`ফাইল ইম্পোর্টের পূর্বে (${mode})`, latestDataRef.current);
    commitData(prev => {
      const updatedSettings =
        newSchoolName && newSchoolName.trim()
          ? { ...prev.settings, schoolName: newSchoolName.trim() }
          : prev.settings;

      if (mode === 'replace') {
        return {
          classes: importedClasses,
          teachers: importedTeachers,
          subjects: importedSubjects,
          entries: importedEntries,
          settings: updatedSettings,
        };
      }
      const existingKeys = new Set(
        importedEntries.map(e => `${e.classId}_${e.sectionId}_${e.day}_${e.periodIndex}`)
      );
      const kept = prev.entries.filter(
        e => !existingKeys.has(`${e.classId}_${e.sectionId}_${e.day}_${e.periodIndex}`)
      );
      return {
        classes: importedClasses,
        teachers: importedTeachers,
        subjects: importedSubjects,
        entries: [...kept, ...importedEntries],
        settings: updatedSettings,
      };
    }, 'ফাইল থেকে রুটিন ডেটা সফলভাবে যুক্ত হয়েছে।', 'routine_import', `ফাইল ইম্পোর্ট (${mode}, ${importedEntries.length} স্লট)`);

    if (importedClasses.length > 0) {
      setSelectedClassId(importedClasses[0].id);
      if (importedClasses[0].sections[0]) {
        setSelectedSectionId(importedClasses[0].sections[0].id);
      }
    }
    if (importedTeachers.length > 0) {
      setSelectedTeacherId(importedTeachers[0].id);
    }
  };

  const handleImportBackup = (newState: AppState) => {
    if (!canEdit) return;
    saveRoutineSnapshot('ব্যাকআপ রিস্টোরের পূর্বে', latestDataRef.current);
    commitData(() => newState, 'ব্যাকআপ ডেটা রিস্টোর সম্পন্ন হয়েছে।', 'routine_import', 'JSON ব্যাকআপ রিস্টোর করা হয়েছে');
    if (newState.classes[0]) setSelectedClassId(newState.classes[0].id);
    if (newState.teachers[0]) setSelectedTeacherId(newState.teachers[0].id);
  };

  const handleRestoreSnapshot = (snapshot: RoutineSnapshot) => {
    if (!canEdit || !snapshot?.state) return;
    saveRoutineSnapshot(`রিস্টোরের পূর্বে (${snapshot.label})`, latestDataRef.current);
    const restored: AppState = {
      classes: snapshot.state.classes,
      teachers: snapshot.state.teachers,
      subjects: snapshot.state.subjects,
      settings: snapshot.state.settings,
      entries: snapshot.state.entries,
    };
    commitData(
      () => restored,
      `স্ন্যাপশট "${snapshot.label}" সফলভাবে রিস্টোর হয়েছে।`,
      'routine_import',
      `স্ন্যাপশট রিস্টোর: ${snapshot.label}`
    );
    if (restored.classes[0]) {
      setSelectedClassId(restored.classes[0].id);
      if (restored.classes[0].sections[0]) {
        setSelectedSectionId(restored.classes[0].sections[0].id);
      }
    }
    if (restored.teachers[0]) {
      setSelectedTeacherId(restored.teachers[0].id);
    }
  };

  const handleApplyGlobalWorkloadLimits = (dailyMax: number, workingDaysCount: number) => {
    if (!canEdit) return;
    const clampedDaily = Math.max(1, Math.min(8, Math.round(dailyMax)));
    const clampedDays = Math.max(1, Math.min(6, Math.round(workingDaysCount)));
    saveRoutineSnapshot('গ্লোবাল ওয়ার্কলোড নীতি পরিবর্তনের পূর্বে', latestDataRef.current);
    commitData(
      prev => ({
        ...prev,
        settings: {
          ...prev.settings,
          defaultMaxDailyPeriods: clampedDaily,
          defaultMaxWorkingDays: clampedDays,
        },
        teachers: prev.teachers.map(t =>
          t.isBlockTeacher
            ? t
            : {
                ...t,
                maxDailyPeriods: clampedDaily,
                maxWorkingDays: clampedDays,
              }
        ),
      }),
      `সকল নিয়মিত শিক্ষকের দৈনিক সীমা (${clampedDaily}) ও কর্মদিবস সীমা (${clampedDays} দিন) প্রয়োগ হয়েছে।`,
      'settings_update',
      `গ্লোবাল শিক্ষক লোড সীমা আপডেট: দৈনিক ${clampedDaily}, সপ্তাহে ${clampedDays} দিন`
    );
  };

  // RBAC-guarded Proxy Log & Daily Absence handlers
  const handleSaveProxyLog = async (log: ProxyLogEntry, isNew: boolean) => {
    if (!canEdit || !email) {
      showNotice('অনুমতি নেই: প্রক্সি লগ সংরক্ষণ করতে Active Admin বা Super Admin হতে হবে।');
      return;
    }
    if (log.status !== 'cancelled') {
      const existingSameDay = proxyLogs.find(
        p =>
          p.id !== log.id &&
          p.status !== 'cancelled' &&
          p.proxyTeacherId === log.proxyTeacherId &&
          p.date === log.date
      );
      if (existingSameDay) {
        showNotice(
          `নিয়ম লঙ্ঘন: ${log.proxyTeacherName}-কে ${log.date} তারিখে ইতোমধ্যেই ১টি প্রক্সি ক্লাস (${existingSameDay.className}, ${existingSameDay.periodLabel}) দেওয়া আছে। দিনে ১টির বেশি প্রক্সি দেওয়া যাবে না।`
        );
        return;
      }
    }
    setProxyLogs(prev => {
      const next = isNew ? [log, ...prev] : prev.map(p => (p.id === log.id ? log : p));
      saveStoredProxyLogs(next);
      return next;
    });
    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    try {
      await saveProxyLogToCloud({
        log,
        isNew,
        actorEmail: email,
        actorName: displayName,
        actorRole,
      });
      showNotice(`প্রক্সি বরাদ্দ সংরক্ষিত: ${log.className} (${log.periodLabel}) → ${log.proxyTeacherName}`);
    } catch (err) {
      console.error('Failed to save proxy log:', err);
      showNotice('প্রক্সি লগ ক্লাউডে সংরক্ষণ করতে সমস্যা হয়েছে।');
    }
  };

  const handleSaveMultipleProxyLogs = async (items: { log: ProxyLogEntry; isNew: boolean }[]) => {
    if (!canEdit || !email) {
      showNotice('অনুমতি নেই: প্রক্সি লগ সংরক্ষণ করতে Active Admin বা Super Admin হতে হবে।');
      return;
    }
    const activeKeySet = new Set(
      proxyLogs
        .filter(p => p.status !== 'cancelled')
        .map(p => `${p.proxyTeacherId}__${p.date}`)
    );
    const validItems: { log: ProxyLogEntry; isNew: boolean }[] = [];
    const skippedNames: string[] = [];

    for (const item of items) {
      if (item.log.status !== 'cancelled') {
        const key = `${item.log.proxyTeacherId}__${item.log.date}`;
        const updatingSameTeacher = proxyLogs.some(
          p =>
            p.id === item.log.id &&
            p.status !== 'cancelled' &&
            p.proxyTeacherId === item.log.proxyTeacherId &&
            p.date === item.log.date
        );
        if (!updatingSameTeacher && activeKeySet.has(key)) {
          skippedNames.push(item.log.proxyTeacherName);
          continue;
        }
        activeKeySet.add(key);
      }
      validItems.push(item);
    }

    if (validItems.length === 0) {
      showNotice(
        `নিয়ম লঙ্ঘন: ${skippedNames[0] || 'নির্বাচিত শিক্ষক'} আজ ইতোমধ্যেই ১টি প্রক্সি ক্লাস পেয়েছেন। দিনে ১টির বেশি প্রক্সি দেওয়া যাবে না।`
      );
      return;
    }

    setProxyLogs(prev => {
      const byId = new Map(prev.map(p => [p.id, p]));
      for (const item of validItems) {
        byId.set(item.log.id, item.log);
      }
      const next = Array.from(byId.values());
      saveStoredProxyLogs(next);
      return next;
    });
    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    try {
      for (const item of validItems) {
        await saveProxyLogToCloud({
          log: item.log,
          isNew: item.isNew,
          actorEmail: email,
          actorName: displayName,
          actorRole,
        });
      }
      showNotice(
        skippedNames.length > 0
          ? `${validItems.length}টি প্রক্সি সংরক্ষিত হয়েছে (দিনে ১টির বেশি সীমায় ${skippedNames.length}টি বাদ)।`
          : `${validItems.length}টি প্রক্সি ক্লাস সফলভাবে লগে সংরক্ষিত হয়েছে।`
      );
    } catch (err) {
      console.error('Batch proxy save error:', err);
      showNotice('প্রক্সি ব্যাচ সংরক্ষণে আংশিক সমস্যা হয়েছে।');
    }
  };

  const handleUpdateProxyStatus = async (
    logId: string,
    status: ProxyLogStatus,
    summary: string
  ) => {
    if (!canEdit || !email) {
      showNotice('অনুমতি নেই: প্রক্সি স্ট্যাটাস পরিবর্তন করতে পারবেন না।');
      return;
    }
    if (status !== 'cancelled') {
      const targetLog = proxyLogs.find(p => p.id === logId);
      if (targetLog) {
        const conflictSameDay = proxyLogs.find(
          p =>
            p.id !== logId &&
            p.status !== 'cancelled' &&
            p.proxyTeacherId === targetLog.proxyTeacherId &&
            p.date === targetLog.date
        );
        if (conflictSameDay) {
          showNotice(
            `নিয়ম লঙ্ঘন: ${targetLog.proxyTeacherName}-এর ${targetLog.date} তারিখে ইতোমধ্যেই আরেকটি সক্রিয় প্রক্সি (${conflictSameDay.className}, ${conflictSameDay.periodLabel}) রয়েছে। দিনে ১টির বেশি প্রক্সি সক্রিয় রাখা যাবে না।`
          );
          return;
        }
      }
    }
    setProxyLogs(prev => {
      const next = prev.map(p =>
        p.id === logId ? { ...p, status, updatedAt: new Date().toISOString() } : p
      );
      saveStoredProxyLogs(next);
      return next;
    });
    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    try {
      await updateProxyLogStatusInCloud({
        logId,
        status,
        summary,
        actorEmail: email,
        actorName: displayName,
        actorRole,
      });
      showNotice('প্রক্সি স্ট্যাটাস আপডেট হয়েছে।');
    } catch (err) {
      console.error('Failed to update proxy status:', err);
      showNotice('প্রক্সি স্ট্যাটাস ক্লাউডে আপডেট করতে সমস্যা হয়েছে।');
    }
  };

  const handleUpdateProxyAcceptance = async (
    logIds: string | string[],
    acceptanceStatus: ProxyAcceptanceStatus,
    summary: string,
    acceptanceNote?: string
  ) => {
    if (!canEdit || !email) {
      showNotice('অনুমতি নেই: প্রক্সি সম্মতি স্ট্যাটাস পরিবর্তন করতে পারবেন না।');
      return;
    }
    const ids = Array.from(new Set(Array.isArray(logIds) ? logIds : [logIds])).filter(Boolean);
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const nowIso = new Date().toISOString();
    setProxyLogs(prev => {
      const next = prev.map(p =>
        idSet.has(p.id)
          ? {
              ...p,
              acceptanceStatus,
              acceptedAt: nowIso,
              ...(acceptanceNote !== undefined ? { acceptanceNote } : {}),
              updatedAt: nowIso,
            }
          : p
      );
      saveStoredProxyLogs(next);
      return next;
    });
    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    try {
      await updateProxyAcceptanceBatchInCloud({
        logIds: ids,
        acceptanceStatus,
        acceptedAt: nowIso,
        acceptanceNote,
        summary,
        actorEmail: email,
        actorName: displayName,
        actorRole,
      });
      const label =
        acceptanceStatus === 'accepted'
          ? 'সম্মত (Accepted)'
          : acceptanceStatus === 'declined'
          ? 'অসম্মত (Declined)'
          : 'অপেক্ষমাণ (Pending)';
      showNotice(`প্রক্সি সম্মতি আপডেট: ${label}`);
    } catch (err) {
      console.error('Failed to update proxy acceptance:', err);
      showNotice('প্রক্সি সম্মতি ক্লাউডে সংরক্ষণ করতে সমস্যা হয়েছে।');
    }
  };

  const handleMarkProxyWhatsAppDispatched = async (logIds: string[], summary: string) => {
    if (!canEdit || !email || logIds.length === 0) return;
    const uniqueIds = Array.from(new Set(logIds));
    const idSet = new Set(uniqueIds);
    const nowIso = new Date().toISOString();
    const updates: { logId: string; sentCount: number }[] = [];

    setProxyLogs(prev => {
      const next = prev.map(p => {
        if (!idSet.has(p.id)) return p;
        const nextCount = Math.min(100, (p.whatsappSentCount || 0) + 1);
        updates.push({ logId: p.id, sentCount: nextCount });
        return {
          ...p,
          whatsappSentAt: nowIso,
          whatsappSentCount: nextCount,
          updatedAt: nowIso,
        };
      });
      saveStoredProxyLogs(next);
      return next;
    });

    if (updates.length === 0) return;
    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    try {
      await markProxyWhatsAppDispatchedInCloud({
        updates,
        sentAt: nowIso,
        summary,
        actorEmail: email,
        actorName: displayName,
        actorRole,
      });
    } catch (err) {
      console.error('Failed to record WhatsApp dispatch:', err);
    }
  };

  const handleDeleteProxyLog = async (logId: string, summary: string) => {
    if (!canEdit || !email) {
      showNotice('অনুমতি নেই: প্রক্সি লগ মুছতে পারবেন না।');
      return;
    }
    setProxyLogs(prev => {
      const next = prev.filter(p => p.id !== logId);
      saveStoredProxyLogs(next);
      return next;
    });
    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    try {
      await deleteProxyLogFromCloud({
        logId,
        summary,
        actorEmail: email,
        actorName: displayName,
        actorRole,
      });
      showNotice('প্রক্সি লগটি মুছে ফেলা হয়েছে।');
    } catch (err) {
      console.error('Failed to delete proxy log:', err);
      showNotice('প্রক্সি লগ ক্লাউড থেকে মুছতে সমস্যা হয়েছে।');
    }
  };

  const handleSaveDailyAbsences = async (
    date: string,
    day: DayOfWeek,
    absentTeacherIds: string[]
  ) => {
    if (!canEdit || !email) return;
    const record: DailyAbsenceRecord = {
      id: date,
      date,
      day,
      absentTeacherIds,
      updatedAt: new Date().toISOString(),
      updatedByEmail: email,
      updatedByName: displayName,
    };
    setDailyAbsences(prev => {
      const next = { ...prev, [date]: record };
      saveStoredDailyAbsences(next);
      return next;
    });
    try {
      await saveDailyAbsenceToCloud({
        date,
        day,
        absentTeacherIds,
        actorEmail: email,
        actorName: displayName,
      });
    } catch (err) {
      console.error('Failed to save daily absences:', err);
    }
  };

  const upsertLocalAnnualPlan = (nextPlan: AnnualSubjectPlan) => {
    setAnnualPlans(prev => {
      const idx = prev.findIndex(p => p.id === nextPlan.id);
      const next = idx >= 0 ? prev.map((p, i) => (i === idx ? nextPlan : p)) : [nextPlan, ...prev];
      saveStoredAnnualPlans(next);
      return next;
    });
  };

  const handleSaveAnnualPlan = async (plan: AnnualSubjectPlan, summary: string) => {
    if (!canEdit || !email || !firebaseUser) {
      showNotice('অনুমতি নেই: শুধুমাত্র অনুমোদিত Admin বার্ষিক সিলেবাস পরিবর্তন করতে পারবেন।');
      return;
    }
    const existingBefore = annualPlans.find(p => p.id === plan.id);
    upsertLocalAnnualPlan(plan);
    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    try {
      await saveAnnualPlanToCloud({
        plan,
        actorUid: firebaseUser.uid,
        actorEmail: email,
        actorName: displayName,
        actorRole,
        summary,
      });
      pushAnnualPlanHistory(
        summary.slice(0, 60),
        existingBefore ? [existingBefore] : [],
        [plan],
        existingBefore ? [] : [plan.id]
      );
      showNotice('বার্ষিক পরিকল্পনা ক্লাউডে সংরক্ষিত হয়েছে।');
    } catch (err) {
      console.error('Failed to save annual plan:', err);
      showNotice('বার্ষিক পরিকল্পনা সংরক্ষণে সমস্যা হয়েছে।');
    }
  };

  const handleUploadLessonPlanFile = async (params: {
    plan: AnnualSubjectPlan;
    fileMeta: LessonPlanFileMeta;
    dataBase64: string;
    summary: string;
  }) => {
    if (!canEdit || !email || !firebaseUser) {
      showNotice('অনুমতি নেই: ফাইল আপলোড করতে Admin লগইন প্রয়োজন।');
      return;
    }
    const existingBefore = annualPlans.find(p => p.id === params.plan.id);
    const updatedPlan: AnnualSubjectPlan = {
      ...params.plan,
      fileRefs: [params.fileMeta, ...(params.plan.fileRefs || []).filter(r => r.id !== params.fileMeta.id)],
      updatedAt: new Date().toISOString(),
      updatedByUid: firebaseUser.uid,
      updatedByName: displayName,
    };
    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    await uploadLessonPlanFileToCloud({
      plan: params.plan,
      fileMeta: params.fileMeta,
      dataBase64: params.dataBase64,
      actorUid: firebaseUser.uid,
      actorEmail: email,
      actorName: displayName,
      actorRole,
      summary: params.summary,
    });
    upsertLocalAnnualPlan(updatedPlan);
    pushAnnualPlanHistory(
      `"${params.fileMeta.fileName}" upload`,
      existingBefore ? [existingBefore] : [],
      [updatedPlan],
      existingBefore ? [] : [updatedPlan.id]
    );
    showNotice(`লেসন প্ল্যান "${params.fileMeta.fileName}" আপলোড সম্পন্ন হয়েছে।`);
  };

  const handleDownloadLessonPlanFile = async (fileMeta: LessonPlanFileMeta) => {
    try {
      const docData = await fetchLessonPlanFileFromCloud(fileMeta.id);
      if (!docData || !docData.dataBase64) {
        showNotice('লেসন প্ল্যান ফাইলটি সার্ভারে পাওয়া যায়নি।');
        return;
      }
      const bytes = base64ToUint8Array(docData.dataBase64);
      const blob = new Blob([bytes as BlobPart], { type: fileMeta.mimeType });
      saveAs(blob, fileMeta.fileName);
    } catch (err) {
      console.error('Failed to download lesson plan file:', err);
      showNotice('ফাইল ডাউনলোড করতে সমস্যা হয়েছে।');
    }
  };

  const handleDeleteLessonPlanFile = async (
    plan: AnnualSubjectPlan,
    fileMeta: LessonPlanFileMeta,
    summary: string
  ) => {
    if (!canEdit || !email || !firebaseUser) {
      showNotice('অনুমতি নেই: ফাইল মুছতে পারবেন না।');
      return;
    }
    const updatedPlan: AnnualSubjectPlan = {
      ...plan,
      fileRefs: (plan.fileRefs || []).filter(f => f.id !== fileMeta.id),
      updatedAt: new Date().toISOString(),
      updatedByUid: firebaseUser.uid,
      updatedByName: displayName,
    };
    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    try {
      await deleteLessonPlanFileFromCloud({
        plan,
        fileId: fileMeta.id,
        actorUid: firebaseUser.uid,
        actorEmail: email,
        actorName: displayName,
        actorRole,
        summary,
      });
      upsertLocalAnnualPlan(updatedPlan);
      pushAnnualPlanHistory(
        `"${fileMeta.fileName}" delete`,
        [plan],
        [updatedPlan],
        []
      );
      showNotice(`"${fileMeta.fileName}" মুছে ফেলা হয়েছে।`);
    } catch (err) {
      console.error('Failed to delete lesson plan file:', err);
      showNotice('ফাইল মুছতে সমস্যা হয়েছে।');
    }
  };

  const upsertLocalLessonPlan = (nextPlan: LessonPlanEntry) => {
    setLessonPlans(prev => {
      const idx = prev.findIndex(p => p.id === nextPlan.id);
      const next = idx >= 0 ? prev.map((p, i) => (i === idx ? nextPlan : p)) : [...prev, nextPlan];
      saveStoredLessonPlans(next);
      return next;
    });
  };

  const handleSaveLessonPlan = async (
    plan: LessonPlanEntry,
    isNew: boolean,
    summary: string
  ) => {
    if (!canEdit || !email || !firebaseUser) {
      showNotice('অনুমতি নেই: শুধুমাত্র অনুমোদিত Admin লেসন প্ল্যান পরিবর্তন করতে পারবেন।');
      return;
    }
    const beforeList = [...lessonPlans];
    const afterList = (() => {
      const idx = beforeList.findIndex(p => p.id === plan.id);
      return idx >= 0
        ? beforeList.map((p, i) => (i === idx ? plan : p))
        : [...beforeList, plan];
    })();
    upsertLocalLessonPlan(plan);
    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    try {
      await saveLessonPlanToCloud({
        plan,
        actorUid: firebaseUser.uid,
        actorEmail: email,
        actorName: displayName,
        actorRole,
        summary,
      });
      pushLessonPlanHistory(
        isNew ? `Add "${plan.chapterTitle}"` : `Edit "${plan.chapterTitle}"`,
        beforeList,
        afterList
      );
      showNotice(isNew ? 'নতুন লেসন প্ল্যান যুক্ত হয়েছে।' : 'লেসন প্ল্যান আপডেট হয়েছে।');
    } catch (err) {
      console.error('Failed to save lesson plan:', err);
      showNotice('লেসন প্ল্যান ক্লাউডে সংরক্ষণ করতে সমস্যা হয়েছে।');
      throw err;
    }
  };

  const handleQuickToggleLessonPlanStatus = async (
    plan: LessonPlanEntry,
    nextStatus: LessonPlanStatus
  ) => {
    if (!canEdit || !email || !firebaseUser) {
      showNotice('অনুমতি নেই: স্ট্যাটাস পরিবর্তনের জন্য Admin লগইন প্রয়োজন।');
      return;
    }
    const beforeList = [...lessonPlans];
    const prevStatus = plan.status;
    const updatedItem: LessonPlanEntry = {
      ...plan,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
      updatedByUid: firebaseUser.uid,
      updatedByName: displayName,
    };
    const afterList = beforeList.map(p => (p.id === plan.id ? updatedItem : p));
    upsertLocalLessonPlan(updatedItem);
    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    try {
      await updateLessonPlanStatusInCloud({
        planId: plan.id,
        status: nextStatus,
        actorUid: firebaseUser.uid,
        actorEmail: email,
        actorName: displayName,
        actorRole,
        summary: `Lesson Plan (${plan.className} · ${plan.subject}): "${plan.chapterTitle}" → ${nextStatus}`,
      });
      pushLessonPlanHistory(`Status → ${nextStatus}`, beforeList, afterList);
      showNotice(`স্ট্যাটাস "${nextStatus}" হিসেবে আপডেট হয়েছে।`);
    } catch (err) {
      upsertLocalLessonPlan({ ...plan, status: prevStatus });
      console.error('Failed to update lesson plan status:', err);
      showNotice('স্ট্যাটাস আপডেট করতে সমস্যা হয়েছে।');
    }
  };

  const handleDeleteLessonPlan = async (plan: LessonPlanEntry) => {
    if (!canEdit || !email || !firebaseUser) {
      showNotice('অনুমতি নেই: লেসন প্ল্যান মুছতে Admin লগইন প্রয়োজন।');
      return;
    }
    const beforeList = [...lessonPlans];
    const afterList = beforeList.filter(p => p.id !== plan.id);
    setLessonPlans(afterList);
    saveStoredLessonPlans(afterList);
    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    try {
      await deleteLessonPlanFromCloud({
        planId: plan.id,
        actorEmail: email,
        actorName: displayName,
        actorRole,
        summary: `Lesson Plan Delete (${plan.className} · ${plan.subject}): ${plan.chapterTitle}`,
      });
      pushLessonPlanHistory(`Delete "${plan.chapterTitle}"`, beforeList, afterList);
      showNotice(`"${plan.chapterTitle}" মুছে ফেলা হয়েছে।`);
    } catch (err) {
      upsertLocalLessonPlan(plan);
      console.error('Failed to delete lesson plan:', err);
      showNotice('লেসন প্ল্যান মুছতে সমস্যা হয়েছে।');
    }
  };

  const handleBulkImportLessonPlans = async (plans: LessonPlanEntry[]) => {
    if (!canEdit || !email || !firebaseUser) {
      showNotice('অনুমতি নেই: বাল্ক ইমপোর্ট করতে Admin লগইন প্রয়োজন।');
      return;
    }
    const beforeList = [...lessonPlans];
    const byId = new Map<string, LessonPlanEntry>();
    beforeList.forEach(p => byId.set(p.id, p));
    plans.forEach(p => byId.set(p.id, p));
    const afterList = Array.from(byId.values());
    setLessonPlans(afterList);
    saveStoredLessonPlans(afterList);
    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    try {
      await bulkImportLessonPlansToCloud({
        plans,
        actorUid: firebaseUser.uid,
        actorEmail: email,
        actorName: displayName,
        actorRole,
      });
      pushLessonPlanHistory(`Bulk Import (${plans.length} rows)`, beforeList, afterList);
      showNotice(`${plans.length}টি লেসন প্ল্যান এন্ট্রি সফলভাবে আপলোড হয়েছে।`);
    } catch (err) {
      console.error('Failed to bulk import lesson plans:', err);
      showNotice('বাল্ক ইমপোর্ট ক্লাউডে সংরক্ষণ করতে সমস্যা হয়েছে।');
    }
  };

  const handleSaveAcademicCalendar = async (
    nextCalendar: AcademicCalendarDoc,
    summary: string
  ) => {
    if (!canEdit || !email || !firebaseUser) {
      showNotice('অনুমতি নেই: শুধুমাত্র অনুমোদিত Admin একাডেমিক ক্যালেন্ডার পরিবর্তন করতে পারবেন।');
      return;
    }
    const yearKey = resolveCalendarYearKey(
      nextCalendar.academicYear || nextCalendar.id || selectedCalendarYear
    );
    const normalizedCalendar: AcademicCalendarDoc = {
      ...nextCalendar,
      id: yearKey,
      academicYear: yearKey,
    };
    const prevCalendar = academicCalendarsByYear[yearKey];
    setAcademicCalendarsByYear(prev => ({
      ...prev,
      [yearKey]: normalizedCalendar,
    }));
    saveStoredAcademicCalendar(normalizedCalendar);
    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
    try {
      await saveAcademicCalendarToCloud({
        calendar: normalizedCalendar,
        actorUid: firebaseUser.uid,
        actorEmail: email,
        actorName: displayName,
        actorRole,
        summary,
      });
      pushCalendarHistory(yearKey, summary.slice(0, 65), prevCalendar, normalizedCalendar);
    } catch (err) {
      setAcademicCalendarsByYear(prev => ({
        ...prev,
        [yearKey]: prevCalendar,
      }));
      saveStoredAcademicCalendar(prevCalendar);
      console.error('Failed to save academic calendar:', err);
      showNotice('একাডেমিক ক্যালেন্ডার ক্লাউডে সংরক্ষণ করতে সমস্যা হয়েছে।');
    }
  };

  const handleSyncAllAnnualPlansWithOffDays = async (
    offDates: string[],
    calendarOverridesOverride?: Record<string, AcademicCalendarDayOverride>
  ): Promise<number> => {
    if (!canEdit || !email || !firebaseUser) {
      showNotice('অনুমতি নেই: লেসন প্ল্যান সিঙ্ক করতে Admin লগইন প্রয়োজন।');
      return 0;
    }
    const activeYear = selectedCalendarYear;
    const activeCal = academicCalendarsByYear[activeYear];
    const effectiveOverrides = calendarOverridesOverride ?? activeCal.customOverrides;
    const updatedList: AnnualSubjectPlan[] = [];
    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';

    for (const plan of annualPlans) {
      if (resolveCalendarYearKey(plan.academicYear) !== activeYear) continue;
      const { updatedPlan, changed } = syncAnnualPlanDatesWithRoutine({
        plan,
        workingDays: data.settings.workingDays,
        entries: data.entries,
        offDates,
        calendarOverrides: effectiveOverrides,
        academicYearFallback: activeYear,
        classes: data.classes,
        syncPlannedTotal: true,
      });
      if (changed) {
        const nextPlan: AnnualSubjectPlan = {
          ...updatedPlan,
          updatedAt: new Date().toISOString(),
          updatedByUid: firebaseUser.uid,
          updatedByName: displayName,
        };
        updatedList.push(nextPlan);
        upsertLocalAnnualPlan(nextPlan);
        try {
          await saveAnnualPlanToCloud({
            plan: nextPlan,
            actorUid: firebaseUser.uid,
            actorEmail: email,
            actorName: displayName,
            actorRole,
            summary: `রুটিন ও ক্যালেন্ডার সিঙ্ক (${plan.classId}/${plan.subjectId}): মোট ক্লাস ও তারিখ পুনঃবিন্যাস`,
          });
        } catch (err) {
          console.error('Failed to sync plan off-days:', err);
        }
      }
    }

    if (updatedList.length > 0) {
      showNotice(`${updatedList.length}টি বিষয়ের লেসন প্ল্যানের তারিখ ও ক্লাস সংখ্যা ক্যালেন্ডার অনুযায়ী সিঙ্ক হয়েছে।`);
    }
    return updatedList.length;
  };

  const handleApplyYearlyCountsToAllSubjects = async (
    calendarOverride?: AcademicCalendarDoc,
    linkToLatestCalendarUndo = false
  ): Promise<number> => {
    if (!canEdit || !email || !firebaseUser) {
      showNotice('অনুমতি নেই: সকল বিষয়ে বার্ষিক ক্লাস সংখ্যা সিঙ্ক করতে Admin লগইন প্রয়োজন।');
      return 0;
    }
    const activeYear = selectedCalendarYear;
    const activeCal = calendarOverride ?? academicCalendarsByYear[activeYear];
    const calendarStats = getCalendarActiveClassStats({
      academicYear: activeYear,
      offDates: activeCal.offDates,
      calendarOverrides: activeCal.customOverrides,
      workingDays: data.settings.workingDays,
    });
    const subjectIdSet = new Set(data.subjects.map(s => s.id));
    const existingByKey = new Map<string, AnnualSubjectPlan>();
    annualPlans.forEach(p => {
      if (p.academicYear === activeYear) {
        existingByKey.set(`${p.classId}__${p.subjectId}`, p);
      }
    });

    const beforeChangedPlans: AnnualSubjectPlan[] = [];
    const createdPlanIds: string[] = [];
    const updatedPlans: AnnualSubjectPlan[] = [];
    const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';

    for (const cls of data.classes) {
      const classSubIds: string[] = [];
      const addSub = (id: string) => {
        if (id && subjectIdSet.has(id) && !classSubIds.includes(id)) {
          classSubIds.push(id);
        }
      };

      if (isPlayOrNursery(cls)) addSub('sub-block-play-nur');
      data.entries.forEach(e => {
        if (e.classId === cls.id) addSub(e.subjectId);
      });
      cls.subjectRequirements.forEach(r => addSub(r.subjectId));
      cls.sections.forEach(sec => {
        sec.selectedSubjectIds?.forEach(id => addSub(id));
        if (sec.subjectConfigs) {
          Object.keys(sec.subjectConfigs).forEach(id => addSub(id));
        }
      });

      for (const subId of classSubIds) {
        const res = computeYearlyClassCountForClassSubject({
          cls,
          subjectId: subId,
          entries: data.entries,
          workingDays: data.settings.workingDays,
          academicYear: activeYear,
          offDates: activeCal.offDates,
          calendarOverrides: activeCal.customOverrides,
          calendarStats,
        });
        if (res.yearlyTotal <= 0) continue;

        const targetTotal = Math.max(1, Math.min(MAX_ANNUAL_CLASSES, res.yearlyTotal));
        const existing = existingByKey.get(`${cls.id}__${subId}`);

        if (existing) {
          const synced = syncAnnualPlanDatesWithRoutine({
            plan: existing,
            workingDays: data.settings.workingDays,
            entries: data.entries,
            offDates: activeCal.offDates,
            calendarOverrides: activeCal.customOverrides,
            academicYearFallback: activeYear,
            classes: data.classes,
            syncPlannedTotal: true,
          });
          if (synced.changed || existing.totalClassesPlanned !== targetTotal) {
            beforeChangedPlans.push(existing);
            const nextPlan: AnnualSubjectPlan = {
              ...synced.updatedPlan,
              totalClassesPlanned: targetTotal,
              completedClasses: Math.min(targetTotal, synced.updatedPlan.completedClasses || 0),
              updatedAt: new Date().toISOString(),
              updatedByUid: firebaseUser.uid,
              updatedByName: displayName,
            };
            updatedPlans.push(nextPlan);
          }
        } else {
          const createdId = buildAnnualPlanId(activeYear, cls.id, subId);
          createdPlanIds.push(createdId);
          updatedPlans.push({
            id: createdId,
            academicYear: activeYear,
            classId: cls.id,
            subjectId: subId,
            totalClassesPlanned: targetTotal,
            completedClasses: Math.min(targetTotal, res.elapsedByToday || 0),
            topics: [],
            fileRefs: [],
            updatedAt: new Date().toISOString(),
            updatedByUid: firebaseUser.uid,
            updatedByName: displayName,
          });
        }
      }
    }

    if (updatedPlans.length === 0) {
      showNotice('সকল বিষয়ের বাৎসরিক ক্লাস সংখ্যা ইতোমধ্যে ক্যালেন্ডার ও রুটিনের সাথে সমন্বিত আছে।');
      return 0;
    }

    setAnnualPlans(prev => {
      const byId = new Map(updatedPlans.map(p => [p.id, p]));
      const next = prev.map(p => byId.get(p.id) || p);
      updatedPlans.forEach(p => {
        if (!prev.some(existing => existing.id === p.id)) {
          next.push(p);
        }
      });
      saveStoredAnnualPlans(next);
      return next;
    });

    await Promise.all(
      updatedPlans.map(nextPlan =>
        saveAnnualPlanToCloud({
          plan: nextPlan,
          actorUid: firebaseUser.uid,
          actorEmail: email,
          actorName: displayName,
          actorRole,
          summary: `ক্যালেন্ডার (${calendarStats.totalActiveClassDays} দিন) × রুটিন সমন্বয়: ${nextPlan.classId}/${nextPlan.subjectId} → মোট ${nextPlan.totalClassesPlanned} ক্লাস`,
        })
      )
    );

    if (linkToLatestCalendarUndo && calendarPastRef.current.length > 0) {
      const updatedPast = [...calendarPastRef.current];
      const topIdx = updatedPast.length - 1;
      updatedPast[topIdx] = {
        ...updatedPast[topIdx],
        beforePlans: beforeChangedPlans,
        afterPlans: updatedPlans,
        createdPlanIds,
      };
      calendarPastRef.current = updatedPast;
      setCalendarPast(updatedPast);
    } else {
      pushAnnualPlanHistory(
        `Calendar sync (${updatedPlans.length} plans)`,
        beforeChangedPlans,
        updatedPlans,
        createdPlanIds
      );
    }

    showNotice(`${updatedPlans.length}টি বিষয়ের বাৎসরিক মোট ক্লাস সংখ্যা ক্যালেন্ডার ও রুটিন অনুযায়ী সেট হয়েছে।`);
    return updatedPlans.length;
  };

  // Auto-sync ALL saved Annual Lesson Plans (#1..#N dates) with each subject's scheduled days in Class Routine
  // starting from January's 1st active class day (strictly Blue Regular Class Days skipping Off-Days), and automatically
  // recalculate dates & totals whenever the Class Routine or Academic Calendar changes.
  const prevRoutineSigByPlanRef = useRef<Map<string, string>>(new Map());
  const syncedCloudPlanHashRef = useRef<Map<string, string>>(new Map());
  useEffect(() => {
    if (
      !routineCloudSettled ||
      annualPlans.length === 0 ||
      data.classes.length === 0 ||
      data.subjects.length === 0
    ) {
      return;
    }

    const activeYearFallback = selectedCalendarYear;
    const jsDayNames: DayOfWeek[] = [
      'Sunday',
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
    ];

    const plansToSync: { nextPlan: AnnualSubjectPlan; janStart: string; sig: string }[] = [];

    for (const plan of annualPlans) {
      if (!Array.isArray(plan.topics) || plan.topics.length === 0) continue;

      const planYearKey = resolveCalendarYearKey(plan.academicYear || activeYearFallback);
      const planCal = academicCalendarsByYear[planYearKey];
      const planOffDates = planCal.offDates || [];
      const planOffDateSet = new Set(planOffDates);
      const planOffDatesKey = [...planOffDates].sort().join(',');
      const planOverridesObj = planCal.customOverrides || {};
      const planOverridesKey = Object.keys(planOverridesObj)
        .sort()
        .map(k => `${k}:${planOverridesObj[k].color || ''}:${planOverridesObj[k].secondaryColor || ''}`)
        .join('|');

      const { activeDays: preActiveDays, hasExplicitRoutineEntries: preHasExplicit } =
        syncAnnualPlanDatesWithRoutine({
          plan,
          workingDays: data.settings.workingDays,
          entries: data.entries,
          offDates: planOffDates,
          calendarOverrides: planOverridesObj,
          academicYearFallback: planYearKey,
          classes: data.classes,
          syncPlannedTotal: false,
        });

      const currentSig = `${planYearKey}|${preActiveDays.join(',')}|${
        preHasExplicit ? '1' : '0'
      }|${planOffDatesKey}|${planOverridesKey}`;
      const prevSig = prevRoutineSigByPlanRef.current.get(plan.id);
      prevRoutineSigByPlanRef.current.set(plan.id, currentSig);

      const isRoutineOrCalendarModified = prevSig !== undefined && prevSig !== currentSig;

      const { updatedPlan, changed, janStart, activeDays } =
        syncAnnualPlanDatesWithRoutine({
          plan,
          workingDays: data.settings.workingDays,
          entries: data.entries,
          offDates: planOffDates,
          calendarOverrides: planOverridesObj,
          academicYearFallback: planYearKey,
          classes: data.classes,
          syncPlannedTotal: isRoutineOrCalendarModified,
        });

      const hasInvalidOrNonRoutineDates = plan.topics.some(t => {
        if (!t.date || !/^\d{4}-\d{2}-\d{2}$/.test(t.date)) return true;
        if (
          !isActiveAcademicClassDate({
            dateKey: t.date,
            offDateSet: planOffDateSet,
            calendarOverrides: planOverridesObj,
            workingDays: data.settings.workingDays,
          })
        ) {
          return true;
        }
        if (t.date < janStart) return true;
        const [yStr, mStr, dStr] = t.date.split('-');
        const utcDay = new Date(
          Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr))
        ).getUTCDay();
        const dayEnum = jsDayNames[utcDay];
        return !activeDays.includes(dayEnum);
      });

      const isInitialOrRoutineChanged = prevSig === undefined || prevSig !== currentSig;
      if (changed && (isInitialOrRoutineChanged || hasInvalidOrNonRoutineDates)) {
        const nextPlan: AnnualSubjectPlan = {
          ...updatedPlan,
          updatedAt: new Date().toISOString(),
          updatedByUid: firebaseUser?.uid || plan.updatedByUid || 'admin',
          updatedByName: displayName || plan.updatedByName || 'Admin',
        };
        plansToSync.push({ nextPlan, janStart, sig: currentSig });
      }
    }

    if (plansToSync.length === 0) return;

    // Immediately update local state & cache so Live Dashboard & Annual Plan reflect updated dates instantly
    setAnnualPlans(prev => {
      const byId = new Map(plansToSync.map(item => [item.nextPlan.id, item.nextPlan]));
      const next = prev.map(p => byId.get(p.id) || p);
      saveStoredAnnualPlans(next);
      return next;
    });

    // When an Active Admin or Super Admin is signed in, persist recalculated dates to Cloud Firestore once per signature
    if (authReady && canEdit && email && firebaseUser) {
      const pendingCloud = plansToSync.filter(({ nextPlan, sig }) => {
        const dateHash = `${sig}__${nextPlan.topics.map(t => t.date || '').join(',')}`;
        return syncedCloudPlanHashRef.current.get(nextPlan.id) !== dateHash;
      });

      if (pendingCloud.length > 0) {
        const actorRole: 'super_admin' | 'admin' = isSuperAdmin ? 'super_admin' : 'admin';
        pendingCloud.forEach(({ nextPlan, sig }) => {
          const dateHash = `${sig}__${nextPlan.topics.map(t => t.date || '').join(',')}`;
          syncedCloudPlanHashRef.current.set(nextPlan.id, dateHash);
        });

        void Promise.all(
          pendingCloud.map(({ nextPlan, janStart }) =>
            saveAnnualPlanToCloud({
              plan: nextPlan,
              actorUid: firebaseUser.uid,
              actorEmail: email,
              actorName: displayName,
              actorRole,
              summary: `রুটিন অনুযায়ী লেসন প্ল্যান তারিখ অটো-সিঙ্ক (${nextPlan.classId}/${nextPlan.subjectId}, ১ম ক্লাস: ${janStart})`,
            })
          )
        )
          .then(() => {
            if (pendingCloud.length === 1) {
              const only = pendingCloud[0].nextPlan;
              const clsName = data.classes.find(c => c.id === only.classId)?.name || '';
              const subName = data.subjects.find(s => s.id === only.subjectId)?.name || '';
              showNotice(
                `রুটিন অনুযায়ী ${clsName} (${subName})-এর লেসন প্ল্যানের তারিখ (${pendingCloud[0].janStart} থেকে) অটো-আপডেট হয়েছে।`
              );
            } else {
              showNotice(
                `রুটিন অনুযায়ী ${pendingCloud.length}টি বিষয়ের লেসন প্ল্যানের তারিখ অটো-আপডেট হয়েছে।`
              );
            }
          })
          .catch(err => {
            console.error('Failed to auto-sync annual plan dates in cloud:', err);
          });
      }
    }
  }, [
    annualPlans,
    data.classes,
    data.subjects,
    data.entries,
    selectedCalendarYear,
    data.settings.workingDays,
    academicCalendarsByYear,
    authReady,
    canEdit,
    email,
    firebaseUser,
    displayName,
    isSuperAdmin,
    routineCloudSettled,
    showNotice,
  ]);

  const routeAccessDenied = authReady && secretRouteRequested && !isSuperAdmin;

  const handleSelectTab = (tab: WorkspaceTab) => {
    if (tab === 'control-panel' && !isSuperAdmin) return;
    if ((tab === 'proxy' || tab === 'conflicts') && !canEdit) return;
    if (secretRouteRequested && tab !== 'control-panel') {
      handleReturnFromBlockedRoute();
    }
    setActiveTab(tab);
  };

  const mobileOuterBgClass =
    themeMood === 'night'
      ? 'relative min-h-screen bg-[#050810] md:bg-[#04070d] md:py-4 md:px-4 font-sans transition-colors'
      : themeMood === 'classic'
      ? 'relative min-h-screen bg-[#e2e8f0] md:bg-slate-200/90 md:py-4 md:px-4 font-sans transition-colors'
      : 'relative min-h-screen bg-[#ede6d4] md:bg-[#e5decb] md:py-4 md:px-4 font-sans transition-colors';

  return (
    <MotionConfig reducedMotion="user">
    <div
      className={
        isMobileView
          ? mobileOuterBgClass
          : 'relative min-h-screen text-stone-800 dark:text-slate-100 flex flex-col font-sans transition-colors'
      }
    >
      <AmbientCrestBackground contained={isMobileView} mood={themeMood} />

      <div
        className={
          isMobileView
            ? 'relative z-10 w-full md:max-w-[430px] md:mx-auto text-stone-800 dark:text-slate-100 min-h-screen md:min-h-[calc(100vh-2rem)] flex flex-col md:rounded-[2rem] md:border md:border-stone-200/90 md:dark:border-emerald-500/20 md:shadow-2xl overflow-x-clip'
            : 'relative z-10 flex-1 flex flex-col'
        }
      >
        <div className={isMobileView ? 'relative z-10 flex-1 flex flex-col' : 'flex-1 flex flex-col'}>
      {/* Top 3-Zone Navigation Header */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={handleSelectTab}
        errorCount={errorCount}
        warningCount={warningCount}
        schoolName={data.settings.schoolName}
        academicYear={selectedCalendarYear}
        themeMood={themeMood}
        onChangeThemeMood={setThemeMood}
        canUndo={activeUndoRedo.canUndo}
        canRedo={activeUndoRedo.canRedo}
        onUndo={activeUndoRedo.onUndo}
        onRedo={activeUndoRedo.onRedo}
        onOpenAutoGenerate={() => canEdit && setIsAutoGenerateOpen(true)}
        onOpenExport={() => setIsExportOpen(true)}
        onOpenSettings={() => canEdit && setIsSettingsOpen(true)}
        role={role}
        adminStatus={adminStatus}
        canEdit={canEdit}
        isSuperAdmin={isSuperAdmin}
        isAuthenticated={Boolean(firebaseUser)}
        userEmail={email}
        onOpenLogin={() => setIsLoginOpen(true)}
        onLogout={() => {
          void logout().then(() => {
            showNotice('সফলভাবে লগআউট হয়েছে।');
          });
        }}
      />

      {/* Instant Action Effect Alert Banner (Paused / Blocked / Removed / Unverified) */}
      {statusAlert && (
        <div
          className={`no-print border-b px-4 py-3 ${
            statusAlert.type === 'blocked' || statusAlert.type === 'removed'
              ? 'bg-rose-600 text-white border-rose-700'
              : 'bg-amber-500 text-slate-950 border-amber-600'
          }`}
        >
          <div className="max-w-[1440px] mx-auto flex items-start sm:items-center justify-between gap-4 text-xs">
            <div className="flex items-start sm:items-center gap-2.5">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 sm:mt-0" />
              <div>
                <div className="font-bold">{statusAlert.title}</div>
                <div className="opacity-95 mt-0.5">
                  {statusAlert.message}
                  {statusAlert.reason ? ` (কারণ: ${statusAlert.reason})` : ''}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissStatusAlert}
              className="p-1 rounded-lg hover:bg-black/15 shrink-0"
              aria-label="Close status notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Persistent Conflict Alert Strip when collisions exist (Editors only) */}
      {canEdit && conflicts.length > 0 && activeTab !== 'conflicts' && !routeAccessDenied && (
        <div
          className={`no-print border-b px-4 py-2 ${
            errorCount > 0
              ? 'bg-rose-500/10 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900'
              : 'bg-amber-500/10 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900'
          }`}
        >
          <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4 text-xs">
            <div
              className={`flex items-center gap-2 ${
                errorCount > 0 ? 'text-rose-900 dark:text-rose-200' : 'text-amber-900 dark:text-amber-200'
              }`}
            >
              <AlertTriangle
                className={`w-4 h-4 shrink-0 ${errorCount > 0 ? 'text-rose-600' : 'text-amber-600'}`}
              />
              <span>
                <strong>
                  {conflicts.length}{' '}
                  {t(
                    `schedule ${conflicts.length > 1 ? 'notices' : 'notice'}:`,
                    'টি রুটিন সতর্কতা:'
                  )}
                </strong>{' '}
                {conflicts[0].title}.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('conflicts')}
              className={`font-bold hover:underline flex items-center gap-1 shrink-0 ${
                errorCount > 0 ? 'text-rose-800 dark:text-rose-300' : 'text-amber-800 dark:text-amber-300'
              }`}
            >
              <span>{t('Inspect Audit', 'অডিট দেখুন')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main 2-Column Workspace (Desktop) or Single-Column App Shell (Mobile) */}
      <div
        className={
          isMobileView
            ? 'flex-1 w-full px-3 py-4 pb-20 flex flex-col gap-4'
            : 'flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col lg:flex-row gap-6'
        }
      >
        {isDesktopView && (
          <WorkspaceSidebar
            activeTab={activeTab}
            totalClasses={data.classes.length}
            totalTeachers={data.teachers.length}
            totalEntries={data.entries.length}
            errorCount={errorCount}
            warningCount={warningCount}
            canEdit={canEdit}
            isSuperAdmin={isSuperAdmin}
            onOpenHomeDashboard={() => setActiveTab('home')}
            onOpenLiveDashboard={() => setActiveTab('live')}
            onOpenAnnualPlan={() => setActiveTab('annual-plan')}
            onOpenAcademicCalendar={() => setActiveTab('academic-calendar')}
            onOpenClassMgmt={() => canEdit && setIsClassMgmtOpen(true)}
            onOpenTeacherMgmt={() => canEdit && setIsTeacherMgmtOpen(true)}
            onOpenSubjectMgmt={() => canEdit && setIsSubjectMgmtOpen(true)}
            onOpenSettings={() => canEdit && setIsSettingsOpen(true)}
            onOpenSmartImport={() => canEdit && setIsSmartImportOpen(true)}
            onOpenHelpAndInstall={() => setIsHelpAndInstallOpen(true)}
            onOpenCompliance={() => canEdit && setActiveTab('conflicts')}
            onOpenControlPanel={() => isSuperAdmin && setActiveTab('control-panel')}
          />
        )}

        <main className="flex-1 min-w-0">
          <AnimatePresence mode="wait" initial={false} custom={tabDirection}>
            <motion.div
              key={routeAccessDenied ? 'access-denied' : activeTab}
              custom={tabDirection}
              variants={TAB_PANEL_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.17, ease: [0.22, 1, 0.36, 1] }}
            >
          {routeAccessDenied ? (
            <div className="bg-white/88 dark:bg-[#0c1420]/88 backdrop-blur-md rounded-2xl border border-rose-200 dark:border-rose-900/70 p-8 text-center max-w-xl mx-auto my-8 space-y-4 shadow-sm">
              <div className="w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                  {t('403 — Access Denied', '403 — প্রবেশাধিকার সংরক্ষিত (Access Denied)')}
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isBn ? (
                    <>
                      কন্ট্রোল প্যানেল ও এডমিন ম্যানেজমেন্ট রাউট শুধুমাত্র নির্ধারিত <strong>Super Admin</strong> অ্যাকাউন্টের জন্য সংরক্ষিত। সাধারণ ব্যবহারকারী বা অন্য কোনো অ্যাকাউন্ট এখানে প্রবেশ করতে পারবে না।
                    </>
                  ) : (
                    <>
                      The Control Panel and admin management routes are strictly restricted to the authorized <strong>Super Admin</strong> account. Standard viewers and other accounts cannot access this page.
                    </>
                  )}
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 pt-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleReturnFromBlockedRoute}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-bold"
                >
                  {t('Back to Published Routine', 'প্রকাশিত রুটিনে ফিরে যান')}
                </button>
                {!firebaseUser && (
                  <button
                    type="button"
                    onClick={() => setIsLoginOpen(true)}
                    className="px-4 py-2 rounded-xl bg-[#145343] hover:bg-[#0f3f33] dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{t('Super Admin Login', 'Super Admin লগইন')}</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              {(activeTab === 'live' ||
                activeTab === 'classes' ||
                activeTab === 'teachers' ||
                activeTab === 'master' ||
                activeTab === 'proxy') && (
                <div className="hidden print:flex items-center justify-between gap-4 pb-3 mb-4 border-b-2 border-[#145343]">
                  <div className="flex items-center gap-3">
                    <SchoolCrestLogo bare className="w-11 h-11 shrink-0" />
                    <div>
                      <h1 className="text-base font-extrabold text-slate-900 leading-tight uppercase">
                        {data.settings.schoolName}
                      </h1>
                      <p className="text-[11px] text-slate-600">
                        {data.settings.schoolAddress}
                        {(data.settings.schoolEiin || data.settings.schoolCode) && (
                          <>
                            {' · '}
                            {[
                              data.settings.schoolEiin ? `EIIN: ${data.settings.schoolEiin}` : '',
                              data.settings.schoolCode ? `School Code: ${data.settings.schoolCode}` : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="text-right text-[11px] text-slate-700">
                    <div className="font-bold text-[#145343]">
                      Academic Session: {selectedCalendarYear}
                    </div>
                    <div>Principal: {data.settings.principalName}</div>
                  </div>
                </div>
              )}

              {activeTab === 'home' && (
                <HomeDashboardView
                  classes={data.classes}
                  teachers={data.teachers}
                  subjects={data.subjects}
                  entries={data.entries}
                  settings={calendarScopedSettings}
                  workingDays={data.settings.workingDays}
                  periodTimings={data.settings.periodTimings}
                  proxyLogs={proxyLogs}
                  dailyAbsences={dailyAbsences}
                  annualPlans={annualPlans}
                  lessonPlans={lessonPlans}
                  offDates={combinedCalendarOffDates}
                  calendarOverrides={combinedCalendarOverrides}
                  selectedCalendarYear={selectedCalendarYear}
                  errorCount={errorCount}
                  warningCount={warningCount}
                  canEdit={canEdit}
                  isSuperAdmin={isSuperAdmin}
                  isAuthenticated={Boolean(firebaseUser)}
                  onNavigateTab={handleSelectTab}
                  onOpenClassSection={(cId, sId) => {
                    setSelectedClassId(cId);
                    setSelectedSectionId(sId);
                    setActiveTab('classes');
                  }}
                  onOpenAutoGenerate={() => canEdit && setIsAutoGenerateOpen(true)}
                  onOpenExport={() => setIsExportOpen(true)}
                  onOpenSettings={() => canEdit && setIsSettingsOpen(true)}
                  onOpenClassMgmt={() => canEdit && setIsClassMgmtOpen(true)}
                  onOpenTeacherMgmt={() => canEdit && setIsTeacherMgmtOpen(true)}
                  onOpenSubjectMgmt={() => canEdit && setIsSubjectMgmtOpen(true)}
                  onOpenSmartImport={() => canEdit && setIsSmartImportOpen(true)}
                  onOpenHelpAndInstall={() => setIsHelpAndInstallOpen(true)}
                  onOpenLogin={() => setIsLoginOpen(true)}
                />
              )}

              {activeTab === 'live' && (
                <LiveDashboardView
                  classes={data.classes}
                  teachers={data.teachers}
                  subjects={data.subjects}
                  workingDays={data.settings.workingDays}
                  periodTimings={data.settings.periodTimings}
                  entries={data.entries}
                  proxyLogs={proxyLogs}
                  annualPlans={annualPlans}
                  lessonPlans={lessonPlans}
                  offDates={combinedCalendarOffDates}
                  calendarOverrides={combinedCalendarOverrides}
                  settings={calendarScopedSettings}
                  onSelectClassSection={(cId, sId) => {
                    setSelectedClassId(cId);
                    setSelectedSectionId(sId);
                    setActiveTab('classes');
                  }}
                  onSelectTeacher={tId => {
                    setSelectedTeacherId(tId);
                    setActiveTab('teachers');
                  }}
                  onUpdateWhatsAppTemplates={canEdit ? handleUpdateWhatsAppTemplates : undefined}
                />
              )}

              {activeTab === 'classes' && (
                <ClassRoutineView
                  classes={data.classes}
                  selectedClassId={selectedClassId}
                  setSelectedClassId={setSelectedClassId}
                  selectedSectionId={selectedSectionId}
                  setSelectedSectionId={setSelectedSectionId}
                  subjects={data.subjects}
                  teachers={data.teachers}
                  workingDays={data.settings.workingDays}
                  periodTimings={data.settings.periodTimings}
                  entries={data.entries}
                  conflicts={conflicts}
                  onOpenEditSlot={(classId, sectionId, day, periodIndex) => {
                    if (canEdit) setEditSlot({ classId, sectionId, day, periodIndex });
                  }}
                  onClearSlot={handleClearSlot}
                  onClearSection={handleClearSection}
                  onSwapSectionSlots={handleSwapSectionSlots}
                  onAutoGenerateSection={handleAutoGenerateSection}
                  onAutoGenerateClass={handleAutoGenerateClass}
                  onOpenSubjectMgmt={() => canEdit && setIsSubjectMgmtOpen(true)}
                  onUpdateSectionSubjects={handleUpdateSectionSubjects}
                  onUpdateSectionSubjectConfig={handleUpdateSectionSubjectConfig}
                  onUpdateSectionRoom={handleUpdateSectionRoom}
                  onUpdateSectionClassTeacher={handleUpdateSectionClassTeacher}
                  settings={data.settings}
                  fullAppState={data}
                  readOnly={!canEdit}
                />
              )}

              {activeTab === 'teachers' && (
                <TeacherRoutineView
                  teachers={data.teachers}
                  selectedTeacherId={selectedTeacherId}
                  setSelectedTeacherId={setSelectedTeacherId}
                  classes={data.classes}
                  subjects={data.subjects}
                  workingDays={data.settings.workingDays}
                  periodTimings={data.settings.periodTimings}
                  entries={data.entries}
                  conflicts={conflicts}
                  settings={data.settings}
                  onOpenEditSlot={(classId, sectionId, day, periodIndex) => {
                    if (canEdit) setEditSlot({ classId, sectionId, day, periodIndex });
                  }}
                  onClearSlot={handleClearSlot}
                  fullAppState={data}
                  readOnly={!canEdit}
                />
              )}

              {activeTab === 'master' && (
                <MasterTimetableView
                  classes={data.classes}
                  teachers={data.teachers}
                  subjects={data.subjects}
                  workingDays={data.settings.workingDays}
                  periodTimings={data.settings.periodTimings}
                  entries={data.entries}
                  settings={data.settings}
                  onOpenEditSlot={(classId, sectionId, day, periodIndex) => {
                    if (canEdit) setEditSlot({ classId, sectionId, day, periodIndex });
                  }}
                  readOnly={!canEdit}
                />
              )}

              {activeTab === 'annual-plan' && (
                <AnnualPlanDashboardView
                  classes={data.classes}
                  subjects={data.subjects}
                  teachers={data.teachers}
                  entries={data.entries}
                  settings={calendarScopedSettings}
                  selectedClassId={selectedClassId}
                  setSelectedClassId={setSelectedClassId}
                  annualPlans={annualPlans}
                  actorUid={firebaseUser?.uid}
                  actorName={displayName}
                  readOnly={!canEdit}
                  onSaveAnnualPlan={handleSaveAnnualPlan}
                  onUploadLessonPlanFile={handleUploadLessonPlanFile}
                  onDownloadLessonPlanFile={handleDownloadLessonPlanFile}
                  onDeleteLessonPlanFile={handleDeleteLessonPlanFile}
                  lessonPlans={lessonPlans}
                  onSaveLessonPlan={handleSaveLessonPlan}
                  onQuickToggleLessonPlanStatus={handleQuickToggleLessonPlanStatus}
                  onDeleteLessonPlan={handleDeleteLessonPlan}
                  onBulkImportLessonPlans={handleBulkImportLessonPlans}
                  offDates={academicCalendar.offDates}
                  calendarOverrides={academicCalendar.customOverrides}
                  onOpenAcademicCalendar={() => setActiveTab('academic-calendar')}
                  dailyAbsences={dailyAbsences}
                  proxyLogs={proxyLogs}
                  selectedCalendarYear={selectedCalendarYear}
                  onSelectCalendarYear={handleSelectCalendarYear}
                  undoRedo={{
                    canUndo: canEdit && annualPlanPast.length > 0,
                    canRedo: canEdit && annualPlanFuture.length > 0,
                    undoCount: annualPlanPast.length,
                    redoCount: annualPlanFuture.length,
                    undoLabel: annualPlanPast[annualPlanPast.length - 1]?.label,
                    redoLabel: annualPlanFuture[0]?.label,
                    isBusy: isModuleUndoRedoBusy,
                    onUndo: () => void handleUndoAnnualPlan(),
                    onRedo: () => void handleRedoAnnualPlan(),
                  }}
                  syllabusUndoRedo={{
                    canUndo: canEdit && lessonPlanPast.length > 0,
                    canRedo: canEdit && lessonPlanFuture.length > 0,
                    undoCount: lessonPlanPast.length,
                    redoCount: lessonPlanFuture.length,
                    undoLabel: lessonPlanPast[lessonPlanPast.length - 1]?.label,
                    redoLabel: lessonPlanFuture[0]?.label,
                    isBusy: isModuleUndoRedoBusy,
                    onUndo: () => void handleUndoLessonPlan(),
                    onRedo: () => void handleRedoLessonPlan(),
                  }}
                />
              )}

              {activeTab === 'academic-calendar' && (
                <AcademicCalendarView
                  calendar={academicCalendar}
                  annualPlans={annualPlans}
                  lessonPlans={lessonPlans}
                  classes={data.classes}
                  subjects={data.subjects}
                  selectedClassId={selectedClassId}
                  setSelectedClassId={setSelectedClassId}
                  teachers={data.teachers}
                  proxyLogs={proxyLogs}
                  entries={data.entries}
                  settings={calendarScopedSettings}
                  actorUid={firebaseUser?.uid}
                  actorName={displayName}
                  readOnly={!canEdit}
                  onSaveCalendar={handleSaveAcademicCalendar}
                  onSyncAnnualPlansWithOffDays={handleSyncAllAnnualPlansWithOffDays}
                  onApplyYearlyCountsToAnnualPlans={handleApplyYearlyCountsToAllSubjects}
                  onOpenAnnualPlan={() => setActiveTab('annual-plan')}
                  onUpdateWhatsAppTemplates={canEdit ? handleUpdateWhatsAppTemplates : undefined}
                  selectedCalendarYear={selectedCalendarYear}
                  onSelectCalendarYear={handleSelectCalendarYear}
                  undoRedo={{
                    canUndo: canEdit && calendarPast.length > 0,
                    canRedo: canEdit && calendarFuture.length > 0,
                    undoCount: calendarPast.length,
                    redoCount: calendarFuture.length,
                    undoLabel: calendarPast[calendarPast.length - 1]?.label,
                    redoLabel: calendarFuture[0]?.label,
                    isBusy: isModuleUndoRedoBusy,
                    onUndo: () => void handleUndoCalendar(),
                    onRedo: () => void handleRedoCalendar(),
                  }}
                />
              )}

              {activeTab === 'proxy' && canEdit && (
                <ProxyRoutineView
                  settings={calendarScopedSettings}
                  teachers={data.teachers}
                  classes={data.classes}
                  subjects={data.subjects}
                  periodTimings={data.settings.periodTimings}
                  entries={data.entries}
                  proxyLogs={proxyLogs}
                  dailyAbsences={dailyAbsences}
                  calendarOverrides={combinedCalendarOverrides}
                  onSaveProxyLog={handleSaveProxyLog}
                  onSaveMultipleProxyLogs={handleSaveMultipleProxyLogs}
                  onUpdateProxyStatus={handleUpdateProxyStatus}
                  onUpdateProxyAcceptance={handleUpdateProxyAcceptance}
                  onMarkProxyWhatsAppDispatched={handleMarkProxyWhatsAppDispatched}
                  onDeleteProxyLog={handleDeleteProxyLog}
                  onSaveDailyAbsences={handleSaveDailyAbsences}
                  actorEmail={email || undefined}
                  actorName={displayName}
                  actorRole={isSuperAdmin ? 'super_admin' : 'admin'}
                  onUpdateWhatsAppTemplates={handleUpdateWhatsAppTemplates}
                />
              )}

              {activeTab === 'conflicts' && canEdit && (
                <ComplianceAuditPanel
                  classes={data.classes}
                  teachers={data.teachers}
                  subjects={data.subjects}
                  entries={data.entries}
                  proxyLogs={proxyLogs}
                  conflicts={conflicts}
                  workingDays={data.settings.workingDays}
                  periodTimings={data.settings.periodTimings}
                  settings={data.settings}
                  onOpenAutoGenerate={() => canEdit && setIsAutoGenerateOpen(true)}
                  onAutoFixRoutine={handleAutoFixRoutine}
                  onUpdateTeachers={handleUpdateTeachers}
                  onSelectTeacher={tId => {
                    setSelectedTeacherId(tId);
                    setActiveTab('teachers');
                  }}
                  onSelectClassSection={(cId, sId) => {
                    setSelectedClassId(cId);
                    setSelectedSectionId(sId);
                    setActiveTab('classes');
                  }}
                />
              )}

              {activeTab === 'control-panel' && isSuperAdmin && email && (
                <ControlPanelView
                  admins={admins}
                  auditLogs={auditLogs}
                  actorEmail={email}
                  actorName={displayName}
                  onNotice={showNotice}
                />
              )}

              {activeTab !== 'academic-calendar' && (
                <div className="print-global-footer hidden print:flex items-end justify-between gap-4 mt-6 pt-3 border-t border-slate-400 text-[10px] text-slate-700">
                  <div>
                    <div className="font-bold text-slate-900">Generated by MizanSoftIT</div>
                    <div className="text-[9px] text-slate-500">
                      {data.settings.schoolName}
                      {(data.settings.schoolEiin || data.settings.schoolCode) && (
                        <>
                          {' · '}
                          {[
                            data.settings.schoolEiin ? `EIIN: ${data.settings.schoolEiin}` : '',
                            data.settings.schoolCode ? `School Code: ${data.settings.schoolCode}` : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </>
                      )}
                    </div>
                  </div>

                  <div className="text-center">
                    <div className="font-semibold text-slate-900">
                      Prepared By: Md. Mizanur Rahman
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-semibold text-slate-900 border-t border-slate-400 pt-0.5 px-3">
                      {data.settings.principalName || 'Principal'}
                    </div>
                    <div className="text-[9px] text-slate-500">Head of Institution / Principal</div>
                  </div>
                </div>
              )}
            </>
          )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Footer */}
      <footer
        className={`no-print border-t border-stone-200/80 dark:border-emerald-500/15 py-5 mt-auto bg-white/75 dark:bg-[#09111c]/80 backdrop-blur-md ${
          isMobileView ? 'pb-24 px-3' : ''
        }`}
      >
        <div
          className={`${
            isMobileView ? 'px-1' : 'max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8'
          } flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500 dark:text-slate-400`}
        >
          <div className="flex items-center gap-2.5 flex-wrap justify-center sm:justify-start">
            <SchoolCrestLogo className="w-5 h-5 shrink-0" />
            <span className="font-semibold text-stone-700 dark:text-slate-200">
              {data.settings.schoolName}
            </span>
            {data.settings.schoolEiin && (
              <>
                <span>·</span>
                <span className="font-mono">EIIN: {data.settings.schoolEiin}</span>
              </>
            )}
            {data.settings.schoolCode && (
              <>
                <span>·</span>
                <span className="font-mono">Code: {data.settings.schoolCode}</span>
              </>
            )}
            <span>·</span>
            <span>{t(`Academic Year: ${selectedCalendarYear}`, `শিক্ষাবর্ষ: ${selectedCalendarYear}`)}</span>
            <span>·</span>
            <span>{t(`Principal: ${data.settings.principalName}`, `অধ্যক্ষ: ${data.settings.principalName}`)}</span>
          </div>
          <div className="text-stone-500 dark:text-[#e5b95c]/80 font-medium">
            Generated by MizanSoftIT · Prepared By: Md. Mizanur Rahman
          </div>
        </div>
      </footer>
      </div>

      {isMobileView && (
        <MobileNavigationDock
          activeTab={activeTab}
          setActiveTab={handleSelectTab}
          isOpenMenu={isMobileMenuOpen}
          setIsOpenMenu={setIsMobileMenuOpen}
          canEdit={canEdit}
          isSuperAdmin={isSuperAdmin}
          isAuthenticated={Boolean(firebaseUser)}
          userEmail={email}
          role={role}
          adminStatus={adminStatus}
          errorCount={errorCount}
          warningCount={warningCount}
          totalClasses={data.classes.length}
          totalTeachers={data.teachers.length}
          totalEntries={data.entries.length}
          onOpenClassMgmt={() => canEdit && setIsClassMgmtOpen(true)}
          onOpenTeacherMgmt={() => canEdit && setIsTeacherMgmtOpen(true)}
          onOpenSubjectMgmt={() => canEdit && setIsSubjectMgmtOpen(true)}
          onOpenSettings={() => canEdit && setIsSettingsOpen(true)}
          onOpenSmartImport={() => canEdit && setIsSmartImportOpen(true)}
          onOpenAutoGenerate={() => canEdit && setIsAutoGenerateOpen(true)}
          onOpenExport={() => setIsExportOpen(true)}
          onOpenHelpAndInstall={() => setIsHelpAndInstallOpen(true)}
          onOpenLogin={() => setIsLoginOpen(true)}
          onLogout={() => {
            void logout().then(() => {
              showNotice('সফলভাবে লগআউট হয়েছে।');
            });
          }}
          themeMood={themeMood}
          onChangeThemeMood={setThemeMood}
        />
      )}

      {/* Non-blocking Action Toast with Quick Undo */}
      {actionNotice && (
        <div
          className={`no-print fixed right-4 sm:right-5 z-50 bg-slate-900 dark:bg-slate-800 text-white px-4 py-2.5 rounded-xl border border-slate-700 shadow-lg flex items-center gap-3 text-xs ${
            isMobileView ? 'bottom-20 left-4 md:left-auto' : 'bottom-5'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="font-medium">{actionNotice}</span>
          {activeUndoRedo.canUndo && (
            <button
              type="button"
              onClick={activeUndoRedo.onUndo}
              className="ml-1 px-2 py-1 rounded-md bg-slate-800 dark:bg-slate-700 hover:bg-slate-700 text-amber-300 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3 h-3" />
              <span>Undo</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-slate-400 hover:text-white"
            aria-label="Close notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Modals */}
      {canEdit && editSlot && (
        <EditEntryModal
          isOpen={true}
          onClose={() => setEditSlot(null)}
          classId={editSlot.classId}
          sectionId={editSlot.sectionId}
          day={editSlot.day}
          periodIndex={editSlot.periodIndex}
          classes={data.classes}
          teachers={data.teachers}
          subjects={data.subjects}
          periodTimings={data.settings.periodTimings}
          entries={data.entries}
          proxyLogs={proxyLogs}
          settings={data.settings}
          onSaveEntry={handleSaveEntry}
          onDeleteEntry={handleClearSlot}
        />
      )}

      {canEdit && (
        <AutoGenerateModal
          isOpen={isAutoGenerateOpen}
          onClose={() => setIsAutoGenerateOpen(false)}
          classes={data.classes}
          selectedClassId={selectedClassId}
          selectedSectionId={selectedSectionId}
          onExecuteGenerate={handleExecuteGenerate}
          onOpenAudit={() => {
            setIsAutoGenerateOpen(false);
            setActiveTab('conflicts');
          }}
        />
      )}

      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        fullAppState={data}
        classes={data.classes}
        teachers={data.teachers}
        initialClassId={selectedClassId}
        initialSectionId={selectedSectionId}
        initialTeacherId={selectedTeacherId}
      />

      {canEdit && (
        <>
          <ClassManagementModal
            isOpen={isClassMgmtOpen}
            onClose={() => setIsClassMgmtOpen(false)}
            classes={data.classes}
            subjects={data.subjects}
            teachers={data.teachers}
            workingDays={data.settings.workingDays}
            periodTimings={data.settings.periodTimings}
            onUpdateClasses={handleUpdateClasses}
            onUpdateSectionSubjects={handleUpdateSectionSubjects}
            onUpdateSectionSubjectConfig={handleUpdateSectionSubjectConfig}
            onOpenSubjectMgmt={() => setIsSubjectMgmtOpen(true)}
          />

          <SubjectManagementModal
            isOpen={isSubjectMgmtOpen}
            onClose={() => setIsSubjectMgmtOpen(false)}
            classes={data.classes}
            subjects={data.subjects}
            teachers={data.teachers}
            entries={data.entries}
            workingDays={data.settings.workingDays}
            periodTimings={data.settings.periodTimings}
            initialClassId={selectedClassId}
            onUpdateSubjects={updated =>
              commitData(
                prev => {
                  const normalized = normalizeSubjectCatalogAndOrder({
                    subjects: updated,
                    classes: prev.classes,
                    teachers: prev.teachers,
                    entries: prev.entries,
                  });
                  return {
                    ...prev,
                    subjects: normalized.subjects,
                    classes: normalized.classes,
                    teachers: normalized.teachers,
                    entries: normalized.entries,
                  };
                },
                'বিষয়ের তালিকা আপডেট হয়েছে।',
                'subject_update',
                `বিষয়ের তালিকা আপডেট (${updated.length}টি বিষয়)`
              )
            }
            onUpdateClasses={handleUpdateClasses}
            onUpdateTeachers={handleUpdateTeachers}
            onUpdateSectionSubjectConfig={handleUpdateSectionSubjectConfig}
            onDeleteGlobalSubject={handleDeleteGlobalSubject}
            onRemoveSubjectFromClass={handleRemoveSubjectFromClass}
          />

          <TeacherManagementModal
            isOpen={isTeacherMgmtOpen}
            onClose={() => setIsTeacherMgmtOpen(false)}
            teachers={data.teachers}
            subjects={data.subjects}
            classes={data.classes}
            entries={data.entries}
            proxyLogs={proxyLogs}
            workingDays={data.settings.workingDays}
            periodTimings={data.settings.periodTimings}
            settings={data.settings}
            onUpdateTeachers={handleUpdateTeachers}
            onUpdateClasses={handleUpdateClasses}
            onDeleteTeacher={handleDeleteTeacher}
          />

          <SettingsModal
            isOpen={isSettingsOpen}
            onClose={() => setIsSettingsOpen(false)}
            settings={calendarScopedSettings}
            teachers={data.teachers}
            subjects={data.subjects}
            onUpdateSettings={nextSettings => {
              const trimmedYear = nextSettings.academicYear.trim();
              if (trimmedYear === '2026' || trimmedYear === '2027') {
                setSelectedCalendarYear(trimmedYear);
                saveStoredActiveCalendarYear(trimmedYear);
              }
              commitData(
                prev => ({ ...prev, settings: nextSettings }),
                'বিদ্যালয় ও বেল সেটিংস সংরক্ষিত হয়েছে।',
                'settings_update',
                'বিদ্যালয়, পিরিয়ড ও বেল সেটিংস আপডেট'
              );
            }}
            onResetToDefaults={handleResetToDefaults}
            fullAppState={data}
            onImportBackup={handleImportBackup}
            onRestoreSnapshot={handleRestoreSnapshot}
            onApplyGlobalWorkloadLimits={handleApplyGlobalWorkloadLimits}
          />

          <SmartImportModal
            isOpen={isSmartImportOpen}
            onClose={() => setIsSmartImportOpen(false)}
            classes={data.classes}
            teachers={data.teachers}
            subjects={data.subjects}
            settings={data.settings}
            onApplyImport={handleApplyImport}
          />

          <ConflictModal
            isOpen={isConflictModalOpen}
            onClose={() => setIsConflictModalOpen(false)}
            conflicts={conflicts}
            onResolveConflict={conf => {
              if (conf.teacherId) {
                setSelectedTeacherId(conf.teacherId);
                setActiveTab('teachers');
              } else if (conf.classId) {
                setSelectedClassId(conf.classId);
                if (conf.sectionId) setSelectedSectionId(conf.sectionId);
                setActiveTab('classes');
              }
            }}
          />
        </>
      )}

      <HelpAndInstallModal
        isOpen={isHelpAndInstallOpen}
        onClose={() => setIsHelpAndInstallOpen(false)}
        onOpenAutoGenerate={() => canEdit && setIsAutoGenerateOpen(true)}
        onOpenExport={() => setIsExportOpen(true)}
        onOpenSmartImport={() => canEdit && setIsSmartImportOpen(true)}
        onOpenSettings={() => canEdit && setIsSettingsOpen(true)}
        canEdit={canEdit}
      />

      <LoginModal
        isOpen={isLoginOpen}
        onClose={() => setIsLoginOpen(false)}
      />

      <OfflineIndicator />
      </div>
    </div>
    </MotionConfig>
  );
}
