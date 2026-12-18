import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AcademicCalendarDayOverride,
  DayOfWeek,
  PeriodTiming,
  ProxyLogEntry,
  SchoolClass,
  SchoolSettings,
  Teacher,
  WhatsAppMessageTemplates,
  WhatsAppTemplateKey,
} from '../types';
import {
  buildPublicDashboardUrl,
  buildWhatsAppShareUrl,
  convertProxyLogsToShareItems,
  formatExamNoticeMessage,
  formatIndividualTeacherSubstitutionNotice,
  formatReadableDateBnEn,
  formatSubstitutionNoticeForGuardians,
  formatSubstitutionNoticeForTeachers,
  isCustomTemplateActive,
  listCalendarExamEvents,
  loadSavedGuardianContacts,
  normalizeWhatsAppPhone,
  resolveExamTitleForDate,
  saveSavedGuardianContacts,
  SavedGuardianContact,
  SubstitutionShareItem,
} from '../utils/whatsappShare';
import { getLocalDateStr } from '../services/workloadService';
import { useViewMode } from '../context/ViewModeContext';
import {
  CalendarDays,
  Check,
  ClipboardCheck,
  Copy,
  ExternalLink,
  MessageCircle,
  Phone,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { WhatsAppTemplateModal } from './WhatsAppTemplateModal';

export type WhatsAppNoticeMode = 'substitution' | 'exam';
export type WhatsAppAudience = 'teachers' | 'guardians';

interface WhatsAppNoticeModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: SchoolSettings;
  classes: SchoolClass[];
  teachers: Teacher[];
  periodTimings: PeriodTiming[];
  proxyLogs: ProxyLogEntry[];
  calendarOverrides?: Record<string, AcademicCalendarDayOverride>;
  initialMode?: WhatsAppNoticeMode;
  initialAudience?: WhatsAppAudience;
  initialDate?: string;
  initialSubstitutionItems?: SubstitutionShareItem[];
  initialAbsentTeacherNames?: string[];
  initialExamTitle?: string;
  initialNextRegularClassLabel?: string | null;
  initialTeacherId?: string;
  onSaveTemplates?: (cleanedTemplates: WhatsAppMessageTemplates) => void;
  onMarkDispatched?: (logIds: string[], summary: string) => Promise<void> | void;
}

