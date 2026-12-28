import { Timestamp } from 'firebase/firestore';
import type { AdminPermissions } from './utils/adminPermissions';

export type { AdminPermissionKey, AdminPermissions } from './utils/adminPermissions';

export const VALIDATION_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  MAX_ID_LEN: 128,
  MAX_DISPLAY_NAME_LEN: 80,
  MAX_EMAIL_LEN: 254,
  MAX_DEPARTMENT_LEN: 60,
  MAX_BOARD_NAME_LEN: 80,
  MAX_BOARD_DESC_LEN: 300,
  MAX_SCORING_NOTES_LEN: 1000,
  MAX_METRIC_NAME_LEN: 60,
  MAX_METRIC_DESC_LEN: 200,
  MAX_ROLE_LEN: 60,
  MAX_NOTE_LEN: 240,
  MIN_BASE_POINTS: -10000,
  MAX_BASE_POINTS: 10000,
  MIN_MULTIPLIER: 0.01,
  MAX_MULTIPLIER: 100,
  MIN_TOTAL_POINTS: -1000000,
  MAX_TOTAL_POINTS: 1000000,
  MIN_DAILY_TARGET: 1,
  MAX_DAILY_TARGET: 10000,
  DEFAULT_DAILY_TARGET: 100,
  MIN_PASSWORD_LEN: 6,
  MAX_PASSWORD_LEN: 128,
  MAX_RESET_NOTE_LEN: 160,
  DEFAULT_CF_FULL_DAY_TARGET: 6,
  DEFAULT_CF_HALF_DAY_TARGET: 3,
  DEFAULT_CF_LEAVE_TARGET: 0,
  MAX_CF_TARGET: 1000,
  DEFAULT_CF_TRACKING_START: '2026-12-01',
  MAX_CF_NOTE_LEN: 200,
  MAX_CF_TEMP_RANGES: 30,
  MAX_CF_RANGE_NOTE_LEN: 120,
  MAX_CF_HOLIDAY_LABEL_LEN: 60,
} as const;

export const DEFAULT_BOARD_ID = 'team-main';

export const MEMBER_COLOR_PALETTE = [
  '#0F2942',
  '#C81E1E',
  '#1E3A8A',
  '#0F766E',
  '#B45309',
  '#334155',
  '#15803D',
  '#9A3412',
] as const;

export const ADMIN_EMAIL = 'hello@rkhrm.com';
export const ADMIN_ACCOUNT_ID = 'acct-03e7a334817970f5dbb6893ef12e665e';

export interface AccountSession {
  accountId: string;
  name: string;
  email: string;
  department: string;
  hasPassword?: boolean;
}

export function isPrimaryAdmin(session: AccountSession | null): boolean {
  if (!session) return false;
  return (
    session.email.trim().toLowerCase() === ADMIN_EMAIL ||
    session.accountId === ADMIN_ACCOUNT_ID
  );
}

export function isScoreAdmin(
  session: AccountSession | null,
  members?: BoardMember[],
  workspaceProfiles?: WorkspaceProfile[]
): boolean {
  if (!session) return false;
  if (isPrimaryAdmin(session)) return true;
  if (
    workspaceProfiles &&
    workspaceProfiles.some((p) => p.accountId === session.accountId && p.isAdmin === true)
  ) {
    return true;
  }
  if (!members || members.length === 0) return false;
  const ownMemberId = `member-${session.accountId}`;
  return members.some(
    (m) =>
      m.isAdmin === true &&
      (m.linkedAccountId === session.accountId || m.id === ownMemberId)
  );
}

