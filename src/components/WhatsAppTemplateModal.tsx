import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  SchoolClass,
  SchoolSettings,
  Subject,
  Teacher,
  WhatsAppMessageTemplates,
  WhatsAppTemplateKey,
} from '../types';
import {
  buildTemplatePreviewVariables,
  cleanWhatsAppTemplatesMap,
  DEFAULT_WHATSAPP_TEMPLATES,
  getUnknownTemplatePlaceholders,
  isCustomTemplateActive,
  renderWhatsAppTemplate,
  TemplatePreviewScenario,
  WHATSAPP_TEMPLATE_META,
} from '../utils/whatsappShare';
import { useViewMode } from '../context/ViewModeContext';
import {
  AlertTriangle,
  Check,
  Copy,
  Eye,
  FileCode2,
  MessageCircle,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';

interface WhatsAppTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: SchoolSettings;
  teachers?: Teacher[];
  classes?: SchoolClass[];
  subjects?: Subject[];
  initialTemplateKey?: WhatsAppTemplateKey;
  draftTemplates?: WhatsAppMessageTemplates;
  schoolNameOverride?: string;
  principalNameOverride?: string;
  onSaveTemplates: (cleanedTemplates: WhatsAppMessageTemplates) => void;
  saveButtonLabel?: string;
}

const TEMPLATE_SHORT_LABELS: Record<WhatsAppTemplateKey, string> = {
  substitutionTeachersGroup: 'প্রক্সি (শিক্ষক গ্রুপ)',
  substitutionTeacherIndividual: 'প্রক্সি (একক শিক্ষক)',
  substitutionGuardians: 'প্রক্সি (অভিভাবক)',
  examTeachers: 'পরীক্ষা (শিক্ষক)',
  examGuardians: 'পরীক্ষা (অভিভাবক)',
};

/**
 * Safely renders basic WhatsApp inline markup (*bold*, _italic_, ~strike~) without HTML injection.
 */
