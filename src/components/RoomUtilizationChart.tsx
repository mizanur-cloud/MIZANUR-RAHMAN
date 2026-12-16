import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Building2, ChevronDown, ChevronUp, FlaskConical, Search, X } from 'lucide-react';
import { DayOfWeek, PeriodTiming, SchoolClass, SchoolSettings, Subject, TimetableEntry } from '../types';
import { BENGALI_DAY_NAMES } from '../services/scheduleTiers';
import { computeRoomUtilization, RoomUtilizationDatum } from '../services/roomUtilization';
import { useViewMode } from '../context/ViewModeContext';

interface RoomUtilizationChartProps {
  classes: SchoolClass[];
  subjects: Subject[];
  entries: TimetableEntry[];
  workingDays: DayOfWeek[];
  periodTimings: PeriodTiming[];
  selectedDay: DayOfWeek;
  settings?: Pick<SchoolSettings, 'religionSchedule'>;
}

type CategoryFilter = 'all' | 'classroom' | 'lab';
type TimeScope = 'weekly' | 'day';
type SortOrder = 'occupancy_desc' | 'occupancy_asc' | 'name_asc';

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: RoomUtilizationDatum }>;
}

const RoomTooltipContent: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }
  const item = payload[0].payload;

  return (
    <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 rounded-xl shadow-lg p-3 max-w-[260px] text-xs space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-stone-900 dark:text-white truncate">{item.roomName}</span>
        <span
          className={`text-[10px] font-semibold shrink-0 ${
            item.category === 'lab'
              ? 'text-amber-700 dark:text-amber-400'
              : 'text-[#145343] dark:text-emerald-400'
          }`}
        >
          {item.categoryLabel}
        </span>
      </div>

      <div className="flex items-baseline justify-between gap-3 pt-1 border-t border-stone-100 dark:border-slate-800">
        <span className="text-stone-500 dark:text-slate-400">Occupancy</span>
        <span className="font-mono font-bold text-stone-900 dark:text-white tabular-nums">
          {item.occupancyPct}% ({item.occupiedSlots}/{item.capacitySlots} slots)
        </span>
      </div>

      <div className="flex items-baseline justify-between gap-3 text-[11px] text-stone-500 dark:text-slate-400">
        <span>Free capacity</span>
        <span className="font-mono tabular-nums text-stone-700 dark:text-slate-300">
          {item.freeSlots} slots · {item.totalSessions} classes
        </span>
      </div>

      {item.ownerLabels.length > 0 && (
        <div className="pt-1 border-t border-stone-100 dark:border-slate-800 text-[11px] text-stone-600 dark:text-slate-300">
          <span className="text-stone-400">Classes: </span>
          {item.ownerLabels.slice(0, 3).join(', ')}
          {item.ownerLabels.length > 3 ? ` +${item.ownerLabels.length - 3}` : ''}
        </div>
      )}

      {item.subjectNames.length > 0 && (
        <div className="text-[11px] text-stone-500 dark:text-slate-400">
          <span className="text-stone-400">Subjects: </span>
          {item.subjectNames.slice(0, 4).join(', ')}
          {item.subjectNames.length > 4 ? ` +${item.subjectNames.length - 4}` : ''}
        </div>
      )}
    </div>
  );
};

