import React, { useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  Radio,
  Calendar,
  Users,
  Grid3X3,
  UserMinus,
  Menu,
  X,
  Monitor,
  BookOpen,
  UserCheck,
  Layers,
  Settings as SettingsIcon,
  UploadCloud,
  Wand2,
  Download,
  Printer,
  Globe,
  Check,
  Smartphone,
  HelpCircle,
  ShieldCheck,
  AlertTriangle,
  Shield,
  LogIn,
  LogOut,
  Lock,
  ClipboardList,
  CalendarDays,
  Moon,
  Sun,
  LayoutGrid,
} from 'lucide-react';
import { WorkspaceTab } from './Navbar';
import { useViewMode } from '../context/ViewModeContext';
import { useLanguage } from '../context/LanguageContext';
import { AdminStatus, ThemeMood, UserRole } from '../types';
import { SCHOOL_LOGO_URL } from '../services/logoAsset';

interface MobileNavigationDockProps {
  activeTab: WorkspaceTab;
  setActiveTab: (tab: WorkspaceTab) => void;
  isOpenMenu: boolean;
  setIsOpenMenu: (open: boolean) => void;
  canEdit: boolean;
  isSuperAdmin: boolean;
  isAuthenticated: boolean;
  userEmail: string | null;
  role: UserRole;
  adminStatus: AdminStatus | null;
  errorCount: number;
  warningCount: number;
  totalClasses: number;
  totalTeachers: number;
  totalEntries: number;
  onOpenClassMgmt: () => void;
  onOpenTeacherMgmt: () => void;
  onOpenSubjectMgmt: () => void;
  onOpenSettings: () => void;
  onOpenSmartImport: () => void;
  onOpenAutoGenerate: () => void;
  onOpenExport: () => void;
  onOpenHelpAndInstall: () => void;
  onOpenLogin: () => void;
  onLogout: () => void;
  themeMood: ThemeMood;
  onChangeThemeMood: (mood: ThemeMood) => void;
}

const DOCK_SPRING = {
  type: 'spring' as const,
  stiffness: 480,
  damping: 34,
  mass: 0.78,
};

const SHEET_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 36,
  mass: 0.85,
};

