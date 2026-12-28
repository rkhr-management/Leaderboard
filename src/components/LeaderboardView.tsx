import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpDown,
  Award,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Flame,
  Pencil,
  Plus,
  Search,
  Share2,
  Swords,
  Trash2,
  TrendingUp,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import {
  BoardMember,
  LeaderboardMode,
  LeaderboardRow,
  ScoreEntry,
  SortMode,
  TimeframeFilter,
  VALIDATION_LIMITS,
} from '../types';
import {
  formatDateKeyLabel,
  formatMonthLabel,
  formatShortMonthLabel,
  formatUpdatedTimestamp,
  getCurrentMonthKey,
  shiftMonthKey,
  toDateKey,
  toMonthKey,
} from '../utils/dateUtils';
import {
  BadgeId,
  buildStandupSummaryText,
  computeBadgesByMember,
  computeMemberStreak,
  computeRisingStar,
  computeWeeklyMatchup,
  computeWeeklyMiniSprints,
  formatSignedPts,
  ScoreReplayPayload,
} from '../utils/engagement';
import {
  computeLeaderboardKpiStats,
  computeProgressPct,
  getPodiumOrder,
} from '../utils/leaderboardStats';
import { EA_DURATION, EA_EASE, EA_SPRING } from '../utils/motion';
import { AnimatedNumber } from './AnimatedNumber';
import { DrawerBadgeList, InlineBadgeIcons } from './BadgeIcons';
import { ScoreReplayCard } from './ScoreReplayCard';