export const RoomUtilizationChart: React.FC<RoomUtilizationChartProps> = ({
  classes,
  subjects,
  entries,
  workingDays,
  periodTimings,
  selectedDay,
  settings,
}) => {
  const { isMobileView } = useViewMode();
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [timeScope, setTimeScope] = useState<TimeScope>('weekly');
  const [sortOrder, setSortOrder] = useState<SortOrder>('occupancy_desc');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllRooms, setShowAllRooms] = useState(false);
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains('dark'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const axisTextColor = isDark ? '#cbd5e1' : '#475569';
  const mutedTickColor = isDark ? '#94a3b8' : '#64748b';

  const summary = useMemo(
    () =>
      computeRoomUtilization({
        classes,
        subjects,
        entries,
        workingDays,
        periodTimings,
        settings,
        scopeDay: timeScope === 'day' ? selectedDay : 'all',
      }),
    [classes, subjects, entries, workingDays, periodTimings, settings, timeScope, selectedDay]
  );

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = summary.rooms.filter(r => {
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (q) {
        const hay = `${r.roomName} ${r.ownerLabels.join(' ')} ${r.subjectNames.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortOrder === 'occupancy_asc') {
        if (a.occupancyPct !== b.occupancyPct) return a.occupancyPct - b.occupancyPct;
      } else if (sortOrder === 'name_asc') {
        return a.roomName.localeCompare(b.roomName);
      } else if (b.occupancyPct !== a.occupancyPct) {
        return b.occupancyPct - a.occupancyPct;
      }
      return a.roomName.localeCompare(b.roomName);
    });
  }, [summary.rooms, categoryFilter, searchQuery, sortOrder]);

  const defaultLimit = isMobileView ? 8 : 12;
  const visibleRooms = showAllRooms ? filteredRooms : filteredRooms.slice(0, defaultLimit);
  const hasMoreRooms = filteredRooms.length > defaultLimit;
  const chartHeight = Math.max(220, visibleRooms.length * 34 + 36);

  const scopeLabel =
    timeScope === 'weekly'
      ? `Weekly (${workingDays.length} days)`
      : `${selectedDay} (${BENGALI_DAY_NAMES[selectedDay] || selectedDay})`;

  return (
    <section className="bg-white/85 dark:bg-[#0c1420]/84 backdrop-blur-md rounded-2xl border border-stone-200/85 dark:border-emerald-500/15 p-4 sm:p-5 shadow-xs space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-stone-100 dark:border-slate-800/80">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-stone-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#145343] dark:text-emerald-400 shrink-0" />
            <span>Room &amp; Lab Utilization</span>
          </h3>
          <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
            {summary.classroomCount} classrooms · {summary.labCount} labs &amp; special rooms · {scopeLabel}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Category Filter */}
          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-slate-800 rounded-lg border border-stone-200 dark:border-slate-700/80">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                categoryFilter === 'all'
                  ? 'bg-white dark:bg-slate-700 text-stone-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              All ({summary.totalRooms})
            </button>
            <button
              type="button"
              onClick={() => setCategoryFilter('classroom')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                categoryFilter === 'classroom'
                  ? 'bg-white dark:bg-slate-700 text-stone-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              Classrooms ({summary.classroomCount})
            </button>
            <button
              type="button"
              onClick={() => setCategoryFilter('lab')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                categoryFilter === 'lab'
                  ? 'bg-white dark:bg-slate-700 text-stone-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              Labs ({summary.labCount})
            </button>
          </div>

          {/* Time Scope Toggle */}
          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-slate-800 rounded-lg border border-stone-200 dark:border-slate-700/80">
            <button
              type="button"
              onClick={() => setTimeScope('weekly')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                timeScope === 'weekly'
                  ? 'bg-[#145343] text-white font-semibold'
                  : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              Weekly
            </button>
            <button
              type="button"
              onClick={() => setTimeScope('day')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                timeScope === 'day'
                  ? 'bg-[#145343] text-white font-semibold'
                  : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              {selectedDay}
            </button>
          </div>
        </div>
      </div>

      {/* Flat Hairline KPI Summary Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-stone-200/80 dark:divide-slate-800 rounded-xl border border-stone-200/80 dark:border-slate-800 bg-[#f7f5f0]/75 dark:bg-slate-800/35">
        <div className="p-3">
          <div className="text-[11px] font-medium text-stone-500 dark:text-slate-400">
            Average Occupancy
          </div>
          <div className="text-lg font-bold text-stone-900 dark:text-white font-mono tabular-nums mt-0.5">
            {summary.overallOccupancyPct}%
          </div>
        </div>
        <div className="p-3">
          <div className="text-[11px] font-medium text-stone-500 dark:text-slate-400">
            Classrooms Avg
          </div>
          <div className="text-lg font-bold text-[#145343] dark:text-emerald-400 font-mono tabular-nums mt-0.5">
            {summary.classroomAvgPct}%
          </div>
        </div>
        <div className="p-3">
          <div className="text-[11px] font-medium text-stone-500 dark:text-slate-400 flex items-center gap-1">
            <FlaskConical className="w-3 h-3 text-amber-600 dark:text-amber-400" />
            <span>Labs &amp; Special Avg</span>
          </div>
          <div className="text-lg font-bold text-amber-700 dark:text-amber-400 font-mono tabular-nums mt-0.5">
            {summary.labAvgPct}%
          </div>
        </div>
        <div className="p-3">
          <div className="text-[11px] font-medium text-stone-500 dark:text-slate-400">
            Peak Utilized
          </div>
          <div className="text-sm font-bold text-stone-900 dark:text-white truncate mt-1">
            {summary.peakRoom ? (
              <>
                <span>{summary.peakRoom.shortName}</span>
                <span className="ml-1.5 font-mono tabular-nums text-[#145343] dark:text-emerald-400">
                  {summary.peakRoom.occupancyPct}%
                </span>
              </>
            ) : (
              '—'
            )}
          </div>
        </div>
      </div>

      {/* Filter / Legend Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-4 text-xs text-stone-600 dark:text-slate-300 flex-wrap">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2.5 rounded-xs bg-[#145343] dark:bg-emerald-500 inline-block" />
            <span>Classroom</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2.5 rounded-xs bg-amber-600 dark:bg-amber-400 inline-block" />
            <span>Lab &amp; Special Room</span>
          </span>
          <span className="text-stone-400 dark:text-slate-500 font-mono tabular-nums">
            Avg: {summary.overallOccupancyPct}%
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-48">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search room or lab..."
              aria-label="Search room or lab"
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-1 focus:ring-[#145343]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear room search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={sortOrder}
            onChange={e => setSortOrder(e.target.value as SortOrder)}
            aria-label="Sort rooms"
            className="py-1.5 px-2.5 text-xs bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-lg text-stone-700 dark:text-slate-200 font-medium"
          >
            <option value="occupancy_desc">Highest First</option>
            <option value="occupancy_asc">Lowest First</option>
            <option value="name_asc">Name (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Recharts Horizontal Bar Chart */}
      {visibleRooms.length === 0 ? (
        <div className="py-10 text-center text-xs text-stone-500 dark:text-slate-400 border border-dashed border-stone-200 dark:border-slate-800 rounded-xl">
          No rooms or labs match the current filter. Configure section room numbers or schedule entries to inspect occupancy.
        </div>
      ) : (
        <div className="w-full" style={{ height: chartHeight }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={visibleRooms}
              layout="vertical"
              margin={{ top: 6, right: 44, left: 6, bottom: 4 }}
              barCategoryGap="22%"
            >
              <CartesianGrid
                strokeDasharray="3 3"
                horizontal={false}
                stroke="rgba(148, 163, 184, 0.25)"
              />
              <XAxis
                type="number"
                domain={[0, 100]}
                tickFormatter={val => `${val}%`}
                tick={{ fontSize: 11, fill: mutedTickColor }}
                axisLine={{ stroke: 'rgba(148, 163, 184, 0.35)' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="shortName"
                width={isMobileView ? 92 : 124}
                tick={{ fontSize: 11, fontWeight: 600, fill: axisTextColor }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: isDark ? 'rgba(16, 185, 129, 0.08)' : 'rgba(20, 83, 67, 0.06)' }}
                content={<RoomTooltipContent />}
              />
              <ReferenceLine
                x={summary.overallOccupancyPct}
                stroke={mutedTickColor}
                strokeDasharray="4 4"
                strokeWidth={1.25}
              />
              <Bar dataKey="occupancyPct" radius={[0, 5, 5, 0]} maxBarSize={20}>
                {visibleRooms.map(entry => (
                  <Cell
                    key={entry.roomKey}
                    fill={
                      entry.category === 'lab'
                        ? isDark
                          ? '#f59e0b'
                          : '#d97706'
                        : isDark
                        ? '#10b981'
                        : '#145343'
                    }
                  />
                ))}
                <LabelList
                  dataKey="occupancyPct"
                  position="right"
                  formatter={(val: unknown) => `${val ?? 0}%`}
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    fill: axisTextColor,
                  }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Expand / Collapse all rooms */}
      {hasMoreRooms && (
        <div className="pt-1 flex items-center justify-between text-xs text-stone-500 dark:text-slate-400">
          <span className="font-mono tabular-nums">
            Showing {visibleRooms.length} of {filteredRooms.length} spaces
          </span>
          <button
            type="button"
            onClick={() => setShowAllRooms(prev => !prev)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-stone-700 dark:text-slate-200 font-semibold hover:border-[#145343] transition-colors"
          >
            {showAllRooms ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Show top {defaultLimit}</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Show all {filteredRooms.length} rooms</span>
              </>
            )}
          </button>
        </div>
      )}
    </section>
  );
};
