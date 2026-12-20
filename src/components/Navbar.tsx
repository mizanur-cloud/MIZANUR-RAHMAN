import React, { useState } from 'react';
import { LayoutGroup, motion } from 'motion/react';
import {
  Calendar,
  Users,
  Grid3X3,
  ShieldCheck,
  AlertTriangle,
  Wand2,
  Download,
  UserMinus,
  Edit,
  Undo2,
  Redo2,
  Sun,
  Moon,
  Shield,
  LogIn,
  LogOut,
  Lock,
  Radio,
  Monitor,
  Smartphone,
  BookOpen,
  CalendarDays,
  LayoutGrid,
  Languages,
} from 'lucide-react';
import { AdminStatus, ThemeMood, UserRole } from '../types';
import { SchoolCrestLogo } from './SchoolCrestLogo';
import { useViewMode } from '../context/ViewModeContext';
import { useLanguage } from '../context/LanguageContext';
import { SCHOOL_LOGO_URL } from '../services/logoAsset';

export type WorkspaceTab =
  | 'home'
  | 'live'
  | 'classes'
  | 'teachers'
  | 'master'
  | 'annual-plan'
  | 'academic-calendar'
  | 'proxy'
  | 'conflicts'
  | 'control-panel';

interface NavbarProps {
  activeTab: WorkspaceTab;
  setActiveTab: (tab: WorkspaceTab) => void;
  errorCount: number;
  warningCount: number;
  schoolName: string;
  academicYear: string;
  themeMood: ThemeMood;
  onChangeThemeMood: (mood: ThemeMood) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onOpenAutoGenerate: () => void;
  onOpenExport: () => void;
  onOpenSettings: () => void;
  role: UserRole;
  adminStatus: AdminStatus | null;
  canEdit: boolean;
  isSuperAdmin: boolean;
  isAuthenticated: boolean;
  userEmail: string | null;
  onOpenLogin: () => void;
  onLogout: () => void;
}

const INDICATOR_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 34,
  mass: 0.78,
};

