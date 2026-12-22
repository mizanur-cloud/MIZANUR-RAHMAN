import React from 'react';
import { Redo2, Undo2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface UndoRedoControlsProps {
  canUndo: boolean;
  canRedo: boolean;
  undoCount?: number;
  redoCount?: number;
  undoTitle?: string;
  redoTitle?: string;
  isBusy?: boolean;
  onUndo: () => void;
  onRedo: () => void;
  compact?: boolean;
}

export const UndoRedoControls: React.FC<UndoRedoControlsProps> = ({
  canUndo,
  canRedo,
  undoCount = 0,
  redoCount = 0,
  undoTitle,
  redoTitle,
  isBusy = false,
  onUndo,
  onRedo,
  compact = false,
}) => {
  const { t } = useLanguage();

  return (
    <div className="no-print inline-flex items-center gap-1 rounded-xl border border-stone-200 dark:border-slate-700 bg-[#f7f5f0] dark:bg-slate-800/80 p-0.5 shrink-0">
      <button
        type="button"
        disabled={!canUndo || isBusy}
        onClick={onUndo}
        title={
          undoTitle
            ? `${t('Undo', 'পূর্বের অবস্থা (Undo)')}: ${undoTitle}`
            : t('Undo last change (Ctrl+Z)', 'পূর্বের অবস্থায় ফিরে যান (Undo · Ctrl+Z)')
        }
        className={`${
          compact ? 'px-2 py-1.5 text-[11px]' : 'px-2.5 py-1.5 text-xs'
        } rounded-lg font-bold flex items-center gap-1 transition-colors whitespace-nowrap ${
          canUndo && !isBusy
            ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/50 shadow-2xs cursor-pointer'
            : 'text-stone-400 dark:text-slate-500 cursor-not-allowed'
        }`}
      >
        <Undo2 className="w-3.5 h-3.5 shrink-0" />
        <span>{t('Undo', 'আগে (Undo)')}</span>
        {undoCount > 0 && (
          <span className="text-[10px] font-mono tabular-nums opacity-75">({undoCount})</span>
        )}
      </button>

      <button
        type="button"
        disabled={!canRedo || isBusy}
        onClick={onRedo}
        title={
          redoTitle
            ? `${t('Redo', 'পরের অবস্থা (Redo)')}: ${redoTitle}`
            : t('Redo change (Ctrl+Y)', 'পরের অবস্থায় ফিরে যান (Redo · Ctrl+Y)')
        }
        className={`${
          compact ? 'px-2 py-1.5 text-[11px]' : 'px-2.5 py-1.5 text-xs'
        } rounded-lg font-bold flex items-center gap-1 transition-colors whitespace-nowrap ${
          canRedo && !isBusy
            ? 'bg-white dark:bg-slate-900 text-[#145343] dark:text-emerald-300 hover:bg-[#eef5f2] dark:hover:bg-emerald-950/50 shadow-2xs cursor-pointer'
            : 'text-stone-400 dark:text-slate-500 cursor-not-allowed'
        }`}
      >
        <Redo2 className="w-3.5 h-3.5 shrink-0" />
        <span>{t('Redo', 'পরে (Redo)')}</span>
        {redoCount > 0 && (
          <span className="text-[10px] font-mono tabular-nums opacity-75">({redoCount})</span>
        )}
      </button>
    </div>
  );
};