export interface AccountRecord {
  accountId: string;
  name: string;
  emailHash: string;
  department: string;
  joinedBoardIds: string[];
  hasPassword?: boolean;
  passwordSalt?: string;
  passwordHash?: string;
  passwordResetUnlocked?: boolean;
  passwordUpdatedAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface WorkspaceProfile {
  accountId: string;
  name: string;
  department: string;
  hasPassword?: boolean;
  isAdmin?: boolean;
  adminPermissions?: AdminPermissions;
  isShared: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type PasswordResetStatus = 'pending' | 'approved' | 'dismissed';

export interface PasswordResetRequest {
  requestId: string;
  accountId: string;
  requesterName: string;
  note: string;
  status: PasswordResetStatus;
  resolvedByAccountId: string;
  isShared: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type ScoringPolicy = 'cumulative' | 'stage_specific';

export interface RecruitmentStageDef {
  id: string;
  name: string;
  points: number;
  description: string;
}

export const RETIRED_METRIC_IDS = new Set<string>(['stage-cv-shortlisted']);

export function isRetiredMetric(metric: { id: string; name: string }): boolean {
  const id = metric.id.trim().toLowerCase();
  const name = metric.name.trim().toLowerCase();
  return RETIRED_METRIC_IDS.has(id) || name === 'cv shortlisted';
}

export const RECRUITMENT_STAGES: RecruitmentStageDef[] = [
  {
    id: 'stage-interview-conducted',
    name: 'Interview Conducted',
    points: 10,
    description: 'Encourages recruiters to engage candidates and move them forward.',
  },
  {
    id: 'stage-offer-released',
    name: 'Offer Released',
    points: 15,
    description: 'Recognizes successful candidate-client matching.',
  },
  {
    id: 'stage-candidate-joined',
    name: 'Candidate Joined',
    points: 30,
    description: 'Gives the highest weight to the final business outcome.',
  },
];

export const CANDIDATE_SOURCES: RecruitmentStageDef[] = [
  {
    id: 'source-naukri',
    name: 'Naukri Candidate',
    points: 30,
    description: 'Candidate sourced via Naukri portal.',
  },
  {
    id: 'source-shine',
    name: 'Shine Candidate',
    points: 50,
    description: 'Candidate sourced via Shine portal.',
  },
  {
    id: 'source-linkedin',
    name: 'LinkedIn Candidate',
    points: 70,
    description: 'Candidate sourced via LinkedIn.',
  },
];

export const GOOGLE_REVIEW_BONUS: RecruitmentStageDef = {
  id: 'bonus-google-review',
  name: 'Google Review',
  points: 5,
  description: 'Verified Google Review collected from client or candidate.',
};

export const ALL_STARTER_METRICS: RecruitmentStageDef[] = [
  ...RECRUITMENT_STAGES,
  ...CANDIDATE_SOURCES,
  GOOGLE_REVIEW_BONUS,
];

export interface ItemizedBundleLine {
  id: string;
  name: string;
  unitPoints: number;
  quantity: number;
  totalPoints: number;
  isStage: boolean;
}

export function calculateItemizedBundle(params: {
  quantities: Record<string, string | number>;
  stages: RecruitmentStageDef[];
  sources: RecruitmentStageDef[];
  googleReview?: RecruitmentStageDef | null;
  policy: ScoringPolicy;
}): {
  lines: ItemizedBundleLine[];
  skippedStageCount: number;
  totalPoints: number;
  totalQuantity: number;
  hasSelection: boolean;
} {
  const parseQty = (raw: string | number | undefined): number => {
    if (raw === undefined || raw === '') return 0;
    const n = typeof raw === 'number' ? raw : Number(raw);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.round(Math.min(VALIDATION_LIMITS.MAX_MULTIPLIER, n) * 100) / 100;
  };

  const rawStageLines: ItemizedBundleLine[] = [];
  for (const stage of params.stages) {
    const qty = parseQty(params.quantities[stage.id]);
    if (qty > 0) {
      rawStageLines.push({
        id: stage.id,
        name: stage.name,
        unitPoints: stage.points,
        quantity: qty,
        totalPoints: Math.round(stage.points * qty * 100) / 100,
        isStage: true,
      });
    }
  }

  let activeStageLines = rawStageLines;
  let skippedStageCount = 0;
  if (params.policy === 'stage_specific' && rawStageLines.length > 1) {
    const best = rawStageLines.reduce((acc, cur) =>
      cur.totalPoints >= acc.totalPoints ? cur : acc
    );
    activeStageLines = [best];
    skippedStageCount = rawStageLines.length - 1;
  }

  const otherItems = params.googleReview
    ? [...params.sources, params.googleReview]
    : [...params.sources];

  const otherLines: ItemizedBundleLine[] = [];
  for (const item of otherItems) {
    const qty = parseQty(params.quantities[item.id]);
    if (qty > 0) {
      otherLines.push({
        id: item.id,
        name: item.name,
        unitPoints: item.points,
        quantity: qty,
        totalPoints: Math.round(item.points * qty * 100) / 100,
        isStage: false,
      });
    }
  }

  const lines = [...activeStageLines, ...otherLines];
  const totalPoints =
    Math.round(lines.reduce((sum, l) => sum + l.totalPoints, 0) * 100) / 100;
  const totalQuantity =
    Math.round(lines.reduce((sum, l) => sum + l.quantity, 0) * 100) / 100;

  return {
    lines,
    skippedStageCount,
    totalPoints,
    totalQuantity,
    hasSelection: lines.length > 0,
  };
}

export interface ScoreBoard {
  id: string;
  name: string;
  description: string;
  scoringNotes: string;
  scoringPolicy?: ScoringPolicy;
  dailyTarget?: number;
  ownerId: string;
  ownerName: string;
  isShared: boolean;
  status: 'active' | 'archived';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface BoardMetric {
  id: string;
  boardId: string;
  name: string;
  defaultPoints: number;
  multiplier: number;
  description: string;
  isShared: boolean;
  createdByAccountId: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface BoardMember {
  id: string;
  boardId: string;
  name: string;
  role: string;
  avatarColor: string;
  addedByAccountId: string;
  linkedAccountId: string;
  isAdmin?: boolean;
  adminPermissions?: AdminPermissions;
  isShared: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ScoreEntry {
  id: string;
  boardId: string;
  memberId: string;
  memberName: string;
  metricId: string;
  metricName: string;
  basePoints: number;
  multiplier: number;
  totalPoints: number;
  note: string;
  submittedByAccountId: string;
  submittedByName: string;
  lastEditedByAccountId?: string;
  isShared: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface LeaderboardRow {
  member: BoardMember;
  totalPoints: number;
  todayPoints: number;
  entryCount: number;
  averagePoints: number;
  lastEntryAt: number;
  rank: number;
  categoryTotals: Record<string, number>;
  dailyTotals: Record<string, number>;
}

export type CarryForwardScheduleMode = 'full' | 'half';
export type CarryForwardEntryStatus = 'logged' | 'leave';
export type CarryForwardDayMode = 'auto' | 'full' | 'half';
export type CarryForwardEntrySource = 'manual' | 'checkin' | 'seed' | 'admin';
export type CarryForwardAlertStatus = 'unread' | 'read';
export type CarryForwardReportedStatus = 'leave' | 'half' | 'full';

export interface TempHalfDayRange {
  startDate: string; // YYYY-MM-DD inclusive
  endDate: string; // YYYY-MM-DD inclusive
  note: string;
}

export interface CarryForwardSettings {
  boardId: string;
  fullDayTarget: number;
  halfDayTarget: number;
  leaveTarget: number;
  trackingStartDate: string; // YYYY-MM-DD
  seededDec2026: boolean;
  leaveCheckInEnabled?: boolean;
  /** @deprecated Legacy field kept only to detect and migrate old default leaveTarget: 6 to 0. */
  carryOverYearEnd?: boolean;
  updatedByAccountId: string;
  isShared: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CarryForwardMember {
  columnId: string;
  boardId: string;
  displayName: string;
  matchKey: string;
  linkedAccountId: string;
  sortOrder: number;
  trackingStartDate: string;
  scheduleMode: CarryForwardScheduleMode;
  customDailyTarget: number; // -1 when unused
  tempHalfDayRanges: TempHalfDayRange[];
  updatedByAccountId: string;
  isShared: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CarryForwardEntry {
  entryId: string;
  boardId: string;
  dateKey: string; // YYYY-MM-DD
  columnId: string;
  status: CarryForwardEntryStatus;
  dayMode: CarryForwardDayMode;
  doneCount: number;
  targetOverride: number; // -1 when unused
  highlighted: boolean;
  source: CarryForwardEntrySource;
  note: string;
  updatedByAccountId: string;
  isShared: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CarryForwardAlert {
  alertId: string;
  boardId: string;
  columnId: string;
  memberName: string;
  dateKey: string; // YYYY-MM-DD
  reportedStatus: CarryForwardReportedStatus;
  doneCount: number;
  note: string;
  status: CarryForwardAlertStatus;
  createdByAccountId: string;
  isShared: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CarryForwardHoliday {
  dateKey: string; // YYYY-MM-DD
  boardId: string;
  label: string;
  updatedByAccountId: string;
  isShared: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type ActiveTab =
  | 'leaderboard'
  | 'sheet'
  | 'badges'
  | 'guide'
  | 'insights'
  | 'activity'
  | 'manage';
export type TimeframeFilter = 'month' | 'today';
export type SortMode = 'points_desc' | 'entries_desc' | 'name_asc';
export type LeaderboardMode = 'overall' | 'daily';
