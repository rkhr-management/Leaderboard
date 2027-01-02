import {
  ADMIN_ACCOUNT_ID,
  BoardMember,
  CarryForwardDayMode,
  CarryForwardEntry,
  CarryForwardEntrySource,
  CarryForwardHoliday,
  CarryForwardMember,
  CarryForwardScheduleMode,
  CarryForwardSettings,
  TempHalfDayRange,
  VALIDATION_LIMITS,
  WorkspaceProfile,
} from '../types';
import { isStreakHoliday } from './engagement';

export interface DecSeedCellSpec {
  done?: number;
  leave?: boolean;
  dayMode?: CarryForwardDayMode;
  highlighted?: boolean;
  targetOverride?: number;
}

export interface DecSeedColumnDef {
  columnId: string;
  displayName: string;
  matchKey: string;
  sortOrder: number;
  scheduleMode: CarryForwardScheduleMode;
}

export const DEC_2026_SEED_COLUMNS: DecSeedColumnDef[] = [
  { columnId: 'cf-brijal', displayName: 'Brijal', matchKey: 'brijal', sortOrder: 1, scheduleMode: 'full' },
  { columnId: 'cf-darshana', displayName: 'Darshana', matchKey: 'darshana', sortOrder: 2, scheduleMode: 'full' },
  { columnId: 'cf-jashmeena', displayName: 'Jashmeena', matchKey: 'jashmeena', sortOrder: 3, scheduleMode: 'full' },
  { columnId: 'cf-jeel', displayName: 'Jeel', matchKey: 'jeel', sortOrder: 4, scheduleMode: 'full' },
  { columnId: 'cf-jignesh', displayName: 'Jignesh', matchKey: 'jignesh', sortOrder: 5, scheduleMode: 'full' },
  { columnId: 'cf-prachi', displayName: 'Prachi', matchKey: 'prachi', sortOrder: 6, scheduleMode: 'full' },
  { columnId: 'cf-shiv', displayName: 'Shiv', matchKey: 'shiv', sortOrder: 7, scheduleMode: 'full' },
  { columnId: 'cf-zarna', displayName: 'Zarna', matchKey: 'zarna', sortOrder: 8, scheduleMode: 'half' },
  { columnId: 'cf-mittal', displayName: 'Mittal', matchKey: 'mittal', sortOrder: 9, scheduleMode: 'full' },
];

type SeedVal = number | 'L' | null | DecSeedCellSpec;

/**
 * Exact 18 working rows (1-Dec-26 to 22-Dec-26) transcribed from the shared Excel sheet.
 * Sundays (6, 13, 20) and 2nd Saturday (12) are generated automatically by the holiday engine.
 * Daily shortfall = max(0, effectiveTarget - done).
 */
export const DEC_2026_SEED_ROWS: Array<{
  dateKey: string;
  cells: Record<string, SeedVal>;
}> = [
  {
    dateKey: '2026-12-01',
    cells: {
      'cf-brijal': 0,
      'cf-darshana': 5,
      'cf-jashmeena': 3,
      'cf-jeel': 0,
      'cf-jignesh': 2,
      'cf-prachi': 1,
      'cf-shiv': 'L',
      'cf-zarna': { done: 0, dayMode: 'half', targetOverride: 3 },
      'cf-mittal': 2,
    },
  },
  {
    dateKey: '2026-12-02',
    cells: {
      'cf-brijal': 4,
      'cf-darshana': 6,
      'cf-jashmeena': 1,
      'cf-jeel': 5,
      'cf-jignesh': 2,
      'cf-prachi': 3,
      'cf-shiv': 2,
      'cf-zarna': { done: 1, dayMode: 'half', targetOverride: 3 },
      'cf-mittal': 1,
    },
  },
  {
    dateKey: '2026-12-03',
    cells: {
      'cf-brijal': 1,
      'cf-darshana': 4,
      'cf-jashmeena': 5,
      'cf-jeel': 5,
      'cf-jignesh': 3,
      'cf-prachi': 3,
      'cf-shiv': 6,
      'cf-zarna': { done: 2, dayMode: 'full', targetOverride: 6 },
      'cf-mittal': 2,
    },
  },
  {
    dateKey: '2026-12-04',
    cells: {
      'cf-brijal': 6,
      'cf-darshana': 4,
      'cf-jashmeena': 0,
      'cf-jeel': 4,
      'cf-jignesh': 3,
      'cf-prachi': 8,
      'cf-shiv': 3,
      'cf-zarna': { done: 0, dayMode: 'half', targetOverride: 3 },
      'cf-mittal': 3,
    },
  },
  {
    dateKey: '2026-12-05',
    cells: {
      'cf-brijal': 2,
      'cf-darshana': 2,
      'cf-jashmeena': 3,
      'cf-jeel': 0,
      'cf-jignesh': 0,
      'cf-prachi': 4,
      'cf-shiv': 0,
      'cf-zarna': { done: 2, dayMode: 'half', targetOverride: 3 },
      'cf-mittal': { done: 2, dayMode: 'half', highlighted: true, targetOverride: 3 },
    },
  },
  // 2026-12-06: Sunday
  {
    dateKey: '2026-12-07',
    cells: {
      'cf-brijal': 1,
      'cf-darshana': 3,
      'cf-jashmeena': 1,
      'cf-jeel': 1,
      'cf-jignesh': 1,
      'cf-prachi': 2,
      'cf-shiv': 0,
      'cf-zarna': { done: 0, targetOverride: 4 },
      'cf-mittal': 3,
    },
  },
  {
    dateKey: '2026-12-08',
    cells: {
      'cf-brijal': 5,
      'cf-darshana': 6,
      'cf-jashmeena': 5,
      'cf-jeel': 'L',
      'cf-jignesh': 2,
      'cf-prachi': 4,
      'cf-shiv': 8,
      'cf-zarna': { done: 4, targetOverride: 4 },
      'cf-mittal': 4,
    },
  },
  {
    dateKey: '2026-12-09',
    cells: {
      'cf-brijal': 2,
      'cf-darshana': 2,
      'cf-jashmeena': 1,
      'cf-jeel': 'L',
      'cf-jignesh': 3,
      'cf-prachi': 1,
      'cf-shiv': 2,
      'cf-zarna': { done: 0, targetOverride: 4 },
      'cf-mittal': 2,
    },
  },
  {
    dateKey: '2026-12-10',
    cells: {
      'cf-brijal': 2,
      'cf-darshana': 6,
      'cf-jashmeena': 6,
      'cf-jeel': 'L',
      'cf-jignesh': 3,
      'cf-prachi': 3,
      'cf-shiv': 3,
      'cf-zarna': { done: 2, targetOverride: 2 },
      'cf-mittal': 4,
    },
  },
  {
    dateKey: '2026-12-11',
    cells: {
      'cf-brijal': 2,
      'cf-darshana': 4,
      'cf-jashmeena': 4,
      'cf-jeel': 0,
      'cf-jignesh': 'L',
      'cf-prachi': 4,
      'cf-shiv': 3,
      'cf-zarna': { done: 3, targetOverride: 4 },
      'cf-mittal': 3,
    },
  },
  // 2026-12-12: 2nd Saturday
  // 2026-12-13: Sunday
  {
    dateKey: '2026-12-14',
    cells: {
      'cf-brijal': 'L',
      'cf-darshana': 3,
      'cf-jashmeena': 3,
      'cf-jeel': 0,
      'cf-jignesh': 1,
      'cf-prachi': 3,
      'cf-shiv': 1,
      'cf-zarna': { done: 4, targetOverride: 4 },
      'cf-mittal': 6,
    },
  },
  {
    dateKey: '2026-12-15',
    cells: {
      'cf-brijal': 'L',
      'cf-darshana': 8,
      'cf-jashmeena': 2,
      'cf-jeel': 3,
      'cf-jignesh': 4,
      'cf-prachi': 3,
      'cf-shiv': 3,
      'cf-zarna': { done: 2, targetOverride: 4 },
      'cf-mittal': 2,
    },
  },
  {
    dateKey: '2026-12-16',
    cells: {
      'cf-brijal': 3,
      'cf-darshana': 3,
      'cf-jashmeena': 3,
      'cf-jeel': 2,
      'cf-jignesh': 3,
      'cf-prachi': 2,
      'cf-shiv': 1,
      'cf-zarna': { done: 1, dayMode: 'full', targetOverride: 6 },
      'cf-mittal': 1,
    },
  },
  {
    dateKey: '2026-12-17',
    cells: {
      'cf-brijal': 3,
      'cf-darshana': 1,
      'cf-jashmeena': 2,
      'cf-jeel': 3,
      'cf-jignesh': 2,
      'cf-prachi': 3,
      'cf-shiv': 'L',
      'cf-zarna': { done: 2, dayMode: 'half', targetOverride: 3 },
      'cf-mittal': 6,
    },
  },
  {
    dateKey: '2026-12-18',
    cells: {
      'cf-brijal': 3,
      'cf-darshana': 2,
      'cf-jashmeena': 2,
      'cf-jeel': 2,
      'cf-jignesh': 2,
      'cf-prachi': 'L',
      'cf-shiv': null,
      'cf-zarna': { done: 0, targetOverride: 4 },
      'cf-mittal': 6,
    },
  },
  {
    dateKey: '2026-12-19',
    cells: {
      'cf-brijal': 2,
      'cf-darshana': 2,
      'cf-jashmeena': 2,
      'cf-jeel': 3,
      'cf-jignesh': 1,
      'cf-prachi': 5,
      'cf-shiv': null,
      'cf-zarna': { done: 1, targetOverride: 4 },
      'cf-mittal': 2,
    },
  },
  // 2026-12-20: Sunday
  {
    dateKey: '2026-12-21',
    cells: {
      'cf-brijal': 6,
      'cf-darshana': 5,
      'cf-jashmeena': 0,
      'cf-jeel': 2,
      'cf-jignesh': 2,
      'cf-prachi': 6,
      'cf-shiv': 1,
      'cf-zarna': { done: 1, targetOverride: 4 },
      'cf-mittal': 'L',
    },
  },
  {
    dateKey: '2026-12-22',
    cells: {
      'cf-brijal': 4,
      'cf-darshana': 4,
      'cf-jashmeena': 3,
      'cf-jeel': 4,
      'cf-jignesh': 0,
      'cf-prachi': 5,
      'cf-shiv': 2,
      'cf-zarna': { done: 1, targetOverride: 4 },
      'cf-mittal': 1,
    },
  },
];

