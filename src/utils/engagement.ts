import { BoardMember, BoardMetric, ScoreEntry } from '../types';
import { toDateKey, toMonthKey } from './dateUtils';

export type BadgeId =
  | 'top_closer'
  | 'interview_pro'
  | 'linkedin_pro'
  | 'naukri_specialist'
  | 'shine_specialist'
  | 'review_star'
  | 'consistency_champ'
  | 'hot_hand'
  | 'speedy_closer'
  | 'zero_dropoffs';

export type BadgeCategory = 'placements' | 'momentum' | 'milestones';

export interface BadgeCatalogEntry {
  id: BadgeId;
  label: string;
  category: BadgeCategory;
  categoryLabel: string;
  howToEarn: string;
  shortRule: string;
  minLabel: string;
  unitSuffix: string;
  isMilestone: boolean;
  minValue: number;
  accentHex: string;
}

export const BADGE_CATALOG: BadgeCatalogEntry[] = [
  {
    id: 'top_closer',
    label: 'Top Closer',
    category: 'placements',
    categoryLabel: 'Placements & Sources',
    howToEarn:
      'Lead the board in total positive placements (Candidate Joined & source joins) this month.',
    shortRule: 'Most placements this month',
    minLabel: '1+ placement',
    unitSuffix: 'joined',
    isMilestone: false,
    minValue: 1,
    accentHex: '#D97706',
  },
  {
    id: 'interview_pro',
    label: 'Interview Pro',
    category: 'placements',
    categoryLabel: 'Placements & Sources',
    howToEarn:
      'Lead the board in total positive Interview Appeared logs this month. No-shows are excluded.',
    shortRule: 'Most interviews appeared',
    minLabel: '1+ interview',
    unitSuffix: 'interviews',
    isMilestone: false,
    minValue: 1,
    accentHex: '#4F46E5',
  },
  {
    id: 'linkedin_pro',
    label: 'LinkedIn Pro',
    category: 'placements',
    categoryLabel: 'Placements & Sources',
    howToEarn:
      'Lead the board in positive LinkedIn placement points this month. Exit deductions are excluded.',
    shortRule: 'Top LinkedIn points',
    minLabel: '1+ LinkedIn pt',
    unitSuffix: 'pts',
    isMilestone: false,
    minValue: 0.01,
    accentHex: '#2563EB',
  },
  {
    id: 'naukri_specialist',
    label: 'Naukri Specialist',
    category: 'placements',
    categoryLabel: 'Placements & Sources',
    howToEarn:
      'Lead the board in positive Naukri placement points this month. Exit deductions are excluded.',
    shortRule: 'Top Naukri points',
    minLabel: '1+ Naukri pt',
    unitSuffix: 'pts',
    isMilestone: false,
    minValue: 0.01,
    accentHex: '#0F2942',
  },
  {
    id: 'shine_specialist',
    label: 'Shine Specialist',
    category: 'placements',
    categoryLabel: 'Placements & Sources',
    howToEarn:
      'Lead the board in positive Shine placement points this month. Exit deductions are excluded.',
    shortRule: 'Top Shine points',
    minLabel: '1+ Shine pt',
    unitSuffix: 'pts',
    isMilestone: false,
    minValue: 0.01,
    accentHex: '#EA580C',
  },
  {
    id: 'review_star',
    label: 'Review Star',
    category: 'placements',
    categoryLabel: 'Placements & Sources',
    howToEarn:
      'Lead the board in verified Google Reviews logged from clients or candidates this month.',
    shortRule: 'Most Google Reviews',
    minLabel: '1+ review',
    unitSuffix: 'reviews',
    isMilestone: false,
    minValue: 1,
    accentHex: '#D97706',
  },
  {
    id: 'consistency_champ',
    label: 'Consistency Champ',
    category: 'momentum',
    categoryLabel: 'Momentum',
    howToEarn:
      'Hold the longest active streak of consecutive positive days. Sundays are skipped automatically.',
    shortRule: 'Longest active streak',
    minLabel: '2+ day streak',
    unitSuffix: 'days',
    isMilestone: false,
    minValue: 2,
    accentHex: '#B45309',
  },
  {
    id: 'hot_hand',
    label: 'Hot Hand',
    category: 'momentum',
    categoryLabel: 'Momentum',
    howToEarn:
      'Post the highest net positive total score in a single calendar day during the selected month.',
    shortRule: 'Best single-day score',
    minLabel: 'Net positive day',
    unitSuffix: 'pts/day',
    isMilestone: false,
    minValue: 0.01,
    accentHex: '#C81E1E',
  },
  {
    id: 'speedy_closer',
    label: 'Speedy Closer',
    category: 'momentum',
    categoryLabel: 'Momentum',
    howToEarn:
      'Log the most positive placements inside any rolling 7-calendar-day window during the selected month.',
    shortRule: 'Most placements in 7 days',
    minLabel: '2+ in 7 days',
    unitSuffix: 'in 7d',
    isMilestone: false,
    minValue: 2,
    accentHex: '#0D9488',
  },
  {
    id: 'zero_dropoffs',
    label: 'Zero Drop-offs',
    category: 'milestones',
    categoryLabel: 'Milestones',
    howToEarn:
      'Keep a spotless month with at least 3 positive score logs and zero negative deductions.',
    shortRule: 'Clean sheet · 3+ logs, 0 negatives',
    minLabel: '3+ positive, 0 neg',
    unitSuffix: 'logs',
    isMilestone: true,
    minValue: 3,
    accentHex: '#059669',
  },
];

