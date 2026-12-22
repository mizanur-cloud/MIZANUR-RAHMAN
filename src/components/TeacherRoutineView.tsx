import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  DayOfWeek,
  PeriodTiming,
  RoutineConflict,
  SchoolClass,
  SchoolSettings,
  Subject,
  Teacher,
  TimetableEntry,
} from '../types';
import {
  Search,
  FileText,
  FileCheck,
  Calendar,
  Grid3X3,
  List,
  Edit2,
  Trash2,
  Copy,
  Check,
  Printer,
  LayoutList,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  SlidersHorizontal,
  Clock,
  QrCode,
  ScanLine,
  Link2,
  X,
} from 'lucide-react';
import { useViewMode } from '../context/ViewModeContext';
import { BENGALI_DAY_NAMES } from '../services/scheduleTiers';
import { resolveLiveSlotStatus } from '../services/livePeriodClock';
import { exportAllTeachersDocx, exportTeacherDocx } from '../services/exportDocx';
import { exportAllTeachersPdf, exportTeacherPdf } from '../services/exportPdf';
import { AppState } from '../services/storage';
import { TeacherQrModal } from './TeacherQrModal';
import { TeacherQrScannerOverlay } from './TeacherQrScannerOverlay';
import { buildTeacherRoutineUrl } from '../utils/teacherQrUtils';
import {
  getCombinedHinduRoom,
  getCombinedHinduTeacherId,
  getEffectiveSectionRequirements,
  isHinduReligionRoom,
  isHinduReligionSubject,
  isTeacherBlockTeacher,
} from '../services/parallelSubjects';

interface TeacherRoutineViewProps {
  teachers: Teacher[];
  selectedTeacherId: string;
  setSelectedTeacherId: (id: string) => void;
  classes: SchoolClass[];
  subjects: Subject[];
  workingDays: DayOfWeek[];
  periodTimings: PeriodTiming[];
  entries: TimetableEntry[];
  conflicts: RoutineConflict[];
  settings?: SchoolSettings;
  onOpenEditSlot: (classId: string, sectionId: string, day: DayOfWeek, periodIndex: number) => void;
  onClearSlot: (entryId: string) => void;
  fullAppState: AppState;
  readOnly?: boolean;
}

