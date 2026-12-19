import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BoardMember, BoardMetric, ScoreEntry } from '../types';
import {
  formatMonthLabel,
  formatShortMonthLabel,
  formatUpdatedTimestamp,
  getCurrentMonthKey,
  shiftMonthKey,
  toDateKey,
  toMonthKey,
} from '../utils/dateUtils';

interface AdminInsightsViewProps {
  members: BoardMember[];
  metrics: BoardMetric[];
  entries: ScoreEntry[];
  selectedMonth: string;
  onChangeMonth: (nextMonth: string) => void;
  loading: boolean;
}

type TrendMode = 'daily' | 'monthly';
type CompareSort = 'net_desc' | 'joined_desc' | 'conv_desc' | 'neg_asc';

type SourceKey = 'Naukri' | 'Shine' | 'LinkedIn' | 'Referral' | 'Google Review' | 'Other';

const SOURCE_ORDER: SourceKey[] = [
  'LinkedIn',
  'Shine',
  'Naukri',
  'Referral',
  'Google Review',
  'Other',
];

const SOURCE_COLORS: Record<SourceKey, string> = {
  LinkedIn: '#0F2942',
  Shine: '#C81E1E',
  Naukri: '#2563EB',
  Referral: '#059669',
  'Google Review': '#D97706',
  Other: '#64748B',
};

function roundPts(val: number): number {
  return Math.round(val * 100) / 100;
}

function fmtPts(val: number, withPlus = true): string {
  const r = roundPts(val);
  const abs = Math.abs(r);
  const formatted = Number.isInteger(abs) ? abs.toLocaleString() : abs.toFixed(1);
  if (r < 0) return `-${formatted}`;
  if (r > 0 && withPlus) return `+${formatted}`;
  return formatted;
}

function fmtQty(val: number): string {
  const r = roundPts(val);
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

function classifySource(metricName: string): SourceKey | null {
  const lower = metricName.toLowerCase();
  if (lower.includes('linkedin') || lower.includes('linked in')) return 'LinkedIn';
  if (lower.includes('shine')) return 'Shine';
  if (lower.includes('naukri')) return 'Naukri';
  if (lower.includes('google') && lower.includes('review')) return 'Google Review';
  if (/\bref\b|\breferral\b|\bfrom re\b/.test(lower)) return 'Referral';
  return null;
}

function classifyStage(metricName: string): 'cv' | 'interview' | 'offer' | 'joined' | null {
  const lower = metricName.toLowerCase();
  if (lower.includes('exit') || lower.includes('decline') || lower.includes('not appear')) {
    return null;
  }
  if (lower.includes('cv') || lower.includes('shortlist')) return 'cv';
  if (lower.includes('interview')) return 'interview';
  if (lower.includes('offer')) return 'offer';
  if (lower.includes('joined') && !lower.includes('naukri') && !lower.includes('shine') && !lower.includes('linkedin') && !/\bref\b/.test(lower) && !lower.includes('referral')) {
    return 'joined';
  }
  return null;
}

interface MemberInsightRow {
  member: BoardMember;
  netPoints: number;
  positivePoints: number;
  negativePoints: number;
  entryCount: number;
  negEntryCount: number;
  activeDays: number;
  cvCount: number;
  interviewCount: number;
  offerCount: number;
  joinedCount: number;
  conversionRate: number | null;
  conversionBasis: 'CV' | 'Int' | null;
  topSource: string;
  lastUpdatedMs: number;
}

function TrendTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string; dataKey?: string }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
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
            {fmtPts(Number(entry.value ?? 0))} pts
          </span>
        </div>
      ))}
    </div>
  );
}

function SourceTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{
    payload?: {
      source: string;
      netPoints: number;
      positivePoints: number;
      negativePoints: number;
      posQty: number;
      negQty: number;
    };
  }>;
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-md px-3 py-2 text-xs space-y-1">
      <p className="font-semibold text-slate-900">{row.source}</p>
      <div className="flex justify-between gap-4 text-emerald-700">
        <span>Added ({fmtQty(row.posQty)})</span>
        <span className="font-mono tabular-nums font-semibold">{fmtPts(row.positivePoints)} pts</span>
      </div>
      {row.negativePoints < 0 && (
        <div className="flex justify-between gap-4 text-[#C81E1E]">
          <span>Deductions ({fmtQty(row.negQty)})</span>
          <span className="font-mono tabular-nums font-semibold">{fmtPts(row.negativePoints)} pts</span>
        </div>
      )}
      <div className="flex justify-between gap-4 pt-1 border-t border-slate-100 text-slate-900 font-semibold">
        <span>Net</span>
        <span className="font-mono tabular-nums">{fmtPts(row.netPoints)} pts</span>
      </div>
    </div>
  );
}

