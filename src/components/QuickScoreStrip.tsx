import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronUp,
  Flame,
  LogIn,
  Minus,
  Plus,
  SlidersHorizontal,
  Star,
  Target,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  ALL_STARTER_METRICS,
  BoardMember,
  BoardMetric,
  calculateItemizedBundle,
  CANDIDATE_SOURCES,
  GOOGLE_REVIEW_BONUS,
  RECRUITMENT_STAGES,
  RecruitmentStageDef,
  ScoreEntry,
  ScoringPolicy,
  VALIDATION_LIMITS,
} from '../types';
import {
  computeMemberStreak,
  computeMemberTodayPoints,
  computeNextBadgeHints,
  computeRankRivalHint,
  formatAbsPts,
  simulateRankPreview,
} from '../utils/engagement';
import { AnimatedNumber } from './AnimatedNumber';
import { BadgeMedallion } from './BadgeIcons';

interface QuickScoreStripProps {
  boardId: string;
  metrics: BoardMetric[];
  members: BoardMember[];
  entries: ScoreEntry[];
  selectedMonth: string;
  dailyTarget: number;
  scoringPolicy: ScoringPolicy;
  currentAccountId: string | null;
  currentUserName: string | null;
  isAdmin: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onRequireLogin: (reason: string) => void;
  onQuickLogBatch: (payload: {
    memberId: string;
    memberName: string;
    items: Array<{
      metricId: string;
      metricName: string;
      basePoints: number;
      multiplier: number;
      note: string;
    }>;
  }) => Promise<void>;
  onOpenCustomScore: (memberId?: string) => void;
  expandRequestSeq?: number;
}

const DRAFT_STORAGE_PREFIX = 'pointledger_quick_draft_v1:';

interface QuickScoreDraft {
  quantities: Record<string, string>;
  adminTargetId: string;
  candidateNote: string;
  updatedAt: number;
}

function getDraftStorageKey(boardId: string, accountId: string): string {
  return `${DRAFT_STORAGE_PREFIX}${boardId}:${accountId}`;
}

function hasAnyDraftContent(draft: {
  quantities?: Record<string, string>;
  candidateNote?: string;
}): boolean {
  const hasQty = Object.values(draft.quantities || {}).some((val) => {
    const n = Number(val);
    return Number.isFinite(n) && n > 0;
  });
  const hasNote = Boolean((draft.candidateNote || '').trim());
  return hasQty || hasNote;
}

export function hasQuickScoreDraft(boardId: string, accountId: string | null): boolean {
  if (!accountId) return false;
  try {
    const raw = localStorage.getItem(getDraftStorageKey(boardId, accountId));
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<QuickScoreDraft>;
    return hasAnyDraftContent(parsed);
  } catch {
    return false;
  }
}