export const BADGE_CATALOG_MAP: Record<BadgeId, BadgeCatalogEntry> = BADGE_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<BadgeId, BadgeCatalogEntry>
);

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

export interface BadgeContender {
  memberId: string;
  memberName: string;
  avatarColor: string;
  value: number;
  formattedValue: string;
  detail?: string;
}

export interface BadgeShowcaseItem {
  catalog: BadgeCatalogEntry;
  status: 'claimed' | 'tied' | 'open';
  soleLeader: BadgeContender | null;
  tiedLeaders: BadgeContender[];
  milestoneHolders: BadgeContender[];
  topContenders: BadgeContender[];
  statusLine: string;
  personalHint: string | null;
  isHeldByCurrentUser: boolean;
  currentUserProgressRatio: number | null;
}

export interface BadgeShowcaseSummary {
  items: BadgeShowcaseItem[];
  claimedCount: number;
  tiedCount: number;
  openCount: number;
}

export interface WeeklySprintSide {
  label: string;
  rangeLabel: string;
  isCompleted: boolean;
  leader: {
    memberId: string;
    memberName: string;
    avatarColor: string;
    points: number;
  } | null;
  tiedNames: string[];
  topPoints: number;
  statusText: string;
}

export interface WeeklyMiniSprintData {
  currentWeek: WeeklySprintSide;
  lastWeek: WeeklySprintSide;
  isSundayView: boolean;
}

export interface RankRivalHint {
  kind: 'leading' | 'tied_first' | 'chasing' | 'starter';
  headline: string;
  actionHint: string | null;
  fullText: string;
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

function isExcludedNegativeName(name: string): boolean {
  return (
    name.includes('exit') ||
    name.includes('declined') ||
    name.includes('not appeared') ||
    name.includes('not interested') ||
    name.includes('another company') ||
    name.includes('no-show') ||
    name.includes('backout')
  );
}

export function isLinkedInPlacement(
  metricName: string,
  metricId = '',
  points = 0
): boolean {
  if (points <= 0) return false;
  const name = metricName.trim().toLowerCase();
  const id = metricId.trim().toLowerCase();
  if (isExcludedNegativeName(name)) return false;
  return id === 'source-linkedin' || name.includes('linkedin');
}

export function isNaukriPlacement(
  metricName: string,
  metricId = '',
  points = 0
): boolean {
  if (points <= 0) return false;
  const name = metricName.trim().toLowerCase();
  const id = metricId.trim().toLowerCase();
  if (isExcludedNegativeName(name)) return false;
  return id === 'source-naukri' || name.includes('naukri');
}

export function isShinePlacement(
  metricName: string,
  metricId = '',
  points = 0
): boolean {
  if (points <= 0) return false;
  const name = metricName.trim().toLowerCase();
  const id = metricId.trim().toLowerCase();
  if (isExcludedNegativeName(name)) return false;
  return id === 'source-shine' || name.includes('shine');
}

function isGoogleReview(metricName: string, metricId = '', points = 0): boolean {
  if (points <= 0) return false;
  const name = metricName.trim().toLowerCase();
  const id = metricId.trim().toLowerCase();
  return id === 'bonus-google-review' || name.includes('google review');
}

export function isInterviewAppeared(
  metricName: string,
  metricId = '',
  points = 0
): boolean {
  if (points <= 0) return false;
  const name = metricName.trim().toLowerCase();
  const id = metricId.trim().toLowerCase();
  if (isExcludedNegativeName(name)) return false;
  return id === 'stage-interview-conducted' || name.includes('interview');
}

function dateKeyToDayNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.floor(Date.UTC(y || 1970, (m || 1) - 1, d || 1) / 86400000);
}

function formatShortDayFromKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y || 1970, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function computePeakSevenDayPlacements(
  placementEvents: Array<{ dateKey: string; qty: number }>
): { peak: number; rangeLabel: string | null } {
  if (placementEvents.length === 0) return { peak: 0, rangeLabel: null };

  const byDay = new Map<number, { qty: number; dateKey: string }>();
  for (const ev of placementEvents) {
    if (ev.qty <= 0) continue;
    const dayNum = dateKeyToDayNumber(ev.dateKey);
    const cur = byDay.get(dayNum);
    if (cur) {
      cur.qty = roundPts(cur.qty + ev.qty);
    } else {
      byDay.set(dayNum, { qty: roundPts(ev.qty), dateKey: ev.dateKey });
    }
  }

  const days = Array.from(byDay.entries()).sort((a, b) => a[0] - b[0]);
  if (days.length === 0) return { peak: 0, rangeLabel: null };

  let bestQty = 0;
  let bestStartKey = '';
  let bestEndKey = '';

  let left = 0;
  let windowSum = 0;

  for (let right = 0; right < days.length; right++) {
    windowSum = roundPts(windowSum + days[right][1].qty);
    while (days[right][0] - days[left][0] >= 7) {
      windowSum = roundPts(windowSum - days[left][1].qty);
      left += 1;
    }
    if (windowSum > bestQty) {
      bestQty = windowSum;
      bestStartKey = days[left][1].dateKey;
      bestEndKey = days[right][1].dateKey;
    }
  }

  if (bestQty <= 0) return { peak: 0, rangeLabel: null };
  const rangeLabel =
    bestStartKey === bestEndKey
      ? formatShortDayFromKey(bestStartKey)
      : `${formatShortDayFromKey(bestStartKey)}–${formatShortDayFromKey(bestEndKey)}`;

  return { peak: roundPts(bestQty), rangeLabel };
}