export const AdminInsightsView: React.FC<AdminInsightsViewProps> = ({
  members,
  metrics,
  entries,
  selectedMonth,
  onChangeMonth,
  loading,
}) => {
  const [trendMode, setTrendMode] = useState<TrendMode>('daily');
  const [compareSort, setCompareSort] = useState<CompareSort>('net_desc');

  const currentMonthKey = useMemo(() => getCurrentMonthKey(), []);
  const isViewingCurrentMonth = selectedMonth === currentMonthKey;

  const monthEntries = useMemo(() => {
    return entries.filter((e) => {
      const ms = e.createdAt?.toMillis?.() ?? Date.now();
      return toMonthKey(ms) === selectedMonth;
    });
  }, [entries, selectedMonth]);

  const summary = useMemo(() => {
    let netPoints = 0;
    let positivePoints = 0;
    let negativePoints = 0;
    let negEntryCount = 0;
    let joinedCount = 0;
    let cvCount = 0;
    let interviewCount = 0;
    let offerCount = 0;
    let latestMs = 0;
    const activeMembers = new Set<string>();

    for (const e of monthEntries) {
      const pts = e.totalPoints;
      const qty = Math.abs(e.multiplier || 1);
      netPoints += pts;
      if (pts >= 0) {
        positivePoints += pts;
      } else {
        negativePoints += pts;
        negEntryCount += 1;
      }
      activeMembers.add(e.memberId);

      const ms = e.createdAt?.toMillis?.() ?? 0;
      if (ms > latestMs) latestMs = ms;

      const stage = classifyStage(e.metricName);
      if (stage === 'cv' && pts > 0) cvCount += qty;
      if (stage === 'interview' && pts > 0) interviewCount += qty;
      if (stage === 'offer' && pts > 0) offerCount += qty;
      if (stage === 'joined' && pts > 0) joinedCount += qty;
    }

    const activeCount = activeMembers.size;
    const avgPerActive = activeCount > 0 ? roundPts(netPoints / activeCount) : 0;
    let conversionRate: number | null = null;
    let conversionSub = 'No stage data yet';
    if (cvCount > 0) {
      conversionRate = Math.round((joinedCount / cvCount) * 1000) / 10;
      conversionSub = `${fmtQty(joinedCount)} joined / ${fmtQty(cvCount)} CVs`;
    } else if (interviewCount > 0) {
      conversionRate = Math.round((joinedCount / interviewCount) * 1000) / 10;
      conversionSub = `${fmtQty(joinedCount)} joined / ${fmtQty(interviewCount)} interviews`;
    } else if (joinedCount > 0) {
      conversionSub = `${fmtQty(joinedCount)} joined logged`;
    }

    return {
      netPoints: roundPts(netPoints),
      positivePoints: roundPts(positivePoints),
      negativePoints: roundPts(negativePoints),
      negEntryCount,
      joinedCount: roundPts(joinedCount),
      cvCount: roundPts(cvCount),
      interviewCount: roundPts(interviewCount),
      offerCount: roundPts(offerCount),
      activeCount,
      avgPerActive,
      conversionRate,
      conversionSub,
      latestMs,
    };
  }, [monthEntries]);

  const dailyTrendData = useMemo(() => {
    const [yStr, mStr] = selectedMonth.split('-');
    const year = Number(yStr) || new Date().getFullYear();
    const month = Number(mStr) || new Date().getMonth() + 1;
    const daysInMonth = new Date(year, month, 0).getDate();
    const now = new Date();
    const maxDay =
      selectedMonth === currentMonthKey
        ? Math.min(daysInMonth, now.getDate())
        : daysInMonth;

    const bucket = new Map<string, { positive: number; negative: number; net: number }>();
    for (const e of monthEntries) {
      const ms = e.createdAt?.toMillis?.() ?? Date.now();
      const key = toDateKey(ms);
      const cur = bucket.get(key) ?? { positive: 0, negative: 0, net: 0 };
      if (e.totalPoints >= 0) cur.positive += e.totalPoints;
      else cur.negative += e.totalPoints;
      cur.net += e.totalPoints;
      bucket.set(key, cur);
    }

    const result: Array<{ label: string; positive: number; negative: number; net: number }> = [];
    for (let day = 1; day <= maxDay; day += 1) {
      const key = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const val = bucket.get(key) ?? { positive: 0, negative: 0, net: 0 };
      result.push({
        label: `${day}`,
        positive: roundPts(val.positive),
        negative: roundPts(val.negative),
        net: roundPts(val.net),
      });
    }
    return result;
  }, [currentMonthKey, monthEntries, selectedMonth]);

  const monthlyTrendData = useMemo(() => {
    const months: string[] = [];
    for (let offset = -5; offset <= 0; offset += 1) {
      months.push(shiftMonthKey(selectedMonth, offset));
    }
    const bucket = new Map<string, { positive: number; negative: number; net: number }>();
    for (const e of entries) {
      const ms = e.createdAt?.toMillis?.() ?? Date.now();
      const mk = toMonthKey(ms);
      if (!months.includes(mk)) continue;
      const cur = bucket.get(mk) ?? { positive: 0, negative: 0, net: 0 };
      if (e.totalPoints >= 0) cur.positive += e.totalPoints;
      else cur.negative += e.totalPoints;
      cur.net += e.totalPoints;
      bucket.set(mk, cur);
    }
    return months.map((mk) => {
      const val = bucket.get(mk) ?? { positive: 0, negative: 0, net: 0 };
      return {
        label: formatShortMonthLabel(mk).replace(/\s+\d{4}$/, ''),
        positive: roundPts(val.positive),
        negative: roundPts(val.negative),
        net: roundPts(val.net),
      };
    });
  }, [entries, selectedMonth]);

  const trendData = trendMode === 'daily' ? dailyTrendData : monthlyTrendData;
  const hasTrendActivity = useMemo(
    () => trendData.some((d) => d.positive !== 0 || d.negative !== 0),
    [trendData]
  );

  const sourceBreakdown = useMemo(() => {
    const map = new Map<
      SourceKey,
      {
        source: SourceKey;
        netPoints: number;
        positivePoints: number;
        negativePoints: number;
        posQty: number;
        negQty: number;
        entries: number;
      }
    >();

    for (const e of monthEntries) {
      const classified = classifySource(e.metricName);
      const isStage = classifyStage(e.metricName) !== null;
      if (!classified && isStage) continue;
      const source: SourceKey = classified ?? 'Other';
      const cur = map.get(source) ?? {
        source,
        netPoints: 0,
        positivePoints: 0,
        negativePoints: 0,
        posQty: 0,
        negQty: 0,
        entries: 0,
      };
      const qty = Math.abs(e.multiplier || 1);
      cur.netPoints += e.totalPoints;
      cur.entries += 1;
      if (e.totalPoints >= 0) {
        cur.positivePoints += e.totalPoints;
        cur.posQty += qty;
      } else {
        cur.negativePoints += e.totalPoints;
        cur.negQty += qty;
      }
      map.set(source, cur);
    }

    return SOURCE_ORDER.map((src) => map.get(src))
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .map((item) => ({
        ...item,
        netPoints: roundPts(item.netPoints),
        positivePoints: roundPts(item.positivePoints),
        negativePoints: roundPts(item.negativePoints),
        posQty: roundPts(item.posQty),
        negQty: roundPts(item.negQty),
      }))
      .sort((a, b) => b.netPoints - a.netPoints);
  }, [monthEntries]);

  const negativeInsights = useMemo(() => {
    const negEntries = monthEntries.filter((e) => e.totalPoints < 0);
    const byCategory = new Map<
      string,
      {
        key: string;
        name: string;
        unitPoints: number | null;
        points: number;
        count: number;
        qty: number;
        isConfiguredRule: boolean;
      }
    >();
    const byMember = new Map<
      string,
      { memberId: string; name: string; points: number; count: number }
    >();

    // Seed ALL negative rules configured on the board so none are hidden even at 0 entries
    for (const metric of metrics) {
      const unitPts = roundPts(metric.defaultPoints * (metric.multiplier || 1));
      if (unitPts < 0) {
        const key = metric.name.trim().toLowerCase();
        byCategory.set(key, {
          key,
          name: metric.name,
          unitPoints: unitPts,
          points: 0,
          count: 0,
          qty: 0,
          isConfiguredRule: true,
        });
      }
    }

    for (const e of negEntries) {
      const qty = Math.abs(e.multiplier || 1);
      const key = e.metricName.trim().toLowerCase();
      const existing = byCategory.get(key);
      const cat = existing ?? {
        key,
        name: e.metricName,
        unitPoints: roundPts(e.basePoints),
        points: 0,
        count: 0,
        qty: 0,
        isConfiguredRule: false,
      };
      cat.points += e.totalPoints;
      cat.count += 1;
      cat.qty += qty;
      byCategory.set(key, cat);

      const mem = byMember.get(e.memberId) ?? {
        memberId: e.memberId,
        name: e.memberName,
        points: 0,
        count: 0,
      };
      mem.points += e.totalPoints;
      mem.count += 1;
      byMember.set(e.memberId, mem);
    }

    const categories = Array.from(byCategory.values())
      .map((c) => ({ ...c, points: roundPts(c.points), qty: roundPts(c.qty) }))
      .sort((a, b) => {
        // Active deductions first (biggest loss first), then by rule severity
        if (a.points !== b.points) return a.points - b.points;
        const unitA = a.unitPoints ?? 0;
        const unitB = b.unitPoints ?? 0;
        if (unitA !== unitB) return unitA - unitB;
        return a.name.localeCompare(b.name);
      });

    const affectedMembers = Array.from(byMember.values())
      .map((m) => ({ ...m, points: roundPts(m.points) }))
      .sort((a, b) => a.points - b.points);

    const recentAlerts = [...negEntries].sort(
      (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
    );

    const activeRuleCount = categories.filter((c) => c.count > 0).length;

    return {
      totalCount: negEntries.length,
      activeRuleCount,
      categories,
      affectedMembers,
      recentAlerts,
    };
  }, [metrics, monthEntries]);

  const comparisonRows: MemberInsightRow[] = useMemo(() => {
    const memberMap = new Map<
      string,
      {
        netPoints: number;
        positivePoints: number;
        negativePoints: number;
        entryCount: number;
        negEntryCount: number;
        dayKeys: Set<string>;
        cvCount: number;
        interviewCount: number;
        offerCount: number;
        joinedCount: number;
        sourcePts: Map<string, number>;
        lastUpdatedMs: number;
      }
    >();

    for (const m of members) {
      memberMap.set(m.id, {
        netPoints: 0,
        positivePoints: 0,
        negativePoints: 0,
        entryCount: 0,
        negEntryCount: 0,
        dayKeys: new Set<string>(),
        cvCount: 0,
        interviewCount: 0,
        offerCount: 0,
        joinedCount: 0,
        sourcePts: new Map<string, number>(),
        lastUpdatedMs: 0,
      });
    }

    for (const e of monthEntries) {
      const b = memberMap.get(e.memberId);
      if (!b) continue;
      const pts = e.totalPoints;
      const qty = Math.abs(e.multiplier || 1);
      const ms = e.createdAt?.toMillis?.() ?? 0;

      b.netPoints += pts;
      b.entryCount += 1;
      if (pts >= 0) {
        b.positivePoints += pts;
      } else {
        b.negativePoints += pts;
        b.negEntryCount += 1;
      }
      if (ms > 0) {
        b.dayKeys.add(toDateKey(ms));
        if (ms > b.lastUpdatedMs) b.lastUpdatedMs = ms;
      }

      const stage = classifyStage(e.metricName);
      if (stage === 'cv' && pts > 0) b.cvCount += qty;
      if (stage === 'interview' && pts > 0) b.interviewCount += qty;
      if (stage === 'offer' && pts > 0) b.offerCount += qty;
      if (stage === 'joined' && pts > 0) b.joinedCount += qty;

      const src = classifySource(e.metricName);
      if (src && pts > 0) {
        b.sourcePts.set(src, (b.sourcePts.get(src) ?? 0) + pts);
      }
    }

    const built: MemberInsightRow[] = members.map((member) => {
      const b = memberMap.get(member.id)!;
      let conversionRate: number | null = null;
      let conversionBasis: 'CV' | 'Int' | null = null;
      if (b.cvCount > 0) {
        conversionRate = Math.round((b.joinedCount / b.cvCount) * 1000) / 10;
        conversionBasis = 'CV';
      } else if (b.interviewCount > 0) {
        conversionRate = Math.round((b.joinedCount / b.interviewCount) * 1000) / 10;
        conversionBasis = 'Int';
      }
      const topSourceEntry = Array.from(b.sourcePts.entries()).sort((a, z) => z[1] - a[1])[0];
      return {
        member,
        netPoints: roundPts(b.netPoints),
        positivePoints: roundPts(b.positivePoints),
        negativePoints: roundPts(b.negativePoints),
        entryCount: b.entryCount,
        negEntryCount: b.negEntryCount,
        activeDays: b.dayKeys.size,
        cvCount: roundPts(b.cvCount),
        interviewCount: roundPts(b.interviewCount),
        offerCount: roundPts(b.offerCount),
        joinedCount: roundPts(b.joinedCount),
        conversionRate,
        conversionBasis,
        topSource: topSourceEntry ? topSourceEntry[0] : '—',
        lastUpdatedMs: b.lastUpdatedMs,
      };
    });

    if (compareSort === 'joined_desc') {
      return [...built].sort(
        (a, b) => b.joinedCount - a.joinedCount || b.netPoints - a.netPoints
      );
    }
    if (compareSort === 'conv_desc') {
      return [...built].sort(
        (a, b) => (b.conversionRate ?? -1) - (a.conversionRate ?? -1) || b.netPoints - a.netPoints
      );
    }
    if (compareSort === 'neg_asc') {
      return [...built].sort(
        (a, b) => a.negativePoints - b.negativePoints || b.negEntryCount - a.negEntryCount
      );
    }
    return [...built].sort(
      (a, b) => b.netPoints - a.netPoints || b.entryCount - a.entryCount
    );
  }, [compareSort, members, monthEntries]);

  return (
    <div className="space-y-5">
      {/* Month Switcher & Admin Context */}
      <div className="bg-white border border-slate-200 rounded-xl px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, -1))}
              className="p-2 text-slate-600 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 hover:text-slate-900 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-1 text-sm font-bold text-slate-900 font-display min-w-28 sm:min-w-32 text-center">
              {formatMonthLabel(selectedMonth)}
            </span>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, 1))}
              className="p-2 text-slate-600 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 hover:text-slate-900 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {!isViewingCurrentMonth && (
            <button
              type="button"
              onClick={() => onChangeMonth(currentMonthKey)}
              className="px-2.5 py-1.5 text-xs font-semibold text-[#0F2942] bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 whitespace-nowrap"
            >
              Current Month
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
          <span>
            Updated{' '}
            <span className="font-medium text-slate-700">
              {loading ? '—' : formatUpdatedTimestamp(summary.latestMs)}
            </span>
          </span>
          <span className="font-semibold text-[#0F2942]">Admin Insights</span>
        </div>
      </div>

      {/* KPI Strip */}
      <section
        aria-label="Admin insights summary"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-2 lg:grid-cols-4"
      >
        <div className="p-3.5 sm:px-5 sm:py-4 border-b border-r lg:border-b-0 border-slate-200 min-w-0">
          <p className="text-[11px] font-medium text-slate-500 truncate">Net Points</p>
          <p
            className={`mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums truncate ${
              summary.netPoints < 0 ? 'text-[#C81E1E]' : 'text-slate-900'
            }`}
          >
            {loading ? '—' : `${fmtPts(summary.netPoints)} pts`}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5 truncate">
            {loading
              ? '—'
              : `${fmtPts(summary.positivePoints)} · ${fmtPts(summary.negativePoints)}`}
          </p>
        </div>

        <div className="p-3.5 sm:px-5 sm:py-4 border-b lg:border-b-0 lg:border-r border-slate-200 min-w-0">
          <p className="text-[11px] font-medium text-slate-500 truncate">Drop-Off Deductions</p>
          <p
            className={`mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums truncate ${
              summary.negativePoints < 0 ? 'text-[#C81E1E]' : 'text-emerald-700'
            }`}
          >
            {loading ? '—' : `${fmtPts(summary.negativePoints)} pts`}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            {loading
              ? '—'
              : `${summary.negEntryCount} negative ${summary.negEntryCount === 1 ? 'entry' : 'entries'}`}
          </p>
        </div>

        <div className="p-3.5 sm:px-5 sm:py-4 border-r border-slate-200 min-w-0">
          <p className="text-[11px] font-medium text-slate-500 truncate">Conversion Rate</p>
          <p className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-[#0F2942] truncate">
            {loading
              ? '—'
              : summary.conversionRate !== null
                ? `${summary.conversionRate}%`
                : '—'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            {loading ? '—' : summary.conversionSub}
          </p>
        </div>

        <div className="p-3.5 sm:px-5 sm:py-4 min-w-0">
          <p className="text-[11px] font-medium text-slate-500 truncate">Active Team</p>
          <p className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 truncate">
            {loading ? '—' : `${summary.activeCount} / ${members.length}`}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5 truncate">
            {loading ? '—' : `Avg ${fmtPts(summary.avgPerActive)} pts / active`}
          </p>
        </div>
      </section>

      {/* Daily & Monthly Trend Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#0F2942] shrink-0" />
              <span>
                {trendMode === 'daily'
                  ? `Daily Point Trend · ${formatShortMonthLabel(selectedMonth)}`
                  : 'Monthly Point Trend · Last 6 Months'}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Positive points earned vs negative drop-offs and net trend line.
            </p>
          </div>

          <div
            role="group"
            aria-label="Trend granularity"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto"
          >
            <button
              type="button"
              onClick={() => setTrendMode('daily')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                trendMode === 'daily'
                  ? 'bg-white text-[#0F2942] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daily
            </button>
            <button
              type="button"
              onClick={() => setTrendMode('monthly')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                trendMode === 'monthly'
                  ? 'bg-white text-[#0F2942] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              6-Month
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" />
            <span>Positive</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#C81E1E]" />
            <span>Negative</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#0F2942]" />
            <span>Net Total</span>
          </span>
        </div>

        {!hasTrendActivity ? (
          <div className="h-56 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 rounded-lg bg-slate-50/60">
            <TrendingUp className="w-6 h-6 text-slate-300 mb-2" />
            <p className="text-sm font-medium text-slate-700">No point activity in this window</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Once scores are logged, the daily and monthly trend will appear here.
            </p>
          </div>
        ) : (
          <div className="h-64 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={trendData}
                stackOffset="sign"
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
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
                <ReferenceLine y={0} stroke="#CBD5E1" />
                <Tooltip content={<TrendTooltip />} />
                <Bar
                  dataKey="positive"
                  name="Positive"
                  stackId="points"
                  fill="#059669"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="negative"
                  name="Negative"
                  stackId="points"
                  fill="#C81E1E"
                  radius={[0, 0, 3, 3]}
                  maxBarSize={28}
                />
                <Line
                  type="monotone"
                  dataKey="net"
                  name="Net"
                  stroke="#0F2942"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: '#0F2942' }}
                  activeDot={{ r: 4 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Source Breakdown + Negative Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Source Breakdown */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Source Breakdown</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Net points and candidate volume across Naukri, Shine, LinkedIn, Referral, and Google Reviews.
            </p>
          </div>

          {sourceBreakdown.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg bg-slate-50/60">
              <p className="text-sm font-medium text-slate-700">No source entries logged yet</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Scores tagged with Naukri, Shine, LinkedIn, Referral, or Google Review appear here.
              </p>
            </div>
          ) : (
            <>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={sourceBreakdown}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="source"
                      width={96}
                      tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <ReferenceLine x={0} stroke="#CBD5E1" />
                    <Tooltip content={<SourceTooltip />} />
                    <Bar dataKey="netPoints" radius={[0, 4, 4, 0]} maxBarSize={22}>
                      {sourceBreakdown.map((entry) => (
                        <Cell
                          key={entry.source}
                          fill={entry.netPoints < 0 ? '#C81E1E' : SOURCE_COLORS[entry.source]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="border-t border-slate-100 divide-y divide-slate-100">
                {sourceBreakdown.map((row) => (
                  <div
                    key={row.source}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: SOURCE_COLORS[row.source] }}
                      />
                      <span className="font-semibold text-slate-800 truncate">{row.source}</span>
                      <span className="text-slate-400 font-mono tabular-nums whitespace-nowrap">
                        +{fmtQty(row.posQty)}
                        {row.negQty > 0 ? ` / -${fmtQty(row.negQty)}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                      {row.negativePoints < 0 && (
                        <span className="text-[11px] text-[#C81E1E]">
                          {fmtPts(row.negativePoints)}
                        </span>
                      )}
                      <span
                        className={`font-bold min-w-16 text-right ${
                          row.netPoints < 0 ? 'text-[#C81E1E]' : 'text-slate-900'
                        }`}
                      >
                        {fmtPts(row.netPoints)} pts
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Impacted Teammates & Drop-Off Events */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-[#C81E1E] shrink-0" />
                <span>Drop-Off Alerts</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                All impacted teammates &amp; deductions in {formatShortMonthLabel(selectedMonth)}.
              </p>
            </div>
            {negativeInsights.totalCount > 0 && (
              <span className="font-mono tabular-nums text-xs font-bold text-[#C81E1E] shrink-0">
                {fmtPts(summary.negativePoints)} pts
              </span>
            )}
          </div>

          {negativeInsights.totalCount === 0 ? (
            <div className="py-10 text-center border border-dashed border-emerald-200 rounded-lg bg-emerald-50/40">
              <p className="text-sm font-semibold text-emerald-800">Zero drop-offs recorded</p>
              <p className="text-xs text-emerald-700/80 mt-0.5">
                All {negativeInsights.categories.length} negative rules are listed below with 0 hits this month.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* All Affected Teammates */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Impacted Teammates ({negativeInsights.affectedMembers.length})
                </p>
                <div className="divide-y divide-slate-100 max-h-40 overflow-y-auto pr-1">
                  {negativeInsights.affectedMembers.map((m) => (
                    <div
                      key={m.memberId}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-medium text-slate-800 truncate">
                        {m.name}{' '}
                        <span className="text-slate-400 font-normal">
                          ({m.count} {m.count === 1 ? 'entry' : 'entries'})
                        </span>
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-[#C81E1E] shrink-0">
                        {fmtPts(m.points)} pts
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* All Drop-Off Events */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  All Drop-Off Events ({negativeInsights.recentAlerts.length})
                </p>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {negativeInsights.recentAlerts.map((e) => {
                    const ms = e.createdAt?.toMillis?.() ?? Date.now();
                    const when = new Date(ms).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    });
                    return (
                      <div key={e.id} className="text-xs flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 break-words leading-snug">
                            {e.memberName} · <span className="text-slate-600">{e.metricName}</span>
                          </p>
                          <p className="text-[11px] text-slate-500 break-words">
                            {when}
                            {e.multiplier && e.multiplier !== 1 ? ` · ×${fmtQty(e.multiplier)}` : ''}
                            {e.note ? ` · ${e.note}` : ''}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-0.5 font-mono tabular-nums font-bold text-[#C81E1E] shrink-0">
                          <TrendingDown className="w-3 h-3" />
                          {fmtPts(e.totalPoints)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* All Negative Categories Breakdown (Full Width, Un-truncated) */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4 text-[#C81E1E] shrink-0" />
              <span>All Negative Categories &amp; Rules ({negativeInsights.categories.length})</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Every negative point option on this board plus any manual deductions logged in{' '}
              {formatShortMonthLabel(selectedMonth)}.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums shrink-0">
            <span className="text-slate-500">
              {negativeInsights.activeRuleCount} active
            </span>
            <span
              className={`font-bold ${
                summary.negativePoints < 0 ? 'text-[#C81E1E]' : 'text-slate-700'
              }`}
            >
              {fmtPts(summary.negativePoints)} pts total
            </span>
          </div>
        </div>

        {negativeInsights.categories.length === 0 ? (
          <div className="py-8 text-center border border-dashed border-slate-200 rounded-lg bg-slate-50/60">
            <p className="text-sm font-medium text-slate-700">No negative rules configured</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Add negative scoring options in Score Rules or Quick Score to track them here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {negativeInsights.categories.map((cat) => {
              const hasHits = cat.count > 0;
              return (
                <div
                  key={cat.key}
                  className={`rounded-lg border p-3 flex flex-col justify-between gap-2 transition-colors ${
                    hasHits
                      ? 'border-red-200 bg-red-50/55'
                      : 'border-slate-200 bg-slate-50/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900 leading-snug break-words min-w-0">
                      {cat.name}
                    </p>
                    {cat.unitPoints !== null && (
                      <span className="font-mono tabular-nums text-[11px] font-semibold text-[#C81E1E] shrink-0">
                        {fmtPts(cat.unitPoints)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-end justify-between gap-2 pt-1 border-t border-slate-200/70">
                    <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {hasHits
                        ? `${fmtQty(cat.qty)} qty · ${cat.count} ${cat.count === 1 ? 'log' : 'logs'}`
                        : '0 logs'}
                    </span>
                    <span
                      className={`font-mono tabular-nums text-sm font-bold shrink-0 ${
                        hasHits ? 'text-[#C81E1E]' : 'text-slate-400'
                      }`}
                    >
                      {fmtPts(cat.points)} pts
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Team Member Comparison Table & Conversion Rate */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Team Comparison &amp; Conversion Rate
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Compare pipeline stages, drop-off impact, active days, and top source per recruiter.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 shrink-0">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <span className="sr-only">Sort comparison table</span>
            <select
              value={compareSort}
              onChange={(e) => setCompareSort(e.target.value as CompareSort)}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
            >
              <option value="net_desc">Sort: Net Points</option>
              <option value="joined_desc">Sort: Most Joined</option>
              <option value="conv_desc">Sort: Highest Conversion</option>
              <option value="neg_asc">Sort: Most Deductions</option>
            </select>
          </label>
        </div>

        {comparisonRows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No teammates on this board yet.
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {comparisonRows.map((row) => (
                <div key={row.member.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {row.member.name}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {row.member.role || 'Teammate'} · {row.activeDays} active{' '}
                        {row.activeDays === 1 ? 'day' : 'days'} · Top: {row.topSource}
                      </p>
                    </div>
                    <span
                      className={`font-mono tabular-nums text-sm font-bold shrink-0 ${
                        row.netPoints < 0 ? 'text-[#C81E1E]' : 'text-slate-900'
                      }`}
                    >
                      {fmtPts(row.netPoints)} pts
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5 text-center bg-slate-50 border border-slate-100 rounded-lg p-2">
                    <div>
                      <p className="text-[10px] text-slate-500">CV</p>
                      <p className="font-mono tabular-nums text-xs font-semibold text-slate-900">
                        {fmtQty(row.cvCount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Int</p>
                      <p className="font-mono tabular-nums text-xs font-semibold text-slate-900">
                        {fmtQty(row.interviewCount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Offer</p>
                      <p className="font-mono tabular-nums text-xs font-semibold text-slate-900">
                        {fmtQty(row.offerCount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Joined</p>
                      <p className="font-mono tabular-nums text-xs font-semibold text-emerald-700">
                        {fmtQty(row.joinedCount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Conv</p>
                      <p className="font-mono tabular-nums text-xs font-semibold text-[#0F2942]">
                        {row.conversionRate !== null ? `${row.conversionRate}%` : '—'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
                    <span className="text-emerald-700">{fmtPts(row.positivePoints)} earned</span>
                    <span className={row.negativePoints < 0 ? 'text-[#C81E1E]' : 'text-slate-400'}>
                      {fmtPts(row.negativePoints)} deducted
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2.5 pl-5 pr-3">Teammate</th>
                    <th className="py-2.5 px-3 text-right">Net Pts</th>
                    <th className="py-2.5 px-3 text-right">Earned / Deducted</th>
                    <th className="py-2.5 px-2 text-right">CV</th>
                    <th className="py-2.5 px-2 text-right">Int</th>
                    <th className="py-2.5 px-2 text-right">Offer</th>
                    <th className="py-2.5 px-2 text-right">Joined</th>
                    <th className="py-2.5 px-3 text-right">Conv. Rate</th>
                    <th className="py-2.5 px-3 text-right">Days</th>
                    <th className="py-2.5 pl-3 pr-5">Top Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {comparisonRows.map((row) => (
                    <tr key={row.member.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 pl-5 pr-3">
                        <p className="font-semibold text-slate-900">{row.member.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {row.member.role || 'Teammate'}
                        </p>
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                          row.netPoints < 0 ? 'text-[#C81E1E]' : 'text-slate-900'
                        }`}
                      >
                        {fmtPts(row.netPoints)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        <span className="text-emerald-700">{fmtPts(row.positivePoints)}</span>
                        <span className="text-slate-300 mx-1">/</span>
                        <span className={row.negativePoints < 0 ? 'text-[#C81E1E]' : 'text-slate-400'}>
                          {fmtPts(row.negativePoints)}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-xs text-slate-700">
                        {fmtQty(row.cvCount)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-xs text-slate-700">
                        {fmtQty(row.interviewCount)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-xs text-slate-700">
                        {fmtQty(row.offerCount)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-xs font-semibold text-emerald-700">
                        {fmtQty(row.joinedCount)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        {row.conversionRate !== null ? (
                          <span className="font-semibold text-[#0F2942]">
                            {row.conversionRate}%
                            <span className="text-[10px] font-normal text-slate-400 ml-1">
                              ({row.conversionBasis})
                            </span>
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-slate-600">
                        {row.activeDays}
                      </td>
                      <td className="py-2.5 pl-3 pr-5 text-xs text-slate-700 whitespace-nowrap">
                        {row.topSource}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
};
