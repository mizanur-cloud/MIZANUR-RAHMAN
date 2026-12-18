import React, { useMemo, useState } from 'react';
import {
  ProxyAcceptanceStatus,
  ProxyLogEntry,
  SchoolSettings,
  Teacher,
} from '../types';
import {
  buildWhatsAppShareUrl,
  formatIndividualTeacherSubstitutionNotice,
  formatSubstitutionNoticeForTeachers,
  normalizeWhatsAppPhone,
  SubstitutionShareItem,
} from '../utils/whatsappShare';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  MessageCircle,
  PhoneOff,
  Send,
  Sparkles,
  XCircle,
} from 'lucide-react';

interface ProxyDispatchQueueBarProps {
  selectedDate: string;
  settings: SchoolSettings;
  teachers: Teacher[];
  savedLogsForDate: ProxyLogEntry[];
  shareItems: SubstitutionShareItem[];
  absentTeacherNames: string[];
  onUpdateAcceptance: (
    logIds: string | string[],
    acceptanceStatus: ProxyAcceptanceStatus,
    summary: string
  ) => Promise<void> | void;
  onMarkWhatsAppDispatched: (logIds: string[], summary: string) => Promise<void> | void;
  onOpenWhatsAppModal: (teacherId?: string) => void;
  onOpenAutoSuggestForLog: (log: ProxyLogEntry) => void;
}

type QueueFilter = 'all' | 'unsent' | 'awaiting_reply';

