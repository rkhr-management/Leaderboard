import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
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
import {
  BoardMember,
  BoardMetric,
  CarryForwardAlert,
  CarryForwardEntry,
  CarryForwardHoliday,
  CarryForwardMember,
  CarryForwardSettings,
  ScoreEntry,
  WorkspaceProfile,
} from '../types';
import { CarryForwardInsightsSection } from './CarryForwardInsightsSection';
import { AnimatedNumber } from './AnimatedNumber';
import { EA_DURATION, EA_EASE, EA_SPRING } from '../utils/motion';
import {
  formatMonthLabel,
  formatShortMonthLabel,
  formatUpdatedTimestamp,
  getCurrentMonthKey,
  shiftMonthKey,
  toDateKey,
  toMonthKey,
} from '../utils/dateUtils';
import {
  isCvShortlisted,
  isGoogleReview,
  isInterviewAppeared,
  isLinkedInPlacement,
  isNaukriPlacement,
  isOfferReleased,
  isPlacementMetric,
  isShinePlacement,
} from '../utils/engagement';

interface AdminInsightsViewProps {
  members: BoardMember[];
  metrics: BoardMetric[];
  entries: ScoreEntry[];
  selectedMonth: string;
  onChangeMonth: (nextMonth: string) => void;
  loading: boolean;
  cfSettings: CarryForwardSettings | null;
  cfMembers: CarryForwardMember[];
  cfEntries: CarryForwardEntry[];
  cfAlerts: CarryForwardAlert[];
  cfHolidays: CarryForwardHoliday[];
  cfLoaded: boolean;
  workspaceProfiles: WorkspaceProfile[];
  currentAccountId: string | null;
  onOpenSheet: () => void;
}

type TrendMode = 'daily' | 'monthly';
type CompareSort = 'net_desc' | 'joined_desc' | 'reviews_desc' | 'conv_desc' | 'neg_asc';

type SourceKey = 'Naukri' | 'Shine' | 'LinkedIn' | 'Referral' | 'Google Review';
type BreakdownCategory = 'stage' | 'source' | 'custom' | 'deduction';
type BreakdownTab = 'all' | BreakdownCategory;

const BREAKDOWN_CATEGORY_LABEL: Record<BreakdownCategory, string> = {
  stage: 'Stage',
  source: 'Source',
  custom: 'Custom',
  deduction: 'Deduction',
};

const BREAKDOWN_TABS: Array<{ id: BreakdownTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'stage', label: 'Stages' },
  { id: 'source', label: 'Sources' },
  { id: 'custom', label: 'Custom' },
  { id: 'deduction', label: 'Deductions' },
];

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

function classifyPositiveSource(
  metricName: string,
  metricId = '',
  points = 1
): SourceKey | null {
  if (points <= 0) return null;
  const lower = metricName.trim().toLowerCase();
  if (isLinkedInPlacement(metricName, metricId, points)) return 'LinkedIn';
  if (isShinePlacement(metricName, metricId, points)) return 'Shine';
  if (isNaukriPlacement(metricName, metricId, points)) return 'Naukri';
  if (isGoogleReview(metricName, metricId, points)) return 'Google Review';
  if (
    !lower.includes('exit') &&
    !lower.includes('decline') &&
    !lower.includes('another company') &&
    /\bref\b|\breferral\b|\bfrom re\b/.test(lower)
  ) {
    return 'Referral';
  }
  return null;
}

function getRuleBarColor(
  category: BreakdownCategory,
  metricName: string,
  metricId = ''
): string {
  if (category === 'deduction') return '#C81E1E';
  if (category === 'stage') return '#0F2942';
  if (category === 'custom') return '#0E7490';
  const src = classifyPositiveSource(metricName, metricId, 1);
  switch (src) {
    case 'LinkedIn':
      return '#1E40AF';
    case 'Naukri':
      return '#2563EB';
    case 'Shine':
      return '#EA580C';
    case 'Referral':
      return '#059669';
    case 'Google Review':
      return '#D97706';
    default:
      return '#0E7490';
  }
}

interface RuleBreakdownTeammate {
  memberId: string;
  name: string;
  entries: number;
  qty: number;
  netPoints: number;
}

interface RuleBreakdownRow {
  key: string;
  label: string;
  category: BreakdownCategory;
  barColor: string;
  netPoints: number;
  positivePoints: number;
  negativePoints: number;
  posQty: number;
  negQty: number;
  entryCount: number;
  teammates: RuleBreakdownTeammate[];
  entries: ScoreEntry[];
}