export const WhatsAppNoticeModal: React.FC<WhatsAppNoticeModalProps> = ({
  isOpen,
  onClose,
  settings,
  classes,
  teachers,
  periodTimings,
  proxyLogs,
  calendarOverrides,
  initialMode = 'substitution',
  initialAudience = 'teachers',
  initialDate,
  initialSubstitutionItems,
  initialAbsentTeacherNames = [],
  initialExamTitle,
  initialNextRegularClassLabel = null,
  initialTeacherId,
  onSaveTemplates,
  onMarkDispatched,
}) => {
  const { isMobileView } = useViewMode();
  const todayStr = useMemo(() => getLocalDateStr(), []);

  const examEvents = useMemo(
    () => listCalendarExamEvents(calendarOverrides, settings.academicYear),
    [calendarOverrides, settings.academicYear]
  );

  const [noticeMode, setNoticeMode] = useState<WhatsAppNoticeMode>(initialMode);
  const [audience, setAudience] = useState<WhatsAppAudience>(initialAudience);
  const [selectedDate, setSelectedDate] = useState<string>(initialDate || todayStr);

  // Substitution states
  const [selectedSubTeacherId, setSelectedSubTeacherId] = useState<string>(
    initialTeacherId || 'all'
  );
  const [guardianClassFilterId, setGuardianClassFilterId] = useState<string>('');
  const [guardianSectionFilterId, setGuardianSectionFilterId] = useState<string>('');

  // Exam states
  const [examDateKey, setExamDateKey] = useState<string>(initialDate || todayStr);
  const [examTitle, setExamTitle] = useState<string>(initialExamTitle || '');
  const [examTime, setExamTime] = useState<string>('10:00 AM – 01:00 PM');
  const [reportingTime, setReportingTime] = useState<string>('09:30 AM');
  const [targetClasses, setTargetClasses] = useState<string>('Play – Class X');
  const [extraNotes, setExtraNotes] = useState<string>('');
  const [regularClassesSuspended, setRegularClassesSuspended] = useState<boolean>(true);
  const [includeDashboardLink, setIncludeDashboardLink] = useState<boolean>(true);

  // Recipient & custom message editor
  const [recipientPhone, setRecipientPhone] = useState<string>('');
  const [selectedTeacherRecipientId, setSelectedTeacherRecipientId] = useState<string>('');
  const [savedGuardianContacts, setSavedGuardianContacts] = useState<SavedGuardianContact[]>(() =>
    loadSavedGuardianContacts()
  );
  const [isAddingContact, setIsAddingContact] = useState<boolean>(false);
  const [newContactLabel, setNewContactLabel] = useState<string>('');
  const [newContactPhone, setNewContactPhone] = useState<string>('');
  const [newContactClassId, setNewContactClassId] = useState<string>('');

  const [customMessage, setCustomMessage] = useState<string>('');
  const [isMessageEdited, setIsMessageEdited] = useState<boolean>(false);
  const [copiedMessage, setCopiedMessage] = useState<boolean>(false);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState<boolean>(false);
  const copyTimerRef = useRef<number | null>(null);

  // Re-initialize contextual state every time the modal opens
  useEffect(() => {
    if (!isOpen) return;
    const baseDate = initialDate || todayStr;
    setNoticeMode(initialMode);
    setAudience(initialAudience);
    setSelectedDate(baseDate);
    setSelectedSubTeacherId(initialTeacherId || 'all');
    setGuardianClassFilterId('');
    setGuardianSectionFilterId('');
    setIsMessageEdited(false);
    setCopiedMessage(false);
    setIsAddingContact(false);
    setIsTemplateModalOpen(false);

    // Initialize Exam fields
    const resolvedOnBaseDate = resolveExamTitleForDate(baseDate, calendarOverrides);
    let targetExamDate = baseDate;
    let targetExamTitle = initialExamTitle || resolvedOnBaseDate || '';

    if (!targetExamTitle && examEvents.length > 0) {
      const nextOrRecent =
        examEvents.find(ev => ev.dateKey >= baseDate) || examEvents[examEvents.length - 1];
      if (nextOrRecent) {
        targetExamDate = nextOrRecent.dateKey;
        targetExamTitle = nextOrRecent.title;
      }
    }

    setExamDateKey(targetExamDate);
    setExamTitle(targetExamTitle || 'নির্ধারিত পরীক্ষা / মডেল টেস্ট');
    setExtraNotes('');
    setRegularClassesSuspended(true);

    // Auto-fill recipient phone if targeted to a specific teacher
    if (initialTeacherId) {
      const matchedT = teachers.find(t => t.id === initialTeacherId);
      setSelectedTeacherRecipientId(matchedT?.id || '');
      setRecipientPhone(matchedT?.phone || '');
    } else {
      setSelectedTeacherRecipientId('');
      setRecipientPhone('');
    }
  }, [
    isOpen,
    initialMode,
    initialAudience,
    initialDate,
    initialExamTitle,
    initialTeacherId,
    todayStr,
    calendarOverrides,
    examEvents,
    teachers,
  ]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const teacherMap = useMemo(() => new Map(teachers.map(t => [t.id, t])), [teachers]);

  // Substitution items for the active date: prefer passed live items when date matches initialDate,
  // otherwise compute from saved proxyLogs for that date.
  const activeSubstitutionItems = useMemo<SubstitutionShareItem[]>(() => {
    if (
      initialSubstitutionItems &&
      initialDate &&
      selectedDate === initialDate &&
      initialSubstitutionItems.length > 0
    ) {
      return initialSubstitutionItems;
    }
    return convertProxyLogsToShareItems(proxyLogs, selectedDate);
  }, [initialSubstitutionItems, initialDate, selectedDate, proxyLogs]);

  const activeAbsentTeacherNames = useMemo(() => {
    if (
      initialAbsentTeacherNames.length > 0 &&
      initialDate &&
      selectedDate === initialDate
    ) {
      return initialAbsentTeacherNames;
    }
    const seen = new Set<string>();
    const names: string[] = [];
    activeSubstitutionItems.forEach(item => {
      if (item.absentTeacherName && !seen.has(item.absentTeacherName)) {
        seen.add(item.absentTeacherName);
        names.push(item.absentTeacherName);
      }
    });
    return names;
  }, [initialAbsentTeacherNames, initialDate, selectedDate, activeSubstitutionItems]);

  // Group substitutions by substitute teacher for quick 1-click personal WhatsApp send
  const substituteTeacherSummary = useMemo(() => {
    const grouped = new Map<
      string,
      { teacher: Teacher; items: SubstitutionShareItem[] }
    >();

    for (const item of activeSubstitutionItems) {
      if (!item.substituteTeacherId) continue;
      const teacherObj = teacherMap.get(item.substituteTeacherId) || {
        id: item.substituteTeacherId,
        name: item.substituteTeacherName,
        initials: item.substituteTeacherName.slice(0, 3).toUpperCase(),
        designation: 'Teacher',
        subjectIds: [],
        maxConsecutivePeriods: 2,
        maxDailyPeriods: 4,
      };
      const existing = grouped.get(teacherObj.id);
      if (existing) {
        existing.items.push(item);
      } else {
        grouped.set(teacherObj.id, { teacher: teacherObj, items: [item] });
      }
    }

    return Array.from(grouped.values()).sort((a, b) =>
      a.teacher.name.localeCompare(b.teacher.name)
    );
  }, [activeSubstitutionItems, teacherMap]);

  const selectedGuardianClass = useMemo(
    () => classes.find(c => c.id === guardianClassFilterId) || null,
    [classes, guardianClassFilterId]
  );

  const teachersWithPhones = useMemo(
    () =>
      [...teachers].sort((a, b) => {
        const hasA = Boolean(a.phone?.trim());
        const hasB = Boolean(b.phone?.trim());
        if (hasA !== hasB) return hasA ? -1 : 1;
        return a.name.localeCompare(b.name);
      }),
    [teachers]
  );

  const activeTemplateKey: WhatsAppTemplateKey = useMemo(() => {
    if (noticeMode === 'exam') {
      return audience === 'teachers' ? 'examTeachers' : 'examGuardians';
    }
    if (audience === 'teachers') {
      if (
        selectedSubTeacherId !== 'all' &&
        substituteTeacherSummary.some(entry => entry.teacher.id === selectedSubTeacherId)
      ) {
        return 'substitutionTeacherIndividual';
      }
      return 'substitutionTeachersGroup';
    }
    return 'substitutionGuardians';
  }, [noticeMode, audience, selectedSubTeacherId, substituteTeacherSummary]);

  const usingCustomSettingsTemplate = useMemo(
    () => isCustomTemplateActive(activeTemplateKey, settings.whatsappTemplates),
    [activeTemplateKey, settings.whatsappTemplates]
  );

  // Build dynamic template message
  const generatedMessage = useMemo(() => {
    const dashboardUrl = includeDashboardLink ? buildPublicDashboardUrl() : undefined;

    if (noticeMode === 'exam') {
      return formatExamNoticeMessage({
        schoolName: settings.schoolName,
        principalName: settings.principalName,
        audience,
        dateKey: examDateKey,
        examTitle: examTitle.trim() || 'নির্ধারিত পরীক্ষা / মডেল টেস্ট',
        examTime,
        reportingTime,
        targetClasses,
        extraNotes,
        nextRegularClassLabel: initialNextRegularClassLabel,
        regularClassesSuspended,
        dashboardUrl,
        customTemplates: settings.whatsappTemplates,
      });
    }

    if (audience === 'teachers') {
      if (selectedSubTeacherId !== 'all') {
        const found = substituteTeacherSummary.find(
          entry => entry.teacher.id === selectedSubTeacherId
        );
        if (found) {
          return formatIndividualTeacherSubstitutionNotice({
            schoolName: settings.schoolName,
            principalName: settings.principalName,
            dateKey: selectedDate,
            teacher: found.teacher,
            items: found.items,
            customTemplates: settings.whatsappTemplates,
          });
        }
      }
      return formatSubstitutionNoticeForTeachers({
        schoolName: settings.schoolName,
        principalName: settings.principalName,
        dateKey: selectedDate,
        items: activeSubstitutionItems,
        absentTeacherNames: activeAbsentTeacherNames,
        periodTimings,
        customTemplates: settings.whatsappTemplates,
      });
    }

    return formatSubstitutionNoticeForGuardians({
      schoolName: settings.schoolName,
      principalName: settings.principalName,
      dateKey: selectedDate,
      items: activeSubstitutionItems,
      classes,
      classFilterId: guardianClassFilterId || undefined,
      sectionFilterId: guardianSectionFilterId || undefined,
      dashboardUrl,
      customTemplates: settings.whatsappTemplates,
    });
  }, [
    noticeMode,
    audience,
    settings.schoolName,
    settings.principalName,
    settings.whatsappTemplates,
    examDateKey,
    examTitle,
    examTime,
    reportingTime,
    targetClasses,
    extraNotes,
    initialNextRegularClassLabel,
    regularClassesSuspended,
    includeDashboardLink,
    selectedSubTeacherId,
    substituteTeacherSummary,
    selectedDate,
    activeSubstitutionItems,
    activeAbsentTeacherNames,
    periodTimings,
    classes,
    guardianClassFilterId,
    guardianSectionFilterId,
  ]);

  useEffect(() => {
    if (!isMessageEdited) {
      setCustomMessage(generatedMessage);
    }
  }, [generatedMessage, isMessageEdited]);

  const effectiveMessage = isMessageEdited ? customMessage : generatedMessage;
  const whatsappLaunchUrl = useMemo(
    () => buildWhatsAppShareUrl(effectiveMessage, recipientPhone),
    [effectiveMessage, recipientPhone]
  );

  const normalizedPhonePreview = useMemo(
    () => normalizeWhatsAppPhone(recipientPhone),
    [recipientPhone]
  );

  const handleSelectSubTeacher = (teacherId: string) => {
    setSelectedSubTeacherId(teacherId);
    setIsMessageEdited(false);
    if (teacherId === 'all') {
      setSelectedTeacherRecipientId('');
      setRecipientPhone('');
    } else {
      const t = teacherMap.get(teacherId);
      setSelectedTeacherRecipientId(teacherId);
      setRecipientPhone(t?.phone || '');
    }
  };

  const handleSelectTeacherRecipient = (teacherId: string) => {
    setSelectedTeacherRecipientId(teacherId);
    if (!teacherId) {
      setRecipientPhone('');
      return;
    }
    const t = teacherMap.get(teacherId);
    setRecipientPhone(t?.phone || '');
  };

  const handleAddGuardianContact = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newContactLabel.trim();
    const phone = newContactPhone.trim();
    if (!label || !phone) return;
    const newItem: SavedGuardianContact = {
      id: `gc_${Date.now()}`,
      label,
      phone,
      ...(newContactClassId ? { classId: newContactClassId } : {}),
    };
    const next = [newItem, ...savedGuardianContacts];
    setSavedGuardianContacts(next);
    saveSavedGuardianContacts(next);
    setRecipientPhone(phone);
    setNewContactLabel('');
    setNewContactPhone('');
    setNewContactClassId('');
    setIsAddingContact(false);
  };

  const targetedSavedLogIds = useMemo(() => {
    if (noticeMode !== 'substitution') return [];
    return activeSubstitutionItems
      .filter(item => {
        if (!item.isSavedLog) return false;
        if (audience === 'teachers' && selectedSubTeacherId !== 'all') {
          return item.substituteTeacherId === selectedSubTeacherId;
        }
        return true;
      })
      .map(item => item.id);
  }, [noticeMode, audience, activeSubstitutionItems, selectedSubTeacherId]);

  const recordDispatchIfApplicable = () => {
    if (!onMarkDispatched || targetedSavedLogIds.length === 0) return;
    const targetName =
      audience === 'teachers' && selectedSubTeacherId !== 'all'
        ? teacherMap.get(selectedSubTeacherId)?.name || 'Teacher'
        : audience === 'guardians'
        ? 'অভিভাবক'
        : 'স্টাফ গ্রুপ';
    void onMarkDispatched(
      targetedSavedLogIds,
      `WhatsApp ডিসপ্যাচ (${selectedDate}): ${targetName} (${targetedSavedLogIds.length}টি)`
    );
  };

  const handleDeleteGuardianContact = (id: string) => {
    const next = savedGuardianContacts.filter(c => c.id !== id);
    setSavedGuardianContacts(next);
    saveSavedGuardianContacts(next);
  };

  const handleCopyMessage = async () => {
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(effectiveMessage);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = effectiveMessage;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setCopiedMessage(true);
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedMessage(false);
      }, 2500);
    }
  };

  if (!isOpen) return null;

  const selectedDateFormatted = formatReadableDateBnEn(
    noticeMode === 'exam' ? examDateKey : selectedDate
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="whatsapp-notice-modal-title"
      onClick={onClose}
    >
      <div
        className={`w-full ${
          isMobileView ? 'max-w-[420px]' : 'max-w-4xl'
        } max-h-[92vh] flex flex-col bg-white dark:bg-[#0c1420] rounded-2xl border border-stone-200 dark:border-emerald-500/25 shadow-2xl overflow-hidden`}
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#f7f5f0] dark:bg-[#08101a] border-b border-stone-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="whatsapp-notice-modal-title"
                className="text-sm sm:text-base font-extrabold text-stone-900 dark:text-white truncate"
              >
                WhatsApp Notice & Substitution Share
              </h2>
              <p className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
                {selectedDateFormatted.dateFormatted} · {selectedDateFormatted.dayBn} · শিক্ষক ও অভিভাবকদের জন্য তাৎক্ষণিক শেয়ার
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close WhatsApp share modal"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-stone-500 hover:text-stone-900 dark:text-slate-400 dark:hover:text-white hover:bg-stone-200/70 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode & Audience Control Strip */}
        <div className="px-4 sm:px-6 py-3 border-b border-stone-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0 bg-white dark:bg-[#0c1420]">
          {/* Notice Type Tabs */}
          <div className="flex items-center p-1 rounded-xl bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setNoticeMode('substitution');
                setIsMessageEdited(false);
              }}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                noticeMode === 'substitution'
                  ? 'bg-[#145343] text-white dark:bg-emerald-600'
                  : 'text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>বদলি / প্রক্সি নোটিশ</span>
              <span className="font-mono tabular-nums text-[11px] opacity-85">
                ({activeSubstitutionItems.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNoticeMode('exam');
                setIsMessageEdited(false);
              }}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                noticeMode === 'exam'
                  ? 'bg-[#145343] text-white dark:bg-emerald-600'
                  : 'text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>পরীক্ষার নোটিশ (Exam)</span>
            </button>
          </div>

          {/* Audience Switcher */}
          <div className="flex items-center p-1 rounded-xl bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setAudience('teachers');
                setIsMessageEdited(false);
              }}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                audience === 'teachers'
                  ? 'bg-stone-900 text-white dark:bg-slate-200 dark:text-slate-950'
                  : 'text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>শিক্ষকবৃন্দ</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAudience('guardians');
                setSelectedTeacherRecipientId('');
                setIsMessageEdited(false);
              }}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                audience === 'guardians'
                  ? 'bg-stone-900 text-white dark:bg-slate-200 dark:text-slate-950'
                  : 'text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>অভিভাবকবৃন্দ</span>
            </button>
          </div>
        </div>

        {/* Scrollable 2-Column Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Notice Parameters & Recipients */}
            <div className="lg:col-span-5 space-y-4">
              {noticeMode === 'substitution' ? (
                <div className="space-y-3 pb-4 border-b border-stone-200/80 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-stone-800 dark:text-slate-200">
                      প্রক্সির তারিখ নির্বাচন
                    </label>
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={e => {
                        if (!e.target.value) return;
                        setSelectedDate(e.target.value);
                        setSelectedSubTeacherId('all');
                        setIsMessageEdited(false);
                      }}
                      className="min-h-[36px] px-2.5 py-1 text-xs font-mono font-semibold bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                    />
                  </div>

                  {audience === 'teachers' ? (
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-stone-700 dark:text-slate-300">
                        নোটিশের ধরন (শিক্ষক)
                      </label>
                      <select
                        value={selectedSubTeacherId}
                        onChange={e => handleSelectSubTeacher(e.target.value)}
                        className="w-full min-h-[38px] px-2.5 py-1.5 text-xs font-semibold bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                      >
                        <option value="all">
                          সকল বদলি ক্লাসের পূর্ণ তালিকা ({activeSubstitutionItems.length}টি ক্লাস)
                        </option>
                        {substituteTeacherSummary.map(entry => (
                          <option key={entry.teacher.id} value={entry.teacher.id}>
                            শুধু {entry.teacher.name} ({entry.items.length}টি ক্লাস)
                            {entry.teacher.phone ? ` · ${entry.teacher.phone}` : ''}
                          </option>
                        ))}
                      </select>

                      {/* 1-Click Direct WhatsApp Links per Assigned Substitute Teacher */}
                      {substituteTeacherSummary.length > 0 && (
                        <div className="pt-1 space-y-1.5">
                          <div className="text-[11px] font-semibold text-stone-500 dark:text-slate-400">
                            এক ক্লিকে সংশ্লিষ্ট শিক্ষককে সরাসরি পাঠান:
                          </div>
                          <div className="max-h-44 overflow-y-auto divide-y divide-stone-100 dark:divide-slate-800/80 border border-stone-200/80 dark:border-slate-800 rounded-xl">
                            {substituteTeacherSummary.map(entry => {
                              const personalMsg = formatIndividualTeacherSubstitutionNotice({
                                schoolName: settings.schoolName,
                                principalName: settings.principalName,
                                dateKey: selectedDate,
                                teacher: entry.teacher,
                                items: entry.items,
                                customTemplates: settings.whatsappTemplates,
                              });
                              const personalUrl = buildWhatsAppShareUrl(
                                personalMsg,
                                entry.teacher.phone
                              );
                              const isSelected = selectedSubTeacherId === entry.teacher.id;
                              return (
                                <div
                                  key={entry.teacher.id}
                                  className={`px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                                    isSelected
                                      ? 'bg-[#eef5f2] dark:bg-emerald-950/30'
                                      : 'bg-white dark:bg-[#0c1420]'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleSelectSubTeacher(entry.teacher.id)}
                                    className="text-left min-w-0 flex-1 cursor-pointer"
                                  >
                                    <div className="font-bold text-stone-900 dark:text-white truncate">
                                      {entry.teacher.name}
                                    </div>
                                    <div className="text-[11px] text-stone-500 dark:text-slate-400 font-mono tabular-nums truncate">
                                      {entry.items.length}টি প্রক্সি
                                      {entry.teacher.phone ? ` · ${entry.teacher.phone}` : ' · নম্বর সংযুক্ত নয়'}
                                    </div>
                                  </button>
                                  <a
                                    href={personalUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                                  >
                                    <MessageCircle className="w-3 h-3" />
                                    <span>Send</span>
                                  </a>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-stone-600 dark:text-slate-400 mb-1">
                            শ্রেণি ফিল্টার (অভিভাবক)
                          </label>
                          <select
                            value={guardianClassFilterId}
                            onChange={e => {
                              setGuardianClassFilterId(e.target.value);
                              setGuardianSectionFilterId('');
                              setIsMessageEdited(false);
                            }}
                            className="w-full min-h-[38px] px-2.5 py-1.5 text-xs font-semibold bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                          >
                            <option value="">সকল শ্রেণি</option>
                            {classes.map(cls => (
                              <option key={cls.id} value={cls.id}>
                                {cls.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-stone-600 dark:text-slate-400 mb-1">
                            সেকশন
                          </label>
                          <select
                            value={guardianSectionFilterId}
                            disabled={!selectedGuardianClass}
                            onChange={e => {
                              setGuardianSectionFilterId(e.target.value);
                              setIsMessageEdited(false);
                            }}
                            className="w-full min-h-[38px] px-2.5 py-1.5 text-xs font-semibold bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white disabled:opacity-50"
                          >
                            <option value="">সকল সেকশন</option>
                            {selectedGuardianClass?.sections.map(sec => (
                              <option key={sec.id} value={sec.id}>
                                {sec.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3 pb-4 border-b border-stone-200/80 dark:border-slate-800">
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 dark:text-slate-400 mb-1">
                      ক্যালেন্ডার পরীক্ষার তারিখ / তালিকা
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={examDateKey}
                        onChange={e => {
                          const nextDate = e.target.value;
                          if (!nextDate) return;
                          setExamDateKey(nextDate);
                          const autoTitle = resolveExamTitleForDate(nextDate, calendarOverrides);
                          if (autoTitle) setExamTitle(autoTitle);
                          setIsMessageEdited(false);
                        }}
                        className="min-h-[38px] px-2.5 py-1 text-xs font-mono font-semibold bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                      />
                      <select
                        value={
                          examEvents.some(ev => ev.dateKey === examDateKey) ? examDateKey : ''
                        }
                        onChange={e => {
                          const chosen = examEvents.find(ev => ev.dateKey === e.target.value);
                          if (!chosen) return;
                          setExamDateKey(chosen.dateKey);
                          setExamTitle(chosen.title);
                          setIsMessageEdited(false);
                        }}
                        className="min-h-[38px] px-2 py-1 text-xs font-semibold bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                      >
                        <option value="">ক্যালেন্ডারের পরীক্ষা বাছুন</option>
                        {examEvents.map(ev => (
                          <option key={ev.dateKey} value={ev.dateKey}>
                            {ev.dateKey} · {ev.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 dark:text-slate-400 mb-1">
                      পরীক্ষার নাম / শিরোনাম
                    </label>
                    <input
                      type="text"
                      value={examTitle}
                      onChange={e => {
                        setExamTitle(e.target.value);
                        setIsMessageEdited(false);
                      }}
                      placeholder="যেমন: Annual Examination (Play–IX)"
                      className="w-full min-h-[38px] px-3 py-1.5 text-xs bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-600 dark:text-slate-400 mb-1">
                        পরীক্ষার সময়
                      </label>
                      <input
                        type="text"
                        value={examTime}
                        onChange={e => {
                          setExamTime(e.target.value);
                          setIsMessageEdited(false);
                        }}
                        className="w-full min-h-[36px] px-2.5 py-1 text-xs bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-600 dark:text-slate-400 mb-1">
                        উপস্থিতির সময় (Reporting)
                      </label>
                      <input
                        type="text"
                        value={reportingTime}
                        onChange={e => {
                          setReportingTime(e.target.value);
                          setIsMessageEdited(false);
                        }}
                        className="w-full min-h-[36px] px-2.5 py-1 text-xs bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 dark:text-slate-400 mb-1">
                      আওতাভুক্ত শ্রেণি ও বিশেষ নির্দেশনা
                    </label>
                    <input
                      type="text"
                      value={targetClasses}
                      onChange={e => {
                        setTargetClasses(e.target.value);
                        setIsMessageEdited(false);
                      }}
                      placeholder="শ্রেণি (যেমন: Class V & VIII)"
                      className="w-full min-h-[36px] px-2.5 py-1 text-xs mb-2 bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={extraNotes}
                      onChange={e => {
                        setExtraNotes(e.target.value);
                        setIsMessageEdited(false);
                      }}
                      placeholder="অতিরিক্ত নির্দেশনা (ঐচ্ছিক, যেমন: রুম নং / প্রবেশপত্র নির্দেশনা)"
                      className="w-full min-h-[36px] px-2.5 py-1 text-xs bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs text-stone-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={regularClassesSuspended}
                      onChange={e => {
                        setRegularClassesSuspended(e.target.checked);
                        setIsMessageEdited(false);
                      }}
                      className="rounded border-stone-300 text-[#145343] focus:ring-[#145343]"
                    />
                    <span>নিয়মিত শ্রেণি পাঠদান স্থগিত মর্মে উল্লেখ করুন</span>
                  </label>
                </div>
              )}

              {/* Direct Recipient Phone / Contact Picker */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-stone-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>প্রাপক WhatsApp নম্বর (ঐচ্ছিক)</span>
                  </label>
                  {recipientPhone && (
                    <button
                      type="button"
                      onClick={() => {
                        setRecipientPhone('');
                        setSelectedTeacherRecipientId('');
                      }}
                      className="text-[11px] font-semibold text-stone-500 hover:text-stone-800 dark:hover:text-white cursor-pointer"
                    >
                      নম্বর মুছুন
                    </button>
                  )}
                </div>

                {audience === 'teachers' && (
                  <select
                    value={selectedTeacherRecipientId}
                    onChange={e => handleSelectTeacherRecipient(e.target.value)}
                    className="w-full min-h-[38px] px-2.5 py-1.5 text-xs font-semibold bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                  >
                    <option value="">— শিক্ষক ডিরেক্টরি থেকে বাছুন (বা WhatsApp গ্রুপে দিন) —</option>
                    {teachersWithPhones.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.initials})
                        {t.phone ? ` · ${t.phone}` : ' · নম্বর সংযুক্ত নেই'}
                      </option>
                    ))}
                  </select>
                )}

                <input
                  type="tel"
                  value={recipientPhone}
                  onChange={e => setRecipientPhone(e.target.value)}
                  placeholder="যেমন: 017XXXXXXXX বা +88017... (ফাঁকা রাখলে গ্রুপ/কন্টাক্ট বাছতে পারবেন)"
                  className="w-full min-h-[38px] px-3 py-1.5 text-xs font-mono bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white placeholder:font-sans"
                />

                <div className="text-[11px] text-stone-500 dark:text-slate-400">
                  {normalizedPhonePreview ? (
                    <span className="text-emerald-700 dark:text-emerald-400 font-medium font-mono tabular-nums">
                      ডাইরেক্ট চ্যাট: +{normalizedPhonePreview}
                    </span>
                  ) : (
                    <span>
                      নম্বর ফাঁকা রাখলে WhatsApp-এর Contact / Guardian Group / Teacher Group নির্বাচক খুলবে।
                    </span>
                  )}
                </div>

                {/* Guardian Saved Quick Contacts (Local convenience directory) */}
                {audience === 'guardians' && (
                  <div className="pt-2 border-t border-stone-200/80 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-stone-700 dark:text-slate-300">
                        সংরক্ষিত অভিভাবক / ক্লাস প্রতিনিধি ({savedGuardianContacts.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsAddingContact(v => !v)}
                        className="text-[11px] font-bold text-[#145343] dark:text-emerald-400 flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{isAddingContact ? 'বাতিল' : 'নতুন নম্বর সংরক্ষণ'}</span>
                      </button>
                    </div>

                    {isAddingContact && (
                      <form
                        onSubmit={handleAddGuardianContact}
                        className="p-2.5 rounded-xl bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-800 space-y-2"
                      >
                        <input
                          type="text"
                          required
                          value={newContactLabel}
                          onChange={e => setNewContactLabel(e.target.value)}
                          placeholder="নাম / শ্রেণি (যেমন: Class 8-A অভিভাবক প্রতিনিধি)"
                          className="w-full min-h-[34px] px-2.5 py-1 text-xs bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                        />
                        <div className="flex items-center gap-2">
                          <input
                            type="tel"
                            required
                            value={newContactPhone}
                            onChange={e => setNewContactPhone(e.target.value)}
                            placeholder="017XXXXXXXX"
                            className="flex-1 min-h-[34px] px-2.5 py-1 text-xs font-mono bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                          />
                          <button
                            type="submit"
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-[#145343] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                          >
                            সেভ
                          </button>
                        </div>
                      </form>
                    )}

                    {savedGuardianContacts.length > 0 && (
                      <div className="max-h-32 overflow-y-auto divide-y divide-stone-100 dark:divide-slate-800 border border-stone-200/80 dark:border-slate-800 rounded-xl">
                        {savedGuardianContacts.map(contact => (
                          <div
                            key={contact.id}
                            className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs hover:bg-stone-50 dark:hover:bg-slate-800/50"
                          >
                            <button
                              type="button"
                              onClick={() => setRecipientPhone(contact.phone)}
                              className="text-left min-w-0 flex-1 cursor-pointer"
                            >
                              <span className="font-semibold text-stone-800 dark:text-slate-200 truncate block">
                                {contact.label}
                              </span>
                              <span className="text-[11px] font-mono text-stone-500 dark:text-slate-400">
                                {contact.phone}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteGuardianContact(contact.id)}
                              aria-label={`Remove ${contact.label}`}
                              className="p-1 text-stone-400 hover:text-rose-600 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <label className="flex items-center gap-2 text-xs text-stone-600 dark:text-slate-400 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={includeDashboardLink}
                    onChange={e => {
                      setIncludeDashboardLink(e.target.checked);
                      setIsMessageEdited(false);
                    }}
                    className="rounded border-stone-300 text-[#145343] focus:ring-[#145343]"
                  />
                  <span>মেসেজে লাইভ রুটিন/ড্যাশবোর্ড লিংক যুক্ত করুন</span>
                </label>
              </div>
            </div>

            {/* Right Column: Live Editable WhatsApp Message Preview */}
            <div className="lg:col-span-7 flex flex-col space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs font-bold text-stone-800 dark:text-slate-200 flex items-center gap-1.5 flex-wrap">
                  <CalendarDays className="w-3.5 h-3.5 text-[#145343] dark:text-emerald-400" />
                  <span>WhatsApp বার্তার প্রিভিউ (সম্পাদনাযোগ্য)</span>
                  {usingCustomSettingsTemplate && (
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      · কাস্টম টেমপ্লেট (Settings)
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {onSaveTemplates && (
                    <button
                      type="button"
                      onClick={() => setIsTemplateModalOpen(true)}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#bfd5cc] dark:border-emerald-800 bg-[#eef5f2] dark:bg-emerald-950/50 text-[#145343] dark:text-emerald-300 hover:bg-[#dfece6] text-[11px] font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                      <span>টেমপ্লেট কাস্টমাইজ করুন</span>
                    </button>
                  )}
                  {isMessageEdited && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMessageEdited(false);
                        setCustomMessage(generatedMessage);
                      }}
                      className="text-[11px] font-bold text-[#145343] dark:text-emerald-400 flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>মূল টেমপ্লেটে ফিরুন</span>
                    </button>
                  )}
                </div>
              </div>

              <textarea
                value={effectiveMessage}
                onChange={e => {
                  setIsMessageEdited(true);
                  setCustomMessage(e.target.value);
                }}
                rows={15}
                className="w-full p-3.5 text-xs sm:text-[13px] leading-relaxed font-sans bg-[#f9f8f4] dark:bg-[#08101b] border border-stone-200 dark:border-slate-800 rounded-xl text-stone-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/35 focus:border-emerald-600 resize-y"
              />

              <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-slate-400 flex-wrap">
                <span>
                  Settings → WhatsApp Notice Templates থেকে স্থায়ী টেমপ্লেট কাস্টমাইজ করা যায়।
                </span>
                <span className="font-mono tabular-nums">
                  {effectiveMessage.length} chars
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#f7f5f0] dark:bg-[#08101a] border-t border-stone-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <div className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
            {audience === 'teachers'
              ? 'লক্ষ্য: শিক্ষক / বদলি শিক্ষক / স্টাফ গ্রুপ'
              : 'লক্ষ্য: অভিভাবক গ্রুপ / শ্রেণি অভিভাবক প্রতিনিধি'}
          </div>

          <div className="flex items-center justify-end gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-stone-700 dark:text-slate-200 text-xs font-bold hover:bg-stone-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              বন্ধ করুন
            </button>

            <button
              type="button"
              onClick={() => {
                recordDispatchIfApplicable();
                void handleCopyMessage();
              }}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-[#bfd5cc] dark:border-emerald-800 bg-[#eef5f2] dark:bg-emerald-950/60 text-[#145343] dark:text-emerald-300 hover:bg-[#dfece6] dark:hover:bg-emerald-900/60 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedMessage ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>কপি হয়েছে!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>বার্তা কপি করুন</span>
                </>
              )}
            </button>

            <a
              href={whatsappLaunchUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={recordDispatchIfApplicable}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-extrabold flex items-center gap-2 shadow-xs transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4" />
              <span>
                {normalizedPhonePreview ? 'সরাসরি WhatsApp-এ পাঠান' : 'WhatsApp-এ শেয়ার করুন'}
              </span>
              <ExternalLink className="w-3.5 h-3.5 opacity-85" />
            </a>
          </div>
        </div>
      </div>

      {onSaveTemplates && (
        <WhatsAppTemplateModal
          isOpen={isTemplateModalOpen}
          onClose={() => setIsTemplateModalOpen(false)}
          settings={settings}
          teachers={teachers}
          classes={classes}
          initialTemplateKey={activeTemplateKey}
          onSaveTemplates={cleaned => {
            onSaveTemplates(cleaned);
            setIsMessageEdited(false);
          }}
        />
      )}
    </div>
  );
};