interface LeaderboardViewProps {
  boardName?: string;
  boardDescription?: string;
  boardLoading?: boolean;
  boardSwitcherSlot?: React.ReactNode;
  shareUrl?: string;
  members: BoardMember[];
  entries: ScoreEntry[];
  loading: boolean;
  selectedMonth: string;
  onChangeMonth: (nextMonth: string) => void;
  currentAccountId: string | null;
  isAdmin: boolean;
  canDeleteEntries?: boolean;
  canManageTeam?: boolean;
  isCurrentUserOnBoard: boolean;
  onJoinBoard: () => Promise<void>;
  onQuickAddScore: (memberId?: string) => void;
  onEditEntry: (entry: ScoreEntry) => void;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onDeleteMember: (memberId: string) => Promise<void>;
  onOpenAddMember: () => void;
  onRequireLogin?: (reason: string) => void;
  quickScoreSlot?: React.ReactNode;
  activeReplay?: ScoreReplayPayload | null;
  onClearReplay?: () => void;
  onNavigateToBadges?: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatPoints(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? rounded.toLocaleString() : rounded.toFixed(1);
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  boardName,
  boardDescription,
  boardLoading,
  boardSwitcherSlot,
  shareUrl,
  members,
  entries,
  loading,
  selectedMonth,
  onChangeMonth,
  currentAccountId,
  isAdmin,
  canDeleteEntries,
  canManageTeam,
  isCurrentUserOnBoard,
  onJoinBoard,
  onQuickAddScore,
  onEditEntry,
  onDeleteEntry,
  onDeleteMember,
  onOpenAddMember,
  onRequireLogin,
  quickScoreSlot,
  activeReplay = null,
  onClearReplay,
  onNavigateToBadges,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [timeframe, setTimeframe] = useState<TimeframeFilter>('month');
  const [sortMode, setSortMode] = useState<SortMode>('points_desc');
  const [viewMode, setViewMode] = useState<LeaderboardMode>('overall');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [confirmRemoveRowId, setConfirmRemoveRowId] = useState<string | null>(null);
  const [confirmRemoveMember, setConfirmRemoveMember] = useState(false);
  const [removingMember, setRemovingMember] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [standupCopied, setStandupCopied] = useState<'idle' | 'copied' | 'error'>('idle');

  const [replayPhase, setReplayPhase] = useState<'holding' | 'counting' | 'sliding' | 'settled' | null>(null);
  const podiumSectionRef = useRef<HTMLElement | null>(null);
  const rankingsSectionRef = useRef<HTMLDivElement | null>(null);
  const desktopRowRefs = useRef<Map<string, HTMLElement>>(new Map());
  const mobileCardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const standupTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (standupTimerRef.current !== null) {
        window.clearTimeout(standupTimerRef.current);
        standupTimerRef.current = null;
      }
    };
  }, []);

  const isSignedIn = Boolean(currentAccountId);
  const currentMonthKey = useMemo(() => getCurrentMonthKey(), []);
  const isViewingCurrentMonth = selectedMonth === currentMonthKey;
  const todayKey = useMemo(() => toDateKey(Date.now()), []);
  const yesterdayKey = useMemo(() => toDateKey(Date.now() - 86400000), []);

  useEffect(() => {
    if (!isViewingCurrentMonth && timeframe === 'today') {
      setTimeframe('month');
    }
  }, [isViewingCurrentMonth, timeframe]);

  const monthEntries = useMemo(() => {
    return entries.filter((entry) => {
      const ms = entry.createdAt?.toMillis?.() ?? Date.now();
      return toMonthKey(ms) === selectedMonth;
    });
  }, [entries, selectedMonth]);

  const badgesByMember = useMemo(
    () => computeBadgesByMember(members, entries, selectedMonth),
    [members, entries, selectedMonth]
  );

  // Weekly Mini-Sprint spans Mon–Sat across ALL loaded entries (cross-month safe, skips Sundays)
  const weeklySprint = useMemo(
    () => computeWeeklyMiniSprints(members, entries),
    [members, entries]
  );

  const risingStar = useMemo(
    () => computeRisingStar(members, entries),
    [members, entries]
  );

  const risingStarKey =
    risingStar.member?.memberId ??
    (risingStar.tiedNames.length > 0 ? `tied-${risingStar.tiedNames.join(',')}` : 'open');
  const [risingStarSwap, setRisingStarSwap] = useState<{
    key: string;
    calm: boolean;
    seq: number;
  }>({
    key: risingStarKey,
    calm: false,
    seq: 0,
  });
  const prevRisingStarKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (prevRisingStarKeyRef.current === null) {
      prevRisingStarKeyRef.current = risingStarKey;
      return;
    }
    if (prevRisingStarKeyRef.current !== risingStarKey) {
      prevRisingStarKeyRef.current = risingStarKey;
      setRisingStarSwap((prev) => ({
        key: risingStarKey,
        calm: Boolean(activeReplay?.isDeduction),
        seq: prev.seq + 1,
      }));
    }
  }, [activeReplay?.isDeduction, risingStarKey]);

  const currentMemberIdForDuel = useMemo(() => {
    if (!currentAccountId) return null;
    const matched = members.find(
      (m) => m.linkedAccountId === currentAccountId || m.id === `member-${currentAccountId}`
    );
    return matched?.id ?? null;
  }, [currentAccountId, members]);

  const weeklyMatchup = useMemo(
    () => computeWeeklyMatchup(members, entries, currentMemberIdForDuel),
    [members, entries, currentMemberIdForDuel]
  );

  const filteredEntries = useMemo(() => {
    if (timeframe === 'month') return monthEntries;
    return monthEntries.filter((entry) => {
      const ms = entry.createdAt?.toMillis?.() ?? Date.now();
      return toDateKey(ms) === todayKey;
    });
  }, [monthEntries, timeframe, todayKey]);

  const activeDates = useMemo(() => {
    const keys = new Set<string>();
    if (isViewingCurrentMonth) {
      keys.add(todayKey);
    }
    for (const entry of filteredEntries) {
      const ms = entry.createdAt?.toMillis?.() ?? Date.now();
      keys.add(toDateKey(ms));
    }
    return Array.from(keys).sort((a, b) => b.localeCompare(a)).slice(0, 7);
  }, [filteredEntries, isViewingCurrentMonth, todayKey]);

  const rows: LeaderboardRow[] = useMemo(() => {
    const byMember = new Map<
      string,
      {
        totalPoints: number;
        todayPoints: number;
        entryCount: number;
        lastEntryAt: number;
        categoryTotals: Record<string, number>;
        categoryCounts: Record<string, number>;
        dailyTotals: Record<string, number>;
      }
    >();

    for (const m of members) {
      byMember.set(m.id, {
        totalPoints: 0,
        todayPoints: 0,
        entryCount: 0,
        lastEntryAt: 0,
        categoryTotals: {},
        categoryCounts: {},
        dailyTotals: {},
      });
    }

    for (const entry of filteredEntries) {
      const bucket = byMember.get(entry.memberId);
      if (!bucket) continue;
      bucket.totalPoints += entry.totalPoints;
      bucket.entryCount += 1;

      const ms = entry.createdAt?.toMillis?.() ?? Date.now();
      const dKey = toDateKey(ms);
      if (dKey === todayKey) {
        bucket.todayPoints += entry.totalPoints;
      }
      bucket.dailyTotals[dKey] = (bucket.dailyTotals[dKey] ?? 0) + entry.totalPoints;
      if (ms > bucket.lastEntryAt) bucket.lastEntryAt = ms;
      bucket.categoryTotals[entry.metricName] =
        (bucket.categoryTotals[entry.metricName] ?? 0) + entry.totalPoints;
      bucket.categoryCounts[entry.metricName] =
        (bucket.categoryCounts[entry.metricName] ?? 0) + (entry.multiplier || 1);
    }

    const allBaseRows: LeaderboardRow[] = members.map((member) => {
      const stats = byMember.get(member.id) ?? {
        totalPoints: 0,
        todayPoints: 0,
        entryCount: 0,
        lastEntryAt: 0,
        categoryTotals: {},
        categoryCounts: {},
        dailyTotals: {},
      };
      return {
        member,
        totalPoints: Math.round(stats.totalPoints * 100) / 100,
        todayPoints: Math.round(stats.todayPoints * 100) / 100,
        entryCount: stats.entryCount,
        averagePoints:
          stats.entryCount > 0
            ? Math.round((stats.totalPoints / stats.entryCount) * 10) / 10
            : 0,
        lastEntryAt: stats.lastEntryAt,
        rank: 0,
        categoryTotals: stats.categoryTotals,
        dailyTotals: stats.dailyTotals,
      };
    });

    const baseRows =
      timeframe === 'today'
        ? allBaseRows.filter((row) => row.entryCount > 0)
        : allBaseRows;

    const sortedForRank = [...baseRows].sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      if (b.entryCount !== a.entryCount) return b.entryCount - a.entryCount;
      return a.member.name.localeCompare(b.member.name);
    });

    let currentRank = 1;
    sortedForRank.forEach((row, idx) => {
      if (idx > 0 && row.totalPoints < sortedForRank[idx - 1].totalPoints) {
        currentRank = idx + 1;
      }
      row.rank = currentRank;
    });

    const queryLower = searchQuery.trim().toLowerCase();
    const visible = queryLower
      ? sortedForRank.filter(
          (r) =>
            r.member.name.toLowerCase().includes(queryLower) ||
            r.member.role.toLowerCase().includes(queryLower)
        )
      : sortedForRank;

    if (sortMode === 'entries_desc') {
      return [...visible].sort(
        (a, b) => b.entryCount - a.entryCount || b.totalPoints - a.totalPoints
      );
    }
    if (sortMode === 'name_asc') {
      return [...visible].sort((a, b) => a.member.name.localeCompare(b.member.name));
    }
    return visible;
  }, [members, filteredEntries, searchQuery, sortMode, timeframe, todayKey]);

  const rankedAllRows = useMemo(() => {
    return [...rows].sort((a, b) => a.rank - b.rank || b.totalPoints - a.totalPoints);
  }, [rows]);

  const topThree = useMemo(() => {
    return rankedAllRows.slice(0, 3);
  }, [rankedAllRows]);

  const topPositiveScore = useMemo(() => {
    const highest = rankedAllRows.reduce((max, r) => Math.max(max, r.totalPoints), 0);
    return highest > 0 ? highest : 1;
  }, [rankedAllRows]);

  const isReplayActive = Boolean(
    activeReplay && replayPhase && activeReplay.monthKey === selectedMonth
  );

  // Stage rows and podium smoothly: hold before order during 'holding'/'counting',
  // then switch to projected 'after' order on 'sliding', and settle onto live rows.
  const displayRows: LeaderboardRow[] = useMemo(() => {
    if (!activeReplay || !replayPhase || activeReplay.monthKey !== selectedMonth || replayPhase === 'settled') {
      return rows;
    }
    const rowById = new Map(rows.map((r) => [r.member.id, r]));
    const useAfterOrder = replayPhase === 'sliding';
    const orderSource = useAfterOrder ? activeReplay.after.rowOrder : activeReplay.before.rowOrder;
    const seen = new Set<string>();
    const ordered: LeaderboardRow[] = [];

    for (const id of orderSource) {
      const base = rowById.get(id);
      if (!base) continue;
      seen.add(id);

      const isTarget = id === activeReplay.memberId;
      const beforeSnap = activeReplay.before.totalsByMember[id];
      const afterSnap = activeReplay.after.totalsByMember[id];

      if (replayPhase === 'holding') {
        ordered.push(
          beforeSnap
            ? {
                ...base,
                totalPoints: beforeSnap.totalPoints,
                todayPoints: beforeSnap.todayPoints,
                rank: beforeSnap.rank,
              }
            : base
        );
      } else if (replayPhase === 'counting') {
        if (isTarget) {
          ordered.push({
            ...base,
            totalPoints: activeReplay.after.totalPoints,
            todayPoints: activeReplay.after.todayPoints,
            rank: beforeSnap?.rank ?? activeReplay.before.rank,
          });
        } else {
          ordered.push(
            beforeSnap
              ? {
                  ...base,
                  totalPoints: beforeSnap.totalPoints,
                  todayPoints: beforeSnap.todayPoints,
                  rank: beforeSnap.rank,
                }
              : base
          );
        }
      } else {
        ordered.push(
          afterSnap
            ? {
                ...base,
                totalPoints: afterSnap.totalPoints,
                todayPoints: afterSnap.todayPoints,
                rank: afterSnap.rank,
              }
            : base
        );
      }
    }

    for (const base of rows) {
      if (!seen.has(base.member.id)) ordered.push(base);
    }

    return ordered;
  }, [activeReplay, replayPhase, rows, selectedMonth]);

  const displayTopThree = useMemo(() => {
    if (!isReplayActive) return topThree;
    return [...displayRows].sort((a, b) => a.rank - b.rank || b.totalPoints - a.totalPoints).slice(0, 3);
  }, [displayRows, isReplayActive, topThree]);

  const displayTopPositiveScore = useMemo(() => {
    if (!isReplayActive) return topPositiveScore;
    const highest = displayRows.reduce((max, r) => Math.max(max, r.totalPoints), 0);
    return highest > 0 ? highest : 1;
  }, [displayRows, isReplayActive, topPositiveScore]);

  const streakByMember = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of members) {
      map.set(m.id, computeMemberStreak(m.id, entries));
    }
    return map;
  }, [entries, members]);

  const kpiStats = useMemo(
    () =>
      computeLeaderboardKpiStats({
        rows,
        entries: filteredEntries,
        members,
        dailyMemberTarget: VALIDATION_LIMITS.DEFAULT_DAILY_TARGET,
      }),
    [filteredEntries, members, rows]
  );

  const podiumSlots = useMemo(() => getPodiumOrder(displayTopThree), [displayTopThree]);

  // 3-beat post-save replay controller: holding -> counting -> sliding -> settled
  useEffect(() => {
    if (!activeReplay) {
      setReplayPhase(null);
      return;
    }

    setViewMode('overall');
    setTimeframe('month');
    setSortMode('points_desc');
    setSelectedMemberId(null);

    const trimmedQuery = searchQuery.trim().toLowerCase();
    if (trimmedQuery) {
      const targetMember = members.find((m) => m.id === activeReplay.memberId);
      const matches =
        targetMember &&
        (targetMember.name.toLowerCase().includes(trimmedQuery) ||
          targetMember.role.toLowerCase().includes(trimmedQuery));
      if (!matches) {
        setSearchQuery('');
      }
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setReplayPhase('settled');
      const raf = window.requestAnimationFrame(() => {
        const desktopEl = desktopRowRefs.current.get(activeReplay.memberId);
        const mobileEl = mobileCardRefs.current.get(activeReplay.memberId);
        const targetEl =
          desktopEl && desktopEl.offsetParent !== null
            ? desktopEl
            : mobileEl && mobileEl.offsetParent !== null
              ? mobileEl
              : rankingsSectionRef.current;
        targetEl?.scrollIntoView({ behavior: 'auto', block: 'center' });
      });
      return () => window.cancelAnimationFrame(raf);
    }

    setReplayPhase('holding');

    // Scroll starting slot into view after React commits viewMode/search updates.
    // When a Top 3 podium spot is involved, frame the podium so both winner swap and table stay visible.
    const involvesPodium = activeReplay.before.rank <= 3 || activeReplay.after.rank <= 3;
    let scrollRaf2 = 0;
    const scrollRaf1 = window.requestAnimationFrame(() => {
      scrollRaf2 = window.requestAnimationFrame(() => {
        if (involvesPodium && podiumSectionRef.current) {
          podiumSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        const desktopEl = desktopRowRefs.current.get(activeReplay.memberId);
        const mobileEl = mobileCardRefs.current.get(activeReplay.memberId);
        const targetEl =
          desktopEl && desktopEl.offsetParent !== null
            ? desktopEl
            : mobileEl && mobileEl.offsetParent !== null
              ? mobileEl
              : rankingsSectionRef.current;
        targetEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });

    const isDrop = activeReplay.isDeduction || activeReplay.rankDelta < 0;
    const slideDurationMs = isDrop
      ? 680
      : Math.min(920, 720 + Math.abs(activeReplay.rankDelta) * 45);

    const countTimer = window.setTimeout(() => {
      setReplayPhase('counting');
    }, 460);

    const slideTimer = window.setTimeout(() => {
      setReplayPhase('sliding');
    }, 1140);

    const settleTimer = window.setTimeout(() => {
      setReplayPhase('settled');
    }, 1140 + slideDurationMs + 80);

    return () => {
      window.cancelAnimationFrame(scrollRaf1);
      window.cancelAnimationFrame(scrollRaf2);
      window.clearTimeout(countTimer);
      window.clearTimeout(slideTimer);
      window.clearTimeout(settleTimer);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeReplay?.id]);

  const cancelReplayIfActive = useCallback(() => {
    if (activeReplay && onClearReplay) {
      onClearReplay();
    }
  }, [activeReplay, onClearReplay]);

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

  const myFilteredEntries = useMemo(() => {
    if (myMemberIdSet.size === 0) return [];
    return filteredEntries.filter((e) => myMemberIdSet.has(e.memberId));
  }, [filteredEntries, myMemberIdSet]);

  const totalMonthPoints = useMemo(() => {
    return (
      Math.round(filteredEntries.reduce((acc, e) => acc + e.totalPoints, 0) * 100) / 100
    );
  }, [filteredEntries]);

  const myTotalMonthPoints = useMemo(() => {
    return (
      Math.round(myFilteredEntries.reduce((acc, e) => acc + e.totalPoints, 0) * 100) / 100
    );
  }, [myFilteredEntries]);

  const todayTotalPoints = useMemo(() => {
    return (
      Math.round(
        monthEntries
          .filter((e) => toDateKey(e.createdAt?.toMillis?.() ?? Date.now()) === todayKey)
          .reduce((acc, e) => acc + e.totalPoints, 0) * 100
      ) / 100
    );
  }, [monthEntries, todayKey]);

  const myTodayPoints = useMemo(() => {
    return (
      Math.round(
        monthEntries
          .filter(
            (e) =>
              myMemberIdSet.has(e.memberId) &&
              toDateKey(e.createdAt?.toMillis?.() ?? Date.now()) === todayKey
          )
          .reduce((acc, e) => acc + e.totalPoints, 0) * 100
      ) / 100
    );
  }, [monthEntries, myMemberIdSet, todayKey]);

  const scopedEntriesForOverview = isAdmin ? filteredEntries : myFilteredEntries;
  const scopedMonthPoints = isAdmin ? totalMonthPoints : myTotalMonthPoints;
  const scopedTodayPoints = isAdmin ? todayTotalPoints : myTodayPoints;
  const canViewScopedOverview = isAdmin || isSignedIn;

  const activeContributorsCount = useMemo(() => {
    return rows.filter((r) => r.entryCount > 0).length;
  }, [rows]);

  const avgPointsPerUpdate = useMemo(() => {
    if (scopedEntriesForOverview.length === 0) return 0;
    return Math.round((scopedMonthPoints / scopedEntriesForOverview.length) * 10) / 10;
  }, [scopedEntriesForOverview.length, scopedMonthPoints]);

  const latestMonthUpdateMs = useMemo(() => {
    const source = isAdmin ? filteredEntries : myFilteredEntries;
    if (source.length === 0) return 0;
    return Math.max(...source.map((e) => e.createdAt?.toMillis?.() ?? 0));
  }, [filteredEntries, isAdmin, myFilteredEntries]);

  const inspectedMember = useMemo(() => {
    if (!selectedMemberId) return null;
    return rows.find((r) => r.member.id === selectedMemberId) ?? null;
  }, [rows, selectedMemberId]);

  const inspectedEntries = useMemo(() => {
    if (!selectedMemberId) return [];
    return filteredEntries.filter((e) => e.memberId === selectedMemberId);
  }, [filteredEntries, selectedMemberId]);

  const inspectedSources = useMemo(() => {
    if (!inspectedMember) return [];
    const map = new Map<string, { name: string; points: number; qty: number; entries: number }>();
    for (const entry of inspectedEntries) {
      const key = entry.metricName;
      const cur = map.get(key) ?? { name: key, points: 0, qty: 0, entries: 0 };
      cur.points = Math.round((cur.points + entry.totalPoints) * 100) / 100;
      cur.qty = Math.round((cur.qty + (entry.multiplier || 1)) * 100) / 100;
      cur.entries += 1;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.points - a.points);
  }, [inspectedEntries, inspectedMember]);

  const handleJoin = async () => {
    setJoining(true);
    try {
      await onJoinBoard();
    } finally {
      setJoining(false);
    }
  };

  const openMemberDrawer = (memberId: string | null) => {
    if (memberId) cancelReplayIfActive();
    setConfirmRemoveMember(false);
    setRemoveError(null);
    setSelectedMemberId(memberId);
  };

  const allowManageTeam = canManageTeam ?? isAdmin;
  const allowDeleteAnyEntry = canDeleteEntries ?? isAdmin;

  const handleRemoveMemberById = async (memberId: string) => {
    if (!allowManageTeam) return;
    setRemovingMember(true);
    setRemoveError(null);
    try {
      await onDeleteMember(memberId);
      setConfirmRemoveMember(false);
      setConfirmRemoveRowId(null);
      if (selectedMemberId === memberId) {
        setSelectedMemberId(null);
      }
    } catch (err) {
      setRemoveError(err instanceof Error ? err.message : 'Unable to remove teammate.');
    } finally {
      setRemovingMember(false);
    }
  };

  const handleRemoveInspectedMember = async () => {
    if (!inspectedMember || !allowManageTeam) return;
    await handleRemoveMemberById(inspectedMember.member.id);
  };

  const canModifyMemberScore = (member: BoardMember): boolean => {
    if (!currentAccountId) return false;
    if (isAdmin) return true;
    return member.linkedAccountId === currentAccountId || member.id === `member-${currentAccountId}`;
  };

  const isOwnEntry = (entry: ScoreEntry): boolean => {
    if (!currentAccountId) return false;
    return (
      entry.memberId === `member-${currentAccountId}` &&
      entry.submittedByAccountId === currentAccountId
    );
  };

  const canEditEntry = (entry: ScoreEntry): boolean => {
    if (!currentAccountId) return false;
    if (isAdmin) return true;
    return isOwnEntry(entry);
  };

  const canDeleteEntry = (entry: ScoreEntry): boolean => {
    if (!currentAccountId) return false;
    if (allowDeleteAnyEntry) return true;
    return isOwnEntry(entry);
  };

  const monthLabel = formatMonthLabel(selectedMonth);
  const isViewingFutureMonth = selectedMonth > currentMonthKey;
  const isViewingPastMonth = selectedMonth < currentMonthKey;
  const isEmptyFutureMonth = !loading && isViewingFutureMonth && monthEntries.length === 0;
  const isEmptyPastMonth = !loading && isViewingPastMonth && monthEntries.length === 0;
  const isEmptyMonth = isEmptyFutureMonth || isEmptyPastMonth;
  const isEmptyToday = !loading && timeframe === 'today' && filteredEntries.length === 0;
  const hideChrome = isEmptyToday || isEmptyMonth;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Unified Executive Navy Header (Board + Month + Timeframe + Recap) */}
      <header className="bg-[#0F2942] text-white rounded-xl p-4 sm:px-5 sm:py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
        <div className="min-w-0">
          <p className="text-[11px] text-slate-300 font-medium">
            Right Candidate at Right Place · Monthly Board
          </p>
          <h1 className="text-lg sm:text-xl font-bold font-display tracking-tight text-white leading-snug">
            {boardName || (boardLoading ? 'Loading board...' : 'RK HR Team Scoreboard')}
          </h1>
          <p className="text-xs text-slate-300/85 mt-0.5 leading-snug">
            {boardDescription ? (
              <>
                <span>{boardDescription}</span>
                <span aria-hidden="true" className="mx-1.5 text-slate-400/70">
                  ·
                </span>
              </>
            ) : null}
            <span>
              Updated{' '}
              {loading
                ? '—'
                : canViewScopedOverview
                  ? formatUpdatedTimestamp(latestMonthUpdateMs)
                  : '—'}
            </span>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 shrink-0">
          {boardSwitcherSlot && <div className="w-full sm:w-auto min-w-0">{boardSwitcherSlot}</div>}

          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2">
            {/* Dark Month Stepper */}
            <div className="inline-flex items-center bg-[#163A5F] border border-white/15 rounded-lg p-0.5 shrink-0">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => {
                  cancelReplayIfActive();
                  onChangeMonth(shiftMonthKey(selectedMonth, -1));
                }}
                className="p-1.5 text-slate-200 hover:text-white hover:bg-white/10 rounded-md transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-xs font-semibold text-white font-display min-w-[104px] text-center whitespace-nowrap">
                {monthLabel}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => {
                  cancelReplayIfActive();
                  onChangeMonth(shiftMonthKey(selectedMonth, 1));
                }}
                className="p-1.5 text-slate-200 hover:text-white hover:bg-white/10 rounded-md transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {!isViewingCurrentMonth && (
              <button
                type="button"
                onClick={() => {
                  cancelReplayIfActive();
                  onChangeMonth(currentMonthKey);
                }}
                className="px-2.5 py-1.5 text-xs font-semibold text-amber-200 bg-white/10 hover:bg-white/15 border border-white/15 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Current
              </button>
            )}

            {/* Month / Today Segmented Toggle */}
            <div
              role="group"
              aria-label="Monthly timeframe filter"
              className="inline-flex items-center gap-0.5 p-0.5 bg-[#163A5F] border border-white/15 rounded-lg shrink-0"
            >
              <button
                type="button"
                onClick={() => {
                  cancelReplayIfActive();
                  setTimeframe('month');
                }}
                className={`relative px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  timeframe === 'month'
                    ? 'text-[#0F2942]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                {timeframe === 'month' && (
                  <motion.span
                    layoutId="lb-timeframe-pill"
                    transition={EA_SPRING.snap}
                    className="absolute inset-0 bg-white rounded-md shadow-xs"
                  />
                )}
                <span className="relative z-10">{formatShortMonthLabel(selectedMonth)}</span>
              </button>
              {isViewingCurrentMonth && (
                <button
                  type="button"
                  onClick={() => {
                    cancelReplayIfActive();
                    setTimeframe('today');
                  }}
                  className={`relative inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    timeframe === 'today'
                      ? 'text-[#0F2942]'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  {timeframe === 'today' && (
                    <motion.span
                      layoutId="lb-timeframe-pill"
                      transition={EA_SPRING.snap}
                      className="absolute inset-0 bg-white rounded-md shadow-xs"
                    />
                  )}
                  <Flame
                    className={`relative z-10 w-3.5 h-3.5 ${
                      timeframe === 'today' ? 'text-amber-600' : 'text-amber-300'
                    }`}
                  />
                  <span className="relative z-10">Today</span>
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={loading || members.length === 0 || isEmptyMonth}
              onClick={async () => {
                const text = buildStandupSummaryText({
                  boardName: boardName || 'RK HR Team Scoreboard',
                  monthLabel,
                  topThree: topThree.map((r) => ({
                    rank: r.rank,
                    name: r.member.name,
                    points: r.totalPoints,
                    todayPoints: r.todayPoints,
                  })),
                  weeklySprint,
                  risingStar,
                  badgesByMember,
                  members,
                  activeContributorsCount,
                  shareUrl,
                });
                try {
                  await navigator.clipboard.writeText(text);
                  setStandupCopied('copied');
                  if (standupTimerRef.current !== null) {
                    window.clearTimeout(standupTimerRef.current);
                  }
                  standupTimerRef.current = window.setTimeout(() => {
                    standupTimerRef.current = null;
                    setStandupCopied('idle');
                  }, 2400);
                } catch {
                  setStandupCopied('error');
                  if (standupTimerRef.current !== null) {
                    window.clearTimeout(standupTimerRef.current);
                  }
                  standupTimerRef.current = window.setTimeout(() => {
                    standupTimerRef.current = null;
                    setStandupCopied('idle');
                  }, 2800);
                }
              }}
              title="Copy a WhatsApp / Slack ready standup recap of the current leaderboard"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/15 rounded-lg disabled:opacity-45 rk-press whitespace-nowrap shrink-0"
            >
              {standupCopied === 'copied' ? (
                <Check
                  key="recap-ok"
                  className="w-3.5 h-3.5 text-emerald-300 shrink-0 rk-pop-tick"
                />
              ) : (
                <Share2 className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {standupCopied === 'copied'
                  ? 'Copied'
                  : standupCopied === 'error'
                    ? 'Failed'
                    : 'Copy Recap'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {quickScoreSlot}

      {/* Future Month Open Podium — "It could be you" */}
      {isEmptyFutureMonth && (
        <section
          aria-label={`Upcoming ${formatShortMonthLabel(selectedMonth)} podium`}
          className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs scroll-mt-20"
        >
          {/* Stage Header */}
          <div className="px-4 sm:px-6 pt-4 pb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 font-display">
              <Crown className="w-4 h-4 text-amber-500 fill-amber-400 shrink-0" />
              <span>Top 3 Podium · {formatShortMonthLabel(selectedMonth)}</span>
            </h2>
            <span className="text-xs text-slate-500">Upcoming month · Spots open</span>
          </div>

          {/* Spotlight Arena */}
          <div className="relative bg-gradient-to-b from-white via-slate-50/40 to-slate-100/70 pt-5 sm:pt-7">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(ellipse_at_50%_28%,rgba(251,191,36,0.14),transparent_60%)]"
            />

            <div className="relative grid grid-cols-3 items-end gap-1.5 sm:gap-3 px-2.5 sm:px-6 lg:px-10 max-w-4xl mx-auto">
              {[
                { place: 2 },
                { place: 1 },
                { place: 3 },
              ].map(({ place }) => {
                const isFirst = place === 1;
                const isSecond = place === 2;

                const pillarMinHeight = isFirst
                  ? 'min-h-[196px] sm:min-h-[244px]'
                  : isSecond
                    ? 'min-h-[168px] sm:min-h-[208px]'
                    : 'min-h-[148px] sm:min-h-[180px]';

                const avatarSize = isFirst
                  ? 'w-14 h-14 sm:w-20 sm:h-20 text-xs sm:text-base border-2 border-dashed border-amber-400 bg-amber-50/80 text-amber-700'
                  : isSecond
                    ? 'w-12 h-12 sm:w-16 sm:h-16 text-sm sm:text-lg border-2 border-dashed border-slate-400 bg-slate-50 text-slate-500'
                    : 'w-11 h-11 sm:w-15 sm:h-15 text-sm sm:text-lg border-2 border-dashed border-[#C81E1E]/60 bg-red-50/60 text-[#C81E1E]/80';

                const rankCoinClass = isFirst
                  ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 border-white shadow-xs'
                  : isSecond
                    ? 'bg-gradient-to-b from-slate-200 to-slate-400 text-[#0F2942] border-white shadow-xs'
                    : 'bg-gradient-to-b from-red-500 to-[#991B1B] text-white border-white shadow-xs';

                const capClass = isFirst
                  ? 'bg-gradient-to-b from-amber-200 to-amber-400 border-t border-amber-100'
                  : isSecond
                    ? 'bg-gradient-to-b from-slate-200 to-slate-400 border-t border-slate-100'
                    : 'bg-gradient-to-b from-red-200 to-red-500 border-t border-red-100';

                const bodyClass = isFirst
                  ? 'bg-gradient-to-b from-amber-500 via-amber-600 to-[#B45309]'
                  : isSecond
                    ? 'bg-gradient-to-b from-[#1E3A5F] via-[#0F2942] to-[#0A1D2F]'
                    : 'bg-gradient-to-b from-[#C81E1E] via-[#A61717] to-[#7F1D1D]';

                const titleAbove = isFirst ? 'This could be you' : isSecond ? 'Up for grabs' : 'Your name here';
                const subtitleAbove = isFirst ? 'Next #1 leader' : isSecond ? 'Runner-up spot' : 'Top 3 spot';
                const headlineInPillar = isFirst ? 'It could be you' : isSecond ? 'Almost the top' : 'Ready for you';
                const subInPillar = isFirst
                  ? `Starts ${formatShortMonthLabel(selectedMonth)} 1`
                  : isSecond
                    ? 'Earn your place'
                    : 'Make the Top 3';
                const placeLabel = isFirst ? '1st Place' : isSecond ? '2nd Place' : '3rd Place';
                const staggerDelay = isSecond ? '0ms' : isFirst ? '70ms' : '140ms';

                return (
                  <div
                    key={`future-podium-${place}`}
                    style={{ ['--rk-delay' as string]: staggerDelay }}
                    className="flex flex-col items-center justify-end text-center w-full rk-stagger-in select-none"
                  >
                    <div className="flex flex-col items-center w-full px-0.5 sm:px-2 pb-3 sm:pb-4">
                      <div className="relative flex flex-col items-center">
                        {isFirst ? (
                          <svg
                            viewBox="0 0 36 22"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            aria-hidden="true"
                            className="w-6 h-4 sm:w-8 sm:h-5 -mb-0.5 sm:-mb-1 z-10 drop-shadow-xs rk-crown-settle"
                          >
                            <path
                              d="M3 18L1.5 6.5L10.5 12L18 3L25.5 12L34.5 6.5L33 18C32.8 19.3 31.7 20 30.5 20H5.5C4.3 20 3.2 19.3 3 18Z"
                              fill="#F59E0B"
                              stroke="#B45309"
                              strokeWidth="1.5"
                              strokeLinejoin="round"
                            />
                            <circle cx="18" cy="2.8" r="2" fill="#FDE68A" stroke="#B45309" strokeWidth="1" />
                            <circle cx="1.8" cy="6.2" r="1.6" fill="#FDE68A" stroke="#B45309" strokeWidth="0.9" />
                            <circle cx="34.2" cy="6.2" r="1.6" fill="#FDE68A" stroke="#B45309" strokeWidth="0.9" />
                            <rect x="6" y="16" width="24" height="2" rx="1" fill="#FDE68A" fillOpacity="0.65" />
                          </svg>
                        ) : isSecond ? (
                          <svg
                            viewBox="0 0 36 22"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            aria-hidden="true"
                            className="w-5 h-3.5 sm:w-7 sm:h-4.5 -mb-0.5 sm:-mb-1 z-10 drop-shadow-xs rk-crown-settle"
                          >
                            <path
                              d="M4 18L2.5 7.5L11 12.5L18 4L25 12.5L33.5 7.5L32 18C31.8 19.2 30.8 20 29.6 20H6.4C5.2 20 4.2 19.2 4 18Z"
                              fill="#CBD5E1"
                              stroke="#475569"
                              strokeWidth="1.5"
                              strokeLinejoin="round"
                            />
                            <circle cx="18" cy="3.6" r="1.8" fill="#F8FAFC" stroke="#475569" strokeWidth="1" />
                            <circle cx="2.8" cy="7.2" r="1.4" fill="#F8FAFC" stroke="#475569" strokeWidth="0.9" />
                            <circle cx="33.2" cy="7.2" r="1.4" fill="#F8FAFC" stroke="#475569" strokeWidth="0.9" />
                            <rect x="7" y="16" width="22" height="1.8" rx="0.9" fill="#F8FAFC" fillOpacity="0.75" />
                          </svg>
                        ) : (
                          <svg
                            viewBox="0 0 36 22"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            aria-hidden="true"
                            className="w-5 h-3.5 sm:w-6.5 sm:h-4 -mb-0.5 sm:-mb-1 z-10 drop-shadow-xs rk-crown-settle"
                          >
                            <path
                              d="M5.5 18.5C3.5 15 2.5 11.2 4 8.2C6.8 11 9.8 12.6 13.2 13.2L18 4.5L22.8 13.2C26.2 12.6 29.2 11 32 8.2C33.5 11.2 32.5 15 30.5 18.5C29.8 19.5 28.8 20 27.6 20H8.4C7.2 20 6.2 19.5 5.5 18.5Z"
                              fill="#DC2626"
                              stroke="#7F1D1D"
                              strokeWidth="1.4"
                              strokeLinejoin="round"
                            />
                            <path
                              d="M18 8.2L19.4 11.1L22.5 11.5L20.2 13.6L20.8 16.5H15.2L15.8 13.6L13.5 11.5L16.6 11.1L18 8.2Z"
                              fill="#FED7AA"
                              stroke="#7F1D1D"
                              strokeWidth="0.9"
                              strokeLinejoin="round"
                            />
                            <rect x="8" y="16.4" width="20" height="1.8" rx="0.9" fill="#FCA5A5" fillOpacity="0.65" />
                          </svg>
                        )}

                        <div
                          className={`${avatarSize} rounded-full flex items-center justify-center font-bold font-display tracking-wide shrink-0 shadow-xs`}
                        >
                          {isFirst ? 'YOU?' : '?'}
                        </div>

                        <span
                          aria-hidden="true"
                          className={`-mt-2.5 sm:-mt-3 w-5 h-5 sm:w-6 sm:h-6 rounded-full border-2 flex items-center justify-center text-[10px] sm:text-xs font-mono font-black tabular-nums z-10 ${rankCoinClass}`}
                        >
                          {place}
                        </span>
                      </div>

                      <p
                        className={`mt-1.5 sm:mt-2 font-bold text-slate-900 leading-tight max-w-full truncate px-0.5 ${
                          isFirst ? 'text-xs sm:text-base' : 'text-[11px] sm:text-sm'
                        }`}
                      >
                        {titleAbove}
                      </p>
                      <p className="hidden sm:block text-[11px] text-slate-500 truncate max-w-full mt-0.5">
                        {subtitleAbove}
                      </p>
                    </div>

                    <div className="w-full">
                      <div className={`h-2 sm:h-2.5 w-full rounded-t-lg ${capClass}`} />
                      <div
                        className={`relative overflow-hidden ${pillarMinHeight} ${bodyClass} text-white flex flex-col items-center justify-between px-1.5 sm:px-3.5 py-3 sm:py-4`}
                      >
                        <div className="w-full flex flex-col items-center gap-0.5 relative z-10">
                          <span className="text-[10px] sm:text-xs font-bold tracking-wide text-white leading-none">
                            {placeLabel}
                          </span>
                        </div>

                        <div className="w-full flex flex-col items-center gap-1 my-1.5 relative z-10">
                          <p
                            className={`font-display font-bold text-white leading-tight ${
                              isFirst ? 'text-xs sm:text-lg' : 'text-[11px] sm:text-base'
                            }`}
                          >
                            {headlineInPillar}
                          </p>
                          <p className="hidden sm:block text-[11px] text-white/80 leading-snug">
                            {subInPillar}
                          </p>
                        </div>

                        <span className="text-[9px] sm:text-[11px] font-medium text-white/75 leading-none pt-0.5">
                          <span className="hidden sm:inline">Starts at 0 pts</span>
                          <span className="sm:hidden">Open</span>
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Grounded Stage Floor Deck */}
            <div
              aria-hidden="true"
              className="h-2.5 sm:h-3 w-full bg-gradient-to-b from-slate-300 to-slate-200 border-t border-slate-400/40"
            />
          </div>
        </section>
      )}

      {/* Authentic Stepped 2 · 1 · 3 Victory Podium */}
      {!loading && !isEmptyMonth && podiumSlots.length > 0 && (
        <section
          ref={podiumSectionRef}
          aria-label={timeframe === 'today' ? "Today's Top 3 podium" : 'Monthly Top 3 podium'}
          className="ea-card rounded-2xl overflow-hidden scroll-mt-20"
        >
          {/* Stage Header */}
          <div className="px-4 sm:px-6 pt-4 pb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 font-display">
              <Crown className="w-4 h-4 text-[var(--color-ea-gold)] fill-amber-400 shrink-0" />
              <span>
                Top 3 Podium · {timeframe === 'today' ? 'Today' : formatShortMonthLabel(selectedMonth)}
              </span>
            </h2>
            <span className="text-xs text-slate-500">Tap any winner for breakdown</span>
          </div>

          {/* Spotlight Arena */}
          <div className="relative bg-gradient-to-b from-white via-[var(--color-ea-surface)] to-slate-100/70 pt-5 sm:pt-7">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(ellipse_at_50%_28%,rgba(217,119,6,0.16),transparent_60%)]"
            />

            <div className="relative grid grid-cols-3 items-end gap-1.5 sm:gap-3 px-2.5 sm:px-6 lg:px-10 max-w-4xl mx-auto">
              {podiumSlots.map(({ item, slotIdx, place }) => {
                const isFirst = place === 1;
                const isSecond = place === 2;

                const pillarMinHeight = isFirst
                  ? 'min-h-[196px] sm:min-h-[244px]'
                  : isSecond
                    ? 'min-h-[168px] sm:min-h-[208px]'
                    : 'min-h-[148px] sm:min-h-[180px]';

                if (!item) {
                  return (
                    <div
                      key={`empty-podium-${place}`}
                      className="flex flex-col items-center justify-end select-none"
                      aria-hidden="true"
                    >
                      <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full border-2 border-dashed border-slate-200 bg-slate-50/80 mb-3 flex items-center justify-center text-[10px] sm:text-xs font-semibold text-slate-300">
                        #{place}
                      </div>
                      <div className="w-full">
                        <div className="h-2 rounded-t-md bg-slate-200 border-x border-t border-slate-200" />
                        <div
                          className={`${pillarMinHeight} bg-slate-100 border-x border-slate-200/80 flex flex-col items-center justify-center px-1 gap-1`}
                        >
                          <span className="font-mono tabular-nums text-sm sm:text-base font-bold text-slate-300">
                            #{place}
                          </span>
                          <span className="text-[10px] sm:text-xs font-medium text-slate-400">
                            Open spot
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }

                const rankText = isFirst ? '1st Place' : isSecond ? '2nd Place' : '3rd Place';
                const isTiedWithPrev =
                  slotIdx > 0 &&
                  item.totalPoints > 0 &&
                  item.totalPoints === displayTopThree[slotIdx - 1]?.totalPoints;
                const placeLabel = isTiedWithPrev ? `Tied #${item.rank}` : rankText;

                const gapFromFirst =
                  isFirst || displayTopThree[0].totalPoints <= 0
                    ? 0
                    : Math.max(
                        0,
                        Math.round((displayTopThree[0].totalPoints - item.totalPoints) * 100) / 100
                      );

                const avatarSize = isFirst
                  ? 'w-14 h-14 sm:w-20 sm:h-20 text-base sm:text-2xl ring-[3px] sm:ring-4 ring-amber-400 ring-offset-2 ring-offset-white shadow-md'
                  : isSecond
                    ? 'w-12 h-12 sm:w-16 sm:h-16 text-xs sm:text-lg ring-[3px] ring-slate-400 ring-offset-2 ring-offset-white shadow-sm'
                    : 'w-11 h-11 sm:w-15 sm:h-15 text-xs sm:text-base ring-[3px] ring-[#C81E1E]/75 ring-offset-2 ring-offset-white shadow-sm';

                const rankCoinClass = isFirst
                  ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 border-white shadow-xs'
                  : isSecond
                    ? 'bg-gradient-to-b from-slate-200 to-slate-400 text-[#0F2942] border-white shadow-xs'
                    : 'bg-gradient-to-b from-red-500 to-[#991B1B] text-white border-white shadow-xs';

                const capClass = isFirst
                  ? 'bg-gradient-to-b from-amber-200 to-amber-400 border-t border-amber-100'
                  : isSecond
                    ? 'bg-gradient-to-b from-slate-200 to-slate-400 border-t border-slate-100'
                    : 'bg-gradient-to-b from-orange-200 to-orange-500 border-t border-orange-100';

                const bodyClass = isFirst
                  ? 'bg-gradient-to-b from-amber-500 via-amber-600 to-[#B45309] ea-shadow-podium-gold'
                  : isSecond
                    ? 'bg-gradient-to-b from-[#334155] via-[#1E293B] to-[#0F172A]'
                    : 'bg-gradient-to-b from-[#C2410C] via-[#9A3412] to-[#7C2D12]';

                const memberStreak = streakByMember.get(item.member.id) ?? 0;
                const dailyPct = computeProgressPct(
                  item.todayPoints,
                  VALIDATION_LIMITS.DEFAULT_DAILY_TARGET
                );

                const staggerDelay = isSecond ? '0ms' : isFirst ? '70ms' : '140ms';
                const memberBadges = badgesByMember[item.member.id] ?? [];
                const isPodiumReplayTarget =
                  isReplayActive && activeReplay?.memberId === item.member.id;
                const isPositiveSettleWindow =
                  Boolean(activeReplay) &&
                  !activeReplay!.isDeduction &&
                  (replayPhase === 'sliding' || replayPhase === 'settled');
                const highlightedBadgeIds: Set<BadgeId> | undefined =
                  isPodiumReplayTarget &&
                  isPositiveSettleWindow &&
                  activeReplay!.newlyEarnedBadges.length > 0
                    ? new Set(activeReplay!.newlyEarnedBadges.map((b) => b.id))
                    : undefined;
                const shouldSheenPodium =
                  isFirst &&
                  isReplayActive &&
                  isPositiveSettleWindow &&
                  Boolean(
                    activeReplay!.claimedFirstPlace ||
                      (activeReplay!.crossedMilestone !== null &&
                        activeReplay!.crossedMilestone >= 500 &&
                        activeReplay!.after.rank === 1)
                  );

                return (
                  <motion.button
                    layout="position"
                    transition={EA_SPRING.reorder}
                    key={item.member.id}
                    type="button"
                    onClick={() => openMemberDrawer(item.member.id)}
                    style={{ ['--rk-delay' as string]: staggerDelay }}
                    className="group flex flex-col items-center justify-end text-center w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2942] rounded-t-xl rk-stagger-in cursor-pointer"
                  >
                    {/* Clean Elevated Winner Above the Pedestal (Avatar + Rank Coin + Name + Role) */}
                    <div className="w-full">
                      <div className="flex flex-col items-center w-full px-0.5 sm:px-2 pb-3 sm:pb-4 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-1">
                        <div className="relative flex flex-col items-center">
                          {isFirst ? (
                            <svg
                              key={`crown-1-${item.member.id}-${Math.round(item.totalPoints)}-${timeframe}`}
                              viewBox="0 0 36 22"
                              fill="none"
                              xmlns="http://www.w3.org/2000/svg"
                              aria-hidden="true"
                              className="w-6 h-4 sm:w-8 sm:h-5 -mb-0.5 sm:-mb-1 z-10 drop-shadow-xs rk-crown-settle"
                            >
                              <path
                                d="M3 18L1.5 6.5L10.5 12L18 3L25.5 12L34.5 6.5L33 18C32.8 19.3 31.7 20 30.5 20H5.5C4.3 20 3.2 19.3 3 18Z"
                                fill="#F59E0B"
                                stroke="#B45309"
                                strokeWidth="1.5"
                                strokeLinejoin="round"
                              />
                              <circle cx="18" cy="2.8" r="2" fill="#FDE68A" stroke="#B45309" strokeWidth="1" />
                              <circle cx="1.8" cy="6.2" r="1.6" fill="#FDE68A" stroke="#B45309" strokeWidth="0.9" />
                              <circle cx="34.2" cy="6.2" r="1.6" fill="#FDE68A" stroke="#B45309" strokeWidth="0.9" />
                              <rect x="6" y="16" width="24" height="2" rx="1" fill="#FDE68A" fillOpacity="0.65" />
                            </svg>
                          ) : isSecond ? (
                            <svg
                              key={`crown-2-${item.member.id}`}
                              viewBox="0 0 36 22"
                              fill="none"
                              xmlns="http://www.w3.org/2000/svg"
                              aria-hidden="true"
                              className="w-5 h-3.5 sm:w-7 sm:h-4.5 -mb-0.5 sm:-mb-1 z-10 drop-shadow-xs rk-crown-settle"
                            >
                              <path
                                d="M4 18L2.5 7.5L11 12.5L18 4L25 12.5L33.5 7.5L32 18C31.8 19.2 30.8 20 29.6 20H6.4C5.2 20 4.2 19.2 4 18Z"
                                fill="#CBD5E1"
                                stroke="#475569"
                                strokeWidth="1.5"
                                strokeLinejoin="round"
                              />
                              <circle cx="18" cy="3.6" r="1.8" fill="#F8FAFC" stroke="#475569" strokeWidth="1" />
                              <circle cx="2.8" cy="7.2" r="1.4" fill="#F8FAFC" stroke="#475569" strokeWidth="0.9" />
                              <circle cx="33.2" cy="7.2" r="1.4" fill="#F8FAFC" stroke="#475569" strokeWidth="0.9" />
                              <rect x="7" y="16" width="22" height="1.8" rx="0.9" fill="#F8FAFC" fillOpacity="0.75" />
                            </svg>
                          ) : (
                            <svg
                              key={`crest-3-${item.member.id}`}
                              viewBox="0 0 36 22"
                              fill="none"
                              xmlns="http://www.w3.org/2000/svg"
                              aria-hidden="true"
                              className="w-5 h-3.5 sm:w-6.5 sm:h-4 -mb-0.5 sm:-mb-1 z-10 drop-shadow-xs rk-crown-settle"
                            >
                              <path
                                d="M5.5 18.5C3.5 15 2.5 11.2 4 8.2C6.8 11 9.8 12.6 13.2 13.2L18 4.5L22.8 13.2C26.2 12.6 29.2 11 32 8.2C33.5 11.2 32.5 15 30.5 18.5C29.8 19.5 28.8 20 27.6 20H8.4C7.2 20 6.2 19.5 5.5 18.5Z"
                                fill="#DC2626"
                                stroke="#7F1D1D"
                                strokeWidth="1.4"
                                strokeLinejoin="round"
                              />
                              <path
                                d="M18 8.2L19.4 11.1L22.5 11.5L20.2 13.6L20.8 16.5H15.2L15.8 13.6L13.5 11.5L16.6 11.1L18 8.2Z"
                                fill="#FED7AA"
                                stroke="#7F1D1D"
                                strokeWidth="0.9"
                                strokeLinejoin="round"
                              />
                              <rect x="8" y="16.4" width="20" height="1.8" rx="0.9" fill="#FCA5A5" fillOpacity="0.65" />
                            </svg>
                          )}

                          <div
                            className={`${avatarSize} rounded-full flex items-center justify-center font-bold text-white shrink-0`}
                            style={{ backgroundColor: item.member.avatarColor || '#0F2942' }}
                          >
                            {getInitials(item.member.name)}
                          </div>

                          {/* Solid overlapping rank coin anchored on bottom center of avatar */}
                          <span
                            aria-hidden="true"
                            className={`-mt-2.5 sm:-mt-3 w-5 h-5 sm:w-6 sm:h-6 rounded-full border-2 flex items-center justify-center text-[10px] sm:text-xs font-mono font-black tabular-nums z-10 ${rankCoinClass}`}
                          >
                            {place}
                          </span>
                        </div>

                        <p
                          className={`mt-1.5 sm:mt-2 font-bold text-slate-900 leading-tight max-w-full truncate px-0.5 ${
                            isFirst ? 'text-xs sm:text-base' : 'text-[11px] sm:text-sm'
                          }`}
                        >
                          {item.member.name}
                        </p>

                        {item.member.role && (
                          <p className="hidden sm:block text-[11px] text-slate-500 truncate max-w-full mt-0.5">
                            {item.member.role}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Sculpted Stepped Pedestal Block */}
                    <div className="w-full">
                      {/* Clean beveled top ledge cap */}
                      <div
                        className={`h-2 sm:h-2.5 w-full rounded-t-lg transition-all duration-200 group-hover:brightness-105 ${capClass}`}
                      />

                      {/* Solid podium front face — zero colliding background numbers */}
                      <div
                        className={`relative overflow-hidden ${pillarMinHeight} ${bodyClass} text-white flex flex-col items-center justify-between px-1.5 sm:px-3.5 py-3 sm:py-4 transition-all duration-200 group-hover:brightness-105`}
                      >
                        {shouldSheenPodium && activeReplay && (
                          <span
                            key={`podium-sheen-${activeReplay.id}`}
                            aria-hidden="true"
                            className="rk-sheen-overlay"
                          >
                            <span className="rk-sheen-beam" />
                          </span>
                        )}

                        {/* Top: Rank label & gap */}
                        <div className="w-full flex flex-col items-center gap-0.5 relative z-10">
                          <span className="text-[10px] sm:text-xs font-bold tracking-wide text-white leading-none">
                            {placeLabel}
                          </span>
                          {gapFromFirst > 0 ? (
                            <span className="hidden sm:inline text-[10px] font-mono tabular-nums text-white/75 leading-tight">
                              -{formatPoints(gapFromFirst)} behind #1
                            </span>
                          ) : item.totalPoints > 0 && isFirst ? (
                            <span className="hidden sm:inline text-[10px] font-semibold text-amber-100 leading-tight">
                              {timeframe === 'today' ? "Today's Leader" : 'Monthly Leader'}
                            </span>
                          ) : null}
                        </div>

                        {/* Middle: Score + Earned Badges tray inside the podium */}
                        <div className="w-full flex flex-col items-center gap-2 sm:gap-2.5 my-1.5 relative z-10">
                          <div className="flex flex-col items-center">
                            <div className="flex items-baseline justify-center gap-0.5 sm:gap-1 leading-none">
                              <AnimatedNumber
                                value={item.totalPoints}
                                formatter={formatPoints}
                                durationMs={420}
                                pulseOnChange
                                className={`font-mono tabular-nums font-black text-white ${
                                  isFirst ? 'text-lg sm:text-3xl' : isSecond ? 'text-base sm:text-2xl' : 'text-sm sm:text-xl'
                                }`}
                              />
                              <span className="text-[9px] sm:text-xs font-semibold text-white/80">
                                pts
                              </span>
                            </div>

                            <span className="hidden sm:inline mt-1 text-[10px] font-mono tabular-nums text-white/85 leading-none">
                              Today{' '}
                              {item.todayPoints > 0
                                ? `+${formatPoints(item.todayPoints)}`
                                : item.todayPoints < 0
                                  ? formatPoints(item.todayPoints)
                                  : '0'}
                            </span>

                            {/* Streak chip + subtle daily target progress bar */}
                            <div className="mt-2 w-full max-w-[120px] flex flex-col items-center gap-1">
                              {memberStreak > 0 && (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-white/15 border border-white/20 text-[9px] sm:text-[10px] font-mono font-bold text-white leading-none">
                                  <Flame className="w-2.5 h-2.5 text-amber-200 shrink-0" />
                                  <span>{memberStreak}d</span>
                                </span>
                              )}
                              <div
                                className="h-1 w-full rounded-full bg-white/20 overflow-hidden"
                                title={`Daily pace: ${dailyPct}% of target`}
                              >
                                <motion.div
                                  initial={{ scaleX: 0 }}
                                  animate={{ scaleX: dailyPct <= 0 ? 0 : Math.min(1, dailyPct / 100) }}
                                  transition={EA_SPRING.reorder}
                                  style={{ transformOrigin: 'left center' }}
                                  className={`h-full w-full rounded-full ${
                                    dailyPct >= 100 ? 'bg-emerald-300' : 'bg-white/85'
                                  }`}
                                />
                              </div>
                            </div>
                          </div>

                          {/* Badges pinned directly on the pedestal below the score */}
                          {memberBadges.length > 0 && (
                            <div className="w-full pt-2 mt-0.5 border-t border-white/15 flex items-center justify-center flex-wrap gap-1.5">
                              <span className="hidden sm:flex items-center justify-center flex-wrap gap-1.5 [&_svg]:drop-shadow-[0_2px_4px_rgba(0,0,0,0.32)] [&_svg]:rounded-full [&_svg]:ring-1 [&_svg]:ring-white/40">
                                <InlineBadgeIcons
                                  badges={memberBadges}
                                  size="md"
                                  highlightBadgeIds={highlightedBadgeIds}
                                  highlightVariant={isFirst ? 'amber' : 'emerald'}
                                  highlightKey={activeReplay?.id}
                                />
                              </span>
                              <span className="flex sm:hidden items-center justify-center gap-1 [&_svg]:drop-shadow-[0_1px_3px_rgba(0,0,0,0.32)] [&_svg]:rounded-full [&_svg]:ring-1 [&_svg]:ring-white/40">
                                <InlineBadgeIcons
                                  badges={memberBadges.slice(0, 2)}
                                  size="sm"
                                  highlightBadgeIds={highlightedBadgeIds}
                                  highlightVariant={isFirst ? 'amber' : 'emerald'}
                                  highlightKey={activeReplay?.id}
                                />
                                {memberBadges.length > 2 && (
                                  <span className="text-[10px] font-mono tabular-nums font-bold text-white/90 pl-0.5">
                                    +{memberBadges.length - 2}
                                  </span>
                                )}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Bottom: Clean footer prompt with breathing room */}
                        <span className="text-[9px] sm:text-[11px] font-semibold text-white/80 group-hover:text-white transition-colors leading-none pt-0.5">
                          <span className="hidden sm:inline">Breakdown →</span>
                          <span className="sm:hidden">Details →</span>
                        </span>
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {/* Grounded Stage Floor Deck */}
            <div
              aria-hidden="true"
              className="h-2.5 sm:h-3 w-full bg-gradient-to-b from-slate-300 to-slate-200 border-t border-slate-400/40"
            />
          </div>
        </section>
      )}

      {/* Executive Arcade KPI Strip (Team Total, Today's Velocity, Streak Leader, Top Source) */}
      {!hideChrome && (
        <section
          aria-label="Monthly overview"
          className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3"
        >
          {/* 1. Team Total */}
          <div
            style={{ ['--rk-delay' as string]: '0ms' }}
            className="ea-card rk-card-lift rk-stagger-in rounded-2xl p-3.5 sm:px-4 sm:py-3.5 min-w-0 flex flex-col justify-between gap-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 truncate">
                {isAdmin
                  ? timeframe === 'today'
                    ? 'Team Today'
                    : `${formatShortMonthLabel(selectedMonth)} Total`
                  : timeframe === 'today'
                    ? 'My Today'
                    : `My ${formatShortMonthLabel(selectedMonth)}`}
              </p>
              <span className="w-6 h-6 rounded-lg bg-[var(--color-ea-navy-soft)] text-[var(--color-ea-navy)] flex items-center justify-center shrink-0">
                <Award className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className="text-lg sm:text-2xl font-bold font-mono tabular-nums text-slate-900 truncate leading-tight">
              {loading || !canViewScopedOverview ? (
                '—'
              ) : (
                <>
                  <AnimatedNumber
                    value={isAdmin ? kpiStats.teamTotalPoints : scopedMonthPoints}
                    formatter={formatPoints}
                    durationMs={420}
                    pulseOnChange
                  />{' '}
                  <span className="text-xs font-semibold text-slate-400">pts</span>
                </>
              )}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {!canViewScopedOverview
                ? 'Sign in to view yours'
                : `${kpiStats.activeContributors} of ${kpiStats.totalMembers} active`}
            </p>
          </div>

          {/* 2. Today's Velocity vs Target */}
          <div
            style={{ ['--rk-delay' as string]: '30ms' }}
            className="ea-card rk-card-lift rk-stagger-in rounded-2xl p-3.5 sm:px-4 sm:py-3.5 min-w-0 flex flex-col justify-between gap-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 truncate">
                {isAdmin ? "Today's Velocity" : "My Today's Pace"}
              </p>
              <span className="w-6 h-6 rounded-lg bg-[var(--color-ea-emerald-soft)] text-[var(--color-ea-emerald)] flex items-center justify-center shrink-0">
                <Zap className="w-3.5 h-3.5" />
              </span>
            </div>
            <p
              className={`text-lg sm:text-2xl font-bold font-mono tabular-nums truncate leading-tight ${
                !canViewScopedOverview
                  ? 'text-slate-900'
                  : (isAdmin ? kpiStats.todayVelocityPoints : scopedTodayPoints) > 0
                    ? 'text-[var(--color-ea-emerald)]'
                    : (isAdmin ? kpiStats.todayVelocityPoints : scopedTodayPoints) < 0
                      ? 'text-[var(--color-ea-crimson)]'
                      : 'text-slate-900'
              }`}
            >
              {loading || !canViewScopedOverview ? (
                '—'
              ) : isViewingCurrentMonth ? (
                <>
                  <AnimatedNumber
                    value={isAdmin ? kpiStats.todayVelocityPoints : scopedTodayPoints}
                    durationMs={420}
                    pulseOnChange
                    formatter={(val) => {
                      const rounded = Math.round(val * 100) / 100;
                      return rounded > 0 ? `+${formatPoints(rounded)}` : formatPoints(rounded);
                    }}
                  />{' '}
                  <span className="text-xs font-semibold text-slate-400">
                    / {isAdmin ? kpiStats.dailyTeamTarget : VALIDATION_LIMITS.DEFAULT_DAILY_TARGET}
                  </span>
                </>
              ) : isViewingFutureMonth ? (
                'Upcoming'
              ) : (
                'Past month'
              )}
            </p>
            <div className="space-y-1">
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{
                    scaleX:
                      loading || !canViewScopedOverview || !isViewingCurrentMonth
                        ? 0
                        : Math.max(
                            0,
                            Math.min(
                              1,
                              (isAdmin
                                ? kpiStats.velocityPct
                                : computeProgressPct(
                                    scopedTodayPoints,
                                    VALIDATION_LIMITS.DEFAULT_DAILY_TARGET
                                  )) / 100
                            )
                          ),
                  }}
                  transition={EA_SPRING.reorder}
                  style={{ transformOrigin: 'left center' }}
                  className="h-full w-full rounded-full bg-[var(--color-ea-emerald)]"
                />
              </div>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 truncate">
                {loading || !canViewScopedOverview
                  ? 'Sign in to view'
                  : isViewingCurrentMonth
                    ? `${
                        isAdmin
                          ? kpiStats.velocityPct
                          : computeProgressPct(
                              scopedTodayPoints,
                              VALIDATION_LIMITS.DEFAULT_DAILY_TARGET
                            )
                      }% of daily target`
                    : formatShortMonthLabel(selectedMonth)}
              </p>
            </div>
          </div>

          {/* 3. Streak Leader */}
          <div
            style={{ ['--rk-delay' as string]: '60ms' }}
            className="ea-card rk-card-lift rk-stagger-in rounded-2xl p-3.5 sm:px-4 sm:py-3.5 min-w-0 flex flex-col justify-between gap-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 truncate">
                Streak Leader
              </p>
              <span className="w-6 h-6 rounded-lg bg-[var(--color-ea-gold-soft)] text-[var(--color-ea-gold)] flex items-center justify-center shrink-0">
                <Flame className="w-3.5 h-3.5" />
              </span>
            </div>
            {loading ? (
              <p className="text-lg sm:text-xl font-bold font-mono text-slate-900">—</p>
            ) : kpiStats.streakLeader ? (
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-7 h-7 rounded-lg text-[11px] font-bold text-white flex items-center justify-center shrink-0"
                  style={{ backgroundColor: kpiStats.streakLeader.avatarColor }}
                >
                  {getInitials(kpiStats.streakLeader.memberName)}
                </span>
                <p className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {kpiStats.streakLeader.memberName}
                </p>
              </div>
            ) : (
              <p className="text-sm font-semibold text-slate-500 truncate">No active streak</p>
            )}
            <p className="text-[11px] font-mono tabular-nums text-slate-500 truncate">
              {loading
                ? '—'
                : kpiStats.streakLeader
                  ? `${kpiStats.streakLeader.streakDays}-day consecutive streak`
                  : 'Log positive pts to ignite'}
            </p>
          </div>

          {/* 4. Top Source / Stage */}
          <div
            style={{ ['--rk-delay' as string]: '90ms' }}
            className="ea-card rk-card-lift rk-stagger-in rounded-2xl p-3.5 sm:px-4 sm:py-3.5 min-w-0 flex flex-col justify-between gap-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 truncate">
                Top Source
              </p>
              <span className="w-6 h-6 rounded-lg bg-[var(--color-ea-bronze-soft)] text-[var(--color-ea-bronze)] flex items-center justify-center shrink-0">
                <TrendingUp className="w-3.5 h-3.5" />
              </span>
            </div>
            {loading ? (
              <p className="text-lg sm:text-xl font-bold font-mono text-slate-900">—</p>
            ) : kpiStats.topSource ? (
              <p className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {kpiStats.topSource.name.replace(/\s*Candidate$/i, '')}
              </p>
            ) : (
              <p className="text-sm font-semibold text-slate-500 truncate">No entries yet</p>
            )}
            <div className="space-y-1">
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{
                    scaleX:
                      loading || !kpiStats.topSource || kpiStats.topSource.sharePct <= 0
                        ? 0
                        : Math.min(1, kpiStats.topSource.sharePct / 100),
                  }}
                  transition={EA_SPRING.reorder}
                  style={{ transformOrigin: 'left center' }}
                  className="h-full w-full rounded-full bg-[var(--color-ea-gold)]"
                />
              </div>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 truncate">
                {loading
                  ? '—'
                  : kpiStats.topSource
                    ? `+${formatPoints(kpiStats.topSource.totalPoints)} pts · ${kpiStats.topSource.sharePct}% share`
                    : `${avgPointsPerUpdate > 0 ? `+${formatPoints(avgPointsPerUpdate)}` : formatPoints(avgPointsPerUpdate)} avg/entry`}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Join Prompt if signed in and not yet on the board */}
      {!loading && !isEmptyPastMonth && isSignedIn && !isCurrentUserOnBoard && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Join the {formatShortMonthLabel(selectedMonth)} race
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              Add yourself to the roster so your points appear on the live podium and leaderboard.
            </p>
          </div>
          <button
            type="button"
            onClick={handleJoin}
            disabled={joining}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F2942] rounded-lg hover:bg-[#163A5F] transition-colors whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span>{joining ? 'Joining...' : 'Join Leaderboard'}</span>
          </button>
        </div>
      )}

      {/* Search & View Toolbar */}
      {!hideChrome && (
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
          <div className="relative w-full sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                cancelReplayIfActive();
                setSearchQuery(e.target.value);
              }}
              placeholder="Find teammate..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F2942]"
            />
          </div>

          <div
            role="group"
            aria-label="Leaderboard view mode"
            className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              onClick={() => {
                cancelReplayIfActive();
                setViewMode('overall');
              }}
              className={`relative px-3 py-2 sm:py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'overall'
                  ? 'text-slate-900'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {viewMode === 'overall' && (
                <motion.span
                  layoutId="lb-viewmode-pill"
                  transition={EA_SPRING.snap}
                  className="absolute inset-0 bg-white rounded-md shadow-xs"
                />
              )}
              <span className="relative z-10">Rankings</span>
            </button>
            <button
              type="button"
              onClick={() => {
                cancelReplayIfActive();
                setViewMode('daily');
              }}
              className={`relative inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'daily'
                  ? 'text-slate-900'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {viewMode === 'daily' && (
                <motion.span
                  layoutId="lb-viewmode-pill"
                  transition={EA_SPRING.snap}
                  className="absolute inset-0 bg-white rounded-md shadow-xs"
                />
              )}
              <CalendarDays className="relative z-10 w-3.5 h-3.5" />
              <span className="relative z-10">Day-Wise Grid</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex-1 sm:flex-initial inline-flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 sm:py-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <select
              aria-label="Sort leaderboard"
              value={sortMode}
              onChange={(e) => {
                cancelReplayIfActive();
                setSortMode(e.target.value as SortMode);
              }}
              className="w-full sm:w-auto text-xs font-medium text-slate-700 bg-transparent focus:outline-none"
            >
              <option value="points_desc">Highest Points</option>
              <option value="entries_desc">Most Updates</option>
              <option value="name_asc">Name (A–Z)</option>
            </select>
          </div>

          {allowManageTeam && (
            <button
              type="button"
              onClick={onOpenAddMember}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              <span>Add Teammate</span>
            </button>
          )}
        </div>
      </div>
      )}

      {removeError && !inspectedMember && (
        <div
          role="alert"
          className="px-4 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
        >
          {removeError}
        </div>
      )}

      {/* Post-Save Rank-Shift & Newly Earned Badge Reveal Card */}
      <AnimatePresence>
        {isReplayActive && activeReplay && replayPhase && (
          <ScoreReplayCard
            key={activeReplay.id}
            replay={activeReplay}
            phase={replayPhase}
            onDismiss={() => onClearReplay?.()}
            onViewBadges={onNavigateToBadges}
          />
        )}
      </AnimatePresence>

      {/* Full-Width Rankings / Day-Wise Table */}
      <div
        ref={rankingsSectionRef}
        className="ea-card rounded-2xl overflow-hidden"
      >
        {loading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3, 4].map((skeleton) => (
              <div key={skeleton} className="px-5 py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-4 bg-slate-100 rounded animate-pulse" />
                  <div className="w-8 h-8 bg-slate-100 rounded-lg animate-pulse" />
                  <div className="w-32 h-4 bg-slate-100 rounded animate-pulse" />
                </div>
                <div className="w-20 h-4 bg-slate-100 rounded animate-pulse" />
              </div>
            ))}
          </div>
        ) : isEmptyFutureMonth ? (
          <div className="py-10 px-6 text-center">
            <CalendarDays className="w-7 h-7 text-amber-500 mx-auto mb-2.5" />
            <h3 className="text-base font-semibold text-slate-900">
              {monthLabel} hasn&apos;t started yet
            </h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Every teammate starts with a clean slate—the Top 3 podium is wide open.
            </p>
            <button
              type="button"
              onClick={() => {
                cancelReplayIfActive();
                onChangeMonth(currentMonthKey);
              }}
              className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F2942] hover:bg-[#163A5F] rounded-lg transition-colors whitespace-nowrap"
            >
              <span>Back to {formatShortMonthLabel(currentMonthKey)}</span>
            </button>
          </div>
        ) : isEmptyPastMonth ? (
          <div className="py-14 px-6 text-center">
            <CalendarDays className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-900">
              No data added in this month
            </h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              No score entries were recorded for {monthLabel}.
            </p>
            <button
              type="button"
              onClick={() => {
                cancelReplayIfActive();
                onChangeMonth(currentMonthKey);
              }}
              className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#0F2942] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <span>Back to {formatShortMonthLabel(currentMonthKey)}</span>
            </button>
          </div>
        ) : rows.length === 0 ? (
          isEmptyToday ? (
            <div className="py-14 px-6 text-center">
              <Flame className="w-8 h-8 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-slate-900">
                No entries logged today
              </h3>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                Today&apos;s standings stay blank until the first score is added today.
              </p>
              <button
                type="button"
                onClick={() => {
                  cancelReplayIfActive();
                  setTimeframe('month');
                }}
                className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#0F2942] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <span>View {formatShortMonthLabel(selectedMonth)} Standings</span>
              </button>
            </div>
          ) : (
            <div className="p-12 text-center">
              <Award className="w-8 h-8 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-slate-900">
                {searchQuery ? 'No matching teammates' : 'No teammates on this board yet'}
              </h3>
              <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
                {searchQuery
                  ? 'Try clearing your search filter.'
                  : 'Sign in with your name and email to join the board and score points.'}
              </p>
              {isAdmin && !searchQuery && (
                <div className="mt-5 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={onOpenAddMember}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F2942] rounded-lg hover:bg-[#163A5F] transition-colors whitespace-nowrap"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Add First Teammate</span>
                  </button>
                </div>
              )}
            </div>
          )
        ) : viewMode === 'overall' ? (
          <>
            {/* Mobile Rankings List (Zero Horizontal Scroll) */}
            <div className="md:hidden divide-y divide-slate-100">
              {displayRows.map((row) => {
                const isSelected = selectedMemberId === row.member.id;
                const allowRowScore = canModifyMemberScore(row.member);
                const ratio =
                  row.totalPoints > 0
                    ? Math.min(1, Math.max(0.02, row.totalPoints / displayTopPositiveScore))
                    : 0;
                const isSelf =
                  Boolean(currentAccountId) &&
                  (row.member.linkedAccountId === currentAccountId ||
                    row.member.id === `member-${currentAccountId}`);
                const topCats = Object.entries(row.categoryTotals)
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 2);
                const isReplayTarget = isReplayActive && activeReplay?.memberId === row.member.id;
                const showSlideCue =
                  isReplayTarget && (replayPhase === 'sliding' || replayPhase === 'settled');
                const reachedFirst =
                  isReplayTarget && activeReplay?.after.rank === 1 && (activeReplay?.rankDelta ?? 0) > 0;
                const targetBg = !isReplayTarget
                  ? isSelected
                    ? 'bg-slate-100/80'
                    : isSelf
                      ? 'bg-slate-50/70'
                      : 'bg-white'
                  : activeReplay?.isDeduction || (activeReplay?.rankDelta ?? 0) < 0
                    ? 'bg-red-50/90 shadow-sm relative z-20'
                    : reachedFirst
                      ? 'bg-amber-50/90 shadow-sm relative z-20'
                      : 'bg-emerald-50/90 shadow-sm relative z-20';

                return (
                  <motion.div
                    layout="position"
                    transition={EA_SPRING.reorder}
                    key={row.member.id}
                    ref={(el) => {
                      if (el) mobileCardRefs.current.set(row.member.id, el);
                      else mobileCardRefs.current.delete(row.member.id);
                    }}
                    onClick={() => openMemberDrawer(isSelected ? null : row.member.id)}
                    className={`p-3.5 space-y-2.5 cursor-pointer transition-[background-color,box-shadow] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${targetBg}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`font-mono tabular-nums text-xs font-bold w-6 shrink-0 ${
                            row.rank === 1 && row.totalPoints > 0
                              ? 'text-amber-600'
                              : row.rank === 2 && row.totalPoints > 0
                                ? 'text-[#0F2942]'
                                : row.rank === 3 && row.totalPoints > 0
                                  ? 'text-[#C81E1E]'
                                  : 'text-slate-400'
                          }`}
                        >
                          #{row.rank}
                        </span>
                        <div
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-semibold text-white shrink-0"
                          style={{ backgroundColor: row.member.avatarColor || '#0F2942' }}
                        >
                          {getInitials(row.member.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                            <span className="truncate">{row.member.name}</span>
                            {isSelf && (
                              <span className="text-xs font-medium text-[#C81E1E] shrink-0">
                                · You
                              </span>
                            )}
                            {isReplayTarget && activeReplay && (
                              <span
                                className={`font-mono tabular-nums text-[11px] font-bold shrink-0 ${
                                  activeReplay.isDeduction || activeReplay.rankDelta < 0
                                    ? 'text-[#C81E1E]'
                                    : reachedFirst
                                      ? 'text-amber-700'
                                      : 'text-emerald-700'
                                }`}
                              >
                                {showSlideCue && activeReplay.rankDelta > 0
                                  ? `↑ ${activeReplay.rankDelta} (#${activeReplay.before.rank} → #${activeReplay.after.rank})`
                                  : showSlideCue && activeReplay.rankDelta < 0
                                    ? `↓ ${Math.abs(activeReplay.rankDelta)} (#${activeReplay.before.rank} → #${activeReplay.after.rank})`
                                    : `${formatSignedPts(activeReplay.deltaPoints)} pts`}
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {row.member.role || 'Teammate'}
                          </p>
                          {badgesByMember[row.member.id]?.length > 0 && (
                            <div className="mt-1">
                              <InlineBadgeIcons badges={badgesByMember[row.member.id]} size="sm" />
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-base font-bold font-mono tabular-nums text-slate-900">
                          <AnimatedNumber
                            value={row.totalPoints}
                            formatter={formatPoints}
                            durationMs={420}
                            pulseOnChange
                          />{' '}
                          <span className="text-xs font-normal text-slate-500">pts</span>
                        </p>
                        {timeframe === 'today' ? (
                          <p className="text-[11px] font-mono tabular-nums font-medium text-slate-500">
                            {row.entryCount} {row.entryCount === 1 ? 'entry' : 'entries'} today
                          </p>
                        ) : (
                          <p
                            className={`text-[11px] font-mono tabular-nums font-semibold ${
                              row.todayPoints > 0
                                ? 'text-emerald-700'
                                : row.todayPoints < 0
                                  ? 'text-red-700'
                                  : 'text-slate-400'
                            }`}
                          >
                            Today{' '}
                            <AnimatedNumber
                              value={row.todayPoints}
                              durationMs={420}
                              formatter={(val) => {
                                const rounded = Math.round(val * 100) / 100;
                                if (Math.abs(rounded) < 0.01) return '0';
                                return rounded > 0 ? `+${formatPoints(rounded)}` : formatPoints(rounded);
                              }}
                            />
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="relative h-1.5 w-full bg-slate-100 rounded-sm overflow-hidden">
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: ratio }}
                          transition={EA_SPRING.reorder}
                          style={{ transformOrigin: 'left center' }}
                          className={`h-full w-full ${
                            row.rank === 1
                              ? 'bg-amber-400'
                              : row.rank === 2
                                ? 'bg-[#0F2942]'
                                : row.rank === 3
                                  ? 'bg-[#C81E1E]'
                                  : 'bg-slate-400'
                          }`}
                        />
                        {isReplayTarget &&
                          activeReplay &&
                          !activeReplay.isDeduction &&
                          (replayPhase === 'sliding' || replayPhase === 'settled') &&
                          (activeReplay.claimedFirstPlace ||
                            (activeReplay.crossedMilestone !== null &&
                              activeReplay.crossedMilestone >= 500)) && (
                            <span
                              key={`m-bar-sheen-${activeReplay.id}`}
                              aria-hidden="true"
                              className="rk-sheen-overlay"
                            >
                              <span className="rk-sheen-beam" />
                            </span>
                          )}
                      </div>
                      {topCats.length > 0 && (
                        <p className="text-[11px] text-slate-500 truncate">
                          {topCats
                            .map(
                              ([name, pts]) =>
                                `${name.replace(/\s*Candidate$/i, '')} ${pts >= 0 ? `+${formatPoints(pts)}` : formatPoints(pts)}`
                            )
                            .join(' · ')}
                        </p>
                      )}
                    </div>

                    <div
                      className="flex flex-wrap items-center justify-between gap-2 pt-0.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openMemberDrawer(isSelected ? null : row.member.id)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                            isSelected
                              ? 'bg-[#0F2942] text-white'
                              : 'text-slate-700 bg-slate-100 hover:bg-slate-200'
                          }`}
                        >
                          Breakdown
                        </button>
                        {allowRowScore && (
                          <button
                            type="button"
                            onClick={() => onQuickAddScore(row.member.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#C81E1E] hover:bg-[#A61717] rounded-md transition-colors whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Score</span>
                          </button>
                        )}
                      </div>

                      {allowManageTeam &&
                        (confirmRemoveRowId === row.member.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={removingMember}
                              onClick={() => setConfirmRemoveRowId(null)}
                              className="px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={removingMember}
                              onClick={() => handleRemoveMemberById(row.member.id)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#C81E1E] rounded-md hover:bg-[#A61717] disabled:opacity-60"
                            >
                              {removingMember ? '...' : 'Confirm'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Remove ${row.member.name}`}
                            onClick={() => setConfirmRemoveRowId(row.member.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-md transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        ))}
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Desktop Executive Arcade Rankings List (Smooth Framer Motion Rank-Swap) */}
            <div className="hidden md:block overflow-x-auto">
              <div
                role="row"
                className="grid grid-cols-[48px_minmax(0,1fr)_76px_88px_216px] items-center gap-2.5 px-4 py-3 border-b border-[var(--color-ea-border)] bg-[var(--color-ea-surface)] text-[11px] font-semibold uppercase tracking-wide text-slate-500 min-w-[700px]"
              >
                <span>Rank</span>
                <span>Teammate</span>
                <span className="text-right">
                  {timeframe === 'today' ? 'Updates' : 'Today'}
                </span>
                <span className="text-right">
                  {timeframe === 'today' ? 'Today Pts' : 'Month Pts'}
                </span>
                <span className="text-right pr-1">Action</span>
              </div>

              <div className="divide-y divide-slate-100 text-sm min-w-[700px]">
                {displayRows.map((row) => {
                  const isSelected = selectedMemberId === row.member.id;
                  const allowRowScore = canModifyMemberScore(row.member);
                  const memberStreak = streakByMember.get(row.member.id) ?? 0;
                  const ratio =
                    row.totalPoints > 0
                      ? Math.min(1, Math.max(0.02, row.totalPoints / displayTopPositiveScore))
                      : 0;
                  const isSelf =
                    Boolean(currentAccountId) &&
                    (row.member.linkedAccountId === currentAccountId ||
                      row.member.id === `member-${currentAccountId}`);
                  const isReplayTarget = isReplayActive && activeReplay?.memberId === row.member.id;
                  const showSlideCue =
                    isReplayTarget && (replayPhase === 'sliding' || replayPhase === 'settled');
                  const reachedFirst =
                    isReplayTarget && activeReplay?.after.rank === 1 && (activeReplay?.rankDelta ?? 0) > 0;
                  const rowBg = !isReplayTarget
                    ? isSelected
                      ? 'bg-slate-100/80'
                      : isSelf
                        ? 'bg-[var(--color-ea-navy-soft)]/45 hover:bg-[var(--color-ea-navy-soft)]/70'
                        : 'bg-white hover:bg-[var(--color-ea-surface)]'
                    : activeReplay?.isDeduction || (activeReplay?.rankDelta ?? 0) < 0
                      ? 'bg-red-50/90 shadow-md relative z-20'
                      : reachedFirst
                        ? 'bg-amber-50/90 shadow-md relative z-20'
                        : 'bg-emerald-50/90 shadow-md relative z-20';

                  const rankBadgeClass =
                    row.rank === 1 && row.totalPoints > 0
                      ? 'bg-[var(--color-ea-gold-soft)] text-[var(--color-ea-gold)] border border-amber-200'
                      : row.rank === 2 && row.totalPoints > 0
                        ? 'bg-[var(--color-ea-silver-soft)] text-[var(--color-ea-silver)] border border-slate-200'
                        : row.rank === 3 && row.totalPoints > 0
                          ? 'bg-[var(--color-ea-bronze-soft)] text-[var(--color-ea-bronze)] border border-orange-200'
                          : 'bg-slate-50 text-slate-500 border border-transparent';

                  return (
                    <motion.div
                      layout="position"
                      transition={EA_SPRING.reorder}
                      key={row.member.id}
                      ref={(el) => {
                        if (el) desktopRowRefs.current.set(row.member.id, el);
                        else desktopRowRefs.current.delete(row.member.id);
                      }}
                      onClick={() => openMemberDrawer(isSelected ? null : row.member.id)}
                      className={`grid grid-cols-[48px_minmax(0,1fr)_76px_88px_216px] items-center gap-2.5 px-4 py-3 cursor-pointer transition-[background-color,box-shadow] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${rowBg}`}
                    >
                      <div className="font-mono tabular-nums text-xs font-bold">
                        <span
                          className={`inline-flex items-center justify-center w-8 h-7 rounded-lg ${rankBadgeClass}`}
                        >
                          #{row.rank}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold text-white shrink-0 shadow-xs"
                          style={{ backgroundColor: row.member.avatarColor || '#0F2942' }}
                        >
                          {getInitials(row.member.name)}
                        </div>
                        <div className="min-w-0 flex-1 max-w-md">
                          <p className="font-semibold text-slate-900 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                            <span className="truncate">{row.member.name}</span>
                            <InlineBadgeIcons badges={badgesByMember[row.member.id]} size="sm" />
                            {memberStreak >= 2 && (
                              <span
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[var(--color-ea-gold-soft)] text-[var(--color-ea-gold)] text-[10px] font-mono font-bold shrink-0"
                                title={`${memberStreak}-day consecutive streak`}
                              >
                                <Flame className="w-2.5 h-2.5" />
                                {memberStreak}d
                              </span>
                            )}
                            {isSelf && (
                              <span className="text-xs font-medium text-[var(--color-ea-crimson)] shrink-0">
                                · You
                              </span>
                            )}
                            {isReplayTarget && activeReplay && (
                              <span
                                className={`font-mono tabular-nums text-[11px] font-bold shrink-0 ${
                                  activeReplay.isDeduction || activeReplay.rankDelta < 0
                                    ? 'text-[var(--color-ea-crimson)]'
                                    : reachedFirst
                                      ? 'text-amber-700'
                                      : 'text-emerald-700'
                                }`}
                              >
                                {showSlideCue && activeReplay.rankDelta > 0
                                  ? `↑ ${activeReplay.rankDelta} (#${activeReplay.before.rank} → #${activeReplay.after.rank})`
                                  : showSlideCue && activeReplay.rankDelta < 0
                                    ? `↓ ${Math.abs(activeReplay.rankDelta)} (#${activeReplay.before.rank} → #${activeReplay.after.rank})`
                                    : `${formatSignedPts(activeReplay.deltaPoints)} pts`}
                              </span>
                            )}
                          </p>
                          <div className="mt-1 flex items-center gap-2 min-w-0">
                            <div className="relative h-1.5 w-44 shrink-0 bg-slate-100 rounded-full overflow-hidden">
                              <motion.div
                                initial={{ scaleX: 0 }}
                                animate={{ scaleX: ratio }}
                                transition={EA_SPRING.reorder}
                                style={{ transformOrigin: 'left center' }}
                                className={`h-full w-full rounded-full ${
                                  row.rank === 1
                                    ? 'bg-amber-400'
                                    : row.rank === 2
                                      ? 'bg-slate-600'
                                      : row.rank === 3
                                        ? 'bg-orange-500'
                                        : 'bg-slate-400'
                                }`}
                              />
                              {isReplayTarget &&
                                activeReplay &&
                                !activeReplay.isDeduction &&
                                (replayPhase === 'sliding' || replayPhase === 'settled') &&
                                (activeReplay.claimedFirstPlace ||
                                  (activeReplay.crossedMilestone !== null &&
                                    activeReplay.crossedMilestone >= 500)) && (
                                  <span
                                    key={`d-bar-sheen-${activeReplay.id}`}
                                    aria-hidden="true"
                                    className="rk-sheen-overlay"
                                  >
                                    <span className="rk-sheen-beam" />
                                  </span>
                                )}
                            </div>
                            {Object.keys(row.categoryTotals).length > 0 && (
                              <span className="text-[11px] text-slate-500 truncate hidden lg:inline min-w-0 flex-1">
                                {Object.entries(row.categoryTotals)
                                  .sort((a, b) => b[1] - a[1])
                                  .slice(0, 2)
                                  .map(
                                    ([name, pts]) =>
                                      `${name.replace(/\s*Candidate$/i, '')} ${pts >= 0 ? `+${formatPoints(pts)}` : formatPoints(pts)}`
                                  )
                                  .join(' · ')}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {timeframe === 'today' ? (
                        <div className="text-right font-mono tabular-nums text-xs font-semibold text-slate-600">
                          {row.entryCount}
                        </div>
                      ) : (
                        <div
                          className={`text-right font-mono tabular-nums text-xs font-semibold ${
                            row.todayPoints > 0
                              ? 'text-[var(--color-ea-emerald)]'
                              : row.todayPoints < 0
                                ? 'text-[var(--color-ea-crimson)]'
                                : 'text-slate-400'
                          }`}
                        >
                          <AnimatedNumber
                            value={row.todayPoints}
                            durationMs={420}
                            formatter={(val) => {
                              const rounded = Math.round(val * 100) / 100;
                              if (Math.abs(rounded) < 0.01) return '0';
                              return rounded > 0 ? `+${formatPoints(rounded)}` : formatPoints(rounded);
                            }}
                          />
                        </div>
                      )}

                      <div className="text-right font-mono tabular-nums font-bold text-slate-900">
                        <AnimatedNumber
                          value={row.totalPoints}
                          formatter={formatPoints}
                          durationMs={420}
                          pulseOnChange
                        />
                      </div>

                      <div
                        className="text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.96 }}
                            onClick={() =>
                              openMemberDrawer(isSelected ? null : row.member.id)
                            }
                            className={`px-3 py-1.5 text-xs font-semibold rounded-full whitespace-nowrap shrink-0 cursor-pointer ${
                              isSelected
                                ? 'bg-[var(--color-ea-navy)] text-white'
                                : 'text-slate-700 bg-[var(--color-ea-silver-soft)] hover:bg-slate-200'
                            }`}
                          >
                            Breakdown
                          </motion.button>
                          {allowRowScore && (
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.96 }}
                              onClick={() => onQuickAddScore(row.member.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[var(--color-ea-crimson)] hover:bg-[#A61717] rounded-full whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Score</span>
                            </motion.button>
                          )}
                          {allowManageTeam && (
                            confirmRemoveRowId === row.member.id ? (
                              <div className="inline-flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={removingMember}
                                  onClick={() => setConfirmRemoveRowId(null)}
                                  className="px-2 py-1 text-[11px] font-medium text-slate-600 bg-white border border-slate-300 rounded-full hover:bg-slate-50"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={removingMember}
                                  onClick={() => handleRemoveMemberById(row.member.id)}
                                  className="px-2 py-1 text-[11px] font-semibold text-white bg-[var(--color-ea-crimson)] rounded-full hover:bg-[#A61717] disabled:opacity-60"
                                >
                                  {removingMember ? '...' : 'Confirm'}
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Remove ${row.member.name}`}
                                title={`Remove ${row.member.name}`}
                                onClick={() => setConfirmRemoveRowId(row.member.id)}
                                className="inline-flex items-center gap-1 p-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-full transition-colors shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Mobile Day-Wise Grid */}
            <div className="md:hidden divide-y divide-slate-100">
              {rows.map((row) => {
                const isSelected = selectedMemberId === row.member.id;
                return (
                  <div
                    key={row.member.id}
                    onClick={() => openMemberDrawer(isSelected ? null : row.member.id)}
                    className={`p-3.5 space-y-2.5 cursor-pointer transition-colors ${
                      isSelected ? 'bg-slate-100/80' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono tabular-nums text-xs font-bold text-slate-500">
                          #{row.rank}
                        </span>
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {row.member.name}
                        </span>
                        <InlineBadgeIcons badges={badgesByMember[row.member.id]} size="sm" />
                      </div>
                      <span className="text-sm font-bold font-mono tabular-nums text-slate-900 shrink-0">
                        {formatPoints(row.totalPoints)} pts
                      </span>
                    </div>

                    {activeDates.length > 0 && (
                      <div className="grid grid-cols-3 gap-1.5">
                        {activeDates.slice(0, 6).map((dk) => {
                          const dayVal = row.dailyTotals[dk];
                          return (
                            <div
                              key={dk}
                              className="px-2 py-1.5 rounded-md bg-slate-50 border border-slate-100 flex items-center justify-between gap-1 text-[11px]"
                            >
                              <span className="text-slate-500 truncate">
                                {formatDateKeyLabel(dk, todayKey, yesterdayKey)}
                              </span>
                              <span
                                className={`font-mono tabular-nums font-semibold shrink-0 ${
                                  dayVal && dayVal > 0
                                    ? 'text-emerald-700'
                                    : dayVal && dayVal < 0
                                      ? 'text-red-700'
                                      : 'text-slate-400'
                                }`}
                              >
                                {dayVal === undefined
                                  ? '—'
                                  : dayVal > 0
                                    ? `+${formatPoints(dayVal)}`
                                    : formatPoints(dayVal)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Updated {formatUpdatedTimestamp(row.lastEntryAt)}</span>
                      <span className="font-semibold text-[#0F2942]">Breakdown →</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Day-Wise Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                    <th className="py-3 pl-5 pr-3 w-14">Rank</th>
                    <th className="py-3 px-3">Teammate</th>
                    {activeDates.map((dk) => (
                      <th key={dk} className="py-3 px-3 text-right whitespace-nowrap">
                        {formatDateKeyLabel(dk, todayKey, yesterdayKey)}
                      </th>
                    ))}
                    <th className="py-3 px-3 text-right">
                      {timeframe === 'today' ? 'Today Pts' : 'Month Pts'}
                    </th>
                    <th className="py-3 pl-3 pr-5 whitespace-nowrap">Last Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {rows.map((row) => {
                    const isSelected = selectedMemberId === row.member.id;
                    return (
                      <tr
                        key={row.member.id}
                        onClick={() =>
                          openMemberDrawer(isSelected ? null : row.member.id)
                        }
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-slate-100/80' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 pl-5 pr-3 font-mono tabular-nums text-xs font-semibold text-slate-600">
                          #{row.rank}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            <span>{row.member.name}</span>
                            <InlineBadgeIcons badges={badgesByMember[row.member.id]} size="sm" />
                          </span>
                        </td>
                        {activeDates.map((dk) => {
                          const dayVal = row.dailyTotals[dk];
                          return (
                            <td
                              key={dk}
                              className={`py-2.5 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap ${
                                dayVal && dayVal > 0
                                  ? 'text-emerald-700 font-semibold'
                                  : dayVal && dayVal < 0
                                    ? 'text-red-700 font-semibold'
                                    : 'text-slate-400'
                              }`}
                            >
                              {dayVal === undefined
                                ? '—'
                                : dayVal > 0
                                  ? `+${formatPoints(dayVal)}`
                                  : formatPoints(dayVal)}
                            </td>
                          );
                        })}
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                          {formatPoints(row.totalPoints)}
                        </td>
                        <td className="py-2.5 pl-3 pr-5 text-xs text-slate-500 whitespace-nowrap">
                          {formatUpdatedTimestamp(row.lastEntryAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Weekly Highlights (Relocated Below Rankings Table) */}
      {!loading && !hideChrome && members.length > 0 && (
        <div className="space-y-2.5 pt-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-0.5">
            <h2 className="text-sm font-bold text-slate-900 font-display">
              Weekly Highlights
            </h2>
            <span className="text-xs text-slate-500">
              Mon–Sat sprints · Sundays skipped
            </span>
          </div>

          <section
            aria-label="Weekly momentum highlights"
            className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200"
          >
            {/* Row 1: This Week & Last Week Sprint Leaders */}
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              {[
                {
                  side: weeklySprint.currentWeek,
                  note: weeklySprint.isSundayView ? 'Completed' : 'Resets Monday',
                  isCurrent: true,
                },
                {
                  side: weeklySprint.lastWeek,
                  note: 'Final',
                  isCurrent: false,
                },
              ].map(({ side, note, isCurrent }) => (
                <div
                  key={side.label}
                  className="px-4 py-3 flex items-center justify-between gap-3 min-w-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {side.leader ? (
                      <div
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
                        style={{ backgroundColor: side.leader.avatarColor }}
                      >
                        {getInitials(side.leader.memberName)}
                      </div>
                    ) : (
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                          side.tiedNames.length > 0
                            ? 'bg-amber-50 border-amber-200 text-amber-600'
                            : 'bg-slate-50 border-slate-200 text-slate-400'
                        }`}
                      >
                        <Crown className="w-4 h-4" />
                      </div>
                    )}

                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5 truncate">
                        <span className="font-semibold text-slate-700">{side.label}</span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-mono tabular-nums">{side.rangeLabel}</span>
                      </p>

                      {side.leader ? (
                        <p className="text-sm font-bold text-slate-900 truncate flex items-center gap-1.5">
                          {isCurrent && (
                            <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          )}
                          <span className="truncate">{side.leader.memberName}</span>
                        </p>
                      ) : side.tiedNames.length > 0 ? (
                        <p className="text-sm font-semibold text-amber-800 truncate">
                          {side.tiedNames.slice(0, 2).join(', ')}
                          {side.tiedNames.length > 2 ? ` +${side.tiedNames.length - 2}` : ''}
                        </p>
                      ) : (
                        <p className="text-sm font-medium text-slate-500 truncate">
                          {side.isCompleted ? 'No winner last week' : 'No leader yet'}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className={`text-xs font-bold font-mono tabular-nums whitespace-nowrap ${
                        side.leader
                          ? 'text-emerald-700'
                          : side.tiedNames.length > 0
                            ? 'text-amber-700'
                            : 'text-slate-500'
                      }`}
                    >
                      {side.leader
                        ? `+${formatPoints(side.leader.points)} pts`
                        : side.tiedNames.length > 0
                          ? `${side.tiedNames.length}-way tie`
                          : 'Open'}
                    </p>
                    <p className="text-[11px] text-slate-400 whitespace-nowrap">
                      {side.tiedNames.length > 0
                        ? `+${formatPoints(side.topPoints)} each`
                        : note}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Row 2: Rising Star (Biggest Jumper) & Friendly 1v1 Weekly Matchup */}
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200 bg-slate-50/40">
              {/* Rising Star */}
              <div className="px-4 py-3 flex items-center justify-between gap-3 min-w-0">
                <div
                  key={`rs-swap-${risingStarSwap.seq}`}
                  className={`flex items-center gap-3 min-w-0 ${
                    risingStarSwap.seq > 0
                      ? risingStarSwap.calm
                        ? 'rk-leader-swap-calm'
                        : 'rk-leader-swap'
                      : ''
                  }`}
                >
                  {risingStar.member ? (
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
                      style={{ backgroundColor: risingStar.member.avatarColor }}
                    >
                      {getInitials(risingStar.member.memberName)}
                    </div>
                  ) : (
                    <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-emerald-50 border border-emerald-200 text-emerald-700">
                      <TrendingUp className="w-4 h-4" />
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5 truncate">
                      <TrendingUp className="w-3 h-3 text-emerald-600 shrink-0" />
                      <span className="font-semibold text-slate-700">Rising Star</span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span>vs last week</span>
                    </p>
                    {risingStar.member ? (
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {risingStar.member.memberName}
                      </p>
                    ) : risingStar.tiedNames.length > 0 ? (
                      <p className="text-sm font-semibold text-amber-800 truncate">
                        {risingStar.tiedNames.slice(0, 2).join(', ')}
                        {risingStar.tiedNames.length > 2 ? ` +${risingStar.tiedNames.length - 2}` : ''}
                      </p>
                    ) : (
                      <p className="text-sm font-medium text-slate-500 truncate">
                        Open jumper slot
                      </p>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p
                    className={`text-xs font-bold font-mono tabular-nums whitespace-nowrap ${
                      risingStar.member
                        ? 'text-emerald-700'
                        : risingStar.tiedNames.length > 0
                          ? 'text-amber-700'
                          : 'text-slate-500'
                    }`}
                  >
                    {risingStar.badgeText}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono tabular-nums whitespace-nowrap">
                    {risingStar.subText}
                  </p>
                </div>
              </div>

              {/* Friendly 1v1 Weekly Matchup */}
              {weeklyMatchup && (
                <div className="px-4 py-3 flex items-center justify-between gap-3 min-w-0">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="flex items-center -space-x-2 shrink-0">
                      <span
                        className="w-8 h-8 rounded-lg border-2 border-white flex items-center justify-center text-[11px] font-bold text-white"
                        style={{ backgroundColor: weeklyMatchup.left.avatarColor }}
                        title={weeklyMatchup.left.memberName}
                      >
                        {getInitials(weeklyMatchup.left.memberName)}
                      </span>
                      {weeklyMatchup.right && (
                        <span
                          className="w-8 h-8 rounded-lg border-2 border-white flex items-center justify-center text-[11px] font-bold text-white"
                          style={{ backgroundColor: weeklyMatchup.right.avatarColor }}
                          title={weeklyMatchup.right.memberName}
                        >
                          {getInitials(weeklyMatchup.right.memberName)}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5 truncate">
                        <Swords className="w-3 h-3 text-[#C81E1E] shrink-0" />
                        <span className="font-semibold text-slate-700">
                          {weeklyMatchup.isPersonal ? 'Your Weekly Duel' : 'Closest Weekly Duel'}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span>Mon–Sat</span>
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {weeklyMatchup.headline}
                        </p>
                        <span
                          className={`text-xs font-bold font-mono tabular-nums shrink-0 ${
                            weeklyMatchup.isBye
                              ? 'text-[#0F2942]'
                              : weeklyMatchup.diffPts > 0
                                ? 'text-emerald-700'
                                : weeklyMatchup.diffPts < 0
                                  ? 'text-[#C81E1E]'
                                  : 'text-slate-500'
                          }`}
                        >
                          {!weeklyMatchup.isBye && weeklyMatchup.right && weeklyMatchup.diffPts !== 0 ? (
                            weeklyMatchup.diffPts > 0 ? (
                              weeklyMatchup.isPersonal ? (
                                <>
                                  +<AnimatedNumber value={Math.abs(weeklyMatchup.diffPts)} formatter={formatPoints} durationMs={420} /> ahead
                                </>
                              ) : (
                                <>
                                  {weeklyMatchup.left.memberName.split(' ')[0]} leads by{' '}
                                  <AnimatedNumber value={Math.abs(weeklyMatchup.diffPts)} formatter={formatPoints} durationMs={420} />
                                </>
                              )
                            ) : weeklyMatchup.isPersonal ? (
                              <>
                                -<AnimatedNumber value={Math.abs(weeklyMatchup.diffPts)} formatter={formatPoints} durationMs={420} /> behind
                              </>
                            ) : (
                              <>
                                {weeklyMatchup.right.memberName.split(' ')[0]} leads by{' '}
                                <AnimatedNumber value={Math.abs(weeklyMatchup.diffPts)} formatter={formatPoints} durationMs={420} />
                              </>
                            )
                          ) : (
                            weeklyMatchup.subText
                          )}
                        </span>
                      </div>
                      {!weeklyMatchup.isBye && weeklyMatchup.right && (
                        <div className="flex items-center gap-2">
                          <AnimatedNumber
                            value={weeklyMatchup.left.thisWeekPts}
                            formatter={formatPoints}
                            durationMs={420}
                            className="text-[10px] font-mono tabular-nums font-semibold text-slate-500 shrink-0"
                          />
                          <div className="relative h-2 flex-1 bg-red-200/80 rounded-full overflow-hidden">
                            <div
                              className="h-full w-full bg-[#0F2942] rk-bar-race"
                              style={{
                                transform: `scaleX(${Math.max(0.08, Math.min(0.92, weeklyMatchup.leftSharePct / 100))})`,
                              }}
                            />
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 w-full rk-bar-race"
                              style={{
                                transform: `translate3d(${Math.max(0.08, Math.min(0.92, weeklyMatchup.leftSharePct / 100)) * 100}%, 0, 0)`,
                              }}
                            >
                              <span className="block -ml-[1.5px] h-full w-[3px] rounded-full bg-white ring-1 ring-[#D97706]/85 shadow-xs" />
                            </span>
                          </div>
                          <AnimatedNumber
                            value={weeklyMatchup.right.thisWeekPts}
                            formatter={formatPoints}
                            durationMs={420}
                            className="text-[10px] font-mono tabular-nums font-semibold text-slate-500 shrink-0"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Instant Slide-Over Score Breakdown Drawer */}
      <AnimatePresence>
        {inspectedMember && (
          <motion.div
            key="lb-breakdown-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={`${inspectedMember.member.name} score breakdown`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: EA_DURATION.micro, ease: EA_EASE } }}
            transition={{ duration: EA_DURATION.micro, ease: EA_EASE }}
            className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
            onClick={() => openMemberDrawer(null)}
          >
            <motion.aside
              initial={{ x: 28, opacity: 0.4 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{
                x: 32,
                opacity: 0,
                transition: { duration: EA_DURATION.micro, ease: EA_EASE },
              }}
              transition={EA_SPRING.drawer}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md bg-white h-full border-l border-slate-200 flex flex-col overflow-hidden shadow-xl"
            >
            <div className="p-4 sm:p-5 border-b border-slate-200 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center text-sm font-bold text-white shrink-0"
                  style={{ backgroundColor: inspectedMember.member.avatarColor || '#0F2942' }}
                >
                  {getInitials(inspectedMember.member.name)}
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900 truncate">
                    {inspectedMember.member.name}
                  </h3>
                  <p className="text-xs text-slate-500 truncate">
                    Rank #{inspectedMember.rank} · {formatShortMonthLabel(selectedMonth)}
                    {inspectedMember.member.role ? ` · ${inspectedMember.member.role}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close score breakdown"
                onClick={() => openMemberDrawer(null)}
                className="p-2 -mr-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {formatShortMonthLabel(selectedMonth)} Total
                  </p>
                  <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                    {formatPoints(inspectedMember.totalPoints)} pts
                  </p>
                </div>
                <div className="text-right text-xs text-slate-500">
                  <p className="inline-flex items-center gap-1 font-medium text-slate-700">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>{formatUpdatedTimestamp(inspectedMember.lastEntryAt)}</span>
                  </p>
                  <p className="mt-0.5 font-mono tabular-nums">
                    Today{' '}
                    {inspectedMember.todayPoints > 0
                      ? `+${formatPoints(inspectedMember.todayPoints)}`
                      : inspectedMember.todayPoints < 0
                        ? formatPoints(inspectedMember.todayPoints)
                        : '0'}
                  </p>
                </div>
              </div>

              <DrawerBadgeList badges={badgesByMember[inspectedMember.member.id]} />

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-700">Where Points Came From</p>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">
                    {inspectedSources.length}{' '}
                    {inspectedSources.length === 1 ? 'category' : 'categories'}
                  </span>
                </div>
                {inspectedSources.length === 0 ? (
                  <p className="text-xs text-slate-500">No point categories recorded yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {inspectedSources.map((src) => {
                      const sharePct =
                        inspectedMember.totalPoints > 0 && src.points > 0
                          ? Math.min(
                              100,
                              Math.round((src.points / inspectedMember.totalPoints) * 100)
                            )
                          : 0;
                      return (
                        <div key={src.name} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-slate-800 truncate">
                              {src.name}{' '}
                              <span className="font-mono tabular-nums text-slate-400">
                                ({src.qty}x)
                              </span>
                            </span>
                            <span
                              className={`font-mono tabular-nums font-semibold shrink-0 ${
                                src.points >= 0 ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              {src.points >= 0
                                ? `+${formatPoints(src.points)}`
                                : formatPoints(src.points)}{' '}
                              <span className="text-slate-400 font-normal">({sharePct}%)</span>
                            </span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-100 rounded-sm overflow-hidden">
                            <motion.div
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: src.points > 0 ? Math.min(1, sharePct / 100) : 0 }}
                              transition={EA_SPRING.reorder}
                              style={{ transformOrigin: 'left center' }}
                              className="h-full w-full bg-[#0F2942]"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-2.5">
                <p className="text-xs font-semibold text-slate-700">Day-Wise Totals</p>
                {Object.keys(inspectedMember.dailyTotals).length === 0 ? (
                  <p className="text-xs text-slate-500">No daily scores recorded this month.</p>
                ) : (
                  <div className="space-y-1.5">
                    {Object.entries(inspectedMember.dailyTotals)
                      .sort((a, b) => b[0].localeCompare(a[0]))
                      .map(([dk, pts]) => (
                        <div key={dk} className="flex items-center justify-between text-xs">
                          <span className="text-slate-700">
                            {formatDateKeyLabel(dk, todayKey, yesterdayKey)} ({dk})
                          </span>
                          <span className="font-mono tabular-nums font-medium text-slate-900">
                            {pts >= 0 ? `+${formatPoints(pts)}` : formatPoints(pts)}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-700">
                    Every Score Entry ({inspectedEntries.length})
                  </p>
                  {canModifyMemberScore(inspectedMember.member) && (
                    <button
                      type="button"
                      onClick={() => onQuickAddScore(inspectedMember.member.id)}
                      className="text-xs font-semibold text-[#C81E1E] hover:text-[#A61717]"
                    >
                      + Add Score
                    </button>
                  )}
                </div>
                {inspectedEntries.length === 0 ? (
                  <p className="text-xs text-slate-500">No entries this month.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {inspectedEntries.map((entry) => {
                      const ms = entry.createdAt?.toMillis?.() ?? 0;
                      const editable = canEditEntry(entry);
                      const deletable = canDeleteEntry(entry);
                      return (
                        <li key={entry.id} className="py-2.5 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-900 truncate">
                              {entry.metricName}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className={`font-mono tabular-nums font-semibold ${
                                  entry.totalPoints >= 0 ? 'text-emerald-700' : 'text-red-700'
                                }`}
                              >
                                {entry.totalPoints >= 0
                                  ? `+${formatPoints(entry.totalPoints)}`
                                  : formatPoints(entry.totalPoints)}
                              </span>
                              {(editable || deletable) && (
                                <>
                                  {editable && (
                                    <button
                                      type="button"
                                      aria-label="Edit score entry"
                                      onClick={() => onEditEntry(entry)}
                                      className="p-2 text-slate-400 hover:text-[#0F2942] rounded-md"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {deletable && (
                                    <button
                                      type="button"
                                      aria-label="Delete score entry"
                                      onClick={() => onDeleteEntry(entry.id)}
                                      className="p-2 text-slate-400 hover:text-red-700 rounded-md"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                          <p className="text-[11px] font-mono tabular-nums text-slate-500">
                            {entry.basePoints} pts × {entry.multiplier}x ={' '}
                            {entry.totalPoints >= 0
                              ? `+${formatPoints(entry.totalPoints)}`
                              : formatPoints(entry.totalPoints)}
                          </p>
                          {entry.note && <p className="text-slate-600 truncate">{entry.note}</p>}
                          <p className="text-slate-400">
                            {formatUpdatedTimestamp(ms)} · by {entry.submittedByName}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            {isAdmin ? (
              <div className="p-4 pb-safe border-t border-slate-200 bg-slate-50 space-y-2">
                {removeError && (
                  <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-2.5 py-1.5">
                    {removeError}
                  </p>
                )}
                {!confirmRemoveMember ? (
                  <button
                    type="button"
                    onClick={() => setConfirmRemoveMember(true)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove Teammate from Board</span>
                  </button>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs text-red-800 font-medium">
                      Remove {inspectedMember.member.name} and delete all their scores on this board?
                    </p>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={removingMember}
                        onClick={() => setConfirmRemoveMember(false)}
                        className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={removingMember}
                        onClick={handleRemoveInspectedMember}
                        className="px-3 py-2 text-xs font-semibold text-white bg-[#C81E1E] rounded-md hover:bg-[#A61717] disabled:opacity-60"
                      >
                        {removingMember ? 'Removing...' : 'Remove + Delete Scores'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 pb-safe border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                <p className="text-xs text-slate-600">
                  {isSignedIn
                    ? 'Sign in with the board admin account to remove teammates or edit others\u2019 scores.'
                    : 'Sign in with the board admin account to remove teammates or edit scores.'}
                </p>
                {!isSignedIn && onRequireLogin && (
                  <button
                    type="button"
                    onClick={() =>
                      onRequireLogin('Sign in with your board admin email to manage teammates.')
                    }
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0F2942] rounded-md hover:bg-[#163A5F] whitespace-nowrap shrink-0"
                  >
                    Sign In
                  </button>
                )}
              </div>
            )}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