export interface CarryForwardConfigLite {
  fullDayTarget: number;
  halfDayTarget: number;
  leaveTarget: number;
  trackingStartDate: string;
  leaveCheckInEnabled: boolean;
}

export const DEFAULT_CARRY_FORWARD_CONFIG: CarryForwardConfigLite = {
  fullDayTarget: VALIDATION_LIMITS.DEFAULT_CF_FULL_DAY_TARGET,
  halfDayTarget: VALIDATION_LIMITS.DEFAULT_CF_HALF_DAY_TARGET,
  leaveTarget: VALIDATION_LIMITS.DEFAULT_CF_LEAVE_TARGET,
  trackingStartDate: VALIDATION_LIMITS.DEFAULT_CF_TRACKING_START,
  leaveCheckInEnabled: true,
};

export function normalizeNameKey(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ');
}

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKeyLocal(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function formatShortSheetDate(dateKey: string): string {
  const [yStr, mStr, dStr] = dateKey.split('-');
  const y = Number(yStr) % 100;
  const m = Math.max(1, Math.min(12, Number(mStr) || 1));
  const d = Number(dStr) || 1;
  return `${d}-${SHORT_MONTHS[m - 1]}-${String(y).padStart(2, '0')}`;
}

export function formatReadableDate(dateKey: string): string {
  const date = parseDateKeyLocal(dateKey);
  return date.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function buildCustomHolidayMap(
  customHolidays?: CarryForwardHoliday[]
): Map<string, string> {
  const map = new Map<string, string>();
  if (!Array.isArray(customHolidays)) return map;
  for (const h of customHolidays) {
    if (h?.dateKey && h?.label?.trim()) {
      map.set(h.dateKey.trim(), h.label.trim());
    }
  }
  return map;
}

export function getHolidayInfo(
  dateKey: string,
  customHolidayMap?: Map<string, string>
): {
  isHoliday: boolean;
  label: string | null;
  isCustom: boolean;
} {
  const customLabel = customHolidayMap?.get(dateKey);
  if (customLabel) {
    return {
      isHoliday: true,
      label: customLabel,
      isCustom: true,
    };
  }
  const date = parseDateKeyLocal(dateKey);
  if (!isStreakHoliday(date)) {
    return { isHoliday: false, label: null, isCustom: false };
  }
  return {
    isHoliday: true,
    label: date.getDay() === 0 ? 'Sunday' : 'Saturday',
    isCustom: false,
  };
}

export function eachDateKeyInRange(startKey: string, endKey: string): string[] {
  const result: string[] = [];
  if (startKey > endKey) return result;
  const cursor = parseDateKeyLocal(startKey);
  const end = parseDateKeyLocal(endKey);
  while (cursor.getTime() <= end.getTime()) {
    result.push(toLocalDateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return result;
}

export function findMatchingAccountIdForColumn(params: {
  matchKey: string;
  displayName: string;
  workspaceProfiles: WorkspaceProfile[];
  boardMembers: BoardMember[];
}): string {
  const key = normalizeNameKey(params.matchKey || params.displayName);
  if (!key) return '';

  for (const profile of params.workspaceProfiles) {
    const pNorm = normalizeNameKey(profile.name);
    const firstWord = pNorm.split(' ')[0] || '';
    if (pNorm === key || firstWord === key) {
      return profile.accountId;
    }
  }

  for (const member of params.boardMembers) {
    const accountId =
      member.linkedAccountId ||
      (member.id.startsWith('member-acct-') ? member.id.slice('member-'.length) : '');
    if (!accountId) continue;
    const mNorm = normalizeNameKey(member.name);
    const firstWord = mNorm.split(' ')[0] || '';
    if (mNorm === key || firstWord === key) {
      return accountId;
    }
  }

  return '';
}

export interface VisibleCarryForwardColumn {
  column: CarryForwardMember;
  resolvedAccountId: string;
  isAccountJoined: boolean;
}

export function getBoardMemberAccountId(member: BoardMember): string {
  return (
    member.linkedAccountId ||
    (member.id.startsWith('member-acct-') ? member.id.slice('member-'.length) : '')
  );
}

/**
 * Strict visibility rules:
 * - Logged out (!currentAccountId): sees NOTHING ([]).
 * - Off-board / deleted accounts: hidden even for admins (only active leaderboard members
 *   plus preloaded unjoined teammates who have not logged in yet are shown).
 * - Admin: sees all active leaderboard columns + unjoined preloaded recruiters.
 * - Signed-in teammate: sees ONLY their own column (if they are on the leaderboard).
 */
export function resolveVisibleCarryForwardMembers(params: {
  members: CarryForwardMember[];
  workspaceProfiles: WorkspaceProfile[];
  boardMembers: BoardMember[];
  isAdmin: boolean;
  currentAccountId: string | null;
}): VisibleCarryForwardColumn[] {
  if (!params.currentAccountId) return [];

  const boardAccountIds = new Set<string>();
  for (const m of params.boardMembers) {
    const aid = getBoardMemberAccountId(m);
    if (aid) boardAccountIds.add(aid);
  }

  const sorted = [...params.members].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.displayName.localeCompare(b.displayName);
  });

  const resolved: VisibleCarryForwardColumn[] = sorted
    .map((col) => {
      const directAccountId = (col.linkedAccountId || '').trim();
      const matchedAccountId =
        directAccountId ||
        findMatchingAccountIdForColumn({
          matchKey: col.matchKey,
          displayName: col.displayName,
          workspaceProfiles: [],
          boardMembers: params.boardMembers,
        });
      return {
        column: col,
        resolvedAccountId: matchedAccountId,
        isAccountJoined: Boolean(matchedAccountId),
      };
    })
    .filter((item) => {
      // Keep unjoined preloaded teammates who have not logged in yet.
      if (!item.resolvedAccountId) return true;
      // Hide anyone linked to an account that is removed from the leaderboard or deleted.
      return boardAccountIds.has(item.resolvedAccountId);
    });

  if (params.isAdmin) return resolved;
  return resolved.filter((item) => item.resolvedAccountId === params.currentAccountId);
}

/**
 * Returns Carry Forward columns linked to an account that is no longer on the leaderboard
 * (e.g. removed from board or account deleted). Never flags unjoined preloaded columns.
 */
export function findOrphanedCarryForwardColumns(params: {
  cfMembers: CarryForwardMember[];
  boardMembers: BoardMember[];
}): CarryForwardMember[] {
  const boardAccountIds = new Set<string>();
  for (const m of params.boardMembers) {
    const aid = getBoardMemberAccountId(m);
    if (aid) boardAccountIds.add(aid);
  }

  return params.cfMembers.filter((col) => {
    const aid = (col.linkedAccountId || '').trim();
    if (!aid) return false;
    return !boardAccountIds.has(aid);
  });
}

export interface MissingTeamMemberCandidate {
  accountId: string;
  displayName: string;
}

/**
 * Finds non-admin active leaderboard members who do not yet have a Carry Forward column.
 * Does NOT scan off-board workspaceProfiles so removed users are never re-added.
 */
export function findMissingTeamMembersForCarryForward(params: {
  cfMembers: CarryForwardMember[];
  workspaceProfiles: WorkspaceProfile[];
  boardMembers: BoardMember[];
}): MissingTeamMemberCandidate[] {
  const existingAccountIds = new Set<string>();
  const existingKeys = new Set<string>();

  for (const col of params.cfMembers) {
    if (col.linkedAccountId) existingAccountIds.add(col.linkedAccountId);
    const k = normalizeNameKey(col.matchKey || col.displayName);
    if (k) existingKeys.add(k);
    const firstWord = k.split(' ')[0];
    if (firstWord) existingKeys.add(firstWord);
  }

  const adminAccountIds = new Set<string>([ADMIN_ACCOUNT_ID]);
  for (const p of params.workspaceProfiles) {
    if (p.isAdmin === true) adminAccountIds.add(p.accountId);
  }
  for (const m of params.boardMembers) {
    if (m.isAdmin === true) {
      const aid = getBoardMemberAccountId(m);
      if (aid) adminAccountIds.add(aid);
    }
  }

  const missing: MissingTeamMemberCandidate[] = [];
  const seenAccounts = new Set<string>();

  const consider = (accountId: string, name: string) => {
    const cleanName = name.trim();
    if (!cleanName || !accountId) return;
    if (adminAccountIds.has(accountId)) return;
    if (existingAccountIds.has(accountId) || seenAccounts.has(accountId)) return;
    const norm = normalizeNameKey(cleanName);
    const firstWord = norm.split(' ')[0] || '';
    if (existingKeys.has(norm) || (firstWord && existingKeys.has(firstWord))) return;
    seenAccounts.add(accountId);
    existingKeys.add(norm);
    missing.push({ accountId, displayName: cleanName });
  };

  for (const m of params.boardMembers) {
    const aid = getBoardMemberAccountId(m);
    if (aid) consider(aid, m.name);
  }

  return missing;
}

export function findMatchingTempHalfDayRange(
  ranges: TempHalfDayRange[] | undefined,
  dateKey: string
): TempHalfDayRange | null {
  if (!Array.isArray(ranges) || ranges.length === 0) return null;
  for (const r of ranges) {
    if (r.startDate && r.endDate && dateKey >= r.startDate && dateKey <= r.endDate) {
      return r;
    }
  }
  return null;
}

export type ResolvedScheduleKind =
  | 'holiday'
  | 'leave'
  | 'temp_half'
  | 'perm_half'
  | 'full'
  | 'custom';

export interface ResolvedDayTarget {
  kind: ResolvedScheduleKind;
  target: number;
  isTempHalfDay: boolean;
  isHalfDay: boolean;
  label: string;
}

export function resolveConfig(
  settings: Partial<CarryForwardSettings> | CarryForwardConfigLite | null
): CarryForwardConfigLite {
  const isLegacySettings = Boolean(
    settings &&
      'carryOverYearEnd' in settings &&
      settings.carryOverYearEnd !== undefined
  );
  const rawLeaveTarget =
    typeof settings?.leaveTarget === 'number' && settings.leaveTarget >= 0
      ? settings.leaveTarget
      : DEFAULT_CARRY_FORWARD_CONFIG.leaveTarget;
  const leaveTarget =
    isLegacySettings && rawLeaveTarget === 6
      ? DEFAULT_CARRY_FORWARD_CONFIG.leaveTarget
      : rawLeaveTarget;

  return {
    fullDayTarget:
      typeof settings?.fullDayTarget === 'number' && settings.fullDayTarget >= 0
        ? settings.fullDayTarget
        : DEFAULT_CARRY_FORWARD_CONFIG.fullDayTarget,
    halfDayTarget:
      typeof settings?.halfDayTarget === 'number' && settings.halfDayTarget >= 0
        ? settings.halfDayTarget
        : DEFAULT_CARRY_FORWARD_CONFIG.halfDayTarget,
    leaveTarget,
    trackingStartDate:
      settings?.trackingStartDate || DEFAULT_CARRY_FORWARD_CONFIG.trackingStartDate,
    leaveCheckInEnabled:
      typeof settings?.leaveCheckInEnabled === 'boolean'
        ? settings.leaveCheckInEnabled
        : DEFAULT_CARRY_FORWARD_CONFIG.leaveCheckInEnabled,
  };
}

/**
 * Layered schedule precedence:
 * 1. Holiday (Sunday / 2nd & 4th Saturday) -> 0
 * 2. Entry Leave -> targetOverride >= 0 ? targetOverride : leaveTarget (default 0)
 * 3. Entry explicit targetOverride >= 0 -> custom / half / full override
 * 4. Entry dayMode ('half' -> halfDayTarget, 'full' -> fullDayTarget)
 * 5. Temp Half-Day range covering dateKey -> halfDayTarget
 * 6. Member customDailyTarget >= 0
 * 7. Member permanent scheduleMode ('half' -> halfDayTarget, 'full' -> fullDayTarget)
 */
export function resolveDayTarget(params: {
  dateKey: string;
  member: CarryForwardMember;
  entry: CarryForwardEntry | null;
  config: CarryForwardConfigLite;
  isHoliday?: boolean;
}): ResolvedDayTarget {
  const holiday = params.isHoliday ?? getHolidayInfo(params.dateKey).isHoliday;
  if (holiday) {
    return {
      kind: 'holiday',
      target: 0,
      isTempHalfDay: false,
      isHalfDay: false,
      label: 'Holiday',
    };
  }

  const { entry, member, config } = params;

  if (entry?.status === 'leave') {
    const target = entry.targetOverride >= 0 ? entry.targetOverride : config.leaveTarget;
    return {
      kind: 'leave',
      target,
      isTempHalfDay: false,
      isHalfDay: false,
      label: 'Leave',
    };
  }

  if (entry && entry.targetOverride >= 0) {
    if (entry.dayMode === 'half') {
      return {
        kind: 'temp_half',
        target: entry.targetOverride,
        isTempHalfDay: true,
        isHalfDay: true,
        label: 'Half Day',
      };
    }
    if (entry.dayMode === 'full') {
      return {
        kind: 'full',
        target: entry.targetOverride,
        isTempHalfDay: false,
        isHalfDay: false,
        label: 'Full Day',
      };
    }
    return {
      kind: 'custom',
      target: entry.targetOverride,
      isTempHalfDay: false,
      isHalfDay: false,
      label: `Target ${entry.targetOverride}`,
    };
  }

  if (entry?.dayMode === 'half') {
    return {
      kind: 'temp_half',
      target: config.halfDayTarget,
      isTempHalfDay: true,
      isHalfDay: true,
      label: 'Half Day',
    };
  }

  if (entry?.dayMode === 'full') {
    return {
      kind: 'full',
      target: config.fullDayTarget,
      isTempHalfDay: false,
      isHalfDay: false,
      label: 'Full Day',
    };
  }

  const activeRange = findMatchingTempHalfDayRange(member.tempHalfDayRanges, params.dateKey);
  if (activeRange) {
    return {
      kind: 'temp_half',
      target: config.halfDayTarget,
      isTempHalfDay: true,
      isHalfDay: true,
      label: activeRange.note ? `Temp HD · ${activeRange.note}` : 'Temp Half Day',
    };
  }

  if (typeof member.customDailyTarget === 'number' && member.customDailyTarget >= 0) {
    return {
      kind: 'custom',
      target: member.customDailyTarget,
      isTempHalfDay: false,
      isHalfDay: member.customDailyTarget === config.halfDayTarget,
      label: `Custom ${member.customDailyTarget}`,
    };
  }

  if (member.scheduleMode === 'half') {
    return {
      kind: 'perm_half',
      target: config.halfDayTarget,
      isTempHalfDay: false,
      isHalfDay: true,
      label: 'Half Day',
    };
  }

  return {
    kind: 'full',
    target: config.fullDayTarget,
    isTempHalfDay: false,
    isHalfDay: false,
    label: 'Full Day',
  };
}

export interface ComputedSheetCell {
  columnId: string;
  dateKey: string;
  entry: CarryForwardEntry | null;
  status: 'logged' | 'leave' | 'pending' | 'missed' | 'holiday' | 'untracked' | 'future';
  schedule: ResolvedDayTarget;
  doneDisplay: string;
  carryForwardDisplay: string;
  doneValue: number | null;
  effectiveTarget: number;
  dailyShortfall: number | null;
  highlighted: boolean;
}

export interface ComputedSheetRow {
  dateKey: string;
  dateLabel: string;
  isHoliday: boolean;
  holidayLabel: string | null;
  isCustomHoliday: boolean;
  cellsByColumnId: Record<string, ComputedSheetCell>;
}

export interface MemberPeriodSummary {
  columnId: string;
  totalDone: number;
  totalShortfall: number;
  totalTarget: number;
  leaveDays: number;
  loggedDays: number;
  halfDays: number;
  missedDays: number;
}

export interface CarryForwardComputation {
  rows: ComputedSheetRow[];
  summariesByColumnId: Record<string, MemberPeriodSummary>;
}

/**
 * Daily shortfall Carry Forward computation matching the user's Excel sheet:
 * Each working day's carry forward = max(0, effectiveTarget - doneCount).
 */
export function computeCarryForwardSheet(params: {
  year: number;
  monthFilter: number | 'all';
  columns: CarryForwardMember[];
  entries: CarryForwardEntry[];
  settings: Partial<CarryForwardSettings> | CarryForwardConfigLite | null;
  customHolidays?: CarryForwardHoliday[];
  todayDateKey?: string;
}): CarryForwardComputation {
  const todayKey = params.todayDateKey || toLocalDateKey(new Date());
  const config = resolveConfig(params.settings);
  const customHolidayMap = buildCustomHolidayMap(params.customHolidays);

  const entryMap = new Map<string, CarryForwardEntry>();
  for (const e of params.entries) {
    entryMap.set(`${e.dateKey}__${e.columnId}`, e);
  }

  const summaries: Record<string, MemberPeriodSummary> = {};
  for (const col of params.columns) {
    summaries[col.columnId] = {
      columnId: col.columnId,
      totalDone: 0,
      totalShortfall: 0,
      totalTarget: 0,
      leaveDays: 0,
      loggedDays: 0,
      halfDays: 0,
      missedDays: 0,
    };
  }

  const rangeStart =
    params.monthFilter === 'all'
      ? `${params.year}-01-01`
      : `${params.year}-${String(params.monthFilter).padStart(2, '0')}-01`;

  const rangeEndDate =
    params.monthFilter === 'all'
      ? new Date(params.year, 11, 31)
      : new Date(params.year, params.monthFilter, 0);
  const rangeEnd = toLocalDateKey(rangeEndDate);

  const rows: ComputedSheetRow[] = [];

  for (const dateKey of eachDateKeyInRange(rangeStart, rangeEnd)) {
    const { isHoliday, label: holidayLabel, isCustom: isCustomHoliday } = getHolidayInfo(
      dateKey,
      customHolidayMap
    );
    const cellsByColumnId: Record<string, ComputedSheetCell> = {};

    for (const col of params.columns) {
      const colStart = col.trackingStartDate || config.trackingStartDate;
      const entry = entryMap.get(`${dateKey}__${col.columnId}`) || null;
      const schedule = resolveDayTarget({
        dateKey,
        member: col,
        entry,
        config,
        isHoliday,
      });

      let cell: ComputedSheetCell;

      if (isHoliday) {
        cell = {
          columnId: col.columnId,
          dateKey,
          entry,
          status: 'holiday',
          schedule,
          doneDisplay: holidayLabel || 'Holiday',
          carryForwardDisplay: '',
          doneValue: null,
          effectiveTarget: 0,
          dailyShortfall: 0,
          highlighted: false,
        };
      } else if (dateKey < colStart && !entry) {
        cell = {
          columnId: col.columnId,
          dateKey,
          entry: null,
          status: 'untracked',
          schedule,
          doneDisplay: '—',
          carryForwardDisplay: '—',
          doneValue: null,
          effectiveTarget: 0,
          dailyShortfall: null,
          highlighted: false,
        };
      } else if (entry?.status === 'leave') {
        const leaveShortfall = Math.max(0, schedule.target);
        summaries[col.columnId].leaveDays += 1;
        summaries[col.columnId].totalTarget += schedule.target;
        summaries[col.columnId].totalShortfall += leaveShortfall;

        cell = {
          columnId: col.columnId,
          dateKey,
          entry,
          status: 'leave',
          schedule,
          doneDisplay: 'L',
          carryForwardDisplay: schedule.target > 0 ? String(schedule.target) : 'L',
          doneValue: null,
          effectiveTarget: schedule.target,
          dailyShortfall: leaveShortfall,
          highlighted: Boolean(entry.highlighted),
        };
      } else if (entry?.status === 'logged') {
        const done = Math.max(0, entry.doneCount);
        const shortfall = Math.max(0, schedule.target - done);
        summaries[col.columnId].loggedDays += 1;
        summaries[col.columnId].totalDone += done;
        summaries[col.columnId].totalTarget += schedule.target;
        summaries[col.columnId].totalShortfall += shortfall;
        if (schedule.isHalfDay) {
          summaries[col.columnId].halfDays += 1;
        }

        cell = {
          columnId: col.columnId,
          dateKey,
          entry,
          status: 'logged',
          schedule,
          doneDisplay: String(done),
          carryForwardDisplay: String(shortfall),
          doneValue: done,
          effectiveTarget: schedule.target,
          dailyShortfall: shortfall,
          highlighted: Boolean(entry.highlighted || schedule.isTempHalfDay),
        };
      } else if (dateKey > todayKey) {
        cell = {
          columnId: col.columnId,
          dateKey,
          entry: null,
          status: 'future',
          schedule,
          doneDisplay: '',
          carryForwardDisplay: '',
          doneValue: null,
          effectiveTarget: schedule.target,
          dailyShortfall: null,
          highlighted: schedule.isTempHalfDay,
        };
      } else if (dateKey === todayKey) {
        cell = {
          columnId: col.columnId,
          dateKey,
          entry: null,
          status: 'pending',
          schedule,
          doneDisplay: '',
          carryForwardDisplay: '',
          doneValue: null,
          effectiveTarget: schedule.target,
          dailyShortfall: null,
          highlighted: schedule.isTempHalfDay,
        };
      } else {
        // Past working day with no entry (like Shiv Dec 18 & Dec 19 in screenshot)
        summaries[col.columnId].missedDays += 1;
        cell = {
          columnId: col.columnId,
          dateKey,
          entry: null,
          status: 'missed',
          schedule,
          doneDisplay: '',
          carryForwardDisplay: '',
          doneValue: null,
          effectiveTarget: schedule.target,
          dailyShortfall: null,
          highlighted: schedule.isTempHalfDay,
        };
      }

      cellsByColumnId[col.columnId] = cell;
    }

    rows.push({
      dateKey,
      dateLabel: formatShortSheetDate(dateKey),
      isHoliday,
      holidayLabel,
      isCustomHoliday,
      cellsByColumnId,
    });
  }

  return { rows, summariesByColumnId: summaries };
}

export interface LiveTodayRecruiterRow {
  columnId: string;
  displayName: string;
  resolvedAccountId: string;
  isAccountJoined: boolean;
  status: 'logged' | 'leave' | 'pending' | 'holiday' | 'untracked';
  schedule: ResolvedDayTarget;
  doneCount: number;
  effectiveTarget: number;
  remaining: number;
  isMet: boolean;
  highlighted: boolean;
  source: CarryForwardEntrySource | null;
  note: string;
}

export interface LiveTodaySummary {
  dateKey: string;
  dateLabel: string;
  isHoliday: boolean;
  holidayLabel: string | null;
  teamActual: number;
  teamTarget: number;
  remaining: number;
  completionPct: number;
  counts: {
    total: number;
    fullDay: number;
    halfDay: number;
    leave: number;
    logged: number;
    pending: number;
    met: number;
  };
  rows: LiveTodayRecruiterRow[];
}

/**
 * Always evaluates today's actual date independently of the sheet's Year/Month filter.
 * Uses existing in-memory live subscriptions — zero extra Firestore reads.
 */
export function computeLiveTodaySummary(params: {
  todayDateKey?: string;
  visibleColumns: VisibleCarryForwardColumn[];
  entries: CarryForwardEntry[];
  settings: Partial<CarryForwardSettings> | CarryForwardConfigLite | null;
  customHolidays?: CarryForwardHoliday[];
}): LiveTodaySummary {
  const dateKey = params.todayDateKey || toLocalDateKey(new Date());
  const config = resolveConfig(params.settings);
  const customHolidayMap = buildCustomHolidayMap(params.customHolidays);
  const { isHoliday, label: holidayLabel } = getHolidayInfo(dateKey, customHolidayMap);

  const todayEntryByCol = new Map<string, CarryForwardEntry>();
  for (const e of params.entries) {
    if (e.dateKey === dateKey) {
      todayEntryByCol.set(e.columnId, e);
    }
  }

  let teamActual = 0;
  let teamTarget = 0;
  let fullDay = 0;
  let halfDay = 0;
  let leave = 0;
  let logged = 0;
  let pending = 0;
  let met = 0;

  const rows: LiveTodayRecruiterRow[] = params.visibleColumns.map((item) => {
    const col = item.column;
    const entry = todayEntryByCol.get(col.columnId) || null;
    const colStart = col.trackingStartDate || config.trackingStartDate;
    const schedule = resolveDayTarget({
      dateKey,
      member: col,
      entry,
      config,
      isHoliday,
    });

    if (isHoliday) {
      return {
        columnId: col.columnId,
        displayName: col.displayName,
        resolvedAccountId: item.resolvedAccountId,
        isAccountJoined: item.isAccountJoined,
        status: 'holiday',
        schedule,
        doneCount: 0,
        effectiveTarget: 0,
        remaining: 0,
        isMet: true,
        highlighted: false,
        source: null,
        note: '',
      };
    }

    if (dateKey < colStart && !entry) {
      return {
        columnId: col.columnId,
        displayName: col.displayName,
        resolvedAccountId: item.resolvedAccountId,
        isAccountJoined: item.isAccountJoined,
        status: 'untracked',
        schedule,
        doneCount: 0,
        effectiveTarget: 0,
        remaining: 0,
        isMet: true,
        highlighted: false,
        source: null,
        note: '',
      };
    }

    if (entry?.status === 'leave') {
      leave += 1;
      teamTarget += schedule.target;
      return {
        columnId: col.columnId,
        displayName: col.displayName,
        resolvedAccountId: item.resolvedAccountId,
        isAccountJoined: item.isAccountJoined,
        status: 'leave',
        schedule,
        doneCount: 0,
        effectiveTarget: schedule.target,
        remaining: Math.max(0, schedule.target),
        isMet: schedule.target === 0,
        highlighted: Boolean(entry.highlighted),
        source: entry.source,
        note: entry.note,
      };
    }

    if (schedule.isHalfDay) {
      halfDay += 1;
    } else {
      fullDay += 1;
    }

    const doneCount = entry?.status === 'logged' ? Math.max(0, entry.doneCount) : 0;
    const remaining = Math.max(0, schedule.target - doneCount);
    const isMet = doneCount >= schedule.target && schedule.target > 0;

    teamActual += doneCount;
    teamTarget += schedule.target;

    if (entry?.status === 'logged') {
      logged += 1;
      if (isMet || schedule.target === 0) met += 1;
    } else {
      pending += 1;
    }

    return {
      columnId: col.columnId,
      displayName: col.displayName,
      resolvedAccountId: item.resolvedAccountId,
      isAccountJoined: item.isAccountJoined,
      status: entry?.status === 'logged' ? 'logged' : 'pending',
      schedule,
      doneCount,
      effectiveTarget: schedule.target,
      remaining,
      isMet,
      highlighted: Boolean(entry?.highlighted || schedule.isTempHalfDay),
      source: entry?.source || null,
      note: entry?.note || '',
    };
  });

  const remaining = Math.max(0, teamTarget - teamActual);
  const completionPct =
    teamTarget > 0 ? Math.min(100, Math.round((teamActual / teamTarget) * 100)) : 0;

  return {
    dateKey,
    dateLabel: formatReadableDate(dateKey),
    isHoliday,
    holidayLabel,
    teamActual,
    teamTarget,
    remaining,
    completionPct,
    counts: {
      total: params.visibleColumns.length,
      fullDay,
      halfDay,
      leave,
      logged,
      pending,
      met,
    },
    rows,
  };
}

export interface MissedWorkingDay {
  dateKey: string;
  dateLabel: string;
  defaultTarget: number;
  isTempHalfDay: boolean;
  defaultMode: 'full' | 'half';
}

/**
 * Detects blank past working days (excluding Sundays & 2nd/4th Saturdays)
 * strictly before todayDateKey for a returning recruiter's own column.
 */
export function detectMissedWorkingDays(params: {
  member: CarryForwardMember;
  entries: CarryForwardEntry[];
  settings: Partial<CarryForwardSettings> | CarryForwardConfigLite | null;
  customHolidays?: CarryForwardHoliday[];
  todayDateKey?: string;
  maxDays?: number;
}): MissedWorkingDay[] {
  const todayKey = params.todayDateKey || toLocalDateKey(new Date());
  const config = resolveConfig(params.settings);
  const customHolidayMap = buildCustomHolidayMap(params.customHolidays);
  const startKey =
    params.member.trackingStartDate && params.member.trackingStartDate > config.trackingStartDate
      ? params.member.trackingStartDate
      : config.trackingStartDate;

  const yesterdayDate = parseDateKeyLocal(todayKey);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterdayDate);

  if (startKey > yesterdayKey) return [];

  const loggedDates = new Set(
    params.entries
      .filter((e) => e.columnId === params.member.columnId)
      .map((e) => e.dateKey)
  );

  const missed: MissedWorkingDay[] = [];
  for (const dateKey of eachDateKeyInRange(startKey, yesterdayKey)) {
    const { isHoliday } = getHolidayInfo(dateKey, customHolidayMap);
    if (isHoliday) continue;
    if (loggedDates.has(dateKey)) continue;

    const schedule = resolveDayTarget({
      dateKey,
      member: params.member,
      entry: null,
      config,
      isHoliday: false,
    });

    missed.push({
      dateKey,
      dateLabel: formatReadableDate(dateKey),
      defaultTarget: schedule.target,
      isTempHalfDay: schedule.isTempHalfDay,
      defaultMode: schedule.isHalfDay ? 'half' : 'full',
    });
  }

  const max = params.maxDays ?? 14;
  if (missed.length > max) {
    return missed.slice(missed.length - max);
  }
  return missed;
}

/**
 * Returns recent past working dates (before today) where no recruiter has any entry logged yet.
 * Useful for admins to spot gaps like Dec 23–24 after a Dec 22 preload.
 */
export function getMissingPastWorkingDatesSummary(params: {
  entries: CarryForwardEntry[];
  settings: Partial<CarryForwardSettings> | CarryForwardConfigLite | null;
  customHolidays?: CarryForwardHoliday[];
  todayDateKey?: string;
  lookbackDays?: number;
}): string[] {
  const todayKey = params.todayDateKey || toLocalDateKey(new Date());
  const config = resolveConfig(params.settings);
  const customHolidayMap = buildCustomHolidayMap(params.customHolidays);

  const yesterday = parseDateKeyLocal(todayKey);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday);

  if (config.trackingStartDate > yesterdayKey) return [];

  const lookbackStartDate = parseDateKeyLocal(yesterdayKey);
  lookbackStartDate.setDate(lookbackStartDate.getDate() - ((params.lookbackDays ?? 14) - 1));
  const lookbackStartKey = toLocalDateKey(lookbackStartDate);
  const startKey =
    config.trackingStartDate > lookbackStartKey ? config.trackingStartDate : lookbackStartKey;

  const datesWithAnyEntry = new Set(params.entries.map((e) => e.dateKey));
  const gaps: string[] = [];
  for (const dateKey of eachDateKeyInRange(startKey, yesterdayKey)) {
    if (getHolidayInfo(dateKey, customHolidayMap).isHoliday) continue;
    if (!datesWithAnyEntry.has(dateKey)) {
      gaps.push(dateKey);
    }
  }
  return gaps;
}

