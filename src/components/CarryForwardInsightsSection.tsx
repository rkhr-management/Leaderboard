import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CalendarOff,
  Radio,
  Table2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BoardMember,
  CarryForwardAlert,
  CarryForwardEntry,
  CarryForwardHoliday,
  CarryForwardMember,
  CarryForwardSettings,
  WorkspaceProfile,
} from '../types';
import {
  computeCarryForwardSheet,
  computeLiveTodaySummary,
  formatShortSheetDate,
  getMissingPastWorkingDatesSummary,
  resolveConfig,
  resolveVisibleCarryForwardMembers,
  toLocalDateKey,
} from '../utils/carryForward';
import { formatShortMonthLabel } from '../utils/dateUtils';

interface CarryForwardInsightsSectionProps {
  selectedMonth: string; // YYYY-MM
  settings: CarryForwardSettings | null;
  cfMembers: CarryForwardMember[];
  cfEntries: CarryForwardEntry[];
  cfAlerts: CarryForwardAlert[];
  cfHolidays: CarryForwardHoliday[];
  cfLoaded: boolean;
  workspaceProfiles: WorkspaceProfile[];
  boardMembers: BoardMember[];
  currentAccountId: string | null;
  onOpenSheet: () => void;
}

function RecruiterCfTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    dataKey?: string;
    payload?: { target?: number; attainment?: number | null };
  }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const meta = payload[0]?.payload;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-md px-3 py-2 text-xs space-y-1">
      <p className="font-semibold text-slate-900">{label}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey || entry.name} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: entry.color }}
            />
            <span>{entry.name}</span>
          </span>
          <span className="font-mono tabular-nums font-semibold text-slate-900">
            {entry.value ?? 0}
          </span>
        </div>
      ))}
      {meta && typeof meta.target === 'number' && (
        <p className="pt-1 border-t border-slate-100 text-[11px] font-mono tabular-nums text-slate-500">
          Target: {meta.target}
          {meta.attainment !== null && meta.attainment !== undefined
            ? ` · ${meta.attainment}% met`
            : ''}
        </p>
      )}
    </div>
  );
}

function DailyPaceTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    dataKey?: string;
    payload?: { dateLabel?: string; holidayLabel?: string | null };
  }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const meta = payload[0]?.payload;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-md px-3 py-2 text-xs space-y-1">
      <p className="font-semibold text-slate-900">
        {meta?.dateLabel}
        {meta?.holidayLabel ? ` · ${meta.holidayLabel}` : ''}
      </p>
      {payload.map((entry) => (
        <div key={entry.dataKey || entry.name} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: entry.color }}
            />
            <span>{entry.name}</span>
          </span>
          <span className="font-mono tabular-nums font-semibold text-slate-900">
            {entry.value ?? 0}
          </span>
        </div>
      ))}
    </div>
  );
}