interface MemberInsightRow {
  member: BoardMember;
  netPoints: number;
  positivePoints: number;
  negativePoints: number;
  entryCount: number;
  negEntryCount: number;
  activeDays: number;
  interviewCount: number;
  offerCount: number;
  joinedCount: number;
  reviewCount: number;
  conversionRate: number | null;
  conversionBasis: 'Int' | null;
  topSource: string;
  lastUpdatedMs: number;
}

function TrendTooltip({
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
    payload?: { tooltipLabel?: string };
  }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const heading = payload[0]?.payload?.tooltipLabel || label;
  return (
    <div className="bg-white border border-slate-200 rounded-xl ea-shadow-float px-3.5 py-2.5 text-xs space-y-1">
      <p className="font-semibold text-[#0f2942]">{heading}</p>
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

function RuleTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: RuleBreakdownRow }>;
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-xl ea-shadow-float px-3.5 py-2.5 text-xs space-y-1 max-w-64">
      <p className="font-semibold text-[#0f2942] break-words">{row.label}</p>
      <p className="text-[11px] text-slate-500">
        {BREAKDOWN_CATEGORY_LABEL[row.category]} · {row.entryCount}{' '}
        {row.entryCount === 1 ? 'log' : 'logs'}
      </p>
      {row.positivePoints > 0 && (
        <div className="flex justify-between gap-4 text-[#059669]">
          <span>Added ({fmtQty(row.posQty)})</span>
          <span className="font-mono tabular-nums font-semibold">
            {fmtPts(row.positivePoints)} pts
          </span>
        </div>
      )}
      {row.negativePoints < 0 && (
        <div className="flex justify-between gap-4 text-[#c81e1e]">
          <span>Deducted ({fmtQty(row.negQty)})</span>
          <span className="font-mono tabular-nums font-semibold">
            {fmtPts(row.negativePoints)} pts
          </span>
        </div>
      )}
      <div className="flex justify-between gap-4 pt-1 border-t border-slate-100 text-[#0f2942] font-semibold">
        <span>Net</span>
        <span
          className={`font-mono tabular-nums ${
            row.netPoints < 0 ? 'text-[#c81e1e]' : 'text-[#0f2942]'
          }`}
        >
          {fmtPts(row.netPoints)} pts
        </span>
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
  cfSettings,
  cfMembers,
  cfEntries,
  cfAlerts,
  cfHolidays,
  cfLoaded,
  workspaceProfiles,
  currentAccountId,
  onOpenSheet,
}) => {
  const [trendMode, setTrendMode] = useState<TrendMode>('daily');
  const [compareSort, setCompareSort] = useState<CompareSort>('net_desc');
  const [breakdownTab, setBreakdownTab] = useState<BreakdownTab>('all');
  const [expandedRuleKey, setExpandedRuleKey] = useState<string | null>(null);
  const prefersReduced = useReducedMotion() ?? false;

  const currentMonthKey = useMemo(() => getCurrentMonthKey(), []);
  const isViewingCurrentMonth = selectedMonth === currentMonthKey;

  const monthEntries = useMemo(() => {
    return entries.filter((e) => {
      const ms = e.createdAt?.toMillis?.() ?? Date.now();
      return toMonthKey(ms) === selectedMonth;
    });
  }, [entries, selectedMonth]);

  const handleMonthChange = (nextMonth: string) => {
    setExpandedRuleKey(null);
    onChangeMonth(nextMonth);
  };

  const summary = useMemo(() => {
    let netPoints = 0;
    let positivePoints = 0;
    let negativePoints = 0;
    let negEntryCount = 0;
    let joinedCount = 0;
    let interviewCount = 0;
    let offerCount = 0;
    let reviewCount = 0;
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

      if (isInterviewAppeared(e.metricName, e.metricId, pts)) interviewCount += qty;
      if (isOfferReleased(e.metricName, e.metricId, pts)) offerCount += qty;
      if (isPlacementMetric(e.metricName, e.metricId, pts)) joinedCount += qty;
      if (isGoogleReview(e.metricName, e.metricId, pts)) reviewCount += qty;
    }

    const activeCount = activeMembers.size;
    const avgPerActive = activeCount > 0 ? roundPts(netPoints / activeCount) : 0;
    let conversionRate: number | null = null;
    let conversionSub = 'No stage data yet';
    if (interviewCount > 0) {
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
      interviewCount: roundPts(interviewCount),
      offerCount: roundPts(offerCount),
      reviewCount: roundPts(reviewCount),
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

    const result: Array<{
      label: string;
      tooltipLabel: string;
      positive: number;
      negative: number;
      net: number;
    }> = [];
    for (let day = 1; day <= maxDay; day += 1) {
      const key = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const val = bucket.get(key) ?? { positive: 0, negative: 0, net: 0 };
      const dateObj = new Date(year, month - 1, day);
      const tooltipLabel = dateObj.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      });
      result.push({
        label: `${day}`,
        tooltipLabel,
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
        tooltipLabel: formatMonthLabel(mk),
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

  const ruleBreakdown = useMemo(() => {
    const metricLabelByKey = new Map<string, { name: string; unitPts: number }>();
    for (const metric of metrics) {
      const k = metric.name.trim().toLowerCase();
      if (!k) continue;
      metricLabelByKey.set(k, {
        name: metric.name.trim(),
        unitPts: roundPts(metric.defaultPoints * (metric.multiplier || 1)),
      });
    }

    const map = new Map<
      string,
      {
        key: string;
        label: string;
        metricId: string;
        netPoints: number;
        positivePoints: number;
        negativePoints: number;
        posQty: number;
        negQty: number;
        entryCount: number;
        teammateMap: Map<string, RuleBreakdownTeammate>;
        entries: ScoreEntry[];
      }
    >();

    for (const e of monthEntries) {
      const rawName = (e.metricName || 'Unnamed Rule').trim() || 'Unnamed Rule';
      const key = rawName.toLowerCase();
      const configured = metricLabelByKey.get(key);
      const cur = map.get(key) ?? {
        key,
        label: configured?.name || rawName,
        metricId: e.metricId || '',
        netPoints: 0,
        positivePoints: 0,
        negativePoints: 0,
        posQty: 0,
        negQty: 0,
        entryCount: 0,
        teammateMap: new Map<string, RuleBreakdownTeammate>(),
        entries: [],
      };
      const qty = Math.abs(e.multiplier || 1);
      cur.netPoints += e.totalPoints;
      cur.entryCount += 1;
      cur.entries.push(e);

      if (e.totalPoints >= 0) {
        cur.positivePoints += e.totalPoints;
        cur.posQty += qty;
      } else {
        cur.negativePoints += e.totalPoints;
        cur.negQty += qty;
      }

      const memberCur = cur.teammateMap.get(e.memberId) ?? {
        memberId: e.memberId,
        name: e.memberName,
        entries: 0,
        qty: 0,
        netPoints: 0,
      };
      memberCur.entries += 1;
      memberCur.qty += qty;
      memberCur.netPoints += e.totalPoints;
      cur.teammateMap.set(e.memberId, memberCur);

      map.set(key, cur);
    }

    const rows: RuleBreakdownRow[] = Array.from(map.values()).map((item) => {
      const net = roundPts(item.netPoints);
      const pos = roundPts(item.positivePoints);
      const neg = roundPts(item.negativePoints);
      const configuredUnit = metricLabelByKey.get(item.key)?.unitPts;

      let category: BreakdownCategory = 'custom';
      if (net < 0 || (pos === 0 && neg < 0) || (configuredUnit !== undefined && configuredUnit < 0)) {
        category = 'deduction';
      } else if (classifyPositiveSource(item.label, item.metricId, 1) !== null) {
        category = 'source';
      } else if (
        isInterviewAppeared(item.label, item.metricId, 1) ||
        isOfferReleased(item.label, item.metricId, 1) ||
        isCvShortlisted(item.label, item.metricId, 1) ||
        isPlacementMetric(item.label, item.metricId, 1)
      ) {
        category = 'stage';
      } else {
        category = 'custom';
      }

      const teammates = Array.from(item.teammateMap.values())
        .map((t) => ({
          ...t,
          qty: roundPts(t.qty),
          netPoints: roundPts(t.netPoints),
        }))
        .sort((a, b) => Math.abs(b.netPoints) - Math.abs(a.netPoints) || b.qty - a.qty);

      const sortedEntries = [...item.entries].sort(
        (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
      );

      return {
        key: item.key,
        label: item.label,
        category,
        barColor: getRuleBarColor(category, item.label, item.metricId),
        netPoints: net,
        positivePoints: pos,
        negativePoints: neg,
        posQty: roundPts(item.posQty),
        negQty: roundPts(item.negQty),
        entryCount: item.entryCount,
        teammates,
        entries: sortedEntries,
      };
    });

    // Sort highest positive impact first, deductions at the bottom ordered by biggest loss
    return rows.sort((a, b) => {
      if (a.netPoints !== b.netPoints) return b.netPoints - a.netPoints;
      return b.entryCount - a.entryCount;
    });
  }, [metrics, monthEntries]);

  const breakdownTabCounts = useMemo(() => {
    const counts: Record<BreakdownTab, number> = {
      all: ruleBreakdown.length,
      stage: 0,
      source: 0,
      custom: 0,
      deduction: 0,
    };
    for (const row of ruleBreakdown) {
      counts[row.category] += 1;
    }
    return counts;
  }, [ruleBreakdown]);

  const visibleBreakdown = useMemo(() => {
    if (breakdownTab === 'all') return ruleBreakdown;
    return ruleBreakdown.filter((r) => r.category === breakdownTab);
  }, [breakdownTab, ruleBreakdown]);

  const handleBreakdownTabChange = (nextTab: BreakdownTab) => {
    setBreakdownTab(nextTab);
    if (
      expandedRuleKey &&
      nextTab !== 'all' &&
      !ruleBreakdown.some((r) => r.key === expandedRuleKey && r.category === nextTab)
    ) {
      setExpandedRuleKey(null);
    }
  };

  const breakdownChartHeight = Math.max(200, visibleBreakdown.length * 38 + 24);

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
        interviewCount: number;
        offerCount: number;
        joinedCount: number;
        reviewCount: number;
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
        interviewCount: 0,
        offerCount: 0,
        joinedCount: 0,
        reviewCount: 0,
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

      if (isInterviewAppeared(e.metricName, e.metricId, pts)) b.interviewCount += qty;
      if (isOfferReleased(e.metricName, e.metricId, pts)) b.offerCount += qty;
      if (isPlacementMetric(e.metricName, e.metricId, pts)) b.joinedCount += qty;
      if (isGoogleReview(e.metricName, e.metricId, pts)) b.reviewCount += qty;

      const src = classifyPositiveSource(e.metricName, e.metricId, pts);
      if (src) {
        b.sourcePts.set(src, (b.sourcePts.get(src) ?? 0) + pts);
      }
    }

    const built: MemberInsightRow[] = members.map((member) => {
      const b = memberMap.get(member.id)!;
      let conversionRate: number | null = null;
      let conversionBasis: 'Int' | null = null;
      if (b.interviewCount > 0) {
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
        interviewCount: roundPts(b.interviewCount),
        offerCount: roundPts(b.offerCount),
        joinedCount: roundPts(b.joinedCount),
        reviewCount: roundPts(b.reviewCount),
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
    if (compareSort === 'reviews_desc') {
      return [...built].sort(
        (a, b) => b.reviewCount - a.reviewCount || b.netPoints - a.netPoints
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
      <div className="ea-card rounded-2xl px-3.5 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => handleMonthChange(shiftMonthKey(selectedMonth, -1))}
              className="p-2 text-slate-600 bg-[#f9fafc] border border-slate-200 rounded-xl hover:bg-[#eef3f8] hover:text-[#0f2942] transition-colors rk-press"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-1.5 text-sm font-bold text-[#0f2942] font-display min-w-28 sm:min-w-32 text-center">
              {formatMonthLabel(selectedMonth)}
            </span>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => handleMonthChange(shiftMonthKey(selectedMonth, 1))}
              className="p-2 text-slate-600 bg-[#f9fafc] border border-slate-200 rounded-xl hover:bg-[#eef3f8] hover:text-[#0f2942] transition-colors rk-press"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {!isViewingCurrentMonth && (
            <button
              type="button"
              onClick={() => handleMonthChange(currentMonthKey)}
              className="px-3 py-1.5 text-xs font-semibold text-[#0f2942] bg-[#eef3f8] border border-slate-200 rounded-xl hover:bg-slate-200 whitespace-nowrap rk-press"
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
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#eef3f8] text-[#0f2942] font-semibold text-[11px]">
            Admin Insights
          </span>
        </div>
      </div>

      {/* KPI Strip */}
      <section
        aria-label="Admin insights summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: EA_DURATION.standard, delay: 0, ease: EA_EASE }}
          className="ea-card rk-card-lift rounded-2xl p-4 sm:px-5 sm:py-4 min-w-0 border-t-2 border-t-[#0f2942]"
        >
          <p className="text-[11px] font-medium text-slate-500 truncate">Net Points</p>
          <p
            className={`mt-1.5 text-lg sm:text-xl font-bold font-mono tabular-nums truncate ${
              summary.netPoints < 0 ? 'text-[#c81e1e]' : 'text-[#0f2942]'
            }`}
          >
            {loading ? (
              '—'
            ) : (
              <AnimatedNumber
                value={summary.netPoints}
                formatter={(val) => `${fmtPts(val)} pts`}
                pulseOnChange={false}
              />
            )}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5 truncate">
            {loading
              ? '—'
              : `${fmtPts(summary.positivePoints)} · ${fmtPts(summary.negativePoints)}`}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: EA_DURATION.standard, delay: EA_DURATION.staggerStep, ease: EA_EASE }}
          className="ea-card rk-card-lift rounded-2xl p-4 sm:px-5 sm:py-4 min-w-0 border-t-2 border-t-[#c81e1e]"
        >
          <p className="text-[11px] font-medium text-slate-500 truncate">Drop-Off Deductions</p>
          <p
            className={`mt-1.5 text-lg sm:text-xl font-bold font-mono tabular-nums truncate ${
              summary.negativePoints < 0 ? 'text-[#c81e1e]' : 'text-[#059669]'
            }`}
          >
            {loading ? (
              '—'
            ) : (
              <AnimatedNumber
                value={summary.negativePoints}
                formatter={(val) => `${fmtPts(val)} pts`}
                pulseOnChange={false}
              />
            )}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            {loading
              ? '—'
              : `${summary.negEntryCount} negative ${summary.negEntryCount === 1 ? 'entry' : 'entries'}`}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: EA_DURATION.standard,
            delay: EA_DURATION.staggerStep * 2,
            ease: EA_EASE,
          }}
          className="ea-card rk-card-lift rounded-2xl p-4 sm:px-5 sm:py-4 min-w-0 border-t-2 border-t-[#059669]"
        >
          <p className="text-[11px] font-medium text-slate-500 truncate">Conversion Rate</p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold font-mono tabular-nums text-[#0f2942] truncate">
            {loading ? (
              '—'
            ) : summary.conversionRate !== null ? (
              <AnimatedNumber
                value={summary.conversionRate}
                formatter={(val) => `${Math.round(val * 10) / 10}%`}
                pulseOnChange={false}
              />
            ) : (
              '—'
            )}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            {loading ? '—' : summary.conversionSub}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: EA_DURATION.standard,
            delay: EA_DURATION.staggerStep * 3,
            ease: EA_EASE,
          }}
          className="ea-card rk-card-lift rounded-2xl p-4 sm:px-5 sm:py-4 min-w-0 border-t-2 border-t-[#d97706]"
        >
          <p className="text-[11px] font-medium text-slate-500 truncate">Active Team</p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold font-mono tabular-nums text-[#0f2942] truncate">
            {loading ? (
              '—'
            ) : (
              <>
                <AnimatedNumber
                  value={summary.activeCount}
                  formatter={(val) => `${Math.round(val)}`}
                  pulseOnChange={false}
                />
                {` / ${members.length}`}
              </>
            )}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5 truncate">
            {loading ? '—' : `Avg ${fmtPts(summary.avgPerActive)} pts / active`}
          </p>
        </motion.div>
      </section>

      {/* Daily & Monthly Trend Chart */}
      <section className="ea-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#0f2942] flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#0f2942] shrink-0" />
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
            className="inline-flex items-center gap-1 p-1 bg-[#f1f5f9] rounded-xl self-start sm:self-auto"
          >
            <button
              type="button"
              onClick={() => setTrendMode('daily')}
              className={`relative px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                trendMode === 'daily'
                  ? 'text-[#0f2942]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {trendMode === 'daily' && (
                <motion.span
                  layoutId="insights-trend-mode-pill"
                  transition={EA_SPRING.snap}
                  className="absolute inset-0 bg-white rounded-lg shadow-xs"
                />
              )}
              <span className="relative z-10">Daily</span>
            </button>
            <button
              type="button"
              onClick={() => setTrendMode('monthly')}
              className={`relative px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                trendMode === 'monthly'
                  ? 'text-[#0f2942]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {trendMode === 'monthly' && (
                <motion.span
                  layoutId="insights-trend-mode-pill"
                  transition={EA_SPRING.snap}
                  className="absolute inset-0 bg-white rounded-lg shadow-xs"
                />
              )}
              <span className="relative z-10">6-Month</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#059669]" />
            <span>Positive</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#c81e1e]" />
            <span>Negative</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#0f2942]" />
            <span>Net Total</span>
          </span>
        </div>

        {!hasTrendActivity ? (
          <div className="h-56 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 rounded-xl bg-[#f9fafc]">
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
                  isAnimationActive={!prefersReduced}
                  animationDuration={450}
                  animationEasing="ease-out"
                />
                <Bar
                  dataKey="negative"
                  name="Negative"
                  stackId="points"
                  fill="#C81E1E"
                  radius={[0, 0, 3, 3]}
                  maxBarSize={28}
                  isAnimationActive={!prefersReduced}
                  animationDuration={450}
                  animationEasing="ease-out"
                />
                <Line
                  type="monotone"
                  dataKey="net"
                  name="Net"
                  stroke="#0F2942"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: '#0F2942' }}
                  activeDot={{ r: 4 }}
                  isAnimationActive={!prefersReduced}
                  animationDuration={450}
                  animationEasing="ease-out"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Activity & Rule Breakdown + Negative Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Exact-Rule Activity Breakdown */}
        <section className="lg:col-span-7 ea-card rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#0f2942]">Activity &amp; Rule Breakdown</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Every exact stage, source, custom rule, and deduction logged in{' '}
                {formatShortMonthLabel(selectedMonth)}. Click any row to inspect teammates and notes.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filter breakdown by category"
              className="flex items-center gap-1 p-1 bg-[#f1f5f9] rounded-xl overflow-x-auto max-w-full ea-scroll"
            >
              {BREAKDOWN_TABS.map((tab) => {
                const active = breakdownTab === tab.id;
                const count = breakdownTabCounts[tab.id];
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleBreakdownTabChange(tab.id)}
                    className={`relative px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                      active
                        ? 'text-[#0f2942]'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="insights-breakdown-tab"
                        transition={EA_SPRING.snap}
                        className="absolute inset-0 bg-white rounded-lg shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                    <span
                      className={`relative z-10 font-mono tabular-nums text-[10px] ${
                        active ? 'text-slate-500' : 'text-slate-400'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {visibleBreakdown.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl bg-[#f9fafc]">
              <p className="text-sm font-medium text-slate-700">
                {breakdownTab === 'all'
                  ? 'No score entries logged yet'
                  : `No ${BREAKDOWN_TABS.find((t) => t.id === breakdownTab)?.label.toLowerCase()} logged in ${formatShortMonthLabel(selectedMonth)}`}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {breakdownTab === 'all'
                  ? 'Once teammates log activity, every rule name appears here.'
                  : 'Switch to All to inspect other logged rules this month.'}
              </p>
            </div>
          ) : (
            <>
              <div className="w-full" style={{ height: breakdownChartHeight }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={visibleBreakdown}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 6, bottom: 0 }}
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
                      dataKey="label"
                      width={136}
                      tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <ReferenceLine x={0} stroke="#CBD5E1" />
                    <Tooltip content={<RuleTooltip />} />
                    <Bar
                      dataKey="netPoints"
                      radius={3}
                      maxBarSize={22}
                      isAnimationActive={!prefersReduced}
                      animationDuration={450}
                      animationEasing="ease-out"
                    >
                      {visibleBreakdown.map((entry) => (
                        <Cell key={entry.key} fill={entry.barColor} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="border-t border-slate-100 divide-y divide-slate-100">
                {visibleBreakdown.map((row) => {
                  const isExpanded = expandedRuleKey === row.key;
                  const hasBothSigns = row.positivePoints > 0 && row.negativePoints < 0;
                  const totalQty =
                    row.posQty > 0 && row.negQty === 0
                      ? `+${fmtQty(row.posQty)}`
                      : row.negQty > 0 && row.posQty === 0
                        ? `-${fmtQty(row.negQty)}`
                        : `+${fmtQty(row.posQty)} / -${fmtQty(row.negQty)}`;

                  return (
                    <div key={row.key}>
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedRuleKey((prev) => (prev === row.key ? null : row.key))
                        }
                        className="w-full py-2.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-3 text-left text-xs hover:bg-[#f9fafc] transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: row.barColor }}
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">
                              {row.label}
                            </p>
                            <p className="text-[11px] text-slate-500 font-normal truncate">
                              {BREAKDOWN_CATEGORY_LABEL[row.category]} ·{' '}
                              <span className="font-mono tabular-nums">{totalQty}</span> qty ·{' '}
                              {row.teammates.length}{' '}
                              {row.teammates.length === 1 ? 'teammate' : 'teammates'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums">
                          {hasBothSigns && (
                            <span className="text-[11px] text-slate-500 whitespace-nowrap">
                              <span className="text-[#059669]">
                                {fmtPts(row.positivePoints)}
                              </span>
                              <span className="text-slate-300 mx-1">/</span>
                              <span className="text-[#c81e1e]">
                                {fmtPts(row.negativePoints)}
                              </span>
                            </span>
                          )}
                          <span
                            className={`font-bold min-w-16 text-right ${
                              row.netPoints < 0 ? 'text-[#c81e1e]' : 'text-[#0f2942]'
                            }`}
                          >
                            {fmtPts(row.netPoints)} pts
                          </span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                              isExpanded ? 'rotate-180 text-[#0f2942]' : ''
                            }`}
                          />
                        </div>
                      </button>

                      <div
                        data-open={isExpanded ? 'true' : 'false'}
                        className="rk-panel-collapse"
                      >
                        <div className="rk-panel-collapse-inner">
                            <div className="mb-2.5 px-3.5 py-3 rounded-xl bg-[#f9fafc] border border-slate-200/70 space-y-2.5 text-xs">
                              <div className="space-y-1">
                                <p className="text-[11px] font-semibold text-slate-500">
                                  By Teammate ({row.teammates.length})
                                </p>
                                <div className="divide-y divide-slate-200/70">
                                  {row.teammates.map((tm) => (
                                    <div
                                      key={tm.memberId}
                                      className="py-1.5 flex items-center justify-between gap-3"
                                    >
                                      <span className="font-medium text-slate-800 truncate">
                                        {tm.name}{' '}
                                        <span className="text-slate-500 font-normal font-mono tabular-nums">
                                          · ×{fmtQty(tm.qty)} ({tm.entries}{' '}
                                          {tm.entries === 1 ? 'log' : 'logs'})
                                        </span>
                                      </span>
                                      <span
                                        className={`font-mono tabular-nums font-semibold shrink-0 ${
                                          tm.netPoints < 0 ? 'text-[#c81e1e]' : 'text-[#059669]'
                                        }`}
                                      >
                                        {fmtPts(tm.netPoints)} pts
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              <div className="pt-2 border-t border-slate-200/70 space-y-1">
                                <p className="text-[11px] font-semibold text-slate-500">
                                  Logged Entries &amp; Notes ({row.entries.length})
                                </p>
                                <div className="divide-y divide-slate-200/60 max-h-52 overflow-y-auto pr-1 ea-scroll">
                                  {row.entries.map((entry) => {
                                    const ms = entry.createdAt?.toMillis?.() ?? Date.now();
                                    const when = new Date(ms).toLocaleDateString(undefined, {
                                      month: 'short',
                                      day: 'numeric',
                                    });
                                    return (
                                      <div
                                        key={entry.id}
                                        className="py-1.5 flex items-start justify-between gap-3"
                                      >
                                        <div className="min-w-0">
                                          <p className="text-slate-800 font-medium break-words">
                                            {entry.memberName}{' '}
                                            <span className="text-slate-500 font-normal">
                                              · {when}
                                              {entry.multiplier && entry.multiplier !== 1
                                                ? ` · ×${fmtQty(entry.multiplier)}`
                                                : ''}
                                            </span>
                                          </p>
                                          {entry.note && (
                                            <p className="text-[11px] text-slate-600 break-words mt-0.5">
                                              {entry.note}
                                            </p>
                                          )}
                                        </div>
                                        <span
                                          className={`font-mono tabular-nums font-semibold shrink-0 ${
                                            entry.totalPoints < 0
                                              ? 'text-[#c81e1e]'
                                              : 'text-[#059669]'
                                          }`}
                                        >
                                          {fmtPts(entry.totalPoints)}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* Impacted Teammates & Drop-Off Events */}
        <section className="lg:col-span-5 ea-card rounded-2xl p-4 sm:p-5 space-y-4">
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
      <section className="ea-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#0f2942] flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4 text-[#c81e1e] shrink-0" />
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
                summary.negativePoints < 0 ? 'text-[#c81e1e]' : 'text-slate-700'
              }`}
            >
              {fmtPts(summary.negativePoints)} pts total
            </span>
          </div>
        </div>

        {negativeInsights.categories.length === 0 ? (
          <div className="py-8 text-center border border-dashed border-slate-200 rounded-xl bg-[#f9fafc]">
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
                  className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2 transition-colors ${
                    hasHits
                      ? 'border-red-200 bg-[#fef2f2]/70'
                      : 'border-slate-200 bg-[#f9fafc]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900 leading-snug break-words min-w-0">
                      {cat.name}
                    </p>
                    {cat.unitPoints !== null && (
                      <span className="font-mono tabular-nums text-[11px] font-semibold text-[#c81e1e] shrink-0">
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
                        hasHits ? 'text-[#c81e1e]' : 'text-slate-400'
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
      <section className="ea-card rounded-2xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-[#f9fafc] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#0f2942]">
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
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
            >
              <option value="net_desc">Sort: Net Points</option>
              <option value="joined_desc">Sort: Most Joined</option>
              <option value="reviews_desc">Sort: Most Reviews</option>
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
                        row.netPoints < 0 ? 'text-[#c81e1e]' : 'text-[#0f2942]'
                      }`}
                    >
                      {fmtPts(row.netPoints)} pts
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-1 text-center bg-[#f9fafc] border border-slate-200/80 rounded-xl p-2">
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
                      <p className="font-mono tabular-nums text-xs font-semibold text-[#059669]">
                        {fmtQty(row.joinedCount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Rev</p>
                      <p className="font-mono tabular-nums text-xs font-semibold text-[#d97706]">
                        {fmtQty(row.reviewCount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Conv</p>
                      <p className="font-mono tabular-nums text-xs font-semibold text-[#0f2942]">
                        {row.conversionRate !== null ? `${row.conversionRate}%` : '—'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
                    <span className="text-[#059669]">{fmtPts(row.positivePoints)} earned</span>
                    <span className={row.negativePoints < 0 ? 'text-[#c81e1e]' : 'text-slate-400'}>
                      {fmtPts(row.negativePoints)} deducted
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto ea-scroll">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#eef3f8]/80 border-b border-slate-200 text-xs font-semibold text-[#0f2942]">
                    <th className="sticky left-0 z-10 bg-[#eef3f8] py-2.5 pl-5 pr-3">Teammate</th>
                    <th className="py-2.5 px-3 text-right">Net Pts</th>
                    <th className="py-2.5 px-3 text-right">Earned / Deducted</th>
                    <th className="py-2.5 px-2 text-right">Int</th>
                    <th className="py-2.5 px-2 text-right">Offer</th>
                    <th className="py-2.5 px-2 text-right">Joined</th>
                    <th className="py-2.5 px-2 text-right">Rev</th>
                    <th className="py-2.5 px-3 text-right">Conv. Rate</th>
                    <th className="py-2.5 px-3 text-right">Days</th>
                    <th className="py-2.5 pl-3 pr-5">Top Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {comparisonRows.map((row) => (
                    <tr key={row.member.id} className="group hover:bg-[#f9fafc] transition-colors">
                      <td className="sticky left-0 z-10 bg-white group-hover:bg-[#f9fafc] py-2.5 pl-5 pr-3 transition-colors">
                        <p className="font-semibold text-slate-900">{row.member.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {row.member.role || 'Teammate'}
                        </p>
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                          row.netPoints < 0 ? 'text-[#c81e1e]' : 'text-[#0f2942]'
                        }`}
                      >
                        {fmtPts(row.netPoints)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        <span className="text-[#059669]">{fmtPts(row.positivePoints)}</span>
                        <span className="text-slate-300 mx-1">/</span>
                        <span className={row.negativePoints < 0 ? 'text-[#c81e1e]' : 'text-slate-400'}>
                          {fmtPts(row.negativePoints)}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-xs text-slate-700">
                        {fmtQty(row.interviewCount)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-xs text-slate-700">
                        {fmtQty(row.offerCount)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-xs font-semibold text-[#059669]">
                        {fmtQty(row.joinedCount)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-xs font-semibold text-[#d97706]">
                        {fmtQty(row.reviewCount)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        {row.conversionRate !== null ? (
                          <span className="font-semibold text-[#0f2942]">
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

      <CarryForwardInsightsSection
        selectedMonth={selectedMonth}
        settings={cfSettings}
        cfMembers={cfMembers}
        cfEntries={cfEntries}
        cfAlerts={cfAlerts}
        cfHolidays={cfHolidays}
        cfLoaded={cfLoaded}
        workspaceProfiles={workspaceProfiles}
        boardMembers={members}
        currentAccountId={currentAccountId}
        onOpenSheet={onOpenSheet}
      />
    </div>
  );
};