function formatShortTime(iso?: string): string {
  if (!iso) return '';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const ProxyDispatchQueueBar: React.FC<ProxyDispatchQueueBarProps> = ({
  selectedDate,
  settings,
  teachers,
  savedLogsForDate,
  shareItems,
  absentTeacherNames,
  onUpdateAcceptance,
  onMarkWhatsAppDispatched,
  onOpenWhatsAppModal,
  onOpenAutoSuggestForLog,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [filter, setFilter] = useState<QueueFilter>('all');

  const teacherMap = useMemo(() => new Map(teachers.map(t => [t.id, t])), [teachers]);

  const stats = useMemo(() => {
    let accepted = 0;
    let declined = 0;
    let pending = 0;
    let sent = 0;
    for (const log of savedLogsForDate) {
      const acc = log.acceptanceStatus || 'pending';
      if (acc === 'accepted') accepted += 1;
      else if (acc === 'declined') declined += 1;
      else pending += 1;
      if (log.whatsappSentAt) sent += 1;
    }
    return {
      total: savedLogsForDate.length,
      accepted,
      declined,
      pending,
      sent,
      unsent: savedLogsForDate.length - sent,
    };
  }, [savedLogsForDate]);

  const savedShareItems = useMemo(() => {
    const onlySaved = shareItems.filter(item => item.isSavedLog);
    return onlySaved.length > 0 ? onlySaved : shareItems;
  }, [shareItems]);

  const teacherRows = useMemo(() => {
    const grouped = new Map<string, ProxyLogEntry[]>();
    for (const log of savedLogsForDate) {
      if (!log.proxyTeacherId) continue;
      const list = grouped.get(log.proxyTeacherId) || [];
      list.push(log);
      grouped.set(log.proxyTeacherId, list);
    }

    return Array.from(grouped.entries())
      .map(([teacherId, logs]) => {
        const sortedLogs = [...logs].sort((a, b) => a.periodIndex - b.periodIndex);
        const primaryLog = sortedLogs[0];
        const teacherObj: Teacher = teacherMap.get(teacherId) || {
          id: teacherId,
          name: primaryLog.proxyTeacherName,
          initials: primaryLog.proxyTeacherName.slice(0, 3).toUpperCase(),
          designation: 'Teacher',
          subjectIds: [],
          maxConsecutivePeriods: 2,
          maxDailyPeriods: 4,
        };
        const normalizedPhone = normalizeWhatsAppPhone(teacherObj.phone);
        const hasPhone = Boolean(normalizedPhone);
        const allSent = sortedLogs.every(l => Boolean(l.whatsappSentAt));
        const lastSentAt = sortedLogs
          .map(l => l.whatsappSentAt || '')
          .filter(Boolean)
          .sort()
          .pop();
        const totalSentCount = sortedLogs.reduce((acc, l) => Math.max(acc, l.whatsappSentCount || 0), 0);
        const messageText = formatIndividualTeacherSubstitutionNotice({
          schoolName: settings.schoolName,
          principalName: settings.principalName,
          dateKey: selectedDate,
          teacher: teacherObj,
          items: savedShareItems,
          customTemplates: settings.whatsappTemplates,
        });
        const whatsappUrl = buildWhatsAppShareUrl(messageText, teacherObj.phone);

        const anyDeclined = sortedLogs.some(l => l.acceptanceStatus === 'declined');
        const allAccepted = sortedLogs.every(l => l.acceptanceStatus === 'accepted');
        const aggregateAcceptance: ProxyAcceptanceStatus = anyDeclined
          ? 'declined'
          : allAccepted
          ? 'accepted'
          : 'pending';

        return {
          teacher: teacherObj,
          logs: sortedLogs,
          logIds: sortedLogs.map(l => l.id),
          hasPhone,
          allSent,
          lastSentAt,
          totalSentCount,
          whatsappUrl,
          aggregateAcceptance,
        };
      })
      .sort((a, b) => {
        if (a.aggregateAcceptance === 'declined' && b.aggregateAcceptance !== 'declined') return -1;
        if (b.aggregateAcceptance === 'declined' && a.aggregateAcceptance !== 'declined') return 1;
        if (!a.allSent && b.allSent) return -1;
        if (a.allSent && !b.allSent) return 1;
        return a.logs[0].periodIndex - b.logs[0].periodIndex;
      });
  }, [savedLogsForDate, teacherMap, settings, selectedDate, savedShareItems]);

  const filteredRows = useMemo(() => {
    if (filter === 'unsent') return teacherRows.filter(r => !r.allSent);
    if (filter === 'awaiting_reply') return teacherRows.filter(r => r.aggregateAcceptance !== 'accepted');
    return teacherRows;
  }, [teacherRows, filter]);

  const nextUnsentWithPhone = useMemo(
    () => teacherRows.find(r => !r.allSent && r.hasPhone) || null,
    [teacherRows]
  );

  const groupNoticeUrl = useMemo(() => {
    const msg = formatSubstitutionNoticeForTeachers({
      schoolName: settings.schoolName,
      principalName: settings.principalName,
      dateKey: selectedDate,
      items: savedShareItems,
      absentTeacherNames,
      customTemplates: settings.whatsappTemplates,
    });
    return buildWhatsAppShareUrl(msg);
  }, [settings, selectedDate, savedShareItems, absentTeacherNames]);

  if (savedLogsForDate.length === 0) return null;

  return (
    <div className="bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-2xl border border-stone-200/85 dark:border-emerald-500/15 overflow-hidden">
      {/* Compact Top Summary & 1-Click Dispatch Controls */}
      <div className="p-3.5 sm:px-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setIsExpanded(prev => !prev)}
            className="p-2 rounded-xl bg-[#eef5f2] dark:bg-emerald-950/60 text-[#145343] dark:text-emerald-300 border border-[#bfd5cc] dark:border-emerald-800 shrink-0 cursor-pointer"
            title={isExpanded ? 'সংকুচিত করুন' : 'বিস্তারিত দেখুন'}
          >
            <Send className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h3 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-white">
                WhatsApp ডিসপ্যাচ ও শিক্ষক সম্মতি ট্র্যাকার
              </h3>
              <span className="text-[11px] text-stone-500 dark:text-slate-400 font-mono tabular-nums">
                {stats.sent}/{stats.total} পাঠানো · {stats.accepted} সম্মত · {stats.pending} অপেক্ষমাণ
                {stats.declined > 0 ? ` · ${stats.declined} অসম্মত` : ''}
              </span>
            </div>
            <p className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
              ১ ক্লিকে সংশ্লিষ্ট শিক্ষকের WhatsApp-এ প্রক্সি বার্তা পাঠান এবং সম্মতি (Accepted / Declined) চিহ্নিত করুন।
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {nextUnsentWithPhone ? (
            <a
              href={nextUnsentWithPhone.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                void onMarkWhatsAppDispatched(
                  nextUnsentWithPhone.logIds,
                  `WhatsApp প্রক্সি ডিসপ্যাচ (${selectedDate}): ${nextUnsentWithPhone.teacher.name}`
                )
              }
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>পরবর্তী পাঠান: {nextUnsentWithPhone.teacher.initials}</span>
              <ExternalLink className="w-3 h-3 opacity-85" />
            </a>
          ) : (
            <a
              href={groupNoticeUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                void onMarkWhatsAppDispatched(
                  savedLogsForDate.map(l => l.id),
                  `WhatsApp স্টাফ গ্রুপ ডিসপ্যাচ (${selectedDate}): ${savedLogsForDate.length}টি প্রক্সি`
                )
              }
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#145343] hover:bg-[#0f4034] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>স্টাফ গ্রুপে পাঠান</span>
              <ExternalLink className="w-3 h-3 opacity-85" />
            </a>
          )}

          <button
            type="button"
            onClick={() => onOpenWhatsAppModal()}
            className="min-h-[36px] px-3 py-1.5 rounded-xl border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 hover:bg-stone-100 dark:hover:bg-slate-700 text-stone-700 dark:text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            কাস্টম / অভিভাবক নোটিশ
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded(prev => !prev)}
            className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-stone-600 dark:text-slate-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <span>{isExpanded ? 'লুকান' : `তালিকা (${teacherRows.length})`}</span>
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="border-t border-stone-100 dark:border-slate-800">
          {/* Segmented Queue Filters */}
          <div className="px-4 py-2.5 bg-stone-50/70 dark:bg-slate-900/40 border-b border-stone-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-stone-200/70 dark:bg-slate-800 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === 'all'
                    ? 'bg-white dark:bg-slate-700 text-stone-900 dark:text-white'
                    : 'text-stone-600 dark:text-slate-300'
                }`}
              >
                সকল শিক্ষক ({teacherRows.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('unsent')}
                className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === 'unsent'
                    ? 'bg-white dark:bg-slate-700 text-stone-900 dark:text-white'
                    : 'text-stone-600 dark:text-slate-300'
                }`}
              >
                পাঠানো বাকি ({teacherRows.filter(r => !r.allSent).length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('awaiting_reply')}
                className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === 'awaiting_reply'
                    ? 'bg-white dark:bg-slate-700 text-stone-900 dark:text-white'
                    : 'text-stone-600 dark:text-slate-300'
                }`}
              >
                সম্মতি বাকি ({teacherRows.filter(r => r.aggregateAcceptance !== 'accepted').length})
              </button>
            </div>

            {stats.declined > 0 && (
              <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{stats.declined}টি প্রক্সিতে শিক্ষক অসম্মতি জানিয়েছেন — বিকল্প শিক্ষক নির্ধারণ করুন</span>
              </div>
            )}
          </div>

          {filteredRows.length === 0 ? (
            <div className="p-6 text-center text-xs text-stone-500 dark:text-slate-400">
              এই ফিল্টারে কোনো প্রক্সি শিক্ষক নেই।
            </div>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-slate-800">
              {filteredRows.map(row => {
                const declinedLog = row.logs.find(l => l.acceptanceStatus === 'declined') || row.logs[0];
                const periodLabelList = row.logs.map(l => `P${l.periodIndex}`).join(', ');
                const acc = row.aggregateAcceptance;
                return (
                  <div
                    key={row.teacher.id}
                    className={`px-4 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 text-xs ${
                      acc === 'declined' ? 'bg-rose-50/55 dark:bg-rose-950/20' : ''
                    }`}
                  >
                    {/* Teacher + Assigned Periods */}
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-stone-900 dark:text-white">
                          {row.teacher.name}
                        </span>
                        <span className="text-[11px] font-mono text-stone-500 dark:text-slate-400">
                          ({row.teacher.initials})
                        </span>
                        {!row.hasPhone && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                            <PhoneOff className="w-3 h-3" />
                            <span>নম্বর নেই</span>
                          </span>
                        )}
                        {row.allSent && row.lastSentAt && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold font-mono tabular-nums">
                            <Check className="w-3 h-3" />
                            <span>Sent {formatShortTime(row.lastSentAt)}</span>
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-stone-600 dark:text-slate-300 truncate">
                        {row.logs
                          .map(
                            l =>
                              `P${l.periodIndex} · ${l.className} (${l.sectionName}) · ${l.subjectName}`
                          )
                          .join('  |  ')}
                      </div>
                    </div>

                    {/* Acceptance Controls + 1-Click Send */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <div className="inline-flex items-center rounded-lg border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800/70 p-0.5 text-[11px] font-bold">
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateAcceptance(
                              row.logIds,
                              'pending',
                              `সম্মতি স্ট্যাটাস (${selectedDate} ${periodLabelList}): ${row.teacher.name} → অপেক্ষমাণ`
                            )
                          }
                          className={`px-2 py-1 rounded-md inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                            acc === 'pending'
                              ? 'bg-white dark:bg-slate-700 text-amber-700 dark:text-amber-300'
                              : 'text-stone-500 dark:text-slate-400 hover:text-stone-800'
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          <span>অপেক্ষমাণ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateAcceptance(
                              row.logIds,
                              'accepted',
                              `সম্মতি নিশ্চিত (${selectedDate} ${periodLabelList}): ${row.teacher.name} → সম্মত`
                            )
                          }
                          className={`px-2 py-1 rounded-md inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                            acc === 'accepted'
                              ? 'bg-emerald-600 text-white'
                              : 'text-stone-600 dark:text-slate-300 hover:text-emerald-700'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>সম্মত</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateAcceptance(
                              row.logIds,
                              'declined',
                              `প্রক্সি অসম্মত (${selectedDate} ${periodLabelList}): ${row.teacher.name} → অসম্মত`
                            )
                          }
                          className={`px-2 py-1 rounded-md inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                            acc === 'declined'
                              ? 'bg-rose-600 text-white'
                              : 'text-stone-600 dark:text-slate-300 hover:text-rose-700'
                          }`}
                        >
                          <XCircle className="w-3 h-3" />
                          <span>অসম্মত</span>
                        </button>
                      </div>

                      {acc === 'declined' && (
                        <button
                          type="button"
                          onClick={() => onOpenAutoSuggestForLog(declinedLog)}
                          className="min-h-[30px] px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>বদলি খুঁজুন</span>
                        </button>
                      )}

                      {row.hasPhone ? (
                        <a
                          href={row.whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            void onMarkWhatsAppDispatched(
                              row.logIds,
                              `WhatsApp প্রক্সি ডিসপ্যাচ (${selectedDate}): ${row.teacher.name}`
                            )
                          }
                          className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                            row.allSent
                              ? 'border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>{row.allSent ? 'আবার পাঠান' : '১-ক্লিক পাঠান'}</span>
                          <ExternalLink className="w-2.5 h-2.5 opacity-80" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenWhatsAppModal(row.teacher.id)}
                          className="min-h-[30px] px-2.5 py-1 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-stone-100 text-stone-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>প্রিভিউ / নম্বর দিন</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
