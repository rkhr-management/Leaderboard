import { BoardMember, ScoreEntry } from '../types';
import { toDateKey, toMonthKey } from './dateUtils';

export type BadgeId = 'top_closer' | 'linkedin_pro' | 'review_star' | 'zero_dropoffs';

export interface EarnedBadge {
  id: BadgeId;
  label: string;
  reason: string;
}

export interface RankStanding {
  memberId: string;
  memberName: string;
  totalPoints: number;
  entryCount: number;
  rank: number;
}

export interface RankPreviewResult {
  beforeRank: number;
  afterRank: number;
  beforeTotal: number;
  afterTotal: number;
  buttonHint: string;
  isRankUp: boolean;
}

export interface CelebrationEvent {
  id: string;
  memberName: string;
  deltaPoints: number;
  headline: string;
  sublabel: string;
  confetti: boolean;
  kind: 'minor' | 'major';
}

export function roundPts(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatSignedPts(value: number): string {
  const rounded = roundPts(value);
  const formatted = Number.isInteger(rounded)
    ? rounded.toLocaleString()
    : rounded.toFixed(1);
  return rounded >= 0 ? `+${formatted}` : formatted;
}

export function formatAbsPts(value: number): string {
  const rounded = Math.abs(roundPts(value));
  return Number.isInteger(rounded)
    ? rounded.toLocaleString()
    : rounded.toFixed(1);
}

/**
 * Matches positive Candidate Joined / source placement items
 * while excluding drop-off / exit / review entries.
 */
export function isPlacementMetric(
  metricName: string,
  metricId = '',
  points = 0
): boolean {
  if (points <= 0) return false;
  const name = metricName.trim().toLowerCase();
  const id = metricId.trim().toLowerCase();

  if (
    name.includes('exit') ||
    name.includes('not appeared') ||
    name.includes('not interested') ||
    name.includes('declined') ||
    name.includes('another company') ||
    name.includes('no-show') ||
    name.includes('backout') ||
    name.includes('review') ||
    name.includes('shortlisted') ||
    name.includes('interview') ||
    name.includes('offer released')
  ) {
    return false;
  }

  return (
    id === 'stage-candidate-joined' ||
    id.startsWith('source-') ||
    name.includes('joined') ||
    name === 'shine' ||
    name.includes('naukri') ||
    name.includes('linkedin') ||
    /\bref\b/.test(name)
  );
}

function isLinkedInPlacement(metricName: string, metricId = '', points = 0): boolean {
  if (points <= 0) return false;
  const name = metricName.trim().toLowerCase();
  const id = metricId.trim().toLowerCase();
  if (name.includes('exit') || name.includes('declined')) return false;
  return id === 'source-linkedin' || name.includes('linkedin');
}

function isGoogleReview(metricName: string, metricId = '', points = 0): boolean {
  if (points <= 0) return false;
  const name = metricName.trim().toLowerCase();
  const id = metricId.trim().toLowerCase();
  return id === 'bonus-google-review' || name.includes('google review');
}

export function computeMemberTodayPoints(
  memberId: string,
  entries: ScoreEntry[],
  referenceMs: number = Date.now()
): number {
  const todayKey = toDateKey(referenceMs);
  let sum = 0;
  for (const entry of entries) {
    if (entry.memberId !== memberId) continue;
    const ms = entry.createdAt?.toMillis?.() ?? 0;
    if (!ms) continue;
    if (toDateKey(ms) === todayKey) {
      sum += entry.totalPoints;
    }
  }
  return roundPts(sum);
}

/**
 * Counts consecutive non-Sunday calendar days where the member has net positive points (> 0).
 * Sundays are skipped automatically. If today (when not Sunday) has no positive log yet,
 * starts checking from the previous non-Sunday so active streaks stay alive until end of day.
 */
export function computeMemberStreak(
  memberId: string,
  entries: ScoreEntry[],
  referenceMs: number = Date.now()
): number {
  const dailyNet = new Map<string, number>();
  for (const entry of entries) {
    if (entry.memberId !== memberId) continue;
    const ms = entry.createdAt?.toMillis?.() ?? 0;
    if (!ms) continue;
    const key = toDateKey(ms);
    dailyNet.set(key, roundPts((dailyNet.get(key) ?? 0) + entry.totalPoints));
  }

  if (dailyNet.size === 0) return 0;

  const cursor = new Date(referenceMs);
  cursor.setHours(12, 0, 0, 0);

  // Skip Sunday if today is Sunday
  while (cursor.getDay() === 0) {
    cursor.setDate(cursor.getDate() - 1);
  }

  // Grace rule: if today has no positive log yet, start counting from the prior non-Sunday
  const todayNet = dailyNet.get(toDateKey(cursor.getTime())) ?? 0;
  if (todayNet <= 0) {
    cursor.setDate(cursor.getDate() - 1);
    while (cursor.getDay() === 0) {
      cursor.setDate(cursor.getDate() - 1);
    }
  }

  let streak = 0;
  // Bound loop to 366 days for safety
  for (let i = 0; i < 366; i++) {
    while (cursor.getDay() === 0) {
      cursor.setDate(cursor.getDate() - 1);
    }
    const key = toDateKey(cursor.getTime());
    const net = dailyNet.get(key) ?? 0;
    if (net > 0) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  return streak;
}

export function computeMonthRankings(
  members: BoardMember[],
  entries: ScoreEntry[],
  monthKey: string
): RankStanding[] {
  const totals = new Map<string, { totalPoints: number; entryCount: number }>();
  for (const m of members) {
    totals.set(m.id, { totalPoints: 0, entryCount: 0 });
  }

  for (const entry of entries) {
    const ms = entry.createdAt?.toMillis?.() ?? Date.now();
    if (toMonthKey(ms) !== monthKey) continue;
    const bucket = totals.get(entry.memberId);
    if (!bucket) continue;
    bucket.totalPoints += entry.totalPoints;
    bucket.entryCount += 1;
  }

  const list: RankStanding[] = members.map((m) => {
    const stats = totals.get(m.id) ?? { totalPoints: 0, entryCount: 0 };
    return {
      memberId: m.id,
      memberName: m.name,
      totalPoints: roundPts(stats.totalPoints),
      entryCount: stats.entryCount,
      rank: 0,
    };
  });

  list.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.entryCount !== a.entryCount) return b.entryCount - a.entryCount;
    return a.memberName.localeCompare(b.memberName);
  });

  let rank = 1;
  list.forEach((row, idx) => {
    if (idx > 0 && row.totalPoints < list[idx - 1].totalPoints) {
      rank = idx + 1;
    }
    row.rank = rank;
  });

  return list;
}

