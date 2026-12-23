import { BoardMember, ScoreEntry } from '../types';
import { getCurrentMonthKey, toMonthKey } from './dateUtils';
import { computeMonthRankings } from './engagement';

export interface PodiumWinner {
  place: 1 | 2 | 3;
  memberId: string;
  memberName: string;
  avatarColor: string;
  totalPoints: number;
  entryCount: number;
}

export interface MonthlyHallOfFameEntry {
  monthKey: string;
  winners: PodiumWinner[];
  totalBoardPoints: number;
}

function roundPts(val: number): number {
  return Math.round(val * 100) / 100;
}

function collectMonthKeysWithEntries(entries: ScoreEntry[]): string[] {
  const set = new Set<string>();
  for (const entry of entries) {
    const ms = entry.createdAt?.toMillis?.() ?? 0;
    if (!ms) continue;
    set.add(toMonthKey(ms));
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

/**
 * Returns the permanent Top 3 Hall of Fame for every completed month (< currentMonthKey)
 * that has positive scoring activity. Sorted newest month first.
 */
export function computeMonthlyHallOfFame(
  members: BoardMember[],
  entries: ScoreEntry[],
  currentMonthKey: string = getCurrentMonthKey()
): MonthlyHallOfFameEntry[] {
  const completedMonthKeys = collectMonthKeysWithEntries(entries).filter(
    (mk) => mk < currentMonthKey
  );

  const memberColorById = new Map<string, string>();
  for (const m of members) {
    memberColorById.set(m.id, m.avatarColor || '#0F2942');
  }

  const hall: MonthlyHallOfFameEntry[] = [];
  for (const monthKey of completedMonthKeys) {
    const rankings = computeMonthRankings(members, entries, monthKey);
    const positive = rankings.filter((r) => r.totalPoints > 0);
    if (positive.length === 0) continue;

    const totalBoardPoints = roundPts(positive.reduce((sum, r) => sum + r.totalPoints, 0));
    const winners: PodiumWinner[] = positive.slice(0, 3).map((r, idx) => ({
      place: (idx + 1) as 1 | 2 | 3,
      memberId: r.memberId,
      memberName: r.memberName,
      avatarColor: memberColorById.get(r.memberId) || '#0F2942',
      totalPoints: r.totalPoints,
      entryCount: r.entryCount,
    }));

    hall.push({
      monthKey,
      winners,
      totalBoardPoints,
    });
  }

  return hall;
}