function escapeCsvCell(raw: string): string {
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(raw);
  const safe = needsFormulaGuard ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCarryForwardCsv(params: {
  columns: CarryForwardMember[];
  rows: ComputedSheetRow[];
}): string {
  const header: string[] = ['Date'];
  for (const col of params.columns) {
    header.push(col.displayName);
    header.push(`Carry forward ${col.displayName}`);
  }

  const lines: string[] = [header.map(escapeCsvCell).join(',')];

  for (const row of params.rows) {
    if (row.isHoliday) {
      const cells = [row.dateLabel, row.holidayLabel || 'Holiday'];
      while (cells.length < header.length) cells.push('');
      lines.push(cells.map(escapeCsvCell).join(','));
      continue;
    }

    const cells: string[] = [row.dateLabel];
    for (const col of params.columns) {
      const cell = row.cellsByColumnId[col.columnId];
      cells.push(cell?.doneDisplay ?? '');
      cells.push(cell?.carryForwardDisplay ?? '');
    }
    lines.push(cells.map(escapeCsvCell).join(','));
  }

  return lines.join('\n');
}

/**
 * Generates a clean, WhatsApp-ready daily CV status summary from LiveTodaySummary.
 */
export function buildWhatsAppDailySummary(
  liveToday: LiveTodaySummary,
  sheetUrl?: string
): string {
  const header = `*RK HR Daily CV Update — ${liveToday.dateLabel}*`;

  if (liveToday.isHoliday) {
    return `${header}\nToday is a holiday (${liveToday.holidayLabel || 'Holiday'}). No CV target today.`;
  }

  const lines: string[] = [
    header,
    `Team Progress: *${liveToday.teamActual} / ${liveToday.teamTarget} CVs* (${liveToday.completionPct}% complete · ${liveToday.remaining} left)`,
  ];

  const pendingRows = liveToday.rows.filter((r) => r.status === 'pending');
  const inProgressRows = liveToday.rows.filter(
    (r) => r.status === 'logged' && !r.isMet && r.effectiveTarget > 0
  );
  const completedRows = liveToday.rows.filter(
    (r) => r.status === 'logged' && (r.isMet || r.effectiveTarget === 0)
  );
  const leaveRows = liveToday.rows.filter((r) => r.status === 'leave');

  if (pendingRows.length > 0) {
    lines.push('');
    lines.push(`*Pending update (${pendingRows.length}):*`);
    for (const r of pendingRows) {
      const modeTag = r.schedule.isHalfDay ? ' (Half Day)' : '';
      lines.push(`- ${r.displayName}${modeTag}: 0/${r.effectiveTarget} CVs`);
    }
  }

  if (inProgressRows.length > 0) {
    lines.push('');
    lines.push(`*In progress (${inProgressRows.length}):*`);
    for (const r of inProgressRows) {
      lines.push(`- ${r.displayName}: ${r.doneCount}/${r.effectiveTarget} CVs (${r.remaining} left)`);
    }
  }

  if (completedRows.length > 0) {
    lines.push('');
    lines.push(
      `*Target met (${completedRows.length}):* ${completedRows
        .map((r) => `${r.displayName} (${r.doneCount}/${r.effectiveTarget})`)
        .join(', ')}`
    );
  }

  if (leaveRows.length > 0) {
    lines.push('');
    lines.push(
      `*On Leave (${leaveRows.length}):* ${leaveRows.map((r) => r.displayName).join(', ')}`
    );
  }

  const cleanUrl = sheetUrl?.trim();
  if (pendingRows.length > 0) {
    lines.push('');
    lines.push('Please update your CVs in the Carry Forward sheet before end of day.');
    if (cleanUrl) {
      lines.push(cleanUrl);
    }
  } else if (inProgressRows.length > 0 && cleanUrl) {
    lines.push('');
    lines.push(`Open Carry Forward: ${cleanUrl}`);
  }

  return lines.join('\n');
}

/**
 * Generates a short WhatsApp reminder listing unlogged past working dates.
 */
export function buildWhatsAppMissingDatesSummary(
  missingDateKeys: string[],
  sheetUrl?: string
): string {
  if (missingDateKeys.length === 0) return '';
  const labels = missingDateKeys.map(formatShortSheetDate).join(', ');
  const base = `*RK HR Carry Forward Reminder*\nUnlogged working ${missingDateKeys.length === 1 ? 'date' : 'dates'}: *${labels}*\nPlease open the Carry Forward tab and log your CVs or mark Leave (L).`;
  const cleanUrl = sheetUrl?.trim();
  return cleanUrl ? `${base}\n${cleanUrl}` : base;
}

export type MatrixNavDirection = 'up' | 'down' | 'left' | 'right';

export interface MatrixCellCoords {
  dateKey: string;
  columnId: string;
}

export interface DayFillProgress {
  loggedCount: number;
  leaveCount: number;
  pendingCount: number;
  totalTrackable: number;
  isComplete: boolean;
  rowDone: number;
  rowTarget: number;
  /** Completion ratio of filled entries (logged + leave) / totalTrackable in [0, 1]. */
  ratio: number;
}

export interface CopyPreviousDayDraftItem {
  columnId: string;
  status: 'logged' | 'leave';
  dayMode: CarryForwardDayMode;
  doneCount: number;
}

export interface MatchTargetDraftItem {
  columnId: string;
  doneCount: number;
}

export interface FillDateDraftValue {
  status: 'logged' | 'leave';
  dayMode: CarryForwardDayMode;
  doneStr: string;
}

export interface FillDateImpactPreview {
  currentDone: number;
  projectedDone: number;
  deltaDone: number;
  currentShortfall: number;
  projectedShortfall: number;
  deltaShortfall: number;
  totalTarget: number;
  remaining: number;
  projectedPct: number;
  /** Count of trackable recruiters accounted for after commit (logged + leave). */
  completeCount: number;
}

/**
 * Target-aware quick-entry preset chips: sorted unique ascending integers,
 * always containing 0 and rounded target (when > 0), capped at <= 8 items.
 */
export function buildQuickPresets(target: number): number[] {
  const safeTarget =
    typeof target === 'number' && Number.isFinite(target)
      ? Math.max(0, Math.round(target))
      : 0;
  if (safeTarget === 0) return [0];
  if (safeTarget <= 7) {
    return Array.from({ length: safeTarget + 1 }, (_, i) => i);
  }
  const step = Math.ceil(safeTarget / 6);
  const chips: number[] = [];
  for (let v = 0; v < safeTarget; v += step) {
    chips.push(v);
  }
  chips.push(safeTarget);
  return chips;
}

/**
 * Moves focus within the carry-forward matrix while skipping holiday rows
 * and clamping cleanly to row/column bounds.
 */
export function findNextEditableCell(
  rows: ReadonlyArray<Pick<ComputedSheetRow, 'dateKey' | 'isHoliday'>>,
  columns: ReadonlyArray<Pick<CarryForwardMember, 'columnId'>>,
  current: MatrixCellCoords,
  dir: MatrixNavDirection
): MatrixCellCoords | null {
  const editableRows = rows.filter((r) => !r.isHoliday);
  if (editableRows.length === 0 || columns.length === 0) return null;

  const rowIdx = editableRows.findIndex((r) => r.dateKey === current.dateKey);
  const colIdx = columns.findIndex((c) => c.columnId === current.columnId);
  if (rowIdx === -1 || colIdx === -1) return null;

  if (dir === 'up') {
    return { dateKey: editableRows[Math.max(0, rowIdx - 1)].dateKey, columnId: columns[colIdx].columnId };
  }
  if (dir === 'down') {
    return {
      dateKey: editableRows[Math.min(editableRows.length - 1, rowIdx + 1)].dateKey,
      columnId: columns[colIdx].columnId,
    };
  }
  if (dir === 'left') {
    return { dateKey: editableRows[rowIdx].dateKey, columnId: columns[Math.max(0, colIdx - 1)].columnId };
  }
  return {
    dateKey: editableRows[rowIdx].dateKey,
    columnId: columns[Math.min(columns.length - 1, colIdx + 1)].columnId,
  };
}

/**
 * Summarizes fill progress and totals for a single sheet row across visible columns.
 */
export function computeDayFillProgress(
  row: ComputedSheetRow,
  columns: ReadonlyArray<Pick<CarryForwardMember, 'columnId'>>
): DayFillProgress {
  if (row.isHoliday || columns.length === 0) {
    return {
      loggedCount: 0,
      leaveCount: 0,
      pendingCount: 0,
      totalTrackable: 0,
      isComplete: false,
      rowDone: 0,
      rowTarget: 0,
      ratio: 0,
    };
  }

  let loggedCount = 0;
  let leaveCount = 0;
  let pendingCount = 0;
  let totalTrackable = 0;
  let rowDone = 0;
  let rowTarget = 0;

  for (const col of columns) {
    const cell = row.cellsByColumnId[col.columnId];
    if (!cell || cell.status === 'holiday' || cell.status === 'untracked') continue;
    totalTrackable += 1;
    rowTarget += cell.effectiveTarget;
    if (cell.status === 'logged') {
      loggedCount += 1;
      rowDone += Math.max(0, cell.doneValue ?? 0);
    } else if (cell.status === 'leave') {
      leaveCount += 1;
    } else {
      pendingCount += 1;
    }
  }

  return {
    loggedCount,
    leaveCount,
    pendingCount,
    totalTrackable,
    isComplete: totalTrackable > 0 && pendingCount === 0,
    rowDone,
    rowTarget,
    ratio: totalTrackable > 0 ? Math.min(1, (loggedCount + leaveCount) / totalTrackable) : 0,
  };
}

/**
 * Copies logged/leave entries from the latest working non-holiday row strictly
 * before targetDateKey that contains at least one recorded entry.
 */
export function buildCopyPreviousDayDraft(
  rows: ReadonlyArray<ComputedSheetRow>,
  targetDateKey: string,
  columns: ReadonlyArray<Pick<CarryForwardMember, 'columnId'>>
): CopyPreviousDayDraftItem[] {
  if (columns.length === 0) return [];
  const targetRow = rows.find((r) => r.dateKey === targetDateKey);
  if (targetRow?.isHoliday) return [];

  const candidates = rows
    .filter((r) => !r.isHoliday && r.dateKey < targetDateKey)
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey));

  for (const row of candidates) {
    const draft: CopyPreviousDayDraftItem[] = [];
    for (const col of columns) {
      const cell = row.cellsByColumnId[col.columnId];
      if (!cell) continue;
      if (cell.status === 'leave') {
        draft.push({
          columnId: col.columnId,
          status: 'leave',
          dayMode: cell.entry?.dayMode ?? 'auto',
          doneCount: 0,
        });
      } else if (cell.status === 'logged') {
        draft.push({
          columnId: col.columnId,
          status: 'logged',
          dayMode: cell.entry?.dayMode ?? 'auto',
          doneCount: Math.max(0, cell.doneValue ?? cell.entry?.doneCount ?? 0),
        });
      }
    }
    if (draft.length > 0) return draft;
  }

  return [];
}