export const CarryForwardInsightsSection: React.FC<CarryForwardInsightsSectionProps> = ({
  selectedMonth,
  settings,
  cfMembers,
  cfEntries,
  cfAlerts,
  cfHolidays,
  cfLoaded,
  workspaceProfiles,
  boardMembers,
  currentAccountId,
  onOpenSheet,
}) => {
  const todayDateKey = useMemo(() => toLocalDateKey(new Date()), []);
  const config = useMemo(() => resolveConfig(settings), [settings]);

  const [year, monthNum] = useMemo(() => {
    const [yStr, mStr] = selectedMonth.split('-');
    const y = Number(yStr) || new Date().getFullYear();
    const m = Math.max(1, Math.min(12, Number(mStr) || new Date().getMonth() + 1));
    return [y, m];
  }, [selectedMonth]);

  const visibleColumns = useMemo(
    () =>
      resolveVisibleCarryForwardMembers({
        members: cfMembers,
        workspaceProfiles,
        boardMembers,
        isAdmin: true,
        currentAccountId,
      }),
    [cfMembers, workspaceProfiles, boardMembers, currentAccountId]
  );

  const rawColumns = useMemo(() => visibleColumns.map((v) => v.column), [visibleColumns]);

  const sheet = useMemo(
    () =>
      computeCarryForwardSheet({
        year,
        monthFilter: monthNum,
        columns: rawColumns,
        entries: cfEntries,
        settings,
        customHolidays: cfHolidays,
        todayDateKey,
      }),
    [year, monthNum, rawColumns, cfEntries, settings, cfHolidays, todayDateKey]
  );

  const liveToday = useMemo(
    () =>
      computeLiveTodaySummary({
        todayDateKey,
        visibleColumns,
        entries: cfEntries,
        settings,
        customHolidays: cfHolidays,
      }),
    [todayDateKey, visibleColumns, cfEntries, settings, cfHolidays]
  );

  const missingPastDates = useMemo(
    () =>
      getMissingPastWorkingDatesSummary({
        entries: cfEntries,
        settings,
        customHolidays: cfHolidays,
        todayDateKey,
      }),
    [cfEntries, settings, cfHolidays, todayDateKey]
  );

  const unreadAlertsCount = useMemo(
    () => cfAlerts.filter((a) => a.status === 'unread').length,
    [cfAlerts]
  );

  const monthHolidaysCount = useMemo(
    () => cfHolidays.filter((h) => h.dateKey.startsWith(`${selectedMonth}-`)).length,
    [cfHolidays, selectedMonth]
  );

  const recruiterRows = useMemo(() => {
    const liveByCol = new Map(liveToday.rows.map((r) => [r.columnId, r]));
    return visibleColumns.map((item) => {
      const col = item.column;
      const sum = sheet.summariesByColumnId[col.columnId] || {
        columnId: col.columnId,
        totalDone: 0,
        totalShortfall: 0,
        totalTarget: 0,
        leaveDays: 0,
        loggedDays: 0,
        halfDays: 0,
        missedDays: 0,
      };
      const attainment =
        sum.totalTarget > 0
          ? Math.min(999, Math.round((sum.totalDone / sum.totalTarget) * 100))
          : null;
      const scheduleLabel =
        col.customDailyTarget >= 0
          ? `Custom ${col.customDailyTarget}`
          : col.scheduleMode === 'half'
          ? `Half Day (${config.halfDayTarget})`
          : `Full Day (${config.fullDayTarget})`;
      const live = liveByCol.get(col.columnId) || null;
      return {
        columnId: col.columnId,
        displayName: col.displayName,
        isAccountJoined: item.isAccountJoined,
        scheduleLabel,
        totalDone: sum.totalDone,
        totalTarget: sum.totalTarget,
        totalShortfall: sum.totalShortfall,
        attainment,
        leaveDays: sum.leaveDays,
        halfDays: sum.halfDays,
        loggedDays: sum.loggedDays,
        missedDays: sum.missedDays,
        live,
      };
    });
  }, [visibleColumns, sheet.summariesByColumnId, config.halfDayTarget, config.fullDayTarget, liveToday.rows]);

  const monthTotals = useMemo(() => {
    let totalDone = 0;
    let totalTarget = 0;
    let totalShortfall = 0;
    let leaveDays = 0;
    let loggedDays = 0;
    let missedDays = 0;
    for (const r of recruiterRows) {
      totalDone += r.totalDone;
      totalTarget += r.totalTarget;
      totalShortfall += r.totalShortfall;
      leaveDays += r.leaveDays;
      loggedDays += r.loggedDays;
      missedDays += r.missedDays;
    }
    const attainmentPct =
      totalTarget > 0 ? Math.min(999, Math.round((totalDone / totalTarget) * 100)) : 0;
    return { totalDone, totalTarget, totalShortfall, leaveDays, loggedDays, missedDays, attainmentPct };
  }, [recruiterRows]);

  const dailyPaceData = useMemo(() => {
    return sheet.rows
      .filter((r) => r.dateKey <= todayDateKey)
      .map((r) => {
        let done = 0;
        let target = 0;
        for (const col of rawColumns) {
          const cell = r.cellsByColumnId[col.columnId];
          if (!cell) continue;
          if (cell.status === 'logged') {
            done += cell.doneValue ?? 0;
            target += cell.effectiveTarget;
          } else if (cell.status === 'leave') {
            target += cell.effectiveTarget;
          } else if (cell.status === 'pending') {
            target += cell.effectiveTarget;
          }
        }
        return {
          label: String(Number(r.dateKey.slice(8, 10))),
          dateLabel: r.dateLabel,
          holidayLabel: r.isHoliday ? r.holidayLabel : null,
          done,
          target,
        };
      });
  }, [sheet.rows, todayDateKey, rawColumns]);

  const hasMonthlyChartData = recruiterRows.some((r) => r.totalDone > 0 || r.totalShortfall > 0);
  const hasDailyChartData = dailyPaceData.some((d) => d.done > 0 || d.target > 0);

  return (
    <section
      aria-label="Carry Forward and CV Tracker insights"
      className="space-y-4 pt-2 border-t border-slate-200"
    >
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-[#0F2942] font-display flex items-center gap-2">
            <Table2 className="w-4 h-4 text-[#0F2942] shrink-0" />
            <span>CV Tracker &amp; Carry Forward · {formatShortMonthLabel(selectedMonth)}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Live daily CV pulse, monthly shortfall balance, leave days, and Leave Check-In popup status.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSheet}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F2942] px-3 py-2 text-xs font-semibold text-white hover:bg-[#163A5F] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <span>Open Carry Forward</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Notices */}
      {(unreadAlertsCount > 0 || missingPastDates.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {unreadAlertsCount > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-2 text-amber-950 min-w-0">
                <Bell className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <p className="leading-snug">
                  <strong>
                    {unreadAlertsCount} unread leave check-in{' '}
                    {unreadAlertsCount === 1 ? 'alert' : 'alerts'}
                  </strong>{' '}
                  from returning recruiters.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenSheet}
                className="text-xs font-semibold text-amber-900 underline underline-offset-2 shrink-0"
              >
                Review
              </button>
            </div>
          )}

          {missingPastDates.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-2 text-slate-700 min-w-0">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="leading-snug">
                  Unlogged past working{' '}
                  {missingPastDates.length === 1 ? 'day' : 'days'}:{' '}
                  <strong className="text-slate-900 tabular-nums">
                    {missingPastDates.map(formatShortSheetDate).join(', ')}
                  </strong>
                  .
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenSheet}
                className="text-xs font-semibold text-[#0F2942] hover:text-[#C81E1E] shrink-0"
              >
                Update
              </button>
            </div>
          )}
        </div>
      )}

      {/* 4-Metric KPI Strip */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-2 lg:grid-cols-4">
        <div className="p-3.5 sm:px-5 sm:py-4 border-b border-r lg:border-b-0 border-slate-200 min-w-0">
          <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5 truncate">
            <Radio className="w-3 h-3 text-emerald-600 shrink-0" />
            <span>Today&apos;s Live CV Pulse</span>
          </p>
          <p className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-[#0F2942] truncate">
            {!cfLoaded
              ? '—'
              : liveToday.isHoliday
              ? 'Holiday'
              : `${liveToday.teamActual} / ${liveToday.teamTarget}`}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5 truncate">
            {!cfLoaded
              ? '—'
              : liveToday.isHoliday
              ? `${liveToday.holidayLabel || 'Off day'} · 0 target`
              : `${liveToday.completionPct}% · ${liveToday.counts.pending} pending · ${liveToday.counts.leave} leave`}
          </p>
        </div>

        <div className="p-3.5 sm:px-5 sm:py-4 border-b lg:border-b-0 lg:border-r border-slate-200 min-w-0">
          <p className="text-[11px] font-medium text-slate-500 truncate">Month CVs Delivered</p>
          <p className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-700 truncate">
            {!cfLoaded ? '—' : `${monthTotals.totalDone} / ${monthTotals.totalTarget}`}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5 truncate">
            {!cfLoaded
              ? '—'
              : `${monthTotals.attainmentPct}% met · ${monthTotals.loggedDays} logs`}
          </p>
        </div>

        <div className="p-3.5 sm:px-5 sm:py-4 border-r border-slate-200 min-w-0">
          <p className="text-[11px] font-medium text-slate-500 truncate">Carry Forward Shortfall</p>
          <p
            className={`mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums truncate ${
              monthTotals.totalShortfall > 0 ? 'text-[#C81E1E]' : 'text-emerald-700'
            }`}
          >
            {!cfLoaded ? '—' : monthTotals.totalShortfall}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5 truncate">
            {!cfLoaded
              ? '—'
              : `${monthTotals.leaveDays} leave · ${monthTotals.missedDays} blank past`}
          </p>
        </div>

        <div className="p-3.5 sm:px-5 sm:py-4 min-w-0">
          <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5 truncate">
            <CalendarOff className="w-3 h-3 text-slate-400 shrink-0" />
            <span>Check-In Popup &amp; Holidays</span>
          </p>
          <p
            className={`mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums truncate ${
              config.leaveCheckInEnabled ? 'text-emerald-700' : 'text-slate-600'
            }`}
          >
            {!cfLoaded ? '—' : config.leaveCheckInEnabled ? 'Popup ON' : 'Popup OFF'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            {!cfLoaded
              ? '—'
              : `${monthHolidaysCount} custom ${monthHolidaysCount === 1 ? 'holiday' : 'holidays'} · ${config.fullDayTarget}/${config.halfDayTarget}/${config.leaveTarget} rules`}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              CVs Delivered vs Shortfall by Recruiter
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Compares logged CVs against cumulative daily carry-forward shortfall for{' '}
              {formatShortMonthLabel(selectedMonth)}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" />
              <span>CVs Done</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#C81E1E]" />
              <span>Carry Forward Shortfall</span>
            </span>
          </div>

          {!hasMonthlyChartData ? (
            <div className="h-56 flex items-center justify-center text-center border border-dashed border-slate-200 rounded-lg bg-slate-50/60 px-4">
              <p className="text-xs text-slate-500">
                No Carry Forward CV logs recorded for {formatShortMonthLabel(selectedMonth)} yet.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={recruiterRows.map((r) => ({
                    name: r.displayName.split(' ')[0],
                    done: r.totalDone,
                    shortfall: r.totalShortfall,
                    target: r.totalTarget,
                    attainment: r.attainment,
                  }))}
                  margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                    interval={0}
                    angle={recruiterRows.length > 7 ? -25 : 0}
                    textAnchor={recruiterRows.length > 7 ? 'end' : 'middle'}
                    height={recruiterRows.length > 7 ? 44 : 26}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<RecruiterCfTooltip />} />
                  <Bar
                    dataKey="done"
                    name="CVs Done"
                    fill="#059669"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={24}
                  />
                  <Bar
                    dataKey="shortfall"
                    name="Shortfall"
                    fill="#C81E1E"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={24}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Daily Team CV Pace · {formatShortMonthLabel(selectedMonth)}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Daily CVs submitted by the team compared against each day&apos;s effective target.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#0F2942]" />
              <span>Team CVs Done</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-amber-600" />
              <span>Daily Target</span>
            </span>
          </div>

          {!hasDailyChartData ? (
            <div className="h-56 flex items-center justify-center text-center border border-dashed border-slate-200 rounded-lg bg-slate-50/60 px-4">
              <p className="text-xs text-slate-500">
                Daily CV pace will appear once working days are logged in this month.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={dailyPaceData}
                  margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<DailyPaceTooltip />} />
                  <Bar
                    dataKey="done"
                    name="Team CVs Done"
                    fill="#0F2942"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={22}
                  />
                  <Line
                    type="monotone"
                    dataKey="target"
                    name="Daily Target"
                    stroke="#D97706"
                    strokeWidth={2}
                    dot={{ r: 2, fill: '#D97706' }}
                    activeDot={{ r: 4 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Per-Recruiter Carry Forward Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900">
            Recruiter Carry Forward Summary ({recruiterRows.length})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Schedule modes, delivered CVs, daily shortfall totals, leave days, and today&apos;s live status.
          </p>
        </div>

        {recruiterRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No Carry Forward columns found yet. Open the Carry Forward tab to initialize your team.
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {recruiterRows.map((row) => (
                <div key={row.columnId} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {row.displayName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {row.scheduleLabel}
                        {!row.isAccountJoined ? ' · Not joined yet' : ''}
                      </p>
                    </div>
                    <span
                      className={`font-mono tabular-nums text-xs font-bold shrink-0 ${
                        row.totalShortfall > 0 ? 'text-[#C81E1E]' : 'text-emerald-700'
                      }`}
                    >
                      CF {row.totalShortfall}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-center bg-slate-50 border border-slate-100 rounded-lg p-2 text-[11px]">
                    <div>
                      <p className="text-[10px] text-slate-500">Done</p>
                      <p className="font-mono tabular-nums font-semibold text-slate-900">
                        {row.totalDone}/{row.totalTarget}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Met</p>
                      <p className="font-mono tabular-nums font-semibold text-[#0F2942]">
                        {row.attainment !== null ? `${row.attainment}%` : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Leave</p>
                      <p className="font-mono tabular-nums font-semibold text-slate-700">
                        {row.leaveDays}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Today</p>
                      <p className="font-mono tabular-nums font-semibold text-slate-700">
                        {!row.live || row.live.status === 'holiday'
                          ? 'Off'
                          : row.live.status === 'leave'
                          ? 'L'
                          : row.live.status === 'untracked'
                          ? '—'
                          : `${row.live.doneCount}/${row.live.effectiveTarget}`}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2.5 pl-5 pr-3">Recruiter</th>
                    <th className="py-2.5 px-3">Schedule</th>
                    <th className="py-2.5 px-3 text-right">CVs / Target</th>
                    <th className="py-2.5 px-3 text-right">Attainment</th>
                    <th className="py-2.5 px-3 text-right">Shortfall (CF)</th>
                    <th className="py-2.5 px-2 text-right">Leave</th>
                    <th className="py-2.5 px-2 text-right">Half Days</th>
                    <th className="py-2.5 px-2 text-right">Blank Past</th>
                    <th className="py-2.5 pl-3 pr-5 text-right">Today</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {recruiterRows.map((row) => (
                    <tr key={row.columnId} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 pl-5 pr-3">
                        <p className="font-semibold text-slate-900">{row.displayName}</p>
                        {!row.isAccountJoined && (
                          <p className="text-[11px] text-slate-400">Not joined yet</p>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {row.scheduleLabel}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-slate-800 whitespace-nowrap">
                        {row.totalDone} / {row.totalTarget}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs font-semibold text-[#0F2942] whitespace-nowrap">
                        {row.attainment !== null ? `${row.attainment}%` : '—'}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums text-xs font-bold whitespace-nowrap ${
                          row.totalShortfall > 0 ? 'text-[#C81E1E]' : 'text-emerald-700'
                        }`}
                      >
                        {row.totalShortfall}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-xs text-slate-600">
                        {row.leaveDays}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-xs text-slate-600">
                        {row.halfDays}
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-mono tabular-nums text-xs ${
                          row.missedDays > 0 ? 'text-amber-700 font-semibold' : 'text-slate-400'
                        }`}
                      >
                        {row.missedDays}
                      </td>
                      <td className="py-2.5 pl-3 pr-5 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        {!row.live || row.live.status === 'holiday' ? (
                          <span className="text-amber-700">Holiday</span>
                        ) : row.live.status === 'leave' ? (
                          <span className="text-slate-500">Leave</span>
                        ) : row.live.status === 'untracked' ? (
                          <span className="text-slate-400">—</span>
                        ) : row.live.status === 'pending' ? (
                          <span className="text-slate-500">
                            Pending ({row.live.effectiveTarget})
                          </span>
                        ) : (
                          <span
                            className={
                              row.live.isMet
                                ? 'font-semibold text-emerald-700'
                                : 'font-semibold text-[#0F2942]'
                            }
                          >
                            {row.live.doneCount} / {row.live.effectiveTarget}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  );
};
