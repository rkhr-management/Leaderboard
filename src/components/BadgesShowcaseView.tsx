import React, { useEffect, useMemo, useState } from 'react';
import { Award, Check, ChevronLeft, ChevronRight, Circle, Crown, ShieldCheck, Trophy, Users, X } from 'lucide-react';
import { BoardMember, ScoreEntry } from '../types';
import {
  formatMonthLabel,
  formatShortMonthLabel,
  getCurrentMonthKey,
  shiftMonthKey,
} from '../utils/dateUtils';
import {
  BadgeCategory,
  BadgeShowcaseItem,
  computeBadgeShowcaseData,
} from '../utils/engagement';
import { computeMonthlyHallOfFame } from '../utils/trophies';
import { BadgeMedallion } from './BadgeIcons';
import { HallOfFamePanel } from './TrophyShowcasePanels';

interface BadgesShowcaseViewProps {
  members: BoardMember[];
  entries: ScoreEntry[];
  loading: boolean;
  selectedMonth: string;
  onChangeMonth: (nextMonth: string) => void;
  currentAccountId: string | null;
  onRequireLogin?: (reason: string) => void;
}

type CategoryFilter = 'all' | BadgeCategory;

const FILTER_OPTIONS: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'all', label: 'All Badges' },
  { id: 'placements', label: 'Placements & Sources' },
  { id: 'momentum', label: 'Momentum' },
  { id: 'milestones', label: 'Milestones' },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

type ShowcaseView = 'badges' | 'hall_of_fame';