export const MobileNavigationDock: React.FC<MobileNavigationDockProps> = ({
  activeTab,
  setActiveTab,
  isOpenMenu,
  setIsOpenMenu,
  canEdit,
  isSuperAdmin,
  isAuthenticated,
  userEmail,
  role,
  adminStatus,
  errorCount,
  warningCount,
  totalClasses,
  totalTeachers,
  totalEntries,
  onOpenClassMgmt,
  onOpenTeacherMgmt,
  onOpenSubjectMgmt,
  onOpenSettings,
  onOpenSmartImport,
  onOpenAutoGenerate,
  onOpenExport,
  onOpenHelpAndInstall,
  onOpenLogin,
  onLogout,
  themeMood,
  onChangeThemeMood,
}) => {
  const { setViewMode } = useViewMode();
  const { language, setLanguage, t } = useLanguage();
  const [copiedLink, setCopiedLink] = useState(false);

  const totalIssues = errorCount + warningCount;

  const handleCopyShareLink = () => {
    const fallbackUrl = 'https://ais-pre-24ugampdbbfry7osz7xs3e-734890175875.asia-southeast1.run.app';
    const urlToCopy =
      typeof window !== 'undefined' && window.location.origin.includes('.run.app')
        ? window.location.origin
        : fallbackUrl;
    navigator.clipboard.writeText(urlToCopy);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2400);
  };

  const roleLabel =
    role === 'super_admin'
      ? 'Super Admin'
      : role === 'admin' && adminStatus === 'active'
      ? 'Active Admin'
      : role === 'admin' && adminStatus === 'paused'
      ? 'Paused Admin'
      : role === 'admin' && adminStatus === 'blocked'
      ? 'Blocked'
      : 'Viewer (Read-Only)';

  const isMenuRouteActive =
    isOpenMenu ||
    activeTab === 'live' ||
    activeTab === 'annual-plan' ||
    activeTab === 'academic-calendar' ||
    activeTab === 'conflicts' ||
    activeTab === 'control-panel' ||
    (canEdit && activeTab === 'master');

  const isHomeActive = !isOpenMenu && activeTab === 'home';
  const isClassesActive = !isOpenMenu && activeTab === 'classes';
  const isTeachersActive = !isOpenMenu && activeTab === 'teachers';
  const isFourthTabActive = !isOpenMenu && (canEdit ? activeTab === 'proxy' : activeTab === 'master');

  return (
    <>
      {/* Fixed Bottom Thumb Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="no-print fixed bottom-0 left-0 right-0 md:left-1/2 md:-translate-x-1/2 md:w-full md:max-w-[430px] z-40 bg-white/88 dark:bg-[#08101b]/90 backdrop-blur-xl border-t border-stone-200/85 dark:border-emerald-500/20 md:rounded-b-[2rem] pb-[env(safe-area-inset-bottom)]"
      >
        <LayoutGroup id="mobile-bottom-dock">
          <div className="grid grid-cols-5 h-16 items-center">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => {
                setActiveTab('home');
                setIsOpenMenu(false);
              }}
              aria-current={isHomeActive ? 'page' : undefined}
              className={`relative min-h-[44px] h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                isHomeActive
                  ? 'text-[#145343] dark:text-emerald-400 font-bold'
                  : 'text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              {isHomeActive && (
                <>
                  <motion.span
                    layoutId="mobile-dock-active-bar"
                    transition={DOCK_SPRING}
                    aria-hidden="true"
                    className="absolute top-0 w-8 h-[2.5px] rounded-b-full bg-[#145343] dark:bg-emerald-400"
                  />
                  <motion.span
                    layoutId="mobile-dock-active-glow"
                    transition={DOCK_SPRING}
                    aria-hidden="true"
                    className="absolute inset-x-2 inset-y-1.5 rounded-xl bg-[#145343]/8 dark:bg-emerald-400/10 pointer-events-none"
                  />
                </>
              )}
              <motion.span
                animate={{ y: isHomeActive ? -1 : 0, scale: isHomeActive ? 1.08 : 1 }}
                transition={DOCK_SPRING}
                className="relative z-10 flex items-center justify-center"
              >
                <LayoutGrid className="w-[19px] h-[19px]" />
              </motion.span>
              <span className="relative z-10 text-[10px] leading-none tracking-tight truncate max-w-full px-0.5" title={t('Home Dashboard', 'হোম ড্যাশবোর্ড')}>
                {t('Home', 'হোম')}
              </span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => {
                setActiveTab('classes');
                setIsOpenMenu(false);
              }}
              aria-current={isClassesActive ? 'page' : undefined}
              className={`relative min-h-[44px] h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                isClassesActive
                  ? 'text-[#145343] dark:text-emerald-400 font-bold'
                  : 'text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              {isClassesActive && (
                <>
                  <motion.span
                    layoutId="mobile-dock-active-bar"
                    transition={DOCK_SPRING}
                    aria-hidden="true"
                    className="absolute top-0 w-8 h-[2.5px] rounded-b-full bg-[#145343] dark:bg-emerald-400"
                  />
                  <motion.span
                    layoutId="mobile-dock-active-glow"
                    transition={DOCK_SPRING}
                    aria-hidden="true"
                    className="absolute inset-x-2 inset-y-1.5 rounded-xl bg-[#145343]/8 dark:bg-emerald-400/10 pointer-events-none"
                  />
                </>
              )}
              <motion.span
                animate={{ y: isClassesActive ? -1 : 0, scale: isClassesActive ? 1.08 : 1 }}
                transition={DOCK_SPRING}
                className="relative z-10 flex items-center justify-center"
              >
                <Calendar className="w-[19px] h-[19px]" />
              </motion.span>
              <span className="relative z-10 text-[10px] leading-none tracking-tight">{t('Classes', 'ক্লাস')}</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => {
                setActiveTab('teachers');
                setIsOpenMenu(false);
              }}
              aria-current={isTeachersActive ? 'page' : undefined}
              className={`relative min-h-[44px] h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                isTeachersActive
                  ? 'text-[#145343] dark:text-emerald-400 font-bold'
                  : 'text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              {isTeachersActive && (
                <>
                  <motion.span
                    layoutId="mobile-dock-active-bar"
                    transition={DOCK_SPRING}
                    aria-hidden="true"
                    className="absolute top-0 w-8 h-[2.5px] rounded-b-full bg-[#145343] dark:bg-emerald-400"
                  />
                  <motion.span
                    layoutId="mobile-dock-active-glow"
                    transition={DOCK_SPRING}
                    aria-hidden="true"
                    className="absolute inset-x-2 inset-y-1.5 rounded-xl bg-[#145343]/8 dark:bg-emerald-400/10 pointer-events-none"
                  />
                </>
              )}
              <motion.span
                animate={{ y: isTeachersActive ? -1 : 0, scale: isTeachersActive ? 1.08 : 1 }}
                transition={DOCK_SPRING}
                className="relative z-10 flex items-center justify-center"
              >
                <Users className="w-[19px] h-[19px]" />
              </motion.span>
              <span className="relative z-10 text-[10px] leading-none tracking-tight">{t('Teachers', 'শিক্ষক')}</span>
            </motion.button>

            {canEdit ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => {
                  setActiveTab('proxy');
                  setIsOpenMenu(false);
                }}
                aria-current={isFourthTabActive ? 'page' : undefined}
                className={`relative min-h-[44px] h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  isFourthTabActive
                    ? 'text-rose-600 dark:text-rose-400 font-bold'
                    : 'text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                {isFourthTabActive && (
                  <>
                    <motion.span
                      layoutId="mobile-dock-active-bar"
                      transition={DOCK_SPRING}
                      aria-hidden="true"
                      className="absolute top-0 w-8 h-[2.5px] rounded-b-full bg-rose-600 dark:bg-rose-400"
                    />
                    <motion.span
                      layoutId="mobile-dock-active-glow"
                      transition={DOCK_SPRING}
                      aria-hidden="true"
                      className="absolute inset-x-2 inset-y-1.5 rounded-xl bg-rose-500/10 pointer-events-none"
                    />
                  </>
                )}
                <motion.span
                  animate={{ y: isFourthTabActive ? -1 : 0, scale: isFourthTabActive ? 1.08 : 1 }}
                  transition={DOCK_SPRING}
                  className="relative z-10 flex items-center justify-center"
                >
                  <UserMinus className="w-[19px] h-[19px]" />
                </motion.span>
                <span className="relative z-10 text-[10px] leading-none tracking-tight">{t('Proxy', 'প্রক্সি')}</span>
              </motion.button>
            ) : (
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => {
                  setActiveTab('master');
                  setIsOpenMenu(false);
                }}
                aria-current={isFourthTabActive ? 'page' : undefined}
                className={`relative min-h-[44px] h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  isFourthTabActive
                    ? 'text-[#145343] dark:text-emerald-400 font-bold'
                    : 'text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                {isFourthTabActive && (
                  <>
                    <motion.span
                      layoutId="mobile-dock-active-bar"
                      transition={DOCK_SPRING}
                      aria-hidden="true"
                      className="absolute top-0 w-8 h-[2.5px] rounded-b-full bg-[#145343] dark:bg-emerald-400"
                    />
                    <motion.span
                      layoutId="mobile-dock-active-glow"
                      transition={DOCK_SPRING}
                      aria-hidden="true"
                      className="absolute inset-x-2 inset-y-1.5 rounded-xl bg-[#145343]/8 dark:bg-emerald-400/10 pointer-events-none"
                    />
                  </>
                )}
                <motion.span
                  animate={{ y: isFourthTabActive ? -1 : 0, scale: isFourthTabActive ? 1.08 : 1 }}
                  transition={DOCK_SPRING}
                  className="relative z-10 flex items-center justify-center"
                >
                  <Grid3X3 className="w-[19px] h-[19px]" />
                </motion.span>
                <span className="relative z-10 text-[10px] leading-none tracking-tight">{t('Matrix', 'ম্যাট্রিক্স')}</span>
              </motion.button>
            )}

            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => setIsOpenMenu(!isOpenMenu)}
              aria-expanded={isOpenMenu}
              className={`relative min-h-[44px] h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                isMenuRouteActive
                  ? 'text-[#145343] dark:text-emerald-400 font-bold'
                  : 'text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              {isMenuRouteActive && (
                <>
                  <motion.span
                    layoutId="mobile-dock-active-bar"
                    transition={DOCK_SPRING}
                    aria-hidden="true"
                    className="absolute top-0 w-8 h-[2.5px] rounded-b-full bg-[#145343] dark:bg-emerald-400"
                  />
                  <motion.span
                    layoutId="mobile-dock-active-glow"
                    transition={DOCK_SPRING}
                    aria-hidden="true"
                    className="absolute inset-x-2 inset-y-1.5 rounded-xl bg-[#145343]/8 dark:bg-emerald-400/10 pointer-events-none"
                  />
                </>
              )}
              <motion.span
                animate={{
                  y: isMenuRouteActive ? -1 : 0,
                  scale: isMenuRouteActive ? 1.08 : 1,
                  rotate: isOpenMenu ? 90 : 0,
                }}
                transition={DOCK_SPRING}
                className="relative z-10 flex items-center justify-center"
              >
                {isOpenMenu ? <X className="w-[19px] h-[19px]" /> : <Menu className="w-[19px] h-[19px]" />}
              </motion.span>
              <span className="relative z-10 text-[10px] leading-none tracking-tight">{t('Menu', 'মেনু')}</span>
              {canEdit && totalIssues > 0 && (
                <span className="relative z-10 absolute top-1.5 right-3 text-[9px] font-mono font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                  {totalIssues}
                </span>
              )}
            </motion.button>
          </div>
        </LayoutGroup>
      </nav>

      {/* Mobile Action Sheet / Drawer */}
      <AnimatePresence>
        {isOpenMenu && (
          <motion.div
            key="mobile-action-sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs"
            onClick={() => setIsOpenMenu(false)}
          >
            <motion.div
              key="mobile-action-sheet-panel"
              initial={{ y: '100%', opacity: 0.85 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0.85 }}
              transition={SHEET_SPRING}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-[430px] max-h-[85vh] bg-white/95 dark:bg-[#0c1420]/96 backdrop-blur-xl rounded-t-3xl border-t border-stone-200 dark:border-emerald-500/20 shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Drag handle + Sheet Header */}
              <div className="pt-2.5 pb-3 px-5 border-b border-stone-200 dark:border-slate-800 shrink-0">
                <div className="w-10 h-1.5 bg-stone-300 dark:bg-slate-700 rounded-full mx-auto mb-3" />
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-stone-900 dark:text-white">
                      {t('Quick Menu & Settings', 'কুইক মেনু ও সেটিংস')}
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                      {!canEdit && <Lock className="w-3 h-3" />}
                      <span>{roleLabel}</span>
                      {userEmail && (
                        <>
                          <span>·</span>
                          <span className="truncate max-w-[180px]">{userEmail}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={() => setIsOpenMenu(false)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-slate-800 cursor-pointer"
                    aria-label="Close menu"
                  >
                    <X className="w-5 h-5" />
                  </motion.button>
                </div>
              </div>

              {/* Scrollable Body */}
              <div className="p-4 space-y-4 overflow-y-auto mobile-scroll-smooth">
                {/* View Switcher Action Banner */}
                <div className="p-3 rounded-2xl bg-[#f7f5f0] dark:bg-slate-900 border border-stone-200 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-stone-900 dark:text-white">
                      {t('Display View Mode', 'ডিসপ্লে ভিউ মোড')}
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-slate-400">
                      {t('Mobile view is currently active', 'বর্তমানে মোবাইল ভিউ চালু আছে')}
                    </div>
                  </div>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => {
                      setViewMode('desktop');
                      setIsOpenMenu(false);
                    }}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#145343] hover:bg-[#0f3f33] text-white text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                  >
                    <Monitor className="w-4 h-4" />
                    <span>{t('Desktop View', 'ডেক্সটপ ভিউ')}</span>
                  </motion.button>
                </div>

                {/* Language Switcher */}
                <div className="space-y-1.5">
                  <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                    {t('Language', 'ভাষা (Language)')}
                  </div>
                  <LayoutGroup id="mobile-drawer-language">
                    <div className="grid grid-cols-2 gap-2">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => setLanguage('en')}
                        className={`relative min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center transition-colors cursor-pointer ${
                          language === 'en'
                            ? 'border-[#145343] text-[#145343] dark:text-emerald-300 shadow-2xs'
                            : 'bg-white dark:bg-slate-900 border-stone-200 dark:border-slate-800 text-stone-700 dark:text-slate-300'
                        }`}
                      >
                        {language === 'en' && (
                          <motion.span
                            layoutId="mobile-drawer-lang-thumb"
                            transition={DOCK_SPRING}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-xl bg-[#eef5f2] dark:bg-emerald-950/60"
                          />
                        )}
                        <span className="relative z-10">English</span>
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => setLanguage('bn')}
                        className={`relative min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center transition-colors cursor-pointer ${
                          language === 'bn'
                            ? 'border-[#145343] text-[#145343] dark:text-emerald-300 shadow-2xs'
                            : 'bg-white dark:bg-slate-900 border-stone-200 dark:border-slate-800 text-stone-700 dark:text-slate-300'
                        }`}
                      >
                        {language === 'bn' && (
                          <motion.span
                            layoutId="mobile-drawer-lang-thumb"
                            transition={DOCK_SPRING}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-xl bg-[#eef5f2] dark:bg-emerald-950/60"
                          />
                        )}
                        <span className="relative z-10">বাংলা</span>
                      </motion.button>
                    </div>
                  </LayoutGroup>
                </div>

                {/* 3-Mood Theme Selector */}
                <div className="space-y-1.5">
                  <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                    {t('Theme Mood', 'থিম মুড (Theme Mood)')}
                  </div>
                  <LayoutGroup id="mobile-drawer-theme-mood">
                    <div className="grid grid-cols-3 gap-2">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => onChangeThemeMood('night')}
                        className={`relative min-h-[48px] px-2 py-2 rounded-xl border text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                          themeMood === 'night'
                            ? 'border-emerald-400 text-amber-300 shadow-sm'
                            : 'bg-white dark:bg-slate-900 border-stone-200 dark:border-slate-800 text-stone-700 dark:text-slate-300'
                        }`}
                      >
                        {themeMood === 'night' && (
                          <motion.span
                            layoutId="mobile-drawer-theme-thumb"
                            transition={DOCK_SPRING}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-xl bg-[#09121e]"
                          />
                        )}
                        <span className="relative z-10 flex flex-col items-center gap-1">
                          <Moon className="w-4 h-4" />
                          <span>Night Mood</span>
                        </span>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => onChangeThemeMood('icon')}
                        className={`relative min-h-[48px] px-2 py-2 rounded-xl border text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                          themeMood === 'icon'
                            ? 'border-[#145343] text-[#145343] dark:text-emerald-300 shadow-sm'
                            : 'bg-white dark:bg-slate-900 border-stone-200 dark:border-slate-800 text-stone-700 dark:text-slate-300'
                        }`}
                      >
                        {themeMood === 'icon' && (
                          <motion.span
                            layoutId="mobile-drawer-theme-thumb"
                            transition={DOCK_SPRING}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-xl bg-[#eef5f2] dark:bg-emerald-950/60"
                          />
                        )}
                        <span className="relative z-10 flex flex-col items-center gap-1">
                          <img
                            src={SCHOOL_LOGO_URL}
                            alt=""
                            className="w-4 h-4 rounded-xs object-contain"
                          />
                          <span>Icon Logo</span>
                        </span>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => onChangeThemeMood('classic')}
                        className={`relative min-h-[48px] px-2 py-2 rounded-xl border text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                          themeMood === 'classic'
                            ? 'border-slate-500 text-slate-900 shadow-sm'
                            : 'bg-white dark:bg-slate-900 border-stone-200 dark:border-slate-800 text-stone-700 dark:text-slate-300'
                        }`}
                      >
                        {themeMood === 'classic' && (
                          <motion.span
                            layoutId="mobile-drawer-theme-thumb"
                            transition={DOCK_SPRING}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-xl bg-slate-100"
                          />
                        )}
                        <span className="relative z-10 flex flex-col items-center gap-1">
                          <Sun className="w-4 h-4 text-amber-500" />
                          <span>Classic</span>
                        </span>
                      </motion.button>
                    </div>
                  </LayoutGroup>
                </div>

                {/* Navigation Destinations */}
                <div className="space-y-1.5">
                  <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                    {t('Other Pages', 'অন্যান্য পেজ')}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        setActiveTab('live');
                        setIsOpenMenu(false);
                      }}
                      className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 text-left transition-colors cursor-pointer ${
                        activeTab === 'live'
                          ? 'bg-[#eef5f2] dark:bg-emerald-950/60 border-[#145343] text-[#145343] dark:text-emerald-300'
                          : 'bg-white dark:bg-slate-900 border-stone-200 dark:border-slate-800 text-stone-700 dark:text-slate-200'
                      }`}
                    >
                      <Radio className="w-4 h-4 text-[#145343] dark:text-emerald-400 shrink-0" />
                      <span className="truncate">{t('Live Monitor', 'লাইভ মনিটর')}</span>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        setActiveTab('master');
                        setIsOpenMenu(false);
                      }}
                      className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 text-left transition-colors cursor-pointer ${
                        activeTab === 'master'
                          ? 'bg-[#eef5f2] dark:bg-emerald-950/60 border-[#145343] text-[#145343] dark:text-emerald-300'
                          : 'bg-white dark:bg-slate-900 border-stone-200 dark:border-slate-800 text-stone-700 dark:text-slate-200'
                      }`}
                    >
                      <Grid3X3 className="w-4 h-4 shrink-0" />
                      <span className="truncate">{t('Master Matrix', 'মাস্টার ম্যাট্রিক্স')}</span>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        setActiveTab('annual-plan');
                        setIsOpenMenu(false);
                      }}
                      className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 text-left transition-colors cursor-pointer ${
                        activeTab === 'annual-plan'
                          ? 'bg-[#eef5f2] dark:bg-emerald-950/60 border-[#145343] text-[#145343] dark:text-emerald-300'
                          : 'bg-white dark:bg-slate-900 border-stone-200 dark:border-slate-800 text-stone-700 dark:text-slate-200'
                      }`}
                    >
                      <ClipboardList className="w-4 h-4 shrink-0" />
                      <span className="truncate">Annual Lesson Plan</span>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        setActiveTab('academic-calendar');
                        setIsOpenMenu(false);
                      }}
                      className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 text-left transition-colors cursor-pointer ${
                        activeTab === 'academic-calendar'
                          ? 'bg-[#eef5f2] dark:bg-emerald-950/60 border-[#145343] text-[#145343] dark:text-emerald-300'
                          : 'bg-white dark:bg-slate-900 border-stone-200 dark:border-slate-800 text-stone-700 dark:text-slate-200'
                      }`}
                    >
                      <CalendarDays className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                      <span className="truncate">Academic Calendar</span>
                    </motion.button>

                    {canEdit && (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          setActiveTab('conflicts');
                          setIsOpenMenu(false);
                        }}
                        className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                          activeTab === 'conflicts'
                            ? 'bg-[#eef5f2] dark:bg-emerald-950/60 border-[#145343] text-[#145343] dark:text-emerald-300'
                            : 'bg-white dark:bg-slate-900 border-stone-200 dark:border-slate-800 text-stone-700 dark:text-slate-200'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          {totalIssues > 0 ? (
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          ) : (
                            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                          )}
                          <span className="truncate">{t('Audit Report', 'অডিট রিপোর্ট')}</span>
                        </span>
                        {totalIssues > 0 && (
                          <span className="font-mono text-[11px] font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                            {totalIssues}
                          </span>
                        )}
                      </motion.button>
                    )}

                    {isSuperAdmin && (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                          setActiveTab('control-panel');
                          setIsOpenMenu(false);
                        }}
                        className="col-span-2 min-h-[44px] px-3 py-2.5 rounded-xl bg-[#145343] text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                      >
                        <Shield className="w-4 h-4 shrink-0" />
                        <span>Super Admin Control Panel</span>
                      </motion.button>
                    )}
                  </div>
                </div>

                {/* Admin Academic Setup */}
                {canEdit && (
                  <div className="space-y-1.5">
                    <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                      {t('Academic Management', 'একাডেমিক ম্যানেজমেন্ট')}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          setIsOpenMenu(false);
                          onOpenClassMgmt();
                        }}
                        className="min-h-[44px] px-3 py-2.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-stone-800 dark:text-slate-200 flex items-center gap-2 text-left cursor-pointer"
                      >
                        <BookOpen className="w-4 h-4 text-[#145343] dark:text-emerald-400 shrink-0" />
                        <span className="truncate">{t('Classes (Play–10)', 'শ্রেণি (Play–10)')}</span>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          setIsOpenMenu(false);
                          onOpenTeacherMgmt();
                        }}
                        className="min-h-[44px] px-3 py-2.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-stone-800 dark:text-slate-200 flex items-center gap-2 text-left cursor-pointer"
                      >
                        <UserCheck className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                        <span className="truncate">{t('Teachers List', 'শিক্ষকমণ্ডলী')}</span>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          setIsOpenMenu(false);
                          onOpenSubjectMgmt();
                        }}
                        className="min-h-[44px] px-3 py-2.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-stone-800 dark:text-slate-200 flex items-center gap-2 text-left cursor-pointer"
                      >
                        <Layers className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                        <span className="truncate">{t('Subjects & Quotas', 'বিষয় ও কোটা')}</span>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          setIsOpenMenu(false);
                          onOpenAutoGenerate();
                        }}
                        className="min-h-[44px] px-3 py-2.5 rounded-xl border border-[#bfd5cc] dark:border-emerald-800 bg-[#eef5f2] dark:bg-emerald-950/60 text-xs font-bold text-[#145343] dark:text-emerald-300 flex items-center gap-2 text-left cursor-pointer"
                      >
                        <Wand2 className="w-4 h-4 shrink-0" />
                        <span className="truncate">{t('Auto-Fill Routine', 'অটো-ফিল রুটিন')}</span>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          setIsOpenMenu(false);
                          onOpenSettings();
                        }}
                        className="min-h-[44px] px-3 py-2.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-stone-800 dark:text-slate-200 flex items-center gap-2 text-left cursor-pointer"
                      >
                        <SettingsIcon className="w-4 h-4 text-stone-500 shrink-0" />
                        <span className="truncate">{t('Bell & Backup', 'বেল ও ব্যাকআপ')}</span>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          setIsOpenMenu(false);
                          onOpenSmartImport();
                        }}
                        className="min-h-[44px] px-3 py-2.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-stone-800 dark:text-slate-200 flex items-center gap-2 text-left cursor-pointer"
                      >
                        <UploadCloud className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                        <span className="truncate">{t('Smart Import', 'ফাইল ইম্পোর্ট')}</span>
                      </motion.button>
                    </div>
                  </div>
                )}

                {/* Export, Share & App Install */}
                <div className="space-y-1.5">
                  <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                    {t('Export & Share', 'এক্সপোর্ট ও শেয়ার')}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        setIsOpenMenu(false);
                        onOpenExport();
                      }}
                      className="min-h-[44px] px-3 py-2.5 rounded-xl bg-[#145343] text-white text-xs font-bold flex items-center gap-2 text-left cursor-pointer"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span className="truncate">PDF / Word / Excel</span>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        setIsOpenMenu(false);
                        window.print();
                      }}
                      className="min-h-[44px] px-3 py-2.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-stone-800 dark:text-slate-200 flex items-center gap-2 text-left cursor-pointer"
                    >
                      <Printer className="w-4 h-4 text-stone-500 shrink-0" />
                      <span className="truncate">{t('Print View', 'প্রিন্ট করুন')}</span>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={handleCopyShareLink}
                      className="min-h-[44px] px-3 py-2.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-stone-800 dark:text-slate-200 flex items-center gap-2 text-left cursor-pointer"
                    >
                      {copiedLink ? (
                        <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Globe className="w-4 h-4 text-[#145343] dark:text-emerald-400 shrink-0" />
                      )}
                      <span className="truncate">
                        {copiedLink
                          ? t('Link Copied!', 'লিংক কপি হয়েছে!')
                          : t('Share Link', 'শেয়ার লিংক')}
                      </span>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        setIsOpenMenu(false);
                        onOpenHelpAndInstall();
                      }}
                      className="min-h-[44px] px-3 py-2.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-stone-800 dark:text-slate-200 flex items-center gap-2 text-left cursor-pointer"
                    >
                      <Smartphone className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      <span className="truncate">{t('Install App (PWA)', 'অ্যাপ ইনস্টল (PWA)')}</span>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        setIsOpenMenu(false);
                        onOpenHelpAndInstall();
                      }}
                      className="min-h-[44px] px-3 py-2.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-stone-800 dark:text-slate-200 flex items-center gap-2 text-left cursor-pointer"
                    >
                      <HelpCircle className="w-4 h-4 text-stone-500 shrink-0" />
                      <span className="truncate">{t('Help & Guide', 'সহায়িকা ও গাইড')}</span>
                    </motion.button>

                    {isAuthenticated ? (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          setIsOpenMenu(false);
                          onLogout();
                        }}
                        className="min-h-[44px] px-3 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-2 text-left cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 shrink-0" />
                        <span className="truncate">{t('Logout', 'লগআউট')}</span>
                      </motion.button>
                    ) : (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          setIsOpenMenu(false);
                          onOpenLogin();
                        }}
                        className="min-h-[44px] px-3 py-2.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-stone-100 dark:bg-slate-800 text-xs font-bold text-stone-800 dark:text-slate-100 flex items-center gap-2 text-left cursor-pointer"
                      >
                        <LogIn className="w-4 h-4 shrink-0" />
                        <span className="truncate">{t('Admin Login', 'অ্যাডমিন লগইন')}</span>
                      </motion.button>
                    )}
                  </div>
                </div>

                {/* Compact Tabular Summary */}
                <div className="pt-2 border-t border-stone-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-stone-500 dark:text-slate-400">
                  <span>{t('Classes', 'শ্রেণি')}: <strong className="font-mono text-stone-800 dark:text-slate-200 tabular-nums">{totalClasses}</strong></span>
                  <span>{t('Teachers', 'শিক্ষক')}: <strong className="font-mono text-stone-800 dark:text-slate-200 tabular-nums">{totalTeachers}</strong></span>
                  <span>{t('Total Periods', 'মোট পিরিয়ড')}: <strong className="font-mono text-stone-800 dark:text-slate-200 tabular-nums">{totalEntries}</strong></span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