/**
 * Generates target-matching doneCount drafts ONLY for blank, non-leave, eligible
 * cells on a working date. Never overwrites existing logged or leave entries.
 */
export function buildMatchTargetDraft(
  targetDateKey: string,
  columns: ReadonlyArray<CarryForwardMember>,
  entries: ReadonlyArray<CarryForwardEntry>,
  config: Partial<CarryForwardSettings> | CarryForwardConfigLite | null,
  holidayMap?: Map<string, string>
): MatchTargetDraftItem[] {
  if (columns.length === 0 || getHolidayInfo(targetDateKey, holidayMap).isHoliday) {
    return [];
  }
  const resolvedConfig = resolveConfig(config);
  const entryByCol = new Map<string, CarryForwardEntry>();
  for (const e of entries) {
    if (e.dateKey === targetDateKey) {
      entryByCol.set(e.columnId, e);
    }
  }

  const draft: MatchTargetDraftItem[] = [];
  for (const col of columns) {
    const existing = entryByCol.get(col.columnId) || null;
    if (existing?.status === 'logged' || existing?.status === 'leave') continue;
    const colStart = col.trackingStartDate || resolvedConfig.trackingStartDate;
    if (targetDateKey < colStart) continue;
    const schedule = resolveDayTarget({
      dateKey: targetDateKey,
      member: col,
      entry: existing,
      config: resolvedConfig,
      isHoliday: false,
    });
    draft.push({
      columnId: col.columnId,
      doneCount: Math.max(0, schedule.target),
    });
  }
  return draft;
}

