import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Clock, Lock, Pencil, Search, Trash2 } from 'lucide-react';
import { BoardMember, ScoreEntry } from '../types';
import {
  formatMonthLabel,
  getCurrentMonthKey,
  shiftMonthKey,
  toMonthKey,
} from '../utils/dateUtils';
import { EA_DURATION, EA_EASE, EA_SPRING } from '../utils/motion';

interface ActivityFeedProps {
  entries: ScoreEntry[];
  members: BoardMember[];
  selectedMonth: string;
  onChangeMonth: (nextMonth: string) => void;
  currentAccountId: string | null;
  isAdmin: boolean;
  canDeleteEntries?: boolean;
  onEditEntry: (entry: ScoreEntry) => void;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onRequireLogin?: (reason: string) => void;
}

function formatDateTime(entry: ScoreEntry): { dateGroup: string; exactTime: string } {
  const ms = entry.createdAt?.toMillis?.() ?? Date.now();
  const dt = new Date(ms);
  const now = new Date();
  const todayStr = now.toDateString();
  const yestStr = new Date(now.getTime() - 86400000).toDateString();

  let dateGroup = dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  if (dt.toDateString() === todayStr) {
    dateGroup = `Today · ${dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  } else if (dt.toDateString() === yestStr) {
    dateGroup = `Yesterday · ${dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  }

  const exactTime = dt.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });

  return { dateGroup, exactTime };
}

