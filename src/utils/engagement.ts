import { BoardMember, BoardMetric, ScoreEntry } from '../types';
import { toDateKey, toMonthKey } from './dateUtils';

export type BadgeId =
  | 'top_closer'
  | 'interview_pro'
  | 'offer_leader'
  | 'linkedin_pro'
  | 'naukri_specialist'
  | 'shine_specialist'
  | 'ref_champion'
  | 'review_star'
  | 'consistency_champ'
  | 'hot_hand'
  | 'speedy_closer'
  | 'zero_dropoffs'
  | 'all_rounder';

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
    id: 'offer_leader',
    label: 'Offer Leader',
    category: 'placements',
    categoryLabel: 'Placements & Sources',
    howToEarn:
      'Lead the board in total positive Offer Released logs this month. Declines and backouts are excluded.',
    shortRule: 'Most offers released',
    minLabel: '1+ offer',
    unitSuffix: 'offers',
    isMilestone: false,
    minValue: 1,
    accentHex: '#BE185D',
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
    id: 'ref_champion',
    label: 'Ref Champion',
    category: 'placements',
    categoryLabel: 'Placements & Sources',
    howToEarn:
      'Lead the board in total positive referral joinings (Joined from Ref) this month. Exit deductions are excluded.',
    shortRule: 'Most Joined from Ref',
    minLabel: '1+ Ref join',
    unitSuffix: 'joins',
    isMilestone: false,
    minValue: 1,
    accentHex: '#7C3AED',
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
      'Hold the longest active streak of consecutive positive days. Sundays and 2nd & 4th Saturdays are skipped automatically.',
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
  {
    id: 'all_rounder',
    label: 'All-Rounder',
    category: 'milestones',
    categoryLabel: 'Milestones',
    howToEarn:
      'Log every core stage in the same month: Interview Appeared, Offer Released, Placement, and Google Review.',
    shortRule: 'All 4 stages in one month',
    minLabel: '4 of 4 stages',
    unitSuffix: 'stages',
    isMilestone: true,
    minValue: 4,
    accentHex: '#0E7490',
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
  confettiOnly?: boolean;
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
  stageChecklist?: Array<{ label: string; done: boolean }>;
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

export function isRefPlacement(
  metricName: string,
  metricId = '',
  points = 0
): boolean {
  if (points <= 0) return false;
  const name = metricName.trim().toLowerCase();
  const id = metricId.trim().toLowerCase();
  if (isExcludedNegativeName(name)) return false;
  return (
    id === 'source-ref' ||
    id === 'source-referral' ||
    /\bref\b/.test(name) ||
    name.includes('referral')
  );
}

export function isGoogleReview(metricName: string, metricId = '', points = 0): boolean {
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

export function isCvShortlisted(
  metricName: string,
  metricId = '',
  points = 0
): boolean {
  if (points <= 0) return false;
  const name = metricName.trim().toLowerCase();
  const id = metricId.trim().toLowerCase();
  if (isExcludedNegativeName(name)) return false;
  return id === 'stage-cv-shortlisted' || name.includes('shortlist') || /\bcv\b/.test(name);
}

export function isOfferReleased(
  metricName: string,
  metricId = '',
  points = 0
): boolean {
  if (points <= 0) return false;
  const name = metricName.trim().toLowerCase();
  const id = metricId.trim().toLowerCase();
  if (isExcludedNegativeName(name)) return false;
  return id === 'stage-offer-released' || name.includes('offer');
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
 * Returns true for weekly/monthly holidays excluded from consistency streaks:
 * every Sunday and the 2nd & 4th Saturday of each month.
 */
export function isStreakHoliday(date: Date): boolean {
  const day = date.getDay();
  if (day === 0) return true; // Sunday
  if (day === 6) {
    const nthSaturday = Math.ceil(date.getDate() / 7);
    return nthSaturday === 2 || nthSaturday === 4;
  }
  return false;
}

/**
 * Counts consecutive working days where the member has net positive points (> 0).
 * Sundays and the 2nd & 4th Saturdays of each month are skipped automatically.
 * If today (when a working day) has no positive log yet, starts checking from
 * the previous working day so active streaks stay alive until end of day.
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

  while (isStreakHoliday(cursor)) {
    cursor.setDate(cursor.getDate() - 1);
  }

  const todayNet = dailyNet.get(toDateKey(cursor.getTime())) ?? 0;
  if (todayNet <= 0) {
    cursor.setDate(cursor.getDate() - 1);
    while (isStreakHoliday(cursor)) {
      cursor.setDate(cursor.getDate() - 1);
    }
  }

  let streak = 0;
  for (let i = 0; i < 366; i++) {
    while (isStreakHoliday(cursor)) {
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
  offerCount: number;
  linkedInPoints: number;
  naukriPoints: number;
  shinePoints: number;
  refJoinCount: number;
  reviewCount: number;
  allRounderStages: number;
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
      offerCount: 0,
      linkedInPoints: 0,
      naukriPoints: 0,
      shinePoints: 0,
      refJoinCount: 0,
      reviewCount: 0,
      allRounderStages: 0,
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
    if (isOfferReleased(entry.metricName, entry.metricId, entry.totalPoints)) {
      bucket.offerCount = roundPts(bucket.offerCount + qty);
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
    if (isRefPlacement(entry.metricName, entry.metricId, entry.totalPoints)) {
      bucket.refJoinCount = roundPts(bucket.refJoinCount + qty);
    }
    if (isGoogleReview(entry.metricName, entry.metricId, entry.totalPoints)) {
      bucket.reviewCount = roundPts(bucket.reviewCount + qty);
    }
  }

  for (const m of members) {
    const bucket = stats.get(m.id)!;
    bucket.allRounderStages =
      (bucket.interviewCount >= 1 ? 1 : 0) +
      (bucket.offerCount >= 1 ? 1 : 0) +
      (bucket.placementCount >= 1 ? 1 : 0) +
      (bucket.reviewCount >= 1 ? 1 : 0);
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
    case 'offer_leader':
      return s.offerCount;
    case 'linkedin_pro':
      return s.linkedInPoints;
    case 'naukri_specialist':
      return s.naukriPoints;
    case 'shine_specialist':
      return s.shinePoints;
    case 'ref_champion':
      return s.refJoinCount;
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
    case 'all_rounder':
      return s.allRounderStages;
  }
}

function formatBadgeValue(badgeId: BadgeId, value: number): string {
  switch (badgeId) {
    case 'top_closer':
      return `${value} ${value === 1 ? 'placement' : 'placements'}`;
    case 'interview_pro':
      return `${value} ${value === 1 ? 'interview' : 'interviews'}`;
    case 'offer_leader':
      return `${value} ${value === 1 ? 'offer' : 'offers'}`;
    case 'linkedin_pro':
    case 'naukri_specialist':
    case 'shine_specialist':
      return `+${formatAbsPts(value)} pts`;
    case 'ref_champion':
      return `${value} ${value === 1 ? 'Ref join' : 'Ref joins'}`;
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
    case 'all_rounder':
      return `${value}/4 stages`;
  }
}

function buildBadgeReason(badgeId: BadgeId, s: MemberBadgeStats): string {
  switch (badgeId) {
    case 'top_closer':
      return `Most placements this month (${s.placementCount})`;
    case 'interview_pro':
      return `Most interviews appeared (${s.interviewCount})`;
    case 'offer_leader':
      return `Most offers released (${s.offerCount})`;
    case 'linkedin_pro':
      return `Top LinkedIn points (+${formatAbsPts(s.linkedInPoints)} pts)`;
    case 'naukri_specialist':
      return `Top Naukri points (+${formatAbsPts(s.naukriPoints)} pts)`;
    case 'shine_specialist':
      return `Top Shine points (+${formatAbsPts(s.shinePoints)} pts)`;
    case 'ref_champion':
      return `Most Joined from Ref (${s.refJoinCount})`;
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
    case 'all_rounder':
      return `Full cycle · hit all 4 stages this month`;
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
        const earnedMilestone =
          catalog.id === 'all_rounder'
            ? s.allRounderStages >= catalog.minValue
            : s.positiveEntries >= catalog.minValue && s.negativeEntries === 0;
        if (earnedMilestone) {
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
      if (catalog.id === 'all_rounder') {
        const holders = members
          .map((m) => ({ member: m, s: stats.get(m.id)! }))
          .filter(({ s }) => s.allRounderStages >= catalog.minValue)
          .sort((a, b) => b.s.positiveEntries - a.s.positiveEntries)
          .map(({ member, s }): BadgeContender => ({
            memberId: member.id,
            memberName: member.name,
            avatarColor: member.avatarColor || '#0F2942',
            value: s.allRounderStages,
            formattedValue: formatBadgeValue(catalog.id, s.allRounderStages),
          }));

        const contenders = members
          .map((m) => ({ member: m, s: stats.get(m.id)! }))
          .filter(({ s }) => s.allRounderStages > 0)
          .sort(
            (a, b) =>
              b.s.allRounderStages - a.s.allRounderStages ||
              b.s.positiveEntries - a.s.positiveEntries
          )
          .slice(0, 3)
          .map(({ member, s }): BadgeContender => ({
            memberId: member.id,
            memberName: member.name,
            avatarColor: member.avatarColor || '#0F2942',
            value: s.allRounderStages,
            formattedValue: formatBadgeValue(catalog.id, s.allRounderStages),
          }));

        const status: BadgeShowcaseItem['status'] = holders.length > 0 ? 'claimed' : 'open';
        if (status === 'claimed') claimedCount += 1;
        else openCount += 1;

        const isHeldByCurrentUser = Boolean(
          currentMemberId && holders.some((h) => h.memberId === currentMemberId)
        );

        let stageChecklist: Array<{ label: string; done: boolean }> | undefined;
        let personalHint: string | null = null;
        let currentUserProgressRatio: number | null = null;

        if (myStats) {
          stageChecklist = [
            { label: 'Interview', done: myStats.interviewCount >= 1 },
            { label: 'Offer', done: myStats.offerCount >= 1 },
            { label: 'Placement', done: myStats.placementCount >= 1 },
            { label: 'Google Review', done: myStats.reviewCount >= 1 },
          ];
          const missing = stageChecklist.filter((st) => !st.done).map((st) => st.label);
          if (isHeldByCurrentUser) {
            personalHint = 'You hold this badge · all 4 stages hit';
            currentUserProgressRatio = 1;
          } else {
            personalHint = `You: ${myStats.allRounderStages}/4 stages · Need: ${missing.join(', ')}`;
            currentUserProgressRatio = myStats.allRounderStages / 4;
          }
        }

        const statusLine =
          holders.length === 0
            ? 'Open · Hit all 4 stages'
            : holders.length === 1
              ? `Held by ${holders[0].memberName}`
              : `Held by ${holders.length} teammates`;

        return {
          catalog,
          status,
          soleLeader: null,
          tiedLeaders: [],
          milestoneHolders: holders,
          topContenders: holders.length > 0 ? holders.slice(0, 3) : contenders,
          statusLine,
          personalHint,
          isHeldByCurrentUser,
          currentUserProgressRatio,
          stageChecklist,
        };
      }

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
      id: m.id,
      rawName: m.name,
      name: cleanRuleLabel(m.name),
      points: roundPts(m.defaultPoints * m.multiplier),
    }))
    .filter((r) => r.points > 0);

  if (positiveRules.length === 0) return null;

  const interview = positiveRules.find((r) => isInterviewAppeared(r.rawName, r.id, r.points));
  const offer = positiveRules.find((r) => isOfferReleased(r.rawName, r.id, r.points));
  const review = positiveRules.find((r) => isGoogleReview(r.rawName, r.id, r.points));
  const naukri = positiveRules.find((r) => isNaukriPlacement(r.rawName, r.id, r.points));
  const shine = positiveRules.find((r) => isShinePlacement(r.rawName, r.id, r.points));
  const linkedin = positiveRules.find((r) => isLinkedInPlacement(r.rawName, r.id, r.points));

  const hasStandardPipeline = Boolean(
    interview || offer || naukri || shine || linkedin
  );

  // Fallback for fully custom non-recruitment boards
  if (!hasStandardPipeline) {
    const sorted = [...positiveRules].sort((a, b) => a.points - b.points);
    const single = sorted.find((r) => r.points >= gap);
    if (single) return `1 ${single.name} (+${formatAbsPts(single.points)}) flips it`;
    const best = sorted[sorted.length - 1];
    const needed = Math.max(2, Math.ceil(gap / best.points));
    return `${needed}× ${best.name} (+${formatAbsPts(best.points)}) closes it`;
  }

  // 1) Standalone early-pipeline steps (no join needed yet)
  const standaloneSteps: Array<{ label: string; points: number }> = [];
  if (interview) standaloneSteps.push({ label: '1 Interview', points: interview.points });
  if (offer) standaloneSteps.push({ label: '1 Offer', points: offer.points });
  if (interview && review) {
    standaloneSteps.push({
      label: '1 Interview + 1 Review',
      points: roundPts(interview.points + review.points),
    });
  }
  if (interview && offer) {
    standaloneSteps.push({
      label: '1 Interview + 1 Offer',
      points: roundPts(interview.points + offer.points),
    });
  }
  if (interview && offer && review) {
    standaloneSteps.push({
      label: '1 Interview + 1 Offer + 1 Review',
      points: roundPts(interview.points + offer.points + review.points),
    });
  }

  const standaloneHit = standaloneSteps
    .sort((a, b) => a.points - b.points)
    .find((c) => c.points >= gap);
  if (standaloneHit) {
    return `${standaloneHit.label} (+${formatAbsPts(standaloneHit.points)}) flips it`;
  }

  // 2) Single realistic placement cycle (ALWAYS includes Interview + Offer first!)
  const joinSources = [
    { rule: naukri, short: 'Naukri' },
    { rule: shine, short: 'Shine' },
    { rule: linkedin, short: 'LinkedIn' },
  ].filter((s): s is { rule: NonNullable<typeof s.rule>; short: string } => Boolean(s.rule));

  const singleCycles: Array<{ label: string; points: number }> = [];
  for (const src of joinSources) {
    const corePts = roundPts(
      (interview?.points ?? 0) + (offer?.points ?? 0) + src.rule.points
    );
    const coreLabelParts = [
      interview ? '1 Interview' : null,
      offer ? '1 Offer' : null,
      `1 ${src.short}`,
    ].filter(Boolean);
    singleCycles.push({ label: coreLabelParts.join(' + '), points: corePts });

    if (review) {
      // Google Review is allowed right after an Interview
      singleCycles.push({
        label: [
          interview ? '1 Int' : null,
          offer ? '1 Offer' : null,
          `1 ${src.short}`,
          '1 Review',
        ]
          .filter(Boolean)
          .join(' + '),
        points: roundPts(corePts + review.points),
      });
    }
  }

  const singleCycleHit = singleCycles
    .sort((a, b) => a.points - b.points)
    .find((c) => c.points >= gap);
  if (singleCycleHit) {
    return `${singleCycleHit.label} (+${formatAbsPts(singleCycleHit.points)}) flips it`;
  }

  // 3) Larger gaps (> 1 full hire): express as full realistic hire cycles, NEVER bare "2× LinkedIn"
  const bestJoin = [...joinSources].sort((a, b) => b.rule.points - a.rule.points)[0];
  if (bestJoin) {
    const fullCyclePts = roundPts(
      (interview?.points ?? 0) +
        (offer?.points ?? 0) +
        bestJoin.rule.points
    );
    const fullCycleCount = Math.max(2, Math.ceil(gap / fullCyclePts));
    // Check if (n-1) LinkedIn cycles + 1 smaller cycle covers it cleanly
    if (fullCycleCount >= 2) {
      const rem = roundPts(gap - (fullCycleCount - 1) * fullCyclePts);
      const smallerMatch = [...standaloneSteps, ...singleCycles]
        .filter((c) => c.points >= rem && c.points < fullCyclePts)
        .sort((a, b) => a.points - b.points)[0];
      if (smallerMatch && joinSources.some((j) => smallerMatch.label.includes(j.short))) {
        const smallSrc = joinSources.find((j) => smallerMatch.label.includes(j.short))!.short;
        return `${fullCycleCount - 1} full ${bestJoin.short} + 1 ${smallSrc} cycle closes it`;
      }
    }
    return `${fullCycleCount} full ${bestJoin.short} cycles (w/ Int & Offer, +${formatAbsPts(
      fullCyclePts
    )} ea) closes it`;
  }

  const fallbackSorted = [...positiveRules].sort((a, b) => b.points - a.points);
  const topRule = fallbackSorted[0];
  const needed = Math.max(2, Math.ceil(gap / topRule.points));
  return `${needed}× ${topRule.name} (+${formatAbsPts(topRule.points)}) closes it`;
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
    const nearestAhead = [...rankings]
      .filter((r) => r.memberId !== current.memberId && r.totalPoints > 0)
      .sort((a, b) => a.totalPoints - b.totalPoints)[0];
    if (!nearestAhead) {
      return {
        kind: 'starter',
        headline: 'Open board this month',
        actionHint: 'Log your first score to claim #1',
        fullText: 'Open board this month · Log your first score to claim #1',
      };
    }
    const gap = roundPts(nearestAhead.totalPoints);
    const suggestion = buildActionSuggestion(gap, params.metrics);
    const headline = `${formatAbsPts(gap)} pts behind #${nearestAhead.rank} (${nearestAhead.memberName})`;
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

export interface RisingStarData {
  member: {
    memberId: string;
    memberName: string;
    avatarColor: string;
  } | null;
  thisWeekPts: number;
  lastWeekPts: number;
  deltaPts: number;
  percentGain: number | null;
  tiedNames: string[];
  badgeText: string;
  subText: string;
}

export interface WeeklyMatchupPair {
  isPersonal: boolean;
  isBye: boolean;
  left: {
    memberId: string;
    memberName: string;
    avatarColor: string;
    thisWeekPts: number;
    lastWeekPts: number;
  };
  right: {
    memberId: string;
    memberName: string;
    avatarColor: string;
    thisWeekPts: number;
    lastWeekPts: number;
  } | null;
  diffPts: number;
  headline: string;
  subText: string;
  leftSharePct: number;
}

function getWorkweekBounds(referenceMs: number = Date.now()) {
  const ref = new Date(referenceMs);
  ref.setHours(12, 0, 0, 0);
  const day = ref.getDay();
  const isSundayView = day === 0;

  const curMon = new Date(ref);
  curMon.setDate(ref.getDate() - (isSundayView ? 6 : day - 1));
  const curSat = new Date(curMon);
  curSat.setDate(curMon.getDate() + 5);

  const prevMon = new Date(curMon);
  prevMon.setDate(curMon.getDate() - 7);
  const prevSat = new Date(prevMon);
  prevSat.setDate(prevMon.getDate() + 5);

  const toStart = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
  const toEnd = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();

  return {
    curStart: toStart(curMon),
    curEnd: toEnd(curSat),
    prevStart: toStart(prevMon),
    prevEnd: toEnd(prevSat),
    isSundayView,
  };
}

function computeWeeklyTotalsMap(
  members: BoardMember[],
  entries: ScoreEntry[],
  startMs: number,
  endMs: number
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const m of members) totals.set(m.id, 0);
  for (const entry of entries) {
    const ms = entry.createdAt?.toMillis?.() ?? 0;
    if (!ms || ms < startMs || ms > endMs) continue;
    if (new Date(ms).getDay() === 0) continue;
    if (!totals.has(entry.memberId)) continue;
    totals.set(entry.memberId, roundPts((totals.get(entry.memberId) ?? 0) + entry.totalPoints));
  }
  return totals;
}

/**
 * Compares Mon–Sat points this week vs last week across all loaded entries
 * and spotlights the biggest positive point jumper.
 */
export function computeRisingStar(
  members: BoardMember[],
  entries: ScoreEntry[],
  referenceMs: number = Date.now()
): RisingStarData {
  if (members.length === 0) {
    return {
      member: null,
      thisWeekPts: 0,
      lastWeekPts: 0,
      deltaPts: 0,
      percentGain: null,
      tiedNames: [],
      badgeText: 'Open',
      subText: 'Log scores to track jumps',
    };
  }

  const { curStart, curEnd, prevStart, prevEnd } = getWorkweekBounds(referenceMs);
  const thisMap = computeWeeklyTotalsMap(members, entries, curStart, curEnd);
  const lastMap = computeWeeklyTotalsMap(members, entries, prevStart, prevEnd);

  const allPositiveGainers = members
    .map((m) => {
      const thisWeekPts = thisMap.get(m.id) ?? 0;
      const lastWeekPts = lastMap.get(m.id) ?? 0;
      const deltaPts = roundPts(thisWeekPts - lastWeekPts);
      const percentGain =
        lastWeekPts > 0 ? Math.round((deltaPts / lastWeekPts) * 100) : null;
      return { member: m, thisWeekPts, lastWeekPts, deltaPts, percentGain };
    })
    .filter((c) => c.thisWeekPts > 0 && c.deltaPts > 0)
    .sort((a, b) => b.deltaPts - a.deltaPts || b.thisWeekPts - a.thisWeekPts);

  // Identify sole current-week leader so Monday morning doesn't repeat the same card twice
  const sortedThisWeek = [...members]
    .map((m) => ({ id: m.id, pts: thisMap.get(m.id) ?? 0 }))
    .filter((r) => r.pts > 0)
    .sort((a, b) => b.pts - a.pts);
  const soleWeekLeaderId =
    sortedThisWeek.length === 1 ||
    (sortedThisWeek.length > 1 && sortedThisWeek[0].pts > sortedThisWeek[1].pts)
      ? sortedThisWeek[0].id
      : null;

  // Prefer true week-over-week improvers (scored last week AND beat it this week)
  const returningImprovers = allPositiveGainers.filter((c) => c.lastWeekPts > 0);
  // Otherwise spotlight the biggest newcomer who isn't duplicating the sole weekly leader card
  const distinctNewcomers = allPositiveGainers.filter((c) => c.member.id !== soleWeekLeaderId);

  const candidates =
    returningImprovers.length > 0
      ? returningImprovers
      : distinctNewcomers.length > 0
        ? distinctNewcomers
        : [];

  if (candidates.length === 0) {
    return {
      member: null,
      thisWeekPts: 0,
      lastWeekPts: 0,
      deltaPts: 0,
      percentGain: null,
      tiedNames: [],
      badgeText: 'Open',
      subText:
        allPositiveGainers.length > 0
          ? 'Score to challenge week jump'
          : 'Beat last week to lead',
    };
  }

  const bestDelta = candidates[0].deltaPts;
  const tied = candidates.filter((c) => c.deltaPts === bestDelta);
  if (tied.length > 1) {
    return {
      member: null,
      thisWeekPts: candidates[0].thisWeekPts,
      lastWeekPts: candidates[0].lastWeekPts,
      deltaPts: bestDelta,
      percentGain: null,
      tiedNames: tied.map((t) => t.member.name),
      badgeText: `+${formatAbsPts(bestDelta)} jump`,
      subText: `${tied.length}-way tie vs last week`,
    };
  }

  const top = candidates[0];
  return {
    member: {
      memberId: top.member.id,
      memberName: top.member.name,
      avatarColor: top.member.avatarColor || '#0F2942',
    },
    thisWeekPts: top.thisWeekPts,
    lastWeekPts: top.lastWeekPts,
    deltaPts: top.deltaPts,
    percentGain: top.percentGain,
    tiedNames: [],
    badgeText:
      top.percentGain !== null
        ? `+${formatAbsPts(top.deltaPts)} pts (+${top.percentGain}%)`
        : `+${formatAbsPts(top.deltaPts)} pts`,
    subText:
      top.lastWeekPts > 0
        ? `${formatAbsPts(top.lastWeekPts)} → ${formatAbsPts(top.thisWeekPts)} vs last wk`
        : 'New surge this week',
  };
}

/**
 * Deterministically pairs teammates with similar last-week scores for a tight Mon–Sat duel.
 * Shows the signed-in teammate's personal matchup, or the closest live duel for Admin/public.
 */
export function computeWeeklyMatchup(
  members: BoardMember[],
  entries: ScoreEntry[],
  currentMemberId?: string | null,
  referenceMs: number = Date.now()
): WeeklyMatchupPair | null {
  if (members.length < 1) return null;

  const { curStart, curEnd, prevStart, prevEnd } = getWorkweekBounds(referenceMs);
  const thisMap = computeWeeklyTotalsMap(members, entries, curStart, curEnd);
  const lastMap = computeWeeklyTotalsMap(members, entries, prevStart, prevEnd);

  const sortedByLastWeek = [...members]
    .map((m) => ({
      memberId: m.id,
      memberName: m.name,
      avatarColor: m.avatarColor || '#0F2942',
      thisWeekPts: thisMap.get(m.id) ?? 0,
      lastWeekPts: lastMap.get(m.id) ?? 0,
    }))
    .sort(
      (a, b) =>
        b.lastWeekPts - a.lastWeekPts ||
        b.thisWeekPts - a.thisWeekPts ||
        a.memberName.localeCompare(b.memberName)
    );

  if (sortedByLastWeek.length === 1) {
    const solo = sortedByLastWeek[0];
    const diff = roundPts(solo.thisWeekPts - solo.lastWeekPts);
    return {
      isPersonal: Boolean(currentMemberId && solo.memberId === currentMemberId),
      isBye: true,
      left: solo,
      right: null,
      diffPts: diff,
      headline: `Solo pace vs last wk`,
      subText:
        solo.lastWeekPts > 0
          ? diff >= 0
            ? `+${formatAbsPts(diff)} above last week`
            : `${formatAbsPts(diff)} to match last wk`
          : 'Log scores to set pace',
      leftSharePct: 100,
    };
  }

  const pairs: Array<{
    left: (typeof sortedByLastWeek)[number];
    right: (typeof sortedByLastWeek)[number] | null;
  }> = [];

  for (let i = 0; i < sortedByLastWeek.length; i += 2) {
    if (i + 1 < sortedByLastWeek.length) {
      pairs.push({
        left: sortedByLastWeek[i],
        right: sortedByLastWeek[i + 1],
      });
    } else if (i > 0) {
      // Odd roster count: pair the leftover teammate with their closest score neighbor
      // so everyone gets a real 1v1 duel instead of a lonely "Solo target".
      pairs.push({
        left: sortedByLastWeek[i],
        right: sortedByLastWeek[i - 1],
      });
    } else {
      pairs.push({
        left: sortedByLastWeek[i],
        right: null,
      });
    }
  }

  const buildPairInfo = (
    pair: (typeof pairs)[number],
    isPersonal: boolean
  ): WeeklyMatchupPair => {
    if (!pair.right) {
      const solo = pair.left;
      const diff = roundPts(solo.thisWeekPts - solo.lastWeekPts);
      return {
        isPersonal,
        isBye: true,
        left: solo,
        right: null,
        diffPts: diff,
        headline: `${solo.memberName.split(' ')[0]} · Solo target`,
        subText:
          solo.lastWeekPts > 0
            ? diff >= 0
              ? `+${formatAbsPts(diff)} ahead of last wk`
              : `${formatAbsPts(diff)} to beat last wk`
            : `This wk: ${formatAbsPts(solo.thisWeekPts)} pts`,
        leftSharePct: 100,
      };
    }

    let left = pair.left;
    let right = pair.right;
    if (isPersonal && currentMemberId && right.memberId === currentMemberId) {
      left = pair.right;
      right = pair.left;
    }

    const diffPts = roundPts(left.thisWeekPts - right.thisWeekPts);
    const leftPos = Math.max(0, left.thisWeekPts);
    const rightPos = Math.max(0, right.thisWeekPts);
    const totalPos = leftPos + rightPos;
    const leftSharePct =
      totalPos > 0 ? Math.min(92, Math.max(8, Math.round((leftPos / totalPos) * 100))) : 50;

    const lFirst = isPersonal ? 'You' : left.memberName.split(' ')[0];
    const rFirst = right.memberName.split(' ')[0];

    const headline = `${lFirst} vs ${rFirst}`;
    const subText =
      left.thisWeekPts === 0 && right.thisWeekPts === 0
        ? 'Even · 0–0 so far'
        : diffPts === 0
          ? `Tied ${formatAbsPts(left.thisWeekPts)}–${formatAbsPts(right.thisWeekPts)}`
          : diffPts > 0
            ? isPersonal
              ? `+${formatAbsPts(diffPts)} ahead`
              : `${lFirst} leads by ${formatAbsPts(diffPts)}`
            : isPersonal
              ? `${formatAbsPts(diffPts)} behind`
              : `${rFirst} leads by ${formatAbsPts(diffPts)}`;

    return {
      isPersonal,
      isBye: false,
      left,
      right,
      diffPts,
      headline,
      subText,
      leftSharePct,
    };
  };

  if (currentMemberId) {
    const personalPair = pairs.find(
      (p) => p.left.memberId === currentMemberId || p.right?.memberId === currentMemberId
    );
    if (personalPair) {
      return buildPairInfo(personalPair, true);
    }
  }

  // Admin / signed-out: spotlight the closest active duel (or first pair if all 0)
  const twoPlayerPairs = pairs.filter((p) => p.right !== null);
  const activePairs = twoPlayerPairs.filter(
    (p) => p.left.thisWeekPts > 0 || (p.right?.thisWeekPts ?? 0) > 0
  );
  const pool = activePairs.length > 0 ? activePairs : twoPlayerPairs;
  pool.sort(
    (a, b) =>
      Math.abs(a.left.thisWeekPts - (a.right?.thisWeekPts ?? 0)) -
      Math.abs(b.left.thisWeekPts - (b.right?.thisWeekPts ?? 0))
  );

  return buildPairInfo(pool[0], false);
}

/**
 * Formats a clean WhatsApp/Slack standup recap of the current leaderboard state.
 * Uses strictly positive public standings (never private notes or negative entries).
 */
export function buildStandupSummaryText(params: {
  boardName: string;
  monthLabel: string;
  topThree: Array<{ rank: number; name: string; points: number; todayPoints: number }>;
  weeklySprint: WeeklyMiniSprintData;
  risingStar: RisingStarData;
  badgesByMember: Record<string, EarnedBadge[]>;
  members: BoardMember[];
  activeContributorsCount: number;
  shareUrl?: string;
}): string {
  const lines: string[] = [];
  lines.push(`*${params.boardName} — ${params.monthLabel}*`);
  lines.push(`Live Standup Recap`);
  lines.push('');

  if (params.topThree.length > 0 && params.topThree[0].points > 0) {
    lines.push('*Top 3 Podium*');
    const medals = ['🥇', '🥈', '🥉'];
    params.topThree.forEach((row, idx) => {
      const prefix = medals[idx] || `#${row.rank}`;
      const todayBit = row.todayPoints > 0 ? ` (Today +${formatAbsPts(row.todayPoints)})` : '';
      lines.push(`${prefix} ${row.name} — ${formatAbsPts(row.points)} pts${todayBit}`);
    });
    lines.push('');
  } else {
    lines.push('*Top 3 Podium*: Open race — log first scores to claim #1');
    lines.push('');
  }

  const cur = params.weeklySprint.currentWeek;
  lines.push(`*${cur.label} (${cur.rangeLabel})*`);
  if (cur.leader) {
    lines.push(`👑 ${cur.leader.memberName} — +${formatAbsPts(cur.leader.points)} pts`);
  } else if (cur.tiedNames.length > 0) {
    lines.push(`Tied: ${cur.tiedNames.join(', ')} (+${formatAbsPts(cur.topPoints)} pts each)`);
  } else {
    lines.push('Open race — log today to lead');
  }

  const prev = params.weeklySprint.lastWeek;
  if (prev.leader) {
    lines.push(`Last Week Winner: ${prev.leader.memberName} (+${formatAbsPts(prev.leader.points)} pts)`);
  }

  if (params.risingStar.member) {
    lines.push(
      `🚀 *Rising Star:* ${params.risingStar.member.memberName} (${params.risingStar.badgeText})`
    );
  }

  // Highlight sole-leader badge holders cleanly
  const holderLines: string[] = [];
  for (const catalog of BADGE_CATALOG) {
    if (catalog.isMilestone) continue;
    const holders = params.members.filter((m) =>
      (params.badgesByMember[m.id] ?? []).some((b) => b.id === catalog.id)
    );
    if (holders.length === 1) {
      holderLines.push(`${catalog.label}: ${holders[0].name}`);
    }
  }

  if (holderLines.length > 0) {
    lines.push('');
    lines.push('*Current Badge Holders*');
    holderLines.forEach((h) => lines.push(`• ${h}`));
  }

  lines.push('');
  lines.push(
    `Active: ${params.activeContributorsCount} of ${params.members.length} teammates`
  );
  if (params.shareUrl) {
    lines.push(`View live board: ${params.shareUrl}`);
  }

  return lines.join('\n');
}

export interface NextBadgeHint {
  badgeId: BadgeId;
  label: string;
  actionText: string;
  progressRatio: number;
  isTiedForLead: boolean;
}

/**
 * Returns the closest unclaimed badges the given member can earn next this month,
 * ordered by closeness (tied-for-lead first, then highest progress toward claiming/winning).
 */
export function computeNextBadgeHints(
  members: BoardMember[],
  entries: ScoreEntry[],
  monthKey: string,
  memberId: string,
  limit = 3,
  referenceMs: number = Date.now()
): NextBadgeHint[] {
  const showcase = computeBadgeShowcaseData(
    members,
    entries,
    monthKey,
    memberId,
    referenceMs
  );

  const stats = collectMemberBadgeStats(members, entries, monthKey, referenceMs);
  const myStats = stats.get(memberId);
  if (!myStats) return [];

  const scored: Array<NextBadgeHint & { score: number }> = [];

  for (const item of showcase.items) {
    if (item.isHeldByCurrentUser) continue;
    const { catalog, status, soleLeader, tiedLeaders } = item;

    if (catalog.id === 'zero_dropoffs') {
      if (myStats.negativeEntries > 0) continue; // Cannot earn this month once a negative exists
      const left = Math.max(1, catalog.minValue - myStats.positiveEntries);
      const ratio = myStats.positiveEntries / catalog.minValue;
      scored.push({
        badgeId: catalog.id,
        label: catalog.label,
        actionText: `${left} more positive ${left === 1 ? 'log' : 'logs'} (no negatives)`,
        progressRatio: ratio,
        isTiedForLead: false,
        score: 70 + ratio * 25,
      });
      continue;
    }

    if (catalog.id === 'all_rounder') {
      const checklist = item.stageChecklist ?? [];
      const missing = checklist.filter((s) => !s.done).map((s) => s.label);
      const ratio = myStats.allRounderStages / 4;
      scored.push({
        badgeId: catalog.id,
        label: catalog.label,
        actionText:
          missing.length > 0
            ? `${myStats.allRounderStages}/4 stages · Need ${missing.slice(0, 2).join(', ')}${
                missing.length > 2 ? ` +${missing.length - 2}` : ''
              }`
            : 'Complete all 4 stages',
        progressRatio: ratio,
        isTiedForLead: false,
        score: myStats.allRounderStages >= 2 ? 65 + ratio * 30 : 30 + ratio * 30,
      });
      continue;
    }

    const myVal = getBadgeMetricValue(catalog.id, myStats);
    const isTied =
      status === 'tied' && tiedLeaders.some((t) => t.memberId === memberId);

    if (isTied) {
      const stepLabel =
        catalog.id === 'consistency_champ'
          ? '1 more positive day wins it'
          : catalog.id === 'review_star'
            ? '1 more review wins it'
            : catalog.id === 'interview_pro'
              ? '1 more interview wins it'
              : catalog.id === 'offer_leader'
                ? '1 more offer wins it'
                : catalog.id === 'ref_champion'
                  ? '1 more Ref join wins it'
                  : catalog.id === 'top_closer' || catalog.id === 'speedy_closer'
                    ? '1 more placement wins it'
                    : 'Next positive log wins it';
      scored.push({
        badgeId: catalog.id,
        label: catalog.label,
        actionText: `Tied · ${stepLabel}`,
        progressRatio: 0.94,
        isTiedForLead: true,
        score: 120,
      });
      continue;
    }

    const targetVal =
      status === 'open'
        ? catalog.minValue
        : soleLeader
          ? soleLeader.value
          : tiedLeaders[0]?.value ?? catalog.minValue;

    const ratio = targetVal > 0 ? Math.min(0.95, myVal / targetVal) : 0;
    let actionText = '';

    if (catalog.id === 'review_star') {
      const diff = Math.max(1, Math.floor(targetVal - myVal) + (status === 'open' ? 0 : 1));
      actionText =
        status === 'open'
          ? 'Log 1 Google Review (after an interview)'
          : `${diff} more ${diff === 1 ? 'review' : 'reviews'} to take lead`;
    } else if (catalog.id === 'interview_pro') {
      const diff = Math.max(1, Math.floor(targetVal - myVal) + (status === 'open' ? 0 : 1));
      actionText =
        status === 'open'
          ? 'Log 1 Interview Appeared'
          : `${diff} more ${diff === 1 ? 'interview' : 'interviews'} to lead`;
    } else if (catalog.id === 'offer_leader') {
      const diff = Math.max(1, Math.floor(targetVal - myVal) + (status === 'open' ? 0 : 1));
      actionText =
        status === 'open'
          ? 'Log 1 Offer Released'
          : `${diff} more ${diff === 1 ? 'offer' : 'offers'} to lead`;
    } else if (catalog.id === 'ref_champion') {
      const diff = Math.max(1, Math.floor(targetVal - myVal) + (status === 'open' ? 0 : 1));
      actionText =
        status === 'open'
          ? '1st Ref join claims it'
          : `${diff} more Ref ${diff === 1 ? 'join' : 'joins'} to lead`;
    } else if (catalog.id === 'consistency_champ') {
      const needed =
        status === 'open'
          ? Math.max(1, catalog.minValue - myVal)
          : Math.max(1, targetVal - myVal + 1);
      actionText = `${needed} more ${needed === 1 ? 'day' : 'days'} streak`;
    } else if (catalog.id === 'speedy_closer') {
      const diff =
        status === 'open'
          ? Math.max(1, Math.ceil(catalog.minValue - myVal))
          : Math.max(1, Math.floor(targetVal - myVal) + 1);
      actionText = `${diff} more ${diff === 1 ? 'placement' : 'placements'} in 7d`;
    } else if (catalog.id === 'top_closer') {
      const diff =
        status === 'open'
          ? Math.max(1, Math.ceil(catalog.minValue - myVal))
          : Math.max(1, Math.floor(targetVal - myVal) + 1);
      actionText = `${diff} more ${diff === 1 ? 'placement' : 'placements'} to lead`;
    } else if (
      catalog.id === 'naukri_specialist' ||
      catalog.id === 'shine_specialist' ||
      catalog.id === 'linkedin_pro'
    ) {
      const portal =
        catalog.id === 'naukri_specialist'
          ? 'Naukri'
          : catalog.id === 'shine_specialist'
            ? 'Shine'
            : 'LinkedIn';
      const gap = status === 'open' ? 0 : roundPts(targetVal - myVal);
      actionText =
        status === 'open'
          ? `1st ${portal} join claims it`
          : `+${formatAbsPts(gap + 1)} ${portal} pts to lead`;
    } else if (catalog.id === 'hot_hand') {
      const gap = status === 'open' ? 0 : roundPts(targetVal - myVal);
      actionText =
        status === 'open'
          ? 'Log any net positive day'
          : `+${formatAbsPts(gap + 1)} pts in 1 day to beat`;
    } else {
      actionText = catalog.minLabel;
    }

    scored.push({
      badgeId: catalog.id,
      label: catalog.label,
      actionText,
      progressRatio: ratio,
      isTiedForLead: false,
      score:
        (status === 'open' ? 48 : 38) +
        ratio * 42 +
        (catalog.id === 'consistency_champ' && myVal >= 1 ? 8 : 0) +
        (catalog.id === 'review_star' ? 5 : 0) +
        (catalog.id === 'interview_pro' ? 5 : 0),
    });
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ score: _score, ...rest }) => rest);
}

export interface EarnedBadgeReveal {
  id: BadgeId;
  label: string;
  categoryLabel: string;
  isMilestone: boolean;
  earnedReason: string;
  triggeredByLabel: string;
  previousHolderName?: string;
}

export interface ScoreReplaySnapshot {
  totalPoints: number;
  todayPoints: number;
  rank: number;
  rowOrder: string[];
  totalsByMember: Record<string, { totalPoints: number; todayPoints: number; rank: number }>;
}

export interface ScoreReplayPayload {
  id: string;
  memberId: string;
  memberName: string;
  avatarColor: string;
  monthKey: string;
  before: ScoreReplaySnapshot;
  after: ScoreReplaySnapshot;
  deltaPoints: number;
  rankDelta: number;
  isDeduction: boolean;
  hasPlacement: boolean;
  crossedMilestone: number | null;
  claimedFirstPlace: boolean;
  loggedSummary: string;
  newlyEarnedBadges: EarnedBadgeReveal[];
  createdAtMs: number;
}

export interface ReplayLogItem {
  metricId: string;
  metricName: string;
  basePoints: number;
  multiplier: number;
}

function formatReplayItemLabel(item: ReplayLogItem): string {
  const pts = roundPts(item.basePoints * item.multiplier);
  const qtySuffix = item.multiplier && item.multiplier !== 1 ? ` ×${item.multiplier}` : '';
  return `${item.metricName.trim()}${qtySuffix} (${formatSignedPts(pts)})`;
}

function buildBadgeTriggerText(
  badgeId: BadgeId,
  items: ReplayLogItem[],
  afterStats: MemberBadgeStats | undefined
): string {
  const matching = items.filter((item) => {
    const pts = roundPts(item.basePoints * item.multiplier);
    if (pts <= 0) return false;
    switch (badgeId) {
      case 'top_closer':
      case 'speedy_closer':
        return isPlacementMetric(item.metricName, item.metricId, pts);
      case 'interview_pro':
        return isInterviewAppeared(item.metricName, item.metricId, pts);
      case 'offer_leader':
        return isOfferReleased(item.metricName, item.metricId, pts);
      case 'linkedin_pro':
        return isLinkedInPlacement(item.metricName, item.metricId, pts);
      case 'naukri_specialist':
        return isNaukriPlacement(item.metricName, item.metricId, pts);
      case 'shine_specialist':
        return isShinePlacement(item.metricName, item.metricId, pts);
      case 'ref_champion':
        return isRefPlacement(item.metricName, item.metricId, pts);
      case 'review_star':
        return isGoogleReview(item.metricName, item.metricId, pts);
      case 'all_rounder':
        return (
          isInterviewAppeared(item.metricName, item.metricId, pts) ||
          isOfferReleased(item.metricName, item.metricId, pts) ||
          isPlacementMetric(item.metricName, item.metricId, pts) ||
          isGoogleReview(item.metricName, item.metricId, pts)
        );
      case 'zero_dropoffs':
      case 'consistency_champ':
      case 'hot_hand':
        return pts > 0;
      default:
        return false;
    }
  });

  if (matching.length > 0) {
    const picked = matching.slice(0, 2).map(formatReplayItemLabel).join(', ');
    if (badgeId === 'all_rounder' && afterStats) {
      return `Completed all 4 stages after logging ${picked}`;
    }
    if (badgeId === 'zero_dropoffs' && afterStats) {
      return `Reached ${afterStats.positiveEntries} positive logs with 0 deductions via ${picked}`;
    }
    return `Unlocked after logging ${picked}`;
  }

  return BADGE_CATALOG_MAP[badgeId]?.shortRule || 'Unlocked from this update';
}

export function buildScoreReplayPayload(params: {
  members: BoardMember[];
  entries: ScoreEntry[];
  monthKey: string;
  memberId: string;
  memberName: string;
  items: ReplayLogItem[];
  editedEntry?: {
    entryId: string;
    metricId: string;
    metricName: string;
    basePoints: number;
    multiplier: number;
  };
  nowMs?: number;
}): ScoreReplayPayload {
  const nowMs = params.nowMs ?? Date.now();
  const member = params.members.find((m) => m.id === params.memberId);

  const beforeRankings = computeMonthRankings(params.members, params.entries, params.monthKey);
  const beforeBadgesMap = computeBadgesByMember(params.members, params.entries, params.monthKey, nowMs);
  const beforeBadgeIds = new Set((beforeBadgesMap[params.memberId] ?? []).map((b) => b.id));

  const beforeTotals: ScoreReplaySnapshot['totalsByMember'] = {};
  for (const r of beforeRankings) {
    beforeTotals[r.memberId] = {
      totalPoints: r.totalPoints,
      todayPoints: computeMemberTodayPoints(r.memberId, params.entries),
      rank: r.rank,
    };
  }

  const beforeTarget = beforeTotals[params.memberId] ?? {
    totalPoints: 0,
    todayPoints: 0,
    rank: params.members.length || 1,
  };

  let afterEntries: ScoreEntry[];
  if (params.editedEntry) {
    const ed = params.editedEntry;
    afterEntries = params.entries.map((entry) => {
      if (entry.id !== ed.entryId) return entry;
      return {
        ...entry,
        metricId: ed.metricId,
        metricName: ed.metricName,
        basePoints: ed.basePoints,
        multiplier: ed.multiplier,
        totalPoints: roundPts(ed.basePoints * ed.multiplier),
      };
    });
  } else {
    const syntheticTs = { toMillis: () => nowMs } as ScoreEntry['createdAt'];
    const appended: ScoreEntry[] = params.items.map((item, idx) => ({
      id: `replay-proj-${nowMs}-${idx}`,
      boardId: params.entries[0]?.boardId || '',
      memberId: params.memberId,
      memberName: params.memberName,
      metricId: item.metricId,
      metricName: item.metricName,
      basePoints: item.basePoints,
      multiplier: item.multiplier,
      totalPoints: roundPts(item.basePoints * item.multiplier),
      note: '',
      submittedByAccountId: '',
      submittedByName: '',
      isShared: true,
      createdAt: syntheticTs,
      updatedAt: syntheticTs,
    }));
    afterEntries = [...params.entries, ...appended];
  }

  const afterRankings = computeMonthRankings(params.members, afterEntries, params.monthKey);
  const afterBadgesMap = computeBadgesByMember(params.members, afterEntries, params.monthKey, nowMs);
  const afterStatsMap = collectMemberBadgeStats(params.members, afterEntries, params.monthKey, nowMs);
  const afterTargetStats = afterStatsMap.get(params.memberId);

  const afterTotals: ScoreReplaySnapshot['totalsByMember'] = {};
  for (const r of afterRankings) {
    afterTotals[r.memberId] = {
      totalPoints: r.totalPoints,
      todayPoints: computeMemberTodayPoints(r.memberId, afterEntries),
      rank: r.rank,
    };
  }

  const afterTarget = afterTotals[params.memberId] ?? {
    totalPoints: beforeTarget.totalPoints,
    todayPoints: beforeTarget.todayPoints,
    rank: beforeTarget.rank,
  };

  const deltaPoints = roundPts(afterTarget.totalPoints - beforeTarget.totalPoints);
  const rankDelta = beforeTarget.rank - afterTarget.rank;
  const isDeduction = deltaPoints < 0;
  const hasPlacement = params.items.some((item) =>
    isPlacementMetric(item.metricName, item.metricId, roundPts(item.basePoints * item.multiplier))
  );
  const crossedMilestone =
    deltaPoints > 0 ? detectCrossedMilestone(beforeTarget.totalPoints, afterTarget.totalPoints) : null;

  const beforeLeaderByBadge: Partial<Record<BadgeId, { memberId: string; memberName: string }>> = {};
  for (const m of params.members) {
    for (const b of beforeBadgesMap[m.id] ?? []) {
      const cat = BADGE_CATALOG_MAP[b.id];
      if (cat && !cat.isMilestone) {
        beforeLeaderByBadge[b.id] = { memberId: m.id, memberName: m.name };
      }
    }
  }

  const claimedFirstPlace = !isDeduction && afterTarget.rank === 1 && rankDelta > 0;

  const newlyEarnedBadges: EarnedBadgeReveal[] = isDeduction
    ? []
    : (afterBadgesMap[params.memberId] ?? [])
        .filter((badge) => !beforeBadgeIds.has(badge.id))
        .map((badge) => {
          const catalog = BADGE_CATALOG_MAP[badge.id];
          const isMilestone = Boolean(catalog?.isMilestone);
          const prevHolder = !isMilestone ? beforeLeaderByBadge[badge.id] : undefined;
          const previousHolderName =
            prevHolder && prevHolder.memberId !== params.memberId
              ? prevHolder.memberName
              : undefined;
          return {
            id: badge.id,
            label: badge.label,
            categoryLabel: catalog?.categoryLabel || 'Achievement',
            isMilestone,
            earnedReason: badge.reason,
            triggeredByLabel: buildBadgeTriggerText(badge.id, params.items, afterTargetStats),
            previousHolderName,
          };
        });

  const shownItems = params.items.slice(0, 3).map(formatReplayItemLabel);
  const extraCount = Math.max(0, params.items.length - 3);
  const loggedSummary =
    extraCount > 0
      ? `${shownItems.join(' · ')} · +${extraCount} more`
      : shownItems.join(' · ');

  return {
    id: `replay-${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
    memberId: params.memberId,
    memberName: params.memberName,
    avatarColor: member?.avatarColor || '#0F2942',
    monthKey: params.monthKey,
    before: {
      totalPoints: beforeTarget.totalPoints,
      todayPoints: beforeTarget.todayPoints,
      rank: beforeTarget.rank,
      rowOrder: beforeRankings.map((r) => r.memberId),
      totalsByMember: beforeTotals,
    },
    after: {
      totalPoints: afterTarget.totalPoints,
      todayPoints: afterTarget.todayPoints,
      rank: afterTarget.rank,
      rowOrder: afterRankings.map((r) => r.memberId),
      totalsByMember: afterTotals,
    },
    deltaPoints,
    rankDelta,
    isDeduction,
    hasPlacement,
    crossedMilestone,
    claimedFirstPlace,
    loggedSummary,
    newlyEarnedBadges,
    createdAtMs: nowMs,
  };
}