export const BadgesShowcaseView: React.FC<BadgesShowcaseViewProps> = ({
  members,
  entries,
  loading,
  selectedMonth,
  onChangeMonth,
  currentAccountId,
  onRequireLogin,
}) => {
  const [view, setView] = useState<ShowcaseView>('badges');
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [selectedBadgeId, setSelectedBadgeId] = useState<string | null>(null);

  const currentMonthKey = useMemo(() => getCurrentMonthKey(), []);
  const isViewingCurrentMonth = selectedMonth === currentMonthKey;

  const currentMemberId = useMemo(() => {
    if (!currentAccountId) return null;
    const matched = members.find(
      (m) => m.linkedAccountId === currentAccountId || m.id === `member-${currentAccountId}`
    );
    return matched?.id ?? null;
  }, [currentAccountId, members]);

  const showcase = useMemo(
    () => computeBadgeShowcaseData(members, entries, selectedMonth, currentMemberId),
    [members, entries, selectedMonth, currentMemberId]
  );

  const hallOfFame = useMemo(
    () => computeMonthlyHallOfFame(members, entries, currentMonthKey),
    [members, entries, currentMonthKey]
  );

  const visibleItems = useMemo(() => {
    if (filter === 'all') return showcase.items;
    return showcase.items.filter((item) => item.catalog.category === filter);
  }, [filter, showcase.items]);

  const inspectedItem: BadgeShowcaseItem | null = useMemo(() => {
    if (!selectedBadgeId) return null;
    return showcase.items.find((item) => item.catalog.id === selectedBadgeId) ?? null;
  }, [selectedBadgeId, showcase.items]);

  const myEarnedCount = useMemo(() => {
    if (!currentMemberId) return 0;
    return showcase.items.filter((item) => item.isHeldByCurrentUser).length;
  }, [currentMemberId, showcase.items]);

  useEffect(() => {
    if (!inspectedItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedBadgeId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectedItem]);

  return (
    <div className="space-y-5">
      {/* Compact Header & Month Switcher */}
      <div className="bg-[#0F2942] text-white rounded-xl p-4 sm:px-5 sm:py-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-300 font-medium truncate">
              RK HR Management · Trophy Room
            </p>
            <h1 className="text-lg sm:text-xl font-bold font-display tracking-tight text-white flex items-center gap-2">
              {view === 'hall_of_fame' ? (
                <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
              ) : (
                <Award className="w-5 h-5 text-amber-400 shrink-0" />
              )}
              <span>
                {view === 'badges' ? 'Badge Showcase' : 'Monthly Hall of Fame'}
              </span>
            </h1>
            <p className="text-xs text-slate-300/90 mt-0.5">
              {view === 'badges'
                ? 'Every badge, who currently holds it, and how to earn it. Competitive badges go to the sole leader only.'
                : 'Permanent trophy shelf preserving the Top 3 champions of every completed month.'}
            </p>
          </div>

          {view === 'badges' && (
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-1.5 bg-[#163A5F] border border-white/15 rounded-lg p-1">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, -1))}
                  className="p-1.5 text-slate-200 hover:text-white rounded-md hover:bg-white/10 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 text-xs font-bold text-white min-w-28 text-center whitespace-nowrap">
                  {formatMonthLabel(selectedMonth)}
                </span>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, 1))}
                  className="p-1.5 text-slate-200 hover:text-white rounded-md hover:bg-white/10 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              {!isViewingCurrentMonth && (
                <button
                  type="button"
                  onClick={() => onChangeMonth(currentMonthKey)}
                  className="px-2.5 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg transition-colors whitespace-nowrap"
                >
                  Current
                </button>
              )}
            </div>
          )}
        </div>

        {/* Clean 2-tab Trophy Room switcher */}
        <div
          role="group"
          aria-label="Trophy room section"
          className="inline-flex items-center gap-1 p-1 bg-[#163A5F] border border-white/15 rounded-lg max-w-full overflow-x-auto"
        >
          {[
            { id: 'badges' as ShowcaseView, label: 'Badges' },
            {
              id: 'hall_of_fame' as ShowcaseView,
              label: hallOfFame.length > 0 ? `Hall of Fame (${hallOfFame.length})` : 'Hall of Fame',
            },
          ].map((tab) => {
            const active = view === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setView(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-[#0F2942] shadow-xs'
                    : 'text-slate-200 hover:text-white hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {view === 'hall_of_fame' ? (
        <HallOfFamePanel
          hallOfFame={hallOfFame}
          loading={loading}
          onSelectMonth={(mk) => {
            onChangeMonth(mk);
            setView('badges');
          }}
        />
      ) : (
        <>
      {/* Summary Strip + Category Filter */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600">
          <span className="font-mono tabular-nums font-bold text-slate-900">
            {loading ? '—' : `${showcase.claimedCount} of ${showcase.items.length} claimed`}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono tabular-nums">
            {loading ? '—' : `${showcase.tiedCount} tied`}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono tabular-nums">
            {loading ? '—' : `${showcase.openCount} open`}
          </span>
          {currentMemberId && !loading && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-semibold text-[#0F2942] font-mono tabular-nums">
                You hold {myEarnedCount}
              </span>
            </>
          )}
        </div>

        <div
          role="group"
          aria-label="Filter badges by category"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md rk-press whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-[#0F2942] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sign-in prompt line for personal progress */}
      {!loading && !currentAccountId && onRequireLogin && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
          <p className="text-slate-600">
            Sign in with your name and email to track your personal progress toward each badge in{' '}
            <span className="font-semibold text-slate-900">
              {formatShortMonthLabel(selectedMonth)}
            </span>
            .
          </p>
          <button
            type="button"
            onClick={() => onRequireLogin('Enter your name and email to track your badge progress.')}
            className="text-xs font-semibold text-[#C81E1E] hover:text-[#A61717] whitespace-nowrap self-start sm:self-auto"
          >
            Sign In →
          </button>
        </div>
      )}

      {/* Badge Medallion Gallery Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              className="bg-white border border-slate-200 rounded-xl p-5 flex items-start gap-4"
            >
              <div className="w-15 h-15 rounded-full bg-slate-100 animate-pulse shrink-0" />
              <div className="flex-1 space-y-2.5">
                <div className="w-28 h-4 bg-slate-100 rounded animate-pulse" />
                <div className="w-full h-3 bg-slate-100 rounded animate-pulse" />
                <div className="w-3/4 h-3 bg-slate-100 rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleItems.map((item, idx) => {
            const { catalog, status, statusLine, personalHint, isHeldByCurrentUser } = item;
            const isMuted = status === 'open';
            const statusColor =
              status === 'claimed'
                ? 'text-emerald-700'
                : status === 'tied'
                  ? 'text-amber-700'
                  : 'text-slate-500';

            return (
              <button
                key={catalog.id}
                type="button"
                onClick={() => setSelectedBadgeId(catalog.id)}
                style={{ ['--rk-delay' as string]: `${Math.min(idx * 35, 210)}ms` }}
                className={`group text-left bg-white border rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4 rk-card-lift rk-stagger-in rk-press hover:border-[#0F2942] focus:outline-none focus:ring-2 focus:ring-[#0F2942]/30 ${
                  isHeldByCurrentUser ? 'border-emerald-300' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <BadgeMedallion
                    badgeId={catalog.id}
                    size={60}
                    muted={isMuted}
                    className="transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105 group-hover:-rotate-3"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-bold text-slate-900 font-display leading-tight truncate">
                        {catalog.label}
                      </h2>
                      <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                        {catalog.isMilestone ? 'Milestone' : 'Sole Leader'}
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-slate-500">
                      {catalog.categoryLabel} · {catalog.minLabel}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed pt-0.5">
                      {catalog.howToEarn}
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5 pt-3 border-t border-slate-100 w-full">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className={`font-semibold truncate font-mono tabular-nums ${statusColor}`}>
                      {statusLine}
                    </span>
                    <span className="text-[11px] font-semibold text-[#0F2942] shrink-0 transition-transform duration-150 group-hover:translate-x-0.5">
                      Details →
                    </span>
                  </div>

                  {personalHint && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
                        {personalHint}
                      </p>
                      {item.currentUserProgressRatio !== null && (
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full w-full rk-bar-race ${
                              isHeldByCurrentUser ? 'bg-emerald-600' : 'bg-[#0F2942]'
                            }`}
                            style={{
                              transform: `scaleX(${Math.max(
                                0,
                                Math.min(1, item.currentUserProgressRatio)
                              )})`,
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* Badge Detail Inspector Drawer / Modal */}
      {inspectedItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="badge-detail-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 rk-backdrop-in"
          onClick={() => setSelectedBadgeId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl p-5 sm:p-6 pb-safe space-y-5 shadow-xl rk-modal-in"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <BadgeMedallion
                  badgeId={inspectedItem.catalog.id}
                  size={64}
                  muted={inspectedItem.status === 'open'}
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-500">
                    {inspectedItem.catalog.categoryLabel} ·{' '}
                    {inspectedItem.catalog.isMilestone ? 'Everyone qualifies' : 'Sole leader only'}
                  </p>
                  <h2
                    id="badge-detail-title"
                    className="text-lg font-bold font-display text-slate-900 leading-tight"
                  >
                    {inspectedItem.catalog.label}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {formatMonthLabel(selectedMonth)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close badge details"
                onClick={() => setSelectedBadgeId(null)}
                className="p-2 -mr-1 -mt-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5 border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold text-slate-900">How to Earn</p>
              <p className="text-sm text-slate-600 leading-relaxed">
                {inspectedItem.catalog.howToEarn}
              </p>
              <p className="text-xs text-slate-500 pt-0.5">
                Minimum requirement: <span className="font-mono font-semibold text-slate-700">{inspectedItem.catalog.minLabel}</span>
                {!inspectedItem.catalog.isMilestone && ' · Ties stay open until one teammate pulls ahead'}
              </p>
              {inspectedItem.stageChecklist && (
                <div className="pt-2.5 grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1.5">
                  {inspectedItem.stageChecklist.map((stage) => (
                    <span
                      key={stage.label}
                      className={`inline-flex items-center gap-1.5 text-xs ${
                        stage.done
                          ? 'text-emerald-700 font-semibold'
                          : 'text-slate-500'
                      }`}
                    >
                      {stage.done ? (
                        <Check className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 shrink-0 text-slate-300" />
                      )}
                      <span className="truncate">{stage.label}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Current Holder / Tie Banner */}
            <div className="border-t border-slate-100 pt-4 space-y-2">
              <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                {inspectedItem.catalog.isMilestone ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                ) : inspectedItem.status === 'claimed' ? (
                  <Crown className="w-3.5 h-3.5 text-amber-500" />
                ) : (
                  <Users className="w-3.5 h-3.5 text-slate-500" />
                )}
                <span>Current Status</span>
              </p>

              {inspectedItem.status === 'open' ? (
                <p className="text-sm text-slate-600">
                  No teammate qualifies yet for {formatShortMonthLabel(selectedMonth)}. Hit{' '}
                  <span className="font-mono font-semibold text-slate-900">
                    {inspectedItem.catalog.minLabel}
                  </span>{' '}
                  to claim it.
                </p>
              ) : inspectedItem.status === 'tied' ? (
                <div className="space-y-1.5">
                  <p className="text-sm font-semibold text-amber-700 font-mono tabular-nums">
                    {inspectedItem.statusLine}
                  </p>
                  <p className="text-xs text-slate-600">
                    Tied teammates: {inspectedItem.tiedLeaders.map((t) => t.memberName).join(', ')}.
                    Nobody wears the badge until one person takes the sole lead.
                  </p>
                </div>
              ) : inspectedItem.soleLeader ? (
                <div className="flex items-center justify-between gap-3 py-2 px-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
                      style={{ backgroundColor: inspectedItem.soleLeader.avatarColor }}
                    >
                      {getInitials(inspectedItem.soleLeader.memberName)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {inspectedItem.soleLeader.memberName}
                      </p>
                      {inspectedItem.soleLeader.detail && (
                        <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {inspectedItem.soleLeader.detail}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="text-sm font-bold font-mono tabular-nums text-emerald-700 shrink-0">
                    {inspectedItem.soleLeader.formattedValue}
                  </span>
                </div>
              ) : (
                <p className="text-sm font-semibold text-emerald-700">
                  {inspectedItem.statusLine}
                </p>
              )}
            </div>

            {/* Top 3 Positive Contenders (No private notes or negative entries) */}
            <div className="border-t border-slate-100 pt-4 space-y-2.5">
              <p className="text-xs font-semibold text-slate-900">
                {inspectedItem.catalog.isMilestone
                  ? 'Qualifying Teammates (Top 3)'
                  : 'Top Contenders'}
              </p>

              {inspectedItem.topContenders.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  No positive activity recorded for this badge yet this month.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {(() => {
                    const maxVal = Math.max(
                      ...inspectedItem.topContenders.map((c) => c.value),
                      inspectedItem.catalog.minValue || 1,
                      1
                    );
                    return inspectedItem.topContenders.map((contender, idx) => {
                      const isSelf = Boolean(
                        currentMemberId && contender.memberId === currentMemberId
                      );
                      const isLeader = idx === 0 && inspectedItem.status === 'claimed';
                      const barRatio = Math.max(0.04, Math.min(1, contender.value / maxVal));
                      return (
                        <div
                          key={contender.memberId}
                          className={`px-3 py-2.5 space-y-1.5 ${
                            isSelf ? 'bg-slate-50' : 'bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="font-mono tabular-nums text-xs font-bold text-slate-400 w-5 shrink-0">
                                #{idx + 1}
                              </span>
                              <span
                                className="w-7 h-7 rounded-md flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                                style={{ backgroundColor: contender.avatarColor }}
                              >
                                {getInitials(contender.memberName)}
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-900 truncate">
                                  {contender.memberName}
                                  {isSelf && (
                                    <span className="text-[#C81E1E] font-medium"> · You</span>
                                  )}
                                </p>
                                {contender.detail && (
                                  <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                                    {contender.detail}
                                  </p>
                                )}
                              </div>
                            </div>
                            <span className="text-xs font-bold font-mono tabular-nums text-slate-900 shrink-0">
                              {contender.formattedValue}
                            </span>
                          </div>
                          <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden ml-7 max-w-[calc(100%-1.75rem)]">
                            <div
                              className={`h-full w-full rk-bar-race ${
                                isLeader
                                  ? 'bg-emerald-600'
                                  : idx === 0
                                    ? 'bg-amber-500'
                                    : 'bg-[#0F2942]/75'
                              }`}
                              style={{ transform: `scaleX(${barRatio})` }}
                            />
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              )}

              {inspectedItem.personalHint && (
                <p className="text-xs text-slate-500 font-mono tabular-nums pt-1">
                  {inspectedItem.personalHint}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
