import type { Timestamp } from 'firebase/firestore';
import {
  type AccountRecord,
  ADMIN_ACCOUNT_ID,
  ADMIN_EMAIL,
  ALL_STARTER_METRICS,
  type BoardMember,
  type BoardMetric,
  type CarryForwardAlert,
  type CarryForwardEntry,
  type CarryForwardHoliday,
  type CarryForwardMember,
  type CarryForwardSettings,
  DEFAULT_BOARD_ID,
  MEMBER_COLOR_PALETTE,
  type PasswordResetRequest,
  type ScoreBoard,
  type ScoreEntry,
  VALIDATION_LIMITS,
  type WorkspaceProfile,
} from '../types';
import { normalizeNameKey, toLocalDateKey } from '../utils/carryForward';

export interface DemoTimestampLike {
  seconds: number;
  nanoseconds: number;
  toMillis: () => number;
  toDate: () => Date;
  isEqual: (other: { seconds: number; nanoseconds: number }) => boolean;
  valueOf: () => string;
  toJSON: () => { seconds: number; nanoseconds: number; type: string };
}

export function createDemoTimestamp(ms: number): Timestamp {
  const safeMs = Number.isFinite(ms) ? Math.round(ms) : Date.now();
  const seconds = Math.floor(safeMs / 1000);
  const nanoseconds = Math.floor(((safeMs % 1000) + 1000) % 1000) * 1_000_000;
  const ts: DemoTimestampLike = {
    seconds,
    nanoseconds,
    toMillis: () => safeMs,
    toDate: () => new Date(safeMs),
    isEqual: (other) =>
      Boolean(other) && other.seconds === seconds && other.nanoseconds === nanoseconds,
    valueOf: () => `${seconds}.${String(nanoseconds).padStart(9, '0')}`,
    toJSON: () => ({ seconds, nanoseconds, type: 'firestore/timestamp/1.0' }),
  };
  return ts as unknown as Timestamp;
}

export interface DemoDataset {
  boards: Record<string, ScoreBoard>;
  metrics: Record<string, Record<string, BoardMetric>>;
  members: Record<string, Record<string, BoardMember>>;
  entries: Record<string, Record<string, ScoreEntry>>;
  accounts: Record<string, AccountRecord>;
  workspaceProfiles: Record<string, WorkspaceProfile>;
  passwordResetRequests: Record<string, PasswordResetRequest>;
  carryForwardSettings: Record<string, CarryForwardSettings>;
  carryForwardMembers: Record<string, Record<string, CarryForwardMember>>;
  carryForwardEntries: Record<string, Record<string, CarryForwardEntry>>;
  carryForwardHolidays: Record<string, Record<string, CarryForwardHoliday>>;
  carryForwardAlerts: Record<string, Record<string, CarryForwardAlert>>;
}

export const DEMO_ADMIN_EMAIL = ADMIN_EMAIL;
export const DEMO_ADMIN_ACCOUNT_ID = ADMIN_ACCOUNT_ID;
export const DEMO_RECRUITER_EMAIL = 'priya.nair@rkhrm.com';
export const DEMO_RECRUITER_ACCOUNT_ID = 'acct-demo-recruiter';
export const DEMO_VIEWER_EMAIL = 'viewer@rkhrm.com';
export const DEMO_VIEWER_ACCOUNT_ID = 'acct-demo-viewer';
export const DEFAULT_DEMO_SEED = 20261226;

interface SeedRecruiterDef {
  accountId: string;
  name: string;
  email: string;
  department: string;
  role: string;
  avatarColor: string;
  isAdmin?: boolean;
  scheduleMode: 'full' | 'half';
  onExecBoard: boolean;
  activityWeight: number;
}