function rankListCopy(list: RankStanding[]): RankStanding[] {
  const copy = list.map((r) => ({ ...r }));
  copy.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.entryCount !== a.entryCount) return b.entryCount - a.entryCount;
    return a.memberName.localeCompare(b.memberName);
  });
  let rank = 1;
  copy.forEach((row, idx) => {
    if (idx > 0 && row.totalPoints < copy[idx - 1].totalPoints) {
      rank = idx + 1;
    }
    row.rank = rank;
  });
  return copy;
}

export function simulateRankPreview(params: {
  members: BoardMember[];
  entries: ScoreEntry[];
  monthKey: string;
  memberId: string;
  deltaPoints: number;
  addedEntryCount?: number;
}): RankPreviewResult | null {
  if (params.members.length === 0) return null;
  const before = computeMonthRankings(params.members, params.entries, params.monthKey);
  const current = before.find((r) => r.memberId === params.memberId);
  if (!current) return null;

  const addedCount = params.addedEntryCount ?? 1;
  const afterRaw = before.map((r) =>
    r.memberId === params.memberId
      ? {
          ...r,
          totalPoints: roundPts(r.totalPoints + params.deltaPoints),
          entryCount: r.entryCount + addedCount,
        }
      : { ...r }
  );
  const after = rankListCopy(afterRaw);
  const projected = after.find((r) => r.memberId === params.memberId)!;

  let buttonHint = '';
  const isRankUp = params.deltaPoints > 0 && projected.rank < current.rank;

  if (params.deltaPoints > 0) {
    if (current.entryCount === 0 && current.totalPoints === 0) {
      buttonHint = `Joins #${projected.rank}`;
    } else if (projected.rank < current.rank) {
      buttonHint = `#${current.rank} → #${projected.rank}!`;
    } else if (projected.rank === 1) {
      const second = after.find((r) => r.memberId !== params.memberId);
      const lead = second ? roundPts(projected.totalPoints - second.totalPoints) : 0;
      buttonHint =
        before.length > 1 && lead > 0
          ? `Extends #1 (+${formatAbsPts(lead)})`
          : 'Keeps #1';
    } else {
      const ahead = [...after]
        .filter((r) => r.rank < projected.rank && r.totalPoints > projected.totalPoints)
        .sort((a, b) => a.totalPoints - b.totalPoints)[0];
      if (ahead) {
        const gap = roundPts(ahead.totalPoints - projected.totalPoints);
        buttonHint = `${formatAbsPts(gap)} pts to #${ahead.rank}`;
      } else {
        buttonHint = `Stays #${projected.rank}`;
      }
    }
  } else if (params.deltaPoints < 0) {
    if (projected.rank > current.rank) {
      buttonHint = `Drops #${current.rank} → #${projected.rank}`;
    } else {
      buttonHint = `Now #${projected.rank}`;
    }
  }

  return {
    beforeRank: current.rank,
    afterRank: projected.rank,
    beforeTotal: current.totalPoints,
    afterTotal: projected.totalPoints,
    buttonHint,
    isRankUp,
  };
}