function buildSimulatedEntry(
  targetDateKey: string,
  member: CarryForwardMember,
  existing: CarryForwardEntry | null,
  status: 'logged' | 'leave',
  dayMode: CarryForwardDayMode,
  doneCount: number
): CarryForwardEntry {
  return {
    entryId: existing?.entryId ?? `${targetDateKey}__${member.columnId}`,
    boardId: existing?.boardId ?? member.boardId,
    dateKey: targetDateKey,
    columnId: member.columnId,
    status,
    dayMode,
    doneCount,
    targetOverride: existing?.targetOverride ?? -1,
    highlighted: existing?.highlighted ?? false,
    source: existing?.source ?? 'admin',
    note: existing?.note ?? '',
    updatedByAccountId: existing?.updatedByAccountId ?? '',
    isShared: true,
    createdAt: existing?.createdAt as CarryForwardEntry['createdAt'],
    updatedAt: existing?.updatedAt as CarryForwardEntry['updatedAt'],
  };
}

/**
 * Pure non-compounding daily delta preview for the Fill Date modal before commit.
 */
export function computeFillDateImpactPreview(params: {
  rows: ReadonlyArray<ComputedSheetRow>;
  targetDateKey: string;
  columns: ReadonlyArray<CarryForwardMember>;
  draftValues: Readonly<Record<string, FillDateDraftValue | undefined>>;
  config: Partial<CarryForwardSettings> | CarryForwardConfigLite | null;
  holidayMap?: Map<string, string>;
}): FillDateImpactPreview {
  const { rows, targetDateKey, columns, draftValues, config, holidayMap } = params;
  if (columns.length === 0 || getHolidayInfo(targetDateKey, holidayMap).isHoliday) {
    return {
      currentDone: 0,
      projectedDone: 0,
      deltaDone: 0,
      currentShortfall: 0,
      projectedShortfall: 0,
      deltaShortfall: 0,
      totalTarget: 0,
      remaining: 0,
      projectedPct: 0,
      completeCount: 0,
    };
  }

  const resolvedConfig = resolveConfig(config);
  const targetRow = rows.find((r) => r.dateKey === targetDateKey);

  let currentDone = 0;
  let projectedDone = 0;
  let currentShortfall = 0;
  let projectedShortfall = 0;
  let totalTarget = 0;
  let completeCount = 0;

  for (const col of columns) {
    const existingCell = targetRow?.cellsByColumnId[col.columnId];
    const existingEntry = existingCell?.entry ?? null;

    if (existingCell?.status === 'logged') {
      currentDone += Math.max(0, existingCell.doneValue ?? 0);
      currentShortfall += Math.max(0, existingCell.dailyShortfall ?? 0);
    } else if (existingCell?.status === 'leave') {
      currentShortfall += Math.max(0, existingCell.dailyShortfall ?? 0);
    }

    const draft = draftValues[col.columnId];
    const hasDraft = Boolean(draft && (draft.status === 'leave' || draft.doneStr.trim() !== ''));
    const colStart = col.trackingStartDate || resolvedConfig.trackingStartDate;
    if (targetDateKey < colStart && !existingEntry && !hasDraft) continue;

    if (hasDraft && draft) {
      if (draft.status === 'leave') {
        const schedule = resolveDayTarget({
          dateKey: targetDateKey,
          member: col,
          entry: buildSimulatedEntry(targetDateKey, col, existingEntry, 'leave', draft.dayMode, 0),
          config: resolvedConfig,
          isHoliday: false,
        });
        totalTarget += schedule.target;
        projectedShortfall += Math.max(0, schedule.target);
        completeCount += 1;
      } else {
        const rawNum = Number(draft.doneStr);
        const done = Number.isFinite(rawNum) ? Math.max(0, Math.round(rawNum)) : 0;
        const schedule = resolveDayTarget({
          dateKey: targetDateKey,
          member: col,
          entry: buildSimulatedEntry(targetDateKey, col, existingEntry, 'logged', draft.dayMode, done),
          config: resolvedConfig,
          isHoliday: false,
        });
        totalTarget += schedule.target;
        projectedDone += done;
        projectedShortfall += Math.max(0, schedule.target - done);
        completeCount += 1;
      }
      continue;
    }

    if (existingCell?.status === 'logged') {
      totalTarget += existingCell.effectiveTarget;
      projectedDone += Math.max(0, existingCell.doneValue ?? 0);
      projectedShortfall += Math.max(0, existingCell.dailyShortfall ?? 0);
      completeCount += 1;
    } else if (existingCell?.status === 'leave') {
      totalTarget += existingCell.effectiveTarget;
      projectedShortfall += Math.max(0, existingCell.dailyShortfall ?? 0);
      completeCount += 1;
    } else {
      const schedule = resolveDayTarget({
        dateKey: targetDateKey,
        member: col,
        entry: null,
        config: resolvedConfig,
        isHoliday: false,
      });
      totalTarget += schedule.target;
    }
  }

  return {
    currentDone,
    projectedDone,
    deltaDone: projectedDone - currentDone,
    currentShortfall,
    projectedShortfall,
    deltaShortfall: projectedShortfall - currentShortfall,
    totalTarget,
    remaining: Math.max(0, totalTarget - projectedDone),
    projectedPct: totalTarget > 0 ? Math.min(100, Math.round((projectedDone / totalTarget) * 100)) : 0,
    completeCount,
  };
}

/**
 * Immutable bounded undo stack push (drops oldest entries beyond maxSize).
 */
export function pushUndoSnapshot<T>(stack: ReadonlyArray<T>, item: T, maxSize = 20): T[] {
  const limit = Number.isFinite(maxSize) ? Math.max(0, Math.floor(maxSize)) : 20;
  if (limit === 0) return [];
  const next = [...stack, item];
  return next.length > limit ? next.slice(next.length - limit) : next;
}

/**
 * Immutable undo stack pop.
 */
export function popUndoSnapshot<T>(stack: ReadonlyArray<T>): { item: T | null; rest: T[] } {
  if (stack.length === 0) {
    return { item: null, rest: [] };
  }
  return {
    item: stack[stack.length - 1],
    rest: stack.slice(0, -1),
  };
}
