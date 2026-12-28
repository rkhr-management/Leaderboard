import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Award, Check, ChevronLeft, ChevronRight, Circle, Crown, Lock, ShieldCheck, Trophy, Users, X } from 'lucide-react';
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
import { EA_DURATION, EA_EASE, EA_SPRING } from '../utils/motion';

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
      {/* Executive Arcade Trophy Room Header & Month Switcher */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#0f2942] via-[#133252] to-[#0c2136] text-white rounded-2xl border border-[#1e3a5f] ea-shadow-float p-4 sm:px-6 sm:py-5 space-y-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-12 w-48 h-48 rounded-full bg-amber-400/12 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/50 to-transparent"
        />

        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-amber-300/90 font-semibold truncate">
              RK HR Management · Trophy Room
            </p>
            <h1 className="text-lg sm:text-xl font-bold font-display tracking-tight text-white flex items-center gap-2.5 mt-0.5">
              <span className="w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center shrink-0">
                {view === 'hall_of_fame' ? (
                  <Trophy className="w-4.5 h-4.5 text-amber-400" />
                ) : (
                  <Award className="w-4.5 h-4.5 text-amber-400" />
                )}
              </span>
              <span>
                {view === 'badges' ? 'Badge Showcase' : 'Monthly Hall of Fame'}
              </span>
            </h1>
            <p className="text-xs text-slate-300/90 mt-1 max-w-2xl leading-relaxed">
              {view === 'badges'
                ? 'Every badge, who currently holds it, and how to earn it. Competitive badges go to the sole leader only.'
                : 'Permanent trophy shelf preserving the Top 3 champions of every completed month.'}
            </p>
          </div>

          {view === 'badges' && (
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-1 bg-white/10 border border-white/15 rounded-xl p-1 backdrop-blur-xs">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  aria-label="Previous month"
                  onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, -1))}
                  className="p-1.5 text-slate-200 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </motion.button>
                <span className="px-2 text-xs font-bold text-white min-w-28 text-center whitespace-nowrap font-display">
                  {formatMonthLabel(selectedMonth)}
                </span>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  aria-label="Next month"
                  onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, 1))}
                  className="p-1.5 text-slate-200 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </motion.button>
              </div>
              {!isViewingCurrentMonth && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => onChangeMonth(currentMonthKey)}
                  className="px-3 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition-colors whitespace-nowrap"
                >
                  Current
                </motion.button>
              )}
            </div>
          )}
        </div>

        {/* Clean 2-tab Trophy Room switcher with layoutId indicator */}
        <div
          role="group"
          aria-label="Trophy room section"
          className="relative inline-flex items-center gap-1 p-1 bg-white/10 border border-white/15 rounded-xl max-w-full overflow-x-auto"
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
                className={`relative px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'text-[var(--color-ea-navy)]' : 'text-slate-200 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="ea-trophy-room-tab"
                    transition={EA_SPRING.snap}
                    className="absolute inset-0 bg-white rounded-lg shadow-xs"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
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
          {/* Summary Strip + Animated Category Filter */}
          <div className="ea-card rounded-2xl px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--color-ea-emerald-soft)] border border-emerald-200/80 font-mono tabular-nums font-bold text-[var(--color-ea-emerald)]">
                {loading ? '—' : `${showcase.claimedCount}/${showcase.items.length} claimed`}
              </span>
              <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[var(--color-ea-gold-soft)] border border-amber-200/80 font-mono tabular-nums font-semibold text-amber-800">
                {loading ? '—' : `${showcase.tiedCount} tied`}
              </span>
              <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[var(--color-ea-silver-soft)] border border-[var(--color-ea-border)] font-mono tabular-nums font-medium text-slate-600">
                {loading ? '—' : `${showcase.openCount} open`}
              </span>
              {currentMemberId && !loading && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[var(--color-ea-navy-soft)] border border-[var(--color-ea-navy)]/15 font-semibold text-[var(--color-ea-navy)] font-mono tabular-nums">
                  You hold {myEarnedCount}
                </span>
              )}
            </div>

            <div
              role="group"
              aria-label="Filter badges by category"
              className="flex items-center gap-1 p-1 bg-[var(--color-ea-silver-soft)] border border-[var(--color-ea-border)] rounded-xl overflow-x-auto max-w-full ea-scroll"
            >
              {FILTER_OPTIONS.map((opt) => {
                const active = filter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFilter(opt.id)}
                    className={`relative px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                      active ? 'text-[var(--color-ea-navy)]' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="ea-badge-category-pill"
                        transition={EA_SPRING.snap}
                        className="absolute inset-0 bg-white rounded-lg shadow-xs border border-[var(--color-ea-border)]/70"
                      />
                    )}
                    <span className="relative z-10">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sign-in prompt line for personal progress */}
          {!loading && !currentAccountId && onRequireLogin && (
            <div className="ea-card-elevated rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <p className="text-slate-600">
                Sign in with your name and email to track your personal progress toward each badge in{' '}
                <span className="font-semibold text-[var(--color-ea-navy)]">
                  {formatShortMonthLabel(selectedMonth)}
                </span>
                .
              </p>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => onRequireLogin('Enter your name and email to track your badge progress.')}
                className="text-xs font-semibold text-[var(--color-ea-crimson)] hover:text-[#a61717] whitespace-nowrap self-start sm:self-auto"
              >
                Sign In →
              </motion.button>
            </div>
          )}

          {/* Badge Medallion Gallery Grid */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((idx) => (
                <div
                  key={idx}
                  className="ea-card rounded-2xl p-5 flex items-start gap-4"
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
            <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
              {visibleItems.map((item, idx) => {
                const { catalog, status, statusLine, personalHint, isHeldByCurrentUser } = item;
                const isLocked = status === 'open';
                const isClaimed = status === 'claimed';
                const isTied = status === 'tied';

                const cardSurface = isHeldByCurrentUser
                  ? 'ea-card-interactive border-emerald-300 bg-gradient-to-br from-emerald-50/55 via-white to-white'
                  : isClaimed
                    ? 'ea-card-interactive bg-white'
                    : isTied
                      ? 'ea-card-interactive border-amber-200/90 bg-gradient-to-br from-amber-50/40 via-white to-white'
                      : 'ea-card-elevated border-dashed border-[var(--color-ea-border-strong)] hover:border-[var(--color-ea-navy)]/40 hover:bg-white transition-colors';

                const statusBadgeClass = isClaimed
                  ? 'bg-[var(--color-ea-emerald-soft)] text-[var(--color-ea-emerald)] border-emerald-200/80'
                  : isTied
                    ? 'bg-[var(--color-ea-gold-soft)] text-amber-800 border-amber-200/80'
                    : 'bg-[var(--color-ea-silver-soft)] text-slate-500 border-[var(--color-ea-border)]';

                const progressRatio =
                  item.currentUserProgressRatio !== null
                    ? Math.max(0, Math.min(1, item.currentUserProgressRatio))
                    : null;

                return (
                  <motion.button
                    key={catalog.id}
                    type="button"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: EA_DURATION.standard,
                      delay: Math.min(idx * EA_DURATION.staggerStep, 0.2),
                      ease: EA_EASE,
                    }}
                    whileTap={{ scale: 0.985 }}
                    onClick={() => setSelectedBadgeId(catalog.id)}
                    className={`group relative overflow-hidden text-left rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 focus:outline-none focus:ring-2 focus:ring-[var(--color-ea-navy)]/30 ${cardSurface}`}
                  >
                    {/* Subtle unlocked sheen accent line */}
                    {isHeldByCurrentUser && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400"
                      />
                    )}
                    {!isHeldByCurrentUser && isTied && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-amber-300 via-amber-400 to-orange-300"
                      />
                    )}

                    <div className="flex items-start gap-3.5 w-full">
                      <div className="relative shrink-0">
                        <BadgeMedallion
                          badgeId={catalog.id}
                          size={60}
                          muted={isLocked}
                          className={`transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105 group-hover:-rotate-3 ${
                            isLocked ? 'opacity-70 grayscale-[0.3]' : ''
                          }`}
                        />
                        {isLocked && (
                          <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-white border border-[var(--color-ea-border-strong)] flex items-center justify-center text-slate-400 shadow-xs">
                            <Lock className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                          <h2
                            className={`text-sm font-bold font-display leading-snug ${
                              isLocked ? 'text-slate-600' : 'text-slate-900'
                            }`}
                          >
                            {catalog.label}
                          </h2>
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[var(--color-ea-surface)] border border-[var(--color-ea-border)] text-[10px] font-semibold text-slate-500 whitespace-nowrap shrink-0">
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

                    <div className="space-y-2.5 pt-3 border-t border-[var(--color-ea-border)]/80 w-full">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md border font-semibold font-mono tabular-nums text-[11px] leading-snug ${statusBadgeClass}`}
                        >
                          {statusLine}
                        </span>
                        <span className="text-[11px] font-semibold text-[var(--color-ea-navy)] shrink-0 ml-auto transition-transform duration-150 group-hover:translate-x-0.5">
                          Details →
                        </span>
                      </div>

                      {personalHint && (
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[11px] text-slate-500 font-mono tabular-nums leading-snug">
                              {personalHint}
                            </p>
                            {progressRatio !== null && (
                              <span className="text-[10px] font-mono tabular-nums font-semibold text-slate-500 shrink-0">
                                {Math.round(progressRatio * 100)}%
                              </span>
                            )}
                          </div>
                          {progressRatio !== null && (
                            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                              <motion.div
                                initial={{ scaleX: 0 }}
                                animate={{ scaleX: progressRatio }}
                                transition={{ duration: 0.35, ease: EA_EASE }}
                                className={`h-full w-full origin-left rounded-full ${
                                  isHeldByCurrentUser
                                    ? 'bg-[var(--color-ea-emerald)]'
                                    : progressRatio >= 0.7
                                      ? 'bg-[var(--color-ea-gold)]'
                                      : 'bg-[var(--color-ea-navy)]'
                                }`}
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Badge Detail Inspector Drawer / Modal */}
      <AnimatePresence>
        {inspectedItem && (
          <motion.div
            key="badge-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="badge-detail-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 backdrop-blur-[2px]"
            onClick={() => setSelectedBadgeId(null)}
          >
            <motion.div
              key={inspectedItem.catalog.id}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{
                opacity: 0,
                y: 12,
                scale: 0.97,
                transition: { duration: EA_DURATION.micro, ease: EA_EASE },
              }}
              transition={EA_SPRING.drawer}
              onClick={(e) => e.stopPropagation()}
              className="ea-card ea-shadow-float ea-scroll w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] space-y-5"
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
                      className="text-lg font-bold font-display text-[var(--color-ea-navy)] leading-tight"
                    >
                      {inspectedItem.catalog.label}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {formatMonthLabel(selectedMonth)}
                    </p>
                  </div>
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  aria-label="Close badge details"
                  onClick={() => setSelectedBadgeId(null)}
                  className="p-2 -mr-1 -mt-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <X className="w-4 h-4" />
                </motion.button>
              </div>

              <div className="space-y-2 border-t border-[var(--color-ea-border)] pt-4">
                <p className="text-xs font-semibold text-[var(--color-ea-navy)]">How to Earn</p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {inspectedItem.catalog.howToEarn}
                </p>
                <p className="text-xs text-slate-500 pt-0.5">
                  Minimum requirement:{' '}
                  <span className="font-mono font-semibold text-slate-800">
                    {inspectedItem.catalog.minLabel}
                  </span>
                  {!inspectedItem.catalog.isMilestone && ' · Ties stay open until one teammate pulls ahead'}
                </p>
                {inspectedItem.stageChecklist && (
                  <div className="pt-2.5 grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-2">
                    {inspectedItem.stageChecklist.map((stage) => (
                      <span
                        key={stage.label}
                        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs ${
                          stage.done
                            ? 'bg-[var(--color-ea-emerald-soft)] border-emerald-200 text-[var(--color-ea-emerald)] font-semibold'
                            : 'bg-[var(--color-ea-surface)] border-[var(--color-ea-border)] text-slate-500'
                        }`}
                      >
                        {stage.done ? (
                          <Check className="w-3.5 h-3.5 shrink-0" />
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
              <div className="border-t border-[var(--color-ea-border)] pt-4 space-y-2">
                <p className="text-xs font-semibold text-[var(--color-ea-navy)] flex items-center gap-1.5">
                  {inspectedItem.catalog.isMilestone ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-ea-emerald)]" />
                  ) : inspectedItem.status === 'claimed' ? (
                    <Crown className="w-3.5 h-3.5 text-[var(--color-ea-gold)]" />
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
                  <div className="p-3 rounded-xl bg-[var(--color-ea-gold-soft)]/70 border border-amber-200 space-y-1">
                    <p className="text-sm font-semibold text-amber-800 font-mono tabular-nums">
                      {inspectedItem.statusLine}
                    </p>
                    <p className="text-xs text-amber-900/80">
                      Tied teammates: {inspectedItem.tiedLeaders.map((t) => t.memberName).join(', ')}.
                      Nobody wears the badge until one person takes the sole lead.
                    </p>
                  </div>
                ) : inspectedItem.soleLeader ? (
                  <div className="flex items-center justify-between gap-3 py-2.5 px-3 bg-[var(--color-ea-emerald-soft)]/60 border border-emerald-200 rounded-xl">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0 shadow-xs"
                        style={{ backgroundColor: inspectedItem.soleLeader.avatarColor }}
                      >
                        {getInitials(inspectedItem.soleLeader.memberName)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {inspectedItem.soleLeader.memberName}
                        </p>
                        {inspectedItem.soleLeader.detail && (
                          <p className="text-[11px] text-slate-600 font-mono tabular-nums">
                            {inspectedItem.soleLeader.detail}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="text-sm font-bold font-mono tabular-nums text-[var(--color-ea-emerald)] shrink-0">
                      {inspectedItem.soleLeader.formattedValue}
                    </span>
                  </div>
                ) : (
                  <p className="text-sm font-semibold text-[var(--color-ea-emerald)]">
                    {inspectedItem.statusLine}
                  </p>
                )}
              </div>

              {/* Top 3 Positive Contenders */}
              <div className="border-t border-[var(--color-ea-border)] pt-4 space-y-2.5">
                <p className="text-xs font-semibold text-[var(--color-ea-navy)]">
                  {inspectedItem.catalog.isMilestone
                    ? 'Qualifying Teammates (Top 3)'
                    : 'Top Contenders'}
                </p>

                {inspectedItem.topContenders.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    No positive activity recorded for this badge yet this month.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--color-ea-border)]/80 border border-[var(--color-ea-border)] rounded-xl overflow-hidden">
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
                            className={`px-3.5 py-2.5 space-y-1.5 ${
                              isSelf ? 'bg-[var(--color-ea-navy-soft)]/50' : 'bg-white'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="font-mono tabular-nums text-xs font-bold text-slate-400 w-5 shrink-0">
                                  #{idx + 1}
                                </span>
                                <span
                                  className="w-7 h-7 rounded-md flex items-center justify-center text-[11px] font-bold text-white shrink-0 shadow-xs"
                                  style={{ backgroundColor: contender.avatarColor }}
                                >
                                  {getInitials(contender.memberName)}
                                </span>
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-slate-900 truncate">
                                    {contender.memberName}
                                    {isSelf && (
                                      <span className="text-[var(--color-ea-crimson)] font-semibold"> · You</span>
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
                            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden ml-7 max-w-[calc(100%-1.75rem)]">
                              <motion.div
                                initial={{ scaleX: 0 }}
                                animate={{ scaleX: barRatio }}
                                transition={{ duration: 0.35, delay: idx * EA_DURATION.staggerStep, ease: EA_EASE }}
                                className={`h-full w-full origin-left rounded-full ${
                                  isLeader
                                    ? 'bg-[var(--color-ea-emerald)]'
                                    : idx === 0
                                      ? 'bg-[var(--color-ea-gold)]'
                                      : 'bg-[var(--color-ea-navy)]/75'
                                }`}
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
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
