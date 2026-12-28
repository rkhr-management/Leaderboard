import { BoardMember, LeaderboardRow, ScoreEntry, VALIDATION_LIMITS } from '../types';
import { computeMemberStreak, roundPts } from './engagement';

export interface PodiumSlot<T> {
  item: T | null;
  place: 1 | 2 | 3;
  slotIdx: 0 | 1 | 2;
}

export interface StreakLeaderInfo {
  memberId: string;
  memberName: string;
  avatarColor: string;
  streakDays: number;
}

export interface TopSourceInfo {
  name: string;
  totalPoints: number;
  sharePct: number;
  count: number;
}

export interface LeaderboardKpiStats {
  teamTotalPoints: number;
  todayVelocityPoints: number;
  dailyTeamTarget: number;
  velocityPct: number;
  activeContributors: number;
  totalMembers: number;
  streakLeader: StreakLeaderInfo | null;
  topSource: TopSourceInfo | null;
  stageBreakdown: TopSourceInfo[];
}

export function computeProgressPct(current: number, target: number): number {
  if (!Number.isFinite(target) || target <= 0) return 0;
  if (!Number.isFinite(current) || current <= 0) return 0;
  return Math.min(100, Math.round((current / target) * 100));
}

/**
 * Returns top-three items in classic elevated podium display order: [2nd, 1st, 3rd].
 * Returns [] when there are no items; otherwise fills missing slots with null.
 */
export function getPodiumOrder<T>(topThree: readonly T[]): PodiumSlot<T>[] {
  if (topThree.length === 0) return [];
  return [
    { item: topThree[1] ?? null, place: 2, slotIdx: 1 },
    { item: topThree[0] ?? null, place: 1, slotIdx: 0 },
    { item: topThree[2] ?? null, place: 3, slotIdx: 2 },
  ];
}

export function computeLeaderboardKpiStats(params: {
  rows: readonly LeaderboardRow[];
  entries: readonly ScoreEntry[];
  members: readonly BoardMember[];
  dailyMemberTarget?: number;
  referenceMs?: number;
}): LeaderboardKpiStats {
  const {
    rows,
    entries,
    members,
    dailyMemberTarget = VALIDATION_LIMITS.DEFAULT_DAILY_TARGET,
    referenceMs = Date.now(),
  } = params;

  const safeMemberTarget =
    Number.isFinite(dailyMemberTarget) && dailyMemberTarget >= 1
      ? dailyMemberTarget
      : VALIDATION_LIMITS.DEFAULT_DAILY_TARGET;

  const teamTotalPoints = roundPts(rows.reduce((sum, r) => sum + r.totalPoints, 0));
  const todayVelocityPoints = roundPts(rows.reduce((sum, r) => sum + r.todayPoints, 0));
  const dailyTeamTarget = Math.max(1, Math.round(safeMemberTarget * Math.max(1, members.length)));
  const velocityPct = computeProgressPct(todayVelocityPoints, dailyTeamTarget);
  const activeContributors = rows.filter((r) => r.entryCount > 0).length;

  const pointsByMember = new Map<string, number>();
  for (const r of rows) {
    pointsByMember.set(r.member.id, r.totalPoints);
  }

  let streakLeader: StreakLeaderInfo | null = null;
  let bestStreak = 0;
  let bestPoints = -Infinity;

  for (const member of members) {
    const streakDays = computeMemberStreak(member.id, entries as ScoreEntry[], referenceMs);
    if (streakDays <= 0) continue;
    const memberPoints = pointsByMember.get(member.id) ?? 0;
    const isBetter =
      streakDays > bestStreak ||
      (streakDays === bestStreak && memberPoints > bestPoints) ||
      (streakDays === bestStreak &&
        memberPoints === bestPoints &&
        streakLeader !== null &&
        member.name.localeCompare(streakLeader.memberName) < 0);

    if (isBetter) {
      bestStreak = streakDays;
      bestPoints = memberPoints;
      streakLeader = {
        memberId: member.id,
        memberName: member.name,
        avatarColor: member.avatarColor || '#0F2942',
        streakDays,
      };
    }
  }

  const byMetric = new Map<string, { totalPoints: number; count: number }>();
  let totalPositivePoints = 0;

  for (const entry of entries) {
    if (!Number.isFinite(entry.totalPoints) || entry.totalPoints <= 0) continue;
    const key = entry.metricName.trim() || 'Other';
    const current = byMetric.get(key) ?? { totalPoints: 0, count: 0 };
    current.totalPoints = roundPts(current.totalPoints + entry.totalPoints);
    current.count += entry.multiplier > 0 ? entry.multiplier : 1;
    byMetric.set(key, current);
    totalPositivePoints = roundPts(totalPositivePoints + entry.totalPoints);
  }

  const stageBreakdown: TopSourceInfo[] = Array.from(byMetric.entries())
    .map(([name, bucket]) => ({
      name,
      totalPoints: bucket.totalPoints,
      count: roundPts(bucket.count),
      sharePct: computeProgressPct(bucket.totalPoints, totalPositivePoints),
    }))
    .sort((a, b) => b.totalPoints - a.totalPoints || a.name.localeCompare(b.name));

  return {
    teamTotalPoints,
    todayVelocityPoints,
    dailyTeamTarget,
    velocityPct,
    activeContributors,
    totalMembers: members.length,
    streakLeader,
    topSource: stageBreakdown[0] ?? null,
    stageBreakdown,
  };
}