export function computeHighestSingleDayNet(
  dailyNet: Map<string, number>
): { maxPts: number; bestDateKey: string | null } {
  let maxPts = 0;
  let bestDateKey: string | null = null;
  for (const [dateKey, total] of dailyNet.entries()) {
    const rounded = roundPts(total);
    if (rounded > maxPts) {
      maxPts = rounded;
      bestDateKey = dateKey;
    }
  }
  return { maxPts, bestDateKey };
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

  while (cursor.getDay() === 0) {
    cursor.setDate(cursor.getDate() - 1);
  }

  const todayNet = dailyNet.get(toDateKey(cursor.getTime())) ?? 0;
  if (todayNet <= 0) {
    cursor.setDate(cursor.getDate() - 1);
    while (cursor.getDay() === 0) {
      cursor.setDate(cursor.getDate() - 1);
    }
  }

  let streak = 0;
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

interface MemberBadgeStats {
  placementCount: number;
  interviewCount: number;
  linkedInPoints: number;
  naukriPoints: number;
  shinePoints: number;
  reviewCount: number;
  streakDays: number;
  bestDayNet: number;
  bestDayKey: string | null;
  peak7DayPlacements: number;
  peak7DayRange: string | null;
  positiveEntries: number;
  negativeEntries: number;
}

function collectMemberBadgeStats(
  members: BoardMember[],
  entries: ScoreEntry[],
  monthKey: string,
  referenceMs: number = Date.now()
): Map<string, MemberBadgeStats> {
  const stats = new Map<string, MemberBadgeStats>();
  const dailyNetByMember = new Map<string, Map<string, number>>();
  const placementEventsByMember = new Map<
    string,
    Array<{ dateKey: string; qty: number }>
  >();

  for (const m of members) {
    stats.set(m.id, {
      placementCount: 0,
      interviewCount: 0,
      linkedInPoints: 0,
      naukriPoints: 0,
      shinePoints: 0,
      reviewCount: 0,
      streakDays: 0,
      bestDayNet: 0,
      bestDayKey: null,
      peak7DayPlacements: 0,
      peak7DayRange: null,
      positiveEntries: 0,
      negativeEntries: 0,
    });
    dailyNetByMember.set(m.id, new Map());
    placementEventsByMember.set(m.id, []);
  }

  for (const entry of entries) {
    const ms = entry.createdAt?.toMillis?.() ?? 0;
    if (!ms || toMonthKey(ms) !== monthKey) continue;
    const bucket = stats.get(entry.memberId);
    if (!bucket) continue;

    const qty = entry.multiplier > 0 ? entry.multiplier : 1;
    const dateKey = toDateKey(ms);

    const dailyMap = dailyNetByMember.get(entry.memberId)!;
    dailyMap.set(dateKey, roundPts((dailyMap.get(dateKey) ?? 0) + entry.totalPoints));

    if (entry.totalPoints > 0) {
      bucket.positiveEntries += 1;
    } else if (entry.totalPoints < 0) {
      bucket.negativeEntries += 1;
    }

    if (isPlacementMetric(entry.metricName, entry.metricId, entry.totalPoints)) {
      bucket.placementCount = roundPts(bucket.placementCount + qty);
      placementEventsByMember.get(entry.memberId)!.push({ dateKey, qty });
    }
    if (isInterviewAppeared(entry.metricName, entry.metricId, entry.totalPoints)) {
      bucket.interviewCount = roundPts(bucket.interviewCount + qty);
    }
    if (isLinkedInPlacement(entry.metricName, entry.metricId, entry.totalPoints)) {
      bucket.linkedInPoints = roundPts(bucket.linkedInPoints + entry.totalPoints);
    }
    if (isNaukriPlacement(entry.metricName, entry.metricId, entry.totalPoints)) {
      bucket.naukriPoints = roundPts(bucket.naukriPoints + entry.totalPoints);
    }
    if (isShinePlacement(entry.metricName, entry.metricId, entry.totalPoints)) {
      bucket.shinePoints = roundPts(bucket.shinePoints + entry.totalPoints);
    }
    if (isGoogleReview(entry.metricName, entry.metricId, entry.totalPoints)) {
      bucket.reviewCount = roundPts(bucket.reviewCount + qty);
    }
  }

  for (const m of members) {
    const bucket = stats.get(m.id)!;
    bucket.streakDays = computeMemberStreak(m.id, entries, referenceMs);

    const dailyPeak = computeHighestSingleDayNet(dailyNetByMember.get(m.id)!);
    bucket.bestDayNet = dailyPeak.maxPts;
    bucket.bestDayKey = dailyPeak.bestDateKey;

    const sevenDay = computePeakSevenDayPlacements(placementEventsByMember.get(m.id)!);
    bucket.peak7DayPlacements = sevenDay.peak;
    bucket.peak7DayRange = sevenDay.rangeLabel;
  }

  return stats;
}

function getBadgeMetricValue(badgeId: BadgeId, s: MemberBadgeStats): number {
  switch (badgeId) {
    case 'top_closer':
      return s.placementCount;
    case 'interview_pro':
      return s.interviewCount;
    case 'linkedin_pro':
      return s.linkedInPoints;
    case 'naukri_specialist':
      return s.naukriPoints;
    case 'shine_specialist':
      return s.shinePoints;
    case 'review_star':
      return s.reviewCount;
    case 'consistency_champ':
      return s.streakDays;
    case 'hot_hand':
      return s.bestDayNet;
    case 'speedy_closer':
      return s.peak7DayPlacements;
    case 'zero_dropoffs':
      return s.negativeEntries === 0 ? s.positiveEntries : 0;
  }
}

function formatBadgeValue(badgeId: BadgeId, value: number): string {
  switch (badgeId) {
    case 'top_closer':
      return `${value} ${value === 1 ? 'placement' : 'placements'}`;
    case 'interview_pro':
      return `${value} ${value === 1 ? 'interview' : 'interviews'}`;
    case 'linkedin_pro':
    case 'naukri_specialist':
    case 'shine_specialist':
      return `+${formatAbsPts(value)} pts`;
    case 'review_star':
      return `${value} ${value === 1 ? 'review' : 'reviews'}`;
    case 'consistency_champ':
      return `${value}-day streak`;
    case 'hot_hand':
      return `+${formatAbsPts(value)} pts`;
    case 'speedy_closer':
      return `${value} in 7d`;
    case 'zero_dropoffs':
      return `${value} clean ${value === 1 ? 'log' : 'logs'}`;
  }
}

function buildBadgeReason(badgeId: BadgeId, s: MemberBadgeStats): string {
  switch (badgeId) {
    case 'top_closer':
      return `Most placements this month (${s.placementCount})`;
    case 'interview_pro':
      return `Most interviews appeared (${s.interviewCount})`;
    case 'linkedin_pro':
      return `Top LinkedIn points (+${formatAbsPts(s.linkedInPoints)} pts)`;
    case 'naukri_specialist':
      return `Top Naukri points (+${formatAbsPts(s.naukriPoints)} pts)`;
    case 'shine_specialist':
      return `Top Shine points (+${formatAbsPts(s.shinePoints)} pts)`;
    case 'review_star':
      return `Most Google Reviews (${s.reviewCount})`;
    case 'consistency_champ':
      return `Longest active streak (${s.streakDays} days)`;
    case 'hot_hand':
      return `Best single day (+${formatAbsPts(s.bestDayNet)} pts${
        s.bestDayKey ? ` · ${formatShortDayFromKey(s.bestDayKey)}` : ''
      })`;
    case 'speedy_closer':
      return `Fastest 7-day burst (${s.peak7DayPlacements} placements${
        s.peak7DayRange ? ` · ${s.peak7DayRange}` : ''
      })`;
    case 'zero_dropoffs':
      return `Clean sheet · ${s.positiveEntries} positive logs, 0 negatives`;
  }
}

function getBadgeDetailNote(badgeId: BadgeId, s: MemberBadgeStats): string | undefined {
  if (badgeId === 'hot_hand' && s.bestDayKey) {
    return formatShortDayFromKey(s.bestDayKey);
  }
  if (badgeId === 'speedy_closer' && s.peak7DayRange) {
    return s.peak7DayRange;
  }
  return undefined;
}

export function computeBadgesByMember(
  members: BoardMember[],
  entries: ScoreEntry[],
  monthKey: string,
  referenceMs: number = Date.now()
): Record<string, EarnedBadge[]> {
  const result: Record<string, EarnedBadge[]> = {};
  for (const m of members) {
    result[m.id] = [];
  }

  const stats = collectMemberBadgeStats(members, entries, monthKey, referenceMs);

  for (const catalog of BADGE_CATALOG) {
    if (catalog.isMilestone) {
      for (const m of members) {
        const s = stats.get(m.id);
        if (!s) continue;
        if (s.positiveEntries >= catalog.minValue && s.negativeEntries === 0) {
          result[m.id].push({
            id: catalog.id,
            label: catalog.label,
            reason: buildBadgeReason(catalog.id, s),
          });
        }
      }
      continue;
    }

    let bestVal = 0;
    let leaders: string[] = [];
    for (const m of members) {
      const s = stats.get(m.id);
      if (!s) continue;
      const val = getBadgeMetricValue(catalog.id, s);
      if (val < catalog.minValue) continue;
      if (val > bestVal) {
        bestVal = val;
        leaders = [m.id];
      } else if (val === bestVal) {
        leaders.push(m.id);
      }
    }

    if (leaders.length === 1) {
      const winnerId = leaders[0];
      const winnerStats = stats.get(winnerId)!;
      result[winnerId].push({
        id: catalog.id,
        label: catalog.label,
        reason: buildBadgeReason(catalog.id, winnerStats),
      });
    }
  }

  return result;
}

export function computeBadgeShowcaseData(
  members: BoardMember[],
  entries: ScoreEntry[],
  monthKey: string,
  currentMemberId?: string | null,
  referenceMs: number = Date.now()
): BadgeShowcaseSummary {
  const stats = collectMemberBadgeStats(members, entries, monthKey, referenceMs);

  let claimedCount = 0;
  let tiedCount = 0;
  let openCount = 0;

  const items: BadgeShowcaseItem[] = BADGE_CATALOG.map((catalog) => {
    const myStats = currentMemberId ? stats.get(currentMemberId) : undefined;

    if (catalog.isMilestone) {
      const holders = members
        .map((m) => ({ member: m, s: stats.get(m.id)! }))
        .filter(({ s }) => s.positiveEntries >= catalog.minValue && s.negativeEntries === 0)
        .sort((a, b) => b.s.positiveEntries - a.s.positiveEntries)
        .map(({ member, s }): BadgeContender => ({
          memberId: member.id,
          memberName: member.name,
          avatarColor: member.avatarColor || '#0F2942',
          value: s.positiveEntries,
          formattedValue: formatBadgeValue(catalog.id, s.positiveEntries),
        }));

      const status: BadgeShowcaseItem['status'] = holders.length > 0 ? 'claimed' : 'open';
      if (status === 'claimed') claimedCount += 1;
      else openCount += 1;

      const isHeldByCurrentUser = Boolean(
        currentMemberId && holders.some((h) => h.memberId === currentMemberId)
      );

      let personalHint: string | null = null;
      let currentUserProgressRatio: number | null = null;
      if (myStats) {
        if (isHeldByCurrentUser) {
          personalHint = `You hold this badge · ${myStats.positiveEntries} clean logs`;
          currentUserProgressRatio = 1;
        } else if (myStats.negativeEntries > 0) {
          personalHint = 'Not eligible this month (reset next month)';
          currentUserProgressRatio = 0;
        } else {
          const remaining = Math.max(0, catalog.minValue - myStats.positiveEntries);
          personalHint = `You: ${myStats.positiveEntries} of ${catalog.minValue} positive logs (${remaining} more)`;
          currentUserProgressRatio = Math.min(1, myStats.positiveEntries / catalog.minValue);
        }
      }

      const statusLine =
        holders.length === 0
          ? `Open · ${catalog.minLabel}`
          : holders.length === 1
            ? `Held by ${holders[0].memberName}`
            : `Held by ${holders.length} teammates`;

      return {
        catalog,
        status,
        soleLeader: null,
        tiedLeaders: [],
        milestoneHolders: holders,
        topContenders: holders.slice(0, 3),
        statusLine,
        personalHint,
        isHeldByCurrentUser,
        currentUserProgressRatio,
      };
    }

    // Competitive sole-leader badge
    const rankedPositive = members
      .map((m) => {
        const s = stats.get(m.id)!;
        const val = getBadgeMetricValue(catalog.id, s);
        return { member: m, s, val };
      })
      .filter((item) => item.val > 0)
      .sort((a, b) => b.val - a.val || a.member.name.localeCompare(b.member.name));

    const qualified = rankedPositive.filter((item) => item.val >= catalog.minValue);
    const topVal = qualified.length > 0 ? qualified[0].val : 0;
    const leaders = qualified.filter((item) => item.val === topVal);

    const toContender = (item: {
      member: BoardMember;
      s: MemberBadgeStats;
      val: number;
    }): BadgeContender => ({
      memberId: item.member.id,
      memberName: item.member.name,
      avatarColor: item.member.avatarColor || '#0F2942',
      value: item.val,
      formattedValue: formatBadgeValue(catalog.id, item.val),
      detail: getBadgeDetailNote(catalog.id, item.s),
    });

    const topContenders = rankedPositive.slice(0, 3).map(toContender);

    let status: BadgeShowcaseItem['status'] = 'open';
    let soleLeader: BadgeContender | null = null;
    let tiedLeaders: BadgeContender[] = [];
    let statusLine = `Open · ${catalog.minLabel}`;

    if (leaders.length === 1) {
      status = 'claimed';
      claimedCount += 1;
      soleLeader = toContender(leaders[0]);
      statusLine = `Held by ${soleLeader.memberName} · ${soleLeader.formattedValue}`;
    } else if (leaders.length > 1) {
      status = 'tied';
      tiedCount += 1;
      tiedLeaders = leaders.map(toContender);
      const previewNames = tiedLeaders
        .slice(0, 2)
        .map((t) => t.memberName.split(' ')[0])
        .join(', ');
      const extraCount = tiedLeaders.length - 2;
      const namesLabel = extraCount > 0 ? `${previewNames} +${extraCount}` : previewNames;
      statusLine = `Tied at ${tiedLeaders[0].formattedValue} · ${namesLabel}`;
    } else {
      openCount += 1;
    }

    const isHeldByCurrentUser = Boolean(
      soleLeader && currentMemberId && soleLeader.memberId === currentMemberId
    );

    let personalHint: string | null = null;
    let currentUserProgressRatio: number | null = null;
    if (myStats) {
      const myVal = getBadgeMetricValue(catalog.id, myStats);
      if (isHeldByCurrentUser) {
        personalHint = `You hold this badge · ${formatBadgeValue(catalog.id, myVal)}`;
        currentUserProgressRatio = 1;
      } else if (status === 'tied' && tiedLeaders.some((t) => t.memberId === currentMemberId)) {
        personalHint = `You're tied for the lead · next score takes it`;
        currentUserProgressRatio = 0.92;
      } else if (status === 'open') {
        const target = catalog.minValue >= 1 ? catalog.minValue : 1;
        personalHint =
          myVal > 0
            ? `You: ${formatBadgeValue(catalog.id, myVal)} · need ${catalog.minLabel}`
            : `You: 0 so far · ${catalog.minLabel}`;
        currentUserProgressRatio = Math.min(0.95, myVal / target);
      } else {
        const leaderTarget = topVal;
        personalHint =
          myVal > 0
            ? `You: ${formatBadgeValue(catalog.id, myVal)} · leader at ${formatBadgeValue(
                catalog.id,
                leaderTarget
              )}`
            : `You: 0 so far · leader at ${formatBadgeValue(catalog.id, leaderTarget)}`;
        currentUserProgressRatio =
          leaderTarget > 0 ? Math.min(0.95, myVal / leaderTarget) : 0;
      }
    }

    return {
      catalog,
      status,
      soleLeader,
      tiedLeaders,
      milestoneHolders: [],
      topContenders,
      statusLine,
      personalHint,
      isHeldByCurrentUser,
      currentUserProgressRatio,
    };
  });

  return { items, claimedCount, tiedCount, openCount };
}

function formatSprintRange(monday: Date, saturday: Date): string {
  const monLabel = monday.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const sameMonth = monday.getMonth() === saturday.getMonth();
  const satLabel = sameMonth
    ? String(saturday.getDate())
    : saturday.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `${monLabel}–${satLabel}`;
}

function evaluateSprintWindow(
  members: BoardMember[],
  entries: ScoreEntry[],
  monday: Date,
  saturday: Date,
  label: string,
  isCompleted: boolean
): WeeklySprintSide {
  const startMs = new Date(
    monday.getFullYear(),
    monday.getMonth(),
    monday.getDate(),
    0,
    0,
    0,
    0
  ).getTime();
  const endMs = new Date(
    saturday.getFullYear(),
    saturday.getMonth(),
    saturday.getDate(),
    23,
    59,
    59,
    999
  ).getTime();

  const totals = new Map<string, number>();
  for (const m of members) {
    totals.set(m.id, 0);
  }

  for (const entry of entries) {
    const ms = entry.createdAt?.toMillis?.() ?? 0;
    if (!ms || ms < startMs || ms > endMs) continue;
    // Skip Sundays cleanly so workweek sprint covers Mon–Sat only
    if (new Date(ms).getDay() === 0) continue;
    if (!totals.has(entry.memberId)) continue;
    totals.set(entry.memberId, roundPts((totals.get(entry.memberId) ?? 0) + entry.totalPoints));
  }

  let bestPts = 0;
  let winners: BoardMember[] = [];
  for (const m of members) {
    const pts = totals.get(m.id) ?? 0;
    if (pts <= 0) continue;
    if (pts > bestPts) {
      bestPts = pts;
      winners = [m];
    } else if (pts === bestPts) {
      winners.push(m);
    }
  }

  const rangeLabel = formatSprintRange(monday, saturday);

  if (winners.length === 0) {
    return {
      label,
      rangeLabel,
      isCompleted,
      leader: null,
      tiedNames: [],
      topPoints: 0,
      statusText: isCompleted ? 'No positive scores logged' : 'Open race · log today to lead',
    };
  }

  if (winners.length > 1) {
    const names = winners.map((w) => w.name);
    return {
      label,
      rangeLabel,
      isCompleted,
      leader: null,
      tiedNames: names,
      topPoints: bestPts,
      statusText: `${winners.length}-way tie · +${formatAbsPts(bestPts)} pts each`,
    };
  }

  const w = winners[0];
  return {
    label,
    rangeLabel,
    isCompleted,
    leader: {
      memberId: w.id,
      memberName: w.name,
      avatarColor: w.avatarColor || '#0F2942',
      points: bestPts,
    },
    tiedNames: [],
    topPoints: bestPts,
    statusText: isCompleted
      ? `Won +${formatAbsPts(bestPts)} pts`
      : `Leading +${formatAbsPts(bestPts)} pts`,
  };
}

/**
 * Computes Mon–Sat weekly mini-sprints across ALL loaded entries (cross-month safe).
 * If viewed on Sunday, shows the just-completed Mon–Sat week as active/latest and
 * the prior Mon–Sat week as last week.
 */
export function computeWeeklyMiniSprints(
  members: BoardMember[],
  entries: ScoreEntry[],
  referenceMs: number = Date.now()
): WeeklyMiniSprintData {
  const ref = new Date(referenceMs);
  ref.setHours(12, 0, 0, 0);
  const day = ref.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const isSundayView = day === 0;

  const currentMonday = new Date(ref);
  if (isSundayView) {
    currentMonday.setDate(ref.getDate() - 6);
  } else {
    currentMonday.setDate(ref.getDate() - (day - 1));
  }
  const currentSaturday = new Date(currentMonday);
  currentSaturday.setDate(currentMonday.getDate() + 5);

  const prevMonday = new Date(currentMonday);
  prevMonday.setDate(currentMonday.getDate() - 7);
  const prevSaturday = new Date(prevMonday);
  prevSaturday.setDate(prevMonday.getDate() + 5);

  return {
    currentWeek: evaluateSprintWindow(
      members,
      entries,
      currentMonday,
      currentSaturday,
      isSundayView ? 'Latest Sprint (Mon–Sat)' : 'This Week (Mon–Sat)',
      isSundayView
    ),
    lastWeek: evaluateSprintWindow(
      members,
      entries,
      prevMonday,
      prevSaturday,
      'Last Week Winner',
      true
    ),
    isSundayView,
  };
}

function cleanRuleLabel(name: string): string {
  return name.replace(/\s*Candidate$/i, '').replace(/^Joined from\s+/i, '').trim() || name;
}

function buildActionSuggestion(gap: number, metrics: BoardMetric[]): string | null {
  const positiveRules = metrics
    .map((m) => ({
      name: cleanRuleLabel(m.name),
      points: roundPts(m.defaultPoints * m.multiplier),
    }))
    .filter((r) => r.points > 0)
    .sort((a, b) => a.points - b.points);

  if (positiveRules.length === 0) return null;

  // Pick the smallest positive rule whose value covers the gap cleanly
  const singleCover = positiveRules.find((r) => r.points >= gap);
  if (singleCover) {
    return `1 ${singleCover.name} (+${formatAbsPts(singleCover.points)}) flips it`;
  }

  // Otherwise use the highest-value positive rule with count needed
  const best = positiveRules[positiveRules.length - 1];
  const needed = Math.max(2, Math.ceil(gap / best.points));
  return `${needed}× ${best.name} (+${formatAbsPts(best.points)}) closes it`;
}

export function computeRankRivalHint(params: {
  members: BoardMember[];
  entries: ScoreEntry[];
  metrics: BoardMetric[];
  monthKey: string;
  memberId: string;
}): RankRivalHint | null {
  if (params.members.length === 0) return null;
  const rankings = computeMonthRankings(params.members, params.entries, params.monthKey);
  const current = rankings.find((r) => r.memberId === params.memberId);
  if (!current) return null;

  if (current.entryCount === 0 && current.totalPoints === 0) {
    const firstLeader = rankings.find((r) => r.totalPoints > 0);
    if (!firstLeader) {
      return {
        kind: 'starter',
        headline: 'Open board this month',
        actionHint: 'Log your first score to claim #1',
        fullText: 'Open board this month · Log your first score to claim #1',
      };
    }
    const gap = roundPts(firstLeader.totalPoints);
    const suggestion = buildActionSuggestion(gap, params.metrics);
    const headline = `${formatAbsPts(gap)} pts to tie #1 (${firstLeader.memberName})`;
    return {
      kind: 'chasing',
      headline,
      actionHint: suggestion,
      fullText: suggestion ? `${headline} · ${suggestion}` : headline,
    };
  }

  if (current.rank === 1) {
    const tiedPeers = rankings.filter(
      (r) => r.memberId !== current.memberId && r.totalPoints === current.totalPoints
    );
    if (tiedPeers.length > 0) {
      const suggestion = buildActionSuggestion(1, params.metrics);
      const headline = `Tied for #1 with ${tiedPeers[0].memberName}`;
      return {
        kind: 'tied_first',
        headline,
        actionHint: suggestion ? `${suggestion} for solo #1` : 'Next positive score takes solo #1',
        fullText: suggestion
          ? `${headline} · ${suggestion}`
          : `${headline} · Next positive score breaks it`,
      };
    }

    const runnerUp = rankings.find((r) => r.memberId !== current.memberId);
    if (!runnerUp) {
      return {
        kind: 'leading',
        headline: 'Leading #1 this month',
        actionHint: 'Keep your streak going',
        fullText: 'Leading #1 this month · Keep your streak going',
      };
    }
    const lead = roundPts(current.totalPoints - runnerUp.totalPoints);
    return {
      kind: 'leading',
      headline: `Leading #1 by ${formatAbsPts(lead)} pts`,
      actionHint: 'Keep your edge',
      fullText: `Leading #1 by ${formatAbsPts(lead)} pts · Keep your edge`,
    };
  }

  // Find the nearest rank strictly ahead in points
  const ahead = [...rankings]
    .filter((r) => r.totalPoints > current.totalPoints)
    .sort((a, b) => a.totalPoints - b.totalPoints)[0];

  if (!ahead) {
    return {
      kind: 'starter',
      headline: 'Log your next score to climb the board',
      actionHint: null,
      fullText: 'Log your next score to climb the board',
    };
  }

  const gap = roundPts(ahead.totalPoints - current.totalPoints);
  const suggestion = buildActionSuggestion(gap, params.metrics);
  const headline = `${formatAbsPts(gap)} pts behind #${ahead.rank} (${ahead.memberName})`;

  return {
    kind: 'chasing',
    headline,
    actionHint: suggestion,
    fullText: suggestion ? `${headline} · ${suggestion}` : headline,
  };
}