const SEED_RECRUITERS: SeedRecruiterDef[] = [
  {
    accountId: DEMO_ADMIN_ACCOUNT_ID,
    name: 'RK HR Admin',
    email: DEMO_ADMIN_EMAIL,
    department: 'Leadership',
    role: 'Head of Talent',
    avatarColor: MEMBER_COLOR_PALETTE[0],
    isAdmin: true,
    scheduleMode: 'full',
    onExecBoard: true,
    activityWeight: 0.7,
  },
  {
    accountId: DEMO_RECRUITER_ACCOUNT_ID,
    name: 'Priya Nair',
    email: DEMO_RECRUITER_EMAIL,
    department: 'Tech Hiring',
    role: 'Senior Tech Recruiter',
    avatarColor: MEMBER_COLOR_PALETTE[1],
    scheduleMode: 'full',
    onExecBoard: true,
    activityWeight: 1.35,
  },
  {
    accountId: 'acct-demo-rohan',
    name: 'Rohan Verma',
    email: 'rohan.verma@rkhrm.com',
    department: 'Client Acquisition',
    role: 'Lead Recruiter',
    avatarColor: MEMBER_COLOR_PALETTE[2],
    scheduleMode: 'full',
    onExecBoard: true,
    activityWeight: 1.25,
  },
  {
    accountId: 'acct-demo-meera',
    name: 'Meera Kulkarni',
    email: 'meera.kulkarni@rkhrm.com',
    department: 'Campus & Early Talent',
    role: 'Talent Partner',
    avatarColor: MEMBER_COLOR_PALETTE[3],
    scheduleMode: 'full',
    onExecBoard: false,
    activityWeight: 1.15,
  },
  {
    accountId: 'acct-demo-karan',
    name: 'Karan Deshmukh',
    email: 'karan.deshmukh@rkhrm.com',
    department: 'Executive Search',
    role: 'Executive Consultant',
    avatarColor: MEMBER_COLOR_PALETTE[4],
    scheduleMode: 'full',
    onExecBoard: true,
    activityWeight: 1.05,
  },
  {
    accountId: 'acct-demo-ananya',
    name: 'Ananya Iyer',
    email: 'ananya.iyer@rkhrm.com',
    department: 'Healthcare Staffing',
    role: 'Recruitment Specialist',
    avatarColor: MEMBER_COLOR_PALETTE[5],
    scheduleMode: 'half',
    onExecBoard: false,
    activityWeight: 0.9,
  },
  {
    accountId: 'acct-demo-vikram',
    name: 'Vikram Joshi',
    email: 'vikram.joshi@rkhrm.com',
    department: 'BFSI Hiring',
    role: 'Senior Sourcer',
    avatarColor: MEMBER_COLOR_PALETTE[6],
    scheduleMode: 'full',
    onExecBoard: true,
    activityWeight: 1.1,
  },
  {
    accountId: 'acct-demo-sneha',
    name: 'Sneha Reddy',
    email: 'sneha.reddy@rkhrm.com',
    department: 'Product & Design',
    role: 'Design Talent Advisor',
    avatarColor: MEMBER_COLOR_PALETTE[7],
    scheduleMode: 'half',
    onExecBoard: false,
    activityWeight: 0.85,
  },
];

const ENTRY_NOTES = [
  'Backend Engineer loop — strong system design feedback',
  'Frontend Lead offer signed with Q1 joining date',
  'Staff Data Scientist pipeline shortlisted & interviewed',
  'VP Product referral — final panel complete',
  'Cloud Architect sourced via outreach campaign',
  'Client & candidate 5-star Google review verified',
  'Security Engineer technical round cleared',
  'DevOps Lead joining confirmed for next Monday',
  'QA Automation Manager screening batch completed',
  'Mobile Engineer (iOS/Android) offer released',
  'Enterprise AE final hiring manager debrief',
  'Finance Controller shortlist approved by CFO',
  'UX Researcher portfolio review scheduled',
  'Full-Stack Developer double placement bonus',
];

function createPrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deterministicHex64(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const parts: string[] = [];
  for (let round = 0; round < 8; round++) {
    for (let i = 0; i < input.length; i++) {
      h1 ^= input.charCodeAt(i) + round * 17;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= h1 >>> 13;
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    parts.push((h1 >>> 0).toString(16).padStart(8, '0'));
  }
  return parts.join('').slice(0, 64);
}

function buildMetricsForBoard(boardId: string, baseMs: number): Record<string, BoardMetric> {
  const map: Record<string, BoardMetric> = {};
  ALL_STARTER_METRICS.forEach((item, idx) => {
    const ts = createDemoTimestamp(baseMs + idx * 1000);
    map[item.id] = {
      id: item.id,
      boardId,
      name: item.name,
      defaultPoints: item.points,
      multiplier: 1,
      description: item.description,
      isShared: true,
      createdByAccountId: DEMO_ADMIN_ACCOUNT_ID,
      createdAt: ts,
      updatedAt: ts,
    };
  });
  return map;
}

function isSunday(date: Date): boolean {
  return date.getDay() === 0;
}

function isSecondOrFourthSaturday(date: Date): boolean {
  if (date.getDay() !== 6) return false;
  const day = date.getDate();
  return (day >= 8 && day <= 14) || (day >= 22 && day <= 28);
}

function isWorkingDay(date: Date): boolean {
  return !isSunday(date) && !isSecondOrFourthSaturday(date);
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function clampNote(text: string): string {
  return text.trim().slice(0, VALIDATION_LIMITS.MAX_NOTE_LEN);
}

export function generateDemoDataset(seed: number = DEFAULT_DEMO_SEED): DemoDataset {
  const rand = createPrng(seed);
  const now = new Date();
  const nowMs = now.getTime();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const currentDay = now.getDate();

  const boardCreatedMs = new Date(currentYear, currentMonth - 3, 1, 9, 0, 0).getTime();

  const boards: Record<string, ScoreBoard> = {
    [DEFAULT_BOARD_ID]: {
      id: DEFAULT_BOARD_ID,
      name: 'RK HR Team Scoreboard',
      description:
        'Building high-performing teams together — transparent monthly milestones, daily updates, and shared ownership.',
      scoringNotes:
        'Stages: Interview (10), Offer (15), Joined (30). Source Bonus: Naukri (30), Shine (50), LinkedIn (70). Google Review (5). Multiply by candidate count.',
      scoringPolicy: 'cumulative',
      dailyTarget: VALIDATION_LIMITS.DEFAULT_DAILY_TARGET,
      ownerId: DEMO_ADMIN_ACCOUNT_ID,
      ownerName: 'RK HR Admin',
      isShared: true,
      status: 'active',
      createdAt: createDemoTimestamp(boardCreatedMs),
      updatedAt: createDemoTimestamp(nowMs),
    },
    'team-exec': {
      id: 'team-exec',
      name: 'Executive Search Desk',
      description:
        'Senior leadership, VP, and specialist mandates tracked with high-impact hiring milestones.',
      scoringNotes:
        'Stages: Interview (10), Offer (15), Joined (30). Source Bonus: Naukri (30), Shine (50), LinkedIn (70). Google Review (5).',
      scoringPolicy: 'cumulative',
      dailyTarget: 120,
      ownerId: DEMO_ADMIN_ACCOUNT_ID,
      ownerName: 'RK HR Admin',
      isShared: true,
      status: 'active',
      createdAt: createDemoTimestamp(boardCreatedMs + 86_400_000),
      updatedAt: createDemoTimestamp(nowMs - 3_600_000),
    },
  };

  const metrics: Record<string, Record<string, BoardMetric>> = {
    [DEFAULT_BOARD_ID]: buildMetricsForBoard(DEFAULT_BOARD_ID, boardCreatedMs),
    'team-exec': buildMetricsForBoard('team-exec', boardCreatedMs + 86_400_000),
  };

  const accounts: Record<string, AccountRecord> = {};
  const workspaceProfiles: Record<string, WorkspaceProfile> = {};
  const members: Record<string, Record<string, BoardMember>> = {
    [DEFAULT_BOARD_ID]: {},
    'team-exec': {},
  };

  for (let i = 0; i < SEED_RECRUITERS.length; i++) {
    const r = SEED_RECRUITERS[i];
    const createdTs = createDemoTimestamp(boardCreatedMs + i * 3600_000);
    const updatedTs = createDemoTimestamp(nowMs - i * 1800_000);
    const joinedBoardIds = r.onExecBoard ? [DEFAULT_BOARD_ID, 'team-exec'] : [DEFAULT_BOARD_ID];

    accounts[r.accountId] = {
      accountId: r.accountId,
      name: r.name,
      emailHash: deterministicHex64(r.email.toLowerCase()),
      department: r.department,
      joinedBoardIds,
      hasPassword: true,
      passwordResetUnlocked: false,
      createdAt: createdTs,
      updatedAt: updatedTs,
    };

    workspaceProfiles[r.accountId] = {
      accountId: r.accountId,
      name: r.name,
      department: r.department,
      hasPassword: true,
      ...(r.isAdmin ? { isAdmin: true } : {}),
      isShared: true,
      createdAt: createdTs,
      updatedAt: updatedTs,
    };

    const memberId = `member-${r.accountId}`;
    members[DEFAULT_BOARD_ID][memberId] = {
      id: memberId,
      boardId: DEFAULT_BOARD_ID,
      name: r.name,
      role: r.role,
      avatarColor: r.avatarColor,
      addedByAccountId: DEMO_ADMIN_ACCOUNT_ID,
      linkedAccountId: r.accountId,
      ...(r.isAdmin ? { isAdmin: true } : {}),
      isShared: true,
      createdAt: createdTs,
      updatedAt: updatedTs,
    };

    if (r.onExecBoard) {
      members['team-exec'][memberId] = {
        id: memberId,
        boardId: 'team-exec',
        name: r.name,
        role: r.role,
        avatarColor: r.avatarColor,
        addedByAccountId: DEMO_ADMIN_ACCOUNT_ID,
        linkedAccountId: r.accountId,
        ...(r.isAdmin ? { isAdmin: true } : {}),
        isShared: true,
        createdAt: createdTs,
        updatedAt: updatedTs,
      };
    }
  }

  // Generate 180+ entries for team-main spanning the last 3 completed months + current month + today
  const entries: Record<string, Record<string, ScoreEntry>> = {
    [DEFAULT_BOARD_ID]: {},
    'team-exec': {},
  };

  let entrySeq = 0;
  const pickWeightedMetric = () => {
    const roll = rand();
    if (roll < 0.34) return ALL_STARTER_METRICS[0]; // Interview Conducted (10)
    if (roll < 0.50) return ALL_STARTER_METRICS[1]; // Offer Released (15)
    if (roll < 0.62) return ALL_STARTER_METRICS[2]; // Candidate Joined (30)
    if (roll < 0.74) return ALL_STARTER_METRICS[3]; // Naukri (30)
    if (roll < 0.84) return ALL_STARTER_METRICS[4]; // Shine (50)
    if (roll < 0.93) return ALL_STARTER_METRICS[5]; // LinkedIn (70)
    return ALL_STARTER_METRICS[6]; // Google Review (5)
  };

  const pickWeightedRecruiter = (pool: SeedRecruiterDef[]): SeedRecruiterDef => {
    const totalWeight = pool.reduce((sum, r) => sum + r.activityWeight, 0);
    let cursor = rand() * totalWeight;
    for (const r of pool) {
      cursor -= r.activityWeight;
      if (cursor <= 0) return r;
    }
    return pool[pool.length - 1];
  };

  const createEntry = (
    boardId: string,
    recruiter: SeedRecruiterDef,
    timestampMs: number,
    forcedMetric?: (typeof ALL_STARTER_METRICS)[number],
    forcedMultiplier?: number
  ): ScoreEntry => {
    entrySeq += 1;
    const metric = forcedMetric ?? pickWeightedMetric();
    const rawMult =
      forcedMultiplier ??
      (metric.id === 'stage-interview-conducted'
        ? Math.floor(rand() * 3) + 1
        : metric.id === 'bonus-google-review'
        ? Math.floor(rand() * 2) + 1
        : 1);
    const multiplier = Math.min(
      VALIDATION_LIMITS.MAX_MULTIPLIER,
      Math.max(VALIDATION_LIMITS.MIN_MULTIPLIER, rawMult)
    );
    const basePoints = Math.min(
      VALIDATION_LIMITS.MAX_BASE_POINTS,
      Math.max(VALIDATION_LIMITS.MIN_BASE_POINTS, metric.points)
    );
    const totalPoints = Math.min(
      VALIDATION_LIMITS.MAX_TOTAL_POINTS,
      Math.max(VALIDATION_LIMITS.MIN_TOTAL_POINTS, Math.round(basePoints * multiplier * 100) / 100)
    );
    const id = `score-demo-${boardId === DEFAULT_BOARD_ID ? 'main' : 'exec'}-${String(entrySeq).padStart(4, '0')}`;
    const note = clampNote(ENTRY_NOTES[Math.floor(rand() * ENTRY_NOTES.length)]);
    const ts = createDemoTimestamp(timestampMs);
    return {
      id,
      boardId,
      memberId: `member-${recruiter.accountId}`,
      memberName: recruiter.name,
      metricId: metric.id,
      metricName: metric.name,
      basePoints,
      multiplier,
      totalPoints,
      note,
      submittedByAccountId: recruiter.accountId,
      submittedByName: recruiter.name,
      lastEditedByAccountId: recruiter.accountId,
      isShared: true,
      createdAt: ts,
      updatedAt: ts,
    };
  };

  // Seed 3 previous completed months (approx 48 entries per month = ~144)
  for (let monthOffset = 3; monthOffset >= 1; monthOffset--) {
    const daysInMonth = new Date(currentYear, currentMonth - monthOffset + 1, 0).getDate();
    for (let i = 0; i < 48; i++) {
      const recruiter = pickWeightedRecruiter(SEED_RECRUITERS);
      const day = Math.max(1, Math.min(daysInMonth, Math.floor(rand() * daysInMonth) + 1));
      const hour = 9 + Math.floor(rand() * 9);
      const minute = Math.floor(rand() * 60);
      const ms = new Date(currentYear, currentMonth - monthOffset, day, hour, minute, 0).getTime();
      const entry = createEntry(DEFAULT_BOARD_ID, recruiter, ms);
      entries[DEFAULT_BOARD_ID][entry.id] = entry;
    }
  }

  // Seed current month prior to today (approx 44 entries)
  const earlierDaysCount = Math.max(1, currentDay - 1);
  for (let i = 0; i < 44; i++) {
    const recruiter = pickWeightedRecruiter(SEED_RECRUITERS);
    const day =
      currentDay > 1 ? Math.max(1, Math.min(earlierDaysCount, Math.floor(rand() * earlierDaysCount) + 1)) : 1;
    const hour = 9 + Math.floor(rand() * 9);
    const minute = Math.floor(rand() * 60);
    const candidateMs = new Date(currentYear, currentMonth, day, hour, minute, 0).getTime();
    const safeMs = Math.min(candidateMs, nowMs - 30 * 60 * 1000);
    const entry = createEntry(DEFAULT_BOARD_ID, recruiter, safeMs);
    entries[DEFAULT_BOARD_ID][entry.id] = entry;
  }

  // Seed 8 entries for TODAY so Daily Pulse is lively
  const todayBaseHour = Math.max(8, now.getHours() - 3);
  for (let i = 0; i < 8; i++) {
    const recruiter = SEED_RECRUITERS[i % SEED_RECRUITERS.length];
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), todayBaseHour, 5 + i * 7, 0);
    const safeMs = Math.min(d.getTime(), nowMs - (8 - i) * 60 * 1000);
    const metric = i % 3 === 0 ? ALL_STARTER_METRICS[2] : i % 2 === 0 ? ALL_STARTER_METRICS[0] : ALL_STARTER_METRICS[5];
    const entry = createEntry(DEFAULT_BOARD_ID, recruiter, safeMs, metric, metric.id === 'stage-interview-conducted' ? 2 : 1);
    entries[DEFAULT_BOARD_ID][entry.id] = entry;
  }

  // Seed 36 entries for team-exec across the last 2 months + today
  const execPool = SEED_RECRUITERS.filter((r) => r.onExecBoard);
  for (let i = 0; i < 36; i++) {
    const recruiter = pickWeightedRecruiter(execPool);
    const monthBack = i < 12 ? 2 : i < 24 ? 1 : 0;
    const maxDay = monthBack === 0 ? Math.max(1, currentDay) : 26;
    const day = Math.max(1, Math.min(maxDay, Math.floor(rand() * maxDay) + 1));
    const hour = 10 + Math.floor(rand() * 7);
    const ms = Math.min(
      new Date(currentYear, currentMonth - monthBack, day, hour, Math.floor(rand() * 60), 0).getTime(),
      nowMs - 60_000
    );
    const entry = createEntry('team-exec', recruiter, ms);
    entries['team-exec'][entry.id] = entry;
  }

  // 1 sample pending password reset request
  const requester = SEED_RECRUITERS[6]; // Vikram Joshi
  const resetReqId = `reset-${requester.accountId}`;
  const passwordResetRequests: Record<string, PasswordResetRequest> = {
    [resetReqId]: {
      requestId: resetReqId,
      accountId: requester.accountId,
      requesterName: requester.name,
      note: 'Resetting laptop password, please unlock account access.',
      status: 'pending',
      resolvedByAccountId: '',
      isShared: true,
      createdAt: createDemoTimestamp(nowMs - 2 * 3600_000),
      updatedAt: createDemoTimestamp(nowMs - 2 * 3600_000),
    },
  };

  // Carry-Forward data for the current month
  const trackingStartDate = `${currentYear}-${pad2(currentMonth + 1)}-01`;
  const cfSettingsTs = createDemoTimestamp(new Date(currentYear, currentMonth, 1, 9, 0, 0).getTime());

  const carryForwardSettings: Record<string, CarryForwardSettings> = {
    [DEFAULT_BOARD_ID]: {
      boardId: DEFAULT_BOARD_ID,
      fullDayTarget: VALIDATION_LIMITS.DEFAULT_CF_FULL_DAY_TARGET,
      halfDayTarget: VALIDATION_LIMITS.DEFAULT_CF_HALF_DAY_TARGET,
      leaveTarget: VALIDATION_LIMITS.DEFAULT_CF_LEAVE_TARGET,
      trackingStartDate,
      seededDec2026: true,
      leaveCheckInEnabled: true,
      updatedByAccountId: DEMO_ADMIN_ACCOUNT_ID,
      isShared: true,
      createdAt: cfSettingsTs,
      updatedAt: createDemoTimestamp(nowMs),
    },
    'team-exec': {
      boardId: 'team-exec',
      fullDayTarget: 4,
      halfDayTarget: 2,
      leaveTarget: 0,
      trackingStartDate,
      seededDec2026: true,
      leaveCheckInEnabled: true,
      updatedByAccountId: DEMO_ADMIN_ACCOUNT_ID,
      isShared: true,
      createdAt: cfSettingsTs,
      updatedAt: createDemoTimestamp(nowMs),
    },
  };

  const carryForwardMembers: Record<string, Record<string, CarryForwardMember>> = {
    [DEFAULT_BOARD_ID]: {},
    'team-exec': {},
  };
  const carryForwardEntries: Record<string, Record<string, CarryForwardEntry>> = {
    [DEFAULT_BOARD_ID]: {},
    'team-exec': {},
  };
  const carryForwardHolidays: Record<string, Record<string, CarryForwardHoliday>> = {
    [DEFAULT_BOARD_ID]: {},
    'team-exec': {},
  };
  const carryForwardAlerts: Record<string, Record<string, CarryForwardAlert>> = {
    [DEFAULT_BOARD_ID]: {},
    'team-exec': {},
  };

  const nonAdminRecruiters = SEED_RECRUITERS.filter((r) => !r.isAdmin);
  nonAdminRecruiters.forEach((r, idx) => {
    const colId = `cf-${r.accountId}`;
    const firstName = r.name.split(' ')[0];
    const tempRanges =
      idx === 2
        ? [
            {
              startDate: `${currentYear}-${pad2(currentMonth + 1)}-10`,
              endDate: `${currentYear}-${pad2(currentMonth + 1)}-12`,
              note: 'University campus drive travel',
            },
          ]
        : [];
    carryForwardMembers[DEFAULT_BOARD_ID][colId] = {
      columnId: colId,
      boardId: DEFAULT_BOARD_ID,
      displayName: firstName,
      matchKey: normalizeNameKey(r.name),
      linkedAccountId: r.accountId,
      sortOrder: idx + 1,
      trackingStartDate,
      scheduleMode: r.scheduleMode,
      customDailyTarget: -1,
      tempHalfDayRanges: tempRanges,
      updatedByAccountId: DEMO_ADMIN_ACCOUNT_ID,
      isShared: true,
      createdAt: cfSettingsTs,
      updatedAt: createDemoTimestamp(nowMs),
    };

    if (r.onExecBoard) {
      carryForwardMembers['team-exec'][colId] = {
        ...carryForwardMembers[DEFAULT_BOARD_ID][colId],
        boardId: 'team-exec',
      };
    }
  });

  // Sample holidays in current month
  const sampleHolidayDay = currentMonth === 11 ? 25 : 15;
  const holidayDateKey = `${currentYear}-${pad2(currentMonth + 1)}-${pad2(sampleHolidayDay)}`;
  const holidayLabel = currentMonth === 11 ? 'Christmas Day' : 'Company Offsite';
  carryForwardHolidays[DEFAULT_BOARD_ID][holidayDateKey] = {
    dateKey: holidayDateKey,
    boardId: DEFAULT_BOARD_ID,
    label: holidayLabel,
    updatedByAccountId: DEMO_ADMIN_ACCOUNT_ID,
    isShared: true,
    createdAt: cfSettingsTs,
    updatedAt: cfSettingsTs,
  };

  // Populate carry-forward entries for working days from day 1 up to today
  const daysToPopulate = Math.max(1, currentDay);
  for (let day = 1; day <= daysToPopulate; day++) {
    const dt = new Date(currentYear, currentMonth, day, 18, 0, 0);
    if (!isWorkingDay(dt)) continue;
    const dateKey = toLocalDateKey(dt);
    if (dateKey === holidayDateKey) continue;

    nonAdminRecruiters.forEach((r, idx) => {
      const colId = `cf-${r.accountId}`;
      const entryId = `${dateKey}__${colId}`;
      const isLeave = rand() < 0.08 && day < currentDay;
      const baseTarget = r.scheduleMode === 'half' ? 3 : 6;
      const doneCount = isLeave
        ? 0
        : Math.max(0, Math.min(14, Math.round(baseTarget + (rand() * 4 - 1.5))));
      const entryTs = createDemoTimestamp(Math.min(dt.getTime(), nowMs - idx * 60_000));
      carryForwardEntries[DEFAULT_BOARD_ID][entryId] = {
        entryId,
        boardId: DEFAULT_BOARD_ID,
        dateKey,
        columnId: colId,
        status: isLeave ? 'leave' : 'logged',
        dayMode: 'auto',
        doneCount,
        targetOverride: -1,
        highlighted: !isLeave && doneCount >= baseTarget + 3,
        source: day === currentDay ? 'manual' : 'seed',
        note: isLeave ? 'Planned leave' : '',
        updatedByAccountId: isLeave ? DEMO_ADMIN_ACCOUNT_ID : r.accountId,
        isShared: true,
        createdAt: entryTs,
        updatedAt: entryTs,
      };
    });
  }

  // 3 sample carry-forward alerts (2 unread, 1 read)
  const alertDate1 = toLocalDateKey(new Date(currentYear, currentMonth, Math.max(1, currentDay - 1)));
  const alertDate2 = toLocalDateKey(new Date(currentYear, currentMonth, Math.max(1, currentDay - 2)));
  const alertDate3 = toLocalDateKey(new Date(currentYear, currentMonth, Math.max(1, currentDay - 4)));

  carryForwardAlerts[DEFAULT_BOARD_ID] = {
    'alert-demo-01': {
      alertId: 'alert-demo-01',
      boardId: DEFAULT_BOARD_ID,
      columnId: `cf-${SEED_RECRUITERS[1].accountId}`,
      memberName: SEED_RECRUITERS[1].name,
      dateKey: alertDate1,
      reportedStatus: 'full',
      doneCount: 7,
      note: 'Cleared backlog with 7 quality profiles submitted.',
      status: 'unread',
      createdByAccountId: SEED_RECRUITERS[1].accountId,
      isShared: true,
      createdAt: createDemoTimestamp(nowMs - 4 * 3600_000),
      updatedAt: createDemoTimestamp(nowMs - 4 * 3600_000),
    },
    'alert-demo-02': {
      alertId: 'alert-demo-02',
      boardId: DEFAULT_BOARD_ID,
      columnId: `cf-${SEED_RECRUITERS[4].accountId}`,
      memberName: SEED_RECRUITERS[4].name,
      dateKey: alertDate2,
      reportedStatus: 'leave',
      doneCount: 0,
      note: 'Medical appointment — back online next morning.',
      status: 'unread',
      createdByAccountId: SEED_RECRUITERS[4].accountId,
      isShared: true,
      createdAt: createDemoTimestamp(nowMs - 26 * 3600_000),
      updatedAt: createDemoTimestamp(nowMs - 26 * 3600_000),
    },
    'alert-demo-03': {
      alertId: 'alert-demo-03',
      boardId: DEFAULT_BOARD_ID,
      columnId: `cf-${SEED_RECRUITERS[5].accountId}`,
      memberName: SEED_RECRUITERS[5].name,
      dateKey: alertDate3,
      reportedStatus: 'half',
      doneCount: 4,
      note: 'Half-day schedule approved.',
      status: 'read',
      createdByAccountId: SEED_RECRUITERS[5].accountId,
      isShared: true,
      createdAt: createDemoTimestamp(nowMs - 72 * 3600_000),
      updatedAt: createDemoTimestamp(nowMs - 48 * 3600_000),
    },
  };

  return {
    boards,
    metrics,
    members,
    entries,
    accounts,
    workspaceProfiles,
    passwordResetRequests,
    carryForwardSettings,
    carryForwardMembers,
    carryForwardEntries,
    carryForwardHolidays,
    carryForwardAlerts,
  };
}