function loadQuickScoreDraft(boardId: string, accountId: string | null): QuickScoreDraft | null {
  if (!accountId) return null;
  try {
    const raw = localStorage.getItem(getDraftStorageKey(boardId, accountId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<QuickScoreDraft>;
    if (!hasAnyDraftContent(parsed)) return null;
    return {
      quantities: parsed.quantities && typeof parsed.quantities === 'object' ? parsed.quantities : {},
      adminTargetId: typeof parsed.adminTargetId === 'string' ? parsed.adminTargetId : '',
      candidateNote: typeof parsed.candidateNote === 'string' ? parsed.candidateNote : '',
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

function clearQuickScoreDraft(boardId: string, accountId: string | null): void {
  if (!accountId) return;
  try {
    localStorage.removeItem(getDraftStorageKey(boardId, accountId));
  } catch {
    // Ignore storage errors
  }
}

function findMetricDef(
  def: RecruitmentStageDef,
  metrics: BoardMetric[]
): RecruitmentStageDef | null {
  const matched = metrics.find(
    (m) =>
      m.id === def.id ||
      m.name.trim().toLowerCase() === def.name.trim().toLowerCase()
  );
  return matched
    ? {
        id: matched.id,
        name: matched.name,
        points: Math.round(matched.defaultPoints * matched.multiplier * 100) / 100,
        description: matched.description || def.description,
      }
    : null;
}

export const QuickScoreStrip: React.FC<QuickScoreStripProps> = ({
  boardId,
  metrics,
  members,
  entries,
  selectedMonth,
  dailyTarget,
  scoringPolicy,
  currentAccountId,
  currentUserName,
  isAdmin,
  soundEnabled,
  onToggleSound,
  onRequireLogin,
  onQuickLogBatch,
  onOpenCustomScore,
  expandRequestSeq = 0,
}) => {
  const ownMemberId = currentAccountId ? `member-${currentAccountId}` : '';
  const [adminTargetId, setAdminTargetId] = useState<string>('');
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [candidateNote, setCandidateNote] = useState('');
  const [draftRestored, setDraftRestored] = useState(false);
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [flashMsg, setFlashMsg] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const stripRef = useRef<HTMLDivElement | null>(null);

  // Restore saved draft when board or signed-in account changes
  useEffect(() => {
    if (!currentAccountId) {
      setQuantities({});
      setAdminTargetId('');
      setCandidateNote('');
      setDraftRestored(false);
      setHydratedKey(null);
      return;
    }
    const key = getDraftStorageKey(boardId, currentAccountId);
    const saved = loadQuickScoreDraft(boardId, currentAccountId);
    if (saved) {
      setQuantities(saved.quantities);
      setAdminTargetId(saved.adminTargetId);
      setCandidateNote(saved.candidateNote);
      setDraftRestored(true);
    } else {
      setQuantities({});
      setAdminTargetId('');
      setCandidateNote('');
      setDraftRestored(false);
    }
    setHydratedKey(key);
  }, [boardId, currentAccountId]);

  // Auto-save draft whenever quantities, target, or note change
  useEffect(() => {
    if (!currentAccountId) return;
    const key = getDraftStorageKey(boardId, currentAccountId);
    if (hydratedKey !== key) return;
    if (hasAnyDraftContent({ quantities, candidateNote })) {
      try {
        const payload: QuickScoreDraft = {
          quantities,
          adminTargetId,
          candidateNote,
          updatedAt: Date.now(),
        };
        localStorage.setItem(key, JSON.stringify(payload));
      } catch {
        // Ignore storage errors
      }
    } else {
      clearQuickScoreDraft(boardId, currentAccountId);
      setDraftRestored(false);
    }
  }, [adminTargetId, boardId, candidateNote, currentAccountId, hydratedKey, quantities]);

  useEffect(() => {
    if (expandRequestSeq > 0) {
      setExpanded(true);
      requestAnimationFrame(() => {
        stripRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, [expandRequestSeq]);

  const effectiveMember = isAdmin
    ? members.find((m) => m.id === (adminTargetId || members[0]?.id)) || members[0]
    : members.find((m) => m.id === ownMemberId || m.linkedAccountId === currentAccountId);

  const activeStages = useMemo(
    () =>
      RECRUITMENT_STAGES.map((s) => findMetricDef(s, metrics)).filter(
        (item): item is RecruitmentStageDef => item !== null
      ),
    [metrics]
  );

  const activeSources = useMemo(
    () =>
      CANDIDATE_SOURCES.map((s) => findMetricDef(s, metrics)).filter(
        (item): item is RecruitmentStageDef => item !== null
      ),
    [metrics]
  );

  const activeGoogleReview = useMemo(
    () => findMetricDef(GOOGLE_REVIEW_BONUS, metrics),
    [metrics]
  );

  const customMetrics = useMemo(() => {
    const starterIds = new Set(ALL_STARTER_METRICS.map((d) => d.id));
    const starterNames = new Set(ALL_STARTER_METRICS.map((d) => d.name.trim().toLowerCase()));
    return metrics
      .filter(
        (m) =>
          !starterIds.has(m.id) &&
          !starterNames.has(m.name.trim().toLowerCase())
      )
      .map((m) => ({
        id: m.id,
        name: m.name,
        points: Math.round(m.defaultPoints * m.multiplier * 100) / 100,
        description: m.description,
      }));
  }, [metrics]);

  const bundle = useMemo(
    () =>
      calculateItemizedBundle({
        quantities,
        stages: activeStages,
        sources: [...activeSources, ...customMetrics],
        googleReview: activeGoogleReview,
        policy: scoringPolicy,
      }),
    [activeGoogleReview, activeSources, activeStages, customMetrics, quantities, scoringPolicy]
  );

  const safeDailyTarget =
    Number.isFinite(dailyTarget) && dailyTarget >= 1
      ? Math.round(dailyTarget)
      : VALIDATION_LIMITS.DEFAULT_DAILY_TARGET;

  const targetTodayPoints = useMemo(() => {
    if (!effectiveMember) return 0;
    return computeMemberTodayPoints(effectiveMember.id, entries);
  }, [effectiveMember, entries]);

  const targetStreak = useMemo(() => {
    if (!effectiveMember) return 0;
    return computeMemberStreak(effectiveMember.id, entries);
  }, [effectiveMember, entries]);

  const targetProgress = Math.max(0, Math.min(1, targetTodayPoints / safeDailyTarget));
  const ringRadius = 9;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - targetProgress);
  const hitTarget = targetTodayPoints >= safeDailyTarget;

  const rankRival = useMemo(() => {
    if (!effectiveMember) return null;
    return computeRankRivalHint({
      members,
      entries,
      metrics,
      monthKey: selectedMonth,
      memberId: effectiveMember.id,
    });
  }, [effectiveMember, entries, members, metrics, selectedMonth]);

  const nextBadge = useMemo(() => {
    if (!effectiveMember) return null;
    return computeNextBadgeHints(
      members,
      entries,
      selectedMonth,
      effectiveMember.id,
      1
    )[0] ?? null;
  }, [effectiveMember, entries, members, selectedMonth]);

  const rankPreview = useMemo(() => {
    if (!bundle.hasSelection || !effectiveMember || bundle.totalPoints === 0) return null;
    return simulateRankPreview({
      members,
      entries,
      monthKey: selectedMonth,
      memberId: effectiveMember.id,
      deltaPoints: bundle.totalPoints,
      addedEntryCount: bundle.lines.length,
    });
  }, [
    bundle.hasSelection,
    bundle.lines.length,
    bundle.totalPoints,
    effectiveMember,
    entries,
    members,
    selectedMonth,
  ]);

  const getQtyNum = (id: string): number => {
    const n = Number(quantities[id] ?? '0');
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  const setItemQty = (id: string, raw: string) => {
    setQuantities((prev) => ({ ...prev, [id]: raw }));
  };

  const stepItemQty = (id: string, delta: number) => {
    const current = getQtyNum(id);
    const next = Math.max(0, Math.min(100, Math.round((current + delta) * 100) / 100));
    setQuantities((prev) => ({ ...prev, [id]: next === 0 ? '' : String(next) }));
  };

  const applyStagePreset = (stageIds: string[]) => {
    setQuantities((prev) => {
      const next = { ...prev };
      for (const id of stageIds) {
        const cur = Number(next[id] ?? '0');
        if (!Number.isFinite(cur) || cur <= 0) {
          next[id] = '1';
        }
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentAccountId) {
      onRequireLogin('Enter your name and email to add your points.');
      return;
    }
    if (!bundle.hasSelection) return;
    if (!effectiveMember) {
      onOpenCustomScore();
      return;
    }

    const cleanNote = candidateNote.trim();
    setSubmitting(true);
    try {
      await onQuickLogBatch({
        memberId: effectiveMember.id,
        memberName: effectiveMember.name,
        items: bundle.lines.map((line) => ({
          metricId: line.id,
          metricName: line.name,
          basePoints: line.unitPoints,
          multiplier: line.quantity,
          note: cleanNote,
        })),
      });
      setFlashMsg(
        `${bundle.totalPoints >= 0 ? `+${bundle.totalPoints}` : bundle.totalPoints} pts logged for ${effectiveMember.name}`
      );
      setQuantities({});
      setCandidateNote('');
      setDraftRestored(false);
      clearQuickScoreDraft(boardId, currentAccountId);
      setExpanded(false);
      setTimeout(() => setFlashMsg(null), 3000);
    } finally {
      setSubmitting(false);
    }
  };

  // Ultra-slim bar when viewing publicly (not signed in) so Top 3 Podium stays front-and-center
  if (!currentAccountId) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#0F2942] text-white flex items-center justify-center shrink-0">
            <Zap className="w-3.5 h-3.5" />
          </div>
          <p className="text-xs text-slate-600 truncate">
            <span className="font-semibold text-slate-900">Score rules:</span>{' '}
            {metrics.length > 0
              ? metrics
                  .slice(0, 5)
                  .map((m) => {
                    const net = Math.round(m.defaultPoints * m.multiplier * 100) / 100;
                    return `${m.name.replace(/\s*Candidate$/i, '')} ${net >= 0 ? `+${net}` : net}`;
                  })
                  .join(' · ')
              : 'Sign in with your name and email to view and log points.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onRequireLogin('Enter your name and email to log your points.')}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#C81E1E] rounded-lg hover:bg-[#A61717] rk-press whitespace-nowrap shrink-0"
        >
          <LogIn className="w-3.5 h-3.5" />
          <span>Sign In to Add Points</span>
        </button>
      </div>
    );
  }

  const formatSigned = (val: number) => {
    const rounded = Math.round(val * 100) / 100;
    return rounded >= 0 ? `+${rounded}` : String(rounded);
  };

  const positiveCustomMetrics = customMetrics.filter((m) => m.points >= 0);
  const negativeCustomMetrics = customMetrics.filter((m) => m.points < 0);

  const allPositiveCards = [
    ...activeStages.map((stage) => ({
      item: stage,
      label: stage.name,
      showStar: false,
    })),
    ...activeSources.map((src) => ({
      item: src,
      label: src.name.replace(/\s*Candidate$/i, ''),
      showStar: false,
    })),
    ...(activeGoogleReview
      ? [{ item: activeGoogleReview, label: activeGoogleReview.name, showStar: true }]
      : []),
    ...positiveCustomMetrics.map((m) => ({
      item: m,
      label: m.name,
      showStar: false,
    })),
  ];

  const getCardFlexClass = (count: number): string => {
    if (count <= 1) return 'w-full';
    if (count === 2) return 'w-full sm:basis-[calc(50%-0.375rem)] sm:grow min-w-0';
    if (count === 3 || count === 5 || count === 6 || count === 9) {
      return 'w-full sm:basis-[calc(50%-0.375rem)] lg:basis-[calc(33.333%-0.5rem)] grow min-w-0';
    }
    return 'w-full sm:basis-[calc(50%-0.375rem)] lg:basis-[calc(25%-0.5rem)] grow min-w-0';
  };

  const renderCard = (
    item: RecruitmentStageDef,
    label: string,
    layoutClass: string,
    showStar = false
  ) => {
    const qty = getQtyNum(item.id);
    const active = qty > 0;
    const lineTotal = Math.round(item.points * qty * 100) / 100;
    const isNeg = item.points < 0;

    const borderClass = active
      ? isNeg
        ? 'border-[#C81E1E] bg-red-50/45'
        : 'border-emerald-600 bg-emerald-50/45'
      : isNeg
        ? 'border-red-200/80 bg-red-50/15 hover:border-red-300'
        : 'border-slate-200 bg-white hover:border-slate-300';

    const ptsColor = isNeg ? 'text-[#C81E1E]' : 'text-emerald-700';

    return (
      <div
        key={item.id}
        onClick={() => {
          if (qty === 0) setItemQty(item.id, '1');
        }}
        className={`${layoutClass} rounded-lg border px-2.5 py-2 rk-press flex items-center justify-between gap-1.5 cursor-pointer ${
          active ? 'shadow-xs' : ''
        } ${borderClass}`}
      >
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-slate-900 flex items-start gap-1 leading-snug">
            {showStar && <Star className={`w-3 h-3 text-amber-500 shrink-0 mt-0.5 ${active ? 'rk-pop-tick' : ''}`} />}
            <span className="break-words">{label}</span>
          </p>
          <p
            key={`${item.id}-${active ? lineTotal : 'idle'}`}
            className={`text-[11px] font-mono tabular-nums font-semibold mt-0.5 ${ptsColor} ${
              active ? 'rk-pop-tick inline-block' : ''
            }`}
          >
            {formatSigned(item.points)} pts{active ? ` · ${formatSigned(lineTotal)}` : ''}
          </p>
        </div>

        <div
          className="inline-flex items-center gap-0.5 sm:gap-1 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            aria-label={`Decrease ${label}`}
            onClick={() => stepItemQty(item.id, -1)}
            disabled={qty <= 0}
            className="w-7 h-7 flex items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:border-slate-300 disabled:opacity-35 rk-press"
          >
            <Minus className="w-3 h-3" />
          </button>
          <input
            type="number"
            step="any"
            min={0}
            max={VALIDATION_LIMITS.MAX_MULTIPLIER}
            aria-label={`${label} count`}
            value={quantities[item.id] ?? ''}
            placeholder="0"
            onChange={(e) => setItemQty(item.id, e.target.value)}
            className="w-9 h-7 text-center text-xs font-mono tabular-nums font-bold text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
          />
          <button
            type="button"
            aria-label={`Increase ${label}`}
            onClick={() => stepItemQty(item.id, 1)}
            className="w-7 h-7 flex items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:border-slate-300 rk-press"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      ref={stripRef}
      className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 sm:px-4 sm:py-3 scroll-mt-20"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#0F2942] text-white flex items-center justify-center shrink-0">
              <Zap className="w-3.5 h-3.5" />
            </div>
            <h2 className="text-sm font-semibold text-slate-900 truncate">
              {isAdmin ? 'Quick Score' : `Quick Score · ${currentUserName}`}
            </h2>
          </div>

          {effectiveMember && (
            <div
              className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 pl-0 sm:pl-2 sm:border-l sm:border-slate-200"
              aria-label="Daily target and streak"
            >
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums whitespace-nowrap">
                <svg
                  className="w-5 h-5 -rotate-90 shrink-0"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle
                    cx="12"
                    cy="12"
                    r={ringRadius}
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx="12"
                    cy="12"
                    r={ringRadius}
                    fill="none"
                    stroke={hitTarget ? '#059669' : '#0F2942'}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-[stroke-dashoffset,stroke] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                  />
                </svg>
                <span>
                  Today:{' '}
                  <strong className={hitTarget ? 'text-emerald-700' : 'text-slate-900'}>
                    <AnimatedNumber
                      value={targetTodayPoints}
                      formatter={(val) => {
                        const rounded = Math.round(val * 100) / 100;
                        if (rounded > 0) return formatAbsPts(rounded);
                        if (rounded < 0) return `-${formatAbsPts(rounded)}`;
                        return '0';
                      }}
                    />
                  </strong>
                  {' / '}
                  {safeDailyTarget} pts
                </span>
              </span>

              {targetStreak > 0 && (
                <span
                  className="inline-flex items-center gap-1 text-slate-700 font-medium whitespace-nowrap"
                  title="Consecutive positive days (Sundays and 2nd & 4th Saturdays skipped)"
                >
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <Flame className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {targetStreak}
                  </span>
                  <span>-day streak</span>
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isAdmin && members.length > 0 && (
            <select
              aria-label="Select teammate for quick score"
              value={effectiveMember?.id || ''}
              onChange={(e) => setAdminTargetId(e.target.value)}
              className="hidden sm:block max-w-44 px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  For: {m.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'Mute sound and haptics' : 'Turn on sound and haptics'}
            title={soundEnabled ? 'Sound & haptics on (tap to mute)' : 'Sound & haptics off (tap to enable)'}
            onClick={onToggleSound}
            className={`inline-flex items-center justify-center p-2 sm:p-1.5 rounded-lg border rk-press shrink-0 ${
              soundEnabled
                ? 'bg-[#0F2942] border-[#0F2942] text-white hover:bg-[#163A5F]'
                : 'bg-white border-slate-300 text-slate-500 hover:bg-slate-50 hover:text-slate-800'
            }`}
          >
            {soundEnabled ? (
              <Volume2 key="vol-on" className="w-3.5 h-3.5 rk-pop-tick" />
            ) : (
              <VolumeX key="vol-off" className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenCustomScore(effectiveMember?.id)}
            className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 rk-press whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Custom / −</span>
          </button>

          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-white rounded-lg rk-press whitespace-nowrap shrink-0 ${
              expanded
                ? 'bg-[#0F2942] hover:bg-[#163A5F]'
                : 'bg-[#C81E1E] hover:bg-[#A61717]'
            }`}
          >
            {expanded ? (
              <>
                <span>Hide</span>
                <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                <span>Add Score</span>
              </>
            )}
          </button>
        </div>
      </div>

      {flashMsg && (
        <div
          role="status"
          className="mt-2.5 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center gap-2 rk-collapse-in"
        >
          <Check className="w-4 h-4 shrink-0 rk-pop-tick" />
          <span>{flashMsg}</span>
        </div>
      )}

      {draftRestored && !flashMsg && (
        <div
          role="status"
          className="mt-2.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2"
        >
          <span>
            <strong>Draft restored</strong> — your unsaved scores are still here.
          </span>
          <div className="flex items-center gap-2">
            {!expanded && (
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className="font-semibold text-[#0F2942] hover:underline"
              >
                Open
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setQuantities({});
                setCandidateNote('');
                setDraftRestored(false);
                clearQuickScoreDraft(boardId, currentAccountId);
              }}
              className="font-medium text-amber-800 hover:text-amber-950 hover:underline"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <div
        className="rk-panel-collapse"
        data-open={expanded ? 'true' : 'false'}
        aria-hidden={!expanded}
      >
        <div className="rk-panel-collapse-inner">
          <div className="mt-3 pt-3 border-t border-slate-100 space-y-3">
            {(rankRival || nextBadge) && (
              <div
                aria-label="Personal rank rival and next badge"
                className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-x-4 gap-y-1.5 text-xs text-slate-600"
              >
                {rankRival && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                    <Target
                      className={`w-3.5 h-3.5 shrink-0 ${
                        rankRival.kind === 'leading'
                          ? 'text-emerald-600'
                          : rankRival.kind === 'tied_first'
                            ? 'text-amber-600'
                            : 'text-[#C81E1E]'
                      }`}
                    />
                    <span className="font-semibold text-slate-800 font-mono tabular-nums">
                      {rankRival.headline}
                    </span>
                    {rankRival.actionHint && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-slate-600">{rankRival.actionHint}</span>
                      </>
                    )}
                  </div>
                )}

                {nextBadge && (
                  <div className="flex items-center gap-1.5 min-w-0">
                    <BadgeMedallion badgeId={nextBadge.badgeId} size={18} />
                    <span className="text-slate-500 whitespace-nowrap">Next badge:</span>
                    <span className="font-semibold text-slate-900 whitespace-nowrap">
                      {nextBadge.label}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 truncate">
                      {nextBadge.actionText}
                    </span>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              {isAdmin && members.length > 0 && (
                <div className="sm:hidden">
            <select
              aria-label="Select teammate for quick score mobile"
              value={effectiveMember?.id || ''}
              onChange={(e) => setAdminTargetId(e.target.value)}
              className="w-full px-3 py-2 text-sm font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  Scoring for: {m.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {allPositiveCards.length > 0 && (
          <div className="flex flex-wrap items-start gap-2">
            {allPositiveCards.map(({ item, label, showStar }) =>
              renderCard(item, label, getCardFlexClass(allPositiveCards.length), showStar)
            )}
          </div>
        )}

        {negativeCustomMetrics.length > 0 && (
          <div className="flex flex-wrap items-start gap-2">
            {negativeCustomMetrics.map((m) =>
              renderCard(m, m.name, getCardFlexClass(negativeCustomMetrics.length))
            )}
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {activeStages.length >= 2 && (
              <button
                type="button"
                onClick={() => applyStagePreset([activeStages[0].id, activeStages[1].id])}
                className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md rk-press whitespace-nowrap"
              >
                +1 {activeStages[0].name.split(' ')[0]} &amp; {activeStages[1].name.split(' ')[0]}
              </button>
            )}
            {activeStages.length >= 1 && (
              <button
                type="button"
                onClick={() => applyStagePreset(activeStages.map((s) => s.id))}
                className="px-2.5 py-1 text-xs font-medium text-[#0F2942] bg-slate-100 hover:bg-slate-200 rounded-md rk-press whitespace-nowrap"
              >
                +1 All Stages
              </button>
            )}
            {bundle.hasSelection && (
              <button
                type="button"
                onClick={() => setQuantities({})}
                className="px-2 py-1 text-xs text-slate-500 hover:text-slate-800 rk-press"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.MAX_NOTE_LEN}
              value={candidateNote}
              onChange={(e) => setCandidateNote(e.target.value)}
              placeholder="Optional note (e.g. client / candidate)"
              aria-label="Optional note"
              className="sm:w-56 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
            />
            <button
              type="submit"
              disabled={submitting || !bundle.hasSelection}
              className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C81E1E] rounded-lg hover:bg-[#A61717] disabled:opacity-45 rk-press whitespace-nowrap shrink-0 ${
                bundle.hasSelection && !submitting ? 'shadow-xs' : ''
              }`}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span
                key={bundle.hasSelection ? `sel-${bundle.totalPoints}` : 'empty'}
                className={`tabular-nums ${bundle.hasSelection ? 'rk-pop-tick inline-block' : ''}`}
              >
                {submitting
                  ? 'Saving...'
                  : bundle.hasSelection
                    ? rankPreview?.buttonHint
                      ? `Save ${formatSigned(bundle.totalPoints)} pts · ${rankPreview.buttonHint}`
                      : `Add ${formatSigned(bundle.totalPoints)} pts`
                    : 'Tap or Enter Qty'}
              </span>
            </button>
          </div>
        </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
