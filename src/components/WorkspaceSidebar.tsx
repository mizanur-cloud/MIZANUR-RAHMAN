import React, { useState } from 'react';
import { LayoutGroup, motion } from 'motion/react';
import {
  BookOpen,
  UserCheck,
  Layers,
  Settings as SettingsIcon,
  UploadCloud,
  Printer,
  Globe,
  Check,
  HelpCircle,
  ShieldCheck,
  AlertTriangle,
  Shield,
  Lock,
  Radio,
  ClipboardList,
  CalendarDays,
  LayoutGrid,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { WorkspaceTab } from './Navbar';
import { useLanguage } from '../context/LanguageContext';

interface WorkspaceSidebarProps {
  activeTab?: WorkspaceTab;
  totalClasses: number;
  totalTeachers: number;
  totalEntries: number;
  errorCount: number;
  warningCount: number;
  canEdit: boolean;
  isSuperAdmin: boolean;
  onOpenHomeDashboard: () => void;
  onOpenLiveDashboard: () => void;
  onOpenAnnualPlan: () => void;
  onOpenAcademicCalendar: () => void;
  onOpenClassMgmt: () => void;
  onOpenTeacherMgmt: () => void;
  onOpenSubjectMgmt: () => void;
  onOpenSettings: () => void;
  onOpenSmartImport: () => void;
  onOpenHelpAndInstall: () => void;
  onOpenCompliance: () => void;
  onOpenControlPanel: () => void;
}

const SIDEBAR_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 34,
  mass: 0.78,
};