function renderFormattedWhatsAppLine(line: string, lineKey: number): React.ReactNode {
  if (!line) return '\u00A0';

  const parts: React.ReactNode[] = [];
  const tokenRegex = /(\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let segIndex = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    const inner = token.slice(1, -1);
    if (token.startsWith('*')) {
      parts.push(
        <strong key={`${lineKey}-b-${segIndex}`} className="font-bold text-stone-950 dark:text-white">
          {inner}
        </strong>
      );
    } else if (token.startsWith('_')) {
      parts.push(
        <em key={`${lineKey}-i-${segIndex}`} className="italic">
          {inner}
        </em>
      );
    } else if (token.startsWith('~')) {
      parts.push(
        <del key={`${lineKey}-s-${segIndex}`} className="line-through opacity-75">
          {inner}
        </del>
      );
    }
    lastIndex = match.index + token.length;
    segIndex += 1;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return parts.length > 0 ? parts : line;
}

export const WhatsAppTemplateModal: React.FC<WhatsAppTemplateModalProps> = ({
  isOpen,
  onClose,
  settings,
  teachers = [],
  classes = [],
  subjects = [],
  initialTemplateKey = 'substitutionTeachersGroup',
  draftTemplates,
  schoolNameOverride,
  principalNameOverride,
  onSaveTemplates,
  saveButtonLabel = 'টেমপ্লেট সংরক্ষণ করুন',
}) => {
  const { isMobileView } = useViewMode();

  const [templates, setTemplates] = useState<WhatsAppMessageTemplates>({});
  const [activeKey, setActiveKey] = useState<WhatsAppTemplateKey>(initialTemplateKey);
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');
  const [showSampleControls, setShowSampleControls] = useState<boolean>(false);
  const [copiedPreview, setCopiedPreview] = useState<boolean>(false);

  const regularTeachers = useMemo(
    () => teachers.filter(t => !t.isBlockTeacher),
    [teachers]
  );

  const [scenario, setScenario] = useState<TemplatePreviewScenario>(() => ({
    schoolName: schoolNameOverride || settings.schoolName,
    principalName: principalNameOverride || settings.principalName || 'অধ্যক্ষ',
    substituteTeacherName: regularTeachers[0]?.name || 'কামরুল হাসান',
    substituteTeacherInitials: regularTeachers[0]?.initials || 'KH',
    substituteTeacherDesignation: regularTeachers[0]?.designation || 'Assistant Teacher',
    absentTeacherName: regularTeachers[1]?.name || 'রহিম উদ্দিন',
    className: classes[0]?.name || 'Class VIII',
    sectionName: classes[0]?.sections[0]?.name || 'A',
    periodLabel: settings.periodTimings[1]?.label || '2nd Period',
    periodTime: settings.periodTimings[1]
      ? `${settings.periodTimings[1].startTime} - ${settings.periodTimings[1].endTime}`
      : '10:15 AM - 11:00 AM',
    subjectName: subjects[0]?.name || 'Mathematics',
    room: '204',
    examTitle: 'বার্ষিক পরীক্ষা / মডেল টেস্ট',
    targetClasses: 'Class VI – X',
    examTime: '10:00 AM – 01:00 PM',
    reportingTime: '09:30 AM',
    extraNotes: 'প্রবেশপত্র ও পূর্ণ স্কুল ইউনিফর্মসহ উপস্থিত হতে হবে।',
    includeDashboardLink: true,
  }));

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const baseTemplates = draftTemplates ?? settings.whatsappTemplates ?? {};
    setTemplates({ ...baseTemplates });
    setActiveKey(initialTemplateKey);
    setMobilePane('editor');
    setCopiedPreview(false);

    const firstTeacher = regularTeachers[0];
    const secondTeacher = regularTeachers[1] || regularTeachers[0];
    const secondPeriod = settings.periodTimings.find(p => !p.isBreak) || settings.periodTimings[0];

    setScenario({
      schoolName: (schoolNameOverride ?? settings.schoolName) || 'My School',
      principalName: (principalNameOverride ?? settings.principalName) || 'অধ্যক্ষ',
      substituteTeacherName: firstTeacher?.name || 'কামরুল হাসান',
      substituteTeacherInitials: firstTeacher?.initials || 'KH',
      substituteTeacherDesignation: firstTeacher?.designation || 'Assistant Teacher',
      absentTeacherName:
        secondTeacher && secondTeacher.id !== firstTeacher?.id
          ? secondTeacher.name
          : 'রহিম উদ্দিন',
      className: classes[0]?.name || 'Class VIII',
      sectionName: classes[0]?.sections[0]?.name || 'A',
      periodLabel: secondPeriod?.label || '2nd Period',
      periodTime: secondPeriod
        ? `${secondPeriod.startTime} - ${secondPeriod.endTime}`
        : '10:15 AM - 11:00 AM',
      subjectName: subjects[0]?.name || 'Mathematics',
      room: classes[0]?.sections[0]?.roomNumber || '204',
      examTitle: 'বার্ষিক পরীক্ষা / মডেল টেস্ট',
      targetClasses: 'Class VI – X',
      examTime: '10:00 AM – 01:00 PM',
      reportingTime: '09:30 AM',
      extraNotes: 'প্রবেশপত্র ও পূর্ণ স্কুল ইউনিফর্মসহ উপস্থিত হতে হবে।',
      includeDashboardLink: true,
    });
  }, [
    isOpen,
    initialTemplateKey,
    draftTemplates,
    settings,
    schoolNameOverride,
    principalNameOverride,
    regularTeachers,
    classes,
    subjects,
  ]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const activeMeta = useMemo(
    () => WHATSAPP_TEMPLATE_META.find(m => m.key === activeKey) || WHATSAPP_TEMPLATE_META[0],
    [activeKey]
  );

  const activeTemplateValue =
    templates[activeKey] !== undefined ? templates[activeKey]! : DEFAULT_WHATSAPP_TEMPLATES[activeKey];

  const isActiveCustomized = isCustomTemplateActive(activeKey, templates);

  const customCount = useMemo(
    () => WHATSAPP_TEMPLATE_META.filter(m => isCustomTemplateActive(m.key, templates)).length,
    [templates]
  );

  const unknownPlaceholders = useMemo(
    () => getUnknownTemplatePlaceholders(activeKey, activeTemplateValue),
    [activeKey, activeTemplateValue]
  );

  const liveRenderedPreview = useMemo(() => {
    const vars = buildTemplatePreviewVariables(activeKey, scenario);
    const source =
      activeTemplateValue.trim().length > 0
        ? activeTemplateValue
        : DEFAULT_WHATSAPP_TEMPLATES[activeKey];
    return renderWhatsAppTemplate(source, vars);
  }, [activeKey, activeTemplateValue, scenario]);

  const previewLines = useMemo(() => liveRenderedPreview.split('\n'), [liveRenderedPreview]);

  if (!isOpen) return null;

  const isExamTemplate = activeKey === 'examTeachers' || activeKey === 'examGuardians';

  const handleTemplateChange = (val: string) => {
    setTemplates(prev => ({
      ...prev,
      [activeKey]: val,
    }));
  };

  const handleResetActive = () => {
    setTemplates(prev => {
      const next = { ...prev };
      delete next[activeKey];
      return next;
    });
  };

  const handleResetAll = () => {
    setTemplates({});
  };

  const handleInsertPlaceholder = (token: string) => {
    const el = textareaRef.current;
    const current = activeTemplateValue;
    if (el) {
      const start = el.selectionStart ?? current.length;
      const end = el.selectionEnd ?? current.length;
      const updated = current.slice(0, start) + token + current.slice(end);
      handleTemplateChange(updated);
      window.requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          const pos = start + token.length;
          textareaRef.current.setSelectionRange(pos, pos);
        }
      });
    } else {
      const spacer = current.endsWith('\n') || current.length === 0 ? '' : ' ';
      handleTemplateChange(`${current}${spacer}${token}`);
    }
  };

  const handleCopyPreview = async () => {
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(liveRenderedPreview);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = liveRenderedPreview;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setCopiedPreview(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedPreview(false), 2200);
    }
  };

  const handleSave = () => {
    const cleaned = cleanWhatsAppTemplatesMap(templates);
    onSaveTemplates(cleaned);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="whatsapp-template-studio-title"
      onClick={onClose}
    >
      <div
        className={`w-full ${
          isMobileView ? 'max-w-[430px]' : 'max-w-5xl'
        } max-h-[92vh] flex flex-col bg-white dark:bg-[#0c1420] rounded-2xl border border-stone-200 dark:border-slate-800 shadow-2xl overflow-hidden`}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#f7f5f0] dark:bg-[#08101a] border-b border-stone-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#145343] dark:bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="whatsapp-template-studio-title"
                className="text-sm sm:text-base font-extrabold text-stone-900 dark:text-white truncate"
              >
                WhatsApp Message Template Customizer
              </h2>
              <p className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
                ডাইনামিক ভ্যারিয়েবল (শিক্ষকের নাম, বদলি বিস্তারিত) · পাশাপাশি লাইভ WhatsApp প্রিভিউ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs font-mono tabular-nums text-stone-500 dark:text-slate-400">
              {customCount}/{WHATSAPP_TEMPLATE_META.length} কাস্টম
            </span>
            {customCount > 0 && (
              <button
                type="button"
                onClick={handleResetAll}
                className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>সব রিসেট</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close template customizer"
              className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-stone-500 hover:text-stone-900 dark:text-slate-400 dark:hover:text-white hover:bg-stone-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Template Selector Bar */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-stone-200/80 dark:border-slate-800 bg-white dark:bg-[#0c1420] flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
            {WHATSAPP_TEMPLATE_META.map(meta => {
              const isSelected = meta.key === activeKey;
              const isModified = isCustomTemplateActive(meta.key, templates);
              return (
                <button
                  key={meta.key}
                  type="button"
                  onClick={() => setActiveKey(meta.key)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[#145343] text-white border-[#145343] dark:bg-emerald-600 dark:border-emerald-600'
                      : 'bg-[#f7f5f0] dark:bg-slate-900 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-800 hover:border-emerald-500/60'
                  }`}
                >
                  <span>{TEMPLATE_SHORT_LABELS[meta.key]}</span>
                  {isModified && (
                    <Check
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected ? 'text-emerald-200' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Mobile Editor/Preview Switcher */}
          <div className="flex lg:hidden items-center p-1 rounded-lg bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => setMobilePane('editor')}
              className={`flex-1 min-h-[34px] px-3 py-1 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                mobilePane === 'editor'
                  ? 'bg-stone-900 text-white dark:bg-slate-200 dark:text-slate-900'
                  : 'text-stone-600 dark:text-slate-300'
              }`}
            >
              <FileCode2 className="w-3.5 h-3.5" />
              <span>টেমপ্লেট এডিট</span>
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('preview')}
              className={`flex-1 min-h-[34px] px-3 py-1 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                mobilePane === 'preview'
                  ? 'bg-stone-900 text-white dark:bg-slate-200 dark:text-slate-900'
                  : 'text-stone-600 dark:text-slate-300'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>লাইভ প্রিভিউ</span>
            </button>
          </div>
        </div>

        {/* Split Editor + Live Preview Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Template Editor & Dynamic Placeholders */}
            <div
              className={`lg:col-span-6 space-y-3 ${
                mobilePane === 'editor' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-stone-900 dark:text-white truncate">
                    {activeMeta.title}
                  </h3>
                  <div className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5">
                    <span>{activeMeta.audienceLabel}</span>
                    <span aria-hidden="true"> · </span>
                    <span
                      className={
                        isActiveCustomized
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : ''
                      }
                    >
                      {isActiveCustomized ? 'কাস্টমাইজড টেমপ্লেট' : 'সিস্টেম ডিফল্ট'}
                    </span>
                  </div>
                </div>

                {isActiveCustomized && (
                  <button
                    type="button"
                    onClick={handleResetActive}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>ডিফল্ট রিসেট</span>
                  </button>
                )}
              </div>

              <p className="text-xs text-stone-600 dark:text-slate-400 leading-relaxed">
                {activeMeta.description}
              </p>

              <div className="space-y-1.5">
                <textarea
                  ref={textareaRef}
                  rows={11}
                  value={activeTemplateValue}
                  onChange={e => handleTemplateChange(e.target.value)}
                  placeholder={DEFAULT_WHATSAPP_TEMPLATES[activeKey]}
                  className="w-full p-3.5 text-xs sm:text-[13px] leading-relaxed font-sans bg-[#f9f8f4] dark:bg-[#08101b] border border-stone-300 dark:border-slate-700 rounded-xl text-stone-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/35 focus:border-emerald-600 resize-y"
                />
                <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-slate-400">
                  <span>*গাঢ়* লেখার জন্য তারকাচিহ্ন (*text*) ব্যবহার করুন।</span>
                  <span className="font-mono tabular-nums">
                    {activeTemplateValue.length} chars
                  </span>
                </div>
              </div>

              {unknownPlaceholders.length > 0 && (
                <div className="px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">অচেনা ভ্যারিয়েবল শনাক্ত হয়েছে: </span>
                    <span className="font-mono">{unknownPlaceholders.join(', ')}</span>
                    <span className="block text-[11px] opacity-85 mt-0.5">
                      পাঠানোর সময় এই অচেনা ভ্যারিয়েবলগুলো খালি থাকবে। নিচের তালিকা থেকে সঠিক ভ্যারিয়েবল ক্লিক করুন।
                    </span>
                  </div>
                </div>
              )}

              {/* Dynamic Placeholder Insert Buttons */}
              <div className="pt-2 border-t border-stone-200/80 dark:border-slate-800 space-y-2">
                <div className="text-[11px] font-bold text-stone-700 dark:text-slate-300">
                  ডাইনামিক ভ্যারিয়েবল যুক্ত করুন (কার্সারের স্থানে বসবে):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeMeta.placeholders.map(ph => (
                    <button
                      key={ph.token}
                      type="button"
                      onClick={() => handleInsertPlaceholder(ph.token)}
                      title={`Insert ${ph.token}`}
                      className="min-h-[34px] px-2.5 py-1 text-[11px] font-medium rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-stone-700 dark:text-slate-200 hover:border-emerald-500 hover:bg-[#eef5f2] dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                    >
                      <span className="font-mono font-semibold text-[#145343] dark:text-emerald-400">
                        {ph.token}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{ph.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: Live Rendered WhatsApp Preview & Interactive Sample Tester */}
            <div
              className={`lg:col-span-6 space-y-3 ${
                mobilePane === 'preview' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs font-extrabold text-stone-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-[#145343] dark:text-emerald-400" />
                  <span>লাইভ WhatsApp মেসেজ প্রিভিউ</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowSampleControls(v => !v)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                      showSampleControls
                        ? 'bg-stone-900 text-white border-stone-900 dark:bg-slate-200 dark:text-slate-900 dark:border-slate-200'
                        : 'bg-[#f7f5f0] dark:bg-slate-900 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700 hover:border-stone-400'
                    }`}
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>নমুনা ডাটা টেস্ট</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyPreview()}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-stone-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-slate-800 text-[11px] font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    {copiedPreview ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        <span>কপি হয়েছে</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>প্রিভিউ কপি</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Interactive Sample Scenario Controls (real teachers / substitute details) */}
              {showSampleControls && (
                <div className="p-3 rounded-xl border border-stone-200 dark:border-slate-800 bg-[#f7f5f0] dark:bg-slate-900/70 space-y-2.5">
                  {!isExamTemplate ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-stone-600 dark:text-slate-400 mb-1">
                          বদলি শিক্ষক (Substitute Teacher)
                        </label>
                        {regularTeachers.length > 0 ? (
                          <select
                            value={
                              regularTeachers.find(t => t.name === scenario.substituteTeacherName)
                                ?.id || ''
                            }
                            onChange={e => {
                              const t = regularTeachers.find(item => item.id === e.target.value);
                              if (!t) return;
                              setScenario(prev => ({
                                ...prev,
                                substituteTeacherName: t.name,
                                substituteTeacherInitials: t.initials || prev.substituteTeacherInitials,
                                substituteTeacherDesignation: t.designation || prev.substituteTeacherDesignation,
                              }));
                            }}
                            className="w-full min-h-[34px] px-2 py-1 text-xs bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                          >
                            {regularTeachers.map(t => (
                              <option key={t.id} value={t.id}>
                                {t.name} ({t.initials})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={scenario.substituteTeacherName}
                            onChange={e =>
                              setScenario(prev => ({
                                ...prev,
                                substituteTeacherName: e.target.value,
                              }))
                            }
                            className="w-full min-h-[34px] px-2.5 py-1 text-xs bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                          />
                        )}
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-stone-600 dark:text-slate-400 mb-1">
                          অনুপস্থিত শিক্ষক (Absent Teacher)
                        </label>
                        {regularTeachers.length > 0 ? (
                          <select
                            value={
                              regularTeachers.find(t => t.name === scenario.absentTeacherName)?.id ||
                              ''
                            }
                            onChange={e => {
                              const t = regularTeachers.find(item => item.id === e.target.value);
                              if (!t) return;
                              setScenario(prev => ({
                                ...prev,
                                absentTeacherName: t.name,
                              }));
                            }}
                            className="w-full min-h-[34px] px-2 py-1 text-xs bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                          >
                            <option value="">নমুনা শিক্ষক ({scenario.absentTeacherName})</option>
                            {regularTeachers.map(t => (
                              <option key={t.id} value={t.id}>
                                {t.name} ({t.initials})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={scenario.absentTeacherName}
                            onChange={e =>
                              setScenario(prev => ({
                                ...prev,
                                absentTeacherName: e.target.value,
                              }))
                            }
                            className="w-full min-h-[34px] px-2.5 py-1 text-xs bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                          />
                        )}
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-stone-600 dark:text-slate-400 mb-1">
                          শ্রেণি ও শাখা
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={scenario.className}
                            onChange={e =>
                              setScenario(prev => ({ ...prev, className: e.target.value }))
                            }
                            placeholder="Class VIII"
                            className="w-2/3 min-h-[34px] px-2 py-1 text-xs bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                          />
                          <input
                            type="text"
                            value={scenario.sectionName}
                            onChange={e =>
                              setScenario(prev => ({ ...prev, sectionName: e.target.value }))
                            }
                            placeholder="A"
                            className="w-1/3 min-h-[34px] px-2 py-1 text-xs bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-stone-600 dark:text-slate-400 mb-1">
                          বিষয় ও কক্ষ নং
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={scenario.subjectName}
                            onChange={e =>
                              setScenario(prev => ({ ...prev, subjectName: e.target.value }))
                            }
                            placeholder="Mathematics"
                            className="w-2/3 min-h-[34px] px-2 py-1 text-xs bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                          />
                          <input
                            type="text"
                            value={scenario.room}
                            onChange={e =>
                              setScenario(prev => ({ ...prev, room: e.target.value }))
                            }
                            placeholder="204"
                            className="w-1/3 min-h-[34px] px-2 py-1 text-xs font-mono bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-stone-600 dark:text-slate-400 mb-1">
                          পরীক্ষার শিরোনাম
                        </label>
                        <input
                          type="text"
                          value={scenario.examTitle}
                          onChange={e =>
                            setScenario(prev => ({ ...prev, examTitle: e.target.value }))
                          }
                          className="w-full min-h-[34px] px-2.5 py-1 text-xs bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-stone-600 dark:text-slate-400 mb-1">
                          আওতাভুক্ত শ্রেণি
                        </label>
                        <input
                          type="text"
                          value={scenario.targetClasses}
                          onChange={e =>
                            setScenario(prev => ({ ...prev, targetClasses: e.target.value }))
                          }
                          className="w-full min-h-[34px] px-2.5 py-1 text-xs bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-bold text-stone-600 dark:text-slate-400 mb-1">
                          বিশেষ নির্দেশনা (ঐচ্ছিক)
                        </label>
                        <input
                          type="text"
                          value={scenario.extraNotes}
                          onChange={e =>
                            setScenario(prev => ({ ...prev, extraNotes: e.target.value }))
                          }
                          className="w-full min-h-[34px] px-2.5 py-1 text-xs bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Realistic WhatsApp Preview Container */}
              <div className="rounded-2xl border border-stone-200 dark:border-slate-800 bg-[#efeae2] dark:bg-[#0b141a] overflow-hidden">
                {/* Preview Chat Top Strip */}
                <div className="px-4 py-2.5 bg-[#075e54] dark:bg-[#1f2c34] text-white flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">
                      {activeKey === 'substitutionTeacherIndividual'
                        ? scenario.substituteTeacherName
                        : activeMeta.audienceLabel}
                    </div>
                    <div className="text-[10px] text-emerald-100/80 truncate">
                      {scenario.schoolName}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono tabular-nums text-emerald-100/80 shrink-0">
                    WhatsApp Preview
                  </span>
                </div>

                {/* Message Bubble */}
                <div className="p-3.5 sm:p-4 max-h-[420px] overflow-y-auto">
                  <div className="bg-white dark:bg-[#182229] border border-stone-200/80 dark:border-slate-700/80 rounded-xl rounded-tl-xs px-3.5 py-3 shadow-2xs text-xs sm:text-[13px] leading-relaxed text-stone-800 dark:text-slate-100 space-y-0.5">
                    {previewLines.map((line, idx) => (
                      <div key={idx} className="break-words">
                        {renderFormattedWhatsAppLine(line, idx)}
                      </div>
                    ))}
                    <div className="pt-2 flex items-center justify-end gap-2 text-[10px] font-mono tabular-nums text-stone-400 dark:text-slate-500">
                      <span>{liveRenderedPreview.length} chars</span>
                      <span aria-hidden="true">·</span>
                      <span>17:21</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-stone-500 dark:text-slate-400">
                *তারকাচিহ্ন* যুক্ত অংশ WhatsApp-এ গাঢ় (Bold) আকারে প্রদর্শিত হবে এবং খালি ভ্যারিয়েবল লাইনগুলো স্বয়ংক্রিয়ভাবে পরিষ্কার হয়ে যাবে।
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#f7f5f0] dark:bg-[#08101a] border-t border-stone-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <div className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
            {customCount > 0
              ? `${customCount}টি কাস্টম টেমপ্লেট সক্রিয় রয়েছে · সেভ করলে সকল WhatsApp নোটিশে প্রয়োগ হবে`
              : 'বর্তমানে সকল নোটিশে সিস্টেম ডিফল্ট টেমপ্লেট ব্যবহৃত হচ্ছে'}
          </div>

          <div className="flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-stone-700 dark:text-slate-200 text-xs font-bold hover:bg-stone-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-[#145343] hover:bg-[#0f3f33] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {saveButtonLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