function formatPoints(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const formatted = Number.isInteger(rounded) ? rounded.toLocaleString() : rounded.toFixed(1);
  return rounded >= 0 ? `+${formatted}` : formatted;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const ActivityFeed: React.FC<ActivityFeedProps> = ({
  entries,
  members,
  selectedMonth,
  onChangeMonth,
  currentAccountId,
  isAdmin,
  canDeleteEntries,
  onEditEntry,
  onDeleteEntry,
  onRequireLogin,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [memberFilter, setMemberFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [exitingIds, setExitingIds] = useState<Set<string>>(() => new Set());
  const [enteringIds, setEnteringIds] = useState<Set<string>>(() => new Set());
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const seenIdsRef = useRef<Set<string>>(new Set());
  const hydratedScopeRef = useRef<string | null>(null);
  const enterTimerRef = useRef<number | null>(null);
  const exitTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      if (enterTimerRef.current !== null) window.clearTimeout(enterTimerRef.current);
      exitTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const currentMonthKey = useMemo(() => getCurrentMonthKey(), []);
  const isViewingCurrentMonth = selectedMonth === currentMonthKey;

  const myMemberIdSet = useMemo(() => {
    if (!currentAccountId) return new Set<string>();
    const ids = new Set<string>([`member-${currentAccountId}`]);
    for (const m of members) {
      if (m.linkedAccountId === currentAccountId || m.id === `member-${currentAccountId}`) {
        ids.add(m.id);
      }
    }
    return ids;
  }, [currentAccountId, members]);

  const memberColorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) {
      map.set(m.id, m.avatarColor || '#0F2942');
    }
    return map;
  }, [members]);

  const scopedEntries = useMemo(() => {
    if (isAdmin) return entries;
    if (!currentAccountId) return [];
    return entries.filter(
      (entry) =>
        myMemberIdSet.has(entry.memberId) || entry.submittedByAccountId === currentAccountId
    );
  }, [currentAccountId, entries, isAdmin, myMemberIdSet]);

  const availableCategories = useMemo(() => {
    const names = new Set<string>();
    for (const entry of scopedEntries) {
      const ms = entry.createdAt?.toMillis?.() ?? Date.now();
      if (toMonthKey(ms) === selectedMonth) {
        names.add(entry.metricName);
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [scopedEntries, selectedMonth]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedEntries.filter((entry) => {
      const ms = entry.createdAt?.toMillis?.() ?? Date.now();
      if (toMonthKey(ms) !== selectedMonth) return false;
      if (isAdmin && memberFilter !== 'all' && entry.memberId !== memberFilter) return false;
      if (categoryFilter !== 'all' && entry.metricName !== categoryFilter) return false;
      if (!q) return true;
      return (
        entry.memberName.toLowerCase().includes(q) ||
        entry.metricName.toLowerCase().includes(q) ||
        entry.note.toLowerCase().includes(q) ||
        entry.submittedByName.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, isAdmin, memberFilter, scopedEntries, searchQuery, selectedMonth]);

  const groupedByDay = useMemo(() => {
    const groups: Array<{ label: string; items: ScoreEntry[]; dayTotal: number }> = [];
    const map = new Map<string, { label: string; items: ScoreEntry[]; dayTotal: number }>();

    for (const entry of filtered) {
      const { dateGroup } = formatDateTime(entry);
      let grp = map.get(dateGroup);
      if (!grp) {
        grp = { label: dateGroup, items: [], dayTotal: 0 };
        map.set(dateGroup, grp);
        groups.push(grp);
      }
      grp.items.push(entry);
      grp.dayTotal += entry.totalPoints;
    }

    return groups;
  }, [filtered]);

  const scopeKey = `${selectedMonth}|${isAdmin ? 'admin' : currentAccountId ?? 'anon'}`;

  // Track seen entry IDs silently on initial load / month switch;
  // animate only genuine new entries arriving afterward.
  useEffect(() => {
    const currentIds = filtered.map((e) => e.id);
    if (hydratedScopeRef.current !== scopeKey) {
      hydratedScopeRef.current = scopeKey;
      seenIdsRef.current = new Set(currentIds);
      setEnteringIds(new Set());
      setExitingIds(new Set());
      setDeleteError(null);
      return;
    }

    const added: string[] = [];
    for (const id of currentIds) {
      if (!seenIdsRef.current.has(id)) {
        seenIdsRef.current.add(id);
        added.push(id);
      }
    }

    if (added.length > 0) {
      setEnteringIds((prev) => {
        const next = new Set(prev);
        added.forEach((id) => next.add(id));
        return next;
      });
      if (enterTimerRef.current !== null) {
        window.clearTimeout(enterTimerRef.current);
      }
      enterTimerRef.current = window.setTimeout(() => {
        enterTimerRef.current = null;
        setEnteringIds(new Set());
      }, 360);
    }
  }, [filtered, scopeKey]);

  const handleDelete = async (entryId: string) => {
    setDeleteError(null);
    setDeletingId(entryId);
    setExitingIds((prev) => {
      const next = new Set(prev);
      next.add(entryId);
      return next;
    });

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!prefersReduced) {
      await new Promise<void>((resolve) => {
        const t = window.setTimeout(resolve, 220);
        exitTimersRef.current.push(t);
      });
    }

    try {
      await onDeleteEntry(entryId);
      setExitingIds((prev) => {
        const next = new Set(prev);
        next.delete(entryId);
        return next;
      });
    } catch (err) {
      // Roll back the collapse smoothly so failed deletes never vanish silently
      setExitingIds((prev) => {
        const next = new Set(prev);
        next.delete(entryId);
        return next;
      });
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete entry.');
    } finally {
      setDeletingId(null);
    }
  };

  const canDeleteAny = canDeleteEntries ?? isAdmin;

  const isOwnEntry = (entry: ScoreEntry): boolean => {
    if (!currentAccountId) return false;
    return (
      entry.memberId === `member-${currentAccountId}` &&
      entry.submittedByAccountId === currentAccountId
    );
  };

  const canModifyEntry = (entry: ScoreEntry): boolean => {
    if (!currentAccountId) return false;
    if (isAdmin) return true;
    return isOwnEntry(entry);
  };

  const canDeleteEntry = (entry: ScoreEntry): boolean => {
    if (!currentAccountId) return false;
    if (canDeleteAny) return true;
    return isOwnEntry(entry);
  };

  return (
    <div className="space-y-5">
      {/* Executive Arcade Filter Toolbar */}
      <div className="ea-card rounded-2xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <div className="inline-flex items-center gap-1 bg-[var(--color-ea-surface)] border border-[var(--color-ea-border)] rounded-xl p-1">
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                aria-label="Previous month"
                onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, -1))}
                className="p-1.5 text-slate-600 rounded-lg hover:bg-white hover:text-[var(--color-ea-navy)] hover:shadow-xs transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </motion.button>
              <span className="px-2.5 text-sm font-bold text-[var(--color-ea-navy)] font-display min-w-36 text-center whitespace-nowrap">
                {formatMonthLabel(selectedMonth)}
              </span>
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                aria-label="Next month"
                onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, 1))}
                className="p-1.5 text-slate-600 rounded-lg hover:bg-white hover:text-[var(--color-ea-navy)] hover:shadow-xs transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </motion.button>
            </div>
            {!isViewingCurrentMonth && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => onChangeMonth(currentMonthKey)}
                className="px-3 py-2 text-xs font-semibold text-[var(--color-ea-navy)] bg-[var(--color-ea-navy-soft)] border border-[var(--color-ea-navy)]/15 rounded-xl hover:bg-slate-200/70 whitespace-nowrap transition-colors"
              >
                Current Month
              </motion.button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by teammate, rule, or note..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-[var(--color-ea-surface)] border border-[var(--color-ea-border)] rounded-xl text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-ea-navy)]/25 focus:border-[var(--color-ea-navy)]/50 transition-colors"
              />
            </div>

            <div className={isAdmin ? 'grid grid-cols-2 sm:flex items-center gap-2' : 'flex items-center gap-2'}>
              <select
                aria-label="Filter activity by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full sm:w-auto px-3 py-2 text-xs font-semibold text-slate-700 bg-[var(--color-ea-surface)] border border-[var(--color-ea-border)] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-ea-navy)]/25"
              >
                <option value="all">All Categories</option>
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              {isAdmin && (
                <select
                  aria-label="Filter activity by teammate"
                  value={memberFilter}
                  onChange={(e) => setMemberFilter(e.target.value)}
                  className="w-full sm:w-auto px-3 py-2 text-xs font-semibold text-slate-700 bg-[var(--color-ea-surface)] border border-[var(--color-ea-border)] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-ea-navy)]/25"
                >
                  <option value="all">All Teammates</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        </div>

        {/* Quick Source / Category Pills with layoutId */}
        {availableCategories.length > 0 && (
          <div
            role="group"
            aria-label="Quick category filter"
            className="flex items-center gap-1 p-1 pr-2 sm:pr-1 sm:flex-wrap bg-[var(--color-ea-silver-soft)] border border-[var(--color-ea-border)] rounded-xl overflow-x-auto sm:overflow-visible max-w-full ea-scroll"
          >
            {['all', ...availableCategories].map((cat) => {
              const active = categoryFilter === cat;
              const label = cat === 'all' ? 'All Updates' : cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`relative px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    active ? 'text-[var(--color-ea-navy)]' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="ea-activity-category-pill"
                      transition={EA_SPRING.snap}
                      className="absolute inset-0 bg-white rounded-lg shadow-xs border border-[var(--color-ea-border)]/70"
                    />
                  )}
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!isAdmin && currentAccountId && (
        <p className="text-xs text-slate-500 px-1 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>Showing only your score activity. Only Admin can view the full team log.</span>
        </p>
      )}

      <AnimatePresence>
        {deleteError && (
          <motion.div
            role="alert"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
            className="px-4 py-2.5 rounded-xl bg-[var(--color-ea-crimson-soft)] border border-red-200 text-xs font-medium text-red-800"
          >
            {deleteError}
          </motion.div>
        )}
      </AnimatePresence>

      {!isAdmin && !currentAccountId ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="ea-card rounded-2xl p-10 sm:p-12 text-center space-y-3"
        >
          <div className="w-12 h-12 rounded-2xl bg-[var(--color-ea-navy-soft)] border border-[var(--color-ea-navy)]/15 flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5 text-[var(--color-ea-navy)]" />
          </div>
          <div>
            <h3 className="text-base font-bold font-display text-[var(--color-ea-navy)]">
              Sign in to view your activity log
            </h3>
            <p className="text-sm text-slate-600 mt-1">
              Each teammate sees only their own entries. Admin can view the full team log.
            </p>
          </div>
          {onRequireLogin && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onRequireLogin('Sign in to view your personal score activity log.')}
              className="inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-[var(--color-ea-navy)] rounded-xl hover:bg-[var(--color-ea-navy-hover)] transition-colors"
            >
              Sign In
            </motion.button>
          )}
        </motion.div>
      ) : groupedByDay.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="ea-card rounded-2xl p-10 sm:p-12 text-center space-y-2.5"
        >
          <div className="w-12 h-12 rounded-2xl bg-[var(--color-ea-silver-soft)] border border-[var(--color-ea-border)] flex items-center justify-center mx-auto">
            <Clock className="w-5 h-5 text-slate-400" />
          </div>
          <h3 className="text-base font-bold font-display text-slate-900">
            No {isAdmin ? '' : 'personal '}score activity in {formatMonthLabel(selectedMonth)}
          </h3>
          <p className="text-sm text-slate-600 mt-1">
            {isAdmin
              ? 'Point updates logged in this month will appear here grouped by day with exact timestamps.'
              : 'Your logged score updates for this month will appear here grouped by day.'}
          </p>
        </motion.div>
      ) : (
        <div className="space-y-6">
          <AnimatePresence initial={false}>
            {groupedByDay.map((group) => {
              const isDayPos = group.dayTotal >= 0;
              return (
                <motion.section
                  key={group.label}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: EA_DURATION.standard, ease: EA_EASE }}
                  className="space-y-2.5"
                >
                  {/* Timeline Day Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[var(--color-ea-navy)] ring-4 ring-[var(--color-ea-navy-soft)]" />
                      <h3 className="text-xs font-bold font-display text-[var(--color-ea-navy)]">
                        {group.label}
                      </h3>
                    </div>
                    <div className="inline-flex items-center gap-2 text-[11px] font-mono tabular-nums">
                      <span className="text-slate-500">
                        {group.items.length} {group.items.length === 1 ? 'update' : 'updates'}
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border font-bold ${
                          isDayPos
                            ? 'bg-[var(--color-ea-emerald-soft)] border-emerald-200/80 text-[var(--color-ea-emerald)]'
                            : 'bg-[var(--color-ea-crimson-soft)] border-red-200/80 text-[var(--color-ea-crimson)]'
                        }`}
                      >
                        {formatPoints(group.dayTotal)} pts
                      </span>
                    </div>
                  </div>

                  <div className="ea-card rounded-2xl overflow-hidden">
                    {/* Mobile Activity Cards */}
                    <div className="sm:hidden">
                      {group.items.map((entry, idx) => {
                        const { exactTime } = formatDateTime(entry);
                        const canEdit = canModifyEntry(entry);
                        const canDelete = canDeleteEntry(entry);
                        const isExiting = exitingIds.has(entry.id);
                        const isEntering = enteringIds.has(entry.id);
                        const avatarColor = memberColorMap.get(entry.memberId) ?? '#0F2942';
                        const isPos = entry.totalPoints >= 0;
                        return (
                          <div
                            key={entry.id}
                            data-exiting={isExiting ? 'true' : 'false'}
                            className={`rk-feed-collapse ${isEntering ? 'rk-feed-enter' : ''}`}
                          >
                            <div className="rk-feed-collapse-inner">
                              <div className={`p-3.5 space-y-2 ${idx > 0 ? 'border-t border-[var(--color-ea-border)]/75' : ''}`}>
                                <div className="flex items-start justify-between gap-2.5">
                                  <div className="flex items-start gap-2.5 min-w-0">
                                    <span
                                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-bold text-white shrink-0 shadow-xs mt-0.5"
                                      style={{ backgroundColor: avatarColor }}
                                    >
                                      {getInitials(entry.memberName)}
                                    </span>
                                    <div className="min-w-0 space-y-1">
                                      <p className="text-sm font-bold text-slate-900 truncate leading-tight">
                                        {entry.memberName}
                                      </p>
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[var(--color-ea-surface)] border border-[var(--color-ea-border)] text-[11px] font-semibold text-slate-700 max-w-full truncate">
                                        {entry.metricName}
                                      </span>
                                    </div>
                                  </div>
                                  <span
                                    className={`inline-flex items-center px-2 py-0.5 rounded-md border font-mono tabular-nums text-xs font-bold shrink-0 ${
                                      isPos
                                        ? 'bg-[var(--color-ea-emerald-soft)] border-emerald-200/80 text-[var(--color-ea-emerald)]'
                                        : 'bg-[var(--color-ea-crimson-soft)] border-red-200/80 text-[var(--color-ea-crimson)]'
                                    }`}
                                  >
                                    {formatPoints(entry.totalPoints)} pts
                                  </span>
                                </div>

                                {entry.note && (
                                  <p className="text-xs text-slate-600 break-words pl-10.5">{entry.note}</p>
                                )}

                                <div className="flex items-center justify-between gap-2 pt-0.5 pl-10.5 text-[11px] text-slate-500">
                                  <span className="truncate font-mono tabular-nums">
                                    {entry.basePoints} × {entry.multiplier}x · {exactTime} · by{' '}
                                    {entry.submittedByName}
                                  </span>
                                  {(canEdit || canDelete) && (
                                    <div className="inline-flex items-center gap-1 shrink-0">
                                      {canEdit && (
                                        <motion.button
                                          type="button"
                                          whileTap={{ scale: 0.9 }}
                                          aria-label="Edit score entry"
                                          disabled={isExiting}
                                          onClick={() => onEditEntry(entry)}
                                          className="p-2 text-slate-500 hover:text-[var(--color-ea-navy)] bg-[var(--color-ea-surface)] border border-[var(--color-ea-border)] rounded-lg disabled:opacity-50"
                                        >
                                          <Pencil className="w-3.5 h-3.5" />
                                        </motion.button>
                                      )}
                                      {canDelete && (
                                        <motion.button
                                          type="button"
                                          whileTap={{ scale: 0.9 }}
                                          aria-label="Delete score entry"
                                          disabled={deletingId === entry.id || isExiting}
                                          onClick={() => handleDelete(entry.id)}
                                          className="p-2 text-slate-500 hover:text-[var(--color-ea-crimson)] bg-[var(--color-ea-surface)] border border-[var(--color-ea-border)] rounded-lg disabled:opacity-50"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </motion.button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop Activity Table (grid-backed so delete collapses smoothly at 60fps) */}
                    <div className="hidden sm:block overflow-x-auto ea-scroll">
                      <div className="min-w-[640px]">
                        <div className="grid grid-cols-[minmax(140px,1.25fr)_minmax(170px,2fr)_84px_minmax(100px,1fr)_140px] md:grid-cols-[minmax(148px,1.25fr)_minmax(185px,2fr)_88px_84px_minmax(104px,1fr)_148px] items-center border-b border-[var(--color-ea-border)] bg-[var(--color-ea-surface)] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          <div className="py-2.5 pl-5 pr-3">Teammate</div>
                          <div className="py-2.5 px-3">Source &amp; Note</div>
                          <div className="py-2.5 px-3 hidden md:block">Calc</div>
                          <div className="py-2.5 px-3 text-right">Delta</div>
                          <div className="py-2.5 px-3">Logged By</div>
                          <div className="py-2.5 pl-3 pr-5 text-right">Updated At</div>
                        </div>

                        <div className="text-sm">
                          {group.items.map((entry, idx) => {
                            const { exactTime } = formatDateTime(entry);
                            const canEdit = canModifyEntry(entry);
                            const canDelete = canDeleteEntry(entry);
                            const isExiting = exitingIds.has(entry.id);
                            const isEntering = enteringIds.has(entry.id);
                            const avatarColor = memberColorMap.get(entry.memberId) ?? '#0F2942';
                            const isPos = entry.totalPoints >= 0;
                            return (
                              <div
                                key={entry.id}
                                data-exiting={isExiting ? 'true' : 'false'}
                                className={`rk-feed-collapse ${isEntering ? 'rk-feed-enter' : ''}`}
                              >
                                <div className="rk-feed-collapse-inner">
                                  <div
                                    className={`grid grid-cols-[minmax(140px,1.25fr)_minmax(170px,2fr)_84px_minmax(100px,1fr)_140px] md:grid-cols-[minmax(148px,1.25fr)_minmax(185px,2fr)_88px_84px_minmax(104px,1fr)_148px] items-center hover:bg-[var(--color-ea-navy-soft)]/35 transition-colors ${
                                      idx > 0 ? 'border-t border-[var(--color-ea-border)]/70' : ''
                                    }`}
                                  >
                                    <div className="py-3 pl-5 pr-3 flex items-center gap-2.5 min-w-0">
                                      <span
                                        className="w-7.5 h-7.5 rounded-lg flex items-center justify-center text-[11px] font-bold text-white shrink-0 shadow-xs"
                                        style={{ backgroundColor: avatarColor }}
                                      >
                                        {getInitials(entry.memberName)}
                                      </span>
                                      <span className="font-semibold text-slate-900 truncate">
                                        {entry.memberName}
                                      </span>
                                    </div>
                                    <div className="py-3 px-3 min-w-0 space-y-1">
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[var(--color-ea-surface)] border border-[var(--color-ea-border)] text-xs font-semibold text-slate-800 max-w-full truncate">
                                        {entry.metricName}
                                      </span>
                                      <p className="text-[11px] font-mono tabular-nums text-slate-400 md:hidden">
                                        {entry.basePoints} × {entry.multiplier}x
                                      </p>
                                      {entry.note && (
                                        <p className="text-xs text-slate-500 truncate">
                                          {entry.note}
                                        </p>
                                      )}
                                    </div>
                                    <div className="py-3 px-3 font-mono tabular-nums text-xs text-slate-500 hidden md:block whitespace-nowrap">
                                      {entry.basePoints} × {entry.multiplier}x
                                    </div>
                                    <div className="py-3 px-3 text-right whitespace-nowrap">
                                      <span
                                        className={`inline-flex items-center px-2 py-0.5 rounded-md border font-mono tabular-nums text-xs font-bold ${
                                          isPos
                                            ? 'bg-[var(--color-ea-emerald-soft)] border-emerald-200/80 text-[var(--color-ea-emerald)]'
                                            : 'bg-[var(--color-ea-crimson-soft)] border-red-200/80 text-[var(--color-ea-crimson)]'
                                        }`}
                                      >
                                        {formatPoints(entry.totalPoints)}
                                      </span>
                                    </div>
                                    <div className="py-3 px-3 text-xs text-slate-600 truncate">
                                      {entry.submittedByName}
                                    </div>
                                    <div className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                                      <div className="inline-flex items-center justify-end gap-1">
                                        <span className="text-xs font-mono tabular-nums text-slate-500 mr-1">
                                          {exactTime}
                                        </span>
                                        {(canEdit || canDelete) && (
                                          <>
                                            {canEdit && (
                                              <motion.button
                                                type="button"
                                                whileTap={{ scale: 0.9 }}
                                                aria-label="Edit score entry"
                                                disabled={isExiting}
                                                onClick={() => onEditEntry(entry)}
                                                className="p-1.5 text-slate-400 hover:text-[var(--color-ea-navy)] hover:bg-[var(--color-ea-navy-soft)] rounded-lg transition-colors disabled:opacity-50"
                                              >
                                                <Pencil className="w-3.5 h-3.5" />
                                              </motion.button>
                                            )}
                                            {canDelete && (
                                              <motion.button
                                                type="button"
                                                whileTap={{ scale: 0.9 }}
                                                aria-label="Delete score entry"
                                                disabled={deletingId === entry.id || isExiting}
                                                onClick={() => handleDelete(entry.id)}
                                                className="p-1.5 text-slate-400 hover:text-[var(--color-ea-crimson)] hover:bg-[var(--color-ea-crimson-soft)] rounded-lg transition-colors disabled:opacity-50"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                              </motion.button>
                                            )}
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.section>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};
