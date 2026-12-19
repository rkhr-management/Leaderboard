import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Lock, Pencil, Search, Trash2 } from 'lucide-react';
import { BoardMember, ScoreEntry } from '../types';
import {
  formatMonthLabel,
  getCurrentMonthKey,
  shiftMonthKey,
  toMonthKey,
} from '../utils/dateUtils';

interface ActivityFeedProps {
  entries: ScoreEntry[];
  members: BoardMember[];
  selectedMonth: string;
  onChangeMonth: (nextMonth: string) => void;
  currentAccountId: string | null;
  isAdmin: boolean;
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

export const ActivityFeed: React.FC<ActivityFeedProps> = ({
  entries,
  members,
  selectedMonth,
  onChangeMonth,
  currentAccountId,
  isAdmin,
  onEditEntry,
  onDeleteEntry,
  onRequireLogin,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [memberFilter, setMemberFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);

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

  const handleDelete = async (entryId: string) => {
    setDeletingId(entryId);
    try {
      await onDeleteEntry(entryId);
    } finally {
      setDeletingId(null);
    }
  };

  const canModifyEntry = (entry: ScoreEntry): boolean => {
    if (!currentAccountId) return false;
    if (isAdmin) return true;
    return (
      entry.memberId === `member-${currentAccountId}` &&
      entry.submittedByAccountId === currentAccountId
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, -1))}
            className="p-2 text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-2 text-sm font-bold text-slate-900 min-w-36 text-center">
            {formatMonthLabel(selectedMonth)}
          </span>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, 1))}
            className="p-2 text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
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

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by teammate, rule, or note..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
            />
          </div>

          <div className={isAdmin ? 'grid grid-cols-2 sm:flex items-center gap-2.5' : 'flex items-center gap-2.5'}>
            <select
              aria-label="Filter activity by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full sm:w-auto px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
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
                className="w-full sm:w-auto px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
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

      {!isAdmin && currentAccountId && (
        <p className="text-xs text-slate-500 px-1 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>Showing only your score activity. Only Admin can view the full team log.</span>
        </p>
      )}

      {!isAdmin && !currentAccountId ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 sm:p-12 text-center space-y-3">
          <Lock className="w-8 h-8 text-slate-300 mx-auto" />
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Sign in to view your activity log
            </h3>
            <p className="text-sm text-slate-600 mt-1">
              Each teammate sees only their own entries. Admin can view the full team log.
            </p>
          </div>
          {onRequireLogin && (
            <button
              type="button"
              onClick={() => onRequireLogin('Sign in to view your personal score activity log.')}
              className="inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-[#0F2942] rounded-lg hover:bg-[#163A5F] transition-colors"
            >
              Sign In
            </button>
          )}
        </div>
      ) : groupedByDay.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 sm:p-12 text-center">
          <Clock className="w-8 h-8 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900">
            No {isAdmin ? '' : 'personal '}score activity in {formatMonthLabel(selectedMonth)}
          </h3>
          <p className="text-sm text-slate-600 mt-1">
            {isAdmin
              ? 'Point updates logged in this month will appear here grouped by day with exact timestamps.'
              : 'Your logged score updates for this month will appear here grouped by day.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByDay.map((group) => (
            <section key={group.label} className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <h3 className="text-xs font-semibold text-slate-700">{group.label}</h3>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  Day total: {formatPoints(group.dayTotal)} pts · {group.items.length} updates
                </span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                {/* Mobile Activity Cards */}
                <div className="sm:hidden divide-y divide-slate-100">
                  {group.items.map((entry) => {
                    const { exactTime } = formatDateTime(entry);
                    const canEdit = canModifyEntry(entry);
                    return (
                      <div key={entry.id} className="p-3.5 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {entry.memberName}
                            </p>
                            <p className="text-xs font-medium text-slate-700 truncate">
                              {entry.metricName}
                            </p>
                          </div>
                          <span
                            className={`font-mono tabular-nums text-sm font-bold shrink-0 ${
                              entry.totalPoints >= 0 ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {formatPoints(entry.totalPoints)} pts
                          </span>
                        </div>

                        {entry.note && (
                          <p className="text-xs text-slate-600 break-words">{entry.note}</p>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] text-slate-500">
                          <span className="truncate font-mono tabular-nums">
                            {entry.basePoints} × {entry.multiplier}x · {exactTime} · by{' '}
                            {entry.submittedByName}
                          </span>
                          {canEdit && (
                            <div className="inline-flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                aria-label="Edit score entry"
                                onClick={() => onEditEntry(entry)}
                                className="p-2 text-slate-500 hover:text-[#0F2942] bg-slate-50 rounded-md"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Delete score entry"
                                disabled={deletingId === entry.id}
                                onClick={() => handleDelete(entry.id)}
                                className="p-2 text-slate-500 hover:text-red-700 bg-slate-50 rounded-md disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Activity Table */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                        <th className="py-2.5 pl-5 pr-3">Teammate</th>
                        <th className="py-2.5 px-3">Category &amp; Note</th>
                        <th className="py-2.5 px-3 hidden md:table-cell">Calculation</th>
                        <th className="py-2.5 px-3 text-right">Points</th>
                        <th className="py-2.5 px-3 hidden sm:table-cell">Logged By</th>
                        <th className="py-2.5 pl-3 pr-5 text-right w-36">Updated At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {group.items.map((entry) => {
                        const { exactTime } = formatDateTime(entry);
                        const canEdit = canModifyEntry(entry);
                        return (
                          <tr key={entry.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-2.5 pl-5 pr-3 font-medium text-slate-900 whitespace-nowrap">
                              {entry.memberName}
                            </td>
                            <td className="py-2.5 px-3 max-w-xs">
                              <p className="font-medium text-slate-800 truncate">
                                {entry.metricName}
                              </p>
                              <p className="text-[11px] font-mono tabular-nums text-slate-400 md:hidden mt-0.5">
                                {entry.basePoints} × {entry.multiplier}x
                              </p>
                              {entry.note && (
                                <p className="text-xs text-slate-500 truncate mt-0.5">
                                  {entry.note}
                                </p>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-slate-500 hidden md:table-cell whitespace-nowrap">
                              {entry.basePoints} × {entry.multiplier}x
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                                entry.totalPoints >= 0 ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              {formatPoints(entry.totalPoints)}
                            </td>
                            <td className="py-2.5 px-3 text-xs text-slate-600 hidden sm:table-cell whitespace-nowrap">
                              {entry.submittedByName}
                            </td>
                            <td className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <span className="text-xs font-mono tabular-nums text-slate-500 mr-1">
                                  {exactTime}
                                </span>
                                {canEdit && (
                                  <>
                                    <button
                                      type="button"
                                      aria-label="Edit score entry"
                                      onClick={() => onEditEntry(entry)}
                                      className="p-1.5 text-slate-400 hover:text-[#0F2942] rounded transition-colors"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label="Delete score entry"
                                      disabled={deletingId === entry.id}
                                      onClick={() => handleDelete(entry.id)}
                                      className="p-1.5 text-slate-400 hover:text-red-700 rounded transition-colors disabled:opacity-50"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