export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  activeTab,
  totalClasses,
  totalTeachers,
  totalEntries,
  errorCount,
  warningCount,
  canEdit,
  isSuperAdmin,
  onOpenHomeDashboard,
  onOpenLiveDashboard,
  onOpenAnnualPlan,
  onOpenAcademicCalendar,
  onOpenClassMgmt,
  onOpenTeacherMgmt,
  onOpenSubjectMgmt,
  onOpenSettings,
  onOpenSmartImport,
  onOpenHelpAndInstall,
  onOpenCompliance,
  onOpenControlPanel,
}) => {
  const { t } = useLanguage();
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  const PUBLIC_DOMAIN_URL = 'https://ais-pre-24ugampdbbfry7osz7xs3e-734890175875.asia-southeast1.run.app';

  const handleCopyShareLink = () => {
    const urlToCopy =
      typeof window !== 'undefined' && window.location.origin.includes('.run.app')
        ? window.location.origin
        : PUBLIC_DOMAIN_URL;
    navigator.clipboard.writeText(urlToCopy);
    setCopiedShareLink(true);
    setTimeout(() => setCopiedShareLink(false), 2500);
  };

  return (
    <aside className="no-print w-full lg:w-60 shrink-0 space-y-4">
      <div className="bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-2xl border border-stone-200/85 dark:border-emerald-500/15 p-3 space-y-4 shadow-[0_8px_28px_-18px_rgba(15,23,42,0.12)] dark:shadow-[0_14px_36px_-18px_rgba(0,0,0,0.65)]">
        {/* Home Dashboard, Live Campus Monitor & Annual Plan Quick Shortcuts */}
        <LayoutGroup id="sidebar-shortcuts">
          <div className="space-y-1.5">
            <motion.button
              type="button"
              whileHover={{ x: 2 }}
              whileTap={{ scale: 0.98 }}
              onClick={onOpenHomeDashboard}
              aria-current={activeTab === 'home' ? 'page' : undefined}
              className={`relative w-full px-2.5 py-2 text-xs font-bold border rounded-xl transition-colors flex items-center gap-2.5 text-left whitespace-nowrap cursor-pointer ${
                activeTab === 'home'
                  ? 'text-[#145343] dark:text-emerald-200 bg-[#dfece6] dark:bg-emerald-900/65 border-[#145343]/40 dark:border-emerald-400/50 shadow-2xs'
                  : 'text-stone-800 dark:text-slate-100 bg-[#f7f5f0]/85 dark:bg-[#09111c]/80 hover:bg-[#eef5f2] dark:hover:bg-emerald-950/45 hover:text-[#145343] dark:hover:text-emerald-300 border-stone-200/90 dark:border-slate-800'
              }`}
            >
              {activeTab === 'home' && (
                <motion.span
                  layoutId="sidebar-shortcut-bar"
                  transition={SIDEBAR_SPRING}
                  aria-hidden="true"
                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#145343] dark:bg-emerald-400"
                />
              )}
              <LayoutGrid className="w-4 h-4 text-[#145343] dark:text-emerald-400 shrink-0" />
              <span className="truncate">{t('Home Dashboard', 'হোম ড্যাশবোর্ড')}</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ x: 2 }}
              whileTap={{ scale: 0.98 }}
              onClick={onOpenLiveDashboard}
              aria-current={activeTab === 'live' ? 'page' : undefined}
              className={`relative w-full px-2.5 py-2 text-xs font-bold border rounded-xl transition-colors flex items-center justify-between gap-2 text-left whitespace-nowrap cursor-pointer ${
                activeTab === 'live'
                  ? 'text-[#145343] dark:text-emerald-200 bg-[#dfece6] dark:bg-emerald-900/65 border-[#145343]/40 dark:border-emerald-400/50 shadow-2xs'
                  : 'text-[#145343] dark:text-emerald-300 bg-[#eef5f2]/90 dark:bg-emerald-950/55 hover:bg-[#dfece6] dark:hover:bg-emerald-900/60 border-[#bfd5cc] dark:border-emerald-500/30'
              }`}
            >
              {activeTab === 'live' && (
                <motion.span
                  layoutId="sidebar-shortcut-bar"
                  transition={SIDEBAR_SPRING}
                  aria-hidden="true"
                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#145343] dark:bg-emerald-400"
                />
              )}
              <span className="flex items-center gap-2.5 min-w-0">
                <Radio className="w-4 h-4 shrink-0" />
                <span className="truncate">{t('Smart Live Dashboard', 'Smart Live মনিটর')}</span>
              </span>
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ x: 2 }}
              whileTap={{ scale: 0.98 }}
              onClick={onOpenAnnualPlan}
              aria-current={activeTab === 'annual-plan' ? 'page' : undefined}
              className={`relative w-full px-2.5 py-2 text-xs font-bold border rounded-xl transition-colors flex items-center gap-2.5 text-left whitespace-nowrap cursor-pointer ${
                activeTab === 'annual-plan'
                  ? 'text-[#145343] dark:text-emerald-300 bg-[#eef5f2] dark:bg-emerald-950/60 border-[#145343]/40 dark:border-emerald-500/40'
                  : 'text-stone-800 dark:text-slate-100 bg-[#f7f5f0]/85 dark:bg-[#09111c]/80 hover:bg-[#eef5f2] dark:hover:bg-emerald-950/45 hover:text-[#145343] dark:hover:text-emerald-300 border-stone-200/90 dark:border-slate-800'
              }`}
            >
              {activeTab === 'annual-plan' && (
                <motion.span
                  layoutId="sidebar-shortcut-bar"
                  transition={SIDEBAR_SPRING}
                  aria-hidden="true"
                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#145343] dark:bg-emerald-400"
                />
              )}
              <ClipboardList className="w-4 h-4 text-[#145343] dark:text-[#e5b95c] shrink-0" />
              <span className="truncate">{t('Annual Lesson Plan', 'বার্ষিক লেসন প্ল্যান')}</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ x: 2 }}
              whileTap={{ scale: 0.98 }}
              onClick={onOpenAcademicCalendar}
              aria-current={activeTab === 'academic-calendar' ? 'page' : undefined}
              className={`relative w-full px-2.5 py-2 text-xs font-bold border rounded-xl transition-colors flex items-center gap-2.5 text-left whitespace-nowrap cursor-pointer ${
                activeTab === 'academic-calendar'
                  ? 'text-[#145343] dark:text-emerald-300 bg-[#eef5f2] dark:bg-emerald-950/60 border-[#145343]/40 dark:border-emerald-500/40'
                  : 'text-stone-800 dark:text-slate-100 bg-[#f7f5f0]/85 dark:bg-[#09111c]/80 hover:bg-[#eef5f2] dark:hover:bg-emerald-950/45 hover:text-[#145343] dark:hover:text-emerald-300 border-stone-200/90 dark:border-slate-800'
              }`}
            >
              {activeTab === 'academic-calendar' && (
                <motion.span
                  layoutId="sidebar-shortcut-bar"
                  transition={SIDEBAR_SPRING}
                  aria-hidden="true"
                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#145343] dark:bg-emerald-400"
                />
              )}
              <CalendarDays className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span className="truncate">{t('Academic Calendar', 'একাডেমিক ক্যালেন্ডার')}</span>
            </motion.button>
          </div>
        </LayoutGroup>

        {/* Super Admin Control Panel Shortcut */}
        {isSuperAdmin && (
          <>
            <div className="border-t border-stone-100 dark:border-slate-800" />
            <div>
              <div className="px-2.5 pb-1.5 text-[11px] font-semibold tracking-wide text-[#145343] dark:text-emerald-400">
                Security & RBAC
              </div>
              <motion.button
                type="button"
                whileHover={{ x: 2 }}
                whileTap={{ scale: 0.98 }}
                onClick={onOpenControlPanel}
                aria-current={activeTab === 'control-panel' ? 'page' : undefined}
                className="w-full px-2.5 py-2 text-xs font-bold text-white bg-[#145343] hover:bg-[#0f3f33] dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-lg transition-colors flex items-center gap-2.5 text-left whitespace-nowrap cursor-pointer"
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span className="truncate">{t('Control Panel (Admins)', 'কন্ট্রোল প্যানেল (Admins)')}</span>
              </motion.button>
            </div>
          </>
        )}

        <div className="border-t border-stone-100 dark:border-slate-800" />

        {/* Academic Setup (Editors only) */}
        {canEdit ? (
          <>
            <div>
              <div className="px-2.5 pb-1.5 text-[11px] font-semibold tracking-wide text-stone-500 dark:text-slate-400">
                {t('Academic Setup', 'একাডেমিক সেটআপ')}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1">
                <motion.button
                  type="button"
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={onOpenClassMgmt}
                  className="w-full px-2.5 py-2 text-xs font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800/80 rounded-lg transition-colors flex items-center gap-2.5 text-left whitespace-nowrap cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-[#145343] dark:text-emerald-400 shrink-0" />
                  <span className="truncate">{t('Classes (Play–10)', 'শ্রেণি (Play–10)')}</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={onOpenTeacherMgmt}
                  className="w-full px-2.5 py-2 text-xs font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800/80 rounded-lg transition-colors flex items-center gap-2.5 text-left whitespace-nowrap cursor-pointer"
                >
                  <UserCheck className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                  <span className="truncate">{t('Faculty & Teachers', 'শিক্ষক তালিকা')}</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={onOpenSubjectMgmt}
                  className="w-full px-2.5 py-2 text-xs font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800/80 rounded-lg transition-colors flex items-center gap-2.5 text-left whitespace-nowrap cursor-pointer"
                >
                  <Layers className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                  <span className="truncate">{t('Subjects & Quotas', 'বিষয় ও কোটা')}</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={onOpenSettings}
                  className="w-full px-2.5 py-2 text-xs font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800/80 rounded-lg transition-colors flex items-center gap-2.5 text-left whitespace-nowrap cursor-pointer"
                >
                  <SettingsIcon className="w-4 h-4 text-stone-500 dark:text-slate-400 shrink-0" />
                  <span className="truncate">{t('Bell & Backup Settings', 'ঘণ্টা ও ব্যাকআপ সেটিংস')}</span>
                </motion.button>
              </div>
            </div>

            <div className="border-t border-stone-100 dark:border-slate-800" />
          </>
        ) : (
          <div className="px-2.5 py-2 rounded-lg bg-[#f7f5f0] dark:bg-slate-800/60 border border-stone-200 dark:border-slate-700 text-[11px] text-stone-600 dark:text-slate-300 flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
            <span>
              {t(
                'Published routine view mode (Read-Only).',
                'প্রকাশিত রুটিন দেখার মোড (Read-Only)।'
              )}
            </span>
          </div>
        )}

        {/* Data, Sharing & Print */}
        <div>
          <div className="px-2.5 pb-1.5 text-[11px] font-semibold tracking-wide text-stone-500 dark:text-slate-400">
            {t('Tools & Distribution', 'টুলস ও শেয়ারিং')}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1">
            {canEdit && (
              <button
                type="button"
                onClick={onOpenSmartImport}
                className="w-full px-2.5 py-2 text-xs font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800/80 rounded-lg transition-colors flex items-center gap-2.5 text-left whitespace-nowrap"
              >
                <UploadCloud className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span className="truncate">{t('Import File / Photo', 'ফাইল / ছবি ইম্পোর্ট')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="w-full px-2.5 py-2 text-xs font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800/80 rounded-lg transition-colors flex items-center gap-2.5 text-left whitespace-nowrap"
            >
              <Printer className="w-4 h-4 text-stone-600 dark:text-slate-400 shrink-0" />
              <span className="truncate">{t('Print Active View', 'প্রিন্ট করুন')}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyShareLink}
              className={`w-full px-2.5 py-2 text-xs font-medium rounded-lg transition-colors flex items-center gap-2.5 text-left whitespace-nowrap ${
                copiedShareLink
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold'
                  : 'text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800/80'
              }`}
            >
              {copiedShareLink ? (
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <Globe className="w-4 h-4 text-[#145343] dark:text-emerald-400 shrink-0" />
              )}
              <span className="truncate">
                {copiedShareLink
                  ? t('Link Copied!', 'লিংক কপি হয়েছে!')
                  : t('Copy Share Link', 'শেয়ার লিংক কপি')}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenHelpAndInstall}
              className="w-full px-2.5 py-2 text-xs font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800/80 rounded-lg transition-colors flex items-center gap-2.5 text-left whitespace-nowrap"
            >
              <HelpCircle className="w-4 h-4 text-stone-500 dark:text-slate-400 shrink-0" />
              <span className="truncate">{t('User Guide & App Install', 'গাইড ও অ্যাপ ইনস্টল')}</span>
            </button>
          </div>

          <div className="mt-2 px-1 hidden lg:block">
            <PWAInstallButton onOpenHelp={onOpenHelpAndInstall} />
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 hidden lg:block" />

        {/* Live Institution Snapshot */}
        <div className="hidden lg:block px-2.5 space-y-2.5">
          <div className="text-[11px] font-semibold tracking-wide text-slate-500 dark:text-slate-400">
            {t('Schedule Summary', 'রুটিন সারসংক্ষেপ')}
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>{t('Classes Active', 'সক্রিয় শ্রেণি')}</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {totalClasses}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>{t('Faculty Members', 'মোট শিক্ষক')}</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {totalTeachers}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>{t('Scheduled Slots', 'নির্ধারিত পিরিয়ড')}</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {totalEntries}
              </span>
            </div>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={onOpenCompliance}
              className={`w-full mt-1 px-2.5 py-2 rounded-lg border text-xs font-medium flex items-center justify-between transition-colors ${
                errorCount > 0
                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200'
                  : warningCount > 0
                  ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-200'
                  : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
              }`}
            >
              <span className="flex items-center gap-1.5 truncate">
                {errorCount > 0 || warningCount > 0 ? (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate">
                  {errorCount > 0
                    ? t(
                        `${errorCount} Collision${errorCount > 1 ? 's' : ''}`,
                        `${errorCount}টি সংঘর্ষ`
                      )
                    : warningCount > 0
                    ? t(
                        `${warningCount} Pacing Notice${warningCount > 1 ? 's' : ''}`,
                        `${warningCount}টি সতর্কতা`
                      )
                    : t('All Rules Verified', 'সব নিয়ম যাচাইকৃত')}
                </span>
              </span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