export function detectCrossedMilestone(
  beforeTotal: number,
  afterTotal: number
): number | null {
  if (afterTotal <= beforeTotal) return null;
  const fixedMilestones = [250, 500, 1000];
  let highest: number | null = null;

  for (const m of fixedMilestones) {
    if (beforeTotal < m && afterTotal >= m) {
      highest = m;
    }
  }

  if (afterTotal >= 1500) {
    const startStep = Math.max(1500, Math.floor(beforeTotal / 500) * 500 + 500);
    for (let m = startStep; m <= afterTotal; m += 500) {
      if (beforeTotal < m && afterTotal >= m) {
        highest = m;
      }
    }
  }

  return highest;
}

export function evaluateCelebration(params: {
  members: BoardMember[];
  entries: ScoreEntry[];
  monthKey: string;
  memberId: string;
  memberName: string;
  items: Array<{
    metricId: string;
    metricName: string;
    basePoints: number;
    multiplier: number;
  }>;
}): CelebrationEvent | null {
  const deltaPoints = roundPts(
    params.items.reduce((sum, item) => sum + item.basePoints * item.multiplier, 0)
  );
  if (deltaPoints === 0) return null;

  // Negative submissions stay quiet (no celebration pop/confetti)
  if (deltaPoints < 0) return null;

  const preview = simulateRankPreview({
    members: params.members,
    entries: params.entries,
    monthKey: params.monthKey,
    memberId: params.memberId,
    deltaPoints,
    addedEntryCount: params.items.length,
  });

  const hasPlacement = params.items.some((item) =>
    isPlacementMetric(item.metricName, item.metricId, item.basePoints)
  );
  const crossedMilestone = preview
    ? detectCrossedMilestone(preview.beforeTotal, preview.afterTotal)
    : null;
  const isRankUp = Boolean(
    preview && preview.beforeRank > preview.afterRank && preview.beforeTotal > 0
  );

  const isMajor = hasPlacement || isRankUp || crossedMilestone !== null;
  const reasons: string[] = [];

  if (crossedMilestone !== null) {
    reasons.push(`${crossedMilestone.toLocaleString()} pts milestone!`);
  }
  if (isRankUp && preview) {
    reasons.push(`Rank up! #${preview.beforeRank} → #${preview.afterRank}`);
  }
  if (hasPlacement && reasons.length === 0) {
    reasons.push('Placement logged!');
  }

  return {
    id: `cel-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    memberName: params.memberName,
    deltaPoints,
    headline: `${formatSignedPts(deltaPoints)}!`,
    sublabel: reasons.length > 0 ? reasons.join(' · ') : `${params.memberName}`,
    confetti: isMajor,
    kind: isMajor ? 'major' : 'minor',
  };
}

export function computeBadgesByMember(
  members: BoardMember[],
  entries: ScoreEntry[],
  monthKey: string
): Record<string, EarnedBadge[]> {
  const result: Record<string, EarnedBadge[]> = {};
  const stats = new Map<
    string,
    {
      placementCount: number;
      linkedInPoints: number;
      reviewCount: number;
      positiveEntries: number;
      negativeEntries: number;
    }
  >();

  for (const m of members) {
    result[m.id] = [];
    stats.set(m.id, {
      placementCount: 0,
      linkedInPoints: 0,
      reviewCount: 0,
      positiveEntries: 0,
      negativeEntries: 0,
    });
  }

  for (const entry of entries) {
    const ms = entry.createdAt?.toMillis?.() ?? Date.now();
    if (toMonthKey(ms) !== monthKey) continue;
    const bucket = stats.get(entry.memberId);
    if (!bucket) continue;

    const qty = entry.multiplier > 0 ? entry.multiplier : 1;
    if (entry.totalPoints > 0) {
      bucket.positiveEntries += 1;
    } else if (entry.totalPoints < 0) {
      bucket.negativeEntries += 1;
    }

    if (isPlacementMetric(entry.metricName, entry.metricId, entry.totalPoints)) {
      bucket.placementCount = roundPts(bucket.placementCount + qty);
    }
    if (isLinkedInPlacement(entry.metricName, entry.metricId, entry.totalPoints)) {
      bucket.linkedInPoints = roundPts(bucket.linkedInPoints + entry.totalPoints);
    }
    if (isGoogleReview(entry.metricName, entry.metricId, entry.totalPoints)) {
      bucket.reviewCount = roundPts(bucket.reviewCount + qty);
    }
  }

  const findSoleLeaderId = (
    getter: (s: {
      placementCount: number;
      linkedInPoints: number;
      reviewCount: number;
    }) => number,
    minValue: number
  ): string | null => {
    let bestVal = 0;
    let leaders: string[] = [];
    for (const m of members) {
      const s = stats.get(m.id);
      if (!s) continue;
      const val = getter(s);
      if (val < minValue) continue;
      if (val > bestVal) {
        bestVal = val;
        leaders = [m.id];
      } else if (val === bestVal) {
        leaders.push(m.id);
      }
    }
    return leaders.length === 1 ? leaders[0] : null;
  };

  const topCloserId = findSoleLeaderId((s) => s.placementCount, 1);
  const linkedInProId = findSoleLeaderId((s) => s.linkedInPoints, 0.01);
  const reviewStarId = findSoleLeaderId((s) => s.reviewCount, 1);

  for (const m of members) {
    const s = stats.get(m.id);
    if (!s) continue;
    const earned: EarnedBadge[] = [];

    if (topCloserId === m.id) {
      earned.push({
        id: 'top_closer',
        label: 'Top Closer',
        reason: `Most placements this month (${s.placementCount})`,
      });
    }
    if (linkedInProId === m.id) {
      earned.push({
        id: 'linkedin_pro',
        label: 'LinkedIn Pro',
        reason: `Top LinkedIn points (+${formatAbsPts(s.linkedInPoints)} pts)`,
      });
    }
    if (reviewStarId === m.id) {
      earned.push({
        id: 'review_star',
        label: 'Review Star',
        reason: `Most Google Reviews (${s.reviewCount})`,
      });
    }
    if (s.positiveEntries >= 3 && s.negativeEntries === 0) {
      earned.push({
        id: 'zero_dropoffs',
        label: 'Zero Drop-offs',
        reason: `Clean sheet · ${s.positiveEntries} positive logs, 0 negatives`,
      });
    }

    result[m.id] = earned;
  }

  return result;
}