const SEGMENT_SPRING = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 36,
  mass: 0.7,
};

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  errorCount,
  warningCount,
  schoolName,
  academicYear,
  themeMood,
  onChangeThemeMood,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onOpenAutoGenerate,
  onOpenExport,
  onOpenSettings,
  role,
  adminStatus,
  canEdit,
  isSuperAdmin,
  isAuthenticated,
  userEmail,
  onOpenLogin,
  onLogout,
}) => {
  const { isMobileView, isDesktopView, setViewMode } = useViewMode();
  const { language, setLanguage, isBn, t } = useLanguage();
  const [hoveredDesktopTab, setHoveredDesktopTab] = useState<WorkspaceTab | null>(null);
  const totalIssues = errorCount + warningCount;

  const roleStatus = (() => {
    if (role === 'super_admin') {
      return {
        label: 'Super Admin',
        cls: 'text-[#145343] dark:text-emerald-400',
      };
    }
    if (role === 'admin' && adminStatus === 'active') {
      return {
        label: 'Active Admin',
        cls: 'text-emerald-700 dark:text-emerald-400',
      };
    }
    if (role === 'admin' && adminStatus === 'paused') {
      return {
        label: 'Paused Admin',
        cls: 'text-amber-700 dark:text-amber-400',
      };
    }
    if (role === 'admin' && adminStatus === 'blocked') {
      return {
        label: 'Blocked',
        cls: 'text-rose-700 dark:text-rose-400',
      };
    }
    return {
      label: 'Viewer (Read-Only)',
      cls: 'text-stone-500 dark:text-slate-400',
    };
  })();

  const desktopTabItems: {
    id: WorkspaceTab;
    label: string;
    isVisible: boolean;
    accent?: 'rose' | 'audit' | 'default';
    renderIcon: (isActive: boolean) => React.ReactNode;
    renderSuffix?: () => React.ReactNode;
  }[] = [
    {
      id: 'home',
      label: t('Home', 'হোম'),
      isVisible: true,
      renderIcon: isActive => (
        <LayoutGrid
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
            isActive ? 'scale-110' : 'group-hover/tab:scale-105'
          }`}
        />
      ),
    },
    {
      id: 'live',
      label: t('Live Monitor', 'লাইভ মনিটর'),
      isVisible: true,
      renderIcon: isActive => (
        <>
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          <Radio
            className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
              isActive ? 'scale-110' : 'group-hover/tab:scale-105'
            }`}
          />
        </>
      ),
    },
    {
      id: 'classes',
      label: t('Class Routines', 'শ্রেণি রুটিন'),
      isVisible: true,
      renderIcon: isActive => (
        <Calendar
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
            isActive ? 'scale-110' : 'group-hover/tab:scale-105'
          }`}
        />
      ),
    },
    {
      id: 'teachers',
      label: t('Teacher Routines', 'শিক্ষক রুটিন'),
      isVisible: true,
      renderIcon: isActive => (
        <Users
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
            isActive ? 'scale-110' : 'group-hover/tab:scale-105'
          }`}
        />
      ),
    },
    {
      id: 'master',
      label: t('Master Matrix', 'মাস্টার ম্যাট্রিক্স'),
      isVisible: true,
      renderIcon: isActive => (
        <Grid3X3
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
            isActive ? 'scale-110' : 'group-hover/tab:scale-105'
          }`}
        />
      ),
    },
    {
      id: 'annual-plan',
      label: t('Annual Lesson Plan', 'বার্ষিক লেসন প্ল্যান'),
      isVisible: true,
      renderIcon: isActive => (
        <BookOpen
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
            isActive ? 'scale-110' : 'group-hover/tab:scale-105'
          }`}
        />
      ),
    },
    {
      id: 'academic-calendar',
      label: t('Academic Calendar', 'একাডেমিক ক্যালেন্ডার'),
      isVisible: true,
      renderIcon: isActive => (
        <CalendarDays
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
            isActive ? 'scale-110' : 'group-hover/tab:scale-105'
          }`}
        />
      ),
    },
    {
      id: 'proxy',
      label: t('Proxy', 'প্রক্সি (বদলি)'),
      isVisible: canEdit,
      accent: 'rose',
      renderIcon: isActive => (
        <UserMinus
          className={`w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0 transition-transform duration-200 ${
            isActive ? 'scale-110' : 'group-hover/tab:scale-105'
          }`}
        />
      ),
    },
    {
      id: 'conflicts',
      label: t('Audit', 'অডিট'),
      isVisible: canEdit,
      accent: 'audit',
      renderIcon: isActive =>
        totalIssues > 0 ? (
          <AlertTriangle
            className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
              isActive ? 'scale-110' : 'group-hover/tab:scale-105'
            } ${errorCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'}`}
          />
        ) : (
          <ShieldCheck
            className={`w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0 transition-transform duration-200 ${
              isActive ? 'scale-110' : 'group-hover/tab:scale-105'
            }`}
          />
        ),
      renderSuffix: () =>
        totalIssues > 0 ? (
          <span
            className={`font-mono text-[11px] font-bold tabular-nums ${
              errorCount > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-amber-700 dark:text-amber-300'
            }`}
          >
            ({totalIssues})
          </span>
        ) : null,
    },
    {
      id: 'control-panel',
      label: 'Control Panel',
      isVisible: isSuperAdmin,
      renderIcon: isActive => (
        <Shield
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
            isActive ? 'scale-110' : 'group-hover/tab:scale-105'
          }`}
        />
      ),
    },
  ];

  const visibleDesktopTabs = desktopTabItems.filter(t => t.isVisible);

  return (
    <header className="no-print sticky top-0 z-40 bg-white/84 dark:bg-[#08101b]/86 backdrop-blur-xl border-b border-stone-200/85 dark:border-emerald-500/15 transition-colors">
      <div className={isMobileView ? 'px-3.5' : 'max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8'}>
        <div className={`flex items-center justify-between gap-2 ${isMobileView ? 'h-14' : 'h-16 gap-3'}`}>
          {/* Zone 1: Custom Engraved Crest Emblem & Institution Title */}
          <motion.button
            type="button"
            whileHover={canEdit ? { x: 1 } : undefined}
            whileTap={canEdit ? { scale: 0.985 } : undefined}
            onClick={() => {
              if (canEdit) onOpenSettings();
            }}
            title={canEdit ? 'Click to edit school name and institutional details' : schoolName}
            className={`flex items-center gap-2.5 text-left group min-w-0 flex-1 ${
              canEdit ? 'cursor-pointer' : 'cursor-default'
            }`}
          >
            <SchoolCrestLogo
              className={`${isMobileView ? 'w-8 h-8' : 'w-10 h-10'} shrink-0 transition-transform duration-200 group-hover:scale-[1.04] group-hover:-rotate-2`}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className={`font-bold text-stone-900 dark:text-white tracking-tight leading-none group-hover:text-[#145343] dark:group-hover:text-emerald-400 transition-colors whitespace-nowrap truncate ${
                    isMobileView ? 'text-[12.5px] max-w-full' : 'text-sm sm:text-base max-w-[180px] sm:max-w-[270px]'
                  }`}
                >
                  {schoolName}
                </span>
                {canEdit && !isMobileView && (
                  <Edit className="w-3 h-3 text-stone-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                )}
              </div>
              <div className="text-[10px] sm:text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 truncate">
                {isMobileView
                  ? t(`Session ${academicYear}`, `সেশন ${academicYear}`)
                  : t(
                      `Academic Routine & Timetable · ${academicYear}`,
                      `একাডেমিক রুটিন ও টাইমটেবিল · ${academicYear}`
                    )}
              </div>
            </div>
          </motion.button>

          {/* Zone 2: Clean Editorial Underline Tabs with Smooth Motion Indicator (Desktop View Only) */}
          {isDesktopView && (
            <LayoutGroup id="navbar-desktop-tabs">
              <nav
                aria-label="Primary Workspace Navigation"
                onMouseLeave={() => setHoveredDesktopTab(null)}
                className="hidden md:flex items-center gap-0.5 h-16 text-xs font-medium overflow-x-auto scrollbar-none"
              >
                {visibleDesktopTabs.map(tab => {
                  const isActive = activeTab === tab.id;
                  const isHovered = hoveredDesktopTab === tab.id;

                  const textColorCls = isActive
                    ? tab.accent === 'rose'
                      ? 'text-rose-700 dark:text-rose-300 font-bold'
                      : 'text-[#145343] dark:text-emerald-400 font-bold'
                    : tab.accent === 'audit' && errorCount > 0
                    ? 'text-rose-700 dark:text-rose-300'
                    : tab.accent === 'audit' && warningCount > 0
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white';

                  const underlineColorCls =
                    tab.accent === 'rose'
                      ? 'bg-rose-600 dark:bg-rose-400'
                      : 'bg-[#145343] dark:bg-emerald-400';

                  return (
                    <motion.button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      onMouseEnter={() => setHoveredDesktopTab(tab.id)}
                      onFocus={() => setHoveredDesktopTab(tab.id)}
                      onBlur={() => setHoveredDesktopTab(null)}
                      whileTap={{ scale: 0.965 }}
                      transition={{ duration: 0.12 }}
                      aria-current={isActive ? 'page' : undefined}
                      className={`group/tab relative h-full flex items-center gap-1.5 px-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#145343] dark:focus-visible:ring-emerald-400 ${textColorCls}`}
                    >
                      {isHovered && !isActive && (
                        <motion.span
                          layoutId="navbar-desktop-hover-wash"
                          transition={INDICATOR_SPRING}
                          aria-hidden="true"
                          className="absolute inset-x-0.5 inset-y-2.5 rounded-lg bg-stone-100/85 dark:bg-slate-800/55 pointer-events-none"
                        />
                      )}

                      <span className="relative z-10 flex items-center gap-1.5">
                        {tab.renderIcon(isActive)}
                        <span>{tab.label}</span>
                        {tab.renderSuffix?.()}
                      </span>

                      {isActive && (
                        <motion.span
                          layoutId="navbar-desktop-active-indicator"
                          transition={INDICATOR_SPRING}
                          aria-hidden="true"
                          className={`absolute bottom-0 left-1.5 right-1.5 h-[2.5px] rounded-t-full pointer-events-none ${underlineColorCls}`}
                        />
                      )}
                    </motion.button>
                  );
                })}
              </nav>
            </LayoutGroup>
          )}

          {/* Zone 3: Dual View Switcher + Safety Controls + RBAC Session + Primary Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Dual View Switcher: Desktop View vs Mobile View */}
            <LayoutGroup id="navbar-view-mode">
              <div
                role="group"
                aria-label={t('Display view mode', 'ডিসপ্লে ভিউ মোড')}
                className="flex items-center border border-stone-200 dark:border-slate-700 rounded-lg bg-[#f7f5f0] dark:bg-slate-800/70 p-0.5 shrink-0"
              >
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setViewMode('desktop')}
                  title={t('Desktop View', 'ডেক্সটপ ভিউ (Desktop View)')}
                  className={`relative px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                    isDesktopView
                      ? 'text-[#145343] dark:text-emerald-300'
                      : 'text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  {isDesktopView && (
                    <motion.span
                      layoutId="navbar-view-mode-thumb"
                      transition={SEGMENT_SPRING}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-md bg-white dark:bg-slate-700 shadow-2xs"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1">
                    <Monitor className="w-3.5 h-3.5 shrink-0" />
                    <span className={isMobileView ? 'hidden' : 'hidden xl:inline'}>
                      {t('Desktop', 'ডেক্সটপ')}
                    </span>
                  </span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setViewMode('mobile')}
                  title={t('Mobile View', 'মোবাইল ভিউ (Mobile View)')}
                  className={`relative px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                    isMobileView
                      ? 'text-[#145343] dark:text-emerald-300'
                      : 'text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  {isMobileView && (
                    <motion.span
                      layoutId="navbar-view-mode-thumb"
                      transition={SEGMENT_SPRING}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-md bg-white dark:bg-slate-700 shadow-2xs"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1">
                    <Smartphone className="w-3.5 h-3.5 shrink-0" />
                    <span className={isMobileView ? 'hidden' : 'hidden xl:inline'}>
                      {t('Mobile', 'মোবাইল')}
                    </span>
                  </span>
                </motion.button>
              </div>
            </LayoutGroup>

            {/* Language Switcher: English / Bangla */}
            {!isMobileView ? (
              <LayoutGroup id="navbar-lang-mode">
                <div
                  role="group"
                  aria-label={t('Language', 'ভাষা')}
                  className="flex items-center border border-stone-200 dark:border-slate-700 rounded-lg bg-[#f7f5f0] dark:bg-slate-800/70 p-0.5 shrink-0"
                >
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setLanguage('en')}
                    title="Switch to English"
                    aria-pressed={language === 'en'}
                    className={`relative px-2 py-1 rounded-md text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      language === 'en'
                        ? 'text-[#145343] dark:text-emerald-300'
                        : 'text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
                    }`}
                  >
                    {language === 'en' && (
                      <motion.span
                        layoutId="navbar-lang-thumb"
                        transition={SEGMENT_SPRING}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-md bg-white dark:bg-slate-700 shadow-2xs"
                      />
                    )}
                    <span className="relative z-10">EN</span>
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setLanguage('bn')}
                    title="বাংলায় পরিবর্তন করুন"
                    aria-pressed={language === 'bn'}
                    className={`relative px-2 py-1 rounded-md text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      language === 'bn'
                        ? 'text-[#145343] dark:text-emerald-300'
                        : 'text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
                    }`}
                  >
                    {language === 'bn' && (
                      <motion.span
                        layoutId="navbar-lang-thumb"
                        transition={SEGMENT_SPRING}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-md bg-white dark:bg-slate-700 shadow-2xs"
                      />
                    )}
                    <span className="relative z-10">বাংলা</span>
                  </motion.button>
                </div>
              </LayoutGroup>
            ) : (
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => setLanguage(isBn ? 'en' : 'bn')}
                title={isBn ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
                className="px-2 py-1.5 rounded-lg border border-stone-200 dark:border-slate-700 bg-[#f7f5f0] dark:bg-slate-800/70 text-[10px] font-bold text-[#145343] dark:text-emerald-300 flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Languages className="w-3 h-3 shrink-0" />
                <span>{isBn ? 'EN' : 'বাং'}</span>
              </motion.button>
            )}

            {canEdit && (
              <div className="hidden sm:flex items-center border border-stone-200 dark:border-slate-700 rounded-lg bg-[#f7f5f0] dark:bg-slate-800/70 p-0.5">
                <motion.button
                  type="button"
                  whileHover={canUndo ? { scale: 1.06 } : undefined}
                  whileTap={canUndo ? { scale: 0.92 } : undefined}
                  onClick={onUndo}
                  disabled={!canUndo}
                  title="Undo last change (Ctrl+Z)"
                  className={`p-1.5 rounded-md transition-colors ${
                    canUndo
                      ? 'text-stone-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 cursor-pointer'
                      : 'text-stone-300 dark:text-slate-600 cursor-not-allowed'
                  }`}
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={canRedo ? { scale: 1.06 } : undefined}
                  whileTap={canRedo ? { scale: 0.92 } : undefined}
                  onClick={onRedo}
                  disabled={!canRedo}
                  title="Redo change (Ctrl+Y)"
                  className={`p-1.5 rounded-md transition-colors ${
                    canRedo
                      ? 'text-stone-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 cursor-pointer'
                      : 'text-stone-300 dark:text-slate-600 cursor-not-allowed'
                  }`}
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </motion.button>
              </div>
            )}

            {/* 3-Mood Theme Switcher: Night Mood, Icon Logo Mood, Classic Mood */}
            <LayoutGroup id="navbar-theme-mood">
              <div
                role="group"
                aria-label="থিম মুড (Night / Icon Logo / Classic)"
                className="flex items-center border border-stone-200 dark:border-slate-700 rounded-lg bg-[#f7f5f0] dark:bg-slate-800/70 p-0.5 shrink-0"
              >
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => onChangeThemeMood('night')}
                  title="Night Mood (প্রিমিয়াম নাইট থিম)"
                  aria-pressed={themeMood === 'night'}
                  className={`relative px-1.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                    themeMood === 'night'
                      ? 'text-amber-300'
                      : 'text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  {themeMood === 'night' && (
                    <motion.span
                      layoutId="navbar-theme-mood-thumb"
                      transition={SEGMENT_SPRING}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-md bg-[#0c1420] shadow-2xs ring-1 ring-emerald-500/40"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1">
                    <Moon className="w-3.5 h-3.5 shrink-0" />
                    <span className={isMobileView ? 'hidden' : 'hidden xl:inline'}>Night</span>
                  </span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => onChangeThemeMood('icon')}
                  title="Icon Logo Mood (আইকন লোগো থিম)"
                  aria-pressed={themeMood === 'icon'}
                  className={`relative px-1.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                    themeMood === 'icon'
                      ? 'text-[#145343]'
                      : 'text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  {themeMood === 'icon' && (
                    <motion.span
                      layoutId="navbar-theme-mood-thumb"
                      transition={SEGMENT_SPRING}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-md bg-white shadow-2xs ring-1 ring-[#145343]/30"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1">
                    <img
                      src={SCHOOL_LOGO_URL}
                      alt=""
                      className="w-3.5 h-3.5 rounded-xs object-contain shrink-0"
                    />
                    <span className={isMobileView ? 'hidden' : 'hidden xl:inline'}>Icon</span>
                  </span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => onChangeThemeMood('classic')}
                  title="Classic Mood (ক্ল্যাসিক ডে-লাইট থিম)"
                  aria-pressed={themeMood === 'classic'}
                  className={`relative px-1.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                    themeMood === 'classic'
                      ? 'text-slate-900'
                      : 'text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  {themeMood === 'classic' && (
                    <motion.span
                      layoutId="navbar-theme-mood-thumb"
                      transition={SEGMENT_SPRING}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-md bg-white shadow-2xs ring-1 ring-slate-300"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1">
                    <Sun className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                    <span className={isMobileView ? 'hidden' : 'hidden xl:inline'}>Classic</span>
                  </span>
                </motion.button>
              </div>
            </LayoutGroup>

            {!isMobileView && canEdit && (
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.95 }}
                onClick={onOpenAutoGenerate}
                className="px-2.5 py-1.5 text-xs font-semibold text-[#145343] dark:text-emerald-300 bg-[#eef5f2] dark:bg-emerald-950/60 hover:bg-[#dfece6] dark:hover:bg-emerald-900/60 border border-[#bfd5cc] dark:border-emerald-800 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Auto-Fill</span>
              </motion.button>
            )}

            {!isMobileView && (
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.95 }}
                onClick={onOpenExport}
                className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#145343] hover:bg-[#0f3f33] dark:bg-emerald-700 dark:hover:bg-emerald-600 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Export</span>
              </motion.button>
            )}

            {/* Unboxed Institutional Role Status */}
            {!isMobileView && (
              <span
                title={userEmail || t('Viewer (Read-Only)', 'ভিউয়ার (Read-Only)')}
                className={`hidden xl:inline-flex items-center gap-1 px-1.5 text-[11px] font-bold ${roleStatus.cls}`}
              >
                {!canEdit && <Lock className="w-3 h-3" />}
                <span>{roleStatus.label}</span>
              </span>
            )}

            {isAuthenticated ? (
              !isMobileView && (
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={onLogout}
                  title={`${t('Logout', 'লগআউট')} (${userEmail || ''})`}
                  className="px-2.5 py-1.5 text-xs font-semibold text-stone-700 dark:text-slate-200 bg-stone-100 dark:bg-slate-800 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-300 border border-stone-200 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t('Logout', 'লগআউট')}</span>
                </motion.button>
              )
            ) : (
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.95 }}
                onClick={onOpenLogin}
                className={`text-xs font-semibold text-stone-800 dark:text-slate-100 bg-stone-100 dark:bg-slate-800 hover:bg-[#eef5f2] hover:text-[#145343] dark:hover:bg-emerald-950/60 dark:hover:text-emerald-300 border border-stone-200 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                  isMobileView ? 'px-2.5 py-1.5 text-[11px]' : 'px-2.5 py-1.5'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{isMobileView ? t('Login', 'লগইন') : t('Admin Login', 'অ্যাডমিন লগইন')}</span>
              </motion.button>
            )}
          </div>
        </div>

        {/* Desktop Secondary Tabs for Narrow Physical Screens (Mobile View uses Fixed Bottom Thumb Dock instead) */}
        {isDesktopView && (
          <LayoutGroup id="navbar-secondary-tabs">
            <div className="flex md:hidden border-t border-stone-200 dark:border-slate-800 py-2 gap-1 overflow-x-auto scrollbar-none">
              {visibleDesktopTabs.map(tab => {
                const isActive = activeTab === tab.id;
                const activeBgCls =
                  tab.id === 'live' || tab.id === 'control-panel'
                    ? 'bg-[#145343] dark:bg-emerald-600'
                    : tab.accent === 'rose'
                    ? 'bg-rose-100 dark:bg-rose-950'
                    : 'bg-[#eef5f2] dark:bg-emerald-950';
                const textCls = isActive
                  ? tab.id === 'live' || tab.id === 'control-panel'
                    ? 'text-white font-semibold'
                    : tab.accent === 'rose'
                    ? 'text-rose-800 dark:text-rose-200 font-semibold'
                    : 'text-[#145343] dark:text-emerald-200 font-semibold'
                  : 'text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white';

                return (
                  <motion.button
                    key={tab.id}
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setActiveTab(tab.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative px-3 py-1.5 text-xs rounded-lg whitespace-nowrap flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${textCls}`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="navbar-secondary-active-bg"
                        transition={SEGMENT_SPRING}
                        aria-hidden="true"
                        className={`absolute inset-0 rounded-lg ${activeBgCls}`}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5">
                      {tab.id === 'live' ||
                      tab.id === 'annual-plan' ||
                      tab.id === 'academic-calendar' ||
                      tab.id === 'control-panel' ||
                      tab.id === 'conflicts'
                        ? tab.renderIcon(isActive)
                        : null}
                      <span>{tab.label}</span>
                      {tab.renderSuffix?.()}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </LayoutGroup>
        )}
      </div>
    </header>
  );
};