export const TeacherRoutineView: React.FC<TeacherRoutineViewProps> = ({
  teachers,
  selectedTeacherId,
  setSelectedTeacherId,
  classes,
  subjects,
  workingDays,
  periodTimings,
  entries,
  conflicts,
  settings,
  onOpenEditSlot,
  onClearSlot,
  fullAppState,
  readOnly = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('grid');
  const [copiedSchedule, setCopiedSchedule] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const copiedLinkTimerRef = useRef<number | null>(null);
  const [showMobileActions, setShowMobileActions] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scanSuccessNotice, setScanSuccessNotice] = useState<string | null>(null);
  const scanNoticeTimerRef = useRef<number | null>(null);
  const { isMobileView } = useViewMode();
  const [mobileFormat, setMobileFormat] = useState<'cards' | 'grid'>('cards');
  const [mobileDay, setMobileDay] = useState<DayOfWeek>(() => {
    const todayMap: DayOfWeek[] = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const today = todayMap[new Date().getDay()];
    return workingDays.includes(today) ? today : workingDays[0] || 'Sunday';
  });
  const [now, setNow] = useState<Date>(() => new Date());
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    setCopiedLink(false);
  }, [selectedTeacherId]);

  useEffect(() => {
    return () => {
      if (scanNoticeTimerRef.current) {
        window.clearTimeout(scanNoticeTimerRef.current);
      }
      if (copiedLinkTimerRef.current) {
        window.clearTimeout(copiedLinkTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isMobileView) return;
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, [isMobileView]);

  const activeMobileDay = workingDays.includes(mobileDay) ? mobileDay : workingDays[0] || 'Sunday';
  const liveStatus = resolveLiveSlotStatus(periodTimings, workingDays, now);

  const stepMobileDay = (delta: number) => {
    if (workingDays.length === 0) return;
    const idx = workingDays.indexOf(activeMobileDay);
    const cur = idx === -1 ? 0 : idx;
    const next = (cur + delta + workingDays.length) % workingDays.length;
    setMobileDay(workingDays[next]);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const diff = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(diff) > 48) {
      stepMobileDay(diff < 0 ? 1 : -1);
    }
  };

  const selectedTeacher =
    teachers.find(t => t.id === selectedTeacherId) || teachers[0];

  const classMap = useMemo(() => new Map(classes.map(c => [c.id, c])), [classes]);
  const subjectMap = useMemo(() => new Map(subjects.map(s => [s.id, s])), [subjects]);
  const allDisplayPeriods = periodTimings;
  const combinedHinduRoom = getCombinedHinduRoom(settings);

  const teacherPhysicalCountMap = useMemo(() => {
    const slotSets = new Map<string, Set<string>>();
    for (const e of entries) {
      let set = slotSets.get(e.teacherId);
      if (!set) {
        set = new Set<string>();
        slotSets.set(e.teacherId, set);
      }
      set.add(`${e.day}_${e.periodIndex}`);
    }
    const countMap = new Map<string, number>();
    slotSets.forEach((set, tid) => countMap.set(tid, set.size));
    return countMap;
  }, [entries]);

  const filteredTeachers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      t =>
        t.name.toLowerCase().includes(q) ||
        t.designation.toLowerCase().includes(q) ||
        t.initials.toLowerCase().includes(q)
    );
  }, [teachers, searchQuery]);

  // Immediately update selected teacher when searching so the routine switches along with the matched name
  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    const q = value.trim().toLowerCase();
    if (!q) return;
    const matches = teachers.filter(
      t =>
        t.name.toLowerCase().includes(q) ||
        t.designation.toLowerCase().includes(q) ||
        t.initials.toLowerCase().includes(q)
    );
    if (matches.length > 0 && !matches.some(t => t.id === selectedTeacherId)) {
      setSelectedTeacherId(matches[0].id);
    }
  };

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) return;
    if (filteredTeachers.length > 0 && !filteredTeachers.some(t => t.id === selectedTeacherId)) {
      setSelectedTeacherId(filteredTeachers[0].id);
    }
  }, [searchQuery, filteredTeachers, selectedTeacherId, setSelectedTeacherId]);

  const teacherEntries = useMemo(
    () => entries.filter(e => e.teacherId === selectedTeacher?.id),
    [entries, selectedTeacher?.id]
  );

  const teacherSlotMap = useMemo(() => {
    const map = new Map<string, TimetableEntry[]>();
    for (const e of teacherEntries) {
      const k = `${e.day}_${e.periodIndex}`;
      const list = map.get(k);
      if (list) list.push(e);
      else map.set(k, [e]);
    }
    return map;
  }, [teacherEntries]);

  const physicalPeriodCount = selectedTeacher
    ? teacherPhysicalCountMap.get(selectedTeacher.id) || 0
    : 0;

  const dayOrder = useMemo(() => {
    const order: Record<string, number> = {};
    workingDays.forEach((d, idx) => (order[d] = idx));
    return order;
  }, [workingDays]);

  const sortedEntries = useMemo(
    () =>
      [...teacherEntries].sort((a, b) => {
        const dDiff = (dayOrder[a.day] ?? 99) - (dayOrder[b.day] ?? 99);
        if (dDiff !== 0) return dDiff;
        return a.periodIndex - b.periodIndex;
      }),
    [teacherEntries, dayOrder]
  );

  const teacherConflicts = useMemo(
    () =>
      conflicts.filter(
        c =>
          c.teacherId === selectedTeacher?.id ||
          c.entryIds.some(id => teacherEntries.some(e => e.id === id))
      ),
    [conflicts, selectedTeacher?.id, teacherEntries]
  );

  const conflictEntryIdSet = useMemo(() => {
    const set = new Set<string>();
    teacherConflicts.forEach(c => c.entryIds.forEach(id => set.add(id)));
    return set;
  }, [teacherConflicts]);

  const dailyLoad = useMemo(() => {
    const load: Record<string, number> = {};
    workingDays.forEach(d => {
      load[d] = new Set(teacherEntries.filter(e => e.day === d).map(e => e.periodIndex)).size;
    });
    return load;
  }, [workingDays, teacherEntries]);

  const combinedHinduTeacherId = getCombinedHinduTeacherId(teachers, settings, subjects);
  let configuredTargetPeriods = 0;
  if (selectedTeacher && !selectedTeacher.isBlockTeacher) {
    classes.forEach(cls => {
      if (cls.usesShifts || cls.numericGrade < 0) return;
      cls.sections.forEach(sec => {
        getEffectiveSectionRequirements(cls, sec.id, teachers).forEach(req => {
          let expectedTch = req.assignedTeacherId;
          if (isHinduReligionSubject(req.subjectId, subjects) && combinedHinduTeacherId) {
            const secExplicit = sec.subjectConfigs?.[req.subjectId]?.assignedTeacherId;
            if (secExplicit === undefined) {
              expectedTch = combinedHinduTeacherId;
            }
          }
          if (expectedTch === selectedTeacher.id) {
            configuredTargetPeriods += req.periodsPerWeek;
          }
        });
      });
    });
  }

  const handleCopyTeacherSchedule = () => {
    if (!selectedTeacher) return;
    const header = `${fullAppState.settings.schoolName}\nশিক্ষকের সাপ্তাহিক রুটিন: ${selectedTeacher.name} (${selectedTeacher.initials}) — মোট ${sortedEntries.length} পিরিয়ড\n`;
    const lines = workingDays.map(day => {
      const dayItems = sortedEntries.filter(e => e.day === day);
      if (dayItems.length === 0) return `• ${day}: কোনো ক্লাস নেই`;
      const formatted = dayItems
        .map(item => {
          const p = periodTimings.find(pt => pt.periodIndex === item.periodIndex);
          const cls = classMap.get(item.classId);
          const sec = cls?.sections.find(s => s.id === item.sectionId);
          const sub = subjectMap.get(item.subjectId);
          const room = item.room || sec?.roomNumber;
          return `  - ${p?.label || `P${item.periodIndex}`} (${p?.startTime || ''}–${p?.endTime || ''}): ${cls?.name || ''} (${sec?.name || ''}) — ${sub?.name || ''}${room ? ` [${room}]` : ''}`;
        })
        .join('\n');
      return `• ${day}:\n${formatted}`;
    });

    navigator.clipboard.writeText(`${header}\n${lines.join('\n')}`);
    setCopiedSchedule(true);
    setTimeout(() => setCopiedSchedule(false), 2500);
  };

  const handleShareViaLink = async () => {
    if (!selectedTeacher) return;
    const shareUrl = buildTeacherRoutineUrl(selectedTeacher.id);
    let copied = false;

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareUrl);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = shareUrl;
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
      setCopiedLink(true);
      if (copiedLinkTimerRef.current) {
        window.clearTimeout(copiedLinkTimerRef.current);
      }
      copiedLinkTimerRef.current = window.setTimeout(() => {
        setCopiedLink(false);
      }, 2500);
    }
  };

  const handleQrTeacherMatched = (matchedTeacher: Teacher) => {
    setSearchQuery('');
    setSelectedTeacherId(matchedTeacher.id);
    setScanSuccessNotice(
      `QR স্ক্যান সফল: ${matchedTeacher.name} (${matchedTeacher.initials})-এর রুটিন খোলা হয়েছে।`
    );
    if (scanNoticeTimerRef.current) {
      window.clearTimeout(scanNoticeTimerRef.current);
    }
    scanNoticeTimerRef.current = window.setTimeout(() => {
      setScanSuccessNotice(null);
    }, 4500);
  };

  const TAB_SPRING = { type: 'spring' as const, stiffness: 460, damping: 34 };
  const SLOT_EASE = [0.16, 1, 0.3, 1] as const;

  return (
    <MotionConfig reducedMotion="user">
      <div className={`teacher-routine-main-content ${isMobileView ? 'space-y-3.5' : 'space-y-5'}`}>
        {scanSuccessNotice && (
          <div className="no-print flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold">
            <div className="flex items-center gap-2 min-w-0">
              <Check className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span className="truncate">{scanSuccessNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setScanSuccessNotice(null)}
              aria-label="Dismiss notification"
              className="p-1 rounded-lg hover:bg-emerald-200/50 dark:hover:bg-emerald-900/60 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {isMobileView ? (
          /* Compact Mobile Teacher Selector + Workload + Collapsible Exports */
          <div className="no-print bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-2xl border border-stone-200/85 dark:border-emerald-500/15 p-3.5 space-y-3">
            {/* Search, Quick QR & Dropdown */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-stone-400 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="শিক্ষক খুঁজুন..."
                    value={searchQuery}
                    onChange={e => handleSearchChange(e.target.value)}
                    className="w-full min-h-[40px] pl-9 pr-8 py-2 text-xs bg-[#f7f5f0] dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-xl text-stone-900 dark:text-slate-100 placeholder:text-stone-400 dark:placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#145343] dark:focus:ring-emerald-400"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => handleSearchChange('')}
                      aria-label="Clear search"
                      className="p-1.5 absolute right-1.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-slate-200 rounded-lg"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setIsQrModalOpen(true)}
                  disabled={!selectedTeacher}
                  title="শিক্ষকের QR কোড দেখুন"
                  aria-label="Teacher QR Code"
                  className="min-w-[40px] min-h-[40px] px-2.5 rounded-xl bg-[#eef5f2] dark:bg-emerald-950/60 border border-[#bfd5cc] dark:border-emerald-800 text-[#145343] dark:text-emerald-300 flex items-center justify-center gap-1 text-xs font-semibold shrink-0 disabled:opacity-50"
                >
                  <QrCode className="w-4 h-4" />
                  <span>QR</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsScannerOpen(true)}
                  title="ক্যামেরা দিয়ে শিক্ষকের QR স্ক্যান করুন"
                  aria-label="Scan Teacher QR Code"
                  className="min-h-[40px] px-3 rounded-xl bg-[#145343] hover:bg-[#0f4235] text-white flex items-center justify-center gap-1.5 text-xs font-semibold shrink-0"
                >
                  <ScanLine className="w-4 h-4" />
                  <span>স্ক্যান</span>
                </button>
              </div>

              <select
                value={
                  filteredTeachers.some(t => t.id === selectedTeacher?.id)
                    ? selectedTeacher?.id
                    : filteredTeachers[0]?.id || ''
                }
                onChange={e => {
                  if (e.target.value) setSelectedTeacherId(e.target.value);
                }}
                className="w-full min-h-[42px] py-2 px-3 text-xs bg-[#f7f5f0] dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-xl text-stone-900 dark:text-slate-100 font-semibold focus:outline-none"
              >
                {filteredTeachers.length === 0 ? (
                  <option value="">কোনো শিক্ষক পাওয়া যায়নি</option>
                ) : (
                  filteredTeachers.map(t => {
                    const tCount = teacherPhysicalCountMap.get(t.id) || 0;
                    return (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.initials}) · {tCount} পিরিয়ড
                      </option>
                    );
                  })
                )}
              </select>
            </div>

          {/* Selected Teacher Compact Profile & Workload Row */}
          {selectedTeacher && (
            <div className="pt-2.5 border-t border-stone-100 dark:border-slate-800/80 space-y-2.5">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#eef5f2] dark:bg-emerald-950 text-[#145343] dark:text-emerald-300 font-bold flex items-center justify-center text-xs border border-[#bfd5cc] dark:border-emerald-800 shrink-0">
                    {selectedTeacher.initials}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-stone-900 dark:text-white truncate">
                      {selectedTeacher.name}
                    </h2>
                    <div className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
                      {selectedTeacher.designation} ·{' '}
                      {teacherEntries.length > physicalPeriodCount ? (
                        <>
                          <span className="font-mono tabular-nums font-semibold text-[#145343] dark:text-emerald-400">
                            {physicalPeriodCount}
                          </span>{' '}
                          পিরিয়ড (
                          <span className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-300">
                            {teacherEntries.length}
                            {configuredTargetPeriods > 0 ? `/${configuredTargetPeriods}` : ''}
                          </span>{' '}
                          সেকশন)
                        </>
                      ) : (
                        <>
                          <span className="font-mono tabular-nums font-semibold text-[#145343] dark:text-emerald-400">
                            {physicalPeriodCount}
                            {configuredTargetPeriods > 0 ? `/${configuredTargetPeriods}` : ''}
                          </span>{' '}
                          পিরিয়ড
                        </>
                      )}
                      {' · '}
                      <span className="font-mono tabular-nums">
                        {Object.values(dailyLoad).filter(c => c > 0).length}/{workingDays.length}
                      </span>{' '}
                      দিন
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowMobileActions(prev => !prev)}
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 border transition-colors shrink-0 ${
                    showMobileActions
                      ? 'bg-[#eef5f2] dark:bg-emerald-950/60 border-[#bfd5cc] dark:border-emerald-800 text-[#145343] dark:text-emerald-300'
                      : 'bg-stone-50 dark:bg-slate-800 border-stone-200 dark:border-slate-700 text-stone-700 dark:text-slate-200'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>শেয়ার/ডাউনলোড</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showMobileActions ? 'rotate-180' : ''}`} />
                </button>
              </div>

              {showMobileActions && (
                <div className="pt-2 border-t border-stone-100 dark:border-slate-800/80 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyTeacherSchedule}
                    className={`min-h-[40px] px-3 py-2 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 ${
                      copiedSchedule
                        ? 'bg-emerald-600 text-white'
                        : 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800'
                    }`}
                  >
                    {copiedSchedule ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSchedule ? 'কপি হয়েছে!' : 'কপি রুটিন'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleShareViaLink()}
                    disabled={!selectedTeacher}
                    className={`min-h-[40px] px-3 py-2 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 disabled:opacity-50 ${
                      copiedLink
                        ? 'bg-emerald-600 text-white'
                        : 'text-[#145343] dark:text-emerald-300 bg-[#eef5f2] dark:bg-emerald-950/60 border border-[#bfd5cc] dark:border-emerald-800'
                    }`}
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'লিংক কপি হয়েছে!' : 'লিংক শেয়ার'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="min-h-[40px] px-3 py-2 text-xs font-semibold text-stone-700 dark:text-slate-200 bg-stone-100 dark:bg-slate-800 rounded-xl flex items-center justify-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>প্রিন্ট</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (selectedTeacher) {
                        exportTeacherDocx(selectedTeacher.id, fullAppState);
                      }
                    }}
                    className="min-h-[40px] px-3 py-2 text-xs font-semibold text-stone-700 dark:text-slate-200 bg-stone-100 dark:bg-slate-800 rounded-xl flex items-center justify-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#145343] dark:text-emerald-400" />
                    <span>Word (.docx)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (selectedTeacher) {
                        void exportTeacherPdf(selectedTeacher.id, fullAppState);
                      }
                    }}
                    className="min-h-[40px] px-3 py-2 text-xs font-semibold text-stone-700 dark:text-slate-200 bg-stone-100 dark:bg-slate-800 rounded-xl flex items-center justify-center gap-1.5"
                  >
                    <FileCheck className="w-3.5 h-3.5 text-rose-700 dark:text-rose-400" />
                    <span>PDF গ্রিড</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => exportAllTeachersDocx(fullAppState)}
                    className="min-h-[40px] px-3 py-2 text-xs font-semibold text-[#145343] dark:text-emerald-300 bg-[#eef5f2] dark:bg-emerald-950/60 border border-[#bfd5cc] dark:border-emerald-800 rounded-xl flex items-center justify-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>সকল শিক্ষক Word</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void exportAllTeachersPdf(fullAppState)}
                    className="min-h-[40px] px-3 py-2 text-xs font-semibold text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl flex items-center justify-center gap-1.5"
                  >
                    <FileCheck className="w-3.5 h-3.5" />
                    <span>সকল শিক্ষক PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsQrModalOpen(true)}
                    disabled={!selectedTeacher}
                    className="min-h-[40px] px-3 py-2 text-xs font-semibold text-[#145343] dark:text-emerald-300 bg-[#eef5f2] dark:bg-emerald-950/60 border border-[#bfd5cc] dark:border-emerald-800 rounded-xl flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>QR কোড কার্ড</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsScannerOpen(true)}
                    className="col-span-2 min-h-[40px] px-3 py-2 text-xs font-semibold text-white bg-[#145343] hover:bg-[#0f4235] rounded-xl flex items-center justify-center gap-1.5"
                  >
                    <ScanLine className="w-3.5 h-3.5" />
                    <span>QR স্ক্যানার</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Teacher Selector Strip */}
          <div className="no-print bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-xl border border-stone-200/85 dark:border-emerald-500/15 p-3">
            <div className="flex items-center justify-between gap-4 mb-2">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Select Faculty Member (সকল শিক্ষক তালিকা)
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {searchQuery.trim()
                  ? `${filteredTeachers.length}/${teachers.length} faculty`
                  : `${teachers.length} faculty`}
              </div>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {filteredTeachers.length === 0 ? (
                <div className="py-1.5 px-2 text-xs text-slate-500 dark:text-slate-400">
                  No matching teacher found for &ldquo;{searchQuery.trim()}&rdquo;.
                </div>
              ) : (
                filteredTeachers.map(t => {
                  const isSelected = t.id === selectedTeacher?.id;
                  const tCount = teacherPhysicalCountMap.get(t.id) || 0;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTeacherId(t.id)}
                      className={`relative px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                        isSelected
                          ? 'text-white font-semibold'
                          : 'text-stone-700 dark:text-slate-100 bg-[#f7f5f0] dark:bg-slate-800 hover:bg-stone-100 dark:hover:bg-slate-700/80'
                      }`}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="teacher-chip-active-desktop"
                          transition={TAB_SPRING}
                          className="absolute inset-0 bg-[#145343] rounded-lg"
                        />
                      )}
                      <span className="relative z-10">{t.name}</span>
                      <span
                        className={`relative z-10 font-mono text-[10px] tabular-nums ${
                          isSelected ? 'text-emerald-200' : 'text-stone-500 dark:text-slate-300'
                        }`}
                      >
                        {t.initials} · {tCount}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Controls, Quick Share & Exports */}
          <div className="no-print bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-xl border border-stone-200/85 dark:border-emerald-500/15 p-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-1 max-w-xl">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search teacher by name or initials..."
                    value={searchQuery}
                    onChange={e => handleSearchChange(e.target.value)}
                    className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#145343] dark:focus:ring-emerald-400"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => handleSearchChange('')}
                      aria-label="Clear search"
                      className="p-1 absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <select
                  value={
                    filteredTeachers.some(t => t.id === selectedTeacher?.id)
                      ? selectedTeacher?.id
                      : filteredTeachers[0]?.id || ''
                  }
                  onChange={e => {
                    if (e.target.value) setSelectedTeacherId(e.target.value);
                  }}
                  className="py-2 px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none font-medium"
                >
                  {filteredTeachers.length === 0 ? (
                    <option value="">No matching teacher</option>
                  ) : (
                    filteredTeachers.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.initials})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    className={`relative flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      viewMode === 'table'
                        ? 'text-slate-900 dark:text-white font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {viewMode === 'table' && (
                      <motion.span
                        layoutId="teacher-view-mode-thumb"
                        transition={TAB_SPRING}
                        className="absolute inset-0 bg-white dark:bg-slate-700 rounded-md shadow-2xs"
                      />
                    )}
                    <List className="w-3.5 h-3.5 relative z-10" />
                    <span className="relative z-10">Table</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`relative flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      viewMode === 'grid'
                        ? 'text-slate-900 dark:text-white font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {viewMode === 'grid' && (
                      <motion.span
                        layoutId="teacher-view-mode-thumb"
                        transition={TAB_SPRING}
                        className="absolute inset-0 bg-white dark:bg-slate-700 rounded-md shadow-2xs"
                      />
                    )}
                    <Grid3X3 className="w-3.5 h-3.5 relative z-10" />
                    <span className="relative z-10">Grid</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleCopyTeacherSchedule}
                  title="শিক্ষকের সাপ্তাহিক রুটিন WhatsApp বা মেসেজের জন্য কপি করুন"
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 ${
                    copiedSchedule
                      ? 'bg-emerald-600 text-white'
                      : 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                  }`}
                >
                  {copiedSchedule ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedSchedule ? 'কপি হয়েছে!' : 'কপি রুটিন'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleShareViaLink()}
                  disabled={!selectedTeacher}
                  title="Copy direct link to this teacher's routine for WhatsApp or messaging apps"
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 ${
                    copiedLink
                      ? 'bg-emerald-600 text-white'
                      : 'text-[#145343] dark:text-emerald-300 bg-[#eef5f2] dark:bg-emerald-950/60 hover:bg-[#dfece6] dark:hover:bg-emerald-900/50 border border-[#bfd5cc] dark:border-emerald-800'
                  }`}
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Link Copied!' : 'Share via Link'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors flex items-center gap-1.5"
                  title="Print this teacher's weekly schedule"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (selectedTeacher) {
                      exportTeacherDocx(selectedTeacher.id, fullAppState);
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-slate-200 bg-stone-100 dark:bg-slate-800 hover:bg-stone-200 dark:hover:bg-slate-700 rounded-lg transition-colors flex items-center gap-1.5"
                  title="Download teacher Grid routine in Word"
                >
                  <FileText className="w-3.5 h-3.5 text-[#145343] dark:text-emerald-400" />
                  <span>Word</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (selectedTeacher) {
                      void exportTeacherPdf(selectedTeacher.id, fullAppState);
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-slate-200 bg-stone-100 dark:bg-slate-800 hover:bg-stone-200 dark:hover:bg-slate-700 rounded-lg transition-colors flex items-center gap-1.5"
                  title="Download teacher Grid routine in PDF"
                >
                  <FileCheck className="w-3.5 h-3.5 text-rose-700 dark:text-rose-400" />
                  <span>PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => exportAllTeachersDocx(fullAppState)}
                  className="px-3 py-1.5 text-xs font-medium text-[#145343] dark:text-emerald-300 bg-[#eef5f2] dark:bg-emerald-950/60 hover:bg-[#dfece6] dark:hover:bg-emerald-900/50 border border-[#bfd5cc] dark:border-emerald-800 rounded-lg transition-colors flex items-center gap-1.5"
                  title="Export all teachers' Grid routines combined into one Word document"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>All Faculty Word</span>
                </button>

                <button
                  type="button"
                  onClick={() => void exportAllTeachersPdf(fullAppState)}
                  className="px-3 py-1.5 text-xs font-medium text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-800 rounded-lg transition-colors flex items-center gap-1.5"
                  title="Export all teachers' Grid routines combined into one PDF document"
                >
                  <FileCheck className="w-3.5 h-3.5" />
                  <span>All Faculty PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsQrModalOpen(true)}
                  disabled={!selectedTeacher}
                  className="px-3 py-1.5 text-xs font-semibold text-[#145343] dark:text-emerald-300 bg-[#eef5f2] dark:bg-emerald-950/60 hover:bg-[#dfece6] dark:hover:bg-emerald-900/50 border border-[#bfd5cc] dark:border-emerald-800 rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50"
                  title="Generate scannable QR code for this teacher's individual routine"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>QR Code</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsScannerOpen(true)}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#145343] hover:bg-[#0f4235] rounded-lg transition-colors flex items-center gap-1.5"
                  title="Open camera QR scanner to jump directly to a teacher's routine"
                >
                  <ScanLine className="w-3.5 h-3.5" />
                  <span>Scan QR</span>
                </button>
              </div>
            </div>
          </div>

          {/* Selected Teacher Profile & Workload Strip */}
          {selectedTeacher && (
            <motion.div
              key={selectedTeacher.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: SLOT_EASE }}
              className="bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-xl border border-stone-200/85 dark:border-emerald-500/15 p-4"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#eef5f2] dark:bg-emerald-950 text-[#145343] dark:text-emerald-300 font-bold flex items-center justify-center text-sm border border-[#bfd5cc] dark:border-emerald-800 shrink-0">
                    {selectedTeacher.initials}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        {selectedTeacher.name}
                      </h2>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        · {selectedTeacher.designation}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                      <span>Subjects:</span>
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {selectedTeacher.subjectIds
                          .map(sId => subjectMap.get(sId)?.name || sId)
                          .join(', ')}
                      </span>
                      <span>·</span>
                      <span>
                        {isTeacherBlockTeacher(selectedTeacher, classes)
                          ? 'ব্লক টিচার (একটানা সীমা মুক্ত)'
                          : `Max Consecutive: ${selectedTeacher.maxConsecutivePeriods || 2}`}
                      </span>
                      <span>·</span>
                      <span>Max Days/Wk: {selectedTeacher.maxWorkingDays || 5}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-5 px-4 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 shrink-0">
                  <div>
                    <div className="text-[10px] uppercase font-semibold text-slate-500">Weekly Periods</div>
                    <div className="text-base font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                      {physicalPeriodCount}
                      {teacherEntries.length > physicalPeriodCount ? (
                        <span className="text-xs font-normal text-amber-700 dark:text-amber-400 ml-1">
                          ({teacherEntries.length}
                          {configuredTargetPeriods > 0 ? `/${configuredTargetPeriods}` : ''} sec)
                        </span>
                      ) : configuredTargetPeriods > 0 ? (
                        <span className="text-xs font-normal text-slate-500"> / {configuredTargetPeriods}</span>
                      ) : null}
                    </div>
                  </div>
                  <div className="h-7 w-px bg-slate-200 dark:bg-slate-700" />
                  <div>
                    <div className="text-[10px] uppercase font-semibold text-slate-500">Active Days</div>
                    <div className="text-base font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                      {Object.values(dailyLoad).filter(c => c > 0).length} / {workingDays.length}
                    </div>
                  </div>
                  {teacherConflicts.length > 0 && (
                    <>
                      <div className="h-7 w-px bg-slate-200 dark:bg-slate-700" />
                      <div>
                        <div className="text-[10px] uppercase font-semibold text-amber-600">Alerts</div>
                        <div className="text-base font-mono font-bold text-amber-600 tabular-nums">
                          {teacherConflicts.length}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </>
      )}

      {/* Mobile Now / Next Card & Format Switcher */}
      {isMobileView && (
        <div className="space-y-3">
          {liveStatus.isWorkingDay && (liveStatus.currentWindow || liveStatus.nextWindow) && (() => {
            const curWin = liveStatus.currentWindow;
            const nextWin = liveStatus.nextWindow;
            const curMatches = curWin
              ? teacherSlotMap.get(`${liveStatus.todayEnum}_${curWin.period.periodIndex}`) || []
              : [];
            const nextMatches = nextWin
              ? teacherSlotMap.get(`${liveStatus.todayEnum}_${nextWin.period.periodIndex}`) || []
              : [];

            const formatTeacherSlotSummary = (matches: TimetableEntry[]) => {
              if (matches.length === 0) return 'ফ্রি পিরিয়ড';
              const first = matches[0];
              const sub = subjectMap.get(first.subjectId);
              if (matches.length === 1) {
                const cls = classMap.get(first.classId);
                const sec = cls?.sections.find(s => s.id === first.sectionId);
                const room = first.room || sec?.roomNumber;
                return `${cls?.name || ''} · ${sec?.name || ''} — ${sub?.name || ''}${room ? ` (রুম ${room})` : ''}`;
              }
              return `যৌথ ${matches.length} শাখা — ${sub?.name || ''}`;
            };

            return (
              <div className="bg-[#eef5f2]/90 dark:bg-emerald-950/35 border border-[#bfd5cc] dark:border-emerald-800/70 rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#145343] dark:text-emerald-300">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>আজকের ক্লাস স্ট্যাটাস ({BENGALI_DAY_NAMES[liveStatus.todayEnum]})</span>
                  </span>
                  {liveStatus.remainingMinutes !== null && (
                    <span className="font-mono tabular-nums">
                      বাকি {liveStatus.remainingMinutes} মি.
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-1.5">
                  {curWin && (
                    <div className="bg-white/85 dark:bg-slate-900/80 rounded-xl px-3 py-2 flex items-center justify-between gap-2 border border-emerald-200/70 dark:border-emerald-900/50">
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          চলমান · {curWin.period.label}
                        </div>
                        <div className="text-xs font-bold text-stone-900 dark:text-white truncate">
                          {curWin.period.isBreak || curWin.period.isLocked
                            ? 'টিফিন বিরতি'
                            : formatTeacherSlotSummary(curMatches)}
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-stone-500 dark:text-slate-400 tabular-nums shrink-0">
                        {curWin.period.startTime}–{curWin.period.endTime}
                      </span>
                    </div>
                  )}

                  {nextWin && (
                    <div className="bg-white/60 dark:bg-slate-900/50 rounded-xl px-3 py-2 flex items-center justify-between gap-2 border border-stone-200/70 dark:border-slate-800">
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                          পরবর্তী · {nextWin.period.label}
                        </div>
                        <div className="text-xs font-semibold text-stone-800 dark:text-slate-200 truncate">
                          {formatTeacherSlotSummary(nextMatches)}
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-stone-500 dark:text-slate-400 tabular-nums shrink-0">
                        {nextWin.period.startTime}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          <div className="no-print flex items-center justify-between gap-2 bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-xl border border-stone-200/85 dark:border-emerald-500/15 px-3 py-2">
            <span className="text-xs font-semibold text-stone-600 dark:text-slate-300">
              শিডিউল ভিউ
            </span>
            <div className="flex items-center p-0.5 bg-stone-100 dark:bg-slate-800 rounded-lg border border-stone-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setMobileFormat('cards')}
                className={`relative min-h-[32px] px-2.5 py-1 text-xs font-semibold rounded-md flex items-center gap-1 transition-colors ${
                  mobileFormat === 'cards'
                    ? 'text-[#145343] dark:text-emerald-300'
                    : 'text-stone-600 dark:text-slate-400'
                }`}
              >
                {mobileFormat === 'cards' && (
                  <motion.span
                    layoutId="teacher-mobile-format-thumb"
                    transition={TAB_SPRING}
                    className="absolute inset-0 bg-white dark:bg-slate-700 rounded-md shadow-2xs"
                  />
                )}
                <LayoutList className="w-3.5 h-3.5 relative z-10" />
                <span className="relative z-10">টাইমলাইন</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileFormat('grid')}
                className={`relative min-h-[32px] px-2.5 py-1 text-xs font-semibold rounded-md flex items-center gap-1 transition-colors ${
                  mobileFormat === 'grid'
                    ? 'text-[#145343] dark:text-emerald-300'
                    : 'text-stone-600 dark:text-slate-400'
                }`}
              >
                {mobileFormat === 'grid' && (
                  <motion.span
                    layoutId="teacher-mobile-format-thumb"
                    transition={TAB_SPRING}
                    className="absolute inset-0 bg-white dark:bg-slate-700 rounded-md shadow-2xs"
                  />
                )}
                <Grid3X3 className="w-3.5 h-3.5 relative z-10" />
                <span className="relative z-10">পূর্ণ গ্রিড</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Day-by-Day Swipeable Teacher Timeline vs Desktop Table / Grid */}
      {isMobileView && mobileFormat === 'cards' ? (
        <div
          className="space-y-2.5"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {/* Day Stepper Header */}
          <div className="bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-2xl border border-stone-200/85 dark:border-emerald-500/15 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => stepMobileDay(-1)}
                aria-label="পূর্ববর্তী দিন"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-200 hover:bg-stone-200 dark:hover:bg-slate-700"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="text-center min-w-0">
                <div className="text-sm font-bold text-stone-900 dark:text-white truncate">
                  {BENGALI_DAY_NAMES[activeMobileDay] || activeMobileDay}
                  {liveStatus.isWorkingDay && activeMobileDay === liveStatus.todayEnum && (
                    <span className="text-xs font-semibold text-[#145343] dark:text-emerald-400"> · আজ</span>
                  )}
                </div>
                <div className="text-[11px] text-stone-500 dark:text-slate-400 font-mono tabular-nums">
                  {dailyLoad[activeMobileDay] || 0} টি পিরিয়ড · সোয়াইপ করুন
                </div>
              </div>

              <button
                type="button"
                onClick={() => stepMobileDay(1)}
                aria-label="পরবর্তী দিন"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-200 hover:bg-stone-200 dark:hover:bg-slate-700"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
              {workingDays.map(day => {
                const active = day === activeMobileDay;
                const shortBn = BENGALI_DAY_NAMES[day]?.replace('বার', '') || day.slice(0, 3);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setMobileDay(day)}
                    className={`relative min-h-[36px] flex-1 px-2.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                      active
                        ? 'text-white'
                        : 'bg-[#f7f5f0] dark:bg-slate-800 text-stone-700 dark:text-slate-300'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="teacher-mobile-day-active"
                        transition={TAB_SPRING}
                        className="absolute inset-0 bg-[#145343] rounded-xl"
                      />
                    )}
                    <span className="relative z-10">{shortBn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${selectedTeacher?.id}_${activeMobileDay}_cards`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-2xl border border-stone-200/85 dark:border-emerald-500/15 divide-y divide-stone-100 dark:divide-slate-800 overflow-hidden"
          >
            {allDisplayPeriods.map((period, pIdx) => {
              const isBreak = period.isBreak || period.isLocked;
              const isLivePeriod =
                liveStatus.isWorkingDay &&
                activeMobileDay === liveStatus.todayEnum &&
                liveStatus.currentWindow?.period.periodIndex === period.periodIndex;
              const slotDelay = Math.min(0.16, pIdx * 0.02);

              if (isBreak) {
                return (
                  <motion.div
                    key={period.periodIndex}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18, delay: slotDelay, ease: SLOT_EASE }}
                    className={`px-3.5 py-3 flex items-center gap-3 ${
                      isLivePeriod
                        ? 'bg-amber-100/70 dark:bg-amber-950/40'
                        : 'bg-amber-50/55 dark:bg-amber-950/20'
                    }`}
                  >
                    <div className="w-16 shrink-0 font-mono tabular-nums">
                      <div className="text-[11px] font-bold text-amber-900 dark:text-amber-300">{period.startTime}</div>
                      <div className="text-[10px] text-amber-700/80 dark:text-amber-400/70">{period.endTime}</div>
                    </div>
                    <div className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                    <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
                        টিফিন বিরতি
                      </span>
                      <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                        {isLivePeriod ? 'চলমান বিরতি' : 'বিরতি'}
                      </span>
                    </div>
                  </motion.div>
                );
              }

              const slotMatches =
                teacherSlotMap.get(`${activeMobileDay}_${period.periodIndex}`) || [];
              const primaryColor = slotMatches[0] ? subjectMap.get(slotMatches[0].subjectId)?.color || '#145343' : undefined;

              return (
                <motion.div
                  key={period.periodIndex}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, delay: slotDelay, ease: SLOT_EASE }}
                  className={`px-3.5 py-3.5 flex items-center gap-3 transition-colors ${
                    isLivePeriod ? 'bg-[#eef5f2]/65 dark:bg-emerald-950/30' : ''
                  }`}
                >
                  <div className="w-16 shrink-0 font-mono tabular-nums">
                    <div className={`text-[11px] font-bold ${isLivePeriod ? 'text-[#145343] dark:text-emerald-300' : 'text-stone-800 dark:text-slate-200'}`}>
                      {period.startTime}
                    </div>
                    <div className="text-[10px] text-stone-400 dark:text-slate-500">
                      {period.endTime}
                    </div>
                  </div>

                  <div
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      isLivePeriod
                        ? 'ring-4 ring-emerald-500/20 bg-[#145343] dark:bg-emerald-400'
                        : slotMatches.length === 0
                        ? 'border border-stone-300 dark:border-slate-600'
                        : ''
                    }`}
                    style={!isLivePeriod && primaryColor ? { backgroundColor: primaryColor } : undefined}
                  />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 text-[11px] mb-0.5">
                      <span className="font-semibold text-stone-500 dark:text-slate-400">
                        {period.label}
                      </span>
                      {isLivePeriod && liveStatus.remainingMinutes !== null && (
                        <span className="font-semibold text-[#145343] dark:text-emerald-400 font-mono tabular-nums">
                          চলমান · {liveStatus.remainingMinutes}মি বাকি
                        </span>
                      )}
                    </div>

                    {slotMatches.length === 0 ? (
                      <div className="text-xs text-stone-400 dark:text-slate-500 py-0.5">
                        ফ্রি পিরিয়ড
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {slotMatches.map(match => {
                          const cls = classMap.get(match.classId);
                          const sec = cls?.sections.find(s => s.id === match.sectionId);
                          const sub = subjectMap.get(match.subjectId);
                          const room = match.room || sec?.roomNumber;
                          return (
                            <div
                              key={match.id}
                              onClick={() => {
                                if (!readOnly) {
                                  onOpenEditSlot(match.classId, match.sectionId, activeMobileDay, period.periodIndex);
                                }
                              }}
                              className={`flex items-center justify-between gap-2 ${readOnly ? '' : 'cursor-pointer'}`}
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-bold text-stone-900 dark:text-white truncate">
                                  {sub?.name || 'Subject'}
                                </div>
                                <div className="text-xs font-medium text-[#145343] dark:text-emerald-400 truncate">
                                  {cls?.name} · {sec?.name}
                                  {room ? ` · রুম ${room}` : ''}
                                </div>
                              </div>
                              {!readOnly && (
                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation();
                                    onClearSlot(match.id);
                                  }}
                                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0 -mr-2"
                                  title="মুছে ফেলুন"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
          </AnimatePresence>
        </div>
      ) : viewMode === 'table' ? (
        <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${selectedTeacher?.id}_table`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.11 }}
          className="bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-xl border border-stone-200/85 dark:border-emerald-500/15 overflow-hidden"
        >
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Individual Teaching Schedule · {selectedTeacher?.name}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Real-time synchronized with class routines.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {sortedEntries.length} classes
            </span>
          </div>

          {sortedEntries.length === 0 ? (
            <div className="p-12 text-center text-slate-500">
              <Calendar className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
              <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No classes assigned yet for {selectedTeacher?.name}
              </div>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Use Auto-Fill or assign {selectedTeacher?.name} in the Class Routines tab.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto mobile-scroll-smooth">
              <table className="w-full min-w-[720px] text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                    <th className="py-3 px-4 font-semibold">Day</th>
                    <th className="py-3 px-4 font-semibold">Period</th>
                    <th className="py-3 px-4 font-semibold">Time</th>
                    <th className="py-3 px-4 font-semibold">Class</th>
                    <th className="py-3 px-4 font-semibold">Section</th>
                    <th className="py-3 px-4 font-semibold">Subject</th>
                    <th className="py-3 px-4 font-semibold">Room</th>
                    {!readOnly && <th className="no-print py-3 px-4 font-semibold text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                  {sortedEntries.map((entry, idx) => {
                    const period = periodTimings.find(p => p.periodIndex === entry.periodIndex);
                    const cls = classMap.get(entry.classId);
                    const sec = cls?.sections.find(s => s.id === entry.sectionId);
                    const sub = subjectMap.get(entry.subjectId);
                    const hasConflict = conflictEntryIdSet.has(entry.id);

                    return (
                      <motion.tr
                        key={entry.id}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.16, delay: Math.min(0.16, idx * 0.015), ease: SLOT_EASE }}
                        className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${
                          hasConflict ? 'bg-amber-50/50 dark:bg-amber-950/20' : ''
                        }`}
                      >
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                          {entry.day}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-700 dark:text-slate-300">
                          {period?.label || `Period ${entry.periodIndex}`}
                        </td>
                        <td className="py-3 px-4 text-slate-500 font-mono tabular-nums">
                          {period?.startTime} - {period?.endTime}
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#145343] dark:text-emerald-400">
                          {cls?.name || 'Class'}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200">
                          {sec?.name || 'Section'}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: sub?.color || '#145343' }}
                            />
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {sub?.name || 'Subject'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-500 font-mono">
                          {entry.room || sec?.roomNumber || '—'}
                        </td>
                        {!readOnly && (
                          <td className="no-print py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenEditSlot(entry.classId, entry.sectionId, entry.day, entry.periodIndex)
                                }
                                title="Edit this entry"
                                className="p-1.5 text-slate-500 hover:text-[#145343] dark:hover:text-emerald-300 hover:bg-[#eef5f2] dark:hover:bg-emerald-950/40 rounded transition-colors"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onClearSlot(entry.id)}
                                title="Remove entry from schedule"
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>
        </AnimatePresence>
      ) : isMobileView ? (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${selectedTeacher?.id}_mobile_grid`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.11 }}
            className="bg-white/92 dark:bg-[#0c1420]/90 backdrop-blur-md rounded-xl border border-stone-200/90 dark:border-emerald-500/20 overflow-hidden"
          >
            <table className="w-full table-fixed border-collapse text-left">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-200">
                  <th className="w-[34px] py-1.5 px-0.5 text-center text-[7.5px] font-bold uppercase tracking-tight bg-slate-100/90 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700">
                    Day
                  </th>
                  {allDisplayPeriods.map(p => {
                    const isBreak = p.isBreak || p.isLocked;
                    const compactStart = (p.startTime || '').replace(/\s?(AM|PM)/i, '');
                    const compactEnd = (p.endTime || '').replace(/\s?(AM|PM)/i, '');
                    if (isBreak) {
                      return (
                        <th
                          key={p.periodIndex}
                          className="w-[21px] py-1 px-0 text-center align-middle bg-amber-50 dark:bg-amber-950/60 border-x border-amber-200/80 dark:border-amber-900/50 text-amber-800 dark:text-amber-300"
                        >
                          <div className="text-[8px] leading-none">☕</div>
                        </th>
                      );
                    }
                    return (
                      <th
                        key={p.periodIndex}
                        className="py-1.5 px-[1px] text-center align-middle border-r border-slate-100 dark:border-slate-700/60 last:border-r-0"
                      >
                        <div className="text-[8.5px] font-extrabold leading-none text-slate-800 dark:text-slate-100">
                          P{p.periodIndex}
                        </div>
                        <div className="text-[5.8px] font-mono tabular-nums leading-[1.15] text-slate-500 dark:text-slate-400 mt-0.5">
                          <div>{compactStart}</div>
                          <div>{compactEnd}</div>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {workingDays.map((day, dIdx) => (
                  <tr key={day} className="align-stretch">
                    <td className="w-[34px] py-1 px-0.5 text-center align-middle font-bold text-[8px] text-slate-800 dark:text-slate-100 bg-slate-50/90 dark:bg-slate-800/55 border-r border-slate-200 dark:border-slate-700">
                      {day.slice(0, 3)}
                    </td>

                    {allDisplayPeriods.map((period, pIdx) => {
                      const isBreak = period.isBreak || period.isLocked;
                      const slotDelay = Math.min(0.14, dIdx * 0.014 + pIdx * 0.008);

                      if (isBreak) {
                        if (dIdx > 0) return null;
                        const compactBreakStart = (period.startTime || '').replace(/\s?(AM|PM)/i, '');
                        const compactBreakEnd = (period.endTime || '').replace(/\s?(AM|PM)/i, '');
                        return (
                          <td
                            key={period.periodIndex}
                            rowSpan={workingDays.length}
                            className="w-[21px] p-0 text-center align-middle border-x border-amber-200/80 dark:border-amber-900/50 bg-amber-50/65 dark:bg-amber-950/35 select-none"
                          >
                            <div className="flex flex-col items-center justify-center gap-1 py-2">
                              <span className="[writing-mode:vertical-rl] rotate-180 text-[7.5px] font-bold tracking-wide text-amber-800 dark:text-amber-200 whitespace-nowrap">
                                টিফিন বিরতি
                              </span>
                              <span className="[writing-mode:vertical-rl] rotate-180 text-[5.8px] font-mono tabular-nums text-amber-700/80 dark:text-amber-400/80 whitespace-nowrap">
                                {compactBreakStart}–{compactBreakEnd}
                              </span>
                            </div>
                          </td>
                        );
                      }

                      const slotMatches =
                        teacherSlotMap.get(`${day}_${period.periodIndex}`) || [];
                      const hasConflict = slotMatches.some(m => conflictEntryIdSet.has(m.id));

                      if (slotMatches.length === 0) {
                        return (
                          <td
                            key={period.periodIndex}
                            className="p-[2px] text-center align-middle border-r border-slate-100 dark:border-slate-800/60 last:border-r-0"
                          >
                            <motion.div
                              initial={{ opacity: 0, y: 4 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.14, delay: slotDelay, ease: SLOT_EASE }}
                              className="h-[46px] flex items-center justify-center text-slate-300 dark:text-slate-600 text-[6.5px] rounded border border-dashed border-slate-200/70 dark:border-slate-800"
                            >
                              Free
                            </motion.div>
                          </td>
                        );
                      }

                      if (slotMatches.length === 1) {
                        const match = slotMatches[0];
                        const cls = classMap.get(match.classId);
                        const sec = cls?.sections.find(s => s.id === match.sectionId);
                        const sub = subjectMap.get(match.subjectId);
                        const shortCls = (cls?.name || '').replace(/^Class\s+/i, '');
                        const shortSec = (sec?.name || '').replace(/^(Section|Sec)\s+/i, '');
                        const room = match.room || sec?.roomNumber;

                        return (
                          <td
                            key={period.periodIndex}
                            className="p-[2px] text-center align-middle border-r border-slate-100 dark:border-slate-800/60 last:border-r-0"
                          >
                            <motion.div
                              initial={{ opacity: 0, y: 5 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.15, delay: slotDelay, ease: SLOT_EASE }}
                              whileTap={readOnly ? undefined : { scale: 0.96 }}
                              onClick={() => {
                                if (!readOnly) {
                                  onOpenEditSlot(match.classId, match.sectionId, day, period.periodIndex);
                                }
                              }}
                              title={`${cls?.name || ''} · ${sec?.name || ''} — ${sub?.name || ''}${room ? ` [${room}]` : ''}`}
                              className={`h-[46px] p-[2.5px] rounded border text-left flex flex-col justify-between overflow-hidden ${
                                readOnly ? 'cursor-default' : 'cursor-pointer'
                              } ${
                                hasConflict
                                  ? 'bg-amber-50 dark:bg-amber-950/45 border-amber-300 dark:border-amber-700'
                                  : 'bg-white dark:bg-slate-800/90 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              <div className="flex items-center gap-[2px] text-[6.5px] font-extrabold text-[#145343] dark:text-emerald-300 leading-[1.08] truncate">
                                <span
                                  className="w-1 h-1 rounded-full shrink-0"
                                  style={{ backgroundColor: sub?.color || '#145343' }}
                                />
                                <span className="truncate">
                                  {shortCls}{shortSec ? `·${shortSec}` : ''}
                                </span>
                              </div>
                              <div className="text-[6px] font-semibold text-slate-900 dark:text-slate-100 leading-[1.1] line-clamp-2 break-words">
                                {sub?.name}
                              </div>
                              {room && (
                                <div className="text-[5.5px] font-mono text-slate-400 dark:text-slate-400 leading-none truncate">
                                  [{room}]
                                </div>
                              )}
                            </motion.div>
                          </td>
                        );
                      }

                      const firstMatch = slotMatches[0];
                      const firstSub = subjectMap.get(firstMatch.subjectId);
                      const allHindu = slotMatches.every(
                        m =>
                          isHinduReligionSubject(m.subjectId, subjects) &&
                          isHinduReligionRoom(m.room, settings)
                      );

                      return (
                        <td
                          key={period.periodIndex}
                          className="p-[2px] text-center align-middle border-r border-slate-100 dark:border-slate-800/60 last:border-r-0"
                        >
                          <motion.div
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.15, delay: slotDelay, ease: SLOT_EASE }}
                            whileTap={readOnly ? undefined : { scale: 0.96 }}
                            onClick={() => {
                              if (!readOnly) {
                                onOpenEditSlot(firstMatch.classId, firstMatch.sectionId, day, period.periodIndex);
                              }
                            }}
                            title={slotMatches
                              .map(m => {
                                const c = classMap.get(m.classId);
                                const s = c?.sections.find(sec => sec.id === m.sectionId);
                                return `${c?.name} (${s?.name})`;
                              })
                              .join(', ')}
                            className={`h-[46px] p-[2.5px] rounded border text-left flex flex-col justify-between overflow-hidden ${
                              readOnly ? 'cursor-default' : 'cursor-pointer'
                            } ${
                              hasConflict
                                ? 'bg-amber-50 dark:bg-amber-950/45 border-amber-300 dark:border-amber-700'
                                : allHindu
                                ? 'bg-[#eef5f2]/90 dark:bg-emerald-950/45 border-[#bfd5cc] dark:border-emerald-800'
                                : 'bg-white dark:bg-slate-800/90 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <div className="text-[6px] font-bold text-[#145343] dark:text-emerald-300 leading-[1.08] truncate">
                              {allHindu ? `Comb ${slotMatches.length}` : `${slotMatches.length} Sec`}
                            </div>
                            <div className="text-[5.8px] font-semibold text-slate-800 dark:text-slate-100 leading-[1.1] line-clamp-2 break-words">
                              {slotMatches
                                .map(m => {
                                  const c = classMap.get(m.classId);
                                  const s = c?.sections.find(sec => sec.id === m.sectionId);
                                  const shortCls = (c?.name || '').replace(/^Class\s+/i, '');
                                  const shortSec = (s?.name || '').replace(/^(Section|Sec)\s+/i, '');
                                  return `${shortCls}${shortSec}`.trim();
                                })
                                .join('·')}
                            </div>
                            <div className="text-[5.5px] text-slate-500 dark:text-slate-400 leading-none truncate">
                              {firstSub?.name}
                            </div>
                          </motion.div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </motion.div>
        </AnimatePresence>
      ) : (
        <AnimatePresence mode="wait">
        <motion.div
          key={`${selectedTeacher?.id}_grid`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-xl border border-stone-200/85 dark:border-emerald-500/15 overflow-hidden"
        >
          <div className="overflow-x-auto mobile-scroll-smooth">
            <table className="w-full min-w-[820px] text-left border-collapse table-fixed">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                  <th className="sticky left-0 z-10 py-2.5 px-3 font-semibold uppercase tracking-wider w-24 shrink-0 bg-slate-100/95 dark:bg-slate-800">
                    Day
                  </th>
                  {allDisplayPeriods.map(p => {
                    const isBreak = p.isBreak || p.isLocked;
                    return (
                      <th
                        key={p.periodIndex}
                        className={`py-2.5 px-2 font-semibold text-center ${
                          isBreak
                            ? 'w-24 bg-amber-50/70 dark:bg-amber-950/30 border-x border-amber-200 dark:border-amber-900/40 text-amber-900 dark:text-amber-200'
                            : 'min-w-[105px]'
                        }`}
                      >
                        <div className="font-bold text-xs truncate">
                          {isBreak ? '☕ টিফিন বিরতি 🔒' : p.label}
                        </div>
                        <div className="text-[10px] font-mono tabular-nums opacity-75">
                          {p.startTime} - {p.endTime}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {workingDays.map((day, dIdx) => {
                  const rowDelay = Math.min(0.24, dIdx * 0.042);
                  return (
                  <motion.tr
                    key={day}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    whileHover={{ scale: 1.004 }}
                    transition={{
                      duration: 0.24,
                      delay: rowDelay,
                      ease: SLOT_EASE,
                      scale: { duration: 0.18, ease: SLOT_EASE },
                    }}
                    className="group/row relative origin-center hover:z-10 hover:bg-emerald-50/35 dark:hover:bg-emerald-950/20 transition-colors duration-200"
                  >
                    <td className="sticky left-0 z-10 py-2 px-3 font-bold text-xs text-slate-800 dark:text-slate-200 bg-slate-50/95 dark:bg-slate-800/90 border-r border-slate-200 dark:border-slate-800 transition-[background-color,color,box-shadow] duration-200 group-hover/row:bg-emerald-50/95 dark:group-hover/row:bg-emerald-950/75 group-hover/row:text-[#145343] dark:group-hover/row:text-emerald-300 group-hover/row:shadow-[inset_2px_0_0_0_#10b981,inset_0_1px_0_0_rgba(16,185,129,0.4),inset_0_-1px_0_0_rgba(16,185,129,0.4)] dark:group-hover/row:shadow-[inset_2px_0_0_0_#34d399,inset_0_1px_0_0_rgba(52,211,153,0.35),inset_0_-1px_0_0_rgba(52,211,153,0.35)]">
                      {day}
                    </td>

                    {allDisplayPeriods.map((period, pIdx) => {
                      const isBreak = period.isBreak || period.isLocked;
                      const slotDelay = Math.min(0.32, rowDelay + pIdx * 0.009);

                      if (isBreak) {
                        return (
                          <td
                            key={period.periodIndex}
                            className="p-1 text-center align-middle border-r border-amber-200/50 dark:border-amber-900/40 bg-amber-50/40 dark:bg-amber-950/20 transition-shadow duration-200 group-hover/row:shadow-[inset_0_1px_0_0_rgba(16,185,129,0.4),inset_0_-1px_0_0_rgba(16,185,129,0.4)] dark:group-hover/row:shadow-[inset_0_1px_0_0_rgba(52,211,153,0.35),inset_0_-1px_0_0_rgba(52,211,153,0.35)] last:group-hover/row:shadow-[inset_-1px_0_0_0_rgba(16,185,129,0.4),inset_0_1px_0_0_rgba(16,185,129,0.4),inset_0_-1px_0_0_rgba(16,185,129,0.4)] dark:last:group-hover/row:shadow-[inset_-1px_0_0_0_rgba(52,211,153,0.35),inset_0_1px_0_0_rgba(52,211,153,0.35),inset_0_-1px_0_0_rgba(52,211,153,0.35)]"
                          >
                            <motion.div
                              initial={{ opacity: 0, y: 6, scale: 0.97 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              transition={{ duration: 0.16, delay: slotDelay, ease: SLOT_EASE }}
                              className="h-14 rounded-lg border border-dashed border-amber-200 dark:border-amber-800/60 flex flex-col items-center justify-center text-amber-700 dark:text-amber-300 cursor-not-allowed select-none"
                            >
                              <span className="text-[11px] font-bold">☕ টিফিন বিরতি</span>
                              <span className="text-[9px] text-amber-600/80 dark:text-amber-400/80 font-medium">
                                লক 🔒
                              </span>
                            </motion.div>
                          </td>
                        );
                      }

                      const slotMatches =
                        teacherSlotMap.get(`${day}_${period.periodIndex}`) || [];
                      const hasConflict = slotMatches.some(m => conflictEntryIdSet.has(m.id));

                      if (slotMatches.length === 0) {
                        return (
                          <td
                            key={period.periodIndex}
                            className="p-1 text-center align-middle border-r border-slate-100 dark:border-slate-800/60 last:border-r-0 transition-shadow duration-200 group-hover/row:shadow-[inset_0_1px_0_0_rgba(16,185,129,0.4),inset_0_-1px_0_0_rgba(16,185,129,0.4)] dark:group-hover/row:shadow-[inset_0_1px_0_0_rgba(52,211,153,0.35),inset_0_-1px_0_0_rgba(52,211,153,0.35)] last:group-hover/row:shadow-[inset_-1px_0_0_0_rgba(16,185,129,0.4),inset_0_1px_0_0_rgba(16,185,129,0.4),inset_0_-1px_0_0_rgba(16,185,129,0.4)] dark:last:group-hover/row:shadow-[inset_-1px_0_0_0_rgba(52,211,153,0.35),inset_0_1px_0_0_rgba(52,211,153,0.35),inset_0_-1px_0_0_rgba(52,211,153,0.35)]"
                          >
                            <motion.div
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ duration: 0.16, delay: slotDelay }}
                              className="w-full h-14 rounded-lg border border-dashed border-slate-200 dark:border-slate-800 flex items-center justify-center text-xs text-slate-300 dark:text-slate-700 select-none"
                            >
                              Free
                            </motion.div>
                          </td>
                        );
                      }

                      if (slotMatches.length === 1) {
                        const match = slotMatches[0];
                        const cls = classMap.get(match.classId);
                        const sec = cls?.sections.find(s => s.id === match.sectionId);
                        const sub = subjectMap.get(match.subjectId);
                        const room = match.room || sec?.roomNumber;

                        return (
                          <td
                            key={period.periodIndex}
                            className="p-1 text-center align-middle border-r border-slate-100 dark:border-slate-800/60 last:border-r-0 transition-shadow duration-200 group-hover/row:shadow-[inset_0_1px_0_0_rgba(16,185,129,0.4),inset_0_-1px_0_0_rgba(16,185,129,0.4)] dark:group-hover/row:shadow-[inset_0_1px_0_0_rgba(52,211,153,0.35),inset_0_-1px_0_0_rgba(52,211,153,0.35)] last:group-hover/row:shadow-[inset_-1px_0_0_0_rgba(16,185,129,0.4),inset_0_1px_0_0_rgba(16,185,129,0.4),inset_0_-1px_0_0_rgba(16,185,129,0.4)] dark:last:group-hover/row:shadow-[inset_-1px_0_0_0_rgba(52,211,153,0.35),inset_0_1px_0_0_rgba(52,211,153,0.35),inset_0_-1px_0_0_rgba(52,211,153,0.35)]"
                          >
                            <motion.div
                              initial={{ opacity: 0, y: 8, scale: 0.96 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              transition={{ duration: 0.18, delay: slotDelay, ease: SLOT_EASE }}
                              whileHover={readOnly ? undefined : { y: -1.5, scale: 1.015 }}
                              whileTap={readOnly ? undefined : { scale: 0.97 }}
                              onClick={() => {
                                if (!readOnly) {
                                  onOpenEditSlot(match.classId, match.sectionId, day, period.periodIndex);
                                }
                              }}
                              title={`${cls?.name || ''} · ${sec?.name || ''} — ${sub?.name || ''}${room ? ` [${room}]` : ''}`}
                              className={`group relative p-2 rounded-lg border text-left transition-colors h-14 flex flex-col justify-between ${
                                readOnly ? 'cursor-default' : 'cursor-pointer'
                              } ${
                                hasConflict
                                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 ring-1 ring-amber-400'
                                  : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700/80 hover:border-[#145343] dark:hover:border-emerald-500'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <div className="font-bold text-[11px] text-slate-900 dark:text-slate-100 truncate flex items-center gap-1">
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: sub?.color || '#145343' }}
                                  />
                                  <span className="truncate">{sub?.name || 'Class'}</span>
                                </div>
                                {!readOnly && (
                                  <button
                                    type="button"
                                    onClick={e => {
                                      e.stopPropagation();
                                      onClearSlot(match.id);
                                    }}
                                    title="Remove class"
                                    className="no-print hidden group-hover:block p-0.5 text-slate-400 hover:text-rose-600 rounded shrink-0"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>

                              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate flex items-center justify-between gap-1">
                                <span className="truncate font-medium text-[#145343] dark:text-emerald-400">
                                  {cls?.name} · {sec?.name}
                                </span>
                                {room && (
                                  <span className="text-[9px] font-mono text-slate-400 shrink-0">
                                    [{room}]
                                  </span>
                                )}
                              </div>
                            </motion.div>
                          </td>
                        );
                      }

                      // Multi-section combined period (matching ClassRoutineView parallel card style)
                      const firstMatch = slotMatches[0];
                      const firstSub = subjectMap.get(firstMatch.subjectId);
                      const allHindu = slotMatches.every(
                        m =>
                          isHinduReligionSubject(m.subjectId, subjects) &&
                          isHinduReligionRoom(m.room, settings)
                      );

                      return (
                        <td
                          key={period.periodIndex}
                          className="p-1 text-center align-middle border-r border-slate-100 dark:border-slate-800/60 last:border-r-0 transition-shadow duration-200 group-hover/row:shadow-[inset_0_1px_0_0_rgba(16,185,129,0.4),inset_0_-1px_0_0_rgba(16,185,129,0.4)] dark:group-hover/row:shadow-[inset_0_1px_0_0_rgba(52,211,153,0.35),inset_0_-1px_0_0_rgba(52,211,153,0.35)] last:group-hover/row:shadow-[inset_-1px_0_0_0_rgba(16,185,129,0.4),inset_0_1px_0_0_rgba(16,185,129,0.4),inset_0_-1px_0_0_rgba(16,185,129,0.4)] dark:last:group-hover/row:shadow-[inset_-1px_0_0_0_rgba(52,211,153,0.35),inset_0_1px_0_0_rgba(52,211,153,0.35),inset_0_-1px_0_0_rgba(52,211,153,0.35)]"
                        >
                          <motion.div
                            initial={{ opacity: 0, y: 8, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{ duration: 0.18, delay: slotDelay, ease: SLOT_EASE }}
                            whileHover={readOnly ? undefined : { y: -1.5, scale: 1.015 }}
                            whileTap={readOnly ? undefined : { scale: 0.97 }}
                            onClick={() => {
                              if (!readOnly) {
                                onOpenEditSlot(firstMatch.classId, firstMatch.sectionId, day, period.periodIndex);
                              }
                            }}
                            title={slotMatches
                              .map(m => {
                                const c = classMap.get(m.classId);
                                const s = c?.sections.find(sec => sec.id === m.sectionId);
                                return `${c?.name} (${s?.name}) — ${subjectMap.get(m.subjectId)?.name || ''}`;
                              })
                              .join(', ')}
                            className={`p-1 rounded-lg border transition-colors min-h-14 flex flex-col justify-center gap-1 ${
                              readOnly ? 'cursor-default' : 'cursor-pointer'
                            } ${
                              hasConflict
                                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 ring-1 ring-amber-400'
                                : allHindu
                                ? 'border-[#bfd5cc] dark:border-emerald-800/80 bg-[#eef5f2]/60 dark:bg-emerald-950/30 hover:border-[#145343]'
                                : 'border-[#bfd5cc] dark:border-emerald-800/80 bg-[#eef5f2]/60 dark:bg-emerald-950/30 hover:border-[#145343]'
                            }`}
                          >
                            {slotMatches.map(match => {
                              const c = classMap.get(match.classId);
                              const s = c?.sections.find(sec => sec.id === match.sectionId);
                              const sub = subjectMap.get(match.subjectId);
                              const shortCls = (c?.name || '').replace(/^Class\s+/i, '');
                              const matchConflict = conflictEntryIdSet.has(match.id);
                              const room = match.room || (allHindu ? combinedHinduRoom : s?.roomNumber);

                              return (
                                <div
                                  key={match.id}
                                  className={`group/item flex items-center justify-between gap-1 px-1.5 py-0.5 rounded text-left text-[10px] ${
                                    matchConflict
                                      ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200'
                                      : 'bg-white/90 dark:bg-slate-800/90 text-slate-800 dark:text-slate-100'
                                  }`}
                                >
                                  <div className="flex items-center gap-1 min-w-0">
                                    <span
                                      className="w-1.5 h-1.5 rounded-full shrink-0"
                                      style={{ backgroundColor: sub?.color || firstSub?.color || '#145343' }}
                                    />
                                    <span className="font-bold truncate">
                                      {shortCls} {s?.name || ''}
                                    </span>
                                    {room && (
                                      <span className="text-[9px] text-slate-500 dark:text-slate-400 font-mono shrink-0">
                                        [{room}]
                                      </span>
                                    )}
                                  </div>
                                  {!readOnly && (
                                    <button
                                      type="button"
                                      onClick={e => {
                                        e.stopPropagation();
                                        onClearSlot(match.id);
                                      }}
                                      title="Remove this class"
                                      className="no-print hidden group-hover/item:block p-0.5 text-slate-400 hover:text-rose-600 rounded shrink-0"
                                    >
                                      <Trash2 className="w-2.5 h-2.5" />
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </motion.div>
                        </td>
                      );
                    })}
                  </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </motion.div>
        </AnimatePresence>
      )}
      </div>

      <TeacherQrModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        teacher={selectedTeacher}
        teachers={teachers}
        onSelectTeacher={id => setSelectedTeacherId(id)}
        onOpenScanner={() => setIsScannerOpen(true)}
        settings={settings}
        weeklyPeriods={physicalPeriodCount}
        activeDays={Object.values(dailyLoad).filter(c => c > 0).length}
        totalWorkingDays={workingDays.length}
      />

      <TeacherQrScannerOverlay
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        teachers={teachers}
        onTeacherMatched={handleQrTeacherMatched}
      />
    </MotionConfig>
  );
};
